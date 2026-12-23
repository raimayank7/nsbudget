"""More optional tools (23 Dec 2026): Shagun register, Warranty register, House help, Rent register, Vehicle log, Pocket money.
   Also: the tools' screens load only when opened, Home shows a line only when something needs doing, and nothing changes the
   budget by itself. Made-up data only. Use: python -X utf8 tools2_test.py [picture folder]"""
import datetime, os, sys
from flow import *

SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);window.__gullus=[]"
errors = []
site = Site(APP)
TODAY = datetime.datetime.now(__import__('zoneinfo').ZoneInfo('America/New_York')).date()   # the browser below runs in New York time
FIRST = TODAY.replace(day=1).isoformat()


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
        ok(f'{tag}: with every tool off, their screens are not loaded', not [u for u in loaded if u.startswith(('Tools-', 'Tools2-', 'NotesPages-'))], [u for u in loaded if 'Tools' in u or 'Notes' in u])
        ok(f'{tag}: More only invites, quietly', pg.locator('[data-my-tools]').count() == 0)

        visit(pg, '/settings/tools', '[data-optional]')
        for t in ('shagun', 'warranty', 'staff', 'rent', 'vehicle', 'pocket'):
            ok(f'{tag}: {t} starts off', pg.locator(f'[data-tool={t}].on').count() == 0)
            pg.click(f'[data-tool={t}] .switch')
            pg.wait_for_selector(f'[data-tool={t}].on')
        visit(pg, '/more', '[data-my-tools]')
        ok(f'{tag}: More lists the six tools', pg.locator('[data-my-tools] li').count() == 6, pg.locator('[data-my-tools] li').count())

        # ---- Shagun register
        visit(pg, '/shagun', '[data-shagun-form]')
        ok(f'{tag}: opening a tool loads its screens then', any(u.startswith('Tools2-') for u in loaded))
        pg.fill('[name=shagunperson]', 'Mehta ji')
        pg.fill('[name=shagunamount]', '1100')
        pg.click('.quick-names button:text-is("Wedding")')
        pg.click('[data-shagun-form] .main')
        pg.wait_for_url('**/#/new**')
        ok(f'{tag}: giving shagun opens a spending entry to check, nothing saved by itself', 'shagun' in pg.evaluate('decodeURIComponent(location.hash)'))
        visit(pg, '/shagun', '[data-shagun-form]')
        pg.check('[name=shagunside] >> nth=1')
        pg.fill('[name=shagunperson]', 'Mehta ji')
        pg.fill('[name=shagunamount]', '2100')
        pg.fill('[name=shagungift]', 'Sweets box')
        pg.click('[data-shagun-form] .main')
        pg.wait_for_timeout(600)
        ok(f'{tag}: one person, with given and received', pg.locator('[data-shagun-person="Mehta ji"]').count() == 1 and '2,100' in pg.inner_text('[data-shagun-person="Mehta ji"] summary'))
        flat(pg, tag, 'Shagun register')
        shot(pg, f'{tag}-shagun')

        # ---- Warranty register, linked to the purchase entry (the entry form itself is unchanged)
        entry(pg, 'spend', '25000', 'Fridge from the shop', category0='Groceries')
        visit(pg, '/warranty', '[data-new-warranty]')
        pg.click('[data-new-warranty]')
        pg.wait_for_selector('[name=warname]')
        ok(f'{tag}: the + button is hidden on the warranty form', pg.evaluate("getComputedStyle(document.querySelector('.bottom .plus')).display") == 'none')
        pg.fill('[name=warname]', 'Fridge')
        pg.fill('[name=warbought]', TODAY.isoformat())
        pg.fill('[name=waruntil]', (TODAY + datetime.timedelta(days=20)).isoformat())
        pg.fill('[name=warserial]', 'FR-12345')
        pg.wait_for_selector('[name=warentry] option:has-text("25,000")', state='attached')
        pg.select_option('[name=warentry]', index=1)
        ok(f'{tag}: the purchase entry can be linked and opened', pg.locator('[data-war-entry]').count() == 1)
        pg.click('.save .main')
        pg.wait_for_selector('[data-warranty=Fridge]')
        pg.click('[data-warranty=Fridge]')
        pg.wait_for_selector('[data-war-entry]')
        pg.click('[data-war-entry]')
        pg.wait_for_url('**/#/entry/**')
        pg.wait_for_selector('[name=amount]')
        ok(f'{tag}: the warranty opens its purchase entry', '25' in pg.input_value('[name=amount]'))
        visit(pg, '/warranty', '[data-warranty=Fridge]')
        ok(f'{tag}: the warranty shows the days left', pg.locator('[data-warranty-days="20"]').count() == 1)
        flat(pg, tag, 'Warranty register')

        # ---- House help
        visit(pg, '/staff', '[data-new-staff]')
        pg.click('[data-new-staff]')
        pg.wait_for_selector('[name=staffname]')
        pg.fill('[name=staffname]', 'Sunita')
        pg.click('.quick-names button:text-is("Maid")')
        pg.fill('[name=staffpay]', '6000')
        pg.fill('[name=staffpayday]', '1')
        pg.fill('[name=staffoffs]', '0')
        pg.fill('[name=staffstart]', FIRST)
        pg.click('.save .main')
        pg.wait_for_selector('[data-staff-owed]')
        pg.click(f'[data-leave="{FIRST}"]')
        pg.wait_for_selector(f'[data-leave="{FIRST}"][aria-pressed=true]')
        pg.fill('[name=staffadv]', '500')
        no_spend(pg, 'staffadvspend')
        pg.click('.tool-add button:has-text("Save the advance")')
        pg.wait_for_timeout(600)
        days = (TODAY.replace(day=28) + datetime.timedelta(days=4)).replace(day=1) - datetime.timedelta(days=1)
        want = 600000 - round(600000 / days.day / 100) * 100 - 50000
        ok(f'{tag}: the salary takes off the leave and the advance', pg.get_attribute('[data-staff-owed]', 'data-staff-owed') == str(want), [pg.get_attribute('[data-staff-owed]', 'data-staff-owed'), want])
        flat(pg, tag, 'House help')
        shot(pg, f'{tag}-staff')

        # ---- Rent register
        visit(pg, '/rent', '[data-new-tenant]')
        pg.click('[data-new-tenant]')
        pg.wait_for_selector('[name=tenname]')
        pg.fill('[name=tenname]', 'Mr Rao')
        pg.fill('[name=tenrent]', '15000')
        pg.fill('[name=tendueday]', '1')
        pg.fill('[name=tendeposit]', '30000')
        pg.fill('[name=tenstart]', FIRST)
        pg.click('.save .main')
        pg.wait_for_selector('[data-rent-owed="1500000"]')
        ok(f'{tag}: this month\'s rent is due', True)
        flat(pg, tag, 'Rent register')
        shot(pg, f'{tag}-rent')

        # ---- Vehicle log
        visit(pg, '/vehicle', '[data-new-vehicle]')
        pg.click('[data-new-vehicle]')
        pg.wait_for_selector('[name=vehname]')
        pg.fill('[name=vehname]', 'Activa')
        pg.click('.save .main')
        pg.wait_for_selector('[data-vehicle-form]')
        for km in ('10000', '10250'):
            pg.fill('[name=vlogkm]', km)
            pg.fill('[name=vloglitres]', '5')
            pg.fill('[name=vlogamount]', '520')
            no_spend(pg, 'vlogspend')
            pg.click('[data-vehicle-form] .main')
            pg.wait_for_selector(f'text={int(km):,} km'.replace(',', ','))
        ok(f'{tag}: mileage from two full fills', pg.get_attribute('[data-mileage]', 'data-mileage') == '50', pg.get_attribute('[data-mileage]', 'data-mileage'))
        flat(pg, tag, 'Vehicle log')
        shot(pg, f'{tag}-vehicle')

        # ---- Pocket money
        visit(pg, '/pocket', '[data-new-pocket]')
        pg.click('[data-new-pocket]')
        pg.wait_for_selector('[name=pocketname]')
        pg.fill('[name=pocketname]', 'Riya')
        pg.fill('[name=pocketallow]', '50')
        pg.fill('[name=pocketstart]', TODAY.isoformat())
        pg.click('.save .main')
        pg.wait_for_selector('[data-pocket-give]')
        pg.click('[data-pocket-give]')
        pg.wait_for_selector('[data-pocket-balance="5000"]')
        pg.fill('[name=pocketamount]', '20')
        pg.fill('[name=pocketnote]', 'Ice cream')
        pg.click('[data-pocket-form] .main')
        pg.wait_for_selector('[data-pocket-balance="3000"]')
        ok(f'{tag}: pocket money given and spent', True)
        flat(pg, tag, 'Pocket money')
        shot(pg, f'{tag}-pocket')

        # ---- Home: one My tools card, lines only for what needs doing; the budget itself is unchanged
        visit(pg, '/', '[data-tools-card]')
        ok(f'{tag}: Home shows the salary, the rent and the warranty', all(pg.locator(s).count() == 1 for s in ('[data-home-staff]', '[data-home-rent]', '[data-home-warranty]')))
        ok(f'{tag}: pocket money given today is not shown again', pg.locator('[data-home-pocket]').count() == 0)
        ok(f'{tag}: a vehicle with no service due is not shown', pg.locator('[data-home-vehicle]').count() == 0)
        ok(f'{tag}: there is one My tools card', pg.locator('[data-tools-card]').count() == 1)
        flat(pg, tag, 'Home')
        shot(pg, f'{tag}-home')

        # ---- Rent received opens an income entry already filled in
        visit(pg, '/rent', '[data-tenant]')
        pg.click('[data-tenant="Mr Rao"]')
        pg.wait_for_selector('[data-rent-got]')
        pg.click('[data-rent-got]')
        pg.wait_for_url('**/#/new**')
        pg.wait_for_timeout(800)
        ok(f'{tag}: rent received opens an income entry to check', pg.locator('[name=tab][value=income]').is_checked())

        # ---- Turning a tool off only hides it
        visit(pg, '/settings/tools', '[data-optional]')
        pg.click('[data-tool=pocket] .switch')
        pg.wait_for_selector('[data-tool=pocket]:not(.on)')
        visit(pg, '/pocket', '[data-tool-off=pocket]')
        ok(f'{tag}: turned off, Riya is kept', pg.locator('[data-pocket=Riya]').count() == 1)
        c.close()
    b.close()
ok('no page errors', not errors, errors)
finish()
