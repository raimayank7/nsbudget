"""The helper DOES things from the chat (9 Dec 2026): adds, renames and removes accounts and categories, and records spending,
   income and transfers, each only after a tap on its card, with Undo. Made-up data. Use: python -X utf8 helper_do_test.py [folder for pictures]"""
import sys
from flow import *

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
errors = []
site = Site(APP)


def tell(pg, text):
    n = pg.locator('[data-chat-line=helper]').count()
    pg.fill('[name=helpersay]', text)
    pg.press('[name=helpersay]', 'Enter')
    wait_until(lambda: pg.locator('[data-chat-line=helper]').count() > n, 10)
    return pg.locator('[data-chat-line=helper]').last


def accounts(pg):
    return pg.evaluate("""(async () => { const n = await new Promise((ok) => { const q = indexedDB.open('nsbudget'); q.onsuccess = () => ok(q.result); });
      const all = await new Promise((ok) => { const r = n.transaction('accounts').objectStore('accounts').getAll(); r.onsuccess = () => ok(r.result); }); n.close();
      return all.filter((a) => a.state === 'live').map((a) => a.name); })()""")


with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 1366, 'height': 860})
    pg.add_init_script(F)
    pg.add_init_script("localStorage.setItem('nsbudget-helper','');localStorage.setItem('nsbudget-helper-picked','1');sessionStorage.setItem('nsbudget-gullu-spoke','1')")
    watch(pg, errors)
    try:
        pg.goto(site.url('/app/'))
        pg.click('[data-quick]')
        pg.wait_for_selector('[data-net]')
        visit(pg, '/helper', '[data-helper-page]')
        # --- add an account, only after the tap
        card = tell(pg, 'add HDFC bank account with 20000')
        ok('asking to add an account shows a card first', card.locator('[data-act=add]').count() == 1 and 'HDFC Bank' in card.inner_text() and '20,000' in card.inner_text(), card.inner_text()[:200])
        ok('nothing is added before the tap', 'HDFC Bank' not in accounts(pg), accounts(pg))
        card.locator('[data-act-yes]').click()
        wait_until(lambda: 'HDFC Bank' in accounts(pg), 10)
        ok('one tap adds it, and the chat says so', 'HDFC Bank' in accounts(pg) and pg.locator('[data-chat-line=helper]:has-text("is added")').count() == 1)
        ok('Undo is offered', pg.locator('[data-undo]').count() >= 1)
        visit(pg, '/accounts', 'h1')
        ok('its opening balance is there', '20,000' in pg.inner_text('main'), pg.inner_text('main')[:400])
        visit(pg, '/helper', '[data-helper-page]')
        # --- rename and remove
        card = tell(pg, 'rename HDFC to HDFC Salary')
        card.locator('[data-act-yes]').click()
        wait_until(lambda: 'HDFC Salary' in accounts(pg), 10)
        ok('rename works after the tap', 'HDFC Salary' in accounts(pg) and 'HDFC Bank' not in accounts(pg), accounts(pg))
        card = tell(pg, 'add category Pets')
        card.locator('[data-act-yes]').click()
        wait_until(lambda: 'Pets' in accounts(pg), 10)
        ok('a category can be added', 'Pets' in accounts(pg))
        card = tell(pg, 'delete category pets')
        ok('removing asks first, with Move to Trash', 'Trash' in card.inner_text() and 'Pets' in accounts(pg))
        card.locator('[data-act-no-button]').click()
        ok('Not now leaves it as it is', 'Pets' in accounts(pg) and card.locator('[data-act-no]').count() == 1)
        card = tell(pg, 'delete category pets')
        card.locator('[data-act-yes]').click()
        wait_until(lambda: 'Pets' not in accounts(pg), 10)
        ok('Move to Trash removes it', 'Pets' not in accounts(pg))
        # --- record entries
        card = tell(pg, '200 on tea, cash')
        ok('spending is shown as a card', card.locator('[data-act=entry]').count() == 1 and '200' in card.inner_text(), card.inner_text()[:200])
        need = card.locator('[data-act-pick]').count()
        if need:
            for i in range(need):
                sel = card.locator('select[data-act-pick]').nth(i)
                if sel.count(): sel.select_option(index=1)
        card.locator('[data-act-yes]').click()
        pg.wait_for_selector('[data-chat-line=helper]:has-text("entry is saved")', timeout=10000)
        visit(pg, '/entries', 'h1')
        ok('the spending is in Entries', '200' in pg.inner_text('main'))
        visit(pg, '/helper', '[data-helper-page]')
        card = tell(pg, 'moved 5000 from HDFC Salary to cash')
        ok('a transfer is understood', 'transfer' in card.inner_text().lower() and 'HDFC Salary' in card.inner_text(), card.inner_text()[:200])
        card.locator('[data-act-yes]').click()
        pg.wait_for_selector('[data-chat-line=helper]:has-text("entry is saved") >> nth=1', timeout=10000)
        card = tell(pg, 'got 52000 salary in HDFC Salary')
        if card.locator('select[data-act-pick]').count(): card.locator('select[data-act-pick]').first.select_option(index=1)
        card.locator('[data-act-yes]').click()
        pg.wait_for_selector('[data-chat-line=helper]:has-text("entry is saved") >> nth=2', timeout=10000)
        visit(pg, '/entries', 'h1')
        t = pg.inner_text('main')
        ok('the transfer and the income are in Entries', '5,000' in t and '52,000' in t, t[:500])
        visit(pg, '/helper', '[data-helper-page]')
        card = tell(pg, 'How do I add an account?')
        ok('a question is still answered, not acted on', card.locator('[data-act]').count() == 0 and card.locator('.chat-steps').count() == 1)
        if SHOTS: pg.screenshot(path=SHOTS + '/helper-do.png')
        ok('no errors in the page', not errors, errors[:3])
    except Exception as e:
        ok('the test ran to the end', False, str(e)[:500])
    b.close()
site.stop()
finish()
