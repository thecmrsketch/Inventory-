# Portrait Studio: live wedding gallery

Photos you export from Evoto appear in a private gallery for guests a few seconds later. This folder has two parts: the **uploader** (runs on your Mac) and the **server** (runs online on Railway).

## On your Mac (the uploader)

1. Install **Node 22 LTS** from <https://nodejs.org> (choose the LTS download, open it, click through the installer). You only do this once.
2. Download this project as a ZIP and unzip it. Open the `portraits` folder.
3. Double-click **Start Uploader.command**.
   - The first time, macOS may say it cannot open it. Right-click the file, choose **Open**, then **Open** again.
   - A Terminal window opens and a page called "Portrait Uploader" opens in your browser. Leave the Terminal window open all day. Closing it stops the uploads.
4. On the page, under **Setup**, paste the **setup code** from the admin page of your gallery.
5. In the same box, type the folder Evoto exports into (tip: in Finder, right-click the folder, hold the Option key, and choose "Copy ... as Pathname", then paste), then press **Save**. Set Evoto's export destination to that same Selects folder.
6. Export a portrait from Evoto. It should show in "Recent exports" and then "In the gallery".

Reading the page: a green "Online" means all is well. A big orange or red message at the top means something needs you: "Offline" (photos wait and upload when the internet returns), "Setup problem" (paste a fresh setup code), or "Cannot find the export folder".

"Hide last photo" asks you to confirm, then removes the newest photo from the gallery. "Show QR sign" opens the printable QR sign.

If the uploader is closed or the Mac restarts, just double-click **Start Uploader.command** again. It remembers what it already sent.

### Practice at home first

Do a dry run before the wedding. It drops fake test portraits into your export folder, like Evoto would:

```
npm run dry-run -- "/path/to/your/export folder"
```

(Run it in Terminal from the `portraits` folder. It writes 5 photos, 3 seconds apart; add a number at the end for more.) Watch them appear on the status page and in the gallery.

## Deploying the server on Railway

1. In Railway, create a **new service from this repository**.
2. In the service settings set **Root Directory** to `portraits`.
3. Add a **Volume** mounted at `/data`.
4. Set these variables:
   - `DATA_DIR=/data`
   - `APP_PASSWORD` (the password for the admin page)
   - `PUBLIC_URL` (the full `https://...` address of the service). This is required so QR codes use https. If admin forms fail with "forbidden", check that `PUBLIC_URL` matches the address you open the admin page at.
5. Deploy, open the admin page, create the event, and copy its uploader setup code.

## Developing

`npm test` runs all tests. `npm start` runs the server; `npm run uploader` runs the uploader.
