/* Backups in the person's own Google Drive (owner, 12 Dec 2026). Android apps are backed up to Google Drive by Android itself;
   data inside Chrome is not, so NSBudget does it, the way WhatsApp backs up chats.

   How it works:
   - The person taps "Back up to Google Drive" once and signs in with Google. NSBudget asks only for "files this app creates"
     (drive.file), so it can never see anything else in their Drive.
   - Google gives a web page a one-hour key only. A small helper (drive-helper/, a Cloudflare Worker) keeps the secret Google
     needs to give a fresh key, so after the first sign-in no Google window opens again. The helper sees sign-in keys only; the
     budget goes from this device straight to Google Drive.
   - While NSBudget is open, the latest backup goes to the folder "NSBudget backups" in their Drive when something changed, at
     most every six hours. It is one file, NSBudget backup.nsbudget, replaced each time (owner: no daily and monthly copies).
   - The long-lived Google key stays on this device only (device table, never in backups or synced).

   Nothing here runs unless the Google sign-in ID is filled in at build time (VITE_DRIVE_CLIENT). */
import { sameBytes, sha256, type Bytes } from '../../shared/bytes';
import { db, getDevice, setDevice } from '../core/db';
import { BackupError } from './file';
import { isDemo } from '../demoFlag';
import { makeBackup, noteBackup } from './service';

export const CLIENT_ID: string = (import.meta.env.VITE_DRIVE_CLIENT as string | undefined) ?? '';
export const HELPER = 'https://nsbudget-drive.send-meet.workers.dev';
const AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const FOLDER = 'NSBudget backups';
export const FILE = 'NSBudget backup.nsbudget';
const EVERY = 6 * 3600e3;
const PENDING = 'nsbudget-drive-pending';
const RETURNED = 'nsbudget-drive-returned';

export const driveOn = (): boolean => CLIENT_ID !== '';

/* Kept on this device only. */
/* stale: set when the backup password is set or removed (service.ts), so the copy in Drive is made again */
type Saved = { refresh: string; folder?: string; last?: string; seq?: number; again?: boolean; at?: string; stale?: number };
export type DriveState = { state: 'off' | 'on' | 'again'; last: string | null };
export type DriveCopy = { id: string; name: string; at: string; size: number };

const read = (): Promise<Saved | null> => getDevice<Saved>('drive');
const write = (s: Saved | null): Promise<void> => setDevice('drive', s);

export async function driveState(): Promise<DriveState> {
  const s = await read();
  if (!s) return { state: 'off', last: null };
  return { state: s.again ? 'again' : 'on', last: s.last ?? null };
}

/* ---- Signing in ---- */

const b64url = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = (n: number): string => b64url(crypto.getRandomValues(new Uint8Array(n)));
const redirect = (): string => location.origin + '/app/';

/* Must run straight after a tap. The app itself goes to Google's sign-in page and comes back to /app/. */
export async function startDrive(): Promise<void> {
  if (!driveOn()) throw new BackupError('Google Drive backup is not set up yet.');
  if (isDemo()) throw new BackupError('Google Drive backup is not part of the demo. Install NSBudget to back up your own budget.');
  const verifier = random(48);
  const state = random(18);
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  sessionStorage.setItem(PENDING, JSON.stringify({ verifier, state }));
  const q = new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: redirect(), response_type: 'code', scope: SCOPE, access_type: 'offline',
    prompt: 'consent', include_granted_scopes: 'true', code_challenge: challenge, code_challenge_method: 'S256', state });
  location.assign(`${AUTH}?${q}`);
}

/* Runs first thing when the app opens: takes Google's answer out of the address, so it is never kept in history. */
export function takeDriveReturn(): void {
  const q = new URLSearchParams(location.search);
  if (!q.has('state') || !(q.has('code') || q.has('error'))) return;
  let pending: { verifier: string; state: string } | null = null;
  try { pending = JSON.parse(sessionStorage.getItem(PENDING) ?? 'null'); } catch { /* nothing waiting */ }
  sessionStorage.removeItem(PENDING);
  if (pending && q.get('state') === pending.state) {
    sessionStorage.setItem(RETURNED, JSON.stringify(q.has('code') ? { code: q.get('code'), verifier: pending.verifier } : { error: q.get('error') }));
  }
  history.replaceState(null, '', location.pathname + '#/backup');
}

