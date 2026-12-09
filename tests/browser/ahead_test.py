"""Look ahead (9 Dec 2026): money ahead with a day below zero, a spend added twice, the emergency fund and what if. Made-up data.
   Use: python -X utf8 ahead_test.py [folder for pictures]"""
import sys, datetime
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
errors = []
site = Site(APP)
soon = datetime.date.today() + datetime.timedelta(days=3)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.add_init_script(F)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    entry(pg, 'income', '10000', 'Gift', income='Salary', account='Cash')
    entry(pg, 'spend', '450', category0='Groceries', account='Cash')
    entry(pg, 'spend', '450', category0='Groceries', account='Cash')
    # rent of 15,000 in three days: more than the money ready
    visit(pg, '/recurring', 'main h1')
    pg.click('[data-auto-add]')
    pg.select_option('#au-pick', label='Regular payment or income')
    pg.fill('#au-name', 'Flat rent')
    pg.select_option('#au-account', index=1)
    pg.select_option('#au-other', index=1)
    pg.fill('#au-amount', '15000')
    pg.fill('#au-day', str(soon.day))
    pg.fill('#au-start', soon.isoformat())
    pg.click('.auto-form button:text-is("Save")')
    pg.wait_for_timeout(800)

    visit(pg, '/', '[data-net]')
    pg.wait_for_selector('[data-ahead-card]')
    card = pg.inner_text('[data-ahead-card]')
    ok('Home warns that money ready may go below zero', 'below zero' in card, card)
    ok('Home says a charge is worth a second look', pg.locator('[data-alert-count]').count() == 1, card)
    if SHOTS: pg.locator('[data-ahead-card]').screenshot(path=SHOTS + '/ahead-card.png')

    visit(pg, '/ahead', 'main h1')
    ok('the page is called Look ahead', pg.inner_text('main h1') == 'Look ahead')
    pg.wait_for_selector('[data-short]')
    ok('the first day below zero is the rent day', pg.get_attribute('[data-short]', 'data-short') == soon.isoformat())
    ok('the rent is listed on its day', 'Flat rent' in pg.inner_text(f'[data-day="{soon.isoformat()}"]'))
    pg.check('[name=aheaddays] >> nth=0')
    pg.wait_for_timeout(400)
    ok('30, 60 or 90 days can be chosen', pg.locator('.chart [data-bar]').count() == 30)
    pg.wait_for_selector('[data-alert=twice]')
    ok('the spend added twice is listed', 'Added twice' in pg.inner_text('[data-alert=twice]'))
    pg.click('[data-alert=twice] button.icon')
    ok('Looks fine hides it', pg.locator('[data-alert=twice]').count() == 0)
    ok('the emergency fund part is shown', pg.locator('[data-fund]').count() == 1)
    ok('what if is shown', pg.locator('[data-whatif]').count() == 1)
    if SHOTS: pg.screenshot(path=SHOTS + '/ahead.png', full_page=True)
    ok('nothing sideways at phone width', not pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
    ok('no errors', not errors, errors[:5])
    b.close()
site.stop()
finish()
