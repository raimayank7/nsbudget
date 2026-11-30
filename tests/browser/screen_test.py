"""Layout, accessibility (axe), keyboard, the QR itself, and the keep-screen-on request. Made-up data only.
   Use: python screen_test.py <folder for pictures> <path to axe.min.js>"""
import subprocess, sys
from common import *

SHOTS, AXE = sys.argv[1], open(sys.argv[2], encoding='utf-8').read()
os.makedirs(SHOTS, exist_ok=True)
errors, profiles = [], Profiles()
phone_site, pc_site = Site(APP), Site(COMPANION)
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
B = lambda text: 'button:has-text("%s")' % text


def look(pg, name, w, cs):
    r = pg.evaluate("""()=>{const small=[...document.querySelectorAll('button,input:not([type=checkbox]):not([type=radio]),select,.tick')].filter(x=>x.offsetParent&&x.getBoundingClientRect().height<43.5).map(x=>x.outerHTML.slice(0,80));
      const out=[...document.querySelectorAll('body *')].filter(x=>x.getBoundingClientRect().right>innerWidth+1).map(x=>x.tagName+'.'+x.className).slice(0,3);
      return [document.documentElement.scrollWidth-innerWidth,document.querySelectorAll('h1').length,small.slice(0,3),out]}""")
    good = r[0] <= 0 and r[1] == 1 and not r[2] and not r[3]
    if not good:
        ok('layout: %s %d %s' % (name, w, cs), False, r)
    a = pg.evaluate(AXE + "\n;axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>[v.id,v.impact,v.nodes.length,v.nodes[0].html.slice(0,140)]))")
    if a:
        ok('accessibility: %s %d %s' % (name, w, cs), False, a)
    return good and not a


with sync_playwright() as p:
    try:
        b = p.chromium.launch(channel='chrome')
        all_good, n = True, 0
        for w in (320, 375, 768, 1366):
            for cs in ('light', 'dark'):
                c = b.new_context(viewport={'width': w, 'height': 850}, color_scheme=cs)
                pg = c.new_page()
                watch(pg, errors)
                for name, path in (('website', '/'), ('install', '/app/')):
                    pg.goto(phone_site.url(path))
                    pg.wait_for_selector('h1')
                    pg.wait_for_timeout(500)
                    all_good &= look(pg, name, w, cs)
                    n += 1
                c.close()
                c = b.new_context(viewport={'width': w, 'height': 850}, color_scheme=cs)
                pg, pc = c.new_page(), c.new_page()
                watch(pg, errors)
                watch(pc, errors)
                pg.add_init_script(FAKE_APP)
                pg.goto(phone_site.url('/app/'))
                pg.wait_for_selector('[data-total]')
                for i in range(3):
                    pg.fill('section:has(#add) [name=amount]', '123456789.50')
                    pg.fill('section:has(#add) [name=note]', 'A long note ' + 'verylongwordwithoutspaces' * 4)
                    pg.click('section:has(#add) button[type=submit]')
                    js(pg, 'n => +document.querySelector("[data-total]").dataset.total === n', i + 1)
                pg.wait_for_timeout(500)
                all_good &= look(pg, 'app', w, cs)
                pg.click(B('Open Companion'))
                pc.goto(pc_site.url('/'))
                pc.wait_for_selector(B('Connect to NSBudget'))
                pc.wait_for_timeout(500)
                all_good &= look(pc, 'companion start', w, cs)
                pc.click(B('Connect to NSBudget'))
                one = pc.wait_for_selector('[data-code=out]').input_value()
                all_good &= look(pc, 'companion code', w, cs)
                pg.fill('[data-code=in]', one)
                pg.click(B('Use this code'))
                two = pg.wait_for_selector('[data-code=out]').input_value()
                all_good &= look(pg, 'phone code', w, cs)
                if (w, cs) in ((375, 'dark'), (1366, 'light')):
                    (pg if w == 375 else pc).screenshot(path='%s/code-%d.png' % (SHOTS, w), full_page=True)
                    pc.locator('.qr').screenshot(path='%s/qr-%d.png' % (SHOTS, w))
                    open('%s/qr-%d.txt' % (SHOTS, w), 'w').write(one)
                pc.fill('[data-code=in]', two)
                pc.click(B('Use this code'))
                pg.wait_for_selector('[data-check]', timeout=20000)
                pc.wait_for_selector('[data-check]')
                all_good &= look(pg, 'check code', w, cs)
                pg.click(B('The codes match'))
                pc.click(B('The codes match'))
                pc.wait_for_selector('#budget')
                js(pc, "+document.querySelector('[data-total]').dataset.total === 3")
                pc.wait_for_timeout(400)
                pg.click(B('Disconnect'))
                js(pc, "document.querySelector('[data-link]').dataset.link === 'off'")
                pc.fill('section:has(#add) [name=amount]', '5')
                pc.click('section:has(#add) button[type=submit]')
                pc.wait_for_selector('[data-waiting]')
                all_good &= look(pc, 'companion with waiting change', w, cs)
                n += 6
                if (w, cs) in ((375, 'dark'), (1366, 'light')):
                    pc.screenshot(path='%s/companion-%d.png' % (SHOTS, w), full_page=True)
                    pg.screenshot(path='%s/app-%d.png' % (SHOTS, w), full_page=True)
                c.close()
        ok('layouts and accessibility checks (320 to 1366 px, light and dark)', all_good, '%d screens' % n)

        # --- keyboard only
        c = b.new_context(viewport={'width': 1366, 'height': 900})
        pg = c.new_page()
        pg.add_init_script(FAKE_APP)
        pg.goto(phone_site.url('/app/'))
        pg.wait_for_selector('[data-total]')
        pg.focus('section:has(#add) [name=amount]')
        pg.keyboard.type('45')
        pg.keyboard.press('Tab')
        pg.keyboard.type('By keyboard')
        pg.keyboard.press('Enter')
        js(pg, '+document.querySelector("[data-total]").dataset.total === 1')
        ring = pg.evaluate("getComputedStyle(document.activeElement).outlineStyle")
        ok('an entry can be added with only the keyboard, with a visible focus ring', ring != 'none', ring)

        # --- keep screen on (asks the browser; a real phone must still be tested)
        pg.evaluate("(()=>{window.asked=0;const o=navigator.wakeLock.request.bind(navigator.wakeLock);navigator.wakeLock.request=async t=>{window.asked++;return o(t)};return 1})()")
        pg.click(B('Open Companion'))
        pc = c.new_page()
        pc.goto(pc_site.url('/'))
        pc.click(B('Connect to NSBudget'))
        one = pc.wait_for_selector('[data-code=out]').input_value()
        pg.bring_to_front()
        pg.fill('[data-code=in]', one)
        pg.click(B('Use this code'))
        pg.wait_for_selector('[data-code=out]')
        js(pg, "document.querySelector('[data-screen]').textContent.length > 0")
        ok('asks to keep the screen on while connecting, and shows the answer', pg.evaluate('window.asked') >= 1, pg.inner_text('[data-screen]'))
        b.close()
        ok('no errors in the pages', not errors, errors[:4])
    except Exception as e:
        ok('the test ran to the end', False, str(e)[:500])
    finally:
        phone_site.stop()
        pc_site.stop()
        profiles.clean()
finish()