async function helper<T>(path: string, body: object): Promise<T & { ok: boolean; why?: string }> {
  let r: Response;
  try {
    r = await fetch(HELPER + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new BackupError('Google Drive could not be reached. Check the internet connection.');
  }
  try { return (await r.json()) as T & { ok: boolean; why?: string }; } catch { return { ok: false, why: 'bad' } as T & { ok: boolean; why?: string }; }
}

let key: { token: string; until: number } | null = null;

/* After coming back from Google: '' when nothing was waiting, 'on' when Drive backup is now on, or a message. */
export async function finishDrive(): Promise<'' | 'on' | string> {
  const raw = sessionStorage.getItem(RETURNED);
  if (!raw) return '';
  sessionStorage.removeItem(RETURNED);
  const r = JSON.parse(raw) as { code?: string; verifier?: string; error?: string };
  if (!r.code) return r.error === 'access_denied' ? 'Online backup was not turned on.' : 'Google sign-in did not finish. Try again.';
  const k = await helper<{ access?: string; refresh?: string; expires?: number }>('/code', { code: r.code, verifier: r.verifier, redirect: redirect() });
  if (!k.ok || !k.access || !k.refresh) return 'Google sign-in did not finish. Try again.';
  key = { token: k.access, until: Date.now() + ((k.expires ?? 3600) - 120) * 1000 };
  const old = await read();
  await write({ refresh: k.refresh, folder: old?.folder, last: old?.last, seq: old?.seq, at: old?.at, stale: old?.stale });
  return 'on';
}

async function token(): Promise<string> {
  if (key && key.until > Date.now()) return key.token;
  const s = await read();
  if (!s) throw new BackupError('Google Drive backup is off.');
  if (s.again) throw new BackupError('Google asks you to sign in again. Tap Sign in again on the Backup screen.');
  const k = await helper<{ access?: string; expires?: number }>('/refresh', { refresh: s.refresh });
  if (!k.ok || !k.access) {
    if (k.why === 'again') {
      const now = await read();   /* not written back if online backup was stopped meanwhile */
      if (now) await write({ ...now, again: true });
      throw new BackupError('Google asks you to sign in again. Tap Sign in again on the Backup screen.');
    }
    throw new BackupError('Google Drive could not be reached. NSBudget will try again later.');
  }
  key = { token: k.access, until: Date.now() + ((k.expires ?? 3600) - 120) * 1000 };
  return key.token;
}

/* ---- Drive ---- */

async function drive(url: string, init: RequestInit = {}): Promise<Response> {
  let r: Response;
  try {
    r = await fetch(url, { ...init, headers: { ...(init.headers as Record<string, string> | undefined), authorization: 'Bearer ' + (await token()) } });
  } catch (e) {
    if (e instanceof BackupError) throw e;
    throw new BackupError('Google Drive could not be reached. Check the internet connection.');
  }
  if (r.status === 401) key = null;
  if (r.status === 403 || r.status === 507) {
    const t = await r.text();
    if (/storageQuota|quotaExceeded/i.test(t)) throw new BackupError('Your Google Drive is full. Make space in Drive, then NSBudget will try again.');
  }
  if (!r.ok) throw new BackupError('Google Drive did not save the copy. NSBudget will try again later.');
  return r;
}

const esc = (s: string): string => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

async function find(q: string): Promise<{ id: string; name: string; modifiedTime: string; size?: string }[]> {
  const p = new URLSearchParams({ q, spaces: 'drive', fields: 'files(id,name,modifiedTime,size)', pageSize: '100' });
  return ((await (await drive(`${API}/files?${p}`)).json()) as { files?: { id: string; name: string; modifiedTime: string; size?: string }[] }).files ?? [];
}

/* The folder NSBudget made. With drive.file it can only see folders and files it made itself. */
async function folder(): Promise<string> {
  const s = await read();
  if (s?.folder) {
    const ok = await drive(`${API}/files/${encodeURIComponent(s.folder)}?fields=id,trashed`).then(async (r) => !((await r.json()) as { trashed?: boolean }).trashed).catch(() => false);
    if (ok) return s.folder;
  }
  const found = await find(`name = '${esc(FOLDER)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`);
  let id = found[0]?.id;
  if (!id) {
    const r = await drive(`${API}/files?fields=id`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: FOLDER, mimeType: 'application/vnd.google-apps.folder' }) });
    id = ((await r.json()) as { id: string }).id;
  }
  const now = await read();
  if (now) await write({ ...now, folder: id });
  return id;
}

