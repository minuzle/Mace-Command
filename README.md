# Mace Command

Native Windows desktop dashboard built with Electron for managing UniFi Network, UniFi Protect, unRAID, and Docker web UIs in a single window.

## Current Version: v1.8.5

### What's New in v1.8.5
* **v1.8.5 Release & BOM-Safe Publishing:** Bumped release to v1.8.5 with BOM-free UTF-8 file handling in publish.ps1 so electron-builder reads package.json cleanly before publishing to GitHub Releases.
* **Periodic Background Update Checks:** Automatically checks for updates on launch and every 2 hours while running, downloading the installer, verifying its SHA-256 hash, launching the setup wizard, and quitting the old instance cleanly when enabled.
* **One-Script Version Bump, Build, Release & Git Push (publish.ps1):** Prompts for or suggests the next patch version, updates package.json, runs npm.cmd run publish-release, and commits/pushes changes to origin main on minuzle/Mace-Command.
* **GitHub Release Auto-Publish (scripts/post-build.js):** Generates dist/latest.json with SHA-256 checksums and GitHub Release asset URLs (Mace.Command.Setup.X.Y.Z.exe) and publishes releases via GitHub CLI (gh).

### Core Features
* **Tabbed Homelab & Console View:** Switch quickly between UniFi Network, UniFi Protect, unRAID (MediaSRV), Plex, Sonarr, Radarr, SABnzbd, Seerr, Tautulli, Pi-hole, and custom tabs (Ctrl + 1-9 or Ctrl + Tab).
* **Command Palette (Ctrl + K):** Search and jump between tabs, actions, settings, and release notes from anywhere in the app.
* **Live Status Dots, Latency & Telemetry Badges:** Optional status/latency probes and live badges for SABnzbd (including pause/resume), Tautulli streams, Sonarr/Radarr queues, Seerr requests, Pi-hole block percentage, and active clients.
* **Theme Presets, Custom Colors, Per-Tab CSS & Profiles:** Choose from 25 dark and light color themes or customize hex values, attach per-tab custom CSS and auto-reload intervals, and save or switch workspace profiles.
* **Pop-Out Protect PiP, Theater Mode (Ctrl + T) & System Tray:** Dock an always-on-top Protect window, hide chrome in Theater Mode, summon/hide with Ctrl + Alt + M, and keep running in the system tray.

### Building & Publishing Releases
Run publish.ps1 from the project root to bump package.json, build the NSIS installer, generate dist/latest.json, upload assets to GitHub Releases (minuzle/Mace-Command), and push to main:

.\publish.ps1

You can also run npm.cmd run publish-release directly after updating version in package.json and README.md.

### Previous Highlights (v1.0.0 - v1.8.4)
* **Periodic Background Update Checks & GitHub Release Workflow (v1.8.4):** Added 2-hour background update checks, automatic download/install flow, and publish.ps1 automation.
* **GitHub Release Auto-Publish & Update Verification (v1.8.3):** Added automated latest.json generation, SHA-256 verification, and release publishing.
* **Tautulli Telemetry Pill Theme Styling (v1.8.2):** Wired active-stream telemetry pills to adapt with active theme and badge styling.
* **First-Install Setup Wizard & Dynamic Telemetry Contrast:** Added first-run setup guidance and theme-adaptive badge contrast across dark and light palettes.