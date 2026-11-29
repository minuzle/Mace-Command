# Mace Command

Native Windows desktop dashboard built with Electron for managing UniFi Network, UniFi Protect, unRAID, and Docker web UIs in a single window.

## Current Version: v1.8.12

### What's New in v1.8.12
* **Release v1.8.12:** Automated installer cleanup in dist via publish.ps1, BOM-safe UTF-8 file handling, and update prompt/progress improvements.

### What's New in v1.8.11
* **Release v1.8.11:** Automated installer cleanup in dist via publish.ps1, BOM-safe UTF-8 file handling, and update prompt/progress improvements.

### What's New in v1.8.10
* **Release v1.8.10:** Automated installer cleanup in dist via publish.ps1, BOM-safe UTF-8 file handling, and update prompt/progress improvements.

### What's New in v1.8.6
* **20 Additional Color Themes (45 Total):** Expanded the preset theme library with 15 new dark themes (Dracula Night, Tokyo Cyber, Synthwave Sunset, Carbon Cobalt, Espresso Roast, Deep Sapphire, Jade Lantern, Magenta Pulse, Tangerine Breeze, Arctic Steel, Ultraviolet Core, Moss Olive, Ruby Shadow, Slate Ice, Velvet Wine) and 5 new light themes (Peach Blossom, Sky Cloud, Rose Quartz, Sage Meadow, Lemon Studio).
* **Multi-Size Windows Icon Support:** Added multi-resolution icon generation for clean Start menu, taskbar, and installer branding.

### Previous Highlights (v1.0.0 - v1.8.5)
* **v1.8.5 Release & BOM-Safe Publishing:** Added BOM-free UTF-8 file handling in publish.ps1 so electron-builder reads package.json cleanly before publishing to GitHub Releases.
* **Periodic Background Update Checks (v1.8.4):** Automatically checks for updates on launch and every 2 hours while running, downloading the installer, verifying its SHA-256 hash, launching the setup wizard, and quitting the old instance cleanly when enabled.
* **GitHub Release Auto-Publish & Update Verification (v1.8.3):** Added automated latest.json generation, SHA-256 verification, and release publishing.
* **Tautulli Telemetry Pill Theme Styling (v1.8.2):** Wired active-stream telemetry pills to adapt with active theme and badge styling.

### Core Features
* **Tabbed Homelab & Console View:** Switch quickly between UniFi Network, UniFi Protect, unRAID (MediaSRV), Plex, Sonarr, Radarr, SABnzbd, Seerr, Tautulli, Pi-hole, and custom tabs (Ctrl + 1-9 or Ctrl + Tab).
* **Command Palette (Ctrl + K):** Search and jump between tabs, actions, settings, and release notes from anywhere in the app.
* **Live Status Dots, Latency & Telemetry Badges:** Optional status/latency probes and live badges for SABnzbd (including pause/resume), Tautulli streams, Sonarr/Radarr queues, Seerr requests, Pi-hole block percentage, and active clients.
* **Theme Presets, Custom Colors, Per-Tab CSS & Profiles:** Choose from 45 dark and light color themes or customize hex values, attach per-tab custom CSS and auto-reload intervals, and save or switch workspace profiles.
* **Pop-Out Protect PiP, Theater Mode (Ctrl + T) & System Tray:** Dock an always-on-top Protect window, hide chrome in Theater Mode, summon/hide with Ctrl + Alt + M, and keep running in the system tray.

### Building & Publishing Releases
Run publish.ps1 from the project root to bump package.json, build the NSIS installer, generate dist/latest.json, upload assets to GitHub Releases (minuzle/Mace-Command), and push to main:

.\publish.ps1
