/* Saves the app's own files so it opens offline. It never touches the budget. */
const NAME = '__NAME__';
const VERSION = '__VERSION__';
const FILES = /*FILES*/[];
const CACHE = NAME + '-' + VERSION;
const OCR = '__OCR__';
const HOME = 'index.html';
const url = (f) => new URL(f, self.registration.scope).href;

async function hash(buffer) {
  const d = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('');
}

async function saveAll() {
  const cache = await caches.open(CACHE);
  const list = FILES.slice();
  const worker = async () => {
    for (let item = list.shift(); item; item = list.shift()) {
      const [file, want] = item;
      /* The page itself is asked for by its folder address, because some hosts redirect index.html. */
      const r = await fetch(file === HOME ? url('./') : url(file), { cache: 'no-store' });
      if (!r.ok) throw new Error('Could not download ' + file);
      const body = await r.arrayBuffer();
      if ((await hash(body)) !== want) throw new Error('Wrong file: ' + file);
      await cache.put(url(file), new Response(body, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } }));
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
}

async function checkAll() {
  const cache = await caches.open(CACHE);
  for (const [file, want] of FILES) {
    const r = await cache.match(url(file));
    if (!r || (await hash(await r.arrayBuffer())) !== want) return false;
  }
  return FILES.length > 0;
}

self.addEventListener('install', (e) => {
  e.waitUntil(saveAll().catch(async (err) => {
    await caches.delete(CACHE);
    throw err;
  }));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith(NAME + '-') && key !== CACHE) await caches.delete(key);
    for (const key of await caches.keys()) if (key.startsWith('wardrobe-') && key !== 'wardrobe-' + CACHE) await caches.delete(key);
    if (await caches.has('ocr-' + NAME)) {
      const ocr = await caches.open('ocr-' + NAME);
      for (const q of await ocr.keys()) if (!q.url.endsWith('?v=' + OCR)) await ocr.delete(q);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'use-update') self.skipWaiting();
  if (e.data === 'check') e.waitUntil(checkAll().then((ready) => e.ports[0]?.postMessage({ ready, version: VERSION, files: FILES.length })));
});

