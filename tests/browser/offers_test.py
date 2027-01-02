"""Offers (owner 7 Dec 2026: "work on 1-4"): our own products, one labelled sponsor card, Support NSBudget, partner tips.
   - More: "From Nivesh Sahayak" (NSBiz, designs, DeskOrg), Support NSBudget, one card labelled Sponsored
   - every offer link opens separately and tells the other site nothing (rel sponsored noopener noreferrer)
   - showing offers asks no other website for anything (the pictures are inside the app)
   - partner tips only on Receive money (UPI apps) and Bills (Airtel); one after a saved backup
   - Hide offers turns the card and the tips off; our own products and Support stay
   Made-up data only. Use: python -X utf8 offers_test.py [folder for pictures]"""
import json, os, sys
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
OFFERS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'data', 'offers.json'), encoding='utf-8'))
KIND = {k: {o['id'] for o in OFFERS if o['kind'] == k} for k in ('upi', 'bank', 'airtel')}
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
errors = []
site = Site(APP)
outside = []

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    c = b.new_context(viewport={'width': 390, 'height': 844})
    pg = c.new_page()
    pg.add_init_script(F)
    watch(pg, errors)
    base = site.url('/')
    pg.on('request', lambda r: outside.append(r.url) if not r.url.startswith(base[:base.index('/', 8)]) and not r.url.startswith('data:') and not r.url.startswith('blob:') else None)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')

    visit(pg, '/more', '[data-own]')
    first = pg.get_attribute('.offer', 'data-offer')
    seen = {first}
    for _ in range(4):
        pg.reload(); pg.wait_for_selector('.offer')
        seen.add(pg.get_attribute('.offer', 'data-offer'))
    ok('a different offer each time NSBudget opens (never the last one again)', len(seen) >= 3, seen)
    own = pg.eval_on_selector_all('[data-own]', 'a => a.map(x => [x.dataset.own, x.href])')
    ok('More shows our own products: NSBiz, website designs, DeskOrg', [o[0] for o in own] == ['nsbiz', 'designs', 'deskorg'] and all('niveshsahayak.in' in o[1] for o in own), own)
    ok('no GroupChatOn product among them (the two brands stay apart)', not any('groupchaton' in o[1] for o in own))
    ok('Support NSBudget goes to the UPI support page', pg.get_attribute('[data-support]', 'href') == 'https://sponsor.niveshsahayak.in/')
    card = pg.locator('.offer')
    ok('one sponsor card, clearly labelled Sponsored', card.count() == 1 and 'sponsored' in card.inner_text().lower(), card.count())
    rel = pg.get_attribute('.offer a.button', 'rel') or ''
    ok('the offer link opens separately and tells the other site nothing', pg.get_attribute('.offer a.button', 'target') == '_blank' and all(w in rel for w in ['sponsored', 'noopener', 'noreferrer']), rel)
    ok('only offers that fit a money app (UPI apps, savings accounts, Airtel), each opening our page about it', pg.get_attribute('.offer a.button', 'href').startswith('https://promo.niveshsahayak.in/offers/') and not any(w in json.dumps(OFFERS).lower() for w in ('loan', 'credit card', 'lend', 'betting')))
    ok('the card says the link may earn, and that nothing about the person is shared', 'Nothing about you or your budget is shared' in card.inner_text())
    if SHOTS: pg.screenshot(path=SHOTS + '/offers-more.png', full_page=True)

    visit(pg, '/offers', 'main h1')
    wall = pg.eval_on_selector_all('[data-wall]', 'a => a.map(x => x.dataset.wall)')
    ok('More › Offers lists every partner offer and our own products in one place', len(wall) == len(OFFERS) + 3 and {o['id'] for o in OFFERS} | {'nsbiz', 'designs', 'deskorg'} == set(wall), wall)
    rels = pg.eval_on_selector_all('[data-wall] a.button', 'a => a.map(x => x.rel)')
    ok('every offer link there tells the other site nothing', all('noopener' in r and 'noreferrer' in r for r in rels), rels)
    ok('businesses are told where to advertise (promo.niveshsahayak.in)', pg.get_attribute('[data-promo] a', 'href') == 'https://promo.niveshsahayak.in/')
    pg.evaluate('document.querySelectorAll("[data-wall] img").forEach(i => i.loading = "eager")'); pg.wait_for_timeout(800)
    ok('every offer picture loads', pg.evaluate('[...document.querySelectorAll("[data-wall] img")].every(i => i.complete && i.naturalWidth > 0)'))
    if SHOTS: pg.screenshot(path=SHOTS + '/offers-wall.png', full_page=True)
    ok('no sideways scroll on Offers', not pg.evaluate('document.documentElement.scrollWidth > innerWidth'))
    visit(pg, '/receive', 'main h1')
    ok('Receive money: a partner tip for a UPI app', pg.locator('[data-partner-tip]').count() == 1 and pg.get_attribute('[data-partner-tip]', 'data-partner-tip') in KIND['upi'])
    visit(pg, '/bills', 'main h1')
    ok('Bills: a partner tip for Airtel', pg.locator('[data-partner-tip]').count() == 1 and pg.get_attribute('[data-partner-tip]', 'data-partner-tip') in KIND['airtel'])
    visit(pg, '/', '[data-net]')
    ok('Home has no offers', pg.locator('.offer, [data-partner-tip]').count() == 0)

    visit(pg, '/backup', '[data-save-backup]')
    ok('before a backup is saved, no offer on Backup', pg.locator('.offer').count() == 0)
    with pg.expect_download():
        pg.click('[data-save-backup]')
    pg.wait_for_selector('.offer', timeout=15000)
    ok('after a backup is saved: the one offer card', pg.locator('.offer').count() == 1)
    ok('the offer pictures came from NSBudget itself: no other website was asked for anything', not outside, outside[:5])

    pg.click('.offer [data-hide-offers]')
    pg.wait_for_selector('[data-hide-ask]')
    ok('Hide offers first asks kindly, with keeping them as the main button', 'free for everyone' in pg.inner_text('[data-hide-ask]') and 'Settings › Movement and touch › Show offers' in pg.inner_text('[data-hide-ask]') and 'main' in (pg.get_attribute('[data-keep-offers]', 'class') or ''))
    pg.click('[data-keep-offers]')
    ok('Keep showing them: the card stays', pg.locator('.offer').count() == 1 and pg.locator('[data-hide-ask]').count() == 0)
    pg.click('.offer [data-hide-offers]')
    pg.click('[data-hide-yes]')
    pg.wait_for_timeout(300)
    ok('Hide offers removes the card', pg.locator('.offer').count() == 0)
    visit(pg, '/bills', 'main h1')
    ok('and the partner tips', pg.locator('[data-partner-tip]').count() == 0)
    visit(pg, '/more', '[data-own]')
    ok('our own products and Support NSBudget stay', pg.locator('[data-own]').count() == 3 and pg.locator('[data-support]').count() == 1 and pg.locator('.offer').count() == 0)
    visit(pg, '/settings/all', 'main h1')
    box = pg.locator('[name=feel-offers]')
    ok('Settings › Show offers is off now, and can be turned on again', box.count() == 1 and not box.is_checked())
    box.check()
    visit(pg, '/more', '.offer')
    ok('turned on again: the card is back', pg.locator('.offer').count() == 1)
    ok('no sideways scroll on More', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
