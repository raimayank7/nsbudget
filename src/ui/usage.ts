/* Counting NSBudget's users (owner 11 Dec 2026: "app users"). With no ID: once ever per install "started", and once a day
   "opened today", sent to our own Cloudflare counter (counter/worker.ts). Nothing else leaves the phone: no entries, no
   amounts, no device details. Settings › Problems and counting turns it off. Only NSBudget calls it (main.tsx sets
   hooks.countUse); the Companion on a computer never does, so nobody is counted twice. */
const API = 'https://nsbudget-count.send-meet.workers.dev';
const OFF = 'nsbudget-count-off', STARTED = 'nsbudget-count-started', DAY = 'nsbudget-count-day';
const get = (k: string): string => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } };
const put = (k: string, v: string): void => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* fine */ } };
const today = (): string => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

export const counting = (): boolean => get(OFF) !== '1';
export const setCounting = (on: boolean): void => put(OFF, on ? '' : '1');

const send = (path: string): Promise<boolean> =>
  fetch(API + path, { method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' }).then((r) => r.ok, () => false);

export function countUse(): void {
  if (!counting() || !navigator.onLine) return;
  if (!get(STARTED)) void send('/install').then((ok) => ok && put(STARTED, '1'));
  if (get(DAY) !== today()) { const t = today(); void send('/open').then((ok) => ok && put(DAY, t)); }
}
