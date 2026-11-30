# Mace Command (v1.11.5)
A cross-platform Electron desktop management hub and live telemetry dashboard for self-hosted homelabs - built for **Windows (x64)** and **macOS (Apple Silicon `arm64`)**.

---

## What's New in v1.11.5

- **Two-Step Login Autofill (Tidepool & Email-First Portals):** Upgraded `autofill-active-tab` and `checkActiveTabForLoginForm()` in `src\main.js` to detect email-only login screens, click **Continue / Next**, and automatically fill and submit the password step across both SPA transitions and auth redirects.
- **Health Portal Subdomain Autofill Support:** Extended the autofill host safety check to allow `*.tidepool.org` and `*.nightscoutpro.com` auth redirects seamlessly.

---
## What's New in v1.11.4

- **In-Tab Nightscout & Tidepool Links:** Updated `setWindowOpenHandler` in `src\main.js` so **Visit Site** and other `nightscoutpro.com` / `tidepool.org` links open directly inside the active tab instead of launching an external browser.
- **README Modal Dynamic Side Logos:** Added the same 1080p–4K gutter-centered Mace Command side logos to the Release Notes modal whenever it opens after an update or manually.

---
## What's New in v1.11.3

- **Optional Nightscout & Tidepool Tabs (Off by Default):** Added isolated **Nightscout** (`https://my.nightscoutpro.com/`) and **Tidepool** (`https://app.tidepool.org/login`) tabs disabled by default so they stay hidden until toggled on in **Settings → Connections & APIs**.
- **Live Nightscout CGM Telemetry & Alerts:** Polls `/api/v1/entries/sgv.json` every 60 seconds when Nightscout is enabled and pointed at a Nightscout site URL, displaying live `mg/dL`, trend arrow, and delta on the tab pill with high/low desktop & toast alerts.
- **Dynamic 1080p–4K Settings Side Logos:** Automatically centers the left and right Mace Command logos in the gutters between the window edges and the Settings frame, scaling proportionally across 1080p, 1440p, and 4K displays.
- **Live GitHub Release Notes Fetch:** Updated `readReadmeText()` in `src\main.js` to fetch the latest `README.md` directly from GitHub (3-second timeout) with automatic fallback to the bundled local copy when offline.

---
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
