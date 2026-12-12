/* Phones and tablets (owner, 12 Dec 2026): the budget is kept in NSBudget's own storage on the device, and nothing else runs in
   the background: no folder (Chrome on Android asks "Allow this site to edit files?" over the app, which feels like a website)
   and no daily or monthly copies. The person has two choices on the Backup page: save a copy on this device, or back up online to
   their own Google Drive (drive.ts). This file keeps only the weekly reminder, and removes the copies an earlier test version
   kept inside the app.

   A computer keeps its folder copies (service.ts): the owner chose to keep them there. */

/* An earlier test version (12 Dec 2026) kept daily and monthly copies in this database. They are copies of the same budget, so
   they are removed quietly; the budget itself is in another database and is not touched. */
export function dropOldCopies(): void {
  try { indexedDB.deleteDatabase('nsbudget-copies'); } catch { /* not there */ }
}

/* ---- The weekly reminder: a copy should leave the phone now and then ---- */

const SENT = 'nsbudget-sent-out';
const SNOOZE = 'nsbudget-send-snooze';
const SINCE = 'nsbudget-backup-since';
const DAY = 864e5;

const getLocal = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const setLocal = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

/* Device-only: when a copy last left the app (Save a copy, or the card). */
export const noteSentOut = (now = new Date()): void => setLocal(SENT, now.toISOString());
export const sentOutAt = (): string | null => getLocal(SENT);
/* Not now: a week. Later: tomorrow. */
export const snoozeSend = (days: number, now = Date.now()): void => setLocal(SNOOZE, new Date(now + days * DAY).toISOString());

/* When this device started counting: the first time the reminder was looked at, so a new budget gets a week before the card. */
function since(now: number): string {
  const s = getLocal(SINCE);
  if (s) return s;
  const t = new Date(now).toISOString();
  setLocal(SINCE, t);
  return t;
}

/* The card shows when nothing has left the phone for 7 days (counting from when this device started), and it is not put off. */
export function sendCardDue(o: { lastOut: string | null; since: string | null; snoozeUntil: string | null; now?: number }): boolean {
  const now = o.now ?? Date.now();
  if (!o.since) return false;
  if (o.snoozeUntil && Date.parse(o.snoozeUntil) > now) return false;
  const from = Math.max(Date.parse(o.since), o.lastOut ? Date.parse(o.lastOut) : 0);
  return now - from >= 7 * DAY;
}

/* lastBackup: the newest of the last saved copy and the last copy in Google Drive. */
export function sendDue(lastBackup: string | null, now = Date.now()): boolean {
  const out = [sentOutAt(), lastBackup].filter(Boolean).sort().pop() ?? null;
  return sendCardDue({ lastOut: out, since: since(now), snoozeUntil: getLocal(SNOOZE), now });
}
