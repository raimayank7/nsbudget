"""Settings: first day of the month and week, start page, Home, accounts, .00 and swiping. All data is made up.
   Use: python -X utf8 settings_test.py chrome   (or msedge)"""
import datetime
import sys

from flow import *

CH = sys.argv[1]
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);"
T = datetime.date.today()
errors = []


def day(d):
    return '%d %s' % (d.day, d.strftime('%b'))


def spend(pg, n, d, cat='Groceries'):
    visit(pg, '/new', '[name=tab]')
    pg.fill('[name=amount]', str(n))
    pick(pg, 'category0', cat)
    if not chosen(pg, 'account').startswith('Bank'):
        pick(pg, 'account', 'Bank account')
    pg.fill('[name=date]', d.isoformat())
    save(pg, 'Entry saved')


def parts(pg):
    """The order of the parts of Home."""
    return pg.evaluate("[...document.querySelectorAll('.home-grid section')].map(s => s.getAttribute('aria-labelledby'))")


with sync_playwright() as p:
    site = Site(APP)
    b = p.chromium.launch(channel=CH)
    c = b.new_context(viewport={'width': 390, 'height': 844})
    pg = c.new_page()
    watch(pg, errors)
    pg.add_init_script(FAKE_APP)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')

    # --- The first day of the month. Today is the second day of the new month.
    start = 1 + (T - datetime.timedelta(days=2)).day % 28 if T.day <= 2 else min(T.day - 1, 28)
    first = T
    while first.day != start:
        first -= datetime.timedelta(days=1)
    nxt = first + datetime.timedelta(days=32)
    while nxt.day != start:
        nxt -= datetime.timedelta(days=1)
    last = nxt - datetime.timedelta(days=1)
    spend(pg, 1000, first)
    spend(pg, 20, first - datetime.timedelta(days=1))
    before = home(pg)
    visit(pg, '/settings/all', '[name=monthstart]')
    pg.select_option('[name=monthstart]', str(start))
    preview = pg.inner_text('[data-month-preview]')
    ok('the new dates are shown before saving', day(first) in preview and day(last) in preview, preview)
    pg.click('[data-save-start]')
    toast(pg, 'First day of the month saved')
    js(pg, "document.querySelector('[data-save-start]').disabled")
    after = home(pg)
    dates = pg.inner_text('#h-month [data-dates]')
    ok('Home uses the new month, and nothing else changes', after[3] == 100000 and after[0] == before[0] and dates == '%s to %s' % (day(first), day(last)), [before, after, dates])
    visit(pg, '/reports', '[data-share]')
    ok('Reports uses the same month and dates', number(pg, 'n') == 100000 and pg.inner_text('.month [data-dates]') == dates, pg.inner_text('.month h2'))
    visit(pg, '/entries', '[data-entry]')
    pg.click('[name=ftime] >> nth=1')
    js(pg, "document.querySelectorAll('[data-entry]').length === 1")
    note = pg.inner_text('.period-note')
    ok('"This month" in Entries uses the same dates', first.isoformat()[:4] in note and day(first) in note and day(last) in note, note)
    visit(pg, '/budget/new', '[name=fromMonth]')
    ok('a new budget starts in the new month', int(pg.input_value('[name=fromMonth]')) == (first if first.day <= 15 else last).month, pg.input_value('[name=fromMonth]'))
    visit(pg, '/calendar', '.calendar')
    ok('the calendar still shows whole calendar months', pg.inner_text('.month h2') == T.strftime('%B %Y') and not pg.query_selector('.month [data-dates]'), pg.inner_text('.month h2'))
    visit(pg, '/history', '[data-batch]')
    ok('History shows the change', 'First day of the month: 1 → %d' % start in pg.inner_text('.history'))
    pg.locator('[data-batch]').first.locator('button:has-text("Undo")').click()
    toast(pg, 'Change undone')
    back_ = home(pg)
    ok('undoing it brings the old month back', back_ == before and not pg.query_selector('#h-month [data-dates]'), back_)
    visit(pg, '/settings/all', '[name=monthstart]')
    ok('Settings shows the old day again', pg.input_value('[name=monthstart]') == '1')
    pg.click('button:has-text("Check now")')
    js(pg, "document.querySelector('[data-totals]')?.textContent.includes('All totals are right')")
    ok('all the saved totals are right', True)

    # --- The first day of the week
    names = []
    for value in ('0', '6', '1'):
        visit(pg, '/settings/all', '[name=weekstart]')
        pg.select_option('[name=weekstart]', value)
        js(pg, "v => document.querySelector('[name=weekstart]').value === v && !document.querySelector('[name=weekstart]').disabled", value)
        toast(pg, 'First day of the week saved')
        visit(pg, '/calendar', '.calendar')
        cell = pg.evaluate("d => { const td = document.querySelector(`[data-day='${d}']`).closest('td'); return [document.querySelectorAll('.calendar th abbr')[td.cellIndex].title, document.querySelector('.calendar th abbr').title]; }", T.isoformat())
        visit(pg, '/reports?by=week', '.month h2')
        from_ = T - datetime.timedelta(days=(T.weekday() + 1 - int(value)) % 7)
        title = pg.inner_text('.month h2')
        names.append((cell[0] == T.strftime('%A'), cell[1], day(from_) in title))
    ok('weeks start on the chosen day in the calendar and reports', names == [(True, 'Sunday', True), (True, 'Saturday', True), (True, 'Monday', True)], names)

    # --- Which account a new entry starts with
    def starts():
        visit(pg, '/new', '[name=amount]')
        got = pg.evaluate("document.querySelector('[name=account]').value ? document.querySelector('[name=account] span:not(.badge)').textContent : ''")
        pg.click('button:has-text("Cancel")')
        return got
    got = [starts()]
    for label in ('None, so I choose each time', 'Always Cash', 'The last one I used'):
        visit(pg, '/settings/all', '[name=startaccount]')
        pg.select_option('[name=startaccount]', label=label)
        got.append(starts())
    ok('a new entry starts with the chosen account', got == ['Bank account', '', 'Cash', 'Bank account'], got)

    # --- What is left in a budget
    visit(pg, '/budget/new', '[name=fromMonth]')
    pick(pg, 'account', 'Groceries') if pg.query_selector('[name=account]') else None
    pg.fill('[name=amount]', '5000')
    save(pg, 'saved')
    visit(pg, '/new?tab=spend', '[name=amount]')
    none = pg.query_selector('[data-budget-left]') is None
    pick(pg, 'category0', 'Groceries')
    pg.wait_for_selector('[data-budget-left]')
    left = number(pg, 'budget-left')
    this = home(pg)[3]
    visit(pg, '/new?tab=spend', '[data-budget-left]')
    pg.fill('[name=date]', (T.replace(day=1) - datetime.timedelta(days=200)).isoformat())
    js(pg, "!document.querySelector('[data-budget-left]')")
    ok("the form shows what is left in the category's budget, for the month of its date", none and left == 500000 - this, [left, this])
    pg.click('button:has-text("Cancel")')

    # --- .00
    visit(pg, '/', '[data-net]')
    full = pg.inner_text('[data-net]')
    visit(pg, '/settings/all', '[name=feel-zeros]')
    pg.click('[name=feel-zeros]')
    spend(pg, '12.50', T)
    visit(pg, '/entries', '[data-entry]')
    pg.wait_for_timeout(200)
    text = pg.inner_text('.page')
    ok('.00 can be hidden, but paise always show', '.00' in full and '.00' not in text and '12.50' in text, full)
    visit(pg, '/settings/all', '[name=feel-zeros]')
    pg.click('[name=feel-zeros]')

    # --- Home
    visit(pg, '/', '.home .rows a')
    old = parts(pg)
    visit(pg, '/home', '[data-part]')
    for _ in range(5):
        pg.click('[data-part=latest] button:has-text("up")')
    top = pg.is_disabled('[data-part=latest] button:has-text("up")')
    pg.click('[name=part-spent]')
    visit(pg, '/', '.home .rows a')
    new = parts(pg)
    pg.reload()
    pg.wait_for_selector('.home .rows a')
    kept = parts(pg)
    ok('Home parts can be moved and hidden, and the choice is kept', top and old[0] == 'h-spent' and new[0] == 'h-last' and 'h-spent' not in new and kept == new, [old, new])
    pg.set_viewport_size({'width': 1400, 'height': 900})
    pg.wait_for_timeout(400)
    two = pg.evaluate("[...document.querySelectorAll('.home-grid > div')].map(d => d.querySelectorAll('section').length)")
    pg.set_viewport_size({'width': 390, 'height': 844})
    pg.evaluate("localStorage.setItem('nsbudget-home', 'goals,-wrong,goals,<b>,latest')")
    pg.reload()
    pg.wait_for_selector('.home .rows a')
    odd = parts(pg)
    visit(pg, '/home', '[data-part]')
    pg.click('button:text-is("Put it back")')
    visit(pg, '/', '.home .rows a')
    ok('a computer keeps two columns, a damaged choice is safe, and Home can be put back', len(two) == 2 and two[1] == 2 and odd[0] == 'h-last' and 'h-spent' in odd and parts(pg) == old, [two, odd])

    # --- The page the app opens on
    visit(pg, '/settings/all', '[name=startpage]')
    pg.select_option('[name=startpage]', '/entries')
    pg.evaluate("history.replaceState(null, '', location.pathname)")
    pg.goto(site.url('/app/'))
    js(pg, "location.hash === '#/entries' && document.querySelector('.page')?.dataset.route === '/entries'")
    pg.click('.bottom a[href="#/"]')
    pg.wait_for_selector('[data-net]')
    stays = pg.evaluate('location.hash')
    pg.goto('about:blank')
    pg.goto(site.url('/app/#/budgets'))
    js(pg, "document.querySelector('.page')?.dataset.route === '/budgets'")
    ok('the app opens on the chosen page, but Home and links still work', stays == '#/', stays)
    visit(pg, '/settings/all', '[name=startpage]')
    pg.select_option('[name=startpage]', '')

    # --- An account left out of the totals
    account(pg, 'Club money', 'cash', '700')
    a = home(pg)
    visit(pg, '/accounts', '[data-name="Club money"]')
    total = pg.locator('section.list', has=pg.locator('[data-name="Club money"]')).locator('h2 .amount').inner_text()
    pg.click('[data-name="Club money"]')
    pg.click('a:has-text("Change")')
    pg.wait_for_selector('[name=counted]')
    pg.click('[name=counted]')
    save(pg, 'saved')
    pg.wait_for_selector('[data-apart]')
    z = home(pg)
    visit(pg, '/accounts', '[data-not-counted]')
    total2 = pg.locator('section.list', has=pg.locator('[data-name="Club money"]')).locator('h2 .amount').inner_text()
    ok('an account can be left out of the totals, and is marked', a[0] - z[0] == 70000 and a[1] - z[1] == 70000 and a[2:] == z[2:] and total != total2, [a, z, total, total2])
    pg.click('[data-name="Club money"]')
    pg.click('a:has-text("Change")')
    pg.wait_for_selector('[name=counted]')
    off = pg.is_checked('[name=counted]')
    pg.fill('[name=name]', 'Club fund')
    save(pg, 'saved')
    ok('changing its name keeps that choice', not off and home(pg) == z)
    c.close()

    # --- Turning swiping off
    c = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    pg = c.new_page()
    watch(pg, errors)
    pg.add_init_script(FAKE_APP)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    visit(pg, '/settings/all', '[name=feel-swipe]')
    pg.click('[name=feel-swipe]')
    visit(pg, '/calendar', '.calendar tbody')
    pg.wait_for_timeout(500)
    was = pg.inner_text('.month h2')
    cd = c.new_cdp_session(pg)
    box = pg.locator('.calendar tbody').bounding_box()
    cd.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 300, 'y': box['y'] + 60}]})
    for i in range(1, 9):
        cd.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': 300 - i * 22, 'y': box['y'] + 60}]})
    cd.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    pg.wait_for_timeout(500)
    same = pg.inner_text('.month h2') == was
    pg.click('.month button >> nth=1')
    js(pg, "t => document.querySelector('.month h2').textContent !== t", was)
    ok('month swiping can be turned off, and the arrows still work', same)
    c.close()

    ok('no errors were reported', not errors, errors[:5])
    b.close()
    site.stop()
finish()
