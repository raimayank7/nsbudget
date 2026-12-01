import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { checkData } from '../src/backup/data';
import {
  apply, checkTotals, createBudget, db, emptyTrash, getDevice, newId, newRev, readAll, replaceAll, SETUP, totalsOf, undo, undoRestore, type Command,
} from '../src/core/db';
import { isAccount, isDate, isEntry, isEntryFields, MAX_AMOUNT, OPENING, SORT, type AccountFields, type AccountType, type EntryFields } from '../src/core/model';
import { decimals, plainMoney, readMoney, showDate, showMoney } from '../src/core/money';
import { listEntries, listHistory, listTrash, overview, worthOf } from '../src/core/read';
import * as r from '../src/core/rules';
import { FIRST_CATEGORIES, FIRST_MONEY, toAccount } from '../src/core/starter';

const ACCOUNTS: [string, AccountType, boolean?][] = [
  ['hdfc', 'bank'], ['sbi', 'bank'], ['cash', 'cash'], ['fund', 'investment'], ['ppf', 'savings', true], ['epf', 'savings', true], ['waiting', 'waiting'], ['aman', 'lent'],
  ['kreditbee', 'loan'], ['advance', 'advance'], ['sahil', 'borrowed'], ['card', 'card'], ['house', 'thing'],
  ['salary', 'income'], ['work', 'income'], ['gained', 'income'], ['interest', 'expense'], ['fees', 'expense'], ['food', 'expense'], ['bad-debt', 'expense'], ['employer-pf', 'benefit'],
];
const account = (id: string, type: AccountType, locked = false): AccountFields => ({ name: id, type, currency: 'INR', from: '', locked, hidden: false, note: '' });
const W = { date: '2026-11-18' };
const R = 100;
const opening = (id: string, n: number): EntryFields => ({ date: '2026-11-01', kind: 'opening', payee: '', note: '', needsDetails: false, tags: [], who: '', due: '', lines: [{ account: id, amount: n, value: n }, { account: OPENING, amount: -n, value: -n }] });

async function fresh(): Promise<void> {
  await Promise.all(db.tables.map((t) => t.clear()));
  const made = await createBudget({ name: ' Home ', currency: 'INR' }, ACCOUNTS.map(([id, type, locked]): Command => ({ do: 'account.add', id, fields: account(id, type, locked) })));
  expect(made.ok).toBe(true);
}

async function add(...list: EntryFields[]): Promise<string[]> {
  const ids = list.map(() => newId());
  const x = await apply(newId(), list.map((fields, i): Command => ({ do: 'entry.add', id: ids[i]!, fields })));
  if (!x.ok) throw new Error(x.text);
  return ids;
}
const refused = async (...list: EntryFields[]): Promise<string> => {
  const before = await readAll();
  const x = await apply(newId(), list.map((fields): Command => ({ do: 'entry.add', id: newId(), fields })));
  expect(x.ok).toBe(false);
  expect(await readAll()).toEqual(before);
  return x.ok ? '' : x.text;
};
const balance = async (id: string): Promise<number> => ((await overview('2026-11'))!.balances.get(id) ?? 0) / R;

async function totalsAreRight(): Promise<void> {
  const want = [...totalsOf(await db.entries.toArray(), (await db.settings.get('settings'))!.monthStart ?? 1)].sort();
  const have = (await db.totals.toArray()).map((t) => [t.key, t.sum]).sort();
  expect(have).toEqual(want);
  expect((await db.totals.toArray()).reduce((n, t) => n + t.sum, 0)).toBe(0);
}

