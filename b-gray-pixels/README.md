# B Gray Pixels website

A static site for Brian Ankapong-Gray (B Gray Pixels), Accra. Real pages, no
framework, no build step needed to serve it:

| Page | File |
| --- | --- |
| Home | `index.html` |
| Photography | `photography.html` |
| Weddings (Making Memories) | `weddings.html` |
| Reels (Trendy Reels) | `reels.html` |
| Studio (The Black and White Studio) | `studio.html` |
| About | `about.html` |
| Book a shoot | `book.html` |

`site.css` and `site.js` are shared. The typeface is Satoshi (Indian Type Foundry, free licence via Fontshare), self-hosted in `fonts/`. The script is only an enhancement: menu
closing, the photo viewer and the WhatsApp booking message. Every page works
with JavaScript off.

## Photos

`img/` holds each photo as AVIF and JPG at 720px and 1440px wide, with
descriptive file names (`bgray-pixels-<subject>-<size>.<ext>`). Pages use
`<picture>` with `srcset`, fixed `width`/`height`, and lazy loading below the fold.

The current photos were saved from his public Instagram posts for the pitch.
Swap in his originals before launch: replace the file, keeping its name.

## Deploying

`vercel.json` turns on clean URLs (`/photography`), sets security and cache
headers, and serves `/img/*` from this repository through the jsDelivr CDN,
pinned to a commit. When the project is connected to Vercel through Git,
remove that rewrite so Vercel serves `img/` directly.

## Where the pages come from

`tools/build.py` generates the HTML from `tools/manifest.py` (which photo goes
on which page, its alt text and file name); `tools/images.py` makes the photo
sizes. Their source-photo paths point at a local working folder, so for small
text changes just edit the HTML directly.

While the Vercel project is not connected to this repo, `api/site.js` serves
the pages from a pinned commit; update the commit ID in it and in
`vercel.json` when deploying a change.
