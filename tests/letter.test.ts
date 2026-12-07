/* The monthly money letter. Amounts in paise. */
import { describe, expect, it } from 'vitest';
import { letterOf } from '../src/core/letter';

const money = (n: number): string => '₹' + (n / 100).toLocaleString('en-IN');
const base = { month: 'November 2026', helper: 'Gullu', name: 'Asha', income: 6200000, spending: 4100000, lastSpending: 4600000,
  top: { name: 'Groceries', n: 1200000, last: 900000 }, biggest: { what: 'Rent', n: 1500000 }, days: 24, budgetsOver: [], budgets: 2, money };

describe('the monthly money letter', () => {
  it('tells the month in plain words', () => {
    const l = letterOf(base);
    expect(l.hello).toBe('Dear Asha,');
    expect(l.lines[0]).toBe('In November 2026 you earned ₹62,000 and spent ₹41,000, so ₹21,000 stayed with you (34% of what came in). That is a good month.');
    expect(l.lines).toContain('You spent 11% less than the month before. Well done.');
    expect(l.lines).toContain('Most of it went on Groceries: ₹12,000 (up 33% on the month before).');
    expect(l.lines).toContain('The biggest single spend was Rent for ₹15,000.');
    expect(l.lines).toContain('Every budget stayed within its limit.');
    expect(l.bye).toBe('See you next month,\nGullu');
  });
  it('says so kindly when spending was more than income, and names budgets that went over', () => {
    const l = letterOf({ ...base, income: 3000000, budgetsOver: ['Eating out', 'Fuel'] });
    expect(l.lines[0]).toContain('₹11,000 more than the ₹30,000 that came in');
    expect(l.lines).toContain('Eating out and Fuel went over budget. A small limit there this month may help.');
  });
  it('a month with nothing written down', () => {
    expect(letterOf({ ...base, income: 0, spending: 0, helper: 'Nidhi', name: '' }).lines[0]).toContain('Nothing was written down in November 2026');
  });
});
