"""Checks the live apps and the live pairing helper. Made-up data in temporary browser profiles only, with no wrong guesses.
   Both browsers are on one PC, so this does not test real phones, separate devices or Wi-Fi.
   Build both projects first, from the versions that are live. Use: python -X utf8 live_test.py"""
import os, hashlib, json, re, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
import qr_read
from pair_test_codes import no_addresses
from flow import *

BUDGET, PC = 'https://budget.niveshsahayak.in', 'https://pc.niveshsahayak.in'
errors, profiles, outside, sent = [], Profiles(), set(), []
SECRET = 'Live made-up lunch'


def get(u):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'nsbudget-live-test', 'Cache-Control': 'no-cache'}), timeout=30) as r:
                return r.status, r.geturl(), r.read()
        except Exception:
            if i == 3:
                raise
            time.sleep(3)


def same(name, base, folder):
    sw = get(base + '/sw.js')[2]
    files = json.loads(re.search(r'const FILES = (\[.*\]);', sw.decode()).group(1))
    with ThreadPoolExecutor(8) as ex:
        bad = [f for f in ex.map(lambda x: x[0] if hashlib.sha256(get(base + '/' + ('' if x[0] == 'index.html' else x[0]))[2]).hexdigest() != x[1] else '', files) if f]
    ok(name + ': every live file has the right hash, and the build is the same as the one tested here', not bad and sw == open(folder + '/sw.js', 'rb').read(), (len(files), bad))


def watch_net(c, own):
    c.on('request', lambda r: outside.add(r.url) or sent.append(r.post_data or '') if r.url.startswith('http') and not r.url.startswith(own) else None)

    def page(pg):
        pg.on('websocket', lambda w: (outside.add(w.url), w.on('framesent', lambda f: sent.append(str(f))), w.on('framereceived', lambda f: os.environ.get('NSB_DEBUG') and print('WS<', str(f)[:120]))))
        pg.on('response', lambda r: os.environ.get('NSB_DEBUG') and 'nsbudget-pair' in r.url and print('HTTP', r.url, r.status, (r.text() or '')[:120]))
    c.on('page', page)
    for pg in c.pages:
        page(pg)


def connection(pg):
    if pg.query_selector('.shell'):
        visit(pg, '/connection', '[data-link]')
    else:
        pg.wait_for_selector('[data-link]')


def pc_on(pg):
    js(pg, "(() => { const b = document.querySelector('[data-bar]'); return b && b.dataset.bar === 'on' && !/Loading/.test(b.textContent) })()", None, 60000)


def agree(pg, access):
    pg.wait_for_selector('[data-stage=new]')
    pg.check('input[name=access][value=%s]' % access)
    pg.click('[data-stage] button:text-is("Connect")')


def leave(pg):
    visit(pg, '/companion', '[data-stage=on]')
    pg.click('[data-stage] button:text-is("Disconnect")')
    pg.wait_for_selector('[data-stage=start]')


