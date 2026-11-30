"""Reads the Companion's QR through the app's own camera screen. The camera picture is a video made from that QR.
   The QR is shown small, tilted and slightly blurred. This is not a real phone camera. Needs ffmpeg and Pillow."""
import subprocess
from PIL import Image, ImageFilter
from common import *

work = tempfile.mkdtemp(prefix='nsb-scan-')
profiles, errors = Profiles(), []
phone_site, pc_site = Site(APP), Site(COMPANION)
FFMPEG = shutil.which('ffmpeg') or os.path.expandvars(r'%LOCALAPPDATA%\Programs\ffmpeg\bin\ffmpeg.exe')
with sync_playwright() as p:
    try:
        b = p.chromium.launch(channel='msedge')
        pc = b.new_page(viewport={'width': 1366, 'height': 900})
        pc.goto(pc_site.url('/'))
        pc.click('button:has-text("Connect to NSBudget")')
        pc.wait_for_selector('.qr')
        pc.locator('.qr').screenshot(path=work + '/qr.png')
        for size, turn, blur in ((420, 0, 0), (330, 8, 0.8), (300, -14, 1.0)):
            frame = Image.new('RGB', (1280, 720), '#6b7280')
            q = Image.open(work + '/qr.png').convert('RGB').resize((size, size), Image.LANCZOS).rotate(turn, expand=True, fillcolor='#6b7280')
            frame.paste(q, (480, 130))
            frame.filter(ImageFilter.GaussianBlur(blur)).save(work + '/f.png')
            video = work + '/v%d.y4m' % size
            subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-loop', '1', '-i', work + '/f.png', '-t', '2', '-r', '10', '-pix_fmt', 'yuv420p', video], check=True)
            c = p.chromium.launch_persistent_context(profiles.get('s%d' % size), channel='chrome', permissions=['camera'], no_viewport=True,
                                                     args=['--app=' + phone_site.url('/app/'), '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=' + video])
            pg = c.pages[0] if c.pages else c.wait_for_event('page')
            watch(pg, errors)
            pg.wait_for_selector('[data-total]')
            pg.click('button:has-text("Open Companion")')
            t = time.time()
            pg.click("button:has-text(\"Scan the Companion's code\")")
            try:
                pg.wait_for_selector('[data-code=out]', timeout=12000)
                good = True
            except Exception:
                good = False
            took = time.time() - t
            off = not pg.query_selector('video')
            ok('the camera screen reads the QR (%d px, turned %d degrees, blur %.1f) and then closes the camera' % (size, turn, blur), good and off, '%.1f s' % took)
            c.close()
        c = p.chromium.launch(channel='chrome')
        x = c.new_context()
        pg = x.new_page()
        pg.goto(pc_site.url('/'))
        pg.evaluate("navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('no','NotAllowedError')};0")
        pg.click('button:has-text("Connect to NSBudget")')
        pg.click("button:has-text(\"Scan the phone's code\")")
        pg.wait_for_selector('text=The camera is not allowed')
        ok('if the camera is refused, the code can still be pasted', bool(pg.query_selector('[data-code=in]')))
        ok('no errors in the pages', not errors, errors[:3])
    except Exception as ex:
        ok('the test ran to the end', False, str(ex)[:400])
    finally:
        phone_site.stop(); pc_site.stop(); profiles.clean(); shutil.rmtree(work, ignore_errors=True)
finish()
