# Mace Command (v1.15.1)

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
## What's New in v1.15.0

#### Nightscout Pro Mission Control & Top-Bar Telemetry Overhaul
- **NIGHTSCOUT PRO Card & T1D Warrior Emblem:** Upgraded the Mission Control Nightscout card to **NIGHTSCOUT PRO**, featuring a custom **T1D Warrior** corner emblem, a restored purple Profile Name header, a clean side-by-side live reading layout, and a built-in **CGM Color Thresholds** (`⚙`) popover to customize Low Red, Green Max, Yellow, and High Red glucose ranges.
- **Live Pump-Delivered Basal & Scheduled Profile Delta (`u/hr`):** Rebuilt Nightscout basal polling in `main.js` (`pollNightscoutTelemetryOnce` and `get-nightscout-basals`) to pull live pump-delivered basal rates from `devicestatus.json` (supporting Loop, OpenAPS, Insiight, and Twiist payloads) and `treatments.json`, while caching the active scheduled profile (`profile.json`) to calculate the exact real-time `+/-` difference from the programmed basal rate. Standardized all basal units to `u/hr` across the top bar, Mission Control card, and graph tooltips.
- **Insiight-Style Stepped Basal Indicator & Loop Status Ring:** Added an Insiight-inspired stepped-line SVG icon (amber dip for reduced basal, cyan step-up for increased basal, flat for scheduled) paired with the live `+/- u/hr` delta below `Basal` in Mission Control and inline on the top-bar pill. Added a live **Loop Status Ring** next to the profile name on both the top bar and Mission Control (green for active `<= 10m`, yellow for aging `11-15m`, red for stale/error, and a half-circle icon when Closed Loop is explicitly turned off / Open Loop).
- **Bottom-Anchored Full-Timeframe Basal Graph & Hover Tooltips:** Anchored the blue stepped basal bars cleanly to the bottom of both the Mission Control and top-bar popover graphs, extending seamlessly edge-to-edge across the entire selected timeframe (`1h`, `3h`, `6h`, `12h`, `24h`). Added instant hover tooltips for both CGM readings and basal segments alongside color-coded **Avg**, **Range**, and **In Range %** statistics.
- **High-Contrast Top-Bar Pill Typography:** Unified the font family, size (`11.5px`), and weight across the entire Nightscout top-bar pill (including `IOB` and `COB`), locked the profile name to purple (`var(--accent-hover)`) across all glucose zones, and kept supporting telemetry crisp white against the zone-colored pill background for easier reading.
- **Telemetry Sync & Rendering Fixes:** Resolved a startup race condition that could leave the Mission Control Nightscout card stuck on `Not configured` before telemetry hydrated, and scoped the chart container selector so header SVG icons are never overwritten by duplicate graphs.

#### Mission Control Startup, Seerr Requests & UniFi Protect Controls
- **Always Launch to Mission Control:** Configured Mace Command to open directly to the **Mission Control** dashboard on startup regardless of which tab was active when the app was last closed.
- **Seerr Requests Mission Control Card:** Added a draggable, resizable **Seerr Requests** card displaying pending requests and the last 5 approved movie/TV requests with TMDB poster artwork, requester details, inline Radarr/Sonarr quality profile dropdowns, and one-click **Approve** / **Deny** controls.
- **UniFi Protect Per-Camera Motion Alert Muting:** Added an **Alerts** button and popover inside the Homelab Services UniFi Protect section to selectively mute or unmute motion notifications and live preview popups for individual cameras.
- **Individual Event Dismissal:** Added per-item `x` dismiss buttons to the Recent Events timeline so individual entries can be cleared without wiping the entire log.

---
## What's New in v1.14.0

#### Mission Control Unified Dashboard & Auto-Stacking Layout Engine
- **Unified Mission Control Canvas:** Introduced a full-screen Mission Control overview bringing together Active Streams (Tautulli), Homelab Services, 3D Printers (Bambu Lab), Nightscout CGM, Climate & Appliances, Govee Lighting, and Recent Events on a draggable, resizable canvas (`mace.mcCanvasLayout.v2`).
- **Smart Auto-Height & Vertical Collision Engine:** Cards now hug their live content cleanly without runaway empty space or overlapping. When an upper card expands (such as SABnzbd queuing downloads above Nightscout CGM, or new Tautulli streams starting above Recent Events), cards underneath smoothly push down—and glide back up to a tight gap when content shrinks.
- **Tautulli Active Streams Card:** Displays live Plex playback with cached poster artwork, video/audio/container transcode details, WAN/LAN location, bandwidth, end-time estimates, auto-sizing card height, and accurate player badges (**LG / webOS**, **Samsung / Tizen**, **Apple TV**, **Roku**, **Edge**, **Xbox**, **PlayStation**, and **Plex**).
- **Homelab Services Live Panel:** Combines a live **UniFi Gateway** summary (WAN IP, ISP, uptime, live Down/Up throughput, latency, and client count), **UniFi Protect** camera status, version number, **Update Available** badges (for both Network & Protect), and real-time **Last Motion** camera tracking, plus a full **SABnzbd** queue list (showing all queued items, progress %, and remaining size) alongside unRAID, Pi-hole, Sonarr, Radarr, and Seerr—rendered flicker-free with synchronous DOM updates.
- **3D Printers Card:** Respects manual card width and cleanly hugs its content whether inline Live Video is open or closed.

