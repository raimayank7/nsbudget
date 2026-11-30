/* Encrypted backup files (.nsbudget).

   File = "NSBUDGET1\n" + header length (4 bytes) + header (JSON) + encrypted data.
   Each file has its own random AES-256-GCM key. That key is locked separately by:
     - the passphrase (PBKDF2-SHA-256, made slow on purpose)
     - the recovery code (160 random bits, HKDF)
     - the optional key file (256 random bits, HKDF)
   Any one of them opens the file. The start of the file and the header are checked together with the data,
   so changing any byte of the file makes it fail. */
import { concat, fromB64, fromUtf8, random, sha256, toB64, utf8, type Bytes } from '../shared/bytes';
import { ID, REV, isAccount, isEntry, type Account, type Entry } from '../shared/protocol';

export type BackupData = {
  format: 'nsbudget-data'; version: 1; budgetId: string; name: string; made: string;
  accounts: Account[]; entries: Entry[]; saves: { saveId: string; hash: string; entryId: string; rev: string }[];
  count: number; totalPaise: string;
};

type By = 'passphrase' | 'recovery' | 'keyfile';
type KeySlot = { by: By; salt: string; rounds?: number; key: CryptoKey };
/* Kept on this device so backups can be made without asking each time. The keys cannot be read out, and can only lock. */
export type BackupKeys = { made: string; slots: KeySlot[] };
type Lock = { by: By; salt: string; rounds?: number; iv: string; key: string };
type Header = { version: 1; made: string; zip: boolean; iv: string; locks: Lock[] };

const MAGIC = utf8('NSBUDGET1\n');
const MAX_HEADER = 16_384;
export const MAX_FILE = 200 * 1024 * 1024;
const MAX_DATA = 1024 * 1024 * 1024;
export const ROUNDS = 1_000_000;
const MIN_ROUNDS = 600_000;
const MAX_ROUNDS = 10_000_000;
export const MIN_PASSPHRASE = 12;
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const lockText = (by: By): Bytes => utf8('nsbudget file key v1:' + by);

export class BackupError extends Error {}

export const cleanPassphrase = (s: string): string => s.normalize('NFKC').trim();

async function passKey(passphrase: string, salt: Bytes, rounds: number, use: KeyUsage): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', utf8(cleanPassphrase(passphrase)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, [use]);
}

async function secretKey(secret: Bytes, salt: Bytes, by: By, use: KeyUsage): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: lockText(by) }, base, { name: 'AES-GCM', length: 256 }, false, [use]);
}

/* 32 letters and numbers (160 bits), plus 4 that catch typing mistakes. */
export async function makeRecoveryCode(secret: Bytes): Promise<string> {
  const letters = (b: Uint8Array, n: number): string => {
    let bits = 0n;
    for (const x of b) bits = (bits << 8n) | BigInt(x);
    let out = '';
    for (let i = 0; i < n; i++) out += LETTERS[Number((bits >> BigInt(b.length * 8 - 5 * (i + 1))) & 31n)];
    return out;
  };
  const sum = (await sha256(utf8('nsbudget recovery v1'), secret)).slice(0, 5);
  return (letters(secret, 32) + letters(sum, 4)).match(/.{4}/g)!.join('-');
}

export async function readRecoveryCode(text: string): Promise<Bytes> {
  const t = text.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (t.length !== 36 || [...t].some((c) => !LETTERS.includes(c))) throw new BackupError('The recovery code has 36 letters and numbers. Check it and try again.');
  let bits = 0n;
  for (const c of t.slice(0, 32)) bits = (bits << 5n) | BigInt(LETTERS.indexOf(c));
  const out = new Uint8Array(20);
  for (let i = 19; i >= 0; i--, bits >>= 8n) out[i] = Number(bits & 255n);
  if ((await makeRecoveryCode(out)).replace(/-/g, '') !== t) throw new BackupError('One or more letters or numbers in the recovery code are wrong. Check it and try again.');
  return out;
}

export function readKeyFile(text: string): Bytes {
  try {
    const v = JSON.parse(text) as { type?: unknown; version?: unknown; key?: unknown };
    if (v.type === 'nsbudget-key' && v.version === 1 && typeof v.key === 'string' && v.key.length < 100) {
      const b = fromB64(v.key);
      if (b.length === 32) return b;
    }
  } catch { /* the message below is clearer */ }
  throw new BackupError('This is not an NSBudget key file.');
}

