"""Third set of optional tools (23 Dec 2026): Committee, Gas cylinder, Meter readings, Lent things, Function planner, Medicine refills.
   Also: their screens load only when opened, Home shows a line only when something needs doing and goes away once it is done,
   and nothing is added to the budget by itself. Made-up data only. Use: python -X utf8 tools3_test.py [picture folder]"""
import datetime, os, sys
from flow import *

SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);window.__gullus=[]"
errors = []
site = Site(APP)
TODAY = datetime.datetime.now(__import__('zoneinfo').ZoneInfo('America/New_York')).date()   # the browser below runs in New York time
D = lambda n: (TODAY + datetime.timedelta(days=n)).isoformat()
MONTH = TODAY.strftime('%Y-%m')
LAST = (TODAY.replace(day=1) - datetime.timedelta(days=1)).strftime('%Y-%m')
TOOLS = ('committee', 'gas', 'meter', 'lent', 'event', 'medicine')


def shot(pg, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        pg.wait_for_timeout(400)
        pg.screenshot(path=f'{SHOTS}/{name}.png', full_page=True)


def flat(pg, tag, where):
    ok(f'{tag}: {where} fits the screen', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), pg.evaluate('[document.documentElement.scrollWidth, innerWidth]'))


def no_spend(pg, name):
    box = pg.locator(f'[name={name}]')
    if box.is_checked():
        box.uncheck(force=True)


def entries(pg):
    return pg.evaluate("""() => new Promise(done => { const q = indexedDB.open('nsbudget'); q.onsuccess = () => {
      const g = q.result.transaction('entries').objectStore('entries').getAll(); g.onsuccess = () => { q.result.close(); done(g.result.filter(x => x.state === 'live').length); }; }; })""")


def home(pg, sel):
    visit(pg, '/', '.shell')
    pg.wait_for_timeout(600)
    return pg.locator(sel).count()


def save_form(pg, url_part):
    pg.click('.save .main')
    pg.wait_for_url(f'**/#/{url_part}/**')


