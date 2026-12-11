"""Connecting a new computer with one scan or six digits, through the real pairing helper running only on this PC (Wrangler).
   Two real browsers act as the phone and the computer, with the same builds that would be published. Made-up data only.
   Not tested: real phones, separate devices, Wi-Fi, a camera (scan_test.py reads the code from a made-up camera picture),
   or the helper online. Build both projects first. Use: python -X utf8 pair_test.py chrome msedge   (the first browser is the phone)"""
import os, json, re, ssl, sys, tempfile, urllib.error, urllib.request
from flow import *
from pair_test_codes import no_addresses

PHONE, PC = sys.argv[1:3]
errors, profiles, outside, sent = [], Profiles(), [], []
phone_site, pc_site, helper = Site(APP), Site(COMPANION), Helper()
SECRET = 'Zebra lunch'
loose = ssl.create_default_context()
loose.check_hostname = False
loose.verify_mode = ssl.CERT_NONE


def call(path, body, origin='http://localhost:1'):
    """Asks the helper directly, as someone who does not use our apps could. Returns (status, answer)."""
    data = body if isinstance(body, bytes) else json.dumps(body).encode()
    q = urllib.request.Request('https://127.0.0.1:%d%s' % (helper.port, path), data=data, headers={'Origin': origin, 'Content-Type': 'text/plain'} if origin else {'Content-Type': 'text/plain'})
    try:
        with urllib.request.urlopen(q, context=loose, timeout=20) as r:
            return r.status, json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        body = e.read()
        try:
            return e.code, json.loads(body)
        except ValueError:
            return e.code, {}


def watch_net(c):
    def on_request(r):
        if not r.url.startswith('http') or r.url.startswith('http://localhost:'):
            return
        outside.append(r.url)
        sent.append(('web', r.url, r.post_data or '', dict(r.headers)))
    c.on('request', on_request)

    def on_page(pg):
        pg.on('websocket', lambda w: (outside.append(w.url), w.on('framesent', lambda f: sent.append(('socket', w.url, str(f), {})))))
    c.on('page', on_page)
    for pg in c.pages:
        on_page(pg)


def open_pc(p, name='pc'):
    # NSB_PAIR_PHONE=1: the Companion on a family member's phone (owner 7 Dec 2026) instead of a computer
    view = {'width': 390, 'height': 844} if os.environ.get('NSB_PAIR_PHONE') else {'width': 1366, 'height': 850}
    c = p.chromium.launch_persistent_context(profiles.get(name), channel=PC, viewport=view, args=FAKE + helper.browser_args, permissions=['camera'])
    watch_net(c)
    pg = c.pages[0] if c.pages else c.new_page()
    watch(pg, errors)
    pg.on('dialog', lambda d: d.accept())
    # test only: keep the computer's connections, so a test can cut one as a phone whose screen turned off would
    pg.add_init_script("(() => { const R = window.RTCPeerConnection; window.__pcs = []; window.RTCPeerConnection = function (...a) { const x = new R(...a); window.__pcs.push(x); return x; }; window.RTCPeerConnection.prototype = R.prototype; Object.assign(window.RTCPeerConnection, R); window.RTCPeerConnection.generateCertificate = R.generateCertificate.bind(R); })()")
    pg.goto(pc_site.url('/'))
    pg.evaluate("navigator.mediaDevices.getUserMedia({video:true}).then(s=>{window.camStream=s;return 1})")
    return c, pg


def digits_of(pg):
    return pg.wait_for_selector('[data-digits]', timeout=30000).get_attribute('data-digits')


def scan_text(pg):
    """What the computer's QR says. The app's own reader gets it in scan_test.py. Here it is read from the drawn squares."""
    import qr_read
    return qr_read.read(pg)


def start(pg):
    visit(pg, '/companion', '[data-stage]')
    pg.wait_for_selector('[data-stage=start]')


def paste(pg, text):
    if not pg.query_selector('details[open] [data-code=in]'):
        pg.click('summary:has-text("Other ways to connect")')
    pg.fill('[data-code=in]', text)
    pg.click(B('Use this code'))


def agree(pg, access='', pin=''):
    pg.wait_for_selector('[data-stage=new]')
    if access:
        pg.check('input[name=access][value=%s]' % access)
    if pin:
        pg.fill('[name=pin]', pin)
    pg.click('[data-stage] button:text-is("Connect")')


