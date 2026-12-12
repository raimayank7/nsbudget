/* Copies kept inside NSBudget, on phones and tablets (owner, 12 Dec 2026). Chrome on Android asks "Allow this site to edit
   files?" over the app for a folder, which feels like a website, not an app. So phones never use a folder: NSBudget keeps a copy
   for each day of the week and each month in its own storage, with no question, and asks once a week to send one out.

   Kept in IndexedDB, in a small database of its own (not the budget's), because:
   - IndexedDB works the same in Chrome, Samsung Internet, Firefox and Safari on every phone NSBudget supports; OPFS needs
     createWritable (Safari 26 and later only) or a worker for writing, so it would need two ways of saving;
   - a restore replaces the budget database, and must not take these copies with it;
   - one transaction puts both copies in, so a copy is never half written.
   They go if the app's data is cleared, like the budget itself, which is why the weekly card asks to send one out. */
import { sameBytes, sha256, type Bytes } from '../../shared/bytes';
import { db } from '../core/db';
import { BackupError } from './file';
import { makeBackup } from './service';

export type InsideCopy = { name: string; at: string; size: number; sum: string; bytes: Bytes };
export type CopyInfo = Omit<InsideCopy, 'bytes'>;

const NAME = 'nsbudget-copies';
const STORE = 'copies';
const META = 'meta';
/* monthly copies kept; older months are removed so the phone's storage does not fill up */
export const MONTHS_KEPT = 12;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/* The same names the folder copies have: one for the weekday and one for the month. */
export function slotNames(now: Date): [string, string] {
  return [`NSBudget-${DAYS[now.getDay()]}.nsbudget`, `NSBudget-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}.nsbudget`];
}

const MONTHLY = /^NSBudget-(\d{4})-(\d\d)\.nsbudget$/;
/* monthly copies to remove: all but the newest MONTHS_KEPT */
export function oldMonths(names: string[], keep = MONTHS_KEPT): string[] {
  return names.filter((n) => MONTHLY.test(n)).sort().reverse().slice(keep);
}

/* Weekdays first (newest first), then months (newest first). */
export function sortCopies<T extends { name: string; at: string }>(list: T[]): T[] {
  const month = (n: string): boolean => MONTHLY.test(n);
  return [...list].sort((a, b) => Number(month(a.name)) - Number(month(b.name)) || (month(a.name) ? b.name.localeCompare(a.name) : b.at.localeCompare(a.at)));
}

const hex = (b: Bytes): string => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

let opened: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((ok, bad) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore(STORE, { keyPath: 'name' });
      r.result.createObjectStore(META);
    };
    r.onsuccess = () => {
      const d = r.result;
      /* another tab with newer code wants to change this database: let it */
      d.onversionchange = () => { d.close(); opened = null; };
      ok(d);
    };
    r.onerror = () => { opened = null; bad(r.error); };
    r.onblocked = () => { opened = null; bad(new BackupError('Close NSBudget in other tabs, then try again.')); };
  });
  return opened;
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, bad) => { r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
}
function done(t: IDBTransaction): Promise<void> {
  return new Promise((ok, bad) => { t.oncomplete = () => ok(); t.onerror = () => bad(t.error); t.onabort = () => bad(t.error ?? new Error('aborted')); });
}

export async function listCopies(): Promise<CopyInfo[]> {
  const d = await open();
  const all = await req(d.transaction(STORE).objectStore(STORE).getAll() as IDBRequest<InsideCopy[]>);
  return sortCopies(all.map(({ name, at, size, sum }) => ({ name, at, size, sum })));
}

export async function readCopy(name: string): Promise<Bytes> {
  const d = await open();
  const c = await req(d.transaction(STORE).objectStore(STORE).get(name) as IDBRequest<InsideCopy | undefined>);
  if (!c) throw new BackupError('This copy is no longer here.');
  const bytes = c.bytes instanceof Uint8Array ? c.bytes : new Uint8Array(c.bytes as ArrayBuffer);
  if (bytes.length !== c.size || hex(await sha256(bytes)) !== c.sum) throw new BackupError('This copy did not pass its check. Use another one.');
  return bytes;
}