describe('money', () => {
  it('is read exactly, or not at all', () => {
    const ok: [string, string, number][] = [['500', 'INR', 50000], ['₹ 1,23,456.7', 'INR', 12345670], ['Rs. 0.01', 'INR', 1], ['rs5', 'INR', 500], ['1000', 'JPY', 1000], ['1.234', 'KWD', 1234], ['0.29', 'INR', 29], ['1.15', 'INR', 115], ['9999999999.99', 'INR', 999999999999]];
    for (const [t, c, n] of ok) expect(readMoney(t, c), t).toBe(n);
    for (const t of ['', '0', '0.00', '-5', '1.234', '1,,000', '1,', ',5', '5.', '.5', '1e3', '5 5', '10000000000.01', '9'.repeat(30), '५००', 'abc', '₹']) expect(readMoney(t, 'INR'), t).toBeNull();
    expect(readMoney('1.5', 'JPY')).toBeNull();
    expect(readMoney('0', 'INR', true)).toBe(0);
  });
  it('is shown correctly, even in very large totals', () => {
    expect(showMoney(1234567890, 'INR')).toBe('₹1,23,45,678.90');
    expect(showMoney(-5, 'INR')).toBe('-₹0.05');
    expect(showMoney(9007199254740991, 'INR')).toBe('₹9,00,71,99,25,47,409.91');
    expect(plainMoney(-123405, 'INR')).toBe('-1234.05');
    expect([decimals('INR'), decimals('JPY'), decimals('KWD')]).toEqual([2, 0, 3]);
    expect(showMoney(1500, 'JPY')).toMatch(/1,500$/);
    expect(showDate('2026-11-08')).toBe('8 Nov 2026');
    for (let n = 1; n < 1e12; n = n * 7 + 3) if (n <= MAX_AMOUNT) expect(readMoney(plainMoney(n, 'INR'), 'INR')).toBe(n);
  });
  it('works out percentages exactly', () => {
    expect(r.percentOf(20000 * R, 1200, R)).toBe(2400 * R);
    expect(r.percentOf(20000 * R, 833, R)).toBe(1666 * R);
    expect(r.percentOf(15001 * R, 1200, R)).toBe(1800 * R);
    expect(r.percentOf(25000 * R, 833, 1)).toBe(208250);
    expect(r.percentOf(MAX_AMOUNT, 10000)).toBe(MAX_AMOUNT);
    expect(() => r.percentOf(100, 10001)).toThrow();
  });
  it('checks real dates', () => {
    expect([isDate('2028-02-29'), isDate('2027-02-29'), isDate('2026-11-31'), isDate('1899-12-31'), isDate('2026-1-1'), isDate(null)]).toEqual([true, false, false, false, false, false]);
  });
});