def type_digits(pg, d):
    pg.fill('[name=digits]', d)
    pg.click(B('Continue'))


def problem(pg):
    return js(pg, "(document.querySelector('[data-stage=start] [role=alert]')||{}).textContent || ''")


def pc_on(pg):
    js(pg, "(() => { const b = document.querySelector('[data-bar]'); return b && b.dataset.bar === 'on' && !/Loading/.test(b.textContent) })()")


def connection(pg):
    if pg.query_selector('.shell'):
        visit(pg, '/connection', '[data-link]')
    else:
        pg.wait_for_selector('[data-link]')


def leave(pg):
    visit(pg, '/companion', '[data-stage=on]')
    pg.click('[data-stage] button:text-is("Disconnect")')
    pg.wait_for_selector('[data-stage=start]')


print('Acting as the phone:', PHONE, '| PC:', PC, flush=True)
with sync_playwright() as p:
    c = k = None
    try:
        helper.start()
        c, phone = installed(p, profiles, 'phone', phone_site.url('/app/'), PHONE, errors, True, more=helper.browser_args)
        watch_net(c)
        set_up(phone, {'Cash': '1000'}, keys=True, pin='2580')
        entry(phone, 'spend', '123', SECRET, category0='Groceries')
        phone.evaluate("navigator.mediaDevices.getUserMedia({video:true}).then(s=>{window.camStream=s;return 1})")
        k, pc = open_pc(p)
        ok('the helper is not used until the person chooses to connect', not outside, outside[:2])

        # --- one scan
        pc.click(B('Connect to my phone'))
        digits = digits_of(pc)
        scan = scan_text(pc)
        ok('the computer shows one code to scan and six digits, with nothing to scan back', re.fullmatch(r'\d{6}', digits) and scan.startswith('NSBQ1.') and not pc.query_selector('[data-code=in]'), '%d letters in the code' % len(scan))
        start(phone)
        paste(phone, scan)
        phone.wait_for_selector('[data-stage=new]')
        before = len([s for s in sent if s[1].endswith('/scan')])
        phone.wait_for_timeout(600)
        ok('a scan alone connects nothing: the phone first asks', before == 0 and not pc.query_selector('.shell') and 'in front of you' in phone.inner_text('[data-stage]'))
        agree(phone, 'view', '1111')
        wrong = js(phone, "[...document.querySelectorAll('[data-stage] [data-problem]')].map(x => x.textContent).join('')")
        ok('the phone asks for its PIN, and a wrong one sends nothing', 'PIN is not right' in wrong and not [s for s in sent if s[1].endswith('/scan')], wrong)
        agree(phone, 'view', '2580')
        pc_on(pc)
        visit(phone, '/companion', '[data-stage=on]')
        ok('one scan connects, with no numbers to compare', 'Connected to' in phone.inner_text('[data-stage]') and not phone.query_selector('[data-check]') and not pc.query_selector('[data-check]'))
        visit(pc, '/entries', '[data-entry]')
        ok('the computer shows the budget, and only lets the person view it, as chosen on the phone', SECRET in pc.inner_text('main') and 'View only' in pc.inner_text('[data-bar]'))
        st, a = call('/join', {'digits': digits})
        ok('the six digits of a used code no longer work', st == 404 and a.get('why') == 'code', (st, a))
        leave(phone)
        js(pc, "document.querySelector('[data-bar]').dataset.bar === 'off' || !document.querySelector('.shell')")

        # --- the same scanned code again
        start(phone)
        paste(phone, scan)
        agree(phone, 'edit', '2580')
        ok('a scanned code works only once', 'expired' in problem(phone), problem(phone))

        # --- six digits
        connection(pc)
        pc.click(B('Connect to my phone'))
        digits = digits_of(pc)
        start(phone)
        type_digits(phone, digits[:3] + ' ' + digits[3:])
        agree(phone, 'edit', '2580')
        a = phone.wait_for_selector('[data-check]', timeout=30000).inner_text()
        b = pc.wait_for_selector('[data-check]', timeout=30000).inner_text()
        ok('six digits: both screens show the same number, which is not the code that was typed', a == b and re.fullmatch(r'\d{3} \d{3}', a) and a.replace(' ', '') != digits, (a, b))
        pc.wait_for_timeout(1500)
        ok('the computer gets nothing until the person confirms on the phone', not pc.query_selector('[data-link=on]') and not pc.query_selector('[data-check] ~ .row button.main') and 'on your phone' in pc.inner_text('section[aria-label=Connection]'))
        phone.click(B('They match'))
        pc_on(pc)
        ok('one confirmation, on the phone, connects', True)
        add = 'From the computer'
        visit(pc, '/new', '[name=tab]')
        pc.check('[name=tab][value=spend]')
        pc.fill('[name=amount]', '45')
        pc.locator('[name=category0]').first.click()
        pc.locator('dialog[open] [data-option="Groceries"], dialog[open] [data-option^="Category"]').first.click()
        js(pc, "!document.querySelector('dialog')")
        pc.fill('[name=note]', add)
        pc.click('button:text-is("Save") >> visible=true')
        visit(phone, '/entries', '[name=search]')
        ok('a change made on the computer reaches the phone', bool(js(phone, "n => document.querySelector('main').innerText.includes(n)", add)))

        # --- trust, then one scan without the helper
        visit(phone, '/companion', '[data-stage=on]')
        phone.click(B('Trust this computer'))
        connection(pc)
        pc.click(B('Trust this phone'))
        js(pc, "document.querySelector('section[aria-label=Connection]').innerText.includes('phone is trusted')")
        leave(phone)
        connection(pc)
        pc.wait_for_selector(B('Connect with one scan'))
        n = len(outside)
        pc.click(B('Connect with one scan'))
        code = pc.wait_for_selector('[data-code=out]').input_value()
        start(phone)
        paste(phone, code)
        phone.wait_for_selector('[data-stage=ask]')
        phone.fill('[name=pin]', '2580')
        phone.click('[data-stage] button:text-is("Connect")')
        pc_on(pc)
        used = [u for u in outside[n:] if 'nsbudget-pair' in u]
        ok('a trusted computer made with six digits reconnects with one scan; the helper gets only a room and a locked box', used and all(('/open' in u or '/scan' in u) for u in used) and len(used) == len(outside[n:]), outside[n:])
        leave(phone)

        # --- one scan when the phone cannot reach in to the computer (a firewall): the computer's address is taken out of the
        #     code, so only the computer reaching out to the phone can connect (owner 9 Dec 2026)
        connection(pc)
        pc.wait_for_selector(B('Connect with one scan'))
        pc.click(B('Connect with one scan'))
        code = pc.wait_for_selector('[data-code=out]').input_value()
        start(phone)
        paste(phone, no_addresses(code))
        phone.wait_for_selector('[data-stage=ask]')
        phone.fill('[name=pin]', '2580')
        phone.click('[data-stage] button:text-is("Connect")')
        pc_on(pc)
        ok('one scan connects even when the phone cannot reach in to the computer', 'Connected to' in phone.inner_text('[data-stage]'))

        # --- the phone's screen turns off (owner 11 Dec 2026): its page stops, the connection is lost; when the page runs again it
        #     reconnects by itself, with no scan, through the locked come-back note the computer leaves at the helper
        visit(phone, '/companion', '[data-stage=on]')
        cdp = phone.context.new_cdp_session(phone)
        cdp.send('Page.setWebLifecycleState', {'state': 'frozen'})
        n = len(outside)
        pc.evaluate("window.__pcs.forEach(x => x.close())")
        connection(pc)
        js(pc, "document.querySelector('section[aria-label=Connection]').innerText.includes('come back')")
        ok('the computer says it is waiting for the phone to come back, and still shows a code to scan', bool(pc.query_selector('[data-code=out]')))
        pc.wait_for_timeout(3000)
        cdp.send('Page.setWebLifecycleState', {'state': 'active'})
        phone.wait_for_selector('[data-stage=on]', timeout=45000)
        pc_on(pc)
        used = [u for u in outside[n:] if 'nsbudget-pair' in u]
        ok('the phone reconnects by itself when it runs again, with no scan or PIN; the helper gets only rooms and locked boxes', used and all(('/open' in u or '/scan' in u or '/back' in u) for u in used) and any('/back' in u for u in used), outside[n:])
        leave(phone)

        # --- wrong numbers
        start(phone)
        phone.fill('[name=digits]', '12 34')
        ok('fewer than six digits cannot be sent', phone.is_disabled(B('Continue')) and phone.query_selector('[data-stage=start]') is not None)

        # --- stop on the phone when the numbers differ
        connection(pc)
        pc.click(B('Connect as a new device'))
        d = digits_of(pc)
        type_digits(phone, d)
        agree(phone, 'edit', '2580')
        phone.wait_for_selector('[data-check]', timeout=30000)
        phone.click('[data-stage] button:text-is("Stop")')
        js(pc, "!document.querySelector('[data-check]')")
        connection(pc)
        ok('Stop on the phone ends it, and the computer stays disconnected', pc.query_selector('[data-link=off]') is not None)

        # --- a reply that was changed on its way
        for what in ('scan', 'digits'):
            connection(pc)
            pc.click(B('Connect as a new device'))
            d = digits_of(pc)
            text = scan_text(pc)

            def spoil(route):
                m = json.loads(route.request.post_data)
                key = 'box' if 'box' in m else 'answer'
                at = len(m[key]) // 2
                m[key] = m[key][:at] + ('A' if m[key][at] != 'A' else 'B') + m[key][at + 1:]
                route.continue_(post_data=json.dumps(m))
            path = '**/scan' if what == 'scan' else '**/answer'
            phone.route(path, spoil)
            start(phone)
            if what == 'scan':
                paste(phone, text)
            else:
                type_digits(phone, d)
            agree(phone, 'edit', '2580')
            said = js(pc, "[...document.querySelectorAll('section[aria-label=Connection] [data-problem]')].map(x => x.textContent).join('')", None, 40000)
            ok('a changed reply (%s) is refused by the computer, and nothing connects' % what, 'could not be used' in said and pc.query_selector('[data-link=off]') is not None, said)
            phone.unroute(path)
            if phone.query_selector('[data-stage=working]'):
                phone.click('[data-stage] button:text-is("Stop")')

        # --- the helper swaps in its own phone details: the digits must not be enough
        connection(pc)
        pc.click(B('Connect as a new device'))
        d = digits_of(pc)
        box = {}

        def swap(route):
            # Asked locally: route.fetch() would not use browser_args, so it would go to the real internet address.
            st, m = call('/join', json.loads(route.request.post_data), phone_site.url('').rstrip('/'))
            box['offer'] = m['offer']
            m['offer'] = box['other']
            route.fulfill(status=200, headers={'Access-Control-Allow-Origin': phone_site.url('').rstrip('/')}, content_type='application/json', body=json.dumps(m))
        k2, pc2 = open_pc(p, 'pc2')
        pc2.click('summary:has-text("Other ways to connect")')
        pc2.click(B('Use two codes'))
        box['other'] = pc2.wait_for_selector('[data-code=out]').input_value()
        phone.route('**/join', swap)
        start(phone)
        type_digits(phone, d)
        agree(phone, 'edit', '2580')
        phone.wait_for_timeout(6000)
        safe = not pc.query_selector('[data-link=on]') and not pc2.query_selector('.shell') and phone.query_selector('[data-stage=on]') is None
        ok("if the helper gives the phone another computer's details, no budget data is sent", safe, phone.inner_text('[data-stage]')[:80])
        phone.unroute('**/join')
        if phone.query_selector('[data-stage=working], [data-stage=check]'):
            phone.click('[data-stage] button:text-is("Stop")')
        k2.close()
        connection(pc)
        if pc.query_selector(B('Stop')):
            pc.click(B('Stop'))

        # --- rules of the helper itself, over the real connection
        ok('the helper refuses other websites, and requests with no website', call('/join', {'digits': '123456'}, 'https://evil.example')[0] == 403 and call('/join', {'digits': '123456'}, '')[0] == 403)
        bad = [call('/join', {'digits': '12'})[0], call('/join', b'not json')[0], call('/join', b'null')[0], call('/join', b'x' * 4000)[0], call('/scan', {'room': 'x', 'box': 'y'})[0], call('/other', {})[0]]
        ok('the helper refuses wrong, broken and very large requests', bad == [400, 400, 400, 413, 400, 404], bad)

        # --- the helper is not there
        helper.stop()
        connection(pc)
        pc.click(B('Connect as a new device'))
        said = js(pc, "[...document.querySelectorAll('section[aria-label=Connection] [data-problem]')].map(x => x.textContent).join('')", None, 40000)
        ok('the computer says clearly that it cannot reach the helper', 'could not reach the pairing helper' in said and 'two codes' in said, said)
        start(phone)
        type_digits(phone, '123456')
        agree(phone, 'edit', '2580')
        said = js(phone, "(document.querySelector('[data-stage=start] [role=alert]')||{}).textContent || ''", None, 40000)
        ok('the phone says so too', 'could not reach the pairing helper' in said, said)
        pc.click('summary:has-text("Other ways to connect")')
        pc.click(B('Use two codes'))
        one = pc.wait_for_selector('[data-code=out]').input_value()
        paste(phone, one)
        agree(phone, 'edit', '2580')
        two = phone.wait_for_selector('[data-code=out]').input_value()
        pc.fill('[data-code=in]', two)
        pc.click(B('Use this code'))
        a, b = phone.wait_for_selector('[data-check]', timeout=30000).inner_text(), pc.wait_for_selector('[data-check]', timeout=30000).inner_text()
        phone.click(B('They match'))
        pc.click(B('They match'))
        pc_on(pc)
        ok('two codes still connect without the helper', a == b)
        leave(phone)

        # --- the helper is back, and a code changes by itself
        helper.start()
        connection(pc)
        pc.click(B('Connect as a new device'))
        first, text = digits_of(pc), scan_text(pc)
        t = time.time()
        js(pc, "d => { const e = document.querySelector('[data-digits]'); return e && e.dataset.digits !== d }", first, 150000)
        took = time.time() - t
        now = digits_of(pc)
        ok('the code changes by itself after about two minutes', 100 < took < 140 and scan_text(pc) != text, '%d s' % took)
        st, a = call('/join', {'digits': first})
        ok('the old six digits stop working', st == 404, (st, a))
        for i in range(12):
            st, a = call('/join', {'digits': '%06d' % ((int(now) + 1 + i) % 1000000)})
            if st == 429:
                break
        ok('wrong guesses are stopped after a few tries', st == 429 and i < 9, (i, st))
        start(phone)
        type_digits(phone, now)
        agree(phone, 'edit', '2580')
        ok('after too many guesses, the phone is told to scan instead', 'Too many tries' in problem(phone), problem(phone))
        paste(phone, scan_text(pc))
        agree(phone, 'edit', '2580')
        pc_on(pc)
        ok('a scan still connects after that', True)

        # --- what was sent to anyone else
        other = [u for u in outside if not re.match(r'(https|wss)://' + re.escape(HELPER) + r'/(open|join|answer|scan|back)$', u)]
        ok('the two apps contacted only the pairing helper, and only its five addresses', outside and not other, (len(outside), other[:3]))
        shapes = {'/open': [['offer', 'room'], ['back', 'room']], '/join': [['digits']], '/answer': [['answer', 'ticket']], '/scan': [['box', 'room']], '/back': [['room']]}
        wrong, n = [], 0
        for kind, url, body, headers in sent:
            path = '/' + url.rsplit('/', 1)[1]
            if kind == 'web' and path == '/open':
                continue
            n += 1
            try:
                m = json.loads(body)
            except ValueError:
                m = {}
            if sorted(m) not in shapes[path] or len(body) > 1600 or not all(re.fullmatch(r'(NSB1\.)?[A-Za-z0-9_-]+', str(v)) for v in m.values()):
                wrong.append((path, body[:120]))
            if any(h.lower() in ('cookie', 'authorization') for h in headers) or 'localhost' in headers.get('referer', ''):
                wrong.append((path, headers))
        everything = json.dumps(sent)
        ok('only connection details were sent: no budget data, names, cookies or page address', n > 10 and not wrong and not any(x in everything for x in (SECRET, add, 'Groceries', 'Cash', '2580')), (n, wrong[:2]))
        ok('the code to scan, with its secret, was never sent', 'NSBQ1' not in everything and text.split('.')[1] not in everything and scan.split('.')[1] not in everything)
        ok('no errors in the pages', not errors, errors[:4])
    except Exception as e:
        ok('the test ran to the end', False, str(e)[:500])
        import traceback
        traceback.print_exc()
        for who, x in (('phone', globals().get('phone')), ('pc', globals().get('pc'))):
            try:
                print(who, x.inner_text('main >> visible=true')[:500])
                x.screenshot(path=os.path.join(tempfile.gettempdir(), 'nsb-pair-%s.png' % who))
            except Exception:
                pass
        print('errors', errors[:5])
    finally:
        for x in (c, k):
            try:
                x.close()
            except Exception:
                pass
        helper.clean()
        phone_site.stop()
        pc_site.stop()
        profiles.clean()
finish()
