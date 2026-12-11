/* Help as a help centre (owner 11 Dec 2026: "One Page Help and Guides doesn't look that good for NSBudget"). The text is still the one
   Help page (scripts/make_legal.py, also what the helper answers from); here it is split into its parts and shown as: a search box and
   a card for each topic first, then one topic at a time with its parts, Back to Help, and the topics before and after it.
   NSBudget keeps the topic in the address (#/legal/help?topic=backup), so the phone's Back button goes from a topic back to the start;
   the Companion, which shows these pages without changing its address, keeps it here. ?part=<id> (the helper's "Read the full help")
   opens the topic that has that part, at that part. */
import { ArrowLeft, BarChart3, BookOpen, Cog, Compass, CalendarRange, ChevronLeft, ChevronRight, Download, FileSpreadsheet, Gift, HandCoins, Laptop, LifeBuoy, ListPlus, PiggyBank, Repeat, Search, ShieldCheck, Smile, Target, Wallet, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import KNOW from '../data/helpknow.json';

export type Part = { id: string; title: string; html: string };
type Kind = 'start' | 'guide' | 'topic';
type Topic = { id: string; title: string; line: string; Icon: LucideIcon; parts: string[]; kind?: Kind; shot?: string };

/* Help's screenshots sit next to the app: NSBudget's in /app/help-shots/, the Companion's copy in its own help-shots/
   (made with made-up data by tests/browser/help_shots.py) */
export const shotUrl = (name: string): string => './help-shots/' + name;

/* "Start here" and the step-by-step guides (owner 11 Dec 2026: what it is, how it works, guides and help, with screenshots) */
const START: Topic[] = [
  { id: 'what', title: 'What is NSBudget?', line: 'A free home budget app that stays on your phone', Icon: Compass, parts: ['what-is'], kind: 'start' },
  { id: 'how', title: 'How NSBudget works', line: 'Your phone keeps the budget; backups keep it safe', Icon: Cog, parts: ['how-it-works'], kind: 'start' },
];
const GUIDES: Topic[] = [
  { id: 'g-setup', title: 'Set up NSBudget in two minutes', line: 'Install it and start with the usual accounts', Icon: Download, parts: ['guide-setup'], kind: 'guide' },
  { id: 'g-spend', title: 'Add your first spending', line: 'Amount, category, account, Save', Icon: ListPlus, parts: ['guide-spend'], kind: 'guide' },
  { id: 'g-budget', title: 'Set a monthly budget', line: 'A limit for a category, and what is left', Icon: PiggyBank, parts: ['guide-budget'], kind: 'guide' },
  { id: 'g-import', title: 'Import a bank statement', line: 'Excel, CSV or PDF, checked line by line', Icon: FileSpreadsheet, parts: ['guide-import'], kind: 'guide' },
  { id: 'g-backup', title: 'Make a backup, move to a new phone', line: 'Save one file and bring it back', Icon: ShieldCheck, parts: ['guide-backup'], kind: 'guide' },
  { id: 'g-computer', title: 'Use NSBudget on your computer', line: 'Scan a code and type on a big screen', Icon: Laptop, parts: ['guide-computer'], kind: 'guide' },
];

/* every part of Help belongs to one topic; a part added to Help later and not listed here goes into "More" by itself */
const TOPICS: Topic[] = [
  { id: 'start', title: 'Get started', line: 'Install NSBudget and choose your setup', Icon: Download, parts: ['install'] },
  { id: 'entries', title: 'Add and find entries', line: 'Spending, income, transfers, search, voice and bill photos', Icon: ListPlus, parts: ['entries', 'search', 'voice', 'photo', 'message', 'family'], shot: 'topic-entries' },
  { id: 'accounts', title: 'Accounts and categories', line: 'Banks, cards, cash, payment details and Receive money', Icon: Wallet, parts: ['accounts', 'pay'], shot: 'topic-accounts' },
  { id: 'import', title: 'Bank statements', line: 'Import a statement or your own sheet', Icon: FileSpreadsheet, parts: ['import'], shot: 'import-review' },
  { id: 'plan', title: 'Budgets, bills and goals', line: 'Plan your month, bill reminders, envelopes and the shopping list', Icon: Target, parts: ['budgets', 'reminders', 'shopping'], shot: 'topic-plan' },
  { id: 'recurring', title: 'Recurring entries', line: 'Rent, salary, SIPs, EMIs and interest, added by themselves', Icon: Repeat, parts: ['automatic', 'recurring-more'], shot: 'topic-recurring' },
  { id: 'ahead', title: 'Look ahead and planning', line: 'Money ahead, trips, savings challenges and tax saving', Icon: CalendarRange, parts: ['ahead', 'planning', 'taxyear'], shot: 'topic-ahead' },
  { id: 'loans', title: 'Loans and lending', line: 'Money you owe and money owed to you', Icon: HandCoins, parts: ['loans'], shot: 'topic-loans' },
  { id: 'reports', title: 'Reports and summaries', line: 'Reports, the month summary and your monthly letter', Icon: BarChart3, parts: ['reports', 'summary', 'letter'], shot: 'topic-reports' },
  { id: 'helper', title: 'Gullu and Nidhi', line: 'Your helper, its tab, streak, outfits and places', Icon: Smile, parts: ['gullu', 'nidhi', 'helper-tab', 'tell', 'gullu-more', 'streak', 'wardrobe'], shot: 'topic-helper' },
  { id: 'devices', title: 'Computer and family phone', line: 'Use NSBudget on a laptop or on a family member\'s phone', Icon: Laptop, parts: ['computer', 'family-phone'], shot: 'computer-phone' },
  { id: 'safety', title: 'Backups and safety', line: 'Backups, a new phone, the PIN and the look', Icon: ShieldCheck, parts: ['backup', 'look'], shot: 'backup-save' },
  { id: 'offers', title: 'Offers and support', line: 'The offer cards and how to support NSBudget', Icon: Gift, parts: ['offers'] },
];
const MORE_HELP = 'more-help';

/* split the Help page's <main> into its parts (each <h2> and what follows it) */
export function splitParts(main: Element): Part[] {
  const parts: Part[] = [];
  let cur: Part | null = null;
  for (const el of [...main.children]) {
    if (el.tagName === 'H2') {
      const title = (el.textContent ?? '').replace(/^\d+\.\s*/, '').trim();
      cur = { id: el.id || (/still need help/i.test(title) ? MORE_HELP : title.toLowerCase().replace(/[^a-z0-9]+/g, '-')), title, html: '' };
      parts.push(cur);
    } else if (cur) cur.html += el.outerHTML;
  }
  return parts;
}

const topicsFor = (parts: Part[]): Topic[] => {
  const have = new Set(parts.map((p) => p.id));
  const all = [...START, ...GUIDES, ...TOPICS];
  const listed = new Set(all.flatMap((t) => t.parts));
  const out = all.map((t) => ({ ...t, parts: t.parts.filter((id) => have.has(id)) })).filter((t) => t.parts.length);
  const rest = parts.filter((p) => !listed.has(p.id) && p.id !== MORE_HELP).map((p) => p.id);
  if (rest.length) out.push({ id: 'more', title: 'More', line: 'Other parts of Help', Icon: LifeBuoy, parts: rest, kind: 'topic' });
  return out;
};

const query = (): URLSearchParams => new URLSearchParams(location.hash.split('?')[1] ?? '');

type Where = { topic: string; part: string };
/* NSBudget: the topic lives in the address; the Companion (inPlace): here */
function useWhere(inPlace: boolean): [Where, (w: Where) => void] {
  const read = (): Where => ({ topic: query().get('topic') ?? '', part: query().get('part') ?? '' });
  const [w, setW] = useState<Where>(read);
  useEffect(() => {
    if (inPlace) return;
    const on = (): void => setW(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, [inPlace]);
  const go = (n: Where): void => {
    if (inPlace) { setW(n); return; }
    const q = n.part ? `?part=${n.part}` : n.topic ? `?topic=${n.topic}` : '';
    location.hash = `#/legal/help${q}`;
  };
  return [w, go];
}

/* the helper's knowledge of Help as plain text, for searching on the device */
const KNOWN = (KNOW as { page: string; id: string; title: string; text: string }[]).filter((k) => k.page === 'help');
const words = (s: string): string[] => s.toLowerCase().split(/[^a-z0-9₹]+/).filter((x) => x.length > 1);
function find(q: string): { id: string; title: string; snip: string }[] {
  const ws = words(q);
  if (!ws.length) return [];
  return KNOWN.map((k) => {
    const t = k.title.toLowerCase(), x = k.text.toLowerCase();
    let score = 0;
    for (const w of ws) { if (t.includes(w)) score += 3; if (x.includes(w)) score += 1; else if (!t.includes(w)) return null; }
    const at = Math.max(0, x.indexOf(ws.find((w) => x.includes(w)) ?? ''));
    const snip = k.text.slice(Math.max(0, at - 40), at + 110).replace(/\n/g, ' ');
    return { id: k.id, title: k.title, snip: (at > 40 ? '…' : '') + snip + '…', score };
  }).filter((r): r is { id: string; title: string; snip: string; score: number } => !!r && !!r.id).sort((a, b) => b.score - a.score).slice(0, 12);
}

export function HelpCentre({ parts, inPlace, onLink }: { parts: Part[]; inPlace: boolean; onLink?: (e: React.MouseEvent) => void }) {
  const topics = useMemo(() => topicsFor(parts), [parts]);
  const byId = useMemo(() => new Map(parts.map((p) => [p.id, p])), [parts]);
  const [where, go] = useWhere(inPlace);
  const [q, setQ] = useState('');
  const found = useMemo(() => find(q), [q]);
  const topic = topics.find((t) => t.id === where.topic) ?? (where.part ? topics.find((t) => t.parts.includes(where.part)) : undefined);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!topic) return;
    const el = where.part ? document.getElementById(where.part) : head.current;
    if (el) { el.scrollIntoView({ block: 'start' }); el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); }
  }, [topic?.id, where.part]);
  const more = byId.get(MORE_HELP);

  if (topic) {
    const same = topics.filter((t) => (t.kind ?? 'topic') === (topic.kind ?? 'topic'));
    const i = same.indexOf(topic), prev = same[i - 1], next = same[i + 1];
    const showShot = topic.shot && !topic.parts.some((id) => byId.get(id)?.html.includes('help-shots/'));
    return (
      <div className="help-topic" data-help-topic={topic.id}>
        <button type="button" className="plain back" data-help-home onClick={() => go({ topic: '', part: '' })}><ArrowLeft size={18} aria-hidden="true" /> All help topics</button>
        <h2 className="help-topic-title" ref={head}><topic.Icon size={24} aria-hidden="true" /> {topic.title}</h2>
        {topic.parts.length > 1 ? <nav className="help-jump" aria-label="In this topic">{topic.parts.map((id) => <a key={id} href={'#' + id} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }}>{byId.get(id)?.title}</a>)}</nav> : null}
        <div className={'help-body' + (showShot ? ' with-shot' : '')}>
          <div className="legal-text help-parts" onClick={onLink}>
            {/* a topic with one part already says its name above, so its own heading is only for screen readers */}
            {topic.parts.map((id) => { const p = byId.get(id)!; return <section key={id} className="help-part" aria-labelledby={id}><h3 id={id} className={topic.parts.length === 1 ? 'sr' : undefined}>{p.title}</h3><div dangerouslySetInnerHTML={{ __html: p.html }} /></section>; })}
          </div>
          {showShot ? <figure className="shot help-hero"><img src={shotUrl(topic.shot + '.webp')} alt={'The ' + topic.title + ' screen'} width="360" height="720" loading="lazy" /></figure> : null}
        </div>
        <nav className="help-pager" aria-label="Other topics">
          {prev ? <button type="button" className="help-pg" onClick={() => go({ topic: prev.id, part: '' })}><ChevronLeft size={18} aria-hidden="true" /><span><small>Previous</small>{prev.title}</span></button> : <span />}
          {next ? <button type="button" className="help-pg next" onClick={() => go({ topic: next.id, part: '' })}><span><small>Next</small>{next.title}</span><ChevronRight size={18} aria-hidden="true" /></button> : null}
        </nav>
      </div>
    );
  }

  return (
    <div className="help-home">
      <p className="lead">Short answers to everyday questions, with the steps and the names of the buttons you will see.</p>
      <label className="help-search"><Search size={18} aria-hidden="true" /><span className="sr">Search help</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search help, such as backup or EMI" enterKeyHint="search" data-help-search /></label>
      {q.trim() ? <div className="help-found" aria-live="polite">
        {found.length ? <ul>{found.map((r) => <li key={r.id}><button type="button" onClick={() => go({ topic: '', part: r.id })}><strong>{r.title}</strong><small>{r.snip}</small></button></li>)}</ul>
          : <p className="soft">Nothing found for "{q.trim()}". Try another word, or ask your helper.</p>}
      </div> : <>{([['start', 'Start here', Compass], ['guide', 'Step-by-step guides', BookOpen], ['topic', 'Help topics', LifeBuoy]] as [Kind, string, LucideIcon][]).map(([k, name, Ic]) => {
        const list = topics.filter((t) => (t.kind ?? 'topic') === k);
        return list.length ? <section key={k} className="help-group" aria-labelledby={'hg-' + k} data-help-group={k}>
          <h2 id={'hg-' + k} className="help-group-title"><Ic size={20} aria-hidden="true" /> {name}</h2>
          <div className="help-cards">{list.map((t) => <button key={t.id} type="button" className={'help-card' + (k === 'guide' ? ' guide' : '')} data-help-card={t.id} onClick={() => go({ topic: t.id, part: '' })}>
            <span className="help-ic"><t.Icon size={22} aria-hidden="true" /></span><span><strong>{t.title}</strong><small>{t.line}</small></span><ChevronRight size={18} aria-hidden="true" className="help-go" />
          </button>)}</div></section> : null;
      })}</>}
      {more ? <section className="help-more legal-text" aria-labelledby="h-more" onClick={onLink}><h2 id="h-more">{more.title}</h2><div dangerouslySetInnerHTML={{ __html: more.html }} /></section> : null}
    </div>
  );
}
