# Live Portrait Gallery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A live wedding portrait gallery: a Mac uploader watches Evoto's Selects folder and sends each export to a Railway-hosted server, which shows it within seconds on guests' phones and an optional TV slideshow.

**Architecture:** Two Node programs in `portraits/`. `server/` is an Express app with `node:sqlite` and files on a volume. It serves the gallery, slideshow, sign and admin pages, and pushes live updates over Server-Sent Events. `uploader/` runs on the photographer's Mac. It scans the folder, waits for files to finish writing, resizes them with sharp, uploads with retries, and serves a small local status page.

**Tech Stack:** Node 22 (`node:sqlite`, `node:test`), Express 4, sharp, qrcode. Pages are plain HTML, CSS and JS.

**Spec:** `docs/superpowers/specs/2026-11-29-live-portrait-gallery-design.md`. The mockup is linked from the spec, and the pages should match it.

## Global Constraints

- Lives in `portraits/`, its own `package.json`, deployed as a separate Railway service (root dir `portraits`). It doesn't touch the Inventory app's files.
- Node `22.x`, the same as the Inventory app. Tests use `node --test` with no test framework.
- Upload resize: long edge 3000px, JPEG quality 90, EXIF orientation applied (`sharp().rotate()`). Thumbnails have a 600px long edge, quality 80.
- Only `.jpg`/`.jpeg` (case-insensitive) are picked up. Dotfiles and `._*` are ignored.
- A file counts as finished when its size and mtime are unchanged across two scans at least 1.5s apart, and it ends with JPEG EOI bytes `FF D9`.
- A photo is identified by `(event, file_name)`. The same name with a new hash replaces it (version + 1, pushed live). The same name with the same hash is a no-op that returns the existing record (this makes retries safe).
- Uploader retry backoff: 2s, doubling, capped at 60s, never giving up.
- Gallery URL: `/g/<slug>`, where the slug is `<names-kebab>-<6 random [a-z0-9]>`. Every HTML response sends `X-Robots-Tag: noindex` plus `<meta name="robots" content="noindex">`, and `/robots.txt` disallows all.
- Live push via SSE at `/g/<slug>/events`. Clients fall back to polling `/g/<slug>/photos.json` every 10s and re-fetch the list after any reconnect.
- Admin is protected by `APP_PASSWORD`, using the same cookie pattern as `server.js:15-40` in the Inventory app. Uploads, hide and unhide use `Authorization: Bearer <event.upload_token>`.
- Nothing deletes itself. Archiving (from the admin page) deletes the event's files and makes `/g/<slug>` return 404.
- Copy (from the mockup): eyebrow "The Portrait Studio", hint "Find your portrait, tap it, and save it to your phone.", button "Save to Photos", TV "Scan to save your portrait", footer "Photographed by The Content Studio".
- Visual: monochrome. Bodoni Moda for names, Inter for UI, IBM Plex Mono for file names (Google Fonts).
- Data dir: `DATA_DIR` env (default `./data`). On Railway, a volume is mounted at `/data`.

## Review Focus

1. **A retry after the server stored the file but the response was lost.** Expected: no duplicate photo (same name and hash is a no-op). Test in Task 2.
2. **Evoto still writing the file when the scan sees it.** Expected: not uploaded until it's finished (stable size plus EOI). Test in Task 6.
3. **Uploader restarted mid-session** (laptop sleep, crash, relaunch). Expected: it resumes from the ledger, nothing already sent is re-uploaded, and anything unsent goes up. Test in Task 6.
4. **A guest's phone sleeps and the SSE connection drops.** Expected: on reconnect the page re-fetches the list and shows the missed photos with no duplicate tiles. Test in Task 4 (the client's merge function).
5. **Archived or unknown slug, wrong token, or a non-JPEG upload body.** Expected: 404, 401 and 415 respectively, with nothing stored. Test in Task 2.

---

### Task 1: Server scaffold and database

**Files:**
- Create: `portraits/package.json`, `portraits/.gitignore` (`node_modules`, `data`), `portraits/server/db.js`, `portraits/railway.json` (copy root `railway.json`, startCommand `npm start`)
- Test: `portraits/test/db.test.js`

