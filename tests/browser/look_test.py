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
ImageDraw.Draw(logo).ellipse((200, 190, 320, 310), fill='#0a7d3c')   # the symbol
ImageDraw.Draw(logo).rounded_rectangle((350, 215, 700, 285), 20, fill='#b3261e')   # the written name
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

        place = sheet.locator('[data-look-place]')

        def load(nm, mime, data):
            pg.locator('[data-look-file]').set_input_files({'name': nm, 'mimeType': mime, 'buffer': data})
            place.wait_for()
            pg.wait_for_timeout(120)

        def use(nm='', mime='', data=b''):
            if nm:
                load(nm, mime, data)
            sheet.locator('[data-look-use]').click()
            place.wait_for(state='detached')
            return sheet.locator('.look-now [data-own]').get_attribute('class')

        # colours of the saved picture at places given as parts of its width and height
        colours = lambda *at: pg.evaluate("""async at=>{const i=document.querySelector('.look-now img');await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;
            const g=c.getContext('2d');g.drawImage(i,0,0);return [[c.width,c.height],...at.map(([x,y])=>{const [r,g2,b]=g.getImageData(Math.floor(x*(c.width-1)),Math.floor(y*(c.height-1)),1,1).data;return r+g2+b>680?'white':r+g2+b<200&&g2<70?'dark':g2>r&&g2>b?'green':r>g2+60?'red':'other'})]}""", list(at))
        load('logo.png', 'image/png', png(logo))
        fits = pg.evaluate("(()=>{const d=document.querySelector('dialog.look-sheet').getBoundingClientRect(),b=document.querySelector('[data-look-use]').getBoundingClientRect(),c=document.querySelector('[data-look-place] canvas').getBoundingClientRect();return b.bottom<=d.bottom+1&&c.width===c.height&&b.height>=34})()")
        ok(f'{size}: the zoom step fits, with a square box', fits)
        shot('3place')
        use()
        got = colours([.15, .5], [.7, .5], [.5, .2])
        ok(f'{size}: a wide logo starts whole in a square', got == [[144, 144], 'green', 'red', 'white'], got)
        load('logo.png', 'image/png', png(logo))
        zoom = place.locator('[data-look-zoom]')
        zoom.fill('58')
        cv = place.locator('canvas').bounding_box()
        for _ in range(6):   # drag to the right until the symbol is in the middle
            pg.mouse.move(cv['x'] + 30, cv['y'] + cv['height'] / 2)
            pg.mouse.down()
            pg.mouse.move(cv['x'] + cv['width'] - 30, cv['y'] + cv['height'] / 2, steps=4)
            pg.mouse.up()
        place.locator('canvas').focus()
        for _ in range(60):   # arrow keys bring it back to the middle of the symbol
            mid = pg.evaluate("(()=>{const c=document.querySelector('[data-look-place] canvas'),d=c.getContext('2d').getImageData(0,240,480,1).data;let a=-1,b=-1;for(let x=0;x<480;x++){if(d[x*4+1]>d[x*4]+40&&d[x*4+1]>d[x*4+2]+20){if(a<0)a=x;b=x}}return a<0?-1:(a+b)/2})()")
            if 225 <= mid <= 255:
                break
            pg.keyboard.press('ArrowLeft' if mid > 240 else 'ArrowRight')
            pg.wait_for_timeout(15)
        shot('3zoomed')
        use()
        got = colours([.5, .5], [.02, .02], [.98, .98])
        ok(f'{size}: zooming and moving keeps only the symbol', got == [[144, 144], 'green', 'white', 'white'], got)
        use('white.png', 'image/png', png(white))
        got = colours([.02, .02], [.5, .5])
        ok(f'{size}: a white logo gets a dark background', got[1:] == ['dark', 'white'], got)
        use('photo.jpg', 'image/jpeg', png(photo, 'JPEG'))
        ok(f'{size}: a photo is saved small', len(src()) < 60000, len(src()))
        use('mark.svg', 'image/svg+xml', svg)
        ok(f'{size}: an SVG becomes a plain picture and runs no code', src().startswith('data:image/') and 'svg' not in src()[:20] and not pg.evaluate('window.hacked'))
        was = src()
        load('logo.png', 'image/png', png(logo))
        place.get_by_role('button', name='Cancel').click()
        ok(f'{size}: Cancel keeps the earlier picture', src() == was)
        pg.locator('[data-look-file]').set_input_files({'name': 'x.png', 'mimeType': 'image/png', 'buffer': b'not a picture'})
        sheet.locator('[role=alert], .problem').first.wait_for()
        ok(f'{size}: a file that is not a picture gives a clear message', 'could not be read' in sheet.inner_text())
        use('logo2.png', 'image/png', png(logo))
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
