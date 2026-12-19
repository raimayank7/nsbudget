"""Your own logo, photo or icon for an account or category (owner, 19 Dec 2026), in the demo. Use: python -X utf8 look_test.py [folder for pictures]"""
import functools, http.server, io, os, sys, threading
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

DIST = os.environ.get('NSB_DIST') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'dist')
SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
good = bad = 0


def ok(what, yes, more=''):
    global good, bad
    good, bad = good + bool(yes), bad + (not yes)
    print('PASS' if yes else 'FAIL', what, '' if yes and not more else f'| {more}')


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def png(im, kind='PNG'):
    b = io.BytesIO()
    im.save(b, kind)
    return b.getvalue()


# made-up pictures: a logo with an empty border, a white see-through logo, a photo
logo = Image.new('RGB', (900, 500), 'white')
ImageDraw.Draw(logo).rounded_rectangle((200, 190, 700, 310), 30, fill='#b3261e')
white = Image.new('RGBA', (400, 400), (0, 0, 0, 0))
ImageDraw.Draw(white).ellipse((100, 100, 300, 300), fill='white')
photo = Image.effect_noise((1600, 1200), 90).convert('RGB')
svg = b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><script>window.top.hacked=1</script><circle cx="50" cy="50" r="40" fill="#0a7"/></svg>'

srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=DIST))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for size, w, h in (('phone', 390, 844), ('small', 320, 640), ('computer', 1366, 900)):
        pg = b.new_context(viewport={'width': w, 'height': h}, service_workers='block', has_touch=w < 900).new_page()
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        pg.goto(f'http://127.0.0.1:{srv.server_port}/app/demo.html')
        pg.locator('nav:visible').first.wait_for(timeout=20000)
        pg.evaluate("location.hash='#/add-account?type=bank'")
        shot = lambda n: SHOTS and pg.screenshot(path=os.path.join(SHOTS, f'{size}-{n}.png'))
        name = pg.locator('form [name=name]')
        name.wait_for()
        name.fill('Sharma Society')
        name.blur()   # a mouse at phone size: the page moves when the box is left (a finger tap is not affected)
        pg.wait_for_timeout(300)
        shot('1form')
        pg.locator('[data-look-open]').click()
        sheet = pg.locator('dialog.look-sheet')
        sheet.wait_for()
        pg.wait_for_timeout(400)
        shot('2sheet')
        ok(f'{size}: the panel fits', pg.evaluate("document.querySelector('dialog.look-sheet').scrollWidth<=document.querySelector('dialog.look-sheet').clientWidth+1&&document.querySelector('dialog.look-sheet .look-done').getBoundingClientRect().bottom<=document.querySelector('dialog.look-sheet').getBoundingClientRect().bottom+1&&document.querySelector('.look-sectors button').getBoundingClientRect().height>=30"))
        small = pg.evaluate("[...document.querySelectorAll('dialog.look-sheet button')].filter(x=>x.getBoundingClientRect().height<43.5).map(x=>x.outerHTML.slice(0,80))")
        ok(f'{size}: buttons are big enough for a finger', w > 900 or not small, small[:3])
        src = lambda: sheet.locator('.look-now img').get_attribute('src')
        seen = []

        def use(nm, mime, data):
            pg.locator('[data-look-file]').set_input_files({'name': nm, 'mimeType': mime, 'buffer': data})
            for _ in range(60):
                im = sheet.locator('.look-now [data-own] img')
                if im.count() and im.get_attribute('src') not in seen:
                    break
                pg.wait_for_timeout(100)
            seen.append(src())
            return sheet.locator('.look-now .badge').get_attribute('class')

        dims = lambda: pg.evaluate("(()=>{const i=document.querySelector('.look-now img');return [i.naturalWidth,i.naturalHeight]})()")
        c = use('logo.png', 'image/png', png(logo))
        d = dims()
        ok(f'{size}: a logo loses its empty border and is shown whole', 'photo' not in c and d[0] / d[1] > 3.5, (c, d))
        shot('3logo')
        c = use('white.png', 'image/png', png(white))
        px = pg.evaluate("(()=>{const i=document.querySelector('.look-now img'),c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const g=c.getContext('2d');g.drawImage(i,0,0);return [...g.getImageData(1,1,1,1).data]})()")
        ok(f'{size}: a white logo gets a dark background', sum(px[:3]) < 200, px)
        c = use('photo.jpg', 'image/jpeg', png(photo, 'JPEG'))
        d = dims()
        ok(f'{size}: a photo fills its box and is small', 'photo' in c and max(d) <= 180 and len(src()) < 60000, (c, d, len(src())))
        c = use('mark.svg', 'image/svg+xml', svg)
        ok(f'{size}: an SVG becomes a plain picture and runs no code', src().startswith('data:image/') and 'svg' not in src()[:20] and not pg.evaluate('window.hacked'))
        pg.locator('[data-look-file]').set_input_files({'name': 'x.png', 'mimeType': 'image/png', 'buffer': b'not a picture'})
        sheet.locator('[role=alert], .problem').first.wait_for()
        ok(f'{size}: a file that is not a picture gives a clear message', 'could not be read' in sheet.inner_text())
        use('logo2.png', 'image/png', png(logo.resize((800, 450))))
        sheet.locator('[data-look-done]').click()
        sheet.wait_for(state='detached')
        pg.locator('form .save button.main').click()
        pg.locator('form .save').wait_for(state='detached')
        pg.evaluate("location.hash='#/accounts'")
        row = pg.locator('[data-account][data-name="Sharma Society"]')
        row.wait_for()
        ok(f'{size}: the logo shows in the accounts list', row.locator('.badge.logo[data-own] img').count() == 1)
        sizes = pg.evaluate("[...new Set([...document.querySelectorAll('[data-account] .badge')].map(x=>{const r=x.getBoundingClientRect();return r.width+'x'+r.height}))]")
        lefts = pg.evaluate("[...new Set([...document.querySelectorAll('[data-account] .text')].map(x=>Math.round(x.getBoundingClientRect().left)))]")
        ok(f'{size}: every account has a box of the same size, and the names line up', len(sizes) == 1 and len(lefts) == 1, (sizes, lefts))
        cut = pg.evaluate("[...document.querySelectorAll('.badge.logo img')].filter(x=>{const a=x.getBoundingClientRect(),b=x.parentElement.getBoundingClientRect();return a.height>b.height+1||a.width>b.width+1||a.bottom>b.bottom+1}).length")
        ok(f'{size}: no logo is cut off', cut == 0, cut)
        row.scroll_into_view_if_needed()
        pg.wait_for_timeout(900)
        shot('4list')
        # an icon for the category Groceries, then back to automatic
        pg.evaluate("location.hash='#/categories'")
        cat = pg.locator('[data-account][data-name="Groceries"]')
        cat.wait_for()
        cid = cat.get_attribute('data-account')
        pg.evaluate(f"location.hash='#/account/{cid}/edit'")
        pg.locator('[data-look-open]').click()
        sheet.locator('[aria-label="Colour 3"]').click()
        find = sheet.locator('[data-look-find]')
        find.fill('doodh')
        ok(f'{size}: search finds an icon by an everyday word', sheet.locator('[data-look-icon=milk]').count() == 1 and sheet.locator('[data-look-icon]').count() < 5, sheet.locator('[data-look-icon]').count())
        find.fill('zzzz')
        ok(f'{size}: nothing found says so', 'No icon fits' in sheet.inner_text())
        find.fill('')
        sheet.locator('[data-look-sector="Vehicle and fuel"]').click()
        ok(f'{size}: a sector shows only its own icons', sheet.locator('[data-look-group]').count() == 1 and sheet.locator('[data-look-icon]').count() >= 10)
        pg.wait_for_timeout(300)
        shot('6sector')
        sheet.locator('[data-look-sector=""]').click()
        ok(f'{size}: every sector is there', sheet.locator('[data-look-group]').count() == 24, sheet.locator('[data-look-icon]').count())
        sheet.locator('[data-look-icon=shopping-cart]').click()
        pg.wait_for_timeout(400)
        shot('5icon')
        sheet.locator('[data-look-done]').click()
        sheet.wait_for(state='detached')
        pg.locator('form .save button.main').click()
        pg.locator('form .save').wait_for(state='detached')
        pg.evaluate("location.hash='#/categories'")
        cat.locator('.badge.c3[data-own]').wait_for()
        ok(f'{size}: a category shows the chosen icon and colour', True)
        pg.evaluate("location.hash='#/entries'")
        pg.locator('[data-own]').first.wait_for()
        ok(f'{size}: entries of that category show it too', True)
        pg.evaluate(f"location.hash='#/account/{cid}/edit'")
        pg.locator('[data-look-open]').click()
        sheet.locator('[data-look-reset]').click()
        ok(f'{size}: Choose from the name goes back to the automatic icon', sheet.locator('[data-own]').count() == 0)
        ok(f'{size}: no errors on the page', not errors, errors[:3])
        pg.close()
    b.close()
print(f'\n{good + bad} checks, {good} passed, {bad} failed')
sys.exit(1 if bad else 0)
