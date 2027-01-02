/* Makes backups, saves copies to a chosen folder, and remembers when to remind the person. */
import { sameBytes, sha256, type Bytes } from '../../shared/bytes';
import { db, getDevice, onChange, readAll, setDevice } from '../core/db';
import { BackupError, makeFile, type BackupKeys } from './file';
import { toBytes } from './data';
import { onPhone } from '../core/place';
import { dropOldCopies } from './inside';

export type BackupStatus = {
  /* The last file the person asked for, and the last copy saved in the folder. */
  lastFile: string | null; lastFolder: string | null;
  /* The last copy saved in Google Drive (drive.ts). Missing in status saved before 12 Dec 2026. */
  lastDrive?: string | null;
  /* The newest history number in the last backup. Later changes are not in it. */
  seq: number;
  /* The newest history number in the last folder copy: a file saved or a Drive copy does not bring the folder up to date. */
  folderSeq?: number;
};

const DAY = 864e5;
const EMPTY: BackupStatus = { lastFile: null, lastFolder: null, seq: 0 };

export const getKeys = (): Promise<BackupKeys | null> => getDevice<BackupKeys>('backup-keys');
export const getStatus = async (): Promise<BackupStatus> => (await getDevice<BackupStatus>('backup-status')) ?? EMPTY;

const newestSeq = async (): Promise<number> => (await db.history.orderBy('seq').last())?.seq ?? 0;

export async function waitingChanges(): Promise<number> {
  return db.history.where('seq').above((await getStatus()).seq).count();
}

export async function folderBehind(): Promise<boolean> {
  return (await db.history.where('seq').above((await getStatus()).folderSeq ?? 0).count()) > 0;
}

/* The copy in Google Drive is made again after the password changes (drive.ts). */
async function driveStale(): Promise<void> {
  const d = await getDevice<object>('drive');
  if (d) await setDevice('drive', { ...d, stale: Date.now() });
}

/* Stops locking new backups. Backups made earlier keep their password. */
export const dropKeys = (): Promise<void> => db.transaction('rw', db.device, async () => {
  await setDevice('backup-keys', null);
  await driveStale();
});

/* After new keys are made, every change needs a new backup. */
export async function saveKeys(keys: BackupKeys): Promise<void> {
  await db.transaction('rw', db.device, async () => {
    await setDevice('backup-keys', keys);
    await setDevice('backup-status', null);
    await driveStale();
  });
}

export async function makeBackup(): Promise<{ file: Bytes; seq: number; entries: number }> {
  const keys = await getKeys();
  const data = await readAll();
  const seq = data.history.reduce((n, h) => Math.max(n, h.seq), 0);
  try {
    return { file: await makeFile(toBytes(data), keys), seq, entries: data.entries.length };
  } catch (e) {
    if (data.files?.length && e instanceof BackupError && e.message.includes('too large')) throw new BackupError('The photos and PDFs attached to your entries make the backup larger than 200 MB. Remove some large attachments (also from Trash), then try again.');
    throw e;
  }
}

export async function noteBackup(how: 'lastFile' | 'lastFolder' | 'lastDrive', seq: number): Promise<void> {
  await db.transaction('rw', db.device, async () => {
    const s = await getStatus();
    await setDevice('backup-status', { ...s, [how]: new Date().toISOString(), seq: Math.max(s.seq, seq), ...(how === 'lastFolder' && { folderSeq: seq }) });
  });
}

/* After a restore, the history numbers may be different. Everything in the restored file is already in that backup. */
export async function noteRestore(): Promise<void> {
  await setDevice('backup-status', { ...(await getStatus()), seq: await newestSeq(), folderSeq: 0 });
}

/* A new budget's starting accounts and categories are not counted as changes waiting for a backup (Office PC test,
   11 Dec 2026: a brand-new budget said '16 changes are not backed up yet'). Counting starts from here. */
export async function noteFreshBudget(): Promise<void> {
  await setDevice('backup-status', { ...(await getStatus()), seq: await newestSeq() });
}

/* After undoing a restore, it is not known what is in a backup, so everything counts as waiting. */
export async function noteAllWaiting(): Promise<void> {
  await setDevice('backup-status', { ...(await getStatus()), seq: 0, folderSeq: 0 });
}

export type Reminder = { text: string; urgent: boolean } | null;