describe('the 12 examples', () => {
  beforeEach(fresh);

  it('1 to 8 give the totals worked out separately', async () => {
    await add(opening('hdfc', 50000 * R), opening('sbi', 10000 * R), opening('cash', 2000 * R), opening('kreditbee', -10000 * R));
    const before = (await overview('2026-11'))!;
    expect([before.own, before.owe, before.net, before.income, before.spending].map((n) => n / R)).toEqual([62000, 10000, 52000, 0, 0]);
    await add(
      r.move(W, 'hdfc', 'fund', 500 * R),
      r.payLoan(W, 'hdfc', 'kreditbee', 1000 * R, { principal: 850 * R, costs: [{ account: 'interest', amount: 150 * R }] }),
      r.earn(W, 'cash', 'work', 10000 * R),
      r.advanceIn(W, 'hdfc', 'advance', 5000 * R),
      r.lend(W, 'hdfc', 'aman', 1000 * R),
      r.borrow(W, 'cash', 'sahil', 1500 * R),
      r.move(W, 'hdfc', 'sbi', 5000 * R),
      r.move(W, 'hdfc', 'ppf', 500 * R),
    );
    const o = (await overview('2026-11'))!;
    const b = (id: string): number => o.balances.get(id)! / R;
    expect(['hdfc', 'sbi', 'cash', 'fund', 'ppf', 'aman', 'kreditbee', 'advance', 'sahil'].map(b)).toEqual([47000, 15000, 13500, 500, 500, 1000, -9150, -5000, -1500]);
    expect([o.own, o.owe, o.net, o.income, o.spending].map((n) => n / R)).toEqual([77500, 15650, 61850, 10000, 150]);
    expect(o.net - before.net).toBe(o.income - o.spending);
    expect(o.ready / R).toBe(47000 + 15000 + 13500); /* PPF, the fund and money lent are not ready to spend */
    await totalsAreRight();
  });

  it('1: an investment shows the last typed value plus later money', async () => {
    await add(opening('hdfc', 5000 * R), r.move({ date: '2026-10-18' }, 'hdfc', 'fund', 500 * R));
    let o = (await overview('2026-11'))!;
    expect(o.worth.get('fund')).toBeUndefined();
    const id = newId();
    expect((await apply(newId(), [{ do: 'value.add', id, fields: { account: 'fund', date: '2026-10-31', value: 520 * R } }])).ok).toBe(true);
    await add(r.move(W, 'hdfc', 'fund', 500 * R), r.move({ date: '2026-10-31' }, 'hdfc', 'fund', 100 * R));
    o = (await overview('2026-11'))!;
    expect(o.worth.get('fund')).toEqual({ worth: 1020 * R, cost: 1100 * R, from: '2026-10-31', updated: false, items: 0 });
    expect([o.income, o.spending]).toEqual([0, 0]);
    const again = await apply(newId(), [{ do: 'value.add', id: newId(), fields: { account: 'fund', date: '2026-10-31', value: 1 } }]);
    expect(!again.ok && again.text).toContain('already has a value');
    expect((await apply(newId(), [{ do: 'value.add', id: newId(), fields: { account: 'hdfc', date: '2026-10-31', value: 1 } }])).ok).toBe(false);
    expect(worthOf('x', 7, [], [])).toEqual({ worth: 7, cost: 7, from: null, updated: false, items: 0 });
  });

  it('2: a loan payment can wait for its details, and adding them does not add another payment', async () => {
    await add(opening('hdfc', 5000 * R), opening('kreditbee', -10000 * R));
    const [id] = await add(r.payLoan(W, 'hdfc', 'kreditbee', 1000 * R, null));
    expect([await balance('kreditbee'), await balance('interest'), await balance('hdfc')]).toEqual([-9000, 0, 4000]);
    const e = (await db.entries.get(id!))!;
    expect(e.needsDetails).toBe(true);
    const { principal, interest } = r.splitFromOwed(1000 * R, 10000 * R, 9150 * R);
    const fields = r.fixLoanPayment(e, 'kreditbee', { principal, costs: [{ account: 'interest', amount: interest }] });
    expect((await apply(newId(), [{ do: 'entry.edit', id: id!, rev: e.rev, fields }])).ok).toBe(true);
    expect([await balance('kreditbee'), await balance('interest'), await balance('hdfc')]).toEqual([-9150, 150, 4000]);
    expect((await db.entries.get(id!))!.needsDetails).toBe(false);
    expect(await db.entries.count()).toBe(3);
    expect(() => r.payLoan(W, 'hdfc', 'kreditbee', 1000, { principal: 900, costs: [{ account: 'interest', amount: 50 }] })).toThrow('add up');
    expect(() => r.splitFromOwed(100, 1000, 800)).toThrow();
    await totalsAreRight();
  });

  it('3: money for an unknown reason is in cash, but is not income until it is sorted', async () => {
    const [id] = await add(r.unknownIn(W, 'cash', 10000 * R));
    let o = (await overview('2026-11'))!;
    expect([o.balances.get('cash')! / R, o.income, o.toSort]).toEqual([10000, 0, 1]);
    const e = (await db.entries.get(id!))!;
    expect((await apply(newId(), [{ do: 'entry.edit', id: id!, rev: e.rev, fields: r.earn(W, 'cash', 'work', 10000 * R) }])).ok).toBe(true);
    o = (await overview('2026-11'))!;
    expect([o.balances.get('cash')! / R, o.income / R, o.toSort, o.balances.get(SORT)]).toEqual([10000, 10000, 0, 0 || undefined]);
  });

  it('4: an advance is income only when earned, and can be returned', async () => {
    await add(r.advanceIn(W, 'hdfc', 'advance', 5000 * R), r.advanceEarned(W, 'advance', 'work', 3000 * R), r.advanceBack(W, 'advance', 'hdfc', 2000 * R));
    const o = (await overview('2026-11'))!;
    expect([await balance('hdfc'), await balance('advance'), o.income / R]).toEqual([3000, 0, 3000]);
  });

  it('5 and 6: lending and borrowing are never spending or income', async () => {
    await add(opening('hdfc', 5000 * R), r.lend(W, 'hdfc', 'aman', 1000 * R), r.lentBack(W, 'cash', 'aman', 400 * R, { account: 'gained', amount: 25 * R }), r.borrow(W, 'cash', 'sahil', 1500 * R));
    let o = (await overview('2026-11'))!;
    expect([await balance('aman'), await balance('cash'), await balance('sahil'), o.income / R, o.spending]).toEqual([600, 1925, -1500, 25, 0]);
    await add(r.writeOff(W, 'aman', 'bad-debt', 600 * R), r.payLoan(W, 'cash', 'sahil', 1500 * R, { principal: 1500 * R, costs: [] }));
    o = (await overview('2026-11'))!;
    expect([await balance('aman'), await balance('sahil'), o.spending / R]).toEqual([0, 0, 600]);
  });

  it('7: only a transfer fee is spending', async () => {
    await add(opening('hdfc', 10000 * R), r.move(W, 'hdfc', 'sbi', 5000 * R, { account: 'fees', amount: 5 * R }));
    const o = (await overview('2026-11'))!;
    expect([await balance('hdfc'), await balance('sbi'), o.spending / R, o.income]).toEqual([4995, 5000, 5, 0]);
  });

  it('9: the whole salary is income once, and PF is not spending or counted twice', async () => {
    const pf = r.percentOf(20000 * R, 1200, R);
    await add(r.salary(W, 'salary', 30000 * R, [{ account: 'hdfc', amount: 30000 * R - pf }], [{ account: 'waiting', amount: pf }]));
    let o = (await overview('2026-11'))!;
    expect([o.income / R, o.spending, await balance('hdfc'), await balance('waiting'), o.ready / R]).toEqual([30000, 0, 27600, 2400, 27600]);
    await add(r.move({ date: '2026-12-10' }, 'waiting', 'epf', pf), r.employerBenefit({ date: '2026-12-10' }, 'epf', 'employer-pf', 734 * R));
    o = (await overview('2026-12'))!;
    expect([await balance('waiting'), await balance('epf'), o.income, o.benefits / R, o.net / R, o.ready / R]).toEqual([0, 3134, 0, 734, 30734, 27600]);
    expect(() => r.salary(W, 'salary', 100, [{ account: 'hdfc', amount: 50 }], [{ account: 'epf', amount: 49 }])).toThrow('add up');
  });

  it('a card bill, refund and salary advance are not counted twice', async () => {
    await add(opening('hdfc', 5000 * R), r.spend(W, 'card', [{ account: 'food', amount: 700 * R }, { account: 'fees', amount: 50 * R }]), r.refund(W, 'card', [{ account: 'food', amount: 100 * R }]), r.move(W, 'hdfc', 'card', 650 * R));
    let o = (await overview('2026-11'))!;
    expect([await balance('card'), o.spending / R, o.net / R]).toEqual([0, 650, 4350]);
    await add(r.advanceIn(W, 'hdfc', 'advance', 2000 * R), r.salary(W, 'salary', 10000 * R, [{ account: 'hdfc', amount: 8000 * R }], [{ account: 'advance', amount: 2000 * R }]));
    o = (await overview('2026-11'))!;
    expect([await balance('advance'), o.income / R, o.net / R]).toEqual([0, 10000, 14350]);
  });
});

