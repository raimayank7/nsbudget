import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { FILE_PART, readMessage, type FileMeta } from '../shared/protocol';
import { actions } from '../src/companion/actions';
import { apply, createBudget, db, newId, type Command } from '../src/core/db';
import { hooks } from '../src/core/hooks';
import type { AccountFields, AccountType, EntryFields } from '../src/core/model';
import { spend } from '../src/core/rules';
import { applyInParts } from '../src/core/parts';

/* What a Companion gained on 9 Dec 2026 (owner): bill photos and PDFs through the phone, and big imports saved in parts. */

const account = (name: string, type: AccountType): AccountFields => ({ name, type, currency: 'INR', from: '', locked: false, hidden: false, note: '' });
const pay = (amount: number, note = ''): EntryFields => spend({ date: '2026-12-01', note }, 'cash', [{ account: 'food', amount }]);
const b64 = (bytes: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const bytes = (n: number): Uint8Array => Uint8Array.from({ length: n }, (_, i) => (i * 7) % 251);
const meta = (id: string, entry: string, size: number): FileMeta => ({ id, entry, name: 'bill.pdf', type: 'application/pdf', size, made: '2026-12-09T10:00:00.000Z' });

async function put(m: FileMeta, data: Uint8Array): Promise<string> {
  const count = Math.max(1, Math.ceil(data.length / FILE_PART));
  for (let part = 0; part < count; part++) {
    const text = await actions.filePut(m, part, b64(data.subarray(part * FILE_PART, (part + 1) * FILE_PART)), part === count - 1);
    if (text) return text;
  }
  return '';
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  hooks.saveLimit = undefined;
  await createBudget({ name: 'Home', currency: 'INR' }, [{ do: 'account.add', id: 'cash', fields: account('Cash', 'cash') }, { do: 'account.add', id: 'food', fields: account('Food', 'expense') }]);
  await apply(newId(), [{ do: 'entry.add', id: 'e1', fields: pay(500) }]);
});

describe('files through the phone', () => {
  it('takes a file in parts, gives it back the same, lists it and takes it off', async () => {
    const data = bytes(FILE_PART * 2 + 1234);
    expect(await put(meta('f-0001', 'e1', data.length), data)).toBe('');
    const row = (await db.files.get('f-0001'))!;
    expect(row.entry).toBe('e1');
    expect(new Uint8Array(await row.blob.arrayBuffer())).toEqual(data);
    expect((await actions.fileIndex('')).items).toEqual([meta('f-0001', 'e1', data.length)]);
    const back: Uint8Array[] = [];
    for (let part = 0; ; part++) {
      const p = (await actions.filePart('f-0001', part))!;
      back.push(Uint8Array.from(atob(p.data), (c) => c.charCodeAt(0)));
      if (p.last) break;
    }
    expect(back.length).toBe(3);
    expect(new Uint8Array(await new Blob(back as BlobPart[]).arrayBuffer())).toEqual(data);
    expect(await actions.filePart('nope-1', 0)).toBeNull();
    expect(await actions.fileDel(['f-0001'])).toBe('');
    expect(await db.files.count()).toBe(0);
  });

  it('refuses a file that is cut short, too long, out of order or for an entry the phone does not have', async () => {
    const data = bytes(FILE_PART + 10);
    expect(await actions.filePut(meta('f-0002', 'e1', data.length), 0, b64(data.subarray(0, FILE_PART)), true)).toMatch(/one piece/);
    expect(await actions.filePut(meta('f-0002', 'e1', 5), 0, b64(bytes(6)), true)).toMatch(/one piece/);
    expect(await actions.filePut(meta('f-0002', 'e1', data.length), 1, b64(data.subarray(FILE_PART)), true)).toMatch(/one piece/);
    expect(await put(meta('f-0003', 'missing', 10), bytes(10))).toMatch(/Save the entry first/);
    expect(await db.files.count()).toBe(0);
  });

  it('keeps to five files on an entry', async () => {
    for (let i = 0; i < 5; i++) expect(await put(meta('f-100' + i, 'e1', 20), bytes(20))).toBe('');
    expect(await put(meta('f-1009', 'e1', 20), bytes(20))).toMatch(/up to 5/);
    expect(await db.files.count()).toBe(5);
  });

  it('only allows files messages of the right shape', () => {
    const ok = { t: 'fput', req: 1, file: meta('f-0004', 'e1', 3), part: 0, data: 'AAAA', last: true };
    expect(readMessage(JSON.stringify(ok)).t).toBe('fput');
    for (const bad of [
      { ...ok, data: 'not base64!' }, { ...ok, file: { ...ok.file, type: 'text/html' } }, { ...ok, file: { ...ok.file, size: 6 * 1024 * 1024 } },
      { ...ok, file: { ...ok.file, id: '../x' } }, { ...ok, extra: 1 }, { t: 'fdel', req: 1, ids: [] }, { t: 'fget', req: 1, id: 'f-0004', part: -1 },
    ]) expect(() => readMessage(JSON.stringify(bad))).toThrow();
  });
});

describe('a big import on a Companion', () => {
  it('is saved in parts, in order, and every entry arrives', async () => {
    hooks.saveLimit = { changes: 200, letters: 60_000 };
    const commands: Command[] = [{ do: 'account.add', id: 'shop', fields: account('Shop', 'expense') }];
    for (let i = 0; i < 950; i++) commands.push({ do: 'entry.add', id: 'i' + String(i).padStart(4, '0'), fields: spend({ date: '2026-11-01', note: 'line ' + i }, 'cash', [{ account: 'shop', amount: 100 + i }]) });
    const r = await applyInParts(commands);
    expect(r.parts).toBe(5);
    expect(await db.entries.count()).toBe(951);
  });

  it('is saved at once in NSBudget itself', async () => {
    const r = await applyInParts(Array.from({ length: 400 }, (_, i): Command => ({ do: 'entry.add', id: 'j' + String(i).padStart(4, '0'), fields: pay(10 + i) })));
    expect(r.parts).toBe(1);
  });
});
