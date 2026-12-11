"""Easier forms (owner 11 Dec 2026): Spending, Income and Transfer each look different; Add account asks what you are adding, then
   only the name and the amount; the entry and budget forms keep less-used fields under More, which remembers being kept open.
   Made-up data only. Use: python -X utf8 easy_forms_test.py"""
from flow import *

errors, profiles = [], Profiles()
site = Site(APP)
VIS = "s => { const e = document.querySelector(s); return !!e && e.checkVisibility(); }"


def shown(pg, sel):
    return pg.evaluate(VIS, sel)


with sync_playwright() as p:
    c, pg = installed(p, profiles, 'easy', site.url('/app/'), 'chrome', errors, viewport={'width': 390, 'height': 844})
    set_up(pg, {'Cash': '5000'}, keys=False)
    keep_more_open(pg, False)

    # --- Spending, Income, Transfer look different
    looks = {}
    for tab, title in (('spend', 'New spending'), ('income', 'New income'), ('move', 'New transfer')):
        visit(pg, '/new?tab=' + tab, '[name=amount]')
        h1 = pg.inner_text('main h1').strip()
        colour = pg.evaluate("getComputedStyle(document.querySelector('[name=amount]').closest('.field')).borderTopColor")
        sign = pg.evaluate("getComputedStyle(document.querySelector('[name=amount]').closest('.money').querySelector('span'), '::before').content")
        looks[tab] = (h1, colour, sign)
        ok('%s: its own title with a badge' % title, h1 == title and pg.locator('main h1 .kind-badge').count() == 1, h1)
    ok('each kind has its own colour on the amount', len({v[1] for v in looks.values()}) == 3, looks)
    ok('each kind has its own sign before the amount (−, +, ⇄)', [looks[t][2] for t in ('spend', 'income', 'move')] == ['"−"', '"+"', '"⇄"'], looks)

    # --- the entry form shows only the essentials first
    visit(pg, '/new?tab=spend', '[name=amount]')
    ok('first screen: amount, category, account and date are shown', all(shown(pg, s) for s in ('[name=amount]', '[name=category0]', '[name=account]', '[name=date]')))
    ok('shop, note and the rest wait under More details', not shown(pg, '[name=payee]') and not shown(pg, '[name=note]') and not shown(pg, '[name=friends]') and shown(pg, '[data-details] summary'))
    pg.fill('[name=amount]', '120')
    pick(pg, 'category0', 'Groceries')
    save(pg, 'Entry saved')
    ok('an entry saves with only the essentials', True)
    visit(pg, '/new?tab=spend', '[name=amount]')
    details(pg)
    try:
        pg.wait_for_function(VIS, arg='[name=payee]', timeout=5000)
    except Exception:
        pass
    ok('More details opens with one tap', shown(pg, '[name=payee]') and shown(pg, '[name=note]'))
    visit(pg, '/new?tab=income', '[name=amount]')
    ok('kept open: the next entry shows More details open', shown(pg, '[name=payee]'))
    pg.click('[data-details] summary')
    visit(pg, '/new?tab=spend', '[name=amount]')
    ok('closed again: the next entry shows it closed', not shown(pg, '[name=payee]'))

    # --- Add account in two steps
    visit(pg, '/accounts', '[data-account]')
    pg.click('a:has-text("Add account")')
    pg.wait_for_selector('.add-chooser')
    ok('step 1 asks what you are adding, in four groups', pg.locator('.add-chooser [data-add-type]').count() == 12 and pg.locator('.add-chooser h2').count() == 4)
    pg.click('[data-add-type=bank]')
    pg.wait_for_selector('[name=opening]')
    ok('step 2: "Add a bank account", asking how much is in it today', pg.inner_text('main h1').strip() == 'Add a bank account' and 'How much is in it today?' in pg.inner_text('main'))
    ok('type, date, note and the other choices wait under More options', not shown(pg, '[name=type]') and not shown(pg, '[name=from]') and not shown(pg, '[name=note]') and not shown(pg, '[name=hidden]'))
    pg.click('.brand-pick:has-text("HDFC Bank")')
    ok('tapping a bank fills its name', pg.input_value('[name=name]') == 'HDFC Bank')
    pg.fill('[name=opening]', '25000')
    save(pg, 'Account added')
    visit(pg, '/accounts', '[data-account]')
    row = pg.locator('[data-account]', has_text='HDFC Bank').first
    ok('the new bank shows its balance', row.count() == 1 and '25,000' in row.inner_text(), row.inner_text() if row.count() else '')

    visit(pg, '/add-account?type=loan', '[name=opening]')
    ok('a loan asks how much you owe today', pg.inner_text('main h1').strip() == 'Add a loan' and 'How much do you owe today?' in pg.inner_text('main'))
    pg.fill('[name=name]', 'Home loan')
    pg.fill('[name=opening]', '50000')
    save(pg, 'Account added')
    visit(pg, '/accounts', '[data-account]')
    row = pg.locator('[data-account]', has_text='Home loan').first
    ok('the loan is shown as money owed', row.count() == 1 and '50,000' in row.inner_text(), row.inner_text() if row.count() else '')

    visit(pg, '/add-account?type=bank', '[name=opening]')
    pg.click('[data-more=account] summary')
    pg.fill('[name=from]', '2026-04-01')
    ok('choosing another date changes the question to that date', 'How much is in it on' in pg.inner_text('main') and 'today?' not in pg.inner_text('label[for]:has-text("How much")'))
    pg.click('a:has-text("Choose again")')
    pg.wait_for_selector('.add-chooser')
    ok('"Choose again" goes back to step 1', True)

    # --- changing an account shows everything at once
    visit(pg, '/accounts', '[data-account]')
    pg.locator('[data-account]', has_text='HDFC Bank').first.click()
    pg.wait_for_selector('a[href$="/edit"]')
    pg.click('a[href$="/edit"]')
    pg.wait_for_selector('[name=name]')
    ok('changing an account shows all its fields', shown(pg, '[name=type]') and shown(pg, '[name=note]'))

    # --- budget
    visit(pg, '/budget/new', '[name=account]')
    ok('Add budget: start month, carry-over and warning wait under More options', not shown(pg, '[name=fromMonth]') and not shown(pg, '[name=warn]'))
    pg.select_option('[name=account]', label='Groceries')
    pg.fill('[name=amount]', '6000')
    line = pg.inner_text('[data-budget-plain]')
    ok('a plain line says what will happen', 'starting fresh each month' in line and 'warning at 80%' in line, line)
    save(pg, 'Budget saved')
    ok('the budget saves with only the category and amount', True)

    # --- phone and computer, light and dark: nothing spills sideways
    spill = []
    for w, h in ((360, 780), (1366, 900)):
        pg.set_viewport_size({'width': w, 'height': h})
        for theme in ('light', 'dark'):
            pg.evaluate("t => document.documentElement.dataset.theme = t", theme)
            for r, ready in (('/new?tab=spend', '[name=amount]'), ('/add-account', '.add-chooser'), ('/add-account?type=bank', '[name=opening]'), ('/budget/new', '[name=account]')):
                visit(pg, r, ready)
                if pg.evaluate('document.documentElement.scrollWidth > innerWidth + 1'):
                    spill.append((w, theme, r))
    ok('no sideways scrolling at 360 and 1366 px, light and dark', not spill, spill)
    c.close()

ok('no errors in the page', not errors, errors[:3])
site.stop()
profiles.clean()
finish()
