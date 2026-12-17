"""The Companion's start screen in Hindi and Punjabi (owner 17 Dec 2026: start screen only; once connected it is English).
   Build the Companion first. Use: python -X utf8 companion_lang_test.py [axe.min.js]"""
import re, sys
from flow import *

AXE = open(sys.argv[1], encoding='utf-8').read() if len(sys.argv) > 1 else ''
site = Site(COMPANION)
errors = []
OK_LATIN = r'NSBudget|Companion|WebRTC|Cloudflare|GitHub|Chrome|Edge|PC|VPN|Wi-Fi|More|Stop|Connect to my phone|Connect with one scan|Connect as a new device|They match|Connection|English|Designed|Developed|by|Nivesh|Sahayak|Privacy|policy|Terms|of|use|Disclaimer|What|s|new|Help|Keyboard|shortcuts|Open|source|licences|Install|Version|\d+|Check|for|updates?'
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for name, vp, mob in (('phone', (360, 780), True), ('computer', (1366, 800), False)):
        c = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, is_mobile=mob, has_touch=mob)
        pg = c.new_page()
        watch(pg, errors)
        pg.goto(site.url('/'))
        pg.wait_for_selector('[data-start-lang]')
        en_h = pg.inner_text('main')
        ok(f'{name}: English by default', pg.evaluate("document.querySelector('[data-start-lang=en]').getAttribute('aria-pressed')") == 'true' and 'Connect to my phone' in en_h)
        for code, script in (('hi', 'ऀ-ॿ'), ('pa', '਀-੿')):
            pg.click(f'[data-start-lang={code}]')
            pg.wait_for_timeout(200)
            txt = pg.inner_text('main')
            ok(f'{name} {code}: page language set', pg.evaluate('document.documentElement.lang') == code)
            ok(f'{name} {code}: written in its own script', len(re.findall('[' + script + ']', txt)) > 400, len(re.findall('[' + script + ']', txt)))
            left = [w for w in re.findall(r"[A-Za-z][A-Za-z'’-]+", re.sub(OK_LATIN, ' ', txt))]
            ok(f'{name} {code}: no untranslated English left', len(left) <= 3, left[:12])
            ok(f'{name} {code}: says the app is English once connected', 'NSBudget' in pg.inner_text('main p.soft'))
            ok(f'{name} {code}: one heading, nothing scrolls sideways', pg.evaluate('document.querySelectorAll("h1").length === 1 && document.documentElement.scrollWidth <= innerWidth'))
            if mob:
                ok(f'{name} {code}: language buttons 44 px', pg.evaluate("[...document.querySelectorAll('[data-start-lang]')].every(x => x.getBoundingClientRect().height >= 44)"))
            links = pg.evaluate("[...document.querySelectorAll('[data-about-langs] a')].map(a => [a.textContent, a.getAttribute('href'), a.target])")
            ok(f'{name} {code}: About links in this language', len(links) == 7 and not any(re.search('[A-Za-z]', l[0]) for l in links), links)
            ok(f'{name} {code}: they open the {code} pages on the website', all(l[1] == (f'https://help.niveshsahayak.in/{code}/nsbudget/help/' if s == 'help' else f'https://budget.niveshsahayak.in/{code}/{s}/') and l[2] == '_blank' for l, s in zip(links, ('help', 'whats-new', 'keyboard-shortcuts', 'privacy-policy', 'terms-of-use', 'disclaimer'))), links)
            pg.click('[data-about-langs] a[href="#/legal/licences"]')
            pg.wait_for_selector('main h1:has-text("licences")', timeout=10000)
            ok(f'{name} {code}: licences still open inside the app', True)
            pg.go_back() if False else pg.click('main button:has-text("Back")')
            pg.wait_for_selector('[data-start-lang]')
            pg.click('summary:has-text("' + pg.inner_text('details.more summary') + '")')
            pg.click('details.more button')
            pg.wait_for_selector('.qr, svg[role=img], [aria-label]', timeout=15000)
            pg.wait_for_timeout(400)
            two = pg.inner_text('main')
            ok(f'{name} {code}: two-codes screen translated', len(re.findall('[' + script + ']', two)) > 100 and 'Scan this with your phone' not in two)
            pg.click('button:has-text("Stop")')
            pg.wait_for_timeout(300)
            if AXE:
                a = pg.evaluate(AXE + "\n;axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa']}).then(r=>r.violations.map(v=>[v.id,v.nodes.length,v.nodes[0].html.slice(0,100)]))")
                ok(f'{name} {code}: accessibility', not a, a)
        pg.reload()
        pg.wait_for_selector('[data-start-lang]')
        ok(f'{name}: choice remembered on this computer', pg.evaluate('document.documentElement.lang') == 'pa')
        pg.click('[data-start-lang=en]')
        ok(f'{name}: back to English', 'Connect to my phone' in pg.inner_text('main') and pg.evaluate('document.documentElement.lang') == 'en')
        c.close()
    b.close()
site.stop()
ok('no errors on the page', not errors, errors[:3])
finish()
