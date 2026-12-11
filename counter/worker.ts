/* NSBudget visit counter (owner 11 Dec 2026). POST /hit adds one visit and returns the total; GET /total returns it.
   Only the home page of budget.niveshsahayak.in may call it (and localhost for tests when LOCAL is set). One Durable Object
   holds two numbers: the total and the day it started. Nothing else is stored or logged. A browser sends at most one hit a
   day (the page remembers it); on top of that each internet address may add at most 30 a day, kept only in memory. */
import { DurableObject } from 'cloudflare:workers';

type Env = { TALLY: DurableObjectNamespace<Tally>; LOCAL?: string };
const SITE = 'https://budget.niveshsahayak.in';

export class Tally extends DurableObject<Env> {
  private seen = new Map<string, number>();
  private day = '';
  async read(): Promise<{ n: number; since: string }> {
    const n = (await this.ctx.storage.get<number>('n')) ?? 0;
    let since = (await this.ctx.storage.get<string>('since')) ?? '';
    if (!since) { since = new Date().toISOString().slice(0, 10); await this.ctx.storage.put('since', since); }
    return { n, since };
  }
  async hit(who: string): Promise<{ n: number; since: string; counted: boolean }> {
    const today = new Date().toISOString().slice(0, 10);
    if (today !== this.day) { this.day = today; this.seen.clear(); }
    const k = (this.seen.get(who) ?? 0) + 1;
    this.seen.set(who, k);
    const cur = await this.read();
    if (k > 30) return { ...cur, counted: false };
    const n = cur.n + 1;
    await this.ctx.storage.put('n', n);
    return { n, since: cur.since, counted: true };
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
    const json = (o: unknown, status = 200): Response => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    if (req.method === 'GET' && path === '/total') return json(await stub.read());
    if (req.method === 'POST' && path === '/hit') {
      if (!allowed(origin, env)) return json({ error: 'not allowed' }, 403);
      /* the address only decides the in-memory limit for today; a one-way hash of it, never stored */
      const ip = req.headers.get('CF-Connecting-IP') ?? '';
      const h = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('nsb-count|' + ip)))).slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
      return json(await stub.hit(h));
    }
    return json({ error: 'not found' }, 404);
  },
};
