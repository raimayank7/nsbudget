/* The screen lock (optional PIN): the lock screen, and its settings. It hides the screens; it does not encrypt the budget. */
import { Delete, Fingerprint } from 'lucide-react';
import { bioAvailable, bioCheck, bioOff, bioSetUp, bioWords } from '../core/bio';
import { PlainError } from '../core/model';
import { note } from '../core/problems';
import { Logo } from '../Logo';
import { useEffect, useRef, useState } from 'react';
import { BackupError, fitsKeys, type Unlock } from '../backup/file';
import { getKeys } from '../backup/service';
import { getPin, LOCK_AFTER, newRecovery, newRecoveryCode, pinProblem, removePin, setLockAfter, setPin, setPinManual, tryPin, tryRecovery, waitLeft } from '../core/pin';
import { toUnlock, UnlockFields } from './Backup';
import { Busy, Field, Problem, refresh, say, Text, Tick, useData, useJob } from './kit';
import { feel } from './motion';

const PIN = { type: 'password', inputMode: 'numeric', autoComplete: 'off', autoCapitalize: 'off', spellCheck: false, maxLength: 12 } as const;
const waitText = (ms: number): string => {
  const s = Math.ceil(ms / 1000);
  return `Too many wrong tries. Try again in ${s >= 60 ? `${Math.ceil(s / 60)} min` : `${s} seconds`}.`;
};

/* The lock screen (owner 6 Dec 2026: "too simple"): like a bank app's MPIN screen. Logo, dots for the numbers typed, a big
   number pad. When the PIN's length is known it opens as soon as the last number is tapped; a keyboard still works (the box is
   there for it and for screen readers), and the Open key checks whatever was typed. */
export function LockScreen({ open }: { open: (note: string) => void }) {
  const [pin, set] = useState('');
  const [wait, setWait] = useState(0);
  const [forgot, setForgot] = useState(false);
  const [len, setLen] = useState(0);
  const [shake, setShake] = useState(0);
  const [bio, setBio] = useState(false);
  const job = useJob();
  const box = useRef<HTMLInputElement>(null);
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  useEffect(() => {
    void waitLeft().then(setWait);
    void getPin().then((p) => {
      setLen(p && !p.manual ? p.len || 0 : 0);
      setBio(!!p?.bio);
      if (!touch) box.current?.focus();   /* again once the PIN is read: the screen may have redrawn meanwhile */
      if (p?.bio && !forgot && document.visibilityState === 'visible') tryBio();   /* asks at once; the button below asks again */
    });
    /* locked while the app was away: ask when it comes back */
    const back = (): void => { if (document.visibilityState === 'visible' && !forgot) void getPin().then((p) => { if (p?.bio) tryBio(); }); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
    if (!touch) box.current?.focus();
  }, [forgot]);
  useEffect(() => {
    if (!wait) return;
    const t = setInterval(() => void waitLeft().then(setWait), 1000);
    return () => clearInterval(t);
  }, [!wait]);

  const check = (p: string): void => void job.run('Checking…', async () => {
    if (!p) throw new BackupError('Type your PIN.');
    const r = await tryPin(p);
    set('');
    if (r.ok) return open('');
    setWait(r.wait);
    setShake((n) => n + 1);
    try { navigator.vibrate?.(120); } catch { /* no vibration here */ }
    if (!touch) box.current?.focus();
    if (!r.wait) throw new BackupError('That PIN is not right.');
  });
  const asking = useRef(false);
  function tryBio(): void {
    if (asking.current) return;
    asking.current = true;
    bioAsking = true;
    /* while the phone's fingerprint window is open the page can count as hidden: that is not leaving the app */
    void bioCheck().then((ok) => { if (ok) open(''); }, () => undefined).finally(() => { asking.current = false; bioAsking = false; });
  }
  const stop = !!job.busy || !!wait;
  const tap = (d: string): void => {
    if (stop) return;
    const p = (pin + d).slice(0, 12);
    set(p);
    if (len && p.length === len) check(p);
    else if (!touch) box.current?.focus();
  };
  const slots = Math.max(len || 4, pin.length);

  if (forgot) return <Forgot open={open} back={() => setForgot(false)} />;
  return (
    <main className="lock pinpad" data-locked>
      <Logo height={36} />
      <h1>Welcome back</h1>
      <p className="soft">Enter your PIN to open NSBudget</p>
      <form onSubmit={(e) => { e.preventDefault(); if (!stop && pin) check(pin); }}>
        <label className="sr" htmlFor="lockpin">PIN</label>
        <input id="lockpin" className="pin-in" name="pin" {...PIN} inputMode={touch ? 'none' : 'numeric'} value={pin} ref={box}
          onChange={(e) => { const p = e.target.value.replace(/\D/g, '').slice(0, 12); set(p); if (len && p.length === len && !stop && p.length > pin.length) check(p); }} />
        <div key={shake} className={'pin-dots' + (shake ? ' shake' : '')} aria-hidden="true" onClick={() => box.current?.focus()}>
          {Array.from({ length: slots }, (_, i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}
        </div>
        <div className="pin-msg"><Busy text={job.busy} /><Problem text={wait ? waitText(wait) : job.problem} /></div>
        <div className="keypad" role="group" aria-label="Number pad">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => <button type="button" key={d} disabled={stop} onClick={() => tap(d)}>{d}</button>)}
          <button type="button" className="key-x" aria-label="Delete the last number" disabled={stop || !pin} onClick={() => { set(pin.slice(0, -1)); if (!touch) box.current?.focus(); }}><Delete size={26} aria-hidden="true" /></button>
          <button type="button" disabled={stop} onClick={() => tap('0')}>0</button>
          <button className="main key-ok" disabled={stop}>Open</button>
        </div>
      </form>
      {bio ? <button type="button" className="bio-btn" data-bio onClick={tryBio}><Fingerprint size={22} aria-hidden="true" /> Use fingerprint or face</button> : null}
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
  /* the wait after wrong recovery codes counts down and clears */
  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait((w) => Math.max(0, w - 1000)), 1000);
    return () => clearTimeout(t);
  }, [wait]);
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
            /* the lock's timer must hear that there is no PIN now, or it locks the app again */
            if (r.ok) { changed(); return open('The PIN was removed. You can make a new one in Settings.'); }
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
            changed();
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

