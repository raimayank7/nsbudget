import { describe, expect, it } from 'vitest';
import { greeting, suggestions, TIPS } from '../src/core/talk';

const base = { hour: 9, first: false, todayCount: 1, late: 0, backup: '', over: [] as string[], recurring: 1, incomes: 0, budgets: 1, entries: 50 };
describe('what Gullu says', () => {
  it('greets by the time of day', () => {
    expect([3, 9, 14, 19, 23].map((h) => greeting(h).time)).toEqual(['night', 'morning', 'day', 'evening', 'night']);
  });
  it('nothing to say when all is well', () => expect(suggestions(base)).toEqual([]));
  it('the most useful first: late bills, a rule over its limit, then a backup', () => {
    const s = suggestions({ ...base, late: 2, over: ['Swiggy'], backup: '12 changes are not backed up yet.' });
    expect(s.map((x) => x.key)).toEqual(['late', 'over:Swiggy', 'backup']);
    expect(s[0]!.text).toContain('2 bill dates have passed');
    expect(s[0]!.go![0]).toBe('#/bills');
  });
  it('asks about today once a day, not at night, and only with entries', () => {
    expect(suggestions({ ...base, first: true, todayCount: 0 })[0]).toMatchObject({ key: 'today', ask: [['#/new', 'Yes, add it'], ['', 'Not yet']] });
    expect(suggestions({ ...base, first: true, todayCount: 0, hour: 23 })).toEqual([]);
  });
  it('suggests recurring entries, a budget, and the first entry', () => {
    expect(suggestions({ ...base, incomes: 2, recurring: 0 }).map((x) => x.key)).toEqual(['recur']);
    expect(suggestions({ ...base, budgets: 0 }).map((x) => x.key)).toEqual(['budget']);
    expect(suggestions({ ...base, entries: 0 }).map((x) => x.key)).toEqual(['start']);
  });
  it('has tips', () => expect(TIPS.length).toBeGreaterThanOrEqual(8));
});
