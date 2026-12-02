import { useState, useSyncExternalStore } from 'react';
import { offlineState, onOffline } from '../../shared/offline';
import { apply, checkTotals, newId } from '../core/db';
import { showDate, today } from '../core/money';
import { LAST_START, periodOf, periodRange } from '../core/period';
import type { Overview } from '../core/read';
import { DeviceChoices } from './Device';
import { Busy, count, Field, Problem, refresh, saved, say, Text, useData, useJob } from './kit';
import { plainMonth } from './Plans';
import { PinSettings } from './Pin';

async function storage(): Promise<{ safe: boolean; used: string }> {
  const s = navigator.storage;
  const safe = await s?.persisted?.().catch(() => false) ?? false;
  const usage = (await s?.estimate?.().catch(() => null))?.usage ?? 0;
  return { safe, used: usage ? `${Math.max(0.1, usage / 1024 / 1024).toFixed(1)} MB` : '' };
}

/* Asks the browser not to remove the budget when the device is low on space. It can say no. */
export const protectStorage = async (): Promise<boolean> => (await navigator.storage?.persist?.().catch(() => false)) ?? false;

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

      <section aria-labelledby="s8"><h2 id="s8">Months and weeks</h2>
        <StartDays key={view.settings.rev} view={view} />
      </section>

      <DeviceChoices view={view} />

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
        <p className="legal"><a href="../privacy-policy/" target="_blank" rel="noreferrer">Privacy policy</a> · <a href="../terms-of-use/" target="_blank" rel="noreferrer">Terms of use</a> · <a href="../disclaimer/" target="_blank" rel="noreferrer">Disclaimer</a></p>
        <p>Designed &amp; Developed by: <a href="https://www.niveshsahayak.in/" target="_blank" rel="noreferrer">Nivesh Sahayak</a></p>
      </section>
    </>
  );
}
