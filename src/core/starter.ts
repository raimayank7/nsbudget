/* The first accounts offered during setup. They use general names, so they need no company list or logo.
   "from" is the ready-made group. The full ready-made lists come in the next stage. */
import type { AccountFields, AccountType } from './model';

export type Choice = { name: string; type: AccountType; from: string; on: boolean; locked?: boolean };

export const FIRST_MONEY: Choice[] = [
  { name: 'Cash', type: 'cash', from: 'A6', on: true },
  { name: 'Bank account', type: 'bank', from: 'A1', on: true },
  { name: 'Mobile wallet', type: 'wallet', from: 'B3', on: false },
  { name: 'Credit card', type: 'card', from: 'B1', on: false },
  { name: 'Public Provident Fund', type: 'savings', from: 'F5', on: false, locked: true },
  { name: 'Mutual funds', type: 'investment', from: 'D1', on: false },
  { name: 'Loan', type: 'loan', from: 'C1', on: false },
];

export const FIRST_CATEGORIES: Choice[] = [
  { name: 'Salary', type: 'income', from: 'I1', on: true },
  { name: 'Interest received', type: 'income', from: 'I4', on: true },
  { name: 'Other income', type: 'income', from: 'J7', on: true },
  { name: 'Groceries', type: 'expense', from: 'H2', on: true },
  { name: 'Rent', type: 'expense', from: 'G9', on: true },
  { name: 'Electricity', type: 'expense', from: 'G1', on: true },
  { name: 'Mobile and internet', type: 'expense', from: 'G5', on: true },
  { name: 'Travel', type: 'expense', from: 'H8', on: true },
  { name: 'Eating out', type: 'expense', from: 'H3', on: true },
  { name: 'Health', type: 'expense', from: 'H11', on: true },
  { name: 'Education', type: 'expense', from: 'G10', on: true },
  { name: 'Shopping', type: 'expense', from: 'H1', on: true },
  { name: 'Loan interest and fees', type: 'expense', from: 'C1', on: true },
  { name: 'Other spending', type: 'expense', from: 'J7', on: true },
];

export const toAccount = (c: Choice, currency: string): AccountFields => ({ name: c.name, type: c.type, currency, from: c.from, locked: c.locked ?? false, hidden: false, note: '' });
