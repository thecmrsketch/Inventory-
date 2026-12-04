# Builds the B Gray Pixels site: real pages with a shared header and footer.
import sys, os, json, html
sys.path.insert(0, os.path.dirname(__file__))
from manifest import PHOTO, HERO, WED, REELS, STUDIO, ABOUT
ROOT = '/home/user/Inventory-/b-gray-pixels/'
SITE = 'https://b-gray-pixels.vercel.app'
META = json.load(open(ROOT + '.imgmeta.json'))
WA = '233242246854'
FORM = 'https://forms.gle/oUj2tc1qLAAHU4TH8'
IG = 'https://www.instagram.com/'
e = html.escape

NAV = [('/photography', 'Photography'), ('/weddings', 'Weddings'), ('/reels', 'Reels'),
       ('/studio', 'Studio'), ('/about', 'About')]

def dims(slug):
    m = META[slug]; w, h = m['w'], m['h']
    sw = min(720, w); sh = round(h * sw / w)
    return w, h, sw, sh

def pic(slug, sizes, eager=False, alt=None):
    w, h, sw, sh = dims(slug)
    a = e(alt if alt is not None else META[slug]['alt'])
    load = 'loading="eager" fetchpriority="high"' if eager else 'loading="lazy"'
    return (f'<picture><source type="image/avif" srcset="/img/{slug}-720.avif {sw}w, /img/{slug}-1440.avif {w}w" sizes="{sizes}">'
            f'<img src="/img/{slug}-720.jpg" srcset="/img/{slug}-720.jpg {sw}w, /img/{slug}-1440.jpg {w}w" sizes="{sizes}" '
            f'width="{w}" height="{h}" alt="{a}" {load} decoding="async"></picture>')

def wall(items, eager=0, sizes='(min-width: 1100px) 30vw, (min-width: 640px) 45vw, 92vw'):
    out = []
    for i, (_, slug, alt) in enumerate(items):
        out.append(f'<a class="ph" href="/img/{slug}-1440.jpg" data-avif="/img/{slug}-1440.avif">{pic(slug, sizes, i < eager)}</a>')
    return '<div class="wall">\n' + '\n'.join(out) + '\n</div>'

def ldjson(page_name, path):
    g = [{
        "@type": "ProfessionalService", "@id": SITE + "/#business", "name": "B Gray Pixels",
        "description": "Lifestyle, commercial, portrait and wedding photography in Accra, Ghana, by Brian Ankapong-Gray.",
        "url": SITE + "/", "image": SITE + "/og-image.jpg", "telephone": "+" + WA,
        "address": {"@type": "PostalAddress", "addressLocality": "Accra", "addressCountry": "GH"},
        "areaServed": {"@type": "Country", "name": "Ghana"},
        "founder": {"@type": "Person", "name": "Brian Ankapong-Gray", "jobTitle": "Photographer"},
        "sameAs": [IG + "b.gray.pixels/", IG + "___makingmemories/", IG + "_trendyreels/",
                   IG + "theblackandwhitestudio_/", "https://www.tiktok.com/@iambgray564", "https://linktr.ee/bgraypixels"],
        "knowsAbout": ["Portrait photography", "Commercial photography", "Wedding photography", "Fashion photography", "Short-form video"]},
        {"@type": "WebPage", "@id": SITE + path, "url": SITE + path, "name": page_name, "about": {"@id": SITE + "/#business"}}]
    return '<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@graph": g}) + '</script>'

def page(path, title, desc, body, current=None, ogimg='/og-image.jpg', noindex=False):
    canon = SITE + path
    links = '\n'.join(f'<a href="{h}"{" aria-current=\"page\"" if h == current else ""}>{t}</a>' for h, t in NAV)
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="theme-color" content="#000000">
{'<meta name="robots" content="noindex">' if noindex else f'<link rel="canonical" href="{canon}">'}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="B Gray Pixels">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{canon}">
<meta property="og:image" content="{SITE}{ogimg}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=swap">
<link rel="stylesheet" href="/site.css">
{'' if noindex else ldjson(title, path)}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="top-in">
    <a class="mark" href="/" aria-label="B Gray Pixels home">B<i></i>Gray<i></i>Pixels</a>
    <nav class="links" aria-label="Main">
{links}
    </nav>
    <a class="book-btn" href="/book">Book a shoot</a>
    <details class="menu">
      <summary aria-label="Menu"><span>Menu</span></summary>
      <nav class="menu-panel" aria-label="Main">
{links}
<a href="/book">Book a shoot</a>
      </nav>
    </details>
  </div>
