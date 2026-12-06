import { describe, expect, it } from 'vitest';
import { amountOn, dueOf, expiryOf, nextOf, reachDate, remindersOf, rulesOf, toAdd, type Auto } from '../src/core/auto';
import type { ExtraOf } from '../src/core/extras';
import { checkRules, type Account, type AccountType, type Entry, type EntryFields } from '../src/core/model';
import { move, openingBalance } from '../src/core/rules';

const acc = (id: string, type: AccountType, name = id): Account => ({ id, name, type, currency: 'INR', from: '', locked: false, hidden: false, note: '', rev: '0'.repeat(16), state: 'live', trashedAt: null });
const accounts = [acc('opening', 'opening', 'Opening'), acc('bank', 'bank'), acc('fd', 'savings', 'HDFC FD'), acc('rd', 'savings', 'Post office RD'), acc('ppf', 'savings', 'PPF'),
  acc('mf', 'investment', 'Index fund'), acc('loan', 'loan', 'Home loan'), acc('car', 'thing', 'Car'), acc('int', 'income', 'Interest'), acc('loanint', 'expense', 'Loan interest'),
  acc('dep', 'expense', 'Depreciation'), acc('card', 'card', 'HDFC card'), acc('rent', 'expense', 'Rent'), acc('pay', 'income', 'Salary')];
const byId = new Map(accounts.map((a) => [a.id, a]));
const ok = (e: EntryFields | null): void => { expect(e).not.toBeNull(); expect(() => checkRules(e!, (id) => byId.get(id), 'INR')).not.toThrow(); };
let n = 0;
const ent = (f: EntryFields): Entry => ({ ...f, id: 'e' + String(++n).padStart(15, '0'), rev: '0'.repeat(16), state: 'live', trashedAt: null, accounts: f.lines.map((l) => l.account) } as Entry);
const auto = (id: string, data: Auto): ExtraOf<'auto'> => ({ id: id.padEnd(16, '0'), kind: 'auto', data, key: '', accounts: [], rev: '0'.repeat(16), state: 'live', trashedAt: null } as ExtraOf<'auto'>);

