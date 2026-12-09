"""How long the heavy screens take with 50,000 made-up entries (6 Dec 2026). Only timings; no budget data is printed.
   Use: python -X utf8 speed_test.py <big backup>"""
import sys, time
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
BIG = sys.argv[1]
errors = []
site = Site(APP)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 1366, 'height': 900})
    pg.add_init_script(F)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    visit(pg, '/backup', 'section:has(#b3)')
    pg.set_input_files('[name=backup]', BIG)
    pg.wait_for_timeout(400)
    if pg.query_selector('[name=by]'):
        pg.select_option('[name=by]', 'passphrase')
        pg.fill('[name=secret]', PASS)
    pg.click(B('Open and check'))
    js(pg, "!!document.querySelector('[data-found]')", timeout=120000)
    pg.click(B('Replace this budget'))
    js(pg, "document.querySelector('[data-toast]').textContent.includes('was restored')", timeout=180000)
    for path, sel in [('/', '[data-net]'), ('/reports', 'section:has(#r-net) [data-bar]'), ('/summary', '[data-summary] .sum-big'), ('/summary?year=2026', '[data-year] .sum-table'),
                      ('/planning', '[data-tax]'), ('/automatic', '[data-auto-add]'), ('/entries', '[data-entry]'), ('/ahead', '[data-money-ahead] .chart'), ('/reports', '[data-heat-day]'), ('/debts', 'main h1'), ('/taxyear', '.ty-table')]:
        pg.evaluate("location.hash = '#/more'")
        pg.wait_for_selector('main h1', timeout=60000)
        pg.wait_for_timeout(500)
        s = time.time()
        pg.evaluate("p => location.hash = p", path)
        pg.wait_for_selector(sel, timeout=120000)
        t = time.time() - s
        long = pg.evaluate("""() => new Promise(r => { let worst = 0; const o = new PerformanceObserver(l => l.getEntries().forEach(e => worst = Math.max(worst, e.duration))); o.observe({ type: 'longtask', buffered: true }); setTimeout(() => { o.disconnect(); r(Math.round(worst)); }, 1500); })""")
        print('%-22s %5.2f s  longest stall %d ms' % (path, t, long), flush=True)
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
