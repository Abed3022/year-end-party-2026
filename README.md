# Year-End Party Photo Upload

Guests open a web page (hosted on GitHub Pages), pick up to 10 photos from their gallery, and upload them. Photos are saved into a folder in your OneDrive sync folder, so the OneDrive app uploads them to the company OneDrive.

```
Guest phone ──► GitHub Pages (index.html)
                    │ upload
                    ▼
        Tunnel address (https) ──► your laptop: server.py ──► OneDrive sync folder ──► company OneDrive
```

## Files

| File | Purpose |
|---|---|
| `index.html` | Upload page for GitHub Pages |
| `server.py` | Receives photos and saves them into your OneDrive folder |
| `requirements.txt` | Python dependency (Flask) |

## One-time setup

1. **Set up the saving folder.** The photos are saved to the team's SharePoint photo folder. The link is kept out of this public README; get it from the event organizer.
   - Open the link (you need edit access; ask the owner to grant it if you get a read-only view).
   - Click **Add shortcut to My files** so the folder appears in your own OneDrive.
   - Confirm the OneDrive app syncs it to your computer, then use that local path as `ONEDRIVE_PHOTO_DIR` below (for example `C:\Users\YOU\OneDrive - PAEC\Year-End Party Photos`).
   - Note: the page cannot upload straight to SharePoint, so `server.py` writes into this synced folder and OneDrive uploads it.
2. **Install Python 3.10+**, then:
   ```bash
   pip install -r requirements.txt
   ```
3. **Install a tunnel tool** (Cloudflare Tunnel, free, no account needed):
   - Windows: `winget install --id Cloudflare.cloudflared`
   - macOS: `brew install cloudflared`

## Put the page on GitHub

1. Create a new public repository on GitHub, for example `year-end-party-2026`.
2. Upload `index.html` and `background.png` to it (on the repo page: **Add file → Upload files**). Both must be in the same folder.
3. Go to **Settings → Pages**, set **Source** to `Deploy from a branch`, branch `main`, folder `/ (root)`, and save.
4. Your page will be at `https://YOUR-USERNAME.github.io/year-end-party-2026/`. This is the address to put in the QR code.

## Running on the day

Run these in two terminals, from the `party-upload` folder.

**Terminal 1: upload server**

Windows (PowerShell):
```powershell
$env:ONEDRIVE_PHOTO_DIR = "C:\Users\YOU\OneDrive - PAEC\Year-End Party Photos"
$env:ALLOWED_ORIGIN = "https://YOUR-USERNAME.github.io"
python server.py
```

macOS / Linux:
```bash
export ONEDRIVE_PHOTO_DIR="$HOME/OneDrive - PAEC/Year-End Party Photos"
export ALLOWED_ORIGIN="https://YOUR-USERNAME.github.io"
python server.py
```

**Terminal 2: public tunnel**
```bash
cloudflared tunnel --url http://localhost:5000
```
It prints an address like `https://something-random.trycloudflare.com`. Copy it.

**Connect the page to the tunnel (one time per tunnel address)**

In `index.html`, change this line to your tunnel address, then re-upload the file to GitHub:
```js
const UPLOAD_URL = "https://something-random.trycloudflare.com/upload";
```
The tunnel address changes each time `cloudflared` restarts, so re-edit the page if you restart it. For a stable address, use a named Cloudflare tunnel on a domain you own.

Then generate the QR code for `https://YOUR-USERNAME.github.io/year-end-party-2026/` (the GitHub Pages address, not the tunnel address).

## Notes and limits

- **Your laptop must stay on, awake, and connected** during the party. Turn off sleep in your power settings.
- **10-photo limit:** the page stops a guest at 10 photos per device (stored in the browser). The server caps each request at 10 photos and each photo at 20 MB, but it can't count photos per person. A guest who clears their browser data or uses another phone can upload more.
- **Accepted types:** jpg, jpeg, png, heic, webp, gif. Anything else is rejected.
- **Security:** anyone with the link can upload. Keep the tunnel running only for the event, and stop `server.py` and `cloudflared` afterward.
- **Check the sync:** after a test upload, confirm the file appears in the OneDrive folder and in the company OneDrive web app.

## Cloud upload (works with the laptop off)

`worker/index.js` is a free Cloudflare Worker that receives uploads and saves them to Cloudflare R2 storage. The page on GitHub Pages sends photos to it, so the laptop does not need to be on.

One-time setup (needs a free Cloudflare account; enable R2 in the dashboard first):
```bash
npm install -g wrangler
npx wrangler login
npx wrangler r2 bucket create year-end-party-photos
npx wrangler deploy
```
`wrangler deploy` prints a URL like `https://party-upload.<you>.workers.dev`. Put `<that URL>/upload` into `UPLOAD_URL` in `index.html`, commit, and push.

To move photos to the SharePoint folder after the party, download them from the R2 bucket in the Cloudflare dashboard (or `npx wrangler r2 object get`) and upload them to SharePoint.

## Google Apps Script option (works with the laptop off, no card needed)

`apps-script/Code.gs` receives uploads on Google's servers and saves them to a Google Drive folder.

One-time setup:
1. In Google Drive, create a folder called `Year-End Party Photos`. Open it and copy the ID from the address bar (the part after `/folders/`).
2. Go to https://script.google.com, click **New project**, and replace the default code with the contents of `apps-script/Code.gs`.
3. Replace `PASTE_GOOGLE_DRIVE_FOLDER_ID_HERE` with the folder ID from step 1.
4. Click **Deploy → New deployment**, choose type **Web app**, set **Execute as: Me** and **Who has access: Anyone**, then click **Deploy** and authorize when asked.
5. Copy the **Web app URL** and send it to the organizer, who will put it in `UPLOAD_URL` in `index.html`.

Photos land in the Google Drive folder. After the party, move them to the SharePoint folder.
