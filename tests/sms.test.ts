import { describe, expect, it } from 'vitest';
import { readMessage } from '../src/core/sms';

/* Made-up messages in the shapes Indian banks and UPI apps send. */
describe('fill an entry from a bank message', () => {
  it('UPI debit with a VPA', () => {
    expect(readMessage('Rs.450.00 debited from A/c XX1234 on 05-12-26 to VPA swiggy.stores@icici (UPI Ref No 412345678901). Not you? Call 1800')).toEqual(
      { dir: 'out', amount: 45000, payee: 'Swiggy Stores', date: '2026-12-05', last4: '1234', ref: '412345678901' });
  });
  it('card spend at a shop', () => {
    expect(readMessage('INR 1,299.00 spent on HDFC Bank Card x5678 at AMAZON PAY INDIA on 2026-12-05:10:30:12. Avl Lmt: INR 50,000')).toMatchObject(
      { dir: 'out', amount: 129900, payee: 'Amazon Pay India', date: '2026-12-05', last4: '5678' });
  });
  it('money sent to a person', () => {
    expect(readMessage('Sent Rs.250.00 From HDFC Bank A/C *9012 To RAMESH KUMAR On 05/12/26 Ref 412345678901 Not You?')).toMatchObject(
      { dir: 'out', amount: 25000, payee: 'Ramesh Kumar', date: '2026-12-05', last4: '9012', ref: '412345678901' });
  });
  it('salary credited', () => {
    expect(readMessage('Your a/c no. XXXXXXXX3456 is credited by Rs.60,000.00 on 02-12-2026 by ABC COMPANY PVT LTD (NEFT Ref no SBIN12345678).')).toMatchObject(
      { dir: 'in', amount: 6000000, payee: 'Abc Company Pvt Ltd', date: '2026-12-02', last4: '3456' });
  });
  it('a UPI app message', () => {
    expect(readMessage('You paid ₹250 to Sharma Store on 5 Dec 2026')).toMatchObject({ dir: 'out', amount: 25000, payee: 'Sharma Store', date: '2026-12-05' });
    expect(readMessage('Received ₹1,000 from Priya via UPI')).toMatchObject({ dir: 'in', amount: 100000, payee: 'Priya' });
  });
  it('says nothing it cannot read', () => {
    expect(readMessage('Hello, how are you?')).toEqual({ dir: '', amount: 0, payee: '', date: '', last4: '', ref: '' });
  });
});

import { nameKey } from '../src/core/sms';
describe('shop names match without company words', () => {
  it('drops Pvt Ltd, Limited, the, stores, and spaces', () => {
    expect(nameKey('Reliance Retail Pvt Ltd')).toBe(nameKey('RELIANCE RETAIL'));
    expect(nameKey('The Sharma Stores')).toBe('sharma');
    expect(nameKey('Coconut shop')).toBe('coconut');
  });
});
