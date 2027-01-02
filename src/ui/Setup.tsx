/* The first start: a new budget or a backup, then backups and the optional PIN. */
import { OFFERED } from '../core/currency';
import { onComputer, setPcMode } from './PcMode';
import { Landmark, MonitorSmartphone, Plus, ShieldCheck, WifiOff, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createBudget, newId, type Command } from '../core/db';
import { groupOf, RuleError, type AccountType } from '../core/model';
import { readMoney, today } from '../core/money';
import { openingBalance } from '../core/rules';
import { FIRST_CATEGORIES, FIRST_MONEY, toAccount, type Choice } from '../core/starter';
import { Logo } from '../Logo';
import { Restore } from './Backup';
import { noteFreshBudget } from '../backup/service';
import { TYPES, typeName } from './entry';
import { Busy, Field, Money, Problem, saved, Text, Tick, useJob, When } from './kit';
import { PinSettings } from './Pin';
import { protectStorage } from './Settings';

type Row = Choice & { key: string; balance: string; own: boolean };
const row = (c: Choice, own = false): Row => ({ ...c, key: newId(), balance: '', own });

const currencies = (): { code: string; name: string }[] => {
  const names = new Intl.DisplayNames('en', { type: 'currency' });
  /* only currencies in use today, each with its sign (core/currency.ts) */
  return OFFERED.map((code) => ({ code, name: names.of(code) ?? code }));
};

const POINTS: [LucideIcon, string, string, string][] = [
  [Landmark, 'c5', 'See all your money', 'Spending, savings, investments and loans'],
  [WifiOff, 'c1', 'Works offline', 'No internet needed after installing'],
  [ShieldCheck, 'c2', 'Stays on this device', 'No account or trackers'],
];

type Step = 'start' | 'restore' | 'name' | 'accounts' | 'categories' | 'backup' | 'pin';
const COUNTED: Step[] = ['name', 'accounts', 'categories', 'backup'];

export default function Setup({ done }: { done: () => void }) {
  const [step, setStep] = useState<Step>('start');
  const [name, setName] = useState('Home budget');
  const [currency, setCurrency] = useState('INR');
  const [list] = useState(currencies);
  const [date, setDate] = useState(today());
  const [accounts, setAccounts] = useState<Row[]>(() => FIRST_MONEY.map((c) => row(c)));
  const [categories, setCategories] = useState<Row[]>(() => FIRST_CATEGORIES.map((c) => row(c)));
  const job = useJob();
  const title = useRef<HTMLHeadingElement>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) {
      scrollTo(0, 0);
      title.current?.focus();
    }
    started.current = true;
  }, [step]);
  const head = (text: string) => <><p className="crumb">{COUNTED.includes(step) ? `Step ${COUNTED.indexOf(step) + 1} of ${COUNTED.length}` : 'Set up'}</p><h1 ref={title} tabIndex={-1} data-step={step}>{text}</h1></>;
  const next = (to: Step, check?: () => void) => (e: { preventDefault(): void }): void => {
    e.preventDefault();
    void job.run('', async () => {
      check?.();
      setStep(to);
    });
  };
  const balance = (r: Row): number => {
    const n = r.balance.trim() ? readMoney(r.balance, currency, true) : 0;
    if (n === null) throw new RuleError(`Check the amount for "${r.name}". Type it as a number, such as 12,500.`);
    return n;
  };
  const checkRows = (rows: Row[]): void => {
    const used = rows.filter((r) => r.on);
    if (used.some((r) => !r.name.trim())) throw new RuleError('Type a name for each item you added, or remove it.');
    const seen = new Set(used.map((r) => r.type + r.name.trim().toLowerCase()));
    if (seen.size !== used.length) throw new RuleError('Two items have the same name and type. Use different names.');
  };

  /* quick uses the usual accounts and categories, and opens Home straight away. Home then suggests a backup. */
  const create = (quick: boolean) => (e: { preventDefault(): void }): void => {
    e.preventDefault();
    void job.run('Making your budget…', async () => {
      /* Start now is always the usual setup, whatever was typed in a custom one that was backed out of */
      const use = quick ? { name: 'Home budget', currency: 'INR', date: today(), rows: [...FIRST_MONEY, ...FIRST_CATEGORIES].map((c) => row(c)) }
        : { name, currency, date, rows: [...accounts, ...categories] };
      checkRows(use.rows);
      const commands: Command[] = [];
      for (const r of use.rows.filter((x) => x.on)) {
        const id = newId();
        commands.push({ do: 'account.add', id, fields: toAccount(r, use.currency) });
        const n = balance(r);
        if (n) commands.push({ do: 'entry.add', id: newId(), fields: openingBalance(use.date, id, groupOf(r.type) === 'owe' ? -n : n) });
      }
      saved(await createBudget({ name: use.name, currency: use.currency }, commands));
      await noteFreshBudget();
      void protectStorage();
      if (quick) done();
      else setStep('backup');
    });
  };

  if (step === 'start') {
    return (
      <main className="setup welcome">
        <Logo height={80} animate />
        <h1 ref={title} tabIndex={-1} data-step="start">Welcome to NSBudget</h1>
        <ul className="points">{POINTS.map(([Icon, colour, name, about]) => <li key={name}><span className={'badge ' + colour}><Icon size={22} aria-hidden="true" /></span><span><strong>{name}</strong><small>{about}</small></span></li>)}</ul>
        <div className="stack">
          <button type="button" className="main" data-quick disabled={!!job.busy} onClick={create(true)}>Start now</button>
          <button type="button" disabled={!!job.busy} onClick={() => setStep('name')}>Choose my own setup</button>
          <button type="button" disabled={!!job.busy} onClick={() => setStep('restore')}>Restore a backup</button>
          {onComputer() ? <button type="button" data-pc disabled={!!job.busy} onClick={() => setPcMode(true)}><MonitorSmartphone size={20} aria-hidden="true" /> Use my phone's budget on this computer</button> : null}
        </div>
        <Busy text={job.busy} /><Problem text={job.problem} />
        <p className="help">Start now uses Indian rupees, with cash, one bank account and the usual categories. You can change the accounts and categories later. To use another currency, choose your own setup.</p>
      </main>
    );
  }
  if (step === 'restore') {
    return (
      <main className="setup">
        {head('Restore a backup')}
        <section><Restore done={() => {
          void protectStorage();
          setStep('backup');
        }} /></section>
        <button type="button" onClick={() => setStep('start')}>Back</button>
      </main>
    );
  }
  if (step === 'name') {
    return (
      <main className="setup">
        {head('Name your budget')}
        <form onSubmit={next('accounts', () => {
          if (!name.trim()) throw new RuleError('Type a name for your budget.');
        })}>
          <Text label="Budget name" name="budget" value={name} set={setName} />
          <Field label="Main currency" help="You cannot change this later.">{(id, h) => (
            <select id={id} name="currency" aria-describedby={h} value={currency} onChange={(e) => setCurrency(e.target.value)}>{list.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.code})</option>)}</select>)}
          </Field>
          <Problem text={job.problem} />
          <div className="row"><button className="main">Next</button><button type="button" onClick={() => setStep('start')}>Back</button></div>
        </form>
      </main>
    );
  }
  if (step === 'accounts') {
    return (
      <main className="setup">
        {head('Where is your money?')}
        <p className="lead">Choose what you have now, and type each balance for the same date. You can add more later.</p>
        <form onSubmit={next('categories', () => {
          checkRows(accounts);
          if (!accounts.some((r) => r.on)) throw new RuleError('Choose at least one account.');
          if (!date) throw new RuleError('Choose the balance date.');
          accounts.filter((r) => r.on).forEach(balance);
        })}>
          <When label="Date of these balances" name="from" help="Add only entries that are not already in these balances." value={date} set={setDate} />
          <Rows rows={accounts} set={setAccounts} currency={currency} types={TYPES.filter((t) => ['own', 'owe'].includes(groupOf(t.type))).map((t) => t.type)} add="Add another account" />
          <Problem text={job.problem} />
          <div className="row save"><button className="main">Next</button><button type="button" onClick={() => setStep('name')}>Back</button></div>
        </form>
      </main>
    );
  }
  if (step === 'categories') {
    return (
      <main className="setup">
        {head('Choose your categories')}
        <p className="lead">Categories show what you earn and spend on. You can add or hide them later.</p>
        <form onSubmit={create(false)}>
          <Rows rows={categories} set={setCategories} currency="" types={['expense', 'income']} add="Add another category" />
          <Busy text={job.busy} /><Problem text={job.problem} />
          <div className="row save"><button className="main" disabled={!!job.busy}>Make my budget</button><button type="button" disabled={!!job.busy} onClick={() => setStep('accounts')}>Back</button></div>
        </form>
      </main>
    );
  }
  if (step === 'backup') {
    return (
      <main className="setup">
        {head('Protect your budget')}
        <p className="lead">Your budget is ready and saved on this device. If you lose the device or its data is cleared, a backup file brings it back. You can save one any time from Backup in the menu.</p>
        <div className="row"><a className="button main" href="#/backup" onClick={done}>Go to Backup</a><button type="button" onClick={done}>Later</button></div>
      </main>
    );
  }
  return (
    <main className="setup">
      {head('Lock NSBudget with a PIN?')}
      <section><PinSettings done={done} cancel={done} /></section>
    </main>
  );
}

