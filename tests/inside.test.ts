import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openBackup } from '../src/backup/data';
import {
  clearInside, copiedSeq, firstCopyAt, listCopies, oldMonths, readCopy, saveInside, sendCardDue, slotNames, sortCopies,
} from '../src/backup/inside';
import { startAutoCopies, waitingChanges } from '../src/backup/service';
import { apply, createBudget, db, newId, type Command } from '../src/core/db';
import { spend } from '../src/core/rules';

const DAY = 864e5;

async function fresh(): Promise<void> {
  await Promise.all(db.tables.map((t) => t.clear()));
  await clearInside();
  const acc = (id: string, type: 'cash' | 'expense'): Command => ({ do: 'account.add', id, fields: { name: id, type, currency: 'INR', from: '', locked: false, hidden: false, note: '' } });
  await createBudget({ name: 'Home', currency: 'INR' }, [acc('cash', 'cash'), acc('food', 'expense')]);
}
async function add(note = ''): Promise<void> {
  const x = await apply(newId(), [{ do: 'entry.add', id: newId(), fields: spend({ date: '2026-12-12', note }, 'cash', [{ account: 'food', amount: 100 }]) }]);
  if (!x.ok) throw new Error(x.text);
}
beforeEach(fresh);

describe('slots for copies inside the app', () => {
  it('are one for the weekday and one for the month, named like the folder copies', () => {
    expect(slotNames(new Date(2026, 11, 12, 10))).toEqual(['NSBudget-Sat.nsbudget', 'NSBudget-2026-12.nsbudget']);
    expect(slotNames(new Date(2027, 0, 4))).toEqual(['NSBudget-Mon.nsbudget', 'NSBudget-2027-01.nsbudget']);
  });
  it('keep only the newest twelve months, never a weekday', () => {
    const months = Array.from({ length: 15 }, (_, i) => `NSBudget-${2026 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}.nsbudget`);
    expect(oldMonths([...months, 'NSBudget-Mon.nsbudget'])).toEqual(['NSBudget-2026-03.nsbudget', 'NSBudget-2026-02.nsbudget', 'NSBudget-2026-01.nsbudget']);
  });
  it('list weekdays first, newest first, then months, newest first', () => {
    const l = sortCopies([
      { name: 'NSBudget-2026-11.nsbudget', at: '2026-11-30T10:00:00Z' }, { name: 'NSBudget-Fri.nsbudget', at: '2026-12-11T10:00:00Z' },
      { name: 'NSBudget-2026-12.nsbudget', at: '2026-12-12T10:00:00Z' }, { name: 'NSBudget-Sat.nsbudget', at: '2026-12-12T10:00:00Z' },
    ]);
    expect(l.map((x) => x.name)).toEqual(['NSBudget-Sat.nsbudget', 'NSBudget-Fri.nsbudget', 'NSBudget-2026-12.nsbudget', 'NSBudget-2026-11.nsbudget']);
  });
});

describe('the weekly Send a copy out card', () => {
  const now = Date.parse('2026-12-20T10:00:00Z');
  it('waits for a first copy, then 7 days', () => {
    expect(sendCardDue({ lastOut: null, firstCopy: null, snoozeUntil: null, now })).toBe(false);
    expect(sendCardDue({ lastOut: null, firstCopy: new Date(now - 6 * DAY).toISOString(), snoozeUntil: null, now })).toBe(false);
    expect(sendCardDue({ lastOut: null, firstCopy: new Date(now - 7 * DAY).toISOString(), snoozeUntil: null, now })).toBe(true);
  });
  it('stays away for 7 days after a copy went out, and while put off', () => {
    const first = new Date(now - 60 * DAY).toISOString();
    expect(sendCardDue({ lastOut: new Date(now - 3 * DAY).toISOString(), firstCopy: first, snoozeUntil: null, now })).toBe(false);
    expect(sendCardDue({ lastOut: new Date(now - 8 * DAY).toISOString(), firstCopy: first, snoozeUntil: null, now })).toBe(true);
    expect(sendCardDue({ lastOut: null, firstCopy: first, snoozeUntil: new Date(now + DAY).toISOString(), now })).toBe(false);
    expect(sendCardDue({ lastOut: null, firstCopy: first, snoozeUntil: new Date(now - 1).toISOString(), now })).toBe(true);
  });
});

describe('copies inside the app', () => {
  it('are saved, checked, and open as normal backups', async () => {
    await add('Inside copy');
    await saveInside(new Date(2026, 11, 12, 10));
    const list = await listCopies();
    expect(list.map((c) => c.name)).toEqual(['NSBudget-Sat.nsbudget', 'NSBudget-2026-12.nsbudget']);
    const bytes = await readCopy('NSBudget-Sat.nsbudget');
    expect(bytes.length).toBe(list[0]!.size);
    expect((await openBackup(bytes)).entries[0]!.note).toBe('Inside copy');
    expect(await copiedSeq()).toBeGreaterThan(0);
    expect(await firstCopyAt()).toBe(new Date(2026, 11, 12, 10).toISOString());
    /* they are not a backup that left the phone, so changes still count as waiting */
    expect(await waitingChanges()).toBeGreaterThan(0);
  });

  it('refuse a copy that was damaged', async () => {
    await add();
    await saveInside(new Date(2026, 11, 12));
    const raw = await new Promise<{ bytes: Uint8Array }>((ok) => {
      const r = indexedDB.open('nsbudget-copies');
      r.onsuccess = () => { const g = r.result.transaction('copies').objectStore('copies').get('NSBudget-Sat.nsbudget'); g.onsuccess = () => { ok(g.result); r.result.close(); }; };
    });
    raw.bytes[30]! ^= 1;
    await new Promise<void>((ok) => {
      const r = indexedDB.open('nsbudget-copies');
      r.onsuccess = () => { const t = r.result.transaction('copies', 'readwrite'); t.objectStore('copies').put(raw); t.oncomplete = () => { r.result.close(); ok(); }; };
    });
    await expect(readCopy('NSBudget-Sat.nsbudget')).rejects.toThrow('did not pass its check');
  });
});

describe('automatic copies on a phone', () => {
  beforeEach(() => vi.stubGlobal('matchMedia', () => ({ matches: false })));
  afterEach(() => vi.unstubAllGlobals());

  it('go inside the app, never to a folder, and a saved folder is forgotten quietly', async () => {
    const asked: string[] = [];
    const folder = { name: 'NSBudget', queryPermission: async () => { asked.push('query'); return 'prompt'; }, requestPermission: async () => { asked.push('request'); return 'granted'; } };
    let saved: unknown = folder;
    const real = db.device.get.bind(db.device);
    vi.spyOn(db.device, 'get').mockImplementation(((key: string) => (key === 'backup-folder' ? Promise.resolve(saved ? { key, value: saved } : undefined) : real(key as never))) as never);
    const realDel = db.device.delete.bind(db.device);
    vi.spyOn(db.device, 'delete').mockImplementation(((key: string) => (key === 'backup-folder' ? (saved = null, Promise.resolve()) : realDel(key as never))) as never);
    const problems: string[] = [];
    const stop = startAutoCopies((t) => problems.push(t), 30, 200);
    await add('Phone');
    await vi.waitFor(async () => expect((await listCopies()).length).toBe(2), 3000);
    stop();
    expect(asked).toEqual([]);
    expect(saved).toBe(null);
    vi.restoreAllMocks();
    expect(problems.filter(Boolean)).toEqual([]);
  });
});
