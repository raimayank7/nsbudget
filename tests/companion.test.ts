import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { TABLES, type Thing } from '../shared/protocol';
import { actions, isCompanionCommand } from '../src/companion/actions';
import { apply, BUDGET_TABLES, createBudget, db, emptyTrash, newId, onSave, prepare, revAt, saveAll, setGuard, undo, type Changed, type Command } from '../src/core/db';
import type { AccountFields, AccountType, EntryFields } from '../src/core/model';
import { overview } from '../src/core/read';
import { spend } from '../src/core/rules';

/* What a connected Companion can ask for, and what it can never do. */

const account = (name: string, type: AccountType): AccountFields => ({ name, type, currency: 'INR', from: '', locked: false, hidden: false, note: '' });
const pay = (amount: number, note = ''): EntryFields => spend({ date: '2026-12-01', note }, 'cash', [{ account: 'food', amount }]);
const ask = (commands: unknown[], saveId = newId()) => actions.save({ saveId, commands: commands as Thing[] });

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await createBudget({ name: 'Home', currency: 'INR' }, [{ do: 'account.add', id: 'cash', fields: account('Cash', 'cash') }, { do: 'account.add', id: 'food', fields: account('Food', 'expense') }]);
});

describe('a Companion', () => {
  it('can add, change, move to Trash, restore and undo', async () => {
    const saveId = newId();
    const a = await ask([{ do: 'entry.add', id: 'e1', fields: pay(500) }], saveId);
    expect(a.ok && a.items).toEqual([['entries', 'e1', await db.entries.get('e1')]]);
    let e = (await db.entries.get('e1'))!;
    expect((await ask([{ do: 'entry.edit', id: 'e1', rev: e.rev, fields: pay(700) }])).ok).toBe(true);
    e = (await db.entries.get('e1'))!;
    const trash = newId();
    expect((await ask([{ do: 'entry.trash', id: 'e1', rev: e.rev }], trash)).ok).toBe(true);
    expect((await overview())!.spending).toBe(0);
    const back = await actions.save({ saveId: newId(), undo: trash });
    expect(back.ok && back.items![0]![2]!.state).toBe('live');
    expect((await overview())!.spending).toBe(700);
  });

  it('never sends anything unexpected; deleting forever and settings pass the budget rules (owner 9 Dec 2026)', async () => {
    await apply(newId(), [{ do: 'entry.add', id: 'e1', fields: pay(500) }]);
    const e = (await db.entries.get('e1'))!;
    await apply(newId(), [{ do: 'entry.trash', id: 'e1', rev: e.rev }]);
    const before = JSON.stringify(await Promise.all(BUDGET_TABLES.map((t) => t.toArray())));
    for (const c of [
      { do: 'history.add', id: 'x', fields: {} }, { do: 'settings.edit', id: 'other', rev: 'a', fields: { name: 'X', currency: 'INR' } }, { do: 'settings.edit', id: 'settings', fields: { name: 'X', currency: 'INR' } },
      { do: 'entry.purge', id: 'e1' }, { do: 'entry.purge', id: 'e1', rev: 'a', fields: {} },
      { do: 'entry.add', id: 'x' }, { do: 'entry.add', id: 'x', fields: pay(1), rev: 'a' }, { do: 'entry.trash', id: 'e1' }, { do: ['entry.add'], id: 'x', fields: pay(1) }, { do: 'entry.add\n', id: 'x', fields: pay(1) }, {},
    ]) {
      expect(isCompanionCommand(c as Thing)).toBe(false);
      expect(await ask([c])).toMatchObject({ ok: false, why: 'rule' });
    }
    /* Allowed kinds still go through the budget's own rules. */
    for (const c of [{ do: 'entry.add', id: 'x', fields: null }, { do: 'account.trash', id: 'sys-sort', rev: 'x' }, { do: 'account.edit', id: 'cash', rev: '0'.repeat(16), fields: account('Hacked', 'cash') }, { do: 'entry.add', id: 'x', fields: { ...pay(1), lines: [] } },
      { do: 'entry.purge', id: 'e1', rev: '0'.repeat(16) }, { do: 'settings.edit', id: 'settings', rev: '0'.repeat(16), fields: { name: 'X', currency: 'INR' } }]) {
      expect((await ask([c])).ok).toBe(false);
    }
    expect(JSON.stringify(await Promise.all(BUDGET_TABLES.map((t) => t.toArray())))).toBe(before);
    /* With the right version they are made, like on the phone. */
    const trashed = (await db.entries.get('e1'))!;
    expect(await ask([{ do: 'entry.purge', id: 'e1', rev: trashed.rev }])).toMatchObject({ ok: true });
    expect(await db.entries.get('e1')).toBeUndefined();
    const s = (await db.settings.get('settings'))!;
    expect(await ask([{ do: 'settings.edit', id: 'settings', rev: s.rev, fields: { name: 'From the PC', currency: s.currency, monthStart: 25 } }])).toMatchObject({ ok: true });
    expect((await db.settings.get('settings'))!).toMatchObject({ name: 'From the PC', monthStart: 25 });
  });

  it('can undo a settings change, but never the setup of the budget', async () => {
    const s = (await db.settings.get('settings'))!;
    const id = newId();
    await apply(id, [{ do: 'settings.edit', id: 'settings', rev: s.rev, fields: { name: 'New', currency: 'INR' } }]);
    expect(await actions.save({ saveId: newId(), undo: 'setup' })).toMatchObject({ ok: false });
    expect((await db.settings.get('settings'))!.name).toBe('New');
    expect(await actions.save({ saveId: newId(), undo: id })).toMatchObject({ ok: true });
    expect((await db.settings.get('settings'))!.name).toBe(s.name);
  });

  it('gets every item once, in small pages, and nothing private', async () => {
    await apply(newId(), Array.from({ length: 1200 }, (_, i): Command => ({ do: 'entry.add', id: 'e' + String(i).padStart(4, '0'), fields: pay(100 + i, 'x'.repeat(i % 300)) })));
    const got = new Map<string, Thing>();
    let pages = 0;
    for (const t of TABLES) {
      for (let after: string | null = ''; after !== null;) {
        const p: { items: Thing[]; next: string | null } = await actions.page(t, after, 20_000);
        expect(p.items.length === 1 || JSON.stringify(p.items).length < 22_000).toBe(true);
        for (const x of p.items) {
          expect(got.has(t + x.id)).toBe(false);
          got.set(t + x.id, x);
        }
        pages++;
        after = p.next;
      }
    }
    expect(pages).toBeGreaterThan(20);
    expect(got.size).toBe((await actions.info())!.total);
    expect([...got.keys()].filter((k) => k.startsWith('entries')).length).toBe(1200);
  });

  it('is told what changed, also after a permanent delete and a new budget', async () => {
    const seen: Changed[] = [];
    const stop = onSave((c) => seen.push(c));
    const id = newId();
    await apply(id, [{ do: 'entry.add', id: 'e1', fields: pay(5) }]);
    await apply(id, [{ do: 'entry.add', id: 'e1', fields: pay(5) }]);
    await apply(newId(), [{ do: 'entry.trash', id: 'e1', rev: (await db.entries.get('e1'))!.rev }]);
    await emptyTrash();
    await new Promise((ok) => setTimeout(ok, 5));
    stop();
    expect(seen.map((c) => (c === 'all' ? c : c.items))).toEqual([[['entry', 'e1']], [['entry', 'e1']], [['entry', 'e1']]]);
    expect(await actions.read([['entry', 'e1']])).toEqual([['entries', 'e1', null]]);
    expect(await actions.read(Array.from({ length: 501 }, (_, i) => ['entry', 'x' + i]))).toBeNull();
  });
});