export function reminderFor(_hasKeys: boolean, s: BackupStatus, waiting: number, now = Date.now()): Reminder {
  if (!waiting) return null;
  const changes = waiting === 1 ? '1 change is' : `${waiting.toLocaleString('en-IN')} changes are`;
  const last = Math.max(...[s.lastFile, s.lastFolder, s.lastDrive].map((x) => (x ? Date.parse(x) : 0)));
  if (!last) return waiting >= 5 ? { text: `${changes} not backed up yet.`, urgent: waiting >= 50 } : null;
  const days = Math.floor((now - last) / DAY);
  if (days >= 7 || waiting >= 100) return { text: `${changes} not in a backup. The last one was ${days <= 0 ? 'today' : days === 1 ? '1 day ago' : `${days} days ago`}.`, urgent: days >= 30 };
  return null;
}

/* ---- Copies in a folder (supported computer browsers only). Phones and tablets keep no copies by themselves (inside.ts):
   a folder there makes the browser ask "Allow this site to edit files?" over the app (owner, 12 Dec 2026). ---- */

type Perms = { queryPermission(o: { mode: 'readwrite' }): Promise<PermissionState>; requestPermission(o: { mode: 'readwrite' }): Promise<PermissionState> };
type Folder = FileSystemDirectoryHandle & Partial<Perms>;

