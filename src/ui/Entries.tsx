/* The list of entries, with search and filters. */
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CircleHelp, Flag, Search, type LucideIcon } from 'lucide-react';
import { useDeferredValue, useMemo, useState, type KeyboardEvent } from 'react';
import type { ExtraOf } from '../core/extras';
import { groupOf, KINDS, OPENING, SORT, type Entry, type Kind } from '../core/model';
import { readMoney, showDate, today } from '../core/money';
import { entriesBetween, listEntries, usedWords, type Filter, type Overview } from '../core/read';
import { totalOf } from '../core/reports';
import { choices, describe, isMoney, KIND_NAMES, shown } from './entry';
import { colourFor, iconFor } from './icons';
import { Amount, Choose, count, Field, go, Money, Tick, useData, useWide, When } from './kit';
import { moveMonth } from './Plans';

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

/* With totals, each day also shows its income and spending. The last day is left out if more of it may follow. */
export function Rows({ entries, view, account = '', totals = false, more = false }: { entries: Entry[]; view: Overview; account?: string; totals?: boolean; more?: boolean }) {
  const days: { date: string; items: Entry[] }[] = [];
  for (const e of entries) {
    if (days.at(-1)?.date === e.date) days.at(-1)!.items.push(e);
    else days.push({ date: e.date, items: [e] });
  }
  const now = today();
  return days.map((d, at) => {
    const show = totals && !(more && at === days.length - 1);
    const income = show ? totalOf(d.items, view.byId, 'income') : 0;
    const spent = show ? totalOf(d.items, view.byId, 'expense') : 0;
    return (
    <div key={d.date} className="day">
      <div className="day-head"><h3>{showDate(d.date)}{d.date === now ? ' (today)' : d.date > now ? ' (later date)' : ''}</h3>
        {income || spent ? <p>{income ? <Amount n={income} currency={view.settings.currency} tone="in" sign /> : null}{spent ? <Amount n={0 - spent} currency={view.settings.currency} sign /> : null}</p> : null}</div>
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
    );
  });
}

/* Up and Down move between rows. */
function moveRow(e: KeyboardEvent<HTMLTableSectionElement>): void {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const here = (e.target as Element).closest('tr');
  const next = e.key === 'ArrowDown' ? here?.nextElementSibling : here?.previousElementSibling;
  const link = next?.querySelector('a');
  if (!link) return;
  e.preventDefault();
  link.focus();
}

