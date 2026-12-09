/* Emergency fund and what if (E4, E5). Amounts in paise. */
import { describe, expect, it } from 'vitest';
import { emergencyFund, usualMonth, whatIf } from '../src/core/plan';

describe('usual month', () => {
  it('averages the last months that have entries, at most 6', () => {
    const m = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ month: `2026-0${i + 1}`, income: i ? 40_000_00 : 0, spending: i ? i * 1_000_00 : 0 }));
    expect(usualMonth(m)).toEqual({ income: 40_000_00, spending: 4_500_00, count: 6 });
    expect(usualMonth([])).toEqual({ income: 0, spending: 0, count: 0 });
  });
});

describe('emergency fund', () => {
  it('months covered, the 6-month aim and what is still short', () => {
    expect(emergencyFund(60_000_00, 20_000_00)).toEqual({ months: 3, aim: 6, target: 120_000_00, short: 60_000_00, level: 'fair' });
    expect(emergencyFund(10_000_00, 20_000_00).level).toBe('low');
    expect(emergencyFund(130_000_00, 20_000_00)).toMatchObject({ level: 'good', short: 0, months: 6.5 });
    expect(emergencyFund(5, 0).level).toBe('none');
  });
});

describe('what if', () => {
  it('spending less brings a goal closer; no saving now means never', () => {
    expect(whatIf({ income: 50_000_00, spending: 45_000_00 }, 5_000_00, 0, 100_000_00)).toEqual({ saveNow: 5_000_00, saveThen: 10_000_00, monthsNow: 20, monthsThen: 10, savedInYear: 60_000_00 });
    expect(whatIf({ income: 30_000_00, spending: 32_000_00 }, 0, 4_000_00, 10_000_00)).toMatchObject({ monthsNow: null, monthsThen: 5 });
  });
});
