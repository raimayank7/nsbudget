import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { BackupError } from '../src/backup/file';
import { checkData, type BackupData } from '../src/backup/data';
import { apply, createBudget, db, emptyTrash, newId, readAll, replaceAll, undo, type Command } from '../src/core/db';
import {
  addMonths, billDates, carried, datesOf, dueText, goalStates, isExtra, isExtraFields, plannedMoves, planFor, threadOf,
  type Due, type Extra, type ExtraFields, type ExtraOf, type Goal, type Plan, type Repeat,
} from '../src/core/extras';
import type { AccountType, EntryFields } from '../src/core/model';
import { listBills, listEntries, listHistory, listTrash, overview, usedWords } from '../src/core/read';
import * as r from '../src/core/rules';

const R = 100;
const TYPES: [string, AccountType][] = [['bank', 'bank'], ['cash', 'cash'], ['fund', 'investment'], ['ppf', 'savings'], ['kredit', 'loan'], ['card', 'card'], ['aman', 'lent'], ['sahil', 'borrowed'],
  ['pay', 'income'], ['gained', 'income'], ['food', 'expense'], ['rent', 'expense'], ['fees', 'expense'], ['lost', 'expense'], ['boss', 'benefit']];

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  const made = await createBudget({ name: 'Home', currency: 'INR' }, TYPES.map(([id, type]): Command => ({ do: 'account.add', id, fields: { name: id, type, currency: 'INR', from: '', locked: false, hidden: false, note: '' } })));
  expect(made.ok).toBe(true);
});

async function save(...commands: Command[]): Promise<string> {
  const saveId = newId();
  const x = await apply(saveId, commands);
  if (!x.ok) throw new Error(x.text);
  return saveId;
}
async function put(fields: ExtraFields, id = newId()): Promise<string> {
  await save({ do: 'extra.add', id, fields });
  return id;
}
const entry = async (fields: EntryFields): Promise<string> => {
  const id = newId();
  await save({ do: 'entry.add', id, fields });
  return id;
};
const get = async (id: string): Promise<Extra> => (await db.extras.get(id))!;
const plan = (account: string, from: string, amount: number, more: Partial<Plan> = {}): ExtraFields => ({ kind: 'plan', data: { account, from, amount: amount * R, carry: 'no', warn: 80, ...more } });
const goal = (name: string, links: Goal['links'], target = 100_000): ExtraFields => ({ kind: 'goal', data: { name, target: target * R, by: '', from: '', note: '', links } });
const rentEntry = (start: string, amount = 15_000): EntryFields => r.spend({ date: start, payee: 'Landlord' }, 'bank', [{ account: 'rent', amount: amount * R }]);
const bill = (start: string, more: Partial<Repeat> = {}): ExtraFields => ({ kind: 'repeat', data: { name: 'Rent', entry: rentEntry(start), every: 'month', step: 1, start, end: '', vary: false, ...more } });
const due = (repeat: string, date: string, what: Due['what']): ExtraFields => ({ kind: 'due', data: { repeat, date, what } });
const isRepeat = (x: ExtraFields): Repeat => (x as { data: Repeat }).data;

