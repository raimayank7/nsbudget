/* NSBudget Google Drive sign-in helper (Cloudflare Worker).

   Why it exists: Google gives a web page a Drive permission for one hour only, and renewing it needs a secret that must not be in
   the page. This helper keeps that secret and does three things, nothing else:
     POST /code     {code, verifier, redirect}  -> asks Google for the keys after the person signs in
     POST /refresh  {refresh}                   -> asks Google for a fresh one-hour key
     POST /revoke   {token}                     -> tells Google to forget the keys (Stop Drive backup)
   The budget and its backups never pass through here: the app sends them straight to Google Drive. Nothing is stored and nothing
   is logged. Only NSBudget's own website may use it. */

type Env = { GOOGLE_CLIENT_ID: string; GOOGLE_CLIENT_SECRET: string; LOCAL?: string };

const SITES = ['https://budget.niveshsahayak.in'];
const TOKEN = 'https://oauth2.googleapis.com/token';
const REVOKE = 'https://oauth2.googleapis.com/revoke';
const MAX_BODY = 4000;

/* LOCAL is set only for testing on one PC. It is never set online. */
export function allowed(origin: string, env: Pick<Env, 'LOCAL'>): boolean {
  return SITES.includes(origin) || (env.LOCAL === '1' && /^http:\/\/localhost:\d+$/.test(origin));
}

/* The only address Google may send the person back to: the app's own start page. */
export function goodRedirect(redirect: unknown, origin: string): boolean {
  return typeof redirect === 'string' && redirect === origin + '/app/';
}

const str = (v: unknown, max: number): v is string => typeof v === 'string' && v.length > 0 && v.length <= max && /^[\w.\-~/+=]+$/.test(v);

function answer(body: unknown, status: number, origin: string): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'access-control-allow-origin': origin, 'cache-control': 'no-store', vary: 'Origin' } });
}

async function google(url: string, form: Record<string, string>): Promise<{ status: number; body: Record<string, unknown> }> {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form) });
  let body: Record<string, unknown> = {};
  try { body = Object(await r.json()) as Record<string, unknown>; } catch { /* Google sent no JSON (revoke) */ }
  return { status: r.status, body };
}

/* Passes on only what the app needs: never Google's id_token or anything else. */
function keys(b: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { access: b.access_token, expires: Number(b.expires_in) || 3600 };
  if (typeof b.refresh_token === 'string') out.refresh = b.refresh_token;
  return out;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('Origin') ?? '';
    if (!allowed(origin, env)) return new Response('Not allowed', { status: 403 });
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400', vary: 'Origin' } });
    }
    if (req.method !== 'POST') return answer({ ok: false, why: 'bad' }, 405, origin);
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return answer({ ok: false, why: 'setup' }, 503, origin);
    const text = await req.text();
    if (text.length > MAX_BODY) return answer({ ok: false, why: 'bad' }, 400, origin);
    let m: Record<string, unknown>;
    try { m = Object(JSON.parse(text)) as Record<string, unknown>; } catch { return answer({ ok: false, why: 'bad' }, 400, origin); }
    const path = new URL(req.url).pathname;
    const id = { client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET };

    if (path === '/code') {
      if (!str(m.code, 600) || !str(m.verifier, 200) || !goodRedirect(m.redirect, origin)) return answer({ ok: false, why: 'bad' }, 400, origin);
      const g = await google(TOKEN, { ...id, grant_type: 'authorization_code', code: m.code, code_verifier: m.verifier, redirect_uri: m.redirect as string });
      if (g.status !== 200 || typeof g.body.access_token !== 'string') return answer({ ok: false, why: 'google' }, 400, origin);
      return answer({ ok: true, ...keys(g.body) }, 200, origin);
    }
    if (path === '/refresh') {
      if (!str(m.refresh, 600)) return answer({ ok: false, why: 'bad' }, 400, origin);
      const g = await google(TOKEN, { ...id, grant_type: 'refresh_token', refresh_token: m.refresh });
      /* invalid_grant: the person removed NSBudget's access in their Google account, or it ran out. They must sign in again. */
      if (g.status !== 200 || typeof g.body.access_token !== 'string') return answer({ ok: false, why: g.body.error === 'invalid_grant' ? 'again' : 'google' }, 400, origin);
      return answer({ ok: true, ...keys(g.body) }, 200, origin);
    }
    if (path === '/revoke') {
      if (!str(m.token, 600)) return answer({ ok: false, why: 'bad' }, 400, origin);
      const g = await google(REVOKE, { token: m.token });
      return answer({ ok: g.status === 200 }, 200, origin);
    }
    return answer({ ok: false, why: 'bad' }, 404, origin);
  },
};
