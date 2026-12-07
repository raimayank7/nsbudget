import { describe, expect, it } from 'vitest';
import { langOf, toEnglish } from '../src/core/hinglish';
import { readSpoken } from '../src/core/voice';
import { readQuestion } from '../src/core/ask';

/* the usual starter names, plus one Hindi-named category the person made */
const L = {
  out: [{ id: 'groc', name: 'Groceries' }, { id: 'rent', name: 'Rent' }, { id: 'elec', name: 'Electricity' }, { id: 'mob', name: 'Mobile and internet' }, { id: 'trav', name: 'Travel' },
    { id: 'eat', name: 'Eating out' }, { id: 'health', name: 'Health' }, { id: 'edu', name: 'Education' }, { id: 'shop', name: 'Shopping' }, { id: 'kiry', name: 'किराया घर' }],
  in: [{ id: 'sal', name: 'Salary' }, { id: 'int', name: 'Interest received' }],
  money: [{ id: 'cash', name: 'Cash' }, { id: 'hdfc', name: 'HDFC Bank' }, { id: 'sav', name: 'Savings' }],
  bills: ['Rent', 'Electricity bill'],
};

describe('Hindi and Hinglish: what language', () => {
  it('tells them apart', () => {
    expect(langOf('200 on tea, cash')).toBe('en');
    expect(langOf('chai pe 50 kharch kiye')).toBe('hinglish');
    expect(langOf('चाय पर 50 खर्च किए')).toBe('hi');
    expect(langOf('spent 450 on groceries from HDFC bank')).toBe('en');
  });
  it('numbers said in words', () => {
    expect(toEnglish('paanch sau ka petrol')).toContain('500');
    expect(toEnglish('dedh hazaar rupaye')).toContain('1500');
    expect(toEnglish('दो लाख')).toBe('200000');
    expect(toEnglish('saadhe teen sau')).toBe('350');
    expect(toEnglish('२५० रुपये')).toBe('250');
    expect(toEnglish('2 hazaar')).toBe('2000');
  });
});

describe('Hinglish entries', () => {
  it('chai pe 50 kharch kiye cash se', () => expect(readSpoken('chai pe 50 kharch kiye cash se', L)).toMatchObject({ dir: 'out', amount: 5000, category: 'eat', account: 'cash' }));
  it('sabzi 120', () => expect(readSpoken('sabzi 120 li', L)).toMatchObject({ dir: 'out', amount: 12000, category: 'groc' }));
  it('salary aayi 52000 HDFC mein', () => expect(readSpoken('salary aayi 52000 HDFC mein', L)).toMatchObject({ dir: 'in', amount: 5200000, category: 'sal', account: 'hdfc' }));
  it('kal petrol 500', () => expect(readSpoken('kal petrol 500', L)).toMatchObject({ dir: 'out', amount: 50000, category: 'trav', back: 1 }));
  it('bijli ka bill dedh hazaar bhara', () => expect(readSpoken('bijli ka bill dedh hazaar bhara', L)).toMatchObject({ dir: 'out', amount: 150000, category: 'elec' }));
  it('recharge 299', () => expect(readSpoken('299 ka recharge kiya', L)).toMatchObject({ amount: 29900, category: 'mob' }));
  it('HDFC se savings mein 5000 daale', () => expect(readSpoken('HDFC se savings mein 5000 daale', L)).toMatchObject({ dir: 'move', amount: 500000, account: 'hdfc', to: 'sav' }));
  it('Ramesh ko 500 diye', () => expect(readSpoken('Ramesh ko 500 diye', L)).toMatchObject({ dir: 'out', amount: 50000, payee: 'Ramesh' }));
  it('byaj mila 340', () => expect(readSpoken('byaj mila 340', L)).toMatchObject({ dir: 'in', amount: 34000, category: 'int' }));
});

