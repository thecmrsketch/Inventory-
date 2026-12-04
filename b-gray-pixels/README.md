# B Gray Pixels website

A static site: open `index.html`, or host the folder anywhere (Vercel, Netlify, GitHub Pages).

## Adding photos

Every photo slot waits for a named file in `images/`. Until the file exists the
slot shows a gray pixel mosaic with the file name it wants. Drop JPGs in with
these names and they appear, no code changes needed:

- `hero.jpg` (landscape, 3:2)
- `work-01.jpg` to `work-08.jpg`
- `wedding-01.jpg` to `wedding-05.jpg` (landscape; `wedding-01` is a wide banner)
- `estate-01.jpg` to `estate-05.jpg` (landscape; `estate-01` is a wide banner)
- `studio-01.jpg` to `studio-03.jpg`
- `about.jpg` (portrait, 4:5)

Export around 2000px on the long edge. To add more slots, copy a
`<figure class="slot" data-src="images/NAME.jpg"></figure>` line in `index.html`.

## Tabs

Photography, Weddings, Real estate, Studio, About, Contact. Each is a `<section class="panel">`
in `index.html`; add a section and a matching link in the top bar to add a tab.
