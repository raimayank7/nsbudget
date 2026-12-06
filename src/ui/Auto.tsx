/* Automatic: things NSBudget works out and adds by itself (owner 6 Dec 2026). The page lists them and sets them up; the runner adds what
   is due each time NSBudget opens or comes back, as one change with Undo; Home shows the reminders. */
import { useEffect, useState } from 'react';
import { toAdd, remindersOf, type Auto, type AutoHow } from '../core/auto';
import { apply, db, getDevice, newId, setDevice, type Command } from '../core/db';
import type { ExtraOf } from '../core/extras';
import { groupOf, type Account, type Entry } from '../core/model';
import { readMoney, showDate, showMoney, today } from '../core/money';
import type { Overview } from '../core/read';
import { fdMaturity, rdMaturity } from '../core/interest';
import { Busy, count, Problem, refresh, saved, say, useData, useJob } from './kit';

const autosOf = (view: Overview): ExtraOf<'auto'>[] => view.extras.filter((x): x is ExtraOf<'auto'> => x.kind === 'auto');
async function entriesFor(autos: ExtraOf<'auto'>[]): Promise<Entry[]> {
  const ids = [...new Set(autos.flatMap((x) => [x.data.account, x.data.into ?? ''].filter(Boolean)))];
  return ids.length ? db.entries.where('accounts').anyOf(ids).distinct().toArray() : [];
}

