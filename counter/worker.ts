/* NSBudget user counter (owner 11 Dec 2026: "app users"). The installed app sends, with no ID:
   POST /install  once ever per install  -> people using NSBudget (total)
   POST /open     once a day per install -> people who used it that day
   GET  /total    the total, for the home page (shown there once it passes 10,000)
   GET  /stats    totals for the owner: users, today, last 7 and 30 days of daily users
   Only budget.niveshsahayak.in may send (and localhost for tests when LOCAL is set). One Durable Object keeps the numbers:
   the total and one count per day (the last 400 days). Nothing about anyone is stored or logged; an internet address is only
   used, as a one-way hash in memory, to stop one address adding more than a few a day. */
import { DurableObject } from 'cloudflare:workers';

type Env = { TALLY: DurableObjectNamespace<Tally>; LOCAL?: string };
const SITE = 'https://budget.niveshsahayak.in';
const day = (d = new Date()): string => d.toISOString().slice(0, 10);

export class Tally extends DurableObject<Env> {
  private seen = new Map<string, number>();
  private on = '';
  private limited(who: string, kind: string, max: number): boolean {
    if (this.on !== day()) { this.on = day(); this.seen.clear(); }
    const k = kind + who, n = (this.seen.get(k) ?? 0) + 1;
    this.seen.set(k, n);
    return n > max;
  }
  private async since(): Promise<string> {
    let s = await this.ctx.storage.get<string>('since');
    if (!s) { s = day(); await this.ctx.storage.put('since', s); }
    return s;
  }
  async total(): Promise<{ n: number; since: string }> {
    return { n: (await this.ctx.storage.get<number>('users')) ?? 0, since: await this.since() };
  }
  async install(who: string): Promise<{ ok: boolean }> {
    if (this.limited(who, 'i', 5)) return { ok: false };
    await this.ctx.storage.put('users', ((await this.ctx.storage.get<number>('users')) ?? 0) + 1);
    await this.since();
    return { ok: true };
  }
  async open(who: string): Promise<{ ok: boolean }> {
    if (this.limited(who, 'o', 30)) return { ok: false };
    const k = 'd:' + day();
    await this.ctx.storage.put(k, ((await this.ctx.storage.get<number>(k)) ?? 0) + 1);
    /* keep the last 400 days only */
    const old = 'd:' + day(new Date(Date.now() - 400 * 864e5));
    const gone = await this.ctx.storage.list<number>({ prefix: 'd:', end: old });
    if (gone.size) await this.ctx.storage.delete([...gone.keys()]);
    return { ok: true };
  }
  async stats(): Promise<Record<string, unknown>> {
    const days = await this.ctx.storage.list<number>({ prefix: 'd:' });
    const per = (n: number): number => { let s = 0; for (let i = 0; i < n; i++) s += days.get('d:' + day(new Date(Date.now() - i * 864e5))) ?? 0; return s; };
    const last30: Record<string, number> = {};
    for (let i = 29; i >= 0; i--) { const d = day(new Date(Date.now() - i * 864e5)); last30[d] = days.get('d:' + d) ?? 0; }
    return { ...(await this.total()), usersToday: per(1), openDaysLast7: per(7), openDaysLast30: per(30), byDay: last30,
      note: 'users = installs that started NSBudget; usersToday = installs opened today; openDays = installs x days opened' };
  }
}

const allowed = (origin: string, env: Env): boolean => origin === SITE || (!!env.LOCAL && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('Origin') ?? '';
    const cors: Record<string, string> = allowed(origin, env) ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin' } : {};
    if (req.method === 'OPTIONS') return new Response(null, { status: allowed(origin, env) ? 204 : 403, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400' } });
    const path = new URL(req.url).pathname;
    const stub = env.TALLY.get(env.TALLY.idFromName('home'));
    const json = (o: unknown, status = 200): Response => new Response(JSON.stringify(o, null, 1), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    if (req.method === 'GET' && path === '/total') return json(await stub.total());
    if (req.method === 'GET' && path === '/stats') return json(await stub.stats());
    if (req.method === 'POST' && (path === '/install' || path === '/open')) {
      if (!allowed(origin, env)) return json({ error: 'not allowed' }, 403);
      const ip = req.headers.get('CF-Connecting-IP') ?? '';
      const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('nsb-count|' + ip)))).slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
      return json(path === '/install' ? await stub.install(h) : await stub.open(h));
    }
    return json({ error: 'not found' }, 404);
  },
};
