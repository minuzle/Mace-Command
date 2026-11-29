const {
  app,
  BrowserWindow,
  WebContentsView,
  ipcMain,
  Tray,
  Menu,
  shell,
  nativeImage,
  clipboard,
  globalShortcut
} = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const http = require('http');
const https = require('https');

app.commandLine.appendSwitch('ignore-certificate-errors');
app.commandLine.appendSwitch('allow-insecure-localhost', 'true');

const TOPBAR_HEIGHT = 44;
const THEATER_STRIP_HEIGHT = 22;
const SESSION_PARTITION = 'persist:unifi';
const GLOBAL_HOTKEY = 'CommandOrControl+Alt+M';
const STATUS_POLL_MS = 45000;
const TELEMETRY_POLL_MS = 5000;
const SAB_POLL_MS = 3000;
const UPDATE_CHECK_POLL_MS = 2 * 60 * 60 * 1000;
const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';

const DEFAULT_THEME = {
  bgBar: '#141322',
  bgSurface: '#1d1b30',
  bgElevated: '#282542',
  border: '#3a365e',
  textPrimary: '#f4f3ff',
  textSecondary: '#9f9bc2',
  accent: '#7c3aed',
  accentHover: '#8b5cf6',
  pillAccent: '#f4f3ff',
  online: '#22c55e',
  offline: '#f43f5e'
};

const DEFAULT_TABS = [
  { id: 'network', label: 'Network', url: 'https://mace', group: 'unifi', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'protect', label: 'Protect', url: 'https://mace.nvr', group: 'unifi', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'unraid', label: 'unRAID', url: 'http://mediasrv', group: 'homelab', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'plex', label: 'Plex', url: 'http://192.168.0.82:32400/web', group: 'docker', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'sonarr', label: 'Sonarr', url: 'http://192.168.0.82:8989', group: 'docker', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'radarr', label: 'Radarr', url: 'http://192.168.0.82:7878', group: 'docker', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'sabnzbd', label: 'SABnzbd', url: 'http://192.168.0.82:2346', group: 'docker', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'seerr', label: 'Seerr', url: 'http://192.168.0.82:5055', group: 'docker', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'tautulli', label: 'Tautulli', url: 'http://192.168.0.82:8181', group: 'docker', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'pihole', label: 'Pi-hole', url: 'https://192.168.0.83/admin', group: 'homelab', enabled: true, reloadSec: 0, customCss: '' }
];

const DEFAULT_CONFIG = {
  tabs: DEFAULT_TABS,
  activeTab: 'network',
  theaterMode: false,
  minimizeToTray: true,
  launchAtLogin: false,
  globalShortcutEnabled: true,
  statusDotsEnabled: true,
  telemetryEnabled: true,
  autoCheckUpdates: true,
  autoInstallUpdates: true,
  updateUrl: 'https://github.com/minuzle/Mace-Command/releases/latest/download/latest.json',
  firstSetupCompleted: false,
  lastSeenReadmeVersion: '',
  theme: { ...DEFAULT_THEME },
  profiles: {},
  apiKeys: {
    sabnzbd: '',
    sonarr: '',
    radarr: '',
    tautulli: '',
    pihole: '',
    seerr: ''
  },
  zoomLevels: {},
  windowBounds: { width: 1440, height: 900, maximized: false }
};

let configPath;
let config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
let mainWindow = null;
let pipWindow = null;
let tray = null;
let statusTimer = null;
let telemetryTimer = null;
let sabTimer = null;
let updateTimer = null;
let isQuitting = false;
let isInstallingUpdate = false;
let modalOpen = false;
let piholeSid = '';
let piholeSidExpires = 0;

const viewMap = new Map();
const loadedMap = new Map();
const injectedCssMap = new Map();
const reloadTimersMap = new Map();
const audioStateMap = new Map();
const statusMap = {};
let telemetryMap = {};

function getActiveHeaderHeight() {
  return config.theaterMode ? THEATER_STRIP_HEIGHT : TOPBAR_HEIGHT;
}

function getAppIcon(filename) {
  const iconPath = path.join(__dirname, '..', 'assets', filename);
  if (fs.existsSync(iconPath)) {
    const img = nativeImage.createFromPath(iconPath);
    if (!img.isEmpty()) return img;
  }
  return nativeImage.createFromDataURL(
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAH0lEQVR4nGNgYPj/n4EIwDiqYFTBqIJRBaMKqKoAAH27A/2d9+3NAAAAAElFTkSuQmCC'
  );
}

function getReadmeContent() {
  const candidates = [
    path.join(__dirname, '..', 'README.md'),
    process.resourcesPath ? path.join(process.resourcesPath, 'README.md') : null,
    process.resourcesPath ? path.join(process.resourcesPath, 'app', 'README.md') : null
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return fs.readFileSync(candidate, 'utf-8');
      }
    } catch {}
  }

  return `# Mace Command v${app.getVersion()}\n\nREADME.md not found in build directory.`;
}

function normalizeUrl(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return 'http://' + trimmed;
}

function resolveCloudDownloadUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';

  const driveFileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveFileMatch && driveFileMatch[1]) {
    return `https://drive.google.com/uc?export=download&id=${driveFileMatch[1]}`;
  }
  const driveOpenMatch = trimmed.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
  if (driveOpenMatch && driveOpenMatch[1]) {
    return `https://drive.google.com/uc?export=download&id=${driveOpenMatch[1]}`;
  }

  if (/1drv\.ms|onedrive\.live\.com/i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      u.searchParams.set('download', '1');
      return u.toString();
    } catch {
      return trimmed;
    }
  }

  return trimmed;
}

function compareSemver(a, b) {
  const pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

function fetchTextFollowingRedirects(urlStr, maxRedirects = 6) {
  return new Promise((resolve, reject) => {
    const step = (currentUrl, hopsLeft) => {
      if (hopsLeft <= 0) {
        reject(new Error('Too many redirects'));
        return;
      }
      let parsed;
      try {
        parsed = new URL(currentUrl);
      } catch (err) {
        reject(err);
        return;
      }
      const lib = parsed.protocol === 'https:' ? https : http;
      const req = lib.request(
        {
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
          path: parsed.pathname + parsed.search,
          method: 'GET',
          headers: {
            'User-Agent': CHROME_UA,
            Accept: 'application/json, text/plain, */*'
          },
          timeout: 8000,
          rejectUnauthorized: false
        },
        (res) => {
          if (res.statusCode && [301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
            const nextUrl = new URL(res.headers.location, currentUrl).toString();
            res.resume();
            step(nextUrl, hopsLeft - 1);
            return;
          }
          if (res.statusCode && res.statusCode >= 400) {
            res.resume();
            reject(new Error(`HTTP ${res.statusCode}`));
            return;
          }
          let raw = '';
          res.on('data', (chunk) => {
            raw += chunk;
          });
          res.on('end', () => resolve({ text: raw, finalUrl: currentUrl }));
        }
      );
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timed out'));
      });
      req.on('error', reject);
      req.end();
    };
    step(urlStr, maxRedirects);
  });
}

