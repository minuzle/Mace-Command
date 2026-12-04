# Mace Command (v1.15.4)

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
## What's New in v1.15.3

#### Mace's House O' Deals (Native Deal Aggregator & Alert Engine)
- **Native House O' Deals Console:** Replaced the external RSS bookmark extension and Camera Wall sidebar slot with a built-in **House O' Deals** tab and overlay powered by main-process RSS aggregation (`src\deals-main.js`), a dedicated preload bridge, and local persistence in `userData\house-o-deals.json`.
- **Multi-Feed Sync, Caching & Expiration Pruning:** Polls active deal feeds (**Slickdeals Frontpage/Popular**, **DealNews**, **9to5Toys**, **Spoofee**, and **Hip2Save**) with rolling 50-item caching, OG image/metadata hydration with thumbnail fallbacks, posted timestamps, and automatic expired-deal detection with `EXPIRED` badges.
- **View Modes, Store Filtering & Keyword Alerts:** Supports **Grid**, **List**, and **Simple** layouts, global **"All Deals"** and per-site store filters, live search, and customizable keyword highlighting with both desktop and in-app popup alerts.
- **Quick View & Top-Bar Pinned Deal Pills:** Added a 2-second hover Quick View popover, a dedicated Quick View window that auto-closes when opening a deal externally, and Top Bar pinned deal alert pills that group matching keyword deals by site.
- **MACE AUDIO Header Banner & Support Links:** Added a centered header banner featuring `assets\logo.png` (**Brought to you by MACE AUDIO**) alongside inline **Buy me a Coffee or Beer** links for **PayPal** (`paypal.me/jtmace`) and **Venmo** (`@jtmace`) that open directly in your default browser.

#### Nightscout Pro Twiist Basal Accuracy & Startup Tab Polish
- **Twiist Live Basal & Net Delta Support:** Updated `src\main.js` to read `st.twiist.basalRateUnitsPerHour` and `st.twiist.netBasalUnitsPerHour` directly from `devicestatus.json`, ensuring closed-loop suspends (`0u/hr`) and exact `+/-` net basal deltas display accurately instead of falling back to the scheduled profile rate.
- **Unified Blue Basal Delta Styling:** Standardized stepped basal delta indicators (`+` and `-`) to blue (`#38bdf8`) across both the Top Bar Nightscout pill and the Mission Control **NIGHTSCOUT PRO** card.
- **Mission Control Startup Tab Highlight:** Synced sidebar active-state detection on initial launch so **Mission Control** immediately highlights as selected when Mace Command opens.

---
## What's New in v1.15.2

#### Header-Docked Alexa Command Bar, Quick Chips & Full ISP Display
- **Mission Control Header Placement:** Relocated the **Type to Alexa** input bar, target Echo status, command feedback, and customizable quick-action chips into the top Mission Control header strip next to the title and zoom/action controls, freeing vertical space across the dashboard canvas.
- **Full ISP Name Rendering:** Removed the `.slice(0, 18)` character cap on `gw.ispName` in `src\shell.html` so full gateway ISP names (such as `Montana Sky Networks`) display without truncation.
- **Govee Off-State Color/Temp Restore:** Updated `restoreGoveeSnapshots` in `src\main.js` so bulbs that started off restore their saved color (`colorRgb`), color temperature (`colorTemperatureK`), and brightness before powering back off—preventing bulbs from staying stuck on red when turned back on later.
- **Responsive Header & Layout Stability:** Kept the header dock responsive across window widths and stabilized Homelab/Nightscout layout updates.

---
## Key Features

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
