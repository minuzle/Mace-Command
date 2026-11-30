# Mace Command (v1.11.8)
A cross-platform Electron desktop management hub and live telemetry dashboard for self-hosted homelabs - built for **Windows (x64)** and **macOS (Apple Silicon `arm64`)**.

---

## What's New in v1.11.8

- **Native Nightscout Access Token Field:** Added a dedicated **Nightscout Access Token** input (`key-nightscout`) directly under **Settings → Connections & APIs → Live Tab Telemetry Keys / Passwords** right below Pi-hole.
- **Settings Save & Apply Persistence:** Wired `key-nightscout` hydration on Settings open and ensured clicking **Save & Apply** preserves and saves the Nightscout token alongside all other API keys.
- **Per-App Telemetry Integration:** Added **Nightscout** natively into the **Per-App Telemetry Metrics** tab bar next to Pi-hole for quick toggling of **Enable Badge**, **Trend Arrow**, **5-Min Delta**, **IOB**, and **COB**.

---
## What's New in v1.11.7

- **Nightscout API & Telemetry Settings UI:** Added a **Nightscout CGM API & Admin** card (readable token, live **Test** button, and **Nightscout Pro Admin** shortcut) and a **Nightscout CGM Telemetry & Alerts** card inside **Settings** with toggles for **Trend Arrow (`⇈ ↑ ↗ → ↘ ↓ ⇊`)**, **5-Min Delta**, **IOB**, and **COB**.
- **Custom Glucose Thresholds & Color-Coded Pill Zones:** Added customizable **Low**, **High**, and **Stale Reading (min)** alert thresholds with automatic green/amber/red pill styling on the Nightscout tab.
- **Dynamic Quick Actions Header Version:** Updated the Quick-Action Drawer title to pull the live app version from `getAppInfo()` instead of showing a static version number.

---
## What's New in v1.11.6

- **Enhanced Nightscout CGM Telemetry (`/pebble` + IOB/COB):** Upgraded the Nightscout poller to query `/pebble` (with `/api/v1/entries/sgv.json` fallback) for accurate 5-minute deltas alongside live `mg/dL`, trend arrows, and **IOB / COB** hover tooltips.
- **Nightscout Token UI & Pro Admin Shortcut:** Added a **Nightscout CGM** section to the Quick-Action Drawer (`Ctrl+Shift+Q` / `Cmd+Shift+Q`) to save your readable access token, force an immediate telemetry refresh, and jump back to `https://my.nightscoutpro.com/` in one click.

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
