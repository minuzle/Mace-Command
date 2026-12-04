const { app, BrowserWindow, ipcMain, shell, Notification, net, nativeImage } = require("electron");
const fs = require("fs");
const path = require("path");

const DEALS_FEEDS = [
  {
    id: "sd-frontpage",
    name: "Slickdeals Frontpage",
    url: "https://slickdeals.net/newsearch.php?mode=frontpage&searcharea=deals&searchin=first&rss=1"
  },
  {
    id: "sd-popular",
    name: "Slickdeals Popular",
    url: "https://slickdeals.net/newsearch.php?mode=popdeals&searcharea=deals&searchin=first&rss=1"
  },
  {
    id: "techbargains",
    name: "TechBargains",
    url: "https://www.techbargains.com/rss.xml"
  },
  {
    id: "dealnews",
    name: "DealNews",
    url: "https://www.dealnews.com/?rss=1"
  },
  {
    id: "9to5toys",
    name: "9to5Toys",
    url: "https://9to5toys.com/feed/"
  },
  {
    id: "spoofee",
    name: "Spoofee",
    url: "https://www.spoofee.com/rss.php"
  },
  {
    id: "hip2save",
    name: "Hip2Save",
    url: "https://hip2save.com/feed"
  }];

const DEFAULT_KEYWORDS = ["bambu", "sunlu", "dayton", "apache", "svs", "unifi"];
const ROLLING_LIMIT = 50;

const KNOWN_STORES = [
  "Amazon", "Walmart", "Best Buy", "AliExpress", "Walgreens", "Target",
  "Costco", "Home Depot", "Lowe's", "eBay", "Newegg", "B&H Photo",
  "Micro Center", "Harbor Freight", "Sam's Club", "CVS", "Nike",
  "Zappos", "Uber Eats", "Kohl's", "Macy's", "Dell", "Lenovo",
  "Apple", "Samsung", "REI", "Woot", "Adorama", "Parts Express"
];

let storePath = "";
let quickViewWin = null;
let cachedDealsState = {
  updatedAt: null,
  viewMode: "grid",
  keywords: [...DEFAULT_KEYWORDS],
  alertKeywords: ["bambu", "sunlu", "dayton"],
  feeds: {},
  seenUrls: []
};

function getFetchFn() {
  return (net && typeof net.fetch === "function") ? net.fetch.bind(net) : fetch;
}

function getMaceIcon() {
  const candidates = [
    path.join(__dirname, "..", "..", "assets", "icon.ico"),
    path.join(process.resourcesPath || __dirname, "assets", "icon.ico"),
    path.join(app.getAppPath(), "assets", "icon.ico"),
    path.join(__dirname, "..", "..", "assets", "icon.png")
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const img = nativeImage.createFromPath(p);
        if (!img.isEmpty()) return img;
      }
    } catch (_) {}
  }
  return undefined;
}

function getStorePath() {
  if (!storePath) {
    storePath = path.join(app.getPath("userData"), "house-o-deals.json");
  }
  return storePath;
}

function loadPersistedState() {
  try {
    const p = getStorePath();
    if (!fs.existsSync(p)) return;
    const parsed = JSON.parse(fs.readFileSync(p, "utf8"));
    if (parsed && typeof parsed === "object") {
      cachedDealsState = {
        updatedAt: parsed.updatedAt || null,
        viewMode: ["grid", "list", "simple"].includes(parsed.viewMode) ? parsed.viewMode : "grid",
        keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [...DEFAULT_KEYWORDS],
        alertKeywords: Array.isArray(parsed.alertKeywords) ? parsed.alertKeywords : [],
        feeds: (() => { const f = parsed.feeds && typeof parsed.feeds === "object" ? { ...parsed.feeds } : {}; delete f.dealsofamerica; return f; })(),
        seenUrls: Array.isArray(parsed.seenUrls) ? parsed.seenUrls.slice(-600) : []
      };
    }
  } catch (_) {}
}

function savePersistedState() {
  try {
    fs.writeFileSync(getStorePath(), JSON.stringify(cachedDealsState, null, 2), "utf8");
  } catch (_) {}
}

function decodeDealEntities(str = "") {
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim();
}

