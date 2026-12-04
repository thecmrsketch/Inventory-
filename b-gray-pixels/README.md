# B Gray Pixels website

A static site: open `index.html`, or host the folder anywhere (Vercel, Netlify, GitHub Pages).

## Adding photos

Every photo slot waits for a named file in `images/`. Until the file exists the
slot shows a gray pixel mosaic with the file name it wants. Drop JPGs in with
these names and they appear, no code changes needed:

- `hero-1.jpg` to `hero-3.jpg`
- `work-01.jpg` to `work-12.jpg`
- `wedding-01.jpg` to `wedding-09.jpg`
- `reel-01.jpg` to `reel-06.jpg`, `estate-01.jpg` to `estate-06.jpg`, `studio-01.jpg` to `studio-06.jpg` (tall, 9:16)
- `about.jpg` (square)

All slots are portrait. Export around 2000px on the long edge. To add more slots, copy a
`<figure class="slot" data-src="images/NAME.jpg"></figure>` line in `index.html`.

## Tabs

Photography, Weddings, Reels, Real estate, Studio, About, Book. Each is a `<section class="panel">`
in `index.html`; add a section and a matching link in the top bar to add a tab.

The photos currently in `images/` were saved from his public Instagram posts for the pitch (`work-09` to `work-11` are low-resolution crops). Replace them with his originals before launch.
