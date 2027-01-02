import { askAboutProblems, clearOlderProblems, clearProblems, currentProblems, emailLink, olderProblems, problemText, reportText, setAskAboutProblems, whatsappLink } from '../core/problems';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { VERSION } from '../version';
import { LegalLinks } from './Legal';
import { offlineState, onOffline } from '../../shared/offline';
import { apply, checkTotals, newId } from '../core/db';
import { showDate, today } from '../core/money';
import { LAST_START, periodOf, periodRange } from '../core/period';
import type { Overview } from '../core/read';
import { DeviceChoices } from './Device';
import { Busy, count, Field, Problem, refresh, saved, say, Text, Tick, useData, useJob, useRoute, useWide } from './kit';
import { plainMonth } from './Plans';
import { PinSettings } from './Pin';
import { WhatsAppMark, FollowUs } from './icons';
import { CheckUpdate } from './CheckUpdate';
import { BellRing, Blocks, Bug, Calculator, CalendarDays, ChevronRight, Fingerprint, Hand, HardDrive, Info, Keyboard, LayoutList, Lock, Mail, Palette, Smile, Wallet, WalletCards, type LucideIcon } from 'lucide-react';
import { OPTIONAL, toolOn } from './optional';
import { canRemind, remindOn, turnRemind } from './remind';
import { budgetCode } from '../core/budgetid';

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
  /* follows a change made elsewhere, without throwing away a pick when only the week day is saved */
  useEffect(() => setDay(s.monthStart ?? 1), [s.monthStart]);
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

/* Settings as an app shows them (owner 11 Dec 2026): a short list of groups, each opening its own screen
   (#/settings/look). On a wide computer screen the list stays on the left and the group shows beside it.
   Every section stays in one place in the code; a group shows only its own sections (matched by their heading id,
   rules in app.css "Settings groups": keep them in step with PARTS). */
const COLOUR: Record<string, string> = { budget: 'c5', everyday: 'c1', look: 'c4', helper: 'c7', tools: 'c3', movement: 'c6', lock: 'c2', reminders: 'c7', about: 'c1' };
const PARTS: [string, string, string, LucideIcon, string[]][] = [
  ['budget', 'Your budget', 'Name, ID, first day of the month', WalletCards, ['s1', 's10', 's8']],
  ['everyday', 'Everyday use', 'Opening page, account, Home', LayoutList, ['s9']],
  ['look', 'Look', 'Colours, font, light or dark', Palette, ['s6']],
  ['helper', 'Your helper', 'Gullu or Nidhi, voice, streak', Smile, ['helper-h']],
  ['tools', 'Optional features', `Notes and ${OPTIONAL.length - 1} other extra tools`, Blocks, ['tools-h']],
  ['movement', 'Movement and touch', 'Animations, swipes, offers', Hand, ['s7']],
  ['lock', 'Screen lock (PIN)', 'Lock NSBudget with a PIN', Lock, ['s2']],
  ['reminders', 'Bill reminders', 'A notification when one is due', BellRing, ['s12']],
  ['data', 'Data on this device', 'Storage, checking totals, problems', HardDrive, ['s3', 's4', 's11']],
  ['keys', 'Keyboard shortcuts', 'Keys on a computer', Keyboard, ['keys']],
  ['about', 'About NSBudget', 'Version, privacy, terms, help', Info, ['s5']],
];