export async function makeKeys(passphrase: string, withKeyFile: boolean, rounds = ROUNDS): Promise<{ keys: BackupKeys; recoveryCode: string; keyFile: string | null }> {
  if ([...cleanPassphrase(passphrase)].length < MIN_PASSPHRASE) throw new BackupError(`Use at least ${MIN_PASSPHRASE} characters. Four or more random words work well.`);
  const s1 = random(16);
  const s2 = random(16);
  const recovery = random(20);
  const slots: KeySlot[] = [
    { by: 'passphrase', salt: toB64(s1), rounds, key: await passKey(passphrase, s1, rounds, 'encrypt') },
    { by: 'recovery', salt: toB64(s2), key: await secretKey(recovery, s2, 'recovery', 'encrypt') },
  ];
  let keyFile: string | null = null;
  if (withKeyFile) {
    const s3 = random(16);
    const secret = random(32);
    slots.push({ by: 'keyfile', salt: toB64(s3), key: await secretKey(secret, s3, 'keyfile', 'encrypt') });
    keyFile = JSON.stringify({ type: 'nsbudget-key', version: 1, note: 'Keep this file private and away from your backups. It can open them.', key: toB64(secret) }, null, 1);
  }
  return { keys: { made: new Date().toISOString(), slots }, recoveryCode: await makeRecoveryCode(recovery), keyFile };
}

async function zip(data: Bytes): Promise<Bytes> {
  const s = new Blob([data]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

async function unzip(data: Bytes): Promise<Bytes> {
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return concat(...parts);
    size += value.length;
    if (size > MAX_DATA) {
      await reader.cancel();
      throw new BackupError('This backup is too large for this device.');
    }
    parts.push(value);
  }
}

export async function makeBackup(data: BackupData, keys: BackupKeys): Promise<Bytes> {
  let body = utf8(JSON.stringify(data));
  const canZip = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
  if (canZip) body = await zip(body);
  const fileKey = random(32);
  const iv = random(12);
  const locks: Lock[] = [];
  for (const s of keys.slots) {
    const lockIv = random(12);
    const locked = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: lockIv, additionalData: lockText(s.by) }, s.key, fileKey);
    locks.push({ by: s.by, salt: s.salt, ...(s.rounds ? { rounds: s.rounds } : {}), iv: toB64(lockIv), key: toB64(new Uint8Array(locked)) });
  }
  const header = utf8(JSON.stringify({ version: 1, made: new Date().toISOString(), zip: canZip, iv: toB64(iv), locks } satisfies Header));
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, header.length);
  const start = concat(MAGIC, length, header);
  const key = await crypto.subtle.importKey('raw', fileKey, 'AES-GCM', false, ['encrypt']);
  fileKey.fill(0);
  const locked = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: start }, key, body));
  return concat(start, locked);
}

function bytesOf(v: unknown, length: number): Bytes {
  if (typeof v === 'string' && v.length < 200) {
    try {
      const b = fromB64(v);
      if (b.length === length) return b;
    } catch { /* handled below */ }
  }
  throw new BackupError('This backup is damaged.');
}

export function readHeader(file: Bytes): { header: Header; start: Bytes; body: Bytes } {
  if (file.length > MAX_FILE) throw new BackupError('This file is too large to be an NSBudget backup.');
  if (file.length < MAGIC.length + 4 || MAGIC.some((x, i) => file[i] !== x)) throw new BackupError('This is not an NSBudget backup.');
  const n = new DataView(file.buffer, file.byteOffset + MAGIC.length, 4).getUint32(0);
  const at = MAGIC.length + 4 + n;
  if (n > MAX_HEADER || at + 16 > file.length) throw new BackupError('This backup is damaged or not complete.');
  let h: Header;
  try {
    h = JSON.parse(fromUtf8(file.subarray(MAGIC.length + 4, at))) as Header;
  } catch {
    throw new BackupError('This backup is damaged.');
  }
  if (h?.version !== 1) throw new BackupError('This backup was made by a newer version. Update NSBudget and try again.');
  if (typeof h.zip !== 'boolean' || !Array.isArray(h.locks) || h.locks.length < 1 || h.locks.length > 3) throw new BackupError('This backup is damaged.');
  bytesOf(h.iv, 12);
  const seen = new Set<string>();
  for (const l of h.locks) {
    if (!l || !['passphrase', 'recovery', 'keyfile'].includes(l.by) || seen.has(l.by)) throw new BackupError('This backup is damaged.');
    seen.add(l.by);
    bytesOf(l.salt, 16);
    bytesOf(l.iv, 12);
    bytesOf(l.key, 48);
    if (l.by === 'passphrase' && !(Number.isSafeInteger(l.rounds) && l.rounds! >= MIN_ROUNDS && l.rounds! <= MAX_ROUNDS)) throw new BackupError('This backup has settings that are not safe to use.');
  }
  return { header: h, start: file.slice(0, at), body: file.slice(at) };
}

