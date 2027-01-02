/* Opens the budget: one window, then the PIN if there is one, then setup or the main screens. */
import { Archive, Shirt, History, MonitorSmartphone, Settings as Gear, Trash2, FileUp, FileText, Plane, Repeat2, Unplug, Flame, QrCode, Gift, CalendarRange, ShoppingCart, HeartHandshake } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { startAutoCopies, startDailyCopy } from '../backup/service';
import { connectedTo, disconnect, onStatus } from '../companion/status';
import { getDevice, hasBudget, setDevice } from '../core/db';
import { dropOrphans } from '../core/files';
import { hidden, setHidden } from '../core/money';
import { getPin } from '../core/pin';
import { holdLock } from '../lock';
import { isDemo } from '../demoFlag';
import { Logo } from '../Logo';
import { CompanionFrame, isPcMode } from './PcMode';
import { AutoPage, useAutoRunner, useVersionNote } from './Auto';
import { Buddy } from './Buddy';
import Backup, { folderProblem, useBackupNews } from './Backup';
import { later, Loading, Messages, refresh, say, useData } from './kit';
import { BackupError } from '../backup/file';
import { preloadLegal } from './Legal';
import { LockScreen, watchLock } from './Pin';
import Shell, { type Site } from './Shell';
import { showOffersHere, OfferWall } from './Offers';
import { HelperAsk, RecommendPage } from './Feedback';
import { PlanningPage } from './Planning';
import { ReceivePage } from './Pay';
import { StreakPage, WardrobePage } from './Streak';
import { writeRemindList } from './remind';
import { TabEmblem } from './HelperFace';
import { helperName, onHelper, picked } from './helper';
import type { LucideIcon } from 'lucide-react';

showOffersHere();

const Setup = later(async () => (await import('./Setup')).default);
/* Batch 1 speed (owner 8 Dec 2026): screens people open now and then load when first needed, so a cheap phone opens NSBudget faster */
const ImportPage = later(async () => (await import('./Import')).ImportPage);
const SummaryPage = later(async () => (await import('./Summary')).SummaryPage);
const SettingsPage = later(async () => (await import('./Settings')).SettingsPage);
const HistoryPage = later(async () => (await import('./Records')).HistoryPage);
const HelperPage = later(async () => (await import('./HelperPage')).HelperPage);
const ReportProblemPage = later(async () => (await import('./ReportProblem')).ReportProblemPage);
const AheadPage = later(async () => (await import('./AheadPage')).AheadPage);
const ShoppingPage = later(async () => (await import('./Shopping')).ShoppingPage);
const TaxYearPage = later(async () => (await import('./TaxYear')).TaxYearPage);
/* Loaded only when someone opens it, so nothing else in NSBudget can start a connection. */
const CompanionPage = later(async () => (await import('../companion/CompanionPage')).CompanionPage, false);

const SITE: Site = {
  name: 'NSBudget',
  offers: true,
  manage: [['/ahead', 'Look ahead', CalendarRange], ['/summary', 'Month summary', FileText], ['/recurring', 'Recurring entries', Repeat2], ['/planning', 'Planning', Plane], ['/shopping', 'Shopping list', ShoppingCart], ['/streak', 'Streak and badges', Flame], ['/wardrobe', 'Wardrobe', Shirt], ['/receive', 'Receive money', QrCode], ['/offers', 'Offers', Gift], ['/recommend', 'Recommend NSBudget', HeartHandshake], ['/import', 'Import entries', FileUp], ['/backup', 'Backup', Archive], ['/companion', 'Companion', MonitorSmartphone], ['/history', 'History', History], ['/trash', 'Trash', Trash2], ['/settings', 'Settings', Gear]],
  pages: {
    backup: { title: 'Backup', draw: () => <Backup /> },
    ahead: { title: 'Look ahead', draw: (view) => <AheadPage view={view} /> },
    helper: { title: 'Helper', draw: (view) => <HelperPage view={view} /> },
    'report-problem': { title: 'Send a problem', draw: () => <ReportProblemPage /> },
    shopping: { title: 'Shopping list', draw: (view) => <ShoppingPage view={view} /> },
    taxyear: { title: 'Tax year summary', draw: (view) => <TaxYearPage view={view} /> },
    planning: { title: 'Planning', draw: (view) => <PlanningPage view={view} /> },
    recurring: { title: 'Recurring entries', draw: (view) => <AutoPage view={view} /> },
    automatic: { title: 'Recurring entries', draw: (view) => <AutoPage view={view} /> },
    streak: { title: 'Streak', draw: () => <StreakPage /> },
    wardrobe: { title: 'Wardrobe', draw: () => <WardrobePage /> },
    receive: { title: 'Receive money', draw: (view) => <ReceivePage view={view} /> },
    offers: { title: 'Offers', draw: () => <OfferWall /> },
    recommend: { title: 'Recommend NSBudget', draw: () => <RecommendPage /> },
    summary: { title: 'Month summary', draw: (view) => <SummaryPage view={view} /> },
    import: { title: 'Import entries', draw: (view) => <ImportPage view={view} /> },
    companion: { title: 'Companion', draw: () => <CompanionPage /> },
    history: { title: 'History', draw: (view) => <HistoryPage view={view} /> },
  },
  tab: { to: '/helper', name: () => (picked() ? helperName() : 'Helper'), Icon: TabEmblem as unknown as LucideIcon, watch: onHelper },   /* NS emblem on the helper's tab (owner 13 Dec 2026) */
  useNews: useBackupNews,
  Background: ({ view }) => { useAutoRunner(view); useVersionNote(); useEffect(() => void writeRemindList(view).catch(() => undefined), [view]); const news = useBackupNews(); return <><Buddy view={view} news={news} /><HelperAsk view={view} /></>; },
  canDelete: true,
  settings: (view) => <SettingsPage view={view} />,
};

