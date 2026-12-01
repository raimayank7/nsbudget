/* Backups: set up, make, check, restore, and copies in a folder. */
import type { News } from './Home';
import { useState } from 'react';
import { openBackup, type BackupData } from '../backup/data';
import { BackupError, makeKeys, MAX_FILE, MIN_PASSPHRASE, type Unlock } from '../backup/file';
import {
  allowFolder, canUseFolder, chooseFolder, folderState, forgetFolder, getKeys, getStatus, makeBackup, noteAllWaiting, noteBackup, noteRestore, reminderFor,
  saveKeys, saveToFolder, waitingChanges,
} from '../backup/service';
import { hasBudget, replaceAll, safetyCopy, undoRestore } from '../core/db';
import { showDate } from '../core/money';
import { Ask, back, Busy, clearDrafts, count, Field, giveFile, Loading, Problem, refresh, say, showTime, stamp, Text, Tick, useData, useJob } from './kit';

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
          <option value="passphrase">Passphrase</option><option value="recovery">Recovery code</option><option value="keyfile">Key file</option>
        </select>)}
      </Field>
      {by === 'keyfile' ? <Field label="Key file">{(id) => <input id={id} name="keyfile" type="file" onChange={(e) => setKeyFile(e.target.files?.[0] ?? null)} />}</Field>
        : <Text label={by === 'passphrase' ? 'Passphrase' : 'Recovery code'} name="secret" type={by === 'passphrase' ? 'password' : 'text'} autoCapitalize="off" spellCheck={false} maxLength={1000} value={secret} set={setSecret} />}
    </>
  );
}

export async function toUnlock(by: Unlock['by'], secret: string, keyFile: File | null): Promise<Unlock> {
  if (by !== 'keyfile') {
    if (!secret.trim()) throw new BackupError(by === 'passphrase' ? 'Type the passphrase.' : 'Type the recovery code.');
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
        <p>It opens your backups if you forget the passphrase. Write it on paper and keep it safe. <strong>NSBudget will not show it again.</strong></p>
        <p className="keep" data-recovery>{made.recoveryCode}</p>
        {made.keyFile ? <>
          <h3>Your key file</h3>
          <p>It can open your backups without the passphrase. Keep it private, and do not keep it in the same place as your backups.</p>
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
      void job.run('Making your keys. This is slow on purpose, to make the passphrase harder to guess…', async () => {
        if (pass !== again) throw new BackupError('The two passphrases are different.');
        setMade(await makeKeys(pass, wantFile));
        setPass('');
        setAgain('');
      });
    }}>
      <Text label="Passphrase" name="pass" type="password" autoComplete="new-password" maxLength={1000} help={`At least ${MIN_PASSPHRASE} characters. Four or more random words work well.`} value={pass} set={setPass} />
      <Text label="Type it again" name="again" type="password" autoComplete="new-password" maxLength={1000} value={again} set={setAgain} />
      <Tick label="Make a key file too" help="Optional. This file can open your backups on its own." name="wantfile" on={wantFile} set={setWantFile} />
      <Busy text={job.busy} /><Problem text={job.problem} />
      <div className="row">
        <button className="main" disabled={!!job.busy}>Set up backups</button>
        <button type="button" disabled={!!job.busy} onClick={cancel}>{cancelText}</button>
      </div>
    </form>
  );
}

/* ---- Restore ---- */

export function Restore({ done }: { done: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [by, setBy] = useState<Unlock['by']>('passphrase');
  const [secret, setSecret] = useState('');
  const [keyFile, setKeyFile] = useState<File | null>(null);
  const [found, setFound] = useState<BackupData | null>(null);
  const [replaces, setReplaces] = useState(false);
  const job = useJob();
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
        const data = await openBackup(new Uint8Array(await file.arrayBuffer()), await toUnlock(by, secret, keyFile));
        setReplaces(await hasBudget());
        setSecret('');
        setFound(data);
      });
    }}>
      <Field label="Backup file" help="The file name ends in .nsbudget.">{(id, h) => <input id={id} aria-describedby={h} name="backup" type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />}</Field>
      <UnlockFields by={by} setBy={setBy} secret={secret} setSecret={setSecret} setKeyFile={setKeyFile} />
      <Busy text={job.busy} /><Problem text={job.problem} />
      <button className={'main'} disabled={!!job.busy}>Open and check</button>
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
  const [keys, status, waiting, safety, folder] = await Promise.all([getKeys(), getStatus(), waitingChanges(), safetyCopy(), folderState()]);
  return { keys, status, waiting, safety, folder, trouble };
};