describe('bill dates', () => {
  it('use the last day of short months, then go back to the chosen day', () => {
    expect(datesOf(isRepeat(bill('2027-01-31')), '2027-01-01', '2027-05-31')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31']);
    expect(datesOf(isRepeat(bill('2028-02-29', { every: 'year' })), '2028-01-01', '2032-12-31')).toEqual(['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']);
    expect([addMonths('2026-12-31', 2), addMonths('2026-01-15', -1), addMonths('2026-11-30', 14)]).toEqual(['2027-02-28', '2025-12-15', '2028-01-30']);
  });
  it('are the same for any part of the calendar', () => {
    for (const every of ['day', 'week', 'month', 'year'] as const) {
      for (const step of [1, 2, 3, 7, 45]) {
        for (const start of ['2020-02-29', '2021-12-31', '2023-03-15']) {
          const x = isRepeat(bill(start, { every, step, end: '2033-06-30' }));
          const all = datesOf(x, '1900-01-01', '2040-01-01', 99_999);
          expect(all[0]).toBe(start);
          expect([...new Set(all)].sort()).toEqual(all);
          for (const [a, b] of [['2020-02-29', '2020-02-29'], ['2024-02-01', '2024-03-31'], ['2025-07-09', '2027-01-02'], ['2033-06-01', '2034-01-01'], ['1999-01-01', '2000-01-01']] as const) {
            expect(datesOf(x, a, b, 99_999), `${every} ${step} ${start} ${a}`).toEqual(all.filter((d) => d >= a && d <= b));
          }
        }
      }
    }
    expect(datesOf(isRepeat(bill('2026-12-01', { every: 'none' })), '1900-01-01', '2100-01-01')).toEqual([]);
  });

  it('still include today for a daily bill that started many years ago', () => {
    const all = datesOf(isRepeat(bill('2000-01-01', { every: 'day' })), '2000-01-01', '2026-12-01');
    expect([all.length, all.at(-1)]).toEqual([9832, '2026-12-01']);
  });

  it('are paid only when the person confirms it, and can be part paid, skipped or undone', async () => {
    const id = await put(bill('2026-10-05'));
    const status = async (): Promise<unknown[]> => (await listBills('2026-01-01', '2026-12-31')).map((b) => [b.date.slice(5), b.status, b.paid / R]);
    expect(await status()).toEqual([['10-05', 'open', 0], ['11-05', 'open', 0], ['12-05', 'open', 0]]);
    expect((await overview('2026-10'))!.spending).toBe(0);
    await entry({ ...rentEntry('2026-10-04', 5000), due: dueText(id, '2026-10-05') });
    expect((await status())[0]).toEqual(['10-05', 'part', 5000]);
    const second = newId();
    const both = await save({ do: 'entry.add', id: second, fields: { ...rentEntry('2026-10-09', 10_000), due: dueText(id, '2026-10-05') } }, { do: 'extra.add', id: newId(), fields: due(id, '2026-10-05', 'paid') });
    await put(due(id, '2026-11-05', 'skipped'));
    await put(due(id, '2026-12-05', 'settled'));
    expect(await status()).toEqual([['10-05', 'paid', 15_000], ['11-05', 'skipped', 0], ['12-05', 'settled', 0]]);
    expect((await undo(both)).ok).toBe(true);
    expect((await status())[0]).toEqual(['10-05', 'part', 5000]);
  });

  it('open again if the payment is moved to Trash', async () => {
    const id = await put(bill('2026-10-05'));
    const paid = newId();
    await save({ do: 'entry.add', id: paid, fields: { ...rentEntry('2026-10-05'), due: dueText(id, '2026-10-05') } }, { do: 'extra.add', id: newId(), fields: due(id, '2026-10-05', 'paid') });
    const first = async (): Promise<string> => (await listBills('2026-10-01', '2026-10-31'))[0]!.status;
    expect(await first()).toBe('paid');
    await save({ do: 'entry.trash', id: paid, rev: (await db.entries.get(paid))!.rev });
    expect(await first()).toBe('open');
    await save({ do: 'entry.restore', id: paid, rev: (await db.entries.get(paid))!.rev });
    expect(await first()).toBe('paid');
  });

  it('cannot be marked twice, or for a bill that is not there', async () => {
    const id = await put(bill('2026-10-05'));
    await put(due(id, '2026-10-05', 'skipped'));
    await expect(put(due(id, '2026-10-05', 'paid'))).rejects.toThrow('already been marked');
    await expect(put(due('nothing', '2026-10-05', 'paid'))).rejects.toThrow('no longer');
    await expect(put(due(await put(goal('Car', [])), '2026-10-05', 'paid'))).rejects.toThrow('no longer');
    await save({ do: 'extra.trash', id, rev: (await get(id)).rev });
    expect(await listBills('2026-01-01', '2026-12-31')).toEqual([]);
    await expect(put(due(id, '2026-11-05', 'paid'))).rejects.toThrow('no longer');
    checkData(structuredClone(await readAll()));
    await save({ do: 'extra.restore', id, rev: (await get(id)).rev });
    expect((await listBills('2026-10-01', '2026-11-30')).map((b) => b.status)).toEqual(['skipped', 'open']);
  });

  it('are deleted with their bill, also when Trash is emptied', async () => {
    const id = await put(bill('2026-10-05'));
    await put(due(id, '2026-10-05', 'skipped'));
    const mark = await put(due(id, '2026-11-05', 'skipped'));
    await save({ do: 'extra.trash', id: mark, rev: (await get(mark)).rev });
    await save({ do: 'extra.trash', id, rev: (await get(id)).rev });
    expect((await emptyTrash()).ok).toBe(true);
    expect(await db.extras.count()).toBe(0);
    expect((await db.history.toArray()).every((h) => h.item !== 'extra' || h.before === null)).toBe(true);
    checkData(structuredClone(await readAll()));
  });

  it('do not include bills in Trash or entries linked to another date', () => {
    const e = { ...rentEntry('2026-10-05'), id: 'e1', rev: '', state: 'live', trashedAt: null, accounts: [], due: 'b:2026-10-06' } as never;
    const b = { id: 'b', kind: 'repeat', state: 'live', data: isRepeat(bill('2026-10-05')) } as ExtraOf<'repeat'>;
    expect(billDates([b], [], [e], '2026-10-01', '2026-10-31')[0]!.status).toBe('open');
    expect(billDates([{ ...b, state: 'trash' }], [], [], '2026-10-01', '2026-10-31')).toEqual([]);
  });
});

describe('budgets', () => {
  const p = (from: string, amount: number, carry: Plan['carry'] = 'no'): Plan => ({ account: 'food', from, amount, carry, warn: 80 });
  it('use the newest plan that has started, and stop at 0', () => {
    const plans = [p('2026-03', 300), p('2026-01', 100), p('2026-06', 0), p('2026-08', 500)];
    expect(['2025-12', '2026-01', '2026-02', '2026-03', '2026-05', '2026-06', '2026-07', '2026-08', '2030-01'].map((m) => planFor(plans, 'food', m)?.amount ?? null)).toEqual([null, 100, 100, 300, 300, null, null, 500, 500]);
    expect(planFor(plans, 'rent', '2026-08')).toBeNull();
  });
  it('carry over nothing, only what is left, or what is left or overspent', () => {
    const spent: Record<string, number> = { '2026-01': 60, '2026-02': 170, '2026-03': 80 };
    const of = (carry: Plan['carry']): number[] => ['2026-01', '2026-02', '2026-03', '2026-04'].map((m) => carried([p('2026-01', 100, carry)], 'food', m, (x) => spent[x] ?? 0));
    expect(of('no')).toEqual([0, 0, 0, 0]);
    /* January leaves 40. February has 140 and spends 170, so it is 30 over. */
    expect(of('left')).toEqual([0, 40, 0, 20]);
    expect(of('both')).toEqual([0, 40, -30, -10]);
  });
  it('start carrying again from 0 after a stop, or after a month that did not carry over', () => {
    expect(carried([p('2026-01', 100, 'left'), p('2026-02', 0, 'left'), p('2026-03', 100, 'left')], 'food', '2026-04', () => 30)).toBe(70);
    expect(carried([p('2026-01', 100, 'no'), p('2026-03', 100, 'left')], 'food', '2026-03', () => 30)).toBe(0);
    expect(carried([p('2026-01', 100, 'left'), p('2026-03', 100, 'no')], 'food', '2026-03', () => 30)).toBe(0);
  });
  it('match the 8,000 grocery example, with savings and loan payments kept apart', async () => {
    await put(plan('food', '2026-11', 8000));
    await entry(r.spend({ date: '2026-11-10' }, 'card', [{ account: 'food', amount: 7000 * R }]));
    await entry(r.refund({ date: '2026-11-12' }, 'card', [{ account: 'food', amount: 800 * R }]));
    await entry(r.openingBalance('2026-11-01', 'fund', 99_900));
    await entry(r.openingBalance('2026-11-01', 'kredit', -10_000 * R));
    await entry(r.move({ date: '2026-11-18' }, 'bank', 'fund', 500 * R));
    await entry(r.move({ date: '2026-11-19' }, 'fund', 'bank', 100 * R));
    await entry(r.payLoan({ date: '2026-11-20' }, 'bank', 'kredit', 1000 * R, { principal: 850 * R, costs: [{ account: 'fees', amount: 150 * R }] }));
    await entry(r.move({ date: '2026-11-21' }, 'bank', 'card', 2000 * R));
    const o = (await overview('2026-11'))!;
    expect([8000 - o.inMonth.get('food')! / R, o.inMonth.get('fees')! / R, o.spending / R]).toEqual([1800, 150, 6350]);
    const moved = plannedMoves(await db.entries.toArray(), (id) => o.byId.get(id));
    /* The card refund and opening balances are not counted. */
    expect(Object.fromEntries([...moved].map(([k, n]) => [k, n / R]))).toEqual({ fund: 400, kredit: 850, card: 2000 });
  });
  it('allow one plan for each start month, on the right kind of account', async () => {
    await put(plan('food', '2026-11', 8000));
    await expect(put(plan('food', '2026-11', 9000))).rejects.toThrow('already has a plan');
    await put(plan('food', '2026-12', 9000));
    await put(plan('all', '2026-11', 30_000, { carry: 'both' }));
    for (const id of ['bank', 'pay', 'aman', 'boss', 'sys-sort', 'nothing']) await expect(put(plan(id, '2026-11', 5)), id).rejects.toThrow();
    await expect(put(plan('fund', '2026-11', 5, { carry: 'left' }))).rejects.toThrow('Only spending plans');
    await put(plan('fund', '2026-11', 500));
  });
});

describe('goals', () => {
  const of = async (): Promise<ExtraOf<'goal'>[]> => (await db.extras.where('kind').equals('goal').toArray()) as ExtraOf<'goal'>[];
  it('share an investment 60% and 40%, and never more than 100%', async () => {
    const home = await put(goal('Home', [{ account: 'fund', how: 'percent', n: 6000 }]));
    await put(goal('Education', [{ account: 'fund', how: 'percent', n: 4000 }]));
    expect(goalStates(await of(), () => 50_000 * R).map((g) => g.saved / R)).toEqual([30_000, 20_000]);
    await expect(put(goal('Car', [{ account: 'fund', how: 'percent', n: 1 }]))).rejects.toThrow('More than 100%');
    const x = (await get(home)) as ExtraOf<'goal'>;
    await expect(save({ do: 'extra.edit', id: home, rev: x.rev, fields: goal('Home', [{ account: 'fund', how: 'percent', n: 6001 }]) })).rejects.toThrow('More than 100%');
    await save({ do: 'extra.trash', id: home, rev: x.rev });
    await put(goal('Car', [{ account: 'fund', how: 'percent', n: 5000 }]));
    await expect(save({ do: 'extra.restore', id: home, rev: (await get(home)).rev })).rejects.toThrow('More than 100%');
  });
  it('take fixed amounts first, and never use the same money twice', () => {
    const g = (id: string, links: Goal['links']): ExtraOf<'goal'> => ({ id, kind: 'goal', state: 'live', data: { name: id, target: 1, by: '', from: '', note: '', links } }) as ExtraOf<'goal'>;
    const goals = [g('b', [{ account: 'x', how: 'amount', n: 700 }]), g('a', [{ account: 'x', how: 'amount', n: 500 }, { account: 'y', how: 'percent', n: 10_000 }]), g('c', [{ account: 'x', how: 'percent', n: 3333 }])];
    for (const worth of [0, 1, 499, 500, 1000, 1200, 1300, 99_999_999_999_99, -50]) {
      const s = goalStates(goals, () => worth);
      const x = s.flatMap((q) => q.parts).filter((q) => q.link.account === 'x').reduce((n, q) => n + q.has, 0);
      expect(x).toBeLessThanOrEqual(Math.max(0, worth));
      expect(s.every((q) => Number.isSafeInteger(q.saved) && q.saved >= 0)).toBe(true);
    }
    const s = goalStates(goals, () => 1000);
    expect(s.map((q) => [q.goal.id, q.saved, q.parts[0]!.short])).toEqual([['a', 1500, false], ['b', 500, true], ['c', 0, false]]);
    expect(goalStates(goals, () => 1300)[2]!.saved).toBe(33);
  });
  it('can use only things the person owns', async () => {
    for (const id of ['kredit', 'food', 'pay', 'sys-opening', 'nothing']) await expect(put(goal('X', [{ account: id, how: 'amount', n: 5 }])), id).rejects.toThrow();
  });
});

describe('debt threads', () => {
  const find = async () => {
    const o = (await overview('2026-11'))!;
    return { acc: (id: string) => o.byId.get(id), o };
  };
  const thread = async (id: string) => {
    const { acc, o } = await find();
    const past = o.extras.filter((x): x is ExtraOf<'past'> => x.kind === 'past' && x.data.account === id);
    return { t: threadOf(acc(id)!, await db.entries.where('accounts').equals(id).toArray(), past, acc), balance: o.balances.get(id) ?? 0 };
  };
  const pay = (date: string, off: number, cost: number): EntryFields => r.payLoan({ date }, 'bank', 'kredit', (off + cost) * R, { principal: off * R, costs: [{ account: 'fees', amount: cost * R }] });

  it('match the KreditBee example, and change with the real entries', async () => {
    await entry(r.openingBalance('2026-10-01', 'kredit', -10_000 * R));
    await entry(pay('2026-11-01', 850, 150));
    const second = await entry(pay('2026-12-01', 870, 130));
    let { t, balance } = await thread('kredit');
    expect(t.rows.map((x) => [x.paid, x.off, x.cost, x.left].map((n) => n / R))).toEqual([[0, 0, 0, 10_000], [1000, 850, 150, 9150], [1000, 870, 130, 8280]]);
    expect([t.paid, t.off, t.cost, t.left, t.more].map((n) => n / R)).toEqual([2000, 1720, 280, 8280, 10_000]);
    expect(t.left).toBe(-balance);
    await save({ do: 'entry.trash', id: second, rev: (await db.entries.get(second))!.rev });
    ({ t, balance } = await thread('kredit'));
    expect([t.paid / R, t.left]).toEqual([1000, -balance]);
  });
  it('keep older payments for history only', async () => {
    await entry(r.openingBalance('2026-10-01', 'kredit', -5000 * R));
    const before = (await overview('2026-10'))!;
    await put({ kind: 'past', data: { account: 'kredit', date: '2026-05-01', paid: 2000 * R, cost: 300 * R, note: '' } });
    const after = (await overview('2026-10'))!;
    expect([after.net, after.spending, after.ready]).toEqual([before.net, before.spending, before.ready]);
    const { t } = await thread('kredit');
    expect([t.left, t.paid, t.pastPaid, t.pastCost].map((n) => n / R)).toEqual([5000, 0, 2000, 300]);
    expect(t.rows[0]!.past!.data.date).toBe('2026-05-01');
    await expect(put({ kind: 'past', data: { account: 'bank', date: '2026-05-01', paid: 5, cost: 0, note: '' } })).rejects.toThrow('only to money owed or lent');
  });
  it('work for money lent, with interest, money returned and money that will not come back', async () => {
    await entry(r.moveBetween({ date: '2026-11-01' }, (await find()).acc('bank')!, (await find()).acc('aman')!, 1000 * R));
    await entry(r.lentBack({ date: '2026-11-05' }, 'cash', 'aman', 400 * R, { account: 'gained', amount: 20 * R }));
    await entry(r.writeOff({ date: '2026-11-09' }, 'aman', 'lost', 100 * R));
    const { t, balance } = await thread('aman');
    expect(t.rows.map((x) => [x.more, x.paid, x.off, x.cost, x.left].map((n) => n / R))).toEqual([[1000, 0, 0, 0, 1000], [0, 420, 400, 20, 600], [0, 0, 100, 0, 500]]);
    expect(t.left).toBe(balance);
  });
  it('can set off lent and borrowed money without changing a bank balance', async () => {
    const { acc } = await find();
    await entry(r.moveBetween({ date: '2026-11-01' }, acc('bank')!, acc('aman')!, 1000 * R));
    await entry(r.moveBetween({ date: '2026-11-02' }, acc('sahil')!, acc('bank')!, 600 * R));
    const before = (await overview('2026-11'))!;
    await entry(r.moveBetween({ date: '2026-11-03' }, acc('aman')!, acc('sahil')!, 600 * R));
    const after = (await overview('2026-11'))!;
    expect([after.ready, after.net, after.income, after.spending]).toEqual([before.ready, before.net, before.income, before.spending]);
    expect([(await thread('aman')).t.left / R, (await thread('sahil')).t.left]).toEqual([400, 0]);
  });
  it('do not count ordinary card spending as interest', async () => {
    await entry(r.spend({ date: '2026-11-01' }, 'card', [{ account: 'food', amount: 900 * R }]));
    await entry(r.move({ date: '2026-11-20' }, 'bank', 'card', 500 * R));
    await entry(r.refund({ date: '2026-11-21' }, 'card', [{ account: 'food', amount: 100 * R }]));
    const { t } = await thread('card');
    expect([t.more, t.paid, t.off, t.cost, t.left].map((n) => n / R)).toEqual([900, 500, 600, 0, 300]);
  });
});

describe('investment lists', () => {
  const holding = (name: string, value: number, date: string, account = 'fund'): ExtraFields => ({ kind: 'holding', data: { account, name, from: 'D1', units: '10.12345678', cost: 100 * R, value: value * R, date } });
  it('give the account its value, and nothing is counted twice', async () => {
    await entry(r.move({ date: '2026-11-01' }, 'bank', 'fund', 1000 * R));
    await save({ do: 'value.add', id: newId(), fields: { account: 'fund', date: '2026-11-25', value: 5000 * R } });
    await put(holding('One', 700, '2026-11-10'));
    await put(holding('Two', 600, '2026-11-20'));
    let w = (await overview('2026-11'))!.worth.get('fund')!;
    expect([w.worth / R, w.cost / R, w.from, w.updated, w.items]).toEqual([1300, 1000, '2026-11-20', true, 2]);
    await entry(r.move({ date: '2026-11-22' }, 'bank', 'fund', 50 * R));
    w = (await overview('2026-11'))!.worth.get('fund')!;
    expect([w.worth / R, w.updated]).toEqual([1350, false]);
    expect((await overview('2026-11'))!.income).toBe(0);
    await expect(put(holding('Three', 5, '2026-11-20', 'ppf'))).rejects.toThrow('Only an investment account');
  });
});

describe('saved items', () => {
  it('refuse anything wrong', () => {
    const ok: ExtraFields[] = [plan('food', '2026-11', 5), goal('A', [{ account: 'fund', how: 'amount', n: 1 }]), bill('2026-11-05'), due('abc', '2026-11-05', 'paid'),
      { kind: 'payee', data: { name: 'Airtel', from: 'G5', account: '' } }, { kind: 'past', data: { account: 'kredit', date: '2026-11-05', paid: 5, cost: 5, note: '' } },
      { kind: 'holding', data: { account: 'fund', name: 'X', from: '', units: '', cost: 0, value: 0, date: '2026-11-05' } }];
    for (const x of ok) expect(isExtraFields(x), x.kind).toBe(true);
    const bad: [number, object][] = [[0, { from: '2026-13' }], [0, { amount: -1 }], [0, { amount: 1.5 }], [0, { warn: 101 }], [0, { carry: 'maybe' }], [0, { more: 1 }],
      [1, { name: ' ' }], [1, { target: 0 }], [1, { by: 'soon' }], [1, { links: [{ account: 'a', how: 'percent', n: 10_001 }] }], [1, { links: [{ account: 'a', how: 'amount', n: 1 }, { account: 'a', how: 'amount', n: 1 }] }],
      [2, { step: 0 }], [2, { start: '2026-11-06' }], [2, { end: '2026-11-04' }], [2, { every: 'hour' }], [2, { entry: { ...rentEntry('2026-11-05'), due: 'a:2026-11-05' } }],
      [3, { date: '2026-02-30' }], [3, { what: 'late' }], [4, { from: 'Z1' }], [5, { cost: 6 }], [5, { paid: 0 }], [6, { units: '-5' }], [6, { units: '1.123456789' }]];
    for (const [i, change] of bad) expect(isExtraFields({ kind: ok[i]!.kind, data: { ...ok[i]!.data, ...change } }), JSON.stringify(change)).toBe(false);
    for (const x of [null, 1, {}, { kind: 'toString', data: {} }, { kind: 'plan' }, { ...ok[0], extra: 1 }]) expect(isExtraFields(x)).toBe(false);
  });

  it('keep their accounts from being moved to Trash or changed to another type', async () => {
    const g = await put(goal('Home', [{ account: 'ppf', how: 'percent', n: 5000 }]));
    const acc = (await db.accounts.get('ppf'))!;
    const { rev, id, state, trashedAt, ...fields } = acc;
    await expect(save({ do: 'account.trash', id, rev })).rejects.toThrow('budget, bill, goal');
    await expect(save({ do: 'account.edit', id, rev, fields: { ...fields, type: 'bank' } })).rejects.toThrow('type and currency');
    await save({ do: 'extra.trash', id: g, rev: (await get(g)).rev });
    await save({ do: 'account.trash', id, rev });
    await expect(save({ do: 'extra.restore', id: g, rev: (await get(g)).rev })).rejects.toThrow('in Trash');
    await expect(save({ do: 'account.purge', id, rev: (await db.accounts.get(id))!.rev })).rejects.toThrow('still uses this account');
    expect((await emptyTrash()).ok).toBe(true);
    expect([await db.extras.count(), await db.accounts.get('ppf')]).toEqual([0, undefined]);
    expect([state, trashedAt]).toEqual(['live', null]);
  });

  it('can be changed, undone, restored and backed up', async () => {
    const id = await put({ kind: 'payee', data: { name: 'Airtel', from: 'G5', account: 'food' } });
    await expect(put({ kind: 'payee', data: { name: ' airtel ', from: '', account: '' } })).rejects.toThrow('already in your list');
    await expect(put({ kind: 'payee', data: { name: 'Other', from: '', account: 'bank' } })).rejects.toThrow('category');
    const edit = await save({ do: 'extra.edit', id, rev: (await get(id)).rev, fields: { kind: 'payee', data: { name: 'Airtel Fibre', from: 'G6', account: '' } } });
    await expect(save({ do: 'extra.edit', id, rev: (await get(id)).rev, fields: plan('food', '2026-11', 5) })).rejects.toThrow('not valid');
    expect((await listHistory(1)).changes[0]!.rows[0]!.now).toMatchObject({ data: { name: 'Airtel Fibre' } });
    await undo(edit);
    expect(await get(id)).toMatchObject({ key: 'payee|airtel', accounts: ['food'], data: { name: 'Airtel' } });
    await save({ do: 'extra.trash', id, rev: (await get(id)).rev });
    expect([(await listTrash()).extras.length, (await overview('2026-11'))!.trash]).toEqual([1, 1]);
    await save({ do: 'extra.restore', id, rev: (await get(id)).rev });
    await put(plan('food', '2026-11', 5));
    await put(due(await put(bill('2026-11-05')), '2026-11-05', 'skipped'));
    const data = structuredClone(await readAll());
    checkData(data);
    expect(data.extras.every(isExtra)).toBe(true);
    await replaceAll(data);
    expect(await readAll()).toEqual(data);
  });

  it('are checked fully in a backup', async () => {
    await put(goal('Home', [{ account: 'fund', how: 'percent', n: 6000 }]));
    await put(goal('Car', [{ account: 'fund', how: 'percent', n: 4000 }]));
    await put(plan('food', '2026-11', 5));
    await put(due(await put(bill('2026-11-05')), '2026-11-05', 'skipped'));
    const data = structuredClone(await readAll());
    checkData(structuredClone(data));
    const find = <K extends Extra['kind']>(d: BackupData, k: K): ExtraOf<K> => d.extras.find((x) => x.kind === k) as ExtraOf<K>;
    const wrong: [string, (d: BackupData) => unknown][] = [
      ['missing', (d) => d.extras.pop()], ['over 100%', (d) => (find(d, 'goal').data.links[0]!.n = 6001)], ['wrong account', (d) => { const x = find(d, 'plan'); x.data.account = 'bank'; x.key = 'plan|bank|2026-11'; x.accounts = ['bank']; }],
      ['wrong key', (d) => (find(d, 'plan').key = '')], ['wrong account list', (d) => (find(d, 'plan').accounts = [])], ['unknown bill', (d) => { const x = find(d, 'due'); x.data.repeat = 'gone'; x.key = 'due|gone|2026-11-05'; }],
      ['two plans', (d) => { d.extras.push({ ...find(d, 'plan'), id: 'other' }); d.counts[3]!++; }], ['unknown part', (d) => Object.assign(find(d, 'plan').data, { x: 1 })], ['wrong history', (d) => { const h = d.history.find((y) => y.item === 'extra')!; h.before = { id: h.id } as never; }],
      ['bad bill entry', (d) => (find(d, 'repeat').data.entry.lines[0]!.value += 1)], ['tags', (d) => (d.entries.push({} as never), d.counts[1]!++)],
    ];
    for (const [name, change] of wrong) {
      const d = structuredClone(data);
      change(d);
      expect(() => checkData(d), name).toThrow(BackupError);
    }
  });
});

describe('finding entries', () => {
  it('works by date, kind, tag, person, amount and missing details', async () => {
    await entry({ ...r.spend({ date: '2026-11-01', payee: 'Shop' }, 'bank', [{ account: 'food', amount: 100 * R }]), tags: ['Trip', 'Home'], who: 'Asha' });
    await entry({ ...r.spend({ date: '2026-11-10' }, 'card', [{ account: 'food', amount: 900 * R }]), tags: ['trip'] });
    await entry(r.earn({ date: '2026-11-20' }, 'bank', 'pay', 5000 * R));
    await entry(r.unknownIn({ date: '2026-12-01' }, 'cash', 10 * R));
    const dates = async (f: Parameters<typeof listEntries>[4], search = ''): Promise<string[]> => (await listEntries(50, search, '', new Map(), f)).entries.map((e) => e.date.slice(5));
    expect(await dates({})).toEqual(['12-01', '11-20', '11-10', '11-01']);
    expect(await dates({ from: '2026-11-10', to: '2026-11-20' })).toEqual(['11-20', '11-10']);
    expect(await dates({ kinds: ['income', 'sort'] })).toEqual(['12-01', '11-20']);
    expect(await dates({ tag: 'TRIP' })).toEqual(['11-10', '11-01']);
    expect(await dates({ who: 'asha' })).toEqual(['11-01']);
    expect(await dates({ least: 900 * R })).toEqual(['11-20', '11-10']);
    expect(await dates({ least: 10 * R, most: 100 * R })).toEqual(['12-01', '11-01']);
    expect(await dates({ needsDetails: true })).toEqual(['12-01']);
    expect(await dates({}, 'asha home')).toEqual(['11-01']);
    expect(await usedWords()).toEqual({ tags: ['Home', 'trip'], who: ['Asha'], payees: ['Shop'] });
    for (const tags of [['a', 'A'], [' a'], [''], ['a,b'], ['x'.repeat(31)], Array(11).fill(0).map((_, i) => 't' + i)]) await expect(entry({ ...r.earn({ date: '2026-11-20' }, 'bank', 'pay', 5), tags })).rejects.toThrow();
    for (const d of ['x', 'a:2026-13-01', 'a:2026-01-01:b', ':2026-01-01']) await expect(entry({ ...r.earn({ date: '2026-11-20' }, 'bank', 'pay', 5), due: d })).rejects.toThrow();
  });
});