/* True while the phone's fingerprint or face window is open (7 Dec 2026, owner: "it opens with the fingerprint, then locks
   again at once"): that window can make the page hidden for a moment, which is not leaving the app. */
let bioAsking = false;

/* Moves the lock time on when the person uses the app, and locks when the time is up. An unlock (PIN or fingerprint) starts
   the time again: before, only taps did, so a fingerprint unlock after being away kept the old time and locked again at once. */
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
    /* without a PIN the app still hides in the app switcher when that setting is on (7 Dec 2026) */
    if (after === null) return cover(document.visibilityState === 'hidden' && feel('cover'));
    if (document.visibilityState === 'hidden') {
      if (bioAsking) return;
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
  const unlocked = (): void => { last = Date.now(); };
  addEventListener('nsbudget-unlocked', unlocked);
  return () => {
    removeEventListener('nsbudget-unlocked', unlocked);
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
  const [auto, setAuto] = useState<boolean | null>(null);   /* the tick changes at once; the saved choice follows */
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
          <BioTick on={!!d.pin.bio} changed={changed} />
          <Tick sw name="pinauto" label="Open as soon as the PIN is typed" help="No need to press Open. Turn this off to press Open yourself after typing the PIN."
            on={auto ?? !d.pin.manual} set={(v) => { setAuto(v); void job.run('', async () => { try { await setPinManual(!v); } catch (e) { setAuto(null); throw e; } changed(); }); }} />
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
        setAuto(null);   /* the tick shows the stored choice again */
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

/* Unlock with fingerprint or face: offered only where the device has its own lock the browser can use. */
function BioTick({ on, changed }: { on: boolean; changed: () => void }) {
  const [can, setCan] = useState(false);
  const [now, setNow] = useState<boolean | null>(null);
  const job = useJob();
  useEffect(() => { void bioAvailable().then(setCan); }, []);
  if (!can) return null;
  return (
    <>
      <Tick sw name="pinbio" label="Unlock with fingerprint or face" help="Uses this device's own fingerprint, face or screen lock. The PIN still works too." on={now ?? on}
        set={(v) => { setNow(v); void job.run(v ? 'Waiting for your fingerprint or face…' : '', async () => {
          try { if (v) await bioSetUp(); else await bioOff(); } catch (e) { setNow(!v); const w = v ? bioWords(e) : null; if (!w) note(String((e as Error).message ?? e)); throw new PlainError(w || (v ? 'Fingerprint or face could not be set up: ' + ((e as Error).message || 'it was cancelled') : 'Could not turn it off.')); }
          changed();
        }); }} />
      <Busy text={job.busy} /><Problem text={job.problem} />
    </>
  );
}
