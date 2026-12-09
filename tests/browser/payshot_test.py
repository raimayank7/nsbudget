"""A Google Pay screenshot in dark mode (owner's report, 9 Dec 2026): light text on black, a very large thin amount and the person's
   picture above the name. Made-up names and numbers, drawn as a picture and read by Tesseract in a real browser.
   Use: python -X utf8 payshot_test.py [folder for pictures]"""
import os, sys, tempfile
from flow import *
from PIL import Image, ImageDraw, ImageFont

F = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q)"
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''


def font(size, light=False):
    names = (['C:/Windows/Fonts/segoeuil.ttf'] if light else []) + ['C:/Windows/Fonts/segoeui.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']
    return next((ImageFont.truetype(f, size) for f in names if os.path.exists(f)), None) or ImageFont.load_default(size)


d = tempfile.mkdtemp()
path = os.path.join(d, 'gpay-dark.jpg')
W = 688
img = Image.new('RGB', (W, 1600), (18, 18, 18))
g = ImageDraw.Draw(img)
g.ellipse((300, 150, 388, 238), fill=(150, 90, 50))            # the person's picture
g.rectangle((330, 165, 360, 225), fill=(40, 30, 25))


def mid(y, text, f, fill=(235, 235, 235)):
    w = g.textlength(text, font=f)
    g.text(((W - w) / 2, y), text, font=f, fill=fill)


mid(260, 'From Ravi Kumar', font(30))
mid(300, '+91 ••••• •1234', font(26), (190, 190, 190))
mid(360, '₹75', font(96, light=True))
mid(490, 'Completed', font(28))
mid(565, '18 Nov 2026, 6:22 pm', font(26))
g.rounded_rectangle((38, 650, 650, 1240), 26, outline=(80, 80, 80), width=2)
y = 690
for t, f in (('State Bank of India 4321', 30), ('UPI transaction ID', 28), ('612345678901', 26), ('To: ASHA RANI', 28), ('••••5678@okicici on Google Pay', 26),
             ('From: RAVI KUMAR (Kotak Mahindra Bank)', 28), ('Google transaction ID', 28), ('CICAgXyZ1abc', 26)):
    g.text((64, y), t, font=font(f), fill=(225, 225, 225))
    y += 62
img.save(path, quality=90)
if SHOTS: img.save(os.path.join(SHOTS, 'payshot-input.jpg'), quality=90)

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
    pg.set_input_files('[name=billphoto]', path)
    js(pg, "!!document.querySelector('[data-paste-note]')", timeout=180000)
    note = pg.inner_text('[data-paste-note]')
    v = lambda n: pg.input_value(f'[name={n}]')
    tab = pg.evaluate("document.querySelector('[name=tab]:checked')?.value")
    ok('the large amount is read from a dark screenshot', v('amount').startswith('75'), (v('amount'), note))
    ok('"From <name>" at the top means money received', tab == 'income', (tab, note))
    ok('the person and the date are read', 'Ravi' in note and v('date') == '2026-11-18', (note, v('date')))
    if SHOTS: pg.screenshot(path=SHOTS + '/payshot-read.png', full_page=True)
    ok('no errors were reported', not errors, errors[:5])
    b.close()
site.stop()
finish()
