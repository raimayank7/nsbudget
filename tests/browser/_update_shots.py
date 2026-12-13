"""Pictures of About › Check for updates: up to date, then a new version found. Use: python -X utf8 _update_shots.py <out>"""
import hashlib, sys, tempfile
from flow import *
OUT = sys.argv[1]
errors, profiles = [], Profiles()
v1 = tempfile.mkdtemp(prefix='nsb-upd-') + '/site'
shutil.copytree(APP, v1)
site = Site(v1)
with sync_playwright() as p:
    c, pg = installed(p, profiles, 'a', site.url('/app/'), 'chrome', errors)
    pg.click('[data-quick]'); pg.wait_for_selector('[data-net]')
    visit(pg, '/settings/about', '[data-check-now]'); pg.wait_for_timeout(1500)
    pg.click('[data-check-now]'); pg.wait_for_selector('[data-check-result]', timeout=30000)
    pg.locator('[data-check-update]').scroll_into_view_if_needed()
    pg.locator('section[aria-labelledby=s5]').screenshot(path=OUT + '/about-uptodate.png')
    ver = pg.evaluate("document.querySelector('[data-offline]').dataset.offline")
    f = next(x for x in os.listdir(v1 + '/app/assets') if x.startswith('App-'))
    sw = open(v1 + '/app/sw.js', encoding='utf-8').read(); body = open(v1 + '/app/assets/' + f, 'rb').read(); old = hashlib.sha256(body).hexdigest()
    body += b'\n// two\n'; open(v1 + '/app/assets/' + f, 'wb').write(body)
    open(v1 + '/app/sw.js', 'w', encoding='utf-8').write(sw.replace(old, hashlib.sha256(body).hexdigest()).replace(ver, 'aaaabbbbcccc'))
    pg.click('[data-check-now]'); pg.wait_for_selector('[data-update-found]', timeout=60000)
    pg.locator('section[aria-labelledby=s5]').screenshot(path=OUT + '/about-found.png')
    c.close()
site.stop()
print('done', errors[:2])
