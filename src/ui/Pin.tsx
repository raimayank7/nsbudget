/* The screen lock (optional PIN): the lock screen, and its settings. It hides the screens; it does not encrypt the budget. */
import { KeyRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BackupError, fitsKeys, type Unlock } from '../backup/file';
import { getKeys } from '../backup/service';
import { getPin, LOCK_AFTER, newRecovery, newRecoveryCode, pinProblem, removePin, setLockAfter, setPin, tryPin, tryRecovery, waitLeft } from '../core/pin';
import { toUnlock, UnlockFields } from './Backup';
import { Busy, Field, Problem, refresh, say, Text, useData, useJob } from './kit';

const PIN = { type: 'password', inputMode: 'numeric', autoComplete: 'off', maxLength: 12 } as const;
const waitText = (ms: number): string => {
  const s = Math.ceil(ms / 1000);
  return `Too many wrong tries. Try again in ${s >= 60 ? `${Math.ceil(s / 60)} min` : `${s} seconds`}.`;
};

export function LockScreen({ open }: { open: (note: string) => void }) {
  const [pin, set] = useState('');
  const [wait, setWait] = useState(0);
  const [forgot, setForgot] = useState(false);
  const job = useJob();
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    void waitLeft().then(setWait);
    box.current?.focus();
  }, [forgot]);
  useEffect(() => {
    if (!wait) return;
    const t = setInterval(() => void waitLeft().then(setWait), 1000);
    return () => clearInterval(t);
  }, [!wait]);

  if (forgot) return <Forgot open={open} back={() => setForgot(false)} />;
  return (
    <main className="lock" data-locked>
      <KeyRound size={36} aria-hidden="true" />
      <h1>NSBudget is locked</h1>
      <form onSubmit={(e) => {
        e.preventDefault();
        void job.run('Checking…', async () => {
          if (!pin) throw new BackupError('Type your PIN.');
          const r = await tryPin(pin);
          set('');
          if (r.ok) return open('');
          setWait(r.wait);
          box.current?.focus();
          if (!r.wait) throw new BackupError('That PIN is not right.');
        });
      }}>
        <Text label="PIN" name="pin" {...PIN} value={pin} set={set} ref={box} />
        <Busy text={job.busy} /><Problem text={wait ? waitText(wait) : job.problem} />
        <button className="main" disabled={!!job.busy || !!wait}>Open</button>
      </form>
      <button type="button" className="link" onClick={() => setForgot(true)}>Forgot your PIN?</button>
    </main>
  );
}