describe('Hindi entries', () => {
  it('चाय पर 50 खर्च किए', () => expect(readSpoken('चाय पर 50 खर्च किए', L)).toMatchObject({ dir: 'out', amount: 5000, category: 'eat' }));
  it('सैलरी आई 52000', () => expect(readSpoken('सैलरी आई 52000', L)).toMatchObject({ dir: 'in', amount: 5200000, category: 'sal' }));
  it('दवाई पांच सौ', () => expect(readSpoken('दवाई पांच सौ', L)).toMatchObject({ amount: 50000, category: 'health' }));
  it('a category the person named in Hindi', () => expect(readSpoken('किराया घर 15000 दिया', L)).toMatchObject({ amount: 1500000, category: 'kiry' }));
  it('कल पेट्रोल 300 कैश से', () => expect(readSpoken('कल पेट्रोल 300 कैश से', L)).toMatchObject({ amount: 30000, category: 'trav', account: 'cash', back: 1 }));
  it('English still works as before', () => expect(readSpoken('200 on eating out cash', L)).toEqual({ dir: 'out', amount: 20000, category: 'eat', account: 'cash', payee: '', to: '' }));
});

describe('Hindi and Hinglish questions', () => {
  const T = '2026-12-07';
  it('is mahine khane pe kitna kharch hua', () => expect(readQuestion('is mahine khane pe kitna kharch hua', L, T)).toMatchObject({ kind: 'spent', account: 'eat', period: { words: 'this month' }, lang: 'hinglish' }));
  it('पिछले महीने कितना खर्च हुआ?', () => expect(readQuestion('पिछले महीने कितना खर्च हुआ?', L, T)).toMatchObject({ kind: 'spent', account: '', period: { from: '2026-11-01', to: '2026-11-30' }, lang: 'hi' }));
  it('HDFC mein kitna bacha', () => expect(readQuestion('HDFC mein kitna bacha', L, T)).toMatchObject({ kind: 'balance', account: 'hdfc' }));
  it('rent kab hai', () => expect(readQuestion('rent kab hai', L, T)).toMatchObject({ kind: 'due', name: 'Rent' }));
  it('salary kitni aayi', () => expect(readQuestion('salary kitni aayi', L, T)).toMatchObject({ kind: 'earned', account: 'sal' }));
  it('an entry is not a question', () => expect(readQuestion('chai pe 50 kharch kiye', L, T)).toBeNull());
  it('English questions unchanged', () => expect(readQuestion('How much did I spend on groceries this month?', L, T)).toEqual({ kind: 'spent', account: 'groc', period: { from: '2026-12-01', to: '2026-12-07', words: 'this month' } }));
});

describe('everyday words find the usual category', () => {
  it('English', () => {
    expect(readSpoken('spent 500 on petrol', L)).toMatchObject({ amount: 50000, category: 'trav' });
    expect(readSpoken('lunch 250 cash', L)).toMatchObject({ amount: 25000, category: 'eat', account: 'cash' });
    expect(readSpoken('medicine 340', L)).toMatchObject({ category: 'health' });
    expect(readSpoken('uber 180', L)).toMatchObject({ category: 'trav' });
  });
  it('a category the person named wins over the everyday word', () => {
    const own = { ...L, out: [...L.out, { id: 'fuel', name: 'Petrol' }] };
    expect(readSpoken('spent 500 on petrol', own)).toMatchObject({ category: 'fuel' });
  });
});

describe('can I afford it, and where did the money go', () => {
  const T = '2026-12-07';
  it('English', () => {
    expect(readQuestion('Can I afford 3000 shoes?', L, T)).toEqual({ kind: 'afford', amount: 300000 });
    expect(readQuestion('can i buy a phone for 15,000', L, T)).toEqual({ kind: 'afford', amount: 1500000 });
    expect(readQuestion('Where did my money go this month?', L, T)).toMatchObject({ kind: 'top', period: { words: 'this month' } });
    expect(readQuestion('What did I spend most on last month?', L, T)).toMatchObject({ kind: 'top', period: { words: 'last month' } });
  });
  it('Hinglish and Hindi', () => {
    expect(readQuestion('kya main 3000 ke joote le sakta hoon', L, T)).toMatchObject({ kind: 'afford', amount: 300000, lang: 'hinglish' });
    expect(readQuestion('paanch hazaar kharch kar sakta hu?', L, T)).toMatchObject({ kind: 'afford', amount: 500000 });
    expect(readQuestion('is mahine paisa kahan gaya', L, T)).toMatchObject({ kind: 'top', period: { words: 'this month' }, lang: 'hinglish' });
    expect(readQuestion('सबसे ज़्यादा खर्च कहाँ हुआ?', L, T)).toMatchObject({ kind: 'top', lang: 'hi' });
  });
  it('a spend with "can" is still an entry when it is not a question', () => expect(readQuestion('spent 200 on tea', L, T)).toBeNull());
});
