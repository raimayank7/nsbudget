"""The gentle streak and Gullu's Tell me (6 Dec 2026). Made-up data only.  Use: python -X utf8 tell_test.py [folder for pictures]"""
import sys, datetime
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
# outfits that unlock with the streak are announced by their own test (_wardrobe_check.py); here only the milestone counts
F += ";localStorage.setItem('nsbudget-gullu-unlocked','gullu-kurta|gullu-cricket|gullu-wedding|gullu-winter|gullu-traveller|nidhi-blue|nidhi-green|nidhi-festive|nidhi-winter|nidhi-golden|place-himalaya|place-desert|place-marinedrive|place-tea|place-ladakh')"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
errors = []
site = Site(APP)
# mid-month (12 Dec 2026): the streak calendar shows one month, so the three days must fall in the same month whatever today is
now = datetime.datetime.now().replace(day=15, hour=11, minute=0, second=0, microsecond=0)

def tell(pg, text):
    visit(pg, '/', '[data-net]')
    pg.wait_for_timeout(800)   # Gullu may speak up by itself just after Home opens
    for _ in range(8):
        if pg.query_selector('[data-tell]'):
            break
        if pg.query_selector('[data-bubble] [data-tell-open]'):
            pg.click('[data-bubble] [data-tell-open]')
        else:
            pg.click('.buddy-button')
        pg.wait_for_timeout(700)
    pg.fill('#tell-box', text)
    pg.press('#tell-box', 'Enter')

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.add_init_script(F)
    watch(pg, errors)
    # three days in a row, two days ago until today
    pg.clock.set_fixed_time(now - datetime.timedelta(days=2))
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    account(pg, 'Savings', 'savings', '')
    for back in (2, 1, 0):
        pg.clock.set_fixed_time(now - datetime.timedelta(days=back))
        pg.reload()
        pg.wait_for_selector('main h1')
        entry(pg, 'spend', '100', 'Day %d' % back, category0='Groceries', account='Cash')
    visit(pg, '/', '[data-net]')
    pg.wait_for_selector('[data-streak-chip]')
    ok('the flame beside Gullu shows 3 days in a row', pg.get_attribute('[data-streak-chip]', 'data-streak-chip') == '3')
    # opening counts for the streak too (11 Dec 2026), so the 3rd day may be celebrated as soon as the app opens that day,
    # before this test reaches Home: either the bubble is showing now, or the milestone is already recorded
    try:
        pg.wait_for_selector('[data-bubble="streak"]', timeout=6000); said = pg.inner_text('[data-bubble]')
    except Exception:
        said = ''
    marked = '3:' in (pg.evaluate("localStorage.getItem('nsbudget-gullu-milestones')") or '')
    ok('Gullu celebrates the 3-day milestone', '3 days in a row' in said or marked, said or 'recorded earlier')
    if SHOTS: pg.screenshot(path=SHOTS + '/streak-home.png')
    pg.reload()
    pg.wait_for_selector('[data-streak-chip]')
    pg.wait_for_timeout(2500)
    ok('the milestone is celebrated once only', pg.locator('[data-bubble="streak"]').count() == 0)
    pg.click('[data-streak-chip]')
    pg.wait_for_selector('[data-streak]')
    ok('the streak page shows the streak', pg.get_attribute('[data-streak]', 'data-streak') == '3')
    ok('the first badge is earned', pg.get_attribute('[data-badge="first"]', 'data-got') == 'true')
    ok('three days are marked on the calendar', pg.locator('.streak-days .sd-done').count() == 3)
    pg.wait_for_timeout(1200)
    ok('the streak calendar fits the phone', pg.evaluate("document.querySelector('.streak-days').scrollWidth <= document.querySelector('.streak-days').clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1"))
    if SHOTS: pg.screenshot(path=SHOTS + '/streak-page.png', full_page=True)

    # Tell me: an entry
    tell(pg, 'spent 450 on groceries from cash')
    pg.wait_for_selector('[name=amount]')
    pg.wait_for_timeout(500)
    ok('Tell me opens the new entry filled in', '450' in pg.input_value('[name=amount]'), pg.input_value('[name=amount]'))
    ok('Gullu never saves by itself: the form waits for Save', pg.is_visible('form button.main:has-text("Save")'))
    save(pg, 'Entry saved')
    # a transfer
    tell(pg, 'moved 500 from cash to savings')
    pg.wait_for_selector('[name=tab][value=move]:checked', timeout=10000)
    ok('a transfer opens the Transfer tab with the amount', '500' in pg.input_value('[name=amount]'))
    if SHOTS: pg.screenshot(path=SHOTS + '/tell-transfer.png')
    # questions
    tell(pg, 'how much did I spend on groceries this week?')
    pg.wait_for_selector('[data-bubble="answer"]')
    ok('Gullu answers how much was spent', '750' in pg.inner_text('[data-bubble]'), pg.inner_text('[data-bubble]'))
    pg.wait_for_timeout(800)
    if SHOTS: pg.screenshot(path=SHOTS + '/tell-answer.png')
    pg.click('[data-bubble] .close')
    tell(pg, 'what is my cash balance?')
    pg.wait_for_selector('[data-bubble="answer"]')
    ok('Gullu answers a balance', 'Cash has' in pg.inner_text('[data-bubble]'), pg.inner_text('[data-bubble]'))
    pg.click('#h-ready')   # Home has no visible title since 12 Dec 2026: tap the Ready to spend card instead
    pg.wait_for_selector('[data-bubble]', state='detached')
    ok('a tap elsewhere closes the bubble', True)
    visit(pg, '/entries', 'main h1')
    ok('Gullu shows only on Home', pg.locator('[data-buddy]').count() == 0)
    visit(pg, '/settings/all', 'main h1')
    pg.uncheck('[name=feel-streak]')
    visit(pg, '/', '[data-net]')
    ok('Settings can hide the streak', pg.locator('[data-streak-chip]').count() == 0)
    ok('no sideways scroll', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
