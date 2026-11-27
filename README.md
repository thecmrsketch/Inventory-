# TCS Inventory

Equipment tracker for **The Content Studio**. Shows where every piece of gear is at any moment: in the gear room, out on a shoot with someone, in repair, or missing.

## How it works

- **Every item gets a TCS asset tag** (`TCS-0001`, `TCS-0002`, …) and a printable **QR label**.
  The QR holds a link to the item's page, so **any phone camera** can scan it and open the item. You don't need to install an app.
- **Serial numbers are recorded too** (type them in or scan the barcode on the gear). The scanner also finds items by serial.
  Labels stay the main way to identify gear, because serials vary in format, are often tiny, and cables, stands and sandbags don't have them.
- **Check out / check in** records who has the item, which shoot it's for, where it's going and when it's due back. Overdue items are shown in red.
- **Batch scanning**: on the Scan tab, switch to *Check out*, scan all the gear going to a shoot, then confirm once. *Check in* works the same way when it comes back.
- **Full history** for every item (added, checked out, returned, moved, repaired…).
- Categories: Cameras, Lenses, Audio, Lighting, Stands/Support & Grip, Monitors & Video Transmission, Power & Batteries, Media & Storage, Cables & Adapters, Computers & Accessories, Cases & Bags, Other. Edit `CATEGORIES` in `db.js` to change them.
- **CSV export** (for insurance or a spreadsheet) on the All gear page.

## Run it

Requires Node.js 22.5 or newer (uses the built-in SQLite driver).

```bash
npm install
npm run seed     # optional: adds example gear to try things out
npm start        # http://localhost:3000
```

Data is stored in `data/inventory.db`. **Back up that file.**

### Settings (environment variables)

| Variable | Purpose |
|---|---|
| `PORT` | Port to listen on (default 3000) |
| `DB_PATH` | Where the SQLite file lives (default `./data/inventory.db`) |
| `APP_PASSWORD` | If set, the app asks for a login (user `tcs`, or `APP_USER`) |
| `PUBLIC_URL` | The app's public address, e.g. `https://gear.tcs.studio`. **Set this before printing labels** so the QR links point to the right place |
| `TAG_PREFIX` | Tag prefix (default `TCS`) |

## Printing labels

Select items on **All gear** → **Print labels**, or use **Print label** on a single item. Choose Small (38×19mm, for cables and batteries), Medium (63×30mm) or Large (90×45mm, for cases and stands).
Print on adhesive label paper. For gear that gets handled a lot, use laminated or vinyl labels, or a label printer (Brother P-touch / Dymo) set to the same size.

## Deploying

The phone camera scanner needs **HTTPS**, so host it somewhere that provides it. Any Node host with a **persistent disk** for the SQLite file works, e.g. Railway, Render (with a disk), Fly.io (with a volume) or a small VPS.
Set `PUBLIC_URL` and `APP_PASSWORD` there.
