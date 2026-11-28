// ============================================================
// single-point-of-entry — переводы интерфейса (RU / EN).
// Здесь только «хром»: подписи кнопок, диалог, сообщения.
// Содержимое из js/config.js переводится картами вида
//   title: { ru: "База знаний", en: "Knowledge base" }
// в самих полях конфига.
//
// Как добавить язык: допишите блок в DICT и название в NAMES.
// ============================================================
window.SPOE_I18N = (function () {
  "use strict";

  var KEY = "spoe:locale";

  var DICT = {
    ru: {
      "theme.toggle": "Переключить тему",
      "lang.switchTo": "Переключить язык на «{name}»",
      "company.title": "Закладки компании",
      "footer.hotkeys": "1–9, 0 — быстрый переход к карточке",
      "footer.reorder": "Свои закладки можно расставлять: удерживайте закладку и тащите",
      "footer.reorderKb": "Либо сфокусируйте закладку и нажмите Alt+↑/↓",
      "personal.title": "Мои закладки",
      "personal.add": "Добавить",
      "personal.export": "Экспорт",
      "personal.exportTitle": "Скачать личные закладки в JSON",
      "personal.import": "Импорт",
      "personal.importTitle": "Загрузить личные закладки из JSON",
      "personal.empty": "Здесь появятся ваши личные закладки. Они хранятся только в этом браузере и никуда не отправляются.",
      "dialog.title": "Новая закладка",
      "dialog.field.title": "Название",
      "dialog.field.titlePh": "Вики отдела",
      "dialog.field.url": "Ссылка",
      "dialog.field.urlPh": "wiki.example.com",
      "dialog.field.desc": "Описание",
      "dialog.field.descPh": "Что это и зачем",
      "dialog.field.access": "Условие доступа",
      "dialog.field.accessPh": "по заявке",
      "dialog.field.icon": "Иконка (эмодзи)",
      "dialog.field.iconPh": "📘",
      "dialog.cancel": "Отмена",
      "dialog.submit": "Добавить",
      "card.openAria": "Открыть: {title}",
      "help.open": "Справка",
      "help.openAria": "Справка: {title}",
      "help.access": "Доступ: {access}",
      "help.openService": "Открыть сервис",
      "help.close": "Закрыть",
      "card.edit": "Редактировать",
      "card.editAria": "Редактировать закладку {title}",
      "dialog.edit": "Редактировать закладку",
      "dialog.save": "Сохранить",
      "toast.updated": "Закладка «{title}» обновлена — «Отменить» вернёт (~9 с)",
      "reorder.moved": "{title} — позиция {position} из {count}",
      "search.placeholder": "Поиск по всем закладкам…",
      "search.aria": "Поиск по всем закладкам",
      "search.count": "Найдено: {n}",
      "search.clear": "Сбросить",
      "search.clearAria": "Сбросить поиск",
      "error.title": "Укажите название.",
      "error.urlEmpty": "Укажите ссылку.",
      "error.urlFormat": "Это не похоже на адрес — проверьте формат (например, wiki.example.com).",
      "search.noneQuery": "По запросу «{query}» ничего не найдено.",
      "card.delete": "Удалить закладку",
      "card.deleteAria": "Удалить закладку {title}",
      "quickLink.fallback": "Статус",
      "error.save": "Не удалось сохранить закладки: localStorage недоступен.",
      "error.storage": "Хранилище браузера недоступно — закладки не загружены и не сохранятся. Проверьте настройки приватности.",
      "error.validate": "Проверьте название и ссылку.",
      "error.import": "Не удалось импортировать: ожидается JSON-массив закладок.",
      "error.config": "Не удалось прочитать js/config.js. Проверьте синтаксис — лишняя запятая, незакрытая кавычка. Подробности в консоли браузера (F12).",
      "toast.deleted": "Закладка «{title}» удалена — «Отменить» вернёт её (~9 с)",
      "toast.undo": "Отменить",
      "toast.imported": "Импортировано {added}, пропущено {skipped}.",
      "toast.exported": "Файл сохранён.",
      "toast.added": "Закладка добавлена."
    },
    en: {
      "theme.toggle": "Toggle theme",
      "lang.switchTo": "Switch language to {name}",
      "company.title": "Company bookmarks",
      "footer.hotkeys": "Press 1–9, 0 to open a card",
      "footer.reorder": "Personal bookmarks: hold and drag a bookmark to reorder",
      "footer.reorderKb": "Or focus a bookmark and press Alt+↑/↓",
      "personal.title": "My bookmarks",
      "personal.add": "Add",
      "personal.export": "Export",
      "personal.exportTitle": "Download personal bookmarks as JSON",
      "personal.import": "Import",
      "personal.importTitle": "Load personal bookmarks from JSON",
      "personal.empty": "Your personal bookmarks will appear here. They are stored only in this browser and are never sent anywhere.",
      "dialog.title": "New bookmark",
      "dialog.field.title": "Title",
      "dialog.field.titlePh": "Team wiki",
      "dialog.field.url": "Link",
      "dialog.field.urlPh": "wiki.example.com",
      "dialog.field.desc": "Description",
      "dialog.field.descPh": "What it is and what it's for",
      "dialog.field.access": "Access requirement",
      "dialog.field.accessPh": "by request",
      "dialog.field.icon": "Icon (emoji)",
      "dialog.field.iconPh": "📘",
      "dialog.cancel": "Cancel",
      "dialog.submit": "Add",
      "card.openAria": "Open: {title}",
      "help.open": "Help",
      "help.openAria": "Help: {title}",
      "help.access": "Access: {access}",
      "help.openService": "Open service",
      "help.close": "Close",
      "card.edit": "Edit",
      "card.editAria": "Edit bookmark {title}",
      "dialog.edit": "Edit bookmark",
      "dialog.save": "Save",
      "toast.updated": "Bookmark \"{title}\" updated — \"Undo\" restores it (~9 s)",
      "reorder.moved": "{title} moved to position {position} of {count}",
      "search.placeholder": "Search all bookmarks…",
      "search.aria": "Search all bookmarks",
      "search.count": "{n} found",
      "search.clear": "Clear",
      "search.clearAria": "Clear search",
      "error.title": "Enter a title.",
      "error.urlEmpty": "Enter a URL.",
      "error.urlFormat": "That doesn't look like a valid URL — check the format (e.g. wiki.example.com).",
      "search.noneQuery": "Nothing found for \"{query}\".",
      "card.delete": "Delete bookmark",
      "card.deleteAria": "Delete bookmark {title}",
      "quickLink.fallback": "Status",
      "error.save": "Could not save bookmarks: localStorage is unavailable.",
      "error.storage": "Browser storage is unavailable — bookmarks are not loaded and will not be saved. Check privacy settings.",
      "error.validate": "Check the title and the link.",
      "error.import": "Import failed: expected a JSON array of bookmarks.",
      "error.config": "Could not read js/config.js. Check its syntax — a stray comma or an unclosed quote. See the browser console (F12) for details.",
      "toast.deleted": "Bookmark \"{title}\" deleted — \"Undo\" restores it (~9 s)",
      "toast.undo": "Undo",
      "toast.imported": "Imported {added}, skipped {skipped}.",
      "toast.exported": "File saved.",
      "toast.added": "Bookmark added."
    }
  };

  // Самоназвания языков — для aria-label кнопки переключения.
  var NAMES = { ru: "Русский", en: "English" };

  // Какие атрибуты заполняет apply(): data-i18n, data-i18n-title, …
  var SUFFIXES = ["", "-title", "-placeholder", "-aria-label"];
  var SELECTOR = SUFFIXES.map(function (s) { return "[data-i18n" + s + "]"; }).join(",");

  var root = document.documentElement;
  // Язык разметки в index.html: на нём написан статический текст,
  // он же — последний fallback.
  var sourceLang = root.getAttribute("lang") || "ru";
  var locales = Object.keys(DICT);
  var listeners = [];
  var locale;

  // ---------- Разрешение языка ----------
  // 1) явный выбор пользователя, 2) языки браузера по порядку,
  // 3) язык разметки, 4) первый язык словаря.
  function resolve() {
    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) {}
    if (saved && locales.indexOf(saved) >= 0) return saved;

    var prefs = (navigator.languages && navigator.languages.length)
      ? navigator.languages
      : [navigator.language || ""];
    for (var i = 0; i < prefs.length; i++) {
      var primary = String(prefs[i]).toLowerCase().split("-")[0];
      if (locales.indexOf(primary) >= 0) return primary;
    }
    return locales.indexOf(sourceLang) >= 0 ? sourceLang : locales[0];
  }

  // ---------- Перевод ----------

  // t("card.deleteAria", { title: "Вики" }) -> "Удалить закладку Вики".
  // Отсутствующий ключ возвращается как есть — видно сразу, не ломает страницу.
  function t(key, params) {
    var text = (DICT[locale] || {})[key];
    if (text == null) {
      if (window.console && console.warn) console.warn("[i18n] нет ключа " + locale + "." + key);
      text = (DICT[sourceLang] || {})[key] || key;
    }
    if (!params) return text;
    return text.replace(/\{(\w+)\}/g, function (_, name) {
      return params[name] != null ? params[name] : "{" + name + "}";
    });
  }

  // Значение из конфига: строка остаётся как есть, карта {ru, en} —
  // берётся текущий язык, иначе язык разметки, иначе первое значение.
  function pick(value) {
    if (typeof value !== "object" || value === null) return value == null ? "" : String(value);
    var text = value[locale] != null ? value[locale] : value[sourceLang];
    if (text == null) {
      for (var k in value) if (value[k] != null) { text = value[k]; break; }
    }
    return text == null ? "" : String(text);
  }

  // Заполняет статическую разметку: data-i18n="ключ" и data-i18n-<атрибут>.
  function apply(scope) {
    var nodes = (scope || document).querySelectorAll(SELECTOR);
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      for (var j = 0; j < SUFFIXES.length; j++) {
        var suffix = SUFFIXES[j];
        var key = node.getAttribute("data-i18n" + suffix);
        if (key == null) continue;
        var text = t(key);
        if (suffix === "") node.textContent = text;
        else node.setAttribute(suffix.slice(1), text);
      }
    }
    // Первый apply() снимает «скрыто до перевода» (см. ниже).
    root.removeAttribute("data-i18n-pending");
  }

  // ---------- Смена языка ----------

  function setLocale(next) {
    if (next === locale || locales.indexOf(next) < 0) return;
    locale = next;
    try { localStorage.setItem(KEY, next); } catch (e) {}
    root.setAttribute("lang", next);
    for (var i = 0; i < listeners.length; i++) listeners[i](next);
  }

  function nextLocale() {
    return locales[(locales.indexOf(locale) + 1) % locales.length];
  }

  locale = resolve();

  // Файл подключён в <head>, поэтому выполняется до первой отрисовки:
  // <html lang> правильный сразу; если язык не совпадает с разметкой,
  // текст разметки скрыт до первого apply() в app.js (иначе мигнёт).
  // Страховка на случай, если app.js не выполнился.
  root.setAttribute("lang", locale);
  if (locale !== sourceLang) {
    root.setAttribute("data-i18n-pending", "");
    setTimeout(function () { root.removeAttribute("data-i18n-pending"); }, 2000);
  }

  return {
    t: t,
    pick: pick,
    apply: apply,
    getLocale: function () { return locale; },
    setLocale: setLocale,
    nextLocale: nextLocale,
    onChange: function (fn) { listeners.push(fn); },
    locales: locales,
    names: NAMES,
    sourceLang: sourceLang
  };
})();
