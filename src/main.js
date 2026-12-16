// === v1133-ssl-quiet-start ===
(() => {
  const { app: _v1133App } = require('electron');
  if (_v1133App && _v1133App.commandLine) {
    _v1133App.commandLine.appendSwitch('ignore-certificate-errors');
    _v1133App.commandLine.appendSwitch('log-level', '3');
  }
})();
// === v1133-ssl-quiet-end ===
// --- macOS .dmg update helper (avoids Squirrel signature verification on unsigned builds) ---
const _macHttps = require("https");
const _macFs = require("fs");
const _macPath = require("path");
const { shell: _macShell, app: _macApp } = require("electron");
function fetchLatestGithubRelease(owner = "minuzle", repo = "Mace-Command") {
  return new Promise((resolve, reject) => {
    const req = _macHttps.get(
      {
        hostname: "api.github.com",
        path: `/repos/${owner}/${repo}/releases/latest`,
        headers: {
          "User-Agent": "Mace-Command-Updater",
          "Accept": "application/vnd.github+json"
        }
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          _macHttps.get(res.headers.location, { headers: { "User-Agent": "Mace-Command-Updater" } }, (r2) => {
            let body = "";
            r2.on("data", (d) => (body += d));
            r2.on("end", () => {
              try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
            });
          }).on("error", reject);
          return;
        }
        let body = "";
        res.on("data", (d) => (body += d));
        res.on("end", () => {
          if (res.statusCode !== 200) {
            return reject(new Error(`GitHub release API returned HTTP ${res.statusCode}`));
          }
          try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
        });
      }
    );
    req.on("error", reject);
  });
}

async function downloadFileToPath(url, destPath) {
  const https = require('https');
  const http = require('http');
  const sendProgress = (receivedBytes, totalBytes, fallbackPct) => {
    if (typeof mainWindow !== 'undefined' && mainWindow && !mainWindow.isDestroyed()) {
      const pct = totalBytes > 0
        ? Math.min(99, Math.max(15, Math.round((receivedBytes / totalBytes) * 100)))
        : fallbackPct;
      mainWindow.webContents.send('download-progress', { percent: pct, receivedBytes, totalBytes });
    }
  };
  const requestOnce = (targetUrl, redirectsLeft = 5) => new Promise((resolve, reject) => {
    const client = targetUrl.startsWith('https:') ? https : http;
    const req = client.get(targetUrl, { headers: { 'User-Agent': 'Mace-Command-Updater' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirectsLeft > 0) {
        res.resume();
        const nextUrl = new URL(res.headers.location, targetUrl).toString();
        requestOnce(nextUrl, redirectsLeft - 1).then(resolve, reject);
        return;
      }
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error('HTTP ' + res.statusCode + ' downloading update'));
        return;
      }
      const totalBytes = parseInt(res.headers['content-length'] || '0', 10) || 0;
      let receivedBytes = 0;
      let lastTick = 0;
      const outStream = _macFs.createWriteStream(destPath);
      res.on('data', (chunk) => {
        receivedBytes += chunk.length;
        outStream.write(chunk);
        const now = Date.now();
        if (now - lastTick >= 120) {
          lastTick = now;
          sendProgress(receivedBytes, totalBytes, 50);
        }
      });
      res.on('end', () => {
        sendProgress(receivedBytes, totalBytes, 99);
        outStream.end(() => resolve());
      });
      res.on('error', (err) => {
        outStream.destroy();
        reject(err);
      });
      outStream.on('error', (err) => reject(err));
    });
    req.on('error', reject);
  });
  await requestOnce(url);
}

async function handleMacDmgUpdate({ downloadToDownloads = true, skipReveal = false } = {}) {
  const release = await fetchLatestGithubRelease("minuzle", "Mace-Command");
  const tagVersion = String(release.tag_name || "").replace(/^v/i, "");
  const currentVersion = _macApp.getVersion();

  const dmgAsset =
    (release.assets || []).find((a) => /arm64.*\.dmg$/i.test(a.name)) ||
    (release.assets || []).find((a) => /\.dmg$/i.test(a.name));

  const fallbackUrl = tagVersion
    ? `https://github.com/minuzle/Mace-Command/releases/download/${release.tag_name}/Mace.Command-${tagVersion}-arm64.dmg`
    : release.html_url;

  const dmgUrl = (dmgAsset && dmgAsset.browser_download_url) || fallbackUrl;
  const fileName = (dmgAsset && dmgAsset.name) || `Mace.Command-${tagVersion || "latest"}-arm64.dmg`;

  if (!downloadToDownloads) {
    await _macShell.openExternal(dmgUrl);
    return { version: tagVersion, url: dmgUrl, openedInBrowser: true };
  }

  const outPath = _macPath.join(_macApp.getPath("downloads"), fileName);
  await downloadFileToPath(dmgUrl, outPath);
  if (!skipReveal) { _macShell.showItemInFolder(outPath); }
  return { version: tagVersion, currentVersion, url: dmgUrl, filePath: outPath };
}
function launchMacDmgSelfUpdater(dmgPath) {
  const { spawn } = require("child_process");
  const os = require("os");
  const scriptPath = _macPath.join(os.tmpdir(), `mace-command-update-${Date.now()}.sh`);
  const mountDir = _macPath.join(os.tmpdir(), `mace-command-mnt-${Date.now()}`);
  const pid = process.pid;

  const sh = [
    "#!/bin/sh",
    `PID=${pid}`,
    `DMG="${dmgPath.replace(/"/g, '\\"')}"`,
    `MNT="${mountDir.replace(/"/g, '\\"')}"`,
    'for i in $(seq 1 60); do',
    '  kill -0 "$PID" 2>/dev/null || break',
    '  sleep 0.5',
    'done',
    'mkdir -p "$MNT"',
    'if hdiutil attach "$DMG" -nobrowse -quiet -mountpoint "$MNT"; then',
    '  if [ -d "$MNT/Mace Command.app" ]; then',
    '    rm -rf "/Applications/Mace Command.app"',
    '    ditto "$MNT/Mace Command.app" "/Applications/Mace Command.app"',
    '    xattr -cr "/Applications/Mace Command.app" 2>/dev/null || true',
    '  fi',
    '  hdiutil detach "$MNT" -quiet 2>/dev/null || diskutil eject "$MNT" >/dev/null 2>&1 || true',
    'fi',
    'rmdir "$MNT" 2>/dev/null || true',
    'open -a "/Applications/Mace Command.app"',
    'rm -f "$0"'
  ].join("\n") + "\n";

  _macFs.writeFileSync(scriptPath, sh, { mode: 0o755 });
  const child = spawn("/bin/sh", [scriptPath], { detached: true, stdio: "ignore" });
  child.unref();
}
// --- end macOS .dmg update helper ---

const {
  app,
  BrowserWindow,
  WebContentsView,
  ipcMain,
  Tray,
  Menu,
  nativeImage,
  globalShortcut,
  shell,
  clipboard,
  session,
  Notification,
  dialog,
  safeStorage,
  powerMonitor,
} = require('electron');
if (process.platform === 'darwin') {
  app.commandLine.appendSwitch('use-mock-keychain');
}
const path = require('path');
const fs = require('fs');
const http = require('http');
const https = require('https');
const crypto = require('crypto');

const CHROME_USER_AGENT = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome} Safari/537.36`;
app.userAgentFallback = CHROME_USER_AGENT;
if (process.platform === 'win32') {
  app.setAppUserModelId('MaceCommand.Desktop');
}

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
}

const CONFIG_PATH = path.join(app.getPath('userData'), 'unifi-config.json');
const PENDING_UPDATE_FILE = path.join(app.getPath('userData'), 'pending-update.json');
const DEFAULT_UPDATE_URL = 'https://github.com/minuzle/Mace-Command/releases/latest/download/latest.json';
const TOPBAR_HEIGHT = 44;
let currentTopbarHeight = TOPBAR_HEIGHT;
let currentSidebarWidth = 0;
let dakboardWindow = null;
const THEATER_STRIP_HEIGHT = 22;
const UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000;
const ENC_PREFIX = 'enc:';

const DEFAULT_TELEMETRY_STYLE = {
  custom: false,
  bg: '#f8fafc',
  text: '#0f172a',
  border: '#cbd5e1',
  dangerBg: '#f43f5e',
  fontSize: 10,
  radius: 5
};

const DEFAULT_THEME = {
  bgBar: '#141322',
  bgSurface: '#1d1b30',
  bgElevated: '#282542',
  border: '#3a365e',
  textPrimary: '#f4f3ff',
  textSecondary: '#9f9bc2',
  accent: '#7c3aed',
  accentHover: '#8b5cf6',
  online: '#22c55e',
  offline: '#f43f5e'
};

const DEFAULT_TABS = [
  { id: 'network', label: 'UniFi Network', url: 'https://fill.this.out.for.your.server/network', group: 'core', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'protect', label: 'UniFi Protect', url: 'https://fill.this.out.for.your.server/protect', group: 'core', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'unraid', label: 'unRAID', url: 'http://fill.this.out.for.your.server', group: 'core', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'plex', label: 'Plex', url: 'http://fill.this.out.for.your.server:32400/web', group: 'docker', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'sonarr', label: 'Sonarr', url: 'http://fill.this.out.for.your.server:8989', group: 'docker', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'radarr', label: 'Radarr', url: 'http://fill.this.out.for.your.server:7878', group: 'docker', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'sabnzbd', label: 'SABnzbd', url: 'http://fill.this.out.for.your.server:8080', group: 'docker', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'seerr', label: 'Seerr', url: 'http://fill.this.out.for.your.server:5055', group: 'docker', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'tautulli', label: 'Tautulli', url: 'http://fill.this.out.for.your.server:8181', group: 'docker', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'pihole', label: 'Pi-hole', url: 'http://fill.this.out.for.your.server/admin', group: 'docker', enabled: true, reloadSec: 0, customCss: '' },
  { id: 'nightscout', label: 'Nightscout', url: 'https://my.nightscoutpro.com/', group: 'health', enabled: false, reloadSec: 0, customCss: '' },
  { id: 'tidepool', label: 'Tidepool', url: 'https://app.tidepool.org/login', group: 'health', enabled: false, reloadSec: 0, customCss: '' }
];

const DEFAULT_TELEMETRY_PREFS = {
  network: { enabled: true, total: true, wifiWired: true, throughput: true, latency: false, gwStats: false, wanStatus: false, offlineDevices: false },
  protect: { enabled: true, onlineCount: true, offlineAlert: true, motion: false, storage: false },
  unraid: { enabled: true, arrayPct: true, dockers: true, memory: true, cpu: false, cpuTemp: false, driveTemp: false, vms: false, ups: false, uptime: false },
  plex: { enabled: true, streams: true, transcodes: false, libraries: false },
  sonarr: { enabled: true, queue: true, missing: true, upcoming: false, health: false, diskLow: false },
  radarr: { enabled: true, queue: true, missing: true, upcoming: false, health: false, diskLow: false },
  sabnzbd: { enabled: true, speed: true, sizeLeft: true, eta: false, queueCount: false, diskFree: false, showIdle: false },
  seerr: { enabled: true, pending: true, processing: false, approved: false, available: false, issues: false },
  tautulli: { enabled: true, streams: true, bandwidth: true, transcodes: true, directPlay: false, lanWan: false },
  pihole: { enabled: true, pct: true, blocked: true, domains: true, totalQueries: false, clients: false, blockingState: false },
  nightscout: { enabled: true, arrow: true, delta: true, iob: false, cob: false, age: false, battery: false, basal: false, low: 70, high: 250, staleMin: 15 },
  tidepool: { enabled: false, tir: true, avgBg: true, lastUpload: false }
};

function mergeTelemetryPrefs(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const key of Object.keys(DEFAULT_TELEMETRY_PREFS)) {
    out[key] = { ...DEFAULT_TELEMETRY_PREFS[key], ...(src[key] && typeof src[key] === 'object' ? src[key] : {}) };
  }
  return out;
}

const DEFAULT_CONFIG = {
  windowBounds: { width: 1440, height: 920 },
  isMaximized: false,
  theaterMode: false,
  splitMode: false,
  splitTab: 'protect',
  firstSetupCompleted: false,
  lastSeenReadmeVersion: '',
  updateUrl: DEFAULT_UPDATE_URL,
  nightscoutSiteUrl: '',
  dakboardUrl: '',
  icalUrl: '',
  calendars: [],
  agendaDays: 5,
  boschConfig: { clientId: '', clientSecret: '', refreshToken: '', haId: '', rinseAidLow: false },
  bambuPrinters: [],
  nestConfig: { projectId: '', clientId: '', clientSecret: '', refreshToken: '', deviceId: '' },
  ringConfig: { refreshToken: '' },
  sidebarPinned: true,
  sidebarAutoHide: true,
  autoCheckUpdates: true,
  autoInstallUpdates: true,
  minimizeToTray: true,
  launchAtLogin: false,
  globalShortcutEnabled: true,
  statusDotsEnabled: true,
  telemetryEnabled: true,
  notificationsEnabled: true,
  telemetryPrefs: mergeTelemetryPrefs({}),
  activeTab: 'network',
  theme: { ...DEFAULT_THEME },
  telemetryStyle: { ...DEFAULT_TELEMETRY_STYLE },
  profiles: {},
  tabZooms: {},
  apiKeys: {
    network: '',
    protect: '',
    unraid: '',
    plex: '',
    sabnzbd: '',
    tautulli: '',
    pihole: '',
    nightscout: '',
    sonarr: '',
    radarr: '',
    seerr: ''
  },
  tabs: DEFAULT_TABS
};

let mainWindow = null;
let pipWindow = null;
let tray = null;
let config = loadConfig();
let secretsReady = false;
const views = new Map();
const viewErrors = new Map();
const reloadTimers = new Map();
const injectedCssKeys = new Map();
let modalOpen = false;
let isQuitting = false;
let statusTimer = null;
let updateTimer = null;
let pendingUpdate = null;
let cachedPiholeSid = '';

const alertState = {
  initialized: false,
  offlineCams: new Set(),
  unraidHigh: false,
  seerrPending: 0,
  sabDownloading: false
};

if (gotTheLock) {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function isLocalOrConfiguredHost(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    if (!host) return false;
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.lan') ||
      !host.includes('.') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return true;
    }
    return (config.tabs || []).some((t) => {
      try {
        return new URL(t.url).hostname.toLowerCase() === host;
      } catch (_) {
        return false;
      }
    });
  } catch (_) {
    return false;
  }
}

app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
  if (isLocalOrConfiguredHost(url)) {
    event.preventDefault();
    callback(true);
  } else {
    callback(false);
  }
});

function canEncryptSecrets() {
  try {
    return Boolean(app && app.isReady && app.isReady() && safeStorage && typeof safeStorage.isEncryptionAvailable === 'function' && safeStorage.isEncryptionAvailable());
  } catch (_) {
    return false;
  }
}

function encryptSecret(plain) {
  const str = String(plain || '');
  if (!str) return '';
  if (str.startsWith(ENC_PREFIX)) return str;
  if (!canEncryptSecrets()) return str;
  try {
    return ENC_PREFIX + safeStorage.encryptString(str).toString('base64');
  } catch (_) {
    return str;
  }
}

function decryptSecret(stored) {
  const str = String(stored || '');
  if (!str) return '';
  if (!str.startsWith(ENC_PREFIX)) return str;
  try {
    if (!safeStorage || typeof safeStorage.decryptString !== 'function') return '';
    const buf = Buffer.from(str.slice(ENC_PREFIX.length), 'base64');
    return safeStorage.decryptString(buf);
  } catch (_) {
    return '';
  }
}

function initEncryptedApiKeys() {
  if (secretsReady) return;
  const keys = { ...DEFAULT_CONFIG.apiKeys, ...(config.apiKeys || {}) };
  let hadPlaintext = false;
  for (const k of Object.keys(keys)) {
    const val = String(keys[k] || '');
    if (!val) continue;
    if (val.startsWith(ENC_PREFIX)) {
      const dec = decryptSecret(val);
      if (dec) {
        keys[k] = dec;
      }
    } else {
      hadPlaintext = true;
    }
  }
  config.apiKeys = keys;
  secretsReady = true;
  if (hadPlaintext && canEncryptSecrets()) {
    saveConfig();
  }
}

function sendDesktopNotification(title, body, tabId, iconPath) {
  if (config.notificationsEnabled === false) return;
  try {
    if (!Notification.isSupported()) return;
    let iconObj = (typeof getToastIconPath === 'function' ? getToastIconPath() : '') || getAppIcon();
    if (iconPath && fs.existsSync(iconPath)) {
      iconObj = iconPath;
    }
    const notifOpts = (process.platform === 'win32' && typeof buildWindowsToastXml === 'function' && typeof iconObj === 'string' && iconObj)
      ? { toastXml: buildWindowsToastXml(title, body, iconObj) }
      : { title, body, icon: iconObj };
    const notif = new Notification(notifOpts);
    notif.on('click', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
      }
      if (tabId) switchToTab(tabId);
    });
    notif.show();
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
      const toastMsg = title && body ? `${title}: ${body}` : (body || title || '');
      if (toastMsg) {
        mainWindow.webContents.send('toast', toastMsg);
      }
    }
  } catch (_) {}
}

function formatSabSpeed(rawSpeed) {
  const s = String(rawSpeed || '').trim();
  if (!s) return '0 B/s';
  if (/\/s$/i.test(s)) return s;
  const m = s.match(/^([\d.]+)\s*([KMGTB]?)$/i);
  if (!m) return s;
  const num = m[1];
  const unit = m[2].toUpperCase();
  if (unit === 'K') return `${num} KB/s`;
  if (unit === 'M') return `${num} MB/s`;
  if (unit === 'G') return `${num} GB/s`;
  if (unit === 'T') return `${num} TB/s`;
  return `${num} B/s`;
}

function cleanMediaTitle(rawName) {
  return String(rawName || '')
    .replace(/\.[a-z0-9]{2,4}$/i, '')
    .replace(/[._]+/g, ' ')
    .replace(/\b(S\d{1,2}E\d{1,2}|Season\s*\d+|(19|20)\d{2}|2160p|1080p|720p|480p|4K|WEB-?DL|WEBRip|BluRay|BDRip|HDR|x264|x265|H\.?264|H\.?265|HEVC|REMUX|PROPER|REPACK|AMZN|NF|DSNP|ATVP).*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function downloadArtworkTemp(imageUrl, cacheKey) {
  return new Promise((resolve) => {
    try {
      const artDir = path.join(app.getPath('temp'), 'MaceCommandArtwork');
      fs.mkdirSync(artDir, { recursive: true });
      const safeKey = String(cacheKey || 'art').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60);
      const dest = path.join(artDir, `${safeKey}.jpg`);
      const parsed = new URL(imageUrl);
      const client = parsed.protocol === 'https:' ? https : http;
      const req = client.get(
        {
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
          path: `${parsed.pathname}${parsed.search}`,
          headers: { 'User-Agent': 'Mace-Command' },
          family: 4,
        rejectUnauthorized: false,
          timeout: 4000
        },
        (res) => {
          if (res.statusCode !== 200) {
            res.resume();
            return resolve(null);
          }
          const out = fs.createWriteStream(dest);
          res.pipe(out);
          out.on('finish', () => { out.close(); resolve(dest); });
          out.on('error', () => resolve(null));
        }
      );
      req.on('timeout', () => { req.destroy(); resolve(null); });
      req.on('error', () => resolve(null));
    } catch (_) {
      resolve(null);
    }
  });
}

async function notifySabCompletedWithArtwork(sabBase, sabKey, seerrTab, seerrKey) {
  let titleText = 'SABnzbd Complete';
  let bodyText = 'Your download queue has finished.';
  let iconPath = null;

  try {
    const hist = await httpGetJson(`${sabBase}/api?mode=history&limit=1&output=json&apikey=${encodeURIComponent(sabKey)}`, 3500);
    const slot = hist && hist.history && Array.isArray(hist.history.slots) ? hist.history.slots[0] : null;
    if (slot && slot.name) {
      const cleanName = cleanMediaTitle(slot.name) || slot.name;
      const sizeStr = slot.size ? ` (${slot.size})` : '';
      titleText = `Downloaded: ${cleanName}`;
      bodyText = `${slot.name}${sizeStr}`;

      if (seerrTab && seerrKey && cleanName) {
        try {
          const seerrBase = seerrTab.url.replace(/\/+$/, '');
          const searchRes = await httpGetJson(
            `${seerrBase}/api/v1/search?query=${encodeURIComponent(cleanName)}&page=1`,
            3500,
            { 'X-Api-Key': seerrKey }
          );
          const first = searchRes && Array.isArray(searchRes.results)
            ? searchRes.results.find((r) => r && r.posterPath)
            : null;
          if (first && first.posterPath) {
            const posterUrl = `https://image.tmdb.org/t/p/w185${first.posterPath}`;
            iconPath = await downloadArtworkTemp(posterUrl, first.id || cleanName);
          }
        } catch (_) {}
      }
    }
  } catch (_) {}

  sendDesktopNotification(titleText, bodyText, 'sabnzbd', iconPath);
}

function formatCompact(num) {
  const n = Number(num) || 0;
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(n));
}

function formatThroughputBps(bytesPerSec) {
  const bitsPerSec = (Number(bytesPerSec) || 0) * 8;
  if (bitsPerSec >= 1000000000) return `${(bitsPerSec / 1000000000).toFixed(1)} Gbps`;
  if (bitsPerSec >= 1000000) return `${(bitsPerSec / 1000000).toFixed(1)} Mbps`;
  if (bitsPerSec >= 1000) return `${Math.round(bitsPerSec / 1000)} Kbps`;
  return `${Math.round(bitsPerSec)} bps`;
}

function compareVersions(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

function savePendingUpdateState(info) {
  pendingUpdate = info || null;
  try {
    if (pendingUpdate) {
      fs.writeFileSync(PENDING_UPDATE_FILE, JSON.stringify(pendingUpdate, null, 2), 'utf8');
    } else if (fs.existsSync(PENDING_UPDATE_FILE)) {
      fs.unlinkSync(PENDING_UPDATE_FILE);
    }
  } catch (_) {}
}

async function waitForFileUnlock(filePath, maxWaitMs = 10000) {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    try {
      const fd = fs.openSync(filePath, 'r+');
      fs.closeSync(fd);
      return true;
    } catch (_) {
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  return false;
}

async function launchDownloadedInstaller(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return false;
  await waitForFileUnlock(filePath, 10000);
  const errMsg = await shell.openPath(filePath);
  if (!errMsg) {
    setTimeout(() => {
      isQuitting = true;
      app.quit();
    }, 300);
    return true;
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('toast', `Installer error: ${errMsg}`);
  }
  return false;
}

async function checkAndApplyQueuedUpdateOnStartup() {
  try {
    if (!fs.existsSync(PENDING_UPDATE_FILE)) return false;
    const saved = JSON.parse(fs.readFileSync(PENDING_UPDATE_FILE, 'utf8'));
    if (!saved || !saved.filePath || !fs.existsSync(saved.filePath)) {
      savePendingUpdateState(null);
      return false;
    }
    const currentVer = app.getVersion();
    const targetVer = String(saved.version || '');
    if (targetVer && compareVersions(targetVer, currentVer) > 0) {
      return await launchDownloadedInstaller(saved.filePath);
    }
    savePendingUpdateState(null);
    return false;
  } catch (_) {
    return false;
  }
}

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, 'utf8').replace(/^\uFEFF/, '');
      const parsed = JSON.parse(raw);
      const mergedTabs = Array.isArray(parsed.tabs) && parsed.tabs.length > 0
        ? parsed.tabs.map((t) => ({
            ...t,
            enabled: t.enabled !== false,
            reloadSec: Number(t.reloadSec) || 0,
            customCss: typeof t.customCss === 'string' ? t.customCss : ''
          }))
        : DEFAULT_TABS.map((t) => ({ ...t }));

      const merged = {
        ...DEFAULT_CONFIG,
        ...parsed,
        windowBounds: { ...DEFAULT_CONFIG.windowBounds, ...(parsed.windowBounds || {}) },
        theme: { ...DEFAULT_THEME, ...(parsed.theme || {}) },
        telemetryStyle: { ...DEFAULT_TELEMETRY_STYLE, ...(parsed.telemetryStyle || {}) },
        profiles: parsed.profiles && typeof parsed.profiles === 'object' ? parsed.profiles : {},
        tabZooms: parsed.tabZooms && typeof parsed.tabZooms === 'object' ? parsed.tabZooms : {},
        apiKeys: { ...DEFAULT_CONFIG.apiKeys, ...(parsed.apiKeys || {}) },
        telemetryPrefs: mergeTelemetryPrefs(parsed.telemetryPrefs),
        tabs: mergedTabs
      };
      if (!String(merged.updateUrl || '').trim()) {
        merged.updateUrl = DEFAULT_UPDATE_URL;
      }
      return merged;
    }
  } catch (_) {}
  return {
    ...DEFAULT_CONFIG,
    windowBounds: { ...DEFAULT_CONFIG.windowBounds },
    theme: { ...DEFAULT_THEME },
  telemetryStyle: { ...DEFAULT_TELEMETRY_STYLE },
    profiles: {},
    tabZooms: {},
    apiKeys: { ...DEFAULT_CONFIG.apiKeys },
    tabs: DEFAULT_TABS.map((t) => ({ ...t }))
  };
}

function saveConfig() {
  try {
    const toPersist = { ...config, apiKeys: { ...(config.apiKeys || {}) } };
    if (secretsReady && canEncryptSecrets()) {
      for (const k of Object.keys(toPersist.apiKeys)) {
        toPersist.apiKeys[k] = encryptSecret(toPersist.apiKeys[k]);
      }
    }
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(toPersist, null, 2), 'utf8');
  } catch (_) {}
}

function readReadmeText() {
  const candidates = [
    path.join(__dirname, '..', 'README.md'),
    path.join(process.resourcesPath || __dirname, 'README.md'),
    path.join(app.getAppPath(), 'README.md')
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        return fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
      }
    } catch (_) {}
  }
  return `# Mace Command\n\n## Current Version: v${app.getVersion()}`;
}

function getAppIcon() {
  const candidates = [
    path.join(__dirname, '..', 'assets', 'icon.ico'),
    path.join(process.resourcesPath || __dirname, 'assets', 'icon.ico'),
    path.join(app.getAppPath(), 'assets', 'icon.ico'),
    path.join(__dirname, '..', 'assets', 'icon.png')
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const img = nativeImage.createFromPath(p);
        if (!img.isEmpty()) return img;
      }
    } catch (_) {}
  }
  return nativeImage.createEmpty();
}

function applyLoginItemSetting() {
  try {
    // Only register/update Windows Startup in packaged builds (never dev node_modules\electron.exe)
    if (!app.isPackaged) return;
    app.setLoginItemSettings({
      openAtLogin: Boolean(config.launchAtLogin),
      path: process.execPath
    });
  } catch (_) {}
}

function getEnabledTabs() {
  return (config.tabs || []).filter((t) => t.enabled);
}

function getActiveTabObj() {
  const enabled = getEnabledTabs();
  if (!enabled.length) return null;
  return enabled.find((t) => t.id === config.activeTab) || enabled[0];
}

function getSplitTabObj() {
  if (!config.splitMode) return null;
  const enabled = getEnabledTabs();
  if (enabled.length < 2) return null;
  const active = getActiveTabObj();
  const activeId = active ? active.id : null;
  let candidate = enabled.find((t) => t.id === config.splitTab && t.id !== activeId);
  if (!candidate) {
    candidate = enabled.find((t) => t.id !== activeId) || null;
  }
  return candidate;
}

function getViewBounds() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return { x: 0, y: TOPBAR_HEIGHT, width: 1200, height: 700 };
  }
  const { width, height } = mainWindow.getContentBounds();
  const topOffset = config.theaterMode ? THEATER_STRIP_HEIGHT : currentTopbarHeight;
  const leftOffset = config.theaterMode ? 0 : currentSidebarWidth;
  return {
    x: leftOffset,
    y: topOffset,
    width: Math.max(0, width - leftOffset),
    height: Math.max(0, height - topOffset - (config.theaterMode ? 0 : 24) /* v1133FooterReserve */)
  };
}

function setViewHidden(view) {
  try {
    if (typeof view.setVisible === 'function') view.setVisible(false);
    view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.contentView && typeof mainWindow.contentView.removeChildView === 'function') {
      mainWindow.contentView.removeChildView(view);
    }
  } catch (_) {}
}

function setViewVisibleBounds(view, bounds) {
  try {
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.contentView && typeof mainWindow.contentView.addChildView === 'function') {
      const children = mainWindow.contentView.children || [];
      if (!children.includes(view)) mainWindow.contentView.addChildView(view);
    }
    if (typeof view.setVisible === 'function') view.setVisible(true);
    view.setBounds(bounds);
  } catch (_) {}
}

function ensureViewLoaded(tab) {
  if (!tab || !tab.enabled) return null;
  let view = views.get(tab.id);
  if (!view) {
    view = createViewForTab(tab);
  }
  return view;
}

function layoutViews() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const bounds = getViewBounds();
  const active = getActiveTabObj();
  const activeId = active ? active.id : null;
  const split = getSplitTabObj();
  const splitId = split ? split.id : null;

  if (!modalOpen && active && !viewErrors.get(activeId)) {
    ensureViewLoaded(active);
  }
  if (!modalOpen && split && !viewErrors.get(splitId)) {
    ensureViewLoaded(split);
  }

  const useSplit = Boolean(splitId && splitId !== activeId && !modalOpen && !viewErrors.get(activeId));
  const gap = 2;
  const splitRatio = Number.isFinite(Number(config.splitRatio)) ? Math.min(0.75, Math.max(0.25, Number(config.splitRatio))) : 0.5;
  const leftW = useSplit ? Math.floor((bounds.width - gap) * splitRatio) : bounds.width;
  const rightW = useSplit ? Math.max(0, bounds.width - leftW - gap) : 0;

  for (const [id, view] of views.entries()) {
    if (modalOpen || viewErrors.get(id)) {
      setViewHidden(view);
      continue;
    }
    if (id === activeId) {
      setViewVisibleBounds(view, { x: bounds.x, y: bounds.y, width: leftW, height: bounds.height });
    } else if (useSplit && id === splitId) {
      setViewVisibleBounds(view, { x: bounds.x + leftW + gap, y: bounds.y, width: rightW, height: bounds.height });
    } else {
      setViewHidden(view);
    }
  }
}

function sendSplitState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const split = getSplitTabObj();
  mainWindow.webContents.send('split-state-changed', {
    splitMode: Boolean(config.splitMode && split),
    splitTab: split ? split.id : (config.splitTab || '')
  });
}

function sendViewState(id, extra = {}) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const view = views.get(id);
  const wc = view ? view.webContents : null;
  mainWindow.webContents.send('view-state', {
    key: id,
    canGoBack: wc ? wc.canGoBack() : false,
    canGoForward: wc ? wc.canGoForward() : false,
    error: viewErrors.get(id) || null,
    ...extra
  });
}

function applyTabCss(id, cssText) {
  const view = views.get(id);
  if (!view || view.webContents.isDestroyed()) return;
  const prevKey = injectedCssKeys.get(id);
  if (prevKey) {
    view.webContents.removeInsertedCSS(prevKey).catch(() => {});
    injectedCssKeys.delete(id);
  }
  const clean = String(cssText || '').trim();
  if (clean) {
    view.webContents.insertCSS(clean).then((key) => {
      injectedCssKeys.set(id, key);
    }).catch(() => {});
  }
}

function setupReloadTimer(tab) {
  const existing = reloadTimers.get(tab.id);
  if (existing) {
    clearInterval(existing);
    reloadTimers.delete(tab.id);
  }
  const sec = Number(tab.reloadSec) || 0;
  if (sec > 0 && tab.enabled) {
    const handle = setInterval(() => {
      const view = views.get(tab.id);
      if (view && !view.webContents.isDestroyed() && !view.webContents.isLoading()) {
        view.webContents.reload();
      }
    }, sec * 1000);
    reloadTimers.set(tab.id, handle);
  }
}

function createViewForTab(tab) {
  const view = new WebContentsView({
    webPreferences: {
      partition: `persist:${tab.id}`,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  try {
    view.setBackgroundColor(config.theme.bgBar || '#141322');
  } catch (_) {}

  view.webContents.setUserAgent(CHROME_USER_AGENT);
  const savedZoom = Number(config.tabZooms[tab.id]) || 1;
  view.webContents.setZoomFactor(savedZoom);

  view.webContents.on('context-menu', (_, params) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const menuItems = [];
    if (params.linkURL) {
      menuItems.push(
        { label: 'Open Link in Default Browser', click: () => shell.openExternal(params.linkURL) },
        { label: 'Copy Link Address', click: () => clipboard.writeText(params.linkURL) },
        { type: 'separator' }
      );
    }
    if (params.isEditable) {
      menuItems.push(
        { role: 'cut', enabled: params.editFlags.canCut },
        { role: 'copy', enabled: params.editFlags.canCopy },
        { role: 'paste', enabled: params.editFlags.canPaste },
        { role: 'selectAll', enabled: params.editFlags.canSelectAll },
        { type: 'separator' }
      );
    } else if (params.selectionText && params.selectionText.trim()) {
      menuItems.push(
        { role: 'copy' },
        { type: 'separator' }
      );
    }
    menuItems.push(
      { label: 'Back', enabled: view.webContents.canGoBack(), click: () => view.webContents.goBack() },
      { label: 'Forward', enabled: view.webContents.canGoForward(), click: () => view.webContents.goForward() },
      { label: 'Reload Tab', click: () => view.webContents.reload() },
      { type: 'separator' },
      {
        label: 'Copy Page URL',
        click: () => {
          const u = view.webContents.getURL() || tab.url;
          if (u) {
            clipboard.writeText(u);
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('toast', 'Copied current URL');
            }
          }
        }
      }
    );
    Menu.buildFromTemplate(menuItems).popup({ window: mainWindow });
  });

  view.webContents.on('did-start-loading', () => {
    sendViewState(tab.id, { loading: true });
  });

  view.webContents.on('did-stop-loading', () => {
    sendViewState(tab.id, { loading: false });
    applyTabCss(tab.id, tab.customCss);
  });

  view.webContents.on('did-finish-load', () => {
    viewErrors.delete(tab.id);
    sendViewState(tab.id, { loading: false, error: null });
    applyTabCss(tab.id, tab.customCss);
  });

  view.webContents.on('did-fail-load', (_, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    viewErrors.set(tab.id, {
      code: errorCode,
      description: errorDescription || 'Connection failed',
      url: validatedURL || tab.url
    });
    sendViewState(tab.id, { loading: false });
    layoutViews();
  });

  view.webContents.on('media-started-playing', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('audio-state', {
        key: tab.id,
        playing: true,
        muted: view.webContents.isAudioMuted()
      });
    }
  });

  view.webContents.on('media-paused', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('audio-state', {
        key: tab.id,
        playing: false,
        muted: view.webContents.isAudioMuted()
      });
    }
  });

  view.webContents.setWindowOpenHandler(({ url }) => {
    // v1114-in-tab-health-links
    if (url && /^https?:\/\/([^/]+\.)?(nightscoutpro\.com|tidepool\.org)\b/i.test(url)) {
      try { view.webContents.loadURL(url); } catch (_) {}
      return { action: 'deny' };
    }
    const isAuthOrLocalPopup =
      !url ||
      url === 'about:blank' ||
      /plex\.tv/i.test(url) ||
      /oauth|auth|login|signin|sso|account/i.test(url) ||
      /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.|[a-z0-9-]+(?:\.local)?(?::\d+)?(?:\/|$))/i.test(url);

    if (isAuthOrLocalPopup) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 540,
          height: 720,
          autoHideMenuBar: true,
          icon: getAppIcon(),
          webPreferences: {
            partition: `persist:${tab.id}`,
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
          }
        }
      };
    }

    if (url && /^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  view.webContents.on('did-create-window', (childWin) => {
    childWin.webContents.setUserAgent(CHROME_USER_AGENT);
  });

  views.set(tab.id, view);
  injectWatermarkIntoView(view);
  mainWindow.contentView.addChildView(view);
  setupReloadTimer(tab);

  if (tab.url) {
    view.webContents.loadURL(tab.url, { userAgent: CHROME_USER_AGENT }).catch(() => {});
  }
  return view;
}

function destroyView(id, view) {
  try { mainWindow.contentView.removeChildView(view); } catch (_) {}
  try {
    if (!view.webContents.isDestroyed()) {
      if (typeof view.webContents.close === 'function') view.webContents.close();
      else if (typeof view.webContents.destroy === 'function') view.webContents.destroy();
    }
  } catch (_) {}
  views.delete(id);
  viewErrors.delete(id);
  const t = reloadTimers.get(id);
  if (t) { clearInterval(t); reloadTimers.delete(id); }
}

function ensureAllConfiguredViews() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const desiredIds = new Set((config.tabs || []).map((t) => t.id));

  for (const [id, view] of views.entries()) {
    if (!desiredIds.has(id)) {
      destroyView(id, view);
    }
  }

  // Update already-loaded views only (lazy-load inactive tabs on demand)
  for (const tab of config.tabs || []) {
    const existing = views.get(tab.id);
    if (!tab.enabled) {
      if (existing) setViewHidden(existing);
      const t = reloadTimers.get(tab.id);
      if (t) { clearInterval(t); reloadTimers.delete(tab.id); }
      continue;
    }

    if (existing) {
      try { existing.setBackgroundColor(config.theme.bgBar || '#141322'); } catch (_) {}
      existing.webContents.setUserAgent(CHROME_USER_AGENT);
      setupReloadTimer(tab);
      const currentUrl = existing.webContents.getURL();
      if (tab.url && currentUrl && currentUrl !== tab.url && !currentUrl.startsWith(tab.url)) {
        existing.webContents.loadURL(tab.url, { userAgent: CHROME_USER_AGENT }).catch(() => {});
      }
      applyTabCss(tab.id, tab.customCss);
    }
  }

  const active = getActiveTabObj();
  if (active && (!config.activeTab || config.activeTab !== active.id)) {
    config.activeTab = active.id;
    saveConfig();
  }
  layoutViews();
  sendSplitState();
}

function switchToTab(id) {
  const tab = getEnabledTabs().find((t) => t.id === id);
  if (!tab) return;
  const prevActive = config.activeTab;
  config.activeTab = tab.id;
  if (config.splitMode && config.splitTab === tab.id && prevActive && prevActive !== tab.id) {
    config.splitTab = prevActive;
  }
  saveConfig();
  ensureViewLoaded(tab);
  layoutViews();
  sendViewState(tab.id);
  sendSplitState();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('active-tab-changed', tab.id);
    mainWindow.webContents.send('zoom-changed', {
      key: tab.id,
      zoom: Number(config.tabZooms[tab.id]) || 1
    });
  }
}

function cycleTab(dir = 1) {
  const enabled = getEnabledTabs();
  if (!enabled.length) return;
  const idx = enabled.findIndex((t) => t.id === config.activeTab);
  const nextIdx = idx === -1 ? 0 : (idx + dir + enabled.length) % enabled.length;
  switchToTab(enabled[nextIdx].id);
}

function openProtectPip() {
  const protectTab = (config.tabs || []).find((t) => t.id === 'protect') || getActiveTabObj();
  if (!protectTab || !protectTab.url) return;

  if (pipWindow && !pipWindow.isDestroyed()) {
    pipWindow.focus();
    return;
  }

  pipWindow = new BrowserWindow({
    width: 560,
    height: 360,
    alwaysOnTop: true,
    autoHideMenuBar: true,
    frame: true,
    icon: getAppIcon(),
    title: `${protectTab.label} — PiP`
  });
  pipWindow.webContents.setUserAgent(CHROME_USER_AGENT);
  pipWindow.loadURL(protectTab.url, { userAgent: CHROME_USER_AGENT }).catch(() => {});
  pipWindow.on('closed', () => {
    pipWindow = null;
  });
}

function httpGetJson(rawUrl, timeoutMs = 8000, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch (err) {
      return reject(err);
    }
    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.get(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        headers: { 'User-Agent': 'Mace-Command-Updater', ...extraHeaders },
        family: 4,
        rejectUnauthorized: false,
        timeout: timeoutMs
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          const nextUrl = new URL(res.headers.location, rawUrl).toString();
          res.resume();
          return resolve(httpGetJson(nextUrl, timeoutMs, extraHeaders));
        }
        let body = '';
        res.on('data', (chunk) => { body += chunk.toString('utf8'); });
        res.on('end', () => {
          if (res.statusCode && res.statusCode >= 400) {
            return reject(new Error(`HTTP ${res.statusCode}`));
          }
          try {
            resolve(JSON.parse(body));
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on('timeout', () => { req.destroy(); reject(new Error('Request timed out')); });
    req.on('error', reject);
  });
}

function httpPostJson(rawUrl, payload, timeoutMs = 3500, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch (err) {
      return reject(err);
    }
    const bodyStr = JSON.stringify(payload || {});
    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(bodyStr),
          'User-Agent': 'Mace-Command',
          ...extraHeaders
        },
        family: 4,
        rejectUnauthorized: false,
        timeout: timeoutMs
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => { body += chunk.toString('utf8'); });
        res.on('end', () => {
          if (res.statusCode && res.statusCode >= 400) {
            return reject(new Error(`HTTP ${res.statusCode}`));
          }
          try {
            resolve(JSON.parse(body));
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on('timeout', () => { req.destroy(); reject(new Error('Request timed out')); });
    req.on('error', reject);
    req.write(bodyStr);
    req.end();
  });
}

function downloadFileWithHash(rawUrl, destPath, onProgress) {
  return new Promise((resolve, reject) => {
    function startRequest(targetUrl, redirects = 0) {
      if (redirects > 6) return reject(new Error('Too many redirects'));
      let parsed;
      try {
        parsed = new URL(targetUrl);
      } catch (err) {
        return reject(err);
      }
      const client = parsed.protocol === 'https:' ? https : http;
      const req = client.get(
        {
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
          path: `${parsed.pathname}${parsed.search}`,
          headers: { 'User-Agent': 'Mace-Command-Updater' },
          family: 4,
        rejectUnauthorized: false,
          timeout: 30000
        },
        (res) => {
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            const nextUrl = new URL(res.headers.location, targetUrl).toString();
            res.resume();
            return startRequest(nextUrl, redirects + 1);
          }
          if (res.statusCode && res.statusCode >= 400) {
            res.resume();
            return reject(new Error(`Download failed with HTTP ${res.statusCode}`));
          }
          const totalBytes = Number(res.headers['content-length'] || 0);
          let receivedBytes = 0;
          const hash = crypto.createHash('sha256');
          fs.mkdirSync(path.dirname(destPath), { recursive: true });
          const out = fs.createWriteStream(destPath);

          res.on('data', (chunk) => {
            receivedBytes += chunk.length;
            hash.update(chunk);
            out.write(chunk);
            const percent = totalBytes > 0
              ? Math.min(100, Math.round((receivedBytes / totalBytes) * 100))
              : 0;
            if (onProgress) {
              onProgress({
                percent,
                receivedBytes,
                totalBytes
              });
            }
          });

          out.on('close', () => {
            resolve({ filePath: destPath, sha256: hash.digest('hex') });
          });

          res.on('end', () => {
            out.end();
          });

          res.on('error', (err) => {
            out.destroy();
            reject(err);
          });
        }
      );
      req.on('timeout', () => { req.destroy(); reject(new Error('Download timed out')); });
      req.on('error', reject);
    }
    startRequest(rawUrl);
  });
}

async function performDownloadUpdate({ url, version, sha256, autoRun = false }) {
  if (process.platform === 'darwin') {
    try {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('download-progress', { percent: 15, receivedBytes: 0, totalBytes: 0 });
      }
      const macRes = await handleMacDmgUpdate({ downloadToDownloads: true, skipReveal: Boolean(autoRun) });
      if (autoRun && macRes && macRes.filePath) {
        launchMacDmgSelfUpdater(macRes.filePath);
        setTimeout(() => { isQuitting = true; app.quit(); }, 400);
        return { ok: true, filePath: macRes.filePath, version: macRes.version || version || app.getVersion(), downloaded: true, launched: true };
      }
      const verLabel = macRes.version || version || app.getVersion();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('download-progress', { percent: 100, receivedBytes: 1, totalBytes: 1 });
      }
      const promptPayload = {
        ok: true,
        updateAvailable: true,
        downloaded: true,
        currentVersion: app.getVersion(),
        latestVersion: verLabel,
        filePath: macRes.filePath
      };
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('update-downloaded', promptPayload);
        mainWindow.webContents.send('toast', `Downloaded Mace Command v${verLabel} (.dmg) to Downloads`);
      }
      return promptPayload;
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'macOS .dmg download failed.' };
    }
  }
  if (!url || !/^https?:\/\//i.test(url)) {
    return { ok: false, error: 'Invalid installer download URL.' };
  }
  const safeVer = String(version || 'latest').replace(/[^a-zA-Z0-9._-]/g, '_');
  const updatesDir = path.join(app.getPath('temp'), 'MaceCommandUpdates');
  const fileName = `Mace-Command-Setup-${safeVer}.exe`;
  const destPath = path.join(updatesDir, fileName);

  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('download-progress', { percent: 0, receivedBytes: 0, totalBytes: 0 });
    }

    const result = await downloadFileWithHash(url, destPath, (prog) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('download-progress', prog);
      }
    });

    if (sha256 && String(sha256).trim()) {
      const expected = String(sha256).trim().toLowerCase();
      if (result.sha256.toLowerCase() !== expected) {
        try { fs.unlinkSync(destPath); } catch (_) {}
        return { ok: false, error: 'SHA-256 checksum mismatch. Update aborted.' };
      }
    }

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('download-progress', { percent: 100, receivedBytes: 1, totalBytes: 1 });
    }

    const verLabel = version || app.getVersion();
    savePendingUpdateState({
      filePath: destPath,
      version: verLabel,
      sha256: result.sha256
    });

    if (autoRun) {
      const launched = await launchDownloadedInstaller(destPath);
      if (!launched) return { ok: false, error: 'Downloaded, but Windows blocked launching the installer. Click Apply again.' };
      return { ok: true, filePath: destPath, version: verLabel, downloaded: true, launched: true };
    }

    const promptPayload = {
      ok: true,
      updateAvailable: true,
      downloaded: true,
      currentVersion: app.getVersion(),
      latestVersion: verLabel,
      filePath: destPath
    };
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('update-downloaded', promptPayload);
    }

    return promptPayload;
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Update download failed.' };
  }
}

async function performUpdateCheck(overrideUrl, { interactive = false } = {}) {
  const targetUrl = String(overrideUrl || config.updateUrl || '').trim();
  const currentVersion = app.getVersion();
  if (!targetUrl) {
    return { ok: false, error: 'No update manifest URL configured.', currentVersion };
  }
  try {
    const bustSep = targetUrl.includes('?') ? '&' : '?';
    const bustedUrl = `${targetUrl}${bustSep}t=${Date.now()}`;
    const fetchTextFollow = (urlStr, depth = 0) => new Promise((resolve, reject) => {
      if (depth > 5) return reject(new Error('Too many redirects'));
      const parsed = new URL(urlStr);
      const client = parsed.protocol === 'https:' ? https : http;
      const req = client.get({
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        headers: { 'User-Agent': 'Mace-Command-Updater', 'Cache-Control': 'no-cache' },
        family: 4,
        rejectUnauthorized: false,
        timeout: 8000
      }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          const nextUrl = new URL(res.headers.location, urlStr).toString();
          return resolve(fetchTextFollow(nextUrl, depth + 1));
        }
        if (res.statusCode && res.statusCode >= 400) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        let d = '';
        res.on('data', (c) => { d += c.toString('utf8'); });
        res.on('end', () => resolve(d));
      });
      req.on('timeout', () => { req.destroy(); reject(new Error('Request timed out')); });
      req.on('error', reject);
    });

    let manifest = null;
    try {
      manifest = await httpGetJson(bustedUrl);
    } catch (jsonErr) {
      if (process.platform === 'darwin') {
        const ymlUrl = bustedUrl.replace(/latest\.json(\?.*)?$/i, 'latest-mac.yml$1');
        const ymlText = await fetchTextFollow(ymlUrl);
        const verMatch = String(ymlText || '').match(/^version:\s*["']?([^"'\r\n]+)["']?/m);
        if (verMatch && verMatch[1]) {
          manifest = { version: verMatch[1].trim(), notes: `Mace Command v${verMatch[1].trim()}` };
        }
      }
      if (!manifest) throw jsonErr;
    }
    const latestVersion = String(manifest.version || manifest.tag_name || '').replace(/^v/i, '').trim();
    let downloadUrl = String(manifest.url || manifest.downloadUrl || manifest.browser_download_url || '').trim();
    if (process.platform === 'darwin' && latestVersion) {
      const darwinDmgUrl = `https://github.com/minuzle/Mace-Command/releases/download/v${latestVersion}/Mace.Command-${latestVersion}-arm64.dmg`;
      if (!downloadUrl || !/\.dmg(\?|$)/i.test(downloadUrl)) {
        downloadUrl = darwinDmgUrl;
      }
    }
    const sha256 = String(manifest.sha256 || '').trim();
    const notes = String(manifest.notes || manifest.body || '').trim();

    if (!latestVersion) {
      return { ok: false, error: 'Manifest missing version field.', currentVersion };
    }

    const updateAvailable = compareVersions(latestVersion, currentVersion) > 0;
    if (!updateAvailable && interactive) {
      await dialog.showMessageBox(mainWindow || undefined, {
        type: 'info',
        title: 'Mace Command Updates',
        message: 'You are already on the most current version',
        detail: `Mace Command v${currentVersion} is up to date.`,
        buttons: ['OK']
      });
    }
    const info = {
      ok: true,
      updateAvailable,
      currentVersion,
      latestVersion,
      downloadUrl,
      sha256,
      notes
    };

    if (updateAvailable && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('update-available', info);
    }

    if (!updateAvailable && interactive && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('toast', `Up to date (v${currentVersion})`);
    }
    return info;
  } catch (err) {
    return {
      ok: false,
      error: err && err.message ? err.message : 'Failed to fetch update manifest.',
      currentVersion
    };
  }
}

function probeTabUrl(rawUrl, timeoutMs = 2500) {
  return new Promise((resolve) => {
    const start = Date.now();
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch (_) {
      return resolve({ status: 'offline', latencyMs: null });
    }
    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.get(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        family: 4,
        rejectUnauthorized: false,
        timeout: timeoutMs
      },
      (res) => {
        res.resume();
        resolve({ status: 'online', latencyMs: Date.now() - start });
      }
    );
    req.on('timeout', () => { req.destroy(); resolve({ status: 'offline', latencyMs: null }); });
    req.on('error', () => resolve({ status: 'offline', latencyMs: null }));
  });
}

async function togglePiholeBlocking(seconds) {
  const piholeTab = (config.tabs || []).find((t) => t.id === 'pihole');
  if (!piholeTab || !piholeTab.url) return;
  const key = (config.apiKeys && config.apiKeys.pihole) || '';
  const sec = Number(seconds) || 0;
  const enable = sec <= 0;
  let success = false;

  try {
    const origin = new URL(piholeTab.url).origin;
    const payload = enable ? { blocking: true } : { blocking: false, timer: sec };

    // 1. Pi-hole v6 via password / app password
    if (key && !success) {
      try {
        const auth = await httpPostJson(`${origin}/api/auth`, { password: key }, 3000);
        const sid = auth && auth.session && auth.session.sid;
        if (sid) {
          await httpPostJson(`${origin}/api/dns/blocking`, payload, 3000, { 'X-FTL-SID': sid });
          success = true;
        }
      } catch (_) {}
    }

    // 2. Pi-hole v6 via logged-in tab session
    if (!success) {
      try {
        const piSes = session.fromPartition(`persist:${piholeTab.id}`);
        const resp = await piSes.fetch(`${origin}/api/dns/blocking`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload)
        });
        if (resp && resp.ok) success = true;
      } catch (_) {}
    }

    // 3. Pi-hole v5 fallback
    if (key && !success) {
      try {
        const qs = enable ? `enable&auth=${encodeURIComponent(key)}` : `disable=${sec}&auth=${encodeURIComponent(key)}`;
        await httpGetJson(`${origin}/admin/api.php?${qs}`, 3000);
        success = true;
      } catch (_) {}
    }
  } catch (_) {}

  if (mainWindow && !mainWindow.isDestroyed()) {
    if (success) {
      const msg = enable ? 'Pi-hole blocking enabled' : `Pi-hole paused for ${Math.round(sec / 60)} min`;
      mainWindow.webContents.send('toast', msg);
    } else {
      mainWindow.webContents.send('toast', 'Pi-hole action failed (check Pi-hole password in Settings)');
    }
  }
  pollStatusesAndTelemetry();
}

async function pollStatusesAndTelemetry() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const _nowPoll = Date.now();
  if (global.__maceLastStatusPoll && (_nowPoll - global.__maceLastStatusPoll) < 3000) return;
  global.__maceLastStatusPoll = _nowPoll;
  const enabled = getEnabledTabs();

  if (config.statusDotsEnabled !== false) {
    const statusMap = {};
    await Promise.all(
      enabled.map(async (t) => {
        const probe = await probeTabUrl(t.url);
        statusMap[t.id] = probe;
        if (!global.__maceLastHealthState) global.__maceLastHealthState = new Map();
        const isUp = Boolean(probe && probe.status === 'online');
        const prevUp = global.__maceLastHealthState.get(t.id);
        global.__maceLastHealthState.set(t.id, isUp);
        if (prevUp === true && !isUp && typeof sendDesktopNotification === 'function') {
          sendDesktopNotification(`${t.label} Offline`, `Service stopped responding (${t.url})`, t.id);
        } else if (prevUp === false && isUp && typeof sendDesktopNotification === 'function') {
          sendDesktopNotification(`${t.label} Recovered`, `Back online (${probe.latencyMs || 0}ms)`, t.id);
        }
      })
    );
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('tab-statuses', statusMap);
  } else {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('tab-statuses', {});
  }

  if (config.telemetryEnabled !== false) {
    const telemetryMap = {};
    const keys = config.apiKeys || {};
    const prefs = mergeTelemetryPrefs(config.telemetryPrefs);
    const tasks = [];

    // 1. UniFi Network: Total clients, Wi-Fi / Wired split, WAN throughput
    const netTab = enabled.find((t) => t.id === 'network');
    if (netTab && prefs.network.enabled) {
      tasks.push((async () => {
        try {
          const p = prefs.network;
          const origin = new URL(netTab.url).origin;
          let totalCount = null;
          let wifiCount = null;
          let wiredCount = null;
          let throughputBps = null;

          // Session cookie /stat/health (gives Wi-Fi, Wired, and live WAN throughput)
          try {
            const netSes = session.fromPartition(`persist:${netTab.id}`);
            const resp = await netSes.fetch(`${origin}/proxy/network/api/s/default/stat/health`, {
              headers: { Accept: 'application/json' }
            });
            if (resp && resp.ok) {
              const healthRes = await resp.json();
              const subs = Array.isArray(healthRes && healthRes.data) ? healthRes.data : [];
              const wan = subs.find((s) => s.subsystem === 'wan');
              if (wan) {
                const rx = Number(wan['rx_bytes-r']) || 0;
                const tx = Number(wan['tx_bytes-r']) || 0;
                throughputBps = rx + tx;
              }
              const wlan = subs.find((s) => s.subsystem === 'wlan');
              const lan = subs.find((s) => s.subsystem === 'lan');
              if (wlan || lan) {
                wifiCount = Number(wlan && wlan.num_user) || 0;
                wiredCount = Number(lan && lan.num_user) || 0;
                totalCount = wifiCount + wiredCount;
              }
            }
          } catch (_) {}

          // API-key /stat/health fallback (pulls live WAN throughput even without an active browser session)
          if (throughputBps === null && keys.network) {
            try {
              const healthRes = await httpGetJson(`${origin}/proxy/network/api/s/default/stat/health`, 3500, {
                'X-API-KEY': keys.network,
                Accept: 'application/json'
              });
              const subs = Array.isArray(healthRes && healthRes.data) ? healthRes.data : [];
              const wan = subs.find((s) => s && (s.subsystem === 'wan' || s.subsystem === 'www'));
              if (wan) {
                const rx = Number(wan['rx_bytes-r']) || 0;
                const tx = Number(wan['tx_bytes-r']) || 0;
                throughputBps = rx + tx;
              }
              if (totalCount === null || wifiCount === null) {
                const wlan = subs.find((s) => s && s.subsystem === 'wlan');
                const lan = subs.find((s) => s && s.subsystem === 'lan');
                if (wlan || lan) {
                  wifiCount = Number(wlan && wlan.num_user) || 0;
                  wiredCount = Number(lan && lan.num_user) || 0;
                  totalCount = wifiCount + wiredCount;
                }
              }
            } catch (_) {}
          }

          // Integration API fallback (fetches client list so Wi-Fi vs Wired counts work even without browser login)
          if ((totalCount === null || wifiCount === null) && keys.network) {
            try {
              const headers = { 'X-API-KEY': keys.network, Accept: 'application/json' };
              const sitesRes = await httpGetJson(`${origin}/proxy/network/integration/v1/sites`, 3500, headers);
              const sites = Array.isArray(sitesRes && sitesRes.data) ? sitesRes.data : [];
              const siteId = sites[0] && sites[0].id;
              if (siteId) {
                const clientsRes = await httpGetJson(`${origin}/proxy/network/integration/v1/sites/${siteId}/clients?limit=500`, 4000, headers);
                const list = Array.isArray(clientsRes && clientsRes.data) ? clientsRes.data : [];
                let w = 0;
                let l = 0;
                for (const c of list) {
                  const typ = String(c.type || '').toUpperCase();
                  if (typ === 'WIRELESS' || c.isWired === false) w++;
                  else if (typ === 'WIRED' || c.isWired === true) l++;
                }
                if (list.length > 0 && (w > 0 || l > 0)) {
                  wifiCount = w;
                  wiredCount = l;
                }
                if (typeof clientsRes.totalCount === 'number') {
                  totalCount = clientsRes.totalCount;
                } else if (list.length > 0) {
                  totalCount = list.length;
                }
              }
            } catch (_) {}
          }

          const parts = [];
          if (p.wifiWired && wifiCount !== null && wiredCount !== null) {
            parts.push(p.total && totalCount !== null ? `${totalCount} Clients (${wifiCount}W/${wiredCount}L)` : `${wifiCount}W/${wiredCount}L`);
          } else if (p.total && totalCount !== null) {
            parts.push(`${totalCount} Clients`);
          }
          if (p.throughput && throughputBps !== null) {
            parts.push(formatThroughputBps(throughputBps));
          }

          if (parts.length) {
            const tipParts = [];
            if (totalCount !== null) tipParts.push(`${totalCount} clients`);
            if (wifiCount !== null && wiredCount !== null) tipParts.push(`${wifiCount} Wi-Fi, ${wiredCount} Wired`);
            if (throughputBps !== null) tipParts.push(`WAN ${formatThroughputBps(throughputBps)}`);
            telemetryMap.network = {
              text: parts.join(' \u2022 '),
              tone: 'normal',
              tooltip: `UniFi Network: ${tipParts.join(' | ')}`
            };
          }
        } catch (_) {}
      })());
    }

    // 2. UniFi Protect: Online/Total cameras + Offline camera alerts
    const protectTab = enabled.find((t) => t.id === 'protect');
    if (protectTab && prefs.protect.enabled && keys.protect) {
      tasks.push((async () => {
        try {
          const p = prefs.protect;
          const origin = new URL(protectTab.url).origin;
          const headers = { 'X-API-Key': keys.protect, Accept: 'application/json' };
          const cams = await httpGetJson(`${origin}/proxy/protect/integration/v1/cameras`, 3500, headers);
          const list = Array.isArray(cams) ? cams : (Array.isArray(cams && cams.data) ? cams.data : []);
          const offline = list.filter((c) => {
            const st = String(c.state || '').toUpperCase();
            if (st) return st !== 'CONNECTED';
            return c.isConnected === false;
          });
          const onlineCount = Math.max(0, list.length - offline.length);
          const offlineNames = new Set(offline.map((c) => c.name || c.id || 'Camera'));

          if (alertState.initialized) {
            const newlyOffline = [...offlineNames].filter((n) => !alertState.offlineCams.has(n));
            if (newlyOffline.length > 0) {
              sendDesktopNotification(
                'UniFi Protect Alert',
                `${newlyOffline.length} camera${newlyOffline.length === 1 ? '' : 's'} went offline: ${newlyOffline.join(', ')}`,
                'protect'
              );
            }
          }
          alertState.offlineCams = offlineNames;

          if (offline.length > 0 && p.offlineAlert) {
            const names = [...offlineNames].join(', ');
            telemetryMap.protect = {
              text: `${offline.length} cam offline`,
              tone: 'danger',
              tooltip: `Offline cameras (${offline.length}/${list.length}): ${names}`
            };
          } else if (list.length > 0 && p.onlineCount) {
            telemetryMap.protect = {
              text: `${onlineCount}/${list.length} cams`,
              tone: 'normal',
              tooltip: `UniFi Protect: ${onlineCount} of ${list.length} cameras online`
            };
          }
        } catch (_) {}
      })());
    }

    // 3. unRAID: Array capacity %, running Docker containers, RAM usage %
    const unraidTab = enabled.find((t) => t.id === 'unraid');
    if (unraidTab && prefs.unraid.enabled && keys.unraid) {
      tasks.push((async () => {
        try {
          const p = prefs.unraid;
          const origin = new URL(unraidTab.url).origin;
          const headers = { 'x-api-key': keys.unraid };
          const parts = [];
          const tips = [];
          let isHigh = false;

          // Array capacity (independent query so schema differences never break it)
          if (p.arrayPct) {
            try {
              const res = await httpPostJson(`${origin}/graphql`, { query: '{ array { state capacity { disks { used total } } } }' }, 3500, headers);
              const arr = res && res.data && res.data.array;
              const cap = arr && arr.capacity && arr.capacity.disks;
              const used = Number(cap && cap.used) || 0;
              const total = Number(cap && cap.total) || 0;
              if (total > 0) {
                const pct = Math.round((used / total) * 100);
                isHigh = pct >= 90;
                if (alertState.initialized && isHigh && !alertState.unraidHigh) {
                  sendDesktopNotification('unRAID Storage Warning', `Array usage reached ${pct}%.`, 'unraid');
                }
                alertState.unraidHigh = isHigh;
                parts.push(`Array ${pct}%`);
                tips.push(`Array (${arr.state || 'started'}): ${pct}%`);
              }
            } catch (_) {}
          }

          // Running Docker containers
          if (p.dockers) {
            try {
              const res = await httpPostJson(`${origin}/graphql`, { query: '{ docker { containers { state } } }' }, 3500, headers);
              const containers = res && res.data && res.data.docker && res.data.docker.containers;
              if (Array.isArray(containers) && containers.length > 0) {
                const running = containers.filter((c) => String(c.state || '').toUpperCase() === 'RUNNING').length;
                parts.push(`${running}/${containers.length} dockers`);
                tips.push(`Dockers: ${running} running / ${containers.length} total`);
              }
            } catch (_) {}
          }

          // Memory usage %
          if (p.memory) {
            try {
              const res = await httpPostJson(`${origin}/graphql`, { query: '{ metrics { memory { percentTotal } } }' }, 3500, headers);
              const memPct = res && res.data && res.data.metrics && res.data.metrics.memory && res.data.metrics.memory.percentTotal;
              if (typeof memPct === 'number' && !Number.isNaN(memPct)) {
                const rounded = Math.round(memPct);
                parts.push(`RAM ${rounded}%`);
                tips.push(`RAM: ${rounded}%`);
              }
            } catch (_) {}
          }

          if (parts.length) {
            telemetryMap.unraid = {
              text: parts.join(' \u2022 '),
              tone: isHigh ? 'danger' : 'normal',
              tooltip: `unRAID: ${tips.join(' | ')}`
            };
          }
        } catch (_) {}
      })());
    }

    // 4. Plex: Active streams
    const plexTab = null; // Plex telemetry disabled
    if (false && plexTab && prefs.plex.enabled && prefs.plex.streams) {
      tasks.push((async () => {
        try {
          const origin = new URL(plexTab.url).origin;
          let count = null;

          if (keys.plex) {
            try {
              const res = await httpGetJson(`${origin}/status/sessions?X-Plex-Token=${encodeURIComponent(keys.plex)}`, 3500, { Accept: 'application/json' });
              if (res && res.MediaContainer && typeof res.MediaContainer.size === 'number') {
                count = res.MediaContainer.size;
              }
            } catch (_) {}
          }

          if (count === null) {
            try {
              const plexSes = session.fromPartition(`persist:${plexTab.id}`);
              const resp = await plexSes.fetch(`${origin}/status/sessions`, { headers: { Accept: 'application/json' } });
              if (resp && resp.ok) {
                const res = await resp.json();
                if (res && res.MediaContainer && typeof res.MediaContainer.size === 'number') {
                  count = res.MediaContainer.size;
                }
              }
            } catch (_) {}
          }

          if (count !== null) {
            if (count > 0) {
              telemetryMap.plex = {
                text: `${count} playing`,
                tone: 'normal',
                tooltip: `Plex active streams: ${count}`
              };
            } else {
              telemetryMap.plex = { text: '', tone: 'normal', tooltip: '' };
            }
          }
        } catch (_) {}
      })());
    }

    // 5. SABnzbd: Speed, Size Left, Paused, optional Idle
    const sabTab = enabled.find((t) => t.id === 'sabnzbd');
    if (sabTab && prefs.sabnzbd.enabled && keys.sabnzbd) {
      tasks.push((async () => {
        try {
          const p = prefs.sabnzbd;
          const base = sabTab.url.replace(/\/+$/, '');
          const q = await httpGetJson(`${base}/api?mode=queue&output=json&apikey=${encodeURIComponent(keys.sabnzbd)}`, 3500);
          const queueObj = q && q.queue ? q.queue : q;
          if (queueObj) {
            const paused = Boolean(queueObj.paused);
            const rawSpeed = String(queueObj.speed || '').trim();
            const hasSpeed = rawSpeed && !/^0(\s*\.0+)?\s*(b|kb|mb|gb)?(\/s)?$/i.test(rawSpeed);
            const isDownloading = !paused && hasSpeed;
            if (alertState.initialized && alertState.sabDownloading && !isDownloading && !paused) {
              const seerrTabRef = enabled.find((t) => t.id === 'seerr'); notifySabCompletedWithArtwork(base, keys.sabnzbd, seerrTabRef, keys.seerr);
            }
            alertState.sabDownloading = isDownloading;

            const sizeLeft = String(queueObj.sizeleft || '').trim();
            if (paused) {
              telemetryMap.sabnzbd = {
                text: 'PAUSED',
                tone: 'muted',
                tooltip: `SABnzbd is paused${sizeLeft ? ` (${sizeLeft} left)` : ''}`
              };
            } else if (hasSpeed) {
              const parts = [];
              if (p.speed) parts.push(rawSpeed);
              if (p.sizeLeft && sizeLeft && !/^0(\.0+)?\s*b$/i.test(sizeLeft)) parts.push(`${sizeLeft} left`);
              if (parts.length) {
                telemetryMap.sabnzbd = {
                  text: parts.join(' \u2022 '),
                  tone: 'normal',
                  tooltip: `SABnzbd: ${rawSpeed} (${sizeLeft} remaining)`
                };
              } else {
                telemetryMap.sabnzbd = { text: '', tone: 'normal', tooltip: '' };
              }
            } else if (p.showIdle) {
              telemetryMap.sabnzbd = {
                text: 'Idle',
                tone: 'muted',
                tooltip: 'SABnzbd queue is idle'
              };
            } else {
              telemetryMap.sabnzbd = { text: '', tone: 'normal', tooltip: '' };
            }
          }
        } catch (_) {}
      })());
    }

    // 6. Tautulli: Active streams, Bandwidth Mbps, Transcodes
    const tautTab = enabled.find((t) => t.id === 'tautulli');
    if (tautTab && prefs.tautulli.enabled && keys.tautulli) {
      tasks.push((async () => {
        try {
          const p = prefs.tautulli;
          const base = tautTab.url.replace(/\/+$/, '');
          const res = await httpGetJson(`${base}/api/v2?apikey=${encodeURIComponent(keys.tautulli)}&cmd=get_activity`, 3500);
          const data = res && res.response && res.response.data;
          if (!data || typeof data !== 'object') return;
          if (typeof handleTautulliGoveeAutomation === 'function') handleMultiTautulliGoveeAutomation(data);
          const sessions = Array.isArray(data.sessions)
            ? data.sessions.filter((s) => String((s && s.state) || '').toLowerCase() !== 'stopped')
            : null;
          const count = sessions ? sessions.length : (Number(data.stream_count) || 0);
          if (count > 0) {
            const bwKbps = Number(data.total_bandwidth) || 0;
            const transcodes = Number(data.stream_count_transcode) || 0;
            const parts = [];
            if (p.streams) parts.push(`${count} stream${count === 1 ? '' : 's'}`);
            if (p.bandwidth && bwKbps > 0) parts.push(`${(bwKbps / 1000).toFixed(1)} Mbps`);
            if (p.transcodes && transcodes > 0) parts.push(`${transcodes} trans`);
            if (parts.length) {
              telemetryMap.tautulli = {
                text: parts.join(' \u2022 '),
                tone: 'normal',
                tooltip: `Tautulli: ${count} stream${count === 1 ? '' : 's'} | ${(bwKbps / 1000).toFixed(1)} Mbps | ${transcodes} transcoding`
              };
            } else {
              telemetryMap.tautulli = { text: '', tone: 'normal', tooltip: '' };
            }
          } else {
            telemetryMap.tautulli = { text: '', tone: 'normal', tooltip: '' };
          }
        } catch (_) {}
      })());
    }

    // 7. Sonarr: Queue + Missing
    const sonarrTab = enabled.find((t) => t.id === 'sonarr');
    if (sonarrTab && prefs.sonarr.enabled && keys.sonarr) {
      tasks.push((async () => {
        try {
          const p = prefs.sonarr;
          const base = sonarrTab.url.replace(/\/+$/, '');
          const headers = { 'X-Api-Key': keys.sonarr };
          const parts = [];
          const tips = [];
          let gotResponse = false;

          if (p.queue) {
            try {
              const res = await httpGetJson(`${base}/api/v3/queue?pageSize=1`, 3500, headers);
              if (res && typeof res === 'object') gotResponse = true;
              const qCount = Number(res && res.totalRecords) || 0;
              if (qCount > 0) {
                parts.push(`${qCount} queued`);
                tips.push(`Queue: ${qCount}`);
              }
            } catch (_) {}
          }
          if (p.missing) {
            try {
              const res = await httpGetJson(`${base}/api/v3/wanted/missing?pageSize=1`, 3500, headers);
              if (res && typeof res === 'object') gotResponse = true;
              const mCount = Number(res && res.totalRecords) || 0;
              if (mCount > 0) {
                parts.push(`${formatCompact(mCount)} miss`);
                tips.push(`Missing episodes: ${mCount.toLocaleString()}`);
              }
            } catch (_) {}
          }

          if (parts.length) {
            telemetryMap.sonarr = {
              text: parts.join(' \u2022 '),
              tone: 'normal',
              tooltip: `Sonarr: ${tips.join(' | ')}`
            };
          } else if (gotResponse) {
            telemetryMap.sonarr = { text: '', tone: 'normal', tooltip: '' };
          }
        } catch (_) {}
      })());
    }

    // 8. Radarr: Queue + Missing
    const radarrTab = enabled.find((t) => t.id === 'radarr');
    if (radarrTab && prefs.radarr.enabled && keys.radarr) {
      tasks.push((async () => {
        try {
          const p = prefs.radarr;
          const base = radarrTab.url.replace(/\/+$/, '');
          const headers = { 'X-Api-Key': keys.radarr };
          const parts = [];
          const tips = [];
          let gotResponse = false;

          if (p.queue) {
            try {
              const res = await httpGetJson(`${base}/api/v3/queue?pageSize=1`, 3500, headers);
              if (res && typeof res === 'object') gotResponse = true;
              const qCount = Number(res && res.totalRecords) || 0;
              if (qCount > 0) {
                parts.push(`${qCount} queued`);
                tips.push(`Queue: ${qCount}`);
              }
            } catch (_) {}
          }
          if (p.missing) {
            try {
              const res = await httpGetJson(`${base}/api/v3/wanted/missing?pageSize=1`, 3500, headers);
              if (res && typeof res === 'object') gotResponse = true;
              const mCount = Number(res && res.totalRecords) || 0;
              if (mCount > 0) {
                parts.push(`${formatCompact(mCount)} miss`);
                tips.push(`Missing movies: ${mCount.toLocaleString()}`);
              }
            } catch (_) {}
          }

          if (parts.length) {
            telemetryMap.radarr = {
              text: parts.join(' \u2022 '),
              tone: 'normal',
              tooltip: `Radarr: ${tips.join(' | ')}`
            };
          } else if (gotResponse) {
            telemetryMap.radarr = { text: '', tone: 'normal', tooltip: '' };
          }
        } catch (_) {}
      })());
    }

    // 9. Seerr: Pending + Processing requests
    const seerrTab = enabled.find((t) => t.id === 'seerr');
    if (seerrTab && prefs.seerr.enabled && keys.seerr) {
      tasks.push((async () => {
        try {
          const p = prefs.seerr;
          const base = seerrTab.url.replace(/\/+$/, '');
          const res = await httpGetJson(`${base}/api/v1/request/count`, 3500, { 'X-Api-Key': keys.seerr });
          if (!res || typeof res !== 'object') return;
          const pending = Number(res.pending) || 0;
          const processing = Number(res.processing) || 0;

          if (alertState.initialized && pending > alertState.seerrPending) {
            const diff = pending - alertState.seerrPending;
            sendDesktopNotification(
              'New Seerr Request',
              `${diff} new request${diff === 1 ? '' : 's'} pending approval (${pending} total).`,
              'seerr'
            );
          }
          alertState.seerrPending = pending;

          const parts = [];
          if (p.pending && pending > 0) parts.push(`${pending} pending`);
          if (p.processing && processing > 0) parts.push(`${processing} proc`);
          if (parts.length) {
            telemetryMap.seerr = {
              text: parts.join(' \u2022 '),
              tone: 'normal',
              tooltip: `Seerr: ${pending} pending | ${processing} processing`
            };
          } else {
            telemetryMap.seerr = { text: '', tone: 'normal', tooltip: '' };
          }
        } catch (_) {}
      })());
    }

    // Pi-hole: tries both http:// and https:// on Pi-hole host (cached v6 X-FTL-SID + session + v5)
    const piholeTab = enabled.find((t) => t.id === 'pihole');
    const piPref = (typeof prefs !== 'undefined' && prefs && prefs.pihole) ? prefs.pihole : { enabled: true, percent: true, blocked: true, domains: true };
    if (piholeTab && piPref.enabled !== false) {
      tasks.push((async () => {
        try {
          const parsedUrl = new URL(piholeTab.url);
          const hostPort = parsedUrl.port ? `${parsedUrl.hostname}:${parsedUrl.port}` : parsedUrl.hostname;
          const baseOrigins = [...new Set([
            parsedUrl.origin,
            `http://${hostPort}`,
            `https://${hostPort}`
          ])];

          let pct = null;
          let blocked = null;
          let domains = null;

          const parseV6 = (stats) => {
            const rawPct = stats && stats.queries && stats.queries.percent_blocked;
            if (typeof rawPct === 'number' && !Number.isNaN(rawPct)) {
              pct = rawPct;
              blocked = Number(stats.queries.blocked) || 0;
              domains = Number(stats.gravity && stats.gravity.domains_being_blocked) || 0;
              return true;
            }
            return false;
          };

          for (const origin of baseOrigins) {
            if (pct !== null) break;

            // 1. Cached v6 SID first; only POST /api/auth if missing or expired
            if (keys.pihole) {
              if (cachedPiholeSid) {
                try {
                  const stats = await httpGetJson(`${origin}/api/stats/summary`, 3000, { 'X-FTL-SID': cachedPiholeSid });
                  parseV6(stats);
                } catch (_) {
                  cachedPiholeSid = '';
                }
              }
              if (pct === null) {
                try {
                  const auth = await httpPostJson(`${origin}/api/auth`, { password: keys.pihole }, 3000);
                  const sid = auth && auth.session && auth.session.sid;
                  if (sid) {
                    cachedPiholeSid = sid;
                    const stats = await httpGetJson(`${origin}/api/stats/summary`, 3000, { 'X-FTL-SID': sid });
                    parseV6(stats);
                  }
                } catch (_) {}
              }
            }

            // 2. Logged-in Pi-hole tab session cookie fallback
            if (pct === null) {
              try {
                const piSes = session.fromPartition(`persist:${piholeTab.id}`);
                const resp = await piSes.fetch(`${origin}/api/stats/summary`, { headers: { Accept: 'application/json' } });
                if (resp && resp.ok) parseV6(await resp.json());
              } catch (_) {}
            }

            // 3. Pi-hole v5 API fallback
            if (pct === null && keys.pihole) {
              try {
                const v5 = await httpGetJson(`${origin}/admin/api.php?summaryRaw&auth=${encodeURIComponent(keys.pihole)}`, 3000);
                const rawPct = Number(v5 && v5.ads_percentage_today);
                if (!Number.isNaN(rawPct) && v5 && v5.ads_percentage_today !== undefined) {
                  pct = rawPct;
                  blocked = Number(v5.ads_blocked_today) || 0;
                  domains = Number(v5.domains_being_blocked) || 0;
                }
              } catch (_) {}
            }
          }

          if (pct !== null) {
            const rounded = Math.round(pct * 10) / 10;
            const parts = [];
            if (piPref.percent !== false) parts.push(`${rounded}%`);
            if (piPref.blocked !== false && piPref.domains !== false) {
              parts.push(`${formatCompact(blocked)} / ${formatCompact(domains)}`);
            } else {
              if (piPref.blocked !== false) parts.push(`${formatCompact(blocked)} blk`);
              if (piPref.domains !== false) parts.push(`${formatCompact(domains)} dom`);
            }
            if (parts.length) {
              telemetryMap.pihole = {
                text: parts.join(' \u2022 '),
                tone: 'normal',
                tooltip: `Pi-hole: ${rounded}% blocked | ${Number(blocked).toLocaleString()} queries blocked | ${Number(domains).toLocaleString()} domains on blocklist`
              };
            }
          }
        } catch (_) {}
      })());
    }

    // mace-v1119-telem-diag
    await Promise.allSettled(tasks).then((results) => {
      const failed = results.filter((x) => x.status === 'rejected').length;
      console.log('[telemetry] ' + Object.keys(telemetryMap).join(', ') + ' | failed=' + failed);
    });
    alertState.initialized = true;
    if (typeof lastTelemetry === 'object' && lastTelemetry !== null) {
      Object.assign(lastTelemetry, telemetryMap);
    }
    const payloadMap = { ...(typeof lastTelemetry === 'object' && lastTelemetry !== null ? lastTelemetry : {}), ...telemetryMap };
    for (const k of Object.keys(payloadMap)) {
      if (payloadMap[k] && payloadMap[k].title && !payloadMap[k].tooltip) {
        payloadMap[k] = { ...payloadMap[k], tooltip: payloadMap[k].title };
      }
    }
        // === Extended Telemetry Metrics (all toggleable per-app in Settings) ===
    const extTasks = [];
    const tMap = (typeof payloadMap !== 'undefined' && payloadMap) ? payloadMap : telemetryMap;

    if (typeof netTab !== 'undefined' && netTab && prefs.network.enabled && (prefs.network.latency || prefs.network.gwStats || prefs.network.wanStatus || prefs.network.offlineDevices)) {
      extTasks.push((async () => {
        try {
          const origin = new URL(netTab.url).origin;
          const headers = keys.network ? { 'X-API-KEY': keys.network, Accept: 'application/json' } : { Accept: 'application/json' };
          let healthRes = null;
          if (keys.network) {
            healthRes = await httpGetJson(`${origin}/proxy/network/api/s/default/stat/health`, 3500, headers).catch(() => null);
          }
          if (!healthRes) {
            const netSes = session.fromPartition(`persist:${netTab.id}`);
            const resp = await netSes.fetch(`${origin}/proxy/network/api/s/default/stat/health`, { headers: { Accept: 'application/json' } }).catch(() => null);
            if (resp && resp.ok) healthRes = await resp.json().catch(() => null);
          }
          const subs = Array.isArray(healthRes && healthRes.data) ? healthRes.data : [];
          const wan = subs.find((s) => s && s.subsystem === 'wan');
          const www = subs.find((s) => s && s.subsystem === 'www');
          const extra = [];
          if (prefs.network.latency && www && typeof www.latency === 'number') extra.push(`${Math.round(www.latency)}ms`);
          if (prefs.network.gwStats && wan && wan['gw_system-stats']) {
            const gs = wan['gw_system-stats'];
            if (gs.cpu || gs.mem) extra.push(`GW ${Math.round(Number(gs.cpu) || 0)}%/${Math.round(Number(gs.mem) || 0)}%`);
          }
          if (prefs.network.wanStatus && wan && wan.status) extra.push(`WAN ${String(wan.status).toUpperCase()}`);
          if (prefs.network.offlineDevices) {
            const off = subs.reduce((acc, s) => acc + (Number(s && s.num_disconnected) || 0), 0);
            if (off > 0) extra.push(`${off} dev off`);
          }
          if (extra.length) {
            const cur = tMap.network || { text: '', tone: 'normal', tooltip: 'UniFi Network' };
            cur.text = cur.text ? `${cur.text} \u2022 ${extra.join(' \u2022 ')}` : extra.join(' \u2022 ');
            cur.tooltip = `${cur.tooltip} | ${extra.join(' | ')}`;
            tMap.network = cur;
          }
        } catch (_) {}
      })());
    }

    if (typeof protectTab !== 'undefined' && protectTab && prefs.protect.enabled && keys.protect && (prefs.protect.motion || prefs.protect.storage)) {
      extTasks.push((async () => {
        try {
          const origin = new URL(protectTab.url).origin;
          const headers = { 'X-API-Key': keys.protect, Accept: 'application/json' };
          const extra = [];
          if (prefs.protect.motion) {
            const cams = await httpGetJson(`${origin}/proxy/protect/integration/v1/cameras`, 3500, headers).catch(() => null);
            const list = Array.isArray(cams) ? cams : (Array.isArray(cams && cams.data) ? cams.data : []);
            const activeMotion = list.filter((c) => c && (c.isMotionDetected || c.isMotionCurrentlyDetected)).length;
            if (activeMotion > 0) extra.push(`${activeMotion} motion`);
          }
          if (prefs.protect.storage) {
            const nvr = await httpGetJson(`${origin}/proxy/protect/integration/v1/nvrs`, 3500, headers).catch(() => null);
            const obj = Array.isArray(nvr) ? nvr[0] : (nvr && nvr.data ? nvr.data[0] : nvr);
            const used = Number(obj && obj.storageInfo && obj.storageInfo.totalSpaceUsed) || 0;
            const total = Number(obj && obj.storageInfo && obj.storageInfo.totalSize) || 0;
            if (total > 0) extra.push(`NVR ${Math.round((used / total) * 100)}%`);
          }
          if (extra.length) {
            const cur = tMap.protect || { text: '', tone: 'normal', tooltip: 'UniFi Protect' };
            cur.text = cur.text ? `${cur.text} \u2022 ${extra.join(' \u2022 ')}` : extra.join(' \u2022 ');
            cur.tooltip = `${cur.tooltip} | ${extra.join(' | ')}`;
            tMap.protect = cur;
          }
        } catch (_) {}
      })());
    }

    if (typeof unraidTab !== 'undefined' && unraidTab && prefs.unraid.enabled && keys.unraid && (prefs.unraid.cpu || prefs.unraid.cpuTemp || prefs.unraid.driveTemp || prefs.unraid.vms || prefs.unraid.ups || prefs.unraid.uptime)) {
      extTasks.push((async () => {
        try {
          const origin = new URL(unraidTab.url).origin;
          const headers = { 'x-api-key': keys.unraid };
          const extra = [];
          if (prefs.unraid.cpu) {
            const r = await httpPostJson(`${origin}/graphql`, { query: '{ metrics { cpu { percentTotal } } }' }, 3500, headers).catch(() => null);
            const pct = r && r.data && r.data.metrics && r.data.metrics.cpu && r.data.metrics.cpu.percentTotal;
            if (typeof pct === 'number' && !Number.isNaN(pct)) extra.push(`CPU ${Math.round(pct)}%`);
          }
          if (prefs.unraid.driveTemp) {
            const r = await httpPostJson(`${origin}/graphql`, { query: '{ array { disks { temp } parities { temp } caches { temp } } }' }, 3500, headers).catch(() => null);
            const arr = r && r.data && r.data.array;
            if (arr) {
              const all = [...(arr.disks || []), ...(arr.parities || []), ...(arr.caches || [])];
              const temps = all.map((d) => Number(d && d.temp)).filter((n) => Number.isFinite(n) && n > 0);
              if (temps.length) extra.push(`Max ${Math.max(...temps)}\u00b0C`);
            }
          }
          if (prefs.unraid.vms) {
            const r = await httpPostJson(`${origin}/graphql`, { query: '{ vms { domains { state } } }' }, 3500, headers).catch(() => null);
            const doms = r && r.data && r.data.vms && r.data.vms.domains;
            if (Array.isArray(doms)) {
              const running = doms.filter((v) => String(v && v.state || '').toUpperCase() === 'RUNNING').length;
              extra.push(`${running}/${doms.length} VMs`);
            }
          }
          if (prefs.unraid.ups) {
            const r = await httpPostJson(`${origin}/graphql`, { query: '{ upsDevices { battery { chargeLevel } } }' }, 3500, headers).catch(() => null);
            const ups = r && r.data && Array.isArray(r.data.upsDevices) && r.data.upsDevices[0];
            const lvl = ups && ups.battery && ups.battery.chargeLevel;
            if (typeof lvl === 'number') extra.push(`UPS ${Math.round(lvl)}%`);
          }
          if (prefs.unraid.uptime) {
            const r = await httpPostJson(`${origin}/graphql`, { query: '{ info { os { uptime } } }' }, 3500, headers).catch(() => null);
            const up = r && r.data && r.data.info && r.data.info.os && r.data.info.os.uptime;
            if (up) {
              const sec = typeof up === 'number' ? up : Math.max(0, Math.floor((Date.now() - Date.parse(up)) / 1000));
              if (Number.isFinite(sec) && sec > 0) extra.push(`Up ${Math.floor(sec / 86400)}d`);
            }
          }
          if (extra.length) {
            const cur = tMap.unraid || { text: '', tone: 'normal', tooltip: 'unRAID' };
            cur.text = cur.text ? `${cur.text} \u2022 ${extra.join(' \u2022 ')}` : extra.join(' \u2022 ');
            cur.tooltip = `${cur.tooltip} | ${extra.join(' | ')}`;
            tMap.unraid = cur;
          }
        } catch (_) {}
      })());
    }

    const plexActiveTab = enabled.find((t) => t.id === 'plex');
    if (plexActiveTab && prefs.plex.enabled && (prefs.plex.streams || prefs.plex.transcodes || prefs.plex.libraries)) {
      extTasks.push((async () => {
        try {
          const origin = new URL(plexActiveTab.url).origin;
          const fetchPlex = async (pathStr) => {
            if (keys.plex) {
              const sep = pathStr.includes('?') ? '&' : '?';
              const res = await httpGetJson(`${origin}${pathStr}${sep}X-Plex-Token=${encodeURIComponent(keys.plex)}`, 3500, { Accept: 'application/json' }).catch(() => null);
              if (res) return res;
            }
            const plexSes = session.fromPartition(`persist:${plexActiveTab.id}`);
            const resp = await plexSes.fetch(`${origin}${pathStr}`, { headers: { Accept: 'application/json' } }).catch(() => null);
            return resp && resp.ok ? await resp.json().catch(() => null) : null;
          };
          const parts = [];
          if (prefs.plex.streams || prefs.plex.transcodes) {
            const ses = await fetchPlex('/status/sessions');
            const mc = ses && ses.MediaContainer;
            if (mc && typeof mc.size === 'number') {
              if (prefs.plex.streams && mc.size > 0) parts.push(`${mc.size} playing`);
              if (prefs.plex.transcodes && Array.isArray(mc.Metadata)) {
                const tc = mc.Metadata.filter((m) => m && m.TranscodeSession).length;
                if (tc > 0) parts.push(`${tc} trans`);
              }
            }
          }
          if (prefs.plex.libraries) {
            const libs = await fetchPlex('/library/sections');
            const sz = libs && libs.MediaContainer && libs.MediaContainer.size;
            if (typeof sz === 'number') parts.push(`${sz} libs`);
          }
          if (parts.length) {
            tMap.plex = { text: parts.join(' \u2022 '), tone: 'normal', tooltip: `Plex: ${parts.join(' | ')}` };
          }
        } catch (_) {}
      })());
    }

    if (typeof sabTab !== 'undefined' && sabTab && prefs.sabnzbd.enabled && keys.sabnzbd && (prefs.sabnzbd.eta || prefs.sabnzbd.queueCount || prefs.sabnzbd.diskFree)) {
      extTasks.push((async () => {
        try {
          const base = sabTab.url.replace(/\/+$/, '');
          const q = await httpGetJson(`${base}/api?mode=queue&output=json&apikey=${encodeURIComponent(keys.sabnzbd)}`, 3500).catch(() => null);
          const qo = q && q.queue ? q.queue : q;
          if (!qo) return;
          const extra = [];
          if (prefs.sabnzbd.eta && qo.timeleft && qo.timeleft !== '0:00:00') extra.push(`ETA ${qo.timeleft}`);
          if (prefs.sabnzbd.queueCount && Number(qo.noofslots) > 0) extra.push(`${qo.noofslots} in Q`);
          if (prefs.sabnzbd.diskFree && qo.diskspace1) extra.push(`${Math.round(Number(qo.diskspace1))} GB free`);
          if (extra.length) {
            const cur = tMap.sabnzbd || { text: '', tone: 'normal', tooltip: 'SABnzbd' };
            cur.text = cur.text ? `${cur.text} \u2022 ${extra.join(' \u2022 ')}` : extra.join(' \u2022 ');
            cur.tooltip = `${cur.tooltip} | ${extra.join(' | ')}`;
            tMap.sabnzbd = cur;
          }
        } catch (_) {}
      })());
    }

    for (const arrId of ['sonarr', 'radarr']) {
      const arrTab = enabled.find((t) => t.id === arrId);
      const arrPref = prefs[arrId];
      const arrKey = keys[arrId];
      if (arrTab && arrPref && arrPref.enabled && arrKey && (arrPref.upcoming || arrPref.health || arrPref.diskLow)) {
        extTasks.push((async () => {
          try {
            const base = arrTab.url.replace(/\/+$/, '');
            const headers = { 'X-Api-Key': arrKey };
            const extra = [];
            let hasWarn = false;
            if (arrPref.upcoming) {
              const today = new Date().toISOString().slice(0, 10);
              const cal = await httpGetJson(`${base}/api/v3/calendar?start=${today}&end=${today}`, 3500, headers).catch(() => null);
              if (Array.isArray(cal) && cal.length > 0) extra.push(`${cal.length} today`);
            }
            if (arrPref.health) {
              const h = await httpGetJson(`${base}/api/v3/health`, 3500, headers).catch(() => null);
              if (Array.isArray(h) && h.length > 0) { extra.push(`${h.length} warn`); hasWarn = true; }
            }
            if (arrPref.diskLow) {
              const ds = await httpGetJson(`${base}/api/v3/diskspace`, 3500, headers).catch(() => null);
              if (Array.isArray(ds)) {
                const low = ds.find((d) => d && d.totalSpace > 0 && (d.freeSpace / d.totalSpace) < 0.1);
                if (low) { extra.push(`${Math.round(low.freeSpace / 1073741824)}GB free`); hasWarn = true; }
              }
            }
            if (extra.length) {
              const cur = tMap[arrId] || { text: '', tone: 'normal', tooltip: arrTab.label };
              cur.text = cur.text ? `${cur.text} \u2022 ${extra.join(' \u2022 ')}` : extra.join(' \u2022 ');
              if (hasWarn) cur.tone = 'danger';
              cur.tooltip = `${cur.tooltip} | ${extra.join(' | ')}`;
              tMap[arrId] = cur;
            }
          } catch (_) {}
        })());
      }
    }

    if (typeof seerrTab !== 'undefined' && seerrTab && prefs.seerr.enabled && keys.seerr && (prefs.seerr.approved || prefs.seerr.available || prefs.seerr.issues)) {
      extTasks.push((async () => {
        try {
          const base = seerrTab.url.replace(/\/+$/, '');
          const headers = { 'X-Api-Key': keys.seerr };
          const extra = [];
          if (prefs.seerr.approved || prefs.seerr.available) {
            const rc = await httpGetJson(`${base}/api/v1/request/count`, 3500, headers).catch(() => null);
            if (prefs.seerr.approved && rc && Number(rc.approved) > 0) extra.push(`${rc.approved} appr`);
            if (prefs.seerr.available && rc && Number(rc.available) > 0) extra.push(`${rc.available} avail`);
          }
          if (prefs.seerr.issues) {
            const ic = await httpGetJson(`${base}/api/v1/issue/count`, 3500, headers).catch(() => null);
            if (ic && Number(ic.open) > 0) extra.push(`${ic.open} issues`);
          }
          if (extra.length) {
            const cur = tMap.seerr || { text: '', tone: 'normal', tooltip: 'Seerr' };
            cur.text = cur.text ? `${cur.text} \u2022 ${extra.join(' \u2022 ')}` : extra.join(' \u2022 ');
            cur.tooltip = `${cur.tooltip} | ${extra.join(' | ')}`;
            tMap.seerr = cur;
          }
        } catch (_) {}
      })());
    }

    if (typeof tautTab !== 'undefined' && tautTab && prefs.tautulli.enabled && keys.tautulli && (prefs.tautulli.directPlay || prefs.tautulli.lanWan)) {
      extTasks.push((async () => {
        try {
          const base = tautTab.url.replace(/\/+$/, '');
          const res = await httpGetJson(`${base}/api/v2?apikey=${encodeURIComponent(keys.tautulli)}&cmd=get_activity`, 3500).catch(() => null);
          const d = res && res.response && res.response.data;
          if (!d || !(Number(d.stream_count) > 0)) return;
          const extra = [];
          if (prefs.tautulli.directPlay) {
            const dp = Number(d.stream_count_direct_play) || 0;
            const ds = Number(d.stream_count_direct_stream) || 0;
            if (dp || ds) extra.push(`${dp}DP/${ds}DS`);
          }
          if (prefs.tautulli.lanWan) {
            const lan = ((Number(d.lan_bandwidth) || 0) / 1000).toFixed(1);
            const wan = ((Number(d.wan_bandwidth) || 0) / 1000).toFixed(1);
            extra.push(`L:${lan}/W:${wan}M`);
          }
          if (extra.length) {
            const cur = tMap.tautulli || { text: '', tone: 'normal', tooltip: 'Tautulli' };
            cur.text = cur.text ? `${cur.text} \u2022 ${extra.join(' \u2022 ')}` : extra.join(' \u2022 ');
            cur.tooltip = `${cur.tooltip} | ${extra.join(' | ')}`;
            tMap.tautulli = cur;
          }
        } catch (_) {}
      })());
    }

    if (typeof piholeTab !== 'undefined' && piholeTab && piPref.enabled !== false && (piPref.totalQueries || piPref.clients || piPref.blockingState)) {
      extTasks.push((async () => {
        try {
          const origin = new URL(piholeTab.url).origin;
          const headers = cachedPiholeSid ? { 'X-FTL-SID': cachedPiholeSid, Accept: 'application/json' } : { Accept: 'application/json' };
          const stats = await httpGetJson(`${origin}/api/stats/summary`, 3000, headers).catch(() => null);
          const extra = [];
          if (stats) {
            if (piPref.totalQueries && stats.queries && stats.queries.total !== undefined) extra.push(`${formatCompact(stats.queries.total)} tot`);
            if (piPref.clients && stats.clients && stats.clients.active !== undefined) extra.push(`${stats.clients.active} cli`);
          }
          if (piPref.blockingState) {
            const blk = await httpGetJson(`${origin}/api/dns/blocking`, 3000, headers).catch(() => null);
            if (blk && blk.blocking === 'disabled') extra.push('PAUSED');
          }
          if (extra.length) {
            const cur = tMap.pihole || { text: '', tone: 'normal', tooltip: 'Pi-hole' };
            cur.text = cur.text ? `${cur.text} \u2022 ${extra.join(' \u2022 ')}` : extra.join(' \u2022 ');
            if (extra.includes('PAUSED')) cur.tone = 'danger';
            cur.tooltip = `${cur.tooltip} | ${extra.join(' | ')}`;
            tMap.pihole = cur;
          }
        } catch (_) {}
      })());
    }

    await Promise.all(extTasks);
    mainWindow.webContents.send('tab-telemetry', payloadMap);
  } else {
    mainWindow.webContents.send('tab-telemetry', {});
  }
}
function createTray() {
  if (tray) return;
  let trayIcon = getAppIcon();
  if (process.platform === 'darwin' && !trayIcon.isEmpty()) {
    trayIcon = trayIcon.resize({ width: 18, height: 18, quality: 'best' });
  }
  tray = new Tray(trayIcon);
  tray.setToolTip('Mace Command');

  const menu = Menu.buildFromTemplate([
    {
      label: 'Show / Hide Mace Command',
      click: () => {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        if (mainWindow.isVisible()) {
          mainWindow.hide();
        } else {
          mainWindow.show();
          mainWindow.focus();
        }
      }
    },
    {
      label: 'Pause Pi-hole (5 min)',
      click: () => togglePiholeBlocking(300)
    },
    {
      label: 'Check for Updates',
      click: () => performUpdateCheck(null, { interactive: true })
    },
    { type: 'separator' },
    {
      label: 'Exit Mace Command',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(menu);
  tray.on('double-click', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

function registerGlobalHotkey() {
  globalShortcut.unregisterAll();
  if (config.globalShortcutEnabled !== false) {
    globalShortcut.register('Control+Alt+M', () => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      if (mainWindow.isVisible() && mainWindow.isFocused()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    });
  }
}

function createMainWindow() {
  const b = config.windowBounds || { width: 1440, height: 920 };
  mainWindow = new BrowserWindow({
    width: b.width,
    height: b.height,
    minWidth: 720,
    minHeight: 480,
    frame: false,
    backgroundColor: config.theme.bgBar || '#141322',
    icon: getAppIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (config.isMaximized) {
    mainWindow.maximize();
  }

  mainWindow.loadFile(path.join(__dirname, 'shell.html'));

  mainWindow.webContents.on('did-finish-load', () => {
    modalOpen = false;
    ensureAllConfiguredViews();
    pollStatusesAndTelemetry();
    if (typeof pollNightscoutTelemetryOnce === 'function') pollNightscoutTelemetryOnce();
    if (config.autoCheckUpdates !== false) {
      setTimeout(() => performUpdateCheck(null, { interactive: false }), 1500);
    }
  });

  mainWindow.on('resize', () => layoutViews());
  mainWindow.on('maximize', () => {
    config.isMaximized = true;
    saveConfig();
    layoutViews();
    mainWindow.webContents.send('window-maximized', true);
  });
  mainWindow.on('unmaximize', () => {
    config.isMaximized = false;
    saveConfig();
    layoutViews();
    mainWindow.webContents.send('window-maximized', false);
  });
  mainWindow.on('show', () => pollStatusesAndTelemetry());
  mainWindow.on('restore', () => pollStatusesAndTelemetry());

  mainWindow.on('close', (e) => {
    if (!mainWindow.isMaximized()) {
      config.windowBounds = mainWindow.getBounds();
    }
    saveConfig();

    if (!isQuitting && config.minimizeToTray) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('get-config', () => config);
ipcMain.handle('get-app-info', () => ({
  version: app.getVersion(),
  electron: process.versions.electron,
  chrome: process.versions.chrome,
  readme: readReadmeText()
}));

let _saveTelemetryDebounce = null;
function schedulePostSaveTelemetryPoll() {
  if (_saveTelemetryDebounce) clearTimeout(_saveTelemetryDebounce);
  _saveTelemetryDebounce = setTimeout(() => {
    _saveTelemetryDebounce = null;
    pollStatusesAndTelemetry();
    if (typeof pollNightscoutTelemetryOnce === 'function') pollNightscoutTelemetryOnce();
  }, 600);
}

ipcMain.handle('save-config', (_, partial) => {
  const prev = config;
  const next = {
    ...config,
    ...partial,
    theme: { ...DEFAULT_THEME, ...(partial && partial.theme ? partial.theme : config.theme) },
    telemetryStyle: { ...DEFAULT_TELEMETRY_STYLE, ...(partial && partial.telemetryStyle ? partial.telemetryStyle : config.telemetryStyle) },
    apiKeys: { ...DEFAULT_CONFIG.apiKeys, ...(partial && partial.apiKeys ? partial.apiKeys : config.apiKeys) },
    telemetryPrefs: mergeTelemetryPrefs(partial && partial.telemetryPrefs ? partial.telemetryPrefs : config.telemetryPrefs)
  };

  const changed = (key) => JSON.stringify(prev[key]) !== JSON.stringify(next[key]);
  const tabsOrThemeChanged = changed('tabs') || changed('theme');
  const loginChanged = changed('launchAtLogin');
  const hotkeyChanged = changed('globalShortcutEnabled');
  const bambuChanged = partial && Object.prototype.hasOwnProperty.call(partial, 'bambuPrinters') && changed('bambuPrinters');
  const telemetryChanged =
    changed('tabs') ||
    changed('apiKeys') ||
    changed('telemetryEnabled') ||
    changed('telemetryPrefs') ||
    changed('statusDotsEnabled') ||
    changed('nightscoutSiteUrl');

  config = next;
  saveConfig();
  if (loginChanged) applyLoginItemSetting();
  if (hotkeyChanged) registerGlobalHotkey();
  if (tabsOrThemeChanged) ensureAllConfiguredViews();
  if (telemetryChanged) schedulePostSaveTelemetryPoll();
  if (bambuChanged && typeof restartBambuClients === 'function') restartBambuClients();
  return config;
});

ipcMain.handle('save-profile', (_, rawName) => {
  const name = String(rawName || '').trim();
  if (!name) return { ok: false, error: 'Enter a profile name' };
  config.profiles = {
    ...(config.profiles || {}),
    [name]: {
      tabs: JSON.parse(JSON.stringify(config.tabs || [])),
      theme: { ...DEFAULT_THEME, ...(config.theme || {}) },
      activeTab: config.activeTab
    }
  };
  saveConfig();
  return { ok: true, config };
});

ipcMain.handle('apply-profile', (_, name) => {
  const prof = (config.profiles || {})[name];
  if (!prof) return { ok: false, error: 'Profile not found' };
  config.tabs = JSON.parse(JSON.stringify(prof.tabs || []));
  config.theme = { ...DEFAULT_THEME, ...(prof.theme || {}) };
  if (prof.activeTab) config.activeTab = prof.activeTab;
  saveConfig();
  ensureAllConfiguredViews();
  return { ok: true, config };
});

ipcMain.handle('delete-profile', (_, name) => {
  const next = { ...(config.profiles || {}) };
  delete next[name];
  config.profiles = next;
  saveConfig();
  return { ok: true, config };
});


function v1133DeepDecryptSecrets(val) {
  if (typeof val === 'string') {
    return (typeof ENC_PREFIX !== 'undefined' && val.startsWith(ENC_PREFIX) && typeof decryptSecret === 'function')
      ? (decryptSecret(val) || '')
      : val;
  }
  if (Array.isArray(val)) return val.map(v1133DeepDecryptSecrets);
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = v1133DeepDecryptSecrets(v);
    }
    return out;
  }
  return val;
}
ipcMain.handle('export-config', () => {
  clipboard.writeText(JSON.stringify(v1133DeepDecryptSecrets(config), null, 2));
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('toast', 'Config JSON copied to clipboard');
  }
  return { ok: true };
});

ipcMain.handle('pick-import-config-file', async () => {
  try {
    if (process.platform === 'darwin' && app && typeof app.focus === 'function') {
      app.focus({ steal: true });
    }
    const opts = {
      title: 'Import Mace Command Config',
      properties: ['openFile'],
      filters: [{ name: 'JSON Files', extensions: ['json'] }]
    };
    const res = process.platform === 'darwin'
      ? await dialog.showOpenDialog(opts)
      : await dialog.showOpenDialog(mainWindow, opts);
    if (res.canceled || !res.filePaths || !res.filePaths.length) {
      return { canceled: true };
    }
    const content = fs.readFileSync(res.filePaths[0], 'utf8');
    return { canceled: false, content };
  } catch (err) {
    return { canceled: false, error: err.message };
  }
});

ipcMain.handle('import-config', (_, rawText) => {
  try {
    const parsed = JSON.parse(String(rawText || ''));
    if (!parsed || typeof parsed !== 'object') return { ok: false };
    config = {
      ...config,
      ...parsed,
      theme: { ...DEFAULT_THEME, ...(parsed.theme || config.theme) },
      apiKeys: { ...DEFAULT_CONFIG.apiKeys, ...(parsed.apiKeys || config.apiKeys) }
    };
    saveConfig();
    applyLoginItemSetting();
    registerGlobalHotkey();
    ensureAllConfiguredViews();
    return { ok: true, config };
  } catch (_) {
    return { ok: false };
  }
});

ipcMain.handle('clear-session', async () => {
  const active = getActiveTabObj();
  if (active) {
    const ses = session.fromPartition(`persist:${active.id}`);
    await ses.clearStorageData().catch(() => {});
    const view = views.get(active.id);
    if (view && !view.webContents.isDestroyed()) view.webContents.reload();
  }
  return { ok: true };
});

ipcMain.on('set-topbar-height', (_, height) => {
  const h = Math.max(TOPBAR_HEIGHT, Math.min(200, Math.ceil(Number(height) || TOPBAR_HEIGHT)));
  if (h !== currentTopbarHeight) {
    currentTopbarHeight = h;
    layoutViews();
  }
});

ipcMain.handle('check-for-updates', async (_, overrideUrl) => {
  return performUpdateCheck(overrideUrl, { interactive: true });
});

ipcMain.handle('download-update', async (_, payload) => {
  const opts = payload || {};
  return performDownloadUpdate({
    url: opts.url,
    version: opts.version,
    sha256: opts.sha256,
    autoRun: Boolean(opts.autoRun)
  });
});

ipcMain.handle('apply-pending-update', async () => {
  if (!pendingUpdate || !pendingUpdate.filePath || !fs.existsSync(pendingUpdate.filePath)) {
    return { ok: false, error: 'No downloaded update is waiting.' };
  }
  const launched = await launchDownloadedInstaller(pendingUpdate.filePath);
  return launched ? { ok: true } : { ok: false, error: 'Could not launch installer.' };
});

ipcMain.handle('defer-pending-update', async () => {
  return { ok: true, pending: pendingUpdate };
});

ipcMain.on('switch-tab', (_, id) => switchToTab(id));
ipcMain.on('cycle-tab', (_, dir) => cycleTab(dir));
ipcMain.on('set-modal-open', (_, open) => {
  modalOpen = Boolean(open);
  layoutViews();
});

ipcMain.on('mark-setup-complete', () => {
  config.firstSetupCompleted = true;
  config.lastSeenReadmeVersion = app.getVersion();
  saveConfig();
});

ipcMain.on('toggle-theater', (_, force) => {
  config.theaterMode = typeof force === 'boolean' ? force : !config.theaterMode;
  saveConfig();
  layoutViews();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('theater-mode-changed', config.theaterMode);
  }
});

ipcMain.on('toggle-split', (_, force) => {
  const enabled = getEnabledTabs();
  if (enabled.length < 2) {
    config.splitMode = false;
  } else {
    config.splitMode = typeof force === 'boolean' ? force : !config.splitMode;
    if (config.splitMode) {
      const split = getSplitTabObj();
      if (split) config.splitTab = split.id;
    }
  }
  saveConfig();
  layoutViews();
  sendSplitState();
});

ipcMain.on('set-split-tab', (_, id) => {
  const tab = getEnabledTabs().find((t) => t.id === id);
  if (!tab) return;
  if (tab.id === config.activeTab) return;
  config.splitTab = tab.id;
  config.splitMode = true;
  saveConfig();
  ensureViewLoaded(tab);
  layoutViews();
  sendSplitState();
});

ipcMain.on('open-pip', () => openProtectPip());

ipcMain.on('set-sidebar-width', (_, width) => {
  const w = Math.max(0, Math.min(420, Math.round(Number(width) || 0)));
  if (w !== currentSidebarWidth) {
    currentSidebarWidth = w;
    layoutViews();
  }
});

function openDakboardPopout() {
  const url = String((config && config.dakboardUrl) || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('toast', 'Set your DAKboard Private URL in Settings > General & Updates');
      mainWindow.webContents.send('toggle-settings', true);
    }
    return;
  }
  if (dakboardWindow && !dakboardWindow.isDestroyed()) {
    dakboardWindow.focus();
    return;
  }
  dakboardWindow = new BrowserWindow({
    width: 1920,
    height: 1080,
    useContentSize: true,
    autoHideMenuBar: true,
    frame: true,
    backgroundColor: (config.theme && config.theme.bgBar) || '#141322',
    icon: getAppIcon(),
    title: 'Mace Command — DAKboard & Calendar',
    webPreferences: {
      partition: 'persist:dakboard',
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  dakboardWindow.webContents.setUserAgent(CHROME_USER_AGENT);
  dakboardWindow.loadURL(url, { userAgent: CHROME_USER_AGENT }).catch(() => {});
  dakboardWindow.on('closed', () => {
    dakboardWindow = null;
  });
}

ipcMain.on('open-dakboard', () => openDakboardPopout());
ipcMain.on('refresh-statuses', () => { pollStatusesAndTelemetry(); if (typeof pollNightscoutTelemetryOnce === 'function') pollNightscoutTelemetryOnce(); });
ipcMain.on('pihole-pause', (_, seconds) => togglePiholeBlocking(seconds));

ipcMain.on('sab-toggle-pause', async () => {
  const sabTab = (config.tabs || []).find((t) => t.id === 'sabnzbd');
  const key = (config.apiKeys && config.apiKeys.sabnzbd) || '';
  if (!sabTab || !key) return;
  try {
    const base = sabTab.url.replace(/\/+$/, '');
    const q = await httpGetJson(`${base}/api?mode=queue&output=json&apikey=${encodeURIComponent(key)}`, 3000);
    const paused = Boolean(q && q.queue ? q.queue.paused : q && q.paused);
    const mode = paused ? 'resume' : 'pause';
    await httpGetJson(`${base}/api?mode=${mode}&output=json&apikey=${encodeURIComponent(key)}`, 3000);
    pollStatusesAndTelemetry();
  } catch (_) {}
});

ipcMain.on('toggle-mute', (_, id) => {
  const view = views.get(id);
  if (!view || view.webContents.isDestroyed()) return;
  const nextMuted = !view.webContents.isAudioMuted();
  view.webContents.setAudioMuted(nextMuted);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('audio-state', {
      key: id,
      playing: view.webContents.isCurrentlyAudible() || !nextMuted,
      muted: nextMuted
    });
  }
});

ipcMain.on('zoom-action', (_, action) => {
  const active = getActiveTabObj();
  if (!active) return;
  const view = views.get(active.id);
  if (!view || view.webContents.isDestroyed()) return;
  let next = Number(config.tabZooms[active.id]) || 1;
  if (action === 'in') next = Math.min(2.0, Math.round((next + 0.1) * 10) / 10);
  else if (action === 'out') next = Math.max(0.5, Math.round((next - 0.1) * 10) / 10);
  else next = 1;
  config.tabZooms[active.id] = next;
  saveConfig();
  view.webContents.setZoomFactor(next);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('zoom-changed', { key: active.id, zoom: next });
  }
});

ipcMain.on('nav-action', (_, action) => {
  const active = getActiveTabObj();
  if (!active) return;
  const view = views.get(active.id);
  if (!view || view.webContents.isDestroyed()) return;
  if (action === 'back' && view.webContents.canGoBack()) view.webContents.goBack();
  else if (action === 'forward' && view.webContents.canGoForward()) view.webContents.goForward();
  else if (action === 'reload') view.webContents.reload();
  else if (action === 'home' && active.url) {
    viewErrors.delete(active.id);
    view.webContents.loadURL(active.url, { userAgent: CHROME_USER_AGENT }).catch(() => {});
  }
});

ipcMain.on('copy-active-url', () => {
  const active = getActiveTabObj();
  if (!active) return;
  const view = views.get(active.id);
  const url = (view && !view.webContents.isDestroyed() && view.webContents.getURL()) || active.url || '';
  if (url) {
    clipboard.writeText(url);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('toast', 'Copied current URL');
    }
  }
});

ipcMain.on('open-active-external', () => {
  const active = getActiveTabObj();
  if (!active) return;
  const view = views.get(active.id);
  const url = (view && !view.webContents.isDestroyed() && view.webContents.getURL()) || active.url || '';
  if (url && /^https?:\/\//i.test(url)) {
    shell.openExternal(url);
  }
});

ipcMain.on('window-control', (_, cmd) => {
  if (cmd === 'quit') {
    isQuitting = true;
    app.quit();
    return;
  }
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (cmd === 'minimize') mainWindow.minimize();
  else if (cmd === 'maximize') {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  } else if (cmd === 'close') mainWindow.close();
});

ipcMain.handle('get-system-idle-time', () => {
  try { return powerMonitor.getSystemIdleTime(); } catch (_) { return 0; }
});
ipcMain.handle('get-auto-lock-minutes', () => {
  return Number(config && config.autoLockMinutes) || 0;
});
ipcMain.handle('save-auto-lock-minutes', (_, mins) => {
  const v = Math.max(0, Math.min(1440, Math.floor(Number(mins) || 0)));
  if (config) config.autoLockMinutes = v;
  try { if (typeof saveConfig === 'function') saveConfig(); } catch (_) {}
  return { ok: true, autoLockMinutes: v };
});

app.whenReady().then(async () => {
  if (!gotTheLock) return;

  if (await checkAndApplyQueuedUpdateOnStartup()) {
    return;
  }

  initEncryptedApiKeys();
  applyLoginItemSetting();
  createTray();
  createMainWindow();
  registerGlobalHotkey();

  let _statusPollTick = 0;
  statusTimer = setInterval(() => {
    _statusPollTick++;
    const hidden = !mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible() || mainWindow.isMinimized();
    if (hidden && (_statusPollTick % 4 !== 0)) return;
    pollStatusesAndTelemetry();
  }, 15000);
  const runBackgroundUpdateCheck = async (trigger) => {
    if (config.autoCheckUpdates === false) return;
    try {
      const res = await performUpdateCheck(null, { interactive: false });
      const line = `[${new Date().toISOString()}] (${trigger}) ok=${res && res.ok} avail=${res && res.updateAvailable} cur=${res && res.currentVersion} latest=${res && res.latestVersion} err=${(res && res.error) || ''}\n`;
      fs.appendFileSync(path.join(app.getPath('userData'), 'update-check.log'), line, 'utf8');
    } catch (err) {
      try {
        fs.appendFileSync(path.join(app.getPath('userData'), 'update-check.log'), `[${new Date().toISOString()}] (${trigger}) THROW ${err && err.message ? err.message : err}\n`, 'utf8');
      } catch (_) {}
    }
  };
  setTimeout(() => runBackgroundUpdateCheck('startup'), 15000);
  updateTimer = setInterval(() => runBackgroundUpdateCheck('interval'), UPDATE_CHECK_INTERVAL_MS);

  app.on('activate', () => {
    if (!mainWindow || mainWindow.isDestroyed()) createMainWindow();
    else mainWindow.show();
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  if (statusTimer) clearInterval(statusTimer);
  if (updateTimer) clearInterval(updateTimer);
  for (const t of reloadTimers.values()) clearInterval(t);
  reloadTimers.clear();
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && (!config.minimizeToTray || isQuitting)) {
    app.quit();
  }
});

// ============================================================================
// v1.9.0: Test Connection, DPAPI Credential Vault, and unRAID Docker Actions
// ============================================================================
function getVaultFilePath() {
  return path.join(app.getPath('userData'), 'vault.json');
}

function loadVaultStore() {
  try {
    const p = getVaultFilePath();
    if (!fs.existsSync(p)) return {};
    return JSON.parse(fs.readFileSync(p, 'utf8')) || {};
  } catch (_) {
    return {};
  }
}

function saveVaultStore(store) {
  fs.writeFileSync(getVaultFilePath(), JSON.stringify(store, null, 2), 'utf8');
}

ipcMain.handle('get-vault-summary', () => {
  const store = loadVaultStore();
  const out = {};
  for (const [tabId, entry] of Object.entries(store)) {
    if (entry && (entry.username || entry.password)) {
      out[tabId] = { username: entry.username || '', hasPassword: Boolean(entry.password) };
    }
  }
  return out;
});

ipcMain.handle('save-vault-cred', (_, payload) => {
  const tabId = String((payload && payload.tabId) || '').trim();
  const username = String((payload && payload.username) || '').trim();
  const password = String((payload && payload.password) || '');
  if (!tabId || (!username && !password)) return { ok: false, error: 'Enter a username or password.' };
  const store = loadVaultStore();
  const existing = store[tabId] || {};
  store[tabId] = {
    username,
    password: password ? encryptSecret(password) : (existing.password || '')
  };
  saveVaultStore(store);
  return { ok: true };
});

ipcMain.handle('delete-vault-cred', (_, tabId) => {
  const store = loadVaultStore();
  delete store[String(tabId || '')];
  saveVaultStore(store);
  return { ok: true };
});

ipcMain.handle('autofill-active-tab', async () => {
  const notify = (msg) => {
    try {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('toast', msg);
      }
    } catch (_) {}
  };

  try {
    const tabId = config && config.activeTab;
    if (!tabId) {
      notify('Auto-fill: No active tab.');
      return { ok: false, error: 'No active tab.' };
    }
    const store = loadVaultStore();
    const entry = store[tabId];
    if (!entry || (!entry.username && !entry.password)) {
      const msg = `No saved vault login for "${tabId}". Add one in Settings > Connections & APIs.`;
      notify(msg);
      return { ok: false, error: msg };
    }
    const plainPass = entry.password ? decryptSecret(entry.password) : '';
    const tabCfg = (config.tabs || []).find((t) => t.id === tabId);

    // Find the active WebContentsView reliably
    let activeView = null;
    if (typeof tabViews !== 'undefined' && tabViews && tabViews.get) activeView = tabViews.get(tabId);
    else if (typeof views !== 'undefined' && views && views.get) activeView = views.get(tabId);
    else if (typeof viewsById !== 'undefined' && viewsById && viewsById.get) activeView = viewsById.get(tabId);
    if (!activeView && mainWindow && mainWindow.contentView && Array.isArray(mainWindow.contentView.children)) {
      activeView = mainWindow.contentView.children.find((v) => v && v.webContents && !v.webContents.isDestroyed() && v.getBounds && v.getBounds().width > 0);
    }

    if (!activeView || !activeView.webContents || activeView.webContents.isDestroyed()) {
      notify('Auto-fill: Active tab view is not ready.');
      return { ok: false, error: 'Active tab view is not ready.' };
    }

    // Safety check: allow configured host, .local alias, or myunraid.net for unRAID
    if (tabCfg && tabCfg.url) {
      try {
        const expectedHost = new URL(tabCfg.url).hostname.toLowerCase();
        const currentHost = new URL(activeView.webContents.getURL()).hostname.toLowerCase();
        const isUnraidRedirect = tabId === 'unraid' && (currentHost.endsWith('.myunraid.net') || currentHost.endsWith('.local'));
        const isHealthSubdomain =
          (tabId === 'tidepool' && (currentHost === 'tidepool.org' || currentHost.endsWith('.tidepool.org'))) ||
          (tabId === 'nightscout' && (currentHost === 'nightscoutpro.com' || currentHost.endsWith('.nightscoutpro.com')));
        if (expectedHost && currentHost && expectedHost !== currentHost && !isUnraidRedirect && !isHealthSubdomain) {
          const msg = `Auto-fill blocked: host mismatch (${currentHost} vs ${expectedHost}).`;
          notify(msg);
          return { ok: false, error: msg };
        }
      } catch (_) {}
    }

    const uJson = JSON.stringify(entry.username);
    const pJson = JSON.stringify(plainPass);
    const script = `(() => {
      const setVal = (el, val) => {
        if (!el) return;
        el.focus();
        const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
        if (proto && proto.set) proto.set.call(el, val);
        else el.value = val;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      const clickSubmit = (targetEl) => {
        const form = (targetEl && targetEl.form) || document.querySelector('form');
        const scope = form || document;
        const candidates = Array.from(scope.querySelectorAll('button, input[type="submit"]')).filter((el) => {
          if (el.disabled) return false;
          const t = ((el.innerText || el.value || '') + ' ' + (el.id || '') + ' ' + (el.className || '')).toLowerCase();
          if (t.includes('unraid.net') || t.includes('sso') || t.includes('oidc') || t.includes('recovery') || t.includes('forgot')) return false;
          return el.type === 'submit' || /\b(log\s*in|sign\s*in|submit|continue|next)\b/.test(t);
        });
        if (candidates[0]) {
          candidates[0].click();
        } else if (form && typeof form.requestSubmit === 'function') {
          form.requestSubmit();
        } else if (targetEl) {
          targetEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
        }
      };

      const passEl = document.querySelector('input[type="password"]:not([disabled]), input[name="password"]:not([disabled])');
      const userEl = document.querySelector('input[name="username"]:not([disabled]), input[name*="user" i]:not([disabled]), input[id*="user" i]:not([disabled]), input[type="email"]:not([disabled]), input[type="text"]:not([disabled])');
      if (!passEl && !userEl) return { filled: false };
      if (userEl && ${uJson}) setVal(userEl, ${uJson});
      if (passEl) setVal(passEl, ${pJson});
      setTimeout(() => clickSubmit(passEl || userEl), 120);

      // Two-step SPA login watcher (e.g. Tidepool email-first -> password screen)
      if (!passEl && userEl && ${pJson}) {
        let attempts = 0;
        const timer = setInterval(() => {
          attempts++;
          const nextPass = document.querySelector('input[type="password"]:not([disabled]), input[name="password"]:not([disabled])');
          if (nextPass) {
            clearInterval(timer);
            setVal(nextPass, ${pJson});
            setTimeout(() => clickSubmit(nextPass), 150);
          } else if (attempts >= 30) {
            clearInterval(timer);
          }
        }, 200);
      }

      return { filled: true, hasUser: !!userEl, hasPass: !!passEl };
    })()`;

    const res = await activeView.webContents.executeJavaScript(script, true);
    if (!res || !res.filled) {
      notify('Auto-fill: No login inputs found on this page.');
      return { ok: false, error: 'No login inputs found on this page.' };
    }

    // Fallback if Step 1 triggers a full-page redirect to Step 2 password page
    if (res.hasUser && !res.hasPass && plainPass) {
      const wc = activeView.webContents;
      const onStep2Load = () => {
        clearTimeout(expireTimer);
        setTimeout(() => {
          if (wc.isDestroyed()) return;
          const step2Script = `(() => {
            const passEl = document.querySelector('input[type="password"]:not([disabled]), input[name="password"]:not([disabled])');
            if (!passEl) return;
            passEl.focus();
            const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
            if (proto && proto.set) proto.set.call(passEl, ${pJson});
            else passEl.value = ${pJson};
            passEl.dispatchEvent(new Event('input', { bubbles: true }));
            passEl.dispatchEvent(new Event('change', { bubbles: true }));
            setTimeout(() => {
              const form = passEl.form || document.querySelector('form');
              const scope = form || document;
              const btn = Array.from(scope.querySelectorAll('button, input[type="submit"]')).find((el) => {
                if (el.disabled) return false;
                const t = ((el.innerText || el.value || '') + ' ' + (el.id || '')).toLowerCase();
                return el.type === 'submit' || /\b(log\s*in|sign\s*in|submit|continue)\b/.test(t);
              });
              if (btn) btn.click();
              else if (form && typeof form.requestSubmit === 'function') form.requestSubmit();
            }, 150);
          })()`;
          wc.executeJavaScript(step2Script, true).catch(() => {});
        }, 300);
      };
      const expireTimer = setTimeout(() => {
        try { wc.removeListener('did-finish-load', onStep2Load); } catch (_) {}
      }, 8000);
      wc.once('did-finish-load', onStep2Load);
    }

    notify(`Auto-filled login for ${tabId}`);
    return { ok: true };
  } catch (err) {
    const msg = err && err.message ? err.message : 'Auto-fill failed.';
    notify(`Auto-fill error: ${msg}`);
    return { ok: false, error: msg };
  }
});

ipcMain.handle('test-connection', async (_, payload) => {
  const serviceId = String((payload && payload.serviceId) || '').trim();
  const apiKey = String((payload && payload.apiKey) || '').trim();
  const tab = (config.tabs || []).find((t) => t.id === serviceId);
  const rawUrl = String((payload && payload.url) || (serviceId === 'nightscout' && config.nightscoutSiteUrl) || (tab && tab.url) || '').trim();
  if (!rawUrl) return { ok: false, message: 'No URL configured for this tab.' };

  const start = Date.now();
  try {
    const base = rawUrl.replace(/\/+$/, '');
    const origin = new URL(rawUrl).origin;
    if (serviceId === 'nightscout') {
      const nsOrigin = new URL(rawUrl).origin;
      if (!nsOrigin || nsOrigin === 'https://my.nightscoutpro.com') {
        return { ok: false, message: 'Set the Nightscout tab URL to your personal Nightscout site (not my.nightscoutpro.com).' };
      }
      const tokenParam = apiKey ? `token=${encodeURIComponent(apiKey)}` : '';
      const arrows = { DoubleUp: '⇈', SingleUp: '↑', FortyFiveUp: '↗', Flat: '→', FortyFiveDown: '↘', SingleDown: '↓', DoubleDown: '⇊' };
      try {
        const pebble = await httpGetJson(`${nsOrigin}/pebble${tokenParam ? '?' + tokenParam : ''}`, 4500);
        if (pebble && Array.isArray(pebble.bgs) && pebble.bgs[0] && pebble.bgs[0].sgv !== undefined) {
          const bg = pebble.bgs[0];
          const arrow = arrows[bg.direction] || '';
          return { ok: true, message: `Nightscout OK: ${bg.sgv} ${arrow} (${Date.now() - start}ms)` };
        }
      } catch (_) {}
      const entries = await httpGetJson(`${nsOrigin}/api/v1/entries/sgv.json?count=2${tokenParam ? '&' + tokenParam : ''}`, 4500);
      if (Array.isArray(entries) && entries[0] && typeof entries[0].sgv === 'number') {
        const arrow = arrows[entries[0].direction] || '';
        return { ok: true, message: `Nightscout API OK: ${Math.round(entries[0].sgv)} ${arrow} (${Date.now() - start}ms)` };
      }
      return { ok: false, message: 'Connected, but no CGM readings returned from /pebble or /api/v1/entries/sgv.json.' };
    }
    if (serviceId === 'sabnzbd' && apiKey) {
      await httpGetJson(`${base}/api?mode=version&output=json&apikey=${encodeURIComponent(apiKey)}`, 4000);
      return { ok: true, message: `SABnzbd API OK (${Date.now() - start}ms)` };
    }
    if ((serviceId === 'sonarr' || serviceId === 'radarr') && apiKey) {
      await httpGetJson(`${base}/api/v3/system/status`, 4000, { 'X-Api-Key': apiKey });
      return { ok: true, message: `${serviceId} API OK (${Date.now() - start}ms)` };
    }
    if (serviceId === 'seerr' && apiKey) {
      await httpGetJson(`${base}/api/v1/status`, 4000, { 'X-Api-Key': apiKey });
      return { ok: true, message: `Seerr API OK (${Date.now() - start}ms)` };
    }
    if (serviceId === 'tautulli' && apiKey) {
      await httpGetJson(`${base}/api/v2?apikey=${encodeURIComponent(apiKey)}&cmd=arnold`, 4000);
      return { ok: true, message: `Tautulli API OK (${Date.now() - start}ms)` };
    }
    if (serviceId === 'unraid' && apiKey) {
      const res = await httpPostJson(`${origin}/graphql`, { query: '{ info { os { platform } } }' }, 4000, { 'x-api-key': apiKey });
      if (res && res.data) return { ok: true, message: `unRAID GraphQL OK (${Date.now() - start}ms)` };
      return { ok: false, message: 'unRAID GraphQL rejected API key.' };
    }
    if (serviceId === 'pihole' && apiKey) {
      const auth = await httpPostJson(`${origin}/api/auth`, { password: apiKey }, 4000);
      if (auth && auth.session && auth.session.sid) {
        return { ok: true, message: `Pi-hole v6 Auth OK (${Date.now() - start}ms)` };
      }
    }
    // Fallback HTTP reachability check
    const parsed = new URL(rawUrl);
    const client = parsed.protocol === 'https:' ? https : http;
    const statusCode = await new Promise((resolve, reject) => {
      const req = client.get({
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: parsed.pathname || '/',
        family: 4,
        rejectUnauthorized: false,
        timeout: 4000
      }, (res) => { res.resume(); resolve(res.statusCode); });
      req.on('timeout', () => { req.destroy(); reject(new Error('Timed out (4s)')); });
      req.on('error', reject);
    });
    return { ok: statusCode >= 200 && statusCode < 500, message: `HTTP ${statusCode} (${Date.now() - start}ms)` };
  } catch (err) {
    const codePrefix = err && err.code && (!err.message || !err.message.includes(err.code)) ? `[${err.code}] ` : '';
    return { ok: false, message: `${codePrefix}${(err && err.message) || 'Connection failed'}` };
  }
});

ipcMain.handle('get-unraid-containers', async () => {
  try {
    const unraidTab = (config.tabs || []).find((t) => t.id === 'unraid');
    const rawKey = config.apiKeys && config.apiKeys.unraid;
    const apiKey = rawKey ? (rawKey.startsWith(ENC_PREFIX) ? decryptSecret(rawKey) : rawKey) : '';
    if (!unraidTab || !unraidTab.url || !apiKey) {
      return { ok: false, error: 'Configure unRAID URL and API key in Settings first.' };
    }
    const origin = new URL(unraidTab.url).origin;
    const res = await httpPostJson(
      `${origin}/graphql`,
      { query: '{ docker { containers { id names state status } } }' },
      4500,
      { 'x-api-key': apiKey }
    );
    const list = res && res.data && res.data.docker && res.data.docker.containers;
    if (!Array.isArray(list)) return { ok: false, error: 'Could not read Docker list from unRAID GraphQL.' };
    const normalized = list.map((c) => ({
      id: c.id,
      name: Array.isArray(c.names) && c.names[0] ? String(c.names[0]).replace(/^\//, '') : String(c.id).slice(0, 12),
      state: String(c.state || 'UNKNOWN').toUpperCase(),
      status: String(c.status || '')
    })).sort((a, b) => a.name.localeCompare(b.name));
    return { ok: true, containers: normalized };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Failed to query unRAID.' };
  }
});

ipcMain.handle('unraid-container-action', async (_, payload) => {
  try {
    const id = String((payload && payload.id) || '').trim();
    const action = String((payload && payload.action) || '').toLowerCase();
    if (!id || !['start', 'stop', 'restart'].includes(action)) {
      return { ok: false, error: 'Invalid container action.' };
    }
    const unraidTab = (config.tabs || []).find((t) => t.id === 'unraid');
    const rawKey = config.apiKeys && config.apiKeys.unraid;
    const apiKey = rawKey ? (rawKey.startsWith(ENC_PREFIX) ? decryptSecret(rawKey) : rawKey) : '';
    const origin = new URL(unraidTab.url).origin;
    const headers = { 'x-api-key': apiKey };

    if (action === 'restart') {
      await httpPostJson(`${origin}/graphql`, { query: `mutation { docker { stop(id: "${id}") { id } } }` }, 6000, headers);
      await httpPostJson(`${origin}/graphql`, { query: `mutation { docker { start(id: "${id}") { id } } }` }, 6000, headers);
    } else {
      await httpPostJson(`${origin}/graphql`, { query: `mutation { docker { ${action}(id: "${id}") { id } } }` }, 6000, headers);
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Container action failed.' };
  }
});

// v1.9.2: Auto-detect login forms and prompt user to auto-fill saved credentials
app.on('web-contents-created', (_, wc) => {
  wc.on('did-finish-load', () => {
    setTimeout(async () => {
      try {
        if (!mainWindow || mainWindow.isDestroyed() || wc.isDestroyed()) return;
        if (wc === mainWindow.webContents) return;
        const tabId = config && config.activeTab;
        if (!tabId) return;
        const store = loadVaultStore();
        const entry = store[tabId];
        if (!entry || (!entry.username && !entry.password)) return;

        // Confirm this webContents belongs to the currently active tab
        const tabCfg = (config.tabs || []).find((t) => t.id === tabId);
        if (tabCfg && tabCfg.url) {
          const expectedHost = new URL(tabCfg.url).hostname.toLowerCase();
          const currentHost = new URL(wc.getURL()).hostname.toLowerCase();
          const isUnraidRedirect = tabId === 'unraid' && (currentHost.endsWith('.myunraid.net') || currentHost.endsWith('.local'));
          if (expectedHost && currentHost && expectedHost !== currentHost && !isUnraidRedirect) return;
        }

        const hasLoginForm = await wc.executeJavaScript(
          `Boolean(document.querySelector('input[type="password"]:not([disabled]), input[name="password"]:not([disabled])'))`,
          true
        );
        if (hasLoginForm) {
          mainWindow.webContents.send('autofill-prompt', {
            tabId,
            label: (tabCfg && tabCfg.label) || tabId
          });
        }
      } catch (_) {}
    }, 650);
  });
});

// ============================================================================
// v1.9.3: 1-Second Real-Time SABnzbd Poller & Tab-Switch Login Form Detection
// ============================================================================
let sabFastTimer = null;
let sabIsDownloading = false;

async function pollSabRealtimeOnce() {
  try {
    if (!config || !config.telemetryEnabled || !mainWindow || mainWindow.isDestroyed()) return;
    const sabPref = (config.telemetryPrefs && config.telemetryPrefs.sabnzbd) || {};
    if (sabPref.enabled === false) return;
    const sabTab = (config.tabs || []).find((t) => t.id === 'sabnzbd' && t.enabled);
    const rawKey = config.apiKeys && config.apiKeys.sabnzbd;
    const apiKey = rawKey ? (rawKey.startsWith(ENC_PREFIX) ? decryptSecret(rawKey) : rawKey) : '';
    if (!sabTab || !sabTab.url || !apiKey) return;

    const base = sabTab.url.replace(/\/+$/, '');
    const data = await httpGetJson(`${base}/api?mode=queue&output=json&apikey=${encodeURIComponent(apiKey)}`, 2000);
    const q = data && data.queue;
    if (!q) return;

    const status = String(q.status || '').toLowerCase();
    const kbPerSec = parseFloat(q.kbpersec) || 0;
    const isActive = status === 'downloading' && kbPerSec > 0;
    sabIsDownloading = isActive;

    if (isActive) {
      let speedStr = '';
      if (kbPerSec >= 1024 * 1024) speedStr = `${(kbPerSec / (1024 * 1024)).toFixed(2)} GB/s`;
      else if (kbPerSec >= 1024) speedStr = `${(kbPerSec / 1024).toFixed(1)} MB/s`;
      else speedStr = `${Math.round(kbPerSec)} KB/s`;

      const parts = [];
      if (sabPref.speed !== false) parts.push(speedStr);
      if (sabPref.sizeLeft !== false && q.sizeleft) parts.push(`${q.sizeleft} left`);
      const text = parts.join(' • ');

      if (text && typeof lastTelemetry !== 'undefined' && lastTelemetry) {
        lastTelemetry.sabnzbd = { text, alert: false, title: `SABnzbd: ${text}` };
        mainWindow.webContents.send('tab-telemetry', lastTelemetry);
      } else if (text) {
        mainWindow.webContents.send('tab-telemetry', { sabnzbd: { text, alert: false, title: `SABnzbd: ${text}` } });
      }
    }
  } catch (_) {}
}

function startSabFastPoller() {
  if (sabFastTimer) clearInterval(sabFastTimer);
  // Check every 1s when downloading; every 5s when idle to detect a new download immediately
  let tick = 0;
  sabFastTimer = setInterval(() => {
    tick++;
    if (sabIsDownloading || tick % 5 === 0) {
      pollSabRealtimeOnce();
    }
  }, 1000);
}

app.whenReady().then(() => {
  setTimeout(startSabFastPoller, 4000);
});

async function checkActiveTabForLoginForm() {
  try {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const tabId = config && config.activeTab;
    if (!tabId) return;
    const store = loadVaultStore();
    const entry = store[tabId];
    if (!entry || (!entry.username && !entry.password)) return;

    let activeView = null;
    if (typeof tabViews !== 'undefined' && tabViews && tabViews.get) activeView = tabViews.get(tabId);
    else if (typeof views !== 'undefined' && views && views.get) activeView = views.get(tabId);
    else if (typeof viewsById !== 'undefined' && viewsById && viewsById.get) activeView = viewsById.get(tabId);
    if (!activeView || !activeView.webContents || activeView.webContents.isDestroyed()) return;

    const tabCfg = (config.tabs || []).find((t) => t.id === tabId);
    const hasLoginForm = await activeView.webContents.executeJavaScript(
      `(() => {
        if (document.querySelector('input[type="password"]:not([disabled]), input[name="password"]:not([disabled])')) return true;
        const isLoginPath = /\/(login|signin|sign-in|auth)\b/i.test(location.pathname) || /auth\./i.test(location.hostname);
        if (isLoginPath && document.querySelector('input[type="email"]:not([disabled]), input[name="username"]:not([disabled])')) return true;
        return false;
      })()`,
      true
    );
    if (hasLoginForm) {
      mainWindow.webContents.send('autofill-prompt', {
        tabId,
        label: (tabCfg && tabCfg.label) || tabId
      });
    }
  } catch (_) {}
}

ipcMain.on('switch-tab', () => {
  setTimeout(checkActiveTabForLoginForm, 350);
});

// v194-webview-shortcuts: Intercept Ctrl+Shift+L, Ctrl+K, and Ctrl+Shift+D inside WebContentsView tabs
app.on('web-contents-created', (_, wc) => {
  wc.on('before-input-event', (event, input) => {
    const hasPrimaryMod = input.control || input.meta; if (input.type !== 'keyDown' || !hasPrimaryMod || input.alt) return;
    if (!mainWindow || mainWindow.isDestroyed() || wc === mainWindow.webContents) return;

    const k = String(input.key || '').toLowerCase();
    if (input.shift && k === 'l') {
      event.preventDefault();
      mainWindow.webContents.executeJavaScript('window.unifiAPI && window.unifiAPI.autofillActiveTab && window.unifiAPI.autofillActiveTab()', true).catch(() => {});
    } else if (!input.shift && k === 'k') {
      event.preventDefault();
      mainWindow.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }))", true).catch(() => {});
    } else if (!input.shift && k === 'b') {
      event.preventDefault();
      mainWindow.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true, bubbles: true }))", true).catch(() => {});
    } else if (input.shift && k === 'd') {
      event.preventDefault();
      mainWindow.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd', ctrlKey: true, shiftKey: true, bubbles: true }))", true).catch(() => {});
    }
  });
});

// ============================================================================
// v1.9.5: Optional App Lock Screen (SHA-256 Hashed PIN / Password)
// ============================================================================
function getLockFilePath() {
  return path.join(app.getPath('userData'), 'lock.json');
}

function hashLockPin(pin) {
  return crypto.createHash('sha256').update('mace-cmd-lock::' + String(pin || '')).digest('hex');
}

function loadLockStore() {
  try {
    const p = getLockFilePath();
    if (!fs.existsSync(p)) return { enabled: false, pinHash: '' };
    return JSON.parse(fs.readFileSync(p, 'utf8')) || { enabled: false, pinHash: '' };
  } catch (_) {
    return { enabled: false, pinHash: '' };
  }
}

ipcMain.handle('get-lock-config', () => {
  const s = loadLockStore();
  return { enabled: Boolean(s.enabled && s.pinHash), hasPin: Boolean(s.pinHash) };
});

ipcMain.handle('save-lock-config', (_, payload) => {
  const cur = loadLockStore();
  const enabled = Boolean(payload && payload.enabled);
  const newPin = String((payload && payload.pin) || '').trim();
  const pinHash = newPin ? hashLockPin(newPin) : cur.pinHash;

  if (enabled && !pinHash) {
    return { ok: false, error: 'Set a PIN or password before enabling the lock screen.' };
  }
  fs.writeFileSync(getLockFilePath(), JSON.stringify({ enabled, pinHash }, null, 2), 'utf8');
  return { ok: true, enabled, hasPin: Boolean(pinHash) };
});

ipcMain.handle('verify-lock-pin', (_, pin) => {
  const cur = loadLockStore();
  if (!cur.enabled || !cur.pinHash) return { ok: true };
  return { ok: hashLockPin(String(pin || '').trim()) === cur.pinHash };
});
// === v1110-enhancements-start ===
const v1110Crypto = require('crypto');

// 1. Split-View Swap & Ratio Persistence
ipcMain.handle('swap-split-panes', () => {
  if (!config.splitMode || !config.splitTab || !config.activeTab) {
    return { ok: false, message: 'Split-View is not active.' };
  }
  const prevActive = config.activeTab;
  config.activeTab = config.splitTab;
  config.splitTab = prevActive;
  saveConfig();
  if (typeof layoutViews === 'function') layoutViews();
  if (typeof sendSplitState === 'function') sendSplitState();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('active-tab-changed', config.activeTab);
    mainWindow.webContents.send('toast', 'Swapped Split-View panes');
  }
  return { ok: true, activeTab: config.activeTab, splitTab: config.splitTab };
});

ipcMain.handle('set-split-ratio', (_, ratio) => {
  const num = Number(ratio);
  const clamped = Number.isFinite(num) ? Math.min(0.75, Math.max(0.25, num)) : 0.5;
  config.splitRatio = clamped;
  saveConfig();
  if (typeof layoutViews === 'function') layoutViews();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('toast', `Split ratio set to ${Math.round(clamped * 100)}% / ${Math.round((1 - clamped) * 100)}%`);
  }
  return { ok: true, splitRatio: clamped };
});

// 2. Per-Service Auto-Refresh Interval Control
ipcMain.handle('set-tab-reload', (_, payload) => {
  const tabId = (payload && payload.tabId) || config.activeTab;
  const sec = Math.max(0, Number(payload && payload.reloadSec) || 0);
  const tab = (config.tabs || []).find((t) => t.id === tabId);
  if (!tab) return { ok: false, message: 'Tab not found.' };
  tab.reloadSec = sec;
  saveConfig();
  if (typeof setupReloadTimer === 'function') setupReloadTimer(tab);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('toast', sec > 0 ? `${tab.label}: Auto-refresh every ${sec}s` : `${tab.label}: Auto-refresh off`);
  }
  return { ok: true, tabId, reloadSec: sec };
});

// 3. SABnzbd Speed Limit Control (100 = Unlimited, or percentage 1-100)
ipcMain.handle('sab-set-speedlimit', async (_, percent) => {
  const sabTab = (config.tabs || []).find((t) => t.id === 'sabnzbd');
  const rawKey = (config.apiKeys && config.apiKeys.sabnzbd) || '';
  const apiKey = typeof decryptSecret === 'function' ? decryptSecret(rawKey) || rawKey : rawKey;
  if (!sabTab || !apiKey) return { ok: false, message: 'SABnzbd URL or API key not configured.' };
  const base = String(sabTab.url || '').replace(/\/+$/, '');
  const val = Math.max(0, Math.min(100, Number(percent) || 100));
  const apiVal = val >= 100 ? '100' : String(val);
  try {
    await httpGetJson(`${base}/api?mode=config&name=speedlimit&value=${encodeURIComponent(apiVal)}&output=json&apikey=${encodeURIComponent(apiKey)}`, 4000);
    const label = val >= 100 ? 'Unlimited' : `${val}%`;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('toast', `SABnzbd speed limit: ${label}`);
    }
    return { ok: true, label };
  } catch (err) {
    return { ok: false, message: err.message || 'Failed to set SABnzbd speed limit.' };
  }
});

// 4. Custom Local Webhooks (Save / List / Trigger)
ipcMain.handle('get-webhooks', () => {
  return Array.isArray(config.webhooks) ? config.webhooks : [];
});

ipcMain.handle('save-webhooks', (_, list) => {
  config.webhooks = Array.isArray(list) ? list.filter((w) => w && w.name && w.url) : [];
  saveConfig();
  return { ok: true, webhooks: config.webhooks };
});

ipcMain.handle('trigger-webhook', async (_, webhook) => {
  if (!webhook || !webhook.url) return { ok: false, message: 'Invalid webhook URL.' };
  const method = String(webhook.method || 'POST').toUpperCase();
  try {
    if (method === 'GET') {
      await httpGetJson(webhook.url, 5000).catch(() => null);
    } else {
      await httpPostJson(webhook.url, webhook.payload || {}, 5000).catch(() => null);
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('toast', `Triggered webhook: ${webhook.name || webhook.url}`);
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, message: err.message || 'Webhook request failed.' };
  }
});

// 5. Passphrase-Encrypted Config + Vault Sync Bundle (Export / Import)
ipcMain.handle('export-encrypted-bundle', async (_, passphrase) => {
  const pass = String(passphrase || '').trim();
  if (pass.length < 4) return { ok: false, message: 'Passphrase must be at least 4 characters.' };
  try {
    const vaultRaw = typeof loadVaultStore === 'function' ? loadVaultStore() : {};
    const plainVault = {};
    for (const [tabId, entry] of Object.entries(vaultRaw || {})) {
      if (!entry) continue;
      plainVault[tabId] = {
        username: entry.username ? (typeof decryptSecret === 'function' ? decryptSecret(entry.username) || entry.username : entry.username) : '',
        password: entry.password ? (typeof decryptSecret === 'function' ? decryptSecret(entry.password) || entry.password : entry.password) : ''
      };
    }
    const payload = JSON.stringify({
      version: '1.11.0',
      exportedAt: new Date().toISOString(),
      config: v1133DeepDecryptSecrets(config),
      vault: plainVault
    });

    const salt = v1110Crypto.randomBytes(16);
    const iv = v1110Crypto.randomBytes(12);
    const key = v1110Crypto.scryptSync(pass, salt, 32);
    const cipher = v1110Crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    const bundle = JSON.stringify({
      format: 'mace-command-bundle-v1',
      salt: salt.toString('base64'),
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      data: encrypted.toString('base64')
    }, null, 2);

    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Encrypted Mace Command Bundle',
      defaultPath: `mace-command-sync-${new Date().toISOString().slice(0, 10)}.macebundle.json`,
      filters: [{ name: 'Mace Command Bundle', extensions: ['json'] }]
    });
    if (canceled || !filePath) return { ok: false, canceled: true };
    fs.writeFileSync(filePath, bundle, 'utf8');
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('toast', 'Encrypted sync bundle exported');
    }
    return { ok: true, filePath };
  } catch (err) {
    return { ok: false, message: err.message || 'Export failed.' };
  }
});

ipcMain.handle('import-encrypted-bundle', async (_, passphrase) => {
  const pass = String(passphrase || '').trim();
  if (pass.length < 4) return { ok: false, message: 'Passphrase must be at least 4 characters.' };
  try {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Encrypted Mace Command Bundle',
      properties: ['openFile'],
      filters: [{ name: 'Mace Command Bundle', extensions: ['json'] }]
    });
    if (canceled || !filePaths || !filePaths[0]) return { ok: false, canceled: true };
    const raw = JSON.parse(fs.readFileSync(filePaths[0], 'utf8'));
    if (raw.format !== 'mace-command-bundle-v1') {
      return { ok: false, message: 'Invalid bundle format.' };
    }
    const salt = Buffer.from(raw.salt, 'base64');
    const iv = Buffer.from(raw.iv, 'base64');
    const tag = Buffer.from(raw.tag, 'base64');
    const data = Buffer.from(raw.data, 'base64');
    const key = v1110Crypto.scryptSync(pass, salt, 32);
    const decipher = v1110Crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(decrypted);

    if (parsed.config && typeof parsed.config === 'object') {
      config = {
        ...DEFAULT_CONFIG,
        ...parsed.config,
        windowBounds: { ...DEFAULT_CONFIG.windowBounds, ...(parsed.config.windowBounds || {}) },
        apiKeys: { ...DEFAULT_CONFIG.apiKeys, ...(parsed.config.apiKeys || {}) }
      };
      saveConfig();
    }
    if (parsed.vault && typeof parsed.vault === 'object' && typeof saveVaultStore === 'function') {
      const reEncrypted = {};
      for (const [tabId, entry] of Object.entries(parsed.vault)) {
        if (!entry) continue;
        reEncrypted[tabId] = {
          username: entry.username ? (typeof encryptSecret === 'function' ? encryptSecret(entry.username) : entry.username) : '',
          password: entry.password ? (typeof encryptSecret === 'function' ? encryptSecret(entry.password) : entry.password) : ''
        };
      }
      saveVaultStore(reEncrypted);
    }
    if (typeof ensureAllConfiguredViews === 'function') ensureAllConfiguredViews();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('toast', 'Encrypted sync bundle imported! Reloading...');
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, message: 'Decryption failed (wrong passphrase or corrupted file).' };
  }
});

// 6. Live Service Health Transition Alerts merged into pollStatusesAndTelemetry() in v1.14
// === v1110-enhancements-end ===
// === v1113-nightscout-start ===
(function ensureV1113OptionalTabs() {
  try {
    if (!config || !Array.isArray(config.tabs)) return;
    const existingIds = new Set(config.tabs.map((t) => t && t.id));
    let changed = false;
    const optionalTabs = [
      { id: 'nightscout', label: 'Nightscout', url: 'https://my.nightscoutpro.com/', group: 'health', enabled: false, reloadSec: 0, customCss: '' },
      { id: 'tidepool', label: 'Tidepool', url: 'https://app.tidepool.org/login', group: 'health', enabled: false, reloadSec: 0, customCss: '' }
    ];
    for (const tab of optionalTabs) {
      if (!existingIds.has(tab.id)) {
        config.tabs.push(tab);
        changed = true;
      }
    }
    if (changed && typeof saveConfig === 'function') saveConfig();
  } catch (_) {}
})();

const V1113_NS_ARROWS = {
  DoubleUp: '⇈',
  SingleUp: '↑',
  FortyFiveUp: '↗',
  Flat: '→',
  FortyFiveDown: '↘',
  SingleDown: '↓',
  DoubleDown: '⇊'
};
let v1113LastNsAlertAt = 0;
let v1130NsCustomTitle = '';

function getNightscoutTelemetryPrefs() {
  const raw = (config && config.telemetryPrefs && config.telemetryPrefs.nightscout) || {};
  return {
    enabled: raw.enabled !== false,
    arrow: raw.arrow !== false,
    delta: raw.delta !== false,
    iob: Boolean(raw.iob),
    cob: Boolean(raw.cob),
    age: Boolean(raw.age),
    battery: Boolean(raw.battery),
    basal: Boolean(raw.basal),
    low: Number.isFinite(Number(raw.low)) && Number(raw.low) > 0 ? Number(raw.low) : 70,
    high: Number.isFinite(Number(raw.high)) && Number(raw.high) > 0 ? Number(raw.high) : 250,
    staleMin: Number.isFinite(Number(raw.staleMin)) && Number(raw.staleMin) > 0 ? Number(raw.staleMin) : 15
  };
}

async function pollNightscoutTelemetryOnce() {
  try {
    const nsTab = (config.tabs || []).find((t) => t && t.id === 'nightscout' && t.enabled && t.url);
    if (!nsTab) return;

    const prefs = getNightscoutTelemetryPrefs();
    if (!prefs.enabled) {

    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('tab-telemetry', { nightscout: null });
      }
      return;
    }

    const siteUrl = String((config && config.nightscoutSiteUrl) || nsTab.url || '').trim();
    const base = new URL(siteUrl).origin;
    if (!base || base === 'https://my.nightscoutpro.com') return;

    const rawToken = (config.apiKeys && config.apiKeys.nightscout) || '';
    const token = rawToken && typeof decryptSecret === 'function' ? (decryptSecret(rawToken) || rawToken) : rawToken;
    const tokenParam = token ? `token=${encodeURIComponent(token)}` : '';

    // Resolve active Nightscout profile name once per base URL (cached)
    if (!global.__nsResolvedLabelCache) global.__nsResolvedLabelCache = new Map();
    if (global.__nsResolvedLabelCache.has(base)) {
      const cachedLabel = global.__nsResolvedLabelCache.get(base);
      if (cachedLabel) v1130NsCustomTitle = cachedLabel;
    } else {
      try {
        let resolvedLabel = '';
        try {
          const swRes = await httpGetJson(`${base}/api/v1/treatments.json?find[eventType]=Profile%20Switch&count=1${tokenParam ? '&' + tokenParam : ''}`, 3500);
          const sw = Array.isArray(swRes) && swRes[0] ? swRes[0] : null;
          if (sw && typeof sw.profile === 'string' && sw.profile.trim() && sw.profile.trim().toLowerCase() !== 'default') {
            resolvedLabel = sw.profile.trim();
          }
        } catch (_) {}

        if (!resolvedLabel) {
          try {
            const profRes = await httpGetJson(`${base}/api/v1/profile.json?count=1${tokenParam ? '&' + tokenParam : ''}`, 3500);
            const p0 = Array.isArray(profRes) && profRes[0] ? profRes[0] : null;
            const defProf = p0 && typeof p0.defaultProfile === 'string' ? p0.defaultProfile.trim() : '';
            const firstStoreKey = p0 && p0.store && typeof p0.store === 'object' ? Object.keys(p0.store)[0] : '';
            const cand = defProf || firstStoreKey || ''; if (cand && cand.toLowerCase() !== 'default') resolvedLabel = cand;
          } catch (_) {}
        }

        if (!resolvedLabel) {
          try {
            const stRes = await httpGetJson(`${base}/api/v1/status.json${tokenParam ? '?' + tokenParam : ''}`, 3500);
            const ct = String((stRes && stRes.settings && stRes.settings.customTitle) || (stRes && stRes.name) || '').trim();
            if (ct && ct.toLowerCase() !== 'nightscout') resolvedLabel = ct;
          } catch (_) {}
        }

        if (resolvedLabel) {
          v1130NsCustomTitle = resolvedLabel;
          global.__nsResolvedLabelCache.set(base, resolvedLabel);
        }
        console.log('[nightscout] base:', base, 'resolvedLabel:', resolvedLabel || '(none -> CGM)');
      } catch (_) {}
    }

    let sgv = null;
    let direction = '';
    let deltaVal = null;
    let readingMs = null;
    let iob = null;
    let cob = null;

    // 1. Prefer /pebble (includes 5-min bgdelta, IOB, COB)
    try {
      const pebbleUrl = `${base}/pebble${tokenParam ? '?' + tokenParam : ''}`;
      const pebble = await httpGetJson(pebbleUrl, 4500);
      if (pebble && Array.isArray(pebble.bgs) && pebble.bgs[0] && pebble.bgs[0].sgv !== undefined) {
        const bg = pebble.bgs[0];
        sgv = Math.round(Number(bg.sgv));
        direction = bg.direction || '';
        if (bg.bgdelta !== undefined && bg.bgdelta !== null && !Number.isNaN(Number(bg.bgdelta))) {
          deltaVal = Math.round(Number(bg.bgdelta));
        }
        if (bg.datetime) readingMs = Number(bg.datetime);
        if (bg.iob !== undefined && bg.iob !== null && bg.iob !== '') iob = bg.iob;
        if (bg.cob !== undefined && bg.cob !== null && bg.cob !== '') cob = bg.cob;
      }
    } catch (_) {}

    // 2. Fallback to /api/v1/entries/sgv.json
    if (sgv === null || Number.isNaN(sgv)) {
      const apiUrl = `${base}/api/v1/entries/sgv.json?count=2${tokenParam ? '&' + tokenParam : ''}`;
      const entries = await httpGetJson(apiUrl, 4500);
      if (!Array.isArray(entries) || entries.length === 0 || typeof entries[0].sgv !== 'number') return;
      const latest = entries[0];
      const prev = entries[1];
      sgv = Math.round(latest.sgv);
      direction = latest.direction || '';
      if (prev && typeof prev.sgv === 'number') deltaVal = sgv - Math.round(prev.sgv);
      if (latest.date) readingMs = Number(latest.date);
    }

    const arrow = V1113_NS_ARROWS[direction] || '';
    const ageMin = readingMs ? Math.max(0, Math.round((Date.now() - readingMs) / 60000)) : 0;
    const isLow = sgv <= prefs.low;
    const isHigh = sgv >= prefs.high;
    const isStale = ageMin >= prefs.staleMin;
    const isAlert = isLow || isHigh;
    const zone = isAlert ? 'alert' : (isStale ? 'stale' : (sgv >= prefs.high - 30 || sgv <= prefs.low + 15 ? 'warn' : 'ok'));

    const leadParts = [String(sgv)];
    if (prefs.arrow && arrow) leadParts.push(arrow);
    if (prefs.delta && deltaVal !== null) leadParts.push(deltaVal >= 0 ? `+${deltaVal}` : `${deltaVal}`);
    const pillParts = [leadParts.join(' ')];
    if (prefs.iob && iob !== null) pillParts.push(`${iob}u IOB`);
    if (prefs.cob && cob !== null) pillParts.push(`${cob}g COB`);
    if (prefs.age || isStale) pillParts.push(`${ageMin}m`);
    if (prefs.battery || prefs.basal) {
      try {
        let batt = null;
        let rate = null;

                                                // 1. Check devicestatus.json FIRST (handles loop/insiight/twiist AND standalone pump entries)
        const nowMs = Date.now();
        let loopTs = null;
        let loopFailed = false;
        let loopOpen = false;
        let loopSuspended = false;
        let basalSource = 'none';
        let twiistNetBasal = null;
        const ds = await httpGetJson(`${base}/api/v1/devicestatus.json?count=30${tokenParam ? '&' + tokenParam : ''}`, 4500).catch(() => null);
        const list = Array.isArray(ds) ? ds : [];
        for (const st of list) {
          if (!st) continue;
          if (batt === null) {
            const b = st.uploaderBattery ?? (st.uploader && st.uploader.battery) ?? (st.pump && st.pump.battery && st.pump.battery.percent);
            if (typeof b === 'number' && !Number.isNaN(b)) batt = b;
          }
          const loopObj = st.loop || st.openaps || st.insiight || st.twiist || null;
          if (loopTs === null && loopObj) {
            const tsCand = Date.parse((loopObj.enacted && loopObj.enacted.timestamp) || loopObj.timestamp || st.created_at || '') || Number(st.mills);
            if (Number.isFinite(tsCand) && tsCand > 0) {
              loopTs = tsCand;
              if (loopObj.failureReason) loopFailed = true;
              const p0 = (list[0] && list[0].pump) || st.pump || null;
              const p0St = p0 && p0.status;
              const twCol = String((st.twiist && st.twiist.loopRingColor) || "").toLowerCase();
              if ((p0 && p0.suspended === true) || (p0St && (p0St.suspended === true || String(p0St.status || "").toLowerCase() === "suspended")) || twCol === "gray" || twCol === "grey") {
                loopSuspended = true;
              }
              if (loopObj.dosingEnabled === false || loopObj.closedLoop === false || loopObj.openLoop === true) {
                loopOpen = true;
              }
            }
          }
          if (prefs.basal && rate === null) {
            const pumpSt = st.pump && st.pump.status;
            const lObj = loopObj || {};
            const enacted = lObj.enacted || lObj.basal || st.basal || null;
            if (pumpSt && (pumpSt.suspended === true || String(pumpSt.status || '').toLowerCase() === 'suspended')) {
              rate = 0;
              basalSource = 'pump-suspended';
            } else {
              if (st.twiist && st.twiist.netBasalUnitsPerHour != null && Number.isFinite(Number(st.twiist.netBasalUnitsPerHour))) {
                twiistNetBasal = Number(st.twiist.netBasalUnitsPerHour);
              }
              const r = (st.twiist && st.twiist.basalRateUnitsPerHour)
                ?? (enacted && (enacted.rate ?? enacted.absolute))
                ?? (st.pump && st.pump.extended && (st.pump.extended.TempBasalAbsoluteRate ?? st.pump.extended.BaseBasalRate))
                ?? (pumpSt && pumpSt.basal)
                ?? (st.pump && st.pump.basal)
                ?? st.rate;
              if (r !== undefined && r !== null && Number.isFinite(Number(r))) {
                rate = Number(r);
                basalSource = 'devicestatus';
              }
            }
          }
          if (batt !== null && loopTs !== null && (!prefs.basal || rate !== null)) break;
        }

        // 2. Check latest basal treatment from treatments.json
        if (prefs.basal && rate === null) {
          const tr = await httpGetJson(`${base}/api/v1/treatments.json?count=25${tokenParam ? '&' + tokenParam : ''}`, 3500).catch(() => null);
          const tList = Array.isArray(tr) ? tr : [];
          const tb = tList.find((t) => {
            if (!t || (t.rate == null && t.absolute == null)) return false;
            const tMs = Number(t.mills) || Date.parse(t.created_at || t.timestamp || '');
            const durMin = Number(t.duration);
            if (Number.isFinite(tMs) && Number.isFinite(durMin) && durMin > 0 && nowMs > (tMs + durMin * 60000)) {
              return false;
            }
            return true;
          });
          if (tb) {
            const r = tb.rate != null ? Number(tb.rate) : Number(tb.absolute);
            if (Number.isFinite(r)) {
              rate = r;
              basalSource = 'treatment';
            }
          }
        }

        // 3. Fallback to Nightscout /api/v2/properties/basal
        if (prefs.basal && rate === null) {
          const prop = await httpGetJson(`${base}/api/v2/properties/basal${tokenParam ? '?' + tokenParam : ''}`, 3500).catch(() => null);
          const pb = prop && prop.basal;
          let pr = (pb && pb.current && (pb.current.tempbasal ?? pb.current.basal ?? pb.current.rate))
            ?? (pb && pb.basal);
          if ((pr === undefined || pr === null) && pb && typeof pb.display === 'string') {
            const m = pb.display.match(/([\d.]+)/);
            if (m) pr = Number(m[1]);
          }
          if (pr !== undefined && pr !== null && Number.isFinite(Number(pr))) {
            rate = Number(pr);
            basalSource = 'v2-properties';
          }
        }

        // 4. Always resolve scheduled basal rate from active profile (cached 10m) to compute +/- delta
        let scheduledRate = null;
        if (prefs.basal) {
          if (!global.__nsProfileCache) global.__nsProfileCache = { base: '', fetchedAt: 0, sched: null };
          let basalSched = null;
          if (global.__nsProfileCache.base === base && (Date.now() - global.__nsProfileCache.fetchedAt) < 10 * 60 * 1000) {
            basalSched = global.__nsProfileCache.sched;
          } else {
            const profRes = await httpGetJson(`${base}/api/v1/profile.json?count=1${tokenParam ? '&' + tokenParam : ''}`, 3500).catch(() => null);
            const latestProf = Array.isArray(profRes) && profRes[0] ? profRes[0] : null;
            const defName = latestProf && latestProf.defaultProfile;
            const activeProf = defName && latestProf.store ? latestProf.store[defName] : null;
            basalSched = activeProf && Array.isArray(activeProf.basal) ? activeProf.basal : null;
            if (basalSched) global.__nsProfileCache = { base, fetchedAt: Date.now(), sched: basalSched };
          }
          if (basalSched && basalSched.length) {
            const now = new Date();
            const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
            let matched = basalSched[0];
            for (const entry of basalSched) {
              let sec = Number(entry.timeAsSeconds);
              if (!Number.isFinite(sec) && typeof entry.time === 'string') {
                const parts = entry.time.split(':').map(Number);
                sec = ((parts[0] || 0) * 3600) + ((parts[1] || 0) * 60);
              }
              if (Number.isFinite(sec) && sec <= nowSec) matched = entry;
            }
            if (matched && matched.value !== undefined && !Number.isNaN(Number(matched.value))) {
              scheduledRate = Number(matched.value);
            }
          }
          if (rate === null && scheduledRate !== null) rate = scheduledRate;
        }

        if (prefs.battery && batt !== null) pillParts.push(`${Math.round(batt)}%`);
        if (prefs.basal && rate !== null) pillParts.push(`${rate.toFixed(2).replace(/\.?0+$/, '')}u/hr`);
        if (prefs.basal && rate !== null && scheduledRate !== null) {
          global.__nsLastCurrentBasal = rate;
          global.__nsLastBasalDelta = twiistNetBasal !== null ? Number(twiistNetBasal.toFixed(2)) : Number((rate - scheduledRate).toFixed(2));
          global.__nsLastScheduledBasal = scheduledRate;
        } else {
          global.__nsLastBasalDelta = null;
          global.__nsLastScheduledBasal = scheduledRate;
        }
        if (loopTs !== null) {
          const lAge = Math.max(0, Math.round((Date.now() - loopTs) / 60000));
          global.__nsLastLoopAgeMin = lAge;
          global.__nsLastLoopStatus = (loopSuspended || basalSource === 'pump-suspended') ? 'suspended' : (loopFailed ? 'error' : (lAge <= 10 ? 'ok' : (lAge <= 15 ? 'warn' : 'error')));
          global.__nsLastLoopOpen = loopOpen;
        } else {
          global.__nsLastLoopAgeMin = null;
          global.__nsLastLoopStatus = '';
          global.__nsLastLoopOpen = false;
        }
      } catch (_) {}
    }
    const text = pillParts.join(' \u2022 ');
    const basalDelta = typeof global.__nsLastBasalDelta === 'number' ? global.__nsLastBasalDelta : null;
    const scheduledBasal = typeof global.__nsLastScheduledBasal === 'number' ? global.__nsLastScheduledBasal : null;
    const loopAgeMin = typeof global.__nsLastLoopAgeMin === 'number' ? global.__nsLastLoopAgeMin : null;
    const loopStatus = typeof global.__nsLastLoopStatus === 'string' ? global.__nsLastLoopStatus : '';
    const loopOpenFlag = Boolean(global.__nsLastLoopOpen);

    const extras = [];
    if (iob !== null) extras.push(`IOB ${iob}u`);
    if (cob !== null) extras.push(`COB ${cob}g`);
    extras.push(`${ageMin}m ago`);
    const title = `Nightscout CGM: ${sgv}${arrow ? ' ' + arrow : ''} mg/dL • ${extras.join(' • ')}`;

    const nsPayload = { text, alert: isAlert, zone, title, tooltip: title, label: v1130NsCustomTitle || 'CGM', basalDelta, scheduledBasal, loopStatus, loopAgeMin, loopOpen: loopOpenFlag };
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (typeof lastTelemetry === 'object' && lastTelemetry !== null) {
        lastTelemetry.nightscout = nsPayload;
      }
      mainWindow.webContents.send('tab-telemetry', { nightscout: nsPayload });
    }

    if (typeof handleNightscoutGoveeAutomation === 'function') handleNightscoutGoveeAutomation({ sgv, isLow, isHigh, isStale, zone });
    if ((isAlert || isStale) && Date.now() >= (typeof nsSnoozeUntil === "number" ? nsSnoozeUntil : 0) && (Date.now() - v1113LastNsAlertAt) > 15 * 60 * 1000) {
      v1113LastNsAlertAt = Date.now();
      if (typeof sendDesktopNotification === 'function') {
        const heading = isLow
          ? `Nightscout LOW: ${sgv} ${arrow}`
          : (isHigh ? `Nightscout HIGH: ${sgv} ${arrow}` : `Nightscout Stale Data (${ageMin}m ago)`);
        sendDesktopNotification(heading, `Current reading: ${text} mg/dL (${extras.join(', ')})`, 'nightscout');
      }
    }
  } catch (_) {}
}

ipcMain.handle('poll-nightscout-now', async () => {
  await pollNightscoutTelemetryOnce();
  return { ok: true };
});

ipcMain.handle('open-nightscout-admin', () => {
  try {
    if (typeof switchToTab === 'function') switchToTab('nightscout');
    let nsView = null;
    if (typeof tabViews !== 'undefined' && tabViews && tabViews.get) nsView = tabViews.get('nightscout');
    else if (typeof views !== 'undefined' && views && views.get) nsView = views.get('nightscout');
    else if (typeof viewsById !== 'undefined' && viewsById && viewsById.get) nsView = viewsById.get('nightscout');
    if (nsView && nsView.webContents && !nsView.webContents.isDestroyed()) {
      nsView.webContents.loadURL('https://my.nightscoutpro.com/');
      return { ok: true };
    }
    return { ok: false, message: 'Nightscout tab is not enabled.' };
  } catch (err) {
    return { ok: false, message: err.message || 'Failed to open Nightscout Pro Admin.' };
  }
});

setTimeout(pollNightscoutTelemetryOnce, 12000);
setInterval(pollNightscoutTelemetryOnce, 60000);
// === v1113-nightscout-end ===

// === v1130-ical-nest-start ===
function fetchTextUrl(rawUrl, timeoutMs = 8000, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 5) return reject(new Error('Too many redirects'));
    let normalized = String(rawUrl || '').trim();
    if (/^webcal:\/\//i.test(normalized)) normalized = normalized.replace(/^webcal:\/\//i, 'https://');
    let parsed;
    try { parsed = new URL(normalized); } catch (e) { return reject(e); }
    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.get({
      hostname: parsed.hostname,
      port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
      path: `${parsed.pathname}${parsed.search}`,
      headers: { 'User-Agent': 'Mace-Command-Calendar' },
      family: 4,
      rejectUnauthorized: false,
      timeout: timeoutMs
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve(fetchTextUrl(new URL(res.headers.location, normalized).toString(), timeoutMs, redirects + 1));
      }
      if (res.statusCode && res.statusCode >= 400) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      let data = '';
      res.on('data', (c) => { data += c.toString('utf8'); });
      res.on('end', () => resolve(data));
    });
    req.on('timeout', () => { req.destroy(); reject(new Error('Timed out')); });
    req.on('error', reject);
  });
}

function parseIcsDate(rawVal) {
  const clean = String(rawVal || '').trim();
  const mDate = clean.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (mDate) {
    return { date: new Date(Number(mDate[1]), Number(mDate[2]) - 1, Number(mDate[3])), allDay: true };
  }
  const mDt = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (mDt) {
    const isUtc = mDt[7] === 'Z';
    const d = isUtc
      ? new Date(Date.UTC(Number(mDt[1]), Number(mDt[2]) - 1, Number(mDt[3]), Number(mDt[4]), Number(mDt[5]), Number(mDt[6])))
      : new Date(Number(mDt[1]), Number(mDt[2]) - 1, Number(mDt[3]), Number(mDt[4]), Number(mDt[5]), Number(mDt[6]));
    return { date: d, allDay: false };
  }
  return null;
}

function parseTodayEventsFromIcs(icsText) {
  const unfolded = String(icsText || '').replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const dayNames = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const todayDayCode = dayNames[now.getDay()];

  const toLocalDateKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dayDiff = (a, b) => {
    const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((utcB - utcA) / 86400000);
  };

  const events = [];
  let cur = null;

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { cur = { exdates: [] }; continue; }
    if (line === 'END:VEVENT') {
      if (cur && cur.dtstart && cur.summary) {
        const parsedStart = parseIcsDate(cur.dtstart);
        if (parsedStart) {
          const startDate = parsedStart.date;
          const parsedEnd = cur.dtend ? parseIcsDate(cur.dtend) : null;

          // Check EXDATE exclusions for today
          const isExcludedToday = cur.exdates.some((exRaw) => {
            const pEx = parseIcsDate(exRaw);
            return pEx && toLocalDateKey(pEx.date) === todayKey;
          });

          let matchesToday = false;
          if (!isExcludedToday) {
            if (parsedStart.allDay && parsedEnd) {
              // ICS all-day DTEND is exclusive (e.g., Dec 1..Dec 7 means Dec 1 through Dec 6)
              const endExclusive = parsedEnd.date;
              matchesToday = startDate <= startOfToday && endExclusive > startOfToday;
            } else if (parsedEnd) {
              matchesToday = startDate <= endOfToday && parsedEnd.date >= startOfToday;
            } else {
              matchesToday = toLocalDateKey(startDate) === todayKey;
            }

            if (!matchesToday && cur.rrule && !cur.recurrenceId) {
              const parts = {};
              String(cur.rrule).split(';').forEach((kv) => {
                const [k, v] = kv.split('=');
                if (k && v) parts[k.toUpperCase()] = v.toUpperCase();
              });

              const freq = parts.FREQ || '';
              const interval = Math.max(1, parseInt(parts.INTERVAL || '1', 10) || 1);
              const count = parts.COUNT ? parseInt(parts.COUNT, 10) : null;
              const untilParsed = parts.UNTIL ? parseIcsDate(parts.UNTIL) : null;
              const withinUntil = !untilParsed || startOfToday <= untilParsed.date;
              const diffDays = dayDiff(startDate, startOfToday);

              if (diffDays >= 0 && withinUntil) {
                if (freq === 'DAILY') {
                  if (diffDays % interval === 0) {
                    const occIndex = Math.floor(diffDays / interval) + 1;
                    if (!count || occIndex <= count) matchesToday = true;
                  }
                } else if (freq === 'WEEKLY') {
                  const byDays = parts.BYDAY ? parts.BYDAY.split(',').map((s) => s.replace(/[^A-Z]/g, '')) : [dayNames[startDate.getDay()]];
                  const startWeekSun = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() - startDate.getDay());
                  const todayWeekSun = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
                  const diffWeeks = Math.round(dayDiff(startWeekSun, todayWeekSun) / 7);
                  if (diffWeeks >= 0 && diffWeeks % interval === 0 && byDays.includes(todayDayCode)) {
                    const approxOcc = Math.floor(diffWeeks / interval) * byDays.length + 1;
                    if (!count || approxOcc <= count) matchesToday = true;
                  }
                } else if (freq === 'MONTHLY') {
                  const diffMonths = (now.getFullYear() - startDate.getFullYear()) * 12 + (now.getMonth() - startDate.getMonth());
                  if (diffMonths >= 0 && diffMonths % interval === 0 && startDate.getDate() === now.getDate()) {
                    const occIndex = Math.floor(diffMonths / interval) + 1;
                    if (!count || occIndex <= count) matchesToday = true;
                  }
                } else if (freq === 'YEARLY') {
                  const diffYears = now.getFullYear() - startDate.getFullYear();
                  if (diffYears >= 0 && diffYears % interval === 0 && startDate.getMonth() === now.getMonth() && startDate.getDate() === now.getDate()) {
                    const occIndex = Math.floor(diffYears / interval) + 1;
                    if (!count || occIndex <= count) matchesToday = true;
                  }
                }
              }
            }
          }

          if (matchesToday) {
            events.push({
              summary: cur.summary.replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\n/g, ' ').trim(),
              allDay: parsedStart.allDay,
              sortKey: parsedStart.allDay ? -1 : (startDate.getHours() * 60 + startDate.getMinutes()),
              timeLabel: parsedStart.allDay ? 'All Day' : startDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
            });
          }
        }
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).split(';')[0].toUpperCase();
    const val = line.slice(colonIdx + 1);
    if (key === 'SUMMARY') cur.summary = val;
    else if (key === 'DTSTART') cur.dtstart = val;
    else if (key === 'DTEND') cur.dtend = val;
    else if (key === 'RRULE') cur.rrule = val;
    else if (key === 'RECURRENCE-ID') cur.recurrenceId = val;
    else if (key === 'EXDATE') {
      val.split(',').forEach((v) => { if (v.trim()) cur.exdates.push(v.trim()); });
    }
  }

  // Deduplicate identical events within the same feed
  const seen = new Set();
  const unique = [];
  for (const ev of events.sort((a, b) => a.sortKey - b.sortKey)) {
    const sig = `${ev.summary.toLowerCase()}|${ev.timeLabel}`;
    if (seen.has(sig)) continue;
    seen.add(sig);
    unique.push(ev);
  }
  return unique.slice(0, 12);
}

async function pollIcalAgendaOnce() {
  const url = String((config && config.icalUrl) || '').trim();
  if (!url) {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('agenda-updated', { configured: false, events: [] });
    return { configured: false, events: [] };
  }
  try {
    const ics = await fetchTextUrl(url, 8000);
    const events = parseTodayEventsFromIcs(ics);
    const payload = { configured: true, events, updatedAt: Date.now() };
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('agenda-updated', payload);
    return payload;
  } catch (err) {
    const payload = { configured: true, events: [], error: err && err.message ? err.message : 'Calendar fetch failed' };
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('agenda-updated', payload);
    return payload;
  }
}

ipcMain.handle('get-today-agenda', async () => pollIcalAgendaOnce());

// --- Direct Google Nest SDM API ---
let nestAccessToken = '';
let nestTokenExpiresAt = 0;
let lastNestState = null;

function getDecryptedNestConfig(override) {
  const raw = { ...((config && config.nestConfig) || {}), ...(override || {}) };
  return {
    projectId: String(raw.projectId || '').trim(),
    clientId: String(raw.clientId || '').trim(),
    clientSecret: raw.clientSecret ? (decryptSecret(raw.clientSecret) || raw.clientSecret) : '',
    refreshToken: raw.refreshToken ? (decryptSecret(raw.refreshToken) || raw.refreshToken) : '',
    deviceId: String(raw.deviceId || '').trim()
  };
}

function httpPostFormJson(rawUrl, formObj, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(rawUrl);
    const bodyStr = new URLSearchParams(formObj).toString();
    const req = https.request({
      hostname: parsed.hostname,
      port: parsed.port || 443,
      path: `${parsed.pathname}${parsed.search}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(bodyStr)
      },
      family: 4,
      timeout: timeoutMs
    }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c.toString('utf8'); });
      res.on('end', () => {
        try {
          const json = JSON.parse(body);
          if (res.statusCode >= 400) return reject(new Error(json.error_description || json.error || `HTTP ${res.statusCode}`));
          resolve(json);
        } catch (e) { reject(e); }
      });
    });
    req.on('timeout', () => { req.destroy(); reject(new Error('OAuth request timed out')); });
    req.on('error', reject);
    req.write(bodyStr);
    req.end();
  });
}

async function ensureNestToken(nc, forceRefresh = false) {
  if (!forceRefresh && nestAccessToken && Date.now() < nestTokenExpiresAt - 60000) {
    return nestAccessToken;
  }
  if (!nc.clientId || !nc.clientSecret || !nc.refreshToken) {
    throw new Error('Missing Nest OAuth credentials.');
  }
  const tok = await httpPostFormJson('https://www.googleapis.com/oauth2/v4/token', {
    client_id: nc.clientId,
    client_secret: nc.clientSecret,
    refresh_token: nc.refreshToken,
    grant_type: 'refresh_token'
  });
  if (!tok || !tok.access_token) throw new Error('Failed to refresh Google OAuth token.');
  nestAccessToken = tok.access_token;
  nestTokenExpiresAt = Date.now() + ((Number(tok.expires_in) || 3500) * 1000);
  return nestAccessToken;
}

function cToF(c) { return Math.round((Number(c) * 9 / 5) + 32); }
function fToC(f) { return Number((((Number(f) - 32) * 5) / 9).toFixed(2)); }

async function pollNestStateOnce(override) {
  const nc = getDecryptedNestConfig(override);
  if (!nc.projectId || !nc.clientId || !nc.clientSecret || !nc.refreshToken) {
    lastNestState = { configured: false };
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('nest-updated', lastNestState);
    return lastNestState;
  }
  try {
    const token = await ensureNestToken(nc, Boolean(override));
    const listRes = await httpGetJson(
      `https://smartdevicemanagement.googleapis.com/v1/enterprises/${encodeURIComponent(nc.projectId)}/devices`,
      6000,
      { Authorization: `Bearer ${token}` }
    );
    const devices = Array.isArray(listRes && listRes.devices) ? listRes.devices : [];
    const therm = devices.find((d) =>
      (nc.deviceId && d.name && d.name.endsWith(nc.deviceId)) ||
      (d && d.type === 'sdm.devices.types.THERMOSTAT')
    );
    if (!therm) throw new Error('No Nest Thermostat found in this SDM project.');

    const tr = therm.traits || {};
    const tempC = tr['sdm.devices.traits.Temperature']?.ambientTemperatureCelsius;
    const hum = tr['sdm.devices.traits.Humidity']?.ambientHumidityPercent;
    const mode = tr['sdm.devices.traits.ThermostatMode']?.mode || 'OFF';
    const eco = tr['sdm.devices.traits.ThermostatEco']?.mode || 'OFF';
    const hvac = tr['sdm.devices.traits.ThermostatHvac']?.status || 'OFF';
    const sp = tr['sdm.devices.traits.ThermostatTemperatureSetpoint'] || {};
    const heatF = typeof sp.heatCelsius === 'number' ? cToF(sp.heatCelsius) : null;
    const coolF = typeof sp.coolCelsius === 'number' ? cToF(sp.coolCelsius) : null;

    lastNestState = {
      configured: true,
      ok: true,
      deviceName: therm.name,
      ambientF: typeof tempC === 'number' ? cToF(tempC) : null,
      humidity: typeof hum === 'number' ? Math.round(hum) : null,
      mode,
      eco,
      hvac,
      heatF,
      coolF
    };
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('nest-updated', lastNestState);
    return lastNestState;
  } catch (err) {
    console.log('[Nest SDM] Poll failed:', err && err.message ? err.message : err);
    const errState = { configured: true, ok: false, error: err && err.message ? err.message : 'Nest SDM error' };
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('nest-updated', errState);
    return errState;
  }
}

ipcMain.handle('get-nest-state', async () => pollNestStateOnce());
ipcMain.handle('test-nest-connection', async (_, payload) => pollNestStateOnce(payload));

ipcMain.handle('nest-command', async (_, payload) => {
  try {
    const nc = getDecryptedNestConfig();
    const token = await ensureNestToken(nc);
    const state = (lastNestState && lastNestState.deviceName) ? lastNestState : await pollNestStateOnce();
    if (!state || !state.deviceName) return { ok: false, error: 'Thermostat not connected.' };

    const action = String(payload && payload.action || '');
    let command = '';
    let params = {};

    if (action === 'setMode') {
      const m = String(payload.mode || 'HEAT').toUpperCase();
      if (m === 'ECO') {
        command = 'sdm.devices.commands.ThermostatEco.SetMode';
        params = { mode: 'MANUAL_ECO' };
      } else {
        // Exit Eco first if active
        if (state.eco === 'MANUAL_ECO') {
          await httpPostJson(`https://smartdevicemanagement.googleapis.com/v1/${state.deviceName}:executeCommand`, {
            command: 'sdm.devices.commands.ThermostatEco.SetMode',
            params: { mode: 'OFF' }
          }, 5000, { Authorization: `Bearer ${token}` }).catch(() => {});
        }
        command = 'sdm.devices.commands.ThermostatMode.SetMode';
        params = { mode: m };
      }
    } else if (action === 'nudgeTemp') {
      const deltaF = Number(payload.deltaF) || 0;
      if (state.mode === 'COOL' && state.coolF !== null) {
        command = 'sdm.devices.commands.ThermostatTemperatureSetpoint.SetCool';
        params = { coolCelsius: fToC(state.coolF + deltaF) };
      } else if (state.mode === 'HEATCOOL' && state.heatF !== null && state.coolF !== null) {
        command = 'sdm.devices.commands.ThermostatTemperatureSetpoint.SetRange';
        params = { heatCelsius: fToC(state.heatF + deltaF), coolCelsius: fToC(state.coolF + deltaF) };
      } else {
        const baseF = state.heatF !== null ? state.heatF : (state.ambientF || 68);
        command = 'sdm.devices.commands.ThermostatTemperatureSetpoint.SetHeat';
        params = { heatCelsius: fToC(baseF + deltaF) };
      }
    } else {
      return { ok: false, error: 'Unknown Nest command.' };
    }

    await httpPostJson(
      `https://smartdevicemanagement.googleapis.com/v1/${state.deviceName}:executeCommand`,
      { command, params },
      6000,
      { Authorization: `Bearer ${token}` }
    );
    const refreshed = await pollNestStateOnce();
    return { ok: true, state: refreshed };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Nest command failed.' };
  }
});

setTimeout(() => { pollNestStateOnce(); }, 8000);
setInterval(() => pollNestStateOnce(), 60 * 1000);
// === v1130-ical-nest-end ===

// === v1130-multical-bosch-start ===
function getConfiguredCalendars() {
  const list = Array.isArray(config && config.calendars) ? config.calendars.filter((c) => c && c.url) : [];
  if (list.length > 0) return list;
  if (config && config.icalUrl && String(config.icalUrl).trim()) {
    return [{ id: 'default', name: 'Calendar', url: String(config.icalUrl).trim(), color: '#8b5cf6' }];
  }
  return [];
}

async function pollAllCalendarsOnce() {
  const cals = getConfiguredCalendars();
  if (!cals.length) {
    const empty = { configured: false, events: [] };
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('agenda-updated', empty);
    return empty;
  }
  const allEvents = [];
  const errors = [];
  await Promise.all(cals.map(async (cal) => {
    try {
      const ics = await fetchTextUrl(cal.url, 8000);
      const evs = parseTodayEventsFromIcs(ics);
      evs.forEach((ev) => {
        allEvents.push({
          ...ev,
          calendarName: cal.name || 'Calendar',
          color: cal.color || '#8b5cf6'
        });
      });
    } catch (err) {
      errors.push(`${cal.name || 'Calendar'}: ${(err && err.message) || 'fetch failed'}`);
    }
  }));
  allEvents.sort((a, b) => a.sortKey - b.sortKey);
  const dedupedAll = [];
  const seenAll = new Set();
  for (const ev of allEvents) {
    const sig = (String(ev.summary || '').toLowerCase().trim()) + '|' + (ev.timeLabel || '');
    if (seenAll.has(sig)) continue;
    seenAll.add(sig);
    dedupedAll.push(ev);
  }
  const payload = {
    configured: true,
    events: dedupedAll.slice(0, 15),
    error: allEvents.length === 0 && errors.length ? errors[0] : '',
    updatedAt: Date.now()
  };
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('agenda-updated', payload);
  return payload;
}

ipcMain.removeHandler('get-today-agenda');
ipcMain.handle('get-today-agenda', async () => pollAllCalendarsOnce());

// --- Bosch Home Connect Direct API ---
let boschAccessToken = '';
let boschTokenExpiresAt = 0;
let lastBoschState = null;
let lastBoschOpState = '';
let boschSseReq = null;

function getDecryptedBoschConfig(override) {
  const raw = { ...((config && config.boschConfig) || {}), ...(override || {}) };
  return {
    clientId: String(raw.clientId || '').trim(),
    clientSecret: raw.clientSecret ? (decryptSecret(raw.clientSecret) || raw.clientSecret) : '',
    refreshToken: raw.refreshToken ? (decryptSecret(raw.refreshToken) || raw.refreshToken) : '',
    haId: String(raw.haId || '').trim(),
    rinseAidLow: Boolean(raw.rinseAidLow)
  };
}

async function ensureBoschToken(bc, forceRefresh = false) {
  if (!forceRefresh && boschAccessToken && Date.now() < boschTokenExpiresAt - 60000) {
    return boschAccessToken;
  }
  if (!bc.clientId || !bc.clientSecret || !bc.refreshToken) {
    throw new Error('Missing Bosch Home Connect OAuth credentials.');
  }
  const tok = await httpPostFormJson('https://api.home-connect.com/security/oauth/token', {
    grant_type: 'refresh_token',
    refresh_token: bc.refreshToken,
    client_id: bc.clientId,
    client_secret: bc.clientSecret
  });
  if (!tok || !tok.access_token) throw new Error('Failed to refresh Home Connect token.');
  boschAccessToken = tok.access_token;
  boschTokenExpiresAt = Date.now() + ((Number(tok.expires_in) || 86400) * 1000);
  // Home Connect rotates refresh tokens on use — persist immediately
  if (tok.refresh_token && tok.refresh_token !== bc.refreshToken && config && config.boschConfig) {
    config.boschConfig.refreshToken = encryptSecret(tok.refresh_token);
    saveConfig();
  }
  return boschAccessToken;
}

function formatSecondsShort(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function startBoschEventStream(haId, token) {
  if (boschSseReq) {
    try { boschSseReq.destroy(); } catch (_) {}
    boschSseReq = null;
  }
  try {
    const req = https.get({
      hostname: 'api.home-connect.com',
      path: `/api/homeappliances/${encodeURIComponent(haId)}/events`,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'text/event-stream'
      },
      family: 4
    }, (res) => {
      if (res.statusCode !== 200) { res.resume(); return; }
      let buf = '';
      res.on('data', (chunk) => {
        buf += chunk.toString('utf8');
        const parts = buf.split('\n\n');
        buf = parts.pop() || '';
        for (const block of parts) {
          const dataLine = block.split('\n').find((l) => l.startsWith('data:'));
          if (!dataLine) continue;
          try {
            const payload = JSON.parse(dataLine.slice(5).trim());
            const items = Array.isArray(payload && payload.items) ? payload.items : [];
            for (const it of items) {
              if (!it || !it.key) continue;
              if (it.key === 'Dishcare.Dishwasher.Event.RinseAidNearlyEmpty') {
                const val = String(it.value || '').toLowerCase();
                if (val.includes('present')) {
                  if (config && config.boschConfig && !config.boschConfig.rinseAidLow) {
                    config.boschConfig.rinseAidLow = true;
                    saveConfig();
                    sendDesktopNotification('Bosch Dishwasher', 'Finish Rinse Aid is low — refill needed.', null);
                    pollBoschStateOnce();
                  }
                }
              } else if (it.key === 'BSH.Common.Event.ProgramFinished') {
                const val = String(it.value || '').toLowerCase();
                if (val.includes('present')) {
                  sendDesktopNotification('Bosch Dishwasher Finished', 'Your dishwasher cycle is complete!', null);
      if (typeof handleBoschGoveeAutomation === 'function') handleBoschGoveeAutomation();
                  pollBoschStateOnce();
                }
              }
            }
          } catch (_) {}
        }
      });
      res.on('end', () => { boschSseReq = null; });
    });
    req.on('error', () => { boschSseReq = null; });
    boschSseReq = req;
  } catch (_) {}
}

async function pollBoschStateOnce(override) {
  const bc = getDecryptedBoschConfig(override);
  if (!bc.clientId || !bc.clientSecret || !bc.refreshToken) {
    lastBoschState = { configured: false };
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('bosch-updated', lastBoschState);
    return lastBoschState;
  }
  try {
    const token = await ensureBoschToken(bc, Boolean(override));
    const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.bsh.sdk.v1+json' };

    let haId = bc.haId;
    let name = 'Bosch Dishwasher';
    if (!haId) {
      const appRes = await httpGetJson('https://api.home-connect.com/api/homeappliances', 6000, headers);
      const list = (appRes && appRes.data && appRes.data.homeappliances) || [];
      const dw = list.find((a) => String(a && a.type || '').toLowerCase() === 'dishwasher') || list[0];
      if (!dw || !dw.haId) throw new Error('No Dishwasher found on this Home Connect account.');
      haId = dw.haId;
      name = dw.name || name;
      if (config && config.boschConfig && !override) {
        config.boschConfig.haId = haId;
        saveConfig();
      }
    }

    const stRes = await httpGetJson(`https://api.home-connect.com/api/homeappliances/${encodeURIComponent(haId)}/status`, 6000, headers);
    const statuses = (stRes && stRes.data && stRes.data.status) || [];
    const opObj = statuses.find((s) => s.key === 'BSH.Common.Status.OperationState');
    const doorObj = statuses.find((s) => s.key === 'BSH.Common.Status.DoorState');
    const opState = opObj ? String(opObj.value || '').split('.').pop() : 'Ready';
    const doorState = doorObj ? String(doorObj.value || '').split('.').pop() : 'Closed';

    let remainingSec = null;
    let progressPct = null;
    if (opState === 'Run' || opState === 'DelayedStart' || opState === 'Pause') {
      try {
        const progRes = await httpGetJson(`https://api.home-connect.com/api/homeappliances/${encodeURIComponent(haId)}/programs/active`, 5000, headers);
        const opts = (progRes && progRes.data && progRes.data.options) || [];
        const rem = opts.find((o) => o.key === 'BSH.Common.Option.RemainingProgramTime');
        const pct = opts.find((o) => o.key === 'BSH.Common.Option.ProgramProgress');
        if (rem && typeof rem.value === 'number') remainingSec = rem.value;
        if (pct && typeof pct.value === 'number') progressPct = pct.value;
      } catch (_) {}
    }

    if (lastBoschOpState === 'Run' && opState === 'Finished') {
      sendDesktopNotification('Bosch Dishwasher Finished', 'Your dishwasher cycle is complete!', null);
      if (typeof handleBoschGoveeAutomation === 'function') handleBoschGoveeAutomation();
    }
    lastBoschOpState = opState;

    if (!boschSseReq && !override) {
      startBoschEventStream(haId, token);
    }

    lastBoschState = {
      configured: true,
      ok: true,
      haId,
      name,
      opState,
      doorState,
      remainingText: remainingSec !== null ? formatSecondsShort(remainingSec) : '',
      progressPct,
      rinseAidLow: Boolean(config && config.boschConfig && config.boschConfig.rinseAidLow)
    };
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('bosch-updated', lastBoschState);
    return lastBoschState;
  } catch (err) {
    const errMsg = err && err.message ? err.message : String(err);
    if (/429/.test(errMsg)) {
      boschBackoffUntil = Date.now() + 15 * 60 * 1000;
      console.log('[Home Connect] Rate limited (HTTP 429) — pausing polls for 15 minutes');
    } else {
      console.log('[Home Connect] Poll failed:', errMsg);
    }
    const errState = { configured: true, ok: false, error: err && err.message ? err.message : 'Home Connect error' };
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('bosch-updated', errState);
    return errState;
  }
}

let boschPollInFlight = null;
let boschBackoffUntil = 0;
async function pollBoschStateSafe(override) {
  if (!override && Date.now() < boschBackoffUntil) {
    return lastBoschState || { configured: true, ok: false, error: 'Home Connect rate limited (cooling down)' };
  }
  if (!override && boschPollInFlight) return boschPollInFlight;
  const p = pollBoschStateOnce(override).finally(() => {
    if (boschPollInFlight === p) boschPollInFlight = null;
  });
  if (!override) boschPollInFlight = p;
  return p;
}
ipcMain.handle('get-bosch-state', async () => pollBoschStateSafe());
ipcMain.handle('test-bosch-connection', async (_, payload) => pollBoschStateOnce(payload));
ipcMain.handle('clear-bosch-rinse-aid', async () => {
  if (config && config.boschConfig) {
    config.boschConfig.rinseAidLow = false;
    saveConfig();
  }
  return pollBoschStateOnce();
});

setTimeout(() => { pollBoschStateSafe(); }, 9500);
setInterval(() => pollBoschStateSafe(), 5 * 60 * 1000);
// === v1130-multical-bosch-end ===

// === v1130-bambu-mqtt-start ===
const bambuTls = require('tls');
const bambuClients = new Map();
const bambuStates = {};

function mqttEncodeString(str) {
  const buf = Buffer.from(String(str || ''), 'utf8');
  const len = Buffer.alloc(2);
  len.writeUInt16BE(buf.length, 0);
  return Buffer.concat([len, buf]);
}

function mqttEncodeRemainingLength(len) {
  const bytes = [];
  let x = len;
  do {
    let encoded = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) encoded |= 0x80;
    bytes.push(encoded);
  } while (x > 0);
  return Buffer.from(bytes);
}

function mqttBuildConnect(clientId, username, password) {
  const vh = Buffer.concat([
    mqttEncodeString('MQTT'),
    Buffer.from([0x04, 0xC2, 0x00, 0x3C]) // MQTT 3.1.1, CleanSession + User + Pass, 60s keepalive
  ]);
  const pl = Buffer.concat([
    mqttEncodeString(clientId),
    mqttEncodeString(username),
    mqttEncodeString(password)
  ]);
  const body = Buffer.concat([vh, pl]);
  return Buffer.concat([Buffer.from([0x10]), mqttEncodeRemainingLength(body.length), body]);
}

function mqttBuildSubscribe(packetId, topic) {
  const pid = Buffer.alloc(2);
  pid.writeUInt16BE(packetId & 0xFFFF, 0);
  const body = Buffer.concat([pid, mqttEncodeString(topic), Buffer.from([0x00])]);
  return Buffer.concat([Buffer.from([0x82]), mqttEncodeRemainingLength(body.length), body]);
}

function mqttBuildPublish(topic, payloadStr) {
  const body = Buffer.concat([mqttEncodeString(topic), Buffer.from(String(payloadStr || ''), 'utf8')]);
  return Buffer.concat([Buffer.from([0x30]), mqttEncodeRemainingLength(body.length), body]);
}

function formatBambuMinutes(mins) {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
}

function broadcastBambuStates() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('bambu-updated', { ...bambuStates });
  }
}

function stopAllBambuClients() {
  for (const [, entry] of bambuClients.entries()) {
    try { if (entry.pingTimer) clearInterval(entry.pingTimer); } catch (_) {}
    try { if (entry.reconnectTimer) clearTimeout(entry.reconnectTimer); } catch (_) {}
    try { if (entry.socket) entry.socket.destroy(); } catch (_) {}
  }
  bambuClients.clear();
}

function connectBambuPrinter(printer) {
  const id = String(printer.id || printer.serial || '').trim();
  const name = String(printer.name || 'Bambu').trim();
  const ip = String(printer.ip || '').trim();
  const serial = String(printer.serial || '').trim();
  const rawCode = String(printer.accessCode || '').trim();
  const accessCode = rawCode ? (decryptSecret(rawCode) || rawCode) : '';
  if (!id || !ip || !serial || !accessCode) return;

  const entry = { socket: null, pingTimer: null, reconnectTimer: null, lastGcodeState: '' };
  bambuClients.set(id, entry);

  let rxBuf = Buffer.alloc(0);

  const socket = bambuTls.connect({
    host: ip,
    port: 8883,
    rejectUnauthorized: false
  }, () => {
    socket.write(mqttBuildConnect(`mace-cmd-${id.slice(-6)}-${Date.now().toString(36)}`, 'bblp', accessCode));
  });
  entry.socket = socket;

  socket.on('data', (chunk) => {
    rxBuf = Buffer.concat([rxBuf, chunk]);
    while (rxBuf.length >= 2) {
      const headerByte = rxBuf[0];
      const pktType = headerByte >> 4;
      let mult = 1;
      let remLen = 0;
      let idx = 1;
      let complete = false;
      while (idx < rxBuf.length) {
        const b = rxBuf[idx++];
        remLen += (b & 0x7F) * mult;
        if ((b & 0x80) === 0) { complete = true; break; }
        mult *= 128;
        if (idx > 5) { rxBuf = Buffer.alloc(0); return; }
      }
      if (!complete || rxBuf.length < idx + remLen) break;

      const payload = rxBuf.subarray(idx, idx + remLen);
      rxBuf = rxBuf.subarray(idx + remLen);

      if (pktType === 2) {
        // CONNACK
        if (payload.length >= 2 && payload[1] === 0) {
          socket.write(mqttBuildSubscribe(1, `device/${serial}/report`));
          socket.write(mqttBuildPublish(`device/${serial}/request`, JSON.stringify({ pushing: { sequence_id: '0', command: 'pushall' } })));
          if (!entry.pingTimer) {
            entry.pingTimer = setInterval(() => {
              if (!socket.destroyed) socket.write(Buffer.from([0xC0, 0x00]));
            }, 30000);
          }
        }
      } else if (pktType === 3) {
        // PUBLISH
        if (payload.length < 2) continue;
        const topicLen = payload.readUInt16BE(0);
        const qos = (headerByte >> 1) & 0x03;
        const dataOffset = 2 + topicLen + (qos > 0 ? 2 : 0);
        if (dataOffset >= payload.length) continue;
        try {
          const msg = JSON.parse(payload.subarray(dataOffset).toString('utf8'));
          const p = msg && msg.print;
          if (!p) continue;

          const prev = bambuStates[id] || { id, name, serial, ip, connected: true };
          const nextState = {
            ...prev,
            id,
            name,
            serial,
            ip,
            connected: true,
            gcodeState: p.gcode_state !== undefined ? String(p.gcode_state).toUpperCase() : (prev.gcodeState || 'IDLE'),
            percent: typeof p.mc_percent === 'number' ? p.mc_percent : (prev.percent ?? 0),
            remainingMin: typeof p.mc_remaining_time === 'number' ? p.mc_remaining_time : (prev.remainingMin ?? 0),
            remainingText: typeof p.mc_remaining_time === 'number' ? formatBambuMinutes(p.mc_remaining_time) : (prev.remainingText || ''),
            layerNum: typeof p.layer_num === 'number' ? p.layer_num : (prev.layerNum ?? 0),
            totalLayers: typeof p.total_layer_num === 'number' ? p.total_layer_num : (prev.totalLayers ?? 0),
            nozzleTemp: typeof p.nozzle_temper === 'number' ? Math.round(p.nozzle_temper) : (prev.nozzleTemp ?? 0),
            nozzleTarget: typeof p.nozzle_target_temper === 'number' ? Math.round(p.nozzle_target_temper) : (prev.nozzleTarget ?? 0),
            bedTemp: typeof p.bed_temper === 'number' ? Math.round(p.bed_temper) : (prev.bedTemp ?? 0),
            bedTarget: typeof p.bed_target_temper === 'number' ? Math.round(p.bed_target_temper) : (prev.bedTarget ?? 0),
            jobName: (p.subtask_name || p.gcode_file) ? String(p.subtask_name || p.gcode_file).replace(/^\/data\/Metadata\//i, '').replace(/\.gcode(\.3mf)?$/i, '') : (prev.jobName || ''),
            chamberTemp: typeof p.chamber_temper === 'number' ? Math.round(p.chamber_temper) : (prev.chamberTemp ?? null),
            speedLvl: typeof p.spd_lvl === 'number' ? p.spd_lvl : (prev.speedLvl ?? null),
            trayNow: (p.ams && p.ams.tray_now !== undefined) ? String(p.ams.tray_now) : (prev.trayNow ?? ''),
            amsUnits: (p.ams && Array.isArray(p.ams.ams))
              ? p.ams.ams.map((u) => ({
                  id: String(u.id ?? ''),
                  humidity: u.humidity !== undefined ? String(u.humidity) : '',
                  humidityRaw: (u.humidity_raw !== undefined && u.humidity_raw !== '') ? String(u.humidity_raw) : '',
                  temp: u.temp !== undefined ? String(u.temp) : '',
                  trays: Array.isArray(u.tray)
                    ? u.tray.map((t) => ({
                        id: String(t.id ?? ''),
                        type: String(t.tray_type || ''),
                        color: t.tray_color ? ('#' + String(t.tray_color).replace(/^#/, '').slice(0, 6)) : '',
                        remain: typeof t.remain === 'number' ? t.remain : null
                      }))
                    : []
                }))
              : (prev.amsUnits || []),
            printError: typeof p.print_error === 'number' ? p.print_error : (prev.printError ?? 0),
            updatedAt: Date.now()
          };

          if (entry.lastGcodeState === 'RUNNING' && nextState.gcodeState === 'FINISH') {
            sendDesktopNotification(`${name} Print Finished`, nextState.jobName || 'Your 3D print is complete!', null);
            if (typeof handleBambuGoveeAutomation === 'function') handleBambuGoveeAutomation('finish', name);
          } else if (entry.lastGcodeState === 'RUNNING' && nextState.gcodeState === 'FAILED') {
            sendDesktopNotification(`${name} Print Failed`, nextState.jobName || 'Check your printer.', null);
            if (typeof handleBambuGoveeAutomation === 'function') handleBambuGoveeAutomation('fail', name);
          }
          entry.lastGcodeState = nextState.gcodeState;
          bambuStates[id] = nextState;
          broadcastBambuStates();
        } catch (_) {}
      }
    }
  });

  const scheduleReconnect = () => {
    if (entry.pingTimer) { clearInterval(entry.pingTimer); entry.pingTimer = null; }
    if (bambuClients.get(id) !== entry) return;
    if (bambuStates[id]) {
      bambuStates[id].connected = false;
      broadcastBambuStates();
    }
    if (!entry.reconnectTimer) {
      entry.reconnectTimer = setTimeout(() => {
        entry.reconnectTimer = null;
        if (bambuClients.get(id) === entry) connectBambuPrinter(printer);
      }, 20000);
    }
  };

  socket.on('error', scheduleReconnect);
  socket.on('close', scheduleReconnect);
}

function restartBambuClients() {
  stopAllBambuClients();
  Object.keys(bambuStates).forEach((k) => delete bambuStates[k]);
  const list = Array.isArray(config && config.bambuPrinters) ? config.bambuPrinters : [];
  list.forEach((p) => connectBambuPrinter(p));
  broadcastBambuStates();
}

// === v1136-bambu-cam-start ===
const bambuCamStreams = new Map();
const bambuNet = require('net');
const { spawn: spawnBambuFfmpeg } = require('child_process');

function resolveBambuFfmpegPath() {
  try {
    let bundled = require('ffmpeg-static');
    if (bundled && typeof bundled === 'string') {
      if (bundled.includes('app.asar') && !bundled.includes('app.asar.unpacked')) {
        bundled = bundled.replace('app.asar', 'app.asar.unpacked');
      }
      if (fs.existsSync(bundled)) return bundled;
    }
  } catch (_) {}
  const candidates = process.platform === 'win32'
    ? ['C:\\ffmpeg\\bin\\ffmpeg.exe', 'C:\\Program Files\\ffmpeg\\bin\\ffmpeg.exe', 'ffmpeg']
    : ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', 'ffmpeg'];
  for (const c of candidates) {
    if (c === 'ffmpeg') return c;
    try { if (fs.existsSync(c)) return c; } catch (_) {}
  }
  return 'ffmpeg';
}

function probeTcpPortOpen(host, port, timeoutMs = 700) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      try { sock.destroy(); } catch (_) {}
      resolve(ok);
    };
    const sock = bambuNet.createConnection({ host, port });
    sock.setTimeout(timeoutMs);
    sock.once('connect', () => finish(true));
    sock.once('timeout', () => finish(false));
    sock.once('error', () => finish(false));
  });
}

function stopBambuCamStream(printerId) {
  const key = String(printerId || '');
  const entry = bambuCamStreams.get(key);
  if (!entry) return;
  bambuCamStreams.delete(key);
  try { if (entry.timer) clearTimeout(entry.timer); } catch (_) {}
  try { if (entry.socket) entry.socket.destroy(); } catch (_) {}
  try { if (entry.proc) entry.proc.kill('SIGKILL'); } catch (_) {}
}

function stopAllBambuCamStreams() {
  for (const key of Array.from(bambuCamStreams.keys())) stopBambuCamStream(key);
}

function buildBambuCamAuthPacket(accessCode) {
  const buf = Buffer.alloc(80, 0);
  buf.writeUInt32LE(0x40, 0);
  buf.writeUInt32LE(0x3000, 4);
  buf.writeUInt32LE(0, 8);
  buf.writeUInt32LE(0, 12);
  buf.write('bblp', 16, 32, 'utf8');
  buf.write(String(accessCode || ''), 48, 32, 'utf8');
  return buf;
}

function startBambuRtspsStream(printerId, ip, accessCode, webContents) {
  const url = `rtsps://bblp:${encodeURIComponent(accessCode)}@${ip}:322/streaming/live/1`;
  const ffBin = resolveBambuFfmpegPath();
  console.log(`[BambuCam] Starting RTSPS (322) for ${printerId} via ${ffBin}`);
  const proc = spawnBambuFfmpeg(ffBin, [
    '-hide_banner',
    '-loglevel', 'warning',
    '-rtsp_transport', 'tcp',
    '-fflags', 'nobuffer',
    '-flags', 'low_delay',
    '-i', url,
    '-an', '-sn', '-dn',
    '-vf', 'format=yuvj420p',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-strict', '-1',
    '-q:v', '3',
    '-r', '10',
    '-'
  ], { windowsHide: true });

  const entry = { proc, mode: 'rtsps', wc: webContents, lastFrame: null, timer: null };
  bambuCamStreams.set(printerId, entry);

  let buf = Buffer.alloc(0);
  const SOI = Buffer.from([0xFF, 0xD8]);
  const EOI = Buffer.from([0xFF, 0xD9]);
  let gotFrame = false;
  let errLog = '';

  entry.timer = setTimeout(() => {
    if (!gotFrame && bambuCamStreams.get(printerId) === entry) {
      stopBambuCamStream(printerId);
      const lastLine = errLog.trim().split(/\r?\n/).filter(Boolean).slice(-2).join(' | ');
      const msg = lastLine
        ? ('RTSPS timeout: ' + lastLine)
        : 'RTSPS timed out after 12s. Verify LAN IP, Access Code, and LAN Liveview.';
      console.error(`[BambuCam] ${printerId} ${msg}`);
      if (entry.wc && !entry.wc.isDestroyed()) {
        entry.wc.send('bambu-cam-error', { printerId, error: msg });
      }
    }
  }, 12000);

  if (proc.stderr) {
    proc.stderr.on('data', (d) => {
      errLog += d.toString('utf8');
      if (errLog.length > 2000) errLog = errLog.slice(-2000);
    });
  }

  proc.stdout.on('data', (chunk) => {
    if (bambuCamStreams.get(printerId) !== entry) return;
    buf = Buffer.concat([buf, chunk]);
    while (true) {
      const start = buf.indexOf(SOI);
      if (start === -1) { buf = Buffer.alloc(0); break; }
      const end = buf.indexOf(EOI, start + 2);
      if (end === -1) {
        if (start > 0) buf = buf.subarray(start);
        break;
      }
      const frame = buf.subarray(start, end + 2);
      buf = buf.subarray(end + 2);
      if (!gotFrame) {
        gotFrame = true;
        if (entry.timer) { clearTimeout(entry.timer); entry.timer = null; }
        console.log(`[BambuCam] First RTSPS frame received for ${printerId} (${frame.length} bytes)`);
      }
      const payload = {
        printerId,
        source: 'RTSPS (322)',
        dataUrl: 'data:image/jpeg;base64,' + frame.toString('base64')
      };
      entry.lastFrame = payload;
      if (entry.wc && !entry.wc.isDestroyed()) {
        entry.wc.send('bambu-cam-frame', payload);
      }
    }
  });

  proc.on('error', (err) => {
    if (bambuCamStreams.get(printerId) !== entry) return;
    stopBambuCamStream(printerId);
    const msg = (err && err.code === 'ENOENT')
      ? 'RTSPS stream requires ffmpeg. Run: winget install Gyan.FFmpeg (Windows) or brew install ffmpeg (macOS).'
      : ('RTSPS stream error: ' + (err && err.message ? err.message : String(err)));
    console.error(`[BambuCam] ${printerId} ${msg}`);
    if (entry.wc && !entry.wc.isDestroyed()) {
      entry.wc.send('bambu-cam-error', { printerId, error: msg });
    }
  });

  proc.on('close', (code) => {
    if (bambuCamStreams.get(printerId) !== entry) return;
    bambuCamStreams.delete(printerId);
    if (entry.timer) { clearTimeout(entry.timer); entry.timer = null; }
    if (!gotFrame && code !== 0) {
      const msg = errLog.trim().split(/\r?\n/).filter(Boolean).slice(-2).join(' | ')
        || `RTSPS stream closed (code ${code}) before first frame.`;
      console.error(`[BambuCam] ${printerId} ${msg}`);
      if (entry.wc && !entry.wc.isDestroyed()) {
        entry.wc.send('bambu-cam-error', { printerId, error: msg });
      }
    }
  });
}

function startBambuTls6000Stream(printerId, ip, accessCode, webContents, allowRtspsFallback) {
  console.log(`[BambuCam] Starting LAN TLS (6000) for ${printerId} at ${ip}`);
  const socket = bambuTls.connect({ host: ip, port: 6000, rejectUnauthorized: false });
  const entry = { socket, mode: 'tls-6000', wc: webContents, lastFrame: null, timer: null };
  bambuCamStreams.set(printerId, entry);

  let buf = Buffer.alloc(0);
  let expectedLen = 0;
  let gotFirstFrame = false;

  entry.timer = setTimeout(() => {
    if (!gotFirstFrame && bambuCamStreams.get(printerId) === entry) {
      stopBambuCamStream(printerId);
      if (allowRtspsFallback) {
        startBambuRtspsStream(printerId, ip, accessCode, entry.wc);
      } else if (entry.wc && !entry.wc.isDestroyed()) {
        entry.wc.send('bambu-cam-error', { printerId, error: 'LAN TLS (6000) timed out before first frame.' });
      }
    }
  }, 4000);

  socket.on('secureConnect', () => {
    try { socket.write(buildBambuCamAuthPacket(accessCode)); } catch (_) {}
  });

  socket.on('data', (chunk) => {
    if (bambuCamStreams.get(printerId) !== entry) return;
    buf = Buffer.concat([buf, chunk]);
    while (true) {
      if (expectedLen === 0) {
        if (buf.length < 16) break;
        const payloadLen = buf.readUInt32LE(0);
        if (payloadLen <= 0 || payloadLen > 5 * 1024 * 1024) {
          buf = Buffer.alloc(0);
          break;
        }
        expectedLen = payloadLen;
        buf = buf.subarray(16);
      }
      if (buf.length < expectedLen) break;
      const frame = buf.subarray(0, expectedLen);
      buf = buf.subarray(expectedLen);
      expectedLen = 0;
      if (frame.length > 2 && frame[0] === 0xFF && frame[1] === 0xD8) {
        if (!gotFirstFrame) {
          gotFirstFrame = true;
          if (entry.timer) { clearTimeout(entry.timer); entry.timer = null; }
          console.log(`[BambuCam] First LAN TLS frame received for ${printerId} (${frame.length} bytes)`);
        }
        const payload = {
          printerId,
          source: 'LAN TLS (6000)',
          dataUrl: 'data:image/jpeg;base64,' + frame.toString('base64')
        };
        entry.lastFrame = payload;
        if (entry.wc && !entry.wc.isDestroyed()) {
          entry.wc.send('bambu-cam-frame', payload);
        }
      }
    }
  });

  socket.on('error', (err) => {
    if (entry.timer) { clearTimeout(entry.timer); entry.timer = null; }
    if (!gotFirstFrame && bambuCamStreams.get(printerId) === entry) {
      stopBambuCamStream(printerId);
      if (allowRtspsFallback) {
        startBambuRtspsStream(printerId, ip, accessCode, entry.wc);
      } else if (entry.wc && !entry.wc.isDestroyed()) {
        entry.wc.send('bambu-cam-error', { printerId, error: (err && err.message) || 'LAN TLS camera error' });
      }
    }
  });
}

ipcMain.handle('start-bambu-camera', async (event, printerIdOrName) => {
  try {
    const printers = Array.isArray(config && config.bambuPrinters) ? config.bambuPrinters : [];
    const target = String(printerIdOrName || '').trim().toLowerCase();
    const printer =
      printers.find((p) => {
        const id = String(p.id || '').trim().toLowerCase();
        const name = String(p.name || '').trim().toLowerCase();
        const serial = String(p.serial || '').trim().toLowerCase();
        return target && (id === target || name === target || serial === target);
      }) ||
      printers.find((p) => {
        const name = String(p.name || '').trim().toLowerCase();
        return name && target && (target.startsWith(name) || target.includes(name));
      }) ||
      printers.find((p) => String(p.ip || p.host || '').trim()) ||
      printers[0];

    if (!printer) return { ok: false, error: 'No Bambu Lab printer found in Settings.' };
    const printerId = String(printer.id || printer.serial || printer.name || 'bambu');
    const ip = String(printer.ip || printer.host || '').trim();
    const rawCode = String(printer.accessCode || printer.password || '').trim();
    const accessCode = rawCode ? (typeof decryptSecret === 'function' ? (decryptSecret(rawCode) || rawCode) : rawCode) : '';
    if (!ip || !accessCode) return { ok: false, error: 'Missing Bambu printer LAN IP or Access Code.' };

    // Reuse already-running stream so mini-preview + Live Video modal don't tear each other down
    const existing = bambuCamStreams.get(printerId);
    if (existing && (existing.proc || existing.socket)) {
      existing.wc = event.sender;
      if (existing.lastFrame && event.sender && !event.sender.isDestroyed()) {
        setTimeout(() => {
          if (event.sender && !event.sender.isDestroyed()) {
            event.sender.send('bambu-cam-frame', existing.lastFrame);
          }
        }, 20);
      }
      return { ok: true, printerId, name: printer.name || printerId };
    }

    const hasRtsps = await probeTcpPortOpen(ip, 322, 700);
    if (hasRtsps) {
      startBambuRtspsStream(printerId, ip, accessCode, event.sender);
    } else {
      startBambuTls6000Stream(printerId, ip, accessCode, event.sender, true);
    }

    return { ok: true, printerId, name: printer.name || printerId };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Failed to start Bambu camera.' };
  }
});

ipcMain.handle('stop-bambu-camera', async (_, printerId) => {
  if (printerId) stopBambuCamStream(printerId);
  else stopAllBambuCamStreams();
  return { ok: true };
});

app.on('before-quit', () => stopAllBambuCamStreams());
// === v1136-bambu-cam-end ===
ipcMain.handle('get-bambu-state', () => ({ ...bambuStates }));

ipcMain.handle('test-bambu-printer', (_, payload) => {
  const mode = String((payload && payload.mode) || 'local').toLowerCase();
  if (mode === 'cloud') {
    return new Promise((resolve) => {
      const serial = String(payload && payload.serial || '').trim();
      const rawUser = String(payload && payload.cloudUser || '').trim();
      const cloudUser = rawUser ? (decryptSecret(rawUser) || rawUser) : '';
      const rawToken = String(payload && payload.cloudToken || '').trim();
      const cloudToken = rawToken ? (decryptSecret(rawToken) || rawToken) : '';
      const host = typeof getBambuCloudHost === 'function' ? getBambuCloudHost(payload && payload.cloudRegion) : 'us.mqtt.bambulab.com';
      if (!serial || !cloudUser || !cloudToken) {
        return resolve({ ok: false, error: 'Enter Serial Number, Cloud User (u_...), and Cloud Token.' });
      }
      let settled = false;
      const finish = (res) => {
        if (settled) return;
        settled = true;
        try { sock.destroy(); } catch (_) {}
        resolve(res);
      };
      const timer = setTimeout(() => finish({ ok: false, error: `Timed out connecting to ${host}:8883.` }), 6000);
      const sock = bambuTls.connect({ host, port: 8883, servername: host, rejectUnauthorized: false }, () => {
        sock.write(mqttBuildConnect(`mace-cloud-test-${Date.now().toString(36)}`, cloudUser, cloudToken));
      });
      sock.on('data', (chunk) => {
        if (chunk.length >= 4 && (chunk[0] >> 4) === 2) {
          clearTimeout(timer);
          if (chunk[3] === 0) finish({ ok: true, message: `Connected to ${host}:8883 (Cloud MQTT OK)` });
          else finish({ ok: false, error: `Cloud auth rejected (CONNACK code ${chunk[3]}) — check u_... ID and Cloud Token.` });
        }
      });
      sock.on('error', (err) => {
        clearTimeout(timer);
        finish({ ok: false, error: err && err.message ? err.message : 'Cloud TLS connection failed.' });
      });
    });
  }
  return new Promise((resolve) => {
    const ip = String(payload && payload.ip || '').trim();
    const serial = String(payload && payload.serial || '').trim();
    const rawCode = String(payload && payload.accessCode || '').trim();
    const accessCode = rawCode ? (decryptSecret(rawCode) || rawCode) : '';
    if (!ip || !serial || !accessCode) {
      return resolve({ ok: false, error: 'Enter IP, Serial Number, and Access Code.' });
    }
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      try { sock.destroy(); } catch (_) {}
      resolve(res);
    };
    const timer = setTimeout(() => finish({ ok: false, error: 'Timed out connecting to port 8883.' }), 5000);
    const sock = bambuTls.connect({ host: ip, port: 8883, rejectUnauthorized: false }, () => {
      sock.write(mqttBuildConnect(`mace-test-${Date.now().toString(36)}`, 'bblp', accessCode));
    });
    sock.on('data', (chunk) => {
      if (chunk.length >= 4 && (chunk[0] >> 4) === 2) {
        clearTimeout(timer);
        if (chunk[3] === 0) finish({ ok: true, message: `Connected to ${ip}:8883 (MQTT OK)` });
        else finish({ ok: false, error: `Auth rejected (CONNACK code ${chunk[3]}) — check Access Code.` });
      }
    });
    sock.on('error', (err) => {
      clearTimeout(timer);
      finish({ ok: false, error: err && err.message ? err.message : 'TLS connection failed.' });
    });
  });
});

ipcMain.on('refresh-statuses', () => {
  if (bambuClients.size === 0 && Array.isArray(config && config.bambuPrinters) && config.bambuPrinters.length > 0) {
    restartBambuClients();
  }
});

app.on('before-quit', () => stopAllBambuClients());
setTimeout(() => restartBambuClients(), 7000);
// === v1130-bambu-mqtt-end ===

// === v1130-bambu-cloud-start ===
function getBambuCloudHost(region) {
  const r = String(region || 'us').trim().toLowerCase();
  if (r === 'eu') return 'eu.mqtt.bambulab.com';
  if (r === 'cn') return 'cn.mqtt.bambulab.com';
  if (r === 'sg') return 'sg.mqtt.bambulab.com';
  return 'us.mqtt.bambulab.com';
}

const _origConnectBambuPrinter = connectBambuPrinter;
connectBambuPrinter = function(printer) {
  const mode = String((printer && printer.mode) || 'local').toLowerCase();
  if (mode !== 'cloud') {
    return _origConnectBambuPrinter(printer);
  }

  const id = String(printer.id || printer.serial || '').trim();
  const name = String(printer.name || 'Bambu').trim();
  const serial = String(printer.serial || '').trim();
  const rawUser = String(printer.cloudUser || '').trim();
  const cloudUser = rawUser ? (decryptSecret(rawUser) || rawUser) : '';
  const rawToken = String(printer.cloudToken || '').trim();
  const cloudToken = rawToken ? (decryptSecret(rawToken) || rawToken) : '';
  const host = getBambuCloudHost(printer.cloudRegion || 'us');
  if (!id || !serial || !cloudUser || !cloudToken) return;

  const entry = { socket: null, pingTimer: null, reconnectTimer: null, lastGcodeState: '' };
  bambuClients.set(id, entry);
  let rxBuf = Buffer.alloc(0);

  const socket = bambuTls.connect({
    host,
    port: 8883,
    servername: host,
    rejectUnauthorized: false
  }, () => {
    socket.write(mqttBuildConnect(`mace-cloud-${id.slice(-6)}-${Date.now().toString(36)}`, cloudUser, cloudToken));
  });
  entry.socket = socket;

  socket.on('data', (chunk) => {
    rxBuf = Buffer.concat([rxBuf, chunk]);
    while (rxBuf.length >= 2) {
      const headerByte = rxBuf[0];
      const pktType = headerByte >> 4;
      let mult = 1;
      let remLen = 0;
      let idx = 1;
      let complete = false;
      while (idx < rxBuf.length) {
        const b = rxBuf[idx++];
        remLen += (b & 0x7F) * mult;
        if ((b & 0x80) === 0) { complete = true; break; }
        mult *= 128;
        if (idx > 5) { rxBuf = Buffer.alloc(0); return; }
      }
      if (!complete || rxBuf.length < idx + remLen) break;

      const payload = rxBuf.subarray(idx, idx + remLen);
      rxBuf = rxBuf.subarray(idx + remLen);

      if (pktType === 2) {
        if (payload.length >= 2 && payload[1] === 0) {
          socket.write(mqttBuildSubscribe(1, `device/${serial}/report`));
          socket.write(mqttBuildPublish(`device/${serial}/request`, JSON.stringify({ pushing: { sequence_id: '0', command: 'pushall' } })));
          if (!entry.pingTimer) {
            entry.pingTimer = setInterval(() => {
              if (!socket.destroyed) socket.write(Buffer.from([0xC0, 0x00]));
            }, 30000);
          }
        }
      } else if (pktType === 3) {
        if (payload.length < 2) continue;
        const topicLen = payload.readUInt16BE(0);
        const qos = (headerByte >> 1) & 0x03;
        const dataOffset = 2 + topicLen + (qos > 0 ? 2 : 0);
        if (dataOffset >= payload.length) continue;
        try {
          const msg = JSON.parse(payload.subarray(dataOffset).toString('utf8'));
          const p = msg && msg.print;
          if (!p) continue;

          const prev = bambuStates[id] || { id, name, serial, ip: host, connected: true };
          const nextState = {
            ...prev,
            id,
            name,
            serial,
            ip: host,
            connected: true,
            gcodeState: p.gcode_state !== undefined ? String(p.gcode_state).toUpperCase() : (prev.gcodeState || 'IDLE'),
            percent: typeof p.mc_percent === 'number' ? p.mc_percent : (prev.percent ?? 0),
            remainingMin: typeof p.mc_remaining_time === 'number' ? p.mc_remaining_time : (prev.remainingMin ?? 0),
            remainingText: typeof p.mc_remaining_time === 'number' ? formatBambuMinutes(p.mc_remaining_time) : (prev.remainingText || ''),
            layerNum: typeof p.layer_num === 'number' ? p.layer_num : (prev.layerNum ?? 0),
            totalLayers: typeof p.total_layer_num === 'number' ? p.total_layer_num : (prev.totalLayers ?? 0),
            nozzleTemp: typeof p.nozzle_temper === 'number' ? Math.round(p.nozzle_temper) : (prev.nozzleTemp ?? 0),
            nozzleTarget: typeof p.nozzle_target_temper === 'number' ? Math.round(p.nozzle_target_temper) : (prev.nozzleTarget ?? 0),
            bedTemp: typeof p.bed_temper === 'number' ? Math.round(p.bed_temper) : (prev.bedTemp ?? 0),
            bedTarget: typeof p.bed_target_temper === 'number' ? Math.round(p.bed_target_temper) : (prev.bedTarget ?? 0),
            jobName: (p.subtask_name || p.gcode_file) ? String(p.subtask_name || p.gcode_file).replace(/^\/data\/Metadata\//i, '').replace(/\.gcode(\.3mf)?$/i, '') : (prev.jobName || ''),
            chamberTemp: typeof p.chamber_temper === 'number' ? Math.round(p.chamber_temper) : (prev.chamberTemp ?? null),
            speedLvl: typeof p.spd_lvl === 'number' ? p.spd_lvl : (prev.speedLvl ?? null),
            trayNow: (p.ams && p.ams.tray_now !== undefined) ? String(p.ams.tray_now) : (prev.trayNow ?? ''),
            amsUnits: (p.ams && Array.isArray(p.ams.ams))
              ? p.ams.ams.map((u) => ({
                  id: String(u.id ?? ''),
                  humidity: u.humidity !== undefined ? String(u.humidity) : '',
                  humidityRaw: (u.humidity_raw !== undefined && u.humidity_raw !== '') ? String(u.humidity_raw) : '',
                  temp: u.temp !== undefined ? String(u.temp) : '',
                  trays: Array.isArray(u.tray)
                    ? u.tray.map((t) => ({
                        id: String(t.id ?? ''),
                        type: String(t.tray_type || ''),
                        color: t.tray_color ? ('#' + String(t.tray_color).replace(/^#/, '').slice(0, 6)) : '',
                        remain: typeof t.remain === 'number' ? t.remain : null
                      }))
                    : []
                }))
              : (prev.amsUnits || []),
            printError: typeof p.print_error === 'number' ? p.print_error : (prev.printError ?? 0),
            updatedAt: Date.now()
          };

          if (entry.lastGcodeState === 'RUNNING' && nextState.gcodeState === 'FINISH') {
            sendDesktopNotification(`${name} Print Finished`, nextState.jobName || 'Your 3D print is complete!', null);
            if (typeof handleBambuGoveeAutomation === 'function') handleBambuGoveeAutomation('finish', name);
          } else if (entry.lastGcodeState === 'RUNNING' && nextState.gcodeState === 'FAILED') {
            sendDesktopNotification(`${name} Print Failed`, nextState.jobName || 'Check your printer.', null);
            if (typeof handleBambuGoveeAutomation === 'function') handleBambuGoveeAutomation('fail', name);
          }
          entry.lastGcodeState = nextState.gcodeState;
          bambuStates[id] = nextState;
          broadcastBambuStates();
        } catch (_) {}
      }
    }
  });

  const scheduleReconnect = () => {
    if (entry.pingTimer) { clearInterval(entry.pingTimer); entry.pingTimer = null; }
    if (bambuClients.get(id) !== entry) return;
    if (bambuStates[id]) {
      bambuStates[id].connected = false;
      broadcastBambuStates();
    }
    if (!entry.reconnectTimer) {
      entry.reconnectTimer = setTimeout(() => {
        entry.reconnectTimer = null;
        if (bambuClients.get(id) === entry) connectBambuPrinter(printer);
      }, 20000);
    }
  };

  socket.on('error', scheduleReconnect);
  socket.on('close', scheduleReconnect);
};

ipcMain.handle('bambu-cloud-login', async (_, payload) => {
  try {
    const account = String(payload && payload.account || '').trim();
    const password = String(payload && payload.password || '');
    const code = String(payload && payload.code || '').trim();
    if (!account || !password) return { ok: false, error: 'Enter your Bambu account email and password.' };

    const first = await httpPostJson('https://api.bambulab.com/v1/user-service/user/login', { account, password }, 8000);
    if (first && first.accessToken) {
      const prof = await httpGetJson('https://api.bambulab.com/v1/user-service/my/profile', 6000, { Authorization: `Bearer ${first.accessToken}` }).catch(() => null);
      const uid = prof && prof.uid ? `u_${prof.uid}` : '';
      return { ok: true, accessToken: first.accessToken, cloudUser: uid };
    }
    if (first && (first.loginType === 'verifyCode' || /verify/i.test(String(first.message || '')))) {
      if (!code) return { ok: false, needsCode: true, error: 'Bambu emailed a verification code — enter it and click Login again.' };
      const second = await httpPostJson('https://api.bambulab.com/v1/user-service/user/login', { account, code }, 8000);
      if (second && second.accessToken) {
        const prof = await httpGetJson('https://api.bambulab.com/v1/user-service/my/profile', 6000, { Authorization: `Bearer ${second.accessToken}` }).catch(() => null);
        const uid = prof && prof.uid ? `u_${prof.uid}` : '';
        return { ok: true, accessToken: second.accessToken, cloudUser: uid };
      }
    }
    return { ok: false, error: (first && first.message) || 'Bambu login did not return an access token.' };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Bambu login failed.' };
  }
});
// === v1130-bambu-cloud-end ===

// === v1131-ns-graph-start ===
ipcMain.handle('get-nightscout-history', async (_, hoursArg) => {
  try {
    const hours = Math.max(1, Math.min(48, Number(hoursArg) || 3));
    const nsTab = (config.tabs || []).find((t) => t && t.id === 'nightscout');
    const siteUrl = String((config && config.nightscoutSiteUrl) || (nsTab && nsTab.url) || '').trim();
    if (!siteUrl) return { ok: false, error: 'Nightscout Site URL is not configured.' };
    const base = new URL(siteUrl).origin;
    if (!base || base === 'https://my.nightscoutpro.com') {
      return { ok: false, error: 'Set your personal Nightscout Site URL in Settings.' };
    }

    const rawToken = (config.apiKeys && config.apiKeys.nightscout) || '';
    const token = rawToken && typeof decryptSecret === 'function' ? (decryptSecret(rawToken) || rawToken) : rawToken;
    const tokenParam = token ? `&token=${encodeURIComponent(token)}` : '';
    const sinceMs = Date.now() - (hours * 3600 * 1000);
    const count = Math.min(1000, Math.max(40, Math.ceil(hours * 16)));
    const url = `${base}/api/v1/entries/sgv.json?find[date][$gte]=${sinceMs}&count=${count}${tokenParam}`;

    const raw = await httpGetJson(url, 6000);
    const points = (Array.isArray(raw) ? raw : [])
      .filter((e) => e && typeof e.sgv === 'number' && Number.isFinite(Number(e.date)))
      .map((e) => ({
        date: Number(e.date),
        sgv: Math.round(e.sgv),
        direction: e.direction || ''
      }))
      .sort((a, b) => a.date - b.date);

    const prefs = typeof getNightscoutTelemetryPrefs === 'function'
      ? getNightscoutTelemetryPrefs()
      : { low: 70, high: 250 };

    return {
      ok: true,
      hours,
      siteUrl: base,
      label: (typeof v1130NsCustomTitle === 'string' && v1130NsCustomTitle) ? v1130NsCustomTitle : 'Nightscout',
      low: prefs.low || 70,
      high: prefs.high || 250,
      points
    };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Failed to load Nightscout history.' };
  }
});

ipcMain.handle('open-nightscout-site', () => {
  try {
    const nsTab = (config.tabs || []).find((t) => t && t.id === 'nightscout');
    const siteUrl = String((config && config.nightscoutSiteUrl) || (nsTab && nsTab.url) || '').trim();
    if (!siteUrl || !/^https?:\/\//i.test(siteUrl)) {
      return { ok: false, error: 'Nightscout Site URL is not configured.' };
    }
    if (nsTab && nsTab.enabled && typeof switchToTab === 'function') {
      switchToTab('nightscout');
      const nsView = typeof views !== 'undefined' && views && views.get ? views.get('nightscout') : null;
      if (nsView && nsView.webContents && !nsView.webContents.isDestroyed()) {
        nsView.webContents.loadURL(siteUrl, { userAgent: CHROME_USER_AGENT }).catch(() => {});
        return { ok: true, mode: 'tab' };
      }
    }
    shell.openExternal(siteUrl);
    return { ok: true, mode: 'external' };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Failed to open Nightscout site.' };
  }
});
// === v1131-ns-graph-end ===

// === v1131-ns-snooze-start ===
let nsSnoozeUntil = 0;
let nsSnoozeTimer = null;

function setNightscoutTabMuted(muted) {
  try {
    const nsView = typeof views !== 'undefined' && views && views.get ? views.get('nightscout') : null;
    if (nsView && nsView.webContents && !nsView.webContents.isDestroyed()) {
      nsView.webContents.setAudioMuted(Boolean(muted));
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('audio-state', {
          key: 'nightscout',
          playing: nsView.webContents.isCurrentlyAudible(),
          muted: Boolean(muted)
        });
      }
    }
  } catch (_) {}
}

ipcMain.handle('get-nightscout-snooze', () => ({
  snoozeUntil: nsSnoozeUntil > Date.now() ? nsSnoozeUntil : 0
}));

ipcMain.handle('snooze-nightscout', (_, minutesArg) => {
  const mins = Math.max(0, Math.min(1440, Math.round(Number(minutesArg) || 0)));
  if (nsSnoozeTimer) {
    clearTimeout(nsSnoozeTimer);
    nsSnoozeTimer = null;
  }

  if (mins <= 0) {
    nsSnoozeUntil = 0;
    setNightscoutTabMuted(false);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('toast', 'Nightscout alarms unsnoozed');
    }
    return { ok: true, snoozeUntil: 0 };
  }

  nsSnoozeUntil = Date.now() + (mins * 60 * 1000);
  setNightscoutTabMuted(true);

  nsSnoozeTimer = setTimeout(() => {
    nsSnoozeTimer = null;
    nsSnoozeUntil = 0;
    setNightscoutTabMuted(false);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('toast', 'Nightscout alarm snooze ended');
    }
  }, mins * 60 * 1000);

  if (mainWindow && !mainWindow.isDestroyed()) {
    const untilStr = new Date(nsSnoozeUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    mainWindow.webContents.send('toast', `Nightscout alarms silenced for ${mins}m (until ${untilStr})`);
  }
  return { ok: true, snoozeUntil: nsSnoozeUntil };
});
// === v1131-ns-snooze-end ===

// === v1131-govee-start ===
let lastGoveeState = { configured: false, ok: false, devices: [] };
const goveeScenesCache = new Map();

function getDecryptedGoveeKey(overrideKey) {
  const raw = overrideKey !== undefined
    ? String(overrideKey || '').trim()
    : String((config && config.goveeConfig && config.goveeConfig.apiKey) || '').trim();
  if (!raw) return '';
  return raw.startsWith(ENC_PREFIX) ? (decryptSecret(raw) || '') : raw;
}

function goveeRequestId() {
  return (crypto.randomUUID ? crypto.randomUUID() : (Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)));
}

function goveeIntToHex(rgbInt) {
  const n = Math.max(0, Math.min(0xFFFFFF, Number(rgbInt) || 0));
  return '#' + n.toString(16).padStart(6, '0');
}

function goveeHexToInt(hex) {
  const clean = String(hex || '').replace(/^#/, '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 0xFFFFFF;
  return parseInt(clean, 16);
}

function classifyGoveeRoom(name) {
  const n = String(name || '').toLowerCase();
  if (n.includes('dining')) return 'Dining Room Lights';
  if (n.includes('kitchen')) return 'Kitchen Lights';
  if (n.includes('living')) return 'Living Room Lights';
  return 'Other Lights';
}

async function pollGoveeStateOnce(overrideKey) {
  const apiKey = getDecryptedGoveeKey(overrideKey);
  if (!apiKey) {
    console.log('[Govee] Skipped poll: no decrypted API key');
    lastGoveeState = { configured: false, ok: false, devices: [] };
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('govee-updated', lastGoveeState);
    return lastGoveeState;
  }

  try {
    const headers = { 'Govee-API-Key': apiKey, Accept: 'application/json' };
    let rawList = [];
    const now = Date.now();
    if (
      global.__goveeDevCache &&
      global.__goveeDevCache.apiKey === apiKey &&
      Array.isArray(global.__goveeDevCache.list) &&
      global.__goveeDevCache.list.length > 0 &&
      (now - global.__goveeDevCache.fetchedAt) < 30 * 60 * 1000
    ) {
      rawList = global.__goveeDevCache.list;
    } else {
      try {
        const devRes = await httpGetJson('https://openapi.api.govee.com/router/api/v1/user/devices', 7000, headers);
        rawList = Array.isArray(devRes && devRes.data) ? devRes.data : [];
        if (rawList.length > 0) {
          global.__goveeDevCache = { apiKey, list: rawList, fetchedAt: now };
        }
      } catch (devErr) {
        if (global.__goveeDevCache && global.__goveeDevCache.apiKey === apiKey && global.__goveeDevCache.list.length > 0) {
          rawList = global.__goveeDevCache.list;
        } else {
          throw devErr;
        }
      }
    }

    const controllable = rawList.filter((d) => {
      if (!d || !d.sku || !d.device) return false;
      if (String(d.sku).toLowerCase().includes('group')) return false;
      const caps = Array.isArray(d.capabilities) ? d.capabilities : [];
      return caps.some((c) => c && c.type === 'devices.capabilities.on_off' && c.instance === 'powerSwitch');
    });

    const prevById = new Map();
    for (const prev of (lastGoveeState && Array.isArray(lastGoveeState.devices) ? lastGoveeState.devices : [])) {
      if (prev && prev.id) prevById.set(prev.id, prev);
    }

    const devices = [];
    const CONCURRENCY = 8;
    const pollStart = Date.now();
    let okCount = 0, failCount = 0, sampleErr = '';
    const pollOne = async (d) => {
        const caps = Array.isArray(d.capabilities) ? d.capabilities : [];
        const hasBrightness = caps.some((c) => c && c.type === 'devices.capabilities.range' && c.instance === 'brightness');
        const hasColorRgb = caps.some((c) => c && c.type === 'devices.capabilities.color_setting' && c.instance === 'colorRgb');
        const ctCap = caps.find((c) => c && c.type === 'devices.capabilities.color_setting' && c.instance === 'colorTemperatureK');
        const hasColorTemp = Boolean(ctCap);
        const colorTempMin = (ctCap && ctCap.parameters && ctCap.parameters.range && Number(ctCap.parameters.range.min)) || 2000;
        const colorTempMax = (ctCap && ctCap.parameters && ctCap.parameters.range && Number(ctCap.parameters.range.max)) || 9000;
        const hasScenes = caps.some((c) => c && c.type === 'devices.capabilities.dynamic_scene' && c.instance === 'lightScene');

        const prev = prevById.get(d.device);
        let online = prev ? prev.online : true;
        let on = prev ? prev.on : false;
        let brightness = prev ? prev.brightness : 100;
        let colorHex = prev ? prev.colorHex : '#ffffff';
        let colorTempK = prev ? prev.colorTempK : 3500;

        try {
          const stRes = await httpPostJson(
            'https://openapi.api.govee.com/router/api/v1/device/state',
            { requestId: goveeRequestId(), payload: { sku: d.sku, device: d.device } },
            3500,
            headers
          );
          const stCaps = (stRes && stRes.payload && Array.isArray(stRes.payload.capabilities))
            ? stRes.payload.capabilities
            : [];
          for (const sc of stCaps) {
            if (!sc || !sc.state) continue;
            if (sc.instance === 'online' && typeof sc.state.value === 'boolean') online = sc.state.value;
            if (sc.instance === 'powerSwitch' && sc.state.value !== '' && sc.state.value !== null && sc.state.value !== undefined) on = Number(sc.state.value) === 1;
            if (sc.instance === 'brightness' && typeof sc.state.value === 'number') brightness = sc.state.value;
            if (sc.instance === 'colorRgb' && typeof sc.state.value === 'number' && sc.state.value > 0) colorHex = goveeIntToHex(sc.state.value);
            if (sc.instance === 'colorTemperatureK' && typeof sc.state.value === 'number' && sc.state.value > 0) colorTempK = sc.state.value;
          }
          if (stRes && typeof stRes.code === 'number' && stRes.code !== 200) {
            failCount++;
            if (!sampleErr) sampleErr = 'HTTP/API ' + stRes.code + (stRes.message ? ' ' + stRes.message : '');
          } else {
            okCount++;
          }
        } catch (e) {
          failCount++;
          if (!sampleErr) sampleErr = (e && e.message) ? e.message : String(e);
        }

        const name = d.deviceName || d.sku;
        return {
          id: d.device,
          sku: d.sku,
          name,
          room: (config && config.goveeConfig && config.goveeConfig.roomOverrides && config.goveeConfig.roomOverrides[d.device]) || classifyGoveeRoom(name),
          type: d.type || '',
          online,
          on,
          hasBrightness,
          brightness,
          hasColorRgb,
          colorHex,
          hasColorTemp,
          colorTempMin,
          colorTempMax,
          colorTempK,
          hasScenes
        };
    };
    let nextIdx = 0;
    const workers = Array.from({ length: Math.min(CONCURRENCY, controllable.length) }, async () => {
      while (nextIdx < controllable.length) {
        const idx = nextIdx++;
        devices.push(await pollOne(controllable[idx]));
      }
    });
    await Promise.all(workers);

    console.log('[Govee] Polled ' + devices.length + ' devices in ' + ((Date.now() - pollStart) / 1000).toFixed(1) + 's | ok=' + okCount + ' fail=' + failCount + (sampleErr ? ' | err=' + sampleErr : ''));
    devices.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    lastGoveeState = { configured: true, ok: true, devices, updatedAt: Date.now() };
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('govee-updated', lastGoveeState);
    return lastGoveeState;
  } catch (err) {
    console.log('[Govee] Poll failed:', err && err.message ? err.message : err);
    const errState = {
      configured: true,
      ok: false,
      devices: lastGoveeState.devices || [],
      error: err && err.message ? err.message : 'Govee OpenAPI error'
    };
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('govee-updated', errState);
    return errState;
  }
}

async function sendGoveeCapability(headers, sku, device, capability) {
  return httpPostJson(
    'https://openapi.api.govee.com/router/api/v1/device/control',
    { requestId: goveeRequestId(), payload: { sku, device, capability } },
    5000,
    headers
  );
}

let goveePollInFlight = null;
async function pollGoveeStateSafe(overrideKey) {
  if (!overrideKey && goveePollInFlight) return goveePollInFlight;
  const p = pollGoveeStateOnce(overrideKey).finally(() => {
    if (goveePollInFlight === p) goveePollInFlight = null;
  });
  if (!overrideKey) goveePollInFlight = p;
  return p;
}
ipcMain.handle('get-govee-state', async () => pollGoveeStateSafe());

ipcMain.handle('set-govee-room', (_, payload) => {
  const device = String((payload && payload.device) || '').trim();
  const room = String((payload && payload.room) || '').trim();
  if (!device || !room) return { ok: false, error: 'Missing device or group name.' };

  config.goveeConfig = { ...(config.goveeConfig || {}) };
  config.goveeConfig.roomOverrides = { ...(config.goveeConfig.roomOverrides || {}), [device]: room };
  saveConfig();

  const target = (lastGoveeState.devices || []).find((d) => d && d.id === device);
  if (target) target.room = room;

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('govee-updated', { ...lastGoveeState });
  }
  return { ok: true, state: lastGoveeState };
});
ipcMain.handle('test-govee-connection', async (_, apiKey) => pollGoveeStateOnce(apiKey));

ipcMain.handle('get-govee-scenes', async (_, payload) => {
  try {
    const apiKey = getDecryptedGoveeKey();
    const sku = String((payload && payload.sku) || '').trim();
    const device = String((payload && payload.device) || '').trim();
    if (!apiKey || !sku || !device) return { ok: false, scenes: [] };

    const cacheKey = `${sku}::${device}`;
    if (goveeScenesCache.has(cacheKey)) {
      return { ok: true, scenes: goveeScenesCache.get(cacheKey) };
    }

    const headers = { 'Govee-API-Key': apiKey, Accept: 'application/json' };
    const res = await httpPostJson(
      'https://openapi.api.govee.com/router/api/v1/device/scenes',
      { requestId: goveeRequestId(), payload: { sku, device } },
      6000,
      headers
    );
    const caps = (res && res.payload && Array.isArray(res.payload.capabilities)) ? res.payload.capabilities : [];
    const sceneCap = caps.find((c) => c && c.type === 'devices.capabilities.dynamic_scene' && c.instance === 'lightScene');
    const opts = (sceneCap && sceneCap.parameters && Array.isArray(sceneCap.parameters.options)) ? sceneCap.parameters.options : [];
    const scenes = opts
      .filter((o) => o && o.name && o.value !== undefined)
      .map((o) => ({ name: String(o.name), value: o.value }));

    goveeScenesCache.set(cacheKey, scenes);
    return { ok: true, scenes };
  } catch (err) {
    return { ok: false, scenes: [], error: err && err.message ? err.message : 'Failed to load scenes.' };
  }
});

ipcMain.handle('govee-command', async (_, payload) => {
  try {
    const apiKey = getDecryptedGoveeKey();
    if (!apiKey) return { ok: false, error: 'Govee API key not configured.' };
    const headers = { 'Govee-API-Key': apiKey, Accept: 'application/json' };
    const action = String((payload && payload.action) || '');

    // Build target list: either all devices, a room group, or a single device
    let targets = [];
    if (action === 'allOff') {
      targets = (lastGoveeState.devices || []).filter((d) => d && d.on);
    } else if (payload && payload.room) {
      targets = (lastGoveeState.devices || []).filter((d) => d && d.room === payload.room);
    } else if (payload && payload.sku && payload.device) {
      const found = (lastGoveeState.devices || []).find((d) => d && d.id === payload.device);
      targets = found ? [found] : [{ id: payload.device, sku: payload.sku, hasBrightness: true, hasColorRgb: true, hasColorTemp: true, hasScenes: true }];
    }

    if (!targets.length) return { ok: true, state: lastGoveeState };

    const effectiveAction = action === 'allOff' ? 'power' : action;
    const effectiveValue = action === 'allOff' ? false : payload.value;

    for (const d of targets) {
      let capability = null;
      if (effectiveAction === 'power') {
        capability = { type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: effectiveValue ? 1 : 0 };
      } else if (effectiveAction === 'brightness' && d.hasBrightness !== false) {
        const val = Math.max(1, Math.min(100, Math.round(Number(effectiveValue) || 50)));
        capability = { type: 'devices.capabilities.range', instance: 'brightness', value: val };
      } else if (effectiveAction === 'colorRgb' && d.hasColorRgb !== false) {
        const rgbInt = typeof effectiveValue === 'number' ? effectiveValue : goveeHexToInt(effectiveValue);
        capability = { type: 'devices.capabilities.color_setting', instance: 'colorRgb', value: rgbInt };
      } else if (effectiveAction === 'colorTemp' && d.hasColorTemp !== false) {
        const minK = d.colorTempMin || 2000;
        const maxK = d.colorTempMax || 9000;
        const kVal = Math.max(minK, Math.min(maxK, Math.round(Number(effectiveValue) || 3500)));
        capability = { type: 'devices.capabilities.color_setting', instance: 'colorTemperatureK', value: kVal };
      } else if (effectiveAction === 'scene' && d.hasScenes !== false) {
        capability = { type: 'devices.capabilities.dynamic_scene', instance: 'lightScene', value: effectiveValue };
      }

      if (!capability) continue;
      await sendGoveeCapability(headers, d.sku, d.id, capability).catch(() => {});

      if (effectiveAction === 'power') d.on = Boolean(effectiveValue);
      else if (effectiveAction === 'brightness') { d.brightness = capability.value; d.on = true; }
      else if (effectiveAction === 'colorRgb') { d.colorHex = goveeIntToHex(capability.value); d.on = true; }
      else if (effectiveAction === 'colorTemp') { d.colorTempK = capability.value; d.on = true; }
      else if (effectiveAction === 'scene') { d.on = true; }
    }

    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('govee-updated', { ...lastGoveeState });
    return { ok: true, state: lastGoveeState };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Govee control failed.' };
  }
});

setTimeout(() => pollGoveeStateSafe(), 2000);
setInterval(() => pollGoveeStateSafe(), 180 * 1000);
// === v1131-govee-end ===

// === v1131-automations-start ===
const DEFAULT_AUTOMATIONS = {
  nightscout: {
    enabled: false,
    deviceIds: [],
    lowColor: '#ef4444',
    highColor: '#3b82f6',
    durationMin: 0 // 0 = hold until BG returns to normal
  },
  bambu: {
    enabled: false,
    deviceIds: [],
    finishColor: '#22c55e',
    failColor: '#ef4444',
    flashCount: 3
  },
  bosch: {
    enabled: false,
    deviceIds: [],
    finishColor: '#38bdf8',
    flashCount: 3
  },
  tautulli: {
    enabled: false,
    playerName: 'Living Room Shield',
    turnOffIds: [],
    turnOnIds: [],
    restoreOnStop: true
  },
  routines: {
    goodnightNestEco: true,
    movieBrightness: 15,
    movieThrottleSab: true
  }
};

function getAutomationsConfig() {
  const raw = (config && config.automations) || {};
  return {
    nightscout: { ...DEFAULT_AUTOMATIONS.nightscout, ...(raw.nightscout || {}) },
    bambu: { ...DEFAULT_AUTOMATIONS.bambu, ...(raw.bambu || {}) },
    bosch: { ...DEFAULT_AUTOMATIONS.bosch, ...(raw.bosch || {}) },
    tautulli: { ...DEFAULT_AUTOMATIONS.tautulli, ...(raw.tautulli || {}) },
    tautulliRules: Array.isArray(raw.tautulliRules) ? raw.tautulliRules : undefined,
    routines: { ...DEFAULT_AUTOMATIONS.routines, ...(raw.routines || {}) }
  };
}

function sleepMs(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function getGoveeDevicesByIds(ids) {
  const idSet = new Set((ids || []).map(String));
  return (lastGoveeState && Array.isArray(lastGoveeState.devices) ? lastGoveeState.devices : [])
    .filter((d) => d && idSet.has(String(d.id)));
}

function snapshotGoveeDevices(devs) {
  return (devs || []).map((d) => ({
    id: d.id,
    sku: d.sku,
    on: Boolean(d.on),
    hasBrightness: Boolean(d.hasBrightness),
    brightness: Number(d.brightness) || 100,
    hasColorRgb: Boolean(d.hasColorRgb),
    colorHex: d.colorHex || '#ffffff',
    hasColorTemp: Boolean(d.hasColorTemp),
    colorTempK: Number(d.colorTempK) || 3500
  }));
}

async function fetchLiveGoveeSnapshots(devs) {
  const apiKey = getDecryptedGoveeKey();
  const baseSnaps = snapshotGoveeDevices(devs);
  if (!apiKey || !baseSnaps.length) return baseSnaps;
  const headers = { 'Govee-API-Key': apiKey, Accept: 'application/json' };

  await Promise.all(baseSnaps.map(async (s) => {
    try {
      const stRes = await httpPostJson(
        'https://openapi.api.govee.com/router/api/v1/device/state',
        { requestId: goveeRequestId(), payload: { sku: s.sku, device: s.id } },
        4500,
        headers
      );
      const stCaps = (stRes && stRes.payload && Array.isArray(stRes.payload.capabilities))
        ? stRes.payload.capabilities
        : [];
      let reportedCt = 0;
      let reportedRgb = 0;
      for (const sc of stCaps) {
        if (!sc || !sc.state) continue;
        if (sc.instance === 'powerSwitch') s.on = Number(sc.state.value) === 1;
        if (sc.instance === 'brightness' && typeof sc.state.value === 'number') s.brightness = sc.state.value;
        if (sc.instance === 'colorRgb' && typeof sc.state.value === 'number' && sc.state.value > 0) {
          reportedRgb = sc.state.value;
          s.colorHex = goveeIntToHex(sc.state.value);
        }
        if (sc.instance === 'colorTemperatureK' && typeof sc.state.value === 'number' && sc.state.value > 0) {
          reportedCt = sc.state.value;
          s.colorTempK = sc.state.value;
        }
      }
      // Govee reports colorTemperatureK > 0 when in white mode (even if colorRgb has a stale value)
      s.useColorTemp = Boolean(s.hasColorTemp && (reportedCt > 0 || (reportedRgb === 0 && (!s.colorHex || s.colorHex.toLowerCase() === '#ffffff'))));
      const live = (lastGoveeState.devices || []).find((d) => d && d.id === s.id);
      if (live) {
        live.on = s.on;
        live.brightness = s.brightness;
        live.colorHex = s.colorHex;
        live.colorTempK = s.colorTempK;
      }
    } catch (_) {}
  }));
  return baseSnaps;
}

async function restoreGoveeSnapshots(snaps, powerOnly = false) {
  const apiKey = getDecryptedGoveeKey();
  if (!apiKey || !Array.isArray(snaps) || !snaps.length) return;
  const headers = { 'Govee-API-Key': apiKey, Accept: 'application/json' };

  await Promise.all(snaps.map(async (s) => {
    if (!s.on) {
      if (!powerOnly && (s.hasColorTemp || s.hasColorRgb || s.colorHex || s.colorTempK || s.brightness)) {
        await sendGoveeCapability(headers, s.sku, s.id, {
          type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: 1
        }).catch(() => {});
        await sleepMs(450);
        if (s.hasColorTemp && (s.useColorTemp || !s.colorHex || String(s.colorHex).toLowerCase() === '#ffffff')) {
          await sendGoveeCapability(headers, s.sku, s.id, {
            type: 'devices.capabilities.color_setting', instance: 'colorTemperatureK', value: s.colorTempK || 3500
          }).catch(() => {});
          await sleepMs(400);
        } else if (s.hasColorRgb && s.colorHex) {
          await sendGoveeCapability(headers, s.sku, s.id, {
            type: 'devices.capabilities.color_setting', instance: 'colorRgb', value: goveeHexToInt(s.colorHex)
          }).catch(() => {});
          await sleepMs(400);
        }
        if (s.hasBrightness && s.brightness) {
          await sendGoveeCapability(headers, s.sku, s.id, {
            type: 'devices.capabilities.range', instance: 'brightness', value: Math.max(1, Math.min(100, Number(s.brightness)))
          }).catch(() => {});
          await sleepMs(400);
        }
      }
      await sendGoveeCapability(headers, s.sku, s.id, {
        type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: 0
      }).catch(() => {});
      await sleepMs(500);
      await sendGoveeCapability(headers, s.sku, s.id, {
        type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: 0
      }).catch(() => {});
    } else {
      await sendGoveeCapability(headers, s.sku, s.id, {
        type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: 1
      }).catch(() => {});
      if (!powerOnly) {
        await sleepMs(700);
        if (s.hasColorTemp && (s.useColorTemp || !s.colorHex || s.colorHex.toLowerCase() === '#ffffff')) {
          await sendGoveeCapability(headers, s.sku, s.id, {
            type: 'devices.capabilities.color_setting', instance: 'colorTemperatureK', value: s.colorTempK || 3500
          }).catch(() => {});
        } else if (s.hasColorRgb && s.colorHex) {
          await sendGoveeCapability(headers, s.sku, s.id, {
            type: 'devices.capabilities.color_setting', instance: 'colorRgb', value: goveeHexToInt(s.colorHex)
          }).catch(() => {});
        }
        if (s.hasBrightness) {
          await sleepMs(500);
          await sendGoveeCapability(headers, s.sku, s.id, {
            type: 'devices.capabilities.range', instance: 'brightness', value: Math.max(1, Math.min(100, s.brightness))
          }).catch(() => {});
        }
      }
    }
    const live = (lastGoveeState.devices || []).find((d) => d && d.id === s.id);
    if (live) {
      live.on = s.on;
      live.brightness = s.brightness;
      live.colorHex = s.colorHex;
      live.colorTempK = s.colorTempK;
    }
  }));
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('govee-updated', { ...lastGoveeState });
}

async function flashGoveeDevices(deviceIds, colorHex, flashCount = 3) {
  const apiKey = getDecryptedGoveeKey();
  if (!apiKey) return;
  const devs = getGoveeDevicesByIds(deviceIds);
  if (!devs.length) return;

  const headers = { 'Govee-API-Key': apiKey, Accept: 'application/json' };
  const snaps = await fetchLiveGoveeSnapshots(devs);
  const rgbInt = goveeHexToInt(colorHex || '#22c55e');
  const count = Math.max(1, Math.min(5, Number(flashCount) || 3));

  // Turn on and set the alert color ONCE first so every flash is the alert color
  await Promise.all(devs.map(async (d) => {
    await sendGoveeCapability(headers, d.sku, d.id, {
      type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: 1
    }).catch(() => {});
    if (d.hasColorRgb) {
      await sleepMs(400);
      await sendGoveeCapability(headers, d.sku, d.id, {
        type: 'devices.capabilities.color_setting', instance: 'colorRgb', value: rgbInt
      }).catch(() => {});
    }
  }));
  await sleepMs(900);

  for (let i = 0; i < count; i++) {
    await Promise.all(devs.map(async (d) => {
      await sendGoveeCapability(headers, d.sku, d.id, {
        type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: 0
      }).catch(() => {});
    }));
    await sleepMs(750);
    if (i < count - 1) {
      await Promise.all(devs.map(async (d) => {
        await sendGoveeCapability(headers, d.sku, d.id, {
          type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: 1
        }).catch(() => {});
      }));
      await sleepMs(950);
    }
  }

  await sleepMs(800);
  await restoreGoveeSnapshots(snaps, false);
}

// --- 1. Nightscout -> Govee Visual Alert ---
let nsAutoActive = false;
let nsAutoState = '';
let nsAutoSnapshots = null;
let nsAutoTimer = null;

async function clearNightscoutGoveeAlert() {
  if (nsAutoTimer) { clearTimeout(nsAutoTimer); nsAutoTimer = null; }
  if (!nsAutoActive) return;
  nsAutoActive = false;
  nsAutoState = '';
  const snaps = nsAutoSnapshots;
  nsAutoSnapshots = null;
  if (snaps) await restoreGoveeSnapshots(snaps, false);
}

async function handleNightscoutGoveeAutomation({ isLow, isHigh }) {
  try {
    const cfg = getAutomationsConfig().nightscout;
    if (!cfg.enabled || !cfg.deviceIds.length) return;

    const snoozed = typeof nsSnoozeUntil === 'number' && Date.now() < nsSnoozeUntil;
    if (snoozed || (!isLow && !isHigh)) {
      if (nsAutoActive) await clearNightscoutGoveeAlert();
      return;
    }

    const nextType = isLow ? 'low' : 'high';
    if (nsAutoActive && nsAutoState === nextType) return;

    const apiKey = getDecryptedGoveeKey();
    if (!apiKey) return;
    const devs = getGoveeDevicesByIds(cfg.deviceIds);
    if (!devs.length) return;

    if (!nsAutoActive) {
      nsAutoSnapshots = await fetchLiveGoveeSnapshots(devs);
    }
    nsAutoActive = true;
    nsAutoState = nextType;

    const headers = { 'Govee-API-Key': apiKey, Accept: 'application/json' };
    const colorHex = nextType === 'low' ? cfg.lowColor : cfg.highColor;
    const rgbInt = goveeHexToInt(colorHex);

    for (const d of devs) {
      await sendGoveeCapability(headers, d.sku, d.id, {
        type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: 1
      }).catch(() => {});
      if (d.hasColorRgb) {
        await sendGoveeCapability(headers, d.sku, d.id, {
          type: 'devices.capabilities.color_setting', instance: 'colorRgb', value: rgbInt
        }).catch(() => {});
      }
      d.on = true;
      d.colorHex = colorHex;
    }
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('govee-updated', { ...lastGoveeState });

    if (nsAutoTimer) { clearTimeout(nsAutoTimer); nsAutoTimer = null; }
    const durMin = Number(cfg.durationMin) || 0;
    if (durMin > 0) {
      nsAutoTimer = setTimeout(() => { clearNightscoutGoveeAlert(); }, durMin * 60 * 1000);
    }
  } catch (_) {}
}

// --- 2. Bambu Lab -> Govee Flash ---
async function handleBambuGoveeAutomation(kind) {
  try {
    const cfg = getAutomationsConfig().bambu;
    if (!cfg.enabled || !cfg.deviceIds.length) return;
    const color = kind === 'fail' ? cfg.failColor : cfg.finishColor;
    await flashGoveeDevices(cfg.deviceIds, color, cfg.flashCount || 3);
  } catch (_) {}
}

// --- 3. Bosch Dishwasher -> Govee Flash ---
let lastBoschFlashAt = 0;
async function handleBoschGoveeAutomation() {
  try {
    if (Date.now() - lastBoschFlashAt < 60000) return;
    const cfg = getAutomationsConfig().bosch;
    if (!cfg.enabled || !cfg.deviceIds.length) return;
    lastBoschFlashAt = Date.now();
    await flashGoveeDevices(cfg.deviceIds, cfg.finishColor, cfg.flashCount || 3);
  } catch (_) {}
}

// --- 4. Tautulli / Plex -> Govee Playback Scene ---
let tautulliSceneActive = false;
let tautulliSnapshots = null;

async function handleTautulliGoveeAutomation(data) {
  try {
    const cfg = getAutomationsConfig().tautulli;
    if (!cfg.enabled || !cfg.playerName || (!cfg.turnOffIds.length && !cfg.turnOnIds.length)) return;

    const needle = String(cfg.playerName).trim().toLowerCase();
    const sessions = Array.isArray(data && data.sessions) ? data.sessions : [];
    const isPlaying = sessions.some((s) => {
      if (!s) return false;
      const st = String(s.state || '').toLowerCase();
      if (st !== 'playing' && st !== 'buffering') return false;
      const hay = `${s.player || ''} ${s.device || ''} ${s.product || ''} ${s.friendly_name || ''}`.toLowerCase();
      return hay.includes(needle);
    });

    if (isPlaying && !tautulliSceneActive) {
      const apiKey = getDecryptedGoveeKey();
      if (!apiKey) return;
      const offDevs = getGoveeDevicesByIds(cfg.turnOffIds);
      const onDevs = getGoveeDevicesByIds(cfg.turnOnIds);
      const allInvolved = [...new Map([...offDevs, ...onDevs].map((d) => [d.id, d])).values()];
      if (!allInvolved.length) return;

      tautulliSnapshots = await fetchLiveGoveeSnapshots(allInvolved);
      tautulliSceneActive = true;

      const headers = { 'Govee-API-Key': apiKey, Accept: 'application/json' };
      for (const d of offDevs) {
        await sendGoveeCapability(headers, d.sku, d.id, {
          type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: 0
        }).catch(() => {});
        d.on = false;
      }
      for (const d of onDevs) {
        await sendGoveeCapability(headers, d.sku, d.id, {
          type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: 1
        }).catch(() => {});
        d.on = true;
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('govee-updated', { ...lastGoveeState });
        mainWindow.webContents.send('toast', `Playback started on ${cfg.playerName}: Lights adjusted`);
      }
    } else if (!isPlaying && tautulliSceneActive) {
      tautulliSceneActive = false;
      const snaps = tautulliSnapshots;
      tautulliSnapshots = null;
      if (cfg.restoreOnStop && snaps) {
        await restoreGoveeSnapshots(snaps, true);
      }
    }
  } catch (_) {}
}

// --- 5. IPC Handlers & One-Click Routines ---
ipcMain.handle('get-automations', () => getAutomationsConfig());

ipcMain.handle('save-automations', (_, partial) => {
  const cur = getAutomationsConfig();
  config.automations = {
    nightscout: { ...cur.nightscout, ...((partial && partial.nightscout) || {}) },
    bambu: { ...cur.bambu, ...((partial && partial.bambu) || {}) },
    bosch: { ...cur.bosch, ...((partial && partial.bosch) || {}) },
    tautulli: { ...cur.tautulli, ...((partial && partial.tautulli) || {}) },
    tautulliRules: Array.isArray(partial && partial.tautulliRules) ? partial.tautulliRules.map((r, i) => ({ id: (r && r.id) || ('rule-' + (i + 1)), ...r })) : cur.tautulliRules,
    routines: { ...cur.routines, ...((partial && partial.routines) || {}) }
  };
  saveConfig();
  return { ok: true, automations: config.automations };
});

ipcMain.handle('test-automation', async (_, kind) => {
  const cfg = getAutomationsConfig();
  if (kind === 'nightscout') {
    await flashGoveeDevices(cfg.nightscout.deviceIds, cfg.nightscout.lowColor, 2);
  } else if (kind === 'bambu') {
    await flashGoveeDevices(cfg.bambu.deviceIds, cfg.bambu.finishColor, cfg.bambu.flashCount || 3);
  } else if (kind === 'bosch') {
    await flashGoveeDevices(cfg.bosch.deviceIds, cfg.bosch.finishColor, cfg.bosch.flashCount || 3);
  }
  return { ok: true };
});

ipcMain.handle('run-routine', async (_, payload) => {
  try {
    const name = String((payload && payload.name) || '');
    const room = String((payload && payload.room) || '').trim();
    const apiKey = getDecryptedGoveeKey();
    const rCfg = getAutomationsConfig().routines;

    if (name === 'goodnight') {
      if (apiKey) {
        const headers = { 'Govee-API-Key': apiKey, Accept: 'application/json' };
        for (const d of (lastGoveeState.devices || [])) {
          if (d && d.on) {
            await sendGoveeCapability(headers, d.sku, d.id, {
              type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: 0
            }).catch(() => {});
            d.on = false;
          }
        }
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('govee-updated', { ...lastGoveeState });
      }
      if (rCfg.goodnightNestEco && lastNestState && lastNestState.ok && lastNestState.deviceName) {
        try {
          const nc = getDecryptedNestConfig();
          const token = await ensureNestToken(nc);
          await httpPostJson(`https://smartdevicemanagement.googleapis.com/v1/${lastNestState.deviceName}:executeCommand`, {
            command: 'sdm.devices.commands.ThermostatEco.SetMode',
            params: { mode: 'MANUAL_ECO' }
          }, 5000, { Authorization: `Bearer ${token}` }).catch(() => {});
          pollNestStateOnce();
        } catch (_) {}
      }
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('toast', 'Goodnight routine ran: Lights off' + (rCfg.goodnightNestEco ? ' & Nest Eco' : ''));
      return { ok: true };
    }

    if (name === 'movie') {
      if (!apiKey) return { ok: false, error: 'Govee API key not configured.' };
      const headers = { 'Govee-API-Key': apiKey, Accept: 'application/json' };
      const targets = (lastGoveeState.devices || []).filter((d) => d && (!room || d.room === room));
      const bri = Math.max(1, Math.min(100, Number(rCfg.movieBrightness) || 15));
      for (const d of targets) {
        await sendGoveeCapability(headers, d.sku, d.id, {
          type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: 1
        }).catch(() => {});
        if (d.hasBrightness) {
          await sendGoveeCapability(headers, d.sku, d.id, {
            type: 'devices.capabilities.range', instance: 'brightness', value: bri
          }).catch(() => {});
        }
        if (d.hasColorTemp) {
          await sendGoveeCapability(headers, d.sku, d.id, {
            type: 'devices.capabilities.color_setting', instance: 'colorTemperatureK', value: Math.max(d.colorTempMin || 2000, 2700)
          }).catch(() => {});
        }
        d.on = true;
        d.brightness = bri;
      }
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('govee-updated', { ...lastGoveeState });

      if (rCfg.movieThrottleSab) {
        const sabTab = (config.tabs || []).find((t) => t.id === 'sabnzbd');
        const rawKey = (config.apiKeys && config.apiKeys.sabnzbd) || '';
        const sabKey = typeof decryptSecret === 'function' ? (decryptSecret(rawKey) || rawKey) : rawKey;
        if (sabTab && sabKey) {
          const base = String(sabTab.url || '').replace(/\/+$/, '');
          await httpGetJson(`${base}/api?mode=config&name=speedlimit&value=25&output=json&apikey=${encodeURIComponent(sabKey)}`, 3500).catch(() => {});
        }
      }
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('toast', `Movie Mode (${room || 'All'}): Dimmed to ${bri}%`);
      return { ok: true };
    }

    return { ok: false, error: 'Unknown routine.' };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Routine failed.' };
  }
});
// === v1131-automations-end ===

// === v1132-multitaut-start ===
function getTautulliRulesConfig() {
  const raw = (config && config.automations) || {};
  if (Array.isArray(raw.tautulliRules)) return raw.tautulliRules;
  // Migrate legacy single rule if present
  if (raw.tautulli && raw.tautulli.playerName) {
    return [{
      id: 'rule-legacy',
      enabled: Boolean(raw.tautulli.enabled),
      playerName: String(raw.tautulli.playerName || '').trim(),
      restoreOnStop: Boolean(raw.tautulli.restoreOnStop),
      turnOffIds: Array.isArray(raw.tautulli.turnOffIds) ? raw.tautulli.turnOffIds : [],
      turnOnIds: Array.isArray(raw.tautulli.turnOnIds) ? raw.tautulli.turnOnIds : []
    }];
  }
  return [];
}

const activeTautulliSessions = new Map(); // ruleId -> { active: bool, snaps: [...] }

async function handleMultiTautulliGoveeAutomation(data) {
  try {
    const rules = getTautulliRulesConfig().filter((r) => r && r.enabled && r.playerName);
    if (!rules.length) return;

    const sessions = Array.isArray(data && data.sessions) ? data.sessions : [];

    for (const rule of rules) {
      const needle = String(rule.playerName).trim().toLowerCase();
      const isPlaying = sessions.some((s) => {
        if (!s) return false;
        const st = String(s.state || '').toLowerCase();
        if (st !== 'playing' && st !== 'buffering') return false;
        const hay = `${s.player || ''} ${s.device || ''} ${s.product || ''} ${s.friendly_name || ''}`.toLowerCase();
        return hay.includes(needle);
      });

      const stObj = activeTautulliSessions.get(rule.id) || { active: false, snaps: null };

      if (isPlaying && !stObj.active) {
        const apiKey = getDecryptedGoveeKey();
        if (!apiKey) continue;
        const offDevs = getGoveeDevicesByIds(rule.turnOffIds);
        const onDevs = getGoveeDevicesByIds(rule.turnOnIds);
        const allInvolved = [...new Map([...offDevs, ...onDevs].map((d) => [d.id, d])).values()];
        if (!allInvolved.length) continue;

        stObj.snaps = await fetchLiveGoveeSnapshots(allInvolved);
        stObj.active = true;
        activeTautulliSessions.set(rule.id, stObj);

        const headers = { 'Govee-API-Key': apiKey, Accept: 'application/json' };
        for (const d of offDevs) {
          await sendGoveeCapability(headers, d.sku, d.id, {
            type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: 0
          }).catch(() => {});
          d.on = false;
        }
        for (const d of onDevs) {
          await sendGoveeCapability(headers, d.sku, d.id, {
            type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: 1
          }).catch(() => {});
          d.on = true;
        }
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('govee-updated', { ...lastGoveeState });
          mainWindow.webContents.send('toast', `Playback started on ${rule.playerName}: Lights adjusted`);
        }
      } else if (!isPlaying && stObj.active) {
        stObj.active = false;
        const snaps = stObj.snaps;
        stObj.snaps = null;
        activeTautulliSessions.set(rule.id, stObj);
        if (rule.restoreOnStop && snaps) {
          await restoreGoveeSnapshots(snaps, true);
        }
      }
    }
  } catch (_) {}
}
// === v1132-multitaut-end ===

// === v1132-watermark-start ===
function injectWatermarkIntoView() {}
// === v1132-watermark-end ===

// === v1132-rolling-agenda-start ===
function parseRollingEventsFromIcs(icsText, numDays = 5) {
  const unfolded = String(icsText || '').replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);
  const now = new Date();
  const dayNames = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

  const toLocalDateKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dayDiff = (a, b) => {
    const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((utcB - utcA) / 86400000);
  };

  const daySlots = [];
  for (let i = 0; i < numDays; i++) {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 23, 59, 59, 999);
    const shortDate = start.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    const fullDate = start.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    daySlots.push({
      offset: i,
      isToday: i === 0,
      dateKey: toLocalDateKey(start),
      dayCode: dayNames[start.getDay()],
      label: i === 0 ? `Today • ${shortDate}` : (i === 1 ? `Tomorrow • ${shortDate}` : shortDate),
      fullDate,
      start,
      end,
      events: []
    });
  }

  let cur = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { cur = { exdates: [] }; continue; }
    if (line === 'END:VEVENT') {
      if (cur && cur.dtstart && cur.summary) {
        const parsedStart = parseIcsDate(cur.dtstart);
        if (parsedStart) {
          const startDate = parsedStart.date;
          const parsedEnd = cur.dtend ? parseIcsDate(cur.dtend) : null;
          const cleanSummary = cur.summary.replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\n/g, ' ').trim();
          const exKeys = new Set(
            cur.exdates
              .map((exRaw) => parseIcsDate(exRaw))
              .filter(Boolean)
              .map((p) => toLocalDateKey(p.date))
          );

          let rruleParts = null;
          if (cur.rrule && !cur.recurrenceId) {
            rruleParts = {};
            String(cur.rrule).split(';').forEach((kv) => {
              const [k, v] = kv.split('=');
              if (k && v) rruleParts[k.toUpperCase()] = v.toUpperCase();
            });
          }

          const isMidnight = (d) => d && d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0;
          const isEffectiveAllDay = Boolean(
            parsedStart.allDay ||
            (parsedEnd && isMidnight(startDate) && isMidnight(parsedEnd.date) && dayDiff(startDate, parsedEnd.date) >= 1)
          );

          // Calculate how many calendar days a single occurrence spans (e.g., 7 for a week-long block)
          let spanDays = 1;
          if (parsedEnd) {
            const rawSpan = dayDiff(startDate, parsedEnd.date);
            if (isEffectiveAllDay || isMidnight(parsedEnd.date)) {
              spanDays = Math.max(1, rawSpan);
            } else {
              spanDays = Math.max(1, rawSpan + 1);
            }
          }

          const matchesRruleStart = (candDate) => {
            if (!rruleParts) return false;
            const freq = rruleParts.FREQ || '';
            const interval = Math.max(1, parseInt(rruleParts.INTERVAL || '1', 10) || 1);
            const count = rruleParts.COUNT ? parseInt(rruleParts.COUNT, 10) : null;
            const untilParsed = rruleParts.UNTIL ? parseIcsDate(rruleParts.UNTIL) : null;
            if (untilParsed && candDate > untilParsed.date) return false;
            const diffDays = dayDiff(startDate, candDate);
            if (diffDays < 0) return false;

            if (freq === 'DAILY') {
              if (diffDays % interval === 0) {
                const occIndex = Math.floor(diffDays / interval) + 1;
                return !count || occIndex <= count;
              }
            } else if (freq === 'WEEKLY') {
              const byDays = rruleParts.BYDAY
                ? rruleParts.BYDAY.split(',').map((s) => s.replace(/[^A-Z]/g, ''))
                : [dayNames[startDate.getDay()]];
              const startWeekSun = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() - startDate.getDay());
              const candWeekSun = new Date(candDate.getFullYear(), candDate.getMonth(), candDate.getDate() - candDate.getDay());
              const diffWeeks = Math.round(dayDiff(startWeekSun, candWeekSun) / 7);
              const candDayCode = dayNames[candDate.getDay()];
              if (diffWeeks >= 0 && diffWeeks % interval === 0 && byDays.includes(candDayCode)) {
                const approxOcc = Math.floor(diffWeeks / interval) * byDays.length + 1;
                return !count || approxOcc <= count;
              }
            } else if (freq === 'MONTHLY') {
              const diffMonths = (candDate.getFullYear() - startDate.getFullYear()) * 12 + (candDate.getMonth() - startDate.getMonth());
              if (diffMonths >= 0 && diffMonths % interval === 0 && startDate.getDate() === candDate.getDate()) {
                const occIndex = Math.floor(diffMonths / interval) + 1;
                return !count || occIndex <= count;
              }
            } else if (freq === 'YEARLY') {
              const diffYears = candDate.getFullYear() - startDate.getFullYear();
              if (diffYears >= 0 && diffYears % interval === 0 && startDate.getMonth() === candDate.getMonth() && startDate.getDate() === candDate.getDate()) {
                const occIndex = Math.floor(diffYears / interval) + 1;
                return !count || occIndex <= count;
              }
            }
            return false;
          };

          for (const slot of daySlots) {
            if (exKeys.has(slot.dateKey)) continue;

            let matches = false;
            if (isEffectiveAllDay && parsedEnd) {
              matches = startDate <= slot.start && parsedEnd.date > slot.start;
            } else if (parsedEnd) {
              matches = startDate <= slot.end && parsedEnd.date >= slot.start;
            } else {
              matches = toLocalDateKey(startDate) === slot.dateKey;
            }

            if (!matches && rruleParts) {
              // Check if an occurrence started today or up to (spanDays - 1) days ago
              const maxBack = Math.min(spanDays, 60);
              for (let back = 0; back < maxBack; back++) {
                const cand = new Date(slot.start.getFullYear(), slot.start.getMonth(), slot.start.getDate() - back);
                if (exKeys.has(toLocalDateKey(cand))) continue;
                if (matchesRruleStart(cand)) {
                  matches = true;
                  break;
                }
              }
            }

            if (matches) {
              slot.events.push({
                summary: cleanSummary,
                allDay: isEffectiveAllDay,
                sortKey: isEffectiveAllDay ? -1 : (startDate.getHours() * 60 + startDate.getMinutes()),
                timeLabel: isEffectiveAllDay ? 'All Day' : startDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
              });
            }
          }
        }
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).split(';')[0].toUpperCase();
    const val = line.slice(colonIdx + 1);
    if (key === 'SUMMARY') cur.summary = val;
    else if (key === 'DTSTART') cur.dtstart = val;
    else if (key === 'DTEND') cur.dtend = val;
    else if (key === 'RRULE') cur.rrule = val;
    else if (key === 'RECURRENCE-ID') cur.recurrenceId = val;
    else if (key === 'EXDATE') {
      val.split(',').forEach((v) => { if (v.trim()) cur.exdates.push(v.trim()); });
    }
  }

  return daySlots.map((slot) => ({
    offset: slot.offset,
    isToday: slot.isToday,
    dateKey: slot.dateKey,
    label: slot.label,
    fullDate: slot.fullDate,
    events: slot.events
  }));
}

async function pollRollingCalendarsOnce() {
  const cals = getConfiguredCalendars();
  if (!cals.length) {
    const empty = { configured: false, days: [], events: [] };
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('agenda-updated', empty);
    return empty;
  }

  const numDays = Math.max(1, Math.min(14, Number(config && config.agendaDays) || 5));
  const now = new Date();
  const mergedDays = [];
  for (let i = 0; i < numDays; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const shortDate = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    const fullDate = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    mergedDays.push({
      offset: i,
      isToday: i === 0,
      dateKey: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      label: i === 0 ? `Today • ${shortDate}` : (i === 1 ? `Tomorrow • ${shortDate}` : shortDate),
      fullDate,
      events: []
    });
  }

  const errors = [];
  await Promise.all(cals.map(async (cal) => {
    try {
      const ics = await fetchTextUrl(cal.url, 8000);
      const calDays = parseRollingEventsFromIcs(ics, numDays);
      calDays.forEach((cd, idx) => {
        if (!mergedDays[idx]) return;
        cd.events.forEach((ev) => {
          mergedDays[idx].events.push({
            ...ev,
            calendarName: cal.name || 'Calendar',
            color: cal.color || '#8b5cf6'
          });
        });
      });
    } catch (err) {
      errors.push(`${cal.name || 'Calendar'}: ${(err && err.message) || 'fetch failed'}`);
    }
  }));

  mergedDays.forEach((day) => {
    day.events.sort((a, b) => a.sortKey - b.sortKey);
    const seen = new Set();
    day.events = day.events.filter((ev) => {
      const sig = `${String(ev.summary || '').toLowerCase().trim()}|${ev.timeLabel || ''}`;
      if (seen.has(sig)) return false;
      seen.add(sig);
      return true;
    }).slice(0, 12);
  });

  const totalEvents = mergedDays.reduce((sum, d) => sum + d.events.length, 0);
  const payload = {
    configured: true,
    numDays,
    days: mergedDays,
    events: mergedDays[0] ? mergedDays[0].events : [],
    error: totalEvents === 0 && errors.length ? errors[0] : '',
    updatedAt: Date.now()
  };
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('agenda-updated', payload);
  return payload;
}

ipcMain.removeHandler('get-today-agenda');
ipcMain.handle('get-today-agenda', async () => pollRollingCalendarsOnce());
setTimeout(() => pollRollingCalendarsOnce(), 10000);
setInterval(() => pollRollingCalendarsOnce(), 10 * 60 * 1000);
// === v1132-rolling-agenda-end ===

// === v1132-govee-rename-start ===
ipcMain.handle('rename-govee-room', (_, payload) => {
  const oldRoom = String((payload && payload.oldRoom) || '').trim();
  const newRoom = String((payload && payload.newRoom) || '').trim();
  if (!oldRoom || !newRoom || oldRoom === newRoom) {
    return { ok: false, error: 'Enter a new room group name.' };
  }

  config.goveeConfig = { ...(config.goveeConfig || {}) };
  const overrides = { ...(config.goveeConfig.roomOverrides || {}) };

  (lastGoveeState.devices || []).forEach((d) => {
    if (d && d.room === oldRoom) {
      d.room = newRoom;
      overrides[d.id] = newRoom;
    }
  });

  Object.keys(overrides).forEach((devId) => {
    if (overrides[devId] === oldRoom) overrides[devId] = newRoom;
  });

  config.goveeConfig.roomOverrides = overrides;
  saveConfig();

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('govee-updated', { ...lastGoveeState });
    mainWindow.webContents.send('toast', `Renamed "${oldRoom}" to "${newRoom}"`);
  }
  return { ok: true, state: lastGoveeState };
});
// === v1132-govee-rename-end ===

// === v1132-toast-icon-start ===
function getToastIconPath() {
  const dirs = [
    path.join(__dirname, '..', 'assets'),
    path.join(process.resourcesPath || __dirname, 'assets'),
    path.join(app.getAppPath(), 'assets')
  ];
  const files = ['icon.png', 'logo.png', 'icon.ico'];
  for (const dir of dirs) {
    for (const f of files) {
      const p = path.join(dir, f);
      try { if (fs.existsSync(p)) return p; } catch (_) {}
    }
  }
  return '';
}

function registerWindowsToastBrandingSync() {
  if (process.platform !== 'win32') return;
  try {
    const iconPath = getToastIconPath();
    if (!iconPath) return;
    const { execFileSync } = require('child_process');
    const regKey = 'HKCU\\Software\\Classes\\AppUserModelId\\MaceCommand.Desktop';
    execFileSync('reg.exe', ['add', regKey, '/v', 'DisplayName', '/t', 'REG_SZ', '/d', 'Mace Command', '/f'], { windowsHide: true });
    execFileSync('reg.exe', ['add', regKey, '/v', 'IconUri', '/t', 'REG_SZ', '/d', iconPath, '/f'], { windowsHide: true });
    execFileSync('reg.exe', ['add', regKey, '/v', 'IconBackgroundColor', '/t', 'REG_SZ', '/d', 'FF141322', '/f'], { windowsHide: true });
  } catch (_) {}
}

function buildWindowsToastXml(title, body, iconFilePath) {
  const esc = (s) => String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  const fileUri = iconFilePath ? ('file:///' + iconFilePath.replace(/\\/g, '/')) : '';
  const imgTag = fileUri ? `<image placement="appLogoOverride" src="${esc(fileUri)}"/>` : '';
  return `<toast><visual><binding template="ToastGeneric">${imgTag}<text>${esc(title)}</text><text>${esc(body)}</text></binding></visual></toast>`;
}

registerWindowsToastBrandingSync();
// === v1132-toast-icon-end ===

// === v1132-cameras-start ===
let ringApiInstance = null;
let ringCamerasCache = new Map();
let lastCamerasState = { configured: false, nest: [], ring: [] };

function getDecryptedRingToken(overrideToken) {
  const raw = overrideToken !== undefined
    ? String(overrideToken || '').trim()
    : String((config && config.ringConfig && config.ringConfig.refreshToken) || '').trim();
  if (!raw) return '';
  return raw.startsWith(ENC_PREFIX) ? (decryptSecret(raw) || '') : raw;
}

function broadcastCamerasState() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('cameras-updated', { ...lastCamerasState });
  }
}

async function discoverNestCameras() {
  try {
    const nc = getDecryptedNestConfig();
    if (!nc.projectId || !nc.clientId || !nc.clientSecret || !nc.refreshToken) return [];
    const token = await ensureNestToken(nc);
    const listRes = await httpGetJson(
      `https://smartdevicemanagement.googleapis.com/v1/enterprises/${encodeURIComponent(nc.projectId)}/devices`,
      6000,
      { Authorization: `Bearer ${token}` }
    );
    const devices = Array.isArray(listRes && listRes.devices) ? listRes.devices : [];
    return devices
      .filter((d) => {
        if (!d || !d.traits) return false;
        const t = String(d.type || '');
        return t.includes('CAMERA') || t.includes('DOORBELL') || Boolean(d.traits['sdm.devices.traits.CameraLiveStream']);
      })
      .map((d) => {
        const info = d.traits['sdm.devices.traits.Info'] || {};
        const streamTrait = d.traits['sdm.devices.traits.CameraLiveStream'] || {};
        const protocols = Array.isArray(streamTrait.supportedProtocols) ? streamTrait.supportedProtocols : [];
        const roomName = (Array.isArray(d.parentRelations) && d.parentRelations[0] && d.parentRelations[0].displayName) || '';
        const name = info.customName || roomName || 'Nest Camera';
        return {
          id: d.name,
          name,
          type: String(d.type || '').includes('DOORBELL') ? 'doorbell' : 'camera',
          supportsWebRtc: protocols.includes('WEB_RTC'),
          protocols
        };
      });
  } catch (_) {
    return [];
  }
}

// === v11417-binary-data-shim ===
(() => {
  const Module = require('module');
  const origResolve = Module._resolveFilename;
  Module._resolveFilename = function(request, parent, isMain, options) {
    if (
      typeof request === 'string' &&
      request.startsWith('lib/') &&
      parent &&
      typeof parent.filename === 'string' &&
      parent.filename.includes('binary-data')
    ) {
      const idx = parent.filename.indexOf('binary-data');
      const pkgRoot = parent.filename.slice(0, idx + 'binary-data'.length);
      const sub = request.slice(4); // e.g. 'binary-stream'
      const candidates = [
        path.join(pkgRoot, 'src', sub),
        path.join(pkgRoot, 'dist', sub),
        path.join(pkgRoot, 'lib', sub),
        path.join(pkgRoot, 'src', request),
        path.join(pkgRoot, 'dist', request),
        path.join(pkgRoot, request)
      ];
      for (const c of candidates) {
        try { return origResolve.call(this, c, parent, isMain, options); } catch (_) {}
      }
    }
    return origResolve.call(this, request, parent, isMain, options);
  };
})();
// === v11417-binary-data-shim-end ===
const { pathToFileURL: _ringPathToFileURL } = require('url');
let cachedRingMod = null;

async function loadRingModule() {
  if (cachedRingMod && cachedRingMod.RingApi && cachedRingMod.RingRestClient) return cachedRingMod;

  const appPath = app.getAppPath();
  const base = appPath.includes('app.asar')
    ? appPath.replace('app.asar', 'app.asar.unpacked')
    : appPath;
  const pkgRoots = [
    path.join(base, 'node_modules', 'ring-client-api'),
    path.join(appPath, 'node_modules', 'ring-client-api')
  ];

  const errors = [];
  async function tryImportFirst(relPaths) {
    for (const rootDir of pkgRoots) {
      for (const rel of relPaths) {
        const full = path.join(rootDir, rel);
        if (fs.existsSync(full)) {
          try {
            return await import(_ringPathToFileURL(full).href);
          } catch (e) {
            errors.push(`${rel}: ${(e && e.message) || e}`);
          }
        }
      }
    }
    return null;
  }

  let mod = await tryImportFirst(['lib/index.js', 'index.js']);
  if (!mod) {
    try { mod = await import('ring-client-api'); } catch (e) { errors.push(`pkg: ${(e && e.message) || e}`); }
  }

  const resolved = { ...(cachedRingMod || {}), ...(mod && mod.default ? mod.default : {}), ...(mod || {}) };

  if (!resolved.RingApi) {
    const apiMod = await tryImportFirst(['lib/api.js', 'lib/ring-api.js', 'lib/api/api.js', 'lib/api/ring-api.js']);
    if (apiMod && apiMod.RingApi) resolved.RingApi = apiMod.RingApi;
  }
  if (!resolved.RingRestClient) {
    const rcMod = await tryImportFirst(['lib/rest-client.js', 'lib/api/rest-client.js']);
    if (rcMod && rcMod.RingRestClient) resolved.RingRestClient = rcMod.RingRestClient;
  }

  if (errors.length) resolved._loadErrors = errors.join(' | ');
  if (resolved.RingApi || resolved.RingRestClient) {
    cachedRingMod = resolved;
  }
  return resolved;
}
async function initRingCameras(overrideToken) {
  const token = getDecryptedRingToken(overrideToken);
  if (!token) {
    ringCamerasCache.clear();
    return { ok: true, configured: false, cameras: [] };
  }

  let RingApi;
  try {
    const ringMod = await loadRingModule();
    RingApi = (ringMod && (ringMod.RingApi || (ringMod.default && ringMod.default.RingApi))) || null;
    if (!RingApi) {
      throw new Error((ringMod && ringMod._loadErrors) ? ringMod._loadErrors : 'RingApi export not found in ring-client-api');
    }
  } catch (loadErr) {
    const detail = loadErr && loadErr.message ? loadErr.message : String(loadErr);
    console.log('[Ring] Failed to load ring-client-api:', detail);
    return { ok: false, configured: true, cameras: [], error: 'Ring API load error: ' + detail };
  }

  try {
    if (ringApiInstance && !overrideToken) {
      try { ringApiInstance.disconnect(); } catch (_) {}
      ringApiInstance = null;
    }

    const api = new RingApi({ refreshToken: token, cameraStatusPollingSeconds: 30 });
    if (!overrideToken) {
      ringApiInstance = api;
      if (api.onRefreshTokenUpdated && typeof api.onRefreshTokenUpdated.subscribe === 'function') {
        api.onRefreshTokenUpdated.subscribe(({ newRefreshToken }) => {
          if (newRefreshToken && config) {
            config.ringConfig = { ...(config.ringConfig || {}), refreshToken: encryptSecret(newRefreshToken) };
            saveConfig();
          }
        });
      }
    }

    const cams = await api.getCameras();
    const list = [];
    if (!overrideToken) ringCamerasCache.clear();

    for (const cam of (cams || [])) {
      const id = String(cam.id);
      if (!overrideToken) {
        ringCamerasCache.set(id, cam);
        if (cam.onDoorbellPressed && typeof cam.onDoorbellPressed.subscribe === 'function') {
          cam.onDoorbellPressed.subscribe(() => {
            sendDesktopNotification(`Ring Doorbell: ${cam.name}`, 'Someone is at the door!', null);
          });
        }
        if (cam.onMotionDetected && typeof cam.onMotionDetected.subscribe === 'function') {
          let lastMotionAt = 0;
          cam.onMotionDetected.subscribe((motion) => {
            if (motion && Date.now() - lastMotionAt > 45000) {
              lastMotionAt = Date.now();
              sendDesktopNotification(`Ring Motion: ${cam.name}`, 'Motion detected on camera.', null);
            }
          });
        }
      }
      list.push({
        id,
        name: cam.name || 'Ring Camera',
        model: cam.model || '',
        isDoorbell: Boolean(cam.isDoorbot),
        batteryLevel: typeof cam.batteryLevel === 'number' ? cam.batteryLevel : null
      });
    }

    if (overrideToken) {
      try { api.disconnect(); } catch (_) {}
    }
    return { ok: true, configured: true, cameras: list };
  } catch (err) {
    return { ok: false, configured: true, cameras: [], error: (err && err.message) || 'Ring connection failed.' };
  }
}

async function pollCamerasOnce() {
  const [nestCams, ringRes] = await Promise.all([
    discoverNestCameras(),
    initRingCameras()
  ]);
  const ringCams = (ringRes && ringRes.cameras) || [];
  lastCamerasState = {
    configured: nestCams.length > 0 || ringCams.length > 0,
    nest: nestCams,
    ring: ringCams,
    ringError: (ringRes && !ringRes.ok && ringRes.error) ? ringRes.error : ''
  };
  broadcastCamerasState();
  return lastCamerasState;
}

ipcMain.handle('get-cameras-state', async () => pollCamerasOnce());

ipcMain.handle('test-ring-connection', async (_, refreshToken) => {
  return initRingCameras(String(refreshToken || '').trim());
});

// === v1136-ring-live-recordings-start ===
const ringLiveSessions = new Map();

ipcMain.handle('start-ring-live', async (_, payload) => {
  try {
    const cameraId = String((payload && payload.cameraId) || payload || '');
    const sdpOffer = String((payload && payload.sdpOffer) || '');
    if (!cameraId || !sdpOffer) {
      return { ok: false, error: 'Missing cameraId or SDP offer.' };
    }
    const cam = ringCamerasCache.get(cameraId);
    if (!cam) return { ok: false, error: 'Ring camera not found. Click Refresh first.' };

    const existing = ringLiveSessions.get(cameraId);
    if (existing) {
      try { existing.end(); } catch (_) {}
      ringLiveSessions.delete(cameraId);
    }

    if (typeof cam.createSimpleWebRtcSession !== 'function') {
      return { ok: false, error: 'This Ring camera or ring-client-api build does not support WebRTC live view.' };
    }
    const session = cam.createSimpleWebRtcSession();
    ringLiveSessions.set(cameraId, session);
    const sdpAnswer = await session.start(sdpOffer);
    return { ok: true, sdpAnswer };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Failed to start Ring live view.' };
  }
});

ipcMain.handle('stop-ring-live', async (_, cameraId) => {
  const id = String(cameraId || '');
  const session = ringLiveSessions.get(id);
  if (session) {
    try { session.end(); } catch (_) {}
    ringLiveSessions.delete(id);
  }
  return { ok: true };
});

ipcMain.handle('get-ring-events', async (_, cameraId) => {
  try {
    const cam = ringCamerasCache.get(String(cameraId || ''));
    if (!cam) return { ok: false, events: [], error: 'Ring camera not found.' };
    const res = await cam.getEvents({ limit: 10 });
    const list = Array.isArray(res && res.events) ? res.events : [];
    const events = list.map((ev) => ({
      dingId: String(ev.ding_id_str || ev.ding_id || ''),
      kind: String(ev.kind || 'motion'),
      createdAt: ev.created_at || '',
      recordingStatus: String((ev.recording && ev.recording.status) || '')
    })).filter((ev) => ev.dingId);
    return { ok: true, events };
  } catch (err) {
    return { ok: false, events: [], error: err && err.message ? err.message : 'Failed to load Ring events.' };
  }
});

ipcMain.handle('get-ring-recording-url', async (_, payload) => {
  try {
    const cameraId = String((payload && payload.cameraId) || '');
    const dingId = String((payload && payload.dingId) || '');
    const cam = ringCamerasCache.get(cameraId);
    if (!cam || !dingId) return { ok: false, error: 'Missing camera or event ID.' };
    const url = await cam.getRecordingUrl(dingId, { transcoded: true });
    if (!url) return { ok: false, error: 'No recording URL available (Ring Protect plan required).' };
    return { ok: true, url };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : 'Failed to fetch recording URL.' };
  }
});

ipcMain.handle('get-ring-all-events', async (_, limitPerCam) => {
  try {
    const perCam = Math.max(2, Math.min(10, Number(limitPerCam) || 5));
    const cams = Array.from(ringCamerasCache.values());
    const all = [];
    const telemetry = [];
    await Promise.all(cams.map(async (cam) => {
      const id = String(cam.id);
      const name = String(cam.name || 'Ring Camera');
      const d = cam.data || {};
      telemetry.push({
        id,
        name,
        model: String(cam.model || d.kind || 'Ring'),
        battery: cam.batteryLevel != null ? cam.batteryLevel : (d.battery_life != null ? Number(d.battery_life) : null),
        rssi: d.alerts && d.alerts.connection ? d.alerts.connection : (d.rssi != null ? d.rssi : null),
        online: d.alerts ? d.alerts.connection !== 'offline' : true
      });
      try {
        const res = await cam.getEvents({ limit: perCam });
        const list = Array.isArray(res && res.events) ? res.events : [];
        for (const ev of list) {
          const dingId = String(ev.ding_id_str || ev.ding_id || '');
          if (!dingId) continue;
          all.push({
            cameraId: id,
            cameraName: name,
            dingId,
            kind: String(ev.kind || 'motion'),
            createdAt: ev.created_at || '',
            ts: ev.created_at ? new Date(ev.created_at).getTime() : 0
          });
        }
      } catch (_) {}
    }));
    all.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    return { ok: true, events: all.slice(0, 30), telemetry };
  } catch (err) {
    return { ok: false, events: [], telemetry: [], error: err && err.message ? err.message : 'Failed to load detections' };
  }
});
// === v1136-ring-live-recordings-end ===
ipcMain.handle('get-ring-snapshot', async (_, cameraId) => {
  try {
    const cam = ringCamerasCache.get(String(cameraId || ''));
    if (!cam) return { ok: false, error: 'Ring camera not connected.' };
    const buf = await cam.getSnapshot();
    if (!buf || !buf.length) return { ok: false, error: 'Empty snapshot returned.' };
    return { ok: true, dataUrl: 'data:image/jpeg;base64,' + Buffer.from(buf).toString('base64') };
  } catch (err) {
    return { ok: false, error: (err && err.message) || 'Snapshot failed.' };
  }
});

ipcMain.handle('start-nest-webrtc', async (_, payload) => {
  try {
    const deviceName = String((payload && payload.deviceName) || '').trim();
    const offerSdp = String((payload && payload.offerSdp) || '');
    if (!deviceName || !offerSdp) return { ok: false, error: 'Missing deviceName or offerSdp.' };
    const nc = getDecryptedNestConfig();
    const token = await ensureNestToken(nc);
    const res = await httpPostJson(
      `https://smartdevicemanagement.googleapis.com/v1/${deviceName}:executeCommand`,
      {
        command: 'sdm.devices.commands.CameraLiveStream.GenerateWebRtcStream',
        params: { offerSdp }
      },
      10000,
      { Authorization: `Bearer ${token}` }
    );
    const r = res && res.results;
    if (!r || !r.answerSdp) return { ok: false, error: 'No WebRTC answerSdp returned from Google SDM.' };
    return { ok: true, answerSdp: r.answerSdp, mediaSessionId: r.mediaSessionId || '' };
  } catch (err) {
    return { ok: false, error: (err && err.message) || 'Failed to start Nest WebRTC stream.' };
  }
});

ipcMain.handle('extend-nest-webrtc', async (_, payload) => {
  try {
    const deviceName = String((payload && payload.deviceName) || '').trim();
    const mediaSessionId = String((payload && payload.mediaSessionId) || '').trim();
    if (!deviceName || !mediaSessionId) return { ok: false };
    const nc = getDecryptedNestConfig();
    const token = await ensureNestToken(nc);
    await httpPostJson(
      `https://smartdevicemanagement.googleapis.com/v1/${deviceName}:executeCommand`,
      {
        command: 'sdm.devices.commands.CameraLiveStream.ExtendWebRtcStream',
        params: { mediaSessionId }
      },
      6000,
      { Authorization: `Bearer ${token}` }
    );
    return { ok: true };
  } catch (_) {
    return { ok: false };
  }
});

ipcMain.handle('stop-nest-webrtc', async (_, payload) => {
  try {
    const deviceName = String((payload && payload.deviceName) || '').trim();
    const mediaSessionId = String((payload && payload.mediaSessionId) || '').trim();
    if (!deviceName || !mediaSessionId) return { ok: false };
    const nc = getDecryptedNestConfig();
    const token = await ensureNestToken(nc);
    await httpPostJson(
      `https://smartdevicemanagement.googleapis.com/v1/${deviceName}:executeCommand`,
      {
        command: 'sdm.devices.commands.CameraLiveStream.StopWebRtcStream',
        params: { mediaSessionId }
      },
      5000,
      { Authorization: `Bearer ${token}` }
    );
    return { ok: true };
  } catch (_) {
    return { ok: false };
  }
});

app.on('before-quit', () => {
  try { if (ringApiInstance) ringApiInstance.disconnect(); } catch (_) {}
});

setTimeout(() => pollCamerasOnce(), 12000);
// === v1132-cameras-end ===

// === v1132-ring-login-start ===
let pendingRingRestClient = null;

function loadRingRestClientClass() {
  const pkgEntry = require.resolve('ring-client-api');
  const pkgDir = path.dirname(pkgEntry);
  const candidates = [
    path.join(pkgDir, 'rest-client.js'),
    path.join(pkgDir, 'api', 'rest-client.js'),
    'ring-client-api/lib/rest-client',
    'ring-client-api/lib/api/rest-client',
    'ring-client-api'
  ];
  for (const modPath of candidates) {
    try {
      const m = require(modPath);
      if (m && typeof m.RingRestClient === 'function') return m.RingRestClient;
    } catch (_) {}
  }
  return null;
}

ipcMain.handle('ring-cloud-login', async (_, payload) => {
  const email = String((payload && payload.email) || '').trim();
  const password = String((payload && payload.password) || '');
  const code = String((payload && payload.code) || '').trim();
  if (!email || !password) {
    return { ok: false, error: 'Enter your Ring email and password.' };
  }

  let RingRestClient = null;
  try {
    const rm = await loadRingModule();
    RingRestClient = (rm && (rm.RingRestClient || (rm.default && rm.default.RingRestClient))) || null;
  } catch (_) {}
  
  if (!RingRestClient) {
    return { ok: false, error: 'Could not locate RingRestClient inside ring-client-api.' };
  }

  try {
    if (!code || !pendingRingRestClient) {
      pendingRingRestClient = new RingRestClient({ email, password });
    }
    const auth = await pendingRingRestClient.getAuth(code || undefined);
    if (auth && auth.refresh_token) {
      pendingRingRestClient = null;
      return { ok: true, refreshToken: auth.refresh_token };
    }
    return { ok: false, error: 'Ring did not return a refresh token.' };
  } catch (err) {
    const msg = (err && err.message) || 'Ring sign-in failed.';
    if (pendingRingRestClient && pendingRingRestClient.promptFor2fa) {
      return {
        ok: false,
        needsCode: true,
        error: `${pendingRingRestClient.promptFor2fa} — enter the code and click Sign In again.`
      };
    }
    if (/2fa|two.factor|verification|412/i.test(msg)) {
      return {
        ok: false,
        needsCode: true,
        error: 'Ring sent a 2FA code — enter it and click Sign In again.'
      };
    }
    return { ok: false, error: msg };
  }
});
// === v1132-ring-login-end ===



// === v1133-config-export-start ===
function v1133WalkDecrypt(val) {
  if (Array.isArray(val)) return val.map(v1133WalkDecrypt);
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = v1133WalkDecrypt(v);
    }
    return out;
  }
  if (typeof val === 'string' && typeof ENC_PREFIX === 'string' && val.startsWith(ENC_PREFIX)) {
    try {
      if (typeof decryptSecret === 'function') return decryptSecret(val);
    } catch (_) {}
  }
  return val;
}

function v1133WalkEncryptSecrets(val, keyName = '') {
  if (Array.isArray(val)) return val.map((item) => v1133WalkEncryptSecrets(item, keyName));
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = v1133WalkEncryptSecrets(v, k);
    }
    return out;
  }
  if (typeof val === 'string' && val.length > 0) {
    const isSecretKey = /(password|pass|secret|token|apikey|api_key|accesscode|access_code|pinhash|authkey)/i.test(keyName);
    if (isSecretKey && typeof ENC_PREFIX === 'string' && !val.startsWith(ENC_PREFIX)) {
      try {
        if (typeof encryptSecret === 'function') return encryptSecret(val);
      } catch (_) {}
    }
  }
  return val;
}

ipcMain.handle('export-decrypted-config', async () => {
  try {
    const { dialog } = require('electron');
    const cfgPath = path.join(app.getPath('userData'), 'unifi-config.json');
    if (!fs.existsSync(cfgPath)) {
      return { ok: false, error: 'Config file not found at ' + cfgPath };
    }
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    const decrypted = v1133WalkDecrypt(raw);

    const saveRes = await dialog.showSaveDialog({
      title: 'Export Full Mace Command Config (Decrypted)',
      defaultPath: path.join(app.getPath('desktop'), 'mace-command-config-decrypted.json'),
      filters: [{ name: 'JSON Files', extensions: ['json'] }]
    });
    if (saveRes.canceled || !saveRes.filePath) {
      return { ok: false, canceled: true };
    }

    fs.writeFileSync(saveRes.filePath, JSON.stringify(decrypted, null, 2), 'utf8');
    return { ok: true, filePath: saveRes.filePath };
  } catch (err) {
    return { ok: false, error: (err && err.message) || String(err) };
  }
});

ipcMain.handle('import-decrypted-config', async () => {
  try {
    const { dialog } = require('electron');
    const openRes = await dialog.showOpenDialog({
      title: 'Import Mace Command Config (JSON)',
      properties: ['openFile'],
      filters: [{ name: 'JSON Files', extensions: ['json'] }]
    });
    if (openRes.canceled || !openRes.filePaths || !openRes.filePaths[0]) {
      return { ok: false, canceled: true };
    }

    const imported = JSON.parse(fs.readFileSync(openRes.filePaths[0], 'utf8'));
    const payload = (imported && typeof imported === 'object' && imported.data && typeof imported.data === 'object')
      ? imported.data
      : imported;

    const cfgPath = path.join(app.getPath('userData'), 'unifi-config.json');
    const reEncrypted = v1133WalkEncryptSecrets(payload);
    fs.writeFileSync(cfgPath, JSON.stringify(reEncrypted, null, 2), 'utf8');

    // Hydrate in-memory config immediately so Settings UI & saveConfig() stay in sync
    if (typeof config !== 'undefined' && config && typeof config === 'object') {
      config = {
        ...((typeof DEFAULT_CONFIG !== 'undefined' && DEFAULT_CONFIG) ? DEFAULT_CONFIG : {}),
        ...payload,
        theme: {
          ...((typeof DEFAULT_THEME !== 'undefined' && DEFAULT_THEME) ? DEFAULT_THEME : {}),
          ...(payload.theme || {})
        },
        apiKeys: {
          ...((typeof DEFAULT_CONFIG !== 'undefined' && DEFAULT_CONFIG && DEFAULT_CONFIG.apiKeys) ? DEFAULT_CONFIG.apiKeys : {}),
          ...(payload.apiKeys || {})
        }
      };
    }
    try { if (typeof ensureAllConfiguredViews === 'function') ensureAllConfiguredViews(); } catch (_) {}

    return { ok: true, filePath: openRes.filePaths[0], config };
  } catch (err) {
    return { ok: false, error: (err && err.message) || String(err) };
  }
});
// === v1133-config-export-end ===

// === v1133-clear-ring-token-start ===
ipcMain.handle('clear-ring-token', async () => {
  try {
    // Disconnect active Ring client/push listener in memory if present
    try {
      if (typeof ringApiInstance !== 'undefined' && ringApiInstance) {
        if (typeof ringApiInstance.disconnect === 'function') ringApiInstance.disconnect();
        ringApiInstance = null;
      }
    } catch (_) {}

    // Clear in-memory config
    if (typeof config !== 'undefined' && config && typeof config === 'object') {
      if (config.ringConfig && typeof config.ringConfig === 'object') {
        config.ringConfig.refreshToken = '';
        config.ringConfig.enabled = false;
      }
      if ('ringRefreshToken' in config) config.ringRefreshToken = '';
    }

    // Persist cleared state directly to unifi-config.json
    const cfgPath = path.join(app.getPath('userData'), 'unifi-config.json');
    if (fs.existsSync(cfgPath)) {
      const diskCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (diskCfg.ringConfig && typeof diskCfg.ringConfig === 'object') {
        diskCfg.ringConfig.refreshToken = '';
        diskCfg.ringConfig.enabled = false;
      }
      if ('ringRefreshToken' in diskCfg) diskCfg.ringRefreshToken = '';
      fs.writeFileSync(cfgPath, JSON.stringify(diskCfg, null, 2), 'utf8');
    }

    if (typeof lastCamerasState !== 'undefined' && lastCamerasState && Array.isArray(lastCamerasState.ring)) {
      lastCamerasState.ring = [];
    }

    return { ok: true };
  } catch (err) {
    return { ok: false, error: (err && err.message) || String(err) };
  }
});
// === v1133-clear-ring-token-end ===

// === v1140-diagnostics-log-start ===
(() => {
  const MAX_LOG_BYTES = 512 * 1024;
  const origLog = console.log.bind(console);
  const origErr = console.error.bind(console);

  function getDiagLogPath() {
    return path.join(app.getPath('userData'), 'mace-command.log');
  }

  function appendDiagLine(level, args) {
    try {
      const logPath = getDiagLogPath();
      const msg = args.map((a) => {
        if (a instanceof Error) return a.stack || a.message;
        if (typeof a === 'object' && a !== null) {
          try { return JSON.stringify(a); } catch (_) { return String(a); }
        }
        return String(a);
      }).join(' ');
      const line = `[${new Date().toISOString()}] [${level}] ${msg}\n`;
      if (fs.existsSync(logPath) && fs.statSync(logPath).size > MAX_LOG_BYTES) {
        const tail = fs.readFileSync(logPath, 'utf8').slice(-Math.floor(MAX_LOG_BYTES / 2));
        fs.writeFileSync(logPath, tail + line, 'utf8');
      } else {
        fs.appendFileSync(logPath, line, 'utf8');
      }
    } catch (_) {}
  }

  console.log = (...args) => { origLog(...args); appendDiagLine('INFO', args); };
  console.error = (...args) => { origErr(...args); appendDiagLine('ERROR', args); };
  process.on('uncaughtException', (err) => appendDiagLine('UNCAUGHT', [err]));
  process.on('unhandledRejection', (reason) => appendDiagLine('REJECTION', [reason]));

  ipcMain.handle('export-diagnostics-log', async () => {
    try {
      const logPath = getDiagLogPath();
      const header = `Mace Command Diagnostics\nVersion: v${app.getVersion()}\nPlatform: ${process.platform} (${process.arch})\nElectron: ${process.versions.electron}\nExported: ${new Date().toISOString()}\n${'='.repeat(60)}\n`;
      const body = fs.existsSync(logPath) ? fs.readFileSync(logPath, 'utf8') : '(No log entries yet)\n';
      const saveRes = await dialog.showSaveDialog(mainWindow || undefined, {
        title: 'Export Mace Command Diagnostics Log',
        defaultPath: path.join(app.getPath('desktop'), `mace-command-diagnostics-v${app.getVersion()}.log`),
        filters: [{ name: 'Log Files', extensions: ['log', 'txt'] }]
      });
      if (saveRes.canceled || !saveRes.filePath) return { ok: false, canceled: true };
      fs.writeFileSync(saveRes.filePath, header + body, 'utf8');
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('toast', 'Diagnostics log exported');
      }
      return { ok: true, filePath: saveRes.filePath };
    } catch (err) {
      return { ok: false, error: (err && err.message) || String(err) };
    }
  });
})();
// === v1140-diagnostics-log-end ===

// === v1140-major-upgrades-start ===
(() => {
  // 1. Unified Notification & Event Timeline
  const eventHistory = [];
  const MAX_EVENTS = 150;

  function recordTimelineEvent(title, body, tabId, category = 'system', iconPath = '') {
    let iconDataUrl = '';
    if (iconPath && typeof iconPath === 'string') {
      if (iconPath.startsWith('data:image/')) {
        iconDataUrl = iconPath;
      } else if (fs.existsSync(iconPath)) {
        try {
          iconDataUrl = 'data:image/jpeg;base64,' + fs.readFileSync(iconPath).toString('base64');
        } catch (_) {}
      }
    }
    const entry = {
      id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      ts: Date.now(),
      title: String(title || 'Mace Command'),
      body: String(body || ''),
      tabId: tabId || '',
      category,
      iconDataUrl
    };
    eventHistory.unshift(entry);
    if (eventHistory.length > MAX_EVENTS) eventHistory.length = MAX_EVENTS;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('timeline-updated', eventHistory.slice(0, 100));
    }
    evaluateIftttRulesFromEvent(entry);
  }

  // Wrap sendDesktopNotification so every alert is logged & triggers IFTTT rules
  if (typeof sendDesktopNotification === 'function') {
    const _origNotify = sendDesktopNotification;
    sendDesktopNotification = function(title, body, tabId, iconPath) {
      const tLow = String(title || '').toLowerCase();
      let cat = 'system';
      if (tLow.includes('ring')) cat = 'ring';
      else if (tLow.includes('protect')) cat = 'protect';
      else if (tLow.includes('nightscout')) cat = 'nightscout';
      else if (tLow.includes('bambu') || tLow.includes('print')) cat = 'bambu';
      else if (tLow.includes('bosch') || tLow.includes('dishwasher')) cat = 'bosch';
      else if (tLow.includes('sabnzbd') || tLow.includes('downloaded')) cat = 'sabnzbd';
      else if (tLow.includes('offline') || tLow.includes('recovered')) cat = 'health';
      recordTimelineEvent(title, body, tabId, cat, iconPath);
      return _origNotify(title, body, tabId, (iconPath && String(iconPath).startsWith('data:')) ? null : iconPath);
    };
  }

  ipcMain.handle('get-event-timeline', () => eventHistory.slice(0, 100));
  global.__maceRecordEvent = recordTimelineEvent;
  ipcMain.handle('test-timeline-event', () => {
    recordTimelineEvent('Test Event', 'Notification timeline & Mission Control Recent Events are working.', '', 'system');
    return { ok: true };
  });
  setTimeout(() => {
    recordTimelineEvent(`Mace Command v${app.getVersion()} Ready`, 'Mission Control & background telemetry active.', '', 'system');
  }, 4000);
  ipcMain.handle('clear-event-timeline', () => {
    eventHistory.length = 0;
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('timeline-updated', []);
    return { ok: true };
  });
  ipcMain.handle('delete-event-timeline-item', (_, id) => {
    const target = String(id || '');
    const idx = eventHistory.findIndex((e) => e && String(e.id) === target);
    if (idx !== -1) eventHistory.splice(idx, 1);
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('timeline-updated', eventHistory.slice(0, 100));
    return { ok: true };
  });

  // 2. Visual IFTTT Automation Rule Engine
  function getIftttRules() {
    return Array.isArray(config && config.iftttRules) ? config.iftttRules : [];
  }

  async function executeIftttAction(rule, ev) {
    try {
      const act = String(rule.action || '');
      if (act === 'govee-flash' && typeof flashGoveeDevices === 'function') {
        const ids = (Array.isArray(rule.deviceIds) && rule.deviceIds.length) ? rule.deviceIds : (rule.targetId ? [rule.targetId] : (lastGoveeState.devices || []).filter((d) => !rule.room || d.room === rule.room).map((d) => d.id));
        await flashGoveeDevices(ids, rule.color || '#ef4444', 3);
      } else if (act === 'govee-room-off' || act === 'govee-room-on') {
        const apiKey = typeof getDecryptedGoveeKey === 'function' ? getDecryptedGoveeKey() : '';
        if (apiKey) {
          const headers = { 'Govee-API-Key': apiKey, Accept: 'application/json' };
          const onVal = act === 'govee-room-on' ? 1 : 0;
          const devs = (lastGoveeState.devices || []).filter((d) => d && (!rule.room || d.room === rule.room));
          for (const d of devs) {
            await sendGoveeCapability(headers, d.sku, d.id, {
              type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: onVal
            }).catch(() => {});
            d.on = Boolean(onVal);
          }
          if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('govee-updated', { ...lastGoveeState });
        }
      } else if (act === 'nest-eco' && lastNestState && lastNestState.deviceName) {
        const nc = getDecryptedNestConfig();
        const token = await ensureNestToken(nc);
        await httpPostJson(`https://smartdevicemanagement.googleapis.com/v1/${lastNestState.deviceName}:executeCommand`, {
          command: 'sdm.devices.commands.ThermostatEco.SetMode',
          params: { mode: 'MANUAL_ECO' }
        }, 5000, { Authorization: `Bearer ${token}` }).catch(() => {});
      } else if (act === 'sab-throttle') {
        const sabTab = (config.tabs || []).find((t) => t.id === 'sabnzbd');
        const rawKey = (config.apiKeys && config.apiKeys.sabnzbd) || '';
        const sabKey = typeof decryptSecret === 'function' ? (decryptSecret(rawKey) || rawKey) : rawKey;
        if (sabTab && sabKey) {
          const base = String(sabTab.url || '').replace(/\/+$/, '');
          await httpGetJson(`${base}/api?mode=config&name=speedlimit&value=25&output=json&apikey=${encodeURIComponent(sabKey)}`, 3500).catch(() => {});
        }
      } else if (act === 'pop-protect' && typeof openProtectPip === 'function') {
        openProtectPip();
      } else if (act === 'webhook' && rule.webhookUrl) {
        await httpPostJson(rule.webhookUrl, { rule: rule.name, event: ev }, 4000).catch(() => {});
      }
    } catch (_) {}
  }

  function isWithinIftttTimeWindow(rule) {
    const startStr = String((rule && rule.startTime) || '').trim();
    const endStr = String((rule && rule.endTime) || '').trim();
    if (!startStr || !endStr) return true;
    const toMins = (s) => {
      const m = s.match(/^(\d{1,2}):(\d{2})$/);
      return m ? (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) : null;
    };
    const sMin = toMins(startStr);
    const eMin = toMins(endStr);
    if (sMin === null || eMin === null || sMin === eMin) return true;
    const now = new Date();
    const cur = now.getHours() * 60 + now.getMinutes();
    return sMin < eMin ? (cur >= sMin && cur <= eMin) : (cur >= sMin || cur <= eMin);
  }

  function evaluateIftttRulesFromEvent(ev) {
    const t = (ev.title + ' ' + ev.body).toLowerCase();
    for (const rule of getIftttRules()) {
      if (!rule || !rule.enabled || !isWithinIftttTimeWindow(rule)) continue;
      let matched = false;
      if (rule.trigger === 'ring-doorbell' && t.includes('ring doorbell')) matched = true;
      else if (rule.trigger === 'ring-motion' && t.includes('ring motion')) matched = true;
      else if (rule.trigger === 'ns-low' && t.includes('nightscout low')) matched = true;
      else if (rule.trigger === 'ns-high' && t.includes('nightscout high')) matched = true;
      else if (rule.trigger === 'bambu-finish' && t.includes('print finished')) matched = true;
      else if (rule.trigger === 'bambu-fail' && t.includes('print failed')) matched = true;
      else if (rule.trigger === 'bosch-done' && t.includes('dishwasher finished')) matched = true;
      else if (rule.trigger === 'protect-motion' && t.includes('protect motion')) matched = true;
      else if (rule.trigger === 'protect-doorbell' && t.includes('protect doorbell')) matched = true;
      else if (rule.trigger === 'service-offline' && t.includes('offline')) matched = true;
      if (matched) executeIftttAction(rule, ev);
    }
  }

  ipcMain.handle('get-ifttt-rules', () => getIftttRules());
  ipcMain.handle('save-ifttt-rules', (_, rules) => {
    config.iftttRules = Array.isArray(rules) ? rules : [];
    saveConfig();
    return { ok: true, rules: config.iftttRules };
  });
  ipcMain.handle('test-ifttt-rule', async (_, rule) => {
    await executeIftttAction(rule || {}, { title: 'Test Trigger', body: 'Manual test', ts: Date.now() });
    return { ok: true };
  });

  // 3. Local LAN Telemetry & Control API Server (Port 3742)
  let lanApiServer = null;
  let lanApiPort = 3742;

  function buildUnifiedLanState() {
    return {
      version: app.getVersion(),
      ts: Date.now(),
      telemetry: (typeof lastTelemetry === 'object' && lastTelemetry) ? lastTelemetry : {},
      bambu: (typeof bambuStates === 'object' && bambuStates) ? bambuStates : {},
      nest: (typeof lastNestState === 'object' && lastNestState) ? lastNestState : null,
      bosch: (typeof lastBoschState === 'object' && lastBoschState) ? lastBoschState : null,
      govee: (typeof lastGoveeState === 'object' && lastGoveeState) ? {
        ok: lastGoveeState.ok,
        onCount: (lastGoveeState.devices || []).filter((d) => d && d.on).length,
        total: (lastGoveeState.devices || []).length,
        devices: (lastGoveeState.devices || []).map((d) => ({ id: d.id, name: d.name, room: d.room, on: d.on, brightness: d.brightness }))
      } : null,
      cameras: (typeof lastCamerasState === 'object' && lastCamerasState) ? {
        nestCount: (lastCamerasState.nest || []).length,
        ringCount: (lastCamerasState.ring || []).length
      } : null,
      recentEvents: eventHistory.slice(0, 15)
    };
  }

  function startOrStopLanApi() {
    const enabled = Boolean(config && config.lanApiEnabled);
    lanApiPort = Math.max(1024, Math.min(65535, Number(config && config.lanApiPort) || 3742));
    if (lanApiServer) {
      try { lanApiServer.close(); } catch (_) {}
      lanApiServer = null;
    }
    if (!enabled) return;

    lanApiServer = http.createServer((req, res) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Api-Key');
      if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

      const reqToken = String((config && config.lanApiToken) || '').trim();
      if (reqToken) {
        const provided = String(req.headers['x-api-key'] || '').trim();
        if (provided !== reqToken) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
        }
      }

      if (req.method === 'GET' && req.url === '/api/state') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(buildUnifiedLanState()));
      }
      if (req.method === 'GET' && req.url === '/api/events') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ ok: true, events: eventHistory.slice(0, 50) }));
      }
      if (req.method === 'POST' && req.url === '/api/action') {
        let body = '';
        req.on('data', (c) => { body += c.toString('utf8'); if (body.length > 32768) req.destroy(); });
        req.on('end', async () => {
          try {
            const p = JSON.parse(body || '{}');
            if (p.action === 'switch-tab' && p.tabId) switchToTab(p.tabId);
            else if (p.action === 'sab-toggle') ipcMain.emit('sab-toggle-pause');
            else if (p.action === 'pihole-pause') togglePiholeBlocking(Number(p.seconds) || 300);
            else if (p.action === 'govee-room' && p.room) {
              await executeIftttAction({ action: p.on ? 'govee-room-on' : 'govee-room-off', room: p.room }, {});
            } else if (p.action === 'refresh') {
              pollStatusesAndTelemetry();
            }
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
          } catch (e) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: e.message }));
          }
        });
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'Not found. Use GET /api/state, GET /api/events, or POST /api/action' }));
    });
    lanApiServer.on('error', (err) => console.error('[LAN API] Error:', err.message));
    lanApiServer.listen(lanApiPort, '0.0.0.0', () => {
      console.log(`[LAN API] Listening on http://0.0.0.0:${lanApiPort}/api/state`);
    });
  }

  ipcMain.handle('get-lan-api-config', () => {
    const os = require('os');
    const nets = os.networkInterfaces();
    let lanIp = '127.0.0.1';
    for (const list of Object.values(nets)) {
      for (const iface of (list || [])) {
        if (iface.family === 'IPv4' && !iface.internal) { lanIp = iface.address; break; }
      }
    }
    return {
      enabled: Boolean(config && config.lanApiEnabled),
      port: Number(config && config.lanApiPort) || 3742,
      token: String((config && config.lanApiToken) || ''),
      url: `http://${lanIp}:${Number(config && config.lanApiPort) || 3742}/api/state`
    };
  });

  ipcMain.handle('save-lan-api-config', (_, payload) => {
    config.lanApiEnabled = Boolean(payload && payload.enabled);
    config.lanApiPort = Math.max(1024, Math.min(65535, Number(payload && payload.port) || 3742));
    config.lanApiToken = String((payload && payload.token) || '').trim();
    saveConfig();
    startOrStopLanApi();
    return { ok: true };
  });

  app.whenReady().then(() => setTimeout(startOrStopLanApi, 3000));
  app.on('before-quit', () => { if (lanApiServer) try { lanApiServer.close(); } catch (_) {} });
})();
// === v1140-major-upgrades-end ===

// === v1141-event-and-protect-enhancements-start ===
(() => {
  // Reliable SABnzbd completed-download detector (catches fast fiber downloads)
  const seenCompletedNzoIds = new Set();
  let sabHistInit = false;

  async function checkSabHistoryForEvents() {
    try {
      const sabTab = (config.tabs || []).find((t) => t && t.id === 'sabnzbd' && t.enabled);
      const rawKey = (config.apiKeys && config.apiKeys.sabnzbd) || '';
      const sabKey = rawKey && typeof decryptSecret === 'function' ? (decryptSecret(rawKey) || rawKey) : rawKey;
      if (!sabTab || !sabKey) return;
      const base = String(sabTab.url || '').replace(/\/+$/, '');
      const hist = await httpGetJson(`${base}/api?mode=history&limit=10&output=json&apikey=${encodeURIComponent(sabKey)}`, 3500);
      const slots = (hist && hist.history && Array.isArray(hist.history.slots)) ? hist.history.slots : [];
      if (!slots.length) return;
      if (!sabHistInit) {
        sabHistInit = true;
        for (const s of slots) {
          if (String(s.status || '').toLowerCase() === 'completed' && s.nzo_id) {
            seenCompletedNzoIds.add(String(s.nzo_id));
          }
        }
        return;
      }
      const newSlots = [];
      for (const s of slots) {
        const id = String(s.nzo_id || '');
        if (!id) continue;
        if (String(s.status || '').toLowerCase() === 'completed' && !seenCompletedNzoIds.has(id)) {
          seenCompletedNzoIds.add(id);
          newSlots.push(s);
        }
      }
      if (seenCompletedNzoIds.size > 200) {
        const keep = Array.from(seenCompletedNzoIds).slice(-100);
        seenCompletedNzoIds.clear();
        keep.forEach((k) => seenCompletedNzoIds.add(k));
      }
      const seerrTabRef = (config.tabs || []).find((t) => t && t.id === 'seerr');
      const rawSeerrKey = (config.apiKeys && config.apiKeys.seerr) || '';
      const seerrKey = rawSeerrKey && typeof decryptSecret === 'function' ? (decryptSecret(rawSeerrKey) || rawSeerrKey) : rawSeerrKey;

      for (const s of newSlots.reverse()) {
        const clean = typeof cleanMediaTitle === 'function' ? (cleanMediaTitle(s.name) || s.name) : s.name;
        const catStr = (s.category && s.category !== '*') ? String(s.category) : '';
        const sizeStr = s.size ? String(s.size) : '';
        let speedStr = '';
        const bytes = Number(s.bytes) || 0;
        const dlSec = Number(s.download_time) || 0;
        if (bytes > 0 && dlSec > 0) {
          const bps = bytes / dlSec;
          if (bps >= 1024 * 1024 * 1024) speedStr = `${(bps / (1024 * 1024 * 1024)).toFixed(2)} GB/s`;
          else if (bps >= 1024 * 1024) speedStr = `${(bps / (1024 * 1024)).toFixed(1)} MB/s`;
          else if (bps >= 1024) speedStr = `${Math.round(bps / 1024)} KB/s`;
        }
        const metaParts = [catStr, sizeStr, speedStr].filter(Boolean).join(' • ');
        const bodyText = metaParts ? `${metaParts} — ${s.name}` : String(s.name || '');

        let iconPath = null;
        if (seerrTabRef && seerrTabRef.url && seerrKey && clean && typeof downloadArtworkTemp === 'function') {
          try {
            const seerrBase = String(seerrTabRef.url).replace(/\/+$/, '');
            const searchRes = await httpGetJson(
              `${seerrBase}/api/v1/search?query=${encodeURIComponent(clean)}&page=1`,
              3500,
              { 'X-Api-Key': seerrKey }
            );
            const first = searchRes && Array.isArray(searchRes.results)
              ? searchRes.results.find((r) => r && r.posterPath)
              : null;
            if (first && first.posterPath) {
              iconPath = await downloadArtworkTemp(`https://image.tmdb.org/t/p/w185${first.posterPath}`, first.id || clean);
            }
          } catch (_) {}
        }
        sendDesktopNotification(`Downloaded: ${clean}`, bodyText, 'sabnzbd', iconPath);
      }
    } catch (_) {}
  }

  // UniFi Protect Motion & Doorbell Ring detector for Timeline + IFTTT + Mission Control
  const lastProtectMotion = new Map();
  const lastProtectRing = new Map();

  async function checkProtectEvents() {
    try {
      const protectTab = (config.tabs || []).find((t) => t && t.id === 'protect' && t.enabled);
      const rawKey = (config.apiKeys && config.apiKeys.protect) || '';
      const apiKey = rawKey && typeof decryptSecret === 'function' ? (decryptSecret(rawKey) || rawKey) : rawKey;
      if (!protectTab || !apiKey) return;
      const origin = new URL(protectTab.url).origin;
      const cams = await httpGetJson(`${origin}/proxy/protect/integration/v1/cameras`, 3500, { 'X-API-Key': apiKey, Accept: 'application/json' });
      const list = Array.isArray(cams) ? cams : (Array.isArray(cams && cams.data) ? cams.data : []);
      const now = Date.now();
      for (const c of list) {
        if (!c) continue;
        const cid = String(c.id || c.name || '');
        const cname = String(c.name || 'Protect Camera');
        if (c.isMotionDetected || c.isMotionCurrentlyDetected) {
          if (now - (lastProtectMotion.get(cid) || 0) > 45000) {
            lastProtectMotion.set(cid, now);
            sendDesktopNotification(`Protect Motion: ${cname}`, `Motion detected on ${cname}.`, 'protect');
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('camera-alert', { source: 'protect', kind: 'motion', cameraId: cid, name: cname, ts: now });
            }
          }
        }
        const ringTs = Number(c.lastRing || 0);
        if (ringTs > 0 && (now - ringTs) < 25000 && ringTs !== lastProtectRing.get(cid)) {
          lastProtectRing.set(cid, ringTs);
          sendDesktopNotification(`Protect Doorbell: ${cname}`, `Someone rang ${cname}!`, 'protect');
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('camera-alert', { source: 'protect', kind: 'doorbell', cameraId: cid, name: cname, ts: now });
          }
        }
      }
    } catch (_) {}
  }

  setInterval(() => { checkSabHistoryForEvents(); checkProtectEvents(); }, 15000);
  setTimeout(() => { checkSabHistoryForEvents(); checkProtectEvents(); }, 8000);
})();
// === v1141-event-and-protect-enhancements-end ===

// === v1142-tautulli-activity-start ===
function httpGetBuffer(rawUrl, timeoutMs = 4500, extraHeaders = {}) {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(rawUrl);
      const client = parsed.protocol === 'https:' ? https : http;
      const req = client.get({
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        headers: { 'User-Agent': 'Mace-Command', ...extraHeaders },
        family: 4,
        rejectUnauthorized: false,
        timeout: timeoutMs
      }, (res) => {
        if (res.statusCode !== 200) { res.resume(); return resolve(null); }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks)));
      });
      req.on('timeout', () => { req.destroy(); resolve(null); });
      req.on('error', () => resolve(null));
    } catch (_) { resolve(null); }
  });
}

ipcMain.handle('get-tautulli-activity', async () => {
  try {
    const tautTab = (config.tabs || []).find((t) => t && t.id === 'tautulli');
    const rawKey = (config.apiKeys && config.apiKeys.tautulli) || '';
    const apiKey = rawKey && typeof decryptSecret === 'function' ? (decryptSecret(rawKey) || rawKey) : rawKey;
    if (!tautTab || !tautTab.url || !apiKey) return { ok: false, configured: false, sessions: [] };
    const base = String(tautTab.url).replace(/\/+$/, '');
    const res = await httpGetJson(`${base}/api/v2?apikey=${encodeURIComponent(apiKey)}&cmd=get_activity`, 4500);
    const data = res && res.response && res.response.data;
    const rawSessions = Array.isArray(data && data.sessions) ? data.sessions : [];

    const sessions = await Promise.all(rawSessions.map(async (s) => {
      const thumbPath = s.grandparent_thumb || s.parent_thumb || s.thumb || '';
      let posterDataUrl = '';
      if (thumbPath) {
        const imgUrl = `${base}/api/v2?apikey=${encodeURIComponent(apiKey)}&cmd=pms_image_proxy&img=${encodeURIComponent(thumbPath)}&width=240&height=360&fallback=poster`;
        if (global.__tautPosterCache && global.__tautPosterCache.has(thumbPath)) {
          posterDataUrl = global.__tautPosterCache.get(thumbPath);
        } else {
          const buf = await httpGetBuffer(imgUrl, 3500);
          if (buf && buf.length > 100) {
            posterDataUrl = 'data:image/jpeg;base64,' + buf.toString('base64');
            if (global.__tautPosterCache) global.__tautPosterCache.set(thumbPath, posterDataUrl);
          }
        }
      }
      const cap = (v) => v ? String(v).replace(/\b\w/g, (c) => c.toUpperCase()) : '';
      const vDec = cap(s.stream_video_decision || s.video_decision || 'direct play');
      const aDec = cap(s.stream_audio_decision || s.audio_decision || 'direct play');
      const cDec = cap(s.stream_container_decision || s.container_decision || 'direct play');
      const tDec = cap(s.transcode_decision || 'direct play');

      const srcCont = String(s.container || '').toUpperCase();
      const dstCont = String(s.stream_container || srcCont).toUpperCase();
      const containerText = cDec.toLowerCase().includes('transcode') || cDec.toLowerCase().includes('copy')
        ? `Converting (${srcCont} → ${dstCont})`
        : `${cDec} (${srcCont || 'MP4'})`;

      const vCodec = String(s.stream_video_codec || s.video_codec || '').toUpperCase();
      const vRes = String(s.stream_video_full_resolution || s.video_full_resolution || '');
      const videoText = `${vDec} (${[vCodec, vRes].filter(Boolean).join(' ')})`;

      const aLang = s.audio_language ? `${s.audio_language} - ` : '';
      const aSrc = `${String(s.audio_codec || '').toUpperCase()} ${s.audio_channel_layout || s.audio_channels || ''}`.trim();
      const aDst = `${String(s.stream_audio_codec || '').toUpperCase()} ${s.stream_audio_channel_layout || s.stream_audio_channels || ''}`.trim();
      const audioText = aDec.toLowerCase().includes('transcode') && aSrc && aDst
        ? `${aDec} (${aLang}${aSrc} → ${aDst})`
        : `${aDec} (${aLang}${aDst || aSrc})`;

      const subText = (s.subtitles === 1 || s.subtitles === '1' || s.stream_subtitle_decision)
        ? `${cap(s.stream_subtitle_decision || 'On')} (${String(s.stream_subtitle_codec || s.subtitle_codec || '').toUpperCase()})`
        : 'None';

      return {
        user: String(s.friendly_name || s.user || 'Unknown'),
        product: String(s.product || 'Plex'),
        player: String(s.player || ''),
        quality: `${s.quality_profile || 'Original'}${s.stream_bitrate ? ' (' + (Number(s.stream_bitrate) / 1000).toFixed(1) + ' Mbps)' : ''}`,
        stream: `${tDec}${s.transcode_throttled ? ' (Throttled)' : ''}`,
        container: containerText,
        video: videoText,
        audio: audioText,
        subtitle: subText,
        location: String(s.location || 'wan').toUpperCase(),
        ip: String(s.ip_address_public || s.ip_address || 'Local'),
        bandwidthMbps: s.bandwidth ? (Number(s.bandwidth) / 1000).toFixed(1) : '0.0',
        progressPercent: Math.max(0, Math.min(100, Number(s.progress_percent) || 0)),
        viewOffset: Number(s.view_offset) || 0,
        duration: Number(s.duration) || 0,
        state: String(s.state || 'playing').toLowerCase(),
        mediaType: String(s.media_type || ''),
        title: String(s.full_title || s.title || 'Unknown Title'),
        seasonEp: (s.parent_media_index && s.media_index) ? `S${s.parent_media_index} • E${s.media_index}` : (s.year ? String(s.year) : ''),
        posterDataUrl
      };
    }));

    return {
      ok: true,
      configured: true,
      streamCount: Number(data && data.stream_count) || sessions.length,
      transcodeCount: Number(data && data.stream_count_transcode) || 0,
      totalMbps: data && data.total_bandwidth ? (Number(data.total_bandwidth) / 1000).toFixed(1) : '0.0',
      wanMbps: data && data.wan_bandwidth ? (Number(data.wan_bandwidth) / 1000).toFixed(1) : '0.0',
      sessions
    };
  } catch (err) {
    return { ok: false, configured: true, sessions: [], error: (err && err.message) || 'Tautulli error' };
  }
});
// === v1142-tautulli-activity-end ===
// === v1143-protect-events-start ===
(() => {
  const seenProtectEventIds = new Set();
  let protectEventsBootstrapped = false;
  const lastCamMotionTs = new Map();
  const lastCamRingTs = new Map();
  const lastCamMotionFlag = new Map();
  let latestProtectMotion = { name: '', ts: 0, cameraId: '' };

  function getProtectCtx() {
    const protectTab = (config.tabs || []).find((t) => t && t.id === 'protect' && t.enabled);
    if (!protectTab || !protectTab.url) return null;
    const origin = new URL(protectTab.url).origin;
    const rawKey = (config.apiKeys && config.apiKeys.protect) || '';
    const apiKey = rawKey && typeof decryptSecret === 'function' ? (decryptSecret(rawKey) || rawKey) : rawKey;
    return { origin, apiKey };
  }

  async function fetchProtectSnapshotDataUrl(origin, camId, apiKey) {
    if (!origin || !camId) return '';
    try {
      const protectSes = session.fromPartition('persist:protect');
      const r = await protectSes.fetch(`${origin}/proxy/protect/api/cameras/${encodeURIComponent(camId)}/snapshot?w=640&h=360&ts=${Date.now()}`);
      if (r && r.ok) {
        const ab = await r.arrayBuffer();
        if (ab && ab.byteLength > 200) return 'data:image/jpeg;base64,' + Buffer.from(ab).toString('base64');
      }
    } catch (_) {}
    if (apiKey) {
      const buf = await httpGetBuffer(`${origin}/proxy/protect/integration/v1/cameras/${encodeURIComponent(camId)}/snapshot`, 3500, { 'X-API-Key': apiKey });
      if (buf && buf.length > 200) return 'data:image/jpeg;base64,' + buf.toString('base64');
    }
    return '';
  }

  ipcMain.handle('get-protect-snapshot', async (_, cameraId) => {
    try {
      const ctx = getProtectCtx();
      if (!ctx || !cameraId) return { ok: false };
      const dataUrl = await fetchProtectSnapshotDataUrl(ctx.origin, String(cameraId), ctx.apiKey);
      return dataUrl ? { ok: true, dataUrl } : { ok: false };
    } catch (_) {
      return { ok: false };
    }
  });

  ipcMain.handle('get-protect-summary', async () => {
    try {
      const ctx = getProtectCtx();
      if (!ctx) return { ok: false, version: '', protectUpdate: false, networkUpdate: false, lastMotion: latestProtectMotion };
      let version = '';
      let protectUpdate = false;
      let networkUpdate = false;

      // 1. Protect version via Integration API /meta/info
      if (ctx.apiKey) {
        try {
          const info = await httpGetJson(`${ctx.origin}/proxy/protect/integration/v1/meta/info`, 3000, { 'X-API-Key': ctx.apiKey, Accept: 'application/json' });
          if (info && info.applicationVersion) version = String(info.applicationVersion);
        } catch (_) {}
      }

      // 2. Check UniFi OS /api/system for Protect & Network update availability (plus version fallback)
      for (const part of ['persist:protect', 'persist:network']) {
        try {
          const ses = session.fromPartition(part);
          const r = await ses.fetch(`${ctx.origin}/api/system`, { headers: { Accept: 'application/json' } });
          if (r && r.ok) {
            const sys = await r.json();
            const apps = Array.isArray(sys && sys.apps) ? sys.apps : (Array.isArray(sys && sys.applications) ? sys.applications : []);
            for (const a of apps) {
              const nm = String((a && (a.name || a.id)) || '').toLowerCase();
              const hasUpd = Boolean(a && (a.updateAvailable || a.isUpdateAvailable || (a.availableVersion && a.version && a.availableVersion !== a.version)));
              if (nm === 'protect') {
                if (!version && a.version) version = String(a.version);
                if (hasUpd) protectUpdate = true;
              } else if (nm === 'network') {
                if (hasUpd) networkUpdate = true;
              }
            }
            if (version || protectUpdate || networkUpdate) break;
          }
        } catch (_) {}
      }

      // 2b. Check Protect /api/bootstrap for UNVR update status
      if (!protectUpdate) {
        try {
          const ses = session.fromPartition('persist:protect');
          const r = await ses.fetch(`${ctx.origin}/proxy/protect/api/bootstrap`, { headers: { Accept: 'application/json' } });
          if (r && r.ok) {
            const b = await r.json();
            const nvr = b && b.nvr;
            if (nvr) {
              if (!version && nvr.version) version = String(nvr.version);
              if (nvr.availableUpdate || nvr.isUpdating || (nvr.firmwareVersion && nvr.availableFirmwareVersion && nvr.firmwareVersion !== nvr.availableFirmwareVersion)) {
                protectUpdate = true;
              }
            }
          }
        } catch (_) {}
      }

      // 3. Fallback Network update check via stat/sysinfo
      if (!networkUpdate) {
        try {
          const netSes = session.fromPartition('persist:network');
          const r = await netSes.fetch(`${ctx.origin}/proxy/network/api/s/default/stat/sysinfo`, { headers: { Accept: 'application/json' } });
          if (r && r.ok) {
            const j = await r.json();
            const d0 = Array.isArray(j && j.data) && j.data[0];
            if (d0 && d0.update_available) networkUpdate = true;
          }
        } catch (_) {}
      }

      return { ok: true, version, protectUpdate, networkUpdate, lastMotion: latestProtectMotion };
    } catch (_) {
      return { ok: false, version: '', protectUpdate: false, networkUpdate: false, lastMotion: latestProtectMotion };
    }
  });

  async function emitProtectAlert(ctx, { kind, cameraId, name, ts }) {
    latestProtectMotion = { name, ts: ts || Date.now(), cameraId };
    const mutedList = Array.isArray(config && config.mutedProtectCameras) ? config.mutedProtectCameras : [];
    if (kind !== 'doorbell' && (mutedList.includes(String(cameraId)) || mutedList.includes(String(name)))) {
      return;
    }
    const isRing = kind === 'doorbell';
    const title = isRing ? `Protect Doorbell: ${name}` : `Protect Motion: ${name}`;
    const body = isRing ? `Someone rang ${name}!` : `Motion detected on ${name}.`;
    const snapshotUrl = cameraId ? await fetchProtectSnapshotDataUrl(ctx.origin, cameraId, ctx.apiKey) : '';

    sendDesktopNotification(title, body, 'protect', snapshotUrl);
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('camera-alert', {
        source: 'protect',
        kind,
        cameraId,
        name,
        snapshotUrl,
        ts: ts || Date.now(),
        livePopup: true
      });
    }
  }

  async function pollProtectDoorbellAndMotion() {
    try {
      const ctx = getProtectCtx();
      if (!ctx) return;

      // Method A: Logged-in Protect session /api/events
      let usedSessionEvents = false;
      try {
        const protectSes = session.fromPartition('persist:protect');
        const resp = await protectSes.fetch(`${ctx.origin}/proxy/protect/api/events?limit=8&orderDirection=DESC`, { headers: { Accept: 'application/json' } });
        if (resp && resp.ok) {
          const evs = await resp.json();
          if (Array.isArray(evs)) {
            usedSessionEvents = true;
            if (!protectEventsBootstrapped) {
              evs.forEach((e) => { if (e && e.id) seenProtectEventIds.add(String(e.id)); });
              const firstMot = evs.find((e) => e && ['motion', 'ring', 'smartdetectzone', 'smartdetectline'].includes(String(e.type || '').toLowerCase()));
              if (firstMot) {
                latestProtectMotion = {
                  name: String((firstMot.metadata && firstMot.metadata.cameraName) || firstMot.cameraName || 'Protect Camera'),
                  ts: Number(firstMot.start || firstMot.timestamp || Date.now()),
                  cameraId: String(firstMot.camera || '')
                };
              }
              protectEventsBootstrapped = true;
              console.log('[Protect] bootstrap session /api/events count=' + evs.length + ' lastMotion=' + (latestProtectMotion.name || 'none'));
            } else {
              for (const ev of evs.reverse()) {
                if (!ev || !ev.id) continue;
                const eid = String(ev.id);
                if (seenProtectEventIds.has(eid)) continue;
                seenProtectEventIds.add(eid);
                if (seenProtectEventIds.size > 200) seenProtectEventIds.clear();

                const typ = String(ev.type || '').toLowerCase();
                if (!['ring', 'motion', 'smartdetectzone', 'smartdetectline'].includes(typ)) continue;
                const isRing = typ === 'ring';
                const camId = String(ev.camera || '');
                const camName = String((ev.metadata && ev.metadata.cameraName) || ev.cameraName || (isRing ? 'Doorbell' : 'Protect Camera'));
                await emitProtectAlert(ctx, { kind: isRing ? 'doorbell' : 'motion', cameraId: camId, name: camName, ts: Date.now() });
              }
            }
          }
        }
      } catch (_) {}

      // Method B: Integration API (checks isMotionDetected, lastMotion, motionDetectedAt, lastRing)
      if (!usedSessionEvents && ctx.apiKey) {
        const cams = await httpGetJson(`${ctx.origin}/proxy/protect/integration/v1/cameras`, 3500, { 'X-API-Key': ctx.apiKey, Accept: 'application/json' });
        const list = Array.isArray(cams) ? cams : (Array.isArray(cams && cams.data) ? cams.data : []);
        for (const c of list) {
          if (!c) continue;
          const cid = String(c.id || c.name || '');
          const cname = String(c.name || 'Protect Camera');
          const rTs = Number(c.lastRing || 0);
          const mTs = Number(c.lastMotion || c.motionDetectedAt || 0);
          const mNow = Boolean(c.isMotionDetected || c.isMotionCurrentlyDetected);

          if (lastCamRingTs.size === 0) console.log('[Protect] bootstrap integration cams=' + list.length + ' sampleKeys=' + Object.keys(c).join(','));
          if (!lastCamRingTs.has(cid)) {
            lastCamRingTs.set(cid, rTs);
            lastCamMotionTs.set(cid, mTs);
            lastCamMotionFlag.set(cid, mNow);
            if (mTs > (latestProtectMotion.ts || 0)) {
              latestProtectMotion = { name: cname, ts: mTs, cameraId: cid };
            }
            continue;
          }

          const prevFlag = Boolean(lastCamMotionFlag.get(cid));
          lastCamMotionFlag.set(cid, mNow);

          if (rTs > (lastCamRingTs.get(cid) || 0)) {
            lastCamRingTs.set(cid, rTs);
            await emitProtectAlert(ctx, { kind: 'doorbell', cameraId: cid, name: cname, ts: Date.now() });
          } else if (mTs > (lastCamMotionTs.get(cid) || 0) || (mNow && !prevFlag)) {
            if (mTs > 0) lastCamMotionTs.set(cid, mTs);
            await emitProtectAlert(ctx, { kind: 'motion', cameraId: cid, name: cname, ts: Date.now() });
          }
        }
      }
    } catch (_) {}
  }

  // Method C: UniFi Protect Integration API v1 Real-Time Events WebSocket (zero-dependency native HTTPS)
  let protectWs = null;
  let protectWsTimer = null;
  const protectCamNames = new Map();
  const lastWsAlertAt = new Map();

  async function startProtectIntegrationWs() {
    if (protectWs) return;
    const ctx = getProtectCtx();
    if (!ctx || !ctx.apiKey) return;

    try {
      const cams = await httpGetJson(`${ctx.origin}/proxy/protect/integration/v1/cameras`, 3500, { 'X-API-Key': ctx.apiKey, Accept: 'application/json' });
      const list = Array.isArray(cams) ? cams : (Array.isArray(cams && cams.data) ? cams.data : []);
      list.forEach((c) => {
        if (c && c.id) protectCamNames.set(String(c.id), String(c.name || 'Protect Camera'));
      });
    } catch (_) {}

    const scheduleReconnect = (reason) => {
      if (reason) console.log('[Protect] WS disconnected:', reason);
      if (protectWs) {
        try { protectWs.destroy(); } catch (_) {}
        protectWs = null;
      }
      if (!protectWsTimer) {
        protectWsTimer = setTimeout(() => {
          protectWsTimer = null;
          startProtectIntegrationWs();
        }, 15000);
      }
    };

    try {
      const u = new URL(ctx.origin);
      const isHttps = u.protocol === 'https:';
      const client = isHttps ? https : http;
      const wsKey = crypto.randomBytes(16).toString('base64');
      const req = client.request({
        hostname: u.hostname,
        port: u.port || (isHttps ? 443 : 80),
        path: '/proxy/protect/integration/v1/subscribe/events',
        method: 'GET',
        headers: {
          'X-API-Key': ctx.apiKey,
          'Connection': 'Upgrade',
          'Upgrade': 'websocket',
          'Sec-WebSocket-Version': '13',
          'Sec-WebSocket-Key': wsKey
        },
        family: 4,
        rejectUnauthorized: false
      });

      req.on('upgrade', (res, socket, head) => {
        protectWs = socket;
        console.log('[Protect] Integration WebSocket connected (' + protectCamNames.size + ' cams)');
        let buf = head && head.length ? Buffer.from(head) : Buffer.alloc(0);

        const handleJson = async (text) => {
          try {
            const msg = JSON.parse(text);
            const ev = msg && msg.item;
            if (!ev) return;
            const evType = String(ev.type || '').toLowerCase();
            if (!['motion', 'ring', 'smartdetectzone', 'smartdetectline'].includes(evType)) return;

            const camId = String(ev.device || ev.camera || '');
            const camName = protectCamNames.get(camId) || 'Protect Camera';
            const isRing = evType === 'ring';
            const now = Date.now();
            const cooldownKey = `${camId}:${isRing ? 'ring' : 'motion'}`;
            if (!isRing && (now - (lastWsAlertAt.get(cooldownKey) || 0)) < 25000) return;
            lastWsAlertAt.set(cooldownKey, now);

            await emitProtectAlert(ctx, {
              kind: isRing ? 'doorbell' : 'motion',
              cameraId: camId,
              name: camName,
              ts: Number(ev.start) || now
            });
          } catch (_) {}
        };

        socket.on('data', (chunk) => {
          buf = Buffer.concat([buf, chunk]);
          while (buf.length >= 2) {
            const opcode = buf[0] & 0x0f;
            const masked = (buf[1] & 0x80) !== 0;
            let len = buf[1] & 0x7f;
            let offset = 2;
            if (len === 126) {
              if (buf.length < 4) return;
              len = buf.readUInt16BE(2);
              offset = 4;
            } else if (len === 127) {
              if (buf.length < 10) return;
              len = Number(buf.readBigUInt64BE(2));
              offset = 10;
            }
            const maskLen = masked ? 4 : 0;
            if (buf.length < offset + maskLen + len) return;
            let payload = buf.subarray(offset + maskLen, offset + maskLen + len);
            if (masked) {
              const mask = buf.subarray(offset, offset + 4);
              const unmasked = Buffer.alloc(len);
              for (let i = 0; i < len; i++) unmasked[i] = payload[i] ^ mask[i % 4];
              payload = unmasked;
            }
            buf = buf.subarray(offset + maskLen + len);

            if (opcode === 0x1) {
              handleJson(payload.toString('utf8'));
            } else if (opcode === 0x9) {
              // Respond to server Ping with Pong
              const pong = Buffer.alloc(2 + Math.min(payload.length, 125));
              pong[0] = 0x8a;
              pong[1] = Math.min(payload.length, 125);
              payload.copy(pong, 2, 0, Math.min(payload.length, 125));
              try { socket.write(pong); } catch (_) {}
            } else if (opcode === 0x8) {
              scheduleReconnect('server closed');
              return;
            }
          }
        });

        socket.on('close', () => scheduleReconnect('socket closed'));
        socket.on('error', (err) => scheduleReconnect(err && err.message));
      });

      req.on('response', (res) => {
        res.resume();
        scheduleReconnect('HTTP ' + res.statusCode + ' (expected 101 Upgrade)');
      });
      req.on('error', (err) => scheduleReconnect(err && err.message));
      req.end();
    } catch (err) {
      scheduleReconnect(err && err.message);
    }
  }

  setTimeout(startProtectIntegrationWs, 4500);
  setInterval(pollProtectDoorbellAndMotion, 4000);
  setTimeout(pollProtectDoorbellAndMotion, 5000);
})();
// === v1143-protect-events-end ===

// === v1146-unifi-gw-start ===
(() => {
  const tautPosterCache = new Map();
  global.__tautPosterCache = tautPosterCache;

  function fmtUptime(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    return d > 0 ? `${d}d ${h}h ${m}m` : `${h}h ${m}m`;
  }

  ipcMain.handle('get-unifi-gateway-summary', async () => {
    try {
      const netTab = (config.tabs || []).find((t) => t && t.id === 'network');
      if (!netTab || !netTab.url) return { ok: false, configured: false };
      const origin = new URL(netTab.url).origin;
      const rawKey = (config.apiKeys && config.apiKeys.network) || '';
      const apiKey = rawKey && typeof decryptSecret === 'function' ? (decryptSecret(rawKey) || rawKey) : rawKey;

      const fetchUniFi = async (apiPath) => {
        try {
          const ses = session.fromPartition(`persist:${netTab.id}`);
          const r = await ses.fetch(`${origin}${apiPath}`, { headers: { Accept: 'application/json' } });
          if (r && r.ok) return await r.json();
        } catch (_) {}
        if (apiKey) {
          try {
            return await httpGetJson(`${origin}${apiPath}`, 3500, { 'X-API-KEY': apiKey, Accept: 'application/json' });
          } catch (_) {}
        }
        return null;
      };

      const [healthRes, sysRes] = await Promise.all([
        fetchUniFi('/proxy/network/api/s/default/stat/health'),
        fetchUniFi('/proxy/network/api/s/default/stat/sysinfo')
      ]);

      const subs = Array.isArray(healthRes && healthRes.data) ? healthRes.data : [];
      const wan = subs.find((s) => s && s.subsystem === 'wan') || {};
      const www = subs.find((s) => s && s.subsystem === 'www') || {};
      const sys = (Array.isArray(sysRes && sysRes.data) && sysRes.data[0]) || {};

      const rxBps = Number(wan['rx_bytes-r']) || 0;
      const txBps = Number(wan['tx_bytes-r']) || 0;
      const uptimeSec = Number(wan.gw_uptime || sys.uptime || 0);

      return {
        ok: Boolean(subs.length || sys.version),
        configured: true,
        hostname: String(sys.hostname || wan.gw_name || 'UniFi Gateway'),
        gatewayIp: String(wan.gw_ip || new URL(netTab.url).hostname || ''),
        wanIp: String(wan.wan_ip || ''),
        ispName: String(wan.isp_name || ''),
        uptime: uptimeSec > 0 ? fmtUptime(uptimeSec) : '',
        networkVersion: String(sys.version || ''),
        unifiOsVersion: String(sys.ubnt_device_type || sys.unifi_os_version || ''),
        downRate: typeof formatThroughputBps === 'function' ? formatThroughputBps(rxBps) : '',
        upRate: typeof formatThroughputBps === 'function' ? formatThroughputBps(txBps) : '',
        latencyMs: typeof www.latency === 'number' ? Math.round(www.latency) : (typeof wan.latency === 'number' ? Math.round(wan.latency) : null),
        status: String(wan.status || 'ok')
      };
    } catch (err) {
      return { ok: false, configured: true, error: (err && err.message) || 'UniFi query failed' };
    }
  });
})();
// === v1146-unifi-gw-end ===

// === v11413-sab-details-start ===
ipcMain.handle('get-sab-queue-details', async () => {
  try {
    const sabTab = (config.tabs || []).find((t) => t && t.id === 'sabnzbd');
    const rawKey = (config.apiKeys && config.apiKeys.sabnzbd) || '';
    const sabKey = rawKey && typeof decryptSecret === 'function' ? (decryptSecret(rawKey) || rawKey) : rawKey;
    if (!sabTab || !sabTab.url || !sabKey) return { ok: false, items: [] };
    const base = String(sabTab.url).replace(/\/+$/, '');
    const q = await httpGetJson(`${base}/api?mode=queue&output=json&apikey=${encodeURIComponent(sabKey)}`, 3000);
    const qo = (q && q.queue) || q || {};
    const slots = Array.isArray(qo.slots) ? qo.slots : [];
    const items = slots.map((s) => ({
      name: String(s.filename || ''),
      sizeLeft: String(s.sizeleft || ''),
      pct: String(s.percentage || '0')
    })).filter((x) => x.name);
    return {
      ok: true,
      paused: Boolean(qo.paused),
      speed: String(qo.speed || ''),
      sizeLeft: String(qo.sizeleft || ''),
      count: items.length,
      topItem: items[0] ? items[0].name : '',
      items
    };
  } catch (_) {
    return { ok: false, items: [] };
  }
});
// === v11413-sab-details-end ===

// === v11500-seerr-and-mute-start ===
ipcMain.handle('get-protect-cameras-mute', async () => {
  try {
    const protectTab = (config.tabs || []).find((t) => t && t.id === 'protect' && t.enabled);
    const rawKey = (config.apiKeys && config.apiKeys.protect) || '';
    const apiKey = rawKey && typeof decryptSecret === 'function' ? (decryptSecret(rawKey) || rawKey) : rawKey;
    if (!protectTab || !protectTab.url || !apiKey) return { ok: false, cameras: [] };
    const origin = new URL(protectTab.url).origin;
    const cams = await httpGetJson(`${origin}/proxy/protect/integration/v1/cameras`, 3500, { 'X-API-Key': apiKey, Accept: 'application/json' });
    const list = Array.isArray(cams) ? cams : (Array.isArray(cams && cams.data) ? cams.data : []);
    const muted = new Set(Array.isArray(config.mutedProtectCameras) ? config.mutedProtectCameras.map(String) : []);
    const cameras = list
      .filter((c) => c && c.id)
      .map((c) => ({
        id: String(c.id),
        name: String(c.name || 'Protect Camera'),
        muted: muted.has(String(c.id)) || muted.has(String(c.name || ''))
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return { ok: true, cameras };
  } catch (err) {
    return { ok: false, cameras: [], error: (err && err.message) || 'Failed to load cameras' };
  }
});

ipcMain.handle('set-protect-camera-muted', (_, payload) => {
  const id = String((payload && payload.cameraId) || '').trim();
  const muted = Boolean(payload && payload.muted);
  if (!id) return { ok: false };
  const cur = new Set(Array.isArray(config.mutedProtectCameras) ? config.mutedProtectCameras.map(String) : []);
  if (muted) cur.add(id);
  else cur.delete(id);
  config.mutedProtectCameras = Array.from(cur);
  saveConfig();
  return { ok: true, mutedProtectCameras: config.mutedProtectCameras };
});

const seerrMediaCache = new Map();

function getSeerrCtx() {
  const seerrTab = (config.tabs || []).find((t) => t && t.id === 'seerr');
  const rawKey = (config.apiKeys && config.apiKeys.seerr) || '';
  const apiKey = rawKey && typeof decryptSecret === 'function' ? (decryptSecret(rawKey) || rawKey) : rawKey;
  if (!seerrTab || !seerrTab.url || !apiKey) return null;
  return { base: String(seerrTab.url).replace(/\/+$/, ''), apiKey };
}

async function fetchSeerrMediaMeta(ctx, mediaType, tmdbId) {
  const key = `${mediaType}:${tmdbId}`;
  if (seerrMediaCache.has(key)) return seerrMediaCache.get(key);
  try {
    const endpoint = mediaType === 'tv' ? 'tv' : 'movie';
    const d = await httpGetJson(`${ctx.base}/api/v1/${endpoint}/${encodeURIComponent(tmdbId)}`, 4000, { 'X-Api-Key': ctx.apiKey });
    const meta = {
      title: String((d && (d.title || d.name || d.originalTitle || d.originalName)) || `TMDB #${tmdbId}`),
      year: String((d && (d.releaseDate || d.firstAirDate) || '').slice(0, 4)),
      posterUrl: (d && d.posterPath) ? `https://image.tmdb.org/t/p/w185${d.posterPath}` : ''
    };
    seerrMediaCache.set(key, meta);
    return meta;
  } catch (_) {
    return { title: `TMDB #${tmdbId}`, year: '', posterUrl: '' };
  }
}

let seerrProfilesCache = { ts: 0, movie: [], tv: [] };

async function fetchSeerrServiceProfiles(ctx) {
  if (Date.now() - seerrProfilesCache.ts < 300000 && (seerrProfilesCache.movie.length || seerrProfilesCache.tv.length)) {
    return seerrProfilesCache;
  }
  const headers = { 'X-Api-Key': ctx.apiKey };
  const loadType = async (svc) => {
    const out = [];
    try {
      const servers = await httpGetJson(`${ctx.base}/api/v1/service/${svc}`, 4000, headers);
      const list = Array.isArray(servers) ? servers : [];
      for (const s of list) {
        if (!s || typeof s.id === 'undefined') continue;
        try {
          const det = await httpGetJson(`${ctx.base}/api/v1/service/${svc}/${s.id}`, 4000, headers);
          const profs = Array.isArray(det && det.profiles) ? det.profiles : [];
          for (const p of profs) {
            if (!p || typeof p.id === 'undefined') continue;
            out.push({
              serverId: Number(s.id),
              serverName: String(s.name || svc),
              is4k: Boolean(s.is4k),
              isDefault: Boolean(s.isDefault),
              defaultProfileId: Number(s.activeProfileId || 0),
              profileId: Number(p.id),
              name: String(p.name || `Profile #${p.id}`),
              label: list.length > 1 ? `${p.name} (${s.name || (s.is4k ? '4K' : 'HD')})` : String(p.name || `Profile #${p.id}`)
            });
          }
        } catch (_) {}
      }
    } catch (_) {}
    return out;
  };
  const [movie, tv] = await Promise.all([loadType('radarr'), loadType('sonarr')]);
  seerrProfilesCache = { ts: Date.now(), movie, tv };
  return seerrProfilesCache;
}

ipcMain.handle('get-seerr-requests', async () => {
  try {
    const ctx = getSeerrCtx();
    if (!ctx) return { ok: false, configured: false, pending: [], approved: [] };
    const headers = { 'X-Api-Key': ctx.apiKey };

    const [pendRes, apprRes, profs] = await Promise.all([
      httpGetJson(`${ctx.base}/api/v1/request?take=10&filter=pending&sort=added`, 4500, headers).catch(() => null),
      httpGetJson(`${ctx.base}/api/v1/request?take=5&filter=approved&sort=modified`, 4500, headers).catch(() => null),
      fetchSeerrServiceProfiles(ctx)
    ]);

    const normalize = async (rawList) => {
      const arr = Array.isArray(rawList) ? rawList : [];
      return Promise.all(arr.map(async (r) => {
        const media = r.media || {};
        const mediaType = String(r.type || media.mediaType || 'movie').toLowerCase();
        const tmdbId = media.tmdbId || '';
        const meta = tmdbId ? await fetchSeerrMediaMeta(ctx, mediaType, tmdbId) : { title: 'Unknown', year: '', posterUrl: '' };
        const reqBy = (r.requestedBy && (r.requestedBy.displayName || r.requestedBy.plexUsername || r.requestedBy.email)) || 'Unknown';
        const avail = mediaType === 'tv' ? profs.tv : profs.movie;

        let match = null;
        if (r.profileId != null) {
          match = avail.find((p) => p.profileId === Number(r.profileId) && (r.serverId == null || p.serverId === Number(r.serverId)))
            || avail.find((p) => p.profileId === Number(r.profileId));
        }
        if (!match) {
          match = avail.find((p) => p.is4k === Boolean(r.is4k) && p.isDefault && p.profileId === p.defaultProfileId)
            || avail.find((p) => p.is4k === Boolean(r.is4k))
            || avail[0]
            || null;
        }

        return {
          id: r.id,
          mediaType,
          tmdbId,
          title: meta.title,
          year: meta.year,
          posterUrl: meta.posterUrl,
          is4k: Boolean(r.is4k),
          serverId: r.serverId != null ? Number(r.serverId) : (match ? match.serverId : null),
          profileId: r.profileId != null ? Number(r.profileId) : (match ? match.profileId : null),
          profileName: match ? match.name : (r.is4k ? '4K' : 'Default'),
          profiles: avail,
          requestedBy: String(reqBy),
          createdAt: r.createdAt || r.updatedAt || '',
          seasons: Array.isArray(r.seasons) ? r.seasons.map((s) => s.seasonNumber) : []
        };
      }));
    };

    const [pending, approved] = await Promise.all([
      normalize(pendRes && pendRes.results),
      normalize(apprRes && apprRes.results)
    ]);
    const availMediaRes = await httpGetJson(`${ctx.base}/api/v1/media?take=6&filter=available&sort=mediaAdded`, 4500, headers).catch(() => null);

    const recentAvailable = await Promise.all(
      ((availMediaRes && Array.isArray(availMediaRes.results)) ? availMediaRes.results : []).slice(0, 6).map(async (m) => {
        const mediaType = String(m.mediaType || 'movie').toLowerCase();
        const tmdbId = m.tmdbId || m.id || '';
        const meta = tmdbId ? await fetchSeerrMediaMeta(ctx, mediaType, tmdbId) : { title: 'Unknown', year: '', posterUrl: '' };
        return {
          id: m.id,
          tmdbId,
          mediaType,
          title: meta.title,
          year: meta.year,
          posterUrl: meta.posterUrl,
          is4k: Boolean(m.ratingKey4k || m.mediaType4k)
        };
      })
    );

    return { ok: true, configured: true, pending, approved, recentAvailable };
  } catch (err) {
    return { ok: false, configured: true, pending: [], approved: [], error: (err && err.message) || 'Seerr error' };
  }
});

ipcMain.handle('seerr-search', async (_, rawQuery) => {
  try {
    const ctx = getSeerrCtx();
    if (!ctx) return { ok: false, results: [], error: 'Seerr not configured' };
    const q = String(rawQuery || '').trim();
    if (!q) return { ok: true, results: [] };
    const headers = { 'X-Api-Key': ctx.apiKey };
    const res = await httpGetJson(`${ctx.base}/api/v1/search?query=${encodeURIComponent(q)}&page=1`, 4500, headers);
    const raw = (res && Array.isArray(res.results)) ? res.results : [];
    const filtered = raw.filter((item) => item && (item.mediaType === 'movie' || item.mediaType === 'tv')).slice(0, 8);
    const results = filtered.map((item) => {
      const isTv = item.mediaType === 'tv';
      const title = isTv ? (item.name || item.originalName || 'Unknown') : (item.title || item.originalTitle || 'Unknown');
      const dateStr = isTv ? (item.firstAirDate || '') : (item.releaseDate || '');
      const year = dateStr ? dateStr.slice(0, 4) : '';
      const posterUrl = item.posterPath ? `https://image.tmdb.org/t/p/w185${item.posterPath}` : '';
      const mi = item.mediaInfo || {};
      const statusCode = Number(mi.status || 0);
      let statusLabel = 'Request';
      if (statusCode === 5) statusLabel = 'Available';
      else if (statusCode === 4) statusLabel = 'Partial';
      else if (statusCode === 3) statusLabel = 'Processing';
      else if (statusCode === 2) statusLabel = 'Pending';
      return {
        id: item.id,
        mediaType: item.mediaType,
        title,
        year,
        posterUrl,
        statusCode,
        statusLabel
      };
    });
    return { ok: true, results };
  } catch (err) {
    return { ok: false, results: [], error: (err && err.message) || 'Seerr search failed' };
  }
});

ipcMain.handle('seerr-create-request', async (_, payload) => {
  try {
    const ctx = getSeerrCtx();
    if (!ctx) return { ok: false, error: 'Seerr not configured' };
    const mediaId = Number(payload && payload.mediaId);
    const mediaType = String((payload && payload.mediaType) || 'movie').toLowerCase() === 'tv' ? 'tv' : 'movie';
    const want4k = Boolean(payload && payload.is4k);
    if (!mediaId) return { ok: false, error: 'Invalid media ID' };
    const headers = { 'X-Api-Key': ctx.apiKey };

    const body = { mediaType, mediaId, is4k: want4k };

    // Resolve Radarr/Sonarr serverId, profileId, and rootFolder from Seerr
    try {
      const svc = mediaType === 'tv' ? 'sonarr' : 'radarr';
      const servers = await httpGetJson(`${ctx.base}/api/v1/service/${svc}`, 4000, headers);
      const list = Array.isArray(servers) ? servers : [];
      if (list.length) {
        let srv = list.find((s) => Boolean(s.is4k) === want4k && s.isDefault)
          || list.find((s) => Boolean(s.is4k) === want4k);

        // If 4K requested without a separate 4K server, use default server + 4K profile if present
        if (!srv && want4k) {
          srv = list.find((s) => s.isDefault) || list[0];
          if (srv) {
            body.is4k = false;
            try {
              const det = await httpGetJson(`${ctx.base}/api/v1/service/${svc}/${srv.id}`, 4000, headers);
              const profs = Array.isArray(det && det.profiles) ? det.profiles : [];
              const p4k = profs.find((p) => /4k|2160|uhd/i.test(String(p.name || '')));
              if (p4k && p4k.id != null) body.profileId = Number(p4k.id);
            } catch (_) {}
          }
        }

        if (srv) {
          body.serverId = Number(srv.id);
          if (body.profileId == null && srv.activeProfileId != null) {
            body.profileId = Number(srv.activeProfileId);
          }
          if (srv.activeDirectory) {
            body.rootFolder = String(srv.activeDirectory);
          }
        }
      }
    } catch (_) {}

    // For TV shows, only request seasons not already available/processing/requested
    if (mediaType === 'tv') {
      try {
        const tvInfo = await httpGetJson(`${ctx.base}/api/v1/tv/${mediaId}`, 4500, headers);
        const allSeasons = Array.isArray(tvInfo && tvInfo.seasons)
          ? tvInfo.seasons.map((s) => Number(s.seasonNumber)).filter((n) => Number.isFinite(n) && n > 0)
          : [];
        const taken = new Set();
        const mi = tvInfo && tvInfo.mediaInfo;
        if (mi && Array.isArray(mi.seasons)) {
          for (const ms of mi.seasons) {
            const st = Number(body.is4k ? ms.status4k : ms.status) || 0;
            if (st >= 2 && Number.isFinite(Number(ms.seasonNumber))) {
              taken.add(Number(ms.seasonNumber));
            }
          }
        }
        if (mi && Array.isArray(mi.requests)) {
          for (const req of mi.requests) {
            if (Boolean(req.is4k) === Boolean(body.is4k) && Number(req.status) !== 3 && Array.isArray(req.seasons)) {
              for (const rs of req.seasons) {
                if (Number.isFinite(Number(rs.seasonNumber))) taken.add(Number(rs.seasonNumber));
              }
            }
          }
        }
        const requestable = allSeasons.filter((n) => !taken.has(n));
        if (allSeasons.length && !requestable.length) {
          return { ok: false, error: 'All seasons are already available or requested in Seerr' };
        }
        body.seasons = requestable.length ? requestable : 'all';
      } catch (_) {
        body.seasons = 'all';
      }
    }

    const parsed = new URL(`${ctx.base}/api/v1/request`);
    const bodyStr = JSON.stringify(body);
    const client = parsed.protocol === 'https:' ? https : http;
    const postRes = await new Promise((resolve, reject) => {
      const req = client.request({
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: parsed.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(bodyStr),
          'X-Api-Key': ctx.apiKey
        },
        family: 4,
        rejectUnauthorized: false,
        timeout: 8000
      }, (res) => {
        let raw = '';
        res.on('data', (c) => { raw += c.toString('utf8'); });
        res.on('end', () => resolve({ status: res.statusCode || 0, raw }));
      });
      req.on('timeout', () => { req.destroy(); reject(new Error('Request timed out')); });
      req.on('error', reject);
      req.write(bodyStr);
      req.end();
    });

    console.log('[Seerr] POST /api/v1/request', JSON.stringify(body), '-> HTTP', postRes.status, postRes.raw.slice(0, 240));

    let parsedJson = null;
    try { parsedJson = JSON.parse(postRes.raw); } catch (_) {}

    if (postRes.status >= 400 || postRes.status === 202 || (parsedJson && parsedJson.message && !parsedJson.id)) {
      const errMsg = (parsedJson && parsedJson.message)
        ? String(parsedJson.message)
        : (postRes.raw ? postRes.raw.slice(0, 120) : `HTTP ${postRes.status}`);
      return { ok: false, error: errMsg };
    }
    return { ok: true, id: parsedJson && parsedJson.id };
  } catch (err) {
    console.error('[Seerr] create-request error:', err);
    return { ok: false, error: (err && err.message) || 'Failed to submit request' };
  }
});

ipcMain.handle('seerr-request-action', async (_, payload) => {
  try {
    const ctx = getSeerrCtx();
    if (!ctx) return { ok: false, error: 'Seerr not configured' };
    const id = Number(payload && payload.id);
    const action = String((payload && payload.action) || '').toLowerCase();
    if (!id) return { ok: false, error: 'Invalid request ID' };
    const headers = { 'X-Api-Key': ctx.apiKey };

    if (action === 'approve' || action === 'decline') {
      await httpPostJson(`${ctx.base}/api/v1/request/${id}/${action}`, {}, 5000, headers);
      return { ok: true };
    }
    if (action === 'modify') {
      const parsed = new URL(`${ctx.base}/api/v1/request/${id}`);
      const bodyObj = {
        mediaType: String(payload.mediaType || 'movie'),
        is4k: Boolean(payload.is4k)
      };
      if (payload.profileId != null && Number.isFinite(Number(payload.profileId))) {
        bodyObj.profileId = Number(payload.profileId);
      }
      if (payload.serverId != null && Number.isFinite(Number(payload.serverId))) {
        bodyObj.serverId = Number(payload.serverId);
      }
      if (bodyObj.mediaType === 'tv' && Array.isArray(payload.seasons) && payload.seasons.length) {
        bodyObj.seasons = payload.seasons;
      }
      const bodyStr = JSON.stringify(bodyObj);
      const client = parsed.protocol === 'https:' ? https : http;
      await new Promise((resolve, reject) => {
        const req = client.request({
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
          path: parsed.pathname,
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(bodyStr),
            'X-Api-Key': ctx.apiKey
          },
          family: 4,
          rejectUnauthorized: false,
          timeout: 5000
        }, (res) => {
          res.resume();
          if (res.statusCode >= 400) return reject(new Error(`HTTP ${res.statusCode}`));
          resolve();
        });
        req.on('error', reject);
        req.write(bodyStr);
        req.end();
      });
      return { ok: true };
    }
    return { ok: false, error: 'Unknown action' };
  } catch (err) {
    return { ok: false, error: (err && err.message) || 'Seerr action failed' };
  }
});
// === v11500-seerr-and-mute-end ===

// === v11508-ns-basal-start ===
ipcMain.handle('get-nightscout-basals', async (_, hoursArg) => {
  try {
    const hours = Math.max(1, Math.min(48, Number(hoursArg) || 3));
    const nsTab = (config.tabs || []).find((t) => t && t.id === 'nightscout');
    const siteUrl = String((config && config.nightscoutSiteUrl) || (nsTab && nsTab.url) || '').trim();
    if (!siteUrl) return { ok: false, basals: [], currentBasal: null };
    const base = new URL(siteUrl).origin;
    if (!base || base === 'https://my.nightscoutpro.com') return { ok: false, basals: [], currentBasal: null };

    const rawToken = (config.apiKeys && config.apiKeys.nightscout) || '';
    const token = rawToken && typeof decryptSecret === 'function' ? (decryptSecret(rawToken) || rawToken) : rawToken;
    const tokenParam = token ? `&token=${encodeURIComponent(token)}` : '';

    const cutoffMs = Date.now() - (hours + 2) * 3600 * 1000;
    let segs = [];
    let currentBasal = null;

    // 1. Fetch devicestatus.json (Insiight / Twiist / Loop / OpenAPS live delivery & enacted rates)
    try {
      const dRaw = await httpGetJson(`${base}/api/v1/devicestatus.json?count=50${tokenParam}`, 6000);
      const dList = Array.isArray(dRaw) ? dRaw : [];
      
      // Grab the most recent valid basal rate for the header
      for (const d of dList) {
        const loopObj = d.loop || d.openaps || d.insiight || d.twiist || {};
        const enacted = loopObj.enacted || loopObj.basal || d.basal || null;
        const candidateRate = enacted && (enacted.rate != null ? Number(enacted.rate) : (enacted.absolute != null ? Number(enacted.absolute) : NaN));
        if (Number.isFinite(candidateRate)) {
          currentBasal = candidateRate;
          break;
        }
        if (d.rate != null && Number.isFinite(Number(d.rate))) {
          currentBasal = Number(d.rate);
          break;
        }
      }

      segs = dList
        .map((d) => {
          const loopObj = d.loop || d.openaps || d.insiight || d.twiist || {};
          const enacted = loopObj.enacted || loopObj.basal || null;
          const rate = enacted && (enacted.rate != null ? Number(enacted.rate) : (enacted.absolute != null ? Number(enacted.absolute) : NaN));
          if (!Number.isFinite(rate)) return null;
          const start = Number(d.mills) || Date.parse((enacted && enacted.timestamp) || d.created_at || '');
          if (!Number.isFinite(start) || start < cutoffMs) return null;
          const durMin = Number(enacted && enacted.duration);
          const durationMs = (Number.isFinite(durMin) && durMin > 0 ? durMin : 30) * 60000;
          return { start, end: start + durationMs, rate };
        })
        .filter(Boolean)
        .sort((a, b) => a.start - b.start);
    } catch (_) {}

    // 2. Fallback to treatments.json if devicestatus didn't yield segments
    if (!segs.length) {
      try {
        const tRaw = await httpGetJson(`${base}/api/v1/treatments.json?count=250${tokenParam}`, 6000);
        const tList = Array.isArray(tRaw) ? tRaw : [];
        if (tList.length && currentBasal == null) {
          const latest = tList.find((t) => t && (t.rate != null || t.absolute != null));
          if (latest) currentBasal = Number(latest.rate != null ? latest.rate : latest.absolute);
        }
        segs = tList
          .map((t) => {
            const et = String((t && t.eventType) || '');
            const rate = t && (t.rate != null ? Number(t.rate) : (t.absolute != null ? Number(t.absolute) : NaN));
            if (!Number.isFinite(rate)) return null;
            if (!/basal/i.test(et) && t.rate == null && t.absolute == null) return null;
            const start = Number(t.mills) || Date.parse(t.created_at || t.timestamp || '');
            if (!Number.isFinite(start) || start < cutoffMs) return null;
            const durMin = Number(t.duration);
            const durationMs = (Number.isFinite(durMin) && durMin > 0 ? durMin : 30) * 60000;
            return { start, end: start + durationMs, rate };
          })
          .filter(Boolean)
          .sort((a, b) => a.start - b.start);
      } catch (_) {}
    }

    // Trim overlapping segments
    for (let i = 0; i < segs.length - 1; i++) {
      if (segs[i].end > segs[i + 1].start) {
        segs[i].end = segs[i + 1].start;
      }
    }

    const syncedBasal = (typeof global.__nsLastCurrentBasal === "number" && Number.isFinite(global.__nsLastCurrentBasal)) ? global.__nsLastCurrentBasal : currentBasal; return { ok: true, basals: segs, currentBasal: syncedBasal };
  } catch (err) {
    return { ok: false, basals: [], currentBasal: null, error: (err && err.message) || 'Failed to load basals' };
  }
});
// === v11508-ns-basal-end ===

// === v1151-alexa-start ===
(() => {
  const ALEXA_AUTH_PATH = path.join(app.getPath('userData'), 'alexa-auth.json');
  let alexaInstance = null;
  let alexaLoginWin = null;
  let alexaState = {
    connected: false,
    connecting: false,
    devices: [],
    defaultDeviceSerial: '',
    error: ''
  };

  function broadcastAlexaState() {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('alexa-updated', { ...alexaState });
    }
  }

  function loadSavedAlexaCookie() {
    try {
      if (!fs.existsSync(ALEXA_AUTH_PATH)) return null;
      const raw = JSON.parse(fs.readFileSync(ALEXA_AUTH_PATH, 'utf8'));
      if (!raw || !raw.data) return null;
      const dec = typeof decryptSecret === 'function' ? (decryptSecret(raw.data) || raw.data) : raw.data;
      return JSON.parse(dec);
    } catch (_) {
      return null;
    }
  }

  function saveAlexaCookie(cookieData) {
    try {
      const jsonStr = JSON.stringify(cookieData);
      const enc = typeof encryptSecret === 'function' ? encryptSecret(jsonStr) : jsonStr;
      fs.writeFileSync(ALEXA_AUTH_PATH, JSON.stringify({ data: enc, savedAt: Date.now() }, null, 2), 'utf8');
    } catch (_) {}
  }

  function clearSavedAlexaCookie() {
    try { if (fs.existsSync(ALEXA_AUTH_PATH)) fs.unlinkSync(ALEXA_AUTH_PATH); } catch (_) {}
  }

  function extractEchoDevices(inst) {
    const out = [];
    const map = (inst && inst.serialNumbers) || {};
    for (const [serial, dev] of Object.entries(map)) {
      if (!dev) continue;
      const fam = String(dev.deviceFamily || '').toUpperCase();
      // Prefer Echo / Fire / Alexa-capable devices that support textCommand
      if (['ECHO', 'KNIGHT', 'ROOK', 'ABACUS', 'WHA', 'FIRE_TV', 'TABLET'].includes(fam) || dev.capabilities?.includes('AUDIO_PLAYER')) {
        out.push({
          serialNumber: serial,
          accountName: String(dev.accountName || dev.deviceType || serial),
          deviceFamily: fam,
          online: dev.online !== false
        });
      }
    }
    out.sort((a, b) => Number(b.online) - Number(a.online) || a.accountName.localeCompare(b.accountName));
    return out;
  }

  function initAlexaWithCookie(savedCookie) {
    return new Promise((resolve) => {
      let AlexaRemote;
      try {
        AlexaRemote = require('alexa-remote2');
      } catch (e) {
        alexaState = { connected: false, connecting: false, devices: [], defaultDeviceSerial: '', error: 'alexa-remote2 package not installed. Run: npm install alexa-remote2' };
        broadcastAlexaState();
        return resolve({ ok: false, error: alexaState.error });
      }

      if (!savedCookie) {
        alexaState = { connected: false, connecting: false, devices: [], defaultDeviceSerial: (config && config.alexaDeviceSerial) || '', error: '' };
        broadcastAlexaState();
        return resolve({ ok: false, error: 'Not signed in' });
      }

      alexaState.connecting = true;
      alexaState.error = '';
      broadcastAlexaState();

      const inst = new AlexaRemote();
      inst.on('cookie', (cookie, csrf, macDms) => {
        if (inst.cookieData) saveAlexaCookie(inst.cookieData);
      });

      inst.init({
        cookie: savedCookie,
        proxyOnly: false,
        amazonPage: 'amazon.com',
        amazonPageProxyLanguage: 'en_US',
        baseAmazonPage: 'amazon.com',
        alexaServiceHost: 'pitangui.amazon.com',
        acceptLanguage: 'en-US',
        userAgent: CHROME_USER_AGENT,
        useWsMqtt: false,
        cookieRefreshInterval: 3 * 24 * 60 * 60 * 1000
      }, (err) => {
        if (err) {
          alexaInstance = null;
          alexaState = {
            connected: false,
            connecting: false,
            devices: [],
            defaultDeviceSerial: (config && config.alexaDeviceSerial) || '',
            error: (err && err.message) || 'Amazon session expired — please sign in again.'
          };
          broadcastAlexaState();
          return resolve({ ok: false, error: alexaState.error });
        }

        alexaInstance = inst;
        if (inst.cookieData) saveAlexaCookie(inst.cookieData);
        const devices = extractEchoDevices(inst);
        let defSerial = String((config && config.alexaDeviceSerial) || '').trim();
        if (!defSerial || !devices.some((d) => d.serialNumber === defSerial)) {
          defSerial = (devices.find((d) => d.online) || devices[0] || {}).serialNumber || '';
          if (defSerial && config) {
            config.alexaDeviceSerial = defSerial;
            saveConfig();
          }
        }

        alexaState = {
          connected: true,
          connecting: false,
          devices,
          defaultDeviceSerial: defSerial,
          error: ''
        };
        broadcastAlexaState();
        resolve({ ok: true, state: alexaState });
      });
    });
  }

  ipcMain.handle('alexa-get-status', () => ({ ...alexaState }));

  function getFreeLocalPort() {
    return new Promise((resolve, reject) => {
      const net = require('net');
      const srv = net.createServer();
      srv.unref();
      srv.on('error', reject);
      srv.listen(0, '127.0.0.1', () => {
        const port = srv.address().port;
        srv.close(() => resolve(port));
      });
    });
  }

  ipcMain.handle('alexa-login', async () => {
    let AlexaRemote;
    try {
      AlexaRemote = require('alexa-remote2');
    } catch (_) {
      return { ok: false, error: 'alexa-remote2 not installed. Run: npm install alexa-remote2' };
    }

    if (alexaLoginWin && !alexaLoginWin.isDestroyed()) {
      alexaLoginWin.focus();
      return { ok: false, error: 'Amazon login window is already open.' };
    }

    let proxyPort = 3745;
    try { proxyPort = await getFreeLocalPort(); } catch (_) {}

    return new Promise((resolve) => {
      alexaState.connecting = true;
      alexaState.error = '';
      broadcastAlexaState();

      const inst = new AlexaRemote();
      let settled = false;
      let winOpened = false;

      const finish = (res) => {
        if (settled) return;
        settled = true;
        if (alexaLoginWin && !alexaLoginWin.isDestroyed()) {
          try { alexaLoginWin.close(); } catch (_) {}
        }
        alexaLoginWin = null;
        resolve(res);
      };

      const openLoginPopup = () => {
        if (settled || winOpened) return;
        winOpened = true;
        alexaLoginWin = new BrowserWindow({
          width: 540,
          height: 760,
          autoHideMenuBar: true,
          title: 'Sign in to Amazon Alexa — Mace Command',
          icon: getAppIcon(),
          webPreferences: {
            partition: 'temp:alexa-login-' + Date.now(),
            contextIsolation: true,
            nodeIntegration: false
          }
        });
        alexaLoginWin.webContents.setUserAgent(CHROME_USER_AGENT);
        alexaLoginWin.loadURL(`http://127.0.0.1:${proxyPort}/`).catch(() => {});
        alexaLoginWin.on('closed', () => {
          alexaLoginWin = null;
          if (!settled) {
            alexaState.connecting = false;
            broadcastAlexaState();
            finish({ ok: false, canceled: true, error: 'Login window closed before completion.' });
          }
        });
      };

      inst.on('cookie', () => {
        if (inst.cookieData && !settled) {
          saveAlexaCookie(inst.cookieData);
          initAlexaWithCookie(inst.cookieData).then((r) => finish(r));
        }
      });

      inst.init({
        proxyOnly: true,
        proxyOwnIp: '127.0.0.1',
        proxyListenBind: '127.0.0.1',
        proxyPort,
        proxyLogLevel: 'info',
        logger: (msg) => console.log('[Alexa]', msg),
        amazonPage: 'amazon.com',
        amazonPageProxyLanguage: 'en_US',
        baseAmazonPage: 'amazon.com',
        alexaServiceHost: 'pitangui.amazon.com',
        acceptLanguage: 'en-US',
        userAgent: CHROME_USER_AGENT,
        useWsMqtt: false
      }, (err) => {
        const msg = (err && err.message) ? String(err.message) : '';
        if (inst.cookieData) {
          saveAlexaCookie(inst.cookieData);
          return initAlexaWithCookie(inst.cookieData).then((r) => finish(r));
        }
        // alexa-remote2 fires callback with "Please open http://..." when proxy is ready
        if (/please open|browser|127\.0\.0\.1/i.test(msg)) {
          openLoginPopup();
          return;
        }
        if (err) {
          console.error('[Alexa] Proxy init error:', msg);
          alexaState.connecting = false;
          alexaState.error = msg || 'Amazon login failed.';
          broadcastAlexaState();
          return finish({ ok: false, error: alexaState.error });
        }
      });

      // Fallback timer to open window if proxy started silently
      setTimeout(openLoginPopup, 1200);
    });
  });

  ipcMain.handle('alexa-logout', () => {
    alexaInstance = null;
    clearSavedAlexaCookie();
    if (config) {
      config.alexaDeviceSerial = '';
      saveConfig();
    }
    alexaState = { connected: false, connecting: false, devices: [], defaultDeviceSerial: '', error: '' };
    broadcastAlexaState();
    return { ok: true };
  });

  ipcMain.handle('alexa-set-device', (_, serial) => {
    const s = String(serial || '').trim();
    if (config) {
      config.alexaDeviceSerial = s;
      saveConfig();
    }
    alexaState.defaultDeviceSerial = s;
    broadcastAlexaState();
    return { ok: true, defaultDeviceSerial: s };
  });

  async function tryHandleLocalGoveeCommand(cleanText) {
    const apiKey = typeof getDecryptedGoveeKey === 'function' ? getDecryptedGoveeKey() : '';
    const allDevs = (typeof lastGoveeState === 'object' && lastGoveeState && Array.isArray(lastGoveeState.devices))
      ? lastGoveeState.devices
      : [];
    if (!apiKey || !allDevs.length) return null;

    const lower = cleanText.toLowerCase().trim();
    const COLOR_MAP = {
      red: '#ef4444', blue: '#3b82f6', green: '#22c55e', purple: '#a855f7',
      orange: '#f97316', yellow: '#eab308', pink: '#ec4899', cyan: '#06b6d4',
      teal: '#14b8a6', magenta: '#d946ef'
    };
    const TEMP_MAP = {
      'warm white': 2700, 'soft white': 2700, 'warm': 2700,
      'white': 4000, 'daylight': 5000, 'cool white': 6000, 'cool': 6000
    };

    let action = null;
    let value = null;
    let targetPhrase = '';

    const mPower = lower.match(/^(?:turn|switch)\s+(on|off)\s+(.+)$/) || lower.match(/^(.+?)\s+(on|off)$/);
    const mBri = lower.match(/^(?:set|dim|brighten)\s+(.+?)\s+(?:to\s+|by\s+)?(\d{1,3})\s*%?$/);
    const mCol = lower.match(/^(?:set|change|make|turn)\s+(.+?)\s+(?:to\s+)?(warm white|soft white|cool white|daylight|warm|cool|white|red|blue|green|purple|orange|yellow|pink|cyan|teal|magenta)$/);

    if (mBri) {
      action = 'brightness';
      value = Math.max(1, Math.min(100, parseInt(mBri[2], 10)));
      targetPhrase = mBri[1].trim();
    } else if (mCol) {
      targetPhrase = mCol[1].trim();
      const cWord = mCol[2].trim();
      if (TEMP_MAP[cWord]) { action = 'colorTemp'; value = TEMP_MAP[cWord]; }
      else { action = 'colorRgb'; value = COLOR_MAP[cWord]; }
    } else if (mPower) {
      const isLead = /^(?:turn|switch)\s+/i.test(lower);
      action = 'power';
      value = (isLead ? mPower[1] : mPower[2]) === 'on';
      targetPhrase = (isLead ? mPower[2] : mPower[1]).trim();
    } else {
      return null;
    }

    targetPhrase = targetPhrase.replace(/^the\s+/i, '').replace(/\s+lights?$/i, '').trim();
    if (!targetPhrase) return null;

    const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    let matched = [];

    // 1. Check numeric range (e.g. "kitchen 1 through 6", "kitchen1 through kitchen6", "kitchen 1-6")
    const rangeMatch = targetPhrase.match(/^([a-z\s]+?)\s*(\d+)\s*(?:through|thru|to|-)\s*(?:[a-z\s]*?)(\d+)$/i);
    if (rangeMatch) {
      const prefix = norm(rangeMatch[1]);
      const startN = parseInt(rangeMatch[2], 10);
      const endN = parseInt(rangeMatch[3], 10);
      const lo = Math.min(startN, endN);
      const hi = Math.max(startN, endN);
      const wanted = new Set();
      for (let n = lo; n <= hi; n++) wanted.add(`${prefix}${n}`);
      matched = allDevs.filter((d) => wanted.has(norm(d.name)));
    }

    // 2. Exact device name match (ignoring spaces/punctuation, e.g. "kitchen 1" -> "Kitchen1", "uplifter lamp")
    if (!matched.length) {
      const tNorm = norm(targetPhrase);
      matched = allDevs.filter((d) => norm(d.name) === tNorm);
    }

    // 3. Partial device name match (e.g. "living room fan" -> "Living Room Fan 1/2/3", "lamp" -> Floor/Uplifter Lamp)
    if (!matched.length) {
      const tLow = targetPhrase.toLowerCase();
      const tNorm = norm(targetPhrase);
      matched = allDevs.filter((d) => {
        const dLow = String(d.name || '').toLowerCase();
        return dLow.includes(tLow) || norm(d.name).includes(tNorm);
      });
    }

    // 4. Room group match (e.g. "dining room" -> "Dining Room Lights")
    if (!matched.length) {
      const tLow = targetPhrase.toLowerCase();
      matched = allDevs.filter((d) => String(d.room || '').toLowerCase().includes(tLow));
    }

    if (!matched.length) return null;

    const headers = { 'Govee-API-Key': apiKey, Accept: 'application/json' };
    await Promise.all(matched.map(async (d) => {
      let cap = null;
      if (action === 'power') {
        cap = { type: 'devices.capabilities.on_off', instance: 'powerSwitch', value: value ? 1 : 0 };
      } else if (action === 'brightness' && d.hasBrightness !== false) {
        cap = { type: 'devices.capabilities.range', instance: 'brightness', value };
      } else if (action === 'colorRgb' && d.hasColorRgb !== false) {
        cap = { type: 'devices.capabilities.color_setting', instance: 'colorRgb', value: goveeHexToInt(value) };
      } else if (action === 'colorTemp' && d.hasColorTemp !== false) {
        cap = { type: 'devices.capabilities.color_setting', instance: 'colorTemperatureK', value };
      }
      if (!cap) return;
      await sendGoveeCapability(headers, d.sku, d.id, cap).catch(() => {});
      if (action === 'power') d.on = Boolean(value);
      else if (action === 'brightness') { d.brightness = value; d.on = true; }
      else if (action === 'colorRgb') { d.colorHex = value; d.on = true; }
      else if (action === 'colorTemp') { d.colorTempK = value; d.on = true; }
    }));

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('govee-updated', { ...lastGoveeState });
      mainWindow.webContents.send('toast', `Govee (${matched.length}): "${cleanText}"`);
    }
    return { ok: true, local: true, count: matched.length, command: cleanText };
  }

  ipcMain.handle('alexa-send-command', async (_, payload) => {
    const rawText = String((payload && payload.text) || '').trim();
    const cleanText = rawText.replace(/^alexa[\s,.:;-]+/i, '').trim();
    if (!cleanText) return { ok: false, error: 'Enter a command.' };

    // 1. Try local Govee control first (instant, supports "Kitchen 1 through 6", "Living Room Fan", etc.)
    try {
      const localRes = await tryHandleLocalGoveeCommand(cleanText);
      if (localRes) return localRes;
    } catch (_) {}

    // 2. Fall back to Amazon Alexa for everything else
    return new Promise((resolve) => {
      if (!alexaInstance || !alexaState.connected) {
        return resolve({ ok: false, error: 'Alexa is not connected. Sign in under Settings > Connections & APIs.' });
      }
      const targetSerial = String((payload && payload.deviceSerial) || alexaState.defaultDeviceSerial || '').trim();
      if (!targetSerial) {
        return resolve({ ok: false, error: 'No Echo device selected. Pick a default device in Settings.' });
      }

      alexaInstance.sendSequenceCommand(targetSerial, 'textCommand', cleanText, (err) => {
        if (err) {
          return resolve({ ok: false, error: (err && err.message) || 'Alexa command failed.' });
        }
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('toast', `Alexa: "${cleanText}"`);
        }
        resolve({ ok: true, command: cleanText });
      });
    });
  });

  // Auto-reconnect on startup if a saved Amazon session exists
  setTimeout(() => {
    const saved = loadSavedAlexaCookie();
    if (saved) initAlexaWithCookie(saved);
  }, 6000);
})();
// === v1151-alexa-end ===
// v1152-govee-restore-fix-start
function __maceNormalizeGoveeColorSnapshot(snap) {
  if (!snap || typeof snap !== 'object') return null;
  const out = Object.assign({}, snap);
  if (out.color && typeof out.color === 'object') {
    const r = Number(out.color.r);
    const g = Number(out.color.g);
    const b = Number(out.color.b);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      out.color = { r: Math.max(0, Math.min(255, Math.round(r))), g: Math.max(0, Math.min(255, Math.round(g))), b: Math.max(0, Math.min(255, Math.round(b))) };
    }
  }
  if (out.colorTemInKelvin !== undefined || out.colorTem !== undefined) {
    const kel = Number(out.colorTemInKelvin !== undefined ? out.colorTemInKelvin : out.colorTem);
    if (Number.isFinite(kel) && kel > 0) {
      out.colorTemInKelvin = Math.round(kel);
      out.colorTem = Math.round(kel);
    }
  }
  if (out.brightness !== undefined) {
    const br = Number(out.brightness);
    if (Number.isFinite(br)) out.brightness = Math.max(1, Math.min(100, Math.round(br)));
  }
  return out;
}
// v1152-govee-restore-fix-end

// === mace-house-o-deals-start ===
(() => {
  const {
    registerHouseODealsHandlers,
    refreshHouseODeals
  } = require("./deals/deals-main");

  registerHouseODealsHandlers();

  let houseODealsTimer = null;
  const runHouseODealsPoll = () => {
    refreshHouseODeals().catch(() => {});
  };

  if (app && typeof app.whenReady === "function") {
    app.whenReady().then(() => {
      setTimeout(runHouseODealsPoll, 4000);
      if (!houseODealsTimer) {
        houseODealsTimer = setInterval(runHouseODealsPoll, 30 * 60 * 1000);
      }
    });
  } else {
    runHouseODealsPoll();
    houseODealsTimer = setInterval(runHouseODealsPoll, 30 * 60 * 1000);
  }

  if (app && typeof app.on === "function") {
    app.on("before-quit", () => {
      if (houseODealsTimer) {
        clearInterval(houseODealsTimer);
        houseODealsTimer = null;
      }
    });
  }
})();
// === mace-house-o-deals-end ===

// === v1157-legacy-install-cleanup-start ===
(() => {
  if (process.platform !== 'win32') return;
  const { app: legacyApp, dialog: legacyDialog } = require('electron');
  const { spawn: spawnLegacyPs } = require('child_process');
  const legacyPath = require('path');
  const legacyFs = require('fs');

  function runLegacyCleanupScript(extraArgs) {
    return new Promise((resolve) => {
      const scriptPath = legacyPath.join(__dirname, 'cleanup-legacy-installs.ps1');
      if (!legacyFs.existsSync(scriptPath)) return resolve({ code: 0, stdout: '' });
      const installDir = legacyPath.dirname(process.execPath);
      const args = [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy', 'Bypass',
        '-WindowStyle', 'Hidden',
        '-File', scriptPath,
        '-CurrentInstallDir', installDir,
        ...(extraArgs || [])
      ];
      let out = '';
      try {
        const ps = spawnLegacyPs('powershell.exe', args, { windowsHide: true });
        if (ps.stdout) ps.stdout.on('data', (d) => { out += d.toString('utf8'); });
        ps.on('error', () => resolve({ code: -1, stdout: out }));
        ps.on('close', (code) => resolve({ code: code || 0, stdout: out.trim() }));
      } catch (_) {
        resolve({ code: -1, stdout: '' });
      }
    });
  }

  legacyApp.whenReady().then(() => {
    if (!legacyApp.isPackaged) return;
    setTimeout(async () => {
      try {
        // 1. Always silently clear stale HKCU startup/uninstall entries (no UAC)
        await runLegacyCleanupScript(['-SkipElevated']);

        // 2. Check read-only if a legacy Program Files / HKLM install still exists
        const chk = await runLegacyCleanupScript(['-CheckOnly']);
        if (chk.code === 2 || chk.stdout.includes('LEGACY_ADMIN_NEEDED')) {
          const resp = await legacyDialog.showMessageBox({
            type: 'info',
            buttons: ['Clean Up Old Version', 'Later'],
            defaultId: 0,
            cancelId: 1,
            title: 'Old Mace Command Installation Detected',
            message: 'An older Mace Command installation was found in Program Files / Windows Registry.',
            detail: 'Removing it stops old versions from launching or showing duplicate entries in Installed Apps. Windows will ask for Administrator permission once to finish cleanup.'
          });
          if (resp.response === 0) {
            await runLegacyCleanupScript([]);
          }
        }
      } catch (_) {}
    }, 4500);
  });
})();
// === v1157-legacy-install-cleanup-end ===

// === v1160-docker-sync-start ===
(() => {
  const syncHttp = require('http');
  const syncHttps = require('https');
  const { URL: SyncURL } = require('url');

  function buildDecryptedDockerPayload() {
    const safeDecrypt = (v) => {
      const s = String(v || '').trim();
      if (!s) return '';
      return typeof decryptSecret === 'function' ? (decryptSecret(s) || '') : s;
    };

    const tabs = (Array.isArray(config && config.tabs) ? config.tabs : []).map((t) => ({
      id: String(t.id || ''),
      name: String(t.name || t.id || ''),
      url: String(t.url || '').trim(),
      enabled: t.enabled !== false
    }));

    const apiKeys = {};
    const rawKeys = (config && config.apiKeys && typeof config.apiKeys === 'object') ? config.apiKeys : {};
    for (const [k, v] of Object.entries(rawKeys)) {
      const dec = safeDecrypt(v);
      if (dec) apiKeys[k] = dec;
    }

    const bambuPrinters = (Array.isArray(config && config.bambuPrinters) ? config.bambuPrinters : []).map((p, idx) => {
      const id = String(p.id || p.serial || `bambu-${idx + 1}`);
      const serial = String(p.serial || p.deviceId || '').trim() || id.replace(/^bambu-/i, '').trim();
      return {
        id,
        name: String(p.name || `Printer ${idx + 1}`),
        ip: String(p.ip || p.host || '').trim(),
        serial,
        accessCode: safeDecrypt(p.accessCode || p.password || '')
      };
    });

    return { tabs, apiKeys, bambuPrinters };
  }

  function dockerSyncRequest(urlStr, opts = {}) {
    return new Promise((resolve, reject) => {
      let parsed;
      try { parsed = new SyncURL(urlStr); } catch (e) { return reject(new Error('Invalid Docker URL')); }
      const isHttps = parsed.protocol === 'https:';
      const lib = isHttps ? syncHttps : syncHttp;
      const bodyStr = opts.body !== undefined ? JSON.stringify(opts.body) : null;
      const headers = { Accept: 'application/json', ...(opts.headers || {}) };
      if (bodyStr !== null) {
        headers['Content-Type'] = 'application/json';
        headers['Content-Length'] = Buffer.byteLength(bodyStr);
      }

      const req = lib.request(
        {
          hostname: parsed.hostname,
          port: parsed.port || (isHttps ? 443 : 80),
          path: parsed.pathname + parsed.search,
          method: opts.method || 'GET',
          headers,
          rejectUnauthorized: false
        },
        (res) => {
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => {
            const text = Buffer.concat(chunks).toString('utf8');
            let json = null;
            try { json = JSON.parse(text); } catch (_) {}
            resolve({ status: res.statusCode || 0, ok: res.statusCode >= 200 && res.statusCode < 300, json, text, headers: res.headers });
          });
        }
      );

      req.setTimeout(8000, () => req.destroy(new Error('Connection timed out (8s)')));
      req.on('error', reject);
      if (bodyStr !== null) req.write(bodyStr);
      req.end();
    });
  }

  ipcMain.removeHandler('export-docker-config');
  ipcMain.handle('export-docker-config', async () => {
    try {
      const payload = buildDecryptedDockerPayload();
      return {
        ok: true,
        json: JSON.stringify(payload, null, 2),
        counts: {
          services: payload.tabs.filter((t) => t.url).length,
          apiKeys: Object.keys(payload.apiKeys).length,
          printers: payload.bambuPrinters.length
        }
      };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'Export failed' };
    }
  });

  ipcMain.removeHandler('push-config-to-docker');
  ipcMain.handle('push-config-to-docker', async (_, { dockerUrl, pin } = {}) => {
    try {
      let base = String(dockerUrl || '').trim().replace(/\/+$/, '');
      if (!base) return { ok: false, error: 'Enter your Docker URL (e.g. http://localhost:3740 or http://fill.this.out.for.your.server:3740).' };
      if (!/^https?:\/\//i.test(base)) base = 'http://' + base;

      let cookieHeader = '';
      if (pin && String(pin).trim()) {
        const login = await dockerSyncRequest(`${base}/api/auth/login`, {
          method: 'POST',
          body: { pin: String(pin).trim() }
        });
        if (!login.ok) {
          return { ok: false, error: (login.json && login.json.error) || `PIN login failed (HTTP ${login.status})` };
        }
        const setCookies = login.headers && login.headers['set-cookie'];
        if (Array.isArray(setCookies) && setCookies.length) {
          cookieHeader = setCookies.map((c) => c.split(';')[0]).join('; ');
        }
      }

      const payload = buildDecryptedDockerPayload();
      const headers = cookieHeader ? { Cookie: cookieHeader } : {};
      const resp = await dockerSyncRequest(`${base}/api/config/import`, {
        method: 'POST',
        headers,
        body: payload
      });

      if (resp.status === 401) {
        return { ok: false, error: 'Docker server is PIN-locked. Enter the Docker PIN and try again.' };
      }
      if (!resp.ok || !(resp.json && resp.json.ok)) {
        return { ok: false, error: (resp.json && resp.json.error) || `Import failed (HTTP ${resp.status})` };
      }

      return {
        ok: true,
        counts: {
          services: payload.tabs.filter((t) => t.url).length,
          apiKeys: Object.keys(payload.apiKeys).length,
          printers: payload.bambuPrinters.length
        }
      };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : 'Could not reach Docker server' };
    }
  });
})();
// === v1160-docker-sync-end ===

// === sugarpixel-start ===
const DEFAULT_SUGARPIXEL = {
  topicId: '0abab948-c278-4cba-8b9d-8f989db4c6dc',
  apiKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJxcmJ5cWNhb2VvZWVkZ2tpZGNzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE3NTU0MTMsImV4cCI6MjA3NzMzMTQxM30.aFkwhe0T4jQehkSxv-p7g51ll1KwOC0usqtl9lxEXVQ'
};

ipcMain.handle('get-sugarpixel-config', () => {
  const saved = (config && config.sugarPixel) || {};
  return {
    topicId: saved.topicId || DEFAULT_SUGARPIXEL.topicId,
    apiKey: saved.apiKey || DEFAULT_SUGARPIXEL.apiKey
  };
});

ipcMain.handle('save-sugarpixel-config', (_, payload) => {
  config.sugarPixel = {
    ...DEFAULT_SUGARPIXEL,
    ...((config && config.sugarPixel) || {}),
    ...(payload || {})
  };
  saveConfig();
  return { ok: true, sugarPixel: config.sugarPixel };
});

ipcMain.handle('silence-sugarpixel', async (_, payload) => {
  try {
    const saved = (config && config.sugarPixel) || {};
    const topicId = String((payload && payload.topicId) || saved.topicId || DEFAULT_SUGARPIXEL.topicId).trim();
    const apiKey  = String((payload && payload.apiKey)  || saved.apiKey  || DEFAULT_SUGARPIXEL.apiKey).trim();
    const mins    = Math.max(0, Math.min(720, parseInt((payload && payload.mins) ?? 15, 10) || 0));
    let target    = String((payload && payload.target) || 'all').toLowerCase();
    if (!['low', 'high', 'no_data', 'all'].includes(target)) target = 'all';

    if (!topicId || !apiKey) return { ok: false, error: 'Missing SugarPixel Topic ID or API Key.' };

    const res = await httpPostJson(
      'https://nia.sugarpixel.com/functions/v1/publish-remote-snooze',
      { topicId, type: 'snooze', durationMinutes: mins, target },
      8000,
      {
        Authorization: 'Bearer ' + apiKey,
        apikey: apiKey,
        'User-Agent': 'SugarPixelHub/106'
      }
    );

    if (mainWindow && !mainWindow.isDestroyed()) {
      const msg = mins === 0 ? 'SugarPixel unsnoozed' : ('SugarPixel silenced for ' + mins + 'm (' + target + ')');
      mainWindow.webContents.send('toast', msg);
    }
    return { ok: true, mins, target, response: res };
  } catch (err) {
    return { ok: false, error: (err && err.message) || 'SugarPixel request failed' };
  }
});
// === sugarpixel-end ===

// desk-hud-ipc-start
const net = require('net');
const DESK_HUD_HOST = process.env.MACE_DESK_HUD_HOST || '192.168.0.82';
const DESK_HUD_PORT = Number(process.env.MACE_DESK_HUD_PORT || 8787);
const DESK_HUD_RESTART_URL = process.env.MACE_DESK_HUD_RESTART_URL || '';

function probeTcpPort(host, port, timeoutMs = 1500) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (ok, detail) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({ ok, detail });
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true, `Reachable at ${host}:${port}`));
    socket.once('timeout', () => finish(false, `Timeout reaching ${host}:${port}`));
    socket.once('error', (err) => finish(false, `${host}:${port} — ${err.message}`));
    socket.connect(port, host);
  });
}

ipcMain.handle('desk-hud:status', async () => {
  return probeTcpPort(DESK_HUD_HOST, DESK_HUD_PORT, 1500);
});

ipcMain.handle('desk-hud:restart', async () => {
  const serialPort = (process.env.MACE_DESK_HUD_SERIAL_PORT || 'COM8').trim();
  if (serialPort) {
    const safePort = serialPort.replace(/[^A-Za-z0-9_-]/g, '');
    const psCmd = [
      `$p = New-Object System.IO.Ports.SerialPort '${safePort}', 115200;`,
      `$p.ReadTimeout = 500; $p.WriteTimeout = 500;`,
      `$p.Open();`,
      `$p.DtrEnable = $false; $p.RtsEnable = $true; Start-Sleep -Milliseconds 100;`,
      `$p.RtsEnable = $false; Start-Sleep -Milliseconds 50;`,
      `$p.DtrEnable = $true; Start-Sleep -Milliseconds 50; $p.DtrEnable = $false;`,
      `$p.Close(); $p.Dispose()`
    ].join(' ');
    return await new Promise((resolve) => {
      require('child_process').execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psCmd], { timeout: 5000 }, (err) => {
        if (err) {
          resolve({ ok: false, error: `Serial reset failed on ${safePort}: ${err.message}` });
        } else {
          resolve({ ok: true, detail: `Serial reset pulsed on ${safePort}` });
        }
      });
    });
  }
  if (DESK_HUD_RESTART_URL) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const resp = await fetch(DESK_HUD_RESTART_URL, { method: 'POST', signal: controller.signal });
      clearTimeout(timer);
      if (!resp.ok) return { ok: false, error: `Restart endpoint returned HTTP ${resp.status}` };
      return { ok: true, detail: `Restart triggered via ${DESK_HUD_RESTART_URL}` };
    } catch (err) {
      return { ok: false, error: `Restart request failed: ${err.message || err}` };
    }
  }
  const check = await probeTcpPort(DESK_HUD_HOST, DESK_HUD_PORT, 1500);
  if (!check.ok) {
    return { ok: false, error: `Cannot reach ${DESK_HUD_HOST}:${DESK_HUD_PORT} to trigger restart (${check.detail})` };
  }
  return {
    ok: false,
    error: `Set MACE_DESK_HUD_SERIAL_PORT (e.g. COM8) or MACE_DESK_HUD_RESTART_URL to trigger restart`
  };
});
// desk-hud-ipc-end