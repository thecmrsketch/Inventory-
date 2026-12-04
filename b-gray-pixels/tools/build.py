# B Gray Pixels: "the gray card".
# His name is Gray; a gray card is the photographer's exposure reference. The site is a mid-gray studio wall
# with his photographs hung as matted prints, shoots told with his own captions, and a contact-sheet gallery.
import sys, os, json, html
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from manifest import PHOTO, HERO, WED, REELS, STUDIO, ABOUT, EXTRA
ROOT = os.path.dirname(HERE) + '/'
SITE = 'https://b-gray-pixels.vercel.app'
META = json.load(open(ROOT + '.imgmeta.json'))
WA = '233242246854'
FORM = 'https://forms.gle/oUj2tc1qLAAHU4TH8'
IG = 'https://www.instagram.com/'
TT = 'https://www.tiktok.com/@iambgray564'
e = html.escape
SRC = {src: slug for grp in (PHOTO, HERO, WED, REELS, STUDIO, ABOUT, EXTRA) for src, slug, _ in grp}
def S(src): return SRC[src]

# Shoots, titled with his own captions where he wrote one.
SHOOTS = [
    ('gold', 'Dipped in gold', 'Editorial, The Black and White Studio', ['DdW7h0BjIk1-1', 'DdW7h0BjIk1-3', 'DdW7h0BjIk1-5', 'DdW7h0BjIk1-4']),
    ('zigi', 'Incredible Zigi', 'Portrait session', ['DTuiFKFDb4C-1', 'DTuiFKFDb4C-3', 'DTuiFKFDb4C-4']),
    ('keller', 'Bespoke by Keller', 'Menswear campaign', ['DTSLW10DGtl-3', 'DTSLW10DGtl-2', 'DTSLW10DGtl-5']),
    ('softness', 'Softness and strength', 'Editorial, The Black and White Studio', ['Dbfl1ZmjPTs-1', 'Dbfl1ZmjPTs-2', 'Dbfl1ZmjPTs-3', 'Dbfl1ZmjPTs-4']),
    ('leopard', 'In leopard, on red', 'Birthday portraits', ['Dc3uX9yDEHf-1', 'Dc3uX9yDEHf-5', 'Dc3uX9yDEHf-3']),
    ('glamour', 'Glamour in every detail', 'Bridal reception look', ['Dd4HvFMDH-O-1', 'Dd4HvFMDH-O-2', 'Dd4HvFMDH-O-6', 'Dd4HvFMDH-O-7', 'Dd4HvFMDH-O-9']),
    ('heartbeat', 'A new heartbeat', 'Maternity', ['DaFBjIMDKZ3-1', 'DaFBjIMDKZ3-5']),
    ('golden', 'Golden hour', 'Birthday, by the sea', ['DbOWB4qDJC1-4', 'DbOWB4qDJC1-1', 'DbOWB4qDJC1-7']),
    ('white', 'In white', 'Birthday portraits', ['DS-T33SDE7x-4', 'DS-T33SDE7x-1', 'DS-T33SDE7x-9', 'DS-T33SDE7x-7']),
    ('rust', 'Gold and rust', 'At BVEY Space', ['DbU2N6TDFcv-3', 'DbU2N6TDFcv-1']),
    ('brown', 'Black, on brown', 'Birthday portraits', ['DHoT4YvIUDR-1', 'DHoT4YvIUDR-5']),
    ('runway', 'Glitz Africa Fashion Show', 'Runway, in Fashion Fivar', ['DfvEIH2DSq7-1']),
    ('wedding', 'The couple', 'Wedding, by Making Memories', ['DgN4mUCCAdi-1', 'DgN4mUCCAdi-2', 'DgN4mUCCAdi-3', 'DgN4mUCCAdi-4', 'DgN4mUCCAdi-6']),
]
HOME_SHOOTS = ['gold', 'zigi', 'keller', 'softness', 'leopard', 'glamour']
CLIENTS = ['Incredible Zigi', 'Glitz Africa Fashion Show', 'Fashion Fivar', 'Bespoke by Keller', 'BVEY Space', 'Luxe Hair by ET']

