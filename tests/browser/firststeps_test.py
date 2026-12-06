"""First steps on Home, the keyboard on phones, and the streak calendar (6 Dec 2026). Made-up data only.
   Use: python -X utf8 firststeps_test.py"""
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
errors = []
site = Site(APP)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pg = c.new_page()
    pg.add_init_script(F)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-first-steps]')
    ok('a new budget shows First steps with nothing done yet', pg.get_attribute('[data-first-steps]', 'data-first-steps') == '0')
    ok('each step links to the place to do it', pg.locator('.first-steps a').count() == 4)

    entry(pg, 'spend', '120', 'Tea', category0='Groceries', account='Cash')
    visit(pg, '/', '[data-first-steps]')
    ok('adding an entry ticks the first step', pg.get_attribute('[data-first-steps]', 'data-first-steps') == '1' and pg.locator('[data-step-done=true]').count() == 1)

    # a form on a phone: the Save row stays in reach and the bottom menu steps aside while typing
    visit(pg, '/add-account?type=bank', '[name=name]')
    pg.click('[name=name]')
    pg.wait_for_timeout(300)
    ok('while typing on a phone the bottom menu steps aside', pg.evaluate("'kb' in document.documentElement.dataset") and not pg.is_visible('.bottom'))
    pos = pg.evaluate("getComputedStyle(document.querySelector('.row.save')).position")
    ok('the Save row is pinned at the bottom of the form', pos == 'sticky', pos)
    pg.evaluate("document.activeElement.blur()")
    pg.wait_for_timeout(400)
    ok('and the menu comes back after typing', pg.evaluate("!('kb' in document.documentElement.dataset)") and pg.is_visible('.bottom'))
    ok('no sideways scroll on the form', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    pg.click('button:has-text("Cancel"), a:has-text("Cancel")') if pg.query_selector('button:has-text("Cancel"), a:has-text("Cancel")') else None

    # the streak calendar: weekday letters, days under their weekday, today outlined
    visit(pg, '/streak', '.streak-days')
    first = pg.evaluate("(() => { const li = [...document.querySelectorAll('.streak-days li')]; const pad = li.filter(x => x.classList.contains('sd-pad')).length; const d = li.find(x => !x.classList.contains('sd-pad')).title; return [pad, d]; })()")
    ok('weekday letters are shown above the calendar', pg.inner_text('.streak-week').replace('\n', '') in ('MTWTFSS', 'M T W T F S S'.replace(' ', '')) or len(pg.query_selector_all('.streak-week span')) == 7)
    ok('today is outlined on the calendar', pg.locator('.streak-days .sd-now[aria-current=date]').count() == 1)
    ok('the calendar fits the phone', pg.evaluate("document.querySelector('.streak-days').scrollWidth <= document.querySelector('.streak-days').clientWidth + 1"))

    # hide First steps for good
    visit(pg, '/', '[data-first-steps]')
    pg.click('.first-steps button:has-text("Hide first steps")')
    pg.wait_for_timeout(300)
    pg.reload()
    pg.wait_for_selector('[data-net]')
    pg.wait_for_timeout(800)
    ok('Hide this hides First steps for good on this device', not pg.query_selector('[data-first-steps]'))
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
