# Mace Command

Native Windows desktop dashboard built with Electron for managing UniFi Network, UniFi Protect, unRAID, and Docker web UIs in a single window.

## Current Version: v1.8.2

### What's New in v1.8.2
* **Tautulli Telemetry Pill Theme Styling:** Wired Tautulli active-stream badges to `tone-accent` so they respond directly to active theme and telemetry pill color changes.

### Previous Highlights (v1.0.0 – v1.8.1)
* **First-Install Setup Wizard:** Automatically opens the settings menu on first install so users can configure URLs, API keys, and enable or disable Docker tabs right away.
* **Non-Clashing Telemetry Pills & Custom Badge Color:** Styled tab telemetry badges cleanly with elevated surface tones and added a Telemetry Pill color control in the theme studio.
* **Per-Tab Custom CSS:** Inject custom CSS rules per tab to tailor layouts, dark surfaces, or sidebars.
* **Tab Auto-Reload Intervals:** Configure per-tab keep-alive / auto-reload timers (`Off`, `5m`, `15m`, `30m`, `60m`).
* **Saved Workspaces / Profiles:** Save and switch named tab/theme profiles (such as full homelab or shared setups) in one click.
* **Download Progress & SHA-256 Checksum Verification:** Tracks `.exe` download progress and verifies optional `sha256` hashes from `latest.json`.
* **Command Palette (`Ctrl + K`) & Latency Readouts:** Quickly jump to tabs or actions with `Ctrl + K` and inspect response latency (`ms`) in tab tooltips.
* **Lavender Dusk Default & Shared Cloud Updates:** Lavender Dusk default theme, 25 presets with dark/light filtering, Google Drive / OneDrive / direct URL update checking and installer downloading, SABnzbd speed/queue/ETA telemetry, Pi-hole v6 session support, tray controls, and `Ctrl + Alt + M` global summon hotkey.

### Shared Update Manifest Format (`latest.json`)
* Place a `latest.json` file in your Google Drive or OneDrive shared folder with `version`, `notes`, `downloadUrl`, and optional `sha256`.