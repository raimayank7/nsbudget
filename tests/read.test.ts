import 'fake-indexeddb/auto';
import { beforeAll, describe, expect, it } from 'vitest';
import { apply, createBudget, db, newId, totalRows, totalsOf, type Command } from '../src/core/db';
import type { AccountType, Entry } from '../src/core/model';
import * as read from '../src/core/read';
import { spend } from '../src/core/rules';

/* Finding entries in a big budget. The Companion keeps its copy in memory, where checking items one by one in the database is very slow. */

const N = 30_000;
const account = (id: string, type: AccountType): Command => ({ do: 'account.add', id, fields: { name: id, type, currency: 'INR', from: '', locked: false, hidden: false, note: '' } });
let all: Entry[] = [];

beforeAll(async () => {
  await createBudget({ name: 'Big', currency: 'INR' }, [account('cash', 'cash'), account('bank', 'bank'), ...Array.from({ length: 12 }, (_, i) => account('cat' + i, 'expense'))]);
  for (let i = 0; i < N; i++) {
    /* Some dates have many entries. Some are far away from all the others. */
    const day = i < 5 ? -(i + 1) * 5000 : i > N - 5 ? 30_000 + i : 16_800 + Math.floor((i / N) * 3970);
    const f = spend({ date: new Date(day * 864e5).toISOString().slice(0, 10), payee: 'Shop ' + (i % 400), note: 'n' + i }, i % 3 ? 'bank' : 'cash', [{ account: 'cat' + (i % 12), amount: 100 + i }]);
    all.push({ ...f, id: newId(), rev: '0'.repeat(16), state: i % 50 ? 'live' : 'trash', trashedAt: i % 50 ? null : '2026-12-01T00:00:00.000Z', accounts: f.lines.map((l) => l.account).sort() });
  }
  await db.entries.bulkAdd(all);
  await db.totals.bulkAdd(totalRows(totalsOf(all, 1)));
  all = all.filter((e) => e.state === 'live').sort((a, b) => (a.date === b.date ? (a.id < b.id ? 1 : -1) : a.date < b.date ? 1 : -1));
}, 60_000);

describe('a big budget', () => {
  it('lists, searches and filters exactly the right entries, newest first', async () => {
    const ids = (list: Entry[]): string[] => list.map((e) => e.id);
    const check = async (limit: number, search: string, f: read.Filter, fits: (e: Entry) => boolean): Promise<void> => {
      const got = await read.listEntries(limit, search, '', new Map(), f);
      const want = all.filter(fits);
      expect(ids(got.entries)).toEqual(ids(want.slice(0, limit)));
      expect(got.more).toBe(want.length > limit);
    };
    for (const limit of [1, 50, 3000, N]) await check(limit, '', {}, () => true);
    await check(50, 'n2999', {}, (e) => e.note.includes('n2999'));
    await check(50, 'nothing like this', {}, () => false);
    await check(50, '', { from: '2018-03-05', to: '2018-03-06' }, (e) => e.date >= '2018-03-05' && e.date <= '2018-03-06');
    await check(50, '', { to: '1930-01-01' }, (e) => e.date <= '1930-01-01');
    await check(50, 'shop 7', { from: '2020-01-01', least: 2_000_000 }, (e) => e.payee.includes('Shop 7') && e.date >= '2020-01-01' && e.lines[0]!.value !== 0 && e.lines.reduce((n, l) => n + Math.max(0, l.value), 0) >= 2_000_000);
    const cash = await read.listEntries(40, '', 'cash');
    expect(ids(cash.entries)).toEqual(ids(all.filter((e) => e.accounts.includes('cash')).slice(0, 40)));
  }, 60_000);

  it('stays quick, even when every entry must be checked', async () => {
    const jobs: Record<string, () => Promise<unknown>> = {
      home: () => read.overview(), latest: () => read.listEntries(50), search: () => read.listEntries(50, 'nothing like this'), account: () => read.listEntries(50, '', 'bank'),
      words: () => read.usedWords(), bills: () => read.listBills('2026-01-01', '2026-12-31'), opening: () => read.openingOf('bank'),
      save: () => apply(newId(), [{ do: 'entry.add', id: newId(), fields: spend({ date: '2026-12-01' }, 'cash', [{ account: 'cat1', amount: 5 }]) }]),
    };
    const slow: string[] = [];
    for (const [name, job] of Object.entries(jobs)) {
      const t = performance.now();
      await job();
      const ms = Math.round(performance.now() - t);
      if (ms > 4000) slow.push(`${name} ${ms} ms`);
    }
    expect(slow).toEqual([]);
  }, 60_000);
  it('the search index sees a new entry and a renamed account at once', async () => {
    expect((await read.listEntries(10, 'brandnewword', '', new Map())).entries).toEqual([]);
    await apply(newId(), [{ do: 'entry.add', id: newId(), fields: spend({ date: '2026-12-06', payee: 'x', note: 'brandnewword' }, 'cash', [{ account: 'cat1', amount: 500 }]) }]);
    expect((await read.listEntries(10, 'brandnewword', '', new Map())).entries).toHaveLength(1);
    const byId = new Map([['cat1', { id: 'cat1', name: 'Groceries' } as never]]);
    expect((await read.listEntries(10, 'brandnewword groceries', '', byId)).entries).toHaveLength(1);
  });
  it('the search index also sees a change written straight into the database (the Companion copy)', async () => {
    const e = (await read.listEntries(1, 'brandnewword', '', new Map())).entries[0]!;
    await db.entries.put({ ...e, note: 'otherfreshword' });
    expect((await read.listEntries(10, 'otherfreshword', '', new Map())).entries).toHaveLength(1);
    expect((await read.listEntries(10, 'brandnewword', '', new Map())).entries).toHaveLength(0);
  });
});

