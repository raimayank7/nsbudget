"""Version 1.8 (6 Dec 2026): make an entry recurring, skip and pause, EPF from the employer, spending rules, documents and renewals,
   gold by weight, the family view, and the friendlier Home. Made-up data only.  Use: python -X utf8 keep_test.py [folder for pictures]"""
import sys, datetime
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
errors = []
site = Site(APP)
t = datetime.date.today()
def back(months):
    d = t.replace(day=1)
    for _ in range(months): d = (d - datetime.timedelta(days=1)).replace(day=1)
    return d

def spend_with(pg, amount, note, who):
    visit(pg, '/new', '[name=tab]')
    pg.check('[name=tab][value=spend]')
    pg.fill('[name=amount]', amount)
    pick(pg, 'category0', 'Groceries')
    pick(pg, 'account', 'Cash')
    pg.fill('[name=note]', note)
    if not pg.is_visible('[name=who]'):
        pg.click('[data-details] summary')
    pg.fill('[name=who]', who)
    save(pg, 'Entry saved')

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.add_init_script(F)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    ok('Home greets by the time of day, with a drawing', pg.is_visible('[data-greeting] svg') and 'Good' in pg.inner_text('[data-greeting]'))
    ok('Home shows a tip of the day', pg.is_visible('[data-tip]'))
    if SHOTS: pg.screenshot(path=SHOTS + '/home.png')
    pg.click('[data-tip] button')
    ok('the tip closes for today', pg.locator('[data-tip]').count() == 0)

    # family view
    spend_with(pg, '450', 'Netflix plan', 'Asha')
    spend_with(pg, '300', 'Books', 'Ravi')
    visit(pg, '/new', '[name=tab]')
    if not pg.is_visible('[name=who]'):
        pg.click('[data-details] summary')
    pg.wait_for_selector('.who-chips button')
    ok('the entry form offers the family members as buttons', 'Asha' in pg.inner_text('.who-chips') and 'Ravi' in pg.inner_text('.who-chips'))
    pg.click('.who-chips button:has-text("Asha")')
    ok('a tap fills who', pg.input_value('[name=who]') == 'Asha')
    visit(pg, '/reports', 'main h1')
    pg.click('label:has(input[name=group][value=who])')
    pg.wait_for_selector('[data-share="Asha"]')
    ok('Reports shows spending by family member', pg.is_visible('[data-share="Ravi"]'))

    # make this recurring, skip, pause
    visit(pg, '/entries', '[data-entry]')
    pg.click('[data-entry]:has-text("Netflix plan")')
    pg.wait_for_selector('[data-make-recurring]')
    pg.click('[data-make-recurring]')
    pg.wait_for_selector('#au-amount')
    ok('Make this recurring fills the form from the entry', pg.input_value('#au-amount') == '450' and pg.input_value('#au-flow') == 'out', pg.input_value('#au-amount'))
    pg.fill('#au-name', 'Netflix')
    pg.click('.auto-form button:text-is("Save")')
    toast(pg, 'Saved')
    row = '[data-auto-name="Netflix"]'
    pg.wait_for_selector(row + ' [data-next]')
    first = pg.inner_text(row + ' [data-next]')
    pg.click(row + ' [data-skip]')
    pg.wait_for_selector(row + ':has-text("Skipping")')
    ok('Skip next moves the next date on by a month', pg.inner_text(row + ' [data-next]') != first, pg.inner_text(row))
    pg.click(row + ' [data-pause]')
    pg.click('[data-ask-pause] button.main')
    pg.wait_for_selector(row + ' [data-paused]')
    ok('Pause shows until when', 'Paused from' in pg.inner_text(row))
    pg.click(row + ' [data-resume]')
    pg.wait_for_selector(row + ' [data-paused]', state='detached')
    ok('Resume runs it again', True)

    # EPF from the employer
    account(pg, 'My EPF', 'savings', '')
    visit(pg, '/recurring', '[data-auto-add]')
    pg.click('[data-auto-add]')
    pg.select_option('#au-pick', label='EPF or NPS from your employer')
    pg.select_option('#au-account', label='My EPF')
    pg.fill('#au-amount', '1800')
    pg.fill('#au-start', back(2).isoformat())
    pg.click('.auto-form button:text-is("Save")')
    toast(pg, 'added by NSBudget')
    visit(pg, '/entries', '[data-entry]')
    n = pg.locator('[data-entry]:has-text("EPF or NPS")').count()
    ok("the employer's EPF share is added each month", n == 3, n)

    # spending rule
    visit(pg, '/planning', '[data-add-rule]')
    pg.click('[data-add-rule]')
    pg.fill('#kp-match', 'netflix')
    pg.fill('#kp-amount', '400')
    pg.click('[data-rule-form] button.main')
    toast(pg, 'Saved')
    pg.wait_for_selector('[data-rule-row="Netflix"]:has-text("over")')
    ok('the rule counts spending with the word', '450' in pg.inner_text('[data-rule-row="Netflix"]'))
    visit(pg, '/', '[data-net]')
    pg.wait_for_selector('[data-rule="Netflix"]')
    ok('Home warns about the rule', 'over the limit' in pg.inner_text('[data-rule="Netflix"]'))

    # documents
    visit(pg, '/planning', '[data-add-doc]')
    pg.click('[data-add-doc]')
    pg.fill('#kp-name', 'Car insurance')
    pg.fill('#kp-end', (t + datetime.timedelta(days=10)).isoformat())
    pg.click('[data-doc-form] button.main')
    toast(pg, 'Saved')
    pg.wait_for_selector('[data-doc="Car insurance"]')
    visit(pg, '/', '[data-net]')
    pg.wait_for_selector('[data-reminder]:has-text("Car insurance")')
    ok('Home reminds before the renewal date', 'renew by' in pg.inner_text('[data-reminder]:has-text("Car insurance")'))
    visit(pg, '/planning', '[data-doc="Car insurance"]')
    pg.click('[data-doc="Car insurance"] button:has-text("Edit")')
    pg.fill('#kp-name', 'Car insurance (ICICI)')
    pg.click('[data-doc-form] button.main')
    pg.wait_for_selector('[data-doc="Car insurance (ICICI)"]')
    ok('a document can be changed', True)
    pg.click('[data-doc="Car insurance (ICICI)"] button:has-text("Delete")')
    pg.wait_for_selector('[data-doc="Car insurance (ICICI)"]', state='detached')
    ok('and deleted', True)

    # gold
    pg.click('[data-add-gold]')
    pg.fill('#kp-name', 'Bangles')
    pg.fill('#kp-grams', '10')
    pg.click('[data-gold-form] button.main')
    pg.wait_for_selector('[data-gold="Bangles"]')
    pg.fill('#kp-rate', '7000')
    pg.click('[data-revalue]')
    toast(pg, 'Gold valued')
    pg.wait_for_selector('[data-gold="Bangles"]:has-text("64,166.67")')
    ok('22K gold is valued at 22/24 of the 24K rate', True)
    if SHOTS: pg.screenshot(path=SHOTS + '/planning.png', full_page=True)
    visit(pg, '/accounts', 'main h1')
    ok('a Gold account was made for it', pg.locator('text=Gold').count() >= 1)
    ok('no sideways scroll', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
