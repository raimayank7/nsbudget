/* The list of entries, and the form for adding or changing one. */
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CircleHelp, Flag, Search, Trash2, type LucideIcon } from 'lucide-react';
import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { apply, db, getDevice, newId, setDevice } from '../core/db';
import { groupOf, OPENING, SORT, type Account, type Entry } from '../core/model';
import { readMoney, showDate, showMoney, today } from '../core/money';
import { listEntries, type Overview } from '../core/read';
import { build, choices, describe, emptyForm, isMoney, KIND_NAMES, toForm, type Form, type Tab } from './entry';
import { Amount, back, Busy, Choose, count, Money, Problem, saved, say, Text, Tick, useData, useDraft, useJob, When } from './kit';

const ICONS: Record<string, LucideIcon> = { in: ArrowDownLeft, out: ArrowUpRight, move: ArrowLeftRight, sort: CircleHelp, opening: Flag };

export function Rows({ entries, view, account = '' }: { entries: Entry[]; view: Overview; account?: string }) {
  const days: { date: string; items: Entry[] }[] = [];
  for (const e of entries) {
    if (days.at(-1)?.date === e.date) days.at(-1)!.items.push(e);
    else days.push({ date: e.date, items: [e] });
  }
  const now = today();
  return days.map((d) => (
    <div key={d.date} className="day">
      <h3>{showDate(d.date)}{d.date === now ? ' (today)' : d.date > now ? ' (later date)' : ''}</h3>
      <ul className="rows">
        {d.items.map((e) => {
          const s = describe(e, view.byId, account);
          const Icon = ICONS[e.kind === 'sort' || e.kind === 'opening' ? e.kind : s.tone]!;
          return (
            <li key={e.id}>
              <a className="item" href={e.kind === 'opening' && e.lines.length === 2 ? `#/account/${e.accounts.find((x) => x !== OPENING)}/edit` : `#/entry/${e.id}`} data-entry={e.id}>
                <span className={'badge ' + (e.kind === 'sort' ? 'sort' : s.tone)}><Icon size={20} aria-hidden="true" /></span>
                <span className="text"><strong>{s.title}</strong><small>{s.sub}{e.note ? ` · ${e.note}` : ''}</small>{s.tag ? <em className="tag">{s.tag}</em> : null}</span>
                <Amount n={s.amount} currency={view.settings.currency} tone={account ? '' : s.tone} sign={account ? false : s.tone === 'in'} />
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  ));
}

const PAGE = 50;

export function EntryList({ view, account = '', search = '' }: { view: Overview; account?: string; search?: string }) {
  const [limit, setLimit] = useState(PAGE);
  const words = useDeferredValue(search);
  const found = useData(() => listEntries(limit, words, account, view.byId), [limit, words, account, view]);
  if (!found) return <p className="opening">Opening…</p>;
  if (!found.entries.length) return <p className="empty">{words.trim() ? 'No entries match your search.' : 'No entries yet.'}</p>;
  return (
    <>
      <Rows entries={found.entries} view={view} account={account} />
      {found.more ? <button type="button" onClick={() => setLimit(limit + PAGE)}>Show more</button> : <p className="soft end">{count(found.entries.length, 'entry', 'entries')} shown. That is all.</p>}
    </>
  );
}

export function EntriesPage({ view, account }: { view: Overview; account: string }) {
  const [search, setSearch] = useState('');
  const sort = account === SORT;
  return (
    <>
      <div className="head"><h1 tabIndex={-1}>{sort ? 'To sort' : 'Entries'}</h1><a className="button main" href="#/new">Add entry</a></div>
      {sort ? <p className="lead">These do not have a reason yet, so they are not counted as income or spending. Open each one and choose what it was for.</p> : (
        <label className="search"><Search size={20} aria-hidden="true" /><span className="sr">Search entries</span>
          <input type="search" name="search" placeholder="Search name, note or account" value={search} onChange={(e) => setSearch(e.target.value)} /></label>)}
      <h2 className="sr">List of entries</h2>
      <EntryList view={view} account={sort ? SORT : ''} search={search} />
    </>
  );
}

/* ---- The form ---- */

const TABS: { id: Tab; name: string }[] = [{ id: 'spend', name: 'Spending' }, { id: 'income', name: 'Income' }, { id: 'move', name: 'Transfer' }, { id: 'unsure', name: 'Not sure' }];

type Draft = { form: Form; saveId: string; id: string; rev: string };

const ready = (a: Account): boolean => a.type === 'cash' || a.type === 'bank' || a.type === 'wallet' || a.type === 'card';

export function NewEntry({ view, account }: { view: Overview; account: string }) {
  const last = useData(async () => (await getDevice<string>('last-account')) ?? '', []);
  if (last === undefined) return <p className="opening">Opening…</p>;
  const use = [account, last].find((id) => isMoneyId(view, id)) ?? choices(view.accounts, ready, '')[0]?.id ?? '';
  return <EntryForm view={view} entry={null} start={emptyForm(use)} />;
}
const isMoneyId = (view: Overview, id: string): boolean => {
  const a = view.byId.get(id);
  return !!a && a.state === 'live' && !a.hidden && isMoney(a);
};

export function EditEntry({ view, id }: { view: Overview; id: string }) {
  const found = useData(async () => ({ entry: (await db.entries.get(id)) ?? null }), [id]);
  if (!found) return <p className="opening">Opening…</p>;
  const e = found.entry;
  if (!e || e.state === 'trash') {
    return <><h1 tabIndex={-1}>Entry not found</h1><p>{e ? 'This entry is in Trash.' : 'This entry is no longer in your budget.'}</p><a className="button" href={e ? '#/trash' : '#/entries'}>{e ? 'Open Trash' : 'Open entries'}</a></>;
  }
  const form = toForm(e, view.byId, view.settings.currency);
  return form ? <EntryForm key={e.id} view={view} entry={e} start={form} /> : <FixedEntry view={view} entry={e} />;
}

/* Kinds that get their own forms in the next stage. They can be seen and moved to Trash. */
function FixedEntry({ view, entry }: { view: Overview; entry: Entry }) {
  const s = describe(entry, view.byId);
  return (
    <>
      <h1 tabIndex={-1}>{KIND_NAMES[entry.kind]}</h1>
      <dl><dt>Date</dt><dd>{showDate(entry.date)}</dd>{entry.payee ? <><dt>Name</dt><dd>{entry.payee}</dd></> : null}<dt>Details</dt><dd>{s.sub}</dd>{entry.note ? <><dt>Note</dt><dd>{entry.note}</dd></> : null}</dl>
      <ul className="plain">{entry.lines.map((l) => <li key={l.account}>{view.byId.get(l.account)?.name}: <Amount n={l.value} currency={view.settings.currency} sign /></li>)}</ul>
      <TrashEntry entry={entry} />
    </>
  );
}

function TrashEntry({ entry, after }: { entry: Entry; after?: () => void }) {
  const job = useJob();
  return (
    <>
      <Problem text={job.problem} />
      <button type="button" className="danger" disabled={!!job.busy} onClick={() => void job.run('', async () => {
        saved(await apply(newId(), [{ do: 'entry.trash', id: entry.id, rev: entry.rev }]));
        after?.();
        say('Moved to Trash. You can restore it from there.');
        back('/entries');
      })}><Trash2 size={18} aria-hidden="true" /> Move to Trash</button>
    </>
  );
}

function EntryForm({ view, entry, start }: { view: Overview; entry: Entry | null; start: Form }) {
  const { currency } = view.settings;
  const draft = useDraft<Draft>(entry ? 'entry ' + entry.id : 'new entry', () => ({ form: start, saveId: newId(), id: entry?.id ?? newId(), rev: entry?.rev ?? '' }));
  const { form: f, saveId, id, rev } = draft.value;
  const set = (p: Partial<Form>): void => draft.set({ form: { ...f, ...p } });
  const job = useJob();
  const first = useRef<HTMLInputElement>(null);
  const [done, setDone] = useState(false);
  const old = !!entry && !done && rev !== entry.rev;

  const all = (fits: (a: Account) => boolean, chosen: string): Account[] => choices(view.accounts, fits, chosen);
  const money = all(isMoney, f.account);
  const spending = (chosen: string): Account[] => all((a) => a.type === 'expense', chosen);
  const to = view.byId.get(f.to);
  const loan = f.tab === 'move' && to?.type === 'loan';
  const split = f.tab === 'spend' && f.parts.length > 1;
  const total = f.parts.reduce((n, p) => n + (readMoney(p.amount, currency) ?? 0), 0);

  const setTab = (tab: Tab): void => set(split ? { tab, amount: '', parts: [f.parts[0]!] } : { tab });
  const part = (i: number, p: Partial<Form['parts'][number]>): void => set({ parts: f.parts.map((x, n) => (n === i ? { ...x, ...p } : x)) });

  const save = (another: boolean): void => void job.run('Saving…', async () => {
    const fields = build(f, view.byId, currency);
    saved(await apply(saveId, [entry ? { do: 'entry.edit', id, rev, fields } : { do: 'entry.add', id, fields }]));
    if (entry) setDone(true);
    else await setDevice('last-account', f.account).catch(() => undefined);
    const next = { ...emptyForm(f.account), tab: f.tab, date: f.date, out: f.out };
    draft.clear({ form: next, saveId: newId(), id: newId(), rev: '' });
    say(entry ? 'Changes saved.' : 'Entry saved.');
    if (another) first.current?.focus();
    else back('/entries');
  });
  useEffect(() => {
    if (!entry) first.current?.focus({ preventScroll: true });
  }, []);

  const tabs = entry && entry.kind !== 'sort' && start.tab !== 'unsure' ? TABS.filter((t) => t.id !== 'unsure') : TABS;
  return (
    <>
      <h1 tabIndex={-1}>{entry ? 'Change entry' : 'New entry'}</h1>
      {draft.changed && !job.busy ? <p className="soft" data-draft>Not saved yet. What you typed is kept while the app is open.</p> : null}
      {old ? <div className="notice"><p>This entry has changed since you started editing it. Your typing has not been saved.</p>
        <button type="button" onClick={() => draft.clear({ form: start, saveId: newId(), id: entry.id, rev: entry.rev })}>Use the newest version</button></div> : null}
      <form onSubmit={(e) => {
        e.preventDefault();
        save(false);
      }}>
        <fieldset className="tabs"><legend className="sr">Type of entry</legend>
          {tabs.map((t) => <label key={t.id}><input type="radio" name="tab" value={t.id} checked={f.tab === t.id} onChange={() => setTab(t.id)} /><span>{t.name}</span></label>)}
        </fieldset>

        {split ? null : (
          <div className="big-money">
            <Money label={loan ? 'Total paid' : 'Amount'} name="amount" currency={currency} value={f.amount} set={(amount) => set({ amount })} ref={first} />
          </div>)}

        {f.tab === 'spend' ? <>
          {f.parts.map((p, i) => (
            <div key={i} className={split ? 'part' : ''}>
              {split ? <Money label={`Amount ${i + 1}`} name={'amount' + i} currency={currency} value={p.amount} set={(amount) => part(i, { amount })} /> : null}
              <Choose label={split ? `Category ${i + 1}` : 'Category'} name={'category' + i} value={p.account} set={(account) => part(i, { account })} options={spending(p.account)} />
              {split ? <button type="button" className="link" onClick={() => {
                const parts = f.parts.filter((_, n) => n !== i);
                set(parts.length === 1 ? { parts, amount: parts[0]!.amount } : { parts });
              }}>Remove part {i + 1}</button> : null}
            </div>
          ))}
          {split ? <p data-split-total>Total: <strong>{showMoney(total, currency)}</strong></p> : null}
          {f.parts.length < 20 ? <button type="button" className="link" onClick={() => set({ parts: [...(split ? f.parts : [{ ...f.parts[0]!, amount: f.amount }]), { account: '', amount: '' }] })}>Split with another category</button> : null}
          <Choose label={f.refund ? 'Refunded to' : 'Paid from'} name="account" value={f.account} set={(account) => set({ account })} options={money} />
          <Tick label="This is a refund" help="It reduces spending, so it is not counted as income." name="refund" on={f.refund} set={(refund) => set({ refund })} />
        </> : null}

        {f.tab === 'income' ? <>
          <Choose label="What was it for?" name="income" value={f.income} set={(income) => set({ income })} options={all((a) => a.type === 'income', f.income)} />
          <Choose label="Received in" name="account" value={f.account} set={(account) => set({ account })} options={money} />
        </> : null}

        {f.tab === 'move' ? <>
          <p className="soft">Moving your own money is not income or spending. Use this to save, invest, pay a card bill or loan, lend, or borrow.</p>
          <Choose label="From" name="account" value={f.account} set={(account) => set({ account })} options={money} help={help(view.byId.get(f.account), 'from')} />
          <Choose label="To" name="to" value={f.to} set={(x) => set({ to: x })} options={all(isMoney, f.to)} help={help(to, 'to')} />
          {loan ? <Tick label="I do not know the interest and fees yet" help="For now, the full payment will reduce the loan balance. The entry will be marked Needs details, so you can correct it later." name="unknown" on={f.costUnknown} set={(costUnknown) => set({ costUnknown })} /> : null}
          {loan && f.costUnknown ? null : <>
            <Money label={loan ? 'Interest and fees in this payment' : 'Transfer fee (optional)'} name="cost" currency={currency} value={f.cost} set={(cost) => set({ cost })}
              help={loan ? 'Check your loan statement. Type 0 if there were none. The rest will reduce the loan.' : 'This is paid on top of the amount above.'} />
            {f.cost.trim() && readMoney(f.cost, currency, true) !== 0 ? <Choose label={loan ? 'Category for interest and fees' : 'Category for the fee'} name="costAccount" value={f.costAccount} set={(costAccount) => set({ costAccount })} options={spending(f.costAccount)} /> : null}
          </>}
        </> : null}

        {f.tab === 'unsure' ? <>
          <p className="soft">Use this if you do not know the reason yet. Your balance will be right, but it will not be counted as income or spending until you choose a reason.</p>
          <fieldset className="tabs two"><legend>Did the money come in or go out?</legend>
            <label><input type="radio" name="out" checked={!f.out} onChange={() => set({ out: false })} /><span>Came in</span></label>
            <label><input type="radio" name="out" checked={f.out} onChange={() => set({ out: true })} /><span>Went out</span></label>
          </fieldset>
          <Choose label="Account" name="account" value={f.account} set={(account) => set({ account })} options={money} />
        </> : null}

        <div className="grid">
          <When name="date" value={f.date} set={(date) => set({ date })} />
          <Text label="Shop, person or company (optional)" name="payee" value={f.payee} set={(payee) => set({ payee })} />
        </div>
        <Text label="Note (optional)" name="note" maxLength={500} value={f.note} set={(note) => set({ note })} />

        <Busy text={job.busy} /><Problem text={job.problem} />
        <div className="row save">
          <button className="main" disabled={!!job.busy || old}>Save</button>
          {entry ? null : <button type="button" disabled={!!job.busy} onClick={() => save(true)}>Save and add another</button>}
          <button type="button" disabled={!!job.busy} onClick={() => {
            draft.clear();
            back('/entries');
          }}>Cancel</button>
        </div>
      </form>
      {entry ? <div className="after"><TrashEntry entry={entry} after={() => draft.clear()} /></div> : null}
    </>
  );
}

function help(a: Account | undefined, side: 'from' | 'to'): string {
  if (!a) return '';
  if (a.type === 'card' && side === 'to') return 'This pays the card bill. What you bought was already counted as spending.';
  if (a.type === 'lent') return side === 'to' ? 'This raises how much this person owes you.' : 'This is money this person paid back.';
  if (a.type === 'borrowed') return side === 'to' ? 'This is money you paid back.' : 'This raises how much you owe this person.';
  if (a.type === 'loan') return side === 'from' ? 'This is new loan money. It raises what you owe.' : '';
  if (a.type === 'advance') return side === 'from' ? 'This is a new advance. It is not income until you earn it.' : 'This is an advance you paid back.';
  return a.locked && groupOf(a.type) === 'own' ? 'This money is locked, so it is not shown as ready to spend.' : '';
}
