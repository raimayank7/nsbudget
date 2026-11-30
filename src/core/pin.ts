/* The optional PIN only hides the screens. It does not encrypt the budget, so the device also needs its own lock. */
import { fromB64, random, sameBytes, toB64, utf8, type Bytes } from '../../shared/bytes';
import { db, getDevice, setDevice } from './db';

export type PinRow = { salt: string; rounds: number; hash: string; after: number };
type Tries = { wrong: number; until: number };

const ROUNDS = 600_000;
export const LOCK_AFTER = [0, 1, 5, 15] as const;

/* Simple PINs that people guess first. */
export function pinProblem(pin: string): string {
  if (!/^\d{4,12}$/.test(pin)) return 'Use 4 to 12 numbers.';
  const step = Number(pin[1]) - Number(pin[0]);
  const run = [...pin].every((d, i) => !i || Number(d) - Number(pin[i - 1]) === step);
  return run && Math.abs(step) <= 1 ? 'This PIN is easy to guess. Choose another one.' : '';
}

async function hash(pin: string, salt: Bytes, rounds: number): Promise<Bytes> {
  const base = await crypto.subtle.importKey('raw', utf8(pin), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, 256));
}

export const getPin = (): Promise<PinRow | null> => getDevice<PinRow>('pin');

export async function setPin(pin: string, after: number): Promise<void> {
  if (pinProblem(pin)) throw new Error('Bad PIN');
  const salt = random(16);
  const row: PinRow = { salt: toB64(salt), rounds: ROUNDS, hash: toB64(await hash(pin, salt, ROUNDS)), after };
  await db.transaction('rw', db.device, async () => {
    await setDevice('pin', row);
    await setDevice('pin-tries', null);
  });
}

export async function removePin(): Promise<void> {
  await db.transaction('rw', db.device, async () => {
    await setDevice('pin', null);
    await setDevice('pin-tries', null);
  });
}

export async function setLockAfter(minutes: number): Promise<void> {
  const p = await getPin();
  if (p) await setDevice('pin', { ...p, after: minutes });
}

/* After 5 wrong tries: wait 30 seconds, then 1, 2, 4, 8 and up to 15 minutes. */
export const waitAfter = (wrong: number): number => (wrong < 5 ? 0 : Math.min(30_000 * 2 ** (wrong - 5), 900_000));

/* A changed clock can never make the wait longer than 15 minutes. */
export async function waitLeft(now = Date.now()): Promise<number> {
  const t = await getDevice<Tries>('pin-tries');
  return t ? Math.min(900_000, Math.max(0, t.until - now)) : 0;
}

let line: Promise<unknown> = Promise.resolve();

/* Checks one try at a time. A try is counted before it is checked, so closing the app does not avoid the wait. */
export function tryPin(pin: string): Promise<{ ok: boolean; wait: number }> {
  const next = line.then(async () => {
    const wait = await waitLeft();
    if (wait) return { ok: false, wait };
    const row = await getPin();
    if (!row) return { ok: true, wait: 0 };
    const wrong = await db.transaction('rw', db.device, async () => {
      const n = ((await getDevice<Tries>('pin-tries'))?.wrong ?? 0) + 1;
      await setDevice('pin-tries', { wrong: n, until: Date.now() + waitAfter(n) });
      return n;
    });
    if (sameBytes(await hash(pin, fromB64(row.salt), row.rounds), fromB64(row.hash))) {
      await setDevice('pin-tries', null);
      return { ok: true, wait: 0 };
    }
    return { ok: false, wait: waitAfter(wrong) };
  });
  line = next.catch(() => undefined);
  return next;
}
