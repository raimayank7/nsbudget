import { lazy, Suspense, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { EntryForm } from '../shared/EntryForm';
import { showDate, showPaise } from '../shared/money';
import { offlineState, onOffline, useUpdate as startUpdate } from '../shared/offline';
import { newId, type Account, type Entry, type EntryFields, type SaveRequest } from '../shared/protocol';
import Backups from './Backups';
import { addMadeUp, applySave, balances, countEntries, latest, listAccounts, onChange, openBudget, type SaveResult } from './db';
import { holdLock } from './lock';

/* Loaded only when someone opens it. */
const HostScreen = lazy(() => import('./companion/HostScreen'));

type Data = { accounts: Account[]; entries: Entry[]; total: number; sums: Map<string, number>; ms: number };

function explain(r: SaveResult): string {
  if (r.ok) return '';
  return r.why === 'conflict' ? 'This entry changed before your save. The newer version has been kept. Check it and try again.' : 'This could not be saved. Nothing was changed.';
}

export default function App() {
  const [state, setState] = useState<'opening' | 'other' | 'lost' | 'failed' | 'open'>('opening');
  const [data, setData] = useState<Data | null>(null);
  const [edit, setEdit] = useState<Entry | null>(null);
  const [companion, setCompanion] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [store, setStore] = useState('');
  const offline = useSyncExternalStore(onOffline, offlineState);

  const load = useCallback(async () => {
    const t = performance.now();
    const [accounts, entries, total, sums] = await Promise.all([listAccounts(), latest(50), countEntries(), balances()]);
    setData({ accounts, entries, total, sums, ms: Math.round(performance.now() - t) });
  }, []);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let timer = 0;
    void holdLock(() => setState('lost')).then(async (held) => {
      if (!held) return setState('other');
      try {
        await openBudget();
        await load();
        setState('open');
        stop = onChange(() => {
          clearTimeout(timer);
          timer = window.setTimeout(() => void load(), 60);
        });
      } catch {
        setState('failed');
      }
    });
    return () => {
      stop?.();
      clearTimeout(timer);
    };
  }, [load]);

  const storage = useCallback(async (ask: boolean) => {
    const s = navigator.storage as StorageManager | undefined;
    if (!s?.persisted) return setStore('This browser does not show its storage details.');
    const kept = ask ? await s.persist() : await s.persisted();
    const e = await s.estimate();
    setStore(`${kept ? 'Storage is protected.' : 'Storage is not protected, so the browser may remove it if space is low.'} Using about ${Math.ceil((e.usage ?? 0) / 1048576)} MB. Keep backups somewhere else.`);
  }, []);
  useEffect(() => {
    if (state === 'open') void storage(false);
  }, [state, storage]);

  if (state === 'opening') return <p className="opening">Opening NSBudget…</p>;
  if (state !== 'open' || !data) {
    const text = {
      other: ['NSBudget is open in another window', 'Use that window, or close it and try again. Only one window can make changes at a time.'],
      lost: ['This window has stopped', 'Open NSBudget again to continue. Entries you already saved have not been removed.'],
      failed: ['The budget could not be opened', 'Nothing was removed. Close other NSBudget windows, check free space on this device, then try again.'],
    }[state as 'other' | 'lost' | 'failed'];
    return <main><h1>{text[0]}</h1><p>{text[1]}</p><button className="main" onClick={() => location.reload()}>Try again</button></main>;
  }

  const name = (id: string): string => data.accounts.find((a) => a.id === id)?.name ?? 'Unknown';
  const save = async (s: SaveRequest): Promise<string> => {
    const r = await applySave(s);
    await load();
    return explain(r);
  };
  const add = (fields: EntryFields): Promise<string> => save({ op: 'add', saveId: newId(), id: newId(), fields });

  const fill = async (): Promise<void> => {
    setBusy(true);
    setNote('Adding 50,000 made-up entries…');
    const t = performance.now();
    try {
      await addMadeUp(50_000, data.total + 1);
      setNote(`Added 50,000 made-up entries in ${Math.round(performance.now() - t)} ms.`);
    } catch {
      setNote('The entries could not be added, and none were saved. There may not be enough free space.');
    }
    setBusy(false);
  };

  return (
    <main>
      <h1>NSBudget test</h1>
      <p className="soft">Use only made-up entries. This is a test, not the finished app.</p>
      {offline.update ? <section className="alert"><p>An update is ready. Finish what you are doing, then use it. Your entries will stay.</p><button className="main" onClick={startUpdate} disabled={busy}>Use the update</button></section> : null}

      <section aria-labelledby="accounts"><h2 id="accounts">Accounts</h2>
        <ul className="list">{data.accounts.map((a) => {
          const n = data.sums.get(a.id) ?? 0;
          return <li key={a.id}><div>{a.name}</div><span className="amount" data-account={a.id}>{showPaise(a.kind === 'owe' || a.kind === 'income' ? -n : n)}</span></li>;
        })}</ul></section>

      <section aria-labelledby="add"><h2 id="add">{edit ? 'Change entry' : 'Add an entry'}</h2>
        {edit ? <EntryForm key={edit.id + edit.rev} accounts={data.accounts} start={edit} label="Save changes" onCancel={() => setEdit(null)} onSave={async (fields) => {
          const problem = await save({ op: 'edit', saveId: newId(), id: edit.id, baseRev: edit.rev, fields });
          if (!problem) setEdit(null);
          return problem;
        }} /> : <EntryForm accounts={data.accounts} label="Add entry" onSave={add} />}</section>

      <section aria-labelledby="latest"><h2 id="latest">Latest entries</h2>
        <p data-total={data.total}>{data.total.toLocaleString('en-IN')} entries saved, including deleted ones. Showing up to 50. <span className="soft">Loaded in {data.ms} ms.</span></p>
        <ul className="list">{data.entries.map((e) => (
          <li key={e.id} data-entry={e.id}><div><strong>{name(e.from)} → {name(e.to)}</strong><br /><span className="soft">{showDate(e.date)}{e.note ? ' · ' + e.note : ''}</span></div>
            <span className="amount">{showPaise(e.paise)}</span>
            <span><button onClick={() => setEdit(e)} aria-label={`Change ${showPaise(e.paise)} on ${showDate(e.date)}`}>Change</button>
              <button onClick={() => void save({ op: 'delete', saveId: newId(), id: e.id, baseRev: e.rev }).then(setNote)} aria-label={`Delete ${showPaise(e.paise)} on ${showDate(e.date)}`}>Delete</button></span></li>))}</ul></section>

      {companion ? <Suspense fallback={<p>Opening…</p>}><HostScreen onClose={() => setCompanion(false)} /></Suspense>
        : <section><h2>Companion</h2><p>See and edit this budget on your computer.</p><button onClick={() => setCompanion(true)}>Open Companion</button></section>}

      <Backups />

      <section aria-labelledby="tests"><h2 id="tests">Tests</h2>
        <p role="status" data-test-note>{note}</p>
        <button onClick={() => void fill()} disabled={busy}>Add 50,000 made-up entries</button>
        <button onClick={() => void storage(true)}>Protect storage</button>
        <p data-storage>{store}</p>
        <p data-offline={offline.ready ? offline.version : ''}>{offline.ready ? `Ready offline (version ${offline.version}).` : offline.problem || 'Getting ready for offline use…'}</p>
      </section>
      <p className="soft"><a href="./licences.txt" target="_blank" rel="noreferrer">Open-source licences</a></p>
      <p className="soft">Designed &amp; Developed by: <a href="https://www.niveshsahayak.in/" target="_blank" rel="noreferrer">Nivesh Sahayak</a></p>
    </main>
  );
}
