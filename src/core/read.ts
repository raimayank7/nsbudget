/* Reads used by the screens. Nothing here changes the budget. */
import { db, SETUP, type HistoryRow, type Thing } from './db';
import { groupOf, SORT, type Account, type Entry, type Settings, type Value } from './model';

export type Worth = { worth: number; cost: number; from: string | null; updated: boolean };

export type Overview = {
  settings: Settings; accounts: Account[]; byId: Map<string, Account>;
  /* Plus means what the person owns or spent, and minus means what they owe or earned. */
  balances: Map<string, number>;
  /* Investments and things use the last typed value, plus money added or taken out since. */
  worth: Map<string, Worth>;
  own: number; ready: number; owe: number; net: number;
  /* Each account's own total for the chosen month. */
  inMonth: Map<string, number>;
  month: string; income: number; spending: number; benefits: number; toSort: number;
  entries: number; trash: number;
};

export function worthOf(account: string, balance: number, values: Value[], entries: Entry[]): Worth {
  const last = values.filter((v) => v.state === 'live' && v.account === account).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (!last) return { worth: balance, cost: balance, from: null, updated: false };
  let since = 0;
  let any = false;
  for (const e of entries) {
    if (e.state !== 'live' || e.date <= last.date) continue;
    for (const l of e.lines) {
      if (l.account === account) {
        since += l.value;
        any = true;
      }
    }
  }
  return { worth: last.value + since, cost: balance, from: last.date, updated: !any };
}

export async function overview(month: string): Promise<Overview | null> {
  return db.transaction('r', [db.settings, db.accounts, db.entries, db.values, db.totals], async () => {
    const settings = await db.settings.get('settings');
    if (!settings) return null;
    const [accounts, totals, values, entries, trashE, trashA, trashV] = await Promise.all([
      db.accounts.toArray(), db.totals.toArray(), db.values.where('state').equals('live').toArray(), db.entries.count(),
      db.entries.where('state').equals('trash').count(), db.accounts.where('state').equals('trash').count(), db.values.where('state').equals('trash').count(),
    ]);
    const byId = new Map(accounts.map((a) => [a.id, a]));
    const balances = new Map<string, number>();
    const inMonth = new Map<string, number>();
    const sums = { income: 0, expense: 0, benefit: 0 };
    for (const t of totals) {
      balances.set(t.account, (balances.get(t.account) ?? 0) + t.sum);
      const g = groupOf(byId.get(t.account)!.type);
      if (t.month !== month) continue;
      inMonth.set(t.account, t.sum);
      if (g === 'income' || g === 'expense' || g === 'benefit') sums[g] += t.sum;
    }
    const worth = new Map<string, Worth>();
    for (const id of new Set(values.map((v) => v.account))) {
      worth.set(id, worthOf(id, balances.get(id) ?? 0, values, await db.entries.where('accounts').equals(id).toArray()));
    }
    let own = 0;
    let ready = 0;
    let owe = 0;
    for (const a of accounts) {
      if (a.state !== 'live') continue;
      const n = worth.get(a.id)?.worth ?? balances.get(a.id) ?? 0;
      if (groupOf(a.type) === 'own') {
        own += n;
        if (!a.locked && (a.type === 'cash' || a.type === 'bank' || a.type === 'wallet' || a.type === 'savings')) ready += n;
      } else if (groupOf(a.type) === 'owe') owe -= n;
    }
    const toSort = await db.entries.where('accounts').equals(SORT).filter((e) => e.state === 'live').count();
    return {
      settings, accounts: accounts.filter((a) => a.state === 'live'), byId, balances, worth, own, ready, owe, net: own - owe,
      inMonth, month, income: 0 - sums.income, spending: sums.expense, benefits: 0 - sums.benefit, toSort,
      entries: entries - trashE, trash: trashE + trashA + trashV,
    };
  });
}

export type Found = { entries: Entry[]; more: boolean };

