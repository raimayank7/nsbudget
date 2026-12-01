/* Shops, companies, employers and people, with an icon and usual category. Also the list of items in an investment. */
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { apply, newId } from '../core/db';
import type { ExtraOf, Payee } from '../core/extras';
import { GROUP_LIST, groupName, SECTIONS } from '../core/lists';
import { RuleError, type Account } from '../core/model';
import { plainMoney, readMoney, showDate, showMoney, today } from '../core/money';
import { usedWords, type Overview } from '../core/read';
import { choices } from './entry';
import { Mark } from './icons';
import { Amount, Busy, Choose, count, Field, Money, Problem, saved, say, Text, useData, useJob, When } from './kit';

const EMPTY: Payee = { name: '', from: '', account: '' };

export function NamesPage({ view }: { view: Overview }) {
  const all = view.extras.filter((x): x is ExtraOf<'payee'> => x.kind === 'payee').sort((a, b) => a.data.name.localeCompare(b.data.name));
  const used = useData(usedWords, []);
  const have = new Set(all.map((x) => x.data.name.trim().toLowerCase()));
  const others = (used?.payees ?? []).filter((p) => !have.has(p.toLowerCase())).slice(0, 12);
  const [edit, setEdit] = useState<ExtraOf<'payee'> | null>(null);
  const [f, setF] = useState<Payee>(EMPTY);
  const job = useJob();
  const set = (p: Partial<Payee>): void => setF({ ...f, ...p });
  const stop = (): void => {
    setEdit(null);
    setF(EMPTY);
  };
  return (
    <>
      <h1 tabIndex={-1}>Shops and people</h1>
      <p className="lead">Save the names of shops, companies, employers and people. NSBudget will suggest them in new entries, show an icon, and fill in the usual category.</p>
      <section aria-labelledby="n-form"><h2 id="n-form">{edit ? 'Change name' : 'Add name'}</h2>
        <form onSubmit={(e) => {
          e.preventDefault();
          void job.run('Saving…', async () => {
            if (!f.name.trim()) throw new RuleError('Type a name.');
            const fields = { kind: 'payee' as const, data: { ...f, name: f.name.trim() } };
            saved(await apply(newId(), [edit ? { do: 'extra.edit', id: edit.id, rev: edit.rev, fields } : { do: 'extra.add', id: newId(), fields }]));
            say(edit ? 'Changes saved.' : 'Name saved.');
            stop();
          });
        }}>
          <Text label="Name" name="person" value={f.name} set={(name) => set({ name })} help={edit ? 'Changing this name does not change entries already added.' : undefined} />
          <div className="grid">
            <Field label="Group, for the icon (optional)">{(id) => (
              <select id={id} name="group" value={f.from} onChange={(e) => set({ from: e.target.value })}><option value="">No group</option>
                {Object.entries(SECTIONS).map(([k, title]) => <optgroup key={k} label={title}>{GROUP_LIST.filter((g) => g.id[0] === k).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</optgroup>)}
              </select>)}
            </Field>
            <Choose label="Usual category (optional)" name="usual" empty="None" value={f.account} set={(account) => set({ account })} options={choices(view.accounts, (a) => a.type === 'expense' || a.type === 'income', f.account)} />
          </div>
          <Busy text={job.busy} /><Problem text={job.problem} />
          <div className="row"><button className="main" disabled={!!job.busy}>{edit ? 'Save change' : 'Add name'}</button>{edit ? <button type="button" onClick={stop}>Cancel</button> : null}</div>
        </form>
        {others.length && !edit ? <><h3>Already used in your entries</h3><div className="row tight">{others.map((o) => <button key={o} type="button" onClick={() => set({ name: o })}>{o}</button>)}</div></> : null}
      </section>
      <section className="list" aria-label="Saved names"><h2><span>{count(all.length, 'saved name')}</span></h2>
        {all.length ? <ul className="rows simple">{all.map((x) => (
          <li key={x.id} data-person={x.data.name}><Mark name={x.data.name} from={x.data.from} type="expense" /><span className="text"><strong>{x.data.name}</strong><small>{[groupName(x.data.from), view.byId.get(x.data.account)?.name].filter(Boolean).join(' · ')}</small></span>
            <span className="row tight">
              <button type="button" onClick={() => {
                setEdit(x);
                setF(x.data);
                scrollTo(0, 0);
              }}><Pencil size={17} aria-hidden="true" /><span className="sr">Change {x.data.name}</span></button>
              <button type="button" disabled={!!job.busy} onClick={() => void job.run('', async () => {
                saved(await apply(newId(), [{ do: 'extra.trash', id: x.id, rev: x.rev }]));
                if (edit?.id === x.id) stop();
                say('Moved to Trash. Your entries have not changed.');
              })}><Trash2 size={17} aria-hidden="true" /><span className="sr">Move {x.data.name} to Trash</span></button>
            </span></li>))}</ul> : <p className="empty">No saved names yet.</p>}
      </section>
    </>
  );
}

/* ---- Items in an investment account ---- */

type Typed = { name: string; units: string; cost: string; value: string; date: string };
const blank = (): Typed => ({ name: '', units: '', cost: '', value: '', date: today() });

export function Holdings({ view, account }: { view: Overview; account: Account }) {
  const { currency } = view.settings;
  const all = view.extras.filter((x): x is ExtraOf<'holding'> => x.kind === 'holding' && x.data.account === account.id).sort((a, b) => a.data.name.localeCompare(b.data.name));
  const [edit, setEdit] = useState<ExtraOf<'holding'> | null>(null);
  const [f, setF] = useState(blank);
  const set = (p: Partial<Typed>): void => setF({ ...f, ...p });
  const job = useJob();
  const stop = (): void => {
    setEdit(null);
    setF(blank());
  };
  return (
    <section aria-labelledby="a-items"><h2 id="a-items">Investments in this account</h2>
      <p>You can list each fund, share or other investment. When you do, <strong>the total of this list is the account's value</strong>. Any total value you typed for the account is not used, so nothing is counted twice. Money added or taken out after the newest date here is included. NSBudget does not get prices.</p>
      {all.length ? <ul className="rows simple">{all.map((x) => (
        <li key={x.id} data-holding={x.data.name}><Mark name={x.data.name} from={x.data.from || account.from} type="investment" /><span className="text"><strong>{x.data.name}</strong><small>{x.data.units ? `${x.data.units} units · ` : ''}{x.data.cost ? `Cost ${showMoney(x.data.cost, currency)} · ` : ''}Value from {showDate(x.data.date)}</small></span>
          <Amount n={x.data.value} currency={currency} />
          <span className="row tight">
            <button type="button" onClick={() => {
              setEdit(x);
              setF({ name: x.data.name, units: x.data.units, cost: plainMoney(x.data.cost, currency), value: plainMoney(x.data.value, currency), date: x.data.date });
            }}>Change<span className="sr"> {x.data.name}</span></button>
            <button type="button" disabled={!!job.busy} onClick={() => void job.run('', async () => {
              saved(await apply(newId(), [{ do: 'extra.trash', id: x.id, rev: x.rev }]));
              if (edit?.id === x.id) stop();
              say('Moved to Trash. You can restore it from there.');
            })}><Trash2 size={17} aria-hidden="true" /><span className="sr">Move {x.data.name} to Trash</span></button>
          </span></li>))}</ul> : null}
      <details className="more" open={!!edit || undefined}><summary>{edit ? 'Change investment' : 'Add an investment'}</summary>
        <form onSubmit={(e) => {
          e.preventDefault();
          void job.run('Saving…', async () => {
            if (!f.name.trim()) throw new RuleError('Type its name.');
            const units = f.units.trim().replace(/,/g, '');
            if (!/^(\d{1,12}(\.\d{1,8})?)?$/.test(units)) throw new RuleError('Type the units as a number, such as 12.345.');
            const value = readMoney(f.value, currency, true);
            const cost = f.cost.trim() ? readMoney(f.cost, currency, true) : 0;
            if (value === null) throw new RuleError('Type the current value as a number.');
            if (cost === null) throw new RuleError('Check the cost.');
            if (!f.date) throw new RuleError('Choose the date of this value.');
            const fields = { kind: 'holding' as const, data: { account: account.id, name: f.name.trim(), from: edit?.data.from ?? '', units, cost, value, date: f.date } };
            saved(await apply(newId(), [edit ? { do: 'extra.edit', id: edit.id, rev: edit.rev, fields } : { do: 'extra.add', id: newId(), fields }]));
            say('Investment saved.');
            stop();
          });
        }}>
          <div className="grid">
            <Text label="Name" name="hname" value={f.name} set={(name) => set({ name })} />
            <Text label="Units (optional)" name="hunits" inputMode="decimal" maxLength={24} value={f.units} set={(units) => set({ units })} />
            <Money label="Total cost (optional)" name="hcost" currency={currency} value={f.cost} set={(cost) => set({ cost })} />
            <Money label="Current value" name="hvalue" currency={currency} value={f.value} set={(value) => set({ value })} />
            <When label="Date of this value" name="hdate" value={f.date} set={(date) => set({ date })} />
          </div>
          <Busy text={job.busy} /><Problem text={job.problem} />
          <div className="row"><button className="main" disabled={!!job.busy}>{edit ? 'Save change' : 'Add investment'}</button>{edit ? <button type="button" onClick={stop}>Cancel</button> : null}</div>
        </form>
      </details>
    </section>
  );
}
