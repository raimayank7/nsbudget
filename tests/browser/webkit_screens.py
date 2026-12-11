"""Open the main screens in WebKit and report any that crash the page (Mac check of a crash seen in WebKit on Windows, 11 Dec 2026)."""
import sys
sys.path.insert(0, __import__('os').path.dirname(__file__))
from common import *
from playwright.sync_api import sync_playwright

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true,media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}:m(q);"
ROUTES = ['streak', 'reports', 'entries', 'accounts', 'settings', 'helper', 'more', 'ahead', 'summary', 'legal/help', 'budgets']
site = Site(APP); bad = []
with sync_playwright() as p:
    b = p.webkit.launch(); print('WebKit', b.version, flush=True)
    for r in ROUTES:
        pg = b.new_page(viewport={'width': 390, 'height': 844}); crashed = []
        pg.on('crash', lambda: crashed.append(1)); pg.add_init_script(F)
        try:
            pg.goto(site.url('/app/')); pg.click('[data-quick]', timeout=15000); pg.wait_for_selector('[data-net]', timeout=15000)
            pg.goto(site.url('/app/#/' + r)); pg.wait_for_timeout(6000)
            h1 = '' if crashed else pg.evaluate("(document.querySelector('h1')||{}).textContent||''")
            msg = 'CRASH' if crashed else 'ok  ' + h1[:40]
        except Exception as e:
            msg = ('CRASH ' if crashed else 'ERROR ') + str(e).split('\n')[0][:90]
        print(f'{r:12} {msg}', flush=True)
        if not msg.startswith('ok'): bad.append(r)
        try: pg.close()
        except Exception: pass
    b.close()
print('FAILED:', bad if bad else 'none')
sys.exit(1 if bad else 0)
