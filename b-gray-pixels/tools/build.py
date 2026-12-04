# Builds the B Gray Pixels site: real pages sharing one header and footer.
import sys, os, json, html
sys.path.insert(0, os.path.dirname(__file__))
from manifest import PHOTO, HERO, WED, REELS, STUDIO, ABOUT, CATS
ROOT = '/home/user/Inventory-/b-gray-pixels/'
SITE = 'https://b-gray-pixels.vercel.app'
META = json.load(open(ROOT + '.imgmeta.json'))
WA = '233242246854'
FORM = 'https://forms.gle/oUj2tc1qLAAHU4TH8'
IG = 'https://www.instagram.com/'
e = html.escape
S = {s: (src, alt) for grp in (PHOTO, HERO, WED, REELS, STUDIO, ABOUT) for src, s, alt in grp}
def slug(short): return 'bgray-pixels-' + short

NAV = [('/photography', 'Photography'), ('/weddings', 'Weddings'), ('/reels', 'Reels'), ('/studio', 'Studio'), ('/about', 'About')]
CLIENTS = ['Incredible Zigi', 'Glitz Africa Fashion Show', 'Fashion Fivar', 'Bespoke by Keller', 'BVEY Space', 'Luxe Hair by ET', 'Talensi']

ARROW = '<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
WAICO = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.4-.3Z"/></svg>'

def dims(s):
    m = META[s]; w, h = m['w'], m['h']; sw = min(720, w)
    return w, h, sw

def pic(s, sizes, eager=False, cls=''):
    w, h, sw = dims(s)
    load = 'loading="eager" fetchpriority="high"' if eager else 'loading="lazy"'
    c = f' class="{cls}"' if cls else ''
    return (f'<picture><source type="image/avif" srcset="/img/{s}-720.avif {sw}w, /img/{s}-1440.avif {w}w" sizes="{sizes}">'
            f'<img{c} src="/img/{s}-720.jpg" srcset="/img/{s}-720.jpg {sw}w, /img/{s}-1440.jpg {w}w" sizes="{sizes}" '
            f'width="{w}" height="{h}" alt="{e(META[s]["alt"])}" {load} decoding="async"></picture>')

def ph(s, sizes, eager=False, cat=None, cls='ph'):
    c = f' data-cat="{cat}"' if cat else ''
    return f'<a class="{cls}" href="/img/{s}-1440.jpg" data-avif="/img/{s}-1440.avif"{c}>{pic(s, sizes, eager)}</a>'

def masonry(items, eager=3, cats=False):
    sizes = '(min-width: 1100px) 31vw, (min-width: 700px) 46vw, 46vw'
    return '<div class="masonry">' + ''.join(
        ph(s, sizes, i < eager, CATS[s.replace('bgray-pixels-', '')] if cats else None) for i, (_, s, _) in enumerate(items)) + '</div>'

def btn(href, label, kind='dark', ext=False, icon=''):
    t = ' target="_blank" rel="noopener"' if ext else ''
    return f'<a class="btn btn-{kind}" href="{href}"{t}>{icon}<span>{label}</span></a>'

def ldjson(name, path):
    g = [{"@type": "ProfessionalService", "@id": SITE + "/#business", "name": "B Gray Pixels",
          "description": "Fashion, portrait, commercial and wedding photography in Accra, Ghana, by Brian Ankapong-Gray.",
          "url": SITE + "/", "image": SITE + "/og-image.jpg", "telephone": "+" + WA,
          "address": {"@type": "PostalAddress", "addressLocality": "Accra", "addressCountry": "GH"},
          "areaServed": {"@type": "Country", "name": "Ghana"},
          "founder": {"@type": "Person", "name": "Brian Ankapong-Gray", "jobTitle": "Photographer"},
          "sameAs": [IG + "b.gray.pixels/", IG + "___makingmemories/", IG + "_trendyreels/", IG + "theblackandwhitestudio_/",
                     "https://www.tiktok.com/@iambgray564", "https://linktr.ee/bgraypixels"]},
         {"@type": "WebPage", "@id": SITE + path, "url": SITE + path, "name": name, "about": {"@id": SITE + "/#business"}}]
    return '<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@graph": g}) + '</script>'

