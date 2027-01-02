/* Backups: set up, make, check, restore, and copies in a folder. */
import { ArchiveRestore, CloudUpload, FolderSync, KeyRound, Save, Undo2 } from 'lucide-react';
import { SponsorCard } from './Offers';
import { hooks } from '../core/hooks';
import type { News } from './Home';
import { useState, useEffect } from 'react';
import { openBackup, type BackupData } from '../backup/data';
import { BackupError, isLocked, makeKeys, MAX_FILE, MIN_PASSPHRASE, type Unlock } from '../backup/file';
import { getPin } from '../core/pin';
import { onPhone } from '../core/place';
import { noteSentOut } from '../backup/inside';
import { adoptDrive, driveCopy, driveOn, driveState, readDrive, saveToDrive, startDrive, stopDrive } from '../backup/drive';
import {
  allowFolder, canUseFolder, chooseFolder, dropKeys, folderState, forgetFolder, getKeys, getStatus, makeBackup, noteAllWaiting, noteBackup, noteRestore, reminderFor,
  saveKeys, saveToFolder, waitingChanges,
} from '../backup/service';
import { hasBudget, replaceAll, safetyCopy, undoRestore } from '../core/db';
import { showDate } from '../core/money';
import { Ask, Busy, clearDrafts, count, Field, giveFile, Loading, Problem, refresh, say, showTime, stamp, Text, Tick, useData, useJob } from './kit';

/* ---- Choosing how to open a backup. Also used if the PIN is forgotten. ---- */

export function UnlockFields({ by, setBy, secret, setSecret, setKeyFile }: {
  by: Unlock['by']; setBy: (b: Unlock['by']) => void; secret: string; setSecret: (s: string) => void; setKeyFile: (f: File | null) => void;
}) {
  return (
    <>
      <Field label="Open it with">{(id) => (
        <select id={id} name="by" value={by} onChange={(e) => {
          setBy(e.target.value as Unlock['by']);
          setSecret('');
          setKeyFile(null);
        }}>
          <option value="passphrase">Password</option><option value="recovery">Recovery code</option><option value="keyfile">Key file</option>
        </select>)}
      </Field>
      {by === 'keyfile' ? <Field label="Key file">{(id) => <input id={id} name="keyfile" type="file" onChange={(e) => setKeyFile(e.target.files?.[0] ?? null)} />}</Field>
        : <Text label={by === 'passphrase' ? 'Password' : 'Recovery code'} name="secret" type={by === 'passphrase' ? 'password' : 'text'} autoCapitalize="off" spellCheck={false} maxLength={1000} value={secret} set={setSecret} />}
    </>
  );
}

export async function toUnlock(by: Unlock['by'], secret: string, keyFile: File | null): Promise<Unlock> {
  if (by !== 'keyfile') {
    if (!secret.trim()) throw new BackupError(by === 'passphrase' ? 'Type the password.' : 'Type the recovery code.');
    return { by, value: secret };
  }
  if (!keyFile || keyFile.size > 10_000) throw new BackupError('Choose your NSBudget key file.');
  return { by, value: await keyFile.text() };
}

/* ---- Set up ---- */

