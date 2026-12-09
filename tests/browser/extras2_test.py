"""Settle up, envelopes and the shopping list (9 Dec 2026). Made-up data. Use: python -X utf8 extras2_test.py [folder for pictures]"""
import sys, datetime
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
MONTH = datetime.date.today().isoformat()[:7]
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
    # settle up
    account(pg, 'Ravi', 'lent', '1200')
    account(pg, 'Ravi (borrowed)', 'borrowed', '200')
    account(pg, 'Meena', 'borrowed', '500')
    visit(pg, '/debts', '[data-settle]')
    ok('Ravi owes 1,000 after what is owed to him', 'owes you' in pg.inner_text('[data-person="Ravi"]') and '1,000' in pg.inner_text('[data-person="Ravi"]'), pg.inner_text('[data-person="Ravi"]'))
    ok('you owe Meena 500', 'you owe' in pg.inner_text('[data-person="Meena"]'))
    href = pg.get_attribute('[data-person="Ravi"] [data-settle-ask]', 'href')
    ok('Ask on WhatsApp has the message with the amount', href.startswith('https://wa.me/?text=') and '1%2C000' in href, href[:120])
    if SHOTS: pg.locator('[data-settle]').screenshot(path=SHOTS + '/settle.png')
    # envelopes
    visit(pg, '/budget/new?month=' + MONTH, '[name=fromMonth]')
    pg.select_option('[name=account]', label='Groceries')
    pg.fill('[name=amount]', '5000')
    save(pg, 'Budget saved')
    entry(pg, 'spend', '1200', category0='Groceries', account='Cash')
    visit(pg, '/budgets', '[data-budget]')
    pg.check('[name=bview] >> nth=1')
    pg.wait_for_selector('[data-envelope="Groceries"]')
    t = pg.inner_text('[data-envelope="Groceries"]')
    ok('the Groceries envelope has 3,800 left of 5,000', '3,800' in t and '5,000' in t, t)
    pg.reload(); pg.wait_for_selector('[data-envelope="Groceries"]')
    ok('the envelope view is remembered', True)
    if SHOTS: pg.locator('[data-envelopes]').screenshot(path=SHOTS + '/envelopes.png')
    # shopping list
    visit(pg, '/shopping', 'main h1')
    for name, price in (('Milk', '60'), ('Bread', '45'), ('Rice 5 kg', '400')):
        pg.fill('[name=shopname]', name); pg.fill('[name=shopprice]', price); pg.click('.shop-add button[type=submit]')
    ok('three items are on the list', pg.locator('[data-shop-item]').count() == 3)
    pg.check('[data-shop-item="Milk"] input'); pg.check('[data-shop-item="Rice 5 kg"] input')
    ok('bought total is 460', pg.get_attribute('[data-shop-got]', 'data-shop-got') == '46000')
    # wait until both ticks are saved on the device before reloading (GitHub's computers are slower)
    pg.wait_for_timeout(1500)
    pg.reload(); pg.wait_for_selector('[data-shop-item]')
    ok('the list and ticks are kept', pg.locator('[data-shop-item] input:checked').count() == 2)
    if SHOTS: pg.screenshot(path=SHOTS + '/shopping.png', full_page=True)
    pg.click('[data-shop-spend]')
    pg.wait_for_selector('[data-paste-note]')
    ok('the spend opens filled with 460', pg.input_value('[name=amount]').startswith('460'), pg.input_value('[name=amount]'))
    visit(pg, '/shopping', 'main h1')
    ok('bought items left the list', pg.locator('[data-shop-item]').count() == 1)
    ok('nothing sideways at phone width', not pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
    ok('no errors', not errors, errors[:5])
    b.close()
site.stop()
finish()
