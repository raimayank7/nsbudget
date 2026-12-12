import { afterEach, describe, expect, it, vi } from 'vitest';
import helper, { allowed, goodRedirect } from '../drive-helper/worker';

const SITE = 'https://budget.niveshsahayak.in';
const env = { GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' };
const post = (path: string, body: unknown, origin = SITE): Request =>
  new Request('https://nsbudget-drive.send-meet.workers.dev' + path, { method: 'POST', headers: { Origin: origin, 'content-type': 'application/json' }, body: JSON.stringify(body) });

afterEach(() => vi.unstubAllGlobals());

/* The Google Drive sign-in helper (drive-helper/worker.ts): only NSBudget's own site, only sign-in keys pass. */
describe('Drive sign-in helper', () => {
  it('answers NSBudget only', async () => {
    expect(allowed(SITE, {})).toBe(true);
    expect(allowed('https://evil.example', {})).toBe(false);
    expect(allowed('http://localhost:5173', {})).toBe(false);
    expect(allowed('http://localhost:5173', { LOCAL: '1' })).toBe(true);
    expect((await helper.fetch(post('/refresh', { refresh: 'x' }, 'https://evil.example'), env)).status).toBe(403);
  });
  it('sends Google back to the app start page only', () => {
    expect(goodRedirect(SITE + '/app/', SITE)).toBe(true);
    expect(goodRedirect('https://evil.example/app/', SITE)).toBe(false);
    expect(goodRedirect(SITE + '/app/x', SITE)).toBe(false);
  });
  it('swaps a code for keys, with the secret added here, and passes on only the keys', async () => {
    const f = vi.fn(async () => Response.json({ access_token: 'ya29.a', refresh_token: '1//r', expires_in: 3599, id_token: 'secret-id', scope: 's' }));
    vi.stubGlobal('fetch', f);
    const r = await helper.fetch(post('/code', { code: '4/abc', verifier: 'v'.repeat(64), redirect: SITE + '/app/' }), env);
    const body = await r.json();
    expect(body).toEqual({ ok: true, access: 'ya29.a', expires: 3599, refresh: '1//r' });
    const sent = new URLSearchParams(String((f.mock.calls[0] as unknown as [string, RequestInit])[1].body));
    expect(sent.get('client_secret')).toBe('secret');
    expect(sent.get('code_verifier')).toBe('v'.repeat(64));
    expect(r.headers.get('access-control-allow-origin')).toBe(SITE);
  });
  it('says "sign in again" when Google withdrew the access', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: 'invalid_grant' }, { status: 400 })));
    expect(await (await helper.fetch(post('/refresh', { refresh: '1//r' }), env)).json()).toEqual({ ok: false, why: 'again' });
  });
  it('refuses odd input and works only when set up', async () => {
    vi.stubGlobal('fetch', vi.fn());
    expect((await helper.fetch(post('/code', { code: '<script>', verifier: 'v', redirect: SITE + '/app/' }), env)).status).toBe(400);
    expect((await helper.fetch(post('/refresh', { refresh: 'x' }), { GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '' })).status).toBe(503);
  });
});
