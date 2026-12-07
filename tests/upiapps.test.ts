/* PhonePe, Google Pay and Paytm statements (work list B2, 7 Dec 2026). Made-up lines in the layouts the apps use; no real statement. */
import { describe, expect, it } from 'vitest';
import { SORT, type Account, type AccountType } from '../src/core/model';
import { plan } from '../src/import/plan';
import { accounts, dayOf, fromPdf, fromRows, linesOf } from '../src/import/upiapps';

/* ---- Excel downloads ---- */
const PAYTM_XLSX: unknown[][] = [
  ['Date', 'Time', 'Transaction Details', 'Other Transaction Details (UPI ID or A/c No)', 'Your Account', 'Amount', 'UPI Ref No.', 'Order ID', 'Remarks', 'Tags', 'Comment'],
  ['21/11/2026', '18:02:11', 'Paid to Sharma General Store', 'sharmastore@ptys', 'HDFC Bank - 42', '-240.50', '612345678901', null, 'Payment', '#🛒 Groceries', null],
  ['20/11/2026', '09:15:40', 'Received from Asha Verma', 'asha@okaxis', 'HDFC Bank - 42', '+1,500.00', '612345678902', null, null, '#💸 Money Received', null],
  ['18/11/2026', '20:44:03', 'Bill Payment of Airtel Postpaid', 'airtel@paytm', 'HDFC Bank - 42', '-599.00', '012345678903', '22000000001', null, '#🧾 Bill Payments', 'November bill'],
];
const PHONEPE_XLSX: unknown[][] = [
  ['Transaction Statement for 9800000000'],
  ['Duration', '01 Nov, 2026 - 30 Nov, 2026'],
  [],
  ['Date', 'Time', 'Transaction Details', 'Transaction ID', 'UTR', 'Transaction Type', 'Credit/debit instrument', 'Amount'],
  ['Nov 28, 2026', '19:30:00', 'Paid to Gupta Dairy', 'T2611281930000000000001', 412345678901, 'DEBIT', 'Paid by XXXXXXXX1234', 64],
  ['Nov 27, 2026', '10:05:00', 'Received from Rohit Kumar', 'T2611271005000000000002', 412345678902, 'CREDIT', 'Credited to XXXXXXXX1234', 2000],
  ['Nov 25, 2026', '08:00:00', 'Mobile recharged 9800000000', 'T2611250800000000000003', 412345678903, 'DEBIT', 'Paid by XXXXXXXX9876', 349],
  ['Sept 3, 2026', '08:00:00', 'Paid to Sun Medicos', 'T2609030800000000000004', 12345678904, 'DEBIT', 'Paid by XXXXXXXX1234', 210],
];

