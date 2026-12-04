# Mace Command (v1.15.6)

---

## What's New in v1.15.6

#### Seerr Mission Control Card Upgrades
- **Persistent Inline Quick-Search Bar (`src\shell.html`, `src\main.js`, `src\preload.js`):** Added a debounced quick-search input with a clear button pinned above `#mc-seerr-body` so 30-second background refreshes never interrupt typing or clicks. Queries `/api/v1/search` via the new `seerr-search` IPC handler and renders poster thumbnails, release years, media type, and current library status (`Available`, `Partial`, `Processing`, `Pending`).
- **1-Click HD & 4K Request Submission (`seerr-create-request`):** Added inline **Request** (HD) and **4K** buttons on search results that automatically resolve your configured Radarr/Sonarr `serverId`, quality `profileId`, and `rootFolder` (falling back to a matching 4K quality profile on single-server setups). Filters out already-available or already-requested TV seasons prior to submission, surfaces Seerr HTTP `202`/rejection messages in toasts, and replaces row buttons with a **Requested (HD/4K) ✓** badge to prevent duplicate requests.
- **Recently Available Poster Strip:** Fetches the 6 most recently added available movies and shows (`/api/v1/media?filter=available&sort=mediaAdded`) and displays a 6-column poster strip at the bottom of the card with hover tooltips for title, year, media type, and 4K status.
- **Inline Pending Triage Retained:** Preserves 1-click Approve/Deny actions and quality profile selectors alongside the **Last 5 Approved** list.

#### Mission Control & Windows Startup Fixes
- **Alexa Header Dock Fix (`dockIntoHeader`):** Fixed a recurring `NotFoundError` during `insertBefore` by anchoring `#v1152-mc-alexa-dock` directly to `rightGroup.parentElement`.
- **Bambu Lab RTSPS Camera Stream Fix (`src\main.js`):** Probes port `322` first for H2C/X1C printers before falling back to LAN TLS `6000`, adds `-vf format=yuvj420p -strict -1 -an` for reliable FFmpeg MJPEG framing, and reuses active camera streams so mini-previews and the **Live Video** modal don't tear each other down.
- **Packaged-Only Windows Startup Guard (`applyLoginItemSetting`):** Added an `app.isPackaged` check in `src\main.js` so running `npm start` in development never registers `node_modules\electron\dist\electron.exe` in Windows Startup.

---
## What's New in v1.15.5

- **Release v1.15.5:** Updated Mace Command build, release notes, and cross-platform packaging.

---
## What's New in v1.15.4

#### Bambu Lab Fleet & AMS Mission Control Card
- **Expanded Bambu MQTT Telemetry (`src\main.js`):** Extended the local TLS MQTT `PUBLISH` parser to capture `chamberTemp` (`chamber_temper`), active print speed profile (`speedLvl` / `spd_lvl`), currently loaded filament slot (`trayNow` / `ams.tray_now`), and full per-unit AMS telemetry (`amsUnits`) including tray material types, exact filament hex colors, 1–5 dryness index, and native `%` RH (`humidity_raw`).
- **Rich Printer Progress & Telemetry Layout (`renderFixedBambuCard`):** Upgraded the Mission Control **3D Printers (Bambu Lab)** card with state-colored status badges (`RUNNING`, `PREPARE`, `PAUSE`, `FAILED`, `FINISH`, `IDLE`), live speed profile pills (`Silent`, `Standard`, `Sport`, `Ludicrous`), full-width animated progress bars, `Layer X / Y` counters, remaining time with calculated local **ETA**, and `current/target°C` nozzle, bed, and chamber temperatures.
- **Visual AMS & AMS HT Slot Strips:** Added compact color-coded filament swatches for every connected AMS unit with a blue active-slot highlight around the currently printing tray, automatic **AMS HT** labeling for single-slot units (`id >= 128`), and inline `%` RH humidity badges (with `Dry 5/5`–`Wet 1/5` fallback for standard AMS units).
- **Auto-Streaming Mini Live Preview:** Displays a `185×104` **LIVE** camera preview directly beside the temps and AMS rows whenever a printer is actively running (`RUNNING` or `PREPARE`), automatically stopping the background stream when the print finishes or goes idle.
- **Instant 16:9 Pop-Out Camera Modal:** Clicking a running printer's mini live preview moves the active live `<img>` feed directly into a centered 16:9 pop-out modal (`#v1154-cam-popout`) with zero stream restart or reconnect delay, and smoothly returns the feed to the mini preview on `Esc`, `✕ Close`, or backdrop click.

