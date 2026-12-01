import { Archive, CalendarDays, ChartPie, ChevronRight, Contact, HandCoins, History, Repeat, Settings as Gear, Tags, Target, Trash2, type LucideIcon } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { offlineState, onOffline } from '../../shared/offline';
import { apply, checkTotals, newId } from '../core/db';
import type { Overview } from '../core/read';
import { Busy, count, Problem, refresh, saved, say, Text, useData, useJob } from './kit';
import { getTheme, setTheme, type Theme } from '../theme';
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

export function SettingsPage({ view }: { view: Overview }) {
  const [name, setName] = useState(view.settings.name);
  const place = useData(storage, []);
  const offline = useSyncExternalStore(onOffline, offlineState);
  const job = useJob();
  const check = useJob();
  const [result, setResult] = useState('');
  const [theme, pickTheme] = useState<Theme>(getTheme);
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

      <section aria-labelledby="s6"><h2 id="s6">Colours</h2>
        <fieldset className="tabs three-tabs"><legend className="sr">Colours</legend>{([['device', 'Same as device'], ['light', 'Light'], ['dark', 'Dark']] as [Theme, string][]).map(([id, text]) => <label key={id}><input type="radio" name="theme" value={id} checked={theme === id} onChange={() => {
          setTheme(id);
          pickTheme(id);
        }} /><span>{text}</span></label>)}</fieldset>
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