/* Newest first. Search looks at the payee, note and account names. */
export async function listEntries(limit: number, search = '', account = '', byId = new Map<string, Account>()): Promise<Found> {
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const fits = (e: Entry): boolean => {
    if (account && !e.accounts.includes(account)) return false;
    if (!words.length) return true;
    const t = `${e.payee} ${e.note} ${e.accounts.map((id) => byId.get(id)?.name ?? '').join(' ')}`.toLowerCase();
    return words.every((w) => t.includes(w));
  };
  let rows: Entry[];
  if (account) {
    rows = (await db.entries.where('accounts').equals(account).filter((e) => e.state === 'live' && fits(e)).toArray())
      .sort((a, b) => (a.date === b.date ? (a.id < b.id ? 1 : -1) : a.date < b.date ? 1 : -1)).slice(0, limit + 1);
  } else {
    const all = db.entries.where('[state+date]').between(['live', ''], ['live', '￿']).reverse();
    rows = await (words.length ? all.filter(fits) : all).limit(limit + 1).toArray();
  }
  return { entries: rows.slice(0, limit), more: rows.length > limit };
}

export async function listTrash(): Promise<{ entries: Entry[]; accounts: Account[]; values: Value[] }> {
  const newest = <T extends { trashedAt: string | null }>(x: T[]): T[] => x.sort((a, b) => (a.trashedAt! < b.trashedAt! ? 1 : -1));
  const [entries, accounts, values] = await Promise.all([
    db.entries.where('state').equals('trash').toArray(), db.accounts.where('state').equals('trash').toArray(), db.values.where('state').equals('trash').toArray(),
  ]);
  return { entries: newest(entries), accounts: newest(accounts), values: newest(values) };
}

export const listValues = (account: string): Promise<Value[]> => db.values.where('account').equals(account).filter((v) => v.state === 'live').toArray();

/* The entry that holds an account's opening balance, if it has one. */
export const openingOf = (account: string): Promise<Entry | undefined> => db.entries.where('accounts').equals(account).filter((e) => e.state === 'live' && e.kind === 'opening' && e.lines.length === 2).first();

/* Once an account is used, even by something in Trash, its type cannot change. */
export const isUsed = async (account: string): Promise<boolean> => (await db.entries.where('accounts').equals(account).count()) + (await db.values.where('account').equals(account).count()) > 0;

/* rows holds at most 20 items from a save. total is how many it has. */
export type Change = { batch: string; at: string; rows: (HistoryRow & { now: Thing | null })[]; total: number; undoOf: string | null; canUndo: boolean };

/* One item for each save, newest first. "now" is how the item looked just after that change. */
export async function listHistory(limit: number): Promise<{ changes: Change[]; more: boolean }> {
  return db.transaction('r', [db.history, db.entries, db.accounts, db.values, db.settings], async () => {
    const batches: string[] = [];
    await db.history.orderBy('seq').reverse().until(() => batches.length > limit).each((r) => {
      if (!batches.includes(r.batch)) batches.push(r.batch);
    });
    const changes: Change[] = [];
    for (const batch of batches.slice(0, limit)) {
      const blocked = batch === SETUP || !!(await db.history.where('batch').equals(batch).filter((r) => r.undone || r.what === 'purge').count());
      const rows = (await db.history.where('batch').equals(batch).limit(20).toArray()).sort((a, b) => a.seq - b.seq);
      const out: Change['rows'] = [];
      for (const r of rows) {
        const later = (await db.history.where('id').equals(r.id).filter((h) => h.seq > r.seq && h.item === r.item).sortBy('seq'))[0];
        let now: Thing | null = null;
        if (r.what !== 'purge') {
          if (later) now = later.before;
          else now = (r.item === 'entry' ? await db.entries.get(r.id) : r.item === 'account' ? await db.accounts.get(r.id) : r.item === 'value' ? await db.values.get(r.id) : await db.settings.get('settings')) ?? null;
        }
        out.push({ ...r, now });
      }
      changes.push({ batch, at: rows[0]!.at, rows: out, total: await db.history.where('batch').equals(batch).count(), undoOf: rows[0]!.undoOf, canUndo: !blocked });
    }
    return { changes, more: batches.length > limit };
  });
}
