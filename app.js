/* Full Art Hunter · TCG Set ROI Ranking — app logic (vanilla JS, no dependencies)
 * Style 1 · Minimal White Editorial — leaderboard + sticky / accordion Top 5 chase panel. */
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
  var GAMES = ["all", "pokemon", "onepiece", "nba", "soccer", "nfl", "tennis"];
  var GAME_FILTER_KEY = {
    pokemon: "filterPokemon", onepiece: "filterOnePiece", nba: "filterNBA",
    soccer: "filterSoccer", nfl: "filterNFL", tennis: "filterTennis"
  };
  var GAME_DOT = { pokemon: "pk", onepiece: "op", nba: "nb", soccer: "sc", nfl: "nf", tennis: "tn" };
  var NATURAL_DIR = { topChase: "desc", mult: "desc", pack: "asc", chaseBox: "desc" };
  var STORE_KEY = "tcgSetRoi.v1";
  var DESKTOP_QUERY = "(min-width: 1240px)";

  var state = {
    lang: "en",
    currency: "USD",
    currencyTouched: false,
    fx: {},
    game: "all",
    sort: "topChase",
    dir: "desc",
    open: null
  };

  function isDesktop() {
    try { return window.matchMedia(DESKTOP_QUERY).matches; } catch (e) { return window.innerWidth >= 1240; }
  }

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
  var SET_BY_ID = {};
  SETS.forEach(function (s) { SET_BY_ID[s.id] = s; });

  // Top 5 chase cards ordered by PSA 10 value (stable on ties, keeps data order)
  function rankedChase(s) {
    return s.chaseCards.slice().sort(function (a, b) { return b.psa10 - a.psa10; });
  }

  function cardSrc(set, card) {
    return "/cards/webp/" + set.id + "__" + String(card.img || card.no).replace(/\//g, "-") + ".webp";
  }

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
  function multBadge(v, extra) {
    return '<span class="mb' + (v >= 5 ? " hot" : "") + (extra ? " " + extra : "") + '">' + xMult(v) + '</span>';
  }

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
        dir: state.dir
      }));
    } catch (e) { /* storage can be disabled — the page still works */ }
  }
  function load() {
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
      if (GAMES.indexOf(saved.game) >= 0) state.game = saved.game;
      if (SORT_KEYS.indexOf(saved.sort) >= 0) { state.sort = saved.sort; state.dir = saved.dir === "asc" ? "asc" : "desc"; }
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
    $("lang-btn-label").textContent = LANG_META[state.lang].short;
    var langBtns = document.querySelectorAll("#lang-menu [data-lang]");
    for (var l = 0; l < langBtns.length; l++) {
      langBtns[l].setAttribute("aria-selected", langBtns[l].getAttribute("data-lang") === state.lang ? "true" : "false");
    }
    var lb = $("lang-btn"), cb = $("currency-btn"), db = $("sort-dir");
    if (lb) lb.setAttribute("aria-label", t("langLabel"));
    if ($("lang-menu")) $("lang-menu").setAttribute("aria-label", t("langLabel"));
    if (cb) cb.setAttribute("aria-label", t("curLabel"));
    if ($("currency-menu")) $("currency-menu").setAttribute("aria-label", t("curLabel"));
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
    var pk = 0, op = 0, sp = 0, topCardSet = null, topMultSet = null, lowPackSet = null;
    for (var i = 0; i < SETS.length; i++) {
      var s = SETS[i], d = DERIVED[s.id];
      if (s.game === "pokemon") pk++;
      else if (s.game === "onepiece") op++;
      else sp++;
      if (!topCardSet || d.topPsa10 > DERIVED[topCardSet.id].topPsa10) topCardSet = s;
      if (!topMultSet || d.mult > DERIVED[topMultSet.id].mult) topMultSet = s;
      if (!lowPackSet || d.pack < DERIVED[lowPackSet.id].pack) lowPackSet = s;
    }
    $("kpi-sets").textContent = String(SETS.length);
    $("kpi-sets-sub").textContent = tf("kpiSetsSub", { p: pk, o: op, s: sp });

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
    var hasSCP = s.chaseCards.some(function (c) { return c.src === "scp"; });
    parts.push(t(hasSCP ? "detailSrcSCP" : (hasGTC ? "detailSrcGTC" : "detailSrc")));
    if (s.sealed.sealedSrc === "jpy") parts.push(t("detailSrcSealedJPY"));
    if (s.sealed.packDerived) parts.push(tf("detailSrcSealedPackDerived", { n: s.sealed.boxPacks }));
    if (s.datasetSource) parts.push(tf("detailSrcDataset", { src: s.datasetSource + " · " + DATA.meta.datasetDate }));
    return parts.join(" ");
  }

  // Full Top-5 chase panel content (used in the desktop sticky panel and the mobile inline drawer)
  function detailHtml(s) {
    var cards = rankedChase(s);
    var top = cards[0];
    var list = "";
    for (var i = 1; i < cards.length; i++) {
      var c = cards[i];
      list +=
        '<div class="trow">' +
          '<img src="' + cardSrc(s, c) + '" alt="' + esc(c.name + " " + c.no) + '" width="30" height="41" loading="lazy" decoding="async">' +
          '<div class="tinfo">' +
            '<div class="tnameline"><span class="trank">' + (i + 1) + '</span><b>' + esc(c.name) + '</b></div>' +
            '<div class="tsub">#' + esc(c.no) + ' · ' + esc(c.rarity) + ' · ' + esc(c.variant) + '</div>' +
          '</div>' +
          '<div class="tvals">' +
            '<div class="tpsa">' + money(c.psa10) + '</div>' +
            '<div class="traw">' + esc(t("rawLabel")) + ' ' + money(c.raw) + multBadge(c.mult) + '</div>' +
          '</div>' +
        '</div>';
    }
    var sealedLine =
      '<div class="psealed">' + esc(t("detailBox")) + ' <b>' + money(s.sealed.box) + '</b> <span>' + esc(s.sealed.boxLabel) + '</span> · ' +
      esc(t("detailPack")) + ' <b>' + money(s.sealed.pack) + '</b>' +
      (s.sealed.packDerived ? ' <span>(' + esc(tf("detailPackDerived", { n: s.sealed.boxPacks })) + ')</span>' : '') +
      '</div>';

    return '<div class="pover">' + esc(t("detailTitle")) + ' · ' + esc(s.code) + '</div>' +
      '<div class="ptitle"><h3>' + esc(s.name) + '</h3><span class="pcode">' + esc(s.code) + '</span><span class="pcode">' + esc(s.lang) + '</span></div>' +
      sealedLine +
      '<div class="phero">' +
        '<div class="big"><img src="' + cardSrc(s, top) + '" alt="' + esc(top.name + " " + top.no) + '" width="118" height="160" loading="lazy" decoding="async"></div>' +
        '<div class="hinfo">' +
          '<div>' +
            '<span class="rkpill">' + esc(tf("rankPill", { n: 1 })) + '</span>' +
            '<div class="hname">' + esc(top.name) + '</div>' +
            '<div class="hsub">#' + esc(top.no) + ' · ' + esc(top.rarity) + ' · ' + esc(top.variant) + '</div>' +
          '</div>' +
          '<div>' +
            '<div class="hpsalab">' + esc(t("psa10Label")) + '</div>' +
            '<div class="hpsa">' + money(top.psa10) + '</div>' +
            '<div class="hrow">' + esc(t("rawLabel")) + ' <b>' + money(top.raw) + '</b><span class="sep">·</span>' + multBadge(top.mult) + '</div>' +
            '<div class="hrow">' + esc(t("psa9Label")) + ' <b>' + money(top.psa9) + '</b></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="tlist">' + list + '</div>' +
      '<div class="pacts">' +
        '<a class="btn dark" href="' + esc(DATA.meta.calcUrl) + '" target="_blank" rel="noopener">' + esc(t("calcBtn")) + '</a>' +
        '<a class="btn ghost" href="' + esc(DATA.meta.gumroad.checklist) + '" target="_blank" rel="noopener">' + esc(t("gumChecklistBtn")) + '</a>' +
        '<a class="btn ghost" href="' + esc(DATA.meta.gumroad.tracker) + '" target="_blank" rel="noopener">' + esc(t("gumTrackerBtn")) + '</a>' +
      '</div>' +
      '<p class="psrc">' + esc(srcLine(s)) + '</p>';
  }

  function rowHtml(s, rank, open, eager) {
    var d = DERIVED[s.id], top = d.top;
    var gameLabel = t(GAME_FILTER_KEY[s.game] || "filterPokemon");
    var alt = top.name + " " + top.no;
    return '<div class="row-wrap' + (open ? " open" : "") + '" data-id="' + esc(s.id) + '" data-game="' + esc(s.game) + '">' +
      '<div class="row" data-id="' + esc(s.id) + '">' +
        '<span class="rk">' + (rank < 10 ? "0" + rank : String(rank)) + '</span>' +
        '<span class="thumb"><img src="' + cardSrc(s, top) + '" alt="' + esc(alt) + '" width="34" height="46" loading="' + (eager ? "eager" : "lazy") + '" decoding="async"></span>' +
        '<span class="setblk">' +
          '<span class="setline"><b class="setname">' + esc(s.name) + '</b><span class="codepill">' + esc(s.code) + '</span><span class="yr">' + esc(releaseYear(s)) + '</span></span>' +
          '<span class="topline"><span class="gtag"><i class="gd ' + (GAME_DOT[s.game] || "op") + '"></i>' + esc(gameLabel) + '</span><span class="tdot">·</span><span class="tname">' + esc(top.name) + '</span><span class="tno">#' + esc(top.no) + '</span><span class="rar">' + esc(top.rarity) + '</span></span>' +
          '<span class="mrow">' +
            '<span class="m"><i>' + esc(t("psa10Label")) + '</i><b class="psa10v">' + money(d.topPsa10) + '</b></span>' +
            '<span class="m"><i>' + esc(t("colRawMult")) + '</i><span class="rawv">' + money(d.topRaw) + '<span class="arr">→</span>' + multBadge(d.mult) + '</span></span>' +
            '<span class="m"><i>' + esc(t("colPack")) + '</i><b>' + money(d.pack) + '</b></span>' +
            '<span class="m"><i>' + esc(t("colChaseBox")) + '</i><b>' + xRatio(d.chaseBox) + '</b></span>' +
          '</span>' +
        '</span>' +
        '<span class="num psa10">' + money(d.topPsa10) + '</span>' +
        '<span class="num rawcell">' + money(d.topRaw) + '<span class="arr">→</span>' + multBadge(d.mult) + '</span>' +
        '<span class="num pack">' + money(d.pack) + '</span>' +
        '<span class="num cbox">' + xRatio(d.chaseBox) + '</span>' +
        '<button type="button" class="tgl" data-toggle="' + esc(s.id) + '" aria-expanded="' + (open ? "true" : "false") + '" aria-controls="panel drawer-' + esc(s.id) + '" aria-label="' + esc(t(open ? "hideTop5" : "showTop5")) + '" title="' + esc(t(open ? "hideTop5" : "showTop5")) + '">' +
          '<svg viewBox="0 0 12 8" width="10" height="7" aria-hidden="true"><path d="M1 1.5 6 6.5l5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '</button>' +
      '</div>' +
      '<div class="drawer" id="drawer-' + esc(s.id) + '"' + (open ? "" : " hidden") + '>' + (open && !isDesktop() ? detailHtml(s) : "") + '</div>' +
    '</div>';
  }

  function renderList() {
    var list = visibleSets();
    if (state.open && !list.some(function (s) { return s.id === state.open; })) {
      // the open set was filtered out: on desktop fall back to the new top set, on mobile collapse
      state.open = isDesktop() && list.length ? list[0].id : null;
    }
    var html = "";
    for (var i = 0; i < list.length; i++) {
      html += rowHtml(list[i], i + 1, state.open === list[i].id, i === 0);
    }
    $("leaderboard").innerHTML = html || ('<div class="empty-state">' + esc(t("emptyState")) + '</div>');
    $("result-count").textContent = tf(list.length === 1 ? "countSetOne" : "countSets", { n: list.length });
    renderPanel();
  }

  function renderPanel() {
    var panel = $("panel");
    var layout = $("layout");
    var openSet = state.open ? SET_BY_ID[state.open] : null;
    if (openSet && isDesktop()) {
      panel.innerHTML = detailHtml(openSet);
      panel.hidden = false;
      panel.setAttribute("aria-label", openSet.name + " — " + t("detailTitle"));
    } else {
      panel.innerHTML = "";
      panel.hidden = true;
    }
    layout.classList.toggle("no-panel", !openSet);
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
    if (state.open === id) {
      state.open = null;
    } else {
      state.open = id;
    }
    renderList();
    // keep the selected row in view when its panel changes on desktop
    var openWrap = document.querySelector('.row-wrap.open');
    if (openWrap && !isDesktop()) openWrap.scrollIntoView({ block: "nearest", behavior: "auto" });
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

    $("fx-rate").addEventListener("input", function () {
      var cur = state.currency;
      if (cur === "USD") return;
      var v = parseFloat($("fx-rate").value);
      if (isFinite(v) && v > 0) {
        state.fx[cur] = v;
        save();
        renderData();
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
      var row = e.target.closest(".row");
      if (!row) return;
      var id = row.getAttribute("data-id");
      if (id) toggleOpen(id);
    });

    var lastDesktop = isDesktop();
    var resizeTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        var d = isDesktop();
        if (d !== lastDesktop) {
          lastDesktop = d;
          if (d && !state.open) {
            var list = visibleSets();
            if (list.length) state.open = list[0].id;
          }
          renderList();
        }
      }, 120);
    });
  }

  // ---------------- boot ----------------
  function init() {
    load();
    applyStatic();
    wire();
    syncSortChrome();
    var chips = document.querySelectorAll("#game-filter [data-game]");
    for (var i = 0; i < chips.length; i++) {
      var on = chips[i].getAttribute("data-game") === state.game;
      chips[i].classList.toggle("active", on);
      chips[i].setAttribute("aria-selected", on ? "true" : "false");
    }
    // Desktop opens the top-ranked set in the side panel; mobile starts collapsed (accordion).
    state.open = null;
    if (isDesktop()) {
      var list = visibleSets();
      if (list.length) state.open = list[0].id;
    }
    renderData();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
