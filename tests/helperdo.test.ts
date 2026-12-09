import { describe, expect, it } from 'vitest';
import { planOf, findAccount } from '../src/core/helperdo';
import type { Account } from '../src/core/model';

const acc = (id: string, name: string, type: Account['type']): Account => ({ id, name, type, currency: 'INR', from: '', locked: false, hidden: false, note: '', state: 'live', rev: '1' } as unknown as Account);
const list = [acc('a1', 'Cash', 'cash'), acc('a2', 'HDFC Bank', 'bank'), acc('a3', 'Paytm Wallet', 'wallet'), acc('c1', 'Groceries', 'expense')];

describe('what the helper is asked to do with accounts', () => {
  it('reads a new account with its type and opening balance', () => {
    expect(planOf('add HDFC bank account with 20000', list)).toEqual({ kind: 'add', name: 'HDFC Bank', type: 'bank', opening: 2000000 });
    expect(planOf('add a bank account HDFC Bank with 20000', list)).toEqual({ kind: 'add', name: 'HDFC Bank', type: 'bank', opening: 2000000 });
    expect(planOf('open a savings account SBI PPF', list)).toMatchObject({ kind: 'add', name: 'SBI PPF', type: 'savings' });
    expect(planOf('add a bank account', list)).toMatchObject({ kind: 'add', name: 'Bank Account', type: 'bank' });
    expect(planOf('please create a savings account called PPF', list)).toEqual({ kind: 'add', name: 'PPF', type: 'savings', opening: 0 });
    expect(planOf('add credit card ICICI Amazon', list)).toMatchObject({ kind: 'add', type: 'card' });
    expect(planOf('open a new account Kotak with balance of 1.5 lakh', list)).toEqual({ kind: 'add', name: 'Kotak', type: 'bank', opening: 15000000 });
    expect(planOf('add a wallet account', list)).toEqual({ kind: 'add', name: 'Wallet', type: 'wallet', opening: 0 });
  });
  it('reads categories, renaming and removing', () => {
    expect(planOf('add category pets', list)).toEqual({ kind: 'addcat', name: 'Pets', income: false });
    expect(planOf('create an income category Rent received', list)).toEqual({ kind: 'addcat', name: 'Rent Received', income: true });
    expect(planOf('rename HDFC to HDFC Salary', list)).toEqual({ kind: 'rename', id: 'a2', from: 'HDFC Bank', name: 'HDFC Salary' });
    expect(planOf('delete my paytm account', list)).toEqual({ kind: 'trash', id: 'a3', name: 'Paytm Wallet' });
    expect(planOf('remove category groceries', list)).toEqual({ kind: 'trash', id: 'c1', name: 'Groceries' });
  });
  it('leaves everything else alone', () => {
    expect(planOf('200 on tea, cash', list)).toBeNull();
    expect(planOf('How do I add an account?', list)).toBeNull();
    expect(planOf('delete account Nothing like this', list)).toBeNull();
    expect(planOf('add an entry of 500', list)).toBeNull();
    expect(findAccount('hdfc', list)?.id).toBe('a2');
    expect(findAccount('a', list)).toBeNull();
  });
});
