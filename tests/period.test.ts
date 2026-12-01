import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { checkData } from '../src/backup/data';
import { apply, checkTotals, createBudget, db, newId, readAll, replaceAll, totalsOf, undo, type Command, type Result } from '../src/core/db';
import { addDays, addMonths, carried, type Plan } from '../src/core/extras';
import { isAccount, isSettings, type AccountType } from '../src/core/model';
import { dayOfWeek, periodOf, periodRange, setStarts } from '../src/core/period';
import { monthTotals, overview } from '../src/core/read';
import { monthly, moveBy, rangeBefore, rangeOf } from '../src/core/reports';
import { gridOf } from '../src/ui/files';
import * as r from '../src/core/rules';

const TYPES: [string, AccountType][] = [['bank', 'bank'], ['club', 'cash'], ['card', 'card'], ['food', 'expense'], ['pay', 'income']];
const fields = (id: string, type: AccountType) => ({ name: id, type, currency: 'INR', from: '', locked: false, hidden: false, note: '' });

beforeEach(async () => {
  setStarts({});
  await Promise.all(db.tables.map((t) => t.clear()));
  expect((await createBudget({ name: 'Home', currency: 'INR' }, TYPES.map(([id, type]): Command => ({ do: 'account.add', id, fields: fields(id, type) })))).ok).toBe(true);
});

const good = (x: Result): void => expect(x, x.ok ? '' : x.text).toMatchObject({ ok: true });
const spend = async (date: string, n: number, from = 'bank'): Promise<string> => {
  const id = newId();
  good(await apply(newId(), [{ do: 'entry.add', id, fields: { date, kind: 'expense', payee: '', note: '', needsDetails: false, tags: [], who: '', due: '', lines: [{ account: 'food', amount: n, value: n }, { account: from, amount: -n, value: -n }] } }]));
  return id;
};
const setStart = async (p: { monthStart?: number; weekStart?: number }): Promise<string> => {
  const s = (await db.settings.get('settings'))!;
  const batch = newId();
  good(await apply(batch, [{ do: 'settings.edit', id: 'settings', rev: s.rev, fields: { name: s.name, currency: s.currency, ...p } }]));
  return batch;
};
const rebuilt = async (): Promise<void> => {
  const s = (await db.settings.get('settings'))!;
  expect([...await monthTotals()].sort()).toEqual([...totalsOf(await db.entries.toArray(), s.monthStart ?? 1)].sort());
  expect((await checkTotals()).wrong).toBe(0);
};