type Stage = 'opening' | 'other' | 'lost' | 'failed' | 'ready';

const Stop = ({ title, text }: { title: string; text: string }) => (
  <main className="lock"><h1>{title}</h1><p>{text}</p><button type="button" className="main" onClick={() => location.reload()}>Try again</button></main>
);

/* On a computer set to use the phone's budget, the Companion opens instead, and this computer's own budget is not opened. */
export default function App() {
  return isPcMode() ? <CompanionFrame /> : <BudgetApp />;
}

function BudgetApp() {
  const [stage, setStage] = useState<Stage>('opening');
  const [locked, setLocked] = useState(false);
  /* Nothing from the budget is loaded until the first unlock. */
  const [opened, setOpened] = useState(false);
  const [covered, setCovered] = useState(false);

  useEffect(() => {
    void (async () => {
      /* the demo keeps nothing, so it must not hold the one-window lock of the real budget */
      if (!isDemo() && !(await holdLock(() => setStage('lost')))) return setStage('other');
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

  if (stage === 'opening') return <Loading text="Opening NSBudget…" />;
  if (stage === 'other') return <Stop title="NSBudget is already open" text="NSBudget is open in another window, or this browser cannot keep it to one window. Close the other window or update your browser, then try again." />;
  if (stage === 'lost') return <Stop title="Open NSBudget again" text="This window can no longer make changes safely. Everything you saved is still here." />;
  if (stage === 'failed') return <Stop title="Your budget could not be opened" text="Nothing was removed. Close the app and open it again. If this keeps happening, check for free storage and update the browser and NSBudget. Do not clear the browser's data." />;
  return (
    <>
      {locked ? <LockScreen open={(note) => {
        /* the lock time starts again from now (a fingerprint unlock has no taps to do it) */
        dispatchEvent(new Event('nsbudget-unlocked'));
        setOpened(true);
        setLocked(false);
        if (note) say(note);
      }} /> : null}
      {/* What was typed stays on the page while it is locked, but it cannot be seen or used. */}
      {opened ? <div hidden={locked} inert={locked}><Main /></div> : null}
      {covered && !locked ? <div className="cover" data-cover><Logo height={64} /></div> : null}
      {locked ? null : <Messages />}
    </>
  );
}

/* Shown on every page while a computer is connected. */
function Linked() {
  const peer = useSyncExternalStore(onStatus, connectedTo);
  return peer ? <div className="linked-row"><a className="linked-bar" href="#/companion"><MonitorSmartphone size={18} aria-hidden="true" /> Connected to {peer}</a>
    <button type="button" className="linked-off" data-disconnect onClick={() => {
      disconnect();
      say(`Disconnected from ${peer}.`);
    }}><Unplug size={17} aria-hidden="true" /> Disconnect</button></div> : null;
}

function Main() {
  const [setup, setSetup] = useState(false);
  const [mask, setMask] = useState(hidden);
  const has = useData(hasBudget, []);
  useEffect(() => {
    if (has === false) setSetup(true);
  }, [has]);
  useEffect(() => startAutoCopies(folderProblem), []);
  /* Help is read quietly a few seconds after start, so it opens at once when someone taps it (owner, 12 Dec 2026) */
  useEffect(() => { const t = setTimeout(() => preloadLegal('help'), 4000); return () => clearTimeout(t); }, []);
  useEffect(() => startDailyCopy(folderProblem), []);
  /* back from Google's sign-in page: turn Drive backup on and save the first copy (drive.ts) */
  useEffect(() => void import('../backup/drive').then(async (d) => {
    const r = await d.finishDrive();
    if (!r) return;
    if (r !== 'on') return say(r);
    say('Online backup is on. Backing up…');
    await d.saveToDrive(true);
    say('Your budget is backed up in Google Drive.');
    refresh();
  }).catch((e) => folderProblem(e instanceof BackupError ? e.message : 'Google Drive did not save the copy.')), []);
  /* ask the browser, quietly, not to clear the budget when the device is low on space (owner 6 Dec 2026); Chrome decides without asking */
  useEffect(() => { void navigator.storage?.persisted?.().then((yes) => { if (!yes) void navigator.storage.persist?.().catch(() => false); }).catch(() => undefined); }, []);
  /* files of entries deleted forever, or of forms never saved, are removed once at start */
  useEffect(() => void dropOrphans().catch(() => 0), []);
  /* Setup stays open until its last step, even after the budget has been made. */
  if (has === undefined) return <Loading text="Opening your budget…" />;
  if (setup || !has) {
    return <Setup done={() => {
      location.replace('#/');
      setSetup(false);
    }} />;
  }
  /* Every amount is drawn again when they are hidden or shown. Typed text is kept. */
  return <Shell key={String(mask)} site={{ ...SITE, bar: <Linked /> }} hide={(on) => {
    setHidden(on);
    setMask(on);
    void setDevice('hide-amounts', on || null).catch(() => undefined);
    setTimeout(() => document.querySelector<HTMLElement>('[data-hide]')?.focus(), 200);
  }} />;
}