describe('wrong entries', () => {
  beforeEach(fresh);
  const raw = (kind: EntryFields['kind'], lines: [string, number][]): EntryFields => ({ date: '2026-11-01', kind, payee: '', note: '', needsDetails: false, tags: [], who: '', due: '', lines: lines.map(([a, n]) => ({ account: a, amount: n, value: n })) });

  it('are refused, and nothing is saved', async () => {
    const wrong: EntryFields[] = [
      raw('expense', [['fund', 5], ['hdfc', -5]]), raw('expense', [['kreditbee', 5], ['hdfc', -5]]), raw('loan-payment', [['interest', 5], ['hdfc', -5]]),
      raw('income', [['hdfc', 5], ['sahil', -5]]), raw('income', [['hdfc', 5], ['advance', -5]]), raw('transfer', [['food', 5], ['hdfc', -5]]), raw('transfer', [['hdfc', 5], ['work', -5]]),
      raw('lend', [['food', 5], ['hdfc', -5]]), raw('borrow', [['cash', 5], ['work', -5]]), raw('salary', [['hdfc', 5], ['kreditbee', -5]]), raw('opening', [['hdfc', 5], ['sbi', -5]]),
      raw('sort', [['hdfc', 5], ['sbi', -5]]), raw('opening', [['sys-sort', 5], ['sys-opening', -5]]), raw('benefit', [['epf', 5], ['work', -5]]), raw('lent-back', [['cash', 5], ['work', -5]]),
      raw('adjust', [['hdfc', 5], ['sbi', -5]]), raw('adjust', [['food', 5], ['work', -5]]), raw('advance-earned', [['advance', 5], ['cash', -5]]),
      raw('expense', [['food', 5], ['nobody', -5]]), { ...raw('expense', [['food', 5], ['hdfc', -5]]), needsDetails: true },
    ];
    for (const e of wrong) expect(await refused(e), JSON.stringify(e.lines)).not.toBe('');
    for (const lines of [[['food', 5], ['hdfc', -4]], [['food', 5]], [['food', 0], ['hdfc', 0]], [['food', 1.5], ['hdfc', -1.5]], [['food', MAX_AMOUNT + 1], ['hdfc', -MAX_AMOUNT - 1]], [['hdfc', 5], ['hdfc', -5]]] as [string, number][][]) {
      const e = raw('expense', lines);
      expect(isEntryFields(e)).toBe(false);
      await refused(e);
    }
    await refused(raw('expense', [['food', 5], ['hdfc', -5]]), raw('expense', [['food', 5], ['nobody', -5]]));
    const foreign = raw('expense', [['food', 5], ['hdfc', -5]]);
    foreign.lines[0]!.amount = 6;
    expect(await refused(foreign)).toContain('Foreign');
    expect(isEntryFields({ ...foreign, extra: 1 })).toBe(false);
    expect(isEntryFields({ ...foreign, kind: 'toString' })).toBe(false);
    expect(isAccount({ ...account('x', 'bank'), type: 'constructor', id: 'x', rev: newRev(), state: 'live', trashedAt: null })).toBe(false);
  });
  it('are stopped before any total becomes too large to be exact', async () => {
    const e = raw('expense', [['food', MAX_AMOUNT], ['hdfc', -MAX_AMOUNT]]);
    await expect(async () => {
      for (let i = 0; i < 100; i++) await add(...Array.from({ length: 100 }, () => e));
    }).rejects.toThrow('too large');
    await totalsAreRight();
    checkData(structuredClone(await readAll()));
  });
  it('have new IDs that stay in order, even if the clock goes back', () => {
    const t = Date.now() + 1e6;
    const ids = [newId(t), newId(t), newId(t + 5), newId(t - 9999), ...Array.from({ length: 2000 }, () => newId(t + 5)), newId(t + 6)];
    expect([...ids].sort()).toEqual(ids);
    expect(ids.every((x) => /^[a-z0-9-]{1,40}$/.test(x)) && new Set(ids).size === ids.length).toBe(true);
  });
  it('can always be restored if they could be saved, even with huge amounts in and out', async () => {
    const out = raw('transfer', [['sbi', MAX_AMOUNT], ['hdfc', -MAX_AMOUNT]]);
    const back = raw('transfer', [['hdfc', MAX_AMOUNT], ['sbi', -MAX_AMOUNT]]);
    for (let i = 0; i < 50; i++) await add(...Array.from({ length: 200 }, (_, n) => (n % 2 ? back : out)));
    const data = structuredClone(await readAll());
    expect(BigInt(data.total) > BigInt(Number.MAX_SAFE_INTEGER)).toBe(true);
    checkData(data);
    data.entries.sort((a, b) => b.lines[0]!.account < a.lines[0]!.account ? 1 : -1);
    expect([...totalsOf(data.entries, 1)]).toEqual([]);
  });
});

