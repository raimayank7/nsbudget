/* Branch from an IFSC: which list file holds a code, and reading a branch row. */
import { describe, expect, it } from 'vitest';
import { fileOf, readRow } from '../src/core/ifsc';

describe('IFSC lookup', () => {
  it('the file is the bank letters, plus a part for big banks', () => {
    expect(fileOf('KKBK0000123', { KKBK: 0 })).toBe('KKBK.json');
    const sum = '0001234'.split('').reduce((n, c) => n + c.charCodeAt(0), 0);
    expect(fileOf('SBIN0001234', { SBIN: 7 })).toBe(`SBIN-${sum % 7}.json`);
    expect(fileOf('ZZZZ0001234', { SBIN: 7 })).toBeNull();
  });
  it('a branch row becomes bank, branch, place, state and the payment services', () => {
    const ix = { banks: [['State Bank of India', 'state-bank-of-india']] as [string, string][], states: [['Punjab', 'punjab']] as [string, string][] };
    const b = readRow('SBIN0001234', { '0001234': [0, 'Model Town', 'Ludhiana', 0, 'Model Town, Ludhiana 141002', '141002005', '', '', 7] }, ix);
    expect(b).toEqual({ bank: 'State Bank of India', branch: 'Model Town', place: 'Ludhiana', state: 'Punjab', address: 'Model Town, Ludhiana 141002', micr: '141002005', neft: true, rtgs: true, imps: true, upi: false });
    expect(readRow('SBIN0009999', {}, ix)).toBeNull();
    expect(readRow('SBIN0001234', { '0001234': [0, 'Ludhiana Main', 'Ludhiana', 0, '', '', '', '', 1] }, ix)?.place).toBe('');
  });
});
