import { Archive, CalendarDays, ChartPie, ChevronRight, Contact, HandCoins, History, Repeat, Settings as Gear, Tags, Target, Trash2, type LucideIcon } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { offlineState, onOffline } from '../../shared/offline';
import { apply, checkTotals, newId } from '../core/db';
import type { Overview } from '../core/read';
import { Busy, count, Problem, refresh, saved, say, Text, useData, useJob } from './kit';
import { PinSettings } from './Pin';

const ITEMS: [string, string, string, LucideIcon][] = [
  ['#/budgets', 'Budgets', 'Plan your spending, saving and debt payments', ChartPie],
  ['#/bills', 'Bills', 'Bills, repeating income and saved entries', Repeat],
  ['#/calendar', 'Calendar', 'Entries and bill dates', CalendarDays],
  ['#/goals', 'Goals', 'Link savings to what you want', Target],
  ['#/debts', 'Loans and lending', 'What you owe, and what is owed to you', HandCoins],
  ['#/names', 'Shops and people', 'Icons and usual categories', Contact],
  ['#/categories', 'Categories', 'What you earn and spend on', Tags],
  ['#/backup', 'Backup', 'Save, check and restore backups', Archive],
  ['#/history', 'History', 'See and undo changes', History],
  ['#/trash', 'Trash', 'Restore or delete items', Trash2],
  ['#/settings', 'Settings', 'Name, PIN, storage and app details', Gear],
];

export function MorePage() {
  return (
    <>
      <h1 tabIndex={-1}>More</h1>
      <ul className="rows menu">{ITEMS.map(([to, name, about, Icon]) => (
        <li key={to}><a className="item" href={to}><span className="badge move"><Icon size={20} aria-hidden="true" /></span><span className="text"><strong>{name}</strong><small>{about}</small></span><ChevronRight size={18} aria-hidden="true" className="go" /></a></li>))}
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
