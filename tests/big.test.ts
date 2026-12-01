import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { checkData, toBytes, type BackupData } from '../src/backup/data';
import { makeFile, makeKeys } from '../src/backup/file';
import { newId, newRev, type HistoryRow, type SaveRow } from '../src/core/db';
import { addMonths, keyOf, usesOf, type Extra, type ExtraFields } from '../src/core/extras';
import { OPENING, SORT, type Account, type AccountType, type Entry } from '../src/core/model';
import { spend, earn, move } from '../src/core/rules';

/* Makes a backup with 50,000 made-up entries for the browser tests. It runs only when NSB_BIG gives a file name. */
it.runIf(process.env.NSB_BIG)('makes a big made-up backup', async () => {
  const at = new Date().toISOString();
  const acc = (id: string, type: AccountType, name: string): Account => ({ id, name, type, currency: 'INR', from: '', locked: false, hidden: false, note: '', rev: newRev(), state: 'live', trashedAt: null });
  const accounts = [acc(OPENING, 'opening', 'Opening balances'), acc(SORT, 'sort', 'To sort'), acc('bank', 'bank', 'Test bank'), acc('cash', 'cash', 'Cash'), acc('salary', 'income', 'Salary')];
  for (let i = 0; i < 12; i++) accounts.push(acc('cat' + i, 'expense', 'Category ' + i));
  const entries: Entry[] = [];
  const history: HistoryRow[] = [];
  const saves: SaveRow[] = [];
  for (let i = 0; i < 50_000; i++) {
    const date = new Date(Date.UTC(2016, 0, 1) + Math.floor((i / 50_000) * 3970) * 864e5).toISOString().slice(0, 10);
    const w = { date, payee: 'Shop ' + (i % 400), note: 'Made-up entry ' + i };
    const f = i % 50 === 0 ? earn(w, 'bank', 'salary', 5_000_000) : i % 10 === 0 ? move(w, 'bank', 'cash', 200_000) : spend(w, i % 3 ? 'bank' : 'cash', [{ account: 'cat' + (i % 12), amount: 5000 + (i % 977) * 100 }]);
    const e: Entry = { ...f, id: newId(), rev: newRev(), state: 'live', trashedAt: null, accounts: f.lines.map((l) => l.account).sort() };
    const saveId = newId();
    entries.push(e);
    history.push({ seq: i + 1, batch: saveId, at, item: 'entry', id: e.id, what: 'add', before: null, after: e.rev, undoOf: null, undone: false });
    saves.push({ saveId, hash: '0'.repeat(64), revs: [[e.id, e.rev]] });
  }
  /* Years of budgets and bills, so those screens are tested too. */
  const extras: Extra[] = [];
  const put = (x: ExtraFields): string => {
    const id = newId();
    extras.push({ ...x, id, rev: newRev(), state: 'live', trashedAt: null, key: keyOf(x), accounts: usesOf(x) } as Extra);
    return id;
  };
  put({ kind: 'plan', data: { account: 'all', from: '2016-01', amount: 900_000_00, carry: 'both', warn: 80 } });
  for (let i = 0; i < 12; i++) put({ kind: 'plan', data: { account: 'cat' + i, from: '2016-01', amount: 80_000_00, carry: i % 2 ? 'left' : 'both', warn: 80 } });
  for (let i = 0; i < 10; i++) {
    const id = put({ kind: 'repeat', data: { name: 'Bill ' + i, entry: spend({ date: '2017-01-0' + (i % 9 + 1) }, 'bank', [{ account: 'cat' + i, amount: 100_00 }]), every: 'month', step: 1, start: '2017-01-0' + (i % 9 + 1), end: '', vary: false } });
    for (let m = 0; m < 118; m++) put({ kind: 'due', data: { repeat: id, date: addMonths('2017-01-0' + (i % 9 + 1), m), what: m % 5 ? 'settled' : 'skipped' } });
  }
  put({ kind: 'goal', data: { name: 'Big goal', target: 9_000_000_00, by: '', from: 'J11', note: '', links: [{ account: 'bank', how: 'percent', n: 5000 }] } });
  const total = entries.reduce((n, e) => n + e.lines.reduce((m, l) => m + BigInt(Math.abs(l.value)), 0n), 0n).toString();
  const data: BackupData = {
    format: 'nsbudget-data', version: 2, settings: { id: 'settings', name: 'Big test budget', currency: 'INR', rev: newRev(), budgetId: newId(), made: at },
    accounts, entries, values: [], extras, history, saves, counts: [accounts.length, entries.length, 0, extras.length, history.length, saves.length], total,
  };
  checkData(data);
  const { keys } = await makeKeys('four random words रुपया here', false);
  const file = await makeFile(toBytes(data), keys);
  writeFileSync(process.env.NSB_BIG!, file);
  expect(file.length).toBeGreaterThan(1000);
}, 120_000);
