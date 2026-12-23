"""The website pages in Hindi and Punjabi (review of 17 Dec 2026; owner: translations made with Gemini, then checked).
App screens stay English (owner rule: tools in English, reading material translated); only the website pages are translated:
the home page, privacy policy, terms of use, disclaimer, what's new and keyboard shortcuts. Help moved to help.niveshsahayak.in,
which has its own languages.

The text is in scripts/lang/<code>.json: one HTML part per piece of a page, with the same tags as the English. make_legal.py runs
this after writing the English pages. To change a translated page: change the English in make_legal.py or index.html, translate
the changed part again, check that its tags, links and numbers match the English, and put it in the json.

Writes public/<code>/index.html and public/<code>/<page>/index.html, adds hreflang and a language line to every version, and
writes public/sitemap.xml."""
import json, os, re, html as H

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
OUT = os.path.join(ROOT, 'public')
SITE = 'https://budget.niveshsahayak.in'
LANGS = {'hi': 'हिन्दी', 'pa': 'ਪੰਜਾਬੀ'}
PAGES = ['privacy-policy', 'terms-of-use', 'disclaimer', 'whats-new', 'keyboard-shortcuts']
UI = ['updated', 'home', 'help', 'whats-new', 'keyboard-shortcuts', 'privacy-policy', 'terms-of-use', 'disclaimer', 'more', 'rights', 'follow', 'read-in']
CREDIT = 'Designed &amp; Developed by: <a href="https://www.niveshsahayak.in/">Nivesh Sahayak</a>'


def load(code):
    d = json.load(open(os.path.join(HERE, 'lang', code + '.json'), encoding='utf-8'))
    ui = dict(zip(UI, re.findall(r'<p>(.*?)</p>', d['ui'])))
    return d, ui


def meta(d, slug):
    m = d[slug + '-meta']
    return re.search(r'<h1>(.*?)</h1>', m).group(1), [re.sub(r'<[^>]+>', '', x) for x in re.findall(r'<p>(.*?)</p>', m, re.S)]


def body(d, slug):
    n, out = 0, []
    while f'{slug}-{n}' in d:
        out.append(d[f'{slug}-{n}'])
        n += 1
    return '\n'.join(out)


def alternates(path):
    """hreflang links for one page; path is '' for the home page or '<slug>/'."""
    rows = [f'<link rel="alternate" hreflang="en" href="{SITE}/{path}">']
    rows += [f'<link rel="alternate" hreflang="{c}" href="{SITE}/{c}/{path}">' for c in LANGS]
    rows.append(f'<link rel="alternate" hreflang="x-default" href="{SITE}/{path}">')
    return '\n'.join(rows)


# Help in English lives on help.niveshsahayak.in (budget.niveshsahayak.in/help/ forwards there); the Hindi and Punjabi help pages
# stay here until that site builds its own language versions from them.
ENGLISH_HELP = 'https://help.niveshsahayak.in/nsbudget/help/'
# Hindi and Punjabi help also live on help.niveshsahayak.in since 17 Dec 2026 (ns-docs pull_external.py builds them from these pages);
# /<code>/help/ here keeps the text for it to read, but forwards visitors there and is left out of search, like /help/.
HELP_AT = {c: f'https://help.niveshsahayak.in/{c}/nsbudget/help/' for c in ('hi', 'pa')}


def help_alternates():
    rows = [f'<link rel="alternate" hreflang="en" href="{ENGLISH_HELP}">']
    rows += [f'<link rel="alternate" hreflang="{c}" href="{HELP_AT[c]}">' for c in LANGS]
    rows.append(f'<link rel="alternate" hreflang="x-default" href="{ENGLISH_HELP}">')
    return '\n'.join(rows)


def picker(here, hrefs, label):
    """The language line: English, हिन्दी, ਪੰਜਾਬੀ, the current one marked. hrefs: language code -> address of that version."""
    names = {'en': 'English', **LANGS}
    a = ' · '.join(f'<a href="{hrefs[c]}" hreflang="{c}" lang="{c}"' + (' aria-current="true"' if c == here else '') + f'>{n}</a>' for c, n in names.items())
    return f'<nav class="langs" aria-label="{label}">{a}</nav>'


def to_root(prefix, slug=''):
    return {'en': prefix + slug, **{c: prefix + c + '/' + slug for c in LANGS}}