</header>
<main id="main">
{body}
</main>
<footer class="foot">
  <div class="foot-in">
    <div class="foot-brand">
      <a class="mark" href="/">B<i></i>Gray<i></i>Pixels</a>
      <p>Photography by Brian Ankapong-Gray. Accra, Ghana.</p>
    </div>
    <nav class="foot-col" aria-label="Pages">
      <a href="/photography">Photography</a><a href="/weddings">Weddings</a><a href="/reels">Reels</a>
      <a href="/studio">Studio</a><a href="/about">About</a><a href="/book">Book a shoot</a>
    </nav>
    <div class="foot-col">
      <a href="{IG}b.gray.pixels/" target="_blank" rel="noopener">Instagram</a>
      <a href="https://www.tiktok.com/@iambgray564" target="_blank" rel="noopener">TikTok</a>
      <a href="https://wa.me/{WA}" target="_blank" rel="noopener">WhatsApp</a>
      <a href="https://linktr.ee/bgraypixels" target="_blank" rel="noopener">Linktree</a>
    </div>
  </div>
  <p class="copy">© <span data-year>2026</span> B Gray Pixels</p>
</footer>
<dialog class="lb" aria-label="Photo viewer">
  <picture><source type="image/avif"><img alt=""></picture>
  <p class="lb-cap"></p>
  <button class="lb-x" type="button" aria-label="Close">Close</button>
  <button class="lb-prev" type="button" aria-label="Previous photo">Prev</button>
  <button class="lb-next" type="button" aria-label="Next photo">Next</button>
</dialog>
<script src="/site.js" defer></script>
</body>
</html>
'''

def lead(h1, text, actions=''):
    return f'<section class="lead"><h1>{h1}</h1><div class="lead-side"><p>{text}</p>{actions}</div></section>'

def btn(href, label, ghost=False, ext=False):
    t = ' target="_blank" rel="noopener"' if ext else ''
    return f'<a class="btn{" ghost" if ghost else ""}" href="{href}"{t}>{label}</a>'

PAGES = {}

# ---------- Home
hero = ''.join(pic(s, '(min-width: 900px) 18vw, 31vw', True) for _, s, _ in HERO)
featured = PHOTO[:6]
tiles = [
    ('/photography', 'Photography', 'Portraits, fashion, editorial and brand work.', PHOTO[10][1]),
    ('/weddings', 'Weddings', 'Making Memories, the wedding side of the studio.', WED[1][1]),
    ('/reels', 'Reels', 'Short-form video for brands and spaces, as Trendy Reels.', REELS[3][1]),
    ('/studio', 'Studio', 'The Black and White Studio, a space to shoot in.', STUDIO[0][1]),
]
tile_html = '\n'.join(f'<li><a href="{h}">{pic(s, "(min-width: 900px) 22vw, 45vw")}<span class="tile-t">{t}</span><span class="tile-d">{d}</span></a></li>' for h, t, d, s in tiles)
CLIENTS = ['Incredible Zigi', 'Glitz Africa Fashion Show', 'Fashion Fivar', 'Bespoke by Keller', 'BVEY Space', 'Luxe Hair by ET', 'Hairday and Beauty Bar', 'Talensi']
home = f'''
<section class="hero">
  <p class="hero-line">Lifestyle and commercial photography by Brian Ankapong-Gray, made in Accra, Ghana.</p>
  <div class="hero-strip">{hero}</div>
  <p class="wordmark" aria-hidden="true">B<i></i>Gray<i></i>Pixels</p>
  <div class="hero-act">{btn("/book", "Book a shoot")}{btn("/photography", "See the work", ghost=True)}</div>