export function KeySetup({ done, cancel, cancelText = 'Cancel' }: { done: () => void; cancel: () => void; cancelText?: string }) {
  const [pass, setPass] = useState('');
  const [again, setAgain] = useState('');
  const [wantFile, setWantFile] = useState(false);
  const [made, setMade] = useState<Awaited<ReturnType<typeof makeKeys>> | null>(null);
  const [kept, setKept] = useState(false);
  const [note, setNote] = useState('');
  const job = useJob();
  if (made) {
    return (
      <div data-keys-made>
        <h3>Your recovery code</h3>
        <p>It opens your locked backups if you forget the password. Write it on paper and keep it safe. <strong>NSBudget will not show it again.</strong></p>
        <p className="keep" data-recovery>{made.recoveryCode}</p>
        {made.keyFile ? <>
          <h3>Your key file</h3>
          <p>It can open your locked backups without the password. Keep it private, and do not keep it in the same place as your backups.</p>
          <button type="button" onClick={() => void giveFile(`NSBudget-key-${stamp()}.nsbkey`, made.keyFile!, 'application/json').then((r) => setNote(r.text))}>Save key file</button>
          <p role="status">{note}</p>
        </> : null}
        <Tick label={made.keyFile ? 'I saved the recovery code and key file' : 'I saved the recovery code'} name="kept" on={kept} set={setKept} />
        <Problem text={job.problem} />
        <div className="row">
          <button type="button" className="main" disabled={!kept || !!job.busy} onClick={() => void job.run('Saving…', async () => {
            await saveKeys(made.keys);
            done();
          })}>Finish</button>
          <Ask button={cancelText} question="Stop now? This recovery code will not work." yes="Stop" act={cancel} />
        </div>
      </div>
    );
  }
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      void job.run('Setting the password. This takes a few seconds on purpose, to make it harder to guess…', async () => {
        if (pass !== again) throw new BackupError('The two passwords are different.');
        setMade(await makeKeys(pass, wantFile));
        setPass('');
        setAgain('');
      });
    }}>
      <Text label="Password" name="pass" type="password" autoComplete="new-password" maxLength={1000} help={`At least ${MIN_PASSPHRASE} characters.`} value={pass} set={setPass} />
      <Text label="Type it again" name="again" type="password" autoComplete="new-password" maxLength={1000} value={again} set={setAgain} />
      <details className="more"><summary>More</summary>
        <Tick label="Also make a key file" help="A file that can open your locked backups without the password." name="wantfile" on={wantFile} set={setWantFile} />
      </details>
      <Busy text={job.busy} /><Problem text={job.problem} />
      <div className="row">
        <button className="main" disabled={!!job.busy}>Lock my backups</button>
        <button type="button" disabled={!!job.busy} onClick={cancel}>{cancelText}</button>
      </div>
    </form>
  );
}

/* ---- Restore ---- */

export function Restore({ done, start, close }: { done: () => void; start?: File; close?: () => void }) {
  const [file, setFile] = useState<File | null>(() => { const f = start ?? hooks.openBackup ?? null; hooks.openBackup = undefined; return f; });
  const [by, setBy] = useState<Unlock['by']>('passphrase');
  const [secret, setSecret] = useState('');
  const [keyFile, setKeyFile] = useState<File | null>(null);
  const [found, setFound] = useState<BackupData | null>(null);
  const [replaces, setReplaces] = useState(false);
  const [locked, setLocked] = useState(false);
  const job = useJob();
  /* a backup file opened from the device while this form is already on the screen */
  useEffect(() => {
    const f = hooks.openBackup;
    if (start || !f) return;
    hooks.openBackup = undefined;
    setFile(f);
    setFound(null);
    setLocked(false);
  });
  if (found) {
    const live = found.entries.filter((e) => e.state === 'live');
    const last = live.reduce((d, e) => (e.date > d ? e.date : d), '');
    return (
      <div data-found>
        <p><strong>{found.settings.name}</strong>: {count(live.length, 'entry', 'entries')} and {count(found.accounts.filter((a) => a.state === 'live').length - 2, 'account or category', 'accounts and categories')}.
          {last ? ` The latest entry is dated ${showDate(last)}.` : ''}</p>
        <p>All checks passed. Nothing has been changed yet.</p>
        {replaces ? <p>If you restore it, it will replace the budget on this device. NSBudget will keep one copy of the current budget here, so you can undo the restore.</p> : null}
        <Busy text={job.busy} /><Problem text={job.problem} />
        <div className="row">
          <button type="button" className={replaces ? 'danger full' : 'main'} disabled={!!job.busy} onClick={() => void job.run('Restoring. Keep the app open. A large budget can take a few minutes…', async () => {
            await replaceAll(found);
            clearDrafts();
            await noteRestore();
            /* leave the confirm screen: pressing it again would put the restored budget over the safety copy */
            setFound(null);
            setLocked(false);
            if (!start) setFile(null);
            done();
          })}>{replaces ? 'Replace this budget' : 'Use this budget'}</button>
          <button type="button" disabled={!!job.busy} onClick={() => setFound(null)}>{replaces ? 'Close without restoring' : 'Back'}</button>
        </div>
      </div>
    );
  }
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      void job.run('Opening and checking the whole backup…', async () => {
        if (!file) throw new BackupError('Choose a backup file.');
        if (file.size > MAX_FILE) throw new BackupError('This file is too large to be an NSBudget backup.');
        const bytes = new Uint8Array(await file.arrayBuffer());
        const needs = isLocked(bytes);
        if (needs && !locked) {
          setLocked(true);
          throw new BackupError('This backup is locked. Type its password, then press Open and check again.');
        }
        const data = await openBackup(bytes, needs ? await toUnlock(by, secret, keyFile) : undefined);
        setReplaces(await hasBudget());
        setSecret('');
        setFound(data);
      });
    }}>
      {/* a backup handed over (from Google Drive): no file box, just the buttons (owner 13 Dec 2026: "Chosen" beside an empty file box confused) */}
      {file && !found && !start ? <p className="notice" data-opened-file>Chosen: <strong>{file.name}</strong>. Press Open and check.</p> : null}
      {start ? null : <Field label="Backup file" help="The file name ends in .nsbudget.">{(id, h) => <input id={id} aria-describedby={h} name="backup" type="file" onChange={(e) => {
        const f = e.target.files?.[0] ?? null;
        setFile(f);
        setLocked(false);
        if (f && f.size <= MAX_FILE) void f.slice(0, 20_000).arrayBuffer().then((b) => { try { setLocked(isLocked(new Uint8Array(b))); } catch { /* checked fully on Open */ } });
      }} />}</Field>}
      {locked ? <UnlockFields by={by} setBy={setBy} secret={secret} setSecret={setSecret} setKeyFile={setKeyFile} /> : null}
      <Busy text={job.busy} /><Problem text={job.problem} />
      <div className="row">
        <button className={'main'} disabled={!!job.busy}>Open and check</button>
        {close ? <button type="button" disabled={!!job.busy} onClick={close}>Close</button> : null}
      </div>
    </form>
  );
}

