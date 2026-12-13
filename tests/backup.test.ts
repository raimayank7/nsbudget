import 'fake-indexeddb/auto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { concat, fromB64, fromUtf8, random, toB64, utf8, type Bytes } from '../shared/bytes';
import { checkData, openBackup, toBytes, type BackupData } from '../src/backup/data';
import { BackupError, fitsKeys, isLocked, makeFile, makeKeys, makeRecoveryCode, openFile, readHeader, readRecoveryCode } from '../src/backup/file';
import {
  getStatus, makeBackup, noteAllWaiting, noteBackup, noteRestore, reminderFor, saveKeys, saveToFolder, startAutoCopies, waitingChanges, type BackupStatus,
} from '../src/backup/service';
import { apply, createBudget, db, getDevice, newId, readAll, replaceAll, setDevice, type Command } from '../src/core/db';
import type { EntryFields } from '../src/core/model';
import { getPin, pinProblem, removePin, setLockAfter, setPin, tryPin, waitAfter, waitLeft } from '../src/core/pin';
import { move, spend } from '../src/core/rules';

const PASS = 'correct horse रुपया battery';
let made: Awaited<ReturnType<typeof makeKeys>>;

async function fresh(): Promise<void> {
  await Promise.all(db.tables.map((t) => t.clear()));
  const acc = (id: string, type: 'cash' | 'expense' | 'investment'): Command => ({ do: 'account.add', id, fields: { name: id, type, currency: 'INR', from: '', locked: false, hidden: false, note: '' } });
  await createBudget({ name: 'Home', currency: 'INR' }, [acc('cash', 'cash'), acc('food', 'expense'), acc('fund', 'investment')]);
}
const food = (note = ''): EntryFields => spend({ date: '2026-11-30', note }, 'cash', [{ account: 'food', amount: 100 }]);
async function add(fields = food()): Promise<string> {
  const id = newId();
  const x = await apply(newId(), [{ do: 'entry.add', id, fields }]);
  if (!x.ok) throw new Error(x.text);
  return id;
}

beforeAll(async () => {
  made = await makeKeys(PASS, true, 600_000);
});
beforeEach(fresh);

describe('encrypted files', () => {
  it('open with the passphrase, recovery code or key file, and nothing else', async () => {
    for (let i = 0; i < 20; i++) await add(food('SECRET-' + i));
    await apply(newId(), [{ do: 'value.add', id: newId(), fields: { account: 'fund', date: '2026-11-01', value: 0 } }]);
    const data = await readAll();
    const file = await makeFile(toBytes(data), made.keys);
    expect(new TextDecoder().decode(file)).not.toContain('SECRET');
    expect(await openBackup(file, { by: 'passphrase', value: '  ' + PASS.normalize('NFD') + ' ' })).toEqual(data);
    expect(await openBackup(file, { by: 'recovery', value: made.recoveryCode.toLowerCase().replace(/-/g, ' ') })).toEqual(data);
    expect(await openBackup(file, { by: 'keyfile', value: made.keyFile! })).toEqual(data);
    await expect(openBackup(file, { by: 'passphrase', value: PASS + 'x' })).rejects.toThrow('does not open');
    await expect(openBackup(file, { by: 'recovery', value: await makeRecoveryCode(random(20)) })).rejects.toThrow('does not open');
    const other = await makeKeys(PASS, true, 600_000);
    await expect(openBackup(file, { by: 'keyfile', value: other.keyFile! })).rejects.toThrow('does not open');
    const none = await makeFile(toBytes(data), { ...made.keys, slots: made.keys.slots.slice(0, 2) });
    await expect(openBackup(none, { by: 'keyfile', value: made.keyFile! })).rejects.toThrow('without a key file');
    expect(toB64((await makeFile(toBytes(data), made.keys)).slice(-64))).not.toBe(toB64(file.slice(-64)));
  }, 60_000);

  it('can check a passphrase, code or key file without a backup', async () => {
    const fits = (by: 'passphrase' | 'recovery' | 'keyfile', value: string) => fitsKeys(made.keys, { by, value });
    expect([await fits('passphrase', PASS), await fits('recovery', made.recoveryCode), await fits('keyfile', made.keyFile!)]).toEqual([true, true, true]);
    expect([await fits('passphrase', PASS + '1'), await fits('recovery', await makeRecoveryCode(random(20)))]).toEqual([false, false]);
    expect(await fitsKeys({ ...made.keys, slots: made.keys.slots.slice(0, 2) }, { by: 'keyfile', value: made.keyFile! })).toBe(false);
    expect(made.keys.slots.every((s) => !s.key.extractable && s.key.usages.join() === 'encrypt')).toBe(true);
  }, 60_000);

  it('fail if any part is changed or missing', async () => {
    const file = await makeFile(toBytes(await readAll()), made.keys);
    const open = (f: Bytes) => openBackup(f, { by: 'keyfile', value: made.keyFile! });
    const { start } = readHeader(file);
    for (const i of [...Array(start.length).keys(), start.length, start.length + 50, file.length - 17, file.length - 1]) {
      const f = file.slice();
      f[i]! ^= 1;
      await expect(open(f), 'byte ' + i).rejects.toThrow(BackupError);
    }
    for (const n of [0, 5, 14, 60, start.length, file.length - 1]) await expect(open(file.slice(0, n))).rejects.toThrow(BackupError);
    await expect(open(concat(file, new Uint8Array(1)))).rejects.toThrow(BackupError);
  }, 60_000);

  it('save without a password when none is set, and catch a damaged unlocked file', async () => {
    const plain = utf8(JSON.stringify({ hello: 'नमस्ते ₹1,250', n: [1, 2, 3] }));
    const file = await makeFile(plain, null);
    expect(isLocked(file)).toBe(false);
    expect(isLocked(await makeFile(plain, made.keys))).toBe(true);
    expect(fromUtf8(await openFile(file))).toBe(fromUtf8(plain));
    const bad = file.slice(); bad[bad.length - 3]! ^= 1;
    await expect(openFile(bad)).rejects.toThrow(/damaged/);
    await expect(openFile(await makeFile(plain, made.keys))).rejects.toThrow('locked');
  });

  it('refuse unsafe passphrase settings and short passphrases', async () => {
    const { header, body } = readHeader(await makeFile(utf8('{}'), made.keys));
    for (const rounds of [1, 599_999, 99_000_000, 1.5]) {
      header.locks[0]!.rounds = rounds;
      const h = utf8(JSON.stringify(header));
      const len = new Uint8Array(4);
      new DataView(len.buffer).setUint32(0, h.length);
      expect(() => readHeader(concat(utf8('NSBUDGET1\n'), len, h, body))).toThrow('not safe');
    }
    await expect(makeKeys('  short  ', false)).rejects.toThrow('at least 8');
  });

  it('have recovery codes that catch typing mistakes', async () => {
    const secret = fromB64(toB64(random(20)));
    const code = await makeRecoveryCode(secret);
    expect(await readRecoveryCode(code)).toEqual(secret);
    const plain = code.replace(/-/g, '');
    for (let i = 0; i < plain.length; i++) {
      await expect(readRecoveryCode(plain.slice(0, i) + (plain[i] === '7' ? '8' : '7') + plain.slice(i + 1))).rejects.toThrow(BackupError);
    }
  });
});

