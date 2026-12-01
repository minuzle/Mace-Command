# Mace Command (v1.13.1)
A cross-platform Electron desktop management hub and live telemetry dashboard for self-hosted homelabs - built for **Windows (x64)** and **macOS (Apple Silicon `arm64`)**.

---

## What's New in v1.13.1

### Govee Lights Integration (Cloud OpenAPI & Room Groups)
- **Auto-Discovery & Room Grouping:** Automatically discovers all Wi-Fi bulbs and smart plugs on your Govee account and organizes them into clean, collapsible room groups (**Dining Room Lights**, **Kitchen Lights**, **Living Room Lights**, and **Other Lights**).
- **Custom Group Overrides & Scrolling Lists:** Assign individual bulbs to custom room groups right from the popover with live smooth-scrolling containers and sticky headers.
- **Full API Control Suite:** Control **Power (On/Off)**, **Brightness sliders**, **White Color Temperature (Kelvin)**, **RGB Color picker**, and fetch/apply **Dynamic Scenes** on both a room-wide level and per individual bulb.

### Nightscout CGM Graph Popover & Alarm Snooze
- **Interactive History Chart:** Click Maggie's Nightscout pill on the top bar to open an interactive SVG glucose graph popover with range selectors (**1h**, **3h**, **6h**, **12h**, **24h**), target-zone shading, and live stats (**Avg**, **Min–Max**, **Time-in-Range %**).
- **Direct Site Link:** Click **Open Site ↗** in the popover header to jump straight to your personal Nightscout site.
- **Alarm Snooze Timer:** Silence Nightscout web audio and suppress native alerts for **30m**, **60m**, **120m**, or a **Custom** number of minutes with a one-click **Unsnooze** button.

### Cross-Device Automations & State Restoration
- **Nightscout CGM Alerts:** Automatically flashes or sets designated Govee bulbs to Low/High alert colors when BG goes out of range, holding until readings return to normal or a max duration expires—automatically restoring bulbs to their exact prior state.
- **Bambu Lab & Bosch Dishwasher Flashes:** Flash selected Govee bulbs when a 3D print finishes/fails or when a dishwasher cycle completes, then seamlessly restore previous lighting states.
- **Multi-Room Tautulli / Plex Playback Scenes:** Configure multiple independent room rules (e.g., Living Room TV, Bedroom TV) so that when playback starts on a specified player, room-specific fan lights turn off while backlight/uplighter accent lamps turn on—restoring previous lighting states when playback stops.

### One-Click Routines & UI Polish
- **Goodnight & Movie Mode Routines:** Quick actions available in the Govee popover and Quick Actions drawer (`Ctrl+Shift+Q`) to turn off all lights (and optionally set Nest to Eco mode) or dim lights to a custom percentage and throttle SABnzbd downloads.
- **Collapsible Settings Accordion Dropdowns:** Streamlined Settings modal where all section cards collapse into clean dropdown headers to eliminate scrolling fatigue on standard 1080p/1440p monitors.

---
---
## What's New in v1.13.0

### Command HUD & Collapsible Left Sidebar
- **Dedicated Console Sidebar:** Moved all service tabs into a resolution-aware left sidebar (`240px` at 1080p, `270px` at 1440p, `300px` at 4K) with live status dots and telemetry badges.
- **Pin, Auto-Hide & Icon Rail (`Ctrl+B`):** Pin the sidebar open or switch to **Auto-Hide** so it smoothly collapses into a compact `52px` icon rail when not hovered.
- **44px Top Command HUD:** Locked the top bar into a clean, single-row HUD featuring pinned hero pills (Nightscout CGM, active SABnzbd downloads, and critical UniFi Protect / unRAID alerts), a clickable **Command Palette** (`Ctrl+K`) launcher, and a live clock & date readout.

### Nightscout Pro Active Profile Label
- **Live Profile Name on Top Bar:** Automatically resolves and displays your active Nightscout Pro profile name (checking active Profile Switch treatments, `profile.json`, and `status.json` custom title) directly on the top HUD CGM pill alongside glucose, trend arrow, delta, and optional IOB/COB/basal telemetry.