def fix_links(s, up):
    """Links inside a translated page: pages that exist in this language stay as they are; the rest go to the English site."""
    def one(m):
        href = m.group(2)
        if re.match(r'(https?:|mailto:|#)', href):
            return m.group(0)
        to = re.match(r'(?:\.\./|\./)?([a-z-]+)/(#.*)?$', href)
        if to and to.group(1) in PAGES:
            return m.group(0)
        return m.group(1) + (up + re.sub(r'^\.\.?/', '', href) if href.startswith('../') or href.startswith('./') else href) + m.group(3)
    return re.sub(r'(href=")([^"]+)(")', one, s)


# ---------- legal and other pages ----------
src = open(os.path.join(HERE, 'make_legal.py'), encoding='utf-8').read()
ns = {'__file__': os.path.join(HERE, 'make_legal.py')}
exec(src[:src.index('\nSTYLE =')], ns)
STYLE = re.search(r"\nSTYLE = '''(.*?)'''", src, re.S).group(1).replace('url(../app/', 'url(../../app/')
DATE = ns['DATE']
STYLE += 'img{max-width:100%;height:auto}figure{margin:18px auto;max-width:300px}figure img{display:block;border-radius:18px;border:1px solid var(--thin)}figcaption{font-size:.92rem;color:var(--soft);margin-top:6px}\n'
STYLE += '.langs{display:flex;flex-wrap:wrap;gap:4px 14px;margin:12px 0 0;font-size:.95rem}.langs a{min-height:44px;display:inline-flex;align-items:center}.langs a[aria-current]{font-weight:700;color:var(--ink);text-decoration:none}\n'

