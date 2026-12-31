import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { checkData, openBackup, toBytes } from '../src/backup/data';
import { makeFile } from '../src/backup/file';
import { apply, createBudget, db, emptyTrash, newId, readAll, replaceAll, type Command } from '../src/core/db';
import { dropOrphans, fileCounts, filesOf, saveFiles, type FileRow } from '../src/core/files';
import { budgetCode, validCode } from '../src/core/budgetid';
import { spend } from '../src/core/rules';

async function fresh(): Promise<void> {
  await Promise.all(db.tables.map((t) => t.clear()));
  const acc = (id: string, type: 'cash' | 'expense'): Command => ({ do: 'account.add', id, fields: { name: id, type, currency: 'INR', from: '', locked: false, hidden: false, note: '' } });
  await createBudget({ name: 'Home', currency: 'INR' }, [acc('cash', 'cash'), acc('food', 'expense')]);
}
async function entry(): Promise<{ id: string; rev: string }> {
  const id = newId();
  const r = await apply(newId(), [{ do: 'entry.add', id, fields: spend({ date: '2026-12-01', note: '' }, 'cash', [{ account: 'food', amount: 250 }]) }]);
  if (!r.ok) throw new Error(r.text);
  return { id, rev: (await db.entries.get(id))!.rev };
}
const file = (name: string, bytes: number[], type = 'image/jpeg'): Omit<FileRow, 'entry'> =>
  ({ id: 'f' + newId(), name, type, size: bytes.length, made: new Date().toISOString(), blob: new Blob([new Uint8Array(bytes)], { type }) });

beforeEach(fresh);

describe('supporting files', () => {
  it('are saved with their entry, counted, and taken off again', async () => {
    const e = await entry();
    const a = file('bill.jpg', [1, 2, 3]);
    await saveFiles(e.id, [a, file('receipt.pdf', [9, 8], 'application/pdf')], []);
    expect((await filesOf(e.id)).map((f) => f.name).sort()).toEqual(['bill.jpg', 'receipt.pdf']);
    expect((await fileCounts()).get(e.id)).toBe(2);
    await saveFiles(e.id, [], [a.id]);
    expect((await filesOf(e.id)).map((f) => f.name)).toEqual(['receipt.pdf']);
  });

  it('refuse more than five on one entry', async () => {
    const e = await entry();
    await expect(saveFiles(e.id, [1, 2, 3, 4, 5, 6].map((n) => file(n + '.jpg', [n])), [])).rejects.toThrow('up to 5');
    expect(await filesOf(e.id)).toEqual([]);
  });

  it('go into a version 3 backup and come back exactly; a budget without files still makes version 2', async () => {
    expect((await readAll()).version).toBe(2);
    const e = await entry();
    await saveFiles(e.id, [file('bill.jpg', Array.from({ length: 70000 }, (_, i) => i % 251))], []);
    const data = await readAll();
    expect(data.version).toBe(3);
    expect(data.files).toHaveLength(1);
    expect(() => checkData(data)).not.toThrow();
    const plain = await openBackup(await makeFile(toBytes(data), null));
    expect(plain).toEqual(data);
    const restored = plain;
    await fresh();
    await replaceAll(restored);
    const [f] = await filesOf(e.id);
    expect(f?.size).toBe(70000);
    expect(new Uint8Array(await f!.blob.arrayBuffer())[1000]).toBe(1000 % 251);
  });

  it('refuse a backup whose file was changed or belongs to no entry', async () => {
    const e = await entry();
    await saveFiles(e.id, [file('bill.jpg', [1, 2, 3, 4])], []);
    const data = await readAll();
    expect(() => checkData({ ...data, files: [{ ...data.files![0]!, size: 5 }] })).toThrow('attached file');
    expect(() => checkData({ ...data, files: [{ ...data.files![0]!, entry: 'nobody' }] })).toThrow('attached file');
    expect(() => checkData({ ...data, files: [{ ...data.files![0]!, type: 'text/html' }] })).toThrow('attached file');
    const { files: _gone, ...plain } = data;
    expect(() => checkData(plain)).toThrow('parts');
  });

  it('stay while the entry is in Trash and go when it is deleted forever', async () => {
    const e = await entry();
    await saveFiles(e.id, [file('bill.jpg', [1])], []);
    await apply(newId(), [{ do: 'entry.trash', id: e.id, rev: e.rev }]);
    expect(await dropOrphans()).toBe(0);
    expect(await filesOf(e.id)).toHaveLength(1);
    await emptyTrash();
    expect(await filesOf(e.id)).toHaveLength(0);
  });
});

describe('NSBudget ID', () => {
  it('is the same for the same budget and different for another', async () => {
    const a = await budgetCode('2026-12-04-abc');
    expect(a).toMatch(/^NSBG-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
    expect(await budgetCode('2026-12-04-abc')).toBe(a);
    expect(await budgetCode('2026-12-04-abd')).not.toBe(a);
    expect(validCode(a)).toBe(true);
    const wrong = a.slice(0, -1) + (a.endsWith('2') ? '3' : '2');
    expect(validCode(wrong)).toBe(false);
    /* every single wrong letter is noticed, not only most */
    for (let i = 5; i < a.length; i++) for (const c of '23456789ABCDEFGHJKLMNPQRSTUVWXYZ') {
      if (a[i] !== '-' && a[i] !== c) expect(validCode(a.slice(0, i) + c + a.slice(i + 1))).toBe(false);
    }
    expect(validCode(a.slice(0, 5) + a[6] + a[5] + a.slice(7))).toBe(a[5] === a[6]);
  });
});