def dims(s): m = META[s]; return m['w'], m['h'], min(720, m['w'])

def pic(s, sizes, eager=False):
    w, h, sw = dims(s)
    load = 'loading="eager" fetchpriority="high"' if eager else 'loading="lazy"'
    return (f'<picture><source type="image/avif" srcset="/img/{s}-720.avif {sw}w, /img/{s}-1440.avif {w}w" sizes="{sizes}">'
            f'<img src="/img/{s}-720.jpg" srcset="/img/{s}-720.jpg {sw}w, /img/{s}-1440.jpg {w}w" sizes="{sizes}" '
            f'width="{w}" height="{h}" alt="{e(META[s]["alt"])}" {load} decoding="async"></picture>')

def ph(s, sizes, eager=False, cls='ph', extra=''):
    return f'<a class="{cls}" href="/img/{s}-1440.jpg" data-avif="/img/{s}-1440.avif"{extra}>{pic(s, sizes, eager)}</a>'

def card(cls=''):   # the gray-card mark: white, 18% gray, black
    return f'<span class="gc{(" " + cls) if cls else ""}" aria-hidden="true"><i></i><i></i><i></i></span>'

WAI = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5a6.5 6.5 0 0 0-5.6 9.8L1.5 14.5l3.3-.9A6.5 6.5 0 1 0 8 1.5Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>'

def ld(name, path):
    g = [{"@type": "ProfessionalService", "@id": SITE + "/#business", "name": "B Gray Pixels",
          "alternateName": ["B.Gray.Pixels", "Making Memories", "Trendy Reels", "The Black and White Studio"],
          "description": "Fashion, portrait and commercial photography in Accra, Ghana, by Brian Ankapong-Gray.",
          "founder": {"@type": "Person", "name": "Brian Ankapong-Gray", "jobTitle": "Photographer and content creator"},
          "telephone": "+" + WA, "address": {"@type": "PostalAddress", "addressLocality": "Accra", "addressCountry": "GH"},
          "url": SITE + "/", "image": SITE + "/og-image.jpg",
          "sameAs": [IG + "b.gray.pixels/", IG + "___makingmemories/", IG + "_trendyreels/", IG + "theblackandwhitestudio_/", TT]},
         {"@type": "WebPage", "@id": SITE + path, "url": SITE + path, "name": name, "about": {"@id": SITE + "/#business"}}]
    return '<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@graph": g}, ensure_ascii=False) + '</script>'

