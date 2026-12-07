/* "Safe to spend today" (E1). Amounts in paise. */
import { describe, expect, it } from 'vitest';
import { safeToSpend } from '../src/core/safe';

describe('safe to spend today', () => {
  it('ready money minus what is still due this month, over the days left (today included)', () => {
    const s = safeToSpend(30_000_00, [
      { date: '2026-12-10', amount: 8_000_00, what: 'Rent' }, { date: '2026-12-15', amount: 2_500_00, what: 'SIP' },
      { date: '2026-12-05', amount: 999_00, what: 'already past' }, { date: '2027-01-02', amount: 5_000_00, what: 'next month' },
    ], '2026-12-07', '2026-12-31');
    expect(s).toMatchObject({ days: 25, held: 10_500_00, left: 19_500_00, perDay: 78_000 });
    expect(s.owed.map((o) => o.what)).toEqual(['Rent', 'SIP']);
  });
  it('the last day of the month counts as one day; nothing left gives zero, never below', () => {
    expect(safeToSpend(1_000_00, [], '2026-12-31', '2026-12-31')).toMatchObject({ days: 1, perDay: 1_000_00 });
    expect(safeToSpend(1_000_00, [{ date: '2026-12-31', amount: 2_000_00, what: 'EMI' }], '2026-12-20', '2026-12-31')).toMatchObject({ perDay: 0, left: -1_000_00 });
  });
});
