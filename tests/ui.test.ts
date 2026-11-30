import { describe, expect, it } from 'vitest';
import { groupOf, OPENING, RuleError, SORT, type Account, type AccountType } from '../src/core/model';
import * as r from '../src/core/rules';
import { build, choices, describe as words, emptyForm, shown, toForm, type Form } from '../src/ui/entry';

const acc = (id: string, type: AccountType, more: Partial<Account> = {}): Account => ({ id, name: id, type, currency: 'INR', from: '', locked: false, hidden: false, note: '', rev: '0'.repeat(16), state: 'live', trashedAt: null, ...more });
const list = [acc(OPENING, 'opening'), acc(SORT, 'sort'), acc('bank', 'bank'), acc('cash', 'cash'), acc('card', 'card'), acc('loan', 'loan'), acc('aman', 'lent'), acc('sahil', 'borrowed'), acc('order', 'advance'),
  acc('fund', 'investment'), acc('pay', 'income'), acc('food', 'expense'), acc('fees', 'expense')];
const all = new Map(list.map((a) => [a.id, a]));
const w = { date: '2026-11-30', payee: 'Someone', note: 'A note' };
const A = (id: string): Account => all.get(id)!;

describe('the entry form', () => {
  const entries = [
    r.spend(w, 'card', [{ account: 'food', amount: 12_345 }]), r.spend(w, 'bank', [{ account: 'food', amount: 100 }, { account: 'fees', amount: 5 }]),
    r.refund(w, 'card', [{ account: 'food', amount: 900 }]), r.earn(w, 'bank', 'pay', 5_000_000), r.unknownIn(w, 'cash', 1_000_000), r.unknownOut(w, 'bank', 700),
    r.move(w, 'bank', 'fund', 50_000), r.move(w, 'bank', 'cash', 1000, { account: 'fees', amount: 236 }), r.payLoan(w, 'bank', 'loan', 100_000, null),
    r.payLoan(w, 'bank', 'loan', 100_000, { principal: 100_000, costs: [] }), r.payLoan(w, 'bank', 'loan', 100_000, { principal: 85_000, costs: [{ account: 'fees', amount: 15_000 }] }),
    r.moveBetween(w, A('bank'), A('aman'), 100_000), r.moveBetween(w, A('aman'), A('cash'), 4000), r.moveBetween(w, A('sahil'), A('bank'), 150_000), r.moveBetween(w, A('bank'), A('sahil'), 1),
    r.moveBetween(w, A('order'), A('bank'), 500_000), r.moveBetween(w, A('bank'), A('order'), 2), r.moveBetween(w, A('loan'), A('bank'), 9), r.move(w, 'bank', 'card', 8),
  ];
  it('opens and saves every kind it supports without changing anything', () => {
    for (const e of entries) {
      const f = toForm(e, all, 'INR');
      expect(f, e.kind).not.toBeNull();
      expect(build(f!, all, 'INR'), e.kind).toEqual(e);
    }
  });
  it('chooses the right kind when money is lent, borrowed, received early or paid back', () => {
    expect(entries.slice(11).map((e) => e.kind)).toEqual(['lend', 'lent-back', 'borrow', 'transfer', 'advance-in', 'advance-back', 'borrow', 'transfer']);
  });
  it('does not change kinds it cannot show in full', () => {
    const many = [r.salary(w, 'pay', 100, [{ account: 'bank', amount: 90 }], [{ account: 'food', amount: 10 }]), r.openingBalance('2026-11-30', 'bank', -5), r.advanceEarned(w, 'order', 'pay', 5), r.writeOff(w, 'aman', 'fees', 5),
      r.payLoan(w, 'bank', 'loan', 10, { principal: 5, costs: [{ account: 'food', amount: 2 }, { account: 'fees', amount: 3 }] }), r.payLoan(w, 'bank', 'sahil', 10, null)];
    for (const e of many) expect(toForm(e, all, 'INR'), e.kind).toBeNull();
  });
  it('says what is missing', () => {
    const f = (p: Partial<Form>): (() => unknown) => () => build({ ...emptyForm('bank'), amount: '10', ...p }, all, 'INR');
    expect(f({})).toThrow('category');
    expect(f({ amount: 'ten' })).toThrow('number above 0');
    expect(f({ date: '' })).toThrow('date');
    expect(f({ tab: 'income' })).toThrow('what it was for');
    expect(f({ tab: 'move' })).toThrow('where the money went');
    expect(f({ tab: 'move', to: 'bank' })).toThrow('different accounts');
    expect(f({ tab: 'move', to: 'loan' })).toThrow('I do not know yet');
    expect(f({ tab: 'move', to: 'loan', cost: '11', costAccount: 'fees' })).toThrow('cannot be more');
    expect(f({ tab: 'move', to: 'loan', cost: '10', costAccount: 'fees' })).toThrow(RuleError);
    expect(f({ tab: 'move', to: 'cash', cost: '1' })).toThrow('category for the fee');
    expect(f({ tab: 'unsure', account: '' })).toThrow('account');
  });
  it('still describes an entry if its accounts have not loaded yet', () => {
    for (const e of [...entries, r.openingBalance('2026-11-30', 'bank', 5)]) {
      expect(words(e, new Map()).sub).toContain('Unknown account');
      expect(toForm(e, new Map(), 'INR')).toBeDefined();
      expect(words(e, new Map(), 'bank').title).toBeTruthy();
    }
  });
});

describe('account lists', () => {
  it('leave out hidden accounts unless one is already chosen', () => {
    const some = [acc('b', 'bank', { hidden: true }), acc('a', 'bank'), acc('c', 'cash')];
    expect(choices(some, () => true, '').map((x) => x.id)).toEqual(['c', 'a']);
    expect(choices(some, () => true, 'b').map((x) => x.id)).toEqual(['c', 'a', 'b']);
  });
  it('show owed and earned amounts as positive, and zero without a minus sign', () => {
    for (const a of list) {
      expect(Object.is(shown(a, 0), -0)).toBe(false);
      expect(shown(a, -5)).toBe(['owe', 'income', 'benefit'].includes(groupOf(a.type)) ? 5 : -5);
    }
  });
});