self.addEventListener('fetch', (e) => {
  const r = e.request;
  /* Share › NSBudget from another app (owner 6 Dec 2026): the text or photo is kept for the new entry, which opens filled */
  if (r.method === 'POST' && r.url.split(/[?#]/)[0] === url('share')) {
    e.respondWith((async () => {
      const form = await r.formData();
      const keep = await caches.open('share-' + NAME);
      /* only what an entry can use: short text, and a picture or PDF up to 15 MB. Nothing is saved; the entry opens to be checked. */
      const text = [form.get('title'), form.get('text'), form.get('url')].filter((x) => typeof x === 'string' && x).join(' ').slice(0, 2000);
      const got = form.get('photo');
      const photo = got && typeof got !== 'string' && /^(image\/|application\/pdf$)/.test(got.type) && got.size <= 15 * 1024 * 1024 ? got : null;
      /* an earlier share that was never opened must not be mixed into this one */
      if (photo || text) { await keep.delete(url('shared-photo')); await keep.delete(url('shared-text')); }
      if (photo) await keep.put(url('shared-photo'), new Response(photo, { headers: { 'Content-Type': photo.type || 'image/jpeg', 'X-Name': encodeURIComponent(photo.name || 'photo.jpg') } }));
      else if (text) await keep.put(url('shared-text'), new Response(text));
      return Response.redirect(url('./#/new?tab=spend&shared=1'), 303);
    })());
    return;
  }
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const asked = r.url.split(/[?#]/)[0];
    /* bill photo reading (ocr/, about 7 MB): not part of the app download; kept the first time it is used, across app updates
       until the reader's files themselves change. A full storage never fails a download that worked. */
    if (asked.startsWith(url('ocr/'))) {
      const keep = await caches.open('ocr-' + NAME);
      const key = asked + '?v=' + OCR;
      const hit = await keep.match(key);
      if (hit) return hit;
      const got = await fetch(r);
      if (got.ok) await keep.put(key, got.clone()).catch(() => undefined);
      return got;
    }
    /* outfit and place pictures: not part of the app download (scripts/offline.ts WARDROBE); kept the first time one is shown */
    if (/\/(helpers\/((gullu|nidhi)-[a-z]+-[a-z]+|place-(?!kerala\.)[a-z]+)|help-shots\/opt-[a-z]+)\.webp$/.test(asked)) {
      const keep = await caches.open('wardrobe-' + CACHE);   /* per version: a redrawn picture is fetched again after an update */
      const hit = await keep.match(asked);
      if (hit) return hit;
      const got = await fetch(r);
      if (got.ok) await keep.put(asked, got.clone()).catch(() => undefined);
      return got;
    }
    /* the helpers' videos (helpers/video/: WebM, and on iPhone and Safari the stacked MP4): not part of the app download; kept the
       first time one is shown. A video asks for byte ranges: Safari plays only a part answer (206), so the asked part is cut out of
       the kept file; other browsers accept the whole file too. */
    if (asked.includes('/helpers/video/')) {
      const keep = await caches.open('video-' + NAME);
      /* the address carries the file's fingerprint (?v=), so a changed video is fetched again */
      let hit = await keep.match(r.url);
      if (!hit) {
        const got = await fetch(r.url);
        if (!got.ok || got.status !== 200) return got;
        await keep.put(r.url, got.clone()).catch(() => undefined);
        hit = got;
      }
      return part(hit, r.headers.get('range'));
    }
    const cache = await caches.open(CACHE);
    /* every page address opens the app, except the licences and the demo with made-up entries (demo.html, 17 Dec 2026) */
    const file = r.mode === 'navigate' && asked !== url('licences.txt') && asked !== url('demo.html') ? url(HOME) : asked;
    return (await cache.match(file)) || fetch(r);
  })());
});

/* the asked byte range of a kept video ("bytes=0-" or "bytes=100-200"), as a 206 answer; the whole file when no range was asked */
async function part(res, range) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(range || '');
  if (!m) return res;
  const blob = await res.blob();
  /* 'bytes=-N' is the last N bytes: then N is a length, not where to stop */
  const end = Math.min(m[1] && m[2] ? +m[2] : blob.size - 1, blob.size - 1);
  const start = m[1] ? +m[1] : Math.max(0, blob.size - +m[2]);
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${blob.size}` } });
  return new Response(blob.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': res.headers.get('Content-Type') || 'video/mp4', 'Content-Range': `bytes ${start}-${end}/${blob.size}`,
    'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}

/* Bill reminders while NSBudget is closed (work list E17, 9 Dec 2026; installed app on Android only, where the browser offers
   periodic background sync). The app, while open, leaves a short list of the next days' bills in the cache 'remind-<name>';
   this worker never opens the budget itself. Each reminder is shown once, on its day. */
async function remindNow() {
  const keep = await caches.open('remind-' + NAME);
  const got = await keep.match(url('remind-list'));
  if (!got) return;
  const { items = [], plain = false } = await got.json();
  const shownRes = await keep.match(url('remind-shown'));
  const shown = shownRes ? await shownRes.json() : [];
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const due = items.filter((x) => x.date === today && !shown.includes(x.key));
  if (!due.length) return;
  const body = plain ? (due.length === 1 ? 'A payment is due today. Open NSBudget to see it.' : due.length + ' payments are due today. Open NSBudget to see them.') : due.map((x) => x.text).join('\n');
  await self.registration.showNotification(due.length === 1 && !plain ? 'Due today: ' + due[0].title : 'NSBudget: due today', { body, tag: 'nsb-due-' + today, icon: url('icon-192.png'), badge: url('icon-192.png'), data: { to: './#/bills' } });
  await keep.put(url('remind-shown'), new Response(JSON.stringify([...shown, ...due.map((x) => x.key)].slice(-200))));
}
self.addEventListener('periodicsync', (e) => { if (e.tag === 'nsb-bills') e.waitUntil(remindNow().catch(() => undefined)); });
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = all.find((c) => c.url.startsWith(self.registration.scope));
    if (open) { await open.focus(); open.navigate?.(url(e.notification.data?.to || './')); return; }
    await self.clients.openWindow(url(e.notification.data?.to || './'));
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'remind-test') e.waitUntil(remindNow().catch(() => undefined)); });