### Bambu Lab 3D Printers (Local & Cloud MQTT)
- **Dual-Mode MQTT Support:** Monitor multiple Bambu Lab printers (e.g., H2C, P1S) via **Local LAN TLS MQTT** (`port 8883` with Access Code) or **Bambu Cloud MQTT** (`us/eu/sg/cn.mqtt.bambulab.com`) using the built-in **Get Token** login helper—keeping Bambu Handy active without LAN-Only Mode.
- **Flicker-Free Top HUD Pills:** Crisp vector printer icons with in-place DOM updates showing `Ready`, active print progress `%` & remaining time, `Paused`, or `Failed` states.
- **Live Telemetry Popover & Alerts:** Click any printer pill to view current job name, layer progress (`Layer X / Y`), and Nozzle/Bed current vs. target temperatures. Sends native Windows notifications when a print finishes or fails.

### Google Nest Thermostat (Direct SDM API)
- **Top HUD Climate Pill:** Displays live ambient temperature (°F), humidity %, mode, and target setpoint with color-coded Heating/Cooling states.
- **Interactive Popover Controls:** Click the Nest pill to nudge target temperature (`-` / `+`) or switch between **Heat**, **Cool**, **Auto**, **Eco**, and **Off**.
- **Built-In Setup & Test:** Configure your Google Smart Device Management Project ID and OAuth credentials under **Settings -> Connections & APIs** with one-click **Test & Connect**.

### Bosch Dishwasher (Home Connect API)
- **Cycle & Rinse Aid Monitoring:** Connects directly to the Home Connect API with automatic OAuth refresh token rotation and a live Server-Sent Events (SSE) stream.
- **Top HUD Pill & Latched Alerts:** Shows remaining cycle time, progress %, and `DW Done` state, plus a persistent **Rinse Aid Low** alert badge that stays latched until you click **Mark Rinse Aid Refilled** in the popover.
- **Native Notifications:** Alerts you immediately when a wash cycle finishes or when Finish Rinse Aid runs low.

### Multi-Calendar Sidebar Agenda & DAKboard Pop-Out
- **Color-Coded Today's Agenda:** Pinned at the bottom of the left sidebar, merging today's events (including daily, weekly, and yearly recurring events) from multiple **iPhone / iCloud (`webcal://`)** and **Google Calendar (`.ics`)** feeds with custom colors per calendar.
- **DAKboard / Calendar Pop-Out:** Dedicated calendar icon right next to the **Mace Command** menu opens your DAKboard Private Display URL in its own persistent window (configured under **Settings -> General & Updates**).

---
---
## What's New in v1.12.0

- **Dedicated Nightscout Site URL & Instant Telemetry:** Added a separate **Nightscout Site URL (Telemetry)** setting (pre-configured for personal Nightscout Pro sites) so the **Nightscout** tab can remain pointed at `https://my.nightscoutpro.com/` for site administration. Fixed the inline **Test** button (`/pebble` with `/api/v1/entries/sgv.json` fallback), wired immediate polling on launch and on **Refresh Status & Telemetry**, and added **Reading Age**, **Uploader Battery %**, and **Basal Rate** metrics.
- **Expanded Per-App Telemetry Across All 12 Tabs:** Added toggleable metrics under **Settings → Telemetry & Alerts → Per-App Telemetry Metrics** for every service:
  - **UniFi Network:** API-key `/stat/health` fallback for reliable **WAN Throughput**, plus **WAN Latency (ms)**, **Gateway CPU / RAM**, **WAN Status**, and **Offline Devices**.
  - **UniFi Protect:** **Active Motion** count and **NVR Storage %**.
  - **unRAID:** **CPU %**, **Hottest Drive Temp**, **Running VMs**, **UPS Battery %**, and **Uptime**.
  - **Plex:** Re-enabled **Active Streams**, **Transcodes**, and **Library Count**.
  - **SABnzbd:** **ETA / Time Left**, **Queue Count**, and **Free Disk (GB)**.
  - **Sonarr & Radarr:** **Upcoming Today**, **Health Warnings**, and **Low Disk Alerts**.
  - **Seerr:** **Approved Count**, **Available Count**, and **Open Issues**.
  - **Tautulli:** **Direct Play / Direct Stream** split and **LAN / WAN Bandwidth** split.
  - **Pi-hole:** **Total Queries**, **Active Clients**, and **Paused Status** alert.
  - **Nightscout & Tidepool:** Full CGM metric toggles (arrow, 5-min delta, IOB, COB, reading age, uploader battery, basal rate).