function downloadFileFollowingRedirects(urlStr, destPath, maxRedirects = 6) {
  return new Promise((resolve, reject) => {
    const step = (currentUrl, hopsLeft) => {
      if (hopsLeft <= 0) {
        reject(new Error('Too many redirects'));
        return;
      }
      let parsed;
      try {
        parsed = new URL(currentUrl);
      } catch (err) {
        reject(err);
        return;
      }
      const lib = parsed.protocol === 'https:' ? https : http;
      const req = lib.request(
        {
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
          path: parsed.pathname + parsed.search,
          method: 'GET',
          headers: {
            'User-Agent': CHROME_UA,
            Accept: '*/*'
          },
          timeout: 30000,
          rejectUnauthorized: false
        },
        (res) => {
          if (res.statusCode && [301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
            const nextUrl = new URL(res.headers.location, currentUrl).toString();
            res.resume();
            step(nextUrl, hopsLeft - 1);
            return;
          }
          if (res.statusCode && res.statusCode >= 400) {
            res.resume();
            reject(new Error(`Download failed (HTTP ${res.statusCode})`));
            return;
          }
          const totalBytes = Number(res.headers['content-length']) || 0;
          let receivedBytes = 0;
          let lastPct = -1;
          const out = fs.createWriteStream(destPath);
          res.on('data', (chunk) => {
            receivedBytes += chunk.length;
            if (totalBytes > 0) {
              const pct = Math.min(100, Math.round((receivedBytes / totalBytes) * 100));
              if (pct !== lastPct) {
                lastPct = pct;
                sendToShell('download-progress', { percent: pct, receivedBytes, totalBytes });
              }
            }
          });
          res.pipe(out);
          out.on('finish', () => {
            out.close(() => {
              sendToShell('download-progress', { percent: 100, receivedBytes, totalBytes: totalBytes || receivedBytes });
              resolve(destPath);
            });
          });
          out.on('error', (err) => {
            fs.unlink(destPath, () => {});
            reject(err);
          });
        }
      );
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Download timed out'));
      });
      req.on('error', reject);
      req.end();
    };
    step(urlStr, maxRedirects);
  });
}

function computeFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex').toLowerCase()));
    stream.on('error', reject);
  });
}

async function downloadAndInstallUpdate({ url, version, sha256, autoRun = false }) {
  if (isInstallingUpdate) {
    return { ok: false, error: 'Update download already in progress.' };
  }
  const downloadUrl = resolveCloudDownloadUrl(url);
  if (!downloadUrl) {
    return { ok: false, error: 'No download URL provided in update info.' };
  }

  isInstallingUpdate = true;
  const safeVer = String(version || 'latest').replace(/[^0-9A-Za-z._-]/g, '');
  const downloadsDir = app.getPath('downloads');
  const fileName = `Mace-Command-Setup-${safeVer}.exe`;
  const destPath = path.join(downloadsDir, fileName);

  try {
    toast(autoRun ? `Downloading v${safeVer} update...` : `Downloading ${fileName}...`);
    await downloadFileFollowingRedirects(downloadUrl, destPath);

    if (sha256) {
      const actualHash = await computeFileSha256(destPath);
      if (actualHash !== String(sha256).trim().toLowerCase()) {
        fs.unlink(destPath, () => {});
        isInstallingUpdate = false;
        return { ok: false, error: 'SHA-256 checksum mismatch — file removed for safety.' };
      }
    }

    if (autoRun) {
      toast(`Launching v${safeVer} installer...`);
      const errMsg = await shell.openPath(destPath);
      if (errMsg) {
        isInstallingUpdate = false;
        return { ok: false, error: errMsg };
      }
      setTimeout(() => {
        quitApp();
      }, 900);
      return { ok: true, filePath: destPath, fileName, launched: true };
    }

    isInstallingUpdate = false;
    toast(`Saved to Downloads: ${fileName}`);
    return { ok: true, filePath: destPath, fileName, launched: false };
  } catch (err) {
    isInstallingUpdate = false;
    return { ok: false, error: err.message || 'Download failed' };
  }
}

async function checkForUpdates(customUrl = '', options = {}) {
  const rawSource = String(customUrl || config.updateUrl || '').trim();
  const currentVersion = app.getVersion();
  const allowAutoInstall = Boolean(options.autoInstall && config.autoInstallUpdates !== false);

  if (!rawSource) {
    return {
      ok: false,
      currentVersion,
      error: 'Set an Update Manifest (latest.json) or Installer URL in Settings first.'
    };
  }

  const targetUrl = resolveCloudDownloadUrl(rawSource);

  if (/\.exe(\?|#|$)/i.test(rawSource) || /\.exe(\?|#|$)/i.test(targetUrl)) {
    const versionMatch = rawSource.match(/(\d+\.\d+\.\d+)/);
    const detectedVersion = versionMatch ? versionMatch[1] : 'latest';
    const result = {
      ok: true,
      currentVersion,
      latestVersion: detectedVersion,
      updateAvailable: true,
      notes: 'Direct installer link configured.',
      downloadUrl: targetUrl,
      sha256: ''
    };
    sendToShell('update-available', result);
    if (allowAutoInstall) {
      await downloadAndInstallUpdate({
        url: result.downloadUrl,
        version: result.latestVersion,
        sha256: '',
        autoRun: true
      });
    }
    return result;
  }

  try {
    const { text } = await fetchTextFollowingRedirects(targetUrl);
    const parsed = JSON.parse(text);
    const latestVersion = String(parsed.version || '').trim();
    const downloadUrl = resolveCloudDownloadUrl(parsed.downloadUrl || parsed.url || '');
    const notes = String(parsed.notes || parsed.changelog || '').trim();
    const sha256 = String(parsed.sha256 || '').trim().toLowerCase();

    if (!latestVersion) {
      return { ok: false, currentVersion, error: 'Manifest JSON missing "version" field.' };
    }

    const updateAvailable = compareSemver(latestVersion, currentVersion) > 0;
    const result = {
      ok: true,
      currentVersion,
      latestVersion,
      updateAvailable,
      notes,
      downloadUrl,
      sha256
    };
    if (updateAvailable) {
      sendToShell('update-available', result);
      if (allowAutoInstall && downloadUrl) {
        const installRes = await downloadAndInstallUpdate({
          url: downloadUrl,
          version: latestVersion,
          sha256,
          autoRun: true
        });
        if (!installRes.ok) {
          toast(`Auto-update failed: ${installRes.error}`);
        }
      }
    }
    return result;
  } catch (err) {
    return { ok: false, currentVersion, error: err.message || 'Could not reach update manifest.' };
  }
}

function stopUpdatePolling() {
  if (updateTimer) {
    clearInterval(updateTimer);
    updateTimer = null;
  }
}

function startUpdatePolling() {
  stopUpdatePolling();
  if (isQuitting || !config.autoCheckUpdates || !config.updateUrl) return;
  updateTimer = setInterval(() => {
    if (isQuitting || isInstallingUpdate || !config.autoCheckUpdates || !config.updateUrl) return;
    checkForUpdates('', { autoInstall: true }).catch(() => {});
  }, UPDATE_CHECK_POLL_MS);
}

function sanitizeHex(val, fallback) {
  const str = String(val || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(str) ? str.toLowerCase() : fallback;
}

function sanitizeTheme(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    bgBar: sanitizeHex(src.bgBar, DEFAULT_THEME.bgBar),
    bgSurface: sanitizeHex(src.bgSurface, DEFAULT_THEME.bgSurface),
    bgElevated: sanitizeHex(src.bgElevated, DEFAULT_THEME.bgElevated),
    border: sanitizeHex(src.border, DEFAULT_THEME.border),
    textPrimary: sanitizeHex(src.textPrimary, DEFAULT_THEME.textPrimary),
    textSecondary: sanitizeHex(src.textSecondary, DEFAULT_THEME.textSecondary),
    accent: sanitizeHex(src.accent, DEFAULT_THEME.accent),
    accentHover: sanitizeHex(src.accentHover, DEFAULT_THEME.accentHover),
    pillAccent: sanitizeHex(src.pillAccent, DEFAULT_THEME.pillAccent),
    online: sanitizeHex(src.online, DEFAULT_THEME.online),
    offline: sanitizeHex(src.offline, DEFAULT_THEME.offline)
  };
}

function sanitizeTabs(rawTabs) {
  if (!Array.isArray(rawTabs) || !rawTabs.length) return DEFAULT_TABS;
  return rawTabs.map((t) => ({
    id: String(t.id),
    label: String(t.label || 'Tab').trim(),
    url: normalizeUrl(t.url),
    group: t.group || 'docker',
    enabled: Boolean(t.enabled),
    reloadSec: Math.max(0, Number(t.reloadSec) || 0),
    customCss: String(t.customCss || '')
  }));
}

function getEnabledTabs() {
  return (config.tabs || []).filter((t) => t.enabled && t.url);
}

function getTabById(id) {
  return (config.tabs || []).find((t) => t.id === id) || null;
}

function loadConfig() {
  configPath = path.join(app.getPath('userData'), 'unifi-config.json');
  try {
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      const migratedKeys = {
        ...DEFAULT_CONFIG.apiKeys,
        ...(parsed.apiKeys && typeof parsed.apiKeys === 'object' ? parsed.apiKeys : {})
      };
      if (parsed.sabApiKey && !migratedKeys.sabnzbd) {
        migratedKeys.sabnzbd = parsed.sabApiKey;
      }
      const hadExistingConfig = typeof parsed.firstSetupCompleted === 'boolean' ? parsed.firstSetupCompleted : true;
      config = {
        ...DEFAULT_CONFIG,
        ...parsed,
        firstSetupCompleted: hadExistingConfig,
        theme: sanitizeTheme(parsed.theme),
        profiles: parsed.profiles && typeof parsed.profiles === 'object' ? parsed.profiles : {},
        apiKeys: migratedKeys,
        tabs: sanitizeTabs(parsed.tabs),
        zoomLevels: parsed.zoomLevels && typeof parsed.zoomLevels === 'object' ? parsed.zoomLevels : {},
        windowBounds: { ...DEFAULT_CONFIG.windowBounds, ...(parsed.windowBounds || {}) }
      };
    }
  } catch (err) {
    console.error('Failed to read config:', err);
  }
  const enabled = getEnabledTabs();
  if (!enabled.some((t) => t.id === config.activeTab)) {
    config.activeTab = enabled[0] ? enabled[0].id : 'network';
  }
}