describe('backup checks', () => {
  it('refuse anything wrong inside, even if the file opens', async () => {
    const id = await add();
    await add(move({ date: '2026-11-30' }, 'cash', 'fund', 5));
    const e = (await db.entries.get(id))!;
    await apply(newId(), [{ do: 'entry.edit', id, rev: e.rev, fields: food('changed') }]);
    await apply(newId(), [{ do: 'value.add', id: newId(), fields: { account: 'fund', date: '2026-11-01', value: 7 } }]);
    const data = await readAll();
    expect(() => checkData(structuredClone(data))).not.toThrow();
    const acc = (d: BackupData, x: string) => d.accounts.find((a) => a.id === x)!;
    const wrong: [string, (d: BackupData) => unknown][] = [
      ['missing entry', (d) => d.entries.pop()], ['total', (d) => (d.total = '1')], ['count', (d) => (d.counts[0] = 99)], ['extra part', (d) => Object.assign(d, { extra: 1 })],
      ['repeated entry', (d) => (d.entries[1] = d.entries[0]!)], ['unbalanced', (d) => (d.entries[0]!.lines[0]!.value += 1)], ['not whole', (d) => (d.entries[0]!.lines[0]!.amount = 1.5)],
      ['wrong account list', (d) => (d.entries[0]!.accounts = ['cash'])], ['wrong type', (d) => (acc(d, 'food').type = 'income')], ['account in trash', (d) => Object.assign(acc(d, 'cash'), { state: 'trash', trashedAt: '2026-11-30T00:00:00.000Z' })],
      ['half trash', (d) => (acc(d, 'cash').state = 'trash')], ['no sort account', (d) => (d.accounts = d.accounts.filter((a) => a.id !== 'sys-sort'))], ['two system accounts', (d) => (acc(d, 'food').type = 'sort')],
      ['unknown account', (d) => (d.accounts = d.accounts.filter((a) => a.id !== 'food'))], ['bad ID', (d) => (acc(d, 'food').id = '<b>')], ['other currency', (d) => (acc(d, 'cash').currency = 'USD')],
      ['bad settings', (d) => (d.settings.name = '')], ['value on cash', (d) => (d.values[0]!.account = 'cash')], ['repeated value date', (d) => { d.values.push({ ...d.values[0]!, id: 'other' }); d.counts[2] = 2; }],
      ['history type', (d) => (d.history[0]!.item = 'toString' as 'entry')], ['history detail', (d) => Object.assign(d.history.find((h) => h.before)!.before!, { x: 1 })], ['history ID', (d) => (d.history.find((h) => h.before)!.before!.id = 'other')],
      ['repeated history', (d) => (d.history[1]!.seq = d.history[0]!.seq)], ['save', (d) => (d.saves[0]!.hash = 'x')], ['repeated save', (d) => (d.saves[1]!.saveId = d.saves[0]!.saveId)],
      ['lists', (d) => (d.values = {} as [])], ['needs details', (d) => (d.entries.find((x) => x.kind === 'transfer')!.needsDetails = true)],
    ];
    for (const [name, change] of wrong) {
      const d = structuredClone(data);
      change(d);
      expect(() => checkData(d), name).toThrow(BackupError);
    }
    for (const x of [null, 1, 'x', [], {}]) expect(() => checkData(x)).toThrow(BackupError);
    expect(() => checkData({ ...data, version: 1 })).toThrow('early test app');
    expect(() => checkData({ ...data, version: 4 })).toThrow('newer version');
  });

  it('never include the PIN, backup keys or folder', async () => {
    await saveKeys(made.keys);
    await setPin('2580', 5);
    const text = JSON.stringify(await readAll());
    for (const word of ['slots', 'pin', 'salt', 'rounds', 'folder']) expect(text).not.toContain(`"${word}`);
  });
});