</section>
<section class="band">
  <div class="band-head"><h2>Selected photography</h2><a class="more" href="/photography">See all photography</a></div>
  {wall(featured)}
</section>
<section class="band paper">
  <div class="band-head"><h2>What he shoots</h2></div>
  <ul class="tiles">{tile_html}</ul>
</section>
<section class="band">
  <div class="band-head"><h2>Clients and collaborators</h2></div>
  <ul class="clients">{"".join(f"<li>{c}</li>" for c in CLIENTS)}</ul>
</section>
<section class="cta">
  <h2>Have a shoot in mind?</h2>
  <p>Tell Brian what you're planning and when. He replies on WhatsApp.</p>
  <div class="acts">{btn("/book", "Book a shoot")}{btn(f"https://wa.me/{WA}", "Message on WhatsApp", ghost=True, ext=True)}</div>
</section>'''
PAGES['index.html'] = page('/', 'B Gray Pixels | Photographer in Accra, Ghana',
    'Lifestyle, commercial, portrait and wedding photography in Accra by Brian Ankapong-Gray. Book a shoot.', home)

# ---------- Photography
PAGES['photography.html'] = page('/photography', 'Photography | B Gray Pixels, Accra',
    'Portrait, fashion, editorial and commercial photography by Brian Ankapong-Gray in Accra, Ghana.',
    lead('Photography', 'Portraits, fashion, editorial and brand work, shot in studio and on location around Accra.',
         btn(IG + 'b.gray.pixels/', 'More on Instagram', ext=True)) + f'<section class="band">{wall(PHOTO, eager=3)}</section>' +
    f'<section class="cta"><h2>Book a portrait or brand shoot</h2><div class="acts">{btn("/book", "Book a shoot")}</div></section>',
    current='/photography', ogimg=f'/img/{PHOTO[0][1]}-1440.jpg')

# ---------- Weddings
PAGES['weddings.html'] = page('/weddings', 'Wedding photography | Making Memories by B Gray Pixels',
    'Wedding photography in Accra, Ghana: bridal prep, portraits, ceremonies and receptions, by Making Memories.',
    lead('Weddings', 'Making Memories is the wedding side of the studio: bridal prep, portraits, the ceremony and the reception.',
         btn(IG + '___makingmemories/', 'Open @___makingmemories', ext=True)) + f'<section class="band">{wall(WED, eager=3)}</section>' +
    f'<section class="cta"><h2>Getting married?</h2><p>Send your date and venue to check availability.</p><div class="acts">{btn("/book?service=Wedding", "Check your date")}</div></section>',
    current='/weddings', ogimg=f'/img/{WED[0][1]}-1440.jpg')

# ---------- Reels
reel_html = '\n'.join(f'<li><a href="{IG}_trendyreels/" target="_blank" rel="noopener">{pic(s, "(min-width: 900px) 15vw, 45vw", i < 3)}</a></li>' for i, (_, s, _) in enumerate(REELS))
PAGES['reels.html'] = page('/reels', 'Reels | Trendy Reels by B Gray Pixels',
    'Short-form video for brands, salons, spaces and events in Accra, by Trendy Reels.',
    lead('Reels', 'Short-form video for brands, salons, spaces and events, published as Trendy Reels. Tap a cover to watch on Instagram.',
         btn(IG + '_trendyreels/', 'Open @_trendyreels', ext=True)) +
    f'<section class="band"><ul class="reels">{reel_html}</ul></section>' +
    f'<section class="cta"><h2>Need reels for your brand?</h2><div class="acts">{btn("/book?service=Reels", "Book reels")}</div></section>',
    current='/reels', ogimg=f'/img/{REELS[3][1]}-1440.jpg')

# ---------- Studio
PAGES['studio.html'] = page('/studio', 'The Black and White Studio | B Gray Pixels, Accra',
    'The Black and White Studio in Accra: a creative space for photographers and videographers.',
    lead('The Black and White Studio', 'A creative space in Accra for photographers and videographers, with lighting and backdrops ready to shoot.',
         btn(IG + 'theblackandwhitestudio_/', 'Open @theblackandwhitestudio_', ext=True)) + f'<section class="band">{wall(STUDIO, eager=3)}</section>' +
    f'<section class="cta"><h2>Book studio time</h2><div class="acts">{btn("/book?service=Studio%20time", "Ask about studio time")}</div></section>',
    current='/studio', ogimg=f'/img/{STUDIO[0][1]}-1440.jpg')

# ---------- About
ab = ABOUT[0][1]
ventures = [('/photography', 'B Gray Pixels', 'Lifestyle, commercial and portrait photography.'),
            ('/weddings', 'Making Memories', 'Wedding photography.'),
            ('/reels', 'Trendy Reels', 'Short-form video and content.'),
            ('/studio', 'The Black and White Studio', 'A creative space for photographers and videographers.')]
vl = ''.join(f'<li><a href="{h}"><b>{t}</b><span>{d}</span></a></li>' for h, t, d in ventures)
PAGES['about.html'] = page('/about', 'About Brian Ankapong-Gray | B Gray Pixels',
    'Brian Ankapong-Gray is a commercial photographer and content creator based in Accra, Ghana.',
    f'''<section class="about">
  <div class="about-pic">{pic(ab, "(min-width: 900px) 40vw, 92vw", True)}</div>
  <div class="about-txt">
    <h1>About</h1>
    <p class="big">Brian Ankapong-Gray is a commercial photographer and content creator based in Accra, Ghana.</p>
    <p>B Gray Pixels is where his portrait, fashion and brand work lives. He is also creative head at <a href="{IG}muchvibe/" target="_blank" rel="noopener">Muchvibe</a>, and runs three more names of his own:</p>
    <ul class="ventures">{vl}</ul>
    <p>Clients and collaborators include {", ".join(CLIENTS[:-1])} and {CLIENTS[-1]}.</p>
    <div class="acts">{btn("/book", "Book a shoot")}</div>
  </div>
