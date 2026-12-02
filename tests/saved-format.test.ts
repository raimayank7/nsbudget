import 'fake-indexeddb/auto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { openBackup, toBytes } from '../src/backup/data';
import { makeFile, makeKeys } from '../src/backup/file';
import { apply, createBudget, db, newId, readAll, replaceAll, type Command } from '../src/core/db';
import { overview } from '../src/core/read';
import { earn, move, payLoan, refund, spend, unknownIn } from '../src/core/rules';

/* The promise made at launch (2 Dec 2026): every later NSBudget opens the budgets and backups people make with version 1.0.
   tests/fixtures/backup-1.0.nsbudget was made once with version 1.0 and must NEVER be changed or made again. If this test fails
   after a change, the change breaks people's saved budgets: write code that reads the old form, never edit the file.
   To make it the first time only: MAKE_FIXTURE=1 npx vitest run tests/saved-format.test.ts */
const FILE = new URL('./fixtures/backup-1.0.nsbudget', import.meta.url);
const SEEN = new URL('./fixtures/backup-1.0.expected.json', import.meta.url);
const PASS = 'made-up passphrase for the 1.0 test';
const R = 100;

async function makeOldBudget(): Promise<void> {
  await Promise.all(db.tables.map((t) => t.clear()));
  const acc = (id: string, name: string, type: string): Command => ({ do: 'account.add', id, fields: { name, type, currency: 'INR', from: '', locked: false, hidden: false, note: '' } } as Command);
  await createBudget({ name: 'Made-up home', currency: 'INR', monthStart: 5, weekStart: 0 }, [
    acc('cash', 'Cash', 'cash'), acc('bank', 'HDFC Bank savings', 'bank'), acc('card', 'ICICI credit card', 'card'), acc('fd', 'Fixed deposit', 'savings'),
    acc('loan', 'Home loan', 'loan'), acc('food', 'Eating out', 'expense'), acc('rent', 'Rent', 'expense'), acc('int', 'Interest on loans', 'expense'), acc('sal', 'Salary', 'income'),
  ]);
  const add = async (cmds: Command[]): Promise<void> => {
    const r = await apply(newId(), cmds);
    if (!r.ok) throw new Error(r.text);
  };
  const e = (fields: ReturnType<typeof spend>): Command => ({ do: 'entry.add', id: newId(), fields });
  await add([
    e(earn({ date: '2026-11-01', payee: 'ABC Company' }, 'bank', 'sal', 60_000 * R)),
    e(spend({ date: '2026-11-02', payee: 'Swiggy', note: 'Dinner', tags: ['Family'] }, 'card', [{ account: 'food', amount: 450 * R }])),
    e(refund({ date: '2026-11-03', payee: 'Swiggy' }, 'card', [{ account: 'food', amount: 50 * R }])),
    e(move({ date: '2026-11-04' }, 'bank', 'fd', 10_000 * R)),
    e(move({ date: '2026-11-05' }, 'bank', 'cash', 2_000 * R)),
    e(spend({ date: '2026-11-05', payee: 'House owner' }, 'bank', [{ account: 'rent', amount: 15_000 * R }])),
    e(payLoan({ date: '2026-11-10' }, 'bank', 'loan', 12_000 * R, { principal: 9_000 * R, costs: [{ account: 'int', amount: 3_000 * R }] })),
    e(unknownIn({ date: '2026-11-12' }, 'cash', 500 * R)),
    { do: 'extra.add', id: newId(), fields: { kind: 'payee', data: { name: 'Swiggy', from: '', account: 'food' } } },
    { do: 'extra.add', id: newId(), fields: { kind: 'plan', data: { account: 'food', from: '2026-11', amount: 5_000 * R, carry: 'no', warn: 80 } } },
    { do: 'extra.add', id: newId(), fields: { kind: 'goal', data: { name: 'Trip', target: 50_000 * R, by: '', from: '', note: '', links: [{ account: 'fd', how: 'percent', n: 5000 }] } } },
    { do: 'extra.add', id: newId(), fields: { kind: 'repeat', data: { name: 'Rent', entry: spend({ date: '2026-12-05' }, 'bank', [{ account: 'rent', amount: 15_000 * R }]), every: 'month', step: 1, start: '2026-12-05', end: '', vary: false } } },
  ] as Command[]);
}

/* What people see: balances, totals and how many of each thing there is. */
async function seen(): Promise<unknown> {
  const v = (await overview())!;
  const all = await readAll();
  return {
    name: v.settings.name, monthStart: v.settings.monthStart ?? null,
    balances: Object.fromEntries(v.accounts.filter((a) => a.state === 'live').map((a) => [a.name, v.balances.get(a.id) ?? 0]).sort()),
    counts: { accounts: all.accounts.length, entries: all.entries.length, extras: all.extras.length, values: all.values.length },
    payees: all.entries.map((x) => x.payee).sort(),
  };
}

describe('budgets and backups made with version 1.0', () => {
  it('still open, with the same balances and records', async () => {
    if (process.env.MAKE_FIXTURE === '1' && !existsSync(FILE)) {
      await makeOldBudget();
      const keys = await makeKeys(PASS, false, 600_000);
      writeFileSync(FILE, await makeFile(toBytes(await readAll()), keys.keys));
      writeFileSync(SEEN, JSON.stringify(await seen(), null, 2) + '\n');
    }
    expect(existsSync(FILE), 'the 1.0 backup must be in tests/fixtures').toBe(true);
    const data = await openBackup(new Uint8Array(readFileSync(FILE)), { by: 'passphrase', value: PASS });
    await Promise.all(db.tables.map((t) => t.clear()));
    await replaceAll(data);
    expect(await seen()).toEqual(JSON.parse(readFileSync(SEEN, 'utf8')));
  });
});
