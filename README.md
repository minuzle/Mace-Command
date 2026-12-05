# Mace Command (v1.15.7)

---

## What's New in v1.15.7

#### Stale Sidebar Telemetry Pill Fixes
- **Zero-Count Telemetry Clearing (`src\main.js`):** Fixed a `lastTelemetry` caching bug where sidebar pills stayed frozen on the last active value after playback or queues dropped to zero. Updated the **Tautulli** poller to ignore `stopped` sessions and explicitly emit an empty payload when idle, and applied the same zero-count clearing logic to **Plex**, **SABnzbd**, **Sonarr**, **Radarr**, and **Seerr** (clearing only on valid API responses so transient timeouts do not wipe active badges).
- **Badge Visibility Reset (`src\shell.html`):** Updated `applyTelemetryBadges()` to clear text and reset `pill.style.display = 'none'` whenever a service badge is cleared.

#### Automatic Legacy Windows Install & Registry Cleanup
- **Pre-Install NSIS Cleanup Hook (`src\cleanup-legacy-installs.ps1`, `build\installer.nsh`, `package.json`):** Added a `customInit` pre-install hook that runs before installing updates to remove orphaned side-by-side installs and duplicate **Installed Apps** entries from older `appId` or per-machine builds. Silently cleans stale `HKCU` Uninstall keys, legacy `HKCU\...\Run` startup entries, and old shortcuts (repointing pinned taskbar icons to the active executable) with zero UAC prompts.
- **Conditional Admin Prompt & Startup Safety Net (`src\main.js`):** Prompts for Windows Administrator approval **only** when legacy `HKLM` registry keys or `Program Files\Mace Command` directories are actually detected, paired with a packaged-only startup safety net in `src\main.js` that checks read-only and offers a one-time cleanup dialog if an old per-machine install remains.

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

  * **Windows:** Seamless in-place NSIS installer updates via `electron-updater`, with automatic pre-install cleanup of stale per-user/per-machine legacy installs, shortcuts, and registry entries (prompting for Administrator rights only when legacy `HKLM` / `Program Files` leftovers are detected).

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
