import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { concat, fromB64, random, toB64, toHex, utf8, type Bytes } from '../shared/bytes';
import { BadCode, decodeCode, encodeCode, ip6Bytes, usable, type Code } from '../shared/code';
import { BadMessage, isEntry, isSave, newId, readMessage, realDate, type SaveRequest } from '../shared/protocol';
import { checkCode } from '../shared/session';
import { BackupError, checkData, makeBackup, makeKeys, makeRecoveryCode, openBackup, readHeader, readRecoveryCode } from '../src/backup';
import { addMadeUp, applySave, balances, countEntries, db, newRev, openBudget, readAll, readPage, replaceAll, undoRestore } from '../src/db';

const fp = 'ab'.repeat(32);
const offer: Code = {
  kind: 'offer', ufrag: 'aB3+', pwd: 'abcdefghijklmnopqrstuv12', fingerprint: fp,
  candidates: [{ address: '192.168.1.20', port: 50123 }, { address: '0f3b1c2d-1111-4222-8333-abcdefabcdef.local', port: 9 }, { address: '2001:db8::1', port: 65535 }],
};

describe('codes', () => {
  it('come back the same', () => {
    const r = decodeCode(encodeCode(offer));
    expect(r).toEqual({ ...offer, candidates: [offer.candidates[0], offer.candidates[1], { address: '2001:0db8:0000:0000:0000:0000:0000:0001', port: 65535 }] });
    const t: Code = { kind: 'trusted', ufrag: 'abcd', pwd: 'x'.repeat(24), pairId: '0123456789abcdef', candidates: [offer.candidates[0]!] };
    expect(decodeCode(' ' + encodeCode(t).replace(/(.{20})/g, '$1\n'))).toEqual(t);
  });
  it('find every single changed letter', () => {
    const c = encodeCode(offer);
    for (let i = 0; i < c.length; i++) {
      const x = c[i] === 'A' ? 'B' : 'A';
      const changed = c.slice(0, i) + x + c.slice(i + 1);
      let same = false;
      try {
        same = JSON.stringify(decodeCode(changed)) === JSON.stringify(decodeCode(c));
      } catch (e) {
        expect(e).toBeInstanceOf(BadCode);
        continue;
      }
      expect(same).toBe(true); /* only spare bits in the last letter may change nothing */
      expect(i).toBe(c.length - 1);
    }
  });
  it('refuse cut, long and unsafe codes', () => {
    const c = encodeCode(offer);
    for (let n = 0; n < c.length - 1; n++) expect(() => decodeCode(c.slice(0, n))).toThrow(BadCode);
    expect(() => decodeCode('NSB1.' + 'A'.repeat(2000))).toThrow(BadCode);
    expect(() => encodeCode({ ...offer, ufrag: 'a\r\na=x:1' } as Code)).toThrow();
    expect(() => encodeCode({ ...offer, pwd: 'has space has space has' } as Code)).toThrow();
  });
  it('keep only addresses we can use', () => {
    expect(usable([{ address: 'fe80::1%eth0', port: 5 }, { address: '1.2.3.4', port: 0 }, { address: '1.2.3.400', port: 5 }, { address: 'evil.example', port: 5 }, { address: '10.0.0.1', port: 5 }, { address: '10.0.0.1', port: 5 }])).toEqual([{ address: '10.0.0.1', port: 5 }]);
    expect(ip6Bytes('1:2:3')).toBeNull();
    expect(ip6Bytes('1::2::3')).toBeNull();
    expect(toHex(ip6Bytes('::')!)).toBe('0'.repeat(32));
  });
});

describe('check code', () => {
  it('changes if any part changes', async () => {
    const a = random(32), b = random(32);
    const base = await checkCode(a, b, fp, 'cd'.repeat(32));
    expect(base).toMatch(/^\d{3} \d{3}$/);
    expect(await checkCode(a, b, fp, 'cd'.repeat(32))).toBe(base);
    const others = await Promise.all([checkCode(b, a, fp, 'cd'.repeat(32)), checkCode(a, random(32), fp, 'cd'.repeat(32)), checkCode(a, b, 'cd'.repeat(32), fp)]);
    expect(others.filter((x) => x === base).length).toBeLessThan(2);
  });
});

describe('messages', () => {
  const entry = { id: newId(), rev: newRev(), date: '2026-11-30', from: 'cash', to: 'groceries', paise: 100, note: 'ok', deleted: false };
  it('accept only the exact allowed details', () => {
    expect(readMessage(JSON.stringify({ t: 'changed', entry }))).toEqual({ t: 'changed', entry });
    for (const bad of [null, 1, 'x', '{}', '[]', '{"t":"restore"}', '{"t":"__proto__"}', '{"t":"constructor"}', '{"t":"ping","n":-1}', '{"t":"ping","n":1,"x":1}', '{"t":"ping","n":"1"}', 'x'.repeat(200_000),
      JSON.stringify({ t: 'changed', entry: { ...entry, paise: 1.5 } }), JSON.stringify({ t: 'changed', entry: { ...entry, to: 'cash' } }), JSON.stringify({ t: 'changed', entry: { ...entry, date: '2026-02-30' } })]) {
      expect(() => readMessage(bad)).toThrow(BadMessage);
    }
  });
  it('check dates, amounts and saves', () => {
    expect([realDate('2028-02-29'), realDate('2027-02-29'), realDate('1899-12-31'), realDate('2026-1-1')]).toEqual([true, false, false, false]);
    expect(isEntry({ ...entry, paise: 0 })).toBe(false);
    expect(isEntry({ ...entry, note: 'x'.repeat(501) })).toBe(false);
    expect(isSave({ op: 'wipe', saveId: 'a', id: 'b' })).toBe(false);
    expect(isSave({ op: 'toString' })).toBe(false);
  });
});

