import { describe, expect, it } from 'vitest';
import { fdCredits, fdMaturity, ppfYear, quarterEnd, rdMaturity, savingsQuarter } from '../src/core/interest';

/* Figures checked against bank FD and RD calculators (quarterly compounding). */
describe('interest worked out by NSBudget', () => {
  it('FD: 1 lakh at 7% for 1 year and 5 years; 3 months is simple interest', () => {
    expect(fdMaturity(10_000_000, 7, 12)).toBe(10_718_590);
    expect(fdMaturity(10_000_000, 7, 60)).toBe(14_147_782);
    expect(fdMaturity(10_000_000, 7, 3)).toBe(10_175_000);
  });
  it('RD: ₹1,000 a month at 7% for 12 months', () => {
    expect(rdMaturity(100_000, 7, 12)).toBe(1_246_213);
  });
  it('cumulative FD: interest each quarter adds up exactly to the maturity amount', () => {
    const c = fdCredits({ principal: 10_000_000, rate: 7, start: '2026-01-15', months: 12, payout: 'cumulative' });
    expect(c.map((x) => x.date)).toEqual(['2026-04-15', '2026-07-15', '2026-10-15', '2027-01-15']);
    expect(c.reduce((n, x) => n + x.n, 0)).toBe(718_590);
    expect(c.at(-1)!.last).toBe(true);
  });
  it('FD paying out every quarter or month', () => {
    expect(fdCredits({ principal: 10_000_000, rate: 7.2, start: '2026-01-01', months: 12, payout: 'quarter' }).map((x) => x.n)).toEqual([180_000, 180_000, 180_000, 180_000]);
    expect(fdCredits({ principal: 12_000_000, rate: 6, start: '2026-01-01', months: 6, payout: 'month' })).toHaveLength(6);
  });
  it('savings: daily balance, one quarter', () => {
    expect(savingsQuarter(() => 10_000_000, 3, '2026-01-01', '2026-03-31')).toBe(73_973);
    expect(quarterEnd('2026-06')).toBe('2026-06-30');
  });
  it('PPF: lowest monthly balances at 7.1%', () => {
    expect(ppfYear(Array(12).fill(15_000_000), 7.1)).toBe(1_065_000);
  });
});