describe('saves', () => {
  it('can be sent again safely, including an undo', async () => {
    const id = newId();
    const one: Command[] = [{ do: 'entry.add', id: 'e1', fields: pay(500) }];
    expect(await apply(id, one)).toMatchObject({ ok: true, again: false });
    expect(await apply(id, one)).toMatchObject({ ok: true, again: true });
    const u = newId();
    expect(await undo(id, u)).toMatchObject({ ok: true, again: false });
    expect(await undo(id, u)).toMatchObject({ ok: true, again: true });
    expect(await undo('other', u)).toMatchObject({ ok: false, why: 'reused' });
    expect((await db.entries.get('e1'))!.state).toBe('trash');
    expect(await db.history.count()).toBe(4);
  });

  it('get the same version IDs on both devices, so later changes still fit', async () => {
    const add = { saveId: newId(), commands: [{ do: 'entry.add', id: 'e1', fields: pay(500) }, { do: 'entry.add', id: 'e2', fields: pay(1) }, { do: 'account.add', id: 'bank', fields: account('Bank', 'bank') }, { do: 'entry.add', id: 'e3', fields: pay(2) }, { do: 'entry.add', id: 'e4', fields: pay(3) }] as Command[] };
    const first = await saveAll(add);
    const revs = await Promise.all(['e1', 'e2', 'e3', 'e4'].map(async (id) => (await db.entries.get(id))!.rev));
    expect(new Set(revs).size).toBe(4);
    await Promise.all([db.entries.clear(), db.accounts.delete('bank'), db.saves.clear(), db.totals.clear(), db.history.clear()]);
    expect(await saveAll(add)).toEqual(first);
    expect(await Promise.all(['e1', 'e2', 'e3', 'e4'].map(async (id) => (await db.entries.get(id))!.rev))).toEqual(revs);
    const p = await prepare(add);
    expect([revAt(p.seed, 0), revAt(p.seed, 1)]).toEqual(revs.slice(0, 2));
    expect(revAt(2n ** 64n - 1n, 1)).toBe('0'.repeat(16));
    expect((await prepare({ ...add, saveId: newId() })).seed).not.toBe(p.seed);
  });

  it('can be stopped before anything changes', async () => {
    setGuard(() => 'View only.');
    expect(await apply(newId(), [{ do: 'entry.add', id: 'e1', fields: pay(500) }])).toEqual({ ok: false, why: 'rule', text: 'View only.' });
    setGuard(() => '');
    expect(await db.entries.count()).toBe(0);
  });
});