export function SettingsPage({ view }: { view: Overview }) {
  const route = useRoute();
  const wide = useWide();
  const keys = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
  const parts = PARTS.filter(([id]) => id !== 'keys' || keys);
  /* #/settings/all shows every group on one page. Nothing in the app links to it; the browser tests use it to reach any switch. */
  if (route.page === 'settings' && route.id === 'all') return <div className="settings"><h1 tabIndex={-1}>Settings</h1><SettingsParts view={view} /></div>;
  const asked = route.page === 'settings' && parts.some(([id]) => id === route.id) ? route.id : '';
  const show = asked || (wide ? 'budget' : '');
  const part = parts.find(([id]) => id === show);
  const list = (
    <nav aria-label="Settings groups"><ul className="rows menu set-list">{parts.map(([id, name, hint, Icon]) => (
      <li key={id}><a className="item" href={'#/settings/' + id} aria-current={id === show ? 'page' : undefined} data-set-part={id}>
        <span className={'badge ' + (COLOUR[id] ?? 'c8')}><Icon size={20} aria-hidden="true" /></span><span className="text"><strong>{name}</strong><small>{hint}</small></span><ChevronRight size={18} aria-hidden="true" className="go" /></a></li>))}</ul></nav>
  );
  if (!part) return <div className="settings"><h1 tabIndex={-1}>Settings</h1>{list}</div>;
  return (
    <div className={'settings' + (wide ? ' set-two' : '')} data-show={show}>
      {wide ? <div className="set-side"><h1 tabIndex={-1}>Settings</h1>{list}</div> : <><p className="crumb"><a href="#/settings">Settings</a></p><h1 tabIndex={-1}>{part[1]}</h1></>}
      <div className="set-body"><SettingsParts view={view} /></div>
    </div>
  );
}

function SettingsParts({ view }: { view: Overview }) {
  const [name, setName] = useState(view.settings.name);
  /* a name changed elsewhere (Companion, restore, undo) replaces the old one in the box */
  useEffect(() => setName(view.settings.name), [view.settings.name]);
  const place = useData(storage, []);
  const offline = useSyncExternalStore(onOffline, offlineState);
  const job = useJob();
  const check = useJob();
  const [result, setResult] = useState('');
  return (
    <>
      <section aria-labelledby="s1">
        <h2 id="s1"><Wallet className="hi" aria-hidden="true" />Budget</h2>
        <form onSubmit={(e) => {
          e.preventDefault();
          void job.run('Saving…', async () => {
            saved(await apply(newId(), [{ do: 'settings.edit', id: 'settings', rev: view.settings.rev, fields: { name, currency: view.settings.currency } }]));
            say('Name saved.');
          });
        }}>
          <Text label="Budget name" name="budget" value={name} set={setName} />
          {!name.trim() && <p className="soft" role="status">Type a name for the budget. The old name stays until you save a new one.</p>}
          <Problem text={job.problem} />
          <button disabled={!!job.busy || !name.trim() || name.trim() === view.settings.name}>Save name</button>
        </form>
        <p className="soft">Main currency: {view.settings.currency}. It cannot change now because this budget already has accounts.</p>
      </section>

      <section aria-labelledby="s10" id="budget-id"><h2 id="s10"><Fingerprint className="hi" aria-hidden="true" />Your NSBudget ID</h2><BudgetId budgetId={view.settings.budgetId} /></section>

      <section aria-labelledby="s8"><h2 id="s8"><CalendarDays className="hi" aria-hidden="true" />Months and weeks</h2>
        <StartDays view={view} />
      </section>

      <DeviceChoices view={view} />

      <OptionalFeatures view={view} />

      <section aria-labelledby="s2"><h2 id="s2"><Lock className="hi" aria-hidden="true" />Screen lock (PIN)</h2><PinSettings /></section>

      <RemindSetting />

      <section aria-labelledby="s3">
        <h2 id="s3"><HardDrive className="hi" aria-hidden="true" />Storage on this device</h2>
        <p>Your budget is kept in this browser's storage. If that data is cleared, the budget is removed, so keep backups in another place. Uninstalling the app may also remove it.</p>
        {place ? <p data-safe={place.safe}>{place.safe ? 'The browser has agreed not to clear this data by itself.' : 'The browser may clear this data if the device is low on space.'}{place.used ? ` Space used, including the app: about ${place.used}.` : ''}</p> : null}
        {place && !place.safe ? <button type="button" onClick={() => void protectStorage().then((yes) => {
          say(yes ? 'The browser agreed to protect your budget.' : 'The browser did not agree this time. Keep regular backups.');
          refresh();
        })}>Ask the browser to protect it</button> : null}
      </section>

      <ProblemLog />

      <section aria-labelledby="s4">
        <h2 id="s4"><Calculator className="hi" aria-hidden="true" />Check the totals</h2>
        <p>NSBudget adds up every entry again and compares the result with its saved totals. It corrects any saved total that is wrong. Your entries do not change.</p>
        <Busy text={check.busy} /><Problem text={check.problem} />
        {result ? <p role="status" data-totals>{result}</p> : null}
        <button type="button" disabled={!!check.busy} onClick={() => void check.run('Checking every entry…', async () => {
          const r = await checkTotals();
          setResult(r.wrong ? `${count(r.wrong, 'saved total was', 'saved totals were')} wrong and ${r.wrong === 1 ? 'has' : 'have'} been corrected.` : `All totals are right. ${count(r.entries, 'entry was', 'entries were')} checked, including any in Trash.`);
        })}>Check now</button>
      </section>

      <section aria-labelledby="s5">
        <h2 id="s5"><Info className="hi" aria-hidden="true" />About NSBudget</h2>
        <CheckUpdate version={VERSION} whatsNew="#/legal/whats-new" />
        <p data-offline={offline.ready ? offline.version : ''} className="soft">{offline.problem || (offline.ready ? `Ready to use offline (build ${offline.version}).` : 'Saving the app files for offline use…')}</p>
        <p>NSBudget has no trackers or account. It shows a few labelled offers that use nothing about you. Your entries stay on this device and are never sent to us. The app's files come from GitHub, which, like any website host, sees your device's internet address when they load.</p>
        <LegalLinks />
        <FollowUs />
        <p>Designed &amp; Developed by: <a href="https://www.niveshsahayak.in/" target="_blank" rel="noreferrer">Nivesh Sahayak</a></p>
        <p className="soft">© {new Date().getFullYear()} Nivesh Sahayak. All rights reserved.</p>
      </section>
    </>
  );
}