function normalizeHttpUrl(rawUrl) {
  if (typeof rawUrl !== "string") return "";
  let s = decodeDealEntities(rawUrl).trim();
  if (!s) return "";
  if (s.startsWith("//")) s = "https:" + s;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {}
  return "";
}

function isSafeHttpUrl(rawUrl) {
  return Boolean(normalizeHttpUrl(rawUrl));
}

function extractImageUrl(block) {
  const decodedBlock = decodeDealEntities(block);
  const patterns = [
    /<media:(?:content|thumbnail)[^>]+url=["']([^"']+)["']/i,
    /<enclosure[^>]+url=["']([^"']+)["']/i,
    /<img[^>]+(?:data-src|data-lazy-src|data-original|src)=["']([^"']+)["']/i
  ];
  for (const re of patterns) {
    const m = decodedBlock.match(re);
    if (m && m[1]) {
      const url = normalizeHttpUrl(m[1]);
      if (url && !/1x1|pixel|spacer|feedburner|gravatar/i.test(url)) {
        return url;
      }
    }
  }
  return "";
}

function extractSnippet(block) {
  const descMatch = block.match(/<(?:content:encoded|description|content|summary)[^>]*>([\s\S]*?)<\/(?:content:encoded|description|content|summary)>/i);
  if (!descMatch) return "";
  const clean = decodeDealEntities(descMatch[1])
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > 260 ? clean.slice(0, 257) + "..." : clean;
}

function detectStore(title, rawBlock) {
  const combined = `${title} ${decodeDealEntities(rawBlock).replace(/<[^>]+>/g, " ")}`;
  const atMatch = title.match(/\bat\s+([A-Za-z0-9&'.\-\s]{2,28})$/i);
  if (atMatch) return atMatch[1].trim();

  for (const store of KNOWN_STORES) {
    const escaped = store.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${escaped}\\b`, "i").test(combined)) {
      return store;
    }
  }
  return "Other";
}

function extractPriceBadge(title) {
  const pct = title.match(/(\d{1,3}%\s*off|\$\d[\d,]*(?:\.\d{2})?\s*off)/i);
  if (pct) return pct[1];
  const dollar = title.match(/(\$\d[\d,]*(?:\.\d{2})?)/);
  if (dollar) return dollar[1];
  if (/\bfree\b/i.test(title)) return "FREE";
  return "";
}

function detectExpired(title, rawBlock = "") {
  const txt = `${title} ${decodeDealEntities(rawBlock).replace(/<[^>]+>/g, " ")}`;
  return /(\[expired\]|\bexpired\b|\bdeal\s+has\s+expired\b|\bdead\s+deal\b)/i.test(txt);
}

function parseDealsRSS(xmlText) {
  const items = [];
  const blockRegex = /<(?:item|entry)\b[^>]*>([\s\S]*?)<\/(?:item|entry)>/gi;
  let match;

  while ((match = blockRegex.exec(xmlText)) !== null && items.length < ROLLING_LIMIT) {
    const block = match[1];
    const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const linkTagMatch = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const linkHrefMatch = block.match(/<link[^>]+href=["']([^"']+)["']/i);
    const pubDateMatch = block.match(/<(?:pubDate|published|updated)[^>]*>([\s\S]*?)<\/(?:pubDate|published|updated)>/i);

    const rawLink = (linkTagMatch && linkTagMatch[1].trim()) ? linkTagMatch[1] : (linkHrefMatch ? linkHrefMatch[1] : "");
    if (titleMatch && rawLink) {
      const title = decodeDealEntities(titleMatch[1]);
      const url = normalizeHttpUrl(rawLink);
      const pubDate = pubDateMatch ? decodeDealEntities(pubDateMatch[1]) : "";
      if (title && url) {
        items.push({
          title,
          url,
          pubDate,
          image: extractImageUrl(block),
          snippet: extractSnippet(block),
          store: detectStore(title, block),
          priceBadge: extractPriceBadge(title),
          expired: detectExpired(title, block),
          discoveredAt: Date.now()
        });
      }
    }
  }
  return items;
}

function broadcastToWindows(channel, payload) {
  for (const win of BrowserWindow.getAllWindows()) {
    if (win && !win.isDestroyed() && win.webContents) {
      win.webContents.send(channel, payload);
    }
  }
}

function triggerDealAlert(deal, keyword) {
  try {
    if (Notification.isSupported()) {
      const n = new Notification({
        title: `House O' Deals Alert: [${keyword.toUpperCase()}]`,
        body: `${deal.title}${deal.store && deal.store !== "Other" ? " (" + deal.store + ")" : ""}`,
        icon: getMaceIcon()
      });
      n.on("click", () => {
        if (isSafeHttpUrl(deal.url)) shell.openExternal(deal.url);
      });
      n.show();
    }
  } catch (_) {}
  broadcastToWindows("deals:alert", { deal, keyword });
}