/* ---- The page ---- */

let trouble = '';
export function folderProblem(text: string): void {
  trouble = text;
  refresh();
}

const load = async () => {
  const phone = onPhone();
  const [keys, status, waiting, safety, folder, pin] = await Promise.all([getKeys(), getStatus(), waitingChanges(), safetyCopy(), folderState(), getPin()]);
  return { keys, status, waiting, safety, folder, trouble, pin, phone };
};

const OPEN = { help: 'Open Backup', to: '#/backup' };
export function useBackupNews(): News | null {
  const d = useData(load, []);
  if (!d) return null;
  if (d.folder.state === 'ask' && d.waiting) return { text: `Folder copies are paused. Allow NSBudget to use "${d.folder.name}" again.`, urgent: false, ...OPEN };
  if (d.trouble && d.waiting) return { text: d.trouble, urgent: false, ...OPEN };
  const r = reminderFor(!!d.keys, d.status, d.waiting);
  return r && { ...r, ...OPEN };
}

export default function Backup() {
  const d = useData(load, []);
  const [password, setPassword] = useState(false);
  /* after a backup is saved, the one labelled offer card (Offers.tsx); Settings › Show offers turns it off */
  const [justSaved, setJustSaved] = useState(false);
  const offers = true;
  const job = useJob();
  if (!d) return <Loading />;
  const { status } = d;
  const last = [status.lastFile, status.lastFolder, status.lastDrive].filter(Boolean).sort().pop() ?? null;
  return (
    <>
      <h1 tabIndex={-1}>Backup</h1>
      <p className="lead">Your budget is kept in NSBudget on this device. Keep a backup too, so you can bring it back if this device is lost, or move it to a new one: save a copy on this device, or back up online to your own Google Drive.</p>

      <section aria-labelledby="b1">
        <h2 id="b1"><Save className="hi" aria-hidden="true" />Save a copy on this device</h2>
        <dl>
          <dt>Last backup</dt><dd data-last-file>{last ? showTime(last) : 'None yet'}</dd>
          <dt>Changes since then</dt><dd data-waiting={d.waiting}>{d.waiting.toLocaleString('en-IN')}</dd>
        </dl>
        <Busy text={job.busy} /><Problem text={job.problem} />
        <button type="button" className="main" data-save-backup disabled={!!job.busy} onClick={() => void job.run('Making and checking the backup…', async () => {
          const b = await makeBackup();
          const r = await giveFile(`NSBudget-${stamp()}.nsbudget`, b.file, 'application/octet-stream');
          if (!r.given) throw new BackupError(r.text);
          await noteBackup('lastFile', b.seq);
          noteSentOut();
          say(r.text.startsWith('The file was passed') || r.text.startsWith('Saved in Downloads') ? r.text : 'The backup file is saved. Keep a copy somewhere other than this device too.');
          setJustSaved(true);
          refresh();
        })}>Save a copy</button>
        {justSaved && offers ? <SponsorCard spot={1} /> : null}
        <p className="hint" data-lock-state={d.keys ? 'on' : 'off'}>{d.keys ? 'Your backups are locked with your password.' : 'Your backups are not locked with a password. Anyone who gets the file can open it. You can add a password below.'}</p>
      </section>

      {driveOn() ? <DriveBackup trouble={d.trouble} /> : null}

      {!d.phone && (canUseFolder() || d.folder.state !== 'none') ? (
        <section aria-labelledby="b2">
          <h2 id="b2"><FolderSync className="hi" aria-hidden="true" />Save copies by themselves</h2>
          <p>Choose a place once, such as Documents. NSBudget makes its own <strong>NSBudget</strong> folder there and keeps only that folder: it cannot see or change anything else. While the app is open, it saves a copy there a minute after each change: one for each day of the week and one for each month.</p>
          {d.trouble ? <p className="problem" data-folder-problem>{d.trouble}</p> : null}
          {d.folder.state === 'none' ? (
            <button type="button" disabled={!!job.busy} onClick={() => void job.run('', async () => {
              if (!(await chooseFolder())) return;
              await saveToFolder();
              trouble = '';
              say('The first copy is in the folder.');
              refresh();
            })}>Choose a folder</button>
          ) : <>
            <p data-folder={d.folder.state}>Folder: <strong>{d.folder.name}</strong>{d.folder.state === 'ask' ? '. The browser needs your permission again.' : ''}</p>
            <div className="row">
              <button type="button" disabled={!!job.busy} onClick={() => void job.run('Saving a copy…', async () => {
                if (d.folder.state === 'ask' && !(await allowFolder())) throw new BackupError('NSBudget was not allowed to use the folder.');
                await saveToFolder();
                trouble = '';
                say('A new copy is in the folder.');
                refresh();
              })}>{d.folder.state === 'ask' ? 'Allow and save a copy' : 'Save a copy now'}</button>
              <Ask button="Stop copies" question="Stop saving copies? Files already in the folder will stay there." yes="Stop copies" act={() => void job.run('', async () => {
                await forgetFolder();
                trouble = '';
                refresh();
              })} />
            </div>
          </>}
        </section>
      ) : null}

      <section aria-labelledby="b3">
        <h2 id="b3"><ArchiveRestore className="hi" aria-hidden="true" />Bring back a backup</h2>
        <p>Choose the backup file. NSBudget checks it first, and nothing changes until you choose to use it.</p>
        <Restore done={() => {
          say('The backup was restored.');
          refresh();
        }} />
      </section>

      {d.safety ? (
        <section aria-labelledby="b4" data-safety>
          <h2 id="b4"><Undo2 className="hi" aria-hidden="true" />Undo the last restore</h2>
          <p>NSBudget still has the budget that was here before. It is called <strong>{d.safety.name}</strong>, has {count(d.safety.entries, 'entry', 'entries')}, and was kept on {showTime(d.safety.at)}.</p>
          <Ask button="Undo the restore" question="Bring that budget back? The budget you see now will be kept instead, so you can switch back." yes="Bring it back" act={() => void job.run('Bringing it back…', async () => {
            await undoRestore();
            clearDrafts();
            await noteAllWaiting();
            say('The earlier budget is back.');
            refresh();
          })} disabled={!!job.busy} />
        </section>
      ) : null}

      <section aria-labelledby="b5">
        <h2 id="b5"><KeyRound className="hi" aria-hidden="true" />Password for backups (optional)</h2>
        {password ? <KeySetup done={() => {
          setPassword(false);
          say('New backups will be locked with this password. Save a backup now.');
          refresh();
        }} cancel={() => setPassword(false)} /> : d.keys ? <>
          <p>New backups are locked with your password. Backups saved earlier keep the password they were saved with.</p>
          <div className="row">
            <button type="button" onClick={() => setPassword(true)}>Change the password</button>
            <Ask button="Remove the password" question={d.pin && !d.pin.rec ? 'Your PIN has no recovery code, so it needs the backup password if you forget the PIN. Make a recovery code or remove the PIN in Settings first.' : 'Save new backups without a password? Anyone who gets those files can open them. Backups saved earlier keep their password.'}
              yes={d.pin && !d.pin.rec ? 'OK' : 'Remove the password'} act={() => void job.run('', async () => {
                if (d.pin && !d.pin.rec) return;
                await dropKeys();
                say('New backups will be saved without a password.');
                refresh();
              })} />
          </div>
        </> : <>
          <p>Lock your backups so only someone with the password can open them. You will also get a recovery code in case you forget it.</p>
          <button type="button" data-add-password onClick={() => setPassword(true)}>Add a password</button>
        </>}
      </section>
    </>
  );
}

