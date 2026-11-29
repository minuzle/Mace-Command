# Mace Command

Native Windows desktop control center built with Electron for managing UniFi Network, UniFi Protect, unRAID, and local Docker web UIs in a single unified window.

## Current Version: v1.9.5

### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.3

- **1-Second Real-Time SABnzbd Telemetry**: Automatically switches SABnzbd to a 1-second live polling loop while downloads are active so speed and remaining size update in real time, then backs off when idle.
- **Toolbar Auto-Fill Prompt**: Moved the **"Auto-fill credentials?"** prompt directly into the top toolbar (above the web view) and added tab-switch login detection so it always appears visibly when landing on unRAID, Pi-hole, or other login pages.
- **5-Minute Auto-Update Check**: Increased background GitHub release polling to every 5 minutes (12 requests/hour, safely within GitHub's 60 req/hr unauthenticated limit).
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.2

- **Password-Only Vault Support**: Credential Vault now allows saving password-only logins (such as Pi-hole) without requiring a username.
- **1-Click Toolbar Auto-Fill (`🔑`)**: Added a dedicated key button to the top toolbar to fill saved vault credentials with a single click.
- **Automatic Login-Page Prompt**: Automatically detects password fields on loaded tabs and displays a non-intrusive **"Auto-fill credentials?"** prompt banner whenever a saved login exists for that service.
- **Improved unRAID Auto-Fill Compatibility**: Allows `*.myunraid.net` SSL redirects and shows clear toast feedback on auto-fill success or errors.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.3

- **1-Second Real-Time SABnzbd Telemetry**: Automatically switches SABnzbd to a 1-second live polling loop while downloads are active so speed and remaining size update in real time, then backs off when idle.
- **Toolbar Auto-Fill Prompt**: Moved the **"Auto-fill credentials?"** prompt directly into the top toolbar (above the web view) and added tab-switch login detection so it always appears visibly when landing on unRAID, Pi-hole, or other login pages.
- **5-Minute Auto-Update Check**: Increased background GitHub release polling to every 5 minutes (12 requests/hour, safely within GitHub's 60 req/hr unauthenticated limit).
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.1

* **One-Click Windows Installer for Taskbar Pin Retention:** Switched the NSIS installer configuration in `package.json` to `oneClick: true` so updates install in-place without triggering the legacy uninstaller unpin routine, keeping your pinned Windows taskbar icon intact across future upgrades.

### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.3

- **1-Second Real-Time SABnzbd Telemetry**: Automatically switches SABnzbd to a 1-second live polling loop while downloads are active so speed and remaining size update in real time, then backs off when idle.
- **Toolbar Auto-Fill Prompt**: Moved the **"Auto-fill credentials?"** prompt directly into the top toolbar (above the web view) and added tab-switch login detection so it always appears visibly when landing on unRAID, Pi-hole, or other login pages.
- **5-Minute Auto-Update Check**: Increased background GitHub release polling to every 5 minutes (12 requests/hour, safely within GitHub's 60 req/hr unauthenticated limit).
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.2

- **Password-Only Vault Support**: Credential Vault now allows saving password-only logins (such as Pi-hole) without requiring a username.
- **1-Click Toolbar Auto-Fill (`🔑`)**: Added a dedicated key button to the top toolbar to fill saved vault credentials with a single click.
- **Automatic Login-Page Prompt**: Automatically detects password fields on loaded tabs and displays a non-intrusive **"Auto-fill credentials?"** prompt banner whenever a saved login exists for that service.
- **Improved unRAID Auto-Fill Compatibility**: Allows `*.myunraid.net` SSL redirects and shows clear toast feedback on auto-fill success or errors.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.3

- **1-Second Real-Time SABnzbd Telemetry**: Automatically switches SABnzbd to a 1-second live polling loop while downloads are active so speed and remaining size update in real time, then backs off when idle.
- **Toolbar Auto-Fill Prompt**: Moved the **"Auto-fill credentials?"** prompt directly into the top toolbar (above the web view) and added tab-switch login detection so it always appears visibly when landing on unRAID, Pi-hole, or other login pages.
- **5-Minute Auto-Update Check**: Increased background GitHub release polling to every 5 minutes (12 requests/hour, safely within GitHub's 60 req/hr unauthenticated limit).
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.0

* **4-Tab Settings Modal:** Reorganized Settings into **Connections & APIs**, **Telemetry & Alerts**, **Appearance & Profiles**, and **General & Updates** for fast navigation.

* **Per-Service Test Connection:** Added one-click **Test** buttons next to each API key in Settings to immediately verify reachability and API authentication.

* **DPAPI-Encrypted Credential Vault (`Ctrl + Shift + L`):** Save randomized per-tab usernames and passwords encrypted with Windows DPAPI (`safeStorage`) and auto-fill them directly into the active tab.

* **Command Palette (`Ctrl + K`):** Spotlight-style launcher to jump to any tab, trigger Split View, run quick actions, or open Settings without touching the mouse.

* **Pi-hole & SABnzbd Right-Click Quick Actions:** Right-click the Pi-hole or SABnzbd top-bar tab to pause/resume ad-blocking (5m / 15m / Resume) or toggle the SABnzbd download queue.

* **unRAID Docker Quick Actions Drawer (`Ctrl + Shift + D`):** Slide-over container drawer showing live unRAID Docker status with one-click **Start**, **Stop**, and **Restart** controls.

### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.3

- **1-Second Real-Time SABnzbd Telemetry**: Automatically switches SABnzbd to a 1-second live polling loop while downloads are active so speed and remaining size update in real time, then backs off when idle.
- **Toolbar Auto-Fill Prompt**: Moved the **"Auto-fill credentials?"** prompt directly into the top toolbar (above the web view) and added tab-switch login detection so it always appears visibly when landing on unRAID, Pi-hole, or other login pages.
- **5-Minute Auto-Update Check**: Increased background GitHub release polling to every 5 minutes (12 requests/hour, safely within GitHub's 60 req/hr unauthenticated limit).
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.2

- **Password-Only Vault Support**: Credential Vault now allows saving password-only logins (such as Pi-hole) without requiring a username.
- **1-Click Toolbar Auto-Fill (`🔑`)**: Added a dedicated key button to the top toolbar to fill saved vault credentials with a single click.
- **Automatic Login-Page Prompt**: Automatically detects password fields on loaded tabs and displays a non-intrusive **"Auto-fill credentials?"** prompt banner whenever a saved login exists for that service.
- **Improved unRAID Auto-Fill Compatibility**: Allows `*.myunraid.net` SSL redirects and shows clear toast feedback on auto-fill success or errors.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.3

- **1-Second Real-Time SABnzbd Telemetry**: Automatically switches SABnzbd to a 1-second live polling loop while downloads are active so speed and remaining size update in real time, then backs off when idle.
- **Toolbar Auto-Fill Prompt**: Moved the **"Auto-fill credentials?"** prompt directly into the top toolbar (above the web view) and added tab-switch login detection so it always appears visibly when landing on unRAID, Pi-hole, or other login pages.
- **5-Minute Auto-Update Check**: Increased background GitHub release polling to every 5 minutes (12 requests/hour, safely within GitHub's 60 req/hr unauthenticated limit).
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.8.23

* **Windows AppUserModelID Alignment:** Synchronized `app.setAppUserModelId()` in `src/main.js` with `build.appId` (`com.mace.command`) in `package.json` and locked the NSIS `shortcutName` to `Mace Command`.

### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.3

- **1-Second Real-Time SABnzbd Telemetry**: Automatically switches SABnzbd to a 1-second live polling loop while downloads are active so speed and remaining size update in real time, then backs off when idle.
- **Toolbar Auto-Fill Prompt**: Moved the **"Auto-fill credentials?"** prompt directly into the top toolbar (above the web view) and added tab-switch login detection so it always appears visibly when landing on unRAID, Pi-hole, or other login pages.
- **5-Minute Auto-Update Check**: Increased background GitHub release polling to every 5 minutes (12 requests/hour, safely within GitHub's 60 req/hr unauthenticated limit).
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.2

- **Password-Only Vault Support**: Credential Vault now allows saving password-only logins (such as Pi-hole) without requiring a username.
- **1-Click Toolbar Auto-Fill (`🔑`)**: Added a dedicated key button to the top toolbar to fill saved vault credentials with a single click.
- **Automatic Login-Page Prompt**: Automatically detects password fields on loaded tabs and displays a non-intrusive **"Auto-fill credentials?"** prompt banner whenever a saved login exists for that service.
- **Improved unRAID Auto-Fill Compatibility**: Allows `*.myunraid.net` SSL redirects and shows clear toast feedback on auto-fill success or errors.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.3

- **1-Second Real-Time SABnzbd Telemetry**: Automatically switches SABnzbd to a 1-second live polling loop while downloads are active so speed and remaining size update in real time, then backs off when idle.
- **Toolbar Auto-Fill Prompt**: Moved the **"Auto-fill credentials?"** prompt directly into the top toolbar (above the web view) and added tab-switch login detection so it always appears visibly when landing on unRAID, Pi-hole, or other login pages.
- **5-Minute Auto-Update Check**: Increased background GitHub release polling to every 5 minutes (12 requests/hour, safely within GitHub's 60 req/hr unauthenticated limit).
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.8.22

* **Per-App Telemetry Persistence Fixed:** Aligned all Per-App Telemetry checkboxes with `DEFAULT_TELEMETRY_PREFS` and wired **Save & Apply** to save `telemetryPrefs` directly, ensuring toggled metrics (such as unRAID Array %, Sonarr/Radarr Missing counts, and SABnzbd Show When Idle) persist across restarts and update the top bar immediately.

* **Network Client Pill Label:** Updated the UniFi Network telemetry badge to include the `Clients` label (e.g., `80 Clients (66W/14L)`) for clearer context at a glance.

### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.3

- **1-Second Real-Time SABnzbd Telemetry**: Automatically switches SABnzbd to a 1-second live polling loop while downloads are active so speed and remaining size update in real time, then backs off when idle.
- **Toolbar Auto-Fill Prompt**: Moved the **"Auto-fill credentials?"** prompt directly into the top toolbar (above the web view) and added tab-switch login detection so it always appears visibly when landing on unRAID, Pi-hole, or other login pages.
- **5-Minute Auto-Update Check**: Increased background GitHub release polling to every 5 minutes (12 requests/hour, safely within GitHub's 60 req/hr unauthenticated limit).
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.2

- **Password-Only Vault Support**: Credential Vault now allows saving password-only logins (such as Pi-hole) without requiring a username.
- **1-Click Toolbar Auto-Fill (`🔑`)**: Added a dedicated key button to the top toolbar to fill saved vault credentials with a single click.
- **Automatic Login-Page Prompt**: Automatically detects password fields on loaded tabs and displays a non-intrusive **"Auto-fill credentials?"** prompt banner whenever a saved login exists for that service.
- **Improved unRAID Auto-Fill Compatibility**: Allows `*.myunraid.net` SSL redirects and shows clear toast feedback on auto-fill success or errors.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.3

- **1-Second Real-Time SABnzbd Telemetry**: Automatically switches SABnzbd to a 1-second live polling loop while downloads are active so speed and remaining size update in real time, then backs off when idle.
- **Toolbar Auto-Fill Prompt**: Moved the **"Auto-fill credentials?"** prompt directly into the top toolbar (above the web view) and added tab-switch login detection so it always appears visibly when landing on unRAID, Pi-hole, or other login pages.
- **5-Minute Auto-Update Check**: Increased background GitHub release polling to every 5 minutes (12 requests/hour, safely within GitHub's 60 req/hr unauthenticated limit).
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.8.21

* **Streamlined Telemetry Tabs:** Removed unused Plex telemetry polling and its Settings tab (Tautulli handles stream and bandwidth telemetry).

* **README Subheader Rendering:** Added `<h4>` support to the built-in release notes viewer so subheaders render cleanly without raw `#` characters.

### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.3

- **1-Second Real-Time SABnzbd Telemetry**: Automatically switches SABnzbd to a 1-second live polling loop while downloads are active so speed and remaining size update in real time, then backs off when idle.
- **Toolbar Auto-Fill Prompt**: Moved the **"Auto-fill credentials?"** prompt directly into the top toolbar (above the web view) and added tab-switch login detection so it always appears visibly when landing on unRAID, Pi-hole, or other login pages.
- **5-Minute Auto-Update Check**: Increased background GitHub release polling to every 5 minutes (12 requests/hour, safely within GitHub's 60 req/hr unauthenticated limit).
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.2

- **Password-Only Vault Support**: Credential Vault now allows saving password-only logins (such as Pi-hole) without requiring a username.
- **1-Click Toolbar Auto-Fill (`🔑`)**: Added a dedicated key button to the top toolbar to fill saved vault credentials with a single click.
- **Automatic Login-Page Prompt**: Automatically detects password fields on loaded tabs and displays a non-intrusive **"Auto-fill credentials?"** prompt banner whenever a saved login exists for that service.
- **Improved unRAID Auto-Fill Compatibility**: Allows `*.myunraid.net` SSL redirects and shows clear toast feedback on auto-fill success or errors.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.3

- **1-Second Real-Time SABnzbd Telemetry**: Automatically switches SABnzbd to a 1-second live polling loop while downloads are active so speed and remaining size update in real time, then backs off when idle.
- **Toolbar Auto-Fill Prompt**: Moved the **"Auto-fill credentials?"** prompt directly into the top toolbar (above the web view) and added tab-switch login detection so it always appears visibly when landing on unRAID, Pi-hole, or other login pages.
- **5-Minute Auto-Update Check**: Increased background GitHub release polling to every 5 minutes (12 requests/hour, safely within GitHub's 60 req/hr unauthenticated limit).
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.8.20

* **Download Title & Poster Artwork Toasts:** When a SABnzbd download completes, Mace Command fetches the finished item's title and file size from SABnzbd history, looks up matching poster artwork through Seerr, and displays both in the native Windows toast notification.

* **Readable SABnzbd Speed Units:** Formats SABnzbd's raw speed telemetry (such as `94.3 M`) cleanly as `94.3 MB/s` (and `KB/s` / `GB/s`).

* **Split View Tab Picker (`Ctrl + Shift + S`):** Activating Split View now opens a **Choose Tabs** modal so you can pick the exact **Left Pane** and **Right Pane** tabs you want side by side.

* **Fixed Individual Per-Tab Telemetry Toggles:** Removed the duplicate empty telemetry card in Settings and fixed tab hydration so services render as individual clickable tabs.

### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.3

- **1-Second Real-Time SABnzbd Telemetry**: Automatically switches SABnzbd to a 1-second live polling loop while downloads are active so speed and remaining size update in real time, then backs off when idle.
- **Toolbar Auto-Fill Prompt**: Moved the **"Auto-fill credentials?"** prompt directly into the top toolbar (above the web view) and added tab-switch login detection so it always appears visibly when landing on unRAID, Pi-hole, or other login pages.
- **5-Minute Auto-Update Check**: Increased background GitHub release polling to every 5 minutes (12 requests/hour, safely within GitHub's 60 req/hr unauthenticated limit).
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.2

- **Password-Only Vault Support**: Credential Vault now allows saving password-only logins (such as Pi-hole) without requiring a username.
- **1-Click Toolbar Auto-Fill (`🔑`)**: Added a dedicated key button to the top toolbar to fill saved vault credentials with a single click.
- **Automatic Login-Page Prompt**: Automatically detects password fields on loaded tabs and displays a non-intrusive **"Auto-fill credentials?"** prompt banner whenever a saved login exists for that service.
- **Improved unRAID Auto-Fill Compatibility**: Allows `*.myunraid.net` SSL redirects and shows clear toast feedback on auto-fill success or errors.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.3

- **1-Second Real-Time SABnzbd Telemetry**: Automatically switches SABnzbd to a 1-second live polling loop while downloads are active so speed and remaining size update in real time, then backs off when idle.
- **Toolbar Auto-Fill Prompt**: Moved the **"Auto-fill credentials?"** prompt directly into the top toolbar (above the web view) and added tab-switch login detection so it always appears visibly when landing on unRAID, Pi-hole, or other login pages.
- **5-Minute Auto-Update Check**: Increased background GitHub release polling to every 5 minutes (12 requests/hour, safely within GitHub's 60 req/hr unauthenticated limit).
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.9.4

- **Auto-Submit After Auto-Fill**: Credential Vault now automatically clicks the local Login / Sign In button (or submits the form) 120ms after filling credentials, while safely skipping SSO / Unraid.net buttons.
- **In-Page Shortcut Interception**: `Ctrl + Shift + L` (Auto-Fill), `Ctrl + K` (Command Palette), and `Ctrl + Shift + D` (unRAID Docker Drawer) now work reliably even when your cursor is focused inside a web page or login field.
- **Automatic GitHub Release Cleanup**: `publish.ps1` now automatically prunes older GitHub releases and tags after publishing, keeping the 5 most recent builds.
### What's New in v1.9.5

- **Optional Mace Command Login Screen**: Disabled by default for users who don't want it. When enabled in **Settings -> General & Updates**, shows the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar **Lock** button.
- **Manual "Already Up to Date" Dialog**: Clicking **Check for Updates** manually now shows a native confirmation window (`You are already on the most current version`) when no newer release is available, while 5-minute background checks (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) stay quiet.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) automatically builds and attaches the `.dmg` installer whenever a release is published.
  - **Browser download (replace `<VERSION>` with e.g. `1.9.5`):** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg`
  - **macOS `wget` command:** `wget -O ~/Downloads/Mace-Command.dmg "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-<VERSION>-arm64.dmg"`
### What's New in v1.8.19

* **Cached Pi-hole v6 `X-FTL-SID` Session Reuse:** Reuses authenticated Pi-hole v6 session tokens across poll cycles and only re-authenticates via `POST /api/auth` when missing or expired, preventing Pi-hole v6 session table exhaustion.

* **Automatic HTTP / HTTPS Origin Fallback:** Automatically probes both `http://` and `https://` on the Pi-hole host alongside logged-in tab session cookies and Pi-hole v5 (`admin/api.php`) fallback.

* **Per-App Telemetry Tabs & Custom Pill Styling:** Added tabbed telemetry controls per service, disabled Seerr's `processing` count by default, and added live pill styling controls (background, text, border, alert color, font size, and border radius).

### Key Features

* **Unified Homelab Tabs:** Persistent isolated sessions (`persist:<tab.id>`) for UniFi Network, UniFi Protect, unRAID, Plex, Sonarr, Radarr, SABnzbd, Seerr, Tautulli, and Pi-hole—with drag-to-reorder, custom tabs, per-tab auto-reload, and per-tab custom CSS injection.

* **Live Status & Configurable Telemetry:** Real-time online/offline status dots with latency tooltips plus customizable per-app telemetry badges.

* **Split View & Always-on-Top Protect PiP:** View any two services side-by-side inside Mace Command or pop out UniFi Protect into a floating always-on-top window.

* **Encrypted Credential Vault & Quick Actions:** DPAPI-encrypted per-tab logins (`Ctrl + Shift + L`), Command Palette (`Ctrl + K`), right-click Pi-hole/SABnzbd pause controls, and an unRAID Docker drawer (`Ctrl + Shift + D`).

* **45+ Color Themes & Workspace Profiles:** Switch between Dark and Light presets, customize any hex color live, and save/load named profiles.

* **Built-In GitHub Auto-Updater:** Checks GitHub Releases (`latest.json`), verifies SHA-256 checksums, displays live download progress, and supports Download Only or Download & Apply with one-click in-place upgrades.

### Keyboard Shortcuts

* `Ctrl + 1` – `Ctrl + 9` — Jump directly to tabs 1–9

* `Ctrl + Tab` / `Ctrl + Shift + Tab` — Cycle through enabled tabs

* `Ctrl + Shift + S` — Toggle Side-by-Side Split View (with tab picker)

* `Ctrl + Shift + L` — Auto-fill saved Credential Vault login on active tab

* `Ctrl + Shift + D` — Toggle unRAID Docker Quick Actions Drawer

* `Ctrl + K` — Open Command Palette

* `Ctrl + ,` — Open Tabs, Theme & Settings

* `Ctrl + T` — Toggle Theater Mode

* `Ctrl + R` — Reload active tab

* `Ctrl + +` / `Ctrl + -` / `Ctrl + 0` — Zoom in, zoom out, or reset zoom

* `Ctrl + Alt + M` — Global show/hide window hotkey

* `Ctrl + Q` — Exit Mace Command completely

### Development & Publishing

* **Run locally:** `npm start`

* **Build local NSIS installer:** `npm run dist`

* **Pre-flight check, version bump, build & publish to GitHub:** `.\publish.ps1`
