/* Money ahead (E2). Amounts in paise. */
import { describe, expect, it } from 'vitest';
import { ahead, flowsOf } from '../src/core/cashflow';
import type { BillDate, Extra } from '../src/core/extras';

const bill = (name: string, date: string, amount: number, kind = 'spend', status = 'open', paid = 0) =>
  ({ repeat: { data: { name, entry: { kind } } }, date, amount, paid, status }) as unknown as BillDate;
const auto = (data: Record<string, unknown>) => ({ kind: 'auto', state: 'live', data: { on: true, start: '2026-01-05', amount: 0, ...data } }) as unknown as Extra;

describe('money ahead', () => {
  it('bills, salary set as a bill, EMIs, SIPs and recurring entries, each with its sign', () => {
    const f = flowsOf([bill('Rent', '2026-12-10', 8_000_00), bill('Salary', '2026-12-31', 50_000_00, 'income'), bill('Phone', '2026-12-12', 500_00, 'spend', 'part', 200_00), bill('Paid one', '2026-12-11', 1_00, 'spend', 'paid')],
      [auto({ how: 'emi', name: 'Car EMI', amount: 12_000_00, day: 5 }), auto({ how: 'move', name: 'SIP', amount: 2_000_00, day: 15 }), auto({ how: 'regular', name: 'Pocket money', flow: 'in', every: 'month', amount: 1_000_00, day: 1 })],
      '2026-12-09', '2027-01-08', '2026-12-09');
    expect(f.map((x) => [x.date, x.what, x.amount])).toEqual([
      ['2026-12-10', 'Rent', -8_000_00], ['2026-12-12', 'Phone', -300_00], ['2026-12-15', 'SIP', -2_000_00], ['2026-12-31', 'Salary', 50_000_00],
      ['2027-01-01', 'Pocket money', 1_000_00], ['2027-01-05', 'Car EMI', -12_000_00],
    ]);
  });
  it('the running balance, the lowest day and the first day below zero', () => {
    const a = ahead(5_000_00, [{ date: '2026-12-10', amount: -8_000_00, what: 'Rent', kind: 'bill' }, { date: '2026-12-12', amount: 10_000_00, what: 'Salary', kind: 'income' }], '2026-12-09', 5);
    expect(a.days.map((d) => d.balance)).toEqual([5_000_00, -3_000_00, -3_000_00, 7_000_00, 7_000_00]);
    expect(a).toMatchObject({ firstShort: '2026-12-10', lowest: { date: '2026-12-10', balance: -3_000_00 }, totalIn: 10_000_00, totalOut: 8_000_00 });
  });
  it('skipped and paused dates, and items switched off, are left out', () => {
    const f = flowsOf([], [auto({ how: 'emi', name: 'EMI', amount: 100, day: 5, skip: ['2027-01-05'] }), auto({ how: 'emi', name: 'Off', amount: 100, day: 6, on: false })], '2026-12-09', '2027-02-10', '2026-12-09');
    expect(f.map((x) => x.date)).toEqual(['2027-02-05']);
  });
});
