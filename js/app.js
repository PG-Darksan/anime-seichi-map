/* ==========================================================================
   アニメ・漫画 聖地巡礼マップ（Seichi Atlas）— メインアプリケーション
   ========================================================================== */
(function () {
  "use strict";

  const DATA = window.SEICHI_DATA;
  if (!DATA || !Array.isArray(DATA.SPOTS)) {
    console.error("SEICHI_DATA is not loaded.");
    return;
  }

  const STORAGE_KEYS = {
    theme: "seichi_atlas_theme_v1",
    records: "seichi_atlas_user_records_v1"
  };

  const JAPAN_DEFAULT_VIEW = { center: [36.2, 137.8], zoom: 5 };
  const OVERSEAS_DEFAULT_VIEW = { center: [43.5, 14.0], zoom: 3 };

  const TILE_CONFIGS = {
    osm: {
      url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      darkFilter: false,
      options: {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
      }
    },
    "gsi-pale": {
      url: "https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png",
      darkFilter: false,
      options: {
        attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院 淡色地図</a>',
        maxZoom: 18,
        minZoom: 5
      }
    },
    "osm-dark": {
      url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      darkFilter: true,
      options: {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
      }
    },
    "gsi-photo": {
      url: "https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg",
      darkFilter: false,
      options: {
        attribution: '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院 航空写真</a>',
        maxZoom: 18,
        minZoom: 2
      }
    }
  };

  /* ------------------------------------------------------------------------
     State
     ------------------------------------------------------------------------ */
  const state = {
    search: "",
    media: "all",
    region: "all",
    genre: "all",
    status: "all",
    sort: "popular",
    workFilter: "",
    selectedSpotId: null,
    userLocation: null, // { lat, lng }
    tileKey: "osm",
    worksDirFilter: "all",
    stampbookTab: "visited",
    records: loadRecords()
  };

  const spotById = new Map();
  DATA.SPOTS.forEach((s) => spotById.set(s.id, s));

  let map = null;
  let currentTileLayer = null;
  let clusterLayer = null;
  let routeLayerGroup = null;
  let userLocationMarker = null;
  const markerMap = new Map();
  let toastTimer = null;

  /* ------------------------------------------------------------------------
     DOM References
     ------------------------------------------------------------------------ */
  const els = {
    mapWorkspace: document.getElementById("map-section"),
    headerVisibleCount: document.getElementById("header-visible-count"),
    headerTotalCount: document.getElementById("header-total-count"),
    headerVisitedCount: document.getElementById("header-visited-count"),
    mobileListCount: document.getElementById("mobile-list-count"),
    mobileTabMap: document.getElementById("mobile-tab-map"),
    mobileTabList: document.getElementById("mobile-tab-list"),

    searchInput: document.getElementById("search-input"),
    searchClearBtn: document.getElementById("search-clear-btn"),
    mediaPills: document.getElementById("media-pills"),
    regionFilter: document.getElementById("region-filter"),
    genreFilter: document.getElementById("genre-filter"),
    statusFilter: document.getElementById("status-filter"),
    sortSelect: document.getElementById("sort-select"),
    sortDistanceOption: document.getElementById("sort-distance-option"),
    workChipsWrap: document.getElementById("work-chips-wrap"),

    routeActiveBar: document.getElementById("route-active-bar"),
    routeActiveWork: document.getElementById("route-active-work"),
    routeActiveDesc: document.getElementById("route-active-desc"),
    clearWorkRouteBtn: document.getElementById("clear-work-route-btn"),

    listVisibleCount: document.getElementById("list-visible-count"),
    listWorksCount: document.getElementById("list-works-count"),
    resetFiltersBtn: document.getElementById("reset-filters-btn"),
    spotList: document.getElementById("spot-list"),

    fitJapanBtn: document.getElementById("fit-japan-btn"),
    fitOverseasBtn: document.getElementById("fit-overseas-btn"),
    fitFilteredBtn: document.getElementById("fit-filtered-btn"),
    tileLayerSelect: document.getElementById("tile-layer-select"),
    mapLegend: document.getElementById("map-legend"),

    locateHeaderBtn: document.getElementById("locate-me-header-btn"),
    themeToggleBtn: document.getElementById("theme-toggle-btn"),
    themeIconSun: document.getElementById("theme-icon-sun"),
    themeIconMoon: document.getElementById("theme-icon-moon"),

    detailDrawer: document.getElementById("detail-drawer"),
    detailCloseBtn: document.getElementById("detail-close-btn"),
    detailMetaRow: document.getElementById("detail-meta-row"),
    detailWorkHeading: document.getElementById("detail-work-heading"),
    detailSpotName: document.getElementById("detail-spot-name"),
    detailLocationSub: document.getElementById("detail-location-sub"),
    detailVisitedBtn: document.getElementById("detail-visited-btn"),
    detailWantBtn: document.getElementById("detail-want-btn"),
    detailSceneHeadline: document.getElementById("detail-scene-headline"),
    detailDescription: document.getElementById("detail-description"),
    detailInfoList: document.getElementById("detail-info-list"),
    detailEtiquetteBox: document.getElementById("detail-etiquette-box"),
    detailCoordsText: document.getElementById("detail-coords-text"),
    detailCopyCoordsBtn: document.getElementById("detail-copy-coords-btn"),
    detailGmapsLink: document.getElementById("detail-gmaps-link"),
    detailStreetviewLink: document.getElementById("detail-streetview-link"),
    detailShowWorkRouteBtn: document.getElementById("detail-show-work-route-btn"),
    detailSameWorkWrap: document.getElementById("detail-same-work-wrap"),
    detailSameWorkList: document.getElementById("detail-same-work-list"),
    detailMemoInput: document.getElementById("detail-memo-input"),

    worksGrid: document.getElementById("works-grid"),

    sbVisitedTotal: document.getElementById("sb-visited-total"),
    sbWantTotal: document.getElementById("sb-want-total"),
    sbConquestRate: document.getElementById("sb-conquest-rate"),
    regionProgressList: document.getElementById("region-progress-list"),
    sbTabVisited: document.getElementById("sb-tab-visited"),
    sbTabWant: document.getElementById("sb-tab-want"),
    myStampsList: document.getElementById("my-stamps-list"),
    exportStampsBtn: document.getElementById("export-stamps-btn"),
    importStampsInput: document.getElementById("import-stamps-input"),
    clearStampsBtn: document.getElementById("clear-stamps-btn"),

    toast: document.getElementById("toast")
  };

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add("is-visible");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove("is-visible");
    }, 2600);
  }

  function loadRecords() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.records);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          visited: parsed && typeof parsed.visited === "object" && parsed.visited ? parsed.visited : {},
          want: parsed && typeof parsed.want === "object" && parsed.want ? parsed.want : {},
          memos: parsed && typeof parsed.memos === "object" && parsed.memos ? parsed.memos : {}
        };
      }
    } catch (_) {}
    return { visited: {}, want: {}, memos: {} };
  }

  function saveRecords() {
    try {
      window.localStorage.setItem(STORAGE_KEYS.records, JSON.stringify(state.records));
    } catch (_) {}
  }

  function haversineKm(lat1, lng1, lat2, lng2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function formatDistance(km) {
    if (!Number.isFinite(km)) return "";
    if (km < 1) return `${Math.round(km * 1000)}m`;
    if (km < 100) return `${km.toFixed(1)}km`;
    return `${Math.round(km).toLocaleString("ja-JP")}km`;
  }

  function getSpotDistanceKm(spot) {
    if (!state.userLocation) return null;
    return haversineKm(state.userLocation.lat, state.userLocation.lng, spot.lat, spot.lng);
  }

  function normalizeText(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/[　\s]+/g, " ")
      .trim();
  }

  /* ------------------------------------------------------------------------
     Theme Handling
     ------------------------------------------------------------------------ */
  function initTheme() {
    let saved = "light";
    try {
      const stored = window.localStorage.getItem(STORAGE_KEYS.theme);
      if (stored === "dark" || stored === "light") {
        saved = stored;
      } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
        saved = "dark";
      }
    } catch (_) {}

    applyTheme(saved, false);
  }

  function applyTheme(theme, switchTileAuto) {
    document.documentElement.setAttribute("data-theme", theme);
    const isDark = theme === "dark";
    if (els.themeIconSun) els.themeIconSun.toggleAttribute("hidden", !isDark);
    if (els.themeIconMoon) els.themeIconMoon.toggleAttribute("hidden", isDark);

    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch (_) {}

    if (switchTileAuto && map) {
      const nextTile = isDark ? "osm-dark" : "osm";
      setTileLayer(nextTile);
    }
  }

  /* ------------------------------------------------------------------------
     Map Initialization & Tile Switching
     ------------------------------------------------------------------------ */
  function initMap() {
    const initialTheme = document.documentElement.getAttribute("data-theme");
    state.tileKey = initialTheme === "dark" ? "osm-dark" : "osm";

    map = L.map("seichi-map", {
      center: JAPAN_DEFAULT_VIEW.center,
      zoom: JAPAN_DEFAULT_VIEW.zoom,
      zoomControl: false,
      worldCopyJump: true
    });

    L.control.zoom({ position: "topleft" }).addTo(map);
    setTileLayer(state.tileKey);

    clusterLayer = L.markerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      maxClusterRadius: 46,
      iconCreateFunction: function (cluster) {
        const count = cluster.getChildCount();
        const isLarge = count >= 10;
        const size = isLarge ? 48 : 42;
        return L.divIcon({
          html: `<div class="seichi-cluster-inner">${count}</div>`,
          className: `seichi-cluster ${isLarge ? "seichi-cluster-lg" : ""}`,
          iconSize: L.point(size, size)
        });
      }
    });

    routeLayerGroup = L.layerGroup();

    map.addLayer(clusterLayer);
    map.addLayer(routeLayerGroup);
  }

  function setTileLayer(tileKey) {
    const cfg = TILE_CONFIGS[tileKey] || TILE_CONFIGS.osm;
    state.tileKey = tileKey;
    if (els.tileLayerSelect) {
      els.tileLayerSelect.value = tileKey;
    }
    if (currentTileLayer && map) {
      map.removeLayer(currentTileLayer);
    }
    const mapContainer = map && map.getContainer();
    if (mapContainer) {
      mapContainer.classList.toggle("map-tiles-dark", Boolean(cfg.darkFilter));
    }
    currentTileLayer = L.tileLayer(cfg.url, cfg.options).addTo(map);
  }

  function createSpotPinIcon(spot, orderNumber) {
    const genreInfo = DATA.GENRE_META[spot.genre] || { color: "#c83e2b" };
    const isVisited = Boolean(state.records.visited[spot.id]);
    const isWant = !isVisited && Boolean(state.records.want[spot.id]);
    const isSelected = state.selectedSpotId === spot.id;

    const badgeHtml = isVisited
      ? `<span class="seichi-pin-badge visited" title="巡礼済み">✓</span>`
      : isWant
        ? `<span class="seichi-pin-badge want" title="行きたい">★</span>`
        : "";

    const innerSvg = orderNumber
      ? `<text x="16" y="19.5" text-anchor="middle" fill="#ffffff" font-family="JetBrains Mono, ui-monospace, sans-serif" font-size="13" font-weight="800">${orderNumber}</text>`
      : `<circle cx="16" cy="14.5" r="4.8" fill="#ffffff" fill-opacity="0.95"/>`;

    const svgHtml = `<svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 1C8.3 1 2 7.2 2 14.9C2 25.1 13.7 36.2 15.4 37.8C15.8 38.1 16.2 38.1 16.6 37.8C18.3 36.2 30 25.1 30 14.9C30 7.2 23.7 1 16 1Z" fill="${genreInfo.color}" stroke="#ffffff" stroke-width="2.2"/>
      ${innerSvg}
    </svg>`;

    return L.divIcon({
      className: "seichi-pin-wrap",
      html: `<div class="seichi-pin ${isSelected ? "is-selected" : ""}">${svgHtml}${badgeHtml}</div>`,
      iconSize: [32, 40],
      iconAnchor: [16, 39],
      popupAnchor: [0, -35]
    });
  }

  /* ------------------------------------------------------------------------
     Filtering & Sorting
     ------------------------------------------------------------------------ */
  function getFilteredSpots() {
    const q = normalizeText(state.search);
    const terms = q ? q.split(" ") : [];

    const filtered = DATA.SPOTS.filter((spot) => {
      if (state.workFilter && spot.work !== state.workFilter) return false;

      if (state.media !== "all") {
        const mediaLabel = DATA.MEDIA_META[state.media] ? DATA.MEDIA_META[state.media].label : "";
        const matchPrimary = spot.media === state.media;
        const matchTags = Array.isArray(spot.mediaTags) && spot.mediaTags.includes(mediaLabel);
        if (!matchPrimary && !matchTags) return false;
      }

      if (state.region !== "all") {
        if (state.region === "japan") {
          if (spot.region === "overseas") return false;
        } else if (spot.region !== state.region) {
          return false;
        }
      }

      if (state.genre !== "all" && spot.genre !== state.genre) return false;

      if (state.status !== "all") {
        const visited = Boolean(state.records.visited[spot.id]);
        const want = Boolean(state.records.want[spot.id]);
        if (state.status === "visited" && !visited) return false;
        if (state.status === "want" && !want) return false;
        if (state.status === "unvisited" && visited) return false;
      }

      if (terms.length > 0) {
        const haystack = normalizeText(
          [
            spot.name,
            spot.work,
            spot.workKana,
            spot.prefecture,
            spot.city,
            spot.address,
            spot.access,
            spot.sceneTitle,
            spot.description,
            (spot.tags || []).join(" ")
          ].join(" ")
        );
        for (let i = 0; i < terms.length; i++) {
          if (!haystack.includes(terms[i])) return false;
        }
      }

      return true;
    });

    // Sorting
    if (state.workFilter) {
      filtered.sort((a, b) => (a.routeOrder || 99) - (b.routeOrder || 99));
    } else if (state.sort === "distance" && state.userLocation) {
      filtered.sort((a, b) => (getSpotDistanceKm(a) || 999999) - (getSpotDistanceKm(b) || 999999));
    } else if (state.sort === "north-south") {
      filtered.sort((a, b) => b.lat - a.lat);
    } else if (state.sort === "work") {
      filtered.sort((a, b) => a.work.localeCompare(b.work, "ja") || (a.routeOrder || 1) - (b.routeOrder || 1));
    } else if (state.sort === "year-desc") {
      filtered.sort((a, b) => b.year - a.year || b.popularity - a.popularity);
    } else {
      filtered.sort((a, b) => b.popularity - a.popularity || b.year - a.year);
    }

    return filtered;
  }

  function hasActiveFilters() {
    return Boolean(
      state.search.trim() ||
        state.media !== "all" ||
        state.region !== "all" ||
        state.genre !== "all" ||
        state.status !== "all" ||
        state.workFilter
    );
  }

  /* ------------------------------------------------------------------------
     Render Map Markers, Work Routes & Sidebar List
     ------------------------------------------------------------------------ */
  function renderMapAndList(fitBoundsAfter) {
    const spots = getFilteredSpots();
    const uniqueWorks = new Set(spots.map((s) => s.work));

    // Update counts
    if (els.headerVisibleCount) els.headerVisibleCount.textContent = String(spots.length);
    if (els.headerTotalCount) els.headerTotalCount.textContent = String(DATA.SPOTS.length);
    if (els.listVisibleCount) els.listVisibleCount.textContent = String(spots.length);
    if (els.listWorksCount) els.listWorksCount.textContent = String(uniqueWorks.size);
    if (els.mobileListCount) els.mobileListCount.textContent = String(spots.length);
    if (els.resetFiltersBtn) els.resetFiltersBtn.hidden = !hasActiveFilters();

    // Update Route Active Bar
    if (els.routeActiveBar) {
      if (state.workFilter) {
        els.routeActiveBar.hidden = false;
        els.routeActiveWork.textContent = `作品ルート：${state.workFilter}`;
        els.routeActiveDesc.textContent =
          spots.length > 1
            ? `全 ${spots.length} スポットを巡礼順（①〜${spots.length}）で接続中`
            : `全 ${spots.length} スポットを地図に表示中`;
      } else {
        els.routeActiveBar.hidden = true;
      }
    }

    // Update quick chips & legend active states
    document.querySelectorAll(".work-chip").forEach((chip) => {
      chip.classList.toggle("is-active", chip.dataset.work === state.workFilter);
    });
    document.querySelectorAll(".legend-item").forEach((item) => {
      item.classList.toggle("is-active", item.dataset.genre === state.genre);
    });

    // Clear map layers
    clusterLayer.clearLayers();
    routeLayerGroup.clearLayers();
    markerMap.clear();

    const isRouteMode = Boolean(state.workFilter);
    const routeLatLngs = [];

    spots.forEach((spot, index) => {
      const orderNum = isRouteMode && spots.length > 1 ? index + 1 : null;
      const marker = L.marker([spot.lat, spot.lng], {
        icon: createSpotPinIcon(spot, orderNum),
        title: `${spot.work} — ${spot.name}`
      });

      marker.bindTooltip(
        `<strong>${escapeHtml(spot.work)}</strong><br>${escapeHtml(spot.name)}`,
        { direction: "top", offset: [0, -34], className: "seichi-tooltip" }
      );

      marker.on("click", function () {
        selectSpot(spot.id, { fly: false, openDrawer: true });
      });

      markerMap.set(spot.id, marker);

      if (isRouteMode) {
        routeLayerGroup.addLayer(marker);
        routeLatLngs.push([spot.lat, spot.lng]);
      } else {
        clusterLayer.addLayer(marker);
      }
    });

    // Draw connecting dashed route polyline when viewing a multi-spot work
    if (isRouteMode && routeLatLngs.length >= 2) {
      const polyline = L.polyline(routeLatLngs, {
        color: "#c83e2b",
        weight: 3,
        opacity: 0.85,
        dashArray: "7, 8",
        lineCap: "round"
      });
      routeLayerGroup.addLayer(polyline);
    }

    if (fitBoundsAfter && spots.length > 0) {
      fitToSpots(spots);
    }

    renderSpotList(spots);
  }

  function renderSpotList(spots) {
    if (!els.spotList) return;

    if (spots.length === 0) {
      els.spotList.innerHTML = `
        <div class="empty-state">
          <h3>一致する聖地が見つかりませんでした</h3>
          <p>検索キーワードを短くするか、エリア・ジャンル条件をリセットしてお試しください。</p>
          <button type="button" class="btn btn-primary btn-sm" id="empty-reset-btn">条件をすべてリセット</button>
        </div>
      `;
      const btn = document.getElementById("empty-reset-btn");
      if (btn) btn.addEventListener("click", resetAllFilters);
      return;
    }

    const fragment = document.createDocumentFragment();
    const isRouteMode = Boolean(state.workFilter) && spots.length > 1;

    spots.forEach((spot, idx) => {
      const genreInfo = DATA.GENRE_META[spot.genre] || { label: "", color: "#c83e2b" };
      const isVisited = Boolean(state.records.visited[spot.id]);
      const isWant = !isVisited && Boolean(state.records.want[spot.id]);
      const dist = getSpotDistanceKm(spot);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `spot-card ${state.selectedSpotId === spot.id ? "is-selected" : ""}`;
      btn.dataset.spotId = spot.id;
      btn.setAttribute("role", "listitem");

      const badges = [];
      if (isVisited) badges.push(`<span class="mini-badge mini-badge-visited">✓ 巡礼済</span>`);
      else if (isWant) badges.push(`<span class="mini-badge mini-badge-want">★ 行きたい</span>`);
      if (dist !== null) badges.push(`<span class="mini-badge mini-badge-dist">${escapeHtml(formatDistance(dist))}</span>`);

      const prefix = isRouteMode ? `<span style="font-family:var(--font-mono);color:var(--accent);margin-right:4px;">#${idx + 1}</span>` : "";

      btn.innerHTML = `
        <div class="spot-card-top">
          <span class="spot-work-tag">
            <span class="genre-dot" style="background:${genreInfo.color};"></span>
            <span class="spot-work-name">${escapeHtml(spot.work)}</span>
          </span>
          <span class="spot-card-badges">${badges.join("")}</span>
        </div>
        <h3 class="spot-card-title">${prefix}${escapeHtml(spot.name)}</h3>
        <p class="spot-card-scene">${escapeHtml(spot.sceneTitle)}</p>
        <div class="spot-card-foot">
          <span class="spot-card-loc">${escapeHtml(spot.prefecture)} ${escapeHtml(spot.city)}</span>
          <span class="spot-card-media">${escapeHtml((spot.mediaTags || []).join(" / "))}</span>
        </div>
      `;

      btn.addEventListener("click", () => {
        setMobileView("map");
        selectSpot(spot.id, { fly: true, openDrawer: true });
      });

      fragment.appendChild(btn);
    });

    els.spotList.innerHTML = "";
    els.spotList.appendChild(fragment);
  }

  function fitToSpots(spots) {
    if (!map || !spots || spots.length === 0) return;
    if (spots.length === 1) {
      map.flyTo([spots[0].lat, spots[0].lng], 13, { duration: 0.75 });
      return;
    }
    const bounds = L.latLngBounds(spots.map((s) => [s.lat, s.lng]));
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 13 });
  }

  /* ------------------------------------------------------------------------
     Select Spot & Detail Drawer
     ------------------------------------------------------------------------ */
  function selectSpot(spotId, opts) {
    const spot = spotById.get(spotId);
    if (!spot) return;

    const options = Object.assign({ fly: true, openDrawer: true }, opts);
    state.selectedSpotId = spotId;

    // Highlight card in sidebar
    document.querySelectorAll(".spot-card").forEach((el) => {
      el.classList.toggle("is-selected", el.dataset.spotId === spotId);
    });

    // Update active pin icon
    refreshMarkerIcons();

    if (options.fly && map) {
      const targetZoom = Math.max(map.getZoom(), 13);
      map.flyTo([spot.lat, spot.lng], Math.min(targetZoom, 15), { duration: 0.7 });
      const marker = markerMap.get(spotId);
      if (marker && !state.workFilter && clusterLayer.hasLayer(marker)) {
        clusterLayer.zoomToShowLayer(marker);
      }
    }

    if (options.openDrawer) {
      openDetailDrawer(spot);
    }

    syncUrlParam("spot", spot.id);
  }

  function refreshMarkerIcons() {
    const spots = getFilteredSpots();
    const isRouteMode = Boolean(state.workFilter) && spots.length > 1;
    spots.forEach((s, idx) => {
      const m = markerMap.get(s.id);
      if (m) {
        m.setIcon(createSpotPinIcon(s, isRouteMode ? idx + 1 : null));
      }
    });
  }

  function openDetailDrawer(spot) {
    if (!els.detailDrawer) return;
    const genreInfo = DATA.GENRE_META[spot.genre] || { label: "", color: "#c83e2b" };
    const regionInfo = DATA.REGION_META[spot.region] || { label: "" };
    const dist = getSpotDistanceKm(spot);

    // Meta pills
    els.detailMetaRow.innerHTML = `
      <span class="detail-pill">
        <span class="genre-dot" style="background:${genreInfo.color};"></span>
        ${escapeHtml(genreInfo.label)}
      </span>
      <span class="detail-pill">${escapeHtml((spot.mediaTags || []).join(" · "))}</span>
      <span class="detail-pill">${escapeHtml(String(spot.year))}年〜</span>
      <span class="detail-pill">${escapeHtml(regionInfo.label)}</span>
    `;

    els.detailWorkHeading.textContent = spot.work;
    els.detailSpotName.textContent = spot.name;
    els.detailLocationSub.innerHTML = `
      <span>${escapeHtml(spot.prefecture)} ${escapeHtml(spot.city)}</span>
      ${dist !== null ? `<span class="mini-badge mini-badge-dist">現在地から ${escapeHtml(formatDistance(dist))}</span>` : ""}
    `;

    els.detailSceneHeadline.textContent = spot.sceneTitle;
    els.detailDescription.textContent = spot.description;

    els.detailInfoList.innerHTML = `
      <li class="detail-info-item">
        <span class="detail-info-label">所在地</span>
        <span class="detail-info-val">${escapeHtml(spot.address)}</span>
      </li>
      <li class="detail-info-item">
        <span class="detail-info-label">アクセス</span>
        <span class="detail-info-val">${escapeHtml(spot.access)}</span>
      </li>
      <li class="detail-info-item">
        <span class="detail-info-label">おすすめ時期</span>
        <span class="detail-info-val">${escapeHtml(spot.bestTime)}</span>
      </li>
    `;

    els.detailEtiquetteBox.innerHTML = `
      <strong>聖地巡礼マナーメモ</strong>
      ${escapeHtml(spot.etiquette)}
    `;

    els.detailCoordsText.textContent = `${spot.lat.toFixed(4)}, ${spot.lng.toFixed(4)}`;
    els.detailGmapsLink.href = `https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`;
    els.detailStreetviewLink.href = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${spot.lat},${spot.lng}`;

    // Same work spots
    const siblings = DATA.SPOTS.filter((s) => s.work === spot.work && s.id !== spot.id).sort(
      (a, b) => (a.routeOrder || 99) - (b.routeOrder || 99)
    );

    if (siblings.length > 0) {
      els.detailSameWorkWrap.hidden = false;
      els.detailShowWorkRouteBtn.hidden = false;
      els.detailShowWorkRouteBtn.textContent = `『${spot.work}』全 ${siblings.length + 1} スポットの巡礼ルートを見る`;
      els.detailSameWorkList.innerHTML = "";
      siblings.forEach((sib) => {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "same-work-item";
        item.innerHTML = `
          <div>
            <strong>${escapeHtml(sib.name)}</strong>
            <span>${escapeHtml(sib.prefecture)} ${escapeHtml(sib.city)}</span>
          </div>
          <span style="color:var(--accent);font-weight:700;">移動 →</span>
        `;
        item.addEventListener("click", () => {
          selectSpot(sib.id, { fly: true, openDrawer: true });
        });
        els.detailSameWorkList.appendChild(item);
      });
    } else {
      els.detailSameWorkWrap.hidden = true;
      els.detailShowWorkRouteBtn.hidden = true;
    }

    // Personal memo
    els.detailMemoInput.value = state.records.memos[spot.id] || "";

    updateDetailStampButtons(spot.id);
    els.detailDrawer.classList.add("is-open");
    els.detailDrawer.setAttribute("aria-hidden", "false");
  }

  function closeDetailDrawer() {
    if (!els.detailDrawer) return;
    els.detailDrawer.classList.remove("is-open");
    els.detailDrawer.setAttribute("aria-hidden", "true");
    state.selectedSpotId = null;
    document.querySelectorAll(".spot-card").forEach((el) => el.classList.remove("is-selected"));
    refreshMarkerIcons();
  }

  function updateDetailStampButtons(spotId) {
    const isVisited = Boolean(state.records.visited[spotId]);
    const isWant = Boolean(state.records.want[spotId]);

    els.detailVisitedBtn.classList.toggle("is-visited", isVisited);
    els.detailVisitedBtn.textContent = isVisited ? "✓ 巡礼済み（解除）" : "✓ 巡礼済みにする";

    els.detailWantBtn.classList.toggle("is-want", isWant);
    els.detailWantBtn.textContent = isWant ? "★ 行きたい済（解除）" : "★ 行きたいに追加";
  }

  /* ------------------------------------------------------------------------
     Stamp Book & Regional Progress
     ------------------------------------------------------------------------ */
  function toggleVisited(spotId) {
    const spot = spotById.get(spotId);
    if (!spot) return;

    if (state.records.visited[spotId]) {
      delete state.records.visited[spotId];
      showToast(`「${spot.name}」の巡礼済みスタンプを解除しました`);
    } else {
      state.records.visited[spotId] = new Date().toISOString();
      delete state.records.want[spotId];
      showToast(`「${spot.name}」を巡礼済みに記録しました！`);
    }
    saveRecords();
    updateDetailStampButtons(spotId);
    renderStampBook();
    renderMapAndList(false);
  }

  function toggleWant(spotId) {
    const spot = spotById.get(spotId);
    if (!spot) return;

    if (state.records.want[spotId]) {
      delete state.records.want[spotId];
      showToast(`「${spot.name}」を行きたいリストから外しました`);
    } else {
      state.records.want[spotId] = new Date().toISOString();
      showToast(`「${spot.name}」を行きたいリストに追加しました`);
    }
    saveRecords();
    updateDetailStampButtons(spotId);
    renderStampBook();
    renderMapAndList(false);
  }

  function renderStampBook() {
    const visitedIds = Object.keys(state.records.visited).filter((id) => spotById.has(id));
    const wantIds = Object.keys(state.records.want).filter((id) => spotById.has(id));
    const total = DATA.SPOTS.length;
    const rate = total > 0 ? Math.round((visitedIds.length / total) * 100) : 0;

    if (els.headerVisitedCount) els.headerVisitedCount.textContent = String(visitedIds.length);
    if (els.sbVisitedTotal) els.sbVisitedTotal.textContent = `${visitedIds.length} / ${total}`;
    if (els.sbWantTotal) els.sbWantTotal.textContent = `${wantIds.length}`;
    if (els.sbConquestRate) els.sbConquestRate.textContent = `${rate}%`;

    // Regional progress bars
    if (els.regionProgressList) {
      els.regionProgressList.innerHTML = "";
      Object.keys(DATA.REGION_META).forEach((regionKey) => {
        const meta = DATA.REGION_META[regionKey];
        const regionSpots = DATA.SPOTS.filter((s) => s.region === regionKey);
        const regionVisited = regionSpots.filter((s) => state.records.visited[s.id]).length;
        const pct = regionSpots.length > 0 ? Math.round((regionVisited / regionSpots.length) * 100) : 0;

        const row = document.createElement("div");
        row.className = "region-prog-row";
        row.innerHTML = `
          <div class="region-prog-head">
            <span>${escapeHtml(meta.label)}</span>
            <span>${regionVisited} / ${regionSpots.length} (${pct}%)</span>
          </div>
          <div class="region-prog-track">
            <div class="region-prog-fill" style="width: ${pct}%;"></div>
          </div>
        `;
        els.regionProgressList.appendChild(row);
      });
    }

    // Tab states
    const showingVisited = state.stampbookTab === "visited";
    els.sbTabVisited.className = `btn btn-sm ${showingVisited ? "btn-primary" : "btn-secondary"}`;
    els.sbTabWant.className = `btn btn-sm ${!showingVisited ? "btn-primary" : "btn-secondary"}`;
    els.sbTabVisited.textContent = `巡礼済み（${visitedIds.length}）`;
    els.sbTabWant.textContent = `行きたい（${wantIds.length}）`;

    // List items
    const activeIds = showingVisited ? visitedIds : wantIds;
    if (!els.myStampsList) return;

    if (activeIds.length === 0) {
      els.myStampsList.innerHTML = `
        <div class="empty-state" style="padding: 28px 14px;">
          <h3>${showingVisited ? "まだ巡礼済みスポットがありません" : "行きたいリストは空です"}</h3>
          <p>地図上のピンまたは一覧から聖地を開いて、「${showingVisited ? "巡礼済みにする" : "行きたいに追加"}」を押すとここに記録されます。</p>
        </div>
      `;
      return;
    }

    const frag = document.createDocumentFragment();
    activeIds
      .sort((a, b) => {
        const mapObj = showingVisited ? state.records.visited : state.records.want;
        return String(mapObj[b] || "").localeCompare(String(mapObj[a] || ""));
      })
      .forEach((id) => {
        const spot = spotById.get(id);
        if (!spot) return;
        const memo = state.records.memos[id] || "";
        const item = document.createElement("div");
        item.className = "my-stamp-item";
        item.innerHTML = `
          <div class="my-stamp-info">
            <strong>${escapeHtml(spot.name)}</strong>
            <span>${escapeHtml(spot.work)} · ${escapeHtml(spot.prefecture)} ${escapeHtml(spot.city)}</span>
            ${memo ? `<p class="my-stamp-memo">📝 ${escapeHtml(memo)}</p>` : ""}
          </div>
          <button type="button" class="btn btn-secondary btn-sm">地図で見る</button>
        `;
        item.querySelector("button").addEventListener("click", () => {
          jumpToSpotOnMap(spot.id);
        });
        frag.appendChild(item);
      });

    els.myStampsList.innerHTML = "";
    els.myStampsList.appendChild(frag);
  }

  /* ------------------------------------------------------------------------
     Works Directory Section
     ------------------------------------------------------------------------ */
  function buildWorksDirectory() {
    if (!els.worksGrid) return;

    const grouped = new Map();
    DATA.SPOTS.forEach((spot) => {
      if (!grouped.has(spot.work)) {
        grouped.set(spot.work, {
          work: spot.work,
          year: spot.year,
          media: spot.media,
          mediaTags: new Set(spot.mediaTags || []),
          genre: spot.genre,
          spots: []
        });
      }
      const entry = grouped.get(spot.work);
      entry.spots.push(spot);
      (spot.mediaTags || []).forEach((t) => entry.mediaTags.add(t));
    });

    let works = Array.from(grouped.values()).sort(
      (a, b) => b.spots.length - a.spots.length || a.work.localeCompare(b.work, "ja")
    );

    if (state.worksDirFilter === "multi") {
      works = works.filter((w) => w.spots.length >= 2);
    } else if (state.worksDirFilter === "manga") {
      works = works.filter((w) => w.media === "manga" || w.mediaTags.has("漫画"));
    } else if (state.worksDirFilter === "movie") {
      works = works.filter((w) => w.media === "movie" || w.mediaTags.has("劇場版"));
    }

    const frag = document.createDocumentFragment();
    works.forEach((w) => {
      const genreInfo = DATA.GENRE_META[w.genre] || { label: "", color: "#c83e2b" };
      const prefs = Array.from(new Set(w.spots.map((s) => s.prefecture))).join("・");
      const spotNames = w.spots
        .slice()
        .sort((a, b) => (a.routeOrder || 99) - (b.routeOrder || 99))
        .map((s) => s.name)
        .join(" ／ ");

      const card = document.createElement("article");
      card.className = "work-index-card";
      card.innerHTML = `
        <div>
          <div class="work-index-top">
            <h3 class="work-index-title">${escapeHtml(w.work)}</h3>
            <span class="work-spot-count">${w.spots.length} 聖地</span>
          </div>
          <div class="work-index-meta" style="margin-top: 6px;">
            <span style="display:inline-flex;align-items:center;gap:4px;">
              <span class="genre-dot" style="background:${genreInfo.color};width:7px;height:7px;"></span>
              ${escapeHtml(genreInfo.label)}
            </span>
            <span>·</span>
            <span>${escapeHtml(Array.from(w.mediaTags).join(" / "))}</span>
            <span>·</span>
            <span>${escapeHtml(prefs)}</span>
          </div>
          <p class="work-index-spots" style="margin-top: 8px;">${escapeHtml(spotNames)}</p>
        </div>
        <div class="work-index-actions">
          <span style="font-size:11.5px;color:var(--ink-muted);">${w.spots.length >= 2 ? "ルート表示対応" : "単発スポット"}</span>
          <button type="button" class="btn btn-secondary btn-sm">地図で巡礼する →</button>
        </div>
      `;

      card.querySelector("button").addEventListener("click", () => {
        activateWorkRoute(w.work, true);
      });

      frag.appendChild(card);
    });

    els.worksGrid.innerHTML = "";
    els.worksGrid.appendChild(frag);
  }

  /* ------------------------------------------------------------------------
     Quick Work Chips & Genre Legend
     ------------------------------------------------------------------------ */
  function buildQuickWorkChips() {
    if (!els.workChipsWrap) return;
    const frag = document.createDocumentFragment();
    DATA.FEATURED_WORKS.forEach((workTitle) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "work-chip";
      btn.dataset.work = workTitle;
      btn.textContent = workTitle;
      btn.addEventListener("click", () => {
        if (state.workFilter === workTitle) {
          clearWorkRoute();
        } else {
          activateWorkRoute(workTitle, false);
        }
      });
      frag.appendChild(btn);
    });
    els.workChipsWrap.innerHTML = "";
    els.workChipsWrap.appendChild(frag);
  }

  function buildLegend() {
    if (!els.mapLegend) return;
    const frag = document.createDocumentFragment();
    Object.keys(DATA.GENRE_META).forEach((key) => {
      const meta = DATA.GENRE_META[key];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "legend-item";
      btn.dataset.genre = key;
      btn.innerHTML = `<span class="genre-dot" style="background:${meta.color};"></span>${escapeHtml(meta.label)}`;
      btn.addEventListener("click", () => {
        state.genre = state.genre === key ? "all" : key;
        if (els.genreFilter) els.genreFilter.value = state.genre;
        renderMapAndList(false);
      });
      frag.appendChild(btn);
    });
    els.mapLegend.innerHTML = "";
    els.mapLegend.appendChild(frag);
  }

  /* ------------------------------------------------------------------------
     Work Route Mode & Navigation Helpers
     ------------------------------------------------------------------------ */
  function activateWorkRoute(workTitle, scrollToMap) {
    state.workFilter = workTitle;
    state.search = "";
    state.media = "all";
    state.region = "all";
    state.genre = "all";
    state.status = "all";

    syncFilterInputsFromState();
    setMobileView("map");
    closeDetailDrawer();
    renderMapAndList(true);
    syncUrlParam("work", workTitle);

    if (scrollToMap && els.mapWorkspace) {
      els.mapWorkspace.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    showToast(`『${workTitle}』の聖地ルートを地図に表示しました`);
  }

  function clearWorkRoute() {
    state.workFilter = "";
    renderMapAndList(false);
    syncUrlParam("work", null);
  }

  function jumpToSpotOnMap(spotId) {
    if (state.workFilter) {
      state.workFilter = "";
    }
    state.search = "";
    state.media = "all";
    state.region = "all";
    state.genre = "all";
    state.status = "all";
    syncFilterInputsFromState();
    setMobileView("map");
    renderMapAndList(false);

    if (els.mapWorkspace) {
      els.mapWorkspace.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    setTimeout(() => {
      selectSpot(spotId, { fly: true, openDrawer: true });
    }, 240);
  }

  function resetAllFilters() {
    state.search = "";
    state.media = "all";
    state.region = "all";
    state.genre = "all";
    state.status = "all";
    state.workFilter = "";
    syncFilterInputsFromState();
    renderMapAndList(false);
    syncUrlParam("work", null);
    map.flyTo(JAPAN_DEFAULT_VIEW.center, JAPAN_DEFAULT_VIEW.zoom, { duration: 0.7 });
  }

  function syncFilterInputsFromState() {
    if (els.searchInput) els.searchInput.value = state.search;
    if (els.searchClearBtn) els.searchClearBtn.hidden = !state.search;
    if (els.regionFilter) els.regionFilter.value = state.region;
    if (els.genreFilter) els.genreFilter.value = state.genre;
    if (els.statusFilter) els.statusFilter.value = state.status;
    document.querySelectorAll(".media-pill").forEach((pill) => {
      pill.classList.toggle("is-active", pill.dataset.media === state.media);
    });
  }

  function setMobileView(mode) {
    const isList = mode === "list";
    if (els.mapWorkspace) {
      els.mapWorkspace.classList.toggle("is-mobile-list", isList);
    }
    if (els.mobileTabMap) {
      els.mobileTabMap.classList.toggle("is-active", !isList);
      els.mobileTabMap.setAttribute("aria-selected", String(!isList));
    }
    if (els.mobileTabList) {
      els.mobileTabList.classList.toggle("is-active", isList);
      els.mobileTabList.setAttribute("aria-selected", String(isList));
    }
    if (!isList && map) {
      setTimeout(() => map.invalidateSize(), 60);
    }
  }

  function syncUrlParam(key, value) {
    try {
      const url = new URL(window.location.href);
      if (value) {
        url.searchParams.set(key, value);
        if (key === "work") url.searchParams.delete("spot");
      } else {
        url.searchParams.delete(key);
      }
      window.history.replaceState({}, "", url.toString());
    } catch (_) {}
  }

  /* ------------------------------------------------------------------------
     Geolocation ("Near Me")
     ------------------------------------------------------------------------ */
  function locateUser() {
    if (!navigator.geolocation) {
      showToast("お使いのブラウザでは位置情報機能が利用できません");
      return;
    }

    showToast("現在地を取得しています…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        state.userLocation = { lat, lng };

        if (userLocationMarker) {
          map.removeLayer(userLocationMarker);
        }
        userLocationMarker = L.circleMarker([lat, lng], {
          radius: 9,
          fillColor: "#2563eb",
          color: "#ffffff",
          weight: 3,
          opacity: 1,
          fillOpacity: 0.92
        })
          .addTo(map)
          .bindPopup("<strong>現在地</strong><br>近い聖地順に並び替えました");

        if (els.sortDistanceOption) {
          els.sortDistanceOption.disabled = false;
        }
        state.sort = "distance";
        if (els.sortSelect) els.sortSelect.value = "distance";

        renderMapAndList(false);
        map.flyTo([lat, lng], 10, { duration: 0.85 });
        showToast("現在地から近い聖地順に並び替えました！");
      },
      () => {
        showToast("位置情報の取得が許可されませんでした");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  }

  /* ------------------------------------------------------------------------
     Export / Import Stamp Book JSON
     ------------------------------------------------------------------------ */
  function exportRecordsJson() {
    const payload = {
      app: "anime-seichi-map",
      exportedAt: new Date().toISOString(),
      records: state.records
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const today = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `seichi-stampbook-${today}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("巡礼記録をJSONファイルに書き出しました");
  }

  function importRecordsJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const rec = parsed && parsed.records ? parsed.records : parsed;
        if (!rec || typeof rec !== "object") throw new Error("Invalid format");

        state.records = {
          visited: Object.assign({}, state.records.visited, rec.visited || {}),
          want: Object.assign({}, state.records.want, rec.want || {}),
          memos: Object.assign({}, state.records.memos, rec.memos || {})
        };
        saveRecords();
        renderStampBook();
        renderMapAndList(false);
        showToast("巡礼記録を読み込みました！");
      } catch (_) {
        showToast("JSONファイルの形式が正しくありません");
      }
    };
    reader.readAsText(file);
  }

  /* ------------------------------------------------------------------------
     Event Bindings
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // Expose popup action hook safely
    window.__seichiOpenDetail = function (spotId) {
      selectSpot(spotId, { fly: false, openDrawer: true });
    };

    // Search
    if (els.searchInput) {
      els.searchInput.addEventListener("input", () => {
        state.search = els.searchInput.value;
        if (els.searchClearBtn) els.searchClearBtn.hidden = !state.search;
        if (state.workFilter && state.search.trim()) {
          state.workFilter = "";
        }
        renderMapAndList(false);
      });
    }

    if (els.searchClearBtn) {
      els.searchClearBtn.addEventListener("click", () => {
        state.search = "";
        els.searchInput.value = "";
        els.searchClearBtn.hidden = true;
        renderMapAndList(false);
        els.searchInput.focus();
      });
    }

    // Media Pills
    if (els.mediaPills) {
      els.mediaPills.addEventListener("click", (e) => {
        const pill = e.target.closest(".media-pill");
        if (!pill) return;
        state.media = pill.dataset.media || "all";
        document.querySelectorAll(".media-pill").forEach((p) => {
          p.classList.toggle("is-active", p === pill);
        });
        renderMapAndList(false);
      });
    }

    // Region Filter
    if (els.regionFilter) {
      els.regionFilter.addEventListener("change", () => {
        state.region = els.regionFilter.value;
        state.workFilter = "";
        renderMapAndList(false);

        if (state.region === "overseas") {
          map.flyTo(OVERSEAS_DEFAULT_VIEW.center, OVERSEAS_DEFAULT_VIEW.zoom, { duration: 0.8 });
        } else if (state.region === "japan" || state.region === "all") {
          map.flyTo(JAPAN_DEFAULT_VIEW.center, JAPAN_DEFAULT_VIEW.zoom, { duration: 0.7 });
        } else if (DATA.REGION_META[state.region]) {
          const r = DATA.REGION_META[state.region];
          map.flyTo(r.center, r.zoom, { duration: 0.75 });
        }
      });
    }

    // Genre, Status, Sort
    if (els.genreFilter) {
      els.genreFilter.addEventListener("change", () => {
        state.genre = els.genreFilter.value;
        renderMapAndList(false);
      });
    }
    if (els.statusFilter) {
      els.statusFilter.addEventListener("change", () => {
        state.status = els.statusFilter.value;
        renderMapAndList(false);
      });
    }
    if (els.sortSelect) {
      els.sortSelect.addEventListener("change", () => {
        state.sort = els.sortSelect.value;
        renderMapAndList(false);
      });
    }

    if (els.clearWorkRouteBtn) {
      els.clearWorkRouteBtn.addEventListener("click", clearWorkRoute);
    }
    if (els.resetFiltersBtn) {
      els.resetFiltersBtn.addEventListener("click", resetAllFilters);
    }

    // Map Floating Controls
    if (els.fitJapanBtn) {
      els.fitJapanBtn.addEventListener("click", () => {
        map.flyTo(JAPAN_DEFAULT_VIEW.center, JAPAN_DEFAULT_VIEW.zoom, { duration: 0.75 });
      });
    }
    if (els.fitOverseasBtn) {
      els.fitOverseasBtn.addEventListener("click", () => {
        state.region = "overseas";
        state.workFilter = "";
        syncFilterInputsFromState();
        renderMapAndList(false);
        map.flyTo(OVERSEAS_DEFAULT_VIEW.center, OVERSEAS_DEFAULT_VIEW.zoom, { duration: 0.85 });
      });
    }
    if (els.fitFilteredBtn) {
      els.fitFilteredBtn.addEventListener("click", () => {
        const spots = getFilteredSpots();
        if (spots.length > 0) fitToSpots(spots);
      });
    }
    if (els.tileLayerSelect) {
      els.tileLayerSelect.addEventListener("change", () => {
        setTileLayer(els.tileLayerSelect.value);
      });
    }

    // Header Actions
    if (els.locateHeaderBtn) {
      els.locateHeaderBtn.addEventListener("click", locateUser);
    }
    if (els.themeToggleBtn) {
      els.themeToggleBtn.addEventListener("click", () => {
        const current = document.documentElement.getAttribute("data-theme");
        applyTheme(current === "dark" ? "light" : "dark", true);
      });
    }

    // Mobile Tabs
    if (els.mobileTabMap) {
      els.mobileTabMap.addEventListener("click", () => setMobileView("map"));
    }
    if (els.mobileTabList) {
      els.mobileTabList.addEventListener("click", () => setMobileView("list"));
    }

    // Detail Drawer Actions
    if (els.detailCloseBtn) {
      els.detailCloseBtn.addEventListener("click", closeDetailDrawer);
    }
    if (els.detailVisitedBtn) {
      els.detailVisitedBtn.addEventListener("click", () => {
        if (state.selectedSpotId) toggleVisited(state.selectedSpotId);
      });
    }
    if (els.detailWantBtn) {
      els.detailWantBtn.addEventListener("click", () => {
        if (state.selectedSpotId) toggleWant(state.selectedSpotId);
      });
    }
    if (els.detailCopyCoordsBtn) {
      els.detailCopyCoordsBtn.addEventListener("click", () => {
        const spot = spotById.get(state.selectedSpotId);
        if (!spot) return;
        const text = `${spot.lat}, ${spot.lng}`;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => showToast(`座標をコピーしました (${text})`));
        } else {
          showToast(text);
        }
      });
    }
    if (els.detailShowWorkRouteBtn) {
      els.detailShowWorkRouteBtn.addEventListener("click", () => {
        const spot = spotById.get(state.selectedSpotId);
        if (spot) activateWorkRoute(spot.work, false);
      });
    }
    if (els.detailMemoInput) {
      els.detailMemoInput.addEventListener("input", () => {
        if (!state.selectedSpotId) return;
        const val = els.detailMemoInput.value.trim();
        if (val) {
          state.records.memos[state.selectedSpotId] = val;
        } else {
          delete state.records.memos[state.selectedSpotId];
        }
        saveRecords();
        renderStampBook();
      });
    }

    // Works Directory Filters
    document.querySelectorAll(".works-filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.worksDirFilter = btn.dataset.worksFilter || "all";
        document.querySelectorAll(".works-filter-btn").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
          b.classList.toggle("btn-primary", b === btn);
          b.classList.toggle("btn-secondary", b !== btn);
        });
        buildWorksDirectory();
      });
    });

    // Stamp Book Tabs & Export/Import/Clear
    if (els.sbTabVisited) {
      els.sbTabVisited.addEventListener("click", () => {
        state.stampbookTab = "visited";
        renderStampBook();
      });
    }
    if (els.sbTabWant) {
      els.sbTabWant.addEventListener("click", () => {
        state.stampbookTab = "want";
        renderStampBook();
      });
    }
    if (els.exportStampsBtn) {
      els.exportStampsBtn.addEventListener("click", exportRecordsJson);
    }
    if (els.importStampsInput) {
      els.importStampsInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) importRecordsJson(file);
        e.target.value = "";
      });
    }
    if (els.clearStampsBtn) {
      els.clearStampsBtn.addEventListener("click", () => {
        if (!window.confirm("保存されている巡礼済み・行きたい・メモの記録をすべて初期化しますか？")) return;
        state.records = { visited: {}, want: {}, memos: {} };
        saveRecords();
        if (state.selectedSpotId) updateDetailStampButtons(state.selectedSpotId);
        renderStampBook();
        renderMapAndList(false);
        showToast("巡礼記録を初期化しました");
      });
    }

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeDetailDrawer();
      } else if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
        e.preventDefault();
        if (els.searchInput) els.searchInput.focus();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Initial URL Parameters & Boot
     ------------------------------------------------------------------------ */
  function applyInitialUrlParams() {
    try {
      const params = new URLSearchParams(window.location.search);
      const work = params.get("work");
      const spotId = params.get("spot");
      if (work && DATA.SPOTS.some((s) => s.work === work)) {
        activateWorkRoute(work, false);
      } else if (spotId && spotById.has(spotId)) {
        selectSpot(spotId, { fly: true, openDrawer: true });
      }
    } catch (_) {}
  }

  function boot() {
    initTheme();
    initMap();
    buildQuickWorkChips();
    buildLegend();
    buildWorksDirectory();
    renderStampBook();
    bindEvents();
    renderMapAndList(false);
    applyInitialUrlParams();

    if (typeof window.initSeichiVisitorCounter === "function") {
      window.initSeichiVisitorCounter();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
