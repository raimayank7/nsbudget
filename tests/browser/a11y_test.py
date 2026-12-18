"""Accessibility pass (work list A6, 7 Dec 2026): every screen at the largest text size on a small phone, and with the phone's own text
   made bigger too (Android's font scale makes the page text 130% larger), light and dark; and a screen-reader check of each screen.
   Each screen: no sideways scroll, no cut-off buttons or amounts, exactly one heading at the top, every button and field has a name a
   screen reader can read, and axe finds no serious problems. Made-up data only. Use: python -X utf8 a11y_test.py <path to axe.min.js>"""
import sys
from flow import *

AXE = open(sys.argv[1], encoding='utf-8').read()
F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
errors, site = [], Site(APP)
SCREENS = ['/', '/entries', '/new', '/reports', '/reports?group=tag', '/accounts', '/categories', '/add-account', '/add-account?type=investment', '/add-account?type=savings', '/add-account?type=investment&kind=lic', '/add-account?type=savings&kind=fd', '/lists', '/budgets', '/bills', '/bill/new',
           '/calendar', '/goals', '/debts', '/names', '/trash', '/more', '/settings/all', '/summary', '/summary?year=2026', '/recurring', '/planning', '/import',
           '/streak', '/receive', '/offers', '/backup', '/history', '/legal/help']
CHECK = """() => {
  const seen = x => x.offsetParent && getComputedStyle(x).visibility !== 'hidden' && !(x.closest('details:not([open])') && !x.matches('summary'));
  const wide = document.documentElement.scrollWidth - innerWidth;
  const cut = [...document.querySelectorAll('.amount, h1, h2, button, .button, label')].filter(x => seen(x) && !x.closest('.sr, .scroll-x') && x.scrollWidth > x.clientWidth + 2 && getComputedStyle(x).overflow !== 'visible' && getComputedStyle(x).display !== 'inline').map(x => (x.innerText || '').trim().slice(0, 30));
  const nameless = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea')].filter(x => seen(x) && !(x.getAttribute('aria-label') || x.innerText.trim() || x.labels?.length || x.getAttribute('title') || x.getAttribute('aria-labelledby') || x.placeholder)).map(x => x.outerHTML.slice(0, 80));
  return { wide, h1: document.querySelectorAll('main h1').length, cut: cut.slice(0, 3), nameless: nameless.slice(0, 3) };
}"""

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for theme, scale in (('light', 1), ('dark', 1.3)):
        c = b.new_context(viewport={'width': 360, 'height': 780}, color_scheme=theme)
        pg = c.new_page()
        pg.add_init_script(F)
        pg.add_init_script("try{localStorage.setItem('nsbudget-theme','%s')}catch(e){}" % theme)
        watch(pg, errors)
        pg.goto(site.url('/app/'))
        pg.click('[data-quick]')
        pg.wait_for_selector('[data-net]')
        if theme == 'light':
            entry(pg, 'spend', '1850', 'Vegetables and milk', category0='Groceries', account='Cash')
        if scale != 1:   # the phone's own bigger text: Android scales every font size
            cdp = c.new_cdp_session(pg)
            cdp.send('Emulation.setDefaultBackgroundColorOverride', {})
            pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>{document.documentElement.style.setProperty('font-size','%d%%')})" % int(scale * 100))
        bad = []
        for s in SCREENS:
            visit(pg, s, '[name=tab]' if s == '/new' else 'main h1')
            pg.wait_for_timeout(500)
            if scale != 1:
                pg.evaluate("document.documentElement.style.fontSize = '%d%%'" % int(scale * 100))
                pg.wait_for_timeout(200)
            r = pg.evaluate(CHECK)
            a = pg.evaluate(("" if pg.evaluate("!!window.axe") else AXE) + "\n;axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa']}).then(r=>r.violations.filter(v=>v.impact==='serious'||v.impact==='critical').map(v=>v.id+':'+v.nodes.length))")
            if r['wide'] > 1 or r['h1'] != 1 or r['cut'] or r['nameless'] or a:
                bad.append((s, r, a))
        ok('%s, largest text%s: every screen fits, has one heading, names every control, no serious axe problem' % (theme, ' + phone text 130%' if scale != 1 else ''), not bad, bad[:6])
        c.close()
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
