import { describe, expect, it } from 'vitest';
import { threadOf } from '../src/core/extras';
import { GROUP_LIST, groupName, LISTS, READY, searchReady, SECTIONS } from '../src/core/lists';
import { ACCOUNT_TYPES, groupOf, isAccountFields, SORT, type Account, type AccountType, type Entry } from '../src/core/model';
import * as r from '../src/core/rules';
import {
  build, buildPay, buildSpecial, emptyForm, emptyPay, emptySpecial, fitsAction, readTags, takeHome, toForm, toPay, toSpecial, TYPES, type Pay, type Special,
} from '../src/ui/entry';
import { calendarFile, fold, gridOf, threadCsv } from '../src/ui/files';
import { groupIcons } from '../src/ui/icons';

const acc = (id: string, type: AccountType): Account => ({ id, name: id, type, currency: 'INR', from: '', locked: false, hidden: false, note: '', rev: '0'.repeat(16), state: 'live', trashedAt: null });
const all = new Map([acc(SORT, 'sort'), acc('bank', 'bank'), acc('aman', 'lent'), acc('order', 'advance'), acc('epf', 'savings'), acc('wait', 'waiting'), acc('loan', 'loan'), acc('pay', 'income'), acc('gain', 'income'),
  acc('tax', 'expense'), acc('lost', 'expense'), acc('boss', 'benefit')].map((a) => [a.id, a]));
const R = 100;
const w = { date: '2026-12-01', payee: 'Employer', note: 'Note', tags: ['Home', 'Trip'], who: 'Asha', due: 'abc:2026-12-01' };
/* Line order does not matter, so it is sorted before comparing. */
const sorted = (e: { lines: { account: string }[] }) => ({ ...e, lines: [...e.lines].sort((a, b) => (a.account < b.account ? -1 : 1)) });

describe('forms for lending, advances and employer payments', () => {
  it('open and save without changing anything', () => {
    for (const e of [r.lentBack(w, 'bank', 'aman', 400, { account: 'gain', amount: 20 }), r.lentBack(w, 'bank', 'aman', 400), r.writeOff(w, 'aman', 'lost', 9), r.advanceEarned(w, 'order', 'pay', 7), r.employerBenefit(w, 'epf', 'boss', 5)]) {
      const f = toSpecial(e, all, 'INR')!;
      expect(f, e.kind).not.toBeNull();
      expect(sorted(buildSpecial(f, all, 'INR')), e.kind).toEqual(sorted(e));
      expect(fitsAction(f.action, 'account')(all.get(f.account)!) && fitsAction(f.action, 'other')(all.get(f.other)!)).toBe(true);
    }
    for (const e of [r.move(w, 'bank', 'epf', 5), r.earn(w, 'bank', 'pay', 5), r.moveBetween(w, all.get('bank')!, all.get('aman')!, 5)]) expect(toSpecial(e, all, 'INR')).toBeNull();
  });
  it('say what is missing', () => {
    const f = (p: Partial<Special>) => () => buildSpecial({ ...emptySpecial('back', 'aman'), amount: '5', other: 'bank', ...p }, all, 'INR');
    expect(f({})).not.toThrow();
    expect(f({ amount: '' })).toThrow('above 0');
    expect(f({ other: '' })).toThrow('Received in');
    expect(f({ cost: 'x' })).toThrow('interest');
    expect(f({ cost: '5' })).toThrow('Income category');
    expect(f({ date: '' })).toThrow('date');
  });
  it('keep tags, who paid and the bill in every form', () => {
    const e = r.spend(w, 'bank', [{ account: 'tax', amount: 5 }]);
    expect(build(toForm(e, all, 'INR')!, all, 'INR')).toEqual(e);
    expect(readTags(' Home, trip ,home,, Trip')).toEqual(['Home', 'trip']);
    expect(() => readTags('x'.repeat(31))).toThrow('30 characters');
    expect(() => readTags(Array.from({ length: 11 }, (_, i) => 't' + i).join())).toThrow('up to 10');
    expect(() => build({ ...emptyForm('bank'), amount: '5', parts: [{ account: 'tax', amount: '' }], tags: 'x'.repeat(31) }, all, 'INR')).toThrow();
  });
});

