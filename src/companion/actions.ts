/* The only things a Companion can ask this device to do. It cannot open the database, delete anything forever, change settings,
   make or restore backups, or replace the budget. Every change goes through the same checks as a change made here. */
import type { Table } from 'dexie';
import { MAX_SAVE, type ChangedItem, type RefusedWhy, type SaveRequest, type TableName, type Thing } from '../../shared/protocol';
import { db, onSave, saveAll, type Changed, type Command, type ItemKind } from '../core/db';
import { getDevice } from './devices';

const TABLE: Record<ItemKind, TableName> = { settings: 'settings', account: 'accounts', value: 'values', extra: 'extras', entry: 'entries' };
const table = (t: TableName): Table<Thing, string> => db[t] as unknown as Table<Thing, string>;

const ACTION = /^(?:entry|account|value|extra)\.(add|edit|trash|restore)$/;
const KEYS: Record<string, string> = { add: 'do,fields,id', edit: 'do,fields,id,rev', trash: 'do,id,rev', restore: 'do,id,rev' };
export function isCompanionCommand(c: Thing): boolean {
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
};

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
      if (items.some(([kind]) => kind === 'settings')) return { ok: false, why: 'rule', text: 'Undo this change in NSBudget on your phone.', items: null };
    } else {
      if (!s.commands.every(isCompanionCommand)) return { ok: false, why: 'rule', text: 'This can be done only in NSBudget on your phone.', items: null };
      items = s.commands.map((c) => [(c.do as string).split('.')[0] as ItemKind, c.id as string]);
    }
    const r = await saveAll('undo' in s ? s : { saveId: s.saveId, commands: s.commands as unknown as Command[] });
    return r.ok ? { ok: true, items: await read(items) } : { ok: false, why: r.why, text: r.text, items: await read(items) };
  },
  onChange: onSave,
  read,
  stillTrusted: async (pairId) => !!(await getDevice(pairId)),
};
