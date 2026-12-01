# Mace Command (v1.13.2)

---

## What's New in v1.13.2

<!-- v1.13.3-notes-start -->
### v1.13.3 (December 2026)

#### Cross-Platform Config Migration (Windows ↔ macOS)
- **Full Decrypted JSON Export & Import:** Added in-app **Export JSON** and **Import JSON** dialogs (`export-decrypted-config` / `import-decrypted-config`) to transfer full configurations—including API keys, passwords, and integrations—between Windows (DPAPI) and macOS (Keychain).
- **Deep Secret Decryption:** Added recursive secret decryption (`v1133DeepDecryptSecrets`) across `export-config` and `export-encrypted-bundle` so nested integration credentials (Nest, Bosch, Bambu Lab, Govee, Ring) export cleanly without OS-locked blobs.
- **Immediate In-Memory Hydration:** Fixed `import-decrypted-config` to hydrate the live in-memory `config` object and refresh tab views immediately on import, ensuring Settings fields populate right away and persist across restarts.

#### Automations & Integrations
- **Multi-Room Tautulli → Govee Automations:** Fixed `mergeAutomations()` and `save-automations` to preserve, save, and persist multi-room `tautulliRules` with stable IDs, player-name matching, and snapshot/restore state (`restoreOnStop`).
- **Nightscout Label Caching:** Cached resolved Nightscout profile labels per base URL so `treatments.json`, `profile.json`, and `status.json` are queried once on startup instead of on every telemetry poll.
- **Ring Token Management:** Added a **Clear Token** button in Ring settings to cleanly disconnect and reset saved Ring refresh tokens.