describe('the salary form', () => {
  const base: Pay = { ...emptyPay('bank', 'pay'), date: '2026-12-01', total: '30,000', cuts: [{ account: 'wait', amount: '2400' }] };
  it('matches the PF example: 27,600 to the bank and 2,400 to EPF', () => {
    expect(r.percentOf(20_000 * R, 1200, 100)).toBe(2400 * R);
    expect(takeHome(base, 'INR')).toBe(27_600 * R);
    const e = buildPay(base, all, 'INR');
    expect(Object.fromEntries(e.lines.map((l) => [l.account, l.value / R]))).toEqual({ bank: 27_600, wait: 2400, pay: -30_000 });
  });
  it('opens and saves without changing anything, even if nothing reached the bank', () => {
    for (const cuts of [base.cuts, [], [{ account: 'epf', amount: '1800' }, { account: 'tax', amount: '200.50' }, { account: 'order', amount: '5000' }], [{ account: 'epf', amount: '30000' }]]) {
      const e = buildPay({ ...base, cuts, tags: 'Pay', who: 'Asha', due: 'abc:2026-12-01' }, all, 'INR');
      expect(sorted(buildPay(toPay(e, all, 'INR')!, all, 'INR'))).toEqual(sorted(e));
    }
  });
  it('refuses deductions that do not fit', () => {
    const f = (p: Partial<Pay>) => () => buildPay({ ...base, ...p }, all, 'INR');
    expect(f({ total: '' })).toThrow('total salary');
    expect(f({ income: '' })).toThrow('income category');
    expect(f({ account: '' })).toThrow('received');
    expect(f({ cuts: [{ account: '', amount: '5' }] })).toThrow('deduction 1');
    expect(f({ cuts: [{ account: 'epf', amount: '' }] })).toThrow('deduction 1');
    expect(f({ cuts: [{ account: 'epf', amount: '30001' }] })).toThrow('more than the total');
    expect(takeHome({ ...base, total: 'x' }, 'INR')).toBeNull();
  });
});

describe('the ready-made lists', () => {
  it('have all 1,259 general choices in 119 groups, each with a suitable type and an icon', () => {
    expect([READY.length, GROUP_LIST.length, Object.keys(LISTS).length, Object.keys(SECTIONS).length]).toEqual([1259, 119, 6, 10]);
    expect(new Set(READY.map((x) => x.id)).size).toBe(1259);
    const fits: Record<string, string[]> = { E: ['expense'], I: ['income'], S: ['own'], V: ['own'], O: ['own'], D: ['own', 'owe'] };
    for (const x of READY) {
      expect(Object.hasOwn(ACCOUNT_TYPES, x.type) && fits[x.list]!.includes(groupOf(x.type)), x.id).toBe(true);
      expect(isAccountFields({ name: x.name, type: x.type, currency: 'INR', from: x.group, locked: x.locked, hidden: false, note: '' }), x.id).toBe(true);
      expect(x.locked && groupOf(x.type) !== 'own', x.id).toBe(false);
      expect(x.note === undefined || x.groupName === '', x.id).toBe(false);
      expect(x.list === 'D' && ['bank', 'cash', 'wallet', 'savings', 'investment', 'thing'].includes(x.type), x.id).toBe(false);
    }
    expect(GROUP_LIST.filter((g) => !groupIcons[g.id]).map((g) => g.id)).toEqual([]);
    expect(Object.keys(groupIcons).length).toBe(119);
    expect([groupName('A1') !== '', groupName('Z9')]).toEqual([true, '']);
    for (const t of ['expense', 'income', 'bank', 'loan'] as const) expect(TYPES.some((x) => x.type === t)).toBe(true);
  });
  it('protect against common mistakes', () => {
    const find = (name: string, list: string) => READY.find((x) => x.name === name && x.list === list)!;
    expect([find('EPF', 'V').locked, find('EPF', 'V').type]).toEqual([true, 'savings']);
    expect(find('Employee pension (EPS)', 'V')).toMatchObject({ type: 'thing', locked: true });
    expect(find('Employee pension (EPS)', 'V').note).toContain('EPS');
    expect(find('Reward points', 'S').type).toBe('thing');
    expect(find('House rent deposit', 'O').type).toBe('waiting');
    expect(find('Lent to a friend', 'D').type).toBe('lent');
    expect(find('Salary advance', 'D').type).toBe('advance');
    expect(find('Electricity refund', 'I').note).toContain('refund');
    expect(find('Gold sale', 'I').note).toContain('transfer');
    expect([find('Public Provident Fund', 'S').locked, find('NPS Tier I', 'V').locked, find('NPS Tier II', 'V').locked]).toEqual([true, true, false]);
  });
  it('can be searched with common words', () => {
    const first = (t: string, l: Parameters<typeof searchReady>[1] = ''): string => searchReady(t, l)[0]?.name ?? '';
    expect(first('groceries')).toBe('Groceries');
    expect(first('FD')).toContain('ixed deposit');
    expect(first('ppf', 'S')).toBe('Public Provident Fund');
    expect(first('home loan', 'D')).toBe('Home loan');
    expect(searchReady('savings account', 'S').slice(0, 3).every((x) => x.name.toLowerCase().includes('savings account'))).toBe(true);
    expect(searchReady('kirana', 'E').some((x) => x.name === 'Groceries')).toBe(true);
    expect(searchReady('', 'E').length).toBe(671);
    expect(searchReady('zzzz', '')).toEqual([]);
    expect(searchReady('toString', '')).toEqual([]);
  });
});

