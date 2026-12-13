'use strict';

const http = require('http');
const https = require('https');
const net = require('net');
const tls = require('tls');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');
const { spawn } = require('child_process');

function resolveFfmpegBin() {
  if (process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH)) return process.env.FFMPEG_PATH;
  if (process.platform === 'win32') {
    try {
      const staticBin = require(path.join(__dirname, '..', 'node_modules', 'ffmpeg-static'));
      if (staticBin && fs.existsSync(staticBin)) return staticBin;
    } catch (_) {}
    const fallback = path.join(__dirname, '..', 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');
    if (fs.existsSync(fallback)) return fallback;
  }
  return 'ffmpeg';
}

let mqtt = null;
try { mqtt = require('mqtt'); } catch (_) {}

const PORT = Number(process.env.PORT || 3740);
const HOST = process.env.HOST || '0.0.0.0';
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', 'docker-data'));
const PUBLIC_DIR = path.join(__dirname, 'public');
const CONFIG_PATH = path.join(DATA_DIR, 'config.json');
const KEY_PATH = path.join(DATA_DIR, '.secret.key');
const ENV_PIN = String(process.env.MACE_PIN || '').trim();

fs.mkdirSync(DATA_DIR, { recursive: true });

// ==========================================
// Secret Encryption (AES-256-GCM)
// ==========================================
function loadMasterKey() {
  if (process.env.MACE_SECRET_KEY) {
    return crypto.createHash('sha256').update(process.env.MACE_SECRET_KEY).digest();
  }
  if (fs.existsSync(KEY_PATH)) {
    const raw = fs.readFileSync(KEY_PATH, 'utf8').trim();
    if (/^[0-9a-f]{64}$/i.test(raw)) return Buffer.from(raw, 'hex');
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(KEY_PATH, key.toString('hex'), { mode: 0o600 });
  return key;
}

const MASTER_KEY = loadMasterKey();

function encryptSecret(plain) {
  const str = String(plain || '');
  if (!str) return '';
  if (str.startsWith('gcm:')) return str;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', MASTER_KEY, iv);
  const enc = Buffer.concat([cipher.update(str, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return 'gcm:' + Buffer.concat([iv, tag, enc]).toString('base64');
}

function decryptSecret(val) {
  const str = String(val || '');
  if (!str) return '';
  if (str.startsWith('enc:')) return ''; // Windows DPAPI secret cannot be decrypted in Linux
  if (!str.startsWith('gcm:')) return str;
  try {
    const raw = Buffer.from(str.slice(4), 'base64');
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const data = raw.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', MASTER_KEY, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch (_) {
    return '';
  }
}

// ==========================================
// Config Store
// ==========================================
const DEFAULT_SERVICES = [
  { id: 'network', name: 'UniFi Network', url: '', enabled: true },
  { id: 'protect', name: 'UniFi Protect', url: '', enabled: true },
  { id: 'unraid', name: 'unRAID', url: '', enabled: true },
  { id: 'plex', name: 'Plex', url: '', enabled: true },
  { id: 'seerr', name: 'Seerr', url: '', enabled: true },
  { id: 'tautulli', name: 'Tautulli', url: '', enabled: true },
  { id: 'sabnzbd', name: 'SABnzbd', url: '', enabled: true },
  { id: 'sonarr', name: 'Sonarr', url: '', enabled: true },
  { id: 'radarr', name: 'Radarr', url: '', enabled: true },
  { id: 'pihole', name: 'Pi-hole', url: '', enabled: true },
  { id: 'nightscout', name: 'Nightscout', url: '', enabled: false }
];

function defaultConfig() {
  return {
    services: DEFAULT_SERVICES.map((s) => ({ ...s })),
    apiKeys: {},
    bambuPrinters: [],
    pinHash: ''
  };
}

function loadConfig() {
  let raw = {};
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    }
  } catch (err) {
    console.error('[Config] Failed to read config.json:', err.message);
  }
  const base = defaultConfig();
  const byId = new Map(base.services.map((s) => [s.id, { ...s }]));
  if (Array.isArray(raw.services)) {
    for (const s of raw.services) {
      if (!s || !s.id) continue;
      const prev = byId.get(s.id) || { id: String(s.id), name: String(s.name || s.id), url: '', enabled: true };
      byId.set(s.id, {
        id: String(s.id),
        name: String(s.name || prev.name),
        url: String(s.url || '').trim(),
        enabled: s.enabled !== false
      });
    }
  }
  const apiKeys = {};
  if (raw.apiKeys && typeof raw.apiKeys === 'object') {
    for (const [k, v] of Object.entries(raw.apiKeys)) {
      apiKeys[k] = decryptSecret(v);
    }
  }
  const bambuPrinters = Array.isArray(raw.bambuPrinters)
    ? raw.bambuPrinters.map((p, i) => ({
        id: String(p.id || p.serial || `bambu-${i + 1}`),
        name: String(p.name || `Printer ${i + 1}`),
        ip: String(p.ip || p.host || '').trim(),
        serial: String(p.serial || '').trim(),
        accessCode: decryptSecret(p.accessCode || p.password || '')
      }))
    : [];

  return {
    services: Array.from(byId.values()),
    apiKeys,
    bambuPrinters,
    pinHash: String(raw.pinHash || '')
  };
}

function saveConfig(cfg) {
  const toDisk = {
    services: cfg.services,
    apiKeys: {},
    bambuPrinters: (cfg.bambuPrinters || []).map((p) => ({
      id: p.id,
      name: p.name,
      ip: p.ip,
      serial: p.serial,
      accessCode: encryptSecret(p.accessCode)
    })),
    pinHash: cfg.pinHash || ''
  };
  for (const [k, v] of Object.entries(cfg.apiKeys || {})) {
    toDisk.apiKeys[k] = encryptSecret(v);
  }
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(toDisk, null, 2), { mode: 0o600 });
}

let config = loadConfig();

function getService(id) {
  return (config.services || []).find((s) => s.id === id && s.enabled !== false && s.url);
}

// ==========================================
// PIN Authentication
// ==========================================
function hashPin(pin) {
  return crypto.createHash('sha256').update('mace-pin:' + String(pin)).digest('hex');
}

function activePinHash() {
  if (ENV_PIN) return hashPin(ENV_PIN);
  return config.pinHash || '';
}

function signSessionToken(pinHash) {
  return crypto.createHmac('sha256', MASTER_KEY).update(pinHash).digest('hex');
}

function parseCookies(req) {
  const out = {};
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function isAuthenticated(req) {
  const ph = activePinHash();
  if (!ph) return true;
  const cookies = parseCookies(req);
  const expected = signSessionToken(ph);
  const got = cookies.mace_session || '';
  if (got.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

// ==========================================
// HTTP Client (Supports Self-Signed LAN HTTPS)
// ==========================================
function httpRequest(urlStr, opts = {}) {
  return new Promise((resolve, reject) => {
    let parsed;
    try { parsed = new URL(urlStr); } catch (e) { return reject(e); }
    const isHttps = parsed.protocol === 'https:';
    const lib = isHttps ? https : http;
    const method = (opts.method || 'GET').toUpperCase();
    const headers = { Accept: 'application/json', ...(opts.headers || {}) };
    let bodyStr = null;
    if (opts.body !== undefined) {
      bodyStr = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
      if (!headers['Content-Type']) headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(bodyStr);
    }

    const req = lib.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || (isHttps ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method,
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

    req.setTimeout(opts.timeoutMs || 5000, () => {
      req.destroy(new Error('Request timeout'));
    });
    req.on('error', reject);
    if (bodyStr !== null) req.write(bodyStr);
    req.end();
  });
}

async function httpGetJson(urlStr, timeoutMs = 4000, headers = {}) {
  const res = await httpRequest(urlStr, { method: 'GET', timeoutMs, headers });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json;
}

// ==========================================
// Pi-hole v6 Session Cache + v5 Fallback
// ==========================================
let piholeSid = { sid: '', expiresAt: 0, base: '' };

async function fetchPiholeStats() {
  const svc = getService('pihole');
  if (!svc) return null;
  const base = svc.url.replace(/\/+$/, '');
  const key = config.apiKeys.pihole || '';

  // Try Pi-hole v6 API first
  try {
    if (key && (!piholeSid.sid || piholeSid.base !== base || Date.now() > piholeSid.expiresAt)) {
      const auth = await httpRequest(`${base}/api/auth`, {
        method: 'POST',
        timeoutMs: 3500,
        body: { password: key }
      });
      const sid = auth.json && auth.json.session && auth.json.session.sid;
      if (sid) piholeSid = { sid, expiresAt: Date.now() + 240000, base };
    }
    const hdrs = piholeSid.sid ? { 'X-FTL-SID': piholeSid.sid } : {};
    const sum = await httpGetJson(`${base}/api/stats/summary`, 3500, hdrs);
    if (sum && sum.queries) {
      return {
        version: 6,
        total: Number(sum.queries.total) || 0,
        blocked: Number(sum.queries.blocked) || 0,
        pct: Number(sum.queries.percent_blocked) || 0,
        domains: Number(sum.gravity && sum.gravity.domains_being_blocked) || 0
      };
    }
  } catch (_) {}

  // Fallback: Pi-hole v5
  try {
    const authQ = key ? `&auth=${encodeURIComponent(key)}` : '';
    const v5 = await httpGetJson(`${base}/admin/api.php?summaryRaw${authQ}`, 3500);
    if (v5 && v5.dns_queries_today !== undefined) {
      return {
        version: 5,
        total: Number(v5.dns_queries_today) || 0,
        blocked: Number(v5.ads_blocked_today) || 0,
        pct: Number(v5.ads_percentage_today) || 0,
        domains: Number(v5.domains_being_blocked) || 0
      };
    }
  } catch (_) {}
  return null;
}

// ==========================================
// Service Pollers
// ==========================================
async function fetchTautulli() {
  const svc = getService('tautulli');
  const key = config.apiKeys.tautulli || '';
  if (!svc || !key) return null;
  const base = svc.url.replace(/\/+$/, '');
  const res = await httpGetJson(`${base}/api/v2?apikey=${encodeURIComponent(key)}&cmd=get_activity`, 4000);
  const data = res && res.response && res.response.data;
  if (!data || typeof data !== 'object') return null;

  const rawSessions = Array.isArray(data.sessions) ? data.sessions : [];
  const active = rawSessions.filter((s) => String((s && s.state) || '').toLowerCase() !== 'stopped');
  const count = active.length;
  const bwKbps = Number(data.total_bandwidth) || 0;
  const transcodes = Number(data.stream_count_transcode) || 0;

  return {
    count,
    bandwidthMbps: Number((bwKbps / 1000).toFixed(1)),
    transcodes,
    sessions: active.map((s) => ({
      user: s.friendly_name || s.user || 'User',
      title: s.grandparent_title ? `${s.grandparent_title} — ${s.title}` : (s.full_title || s.title || 'Unknown'),
      state: String(s.state || 'playing').toLowerCase(),
      progress: Number(s.progress_percent) || 0,
      quality: s.stream_video_full_resolution || s.video_full_resolution || '',
      decision: s.transcode_decision || s.stream_decision || 'direct play',
      player: s.player || s.platform || '',
      bandwidthMbps: Number(((Number(s.bandwidth) || 0) / 1000).toFixed(1))
    }))
  };
}

async function fetchSabnzbd() {
  const svc = getService('sabnzbd');
  const key = config.apiKeys.sabnzbd || '';
  if (!svc || !key) return null;
  const base = svc.url.replace(/\/+$/, '');
  const q = await httpGetJson(`${base}/api?mode=queue&output=json&apikey=${encodeURIComponent(key)}`, 4000);
  const obj = q && q.queue ? q.queue : q;
  if (!obj) return null;
  const rawSpeed = String(obj.speed || '0 B').trim();
  const hasSpeed = rawSpeed && !/^0(\s*\.0+)?\s*(b|kb|mb|gb)?(\/s)?$/i.test(rawSpeed);
  return {
    paused: Boolean(obj.paused),
    speed: hasSpeed ? rawSpeed + (rawSpeed.endsWith('/s') ? '' : '/s') : 'Idle',
    hasSpeed,
    sizeLeft: String(obj.sizeleft || '0 B').trim(),
    timeLeft: String(obj.timeleft || '').trim(),
    slots: (Array.isArray(obj.slots) ? obj.slots : []).slice(0, 5).map((s) => ({
      name: s.filename || 'Item',
      pct: Number(s.percentage) || 0,
      left: s.sizeleft || '',
      eta: s.timeleft || ''
    }))
  };
}

async function fetchArr(id) {
  const svc = getService(id);
  const key = config.apiKeys[id] || '';
  if (!svc || !key) return null;
  const base = svc.url.replace(/\/+$/, '');
  const headers = { 'X-Api-Key': key };
  const [qRes, mRes] = await Promise.allSettled([
    httpGetJson(`${base}/api/v3/queue?pageSize=1`, 4000, headers),
    httpGetJson(`${base}/api/v3/wanted/missing?pageSize=1`, 4000, headers)
  ]);
  return {
    queued: qRes.status === 'fulfilled' ? (Number(qRes.value && qRes.value.totalRecords) || 0) : 0,
    missing: mRes.status === 'fulfilled' ? (Number(mRes.value && mRes.value.totalRecords) || 0) : 0
  };
}

async function fetchPlex() {
  const svc = getService('plex');
  const key = config.apiKeys.plex || '';
  if (!svc || !key) return null;
  const origin = new URL(svc.url).origin;
  const res = await httpGetJson(`${origin}/status/sessions?X-Plex-Token=${encodeURIComponent(key)}`, 4000);
  const size = res && res.MediaContainer && typeof res.MediaContainer.size === 'number' ? res.MediaContainer.size : 0;
  return { streams: size };
}

async function fetchUnifiNetwork() {
  const svc = getService('network');
  const key = config.apiKeys.network || '';
  if (!svc || !key) return null;
  const origin = new URL(svc.url).origin;
  const headers = { 'X-API-KEY': key };
  const res = await httpGetJson(`${origin}/proxy/network/api/s/default/stat/health`, 4000, headers);
  const subs = Array.isArray(res && res.data) ? res.data : [];
  const wlan = subs.find((s) => s.subsystem === 'wlan') || {};
  const lan = subs.find((s) => s.subsystem === 'lan') || {};
  const wan = subs.find((s) => s.subsystem === 'wan') || {};
  const www = subs.find((s) => s.subsystem === 'www') || {};
  return {
    clients: (Number(wlan.num_user) || 0) + (Number(lan.num_user) || 0),
    wifi: Number(wlan.num_user) || 0,
    wired: Number(lan.num_user) || 0,
    wanStatus: String(wan.status || 'unknown').toUpperCase(),
    latencyMs: typeof www.latency === 'number' ? Math.round(www.latency) : null
  };
}

// ==========================================
// Seerr Hub (Pending, Recent, Search, Request)
// ==========================================
const seerrMediaCache = new Map();

async function resolveSeerrMedia(base, headers, mediaType, tmdbId) {
  const key = `${mediaType}:${tmdbId}`;
  const cached = seerrMediaCache.get(key);
  if (cached && Date.now() - cached.ts < 3600000) return cached.val;
  try {
    const info = await httpGetJson(`${base}/api/v1/${mediaType}/${tmdbId}`, 3500, headers);
    const val = {
      title: info.title || info.name || `#${tmdbId}`,
      year: String(info.releaseDate || info.firstAirDate || '').slice(0, 4),
      poster: info.posterPath ? `https://image.tmdb.org/t/p/w185${info.posterPath}` : ''
    };
    seerrMediaCache.set(key, { ts: Date.now(), val });
    return val;
  } catch (_) {
    return { title: `${mediaType.toUpperCase()} #${tmdbId}`, year: '', poster: '' };
  }
}

async function fetchSeerrSummary() {
  const svc = getService('seerr');
  const key = config.apiKeys.seerr || '';
  if (!svc || !key) return null;
  const base = svc.url.replace(/\/+$/, '');
  const headers = { 'X-Api-Key': key };

  const [countRes, pendRes, availRes] = await Promise.allSettled([
    httpGetJson(`${base}/api/v1/request/count`, 4000, headers),
    httpGetJson(`${base}/api/v1/request?take=10&filter=pending&sort=added`, 4000, headers),
    httpGetJson(`${base}/api/v1/media?take=6&filter=available&sort=mediaAdded`, 4000, headers)
  ]);

  const counts = countRes.status === 'fulfilled' && countRes.value ? countRes.value : {};
  const pendRaw = pendRes.status === 'fulfilled' && pendRes.value && Array.isArray(pendRes.value.results) ? pendRes.value.results : [];
  const availRaw = availRes.status === 'fulfilled' && availRes.value && Array.isArray(availRes.value.results) ? availRes.value.results : [];

  const pending = await Promise.all(
    pendRaw.map(async (r) => {
      const m = r.media || {};
      const type = m.mediaType || r.type || 'movie';
      const meta = m.tmdbId ? await resolveSeerrMedia(base, headers, type, m.tmdbId) : { title: 'Request', year: '', poster: '' };
      return {
        id: r.id,
        type,
        is4k: Boolean(r.is4k),
        requestedBy: (r.requestedBy && (r.requestedBy.displayName || r.requestedBy.username || r.requestedBy.email)) || 'User',
        ...meta
      };
    })
  );

  const recent = await Promise.all(
    availRaw.map(async (m) => {
      const type = m.mediaType || 'movie';
      const meta = m.tmdbId ? await resolveSeerrMedia(base, headers, type, m.tmdbId) : { title: 'Media', year: '', poster: '' };
      return { id: m.id, type, is4k: Number(m.status4k) === 5, ...meta };
    })
  );

  return {
    pendingCount: Number(counts.pending) || pending.length,
    processingCount: Number(counts.processing) || 0,
    pending,
    recent
  };
}

async function seerrCreateRequest({ mediaType, mediaId, is4k }) {
  const svc = getService('seerr');
  const key = config.apiKeys.seerr || '';
  if (!svc || !key) throw new Error('Seerr is not configured');
  const base = svc.url.replace(/\/+$/, '');
  const headers = { 'X-Api-Key': key };
  const want4k = Boolean(is4k);

  const payload = { mediaType, mediaId: Number(mediaId), is4k: want4k };

  // Auto-resolve Radarr / Sonarr target server, profile & root folder
  try {
    const endpoint = mediaType === 'tv' ? 'sonarr' : 'radarr';
    const servers = await httpGetJson(`${base}/api/v1/settings/${endpoint}`, 4000, headers);
    if (Array.isArray(servers) && servers.length) {
      let target = servers.find((s) => Boolean(s.is4k) === want4k && s.isDefault)
        || servers.find((s) => Boolean(s.is4k) === want4k)
        || servers.find((s) => s.isDefault)
        || servers[0];
      if (target) {
        payload.serverId = target.id;
        payload.profileId = target.activeProfileId;
        payload.rootFolder = target.activeDirectory;
        if (want4k && !target.is4k) {
          payload.is4k = false;
          try {
            const detail = await httpGetJson(`${base}/api/v1/settings/${endpoint}/${target.id}`, 4000, headers);
            const profs = Array.isArray(detail && detail.profiles) ? detail.profiles : [];
            const p4k = profs.find((p) => /2160|4k|uhd/i.test(String(p.name || '')));
            if (p4k) payload.profileId = p4k.id;
          } catch (_) {}
        }
      }
    }
  } catch (_) {}

  if (mediaType === 'tv') {
    try {
      const info = await httpGetJson(`${base}/api/v1/tv/${mediaId}`, 4000, headers);
      const seasons = Array.isArray(info && info.seasons) ? info.seasons : [];
      const existing = new Set();
      const mediaSeasons = (info && info.mediaInfo && Array.isArray(info.mediaInfo.seasons)) ? info.mediaInfo.seasons : [];
      for (const ms of mediaSeasons) {
        if ((want4k ? ms.status4k : ms.status) >= 2) existing.add(ms.seasonNumber);
      }
      const toReq = seasons
        .map((s) => Number(s.seasonNumber))
        .filter((n) => n > 0 && !existing.has(n));
      payload.seasons = toReq.length ? toReq : 'all';
    } catch (_) {
      payload.seasons = 'all';
    }
  }

  const res = await httpRequest(`${base}/api/v1/request`, { method: 'POST', headers, body: payload, timeoutMs: 8000 });
  if (!res.ok) {
    const msg = (res.json && res.json.message) || `Seerr HTTP ${res.status}`;
    throw new Error(msg);
  }
  return res.json || { ok: true };
}

// ==========================================
// Bambu Lab MQTT Telemetry + Shared MJPEG Camera Hub
// ==========================================
const bambuStates = new Map();
const bambuMqttClients = new Map();

function syncBambuMqtt() {
  for (const [, client] of bambuMqttClients.entries()) {
    try { client.end(true); } catch (_) {}
  }
  bambuMqttClients.clear();
  if (!mqtt) return;

  for (const p of config.bambuPrinters || []) {
    if (!p.ip || !p.accessCode || !p.serial) continue;
    const id = p.id || p.serial;
    try {
      const client = mqtt.connect(`mqtts://${p.ip}:8883`, {
        username: 'bblp',
        password: p.accessCode,
        rejectUnauthorized: false,
        reconnectPeriod: 15000,
        connectTimeout: 8000
      });
      client.on('connect', () => {
        client.subscribe(`device/${p.serial}/report`);
        client.publish(`device/${p.serial}/request`, JSON.stringify({ pushing: { sequence_id: '0', command: 'pushall' } }));
      });
      client.on('message', (_, msg) => {
        try {
          const parsed = JSON.parse(msg.toString('utf8'));
          const pr = parsed && parsed.print;
          if (!pr || typeof pr !== 'object') return;
          const prev = bambuStates.get(id) || {};
          const amsUnits = [];
          if (pr.ams && Array.isArray(pr.ams.ams)) {
            for (const u of pr.ams.ams) {
              amsUnits.push({
                id: Number(u.id),
                humidity: u.humidity_raw !== undefined ? `${u.humidity_raw}%` : (u.humidity ? `Lvl ${u.humidity}/5` : ''),
                trays: (Array.isArray(u.tray) ? u.tray : []).map((t) => ({
                  id: String(t.id),
                  type: t.tray_type || '',
                  color: t.tray_color ? '#' + String(t.tray_color).slice(0, 6) : ''
                }))
              });
            }
          }
          bambuStates.set(id, {
            ...prev,
            online: true,
            updatedAt: Date.now(),
            state: pr.gcode_state || prev.state || 'IDLE',
            percent: pr.mc_percent !== undefined ? Number(pr.mc_percent) : (prev.percent || 0),
            layer: pr.layer_num !== undefined ? Number(pr.layer_num) : (prev.layer || 0),
            totalLayers: pr.total_layer_num !== undefined ? Number(pr.total_layer_num) : (prev.totalLayers || 0),
            remainingMin: pr.mc_remaining_time !== undefined ? Number(pr.mc_remaining_time) : (prev.remainingMin || 0),
            nozzleTemp: pr.nozzle_temper !== undefined ? Math.round(Number(pr.nozzle_temper)) : prev.nozzleTemp,
            nozzleTarget: pr.nozzle_target_temper !== undefined ? Math.round(Number(pr.nozzle_target_temper)) : prev.nozzleTarget,
            bedTemp: pr.bed_temper !== undefined ? Math.round(Number(pr.bed_temper)) : prev.bedTemp,
            bedTarget: pr.bed_target_temper !== undefined ? Math.round(Number(pr.bed_target_temper)) : prev.bedTarget,
            chamberTemp: pr.chamber_temper !== undefined ? Math.round(Number(pr.chamber_temper)) : prev.chamberTemp,
            job: pr.subtask_name || prev.job || '',
            amsUnits: amsUnits.length ? amsUnits : (prev.amsUnits || [])
          });
        } catch (_) {}
      });
      client.on('error', () => {});
      bambuMqttClients.set(id, client);
    } catch (_) {}
  }
}

syncBambuMqtt();

// Shared Bambu Camera MJPEG Hubs
const camHubs = new Map();

function probeTcp(host, port, timeoutMs = 700) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      try { sock.destroy(); } catch (_) {}
      resolve(ok);
    };
    const sock = net.createConnection({ host, port });
    sock.setTimeout(timeoutMs);
    sock.once('connect', () => finish(true));
    sock.once('timeout', () => finish(false));
    sock.once('error', () => finish(false));
  });
}

function buildBambuAuthPacket(accessCode) {
  const buf = Buffer.alloc(80, 0);
  buf.writeUInt32LE(0x40, 0);
  buf.writeUInt32LE(0x3000, 4);
  buf.write('bblp', 16, 32, 'utf8');
  buf.write(String(accessCode || ''), 48, 32, 'utf8');
  return buf;
}

function stopCamHub(id) {
  const hub = camHubs.get(id);
  if (!hub) return;
  camHubs.delete(id);
  try { if (hub.idleTimer) clearTimeout(hub.idleTimer); } catch (_) {}
  try { if (hub.proc) hub.proc.kill('SIGKILL'); } catch (_) {}
  try { if (hub.socket) hub.socket.destroy(); } catch (_) {}
  for (const res of hub.clients) {
    try { res.end(); } catch (_) {}
  }
}

function broadcastJpeg(hub, jpeg) {
  hub.lastFrame = jpeg;
  const header = Buffer.from(`--maceframe\r\nContent-Type: image/jpeg\r\nContent-Length: ${jpeg.length}\r\n\r\n`);
  const tail = Buffer.from('\r\n');
  for (const res of Array.from(hub.clients)) {
    if (res.destroyed || res.writableEnded) {
      hub.clients.delete(res);
      continue;
    }
    try {
      res.write(header);
      res.write(jpeg);
      res.write(tail);
    } catch (_) {
      hub.clients.delete(res);
    }
  }
}

async function attachBambuCamViewer(printer, res) {
  const id = printer.id;
  res.writeHead(200, {
    'Content-Type': 'multipart/x-mixed-replace; boundary=maceframe',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    Pragma: 'no-cache',
    Connection: 'keep-alive'
  });

  let hub = camHubs.get(id);
  if (!hub) {
    hub = { id, clients: new Set(), proc: null, socket: null, lastFrame: null, idleTimer: null };
    camHubs.set(id, hub);

    const hasRtsps = await probeTcp(printer.ip, 322, 700);
    if (hasRtsps) {
      const ffmpegBin = resolveFfmpegBin();
      console.log(`[Bambu Cam] RTSPS ${printer.name} (${printer.ip}:322) via ${ffmpegBin}`);
      const url = `rtsps://bblp:${encodeURIComponent(printer.accessCode)}@${printer.ip}:322/streaming/live/1`;
      const proc = spawn(ffmpegBin, [
        '-hide_banner', '-loglevel', 'error',
        '-rtsp_transport', 'tcp',
        '-fflags', 'nobuffer', '-flags', 'low_delay',
        '-i', url,
        '-an', '-sn', '-dn',
        '-vf', 'format=yuvj420p',
        '-f', 'image2pipe', '-vcodec', 'mjpeg',
        '-strict', '-1', '-q:v', '4', '-r', '8', '-'
      ]);
      hub.proc = proc;
      if (proc.stderr) {
        proc.stderr.on('data', (d) => {
          const msg = d.toString('utf8').trim();
          if (msg) console.error(`[Bambu Cam][${printer.name}] ${msg}`);
        });
      }
      let buf = Buffer.alloc(0);
      const SOI = Buffer.from([0xFF, 0xD8]);
      const EOI = Buffer.from([0xFF, 0xD9]);
      proc.stdout.on('data', (chunk) => {
        buf = Buffer.concat([buf, chunk]);
        while (true) {
          const s = buf.indexOf(SOI);
          if (s === -1) { buf = Buffer.alloc(0); break; }
          const e = buf.indexOf(EOI, s + 2);
          if (e === -1) { if (s > 0) buf = buf.subarray(s); break; }
          const frame = buf.subarray(s, e + 2);
          buf = buf.subarray(e + 2);
          broadcastJpeg(hub, frame);
        }
      });
      proc.on('close', () => stopCamHub(id));
      proc.on('error', (err) => { console.error('[Bambu Cam] ffmpeg spawn error:', err && err.message); stopCamHub(id); });
    } else {
      const sock = tls.connect({ host: printer.ip, port: 6000, rejectUnauthorized: false });
      hub.socket = sock;
      let buf = Buffer.alloc(0);
      let expectedLen = 0;
      sock.on('secureConnect', () => {
        try { sock.write(buildBambuAuthPacket(printer.accessCode)); } catch (_) {}
      });
      sock.on('data', (chunk) => {
        buf = Buffer.concat([buf, chunk]);
        while (true) {
          if (expectedLen === 0) {
            if (buf.length < 16) break;
            const len = buf.readUInt32LE(0);
            if (len <= 0 || len > 5 * 1024 * 1024) { buf = Buffer.alloc(0); break; }
            expectedLen = len;
            buf = buf.subarray(16);
          }
          if (buf.length < expectedLen) break;
          const frame = buf.subarray(0, expectedLen);
          buf = buf.subarray(expectedLen);
          expectedLen = 0;
          if (frame.length > 2 && frame[0] === 0xFF && frame[1] === 0xD8) {
            broadcastJpeg(hub, frame);
          }
        }
      });
      sock.on('error', () => stopCamHub(id));
      sock.on('close', () => stopCamHub(id));
    }
  }

  if (hub.idleTimer) {
    clearTimeout(hub.idleTimer);
    hub.idleTimer = null;
  }
  hub.clients.add(res);
  if (hub.lastFrame) broadcastJpeg(hub, hub.lastFrame);

  res.on('close', () => {
    hub.clients.delete(res);
    if (hub.clients.size === 0) {
      hub.idleTimer = setTimeout(() => {
        if (hub.clients.size === 0) stopCamHub(id);
      }, 2000);
    }
  });
}

// ==========================================
// Helpers & HTTP Server
// ==========================================
function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 2 * 1024 * 1024) { req.destroy(); return reject(new Error('Body too large')); }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {});
      } catch (e) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.css': 'text/css; charset=utf-8'
};

