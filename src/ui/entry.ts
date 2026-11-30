/* Turns what was typed in the entry form into an entry and back, and describes entries in plain words. */
import { groupOf, RuleError, SORT, type Account, type AccountType, type Entry, type EntryFields, type Kind } from '../core/model';
import { plainMoney, readMoney, today } from '../core/money';
import { earn, moveBetween, payLoan, refund, spend, unknownIn, unknownOut, type Part, type When } from '../core/rules';

export type Tab = 'spend' | 'income' | 'move' | 'unsure';
export type Form = {
  tab: Tab; date: string; payee: string; note: string;
  /* Used unless spending is split between categories. Then each part has its own amount. */
  amount: string; account: string;
  parts: { account: string; amount: string }[]; refund: boolean;
  income: string; to: string;
  /* A transfer fee, or the interest and fees inside a loan payment. */
  cost: string; costAccount: string; costUnknown: boolean;
  out: boolean;
};

export const emptyForm = (account = ''): Form => ({
  tab: 'spend', date: today(), payee: '', note: '', amount: '', account, parts: [{ account: '', amount: '' }], refund: false,
  income: '', to: '', cost: '', costAccount: '', costUnknown: false, out: false,
});

type Find = Map<string, Account>;

export function build(f: Form, byId: Find, currency: string): EntryFields {
  const money = (text: string, what: string): number => {
    const n = readMoney(text, currency);
    if (n === null) throw new RuleError(`Type the ${what} as a number above 0, such as 1,250.50.`);
    return n;
  };
  const pick = (id: string, what: string): Account => {
    const a = byId.get(id);
    if (!a) throw new RuleError(`Choose ${what}.`);
    return a;
  };
  const w: When = { date: f.date, payee: f.payee, note: f.note };
  if (!f.date) throw new RuleError('Choose a date.');
  if (f.tab === 'spend') {
    const parts = f.parts.map((p) => ({ amount: money(f.parts.length > 1 ? p.amount : f.amount, 'amount'), account: pick(p.account, 'a category').id }));
    const a = pick(f.account, f.refund ? 'where the refund went' : 'how you paid').id;
    return f.refund ? refund(w, a, parts) : spend(w, a, parts);
  }
  const amount = money(f.amount, 'amount');
  if (f.tab === 'income') return earn(w, pick(f.account, 'where the money went').id, pick(f.income, 'what it was for').id, amount);
  if (f.tab === 'unsure') {
    const a = pick(f.account, 'the account').id;
    return f.out ? unknownOut(w, a, amount) : unknownIn(w, a, amount);
  }
  const from = pick(f.account, 'where the money came from');
  const to = pick(f.to, 'where the money went');
  const loan = to.type === 'loan';
  if (loan && f.costUnknown) return payLoan(w, from.id, to.id, amount, null);
  if (loan && !f.cost.trim()) throw new RuleError('Type the interest and fees (0 if there were none), or choose "I do not know yet".');
  const cost = f.cost.trim() ? readMoney(f.cost, currency, true) : 0;
  if (cost === null) throw new RuleError(loan ? 'Check the interest and fees amount.' : 'Check the fee amount.');
  const costs: Part[] = cost ? [{ amount: cost, account: pick(f.costAccount, loan ? 'a category for the interest and fees' : 'a category for the fee').id }] : [];
  if (!loan) return moveBetween(w, from, to, amount, costs[0]);
  if (cost > amount) throw new RuleError('The interest and fees cannot be more than the amount paid.');
  return payLoan(w, from.id, to.id, amount, { principal: amount - cost, costs });
}