def page(path, title, desc, body, cur='', noindex=False, cls=''):
    nav = [('/#shoots', 'Shoots'), ('/contact-sheet', 'Contact sheet'), ('/#names', 'Weddings, reels, studio'), ('/#about', 'About')]
    links = ''.join(f'<a href="{u}"{" aria-current=\"page\"" if u == cur else ""}>{t}</a>' for u, t in nav)
    return f'''<!doctype html>
<html lang="en" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="theme-color" content="#646567">
{'<meta name="robots" content="noindex">' if noindex else f'<link rel="canonical" href="{SITE}{path}">'}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="website"><meta property="og:site_name" content="B Gray Pixels">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{SITE}{path}"><meta property="og:image" content="{SITE}/og-image.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/fonts/satoshi-500.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css">
{'' if noindex else ld(title, path)}
</head>
<body class="{cls}">
<a class="skip" href="#main">Skip to content</a>
<header class="hdr"><div class="hdr-in">
<a class="logo" href="/">{card()}<span>B Gray Pixels</span></a>
<nav class="nav" aria-label="Main">{links}</nav>
<a class="hdr-book" href="/book">Book a shoot</a>
<details class="mnav"><summary aria-label="Menu"><span></span><span></span></summary><nav class="mnav-p" aria-label="Main">{links}<a href="/book">Book a shoot</a></nav></details>
</div></header>
<main id="main">
{body}
</main>
<footer class="ftr"><div class="wrap ftr-in">
<div class="ftr-a">{card("gc-lg")}<p>B Gray Pixels is the photography of Brian Ankapong-Gray in Accra, Ghana.</p></div>
<nav class="ftr-l" aria-label="Elsewhere">
<a href="{IG}b.gray.pixels/" target="_blank" rel="noopener">Instagram</a>
<a href="{IG}___makingmemories/" target="_blank" rel="noopener">Making Memories</a>
<a href="{IG}_trendyreels/" target="_blank" rel="noopener">Trendy Reels</a>
<a href="{IG}theblackandwhitestudio_/" target="_blank" rel="noopener">Black and White Studio</a>
<a href="{TT}" target="_blank" rel="noopener">TikTok</a>
<a href="https://wa.me/{WA}" target="_blank" rel="noopener">WhatsApp</a>
</nav>
<p class="ftr-c">© <span data-year>2026</span> B Gray Pixels</p>
</div></footer>
<div id="lb" class="lb" hidden role="dialog" aria-modal="true" aria-label="Photo viewer">
<div class="lb-top"><span id="lbcount"></span><button type="button" class="lb-b" id="lbclose" aria-label="Close">Close</button></div>
<div class="lb-stage"><img id="lbimg" alt=""></div>
<div class="lb-bot"><button type="button" class="lb-b" id="lbprev" aria-label="Previous photo">Previous</button><p id="lbalt"></p><button type="button" class="lb-b" id="lbnext" aria-label="Next photo">Next</button></div>
</div>
<script src="/site.js" defer></script>
</body>
</html>
'''

def booking(first=False):
    svcs = ['Portraits', 'Fashion or brand', 'Wedding', 'Birthday', 'Maternity', 'Reels', 'Studio time']
    radios = ''.join(f'<label class="opt"><input type="radio" name="service" value="{s}"{" checked" if i == 0 else ""}><span>{s}</span></label>' for i, s in enumerate(svcs))
    return f'''<section id="book" class="book{" book-first" if first else ""}"><div class="wrap book-in">
<div class="book-l">
<h2 class="h-big">Book a shoot.</h2>
<p class="lead">Tell Brian what you have in mind and when. Your request opens in WhatsApp, written out and ready to send.</p>
<dl class="book-dl">
<div><dt>WhatsApp</dt><dd><a href="https://wa.me/{WA}" target="_blank" rel="noopener">+233 24 224 6854</a></dd></div>
<div><dt>Instagram</dt><dd><a href="{IG}b.gray.pixels/" target="_blank" rel="noopener">@b.gray.pixels</a></dd></div>
<div><dt>Prefer a form</dt><dd><a href="{FORM}" target="_blank" rel="noopener">Inquiry form</a></dd></div>
<div><dt>Studio</dt><dd>Accra, Ghana</dd></div>
</dl>
</div>
<div class="book-r">
<div id="sent" hidden><p class="sent-h">Your message is ready in WhatsApp.</p><p>Press send there and Brian will reply.</p><button type="button" class="btn btn-line" id="resetbtn">Start a new request</button></div>
<form id="bookform" action="https://wa.me/{WA}" method="get" target="_blank">
<fieldset><legend>What is the shoot?</legend><div class="opts">{radios}</div></fieldset>
<div class="row">
<label class="fld"><span>Your name</span><input required name="n" autocomplete="name"></label>
<div class="fld"><label for="datepick">Dates you have in mind</label><input type="date" id="datepick" form="datepick-only"><div id="datebox"><span id="datehint">Add as many dates as you like.</span></div></div>
</div>
<label class="fld"><span>The idea</span><textarea name="text" rows="4" required placeholder="Where, how many people, the look you want"></textarea></label>
<button type="submit" class="btn btn-white" id="bookbtn">{WAI}<span>Continue in WhatsApp</span></button>
</form>
</div>
</div></section>'''

