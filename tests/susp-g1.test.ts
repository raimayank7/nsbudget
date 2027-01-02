import { afterEach, describe, expect, it } from 'vitest';
import { periodOf, readQuestion } from '../src/core/ask';
import { amountOn, datesOf, dueOf, type Auto } from '../src/core/auto';
import { readBill } from '../src/core/billtext';
import { flowsOf } from '../src/core/cashflow';
import { dayOf } from '../src/core/daytext';
import { planOf } from '../src/core/helperdo';
import { toEnglish } from '../src/core/hinglish';
import { setCurrency } from '../src/core/money';
import { readPayScreen } from '../src/core/payscreen';
import { readSearch } from '../src/core/query';
import { readMessage } from '../src/core/sms';
import { yearSummary } from '../src/core/taxyear';
import { upiLink } from '../src/core/upi';
import { readSpoken } from '../src/core/voice';

const L = { out: [{ id: 'eat', name: 'Eating out' }, { id: 'tea', name: 'Tea and snacks' }], in: [{ id: 'sal', name: 'Salary' }], money: [{ id: 'hdfc', name: 'HDFC Bank' }, { id: 'sav', name: 'Bachat' }], bills: [] };
const item = (data: Partial<Auto>) => ({ id: 'a1', kind: 'auto', state: 'live', rev: 'r', data: { name: 'x', account: 'acc', on: true, ...data } }) as never;
const acc = (id: string, name: string, type: string) => ({ id, name, type, state: 'live' }) as never;

describe('money read from words, messages and screens', () => {
  afterEach(() => setCurrency('INR'));
  it('a budget in another currency sends no amount as rupees', () => {
    setCurrency('JPY');
    expect(upiLink({ upi: 'a@b', name: 'A', amount: 500 })).not.toContain('am=');
  });
  it('bank messages', () => {
    expect(readMessage('Received Rs.500.00 from Ravi on 05Dec26')).toMatchObject({ dir: 'in', amount: 50000, payee: 'Ravi', date: '2026-12-05' });
    expect(readMessage('Offers 5000 points. Rs 20 debited').amount).toBe(2000);
    expect(readMessage('Refund of Rs 100 to your Debit Card').dir).toBe('in');
  });
  it('payment screens and bills', () => {
    expect(readPayScreen('Paid to Sharma Store\n₹250\nFrom HDFC Bank XXXX1234')).toMatchObject({ dir: 'out', amount: 25000 });
    expect(readPayScreen('Money received\n₹700\nTo Love Rai\nFrom Ravi')).toMatchObject({ dir: 'in', amount: 70000, payee: 'Ravi' });
    expect(readBill('Total 450\nAmount Paid 500').amount).toBe(45000);
    expect(dayOf(46000.75)).toBe(dayOf(46000));
  });
});

describe('recurring items', () => {
  it('a months-limited SIP keeps all its instalments when its day is before the start day', () => {
    const a = { how: 'move', start: '2026-01-20', day: 5, months: 3 } as Auto;
    expect(datesOf(a, '2026-12-31')).toEqual(['2026-02-05', '2026-03-05', '2026-04-05']);
    expect(dueOf(item({ how: 'move', other: 'bank', amount: 100, start: '2026-01-20', day: 5, months: 3 }), [], '2026-12-31')).toHaveLength(3);
  });
  it('a top-up counts the last day of a short month', () => {
    expect(amountOn({ start: '2026-01-31', amount: 10000, topup: 500, topupHow: 'amount', topupEvery: 1 } as Auto, '2026-02-28')).toBe(10500);
  });
  it('quarters added together earn on each other, as one at a time would', () => {
    const open = { id: 'o', state: 'live', date: '2026-01-01', lines: [{ account: 'acc', value: 10_000_000 }] } as never;
    const due = dueOf(item({ how: 'interest', kind: 'savings', other: 'int', rate: 400, start: '2026-01-01' }), [open], '2026-07-02', true);
    const [q1, q2] = due.map((d) => d.fields!.lines[0]!.value);
    expect(q2!).toBeGreaterThan(Math.round(10_000_000 * 91 * (4 / 36500)) + Math.round(q1! / 200));
  });
  it('overdue bills and salary bills in the money ahead', () => {
    const bill = (kind: string, date: string) => ({ date, amount: 1000, paid: 0, status: 'open', repeat: { data: { name: kind, entry: { kind, lines: [] } } } }) as never;
    expect(flowsOf([bill('expense', '2026-11-20'), bill('salary', '2026-12-05')], [], '2026-12-01', '2026-12-31', '2026-12-01').map((f) => [f.date, f.amount]))
      .toEqual([['2026-12-01', -1000], ['2026-12-05', 1000]]);
  });
});