/* A stand-in folder that can also fail. */
class Folder {
  name = 'My backups';
  files = new Map<string, Uint8Array>();
  dirs = new Map<string, Folder>();
  fail: '' | 'write' | 'damage' | 'denied' = '';
  /* NSBudget makes its own NSBudget folder inside the chosen one */
  async getDirectoryHandle(name: string) {
    if (!this.dirs.has(name)) { const d = new Folder(); d.name = name; d.fail = this.fail; this.dirs.set(name, d); }
    return this.dirs.get(name)!;
  }
  get own(): Folder { return this.dirs.get('NSBudget')!; }
  async queryPermission() {
    return this.fail === 'denied' ? 'prompt' : 'granted';
  }
  async getFileHandle(name: string) {
    let next: Uint8Array = new Uint8Array();
    return {
      createWritable: async () => ({
        write: async (b: Uint8Array) => {
          if (this.fail === 'write') throw new Error('full');
          next = b.slice();
        },
        close: async () => {
          if (this.fail === 'damage') next[20]! ^= 1;
          this.files.set(name, next);
        },
        abort: async () => undefined,
      }),
      getFile: async () => new Blob([this.files.get(name)! as Bytes]),
    };
  }
}

describe('backup copies and reminders', () => {
  const use = async (f: Folder) => {
    const real = db.device.get.bind(db.device);
    vi.spyOn(db.device, 'get').mockImplementation(((key: string) => (key === 'backup-folder' ? Promise.resolve({ key, value: f }) : real(key as never))) as never);
    await saveKeys(made.keys);
  };

  it('keep a weekly and monthly copy that can be opened', async () => {
    const f = new Folder();
    await use(f);
    await add(food('In the copy'));
    expect(await waitingChanges()).toBeGreaterThan(0);
    await saveToFolder(new Date(2026, 10, 30, 12));
    expect(f.files.size).toBe(0);
    expect([...f.own.files.keys()]).toEqual(['NSBudget-Mon.nsbudget', 'NSBudget-2026-11.nsbudget']);
    const d = await openBackup(f.own.files.get('NSBudget-Mon.nsbudget') as Bytes, { by: 'recovery', value: made.recoveryCode });
    expect(d.entries[0]!.note).toBe('In the copy');
    expect([await waitingChanges(), !!(await getStatus()).lastFolder]).toEqual([0, true]);
    vi.restoreAllMocks();
  });

  it('use a chosen folder that is already called NSBudget as it is', async () => {
    const f = new Folder();
    f.name = 'NSBudget';
    await use(f);
    await add();
    await saveToFolder(new Date(2026, 10, 30, 12));
    expect([f.files.size, f.dirs.size]).toEqual([2, 0]);
    vi.restoreAllMocks();
  });

  it('keep changes marked as waiting if a copy fails', async () => {
    for (const fail of ['write', 'damage', 'denied'] as const) {
      const f = new Folder();
      f.fail = fail;
      await use(f);
      await add();
      await expect(saveToFolder(), fail).rejects.toThrow(BackupError);
      expect([await waitingChanges() > 0, (await getStatus()).lastFolder]).toEqual([true, null]);
      vi.restoreAllMocks();
    }
  });

  it('are made by themselves after changes, and stop when asked', async () => {
    const f = new Folder();
    await use(f);
    const problems: string[] = [];
    const stop = startAutoCopies((t) => problems.push(t), 30, 200);
    await add();
    await add();
    await vi.waitFor(async () => expect(await waitingChanges()).toBe(0), 10000);
    expect(f.own.files.size).toBe(2);
    f.own.files.clear();
    f.own.fail = 'write';
    await add();
    /* up to 10 s: GitHub's machines can be slow (13 Dec 2026); it still waits for the message itself */
    await vi.waitFor(() => expect(problems.at(-1)).toContain('could not be saved'), 10000);
    stop();
    f.own.fail = '';
    await add();
    await new Promise((ok) => setTimeout(ok, 150));
    expect([f.own.files.size, await waitingChanges() > 0]).toEqual([0, true]);
    vi.restoreAllMocks();
  }, 30000);

  it('count a change made during a backup as still waiting', async () => {
    await saveKeys(made.keys);
    await add();
    const b = await makeBackup();
    await add();
    await noteBackup('lastFile', b.seq);
    expect(await waitingChanges()).toBe(1);
    await noteBackup('lastFile', 1);
    expect(await waitingChanges()).toBe(1);
    await noteAllWaiting();
    expect(await waitingChanges()).toBe(await db.history.count());
    const data = await readAll();
    await replaceAll(data);
    await noteRestore();
    expect(await waitingChanges()).toBe(0);
    await add();
    expect(await waitingChanges()).toBe(1);
    await saveKeys(made.keys);
    expect(await waitingChanges()).toBe(await db.history.count());
  });

  it('show reminders only when they are needed', () => {
    const now = Date.parse('2026-11-30T12:00:00Z');
    const at = (days: number): BackupStatus => ({ lastFile: new Date(now - days * 864e5).toISOString(), lastFolder: null, seq: 1 });
    const none: BackupStatus = { lastFile: null, lastFolder: null, seq: 0 };
    expect(reminderFor(true, at(90), 0, now)).toBeNull();
    expect(reminderFor(false, none, 4, now)).toBeNull();
    expect(reminderFor(false, none, 50, now)).toMatchObject({ urgent: true });
    expect(reminderFor(true, none, 5, now)!.text).toContain('5 changes are not backed up');
    expect(reminderFor(true, at(6), 99, now)).toBeNull();
    expect(reminderFor(true, at(7), 1, now)!.text).toContain('7 days ago');
    expect(reminderFor(true, at(0), 100, now)!.text).toContain('today');
    expect(reminderFor(true, at(31), 2, now)).toMatchObject({ urgent: true });
    expect(reminderFor(true, at(-5), 100, now)!.text).toContain('today');
  });
});

