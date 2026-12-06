# Builds the B Gray Pixels site (home, gallery, book, 404) from the photo manifest.
# Structure follows the CMR Studios build: one long home page in chapters, a full gallery page,
# a booking page, shared header/footer, photo viewer and progressive enhancement throughout.
import sys, os, json, html
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from manifest import PHOTO, HERO, WED, REELS, STUDIO, ABOUT, CATS, WED_EXTRA, GAL_EXTRA
ROOT = os.path.dirname(HERE) + '/'
SITE = 'https://b-gray-pixels.vercel.app'
META = json.load(open(ROOT + '.imgmeta.json'))
WA = '233242246854'
FORM = 'https://forms.gle/oUj2tc1qLAAHU4TH8'
IG = 'https://www.instagram.com/'
TT = 'https://www.tiktok.com/@iambgray564'
e = html.escape

def cat(s): return CATS.get(s.replace('bgray-pixels-', ''), 'Portraits')

CLIENTS = ['Incredible Zigi', 'Glitz Africa Fashion Show', 'Fashion Fivar', 'Bespoke by Keller', 'BVEY Space', 'Luxe Hair by ET']
CHEV = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M5 2.5 9.5 7 5 11.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
PLAY = '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1 11 6 2 11Z" fill="currentColor"/></svg>'
WAI = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5a6.5 6.5 0 0 0-5.6 9.8L1.5 14.5l3.3-.9A6.5 6.5 0 1 0 8 1.5Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>'

def dims(s):
    m = META[s]; return m['w'], m['h'], min(720, m['w'])

def pic(s, sizes, eager=False, cls='', style=''):
    w, h, sw = dims(s)
    load = 'loading="eager" fetchpriority="high"' if eager else 'loading="lazy"'
    c = f' class="{cls}"' if cls else ''
    st = f' style="{style}"' if style else ''
    return (f'<picture><source type="image/avif" srcset="/img/{s}-720.avif {sw}w, /img/{s}-1440.avif {w}w" sizes="{sizes}">'
            f'<img{c}{st} src="/img/{s}-720.jpg" srcset="/img/{s}-720.jpg {sw}w, /img/{s}-1440.jpg {w}w" sizes="{sizes}" '
            f'width="{w}" height="{h}" alt="{e(META[s]["alt"])}" {load} decoding="async"></picture>')

def ph(s, sizes, eager=False, cls='ph'):
    return f'<a class="{cls}" href="/img/{s}-1440.jpg" data-avif="/img/{s}-1440.avif" data-cat="{cat(s)}">{pic(s, sizes, eager)}</a>'

# ---- Blocks the admin controls. Same markup as api/_lib/render.js (tools/check_render.js compares them).
def dpic(p, sizes, eager=False):
    s, w, h = e(p['src']), p['w'], p['h']; sw = min(720, w)
    load = 'loading="eager" fetchpriority="high"' if eager else 'loading="lazy"'
    return (f'<picture><source type="image/avif" srcset="{s}-720.avif {sw}w, {s}-1440.avif {w}w" sizes="{sizes}">'
            f'<img src="{s}-720.jpg" srcset="{s}-720.jpg {sw}w, {s}-1440.jpg {w}w" sizes="{sizes}" '
            f'width="{w}" height="{h}" alt="{e(p["alt"])}" {load} decoding="async"></picture>')
def dph(p, sizes, eager, cls):
    return f'<a class="{cls}" href="{e(p["src"])}-1440.jpg" data-avif="{e(p["src"])}-1440.avif" data-cat="{e(p["cat"])}">{dpic(p, sizes, eager)}</a>'