function saveConfig() {
  try {
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to save config:', err);
  }
}

function clearAllTabReloadTimers() {
  for (const timer of reloadTimersMap.values()) {
    clearInterval(timer);
  }
  reloadTimersMap.clear();
}

function syncTabReloadTimers() {
  clearAllTabReloadTimers();
  if (isQuitting) return;
  for (const tab of config.tabs || []) {
    const sec = Number(tab.reloadSec) || 0;
    if (tab.enabled && sec >= 30) {
      const timer = setInterval(() => {
        if (isQuitting || modalOpen) return;
        const view = viewMap.get(tab.id);
        if (view && view.webContents && !view.webContents.isDestroyed() && loadedMap.get(tab.id)) {
          view.webContents.reload();
        }
      }, sec * 1000);
      reloadTimersMap.set(tab.id, timer);
    }
  }
}

async function applyTabCustomCss(tabId, view) {
  if (!view || !view.webContents || view.webContents.isDestroyed()) return;
  const tab = getTabById(tabId);
  const css = (tab && tab.customCss ? tab.customCss : '').trim();
  const prevKey = injectedCssMap.get(tabId);

  try {
    if (prevKey) {
      await view.webContents.removeInsertedCSS(prevKey);
      injectedCssMap.delete(tabId);
    }
    if (css) {
      const key = await view.webContents.insertCSS(css);
      injectedCssMap.set(tabId, key);
    }
  } catch {}
}

function quitApp() {
  saveConfig();
  isQuitting = true;
  clearAllTabReloadTimers();
  if (statusTimer) clearInterval(statusTimer);
  if (telemetryTimer) clearInterval(telemetryTimer);
  if (sabTimer) clearInterval(sabTimer);
  stopUpdatePolling();
  app.quit();
}

function isTrustedLocalHost(urlStr) {
  try {
    const { hostname } = new URL(urlStr);
    const lower = hostname.toLowerCase();
    if (
      lower === 'localhost' ||
      lower === '127.0.0.1' ||
      lower === 'mace' ||
      lower === 'mediasrv' ||
      lower === 'mace.nvr' ||
      lower.endsWith('.local') ||
      lower.endsWith('.lan') ||
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(lower) ||
      /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(lower) ||
      /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(lower)
    ) {
      return true;
    }
    const configuredHosts = (config.tabs || [])
      .map((t) => {
        try {
          return new URL(normalizeUrl(t.url)).hostname.toLowerCase();
        } catch {
          return null;
        }
      })
      .filter(Boolean);
    return configuredHosts.includes(lower);
  } catch {
    return false;
  }
}

app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
  event.preventDefault();
  callback(isTrustedLocalHost(url));
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });
}

function sendToShell(channel, payload) {
  if (isQuitting) return;
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function toast(msg) {
  sendToShell('toast', msg);
}

function setTheaterMode(enabled) {
  config.theaterMode = Boolean(enabled);
  saveConfig();
  layoutViews();
  sendToShell('theater-mode-changed', config.theaterMode);
}

function syncGlobalShortcut() {
  globalShortcut.unregisterAll();
  if (!config.globalShortcutEnabled) return;
  try {
    globalShortcut.register(GLOBAL_HOTKEY, () => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (mainWindow.isVisible() && mainWindow.isFocused()) {
        mainWindow.hide();
      } else {
        showMainWindow();
      }
    });
  } catch (err) {
    console.error('Failed to register global shortcut:', err);
  }
}

function getTabZoom(tabId) {
  const val = Number(config.zoomLevels[tabId]);
  return Number.isFinite(val) && val >= 0.5 && val <= 2.0 ? val : 1.0;
}

function applyTabZoom(tabId, factor, announce = false) {
  const clamped = Math.round(Math.min(2.0, Math.max(0.5, factor)) * 100) / 100;
  config.zoomLevels[tabId] = clamped;
  saveConfig();
  const view = viewMap.get(tabId);
  if (view && view.webContents && !view.webContents.isDestroyed()) {
    view.webContents.setZoomFactor(clamped);
  }
  sendToShell('zoom-changed', { key: tabId, zoom: clamped });
  if (announce) {
    toast(`Zoom: ${Math.round(clamped * 100)}%`);
  }
}

function adjustActiveZoom(action) {
  const tabId = config.activeTab;
  const current = getTabZoom(tabId);
  if (action === 'in') applyTabZoom(tabId, current + 0.1, true);
  else if (action === 'out') applyTabZoom(tabId, current - 0.1, true);
  else if (action === 'reset') applyTabZoom(tabId, 1.0, true);
}

function emitAudioState(tabId, view) {
  if (isQuitting || !view || !view.webContents || view.webContents.isDestroyed()) return;
  try {
    const prev = audioStateMap.get(tabId) || { playing: false, muted: false };
    const next = {
      key: tabId,
      playing: prev.playing,
      muted: view.webContents.isAudioMuted()
    };
    audioStateMap.set(tabId, next);
    sendToShell('audio-state', next);
  } catch {}
}

function toggleTabMute(tabId) {
  const view = viewMap.get(tabId);
  if (!view || !view.webContents || view.webContents.isDestroyed()) return;
  const muted = !view.webContents.isAudioMuted();
  view.webContents.setAudioMuted(muted);
  emitAudioState(tabId, view);
  const tab = getTabById(tabId);
  toast(`${tab ? tab.label : 'Tab'} ${muted ? 'muted' : 'unmuted'}`);
}

function cycleTab(direction = 1) {
  const enabled = getEnabledTabs();
  if (enabled.length < 2) return;
  const idx = enabled.findIndex((t) => t.id === config.activeTab);
  const nextIdx = (idx + direction + enabled.length) % enabled.length;
  switchTab(enabled[nextIdx].id);
}

function probeUrl(urlStr) {
  return new Promise((resolve) => {
    const started = Date.now();
    try {
      const parsed = new URL(normalizeUrl(urlStr));
      const lib = parsed.protocol === 'https:' ? https : http;
      const req = lib.request(
        {
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
          path: parsed.pathname || '/',
          method: 'HEAD',
          timeout: 3500,
          rejectUnauthorized: false
        },
        () => {
          req.destroy();
          resolve({ status: 'online', latencyMs: Math.max(1, Date.now() - started) });
        }
      );
      req.on('timeout', () => {
        req.destroy();
        resolve({ status: 'offline', latencyMs: null });
      });
      req.on('error', () => {
        resolve({ status: 'offline', latencyMs: null });
      });
      req.end();
    } catch {
      resolve({ status: 'offline', latencyMs: null });
    }
  });
}

