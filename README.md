## Current Version: v1.10.2

### What's New in v1.10.2
* **Release v1.10.2:** Automated installer cleanup in dist via publish.ps1, BOM-safe UTF-8 file handling, and update prompt/progress improvements.

### What's New in v1.10.1
* **Release v1.10.1:** Automated installer cleanup in dist via publish.ps1, BOM-safe UTF-8 file handling, and update prompt/progress improvements.

# Mace Command (`v1.10.1`)

A cross-platform Electron desktop management hub and live telemetry dashboard for self-hosted homelabsâ€”built for **Windows (x64)** and **macOS (Apple Silicon `arm64`)**.

---

## Key Features

- **Isolated Service Sessions (`WebContentsView`):** Runs each web service in its own isolated `persist:<id>` Electron session partition so logins, cookies, and local storage never collide.
- **Encrypted Credential Vault & 1-Click Auto-Fill:**
  - Stores credentials locally using native OS encryption (**Windows DPAPI** / **macOS Keychain**).
  - Supports standard username + password logins as well as password-only portals (such as Pi-hole v6).
  - Trigger autofill from the toolbar key icon or via global shortcut (**`Ctrl + Shift + L`** on Windows / **`Cmd + Shift + L`** on macOS).
- **Optional App Lock Screen:** Protects local access with a SHA-256 hashed PIN or password and custom lock-screen branding.
- **Live Telemetry & Polling:** Real-time SABnzbd queue polling (1-second interval) alongside UniFi, unRAID, and Docker stack views.
- **Cross-Platform Auto-Updates:**
  - Background update checks every 5 minutes with native toast notifications and manual "Up to Date" confirmation dialogs.
  - **Windows:** Seamless in-place NSIS installer updates via `electron-updater`.
  - **macOS (`arm64`):** Downloads the latest `.dmg` release directly from GitHub Releases into `~/Downloads` (bypassing Squirrel signature errors on unsigned `.dmg` builds).
- **Automated Release Pipeline:**
  - `publish.ps1` builds and publishes Windows releases and prunes GitHub Releases to retain the latest 5 builds.
  - GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches `Mace.Command-<version>-arm64.dmg` on every published release.

---

## Installation

### Windows (x64)
1. Download `Mace Command Setup 1.10.1.exe` from the [GitHub Releases](https://github.com/minuzle/Mace-Command/releases) page.
2. Run the one-click installer; future updates download and install automatically inside the app.

### macOS (Apple Silicon `arm64`)
1. Download `Mace.Command-1.10.1-arm64.dmg` from [GitHub Releases](https://github.com/minuzle/Mace-Command/releases).
2. Mount the `.dmg`, drag **Mace Command.app** into `/Applications`, and clear Gatekeeper quarantine on first install:
   ```zsh
   xattr -cr "/Applications/Mace Command.app"
   ```
   *(Or install/upgrade in one step from Terminal:)*
   ```zsh
   DMG_URL="[https://github.com/minuzle/Mace-Command/releases/download/v1.10.1/Mace.Command-1.10.1-arm64.dmg](https://github.com/minuzle/Mace-Command/releases/download/v1.10.1/Mace.Command-1.10.1-arm64.dmg)"
   DMG_PATH="$HOME/Downloads/Mace.Command-1.10.1-arm64.dmg"
   curl -fL "$DMG_URL" -o "$DMG_PATH"
   diskutil image attach --mountOptions nobrowse "$DMG_PATH"
   osascript -e 'quit app "Mace Command"' 2>/dev/null || true
   rm -rf "/Applications/Mace Command.app"
   VOL_DIR=$(ls -d /Volumes/*Mace* 2>/dev/null | head -n 1)
   ditto "$VOL_DIR/Mace Command.app" "/Applications/Mace Command.app"
   diskutil eject "$VOL_DIR"
   xattr -cr "/Applications/Mace Command.app"
   open -a "Mace Command"
   ```

---

## Keyboard Shortcuts

| Action | Windows | macOS |
| :--- | :--- | :--- |
| Auto-Fill Credentials | `Ctrl + Shift + L` | `Cmd + Shift + L` |
| Quit Mace Command | `Ctrl + Q` | `Cmd + Q` |

---

## Building & Publishing

1. **Sync `package-lock.json` and install dependencies:**
   ```powershell
   npm install
   ```
2. **Publish a new release from Windows:**
   Close Mace Command (`Ctrl + Q`), commit your changes, and run:
   ```powershell
   .\publish.ps1
   ```
   Publishing the release automatically triggers the GitHub Actions macOS workflow to build and attach `Mace.Command-<version>-arm64.dmg` using `assets/icon.icns`.

## Changelog

### v1.10.1
- Fixed oversized macOS menu bar tray icon by scaling the tray image to 18x18 on macOS.
- Wired the **Import JSON** button in Settings to Electron's native file picker dialog so you can select .json config files directly.
- Fixed the App Lock Screen padlock button and startup lock initialization by deferring DOM bindings until DOMContentLoaded.
