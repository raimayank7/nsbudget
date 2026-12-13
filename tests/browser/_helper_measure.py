"""Measures the Home helper on a phone with a 4x slower processor (owner 13 Dec 2026: before/after the helper rebuild).
   Reports: helper clips downloaded and their size in the first 30 s, video players on the page and how many have a file,
   video players playing at once, time until Home shows, and frames that took over 50 ms while the helper rests and talks.
   Use: python -X utf8 _helper_measure.py <label> [nidhi|gullu]"""
import sys, json
from flow import *
LABEL = sys.argv[1]
WHO = sys.argv[2] if len(sys.argv) > 2 else 'nidhi'
site = Site(APP)
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    c = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, color_scheme='dark',
                      user_agent='Mozilla/5.0 (Linux; Android 15; SM-A155F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36')
    pg = c.new_page()
    cdp = c.new_cdp_session(pg)
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    cdp.send('Network.enable')
    vids = {}
    cdp.on('Network.responseReceived', lambda e: vids.__setitem__(e['requestId'], e['response']['url']) if '/helpers/video/' in e['response']['url'] else None)
    size = {}
    cdp.on('Network.loadingFinished', lambda e: size.__setitem__(e['requestId'], e['encodedDataLength']) if e['requestId'] in vids else None)
    pg.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);localStorage.setItem('nsbudget-helper','%s')" % WHO)
    pg.goto(site.url('/app/'))
    pg.click('[data-quick]')
    t0 = pg.evaluate('performance.now()')
    pg.wait_for_selector('[data-net]')
    res['home shows (ms)'] = round(pg.evaluate('performance.now()') - t0)
    # long frames while the helper rests (first 15 s) and then talks (tap the helper: the bubble speaks)
    pg.evaluate("""window.__jank=[];(()=>{let last=performance.now();const f=t=>{if(t-last>50)window.__jank.push(Math.round(t-last));last=t;requestAnimationFrame(f)};requestAnimationFrame(f)})()""")
    pg.wait_for_timeout(15000)
    try:
        pg.locator('.home-head [data-buddy] .buddy-button, .home-head .buddy-button').first.click(timeout=3000)
    except Exception:
        pass
    pg.wait_for_timeout(15000)
    j = pg.evaluate('window.__jank')
    res['frames over 50 ms in 30 s'] = len(j)
    res['worst frame (ms)'] = max(j) if j else 0
    st = pg.evaluate("""(()=>{const v=[...document.querySelectorAll('video')];return {players:v.length,withFile:v.filter(x=>x.getAttribute('src')).length,playing:v.filter(x=>!x.paused&&x.readyState>2).length}})()""")
    res['video players on the page'] = st['players']
    res['players with a file'] = st['withFile']
    res['players playing at once'] = st['playing']
    names = sorted({u.split('/')[-1].split('?')[0] for u in vids.values()})
    res['clips downloaded'] = len(names)
    res['clip data (KB)'] = round(sum(size.values()) / 1024)
    res['clips'] = names
    b.close()
site.stop()
print(LABEL, json.dumps(res, indent=1))
