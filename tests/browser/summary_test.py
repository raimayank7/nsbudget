"""Month summary (6 Dec 2026): the page, its numbers, one A4 page when printed, and the text shared. Made-up data only.
   Use: python -X utf8 summary_test.py [folder for pictures]"""
import io, sys
from flow import *
from pypdf import PdfReader

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
errors = []
site = Site(APP)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.add_init_script(F + ";window.__shared=null;navigator.share=d=>{window.__shared=d;return Promise.resolve()}")
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    entry(pg, 'income', '50000', income='Salary', account='Bank account')
    entry(pg, 'spend', '1200', category0='Groceries', account='Cash')
    entry(pg, 'spend', '800', category0='Eating out', account='Cash')
    entry(pg, 'spend', '300', category0='Groceries', account='Cash')
    visit(pg, '/summary', '[data-summary]')
    t = pg.inner_text('.summary')
    ok('income, spending and saved are shown', '₹50,000.00' in t and '₹2,300.00' in t and '₹47,700.00' in t, t[:300])
    ok('categories are listed with their share', 'Groceries' in t and '65%' in t and 'Eating out' in t)
    ok('no sideways scroll on a phone', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    if SHOTS: pg.screenshot(path=SHOTS + '/summary-390.png', full_page=True)
    pg.click('button:has-text("Share")')
    shared = pg.evaluate('window.__shared && window.__shared.text') or ''
    ok('Share sends a short text of the month', 'Income ₹50,000.00' in shared and 'Groceries: ₹1,500.00' in shared, shared[:200])
    pdf = pg.pdf(format='A4', print_background=True)
    pages = len(PdfReader(io.BytesIO(pdf)).pages)
    ok('printed, the summary fits on one A4 page', pages == 1, pages)
    if SHOTS: open(SHOTS + '/summary.pdf', 'wb').write(pdf)
    # net worth over a longer time, in Reports
    visit(pg, '/reports', 'main h1')
    pg.click('.net-span button:has-text("2 years")')
    pg.wait_for_timeout(500)
    bars = pg.locator('#r-net ~ .chart [data-bar], section:has(#r-net) [data-bar]').count()
    ok('Reports: what you own minus what you owe can go back 2 years', bars == 24, bars)
    ok('Reports: the change over that time is shown', pg.locator('[data-net-change]').count() == 1, pg.inner_text('section:has(#r-net) .help'))
    if SHOTS: pg.locator('section:has(#r-net)').screenshot(path=SHOTS + '/net-2y.png')
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
