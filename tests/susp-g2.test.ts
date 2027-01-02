/* Faults checked and fixed on 2 Jan 2027: statement and sheet reading, duplicates, and the pairing helper's timer rules. */
import { describe, expect, it } from 'vitest';
import type { Account, AccountType } from '../src/core/model';
import { Payee } from '../src/import/payee';
import { plan, type Line } from '../src/import/plan';
import { nameKey, Sheet } from '../src/import/sheet';
import { Statement } from '../src/import/statement';

const rowsOf = (csv: string): unknown[][] => Statement.csvRows(csv) as unknown[][];
const read = (csv: string) => { const rows = rowsOf(csv); const f = Sheet.findColumns(rows); return Sheet.readLines(rows, f.head, f.cols); };
const acc = (id: string, type: AccountType, name = id): Account => ({ id, name, type, currency: 'INR', from: '', locked: false, hidden: false, note: '', rev: '0'.repeat(16), state: 'live', trashedAt: null });

describe('statement figures and dates', () => {
  it('keeps a minus after the currency or behind the figure, not in 500/-', () => {
    expect(['₹-500', 'Rs. -500', '500-', '500 (Dr)', 'Rs. 500/-', '(500)', '500 Cr'].map(Statement.num)).toEqual([-500, -500, -500, -500, 500, -500, 500]);
  });
  it('reads a spreadsheet date as its UTC day and does not round a time into the next day', () => {
    expect(Statement.date(new Date(Date.UTC(2026, 11, 5, 23, 0)))).toBe('2026-12-05');
    expect(Statement.date(46361.75)).toBe(Statement.date(46361));
  });
  it('keeps every year of a long statement with written dates', () => {
    const rows = [['Date', 'Narration', 'Withdrawal', 'Deposit'], ...['2020', '2021', '2022', '2023', '2024', '2025', '2026'].map((y) => [`01/04/${y}`, 'x', '1', ''])];
    expect((Statement.statement(rows, undefined, undefined) as { lines: unknown[] }).lines).toHaveLength(7);
  });
  it('reads a typed-report statement listed newest first', () => {
    const line = (s: string, y: number) => ({ y, h: 8, items: [{ x: 0, x2: 10, s }] });
    const pages = [[line('03/01/2026 C 100.00 1,300.00', 90), line('02/01/2026 B 200.00 1,200.00', 70), line('01/01/2026 A 500.00 1,000.00', 50)]];
    const rows = Statement.pdfTable(pages) as string[][];
    /* B: 1,000 + 200 = 1,200 and C: 1,200 + 100 = 1,300, so both are money in */
    expect(rows.slice(1, 3).map((r) => [r[2], r[3]])).toEqual([['', '100.00'], ['', '200.00']]);
  });
});

describe('names and duplicates', () => {
  it('keeps firm names that begin like a bank, and names ending in co', () => {
    expect(Payee.payee('NEFT-SBIN22612345678-Central Stores-x').name).toBe('Central Stores');
    expect(Payee.core('Cisco')).toBe('cisco');
  });
  it('pairs the closest date first, and a debit card payment is not a card bill', () => {
    const line = (date: string, desc: string, dr: number): Line => ({ i: 0, date, desc, ref: '', dr, cr: 0, bal: null });
    const bank = acc('bank', 'bank');
    const p = plan([line('2026-12-01', 'a', 10), line('2026-12-03', 'b', 10), line('2026-12-05', 'DEBIT CARD PAYMENT AT SHOP', 20)],
      { account: bank, accounts: [bank, acc('card', 'card')], known: [], saved: [{ date: '2026-12-03', value: -1000 }] });
    expect(p.map((x) => x.dup)).toEqual([false, true, false]);
    expect(p[2]!.other).not.toBe('card');
  });
});

describe('own sheet', () => {
  it('reads month-first dates when the column shows it, and negative figures in a Money out column', () => {
    const l = read('Date,Money out,Account\n12/05/2026,-40,Cash\n12/25/2026,50,Cash');
    expect(l.map((x) => [x.date, x.dir, x.amount])).toEqual([['2026-12-05', 'out', 4000], ['2026-12-25', 'out', 5000]]);
  });
  it('understands Money Received, Investment and Transfer-In', () => {
    const l = read('Date,Type,Amount,Account,Category\n01/12/2026,Money Received,5,Cash,X\n01/12/2026,Investment,5,Cash,X\n01/12/2026,Transfer-In,5,Cash,HDFC');
    expect(l.map((x) => [x.dir, x.account, x.other])).toEqual([['in', 'Cash', 'X'], ['out', 'Cash', 'X'], ['move', 'HDFC', 'Cash']]);
  });
  it('fits tags to the entry rules, keeps other scripts apart and guesses kinds by whole words', () => {
    const l = read(`Date,Amount,Tags\n01/12/2026,5,"${'a'.repeat(40)};Imported;x;X"`);
    expect(l[0]!.tags).toEqual(['a'.repeat(30), 'Imported', 'x']);
    const e = Sheet.sheetEntry(l[0]!, 'cash', 'sort', new Map());
    expect(e.tags).toEqual(['a'.repeat(30), 'x', 'imported']);
    expect(nameKey('Кафе')).not.toBe(nameKey('Аптека'));
    expect(['Standard Chartered', 'Premium account'].map(Sheet.guessType)).toEqual(['bank', 'bank']);
  });
  it('gives money in the income category of a name before an expense one', () => {
    const l = read('Date,Type,Amount,Category\n01/12/2026,Income,5,Rent');
    const names = Sheet.nameChoices(l, [acc('e', 'expense', 'Rent'), acc('i', 'income', 'Rent')]);
    expect(names.find((n) => n.kind === 'in')!.to).toBe('i');
  });
});
