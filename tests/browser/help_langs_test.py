"""In-app Help links to the same Help in Hindi and Punjabi on the website (owner 17 Dec 2026); the app's screens stay English."""
from flow import *
site = Site(APP)
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for name, vp, mob in (('phone', (360, 780), True), ('computer', (1366, 800), False)):
        c = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, is_mobile=mob, has_touch=mob)
        pg = c.new_page()
        watch(pg, errors)
        pg.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)")
        pg.goto(site.url('/app/'))
        pg.click('[data-quick]')
        pg.wait_for_selector('[data-net]')
        pg.goto(site.url('/app/#/legal/help'))
        pg.wait_for_selector('[data-help-langs]', timeout=15000)
        links = pg.evaluate("[...document.querySelectorAll('[data-help-langs] a')].map(a => [a.textContent, a.href, a.target, a.rel])")
        ok(f'{name}: Help offers Hindi and Punjabi', [l[0] for l in links] == ['हिन्दी', 'ਪੰਜਾਬੀ'], links)
        ok(f'{name}: the links lead to the website help in that language', [l[1] for l in links] == ['https://help.niveshsahayak.in/hi/nsbudget/help/', 'https://help.niveshsahayak.in/pa/nsbudget/help/'], links)
        ok(f'{name}: they open outside the app, without sending this page', all(l[2] == '_blank' and 'noopener' in l[3] and 'noreferrer' in l[3] for l in links), links)
        ok(f'{name}: tap size 44 px', pg.evaluate("[...document.querySelectorAll('[data-help-langs] a')].every(a => a.getBoundingClientRect().height >= 44)"))
        ok(f'{name}: nothing scrolls sideways', pg.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        c.close()
    b.close()
site.stop()
ok('no errors on the page', not [e for e in errors if 'interactive-widget' not in e], errors[:3])
finish()