#### Camera Wall Stacking & Ring-Aware Sidebar Fixes
- **Mission Control & Camera Wall Handoff (`openWall`):** Fixed a z-index stacking conflict where Mission Control (`z-index: 40`) sat above `#v1136-cam-wall` (`z-index: 5`) on startup, preventing Camera Wall from appearing until another overlay closed Mission Control. Raised `#v1136-cam-wall` (`z-index: 45`), `#v1136-theater` (`46`), and `#v1136-bambu-modal` (`47`), and updated `openWall()` to close Mission Control and House O' Deals while syncing sidebar active states.
- **Ring-Aware Camera Wall Sidebar Button:** Updated `mountSidebarBtn()` so `#v1136-sb-camwall-btn` stays hidden when no Ring credentials/cameras are active and automatically reappears via `MutationObserver` once Ring is signed in, while also fixing the **Hide Cameras Pill & Camera Wall** selector in Settings (`UI_TOGGLES`).

---
## Key Features

* **Seerr Mission Control Hub:** Persistent inline quick-search across movies and TV shows, 1-click HD and 4K request submission with automatic Radarr/Sonarr server, profile, root folder, and season resolution, inline Pending Approve/Deny triage with quality profile selectors, and a 6-poster Recently Available strip.

* **Bambu Lab Fleet & AMS Mission Control:** Real-time local MQTT telemetry for multiple Bambu Lab printers with progress bars, layer counters, ETA, nozzle/bed/chamber temperatures, visual AMS & AMS HT filament swatches with `%` RH humidity, auto-streaming mini live previews, and instant 16:9 pop-out camera modals.

* **Mace's House O' Deals:** Native multi-feed RSS deal aggregator with rolling 50 caching, expired deal pruning, Grid/List/Simple views, global and per-site store filters, Quick View popovers, keyword alert pills in the Top Bar, and desktop/in-app notifications.

* **Bottom-Right In-App Toasts & Desktop Notifications:** Anchors the in-app toast badge to the bottom-right corner (`bottom: 16px; right: 16px;`) and dispatches an in-app toast alongside desktop notifications from `sendDesktopNotification` so updates stay visible even when Windows suppresses or queues OS banners.

* **macOS First-Install Gatekeeper Note:** When manually mounting or copying an unsigned `.dmg` on macOS, click **Done** if macOS blocks `"Mace Command.app"`, then run `xattr -cr "/Applications/Mace Command.app"` in Terminal (or click **Open Anyway** under **System Settings -> Privacy & Security**).

* **Isolated Service Sessions (`WebContentsView`):** Runs each web service in its own isolated `persist:<id>` Electron session partition so logins, cookies, and local storage never collide.

* **Encrypted Credential Vault & 1-Click Auto-Fill:**

  * Stores credentials locally using native OS encryption (**Windows DPAPI** / **macOS Keychain**).

  * Supports standard username + password logins as well as password-only portals (such as Pi-hole v6).

  * Trigger autofill from the toolbar key icon or via global shortcut (`Ctrl + Shift + L` on Windows / `Cmd + Shift + L` on macOS).

* **App Lock Screen & Inactivity Auto-Lock:** Protects local access with a SHA-256 hashed PIN or password, custom lock-screen branding, quick idle timeout presets (`Off` / `5m` / `15m` / `30m` / `60m` or custom minutes), immediate setting persistence, and background idle polling against `getSystemIdleTime()`.

* **Live Telemetry & Background Polling:** Streams real-time Nightscout Pro, SABnzbd, UniFi, unRAID, Govee, and Docker stack telemetry, with 15-second startup and 5-minute background update checks and `update-check.log` diagnostics.

* **Cross-Platform Auto-Updates:**

  * **Windows:** Seamless in-place NSIS installer updates via `electron-updater`.

  * **macOS (`arm64`):** Downloads `.dmg` releases into `~/Downloads` with live byte-level progress, hands off to a detached updater script that mounts the `.dmg`, replaces `/Applications/Mace Command.app`, clears quarantine attributes (`xattr -cr`), and relaunches automatically.

* **Automated Release Pipeline:**

  * `publish.ps1` runs pre-flight checks, updates `README.md` (retaining the 3 latest release blocks), builds and publishes Windows releases, and prunes GitHub Releases to keep the latest 5 builds.

  * GitHub Actions (`.github/workflows/build-mac.yml`) builds and attaches `Mace.Command-<version>-arm64.dmg` on published releases.

  * Run `.\publish.ps1` to build and publish releases, update `README.md`, commit/push to `origin/main`, and prune GitHub Releases to the latest 5 builds:

    ```powershell
    Set-Location "C:\Users\Justin\Projects\Mace-Command"
    .\publish.ps1
    ```

Copyright (c) 2026 Justin Mace / Mace Audio. All rights reserved.