/* Adds what is due, once when NSBudget opens and when it comes back. */
export function useAutoRunner(view: Overview): void {
  useEffect(() => {
    let busy = false;
    const run = async (): Promise<void> => {
      if (busy || document.visibilityState !== 'visible') return;
      busy = true;
      try {
        const autos = autosOf(view).filter((x) => x.data.on);
        if (!autos.length) return;
        const due = toAdd(autos, await entriesFor(autos));
        const commands: Command[] = due.map((d) => ({ do: 'entry.add', id: newId(), fields: d.due.fields! }));
        /* a bill that goes up every year: once per new year since it started */
        const rises = (await getDevice<Record<string, number>>('auto-rises')) ?? {};
        for (const x of autos.filter((y) => y.data.how === 'rise' && y.data.repeat)) {
          const years = Math.floor((Date.parse(today()) - Date.parse(x.data.start)) / (365.25 * 864e5));
          const done = rises[x.id] ?? 0;
          const bill = view.extras.find((y): y is ExtraOf<'repeat'> => y.kind === 'repeat' && y.id === x.data.repeat && y.state === 'live');
          if (!bill || years <= done) continue;
          const k = (1 + (x.data.rate ?? 0) / 10000) ** (years - done);
          const lines = bill.data.entry.lines.map((l) => ({ ...l, amount: Math.round(l.amount * k), value: Math.round(l.value * k) }));
          const fix = lines.reduce((n, l) => n + l.value, 0);
          if (fix) { lines[0]!.value -= fix; lines[0]!.amount -= fix; }
          commands.push({ do: 'extra.edit', id: bill.id, rev: bill.rev, fields: { kind: 'repeat', data: { ...bill.data, entry: { ...bill.data.entry, lines } } } });
          rises[x.id] = years;
        }
        if (!commands.length) return;
        const batch = newId();
        saved(await apply(batch, commands));
        await setDevice('auto-rises', rises);
        say(`${count(commands.length, 'change')} added by NSBudget (automatic items). Check them in Entries.`, batch);
      } catch { /* the next start tries again */ } finally { busy = false; }
    };
    void run();
    const back = (): void => void run();
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [view.extras]);
}

/* Home: card bills, salary day and FDs maturing this week. */
export function AutoReminders({ view }: { view: Overview }) {
  const autos = autosOf(view);
  const d = useData(async () => (autos.length ? remindersOf(autos, await entriesFor(autos)) : []), [view.extras]);
  if (!d?.length) return null;
  return (
    <section aria-labelledby="h-auto"><div className="head"><h2 id="h-auto">Reminders</h2><a href="#/automatic">Automatic</a></div>
      <ul className="plain due-list">{d.map((r) => <li key={r.id + r.date} className="between" data-reminder><a href={r.href}><span className="text">{r.text}<small>{showDate(r.date)}</small></span>{r.amount ? <strong>{showMoney(r.amount, view.settings.currency)}</strong> : null}</a></li>)}</ul>
    </section>
  );
}

const KINDS: { how: AutoHow; kind?: Auto['kind']; name: string; help: string; types: Account['type'][] }[] = [
  { how: 'interest', kind: 'savings', name: 'Savings account interest', help: 'Added at the end of each quarter, worked out on the balance of each day.', types: ['bank', 'savings'] },
  { how: 'interest', kind: 'fd', name: 'Fixed deposit (FD)', help: 'Interest every quarter (or paid out), and the amount back when it matures.', types: ['savings', 'investment'] },
  { how: 'interest', kind: 'rd', name: 'Recurring deposit (RD)', help: 'The instalment every month, and the interest when it matures.', types: ['savings', 'investment'] },
  { how: 'interest', kind: 'ppf', name: 'PPF interest', help: 'Added on 31 March, on the lowest balance between the 5th and the end of each month.', types: ['savings', 'investment'] },
  { how: 'move', name: 'SIP or monthly saving', help: 'The amount moves into the investment every month on its day.', types: ['investment', 'savings'] },
  { how: 'emi', name: 'Loan EMI', help: 'Each EMI is split into interest (spending) and the part off the loan.', types: ['loan', 'borrowed'] },
  { how: 'card', name: 'Credit card bill', help: 'A reminder before the due date, with the bill amount.', types: ['card'] },
  { how: 'value', name: 'Loses value every year', help: 'A car, phone or computer is worth less each year, so what you own stays realistic.', types: ['thing'] },
  { how: 'rise', name: 'Bill goes up every year', help: 'Rent or another saved bill rises by a percentage every year.', types: [] },
  { how: 'salary', name: 'Salary day', help: 'A reminder on payday to add your saved salary.', types: [] },
];

const pct = (n?: number): string => (n ? String(n / 100) : '');
type Form = { pick: number; name: string; account: string; other: string; into: string; rate: string; amount: string; months: string; day: string; due: string; start: string; payout: Auto['payout']; repeat: string };
const blank = (): Form => ({ pick: 0, name: '', account: '', other: '', into: '', rate: '', amount: '', months: '12', day: '', due: '', start: today(), payout: 'cumulative', repeat: '' });

export function AutoPage({ view }: { view: Overview }) {
  const [f, setF] = useState<Form | null>(null);
  const job = useJob();
  const { currency } = view.settings;
  const autos = autosOf(view).filter((x) => x.state === 'live');
  const live = view.accounts.filter((a) => a.state === 'live');
  const byType = (types: Account['type'][]): Account[] => live.filter((a) => types.includes(a.type));
  const money = live.filter((a) => groupOf(a.type) === 'own' || groupOf(a.type) === 'owe');
  const bills = view.extras.filter((x): x is ExtraOf<'repeat'> => x.kind === 'repeat' && x.state === 'live');
  const k = f ? KINDS[f.pick]! : KINDS[0]!;
  const set = (p: Partial<Form>): void => setF({ ...f!, ...p });
  const sel = (name: string, label: string, value: string, list: { id: string; name: string }[], change: (v: string) => void, none = 'Choose…') => (
    <div className="field"><label htmlFor={'au-' + name}>{label}</label><select id={'au-' + name} name={'au' + name} value={value} onChange={(e) => change(e.target.value)}><option value="">{none}</option>{list.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
  );
  /* the usual category, made on Save when the budget does not have it yet */
  const cat = (name: 'other' | 'into', label: string, type: 'income' | 'expense', usual: string) => {
    const list = live.filter((a) => a.type === type);
    const has = list.find((a) => a.name.toLowerCase() === usual.toLowerCase());
    const value = f![name] || (has ? has.id : 'new:' + usual);
    if (!f![name]) queueMicrotask(() => setF((g) => (g && !g[name] ? { ...g, [name]: value } : g)));
    return (
      <div className="field"><label htmlFor={'au-' + name}>{label}</label><select id={'au-' + name} name={'au' + name} value={value} onChange={(e) => set({ [name]: e.target.value } as Partial<Form>)}>
        {has ? null : <option value={'new:' + usual}>{usual} (add as a new category)</option>}{list.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
    );
  };
  const inp = (name: keyof Form, label: string, mode: 'decimal' | 'numeric' | 'text' = 'decimal', type = 'text') => (
    <div className="field"><label htmlFor={'au-' + name}>{label}</label><input id={'au-' + name} name={'au' + name} type={type} inputMode={mode === 'text' ? undefined : mode} value={f![name] as string} onChange={(e) => set({ [name]: e.target.value } as Partial<Form>)} /></div>
  );
  const save = (): void => void job.run('Saving…', async () => {
    if (!f) return;
    const rate = f.rate ? Math.round(parseFloat(f.rate) * 100) : 0;
    const amount = f.amount ? readMoney(f.amount, currency) ?? 0 : 0;
    const data: Auto = { name: f.name.trim() || k.name, how: k.how, account: f.account, on: true, start: f.start };
    if (k.kind) data.kind = k.kind;
    if (f.other) data.other = f.other;
    if (f.into) data.into = f.into;
    if (rate) data.rate = rate;
    if (amount) data.amount = amount;
    if (['fd', 'rd'].includes(k.kind ?? '') || k.how === 'move' || k.how === 'emi') data.months = Math.max(0, parseInt(f.months || '0', 10) || 0);
    if (f.day) data.day = Math.min(31, Math.max(1, parseInt(f.day, 10)));
    if (f.due) data.due = Math.min(31, Math.max(1, parseInt(f.due, 10)));
    if (k.kind === 'fd') data.payout = f.payout;
    if (f.repeat) data.repeat = f.repeat;
    if ((k.how === 'rise' || k.how === 'salary') && !f.repeat) throw new Error('Choose the saved bill or salary.');
    if (k.how === 'rise' || k.how === 'salary') data.account = bills.find((b) => b.id === f.repeat)?.data.entry.lines[0]?.account ?? '';
    if (!data.account) throw new Error('Choose the account.');
    if (k.how === 'interest' && !rate) throw new Error('Type the interest rate.');
    if (k.how === 'interest' && !data.other) throw new Error('Choose the income category for the interest (for example Interest).');
    const made: Command[] = [];
    for (const key of ['other', 'into'] as const) {
      const v = data[key];
      if (!v?.startsWith('new:')) continue;
      const id = newId();
      made.push({ do: 'account.add', id, fields: { name: v.slice(4), type: key === 'other' && k.how === 'interest' ? 'income' : 'expense', currency, from: '', locked: false, hidden: false, note: '' } });
      data[key] = id;
    }
    saved(await apply(newId(), [...made, { do: 'extra.add', id: newId(), fields: { kind: 'auto', data } }]));
    say('Saved. NSBudget adds what is due now and from now on.');
    setF(null);
    refresh();
  });
  const stop = (x: ExtraOf<'auto'>, on: boolean): void => void job.run('', async () => {
    saved(await apply(newId(), [{ do: 'extra.edit', id: x.id, rev: x.rev, fields: { kind: 'auto', data: { ...x.data, on } } }]));
    refresh();
  });
  const remove = (x: ExtraOf<'auto'>): void => void job.run('', async () => {
    saved(await apply(newId(), [{ do: 'extra.trash', id: x.id, rev: x.rev }]));
    say('Removed. The entries it added stay; delete them in Entries if you want.');
    refresh();
  });
  const preview = f && k.kind === 'fd' && f.amount && f.rate ? fdMaturity(readMoney(f.amount, currency) ?? 0, parseFloat(f.rate), parseInt(f.months || '12', 10) || 12)
    : f && k.kind === 'rd' && f.amount && f.rate ? rdMaturity(readMoney(f.amount, currency) ?? 0, parseFloat(f.rate), parseInt(f.months || '12', 10) || 12) : 0;
  const fyStart = (() => { const t = today(); return (t.slice(5) >= '04-01' ? t.slice(0, 4) : String(+t.slice(0, 4) - 1)) + '-04-01'; })();
  const tds = useData(async () => {
    const list = await db.entries.where('state').equals('live').filter((e) => e.date >= fyStart && e.tags.includes('auto') && /FD interest|RD interest|Savings interest/.test(e.note)).toArray();
    const by = new Map<string, number>();
    for (const e of list) { const a = e.lines.find((l) => l.value > 0); if (a) by.set(a.account, (by.get(a.account) ?? 0) + a.value); }
    return [...by].filter(([, n]) => n > 5_000_000);
  }, [view.extras]);
  return (
    <>
      <h1 tabIndex={-1}>Automatic</h1>
      <p className="lead">Things NSBudget works out and adds by itself: interest, SIPs, EMIs, things that lose value and bills that rise. Every entry it adds is tagged <em>auto</em>, can be changed or deleted, and is added once only.</p>
      {tds?.length ? <p className="notice" data-tds>Interest this year passes ₹50,000 on {tds.map(([id]) => view.byId.get(id)?.name).join(', ')}. Banks usually cut 10% TDS on it (the limit is ₹1,00,000 for senior citizens), unless you gave them Form 15G or 15H. Add the TDS the bank cut as spending, or tell your tax filer.</p> : null}
      {autos.length ? <ul className="auto-list">{autos.map((x) => (
        <li key={x.id} data-auto={x.data.how}><span><strong>{x.data.name}</strong><small>{KINDS.find((y) => y.how === x.data.how && (y.kind ?? '') === (x.data.kind ?? ''))?.name}{x.data.rate ? ` · ${pct(x.data.rate)}%` : ''}{x.data.amount ? ` · ${showMoney(x.data.amount, currency)}` : ''} · {view.byId.get(x.data.account)?.name ?? ''}{x.data.on ? '' : ' · stopped'}</small></span>
          <button type="button" onClick={() => stop(x, !x.data.on)}>{x.data.on ? 'Stop' : 'Start again'}</button>
          <button type="button" className="plain-button" onClick={() => remove(x)}>Remove</button></li>))}</ul> : <p className="soft">Nothing automatic yet.</p>}
      {!f ? <p><button type="button" className="main" data-auto-add onClick={() => setF(blank())}>Add something automatic</button></p> : (
        <section aria-labelledby="au-h" className="auto-form"><h2 id="au-h">Add something automatic</h2>
          <div className="field"><label htmlFor="au-pick">What is it?</label><select id="au-pick" name="aupick" value={f.pick} onChange={(e) => setF({ ...blank(), pick: Number(e.target.value) })}>{KINDS.map((x, i) => <option key={i} value={i}>{x.name}</option>)}</select></div>
          <p className="help">{k.help}</p>
          {inp('name', 'Name (optional)', 'text')}
          {k.how === 'rise' || k.how === 'salary' ? sel('repeat', k.how === 'salary' ? 'Saved salary' : 'Saved bill', f.repeat, bills.map((b) => ({ id: b.id, name: b.data.name })), (v) => set({ repeat: v }))
            : sel('account', k.kind === 'savings' ? 'Account' : k.how === 'move' ? 'Investment or savings' : 'Account', f.account, byType(k.types.length ? k.types : ['bank']), (v) => set({ account: v }))}
          {k.how === 'interest' ? cat('other', 'Interest goes to (income category)', 'income', 'Interest') : null}
          {k.how === 'interest' || k.how === 'emi' || k.how === 'value' || k.how === 'rise' ? inp('rate', k.how === 'value' ? 'Loses % a year' : k.how === 'rise' ? 'Goes up % a year' : 'Interest rate (% a year)') : null}
          {k.kind === 'fd' ? <>{inp('amount', 'Amount put in')}{inp('months', 'Term in months', 'numeric')}
            <div className="field"><label htmlFor="au-payout">Interest</label><select id="au-payout" name="aupayout" value={f.payout} onChange={(e) => set({ payout: e.target.value as Auto['payout'] })}><option value="cumulative">Added to the FD (paid at maturity)</option><option value="quarter">Paid out every quarter</option><option value="month">Paid out every month</option></select></div>
            {sel('into', f.payout === 'cumulative' ? 'At maturity, the money goes to' : 'Interest is paid into', f.into, money, (v) => set({ into: v }), 'Keep it in the FD')}</> : null}
          {k.kind === 'rd' ? <>{inp('amount', 'Monthly instalment')}{inp('months', 'Term in months', 'numeric')}{sel('into', 'Instalment paid from', f.into, money, (v) => set({ into: v }), 'Do not add the instalments')}</> : null}
          {k.how === 'move' || k.how === 'emi' ? <>{inp('amount', k.how === 'emi' ? 'EMI amount' : 'Monthly amount')}{sel('other', 'Paid from', f.other, money, (v) => set({ other: v }))}{inp('day', 'Day of the month', 'numeric')}{inp('months', 'For how many months (0 = no end)', 'numeric')}</> : null}
          {k.how === 'emi' ? cat('into', 'Interest is spending on', 'expense', 'Loan interest') : null}
          {k.how === 'value' ? cat('other', 'The lost value is spending on', 'expense', 'Depreciation') : null}
          {k.how === 'card' ? <>{inp('day', 'Statement day of the month', 'numeric')}{inp('due', 'Due day of the month', 'numeric')}</> : null}
          {k.how === 'salary' ? inp('day', 'Payday (day of the month)', 'numeric') : null}
          {inp('start', k.kind === 'fd' || k.kind === 'rd' ? 'Opened on' : 'Starts on', 'text', 'date')}
          {preview ? <p className="help" data-auto-preview>At maturity: <strong>{showMoney(preview, currency)}</strong> (worked out the way banks do, compounded every quarter; your bank's figure can differ slightly).</p> : null}
          <div className="row"><button type="button" className="main" onClick={save}>Save</button><button type="button" onClick={() => setF(null)}>Cancel</button></div>
        </section>
      )}
      <Busy text={job.busy} /><Problem text={job.problem} />
    </>
  );
}