GS = '(min-width: 1600px) 19vw, (min-width: 1100px) 24vw, (min-width: 700px) 32vw, 48vw'
def blocks(content, cfg):
    photos = [p for p in content['photos'] if not p.get('hidden')]; reels = [r for r in content['reels'] if not r.get('hidden')]
    home = [p for p in photos if p['cat'] not in cfg['homeSkip']]; n = cfg['homeCount']
    wed = [p for p in photos if p['cat'] == 'Weddings' and p['src'] not in cfg.get('wallSkip', [])]
    spread = ''.join(f'<figure class="pf{" big" if i == 0 else ""}">{dph(p, "(min-width: 900px) 50vw, 100vw" if i == 0 else "(min-width: 900px) 25vw, 50vw", False, "ph zoom")}</figure>' for i, p in enumerate(home[:n]))
    back = home[n] if len(home) > n else (home[0] if home else None)
    if back: spread += f'<a class="pf more" href="/gallery">{dpic(back, "25vw")}<b>See the full gallery</b><span>{len(photos)} photographs <i aria-hidden="true">→</i></span></a>'
    pdata = json.dumps([{'s': p['src'], 'c': p['cat'], 'a': p['alt'], 'w': p['w'], 'h': p['h'], 'sw': min(720, p['w'])} for p in home], ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')
    return {
        'spread': spread, 'pdata': f'<script type="application/json" id="photos">{pdata}</script>', 'gcount': str(len(photos)),
        'gallery': ''.join(f'<figure class="g-item">{dph(p, GS, i < 8, "ph zoom")}</figure>' for i, p in enumerate(photos)),
        'wall': ''.join(f'<figure class="g-item reveal">{dph(p, "(min-width: 1100px) 31vw, 46vw", False, "ph zoom")}</figure>' for p in wed),
        'rlscreens': ''.join(f'<figure class="rl-s{" on" if i == 0 else ""}" data-i="{i}">{dpic(r, "(min-width: 900px) 360px, 80vw")}</figure>' for i, r in enumerate(reels)),
        'rlbars': ''.join('<span><i></i></span>' for _ in reels),
        'rllist': ''.join(f'<li><a class="rl-it{" on" if i == 0 else ""}" href="{e(r.get("link") or cfg["reelLink"])}" target="_blank" rel="noopener" data-i="{i}"><span class="rl-t">{e(r["title"])}</span><span class="rl-k">{e(r["kind"])}</span></a></li>' for i, r in enumerate(reels)),
    }
def D(name): return f'<!--d:{name}-->{BL[name]}<!--/d:{name}-->'

def chap(n, name): return f'<div class="chap" aria-hidden="true"><span>{n}</span><i></i><span>{name}</span></div>'

def ld(name, path, faq=None):
    g = [{"@type": "ProfessionalService", "@id": SITE + "/#business", "name": "B Gray Pixels",
          "alternateName": ["B.Gray.Pixels", "Making Memories", "Trendy Reels", "The Black and White Studio"],
          "description": "Fashion, portrait and commercial photography in Accra, Ghana, by Brian Ankapong-Gray, with weddings by Making Memories, reels by Trendy Reels and studio hire at The Black and White Studio.",
          "founder": {"@type": "Person", "name": "Brian Ankapong-Gray", "jobTitle": "Photographer and content creator"},
          "telephone": "+" + WA, "address": {"@type": "PostalAddress", "addressLocality": "Accra", "addressCountry": "GH"},
          "areaServed": {"@type": "Country", "name": "Ghana"}, "url": SITE + "/", "image": SITE + "/og-image.jpg",
          "sameAs": [IG + "b.gray.pixels/", IG + "___makingmemories/", IG + "_trendyreels/", IG + "theblackandwhitestudio_/", TT, "https://linktr.ee/bgraypixels"]}]
    if faq:
        g.append({"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]})
    else:
        g.append({"@type": "WebPage", "@id": SITE + path, "url": SITE + path, "name": name, "about": {"@id": SITE + "/#business"}})
    return '<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@graph": g}, ensure_ascii=False) + '</script>'

def page(path, title, desc, body, faq=None, noindex=False, home=False):
    h = '' if home else '/'
    nav = [(f'/gallery', 'Photography'), ('/weddings', 'Weddings'), (f'{h}#reels', 'Reels'), (f'{h}#studio', 'Studio'), (f'{h}#about', 'About')]
    links = ''.join(f'<a href="{u}">{t}</a>' for u, t in nav)
    mlinks = ''.join(f'<a class="mi" href="{u}" data-close style="--i:{i+1}"><span>{t}</span><span class="mi-n">{i+1:02d}</span></a>' for i, (u, t) in enumerate(nav))
    book = '#book' if home else '/book'
    return f'''<!doctype html>
<html lang="en" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="theme-color" content="#0c0c0d">
{'<meta name="robots" content="noindex">' if noindex else f'<link rel="canonical" href="{SITE}{path}">'}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="B Gray Pixels">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:locale" content="en_GB">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:image" content="{SITE}/og-image.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/fonts/satoshi-500.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css">
{'' if noindex else ld(title, path, faq)}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="hdr">
<nav class="hdr-in" aria-label="Main">
<a class="logo" href="/" aria-label="B Gray Pixels home">B<i></i>Gray<i></i>Pixels</a>
<div class="navlinks">{links}</div>
<div class="hdr-r">
<a class="pill pill-light pill-sm" href="{book}">Book a session</a>
<button type="button" class="menubtn" aria-expanded="false" aria-controls="menupanel" aria-label="Menu"><span class="mline a"></span><span class="mline b"></span></button>
</div>
</nav>
</header>
<div class="menupanel" id="menupanel" aria-hidden="true">
<nav aria-label="Menu">{mlinks}
<a class="mi pill pill-light" href="{book}" data-close style="--i:7">Book a session</a>
<p class="mi mi-foot" style="--i:8"><a href="https://wa.me/{WA}" target="_blank" rel="noopener">WhatsApp</a><span>Accra, Ghana</span></p>
</nav>
</div>
<main id="main">
{body}
</main>
<footer class="ftr">
<div class="ftr-in">
<span class="ftr-l"><a class="logo logo-sm" href="/">B<i></i>Gray<i></i>Pixels</a><span>© <span data-year>2026</span> B Gray Pixels. Making Memories. Trendy Reels. The Black and White Studio.</span></span>
<span class="ftr-r"><a href="{IG}b.gray.pixels/" target="_blank" rel="noopener">Instagram</a><a href="{TT}" target="_blank" rel="noopener">TikTok</a><a href="https://wa.me/{WA}" target="_blank" rel="noopener">WhatsApp</a></span>
</div>
</footer>
<div id="lb" class="lb" hidden role="dialog" aria-modal="true" aria-label="Photo viewer">
<div class="lb-top"><span id="lbcount"></span><button type="button" class="lbbtn" id="lbclose" aria-label="Close photo viewer"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3 15 15M15 3 3 15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></div>
<div class="lb-stage"><img id="lbimg" alt="">
<button type="button" class="lbbtn lb-nav" id="lbprev" aria-label="Previous photo"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
<button type="button" class="lbbtn lb-nav" id="lbnext" aria-label="Next photo"><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
<p id="lbalt"></p>
</div>
<script src="/site.js" defer></script>
</body>
</html>
'''

def book_section(n):
    svcs = ['Portraits', 'Fashion or brand', 'Wedding', 'Birthday', 'Maternity', 'Reels', 'Studio time']
    radios = ''.join(f'<label class="svc-pill"><input type="radio" name="service" value="{s}"{" checked" if i == 0 else ""}><span>{s}</span></label>' for i, s in enumerate(svcs))
    band = ''.join(pic(s, '(min-width: 900px) 30vw, 33vw') for s in (PHOTO[12][1], PHOTO[15][1], PHOTO[22][1]))
    return f'''<section id="book" class="wrap sec sec-last">
{chap(n, "Book")}
<div class="bk-head"><h2 class="h2 reveal">Let’s make it <em>happen.</em></h2><p>Pick what you need and your dates. Your message opens in WhatsApp, ready to send to Brian.</p></div>
<div class="bk-band">{band}</div>
<div class="bk-card">
<div class="bk-side">
<div class="bk-list">
<div><span>Portraits and fashion</span><em>B Gray Pixels</em></div>
<div><span>Weddings</span><em>Making Memories</em></div>
<div><span>Reels</span><em>Trendy Reels</em></div>
<div><span>Studio hire</span><em>Black and White Studio</em></div>
</div>
<a class="pill pill-line" href="https://wa.me/{WA}" target="_blank" rel="noopener">{WAI}Chat on WhatsApp</a>
<div class="bk-contact"><a href="{FORM}" target="_blank" rel="noopener">Prefer a form? Use the inquiry form</a><span>Based in Accra, Ghana</span></div>
</div>
<div class="bk-main">
<div id="sent" hidden>
<p class="sent-h">Your message is ready.</p>
<p class="sent-p">WhatsApp has opened with your request to Brian. Press send there and he will get back to you.</p>
<button type="button" class="pill pill-line" id="resetbtn">Start a new request</button>
</div>
<form id="bookform" action="https://wa.me/{WA}" method="get" target="_blank">
<fieldset><legend>What do you need?</legend><div class="svc-pills">{radios}</div></fieldset>
<label class="fld">Name<input required type="text" name="n" autocomplete="name"></label>
<div class="fld cal-fld">
<span class="cal-l" id="cal-l">Dates to check or book <span>(tap as many days as you like)</span></span>
<div class="cal-wrap">
<div class="cal" role="group" aria-labelledby="cal-l">
<div class="cal-top"><button type="button" class="cal-nav" data-d="-1" aria-label="Previous month"><svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><b class="cal-m" aria-live="polite"></b><button type="button" class="cal-nav" data-d="1" aria-label="Next month"><svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
<div class="cal-wd" aria-hidden="true"><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span></div>
<div class="cal-grid"></div>
</div>
<div class="cal-picked">
<div class="cal-picked-h"><span id="cal-count">No dates yet</span><button type="button" class="cal-clear" hidden>Clear all</button></div>
<div id="datebox"><span id="datehint">Tap days on the calendar. Each one you pick shows up here, and all of them go in your message.</span></div>
</div>
</div>
<noscript><label class="fld">Dates<input type="text" name="dates" placeholder="For example 14 and 20 March"></label></noscript>
</div>
<label class="fld">Tell Brian about the shoot<textarea name="text" rows="4" required placeholder="Location, number of people, the look you want"></textarea></label>
<div><button type="submit" class="pill pill-light" id="bookbtn">{WAI}Continue in WhatsApp</button></div>
<p class="fine">Nothing is sent until you press send in WhatsApp.</p>
</form>
</div>
</div>
</section>'''

FAQ = [
    ('Where is Brian based?', 'Brian Ankapong-Gray is based in Accra, Ghana, and shoots in studio and on location.'),
    ('What does B Gray Pixels photograph?', 'Fashion, portrait and commercial work: editorial shoots, brand and product campaigns, birthday shoots, maternity sessions and portraits of artists and public figures.'),
    ('Do you photograph weddings?', 'Yes. Weddings are photographed under the Making Memories name, from bridal prep and the groom getting ready to portraits, the ceremony, the reception and pre-wedding shoots.'),
    ('Can you make reels for my business?', 'Yes. Trendy Reels makes short-form video for brands, salons, spaces and events, ready for Instagram and TikTok.'),
    ('Can I rent the studio?', 'Yes. The Black and White Studio in Accra is a creative space for photographers and videographers. Send your date, hours and what you are shooting to check availability.'),
    ('How do I book?', 'Use the booking form on this page or message Brian on WhatsApp with what you need, your dates and the location. He will confirm availability and the details.'),
]

# Wedding frames without the Instagram cover titles burned in
CLEAN_WED = [WED[i] for i in (5, 6, 8, 9, 10, 11)]

P = {}
# ================= Seed: the photo and reel lists the admin starts from (seed.json)
SHOOT_CAT = {'DdW7h0BjIk1': 'Fashion', 'DTuiFKFDb4C': 'Portraits', 'DHoT4YvIUDR': 'Birthdays', 'DS-T33SDE7x': 'Portraits',
             'DTSLW10DGtl': 'Fashion', 'DaFBjIMDKZ3': 'Maternity', 'DbOWB4qDJC1': 'Birthdays', 'DbU2N6TDFcv': 'Fashion',
             'Dc3uX9yDEHf': 'Birthdays', 'Dd4HvFMDH-O': 'Weddings', 'DgN4mUCCAdi': 'Weddings', '___makingmemories': 'Weddings',
             'DfvEIH2DSq7': 'Fashion', 'b.gray.pixels': 'Fashion'}
def shoot_of(src): return src.rsplit('-', 1)[0]
pool, seen = {}, set()
for src, slug, _ in PHOTO + HERO + CLEAN_WED + WED_EXTRA + GAL_EXTRA:
    if slug in seen or shoot_of(src) not in SHOOT_CAT: continue
    seen.add(slug); pool.setdefault(shoot_of(src), []).append(slug)
order, queues = [], [list(v) for v in pool.values()]
while any(queues):
    for q in queues:
        if q: order.append((q.pop(0)))
GCAT_ = {slug: SHOOT_CAT[shoot_of(src)] for src, slug, _ in PHOTO + HERO + CLEAN_WED + WED_EXTRA + GAL_EXTRA if shoot_of(src) in SHOOT_CAT}
GCAT = {slug: SHOOT_CAT[shoot_of(src)] for src, slug, _ in PHOTO + HERO + CLEAN_WED + WED_EXTRA + GAL_EXTRA if shoot_of(src) in SHOOT_CAT}

# The home spread shows the first photos that are not weddings, so the current home picks lead.
_home = [PHOTO[i][1] for i in (1, 10, 6, 4, 2)]
order = _home + [x for x in order if x not in _home]
# Wedding photos fill the weddings page gallery in their order: keep the current picks first, in the same slots.
WS = {src: slug for grp in (WED, WED_EXTRA, HERO, PHOTO) for src, slug, _ in grp}
def W(src): return WS[src]
_wall = [W(x) for x in ['Dd4HvFMDH-O-6', '___makingmemories-6', 'Dd4HvFMDH-O-2', 'Dd4HvFMDH-O-8', '___makingmemories-3', 'Dd4HvFMDH-O-4', '___makingmemories-2', 'Dd4HvFMDH-O-5']]
_w = [x for x in order if GCAT[x] == 'Weddings']; _w = [x for x in _wall if x in _w] + [x for x in _w if x not in _wall]
order = [_w.pop(0) if GCAT[x] == 'Weddings' else x for x in order]
# Photos already used in the fixed parts of the weddings page stay out of its gallery.
W_FIXED = ['Dd4HvFMDH-O-1', 'Dd4HvFMDH-O-7', 'Dd4HvFMDH-O-9', 'Dd4HvFMDH-O-3', 'Dd4HvFMDH-O-10', '___makingmemories-4']
_fixed = {W(x) for x in W_FIXED}
def item(slug, **kw):
    w, h, _ = dims(slug); return {'id': slug, 'src': '/img/' + slug, 'w': w, 'h': h, **kw, 'alt': META[slug]['alt']}
RL = [('A birthday portrait', 'Portrait reel', REELS[0][1]), ('Hairday and Beauty Bar', 'Salon', REELS[1][1]),
      ('Luxe Hair by ET', 'Salon', REELS[2][1]), ('BVEY Space', 'Creative studio', REELS[3][1]),
      ('Talensi', 'Storefront', REELS[4][1]), ('A traditional ceremony', 'Event', REELS[5][1])]
SEED = {'photos': [item(x, cat=GCAT[x]) for x in order],
        'reels': [item(sl, title=t, kind=k) for t, k, sl in RL]}
CFG = json.load(open(ROOT + 'api/_lib/config.json'))
CFG['wallSkip'] = sorted('/img/' + x for x in _fixed)
json.dump(CFG, open(ROOT + 'api/_lib/config.json', 'w'), ensure_ascii=False, indent=2)
BL = blocks(SEED, CFG)
json.dump(SEED, open(ROOT + 'seed.json', 'w'), ensure_ascii=False, indent=1)

# ================= Home
mtabs = [('/gallery', 'B Gray Pixels', 'Portraits, fashion, editorial', PHOTO[1][1]),
         ('#weddings', 'Making Memories', 'Weddings, start to finish', WED[6][1]),
         ('#reels', 'Trendy Reels', 'Reels for brands and spaces', REELS[3][1]),
         ('#studio', 'Black and White Studio', 'Studio hire in Accra', STUDIO[0][1])]
btabs = ''.join(f'<a class="btab" href="{u}">{pic(s, "100vw")}<span class="btab-t"><span class="btab-n">{i+1:02d}</span><b>{t}</b><span>{d}</span></span><span class="btab-go">{CHEV}</span></a>' for i, (u, t, d, s) in enumerate(mtabs))
NAMES = [
    ('/gallery', 'B Gray Pixels', 'Fashion, portrait and commercial photography for people and brands.', PHOTO[5][1], 'See the photography'),
    ('#weddings', 'Making Memories', 'Wedding photography, from bridal prep to the last dance.', WED[5][1], 'See the weddings'),
    ('#reels', 'Trendy Reels', 'Short-form video for salons, studios, stores and events.', REELS[0][1], 'Watch the reels'),
    ('#studio', 'Black and White Studio', 'A creative space in Accra for photographers and videographers.', STUDIO[5][1], 'See the studio'),
]
ARROW = '<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
stage = ''.join(f'<figure class="nm-frame{" on" if i == 0 else ""}" data-i="{i}">{pic(s, "(min-width: 900px) 40vw, 30vw")}</figure>' for i, (_, _, _, s, _) in enumerate(NAMES))
rows = ''.join(f'''<li><a class="nm-row{" on" if i == 0 else ""}" href="{u}" data-i="{i}">
<span class="nm-thumb">{pic(s, "96px")}</span>
<span class="nm-n">{i+1:02d}</span>
<span class="nm-body"><span class="nm-t">{t}</span><span class="nm-d">{d}</span></span>
<span class="nm-go"><span class="nm-go-l">{l}</span>{ARROW}</span></a></li>''' for i, (u, t, d, s, l) in enumerate(NAMES))
ftabs = ''.join(f'<button type="button" class="ftab" data-f="{c}" aria-pressed="{"true" if c == "All" else "false"}">{c}</button>' for c in ['All', 'Portraits', 'Fashion', 'Birthdays', 'Maternity'])
wph = ''.join(f'<figure class="hs-ph">{ph(s, "(min-width: 900px) 22vw, 50vw", False, "ph")}</figure>' for s in (WED[6][1], WED[9][1], WED[5][1], WED[8][1]))
cover = [('Bridal prep', 'Hair, make-up, the dress and the people in the room.'),
         ('Ceremony and portraits', 'The vows, the couple and the families, posed and as it happens.'),
         ('Reception', 'The second look, the entrances and the party.'),
         ('Pre-wedding shoots', 'A styled session before the day, for invitations and announcements.')]
packs = ''.join(f'<div class="pk"><div class="pk-l"><div class="pk-t">{t}</div><div class="pk-d">{d}</div></div><a href="#book" data-service="Wedding">Ask about your date</a></div>' for t, d in cover)
reels = ''.join(f'<li><a class="reel" href="{IG}_trendyreels/" target="_blank" rel="noopener">{pic(s, "(min-width: 900px) 20vw, 60vw")}<span class="reel-play">{PLAY}</span></a><p>{e(META[s]["alt"].replace("Reel cover: ", "").capitalize())}</p></li>' for _, s, _ in REELS)
sband = ''.join(f'<figure class="hs-ph">{ph(s, "(min-width: 900px) 30vw, 33vw", False, "ph")}</figure>' for s in (STUDIO[0][1], STUDIO[1][1], STUDIO[4][1]))
faq = ''.join(f'<details class="reveal"><summary><span>{q}</span><span class="pm" aria-hidden="true">+</span></summary><p>{a}</p></details>' for q, a in FAQ)


HERO_COLS = [
    ['DdW7h0BjIk1-1', 'Dd4HvFMDH-O-7', 'DfvEIH2DSq7-1', 'DbOWB4qDJC1-4'],
    ['DTuiFKFDb4C-1', 'DbOWB4qDJC1-1', 'b.gray.pixels-4', 'DHoT4YvIUDR-5'],
    ['DHoT4YvIUDR-1', 'Dbfl1ZmjPTs-1', 'DS-T33SDE7x-1', 'DbU2N6TDFcv-1'],
    ['DS-T33SDE7x-4', 'Dd4HvFMDH-O-6', '___makingmemories-4', 'Dc3uX9yDEHf-3'],
    ['DTSLW10DGtl-3', 'DaFBjIMDKZ3-1', 'DbU2N6TDFcv-3', 'Dd4HvFMDH-O-2'],
    ['Dc3uX9yDEHf-5', 'DdW7h0BjIk1-3', 'Dc3uX9yDEHf-1', 'DTSLW10DGtl-2'],
]
SRCMAP = {src: slug for grp in (PHOTO, HERO, WED, REELS, STUDIO, ABOUT) for src, slug, _ in grp}
def hero_tile(slug, first):
    w, h, sw = dims(slug)
    load = 'loading="eager"' + (' fetchpriority="high"' if first else '')
    return (f'<picture><source type="image/avif" srcset="/img/{slug}-720.avif {sw}w" sizes="(min-width: 900px) 17vw, 34vw">'
            f'<img src="/img/{slug}-720.jpg" width="{sw}" height="{round(h * sw / w)}" alt="" {load} decoding="async"></picture>')
hero_cols = ''.join(
    f'<div class="hc hc{i+1}">' + ''.join(hero_tile(SRCMAP[src], i < 3 and j == 0) for _ in range(2) for j, src in enumerate(col)) + '</div>'
    for i, col in enumerate(HERO_COLS))


home = f'''
<section id="top" class="hero" aria-label="Introduction">
<div class="hero-cols" aria-hidden="true">{hero_cols}</div>
<div class="hero-shade" aria-hidden="true"></div>
<div class="hero-in">
<p class="eyebrow rise d1">B Gray Pixels</p>
<h1 class="h1 rise d2">Elegance isn’t loud.<br><em>It’s intentional.</em></h1>
<p class="hero-sub rise d3">Fashion, portraits, weddings and reels by Brian Ankapong-Gray, made in Accra, Ghana.</p>
<div class="hero-acts rise d4"><a class="pill pill-ghost" href="/gallery">View the work</a><a class="pill pill-light" href="#book">Book a session</a></div>
</div>
</section>
<section class="names wrap" aria-label="Four ways to work with Brian">
<div class="nm-stage" aria-hidden="true">{stage}<div class="nm-count"><b>01</b> / 04</div></div>
<div class="nm-side">
<h2 class="h2 reveal">One eye, <em>four ways to work with him.</em></h2>
<ol class="nm-list">{rows}</ol>
</div>
</section>
<section id="photography" class="wrap sec">
{chap("01", "B Gray Pixels")}
<div class="sec-head"><h2 class="h2 reveal">Photography <em>portfolio</em></h2><div id="filters" class="ftabs" role="group" aria-label="Filter photos">{ftabs}</div></div>
<div id="gallery" class="pgrid">{D("spread")}</div>
{D("pdata")}
</section>
<section id="weddings" class="wrap sec hs">
{chap("02", "Making Memories")}
<div class="hs-intro"><h2 class="h2 reveal">Weddings, start <em>to finish.</em></h2><p>Making Memories is Brian’s wedding photography: the getting ready, the vows, the people who make the day and the portraits you will keep.</p></div>
<div class="hs-photos">{wph}</div>
<div class="hs-packs"><div class="pks">{packs}</div>
<div class="acts"><a class="pill pill-light" href="#book" data-service="Wedding">Check your date</a><a class="pill pill-line" href="/weddings">See the wedding page</a></div></div>
</section>
<section id="reels" class="wrap sec rl">
{chap("03", "Trendy Reels")}
<div class="rl-grid">
<div class="rl-copy">
<h2 class="h2 reveal">Short films for <em>brands and spaces.</em></h2>
<p class="sub">Trendy Reels is Brian’s short-form video for salons, studios, stores and events, cut for Instagram and TikTok.</p>
<ol class="rl-list">{D("rllist")}</ol>
<div class="acts"><a class="pill pill-light" href="#book" data-service="Reels">Book reels</a><a class="pill pill-line" href="{IG}_trendyreels/" target="_blank" rel="noopener">Watch on Instagram <span aria-hidden="true">↗</span></a></div>
</div>
<div class="rl-phone">
<div class="rl-screen">
{D("rlscreens")}
<div class="rl-bars" aria-hidden="true">{D("rlbars")}</div>
<div class="rl-head"><span class="rl-av" aria-hidden="true"></span><span>_trendyreels</span></div>
<button type="button" class="rl-tap rl-prev" aria-label="Previous reel"></button>
<button type="button" class="rl-tap rl-next" aria-label="Next reel"></button>
<a class="rl-watch" href="{IG}_trendyreels/" target="_blank" rel="noopener"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1 11 6 2 11Z" fill="currentColor"/></svg>Watch on Instagram</a>
</div>
</div>
</div>
</section>
<section id="studio" class="bw" aria-label="The Black and White Studio">
<div class="bw-in">
<div class="bw-top wrap">{chap("04", "Black and White Studio")}</div>
<h2 class="bw-title" aria-label="The Black and White Studio"><span class="bw-l">Black</span><span class="bw-amp">&amp;</span><span class="bw-r">White</span></h2>
<div class="bw-grid wrap">
<div class="bw-copy">
<p class="bw-k">The studio</p>
<p class="bw-lede">Brian’s creative space in Accra, open to photographers and videographers.</p>
<p class="bw-p">Lights, backdrops and room for a crew, ready for portraits, fashion, campaigns and content. Bring your team and your shot list.</p>
<ul class="bw-list"><li>Photo shoots</li><li>Video and content</li><li>Fashion and campaigns</li><li>Hourly and day bookings</li></ul>
<div class="acts"><a class="pill bw-btn" href="#book" data-service="Studio time">Book studio time</a><a class="pill bw-btn-line" href="{IG}theblackandwhitestudio_/" target="_blank" rel="noopener">See the studio <span aria-hidden="true">↗</span></a></div>
</div>
<div class="bw-photos">
<figure class="bw-main">{ph(STUDIO[5][1], "(min-width: 900px) 46vw, 100vw", False, "ph")}</figure>
<figure class="bw-a">{ph(STUDIO[0][1], "(min-width: 900px) 22vw, 50vw", False, "ph")}</figure>
<figure class="bw-b">{ph(STUDIO[1][1], "(min-width: 900px) 22vw, 50vw", False, "ph")}</figure>
</div>
</div>
</div>
</section>
<section id="about" class="ab-white"><div class="wrap sec ab">
{chap("05", "About")}
<div class="ab-grid">
<figure class="ab-portrait">
<div class="ab-img">{pic("bgray-pixels-brian-ankapong-gray-black-and-white-portrait", "(min-width: 900px) 34vw, 100vw")}</div>
<figcaption><span>Brian Ankapong-Gray</span><span>Accra, Ghana</span></figcaption>
</figure>
<div class="ab-body">
<h2 class="ab-h reveal">About <em>Brian.</em></h2>
<p class="ab-lede">Brian Ankapong-Gray is a commercial photographer and content creator in Accra. He photographs people the way fashion is photographed: planned, lit and directed, so every frame looks finished before it is edited.</p>
<p class="ab-p">Most of his work is portraits, fashion and brand campaigns, made in studio and on location around the city. The same approach carries into weddings, short-form video and the studio he runs for other creators. He is also creative head at <a href="{IG}muchvibe/" target="_blank" rel="noopener">Muchvibe</a>.</p>
<ol class="ab-how">
<li><span class="ab-n">01</span><b>Light</b><p>Every set is lit on purpose, from a single soft source to coloured gels.</p></li>
<li><span class="ab-n">02</span><b>Styling</b><p>Wardrobe, backdrop and colour are chosen together, before the shoot.</p></li>
<li><span class="ab-n">03</span><b>Direction</b><p>Posing is guided, so people look their best without looking posed.</p></li>
</ol>
<dl class="ab-facts">
<div><dt>Based in</dt><dd>Accra, Ghana</dd></div>
<div><dt>Shoots on</dt><dd>Canon EOS R6 Mark II</dd></div>
<div><dt>Also</dt><dd>Creative head, Muchvibe</dd></div>
<div><dt>Follow</dt><dd><a href="{IG}b.gray.pixels/" target="_blank" rel="noopener">@b.gray.pixels</a></dd></div>
</dl>
<div class="ab-clients"><p class="eyebrow">Clients and collaborators</p><ul>{"".join(f"<li>{c}</li>" for c in CLIENTS)}</ul></div>
<div class="acts"><a class="pill pill-light" href="#book">Book a session</a><a class="pill pill-line" href="/gallery">See the work</a></div>
</div>
</div>
</div></section>
{book_section("06")}'''
P['index.html'] = page('/', 'B Gray Pixels | Fashion, portrait and wedding photography in Accra',
    'B Gray Pixels is Brian Ankapong-Gray’s photography in Accra, Ghana: fashion, portraits and brand work, weddings by Making Memories, reels by Trendy Reels and The Black and White Studio.',
    home, home=True)

# ================= Gallery
P['gallery.html'] = page('/gallery', 'Photography gallery | B Gray Pixels, Accra',
    'The full B Gray Pixels gallery: portraits, fashion, birthday, maternity and wedding photography by Brian Ankapong-Gray in Accra.',
    f'''<section class="wrap g-head">
<h1 class="h2">The <em>gallery.</em></h1>
<div class="sec-head g-tools"><p class="sub">{D("gcount")} photographs: portraits, fashion, celebrations and weddings. Tap any one to see it large.</p>
<div class="ftabs" role="group" aria-label="Filter photos">{"".join(f'<button type="button" class="ftab gf" data-f="{c}" aria-pressed="{"true" if c == "All" else "false"}">{c}</button>' for c in ["All", "Portraits", "Fashion", "Birthdays", "Maternity", "Weddings"])}</div></div>
</section>
<section class="g-wall-wrap"><div class="g-wall g-wall-wide">{D("gallery")}</div></section>
<section class="wrap sec sec-last g-cta"><h2 class="h2">Like what you see? <em>Book a session.</em></h2><div class="acts"><a class="pill pill-light" href="/book">Book a session</a><a class="pill pill-line" href="{IG}b.gray.pixels/" target="_blank" rel="noopener">Instagram <span aria-hidden="true">↗</span></a></div></section>''')

# ================= Weddings (Making Memories)
w_slides = ['Dd4HvFMDH-O-1']   # one fixed image
w_hero = ''.join(f'<figure class="wh-s{" on" if i == 0 else ""}">{pic(W(x), "100vw", i == 0)}</figure>' for i, x in enumerate(w_slides))
steps = [('Getting ready', 'Hair, make-up, the dress going on and the people in the room before anyone else sees her.', '___makingmemories-2'),
         ('Ceremony and portraits', 'The vows and the families, then time set aside for the two of you, posed and as it happens.', '___makingmemories-3'),
         ('The reception', 'The second look, the entrances, the speeches and the dance floor.', 'Dd4HvFMDH-O-5'),
         ('Pre-wedding', 'A styled session before the day, for invitations, announcements and your own walls.', '___makingmemories-5')]
steps_html = ''.join(f'''<li class="w-step reveal"><span class="w-step-img">{ph(W(x), "(min-width: 900px) 24vw, 80vw", False, "ph")}</span>
<span class="w-step-n">{i+1:02d}</span><h3>{t}</h3><p>{d}</p></li>''' for i, (t, d, x) in enumerate(steps))
feat = ['Dd4HvFMDH-O-1', 'Dd4HvFMDH-O-7', 'Dd4HvFMDH-O-9', 'Dd4HvFMDH-O-3', 'Dd4HvFMDH-O-10']
feat_html = ''.join(f'<figure class="wf wf{i+1}">{ph(W(x), "(min-width: 900px) 33vw, 50vw" if i else "(min-width: 900px) 50vw, 100vw", False, "ph zoom")}</figure>' for i, x in enumerate(feat))
wbook = book_section('05').replace('value="Portraits" checked', 'value="Portraits"').replace('value="Wedding"', 'value="Wedding" checked')
import re as _re
wbook = _re.sub(r'<div class="bk-band">.*?</div>\n', '', wbook, count=1, flags=_re.S)
wbook = wbook.replace('Let’s make it <em>happen.</em>', 'Check <em>your date.</em>').replace('Pick what you need and your dates.', 'Send your date and venue.')
P['weddings.html'] = page('/weddings', 'Wedding photography in Accra | Making Memories by B Gray Pixels',
    'Making Memories is Brian Ankapong-Gray’s wedding photography in Accra, Ghana: getting ready, the ceremony, portraits, the reception and pre-wedding shoots.',
    f'''<section class="wh" aria-label="Making Memories">
<div class="wh-slides" aria-hidden="true">{w_hero}</div>
<div class="wh-shade" aria-hidden="true"></div>
<div class="wh-in">
<p class="eyebrow rise d1">Making Memories</p>
<h1 class="h1 rise d2">Your day, <em>as it felt.</em></h1>
<p class="hero-sub rise d3">Wedding photography by Brian Ankapong-Gray in Accra, from getting ready to the last dance.</p>
<div class="hero-acts rise d4"><a class="pill pill-light" href="#book">Check your date</a><a class="pill pill-ghost" href="#w-gallery">See the weddings</a></div>
</div>
</section>
<section class="wrap sec w-intro">
{chap("01", "The approach")}
<div class="w-intro-in">
<p class="w-lead reveal">Brian photographs weddings the way he shoots fashion: <em>lit, styled and directed,</em> without losing what actually happened.</p>
<div class="w-intro-txt"><p>Making Memories is the wedding side of his work. He plans the light and the portraits ahead, then stays out of the way for the moments that only happen once.</p><p>Bridal looks, couples, families and the details all get the same care as an editorial shoot.</p></div>
</div>
</section>
<section class="wrap sec">
{chap("02", "The day")}
<h2 class="h2 reveal w-h">From the first look <em>to the last dance.</em></h2>
<ol class="w-steps">{steps_html}</ol>
</section>
<section class="w-spot">
<div class="w-spot-img">{ph(W('___makingmemories-4'), "(min-width: 900px) 58vw, 100vw", False, "ph")}</div>
<div class="w-spot-txt">
<p class="eyebrow">Traditional weddings</p>
<h2 class="h2xl reveal">Gold, kente <em>and every bead.</em></h2>
<p>For the engagement and the traditional ceremony: the kente, the beadwork and the gold, lit so every detail holds and the bride still owns the frame.</p>
<div class="acts"><a class="pill pill-light" href="#book">Check your date</a></div>
</div>
</section>
<section class="wrap sec">
{chap("03", "Featured")}
<div class="w-feat-head"><h2 class="h2 reveal">Glamour in <em>every detail.</em></h2>
<dl class="w-credits"><div><dt>Look</dt><dd>Bridal reception</dd></div><div><dt>Outfit</dt><dd>@hemaagroove_</dd></div><div><dt>Make-up</dt><dd>@calkay_gh</dd></div><div><dt>Hair</dt><dd>@lux_hair_gh</dd></div></dl></div>
<div class="w-feat">{feat_html}</div>
</section>
<section id="w-gallery" class="wrap sec">
{chap("04", "Gallery")}
<div class="sec-head"><h2 class="h2 reveal">More from <em>Making Memories.</em></h2><a class="pill pill-line" href="{IG}___makingmemories/" target="_blank" rel="noopener">More on Instagram <span aria-hidden="true">↗</span></a></div>
<div class="g-wall">{D("wall")}</div>
</section>
{wbook}''')

# ================= Book
P['book.html'] = page('/book', 'Book a session | B Gray Pixels, Accra',
    'Book a portrait, fashion, wedding, reels or studio session with B Gray Pixels in Accra. Your request opens in WhatsApp, ready to send.',
    book_section('01').replace('class="wrap sec sec-last"', 'class="wrap sec sec-last sec-first"'))

P['404.html'] = page('/404', 'Page not found | B Gray Pixels', 'This page does not exist.',
    '<section class="wrap sec sec-last sec-first"><h1 class="h2">Page <em>not found.</em></h1><p class="sub">That address does not match a page on this site.</p><div class="acts"><a class="pill pill-light" href="/">Go to the home page</a></div></section>', noindex=True)

for n, d in P.items():
    open(ROOT + n, 'w').write(d)
for old in ('photography.html', 'reels.html', 'studio.html', 'about.html'):
    if os.path.exists(ROOT + old): os.remove(ROOT + old)
print('built', list(P))