describe('the calendar and files', () => {
  it('start each week on Monday and show every day once', () => {
    for (let y = 1900; y < 2200; y += 7) {
      for (let m = 1; m <= 12; m++) {
        const month = `${y}-${String(m).padStart(2, '0')}`;
        const g = gridOf(month);
        const days = g.filter(Boolean) as string[];
        expect(g.length % 7).toBe(0);
        expect(days.length).toBe(new Date(Date.UTC(y, m, 0)).getUTCDate());
        expect([days[0], new Set(days).size]).toEqual([month + '-01', days.length]);
        g.forEach((d, i) => d && expect((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7).toBe(i % 7));
      }
    }
    expect(gridOf('2026-12').indexOf('2026-12-01')).toBe(1);
  });
  it('make a safe calendar file without amounts', () => {
    const name = 'Rent, flat; "A"\\B\nnew line ' + 'किराया '.repeat(20);
    const t = calendarFile([{ id: 'b1', name, dates: ['2027-02-28', '2027-12-31'] }], new Date('2026-12-01T05:06:07Z'));
    const lines = t.split('\r\n');
    expect(lines.every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    const joined = t.replace(/\r\n /g, '');
    expect(joined).toContain('SUMMARY:Rent\\, flat\\; "A"\\\\B\\nnew line किराया');
    expect(joined).toContain('DTSTART;VALUE=DATE:20271231\r\nDTEND;VALUE=DATE:20280101');
    expect(joined).toContain('DTSTAMP:20261201T050607Z');
    expect(joined.match(/BEGIN:VEVENT/g)!.length).toBe(2);
    expect(new Set(joined.match(/UID:.*/g)).size).toBe(2);
    expect(t.startsWith('BEGIN:VCALENDAR\r\n') && t.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(fold('x'.repeat(200)).replace(/\r\n /g, '')).toBe('x'.repeat(200));
  });
  it('make a spreadsheet file that cannot run formulas', () => {
    const entry = (id: string, e: ReturnType<typeof r.spend>): Entry => ({ ...e, id, rev: '', state: 'live', trashedAt: null, accounts: e.lines.map((l) => l.account).sort() });
    const t = threadOf(all.get('loan')!, [entry('a', r.openingBalance('2026-11-01', 'loan', -1000 * R)), entry('b', { ...r.payLoan({ date: '2026-12-01', note: '=HYPERLINK("x"), "y"' }, 'bank', 'loan', 100 * R, { principal: 85 * R, costs: [{ account: 'tax', amount: 15 * R }] }) })], [], (id) => all.get(id));
    const text = threadCsv(t, 'INR', (x) => (x.entry!.kind === 'opening' ? '+Opening' : 'Loan, payment'));
    expect(text.charCodeAt(0)).toBe(0xfeff);
    expect(text.slice(1).split('\r\n')).toEqual([
      'Date,Details,Added,Paid,Off the balance,Interest and fees,Balance left,Note',
      '2026-11-01,"\'+Opening",1000.00,0.00,0.00,0.00,1000.00,',
      '2026-12-01,"Loan, payment",0.00,100.00,85.00,15.00,915.00,"\'=HYPERLINK(""x""), ""y"""', '',
      'Made with NSBudget,Designed & Developed by: Nivesh Sahayak,https://www.niveshsahayak.in/', '',
    ]);
  });
});
