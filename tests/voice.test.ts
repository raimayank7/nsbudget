import { describe, expect, it } from 'vitest';
import { readSpoken } from '../src/core/voice';

const lists = {
  out: [{ id: 'food', name: 'Eating out' }, { id: 'groc', name: 'Groceries' }, { id: 'tea', name: 'Tea and snacks' }, { id: 'rent', name: 'Rent' }],
  in: [{ id: 'sal', name: 'Salary' }, { id: 'int', name: 'Interest' }],
  money: [{ id: 'cash', name: 'Cash' }, { id: 'hdfc', name: 'HDFC Bank' }, { id: 'card', name: 'ICICI credit card' }],
};
describe('voice entry', () => {
  it('200 on tea, cash', () => expect(readSpoken('200 on tea cash', lists)).toEqual({ dir: 'out', amount: 20000, category: 'tea', account: 'cash', payee: '', to: '' }));
  it('spent 450 on groceries from HDFC at Sharma store', () => expect(readSpoken('spent 450 on groceries from HDFC bank at Sharma store', lists)).toMatchObject({ dir: 'out', amount: 45000, category: 'groc', account: 'hdfc', payee: 'Sharma Store' }));
  it('got salary 52,000 in HDFC', () => expect(readSpoken('got salary 52,000 in HDFC bank', lists)).toMatchObject({ dir: 'in', amount: 5200000, category: 'sal', account: 'hdfc' }));
  it('lakh and words', () => {
    expect(readSpoken('1.5 lakh rent', lists)).toMatchObject({ amount: 15000000, category: 'rent' });
    expect(readSpoken('five hundred eating out', lists)).toMatchObject({ amount: 50000, category: 'food' });
  });
  it('nothing said that fits', () => expect(readSpoken('hello', lists)).toEqual({ dir: 'out', amount: 0, category: '', account: '', payee: '', to: '' }));
});

import { readQuestion } from '../src/core/ask';
describe('Gullu: transfers and questions', () => {
  const L = { out: [{ id: 'food', name: 'Food' }, { id: 'rent', name: 'Rent' }], in: [{ id: 'sal', name: 'Salary' }], money: [{ id: 'cash', name: 'Cash' }, { id: 'hdfc', name: 'HDFC Bank' }, { id: 'sav', name: 'Savings' }, { id: 'card', name: 'HDFC card' }], bills: ['Rent', 'Electricity bill'] };
  it('reads a transfer between own accounts', () => {
    expect(readSpoken('moved 5000 from HDFC Bank to savings', L)).toMatchObject({ dir: 'move', amount: 500_000, account: 'hdfc', to: 'sav' });
    expect(readSpoken('transfer 2000 to savings', L)).toMatchObject({ dir: 'move', amount: 200_000, account: '', to: 'sav' });
    expect(readSpoken('200 on food cash', L).dir).toBe('out');
  });
  it('reads questions', () => {
    expect(readQuestion('How much did I spend on food this month?', L, '2026-12-06')).toEqual({ kind: 'spent', account: 'food', period: { from: '2026-12-01', to: '2026-12-06', words: 'this month' } });
    expect(readQuestion('how much did I earn last month', L, '2026-12-06')).toMatchObject({ kind: 'earned', period: { from: '2026-11-01', to: '2026-11-30' } });
    expect(readQuestion('What do I owe on my HDFC card?', L, '2026-12-06')).toEqual({ kind: 'balance', account: 'card' });
    expect(readQuestion('When is the electricity bill due?', L, '2026-12-06')).toEqual({ kind: 'due', name: 'Electricity bill' });
    expect(readQuestion('spent 200 on food', L, '2026-12-06')).toBeNull();
  });
});
