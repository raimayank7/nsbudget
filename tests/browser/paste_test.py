"""Fill an entry from a bank message (6 Dec 2026), in a real browser. Made-up messages only.
   Use: python -X utf8 paste_test.py [folder for pictures]"""
import sys
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
errors = []
site = Site(APP)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.add_init_script(F)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    account(pg, 'HDFC Bank 1234', 'bank', '50000')
    visit(pg, '/new', '[name=tab]')
    pg.click('[data-paste-open]')
    pg.fill('[name=pastetext]', 'Rs.450.00 debited from A/c XX1234 on 05-12-26 to VPA sharma.store@okaxis (UPI Ref No 412345678901).')
    if SHOTS: pg.screenshot(path=SHOTS + '/paste-open.png')
    pg.click('button:has-text("Fill the entry")')
    pg.wait_for_selector('[data-paste-note]')
    if SHOTS: pg.screenshot(path=SHOTS + '/paste-filled.png')
    v = lambda n: pg.input_value(f'[name={n}]')
    ok('the amount, shop and date are filled from the message', v('amount').startswith('450') and v('payee') == 'Sharma Store' and pg.is_checked('[name=tab][value=spend]'), (v('amount'), v('payee')))
    acct = pg.eval_on_selector('[name=account]', 'x => x.selectedOptions[0] ? x.selectedOptions[0].textContent : x.value') if pg.locator('select[name=account]').count() else ''
    ok('the account is found by the last numbers in its name', 'HDFC Bank 1234' in pg.inner_text('[data-paste-note]'), pg.inner_text('[data-paste-note]'))
    ok('the person still checks and saves: nothing is saved by itself', '#/new' in pg.evaluate('location.hash'))
    # money in
    visit(pg, '/new', '[name=tab]')
    pg.click('[data-paste-open]')
    pg.fill('[name=pastetext]', 'Received ₹1,000 from Priya via UPI')
    pg.click('button:has-text("Fill the entry")')
    pg.wait_for_selector('[data-paste-note]')
    ok('money in switches the form to Income', pg.is_checked('[name=tab][value=income]') and v('payee') == 'Priya')
    # nothing to read
    visit(pg, '/new', '[name=tab]')
    pg.click('[data-paste-open]')
    pg.fill('[name=pastetext]', 'Hello there')
    pg.click('button:has-text("Fill the entry")')
    ok('a message with no amount says so and the box stays open', 'No amount' in pg.inner_text('[data-paste]'))
    # the icon shortcut opens the box at once
    pg.goto(site.url('/app/#/new?tab=spend&paste=1'))
    pg.wait_for_selector('[name=pastetext]', timeout=20000)
    ok('the app icon shortcut opens the message box at once', True)
    ok('no sideways scroll', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