/* Returns null for entries that this form cannot change yet. */
export function toForm(e: EntryFields, byId: Find, currency: string): Form | null {
  const plus = e.lines.filter((l) => l.value > 0).map((l) => ({ account: l.account, amount: l.value }));
  const minus = e.lines.filter((l) => l.value < 0).map((l) => ({ account: l.account, amount: -l.value }));
  const show = (n: number): string => plainMoney(n, currency);
  const base = { ...emptyForm(), date: e.date, payee: e.payee, note: e.note };
  const is = (id: string, t: AccountType): boolean => byId.get(id)?.type === t;
  if (e.kind === 'expense' || e.kind === 'refund') {
    const [money, parts] = e.kind === 'expense' ? [minus, plus] : [plus, minus];
    if (money.length !== 1) return null;
    return { ...base, refund: e.kind === 'refund', account: money[0]!.account, amount: show(money[0]!.amount), parts: parts.map((p) => ({ account: p.account, amount: show(p.amount) })) };
  }
  if (minus.length !== 1) return null;
  const from = minus[0]!;
  if (e.kind === 'income') return plus.length === 1 ? { ...base, tab: 'income', account: plus[0]!.account, income: from.account, amount: show(from.amount) } : null;
  if (e.kind === 'sort') {
    const out = plus[0]!.account === SORT;
    return plus.length === 1 && e.needsDetails ? { ...base, tab: 'unsure', out, account: out ? from.account : plus[0]!.account, amount: show(from.amount) } : null;
  }
  if (!['transfer', 'loan-payment', 'lend', 'lent-back', 'borrow', 'advance-in', 'advance-back'].includes(e.kind)) return null;
  const to = plus.filter((p) => !is(p.account, 'expense'));
  const cost = plus.filter((p) => is(p.account, 'expense'));
  if (to.length !== 1 || cost.length > 1 || is(to[0]!.account, 'loan') !== (e.kind === 'loan-payment')) return null;
  const loan = e.kind === 'loan-payment';
  return {
    ...base, tab: 'move', account: from.account, to: to[0]!.account, amount: show(loan ? from.amount : to[0]!.amount),
    cost: cost[0] ? show(cost[0].amount) : loan && !e.needsDetails ? '0' : '', costAccount: cost[0]?.account ?? '', costUnknown: e.needsDetails,
  };
}

export const KIND_NAMES: Record<Kind, string> = {
  expense: 'Spending', refund: 'Refund', income: 'Income', benefit: 'Paid by employer', transfer: 'Transfer', 'loan-payment': 'Loan payment', salary: 'Salary',
  'advance-in': 'Advance received', 'advance-earned': 'Advance earned', 'advance-back': 'Advance returned', lend: 'Money lent', 'lent-back': 'Lent money returned',
  'write-off': 'Lent money not coming back', borrow: 'Money borrowed', sort: 'Reason not added yet', opening: 'Opening balance', adjust: 'Balance correction',
};

export type Tone = 'in' | 'out' | 'move';
export type Summary = { title: string; sub: string; amount: number; tone: Tone; tag: string };

/* The entries can load a moment before the accounts, so an unknown account must never stop the page.
   If an account is given, the amount is how much this entry changed that account. Owed amounts stay positive. */
