"""Pictures of NSBudget for the website home page and the install screen (11 Dec 2026; built from store_shots.py).
   Writes public/app/shots/phone-home|phone-list|phone-report.webp (390 x 844) and computer-home.webp (1200 x 750).
   Run it after a change to how Home, Entries or Reports look:  python -X utf8 site_shots.py, then build.
   Old note: pictures of NSBudget for the Microsoft Store and the app's manifest (7 Dec 2026). Made-up budget only.
   Writes public/app/shots/store/wide-*.webp (1280 x 800, computer) and narrow-*.webp (412 x 915, phone), light theme.
   Use: python -X utf8 store_shots.py   (then build; the manifest lists these files)"""
import os
from PIL import Image
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'app', 'shots')
os.makedirs(OUT, exist_ok=True)
site = Site(APP)


def fill(pg):
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    account(pg, 'HDFC Bank', 'bank', '85000')
    entry(pg, 'income', '62000', 'December salary', income='Salary', account='HDFC Bank')
    for amt, note, cat, acc in [('1850', 'Vegetables, milk and fruit', 'Groceries', 'Cash'), ('640', 'Dinner with family', 'Eating out', 'HDFC Bank'),
                                ('349', 'Mobile recharge', 'Mobile and internet', 'HDFC Bank'), ('1450', 'Electricity bill', 'Electricity', 'HDFC Bank'),
                                ('899', 'School books', 'Education', 'HDFC Bank'), ('520', 'Medicines', 'Health', 'Cash'), ('2300', 'Weekly groceries', 'Groceries', 'HDFC Bank')]:
        entry(pg, 'spend', amt, note, category0=cat, account=acc)
    entry(pg, 'move', '3000', 'Cash for the week', account='HDFC Bank', to='Cash')
    # a tidy budget: a backup saved, a monthly limit, first steps closed, no speech bubble
    visit(pg, '/backup', '[data-save-backup]')
    with pg.expect_download():
        pg.click('[data-save-backup]')
    pg.wait_for_timeout(800)
    visit(pg, '/', '[data-net]')
    if pg.query_selector('.first-steps button.icon'):
        pg.click('.first-steps button.icon')


def shot(pg, path, name, ready='main h1', wait=900):
    visit(pg, path, '[name=tab]' if path == '/new' else ready)
    pg.wait_for_timeout(wait)
    pg.evaluate("document.querySelectorAll('.toast, .buddy .quip, .buddy .bubble, [data-quip]').forEach(e => e.style.visibility = 'hidden')")
    raw = os.path.join(OUT, name + '.png')
    pg.screenshot(path=raw)
    Image.open(raw).save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=88)
    os.remove(raw)
    print('wrote', name)


with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for size, scale, names in [({'width': 1200, 'height': 750}, 1, [('/', 'computer-home')]),
                               ({'width': 390, 'height': 844}, 1, [('/', 'phone-home'), ('/entries', 'phone-list'), ('/reports', 'phone-report')])]:
        c = b.new_context(viewport=size, device_scale_factor=scale, color_scheme='light', locale='en-IN', timezone_id='Asia/Kolkata')
        pg = c.new_page()
        pg.add_init_script(F)
        pg.add_init_script("try{localStorage.setItem('nsbudget-offer-last','[]')}catch(e){}")
        fill(pg)
        for path, n in names:
            shot(pg, path, n)
        c.close()
    b.close()
site.stop()
