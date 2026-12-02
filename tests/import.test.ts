import { describe, expect, it } from 'vitest';
import { isEntryFields, SORT, checkRules, type Account, type AccountType } from '../src/core/model';
import { balanceCheck, entryOf, plan, readRows, teach } from '../src/import/plan';
import { Payee } from '../src/import/payee';
import { Statement } from '../src/import/statement';

const acc = (id: string, type: AccountType, name = id): Account => ({ id, name, type, currency: 'INR', from: '', locked: false, hidden: false, note: '', rev: '0'.repeat(16), state: 'live', trashedAt: null });
const accounts = [acc(SORT, 'sort', 'To sort'), acc('hdfc', 'bank', 'HDFC Bank savings'), acc('cash', 'cash', 'Cash'), acc('card', 'card', 'ICICI credit card'),
  acc('food', 'expense', 'Eating out'), acc('groc', 'expense', 'Groceries'), acc('phone', 'expense', 'Mobile and internet'), acc('fees', 'expense', 'Bank charges'),
  acc('sal', 'income', 'Salary'), acc('int', 'income', 'Interest')];
const bank = accounts[1]!;

/* A made-up statement in the layout HDFC Bank uses for its CSV download. */
const CSV = `HDFC BANK Ltd.
Statement of account
Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance
01/11/26,UPI-SWIGGY-swiggy@icici-ICIC0000001-412345678901-Food order,0000412345678901,01/11/26,450.00,,49550.00
02/11/26,NEFT CR-SBIN0001234-ABC COMPANY PVT LTD-NOV SALARY,SBINN12345,02/11/26,,60000.00,109550.00
03/11/26,ATW-512345XXXXXX1234-S1ANLD12-LUDHIANA,000000123456,03/11/26,2000.00,,107550.00
04/11/26,UPI-AIRTEL-airtel@ybl-YESB0000001-412345670000-Recharge,0000412345670000,04/11/26,299.00,,107251.00
05/11/26,UPI-RAMESH KUMAR-ramesh@okaxis-UTIB0000001-412345671111-Rent,0000412345671111,05/11/26,15000.00,,92251.00
06/11/26,UPI-SWIGGY-swiggy@icici-ICIC0000001-412345672222-Food order,0000412345672222,06/11/26,320.00,,91931.00
07/11/26,SMS CHARGES FOR QTR,,07/11/26,17.70,,91913.30
08/11/26,CREDIT INTEREST CAPITALISED,,08/11/26,,412.00,92325.30
09/11/26,UPI-ZOMATO-zomato@hdfcbank-HDFC0000001-412345673333-Refund,0000412345673333,09/11/26,,250.00,92575.30
`;

describe('reading a bank statement', () => {
  it('finds the heading, every line and the balances', () => {
    const r = readRows(Statement.csvRows(CSV) as unknown[][]);
    expect(r.found).toBe(true);
    expect(r.lines).toHaveLength(9);
    expect(r.lines[0]).toMatchObject({ date: '2026-11-01', dr: 450, cr: 0, bal: 49550 });
    expect(r.lines[1]).toMatchObject({ date: '2026-11-02', dr: 0, cr: 60000 });
    expect(balanceCheck(r.lines)).toEqual({ checked: 8, ok: 8 });
  });
  it('notices a line that was read wrongly', () => {
    const r = readRows(Statement.csvRows(CSV.replace('107550.00', '107500.00')) as unknown[][]);
    expect(balanceCheck(r.lines).ok).toBeLessThan(8);
  });
  it('finds the shop or person in a bank line', () => {
    expect(Payee.payee('NEFT-SBIN2261234567-M S ASHOK KUMAR SONS-ATTNINBINVOICE-0000107-SBIN0001550').name).toBe('Ashok Kumar Sons');
    expect(Payee.payee('UPI-RAMESH KUMAR-ramesh@okaxis-UTIB0000001-412345671111-Rent').name).toBe('Ramesh Kumar');
  });
  it('reads a file that is not a statement as nothing', () => {
    expect(readRows([['Name', 'City'], ['Asha', 'Pune']]).found).toBe(false);
  });
});

describe('what each line becomes', () => {
  const lines = readRows(Statement.csvRows(CSV) as unknown[][]).lines;
  const p = plan(lines, { account: bank, accounts, known: [{ name: 'Ramesh Kumar', account: 'groc' }], saved: [] });
  const by = (i: number) => ({ other: p[i]!.other, why: p[i]!.why, payee: p[i]!.payee });
  it('uses known companies, plain bank words and saved shops', () => {
    expect(by(0)).toEqual({ other: 'food', why: 'company', payee: 'Swiggy' });
    expect(by(1)).toMatchObject({ other: 'sal', why: 'bank words' });
    expect(by(2)).toEqual({ other: 'cash', why: 'bank words', payee: 'ATM' });
    expect(by(3)).toEqual({ other: 'phone', why: 'company', payee: 'Airtel' });
    expect(by(4)).toMatchObject({ other: 'groc', why: 'known', payee: 'Ramesh Kumar' });
    expect(by(6)).toMatchObject({ other: 'fees', why: 'bank words' });
    expect(by(7)).toMatchObject({ other: 'int', why: 'bank words' });
  });
  it('sends a line it is not sure about to To sort, never to a guess', () => {
    expect(by(8)).toMatchObject({ other: SORT, payee: 'Zomato' });
    expect(p.every((x) => x.take)).toBe(true);
  });
  it('makes valid entries: spending, income, a move, a refund and To sort', () => {
    const kinds = p.map((x) => entryOf(x, bank, accounts));
    for (const e of kinds) {
      expect(isEntryFields(e)).toBe(true);
      expect(() => checkRules(e, (id) => accounts.find((a) => a.id === id), 'INR')).not.toThrow();
      expect(e.lines.reduce((n, l) => n + l.value, 0)).toBe(0);
      expect(e.tags).toEqual(['bank statement']);
    }
    expect(kinds.map((e) => e.kind)).toEqual(['expense', 'income', 'transfer', 'expense', 'expense', 'expense', 'expense', 'income', 'sort']);
    expect(kinds[0]!.lines.find((l) => l.account === 'hdfc')!.value).toBe(-45000);
    expect(kinds[2]!.lines.find((l) => l.account === 'cash')!.value).toBe(200000);
    const refund = entryOf({ ...p[8]!, other: 'food' }, bank, accounts);
    expect(refund.kind).toBe('refund');
    expect(refund.lines.find((l) => l.account === 'food')!.value).toBe(-25000);
  });
  it('teaches the same shop on other lines, but never lines already changed', () => {
    const t = teach(p, 0, 'groc', new Set([5]));
    expect(t[0]!.other).toBe('groc');
    expect(t[5]!.other).toBe('food');
    const t2 = teach(p, 0, 'groc', new Set());
    expect(t2[5]!.other).toBe('groc');
    expect(t2[3]!.other).toBe('phone');
  });
  it('does not tick a line that may already be in NSBudget, and matches each saved entry once', () => {
    const d = plan(lines, { account: bank, accounts, known: [], saved: [{ date: '2026-11-02', value: -45000 }] });
    expect(d[0]!.dup && !d[0]!.take).toBe(true);
    expect(d[5]!.dup).toBe(false);
  });
});
