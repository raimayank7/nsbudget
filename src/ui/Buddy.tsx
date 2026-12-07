/* Gullu as a companion (owner 6 Dec 2026): a small Gullu floating in the corner of Home, taking no room.
   - Tap it, or now and then it speaks up by itself, in a speech bubble: a greeting, a question, a suggestion from the budget
     (with a button that goes there), a streak milestone, or a tip.
   - Tell me: type or say an entry ("200 on tea, cash", "moved 5000 to savings") and the new-entry form opens filled, to check
     and save (Gullu never saves by itself); or ask "How much did I spend on food this month?" and Gullu answers.
   - It hops when something is saved. It shows only on Home, speaks up by itself at most once each time NSBudget opens and
     three times a day, never says the same thing twice in a day, and can be turned off in Settings › Show Gullu.
   Everything is worked out on the device; speech goes through the phone's own speech recognition. */
import { Flame, Mic, Send, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { readQuestion, type Question } from '../core/ask';
import { rulesOf } from '../core/auto';
import { db, onChange } from '../core/db';
import { addDays, type ExtraOf } from '../core/extras';
import { groupOf } from '../core/model';
import { showDate, showMoney, today } from '../core/money';
import { MILESTONES, type Streak } from '../core/streak';
import { greeting, suggestions, TIPS, type Say } from '../core/talk';
import { listBills, type Overview } from '../core/read';
import { useBackupNews } from './Backup';
import { cheer } from './Friendly';
import { Gullu, type Cue, type Mood } from './Gullu';
import type { Action } from './gulluLife';
import { sound } from './gulluSound';
import { feel } from './motion';
import { loadStreak } from './Streak';

const store = {
  get: (k: string): string => { try { return localStorage.getItem('nsbudget-gullu-' + k) ?? ''; } catch { return ''; } },
  set: (k: string, v: string): void => { try { localStorage.setItem('nsbudget-gullu-' + k, v); } catch { /* fine */ } },
};

const PLACES = ['', '#/'];
const onHash = (f: () => void): (() => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
const place = (): string => location.hash.split('?')[0]!;
type Rec = { lang: string; interimResults: boolean; maxAlternatives: number; start(): void; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onerror: () => void; onend: () => void };
const SR = (): (new () => Rec) | undefined => (window as unknown as { SpeechRecognition?: new () => Rec }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Rec }).webkitSpeechRecognition;

export function Buddy({ view }: { view: Overview }) {
  const here = useSyncExternalStore(onHash, place);
  const [say, setSay] = useState<Say | null>(null);
  const [tell, setTell] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [tip, setTip] = useState(() => Math.floor(Date.parse(today()) / 864e5) % TIPS.length);
  const [cue, setCue] = useState<Cue | null>(null);
  const act = (a: Action, dx?: number, dy?: number): void => setCue((c) => ({ a, n: (c?.n ?? 0) + 1, dx, dy }));
  const row = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);
  const [streak, setStreak] = useState<Streak | null>(null);
  const news = useBackupNews();
  const list = useRef<Say[]>([]);
  const alive = useRef(true);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => { alive.current = false; }, []);
  const day = today();
  const { currency } = view.settings;
  const show = feel('gullu') && PLACES.includes(here);
  const close = (): void => { setSay(null); setTell(null); };

  /* what to say, worked out from the budget */
  useEffect(() => {
    if (!feel('gullu') && !feel('streak')) return;
    void (async () => {
      const autos = view.extras.filter((x): x is ExtraOf<'auto'> => x.kind === 'auto' && x.state === 'live');
      const month = day.slice(0, 8) + '01';
      const [todayCount, bills, monthEntries, entries, st] = await Promise.all([
        db.entries.where('[state+date]').equals(['live', day]).count(),
        listBills(addDays(day, -60), day),
        autos.some((x) => x.data.how === 'limit') ? db.entries.where('[state+date]').between(['live', month], ['live', day], true, true).toArray() : Promise.resolve([]),
        db.entries.where('state').equals('live').count(),
        loadStreak(),
      ]);
      if (!alive.current) return;
      setStreak(st.s);
      if (!feel('gullu')) return;
      const over = rulesOf(autos, monthEntries, (id) => view.byId.get(id)?.type === 'expense').filter((r) => r.over).map((r) => r.auto.data.name);
      setOver(over.length > 0);
      /* nothing recorded yet: point at + to show where to start */
      if (entries === 0 && place() !== '#/new') window.setTimeout(() => {
        const plus = document.querySelector('.bottom .plus, .side .new-entry, a[href="#/new"]')?.getBoundingClientRect();
        const me = box.current?.querySelector('.buddy-button')?.getBoundingClientRect();
        if (!alive.current || !plus || !me || !plus.width) return;
        const dx = plus.left + plus.width / 2 - (me.left + me.width / 2), dy = plus.top + plus.height / 2 - (me.top + me.height / 2), r = Math.hypot(dx, dy) || 1;
        act('point', dx / r, dy / r);
        setQuip('Tap + to add your first spend!');
      }, 2600);
      const incomes = await db.entries.where('state').equals('live').filter((e) => e.kind === 'income').limit(3).count();
      list.current = suggestions({
        hour: new Date().getHours(), first: store.get('day') !== day, todayCount, entries,
        late: bills.filter((b) => b.date < day && (b.status === 'open' || b.status === 'part')).length,
        backup: news ? news.text : '', over, incomes,
        recurring: autos.filter((x) => ['regular', 'move', 'emi'].includes(x.data.how)).length,
        budgets: view.extras.filter((x) => x.kind === 'plan' && x.state === 'live').length,
      });
      /* a streak milestone first, once per run (with a burst of colour) */
      const n = st.s.current;
      const mark = `${n}:${st.s.since}`;
      if (feel('streak') && MILESTONES.includes(n) && !store.get('milestones').split('|').includes(mark)) {
        store.set('milestones', [...store.get('milestones').split('|').slice(-30), mark].join('|'));
        cheer('streak:' + mark);
        sound('cheer');
        window.setTimeout(() => act('cheer'), 900);
        const m: Say = { key: 'streak', mood: 'cheer', text: `${n} days in a row! You are building a really good habit. Keep it going.`, go: ['#/streak', 'See my streak'] };
        window.setTimeout(() => alive.current && setSay(m), 900);
        return;
      }
      /* speak up by itself: once each time NSBudget opens, three times a day at most, each thing once a day */
      const said = store.get('said').startsWith(day) ? store.get('said').slice(11).split('|') : [];
      const next = list.current.find((s) => !said.includes(s.key));
      if (next && said.length < 3 && !sessionStorage.getItem('nsbudget-gullu-spoke')) {
        sessionStorage.setItem('nsbudget-gullu-spoke', '1');
        store.set('said', day + ' ' + [...said, next.key].join('|'));
        store.set('day', day);
        /* not cancelled when the budget loads a moment later: it is already marked as said */
        window.setTimeout(() => alive.current && setSay((s) => s ?? next), 1600);
      }
    })().catch(() => undefined);
  }, [view.extras, news?.text]);

  /* a hop when something is saved, and a short word about it the next time Home shows */
  const [quip, setQuip] = useState('');
  const pending = useRef('');
  useEffect(() => onChange(() => {
    /* how it reacts depends on what was saved: money in makes the coin jingle, a spend gets a thumbs up */
    void db.entries.orderBy(':id').last().then((e) => {
      if (!e || Date.now() - parseInt(e.id.slice(0, 9), 36) > 8000) { act('hop'); return; }   /* IDs start with the time they were made */
      if (['income', 'salary', 'refund', 'benefit', 'lent-back', 'advance-in'].includes(e.kind)) { act('jingle'); sound('jingle'); }
      else if (e.kind === 'expense') { act('thumbs'); sound('boop'); } else act('hop');
    }).catch(() => act('hop'));
    void db.entries.where('[state+date]').equals(['live', today()]).count().then((n) => {
      const lines = n === 1 ? ['Noted! Your first entry today.', 'Got it! First one today.'] : [`Noted! ${n} entries today.`, `Done! That makes ${n} today.`, `Saved. ${n} entries today, nice!`];
      pending.current = lines[Math.floor(Math.random() * lines.length)]!;
      if (place() === '' || place() === '#/') { setQuip(pending.current); pending.current = ''; }
    });
  }), []);
  useEffect(() => { if (show && pending.current) { setQuip(pending.current); pending.current = ''; } }, [here]);
  useEffect(() => {
    if (!quip) return;
    const t = window.setTimeout(() => setQuip(''), 3800);
    return () => clearTimeout(t);
  }, [quip]);
  /* it looks towards where you tap, and ducks down while the page scrolls */
  const [look, setLook] = useState<{ x: number; y: number } | null>(null);
  const [ducked, setDucked] = useState(false);
  useEffect(() => {
    if (!show) return;
    let t = 0, d = 0;
    const tap = (e: PointerEvent): void => {
      const b = box.current?.querySelector('.buddy-button')?.getBoundingClientRect();
      if (!b || box.current?.contains(e.target as Node)) return;
      const dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height / 2), r = Math.hypot(dx, dy) || 1;
      setLook({ x: dx / r, y: dy / r });
      clearTimeout(t);
      t = window.setTimeout(() => setLook(null), 2500);
    };
    const scroll = (): void => { setDucked(true); clearTimeout(d); d = window.setTimeout(() => setDucked(false), 700); };
    document.addEventListener('pointerdown', tap, true);
    addEventListener('scroll', scroll, { passive: true });
    return () => { document.removeEventListener('pointerdown', tap, true); removeEventListener('scroll', scroll); clearTimeout(t); clearTimeout(d); };
  }, [show]);
  /* tapped three times quickly: it giggles; held down: Tell me */
  const taps = useRef<number[]>([]);
  const held = useRef(0);
  const longPress = useRef(false);
  /* a bubble without buttons goes away by itself */
  useEffect(() => {
    if (!say || say.go || say.ask || say.key === 'tip' || tell !== null) return;
    const t = window.setTimeout(() => setSay(null), 15000);
    return () => clearTimeout(t);
  }, [say, tell]);
  /* the bubble closes on another screen, or a tap anywhere else */
  useEffect(() => close(), [here]);
  useEffect(() => {
    if (!say && tell === null) return;
    const out = (e: PointerEvent): void => { if (!box.current?.contains(e.target as Node)) close(); };
    document.addEventListener('pointerdown', out);
    return () => document.removeEventListener('pointerdown', out);
  }, [say, tell]);
  useEffect(() => { if (tell !== null) input.current?.focus(); }, [tell === null]);

  /* it talks while a bubble types itself out, and for a moment with each short word */
  const [typed, setTyped] = useState(0);
  const sayText = say?.text ?? '';
  /* before the browser draws: otherwise a new bubble flashes the whole text once (the count was the last bubble's) */
  useLayoutEffect(() => {
    if (!sayText) return;
    if ('still' in document.documentElement.dataset || matchMedia('(prefers-reduced-motion: reduce)').matches) { setTyped(sayText.length); return; }
    setTyped(0);
    sound('pop');
    let n = 0;
    const t = window.setInterval(() => { n += 2; setTyped(n); if (n >= sayText.length) clearInterval(t); }, 32);
    return () => clearInterval(t);
  }, [sayText]);
  const [quipTalk, setQuipTalk] = useState(false);
  useEffect(() => {
    if (!quip) return;
    setQuipTalk(true);
    const t = window.setTimeout(() => setQuipTalk(false), Math.min(2200, quip.length * 55));
    return () => clearTimeout(t);
  }, [quip]);
  const talking = (!!sayText && typed < sayText.length) || quipTalk;
  /* it peeks in and waves the first time Home shows in a visit, and when you come back after a while */
  useEffect(() => {
    if (!show) return;
    if (!sessionStorage.getItem('nsbudget-gullu-peek')) {
      sessionStorage.setItem('nsbudget-gullu-peek', '1');
      window.setTimeout(() => act('peek'), 300);
    }
    let away = 0;
    const vis = (): void => {
      if (document.visibilityState === 'hidden') away = Date.now();
      else if (away && Date.now() - away > 60_000) act('peek');
    };
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [show]);
  /* a spending rule has gone over: a worried look now and then on Home */
  useEffect(() => {
    if (!show || !over) return;
    const t = window.setTimeout(() => act('worry'), 4200);
    return () => clearTimeout(t);
  }, [show, over]);

  const answer = async (q: Question): Promise<Say> => {
    const live = view.accounts.filter((a) => a.state === 'live');
    const name = (id: string): string => view.byId.get(id)?.name ?? '';
    if (q.kind === 'balance') {
      const a = view.byId.get(q.account);
      if (!a) return { key: 'answer', mood: 'think', text: 'Which account? Say its name, for example "HDFC balance" or "what do I owe on my card".' };
      const n = view.worth.get(a.id)?.worth ?? view.balances.get(a.id) ?? 0;
      return { key: 'answer', mood: 'happy', text: groupOf(a.type) === 'owe' ? `You owe ${showMoney(Math.max(0, -n), currency)} on ${a.name}.` : `${a.name} has ${showMoney(n, currency)}.`, go: ['#/account/' + a.id, 'Open it'] };
    }
    if (q.kind === 'due') {
      const bills = (await listBills(day, addDays(day, 60))).filter((b) => (b.status === 'open' || b.status === 'part') && (!q.name || b.repeat.data.name === q.name));
      const b = bills[0];
      return b ? { key: 'answer', mood: 'happy', text: `${b.repeat.data.name} is due on ${showDate(b.date)}: ${showMoney(b.amount - b.paid, currency)}.`, go: ['#/bills', 'Open bills'] }
        : { key: 'answer', mood: 'think', text: q.name ? `${q.name} has no date due in the next 60 days.` : 'No bills are due in the next 60 days.' };
    }
    const type = q.kind === 'spent' ? 'expense' : 'income';
    const sum = (await db.entries.where('[state+date]').between(['live', q.period.from], ['live', q.period.to], true, true).toArray())
      .reduce((n, e) => n + e.lines.reduce((m, l) => m + ((q.account ? l.account === q.account : live.some((a) => a.id === l.account && a.type === type)) ? (type === 'expense' ? l.value : -l.value) : 0), 0), 0);
    const what = q.account ? ` on ${name(q.account)}` : '';
    return { key: 'answer', mood: 'happy', text: q.kind === 'spent' ? `You spent ${showMoney(sum, currency)}${what} ${q.period.words}.` : `You received ${showMoney(sum, currency)}${q.account ? ' as ' + name(q.account) : ''} ${q.period.words}.`,
      go: [`#/entries?from=${q.period.from}&to=${q.period.to}${q.account ? '&in=' + q.account : ''}`, 'See the entries'] };
  };
  const submit = (text: string): void => {
    const t = text.trim();
    if (!t) return;
    const live = view.accounts.filter((a) => a.state === 'live');
    const own = live.filter((a) => groupOf(a.type) === 'own' || groupOf(a.type) === 'owe');
    const bills = view.extras.filter((x): x is ExtraOf<'repeat'> => x.kind === 'repeat' && x.state === 'live').map((x) => x.data.name);
    const q = readQuestion(t, { out: live.filter((a) => a.type === 'expense'), in: live.filter((a) => a.type === 'income'), money: own, bills }, day);
    if (q) { setTell(null); void answer(q).then((s) => alive.current && setSay(s)); return; }
    /* "show my QR", "receive money", "share my account details" */
    if (/\b(qr|receive money|get paid|payment qr)\b/i.test(t) && !/\d/.test(t)) { close(); location.hash = '#/receive'; return; }
    const pay = view.extras.find((x): x is ExtraOf<'payinfo'> => x.kind === 'payinfo' && x.state === 'live');
    if (/\b(account (number|details)|ifsc|bank details|upi id)\b/i.test(t) && !/\d/.test(t) && pay) { close(); location.hash = '#/account/' + pay.data.account; return; }
    close();
    location.hash = '#/new?say=' + encodeURIComponent(t);
  };
  const listen = (): void => {
    const R = SR();
    if (!R) return;
    const rec = new R();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => { const t = e.results[0]![0].transcript; setTell(t); submit(t); };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  };

  if (!show) return null;
  const tap = (): void => {
    if (longPress.current) { longPress.current = false; return; }
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 1200), now];
    if (taps.current.length >= 3 && !say && tell === null) { taps.current = []; act('dance'); sound('giggle'); setQuip(['Hehe! That tickles.', 'Hee hee! Stop it!', 'Ha ha! I am awake, I promise.'][Math.floor(Math.random() * 3)]!); return; }
    sound('boop');
    if (say || tell !== null) return close();
    const fresh = list.current[0];
    if (fresh) { setSay(fresh); list.current = list.current.slice(1); return; }
    setSay({ key: 'tip', mood: 'happy', text: TIPS[tip % TIPS.length]! });
    setTip(tip + 1);
  };
  const mood: Mood = say?.mood ?? (tell !== null ? 'think' : greeting().time === 'night' ? 'sleep' : 'happy');
  return (
    <div className={'buddy' + (ducked && !say && tell === null ? ' ducked' : '')} data-buddy ref={box}>
      {tell !== null ? (
        <form className="bubble tell" data-tell onSubmit={(e) => { e.preventDefault(); submit(tell); }}>
          <label htmlFor="tell-box"><strong>Tell me</strong> an entry to add, or ask a question</label>
          <div className="tell-row">
            <input id="tell-box" ref={input} name="tell" value={tell} onChange={(e) => setTell(e.target.value)} placeholder='"200 on tea, cash"' autoComplete="off" enterKeyHint="send" />
            {SR() ? <button type="button" className="icon" aria-pressed={listening} onClick={listen}><Mic size={20} aria-hidden="true" /><span className="sr">{listening ? 'Listening' : 'Say it'}</span></button> : null}
            <button className="icon main"><Send size={18} aria-hidden="true" /><span className="sr">Go</span></button>
          </div>
          <p className="help">For example: "spent 450 on groceries from SBI", "moved 5000 to savings", "how much did I spend on food this month?", "when is rent due?". You check an entry before it is saved.</p>
          <button type="button" className="icon plain-button close" onClick={close}><X size={16} aria-hidden="true" /><span className="sr">Close</span></button>
        </form>
      ) : say ? (
        <div className="bubble" role="status" data-bubble={say.key}>
          <p><span aria-hidden="true">{say.text.slice(0, typed)}</span><span aria-hidden="true" className="to-type">{say.text.slice(typed)}</span><span className="sr">{say.text}</span></p>
          {say.go || say.ask ? <div className="row tight">{(say.ask ?? [say.go!]).map(([to, text]) => to
            ? <a key={text} className="button main" href={to} onClick={close}>{text}</a>
            : <button key={text} type="button" onClick={close}>{text}</button>)}</div> : null}
          <div className="row tight bubble-more">
            {say.key === 'tip' ? <button type="button" className="plain-button" onClick={() => { setSay({ key: 'tip', mood: 'happy', text: TIPS[tip % TIPS.length]! }); setTip(tip + 1); }}>Another tip</button> : null}
            <button type="button" className="plain-button" data-tell-open onClick={() => { setSay(null); setTell(''); }}>Tell me…</button>
          </div>
          <button type="button" className="icon plain-button close" onClick={close}><X size={16} aria-hidden="true" /><span className="sr">Close</span></button>
        </div>
      ) : null}
      {quip && !say && tell === null ? <p className="quip" data-quip aria-hidden="true">{quip}</p> : null}
      <div className="buddy-row" ref={row}>
        <button type="button" className="buddy-button" aria-expanded={!!say || tell !== null} aria-label={say || tell !== null ? 'Close Gullu' : 'Gullu: tips, questions and Tell me'} onClick={tap}
          onPointerDown={() => { clearTimeout(held.current); held.current = window.setTimeout(() => { longPress.current = true; setSay(null); setTell(''); }, 550); }}
          onPointerUp={() => clearTimeout(held.current)} onPointerLeave={() => clearTimeout(held.current)} onContextMenu={(e) => e.preventDefault()}>
          <Gullu key={mood} mood={mood} size={62} lively look={look} cue={cue} talking={talking} walker={row} hat={say?.key === 'streak' || (!!streak && MILESTONES.includes(streak.current))} />
        </button>
        {feel('streak') && streak && streak.current > 0 ? <a className="streak-chip" href="#/streak" data-streak-chip={streak.current}><Flame size={16} aria-hidden="true" />{streak.current}<span className="sr"> days in a row. Open streak and badges</span></a> : null}
      </div>
    </div>
  );
}
