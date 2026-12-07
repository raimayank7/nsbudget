import { describe, expect, it } from 'vitest';
import { reportCard } from '../src/core/reportcard';

const money = (n: number): string => '₹' + (n / 100).toLocaleString('en-IN');
const base = { income: 5_000_000, spending: 3_000_000, lastSpending: 3_200_000, days: 20, budgetsOver: [] as string[], budgets: 2, top: { name: 'Groceries', n: 900_000, last: 850_000 }, money };
describe("Gullu's report card", () => {
  it('saved 40%: A+ and praise', () => expect(reportCard(base)).toMatchObject({ grade: 'A+', well: 'You saved 40% of what came in. Great going!', mood: 'cheer' }));
  it('spent more than came in: D and a gentle tip', () => expect(reportCard({ ...base, spending: 5_500_000 })).toMatchObject({ grade: 'D', mood: 'worry' }));
  it('a budget over comes first in the tip', () => expect(reportCard({ ...base, budgetsOver: ['Eating out'] }).tip).toContain('Eating out went over its budget'));
  it('a category that jumped', () => expect(reportCard({ ...base, top: { name: 'Shopping', n: 1_500_000, last: 600_000 } }).tip).toBe('Shopping went up by ₹9,000 from last month. A small limit there could help.'));
  it('no budgets yet: suggests one', () => expect(reportCard({ ...base, budgets: 0 }).tip).toBe('Try a monthly budget for Groceries, your biggest spend.'));
  it('an empty month', () => expect(reportCard({ ...base, income: 0, spending: 0 }).grade).toBe('-'));
  it('low savings but spent less than last month', () => expect(reportCard({ ...base, spending: 4_700_000, lastSpending: 4_900_000 }).well).toBe('You spent ₹2,000 less than last month.'));
});
