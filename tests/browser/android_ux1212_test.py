"""Owner's points of 12 Dec 2026 in real Chrome for Android on the test phone (emulator): planning screens under Plan on More,
   the round Swap icon between From and To, icons for categories a person adds, and Help articles as numbered steps.
   Made-up data only. Start the emulator first, then:
   python -X utf8 android_ux1212_test.py <adb.exe> [device, default emulator-5584] [folder for pictures]
   Never with a real phone connected."""
import os, subprocess, sys, time
from flow import *

ADB = sys.argv[1]
DEV = sys.argv[2] if len(sys.argv) > 2 else 'emulator-5584'
SHOTS = sys.argv[3] if len(sys.argv) > 3 else ''
adb = lambda *a: subprocess.run([ADB, '-s', DEV, *a], capture_output=True, text=True, timeout=120)
errors = []
site = Site(APP)
adb('reverse', 'tcp:%d' % site.port, 'tcp:%d' % site.port)
adb('shell', 'svc', 'power', 'stayon', 'true')
adb('shell', 'am', 'force-stop', 'com.android.chrome')
adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', site.url('/app/'), 'com.android.chrome')
time.sleep(8)
adb('forward', 'tcp:9339', 'localabstract:chrome_devtools_remote')


def shot(name):
    if SHOTS:
        with open(os.path.join(SHOTS, name), 'wb') as f:
            f.write(subprocess.run([ADB, '-s', DEV, 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout)


with sync_playwright() as p:
    b = p.chromium.connect_over_cdp('http://127.0.0.1:9339')
    pg = next((x for c in b.contexts for x in c.pages if 'localhost:%d' % site.port in x.url), None)
    ok('Chrome for Android opened the test copy', pg is not None)
    watch(pg, errors)
    pg.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)")
    pg.reload()
    pg.wait_for_selector('[data-quick], [data-net]', timeout=60000)
    if pg.query_selector('[data-quick]'):
        pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]', timeout=60000)

    visit(pg, '/', '[data-net]')
    pg.wait_for_timeout(2500)
    lay = pg.evaluate("""() => { const b = document.querySelector('#buddy-slot .buddy-button')?.getBoundingClientRect(), h = document.querySelector('.hero').getBoundingClientRect(),
      d = document.querySelector('.home-logo .home-date'), e = document.querySelector('.hero [data-hide]');
      return { helperAbove: !!b && b.bottom <= h.top + 1, date: d && getComputedStyle(d).display !== 'none' ? d.textContent : '', eyeInCard: !!e,
        title: getComputedStyle(document.querySelector('.home h1')).clip !== 'auto' || document.querySelector('.home h1').className.includes('sr'),
        fonts: [...new Set([...document.querySelectorAll('h1,h2,p,strong,span,button')].map(x => getComputedStyle(x).fontFamily.split(',')[0]))] } }""")
    ok('Home: helper in its own row above the cards, date beside the logo, eye in the card, title hidden', lay['helperAbove'] and lay['date'] and lay['eyeInCard'] and lay['title'], lay)
    ok('one font everywhere on Home', lay['fonts'] == ['"Plus Jakarta Sans Variable"'], lay['fonts'])
    shot('android-home.png')
    visit(pg, '/more', 'h1')
    pg.wait_for_timeout(800)
    more = pg.evaluate("Object.fromEntries([...document.querySelectorAll('.more-group')].map(g=>[g.querySelector('h2').textContent,[...g.querySelectorAll('a')].map(a=>a.textContent)]))")
    ok('More: the planning screens are in their groups', 'Planning' in more.get('Plan', []) and 'Recurring entries' in more.get('Bills and money', []) and 'Look ahead' in more.get('Calendar and summary', []), more)
    shot('android-more.png')

    visit(pg, '/new', '[name=tab]')
    pg.check('[name=tab][value=move]')
    pick(pg, 'account', 'Cash')
    pick(pg, 'to', 'Bank account')
    pg.locator('[data-swap]').scroll_into_view_if_needed()
    pg.wait_for_timeout(600)
    m = pg.evaluate("""() => { const f = document.querySelector('[name=account]').getBoundingClientRect(), t = document.querySelector('[name=to]').getBoundingClientRect(),
      s = document.querySelector('[data-swap]').getBoundingClientRect(); return Math.abs((s.top + s.bottom) / 2 - (f.bottom + t.top) / 2) }""")
    ok('the Swap icon sits in the middle between From and To', m < 2, m)
    shot('android-swap-before.png')
    pg.click('[data-swap]')
    pg.wait_for_timeout(500)
    ok('a tap on the icon swaps From and To', (chosen(pg, 'account'), chosen(pg, 'to')) == ('Bank account', 'Cash'), (chosen(pg, 'account'), chosen(pg, 'to')))
    shot('android-swap-after.png')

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
    pg.wait_for_timeout(600)
    icons = pg.evaluate("""() => Object.fromEntries([...document.querySelectorAll('dialog[open] li button')].map(b => [b.textContent.trim(),
      (b.querySelector('svg')?.getAttribute('class') || '').split(' ').find(c => c.startsWith('lucide-') && c !== 'lucide-icon') || '']))""")
    ok('new categories get icons that fit their names', icons.get('Bike repair') == 'lucide-bike' and icons.get('Household Expenses') == 'lucide-house', icons)
    shot('android-categories.png')
    pg.keyboard.press('Escape')

    visit(pg, '/legal/help?topic=ahead', 'h1')
    pg.wait_for_timeout(1200)
    steps = pg.evaluate("""() => { const h = [...document.querySelectorAll('h2,h3')].find(x => x.textContent.trim() === 'Look ahead' && !x.closest('nav'));
      if (!h) return -1; const card = h.closest('section,article,.card') || h.parentElement; return card.querySelectorAll('ol > li').length }""")
    ok('the Look ahead help article has numbered steps', steps >= 3, steps)
    pg.evaluate("[...document.querySelectorAll('h2,h3')].find(x => x.textContent.trim() === 'Look ahead')?.scrollIntoView()")
    pg.wait_for_timeout(600)
    shot('android-help-look-ahead.png')
    ok('no script errors', not errors, errors)
finish()