async function fetchOgMeta(url) {
  try {
    const fetchFn = getFetchFn();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetchFn(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml"
      },
      signal: controller.signal
    });
    clearTimeout(timeout);
    if (res.status === 404 || res.status === 410) {
      return { dead: true };
    }
    if (!res.ok) return {};

    // Catch expired deals that silently redirect back to the site homepage
    try {
      const origPath = new URL(url).pathname.replace(/\/+$/, "");
      const finalPath = new URL(res.url || url).pathname.replace(/\/+$/, "");
      if (origPath.length > 1 && finalPath === "") {
        return { dead: true };
      }
    } catch (_) {}

    const html = (await res.text()).slice(0, 75000);
    const headChunk = html.slice(0, 12000);
    if (
      /<title[^>]*>[^<]*(deal not found|page not found|nothing found|404)[^<]*<\/title>/i.test(html) ||
      /\b(deal not found|page not found|oops!?\s*that page can['’]t be found|nothing found)\b/i.test(headChunk)
    ) {
      return { dead: true };
    }
    const imgMatch =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
      html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
    const descMatch =
      html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
    const image = imgMatch ? normalizeHttpUrl(imgMatch[1]) : "";
    const snippet = descMatch ? decodeDealEntities(descMatch[1]).slice(0, 260) : "";
    const expired = /\b(this deal has expired|deal is expired|deal has ended|expired deal)\b/i.test(html.slice(0, 45000)); return { image, snippet, dead: false, expired };
  } catch {
    return {};
  }
}

let hydratingImages = false;
async function hydrateMissingImages() {
  if (hydratingImages) return;
  hydratingImages = true;
  try {
    const targets = [];
    for (const feed of DEALS_FEEDS) {
      const list = cachedDealsState.feeds[feed.id] || [];
      for (const item of list) {
        if (item && !item.image && !item.ogCheckedV4) {
          targets.push({ feedId: feed.id, item });
        }
      }
    }
    if (!targets.length) return;

    let updatedAny = false;
    const deadUrls = new Set();
    let idx = 0;
    const workers = Array.from({ length: Math.min(4, targets.length) }, async () => {
      while (idx < targets.length) {
        const { item } = targets[idx++];
        item.ogCheckedV4 = true;
        const meta = await fetchOgMeta(item.url);
        if (meta.dead) {
          deadUrls.add(item.url);
          updatedAny = true;
          continue;
        }
        if (meta.image) {
          item.image = meta.image;
          updatedAny = true;
        }
        if (meta.expired && !item.expired) { item.expired = true; updatedAny = true; }
        if (meta.snippet && !item.snippet) {
          item.snippet = meta.snippet;
          updatedAny = true;
        }
      }
    });
    await Promise.all(workers);

    if (deadUrls.size > 0) {
      for (const feed of DEALS_FEEDS) {
        if (Array.isArray(cachedDealsState.feeds[feed.id])) {
          cachedDealsState.feeds[feed.id] = cachedDealsState.feeds[feed.id].filter((d) => d && !deadUrls.has(d.url));
        }
      }
    }

    if (updatedAny) {
      savePersistedState();
      broadcastToWindows("deals:updated", getPublicState());
    }
  } finally {
    hydratingImages = false;
  }
}