async function getMeta<T>(key: string): Promise<T | undefined> {
  const d = await open();
  return req(d.transaction(META).objectStore(META).get(key) as IDBRequest<T | undefined>);
}
async function setMeta(key: string, value: unknown): Promise<void> {
  const d = await open();
  const t = d.transaction(META, 'readwrite');
  t.objectStore(META).put(value, key);
  await done(t);
}

/* the newest history number in the last inside copy, and when the first one was made */
export const copiedSeq = async (): Promise<number> => (await getMeta<number>('seq')) ?? 0;
export const firstCopyAt = async (): Promise<string | null> => (await getMeta<string>('first')) ?? null;

let busy: Promise<void> | null = null;

/* Saves the day's and the month's copy, then reads both back and checks their size and sum. */
export function saveInside(now = new Date()): Promise<void> {
  busy ??= (async () => {
    const { file, seq } = await makeBackup();
    const at = now.toISOString();
    const sum = hex(await sha256(file));
    const names = slotNames(now);
    const d = await open();
    try {
      const t = d.transaction(STORE, 'readwrite');
      const s = t.objectStore(STORE);
      for (const name of names) s.put({ name, at, size: file.length, sum, bytes: file } satisfies InsideCopy);
      const keys = (await req(s.getAllKeys())) as string[];
      for (const old of oldMonths([...new Set([...keys, ...names])])) s.delete(old);
      await done(t);
    } catch {
      throw new BackupError('NSBudget could not keep a copy inside the app. The phone may be low on space.');
    }
    for (const name of names) {
      const back = await readCopy(name).catch(() => null);
      if (!back || !sameBytes(await sha256(back), await sha256(file))) throw new BackupError('The copy inside the app did not pass its check.');
    }
    await setMeta('seq', seq);
    if (!(await getMeta<string>('first'))) await setMeta('first', at);
  })().finally(() => {
    busy = null;
  });
  return busy;
}

/* For tests: empties the copies. */
export async function clearInside(): Promise<void> {
  const d = await open();
  const t = d.transaction([STORE, META], 'readwrite');
  t.objectStore(STORE).clear();
  t.objectStore(META).clear();
  await done(t);
}

/* There is something newer than the last inside copy. */
export async function insideBehind(): Promise<boolean> {
  return ((await db.history.orderBy('seq').last())?.seq ?? 0) > (await copiedSeq());
}

/* ---- Sending a copy out, once a week ---- */

const SENT = 'nsbudget-sent-out';
const SNOOZE = 'nsbudget-send-snooze';
const DAY = 864e5;

const getLocal = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const setLocal = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

/* Device-only: when a copy last left the app (Save a backup, Share, or this card). */
export const noteSentOut = (now = new Date()): void => setLocal(SENT, now.toISOString());
export const sentOutAt = (): string | null => getLocal(SENT);
/* Not now: a week. Later: tomorrow. */
export const snoozeSend = (days: number, now = Date.now()): void => setLocal(SNOOZE, new Date(now + days * DAY).toISOString());

/* The card shows when there is a copy inside, nothing has gone out for 7 days (counting from the first inside copy when nothing
   has gone out yet), and it is not put off. */
export function sendCardDue(o: { lastOut: string | null; firstCopy: string | null; snoozeUntil: string | null; now?: number }): boolean {
  const now = o.now ?? Date.now();
  if (!o.firstCopy) return false;
  if (o.snoozeUntil && Date.parse(o.snoozeUntil) > now) return false;
  const from = Math.max(Date.parse(o.firstCopy), o.lastOut ? Date.parse(o.lastOut) : 0);
  return now - from >= 7 * DAY;
}

export async function sendDue(lastFile: string | null, now = Date.now()): Promise<boolean> {
  const out = [sentOutAt(), lastFile].filter(Boolean).sort().pop() ?? null;
  return sendCardDue({ lastOut: out, firstCopy: await firstCopyAt(), snoozeUntil: getLocal(SNOOZE), now });
}

/* The newest copy, for sending out. */
export async function newestCopy(): Promise<{ name: string; bytes: Bytes } | null> {
  const list = (await listCopies()).sort((a, b) => b.at.localeCompare(a.at));
  if (!list[0]) return null;
  return { name: list[0].name, bytes: await readCopy(list[0].name) };
}