describe('months that start on another day', () => {
  it('every day is in exactly one month, for every first day', () => {
    for (let start = 1; start <= 28; start++) {
      let month = periodOf('2027-12-01', start);
      for (let d = '2027-12-01', n = 0; n < 500; n++, d = addDays(d, 1)) {
        const now = periodOf(d, start);
        const [from, to] = periodRange(now, start);
        expect(d >= from && d <= to, `${start} ${d}`).toBe(true);
        if (now !== month) {
          expect([now, d, Number(d.slice(8))]).toEqual([addMonths(month + '-01', 1).slice(0, 7), from, start]);
          expect(addDays(periodRange(month, start)[1], 1)).toBe(from);
          month = now;
        }
      }
    }
  });
  it('is named after the calendar month with most of its days', () => {
    expect([periodOf('2026-12-04', 5), periodOf('2026-12-05', 5), periodOf('2027-01-04', 5), periodRange('2026-12', 5), periodRange('2028-02', 15)]).toEqual(['2026-11', '2026-12', '2026-12', ['2026-12-05', '2027-01-04'], ['2028-02-15', '2028-03-14']]);
    for (let start = 1; start <= 28; start++) {
      for (let n = 0; n < 30; n++) {
        const month = addMonths('2027-01-01', n).slice(0, 7);
        const [from, to] = periodRange(month, start);
        let inside = 0;
        let all = 0;
        for (let d = from; d <= to; d = addDays(d, 1), all++) if (d.startsWith(month)) inside++;
        expect(inside * 2, `${start} ${month}`).toBeGreaterThan(all - 4);
      }
    }
    expect([periodOf('2026-11-24', 25), periodOf('2026-11-25', 25), periodOf('2026-12-01', 25), periodOf('2026-12-24', 25), periodOf('2026-12-25', 25)]).toEqual(['2026-11', '2026-12', '2026-12', '2026-12', '2027-01']);
    expect([periodRange('2026-12', 25), periodRange('2027-01', 25), periodRange('2028-03', 28), periodRange('2028-02', 1), periodRange('2027-02', 2)])
      .toEqual([['2026-11-25', '2026-12-24'], ['2026-12-25', '2027-01-24'], ['2028-02-28', '2028-03-27'], ['2028-02-01', '2028-02-29'], ['2027-02-02', '2027-03-01']]);
  });
  it('reports use the same months and weeks, and years stay the same', () => {
    setStarts({ monthStart: 25, weekStart: 0 });
    expect(rangeOf('month', '2026-12-01')).toEqual(['2026-11-25', '2026-12-24']);
    expect(rangeOf('month', moveBy('month', '2026-12-01', 1))).toEqual(['2026-12-25', '2027-01-24']);
    expect(rangeOf('month', moveBy('month', '2026-12-01', -1))).toEqual(['2026-10-25', '2026-11-24']);
    expect(rangeOf('year', '2026-12-30')).toEqual(['2026-01-01', '2026-12-31']);
    expect(rangeBefore('month', '2026-12-01', '2026-12-01')).toEqual({ from: '2026-10-25', to: '2026-10-31', part: true });
    /* 1 December 2026 is a Tuesday. */
    expect(rangeOf('week', '2026-12-01')).toEqual(['2026-11-29', '2026-12-05']);
    for (let week = 0; week < 7; week++) {
      setStarts({ weekStart: week });
      const [from, to] = rangeOf('week', '2026-12-01');
      expect([new Date(from + 'T12:00:00Z').getUTCDay(), addDays(from, 6) === to, from <= '2026-12-01' && to >= '2026-12-01', dayOfWeek(from)]).toEqual([week, true, true, 0]);
      const grid = gridOf('2026-12', week);
      expect([grid.length % 7, grid.filter(Boolean).length, grid.indexOf('2026-12-01')]).toEqual([0, 31, (2 - week + 7) % 7]);
    }
    setStarts({});
    expect(rangeOf('week', '2026-12-01')).toEqual(['2026-11-30', '2026-12-06']);
  });
});

