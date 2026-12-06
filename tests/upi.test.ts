import { describe, expect, it } from 'vitest';
import { isExtraFields, isIfsc, isUpi } from '../src/core/extras';
import { masked, payText, upiLink } from '../src/core/upi';

const info = { account: 'a1b2c3d4e5f6a7b8', holder: 'Asha Rai', bank: 'State Bank of India', number: '30123456789', ifsc: 'SBIN0001234', upi: 'asha.rai@oksbi', branch: 'Ludhiana' };
describe('payment details and UPI', () => {
  it('checks IFSC, UPI ID and account number', () => {
    expect([isIfsc('SBIN0001234'), isIfsc('SBIN1001234'), isIfsc('sbin0001234')]).toEqual([true, false, false]);
    expect([isUpi('asha.rai@oksbi'), isUpi('98765@paytm'), isUpi('no-at-sign'), isUpi('a@1bank')]).toEqual([true, true, false, false]);
    expect(isExtraFields({ kind: 'payinfo', data: info })).toBe(true);
    expect(isExtraFields({ kind: 'payinfo', data: { ...info, number: '12AB' } })).toBe(false);
    expect(isExtraFields({ kind: 'payinfo', data: { ...info, ifsc: '', upi: '', number: '' } })).toBe(true);
  });
  it('makes the standard UPI link, with an amount and note when given', () => {
    expect(upiLink({ upi: 'asha.rai@oksbi', name: 'Asha Rai' })).toBe('upi://pay?pa=asha.rai%40oksbi&pn=Asha%20Rai&cu=INR');
    expect(upiLink({ upi: 'a@ybl', name: 'A', amount: 45_050, note: 'Rent Dec' })).toBe('upi://pay?pa=a%40ybl&pn=A&cu=INR&am=450.50&tn=Rent%20Dec');
  });
  it('writes the details to share, leaving out what is empty', () => {
    expect(payText(info, 'SBI')).toBe('Name: Asha Rai\nBank: State Bank of India\nAccount number: 30123456789\nIFSC: SBIN0001234\nBranch: Ludhiana\nUPI ID: asha.rai@oksbi');
    expect(payText({ ...info, holder: '', bank: '', number: '', ifsc: '', branch: '' }, 'SBI')).toBe('Bank: SBI\nUPI ID: asha.rai@oksbi');
    expect(masked('30123456789')).toBe('•••• 6789');
  });
});
