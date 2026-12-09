import { askAboutProblems, clearProblems, emailLink, problems, problemText, reportText, setAskAboutProblems, whatsappLink } from '../core/problems';
import { useState, useSyncExternalStore } from 'react';
import { VERSION } from '../version';
import { LegalLinks } from './Legal';
import { offlineState, onOffline } from '../../shared/offline';
import { checkTotals } from '../core/db';
import { showDate } from '../core/money';
import type { Overview } from '../core/read';
import { DeviceChoices } from './Device';
import { Busy, count, Problem, refresh, say, Tick, useData, useJob } from './kit';
import { PinSettings } from './Pin';
import { WhatsAppMark } from './icons';
import { Mail } from 'lucide-react';
import { canRemind, remindOn, turnRemind } from './remind';
import { BudgetSettings } from './BudgetSettings';

async function storage(): Promise<{ safe: boolean; used: string }> {
  const s = navigator.storage;
  const safe = await s?.persisted?.().catch(() => false) ?? false;
  const usage = (await s?.estimate?.().catch(() => null))?.usage ?? 0;
  return { safe, used: usage ? `${Math.max(0.1, usage / 1024 / 1024).toFixed(1)} MB` : '' };
}

/* Asks the browser not to remove the budget when the device is low on space. It can say no. */
export const protectStorage = async (): Promise<boolean> => (await navigator.storage?.persist?.().catch(() => false)) ?? false;

export function SettingsPage({ view }: { view: Overview }) {
  const place = useData(storage, []);
  const offline = useSyncExternalStore(onOffline, offlineState);
  const check = useJob();
  const [result, setResult] = useState('');
  return (
    <>
      <h1 tabIndex={-1}>Settings</h1>

      <BudgetSettings view={view} />

      <DeviceChoices view={view} />

      <section aria-labelledby="s2"><h2 id="s2">Screen lock (PIN)</h2><PinSettings /></section>

      <RemindSetting />

      <section aria-labelledby="s3">
        <h2 id="s3">Storage on this device</h2>
        <p>Your budget is kept in this browser's storage. If that data is cleared, the budget is removed, so keep backups in another place. Uninstalling the app may also remove it.</p>
        {place ? <p data-safe={place.safe}>{place.safe ? 'The browser has agreed not to clear this data by itself.' : 'The browser may clear this data if the device is low on space.'}{place.used ? ` Space used, including the app: about ${place.used}.` : ''}</p> : null}
        {place && !place.safe ? <button type="button" onClick={() => void protectStorage().then((yes) => {
          say(yes ? 'The browser agreed to protect your budget.' : 'The browser did not agree this time. Keep regular backups.');
          refresh();
        })}>Ask the browser to protect it</button> : null}
      </section>

      <ProblemLog />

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
        <p data-offline={offline.ready ? offline.version : ''}>{offline.problem || (offline.ready ? `Version ${VERSION}. Ready to use offline (build ${offline.version}).` : 'Saving the app files for offline use…')}</p>
        <p>NSBudget has no trackers or account. It shows a few labelled offers that use nothing about you. Your entries are not sent to us. GitHub hosts the app's files and can see visitors' IP addresses.</p>
        <LegalLinks />
        <p>Designed &amp; Developed by: <a href="https://www.niveshsahayak.in/" target="_blank" rel="noreferrer">Nivesh Sahayak</a></p>
        <p className="soft">© {new Date().getFullYear()} Nivesh Sahayak. All rights reserved.</p>
      </section>
    </>
  );
}

/* Problems on this device (owner 6 Dec 2026): errors kept only here; the person can send them to Nivesh Sahayak. No budget in it. */
function ProblemLog() {
  const [list, setList] = useState(problems);
  const [ask, setAsk] = useState(askAboutProblems);
  return (
    <section aria-labelledby="s11"><h2 id="s11">Problems on this device</h2>
      {list.length ? <>
        <p>{count(list.length, 'problem')} noted, newest {showDate(list.at(-1)!.at.slice(0, 10))}. The log holds only what went wrong and where, never your entries or amounts.</p>
        <details><summary>Show the log</summary><pre className="problem-log" data-problem-log>{problemText(list)}</pre></details>
        <div className="row">
          <a className="button main" href={whatsappLink(reportText(list))} target="_blank" rel="noopener noreferrer"><WhatsAppMark /> Send on WhatsApp</a>
          <a className="button main" data-problem-email href={emailLink(reportText(list))}><Mail size={18} aria-hidden="true" /> Send by email</a>
          <button type="button" onClick={() => void navigator.clipboard?.writeText(problemText(list)).then(() => say('The log is copied.'))}>Copy</button>
          <button type="button" className="plain-button" onClick={() => { clearProblems(); setList([]); }}>Clear</button>
        </div>
      </> : <p className="soft" data-problem-log-empty>No problems noted on this device.</p>}
      <Tick name="askproblems" label="Let my helper tell me when something goes wrong" help="At most once a day, and only for new problems. You choose whether to send the details." on={ask} set={(on) => { setAskAboutProblems(on); setAsk(on); }} />
    </section>
  );
}

/* Bill reminders while NSBudget is closed (work list E17, 9 Dec 2026). */
function RemindSetting() {
  const [on, setOn] = useState(remindOn);
  const [note, setNote] = useState('');
  const flip = (want: boolean): void => void turnRemind(want).then((t) => { setOn(remindOn()); setNote(t); });
  return (
    <section aria-labelledby="s12" data-remind-setting><h2 id="s12">Bill reminders</h2>
      <p>Get a notification on the day a bill, EMI or SIP is due, even when NSBudget is closed. {canRemind() ? '' : 'This needs NSBudget installed with Chrome on an Android phone.'}</p>
      <div className="row"><button type="button" className={on ? '' : 'main'} aria-pressed={on} data-remind-turn onClick={() => flip(!on)}>{on ? 'Turn reminders off' : 'Turn reminders on'}</button></div>
      {note ? <p className="soft" role="status" data-remind-note>{note}</p> : null}
      <p className="help">The reminder is made on your phone from your own budget; nothing is sent anywhere. With a PIN or hidden amounts it only says that a payment is due.</p>
    </section>
  );
}