describe('saving', () => {
  beforeEach(fresh);
  const e1 = r.spend(W, 'cash', [{ account: 'food', amount: 100 }]);
  const e2 = r.spend(W, 'cash', [{ account: 'food', amount: 250 }]);

  it('does a repeated save only once, even if it is sent many times together', async () => {
    const saveId = newId();
    const c: Command[] = [{ do: 'entry.add', id: newId(), fields: e1 }];
    const all = await Promise.all(Array.from({ length: 8 }, () => apply(saveId, c)));
    expect(all.filter((x) => x.ok && !x.again)).toHaveLength(1);
    expect(all.every((x) => x.ok && JSON.stringify(x.revs) === JSON.stringify((all[0] as { revs: unknown }).revs))).toBe(true);
    expect(await db.entries.count()).toBe(1);
    const turned = [{ fields: Object.fromEntries(Object.entries(e1).reverse()), id: c[0]!.id, do: 'entry.add' }] as unknown as Command[];
    expect(await apply(saveId, turned)).toMatchObject({ ok: true, again: true });
    expect(await apply(saveId, [{ do: 'entry.add', id: newId(), fields: e2 }])).toMatchObject({ ok: false, why: 'reused' });
  });

  it('gives a repeated save its own version, so it cannot replace a newer change', async () => {
    const id = newId();
    const saveId = newId();
    const first = await apply(saveId, [{ do: 'entry.add', id, fields: e1 }]);
    if (!first.ok) throw new Error();
    const rev = first.revs[0]![1]!;
    expect((await apply(newId(), [{ do: 'entry.edit', id, rev, fields: e2 }])).ok).toBe(true);
    expect(await apply(saveId, [{ do: 'entry.add', id, fields: e1 }])).toEqual({ ok: true, again: true, revs: [[id, rev]] });
    expect(await apply(newId(), [{ do: 'entry.edit', id, rev, fields: e1 }])).toMatchObject({ ok: false, why: 'changed' });
    expect(await balance('food')).toBe(2.5);
  });

  it('lets only one of two changes to the same version win', async () => {
    const [id] = await add(e1);
    const { rev } = (await db.entries.get(id!))!;
    const two = await Promise.all([apply(newId(), [{ do: 'entry.edit', id: id!, rev, fields: e2 }]), apply(newId(), [{ do: 'entry.trash', id: id!, rev }])]);
    expect(two.filter((x) => x.ok)).toHaveLength(1);
    await totalsAreRight();
  });
});