/* ---- PDFs: lines of words with their left edge, top line first, as Statement.pdfLines gives them ---- */
type It = { x: number; x2: number; s: string };
const L = (...parts: [number, string][]): { y: number; items: It[] } => ({ y: 0, items: parts.map(([x, s]) => ({ x, x2: x + s.length * 5, s })) });
const PAYTM_PDF = [[
  L([69, "Paytm Statement for 7 Nov'26 - 6 Dec'26"]),
  L([22, 'Date &'], [90, 'Transaction Details'], [288, 'Notes & Tags'], [395, 'Your Account'], [491, 'Amount']),
  L([22, 'Time']),
  L([22, '21 Nov'], [491, '- Rs.240.50']),
  L([91, 'Paid to Sharma General Store'], [288, 'Note: Payment'], [413, 'HDFC Bank -']),
  L([22, '6:02 PM']),
  L([91, 'UPI ID: sharmastore@ptys'], [302, 'Tag:'], [413, '42']),
  L([91, 'UPI Ref No: 612345678901'], [294, '# 🛒 Groceries']),
  L([22, '03 Dec'], [491, '+ Rs.1,500']),
  L([91, 'Received from Asha Verma'], [413, 'HDFC Bank -']),
  L([22, '9:15 AM'], [413, '42']),
  L([91, 'UPI ID: asha@okaxis'], [302, 'Tag:']),
  L([91, 'UPI Ref No: 612345678902'], [294, '# 💸 Money Received']),
  L([9, 'Page 1 of 1']),
]];
const GPAY_PDF = [[
  L([24, 'Transaction statement period'], [332, 'Sent'], [489, 'Received']),
  L([24, '01 November 2026 - 30 November 2026'], [317, '₹300.00'], [505, '₹0']),
  L([24, 'Date & time'], [134, 'Transaction details'], [535, 'Amount']),
  L([24, '01 Nov, 2026'], [134, 'Paid to Hotel Saravana'], [554, '₹180']),
  L([24, '01:20 PM'], [134, 'UPI Transaction ID: 612300000001']),
  L([151, 'Paid by State Bank of India 5678']),
  L([24, '14 Nov, 2026'], [134, 'Paid to Raj Auto'], [554, '₹120']),
  L([24, '08:05 AM'], [134, 'UPI Transaction ID: 612300000002']),
  L([151, 'Paid by UPI Circle']),
  L([24, 'Note: This statement reflects the payments made through Google Pay. Self transfers are not shown.']),
  L([536, 'Page 1 of 1']),
]];
const PHONEPE_PDF = [[
  L([100, 'Transaction Statement for 9800000000']),
  L([100, '01 Nov, 2026 - 30 Nov, 2026']),
  L([40, 'Date'], [124, 'Transaction Details'], [422, 'Type'], [506, 'Amount']),
  L([40, 'Nov 28, 2026'], [125, 'Paid to Gupta Dairy'], [424, 'DEBIT'], [509, '₹64']),
  L([40, '07:30 pm'], [125, 'Transaction ID T2611281930000000000001']),
  L([125, 'UTR No. 412345678901']),
  L([125, 'Paid by']),
  L([185, 'XXXXXXXX1234']),
  L([40, 'Nov 27, 2026'], [125, 'Received from Rohit Kumar'], [423, 'CREDIT'], [509, '₹2,000']),
  L([40, '10:05 am'], [125, 'Transaction ID T2611271005000000000002']),
  L([125, 'UTR No. 412345678902']),
  L([125, 'Credited to'], [202, 'XXXXXXXX1234']),
  L([266, 'Page 1 of 2']),
], [
  L([40, 'Date'], [124, 'Transaction Details'], [422, 'Type'], [506, 'Amount']),
  L([40, 'Sept 3, 2026'], [125, 'Paid to Sun Medicos'], [424, 'DEBIT'], [509, '₹210']),
  L([40, '08:00 am'], [125, 'Transaction ID T2609030800000000000004']),
  L([125, 'UTR No. 012345678904']),
  L([125, 'Paid by'], [185, 'XXXXXXXX1234']),
  L([266, 'Page 2 of 2']),
]];

