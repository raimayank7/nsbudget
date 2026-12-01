/* Opens the budget: one window, then the PIN if there is one, then setup or the main screens. */
import { Archive, CalendarDays, ChartNoAxesColumn, ChartPie, Contact, HandCoins, History, House, List, Menu, Plus, Repeat, Settings as Gear, Tags, Target, Trash2, WalletMinimal, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { offlineState, onOffline, useUpdate } from '../../shared/offline';
import { startAutoCopies } from '../backup/service';
import { getDevice, hasBudget, setDevice } from '../core/db';
import { hidden, setHidden, today } from '../core/money';
import { getPin } from '../core/pin';
import { overview, type Overview } from '../core/read';
import { holdLock } from '../lock';
import { AccountForm, AccountPage, AccountsPage } from './Accounts';
import Backup, { folderProblem } from './Backup';
import { BillForm, BillsPage } from './Bills';
import { CalendarPage } from './Calendar';
import { DebtPage, DebtsPage } from './Debts';
import { EntriesPage } from './Entries';
import { EditEntry, NewEntry } from './EntryForm';
import Home from './Home';
import { go, Messages, refresh, say, swap, useData, useRoute, useWide, type Route } from './kit';
import { ListsPage } from './Lists';
import { NamesPage } from './Names';
import { LockScreen, watchLock } from './Pin';
import { BudgetForm, BudgetsPage, GoalForm, GoalsPage } from './Plans';
import { HistoryPage, TrashPage } from './Records';
import { ReportsPage } from './Reports';
import { MorePage, SettingsPage } from './Settings';
import Setup from './Setup';

type Stage = 'opening' | 'other' | 'lost' | 'failed' | 'ready';

const Stop = ({ title, text }: { title: string; text: string }) => (
  <main className="lock"><h1>{title}</h1><p>{text}</p><button type="button" className="main" onClick={() => location.reload()}>Try again</button></main>
);

export default function App() {
  const [stage, setStage] = useState<Stage>('opening');
  const [locked, setLocked] = useState(false);
  /* Nothing from the budget is loaded until the first unlock. */
  const [opened, setOpened] = useState(false);
  const [covered, setCovered] = useState(false);

  useEffect(() => {
    void (async () => {
      if (!(await holdLock(() => setStage('lost')))) return setStage('other');
      try {
        const pin = await getPin();
        setHidden((await getDevice<boolean>('hide-amounts')) === true);
        setLocked(!!pin);
        setOpened(!pin);
        setStage('ready');
      } catch {
        setStage('failed');
      }
    })();
  }, []);
  const was = useRef<HTMLElement | null>(null);
  useEffect(() => (stage === 'ready' ? watchLock(() => {
    if (document.activeElement instanceof HTMLElement && !document.querySelector('[data-locked]')) was.current = document.activeElement;
    /* An open list is in front of everything else, so it must close before the app is locked. */
    document.querySelectorAll('dialog').forEach((d) => d.close());
    setLocked(true);
  }, setCovered) : undefined), [stage]);
  /* Goes back to where the person was typing. */
  useEffect(() => {
    if (locked || !opened) return;
    const to = was.current && was.current !== document.body && was.current.isConnected ? was.current : document.querySelector<HTMLElement>('h1');
    if (was.current) to?.focus({ preventScroll: true });
    was.current = null;
  }, [locked, opened]);

  if (stage === 'opening') return <p className="opening">Opening NSBudget…</p>;
  if (stage === 'other') return <Stop title="NSBudget is already open" text="NSBudget is open in another window, or this browser cannot keep it to one window. Close the other window or update your browser, then try again." />;
  if (stage === 'lost') return <Stop title="Open NSBudget again" text="This window can no longer make changes safely. Everything you saved is still here." />;
  if (stage === 'failed') return <Stop title="Your budget could not be opened" text="Nothing was removed. Close the app and open it again. If this keeps happening, check for free storage and update the browser and NSBudget. Do not clear the browser's data." />;
  return (
    <>
      {locked ? <LockScreen open={(note) => {
        setOpened(true);
        setLocked(false);
        if (note) say(note);
      }} /> : null}
      {/* What was typed stays on the page while it is locked, but it cannot be seen or used. */}
      {opened ? <div hidden={locked} inert={locked}><Main /></div> : null}
      {covered && !locked ? <div className="cover" data-cover><p>NSBudget</p></div> : null}
      {locked ? null : <Messages />}
    </>
  );
}

function Main() {
  const [setup, setSetup] = useState(false);
  const [mask, setMask] = useState(hidden);
  const has = useData(hasBudget, []);
  useEffect(() => {
    if (has === false) setSetup(true);
  }, [has]);
  /* Setup stays open until its last step, even after the budget has been made. */
  if (has === undefined) return <p className="opening">Opening your budget…</p>;
  if (setup || !has) {
    return <Setup done={() => {
      location.replace('#/');
      setSetup(false);
    }} />;
  }
  /* Every amount is drawn again when they are hidden or shown. Typed text is kept. */
  return <Shell key={String(mask)} hide={(on) => {
    setHidden(on);
    setMask(on);
    void setDevice('hide-amounts', on || null).catch(() => undefined);
    setTimeout(() => document.querySelector<HTMLElement>('[data-hide]')?.focus(), 200);
  }} />;
}

const NAV: [string, string, LucideIcon][] = [['/', 'Home', House], ['/entries', 'Entries', List], ['/reports', 'Reports', ChartNoAxesColumn], ['/accounts', 'Accounts', WalletMinimal], ['/more', 'More', Menu]];
const SIDE: [string, [string, string, LucideIcon][]][] = [['Your money', [['/', 'Home', House], ['/entries', 'Entries', List], ['/accounts', 'Accounts', WalletMinimal], ['/reports', 'Reports', ChartNoAxesColumn], ['/calendar', 'Calendar', CalendarDays]]],
  ['Plan', [['/budgets', 'Budgets', ChartPie], ['/bills', 'Bills', Repeat], ['/goals', 'Goals', Target], ['/debts', 'Loans and lending', HandCoins]]],
  ['Manage', [['/categories', 'Categories', Tags], ['/names', 'Shops and people', Contact], ['/backup', 'Backup', Archive], ['/history', 'History', History], ['/trash', 'Trash', Trash2], ['/settings', 'Settings', Gear]]]];

function section(r: Route): string {
  if (r.page === 'new' || r.page === 'entry') return '/entries';
  if (r.page === 'account' || r.page === 'add-account' || r.page === 'lists') return '/accounts';
  const parent: Record<string, string> = { budget: '/budgets', bill: '/bills', goal: '/goals', debt: '/debts' };
  if (Object.hasOwn(parent, r.page)) return parent[r.page]!;
  return '/' + r.page;
}

const TITLES: Record<string, string> = {
  '': 'Home', entries: 'Entries', new: 'New entry', entry: 'Entry', accounts: 'Accounts', categories: 'Categories', account: 'Account', 'add-account': 'Add account or category',
  lists: 'Add from the lists', budgets: 'Budgets', budget: 'Budget', reports: 'Reports', bills: 'Bills', bill: 'Bill', calendar: 'Calendar', goals: 'Goals', goal: 'Goal', debts: 'Loans and lending', debt: 'Debt thread', names: 'Shops and people',
  more: 'More', backup: 'Backup', history: 'History', trash: 'Trash', settings: 'Settings',
};

function Page({ route: r, view, hide }: { route: Route; view: Overview; hide: (on: boolean) => void }) {
  switch (r.page) {
    case '': return <Home view={view} hide={hide} />;
    case 'reports': return <ReportsPage view={view} ask={r.ask} />;
    case 'entries': return <EntriesPage view={view} account={r.ask.get('account') ?? ''} ask={r.ask} />;
    case 'new': return <NewEntry view={view} account={r.ask.get('account') ?? ''} what={r.ask.get('what') ?? ''} use={r.ask.get('use') ?? ''} date={r.ask.get('date') ?? ''} tab={r.ask.get('tab') ?? ''} copy={r.ask.get('copy') ?? ''} />;
    case 'entry': return <EditEntry view={view} id={r.id} />;
    case 'accounts': return <AccountsPage view={view} categories={false} />;
    case 'categories': return <AccountsPage view={view} categories />;
    case 'add-account': return <AccountForm view={view} id="" type={r.ask.get('type') ?? ''} />;
    case 'account': return r.more === 'edit' ? <AccountForm view={view} id={r.id} type="" /> : <AccountPage view={view} id={r.id} />;
    case 'lists': return <ListsPage view={view} list={r.ask.get('list') ?? ''} />;
    case 'budgets': return <BudgetsPage view={view} month={r.ask.get('month')} />;
    case 'budget': return <BudgetForm view={view} id={r.id} month={r.ask.get('month')} />;
    case 'bills': return <BillsPage view={view} />;
    case 'bill': return <BillForm view={view} id={r.id} account={r.ask.get('account') ?? ''} />;
    case 'calendar': return <CalendarPage view={view} month={r.ask.get('month')} day={r.ask.get('day')} />;
    case 'goals': return <GoalsPage view={view} />;
    case 'goal': return <GoalForm view={view} id={r.id} />;
    case 'debts': return <DebtsPage view={view} />;
    case 'debt': return <DebtPage view={view} id={r.id} />;
    case 'names': return <NamesPage view={view} />;
    case 'backup': return <Backup />;
    case 'history': return <HistoryPage view={view} />;
    case 'trash': return <TrashPage view={view} />;
    case 'settings': return <SettingsPage view={view} />;
    case 'more': return <MorePage />;
    default: return <><h1 tabIndex={-1}>Page not found</h1><a className="button" href="#/">Open Home</a></>;
  }
}

/* On a computer, the list stays open beside an entry or account. Its search, filters and position are kept. */
function beside(r: Route, isWide: boolean): 'entries' | 'accounts' | '' {
  if (!isWide) return '';
  if (r.page === 'entries' || r.page === 'new' || r.page === 'entry') return 'entries';
  return (r.page === 'account' && r.more !== 'edit') || r.page === 'accounts' || r.page === 'categories' ? 'accounts' : '';
}

function Workspace({ route: r, view, kind, hide }: { route: Route; view: Overview; kind: 'entries' | 'accounts'; hide: (on: boolean) => void }) {
  const panel = r.page === 'new' || r.page === 'entry' || r.page === 'account';
  const [list, setList] = useState('');
  useEffect(() => {
    if (r.page === 'entries') setList(r.ask.get('account') ?? '');
  }, [r.key]);
  const type = view.byId.get(r.id)?.type;
  const categories = r.page === 'categories' || (r.page === 'account' && (type === 'expense' || type === 'income' || type === 'benefit'));
  return (
    <div className={`workspace ${kind}${panel ? ' open' : ''}`}>
      <div className="list-pane">{kind === 'entries'
        ? <EntriesPage view={view} account={r.page === 'entries' ? r.ask.get('account') ?? '' : list} beside={panel} open={r.page === 'entry' ? r.id : ''} ask={r.ask} />
        : <AccountsPage view={view} categories={categories} open={panel ? r.id : ''} />}</div>
      {panel ? <div className="side-panel" key={r.key}><Page route={r} view={view} hide={hide} /></div> : null}
    </div>
  );
}

function Shell({ hide }: { hide: (on: boolean) => void }) {
  const route = useRoute();
  const isWide = useWide();
  const kind = beside(route, isWide);
  const view = useData(() => overview(today().slice(0, 7)), []);
  const offline = useSyncExternalStore(onOffline, offlineState);
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  const lastKind = useRef<string>('');
  const here = section(route);
  /* Ctrl+K opens the search, and Alt+N adds an entry. Neither key types a letter by itself. */
  useEffect(() => {
    const press = (e: KeyboardEvent): void => {
      if (!main.current?.offsetParent || document.querySelector('dialog[open]')) return;
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const box = document.querySelector<HTMLInputElement>('[name=search]');
        if (box) return box.select();
        go('/entries');
        setTimeout(() => document.querySelector<HTMLInputElement>('[name=search]')?.focus(), 150);
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyN') {
        e.preventDefault();
        if (location.hash !== '#/new') go('/new');
      }
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, []);
  /* Changing the month or day stays on the same page, so the focus and position are kept. */
  const pageKey = route.page === 'calendar' || route.page === 'budgets' || route.page === 'reports' ? route.page : route.key;
  /* Categories is a tab on the Accounts page. Everything else without its own button is under More. */
  const onPhone = here === '/categories' ? '/accounts' : NAV.some(([to]) => to === here) ? here : '/more';

  useEffect(() => startAutoCopies(folderProblem), []);
  /* The month may have changed while the app was out of sight or the PC was asleep. */
  useEffect(() => {
    let day = today();
    const look = (): void => {
      if (today() === day) return;
      day = today();
      refresh();
    };
    const timer = setInterval(look, 60_000);
    document.addEventListener('visibilitychange', look);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, []);
  useEffect(() => {
    document.title = `${TITLES[route.page] ?? 'Page not found'} - NSBudget`;
    if (first.current) {
      first.current = false;
      lastKind.current = kind;
      return;
    }
    if (kind && kind === lastKind.current) document.querySelector('.side-panel')?.scrollTo(0, 0);
    else scrollTo(0, 0);
    lastKind.current = kind;
    const h = main.current?.querySelector('h1');
    if (h && !main.current!.contains(document.activeElement)) h.focus({ preventScroll: true });
  }, [pageKey]);

  if (view === undefined) return <p className="opening">Opening your budget…</p>;
  if (!view) return null;
  const link = (phone: boolean) => ([to, name, Icon]: [string, string, LucideIcon]) => (
    <a key={to} href={'#' + to} aria-current={(phone ? onPhone : here) === to ? 'page' : undefined}><Icon size={22} aria-hidden="true" /><span>{name}</span></a>
  );
  return (
    <div className={'shell' + (route.page === 'new' || route.page === 'entry' ? ' typing' : '')}>
      <a className="skip" href="#main" onClick={(e) => {
        e.preventDefault();
        main.current?.focus();
      }}>Skip to content</a>
      <header className="side">
        <a className="brand" href="#/"><img src="./icon.svg" alt="" width="34" height="34" /><span><strong>NSBudget</strong><small>{view.settings.name}</small></span></a>
        <a className="button main add" href="#/new" aria-keyshortcuts="Alt+N" onClick={(e) => {
          /* One form replaces another, so Cancel goes back to the page before both. */
          if (route.page !== 'new') return;
          e.preventDefault();
          swap('/new');
        }}><Plus size={20} aria-hidden="true" /> New entry<kbd aria-hidden="true">Alt+N</kbd></a>
        <nav aria-label="Main menu" className="side-nav">{SIDE.map(([title, items]) => <div key={title} role="group" aria-label={title}><p aria-hidden="true">{title}</p>{items.map(link(false))}</div>)}</nav>
      </header>
      <main ref={main} tabIndex={-1} id="main">
        {offline.update ? <div className="notice news" data-update><span>An update is ready. Save what you are typing first.</span> <button type="button" onClick={useUpdate}>Use the update</button></div> : null}
        <div key={kind || pageKey} className={'page on-' + (route.page || 'home')}>{kind ? <Workspace route={route} view={view} kind={kind} hide={hide} /> : <Page route={route} view={view} hide={hide} />}</div>
      </main>
      <nav aria-label="Main menu" className="bottom">
        {NAV.map(link(true))}
        <a className="plus" href="#/new"><Plus size={28} aria-hidden="true" /><span className="sr">New entry</span></a>
      </nav>
    </div>
  );
}
