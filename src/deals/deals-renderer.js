(() => {
  const FEEDS = [
    { id: "trending", name: "Slickdeal's Trending" },
    { id: "frontpage", name: "Slickdeal's Frontpage" },
    { id: "popular", name: "Slickdeal's Popular" }
  ];

  const state = {
    activeFeedId: "trending",
    matchedOnly: false,
    searchQuery: "",
    keywords: ["bambu", "sunlu", "dayton", "apache", "svs", "unifi"],
    feeds: {},
    updatedAt: null,
    loading: false
  };

  const els = {
    updated: document.getElementById("hod-updated"),
    search: document.getElementById("hod-search"),
    matchedOnly: document.getElementById("hod-matched-only"),
    refreshBtn: document.getElementById("hod-refresh-btn"),
    feedTabs: document.getElementById("hod-feed-tabs"),
    keywordsBar: document.getElementById("hod-keywords-bar"),
    list: document.getElementById("hod-list")
  };

  if (!els.list || !window.maceDeals) return;

  function findMatchedKeyword(title, keywords) {
    const lower = String(title || "").toLowerCase();
    return (keywords || []).find((kw) => kw && lower.includes(String(kw).toLowerCase())) || null;
  }

  function renderKeywords() {
    if (!els.keywordsBar) return;
    els.keywordsBar.textContent = "";
    state.keywords.forEach((kw) => {
      const chip = document.createElement("span");
      chip.className = "hod-kw-chip";
      chip.textContent = `★ ${kw}`;
      els.keywordsBar.appendChild(chip);
    });
  }

  function renderFeedTabs() {
    if (!els.feedTabs) return;
    els.feedTabs.textContent = "";
    FEEDS.forEach((feed) => {
      const count = (state.feeds[feed.id] || []).length;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `hod-feed-tab${state.activeFeedId === feed.id ? " is-active" : ""}`;
      btn.textContent = `${feed.name} (${count})`;
      btn.addEventListener("click", () => {
        state.activeFeedId = feed.id;
        renderFeedTabs();
        renderDeals();
      });
      els.feedTabs.appendChild(btn);
    });
  }

  function renderDeals() {
    els.list.textContent = "";
    const rawItems = state.feeds[state.activeFeedId] || [];
    const q = state.searchQuery.trim().toLowerCase();

    const enriched = rawItems
      .map((item) => ({
        ...item,
        matchedKeyword: findMatchedKeyword(item.title, state.keywords)
      }))
      .filter((item) => {
        if (state.matchedOnly && !item.matchedKeyword) return false;
        if (q && !item.title.toLowerCase().includes(q)) return false;
        return true;
      });

    if (enriched.length === 0) {
      const empty = document.createElement("div");
      empty.className = "hod-empty";
      empty.textContent = state.loading ? "Loading Slickdeals RSS feeds..." : "No matching deals in this view.";
      els.list.appendChild(empty);
      return;
    }

    enriched.forEach((deal) => {
      const card = document.createElement("article");
      card.className = `hod-card${deal.matchedKeyword ? " is-hit" : ""}`;

      const left = document.createElement("div");
      left.className = "hod-card-main";

      if (deal.matchedKeyword) {
        const badge = document.createElement("span");
        badge.className = "hod-badge";
        badge.textContent = `★ [${String(deal.matchedKeyword).toUpperCase()}]`;
        left.appendChild(badge);
      }

      const titleBtn = document.createElement("button");
      titleBtn.type = "button";
      titleBtn.className = "hod-title-btn";
      titleBtn.textContent = deal.title;
      titleBtn.addEventListener("click", () => window.maceDeals.openExternal(deal.url));
      left.appendChild(titleBtn);

      if (deal.pubDate) {
        const meta = document.createElement("div");
        meta.className = "hod-meta";
        meta.textContent = deal.pubDate;
        left.appendChild(meta);
      }

      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "hod-open-btn";
      openBtn.textContent = "Open in Browser";
      openBtn.addEventListener("click", () => window.maceDeals.openExternal(deal.url));

      card.appendChild(left);
      card.appendChild(openBtn);
      els.list.appendChild(card);
    });
  }

  function applyState(nextState) {
    if (!nextState) return;
    state.feeds = nextState.feeds || {};
    state.updatedAt = nextState.updatedAt || null;
    if (Array.isArray(nextState.keywords) && nextState.keywords.length > 0) {
      state.keywords = nextState.keywords;
    }
    if (els.updated) {
      els.updated.textContent = state.updatedAt
        ? `Last updated: ${new Date(state.updatedAt).toLocaleTimeString()}`
        : "Not synced yet";
    }
    renderKeywords();
    renderFeedTabs();
    renderDeals();
  }

  async function loadInitial() {
    state.loading = true;
    renderDeals();
    const initial = await window.maceDeals.getState();
    state.loading = false;
    applyState(initial);
  }

  async function handleRefresh() {
    if (els.refreshBtn) els.refreshBtn.disabled = true;
    state.loading = true;
    renderDeals();
    try {
      const refreshed = await window.maceDeals.refresh();
      applyState(refreshed);
    } finally {
      state.loading = false;
      if (els.refreshBtn) els.refreshBtn.disabled = false;
      renderDeals();
    }
  }

  if (els.search) {
    els.search.addEventListener("input", (e) => {
      state.searchQuery = e.target.value || "";
      renderDeals();
    });
  }

  if (els.matchedOnly) {
    els.matchedOnly.addEventListener("change", (e) => {
      state.matchedOnly = Boolean(e.target.checked);
      renderDeals();
    });
  }

  if (els.refreshBtn) {
    els.refreshBtn.addEventListener("click", handleRefresh);
  }

  loadInitial();
})();