const fields = (paise: number, note = '') => ({ date: '2026-11-30', from: 'cash', to: 'groceries', paise, note });

describe('database', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await openBudget();
  });
  it('makes one budget, even if opened twice together', async () => {
    const [a, b] = await Promise.all([openBudget(), openBudget()]);
    expect(a.budgetId).toBe(b.budgetId);
    expect(await db.accounts.count()).toBe(8);
  });
  it('adds a repeated save only once', async () => {
    const s: SaveRequest = { op: 'add', saveId: newId(), id: newId(), fields: fields(500) };
    const all = await Promise.all(Array.from({ length: 10 }, () => applySave(s)));
    expect(all.every((r) => r.ok)).toBe(true);
    expect(all.filter((r) => r.ok && !r.again).length).toBe(1);
    expect(await countEntries()).toBe(1);
    expect(await applySave({ ...s, fields: fields(501) })).toEqual({ ok: false, why: 'save-id-reused' });
    expect((await balances()).get('groceries')).toBe(500);
  });
  it('catches out-of-date changes and keeps both safe', async () => {
    const id = newId();
    const first = await applySave({ op: 'add', saveId: newId(), id, fields: fields(100) });
    if (!first.ok) throw new Error();
    const [a, b] = await Promise.all([
      applySave({ op: 'edit', saveId: newId(), id, baseRev: first.entry.rev, fields: fields(200) }),
      applySave({ op: 'edit', saveId: newId(), id, baseRev: first.entry.rev, fields: fields(300) }),
    ]);
    expect([a.ok, b.ok].sort()).toEqual([false, true]);
    const lost = a.ok ? b : a;
    expect(!lost.ok && lost.why).toBe('conflict');
    const now = (await db.entries.get(id))!;
    expect((await applySave({ op: 'delete', saveId: newId(), id, baseRev: first.entry.rev })).ok).toBe(false);
    expect((await applySave({ op: 'delete', saveId: newId(), id, baseRev: now.rev })).ok).toBe(true);
    expect((await balances()).get('groceries') ?? 0).toBe(0);
    expect((await applySave({ op: 'edit', saveId: newId(), id, baseRev: newRev(), fields: fields(1) })).ok).toBe(false);
  });
  it('gives a repeated save its own version, not the newer one', async () => {
    const s: SaveRequest = { op: 'add', saveId: newId(), id: newId(), fields: fields(100) };
    const first = await applySave(s);
    if (!first.ok) throw new Error();
    const phone = await applySave({ op: 'edit', saveId: newId(), id: s.id, baseRev: first.rev, fields: fields(900) });
    if (!phone.ok) throw new Error();
    const again = await applySave(s);
    expect(again).toEqual({ ok: true, entry: phone.entry, rev: first.rev, again: true });
    /* A later change made on top of the first version must not replace the phone's change. */
    const late = await applySave({ op: 'edit', saveId: newId(), id: s.id, baseRev: first.rev, fields: fields(5) });
    expect(late).toEqual({ ok: false, why: 'conflict', current: phone.entry });
  });
  it('refuses unknown accounts and saves nothing', async () => {
    const r = await applySave({ op: 'add', saveId: newId(), id: newId(), fields: { ...fields(1), to: 'nobody' } });
    expect(r).toEqual({ ok: false, why: 'bad-account' });
    expect([await countEntries(), await db.saves.count()]).toEqual([0, 0]);
  });
  it('reads every entry once, page by page', async () => {
    await addMadeUp(1234, 7);
    const seen = new Set<string>();
    let after = '';
    for (let n = 0; n < 100; n++) {
      const p = await readPage(after, 40_000);
      expect(JSON.stringify(p).length).toBeLessThan(60_000);
      p.entries.forEach((e) => seen.add(e.id));
      if (!p.next) break;
      after = p.next;
    }
    expect(seen.size).toBe(1234);
  });
  it('keeps the old budget if a restore fails part-way, and can undo one', async () => {
    await addMadeUp(50, 1);
    const before = await readAll();
    const broken = structuredClone(before);
    broken.entries.push(broken.entries[0]!);
    await expect(replaceAll(broken, 'test')).rejects.toThrow();
    expect(await readAll()).toEqual(before);
    expect(await db.safety.count()).toBe(0);
    const other = structuredClone(before);
    other.entries = [];
    other.saves = [];
    other.count = 0;
    other.totalPaise = '0';
    await replaceAll(other, 'test');
    expect(await countEntries()).toBe(0);
    expect(await undoRestore()).toBe(true);
    expect(await readAll()).toEqual(before);
  });
});