#### UI, Branding & Layout Polish
- **Nightscout Telemetry Display Location:** Added a **Display Location** selector (`Top Bar Pill Only`, `Left Sidebar Only`, `Both`) inside **Settings → Telemetry & Alerts → Per-App Telemetry Metrics → Nightscout**, and removed the duplicate Nightscout telemetry card from **Connections & APIs**.
- **Unified Centered Footer:** Removed the duplicate webview-injected watermark in `src/main.js` and standardized on a single opaque, centered bottom footer with the **MACE AUDIO** logo and all-caps `Copyright © 2026 Justin Mace / MACE AUDIO. All rights reserved.`
- **Tab Viewport Clearance:** Reserved `24px` at the bottom of embedded tab bounds (`getViewBounds`) so web content (such as unRAID's bottom status bar) renders cleanly above the global footer.
- **Quick Actions Button:** Replaced the lightning bolt icon on the Quick Actions button with the **MACE AUDIO** logo and lifted its position (`bottom: 36px`) to clear the footer.
- **Lock Screen Branding:** Enlarged the **MACE AUDIO** emblem (`300px`) on the lock screen and updated the lock screen copyright text to all-caps `MACE AUDIO`.

#### Terminal & Stability
- **Clean Console Output:** Added Chromium `ignore-certificate-errors` and `log-level=3` switches to silence local self-signed SSL handshake spam (`net_error -202`), and suppressed background Ring push-receiver ECDH noise.
<!-- v1.13.3-notes-end -->

### Nest & Ring Cameras Popover & Doorbell/Motion Alerts

* **Top HUD Cameras Pill & Popover:** Automatically detects configured Google Nest and Ring cameras and displays a **Cameras** pill on the top HUD (staying hidden when neither service is configured), opening a scrollable popover with per-camera cards and battery status badges.

* **Google Nest Cameras (SDM WebRTC):** Auto-discovers Nest Cams and Doorbells from your existing Google Smart Device Management credentials and streams live video natively inside a `<video>` player using browser WebRTC negotiation with automatic 4-minute keepalive extensions.

* **Ring Cameras (`ring-client-api`):** Supports on-demand JPEG snapshots (**Load Snapshot** / **Refresh Snapshot**), built-in Ring email/password/2FA sign-in in **Settings -> Connections & APIs** with encrypted auto-rotating refresh tokens, and native Windows desktop toast notifications on doorbell presses and motion events.

### Configurable Rolling Calendar Range & Lock Screen Polish

* **Adjustable Rolling Agenda Window:** Added a **Rolling Agenda Range** selector (`1 Day (Today)`, `3 Days`, `5 Days`, `7 Days`, `14 Days`) in **Settings -> General & Updates** alongside multi-calendar `.ics` / `webcal://` deduplication and dynamic sidebar agenda headers.

* **Clean Lock Screen Watermark:** Automatically hides the bottom global MACE AUDIO banner whenever the app lock screen is active and restores it upon unlock, paired with centered MACE AUDIO lock-screen branding.

* **Windows Toast Branding (`MaceCommand.Desktop`):** Configures the Windows AppUserModelId with synchronous `IconUri` registration and toast XML logo overrides so notifications display the Mace Command icon reliably.

---

## What's New in v1.13.1

<!-- v1.13.3-notes-start -->
### v1.13.3 (December 2026)

#### Cross-Platform Config Migration (Windows ↔ macOS)
- **Full Decrypted JSON Export & Import:** Added in-app **Export JSON** and **Import JSON** dialogs (`export-decrypted-config` / `import-decrypted-config`) to transfer full configurations—including API keys, passwords, and integrations—between Windows (DPAPI) and macOS (Keychain).
- **Deep Secret Decryption:** Added recursive secret decryption (`v1133DeepDecryptSecrets`) across `export-config` and `export-encrypted-bundle` so nested integration credentials (Nest, Bosch, Bambu Lab, Govee, Ring) export cleanly without OS-locked blobs.
- **Immediate In-Memory Hydration:** Fixed `import-decrypted-config` to hydrate the live in-memory `config` object and refresh tab views immediately on import, ensuring Settings fields populate right away and persist across restarts.

#### Automations & Integrations
- **Multi-Room Tautulli → Govee Automations:** Fixed `mergeAutomations()` and `save-automations` to preserve, save, and persist multi-room `tautulliRules` with stable IDs, player-name matching, and snapshot/restore state (`restoreOnStop`).
- **Nightscout Label Caching:** Cached resolved Nightscout profile labels per base URL so `treatments.json`, `profile.json`, and `status.json` are queried once on startup instead of on every telemetry poll.
- **Ring Token Management:** Added a **Clear Token** button in Ring settings to cleanly disconnect and reset saved Ring refresh tokens.

#### UI, Branding & Layout Polish
- **Nightscout Telemetry Display Location:** Added a **Display Location** selector (`Top Bar Pill Only`, `Left Sidebar Only`, `Both`) inside **Settings → Telemetry & Alerts → Per-App Telemetry Metrics → Nightscout**, and removed the duplicate Nightscout telemetry card from **Connections & APIs**.
- **Unified Centered Footer:** Removed the duplicate webview-injected watermark in `src/main.js` and standardized on a single opaque, centered bottom footer with the **MACE AUDIO** logo and all-caps `Copyright © 2026 Justin Mace / MACE AUDIO. All rights reserved.`
- **Tab Viewport Clearance:** Reserved `24px` at the bottom of embedded tab bounds (`getViewBounds`) so web content (such as unRAID's bottom status bar) renders cleanly above the global footer.
- **Quick Actions Button:** Replaced the lightning bolt icon on the Quick Actions button with the **MACE AUDIO** logo and lifted its position (`bottom: 36px`) to clear the footer.
- **Lock Screen Branding:** Enlarged the **MACE AUDIO** emblem (`300px`) on the lock screen and updated the lock screen copyright text to all-caps `MACE AUDIO`.

#### Terminal & Stability
- **Clean Console Output:** Added Chromium `ignore-certificate-errors` and `log-level=3` switches to silence local self-signed SSL handshake spam (`net_error -202`), and suppressed background Ring push-receiver ECDH noise.
<!-- v1.13.3-notes-end -->

### Govee Lights Integration (Cloud OpenAPI & Room Groups)

* **Auto-Discovery & Room Grouping:** Automatically discovers all Wi-Fi bulbs and smart plugs on your Govee account and organizes them into clean, collapsible room groups (**Dining Room Lights**, **Kitchen Lights**, **Living Room Lights**, and **Other Lights**).

* **Custom Group Overrides & Scrolling Lists:** Assign individual bulbs to custom room groups right from the popover with live smooth-scrolling containers and sticky headers.

* **Full API Control Suite:** Control **Power (On/Off)**, **Brightness sliders**, **White Color Temperature (Kelvin)**, **RGB Color picker**, and fetch/apply **Dynamic Scenes** on both a room-wide level and per individual bulb.

### Nightscout CGM Graph Popover & Alarm Snooze

* **Interactive History Chart:** Click Maggie's Nightscout pill on the top bar to open an interactive SVG glucose graph popover with range selectors (**1h**, **3h**, **6h**, **12h**, **24h**), target-zone shading, and live stats (**Avg**, **Min-Max**, **Time-in-Range %**).

* **Direct Site Link:** Click **Open Site** in the popover header to jump straight to your personal Nightscout site.

* **Alarm Snooze Timer:** Silence Nightscout web audio and suppress native alerts for **30m**, **60m**, **120m**, or a **Custom** number of minutes with a one-click **Unsnooze** button.

### Cross-Device Automations & State Restoration

* **Nightscout CGM Alerts:** Automatically flashes or sets designated Govee bulbs to Low/High alert colors when BG goes out of range, holding until readings return to normal or a max duration expires—automatically restoring bulbs to their exact prior state.

* **Bambu Lab & Bosch Dishwasher Flashes:** Flash selected Govee bulbs when a 3D print finishes/fails or when a dishwasher cycle completes, then seamlessly restore previous lighting states.

* **Multi-Room Tautulli / Plex Playback Scenes:** Configure multiple independent room rules (e.g., Living Room TV, Bedroom TV) so that when playback starts on a specified player, room-specific fan lights turn off while backlight/uplighter accent lamps turn on—restoring previous lighting states when playback stops.

### One-Click Routines & UI Polish

* **Goodnight & Movie Mode Routines:** Quick actions available in the Govee popover and Quick Actions drawer (`Ctrl+Shift+Q`) to turn off all lights (and optionally set Nest to Eco mode) or dim lights to a custom percentage and throttle SABnzbd downloads.

* **Collapsible Settings Accordion Dropdowns:** Streamlined Settings modal where all section cards collapse into clean dropdown headers to eliminate scrolling fatigue on standard 1080p/1440p monitors.

---

## What's New in v1.13.0

<!-- v1.13.3-notes-start -->
### v1.13.3 (December 2026)

#### Cross-Platform Config Migration (Windows ↔ macOS)
- **Full Decrypted JSON Export & Import:** Added in-app **Export JSON** and **Import JSON** dialogs (`export-decrypted-config` / `import-decrypted-config`) to transfer full configurations—including API keys, passwords, and integrations—between Windows (DPAPI) and macOS (Keychain).
- **Deep Secret Decryption:** Added recursive secret decryption (`v1133DeepDecryptSecrets`) across `export-config` and `export-encrypted-bundle` so nested integration credentials (Nest, Bosch, Bambu Lab, Govee, Ring) export cleanly without OS-locked blobs.
- **Immediate In-Memory Hydration:** Fixed `import-decrypted-config` to hydrate the live in-memory `config` object and refresh tab views immediately on import, ensuring Settings fields populate right away and persist across restarts.

#### Automations & Integrations
- **Multi-Room Tautulli → Govee Automations:** Fixed `mergeAutomations()` and `save-automations` to preserve, save, and persist multi-room `tautulliRules` with stable IDs, player-name matching, and snapshot/restore state (`restoreOnStop`).
- **Nightscout Label Caching:** Cached resolved Nightscout profile labels per base URL so `treatments.json`, `profile.json`, and `status.json` are queried once on startup instead of on every telemetry poll.
- **Ring Token Management:** Added a **Clear Token** button in Ring settings to cleanly disconnect and reset saved Ring refresh tokens.

#### UI, Branding & Layout Polish
- **Nightscout Telemetry Display Location:** Added a **Display Location** selector (`Top Bar Pill Only`, `Left Sidebar Only`, `Both`) inside **Settings → Telemetry & Alerts → Per-App Telemetry Metrics → Nightscout**, and removed the duplicate Nightscout telemetry card from **Connections & APIs**.
- **Unified Centered Footer:** Removed the duplicate webview-injected watermark in `src/main.js` and standardized on a single opaque, centered bottom footer with the **MACE AUDIO** logo and all-caps `Copyright © 2026 Justin Mace / MACE AUDIO. All rights reserved.`
- **Tab Viewport Clearance:** Reserved `24px` at the bottom of embedded tab bounds (`getViewBounds`) so web content (such as unRAID's bottom status bar) renders cleanly above the global footer.
- **Quick Actions Button:** Replaced the lightning bolt icon on the Quick Actions button with the **MACE AUDIO** logo and lifted its position (`bottom: 36px`) to clear the footer.
- **Lock Screen Branding:** Enlarged the **MACE AUDIO** emblem (`300px`) on the lock screen and updated the lock screen copyright text to all-caps `MACE AUDIO`.

#### Terminal & Stability
- **Clean Console Output:** Added Chromium `ignore-certificate-errors` and `log-level=3` switches to silence local self-signed SSL handshake spam (`net_error -202`), and suppressed background Ring push-receiver ECDH noise.
<!-- v1.13.3-notes-end -->

### Command HUD & Collapsible Left Sidebar

* **Dedicated Console Sidebar:** Moved all service tabs into a resolution-aware left sidebar (`240px` at 1080p, `270px` at 1440p, `300px` at 4K) with live status dots and telemetry badges.

* **Pin, Auto-Hide & Icon Rail (`Ctrl+B`):** Pin the sidebar open or switch to **Auto-Hide** so it smoothly collapses into a compact `52px` icon rail when not hovered.

* **44px Top Command HUD:** Locked the top bar into a clean, single-row HUD featuring pinned hero pills (Nightscout CGM, active SABnzbd downloads, and critical UniFi Protect / unRAID alerts), a clickable **Command Palette** (`Ctrl+K`) launcher, and a live clock & date readout.

### Nightscout Pro Active Profile Label

* **Live Profile Name on Top Bar:** Automatically resolves and displays your active Nightscout Pro profile name (checking active Profile Switch treatments, `profile.json`, and `status.json` custom title) directly on the top HUD CGM pill alongside glucose, trend arrow, delta, and optional IOB/COB/basal telemetry.

### Bambu Lab 3D Printers (Local & Cloud MQTT)

* **Dual-Mode MQTT Support:** Monitor multiple Bambu Lab printers (e.g., H2C, P1S) via **Local LAN TLS MQTT** (`port 8883` with Access Code) or **Bambu Cloud MQTT** (`us/eu/sg/cn.mqtt.bambulab.com`) using the built-in **Get Token** login helper—keeping Bambu Handy active without LAN-Only Mode.

* **Flicker-Free Top HUD Pills:** Crisp vector printer icons with in-place DOM updates showing `Ready`, active print progress `%` & remaining time, `Paused`, or `Failed` states.

* **Live Telemetry Popover & Alerts:** Click any printer pill to view current job name, layer progress (`Layer X / Y`), and Nozzle/Bed current vs. target temperatures. Sends native Windows notifications when a print finishes or fails.

### Google Nest Thermostat (Direct SDM API)

* **Top HUD Climate Pill:** Displays live ambient temperature (°F), humidity %, mode, and target setpoint with color-coded Heating/Cooling states.

* **Interactive Popover Controls:** Click the Nest pill to nudge target temperature (`-` / `+`) or switch between **Heat**, **Cool**, **Auto**, **Eco**, and **Off**.

* **Built-In Setup & Test:** Configure your Google Smart Device Management Project ID and OAuth credentials under **Settings -> Connections & APIs** with one-click **Test & Connect**.

### Bosch Dishwasher (Home Connect API)

* **Cycle & Rinse Aid Monitoring:** Connects directly to the Home Connect API with automatic OAuth refresh token rotation and a live Server-Sent Events (SSE) stream.

* **Top HUD Pill & Latched Alerts:** Shows remaining cycle time, progress %, and `DW Done` state, plus a persistent **Rinse Aid Low** alert badge that stays latched until you click **Mark Rinse Aid Refilled** in the popover.

* **Native Notifications:** Alerts you immediately when a wash cycle finishes or when Finish Rinse Aid runs low.

### Multi-Calendar Sidebar Agenda & DAKboard Pop-Out

* **Color-Coded Today's Agenda:** Pinned at the bottom of the left sidebar, merging today's events (including daily, weekly, and yearly recurring events) from multiple **iPhone / iCloud (`webcal://`)** and **Google Calendar (`.ics`)** feeds with custom colors per calendar.

* **DAKboard / Calendar Pop-Out:** Dedicated calendar icon right next to the **Mace Command** menu opens your DAKboard Private Display URL in its own persistent window (configured under **Settings -> General & Updates**).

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

Copyright © 2026 Justin Mace / Mace Audio. All rights reserved.
