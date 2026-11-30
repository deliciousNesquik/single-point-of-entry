(function () {
  "use strict";

  var I18N = window.SPOE_I18N;
  var t = I18N.t;
  var pick = I18N.pick;

  var CONFIG = window.SPOE_CONFIG;
  var configOk = !!CONFIG && typeof CONFIG === "object" && !Array.isArray(CONFIG);
  if (!configOk) {
    CONFIG = {};
    if (window.console && console.error) {
      console.error("[config] " + t("error.config"));
    }
  }

  var STORE = {
    theme: "spoe:theme",
    cards: "spoe:personal-bookmarks",
    teach: "spoe:teach-reorder",
  };

  var storageBroken = false;

  // Утилиты

  function $(id) {
    return document.getElementById(id);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function normalizeUrl(raw) {
    var value = (raw || "").trim();
    if (!value) return "";
    if (!/^[a-z][a-z0-9+.-]*:/i.test(value)) value = "https://" + value;
    try {
      var url = new URL(value);
      if (url.protocol !== "http:" && url.protocol !== "https:") return "";
      return url.toString();
    } catch (e) {
      return "";
    }
  }

  function firstGraphemes(value, max) {
    if (!value) return "";
    try {
      var segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
      var parts = [];
      var iterator = segmenter.segment(value)[Symbol.iterator]();
      var step;
      while ((step = iterator.next()).done === false && parts.length < max) {
        parts.push(step.value.segment);
      }
      return parts.join("");
    } catch (e) {
      return value.slice(0, max * 2);
    }
  }

  function newId() {
    return "bm-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  // Хранилище личных закладок

  function readPersonal() {
    try {
      var list = JSON.parse(localStorage.getItem(STORE.cards) || "[]");
      if (!Array.isArray(list)) throw new Error("not a list");
      return list;
    } catch (e) {
      if (!storageBroken) {
        storageBroken = true;
        showToast(t("error.storage"), null, true);
      }
      return [];
    }
  }

  function writePersonal(list) {
    if (storageBroken) return;
    try {
      localStorage.setItem(STORE.cards, JSON.stringify(list));
    } catch (e) {
      // как и путь чтения: залпаем флаг — последующие записи блокируются,
      // секция уходит в громкое постоянное состояние на ближайшем рендере
      storageBroken = true;
      showToast(t("error.storage"), null, true);
    }
  }

  // Тема

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    // иконка sun/moon переключается CSS-ом по data-theme — без FOUC на первой отрисовке
    $("theme-toggle").setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
  }

  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(STORE.theme); } catch (e) {}
    var theme = saved === "dark" || saved === "light"
      ? saved
      : (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    applyTheme(theme);

    $("theme-toggle").addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try { localStorage.setItem(STORE.theme, next); } catch (e) {}
    });
  }

  // Консистентность вкладок: другое окно могло изменить закладки, тему или очистить хранилище
  function initStorageSync() {
    window.addEventListener("storage", function (event) {
      if (event.key === STORE.cards || event.key === null) {
        renderPersonal();
      } else if (event.key === STORE.theme) {
        if (event.newValue === "dark" || event.newValue === "light") applyTheme(event.newValue);
      }
    });
  }

  // Язык

  function renderLangToggle() {
    var btn = $("lang-toggle");
    if (!btn) return;
    if (I18N.locales.length < 2) {
      btn.hidden = true;
      return;
    }
    var next = I18N.nextLocale();
    var label = t("lang.switchTo", { name: I18N.names[next] || next });
    btn.textContent = next.toUpperCase();
    btn.lang = next;
    btn.title = label;
    btn.setAttribute("aria-label", label);
  }

  function initLang() {
    var btn = $("lang-toggle");
    if (btn) {
      btn.addEventListener("click", function () { I18N.setLocale(I18N.nextLocale()); });
    }
    I18N.onChange(render);
  }

  // Шапка и подвал

  function renderChrome() {
    var name = pick(CONFIG.name) || "Single Point of Entry";
    var tagline = pick(CONFIG.tagline);
    document.title = tagline ? name + " — " + tagline : name;
    $("site-name").textContent = name;
    $("site-tagline").textContent = tagline;

    var logo = $("logo");
    logo.textContent = "";
    if (CONFIG.logoUrl) {
      var img = el("img");
      img.src = CONFIG.logoUrl;
      img.alt = "";
      logo.appendChild(img);
    } else {
      logo.textContent = name.trim().charAt(0).toUpperCase();
    }

    if (CONFIG.accent) {
      document.documentElement.style.setProperty("--accent", CONFIG.accent);
    }

    var ql = CONFIG.quickLink;
    var link = $("quick-link");
    if (ql && ql.url) {
      link.href = ql.url;
      link.title = pick(ql.hint) || pick(ql.label) || "";
      link.textContent = pick(ql.label) || t("quickLink.fallback");
      link.hidden = false;
    } else {
      link.hidden = true;
    }

    var f = CONFIG.footer || {};
    var support = $("footer-support");
    support.textContent = pick(f.support);
    support.hidden = !support.textContent;
    var note = $("footer-note");
    note.textContent = pick(f.note);
    note.hidden = !note.textContent;

    setFavicon();
  }

  function setFavicon() {
    var link = document.querySelector('link[rel="icon"]');
    if (!link) {
      link = el("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    if (CONFIG.logoUrl) {
      link.href = CONFIG.logoUrl;
      return;
    }
    var name = pick(CONFIG.name) || "Single Point of Entry";
    var letter = name.trim().charAt(0).toUpperCase()
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    var accent = CONFIG.accent || "#E30613";
    var svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'>" +
      "<circle cx='16' cy='16' r='15' fill='" + accent + "'/>" +
      "<text x='16' y='16' fill='#fff' font-family='Arial, sans-serif' font-size='17' font-weight='700' text-anchor='middle' dominant-baseline='central'>" + letter + "</text>" +
      "</svg>";
    link.href = "data:image/svg+xml," + encodeURIComponent(svg);
  }

  // Горячие клавиши

  var hotkeyMap = {};
  var hotkeySlot = 0;
  var filterQuery = "";

  var ACCESS_LEVELS = ["open", "login", "request"];

  function nextHotkey(url) {
    if (!url || hotkeySlot >= 10) return null;
    var digit = hotkeySlot === 9 ? "0" : String(hotkeySlot + 1);
    hotkeyMap[digit] = url;
    hotkeySlot += 1;
    return digit;
  }

  function initHotkeys() {
    document.addEventListener("keydown", function (event) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      var target = event.target;
      var tag = target && target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" ||
          (target && target.isContentEditable)) return;
      var dialog = $("card-dialog");
      if (dialog && dialog.open) return;
      var url = hotkeyMap[event.key];
      if (!url) return;
      event.preventDefault();
      window.open(url, "_blank", "noopener");
    });

    // «/» и Ctrl/Cmd+K — фокус в поиск. Те же guards плюс диалог справки;
    // «л» — та же клавиша K в русской раскладке.
    document.addEventListener("keydown", function (event) {
      var isSlash = event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
      var isModK = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey &&
        (event.key === "k" || event.key === "K" || event.key === "л" || event.key === "Л");
      if (!isSlash && !isModK) return;
      var target = event.target;
      var tag = target && target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" ||
          (target && target.isContentEditable)) return;
      var card = $("card-dialog");
      var help = $("help-dialog");
      if ((card && card.open) || (help && help.open)) return;
      var input = $("search");
      if (!input) return;
      event.preventDefault();
      input.focus();
    });
  }

  // Отрисовка карточек

  function cardNode(card, personal, digit, suppressLevel) {
    var art = el("article", "card");
    var title = pick(card.title);

    if (personal && card.id) art.setAttribute("data-id", card.id);

    art.dataset.search = [
      title,
      pick(card.description),
      pick(card.access),
      pick(card.url),
    ].join(" ").toLowerCase();

    var head = el("div", "card-head");

    if (personal && !card.icon) {
      head.appendChild(el("span", "card-letter", title.trim().charAt(0).toUpperCase()));
    }
    head.appendChild(el("h3", "card-title", (card.icon ? card.icon + " " : "") + title));
    if (card.help) {
      var helpBtn = el("button", "card-help", "?");
      helpBtn.type = "button";
      helpBtn.title = t("help.open");
      helpBtn.setAttribute("aria-label", t("help.openAria", { title: title }));
      helpBtn.addEventListener("click", function () { openHelp(card); });
      head.appendChild(helpBtn);
    }
    if (personal) {
      var editBtn = el("button", "card-edit");
      editBtn.type = "button";
      editBtn.title = t("card.edit");
      editBtn.setAttribute("aria-label", t("card.editAria", { title: title }));
      editBtn.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11.3 2.7l2 2L6.2 11.8l-2.9.9.9-2.9zM9.9 4.1l2 2"/></svg>';
      editBtn.addEventListener("click", function () { openEdit(card); });
      head.appendChild(editBtn);
      var del = el("button", "card-del", "×");
      del.type = "button";
      del.title = t("card.delete");
      del.setAttribute("aria-label", t("card.deleteAria", { title: title }));
      del.addEventListener("click", function () { removePersonal(card.id); });
      head.appendChild(del);
    }
    art.appendChild(head);

    art.appendChild(el("p", "card-desc", pick(card.description)));

    var foot = el("div", "card-foot");
    var access = pick(card.access);
    // доминирующий уровень секции уже объявлен заметкой над сеткой — бейдж не повторяем
    if (access && card.accessLevel !== suppressLevel) {
      var level = ACCESS_LEVELS.indexOf(card.accessLevel) >= 0 ? " badge--" + card.accessLevel : "";
      foot.appendChild(el("span", "badge" + level, access));
    }

    var link = el("a", "card-link");
    link.href = normalizeUrl(pick(card.url));
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    if (personal) {
      link.setAttribute("draggable", "false");
    }
    link.setAttribute("aria-label", t("card.openAria", { title: title }));
    foot.appendChild(link);
    if (digit) foot.appendChild(el("kbd", "card-key", digit));
    // ↗-афорденс: вся карточка — ссылка, и в покое видно, что она открывает сервис
    var open = el("span", "card-open");
    open.setAttribute("aria-hidden", "true");
    open.innerHTML = '<svg viewBox="0 0 16 16"><path d="M5.5 10.5l5-5M6.5 5.5h4v4"/></svg>';
    foot.appendChild(open);
    art.appendChild(foot);

    return art;
  }

  // Доминирующий уровень доступа секции: если он у ≥2 карточек и строго больше
  // половины, уровень выносится в тихую заметку, бейджи остаются у отклонений

  function dominantAccess(cards) {
    var counts = {};
    var texts = {};
    var withAccess = 0;
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      if (!pick(card.access) || ACCESS_LEVELS.indexOf(card.accessLevel) < 0) continue;
      withAccess++;
      counts[card.accessLevel] = (counts[card.accessLevel] || 0) + 1;
      texts[card.accessLevel] = pick(card.access);
    }
    var best = null;
    var bestCount = 0;
    for (var level in counts) {
      if (counts[level] > bestCount) { best = level; bestCount = counts[level]; }
    }
    if (best && bestCount >= 2 && bestCount * 2 > withAccess) {
      return { level: best, text: texts[best] };
    }
    return null;
  }

  function setAccessNote(noteEl, dom) {
    if (!noteEl) return;
    if (dom) {
      noteEl.textContent = t("access.note", { access: dom.text });
      noteEl.hidden = false;
    } else {
      noteEl.hidden = true;
      noteEl.textContent = "";
    }
  }

  function renderBase() {
    var grid = $("cards");
    grid.innerHTML = "";
    var skipped = 0;
    var warn = $("config-warn");
    if (warn) { warn.hidden = true; warn.textContent = ""; }

    if (!configOk) {
      grid.appendChild(el("p", "empty", t("error.config")));
      return;
    }

    var valid = [];
    (CONFIG.cards || []).forEach(function (card) {
      if (!card || !pick(card.title) || !normalizeUrl(pick(card.url))) {
        skipped++;
        return;
      }
      valid.push(card);
    });

    var dom = dominantAccess(valid);
    setAccessNote($("company-access-note"), dom);

    valid.forEach(function (card) {
      grid.appendChild(cardNode(card, false, nextHotkey(normalizeUrl(pick(card.url))), dom ? dom.level : null));
    });

    if (skipped > 0) {
      if (window.console && console.warn) {
        console.warn("[config] пропущено карточек: " + skipped + " — нет названия или ссылки.");
      }
      if (warn) {
        warn.textContent = t("config.skipped", { n: skipped });
        warn.hidden = false;
      }
    }
  }

  function renderPersonal() {
    var grid = $("personal-cards");
    var list = readPersonal();
    grid.innerHTML = "";

    var companyCount = $("cards").querySelectorAll(".card").length;
    for (var slot = companyCount + list.length; slot < 10; slot++) {
      delete hotkeyMap[slot === 9 ? "0" : String(slot + 1)];
    }
    var dom = dominantAccess(list);
    setAccessNote($("personal-access-note"), dom);

    list.forEach(function (card, index) {
      var slot = companyCount + index;
      var digit = slot < 10 ? (slot === 9 ? "0" : String(slot + 1)) : null;
      var normalized = normalizeUrl(card.url);
      // хоткей открывает только нормализованный http(s); raw-фолбэк пропускал javascript:/data:
      if (digit && normalized) hotkeyMap[digit] = normalized;
      grid.appendChild(cardNode(card, true, digit, dom ? dom.level : null));
    });
    var emptyEl = $("personal-empty");
    if (storageBroken) {
      emptyEl.textContent = t("error.storage");
      emptyEl.hidden = false;
    } else {
      emptyEl.hidden = list.length > 0;
    }

    applyFilter();
  }

  function removePersonal(id) {
    var list = readPersonal();
    var index = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) { index = i; break; }
    }
    if (index < 0) return;
    var removed = list.splice(index, 1)[0];
    writePersonal(list);
    renderPersonal();

    focusReturnId = (list[Math.min(index, list.length - 1)] || removed).id;
    // при сломанном хранилище удаление не произошло — не сообщаем обратное
    if (!storageBroken) {
      showToast(t("toast.deleted", { title: pick(removed.title) }), function () {
        var restored = readPersonal();
        restored.splice(Math.min(index, restored.length), 0, removed);
        writePersonal(restored);
        renderPersonal();
        focusReturnId = removed.id;
        hideToast();
        focusCardLink($("personal-cards"), removed.id);
      });
      var undoBtn = $("toast-undo");
      if (undoBtn) undoBtn.focus();
    }
  }

  // Тост

  var toastTimer = null;
  var pendingUndo = null;
  var focusReturnId = null;

  function showToast(message, undoFn, isError) {
    var toast = $("toast");
    if (!toast) return;
    pendingUndo = undoFn || null;
    $("toast-msg").textContent = message;
    $("toast-undo").textContent = t("toast.undo");
    $("toast-undo").hidden = !undoFn;
    toast.classList.toggle("toast--error", !!isError);
    // ошибка хранилища достойна assertive-объявления, обычные события — polite
    toast.setAttribute("role", isError ? "alert" : "status");
    toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, undoFn ? 9000 : 4000);
  }

  function hideToast() {
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    pendingUndo = null;
    var toast = $("toast");
    if (toast) toast.hidden = true;

    if (focusReturnId) {
      var id = focusReturnId;
      focusReturnId = null;
      focusCardLink($("personal-cards"), id);
    }
  }

  function initToast() {
    var undo = $("toast-undo");
    if (undo) {
      undo.addEventListener("click", function () {
        if (pendingUndo) pendingUndo();
      });
    }
  }

  // Полная перерисовка

  function render() {
    hotkeyMap = {};
    hotkeySlot = 0;
    I18N.apply(document);
    renderChrome();
    renderLangToggle();
    syncDialogTitle();
    renderBase();
    renderPersonal();
  }

  // Одноразовая подсказка про расстановку: показываем, пока личные закладки есть,
  // а «Понятно» ещё не нажимали. При сломанном хранилище молчим — там и так громкая ошибка.

  function teachDismissed() {
    try { return localStorage.getItem(STORE.teach) === "done"; } catch (e) { return true; }
  }

  function maybeTeachReorder() {
    var box = $("teach-reorder");
    if (!box) return;
    // активный фильтр — не время учить расстановке
    var has = !teachDismissed() && !filterQuery && readPersonal().length > 0;
    if (has) {
      $("teach-reorder-msg").textContent = t("teach.reorder");
      $("teach-reorder-kb").textContent = t("teach.reorderKb");
    }
    box.hidden = !has;
  }

  function initTeach() {
    var ok = $("teach-reorder-ok");
    if (!ok) return;
    ok.addEventListener("click", function () {
      try { localStorage.setItem(STORE.teach, "done"); } catch (e) {}
      var box = $("teach-reorder");
      if (box) box.hidden = true;
    });
  }

  // Поиск

  function applyFilter() {
    var input = $("search");
    var q = input && input.value ? input.value.trim().toLowerCase() : "";
    filterQuery = q;
    filterGrid($("cards"), $("company-filter-empty"), q, false);
    // пусто в обеих секциях — эхо запроса звучит один раз, над компанией
    var companyMiss = q && $("cards").querySelectorAll(".card:not([hidden])").length === 0;
    filterGrid($("personal-cards"), $("personal-filter-empty"), q, companyMiss);

    var countEl = $("search-count");
    var clearBtn = $("search-clear");
    if (!q) {
      if (countEl) countEl.hidden = true;
      if (clearBtn) clearBtn.hidden = true;
      maybeTeachReorder();
      return;
    }
    var visible = document.querySelectorAll("#cards .card:not([hidden]), #personal-cards .card:not([hidden])").length;
    if (countEl) {
      countEl.textContent = t("search.count", { n: visible });
      countEl.hidden = false;
    }
    if (clearBtn) clearBtn.hidden = false;

    var standing = $("personal-empty");
    if (standing && !storageBroken) {
      var hasCards = document.querySelectorAll("#personal-cards .card").length > 0;
      standing.hidden = hasCards || !!q;
    }
    maybeTeachReorder();
  }

  function filterGrid(grid, emptyEl, q, suppressEcho) {
    if (!grid) return;
    var cards = grid.querySelectorAll(".card");
    var visible = 0;
    for (var i = 0; i < cards.length; i++) {
      var match = !q || (cards[i].dataset.search || "").indexOf(q) >= 0;
      cards[i].hidden = !match;
      if (match) visible++;
    }
    if (emptyEl) {
      emptyEl.textContent = t("search.noneQuery", { query: q });
      emptyEl.hidden = suppressEcho || !(q && visible === 0);
    }
  }

  function initSearch() {
    var input = $("search");
    if (!input) return;
    input.addEventListener("input", applyFilter);
    input.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        input.value = "";
        applyFilter();
      }
    });
    var clearBtn = $("search-clear");
    if (clearBtn) clearBtn.addEventListener("click", function () {
      input.value = "";
      applyFilter();
      input.focus();
    });
  }

  // Ссылка уже занята? company-карточки и личные (кроме редактируемой).
  function urlExists(url, excludeId) {
    var i;
    var base = CONFIG.cards || [];
    for (i = 0; i < base.length; i++) {
      if (normalizeUrl(pick(base[i].url)) === url) return true;
    }
    var personal = readPersonal();
    for (i = 0; i < personal.length; i++) {
      if (personal[i].id === excludeId) continue;
      if (normalizeUrl(personal[i].url) === url) return true;
    }
    return false;
  }

  // Перемещение закладки с клавиатуры

  function personalIndex(list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return i;
    }
    return -1;
  }

  function focusCardLink(grid, id) {
    var cards = grid.querySelectorAll(".card[data-id]");
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].getAttribute("data-id") === id) {
        var link = cards[i].querySelector(".card-link");
        if (link) link.focus();
        return;
      }
    }
  }

  function moveCard(id, delta) {
    var grid = $("personal-cards");
    var list = readPersonal();
    var i = personalIndex(list, id);
    var j = i + delta;
    if (!grid || i < 0 || j < 0 || j >= list.length) return;
    var tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
    writePersonal(list);
    renderPersonal();

    focusCardLink(grid, id);
    $("reorder-live").textContent = t("reorder.moved", {
      title: pick(list[j].title),
      position: j + 1,
      count: list.length,
    });
  }

  function initKeyboardReorder() {
    var grid = $("personal-cards");
    if (!grid) return;
    grid.addEventListener("keydown", function (event) {
      if (!event.altKey || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
      if (filterQuery) return;
      var card = event.target.closest(".card");
      if (!card || !card.getAttribute("data-id")) return;
      event.preventDefault();
      moveCard(card.getAttribute("data-id"), event.key === "ArrowUp" ? -1 : 1);
    });
  }

  // Перетаскивание личных закладок

  var HOLD_MS = 350;
  var SLOP = 10;
  var drag = null;
  var swallowClick = false;

  function otherDragCards() {
    var out = [];
    var kids = $("personal-cards").children;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i] !== drag.card && kids[i].classList.contains("card")) out.push(kids[i]);
    }
    return out;
  }

  function targetIndex(x, y) {
    var cards = otherDragCards();
    var n = 0;
    for (var i = 0; i < cards.length; i++) {
      var r = cards[i].getBoundingClientRect();
      var past = (y >= r.top && y <= r.bottom)
        ? x > r.left + r.width / 2
        : y > r.top + r.height / 2;
      if (past) n++;
    }
    return n;
  }

  function startDrag() {
    var d = drag;
    var r = d.rect;
    d.active = true;
    d.ph = document.createElement("div");
    d.ph.className = "drop-slot";
    d.ph.style.height = r.height + "px";
    $("personal-cards").insertBefore(d.ph, d.card);
    d.card.classList.remove("drag-armed");
    d.card.classList.add("dragging");
    d.card.style.position = "fixed";
    d.card.style.left = r.left + "px";
    d.card.style.top = r.top + "px";
    d.card.style.width = r.width + "px";
    d.card.style.height = r.height + "px";
    d.card.style.margin = "0";
    d.card.style.zIndex = "1000";
    d.card.style.boxSizing = "border-box";
    try { d.card.setPointerCapture(d.pointerId); } catch (e) {}
    document.body.classList.add("is-dragging");
    if (window.getSelection && window.getSelection.removeAllRanges) {
      window.getSelection().removeAllRanges();
    }
    d.idx = d.oldIdx = personalIndex(readPersonal(), d.id);
  }

  function updateDrag() {
    var d = drag;
    d.card.style.transform = "translate3d(" + (d.px - d.x0) + "px," + (d.py - d.y0) + "px,0)";
    var target = targetIndex(d.px, d.py);
    if (target !== d.idx) {
      d.idx = target;
      $("personal-cards").insertBefore(d.ph, otherDragCards()[target] || null);
    }
  }

  function endDrag(commit) {
    var d = drag;
    drag = null;
    clearTimeout(d.timer);
    d.card.classList.remove("drag-armed");
    if (!d.active) return;
    swallowClick = true;
    document.body.classList.remove("is-dragging");
    if (d.card.hasPointerCapture && d.card.hasPointerCapture(d.pointerId)) {
      d.card.releasePointerCapture(d.pointerId);
    }
    if (commit && d.idx !== d.oldIdx) {
      var list = readPersonal();
      var i = personalIndex(list, d.id);
      if (i >= 0) {
        var item = list.splice(i, 1)[0];
        list.splice(d.idx, 0, item);
        writePersonal(list);
      }
    }
    renderPersonal();

    if (d.active) focusCardLink($("personal-cards"), d.id);
  }

  function cancelDrag() {
    if (drag) endDrag(false);
  }

  function initDrag() {
    var grid = $("personal-cards");
    if (!grid) return;

    grid.addEventListener("pointerdown", function (event) {
      swallowClick = false;

      if (drag || !event.isPrimary || event.button !== 0 || event.ctrlKey || filterQuery) return;
      if (event.target.closest("button, input, select, textarea")) return;
      var card = event.target.closest(".card");
      if (!card || !card.getAttribute("data-id")) return;
      drag = {
        card: card,
        id: card.getAttribute("data-id"),
        pointerId: event.pointerId,
        x0: event.clientX,
        y0: event.clientY,
        rect: card.getBoundingClientRect(),
        timer: null,
        armed: false,
        active: false,
        ph: null,
        idx: 0,
        oldIdx: 0,
        px: 0,
        py: 0,
      };
      drag.timer = setTimeout(function () {
        if (!drag) return;
        drag.armed = true;
        drag.card.classList.add("drag-armed");
        if (navigator.vibrate) navigator.vibrate(10);
      }, HOLD_MS);
    });

    document.addEventListener("pointermove", function (event) {
      if (!drag || event.pointerId !== drag.pointerId) return;

      if (event.pointerType === "mouse" && event.buttons === 0) { cancelDrag(); return; }
      var dx = event.clientX - drag.x0;
      var dy = event.clientY - drag.y0;
      var far = dx * dx + dy * dy > SLOP * SLOP;
      if (!drag.armed) {
        if (far) cancelDrag();
        return;
      }
      if (!drag.active) {
        if (!far) return;
        startDrag();
      }
      drag.px = event.clientX;
      drag.py = event.clientY;
      updateDrag();
    });

    document.addEventListener("pointerup", function (event) {
      if (drag && event.pointerId === drag.pointerId) endDrag(true);
    });
    document.addEventListener("pointercancel", function (event) {
      if (drag && event.pointerId === drag.pointerId) endDrag(false);
    });
    document.addEventListener("keydown", function (event) {
      if (drag && event.key === "Escape") cancelDrag();
    });
    window.addEventListener("blur", cancelDrag);

    grid.addEventListener("touchmove", function (event) {
      if (drag && drag.armed) event.preventDefault();
    }, { passive: false });

    grid.addEventListener("dragstart", function (event) {
      event.preventDefault();
    });

    grid.addEventListener("contextmenu", function (event) {
      if (drag) event.preventDefault();
    });

    document.addEventListener("pointerdown", function () {
      swallowClick = false;
    }, true);
    document.addEventListener("click", function (event) {
      if (!swallowClick || event.detail === 0) return;
      swallowClick = false;
      event.preventDefault();
      event.stopPropagation();
    }, true);
  }

  // Диалог справки ?

  function openHelp(card) {
    var dialog = $("help-dialog");
    if (!dialog) return;
    // без карточки — общий режим: сводка горячих клавиш без card-специфики
    var general = !card;
    $("help-title").textContent = general ? t("help.open") : (card.icon ? card.icon + " " : "") + pick(card.title);
    var desc = $("help-desc");
    desc.textContent = general ? "" : pick(card.description);
    desc.hidden = !desc.textContent;
    var access = general ? "" : pick(card.access);
    var accessEl = $("help-access");
    accessEl.textContent = access ? t("help.access", { access: access }) : "";
    accessEl.hidden = !access;
    var text = $("help-text");
    text.textContent = general ? "" : pick(card.help);
    text.hidden = !text.textContent;
    var link = $("help-link");
    link.hidden = general;
    if (!general) {
      link.href = normalizeUrl(pick(card.url));
      link.textContent = t("help.openService");
    }
    dialog.showModal();
    (general ? $("help-close") : link).focus();
  }

  function initHelpDialog() {
    var close = $("help-close");
    if (close) {
      close.addEventListener("click", function () {
        $("help-dialog").close();
      });
    }
    var toggle = $("help-toggle");
    if (toggle) {
      toggle.addEventListener("click", function () { openHelp(null); });
    }
  }

  // Диалог закладки: добавление и редактирование

  var editId = null;
  var editSnapshot = null;

  function syncDialogTitle() {
    $("card-dialog-title").textContent = editId ? t("dialog.edit") : t("dialog.title");
    $("card-dialog-submit").textContent = editId ? t("dialog.save") : t("dialog.submit");
  }

  function openEdit(card) {
    editId = card.id;
    var list = readPersonal();
    editSnapshot = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === card.id) {
        editSnapshot = { index: i, entry: JSON.parse(JSON.stringify(list[i])) };
        break;
      }
    }
    $("f-title").value = pick(card.title);
    $("f-url").value = card.url || "";
    $("f-desc").value = pick(card.description) || "";
    $("f-access").value = pick(card.access) || "";
    $("f-icon").value = pick(card.icon) || "";
    $("form-error").hidden = true;
    syncDialogTitle();
    $("card-dialog").showModal();
  }

  function initDialog() {
    var dialog = $("card-dialog");
    var form = $("card-form");

    $("add-card-btn").addEventListener("click", function () {
      editId = null;
      form.reset();
      $("form-error").hidden = true;
      syncDialogTitle();
      dialog.showModal();
    });

    $("card-cancel").addEventListener("click", function () {
      dialog.close();
    });

    [$("f-title"), $("f-url")].forEach(function (input) {
      if (input) input.addEventListener("input", function () {
        input.removeAttribute("aria-invalid");
      });
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var title = $("f-title").value.trim();
      var urlRaw = $("f-url").value.trim();
      var url = normalizeUrl(urlRaw);
      var error = $("form-error");
      $("f-title").removeAttribute("aria-invalid");
      $("f-url").removeAttribute("aria-invalid");

      var invalidInput = null, message = "";
      if (!title) { invalidInput = $("f-title"); message = t("error.title"); }
      else if (!urlRaw) { invalidInput = $("f-url"); message = t("error.urlEmpty"); }
      else if (!url || /\s/.test(urlRaw)) { invalidInput = $("f-url"); message = t("error.urlFormat"); }
      else if (urlExists(url, editId)) { invalidInput = $("f-url"); message = t("error.duplicate"); }
      if (invalidInput) {
        invalidInput.setAttribute("aria-invalid", "true");
        invalidInput.setAttribute("aria-describedby", "form-error");
        $("form-error-text").textContent = message;
        error.hidden = false;
        // сообщение сидит непосредственно под невалидным полем
        invalidInput.closest("label").insertAdjacentElement("afterend", error);
        invalidInput.focus();
        return;
      }
      error.hidden = true;
      var entry = {
        title: title,
        url: url,
        description: $("f-desc").value.trim(),
        access: $("f-access").value.trim(),
        icon: firstGraphemes($("f-icon").value.trim(), 2),
      };
      var list = readPersonal();
      if (editId) {
        for (var i = 0; i < list.length; i++) {
          if (list[i].id === editId) {
            entry.id = editId;
            list[i] = entry;
          }
        }
        writePersonal(list);
        renderPersonal();
        dialog.close();

        if (!storageBroken) {
          showToast(t("toast.updated", { title: title }), function () {
            if (!editSnapshot) return;
            var restored = readPersonal();
            var at = -1;
            for (var j = 0; j < restored.length; j++) {
              if (restored[j].id === editSnapshot.entry.id) { at = j; break; }
            }
            if (at >= 0) restored[at] = editSnapshot.entry;
            else restored.splice(Math.min(editSnapshot.index, restored.length), 0, editSnapshot.entry);
            writePersonal(restored);
            renderPersonal();
            hideToast();
          });
        }
        return;
      }
      entry.id = newId();
      list.push(entry);
      writePersonal(list);
      renderPersonal();
      dialog.close();
      if (!storageBroken) showToast(t("toast.added"));
    });
  }

  // Экспорт / импорт

  function initBackup() {
    $("export-btn").addEventListener("click", function () {
      var blob = new Blob([JSON.stringify(readPersonal(), null, 2)], { type: "application/json" });
      var a = el("a");
      a.href = URL.createObjectURL(blob);
      a.download = "personal-bookmarks.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      showToast(t("toast.exported"));
    });

    var input = $("import-file");
    $("import-btn").addEventListener("click", function () {
      input.click();
    });

    input.addEventListener("change", function () {
      var file = input.files && input.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var incoming = JSON.parse(reader.result);
          if (!Array.isArray(incoming)) throw new Error("not an array");

          var list = readPersonal();
          var snapshot = list.slice(); // для «Отменить» импорта
          var seen = {};
          var seenUrls = {};
          list.forEach(function (card) {
            seen[card.id] = true;
            var u = normalizeUrl(card.url);
            if (u) seenUrls[u] = true;
          });
          (CONFIG.cards || []).forEach(function (card) {
            var u = normalizeUrl(pick(card && card.url));
            if (u) seenUrls[u] = true;
          });

          var added = 0;

          incoming.forEach(function (card) {
            if (!card) return;

            var title = pick(card.title);
            // без нормализации не пропускаем: raw-ссылка может оказаться javascript:/data:
            var url = normalizeUrl(pick(card.url));
            if (!title || !url) return;
            if (seenUrls[url]) return; // дубль компании, личных или импорта — в «пропущено»
            var id = card.id && !seen[card.id] ? card.id : newId();
            if (seen[id]) return;
            list.push({
              id: id,
              title: title,
              url: url,
              description: pick(card.description),
              access: pick(card.access),
              icon: pick(card.icon),
            });
            seen[id] = true;
            seenUrls[url] = true;
            added++;
          });

          writePersonal(list);
          renderPersonal();
          if (!storageBroken) {
            showToast(t("toast.imported", { added: added, skipped: incoming.length - added }), function () {
              writePersonal(snapshot);
              renderPersonal();
              hideToast();
            });
          }
        } catch (e) {
          showToast(t("error.import"), null, true);
        }
        input.value = "";
      };
      reader.readAsText(file);
    });
  }

  // Запуск

  document.addEventListener("DOMContentLoaded", function () {
    initTheme();
    initStorageSync();
    initLang();
    initHelpDialog();
    initDialog();
    initBackup();
    initToast();
    initHotkeys();
    initSearch();
    initTeach();
    initKeyboardReorder();
    initDrag();
    render();
  });
})();
