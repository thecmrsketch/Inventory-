---
name: portfolio-admin
description: Add a password-protected admin ("backend") to a static portfolio site on Vercel, so the owner can log in at /admin to upload, delete, hide, recategorise and drag photos and reels into order, preview, publish and undo, all on a phone or computer. Use when building or handing over a portfolio or photographer site, or when asked for an admin, backend, CMS, "a place to upload pictures", the "arranger", or "like we built for CMR Studios". Built for CMR Studios, then made generic for B Gray Pixels (b-gray-pixels/ in this repo is the reference implementation).
---

# Portfolio admin

The pages stay a static build. The admin-controlled parts of each page sit between
`<!--d:name-->` and `<!--/d:name-->` markers. The site function (`api/site.js`) serves each page and,
once the owner has published, swaps those blocks for markup rendered from the published content.
With nothing published, the static build is served unchanged, so adding the admin changes nothing
until the first Publish.

Reference implementation: `b-gray-pixels/`. See its `README.md`, `tools/build.py` (`blocks()`, `D()`, `SEED`), `api/` and `admin/`.

## What the owner gets

- **Login:** password login at `/admin`. Sessions last 30 days, and changing the password logs every device out.
- **Photos tab:**
  - category chips with counts
  - drag to reorder; on touch, press and hold, then drag
  - the first N photos are marked as the home page preview
  - tap a photo to change its category or description, hide it, move it to the start or end, or delete it
  - add photos with the file picker or by dragging them in; big files are shrunk in the browser, uploaded straight to Vercel Blob, then resized to 720 and 1440 wide as JPEG and AVIF, with camera details removed
  - select several to hide, show, move to a category or delete
- **Reels tab:** a cover image, title, type and link for each reel, reordered by dragging.
- **Drafts:** changes save themselves as a draft. **Preview** (`/?preview=1`, only when logged in) shows the draft on the real pages.
- **Publish:** publishing puts the draft live and deletes files that nothing uses any more.
- **⋯ menu:** go back to the previous live version, discard unpublished changes, or log out.

## Files in `kit/`

| File | Goes to |
| --- | --- |
| `admin.html`, `admin/admin.js`, `admin/admin.css`, `admin/blob-client.js` | site root, `admin/` |
| `api/login.js`, `draft.js`, `upload.js`, `process.js`, `publish.js`, `site.js` | `api/` |
| `api/_lib/http.js`, `auth.js`, `store.js`, `versions.js`, `render.js`, `content.js` | `api/_lib/` |
| `api/_lib/config.example.json` | `api/_lib/config.json` (the build may write it) |
| `package.json` | site root (`@vercel/blob`, `sharp`) |
| `tools/dev.js`, `tools/check_render.js` | the site's `tools/` |

Keep the config in `api/_lib/`. A top-level `admin/` folder in the Vercel deployment makes `/admin`
answer 404. `api/site.js` serves the config to the admin at `/admin/config.json`.

`blob-client.js` is `@vercel/blob/client`'s `upload` bundled for the browser. To rebuild it, run
`echo "export { upload } from '@vercel/blob/client';" > e.js && npx esbuild e.js --bundle --format=esm --platform=browser --minify --outfile=admin/blob-client.js`.

## Set it up on a new site

1. **Copy the kit and fill in the placeholders.**
   - `__SITE_NAME__` and `__LOGO__` in `admin.html`
   - `__OWNER__`, `__REPO__`, `__SITE_DIR__` and `__COMMIT_SHA__` in `api/site.js`
   - `__site-slug__` in `package.json`

   Restyle `admin/admin.css` through its `:root` variables and the `@font-face` lines.
2. **Config** (`api/_lib/config.json`):
   - `categories`
   - `homeSkip`: categories kept out of the home spread
   - `homeCount`
   - `altDefault`: default description for each category
   - `reelKinds`
   - `reelLink`
   - `wallSkip`: srcs left out of a sub-page gallery
   - `categoryNotes`: optional hint for each category shown in the admin
3. **Data model** (seed, draft and live share it):
   ```json
   { "photos": [ { "id": "slug", "src": "/img/slug", "w": 1440, "h": 1800, "cat": "Portraits", "alt": "…", "hidden": true } ],
     "reels":  [ { "id": "slug", "src": "/img/slug", "w": 1080, "h": 1920, "title": "…", "kind": "Salon", "alt": "…", "link": "https://www.instagram.com/…" } ] }
   ```
   `src` has no size suffix: the site appends `-720.jpg`, `-720.avif`, `-1440.jpg` and `-1440.avif`.
   Repo images must follow that naming. Uploads are written that way by `api/process.js`.