export function describe(e: EntryFields, byId: Find, account = ''): Summary {
  const name = (id: string): string => byId.get(id)?.name ?? 'Unknown account';
  const names = (sign: 1 | -1): string => e.lines.filter((l) => Math.sign(l.value) === sign).map((l) => name(l.account)).join(', ');
  const plus = e.lines.filter((l) => l.value > 0);
  const size = plus.reduce((n, l) => n + l.value, 0);
  let tone: Tone = 'move';
  let sub = `${names(-1)} to ${names(1)}`;
  let title = KIND_NAMES[e.kind];
  if (e.kind === 'expense') {
    tone = 'out';
    sub = `${e.payee ? names(1) + ', paid' : 'Paid'} from ${names(-1)}`;
    title = names(1);
  } else if (e.kind === 'write-off') {
    tone = 'out';
    sub = names(-1);
  } else if (e.kind === 'refund') {
    tone = 'in';
    sub = `${names(-1)}, to ${names(1)}`;
  } else if (e.kind === 'income' || e.kind === 'salary' || e.kind === 'benefit' || e.kind === 'advance-earned') {
    tone = 'in';
    sub = `${e.payee || e.kind !== 'income' ? names(-1) + ', into' : 'Into'} ${names(1)}`;
    if (e.kind === 'income') title = names(-1);
  } else if (e.kind === 'sort') {
    const out = plus.some((l) => l.account === SORT);
    tone = out ? 'out' : 'in';
    sub = out ? `Paid from ${names(-1)}` : `Received in ${names(1)}`;
  } else if (e.kind === 'opening') {
    sub = e.lines.filter((l) => byId.get(l.account)?.type !== 'opening').map((l) => name(l.account)).join(', ');
  }
  let amount = tone === 'out' ? -size : size;
  if (account) {
    const l = e.lines.find((x) => x.account === account);
    const a = byId.get(account);
    if (l && a) {
      const flip = groupOf(a.type) === 'owe' || groupOf(a.type) === 'income' || groupOf(a.type) === 'benefit';
      amount = flip ? 0 - l.value : l.value;
    }
  }
  return { title: e.payee || title, sub, amount, tone, tag: e.needsDetails ? 'Needs details' : '' };
}

export const TYPES: { type: AccountType; name: string; help: string }[] = [
  { type: 'cash', name: 'Cash', help: 'Notes and coins you have.' },
  { type: 'bank', name: 'Bank account', help: 'A savings or current account you use for everyday money.' },
  { type: 'wallet', name: 'Wallet or prepaid card', help: 'Money kept in a payment app or on a prepaid card.' },
  { type: 'savings', name: 'Savings', help: 'Fixed deposits, recurring deposits, PPF, EPF and similar.' },
  { type: 'investment', name: 'Investment', help: 'Mutual funds, shares, NPS and similar. You can type its current value at any time.' },
  { type: 'thing', name: 'Something you own', help: 'A home, vehicle, jewellery and similar. You can type its current value at any time.' },
  { type: 'lent', name: 'Money you lent', help: 'Use one account for each person.' },
  { type: 'waiting', name: 'Money due to you', help: 'Money you expect, such as a deposit or refund.' },
  { type: 'card', name: 'Credit card', help: 'Spending on the card raises what you owe. Paying the bill is a transfer, so it is not counted twice.' },
  { type: 'loan', name: 'Loan', help: 'Only interest and fees are counted as spending.' },
  { type: 'borrowed', name: 'Money you borrowed', help: 'Use one account for each person.' },
  { type: 'advance', name: 'Advance you received', help: 'You owe this until you earn it or pay it back.' },
  { type: 'income', name: 'Income category', help: 'Such as salary, business income or interest received.' },
  { type: 'expense', name: 'Spending category', help: 'Such as groceries, rent or travel.' },
  { type: 'benefit', name: 'Paid by employer', help: 'Such as the employer\'s EPF share. It is not part of your take-home pay.' },
];
export const typeName = (t: AccountType): string => TYPES.find((x) => x.type === t)?.name ?? 'Used by the app';

/* How a balance is shown to the person. What they owe and earn is shown as a positive number. */
export const shown = (a: Pick<Account, 'type'>, balance: number): number => {
  const g = groupOf(a.type);
  return g === 'owe' || g === 'income' || g === 'benefit' ? 0 - balance : balance;
};

export const isMoney = (a: Account): boolean => groupOf(a.type) === 'own' || groupOf(a.type) === 'owe';

/* Sorted by type and then name. Hidden accounts are left out unless already chosen. */
export function choices(accounts: Account[], fits: (a: Account) => boolean, chosen: string): Account[] {
  const order = (a: Account): number => TYPES.findIndex((t) => t.type === a.type);
  return accounts.filter((a) => fits(a) && (!a.hidden || a.id === chosen)).sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
}

export type { Entry };