function Forgot({ open, back }: { open: (note: string) => void; back: () => void }) {
  const d = useData(async () => ({ pin: await getPin(), keys: await getKeys() }), []);
  const [use, setUse] = useState<'code' | 'keys'>('code');
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(0);
  const [by, setBy] = useState<Unlock['by']>('passphrase');
  const [secret, setSecret] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const job = useJob();
  if (!d) return null;
  const hasCode = !!d.pin?.rec, how = hasCode && (use === 'code' || !d.keys) ? 'code' : d.keys ? 'keys' : '';
  return (
    <main className="lock wide">
      <h1>Open without the PIN</h1>
      {how === 'code' ? <p>Type the recovery code you wrote down when you set the PIN. Your budget will not change. The PIN will be removed, and you can make a new one in Settings.</p> : null}
      {how === 'keys' ? <p>Use this device's current backup password, recovery code or key file. Your budget will not change. The PIN will be removed, and you can make a new one in Settings.</p> : null}
      {!how ? <p>This PIN has no recovery code and backups have no password on this device, so the PIN is the only way in. If it is truly lost, the budget on this device can only be removed (in your browser's settings, clear the data of this site) and brought back from a backup file.</p> : null}
      {how === 'code' ? (
        <form onSubmit={(e) => {
          e.preventDefault();
          void job.run('Checking…', async () => {
            if (!code.trim()) throw new BackupError('Type the recovery code.');
            const r = await tryRecovery(code);
            if (r.ok) return open('The PIN was removed. You can make a new one in Settings.');
            setWait(r.wait);
            if (!r.wait) throw new BackupError('That recovery code is not right.');
          });
        }}>
          <Text label="Recovery code" name="pinrec" autoComplete="off" spellCheck={false} placeholder="XXXX-XXXX-XXXX-XXXX" value={code} set={setCode} />
          <Busy text={job.busy} /><Problem text={wait ? waitText(wait) : job.problem} />
          <div className="row"><button className="main" disabled={!!job.busy}>Open</button><button type="button" onClick={back}>Back to PIN</button></div>
          {d.keys ? <button type="button" className="link" onClick={() => setUse('keys')}>Use the backup password instead</button> : null}
        </form>
      ) : how === 'keys' ? (
        <form onSubmit={(e) => {
          e.preventDefault();
          void job.run('Checking…', async () => {
            const keys = await getKeys();
            if (!keys) throw new BackupError('Backups have no password on this device, so this cannot be used.');
            if (!(await fitsKeys(keys, await toUnlock(by, secret, file)))) throw new BackupError('That does not match the current backup keys on this device.');
            await removePin();
            open('The PIN was removed. You can make a new one in Settings.');
          });
        }}>
          <UnlockFields by={by} setBy={setBy} secret={secret} setSecret={setSecret} setKeyFile={setFile} />
          <Busy text={job.busy} /><Problem text={job.problem} />
          <div className="row"><button className="main" disabled={!!job.busy}>Open</button><button type="button" onClick={back}>Back to PIN</button></div>
          {hasCode ? <button type="button" className="link" onClick={() => setUse('code')}>Use the recovery code instead</button> : null}
        </form>
      ) : <div className="row"><button type="button" onClick={back}>Back to PIN</button></div>}
    </main>
  );
}

/* The recovery code, shown once after a PIN is set (or a new code is made): written down before going on. */
function ShowCode({ code, next }: { code: string; next: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="pin-code" data-pin-code>
      <p><strong>Write down this recovery code and keep it somewhere safe, away from this device.</strong> If you forget the PIN, this code opens NSBudget. It is shown only now.</p>
      <p className="code-box"><code>{code}</code></p>
      <div className="row">
        <button type="button" onClick={() => void navigator.clipboard?.writeText(code).then(() => setCopied(true), () => undefined)}>{copied ? 'Copied' : 'Copy'}</button>
        <button type="button" className="main" onClick={next}>I have written it down</button>
      </div>
    </div>
  );
}

/* Moves the lock time on when the person uses the app, and locks when the time is up. */
export function watchLock(lock: () => void, cover: (on: boolean) => void): () => void {
  let last = Date.now();
  let after: number | null = null;
  let turn = 0;
  const read = (): void => {
    const mine = ++turn;
    void getPin().then((p) => mine === turn && (after = p ? p.after : null), () => undefined);
  };
  read();
  const late = (now: number, minutes: number): boolean => now - last >= minutes * 60_000 || now < last - 5000;
  const check = (): void => {
    if (after !== null && late(Date.now(), after || 5)) lock();
  };
  const used = (): void => {
    check();
    last = Date.now();
  };
  const seen = (): void => {
    if (after === null) return cover(false);
    if (document.visibilityState === 'hidden') {
      cover(true);
      if (after === 0) lock();
      return;
    }
    check();
    cover(false);
  };
  const timer = setInterval(check, 5000);
  const events = ['pointerdown', 'keydown', 'input', 'wheel'] as const;
  events.forEach((e) => addEventListener(e, used, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', seen);
  addEventListener('nsbudget-pin', read);
  return () => {
    clearInterval(timer);
    events.forEach((e) => removeEventListener(e, used, { capture: true }));
    document.removeEventListener('visibilitychange', seen);
    removeEventListener('nsbudget-pin', read);
  };
}

const changed = (): void => {
  dispatchEvent(new Event('nsbudget-pin'));
  refresh();
};
const afterText = (m: number): string => (m === 0 ? 'At once when I leave the app, or after 5 minutes without use' : `After ${m} minute${m === 1 ? '' : 's'} away or without use`);

export function PinSettings({ done, cancel }: { done?: () => void; cancel?: () => void }) {
  const d = useData(async () => ({ pin: await getPin(), keys: await getKeys() }), []);
  const [mode, setMode] = useState<'' | 'new' | 'remove' | 'rec'>(done ? 'new' : '');
  const [shown, setShown] = useState('');
  const [old, setOld] = useState('');
  const [pin, set] = useState('');
  const [again, setAgain] = useState('');
  const [after, setAfter] = useState(5);
  const job = useJob();
  if (!d) return null;
  const close = (): void => {
    setMode('');
    setOld('');
    set('');
    setAgain('');
    cancel?.();
  };
  const oldIsRight = async (): Promise<void> => {
    if (!d.pin) return;
    const r = await tryPin(old);
    if (!r.ok) throw new BackupError(r.wait ? waitText(r.wait) : 'The current PIN is not right.');
  };
  const warning = <p>With a screen lock, nobody can open NSBudget on this device without your PIN: not when the app starts, and not after you leave it. <strong>It does not encrypt the budget on this device</strong>, so use your device's own screen lock too.</p>;
  if (shown) return <ShowCode code={shown} next={() => { setShown(''); if (done) done(); else close(); }} />;
  if (!mode) {
    return (
      <>
        {warning}
        {d.pin ? <>
          <Field label="Lock the app">{(id) => (
            <select id={id} name="after" value={d.pin!.after} onChange={(e) => void job.run('', async () => {
              await setLockAfter(Number(e.target.value));
              changed();
            })}>{LOCK_AFTER.map((m) => <option key={m} value={m}>{afterText(m)}</option>)}</select>)}
          </Field>
          <Problem text={job.problem} />
          <div className="row"><button type="button" onClick={() => setMode('new')}>Change PIN</button><button type="button" onClick={() => setMode('rec')}>New recovery code</button><button type="button" onClick={() => setMode('remove')}>Remove PIN</button></div>
          {!d.pin.rec ? <p className="note">This PIN has no recovery code yet. Press New recovery code and write it down.</p> : null}
        </> : <button type="button" onClick={() => setMode('new')}>Set a PIN</button>}
      </>
    );
  }
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      void job.run('Saving…', async () => {
        if (mode === 'new') {
          if (pinProblem(pin)) throw new BackupError(pinProblem(pin));
          if (pin !== again) throw new BackupError('The two PINs are different.');
        }
        await oldIsRight();
        const code = mode === 'rec' || mode === 'new' && !d.pin ? newRecoveryCode() : '';
        if (mode === 'new') await setPin(pin, d.pin?.after ?? after, code || undefined);
        else if (mode === 'rec') await newRecovery(code);
        else await removePin();
        say(mode === 'new' ? 'The PIN is set.' : mode === 'rec' ? 'A new recovery code is made.' : 'The PIN was removed.');
        changed();
        setOld(''); set(''); setAgain('');
        if (code) { setMode(''); setShown(code); return; }
        if (done) done();
        else close();
      });
    }}>
      {mode === 'new' && !d.pin ? warning : null}
      {d.pin ? <Text label="Current PIN" name="oldpin" {...PIN} value={old} set={setOld} /> : null}
      {mode === 'new' ? <div className="grid">
        <Text label="New PIN" name="newpin" {...PIN} help="4 to 12 numbers." value={pin} set={set} />
        <Text label="Type it again" name="newpin2" {...PIN} value={again} set={setAgain} />
      </div> : null}
      {mode === 'new' && !d.pin ? <Field label="Lock the app">{(id) => <select id={id} name="after" value={after} onChange={(e) => setAfter(Number(e.target.value))}>{LOCK_AFTER.map((m) => <option key={m} value={m}>{afterText(m)}</option>)}</select>}</Field> : null}
      <Busy text={job.busy} /><Problem text={job.problem} />
      <div className="row"><button className="main" disabled={!!job.busy}>{mode === 'new' ? 'Save PIN' : mode === 'rec' ? 'Make the code' : 'Remove PIN'}</button><button type="button" onClick={close}>{done ? 'Not now' : 'Cancel'}</button></div>
    </form>
  );
}