for code in LANGS:
    d, ui = load(code)
    nav_links = [('../', ui['home']), (HELP_AT[code], ui['help']), ('../whats-new/', ui['whats-new']), ('../keyboard-shortcuts/', ui['keyboard-shortcuts']),
                 ('../privacy-policy/', ui['privacy-policy']), ('../terms-of-use/', ui['terms-of-use']), ('../disclaimer/', ui['disclaimer'])]
    for slug in PAGES + ['help']:
        title, (desc, *_) = meta(d, slug)
        here = ' aria-current="page"'
        nav = ''.join('<a href="%s"%s>%s</a>' % (h, here if h == '../' + slug + '/' else '', t) for h, t in nav_links)
        text = fix_links(body(d, slug), '../../').replace('src="../app/', 'src="../../app/')
        page = f'''<!doctype html>
<html lang="{code}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self' https://budget.niveshsahayak.in; font-src 'self'; script-src 'self' https://static.cloudflareinsights.com; connect-src https://cloudflareinsights.com; base-uri 'none'; form-action 'none'">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#05302b">
<title>{title} | NSBudget</title>
<meta name="description" content="{H.escape(desc, quote=True)}">
{'<meta http-equiv="refresh" content="0;url=' + HELP_AT[code] + '"><meta name="robots" content="noindex,follow">' if slug == 'help' else ''}<link rel="canonical" href="{HELP_AT[code] if slug == 'help' else SITE + '/' + code + '/' + slug + '/'}">
{alternates(slug + '/') if slug != 'help' else help_alternates()}
<meta property="og:type" content="website">
<meta property="og:site_name" content="NSBudget">
<meta property="og:locale" content="{code}_IN">
<meta property="og:title" content="{title} | NSBudget">
<meta property="og:description" content="{H.escape(desc, quote=True)}">
<meta property="og:url" content="{SITE}/{code}/{slug}/">
<meta property="og:image" content="{SITE}/app/shots/share.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../../app/icon-tab.png" type="image/png">
<style>{STYLE}</style>
</head>
<body>
<header class="top"><div class="wrap"><a href="../" aria-label="NSBudget"><img src="../../app/brand/mark-dark.webp" alt="" width="62" height="44"><img src="../../app/brand/words-dark.svg" alt="" width="142" height="44"></a></div></header>
<div class="wrap">{picker(code, to_root('../../', slug + '/') if slug != 'help' else dict(HELP_AT, en=ENGLISH_HELP), ui['read-in'])}</div>
<main class="wrap">
<h1>{title}</h1>
<p class="date">{ui['updated']} {DATE}</p>
{'<p class="key">' + d['english-applies'] + ' <a href="../../' + slug + '/" hreflang="en">English</a></p>' if slug in ('privacy-policy', 'terms-of-use', 'disclaimer') else ''}
{text}
<nav class="legal" aria-label="{ui['more']}">{nav}</nav>
</main>
<footer class="wrap"><p>&copy; 2026 Nivesh Sahayak. {ui['rights']}</p><p>{CREDIT}</p></footer>
<script src="/cf.js" defer></script>
</body>
</html>
'''
        os.makedirs(os.path.join(OUT, code, slug), exist_ok=True)
        open(os.path.join(OUT, code, slug, 'index.html'), 'w', encoding='utf-8', newline='\n').write(page)

    # the help topics in this language, for help.niveshsahayak.in (ns-docs scripts/pull_external.py reads <site>/<code>/help/topics.json)
    names = dict(re.findall(r'<p data-id="([^"]+)"><b>(.*?)</b> <i>(.*?)</i></p>', d['help-topics']) and [(i, (t, l)) for i, t, l in re.findall(r'<p data-id="([^"]+)"><b>(.*?)</b> <i>(.*?)</i></p>', d['help-topics'])])
    en_topics = json.load(open(os.path.join(ROOT, 'src', 'data', 'helptopics.json'), encoding='utf-8'))
    tr_topics = [dict(t, title=H.unescape(names[t['id']][0]), line=H.unescape(names[t['id']][1])) if t['id'] in names else t for t in en_topics]   # a topic not translated yet stays in English
    json.dump(tr_topics, open(os.path.join(OUT, code, 'help', 'topics.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=1)

# The English pages get the same language line and hreflang links.
for slug in PAGES:
    p = os.path.join(OUT, slug, 'index.html')
    s = open(p, encoding='utf-8').read()
    s = re.sub(r'<link rel="alternate" hreflang=[^\n]*\n', '', s)
    s = re.sub(r'<div class="wrap"><nav class="langs".*?</nav></div>\n', '', s, flags=re.S)
    s = s.replace('<meta property="og:type"', alternates(slug + '/') + '\n<meta property="og:type"', 1)
    line = picker('en', dict(to_root('../', slug + '/'), **(HELP_AT if slug == 'help' else {})), 'Read this page in')
    s = s.replace('<main class="wrap">\n', '<div class="wrap">' + line + '</div>\n<main class="wrap">\n', 1)   # outside main: the apps show only main
    if '.langs{' not in s:
        s = s.replace('</style>', '.langs{display:flex;flex-wrap:wrap;gap:4px 14px;margin:12px 0 0;font-size:.95rem}.langs a{min-height:44px;display:inline-flex;align-items:center}.langs a[aria-current]{font-weight:700;color:var(--ink);text-decoration:none}\n</style>', 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)

# NSBudget Companion keeps its own English copies of these pages (make_legal.py, PC_OUT). They get the same language line, pointing
# to the Hindi and Punjabi pages on budget.niveshsahayak.in (one copy of each translation; the copies' canonical is there too).
PC_OUT = os.path.join(ROOT, '..', 'nsbudget-companion-work', 'public')
for slug in PAGES + ['help']:
    p = os.path.join(PC_OUT, slug, 'index.html')
    if not os.path.exists(p):
        continue
    s = open(p, encoding='utf-8').read()
    s = re.sub(r'<div class="wrap"><nav class="langs".*?</nav></div>\n', '', s, flags=re.S)
    line = picker('en', {'en': '../' + slug + '/', **{c: HELP_AT[c] if slug == 'help' else f'{SITE}/{c}/{slug}/' for c in LANGS}}, 'Read this page in')
    s = s.replace('<main class="wrap">\n', '<div class="wrap">' + line + '</div>\n<main class="wrap">\n', 1)
    if '.langs{' not in s:
        s = s.replace('</style>', '.langs{display:flex;flex-wrap:wrap;gap:4px 14px;margin:12px 0 0;font-size:.95rem}.langs a{min-height:44px;display:inline-flex;align-items:center}.langs a[aria-current]{font-weight:700;color:var(--ink);text-decoration:none}\n</style>', 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)

# ---------- home page ----------
home = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
b0, b1 = home.index('<header'), home.index('</footer>') + 9
full = re.sub(r'<nav class="langs".*?</nav>\n?', '', home[b0:b1], flags=re.S)
KEEP = re.compile(r'<svg.*?</svg>|<div class="follow">.*?</div></div>', re.S)


def put_back(stripped_tr, full_en):
    """The parts left out of the translation (icons, the follow row) go back after the same tag as in the English."""
    out, pos_en = stripped_tr, 0
    pieces = []
    for m in KEEP.finditer(full_en):
        before = KEEP.sub('', full_en[:m.start()])
        pieces.append((len(re.findall(r'<[^>]+>', before)), m.group(0)))
    tags = list(re.finditer(r'<[^>]+>', stripped_tr))
    for k, keep in reversed(pieces):
        at = tags[k - 1].end() if k else 0
        out = out[:at] + keep + out[at:]
    return out


def one_home(code):
    d, ui = load(code)
    title, (desc, ogdesc) = meta(d, 'home')
    tr = (d['home-0'] + d['home-1'])
    en_stripped = KEEP.sub('', full)
    assert re.findall(r'<(?!img)[^>]+>', tr) == re.findall(r'<(?!img)[^>]+>', en_stripped), code + ': home tags differ from the English'
    tr = put_back(tr, full)
    tr = tr.replace('<span>Follow Nivesh Sahayak</span>', f'<span>{ui["follow"]}</span>')
    tr = re.sub(r'<p>[^<]*<a href="https://www.niveshsahayak.in/">Nivesh Sahayak</a></p>(\s*</div>\s*</footer>)$', lambda m: f'<p>{CREDIT}</p>' + m.group(1), tr)   # the credit stays in English (owner rule)
    assert CREDIT in tr, code + ': credit line not found'
    keep = '|'.join(PAGES)
    tr = re.sub(r'(src|href)="\./(?!(?:%s)/)' % keep, r'\1="../', tr)
    tr = tr.replace('data-install-video hidden', 'data-install-video data-base="../" hidden')
    tr = tr.replace('<div class="hero">', picker(code, to_root('../'), ui['read-in']) + '\n<div class="hero">', 1)
    head = re.sub(r'<link rel="alternate" hreflang=[^\n]*\n', '', home[:b0])
    head = head.replace('<html lang="en">', f'<html lang="{code}">')
    head = re.sub(r'<title>.*?</title>', f'<title>{title}</title>', head)
    head = re.sub(r'(<meta name="description" content=")[^"]*', lambda m: m.group(1) + H.escape(desc, quote=True), head)
    head = re.sub(r'(<meta property="og:description" content=")[^"]*', lambda m: m.group(1) + H.escape(ogdesc, quote=True), head)
    head = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m.group(1) + title, head)
    head = head.replace(f'<link rel="canonical" href="{SITE}/">', f'<link rel="canonical" href="{SITE}/{code}/">\n{alternates("")}')
    head = head.replace(f'<meta property="og:url" content="{SITE}/">', f'<meta property="og:url" content="{SITE}/{code}/">\n<meta property="og:locale" content="{code}_IN">')
    head = head.replace('url(./app/', 'url(../app/').replace('href="./app/', 'href="../app/')
    qa = re.findall(r'<details class="qa"><summary>(.*?)</summary><p>(.*?)</p></details>', tr, re.S)
    ld = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', head, re.S).group(1))
    for g in ld['@graph']:
        if g['@type'] == 'FAQPage':
            g['@id'] = f'{SITE}/{code}/#faq'
            g['mainEntity'] = [{'@type': 'Question', 'name': H.unescape(q), 'acceptedAnswer': {'@type': 'Answer', 'text': H.unescape(a)}} for q, a in qa]
        if g['@type'] == 'WebSite':
            g['inLanguage'] = code + '-IN'
            g['@id'] = f'{SITE}/{code}/#site'
            g['url'] = f'{SITE}/{code}/'
    head = re.sub(r'(<script type="application/ld\+json">).*?(</script>)', lambda m: m.group(1) + json.dumps(ld, ensure_ascii=False) + m.group(2), head, flags=re.S)
    head = head.replace('</style>', '.langs{display:flex;flex-wrap:wrap;gap:4px 14px;margin:18px 0 0;font-size:.95rem}.langs a{min-height:44px;display:inline-flex;align-items:center}.langs a[aria-current]{font-weight:700;color:#fff;text-decoration:none}\n</style>', 1)
    tail = home[b1:].replace('src="./', 'src="../')
    os.makedirs(os.path.join(OUT, code), exist_ok=True)
    open(os.path.join(OUT, code, 'index.html'), 'w', encoding='utf-8', newline='\n').write(head + tr + tail)


for code in LANGS:
    one_home(code)

# ---------- sitemap ----------
from datetime import date
today = date.today().isoformat()
urls = [''] + [s + '/' for s in PAGES]
rows = []
for u in urls:
    for c in [''] + [c + '/' for c in LANGS]:
        rows.append(f'<url><loc>{SITE}/{c}{u}</loc><lastmod>{today}</lastmod></url>')
open(os.path.join(OUT, 'sitemap.xml'), 'w', encoding='utf-8', newline='\n').write(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + '\n'.join(rows) + '\n</urlset>\n')
print('wrote', len(LANGS), 'languages:', len(PAGES) + 1, 'pages each; sitemap', len(rows), 'addresses')
