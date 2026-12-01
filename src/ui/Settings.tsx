import { Archive, CalendarDays, ChartPie, ChevronDown, ChevronRight, ChevronUp, Contact, HandCoins, History, LayoutList, Repeat, Settings as Gear, Tags, Target, Trash2, type LucideIcon } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { offlineState, onOffline } from '../../shared/offline';
import { apply, checkTotals, newId } from '../core/db';
import { showDate, today } from '../core/money';
import { LAST_START, periodOf, periodRange } from '../core/period';
import type { Overview } from '../core/read';
import { choices, isMoney } from './entry';
import { Busy, count, Field, Problem, refresh, saved, say, Text, Tick, useData, useJob } from './kit';
import { buzz, type Feel, feel, getPref, HOME_PARTS, homeOrder, saveHome, setFeel, setPref, START_PAGES } from './motion';
import { getTheme, setTheme, type Theme } from '../theme';
import { plainMonth } from './Plans';
import { PinSettings } from './Pin';

type Item = [string, string, LucideIcon, string];
const TOOLS: Item[] = [
  ['#/budgets', 'Budgets', ChartPie, 'c4'], ['#/bills', 'Bills', Repeat, 'c7'], ['#/goals', 'Goals', Target, 'c5'],
  ['#/calendar', 'Calendar', CalendarDays, 'c1'], ['#/debts', 'Loans and lending', HandCoins, 'c3'], ['#/names', 'Shops and people', Contact, 'c2'],
];
const ITEMS: Item[] = [
  ['#/categories', 'Categories', Tags, 'c8'], ['#/backup', 'Backup', Archive, 'c1'], ['#/history', 'History', History, 'c8'],
  ['#/trash', 'Trash', Trash2, 'c8'], ['#/settings', 'Settings', Gear, 'c8'],
];

export function MorePage() {
  return (
    <>
      <h1 tabIndex={-1}>More</h1>
      <h2>Plan</h2>
      <ul className="tools">{TOOLS.map(([to, name, Icon, colour]) => <li key={to}><a href={to}><span className={'badge ' + colour}><Icon size={24} aria-hidden="true" /></span><strong>{name}</strong></a></li>)}</ul>
      <h2>Manage</h2>
      <ul className="rows menu">{ITEMS.map(([to, name, Icon, colour]) => (
        <li key={to}><a className="item" href={to}><span className={'badge ' + colour}><Icon size={20} aria-hidden="true" /></span><span className="text"><strong>{name}</strong></span><ChevronRight size={18} aria-hidden="true" className="go" /></a></li>))}
      </ul>
    </>
  );
}

async function storage(): Promise<{ safe: boolean; used: string }> {
  const s = navigator.storage;
  const safe = await s?.persisted?.().catch(() => false) ?? false;
  const usage = (await s?.estimate?.().catch(() => null))?.usage ?? 0;
  return { safe, used: usage ? `${Math.max(0.1, usage / 1024 / 1024).toFixed(1)} MB` : '' };
}

/* Asks the browser not to remove the budget when the device is low on space. It can say no. */
export const protectStorage = async (): Promise<boolean> => (await navigator.storage?.persist?.().catch(() => false)) ?? false;

const FEELS: [Feel, string, string][] = [
  ['motion', 'Show animations', 'If your device is set to reduce motion, animations stay off.'],
  ['vibration', 'Vibrate gently when I tap or save', 'This works on Android phones that support it.'],
  ['keypad', 'Open the keypad first for a new entry', 'This works on phones.'],
  ['swipe', 'Swipe left or right to change the month', 'The arrow buttons always work too.'],
  ['zeros', '', ''],
];

