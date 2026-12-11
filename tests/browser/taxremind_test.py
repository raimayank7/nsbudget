"""Tax year summary and bill reminders while closed (9 Dec 2026). Made-up data. Use: python -X utf8 taxremind_test.py [folder]"""
import sys, datetime
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
errors = []
site = Site(APP)
soon = datetime.date.today() + datetime.timedelta(days=2)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, permissions=['notifications'])
    pg = ctx.new_page()
    pg.add_init_script(F)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    entry(pg, 'income', '60000', 'December salary', income='Salary', account='Bank account')
    # tax year
    visit(pg, '/taxyear', 'main h1')
    pg.wait_for_selector('.ty-table')
    t = pg.inner_text('main')
    ok('salary is listed as income for this financial year', 'Salary' in t and '60,000' in t, t[:300])
    pg.fill('[name=tygross]', '72000')
    pg.wait_for_selector('[data-form16]')
    ok('Form 16 gross is compared with the entries', '12,000' in pg.inner_text('[data-form16]'), pg.inner_text('[data-form16]'))
    if SHOTS: pg.screenshot(path=SHOTS + '/taxyear.png', full_page=True)
    visit(pg, '/planning', 'main h1')
    ok('Planning links to the tax year summary', pg.locator('[data-taxyear-link]').count() == 1)
    # reminders: the setting, then the service worker shows a reminder on its day
    visit(pg, '/settings/all', '[data-remind-setting]')
    ok('Settings has Bill reminders', pg.locator('[data-remind-turn]').count() == 1)
    pg.click('[data-remind-turn]')
    pg.wait_for_selector('[data-remind-note]')
    ok('when Chrome or the browser cannot, it says so plainly', any(w in pg.inner_text('[data-remind-note]') for w in ('Android', 'Reminders are on', 'did not allow')), pg.inner_text('[data-remind-note]'))
    js(pg, "navigator.serviceWorker.ready.then(() => true)")
    day = datetime.date.today().isoformat()
    js(pg, """caches.open('remind-nsbudget-app').then(c => c.put(new URL('remind-list', location.href.split('#')[0]).href, new Response(JSON.stringify({ plain: false, items: [{ key: 'k1', date: '%s', title: 'Flat rent', text: 'Flat rent: ₹15,000.00' }, { key: 'k2', date: '2099-01-01', title: 'Later', text: 'Later' }] })))).then(() => true)""" % day)
    js(pg, "navigator.serviceWorker.ready.then(r => { r.active.postMessage('remind-test'); return true; })")
    shown_list = "caches.open('remind-nsbudget-app').then(c => c.match(new URL('remind-shown', location.href.split('#')[0]).href)).then(r => r ? r.json() : null)"
    shown = js(pg, shown_list, timeout=10000)
    ok("the reminder of today's bill is shown, and only that one", shown == ['k1'], shown)
    js(pg, "navigator.serviceWorker.ready.then(r => { r.active.postMessage('remind-test'); return true; })")
    pg.wait_for_timeout(1200)
    ok('it is shown only once', js(pg, shown_list) == ['k1'])
    ok('no errors', not errors, errors[:5])
    b.close()
site.stop()
finish()
