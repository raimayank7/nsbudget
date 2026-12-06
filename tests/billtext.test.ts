import { describe, expect, it } from 'vitest';
import { readBill } from '../src/core/billtext';

/* Made-up bills, as text read off a photo (with the usual small reading errors). */
describe('read a bill photo', () => {
  it('a shop bill with sub total, GST and grand total', () => {
    expect(readBill(['SHARMA GENERAL STORE', 'Model Town, Ludhiana', 'GSTIN 03ABCDE1234F1Z5', 'Bill No 1234   Date 05/12/2026', 'Milk 2 x 30.00 60.00', 'Bread 1 x 45.00 45.00', 'Sub Total 105.00', 'CGST 2.5% 2.63', 'SGST 2.5% 2.63', 'Grand Total Rs. 110.26', 'Total Qty 3', 'Thank you'].join('\n')))
      .toEqual({ amount: 11026, date: '2026-12-05', shop: 'Sharma General Store' });
  });
  it('a restaurant bill with net amount', () => {
    expect(readBill(['Pizza Corner', 'Tax Invoice', '06-Dec-26 21:14', 'Margherita 1 399.00', 'Total 399.00', 'Discount 40.00', 'Net Amount 359.00'].join('\n'))).toEqual({ amount: 35900, date: '2026-12-06', shop: 'Pizza Corner' });
  });
  it('a fuel slip with no total line: the biggest amount with paise', () => {
    expect(readBill(['INDIAN OIL', 'Pump 2', 'Rate 94.72', 'Volume 21.12', 'Sale 2,000.00', '04/12/26'].join('\n'))).toMatchObject({ amount: 200000, date: '2026-12-04', shop: 'Indian Oil' });
  });
  it('nothing readable', () => {
    expect(readBill('~~ ## ..')).toEqual({ amount: 0, date: '', shop: '' });
  });
});
