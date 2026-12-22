"""Optional features and Notes (22 Dec 2026), and the helper's steady chat card on Home. Made-up data only.
   Use: python -X utf8 notes_test.py [picture folder]"""
import datetime, os, sys
from flow import *

SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);window.__gullus=[]"
errors = []
site = Site(APP)


def shot(pg, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        pg.screenshot(path=f'{SHOTS}/{name}.png', full_page=False)


def card_sizes(pg, seconds=5):
    seen = set()
    for _ in range(int(seconds * 10)):
        seen.add(tuple(pg.evaluate("""(() => { const c = document.querySelector('.buddy.docked :is(.stand,.bubble,.quip)'); const h = document.querySelector('.hero');
          if (!c) return [0, 0, 0]; const b = c.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height), Math.round(h.getBoundingClientRect().top + scrollY)] })()""")))
        pg.wait_for_timeout(100)
    return seen


with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for w, h in ((390, 844), (1366, 860)):
        tag = 'phone' if w < 900 else 'computer'
        c = b.new_context(viewport={'width': w, 'height': h}, timezone_id='America/New_York')
        c.clock.set_fixed_time(datetime.datetime.now(datetime.timezone.utc).replace(hour=15, minute=0, second=0, microsecond=0))
        pg = c.new_page()
        pg.add_init_script(F)
        watch(pg, errors)
        pg.goto(site.url('/app/'))
        pg.click('[data-quick]')
        pg.wait_for_selector('[data-buddy]')

        # the helper's card keeps one size while it greets, speaks up by itself and types out
        sizes = card_sizes(pg, 4)
        ok(f'{tag}: the helper card and the page under it do not move while it talks', len({(x[0], x[1]) for x in sizes if x[0]}) == 1 and len({x[2] for x in sizes}) == 1, sorted(sizes))
        if not pg.query_selector('[data-bubble]'):
            pg.click('.buddy-button')
        pg.wait_for_selector('[data-bubble]')
        sizes |= card_sizes(pg, 1.5)
        pg.evaluate("document.querySelector('[data-tell-open]')?.click()")
        pg.wait_for_selector('[data-tell]')
        sizes |= card_sizes(pg, 0.5)
        ok(f'{tag}: tapping the helper and opening Tell me keep the same card size', len({(x[0], x[1]) for x in sizes if x[0]}) == 1 and len({x[2] for x in sizes}) == 1, sorted(sizes))
        shot(pg, f'{tag}-tell')
        pg.keyboard.press('Escape')

        # More shows where to find optional tools; Notes is off at first
        visit(pg, '/more', 'h1')
        ok(f'{tag}: More offers optional tools when none is on', pg.locator('[data-opt-invite]').count() == 1)
        pg.click('[data-opt-invite]')
        pg.wait_for_selector('[data-optional]')
        shot(pg, f'{tag}-settings-off')
        pg.click('[data-tool=notes] .switch')
        pg.wait_for_selector('[data-tool=notes].on')
        ok(f'{tag}: turning Notes on says where it is', 'My tools' in pg.inner_text('body'))
        visit(pg, '/more', 'h1')
        ok(f'{tag}: More lists Notes under My tools', pg.locator('[data-my-tool=notes]').count() == 1 and pg.locator('[data-opt-invite]').count() == 0)
        shot(pg, f'{tag}-more')
        pg.click('[data-my-tool=notes]')
        pg.wait_for_selector('[data-notes-empty]')
        shot(pg, f'{tag}-notes-empty')

        # a checklist note, pinned, with a reminder today
        pg.click('[data-notes-empty] a')
        pg.wait_for_selector('[name=notetitle]')
        pg.fill('[name=notetitle]', 'Pay this month')
        pg.fill('[name=notebody]', 'Ask the bank about the card fee.')
        pg.click('[data-add-item]')
        pg.fill('[name=item0]', 'Electricity bill')
        pg.press('[name=item0]', 'Enter')
        pg.fill('[name=item1]', 'School fees')
        pg.press('[name=item1]', 'Enter')
        pg.fill('[name=item2]', 'Milk')
        pg.check('.swatch.c-yellow input')
        pg.check('[name=notepin]')
        pg.fill('[name=noteremind]', pg.evaluate("new Date().toLocaleDateString('en-CA')"))
        shot(pg, f'{tag}-note-form')
        pg.click('.save .main')
        pg.wait_for_selector('[data-notes]')
        ok(f'{tag}: the note is saved and listed', pg.locator('[data-note]').count() == 1 and 'Pay this month' in pg.inner_text('[data-notes]'))
        # a second, plain note, and search
        pg.click('[data-new-note]')
        pg.wait_for_selector('[name=notebody]')
        pg.fill('[name=notebody]', 'Gift for Riya wedding\nBudget 5000')
        pg.click('.save .main')
        pg.wait_for_selector('[data-notes="2"]')
        pg.fill('[name=findnote]', 'wedding')
        ok(f'{tag}: search finds a note by its words', pg.locator('[data-note]').count() == 1)
        pg.fill('[name=findnote]', '')
        pg.click('.note-tools .chip:text-is("Checklists")')
        ok(f'{tag}: Checklists shows only checklists', pg.locator('[data-note]').count() == 1)
        pg.click('.note-tools .chip:text-is("All")')
        shot(pg, f'{tag}-notes')

        # Home shows the pinned note with its reminder; ticking an item there saves it
        visit(pg, '/', '[data-notes-card]')
        ok(f'{tag}: Home shows the pinned note with its reminder', pg.locator('[data-notes-card] [data-note]').count() == 1 and pg.locator('[data-notes-card] .tag.due').count() == 1)
        pg.locator('[data-notes-card] .note-items .tick').first.click()
        pg.wait_for_timeout(500)
        ok(f'{tag}: ticking an item on Home saves it', '1 of 3 done' in pg.inner_text('[data-notes-card]'))
        pg.locator('[data-notes-card]').scroll_into_view_if_needed()
        shot(pg, f'{tag}-home')

        # a note on an account
        visit(pg, '/accounts', 'h1')
        acc = pg.locator('a[href^="#/account/"]').first.get_attribute('href')[1:]
        try:
            visit(pg, acc, '[data-linked-notes]')
        except Exception:
            print('DEBUG', acc, pg.url, pg.inner_text('main')[:600]); shot(pg, 'debug'); raise
        pg.click('[data-add-note]')
        pg.wait_for_selector('[name=notebody]')
        pg.fill('[name=notebody]', 'Minimum balance 10000')
        pg.click('.save .main')
        pg.wait_for_selector('[data-linked-notes] [data-note]')
        ok(f'{tag}: a note added from an account shows on that account', 'Minimum balance' in pg.inner_text('[data-linked-notes]'))

        # Trash and Undo
        visit(pg, '/notes', '[data-notes]')
        n = pg.locator('[data-note]').count()
        pg.locator('[data-note] .note-open').last.click()
        pg.wait_for_selector('.after .danger')
        pg.click('.after .danger')
        pg.wait_for_selector(f'[data-notes="{n - 1}"]')
        ok(f'{tag}: a note goes to Trash', pg.locator('[data-note]').count() == n - 1)

        # turned off: hidden from More and Home, notes kept
        visit(pg, '/settings/tools', '[data-optional]')
        pg.click('[data-tool=notes] .switch')
        pg.wait_for_selector('[data-tool=notes]:not(.on)')
        visit(pg, '/', '[data-buddy]')
        ok(f'{tag}: with Notes off, Home shows no notes', pg.locator('[data-notes-card]').count() == 0)
        visit(pg, '/notes', '[data-notes-off]')
        ok(f'{tag}: with Notes off, the notes are kept', pg.locator('[data-note]').count() == n - 1)
        c.close()
    b.close()
ok('no page errors', not errors, errors)
finish()
