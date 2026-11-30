"""Layouts, accessibility (axe) and keyboard use. Made-up data only.
   Use: python -X utf8 screen_test.py <folder for pictures> <path to axe.min.js>"""
import sys
from flow import *

SHOTS, AXE = sys.argv[1], open(sys.argv[2], encoding='utf-8').read()
os.makedirs(SHOTS, exist_ok=True)
errors = []
site = Site(APP)
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
LONG = 'verylongwordwithoutspaces' * 3


def look(pg, name, w, cs, shot=False):
    pg.wait_for_timeout(250)
    r = pg.evaluate("""()=>{const seen=x=>x.offsetParent&&getComputedStyle(x).visibility!=='hidden';
      const small=[...document.querySelectorAll('button,.button,select,.tick,.item,nav a,input:not([type=checkbox]):not([type=radio])')].filter(x=>seen(x)&&x.getBoundingClientRect().height<43.5).map(x=>x.outerHTML.slice(0,90));
      const out=[...document.querySelectorAll('body *')].filter(x=>seen(x)&&!x.closest('.sr,.skip')&&(x.getBoundingClientRect().right>innerWidth+1||x.getBoundingClientRect().left<-1)).map(x=>x.tagName+'.'+x.className).slice(0,4);
      const cut=[...document.querySelectorAll('.amount,h1,h2,strong,button,.button')].filter(x=>seen(x)&&!x.closest('.sr')&&x.scrollWidth>x.clientWidth+2&&getComputedStyle(x).display!=='inline').map(x=>x.outerHTML.slice(0,90)).slice(0,3);
      return [document.documentElement.scrollWidth-innerWidth,[...document.querySelectorAll('h1')].length,small.slice(0,3),out,cut]}""")
    good = r[0] <= 0 and r[1] == 1 and not r[2] and not r[3] and not r[4]
    if not good:
        ok('layout: %s %d %s' % (name, w, cs), False, r)
    a = pg.evaluate(AXE + "\n;axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>[v.id,v.impact,v.nodes.length,v.nodes[0].html.slice(0,140),v.nodes[0].failureSummary.slice(0,160)]))")
    if a:
        ok('accessibility: %s %d %s' % (name, w, cs), False, a)
    if shot:
        pg.screenshot(path='%s/%s-%d-%s.png' % (SHOTS, name, w, cs), full_page=True)
    return good and not a


