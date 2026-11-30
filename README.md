# Mace Command (v1.10.26)
A cross-platform Electron desktop management hub and live telemetry dashboard for self-hosted homelabs - built for **Windows (x64)** and **macOS (Apple Silicon `arm64`)**.

---

## What's New in v1.10.26

- **Automated Commit-Driven Release Notes:** Updated `publish.ps1` (`Update-ReadmeVersion` and `Get-ReleaseDetailBullets`) to generate versioned release notes automatically from recent commits, keep the 3 most recent `What's New` sections above `Key Features`, and collapse duplicate `---` dividers.
- **Toast & Notification Reliability + Release Workflow Docs:** Paired `sendDesktopNotification` in `src\main.js` with in-app bottom-right toasts (`bottom: 16px; right: 16px;`), documented first-install macOS Gatekeeper steps (`xattr -cr`), and added the `.\publish.ps1` workflow to `README.md`.

---

## What's New in v1.10.25

- **Bottom-Right In-App Toasts & Desktop Notifications:** Anchored the in-app `.toast` element to the bottom-right corner (`bottom: 16px; right: 16px;`) and updated `sendDesktopNotification` in `src\main.js` to dispatch an in-app `'toast'` event alongside OS notifications so alerts stay visible even when Windows suppresses or queues desktop banners.
- **3-Release Changelog Cap & Release Command Docs:** Updated `Update-ReadmeVersion` in `publish.ps1` to retain only the 3 most recent `What's New` release sections, collapsed duplicate `---` dividers, and documented the `.\publish.ps1` release workflow in `README.md`.

---
## What's New in v1.10.24

- **Startup & Modal Stability Fixes:** Removed the orphaned `cleanupLegacyProgramFilesInstall()` call from `src\main.js` and added null-checks and `try/catch` guards around `closeReadmeModal()` and `syncActiveState()` in `src\shell.html` to prevent startup and modal dismissal errors.
- **macOS Gatekeeper & Quarantine Handling:** Configured `launchMacDmgSelfUpdater` in `src\main.js` to clear `com.apple.quarantine` attributes via `xattr -cr` on `/Applications/Mace Command.app` and added first-install Gatekeeper instructions to `README.md`.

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