describe('UPI app statements', () => {
  it('reads dates the apps write', () => {
    expect(dayOf('21/11/2026')).toBe('2026-11-21');
    expect(dayOf('Nov 28, 2026')).toBe('2026-11-28');
    expect(dayOf('Sept 3, 2026')).toBe('2026-09-03');
    expect(dayOf('01 Nov, 2026')).toBe('2026-11-01');
    expect(dayOf('21 Nov')).toBe('');
  });

  it('reads a Paytm Excel download', () => {
    const s = fromRows(PAYTM_XLSX)!;
    expect(s.app).toBe('paytm');
    expect(s.lines.map((l) => [l.date, l.dir, l.amount, l.name])).toEqual([
      ['2026-11-21', 'out', 240.5, 'Sharma General Store'], ['2026-11-20', 'in', 1500, 'Asha Verma'], ['2026-11-18', 'out', 599, 'Airtel Postpaid']]);
    expect(s.lines[0]).toMatchObject({ upi: 'sharmastore@ptys', via: 'HDFC Bank - 42', note: 'Groceries', ref: '612345678901' });
    expect(s.lines[2]!.ref).toBe('12345678903');   /* leading zeros dropped, as an Excel number would */
  });

  it('reads a PhonePe Excel download, and knows the type column', () => {
    const s = fromRows(PHONEPE_XLSX)!;
    expect(s.app).toBe('phonepe');
    expect(s.lines.map((l) => [l.date, l.dir, l.amount, l.via])).toEqual([
      ['2026-11-28', 'out', 64, 'XXXXXXXX1234'], ['2026-11-27', 'in', 2000, 'XXXXXXXX1234'], ['2026-11-25', 'out', 349, 'XXXXXXXX9876'], ['2026-09-03', 'out', 210, 'XXXXXXXX1234']]);
    expect(s.lines[2]!.name).toBe('Mobile recharge 9800000000');
  });

  it('a bank statement is not taken for an app statement', () => {
    expect(fromRows([['Date', 'Narration', 'Withdrawal Amt.', 'Deposit Amt.', 'Closing Balance'], ['01/11/26', 'UPI-SWIGGY', '450.00', '', '100.00']])).toBeNull();
    expect(fromPdf([[L([22, 'Date'], [90, 'Narration'], [400, 'Withdrawal'], [480, 'Balance']), L([22, '01/11/26'], [90, 'UPI-SWIGGY'], [400, '450.00'], [480, '100.00'])]])).toBeNull();
  });

  it('reads a Paytm PDF: the year comes from the period, the account from its column', () => {
    const s = fromPdf(PAYTM_PDF, '2027-03-01')!;
    expect(s.app).toBe('paytm');
    expect(s.lines.map((l) => [l.date, l.dir, l.amount, l.name, l.via, l.ref, l.upi, l.note])).toEqual([
      ['2026-11-21', 'out', 240.5, 'Sharma General Store', 'HDFC Bank - 42', '612345678901', 'sharmastore@ptys', 'Groceries'],
      ['2026-12-03', 'in', 1500, 'Asha Verma', 'HDFC Bank - 42', '612345678902', 'asha@okaxis', 'Money Received']]);
  });

  it('reads a Google Pay PDF, with the bank or UPI Circle that paid', () => {
    const s = fromPdf(GPAY_PDF)!;
    expect(s.app).toBe('gpay');
    expect(s.lines.map((l) => [l.date, l.dir, l.amount, l.name, l.via, l.ref])).toEqual([
      ['2026-11-01', 'out', 180, 'Hotel Saravana', 'State Bank of India 5678', '612300000001'],
      ['2026-11-14', 'out', 120, 'Raj Auto', 'UPI Circle', '612300000002']]);
    expect(accounts(s)).toHaveLength(2);
  });

  it('reads a PhonePe PDF over two pages, the same as its Excel download', () => {
    const p = fromPdf(PHONEPE_PDF)!;
    expect(p.app).toBe('phonepe');
    const x = fromRows(PHONEPE_XLSX)!;
    const key = (l: { date: string; dir: string; amount: number; ref: string; via: string; name: string }) => [l.date, l.dir, l.amount, l.ref, l.via, l.name].join('|');
    expect(p.lines.map(key)).toEqual(x.lines.filter((l) => l.via === 'XXXXXXXX1234').map(key));
  });

  it('turns into the lines the import checks, with the name the app gave', () => {
    const s = fromRows(PAYTM_XLSX)!;
    const r = { lines: linesOf(s) };
    expect(r.lines[2]!.desc).toBe('UPI/Sharma General Store/sharmastore@ptys/Groceries');
    expect(r.lines.map((l) => [l.date, l.dr, l.cr])).toEqual([['2026-11-18', 599, 0], ['2026-11-20', 0, 1500], ['2026-11-21', 240.5, 0]]);
    const acc = (id: string, type: AccountType, name = id): Account => ({ id, name, type, currency: 'INR', from: '', locked: false, hidden: false, note: '', rev: '0', state: 'live' } as Account);
    const accts = [acc(SORT, 'sort', 'To sort'), acc('hdfc', 'bank', 'HDFC Bank'), acc('groc', 'expense', 'Groceries'), acc('phone', 'expense', 'Mobile and internet')];
    const ps = plan(r.lines, { account: accts[1]!, accounts: accts, known: [], saved: [] });
    expect(ps.map((p) => p.payee)).toEqual(['Airtel', 'Asha Verma', 'Sharma General Store']);
    expect(ps[0]!.other).toBe('phone');
  });

  it('brings in only the payments of one account when asked', () => {
    const s = fromRows(PHONEPE_XLSX)!;
    expect(accounts(s)).toEqual([{ via: 'XXXXXXXX1234', count: 3 }, { via: 'XXXXXXXX9876', count: 1 }]);
    expect(linesOf(s, 'XXXXXXXX9876')).toHaveLength(1);
    expect(linesOf(s)).toHaveLength(4);
  });
});
