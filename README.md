## Current Version: v1.9.8

### What's New in v1.9.8
* **Release v1.9.8:** Automated installer cleanup in dist via publish.ps1, BOM-safe UTF-8 file handling, and update prompt/progress improvements.

### What's New in v1.9.7

- **Restored Top-Bar Tabs**: Removed the stray `    // v195-update-toasts
    function notifyUpdateToast(msg) {
      if (typeof showToast === 'function') {
        showToast(msg);
        return;
      }
      const el = document.getElementById('toast') || document.querySelector('.toast');
      if (el) {
        el.textContent = msg;
        el.classList.add('show', 'visible', 'open');
        clearTimeout(el._toastTimer);
        el._toastTimer = setTimeout(() => {
          el.classList.remove('show', 'visible', 'open');
        }, 4500);
      }
    }` token in `src/shell.html` so script initialization completes and renders service tabs in `#app-switcher`.
- **Synced Lockfile & macOS `arm64` Build**: Aligned `package-lock.json` with `package.json` and enabled `workflow_dispatch` on `.github/workflows/build-mac.yml` for reliable `.dmg` builds.
  - **Browser download:** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace.Command-1.9.7-arm64.dmg`
  - **macOS `curl` command:** `curl -fL "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace.Command-1.9.7-arm64.dmg" -o ~/Downloads/Mace.Command-1.9.7-arm64.dmg`
### What's New in v1.9.6

- **Update Found & Download Ready Toasts**: Shows a toast when a background or manual check finds a newer release (`Mace Command update found (v...)`) and another toast once the installer finishes downloading (`Mace Command v... downloaded and ready to install`), alongside the choice popup and toolbar apply pill.
- **Optional Mace Command Login Screen**: Disabled by default. When enabled in **Settings -> General & Updates**, displays the Mace Command logo and prompts for a SHA-256 hashed PIN or password on launch or via the toolbar lock button.
- **5-Minute Background Checks & Manual "Up to Date" Dialog**: Runs background checks every 5 minutes (`UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000`) while displaying a `You are already on the most current version` window when checking manually on the latest release.
- **Automatic GitHub Release Cleanup**: `publish.ps1` prunes older releases and tags after publishing so only the 5 most recent builds remain.
- **Automated macOS Apple Silicon (`arm64`) `.dmg` Builds**: GitHub Actions (`.github/workflows/build-mac.yml`) builds and attaches the `.dmg` installer when a release is published.
  - **Browser download:** `https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-1.9.6-arm64.dmg`
  - **macOS `curl` command:** `curl -fL "https://github.com/minuzle/Mace-Command/releases/latest/download/Mace-Command-1.9.6-arm64.dmg" -o ~/Downloads/Mace-Command-1.9.6-arm64.dmg`

# Mace Command

Native Windows desktop control center built with Electron for managing UniFi Network, UniFi Protect, unRAID, and local Docker web UIs in a single unified window.

## macOS Build

- **macOS App Icon:** Configured via `build.mac.icon` pointing to `assets/icon.icns` for `arm64` `.dmg` builds.