async function pollAllStatuses() {
  if (isQuitting) return;
  if (!config.statusDotsEnabled) {
    sendToShell('tab-statuses', {});
    return;
  }
  const enabled = getEnabledTabs();
  await Promise.all(
    enabled.map(async (tab) => {
      statusMap[tab.id] = await probeUrl(tab.url);
    })
  );
  sendToShell('tab-statuses', { ...statusMap });
}

function startStatusPolling() {
  if (statusTimer) clearInterval(statusTimer);
  pollAllStatuses();
  statusTimer = setInterval(pollAllStatuses, STATUS_POLL_MS);
}

function requestJson(urlStr, options = {}) {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(urlStr);
      const lib = parsed.protocol === 'https:' ? https : http;
      const bodyStr = options.body ? JSON.stringify(options.body) : null;
      const headers = {
        Accept: 'application/json',
        ...(bodyStr ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(bodyStr) } : {}),
        ...(options.headers || {})
      };
      const req = lib.request(
        {
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
          path: parsed.pathname + parsed.search,
          method: options.method || 'GET',
          headers,
          timeout: 2500,
          rejectUnauthorized: false
        },
        (res) => {
          let raw = '';
          res.on('data', (chunk) => {
            raw += chunk;
          });
          res.on('end', () => {
            if (res.statusCode && res.statusCode >= 400) {
              resolve({ ok: false, status: res.statusCode, data: null });
              return;
            }
            try {
              resolve({ ok: true, status: res.statusCode || 200, data: JSON.parse(raw) });
            } catch {
              resolve({ ok: false, status: res.statusCode || 200, data: null });
            }
          });
        }
      );
      req.on('timeout', () => {
        req.destroy();
        resolve({ ok: false, status: 0, data: null });
      });
      req.on('error', () => resolve({ ok: false, status: 0, data: null }));
      if (bodyStr) req.write(bodyStr);
      req.end();
    } catch {
      resolve({ ok: false, status: 0, data: null });
    }
  });
}

async function fetchJson(urlStr, headers = {}) {
  const res = await requestJson(urlStr, { method: 'GET', headers });
  return res.ok ? res.data : null;
}

async function viewFetchJson(tabId, relativePath, headers = {}) {
  if (isQuitting || !viewMap.has(tabId)) return null;
  const view = viewMap.get(tabId);
  if (!view || !view.webContents || view.webContents.isDestroyed()) return null;
  const currentUrl = view.webContents.getURL();
  if (!currentUrl || /^about:/i.test(currentUrl)) return null;
  try {
    const code = `fetch(${JSON.stringify(relativePath)}, { headers: ${JSON.stringify(headers)}, credentials: 'include' }).then(r => r.ok ? r.json() : null).catch(() => null)`;
    return await view.webContents.executeJavaScript(code, true);
  } catch {
    return null;
  }
}

function formatSabSpeed(kbPerSec, fallbackSpeedStr = '') {
  const kb = Number(kbPerSec) || 0;
  if (kb >= 1024) return `${(kb / 1024).toFixed(1)} MB/s`;
  if (kb > 0) return `${Math.round(kb)} KB/s`;
  const clean = String(fallbackSpeedStr || '').trim();
  if (clean && clean !== '0') return clean;
  return '';
}

function formatRemainingSize(mbLeft, fallbackSizeLeft = '') {
  const mb = Number(mbLeft);
  if (Number.isFinite(mb) && mb > 0) {
    if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
    return `${Math.round(mb)} MB`;
  }
  const clean = String(fallbackSizeLeft || '').trim();
  if (clean && clean !== '0 B') return clean;
  return '';
}

function formatEta(timeLeft) {
  const raw = String(timeLeft || '').trim();
  if (!raw || raw === '0:00:00') return '';
  return raw;
}

async function pollSabTelemetry() {
  if (isQuitting) return null;
  if (!config.telemetryEnabled) {
    if (telemetryMap.sabnzbd) {
      delete telemetryMap.sabnzbd;
      sendToShell('tab-telemetry', { ...telemetryMap });
    }
    return null;
  }

  const tab = getTabById('sabnzbd');
  if (!tab || !tab.enabled || !tab.url) return null;

  let queueData = null;
  const key = (config.apiKeys.sabnzbd || '').trim();
  try {
    const base = new URL(normalizeUrl(tab.url));
    const apiUrl = new URL('/api', base.origin);
    apiUrl.searchParams.set('mode', 'queue');
    apiUrl.searchParams.set('output', 'json');
    if (key) apiUrl.searchParams.set('apikey', key);
    const res = await fetchJson(apiUrl.toString());
    if (res && res.queue) queueData = res.queue;
  } catch {}

  if (!queueData) {
    const res = await viewFetchJson('sabnzbd', '/api?mode=queue&output=json');
    if (res && res.queue) queueData = res.queue;
  }
  if (!queueData) return null;

  const jobs = Number(queueData.noofslots_total || queueData.noofslots || (queueData.slots || []).length) || 0;
  const paused = Boolean(queueData.paused) || String(queueData.status || '').toLowerCase() === 'paused';
  const speedText = formatSabSpeed(queueData.kbpersec, queueData.speed);
  const leftText = formatRemainingSize(queueData.mbleft, queueData.sizeleft);
  const etaText = formatEta(queueData.timeleft);
  const activeTitle =
    Array.isArray(queueData.slots) && queueData.slots[0] ? String(queueData.slots[0].filename || '') : '';

  if (jobs === 0 && !speedText && !leftText) {
    if (telemetryMap.sabnzbd) {
      delete telemetryMap.sabnzbd;
      sendToShell('tab-telemetry', { ...telemetryMap });
    }
    return null;
  }

  const parts = [];
  if (paused) {
    parts.push(jobs > 0 ? `Paused (${jobs})` : 'Paused');
  } else if (speedText) {
    parts.push(speedText);
  } else if (jobs > 0) {
    parts.push(`${jobs} queued`);
  }

  if (leftText) parts.push(`${leftText} left`);
  if (!paused && etaText) parts.push(etaText);

  const text = parts.join(' • ');
  if (!text) return null;

  const tooltipBits = [`SABnzbd — ${text}`];
  if (jobs > 0) tooltipBits.push(`${jobs} job${jobs === 1 ? '' : 's'}`);
  if (activeTitle) tooltipBits.push(activeTitle);

  const sabItem = {
    text,
    tone: paused ? 'muted' : 'default',
    paused,
    tooltip: tooltipBits.join(' • ')
  };

  telemetryMap.sabnzbd = sabItem;
  sendToShell('tab-telemetry', { ...telemetryMap });
  return sabItem;
}

async function toggleSabPause() {
  const tab = getTabById('sabnzbd');
  if (!tab || !tab.url) return false;
  const current = telemetryMap.sabnzbd;
  const mode = current && current.paused ? 'resume' : 'pause';
  const key = (config.apiKeys.sabnzbd || '').trim();
  let ok = false;

  try {
    const base = new URL(normalizeUrl(tab.url));
    const apiUrl = new URL('/api', base.origin);
    apiUrl.searchParams.set('mode', mode);
    apiUrl.searchParams.set('output', 'json');
    if (key) apiUrl.searchParams.set('apikey', key);
    const res = await fetchJson(apiUrl.toString());
    if (res && res.status) ok = true;
  } catch {}

  if (!ok) {
    const res = await viewFetchJson('sabnzbd', `/api?mode=${mode}&output=json`);
    if (res && res.status) ok = true;
  }

  if (ok) {
    toast(`SABnzbd ${mode === 'pause' ? 'paused' : 'resumed'}`);
    await pollSabTelemetry();
  } else {
    toast('Add SABnzbd API key in Settings or open SABnzbd tab first');
  }
  return ok;
}

