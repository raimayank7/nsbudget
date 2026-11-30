import { useCallback, useEffect, useRef, useState } from 'react';
import { BadCode, decodeCode, encodeCode } from '../../shared/code';
import { acceptOffer, acceptTrusted, newCertificate, type Link } from '../../shared/link';
import type { Access } from '../../shared/protocol';
import { CopyText, QrCode, ReadCode } from '../../shared/qr';
import type { Trust } from '../../shared/session';
import { showDate } from '../../shared/money';
import { applySave, countEntries, db, listAccounts, onChange, openBudget, readPage, trustUsed, type TrustRow } from '../db';
import { Host, type Actions } from './host';

const YEAR = 365 * 864e5;

const actions: Actions = {
  info: async () => {
    const b = await openBudget();
    return { budgetId: b.budgetId, name: b.name, accounts: await listAccounts(), total: await countEntries() };
  },
  page: readPage,
  save: applySave,
  onChange,
  trustStillAllowed: async (id) => {
    const t = await db.trusts.get(id);
    return !!t && t.expires > Date.now();
  },
};

type View =
  | { at: 'start'; problem: string }
  | { at: 'working'; text: string }
  | { at: 'answer'; code: string }
  | { at: 'ask'; row: TrustRow; code: string }
  | { at: 'check'; code: string; peer: string; confirmed: boolean }
  | { at: 'on'; peer: string; trust: 'no' | 'asked' | 'peer' | 'yes' };

/* Asks the phone to keep its screen on. The phone can refuse. */
function useScreenOn(on: boolean): string {
  const [state, setState] = useState('');
  useEffect(() => {
    if (!on) return setState('');
    if (!('wakeLock' in navigator)) return setState('This device cannot keep the screen on. It may lock and pause the connection.');
    let lock: WakeLockSentinel | null = null;
    let stopped = false;
    const ask = async (): Promise<void> => {
      if (stopped || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (stopped) return void lock.release();
        setState('Screen stays on while this is open.');
        lock.addEventListener('release', () => {
          if (!stopped) setState('The screen can turn off now.');
        });
      } catch {
        setState('This device did not allow the screen to stay on. Check battery saver.');
      }
    };
    void ask();
    const again = (): void => void ask();
    document.addEventListener('visibilitychange', again);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', again);
      void lock?.release();
    };
  }, [on]);
  return state;
}

