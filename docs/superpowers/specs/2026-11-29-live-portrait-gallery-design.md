# Live Portrait Gallery — Design

Date: 2026-11-29
Status: draft for approval
Mockup: https://claude.ai/artifact/8UHqVULLaNaErPN6A9jTec

## Intent

The Content Studio is running a live portrait station at a wedding next week. The setup is a backlit scrim for a clean white background, a large boomed softbox as the key light, and black and white images only. Guests step up, get photographed, and should be able to get their retouched portrait on their phone within a minute or two, with almost no effort.

Capture and retouching already happen in **Evoto AI**, which handles tethering and applies a preset (B&W conversion and retouching) as frames come in. The photographer stars the keepers. What's missing is getting those keepers to guests. This project is that missing piece.

Success: guests scan a QR code, see their portrait appear in a live gallery shortly after it's shot, and save it to their phone. The photographer's workflow in Evoto doesn't change apart from exporting picks to one folder.

## Goals

- A guest gallery page for the event, reached by one QR code (a sign at the station and table cards). No app, no sign-up, no personal data collected.
- New portraits show up in the gallery on their own, without guests refreshing the page, a few seconds after export.
- Guests can open a portrait full screen and save it to their phone's camera roll (on iOS through the share sheet, using the Web Share API with a file; otherwise a normal download).
- A laptop uploader that watches Evoto's export folder and uploads every new file, and keeps working through dropped internet by queueing and retrying.
- An optional slideshow view for a reception TV or projector: newest portraits plus the QR code always on screen.
- The photographer can hide a photo that went up by mistake.

## Non-goals (for this wedding)

- Per-guest delivery (check-in, email or text). This is planned as a later phase. Texting needs US carrier registration (A2P 10DLC) that takes too long for next week.
- Face matching.
- Reading star ratings from Evoto directly. The trigger is "a file appeared in the Selects folder".
- Image processing on our side beyond resizing. Evoto does all the B&W conversion and retouching.
- Full-resolution delivery to the couple. That remains the studio's normal workflow.

## Anti-goals

- Anything that slows the photographer down at the station or adds steps between shots.
- Guests needing to install something, make an account, or type anything.
- The station failing because venue Wi-Fi is bad. Exports must never be lost; they upload later.
- Photos that are easy to find for people who weren't at the event (the gallery link must be unguessable and not indexed by search engines).

## Constraints

- It has to be ready and tested before the wedding next week (around December 5, 2026).
- Evoto runs on the photographer's laptop. The uploader must run alongside it on that laptop, which is a Mac (confirmed). The uploader is Node-based.
- Uploads may go over a phone hotspot, so file sizes matter.
- Hosting: the same as the studio's Inventory app (Node.js + Express, hosted on Railway) so there's one way of running things.

## Approaches considered

1. **One event gallery reached by a QR code (chosen).** It's the simplest thing guests can use, it stores no personal data, and it's realistic to build and test in a week. The trade-off is that guests scroll to find themselves, which is fine at wedding scale (a few hundred portraits at most).
2. **Check-in per guest with an emailed private link.** This is more personal, but it needs someone staffing an iPad at the station, and it adds a way to fail (the wrong guest attached to the wrong session). Deferred to a later phase.
3. **Selfie face-matching.** Too much to build and test in a week, and it raises privacy questions. Dropped.

The photographer picked approach 1, with approach 2 possible later.

## What was decided

- **The pipeline:** camera → Evoto (tethered, B&W retouching preset) → the photographer stars the keepers → exports them to a "Selects" folder → the uploader sends new files to the server → the gallery updates live on guests' phones and the TV.
- **The three screens** are as shown in the mockup:
  - **Guest gallery (phone first):** a header with the studio's eyebrow ("The Portrait Studio"), the couple's names, the date, a live count, and a line telling guests what to do. A two-column grid on phones (more columns on wider screens), newest first. New arrivals animate in with a "New" badge. Tapping a photo opens a full-screen dark view with "Save to Photos".
  - **Reception slideshow (optional):** the newest two portraits side by side, cycling, with the couple's names, the QR code, "Scan to save your portrait", and a count.
  - **Laptop uploader:** online/offline status, the folder being watched, the gallery link, the gallery count and the number waiting to upload, recent exports with their status, a "Hide last photo" button and a "Show QR sign" button.
- **Visual direction:** monochrome to match the photos: a white gallery, Bodoni-style serif for the names, a clean sans for everything else.

## Known Evoto behavior

- Exports keep the exact file name the camera gave the frame (for example `DSC_1234.jpg`), so names can repeat after a counter rollover or a new card.

## Calls I made (correct any of them)

- **Where it lives:** a new `portraits/` folder in this repository, deployed to Railway as its own service, separate from the Inventory app. It shares the stack but not the database or the login.
- **Upload size:** the uploader resizes each export to about 3000px on the long edge, JPEG quality ~90 (roughly 2–4 MB), before upload. The originals stay on the laptop untouched. That's plenty for phones and keeps hotspot uploads fast. The server also makes a ~600px thumbnail for the grid.
- **Live updates:** the gallery and slideshow get new photos through Server-Sent Events, falling back to polling every 10 seconds.
- **Storage:** photos on a Railway volume, with photo records in SQLite (the same built-in `node:sqlite` driver the Inventory app uses). This is fine for the hundreds of photos one event produces.
- **Events:** the server supports more than one event (each with a name, date and unguessable slug), so the same deployment works for the next wedding. For this one, events are set up through a small admin page protected by a password (same pattern as the Inventory app's `APP_PASSWORD`).
- **Uploader authentication:** the uploader sends a secret upload token per event.
- **Privacy:** gallery URLs look like `/g/amara-daniel-7k3p9x`, and pages send `noindex`. Archiving an event deletes its photos from the server.
- **Uploader file handling:** it only picks up `.jpg`/`.jpeg` files, waits until a file has stopped growing before uploading (Evoto may still be writing it), tracks what it has sent in a local file so restarts don't re-upload, and retries with backoff when offline.
- **Re-exports:** if a file with the same name is exported again (for example after a re-edit), the new version replaces the published photo and guests see the update live. Deleting a file from the Selects folder does nothing on the gallery; use Hide for that. Because camera file names can repeat (counter rollover or a new card), the uploader identifies a file by its name plus its content hash, so a repeated name with different content counts as a new photo unless it overwrote the earlier file in place.
- **Expiry:** nothing is deleted automatically. The gallery is promised to stay up for at least 30 days, and someone archives the event by hand from the admin page when it's no longer needed.
- **Networks:** guests use whatever their phones have (usually cellular). The slideshow keeps cycling the photos it already has if its connection drops, and catches up when it reconnects.
- **Hide:** hidden photos disappear from the gallery and slideshow at once (pushed live). The photographer can unhide them from the uploader or admin page.
- **QR codes:** generated by the server (using the `qrcode` package, as the Inventory app does), with a printable sign page and table-card page for the event.

## Left to the builder

- Code structure, route names, schema details.
- Whether the uploader runs as a local web page (a small Node server opened in the browser) or a terminal app plus a status page. It needs to look like the mockup's laptop screen and be easy to start.
- Exact animation timings and slideshow pacing.
- Tests: at minimum, the uploader's folder-watch, debounce and offline-queue behavior, and the upload → appear-in-gallery path end to end.

## Open questions for the photographer

- Does re-exporting a shot overwrite the earlier file? (The uploader handles either case.)
- Should the gallery show any branding (studio logo, the couple's monogram)?