/* ---- Small helpers ---- */

const kb = (n: number): string => (n < 1_000_000 ? `${Math.max(1, Math.round(n / 1000)).toLocaleString('en-IN')} KB` : `${(n / 1_000_000).toFixed(1)} MB`);

/* ---- Google Drive (drive.ts): the person's own Drive, a copy by itself while the app is open ---- */

function DriveBackup({ trouble: why }: { trouble: string }) {
  const st = useData(driveState, []);
  const [back, setBack] = useState<File | null>(null);
  const [backAt, setBackAt] = useState('');
  const job = useJob();
  if (!st) return null;
  return (
    <section aria-labelledby="b6" data-drive={st.state}>
      <h2 id="b6"><CloudUpload className="hi" aria-hidden="true" />Back up online</h2>
      {why && /Google/.test(why) ? <p className="problem" data-drive-problem>{why}</p> : null}
      {st.state === 'off' ? <>
        <p>Sign in with Google once. NSBudget then keeps your latest backup in your own Google Drive by itself, so your budget is safe even if this device is lost. NSBudget can see only the file it makes there, nothing else in your Drive.</p>
        <Busy text={job.busy} /><Problem text={job.problem} />
        <button type="button" className="main" data-drive-start disabled={!!job.busy} onClick={() => void job.run('Opening Google…', () => startDrive())}><CloudUpload size={18} aria-hidden="true" /> Start online backup</button>
      </> : <>
        <p data-drive-last>{st.state === 'again' ? 'Google asks you to sign in again before NSBudget can back up.' : st.last ? `On, in your Google Drive. Last backup: ${showTime(st.last)}.` : 'On. The first backup is being saved.'}</p>
        <Busy text={job.busy} /><Problem text={job.problem} />
        <div className="row pair">
          {st.state === 'again'
            ? <button type="button" className="main" data-drive-start disabled={!!job.busy} onClick={() => void job.run('Opening Google…', () => startDrive())}><CloudUpload size={18} aria-hidden="true" /> Sign in again</button>
            : <button type="button" className="main" data-drive-now disabled={!!job.busy} onClick={() => void job.run('Backing up to Google Drive…', async () => {
              if (!(await saveToDrive(true))) {
                const now = await driveState();
                refresh();
                throw new BackupError(now.state === 'again' ? 'Google asks you to sign in again. Tap Sign in again.' : 'The copy was not saved in Google Drive. Try again.');
              }
              if (/Google/.test(trouble)) trouble = '';
              say('Your budget is backed up in Google Drive.');
              refresh();
            })}>Back up now</button>}
          {st.state === 'on' ? <button type="button" data-drive-back disabled={!!job.busy} onClick={() => void job.run('Getting the backup from Google Drive…', async () => {
            const c = await driveCopy();
            if (!c) throw new BackupError('There is no backup in Google Drive yet.');
            setBack(new File([await readDrive(c.id)], c.name, { type: 'application/octet-stream' }));
            setBackAt(c.at ?? '');
            setTimeout(() => document.querySelector('[data-drive-restore]')?.scrollIntoView({ block: 'nearest' }), 50);
          })}><ArchiveRestore size={18} aria-hidden="true" /> Bring back from Drive</button> : null}
        </div>
        {/* owner 13 Dec 2026: the two everyday actions side by side, turning the backup off as a quiet link below them */}
        <div className="row drive-off">
          <Ask link button="Stop online backup" question="Stop backing up to Google Drive? The backup already there stays in your Drive." yes="Stop online backup" act={() => void job.run('', async () => {
            await stopDrive();
            if (/Google/.test(trouble)) trouble = '';
            setBack(null);
            say('Online backup is off.');
            refresh();
          })} />
        </div>
        {back ? (
          <div className="notice" data-drive-restore>
            <p>Found your backup in Google Drive ({kb(back.size)}). Press Open and check: NSBudget checks it first, and nothing changes until you choose to use it.</p>
            <Restore key={back.name + back.size} start={back} close={() => setBack(null)} done={() => {
              setBack(null);
              /* this budget now comes from that copy, so it may replace it at the next backup */
              if (backAt) void adoptDrive(backAt).catch(() => undefined);
              say('The backup was restored.');
              refresh();
            }} />
          </div>
        ) : null}
      </>}
    </section>
  );
}
