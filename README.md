# TCS Inventory

Equipment tracker for **The Content Studio**. Shows where every piece of gear is at any moment: in the gear room, out on a shoot with someone, in repair, or missing.

## How it works

- **Every item gets a TCS asset tag** (`TCS-0001`, `TCS-0002`, …) and a printable **QR label**.
  The QR holds a link to the item's page, so **any phone camera** can scan it and open the item. You don't need to install an app.
- **Serial numbers are recorded too** (type them in or scan the barcode on the gear). The scanner also finds items by serial.
  Labels stay the main way to identify gear, because serials vary in format, are often tiny, and cables, stands and sandbags don't have them.
- **Check out / check in** records who has the item, which shoot it's for, where it's going and when it's due back. Overdue items are shown in red.
- **Batch scanning**: on the Scan tab, switch to *Check out*, scan all the gear going to a shoot, then confirm once. *Check in* works the same way when it comes back.
- **Broken gear**: tap *Report broken* on any item. Broken items can't be checked out until someone taps *Mark as fixed*, and the Overview lists everything broken, in repair or missing.
- **Photos**: take or upload a photo of each item, or paste an image link (e.g. from the maker's site or B&H) and the app keeps its own copy.
- **Branding**: put the logo files in `public/brand/` (see the README there) and they replace the text logo in the top bar.
- **Full history** for every item (added, checked out, returned, moved, repaired…).
- Categories: Cameras, Lenses, Audio, Lighting, Stands/Support & Grip, Accessories, Video & Streaming, Power & Batteries, Media & Storage, Cables & Adapters, Computers, Cases & Bags, Other. Edit `CATEGORIES` in `db.js` to change them.
- **CSV export** (for insurance or a spreadsheet) on the All gear page.

## Run it

Requires Node.js 22.5 or newer (uses the built-in SQLite driver).

```bash
npm install
npm start        # http://localhost:3000
```

On first start the app loads TCS's gear list from `gear/tcs-starter.json` (68 items, tagged TCS-0001 to TCS-0068). It only does this once, into an empty database. When new gear is added to that file under a higher `batch` number, an existing database receives just those new items on its next start, so tags on labels already printed don't change.

Data is stored in `data/inventory.db`. **Back up that file.**

### Settings (environment variables)

| Variable | Purpose |
|---|---|
| `PORT` | Port to listen on (default 3000) |
| `DB_PATH` | Where the SQLite file lives (default `./data/inventory.db`) |
| `APP_PASSWORD` | If set, people sign in on a branded page with their name and this team password, and stay signed in on that device for a year. Changing it signs everyone out |
| `PUBLIC_URL` | The app's public address, e.g. `https://gear.tcs.studio`. **Set this before printing labels** so the QR links point to the right place |
| `TAG_PREFIX` | Tag prefix (default `TCS`) |

## Printing labels

Select items on **All gear** → **Print labels**, or use **Print label** on a single item. Choose Small (38×19mm, for cables and batteries), Medium (63×30mm) or Large (90×45mm, for cases and stands).
Print on adhesive label paper. For gear that gets handled a lot, use laminated or vinyl labels, or a label printer (Brother P-touch / Dymo) set to the same size.

## Deploying on Railway

The repo is ready for Railway (`railway.json` sets the start command and health check).

1. railway.com → **New Project** → **Deploy from GitHub repo** → pick this repo (and the branch with the code, under the service's *Settings → Source*).
2. **Add a volume** (right-click the service, or ⌘K → "Volume"), mount path `/data`. The app stores its database there automatically. **Without a volume, all data is wiped on every deploy**, and the app shows a red warning until one is attached.
3. Service **Settings → Networking → Generate Domain**. QR labels use this address automatically.
4. **Variables** → add `APP_PASSWORD` (whatever the team will log in with). People sign in with their own name and this password.
5. Redeploy if prompted, then open the domain.

If you later add a custom domain, set `PUBLIC_URL` to it **before** printing labels.
Other hosts work too: any Node 22 host with HTTPS and a persistent disk (set `DB_PATH` to a file on that disk).