def page(path, title, desc, body, current=None, og='/og-image.jpg', noindex=False, cls=''):
    links = ''.join(f'<a href="{h}"{" aria-current=\"page\"" if h == current else ""}>{t}</a>' for h, t in NAV)
    return f'''<!doctype html>
<html lang="en" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="theme-color" content="#ffffff">
{'<meta name="robots" content="noindex">' if noindex else f'<link rel="canonical" href="{SITE}{path}">'}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="B Gray Pixels">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:image" content="{SITE}{og}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/fonts/satoshi-500.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css">
{'' if noindex else ldjson(title, path)}
</head>
<body class="{cls}">
<a class="skip" href="#main">Skip to content</a>
<header class="hdr">
  <div class="wrap hdr-in">
    <a class="logo" href="/" aria-label="B Gray Pixels, home">B<i></i>Gray<i></i>Pixels</a>
    <nav class="nav" aria-label="Main">{links}</nav>
    <a class="btn btn-dark btn-sm hdr-cta" href="/book"><span>Book a shoot</span></a>
    <details class="mnav">
      <summary aria-label="Open menu"><span class="bars" aria-hidden="true"></span></summary>
      <nav class="mnav-panel" aria-label="Main">{links}<a href="/book">Book a shoot</a></nav>
    </details>
  </div>
</header>
<main id="main">
{body}
</main>
<footer class="ftr">
  <div class="wrap">
    <div class="ftr-top">
      <div>
        <a class="logo logo-lg" href="/">B<i></i>Gray<i></i>Pixels</a>
        <p class="ftr-note">Fashion, portrait and commercial photography by Brian Ankapong-Gray. Based in Accra, Ghana.</p>
      </div>
      <nav class="ftr-col" aria-label="Pages"><p>Pages</p>{links}<a href="/book">Book a shoot</a></nav>
      <div class="ftr-col"><p>Follow</p>
        <a href="{IG}b.gray.pixels/" target="_blank" rel="noopener">Instagram</a>
        <a href="{IG}___makingmemories/" target="_blank" rel="noopener">Making Memories</a>
        <a href="{IG}_trendyreels/" target="_blank" rel="noopener">Trendy Reels</a>
        <a href="https://www.tiktok.com/@iambgray564" target="_blank" rel="noopener">TikTok</a>
      </div>
      <div class="ftr-col"><p>Contact</p>
        <a href="https://wa.me/{WA}" target="_blank" rel="noopener">WhatsApp</a>
        <a href="{FORM}" target="_blank" rel="noopener">Inquiry form</a>
      </div>
    </div>
    <div class="ftr-bot"><span>© <span data-year>2026</span> B Gray Pixels</span><span>Accra, Ghana</span></div>
  </div>
</footer>
<div class="lb" hidden role="dialog" aria-modal="true" aria-label="Photo viewer">
  <span class="lb-count"></span>
  <button class="lb-btn lb-x" type="button" aria-label="Close"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>
  <button class="lb-btn lb-prev" type="button" aria-label="Previous photo"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
  <button class="lb-btn lb-next" type="button" aria-label="Next photo"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
  <figure class="lb-fig"><img alt=""><figcaption></figcaption></figure>
</div>
<script src="/site.js" defer></script>
</body>
</html>
'''

def intro(h1, text, actions='', extra=''):
    return f'''<section class="intro wrap">
  <h1 class="h-xl">{h1}</h1>
  <div class="intro-side"><p class="lede">{text}</p>{f'<div class="acts">{actions}</div>' if actions else ''}</div>
</section>{extra}'''

def cta(title, text, actions):
    return f'''<section class="cta"><div class="wrap cta-in">
  <h2 class="h-lg">{title}</h2>
  <div><p class="lede">{text}</p><div class="acts">{actions}</div></div>
</div></section>'''

P = {}

