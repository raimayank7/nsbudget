/* Trash and the history of changes. */
import { useState } from 'react';
import { apply, emptyTrash, newId, undo, type Command, type HistoryRow, type Thing } from '../core/db';
import type { Account, Entry, Settings, Value } from '../core/model';
import { showDate, showMoney } from '../core/money';
import { listHistory, listTrash, type Change, type Overview } from '../core/read';
import { describe, KIND_NAMES, typeName } from './entry';
import { Ask, Busy, count, Problem, saved, say, showTime, useData, useJob } from './kit';

type Kind = 'entry' | 'account' | 'value';

function line(kind: HistoryRow['item'], x: Thing, view: Overview): string {
  const { currency } = view.settings;
  if (kind === 'entry') {
    const e = x as Entry;
    const s = describe(e, view.byId);
    return `${s.title}, ${showMoney(Math.abs(s.amount), currency)}, ${showDate(e.date)}`;
  }
  if (kind === 'account') {
    const { name, type } = x as Account;
    return name === typeName(type) ? name : `${name} (${typeName(type)})`;
  }
  if (kind === 'value') return `${view.byId.get((x as Value).account)?.name ?? 'Account'}, ${showMoney((x as Value).value, currency)} on ${showDate((x as Value).date)}`;
  return `${(x as Settings).name}, ${(x as Settings).currency}`;
}

export function TrashPage({ view }: { view: Overview }) {
  const t = useData(listTrash, []);
  const job = useJob();
  if (!t) return <p className="opening">Opening…</p>;
  const total = t.entries.length + t.accounts.length + t.values.length;
  const act = (kind: Kind, what: 'restore' | 'purge', x: { id: string; rev: string }): void => void job.run('', async () => {
    saved(await apply(newId(), [{ do: `${kind}.${what}`, id: x.id, rev: x.rev } as Command]));
    say(what === 'restore' ? 'Restored.' : 'Deleted forever.');
  });
  const list = (kind: Kind, title: string, items: (Entry | Account | Value)[]) => (items.length ? (
    <section key={kind} aria-label={title}>
      <h2>{title}</h2>
      <ul className="rows simple">{items.slice(0, 200).map((x) => (
        <li key={x.id} data-trash={x.id}>
          <span className="text">{line(kind, x, view)}<small>Moved here {showTime(x.trashedAt!)}</small></span>
          <span className="row tight">
            <button type="button" disabled={!!job.busy} onClick={() => act(kind, 'restore', x)}>Restore</button>
            <Ask button="Delete" danger question="Delete this forever? This cannot be undone." yes="Delete forever" disabled={!!job.busy} act={() => act(kind, 'purge', x)} />
          </span>
        </li>))}</ul>
      {items.length > 200 ? <p className="soft">Showing the latest 200 of {items.length.toLocaleString('en-IN')}.</p> : null}
    </section>
  ) : null);
  return (
    <>
      <h1 tabIndex={-1}>Trash</h1>
      <p className="lead">Items stay here until you restore them or delete them forever. They are not counted in your totals.</p>
      <Busy text={job.busy} /><Problem text={job.problem} />
      {total ? null : <p className="empty">Trash is empty.</p>}
      {list('entry', 'Entries', t.entries)}{list('account', 'Accounts and categories', t.accounts)}{list('value', 'Values', t.values)}
      {total ? <Ask button="Empty Trash" danger question={`Delete ${count(total, 'item')} forever? This cannot be undone. Older backups may still have them.`} yes="Delete all forever" disabled={!!job.busy} act={() => void job.run('Emptying Trash…', async () => {
        saved(await emptyTrash());
        say('Trash is empty.');
      })} /> : null}
    </>
  );
}

/* ---- History ---- */

const THING = { entry: 'Entry', account: 'Account', value: 'Value', settings: 'Budget settings' };
const DONE = { add: 'added', edit: 'changed', trash: 'moved to Trash', restore: 'restored', purge: 'deleted forever' };

