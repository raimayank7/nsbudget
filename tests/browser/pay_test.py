"""Payment details, Receive money with a UPI QR, a livelier Gullu, and the Import choice layout (6 Dec 2026). Made-up data only.
   Use: python -X utf8 pay_test.py [folder for pictures]"""
import sys, urllib.parse
from flow import *
import qr_read

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SHARE = "window.__shared=[];navigator.share=async(d)=>{window.__shared.push(d.text||d.title||'');}"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
errors = []
site = Site(APP)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    ctx = b.new_context(viewport={'width': int(__import__('os').environ.get('NSB_W', '390')), 'height': 844}, color_scheme=__import__('os').environ.get('NSB_SCHEME', 'light'), permissions=['clipboard-read', 'clipboard-write'])
    pg = ctx.new_page()
    pg.add_init_script(F)
    pg.add_init_script(SHARE)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')

    # Import: the two choices have normal-sized round buttons beside their words
    visit(pg, '/import', '.imp-what')
    box = pg.evaluate("[...document.querySelectorAll('.imp-what input')].map(i => { const r = i.getBoundingClientRect(), t = i.nextElementSibling.getBoundingClientRect(); return [Math.round(r.width), Math.round(t.left - r.right)]; })")
    ok('the Import choices have small round buttons right next to their words', all(w <= 26 and 0 <= gap <= 16 for w, gap in box), box)
    if SHOTS: pg.screenshot(path=SHOTS + '/import.png')

    # payment details on a bank account
    account(pg, 'State Bank of India', 'bank', '1000')
    visit(pg, '/accounts', 'main h1')
    pg.click('a:has-text("State Bank of India") >> nth=0')
    pg.wait_for_selector('[data-pay-add]')
    pg.click('[data-pay-add]')
    pg.fill('#pay-holder', 'Asha Rai')
    pg.fill('#pay-number', '30123456789')
    pg.fill('#pay-ifsc', 'sbin1001234')
    pg.fill('#pay-upi', 'asha.rai@oksbi')
    pg.click('[data-pay-form] button.main')
    pg.wait_for_selector('[data-pay-form] .problem, [data-pay-form] [role=alert], [data-pay-form] :text("11 characters")')
    ok('a wrong IFSC is explained in plain words, nothing is saved', '11 characters' in pg.inner_text('[data-pay-form] [data-problem]'), pg.inner_text('[data-pay-form] [data-problem]'))
    ok('a typing mistake is not put in the problem log', 'IFSC' not in (pg.evaluate("localStorage.getItem('nsbudget-problems')") or ''))
    # the branch is filled in from the IFSC (made-up list file, so the test does not need the live site)
    import json as _j
    asked = []
    def _ifsc(route):
        asked.append(route.request.url)
        name = route.request.url.rsplit('/', 1)[-1]
        body = {'index.json': {'asof': 'test', 'parts': {'SBIN': 0}, 'banks': [['State Bank of India', 'sbi']], 'states': [['Punjab', 'punjab']]},
                'SBIN.json': {'0001234': [0, 'Model Town', 'Ludhiana', 0, 'Model Town, Ludhiana', '141002005', '', '', 7]}}.get(name)
        route.fulfill(status=200 if body else 404, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=_j.dumps(body or {}))
    pg.route('https://ifsc.shareyourgroup.com/**', _ifsc)
    pg.fill('#pay-branch', '')
    pg.fill('#pay-ifsc', 'sbin o001234')
    pg.wait_for_selector('[data-ifsc-found=yes]')
    ok('a space and the letter O for the zero are forgiven', True)
    ok('typing the IFSC shows the bank and branch', 'Model Town' in pg.inner_text('[data-ifsc-found]') and 'NEFT' in pg.inner_text('[data-ifsc-found]'), pg.inner_text('[data-ifsc-found]'))
    ok('the empty Branch box is filled in', pg.input_value('#pay-branch') == 'Model Town, Ludhiana', pg.input_value('#pay-branch'))
    ok('only the bank file is asked for, never the exact code', asked and all('0001234' not in u for u in asked), asked)
    pg.fill('#pay-ifsc', 'SBIN0009999')
    pg.wait_for_selector('[data-ifsc-found=no]')
    ok('a code with no branch is explained', True)
    pg.fill('#pay-ifsc', 'sbin0001234')
    pg.click('[data-pay-form] button.main')
    try:
        pg.wait_for_selector('[data-pay-card]', timeout=8000)
    except Exception:
        print('FORM:', pg.inner_text('[data-pay-form]').replace(chr(10), ' | '))
        raise
    ok('the account number shows only its last 4 digits', pg.inner_text('[data-pay="Account number"]') == '•••• 6789')
    ok('the IFSC is kept in capitals', pg.inner_text('[data-pay="IFSC"]') == 'SBIN0001234')
    pg.click('[data-pay-share]')
    shared = pg.evaluate('window.__shared[0]')
    ok('Share details sends every detail in one message', all(x in shared for x in ['Asha Rai', '30123456789', 'SBIN0001234', 'asha.rai@oksbi']), shared)
    if SHOTS: pg.screenshot(path=SHOTS + '/pay-card.png', full_page=True)

    # Receive money on the account page, and the page of its own
    pg.click('[data-pay-receive]')
    pg.wait_for_selector('[data-receive-qr]')
    pg.fill('#rc-amount', '450.50')
    pg.fill('#rc-note', 'Rent Dec')
    pg.wait_for_selector('[data-receive-amount]')
    link = qr_read.read(pg)
    if SHOTS: pg.locator('[data-receive]').screenshot(path=SHOTS + '/receive-box.png')
    ok('payment buttons stay on one line', pg.evaluate("[...document.querySelectorAll('.recv-actions>*,.pay-actions>*')].every(e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().height<60)"))
    q = urllib.parse.parse_qs(urllib.parse.urlsplit(link).query)
    ok('the QR is a UPI payment link with the UPI ID, name, amount and note', link.startswith('upi://pay?') and q.get('pa') == ['asha.rai@oksbi'] and q.get('pn') == ['Asha Rai'] and q.get('am') == ['450.50'] and q.get('tn') == ['Rent Dec'], link)
    visit(pg, '/receive', 'main h1')
    pg.wait_for_selector('[data-receive-qr]')
    ok('More › Receive money shows the QR too', pg.is_visible('[data-receive-share]'))
    if SHOTS: pg.screenshot(path=SHOTS + '/receive.png', full_page=True)
    pg.click('[data-receive-got]')
    pg.wait_for_selector('[name=tab][value=income]:checked')
    ok('Got it opens a new income for that account', True)

    # Gullu: a word after a save, giggles, Tell me on a long press, ducks while scrolling
    entry(pg, 'spend', '120', 'Tea', category0='Groceries', account='Cash')
    visit(pg, '/', '[data-buddy]')
    pg.wait_for_selector('[data-quip]', timeout=8000)
    ok('Gullu says a word about the save on Home', 'today' in pg.inner_text('[data-quip]').lower() or 'noted' in pg.inner_text('[data-quip]').lower(), pg.inner_text('[data-quip]'))
    pg.wait_for_selector('[data-quip]', state='detached', timeout=8000)
    if pg.query_selector('[data-bubble]'):
        pg.click('[data-bubble] .close')
    for _ in range(3):
        pg.click('.buddy-button')
        pg.wait_for_timeout(120)
    pg.wait_for_selector('[data-quip]')
    ok('three quick taps make Gullu giggle', any(w in pg.inner_text('[data-quip]') for w in ['Hehe', 'Hee hee', 'Ha ha']), pg.inner_text('[data-quip]'))
    pg.wait_for_selector('[data-toast] p', state='detached', timeout=15000)
    pg.wait_for_timeout(500)
    # Gullu walks a few steps now and then: press where he is right now, and try again if he had just moved
    for _ in range(4):
        btn = pg.locator('.buddy-button').bounding_box()
        pg.mouse.move(btn['x'] + btn['width'] / 2, btn['y'] + btn['height'] / 2)
        pg.mouse.down(); pg.wait_for_timeout(700); pg.mouse.up()
        pg.wait_for_timeout(500)
        if pg.query_selector('[data-tell]'):
            break
        if pg.query_selector('[data-bubble] .close'):
            pg.click('[data-bubble] .close')
        pg.wait_for_timeout(1500)
    pg.wait_for_selector('[data-tell]')
    ok('holding Gullu down opens Tell me', pg.is_visible('#tell-box'))
    pg.fill('#tell-box', 'show my QR')
    pg.press('#tell-box', 'Enter')
    pg.wait_for_selector('[data-receive-qr]')
    ok('"show my QR" opens Receive money', True)
    visit(pg, '/', '[data-buddy]')
    pg.click('[data-net]', position={'x': 20, 'y': 20})
    pg.wait_for_timeout(300)
    ok('Gullu looks towards a tap', pg.evaluate("document.querySelector('.buddy .gullu').classList.contains('g-looking')"))
    pg.mouse.wheel(0, 400)
    pg.wait_for_timeout(150)
    # on his stage (owner 12 Dec 2026) Gullu scrolls away with the page instead of floating over it, so he does not need to duck
    ok('Gullu scrolls with the page on his stage, never covering it', pg.evaluate("getComputedStyle(document.querySelector('[data-buddy]')).position") != 'fixed' and not pg.evaluate("document.querySelector('[data-buddy]').classList.contains('ducked')"))
    ok('no sideways scroll', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
