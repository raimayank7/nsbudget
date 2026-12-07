/* The debt payoff planner (B4). Made-up loans. Amounts in paise. */
import { describe, expect, it } from 'vitest';
import { payoff, type Debt } from '../src/core/payoff';

const R = (n: number): number => n * 100;
const DEBTS: Debt[] = [
  { id: 'card', balance: R(40_000), rate: 42, min: R(2_000) },
  { id: 'phone', balance: R(12_000), rate: 16, min: R(1_000) },
  { id: 'car', balance: R(3_00_000), rate: 9.5, min: R(7_500) },
];

describe('the debt payoff planner', () => {
  it('one loan with no interest: balance / payment months', () => {
    const p = payoff([{ id: 'a', balance: R(10_000), rate: 0, min: R(1_000) }], R(1_000), 'smallest');
    expect(p).toMatchObject({ ok: true, months: 10, interest: 0, paid: R(10_000) });
  });

  it('a 12% loan of ₹1,00,000 at ₹8,885 a month is cleared in 12 months, like a bank EMI', () => {
    const p = payoff([{ id: 'a', balance: R(1_00_000), rate: 12, min: R(8_885) }], R(8_885), 'highest');
    expect(p.ok).toBe(true);
    expect(p.months).toBe(12);
    expect(Math.abs(p.interest - R(6_618))).toBeLessThan(R(20));
  });

  it('smallest first clears the small loan first; highest interest first clears the card first and pays less interest', () => {
    const s = payoff(DEBTS, R(15_000), 'smallest');
    const h = payoff(DEBTS, R(15_000), 'highest');
    expect(s.order[0]!.id).toBe('phone');
    expect(h.order[0]!.id).toBe('card');
    expect(h.interest).toBeLessThan(s.interest);
    expect(s.ok && h.ok).toBe(true);
    expect(s.paid - s.interest).toBe(R(3_52_000));
  });

  it('paying more than the minimums finishes sooner', () => {
    const mins = payoff(DEBTS, 0, 'highest');
    const more = payoff(DEBTS, R(20_000), 'highest');
    expect(more.months).toBeLessThan(mins.months);
    expect(more.interest).toBeLessThan(mins.interest);
  });

  it('a minimum below the interest never clears the debt', () => {
    const p = payoff([{ id: 'card', balance: R(1_00_000), rate: 42, min: R(1_000) }], R(1_000), 'highest');
    expect(p.ok).toBe(false);
  });
});
