/* NSBudget pairing helper (Cloudflare Worker). See lobby.ts for what it does. It writes no logs and stores nothing. */
import { DurableObject } from 'cloudflare:workers';
import { Lobby, type Why } from './lobby';

type Env = { LOBBY: DurableObjectNamespace<LobbyRoom>; LOCAL?: string };
const SITES = ['https://budget.niveshsahayak.in', 'https://pc.niveshsahayak.in'];
const MAX_BODY = 2500;
const STATUS: Record<Why, number> = { bad: 400, code: 404, gone: 404, busy: 429 };

/* LOCAL is set only for testing on one PC. It is never set online. */
function allowed(origin: string, env: Env): boolean {
  return SITES.includes(origin) || (env.LOCAL === '1' && /^http:\/\/localhost:\d+$/.test(origin));
}

/* One home or office usually shares the first half of an IPv6 address. */
function addressOf(req: Request): string {
  const ip = req.headers.get('CF-Connecting-IP') ?? 'none';
  if (!ip.includes(':')) return ip;
  /* '::' stands for a run of zero groups: put them back, or the first four would take in groups of the device's own half */
  const [head = '', tail] = ip.split('::');
  const a = head ? head.split(':') : [];
  const b = tail ? tail.split(':') : [];
  return [...a, ...Array<string>(tail === undefined ? 0 : Math.max(0, 8 - a.length - b.length)).fill('0'), ...b].slice(0, 4).join(':');
}

export class LobbyRoom extends DurableObject<Env> {
  private lobby = new Lobby();
  private timer: ReturnType<typeof setInterval> | undefined;

  /* Closes old codes on time, and forgets the counts when their ten minutes are over. */
  private watch(): void {
    this.timer ??= setInterval(() => {
      this.lobby.tidy();
      if (!this.lobby.busy) {
        clearInterval(this.timer);
        this.timer = undefined;
      }
    }, 5000);
  }

  override async fetch(req: Request): Promise<Response> {
    const path = new URL(req.url).pathname;
    const ip = addressOf(req);
    this.watch();
    if (path === '/open') return this.open(ip);
    let m: unknown;
    try {
      m = JSON.parse(await req.text());
    } catch {
      return Response.json({ ok: false, why: 'bad' }, { status: 400 });
    }
    const body = Object(m) as Record<string, unknown>;
    const r = path === '/join' ? this.lobby.join(ip, body) : path === '/answer' ? this.lobby.answer(ip, body) : path === '/back' ? this.lobby.back(ip, body) : this.lobby.scan(ip, body);
    return Response.json(r, { status: r.ok ? 200 : STATUS[r.why] });
  }

  /* The computer keeps this connection open while it shows its code. It may send one message. */
  private open(ip: string): Response {
    const { 0: client, 1: server } = new WebSocketPair();
    server.accept();
    let stop: (() => void) | null = null;
    let asked = false;
    const shut = (code: number, why: string): void => {
      try {
        server.close(code, why);
      } catch { /* already closed */ }
    };
    const late = setTimeout(() => {
      if (!asked) shut(1008, 'bad');
    }, 5000);
    server.addEventListener('message', (e) => {
      if (asked || typeof e.data !== 'string' || e.data.length > MAX_BODY) return shut(1008, 'bad');
      asked = true;
      let m: unknown;
      try {
        m = JSON.parse(e.data);
      } catch {
        return shut(1008, 'bad');
      }
      const r = this.lobby.open(ip, Object(m) as Record<string, unknown>, (x) => server.send(JSON.stringify(x)), () => shut(1000, 'done'));
      if (r.ok) {
        stop = r.stop;
        /* the timer may have stopped between the request and this message, while nothing was kept */
        this.watch();
      }
      else shut(1008, r.why);
    });
    const gone = (): void => {
      clearTimeout(late);
      stop?.();
      shut(1000, 'done');
    };
    server.addEventListener('close', gone);
    server.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('Origin') ?? '';
    const path = new URL(req.url).pathname;
    if (!allowed(origin, env)) return new Response('NSBudget pairing helper', { status: 403 });
    const out = (r: Response): Response => {
      const h = new Headers(r.headers);
      h.set('Access-Control-Allow-Origin', origin);
      h.set('Vary', 'Origin');
      h.set('Cache-Control', 'no-store');
      return new Response(r.body, { status: r.status, headers: h });
    };
    const lobby = env.LOBBY.get(env.LOBBY.idFromName('lobby'));
    if (path === '/open' && req.headers.get('Upgrade') === 'websocket') return lobby.fetch(req);
    /* Sent as plain text, so the browser does not need to ask first. */
    if (req.method !== 'POST' || !['/join', '/answer', '/scan', '/back'].includes(path)) return out(new Response('Not found', { status: 404 }));
    if (Number(req.headers.get('Content-Length') ?? MAX_BODY + 1) > MAX_BODY) return out(Response.json({ ok: false, why: 'bad' }, { status: 413 }));
    return out(await lobby.fetch(req));
  },
} satisfies ExportedHandler<Env>;
