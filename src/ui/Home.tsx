import { ArrowRight, ChevronLeft, ChevronRight, CircleHelp, Plus } from 'lucide-react';
import { useState } from 'react';
import { showMoney, today } from '../core/money';
import { listEntries, overview, type Overview } from '../core/read';
import { useBackupNews } from './Backup';
import { Rows } from './Entries';
import { Amount, count, useData } from './kit';

const monthName = (m: string): string => new Date(m + '-15T12:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
function moveMonth(m: string, by: number): string {
  const n = Number(m.slice(0, 4)) * 12 + Number(m.slice(5)) - 1 + by;
  return `${String(Math.floor(n / 12)).padStart(4, '0')}-${String((n % 12) + 1).padStart(2, '0')}`;
}

export default function Home({ view }: { view: Overview }) {
  const { currency } = view.settings;
  const news = useBackupNews();
  const now = today().slice(0, 7);
  const [month, setMonth] = useState(now);
  const other = useData(() => overview(month), [month]);
  const latest = useData(() => listEntries(5), []);
  const m = other?.month === month ? other : null;
  const top = m ? m.accounts.filter((a) => a.type === 'expense').map((a) => ({ a, n: m.inMonth.get(a.id) ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n) : [];
  const left = m ? m.income - m.spending : 0;
  return (
    <>
      <h1 tabIndex={-1} className="sr">{view.settings.name}</h1>
      <section className="hero" aria-labelledby="h-net">
        <h2 id="h-net">What you own, minus what you owe</h2>
        <p className="huge" data-net={view.net}><Amount n={view.net} currency={currency} /></p>
        <dl>
          <div><dt>Ready to spend</dt><dd data-ready={view.ready}><Amount n={view.ready} currency={currency} /></dd></div>
          <div><dt>You own</dt><dd><Amount n={view.own} currency={currency} /></dd></div>
          <div><dt>You owe</dt><dd><Amount n={view.owe} currency={currency} /></dd></div>
        </dl>
      </section>

      {news ? <p className={'notice news' + (news.urgent ? ' urgent' : '')} data-news><span>{news.text}</span> <a href="#/backup">Open Backup</a></p> : null}
      {view.toSort ? <a className="notice news" href="#/entries?account=sys-sort" data-sort={view.toSort}><CircleHelp size={20} aria-hidden="true" /><span>{count(view.toSort, 'entry needs', 'entries need')} a reason</span><ArrowRight size={18} aria-hidden="true" /></a> : null}

      <section aria-labelledby="h-month">
        <div className="month">
          <button type="button" className="icon" aria-label="Month before" disabled={month <= '1900-01'} onClick={() => setMonth(moveMonth(month, -1))}><ChevronLeft size={20} aria-hidden="true" /></button>
          <h2 id="h-month" aria-live="polite">{monthName(month)}</h2>
          <button type="button" className="icon" aria-label="Next month" disabled={month >= '2199-12'} onClick={() => setMonth(moveMonth(month, 1))}><ChevronRight size={20} aria-hidden="true" /></button>
        </div>
        {m ? <>
          <dl className="three" data-month={month}>
            <div><dt>Income</dt><dd data-income={m.income}><Amount n={m.income} currency={currency} /></dd></div>
            <div><dt>Spending</dt><dd data-spending={m.spending}><Amount n={m.spending} currency={currency} /></dd></div>
            <div><dt>{left < 0 ? 'Spent above income' : 'Income left'}</dt><dd><Amount n={Math.abs(left)} currency={currency} /></dd></div>
          </dl>
          {m.benefits ? <p className="soft">Your employer also paid {showMoney(m.benefits, currency)}. It is not part of your take-home pay.</p> : null}
          {top.length ? <>
            <h3>Most spending</h3>
            <ul className="bars">{top.slice(0, 5).map((x) => (
              <li key={x.a.id}><a href={'#/account/' + x.a.id}><span>{x.a.name}</span><Amount n={x.n} currency={currency} /></a>
                <progress max={top[0]!.n} value={x.n} aria-hidden="true" /></li>))}</ul>
          </> : <p className="soft">No spending this month.</p>}
        </> : <p className="opening">Opening…</p>}
      </section>

      <section className="bare" aria-labelledby="h-last">
        <div className="head"><h2 id="h-last">Latest entries</h2>{latest?.entries.length ? <a href="#/entries">See all</a> : null}</div>
        {latest && !latest.entries.length ? <div className="empty"><p>Your accounts are ready. Add something you spent or received.</p><a className="button main" href="#/new"><Plus size={18} aria-hidden="true" /> Add your first entry</a></div> : null}
        {latest ? <Rows entries={latest.entries} view={view} /> : null}
      </section>
    </>
  );
}