P = {}
SH = {k: (k, t, n, imgs) for k, t, n, imgs in SHOOTS}

# ================= Home
hero = S('DdW7h0BjIk1-1')
index = ''.join(f'<li><a href="#s-{k}" data-k="{k}"><span class="ix-n">{i+1:02d}</span><span class="ix-t">{SH[k][1]}</span></a></li>' for i, k in enumerate(HOME_SHOOTS))
def shoot_block(k, i):
    _, t, n, imgs = SH[k]
    ims = imgs[:3]
    prints = ''.join(ph(S(src), '(min-width: 1000px) 34vw, 90vw' if j == 0 else '(min-width: 1000px) 22vw, 60vw', False, f'ph print p{j+1}') for j, src in enumerate(ims))
    return f'''<article class="shoot" id="s-{k}" data-k="{k}">
<header class="shoot-cap"><span class="ix-n">{i+1:02d}</span><h3>{t}</h3><p>{n}</p></header>
<div class="shoot-prints n{len(ims)}">{prints}</div>
</article>'''
shoots = ''.join(shoot_block(k, i) for i, k in enumerate(HOME_SHOOTS))
names = [
    ('Making Memories', 'Weddings, from bridal prep to the reception.', S('DgN4mUCCAdi-2'), '/contact-sheet#wedding', 'See the weddings'),
    ('Trendy Reels', 'Short-form video for salons, studios, stores and events.', S('_trendyreels-2'), IG + '_trendyreels/', 'Watch on Instagram'),
    ('The Black and White Studio', 'A creative space in Accra for photographers and videographers.', S('theblackandwhitestudio_-6'), '/book?service=Studio%20time', 'Ask about studio time'),
]
names_html = ''.join(f'''<li class="nm">
<a class="nm-print" href="{u}"{' target="_blank" rel="noopener"' if u.startswith('http') else ''}>{pic(s, "(min-width: 1000px) 28vw, 80vw")}</a>
<h3>{t}</h3><p>{d}</p><a class="lnk" href="{u}"{' target="_blank" rel="noopener"' if u.startswith('http') else ''}>{l}</a></li>''' for t, d, s, u, l in names)
home = f'''
<section class="intro"><div class="wrap intro-in">
<div class="intro-t">
<p class="kicker">Brian Ankapong-Gray, photographer, Accra</p>
<h1 class="h-hero">Elegance isn’t loud.<br>It’s intentional.</h1>
<p class="lead">Fashion, portraits and brand work, lit and styled in studio or on location. Weddings, reels and a studio of his own, too.</p>
<div class="acts"><a class="btn btn-white" href="#shoots">See the shoots</a><a class="btn btn-line" href="/book">Book a shoot</a></div>
</div>
<figure class="intro-print">{ph(hero, "(min-width: 1000px) 40vw, 90vw", True, "ph print")}<figcaption><span>Dipped in gold</span><span>The Black and White Studio, Accra</span></figcaption></figure>
</div></section>

<section id="shoots" class="shoots"><div class="wrap shoots-in">
<aside class="ix" aria-label="Shoots on this page">
<p class="kicker">Recent shoots</p>
<ol>{index}</ol>
<a class="lnk" href="/contact-sheet">Every shoot on the contact sheet</a>
</aside>
<div class="shoots-list">{shoots}</div>
</div></section>

<section class="worked"><div class="wrap worked-in"><p class="kicker">Worked with</p><ul>{"".join(f"<li>{c}</li>" for c in CLIENTS)}</ul></div></section>

<section id="names" class="names"><div class="wrap">
<div class="sec-t"><h2 class="h-big">Three more names.</h2><p class="lead">Beyond B Gray Pixels, Brian photographs weddings, makes reels for brands and runs a studio other creators can book.</p></div>
<ul class="nms">{names_html}</ul>
</div></section>

<section id="about" class="about"><div class="wrap about-in">
<figure class="about-print">{ph(S("linktree-portrait"), "(min-width: 1000px) 30vw, 80vw", False, "ph print")}<figcaption><span>Brian Ankapong-Gray</span></figcaption></figure>
<div class="about-t">
<h2 class="h-big">About Brian.</h2>
<p class="lead">Brian Ankapong-Gray is a commercial photographer and content creator in Accra, and creative head at <a href="{IG}muchvibe/" target="_blank" rel="noopener">Muchvibe</a>.</p>
<p>His shoots are planned before the camera comes out: the light, the backdrop, the wardrobe and the pose. The result is work that looks finished before it is edited, whether it is a campaign for a menswear label, a portrait of an artist or a birthday shoot.</p>
<p class="small">Clients and collaborators include {", ".join(CLIENTS[:-1])} and {CLIENTS[-1]}.</p>
</div>
</div></section>
{booking()}'''
P['index.html'] = page('/', 'B Gray Pixels | Photography by Brian Ankapong-Gray, Accra',
    'Fashion, portrait and brand photography by Brian Ankapong-Gray in Accra, Ghana. Weddings by Making Memories, reels by Trendy Reels, and The Black and White Studio.', home, cls='home')