**Interfaces:**
- Produces: `openDb(file: string) -> Db`, where `Db` has:
  - `createEvent({names, date}) -> Event` (generates the slug and a 32-byte base64url `upload_token`)
  - `getEventBySlug(slug) -> Event|null` (null if archived)
  - `listEvents() -> Event[]`
  - `archiveEvent(id) -> void`
  - `upsertPhoto(eventId, {fileName, hash, width, height}) -> {photo, change: 'created'|'replaced'|'unchanged'}`
  - `setHidden(eventId, photoId, hidden: boolean) -> Photo|null`
  - `listPhotos(eventId, {includeHidden=false}) -> Photo[]` (newest `updated_at` first)
  - `lastPhoto(eventId) -> Photo|null`
- `Event = {id, slug, names, date, upload_token, created_at, archived_at}`. `Photo = {id, event_id, file_name, hash, version, width, height, hidden, created_at, updated_at}`. There's a UNIQUE `(event_id, file_name)` constraint.
- `package.json` scripts: `start` = `node --no-warnings server/index.js`, `test` = `node --no-warnings --test test/`, `uploader` = `node --no-warnings uploader/index.js`. Dependencies: `express@^4.22.3`, `qrcode@^1.5.4`, `sharp@^0.33.5`.

- [ ] **Step 1: Write the failing tests** in `test/db.test.js` with `openDb(':memory:')`:
  - `createEvent slug format`: `slug` matches `/^amara-daniel-[a-z0-9]{6}$/` for names `"Amara & Daniel"`.
  - `upsert create/unchanged/replace`: first call gives `change==='created'` and `version===1`. The same hash gives `'unchanged'`, the same id and `version===1`. A new hash gives `'replaced'`, the same id and `version===2`.
  - `hidden excluded`: after `setHidden(...,true)`, `listPhotos(e.id)` is empty and `listPhotos(e.id,{includeHidden:true}).length===1`.
  - `archived not found`: after `archiveEvent`, `getEventBySlug(slug)===null`.
- [ ] **Step 2:** `cd portraits && npm install && npm test`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `server/db.js` with `DatabaseSync` from `node:sqlite`. A replace bumps `version` and `updated_at` and keeps `hidden` as it was.
- [ ] **Step 4:** `npm test`. Expected: all PASS.
- [ ] **Step 5:** Commit `feat(portraits): server scaffold and database`.

### Task 2: Upload API, storage and photo serving

**Files:**
- Create: `portraits/server/storage.js`, `portraits/server/app.js`, `portraits/server/index.js`
- Test: `portraits/test/api.test.js`, `portraits/test/fixtures/` (make two tiny grayscale JPEGs at test start with sharp, so no binaries are committed)

**Interfaces:**
- Consumes: `openDb` (Task 1).
- Produces:
  - `createStorage(dir) -> {save(eventId, photoId, version, buf) -> Promise<{width,height}>, fullPath(...) , thumbPath(...), removeEvent(eventId)}`. It writes `<dir>/photos/<eventId>/<photoId>-v<version>.jpg` and `...-v<version>.thumb.jpg`, and deletes older versions after a replace.
  - `createApp({db, storage, bus, password}) -> express.Application` (`bus` comes from Task 3; until then pass a stub `{publish(){}}`).
  - Routes:
    - `GET /healthz`
    - `POST /api/events/:slug/photos`: raw `image/jpeg` body, limit 30mb, header `X-File-Name`, Bearer token. The server computes the sha256 itself. Returns `201 {photo, change}`, or `200` when unchanged.
    - `POST /api/events/:slug/photos/:id/hide` and `/unhide` (Bearer).
    - `GET /api/events/:slug/photos/last` (Bearer).
    - `GET /g/:slug/photos.json` (public, visible photos as `{id, version, width, height, thumb, full}`).
    - `GET /g/:slug/p/:id/:version/thumb.jpg` and `.../full.jpg`, with a long `Cache-Control` (the URLs change per version).
  - `bus.publish(eventId, type: 'photo'|'hide', data)` is called on created/replaced/unhide (`'photo'`) and on hide (`'hide'`, `{id}`).

