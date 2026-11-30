# Mace Command (v1.11.2)
A cross-platform Electron desktop management hub and live telemetry dashboard for self-hosted homelabs - built for **Windows (x64)** and **macOS (Apple Silicon `arm64`)**.

---

## What's New in v1.11.2

- **Direct `tryUnlock()` Modal Z-Order Fix:** Updated `tryUnlock()` in `src\shell.html` to check `anyOverlayOpen()` and the Quick-Action Drawer before calling `setModalOpen(false)`, preventing the active `WebContentsView` tab from covering an open automatic update dialog upon unlock.
- **Verified Release Notes Preservation:** Packages the full `v1.11.2`, `v1.11.1`, and `v1.11.0` changelogs cleanly into both Windows `.exe` and macOS `.dmg` builds.

---
## What's New in v1.11.1

- **Unlock Modal Z-Order Fix:** Added a `MutationObserver` modal guard in `src\shell.html` so unlocking Mace Command no longer brings the active `WebContentsView` tab in front of an open automatic update dialog or other modal.
- **Release Notes Preservation:** Fixed `Update-ReadmeVersion` in `publish.ps1` to preserve hand-written `What's New` blocks for the target version and fetch remote Git tags before falling back to `git log`.

---
## What's New in v1.11.0

- **Quick-Action Drawer (`Ctrl+Shift+Q` / `Cmd+Shift+Q`):** Added a slide-out Quick-Action Drawer with one-click SABnzbd pause/resume and speed-limit presets (`Unlimited`, `50%`, `25%`, `10%`), Split-View controls, active tab auto-refresh/mute toggles, and custom local webhook triggers.
- **Split-View Pane Swap & Ratio Presets:** Added `swap-split-panes` and persisted `set-split-ratio` (`35/65`, `50/50`, `65/35`) IPC handlers for faster side-by-side `WebContentsView` layouts.
- **Passphrase-Encrypted Config + Vault Sync Bundles:** Added AES-256-GCM (`scrypt`) export and import of full app configuration and saved credential vault entries into a single `.macebundle.json` file for Windows ↔ macOS syncing.
- **Live Service Downtime & Recovery Alerts:** Added background online/offline transition monitoring that fires bottom-right in-app toasts and desktop notifications whenever a configured service drops offline or recovers.
- **Per-Service Auto-Refresh & Release Pipeline Order Fix:** Added live per-tab auto-refresh intervals (`Off`, `30s`, `60s`, `5m`) and updated `publish.ps1` to commit and push `README.md` before publishing so macOS `.dmg` builds always package the current version's release notes.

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
