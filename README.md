# Mace Command (v1.16.0)

---

## What's New in v1.16.0

#### Self-Hosted Unraid Docker Server & Mobile PWA
- **Companion Docker Container (`Dockerfile`, `docker/server.js`, `docker-compose.yml`, `unraid/mace-command.xml`):** Added a lightweight Node 26 Alpine server with `ffmpeg` preinstalled and multi-arch GitHub Container Registry builds (`ghcr.io/minuzle/mace-command:latest` for `linux/amd64` and `linux/arm64`) via `.github/workflows/build-docker.yml`.
- **Mobile-First iOS & Android PWA (`docker/public/`):** Added an installable dark-mode Progressive Web App with quick-launch console pills, live Tautulli stream tracking, Seerr inline search with 1-click HD/4K requests and Pending Approve/Deny triage, SABnzbd queue status with Pause/Resume, Pi-hole v6/v5, UniFi Network, Sonarr/Radarr, optional PIN lock (`MACE_PIN`), and AES-256-GCM at-rest secret encryption in `/data/config.json`.
- **Bambu Lab MQTT & Live Video in Docker:** Streams real-time printer progress, nozzle/bed/chamber temps, AMS/AMS HT swatches, and shared MJPEG live camera feeds over RTSPS port `322` (with LAN TLS port `6000` fallback and automatic `ffmpeg-static` fallback for local Windows testing).
- **1-Click Desktop "Sync to Docker" (`src\main.js`, `src\preload.js`, `src\shell.html`):** Added a **Sync to Docker** modal in Desktop Settings that decrypts service URLs, API keys, and Bambu printer access codes in memory and pushes them directly to your Unraid container (plus a **Copy Decrypted JSON** option), avoiding manual re-entry.

---
## What's New in v1.15.7

#### Stale Sidebar Telemetry Pill Fixes
- **Zero-Count Telemetry Clearing (`src\main.js`):** Fixed a `lastTelemetry` caching bug where sidebar pills stayed frozen on the last active value after playback or queues dropped to zero. Updated the **Tautulli** poller to ignore `stopped` sessions and explicitly emit an empty payload when idle, and applied the same zero-count clearing logic to **Plex**, **SABnzbd**, **Sonarr**, **Radarr**, and **Seerr** (clearing only on valid API responses so transient timeouts do not wipe active badges).
- **Badge Visibility Reset (`src\shell.html`):** Updated `applyTelemetryBadges()` to clear text and reset `pill.style.display = 'none'` whenever a service badge is cleared.

#### Automatic Legacy Windows Install & Registry Cleanup
- **Pre-Install NSIS Cleanup Hook (`src\cleanup-legacy-installs.ps1`, `build\installer.nsh`, `package.json`):** Added a `customInit` pre-install hook that runs before installing updates to remove orphaned side-by-side installs and duplicate **Installed Apps** entries from older `appId` or per-machine builds. Silently cleans stale `HKCU` Uninstall keys, legacy `HKCU\...\Run` startup entries, and old shortcuts (repointing pinned taskbar icons to the active executable) with zero UAC prompts.
- **Conditional Admin Prompt & Startup Safety Net (`src\main.js`):** Prompts for Windows Administrator approval **only** when legacy `HKLM` registry keys or `Program Files\Mace Command` directories are actually detected, paired with a packaged-only startup safety net in `src\main.js` that checks read-only and offers a one-time cleanup dialog if an old per-machine install remains.

---
## What's New in v1.15.6

#### Seerr Mission Control Card Upgrades
- **Persistent Inline Quick-Search Bar (`src\shell.html`, `src\main.js`, `src\preload.js`):** Added a debounced quick-search input with a clear button pinned above `#mc-seerr-body` so 30-second background refreshes never interrupt typing or clicks. Queries `/api/v1/search` via the new `seerr-search` IPC handler and renders poster thumbnails, release years, media type, and current library status (`Available`, `Partial`, `Processing`, `Pending`).
- **1-Click HD & 4K Request Submission (`seerr-create-request`):** Added inline **Request** (HD) and **4K** buttons on search results that automatically resolve your configured Radarr/Sonarr `serverId`, quality `profileId`, and `rootFolder` (falling back to a matching 4K quality profile on single-server setups). Filters out already-available or already-requested TV seasons prior to submission, surfaces Seerr HTTP `202`/rejection messages in toasts, and replaces row buttons with a **Requested (HD/4K) ✓** badge to prevent duplicate requests.
- **Recently Available Poster Strip:** Fetches the 6 most recently added available movies and shows (`/api/v1/media?filter=available&sort=mediaAdded`) and displays a 6-column poster strip at the bottom of the card with hover tooltips for title, year, media type, and 4K status.
- **Inline Pending Triage Retained:** Preserves 1-click Approve/Deny actions and quality profile selectors alongside the **Last 5 Approved** list.

