/* Payment screenshots (text as the phone's photo reader gives it; made-up payments). */
import { describe, expect, it } from 'vitest';
import { readPayScreen } from '../src/core/payscreen';

describe('reading a payment screenshot', () => {
  it('PhonePe: paid to a shop, with UTR and the account digits', () => {
    const t = `Transaction Successful\n12:30 pm on 06 Dec 2026\nPaid to\nRAJU KIRANA STORE\n9876543210@ybl\n₹250\nTransfer Details\nTransaction ID\nT2612061230000000000001\nDebited from\nXXXXXX1234 ₹250\nUTR: 412345678901`;
    expect(readPayScreen(t)).toEqual({ dir: 'out', amount: 25000, payee: 'Raju Kirana Store', date: '2026-12-06', last4: '1234', ref: 'T2612061230000000000001' });
  });
  it('Google Pay: ₹ read as % by the photo reader, name on the same line', () => {
    const t = `%1,499\nPaid to Sharma Electricals\nCompleted\n6 Dec 2026, 7:05 pm\nUPI transaction ID\n412345678902\nTo: SHARMA ELECTRICALS\nFrom: HDFC Bank •••• 5678`;
    expect(readPayScreen(t)).toMatchObject({ dir: 'out', amount: 149900, payee: 'Sharma Electricals', date: '2026-12-06', ref: '412345678902', last4: '5678' });
  });
  it('Paytm: money received', () => {
    const t = `Money Received\n₹ 2,000\nReceived from Asha Verma\n5 Dec 2026, 09:15 AM\nUPI Ref No: 412345678903\nICICI Bank - 16`;
    expect(readPayScreen(t)).toMatchObject({ dir: 'in', amount: 200000, payee: 'Asha Verma', date: '2026-12-05', ref: '412345678903', last4: '16' });
  });
  it('Google Pay, money received: "From" on top, ₹ read as °, bank digits after the bank name (owner 9 Dec 2026, made-up copy)', () => {
    const t = ['From Ravi Kumar', '+91 eoeee 01234', '°20', '© Completed', '18 Nov 2026, 6:22pm', '(Gi) state Bank of india 4321', 'UPI transaction ID', '612345678901',
      'To: ASHA RANI', '+*+e1234@okicici on Google Pay', 'From: RAVI KUMAR (Kotak Mahindra', 'Bank)', '++**04-1@okaxis on Google Pay', 'Google transaction ID', 'CICAgXyZ1abc'].join('\n');
    expect(readPayScreen(t)).toEqual({ dir: 'in', amount: 2000, payee: 'Ravi Kumar', date: '2026-11-18', last4: '4321', ref: '612345678901' });
  });
  it('Google Pay, money paid: "To" on top', () => {
    const t = ['To Asha Rani', '~150', 'Completed', '18 Nov 2026, 6:22pm', 'UPI transaction ID', '612345678901', 'To: ASHA RANI', 'From: RAVI KUMAR'].join('\n');
    const r = readPayScreen(t)!;
    expect([r.dir, r.amount, r.payee]).toEqual(['out', 15000, 'Asha Rani']);
  });
  it('a shop bill is not a payment screen (goes to the bill reader)', () => {
    expect(readPayScreen(`SUPER BAZAAR\nInvoice No 123\nMilk 1 54.00\nBread 1 40.00\nTOTAL 94.00\nThank you`)).toBeNull();
  });
  it('a number line without a money sign still gives the amount', () => {
    expect(readPayScreen(`Payment Successful\n349\nPaid to Jio Prepaid\n`)).toMatchObject({ amount: 34900, payee: 'Jio Prepaid' });
  });
});
