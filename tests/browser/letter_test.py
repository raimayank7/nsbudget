"""Monthly money letter and price watch (7 Dec 2026). The page's clock is set to the 5th of the month so the letter card shows.
   - last month's entries come from a made-up bank statement (a monthly Netflix charge that went up last month)
   - Home: "Your <month> letter is ready"; tapping it opens Month summary with the letter from the helper; the card then goes away
   - Home: "Prices that went up" shows Netflix 199 -> 249; Got it hides it
   Made-up data only. Use: python -X utf8 letter_test.py"""
import os, tempfile, datetime
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
errors = []
site = Site(APP)
real = datetime.date.today()
now = datetime.datetime(real.year, real.month, 5, 10, 0)


def back(months, day):
    y, m = now.year, now.month - months
    while m < 1:
        m += 12; y -= 1
    return datetime.date(y, m, day)


rows = ['Date,Narration,Chq./Ref.No.,Withdrawal Amt.,Deposit Amt.']
for i, mo in enumerate([4, 3, 2, 1]):
    rows.append('%s,UPI-NETFLIX-netflix@icici-Monthly,%d,%s,' % (back(mo, 3).strftime('%d/%m/%Y'), 800000 + i, '249.00' if mo == 1 else '199.00'))
rows.append('%s,SALARY CREDIT,900001,,52000.00' % back(1, 1).strftime('%d/%m/%Y'))
rows.append('%s,UPI-BIG BAZAAR-bigbazaar@ybl-Groceries,900002,3400.00,' % back(1, 12).strftime('%d/%m/%Y'))
d = tempfile.mkdtemp()
path = os.path.join(d, 'statement.csv')
open(path, 'w', encoding='utf-8').write('\n'.join(rows) + '\n')
last_name = back(1, 1).strftime('%B %Y')

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    c = b.new_context(viewport={'width': 390, 'height': 844})
    pg = c.new_page()
    pg.clock.set_system_time(now)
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
    for i in range(pg.locator('.imp-list li').count()):
        sel = pg.locator(f'.imp-list li[data-line="{i}"] select')
        if sel.evaluate('x => x.selectedOptions[0].textContent') == 'To sort later':
            sel.select_option(index=1)
    pg.click('button:has-text("Add")')
    toast(pg, 'entries added')
    visit(pg, '/', '[data-net]')
    pg.wait_for_selector('[data-letter-card]', timeout=10000)
    ok('Home, on the 5th: the letter about last month is ready', last_name in pg.inner_text('[data-letter-card]'), pg.inner_text('[data-letter-card]'))
    pg.wait_for_selector('[data-price-watch]', timeout=10000)
    ok('Home: Netflix went up from 199 to 249, with the cost a year', 'Netflix' in pg.inner_text('[data-price-watch]') and '199' in pg.inner_text('[data-price-watch]') and '249' in pg.inner_text('[data-price-watch]'), pg.inner_text('[data-price-watch]'))
    pg.click('[data-letter-card]')
    pg.wait_for_selector('[data-letter]')
    t = pg.inner_text('[data-letter]')
    ok('the letter is signed by the helper and tells the month in plain words', 'Gullu' in t and 'In %s' % last_name in t and 'Dear' in t, t[:300])
    ok('no sideways scroll on the summary', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    visit(pg, '/', '[data-net]')
    pg.wait_for_timeout(800)
    ok('the letter card goes away once read', pg.locator('[data-letter-card]').count() == 0)
    pg.click('[data-price-watch] button')
    pg.wait_for_timeout(300)
    ok('Got it hides the price note', pg.locator('[data-price-watch]').count() == 0)
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