#### Mission Control & Windows Startup Fixes
- **Alexa Header Dock Fix (`dockIntoHeader`):** Fixed a recurring `NotFoundError` during `insertBefore` by anchoring `#v1152-mc-alexa-dock` directly to `rightGroup.parentElement`.
- **Bambu Lab RTSPS Camera Stream Fix (`src\main.js`):** Probes port `322` first for H2C/X1C printers before falling back to LAN TLS `6000`, adds `-vf format=yuvj420p -strict -1 -an` for reliable FFmpeg MJPEG framing, and reuses active camera streams so mini-previews and the **Live Video** modal don't tear each other down.
- **Packaged-Only Windows Startup Guard (`applyLoginItemSetting`):** Added an `app.isPackaged` check in `src\main.js` so running `npm start` in development never registers `node_modules\electron\dist\electron.exe` in Windows Startup.

---
## Self-Hosted Unraid Docker Setup

Run Mace Command 24/7 on Unraid for mobile access from iPhone, Android, and desktop browsers.

### 1. Install the Container on Unraid
1. Open the Unraid WebGUI and go to the **Docker** tab.
2. Click **Add Container** and configure the following fields:
   - **Name:** `Mace-Command`
   - **Repository:** `ghcr.io/minuzle/mace-command:latest`
   - **Network Type:** `bridge`
   - **WebUI:** `http://[IP]:[PORT:3740]`
   - **Port Mapping:** Container Port `3740` -> Host Port `3740` (`TCP`)
   - **Path Mapping:** Container Path `/data` -> Host Path `/mnt/user/appdata/mace-command` (`Read/Write`)
   - *(Optional)* **Variable:** `MACE_PIN` = your desired dashboard lock PIN
3. Click **Apply** and wait for the image to pull and start.
4. Open `http://<unraid-ip>:3740` to verify the web dashboard loads.

### 2. Sync Your Existing Desktop Config (1-Click)
Instead of re-typing URLs, API keys, and Bambu printer access codes:
1. Open **Mace Command Desktop** -> **Settings**.
2. Click **Sync to Docker** in the bottom footer.
3. Enter your container URL (e.g., `http://<unraid-ip>:3740`) and your Docker PIN (if set), then click **Push to Docker**.
4. Refresh the Docker WebUI—all services, API keys, and Bambu printers are immediately re-encrypted with AES-256-GCM in `/mnt/user/appdata/mace-command/config.json`.

*(Prefer Docker Compose? Run `docker compose up -d` using the included `docker-compose.yml`.)*

---
## Remote Mobile Access via Tailscale (Unraid 7+ Recommended)

Pairing the Mace Command Unraid container with **Tailscale Serve** gives you a private `https://` address for iPhone and Android with **zero open router ports**, enabling full-screen PWA installation.

