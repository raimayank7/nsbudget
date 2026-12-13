"""The home page shows the install video for the visitor's device and browser (owner, 13 Dec 2026). Nothing is loaded from YouTube
or Google until the visitor taps play; then the video loads from youtube-nocookie.com.  Use: python -X utf8 install_video_test.py"""
from flow import *

AND = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) %s Mobile Safari/537.36'
IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) %s Mobile/15E148 Safari/604.1'
WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) %s'
MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15'
CASES = [
    ('Chrome on Android', AND % 'Chrome/143.0.0.0', False, True, 'and-chrome'),
    ('Brave on Android', AND % 'Chrome/143.0.0.0', True, True, 'and-brave'),
    ('Edge on Android', AND % 'Chrome/143.0.0.0 EdgA/143.0.0.0', False, True, 'and-edge'),
    ('Samsung Internet', AND % 'SamsungBrowser/28.0 Chrome/130.0.0.0', False, True, 'and-samsung'),
    ('Firefox on Android', 'Mozilla/5.0 (Android 15; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0', False, True, 'and-firefox'),
    ('DuckDuckGo on Android', AND % 'Chrome/143.0.0.0 DuckDuckGo/5', False, True, 'and-cannot'),
    ('Instagram on Android', 'Mozilla/5.0 (Linux; Android 15; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 Instagram 400.0', False, True, 'and-cannot'),
    ('Safari on iPhone', IOS % 'Version/18.6', False, True, 'ios-safari'),
    ('Chrome on iPhone', IOS % 'CriOS/143.0.0.0', False, True, 'ios-other'),
    ('Chrome on Windows', WIN % 'Chrome/143.0.0.0 Safari/537.36', False, False, 'pc-chrome'),
    ('Edge on Windows', WIN % 'Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0', False, False, 'pc-edge'),
    ('Brave on Windows', WIN % 'Chrome/143.0.0.0 Safari/537.36', True, False, 'pc-brave'),
    ('Firefox on Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0', False, False, 'pc-cannot'),
    ('Safari on a Mac', MAC, False, False, 'pc-cannot'),
    ('Opera on Windows', WIN % 'Chrome/143.0.0.0 Safari/537.36 OPR/120.0.0.0', False, False, ''),
]
BRAVE = "Object.defineProperty(navigator,'brave',{value:{isBrave:()=>Promise.resolve(true)}})"
errors = []
site = Site(APP)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for name, ua, brave, phone, want in CASES:
        c = b.new_context(user_agent=ua, viewport={'width': 375, 'height': 800} if phone else {'width': 1280, 'height': 800}, is_mobile=phone, has_touch=phone)
        pg = c.new_page()
        watch(pg, errors)
        outside = []
        pg.on('request', lambda r: outside.append(r.url) if any(h in r.url for h in ('youtube', 'ytimg', 'google', 'doubleclick')) else None)
        if brave:
            pg.add_init_script(BRAVE)
        pg.goto(site.url('/'))
        pg.wait_for_selector('[data-install-video]:not([hidden])', timeout=10000)
        pg.wait_for_timeout(500)
        got = pg.get_attribute('[data-install-video]', 'data-key') or ''
        ok('%s gets %s' % (name, want or 'only the link to all videos'), got == want, got)
        ok('%s: nothing from YouTube or Google before a tap' % name, not outside, outside[:3])
        if want and name in ('Samsung Internet', 'Chrome on Windows'):
            pg.locator('[data-install-video]').scroll_into_view_if_needed()
            ok('%s: no sideways scroll' % name, pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
            pg.click('[data-install-video] .play')
            pg.wait_for_selector('[data-install-video] iframe')
            src = pg.get_attribute('[data-install-video] iframe', 'src')
            ok('%s: tapping play loads the video from youtube-nocookie.com' % name, src.startswith('https://www.youtube-nocookie.com/embed/') and 'autoplay=1' in src, src)
            pg.wait_for_timeout(1500)
            ok('%s: the page allows the YouTube frame' % name, not [e for e in errors if 'frame' in e.lower() and 'content security' in e.lower()], errors[:2])
        c.close()
    c = b.new_context(viewport={'width': 320, 'height': 700}, user_agent=AND % 'Chrome/143.0.0.0', is_mobile=True, has_touch=True)
    pg = c.new_page()
    pg.goto(site.url('/'))
    pg.wait_for_selector('[data-install-video]:not([hidden])')
    ok('320 px phone: the video card fits', pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector('[data-install-video] .play').getBoundingClientRect().right <= innerWidth"))
    c.close()
    b.close()
real = [e for e in errors if 'youtube' not in e.lower() and 'ERR_' not in e]
ok('no errors on the home page', not real, real[:4])
site.stop()
finish()
