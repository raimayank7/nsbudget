/* The optional PIN: the lock screen, and its settings. It only hides the screens. */
import { KeyRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BackupError, fitsKeys, type Unlock } from '../backup/file';
import { getKeys } from '../backup/service';
import { getPin, LOCK_AFTER, pinProblem, removePin, setLockAfter, setPin, tryPin, waitLeft } from '../core/pin';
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
  const [by, setBy] = useState<Unlock['by']>('passphrase');
  const [secret, setSecret] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const job = useJob();
  return (
    <main className="lock wide">
      <h1>Open without the PIN</h1>
      <p>Use this device's current backup password, recovery code or key file. Your budget will not change. The PIN will be removed, and you can make a new one in Settings.</p>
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
      </form>
    </main>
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
const afterText = (m: number): string => (m === 0 ? 'When I leave the app, or after 5 minutes without use' : `After ${m} minute${m === 1 ? '' : 's'} away or without use`);

export function PinSettings({ done, cancel }: { done?: () => void; cancel?: () => void }) {
  const d = useData(async () => ({ pin: await getPin(), keys: await getKeys() }), []);
  const [mode, setMode] = useState<'' | 'new' | 'remove'>(done ? 'new' : '');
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
  const warning = <p>A PIN hides the screens from someone using your unlocked device. <strong>It does not encrypt the budget on this device</strong>, so use your device's screen lock too.</p>;
  if (!d.pin && !d.keys) return <>{warning}<p>First add a password for your backups on the Backup page. If you forget the PIN, that password or its recovery code opens the app.</p><a className="button" href="#/backup">Open Backup</a></>;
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
          <div className="row"><button type="button" onClick={() => setMode('new')}>Change PIN</button><button type="button" onClick={() => setMode('remove')}>Remove PIN</button></div>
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
        if (mode === 'new') await setPin(pin, d.pin?.after ?? after);
        else await removePin();
        say(mode === 'new' ? 'The PIN is set.' : 'The PIN was removed.');
        changed();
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
      <div className="row"><button className="main" disabled={!!job.busy}>{mode === 'new' ? 'Save PIN' : 'Remove PIN'}</button><button type="button" onClick={close}>{done ? 'Not now' : 'Cancel'}</button></div>
    </form>
  );
}
