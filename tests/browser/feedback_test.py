"""Helper question on Home and More › Recommend NSBudget (11 Dec 2026). Made-up data; FormSubmit is a stand-in (nothing is sent).
Use: python -X utf8 feedback_test.py [folder for pictures]"""
import datetime as dt, json, os, sys
from flow import *
OUT = sys.argv[1] if len(sys.argv) > 1 else None
if OUT: os.makedirs(OUT, exist_ok=True)
FAKE_APP = "const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);"
ok = bad = 0
def check(what, cond):
    global ok, bad
    if cond: ok += 1
    else: bad += 1; print('FAIL', what)

def open_days(pg, site, days):
    """opens Home on `days` different days; the first day makes the budget"""
    for i in range(days):
        pg.clock.set_fixed_time(dt.datetime(2026, 12, 1 + i, 10, 0))
        if i == 0: pg.goto(site.url('/app/') + '#/')
        else: pg.reload()
        if i == 0:
            pg.click('[data-quick]'); pg.wait_for_selector('[data-net]')
        else:
            pg.wait_for_selector('[data-net]')
        pg.wait_for_timeout(3200)

with sync_playwright() as p:
    site = Site(APP); b = p.chromium.launch(channel='chrome')
    sent = []
    for path, W, sch in (('happy', 390, 'light'), ('not', 1366, 'dark')):
        c = b.new_context(viewport={'width': W, 'height': 860}, color_scheme=sch, accept_downloads=True)
        c.route('https://formsubmit.co/**', lambda r: (sent.append(r.request.post_data), r.fulfill(status=200, content_type='application/json', body='{"success":"true"}')))
        pg = c.new_page(); pg.add_init_script(FAKE_APP)
        if path == 'happy':   # a phone: the share menu gets the video file
            pg.add_init_script("navigator.canShare=d=>!!d;navigator.share=async d=>{const f=(d.files||[])[0];localStorage.setItem('t-shared',f?f.name+'|'+f.type+'|'+f.size:'text:'+d.text)}")
        else:                 # a computer without a share menu: the video is saved
            pg.add_init_script("delete Navigator.prototype.share;delete Navigator.prototype.canShare")
        open_days(pg, site, 4)
        check(path + ': not asked after 4 days', pg.locator('dialog[data-helper-ask]').count() == 0)
        open_days_more = 1
        pg.clock.set_fixed_time(dt.datetime(2026, 12, 5, 10, 0)); pg.reload(); pg.wait_for_selector('[data-net]')
        d = pg.locator('dialog[data-helper-ask="ask"]'); d.wait_for(timeout=8000)
        r = pg.evaluate("(()=>{const d=document.querySelector('dialog[data-helper-ask]').getBoundingClientRect();return {w:Math.round(d.width),h:Math.round(d.height),iw:innerWidth,ih:innerHeight}})()")
        check(path + ': full screen ' + json.dumps(r), abs(r['w'] - r['iw']) <= 1 and abs(r['h'] - r['ih']) <= 1)
        if OUT: pg.screenshot(path=f'{OUT}/{path}-1-ask-{W}.png')
        pg.click('[data-mood="love"]' if path == 'happy' else '[data-mood="not"]')
        if path == 'happy':
            pg.wait_for_selector('dialog[data-helper-ask="happy"] [data-share-video]')
            if OUT: pg.screenshot(path=f'{OUT}/{path}-2-share-{W}.png')
            pg.click('[data-share-video]')
            pg.wait_for_function("()=>localStorage.getItem('t-shared')", timeout=15000)
            got = pg.evaluate("localStorage.getItem('t-shared')")
            check('happy: share menu gets the 30-second video ' + got, got.startswith('NSBudget - Gullu and Nidhi.mp4|video/mp4|') and int(got.split('|')[2]) > 1_000_000)
            check('happy: question closed after sharing', pg.locator('dialog[data-helper-ask][open]').count() == 0)
        else:
            pg.wait_for_selector('[data-improve]')
            pg.click('[data-send-improve]')
            check('not: empty words refused', pg.locator('dialog .problem').count() == 1 and not sent)
            pg.fill('[data-improve]', 'Please add a dark blue theme and bigger buttons.')
            if OUT: pg.screenshot(path=f'{OUT}/{path}-2-improve-{W}.png')
            pg.click('[data-send-improve]')
            pg.wait_for_selector('dialog[data-helper-ask="thanks"]')
            body = json.loads(sent[-1]) if sent else {}
            check('not: sent words, answer, version only ' + json.dumps(body), body.get('what_to_improve', '').startswith('Please add') and body.get('answer') == 'not' and 'version' in body)
            check('not: no amounts in the message', '₹' not in (sent[-1] or '') and '50000' not in (sent[-1] or ''))
            if OUT: pg.screenshot(path=f'{OUT}/{path}-3-thanks-{W}.png')
            pg.click('dialog .main')
        # once per NSBudget ID: a later day asks nothing
        pg.clock.set_fixed_time(dt.datetime(2026, 12, 9, 10, 0)); pg.goto(site.url('/app/') + '#/'); pg.reload(); pg.wait_for_selector('[data-net]'); pg.wait_for_timeout(3500)
        check(path + ': asked only once', pg.locator('dialog[data-helper-ask]').count() == 0)
        # More › Recommend NSBudget
        visit(pg, '/recommend', 'main')
        pg.wait_for_selector('.recommend [data-share-video]')
        check(path + ': Recommend page has the video', pg.locator('.recommend video[src="share/nsbudget.mp4"]').count() == 1)
        check(path + ': link text has the address', 'budget.niveshsahayak.in' in pg.inner_text('.rec-text'))
        if path == 'not':
            with pg.expect_download(timeout=15000) as dl:
                pg.click('.recommend [data-share-video]')
            check('computer: the video is saved', dl.value.suggested_filename == 'NSBudget - Gullu and Nidhi.mp4')
        over = pg.evaluate('document.documentElement.scrollWidth-innerWidth')
        check(path + ': no sideways scroll', over <= 1)
        if OUT: pg.screenshot(path=f'{OUT}/{path}-4-recommend-{W}.png', full_page=True)
        visit(pg, '/more', 'main')
        check(path + ': More lists Recommend NSBudget', pg.locator('a[href="#/recommend"]').count() >= 1)
        c.close()
    # helper turned off: never asked
    c = b.new_context(viewport={'width': 390, 'height': 860}); pg = c.new_page(); pg.add_init_script(FAKE_APP)
    pg.add_init_script("try{localStorage.setItem('nsbudget-no-gullu','yes')}catch{}")
    open_days(pg, site, 6)
    check('helper off: never asked', pg.locator('dialog[data-helper-ask]').count() == 0)
    c.close(); b.close()
print('checks passed', ok, 'failed', bad)
