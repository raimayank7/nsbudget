"""The + button fills in the account whose page is open (owner 11 Dec 2026). Made-up data only.
   Use: python -X utf8 plus_account_test.py chrome [folder for pictures]"""
import sys
from flow import *

CH = sys.argv[1] if len(sys.argv) > 1 else 'chrome'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else ''
errors, profiles = [], Profiles()
site = Site(APP)
with sync_playwright() as p:
    ctx, pg = installed(p, profiles, 'plus', site.url('/app/'), CH, errors, viewport={'width': 390, 'height': 844})
    set_up(pg, {'Cash': '9000'}, keys=False)
    account(pg, 'State Bank of India', 'bank', '0')
    acc = pg.evaluate("() => location.hash.split('/')[2]") if '/account/' in pg.evaluate('location.hash') else ''
    if not acc:
        visit(pg, '/accounts')
        pg.click('a:has-text("State Bank of India")')
        js(pg, "location.hash.startsWith('#/account/')")
        acc = pg.evaluate("() => location.hash.split('/')[2]")
    pg.wait_for_selector('[data-balance]')
    if SHOTS:
        pg.screenshot(path=SHOTS + '/account.png', full_page=True)
    ok('account page has no Add entry button', pg.locator('.page a:text-is("Add entry")').count() == 0)
    href = pg.get_attribute('nav.bottom a.plus', 'href')
    ok('+ starts the entry in this account', href == '#/new?account=' + acc, href)
    pg.click('nav.bottom a.plus')
    js(pg, "location.hash.startsWith('#/new')")
    pg.wait_for_timeout(600)
    if SHOTS:
        pg.screenshot(path=SHOTS + '/new.png', full_page=True)
    ok('new entry opens with the bank filled in', 'State Bank of India' in pg.locator('main').inner_text())
    visit(pg, '/categories')
    ok('+ is a plain new entry on other pages', pg.get_attribute('nav.bottom a.plus', 'href') == '#/new')
    ctx.close()
site.stop()
profiles.clean()
ok('no script errors', not errors, errors[:3])
finish()