# ================= Contact sheet (gallery)
frame = 0
rows = ''
tabs = ''.join(f'<a class="cs-tab" href="#{k}">{t}</a>' for k, t, _, _ in SHOOTS)
for k, t, n, imgs in SHOOTS:
    cells = ''
    for src in imgs:
        frame += 1
        cells += f'<li class="cs-f">{ph(S(src), "(min-width: 1000px) 18vw, 45vw", frame <= 6, "ph cs-ph")}<span class="cs-n">{frame:02d}</span></li>'
    rows += f'<section class="cs-strip" id="{k}"><header><h2>{t}</h2><p>{n}</p></header><ol class="cs-row">{cells}</ol></section>'
P['contact-sheet.html'] = page('/contact-sheet', 'Contact sheet | B Gray Pixels, Accra',
    'Every shoot by B Gray Pixels on one contact sheet: editorial, portraits, campaigns, birthdays, maternity and weddings in Accra.',
    f'''<section class="cs-head"><div class="wrap"><p class="kicker">Contact sheet</p><h1 class="h-big">Every shoot, frame by frame.</h1>
<p class="lead">{frame} frames from {len(SHOOTS)} shoots. Tap a frame to see it large.</p>
<nav class="cs-tabs" aria-label="Shoots">{tabs}</nav></div></section>
<section class="cs"><div class="wrap">{rows}</div></section>
<section class="cs-end"><div class="wrap"><h2 class="h-big">Want a shoot like these?</h2><div class="acts"><a class="btn btn-white" href="/book">Book a shoot</a></div></div></section>''',
    cur='/contact-sheet', cls='dark')

P['book.html'] = page('/book', 'Book a shoot | B Gray Pixels, Accra',
    'Book a portrait, fashion, wedding, reels or studio shoot with B Gray Pixels in Accra. Your request opens in WhatsApp, ready to send.', booking(True))
P['404.html'] = page('/404', 'Page not found | B Gray Pixels', 'This page does not exist.',
    '<section class="intro"><div class="wrap"><h1 class="h-big">This page is out of frame.</h1><div class="acts"><a class="btn btn-white" href="/">Go to the home page</a></div></div></section>', noindex=True)

for n, d in P.items():
    open(ROOT + n, 'w').write(d)
for old in ('gallery.html', 'photography.html', 'weddings.html', 'reels.html', 'studio.html', 'about.html'):
    if os.path.exists(ROOT + old): os.remove(ROOT + old)
print('built', list(P), 'frames', frame)
