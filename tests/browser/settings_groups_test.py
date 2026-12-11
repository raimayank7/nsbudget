"""Settings as an app shows them (11 Dec 2026): a list of groups, each on its own screen; on a wide computer screen the
   list stays beside the group. Every section belongs to exactly one group. Made-up data only.
   Use: python -X utf8 settings_groups_test.py"""
import sys
from flow import *

errors, profiles = [], Profiles()
site = Site(APP)
SHOWN = "[...document.querySelectorAll('.set-body section')].filter(s => s.offsetParent).map(s => s.getAttribute('aria-labelledby'))"
with sync_playwright() as p:
    # --- phone
    ctx, pg = installed(p, profiles, 'sg-phone', site.url('/app/'), 'chrome', errors, viewport={'width': 390, 'height': 844})
    set_up(pg, {'Cash': '9000'}, keys=False)
    visit(pg, '/more')
    pg.click('main a[href="#/settings"]')
    pg.wait_for_selector('.set-list')
    groups = pg.eval_on_selector_all('.set-list a', 'l => l.map(a => a.dataset.setPart)')
    ok('Settings on a phone is a short list of groups', len(groups) >= 9 and pg.locator('.set-body').count() == 0, groups)
    seen = {}
    for g in groups:
        visit(pg, '/settings', '.set-list')
        pg.click('.set-list a[data-set-part="%s"]' % g)
        js(pg, "g => location.hash === '#/settings/' + g", g)
        pg.wait_for_timeout(250)
        seen[g] = pg.evaluate(SHOWN)
    ok('every group opens its own screen with only its own settings', all(seen.values()), seen)
    flat = [x for v in seen.values() for x in v]
    total = pg.evaluate("() => { location.hash = '#/settings/all'; return true }") and (pg.wait_for_selector('main h1'), pg.wait_for_timeout(500), pg.evaluate("[...document.querySelectorAll('main section[aria-labelledby]')].filter(s => s.offsetParent).map(s => s.getAttribute('aria-labelledby'))"))[2]
    ok('every setting is in exactly one group', sorted(flat) == sorted(total) and len(set(flat)) == len(flat), (sorted(flat), sorted(total)))
    visit(pg, '/settings', '.set-list')
    pg.click('.set-list a[data-set-part="look"]')
    js(pg, "location.hash === '#/settings/look'")
    pg.wait_for_selector('.set-body')
    ok('a group screen is named after its group, with Settings above it', pg.inner_text('main h1') == 'Look' and pg.is_visible('.settings>.crumb a[href="#/settings"]'))
    pg.go_back()
    pg.wait_for_selector('.set-list')
    ok('Back returns to the list of groups', pg.evaluate('location.hash') == '#/settings')
    visit(pg, '/settings/helper', '[name=helper]')
    ok("the helper's own switches are with the helper", pg.is_visible('[name=feel-gullu]') and pg.is_visible('[name=feel-gvoice]') and not pg.is_visible('[name=feel-motion]'))
    visit(pg, '/settings/movement', '[name=feel-motion]')
    ok('Movement and touch keeps animations and vibration, not the helper', pg.is_visible('[name=feel-vibration]') and not pg.is_visible('[name=feel-gullu]'))
    ok('no round + over Settings', not pg.locator('nav.bottom a.plus').is_visible())
    ctx.close()
    # --- wide computer screen
    ctx, pg = installed(p, profiles, 'sg-pc', site.url('/app/'), 'chrome', errors, viewport={'width': 1366, 'height': 860})
    set_up(pg, {'Cash': '9000'}, keys=False)
    visit(pg, '/settings', '.set-list')
    ok('a computer shows the list and the first group side by side', pg.is_visible('.set-two .set-side .set-list') and pg.evaluate(SHOWN) == ['s1', 's10', 's8'], pg.evaluate(SHOWN))
    pg.click('.set-list a[data-set-part="look"]')
    js(pg, "location.hash === '#/settings/look'")
    pg.wait_for_timeout(300)
    ok('choosing a group changes only the right side', pg.evaluate(SHOWN) == ['s6'] and pg.is_visible('.set-list a[aria-current=page][data-set-part="look"]'))
    ok('one main heading on the page', pg.locator('main h1').count() == 1)
    ctx.close()
site.stop()
profiles.clean()
ok('no script errors', not errors, errors[:3])
finish()