async function pollArrTelemetry(tabId, label) {
  const tab = getTabById(tabId);
  if (!tab || !tab.enabled || !tab.url) return null;

  let data = null;
  const key = (config.apiKeys[tabId] || '').trim();
  try {
    const base = new URL(normalizeUrl(tab.url));
    const apiUrl = new URL('/api/v3/queue', base.origin);
    apiUrl.searchParams.set('page', '1');
    apiUrl.searchParams.set('pageSize', '5');
    if (key) apiUrl.searchParams.set('apikey', key);
    data = await fetchJson(apiUrl.toString());
  } catch {}

  if (!data) {
    data = await viewFetchJson('' + tabId, '/api/v3/queue?page=1&pageSize=5');
  }
  if (!data) return null;

  const count = Number(data.totalRecords || (Array.isArray(data.records) ? data.records.length : 0)) || 0;
  if (count <= 0) return null;

  const firstTitle =
    Array.isArray(data.records) && data.records[0] ? String(data.records[0].title || '') : '';
  const text = `${count} DL`;
  return {
    text,
    tone: 'default',
    tooltip: firstTitle ? `${label} — ${count} active (${firstTitle})` : `${label} — ${count} active in queue`
  };
}

async function pollSeerrTelemetry() {
  const tab = getTabById('seerr');
  if (!tab || !tab.enabled || !tab.url) return null;

  let data = null;
  const key = (config.apiKeys.seerr || '').trim();
  try {
    const base = new URL(normalizeUrl(tab.url));
    const apiUrl = new URL('/api/v1/request/count', base.origin);
    data = await fetchJson(apiUrl.toString(), key ? { 'X-Api-Key': key } : {});
  } catch {}

  if (!data) {
    data = await viewFetchJson('seerr', '/api/v1/request/count');
  }
  if (!data) return null;

  const pending = Number(data.pending) || 0;
  if (pending <= 0) return null;

  const text = `${pending} req`;
  return {
    text,
    tone: 'default',
    tooltip: `Seerr — ${pending} pending request${pending === 1 ? '' : 's'}`
  };
}

async function getPiholeV6Sid(origin, password) {
  if (!password) return '';
  if (piholeSid && Date.now() < piholeSidExpires) return piholeSid;
  const authRes = await requestJson(new URL('/api/auth', origin).toString(), {
    method: 'POST',
    body: { password }
  });
  if (authRes.ok && authRes.data && authRes.data.session && authRes.data.session.sid) {
    piholeSid = String(authRes.data.session.sid);
    const validity = Number(authRes.data.session.validity) || 300;
    piholeSidExpires = Date.now() + Math.max(30, validity - 15) * 1000;
    return piholeSid;
  }
  piholeSid = '';
  piholeSidExpires = 0;
  return '';
}

async function pollPiholeTelemetry() {
  const tab = getTabById('pihole');
  if (!tab || !tab.enabled || !tab.url) return null;

  let summary = null;
  const pass = (config.apiKeys.pihole || '').trim();

  try {
    const base = new URL(normalizeUrl(tab.url));
    const summaryUrl = new URL('/api/stats/summary', base.origin).toString();

    let res = await requestJson(summaryUrl);
    if (!res.ok && pass) {
      const sid = await getPiholeV6Sid(base.origin, pass);
      if (sid) {
        res = await requestJson(summaryUrl, { headers: { sid } });
        if (!res.ok) {
          piholeSid = '';
          piholeSidExpires = 0;
        }
      }
    }
    if (res.ok && res.data && res.data.queries) {
      summary = res.data;
    }

    if (!summary) {
      const v5Url = new URL('/admin/api.php?summaryRaw', base.origin);
      if (pass) v5Url.searchParams.set('auth', pass);
      const v5 = await fetchJson(v5Url.toString());
      if (v5 && typeof v5.ads_percentage_today !== 'undefined') summary = v5;
    }
  } catch {}

  if (!summary) {
    const v6View = await viewFetchJson('pihole', '/api/stats/summary');
    if (v6View && v6View.queries) summary = v6View;
  }
  if (!summary) return null;

  let pct = null;
  let blockedCount = null;
  if (summary.queries && typeof summary.queries.percent_blocked !== 'undefined') {
    pct = Number(summary.queries.percent_blocked);
    blockedCount = Number(summary.queries.blocked) || 0;
  } else if (typeof summary.ads_percentage_today !== 'undefined') {
    pct = Number(summary.ads_percentage_today);
    blockedCount = Number(summary.ads_blocked_today) || 0;
  }

  if (!Number.isFinite(pct)) return null;
  const text = `${pct.toFixed(1)}%`;
  return {
    text,
    tone: 'default',
    tooltip:
      blockedCount !== null
        ? `Pi-hole — ${text} blocked (${blockedCount.toLocaleString()} queries today)`
        : `Pi-hole — ${text} blocked`
  };
}

async function pollNetworkTelemetry() {
  const tab = getTabById('network');
  if (!tab || !tab.enabled || !tab.url) return null;

  const res =
    (await viewFetchJson('network', '/proxy/network/api/s/default/stat/sta')) ||
    (await viewFetchJson('network', '/api/s/default/stat/sta'));
  if (!res || !Array.isArray(res.data)) return null;

  const count = res.data.length;
  if (count <= 0) return null;
  const text = `${count} clients`;
  return {
    text,
    tone: 'default',
    tooltip: `UniFi Network — ${count} active client${count === 1 ? '' : 's'}`
  };
}

async function pollTautulliTelemetry() {
  const tautulliTab = getTabById('tautulli');
  if (!tautulliTab || !tautulliTab.enabled || !tautulliTab.url) return null;

  let activity = null;
  const tKey = (config.apiKeys.tautulli || '').trim();
  if (tKey) {
    try {
      const base = new URL(normalizeUrl(tautulliTab.url));
      const apiUrl = new URL('/api/v2', base.origin);
      apiUrl.searchParams.set('apikey', tKey);
      apiUrl.searchParams.set('cmd', 'get_activity');
      const res = await fetchJson(apiUrl.toString());
      if (res && res.response && res.response.data) activity = res.response.data;
    } catch {}
  }
  if (!activity) {
    const res = await viewFetchJson('tautulli', '/api/v2?cmd=get_activity');
    if (res && res.response && res.response.data) activity = res.response.data;
  }
  if (!activity) return null;

  const activeStreams = Number(activity.stream_count) || 0;
  if (activeStreams <= 0) return null;

  let streamTitles = [];
  if (Array.isArray(activity.sessions)) {
    streamTitles = activity.sessions
      .map((s) => s.full_title || s.title)
      .filter(Boolean);
  }

  const text = `${activeStreams} stream${activeStreams === 1 ? '' : 's'}`;
  const detail = streamTitles.length ? ` (${streamTitles.slice(0, 3).join(', ')})` : '';
  return {
    text,
    tone: 'default',
    tooltip: `Tautulli — ${text}${detail}`
  };
}

async function pollAllTelemetry() {
  if (isQuitting) return;
  if (!config.telemetryEnabled) {
    telemetryMap = {};
    sendToShell('tab-telemetry', telemetryMap);
    return;
  }

  const [sab, sonarr, radarr, seerr, pihole, network, tautulli] = await Promise.all([
    pollSabTelemetry(),
    pollArrTelemetry('sonarr', 'Sonarr'),
    pollArrTelemetry('radarr', 'Radarr'),
    pollSeerrTelemetry(),
    pollPiholeTelemetry(),
    pollNetworkTelemetry(),
    pollTautulliTelemetry()
  ]);

  const next = {};
  if (sab) next.sabnzbd = sab;
  if (sonarr) next.sonarr = sonarr;
  if (radarr) next.radarr = radarr;
  if (seerr) next.seerr = seerr;
  if (pihole) next.pihole = pihole;
  if (network) next.network = network;
  if (tautulli) next.tautulli = tautulli;

  telemetryMap = next;
  sendToShell('tab-telemetry', telemetryMap);
}

function startTelemetryPolling() {
  if (telemetryTimer) clearInterval(telemetryTimer);
  if (sabTimer) clearInterval(sabTimer);
  pollAllTelemetry();
  telemetryTimer = setInterval(pollAllTelemetry, TELEMETRY_POLL_MS);
  sabTimer = setInterval(pollSabTelemetry, SAB_POLL_MS);
}