4. **Build hooks.**
   - Write `seed.json` from the current on-site lists, in the current order.
   - Wrap each admin-controlled block in markers: `<!--d:name-->…<!--/d:name-->`. Never put markers inside a `<script>`; wrap the whole element instead.
   - Render each block in Python exactly as `api/_lib/render.js` does. Copy `dpic`, `dph` and `blocks` from `b-gray-pixels/tools/build.py`.
   - If the site's blocks differ (other grids or sizes), change both renderers together.
   - Then run `node tools/check_render.js`. It must report that all blocks match.
5. **Client JS:** any script that builds photo markup from JSON must treat `src` as a full base URL; see `site.js` (`q(p.s)`).
6. **CSP:** the host's CSP needs the following, or uploads won't show or send:
   - `img-src` must include `blob: https://*.public.blob.vercel-storage.com`
   - `connect-src` must include `https://vercel.com https://blob.vercel-storage.com https://*.blob.vercel-storage.com`
7. **`vercel.json`:**
   - rewrite everything but `api/` to `/api/site?p=$1`
   - add `"functions": { "api/process.js": { "memory": 1769, "maxDuration": 60 } }`
8. **Test locally.** Run `npm install`, then `ADMIN_PASSWORD=test node tools/dev.js` and open `http://localhost:4400/admin`.
   - Storage goes to `.local-store/`; add it to `.gitignore`.
   - Drive the test with Playwright: login, drag (mouse and press-hold touch), upload, edit, hide, delete, select several, reels, preview, publish, undo, reload.
   - `kit/tools/admin_e2e.js` covers all of it (31 checks passed on `b-gray-pixels`); adjust the counts for the new site.
9. **Vercel setup** (MCP):
   - `create_storage_stores_blob` with `projectId`, public access, and the region nearest the owner. This sets `BLOB_READ_WRITE_TOKEN`.
   - `create_project_env`: `ADMIN_PASSWORD` (generate a memorable one) and `SESSION_SECRET` (random), for production and preview.
10. **Deploy.**
    - Commit and push, set the SHA in `vercel.json` and `api/site.js`, then wait for jsDelivr to serve that commit.
    - Call `create_deployment` with `framework: null` and these files inline: `vercel.json`, `package.json`, `api/**`.
11. **Verify live.**
    - Run the same steps against production, then reset by publishing `seed.json` twice, so "go back" also points at the original.
    - The sandbox proxy cannot carry the browser's direct upload to `vercel.com` (`ERR_ALPN_NEGOTIATION_FAILED`). Test that step from Node instead: get a client token from `/api/upload`, `put()` with it, then `/api/process`. Real devices upload normally.
12. **Hand over:** give the owner the `/admin` link and the password, and tell them it can be changed in Vercel (Settings, Environment Variables, `ADMIN_PASSWORD`, then redeploy). Explain:
    - drag to arrange
    - tap a photo to edit it
    - Preview, then Publish
    - the ⋯ menu for going back

## Notes

- **Costs:** every autosave is one Blob write (an "advanced operation"), and the draft saves 1.2 s after the last change. Page views read `content/live.json` at most every 15 s per server instance, and the CDN caches pages for 45 s, so a publish shows within about a minute.
- **Security:**
  - Mutating requests must be same-origin.
  - `content.js` accepts only the known fields, and images from `/img/` or this store's `media/`.
  - `process.js` only reads this store's `uploads/`.
  - Login slows down and locks after repeated wrong passwords.
- **Things the admin does not change:** hero images, copy, and fixed feature sections stay in the build. Add more marked blocks if the owner needs to control them.
- **Storage gotcha:** on a public Blob store, `get(..., { useCache: false })` is ignored, and a query string doesn't bypass the CDN. Reading back a file that was just overwritten can return the old copy for up to 60 s. So drafts and publishes are never-overwritten numbered files, found with `list()`. Conflicts use `allowOverwrite: false`, which returns 409 when two tabs save the same number. Only `content/live.json`, which the pages read, is overwritten; a minute of lag there is fine.