describe('trash, history and undo', () => {
  beforeEach(fresh);
  const e1 = r.spend({ ...W, payee: 'SECRET-SHOP' }, 'cash', [{ account: 'food', amount: 100 }]);
  const e2 = r.spend(W, 'cash', [{ account: 'food', amount: 250 }]);
  const rev = async (id: string): Promise<string> => (await db.entries.get(id))!.rev;

  it('moves an entry out of the totals and back, then deletes it and its history details forever', async () => {
    const [id] = await add(e1);
    expect((await apply(newId(), [{ do: 'entry.edit', id: id!, rev: await rev(id!), fields: e2 }])).ok).toBe(true);
    expect(await apply(newId(), [{ do: 'entry.purge', id: id!, rev: await rev(id!) }])).toMatchObject({ ok: false, why: 'rule' });
    await apply(newId(), [{ do: 'entry.trash', id: id!, rev: await rev(id!) }]);
    expect([await balance('food'), (await listEntries(10)).entries.length, (await listTrash()).entries.length, (await overview('2026-11'))!.trash]).toEqual([0, 0, 1, 1]);
    expect(await apply(newId(), [{ do: 'entry.edit', id: id!, rev: await rev(id!), fields: e1 }])).toMatchObject({ ok: false });
    await apply(newId(), [{ do: 'entry.restore', id: id!, rev: await rev(id!) }]);
    expect(await balance('food')).toBe(2.5);
    await apply(newId(), [{ do: 'entry.trash', id: id!, rev: await rev(id!) }]);
    expect((await emptyTrash()).ok).toBe(true);
    expect(await db.entries.count()).toBe(0);
    expect(JSON.stringify(await readAll())).not.toContain('SECRET-SHOP');
    const h = await listHistory(50);
    expect(h.changes[0]!.rows[0]!.what).toBe('purge');
    expect(h.changes.every((c) => !c.canUndo)).toBe(true);
    expect((await emptyTrash()).ok).toBe(true);
    await totalsAreRight();
  });

  it('undoes each kind of change, and can undo the undo', async () => {
    const save = newId();
    const id = newId();
    await apply(save, [{ do: 'entry.add', id, fields: e1 }]);
    const edit = newId();
    await apply(edit, [{ do: 'entry.edit', id, rev: await rev(id), fields: e2 }]);
    expect(await undo(save)).toMatchObject({ ok: false, why: 'changed' });
    expect((await undo(edit)).ok).toBe(true);
    expect(await balance('food')).toBe(1);
    expect(await undo(edit)).toMatchObject({ ok: false, why: 'rule' });
    const h = await listHistory(10);
    expect(h.changes[0]!.undoOf).toBe(h.changes[1]!.batch);
    expect((h.changes[1]!.rows[0]!.before as EntryFields).lines[0]!.value).toBe(100);
    expect((h.changes[1]!.rows[0]!.now as EntryFields).lines[0]!.value).toBe(250);
    expect((await undo(h.changes[0]!.batch)).ok).toBe(true);
    expect(await balance('food')).toBe(2.5);
    const trash = newId();
    await apply(trash, [{ do: 'entry.trash', id, rev: await rev(id) }]);
    expect((await undo(trash)).ok).toBe(true);
    expect([await balance('food'), (await db.entries.get(id))!.trashedAt]).toEqual([2.5, null]);
    expect(await undo(SETUP)).toMatchObject({ ok: false });
    expect(await undo('nothing')).toMatchObject({ ok: false, why: 'missing' });
    await totalsAreRight();
  });

  it('undoes a group of changes together, or not at all', async () => {
    const group = newId();
    const fields = account('New bank', 'bank');
    const [acc, ent] = [newId(), newId()];
    expect((await apply(group, [{ do: 'account.add', id: acc, fields }, { do: 'entry.add', id: ent, fields: opening(acc, 500) }])).ok).toBe(true);
    const [later] = await add(r.spend(W, acc, [{ account: 'food', amount: 5 }]));
    const before = await readAll();
    expect(await undo(group)).toMatchObject({ ok: false, why: 'rule' });
    expect(await readAll()).toEqual(before);
    await apply(newId(), [{ do: 'entry.trash', id: later!, rev: await rev(later!) }]);
    expect((await undo(group)).ok).toBe(true);
    expect([(await db.accounts.get(acc))!.state, (await db.entries.get(ent))!.state]).toEqual(['trash', 'trash']);
    expect(await apply(newId(), [{ do: 'entry.restore', id: ent, rev: await rev(ent) }])).toMatchObject({ ok: false, why: 'rule' });
    expect((await emptyTrash()).ok).toBe(true);
    expect(await db.accounts.get(acc)).toBeUndefined();
    await totalsAreRight();
  });

  it('protects accounts', async () => {
    const get = async (id: string) => (await db.accounts.get(id))!;
    const edit = async (id: string, f: Partial<AccountFields>) => {
      const { id: _i, rev: v, state: _s, trashedAt: _t, ...rest } = await get(id);
      return apply(newId(), [{ do: 'account.edit', id, rev: v, fields: { ...rest, ...f } }]);
    };
    expect((await edit('cash', { name: ' My cash ', hidden: true })).ok).toBe(true);
    expect((await get('cash')).name).toBe('My cash');
    expect((await edit('sbi', { type: 'savings' })).ok).toBe(true);
    await add(r.spend(W, 'cash', [{ account: 'food', amount: 5 }]));
    expect(await edit('cash', { type: 'bank' })).toMatchObject({ ok: false, why: 'rule' });
    expect(await edit('hdfc', { currency: 'USD' })).toMatchObject({ ok: false, why: 'rule' });
    expect(await edit(SORT, { name: 'x' })).toMatchObject({ ok: false, why: 'rule' });
    expect(await apply(newId(), [{ do: 'account.add', id: newId(), fields: account(' HDFC ', 'bank') }])).toMatchObject({ ok: false, why: 'rule' });
    expect(await apply(newId(), [{ do: 'account.add', id: newId(), fields: account('x', 'opening') }])).toMatchObject({ ok: false, why: 'rule' });
    expect(await apply(newId(), [{ do: 'account.trash', id: 'cash', rev: (await get('cash')).rev }])).toMatchObject({ ok: false, why: 'rule' });
    expect((await apply(newId(), [{ do: 'account.trash', id: 'house', rev: (await get('house')).rev }])).ok).toBe(true);
    await refused(opening('house', 5));
    const s = (await db.settings.get('settings'))!;
    expect(await apply(newId(), [{ do: 'settings.edit', id: 'settings', rev: s.rev, fields: { name: 'New', currency: 'USD' } }])).toMatchObject({ ok: false, why: 'rule' });
    expect((await apply(newId(), [{ do: 'settings.edit', id: 'settings', rev: s.rev, fields: { name: 'New', currency: 'INR' } }])).ok).toBe(true);
  });

  it('shows and repairs damaged totals', async () => {
    await add(e1, e2);
    expect((await checkTotals()).wrong).toBe(0);
    await db.totals.update('food|2026-11', { sum: 1 });
    await db.totals.add({ key: 'food|2020-01', account: 'food', month: '2020-01', sum: 9 });
    expect(await checkTotals()).toEqual({ entries: 2, wrong: 2 });
    await totalsAreRight();
  });

  it('finds entries by words and account, newest first', async () => {
    await add(e1, { ...e2, date: '2026-11-20', note: 'Big lunch' }, r.move({ date: '2026-11-19' }, 'hdfc', 'sbi', 5));
    const o = (await overview('2026-11'))!;
    const days = async (...a: [number, string?, string?]) => (await listEntries(a[0], a[1], a[2], o.byId)).entries.map((e) => e.date.slice(8));
    expect(await days(10)).toEqual(['20', '19', '18']);
    expect(await days(10, 'LUNCH food')).toEqual(['20']);
    expect(await days(10, 'sbi')).toEqual(['19']);
    expect(await days(10, '', 'cash')).toEqual(['20', '18']);
    expect(await days(10, 'secret', 'cash')).toEqual(['18']);
    expect((await listEntries(2)).more).toBe(true);
  });
});

