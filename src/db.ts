/* The budget database. Screens and the Companion use the functions below and never open it directly. */
import Dexie, { type EntityTable } from 'dexie';
import { random, sha256, toHex, utf8 } from '../shared/bytes';
import { isFields, isSave, newId, type Access, type Account, type Entry, type EntryFields, type SaveRequest, type RefusedWhy } from '../shared/protocol';
import type { BackupData, BackupKeys } from './backup';

type Meta = { key: 'budget'; budgetId: string; name: string; made: string };
type SaveLog = { saveId: string; hash: string; entryId: string; rev: string };
export type TrustRow = {
  pairId: string; name: string; secret: CryptoKey; certificate: RTCCertificate; peerFingerprint: string;
  access: Access; made: number; used: number; expires: number;
};
type Safety = { key: 'last'; at: string; why: string; data: BackupData };

class BudgetDb extends Dexie {
  meta!: EntityTable<Meta, 'key'>;
  accounts!: EntityTable<Account, 'id'>;
  entries!: EntityTable<Entry, 'id'>;
  saves!: EntityTable<SaveLog, 'saveId'>;
  keys!: EntityTable<{ key: 'backup'; value: BackupKeys }, 'key'>;
  trusts!: EntityTable<TrustRow, 'pairId'>;
  safety!: EntityTable<Safety, 'key'>;

  constructor() {
    super('nsbudget-test', { chromeTransactionDurability: 'strict' });
    this.version(1).stores({ meta: 'key', accounts: 'id', entries: 'id, date', saves: 'saveId', keys: 'key', trusts: 'pairId', safety: 'key' });
  }
}

export const db = new BudgetDb();

export const FIRST_ACCOUNTS: Account[] = [
  { id: 'cash', name: 'Cash', kind: 'have' },
  { id: 'hdfc-bank', name: 'HDFC Bank', kind: 'have' },
  { id: 'sbi', name: 'State Bank of India', kind: 'have' },
  { id: 'fund', name: 'SBI Balanced Advantage Fund', kind: 'have' },
  { id: 'loan', name: 'KreditBee loan', kind: 'owe' },
  { id: 'salary', name: 'Salary', kind: 'income' },
  { id: 'groceries', name: 'Groceries', kind: 'expense' },
  { id: 'interest', name: 'Loan interest', kind: 'expense' },
];

export async function openBudget(): Promise<Meta> {
  return db.transaction('rw', db.meta, db.accounts, async () => {
    const found = await db.meta.get('budget');
    if (found) return found;
    const meta: Meta = { key: 'budget', budgetId: newId(), name: 'My test budget', made: new Date().toISOString() };
    await db.meta.add(meta);
    await db.accounts.bulkAdd(FIRST_ACCOUNTS);
    return meta;
  });
}

/* A new random ID for every saved version. Numbers could match by chance after an old backup is restored. */
export const newRev = (): string => toHex(random(8));

async function hashOf(s: SaveRequest): Promise<string> {
  const f = 'fields' in s ? [s.fields.date, s.fields.from, s.fields.to, s.fields.paise, s.fields.note] : null;
  return toHex(await sha256(utf8(JSON.stringify([s.op, s.saveId, s.id, 'baseRev' in s ? s.baseRev : null, f]))));
}

export type SaveResult =
  /* rev is the version this save made. If the save is repeated, entry may already be newer. */
  | { ok: true; entry: Entry; rev: string; again: boolean }
  | { ok: false; why: 'conflict'; current: Entry | null }
  | { ok: false; why: RefusedWhy };

/* The one place where entries change. The entry and its save ID are stored together, so a repeated save does nothing. */
export async function applySave(s: SaveRequest): Promise<SaveResult> {
  if (!isSave(s)) return { ok: false, why: 'failed' };
  const hash = await hashOf(s);
  const r = await db.transaction('rw', db.entries, db.saves, db.accounts, async (): Promise<SaveResult> => {
    const done = await db.saves.get(s.saveId);
    const current = (await db.entries.get(s.id)) ?? null;
    if (done) {
      if (done.hash !== hash) return { ok: false, why: 'save-id-reused' };
      return current ? { ok: true, entry: current, rev: done.rev, again: true } : { ok: false, why: 'conflict', current: null };
    }
    if (s.op === 'add' ? current : !current || current.deleted || current.rev !== s.baseRev) return { ok: false, why: 'conflict', current };
    let entry: Entry;
    if (s.op === 'delete') {
      entry = { ...current!, deleted: true, rev: newRev() };
    } else {
      const { from, to } = s.fields;
      if ((await db.accounts.where('id').anyOf([from, to]).count()) !== 2) return { ok: false, why: 'bad-account' };
      const { date, paise, note } = s.fields;
      entry = { id: s.id, date, from, to, paise, note, deleted: false, rev: newRev() };
    }
    await db.entries.put(entry);
    await db.saves.add({ saveId: s.saveId, hash, entryId: s.id, rev: entry.rev });
    return { ok: true, entry, rev: entry.rev, again: false };
  });
  if (r.ok && !r.again) changed(r.entry);
  return r;
}

