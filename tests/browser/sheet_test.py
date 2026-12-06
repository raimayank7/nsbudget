"""Import from your own sheet in a real browser (6 Dec 2026): a made-up Money Manager style CSV, the columns and names screen, Add,
   the new accounts and categories, reading the same file again, and the template download. All data is made up.
   Use: python -X utf8 sheet_test.py [folder for pictures]"""
import os, sys, tempfile
from flow import *

CSV = """Period,Accounts,Category,Subcategory,Note,Income/Expense,Amount
01/11/2026,Cash,Groceries,Vegetables,Sabzi mandi,Exp.,350
02/11/2026,HDFC Bank savings,Salary,,November pay,Income,60000
03/11/2026,HDFC Bank savings,Cash,,ATM,Transfer-Out,3000
04/11/2026,Paytm wallet,Eating out,Dinner,Pizza,Exp.,640
05/11/2026,Cash,Groceries,,Milk,Exp.,60
Total,,,,,,64050
"""
F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
errors = []
site = Site(APP)
d = tempfile.mkdtemp()
path = os.path.join(d, 'money manager export.csv')
open(path, 'w', encoding='utf-8').write(CSV)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for w in (1366, 390):
        pg = b.new_page(viewport={'width': w, 'height': 900 if w > 500 else 844}, accept_downloads=True)
        pg.add_init_script(F)
        watch(pg, errors)
        pg.goto(site.url('/app/'))
        pg.click('[data-quick]')
        pg.wait_for_selector('[data-net]')
        account(pg, 'HDFC Bank savings', 'bank', '50000')
        visit(pg, '/import', 'main h1')
        ok(f'{w}px: the import page offers a bank statement or your own sheet', pg.locator('input[name=impwhat]').count() == 2)
        pg.check('input[name=impwhat][value=sheet]')
        with pg.expect_download() as dl:
            pg.click('button:has-text("Download the template")')
        t = open(dl.value.path(), encoding='utf-8-sig').read()
        ok(f'{w}px: the template downloads as a CSV with the columns', dl.value.suggested_filename.endswith('.csv') and t.startswith('Date,Type,Amount,Account,Category'))
        pg.set_input_files('#sh-file', path)
        pg.wait_for_selector('.imp-list li')
        if SHOTS: pg.screenshot(path=f'{SHOTS}/sheet-{w}.png', full_page=True)
        ok(f'{w}px: the matched columns are folded away', not pg.eval_on_selector('.sh-fold', 'x => x.open'))
        pg.click('.sh-fold summary')
        col = lambda f: pg.eval_on_selector(f'#sh-c-{f}', 'x => x.selectedOptions[0].textContent')
        ok(f'{w}px: columns are matched by their headings', [col('date'), col('type'), col('amount'), col('account'), col('category'), col('sub'), col('note')] == ['Period', 'Income/Expense', 'Amount', 'Accounts', 'Category', 'Subcategory', 'Note'], [col(f) for f in ('date', 'type', 'amount', 'account', 'category')])
        ok(f'{w}px: 5 lines are read, the Total row is left out', pg.locator('.imp-list li').count() == 5)
        names = pg.inner_text('.sh-names') if pg.locator('.sh-names').count() else ''
        becomes = lambda n: pg.eval_on_selector(f'select[aria-label="{n} becomes"]', 'x => x.selectedOptions[0].textContent')
        ok(f'{w}px: names already in the budget are matched, the rest become new', becomes('HDFC Bank savings') == 'HDFC Bank savings' and becomes('Paytm wallet') == 'Add as new account', (becomes('HDFC Bank savings'), becomes('Paytm wallet')))
        kind = pg.eval_on_selector('select[aria-label="Kind of Paytm wallet"]', 'x => x.value')
        ok(f'{w}px: a new account named like a wallet is offered as a wallet', kind == 'wallet', kind)
        ok(f'{w}px: no sideways scroll', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
        pg.click('button:has-text("Add 5 entries")')
        toast(pg, 'added from the sheet')
        tt = pg.inner_text('[data-toast]')
        ok(f'{w}px: 5 entries added as one change with Undo, new accounts and categories counted', '5 entries added' in tt and 'new account' in tt and pg.is_visible('[data-undo]'), tt)
        visit(pg, '/accounts', 'main h1')
        ok(f'{w}px: Paytm wallet is now an account', 'Paytm wallet' in pg.inner_text('main'))
        visit(pg, '/import', 'main h1')
        pg.check('input[name=impwhat][value=sheet]')
        pg.set_input_files('#sh-file', path)
        pg.wait_for_selector('.imp-list li')
        ticked = pg.eval_on_selector_all('.imp-tick input', 'x => x.filter(c => c.checked).length')
        ok(f'{w}px: the same file again: nothing is ticked, every line may already be there', ticked == 0, ticked)
        pg.close()
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