describe('things NSBudget adds by itself', () => {
  it('cumulative FD: interest each quarter into the FD, and the whole amount back to the bank at maturity', () => {
    const x = auto('a1', { name: 'HDFC FD', how: 'interest', kind: 'fd', payout: 'cumulative', account: 'fd', other: 'int', into: 'bank', rate: 700, amount: 10_000_000, months: 12, start: '2025-12-01', on: true });
    const d = dueOf(x, [], '2026-12-06');
    expect(d.map((y) => y.date)).toEqual(['2026-03-01', '2026-06-01', '2026-09-01', '2026-12-01', '2026-12-01']);
    d.forEach((y) => ok(y.fields));
    expect(d.slice(0, 4).reduce((s, y) => s + y.fields!.lines.find((l) => l.account === 'int')!.amount, 0)).toBe(-718_590);
    expect(d[4]!.fields!.lines.find((l) => l.account === 'bank')!.value).toBe(10_718_590);
    expect(new Set(d.map((y) => y.fields!.due)).size).toBe(5);
  });
  it('switched off: nothing; not yet due: nothing', () => {
    expect(dueOf(auto('a2', { name: 'x', how: 'interest', kind: 'fd', account: 'fd', other: 'int', rate: 700, amount: 1_000_000, months: 12, start: '2026-11-01', on: false }), [], '2026-12-06')).toEqual([]);
    expect(dueOf(auto('a3', { name: 'x', how: 'interest', kind: 'fd', account: 'fd', other: 'int', rate: 700, amount: 1_000_000, months: 12, start: '2026-11-01', on: true }), [], '2026-12-06')).toEqual([]);
  });
  it('savings account: interest at each quarter end on the daily balance', () => {
    const open = ent(openingBalance('2026-01-01', 'bank', 10_000_000));
    const d = dueOf(auto('a4', { name: 'Savings', how: 'interest', kind: 'savings', account: 'bank', other: 'int', rate: 300, start: '2026-01-01', on: true }), [open], '2026-07-15');
    expect(d.map((y) => [y.date, y.fields!.lines.find((l) => l.account === 'bank')!.value])).toEqual([['2026-03-31', 73_973], ['2026-06-30', 74_795]]);
  });
  it('SIP every month on its day, and the entries already there are left out', () => {
    const x = auto('a5', { name: 'Index fund SIP', how: 'move', account: 'mf', other: 'bank', amount: 500_000, day: 5, start: '2026-09-05', on: true });
    const d = dueOf(x, [], '2026-12-06');
    expect(d.map((y) => y.date)).toEqual(['2026-09-05', '2026-10-05', '2026-11-05', '2026-12-05']);
    d.forEach((y) => ok(y.fields));
    const first = ent(d[0]!.fields!);
    expect(toAdd([x], [first], '2026-12-06').map((y) => y.due.date)).toEqual(['2026-10-05', '2026-11-05', '2026-12-05']);
  });
  it('EMI: interest on what is still owed, the rest off the loan', () => {
    const took = ent(move({ date: '2026-01-01' }, 'loan', 'bank', 50_000_000));
    const x = auto('a6', { name: 'Home loan EMI', how: 'emi', account: 'loan', other: 'bank', into: 'loanint', rate: 900, amount: 1_000_000, day: 10, start: '2026-02-10', on: true });
    const d = dueOf(x, [took], '2026-02-28');
    expect(d).toHaveLength(1);
    ok(d[0]!.fields);
    const l = d[0]!.fields!.lines;
    expect(l.find((y) => y.account === 'loanint')!.value).toBe(375_000);
    expect(l.find((y) => y.account === 'loan')!.value).toBe(625_000);
  });
  it('a car loses 15% of its value each year', () => {
    const bought = ent(move({ date: '2025-06-01' }, 'bank', 'car', 80_000_000));
    const d = dueOf(auto('a7', { name: 'Car', how: 'value', account: 'car', other: 'dep', rate: 1500, start: '2025-06-01', on: true }), [bought], '2026-12-06');
    expect(d.map((y) => y.date)).toEqual(['2026-06-01']);
    ok(d[0]!.fields);
    expect(d[0]!.fields!.lines.find((y) => y.account === 'car')!.value).toBe(-12_000_000);
  });
  it('RD: instalments from the bank each month, interest at the end', () => {
    const d = dueOf(auto('a8', { name: 'RD', how: 'interest', kind: 'rd', account: 'rd', other: 'int', into: 'bank', rate: 700, amount: 100_000, months: 12, start: '2025-11-01', on: true }), [], '2026-12-06');
    expect(d).toHaveLength(13);
    d.forEach((y) => ok(y.fields));
    expect(d.at(-1)!.fields!.lines.find((l) => l.account === 'rd')!.value).toBe(1_246_213 - 1_200_000);
  });
  it('reminders: a card bill due within a week, an FD maturing', () => {
    const spent = ent(move({ date: '2026-11-20' }, 'card', 'bank', 1_234_500));
    const r = remindersOf([auto('a9', { name: 'HDFC card', how: 'card', account: 'card', day: 25, due: 10, start: '2026-01-01', on: true }),
      auto('b1', { name: 'HDFC FD', how: 'interest', kind: 'fd', account: 'fd', rate: 700, amount: 1, months: 12, start: '2025-12-10', on: true })], [spent], '2026-12-06');
    expect(r.map((x) => [x.date, x.text])).toEqual([['2026-12-10', 'HDFC card: bill due'], ['2026-12-10', 'HDFC FD matures']]);
  });
  it('top-up SIP: 10% more every year, rounded to the rupee, never above the cap', () => {
    const a: Auto = { name: 'SIP', how: 'move', account: 'mf', other: 'bank', amount: 500_000, day: 5, start: '2024-01-05', on: true, topup: 1000, topupHow: 'percent', topupEvery: 12 };
    expect(amountOn(a, '2024-12-05')).toBe(500_000);
    expect(amountOn(a, '2025-01-05')).toBe(550_000);
    expect(amountOn(a, '2026-01-05')).toBe(605_000);
    expect(amountOn({ ...a, amount: 333_300 }, '2025-01-05')).toBe(366_600);
    expect(amountOn({ ...a, topupCap: 600_000 }, '2026-06-05')).toBe(600_000);
    expect(amountOn({ ...a, topup: 50_000, topupHow: 'amount', topupEvery: 6 }, '2025-01-05')).toBe(600_000);
    const d = dueOf(auto('c1', a), [], '2025-02-06');
    expect(d.map((y) => y.fields!.lines.find((l) => l.account === 'mf')!.value)).toEqual([...Array(12).fill(500_000), 550_000, 550_000]);
  });
  it('regular entries: rent out every month, salary in, a quarterly move, with an end date', () => {
    const rent = dueOf(auto('c2', { name: 'Rent', how: 'regular', flow: 'out', every: 'month', account: 'bank', other: 'rent', amount: 1_500_000, day: 1, start: '2026-09-01', on: true }), [], '2026-12-06');
    expect(rent.map((y) => y.date)).toEqual(['2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01']);
    rent.forEach((y) => ok(y.fields));
    expect(rent[0]!.fields!.lines.find((l) => l.account === 'rent')!.value).toBe(1_500_000);
    const pay = dueOf(auto('c3', { name: 'Salary', how: 'regular', flow: 'in', every: 'month', account: 'bank', other: 'pay', amount: 5_000_000, day: 31, start: '2026-09-30', on: true }), [], '2026-12-06');
    expect(pay.map((y) => y.date)).toEqual(['2026-09-30', '2026-10-31', '2026-11-30']);
    pay.forEach((y) => ok(y.fields));
    const q = dueOf(auto('c4', { name: 'PPF', how: 'regular', flow: 'move', every: 'quarter', account: 'bank', other: 'ppf', amount: 100_000, start: '2026-01-10', end: '2026-08-01', on: true }), [], '2026-12-06');
    expect(q.map((y) => y.date)).toEqual(['2026-01-10', '2026-04-10', '2026-07-10']);
    const wk = dueOf(auto('c5', { name: 'Milk', how: 'regular', flow: 'out', every: 'week', account: 'bank', other: 'rent', amount: 50_000, start: '2026-11-20', on: true }), [], '2026-12-06');
    expect(wk.map((y) => y.date)).toEqual(['2026-11-20', '2026-11-27', '2026-12-04']);
    expect(nextOf({ name: 'Rent', how: 'regular', flow: 'out', every: 'month', account: 'bank', other: 'rent', amount: 1_500_000, day: 1, start: '2026-09-01', on: true }, '2026-12-06')).toEqual({ date: '2027-01-01', amount: 1_500_000 });
  });
  it('skip one date and pause for some months', () => {
    const a: Auto = { name: 'Rent', how: 'regular', flow: 'out', every: 'month', account: 'bank', other: 'rent', amount: 1_000_000, day: 1, start: '2026-01-01', on: true, skip: ['2026-03-01'], pauseFrom: '2026-06-01', pauseTo: '2026-08-31' };
    expect(dueOf(auto('d1', a), [], '2026-10-06').map((y) => y.date)).toEqual(['2026-01-01', '2026-02-01', '2026-04-01', '2026-05-01', '2026-09-01', '2026-10-01']);
    expect(nextOf({ ...a, skip: ['2026-11-01'] }, '2026-10-06')!.date).toBe('2026-12-01');
  });
  it('a rise every April (school fees), counted from the month, not the start', () => {
    const a: Auto = { name: 'Fees', how: 'regular', flow: 'out', every: 'month', account: 'bank', other: 'rent', amount: 500_000, start: '2025-11-10', on: true, topup: 800, topupHow: 'percent', topupEvery: 12, topupMonth: 4 };
    expect(amountOn(a, '2026-03-10')).toBe(500_000);
    expect(amountOn(a, '2026-04-10')).toBe(540_000);
    expect(amountOn(a, '2027-04-10')).toBe(583_200);
  });
  it('SIP goal check: when the fund reaches the goal', () => {
    const a: Auto = { name: 'SIP', how: 'move', account: 'mf', other: 'bank', amount: 1_000_000, day: 5, start: '2026-01-05', on: true, goal: 50_000_000 };
    expect(reachDate(a, 0, '2026-01-01')).toBe('2030-02-05');
    expect(reachDate({ ...a, ret: 1200 }, 0, '2026-01-01') < '2029-06-01').toBe(true);
    expect(reachDate({ ...a, goal: 0 }, 0)).toBe('');
  });
  it('EPF interest once a year on 31 March, on the month-end balances', () => {
    const open = ent(openingBalance('2025-04-01', 'ppf', 120_000_000));
    const d = dueOf(auto('d2', { name: 'EPF', how: 'interest', kind: 'epf', account: 'ppf', other: 'int', rate: 825, start: '2025-04-01', on: true }), [open], '2026-12-06');
    expect(d.map((y) => [y.date, y.fields!.lines.find((l) => l.account === 'ppf')!.value])).toEqual([['2026-03-31', 9_900_000]]);
  });
  it('documents: next expiry when it renews every year, and a reminder before it', () => {
    const a: Auto = { name: 'Car insurance', how: 'doc', account: '', end: '2025-12-20', months: 12, before: 30, start: '2025-01-01', on: true };
    expect(expiryOf(a, '2026-12-06')).toBe('2026-12-20');
    expect(remindersOf([auto('d3', a)], [], '2026-12-06').map((r) => r.text)).toEqual(['Car insurance: renew by']);
    expect(remindersOf([auto('d4', { ...a, months: 0, end: '2026-11-30' })], [], '2026-12-06').map((r) => r.text)).toEqual(['Car insurance: expired']);
  });
  it('spending rules: Swiggy over 3,000 this month', () => {
    const food = acc('food', 'expense', 'Food');
    const isExp = (id: string): boolean => id === 'food' || id === 'rent';
    const e1 = ent({ ...move({ date: '2026-12-02', payee: 'Swiggy' }, 'bank', 'food', 200_000), kind: 'expense' });
    const e2 = ent({ ...move({ date: '2026-12-03', payee: 'swiggy instamart' }, 'bank', 'food', 150_000), kind: 'expense' });
    const e3 = ent({ ...move({ date: '2026-12-03', payee: 'Zomato' }, 'bank', 'food', 900_000), kind: 'expense' });
    const r = rulesOf([auto('d5', { name: 'Swiggy', how: 'limit', account: '', match: 'swiggy', amount: 300_000, start: '2026-12-01', on: true })], [e1, e2, e3], isExp);
    expect([r[0]!.spent, r[0]!.over]).toEqual([350_000, true]);
    const c = rulesOf([auto('d6', { name: 'Food', how: 'limit', account: '', other: food.id, amount: 2_000_000, start: '2026-12-01', on: true })], [e1, e2, e3], isExp);
    expect([c[0]!.spent, c[0]!.over, c[0]!.near]).toEqual([1_250_000, false, false]);
  });
});