with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for w, h in ((390, 844), (1366, 860)):
        tag = 'phone' if w < 900 else 'computer'
        c = b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/New_York')
        pg = c.new_page()
        pg.add_init_script(F)
        watch(pg, errors)
        loaded = []
        pg.on('request', lambda r: loaded.append(r.url.rsplit('/', 1)[-1]))
        pg.goto(site.url('/app/'))
        pg.click('[data-quick]')
        pg.wait_for_selector('[data-buddy]')
        visit(pg, '/more', '[data-opt-invite]')
        pg.wait_for_timeout(800)
        ok(f'{tag}: with every tool off, the new screens are not loaded', not [u for u in loaded if u.startswith('Tools3-')])

        visit(pg, '/settings/tools', '[data-optional]')
        for t in TOOLS:
            ok(f'{tag}: {t} starts off', pg.locator(f'[data-tool={t}].on').count() == 0)
            pg.click(f'[data-tool={t}] .switch')
            pg.wait_for_selector(f'[data-tool={t}].on')
        visit(pg, '/more', '[data-my-tools]')
        ok(f'{tag}: More lists the six tools', pg.locator('[data-my-tools] li').count() == 6, pg.locator('[data-my-tools] li').count())
        before = entries(pg)

        # ---- Committee: started last month, my turn this month
        visit(pg, '/committee', '[data-new-committee]')
        ok(f'{tag}: opening a tool loads its screens then', any(u.startswith('Tools3-') for u in loaded))
        pg.click('[data-new-committee]')
        pg.wait_for_selector('[name=bcname]')
        pg.fill('[name=bcname]', 'Office BC')
        pg.fill('[name=bcmembers]', '5')
        pg.fill('[name=bcshare]', '1000')
        pg.fill('[name=bcstart]', LAST)
        pg.select_option('[name=bcmine]', MONTH)
        save_form(pg, 'committee')
        pg.wait_for_selector('[data-committee-month]')
        ok(f'{tag}: the committee lists one month a member', pg.locator('[data-committee-month]').count() == 5)
        flat(pg, tag, 'committee')
        shot(pg, f'{tag}-committee')
        pg.click(f'[data-share-done="{MONTH}"]')
        pg.wait_for_selector(f'[data-committee-month="{MONTH}"] [data-share-paid]')
        ok(f'{tag}: a share can be marked paid', pg.locator('[data-committee-paid="100000"]').count() == 1)
        pg.click(f'[data-pay-share="{LAST}"]')
        pg.wait_for_url('**/#/new**')
        pg.wait_for_timeout(600)
        ok(f'{tag}: paying a share opens a spending entry to check', pg.locator('[name=tab][value=spend]').is_checked() and pg.input_value('[name=amount]') == '1000.00', pg.input_value('[name=amount]'))
        ok(f'{tag}: Home shows it is my turn for the pot', home(pg, '[data-home-committee-turn]') == 1)
        pg.click('[data-home-committee-turn]')
        pg.wait_for_selector('[data-committee-turn]')
        pg.click('[data-committee-turn] button:text-is("Already added")')
        pg.wait_for_selector('[data-committee-turn]', state='detached')
        ok(f'{tag}: once the pot is received, Home stops showing it', home(pg, '[data-home-committee-turn], [data-home-committee]') == 0)

        # ---- Gas cylinder: two deliveries 40 days apart, the last 40 days ago
        visit(pg, '/gas/new', '[name=gasname]')
        pg.fill('[name=gasprice]', '850')
        save_form(pg, 'gas')
        pg.wait_for_selector('[data-gas-form]')
        for n in (-80, -40):
            pg.fill('[name=gasdate]', D(n))
            no_spend(pg, 'gasspend')
            pg.click('[data-gas-form] .main')
            pg.wait_for_selector(f'[data-gas-delivery="{D(n)}"]')
        ok(f'{tag}: it learns a cylinder lasts 40 days', pg.locator('[data-gas-days="40"]').count() == 1)
        flat(pg, tag, 'gas cylinder')
        ok(f'{tag}: Home says to book gas', home(pg, '[data-home-gas]') == 1)
        pg.click('[data-home-gas]')
        pg.wait_for_selector('[data-gas-booked]')
        pg.click('[data-gas-booked]')
        pg.wait_for_selector('[data-gas-booked]', state='detached')
        ok(f'{tag}: once booked, Home stops showing it', home(pg, '[data-home-gas]') == 0)

        # ---- Meter readings: use goes up a lot in the last month
        visit(pg, '/meter/new', '[name=metername]')
        save_form(pg, 'meter')
        pg.wait_for_selector('[data-meter-form]')
        for n, r in ((-90, '1000'), (-60, '1150'), (-30, '1300'), (0, '1600')):
            pg.fill('[name=meterdate]', D(n))
            pg.fill('[name=meterreading]', r)
            pg.click('[data-meter-form] .main')
            pg.wait_for_function('(n) => document.querySelectorAll(".meter .vlog-list li").length >= n', arg=[-90, -60, -30, 0].index(n) + 1)
        ok(f'{tag}: units used are worked out', pg.locator('[data-meter-use] tbody tr').count() == 3)
        ok(f'{tag}: a big jump in use is pointed out', pg.locator('[data-meter-high]').count() == 1)
        pg.fill('[name=meterreading]', '10')
        pg.fill('[name=meterdate]', D(1))
        pg.click('[data-meter-form] .main')
        pg.wait_for_selector('[data-meter-form] .problem, [role=alert]')
        ok(f'{tag}: a reading lower than the last one is refused', 'lower than the last reading' in pg.inner_text('main'))
        flat(pg, tag, 'meter readings')
        shot(pg, f'{tag}-meter')

        # ---- Lent things: a ladder that is late
        visit(pg, '/lent', '[data-new-lent]')
        pg.click('[data-new-lent]')
        pg.wait_for_selector('[name=lentthing]')
        pg.fill('[name=lentthing]', 'Ladder')
        pg.fill('[name=lentperson]', 'Ravi')
        pg.fill('[name=lenton]', D(-20))
        pg.fill('[name=lentby]', D(-5))
        pg.click('.save .main')
        pg.wait_for_selector('[data-lent=Ladder]')
        ok(f'{tag}: Home shows the late ladder', home(pg, '[data-home-lent]') == 1)
        visit(pg, '/lent', '[data-lent-back=Ladder]')
        pg.click('[data-lent-back=Ladder]')
        pg.wait_for_selector('[data-lent-back=Ladder]', state='detached')
        ok(f'{tag}: once it came back, Home stops showing it', home(pg, '[data-home-lent]') == 0)

        # ---- Function planner: caterer's rest due in 3 days
        visit(pg, '/event/new', '[name=eventname]')
        pg.fill('[name=eventname]', 'Wedding')
        pg.fill('[name=eventdate]', D(30))
        pg.fill('[name=eventplan]', '150000')
        pg.fill('[name=eventguests]', '200')
        save_form(pg, 'event')
        pg.wait_for_selector('[data-vendor-form]')
        pg.fill('[name=vendorname]', 'Caterer')
        pg.fill('[name=vendorcost]', '200000')
        pg.fill('[name=vendorpaid]', '50000')
        pg.fill('[name=vendordue]', D(3))
        no_spend(pg, 'vendorspend')
        pg.click('[data-vendor-form] .main')
        pg.wait_for_selector('[data-vendor=Caterer]')
        ok(f'{tag}: the planner shows what is still to pay', pg.locator('[data-event-left="15000000"]').count() == 1)
        ok(f'{tag}: going over the budget is pointed out', pg.locator('[data-event-over]').count() == 1)
        flat(pg, tag, 'function planner')
        shot(pg, f'{tag}-event')
        ok(f'{tag}: Home shows the caterer payment due', home(pg, '[data-home-event]') == 1)
        visit(pg, '/event', '[data-event=Wedding]')
        pg.click('[data-event=Wedding]')
        pg.wait_for_selector('[data-vendor-done=Caterer]')
        pg.click('[data-vendor-done=Caterer]')
        pg.wait_for_selector('[data-event-left="0"]')
        ok(f'{tag}: once paid, Home stops showing it', home(pg, '[data-home-event]') == 0)

        # ---- Medicine refills: 6 tablets at 2 a day = 3 days left
        visit(pg, '/medicine/new', '[name=medname]')
        pg.fill('[name=medname]', 'Metformin')
        pg.fill('[name=medfor]', 'Papa')
        pg.fill('[name=medleft]', '6')
        pg.fill('[name=medperday]', '2')
        save_form(pg, 'medicine')
        pg.wait_for_selector('[data-medicine-left="6"]')
        ok(f'{tag}: Home says to buy the medicine', home(pg, '[data-home-medicine]') == 1)
        pg.click('[data-home-medicine]')
        pg.wait_for_selector('[data-medicine-form]')
        pg.fill('[name=medcount]', '60')
        no_spend(pg, 'medspend')
        pg.click('[data-medicine-form] .main')
        pg.wait_for_selector('[data-medicine-left="66"]')
        flat(pg, tag, 'medicine refills')
        ok(f'{tag}: once bought, Home stops showing it', home(pg, '[data-home-medicine]') == 0)

        ok(f'{tag}: the tools added nothing to the budget by themselves', entries(pg) == before, [before, entries(pg)])
        shot(pg, f'{tag}-home')

        # ---- Turning a tool off only hides it
        visit(pg, '/settings/tools', '[data-optional]')
        pg.click('[data-tool=lent] .switch')
        pg.wait_for_selector('[data-tool=lent]:not(.on)')
        visit(pg, '/lent', '[data-tool-off=lent]')
        ok(f'{tag}: turned off, the ladder is kept', pg.locator('[data-lent=Ladder]').count() == 1)
        c.close()
    b.close()
ok('no page errors', not errors, errors)
finish()
