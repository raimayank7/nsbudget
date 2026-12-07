import { describe, expect, it } from 'vitest';
import { bigOne, dueSoon, twins, unusual, type Seen } from '../src/core/notice';
import { addDays } from '../src/core/extras';

const isExp = (id: string): boolean => ['groc', 'eat', 'trav'].includes(id);
let n = 0;
const spend = (date: string, rupees: number, account: string, payee = ''): Seen => ({ id: `e${String(n++).padStart(4, '0')}`, date, kind: 'expense', payee,
  lines: [{ account, value: rupees * 100 }, { account: 'cash', value: -rupees * 100 }] });
const T = '2026-12-07';

describe('Gullu notices: the same spend twice', () => {
  it('same amount, same shop, today', () => {
    const t = twins([spend(T, 450, 'groc', 'Sharma Store'), spend(T, 120, 'eat'), spend(T, 450, 'groc', 'sharma store')], isExp);
    expect(t?.amount).toBe(45000);
  });
  it('same amount and category without a shop', () => expect(twins([spend(T, 60, 'eat'), spend(T, 60, 'eat')], isExp)).not.toBeNull());
  it('different shops are not twins', () => expect(twins([spend(T, 450, 'groc', 'A'), spend(T, 450, 'groc', 'B')], isExp)).toBeNull());
  it('income is never a twin', () => expect(twins([{ ...spend(T, 500, 'groc'), kind: 'income' }, { ...spend(T, 500, 'groc'), kind: 'income' }], isExp)).toBeNull());
});

describe('Gullu notices: a category far above usual', () => {
  const old = [1, 2, 3, 4].map((w) => spend(addDays(T, -7 * w - 2), 400, 'eat'));
  it('double the usual week and ₹500 more', () => {
    const u = unusual([...old, spend(T, 700, 'eat'), spend(addDays(T, -2), 600, 'eat')], T, isExp, addDays);
    expect(u).toEqual({ account: 'eat', now: 130000, usual: 40000 });
  });
  it('a little more than usual is fine', () => expect(unusual([...old, spend(T, 600, 'eat')], T, isExp, addDays)).toBeNull());
  it('a new category has no usual yet', () => expect(unusual([spend(T, 5000, 'trav')], T, isExp, addDays)).toBeNull());
});

describe('Gullu notices: a big one', () => {
  const past = [300, 450, 500, 520, 610, 700].map((r, i) => spend(addDays(T, -i - 1), r, 'groc'));
  it('three times the middle spend and ₹2,000 or more', () => expect(bigOne(spend(T, 2500, 'groc'), past, isExp)).toEqual({ account: 'groc', amount: 250000, usual: 52000 }));
  it('a normal spend says nothing', () => expect(bigOne(spend(T, 900, 'groc'), past, isExp)).toBeNull());
  it('too few earlier spends to judge', () => expect(bigOne(spend(T, 9000, 'groc'), past.slice(0, 3), isExp)).toBeNull());
});

describe('Gullu notices: a bill due soon', () => {
  const b = (date: string, status = 'open') => ({ date, status, name: date });
  it('the nearest within 3 days', () => expect(dueSoon([b('2026-12-10'), b('2026-12-08'), b('2026-12-12')], T, addDays)?.date).toBe('2026-12-08'));
  it('paid or far away bills are left out', () => expect(dueSoon([b('2026-12-08', 'paid'), b('2026-12-20')], T, addDays)).toBeNull());
});
