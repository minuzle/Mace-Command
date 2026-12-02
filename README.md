# Mace Command (v1.13.6)

---

## What's New in v1.13.6

#### Ring Live Video, Camera Wall & Bambu Lab Max-Res Streaming
- **Ring WebRTC Live View & MP4 Playback:** Added WebRTC live streaming (`createSimpleWebRtcSession`) and inline MP4 recording playback (`getEvents` / `getRecordingUrl`) in the Cameras popover and Camera Wall.
- **Protect-Style Camera Wall:** Added a sidebar-aligned **Camera Wall** view with telemetry and recent detections on the left, **2x2 Fill**, **1 Top + 3**, **1 Left + 3**, and **Auto** layout modes, hero camera pinning (`★`), and theater playback.
- **Bambu Lab Live Camera (P1S & H2C):** Added a **Live Camera (Max Res)** modal supporting native LAN TLS (`port 6000`) for P1S/A1 and bundled `ffmpeg-static` RTSPS (`port 322`) for H2C/X1C, plus optional LAN IP and Access Code inputs in Cloud mode.
- **Layering & Stability Fixes:** Prevented background tab flashes on popover close, kept Settings modals layered above Camera Wall, and guarded `pollStatusesAndTelemetry` against a null `mainWindow`.

---## What's New in v1.13.5

#### Govee & Bosch Home Connect Reliability
- **Fast 8-Worker Govee Polling Queue:** Replaced fixed batch polling with an 8-worker sliding queue, 3.5-second per-device timeout, 30-minute in-memory device list cache, and in-flight poll deduplication—cutting full 24-device polls from ~20s down to ~2–3s while keeping Nightscout BG light alerts instant.
- **Bosch Home Connect Rate-Limit Protection:** Bumped background polling from 90 seconds to 5 minutes, added in-flight deduplication, and added an automatic 15-minute cooldown whenever Home Connect returns `HTTP 429`.
- **Cleaner Diagnostics:** Scoped error logging accurately across Govee, Nest SDM, and Home Connect pollers.

---
## What's New in v1.13.4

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
- **macOS Local Network Prompt:** Added `NSLocalNetworkUsageDescription` to macOS `Info.plist` via `package.json` so macOS reliably prompts for local LAN access (unRAID, Pi-hole, UniFi, Bambu Lab) on fresh installs and updates.
- **Settings Config Transfer Cleanup:** Moved **Full Config Transfer (Export/Import JSON)** into **General & Updates** and removed the duplicate **Copy Config JSON / Import JSON** buttons from the version card.

#### Terminal & Stability
- **Clean Console Output:** Added Chromium `ignore-certificate-errors` and `log-level=3` switches to silence local self-signed SSL handshake spam (`net_error -202`), and suppressed background Ring push-receiver ECDH noise.

---
## What's New in v1.13.2

### Nest & Ring Cameras Popover & Doorbell/Motion Alerts

* **Top HUD Cameras Pill & Popover:** Automatically detects configured Google Nest and Ring cameras and displays a **Cameras** pill on the top HUD (staying hidden when neither service is configured), opening a scrollable popover with per-camera cards and battery status badges.

* **Google Nest Cameras (SDM WebRTC):** Auto-discovers Nest Cams and Doorbells from your existing Google Smart Device Management credentials and streams live video natively inside a `<video>` player using browser WebRTC negotiation with automatic 4-minute keepalive extensions.

* **Ring Cameras (`ring-client-api`):** Supports on-demand JPEG snapshots (**Load Snapshot** / **Refresh Snapshot**), built-in Ring email/password/2FA sign-in in **Settings -> Connections & APIs** with encrypted auto-rotating refresh tokens, and native Windows desktop toast notifications on doorbell presses and motion events.

### Configurable Rolling Calendar Range & Lock Screen Polish

* **Adjustable Rolling Agenda Window:** Added a **Rolling Agenda Range** selector (`1 Day (Today)`, `3 Days`, `5 Days`, `7 Days`, `14 Days`) in **Settings -> General & Updates** alongside multi-calendar `.ics` / `webcal://` deduplication and dynamic sidebar agenda headers.

* **Clean Lock Screen Watermark:** Automatically hides the bottom global MACE AUDIO banner whenever the app lock screen is active and restores it upon unlock, paired with centered MACE AUDIO lock-screen branding.

* **Windows Toast Branding (`MaceCommand.Desktop`):** Configures the Windows AppUserModelId with synchronous `IconUri` registration and toast XML logo overrides so notifications display the Mace Command icon reliably.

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

### v1.13.6
- **Ring Live Video & Recording Playback:** Added native WebRTC live streaming (`createSimpleWebRtcSession`) and inline MP4 recording playback (`getEvents` / `getRecordingUrl`) directly in the Cameras popover and Camera Wall.
- **Protect-Style Camera Wall:** Added a **Camera Wall** sidebar view with a left telemetry and recent-detections rail, **2×2 Fill**, **1 Top + 3**, **1 Left + 3**, and **Auto** layout modes, hero camera pinning (`★`), and full-screen theater playback.
- **Bambu Lab Max-Resolution Live Camera (P1S & H2C):** Added a full-viewport **Live Camera (Max Res)** viewer in the top Bambu pill supporting native LAN TLS (`port 6000`) for P1S/A1 and bundled `ffmpeg-static` RTSPS (`port 322`) for H2C/X1C, plus optional LAN IP and Access Code fields for Cloud-mode printers.
- **UI Layering & Stability Fixes:** Fixed zero-flash popover transitions over Camera Wall, aligned Camera Wall alongside the collapsible sidebar, kept Settings modals on top of camera overlays, guarded `pollStatusesAndTelemetry` against null `mainWindow`, and added a 15-minute `429` cooldown for Bosch Home Connect.
