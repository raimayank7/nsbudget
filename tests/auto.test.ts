import { describe, expect, it } from 'vitest';
import { dueOf, remindersOf, toAdd, type Auto } from '../src/core/auto';
import type { ExtraOf } from '../src/core/extras';
import { checkRules, type Account, type AccountType, type Entry, type EntryFields } from '../src/core/model';
import { move, openingBalance } from '../src/core/rules';

const acc = (id: string, type: AccountType, name = id): Account => ({ id, name, type, currency: 'INR', from: '', locked: false, hidden: false, note: '', rev: '0'.repeat(16), state: 'live', trashedAt: null });
const accounts = [acc('opening', 'opening', 'Opening'), acc('bank', 'bank'), acc('fd', 'savings', 'HDFC FD'), acc('rd', 'savings', 'Post office RD'), acc('ppf', 'savings', 'PPF'),
  acc('mf', 'investment', 'Index fund'), acc('loan', 'loan', 'Home loan'), acc('car', 'thing', 'Car'), acc('int', 'income', 'Interest'), acc('loanint', 'expense', 'Loan interest'),
  acc('dep', 'expense', 'Depreciation'), acc('card', 'card', 'HDFC card')];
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
});
