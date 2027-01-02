/* Keeps the connection open while the person uses other NSBudget screens. */
import { BadCode, decodeCode, encodeCode, type PairCode } from '../../shared/code';
import { acceptOffer, acceptTrusted, myDetails, newCertificate, type Link } from '../../shared/link';
import { backKeys, backSlot, closeBox, decodeScan, fetchBack, HelperError, joinDigits, openBackBox, pairKeys, readOffer, SCAN, sendAnswer, sendScan, trustedKeys, type HelperWhy, type ScanCode } from '../../shared/pairing';
import type { Access } from '../../shared/protocol';
import type { Trust } from '../../shared/session';
import { actions } from './actions';
import { addDevice, changeDevice, getDevice, removeAllDevices, removeDevice, type Device } from './devices';
import { Host } from './host';
import { setConnected, setStopper } from './status';

const YEAR = 365 * 864e5;

/* A computer that this phone does not trust yet. */
export type NewComputer = { how: 'scan'; code: ScanCode } | { how: 'digits'; digits: string } | { how: 'codes'; offer: PairCode };

export type Stage =
  | { at: 'start'; problem: string }
  | { at: 'working'; text: string }
  | { at: 'answer'; code: string }
  | { at: 'ask'; device: Device; code: string }
  | { at: 'new'; computer: NewComputer }
  | { at: 'check'; code: string; confirmed: boolean }
  | { at: 'on'; trust: 'no' | 'asked' | 'peer' | 'yes' };

/* devices goes up by one when the list of trusted devices changes. */
export type State = { stage: Stage; peer: string; access: Access; pairId: string; quiet: boolean; screen: string; devices: number };

