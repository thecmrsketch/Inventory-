# B Gray Pixels

Portfolio site for Brian Ankapong-Gray (B Gray Pixels, Making Memories, Trendy Reels, The Black and White Studio), Accra.

## Editing photos: the admin

`https://b-gray-pixels.vercel.app/admin`, password-protected. You can:
- upload photos (drag them in, or use + Add photos)
- drag photos into order (on a phone, press and hold, then drag)
- set each photo's category and description
- hide or delete photos, one at a time or several at once
- add, edit and reorder reels

Changes save as a draft by themselves. **Preview** shows the draft on the real site, and **Publish** puts it live; the ⋯ menu can go back to the previous live version.

- Home page: the first 4 photos that are not weddings (marked *Home*) fill the big spread. The filters there use every photo.
- Gallery page: every photo, in the admin's order.
- Weddings page: photos in the Weddings category fill "More from Making Memories". Photos already used higher up that page are left out.
- Reels: the phone screen and list on the home page.

## How it works

- `tools/build.py` builds the static pages from `tools/manifest.py`. It also writes `seed.json` (the photo and reel lists the admin starts from) and `api/_lib/config.json` (served to the admin at /admin/config.json).
- The admin-controlled parts of the pages sit between `<!--d:name-->` markers.
- `api/site.js` serves the pages. When something has been published, it swaps those blocks for the published content, using `api/_lib/render.js`.
- `node tools/check_render.js` proves the Python and JS renderers draw the same markup.
- The admin API:
  - `api/login.js`, `api/draft.js`, `api/upload.js` and `api/process.js` handle login, saving the draft, uploading, and making web sizes with sharp.
  - `api/publish.js` handles publish and undo, and deletes files nothing uses any more.
- Storage is Vercel Blob:
  - `content/drafts/<n>.json`: one numbered file per save. They are never overwritten, because public blob reads can be a minute stale, and a clash shows when two tabs save at once.
  - `content/published/<time>.json`: one file per publish. The last two are kept, so you can go back one.
  - `content/live.json`: a copy of the newest publish, which the pages read.
  - `media/` holds the processed images.
- Vercel environment variables:
  - `BLOB_READ_WRITE_TOKEN`, set by connecting the Blob store
  - `ADMIN_PASSWORD`
  - `SESSION_SECRET`, optional

## Test locally

```
npm install
ADMIN_PASSWORD=test node tools/dev.js   # http://localhost:4400/admin, storage in .local-store/
```