</section>''', current='/about', ogimg=f'/img/{ab}-1440.jpg')

# ---------- Book
services = ['Portrait session', 'Brand or commercial shoot', 'Wedding', 'Birthday shoot', 'Maternity', 'Reels', 'Studio time', 'Something else']
opts = ''.join(f'<option>{s}</option>' for s in services)
PAGES['book.html'] = page('/book', 'Book a shoot | B Gray Pixels, Accra',
    'Book a portrait, brand, wedding or reels shoot with B Gray Pixels in Accra. Message on WhatsApp or fill in the inquiry form.',
    f'''<section class="book">
  <div class="book-intro">
    <h1>Book a shoot</h1>
    <p class="big">Tell Brian what you're planning, where, and when.</p>
    <p>The fastest way is WhatsApp. Fill this in and it opens a message to him, ready to send. You can also use the full inquiry form.</p>
    <div class="acts">{btn(f"https://wa.me/{WA}", "Message on WhatsApp", ext=True)}{btn(FORM, "Open the inquiry form", ghost=True, ext=True)}</div>
  </div>
  <form class="bform" action="https://wa.me/{WA}" method="get" target="_blank">
    <label>Your name<input name="n" autocomplete="name" required></label>
    <label>What do you need?<select name="s">{opts}</select></label>
    <label>Date, if you have one<input name="d" type="date"></label>
    <label>Details<textarea name="text" rows="5" placeholder="Location, number of people, the look you want" required></textarea></label>
    <button class="btn" type="submit">Send on WhatsApp</button>
    <p class="fine">This opens WhatsApp with your message filled in. Nothing is sent until you press send there.</p>
  </form>
</section>''', current='/book')

# ---------- 404
PAGES['404.html'] = page('/404', 'Page not found | B Gray Pixels', 'This page does not exist.',
    lead('Page not found', 'That address does not match a page on this site.', btn('/', 'Go to the home page')), noindex=True)

for name, doc in PAGES.items():
    open(ROOT + name, 'w').write(doc)
print('pages:', list(PAGES))
