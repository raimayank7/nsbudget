"""Home with the helper at phone and computer width, light and dark (9 Dec 2026). Made-up data only."""
import sys, datetime
from flow import *
OUT = sys.argv[1]
F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
site = Site(APP); errors = []
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for who in ('gullu', 'nidhi'):
        for w, h, dark in ((390, 844, False), (390, 844, True), (1366, 768, False)):
            c = b.new_context(viewport={'width': w, 'height': h}, color_scheme='dark' if dark else 'light', timezone_id='America/New_York')
            c.clock.set_fixed_time(datetime.datetime.now(datetime.timezone.utc).replace(hour=15, minute=0))
            pg = c.new_page(); watch(pg, errors)
            pg.add_init_script(F + (";localStorage.setItem('nsbudget-helper','nidhi')" if who == 'nidhi' else ''))
            pg.goto(site.url('/app/')); pg.click('[data-quick]'); pg.wait_for_selector('[data-buddy]'); pg.wait_for_timeout(3500)
            pg.evaluate("document.querySelector('[data-bubble]') && document.querySelector('.buddy-button').click()"); pg.wait_for_timeout(800)
            pg.screenshot(path=f"{OUT}/size-{who}-{w}{'-dark' if dark else ''}.png")
            c.close()
    b.close()
print('errors', errors)