describe('backups', () => {
  const PASS = 'correct horse रुपया battery';
  it('open with the passphrase, recovery code or key file, and nothing else', async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await openBudget();
    await addMadeUp(300, 3);
    const data = await readAll();
    const made = await makeKeys(PASS, true, 600_000);
    const file = await makeBackup(data, made.keys);
    expect(new TextDecoder().decode(file)).not.toContain('Made-up');
    expect(await openBackup(file, { by: 'passphrase', value: '  ' + PASS.normalize('NFD') + ' ' })).toEqual(data);
    expect(await openBackup(file, { by: 'recovery', value: made.recoveryCode.toLowerCase().replace(/-/g, ' ') })).toEqual(data);
    expect(await openBackup(file, { by: 'keyfile', value: made.keyFile! })).toEqual(data);
    await expect(openBackup(file, { by: 'passphrase', value: PASS + 'x' })).rejects.toThrow('does not open');
    await expect(openBackup(file, { by: 'recovery', value: await makeRecoveryCode(random(20)) })).rejects.toThrow('does not open');
    const other = await makeKeys(PASS, true, 600_000);
    await expect(openBackup(file, { by: 'keyfile', value: other.keyFile! })).rejects.toThrow('does not open');
    const none = await makeBackup(data, { ...made.keys, slots: made.keys.slots.slice(0, 2) });
    await expect(openBackup(none, { by: 'keyfile', value: made.keyFile! })).rejects.toThrow('without a key file');
    const again = await makeBackup(data, made.keys);
    expect(toB64(again.slice(-64))).not.toBe(toB64(file.slice(-64)));
  }, 60_000);

  it('fail if any part of the file is changed or missing', async () => {
    const data = await readAll();
    const made = await makeKeys(PASS, true, 600_000);
    const file = await makeBackup(data, made.keys);
    const open = (f: Bytes) => openBackup(f, { by: 'keyfile', value: made.keyFile! });
    const { start } = readHeader(file);
    const spots = [...Array(start.length).keys(), start.length, start.length + 50, file.length - 17, file.length - 1];
    for (const i of spots) {
      const f = file.slice();
      f[i]! ^= 1;
      await expect(open(f), 'byte ' + i).rejects.toThrow(BackupError);
    }
    for (const n of [0, 5, 14, 60, start.length, file.length - 1]) await expect(open(file.slice(0, n))).rejects.toThrow(BackupError);
    await expect(open(concat(file, new Uint8Array(1)))).rejects.toThrow(BackupError);
  }, 60_000);

  it('refuse unsafe passphrase settings', async () => {
    const made = await makeKeys(PASS, false, 600_000);
    const file = await makeBackup(await readAll(), made.keys);
    const { header, body } = readHeader(file);
    for (const rounds of [1, 599_999, 99_000_000, 1.5]) {
      header.locks[0]!.rounds = rounds;
      const h = utf8(JSON.stringify(header));
      const len = new Uint8Array(4);
      new DataView(len.buffer).setUint32(0, h.length);
      expect(() => readHeader(concat(utf8('NSBUDGET1\n'), len, h, body))).toThrow('not safe');
    }
  }, 60_000);

  it('check everything inside before a restore', async () => {
    const data = await readAll();
    const tries: ((d: typeof data) => void)[] = [
      (d) => d.entries.pop(), (d) => (d.totalPaise = '1'), (d) => (d.entries[1] = d.entries[0]!), (d) => (d.entries[0]!.paise = -5),
      (d) => (d.entries[0]!.to = 'nobody'), (d) => d.accounts.push(d.accounts[0]!), (d) => (d.budgetId = '<b>'),
      (d) => d.saves.push({ saveId: 'x', hash: 'y', entryId: 'z', rev: 'r' }),
    ];
    for (const t of tries) {
      const d = structuredClone(data);
      t(d);
      expect(() => checkData(d)).toThrow(BackupError);
    }
    expect(() => checkData(null)).toThrow(BackupError);
    expect(() => checkData(data)).not.toThrow();
  });

  it('have recovery codes that catch typing mistakes', async () => {
    const secret = fromB64(toB64(random(20)));
    const code = await makeRecoveryCode(secret);
    expect(code).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){8}[0-9A-HJKMNP-TV-Z]{4}$/);
    expect(await readRecoveryCode(code)).toEqual(secret);
    const plain = code.replace(/-/g, '');
    for (let i = 0; i < plain.length; i++) {
      const x = plain[i] === '7' ? '8' : '7';
      await expect(readRecoveryCode(plain.slice(0, i) + x + plain.slice(i + 1))).rejects.toThrow(BackupError);
    }
  });
  it('need a long enough passphrase', async () => {
    await expect(makeKeys('  short one ', false)).rejects.toThrow('at least 12');
  });
});