describe('random test', () => {
  it('always keeps totals, history and backups correct', async () => {
    let x = 2026;
    const rnd = (n: number): number => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0), Math.floor((x / 4294967296) * n));
    const pick = <T>(a: T[]): T => a[rnd(a.length)]!;
    for (let round = 0; round < 6; round++) {
      await fresh();
      const batches: string[] = [];
      let done = 0;
      let stopped = 0;
      for (let i = 0; i < 90; i++) {
        const w = { date: `2026-${String(1 + rnd(12)).padStart(2, '0')}-${String(1 + rnd(28)).padStart(2, '0')}` };
        const n = 1 + rnd(100000);
        const make = pick([
          () => r.spend(w, pick(['cash', 'hdfc', 'card']), [{ account: 'food', amount: n }, { account: 'fees', amount: 1 + rnd(50) }]), () => r.earn(w, pick(['cash', 'hdfc']), 'work', n),
          () => r.move(w, 'hdfc', pick(['sbi', 'fund', 'ppf', 'card']), n), () => r.payLoan(w, 'hdfc', 'kreditbee', n, null), () => r.unknownIn(w, 'cash', n),
          () => r.lend(w, 'cash', 'aman', n), () => r.advanceIn(w, 'hdfc', 'advance', n), () => r.salary(w, 'salary', n + 5, [{ account: 'hdfc', amount: n }], [{ account: 'epf', amount: 5 }]),
        ]);
        const all = await db.entries.toArray();
        const saveId = newId();
        const what = rnd(12);
        let result;
        if (what < 5 || !all.length) result = await apply(saveId, Array.from({ length: 1 + rnd(3) }, (): Command => ({ do: 'entry.add', id: newId(), fields: make() })));
        else if (what < 7) result = await apply(saveId, [{ do: 'entry.edit', id: pick(all).id, rev: pick(all).rev, fields: make() }]);
        else if (what === 7) {
          const e = pick(all);
          result = await apply(saveId, [{ do: 'entry.edit', id: e.id, rev: e.rev, fields: make() }]);
        } else if (what < 10) {
          const e = pick(all);
          result = await apply(saveId, [{ do: e.state === 'live' ? 'entry.trash' : pick(['entry.restore', 'entry.restore', 'entry.purge']), id: e.id, rev: e.rev } as Command]);
        } else {
          result = batches.length ? await undo(pick(batches)) : { ok: false };
          if (result.ok) batches.push(...(await listHistory(1)).changes.map((c) => c.batch));
        }
        if (result.ok) {
          done++;
          if (what < 10) batches.push(saveId);
        } else stopped++;
        await totalsAreRight();
      }
      expect([done > 40, stopped > 3]).toEqual([true, true]);
      const data = await readAll();
      checkData(structuredClone(data));
      expect(data.entries.every(isEntry)).toBe(true);
      await replaceAll(structuredClone(data));
      expect(await readAll()).toEqual(data);
      await totalsAreRight();
      expect((await checkTotals()).wrong).toBe(0);
    }
  }, 120_000);
});