export default function HostScreen({ onClose }: { onClose(): void }) {
  const [view, setView] = useState<View>({ at: 'start', problem: '' });
  const [access, setAccess] = useState<Access>('edit');
  const [trusts, setTrusts] = useState<TrustRow[]>([]);
  const [note, setNote] = useState('');
  const host = useRef<Host | null>(null);
  const usedCert = useRef<RTCCertificate | null>(null);
  const peer = useRef('');
  const connected = view.at === 'on';
  const screen = useScreenOn(view.at !== 'start');

  const refresh = useCallback(async () => {
    await db.trusts.where('pairId').above('').and((t) => t.expires <= Date.now()).delete();
    setTrusts(await db.trusts.toArray());
  }, []);

  useEffect(() => {
    void refresh();
    return () => host.current?.disconnect('closed');
  }, [refresh]);

  const run = (link: Link, how: Access, trust: Trust | null): void => {
    const h: Host = new Host(link, 'NSBudget', how, trust, actions, {
      code: (code) => {
        peer.current = h.session.peerName || 'Companion';
        setView({ at: 'check', code, peer: peer.current, confirmed: false });
      },
      ready: () => {
        peer.current = h.session.peerName || 'Companion';
        setNote('');
        setView({ at: 'on', peer: peer.current, trust: trust ? 'yes' : 'no' });
        if (trust) void trustUsed(trust.pairId).then(refresh);
      },
      quiet: (q) => setNote(q ? 'The Companion is not answering. Waiting for it…' : ''),
      trust: () => setView((v) => (v.at === 'on' && v.trust === 'no' ? { ...v, trust: 'peer' } : v)),
      newTrust: async (t) => {
        const c = usedCert.current!;
        await db.trusts.put({ ...t, certificate: c, name: peer.current, access: how, made: Date.now(), used: Date.now(), expires: Math.min(Date.now() + YEAR, c.expires) });
      },
      trusted: () => {
        setView((v) => (v.at === 'on' ? { ...v, trust: 'yes' } : v));
        void refresh();
      },
      end: (e) => {
        if (host.current !== h) return;
        host.current = null;
        setNote('');
        setView({ at: 'start', problem: e.text });
      },
    });
    host.current = h;
    h.session.start(trust ? 30000 : undefined).catch(() => {
      if (host.current !== h) return;
      host.current = null;
      h.disconnect('closed');
      setView({ at: 'start', problem: trust ? 'One scan did not work. Choose "Use two codes" in the Companion, then scan the new code here. The network or firewall may be blocking the connection.' : 'The connection did not open. Start again in the Companion. Both devices must be on the same Wi-Fi, with no VPN or guest network.' });
    });
  };

  const stopNow = (): void => {
    const h = host.current;
    host.current = null;
    h?.disconnect();
    setView({ at: 'start', problem: '' });
  };

  const read = async (text: string): Promise<void> => {
    if (view.at !== 'start') return;
    try {
      const code = decodeCode(text);
      if (code.kind === 'answer') throw new BadCode('This is another phone\'s code. Scan the code shown in the Companion.');
      if (code.kind === 'trusted') {
        const row = await db.trusts.get(code.pairId);
        if (!row || row.expires <= Date.now()) throw new BadCode('This Companion is not trusted on this phone. Choose "Use two codes" in the Companion.');
        setView({ at: 'ask', row, code: text });
        return;
      }
      setView({ at: 'working', text: 'Making your code…' });
      usedCert.current = await newCertificate();
      const { link, code: mine } = await acceptOffer(code, usedCert.current);
      setView({ at: 'answer', code: encodeCode(mine) });
      run(link, access, null);
    } catch (e) {
      setView({ at: 'start', problem: e instanceof BadCode ? e.message : 'This browser could not use that code. Make a new code in the Companion and try again.' });
    }
  };

  const allow = async (row: TrustRow, text: string): Promise<void> => {
    setView({ at: 'working', text: 'Connecting…' });
    try {
      const code = decodeCode(text);
      if (code.kind !== 'trusted') throw new Error();
      run(await acceptTrusted(code, row.certificate, row.secret, row.peerFingerprint), row.access, row);
    } catch {
      setView({ at: 'start', problem: 'This browser does not allow one scan. Choose "Use two codes" in the Companion.' });
    }
  };

  const remove = async (id: string): Promise<void> => {
    await db.trusts.delete(id);
    if (host.current && connected) host.current.disconnect('removed');
    await refresh();
  };

  return (
    <section aria-labelledby="companion">
      <h2 id="companion">Companion</h2>
      {view.at === 'start' ? <>
        <p>Open NSBudget Companion on your computer. Both devices must be on the same Wi-Fi.</p>
        <fieldset><legend>What can a new Companion do?</legend>
          <label className="tick"><input type="radio" name="access" checked={access === 'view'} onChange={() => setAccess('view')} />View only</label>
          <label className="tick"><input type="radio" name="access" checked={access === 'edit'} onChange={() => setAccess('edit')} />View and edit</label>
        </fieldset>
        <ReadCode scan="Scan the Companion's code" paste="Or paste the Companion's code" onText={(t) => void read(t)} problem={view.problem} />
        <h3>Trusted devices</h3>
        {trusts.length ? <ul className="list">{trusts.map((t) => (
          <li key={t.pairId}><div><strong>{t.name}</strong><br /><span className="soft">{t.access === 'edit' ? 'View and edit' : 'View only'}. Last used {showDate(new Date(t.used).toISOString().slice(0, 10))}. Trusted until {showDate(new Date(t.expires).toISOString().slice(0, 10))}.</span></div>
            <button onClick={() => void remove(t.pairId)} aria-label={'Remove ' + t.name}>Remove</button></li>))}</ul> : <p className="soft">None yet.</p>}
        <button onClick={onClose}>Close</button>
      </> : null}
      {view.at === 'working' ? <p role="status">{view.text}</p> : null}
      {view.at === 'answer' ? <>
        <p role="status">Now scan this code in the Companion. No camera on the computer? Copy the code and send it <strong>only to yourself</strong>, then paste it there.</p>
        <QrCode text={view.code} label="Code to scan in the Companion" />
        <CopyText text={view.code} label="Your code" />
      </> : null}
      {view.at === 'ask' ? <>
        <p>Connect to <strong>{view.row.name}</strong>? It can {view.row.access === 'edit' ? 'view and edit' : 'only view'} this budget.</p>
        <button className="main" onClick={() => void allow(view.row, view.code)}>Connect</button>
      </> : null}
      {view.at === 'check' ? <>
        <p>Check that both screens show the same code. <strong>If they are different, choose Stop.</strong></p>
        <p className="big" data-check>{view.code}</p>
        {view.confirmed ? <p role="status">Waiting for the Companion…</p> : <button className="main" onClick={() => {
          setView({ ...view, confirmed: true });
          host.current?.session.confirm();
        }}>The codes match</button>}
      </> : null}
      {view.at === 'on' ? <>
        <p role="status"><strong>Connected to {view.peer}.</strong> It can {host.current?.access === 'edit' ? 'view and edit' : 'only view'} this budget.</p>
        <p className="wait" role="status">{note}</p>
        {view.trust === 'yes' ? <p>This is a trusted device. Next time, you need only one scan.</p>
          : view.trust === 'asked' ? <p role="status">Now choose Trust this device in the Companion too.</p>
            : <><p>{view.trust === 'peer' ? 'The Companion wants to be a trusted device. ' : ''}Trust only your own computer. You can remove it later.</p>
              <button onClick={() => {
                setView({ ...view, trust: 'asked' });
                host.current?.session.askTrust();
              }}>Trust this device</button></>}
      </> : null}
      {view.at !== 'start' ? <><button onClick={stopNow}>{connected ? 'Disconnect' : 'Stop'}</button><p className="soft" role="status" data-screen>{screen}</p></> : null}
    </section>
  );
}
