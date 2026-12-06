import { describe, expect, it } from 'vitest';
import { readSpoken } from '../src/core/voice';

const lists = {
  out: [{ id: 'food', name: 'Eating out' }, { id: 'groc', name: 'Groceries' }, { id: 'tea', name: 'Tea and snacks' }, { id: 'rent', name: 'Rent' }],
  in: [{ id: 'sal', name: 'Salary' }, { id: 'int', name: 'Interest' }],
  money: [{ id: 'cash', name: 'Cash' }, { id: 'hdfc', name: 'HDFC Bank' }, { id: 'card', name: 'ICICI credit card' }],
};
describe('voice entry', () => {
  it('200 on tea, cash', () => expect(readSpoken('200 on tea cash', lists)).toEqual({ dir: 'out', amount: 20000, category: 'tea', account: 'cash', payee: '' }));
  it('spent 450 on groceries from HDFC at Sharma store', () => expect(readSpoken('spent 450 on groceries from HDFC bank at Sharma store', lists)).toMatchObject({ dir: 'out', amount: 45000, category: 'groc', account: 'hdfc', payee: 'Sharma Store' }));
  it('got salary 52,000 in HDFC', () => expect(readSpoken('got salary 52,000 in HDFC bank', lists)).toMatchObject({ dir: 'in', amount: 5200000, category: 'sal', account: 'hdfc' }));
  it('lakh and words', () => {
    expect(readSpoken('1.5 lakh rent', lists)).toMatchObject({ amount: 15000000, category: 'rent' });
    expect(readSpoken('five hundred eating out', lists)).toMatchObject({ amount: 50000, category: 'food' });
  });
  it('nothing said that fits', () => expect(readSpoken('hello', lists)).toEqual({ dir: 'out', amount: 0, category: '', account: '', payee: '' }));
});
