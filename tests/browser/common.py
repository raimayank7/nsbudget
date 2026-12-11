"""Shared parts for the browser tests. Made-up data only. Uses real Chrome and Edge on this PC."""
import sys
import http.server, os, shutil, socket, subprocess, tempfile, threading, time
from playwright.sync_api import sync_playwright, Browser, BrowserType

# The forms keep less-used fields under More (11 Dec 2026). Most tests use those fields, so every test window starts with the
# app's own remembered choice "keep More open" (set only when nothing is remembered yet). easy_forms_test and help_shots turn it
# off to see the forms as a new person does.
KEEP_MORE = "try{['entry','bill','account','budget'].forEach(function(n){var k='nsbudget-more-'+n;if(localStorage.getItem(k)===null)localStorage.setItem(k,'1')})}catch(e){}"
_new_context, _new_page, _persistent = Browser.new_context, Browser.new_page, BrowserType.launch_persistent_context


def _ctx(c):
    c.add_init_script(KEEP_MORE)
    return c


Browser.new_context = lambda self, *a, **k: _ctx(_new_context(self, *a, **k))
Browser.new_page = lambda self, *a, **k: (lambda pg: (_ctx(pg.context), pg)[1])(_new_page(self, *a, **k))
BrowserType.launch_persistent_context = lambda self, *a, **k: _ctx(_persistent(self, *a, **k))

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.environ.get('NSB_DIST') or os.path.abspath(HERE + '/../../dist')   # NSB_DIST: test another build folder
COMPANION = os.environ.get('NSB_CDIST') or os.path.abspath(HERE + '/../../../nsbudget-companion-work/dist')   # NSB_CDIST: test another Companion build
FAKE = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] + (['--js-flags=--expose-gc'] if os.environ.get('NSB_GC') else [])   # NSB_GC: memory checks can clean up first
TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json'}
results = []


def ok(name, good, detail=''):
    results.append((name, bool(good), str(detail)))
    print(('PASS ' if good else 'FAIL ') + name + (' | ' + str(detail) if detail != '' else ''), flush=True)
    return good


class Site:
    """A small web server that can be stopped, started again, or given a new or damaged version."""

    def __init__(self, folder):
        self.folder, self.port, self.log, self.damage = folder, 0, [], None
        self.start()

    def start(self):
        site = self

        class H(http.server.BaseHTTPRequestHandler):
            def do_GET(self):
                path = self.path.split('?')[0]
                site.log.append(path)
                f = os.path.normpath(site.folder + path + ('index.html' if path.endswith('/') else ''))
                if not f.startswith(os.path.normpath(site.folder)) or not os.path.isfile(f):
                    self.send_error(404)
                    return
                body = open(f, 'rb').read()
                if site.damage and path.endswith(site.damage):
                    body += b' '
                self.send_response(200)
                self.send_header('Content-Type', TYPES.get(os.path.splitext(f)[1], 'application/octet-stream'))
                self.send_header('Content-Length', str(len(body)))
                self.send_header('Cache-Control', 'no-cache')
                self.end_headers()
                try:
                    self.wfile.write(body)
                except OSError:
                    pass

            def log_message(self, *a):
                pass

        self.server = http.server.ThreadingHTTPServer(('127.0.0.1', self.port), H)
        self.port = self.server.server_address[1]
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def stop(self):
        self.server.shutdown()
        self.server.server_close()

    def url(self, path='/'):
        return 'http://localhost:%d%s' % (self.port, path)


HELPER = 'nsbudget-pair.send-meet.workers.dev'