function updateCachedImageForUrl(dealUrl, imageUrl) {
  const cleanImg = normalizeHttpUrl(imageUrl);
  if (!cleanImg) return;
  let changed = false;
  for (const feed of DEALS_FEEDS) {
    const list = cachedDealsState.feeds[feed.id] || [];
    for (const item of list) {
      if (item && item.url === dealUrl && !item.image) {
        item.image = cleanImg;
        changed = true;
      }
    }
  }
  if (changed) {
    savePersistedState();
    broadcastToWindows("deals:updated", getPublicState());
  }
}

function openDealQuickViewWindow(deal) {
  const safeUrl = normalizeHttpUrl(deal && deal.url);
  if (!safeUrl) return { ok: false, error: "Invalid deal URL" };

  let initialHost = "";
  try { initialHost = new URL(safeUrl).hostname.replace(/^www\./i, "").toLowerCase(); } catch (_) {}

  if (quickViewWin && !quickViewWin.isDestroyed()) {
    quickViewWin.setTitle((deal.title ? deal.title.slice(0, 80) + " — " : "") + "Quick View");
    quickViewWin.loadURL(safeUrl).catch(() => {});
    if (quickViewWin.isMinimized()) quickViewWin.restore();
    quickViewWin.show();
    quickViewWin.focus();
    return { ok: true };
  }

  quickViewWin = new BrowserWindow({
    width: 960,
    height: 680,
    minWidth: 640,
    minHeight: 460,
    autoHideMenuBar: true,
    backgroundColor: "#141322",
    icon: getMaceIcon(),
    title: (deal.title ? deal.title.slice(0, 80) + " — " : "") + "Quick View",
    webPreferences: {
      partition: "persist:house-o-deals-qv",
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  // Opening a deal link in a new window launches Chrome and closes Quick View
  quickViewWin.webContents.setWindowOpenHandler(({ url }) => {
    const ext = normalizeHttpUrl(url);
    if (ext) {
      shell.openExternal(ext);
      if (quickViewWin && !quickViewWin.isDestroyed()) {
        quickViewWin.close();
      }
    }
    return { action: "deny" };
  });

  // Clicking an outbound retailer link directly in Quick View also opens Chrome and closes Quick View
  quickViewWin.webContents.on("will-navigate", (event, targetUrl) => {
    const ext = normalizeHttpUrl(targetUrl);
    if (!ext || !initialHost) return;
    try {
      const nextHost = new URL(ext).hostname.replace(/^www\./i, "").toLowerCase();
      if (nextHost && nextHost !== initialHost && !nextHost.endsWith("." + initialHost)) {
        event.preventDefault();
        shell.openExternal(ext);
        if (quickViewWin && !quickViewWin.isDestroyed()) {
          quickViewWin.close();
        }
      }
    } catch (_) {}
  });

  quickViewWin.webContents.on("did-finish-load", async () => {
    try {
      if (!quickViewWin || quickViewWin.isDestroyed()) return;
      const ogImg = await quickViewWin.webContents.executeJavaScript(
        'document.querySelector("meta[property=\'og:image\']")?.content || document.querySelector("meta[name=\'twitter:image\']")?.content || ""',
        true
      );
      if (ogImg) updateCachedImageForUrl(safeUrl, ogImg);
    } catch (_) {}
  });

  quickViewWin.on("closed", () => {
    quickViewWin = null;
  });

  quickViewWin.loadURL(safeUrl).catch(() => {});
  return { ok: true };
}

let inFlightDealsRefresh = null;
async function refreshHouseODeals() {
  if (inFlightDealsRefresh) return inFlightDealsRefresh;
  inFlightDealsRefresh = _refreshHouseODealsImpl().finally(() => {
    inFlightDealsRefresh = null;
  });
  return inFlightDealsRefresh;
}

async function _refreshHouseODealsImpl() {
  const fetchFn = getFetchFn();
  const hadPriorData = cachedDealsState.seenUrls.length > 0;
  const seenSet = new Set(cachedDealsState.seenUrls);
  const alertKws = (cachedDealsState.alertKeywords || []).map((k) => String(k).toLowerCase()).filter(Boolean);
  const nextFeeds = {};
  const newlyAlerted = [];

  await Promise.all(DEALS_FEEDS.map(async (feed) => {
    const prevList = Array.isArray(cachedDealsState.feeds[feed.id]) ? cachedDealsState.feeds[feed.id] : [];
    const prevByUrl = new Map(prevList.map((x) => [x.url, x]));
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      const res = await fetchFn(feed.url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
          "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8"
        },
        signal: controller.signal
      });
      clearTimeout(timeout);

      if (!res.ok) {
        nextFeeds[feed.id] = prevList;
        return;
      }

      const xml = await res.text();
      const incoming = parseDealsRSS(xml);
      const merged = [];
      const urlSet = new Set();

      for (const item of incoming) {
        if (urlSet.has(item.url)) continue;
        urlSet.add(item.url);

        const prev = prevByUrl.get(item.url);
        if (prev) {
          if (!item.image && prev.image) item.image = prev.image;
          if (!item.snippet && prev.snippet) item.snippet = prev.snippet;
          if (prev.expired) item.expired = true;
          if (prev.ogCheckedV4) item.ogCheckedV4 = true;
        }
        merged.push(item);

        if (!seenSet.has(item.url)) {
          seenSet.add(item.url);
          if (hadPriorData && alertKws.length > 0) {
            const lower = item.title.toLowerCase();
            const hit = alertKws.find((kw) => lower.includes(kw));
            if (hit) newlyAlerted.push({ deal: item, keyword: hit });
          }
        }
      }

      for (const oldItem of prevList) {
        if (merged.length >= ROLLING_LIMIT) break;
        if (!oldItem || !oldItem.url || urlSet.has(oldItem.url)) continue;
        urlSet.add(oldItem.url);
        merged.push(oldItem);
      }

      nextFeeds[feed.id] = merged.slice(0, ROLLING_LIMIT);
    } catch {
      nextFeeds[feed.id] = prevList;
    }
  }));

  cachedDealsState = {
    ...cachedDealsState,
    updatedAt: new Date().toISOString(),
    feeds: nextFeeds,
    seenUrls: Array.from(seenSet).slice(-700)
  };

  savePersistedState();
  broadcastToWindows("deals:updated", getPublicState());
  newlyAlerted.slice(0, 3).forEach(({ deal, keyword }) => triggerDealAlert(deal, keyword));

  hydrateMissingImages().catch(() => {});

  return getPublicState();
}

