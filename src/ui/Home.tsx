import { ArrowRight, CircleHelp, Plus } from 'lucide-react';
import { useState } from 'react';
import { addDays, type ExtraOf } from '../core/extras';
import { showDate, showMoney, today } from '../core/money';
import { listBills, listEntries, overview, type Overview } from '../core/read';
import { useBackupNews } from './Backup';
import { Rows } from './Entries';
import { Amount, count, useData } from './kit';
import { barText, loadBudgets, loadGoals, MonthBar } from './Plans';

export default function Home({ view }: { view: Overview }) {
  const { currency } = view.settings;
  const news = useBackupNews();
  const now = today().slice(0, 7);
  const [month, setMonth] = useState(now);
  const other = useData(() => overview(month), [month]);
  const latest = useData(() => listEntries(5), []);
  const day = today();
  const bills = view.extras.filter((x): x is ExtraOf<'repeat'> => x.kind === 'repeat' && x.data.every !== 'none');
  const first = bills.reduce((d, b) => (b.data.start < d ? b.data.start : d), day);
  const dates = useData(async () => (bills.length ? (await listBills(first, addDays(day, 14))).filter((b) => b.status === 'open' || b.status === 'part') : []), [view, first, day]);
  const late = (dates ?? []).filter((b) => b.date < day).length;
  const soon = (dates ?? []).filter((b) => b.date >= day).slice(0, 3);
  const budgets = useData(() => loadBudgets(view, now), [view, now]);
  const near = budgets ? [...(budgets.all ? [budgets.all] : []), ...budgets.spend].filter((b) => b.left < 0 || b.warn).sort((a, b) => a.left - b.left).slice(0, 4) : [];
  const goals = loadGoals(view).filter((g) => g.saved < g.goal.data.target).slice(0, 3);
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

      {late ? <a className="notice news urgent" href="#/bills" data-late={late}><span>{count(late, 'bill date has', 'bill dates have')} passed and {late === 1 ? 'is' : 'are'} not marked</span><ArrowRight size={18} aria-hidden="true" /></a> : null}
      {near.length ? (
        <section aria-labelledby="h-near"><div className="head"><h2 id="h-near">Watch these budgets</h2><a href="#/budgets">All budgets</a></div>
          <ul className="plain">{near.map((r) => <li key={r.plan.account} data-near={r.account?.name ?? 'All spending'}><strong>{r.account?.name ?? 'All spending'}</strong>: <span className={r.left < 0 ? 'over' : 'near'}>{barText(r, 'spend', currency)}</span></li>)}</ul>
        </section>
      ) : null}
      {soon.length ? (
        <section aria-labelledby="h-soon"><div className="head"><h2 id="h-soon">Coming up</h2><a href="#/bills">All bills</a></div>
          <ul className="plain">{soon.map((b) => <li key={b.repeat.id + b.date} className="between" data-soon={b.date}><span>{b.repeat.data.name}<small>{showDate(b.date)}{b.date === day ? ' (today)' : ''}</small></span><Amount n={Math.max(0, b.amount - b.paid)} currency={currency} /></li>)}</ul>
        </section>
      ) : null}

      <section aria-labelledby="h-month">
        <MonthBar month={month} set={setMonth} id="h-month" />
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

      {goals.length ? (
        <section aria-labelledby="h-goals"><div className="head"><h2 id="h-goals">Goals</h2><a href="#/goals">All goals</a></div>
          <ul className="bars">{goals.map((g) => <li key={g.goal.id}><a href={'#/goal/' + g.goal.id}><span>{g.goal.data.name}</span><span>{Math.floor((g.saved / g.goal.data.target) * 100)}%</span></a><progress max={1} value={g.saved / g.goal.data.target} aria-hidden="true" /></li>)}</ul>
        </section>
      ) : null}

      <section className="bare" aria-labelledby="h-last">
        <div className="head"><h2 id="h-last">Latest entries</h2>{latest?.entries.length ? <a href="#/entries">See all</a> : null}</div>
        {latest && !latest.entries.length ? <div className="empty"><p>Your accounts are ready. Add something you spent or received.</p><a className="button main" href="#/new"><Plus size={18} aria-hidden="true" /> Add your first entry</a></div> : null}
        {latest ? <Rows entries={latest.entries} view={view} /> : null}
      </section>
    </>
  );
}