with sync_playwright() as p:
    c = k = phone = pc = None
    try:
        same('NSBudget', BUDGET + '/app', APP + '/app')
        same('Companion', PC, COMPANION)
        for u in (BUDGET, PC):
            ok(u + ' moves from http to https', get(u.replace('https', 'http') + '/')[1] == u + '/')
        ok('the website page is the one tested here', get(BUDGET + '/')[2] == open(APP + '/index.html', 'rb').read())

        b = p.chromium.launch(channel='chrome')
        pg = b.new_page()
        watch(pg, errors)
        pg.goto(BUDGET + '/app/')
        pg.wait_for_timeout(6000)
        ok('a normal tab makes no budget', 'nsbudget' not in pg.evaluate('indexedDB.databases().then(d => d.map(x => x.name))'), pg.inner_text('body')[:90])
        cdp = pg.context.new_cdp_session(pg)
        why = [w['errorId'] for w in cdp.send('Page.getInstallabilityErrors')['installabilityErrors'] if w['errorId'] != 'in-incognito']
        ok('Chrome finds no problems that would stop installing', not why, why)
        b.close()

        c, phone = installed(p, profiles, 'phone', BUDGET + '/app/', 'chrome', errors, True)
        watch_net(c, BUDGET)
        set_up(phone, {'Cash': '1000'}, keys=False)
        entry(phone, 'spend', '123', SECRET, category0='Groceries')
        phone.evaluate("navigator.mediaDevices.getUserMedia({video:true}).then(s=>{window.camStream=s;return 1})")
        k = p.chromium.launch_persistent_context(profiles.get('pc'), channel='msedge', args=FAKE, permissions=['camera'], viewport={'width': 1366, 'height': 850})
        watch_net(k, PC)
        pc = k.pages[0] if k.pages else k.new_page()
        watch(pc, errors)
        pc.on('dialog', lambda d: d.accept())
        pc.goto(PC + '/')
        pc.evaluate("navigator.mediaDevices.getUserMedia({video:true}).then(s=>{window.camStream=s;return 1})")
        pc.wait_for_selector(B('Connect to my phone'))
        ok('the helper is not used until someone chooses to connect', not outside, list(outside)[:3])

        # --- one scan
        pc.click(B('Connect to my phone'))
        pc.wait_for_selector('[data-digits]', timeout=30000)
        scan = qr_read.read(pc)
        visit(phone, '/companion', '[data-stage=start]')
        phone.click('summary:has-text("Other ways to connect")')
        phone.fill('[data-code=in]', scan)
        phone.click(B('Use this code'))
        agree(phone, 'view')
        pc_on(pc)
        visit(pc, '/entries', '[data-entry]')
        ok('live: one scan connects through the live helper, with View only', SECRET in pc.inner_text('main') and 'View only' in pc.inner_text('[data-bar]'), '%d letters in the code' % len(scan))
        leave(phone)

        # --- six digits
        connection(pc)
        pc.click(B('Connect to my phone'))
        d = pc.wait_for_selector('[data-digits]', timeout=30000).get_attribute('data-digits')
        phone.fill('[name=digits]', d)
        phone.click(B('Continue'))
        agree(phone, 'edit')
        x, y = phone.wait_for_selector('[data-check]', timeout=40000).inner_text(), pc.wait_for_selector('[data-check]', timeout=40000).inner_text()
        pc.wait_for_timeout(1000)
        ok('live: six digits show the same number on both screens, and nothing connects before They match', x == y and not pc.query_selector('[data-link=on]'))
        phone.click(B('They match'))
        pc_on(pc)
        visit(pc, '/new', '[name=tab]')
        pc.check('[name=tab][value=spend]')
        pc.fill('[name=amount]', '45')
        pc.locator('[name=category0]').first.click()
        pc.locator('dialog[open] [data-option="Groceries"], dialog[open] [data-option^="Category"]').first.click()
        js(pc, "!document.querySelector('dialog')")
        pc.fill('[name=note]', 'Saved on the live PC')
        pc.click('button:text-is("Save") >> visible=true')
        visit(phone, '/entries', '[name=search]')
        ok('live: a change on the computer is saved on the phone', bool(js(phone, "document.querySelector('main').innerText.includes('Saved on the live PC')")))

        # --- trust, then one scan (the phone's address goes through the helper, locked)
        visit(phone, '/companion', '[data-stage=on]')
        phone.click(B('Trust this computer'))
        connection(pc)
        pc.click(B('Trust this phone'))
        js(pc, "document.querySelector('section[aria-label=Connection]').innerText.includes('phone is trusted')")
        leave(phone)
        connection(pc)
        n = len(sent)
        pc.click(B('Connect with one scan'))
        one = pc.wait_for_selector('[data-code=out]').input_value()
        phone.click('summary:has-text("Other ways to connect")')
        phone.fill('[data-code=in]', one)
        phone.click(B('Use this code'))
        phone.wait_for_selector('[data-stage=ask]')
        phone.click('[data-stage] button:text-is("Connect")')
        pc_on(pc)
        used = [u for u in outside if 'nsbudget-pair' in u]
        ok('live: a trusted computer connects with one scan; the helper gets only a room and a locked box', all(u.endswith(('/open', '/scan')) or u.endswith(('/join', '/answer')) for u in used), used)
        leave(phone)
        # one scan when the phone cannot reach in to the computer (as behind a firewall): the computer's address is taken out
        connection(pc)
        pc.click(B('Connect with one scan'))
        one = pc.wait_for_selector('[data-code=out]').input_value()
        phone.click('summary:has-text("Other ways to connect")')
        phone.fill('[data-code=in]', no_addresses(one))
        phone.click(B('Use this code'))
        phone.wait_for_selector('[data-stage=ask]')
        phone.click('[data-stage] button:text-is("Connect")')
        pc_on(pc)
        ok('live: one scan connects even when the phone cannot reach in to the computer', True)
        leave(phone)

        wrong = [u for u in outside if not re.match(r'(https|wss)://' + re.escape(HELPER) + r'/(open|join|answer|scan)$', u)]
        everything = json.dumps(sent)
        ok('live: the apps contacted only the pairing helper', outside and not wrong, wrong[:3])
        ok('live: no budget data, and no secret from the scanned code, was sent to the helper', sent and not any(w in everything for w in (SECRET, 'Saved on the live PC', 'Groceries', 'Cash', 'NSBQ1', scan.split('.')[1])), len(sent))

        # --- offline
        c.set_offline(True)
        phone.reload()
        phone.wait_for_selector('[data-stage=start]', timeout=30000)
        visit(phone, '/entries', '[data-entry]')
        ok('live: NSBudget opens without the internet, with its budget', SECRET in phone.inner_text('main'))
        c.set_offline(False)
        ok('no errors in the pages', not errors, errors[:3])
    except Exception as e:
        import traceback
        traceback.print_exc()
        ok('the test ran to the end', False, str(e)[:400])
        for x in (phone, pc):
            try:
                print(x.inner_text('main >> visible=true')[:400])
            except Exception:
                pass
        print(errors[:4])
    finally:
        for x in (c, k):
            try:
                x.close()
            except Exception:
                pass
        profiles.clean()
finish()