function getPublicState() {
  return {
    updatedAt: cachedDealsState.updatedAt,
    viewMode: cachedDealsState.viewMode,
    keywords: cachedDealsState.keywords,
    alertKeywords: cachedDealsState.alertKeywords,
    feeds: cachedDealsState.feeds,
    feedMeta: DEALS_FEEDS.map((f) => ({ id: f.id, name: f.name }))
  };
}

function registerHouseODealsHandlers() {
  loadPersistedState();

  ipcMain.handle("deals:getState", async () => {
    if (!cachedDealsState.updatedAt) {
      return refreshHouseODeals();
    }
    return getPublicState();
  });

  ipcMain.handle("deals:refresh", async () => {
    return refreshHouseODeals();
  });

  ipcMain.handle("deals:savePrefs", async (_event, partial) => {
    if (partial && typeof partial === "object") {
      if (["grid", "list", "simple"].includes(partial.viewMode)) {
        cachedDealsState.viewMode = partial.viewMode;
      }
      if (Array.isArray(partial.keywords)) {
        cachedDealsState.keywords = partial.keywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean);
      }
      if (Array.isArray(partial.alertKeywords)) {
        cachedDealsState.alertKeywords = partial.alertKeywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean);
      }
      savePersistedState();
      broadcastToWindows("deals:updated", getPublicState());
    }
    return getPublicState();
  });

  ipcMain.handle("deals:openExternal", async (_event, rawUrl) => {
    const safe = normalizeHttpUrl(rawUrl);
    if (!safe) return { ok: false, error: "Blocked non-http(s) URL" };
    await shell.openExternal(safe);
    return { ok: true };
  });

  ipcMain.handle("deals:quickView", async (_event, deal) => {
    return openDealQuickViewWindow(deal);
  });
}

module.exports = {
  DEALS_FEEDS,
  refreshHouseODeals,
  registerHouseODealsHandlers
};