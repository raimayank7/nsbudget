"""Supporting files on entries, new categories from the pick list, and the NSBudget ID (4 Dec 2026). All data is made up.
   Use: python -X utf8 files_test.py chrome   (or msedge)"""
import io
import os
import re
import sys
import tempfile

from PIL import Image

from flow import *

CH = sys.argv[1]
SHOTS = sys.argv[2] if len(sys.argv) > 2 else ''   # optional folder for pictures
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);"
errors = []

tmp = tempfile.mkdtemp(prefix='nsb-files-')
PHOTO = os.path.join(tmp, 'bill photo.png')
Image.new('RGB', (3000, 2000), (200, 120, 40)).save(PHOTO)
PDF = os.path.join(tmp, 'receipt.pdf')
open(PDF, 'wb').write(b'%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n')
TEXT = os.path.join(tmp, 'notes.txt')
open(TEXT, 'w').write('not a bill')


def files(pg):
    return pg.evaluate("[...document.querySelectorAll('[data-attach] [data-file]')].map(li => li.dataset.file)")


def add_choice(pg, field, name):
    """Opens a pick list and adds a new category there."""
    pg.locator('[name=%s]' % field).first.click()
    pg.click('dialog[open] [data-add-choice]')
    pg.fill('dialog[open] #add-choice', name)
    pg.click('dialog[open] .add-choice button:text-is("Add")')
    js(pg, "!document.querySelector('dialog[open]')")


with sync_playwright() as p:
    site = Site(APP)
    b = p.chromium.launch(channel=CH)
    c = b.new_context(viewport={'width': 390, 'height': 844})
    pg = c.new_page()
    watch(pg, errors)
    pg.add_init_script(FAKE_APP)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')

    # --- A new spending category from inside the entry form
    visit(pg, '/new', '[name=tab]')
    pg.fill('[name=amount]', '640')
    if SHOTS:
        pg.locator('[name=category0]').first.click()
        pg.click('dialog[open] [data-add-choice]')
        pg.fill('dialog[open] #add-choice', 'Pet care')
        pg.screenshot(path=os.path.join(SHOTS, 'add-category.png'))
        pg.keyboard.press('Escape')
        js(pg, "!document.querySelector('dialog[open]')")
    add_choice(pg, 'category0', 'Pet care')
    ok('a new category can be added from the pick list, and it is chosen', chosen(pg, 'category0') == 'Pet care', chosen(pg, 'category0'))
    pg.locator('[name=category0]').first.click()
    pg.click('dialog[open] [data-add-choice]')
    pg.fill('dialog[open] #add-choice', 'pet care')
    pg.click('dialog[open] .add-choice button:text-is("Add")')
    js(pg, "document.querySelector('dialog[open] .add-choice .problem')")
    msg = pg.inner_text('dialog[open] .add-choice .problem')
    ok('the same name twice is refused in plain words', 'already' in msg and 'category' in msg, msg)
    pg.keyboard.press('Escape')
    js(pg, "!document.querySelector('dialog[open]')")

    # --- Files
    box = pg.locator('[data-attach] input[type=file]')
    box.set_input_files([PHOTO, PDF])
    js(pg, "document.querySelectorAll('[data-attach] [data-file]').length === 2")
    names = files(pg)
    ok('a photo and a PDF are attached; the photo becomes a smaller JPEG', names == ['bill photo.jpg', 'receipt.pdf'], names)
    size = pg.inner_text('[data-attach] [data-file="bill photo.jpg"] small')
    ok('the photo was made smaller', 'KB' in size and int(re.sub(r'\D', '', size.split('KB')[0])) < 600, size)
    box.set_input_files([TEXT])
    js(pg, "document.querySelector('[data-attach] .problem')")
    ok('a text file is refused', 'photo or a PDF' in pg.inner_text('[data-attach] .problem'))
    if SHOTS:
        pg.locator('[data-attach]').scroll_into_view_if_needed()
        pg.screenshot(path=os.path.join(SHOTS, 'attach.png'))
    pg.click('[data-attach] [data-file="bill photo.jpg"] .file-open')
    pg.wait_for_selector('dialog[open] .file-big img')
    big = pg.evaluate("document.querySelector('dialog[open] .file-big img').naturalWidth")
    ok('the photo opens in full', big == 1600, big)
    pg.click('dialog[open] button:text-is("Close")')
    js(pg, "!document.querySelector('dialog[open]')")
    if not chosen(pg, 'account').startswith('Bank'):
        pick(pg, 'account', 'Bank account')
    save(pg, 'Entry saved')
    visit(pg, '/entries', '.rows')
    clip = pg.locator('[data-entry] .clip').count()
    ok('the entry shows a paperclip in the list', clip == 1, clip)

    # --- Open it again: files are there, take one off
    pg.locator('[data-entry]').first.click()
    pg.wait_for_selector('[data-attach] [data-file]')
    ok('the saved files show when the entry is opened', sorted(files(pg)) == ['bill photo.jpg', 'receipt.pdf'], files(pg))
    pg.click('[data-attach] [data-file="receipt.pdf"] button[aria-label^="Take off"]')
    save(pg, 'Changes saved')
    visit(pg, '/entries', '.rows')
    pg.locator('[data-entry]').first.click()
    pg.wait_for_selector('[data-attach] [data-file]')
    ok('a file taken off stays off after saving', files(pg) == ['bill photo.jpg'], files(pg))

    # --- A new income category from "What was it for?"
    visit(pg, '/new', '[name=tab]')
    pg.check('[name=tab][value=income]')
    pg.fill('[name=amount]', '1500')
    add_choice(pg, 'income', 'Tuition fees')
    ok('a new income category can be added from "What was it for?"', chosen(pg, 'income') == 'Tuition fees', chosen(pg, 'income'))
    if not chosen(pg, 'account').startswith('Bank'):
        pick(pg, 'account', 'Bank account')
    save(pg, 'Entry saved')
    visit(pg, '/categories', '.page h1')
    have = pg.inner_text('main')
    ok('both new categories are listed under Categories', 'Pet care' in have and 'Tuition fees' in have)

    # --- NSBudget ID
    visit(pg, '/settings/all', '[data-budget-id]')
    js(pg, "/^NSBG-/.test(document.querySelector('[data-budget-id]').textContent)")
    one = pg.inner_text('[data-budget-id]')
    if SHOTS:
        pg.locator('#budget-id').scroll_into_view_if_needed()
        pg.screenshot(path=os.path.join(SHOTS, 'budget-id.png'))
    ok('Settings shows the NSBudget ID', re.fullmatch(r'NSBG-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}', one) is not None, one)
    pg.reload()
    pg.wait_for_selector('.page h1', timeout=30000)
    visit(pg, '/settings/all', '[data-budget-id]')
    js(pg, "/^NSBG-/.test(document.querySelector('[data-budget-id]').textContent)")
    ok('the ID stays the same after reopening', pg.inner_text('[data-budget-id]') == one)
    c.close()

    ok('no errors were reported', not errors, errors[:5])
    b.close()
    site.stop()
finish()
