/* Introduces a computer and a phone to each other. It is told only how the two can find each other on their own network, never
   anything from a budget. Nothing is written down: everything here is in memory, for about two minutes, and works once. */
export const ROOM_MS = 120_000;
/* After a phone has typed the six digits, it has this long to answer. */
export const ANSWER_MS = 60_000;
const WINDOW_MS = 600_000;
const MAX_ROOMS = 500;
/* For each internet address, in ten minutes. Several people can share one address. */
export const LIMIT = { open: 30, wrong: 8, other: 60 };
/* For everyone together, so that many addresses cannot try every number. Scanning still works after this. */
export const ALL_WRONG = 400;

const CODE = /^NSB1\.[A-Za-z0-9_-]{20,895}$/;
const ROOM = /^[0-9a-f]{32}$/;
const DIGITS = /^\d{6}$/;
const BOX = /^[A-Za-z0-9_-]{40,1300}$/;

export type ToComputer = { t: 'code'; digits: string; seconds: number } | { t: 'back'; seconds: number } | { t: 'joined' } | { t: 'answer'; answer: string } | { t: 'scan'; box: string };
export type Why = 'bad' | 'busy' | 'code' | 'gone';
export type Result = { ok: true; offer?: string; ticket?: string; box?: string } | { ok: false; why: Why };
/* back: a come-back note (owner 11 Dec 2026): a trusted phone that lost its connection while its screen was off picks up the
   computer's new code here by itself when it wakes. The note is locked with the secret the two devices share: the helper sees
   only a room name and a locked box, as for a scan. It has no digits and takes no reply. */
type Room = { digits: string; room: string; offer: string; back?: string; end: number; ticket: string; send(m: ToComputer): void; close(): void };

const no = (why: Why): Result => ({ ok: false, why });
const isText = (v: unknown, re: RegExp): v is string => typeof v === 'string' && re.test(v);

/* Evenly chosen: no number is more likely than another. */
export function newDigits(): string {
  const n = new Uint32Array(1);
  do crypto.getRandomValues(n); while (n[0]! >= 4_294_000_000);
  return String(n[0]! % 1_000_000).padStart(6, '0');
}
const newTicket = (): string => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

export class Lobby {
  private rooms = new Set<Room>();
  private counts = new Map<string, { n: number; end: number }>();

  constructor(private now: () => number = Date.now, private digits: () => string = newDigits) {}

  /* True while anything is still kept, including the counts for the limits. */
  get busy(): boolean {
    return this.rooms.size + this.counts.size > 0;
  }

  private over(key: string, most: number, add = true): boolean {
    const t = this.now();
    let c = this.counts.get(key);
    if (c && c.end <= t) c = undefined;
    if (c && c.n >= most) return true;
    if (add) this.counts.set(key, c ? { ...c, n: c.n + 1 } : { n: 1, end: t + WINDOW_MS });
    return false;
  }

  /* Forgets everything that has expired. */
  tidy(): void {
    const t = this.now();
    for (const r of [...this.rooms]) if (r.end <= t) this.remove(r);
    for (const [k, c] of this.counts) if (c.end <= t) this.counts.delete(k);
  }

  private remove(r: Room): void {
    if (this.rooms.delete(r)) r.close();
  }

  private find(f: (r: Room) => boolean): Room | undefined {
    this.tidy();
    return [...this.rooms].find(f);
  }

  /* A computer shows a new code. Returns a way to stop it. */
  open(ip: string, m: { room?: unknown; offer?: unknown; back?: unknown }, send: Room['send'], close: Room['close']): { ok: true; stop(): void } | { ok: false; why: Why } {
    this.tidy();
    if (this.over('open ' + ip, LIMIT.open) || this.rooms.size >= MAX_ROOMS) return { ok: false, why: 'busy' };
    if (m.back !== undefined) {
      if (!isText(m.room, ROOM) || !isText(m.back, BOX) || [...this.rooms].some((x) => x.room === m.room)) return { ok: false, why: 'bad' };
      const b: Room = { digits: '', room: m.room, offer: '', back: m.back, end: this.now() + ROOM_MS, ticket: '', send, close };
      this.rooms.add(b);
      send({ t: 'back', seconds: ROOM_MS / 1000 });
      return { ok: true, stop: () => void this.rooms.delete(b) };
    }
    if (!isText(m.room, ROOM) || !isText(m.offer, CODE) || [...this.rooms].some((r) => r.room === m.room)) return { ok: false, why: 'bad' };
    let digits = this.digits();
    while ([...this.rooms].some((r) => r.digits === digits)) digits = this.digits();
    const r: Room = { digits, room: m.room, offer: m.offer, end: this.now() + ROOM_MS, ticket: '', send, close };
    this.rooms.add(r);
    send({ t: 'code', digits, seconds: ROOM_MS / 1000 });
    return { ok: true, stop: () => void this.rooms.delete(r) };
  }

  /* A trusted phone fetches its come-back note. It can ask again (it may be waking up slowly); the note ends on time. */
  back(ip: string, m: { room?: unknown }): Result {
    if (!isText(m.room, ROOM)) return no('bad');
    if (this.over('other ' + ip, LIMIT.other)) return no('busy');
    const r = this.find((x) => x.back !== undefined && x.room === m.room);
    return r ? { ok: true, box: r.back } : no('gone');
  }

  /* A phone typed the six digits. They work once. */
  join(ip: string, m: { digits?: unknown }): Result {
    if (!isText(m.digits, DIGITS)) return no('bad');
    if (this.over('wrong ' + ip, LIMIT.wrong, false) || this.over('wrong', ALL_WRONG, false) || this.over('other ' + ip, LIMIT.other)) return no('busy');
    const r = this.find((x) => x.digits === m.digits && !x.ticket);
    if (!r) {
      this.over('wrong ' + ip, LIMIT.wrong);
      this.over('wrong', ALL_WRONG);
      return no('code');
    }
    r.ticket = newTicket();
    r.end = this.now() + ANSWER_MS;
    r.send({ t: 'joined' });
    return { ok: true, offer: r.offer, ticket: r.ticket };
  }

  /* Only the phone that typed the digits has the ticket. */
  answer(ip: string, m: { ticket?: unknown; answer?: unknown }): Result {
    if (!isText(m.ticket, ROOM) || !isText(m.answer, CODE)) return no('bad');
    return this.give(ip, (r) => r.ticket === m.ticket, { t: 'answer', answer: m.answer });
  }

  /* Only a phone that scanned the code knows the room. Its answer is encrypted with a key that is only in the code. */
  scan(ip: string, m: { room?: unknown; box?: unknown }): Result {
    if (!isText(m.room, ROOM) || !isText(m.box, BOX)) return no('bad');
    return this.give(ip, (r) => r.back === undefined && r.room === m.room, { t: 'scan', box: m.box });
  }

  private give(ip: string, which: (r: Room) => boolean, m: ToComputer): Result {
    if (this.over('other ' + ip, LIMIT.other)) return no('busy');
    const r = this.find(which);
    if (!r) return no('gone');
    r.send(m);
    this.remove(r);
    return { ok: true };
  }
}