### 1. Create a Tailscale Account & Enable HTTPS
1. Sign up for a free personal account at [tailscale.com](https://tailscale.com) (free tier supports up to 3 users and 100 devices).
2. In the [Tailscale Admin Console](https://login.tailscale.com/admin/dns), open the **DNS** tab:
   - *(Optional)* Click **Rename tailnet** for a cleaner `.ts.net` domain.
   - Confirm **MagicDNS** is enabled.
   - Scroll to the bottom and click **Enable HTTPS**.

### 2. Install Tailscale on Unraid
1. In the Unraid WebGUI, open the **Apps** tab (Community Applications) and search for **Tailscale**.
2. Install the official **Tailscale (Plugin)** *(do not use legacy Tailscale Docker containers)*.
3. Go to **Settings -> Tailscale** (enable **Advanced View** if needed), click **Reauthenticate**, sign in, and click **Connect**.
4. In the Tailscale Admin Console **Machines** page, click the `...` menu next to your Unraid server and choose **Disable key expiry** so your server stays connected past 180 days.

### 3. Enable Tailscale Serve on the Mace Command Container
1. In Unraid's **Docker** tab, click **Mace-Command -> Edit**.
2. Toggle **Use Tailscale** to **ON**.
3. Set **Tailscale Hostname** to `mace-command` (must be unique on your Tailnet).
4. Enable **Serve** to generate a private HTTPS certificate for your Tailnet.
   > **Security Note:** Leave **Funnel** **OFF**. **Serve** limits access strictly to devices signed into your Tailnet; **Funnel** exposes the dashboard to the public internet.
5. Expand **Tailscale Show advanced settings**:
   - Set **Tailscale State directory** to `/data/.tailscale_state` so your Tailscale login survives container updates.
   - Set **Tailscale Userspace Networking** to **Enabled** so the container remains reachable on both its Tailscale HTTPS URL and your original LAN URL (`http://<unraid-ip>:3740`).
6. Click **Apply**. On first startup, open the container log if prompted and visit the Tailscale login link to authorize the container, then **Disable key expiry** on the `mace-command` node in the Tailscale Admin Console.

### 4. Add Mace Command to Your Phone (iOS & Android)
1. Install the **Tailscale** app from the App Store (iOS) or Google Play (Android), sign in, and turn Tailscale **ON**.
2. Open `https://mace-command.<your-tailnet>.ts.net` in **Safari** (iPhone) or **Chrome** (Android).
3. Install it as a standalone app:
   - **iPhone (Safari):** Tap **Share -> Add to Home Screen**.
   - **Android (Chrome):** Tap the `⋮` menu -> **Install app** (or **Add to Home screen**).

> **Using UniFi Teleport or another VPN instead?** Skip Tailscale and open `http://<unraid-ip>:3740` over your VPN. Inline dashboard controls and live Bambu cameras work over HTTP; HTTPS (via Tailscale Serve or a reverse proxy) is only required for full PWA Service Worker and Web Push features.

---
## Key Features

* **Self-Hosted Unraid Docker & Mobile PWA:** Standalone `ghcr.io/minuzle/mace-command:latest` container and touch-friendly iOS/Android PWA with 1-click desktop config syncing, AES-256-GCM secret storage, Seerr search/requests, Tautulli streams, SABnzbd controls, and live Bambu camera streaming.

* **Seerr Mission Control Hub:** Persistent inline quick-search across movies and TV shows, 1-click HD and 4K request submission with automatic Radarr/Sonarr server, profile, root folder, and season resolution, inline Pending Approve/Deny triage with quality profile selectors, and a 6-poster Recently Available strip.

* **Bambu Lab Fleet & AMS Mission Control:** Real-time local MQTT telemetry for multiple Bambu Lab printers with progress bars, layer counters, ETA, nozzle/bed/chamber temperatures, visual AMS & AMS HT filament swatches with `%` RH humidity, auto-streaming mini live previews, and instant 16:9 pop-out camera modals.

* **Mace's House O' Deals:** Native multi-feed RSS deal aggregator with rolling 50 caching, expired deal pruning, Grid/List/Simple views, global and per-site store filters, Quick View popovers, keyword alert pills in the Top Bar, and desktop/in-app notifications.

* **Bottom-Right In-App Toasts & Desktop Notifications:** Anchors the in-app toast badge to the bottom-right corner (`bottom: 16px; right: 16px;`) and dispatches an in-app toast alongside desktop notifications from `sendDesktopNotification` so updates stay visible even when Windows suppresses or queues OS banners.

* **macOS First-Install Gatekeeper Note:** When manually mounting or copying an unsigned `.dmg` on macOS, click **Done** if macOS blocks `"Mace Command.app"`, then run `xattr -cr "/Applications/Mace Command.app"` in Terminal (or click **Open Anyway** under **System Settings -> Privacy & Security**).

* **Isolated Service Sessions (`WebContentsView`):** Runs each web service in its own isolated `persist:<id>` Electron session partition so logins, cookies, and local storage never collide.

* **Encrypted Credential Vault & 1-Click Auto-Fill:**

  * Stores credentials locally using native OS encryption (**Windows DPAPI** / **macOS Keychain**).

  * Supports standard username + password logins as well as password-only portals (such as Pi-hole v6).

  * Trigger autofill from the toolbar key icon or via global shortcut (`Ctrl + Shift + L` on Windows / `Cmd + Shift + L` on macOS).

* **App Lock Screen & Inactivity Auto-Lock:** Protects local access with a SHA-256 hashed PIN or password, custom lock-screen branding, quick idle timeout presets (`Off` / `5m` / `15m` / `30m` / `60m` or custom minutes), immediate setting persistence, and background idle polling against `getSystemIdleTime()`.

* **Live Telemetry & Background Polling:** Streams real-time Nightscout Pro, SABnzbd, UniFi, unRAID, Govee, and Docker stack telemetry, with 15-second startup and 5-minute background update checks and `update-check.log` diagnostics.

* **Cross-Platform Auto-Updates:**

  * **Windows:** Seamless in-place NSIS installer updates via `electron-updater`, with automatic pre-install cleanup of stale per-user/per-machine legacy installs, shortcuts, and registry entries (prompting for Administrator rights only when legacy `HKLM` / `Program Files` leftovers are detected).

  * **macOS (`arm64`):** Downloads `.dmg` releases into `~/Downloads` with live byte-level progress, hands off to a detached updater script that mounts the `.dmg`, replaces `/Applications/Mace Command.app`, clears quarantine attributes (`xattr -cr`), and relaunches automatically.

* **Automated Release Pipeline:**

  * `publish.ps1` runs pre-flight checks, updates `README.md` (retaining the 3 latest release blocks), builds and publishes Windows releases, and prunes GitHub Releases to keep the latest 5 builds.

  * GitHub Actions builds and attaches `Mace.Command-<version>-arm64.dmg` (`.github/workflows/build-mac.yml`) and publishes multi-arch Unraid Docker images to GHCR (`.github/workflows/build-docker.yml`).

Copyright (c) 2026 Justin Mace / Mace Audio. All rights reserved.