export type Unlock = { by: 'passphrase'; value: string } | { by: 'recovery'; value: string } | { by: 'keyfile'; value: string };

const WRONG: Record<By, string> = {
  passphrase: 'This passphrase does not open the backup. An older backup may need an older passphrase.',
  recovery: 'This recovery code does not open the backup. An older backup may need an older code.',
  keyfile: 'This key file does not open the backup. An older backup may need an older key file.',
};

export async function openBackup(file: Bytes, unlock: Unlock): Promise<BackupData> {
  const { header, start, body } = readHeader(file);
  const lock = header.locks.find((l) => l.by === unlock.by);
  if (!lock) throw new BackupError('This backup was made without a key file. Use the passphrase or recovery code.');
  const salt = fromB64(lock.salt);
  const key = unlock.by === 'passphrase' ? await passKey(unlock.value, salt, lock.rounds!, 'decrypt')
    : await secretKey(unlock.by === 'recovery' ? await readRecoveryCode(unlock.value) : readKeyFile(unlock.value), salt, unlock.by, 'decrypt');
  let raw: Bytes;
  try {
    raw = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(lock.iv), additionalData: lockText(lock.by) }, key, fromB64(lock.key)));
  } catch {
    throw new BackupError(WRONG[unlock.by]);
  }
  let plain: Bytes;
  try {
    const fileKey = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    raw.fill(0);
    plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(header.iv), additionalData: start }, fileKey, body));
  } catch {
    throw new BackupError('This backup is damaged or was changed. Nothing was replaced.');
  }
  if (header.zip) {
    if (typeof DecompressionStream === 'undefined') throw new BackupError('Update this browser to open the backup.');
    plain = await unzip(plain);
  }
  let data: unknown;
  try {
    data = JSON.parse(fromUtf8(plain));
  } catch {
    throw new BackupError('This backup cannot be read.');
  }
  checkData(data);
  return data;
}

/* Every part is checked before anything on this device is replaced. */
export function checkData(v: unknown): asserts v is BackupData {
  const bad = (what: string): never => {
    throw new BackupError(`This backup did not pass its checks (${what}). Nothing was replaced.`);
  };
  const d = v as BackupData;
  if (!d || d.format !== 'nsbudget-data' || d.version !== 1) return bad('format');
  if (typeof d.budgetId !== 'string' || !ID.test(d.budgetId) || typeof d.name !== 'string' || d.name.length > 80 || typeof d.made !== 'string' || d.made.length > 40) return bad('budget');
  if (!Array.isArray(d.accounts) || !d.accounts.every(isAccount)) return bad('accounts');
  const accounts = new Set(d.accounts.map((a) => a.id));
  if (accounts.size !== d.accounts.length) return bad('repeated account');
  if (!Array.isArray(d.entries) || d.entries.length !== d.count) return bad('number of entries');
  const ids = new Set<string>();
  let total = 0n;
  for (const e of d.entries) {
    if (!isEntry(e) || !accounts.has(e.from) || !accounts.has(e.to)) return bad('an entry');
    ids.add(e.id);
    total += BigInt(e.paise);
  }
  if (ids.size !== d.entries.length) return bad('repeated entry');
  if (total.toString() !== d.totalPaise) return bad('total');
  if (!Array.isArray(d.saves) || !d.saves.every((s) => s && typeof s.saveId === 'string' && ID.test(s.saveId) && typeof s.hash === 'string' && /^[0-9a-f]{64}$/.test(s.hash) && ids.has(s.entryId) && typeof s.rev === 'string' && REV.test(s.rev))) return bad('save history');
  if (new Set(d.saves.map((s) => s.saveId)).size !== d.saves.length) return bad('repeated save');
}