#### Real-Time UniFi Protect Motion, Rich Recent Events & Automations
- **UniFi Protect Live WebSocket & Motion Preview Popup:** Added a zero-dependency native HTTPS WebSocket listener (`/proxy/protect/integration/v1/subscribe/events`) for instant Protect motion and doorbell alerts. Triggering motion pops up a 15-second **Live Motion Preview** above the Windows toast area (refreshing every 1.2s, pausing while hovered, with a one-click **Open Protect** button).
- **Rich Recent Events Timeline:** Records up to 150 recent events with **16:9 camera snapshot thumbnails** for UniFi Protect motion/doorbell alerts and **movie/TV poster artwork** for SABnzbd downloads (including category, size, and completed download speed). Removed the redundant Notification Bell and Recent Events Test button for a cleaner UI.
- **Reliable SABnzbd Completion Detection:** Upgraded history tracking (`seenCompletedNzoIds`) so both movies and TV episodes that spend time verifying or unpacking always trigger Windows toast notifications (with poster artwork) and Recent Events entries the moment they complete.
- **Visual IFTTT Automation Rule Engine:** Create custom trigger-to-action rules with optional time-window scheduling (`Start` / `End` times). Supports triggers from Ring, UniFi Protect, Nightscout, Bambu Lab, Bosch, and service health—driving Govee flashes/room toggles, Nest Eco mode, SABnzbd 25% throttling, Protect PiP pop-out, or custom webhooks.
- **Local LAN Telemetry & Control API (Port 3742):** Optional local HTTP server (`GET /api/state`, `GET /api/events`, `POST /api/action`) with optional `X-Api-Key` header authentication for integrating Mace Command with Home Assistant, Stream Deck, or local scripts.

#### Ring Zero-Setup Packaging & Diagnostics
- **Zero-Install Bundled Ring Support (`ring-client-api` v14):** Replaced legacy CommonJS `require()` fallbacks with a pure native ESM `import()` loader (`loadRingModule`) and explicitly bundled `node_modules/@shinyoshiaki/binary-data/src/node_modules` in `package.json` (`build.files`) alongside a module resolver shim. Users can now install Mace Command, sign in to Ring with 2FA, and connect cameras out of the box with no external Node.js or package installs.
- **Rolling Diagnostics Log & Export:** Added a 512 KB rolling `mace-command.log` in `userData` with a one-click **Export Logs** button in Settings for troubleshooting.
- **Cleaner Console & Performance:** Condensed `[telemetry]` terminal logging to a single line and consolidated multiple `document.body` `MutationObserver` loops in `shell.html` into a single debounced observer.

---
## Key Features

* **Bottom-Right In-App Toasts & Desktop Notifications:** Anchors the in-app toast badge to the bottom-right corner (`bottom: 16px; right: 16px;`) and dispatches an in-app toast alongside desktop notifications from `sendDesktopNotification` so updates stay visible even when Windows suppresses or queues OS banners.

* **macOS First-Install Gatekeeper Note:** When manually mounting or copying an unsigned `.dmg` on macOS, click **Done** if macOS blocks `"Mace Command.app"`, then run `xattr -cr "/Applications/Mace Command.app"` in Terminal (or click **Open Anyway** under **System Settings -> Privacy & Security**).

* **Isolated Service Sessions (`WebContentsView`):** Runs each web service in its own isolated `persist:<id>` Electron session partition so logins, cookies, and local storage never collide.

* **Encrypted Credential Vault & 1-Click Auto-Fill:**

  * Stores credentials locally using native OS encryption (**Windows DPAPI** / **macOS Keychain**).

  * Supports standard username + password logins as well as password-only portals (such as Pi-hole v6).

  * Trigger autofill from the toolbar key icon or via global shortcut (`Ctrl + Shift + L` on Windows / `Cmd + Shift + L` on macOS).

* **App Lock Screen & Inactivity Auto-Lock:** Protects local access with a SHA-256 hashed PIN or password, custom lock-screen branding, quick idle timeout presets (`Off` / `5m` / `15m` / `30m` / `60m` or custom minutes), immediate setting persistence, and background idle polling against `getSystemIdleTime()`.

* **Live Telemetry & Background Polling:** Streams real-time SABnzbd queue updates alongside UniFi, unRAID, and Docker stack views, with 15-second startup and 5-minute background update checks and `update-check.log` diagnostics.

* **Cross-Platform Auto-Updates:**

  * **Windows:** Seamless in-place NSIS installer updates via `electron-updater`.

  * **macOS (`arm64`):** Downloads `.dmg` releases into `~/Downloads` with live byte-level progress, hands off to a detached updater script that mounts the `.dmg`, replaces `/Applications/Mace Command.app`, clears quarantine attributes (`xattr -cr`), and relaunches automatically.

* **Automated Release Pipeline:**

  * `publish.ps1` runs pre-flight checks, updates `README.md` (retaining the 3 latest release blocks), builds and publishes Windows releases, and prunes GitHub Releases to keep the latest 5 builds.

  * GitHub Actions (`.github/workflows/build-mac.yml`) builds and attaches `Mace.Command-<version>-arm64.dmg` on published releases.

  * Run `.\publish.ps1` to build and publish releases, update `README.md`, commit/push to `origin/main`, and prune GitHub Releases to the latest 5 builds:

    ```
    Set-Location "C:\Users\Justin\Projects\Mace-Command"
    .\publish.ps1
    ```

Copyright (c) 2026 Justin Mace / Mace Audio. All rights reserved.
