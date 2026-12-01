/* The list of entries, with search and filters. */
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CircleHelp, Flag, Search, type LucideIcon } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import type { ExtraOf } from '../core/extras';
import { groupOf, KINDS, OPENING, SORT, type Entry, type Kind } from '../core/model';
import { readMoney, showDate, today } from '../core/money';
import { listEntries, usedWords, type Filter, type Overview } from '../core/read';
import { choices, describe, KIND_NAMES } from './entry';
import { colourFor, iconFor } from './icons';
import { Amount, Choose, count, Field, Money, Tick, useData, When } from './kit';

const ICONS: Record<string, LucideIcon> = { in: ArrowDownLeft, out: ArrowUpRight, move: ArrowLeftRight, sort: CircleHelp, opening: Flag };

/* Uses the payee's icon first, then the category's, then a plain arrow. */
function iconOf(e: Entry, view: Overview, tone: string): [LucideIcon, string] {
  if (e.kind === 'sort' || e.kind === 'opening') return [ICONS[e.kind]!, e.kind === 'sort' ? 'sort' : 'c8'];
  const key = 'payee|' + e.payee.trim().toLowerCase();
  const known = e.payee ? view.extras.find((x): x is ExtraOf<'payee'> => x.kind === 'payee' && x.key === key)?.data.from : '';
  if (known) return [iconFor(known), colourFor(known)];
  for (const l of e.lines) {
    const a = view.byId.get(l.account);
    if (a?.from && ['expense', 'income'].includes(groupOf(a.type))) return [iconFor(a.from, a.type), colourFor(a.from, a.type)];
  }
  return [ICONS[tone]!, tone === 'in' ? 'c5' : tone === 'move' ? 'c1' : 'c8'];
}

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
          const [Icon, colour] = iconOf(e, view, s.tone);
          return (
            <li key={e.id}>
              <a className="item" href={e.kind === 'opening' && e.lines.length === 2 ? `#/account/${e.accounts.find((x) => x !== OPENING)}/edit` : `#/entry/${e.id}`} data-entry={e.id}>
                <span className={'badge ' + colour}><Icon size={20} aria-hidden="true" /></span>
                <span className="text"><strong>{s.title}</strong><small>{s.sub}{e.note ? ` · ${e.note}` : ''}{e.who ? ` · ${e.who}` : ''}</small>
                  {s.tag || e.tags.length ? <span className="tags">{s.tag ? <em className="tag">{s.tag}</em> : null}{e.tags.map((t) => <em key={t} className="tag quiet">{t}</em>)}</span> : null}</span>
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
const NONE: Filter = {};

export function EntryList({ view, account = '', search = '', filter = NONE }: { view: Overview; account?: string; search?: string; filter?: Filter }) {
  const [limit, setLimit] = useState(PAGE);
  const words = useDeferredValue(search);
  const found = useData(() => listEntries(limit, words, account, view.byId, filter), [limit, words, account, view, filter]);
  if (!found) return <p className="opening">Opening…</p>;
  if (!found.entries.length) return <p className="empty">{words.trim() || Object.keys(filter).length ? 'No entries match your search.' : 'No entries yet.'}</p>;
  return (
    <>
      <Rows entries={found.entries} view={view} account={account} />
      {found.more ? <button type="button" onClick={() => setLimit(limit + PAGE)}>Show more</button> : <p className="soft end">{count(found.entries.length, 'entry', 'entries')} shown. That is all.</p>}
    </>
  );
}

type Typed = { from: string; to: string; kind: string; account: string; tag: string; who: string; least: string; most: string; needs: boolean };
const EMPTY: Typed = { from: '', to: '', kind: '', account: '', tag: '', who: '', least: '', most: '', needs: false };

export function EntriesPage({ view, account }: { view: Overview; account: string }) {
  const [search, setSearch] = useState('');
  const [t, setT] = useState(EMPTY);
  const set = (p: Partial<Typed>): void => setT({ ...t, ...p });
  const { currency } = view.settings;
  const used = useData(usedWords, []);
  const sort = account === SORT;
  const least = t.least.trim() ? readMoney(t.least, currency, true) : undefined;
  const most = t.most.trim() ? readMoney(t.most, currency, true) : undefined;
  const filter = useMemo<Filter>(() => ({
    ...(t.from && { from: t.from }), ...(t.to && { to: t.to }), ...(t.kind && { kinds: [t.kind] }), ...(t.tag && { tag: t.tag }), ...(t.who && { who: t.who }),
    ...(typeof least === 'number' && { least }), ...(typeof most === 'number' && { most }), ...(t.needs && { needsDetails: true }),
  }), [t, least, most]);
  const on = Object.keys(filter).length + (t.account ? 1 : 0);
  return (
    <>
      <div className="head"><h1 tabIndex={-1}>{sort ? 'To sort' : 'Entries'}</h1><a className="button main" href="#/new">Add entry</a></div>
      {sort ? <p className="lead">These do not have a reason yet, so they are not counted as income or spending. Open each one and choose what it was for.</p> : <>
        <label className="search"><Search size={20} aria-hidden="true" /><span className="sr">Search entries</span>
          <input type="search" name="search" placeholder="Search name, note, tag or account" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <details className="more filters"><summary>Filters{on ? ` (${on} used)` : ''}</summary>
          <div className="grid">
            <When label="From date" name="ffrom" required={false} value={t.from} set={(from) => set({ from })} />
            <When label="To date" name="fto" required={false} value={t.to} set={(to) => set({ to })} />
            <Choose label="Account or category" name="faccount" empty="All" value={t.account} set={(x) => set({ account: x })} options={choices(view.accounts, (a) => groupOf(a.type) !== 'system', t.account)} />
            <Field label="Type of entry">{(id) => <select id={id} name="fkind" value={t.kind} onChange={(e) => set({ kind: e.target.value })}><option value="">All</option>{KINDS.map((k: Kind) => <option key={k} value={k}>{KIND_NAMES[k]}</option>)}</select>}</Field>
            <Money label="Lowest amount" name="fleast" currency={currency} value={t.least} set={(x) => set({ least: x })} />
            <Money label="Highest amount" name="fmost" currency={currency} value={t.most} set={(x) => set({ most: x })} />
            <Field label="Tag">{(id) => <select id={id} name="ftag" value={t.tag} onChange={(e) => set({ tag: e.target.value })}><option value="">All</option>{(used?.tags ?? []).map((x) => <option key={x}>{x}</option>)}</select>}</Field>
            <Field label="Who paid or received it">{(id) => <select id={id} name="fwho" value={t.who} onChange={(e) => set({ who: e.target.value })}><option value="">Anyone</option>{(used?.who ?? []).map((x) => <option key={x}>{x}</option>)}</select>}</Field>
          </div>
          <Tick name="fneeds" label="Only entries that need details" on={t.needs} set={(needs) => set({ needs })} />
          {least === null || most === null ? <p className="problem" role="alert">Type the amount as a number, such as 1,250.</p> : null}
          {on ? <button type="button" onClick={() => setT(EMPTY)}>Clear filters</button> : null}
        </details>
      </>}
      <h2 className="sr">List of entries</h2>
      <EntryList key={JSON.stringify(filter) + t.account} view={view} account={sort ? SORT : t.account} search={search} filter={sort ? NONE : filter} />
    </>
  );
}
