---
name: portfolio-arranger
description: Add a private drag-and-drop "arrange" page to a static photography portfolio site, so the owner can reorder photos per section on a phone or computer and paste the order back to Claude to apply. Use when building or updating a portfolio site for a photographer or creative, when asked for the "arranger", "rearranger", "arrange page" or "photo order backend", or when the owner sends text that starts with "ARRANGE ORDER" and asks to apply it.
---

# Portfolio arranger

A private page at `/arrange` (not linked, `noindex`) that shows every photo list on the site as
draggable tiles, grouped into sections (home portfolio, gallery, weddings, reels…). The owner drags
photos into order, taps **Done · copy order**, and pastes the text to Claude. Claude applies it with
`apply_order.py`, rebuilds and redeploys. First used on the CMR Studios site, then made generic for
B Gray Pixels (`b-gray-pixels/` in this repo is the reference implementation).

Two modes: **set it up** on a site, or **apply an order** the owner pasted.

## Files in `kit/`

| File | Goes to | Notes |
| --- | --- | --- |
| `arrange.html` | site root | No inline script, so it works under a strict `script-src 'self'` CSP |
| `arrange.css` | site root | Neutral dark UI; brand with `--accent`, `--bg`, `--ink` |
| `arrange.js` | site root | Reads `/arrange-data.json`; touch and mouse drag; copies the order as text |
| `apply_order.py` | the site's `tools/` | Turns pasted text into `content/order.json`, validating every id |

## The contract (what the site's build must do)

1. **Read** `content/order.json` (may not exist yet): `{ "<section id>": ["<photo id>", ...] }`.
   For each list it renders, reorder its default list with this rule, so new photos never vanish:
   ```python
   def arranged(key, default):
       want = [x for x in ORDER.get(key, []) if x in default]
       return want + [x for x in default if x not in want]
   ```
2. **Write** `arrange-data.json` at the site root on every build:
   ```json
   { "site": "Name",
     "sections": [ { "id": "gallery", "title": "Gallery page",
                     "hint": "What this order controls, in plain words.",
                     "top": 10, "topLabel": "above the fold on a laptop",
                     "items": [ { "id": "photo-slug", "img": "/img/photo-slug-720.jpg", "label": "Portraits" } ] } ] }
   ```
   `id` must be the same string the build uses in `order.json`. `label` drives the filter chips
   (use the category; use a title for reels). `top` outlines the first N tiles; use 0 for none.
3. Use the **current** on-site order as the default, so an empty `order.json` changes nothing.
   Rebuild once before and after adding the hooks and diff the HTML to prove it.

In `b-gray-pixels/tools/build.py` see `arranged()`, `arrange_section()` and the `arrange-data.json`
write near the end; sections there are `portfolio`, `gallery`, `weddings` and `reels`.

## Set it up on a new site

1. Copy `kit/arrange.html`, `kit/arrange.css`, `kit/arrange.js` to the site root and
   `kit/apply_order.py` to the site's `tools/`.
2. Add the two hooks above to the build for every list the owner might want to reorder.
   Typical sections: home featured spread, full gallery, each sub-page gallery, reels or films.
3. Keep `/arrange` out of the sitemap and nav. If the host serves files through a function or
   rewrite, make sure `.json` is served as `application/json`.
4. Build, open `/arrange` locally, and test: drag on desktop, press-hold-drag on a phone
   viewport, filter chips, ↑ to front, the copied text. Then run `apply_order.py` on that text,
   rebuild, and confirm the page order changed.
5. Tell the owner the link (`https://<site>/arrange`) and the three steps: drag, Done, paste to Claude.

## Apply an order the owner pasted

1. Save the pasted text to a file, then from the site folder:
   `python3 tools/apply_order.py . pasted.txt`
   It reports unknown ids, duplicates and photos missing from the paste (kept at the end).
2. Rebuild (`python3 tools/build.py` on B Gray Pixels), check the affected pages, commit, deploy.
3. Reply with what moved, in plain words (for example "the gold editorial now leads the home page").

## Notes

- `order.json` only stores order. Adding or removing photos is still a build change.
- The page warns before closing with unsaved changes; nothing is saved server-side, by design.
- It is hidden, not secret: anyone with the link can view it, but it changes nothing on its own.
