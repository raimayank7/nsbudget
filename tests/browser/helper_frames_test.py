"""The helper is one canvas and never blank, see-through or doubled (owner 13 Dec 2026: one-canvas helper, helperStage.ts).
   Watches the Home helper about ten times a second through greeting, resting, talking and pose changes, in Chrome (canvas inside
   the SVG) and WebKit (canvas over the SVG), for Gullu and Nidhi, and records:
   - layers: the helper must be exactly one canvas, with no other picture, video or canvas showing;
   - blank or see-through: the figure's drawn area must never fall below 60% of its usual size.
   Use: python -X utf8 helper_frames_test.py [seconds per helper]"""
import sys, statistics
from flow import *
SECS = int(sys.argv[1]) if len(sys.argv) > 1 else 30
site = Site(APP)
errors = []
SAMPLE = """(()=>{const svg=document.querySelector('.home-head svg.helper');if(!svg)return null;
  const host=svg.parentElement;const cs=[...svg.querySelectorAll('canvas[data-stage]'),...host.querySelectorAll(':scope>canvas[data-stage]')];
  const vis=e=>{const s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity>0.02&&e.getAttribute('opacity')!=='0'};
  const pics=[...svg.querySelectorAll('image')].filter(vis).length;
  const vids=[...svg.querySelectorAll('video'),...host.querySelectorAll('video')].filter(v=>v.offsetWidth>4).length;
  /* a canvas counts as a layer only when something is drawn on it */
  let drawn=0,fill=0;for(const c of cs){const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let f=0;for(let k=3;k<d.length;k+=16)if(d[k]>60)f++;if(f>0){drawn++;fill=f/(c.width*c.height/4)}}
  /* the figure reaches the bottom of its frame (its feet stand at about 117 of 120): nothing is cut off */
  let low=0;for(const c of cs){if(c.width!==c.height)low=-1;else{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let y=c.height-1;y>=0&&!low;y--)for(let k=0;k<c.width;k++)if(d[(y*c.width+k)*4+3]>60){low=y*120/c.height;break}}}
  return {layers:drawn+pics+vids,filled:fill,hold:!drawn&&pics===1,low}})()"""
with sync_playwright() as p:
    for engine in ('chromium', 'webkit'):
        b = p.chromium.launch(channel='chrome') if engine == 'chromium' else p.webkit.launch()
        for who in ('gullu', 'nidhi'):
            c = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, color_scheme='dark', is_mobile=engine == 'chromium', has_touch=True)
            pg = c.new_page()
            watch(pg, errors)
            pg.add_init_script("const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true}:m(q);localStorage.setItem('nsbudget-helper','%s')" % who)
            pg.goto(site.url('/app/'))
            pg.click('[data-quick]')
            pg.wait_for_selector('[data-net]')
            js(pg, "document.querySelector('.home-head svg.helper')?.dataset.art==='1'", timeout=20000)
            samples = []
            t_end = SECS * 1000
            t = 0
            while t < t_end:
                if t in (6000, 18000):
                    # the helper talks (a tap opens its bubble), then something else happens
                    try:
                        pg.locator('.home-head .buddy-button').first.click(timeout=2000)
                    except Exception:
                        pass
                s = pg.evaluate(SAMPLE)
                if s:
                    samples.append(s)
                pg.wait_for_timeout(100)
                t += 100
            fills = [s['filled'] for s in samples if s['layers'] == 1 and not s['hold']]
            usual = statistics.median(fills) if fills else 0
            extra = [s for s in samples if s['layers'] != 1]
            thin = [round(s['filled'] / usual, 2) for s in samples if usual and not s['hold'] and s['filled'] < usual * 0.6]
            name = f'{engine} {who}'
            cut = [round(s['low']) for s in samples if s['layers'] == 1 and not s['hold'] and s['low'] < 100]
            ok(f'{name}: the whole figure is drawn, down to the feet (square canvas, nothing cut off)', not cut, cut[:5])
            ok(f'{name}: the helper is always exactly one canvas ({len(samples)} moments watched)', len(samples) > SECS * 5 and not extra, extra[:3])
            ok(f'{name}: never blank or see-through (always at least 60% of its usual size)', usual > 0.05 and not thin, (usual, thin[:5]))
            c.close()
        b.close()
site.stop()
real = [e for e in errors if 'favicon' not in e and 'interactive-widget' not in e]
ok('no errors on the page', not real, real[:4])
finish()
