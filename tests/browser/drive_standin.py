"""A stand-in for Google's sign-in page, the Drive sign-in helper and Google Drive, for drive_test.py and android_drive_test.py.
   It answers the real addresses through Playwright, so the app's own security rules (connect-src) are checked as they are online.
   Nothing reaches Google. Made-up data only."""
import base64, hashlib, json, re, time
from urllib.parse import parse_qs, urlencode, urlparse

HELPER = 'https://nsbudget-drive.send-meet.workers.dev'


class Standin:
    def __init__(self):
        self.files = {}          # id -> {name, parents, mime, bytes, modified, trashed}
        self.n = 0
        self.challenge = None
        self.calls = []          # (what, detail)
        self.deny = False        # the person presses Cancel on Google's page
        self.again = False       # Google says the long-lived key no longer works
        self.refresh_ok = 0
        self.tokens = set()

    # ---- helpers ----
    def _id(self):
        self.n += 1
        return 'f%d' % self.n

    def _cors(self, route, status, body, origin):
        route.fulfill(status=status, body=json.dumps(body), headers={'content-type': 'application/json', 'access-control-allow-origin': origin,
                                                                      'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type'})

    def attach(self, target):
        """target: a Playwright BrowserContext or Page."""
        target.route('https://accounts.google.com/**', self.google)
        target.route(HELPER + '/**', self.helper)
        target.route('https://www.googleapis.com/**', self.drive)

    # ---- Google's sign-in page ----
    def google(self, route):
        u = urlparse(route.request.url)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        self.calls.append(('auth', q))
        self.challenge = q.get('code_challenge')
        back = q['redirect_uri'] + '?' + urlencode({'error': 'access_denied', 'state': q['state']} if self.deny else {'code': '4/test-code-1', 'state': q['state'], 'scope': q.get('scope', '')})
        html = '<!doctype html><title>Google stand-in</title><p>Signing in…</p><script>setTimeout(function(){location.replace(%s)},300)</script>' % json.dumps(back)
        route.fulfill(status=200, body=html, headers={'content-type': 'text/html'})

    # ---- the Cloudflare helper ----
    def helper(self, route):
        req = route.request
        origin = req.headers.get('origin', '')
        if req.method == 'OPTIONS':
            route.fulfill(status=204, headers={'access-control-allow-origin': origin, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type'})
            return
        path = urlparse(req.url).path
        m = json.loads(req.post_data or '{}')
        self.calls.append(('helper' + path, m))
        if path == '/code':
            v = m.get('verifier', '')
            good = base64.urlsafe_b64encode(hashlib.sha256(v.encode()).digest()).decode().rstrip('=') == self.challenge
            if not good or m.get('code') != '4/test-code-1' or not str(m.get('redirect', '')).endswith('/app/'):
                return self._cors(route, 400, {'ok': False, 'why': 'google'}, origin)
            t = 'ya29.test-%d' % len(self.tokens)
            self.tokens.add(t)
            return self._cors(route, 200, {'ok': True, 'access': t, 'refresh': '1//test-refresh', 'expires': 3600}, origin)
        if path == '/refresh':
            if self.again or m.get('refresh') != '1//test-refresh':
                return self._cors(route, 400, {'ok': False, 'why': 'again'}, origin)
            self.refresh_ok += 1
            t = 'ya29.test-%d' % len(self.tokens)
            self.tokens.add(t)
            return self._cors(route, 200, {'ok': True, 'access': t, 'expires': 3600}, origin)
        if path == '/revoke':
            return self._cors(route, 200, {'ok': True}, origin)
        return self._cors(route, 404, {'ok': False}, origin)

    # ---- Google Drive ----
    def drive(self, route):
        req = route.request
        origin = req.headers.get('origin', '')
        hdr = {'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST, PATCH, DELETE',
               'access-control-allow-headers': 'authorization, content-type'}
        if req.method == 'OPTIONS':
            return route.fulfill(status=204, headers=hdr)
        if req.headers.get('authorization', '').replace('Bearer ', '') not in self.tokens:
            return route.fulfill(status=401, body='{"error":{"code":401}}', headers={**hdr, 'content-type': 'application/json'})
        u = urlparse(req.url)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        path = u.path
        self.calls.append(('drive', req.method + ' ' + path + ('?' + q.get('q', '') if 'q' in q else '')))
        jh = {**hdr, 'content-type': 'application/json'}
        now = time.strftime('%Y-%m-%dT%H:%M:%S.000Z', time.gmtime())
        m = re.fullmatch(r'/drive/v3/files/([^/]+)', path)
        if path == '/drive/v3/files' and req.method == 'GET':
            return route.fulfill(status=200, body=json.dumps({'files': [self._meta(i) for i in self._query(q.get('q', ''))]}), headers=jh)
        if path == '/drive/v3/files' and req.method == 'POST':
            meta = json.loads(req.post_data or '{}')
            i = self._id()
            self.files[i] = {'name': meta['name'], 'parents': meta.get('parents', []), 'mime': meta.get('mimeType', ''), 'bytes': b'', 'modified': now, 'trashed': False}
            return route.fulfill(status=200, body=json.dumps({'id': i}), headers=jh)
        if m and req.method == 'GET':
            f = self.files.get(m[1])
            if not f:
                return route.fulfill(status=404, body='{}', headers=jh)
            if q.get('alt') == 'media':
                return route.fulfill(status=200, body=f['bytes'], headers={**hdr, 'content-type': 'application/octet-stream'})
            return route.fulfill(status=200, body=json.dumps({'id': m[1], 'trashed': f['trashed']}), headers=jh)
        if m and req.method == 'DELETE':
            self.files.pop(m[1], None)
            return route.fulfill(status=204, headers=hdr)
        um = re.fullmatch(r'/upload/drive/v3/files(?:/([^/]+))?', path)
        if um and q.get('uploadType') == 'multipart':
            meta, data = self._multipart(req)
            if req.method == 'POST':
                i = self._id()
                self.files[i] = {'name': meta['name'], 'parents': meta.get('parents', []), 'mime': meta.get('mimeType', ''), 'bytes': data, 'modified': now, 'trashed': False}
            else:
                i = um[1]
                self.files[i].update(bytes=data, modified=now)
            return route.fulfill(status=200, body=json.dumps({'id': i, 'size': str(len(data)), 'modifiedTime': now}), headers=jh)
        return route.fulfill(status=400, body='{}', headers=jh)

    def _meta(self, i):
        f = self.files[i]
        return {'id': i, 'name': f['name'], 'modifiedTime': f['modified'], 'size': str(len(f['bytes']))}

    def _query(self, q):
        out = []
        for i, f in self.files.items():
            if 'trashed = false' in q and f['trashed']:
                continue
            n = re.search(r"name = '([^']*)'", q)
            if n and f['name'] != n[1]:
                continue
            p = re.search(r"'([^']*)' in parents", q)
            if p and p[1] not in f['parents']:
                continue
            if "mimeType = 'application/vnd.google-apps.folder'" in q and f['mime'] != 'application/vnd.google-apps.folder':
                continue
            out.append(i)
        return out

    def _multipart(self, req):
        ct = req.headers.get('content-type', '')
        cut = re.search(r'boundary=(\S+)', ct)[1].encode()
        body = req.post_data_buffer
        parts = body.split(b'--' + cut)
        meta = json.loads(parts[1].split(b'\r\n\r\n', 1)[1].rstrip(b'\r\n'))
        data = parts[2].split(b'\r\n\r\n', 1)[1]
        if data.endswith(b'\r\n'):
            data = data[:-2]
        return meta, data

    # ---- for the checks ----
    def backups(self):
        folders = [i for i, f in self.files.items() if f['mime'] == 'application/vnd.google-apps.folder']
        return sorted(f['name'] for f in self.files.values() if f['parents'] and f['parents'][0] in folders)

    def folder_names(self):
        return [f['name'] for f in self.files.values() if f['mime'] == 'application/vnd.google-apps.folder']
