/* Faults found in the entry, recurring, report and account screens: the parts that can be checked without a screen. */
import { describe, expect, it, vi } from 'vitest';

/* the screen kit needs a browser; only the sums next to the screens are tested here */
vi.mock('../src/ui/kit', () => ({}));
vi.mock('../src/ui/Friendly', () => ({}));
vi.mock('../src/ui/Subs', () => ({}));
vi.mock('../src/ui/optional', () => ({ toolOn: () => true }));

const { yearsSince } = await import('../src/ui/Auto');
const { rateOf } = await import('../src/ui/Payoff');
const { order } = await import('../src/ui/Notes');

describe('a bill that goes up every year', () => {
  it('counts the anniversary itself, in any year', () => {
    expect(yearsSince('2026-01-02', '2027-01-01')).toBe(0);
    expect(yearsSince('2026-01-02', '2027-01-02')).toBe(1);
    expect(yearsSince('2025-03-10', '2027-03-10')).toBe(2);
  });
  it('takes 28 February as the anniversary of 29 February', () => {
    expect(yearsSince('2028-02-29', '2029-02-27')).toBe(0);
    expect(yearsSince('2028-02-29', '2029-02-28')).toBe(1);
  });
});

describe('interest rate typed in the payoff planner', () => {
  it('reads a comma or a percent sign, and refuses other text', () => {
    expect(rateOf('12,5')).toBe(12.5);
    expect(rateOf('18%')).toBe(18);
    expect(rateOf('')).toBe(0);
    expect(rateOf('high')).toBeNull();
  });
});

describe('order of notes', () => {
  it('puts the newest note first, whatever its version ID', () => {
    const note = (id: string, rev: string) => ({ id, rev, data: { pinned: false, remind: '', items: [] } });
    const list = [note('000000001-a', 'ffffffffffffffff'), note('000000002-a', '0000000000000000')];
    expect(order(list as never).map((x) => x.id)).toEqual(['000000002-a', '000000001-a']);
  });
});
