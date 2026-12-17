/* The made-up budget of the demo (review 17 Dec 2026). Same accounts and categories as "Start now", plus two months of everyday
   entries, budgets and three bills, dated around today so Home, Reports and Bills show something real-looking. All names and
   amounts are made up. */
import { createBudget, newId, type Command } from './core/db';
import { today } from './core/money';
import { openingBalance, earn, spend, move } from './core/rules';
import { FIRST_CATEGORIES, FIRST_MONEY, toAccount } from './core/starter';

const rs = (n: number): number => Math.round(n * 100);
const day = (back: number): string => { const d = new Date(); d.setDate(d.getDate() - back); return today(d); };
const month = (back: number): string => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - back); return today(d).slice(0, 7); };

export async function makeDemo(): Promise<void> {
  const ids = new Map<string, string>();
  const commands: Command[] = [];
  const add = (name: string, type: Parameters<typeof toAccount>[0]['type'], from: string): void => {
    const id = newId();
    ids.set(name, id);
    commands.push({ do: 'account.add', id, fields: toAccount({ name, type, from, on: true }, 'INR') });
  };
  for (const c of [...FIRST_MONEY, ...FIRST_CATEGORIES].filter((x) => x.on)) add(c.name, c.type, c.from);
  add('Mobile wallet', 'wallet', 'B3');
  const id = (n: string): string => ids.get(n)!;
  const entry = (fields: ReturnType<typeof spend>): void => { commands.push({ do: 'entry.add', id: newId(), fields }); };
  entry(openingBalance(day(62), id('Cash'), rs(4500)));
  entry(openingBalance(day(62), id('Bank account'), rs(38000)));
  entry(openingBalance(day(62), id('Mobile wallet'), rs(1200)));
  const shops = ['Sharma General Store', 'Fresh Mart', 'Gupta Kirana'];
  for (const back of [61, 31, 1]) entry(earn({ date: day(back), payee: 'Made-up Pvt Ltd' }, id('Bank account'), id('Salary'), rs(48000)));
  const spendIt = (back: number, from: string, cat: string, amount: number, payee: string, note = ''): void =>
    entry(spend({ date: day(back), payee, note }, id(from), [{ account: id(cat), amount: rs(amount) }]));
  /* three monthly bills, already paid twice, next due in the coming days (the bill starts at its next date, so none is overdue) */
  const bill = (name: string, cat: string, from: string, amount: number, paidBack: number[]): void => {
    for (const back of paidBack) spendIt(back, from, cat, amount, name);
    const next = new Date(); next.setDate(next.getDate() - paidBack[paidBack.length - 1]!); next.setMonth(next.getMonth() + 1);
    const start = today(next);
    const e = spend({ date: start, payee: name }, id(from), [{ account: id(cat), amount: rs(amount) }]);
    commands.push({ do: 'extra.add', id: newId(), fields: { kind: 'repeat', data: { name, entry: { ...e, due: '' }, every: 'month', step: 1, start, end: '', vary: false } } });
  };
  bill('Rent', 'Rent', 'Bank account', 12000, [58, 28]);
  bill('Electricity bill', 'Electricity', 'Bank account', 1840, [52, 22]);
  bill('Mobile recharge', 'Mobile and internet', 'Mobile wallet', 399, [50, 20]);
  let n = 0;
  for (let back = 57; back >= 1; back -= 4) {
    spendIt(back, n % 3 === 0 ? 'Cash' : 'Mobile wallet', 'Groceries', 300 + ((n * 137) % 900), shops[n % 3]!);
    if (n % 3 === 1) spendIt(back, 'Mobile wallet', 'Eating out', 180 + ((n * 61) % 420), 'Tea and snacks');
    if (n % 4 === 2) spendIt(back, 'Cash', 'Travel', 60 + ((n * 23) % 200), 'Auto rickshaw');
    n++;
  }
  spendIt(35, 'Bank account', 'Shopping', 2499, 'Clothes shop', 'School uniform');
  spendIt(12, 'Cash', 'Health', 650, 'Chemist');
  spendIt(40, 'Bank account', 'Education', 3500, 'Tuition', 'Monthly fees');
  spendIt(10, 'Bank account', 'Education', 3500, 'Tuition', 'Monthly fees');
  entry(move({ date: day(45) }, id('Bank account'), id('Mobile wallet'), rs(2000)));
  entry(move({ date: day(15) }, id('Bank account'), id('Mobile wallet'), rs(2000)));
  entry(move({ date: day(25) }, id('Bank account'), id('Cash'), rs(3000)));
  /* budgets for this month and last month */
  for (const [cat, amount] of [['Groceries', 6000], ['Eating out', 1500], ['Travel', 1200], ['Shopping', 3000]] as const) {
    commands.push({ do: 'extra.add', id: newId(), fields: { kind: 'plan', data: { account: id(cat), from: month(1), amount: rs(amount), carry: 'no', warn: 80 } } });
  }
  const r = await createBudget({ name: 'Demo budget', currency: 'INR' }, commands);
  if (!r.ok) throw new Error(r.text);
}