describe('reading what is said', () => {
  it('questions', () => {
    expect(() => readQuestion('HDFC में कितना ज़रूरतमंद बचा', L, '2026-12-07')).not.toThrow();
    expect(readQuestion('Can I afford 2 tickets for 500?', L, '2026-12-07')).toEqual({ kind: 'afford', amount: 50000 });
    expect(readQuestion('how much do I have in savings?', L, '2026-12-07')?.kind).toBe('balance');
    expect(readQuestion('how much did I spend on food?', L, '2026-12-07')).toMatchObject({ account: 'eat' });
    expect(periodOf('in March 2025', '2026-12-07').from).toBe('2025-03-01');
  });
  it('entries and accounts', () => {
    expect(readSpoken('paid 200 to Ravi yesterday', L)).toMatchObject({ payee: 'Ravi', back: 1 });
    expect(readSpoken('200 and more', L).category).toBe('');
    expect(readSpoken('HDFC se bachat mein 5000 daale', L)).toMatchObject({ dir: 'move', to: 'sav' });
    expect(toEnglish('ek hazaar paanch sau')).toBe('1500');
    expect(toEnglish('Ramesh ke saath 500')).toBe('ramesh 500');
    expect(toEnglish('constructor')).toBe('constructor');
    expect(planOf('add 500 to paytm wallet', [])).toBeNull();
    expect(planOf('add a wallet called Petty', [])).toMatchObject({ name: 'Petty' });
    expect(planOf('open a wallet account Pocket of 500', [])).toMatchObject({ name: 'Pocket', opening: 50000 });
    expect(planOf('delete the groceries entry', [acc('c', 'Groceries', 'expense')])).toBeNull();
    expect(planOf('delete account Old wallet', [acc('u', 'نقد', 'cash')])).toBeNull();
  });
  it('search and tax', () => {
    expect(readSearch('food > 500', '2026-12-09', [])?.least).toBe(50000);
    expect(readSearch('between 1 and 2 lakh', '2026-12-09', [])).toMatchObject({ least: 100000_00, most: 200000_00 });
    const names = [['p', 'Parents'], ['c', 'City tax refund']].map(([id, name]) => ({ id: id!, name: name!, type: 'income' }));
    const e = { state: 'live', date: '2026-05-01', lines: names.map((n) => ({ account: n.id, value: -100 })) } as never;
    const s = yearSummary([e], names, { from: '2026-04-01', to: '2027-03-31' });
    expect([s.totalIncome, s.refunds, s.income.every((x) => x.kind === 'other')]).toEqual([200, 0, true]);
  });
});

import { describe as describeUnits, expect as expectUnits, it as itUnits } from 'vitest';
import { setCurrency as useCurrency } from '../src/core/money';
import { amountOf as saidAmount } from '../src/core/voice';
import { readMessage as fromMessage } from '../src/core/sms';

describeUnits('amounts read from text use the budget currency\'s decimals', () => {
  itUnits('yen has none, dinar three, rupees two', () => {
    useCurrency('JPY');
    expectUnits(saidAmount('spent 450 on tea')).toBe(450);
    expectUnits(fromMessage('Paid Rs 450 to Tea Shop').amount).toBe(450);
    useCurrency('KWD');
    expectUnits(saidAmount('spent 1.5 on tea')).toBe(1500);
    useCurrency('INR');
    expectUnits(saidAmount('spent 450 on tea')).toBe(45000);
  });
});
