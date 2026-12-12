/* Once a week on a phone (owner, 12 Dec 2026): copies kept inside the app go if the app's data is cleared, so this card asks to
   send one out through the phone's own share sheet (Drive, WhatsApp, Files). An app card, never a browser box. NSBudget only:
   it shows only when hooks.sendOut is there, which the Companion leaves out. */
import { Share2 } from 'lucide-react';
import { useState } from 'react';
import { hooks } from '../core/hooks';
import { Problem, refresh, say, useData, useJob } from './kit';

export function SendOutCard() {
  const [gone, setGone] = useState(false);
  const due = useData(async () => (hooks.sendOut ? hooks.sendOut.due() : false), []);
  const job = useJob();
  if (!due || gone || !hooks.sendOut) return null;
  const s = hooks.sendOut;
  const close = (days: number): void => { s.later(days); setGone(true); };
  return (
    <section className="send-out" aria-labelledby="h-send" data-send-out>
      <h2 id="h-send"><Share2 className="hi" aria-hidden="true" />Send a copy out</h2>
      <p>Your copies are kept inside NSBudget. If the app's data is cleared, they go with it. Send one to Drive, WhatsApp or Files.</p>
      <Problem text={job.problem} />
      <div className="row">
        <button type="button" className="main" data-send-now disabled={!!job.busy} onClick={() => void job.run('', async () => {
          const text = await s.send();
          if (text) {
            say(text);
            setGone(true);
            refresh();
          }
        })}><Share2 size={18} aria-hidden="true" /> Send a copy out</button>
        <button type="button" data-send-later onClick={() => close(1)}>Later</button>
        <button type="button" data-send-not-now onClick={() => close(7)}>Not now</button>
      </div>
    </section>
  );
}
