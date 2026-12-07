/* The subscription finder (B3). Made-up spending. Amounts in paise. */
import { describe, expect, it } from 'vitest';
import { findSubs, type Past } from '../src/core/subs';

const EXP = new Set(['ott', 'gym', 'food', 'phone', 'ins']);
const isExpense = (id: string): boolean => EXP.has(id);
const isMoney = (id: string): boolean => id === 'bank' || id === 'card';
let n = 0;
const spend = (date: string, payee: string, cat: string, rupees: number, from = 'bank', tags: string[] = []): Past => ({
  id: String(++n).padStart(9, '0'), date, kind: 'expense', payee, tags,
  lines: [{ account: cat, value: rupees * 100 }, { account: from, value: -rupees * 100 }],
});
const NOW = '2026-12-07';

describe('the subscription finder', () => {
  it('finds a monthly charge, a price rise, the next date and the cost a year', () => {
    const past = ['2026-07-05', '2026-08-05', '2026-09-05', '2026-10-05', '2026-11-05'].map((d, i) => spend(d, 'Netflix', 'ott', i < 4 ? 199 : 249, 'card'));
    const [s] = findSubs(past, isExpense, isMoney, NOW);
    expect(s).toMatchObject({ name: 'Netflix', every: 'month', amount: 24900, prev: 19900, times: 5, next: '2026-12-05', account: 'card', category: 'ott', perYear: 24900 * 12 });
  });

  it('finds a quarterly and a yearly charge', () => {
    const past = [
      spend('2026-03-10', 'Gold Gym', 'gym', 4500), spend('2026-06-09', 'Gold Gym', 'gym', 4500), spend('2026-09-10', 'Gold Gym', 'gym', 4500),
      spend('2025-11-20', 'Star Health', 'ins', 18000), spend('2026-11-18', 'Star Health', 'ins', 18500),
    ];
    const found = findSubs(past, isExpense, isMoney, NOW);
    expect(found.map((s) => [s.name, s.every])).toEqual([['Star Health', 'year'], ['Gold Gym', 'quarter']]);
  });

  it('leaves out everyday spending, one-off buys, a stopped charge and what is already tracked', () => {
    const food = ['2026-11-01', '2026-11-03', '2026-11-04', '2026-11-09', '2026-11-20', '2026-12-01'].map((d, i) => spend(d, 'Swiggy', 'food', 180 + i * 70));
    const stopped = ['2026-03-01', '2026-04-01', '2026-05-01'].map((d) => spend(d, 'Hotstar', 'ott', 299));
    const auto = ['2026-09-01', '2026-10-01', '2026-11-01'].map((d) => spend(d, 'Rent', 'food', 9000, 'bank', ['auto']));
    const jio = ['2026-09-12', '2026-10-12', '2026-11-11'].map((d) => spend(d, 'Jio', 'phone', 349));
    expect(findSubs([...food, ...stopped, ...auto, ...jio], isExpense, isMoney, NOW).map((s) => s.name)).toEqual(['Jio']);
    expect(findSubs(jio, isExpense, isMoney, NOW, [{ name: 'jio', category: '', amount: 0 }])).toEqual([]);
    expect(findSubs(jio, isExpense, isMoney, NOW, [{ name: '', category: 'phone', amount: 35000 }])).toEqual([]);
  });

  it('without a shop name: the same amount in one category, among other spending there', () => {
    const past = [
      ...['2026-09-02', '2026-10-02', '2026-11-02'].map((d) => spend(d, '', 'phone', 599)),
      spend('2026-10-15', '', 'phone', 120), spend('2026-11-20', '', 'phone', 50),
    ];
    const [s] = findSubs(past, isExpense, isMoney, NOW);
    expect(s).toMatchObject({ name: '', category: 'phone', every: 'month', amount: 59900, times: 3 });
  });
});