- [ ] **Step 1: Write the failing tests** with `app.listen(0)` and `fetch`:
  - `upload creates and lists`: POST fixture A gives 201 and `change:'created'`, and `photos.json` has length 1 with a `thumb` URL that returns 200 `image/jpeg`.
  - `retry is idempotent`: POST A twice gives 201 then 200 `change:'unchanged'`, and the list length is 1. (Review Focus 1)
  - `same name new content replaces`: POST A then B with the same `X-File-Name` gives `change:'replaced'`, `version:2`, and the list length is 1.
  - `hide removes from public list and publishes`: after hide, the list is empty and the stub bus recorded `['hide',{id}]`.
  - `rejects bad requests`: a wrong token gives 401, an unknown or archived slug gives 404, `Content-Type: text/plain` or a non-JPEG body gives 415, and the list is still empty. (Review Focus 5)
  - `noindex`: `GET /robots.txt` contains `Disallow: /`.
- [ ] **Step 2:** `npm test`. Expected: the new tests FAIL.
- [ ] **Step 3:** Implement. Check the body starts with `FF D8` before storing. Write files before the DB upsert, so a failed write leaves no record.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(portraits): upload API and photo storage`.

### Task 3: Live push (SSE)

**Files:**
- Create: `portraits/server/bus.js`
- Modify: `portraits/server/app.js` (add `GET /g/:slug/events`)
- Test: `portraits/test/live.test.js`

**Interfaces:**
- Produces: `createBus() -> {publish(eventId, type, data), subscribe(eventId, fn) -> unsubscribe}`. The endpoint writes `event: <type>\ndata: <json>\n\n`, sends a `: ping` comment every 25s, and sets `Content-Type: text/event-stream`, `Cache-Control: no-cache` and `X-Accel-Buffering: no`.

- [ ] **Step 1: Write the failing test** `upload pushes photo event`: open `/g/:slug/events` with `fetch`, read the stream, POST a fixture, and assert a chunk containing `event: photo` and the photo id arrives within 2s.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement the bus and the endpoint, unsubscribing on `req.on('close')`.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(portraits): live updates over SSE`.

### Task 4: Guest gallery page

**Files:**
- Create: `portraits/public/styles.css`, `portraits/public/gallery.js`, `portraits/public/live.js`, `portraits/server/pages.js` (HTML templates as functions)
- Modify: `portraits/server/app.js` (`GET /g/:slug`, static `/assets`)
- Test: `portraits/test/live-merge.test.js`, `portraits/test/pages.test.js`

**Interfaces:**
- Produces, in `public/live.js` (a UMD-style file that runs in the browser and exports for Node tests):
  - `mergePhotos(current: Photo[], incoming: Photo[]) -> Photo[]`: dedupes by id, the higher version wins, sorted newest first.
  - `removePhoto(list, id) -> Photo[]`
  - `connectLive(slug, {onPhoto, onHide, onResync})`: EventSource with a polling fallback, calling `onResync(list)` after every (re)open and every 10s poll.
- `galleryPage(event) -> string` matches the mockup's phone screen: header (eyebrow, names with an italic `&`, the date as `Saturday, December 5, 2026`, a live dot and count), the hint, a 2-column grid (3 at ≥700px, 4 at ≥1000px), a "New" badge on photos that arrived while the page was open, and a full-screen viewer with the file name in mono and "Save to Photos".
- Save: `navigator.canShare({files})`, then `navigator.share({files:[File]})`. Otherwise fall back to an `<a download>` of `full.jpg`.

- [ ] **Step 1: Write the failing tests**:
  - `mergePhotos dedupes after reconnect`: merging `[p1v1,p2v1]` with `[p2v2,p3v1]` gives ids `[3,2,1]` (newest first) with p2 at version 2. (Review Focus 4)
  - `removePhoto`: removes by id.
  - `gallery page`: `GET /g/:slug` gives 200 and the HTML contains the names, `Save to Photos` and `noindex`. An unknown slug gives 404.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement the page, `gallery.js` and `live.js`.