/* The computer version. An account's table also shows the balance after each entry, like a passbook. */
function EntryTable({ entries, view, account, open, balances }: { entries: Entry[]; view: Overview; account: string; open: string; balances: boolean }) {
  const { currency } = view.settings;
  const name = (id: string): string => view.byId.get(id)?.name ?? '';
  const a = view.byId.get(account);
  const all = !!a && balances && isMoney(a) && a.type !== 'investment' && a.type !== 'thing';
  const now = today();
  let left = a ? shown(a, view.balances.get(a.id) ?? 0) : 0;
  return (
    <div className="table-box"><table className={'entries' + (account ? ' passbook' : '')}>
      <thead><tr><th scope="col">Date</th><th scope="col">Details</th><th scope="col" className="col-cat">Category</th><th scope="col" className="col-acc">{account ? 'Other account' : 'Account'}</th><th scope="col" className="num">Amount</th>{all ? <th scope="col" className="num">Balance</th> : null}</tr></thead>
      <tbody onKeyDown={moveRow}>{entries.map((e) => {
        const s = describe(e, view.byId, account);
        const [Icon, colour] = iconOf(e, view, s.tone);
        const href = e.kind === 'opening' && e.lines.length === 2 ? `#/account/${e.accounts.find((x) => x !== OPENING)}/edit` : `#/entry/${e.id}`;
        const part = (money: boolean, sign: number): string => e.lines.filter((l) => {
          const x = view.byId.get(l.account);
          return !!x && isMoney(x) === money && l.account !== account && (!sign || Math.sign(l.value) === sign);
        }).map((l) => name(l.account)).join(', ');
        const from = part(true, -1);
        const to = part(true, 1);
        const after = left;
        left -= s.amount;
        return (
          <tr key={e.id} data-entry={e.id} aria-current={e.id === open || undefined} onClick={(x) => (x.target as Element).closest('a') || go(href.slice(1))}>
            <td className="nowrap">{showDate(e.date)}{e.date > now ? <small>Later date</small> : null}</td>
            <td><div className="cell"><span className={'badge ' + colour}><Icon size={18} aria-hidden="true" /></span><span className="text"><a href={href}>{s.title}</a>{e.note || e.who ? <small>{[e.note, e.who].filter(Boolean).join(' · ')}</small> : null}
              {s.tag || e.tags.length ? <span className="tags">{s.tag ? <em className="tag">{s.tag}</em> : null}{e.tags.map((t) => <em key={t} className="tag quiet">{t}</em>)}</span> : null}</span></div></td>
            <td className="col-cat">{part(false, 0) || KIND_NAMES[e.kind]}</td>
            <td className="col-acc">{from && to ? `${from} → ${to}` : from || to || '–'}</td>
            <td className="num"><Amount n={s.amount} currency={currency} tone={account ? (s.amount > 0 ? 'in' : '') : s.tone} sign={account ? true : s.tone === 'in'} /></td>
            {all ? <td className="num"><Amount n={after} currency={currency} /></td> : null}
          </tr>
        );
      })}</tbody>
    </table></div>
  );
}

const PAGE = 50;
const NONE: Filter = {};

export function EntryList({ view, account = '', search = '', filter = NONE, open = '', passbook = false }: { view: Overview; account?: string; search?: string; filter?: Filter; open?: string; passbook?: boolean }) {
  const isWide = useWide();
  const [limit, setLimit] = useState(PAGE);
  const words = useDeferredValue(search);
  const found = useData(() => listEntries(limit, words, account, view.byId, filter), [limit, words, account, view, filter]);
  if (!found) return <p className="opening">Opening…</p>;
  if (!found.entries.length) return <p className="empty">{words.trim() || Object.keys(filter).length ? 'No entries match your search.' : 'No entries yet.'}</p>;
  return (
    <>
      {isWide ? <EntryTable entries={found.entries} view={view} account={account} open={open} balances={passbook} /> : <Rows entries={found.entries} view={view} account={account} totals={!account && !words.trim() && !Object.keys(filter).some((k) => k !== 'from' && k !== 'to')} more={found.more} />}
      {found.more ? <button type="button" onClick={() => setLimit(limit + PAGE)}>Show more</button> : <p className="soft end">{count(found.entries.length, 'entry', 'entries')} shown. That is all.</p>}
    </>
  );
}

const QUICK: [string, string, Kind[]][] = [
  ['', 'All', []], ['out', 'Spending', ['expense', 'refund', 'write-off']], ['in', 'Income', ['income', 'salary', 'benefit', 'advance-earned']],
  ['move', 'Transfers', ['transfer', 'loan-payment', 'advance-in', 'advance-back', 'lend', 'lent-back', 'borrow']],
];
type Typed = { quick: string; from: string; to: string; kind: string; account: string; tag: string; who: string; least: string; most: string; needs: boolean };
const EMPTY: Typed = { quick: '', from: '', to: '', kind: '', account: '', tag: '', who: '', least: '', most: '', needs: false };

