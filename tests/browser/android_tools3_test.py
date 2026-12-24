"""NSBudget 1.25 tools (Committee, Gas cylinder, Meter readings, Lent things, Function planner, Medicine refills)
   in real Chrome for Android on the Android test phone (emulator). Made-up data only.
   Turns the six tools on, fills one of each by tapping and typing, checks Home shows what needs doing,
   and that no screen scrolls sideways.
   Use: python -X utf8 android_tools3_test.py <adb.exe> [device, default emulator-5584] [folder for pictures]"""
import datetime, os, subprocess, sys, time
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
time.sleep(6)
adb('forward', 'tcp:9339', 'localabstract:chrome_devtools_remote')
TOOLS = ('committee', 'gas', 'meter', 'lent', 'event', 'medicine')


def shot(name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        time.sleep(0.6)
        with open(os.path.join(SHOTS, name + '.png'), 'wb') as f:
            f.write(subprocess.run([ADB, '-s', DEV, 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout)


def flat(pg, where):
    ok(f'{where}: no sideways scroll', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'),
       pg.evaluate('[document.documentElement.scrollWidth, innerWidth]'))


def keyboard_off(pg):
    pg.evaluate('document.activeElement && document.activeElement.blur()')
    pg.wait_for_timeout(900)


def tap_save(pg, sel='.save .main'):
    keyboard_off(pg)
    pg.locator(sel).first.scroll_into_view_if_needed()
    pg.wait_for_timeout(300)
    pg.locator(sel).first.click()


def no_spend(pg, name):
    box = pg.locator(f'[name={name}]')
    if box.count() and box.is_checked():
        box.uncheck(force=True)


def home(pg, sel):
    visit(pg, '/', '.shell')
    pg.wait_for_timeout(800)
    return pg.locator(sel).count()


with sync_playwright() as p:
    b = p.chromium.connect_over_cdp('http://127.0.0.1:9339')
    pg = next((x for c in b.contexts for x in c.pages if 'localhost:%d' % site.port in x.url), None)
    ok('Chrome for Android opened the test copy', pg is not None)
    watch(pg, errors)
    pg.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)")
    pg.evaluate("indexedDB.databases ? indexedDB.databases().then(l => l.forEach(d => indexedDB.deleteDatabase(d.name))) : 0")
    pg.evaluate("localStorage.clear()")
    pg.reload()
    ok('it is real Chrome on Android', 'Android' in pg.evaluate('navigator.userAgent'))
    pg.wait_for_selector('[data-quick], [data-net]', timeout=60000)
    if pg.query_selector('[data-quick]'):
        pg.click('[data-quick]')
    pg.wait_for_selector('[data-buddy]', timeout=60000)
    today = datetime.date.fromisoformat(pg.evaluate(
        "(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0') })()"))
    D = lambda n: (today + datetime.timedelta(days=n)).isoformat()
    MONTH = today.strftime('%Y-%m')
    LAST = (today.replace(day=1) - datetime.timedelta(days=1)).strftime('%Y-%m')

    visit(pg, '/settings/tools', '[data-optional]')
    for t in TOOLS:
        pg.locator(f'[data-tool={t}] .switch').scroll_into_view_if_needed()
        pg.click(f'[data-tool={t}] .switch')
        pg.wait_for_selector(f'[data-tool={t}].on')
    flat(pg, 'Optional features')
    shot('01-optional')
    visit(pg, '/more', '[data-my-tools]')
    ok('More lists the six tools', pg.locator('[data-my-tools] li').count() == 6, pg.locator('[data-my-tools] li').count())
    shot('02-more')

    # Committee: started last month, my turn this month
    visit(pg, '/committee', '[data-new-committee]')
    pg.click('[data-new-committee]')
    pg.wait_for_selector('[name=bcname]')
    pg.fill('[name=bcname]', 'Office BC')
    pg.fill('[name=bcmembers]', '5')
    pg.fill('[name=bcshare]', '1000')
    pg.fill('[name=bcstart]', LAST)
    pg.select_option('[name=bcmine]', MONTH)
    flat(pg, 'New committee')
    shot('03-committee-form')
    ok('the + button is hidden on the committee form', pg.evaluate("getComputedStyle(document.querySelector('.bottom .plus')).display") == 'none')
    tap_save(pg)
    pg.wait_for_selector('[data-committee-month]')
    ok('the committee lists one month a member', pg.locator('[data-committee-month]').count() == 5)
    flat(pg, 'Committee')
    shot('04-committee')

    # Gas: two deliveries 40 days apart
    visit(pg, '/gas/new', '[name=gasname]')
    pg.fill('[name=gasprice]', '850')
    tap_save(pg)
    pg.wait_for_selector('[data-gas-form]')
    for n in (-80, -40):
        pg.fill('[name=gasdate]', D(n))
        no_spend(pg, 'gasspend')
        tap_save(pg, '[data-gas-form] .main')
        pg.wait_for_selector(f'[data-gas-delivery="{D(n)}"]')
    ok('gas: it learns a cylinder lasts 40 days', pg.locator('[data-gas-days="40"]').count() == 1)
    flat(pg, 'Gas cylinder')
    shot('05-gas')

    # Meter: four readings, last month much higher
    visit(pg, '/meter/new', '[name=metername]')
    tap_save(pg)
    pg.wait_for_selector('[data-meter-form]')
    for i, (n, r) in enumerate(((-90, '1000'), (-60, '1150'), (-30, '1300'), (0, '1600'))):
        pg.fill('[name=meterdate]', D(n))
        pg.fill('[name=meterreading]', r)
        tap_save(pg, '[data-meter-form] .main')
        pg.wait_for_function('(n) => document.querySelectorAll(".meter .vlog-list li").length >= n', arg=i + 1)
    ok('meter: units used are worked out', pg.locator('[data-meter-use] tbody tr').count() == 3)
    ok('meter: the big jump is pointed out', pg.locator('[data-meter-high]').count() == 1)
    flat(pg, 'Meter readings')
    shot('06-meter')

    # Lent: a late ladder
    visit(pg, '/lent', '[data-new-lent]')
    pg.click('[data-new-lent]')
    pg.wait_for_selector('[name=lentthing]')
    pg.fill('[name=lentthing]', 'Ladder')
    pg.fill('[name=lentperson]', 'Ravi')
    pg.fill('[name=lenton]', D(-20))
    pg.fill('[name=lentby]', D(-5))
    tap_save(pg)
    pg.wait_for_selector('[data-lent=Ladder]')
    flat(pg, 'Lent things')
    shot('07-lent')

    # Function planner with a caterer due in 3 days
    visit(pg, '/event/new', '[name=eventname]')
    pg.fill('[name=eventname]', 'Wedding')
    pg.fill('[name=eventdate]', D(30))
    pg.fill('[name=eventplan]', '150000')
    pg.fill('[name=eventguests]', '200')
    tap_save(pg)
    pg.wait_for_selector('[data-vendor-form]')
    pg.fill('[name=vendorname]', 'Caterer')
    pg.fill('[name=vendorcost]', '200000')
    pg.fill('[name=vendorpaid]', '50000')
    pg.fill('[name=vendordue]', D(3))
    no_spend(pg, 'vendorspend')
    tap_save(pg, '[data-vendor-form] .main')
    pg.wait_for_selector('[data-vendor=Caterer]')
    ok('planner: still to pay is shown', pg.locator('[data-event-left="15000000"]').count() == 1)
    flat(pg, 'Function planner')
    shot('08-event')

    # Medicine: 6 tablets, 2 a day
    visit(pg, '/medicine/new', '[name=medname]')
    pg.fill('[name=medname]', 'Metformin')
    pg.fill('[name=medfor]', 'Papa')
    pg.fill('[name=medleft]', '6')
    pg.fill('[name=medperday]', '2')
    tap_save(pg)
    pg.wait_for_selector('[data-medicine-left="6"]')
    flat(pg, 'Medicine refills')
    shot('09-medicine')

    # Home lists what needs doing, and the card still fits
    visit(pg, '/', '[data-buddy]')
    pg.wait_for_timeout(1200)
    for sel, what in (('[data-home-committee-turn]', 'committee turn'), ('[data-home-gas]', 'book gas'),
                      ('[data-home-lent]', 'late ladder'), ('[data-home-event]', 'caterer due'), ('[data-home-medicine]', 'buy medicine')):
        ok(f'Home shows: {what}', pg.locator(sel).count() == 1)
    flat(pg, 'Home with the new tools')
    shot('10-home')
    pg.click('[data-home-medicine]')
    pg.wait_for_selector('[data-medicine-form]')
    pg.fill('[name=medcount]', '60')
    no_spend(pg, 'medspend')
    tap_save(pg, '[data-medicine-form] .main')
    pg.wait_for_selector('[data-medicine-left="66"]')
    ok('once the medicine is bought, Home stops showing it', home(pg, '[data-home-medicine]') == 0)
    shot('11-home-after')
    ok('no page errors', not errors, errors)
    adb('shell', 'svc', 'power', 'stayon', 'false')
finish()