# ---------------- Home
slides = [(S_, a) for _, S_, a in HERO] + [(PHOTO[0][1], PHOTO[0][2]), (PHOTO[1][1], PHOTO[1][2])]
caps = ['Glitz Africa Fashion Show', 'Night session, Accra', 'Bridal reception look', 'Gold, an editorial', 'Incredible Zigi']
slide_html = ''.join(
    f'<figure class="slide{" on" if i == 0 else ""}" data-cap="{e(caps[i])}">{pic(s, "(min-width: 900px) 46vw, 100vw", i == 0)}</figure>'
    for i, (s, _) in enumerate(slides))
sel = [PHOTO[1][1], PHOTO[0][1], PHOTO[6][1], PHOTO[4][1], PHOTO[2][1], PHOTO[5][1]]
sel_html = ''.join(ph(s, '(min-width: 900px) 40vw, 100vw', cls=f'ph g{i+1}') for i, s in enumerate(sel))
services = [
    ('/photography', 'Portraits and fashion', 'Editorial, brand and personal portraits, in studio or on location.', PHOTO[13][1]),
    ('/weddings', 'Weddings', 'Bridal prep to the last dance, under the Making Memories name.', WED[1][1]),
    ('/reels', 'Reels', 'Short-form video for brands, salons and spaces, as Trendy Reels.', REELS[1][1]),
    ('/studio', 'Studio hire', 'The Black and White Studio, a space for photographers and videographers.', STUDIO[2][1]),
]
svc_html = ''.join(f'''<li><a class="svc" href="{h}">
  <span class="svc-t">{t}</span><span class="svc-d">{d}</span>
  <span class="svc-img">{pic(s, "160px")}</span><span class="svc-go">{ARROW}</span></a></li>''' for h, t, d, s in services)
home = f'''
<section class="hero wrap">
  <div class="hero-txt">
    <p class="kicker">Brian Ankapong-Gray, photographer in Accra</p>
    <h1 class="h-hero">Portraits with presence.</h1>
    <p class="lede">Fashion, portrait and commercial photography for people and brands who want to be seen properly.</p>
    <div class="acts">{btn("/photography", "View the work")}{btn("/book", "Book a shoot", "line")}</div>
  </div>
  <div class="hero-media">
    <div class="slides" aria-roledescription="slideshow">{slide_html}</div>
    <div class="slide-meta"><span class="slide-cap">{caps[0]}</span><span class="slide-n"><b>01</b> / {len(slides):02d}</span></div>
  </div>
</section>
<section class="logos"><div class="wrap logos-in"><span class="logos-k">Worked with</span><ul>{"".join(f"<li>{c}</li>" for c in CLIENTS)}</ul></div></section>
<section class="sec wrap">
  <div class="sec-head"><h2 class="h-lg">Selected work</h2><a class="link" href="/photography">View all photography {ARROW}</a></div>
  <div class="feature">{sel_html}</div>
</section>
<section class="sec sec-soft"><div class="wrap">
  <div class="sec-head"><h2 class="h-lg">What Brian does</h2></div>
  <ul class="svcs">{svc_html}</ul>
</div></section>
<section class="sec sec-dark"><div class="wrap story">
  <div class="story-main">{ph(WED[0][1], "(min-width: 900px) 50vw, 100vw", cls="ph ph-dark")}</div>
  <div class="story-txt">
    <p class="kicker">Making Memories</p>
    <h2 class="h-lg">Weddings, start to finish.</h2>
    <p class="lede">The bride getting ready, the groom before the aisle, the friends who make the day, and the portraits you will keep.</p>
    <div class="story-pair">{ph(WED[3][1], "(min-width: 900px) 20vw, 45vw", cls="ph ph-dark")}{ph(WED[4][1], "(min-width: 900px) 20vw, 45vw", cls="ph ph-dark")}</div>
    <div class="acts">{btn("/weddings", "See wedding work", "light")}</div>
  </div>
</div></section>
<section class="sec wrap about-teaser">
  <div class="at-img">{pic(ABOUT[0][1], "(min-width: 900px) 34vw, 100vw")}</div>
  <div class="at-txt">
    <p class="kicker">About</p>
    <p class="h-md">Brian Ankapong-Gray is a commercial photographer and content creator based in Accra. He is also creative head at Muchvibe.</p>
    <a class="link" href="/about">More about Brian {ARROW}</a>
  </div>
</section>
{cta("Have a shoot in mind?", "Tell Brian what you're planning and when. He replies on WhatsApp, usually the same day.",
     btn("/book", "Book a shoot") + btn(f"https://wa.me/{WA}", "WhatsApp", "line", True, WAICO))}'''