describe('changing the first day', () => {
  it('moves entries to the right months in the same save, and undo moves them back', async () => {
    await spend('2026-11-24', 100);
    await spend('2026-11-25', 2000);
    await spend('2026-12-24', 30000);
    await spend('2026-12-25', 400000);
    const month = async (m: string): Promise<number> => (await overview(m))!.spending;
    expect([await month('2026-11'), await month('2026-12'), await month('2027-01')]).toEqual([2100, 430000, 0]);
    const balance = (await overview('2026-12'))!.net;
    const batch = await setStart({ monthStart: 25 });
    expect([await month('2026-11'), await month('2026-12'), await month('2027-01'), (await overview('2026-12'))!.net]).toEqual([100, 32000, 400000, balance]);
    await rebuilt();
    /* New, changed and deleted entries use the new months too. */
    const id = await spend('2026-11-30', 7);
    expect(await month('2026-12')).toBe(32007);
    const e = (await db.entries.get(id))!;
    good(await apply(newId(), [{ do: 'entry.trash', id, rev: e.rev }]));
    expect(await month('2026-12')).toBe(32000);
    await rebuilt();
    good(await undo(batch));
    expect([await month('2026-11'), await month('2026-12'), await month('2027-01')]).toEqual([2100, 430000, 0]);
    await rebuilt();
  });
  it('works when the same save also adds an entry', async () => {
    await spend('2026-11-26', 100);
    const s = (await db.settings.get('settings'))!;
    good(await apply(newId(), [
      { do: 'entry.add', id: newId(), fields: { date: '2026-11-27', kind: 'expense', payee: '', note: '', needsDetails: false, tags: [], who: '', due: '', lines: [{ account: 'food', amount: 5, value: 5 }, { account: 'bank', amount: -5, value: -5 }] } },
      { do: 'settings.edit', id: 'settings', rev: s.rev, fields: { name: 'Home', currency: 'INR', monthStart: 20 } },
      { do: 'entry.add', id: newId(), fields: { date: '2026-12-21', kind: 'expense', payee: '', note: '', needsDetails: false, tags: [], who: '', due: '', lines: [{ account: 'food', amount: 9, value: 9 }, { account: 'bank', amount: -9, value: -9 }] } },
    ]));
    expect([(await overview('2026-12'))!.spending, (await overview('2027-01'))!.spending]).toEqual([105, 9]);
    await rebuilt();
  });
  it('is kept when the name changes, and in backups', async () => {
    await spend('2026-11-26', 100);
    await setStart({ monthStart: 25, weekStart: 0 });
    await setStart({});
    expect(await db.settings.get('settings')).toMatchObject({ monthStart: 25, weekStart: 0 });
    const copy = structuredClone(await readAll());
    checkData(copy);
    await setStart({ monthStart: 1 });
    expect((await overview('2026-12'))!.spending).toBe(0);
    await replaceAll(copy);
    expect([(await overview('2026-12'))!.spending, (await overview('2026-12'))!.settings.weekStart]).toEqual([100, 0]);
    await rebuilt();
  });
  it('accepts older backups without these choices, and refuses wrong ones', async () => {
    const s = (await db.settings.get('settings'))!;
    expect([isSettings(s), 'monthStart' in s]).toEqual([true, false]);
    for (const p of [{ monthStart: 0 }, { monthStart: 29 }, { monthStart: 1.5 }, { monthStart: '5' }, { weekStart: 7 }, { weekStart: -1 }, { other: 1 }, { monthStart: undefined }]) {
      expect(isSettings({ ...s, ...p }), JSON.stringify(p)).toBe(false);
      expect((await apply(newId(), [{ do: 'settings.edit', id: 'settings', rev: s.rev, fields: { name: 'Home', currency: 'INR', ...p } as never }])).ok).toBe(false);
    }
  });
  it('today always has a month, and budgets still carry over', async () => {
    setStarts({ monthStart: 25 });
    const plans: Plan[] = [{ account: 'food', from: '2026-11', amount: 1000, carry: 'left', warn: 80 }];
    await setStart({ monthStart: 25 });
    await spend('2026-11-20', 300);
    await spend('2026-11-28', 200);
    const totals = await monthTotals();
    expect(carried(plans, 'food', '2026-12', (m) => totals.get('food|' + m) ?? 0)).toBe(700);
    expect(carried(plans, 'food', '2027-01', (m) => totals.get('food|' + m) ?? 0)).toBe(1500);
    const v = (await overview())!;
    expect(v.month).toBe(periodOf(new Date().toLocaleDateString('en-CA'), 25));
  });
});

describe('accounts left out of the totals', () => {
  it('are not in what is owned, owed or ready, but their spending still counts', async () => {
    const opening = (id: string, n: number) => r.openingBalance('2026-11-01', id, n);
    good(await apply(newId(), [{ do: 'entry.add', id: newId(), fields: opening('bank', 5000) }, { do: 'entry.add', id: newId(), fields: opening('club', 900) }, { do: 'entry.add', id: newId(), fields: opening('card', -300) }]));
    expect(await overview('2026-12')).toMatchObject({ own: 5900, owe: 300, net: 5600, ready: 5900 });
    for (const id of ['club', 'card']) {
      const a = (await db.accounts.get(id))!;
      good(await apply(newId(), [{ do: 'account.edit', id, rev: a.rev, fields: { ...fields(id, a.type), apart: true } }]));
    }
    await spend('2026-12-01', 100, 'club');
    const v = (await overview('2026-12'))!;
    expect(v).toMatchObject({ own: 5000, owe: 0, net: 5000, ready: 5000, spending: 100 });
    expect(v.balances.get('club')).toBe(800);
    expect(monthly(await monthTotals(), v.byId, '2026-12', 1)).toEqual([{ month: '2026-12', income: 0, spending: 100, net: 5000 }]);
    checkData(structuredClone(await readAll()));
    const a = (await db.accounts.get('club'))!;
    expect([isAccount(a), isAccount({ ...a, apart: false }), isAccount({ ...a, apart: 1 })]).toEqual([true, false, false]);
    const food = (await db.accounts.get('food'))!;
    expect((await apply(newId(), [{ do: 'account.edit', id: 'food', rev: food.rev, fields: { ...fields('food', 'expense'), apart: true } }])).ok).toBe(false);
  });
});
