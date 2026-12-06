import { describe, expect, it } from 'vitest';
import { checkRules, SORT, type Account, type AccountType } from '../src/core/model';
import { Sheet } from '../src/import/sheet';
import { Statement } from '../src/import/statement';

const acc = (id: string, type: AccountType, name = id): Account => ({ id, name, type, currency: 'INR', from: '', locked: false, hidden: false, note: '', rev: '0'.repeat(16), state: 'live', trashedAt: null });
const accounts = [acc(SORT, 'sort', 'To sort'), acc('hdfc', 'bank', 'HDFC Bank'), acc('cash', 'cash', 'Cash'), acc('groc', 'expense', 'Groceries'), acc('sal', 'income', 'Salary')];
const byId = new Map(accounts.map((a) => [a.id, a]));
const rowsOf = (csv: string): unknown[][] => Statement.csvRows(csv) as unknown[][];

describe('import from your own sheet', () => {
  it("reads NSBudget's own template: columns, lines, names", () => {
    const rows = rowsOf(Sheet.TEMPLATE);
    const f = Sheet.findColumns(rows);
    expect(f.head).toBe(0);
    expect(f.cols).toMatchObject({ date: 0, type: 1, amount: 2, account: 3, category: 4, payee: 5, note: 6, tags: 7 });
    const lines = Sheet.readLines(rows, f.head, f.cols);
    expect(lines.map((l) => [l.date, l.dir, l.amount, l.account, l.other])).toEqual([
      ['2026-12-05', 'out', 45000, 'Cash', 'Groceries'], ['2026-12-05', 'in', 5200000, 'HDFC Bank', 'Salary'],
      ['2026-12-06', 'move', 200000, 'HDFC Bank', 'Cash'], ['2026-12-06', 'out', 129900, 'HDFC Bank', 'Eating out']]);
    const names = Sheet.nameChoices(lines, accounts);
    const to = (n: string) => names.find((x) => x.name === n)!.to;
    expect([to('Cash'), to('HDFC Bank'), to('Groceries'), to('Salary'), to('Eating out')]).toEqual(['cash', 'hdfc', 'groc', 'sal', 'new']);
    /* every line makes an entry the money rules accept */
    const ids: Record<string, string> = { Cash: 'cash', 'HDFC Bank': 'hdfc', Groceries: 'groc', Salary: 'sal', 'Eating out': 'groc' };
    for (const l of lines) expect(() => checkRules(Sheet.sheetEntry(l, ids[l.account]!, ids[l.other]!, byId), (id) => byId.get(id), 'INR')).not.toThrow();
  });

  it("reads a Money Manager export: Period, Accounts, Category, Subcategory, Income/Expense, a second Accounts for transfers", () => {
    const rows = rowsOf([
      'Period,Accounts,Category,Subcategory,Note,INR,Income/Expense,Description,Amount,Currency,Accounts',
      '01/11/2026,Cash,Food,Lunch,Thali,250,Exp.,,250,INR,250',
      '02/11/2026,HDFC Bank,Salary,,,60000,Income,,60000,INR,60000',
      '03/11/2026,HDFC Bank,Cash,,,3000,Transfer-Out,,3000,INR,3000',
    ].join('\n'));
    const f = Sheet.findColumns(rows);
    expect(f.cols.date).toBe(0);
    expect(f.cols.type).toBe(6);
    const lines = Sheet.readLines(rows, f.head, { ...f.cols, to: undefined });
    expect(lines.map((l) => [l.dir, l.amount, l.account, l.other, l.tags])).toEqual([
      ['out', 25000, 'Cash', 'Food', ['Lunch']], ['in', 6000000, 'HDFC Bank', 'Salary', []], ['move', 300000, 'HDFC Bank', 'Cash', []]]);
  });

  it('one Amount column with minus for money out; totals and blank rows are left out; a bad date is shown, not guessed', () => {
    const rows = rowsOf(['Some heading text', '', 'Date,Description,Amount,Category', '4 Dec 2026,Rent,-15000,Rent', '5-Dec-26,Refund,400,Shopping', 'xx,Odd,10,', 'Total,,-14600,'].join('\n'));
    const f = Sheet.findColumns(rows);
    expect(f.head).toBe(2);
    const lines = Sheet.readLines(rows, f.head, f.cols);
    expect(lines.map((l) => [l.date, l.dir, l.amount, l.note])).toEqual([['2026-12-04', 'out', 1500000, 'Rent'], ['2026-12-05', 'in', 40000, 'Refund'], ['', 'in', 1000, 'Odd']]);
    expect(lines[2]!.problem).toMatch(/date/);
  });

  it('guesses the kind of a new account from its name', () => {
    expect(['Cash', 'SBI Credit Card', 'Paytm', 'Car loan', 'PPF', 'Mutual funds', 'Axis Bank'].map(Sheet.guessType)).toEqual(['cash', 'card', 'wallet', 'loan', 'savings', 'investment', 'bank']);
  });
});