with sync_playwright() as p:
    try:
        b = p.chromium.launch(channel='chrome')
        good, n = True, 0

        def see(pg, name, w, cs, shot=False):
            global good, n
            good &= look(pg, name, w, cs, shot)
            n += 1

        for w in (320, 375, 768, 1366):
            for cs in ('light', 'dark'):
                pics = (w, cs) in ((320, 'light'), (375, 'dark'), (768, 'light'), (1366, 'light'))
                c = b.new_context(viewport={'width': w, 'height': 850}, color_scheme=cs)
                pg = c.new_page()
                watch(pg, errors)
                for name, path in (('website', '/'), ('install', '/app/')):
                    pg.goto(site.url(path))
                    pg.wait_for_selector('h1')
                    see(pg, name, w, cs, pics)
                c.close()
                c = b.new_context(viewport={'width': w, 'height': 850}, color_scheme=cs)
                pg = c.new_page()
                watch(pg, errors)
                pg.add_init_script(FAKE_APP)
                pg.goto(site.url('/app/'))
                step(pg, 'start')
                see(pg, 'setup-start', w, cs)
                pg.click(B('Restore a backup'))
                see(pg, 'setup-restore', w, cs)
                pg.click('button:text-is("Back")')
                pg.click(B('Start a new budget'))
                step(pg, 'name')
                see(pg, 'setup-name', w, cs)
                pg.click('button:text-is("Next")')
                step(pg, 'accounts')
                for x in ('Credit card', 'Mutual funds', 'Loan'):
                    pg.locator('.pick', has=pg.locator('.tick', has_text=x)).first.locator('input[type=checkbox]').check()
                for i, x in enumerate(('999999999999', '12345678.90', '45000', '250000', '800000')):
                    pg.locator('[name=balance]').nth(i).fill(x)
                pg.click(B('Add another account'))
                pg.fill('[name=newname]', 'Account ' + LONG[:60])
                see(pg, 'setup-accounts', w, cs)
                pg.locator('[name=balance]').first.fill('9999999999')
                pg.click('button:text-is("Next")')
                step(pg, 'categories')
                see(pg, 'setup-categories', w, cs)
                pg.click(B('Make my budget'))
                step(pg, 'backup')
                see(pg, 'setup-backup', w, cs)
                pg.fill('[name=pass]', PASS)
                pg.fill('[name=again]', PASS)
                pg.check('[name=wantfile]')
                pg.click(B('Set up backups'))
                pg.wait_for_selector('[data-recovery]', timeout=60000)
                see(pg, 'setup-keys', w, cs, pics)
                pg.check('[name=kept]')
                pg.click('button:text-is("Finish")')
                step(pg, 'pin')
                see(pg, 'setup-pin', w, cs)
                pg.fill('[name=newpin]', '2580')
                pg.fill('[name=newpin2]', '2580')
                pg.click(B('Save PIN'))
                pg.wait_for_selector('[data-net]')
                entry(pg, 'income', '123456789.50', 'A long note ' + LONG, income='Salary', account='Bank account')
                entry(pg, 'spend', '98765432.10', category0='Groceries', account='Bank account')
                entry(pg, 'unsure', '10000', account='Cash')
                visit(pg, '/new', '[name=tab]')
                see(pg, 'new-spending', w, cs, pics)
                pg.fill('[name=amount]', '10')
                pg.click(B('Split with another category'))
                pg.click('button:text-is("Save")')
                pg.wait_for_selector('.problem')
                see(pg, 'new-split', w, cs, pics)
                pg.check('[name=tab][value=move]')
                pick(pg, 'account', 'Bank account')
                pick(pg, 'to', 'Loan')
                pg.fill('[name=amount]', '5000')
                pg.fill('[name=cost]', '700')
                see(pg, 'new-loan', w, cs, pics)
                pick(pg, 'costAccount', 'Loan interest and fees')
                save(pg)
                visit(pg, '/new', '[name=tab]')
                pg.check('[name=tab][value=unsure]')
                see(pg, 'new-unsure', w, cs)
                pg.click('button:text-is("Cancel")')
                pg.wait_for_selector('[name=tab]', state='detached')
                home(pg)
                see(pg, 'home', w, cs, pics)
                visit(pg, '/entries', '[data-entry]')
                see(pg, 'entries', w, cs, pics)
                pg.locator('[data-entry]', has_text='Salary').first.click()
                pg.wait_for_selector('.save')
                see(pg, 'edit-entry', w, cs)
                pg.click(B('Move to Trash'))
                toast(pg, 'Moved to Trash')
                pg.wait_for_selector('.save', state='detached')
                visit(pg, '/entries?account=sys-sort', '[data-entry]')
                see(pg, 'to-sort', w, cs)
                visit(pg, '/accounts', '[data-account]')
                see(pg, 'accounts', w, cs, pics)
                pg.click('[data-name="Mutual funds"]')
                pg.fill('[name=value]', '275000')
                pg.click(B('Save value'))
                toast(pg, 'Value saved')
                see(pg, 'fund', w, cs, pics)
                pg.click('a:has-text("Change")')
                pg.wait_for_selector('[name=type]')
                see(pg, 'edit-account', w, cs, pics)
                for x, sel in (('categories', '[data-account]'), ('add-account?type=loan', '[name=type]'), ('trash', '[data-trash]'), ('history', '[data-batch]'), ('backup', '#b1'), ('settings', '[name=budget]'), ('more', '.menu'), ('nothing', '.page h1')):
                    visit(pg, '/' + x, sel)
                    if x == 'trash':
                        pg.click('button:text-is("Delete")')
                    see(pg, x.split('?')[0], w, cs, pics)
                pg.reload()
                pg.wait_for_selector('[data-locked]')
                see(pg, 'locked', w, cs, pics)
                pg.click(B('Forgot your PIN?'))
                see(pg, 'forgot', w, cs)
                c.close()
        ok('layouts and accessibility checks (320 to 1366 px, light and dark)', good, '%d screens' % n)

        # --- bigger text
        c = b.new_context(viewport={'width': 375, 'height': 850})
        pg = c.new_page()
        watch(pg, errors)
        pg.add_init_script(FAKE_APP)
        pg.goto(site.url('/app/'))
        set_up(pg, {'Cash': '9999999', 'Bank account': '123456789'}, keys=False)
        pg.evaluate("(()=>{const s=new CSSStyleSheet();s.replaceSync('body{font-size:34px!important}html{font-size:200%!important}');document.adoptedStyleSheets=[s];return 1})()")
        wide = []
        for x in ('/', '/new', '/entries', '/accounts', '/backup', '/settings', '/history'):
            visit(pg, x)
            pg.wait_for_timeout(300)
            if pg.evaluate('document.documentElement.scrollWidth-innerWidth') > 0:
                wide.append(x)
        pg.screenshot(path=SHOTS + '/big-text.png', full_page=True)
        ok('no sideways scrolling at 375 px with text twice as big', not wide, wide)
        c.close()

        # --- keyboard only
        c = b.new_context(viewport={'width': 1366, 'height': 900})
        pg = c.new_page()
        watch(pg, errors)
        pg.add_init_script(FAKE_APP)
        pg.goto(site.url('/app/'))
        set_up(pg, {'Cash': '500'}, keys=False)
        pg.keyboard.press('Tab')
        for _ in range(30):
            if pg.evaluate("document.activeElement.textContent.trim()") == 'New entry':
                break
            pg.keyboard.press('Tab')
        ring = pg.evaluate("getComputedStyle(document.activeElement).outlineStyle")
        pg.keyboard.press('Enter')
        pg.wait_for_selector('[name=amount]')
        js(pg, "document.activeElement.name === 'amount'")
        pg.keyboard.type('45')
        pg.keyboard.press('Tab')
        pg.keyboard.type('Gro')
        for _ in range(3):
            pg.keyboard.press('Tab')
        pick(pg, 'account', 'Cash')
        pg.focus('[name=note]')
        pg.keyboard.type('By keyboard')
        pg.keyboard.press('Enter')
        toast(pg, 'Entry saved')
        pg.wait_for_selector('[name=tab]', state='detached')
        ok('the keyboard can open the form, with a visible focus ring, and Enter saves the entry', ring != 'none' and home(pg)[3] == 4500, (ring, home(pg)))
        visit(pg, '/new', '[name=tab]')
        pg.focus('[name=tab]:checked')
        pg.keyboard.press('ArrowRight')
        ok('arrow keys change the type of entry', pg.is_checked('[name=tab][value=income]'))
        pg.click('button:text-is("Cancel")')
        pg.wait_for_selector('[name=tab]', state='detached')
        pg.click('.side-nav a[href="#/settings"]')
        pg.wait_for_selector('[name=budget]')
        first = pg.evaluate("document.title")
        ok('each page has its own title', first == 'Settings - NSBudget', first)
        b.close()
        ok('no errors in the pages', not errors, errors[:4])
    except Exception as e:
        ok('the test ran to the end', False, str(e)[:700])
        try:
            pg.screenshot(path=SHOTS + '/failed.png')
            print('  at', pg.evaluate('location.hash'), errors[:3])
        except Exception:
            pass
    finally:
        site.stop()
finish()
