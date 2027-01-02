"""Brings NSBudget's offers up to date with the one sponsor list all our sites use (share.groupchaton.com/promos.json).
Owner 2 Jan 2027: "look for more sponsor cards and make sure it gets updated with the latest changes". Runs by itself once a day
(.github/workflows/offers.yml); by hand: python -X utf8 scripts/sync_offers.py [--check]   (--check changes nothing, exit 1 = out of date)

Writes src/data/offers.json and public/app/offers/<id>.webp, so offers stay part of the app: showing one asks no other website for
anything. Only offers that fit a money app pass (fits() below): UPI apps, bank accounts and Airtel; never loans, lending, credit
cards, pay later or betting, as the privacy page and the Offers page promise. What our own page about each offer says
(promo.niveshsahayak.in/offers/...: what it is, benefits, fees, conditions, steps, points to check) goes into src/data/offerinfo.json,
so NSBudget shows it on a screen of its own (More › Offers › the offer) and only the last button leaves the app.
If the list cannot be read or looks wrong, nothing is changed."""
import io, json, os, re, sys, urllib.request
from html.parser import HTMLParser
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DATA = os.path.join(ROOT, 'src', 'data', 'offers.json')
INFO = os.path.join(ROOT, 'src', 'data', 'offerinfo.json')
PICS = os.path.join(ROOT, 'public', 'app', 'offers')
LIST = 'https://share.groupchaton.com/promos.json'
PAGE = 'https://promo.niveshsahayak.in/offers/'
HOSTS = ('https://share.groupchaton.com/', 'https://blogger.googleusercontent.com/')
OWN = {'nsbiz', 'designs', 'deskorg'}   # our own products' pictures, kept in the same folder

NEVER = re.compile(r'\bloans?\b|\blend|credit[\s-]*card|\bborrow|pay[\s-]+in[\s-]+(3|three)|pay[\s-]*later|bnpl|overdraft|three parts|\bbet(ting)?\b|gambl|casino|satta|lottery|rummy|\bpoker\b|kreditbee|shriram|banksathi|crypto|trading', re.I)
KINDS = [   # the first that matches; an offer that matches none is left out
    ('airtel', re.compile(r'^airtel-(?!payments-bank)')),
    ('bank', re.compile(r'savings account|payments bank|zero balance account|bank account', re.I)),
    ('upi', re.compile(r'\bUPI\b|google pay|digital payments', re.I)),
]


def get(url, most):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (offer list update)'})
    with urllib.request.urlopen(req, timeout=40) as r:
        b = r.read(most + 1)
    if len(b) > most:
        raise ValueError('too big: ' + url)
    return b


def words(s):
    """The list is written in the owner's own voice; in the app the same facts are said plainly."""
    s = re.sub(r'I use \w+ for all my payments\. ', '', str(s or ''))
    s = re.sub(r'\bmy (referral )?link\b', 'this link', s)
    s = s.replace('check the offer page', 'check the details')   # the details are on the same screen here
    return s.replace('you’re', 'you are').replace('’', "'").replace(' & ', ' and ').strip()


def fits(c):
    """The kind of an offer that may be shown in a money app, or '' when it must stay out."""
    href = c.get('href', '')
    if c.get('own') or not href.startswith(PAGE) or not c.get('imgs'):
        return ''
    oid = href[len(PAGE):].strip('/')
    if not re.fullmatch(r'[a-z0-9-]{2,40}', oid) or oid in OWN:   # an id of ours would write over our own product's picture
        return ''
    text = ' '.join([oid, c.get('title', ''), c.get('line', ''), c.get('small', '')])
    if NEVER.search(text + ' ' + c.get('cta', '')):
        return ''
    return next((k for k, r in KINDS if r.search(oid if k == 'airtel' else text)), '')