function sanitizeConfigForClient(cfg) {
  const maskedKeys = {};
  for (const [k, v] of Object.entries(cfg.apiKeys || {})) {
    maskedKeys[k] = v ? '********' : '';
  }
  return {
    services: cfg.services,
    apiKeys: maskedKeys,
    hasApiKey: Object.fromEntries(Object.entries(cfg.apiKeys || {}).map(([k, v]) => [k, Boolean(v)])),
    bambuPrinters: (cfg.bambuPrinters || []).map((p) => ({
      id: p.id,
      name: p.name,
      ip: p.ip,
      serial: p.serial,
      hasAccessCode: Boolean(p.accessCode)
    })),
    pinEnabled: Boolean(activePinHash()),
    pinFromEnv: Boolean(ENV_PIN)
  };
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  try {
    // Public health & auth routes
    if (pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, version: '1.16.0', uptimeSec: Math.round(process.uptime()) });
    }

    if (pathname === '/api/auth/status' && req.method === 'GET') {
      const pinEnabled = Boolean(activePinHash());
      return sendJson(res, 200, { pinEnabled, authenticated: isAuthenticated(req) });
    }

    if (pathname === '/api/auth/login' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const ph = activePinHash();
      if (!ph || hashPin(body.pin || '') === ph) {
        const token = ph ? signSessionToken(ph) : '';
        const cookie = `mace_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000`;
        return sendJson(res, 200, { ok: true }, { 'Set-Cookie': cookie });
      }
      return sendJson(res, 401, { ok: false, error: 'Incorrect PIN' });
    }

    if (pathname === '/api/auth/logout' && req.method === 'POST') {
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': 'mace_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' });
    }

    // Protected API routes
    if (pathname.startsWith('/api/')) {
      if (!isAuthenticated(req)) {
        return sendJson(res, 401, { ok: false, error: 'Authentication required' });
      }

      if (pathname === '/api/dashboard' && req.method === 'GET') {
        const [tautulli, sabnzbd, sonarr, radarr, plex, pihole, network, seerr] = await Promise.allSettled([
          fetchTautulli(),
          fetchSabnzbd(),
          fetchArr('sonarr'),
          fetchArr('radarr'),
          fetchPlex(),
          fetchPiholeStats(),
          fetchUnifiNetwork(),
          fetchSeerrSummary()
        ]);

        const printers = (config.bambuPrinters || []).map((p) => {
          const st = bambuStates.get(p.id) || {};
          return {
            id: p.id,
            name: p.name,
            ip: p.ip,
            hasCamera: Boolean(p.ip && p.accessCode),
            mqttAvailable: Boolean(mqtt && p.serial),
            ...st
          };
        });

        return sendJson(res, 200, {
          ok: true,
          timestamp: Date.now(),
          services: config.services.filter((s) => s.enabled !== false && s.url),
          tautulli: tautulli.status === 'fulfilled' ? tautulli.value : null,
          sabnzbd: sabnzbd.status === 'fulfilled' ? sabnzbd.value : null,
          sonarr: sonarr.status === 'fulfilled' ? sonarr.value : null,
          radarr: radarr.status === 'fulfilled' ? radarr.value : null,
          plex: plex.status === 'fulfilled' ? plex.value : null,
          pihole: pihole.status === 'fulfilled' ? pihole.value : null,
          network: network.status === 'fulfilled' ? network.value : null,
          seerr: seerr.status === 'fulfilled' ? seerr.value : null,
          bambuPrinters: printers
        });
      }

      if (pathname === '/api/seerr/search' && req.method === 'GET') {
        const q = (urlObj.searchParams.get('q') || '').trim();
        const svc = getService('seerr');
        const key = config.apiKeys.seerr || '';
        if (!svc || !key) return sendJson(res, 400, { ok: false, error: 'Seerr not configured' });
        if (!q) return sendJson(res, 200, { ok: true, results: [] });
        const base = svc.url.replace(/\/+$/, '');
        const data = await httpGetJson(`${base}/api/v1/search?query=${encodeURIComponent(q)}&page=1`, 6000, { 'X-Api-Key': key });
        const results = (Array.isArray(data && data.results) ? data.results : [])
          .filter((r) => r.mediaType === 'movie' || r.mediaType === 'tv')
          .slice(0, 10)
          .map((r) => ({
            id: r.id,
            mediaType: r.mediaType,
            title: r.title || r.name || 'Untitled',
            year: String(r.releaseDate || r.firstAirDate || '').slice(0, 4),
            poster: r.posterPath ? `https://image.tmdb.org/t/p/w185${r.posterPath}` : '',
            status: (r.mediaInfo && r.mediaInfo.status) || 0,
            status4k: (r.mediaInfo && r.mediaInfo.status4k) || 0
          }));
        return sendJson(res, 200, { ok: true, results });
      }

      if (pathname === '/api/seerr/request' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const out = await seerrCreateRequest(body);
        return sendJson(res, 200, { ok: true, data: out });
      }

      const seerrAct = pathname.match(/^\/api\/seerr\/pending\/(\d+)\/(approve|decline)$/);
      if (seerrAct && req.method === 'POST') {
        const svc = getService('seerr');
        const key = config.apiKeys.seerr || '';
        if (!svc || !key) return sendJson(res, 400, { ok: false, error: 'Seerr not configured' });
        const base = svc.url.replace(/\/+$/, '');
        const r = await httpRequest(`${base}/api/v1/request/${seerrAct[1]}/${seerrAct[2]}`, {
          method: 'POST',
          headers: { 'X-Api-Key': key },
          timeoutMs: 6000
        });
        return sendJson(res, r.ok ? 200 : 500, { ok: r.ok, error: r.ok ? null : `HTTP ${r.status}` });
      }

      if (pathname === '/api/sabnzbd/toggle' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const svc = getService('sabnzbd');
        const key = config.apiKeys.sabnzbd || '';
        if (!svc || !key) return sendJson(res, 400, { ok: false, error: 'SABnzbd not configured' });
        const mode = body.pause ? 'pause' : 'resume';
        const base = svc.url.replace(/\/+$/, '');
        await httpGetJson(`${base}/api?mode=${mode}&output=json&apikey=${encodeURIComponent(key)}`, 4000);
        return sendJson(res, 200, { ok: true });
      }

      const camMatch = pathname.match(/^\/api\/bambu\/camera\/([^/]+)\/stream$/);
      if (camMatch && req.method === 'GET') {
        const id = decodeURIComponent(camMatch[1]);
        const printer = (config.bambuPrinters || []).find((p) => p.id === id || p.name === id);
        if (!printer || !printer.ip || !printer.accessCode) {
          return sendJson(res, 404, { ok: false, error: 'Printer camera not configured' });
        }
        return attachBambuCamViewer(printer, res);
      }

      if (pathname === '/api/config' && req.method === 'GET') {
        return sendJson(res, 200, { ok: true, config: sanitizeConfigForClient(config) });
      }

      if (pathname === '/api/config' && req.method === 'POST') {
        const body = await readJsonBody(req);
        if (Array.isArray(body.services)) {
          config.services = body.services.map((s) => ({
            id: String(s.id),
            name: String(s.name || s.id),
            url: String(s.url || '').trim(),
            enabled: s.enabled !== false
          }));
        }
        if (body.apiKeys && typeof body.apiKeys === 'object') {
          for (const [k, v] of Object.entries(body.apiKeys)) {
            const str = String(v || '').trim();
            if (str === '********') continue; // keep existing secret
            config.apiKeys[k] = str;
          }
        }
        if (Array.isArray(body.bambuPrinters)) {
          const prevById = new Map((config.bambuPrinters || []).map((p) => [p.id, p]));
          config.bambuPrinters = body.bambuPrinters
            .filter((p) => p && (p.name || p.ip))
            .map((p, i) => {
              const id = String(p.id || p.serial || `bambu-${i + 1}`);
              const prev = prevById.get(id);
              const rawCode = String(p.accessCode || '').trim();
              return {
                id,
                name: String(p.name || `Printer ${i + 1}`).trim(),
                ip: String(p.ip || '').trim(),
                serial: String(p.serial || '').trim(),
                accessCode: (!rawCode || rawCode === '********') ? (prev ? prev.accessCode : '') : rawCode
              };
            });
          syncBambuMqtt();
        }
        if (typeof body.newPin === 'string' && !ENV_PIN) {
          const p = body.newPin.trim();
          config.pinHash = p ? hashPin(p) : '';
        }
        saveConfig(config);
        return sendJson(res, 200, { ok: true, config: sanitizeConfigForClient(config) });
      }

      if (pathname === '/api/config/import' && req.method === 'POST') {
        const body = await readJsonBody(req);
        let skippedEncrypted = 0;

        // Supports both Docker config JSON and Electron unifi-config.json
        const srcList = Array.isArray(body.services) ? body.services : (Array.isArray(body.tabs) ? body.tabs : null);
        if (srcList) {
          const byId = new Map(config.services.map((s) => [s.id, { ...s }]));
          for (const item of srcList) {
            if (!item || !item.id || !byId.has(item.id)) continue;
            const cur = byId.get(item.id);
            if (item.url) cur.url = String(item.url).trim();
            if (typeof item.enabled === 'boolean') cur.enabled = item.enabled;
            byId.set(item.id, cur);
          }
          config.services = Array.from(byId.values());
        }
        if (body.apiKeys && typeof body.apiKeys === 'object') {
          for (const [k, v] of Object.entries(body.apiKeys)) {
            const s = String(v || '').trim();
            if (!s) continue;
            if (s.startsWith('enc:')) { skippedEncrypted++; continue; }
            config.apiKeys[k] = s;
          }
        }
        if (Array.isArray(body.bambuPrinters)) {
          config.bambuPrinters = body.bambuPrinters.map((p, i) => {
            let code = String(p.accessCode || p.password || '').trim();
            if (code.startsWith('enc:')) { skippedEncrypted++; code = ''; }
            return {
              id: String(p.id || p.serial || `bambu-${i + 1}`),
              name: String(p.name || `Printer ${i + 1}`),
              ip: String(p.ip || p.host || '').trim(),
              serial: String(p.serial || '').trim(),
              accessCode: code
            };
          });
          syncBambuMqtt();
        }
        saveConfig(config);
        return sendJson(res, 200, { ok: true, skippedEncrypted, config: sanitizeConfigForClient(config) });
      }

      return sendJson(res, 404, { ok: false, error: 'Not found' });
    }

    // Static PWA files
    const rel = pathname === '/' ? '/index.html' : pathname;
    const safePath = path.normalize(path.join(PUBLIC_DIR, rel));
    if (!safePath.startsWith(PUBLIC_DIR) || !fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
      return sendJson(res, 404, { ok: false, error: 'Not found' });
    }
    const ext = path.extname(safePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' || ext === '.js' ? 'no-cache' : 'public, max-age=86400'
    });
    fs.createReadStream(safePath).pipe(res);
  } catch (err) {
    console.error('[HTTP]', pathname, err && err.message);
    if (!res.headersSent) sendJson(res, 500, { ok: false, error: err && err.message ? err.message : 'Server error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[Mace Command Docker v1.16.0] Listening on http://${HOST}:${PORT} | Data: ${DATA_DIR}`);
});

// === docker-sugarpixel-start ===
if (typeof app !== 'undefined' && typeof app.post === 'function') {
  app.post('/api/sugarpixel/snooze', async (req, res) => {
    try {
      const https = require('https');
      const body = req.body || {};
      const mins = Math.max(0, Math.min(720, parseInt(body.mins ?? 15, 10) || 0));
      let target = String(body.target || 'all').toLowerCase();
      if (!['low', 'high', 'no_data', 'all'].includes(target)) target = 'all';
      const saved = (typeof config !== 'undefined' && config && config.sugarPixel) || {};
      const topicId = String(body.topicId || saved.topicId || '0abab948-c278-4cba-8b9d-8f989db4c6dc').trim();
      const apiKey  = String(body.apiKey  || saved.apiKey  || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJxcmJ5cWNhb2VvZWVkZ2tpZGNzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE3NTU0MTMsImV4cCI6MjA3NzMzMTQxM30.aFkwhe0T4jQehkSxv-p7g51ll1KwOC0usqtl9lxEXVQ').trim();
      const payloadStr = JSON.stringify({ topicId, type: 'snooze', durationMinutes: mins, target });

      const spRes = await new Promise((resolve, reject) => {
        const r = https.request({
          hostname: 'nia.sugarpixel.com',
          port: 443,
          path: '/functions/v1/publish-remote-snooze',
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + apiKey,
            apikey: apiKey,
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payloadStr),
            'User-Agent': 'SugarPixelHub/106'
          },
          timeout: 8000
        }, (resp) => {
          let raw = '';
          resp.on('data', (c) => { raw += c.toString('utf8'); });
          resp.on('end', () => {
            try { resolve({ status: resp.statusCode, data: JSON.parse(raw) }); }
            catch (_) { resolve({ status: resp.statusCode, data: raw }); }
          });
        });
        r.on('timeout', () => { r.destroy(); reject(new Error('SugarPixel request timed out')); });
        r.on('error', reject);
        r.write(payloadStr);
        r.end();
      });

      if (spRes.status >= 400) return res.status(502).json({ ok: false, error: 'HTTP ' + spRes.status });
      res.json({ ok: true, mins, target, response: spRes.data });
    } catch (err) {
      res.status(500).json({ ok: false, error: (err && err.message) || 'SugarPixel error' });
    }
  });
}
// === docker-sugarpixel-end ===
