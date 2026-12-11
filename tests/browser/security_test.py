"""Other sites and apps cannot get into NSBudget or the Companion (owner 7 Dec 2026). Made-up data only.
   - an "attacker" website on another address embeds NSBudget and the Companion in frames: both refuse to open
   - the attacker fakes NSBudget's hello to the Companion: refused (it does not come from NSBudget's address)
   - NSBudget's own page shows the Companion (One app for both): it opens after NSBudget's hello, and "use a budget here" still works
   - with "Hide NSBudget when you switch apps" on (the default), the app shows only its logo while it is in the background
   Use: python -X utf8 security_test.py"""
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
errors = []
site = Site(APP)
pc = Site(COMPANION)
EVIL = 'evil-site.test'   # a made-up address that is not this computer's name, so it counts as another website


class Evil(http.server.BaseHTTPRequestHandler):
    page = b''

    def do_GET(self):
        self.send_response(200)
        self.send_header('Content-Type', 'text/html')
        self.end_headers()
        self.wfile.write(Evil.page)

    def log_message(self, *a):
        pass


evil = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Evil)
threading.Thread(target=evil.serve_forever, daemon=True).start()
EP = evil.server_address[1]
budget_url = site.url('/app/')
pc_url = pc.url('/')

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--host-resolver-rules=MAP %s 127.0.0.1' % EVIL, '--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests'])
    c = b.new_context(viewport={'width': 1280, 'height': 800}, service_workers='block')
    pg = c.new_page()
    pg.add_init_script(F)
    watch(pg, errors)

    # 1. the attacker embeds NSBudget (with the address bar trick that makes it look installed)
    Evil.page = ('<!doctype html><title>Win a prize</title><iframe id=f src="%s" width=900 height=700></iframe>' % budget_url).encode()
    pg.goto('http://%s:%d/' % (EVIL, EP))
    f = pg.frame_locator('#f')
    f.locator('[data-blocked]').wait_for(timeout=20000)
    ok('another website cannot show NSBudget in a frame: it shows only "opens only on its own"', 'opens only on its own' in f.locator('[data-blocked]').inner_text())
    ok('nothing of the budget opens there: no Start now, no budget screens', f.locator('[data-quick], [data-net]').count() == 0)
    fr = pg.frames[1]
    dbs = fr.evaluate('indexedDB.databases ? indexedDB.databases().then(d => d.map(x => x.name)) : []')
    ok('no budget database is made inside the attacker page', not any('nsbudget' in (n or '') for n in dbs), dbs)
    ok('the Open button opens NSBudget in its own window, not inside the attacker page', f.locator('[data-blocked] a').get_attribute('target') == '_blank')

    # 2. the attacker embeds the Companion and fakes NSBudget's hello
    Evil.page = ('<!doctype html><title>Pair now</title><iframe id=f src="%s" width=900 height=700></iframe>'
                 '<script>const f=document.getElementById("f");f.onload=()=>[0,300,900,2000].forEach(t=>setTimeout(()=>f.contentWindow.postMessage({nsb:"host"},"*"),t))</script>' % pc_url).encode()
    pg.goto('http://%s:%d/' % (EVIL, EP))
    f = pg.frame_locator('#f')
    f.locator('[data-blocked]').wait_for(timeout=20000)
    ok('another website cannot show the Companion, even when it pretends to be NSBudget', 'opens only on its own' in f.locator('[data-blocked]').inner_text())
    ok('no pairing code or camera is offered there', f.locator('canvas, video, [data-code], button:has-text("Show my code")').count() == 0)

    # 3. NSBudget's own page shows the Companion: it opens after the hello.
    #    The page's rules allow only the real pc.niveshsahayak.in in a frame; for this test the local Companion is added to them.
    def local_pc(route):
        r = route.fetch()
        route.fulfill(response=r, body=r.text().replace('frame-src https://pc.niveshsahayak.in', 'frame-src https://pc.niveshsahayak.in ' + pc_url.rstrip('/')))
    pg.route(lambda u: u.split('#')[0].split('?')[0] in (budget_url, budget_url + 'index.html'), local_pc)
    pg.goto(budget_url)
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    pg.evaluate("u => { localStorage.setItem('nsbudget-pc-url', u); localStorage.setItem('nsbudget-mode', 'pc'); }", pc_url)
    pg.reload()
    pg.wait_for_selector('iframe.pc-frame', timeout=20000)
    inner = pg.frame_locator('iframe.pc-frame')
    inner.locator('[data-leave]').wait_for(timeout=20000)
    ok('inside NSBudget the Companion opens (NSBudget proves it is the page around it)', inner.locator('[data-blocked]').count() == 0)
    ok('the Companion knows it is inside NSBudget (title bar drawn by NSBudget)', pg.frames[1].evaluate("'framed' in document.documentElement.dataset"))
    inner.locator('[data-leave]').click()
    pg.wait_for_selector('[data-net]', timeout=20000)
    ok('"Use a budget on this computer instead" goes back to the budget (the message reaches only NSBudget)', not pg.query_selector('iframe.pc-frame'))

    # 4. hidden when switching apps (default on), even without a PIN
    hide = "v => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => v === 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); }"
    pg.evaluate(hide, 'hidden')
    pg.wait_for_selector('[data-cover]', timeout=5000)
    ok('in the background NSBudget shows only its logo (amounts hidden in the app switcher)', pg.is_visible('[data-cover]'))
    pg.evaluate(hide, 'visible')
    pg.wait_for_selector('[data-cover]', state='detached', timeout=5000)
    ok('it shows again when you come back', True)
    visit(pg, '/settings/all', 'main h1')
    box = pg.locator('label:has-text("Hide NSBudget when you switch apps") input')
    ok('the setting is in Settings and on by default', box.count() == 1 and box.is_checked())
    box.uncheck()
    pg.evaluate(hide, 'hidden')
    pg.wait_for_timeout(500)
    ok('turned off, the app is not hidden', not pg.query_selector('[data-cover]'))
    pg.evaluate(hide, 'visible')
    box.check()
    ok('no errors were reported', not errors, errors[:5])
    b.close()
evil.shutdown()
site.stop()
pc.stop()
finish()
