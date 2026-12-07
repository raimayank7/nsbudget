import { describe, expect, it } from 'vitest';
import { festivalOn } from '../src/core/festival';

describe('festival looks', () => {
  it('Diwali shows two days before until the day after', () => {
    expect(festivalOn('2027-10-27')?.look).toBe('diya');
    expect(festivalOn('2027-10-30')?.look).toBe('diya');
    expect(festivalOn('2027-10-31')).toBeNull();
  });
  it('Holi, Sankranti, Republic Day, Christmas, New Year', () => {
    expect(festivalOn('2027-03-22')?.look).toBe('colours');
    expect(festivalOn('2027-01-14')?.look).toBe('kite');
    expect(festivalOn('2028-01-26')?.look).toBe('tricolour');
    expect(festivalOn('2026-12-25')?.look).toBe('santa');
    expect(festivalOn('2027-01-01')?.key).toBe('newyear:2027');
  });
  it('an ordinary day has none', () => expect(festivalOn('2026-12-07')).toBeNull());
});