/* Optional features (owner 22 Dec 2026): extra tools, off until turned on. A tool that is on shows under More › My tools and,
   when it has something to show, on Home. Turning it off only hides it: nothing it saved is removed. */
function OptionalFeatures({ view }: { view: Overview }) {
  const job = useJob();
  const s = view.settings;
  const flip = (id: string, name: string, on: boolean): void => void job.run('Saving…', async () => {
    const tools = on ? [...(s.tools ?? []), id] : (s.tools ?? []).filter((t) => t !== id);
    const batch = newId();
    saved(await apply(batch, [{ do: 'settings.edit', id: 'settings', rev: s.rev, fields: { name: s.name, currency: s.currency, tools } }]));
    say(on ? `${name} is on. Find it in More, under My tools.` : `${name} is off. Anything you saved in it is kept.`, batch);
  });
  return (
    <section aria-labelledby="tools-h" data-optional>
      <h2 id="tools-h"><Blocks className="hi" aria-hidden="true" />Optional features</h2>
      <p>Extra tools you can turn on when you want them. Each one shows in More, under <strong>My tools</strong>, and on Home when it has something to show. Turning a tool off only hides it; nothing you saved in it is removed.</p>
      <ul className="plain opt-list">{OPTIONAL.map((t) => {
        const on = toolOn(s, t.id);
        return (
          <li key={t.id} className={'opt-tool' + (on ? ' on' : '')} data-tool={t.id}>
            <span className={'badge ' + t.colour}><t.Icon size={24} aria-hidden="true" /></span>
            <div className="text"><strong>{t.name}</strong><small>{t.line}</small>
              <div className="opt-more">{on ? <a href={'#' + t.to}>Open {t.name}</a> : null}<details><summary>What it does<span className="sr">: {t.name}</span></summary><ul className="opt-about">{t.about.map((x) => <li key={x}>{x}</li>)}</ul></details></div></div>
            <label className="switch"><input type="checkbox" role="switch" name={'tool-' + t.id} checked={on} disabled={!!job.busy} onChange={(e) => flip(t.id, t.name, e.target.checked)} /><span className="sr">{t.name}</span></label>
          </li>
        );
      })}</ul>
      <p className="soft">More tools are on the way. Which tools are on is saved with your budget, so it comes back with a backup.</p>
      <Busy text={job.busy} /><Problem text={job.problem} />
    </section>
  );
}