describe('setup and restore', () => {
  it('makes a budget with all its first accounts, or nothing', async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    expect(await overview('2026-11')).toBeNull();
    expect((await apply(newId(), [{ do: 'account.add', id: newId(), fields: account('x', 'bank') }])).ok).toBe(false);
    const all = [...FIRST_MONEY, ...FIRST_CATEGORIES].map((c): Command => ({ do: 'account.add', id: newId(), fields: toAccount(c, 'INR') }));
    expect((await createBudget({ name: 'X', currency: 'INR' }, [...all, all[0]!])).ok).toBe(false);
    expect([await db.settings.count(), await db.accounts.count(), await db.history.count()]).toEqual([0, 0, 0]);
    expect((await createBudget({ name: '  ', currency: 'INR' }, [])).ok).toBe(false);
    const two = await Promise.all([createBudget({ name: 'X', currency: 'INR' }, all), createBudget({ name: 'Y', currency: 'INR' }, all)]);
    expect(two.filter((t) => t.ok)).toHaveLength(1);
    expect([await db.accounts.count(), await db.settings.count()]).toEqual([all.length + 2, 1]);
  });

  it('keeps the old budget if a restore fails part-way, and can undo a restore', async () => {
    await fresh();
    await add(opening('cash', 100));
    const old = await readAll();
    const broken = structuredClone(old);
    broken.entries.push(broken.entries[0]!);
    await expect(replaceAll(broken)).rejects.toThrow();
    expect([await readAll(), await db.safety.count()]).toEqual([old, 0]);
    await fresh();
    await add(opening('cash', 999));
    const other = await readAll();
    await replaceAll(structuredClone(old));
    expect([await readAll(), await balance('cash')]).toEqual([old, 1]);
    expect(await undoRestore()).toBe(true);
    expect(await readAll()).toEqual(other);
    await add(opening('hdfc', 5));
    await totalsAreRight();
    expect(await getDevice('nothing')).toBeNull();
  });
});
