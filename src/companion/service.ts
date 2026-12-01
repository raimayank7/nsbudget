/* Keeps the connection open while the person uses other NSBudget screens. */
import { BadCode, decodeCode, encodeCode } from '../../shared/code';
import { acceptOffer, acceptTrusted, newCertificate, type Link } from '../../shared/link';
import type { Access } from '../../shared/protocol';
import type { Trust } from '../../shared/session';
import { actions } from './actions';
import { addDevice, changeDevice, getDevice, removeAllDevices, removeDevice, type Device } from './devices';
import { Host } from './host';
import { setConnected } from './status';

const YEAR = 365 * 864e5;

export type Stage =
  | { at: 'start'; problem: string }
  | { at: 'working'; text: string }
  | { at: 'answer'; code: string }
  | { at: 'ask'; device: Device; code: string }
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

/* ---- Connecting ---- */

function run(link: Link, access: Access, trust: Trust | null): void {
  const h: Host = new Host(link, 'NSBudget', access, trust, actions, {
    code: (code) => host === h && set({ stage: { at: 'check', code, confirmed: false }, peer: h.session.peerName || 'Companion' }),
    ready: () => {
      if (host !== h) return;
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
      if (host !== h) return;
      host = null;
      start(e.text);
    },
  });
  host = h;
  h.session.start(trust ? 30_000 : undefined).catch(() => {
    if (host !== h) return;
    host = null;
    h.disconnect('closed');
    start(trust ? 'One scan did not work. Choose Use two codes in the Companion, then scan its new code here. The network or a firewall may be blocking the connection.'
      : 'The devices did not connect. Start again in the Companion. Both devices must use the same Wi-Fi, without a VPN or guest network.');
  });
}

export function stop(): void {
  turn++;
  const h = host;
  host = null;
  h?.disconnect();
  start();
}

export async function read(text: string, access: Access): Promise<void> {
  if (state.stage.at !== 'start') return;
  const mine = ++turn;
  try {
    const code = decodeCode(text);
    if (code.kind === 'answer') throw new BadCode('This is another phone\'s code. Scan the code shown in the Companion.');
    if (code.kind === 'trusted') {
      const device = await getDevice(code.pairId);
      if (!device) throw new BadCode('This phone does not trust that Companion. In the Companion, choose Use two codes.');
      if (mine === turn) set({ stage: { at: 'ask', device, code: text }, peer: device.name });
      return;
    }
    set({ stage: { at: 'working', text: 'Making your code…' }, access });
    const c = await newCertificate();
    const { link, code: answer } = await acceptOffer(code, c);
    if (mine !== turn) return link.close();
    certificate = c;
    set({ stage: { at: 'answer', code: encodeCode(answer) } });
    run(link, access, null);
  } catch (e) {
    if (mine === turn) start(e instanceof BadCode ? e.message : 'This browser could not use that code. Make a new code in the Companion and try again.');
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
    if (code.kind !== 'trusted' || !d) throw new BadCode('This phone no longer trusts that Companion. In the Companion, choose Use two codes.');
    const link = await acceptTrusted(code, d.certificate, d.secret, d.peerFingerprint);
    if (mine !== turn) return link.close();
    run(link, d.access, d);
  } catch (e) {
    if (mine === turn) start(e instanceof BadCode ? e.message : 'This browser does not allow one scan. In the Companion, choose Use two codes.');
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
