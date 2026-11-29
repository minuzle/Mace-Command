# Mace Command

Native Windows desktop control center built with Electron for managing UniFi Network, UniFi Protect, unRAID, and local Docker web UIs in a single unified window.

## Current Version: v1.8.17

### What's New in v1.8.17
* **Release v1.8.17:** Automated installer cleanup in dist via publish.ps1, BOM-safe UTF-8 file handling, and update prompt/progress improvements.

### What's New in v1.8.16
* **In-App OAuth & Login Popups:** Restored internal Electron popup handling for Plex, Seerr, and Tautulli so `app.plex.tv` and local login windows stay inside Mace Command with shared session cookies instead of opening externally.
* **UniFi Protect Browser Fix:** Applied a standard desktop Chrome User-Agent globally and across all `BrowserView`, popup, and PiP windows to eliminate UniFi Protect's "Unsupported Browser" warning.
* **UniFi Network Telemetry:** Added an API key field and session-backed polling to display live connected client counts and WAN throughput directly on the Network tab.
* **UniFi Protect Camera Alerts:** Added an API key field to monitor cameras via the Protect Integration API and display a red alert badge whenever a camera goes offline.
* **unRAID Array Telemetry:** Added an API key field to poll the unRAID GraphQL API for live array capacity usage (with a red alert at 90%+).
* **Expanded Pi-hole Telemetry:** Updated Pi-hole polling (v6 with `X-FTL-SID` and session fallback, plus v5 fallback) to display blocked percentage, queries blocked, and total domains on the blocklist.
* **Restored Media & *arr Telemetry:** Re-enabled background queue and activity badges for SABnzbd, Tautulli, Sonarr, Radarr, and Seerr while keeping idle/zero badges hidden.
* **Reliable First-Click Auto-Updates:** Updated the installer downloader to wait for file stream closure and Windows Defender file-lock release before launching Setup, and fixed an async startup race condition when applying queued updates.
* **Pre-Flight Build Gate (`publish.ps1`):** Added automatic `package.json` validation, corruption scanning, and `node --check` syntax verification (including inline `shell.html` scripts) so broken builds abort before packaging or publishing.

### Key Features
* **Unified Homelab Tabs:** Pre-configured persistent sessions (`persist:<tab.id>`) for UniFi Network, UniFi Protect, unRAID, Plex, Sonarr, Radarr, SABnzbd, Seerr, Tautulli, and Pi-hole—plus support for adding, reordering, hiding, auto-reloading, and injecting custom CSS per tab.
* **Live Status & Telemetry:** Real-time online/offline status dots with latency tooltips and background telemetry pills for all 9 monitored services.
* **Always-on-Top Protect PiP:** Pop out your UniFi Protect live camera grid into a floating, always-on-top window.
* **45+ Color Themes & Profiles:** Switch between Dark and Light presets, customize any hex color live, and save/load named workspace profiles.
* **Built-In GitHub Auto-Updater:** Checks GitHub Releases (`latest.json`), verifies SHA-256 checksums, shows live download progress, and supports both Download Only and Download & Apply workflows.
* **System Tray & Global Hotkey:** Minimizes cleanly to the Windows system tray and summons from anywhere with `Ctrl + Alt + M`.

### Keyboard Shortcuts
* `Ctrl + 1` – `Ctrl + 9` — Jump directly to tabs 1–9
* `Ctrl + Tab` / `Ctrl + Shift + Tab` — Cycle through enabled tabs
* `Ctrl + K` — Open Command Palette
* `Ctrl + ,` — Open Tabs, Theme & Settings
* `Ctrl + T` — Toggle Theater Mode
* `Ctrl + R` — Reload active tab
* `Ctrl + +` / `Ctrl + -` / `Ctrl + 0` — Zoom in, zoom out, or reset zoom
* `Ctrl + Alt + M` — Global show/hide window hotkey
* `Ctrl + Q` — Exit Mace Command completely

### Development & Publishing
* **Run locally:** `npm start`
* **Build local NSIS installer:** `npm run dist`
* **Pre-flight check, version bump, build & publish to GitHub:** `.\publish.ps1`