function createConsoleView(tabId) {
  const view = new WebContentsView({
    webPreferences: {
      partition: SESSION_PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false
    }
  });

  view.setBackgroundColor(config.theme.bgBar || '#141322');
  const wc = view.webContents;
  wc.setUserAgent(CHROME_UA);

  wc.setWindowOpenHandler(({ url }) => {
    let hostname = '';
    try {
      if (url && !/^about:/i.test(url)) {
        hostname = new URL(url).hostname.toLowerCase();
      }
    } catch {
      hostname = '';
    }

    const isPlexOrBlank =
      !url ||
      /^about:/i.test(url) ||
      hostname === 'plex.tv' ||
      hostname.endsWith('.plex.tv') ||
      hostname === 'app.plex.tv';

    if (isPlexOrBlank || isTrustedLocalHost(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 540,
          height: 720,
          autoHideMenuBar: true,
          backgroundColor: config.theme.bgBar || '#141322',
          icon: getAppIcon('icon.png'),
          webPreferences: {
            partition: SESSION_PARTITION,
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false
          }
        }
      };
    }

    if (/^https?:/i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  wc.on('did-create-window', (childWindow) => {
    childWindow.webContents.setUserAgent(CHROME_UA);
    childWindow.show();
    childWindow.focus();
  });

  wc.on('dom-ready', () => {
    if (!wc.isDestroyed()) wc.setZoomFactor(getTabZoom(tabId));
  });

  wc.on('did-finish-load', () => {
    if (!wc.isDestroyed()) {
      wc.setZoomFactor(getTabZoom(tabId));
      applyTabCustomCss(tabId, view);
    }
    pollAllTelemetry();
  });

  wc.on('media-started-playing', () => {
    if (isQuitting || wc.isDestroyed()) return;
    const prev = audioStateMap.get(tabId) || { playing: false, muted: wc.isAudioMuted() };
    audioStateMap.set(tabId, { ...prev, playing: true, muted: wc.isAudioMuted() });
    emitAudioState(tabId, view);
  });

  wc.on('media-paused', () => {
    if (isQuitting || wc.isDestroyed()) return;
    const prev = audioStateMap.get(tabId) || { playing: false, muted: wc.isAudioMuted() };
    audioStateMap.set(tabId, { ...prev, playing: false, muted: wc.isAudioMuted() });
    emitAudioState(tabId, view);
  });

  wc.on('context-menu', (event, params) => {
    const template = [];

    if (params.isEditable) {
      template.push(
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
        { type: 'separator' }
      );
    } else if (params.selectionText && params.selectionText.trim()) {
      template.push({ role: 'copy' }, { type: 'separator' });
    }

    if (params.linkURL) {
      template.push(
        {
          label: 'Open Link in Default Browser',
          click: () => shell.openExternal(params.linkURL)
        },
        {
          label: 'Copy Link Address',
          click: () => {
            clipboard.writeText(params.linkURL);
            toast('Link copied to clipboard');
          }
        },
        { type: 'separator' }
      );
    }

    template.push(
      {
        label: 'Back',
        enabled: wc.navigationHistory.canGoBack(),
        click: () => wc.navigationHistory.goBack()
      },
      {
        label: 'Forward',
        enabled: wc.navigationHistory.canGoForward(),
        click: () => wc.navigationHistory.goForward()
      },
      { label: 'Reload', click: () => wc.reload() },
      { type: 'separator' },
      {
        label: 'Copy Page URL',
        click: () => {
          clipboard.writeText(wc.getURL());
          toast('Page URL copied');
        }
      },
      {
        label: 'Open Page in Default Browser',
        click: () => shell.openExternal(wc.getURL())
      },
      { type: 'separator' },
      {
        label: wc.isAudioMuted() ? 'Unmute Tab' : 'Mute Tab',
        click: () => toggleTabMute(tabId)
      },
      {
        label: 'Zoom In',
        click: () => applyTabZoom(tabId, getTabZoom(tabId) + 0.1, true)
      },
      {
        label: 'Zoom Out',
        click: () => applyTabZoom(tabId, getTabZoom(tabId) - 0.1, true)
      },
      {
        label: 'Reset Zoom (100%)',
        click: () => applyTabZoom(tabId, 1.0, true)
      },
      { type: 'separator' },
      {
        label: 'Inspect Element',
        click: () => wc.inspectElement(params.x, params.y)
      },
      { type: 'separator' },
      {
        label: 'Quit Mace Command',
        click: () => quitApp()
      }
    );

    Menu.buildFromTemplate(template).popup({ window: mainWindow });
  });

  wc.on('did-start-loading', () => {
    sendToShell('view-state', { key: tabId, loading: true, error: null });
  });

  wc.on('did-stop-loading', () => {
    if (wc.isDestroyed()) return;
    sendToShell('view-state', {
      key: tabId,
      loading: false,
      canGoBack: wc.navigationHistory.canGoBack(),
      canGoForward: wc.navigationHistory.canGoForward(),
      url: wc.getURL()
    });
  });

  wc.on('did-navigate', () => {
    if (wc.isDestroyed()) return;
    sendToShell('view-state', {
      key: tabId,
      canGoBack: wc.navigationHistory.canGoBack(),
      canGoForward: wc.navigationHistory.canGoForward(),
      url: wc.getURL()
    });
  });

  wc.on('did-fail-load', (event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    sendToShell('view-state', {
      key: tabId,
      loading: false,
      error: { code: errorCode, description: errorDescription, url: validatedURL }
    });
  });

  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.control && input.key === 'Tab') {
      event.preventDefault();
      cycleTab(input.shift ? -1 : 1);
    } else if (input.control && /^[1-9]$/.test(input.key)) {
      const idx = parseInt(input.key, 10) - 1;
      const enabled = getEnabledTabs();
      if (enabled[idx]) {
        event.preventDefault();
        switchTab(enabled[idx].id);
      }
    } else if (input.control && (input.key === '=' || input.key === '+')) {
      event.preventDefault();
      adjustActiveZoom('in');
    } else if (input.control && input.key === '-') {
      event.preventDefault();
      adjustActiveZoom('out');
    } else if (input.control && input.key === '0') {
      event.preventDefault();
      adjustActiveZoom('reset');
    } else if (input.control && input.key.toLowerCase() === 't') {
      event.preventDefault();
      setTheaterMode(!config.theaterMode);
    } else if (input.control && input.key.toLowerCase() === 'q') {
      event.preventDefault();
      quitApp();
    } else if (input.control && input.key.toLowerCase() === 'k') {
      event.preventDefault();
      sendToShell('toggle-palette');
    } else if ((input.control && input.key.toLowerCase() === 'r') || input.key === 'F5') {
      event.preventDefault();
      wc.reload();
    } else if (input.key === 'F12') {
      event.preventDefault();
      wc.openDevTools({ mode: 'detach' });
    } else if (input.control && input.key === ',') {
      event.preventDefault();
      sendToShell('toggle-settings');
    }
  });

  mainWindow.contentView.addChildView(view);
  return view;
}

function layoutViews() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const [width, height] = mainWindow.getContentSize();
  const topOffset = getActiveHeaderHeight();
  const contentHeight = Math.max(0, height - topOffset);

  for (const [id, view] of viewMap.entries()) {
    if (!modalOpen && config.activeTab === id) {
      view.setVisible(true);
      view.setBounds({ x: 0, y: topOffset, width, height: contentHeight });
    } else {
      view.setVisible(false);
    }
  }
}

function loadTab(tabId, forceReload = false) {
  const tab = getTabById(tabId);
  if (!tab || !tab.enabled || !tab.url) return;
  const url = normalizeUrl(tab.url);
  let view = viewMap.get(tabId);
  if (!view) {
    view = createConsoleView(tabId);
    viewMap.set(tabId, view);
  }
  if (!loadedMap.get(tabId) || forceReload) {
    loadedMap.set(tabId, true);
    view.webContents.loadURL(url).catch(() => {});
  } else {
    applyTabCustomCss(tabId, view);
  }
}