describe('PIN', () => {
  it('refuses PINs that are easy to guess', () => {
    for (const p of ['', '123', '12a4', '1234567890123', '1234', '4321', '0000', '111111', '9876543']) expect(pinProblem(p), p).not.toBe('');
    for (const p of ['2580', '1357', '1212', '90210']) expect(pinProblem(p), p).toBe('');
  });

  it('opens with the right PIN only, and waits longer after wrong tries', async () => {
    await expect(setPin('1234', 0)).rejects.toThrow();
    await setPin('2580', 5);
    const row = (await getPin())!;
    expect([JSON.stringify(row).includes('2580'), row.after, row.rounds]).toEqual([false, 5, 600_000]);
    expect(await tryPin('2580')).toEqual({ ok: true, wait: 0 });
    const tries = await Promise.all(['1', '2', '3', '4', '5', '6', '2580'].map((p) => tryPin(p)));
    expect(tries.map((t) => t.ok)).toEqual([false, false, false, false, false, false, false]);
    expect(tries[4]!.wait).toBe(30_000);
    expect((await getDevice<{ wrong: number }>('pin-tries'))!.wrong).toBe(5);
    expect(await waitLeft()).toBeGreaterThan(25_000);
    await setDevice('pin-tries', { wrong: 5, until: Date.now() - 1 });
    expect((await tryPin('wrong')).wait).toBe(60_000);
    await setDevice('pin-tries', { wrong: 6, until: Date.now() + 1e12 });
    expect(await waitLeft()).toBe(900_000);
    await setDevice('pin-tries', { wrong: 6, until: 0 });
    expect((await tryPin('2580')).ok).toBe(true);
    expect(await getDevice('pin-tries')).toBeNull();
    expect([4, 5, 6, 9, 10, 99].map(waitAfter)).toEqual([0, 30_000, 60_000, 480_000, 900_000, 900_000]);
    await setLockAfter(15);
    expect((await getPin())!.after).toBe(15);
    await removePin();
    expect((await tryPin('anything')).ok).toBe(true);
  }, 30_000);
});
