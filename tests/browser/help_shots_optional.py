"""Help pictures of the optional features (2 Jan 2027). Runs the made-up data of the four optional-feature tests on a phone screen and
   saves clean pictures into public/app/help-shots/opt-<name>.webp. Use: python -X utf8 help_shots_optional.py [notes|tools|tools2|tools3]
   (env NSB_DIST = the built site, as for the tests). Run again after one of these screens changes."""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'app', 'help-shots')
SHOT = '''
def shot(pg, name):
    from PIL import Image
    name = name.replace('phone-', '')
    if name not in WANT: return
    if name == 'meter': pg.reload(); pg.wait_for_selector('main h1')   # the test has just typed a wrong reading
    pg.wait_for_timeout(700)
    pg.evaluate("window.scrollTo(0, 0); document.querySelectorAll('.toast, .buddy, .update-note, [data-quip]').forEach(e => e.style.visibility = 'hidden')")
    pg.wait_for_timeout(200)
    raw = os.path.join(OUT, 'opt-' + name + '.png')
    pg.screenshot(path=raw)
    im = Image.open(raw); im.resize((360, round(im.height * 360 / im.width)), Image.LANCZOS).save(raw[:-4] + '.webp', 'WEBP', quality=80)
    os.remove(raw); print('wrote opt-' + name)
'''
WANT = {'settings', 'notes', 'register', 'cash', 'insurance', 'wishlist', 'shagun', 'warranty', 'staff', 'rent', 'vehicle', 'pocket', 'committee', 'gas', 'meter', 'lent', 'event', 'medicine'}
ADD = {  # a screen the tests pass through without a picture: after this line, take one
    'tools2': [("visit(pg, '/warranty', '[data-warranty=Fridge]')", 'warranty')],
    'tools3': [("flat(pg, tag, 'gas cylinder')", 'gas'), ("visit(pg, '/lent', '[data-lent-back=Ladder]')", 'lent'), ("flat(pg, tag, 'medicine refills')", 'medicine'), ("visit(pg, '/settings/tools', '[data-optional]')", 'settings')],
}
for part in sys.argv[1:] or ['notes', 'tools', 'tools2', 'tools3']:
    src = open(os.path.join(HERE, part + '_test.py'), encoding='utf-8').read()
    a = src.index('def shot('); b = re.search(r'\n(?=\S)', src[a:]).start() + a
    src = src[:a] + SHOT.strip('\n') + src[b:]
    for line, name in ADD.get(part, []):
        i = src.index(line); ind = re.search(r'[ ]*$', src[:i]).group(); j = i + len(line)
        src = src[:j] + '\n' + ind + f"shot(pg, 'phone-{name}')" + src[j:]
    src, n = re.subn(r', \(1366, ?\d+\)\)', ',)', src)
    assert n, 'the list of screen sizes was not found in ' + part
    src = src.replace("new_context(viewport=", "new_context(device_scale_factor=2, color_scheme='light', locale='en-IN', viewport=")
    sys.argv = [part, 'x']
    exec(compile(src, part, 'exec'), {'__name__': '__main__', '__file__': os.path.join(HERE, part + '_test.py'), 'OUT': OUT, 'WANT': WANT, 'os': os})
