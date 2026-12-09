/* The only things a Companion can ask this device to do: add, change, trash, restore and delete forever (from Trash), and the budget's
   own settings (owner 9 Dec 2026: "All four"). It cannot open the database, restore a backup or replace the budget.
   Every change goes through the same checks as a change made here, and only a Companion with View and edit gets this far. */
import type { Table } from 'dexie';
import { FILE_PART, MAX_SAVE, type ChangedItem, type FileMeta, type RefusedWhy, type SaveRequest, type TableName, type Thing } from '../../shared/protocol';
import { db, onSave, saveAll, type Changed, type Command, type ItemKind } from '../core/db';
import { getDevice } from './devices';
import { dropOrphans, filesChanged, MAX_FILES, onFiles, type FileRow } from '../core/files';

const TABLE: Record<ItemKind, TableName> = { settings: 'settings', account: 'accounts', value: 'values', extra: 'extras', entry: 'entries' };
const table = (t: TableName): Table<Thing, string> => db[t] as unknown as Table<Thing, string>;

const ACTION = /^(?:entry|account|value|extra)\.(add|edit|trash|restore|purge)$/;
const KEYS: Record<string, string> = { add: 'do,fields,id', edit: 'do,fields,id,rev', trash: 'do,id,rev', restore: 'do,id,rev', purge: 'do,id,rev' };
export function isCompanionCommand(c: Thing): boolean {
  if (c.do === 'settings.edit') return Object.keys(c).sort().join() === 'do,fields,id,rev' && c.id === 'settings' && typeof c.rev === 'string';
  const what = typeof c.do === 'string' ? ACTION.exec(c.do)?.[1] : undefined;
  return !!what && Object.keys(c).sort().join() === KEYS[what] && typeof c.id === 'string' && (what === 'add' || typeof c.rev === 'string');
}

export type Reply = { ok: true; items: ChangedItem[] | null } | { ok: false; why: RefusedWhy; text: string; items: ChangedItem[] | null };
export type Actions = {
  info(): Promise<{ budgetId: string; name: string; total: number } | null>;
  page(t: TableName, after: string, most: number): Promise<{ items: Thing[]; next: string | null }>;
  save(s: SaveRequest): Promise<Reply>;
  onChange(f: (c: Changed) => void): () => void;
  /* The items as they are now, or null if there are too many for one message. */
  read(items: [ItemKind, string][]): Promise<ChangedItem[] | null>;
  stillTrusted(pairId: string): Promise<boolean>;
  /* Supporting files (owner 9 Dec 2026): the list without the bytes, one part of a file, a new file in parts, files to take off. */
  fileIndex(after: string): Promise<{ items: FileMeta[]; next: string | null }>;
  filePart(id: string, part: number): Promise<{ data: string; last: boolean } | null>;
  filePut(meta: FileMeta, part: number, data: string, last: boolean): Promise<string>;
  fileDel(ids: string[]): Promise<string>;
  onFiles(f: () => void): () => void;
};

const metaOf = ({ blob: _, ...m }: FileRow): FileMeta => m;
const b64 = (bytes: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string): Uint8Array => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/* A new file arrives in parts, in order. Only one file is put together at a time. */
let coming: { meta: FileMeta; parts: Uint8Array[]; got: number } | null = null;

async function belongs(id: string): Promise<boolean> {
  return !!((await db.entries.get(id)) || (await db.extras.get(id)));
}

async function read(items: [ItemKind, string][]): Promise<ChangedItem[] | null> {
  const keys = new Map(items.map(([kind, id]) => [kind + ' ' + id, [TABLE[kind], id] as const]));
  if (keys.size > 500) return null;
  const out: ChangedItem[] = [];
  for (const [t, id] of keys.values()) out.push([t, id, (await table(t).get(id)) ?? null]);
  return JSON.stringify(out).length > MAX_SAVE ? null : out;
}

export const actions: Actions = {
  info: () => db.transaction('r', [db.settings, db.accounts, db.values, db.extras, db.entries], async () => {
    const s = await db.settings.get('settings');
    if (!s) return null;
    const n = await Promise.all([db.accounts.count(), db.values.count(), db.extras.count(), db.entries.count()]);
    return { budgetId: s.budgetId, name: s.name, total: 1 + n.reduce((a, b) => a + b, 0) };
  }),
  async page(t, after, most) {
    const items: Thing[] = [];
    let size = 0;
    const rows = await table(t).where(':id').above(after).limit(500).toArray();
    for (const x of rows) {
      size += JSON.stringify(x).length;
      if (items.length && size > most) break;
      items.push(x);
    }
    return { items, next: items.length < rows.length || rows.length === 500 ? (items.at(-1)!.id as string) : null };
  },
  async save(s) {
    let items: [ItemKind, string][];
    if ('undo' in s) {
      items = (await db.history.where('batch').equals(s.undo).toArray()).map((r) => [r.item, r.id]);
    } else {
      if (!s.commands.every(isCompanionCommand)) return { ok: false, why: 'rule', text: 'This can be done only in NSBudget on your phone.', items: null };
      items = s.commands.map((c) => [(c.do as string).split('.')[0] as ItemKind, c.id as string]);
    }
    const r = await saveAll('undo' in s ? s : { saveId: s.saveId, commands: s.commands as unknown as Command[] });
    /* an entry deleted forever from the computer takes its bill photos with it, as it does here */
    if (r.ok && !('undo' in s) && s.commands.some((c) => String(c.do).endsWith('.purge'))) await dropOrphans().catch(() => 0);
    return r.ok ? { ok: true, items: await read(items) } : { ok: false, why: r.why, text: r.text, items: await read(items) };
  },
  onChange: onSave,
  read,
  stillTrusted: async (pairId) => !!(await getDevice(pairId)),
  async fileIndex(after) {
    const rows = await db.files.where(':id').above(after).limit(500).toArray();
    return { items: rows.map(metaOf), next: rows.length === 500 ? rows.at(-1)!.id : null };
  },
  async filePart(id, part) {
    const f = await db.files.get(id);
    if (!f) return null;
    const bytes = new Uint8Array(await f.blob.slice(part * FILE_PART, (part + 1) * FILE_PART).arrayBuffer());
    if (!bytes.length && part) return null;
    return { data: b64(bytes), last: (part + 1) * FILE_PART >= f.size };
  },
  async filePut(meta, part, data, last) {
    if (part === 0) coming = { meta, parts: [], got: 0 };
    if (!coming || JSON.stringify(coming.meta) !== JSON.stringify(meta) || coming.parts.length !== part) {
      coming = null;
      return 'The file did not arrive in one piece. Attach it again.';
    }
    const bytes = unb64(data);
    coming.parts.push(bytes);
    coming.got += bytes.length;
    if (coming.got > meta.size || (!last && bytes.length !== FILE_PART)) {
      coming = null;
      return 'The file did not arrive in one piece. Attach it again.';
    }
    if (!last) return '';
    const { parts, got } = coming;
    coming = null;
    if (got !== meta.size) return 'The file did not arrive in one piece. Attach it again.';
    if (!(await belongs(meta.entry))) return 'Save the entry first, then attach the file.';
    if (await db.files.get(meta.id)) return '';
    if ((await db.files.where('entry').equals(meta.entry).count()) >= MAX_FILES) return `An entry can have up to ${MAX_FILES} files.`;
    await db.files.add({ ...meta, blob: new Blob(parts as BlobPart[], { type: meta.type }) });
    filesChanged();
    return '';
  },
  async fileDel(ids) {
    await db.files.bulkDelete(ids);
    filesChanged();
    return '';
  },
  onFiles,
};
