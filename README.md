# Mace Command (v1.12.1)
A cross-platform Electron desktop management hub and live telemetry dashboard for self-hosted homelabs - built for **Windows (x64)** and **macOS (Apple Silicon `arm64`)**.

---

## What's New in v1.12.1

- **Nightscout Pill Layout & Fixed-Size `IOB` / `COB` Labels:** Grouped the blood glucose reading, trend arrow, and 5-minute delta cleanly together (`197 ↘ -11`), added `•` separators between remaining metrics, and appended fixed `10px` `IOB` and `COB` labels behind insulin/carb values so they stay compact even when scaling the pill font larger.
- **Improved Nightscout Basal Rate Detection:** Upgraded basal lookup to check `devicestatus.json`, Nightscout's `/api/v2/properties/basal`, active `Temp Basal` treatments, and the scheduled profile so basal rates display reliably across pump/loop setups.
- **Zero-Flicker Telemetry Pill Updates:** Added change-detection guards and synchronous 2-line pill formatting so background polling no longer causes the top bar to flash.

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
## What's New in v1.11.9

- **macOS Build Runner Migration (`macos-15`):** Updated `.github\workflows\build-mac.yml` to build Apple Silicon (`.dmg`) releases on GitHub's `macos-15` runner pool, resolving retired `macos-14` failures and `macos-latest` queue timeouts.
- **Full Nightscout Settings & Telemetry Release:** Packages the native `key-nightscout` access token field, **Save & Apply** persistence, and **Per-App Telemetry** toggles into a synced Windows + macOS release.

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