- [ ] **Step 4:** `npm test`. Expected: PASS. Then run the server, upload two fixtures with curl, open `/g/<slug>` in Playwright at iPhone size and screenshot it. Check it against the mockup.
- [ ] **Step 5:** Commit `feat(portraits): guest gallery page`.

### Task 5: Slideshow, QR sign and table cards

**Files:**
- Create: `portraits/public/slideshow.js`
- Modify: `portraits/server/pages.js`, `portraits/server/app.js`
- Test: `portraits/test/pages.test.js`

**Interfaces:**
- Consumes: `connectLive`, `mergePhotos` (Task 4).
- Produces:
  - `GET /g/:slug/slideshow`: 16:9, black, the two newest side by side, advancing in pairs every 6s, jumping to the newest pair when a photo arrives. It keeps cycling what it has when offline. The side column has the names, the QR, "Scan to save your portrait" and a count.
  - `GET /g/:slug/sign`: a printable sign at 5×7in (`@page`), with the names, a large QR, "Scan to save your portrait" and the short URL.
  - `GET /g/:slug/cards`: a letter page of 3.5×2in cards in a 2×4 grid.
  - `GET /g/:slug/qr.svg`: `QRCode.toString(absoluteGalleryUrl,{type:'svg',margin:1})`.
- The absolute URL comes from the `PUBLIC_URL` env, falling back to `req.protocol://req.host`.

- [ ] **Step 1: Write the failing tests**: `qr.svg` gives 200 `image/svg+xml` starting with `<svg`. Slideshow, sign and cards each give 200 and contain the names and `qr.svg`.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test`. Expected: PASS. Then screenshot the slideshow at 1920×1080 and check it against the mockup.
- [ ] **Step 5:** Commit `feat(portraits): slideshow, QR sign and table cards`.

### Task 6: Uploader core (scan, ledger, resize, upload queue)

**Files:**
- Create: `portraits/uploader/scan.js`, `portraits/uploader/ledger.js`, `portraits/uploader/resize.js`, `portraits/uploader/client.js`, `portraits/uploader/engine.js`
- Test: `portraits/test/uploader.test.js`

**Interfaces:**
- Produces:
  - `scanReady(dir, prevSnapshot: Map) -> Promise<{ready: string[], snapshot: Map}>`: ready means seen in the previous snapshot with the same size and mtime, at least 1.5s apart, ending with `FF D9`, a JPEG extension, and not a dotfile.
  - `openLedger(file) -> {get(name) -> {hash, photoId}|undefined, set(name, rec), all()}`: a JSON file written atomically (write to temp, then rename).
  - `resizeForUpload(path) -> Promise<Buffer>` (constraints above).
  - `createClient({server, slug, token, fetch=globalThis.fetch}) -> {upload(name, buf) -> {photo, change}, hide(id), unhide(id), last()}`. It throws `RetryableError` on network errors and 5xx, and `FatalError` on 401, 404 and 415.
  - `createEngine({dir, ledger, client, resize, scanIntervalMs=2000, now}) -> EventEmitter` with `start()` and `stop()`. Its `state()` returns `{online, queued, uploaded, recent: [{name, status:'waiting'|'uploading'|'in-gallery'|'error', photoId, at}]}`. It emits `'change'`. It hashes the original file: if the ledger has the same name and hash, it skips; otherwise it queues. Uploads go one at a time in arrival order, with backoff per the constraints.

- [ ] **Step 1: Write the failing tests** (temp dirs, fake client, injected clock where needed):
  - `half-written file waits`: write half a JPEG and scan (not ready), append the rest with `FF D9` (not ready until the next stable scan), then it's ready. (Review Focus 2)
  - `ignores non-jpeg and dotfiles`: `a.CR3`, `._a.jpg` and `.DS_Store` are never ready, and `A.JPG` is.
  - `restart resumes without re-upload`: engine run 1 uploads `x.jpg`, stop. Add `y.jpg` and start a new engine with the same ledger file. The fake client receives only `y.jpg`. (Review Focus 3)
  - `re-export with new content re-uploads`: overwrite `x.jpg` with different bytes and it's uploaded again.
  - `offline then online`: the fake client throws `RetryableError` twice then succeeds. The file is uploaded once, `state().online` went false then true, and the ledger has it.
  - `resize output`: a 6000×4000 fixture gives a buffer whose sharp metadata has `width===3000`.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement the modules.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(portraits): uploader engine`.

