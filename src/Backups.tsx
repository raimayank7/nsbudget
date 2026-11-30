import { useCallback, useEffect, useId, useState } from 'react';
import { BackupError, makeBackup, makeKeys, MAX_FILE, openBackup, type BackupData, type BackupKeys, type Unlock } from './backup';
import { db, readAll, replaceAll, safetyCopy, undoRestore } from './db';
import { whichPlace } from './install';

/* Phones share the file, so it can be saved to Files or Drive. Computers download it. */
async function giveFile(name: string, parts: BlobPart, type: string): Promise<string> {
  const file = new File([parts], name, { type });
  if (whichPlace() !== 'desktop' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return 'The file was passed to the app you chose. Check that it was saved.';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'The file was not saved because sharing was closed.';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'The file was sent to your downloads. Check that it is there.';
}

const stamp = (): string => new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-');
const say = (e: unknown): string => (e instanceof BackupError ? e.message : 'That did not work. Nothing was replaced.');

export default function Backups() {
  const id = useId();
  const [keys, setKeys] = useState<BackupKeys | null>(null);
  const [pass, setPass] = useState('');
  const [again, setAgain] = useState('');
  const [wantFile, setWantFile] = useState(true);
  const [made, setMade] = useState<{ keys: BackupKeys; recoveryCode: string; keyFile: string | null } | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [by, setBy] = useState<Unlock['by']>('passphrase');
  const [secret, setSecret] = useState('');
  const [keyFile, setKeyFile] = useState<File | null>(null);
  const [found, setFound] = useState<BackupData | null>(null);
  const [problem, setProblem] = useState('');
  const [safety, setSafety] = useState<{ at: string; count: number } | null>(null);

  const refresh = useCallback(async () => {
    setKeys((await db.keys.get('backup'))?.value ?? null);
    setSafety(await safetyCopy());
  }, []);
  useEffect(() => void refresh(), [refresh]);

  const work = async (text: string, job: () => Promise<void>): Promise<void> => {
    if (busy) return;
    setBusy(text);
    setNote('');
    setProblem('');
    try {
      await job();
    } catch (e) {
      setProblem(say(e));
    }
    setBusy('');
  };

  const setUp = (): Promise<void> => work('Making your keys. This is slow on purpose…', async () => {
    if (pass !== again) throw new BackupError('The two passphrases are different.');
    const t = performance.now();
    setMade(await makeKeys(pass, wantFile));
    setSaved(false);
    setPass('');
    setAgain('');
    setNote(`Your keys were made in ${Math.round(performance.now() - t)} ms.`);
  });

  const finish = (): Promise<void> => work('Saving…', async () => {
    await db.keys.put({ key: 'backup', value: made!.keys });
    setMade(null);
    setNote('Backups are set up.');
    await refresh();
  });

  const backup = (): Promise<void> => work('Making the backup…', async () => {
    const t = performance.now();
    const data = await readAll();
    const out = await makeBackup(data, keys!);
    const ms = Math.round(performance.now() - t);
    const text = await giveFile(`NSBudget-${stamp()}.nsbudget`, out, 'application/octet-stream');
    setNote(`Made an encrypted backup of ${data.count.toLocaleString('en-IN')} entries in ${ms} ms (${Math.ceil(out.length / 1024).toLocaleString('en-IN')} KB). ${text}`);
  });

  const open = (): Promise<void> => work('Opening and checking the whole backup…', async () => {
    setFound(null);
    if (!file) throw new BackupError('Choose a backup file.');
    if (file.size > MAX_FILE) throw new BackupError('This file is too large to be an NSBudget backup.');
    if (by === 'keyfile' && (!keyFile || keyFile.size > 10_000)) throw new BackupError('Choose your NSBudget key file.');
    const t = performance.now();
    const data = await openBackup(new Uint8Array(await file.arrayBuffer()), { by, value: by === 'keyfile' ? await keyFile!.text() : secret });
    setFound(data);
    setSecret('');
    setNote(`Opened and checked in ${Math.round(performance.now() - t)} ms.`);
  });

  const restore = (): Promise<void> => work('Restoring…', async () => {
    const t = performance.now();
    const data = found!;
    await replaceAll(data, 'Before a restore');
    setFound(null);
    setNote(`Restored ${data.count.toLocaleString('en-IN')} entries in ${Math.round(performance.now() - t)} ms. You can undo this below.`);
    await refresh();
  });

  return (
    <section aria-labelledby="backups">
      <h2 id="backups">Encrypted backups</h2>
      <p role="status" data-note>{busy || note}</p>
      <p role="alert" className={problem ? 'warn' : ''} data-problem>{problem}</p>

      {made ? <>
        <h3>Save these now</h3>
        <p><strong>Recovery code.</strong> Write it down and keep it safe. It will not be shown again.</p>
        <p className="keep" data-recovery>{made.recoveryCode}</p>
        {made.keyFile ? <><p><strong>Key file.</strong> It can open your backups, so keep it private and away from them.</p>
          <button onClick={() => void giveFile(`NSBudget-key-${stamp()}.nsbkey`, made.keyFile!, 'application/json').then(setNote)}>Save key file</button></> : null}
        <label className="tick"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />I saved the recovery code{made.keyFile ? ' and key file' : ''}</label>
        <button className="main" disabled={!saved || !!busy} onClick={() => void finish()}>Finish</button>
        <button onClick={() => setMade(null)}>Cancel</button>
      </> : keys ? <button className="main" disabled={!!busy} onClick={() => void backup()}>Make a backup</button> : (
        <form onSubmit={(e) => {
          e.preventDefault();
          void setUp();
        }}>
          <p>Choose a passphrase with at least 12 characters. Four or more random words work well.</p>
          <label htmlFor={id + 'p'}>Passphrase</label><input id={id + 'p'} name="pass" type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
          <label htmlFor={id + 'q'}>Type it again</label><input id={id + 'q'} name="again" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          <label className="tick"><input type="checkbox" checked={wantFile} onChange={(e) => setWantFile(e.target.checked)} />Make a key file too</label>
          <button className="main" disabled={!!busy}>Set up backups</button>
        </form>)}

      <h3>Restore a backup</h3>
      <form onSubmit={(e) => {
        e.preventDefault();
        void open();
      }}>
        <label htmlFor={id + 'f'}>Backup file</label>
        <input id={id + 'f'} name="backup" type="file" onChange={(e) => {
          setFile(e.target.files?.[0] ?? null);
          setFound(null);
        }} />
        <label htmlFor={id + 'b'}>Open it with</label>
        <select id={id + 'b'} name="by" value={by} onChange={(e) => {
          setBy(e.target.value as Unlock['by']);
          setSecret('');
          setFound(null);
        }}><option value="passphrase">Passphrase</option><option value="recovery">Recovery code</option><option value="keyfile">Key file</option></select>
        {by === 'keyfile' ? <><label htmlFor={id + 'k'}>Key file</label><input id={id + 'k'} name="keyfile" type="file" onChange={(e) => setKeyFile(e.target.files?.[0] ?? null)} /></>
          : <><label htmlFor={id + 's'}>{by === 'passphrase' ? 'Passphrase' : 'Recovery code'}</label>
            <input id={id + 's'} name="secret" type={by === 'passphrase' ? 'password' : 'text'} autoComplete="off" autoCapitalize="off" spellCheck={false} value={secret} onChange={(e) => setSecret(e.target.value)} /></>}
        <button disabled={!!busy}>Open and check</button>
      </form>
      {found ? <div className="notice">
        <p><strong>{found.name}</strong>: {found.count.toLocaleString('en-IN')} entries and {found.accounts.length} accounts. All checks passed.</p>
        <p>This replaces the budget on this device. A copy of the current budget is kept here, so you can undo it.</p>
        <button className="main" disabled={!!busy} onClick={() => void restore()}>Replace this budget</button>
        <button onClick={() => setFound(null)}>Cancel</button>
      </div> : null}
      {safety ? <><h3>Undo the last restore</h3><p>The budget from before has {safety.count.toLocaleString('en-IN')} entries.</p>
        <button disabled={!!busy} onClick={() => void work('Undoing…', async () => {
          await undoRestore();
          setNote('The earlier budget is back.');
          await refresh();
        })}>Undo restore</button></> : null}
    </section>
  );
}