function details(r: Change['rows'][number], view: Overview): string[] {
  const { before: a, now: b } = r;
  if (r.what !== 'edit' || !a || !b) return [];
  const out: string[] = [];
  const note = (name: string, x: unknown, y: unknown): void => {
    if (x !== y) out.push(`${name}: ${String(x) || 'empty'} → ${String(y) || 'empty'}`);
  };
  const { currency } = view.settings;
  const yes = (v: boolean): string => (v ? 'Yes' : 'No');
  if (r.item === 'entry') {
    const [x, y] = [a as Entry, b as Entry];
    const [p, q] = [describe(x, view.byId), describe(y, view.byId)];
    note('Type', KIND_NAMES[x.kind], KIND_NAMES[y.kind]);
    note('Amount', showMoney(Math.abs(p.amount), currency), showMoney(Math.abs(q.amount), currency));
    /* The name is left out, so adding or removing it does not look like an account change. */
    const [k, m] = [describe({ ...x, payee: ' ' }, view.byId).sub, describe({ ...y, payee: ' ' }, view.byId).sub];
    note('Accounts', k, m);
    if (p.amount === q.amount && k === m && JSON.stringify(x.lines) !== JSON.stringify(y.lines)) out.push('The split between accounts changed.');
    note('Date', showDate(x.date), showDate(y.date));
    note('Name', x.payee, y.payee);
    note('Note', x.note, y.note);
    note('Needs details', yes(x.needsDetails), yes(y.needsDetails));
  } else if (r.item === 'account') {
    const [x, y] = [a as Account, b as Account];
    note('Name', x.name, y.name);
    note('Type', typeName(x.type), typeName(y.type));
    note('Locked', yes(x.locked), yes(y.locked));
    note('Hidden', yes(x.hidden), yes(y.hidden));
    note('Note', x.note, y.note);
  } else if (r.item === 'value') {
    note('Value', showMoney((a as Value).value, currency), showMoney((b as Value).value, currency));
    note('Date', showDate((a as Value).date), showDate((b as Value).date));
  } else {
    note('Name', (a as Settings).name, (b as Settings).name);
    note('Currency', (a as Settings).currency, (b as Settings).currency);
  }
  return out;
}

export function HistoryPage({ view }: { view: Overview }) {
  const [limit, setLimit] = useState(30);
  const h = useData(() => listHistory(limit), [limit]);
  const job = useJob();
  if (!h) return <p className="opening">Opening…</p>;
  const undone = new Set(h.changes.map((c) => c.undoOf));
  return (
    <>
      <h1 tabIndex={-1}>History</h1>
      <p className="lead">See what changed and when. You can undo a change if nothing in it has changed since.</p>
      <Busy text={job.busy} /><Problem text={job.problem} />
      <ul className="history">{h.changes.map((c) => {
        const extra = c.total - c.rows.length;
        return (
          <li key={c.batch} data-batch={c.batch}>
            <p className="soft">{showTime(c.at)}{c.batch === 'setup' ? ' · Budget set up' : ''}{c.undoOf ? ' · Undo' : ''}{undone.has(c.batch) ? ' · Undone' : ''}</p>
            {c.rows.map((r) => {
              const x = r.now ?? r.before;
              return (
                <div key={r.seq}><strong>{THING[r.item]} {DONE[r.what]}</strong>{x && !(r.what === 'edit' && r.item === 'settings') ? <span>: {line(r.item, x, view)}</span> : null}
                  {details(r, view).map((t) => <small key={t}>{t}</small>)}</div>
              );
            })}
            {extra > 0 ? <p className="soft">And {extra.toLocaleString('en-IN')} more.</p> : null}
            {c.canUndo ? <button type="button" disabled={!!job.busy} onClick={() => void job.run('Undoing…', async () => {
              saved(await undo(c.batch));
              say('Change undone.');
            })}>Undo<span className="sr"> the change from {showTime(c.at)}</span></button> : null}
          </li>
        );
      })}</ul>
      {h.more ? <button type="button" onClick={() => setLimit(limit + 30)}>Show more</button> : null}
    </>
  );
}
