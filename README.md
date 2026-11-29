# Mace Command

Native Windows desktop control center built with Electron for managing UniFi Network, UniFi Protect, unRAID, and local Docker web UIs in a single unified window.

## Current Version: v1.8.20

### What's New in v1.8.20

#### Rich SABnzbd Notifications & Speed Formatting

* **Download Title & Poster Artwork Toasts:** When a SABnzbd download completes, Mace Command now fetches the finished item's title and file size from SABnzbd history, looks up matching poster artwork through Seerr, and displays both the media title and poster directly in the native Windows toast notification.

* **Readable SABnzbd Speed Units:** Formats SABnzbd's raw speed telemetry (such as `94.3 M`) cleanly as `94.3 MB/s` (and `KB/s` / `GB/s` as appropriate).

#### Split View Picker & Per-Tab Telemetry UI Fix

* **Split View Tab Picker (`Ctrl + Shift + S`):** Activating Split View now opens a **Choose Tabs** modal so you can pick the exact **Left Pane** and **Right Pane** tabs you want side by side instead of pairing tabs automatically.

* **Fixed Individual Per-Tab Telemetry Toggles:** Removed the duplicate empty telemetry card in Settings and fixed tab hydration so all 10 services render as individual clickable tabs with their own enable/disable and per-metric checkboxes.

### What's New in v1.8.19

#### Pi-hole Telemetry Reliability & Session Caching

* **Cached `X-FTL-SID` Session Reuse:** Reuses authenticated Pi-hole v6 session tokens (`X-FTL-SID`) across poll cycles and only re-authenticates via `POST /api/auth` when missing or expired, preventing Pi-hole v6 session table exhaustion.

* **Automatic HTTP / HTTPS Origin Fallback:** Automatically probes both `http://` and `https://` on the Pi-hole host alongside logged-in tab session cookies and Pi-hole v5 (`admin/api.php`) fallback so telemetry stays active even when the tab URL scheme differs from the API endpoint.

#### Per-App Telemetry Tabs & Custom Pill Styling

* **Per-App Telemetry Tabs in Settings:** Added tabbed telemetry controls for Network, Protect, unRAID, Plex, Sonarr, Radarr, SABnzbd, Seerr, Tautulli, and Pi-hole with individual checkboxes to toggle any metric badge on or off.

* **Seerr Processing Toggle (Off by Default):** Disabled Seerr's `processing` count badge by default (which counts partially complete or ongoing shows) while keeping it toggleable on demand.

* **Custom Telemetry Pill Styling:** Added live controls for pill background, text color, border color, alert/offline color, font size, and border radius.

### What's New in v1.8.18

#### Granular Live Telemetry & Per-Metric Controls

* **Per-Service & Per-Metric Toggles:** Added per-service and per-metric checkboxes so you can enable or disable individual telemetry readouts across your dashboard.

* **UniFi Network:** Shows total connected clients, **Wi-Fi vs. Wired breakdown** (e.g., `85 (69W/16L)`), and live WAN throughput via both logged-in session cookies and the UniFi Integration API.

* **UniFi Protect:** Displays online/total camera counts (e.g., `7/7 cams`) and switches to a red alert badge (`1 cam offline`) whenever any camera disconnects.

* **unRAID:** Polls GraphQL to display Array capacity % (with alert styling at 90%+), running vs. total Docker containers, and host RAM usage % with isolated fallback queries.

* **Plex:** Added active stream count polling using an optional `X-Plex-Token` or the logged-in Plex tab session.

* **Sonarr & Radarr:** Displays active download queues and wanted/missing episode & movie counts.

* **SABnzbd:** Displays live download speed, remaining queue size (`size left`), paused state, and optional idle status.

* **Seerr:** Tracks pending approval counts and processing requests.

* **Tautulli:** Displays active stream counts, live total bandwidth (Mbps), and active transcode counts.

* **Pi-hole (v6 & v5):** Displays blocked percentage, queries blocked today, and total domains on the blocklist.

#### Core Upgrades, Security & Native Desktop Features

* **Side-by-Side Split View (`Ctrl + Shift + S`):** Pin any two tabs side-by-side in a 50/50 split layout (e.g., UniFi Protect alongside Network or unRAID) with a toolbar selector for the right pane.

* **Pi-hole Quick-Pause:** Added one-click **Pause Pi-hole (5 min / 15 min)** and **Enable Blocking** actions to the Brand Menu, Command Palette, and Windows System Tray menu.

* **Native Windows Alert Notifications:** Pops native Windows toast notifications (even when minimized to the tray) when a Protect camera drops offline, unRAID storage reaches 90%+, a new Seerr request arrives, or a SABnzbd download queue completes. Clicking a notification jumps directly to that tab.

* **Encrypted API Keys (`safeStorage`):** API keys and passwords are encrypted at rest inside `unifi-config.json` using Windows DPAPI via Electron's `safeStorage` API.

* **Migrated to `WebContentsView`:** Upgraded from deprecated `BrowserView` to Electron's `WebContentsView` API.

* **Lazy-Loaded Inactive Tabs:** Inactive tabs load on demand the first time you click them while background telemetry continues polling all services.

* **Single-Instance Lock:** Launching Mace Command while it is already running or minimized to the tray restores and focuses the existing window.

* **Native Right-Click Context Menus:** Added right-click support inside every service tab for Cut, Copy, Paste, Copy Link Address, Open Link in Default Browser, Back/Forward, Reload, and Copy Page URL.

* **Scoped Local SSL Bypass:** Restricts self-signed certificate acceptance to local/private network hosts and configured tab hostnames while keeping strict HTTPS verification for external OAuth popups like `app.plex.tv`.

* **In-App OAuth Popups & Protect Browser Fix:** Keeps Plex, Seerr, and Tautulli login popups inside Electron with shared persistent partitions and applies a clean desktop Chrome User-Agent.

* **First-Click Auto-Updates & Pre-Flight Build Gate:** Waits for file stream closure and Windows Defender scan locks before launching Setup, and runs automated `package.json` + `node --check` validation in `publish.ps1` before building.

### Key Features

* **Unified Homelab Tabs:** Persistent isolated sessions (`persist:<tab.id>`) for UniFi Network, UniFi Protect, unRAID, Plex, Sonarr, Radarr, SABnzbd, Seerr, Tautulli, and Pi-hole—with drag-to-reorder, custom tabs, per-tab auto-reload, and per-tab custom CSS injection.

* **Live Status & Configurable Telemetry:** Real-time online/offline status dots with latency tooltips plus customizable telemetry badges for all 10 services.

* **Split View & Always-on-Top Protect PiP:** View two services side-by-side inside Mace Command or pop out UniFi Protect into a floating always-on-top window.

* **45+ Color Themes & Workspace Profiles:** Switch between Dark and Light presets, customize any hex color live, and save/load named profiles.

* **Built-In GitHub Auto-Updater:** Checks GitHub Releases (`latest.json`), verifies SHA-256 checksums, displays live download progress, and supports Download Only or Download & Apply.

### Keyboard Shortcuts

* `Ctrl + 1` – `Ctrl + 9` — Jump directly to tabs 1–9

* `Ctrl + Tab` / `Ctrl + Shift + Tab` — Cycle through enabled tabs

* `Ctrl + Shift + S` — Toggle Side-by-Side Split View (with tab picker)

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
