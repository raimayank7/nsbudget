import { describe, expect, it } from 'vitest';
import { guessHabit, type Past } from '../src/core/habit';

const isExp = (id: string): boolean => ['tea', 'groc', 'fuel'].includes(id);
const isMoney = (id: string): boolean => ['cash', 'bank'].includes(id);
let n = 0;
/* hour is kept in the made-up ID; the test reads it back with its own hour function */
const at = (hour: number, cat: string, rupees: number, from = 'cash'): Past => ({ id: `${hour}-${n++}`, kind: 'expense', lines: [{ account: cat, value: rupees * 100 }, { account: from, value: -rupees * 100 }] });
const hourOfTest = (id: string): number => Number(id.split('-')[0]);
const guess = (past: Past[], hour: number, amount = 0) => guessHabit(past, hour, amount, isExp, isMoney, hourOfTest);

describe('Gullu learns habits', () => {
  const mornings = [at(9, 'tea', 20), at(9, 'tea', 25), at(10, 'tea', 20), at(8, 'tea', 30), at(9, 'tea', 20), at(9, 'groc', 400, 'bank'), at(19, 'groc', 900, 'bank'), at(19, 'groc', 700, 'bank'), at(20, 'groc', 650, 'bank'), at(19, 'groc', 800, 'bank')];
  it('tea in the morning, from cash', () => expect(guess(mornings, 9, 2000)).toEqual({ category: 'tea', account: 'cash', times: 5 }));
  it('groceries in the evening, from the bank', () => expect(guess(mornings, 19, 75000)).toMatchObject({ category: 'groc', account: 'bank' }));
  it('the amount helps: ₹400 in the morning looks like groceries, not tea', () => {
    const more = [...mornings, at(9, 'groc', 380, 'bank'), at(10, 'groc', 420, 'bank'), at(9, 'groc', 410, 'bank')];
    expect(guess(more, 9, 40000)?.category).toBe('groc');
  });
  it('no clear habit: nothing is suggested', () => {
    expect(guess(mornings, 14, 5000)).toBeNull();
    expect(guess([at(9, 'tea', 20), at(9, 'tea', 20)], 9)).toBeNull();
  });
  it('around midnight wraps round', () => expect(guess([at(23, 'fuel', 500), at(0, 'fuel', 500), at(23, 'fuel', 450), at(1, 'fuel', 500)], 0)?.category).toBe('fuel'));
});