- **2-Line Telemetry Pill Wrapping & Per-Tab Font Sizing:** Telemetry pills automatically wrap onto two lines when 3+ metrics are enabled, and each tab now includes its own **Pill Font (default 10px)** size control with a one-click **Reset** button so priority tabs like Nightscout can be sized larger than others.
- **App Lock Screen & Settings UI Polish:** Removed conflicting `!important` lock-overlay guards that caused a blank screen on startup, added `#lock-screen-overlay` to `anyOverlayOpen()` so active tabs never cover the lock screen, aliased `--surface` and `--surface-2` theme variables for the lock card, and standardized the Nightscout API key label styling (`api-field`) to match all other settings fields.

---
## Key Features

- **Bottom-Right In-App Toasts & Desktop Notifications:** Anchors the in-app toast badge to the bottom-right corner (`bottom: 16px; right: 16px;`) and dispatches an in-app toast alongside desktop notifications from `sendDesktopNotification` so updates stay visible even when Windows suppresses or queues OS banners.
- **macOS First-Install Gatekeeper Note:** When manually mounting or copying an unsigned `.dmg` on macOS, click **Done** if macOS blocks `"Mace Command.app"`, then run `xattr -cr "/Applications/Mace Command.app"` in Terminal (or click **Open Anyway** under **System Settings → Privacy & Security**).
- **Isolated Service Sessions (`WebContentsView`):** Runs each web service in its own isolated `persist:<id>` Electron session partition so logins, cookies, and local storage never collide.
- **Encrypted Credential Vault & 1-Click Auto-Fill:**
  - Stores credentials locally using native OS encryption (**Windows DPAPI** / **macOS Keychain**).
  - Supports standard username + password logins as well as password-only portals (such as Pi-hole v6).
  - Trigger autofill from the toolbar key icon or via global shortcut (`Ctrl + Shift + L` on Windows / `Cmd + Shift + L` on macOS).
- **App Lock Screen & Inactivity Auto-Lock:** Protects local access with a SHA-256 hashed PIN or password, custom lock-screen branding, quick idle timeout presets (`Off` / `5m` / `15m` / `30m` / `60m` or custom minutes), immediate setting persistence, and background idle polling against `getSystemIdleTime()`.
- **Live Telemetry & Background Polling:** Streams real-time SABnzbd queue updates alongside UniFi, unRAID, and Docker stack views, with 15-second startup and 5-minute background update checks and `update-check.log` diagnostics.
- **Cross-Platform Auto-Updates:**
  - **Windows:** Seamless in-place NSIS installer updates via `electron-updater`.
  - **macOS (`arm64`):** Downloads `.dmg` releases into `~/Downloads` with live byte-level progress, hands off to a detached updater script that mounts the `.dmg`, replaces `/Applications/Mace Command.app`, clears quarantine attributes (`xattr -cr`), and relaunches automatically.
- **Automated Release Pipeline:**
  - `publish.ps1` runs pre-flight checks, updates `README.md` (retaining the 3 latest release blocks), builds and publishes Windows releases, and prunes GitHub Releases to keep the latest 5 builds.
  - GitHub Actions (`.github/workflows/build-mac.yml`) builds and attaches `Mace.Command-<version>-arm64.dmg` on published releases.
  - Run `.\publish.ps1` to build and publish releases, update `README.md`, commit/push to `origin/main`, and prune GitHub Releases to the latest 5 builds:
    ```powershell
    Set-Location "C:\Users\Justin\Projects\Mace-Command"
    .\publish.ps1
    ```

---
Copyright © 2026 Justin Mace / Mace Audio. All rights reserved.