const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/* These change totals, so they are part of the budget, its backups and its history. */
function StartDays({ view }: { view: Overview }) {
  const s = view.settings;
  const [day, setDay] = useState(s.monthStart ?? 1);
  const job = useJob();
  const month = periodOf(today(), day);
  const [from, to] = periodRange(month, day);
  const save = (p: { monthStart?: number; weekStart?: number }, text: string): void => void job.run('Saving…', async () => {
    const batch = newId();
    saved(await apply(batch, [{ do: 'settings.edit', id: 'settings', rev: s.rev, fields: { name: s.name, currency: s.currency, ...p } }]));
    say(text, batch);
  });
  return (
    <>
      <div className="grid">
        <Field label="First day of the month" help="For example, choose 25 if you are paid on the 25th.">{(id, h) => <select id={id} name="monthstart" aria-describedby={h} value={day} onChange={(e) => setDay(Number(e.target.value))}>{Array.from({ length: LAST_START }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>}</Field>
        <Field label="First day of the week">{(id) => <select id={id} name="weekstart" value={s.weekStart ?? 1} disabled={!!job.busy} onChange={(e) => save({ weekStart: Number(e.target.value) }, 'First day of the week saved.')}>{WEEK.map((w, i) => <option key={w} value={i}>{w}</option>)}</select>}</Field>
      </div>
      <p data-month-preview>{plainMonth(month)} will be from <strong>{showDate(from)}</strong> to <strong>{showDate(to)}</strong>.</p>
      <p className="help">This changes the months in Home, budgets and reports, including earlier months. Your entries and their dates do not change. The calendar and yearly reports still use calendar months and years.</p>
      <Busy text={job.busy} /><Problem text={job.problem} />
      <button type="button" data-save-start disabled={!!job.busy || day === (s.monthStart ?? 1)} onClick={() => save({ monthStart: day }, 'First day of the month saved.')}>Save the first day</button>
    </>
  );
}

/* Choose what Home shows, and in what order. */
export function HomeParts() {
  const [list, setList] = useState(homeOrder);
  const [news, setNews] = useState('');
  const save = (next: typeof list, text: string): void => {
    saveHome(next);
    setList(next);
    setNews(text);
    buzz();
  };
  const move = (i: number, by: number): void => {
    const next = [...list];
    [next[i], next[i + by]] = [next[i + by]!, next[i]!];
    save(next, `${HOME_PARTS[list[i]!.part]} is now number ${i + by + 1}.`);
  };
  return (
    <>
      <h1 tabIndex={-1}>What Home shows</h1>
      <p className="lead">Your money summary, quick buttons and anything that needs your attention always stay at the top. Parts with nothing to show stay hidden. On a computer, This month and Latest entries are in the second column.</p>
      <section aria-label="Parts of Home"><ul className="plain order">{list.map((x, i) => {
        const name = HOME_PARTS[x.part];
        return (
          <li key={x.part} data-part={x.part}>
            <Tick name={'part-' + x.part} label={name} on={x.on} set={(on) => save(list.map((y) => (y.part === x.part ? { ...y, on } : y)), `${name} is ${on ? 'shown' : 'hidden'}.`)} />
            <span className="row tight"><button type="button" className="icon" disabled={i === 0} onClick={() => move(i, -1)}><ChevronUp size={20} aria-hidden="true" /><span className="sr">Move {name} up</span></button>
              <button type="button" className="icon" disabled={i === list.length - 1} onClick={() => move(i, 1)}><ChevronDown size={20} aria-hidden="true" /><span className="sr">Move {name} down</span></button></span>
          </li>
        );
      })}</ul></section>
      <p role="status" className="sr">{news}</p>
      <div className="row"><a className="button main" href="#/">Open Home</a><button type="button" onClick={() => {
        setPref('home', '');
        setList(homeOrder());
        setNews('Home is back to how it started.');
      }}>Put it back</button></div>
    </>
  );
}

export function SettingsPage({ view }: { view: Overview }) {
  const [name, setName] = useState(view.settings.name);
  const place = useData(storage, []);
  const offline = useSyncExternalStore(onOffline, offlineState);
  const job = useJob();
  const check = useJob();
  const [result, setResult] = useState('');
  const [theme, pickTheme] = useState<Theme>(getTheme);
  const [feels, setFeels] = useState(() => ({ motion: feel('motion'), vibration: feel('vibration'), keypad: feel('keypad'), swipe: feel('swipe'), zeros: feel('zeros') }));
  const [page, setPage] = useState(() => getPref('start'));
  const [account, setAccount] = useState(() => getPref('account'));
  const money = choices(view.accounts, isMoney, '');
  return (
    <>
      <h1 tabIndex={-1}>Settings</h1>

      <section aria-labelledby="s1">
        <h2 id="s1">Budget</h2>
        <form onSubmit={(e) => {
          e.preventDefault();
          void job.run('Saving…', async () => {
            saved(await apply(newId(), [{ do: 'settings.edit', id: 'settings', rev: view.settings.rev, fields: { name, currency: view.settings.currency } }]));
            say('Name saved.');
          });
        }}>
          <Text label="Budget name" name="budget" value={name} set={setName} />
          <Problem text={job.problem} />
          <button disabled={!!job.busy || !name.trim() || name.trim() === view.settings.name}>Save name</button>
        </form>
        <p className="soft">Main currency: {view.settings.currency}. It cannot change now because this budget already has accounts.</p>
      </section>

      <section aria-labelledby="s8"><h2 id="s8">Months and weeks</h2>
        <StartDays key={view.settings.rev} view={view} />
      </section>

      <section aria-labelledby="s9"><h2 id="s9">Everyday use</h2>
        <div className="grid">
          <Field label="Open the app on">{(id) => <select id={id} name="startpage" value={page} onChange={(e) => {
            setPref('start', e.target.value);
            setPage(e.target.value);
          }}>{START_PAGES.map(([to, text]) => <option key={to} value={to}>{text}</option>)}</select>}</Field>
          <Field label="Account for a new entry">{(id) => <select id={id} name="startaccount" value={money.some((a) => a.id === account) || account === 'none' ? account : ''} onChange={(e) => {
            setPref('account', e.target.value);
            setAccount(e.target.value);
          }}><option value="">The last one I used</option><option value="none">None, so I choose each time</option>{money.map((a) => <option key={a.id} value={a.id}>Always {a.name}</option>)}</select>}</Field>
        </div>
        <p><a className="button" href="#/home"><LayoutList size={18} aria-hidden="true" /> Change what Home shows</a></p>
        <p className="help">These choices, and the ones under Colours and Movement and touch, are kept only on this device.</p>
      </section>

      <section aria-labelledby="s6"><h2 id="s6">Colours</h2>
        <fieldset className="tabs three-tabs"><legend className="sr">Colours</legend>{([['device', 'Same as device'], ['light', 'Light'], ['dark', 'Dark']] as [Theme, string][]).map(([id, text]) => <label key={id}><input type="radio" name="theme" value={id} checked={theme === id} onChange={() => {
          setTheme(id);
          pickTheme(id);
        }} /><span>{text}</span></label>)}</fieldset>
        <Tick name="feel-zeros" label="Show .00 after whole amounts" help="Amounts with paise always show them in full." on={feels.zeros} set={(yes) => {
          setFeel('zeros', yes);
          setFeels({ ...feels, zeros: yes });
        }} />
      </section>

      <section aria-labelledby="s7"><h2 id="s7">Movement and touch</h2>
        {FEELS.filter(([id]) => id !== 'zeros').map(([id, text, help]) => <Tick key={id} name={'feel-' + id} label={text} help={help} on={feels[id]} set={(yes) => {
          setFeel(id, yes);
          setFeels({ ...feels, [id]: yes });
          if (id === 'vibration') buzz(12);
        }} />)}
      </section>

      <section aria-labelledby="s2"><h2 id="s2">PIN</h2><PinSettings /></section>

      <section aria-labelledby="s3">
        <h2 id="s3">Storage on this device</h2>
        <p>Your budget is kept in this browser's storage. If that data is cleared, the budget is removed, so keep backups in another place. Uninstalling the app may also remove it.</p>
        {place ? <p data-safe={place.safe}>{place.safe ? 'The browser has agreed not to clear this data by itself.' : 'The browser may clear this data if the device is low on space.'}{place.used ? ` Space used, including the app: about ${place.used}.` : ''}</p> : null}
        {place && !place.safe ? <button type="button" onClick={() => void protectStorage().then((yes) => {
          say(yes ? 'The browser agreed to protect your budget.' : 'The browser did not agree this time. Keep regular backups.');
          refresh();
        })}>Ask the browser to protect it</button> : null}
      </section>

      <section aria-labelledby="s4">
        <h2 id="s4">Check the totals</h2>
        <p>NSBudget adds up every entry again and compares the result with its saved totals. It corrects any saved total that is wrong. Your entries do not change.</p>
        <Busy text={check.busy} /><Problem text={check.problem} />
        {result ? <p role="status" data-totals>{result}</p> : null}
        <button type="button" disabled={!!check.busy} onClick={() => void check.run('Checking every entry…', async () => {
          const r = await checkTotals();
          setResult(r.wrong ? `${count(r.wrong, 'saved total was', 'saved totals were')} wrong and ${r.wrong === 1 ? 'has' : 'have'} been corrected.` : `All totals are right. ${count(r.entries, 'entry was', 'entries were')} checked, including any in Trash.`);
        })}>Check now</button>
      </section>

      <section aria-labelledby="s5">
        <h2 id="s5">About NSBudget</h2>
        <p data-offline={offline.ready ? offline.version : ''}>{offline.problem || (offline.ready ? `Ready to use offline. Version ${offline.version}.` : 'Saving the app files for offline use…')}</p>
        <p>NSBudget has no ads, trackers or account. Your entries are not sent to us. GitHub hosts the app's files and can see visitors' IP addresses.</p>
        <p><a href="./licences.txt" target="_blank" rel="noreferrer">Open-source licences</a></p>
        <p>Designed &amp; Developed by: <a href="https://www.niveshsahayak.in/" target="_blank" rel="noreferrer">Nivesh Sahayak</a></p>
      </section>
    </>
  );
}