class Page(HTMLParser):
    """The words of one offer page, by heading. Only plain text is taken: no links, no code."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts, self.head, self.buf, self.on, self.stack = {}, '', None, False, []

    def handle_starttag(self, tag, attrs):
        cls = dict(attrs).get('class') or ''
        if 'of-page' in cls.split():
            self.on = True
        if not self.on:
            return
        if tag in ('h2', 'p', 'li', 'summary'):
            self.flush(); self.buf = (tag, cls, [])

    def handle_endtag(self, tag):
        if self.buf and tag == self.buf[0]:
            self.flush()

    def handle_data(self, data):
        if self.buf:
            self.buf[2].append(data)

    def flush(self):
        if not self.buf:
            return
        tag, cls, words_ = self.buf; self.buf = None
        t = re.sub(r'\s+', ' ', ''.join(words_)).strip()
        if tag == 'h2':
            self.head = t
        elif t:
            self.parts.setdefault(self.head, []).append((tag, cls, t))


HEADS = {'what': 'What it is', 'who': 'Who it suits', 'get': 'What you get', 'fees': 'Fees and charges', 'apply': 'Who can apply', 'steps': 'How to apply', 'check': 'Points to check before you sign up'}


def details(page):
    """What the offer page says, or None when the page does not look as expected."""
    p = Page(); p.feed(page); p.close()
    d = {k: [words(t) for tag, _, t in p.parts.get(h, []) if tag in ('p', 'li')] for k, h in HEADS.items()}
    qa = [(tag, words(t)) for tag, _, t in p.parts.get('Questions', [])]
    d['faq'] = [[qa[i][1], qa[i + 1][1]] for i in range(len(qa) - 1) if qa[i][0] == 'summary' and qa[i + 1][0] == 'p']
    top = p.parts.get('', [])
    d['by'] = next((t for _, c, t in top if 'of-prov' in c), '')
    d['code'] = next((m[1] for _, _, t in top for m in [re.search(r'referral code:? ([A-Za-z0-9]{4,14})\b', t, re.I)] if m), '')
    d['risk'] = next((t for _, c, t in top if 'of-risk' in c), '')
    m = re.search(r'Checked on (\d{1,2} \w+ \d{4})', ' '.join(t for _, _, t in p.parts.get('Where these facts come from', [])))
    d['checked'] = m[1] if m else ''
    if re.search(r'<[a-z]', json.dumps(d), re.I):   # something that looks like code: the tests would refuse it
        return None
    return d if d['what'] and d['fees'] and d['check'] and d['by'] and d['checked'] else None


def choose(cards):
    out = []
    for c in cards:
        try:   # one badly made card is left out, it does not stop the others
            kind = fits(c)
            src = next((u for u in c.get('imgs', []) if u.startswith(HOSTS)), '')
            if not kind or not src or not re.match(r'https://[a-z0-9.-]+/', c.get('go', '')):
                continue
            o = {'id': c['href'][len(PAGE):].strip('/'), 'kind': kind, 'href': c['go'], 'title': words(c.get('title'))[:80], 'line': words(c.get('line'))[:320],
                 'cta': words(c.get('cta'))[:40], 'small': words(c.get('small'))[:140], 'src': src}
        except (AttributeError, KeyError, TypeError):
            print('A card in the list is not made as expected; left out.')
            continue
        if o['title'] and o['line'] and o['cta'] and o['id'] not in [x['id'] for x in out]:
            out.append(o)
    return out


def main():
    cards = json.loads(get(LIST, 2_000_000))['promos']
    new = choose(cards)
    if len(new) < 3:
        sys.exit(f'Only {len(new)} offers fit; the list looks wrong, so nothing was changed.')
    old = {o['id']: o for o in json.load(open(DATA, encoding='utf-8'))} if os.path.exists(DATA) else {}
    had = json.load(open(INFO, encoding='utf-8')) if os.path.exists(INFO) else {}
    info = {}
    for o in list(new):
        try:
            d = details(get(PAGE + o['id'] + '/', 2_000_000).decode('utf-8'))
        except (OSError, ValueError) as e:
            print(o['id'], 'page could not be read:', e); d = None
        d = d or had.get(o['id'])   # a page that cannot be read today keeps what it said before
        if d:
            info[o['id']] = d
        else:
            print(o['id'], 'left out: no page with its fees and conditions'); new.remove(o)
    if len(new) < 3:
        sys.exit('Too few offers have a page that can be read, so nothing was changed.')
    made = {}
    for o in list(new):
        was = old.get(o['id'])
        if was and was.get('src') == o['src'] and os.path.exists(os.path.join(PICS, o['id'] + '.webp')):
            o['w'], o['h'] = was['w'], was['h']
            continue
        try:
            im = Image.open(io.BytesIO(get(o['src'], 6_000_000)), formats=('JPEG', 'PNG', 'WEBP', 'GIF'))
            if 'A' in im.getbands() or 'transparency' in im.info:   # see-through pictures turned black once (Airtel Postpaid)
                im = im.convert('RGBA'); back = Image.new('RGBA', im.size, '#fff'); back.alpha_composite(im); im = back
            im = im.convert('RGB')
            im.thumbnail((720, 720))
            b = io.BytesIO(); im.save(b, 'WEBP', quality=80, method=6)
        except Exception as e:   # one broken picture must not stop every later update
            print(o['id'], 'picture could not be used:', e)
            if was and os.path.exists(os.path.join(PICS, o['id'] + '.webp')):
                o['src'], o['w'], o['h'] = was['src'], was['w'], was['h']
            else:
                new.remove(o); info.pop(o['id'], None)
            continue
        o['w'], o['h'] = im.size
        made[o['id']] = b.getvalue()
    if len(new) < 3:
        sys.exit('Too few offers have a usable picture, so nothing was changed.')
    # Receive money and Bills each show a partner tip, and the browser tests expect them: a list that lost a whole kind is not
    # published by itself (it would stay on main failing its tests, and hold back every later release).
    lost = {'upi', 'bank', 'airtel'} - {o['kind'] for o in new}
    if lost:
        sys.exit('No ' + ', '.join(sorted(lost)) + ' offer is left, so nothing was changed.')
    text = json.dumps(new, ensure_ascii=False, indent=1) + '\n'
    now = open(DATA, encoding='utf-8').read() if os.path.exists(DATA) else ''
    gone = [f for f in os.listdir(PICS) if f.endswith('.webp') and f[:-5] not in OWN | {o['id'] for o in new}]
    itext = json.dumps(info, ensure_ascii=False, indent=1) + '\n'
    inow = open(INFO, encoding='utf-8').read() if os.path.exists(INFO) else ''
    if text == now and itext == inow and not made and not gone:
        print(f'Offers are up to date ({len(new)}).'); return
    print('Offers:', ', '.join(f"{o['id']} ({o['kind']})" for o in new))
    print('Added:', sorted(set(o['id'] for o in new) - set(old)) or 'none', ' Removed:', sorted(set(old) - set(o['id'] for o in new)) or 'none', ' New pictures:', sorted(made) or 'none')
    if '--check' in sys.argv:
        sys.exit(1)
    for i, b in made.items():
        open(os.path.join(PICS, i + '.webp'), 'wb').write(b)
    for f in gone:
        os.remove(os.path.join(PICS, f))
    open(DATA, 'w', encoding='utf-8', newline='\n').write(text)
    open(INFO, 'w', encoding='utf-8', newline='\n').write(itext)


if __name__ == '__main__':
    main()
