"""The old drawn helper must never flash (owner 12 Dec 2026: "NSBudget have still old characters look after 4-5 seconds").
   When the helper starts talking it gets a new mood, so the app makes a new copy of it. Before the fix that copy showed the old
   drawn figure until its picture had loaded. Here the helper pictures arrive slowly (like a phone line) and every frame of the
   first 10 s on Home is checked, with the browser cache off and the processor slowed 6 times (a phone): once a picture has shown, the drawn figure must never be visible again. Both helpers.
   Made-up data only. Use: python -X utf8 helper_flash_test.py"""
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
WATCH = """(() => { const w = window.__flash = { seen: false, bad: 0, copies: new Set(), frames: 0 };
  const tick = () => { w.frames++;
    document.querySelectorAll('.buddy svg.helper').forEach((s) => {
      w.copies.add(s);
      const d = s.querySelector('.drawn');
      const drawn = d && d.checkVisibility() && getComputedStyle(d).display !== 'none';
      if (!drawn) w.seen = true; else if (w.seen) w.bad++;
    });
    requestAnimationFrame(tick); };
  requestAnimationFrame(tick); })()"""
errors = []
site = Site(APP)


def slow(route):
    time.sleep(0.7)
    route.continue_()


with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    c = b.new_context(viewport={'width': 390, 'height': 844})
    pg = c.new_page()
    pg.add_init_script(F)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    set_up(pg, keys=False)
    for who in ('gullu', 'nidhi'):
        if who == 'nidhi':
            visit(pg, '/settings/all', '.helper-pick')
            pg.locator('.helper-pick label:has(input[value=nidhi])').click()
        cdp = c.new_cdp_session(pg)
        cdp.send('Network.enable'); cdp.send('Network.setCacheDisabled', {'cacheDisabled': True})
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': 6})
        pg.route('**/helpers/**', slow)
        pg.evaluate("sessionStorage.removeItem('nsbudget-gullu-peek')")
        pg.goto(site.url('/app/#/'))
        pg.wait_for_selector('[data-net]')
        pg.evaluate(WATCH)
        pg.wait_for_timeout(10000)
        r = pg.evaluate("({ seen: __flash.seen, bad: __flash.bad, copies: __flash.copies.size, frames: __flash.frames })")
        ok('%s: the picture showed on Home' % who, r['seen'], r)
        ok('%s: the old drawing never came back after the picture (copies made: %d)' % (who, r['copies']), r['bad'] == 0, r)
        pg.unroute('**/helpers/**')
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1}); cdp.send('Network.setCacheDisabled', {'cacheDisabled': False})
    ok('no page errors', not errors, errors)
    b.close()
site.stop()
finish()