let state: State = { stage: { at: 'start', problem: '' }, peer: '', access: 'edit', pairId: '', quiet: false, screen: '', devices: 0 };
const listeners = new Set<() => void>();
export const getState = (): State => state;
export function onState(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

let host: Host | null = null;
let certificate: RTCCertificate | null = null;
let turn = 0;

function set(p: Partial<State>): void {
  state = { ...state, ...p };
  setConnected(state.stage.at === 'on' ? state.peer : '');
  void keepScreenOn(state.stage.at !== 'start');
  listeners.forEach((f) => f());
}

const start = (problem = ''): void => set({ stage: { at: 'start', problem }, peer: '', pairId: '', quiet: false });
const changedDevices = (): void => set({ devices: state.devices + 1 });

/* ---- Keeping the screen on. The device can refuse. ---- */

let lock: WakeLockSentinel | null = null;
let wanted = false;
let asking = false;
async function keepScreenOn(on: boolean): Promise<void> {
  wanted = on;
  if (!on) {
    if (state.screen) state = { ...state, screen: '' };
    void lock?.release().catch(() => undefined);
    lock = null;
    return;
  }
  const say = (screen: string): void => {
    if (wanted && state.screen !== screen) {
      state = { ...state, screen };
      listeners.forEach((f) => f());
    }
  };
  if (!('wakeLock' in navigator)) return say('This device cannot keep the screen on. If it locks, the connection may pause.');
  if (asking || (lock && !lock.released) || document.visibilityState !== 'visible') return;
  asking = true;
  try {
    const mine = await navigator.wakeLock.request('screen');
    if (!wanted) return void mine.release();
    lock = mine;
    say('Your screen will stay on while NSBudget is open.');
    mine.addEventListener('release', () => say('Your screen can turn off now. If it does, the connection may pause.'));
  } catch {
    say('This device did not allow the screen to stay on. Check battery saver.');
  } finally {
    asking = false;
  }
}
document.addEventListener('visibilitychange', () => {
  if (wanted) void keepScreenOn(true);
});

/* ---- Coming back by itself (owner 11 Dec 2026) ----
   A phone page stops when the screen turns off, and the computer then stops hearing from it. The Companion keeps leaving a
   locked note with its newest one-scan code at the helper for 30 minutes (shared/pairing.ts). While this page is open and not
   behind the PIN screen, it looks for that note every few seconds and connects as if the code had been scanned. */
const BACK_FOR_MS = 30 * 60_000;
let lost: { pairId: string; until: number } | null = null;
let backTimer: ReturnType<typeof setTimeout> | undefined;
let looking = false;
/* every 5 seconds for the first minute after waking, then once a minute, so a computer that is really gone does not make this
   phone ask the helper too often */
function watchBack(): void {
  clearTimeout(backTimer);
  const from = Date.now();
  const tick = (): void => {
    if (!lost || Date.now() > lost.until || state.stage.at === 'on') { if (state.stage.at === 'on') lost = null; return; }
    void lookBack();
    backTimer = setTimeout(tick, Date.now() - from < 60_000 ? 5000 : 60_000);
  };
  tick();
}
async function lookBack(): Promise<void> {
  const l = lost;
  if (!l || looking || state.stage.at !== 'start' || document.visibilityState !== 'visible' || document.querySelector('[data-locked]')) return;
  looking = true;
  try {
    const d = await getDevice(l.pairId);
    if (!d) { lost = null; return; }
    /* this slot, and the one before (the note may be a little older, or the clocks a little apart) */
    const now = backSlot();
    for (const slot of [now, now - 1]) {
      const keys = await backKeys(d.secret, d.pairId, slot);
      let box: string;
      try { box = await fetchBack(keys.room); } catch (e) { if (e instanceof HelperError && e.why === 'gone') continue; return; }
      const code = await openBackBox(keys, box);
      /* checked again after the waiting: the app may have locked meanwhile, and connecting here skips the PIN */
      if (state.stage.at !== 'start' || lost !== l || document.querySelector('[data-locked]')) return;
      set({ stage: { at: 'ask', device: d, code }, peer: d.name });
      await allow();
      return;
    }
  } catch { /* try again in a few seconds */ } finally {
    looking = false;
  }
}
document.addEventListener('visibilitychange', () => {
  if (lost && document.visibilityState === 'visible') watchBack();
});

/* ---- Connecting ---- */

function run(link: Link, access: Access, trust: Trust | null, once: CryptoKey | null = null): void {
  const waitMs = state.stage.at === 'answer' ? undefined : 30_000;
  const h: Host = new Host(link, 'NSBudget', access, trust, actions, {
    code: (code) => host === h && set({ stage: { at: 'check', code, confirmed: false }, peer: h.session.peerName || 'Companion' }),
    ready: () => {
      if (host !== h) return;
      lost = null;
      clearTimeout(backTimer);
      set({ stage: { at: 'on', trust: trust ? 'yes' : 'no' }, peer: state.peer || h.session.peerName || 'Companion', access: h.access, pairId: trust?.pairId ?? '', quiet: false });
      if (trust) void changeDevice(trust.pairId, { used: Date.now() }).then(changedDevices, () => undefined);
    },
    quiet: (quiet) => host === h && set({ quiet }),
    trust: () => host === h && state.stage.at === 'on' && state.stage.trust === 'no' && set({ stage: { at: 'on', trust: 'peer' } }),
    newTrust: async (t) => {
      const c = certificate!;
      await addDevice({ ...t, certificate: c, name: state.peer, access: h.access, made: Date.now(), used: Date.now(), expires: Math.min(Date.now() + YEAR, c.expires) });
      if (host === h) set({ pairId: t.pairId });
    },
    trusted: () => {
      if (host === h) set({ stage: { at: 'on', trust: 'yes' }, devices: state.devices + 1 });
    },
    end: (e) => {
      /* a connection that never opened is reported by start().catch below */
      if (host !== h || (e.why === 'lost' && !h.session.opened)) return;
      host = null;
      /* a computer trusted during this very session is known only from the state */
      const pairId = trust?.pairId ?? state.pairId;
      /* lost = the computer stopped hearing from this page, usually because the screen was off: reconnect by itself when open */
      if (e.why === 'lost' && pairId) {
        lost = { pairId, until: Date.now() + BACK_FOR_MS };
        start('The connection paused, probably because the screen turned off. It comes back by itself while NSBudget stays open.');
        watchBack();
      } else start(e.text);
    },
  }, once);
  host = h;
  h.session.start(waitMs).catch(() => {
    if (host !== h) return;
    host = null;
    h.disconnect('closed');
    start(trust ? 'One scan did not work. In the Companion, choose Connect as a new device, then scan its new code here. The network or a firewall may be blocking the connection.'
      : 'The devices did not connect. Start again in the Companion. Both devices must use the same Wi-Fi, without a VPN or guest network.');
  });
}

export function stop(): void {
  turn++;
  lost = null;
  const h = host;
  host = null;
  h?.disconnect();
  start();
}
setStopper(stop);

const HELPER_TEXT: Record<HelperWhy, string> = {
  offline: 'NSBudget could not reach the pairing helper. Check this phone\'s internet and try again. Or use two codes: see Other ways to connect in the Companion.',
  busy: 'Too many tries. Scan the code on the computer, or wait 10 minutes.',
  code: 'That number is not right, has expired, or was already used. Check the number on the computer now.',
  gone: 'That code has expired. Use the new code on the computer.',
  bad: 'The pairing helper could not use these details. Update both apps, then start again.',
};
const problemOf = (e: unknown): string => (e instanceof BadCode ? e.message : e instanceof HelperError ? HELPER_TEXT[e.why]
  : 'This browser could not use that code. Make a new code in the Companion and try again.');

export function useDigits(text: string): void {
  if (state.stage.at !== 'start') return;
  const digits = text.replace(/\s+/g, '');
  if (!/^[0-9]{6}$/.test(digits)) return start('Type all six digits shown on the computer.');
  turn++;
  set({ stage: { at: 'new', computer: { how: 'digits', digits } } });
}

/* The person agreed to connect a new computer. The screen asks for the PIN first, if there is one. */
export async function connectNew(access: Access): Promise<void> {
  const s = state.stage;
  if (s.at !== 'new') return;
  const c = s.computer;
  const mine = ++turn;
  set({ stage: { at: 'working', text: c.how === 'codes' ? 'Making your code…' : 'Connecting…' }, access });
  let link: Link | null = null;
  let h: Host | null = null;
  try {
    const joined = c.how === 'digits' ? await joinDigits(c.digits) : null;
    if (mine !== turn) return;
    const offer = c.how === 'codes' ? c.offer : readOffer(joined ? joined.offer : (c as { code: ScanCode }).code.offer);
    const cert = await newCertificate();
    const made = await acceptOffer(offer, cert);
    link = made.link;
    if (mine !== turn) return link.close();
    const answer = encodeCode(made.code);
    const keys = c.how === 'scan' ? await pairKeys(c.code.seed, c.code.offer) : null;
    const box = keys ? await closeBox(keys, answer) : '';
    if (mine !== turn) return link.close();
    certificate = cert;
    if (c.how === 'codes') set({ stage: { at: 'answer', code: answer } });
    /* This must be listening before the reply is sent. The computer can connect and say hello before the helper has answered us. */
    run(link, access, null, keys?.proof ?? null);
    h = host;
    if (joined) await sendAnswer(joined.ticket, answer);
    else if (keys) await sendScan(keys.room, box);
  } catch (e) {
    /* The reply may have arrived even if the helper's answer to us was lost. Then the connection carries on. */
    if (h && (host !== h || state.stage.at !== 'working')) return;
    if (h) {
      host = null;
      h.disconnect('closed');
    } else link?.close();
    if (mine === turn) start(problemOf(e));
  }
}

export async function read(text: string): Promise<void> {
  if (state.stage.at !== 'start') return;
  const mine = ++turn;
  try {
    if (text.trim().startsWith(SCAN)) return set({ stage: { at: 'new', computer: { how: 'scan', code: decodeScan(text) } } });
    const code = decodeCode(text);
    if (code.kind === 'answer') throw new BadCode('This is another phone\'s code. Scan the code shown in the Companion.');
    if (code.kind === 'trusted') {
      const device = await getDevice(code.pairId);
      if (!device) throw new BadCode('This phone does not trust that Companion. In the Companion, choose Connect as a new device.');
      if (mine === turn) set({ stage: { at: 'ask', device, code: text }, peer: device.name });
      return;
    }
    set({ stage: { at: 'new', computer: { how: 'codes', offer: code } } });
  } catch (e) {
    if (mine === turn) start(problemOf(e));
  }
}

/* The screen asks for the PIN first, if there is one. */
export async function allow(): Promise<void> {
  const s = state.stage;
  if (s.at !== 'ask') return;
  const mine = ++turn;
  set({ stage: { at: 'working', text: 'Connecting…' } });
  try {
    const code = decodeCode(s.code);
    /* It may have been removed or changed while the question was open. */
    const d = await getDevice(s.device.pairId);
    if (code.kind !== 'trusted' || !d) throw new BadCode('This phone no longer trusts that Companion. In the Companion, choose Connect as a new device.');
    const link = await acceptTrusted(code, d.certificate, d.secret, d.peerFingerprint);
    if (mine !== turn) return link.close();
    run(link, d.access, d);
    /* Tell the computer this phone's addresses through the helper (locked with the pair's secret), so the computer can reach
       out to the phone; most computers' firewalls block the phone reaching in. If the helper cannot be reached, the direct way
       is still tried. */
    void (async () => {
      const me = await myDetails(link);
      if (link.pc.connectionState === 'connected' || !me.candidates.length) return;
      const keys = await trustedKeys(d.secret, code);
      const box = await closeBox(keys, encodeCode({ kind: 'answer', ufrag: me.ufrag, pwd: me.pwd, fingerprint: me.fingerprint, candidates: me.candidates }));
      /* the computer may still be opening its room at the helper: try again for up to 20 seconds */
      for (let i = 0; i < 10; i++) {
        if (['connected', 'closed'].includes(link.pc.connectionState as string)) return;
        try { return await sendScan(keys.room, box); } catch (e) {
          if (!(e instanceof HelperError) || (e.why !== 'gone' && e.why !== 'offline')) return;
          await new Promise((ok) => setTimeout(ok, 2000));
        }
      }
    })().catch(() => undefined);
  } catch (e) {
    if (mine === turn) start(e instanceof BadCode ? e.message : 'This browser does not allow one scan. In the Companion, choose Connect as a new device.');
  }
}

export function confirm(): void {
  if (state.stage.at !== 'check') return;
  set({ stage: { ...state.stage, confirmed: true } });
  host?.session.confirm();
}

export function askTrust(): void {
  set({ stage: { at: 'on', trust: 'asked' } });
  host?.session.askTrust();
}

/* ---- Trusted devices ---- */

export async function setAccess(access: Access, pairId = state.pairId): Promise<void> {
  if (pairId) await changeDevice(pairId, { access });
  if (state.stage.at === 'on' && pairId === state.pairId) {
    set({ access });
    await host?.setAccess(access);
  }
  changedDevices();
}

export async function rename(pairId: string, name: string): Promise<void> {
  await changeDevice(pairId, { name });
  if (state.pairId === pairId) set({ peer: name });
  changedDevices();
}

export async function remove(pairId: string): Promise<void> {
  await removeDevice(pairId);
  if (state.pairId === pairId) host?.disconnect('removed');
  changedDevices();
}

export async function removeAll(): Promise<void> {
  await removeAllDevices();
  if (state.pairId) host?.disconnect('removed');
  changedDevices();
}
