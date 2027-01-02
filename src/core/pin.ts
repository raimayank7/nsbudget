/* The screen lock: an optional PIN that nobody can get past to see or use the budget on this device (owner 5 Dec 2026). It does not
   encrypt the budget, so the device also needs its own lock. Since 5 Dec 2026 it no longer needs a backup password: setting a PIN makes a
   recovery code (shown once) that opens the app if the PIN is forgotten; the backup password, when there is one, still works too. */
import { fromB64, random, sameBytes, toB64, utf8, type Bytes } from '../../shared/bytes';
import { db, getDevice, setDevice } from './db';

export type PinRow = { salt: string; rounds: number; hash: string; after: number; len?: number; manual?: boolean; bio?: { id: string; key: string; alg: number }; rec?: { salt: string; rounds: number; hash: string } };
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

const LETTERS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
/* A recovery code: 16 letters and numbers (80 bits) in 4 groups, easy to write down and to read out. */
export function newRecoveryCode(): string {
  const b = random(16);
  return [...b].map((x) => LETTERS[x % 32]).join('').replace(/(.{4})(?=.)/g, '$1-');
}
const cleanCode = (code: string): string => code.toUpperCase().replace(/[^0-9A-Z]/g, '');
const recOf = async (code: string): Promise<NonNullable<PinRow['rec']>> => {
  const salt = random(16);
  return { salt: toB64(salt), rounds: ROUNDS, hash: toB64(await hash(cleanCode(code), salt, ROUNDS)) };
};

/* rec: a new recovery code to keep with the PIN; without one the PIN keeps the code it had. */
export async function setPin(pin: string, after: number, rec?: string): Promise<void> {
  if (pinProblem(pin)) throw new Error('Bad PIN');
  const salt = random(16), had = await getPin();
  const row: PinRow = { salt: toB64(salt), rounds: ROUNDS, hash: toB64(await hash(pin, salt, ROUNDS)), after, len: pin.length, manual: had?.manual, bio: had?.bio };   /* len: the lock screen opens as soon as that many numbers are tapped */
  if (rec) row.rec = await recOf(rec);
  else if (had?.rec) row.rec = had.rec;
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

/* manual: the lock screen waits for Open instead of opening as soon as the whole PIN is typed (owner 6 Dec 2026: a choice in Settings) */
export async function setPinManual(manual: boolean): Promise<void> {
  const p = await getPin();
  if (p) await setDevice('pin', { ...p, manual });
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
  if (!t) return 0;
  /* more left than any wait can be: the clock was ahead and has been put right. The longest wait starts again from now, so it ends. */
  if (t.until - now > 900_000) await setDevice('pin-tries', { wrong: t.wrong, until: now + 900_000 });
  return Math.min(900_000, Math.max(0, t.until - now));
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
      if (row.len !== pin.length) await setDevice('pin', { ...row, len: pin.length });   /* a PIN set before 6 Dec 2026: learn its length, so the pad can open by itself next time */
      return { ok: true, wait: 0 };
    }
    return { ok: false, wait: waitAfter(wrong) };
  });
  line = next.catch(() => undefined);
  return next;
}

/* A new recovery code for the PIN already set (the old code stops working). */
export async function newRecovery(code: string): Promise<void> {
  const p = await getPin();
  if (p) await setDevice('pin', { ...p, rec: await recOf(code) });
}

/* Opens the app with the recovery code: counted like a PIN try (same waits); when right, the PIN is removed. */
export function tryRecovery(code: string): Promise<{ ok: boolean; wait: number }> {
  const next = line.then(async () => {
    const wait = await waitLeft();
    if (wait) return { ok: false, wait };
    const row = await getPin();
    if (!row) return { ok: true, wait: 0 };
    if (!row.rec) return { ok: false, wait: 0 };
    const wrong = await db.transaction('rw', db.device, async () => {
      const n = ((await getDevice<Tries>('pin-tries'))?.wrong ?? 0) + 1;
      await setDevice('pin-tries', { wrong: n, until: Date.now() + waitAfter(n) });
      return n;
    });
    if (sameBytes(await hash(cleanCode(code), fromB64(row.rec.salt), row.rec.rounds), fromB64(row.rec.hash))) {
      await db.transaction('rw', db.device, async () => {
        await setDevice('pin', null);
        await setDevice('pin-tries', null);
      });
      return { ok: true, wait: 0 };
    }
    return { ok: false, wait: waitAfter(wrong) };
  });
  line = next.catch(() => undefined);
  return next;
}
