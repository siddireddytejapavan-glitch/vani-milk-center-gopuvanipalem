# Windows Desktop App Guide (Electron Counter & Admin App)

The `desktop/` folder packages the Vani Milk Center Admin & Counter experience into an Electron desktop app (`Vani Milk Center Counter`).

## Security Architecture
- Loads the HTTPS Vercel `/admin` console directly inside an isolated Chromium `BrowserWindow` (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).
- **Zero secrets** (no database URLs, no `SUPABASE_SECRET_KEY`, no `JWT_SECRET`, no `GOOGLE_MAPS_API_KEY`) are bundled inside the desktop binary.
- Supports Ctrl+P / menu **Print Current View / Receipt** (`win.webContents.print`) and opens external `wa.me` / Google Maps / `tel:` links in the system browser.

## Run & Package Locally on Windows

```bash
cd desktop
npm install
npm start         # Launch desktop window immediately
npm run dist:win  # Generates NSIS installer + portable .exe in desktop/dist/
```

To point at a custom local server while testing:
```powershell
$env:VANI_ADMIN_URL="http://localhost:3000/admin"
npm start
```
