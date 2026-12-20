/* Full Art Hunter · TCG Set ROI Ranking — app logic (vanilla JS, no dependencies) */
(function () {
  "use strict";

  var DATA = window.TCG_ROI_DATA;
  var I18N = window.TCG_I18N;
  if (!DATA || !I18N) return;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var CURRENCIES = {
    USD: { label: "USD $", symbol: "$", decimals: 2 },
    KRW: { label: "KRW ₩", symbol: "₩", decimals: 0 },
    JPY: { label: "JPY ¥", symbol: "¥", decimals: 0 },
    CNY: { label: "CNY ¥", symbol: "¥", decimals: 2 },
    VND: { label: "VND ₫", symbol: "₫", decimals: 0 }
  };
  var CURRENCY_ORDER = ["USD", "KRW", "JPY", "CNY", "VND"];
  var LANG_META = {
    en: { short: "EN", html: "en", cur: "USD" },
    ko: { short: "한국어", html: "ko", cur: "KRW" },
    ja: { short: "日本語", html: "ja", cur: "JPY" },
    zh: { short: "中文", html: "zh-CN", cur: "CNY" },
    vi: { short: "Tiếng Việt", html: "vi", cur: "VND" }
  };
  var SORT_KEYS = ["topChase", "mult", "pack", "chaseBox"];
  var NATURAL_DIR = { topChase: "desc", mult: "desc", pack: "asc", chaseBox: "desc" };
  var STORE_KEY = "tcgSetRoi.v1";

  var state = {
    lang: "en",
    currency: "USD",
    currencyTouched: false,
    fx: {},
    game: "all",
    sort: "topChase",
    dir: "desc",
    open: null,
    theme: "dark"
  };

  // ---------------- derived metrics (pure, computed once) ----------------
  function derive(set) {
    var top = set.chaseCards[0];
    for (var i = 1; i < set.chaseCards.length; i++) {
      var c = set.chaseCards[i];
      if (c.psa10 > top.psa10 || (c.psa10 === top.psa10 && c.raw > top.raw)) top = c;
    }
    var best = set.chaseCards[0];
    for (var j = 1; j < set.chaseCards.length; j++) {
      if (set.chaseCards[j].mult > best.mult) best = set.chaseCards[j];
    }
    return {
      top: top,
      topPsa10: top.psa10,
      topRaw: top.raw,
      mult: top.psa10 / top.raw,
      pack: set.sealed.pack,
      box: set.sealed.box,
      chaseBox: top.psa10 / set.sealed.box,
      chasePack: top.psa10 / set.sealed.pack,
      bestMult: best.mult
    };
  }
  var DERIVED = {};
  var SETS = DATA.sets.map(function (s) {
    DERIVED[s.id] = derive(s);
    return s;
  });

  // ---------------- i18n helpers ----------------
  function t(key) {
    var lang = state.lang;
    var v = I18N[lang] && I18N[lang][key];
    if (v === undefined) v = I18N.en[key];
    return v === undefined ? key : v;
  }
  function tf(key, vars) {
    var s = t(key);
    for (var k in vars) if (Object.prototype.hasOwnProperty.call(vars, k)) s = s.split("{" + k + "}").join(vars[k]);
    return s;
  }

  // ---------------- money ----------------
  function rateOf(cur) {
    if (!cur || cur === "USD") return 1;
    var r = state.fx[cur];
    if (typeof r !== "number" || !isFinite(r) || r <= 0) r = DATA.meta.fx[cur] || 1;
    return r;
  }
  function money(usd) {
    if (!isFinite(usd)) usd = 0;
    var neg = usd < 0;
    var c = CURRENCIES[state.currency];
    var amount = Math.abs(usd) * rateOf(state.currency);
    var out;
    if (c.decimals === 0) {
      out = c.symbol + Math.round(amount + 1e-6).toLocaleString("en-US");
    } else {
      out = c.symbol + amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return (neg ? "-" : "") + out;
  }
  function xMult(v) { return "×" + (Math.round(v * 100) / 100).toFixed(2); }
  function xRatio(v) { return "×" + (Math.round(v * 10) / 10).toFixed(1); }

  // ---------------- persistence ----------------
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        lang: state.lang,
        currency: state.currency,
        currencyTouched: state.currencyTouched,
        fx: state.fx,
        game: state.game,
        sort: state.sort,
        dir: state.dir,
        theme: state.theme
      }));
    } catch (e) { /* storage can be disabled — the page still works */ }
  }
  function load() {
    // defaults from the reference FX snapshot
    for (var i = 0; i < CURRENCY_ORDER.length; i++) {
      var c = CURRENCY_ORDER[i];
      if (c !== "USD") state.fx[c] = DATA.meta.fx[c];
    }
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null"); } catch (e) { saved = null; }
    if (saved && typeof saved === "object") {
      if (I18N[saved.lang]) state.lang = saved.lang;
      if (CURRENCIES[saved.currency]) state.currency = saved.currency;
      state.currencyTouched = !!saved.currencyTouched;
      if (saved.fx && typeof saved.fx === "object") {
        for (var j = 0; j < CURRENCY_ORDER.length; j++) {
          var cc = CURRENCY_ORDER[j];
          if (cc !== "USD" && isFinite(saved.fx[cc]) && saved.fx[cc] > 0) state.fx[cc] = saved.fx[cc];
        }
      }
      if (saved.game === "all" || saved.game === "pokemon" || saved.game === "onepiece") state.game = saved.game;
      if (SORT_KEYS.indexOf(saved.sort) >= 0) { state.sort = saved.sort; state.dir = saved.dir === "asc" ? "asc" : "desc"; }
      if (saved.theme === "light" || saved.theme === "dark") state.theme = saved.theme;
    }
    // language from the URL (?lang=ko) or the browser
    var params;
    try { params = new URLSearchParams(window.location.search); } catch (e) { params = null; }
    var qLang = params && params.get("lang");
    if (qLang && I18N[qLang]) { state.lang = qLang; state.currencyTouched = false; }
    if (!saved && !(qLang && I18N[qLang])) {
      var nav = (navigator.language || "en").toLowerCase();
      var map = { ko: "ko", ja: "ja", zh: "zh", vi: "vi" };
      var short = nav.split("-")[0];
      state.lang = map[short] || "en";
    }
    if (!state.currencyTouched) state.currency = LANG_META[state.lang].cur;
    var qCur = params && params.get("cur");
    if (qCur && CURRENCIES[qCur]) { state.currency = qCur; state.currencyTouched = true; }
  }

  // ---------------- static text ----------------
  function applyStatic() {
    document.documentElement.lang = LANG_META[state.lang].html;
    document.title = t("title");
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute("content", t("desc"));
    var nodes = document.querySelectorAll("[data-i18n]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      el.textContent = t(el.getAttribute("data-i18n"));
    }
    // language picker
    $("lang-btn-label").textContent = LANG_META[state.lang].short;
    var langBtns = document.querySelectorAll("#lang-menu [data-lang]");
    for (var l = 0; l < langBtns.length; l++) {
      var on = langBtns[l].getAttribute("data-lang") === state.lang;
      langBtns[l].setAttribute("aria-selected", on ? "true" : "false");
    }
    var lb = $("lang-btn"), cb = $("currency-btn"), tb = $("theme-toggle"), db = $("sort-dir");
    if (lb) lb.setAttribute("aria-label", t("langLabel"));
    if ($("lang-menu")) $("lang-menu").setAttribute("aria-label", t("langLabel"));
    if (cb) cb.setAttribute("aria-label", t("curLabel"));
    if ($("currency-menu")) $("currency-menu").setAttribute("aria-label", t("curLabel"));
    if (tb) { tb.setAttribute("aria-label", t("themeLabel")); tb.setAttribute("title", t("themeLabel")); }
    if (db) { db.setAttribute("aria-label", t("sortDirLabel")); db.setAttribute("title", t("sortDirLabel")); }
    applyCurrencyChrome();
  }

  function applyCurrencyChrome() {
    $("currency-btn-label").textContent = CURRENCIES[state.currency].label;
    var curBtns = document.querySelectorAll("#currency-menu [data-cur]");
    for (var i = 0; i < curBtns.length; i++) {
      curBtns[i].setAttribute("aria-selected", curBtns[i].getAttribute("data-cur") === state.currency ? "true" : "false");
    }
    var bar = $("fx-bar");
    if (state.currency === "USD") {
      bar.hidden = true;
    } else {
      bar.hidden = false;
      $("fx-rate").value = String(rateOf(state.currency));
      $("fx-code").textContent = state.currency;
      $("fx-rate").setAttribute("aria-label", state.currency + " per 1 USD");
    }
  }

  // ---------------- KPIs ----------------
  function renderKpis() {
    var pk = 0, op = 0, topCardSet = null, topMultSet = null, lowPackSet = null;
    for (var i = 0; i < SETS.length; i++) {
      var s = SETS[i], d = DERIVED[s.id];
      if (s.game === "pokemon") pk++; else op++;
      if (!topCardSet || d.topPsa10 > DERIVED[topCardSet.id].topPsa10) topCardSet = s;
      if (!topMultSet || d.mult > DERIVED[topMultSet.id].mult) topMultSet = s;
      if (!lowPackSet || d.pack < DERIVED[lowPackSet.id].pack) lowPackSet = s;
    }
    $("kpi-sets").textContent = String(SETS.length);
    $("kpi-sets-sub").textContent = tf("kpiSetsSub", { p: pk, o: op });

    var tc = DERIVED[topCardSet.id].top;
    $("kpi-top-chase").textContent = money(DERIVED[topCardSet.id].topPsa10);
    $("kpi-top-chase-sub").textContent = tf("kpiTopChaseSub", { card: tc.name + " #" + tc.no, set: topCardSet.code });

    var tm = DERIVED[topMultSet.id].top;
    $("kpi-top-mult").textContent = xMult(DERIVED[topMultSet.id].mult);
    $("kpi-top-mult-sub").textContent = tf("kpiTopMultSub", { card: tm.name + " #" + tm.no, set: topMultSet.code });

    $("kpi-low-pack").textContent = money(DERIVED[lowPackSet.id].pack);
    $("kpi-low-pack-sub").textContent = tf("kpiLowPackSub", { set: lowPackSet.name });
  }

  // ---------------- list ----------------
  function visibleSets() {
    var out = SETS.filter(function (s) { return state.game === "all" || s.game === state.game; });
    var dir = state.dir === "asc" ? 1 : -1;
    out.sort(function (a, b) {
      var da = DERIVED[a.id], db = DERIVED[b.id];
      var va, vb;
      if (state.sort === "topChase") { va = da.topPsa10; vb = db.topPsa10; }
      else if (state.sort === "mult") { va = da.mult; vb = db.mult; }
      else if (state.sort === "pack") { va = da.pack; vb = db.pack; }
      else { va = da.chaseBox; vb = db.chaseBox; }
      if (va !== vb) return (va - vb) * dir;
      if (da.topPsa10 !== db.topPsa10) return db.topPsa10 - da.topPsa10;
      return a.code < b.code ? -1 : 1;
    });
    return out;
  }

  function releaseYear(s) {
    var m = /(\d{4})/.exec(s.datasetRelease || s.release || "");
    return m ? m[1] : "";
  }

  function srcLine(s) {
    var parts = [];
    var hasGTC = s.chaseCards.some(function (c) { return c.src === "gtc"; });
    parts.push(t(hasGTC ? "detailSrcGTC" : "detailSrc"));
    if (s.sealed.sealedSrc === "jpy") parts.push(t("detailSrcSealedJPY"));
    if (s.sealed.packDerived) parts.push(tf("detailSrcSealedPackDerived", { n: s.sealed.boxPacks }));
    if (s.datasetSource) parts.push(tf("detailSrcDataset", { src: s.datasetSource + " · " + DATA.meta.datasetDate }));
    return parts.join(" ");
  }

  function detailHtml(s, open) {
    var d = DERIVED[s.id];
    var rows = "";
    for (var i = 0; i < s.chaseCards.length; i++) {
      var c = s.chaseCards[i];
      rows +=
        '<div class="chase-row" role="row">' +
          '<span class="cc" role="cell"><span class="cc-no">#' + esc(c.no) + '</span>' +
            '<span class="cc-name">' + esc(c.name) + '</span>' +
            '<span class="rarity r-' + esc(c.rarity) + '">' + esc(c.rarity) + '</span>' +
            '<span class="cc-var">' + esc(c.variant) + '</span></span>' +
          '<span class="chase-cell raw" role="cell" data-label="' + esc(t("colRaw")) + '">' + money(c.raw) + '</span>' +
          '<span class="chase-cell psa9" role="cell" data-label="' + esc(t("colPsa9")) + '">' + money(c.psa9) + '</span>' +
          '<span class="chase-cell psa10" role="cell" data-label="' + esc(t("colPsa10")) + '">' + money(c.psa10) + '</span>' +
          '<span class="chase-cell mult" role="cell" data-label="' + esc(t("colMult")) + '"><span class="mult-badge' + (c.mult >= 5 ? " hot" : "") + '">' + xMult(c.mult) + '</span></span>' +
        '</div>';
    }
    var sealedLine = t("detailBox") + ' <b>' + money(s.sealed.box) + '</b> <span>' + esc(s.sealed.boxLabel) + '</span> · ' +
      t("detailPack") + ' <b>' + money(s.sealed.pack) + '</b>' +
      (s.sealed.packDerived ? ' <span>(' + esc(tf("detailPackDerived", { n: s.sealed.boxPacks })) + ')</span>' : '');

    return '<div class="set-detail" id="detail-' + s.id + '"' + (open ? "" : " hidden") + '>' +
      '<div class="detail-head">' +
        '<h4 class="detail-title">' + esc(t("detailTitle")) + '</h4>' +
        '<span class="detail-sealed">' + sealedLine + '</span>' +
      '</div>' +
      '<div class="chase-table" role="table" aria-label="' + esc(s.name + " — " + t("detailTitle")) + '">' +
        '<div class="chase-row chase-header" role="row">' +
          '<span role="columnheader">' + esc(t("colCard")) + '</span>' +
          '<span class="chase-cell" role="columnheader">' + esc(t("colRaw")) + '</span>' +
          '<span class="chase-cell" role="columnheader">' + esc(t("colPsa9")) + '</span>' +
          '<span class="chase-cell" role="columnheader">' + esc(t("colPsa10")) + '</span>' +
          '<span class="chase-cell" role="columnheader">' + esc(t("colMult")) + '</span>' +
        '</div>' +
        rows +
      '</div>' +
      '<div class="detail-actions">' +
        '<a class="btn-primary" href="' + esc(DATA.meta.calcUrl) + '" target="_blank" rel="noopener">' + esc(t("calcBtn")) + '</a>' +
        '<a class="btn-ghost" href="' + esc(DATA.meta.gumroad.checklist) + '" target="_blank" rel="noopener">' + esc(t("gumChecklistBtn")) + '</a>' +
        '<a class="btn-ghost" href="' + esc(DATA.meta.gumroad.tracker) + '" target="_blank" rel="noopener">' + esc(t("gumTrackerBtn")) + '</a>' +
      '</div>' +
      '<p class="detail-src">' + esc(srcLine(s)) + '</p>' +
    '</div>';
  }

  function renderList() {
    var list = visibleSets();
    var html = "";
    for (var i = 0; i < list.length; i++) {
      var s = list[i], d = DERIVED[s.id], top = d.top;
      var rank = i + 1;
      var open = state.open === s.id;
      var gameLabel = t(s.game === "pokemon" ? "filterPokemon" : "filterOnePiece");
      html +=
        '<article class="set-card' + (open ? " open" : "") + '" data-id="' + esc(s.id) + '" data-game="' + esc(s.game) + '">' +
          '<div class="set-head">' +
            '<span class="rank-badge' + (rank <= 3 ? " rank-" + rank : "") + '" aria-label="' + rank + '">' + rank + '</span>' +
            '<div class="set-body">' +
              '<div class="set-title-line">' +
                '<h3 class="set-name">' + esc(s.name) + '</h3>' +
                '<span class="tag tag-' + esc(s.game) + '">' + esc(gameLabel) + '</span>' +
                '<span class="tag">' + esc(s.code) + '</span>' +
                '<span class="tag">' + esc(s.lang) + '</span>' +
                '<span class="tag">' + esc(releaseYear(s)) + '</span>' +
              '</div>' +
              '<div class="chase-line">' +
                '<span class="chase-label">' + esc(t("topChaseLabel")) + '</span>' +
                '<strong class="chase-card">' + esc(top.name) + '</strong>' +
                '<span class="chase-no">#' + esc(top.no) + '</span>' +
                '<span class="rarity r-' + esc(top.rarity) + '">' + esc(top.rarity) + '</span>' +
              '</div>' +
              '<div class="metrics">' +
                '<div class="metric"><span class="m-label">' + esc(t("topChaseLabel")) + ' · PSA 10</span>' +
                  '<span class="m-value gold">' + money(d.topPsa10) + '</span></div>' +
                '<div class="metric"><span class="m-label">' + esc(t("rawLabel")) + ' → PSA 10</span>' +
                  '<span class="m-value">' + money(d.topRaw) + ' <span class="arrow">→</span> <b class="mult">' + xMult(d.mult) + '</b></span></div>' +
                '<div class="metric"><span class="m-label">' + esc(t("packLabel")) + '</span>' +
                  '<span class="m-value">' + money(d.pack) + '</span></div>' +
                '<div class="metric"><span class="m-label">' + esc(t("chaseBox")) + '</span>' +
                  '<span class="m-value">' + xRatio(d.chaseBox) + '</span></div>' +
              '</div>' +
            '</div>' +
            '<button type="button" class="toggle-btn" data-toggle="' + esc(s.id) + '" aria-expanded="' + (open ? "true" : "false") + '" aria-controls="detail-' + esc(s.id) + '">' +
              '<span>' + esc(t(open ? "hideTop5" : "showTop5")) + '</span>' +
              '<svg viewBox="0 0 12 8" width="10" height="7" aria-hidden="true"><path d="M1 1.5 6 6.5l5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '</button>' +
          '</div>' +
          detailHtml(s, open) +
        '</article>';
    }
    var board = $("leaderboard");
    board.innerHTML = html || ('<div class="empty-state">' + esc(t("emptyState")) + '</div>');
    $("result-count").textContent = tf("countSets", { n: list.length });
  }

  function renderData() {
    renderKpis();
    renderList();
  }

  // ---------------- dropdown menus ----------------
  function closeMenus(except) {
    ["currency", "lang"].forEach(function (name) {
      if (except === name) return;
      var btn = $(name + "-btn"), menu = $(name + "-menu");
      if (btn && menu) { btn.setAttribute("aria-expanded", "false"); menu.hidden = true; }
    });
  }
  function toggleMenu(name) {
    var btn = $(name + "-btn"), menu = $(name + "-menu");
    var willOpen = menu.hidden;
    closeMenus(willOpen ? name : null);
    menu.hidden = !willOpen;
    btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
  }

  // ---------------- state transitions ----------------
  function setLang(lang) {
    if (!I18N[lang] || lang === state.lang) return;
    state.lang = lang;
    if (!state.currencyTouched) state.currency = LANG_META[lang].cur;
    save();
    applyStatic();
    applyCurrencyChrome();
    renderData();
  }
  function setCurrency(cur) {
    if (!CURRENCIES[cur]) return;
    state.currency = cur;
    state.currencyTouched = true;
    save();
    applyCurrencyChrome();
    renderData();
  }
  function setSort(key) {
    state.sort = key;
    state.dir = NATURAL_DIR[key] || "desc";
    save();
    syncSortChrome();
    renderList();
  }
  function syncSortChrome() {
    $("sort-select").value = state.sort;
    $("sort-dir").setAttribute("data-dir", state.dir);
  }
  function toggleOpen(id) {
    state.open = state.open === id ? null : id;
    renderList();
  }
  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", state.theme === "light" ? "#f6f2e9" : "#0b0912");
  }

  // ---------------- wiring ----------------
  function wire() {
    $("currency-btn").addEventListener("click", function (e) { e.stopPropagation(); toggleMenu("currency"); });
    $("lang-btn").addEventListener("click", function (e) { e.stopPropagation(); toggleMenu("lang"); });
    $("currency-menu").addEventListener("click", function (e) {
      var b = e.target.closest("[data-cur]");
      if (!b) return;
      closeMenus();
      setCurrency(b.getAttribute("data-cur"));
    });
    $("lang-menu").addEventListener("click", function (e) {
      var b = e.target.closest("[data-lang]");
      if (!b) return;
      closeMenus();
      setLang(b.getAttribute("data-lang"));
    });
    document.addEventListener("click", function (e) {
      if (!e.target.closest(".currency-picker") && !e.target.closest(".lang-picker")) closeMenus();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { closeMenus(); return; }
      var btn = document.activeElement;
      if (!btn || (btn.id !== "currency-btn" && btn.id !== "lang-btn")) return;
      var wrapId = btn.id === "currency-btn" ? "currency" : "lang";
      var menu = $(wrapId + "-menu");
      if (menu.hidden) return;
      var items = Array.prototype.slice.call(menu.querySelectorAll("button"));
      var idx = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (idx < 0) idx = 0;
        else idx = (idx + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length;
        items[idx].focus();
      }
    });

    $("theme-toggle").addEventListener("click", function () {
      state.theme = state.theme === "dark" ? "light" : "dark";
      applyTheme();
      save();
    });

    $("fx-rate").addEventListener("input", function () {
      var cur = state.currency;
      if (cur === "USD") return;
      var v = parseFloat($("fx-rate").value);
      if (isFinite(v) && v > 0) {
        state.fx[cur] = v;
        save();
        renderKpis();
        renderList();
      }
    });

    $("game-filter").addEventListener("click", function (e) {
      var chip = e.target.closest("[data-game]");
      if (!chip) return;
      state.game = chip.getAttribute("data-game");
      var chips = document.querySelectorAll("#game-filter [data-game]");
      for (var i = 0; i < chips.length; i++) {
        var on = chips[i] === chip;
        chips[i].classList.toggle("active", on);
        chips[i].setAttribute("aria-selected", on ? "true" : "false");
      }
      save();
      renderList();
    });

    $("sort-select").addEventListener("change", function () {
      setSort($("sort-select").value);
    });
    $("sort-dir").addEventListener("click", function () {
      state.dir = state.dir === "asc" ? "desc" : "asc";
      save();
      syncSortChrome();
      renderList();
    });

    $("leaderboard").addEventListener("click", function (e) {
      if (e.target.closest("a")) return;
      var btn = e.target.closest("[data-toggle]");
      if (btn) { toggleOpen(btn.getAttribute("data-toggle")); return; }
      var head = e.target.closest(".set-head");
      if (head) {
        var card = head.closest(".set-card");
        if (card) toggleOpen(card.getAttribute("data-id"));
      }
    });
  }

  // ---------------- boot ----------------
  function init() {
    load();
    applyTheme();
    applyStatic();
    wire();
    syncSortChrome();
    var chips = document.querySelectorAll("#game-filter [data-game]");
    for (var i = 0; i < chips.length; i++) {
      var on = chips[i].getAttribute("data-game") === state.game;
      chips[i].classList.toggle("active", on);
      chips[i].setAttribute("aria-selected", on ? "true" : "false");
    }
    renderData();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