/* beside is true when an entry is open next to this list on a computer. */
export function EntriesPage({ view, account, beside = false, open = '', ask }: { view: Overview; account: string; beside?: boolean; open?: string; ask?: URLSearchParams }) {
  const isWide = useWide();
  const [search, setSearch] = useState(ask?.get('find') ?? '');
  const [t, setT] = useState<Typed>({ ...EMPTY, from: ask?.get('from') ?? '', to: ask?.get('to') ?? '', account: ask?.get('in') ?? '' });
  const set = (p: Partial<Typed>): void => setT({ ...t, ...p });
  const { currency } = view.settings;
  const used = useData(usedWords, []);
  const sort = account === SORT;
  const least = t.least.trim() ? readMoney(t.least, currency, true) : undefined;
  const most = t.most.trim() ? readMoney(t.most, currency, true) : undefined;
  const filter = useMemo<Filter>(() => ({
    ...(t.from && { from: t.from }), ...(t.to && { to: t.to }), ...(t.kind ? { kinds: [t.kind] } : t.quick && { kinds: QUICK.find(([id]) => id === t.quick)![2] }), ...(t.tag && { tag: t.tag }), ...(t.who && { who: t.who }),
    ...(typeof least === 'number' && { least }), ...(typeof most === 'number' && { most }), ...(t.needs && { needsDetails: true }),
  }), [t, least, most]);
  const on = Object.keys(filter).length + (t.account ? 1 : 0) - (t.quick && !t.kind ? 1 : 0);
  const period = useData(async () => (t.from && t.to && t.from <= t.to && !sort ? entriesBetween(t.from, t.to) : null), [t.from, t.to, sort]);
  const month = today().slice(0, 7);
  const last = moveMonth(month, -1);
  const range = (m: string): [string, string] => [m + '-01', `${m}-${new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate()}`];
  const times: [string, string, string][] = [['All dates', '', ''], ['This month', ...range(month)], ['Last month', ...range(last)]];
  return (
    <>
      <div className="head">{beside ? <h2 className="page-name">{sort ? 'To sort' : 'Entries'}</h2> : <h1 tabIndex={-1}>{sort ? 'To sort' : 'Entries'}</h1>}{beside ? null : <a className="button main" href="#/new">Add entry</a>}</div>
      {sort ? <p className="lead">These do not have a reason yet, so they are not counted as income or spending. Open each one and choose what it was for.</p> : <>
        <label className="search"><Search size={20} aria-hidden="true" /><span className="sr">Search entries</span>
          <input type="search" name="search" placeholder={isWide ? 'Search name, note, tag or account (Ctrl+K)' : 'Search name, note, tag or account'} aria-keyshortcuts="Control+K" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <div className="filter-row"><fieldset className="chips kinds-row"><legend className="sr">Type</legend>{QUICK.map(([id, text]) => <label key={id}><input type="radio" name="fquick" value={id} checked={t.quick === id && !t.kind} onChange={() => set({ quick: id, kind: '' })} /><span>{text}</span></label>)}</fieldset>
        <fieldset className="chips times"><legend className="sr">Dates</legend>{times.map(([text, from, to]) => <label key={text}><input type="radio" name="ftime" checked={t.from === from && t.to === to} onChange={() => set({ from, to })} /><span>{text}</span></label>)}</fieldset></div>
        {period ? <dl className="period" data-period><div><dt>Income</dt><dd><Amount n={totalOf(period, view.byId, 'income')} currency={currency} /></dd></div><div><dt>Spending</dt><dd><Amount n={totalOf(period, view.byId, 'expense')} currency={currency} /></dd></div>
          <div><dt>Left</dt><dd><Amount n={totalOf(period, view.byId, 'income') - totalOf(period, view.byId, 'expense')} currency={currency} /></dd></div></dl> : null}
        {period ? <p className="help period-note">Totals for all entries from {showDate(t.from)} to {showDate(t.to)}.</p> : null}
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
          {on ? <button type="button" onClick={() => setT({ ...EMPTY, quick: t.quick })}>Clear filters</button> : null}
        </details>
      </>}
      <h2 className="sr">List of entries</h2>
      <EntryList key={JSON.stringify(filter) + t.account} view={view} account={sort ? SORT : t.account} search={search} filter={sort ? NONE : filter} open={open} />
    </>
  );
}