export const canUseFolder = (): boolean => !onPhone() && typeof (window as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';

/* Its own folder only (owner 6 Dec 2026): NSBudget makes (or uses) a folder called NSBudget inside the one chosen and keeps only
   that folder. The folder that was chosen is not kept, so after a restart the browser can let NSBudget into its own folder only,
   never into the rest of Documents or the phone's storage. The browser itself never lets a web app outside a folder it was given. */
export const OWN_FOLDER = 'NSBudget';
async function ownFolder(picked: Folder): Promise<Folder> {
  return picked.name === OWN_FOLDER ? picked : ((await picked.getDirectoryHandle(OWN_FOLDER, { create: true })) as Folder);
}
export async function chooseFolder(): Promise<boolean> {
  const pick = (window as unknown as { showDirectoryPicker(o: object): Promise<Folder> }).showDirectoryPicker;
  try {
    await setDevice('backup-folder', await ownFolder(await pick({ id: 'nsbudget', mode: 'readwrite', startIn: 'documents' })));
    return true;
  } catch (e) {
    if ((e as Error).name === 'AbortError') return false;
    throw new BackupError('This folder could not be used. Choose another one.');
  }
}

export const forgetFolder = (): Promise<void> => setDevice('backup-folder', null);

export type FolderState = { state: 'none' | 'ready' | 'ask'; name: string };
export async function folderState(): Promise<FolderState> {
  const f = onPhone() ? null : await getDevice<Folder>('backup-folder');
  if (!f) return { state: 'none', name: '' };
  const p = f.queryPermission ? await f.queryPermission({ mode: 'readwrite' }).catch(() => 'denied' as const) : 'granted';
  return { state: p === 'granted' ? 'ready' : 'ask', name: f.name };
}

/* Must run straight after a click, or the browser will not ask. */
export async function allowFolder(): Promise<boolean> {
  if (onPhone()) return false;
  const f = await getDevice<Folder>('backup-folder');
  return !!f && (!f.requestPermission || (await f.requestPermission({ mode: 'readwrite' })) === 'granted');
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/* The browser replaces the old file only after the new one is fully written. The new file is then read back and checked. */
async function writeFile(folder: Folder, name: string, bytes: Bytes): Promise<void> {
  const h = await folder.getFileHandle(name, { create: true });
  const w = await h.createWritable();
  try {
    await w.write(bytes);
    await w.close();
  } catch (e) {
    await w.abort().catch(() => undefined);
    throw e;
  }
  const back = new Uint8Array(await (await h.getFile()).arrayBuffer());
  if (!sameBytes(await sha256(back), await sha256(bytes))) throw new BackupError('The copy in the folder did not pass its check.');
}

let busy: Promise<void> | null = null;
let queued: Promise<void> | null = null;

/* Keeps one copy for each day of the week, and one for each month. */
export function saveToFolder(now = new Date()): Promise<void> {
  /* asked while a copy is being written: one more follows it, so changes made since it read the budget are in the folder too */
  if (busy) {
    queued ??= busy.catch(() => undefined).then(() => {
      queued = null;
      return busy ?? saveToFolder(now);
    });
    return queued;
  }
  busy = (async () => {
    let folder = await getDevice<Folder>('backup-folder');
    if (!folder) throw new BackupError('Choose a folder first.');
    if ((await folderState()).state !== 'ready') throw new BackupError('Allow NSBudget to use the folder again.');
    /* a folder chosen before 1.8: move into its own NSBudget folder inside it, and keep only that from now on */
    if (folder.name !== OWN_FOLDER) {
      folder = await ownFolder(folder);
      await setDevice('backup-folder', folder);
    }
    const { file, seq } = await makeBackup();
    try {
      await writeFile(folder, `NSBudget-${DAYS[now.getDay()]}.nsbudget`, file);
      await writeFile(folder, `NSBudget-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}.nsbudget`, file);
    } catch (e) {
      throw e instanceof BackupError ? e : new BackupError('The copy could not be saved. Check that the folder is still there and has free space.');
    }
    await noteBackup('lastFolder', seq);
  })().finally(() => {
    busy = null;
  });
  return busy;
}

/* Never on phones any more (owner, 12 Dec 2026): Chrome's own "Allow this site to edit files?" box over the app felt like a
   website. Phones keep no copies by themselves (inside.ts). Kept for a computer that says it is Android, which does not happen today.
   Android (owner 6 Dec 2026, as in NSBiz): Chrome there takes the folder permission back seconds after Allow, so a copy is saved once a
   day: on the first tap of the day NSBudget asks for the folder (the browser only asks straight after a tap) and saves at once. */
const ANDROID = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
export function startDailyCopy(problem: (text: string) => void): () => void {
  if (!ANDROID || onPhone()) return () => undefined;
  const today = (): string => new Date().toISOString().slice(0, 10);
  const tap = (): void => {
    void (async () => {
      const f = await getDevice<Folder>('backup-folder');
      if (!f || localStorage.getItem('nsbudget-day-copy') === today()) return;
      localStorage.setItem('nsbudget-day-copy', today());
      if ((await folderState()).state !== 'ready' && !(await allowFolder())) return;
      await saveToFolder();
      problem('');
    })().catch((e) => problem(e instanceof BackupError ? e.message : 'The copy could not be saved in the folder.'));
  };
  addEventListener('pointerup', tap, true);
  return () => removeEventListener('pointerup', tap, true);
}

/* While the app is open, saves a copy in the folder one minute after the last change, but never waits more than ten minutes (a
   computer only). On every device, also the Google Drive backup when it is on (drive.ts). A phone never asks the browser for a
   folder: one chosen before is forgotten quietly. */
export function startAutoCopies(problem: (text: string) => void, wait = 60_000, longest = 600_000): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let first = 0;
  let stopped = false;
  const phone = onPhone();
  if (phone) {
    void getDevice('backup-folder').then((f) => (f ? forgetFolder() : undefined)).catch(() => undefined);
    dropOldCopies();
  }
  /* Google Drive (when turned on): at most every six hours, only when something changed. */
  const toDrive = async (): Promise<void> => {
    const drive = await import('./drive');
    if (!stopped && drive.driveOn()) await drive.saveToDrive();
  };
  /* a folder problem that is still there is not cleared by the hourly Drive look */
  let folderFailed = false;
  const go = async (): Promise<void> => {
    first = 0;
    if (stopped) return;
    let failed: unknown = null;
    if (!phone && (await folderState()).state === 'ready' && (await folderBehind())) {
      await saveToFolder().catch((e) => { failed = e; });
    }
    folderFailed = failed !== null;
    await toDrive();   /* a folder that cannot be written does not hold back the Drive copy */
    if (failed) throw failed;
    problem('');
  };
  /* a change made just before the six hours were up still reaches Drive, even if nothing else changes */
  const hourly = setInterval(() => void toDrive().then(() => { if (!folderFailed) problem(''); }).catch((e) => problem(e instanceof BackupError ? e.message : 'Google Drive did not save the copy.')), 3600e3);
  const soon = (): void => {
    clearTimeout(timer);
    first ||= Date.now();
    timer = setTimeout(() => void go().catch((e) => problem(e instanceof BackupError ? e.message : phone ? 'Google Drive did not save the copy.' : 'The copy could not be saved in the folder.')), Math.max(0, Math.min(wait, first + longest - Date.now())));
  };
  const stopWatching = onChange(soon);
  soon();
  return () => {
    stopped = true;
    clearInterval(hourly);
    clearTimeout(timer);
    stopWatching();
  };
}