class Helper:
    """The real pairing helper, in Cloudflare's own local runtime (Wrangler). It runs only on this PC: nothing is put online.
    browser_args sends the helper's address here, so the same builds are tested as the ones that would be published."""

    def __init__(self):
        with socket.socket() as s:
            s.bind(('127.0.0.1', 0))
            self.port = s.getsockname()[1]
        self.dir = tempfile.mkdtemp(prefix='nsb-helper-')
        self.process = None
        self.browser_args = ['--host-resolver-rules=MAP %s 127.0.0.1:%d' % (HELPER, self.port), '--ignore-certificate-errors']

    def start(self):
        js = shutil.which('wrangler')
        js = os.path.join(os.path.dirname(js), 'node_modules', 'wrangler', 'bin', 'wrangler.js')
        env = dict(os.environ, WRANGLER_SEND_METRICS='false', CI='1', XDG_CONFIG_HOME=self.dir, WRANGLER_LOG_PATH=self.dir)
        self.log = open(self.dir + '/log.txt', 'ab')
        self.process = subprocess.Popen(['node', js, 'dev', '--local', '--local-protocol', 'https', '--ip', '127.0.0.1', '--port', str(self.port), '--inspector-port', '0',
                                         '--var', 'LOCAL:1', '--show-interactive-dev-session=false', '--persist-to', self.dir + '/state'],
                                        cwd=os.path.abspath(HERE + '/../../helper'), env=env, stdin=subprocess.DEVNULL, stdout=self.log, stderr=self.log)

        def up():
            with socket.socket() as s:
                s.settimeout(0.5)
                return s.connect_ex(('127.0.0.1', self.port)) == 0
        if not wait_until(up, 60, 0.5):
            raise RuntimeError('The helper did not start: ' + open(self.dir + '/log.txt', encoding='utf-8', errors='replace').read()[-600:])
        time.sleep(2)
        return self

    def stop(self):
        """Stops only the helper that this test started."""
        if self.process:
            subprocess.run(['taskkill', '/PID', str(self.process.pid), '/T', '/F'], capture_output=True)
            self.process.wait(20)
            self.process = None
            self.log.close()

    def clean(self):
        self.stop()
        shutil.rmtree(self.dir, ignore_errors=True)


class Profiles:
    def __init__(self):
        self.dirs = {}

    def get(self, name):
        if name not in self.dirs:
            self.dirs[name] = tempfile.mkdtemp(prefix='nsb-test-')
        return self.dirs[name]

    def clean(self):
        for d in self.dirs.values():
            shutil.rmtree(d, ignore_errors=True)


def watch(page, errors):
    page.on('pageerror', lambda e: errors.append('page: ' + str(e)[:300]))
    page.on('console', lambda m: errors.append('console: ' + m.text[:300]) if m.type == 'error' and 'net::ERR' not in m.text and 'Failed to load resource' not in m.text and 'Failed to update a ServiceWorker' not in m.text else None)


def installed(p, profiles, name, url, channel='chrome', errors=None, fake=False, headless=True, more=(), **kw):
    """Opens the address in its own app window (--app), so the browser itself reports an installed-style window."""
    c = p.chromium.launch_persistent_context(profiles.get(name), channel=channel, headless=headless, args=['--app=' + url] + (FAKE if fake else []) + list(more),
                                             accept_downloads=True, no_viewport=True, permissions=['camera'] if fake else [], **kw)
    page = c.pages[0] if c.pages else c.wait_for_event('page')
    if errors is not None:
        watch(page, errors)
    page.wait_for_load_state()
    try:
        page.evaluate(KEEP_MORE)   # the --app page loaded before the init script was added
    except Exception:
        pass
    return c, page


def wait_until(f, seconds=15, every=0.1):
    end = time.time() + seconds
    while time.time() < end:
        v = f()
        if v:
            return v
        time.sleep(every)
    return f()


def js(page, code, arg=None, timeout=30000):
    """Waits for something on the page. Playwright's own way runs text as code, which the app's security rules block."""
    end = time.time() + timeout / 1000
    while True:
        try:
            v = page.evaluate(code, arg) if arg is not None else page.evaluate(code)
            if v:
                return v
        except Exception as e:
            if 'navigation' not in str(e) and 'context was destroyed' not in str(e):
                raise
        if time.time() > end:
            raise TimeoutError('Waited too long for: ' + code[:160])
        time.sleep(0.05)


def finish():
    bad = [r for r in results if not r[1]]
    print('\n%d checks, %d passed, %d failed' % (len(results), len(results) - len(bad), len(bad)), flush=True)
    for r in bad:
        print('  FAILED:', r[0], r[2])
    if bad:
        sys.exit(1)   # so GitHub's check fails too (6 Dec 2026)