P['index.html'] = page('/', 'B Gray Pixels | Fashion and portrait photographer in Accra',
    'Fashion, portrait, commercial and wedding photography in Accra, Ghana, by Brian Ankapong-Gray. Book a shoot.', home, cls='home')

# ---------------- Photography
cats = ['All', 'Portraits', 'Fashion', 'Birthdays', 'Maternity']
chips = '<div class="chips" role="group" aria-label="Filter photos">' + ''.join(
    f'<button type="button" class="chip" data-f="{c}" aria-pressed="{"true" if c == "All" else "false"}">{c}</button>' for c in cats) + '</div>'
P['photography.html'] = page('/photography', 'Photography | B Gray Pixels, Accra',
    'Portrait, fashion, birthday and maternity photography by Brian Ankapong-Gray in Accra, Ghana.',
    intro('Photography', 'Portraits, fashion and editorial work, shot in studio and on location around Accra.',
          btn('/book', 'Book a shoot') + btn(IG + 'b.gray.pixels/', 'Instagram', 'line', True)) +
    f'<section class="wrap gal">{chips}{masonry(PHOTO, cats=True)}</section>' +
    cta('Book a portrait or brand shoot', 'Send the idea, the date and the location.', btn('/book', 'Book a shoot')),
    current='/photography', og=f'/img/{PHOTO[0][1]}-1440.jpg')

# ---------------- Weddings
P['weddings.html'] = page('/weddings', 'Wedding photography in Accra | Making Memories',
    'Wedding photography in Accra, Ghana, by Making Memories: bridal prep, portraits, ceremonies and receptions.',
    intro('Weddings', 'Making Memories is the wedding side of Brian’s work: bridal prep, portraits, the ceremony and the reception.',
          btn('/book?service=Wedding', 'Check your date') + btn(IG + '___makingmemories/', 'Instagram', 'line', True)) +
    f'<section class="wrap gal">{masonry(WED)}</section>' +
    cta('Getting married?', 'Send your date and venue to check availability.', btn('/book?service=Wedding', 'Check your date')),
    current='/weddings', og=f'/img/{WED[0][1]}-1440.jpg')

# ---------------- Reels
PLAY = '<span class="play" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M7 5l8 5-8 5z" fill="currentColor"/></svg></span>'
reel_html = ''.join(f'<li><a class="reel" href="{IG}_trendyreels/" target="_blank" rel="noopener">{pic(s, "(min-width: 900px) 22vw, 46vw", i < 4)}{PLAY}</a></li>'
                    for i, (_, s, _) in enumerate(REELS))
P['reels.html'] = page('/reels', 'Reels | Trendy Reels by B Gray Pixels',
    'Short-form video for brands, salons, spaces and events in Accra, by Trendy Reels.',
    intro('Reels', 'Short-form video for brands, salons, spaces and events, published as Trendy Reels. Tap a cover to watch on Instagram.',
          btn('/book?service=Reels', 'Book reels') + btn(IG + '_trendyreels/', 'Instagram', 'line', True)) +
    f'<section class="wrap gal"><ul class="reels">{reel_html}</ul></section>' +
    cta('Need reels for your brand?', 'Tell Brian about the space, the product or the event.', btn('/book?service=Reels', 'Book reels')),
    current='/reels', og=f'/img/{REELS[1][1]}-1440.jpg')

# ---------------- Studio
P['studio.html'] = page('/studio', 'The Black and White Studio | Accra',
    'The Black and White Studio in Accra: a creative space for photographers and videographers.',
    intro('The Black and White Studio', 'A creative space in Accra for photographers and videographers.',
          btn('/book?service=Studio%20time', 'Ask about studio time') + btn(IG + 'theblackandwhitestudio_/', 'Instagram', 'line', True)) +
    f'<section class="wrap gal">{masonry(STUDIO)}</section>' +
    cta('Book studio time', 'Send the date, the hours you need and what you are shooting.', btn('/book?service=Studio%20time', 'Ask about studio time')),
    current='/studio', og=f'/img/{STUDIO[0][1]}-1440.jpg')

