/* Year-end tax page (B6). Amounts in paise. */
import { describe, expect, it } from 'vitest';
import type { Entry } from '../src/core/model';
import { yearSummary } from '../src/core/taxyear';

const acc = [
  { id: 'sal', name: 'Salary', type: 'income' }, { id: 'int', name: 'Savings interest', type: 'income' }, { id: 'gift', name: 'Gifts received', type: 'income' },
  { id: 'tds', name: 'TDS', type: 'expense' }, { id: 'adv', name: 'Advance tax', type: 'expense' }, { id: 'food', name: 'Food', type: 'expense' },
  { id: 'pf', name: 'Employer PF', type: 'benefit' }, { id: 'ref', name: 'Tax refund', type: 'income' }, { id: 'bank', name: 'Bank', type: 'bank' },
];
const e = (date: string, lines: [string, number][]) => ({ id: date + lines[0]![0], date, state: 'live', lines: lines.map(([account, value]) => ({ account, value })) }) as unknown as Entry;

describe('year-end tax summary', () => {
  it('income by kind, tax paid, employer PF and refunds, only inside the financial year', () => {
    const s = yearSummary([
      e('2026-04-30', [['bank', 50_000_00], ['sal', -60_000_00], ['tds', 5_000_00], ['bank', 5_000_00], ['pf', -1_800_00], ['bank', -5_000_00], ['bank', 1_800_00]]),
      e('2026-09-30', [['bank', 1_200_00], ['int', -1_200_00]]),
      e('2026-12-15', [['adv', 10_000_00], ['bank', -10_000_00]]),
      e('2026-07-01', [['bank', 2_000_00], ['ref', -2_000_00]]),
      e('2026-06-01', [['food', 500_00], ['bank', -500_00]]),
      e('2026-03-31', [['bank', 99_00], ['gift', -99_00]]),
    ], acc, { from: '2026-04-01', to: '2027-03-31' });
    expect(s.income.map((x) => [x.name, x.kind, x.n])).toEqual([['Salary', 'salary', 60_000_00], ['Savings interest', 'interest', 1_200_00]]);
    expect(s).toMatchObject({ totalIncome: 61_200_00, totalTax: 15_000_00, benefits: 1_800_00, refunds: 2_000_00 });
    expect(s.taxPaid.map((x) => x.name)).toEqual(['Advance tax', 'TDS']);
  });
});
