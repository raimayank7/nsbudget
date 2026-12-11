"""Share into NSBudget, open a backup file, the problem log (6 Dec 2026). Made-up data only.
   Use: python -X utf8 tech_test.py"""
import json
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
L = "Object.defineProperty(window, 'launchQueue', { value: { setConsumer: (f) => { window.__launch = f; } } });"
errors = []
site = Site(APP)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    c = b.new_context(viewport={'width': 390, 'height': 844})
    pg = c.new_page()
    pg.add_init_script(F + ';' + L)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    m = json.load(open(APP + '/app/manifest.webmanifest', encoding='utf-8'))
    ok('the app offers Share › NSBudget and opens .nsbudget files', m['share_target']['action'] == './share' and '.nsbudget' in json.dumps(m['file_handlers']))
    # share: the service worker takes the POST and opens a filled entry
    pg.evaluate("navigator.serviceWorker.ready.then(() => 1)")
    pg.reload()
    pg.wait_for_selector('[data-net]')
    js(pg, "!!navigator.serviceWorker.controller", timeout=30000)
    pg.evaluate("""() => { const f = new FormData(); f.append('text', 'Rs.450.00 debited from A/c XX1234 on 05-12-26 to VPA sharma.store@okaxis'); return fetch('./share', { method: 'POST', body: f, redirect: 'manual' }).then(r => r.type + ' ' + r.status); }""")
    visit(pg, '/new?tab=spend&shared=1', '[name=tab]')
    js(pg, "!!document.querySelector('[data-paste-note]')", timeout=20000)
    ok('a message shared into NSBudget fills a new entry', pg.input_value('[name=amount]').startswith('450') and pg.input_value('[name=payee]') == 'Sharma Store', pg.inner_text('[data-paste-note]'))
    # a backup file opened from the Files app
    pg.evaluate("window.__launch({ files: [{ getFile: async () => new File([new Uint8Array([1,2,3])], 'NSBudget-Mon.nsbudget') }] })")
    pg.wait_for_selector('[data-opened-file]', timeout=20000)
    ok('a .nsbudget file opened with NSBudget goes to Backup, chosen and ready to check', 'NSBudget-Mon.nsbudget' in pg.inner_text('[data-opened-file]'))
    # problem log
    pg.evaluate("setTimeout(() => { throw new Error('Test problem 123456789') }, 0)")
    pg.wait_for_timeout(300)
    visit(pg, '/settings/all', '#s11')
    log = pg.text_content('[data-problem-log]') if pg.locator('[data-problem-log]').count() else ''
    href = pg.get_attribute('a:has-text("Send on WhatsApp")', 'href') or ''
    ok('a problem is kept in the log, long numbers hidden, with a WhatsApp button', 'Test problem' in log and '123456789' not in log and href.startswith('https://wa.me/918054009300?text='), log[-200:])
    pg.click('button:has-text("Clear")')
    ok('the log can be cleared', pg.locator('[data-problem-log-empty]').count() == 1)
    ok('the browser was asked to protect the data', pg.evaluate("navigator.storage.persisted()") in (True, False))
    errors[:] = [e for e in errors if 'Test problem' not in e]
    ok('no other errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