/* Never use update() or modify() on trusts. Dexie then copies the record and turns its RTCCertificate into a plain object,
   so one scan stops working. Read the whole record and put it back. */
export async function trustUsed(pairId: string): Promise<void> {
  await db.transaction('rw', db.trusts, async () => {
    const t = await db.trusts.get(pairId);
    if (t) await db.trusts.put({ ...t, used: Date.now() });
  });
}

type Listener = (e: Entry | 'all') => void;
const listeners = new Set<Listener>();
const changed = (e: Entry | 'all'): void => listeners.forEach((f) => f(e));
export function onChange(f: Listener): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

export const listAccounts = (): Promise<Account[]> => db.accounts.toArray();
export const countEntries = (): Promise<number> => db.entries.count();
export const latest = (n: number): Promise<Entry[]> => db.entries.orderBy('date').reverse().filter((e) => !e.deleted).limit(n).toArray();

export async function balances(): Promise<Map<string, number>> {
  const t = new Map<string, number>();
  await db.entries.each((e) => {
    if (e.deleted) return;
    t.set(e.from, (t.get(e.from) ?? 0) - e.paise);
    t.set(e.to, (t.get(e.to) ?? 0) + e.paise);
  });
  return t;
}

/* Entries in order of their IDs, up to a size limit. Deleted ones are included, so the Companion also knows about them. */
export async function readPage(after: string, maxBytes: number): Promise<{ entries: Entry[]; next: string | null }> {
  const rows = await db.entries.where('id').above(after).limit(201).toArray();
  const entries: Entry[] = [];
  let size = 0;
  for (const e of rows) {
    size += JSON.stringify(e).length;
    if (entries.length === 200 || (entries.length && size > maxBytes)) return { entries, next: entries.at(-1)!.id };
    entries.push(e);
  }
  return { entries, next: null };
}

/* Made-up entries. The same seed always makes the same entries. */
export async function addMadeUp(count: number, seed: number): Promise<void> {
  let x = seed >>> 0;
  const next = (n: number): number => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return Math.floor((x / 4294967296) * n);
  };
  const ways = [['salary', 'hdfc-bank'], ['hdfc-bank', 'groceries'], ['cash', 'groceries'], ['hdfc-bank', 'sbi'], ['hdfc-bank', 'fund'], ['hdfc-bank', 'interest']] as const;
  const list: Entry[] = [];
  for (let i = 0; i < count; i++) {
    const way = ways[next(ways.length)]!;
    const day = new Date(Date.UTC(2017, 0, 1 + next(3600))).toISOString().slice(0, 10);
    const fields: EntryFields = { date: day, from: way[0], to: way[1], paise: 100 + next(5_000_000), note: 'Made-up entry ' + (i + 1) + ' ₹ अ' };
    if (!isFields(fields)) throw new Error('Wrong made-up entry');
    list.push({ ...fields, id: newId(), rev: newRev(), deleted: false });
  }
  await db.transaction('rw', db.entries, () => db.entries.bulkAdd(list));
  changed('all');
}

export async function readAll(): Promise<BackupData> {
  return db.transaction('r', db.meta, db.accounts, db.entries, db.saves, async () => {
    const meta = (await db.meta.get('budget'))!;
    const entries = await db.entries.toArray();
    return {
      format: 'nsbudget-data', version: 1, budgetId: meta.budgetId, name: meta.name, made: meta.made,
      accounts: await db.accounts.toArray(), entries, saves: await db.saves.toArray(),
      count: entries.length, totalPaise: entries.reduce((n, e) => n + BigInt(e.paise), 0n).toString(),
    };
  });
}

/* Replaces the budget in one step. If anything stops it, the browser keeps the old budget.
   The current budget is saved inside the same step, so the restore can be undone. */
export async function replaceAll(data: BackupData, why: string): Promise<void> {
  await db.transaction('rw', [db.meta, db.accounts, db.entries, db.saves, db.safety], async () => {
    const old = await readAll();
    await db.safety.put({ key: 'last', at: new Date().toISOString(), why, data: old });
    await Promise.all([db.accounts.clear(), db.entries.clear(), db.saves.clear()]);
    await db.meta.put({ key: 'budget', budgetId: data.budgetId, name: data.name, made: data.made });
    await db.accounts.bulkAdd(data.accounts);
    await db.entries.bulkAdd(data.entries);
    await db.saves.bulkAdd(data.saves);
  });
  changed('all');
}

export async function safetyCopy(): Promise<{ at: string; count: number } | null> {
  const s = await db.safety.get('last');
  return s ? { at: s.at, count: s.data.count } : null;
}

export async function undoRestore(): Promise<boolean> {
  const s = await db.safety.get('last');
  if (!s) return false;
  await replaceAll(s.data, 'Before undoing a restore');
  return true;
}