const OPEN = { help: 'Open Backup', to: '#/backup' };
export function useBackupNews(): News | null {
  const d = useData(load, []);
  if (!d) return null;
  if (d.folder.state === 'ask' && d.waiting && d.keys) return { text: `Folder copies are paused. Allow NSBudget to use "${d.folder.name}" again.`, urgent: false, ...OPEN };
  if (d.trouble && d.waiting) return { text: d.trouble, urgent: false, ...OPEN };
  const r = reminderFor(!!d.keys, d.status, d.waiting);
  return r && { ...r, ...OPEN };
}

export default function Backup() {
  const d = useData(load, []);
  const [newKeys, setNewKeys] = useState(false);
  const [given, setGiven] = useState<{ seq: number; text: string } | null>(null);
  const job = useJob();
  if (!d) return <Loading />;
  const { status } = d;
  return (
    <>
      <h1 tabIndex={-1}>Backup</h1>
      <p className="lead">Your budget is stored only on this device. Backups are encrypted and can be opened on a new device.</p>

      <section aria-labelledby="b1">
        <h2 id="b1">Back up</h2>
        {!d.keys ? <KeySetup done={() => {
          say('Backups are set up. Now make your first one.');
          refresh();
        }} cancel={() => back('/')} cancelText="Not now" /> : <>
          <dl>
            <dt>Last backup file</dt><dd data-last-file>{status.lastFile ? showTime(status.lastFile) : 'None yet'}</dd>
            {d.folder.state !== 'none' || status.lastFolder ? <><dt>Last folder copy</dt><dd data-last-folder>{status.lastFolder ? showTime(status.lastFolder) : 'None yet'}</dd></> : null}
            <dt>Changes not backed up</dt><dd data-waiting={d.waiting}>{d.waiting.toLocaleString('en-IN')}</dd>
          </dl>
          <Busy text={job.busy} /><Problem text={job.problem} />
          {given ? (
            <div className="notice" data-given>
              <p>{given.text}</p>
              <p><strong>Is the backup file saved?</strong></p>
              <div className="row">
                <button type="button" className="main" onClick={() => void job.run('', async () => {
                  await noteBackup('lastFile', given.seq);
                  setGiven(null);
                  say('Good. Keep a copy somewhere other than this device too.');
                  refresh();
                })}>Yes, it is saved</button>
                <button type="button" onClick={() => setGiven(null)}>No</button>
              </div>
            </div>
          ) : (
            <button type="button" className="main" disabled={!!job.busy} onClick={() => void job.run('Making and checking the backup…', async () => {
              const b = await makeBackup();
              const r = await giveFile(`NSBudget-${stamp()}.nsbudget`, b.file, 'application/octet-stream');
              if (!r.given) throw new BackupError(r.text);
              setGiven({ seq: b.seq, text: r.text });
            })}>Make a backup file</button>)}
        </>}
      </section>

      {d.keys && (canUseFolder() || d.folder.state !== 'none') ? (
        <section aria-labelledby="b2">
          <h2 id="b2">Folder copies</h2>
          <p>While the app is open, NSBudget saves an encrypted copy to a folder shortly after each change. It keeps one copy for each day of the week and one for each month.</p>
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
              <Ask button="Stop folder copies" question="Stop saving copies? Files already in the folder will stay there." yes="Stop copies" act={() => void job.run('', async () => {
                await forgetFolder();
                trouble = '';
                refresh();
              })} />
            </div>
          </>}
        </section>
      ) : null}

      <section aria-labelledby="b3">
        <h2 id="b3">Check or restore a backup</h2>
        <p>NSBudget opens and checks the whole file first. Nothing changes until you choose to restore it.</p>
        <Restore done={() => {
          say('The backup was restored.');
          refresh();
        }} />
      </section>

      {d.safety ? (
        <section aria-labelledby="b4" data-safety>
          <h2 id="b4">Undo the last restore</h2>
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

      {d.keys ? (
        <section aria-labelledby="b5">
          <h2 id="b5">New passphrase and recovery code</h2>
          <p>Use this if someone may know your passphrase or recovery code. <strong>Your old backups will still need the old passphrase, code or key file</strong>, so keep those.</p>
          {newKeys ? <KeySetup done={() => {
            setNewKeys(false);
            say('The new keys are ready. Make a new backup now.');
            refresh();
          }} cancel={() => setNewKeys(false)} /> : <button type="button" onClick={() => setNewKeys(true)}>Make new keys</button>}
        </section>
      ) : null}
    </>
  );
}
