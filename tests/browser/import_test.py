"""Bank statement import in a real browser: a made-up CSV statement through the screen, Add, Undo, and adding it again.
   Optional: python -X utf8 import_test.py <real statement .xlsx> <the same statement as .pdf> also checks that both give the same lines
   and totals. Nothing from a real statement is printed or saved: only counts and totals."""
import os, sys, tempfile
from flow import *

CSV = """Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance
01/11/26,UPI-SWIGGY-swiggy@icici-ICIC0000001-412345678901-Food order,0000412345678901,01/11/26,450.00,,49550.00
02/11/26,NEFT CR-SBIN0001234-ABC COMPANY PVT LTD-NOV SALARY,SBINN12345,02/11/26,,60000.00,109550.00
03/11/26,ATW-512345XXXXXX1234-S1ANLD12-LUDHIANA,000000123456,03/11/26,2000.00,,107550.00
04/11/26,UPI-RAMESH KUMAR-ramesh@okaxis-UTIB0000001-412345671111-Rent,0000412345671111,04/11/26,15000.00,,92550.00
05/11/26,UPI-RAMESH KUMAR-ramesh@okaxis-UTIB0000001-412345672222-Rent part,0000412345672222,05/11/26,1000.00,,91550.00
"""
F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
errors = []
site = Site(APP)
d = tempfile.mkdtemp()
path = os.path.join(d, 'statement.csv')
open(path, 'w', encoding='utf-8').write(CSV)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 1366, 'height': 900})
    pg.add_init_script(F)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    account(pg, 'HDFC Bank savings', 'bank', '50000')
    visit(pg, '/import', 'main h1')
    pg.select_option('#imp-acct', label='HDFC Bank savings')
    pg.set_input_files('#imp-file', path)
    pg.wait_for_selector('.imp-list li')
    rows = pg.locator('.imp-list li')
    ok('all 5 lines are shown and the balances check out', rows.count() == 5 and 'Every balance' in pg.inner_text('.imp-sum'), pg.inner_text('.imp-sum')[:200])
    cat = lambda i: pg.eval_on_selector(f'.imp-list li[data-line="{i}"] select', 'x => x.selectedOptions[0].textContent')
    ok('Swiggy is Eating out, salary is Salary, ATM cash is a move to Cash', cat(0) == 'Eating out' and cat(1) == 'Salary' and cat(2) == 'Cash', [cat(i) for i in range(5)])
    ok('a shop NSBudget does not know goes to To sort', cat(3) == 'To sort later' and cat(4) == 'To sort later')
    ok('a known company shows its logo', pg.locator('.imp-list li[data-line="0"] .badge.logo img').count() == 1)
    pg.select_option('.imp-list li[data-line="3"] select', label='Rent')
    ok('choosing Rent for one line also sets the other line of the same person', cat(4) == 'Rent')
    pg.click('button:has-text("Add 5 entries")')
    toast(pg, 'entries added')
    toast_text = pg.inner_text('[data-toast]')
    ok('all 5 are added as one change, with Undo', '5 entries added' in toast_text and pg.is_visible('[data-undo]'), toast_text)
    visit(pg, '/entries', '[data-entry]')
    text = pg.inner_text('main')
    ok('the entries are in Entries with their shop names', 'Swiggy' in text and 'Ramesh Kumar' in text, text[:300])
    visit(pg, '/names', 'main h1')
    ok('Ramesh Kumar is remembered with Rent for next time', 'Ramesh Kumar' in pg.inner_text('main'))
    visit(pg, '/import', 'main h1')
    pg.select_option('#imp-acct', label='HDFC Bank savings')
    pg.set_input_files('#imp-file', path)
    pg.wait_for_selector('.imp-list li')
    ticked = pg.eval_on_selector_all('.imp-tick input', 'x => x.filter(c => c.checked).length')
    ok('reading the same statement again: nothing is ticked, every line may already be there', ticked == 0 and '5 lines may already be' in pg.inner_text('.imp-sum'), (ticked, pg.inner_text('.imp-sum')[:200]))
    ok('next time, Ramesh Kumar is filled in as Rent by itself', cat(3) == 'Rent')
    pg.click('button:has-text("Cancel")')
    # Undo of a fresh import
    pg.set_input_files('#imp-file', path)
    pg.wait_for_selector('.imp-list li')
    for i in range(5):
        pg.check(f'.imp-list li[data-line="{i}"] .imp-tick input')
    pg.click('button:has-text("Add 5 entries")')
    toast(pg, 'entries added')
    pg.click('[data-undo]')
    pg.wait_for_timeout(1500)
    visit(pg, '/entries', '[data-entry]')
    n = pg.locator('[data-entry]').count()
    ok('Undo takes the whole second import back out', n == 6, n)
    if len(sys.argv) > 2:
        def read(f):
            visit(pg, '/import', 'main h1')
            pg.set_input_files('#imp-file', f)
            if f.lower().endswith('.pdf'):
                try:
                    pg.wait_for_selector('.imp-list li, #imp-pw', timeout=60000)
                except Exception:
                    pass
            pg.wait_for_selector('.imp-list li', timeout=120000)
            s = pg.inner_text('.imp-sum')
            pg.click('button:has-text("Cancel")')
            return pg.eval_on_selector_all('.imp-list li', 'x => x.length'), s
        a, b2 = read(sys.argv[1]), read(sys.argv[2])
        same = a[1].split('\n')[:3] == b2[1].split('\n')[:3]
        ok('a real statement: Excel and PDF give the same number of lines and the same totals', same, 'totals match' if same else 'totals differ')
    ok('no errors in the page', not errors, errors[:3])
    b.close()
site.stop()
finish()