### Task 7: Uploader app, status page and Mac launcher

**Files:**
- Create: `portraits/uploader/index.js`, `portraits/uploader/status.html`, `portraits/Start Uploader.command`, `portraits/uploader/dry-run.js`, `portraits/README.md`
- Test: `portraits/test/uploader-app.test.js`

**Interfaces:**
- Consumes: everything from Task 6. It also consumes the server's `/hide`, `/unhide` and `/photos/last` routes (Task 2).
- Produces:
  - Config at `~/Library/Application Support/Portrait Uploader/config.json` = `{server, slug, token, folder}`. If it's missing, the first run writes a template and opens the status page with a setup form (paste the "uploader setup code" from admin, a base64 JSON of server, slug and token, then choose the folder path).
  - The ledger sits beside the config, one per slug.
  - A local server on `127.0.0.1:4747` serves `status.html` (matching the mockup's laptop screen), `GET /state` (SSE of `engine.state()`), `POST /hide-last`, and `POST /config`. Its "Show QR sign" button links to `<server>/g/<slug>/sign`. On start it opens the browser with `open http://127.0.0.1:4747`.
  - `Start Uploader.command` is a bash script: `cd "$(dirname "$0")" && npm install --omit=dev --silent && npm run uploader`, marked executable (`git update-index --chmod=+x`).
  - `dry-run.js <folder> [count=5]` copies generated test JPEGs into the folder at 3s intervals, writing each in two chunks 500ms apart to imitate Evoto.

- [ ] **Step 1: Write the failing test** `status server hides last`: start `index.js`'s exported `startUploader({configDir, port:0, client: fake})`, then `POST /hide-last` calls `client.hide` with `client.last().id`.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement. The README has the Mac setup steps: install Node 22 LTS from nodejs.org, download the folder, double-click `Start Uploader.command` (right-click → Open the first time because of Gatekeeper), paste the setup code, set Evoto's export folder, and run a dry run at home.
- [ ] **Step 4:** `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(portraits): uploader app and Mac launcher`.

### Task 8: Admin page and end-to-end check

**Files:**
- Create: `portraits/server/admin.js`
- Modify: `portraits/server/app.js`
- Test: `portraits/test/admin.test.js`, `portraits/test/e2e.test.js`

**Interfaces:**
- Consumes: `Db`, `storage.removeEvent`, the password cookie pattern from the Inventory app.
- Produces:
  - `/admin` (sign-in with `APP_PASSWORD`) lists events with links to the gallery, slideshow, sign and cards, plus a hidden-photos list with Unhide.
  - Its forms: create event (names, date), archive (requires typing the event's names to confirm, on the page itself), and "Copy uploader setup code".

- [ ] **Step 1: Write the failing tests**:
  - `admin requires password`: `GET /admin` without a cookie redirects to `/login`.
  - `create and archive`: after signing in, creating an event returns its slug. Archiving it makes `/g/<slug>` return 404 and its photo dir disappear.
  - `e2e`: start the real server on port 0 with a temp `DATA_DIR`, create an event, start the uploader engine with the real client against a temp folder, open the SSE stream, and write a JPEG into the folder in two chunks. Within 10s a `photo` event arrives and `photos.json` has 1 item whose `full.jpg` is 3000px on the long edge.
- [ ] **Step 2:** `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test`. Expected: all PASS.
- [ ] **Step 5:** Commit `feat(portraits): admin page and end-to-end test`. Push the branch.

**Deployment (after the tasks; the user does this in Railway):** a new service from the same repo, root directory `portraits`, a volume at `/data`, and env `DATA_DIR=/data`, `APP_PASSWORD`, `PUBLIC_URL`. The README lists these steps.
