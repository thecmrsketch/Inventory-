# B Gray Pixels website

A static site: open `index.html`, or host the folder anywhere (Vercel, Netlify, GitHub Pages).

## Adding photos

Every photo slot waits for a named file in `images/`. Until the file exists the
slot shows a gray pixel mosaic with the file name it wants. Drop JPGs in with
these names and they appear, no code changes needed:

- `hero-1.jpg` to `hero-3.jpg` (portrait)
- `work-01.jpg` to `work-08.jpg`
- `wedding-01.jpg` to `wedding-06.jpg` (portrait)
- `reel-01.jpg` to `reel-04.jpg` (9:16 covers)
- `estate-01.jpg` to `estate-05.jpg` (landscape; `estate-01` is a wide banner)
- `studio-01.jpg` to `studio-03.jpg`
- `about.jpg` (square)

Export around 2000px on the long edge. To add more slots, copy a
`<figure class="slot" data-src="images/NAME.jpg"></figure>` line in `index.html`.

## Tabs

Photography, Weddings, Reels, Real estate, Studio, About, Book. Each is a `<section class="panel">`
in `index.html`; add a section and a matching link in the top bar to add a tab.

The photos currently in `images/` are low-resolution crops from Instagram, for the pitch only. Replace them with originals before launch.