function switchTab(tabId) {
  const tab = getTabById(tabId);
  if (!tab || !tab.enabled) return;
  config.activeTab = tabId;
  saveConfig();
  loadTab(tabId, false);
  layoutViews();
  sendToShell('active-tab-changed', tabId);
  sendToShell('zoom-changed', { key: tabId, zoom: getTabZoom(tabId) });
}

function toggleProtectPip() {
  if (pipWindow && !pipWindow.isDestroyed()) {
    pipWindow.focus();
    return;
  }
  const protectTab = getTabById('protect');
  const protectUrl = normalizeUrl(protectTab ? protectTab.url : 'https://mace.nvr');

  pipWindow = new BrowserWindow({
    width: 640,
    height: 396,
    minWidth: 360,
    minHeight: 240,
    frame: false,
    alwaysOnTop: true,
    backgroundColor: config.theme.bgBar || '#141322',
    icon: getAppIcon('icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  pipWindow.loadFile(path.join(__dirname, 'pip.html'));

  const pipView = new WebContentsView({
    webPreferences: {
      partition: SESSION_PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false
    }
  });

  pipView.setBackgroundColor(config.theme.bgBar || '#141322');
  pipView.webContents.setUserAgent(CHROME_UA);
  pipWindow.contentView.addChildView(pipView);

  const updatePipBounds = () => {
    if (!pipWindow || pipWindow.isDestroyed()) return;
    const [w, h] = pipWindow.getContentSize();
    pipView.setBounds({ x: 0, y: 32, width: w, height: Math.max(0, h - 32) });
  };

  pipWindow.on('resize', updatePipBounds);
  pipWindow.once('ready-to-show', () => {
    updatePipBounds();
    pipView.webContents.loadURL(protectUrl).catch(() => {});
  });
  pipWindow.on('closed', () => {
    pipWindow = null;
  });
}

function createTray() {
  const trayImg = getAppIcon('tray.png').resize({ width: 24, height: 24 });
  tray = new Tray(trayImg);
  tray.setToolTip(`Mace Command v${app.getVersion()} (Ctrl+Alt+M)`);

  const quickTabs = ['network', 'protect', 'unraid', 'plex', 'pihole']
    .map((id) => getTabById(id))
    .filter((t) => t && t.enabled)
    .map((t) => ({
      label: t.label,
      click: () => {
        showMainWindow();
        switchTab(t.id);
      }
    }));

  const contextMenu = Menu.buildFromTemplate([
    ...quickTabs,
    { label: 'Pop-Out Protect (Always on Top)', click: () => toggleProtectPip() },
    {
      label: 'Toggle Theater Mode',
      click: () => {
        showMainWindow();
        setTheaterMode(!config.theaterMode);
      }
    },
    { type: 'separator' },
    {
      label: 'Settings & Tabs',
      click: () => {
        showMainWindow();
        sendToShell('toggle-settings', true);
      }
    },
    { type: 'separator' },
    {
      label: 'Quit Mace Command',
      click: () => quitApp()
    }
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible() && mainWindow.isFocused()) {
      mainWindow.hide();
    } else {
      showMainWindow();
    }
  });
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  layoutViews();
}

function createMainWindow() {
  const { width, height, maximized } = config.windowBounds;

  mainWindow = new BrowserWindow({
    width,
    height,
    minWidth: 960,
    minHeight: 620,
    frame: false,
    show: false,
    backgroundColor: config.theme.bgBar || '#141322',
    icon: getAppIcon('icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (maximized) mainWindow.maximize();
  mainWindow.loadFile(path.join(__dirname, 'shell.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    loadTab(config.activeTab, false);
    layoutViews();
    syncTabReloadTimers();
    sendToShell('zoom-changed', { key: config.activeTab, zoom: getTabZoom(config.activeTab) });
    startStatusPolling();
    startTelemetryPolling();
    startUpdatePolling();

    const currentVer = app.getVersion();
    if (!config.firstSetupCompleted) {
      config.lastSeenReadmeVersion = currentVer;
      saveConfig();
      sendToShell('first-install-setup', { version: currentVer });
    } else if (config.lastSeenReadmeVersion !== currentVer) {
      config.lastSeenReadmeVersion = currentVer;
      saveConfig();
      sendToShell('show-readme', {
        version: currentVer,
        content: getReadmeContent(),
        postInstall: true
      });
    }

    if (config.autoCheckUpdates && config.updateUrl) {
      setTimeout(() => {
        checkForUpdates('', { autoInstall: true }).catch(() => {});
      }, 2500);
    }
  });

  mainWindow.on('resize', () => {
    layoutViews();
    if (!mainWindow.isMaximized()) {
      const [w, h] = mainWindow.getSize();
      config.windowBounds.width = w;
      config.windowBounds.height = h;
    }
  });

  mainWindow.on('maximize', () => {
    config.windowBounds.maximized = true;
    saveConfig();
    sendToShell('window-maximized', true);
    layoutViews();
  });

  mainWindow.on('unmaximize', () => {
    config.windowBounds.maximized = false;
    saveConfig();
    sendToShell('window-maximized', false);
    layoutViews();
  });

  mainWindow.on('close', (event) => {
    saveConfig();
    if (!isQuitting && config.minimizeToTray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

ipcMain.handle('get-config', () => ({ ...config }));

ipcMain.handle('get-app-info', () => ({
  name: 'Mace Command',
  version: app.getVersion(),
  electron: process.versions.electron,
  chrome: process.versions.chrome,
  readme: getReadmeContent()
}));

ipcMain.handle('save-config', async (event, updates) => {
  const prevMap = new Map((config.tabs || []).map((t) => [t.id, normalizeUrl(t.url)]));

  if (Array.isArray(updates.tabs)) {
    config.tabs = sanitizeTabs(updates.tabs);
  }

  if (updates.theme && typeof updates.theme === 'object') {
    config.theme = sanitizeTheme(updates.theme);
  }

  config.firstSetupCompleted = true;
  config.minimizeToTray = Boolean(updates.minimizeToTray);
  config.launchAtLogin = Boolean(updates.launchAtLogin);
  config.globalShortcutEnabled = Boolean(updates.globalShortcutEnabled);
  config.statusDotsEnabled = Boolean(updates.statusDotsEnabled);
  config.telemetryEnabled = Boolean(updates.telemetryEnabled);
  config.autoCheckUpdates = Boolean(updates.autoCheckUpdates);
  config.autoInstallUpdates = Boolean(updates.autoInstallUpdates);
  config.updateUrl = String(updates.updateUrl || '').trim();

  if (updates.apiKeys && typeof updates.apiKeys === 'object') {
    const prevPihole = config.apiKeys.pihole || '';
    config.apiKeys = {
      sabnzbd: String(updates.apiKeys.sabnzbd || '').trim(),
      sonarr: String(updates.apiKeys.sonarr || '').trim(),
      radarr: String(updates.apiKeys.radarr || '').trim(),
      tautulli: String(updates.apiKeys.tautulli || '').trim(),
      pihole: String(updates.apiKeys.pihole || '').trim(),
      seerr: String(updates.apiKeys.seerr || '').trim()
    };
    if (prevPihole !== config.apiKeys.pihole) {
      piholeSid = '';
      piholeSidExpires = 0;
    }
  }

  const enabled = getEnabledTabs();
  if (!enabled.some((t) => t.id === config.activeTab)) {
    config.activeTab = enabled[0] ? enabled[0].id : 'network';
  }

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setBackgroundColor(config.theme.bgBar);
  }
  for (const view of viewMap.values()) {
    view.setBackgroundColor(config.theme.bgBar);
  }

  app.setLoginItemSettings({ openAtLogin: config.launchAtLogin });
  syncGlobalShortcut();
  syncTabReloadTimers();
  startUpdatePolling();
  saveConfig();

  for (const tab of config.tabs) {
    const nextUrl = normalizeUrl(tab.url);
    if (!tab.enabled && viewMap.has(tab.id)) {
      viewMap.get(tab.id).setVisible(false);
    } else if (tab.enabled && viewMap.has(tab.id)) {
      if (prevMap.get(tab.id) !== nextUrl) {
        loadTab(tab.id, true);
      } else {
        await applyTabCustomCss(tab.id, viewMap.get(tab.id));
      }
    }
  }

  if (enabled.some((t) => t.id === config.activeTab)) {
    loadTab(config.activeTab, false);
  }
  layoutViews();
  sendToShell('active-tab-changed', config.activeTab);
  sendToShell('zoom-changed', { key: config.activeTab, zoom: getTabZoom(config.activeTab) });
  pollAllStatuses();
  pollAllTelemetry();
  return { ...config };
});

ipcMain.handle('mark-setup-complete', () => {
  config.firstSetupCompleted = true;
  saveConfig();
  return true;
});

ipcMain.handle('save-profile', (event, rawName) => {
  const name = String(rawName || '').trim();
  if (!name) return { ok: false, error: 'Enter a profile name.' };
  config.profiles[name] = {
    tabs: JSON.parse(JSON.stringify(config.tabs)),
    theme: sanitizeTheme(config.theme),
    zoomLevels: { ...(config.zoomLevels || {}) }
  };
  saveConfig();
  toast(`Saved profile: ${name}`);
  return { ok: true, config: { ...config } };
});

ipcMain.handle('apply-profile', (event, rawName) => {
  const name = String(rawName || '').trim();
  const prof = config.profiles && config.profiles[name];
  if (!prof) return { ok: false, error: 'Profile not found.' };
  config.tabs = sanitizeTabs(prof.tabs);
  config.theme = sanitizeTheme(prof.theme);
  config.zoomLevels = prof.zoomLevels && typeof prof.zoomLevels === 'object' ? { ...prof.zoomLevels } : {};
  const enabled = getEnabledTabs();
  if (!enabled.some((t) => t.id === config.activeTab)) {
    config.activeTab = enabled[0] ? enabled[0].id : 'network';
  }
  syncTabReloadTimers();
  saveConfig();
  layoutViews();
  toast(`Applied profile: ${name}`);
  return { ok: true, config: { ...config } };
});

ipcMain.handle('delete-profile', (event, rawName) => {
  const name = String(rawName || '').trim();
  if (config.profiles && config.profiles[name]) {
    delete config.profiles[name];
    saveConfig();
    toast(`Deleted profile: ${name}`);
  }
  return { ok: true, config: { ...config } };
});

ipcMain.handle('check-for-updates', (event, customUrl) =>
  checkForUpdates(customUrl, { autoInstall: true })
);

ipcMain.handle('download-update', async (event, payload) => {
  const { url, version, sha256, autoRun } = payload || {};
  return downloadAndInstallUpdate({
    url,
    version,
    sha256,
    autoRun: Boolean(autoRun)
  });
});

ipcMain.handle('open-downloaded-file', async (event, filePath) => {
  if (!filePath || !fs.existsSync(filePath)) {
    return { ok: false, error: 'Installer file not found.' };
  }
  const errMsg = await shell.openPath(filePath);
  if (errMsg) {
    return { ok: false, error: errMsg };
  }
  setTimeout(() => {
    quitApp();
  }, 900);
  return { ok: true };
});

ipcMain.handle('export-config', () => {
  const payload = {
    tabs: config.tabs,
    theme: config.theme,
    zoomLevels: config.zoomLevels,
    statusDotsEnabled: config.statusDotsEnabled,
    telemetryEnabled: config.telemetryEnabled,
    globalShortcutEnabled: config.globalShortcutEnabled,
    minimizeToTray: config.minimizeToTray,
    autoCheckUpdates: config.autoCheckUpdates,
    autoInstallUpdates: config.autoInstallUpdates,
    updateUrl: config.updateUrl
  };
  const json = JSON.stringify(payload, null, 2);
  clipboard.writeText(json);
  toast('Config JSON copied to clipboard');
  return json;
});

ipcMain.handle('import-config', (event, rawJson) => {
  try {
    const parsed = JSON.parse(String(rawJson || ''));
    if (Array.isArray(parsed.tabs) && parsed.tabs.length) {
      config.tabs = sanitizeTabs(parsed.tabs);
    }
    if (parsed.theme) {
      config.theme = sanitizeTheme(parsed.theme);
    }
    if (parsed.zoomLevels && typeof parsed.zoomLevels === 'object') {
      config.zoomLevels = parsed.zoomLevels;
    }
    if (typeof parsed.updateUrl === 'string') {
      config.updateUrl = parsed.updateUrl.trim();
    }
    if (typeof parsed.autoCheckUpdates === 'boolean') {
      config.autoCheckUpdates = parsed.autoCheckUpdates;
    }
    if (typeof parsed.autoInstallUpdates === 'boolean') {
      config.autoInstallUpdates = parsed.autoInstallUpdates;
    }
    syncTabReloadTimers();
    startUpdatePolling();
    saveConfig();
    toast('Config imported');
    return { ok: true, config: { ...config } };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('sab-toggle-pause', () => toggleSabPause());

ipcMain.on('switch-tab', (event, tabId) => switchTab(tabId));
ipcMain.on('cycle-tab', (event, dir) => cycleTab(dir));
ipcMain.on('toggle-theater', (event, force) => {
  setTheaterMode(typeof force === 'boolean' ? force : !config.theaterMode);
});
ipcMain.on('zoom-action', (event, action) => adjustActiveZoom(action));
ipcMain.on('toggle-mute', (event, tabId) => toggleTabMute(tabId));
ipcMain.on('refresh-statuses', () => {
  pollAllStatuses();
  pollAllTelemetry();
});

ipcMain.handle('copy-active-url', () => {
  const view = viewMap.get(config.activeTab);
  const tab = getTabById(config.activeTab);
  const url = (view && view.webContents.getURL()) || (tab && normalizeUrl(tab.url)) || '';
  if (url) {
    clipboard.writeText(url);
    toast('URL copied to clipboard');
  }
  return url;
});

ipcMain.on('open-active-external', () => {
  const view = viewMap.get(config.activeTab);
  const tab = getTabById(config.activeTab);
  const url = (view && view.webContents.getURL()) || (tab && normalizeUrl(tab.url)) || '';
  if (url && /^https?:/i.test(url)) {
    shell.openExternal(url);
  }
});

ipcMain.on('nav-action', (event, action) => {
  const view = viewMap.get(config.activeTab);
  if (!view || !view.webContents || view.webContents.isDestroyed()) return;
  const wc = view.webContents;
  if (action === 'back' && wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
  if (action === 'forward' && wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward();
  if (action === 'reload') wc.reload();
  if (action === 'home') loadTab(config.activeTab, true);
});

ipcMain.on('set-modal-open', (event, isOpen) => {
  modalOpen = Boolean(isOpen);
  layoutViews();
});

ipcMain.on('open-pip', () => toggleProtectPip());

ipcMain.on('window-control', (event, action) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return;
  if (action === 'minimize') win.minimize();
  if (action === 'maximize') {
    win.isMaximized() ? win.unmaximize() : win.maximize();
  }
  if (action === 'close') win.close();
  if (action === 'quit') quitApp();
  if (action === 'toggle-pin') {
    const pinned = !win.isAlwaysOnTop();
    win.setAlwaysOnTop(pinned);
    win.webContents.send('pin-changed', pinned);
  }
});

ipcMain.handle('clear-session', async () => {
  const activeView = viewMap.get(config.activeTab);
  if (activeView && activeView.webContents && !activeView.webContents.isDestroyed()) {
    await activeView.webContents.session.clearStorageData();
    await activeView.webContents.session.clearCache();
    loadTab(config.activeTab, true);
    toast('Active tab cache cleared');
  }
  return true;
});

app.whenReady().then(() => {
  loadConfig();
  createMainWindow();
  createTray();
  syncGlobalShortcut();
});

app.on('will-quit', () => {
  isQuitting = true;
  globalShortcut.unregisterAll();
  clearAllTabReloadTimers();
  if (statusTimer) clearInterval(statusTimer);
  if (telemetryTimer) clearInterval(telemetryTimer);
  if (sabTimer) clearInterval(sabTimer);
  stopUpdatePolling();
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});