/* Tells this budget apart from others when someone asks Nivesh Sahayak for help. Kept only here; never sent. */
function BudgetId({ budgetId }: { budgetId: string }) {
  const code = useData(() => budgetCode(budgetId), [budgetId]);
  return (
    <>
      <p className="budget-id"><code data-budget-id>{code ?? '…'}</code>
        <button type="button" disabled={!code} onClick={() => void navigator.clipboard.writeText(code!).then(() => say('NSBudget ID copied.'), () => say(code!))}>Copy</button></p>
      <p className="soft">This ID belongs to this budget. It stays the same if you restore a backup on a new phone, and a new budget gets a new ID. It is never sent anywhere; share it with Nivesh Sahayak only if you ask for help.</p>
    </>
  );
}

/* Problems on this device (owner 6 Dec 2026): errors kept only here; the person can send them to Nivesh Sahayak. No budget in it. */
function ProblemLog() {
  const [list, setList] = useState(currentProblems);
  const [old, setOld] = useState(olderProblems);
  const [ask, setAsk] = useState(askAboutProblems);
  return (
    <section aria-labelledby="s11"><h2 id="s11"><Bug className="hi" aria-hidden="true" />Problems on this device</h2>
      {list.length ? <>
        <p>{count(list.length, 'problem')} noted, newest {showDate(today(new Date(list.at(-1)!.at)))}. The log holds only what went wrong and where, never your entries or amounts.</p>
        <details><summary>Show the log</summary><pre className="problem-log" data-problem-log>{problemText(list)}</pre></details>
        <div className="row">
          <a className="button main" href={whatsappLink(reportText(list))} target="_blank" rel="noopener noreferrer"><WhatsAppMark /> Send on WhatsApp</a>
          <a className="button main" data-problem-email href={emailLink(reportText(list))}><Mail size={18} aria-hidden="true" /> Send by email</a>
          <button type="button" onClick={() => void navigator.clipboard?.writeText(problemText(list)).then(() => say('The log is copied.'))}>Copy</button>
          <button type="button" className="plain-button" onClick={() => { clearProblems(); setList([]); setOld([]); }}>Clear</button>
        </div>
      </> : <p className="soft" data-problem-log-empty>No problems noted on this device{old.length ? ' since the last update' : ''}.</p>}
      {old.length ? <details data-problem-old><summary>From earlier versions ({old.length}, may already be fixed)</summary>
        <p className="soft">These were noted before NSBudget was updated, so the update may have fixed them. They are not sent with a report and go by themselves 30 days after the update. If one happens again, it is noted as new.</p>
        <pre className="problem-log">{problemText(old)}</pre>
        <button type="button" className="plain-button" data-problem-old-clear onClick={() => { clearOlderProblems(); setOld([]); }}>Clear these</button></details> : null}
      <Tick sw name="askproblems" label="Let my helper tell me when something goes wrong" help="At most once a day, and only for new problems. You choose whether to send the details." on={ask} set={(on) => { setAskAboutProblems(on); setAsk(on); }} />
    </section>
  );
}

/* Bill reminders while NSBudget is closed (work list E17, 9 Dec 2026). */
function RemindSetting() {
  const [on, setOn] = useState(remindOn);
  const [note, setNote] = useState('');
  const flip = (want: boolean): void => void turnRemind(want).then((t) => { setOn(remindOn()); setNote(t); refresh(); /* writes the reminder list now */ });
  return (
    <section aria-labelledby="s12" data-remind-setting><h2 id="s12"><BellRing className="hi" aria-hidden="true" />Bill reminders</h2>
      <p>Get a notification on the day a bill, EMI or SIP is due, even when NSBudget is closed. {canRemind() ? '' : 'This needs NSBudget installed with Chrome on an Android phone.'}</p>
      <div className="row"><button type="button" className={on ? '' : 'main'} aria-pressed={on} data-remind-turn onClick={() => flip(!on)}>{on ? 'Turn reminders off' : 'Turn reminders on'}</button></div>
      {note ? <p className="soft" role="status" data-remind-note>{note}</p> : null}
      <p className="help">The reminder is made on your phone from your own budget; nothing is sent anywhere. With a PIN or hidden amounts it only says that a payment is due.</p>
    </section>
  );
}
