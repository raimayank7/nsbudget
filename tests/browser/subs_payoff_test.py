"""Subscription finder (B3), debt payoff planner (B4) and safe to spend today (E1), 7 Dec 2026.
   - a made-up bank statement with a monthly Netflix charge (price rise in the last month), a monthly Jio recharge and everyday
     Swiggy orders is imported; Recurring entries then lists Netflix and Jio (not Swiggy), with the rise and the yearly cost
   - Track it fills the recurring form from the last charge; Not a subscription hides one
   - Loans and lending: a credit card and a personal loan, rates and minimums typed, the plan says which is cleared first and when
   Made-up data only. Use: python -X utf8 subs_payoff_test.py"""
import os, tempfile, datetime
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
errors = []
site = Site(APP)
d = tempfile.mkdtemp()
path = os.path.join(d, 'statement.csv')
now = datetime.date.today()


def back(months, day):
    y, m = now.year, now.month - months
    while m < 1:
        m += 12; y -= 1
    return datetime.date(y, m, min(day, 28))


rows = ['Date,Narration,Chq./Ref.No.,Withdrawal Amt.,Deposit Amt.']
for i, mo in enumerate([5, 4, 3, 2, 1]):
    rows.append('%s,UPI-NETFLIX-netflix@icici-Monthly,%d,%s,' % (back(mo - 1, min(now.day, 28)).strftime('%d/%m/%Y'), 500000 + i, '249.00' if mo == 1 else '199.00'))
for i, mo in enumerate([3, 2, 1]):
    rows.append('%s,UPI-JIO PREPAID-jio@paytm-Recharge,%d,349.00,' % (back(mo - 1, min(now.day, 28)).strftime('%d/%m/%Y'), 600000 + i))
for i, (mo, dd, amt) in enumerate([(2, 3, 180), (2, 9, 420), (1, 4, 260), (1, 17, 610), (1, 20, 150)]):
    rows.append('%s,UPI-SWIGGY-swiggy@icici-Food order,%d,%d.00,' % (back(mo, dd).strftime('%d/%m/%Y'), 700000 + i, amt))
rows.sort(key=lambda r: r[6:10] + r[3:5] + r[0:2] if r[0].isdigit() else '')
open(path, 'w', encoding='utf-8').write('\n'.join(rows) + '\n')

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.add_init_script(F)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    account(pg, 'HDFC savings', 'bank', '50000')
    visit(pg, '/import', 'main h1')
    pg.select_option('#imp-acct', label='HDFC savings')
    pg.set_input_files('#imp-file', path)
    pg.wait_for_selector('.imp-list li')
    # every line gets a real category, so all are spending
    n = pg.locator('.imp-list li').count()
    for i in range(n):
        sel = pg.locator(f'.imp-list li[data-line="{i}"] select')
        if sel.evaluate('x => x.selectedOptions[0].textContent') == 'To sort later':
            sel.select_option(index=1)
    pg.click('button:has-text("Add")')
    toast(pg, 'entries added')

    visit(pg, '/recurring', 'main h1')
    pg.wait_for_selector('[data-subs]', timeout=10000)
    names = pg.eval_on_selector_all('[data-sub] strong', 'x => x.map(e => e.textContent)')
    ok('Recurring entries lists the repeat charges: Netflix and Jio, not everyday Swiggy orders', sorted(names) == ['Jio Prepaid', 'Netflix'] or (len(names) == 2 and not any('wiggy' in x for x in names)), names)
    net = pg.locator('[data-sub]').filter(has_text='Netflix')
    ok('Netflix: every month, the price rise and the yearly cost are shown', 'every month' in net.inner_text() and 'Went up from' in net.inner_text() and 'a year' in net.inner_text(), net.inner_text())
    net.locator('[data-sub-track]').click()
    pg.wait_for_selector('#au-h')
    ok('Track it fills the recurring form from the last charge', pg.input_value('#au-name').lower().startswith('netflix') and pg.input_value('#au-amount') == '249', (pg.input_value('#au-name'), pg.input_value('#au-amount')))
    pg.click('.auto-form button:has-text("Cancel")')
    pg.locator('[data-sub]').filter(has_text='Jio').locator('[data-sub-hide]').click()
    ok('Not a subscription hides it', pg.locator('[data-sub]').filter(has_text='Jio').count() == 0)
    ok('no sideways scroll on Recurring entries', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))

    account(pg, 'Credit card', 'card', '40000')
    account(pg, 'Phone loan', 'loan', '12000')
    visit(pg, '/debts', 'main h1')
    pg.wait_for_selector('[data-payoff]')
    ok('Loans and lending has the payoff planner with both debts', pg.locator('[data-payoff-row]').count() == 2)
    pg.fill('[data-payoff-row="Credit card"] input[name^=porate]', '42')
    pg.fill('[data-payoff-row="Credit card"] input[name^=pomin]', '2000')
    pg.fill('[data-payoff-row="Phone loan"] input[name^=porate]', '16')
    pg.fill('[data-payoff-row="Phone loan"] input[name^=pomin]', '1000')
    pg.fill('#po-all', '8000')
    pg.wait_for_selector('[data-payoff-result]')
    order = pg.eval_on_selector_all('.po-order li', 'x => x.map(e => e.textContent)')
    ok('highest interest first clears the card first, and says when you are free of debt', order[0].startswith('Credit card') and 'Free of debt by' in pg.inner_text('[data-payoff-result]'), order)
    pg.check('[name=poway][value=smallest]')
    order = pg.eval_on_selector_all('.po-order li', 'x => x.map(e => e.textContent)')
    ok('smallest first clears the phone loan first', order[0].startswith('Phone loan'), order)
    ok('it shows how much highest interest first saves', 'saves' in pg.inner_text('[data-payoff-result]'))
    pg.reload()
    pg.wait_for_selector('[data-payoff-result]')
    ok('the numbers stay after a reload (kept on this device)', pg.input_value('#po-all') == '8000')
    pg.fill('#po-all', '')
    pg.fill('[data-payoff-row="Credit card"] input[name^=pomin]', '100')
    ok('a minimum below the interest: the plan says the debts are never cleared', pg.locator('[data-payoff-never]').count() == 1 or 'do not clear' in pg.inner_text('[data-payoff]'))
    ok('no sideways scroll on Loans and lending', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    visit(pg, '/', '[data-net]')
    pg.wait_for_selector('[data-safe]')
    ready = int(pg.get_attribute('[data-ready]', 'data-ready'))
    per = int(pg.get_attribute('[data-safe]', 'data-safe'))
    ok('Home: safe to spend today is the ready money over the days left in the month', 0 < per <= ready and 'a day until' in pg.inner_text('.safe-line'), (ready, per))
    pg.click('.safe-line')
    ok('tapping it explains what is kept back', 'Income still to come is not counted' in pg.inner_text('[data-safe-more]'))
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
