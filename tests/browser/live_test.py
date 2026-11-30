"""Checks the live test pages and connects them to each other. Made-up data in temporary browser profiles only.
   Both browsers are on one PC, so this does not test real phones or Wi-Fi."""
import hashlib, json, re, urllib.request
from common import *

BUDGET, PC = 'https://budget.niveshsahayak.in', 'https://pc.niveshsahayak.in'
B = lambda t: 'button:has-text("%s")' % t
errors, outside, profiles = [], set(), Profiles()


def get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'nsbudget-live-test', 'Cache-Control': 'no-cache'}), timeout=30) as r:
        return r.status, r.geturl(), r.read()


def same(name, base, folder):
    sw = get(base + '/sw.js')[2]
    files = json.loads(re.search(r'const FILES = (\[.*\]);', sw.decode()).group(1))
    bad = [f for f, h in files if hashlib.sha256(get(base + '/' + ('' if f == 'index.html' else f))[2]).hexdigest() != h]
    local = open(folder + '/sw.js', 'rb').read()
    ok(name + ': every live file has the right hash, and the build is the same as the one tested here', not bad and sw == local, (len(files), bad, 'same build' if sw == local else 'different build'))


with sync_playwright() as p:
    try:
        same('NSBudget', BUDGET + '/app', APP + '/app')
        same('Companion', PC, COMPANION)
        for u in (BUDGET, PC):
            ok(u + ' moves from http to https', get(u.replace('https', 'http') + '/')[1] == u + '/')
        ok('the website page is the one tested here', get(BUDGET + '/')[2] == open(APP + '/index.html', 'rb').read())
        ok('/app also opens', get(BUDGET + '/app')[1] == BUDGET + '/app/')

        b = p.chromium.launch(channel='chrome')
        pg = b.new_page()
        watch(pg, errors)
        pg.goto(BUDGET + '/app/')
        pg.wait_for_selector('text=ready for offline use', timeout=30000)
        ok('a normal tab shows install steps and makes no budget', pg.evaluate('indexedDB.databases().then(d=>d.length)') == 0)
        cdp = pg.context.new_cdp_session(pg)
        why = cdp.send('Page.getInstallabilityErrors')['installabilityErrors']
        why = [w['errorId'] for w in why if w['errorId'] != 'in-incognito']
        man = cdp.send('Page.getAppManifest')
        ok('Chrome finds no install problems, and the app details are valid', not why and not man.get('errors'), (why, man.get('errors')))
        b.close()

        c, pg = installed(p, profiles, 'phone', BUDGET + '/app/', 'chrome', errors)
        pg.on('request', lambda r: outside.add(r.url) if not r.url.startswith((BUDGET, 'blob:', 'data:')) else None)
        pg.wait_for_selector('[data-total]', timeout=30000)
        js(pg, "document.querySelector('[data-offline]').dataset.offline")
        pg.fill('section:has(#add) [name=amount]', '100')
        pg.fill('section:has(#add) [name=note]', 'Live test')
        pg.click('section:has(#add) button[type=submit]')
        js(pg, '+document.querySelector("[data-total]").dataset.total === 1')
        e = p.chromium.launch_persistent_context(profiles.get('pc'), channel='msedge')
        pc = e.pages[0] if e.pages else e.new_page()
        watch(pc, errors)
        pc.on('dialog', lambda d: d.accept())
        pc.on('request', lambda r: outside.add(r.url) if not r.url.startswith((PC, 'blob:', 'data:')) else None)
        pc.goto(PC + '/')
        pc.click(B('Connect to NSBudget'))
        one = pc.wait_for_selector('[data-code=out]').input_value()
        pg.click(B('Open Companion'))
        pg.wait_for_selector('[data-code=in]')
        pg.fill('[data-code=in]', one)
        pg.click(B('Use this code'))
        pc.fill('[data-code=in]', pg.wait_for_selector('[data-code=out]').input_value())
        pc.click(B('Use this code'))
        x, y = pg.wait_for_selector('[data-check]', timeout=20000).inner_text(), pc.wait_for_selector('[data-check]', timeout=20000).inner_text()
        pg.click(B('The codes match'))
        pc.click(B('The codes match'))
        pc.wait_for_selector('li:has-text("Live test")')
        pc.fill('section:has(#add) [name=amount]', '50')
        pc.fill('section:has(#add) [name=note]', 'From the PC')
        pc.click('section:has(#add) button[type=submit]')
        pg.wait_for_selector('li:has-text("From the PC")')
        ok('the two live apps connect, show the same code and save both ways', x == y, x)
        pc.click(B('Trust this device'))
        pg.wait_for_selector('text=wants to be a trusted device')
        pg.click(B('Trust this device'))
        pc.wait_for_selector('text=This phone is trusted')
        pg.click(B('Disconnect'))
        js(pc, "document.querySelector('[data-link]').dataset.link === 'off'")
        pc.click(B('with one scan'))
        pg.wait_for_selector('[data-code=in]')
        pg.fill('[data-code=in]', pc.wait_for_selector('[data-code=out]').input_value())
        pg.click(B('Use this code'))
        pg.click(B('Connect'))
        js(pc, "document.querySelector('[data-link]').dataset.link === 'on'")
        ok('one scan works between the two live addresses', True)
        ok('neither app contacts any other website', not outside, list(outside)[:5])
        with c.expect_page() as t:
            pg.click('text=Open-source licences')
        t.value.wait_for_load_state()
        ok('the licences open separately, and the app stays open', 'dexie 4.4.7' in t.value.inner_text('body') and bool(pg.query_selector('[data-total]')))
        t.value.close()
        e.close()
        c.set_offline(True)
        pg.reload()
        pg.wait_for_selector('[data-total]', timeout=20000)
        ok('the live app opens again with the internet off in the browser', pg.get_attribute('[data-total]', 'data-total') == '2')
        c.close()
        ok('no errors in the pages', not errors, errors[:4])
    except Exception as ex:
        ok('the test ran to the end', False, str(ex)[:500])
    finally:
        profiles.clean()
finish()
