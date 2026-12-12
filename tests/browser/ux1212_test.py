"""Owner's points of 12 Dec 2026: Swap From and To in a transfer, planning screens under Plan on More, and icons for categories a
   person adds. Made-up data only.  Use: python -X utf8 ux1212_test.py chrome [folder for pictures]"""
import os, re, sys, time
from flow import *

CH = sys.argv[1] if len(sys.argv) > 1 else 'chrome'
SHOTS = sys.argv[2] if len(sys.argv) > 2 else ''
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);"
errors = []


def shot(pg, name):
    if SHOTS:
        pg.screenshot(path=os.path.join(SHOTS, name))


with sync_playwright() as p:
    site = Site(APP)
    b = p.chromium.launch(channel=CH)
    c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    pg = c.new_page()
    watch(pg, errors)
    pg.add_init_script(FAKE_APP)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')

    # --- More: planning screens under Plan
    visit(pg, '/more', 'h1')
    plan = pg.eval_on_selector_all('ul.tools a strong', 'l=>l.map(x=>x.textContent)')
    manage = pg.eval_on_selector_all('ul.rows.menu a strong', 'l=>l.map(x=>x.textContent)')
    want = ['Look ahead', 'Recurring entries', 'Planning', 'Shopping list', 'Month summary']
    ok('Look ahead, Recurring entries, Planning, Shopping list and Month summary are under Plan', all(w in plan for w in want), plan)
    ok('and no longer under Manage', not any(w in manage for w in want), manage)
    ok('Manage still has Categories, Backup and Settings', all(w in manage for w in ['Categories', 'Backup', 'Settings']), manage)
    shot(pg, 'more.png')

    # --- Transfer: Swap From and To
    visit(pg, '/new', '[name=tab]')
    pg.check('[name=tab][value=move]')
    pg.wait_for_selector('[data-swap]')
    pick(pg, 'account', 'Cash')
    pick(pg, 'to', 'Bank account')
    a, t = chosen(pg, 'account'), chosen(pg, 'to')
    pg.click('[data-swap]')
    ok('Swap From and To swaps the two accounts in one tap', (chosen(pg, 'account'), chosen(pg, 'to')) == (t, a), (a, t, chosen(pg, 'account'), chosen(pg, 'to')))
    shot(pg, 'swap.png')
    pg.click('[data-swap]')
    ok('a second tap swaps them back', (chosen(pg, 'account'), chosen(pg, 'to')) == (a, t))
    pg.fill('[name=amount]', '700')
    save(pg, 'saved')
    ok('the swapped transfer saves', True)

    # --- new categories get an icon from their name
    visit(pg, '/new', '[name=tab]')
    pg.check('[name=tab][value=spend]')
    for name in ['Bike repair', 'Household Expenses']:
        pg.locator('[name=category0]').first.click()
        pg.click('dialog[open] [data-add-choice]')
        pg.fill('dialog[open] #add-choice', name)
        pg.click('dialog[open] .add-choice button:text-is("Add")')
        js(pg, "!document.querySelector('dialog[open]')")
    pg.locator('[name=category0]').first.click()
    pg.wait_for_selector('dialog[open]')
    icons = pg.evaluate("""() => Object.fromEntries([...document.querySelectorAll('dialog[open] li button')].map(b => [b.textContent.trim(),
      (b.querySelector('svg')?.getAttribute('class') || '').split(' ').find(c => c.startsWith('lucide-') && c !== 'lucide-icon') || '']))""")
    ok('Bike repair gets a bike', icons.get('Bike repair') == 'lucide-bike', icons.get('Bike repair'))
    ok('Household Expenses gets a house', icons.get('Household Expenses') == 'lucide-house', icons.get('Household Expenses'))
    ok('ready-made categories keep their own icons', icons.get('Groceries') == 'lucide-shopping-cart', icons.get('Groceries'))
    shot(pg, 'categories.png')
    pg.keyboard.press('Escape')

    # --- the helper's word after a save: only for a new entry, never "0 entries today"
    visit(pg, '/', '[data-net]')
    pg.wait_for_timeout(1500)
    quips = []
    pg.expose_function('noteQuip', lambda t: quips.append(t))
    pg.evaluate("new MutationObserver(() => { const q = document.querySelector('[data-quip]'); if (q) window.noteQuip(q.textContent) }).observe(document.body, {subtree: true, childList: true, characterData: true})")
    visit(pg, '/categories', 'h1')
    pg.wait_for_timeout(500)
    visit(pg, '/', '[data-net]')
    pg.wait_for_timeout(2500)
    ok('no "0 entries today" after a change that is not an entry', not any(re.search(r'\b0 entries', q) for q in quips), quips)
    entry(pg, 'spend', '45', category0='Groceries', account='Cash')
    visit(pg, '/', '[data-net]')
    pg.wait_for_timeout(2500)
    ok('a new entry still gets a friendly word (never 0)', len(quips) > 0 and not any(re.search(r'0 entries', q) for q in quips), sorted(set(quips)))

    # --- Help: no list of pages under it, and it opens at once the second time
    visit(pg, '/legal/disclaimer', 'h1')
    js(pg, "document.querySelector('.legal-text')", timeout=20000)
    ok('a legal page has no list of other pages under it', pg.locator('.legal-page ul.legal').count() == 0)
    visit(pg, '/legal/help', 'h1')
    js(pg, "document.querySelector('.legal-page .help-centre, .legal-page [data-topic], .legal-page section')", timeout=20000)
    visit(pg, '/', '[data-net]')
    t0 = time.time()
    visit(pg, '/legal/help', 'h1')
    shown = pg.evaluate("!document.querySelector('.legal-wait')")
    ok('Help opens at once the second time (kept in memory)', shown and time.time() - t0 < 2, round(time.time() - t0, 2))
    ok('Help has no list of pages under it', pg.locator('.legal-page ul.legal').count() == 0)
    shot(pg, 'help.png')

    ok('no script errors', not errors, errors)
    b.close()
finish()
