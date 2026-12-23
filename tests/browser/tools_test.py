"""Optional tools (22 Dec 2026): Daily register, Cash counter, Insurance register, Wishlist; and the calm helper card on Home.
   Made-up data only. Use: python -X utf8 tools_test.py [picture folder]"""
import datetime, os, sys
from flow import *

SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);window.__gullus=[]"
errors = []
site = Site(APP)
TODAY = datetime.datetime.now(__import__('zoneinfo').ZoneInfo('America/New_York')).date()   # the browser below runs in New York time


def shot(pg, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        pg.wait_for_timeout(400)
        pg.screenshot(path=f'{SHOTS}/{name}.png')


def turn_on(pg, ids):
    visit(pg, '/settings/tools', '[data-optional]')
    for t in ids:
        pg.click(f'[data-tool={t}] .switch')
        pg.wait_for_selector(f'[data-tool={t}].on')


with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for w, h in ((390, 844), (1366, 860)):
        tag = 'phone' if w < 900 else 'computer'
        c = b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/New_York')
        pg = c.new_page()
        pg.add_init_script(F)
        watch(pg, errors)
        pg.goto(site.url('/app/'))
        pg.click('[data-quick]')
        pg.wait_for_selector('[data-buddy]')

        # calm card: greeting above the band, words only in the card, Tell me at its corner
        ok(f'{tag}: the greeting is a heading above the band', pg.locator('[data-greet]').count() == 1 and pg.locator('.buddy .stand-hello').count() == 0)
        ok(f'{tag}: the card has no close button or tail, and Tell me is at its corner', pg.locator('.buddy .bubble .close').count() == 0 and pg.locator('.card-tell').count() == 1)
        if not pg.query_selector('[data-bubble]'):
            pg.click('.buddy-button')
        pg.wait_for_selector('[data-bubble]')
        full = pg.evaluate("document.querySelector('[data-bubble] p').textContent")
        ok(f'{tag}: a message shows whole at once (no typing)', len(full) > 10 and pg.locator('[data-bubble] .to-type').count() == 0, full)
        pg.click('.card-tell')
        pg.wait_for_selector('[data-tell]')
        ok(f'{tag}: the corner button opens Tell me and then closes it', pg.locator('.card-tell[aria-pressed=true]').count() == 1)
        pg.click('.card-tell')
        pg.wait_for_selector('[data-tell]', state='detached')

        turn_on(pg, ['register', 'cash', 'insurance', 'wishlist'])
        visit(pg, '/more', '[data-my-tools]')
        ok(f'{tag}: More lists the four tools under My tools', pg.locator('[data-my-tools] li').count() == 4)
        shot(pg, f'{tag}-more')

        # ---- Daily register
        visit(pg, '/register', '[data-new-register]')
        pg.click('[data-new-register]')
        pg.wait_for_selector('[name=regname]')
        pg.fill('[name=regqty]', '1')
        pg.fill('[name=regrate]', '60')
        start = TODAY.replace(day=1).isoformat()
        pg.fill('[name=regstart]', start)
        shot(pg, f'{tag}-register-form')
        pg.click('.save .main')
        pg.wait_for_selector('.reg-grid')
        days = TODAY.day
        bill = int(pg.get_attribute('[data-bill]', 'data-bill'))
        ok(f'{tag}: every day of this month so far is counted', bill == days * 6000, [bill, days])
        pg.click(f'[data-day="{TODAY.isoformat()}"]')
        pg.click('[data-set-qty="0"]')
        ok(f'{tag}: a day that did not come is left out of the bill', wait_until(lambda: pg.get_attribute('[data-bill]', 'data-bill') == str((days - 1) * 6000), 10))
        if days > 1:
            d = TODAY.replace(day=1).isoformat()
            pg.click(f'[data-day="{d}"]')
            pg.click('[data-set-qty="2"]')
            ok(f'{tag}: a day with more is counted with more', wait_until(lambda: pg.get_attribute('[data-bill]', 'data-bill') == str(days * 6000), 10))
        shot(pg, f'{tag}-register')
        pg.click('[data-reg-pay]')
        pg.wait_for_selector('[data-entry-form], form')
        ok(f'{tag}: Add as spending opens a new entry', '#/new' in pg.url)
        visit(pg, '/register', '[data-register]')
        pg.click('[data-register]')
        pg.wait_for_selector('[data-paid]')
        ok(f'{tag}: the month is marked paid', True)

        # ---- Cash counter
        visit(pg, '/cash-count', '[data-cash-total]')
        pg.fill('[name=n500]', '3')
        pg.fill('[name=n100]', '4')
        pg.click('[data-cash=c10] .stepper button:has-text("+")')
        pg.click('[data-cash=c10] .stepper button:has-text("+")')
        ok(f'{tag}: the cash total adds up', pg.get_attribute('[data-cash-total]', 'data-cash-total') == '192000', pg.get_attribute('[data-cash-total]', 'data-cash-total'))
        ok(f'{tag}: it is compared with the cash in NSBudget', pg.locator('[data-cash-diff="192000"]').count() == 1)
        shot(pg, f'{tag}-cash')

        # ---- Insurance
        visit(pg, '/insurance', '[data-new-policy]')
        pg.click('[data-new-policy]')
        pg.wait_for_selector('[name=polname]')
        pg.fill('[name=polname]', 'Family health cover')
        pg.select_option('[name=poltype]', 'health')
        pg.fill('[name=polinsurer]', 'Example Insurance')
        pg.fill('[name=polpremium]', '18000')
        pg.select_option('[name=polevery]', 'year')
        due = (TODAY + datetime.timedelta(days=5)).isoformat()
        pg.fill('[name=poldue]', due)
        pg.fill('[name=polcover]', '500000')
        pg.fill('[name=polnominee]', 'Asha')
        pg.click('.save .main')
        pg.wait_for_selector('[data-policy]')
        ok(f'{tag}: the policy is listed with days to its premium', pg.locator('[data-due-days="5"]').count() == 1)
        shot(pg, f'{tag}-insurance')
        pg.click('[data-policy]')
        pg.wait_for_selector('[data-premium-paid]')
        pg.click('[data-premium-paid]')
        pg.wait_for_url('**/#/new**')
        visit(pg, '/insurance', '[data-policy]')
        ok(f'{tag}: paying moves the next premium a year on', pg.locator('[data-due-days="5"]').count() == 0)

        # ---- Wishlist
        visit(pg, '/wishlist', '[name=wishname]')
        pg.fill('[name=wishname]', 'Headphones')
        pg.fill('[name=wishprice]', '2500')
        pg.click('.wish-add .main')
        pg.wait_for_selector('[data-wish=Headphones]')
        pg.fill('[name=wishname]', 'Smart watch')
        pg.fill('[name=wishprice]', '4000')
        pg.check('[name=wishwait] >> nth=0')
        pg.click('.wish-add .main')
        pg.wait_for_selector('[data-wish="Smart watch"]')
        ok(f'{tag}: an item without a wait is ready to decide', pg.locator('.wish.ready').count() == 1)
        pg.click('[data-wish="Smart watch"] [data-wish-drop]')
        pg.wait_for_selector('[data-wish-kept="400000"]')
        ok(f'{tag}: skipping counts the money kept', True)
        shot(pg, f'{tag}-wishlist')

        # ---- Home (23 Dec 2026): the register shows only when a month's bill is ready, so not on an ordinary day of its first month
        visit(pg, '/', '[data-buddy]')
        last_day = (TODAY.replace(day=28) + datetime.timedelta(days=4)).replace(day=1) - datetime.timedelta(days=1)
        ok(f'{tag}: Home has no daily register line until the bill is ready', pg.locator('[data-home-register]').count() == (1 if TODAY == last_day else 0))
        shot(pg, f'{tag}-home')
        c.close()
    b.close()
ok('no page errors', not errors, errors)
finish()
