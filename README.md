# Mace Command (v1.15.3)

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
## What's New in v1.15.1

#### Type-to-Alexa Integration & Local Govee Command Routing
- **Amazon Alexa Session & Echo Device Picker:** Integrated `alexa-remote2` with an English (`en_US`) local proxy login window (`127.0.0.1`), encrypted cookie storage in `userData\alexa-auth.json`, **Sign In / Sign Out** actions, a default Echo device selector, and a **Test Echo** button under **Settings -> Connections & APIs**.
- **Mission Control Type-to-Alexa Bar & Customizable Quick Chips:** Added a **Type to Alexa** bar in Mission Control with command history (`Up` / `Down`), live status feedback, and customizable quick-action chips (`Edit Chips`, add/rename/remove, and `Reset Defaults` persisted in `localStorage` under `mace.alexaPresets.v1`).
- **Local Govee Range & Room Interceptor:** Intercepts Govee lighting commands locally first—including numeric bulb ranges (`turn off kitchen 1 through 6`, `turn on Kitchen1-Kitchen6`, and `dim kitchen 1 through 6 to 50%`), individual bulb names (`Living Room Fan`, `Dining Room`, `Lamp`, `Uplifter lamp`), and room groups—before falling back to Amazon Alexa for other commands.

#### Nightscout Loop Ring Alignment & Govee Alert Restore Polish
- **Centered Nightscout Loop Ring:** Centered the larger Insiight-style Loop status ring in the open space between the IOB/COB telemetry column and the T1D Warrior badge on the Mission Control **NIGHTSCOUT PRO** card, and refined Open Loop detection so active closed-loop ticks keep the full ring.
- **Reliable Govee Flash & Restore Timing:** Sequenced alert flash color commands and increased post-power-on settle/restore delays in `src\main.js` (`flashGoveeDevices` and `restoreGoveeSnapshots`) so bulbs flash the configured alert color and reliably return to their previous white temperature or RGB color and brightness.

---
## Key Features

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
