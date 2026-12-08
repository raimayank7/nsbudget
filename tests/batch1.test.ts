/* Batch 1 (owner 8 Dec 2026): helpers more helpful. New lines (payday, a few days away, near a limit, month end, Sunday's week)
   and new questions (how much did I save, how much do I usually spend, a month by name). */
import { describe, expect, it } from 'vitest';
import { suggestions } from '../src/core/talk';
import { periodOf, readQuestion } from '../src/core/ask';

const base = { hour: 9, first: false, todayCount: 1, late: 0, backup: '', over: [] as string[], recurring: 1, incomes: 0, budgets: 1, entries: 50 };
const L = { out: [{ id: 'food', name: 'Food' }, { id: 'fuel', name: 'Petrol' }], in: [{ id: 'sal', name: 'Salary' }], money: [{ id: 'cash', name: 'Cash' }], bills: [] as string[] };

describe('what the helper says now', () => {
  it('payday: put some into savings first, with a one-tap button', () => {
    const s = suggestions({ ...base, first: true, payday: true });
    expect(s.find((x) => x.key === 'payday')).toMatchObject({ mood: 'cheer', ask: [['#/new?tab=move', 'Move to savings'], ['', 'Later']] });
  });
  it('welcome back after a few days away, only once a day', () => {
    expect(suggestions({ ...base, first: true, away: 4, name: 'Asha' }).find((x) => x.key === 'away')?.text).toContain('Welcome back, Asha! It has been 4 days');
    expect(suggestions({ ...base, first: false, away: 4 }).some((x) => x.key === 'away')).toBe(false);
    expect(suggestions({ ...base, first: true, away: 2 }).some((x) => x.key === 'away')).toBe(false);
  });
  it('a limit nearly used, but not when one is already over', () => {
    expect(suggestions({ ...base, near: ['Swiggy'] })[0]).toMatchObject({ key: 'near:Swiggy', go: ['#/planning', 'See limits'] });
    expect(suggestions({ ...base, near: ['Swiggy'], over: ['Food'] }).some((x) => x.key.startsWith('near'))).toBe(false);
  });
  it('the last days of the month point to Month summary', () => {
    expect(suggestions({ ...base, daysLeft: 0 }).find((x) => x.key === 'monthend')?.text).toBe('Last day of the month! Want to see how it went?');
    expect(suggestions({ ...base, daysLeft: 2 }).find((x) => x.key === 'monthend')?.go).toEqual(['#/summary', 'Month summary']);
    expect(suggestions({ ...base, daysLeft: 5 }).some((x) => x.key === 'monthend')).toBe(false);
  });
  it('Sunday check-in with the week total', () => {
    expect(suggestions({ ...base, first: true, weekDay: 0, week: '₹4,200' }).find((x) => x.key === 'week')?.text).toContain('you spent ₹4,200 in the last 7 days');
    expect(suggestions({ ...base, first: true, weekDay: 3, week: '₹4,200' }).some((x) => x.key === 'week')).toBe(false);
  });
});

describe('new questions', () => {
  it('how much did I save', () => {
    expect(readQuestion('How much did I save this month?', L, '2026-12-08')).toMatchObject({ kind: 'saved', period: { from: '2026-12-01', words: 'this month' } });
    expect(readQuestion('how much have I saved last month', L, '2026-12-08')).toMatchObject({ kind: 'saved', period: { from: '2026-11-01', to: '2026-11-30' } });
  });
  it('how much do I usually spend', () => {
    expect(readQuestion('How much do I usually spend on food?', L, '2026-12-08')).toEqual({ kind: 'usual', account: 'food' });
    expect(readQuestion('what is my average spending per month?', L, '2026-12-08')).toEqual({ kind: 'usual', account: '' });
  });
  it('a month by name: this year if it has started, else last year', () => {
    expect(periodOf('petrol in March', '2026-12-08')).toEqual({ from: '2026-03-01', to: '2026-03-31', words: 'in March' });
    expect(periodOf('in december', '2026-12-08')).toEqual({ from: '2026-12-01', to: '2026-12-08', words: 'in December' });
    expect(periodOf('spent in Feb', '2026-01-10')).toEqual({ from: '2025-02-01', to: '2025-02-28', words: 'in February 2025' });
    expect(readQuestion('What did I spend on petrol in March?', L, '2026-12-08')).toMatchObject({ kind: 'spent', account: 'fuel', period: { from: '2026-03-01', to: '2026-03-31' } });
  });
  it('the old questions still work', () => {
    expect(readQuestion('How much did I spend on food this month?', L, '2026-12-06')).toEqual({ kind: 'spent', account: 'food', period: { from: '2026-12-01', to: '2026-12-06', words: 'this month' } });
    expect(readQuestion('can I afford 3000 shoes?', L, '2026-12-06')).toMatchObject({ kind: 'afford' });
    expect(readQuestion('may I know my cash balance?', L, '2026-12-06')).toMatchObject({ kind: 'balance', account: 'cash' });
  });
});
