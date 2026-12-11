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
    pg.click('nav.bottom a.plus')
    pg.wait_for_selector('dialog.plus-menu[open]')
    pg.wait_for_timeout(300)
    if SHOTS:
        pg.screenshot(path=SHOTS + '/menu.png')
    centres = pg.evaluate("""() => [...document.querySelectorAll('.plus-menu .pm-ic'), document.querySelector('.plus-menu .pm-close')].map((e) => { const b = e.getBoundingClientRect(); return Math.round(b.left + b.width / 2); })""")
    ok('the three buttons sit straight above the + on one line', len(set(centres)) == 1, centres)
    names = pg.locator('dialog.plus-menu a').all_inner_texts()
    ok('+ first asks Spending, Income or Transfer', [n.strip() for n in names] == ['Spending', 'Income', 'Transfer'], names)
    ok('the page stays while the choice is open', pg.evaluate('location.hash').startswith('#/account/'))
    pg.keyboard.press('Escape')
    ok('Esc closes the choice', pg.locator('dialog.plus-menu[open]').count() == 0)
    pg.click('nav.bottom a.plus')
    pg.click('dialog.plus-menu .pm-close')
    ok('the cross closes the choice', pg.locator('dialog.plus-menu').count() == 0)
    pg.click('nav.bottom a.plus')
    pg.click('dialog.plus-menu a:has-text("Income")')
    js(pg, "location.hash.startsWith('#/new')")
    ok('Income opens the form with this account', pg.evaluate('location.hash') == '#/new?account=%s&tab=income' % acc, pg.evaluate('location.hash'))
    pg.wait_for_selector('input[name=tab][value=income]')
    pg.wait_for_timeout(500)
    ok('the Income tab is chosen', pg.is_checked('input[name=tab][value=income]'))
    ok('the bank is filled in', 'State Bank of India' in pg.locator('main').inner_text())
    if SHOTS:
        pg.screenshot(path=SHOTS + '/new.png')
    for tab in ('spend', 'move'):
        visit(pg, '/entries')
        pg.click('nav.bottom a.plus')
        pg.click('dialog.plus-menu a.pm-' + tab)
        pg.wait_for_selector('input[name=tab][value=%s]' % tab)
        pg.wait_for_timeout(400)
        ok('%s opens with its tab chosen' % tab, pg.is_checked('input[name=tab][value=%s]' % tab))
        pg.click('button:text-is("Cancel")')
        pg.wait_for_timeout(400)
    visit(pg, '/categories')
    pg.click('nav.bottom a.plus')
    ok('on other pages the choice opens a plain form', pg.get_attribute('dialog.plus-menu a.pm-spend', 'href') == '#/new?tab=spend')
    ctx.close()
site.stop()
profiles.clean()
ok('no script errors', not errors, errors[:3])
finish()
