"""Read a bill photo (6 Dec 2026): a made-up bill drawn as a picture, read by Tesseract in a real browser from NSBudget's own files.
   Use: python -X utf8 bill_test.py [folder for pictures]"""
import os, sys, tempfile
from flow import *
from PIL import Image, ImageDraw, ImageFont

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
LINES = ['SHARMA GENERAL STORE', 'Model Town, Ludhiana', 'Bill No 1234   Date 05/12/2026', '', 'Milk 2 x 30.00        60.00', 'Bread 1 x 45.00       45.00',
         'Sub Total            105.00', 'CGST 2.5%              2.63', 'SGST 2.5%              2.63', 'Grand Total Rs.      110.26', '', 'Thank you, visit again']
d = tempfile.mkdtemp()
path = os.path.join(d, 'bill.jpg')
img = Image.new('RGB', (900, 120 + 60 * len(LINES)), 'white')
draw = ImageDraw.Draw(img)
font = next((ImageFont.truetype(f, 34) for f in ('C:/Windows/Fonts/consola.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf') if os.path.exists(f)), None) or ImageFont.load_default(34)
for i, t in enumerate(LINES): draw.text((50, 50 + 60 * i), t, fill='black', font=font)
img.save(path, quality=90)

errors = []
site = Site(APP)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.add_init_script(F)
    watch(pg, errors)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    pg.wait_for_selector('[data-net]')
    visit(pg, '/new', '[name=tab]')
    ok('new entries offer Read a bill photo', pg.locator('[data-bill-photo]').count() == 1)
    pg.set_input_files('[name=billphoto]', path)
    js(pg, "!!document.querySelector('[data-paste-note]')", timeout=180000)
    note = pg.inner_text('[data-paste-note]')
    if SHOTS: pg.screenshot(path=SHOTS + '/bill-read.png', full_page=True)
    v = lambda n: pg.input_value(f'[name={n}]')
    ok('the grand total, shop and date are read from the photo', v('amount').startswith('110.26') and 'Sharma' in v('payee') and v('date') == '2026-12-05', (v('amount'), v('payee'), v('date'), note))
    ok('the photo is attached to the entry', pg.locator('.attach li, [data-file]').count() >= 1 or 'attached' in note, note)
    pick(pg, 'category0', 'Groceries')
    pick(pg, 'account', 'Cash')
    save(pg, 'Entry saved')
    ok('the entry saves as usual', True)
    ok('the reading files came from NSBudget itself, not another site', all('/app/ocr/' in u for u in pg.evaluate("performance.getEntriesByType('resource').map(r => r.name).filter(n => /tesseract|traineddata/.test(n))")))
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