# ---------------- About
ventures = [('/photography', 'B Gray Pixels', 'Fashion, portrait and commercial photography'),
            ('/weddings', 'Making Memories', 'Wedding photography'),
            ('/reels', 'Trendy Reels', 'Short-form video'),
            ('/studio', 'The Black and White Studio', 'A space for photographers and videographers')]
vl = ''.join(f'<li><a href="{h}"><span class="v-t">{t}</span><span class="v-d">{d}</span>{ARROW}</a></li>' for h, t, d in ventures)
P['about.html'] = page('/about', 'About Brian Ankapong-Gray | B Gray Pixels',
    'Brian Ankapong-Gray is a commercial photographer and content creator based in Accra, Ghana.',
    f'''<section class="wrap about">
  <div class="about-img">{pic(ABOUT[0][1], "(min-width: 900px) 40vw, 100vw", True)}</div>
  <div class="about-txt">
    <h1 class="h-xl">About</h1>
    <p class="h-md">Brian Ankapong-Gray is a commercial photographer and content creator based in Accra, Ghana.</p>
    <p>B Gray Pixels is where his fashion, portrait and brand work lives. He is also creative head at <a href="{IG}muchvibe/" target="_blank" rel="noopener">Muchvibe</a>.</p>
    <h2 class="h-sm">His work</h2>
    <ul class="ventures">{vl}</ul>
    <h2 class="h-sm">Worked with</h2>
    <p class="muted">{", ".join(CLIENTS)}.</p>
    <div class="acts">{btn("/book", "Book a shoot")}</div>
  </div>
</section>''', current='/about', og=f'/img/{ABOUT[0][1]}-1440.jpg')

# ---------------- Book
svcs = ['Portraits', 'Fashion or brand', 'Wedding', 'Birthday', 'Maternity', 'Reels', 'Studio time', 'Something else']
radios = ''.join(f'<label class="pill"><input type="radio" name="s" value="{s}"{" checked" if i == 0 else ""}><span>{s}</span></label>' for i, s in enumerate(svcs))
P['book.html'] = page('/book', 'Book a shoot | B Gray Pixels, Accra',
    'Book a portrait, fashion, wedding or reels shoot with B Gray Pixels in Accra. Message on WhatsApp or use the inquiry form.',
    f'''<section class="wrap book">
  <div class="book-txt">
    <h1 class="h-xl">Book a shoot</h1>
    <p class="lede">Tell Brian what you're planning, where and when. Fill this in and WhatsApp opens with your message ready to send.</p>
    <ul class="contact">
      <li><span>WhatsApp</span><a href="https://wa.me/{WA}" target="_blank" rel="noopener">+233 24 224 6854</a></li>
      <li><span>Inquiry form</span><a href="{FORM}" target="_blank" rel="noopener">Open the form</a></li>
      <li><span>Instagram</span><a href="{IG}b.gray.pixels/" target="_blank" rel="noopener">@b.gray.pixels</a></li>
    </ul>
  </div>
  <form class="bform" action="https://wa.me/{WA}" method="get" target="_blank">
    <fieldset><legend>What do you need?</legend><div class="pills">{radios}</div></fieldset>
    <div class="row2">
      <label class="fld"><span>Your name</span><input name="n" autocomplete="name" required></label>
      <label class="fld"><span>Date, if you have one</span><input name="d" type="date"></label>
    </div>
    <label class="fld"><span>Tell Brian about it</span><textarea name="text" rows="5" placeholder="Location, number of people, the look you want" required></textarea></label>
    <button class="btn btn-dark btn-wide" type="submit">{WAICO}<span>Send on WhatsApp</span></button>
    <p class="fine">Nothing is sent until you press send in WhatsApp.</p>
  </form>
</section>''', current='/book')

P['404.html'] = page('/404', 'Page not found | B Gray Pixels', 'This page does not exist.',
    intro('Page not found', 'That address does not match a page on this site.', btn('/', 'Go to the home page')), noindex=True)

for n, d in P.items():
    open(ROOT + n, 'w').write(d)
print('built', list(P))