function Rows({ rows, set, currency, types, add }: { rows: Row[]; set: (r: Row[]) => void; currency: string; types: AccountType[]; add: string }) {
  const change = (key: string, p: Partial<Row>): void => set(rows.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const groups: { title: string; rows: Row[] }[] = currency ? [{ title: '', rows }] : types.map((t) => ({ title: typeName(t) === 'Income category' ? 'Income' : 'Spending', rows: rows.filter((r) => r.type === t) }));
  return (
    <>
      {groups.map((g) => (
        <fieldset key={g.title} className="picks"><legend className={g.title ? '' : 'sr'}>{g.title || 'Accounts'}</legend>
          {g.rows.map((r) => (
            <div key={r.key} className={'pick' + (r.on ? ' on' : '')}>
              {r.own ? (
                <div className="grid">
                  <Text label="Name" name="newname" value={r.name} set={(name) => change(r.key, { name })} />
                  <Field label="Type">{(id) => <select id={id} name="newtype" value={r.type} onChange={(e) => change(r.key, { type: e.target.value as AccountType })}>{types.map((t) => <option key={t} value={t}>{typeName(t)}</option>)}</select>}</Field>
                </div>
              ) : <Tick label={r.name} on={r.on} set={(on) => change(r.key, { on })} />}
              {r.on && currency ? <Money label={`${groupOf(r.type) === 'owe' ? 'Amount you owe' : 'Balance'}${r.name ? ` (${r.name})` : ''}`} name="balance" currency={currency} value={r.balance} set={(b) => change(r.key, { balance: b })} /> : null}
              {r.own ? <button type="button" className="link" onClick={() => set(rows.filter((x) => x.key !== r.key))}><X size={16} aria-hidden="true" /> Remove{r.name ? ' ' + r.name : ''}</button> : null}
            </div>
          ))}
        </fieldset>
      ))}
      <button type="button" onClick={() => set([...rows, row({ name: '', type: types[0] === 'expense' ? 'expense' : 'bank', from: '', on: true }, true)])}><Plus size={18} aria-hidden="true" /> {add}</button>
    </>
  );
}
