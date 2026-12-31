import { describe, expect, it } from 'vitest';
import { periodOf } from '../src/core/ask';
import { toAdd } from '../src/core/auto';
import { isExtraFields } from '../src/core/extras';
import { Statement } from '../src/import/statement';

describe('bug hunt of 31 Dec 2026: the fixes that had no test of their own', () => {
  it('"last week" and "last year" are not answered with this month', () => {
    expect(periodOf('how much did I spend last week', '2026-12-31').words).toBe('in the last 7 days');
    expect(periodOf('how much did I spend last year', '2026-12-31')).toMatchObject({ from: '2025-01-01', to: '2025-12-31' });
  });
  it('changing the day of a monthly recurring entry does not add past months again', () => {
    const item = { id: 'a1', kind: 'auto', state: 'live', rev: 'r', data: { name: 'Rent', how: 'regular', every: 'month', flow: 'out', account: 'b', into: 'c', amount: 1000, on: true, start: '2026-10-05', day: 5 } } as never;
    const had = ['2026-10-01', '2026-11-01', '2026-12-01'].map((d) => ({ due: 'a1:' + d })) as never;
    expect(toAdd([item], had, '2026-12-31')).toEqual([]);
  });
  it('an amount written "Rs.1,234.50" is read in full', () => {
    expect(Statement.num('Rs.1,234.50')).toBe(1234.5);
  });
  it('a yearly rise that keeps its own count is accepted by the save rules', () => {
    expect(isExtraFields({ kind: 'auto', data: { name: 'Rise', how: 'rise', account: 'b', on: true, start: '2025-01-01', rate: 1000, repeat: 'x', risen: 1 } })).toBe(true);
  });
});
