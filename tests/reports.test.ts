import { describe, expect, it } from 'vitest';
import { isSum, sumText, workOut } from '../src/core/calc';
import type { Account, AccountType, Entry } from '../src/core/model';
import { breakdown, moveBy, monthly, monthsOf, rangeBefore, rangeOf, totalOf } from '../src/core/reports';

describe('calculator', () => {
  it('gives exact answers, with × and ÷ first', () => {
    expect(workOut('500+50', 'INR')).toBe(55000);
    expect(workOut('120 + 45 × 2', 'INR')).toBe(21000);
    expect(workOut('0.1+0.2', 'INR')).toBe(30);
    expect(workOut('1,25,000 − 25,000', 'INR')).toBe(10000000);
    expect(workOut('100/3', 'INR')).toBe(3333);
    expect(workOut('100÷3×3', 'INR')).toBe(10000);
    expect(workOut('1/8', 'INR')).toBe(13);
    expect(sumText('1000/3', 'JPY')).toBe('333');
  });
  it('refuses unclear, negative and very large sums', () => {
    for (const t of ['', '5+', '+5', '5//2', '5/0', '10-20', 'alert(1)', '5..1+2', '99999999999999999*99999999999', '1e5+1', '(1+2)']) expect(workOut(t, 'INR')).toBe(null);
    expect([isSum('500'), isSum('500+1'), isSum('1,250.50')]).toEqual([false, true, false]);
  });
});

const kinds: [string, AccountType][] = [['bank', 'bank'], ['cash', 'cash'], ['loan', 'loan'], ['food', 'expense'], ['fees', 'expense'], ['pay', 'income']];
const byId = new Map<string, Account>(kinds.map(([id, type]) => [id, { id, name: id.toUpperCase(), type } as Account]));
const entry = (date: string, payee: string, lines: [string, number][]): Entry => ({ date, payee, lines: lines.map(([account, value]) => ({ account, value })) }) as Entry;
const list = [
  entry('2026-12-01', 'Shop', [['bank', -500], ['food', 500]]),
  entry('2026-12-02', 'shop ', [['cash', -300], ['food', 300]]),
  entry('2026-12-03', '', [['bank', 100], ['food', -100]]),
  entry('2026-12-04', 'Lender', [['bank', -1000], ['loan', 800], ['fees', 200]]),
  entry('2026-12-05', 'Work', [['bank', 5000], ['pay', -5000]]),
  entry('2026-12-06', '', [['bank', -50], ['cash', 50]]),
];

describe('reports', () => {
  it('finds each period, including weeks that cross a year', () => {
    expect(rangeOf('week', '2026-12-01')).toEqual(['2026-11-30', '2026-12-06']);
    expect(rangeOf('week', '2027-01-01')).toEqual(['2026-12-28', '2027-01-03']);
    expect(rangeOf('month', '2028-02-10')).toEqual(['2028-02-01', '2028-02-29']);
    expect(rangeOf('year', '2026-05-05')).toEqual(['2026-01-01', '2026-12-31']);
    expect([moveBy('month', '2026-03-31', -1), moveBy('year', '2028-02-29', 1), moveBy('week', '2026-01-01', -1)]).toEqual(['2026-02-01', '2029-01-01', '2025-12-25']);
  });
  it('compares an unfinished period with the same days before', () => {
    expect(rangeBefore('month', '2026-12-10', '2026-12-10')).toEqual({ from: '2026-11-01', to: '2026-11-10', part: true });
    expect(rangeBefore('month', '2026-03-31', '2026-03-30')).toEqual({ from: '2026-02-01', to: '2026-02-28', part: true });
    expect(rangeBefore('month', '2026-10-10', '2026-12-10')).toEqual({ from: '2026-09-01', to: '2026-09-30', part: false });
  });
  it('adds spending, refunds and interest, but not transfers or loan repayments', () => {
    expect([totalOf(list, byId, 'expense'), totalOf(list, byId, 'income')]).toEqual([900, 5000]);
    expect(breakdown(list, byId, 'expense', 'category').map((x) => [x.name, x.n])).toEqual([['FOOD', 700], ['FEES', 200]]);
    expect(breakdown(list, byId, 'expense', 'payee').map((x) => [x.name, x.n])).toEqual([['Shop', 800], ['Lender', 200], ['', -100]]);
    expect(breakdown(list, byId, 'expense', 'account').map((x) => [x.name, x.n])).toEqual([['BANK', 600], ['CASH', 300]]);
    for (const g of ['category', 'payee', 'account'] as const) expect(breakdown(list, byId, 'expense', g).reduce((n, x) => n + x.n, 0)).toBe(900);
  });
  it('makes monthly totals and a running total', () => {
    const t = new Map([['bank|2026-01', 1000], ['bank|2026-11', 500], ['loan|2026-11', -200], ['pay|2026-11', -700], ['food|2026-12', 300], ['bank|2026-12', -300]]);
    expect(monthly(t, byId, '2026-12', 2)).toEqual([{ month: '2026-11', income: 700, spending: 0, net: 1300 }, { month: '2026-12', income: 0, spending: 300, net: 1000 }]);
    expect(monthsOf(t, 'food', '2026-12', 2)).toEqual([{ month: '2026-11', n: 0 }, { month: '2026-12', n: 300 }]);
  });
});

describe('spending by tag or place', () => {
  it('an entry with two tags counts in both; no tag is its own row; the auto tag is left out', () => {
    const e = (payee: string, tags: string[], v: number): Entry => ({ ...entry('2026-12-01', payee, [['food', v], ['cash', -v]]), tags, kind: 'expense' }) as Entry;
    const list = [e('A', ['Office'], 300), e('B', ['Travel', 'Office'], 200), e('C', [], 100), e('D', ['auto'], 50)];
    expect(breakdown(list, byId, 'expense', 'tag').map((x) => [x.name, x.n])).toEqual([['Office', 500], ['Travel', 200], ['', 150]]);
  });
});
