// ============================================================
// single-point-of-entry — логика портала.
// Базовые карточки берутся из js/config.js (SPOE_CONFIG),
// личные закладки — из localStorage браузера (ключ
// spoe:personal-bookmarks).
// ============================================================
(function () {
  "use strict";

  var I18N = window.SPOE_I18N;
  var t = I18N.t;       // перевод по ключу словаря (js/i18n.js)
  var pick = I18N.pick; // значение конфига: строка или {ru, en}

  // Битый конфиг (например, синтаксическая ошибка в js/config.js после
  // правки) не должен давать молча пустую страницу: сообщаем в консоль,
  // а в сетке «Закладки компании» появится подсказка.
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
  };

  // Чтение хранилища упало (приватный режим, диск, битый JSON): сообщаем
  // один раз громко и запрещаем записи — иначе пустой список тихо вытеснит
  // реальные данные пользователя при первом же «Добавить».
  var storageBroken = false;

  // ---------- Утилиты ----------

  function $(id) {
    return document.getElementById(id);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  // "wiki.example.com" -> "https://wiki.example.com/".
  // Разрешаем только http/https: прочие схемы (javascript:, data:)
  // отсекаются — битый или вредоносный импорт не станет вектором XSS.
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

  // Первые max графем (Intl.Segmenter не режет ZWJ-эмодзи типа 👨‍👩‍👧 и флаги;
  // maxlength считает UTF-16-единицы и ломает их).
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

  // ---------- Хранилище личных закладок ----------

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
    if (storageBroken) return; // причина уже объявлена тостом при чтении
    try {
      localStorage.setItem(STORE.cards, JSON.stringify(list));
    } catch (e) {
      showToast(t("error.save"), null, true);
    }
  }

  // ---------- Тема ----------

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    $("theme-toggle").textContent = theme === "dark" ? "☀" : "☾";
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

  // ---------- Язык ----------

  // Кнопка показывает язык, на который переключит.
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

  // ---------- Шапка и подвал ----------
  // Повторяемо: вызывается при каждом render().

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

  // Favicon из конфига: logoUrl либо кружок акцентного цвета с первой
  // буквой названия (data-URI SVG). Статическая иконка в разметке
  // остаётся fallback на случай, если скрипты не выполнились.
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

  // ---------- Горячие клавиши ----------
  // «1»..«9», «0» открывают первые десять карточек: сначала базовые,
  // затем личные закладки. Маппинг пересобирается при каждом render()
  // и показывается бейджами на самих карточках, поэтому клавиши всегда
  // соответствуют тому, что видно на экране.

  var hotkeyMap = {};  // «1»..«0» -> ссылка
  var hotkeySlot = 0;  // сколько карточек уже получили клавишу
  var filterQuery = ""; // непустой запрос поиска: drag и перемещение заблокированы

  function nextHotkey(url) {
    if (!url || hotkeySlot >= 10) return null;
    var digit = hotkeySlot === 9 ? "0" : String(hotkeySlot + 1);
    hotkeyMap[digit] = url;
    hotkeySlot += 1;
    return digit;
  }

  // Клавиши не срабатывают в полях ввода и открытом диалоге (иначе набор
  // цифр в форме «Новая закладка» открывал бы ссылки), а также вместе с
  // модификаторами — такие сочетания заняты браузером и системой.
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
  }

  // ---------- Отрисовка карточек ----------

  function cardNode(card, personal, digit) {
    var art = el("article", "card");
    var title = pick(card.title);
    // id записи — для клавиатурного перемещения и drag-reorder
    if (personal && card.id) art.setAttribute("data-id", card.id);

    // Строка для поиска: всё видимое содержимое карточки.
    art.dataset.search = [
      title,
      pick(card.description),
      pick(card.access),
      pick(card.url),
    ].join(" ").toLowerCase();

    var head = el("div", "card-head");
    // закладка без иконки — плитка с первой буквой, как логотип в шапке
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
    if (access) {
      // Семантика уровня доступа красит бейдж: open — зелёный,
      // login — янтарный, request и всё неизвестное — нейтральный.
      var LEVELS = ["open", "login", "request"];
      var level = LEVELS.indexOf(card.accessLevel) >= 0 ? " badge--" + card.accessLevel : "";
      foot.appendChild(el("span", "badge" + level, access));
    }
    // Вся карточка — одна ссылка (stretched): видимого текста у линка нет,
    // чтобы не дублировать афордансность. Семантика — в aria-label.
    var link = el("a", "card-link");
    link.href = normalizeUrl(pick(card.url));
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    if (personal) {
      // iOS Safari: нативный dragstart ссылки может кончиться pointercancel
      // (жест умрёт, тап не откроется). Атрибут гасит drag до того, как
      // дойдёт до системной обработки. (Фолбэк из ревью 2026-11-27.)
      link.setAttribute("draggable", "false");
    }
    link.setAttribute("aria-label", t("card.openAria", { title: title }));
    foot.appendChild(link);
    if (digit) foot.appendChild(el("kbd", "card-key", digit));
    art.appendChild(foot);

    return art;
  }

  function renderBase() {
    var grid = $("cards");
    grid.innerHTML = "";

    if (!configOk) {
      grid.appendChild(el("p", "empty", t("error.config")));
      return;
    }

    (CONFIG.cards || []).forEach(function (card, index) {
      // Карточка без названия или ссылки рендерилась бы пустой болванкой
      // с href="" — пропускаем её и подсказываем автору конфига.
      if (!card || !pick(card.title) || !normalizeUrl(pick(card.url))) {
        if (window.console && console.warn) {
          console.warn("[config] карточка #" + index + " пропущена: нет названия или ссылки.");
        }
        return;
      }
      grid.appendChild(cardNode(card, false, nextHotkey(normalizeUrl(pick(card.url)))));
    });
  }

  function renderPersonal() {
    var grid = $("personal-cards");
    var list = readPersonal();
    grid.innerHTML = "";
    // Хоткеи личных карточек — позиционные (сразу после компаний) и
    // пересчитываются при каждом рендере. Раньше каждый re-render потреблял
    // новые слоты nextHotkey: после первой же правки/удаления/перемещения
    // бейджи исчезали, а в hotkeyMap оставались устаревшие адреса.
    // Считаем только .card-детей: при битом конфиге в сетке лежит error-<p>,
    // и без фильтра он сдвигал бы личные бейджи на единицу.
    var companyCount = $("cards").querySelectorAll(".card").length;
    for (var slot = companyCount + list.length; slot < 10; slot++) {
      delete hotkeyMap[slot === 9 ? "0" : String(slot + 1)];
    }
    list.forEach(function (card, index) {
      var slot = companyCount + index;
      var digit = slot < 10 ? (slot === 9 ? "0" : String(slot + 1)) : null;
      if (digit) hotkeyMap[digit] = normalizeUrl(card.url) || card.url;
      grid.appendChild(cardNode(card, true, digit));
    });
    var emptyEl = $("personal-empty");
    if (storageBroken) {
      // чтение упало: вместо «здесь появятся закладки» — честная ошибка
      emptyEl.textContent = t("error.storage");
      emptyEl.hidden = false;
    } else {
      emptyEl.hidden = list.length > 0;
    }
    // подсказки зависят от состава личных закладок — обновляем здесь,
    // а не только в полном render(): иначе они протухают между
    // удалением/добавлением/правкой. Фильтр — тоже: карточки пересозданы.
    renderHotkeyHint();
    renderReorderHint();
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
    // Фокус: клавиатурный пользователь должен попасть в «Отменить» сразу
    // (окно ~9 с), а после скрытия тоста — вернуться на закладку, вставшую
    // на место удалённой (после undo — на возвращённую).
    focusReturnId = (list[Math.min(index, list.length - 1)] || removed).id;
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

  // ---------- Тост ----------
  // Единая неблокирующая обратная связь: удаление с «Отменить»
  // (дольше держится), результат импорта/экспорта, ошибки хранения.

  var toastTimer = null;
  var pendingUndo = null;
  var focusReturnId = null; // id закладки, куда вернуть фокус после тоста

  function showToast(message, undoFn, isError) {
    var toast = $("toast");
    if (!toast) return;
    pendingUndo = undoFn || null;
    $("toast-msg").textContent = message;
    $("toast-undo").textContent = t("toast.undo");
    $("toast-undo").hidden = !undoFn;
    toast.classList.toggle("toast--error", !!isError);
    toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, undoFn ? 9000 : 4000);
  }

  function hideToast() {
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    pendingUndo = null;
    var toast = $("toast");
    if (toast) toast.hidden = true;
    // тост скрылся — фокус не должен теряться в <body>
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

  // ---------- Полная перерисовка ----------
  // Единственный путь записи в DOM: при старте и при смене языка.
  // Сначала статическая разметка (data-i18n), затем всё, что строится
  // из конфига и localStorage. Кнопки шапки не пересоздаются, чтобы
  // не терять обработчики и фокус.

  function render() {
    hotkeyMap = {};
    hotkeySlot = 0;
    I18N.apply(document);
    renderChrome();
    renderLangToggle();
    syncDialogTitle();
    renderBase();
    renderPersonal();
    // фильтр и подсказки обновляются внутри renderPersonal() —
    // они зависят от состава личных закладок
  }

  // Подсказка в подвале — когда есть карточки с клавишами. Считаем по
  // hotkeyMap, а не по счётчику компаний: у форка без карточек компании
  // личные закладки всё равно получают клавиши.
  function renderHotkeyHint() {
    var hint = $("footer-hotkeys");
    if (!hint) return;
    var has = false;
    for (var key in hotkeyMap) { has = true; break; }
    hint.textContent = has ? t("footer.hotkeys") : "";
    hint.hidden = !has;
  }

  // Подсказка о перетаскивании — только при наличии личных закладок.
  // Две части: drag-часть показывается везде, клавиатурную (Alt+↑/↓)
  // на таче скрывает CSS (там нет клавиатуры).
  function renderReorderHint() {
    var dragHint = $("footer-reorder");
    var kbHint = $("footer-reorder-kb");
    var has = readPersonal().length > 0;
    if (dragHint) {
      dragHint.textContent = has ? t("footer.reorder") : "";
      dragHint.hidden = !has;
    }
    if (kbHint) {
      kbHint.textContent = has ? t("footer.reorderKb") : "";
      kbHint.hidden = !has;
    }
  }

  // ---------- Поиск ----------
  // Фильтрует обе секции по нижнему регистру строки поиска; Esc очищает.
  // Результаты уже на экране — показываем/прячем готовые карточки.

  function applyFilter() {
    var input = $("search");
    var q = input && input.value ? input.value.trim().toLowerCase() : "";
    filterQuery = q;
    filterGrid($("cards"), $("company-filter-empty"), q);
    filterGrid($("personal-cards"), $("personal-filter-empty"), q);
    // Живой счётчик найденного — область поиска («всё») и результат на виду
    var countEl = $("search-count");
    if (!countEl) return;
    if (!q) { countEl.hidden = true; return; }
    var visible = document.querySelectorAll("#cards .card:not([hidden]), #personal-cards .card:not([hidden])").length;
    countEl.textContent = t("search.count", { n: visible });
    countEl.hidden = false;
    // Кнопка «Сбросить» — явный выход из фильтра, не только Esc
    var clearBtn = $("search-clear");
    if (clearBtn) clearBtn.hidden = !q;
    // Под фильтром стоячий текст пустой личной секции скрывается —
    // вместо него секция показывает эхо запроса (как компания)
    var standing = $("personal-empty");
    if (standing && !storageBroken) {
      var hasCards = document.querySelectorAll("#personal-cards .card").length > 0;
      standing.hidden = hasCards || !!q;
    }
  }

  function filterGrid(grid, emptyEl, q) {
    if (!grid) return;
    var cards = grid.querySelectorAll(".card");
    var visible = 0;
    for (var i = 0; i < cards.length; i++) {
      var match = !q || (cards[i].dataset.search || "").indexOf(q) >= 0;
      cards[i].hidden = !match;
      if (match) visible++;
    }
    if (emptyEl) {
      // Под фильтром обе секции показывают эхо запроса — единый язык:
      // и когда карточки есть, но не совпали, и когда секция пуста вовсе.
      emptyEl.textContent = t("search.noneQuery", { query: q });
      emptyEl.hidden = !(q && visible === 0);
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
        input.blur();
      }
    });
    var clearBtn = $("search-clear");
    if (clearBtn) clearBtn.addEventListener("click", function () {
      input.value = "";
      applyFilter();
      input.focus();
    });
  }

  // ---------- Перемещение закладки с клавиатуры ----------
  // Alt+↑/↓ на сфокусированной личной карточке — обмен с соседом
  // (WCAG 2.2, 2.5.7 Dragging Movements: жест drag не обязан быть единственным
  // способом изменить порядок). Alt+←/→ нельзя — это Back/Forward.

  function personalIndex(list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return i;
    }
    return -1;
  }

  // Фокус на закладку по id — сравнением атрибутов, а не селектором из id:
  // в id из рукописного импорта может быть кавычка, селектор бросит
  // SyntaxError и фокус молча потеряется.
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
    // Возврат фокуса ищем сравнением data-id, а не селектором из id:
    // в id из рукописного импорта может быть кавычка — селектор бросит
    // SyntaxError, и фокус/live-регион молча потеряются.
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

  // ---------- Перетаскивание личных закладок ----------
  // Модель «поток» (spec: «Решённые детали», рекомендация советника):
  // удержание 350 мс взводит drag, карточка уходит в position:fixed и следует
  // за указателем, в сетке двигается только .drop-slot placeholder, drop
  // переставляет запись. Компания не слушается: listener только на
  // #personal-cards. Тост на reorder не нужен — живой превью и так обратим,
  // а showToast вытеснил бы ожидающий «Отменить» от удаления.

  var HOLD_MS = 350; // раньше системных long-press меню (~400–500 мс)
  var SLOP = 10;     // системный touch-slop: дрожание пальца не взводит drag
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

  // Число соседей, чей мидпоинт прошёл указатель (порядок чтения: строка →
  // колонка). Стабильно без гистерезиса: сменой слота сосед уезжает от
  // указателя, и дрожание ±2 px не возвращает его назад.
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
    drag = null; // до renderPersonal: удаление ноды стреляет lostpointercapture
    clearTimeout(d.timer);
    d.card.classList.remove("drag-armed");
    if (!d.active) return; // взведён-но-неподвижен: обычный тап, клик не давим
    swallowClick = true;
    document.body.classList.remove("is-dragging");
    if (d.card.hasPointerCapture && d.card.hasPointerCapture(d.pointerId)) {
      d.card.releasePointerCapture(d.pointerId);
    }
    if (commit && d.idx !== d.oldIdx) {
      // idx считался без тащимой карточки — после удаления корректен.
      // id мог не найтись (рукописный импорт с числовым id): personalIndex
      // вернёт -1, и splice(-1, 1) переставил бы последнюю карточку —
      // честнее оставить порядок как был.
      var list = readPersonal();
      var i = personalIndex(list, d.id);
      if (i >= 0) {
        var item = list.splice(i, 1)[0];
        list.splice(d.idx, 0, item);
        writePersonal(list);
      }
    }
    renderPersonal(); // убирает и placeholder, и fixed-карточку
    // re-render отвязывает ноду тащимой карточки — фокус падал в <body>;
    // возвращаем его на закладку (куда бы она ни встала)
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
      // Ctrl+click на macOS — это правый клик (контекст-меню): drag не начинаем.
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
        rect: card.getBoundingClientRect(), // до любого lift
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
      // Мышь без нажатой кнопки: до взведения это скролл-интент, после —
      // потерянный pointerup (кнопку отпустили вне окна). В обоих случаях
      // отменяем, иначе «призрак» прилипает к неподжатой мыши.
      if (event.pointerType === "mouse" && event.buttons === 0) { cancelDrag(); return; }
      var dx = event.clientX - drag.x0;
      var dy = event.clientY - drag.y0;
      var far = dx * dx + dy * dy > SLOP * SLOP;
      if (!drag.armed) {
        if (far) cancelDrag();
        return;
      }
      if (!drag.active) {
        if (!far) return; // взведён, но не двинулся — остаётся тапом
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

    // touch-action нельзя переключить в середине жеста (UA фиксирует его на
    // touchstart), поэтому «движение = скролл» до взведения сохраняем тем,
    // что давим touchmove только после взведения; listener на сетке — не на
    // document, иначе он был бы пассивным по умолчанию.
    grid.addEventListener("touchmove", function (event) {
      if (drag && drag.armed) event.preventDefault();
    }, { passive: false });
    // поверхность drag — растянутая ссылка: нативный dragstart роняет жест
    grid.addEventListener("dragstart", function (event) {
      event.preventDefault();
    });
    // системные long-press меню срабатывают позже наших 350 мс — давим во время drag
    grid.addEventListener("contextmenu", function (event) {
      if (drag) event.preventDefault();
    });

    // Ровно один клик после реального drag; клавиатурные (detail === 0) проходят.
    // Сброс на ЛЮБОМ новом pointerdown (capture, document): браузер может
    // вообще не послать click после drag — pointerup внутри endDrag делает
    // renderPersonal, нода тащимой карточки отвязывается, и клик не
    // диспетчеризуется вовсе. Тогда флаг оставался бы взведённым до следующего
    // pointerdown на личной сетке — и съедал первый клик где угодно.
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

  // ---------- Диалог справки «?» ----------
  // Кнопка появляется только на карточках с полем help в конфиге.

  function openHelp(card) {
    var dialog = $("help-dialog");
    if (!dialog) return;
    $("help-title").textContent = (card.icon ? card.icon + " " : "") + pick(card.title);
    var desc = $("help-desc");
    desc.textContent = pick(card.description);
    desc.hidden = !desc.textContent;
    var access = pick(card.access);
    var accessEl = $("help-access");
    accessEl.textContent = access ? t("help.access", { access: access }) : "";
    accessEl.hidden = !access;
    var text = $("help-text");
    text.textContent = pick(card.help);
    text.hidden = !text.textContent;
    $("help-link").href = normalizeUrl(pick(card.url));
    $("help-link").textContent = t("help.openService");
    dialog.showModal();
    $("help-link").focus();
  }

  function initHelpDialog() {
    var close = $("help-close");
    if (close) {
      close.addEventListener("click", function () {
        $("help-dialog").close();
      });
    }
  }

  // ---------- Диалог закладки: добавление и редактирование ----------
  // editId пуст — создаём новую; заполнен — обновляем существующую.

  var editId = null;
  var editSnapshot = null; // значение до правки — для «Отменить»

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

    // Правка поля снимает флаг невалидности до следующей попытки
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
      // Ошибка называет конкретное поле: пустой заголовок, пустая ссылка
      // или ссылка, которую не удалось разобрать (в т.ч. с пробелами —
      // браузер молча закодировал бы их и сохранил битый адрес).
      var invalidInput = null, message = "";
      if (!title) { invalidInput = $("f-title"); message = t("error.title"); }
      else if (!urlRaw) { invalidInput = $("f-url"); message = t("error.urlEmpty"); }
      else if (!url || /\s/.test(urlRaw)) { invalidInput = $("f-url"); message = t("error.urlFormat"); }
      if (invalidInput) {
        invalidInput.setAttribute("aria-invalid", "true");
        invalidInput.setAttribute("aria-describedby", "form-error");
        error.textContent = message;
        error.hidden = false;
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
        // правка тоже откатывается — как удаление. Заменяем запись по id,
        // а не вставляем копию: правка перезаписала слот, и вставка без
        // удаления создавала дубликат с двумя одинаковыми data-id.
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
        return;
      }
      entry.id = newId();
      list.push(entry);
      writePersonal(list);
      renderPersonal();
      dialog.close();
      showToast(t("toast.added"));
    });
  }

  // ---------- Экспорт / импорт ----------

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
          var seen = {};
          list.forEach(function (card) { seen[card.id] = true; });

          var added = 0;

          incoming.forEach(function (card) {
            if (!card) return;
            // pick() на случай, если в импорте поля-карты {ru, en}:
            // строка вернётся как есть, карта — значением текущего языка.
            var title = pick(card.title);
            var url = normalizeUrl(pick(card.url)) || pick(card.url);
            if (!title || !url) return;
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
            added++;
          });

          writePersonal(list);
          renderPersonal();
          showToast(t("toast.imported", { added: added, skipped: incoming.length - added }));
        } catch (e) {
          showToast(t("error.import"), null, true);
        }
        input.value = "";
      };
      reader.readAsText(file);
    });
  }

  // ---------- Запуск ----------
  // init* — только подписки на события (один раз);
  // всё, что пишет в DOM, живёт в render().

  document.addEventListener("DOMContentLoaded", function () {
    initTheme();
    initLang();
    initHelpDialog();
    initDialog();
    initBackup();
    initToast();
    initHotkeys();
    initSearch();
    initKeyboardReorder();
    initDrag();
    render();
  });
})();
