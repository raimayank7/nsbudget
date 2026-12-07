"""PhonePe, Google Pay and Paytm statements through the Import screen (work list B2, 7 Dec 2026).
   A made-up PhonePe Excel download, saved as .csv the way PhonePe names it, with payments from two accounts:
   - the file is read as Excel although it is called .csv, and the screen says it is a PhonePe statement
   - only the payments of the most used account are shown first; the choice switches to the other account or to all
   - the names come from the app: "Paid to Gupta Dairy" becomes Gupta Dairy
   - Add makes the entries; reading the same file again ticks nothing
   Made-up data only. Use: python -X utf8 upi_import_test.py"""
import os, tempfile
import openpyxl
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
errors = []
site = Site(APP)
d = tempfile.mkdtemp()
path = os.path.join(d, 'PhonePe_Statement_Nov2026.csv')
wb = openpyxl.Workbook()
ws = wb.active
ws.title = 'in'
for r in [['Transaction Statement for 9800000000'], ['Duration', '01 Nov, 2026 - 30 Nov, 2026'], [],
          ['Date', 'Time', 'Transaction Details', 'Transaction ID', 'UTR', 'Transaction Type', 'Credit/debit instrument', 'Amount'],
          ['Nov 28, 2026', '19:30:00', 'Paid to Gupta Dairy', 'T2611281930000000000001', 412345678901, 'DEBIT', 'Paid by Asha Sharma', 64],
          ['Nov 27, 2026', '10:05:00', 'Received from Rohit Kumar', 'T2611271005000000000002', 412345678902, 'CREDIT', 'Credited to Asha Sharma', 2000],
          ['Nov 26, 2026', '13:10:00', 'Paid to Gupta Dairy', 'T2611261310000000000003', 412345678903, 'DEBIT', 'Paid by Asha Sharma', 58],
          ['Nov 25, 2026', '08:00:00', 'Paid to Sun Medicos', 'T2611250800000000000004', 412345678904, 'DEBIT', 'Paid by XXXXXXXX9876', 349]]:
    ws.append(r)
wb.save(path)

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.add_init_script(F)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    account(pg, 'SBI savings', 'bank', '10000')
    visit(pg, '/import', 'main h1')
    ok('the choice says app statements can be imported too', 'PhonePe' in pg.inner_text('.imp-what'))
    pg.select_option('#imp-acct', label='SBI savings')
    pg.set_input_files('#imp-file', path)
    pg.wait_for_selector('.imp-list li', timeout=20000)
    ok('a PhonePe Excel file named .csv is read, and the screen says it is a PhonePe statement', 'PhonePe statement' in pg.inner_text('main .lead'), pg.inner_text('main .lead'))
    ok('payments from two accounts: a choice of which to bring in', pg.locator('#imp-via option').count() == 3)
    rows = pg.locator('.imp-list li')
    ok('first only the account used most: 3 lines', rows.count() == 3, rows.count())
    names = pg.eval_on_selector_all('.imp-text strong', 'x => x.map(e => e.textContent)')
    ok('the names come from the app', names == ['Gupta Dairy', 'Rohit Kumar', 'Gupta Dairy'] or names == ['Gupta Dairy', 'Rohit Kumar', 'Gupta Dairy'][::-1], names)
    pg.select_option('#imp-via', index=1)
    pg.wait_for_function('document.querySelectorAll(".imp-list li").length === 1')
    ok('the other account: its one line', pg.inner_text('.imp-text strong') == 'Sun Medicos')
    pg.select_option('#imp-via', index=0)
    pg.wait_for_function('document.querySelectorAll(".imp-list li").length === 3')
    ok('no sideways scroll on the check screen', pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
    pg.click('button:has-text("Add 3 entries")')
    toast(pg, 'entries added')
    ok('3 entries added as one change', '3 entries added' in pg.inner_text('[data-toast]'))
    visit(pg, '/entries', '[data-entry]')
    ok('Gupta Dairy is in Entries', 'Gupta Dairy' in pg.inner_text('main'))
    visit(pg, '/import', 'main h1')
    pg.select_option('#imp-acct', label='SBI savings')
    pg.set_input_files('#imp-file', path)
    pg.wait_for_selector('.imp-list li', timeout=20000)
    ticked = pg.eval_on_selector_all('.imp-tick input', 'x => x.filter(c => c.checked).length')
    ok('the same file again: nothing is ticked', ticked == 0, ticked)
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
