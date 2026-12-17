"""The Hindi and Punjabi website pages (review 17 Dec 2026): every page in each language opens, says its language, has hreflang
for all three, a language line, one heading, the English credit, no broken links or pictures, and fits a phone screen. The app
stays English: the pages shown inside the app (their main part) carry no language line."""
import json, re
from flow import *
site = Site(APP)
errors = []
PAGES = ['', 'privacy-policy/', 'terms-of-use/', 'disclaimer/', 'whats-new/', 'keyboard-shortcuts/']
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    c = b.new_context(viewport={'width': 360, 'height': 780}, is_mobile=True, has_touch=True)
    pg = c.new_page()
    watch(pg, errors)
    seen = set()
    for lang in ('en', 'hi', 'pa'):
        if lang != 'en':
            # since 17 Dec 2026 the Hindi and Punjabi help live on help.niveshsahayak.in: this page keeps the text (help. reads it) and forwards there
            h = pg.request.get(site.url(f'/{lang}/help/')).text()
            there = f'https://help.niveshsahayak.in/{lang}/nsbudget/help/'
            ok(f'{lang} help: forwards to help.niveshsahayak.in', f'content="0;url={there}"' in h and f'rel="canonical" href="{there}"' in h and 'noindex,follow' in h)
            ok(f'{lang} help: still holds the text for help.niveshsahayak.in', h.count('<h2') >= 8 and h.count('help-shots/') >= 10)
        for page in PAGES:
            path = ('/' if lang == 'en' else f'/{lang}/') + page
            r = pg.goto(site.url(path))
            pg.wait_for_load_state('load')
            name = f'{lang} {path}'
            ok(f'{name}: opens', r.status == 200, r.status)
            ok(f'{name}: says its language', pg.evaluate('document.documentElement.lang') == lang)
            alts = pg.evaluate("[...document.querySelectorAll('link[rel=alternate]')].map(l => l.hreflang).sort().join()")
            ok(f'{name}: hreflang for en, hi, pa and x-default', alts == 'en,hi,pa,x-default', alts)
            ok(f'{name}: a language line with three links', pg.locator('nav.langs a').count() == 3)
            ok(f'{name}: one main heading', pg.locator('h1').count() == 1)
            ok(f'{name}: the credit stays in English', 'Designed & Developed by: Nivesh Sahayak' in pg.inner_text('body'))
            ok(f'{name}: fits the phone screen', pg.evaluate('document.documentElement.scrollWidth <= innerWidth'))
            ok(f'{name}: no language line inside main', pg.locator('main nav.langs').count() == 0)
            bad = pg.evaluate("[...document.images].filter(i => i.complete && !i.naturalWidth).map(i => i.src)")
            ok(f'{name}: every picture loads', not bad, bad)
            if lang != 'en':
                txt = pg.inner_text('main' if page else 'body')
                eng = len(re.findall(r'\b[a-z]{4,}\b', txt))
                words = len(txt.split())
                ok(f'{name}: written in the language ({eng} lowercase English words of {words})', eng < max(25, words * 0.06), eng)
            if not page:
                ld = json.loads(pg.evaluate("document.querySelector('script[type=\"application/ld+json\"]').textContent"))
                faq = [g for g in ld['@graph'] if g['@type'] == 'FAQPage']
                ok(f'{name}: FAQ data for search with 7 questions', faq and len(faq[0]['mainEntity']) == 7 and len(faq[0]['mainEntity']) == pg.locator('details.qa').count())
            for href in pg.evaluate("[...document.querySelectorAll('a[href]')].map(a => a.href).filter(h => h.startsWith(location.origin))"):
                seen.add(href.split('#')[0])
    for href in sorted(seen):
        if href.endswith('/app/') or href.endswith('.txt') or '/help' in href:   # English help forwards to help.niveshsahayak.in
            continue
        r = pg.request.get(href)
        ok(f'link works: {href.replace(site.url(""), "/")}', r.status == 200, r.status)
    c.close()
    b.close()
site.stop()
ok('no errors on the pages', not [e for e in errors if 'interactive-widget' not in e and 'cloudflareinsights' not in e and 'cf.js' not in e], errors[:3])
finish()