async function put(dir: string, name: string, bytes: Bytes, existing: string | undefined): Promise<{ id: string; at?: string }> {
  const meta = existing ? {} : { name, parents: [dir], mimeType: 'application/octet-stream' };
  const cut = 'nsbudget' + random(12);
  const head = `--${cut}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${cut}\r\ncontent-type: application/octet-stream\r\n\r\n`;
  const body = new Blob([head, bytes, `\r\n--${cut}--`]);
  const url = existing ? `${UPLOAD}/files/${encodeURIComponent(existing)}?uploadType=multipart&fields=id,size,modifiedTime` : `${UPLOAD}/files?uploadType=multipart&fields=id,size,modifiedTime`;
  const r = await drive(url, { method: existing ? 'PATCH' : 'POST', headers: { 'content-type': `multipart/related; boundary=${cut}` }, body });
  const saved = (await r.json()) as { id: string; size?: string; modifiedTime?: string };
  if (Number(saved.size) !== bytes.length) throw new BackupError('The copy in Google Drive did not pass its check. NSBudget will try again later.');
  return { id: saved.id, at: saved.modifiedTime };
}

/* The copy in Drive, or null when there is none yet. */
export async function driveCopy(): Promise<DriveCopy | null> {
  const dir = await folder();
  const f = (await find(`'${esc(dir)}' in parents and trashed = false and name = '${esc(FILE)}'`))[0];
  return f ? { id: f.id, name: f.name, at: f.modifiedTime, size: Number(f.size) || 0 } : null;
}

export async function readDrive(id: string): Promise<Bytes> {
  return new Uint8Array(await (await drive(`${API}/files/${encodeURIComponent(id)}?alt=media`)).arrayBuffer());
}

let busy: Promise<boolean> | null = null;
let busyForced = false;

/* Replaces the copy in Drive with the latest backup. Without force: only when something changed and six hours have passed.
   Returns true when a copy was saved. */
export function saveToDrive(force = false, now = new Date()): Promise<boolean> {
  if (busy && (!force || busyForced)) return busy;
  /* 'Back up now' during a quiet run: wait for that one, then really save */
  const earlier = busy?.catch(() => false);
  const run = async (): Promise<boolean> => {
    const s = await read();
    if (!s || s.again) return false;
    /* checked before making the file, which takes a moment with a big budget */
    const seq = (await db.history.orderBy('seq').last())?.seq ?? 0;
    if (!force && s.last && !s.stale && (seq <= (s.seq ?? 0) || now.getTime() - Date.parse(s.last) < EVERY)) return false;
    const b = await makeBackup();
    const dir = await folder();
    const there = await find(`'${esc(dir)}' in parents and trashed = false and name = '${esc(FILE)}'`);
    /* never replace a copy this device did not write or bring back (a device that backed up before `at` was kept is trusted once) */
    if (there[0] && (s.at ? there[0].modifiedTime !== s.at : !s.last)) throw new BackupError('Google Drive already holds a backup that this device did not make. Press Bring back from Drive first. To keep this budget instead, delete NSBudget backup.nsbudget from the NSBudget backups folder in your Drive.');
    const { id, at } = await put(dir, FILE, b.file, there[0]?.id);
    /* read it back and compare */
    if (!sameBytes(await sha256(await readDrive(id)), await sha256(b.file))) throw new BackupError('The copy in Google Drive did not pass its check. NSBudget will try again later.');
    const latest = await read();
    if (!latest) return false;   /* online backup was stopped while this ran: it stays off */
    await write({ ...latest, last: now.toISOString(), seq: b.seq, at, stale: latest.stale === s.stale ? undefined : latest.stale });
    await noteBackup('lastDrive', b.seq);
    return true;
  };
  const mine: Promise<boolean> = (earlier ? earlier.then(run) : run()).finally(() => {
    if (busy === mine) busy = null;
  });
  busy = mine;
  busyForced = force;
  return mine;
}

/* The person has restored the Drive copy made at `at`: from now on this device may replace it. */
export async function adoptDrive(at: string): Promise<void> {
  const s = await read();
  if (s) await write({ ...s, at });
}

/* Stop Drive backup: Google forgets NSBudget's access. The copies already in Drive stay there. */
export async function stopDrive(): Promise<void> {
  const s = await read();
  key = null;
  await write(null);
  if (s) await helper('/revoke', { token: s.refresh }).catch(() => undefined);
}
