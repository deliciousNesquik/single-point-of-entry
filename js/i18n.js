window.SPOE_I18N = (function () {
  "use strict";

  var KEY = "spoe:locale";

  var DICT = {
    ru: {
      "theme.toggle": "Переключить тему",
      "lang.switchTo": "Переключить язык на «{name}»",
      "company.title": "Закладки компании",
      "access.note": "Если не указано иное — доступ: {access}",
      "teach.reorder": "Свои закладки можно расставлять: удерживайте и тащите",
      "teach.reorderKb": "либо сфокусируйте закладку и нажмите Alt+↑/↓.",
      "teach.ok": "Понятно",
      "personal.title": "Мои закладки",
      "personal.add": "Добавить",
      "personal.export": "Экспорт",
      "personal.exportTitle": "Скачать личные закладки в JSON",
      "personal.import": "Импорт",
      "personal.importTitle": "Загрузить личные закладки из JSON",
      "personal.empty": "Здесь появятся ваши личные закладки. Они хранятся только в этом браузере и никуда не отправляются.",
      "dialog.title": "Новая закладка",
      "dialog.field.title": "Название",
      "dialog.field.url": "Ссылка",
      "dialog.field.urlPh": "wiki.example.com",
      "dialog.field.desc": "Описание",
      "dialog.field.access": "Условие доступа",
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
      "help.keysTitle": "Горячие клавиши",
      "help.keys.digits": "Открыть карточку",
      "help.keys.reorder": "Переставить свою закладку",
      "help.keys.search": "Поиск",
      "help.keys.or": "или",
      "help.keys.esc": "Сбросить поиск, отменить drag",
      "card.edit": "Редактировать",
      "card.editAria": "Редактировать закладку {title}",
      "dialog.edit": "Редактировать закладку",
      "dialog.save": "Сохранить",
      "toast.updated": "Закладка «{title}» обновлена — «Отменить» вернёт (~9 с)",
      "reorder.moved": "{title} — позиция {position} из {count}",
      "search.placeholder": "Поиск — «/» или Ctrl+K",
      "search.aria": "Поиск по всем закладкам",
      "search.count": "Найдено: {n}",
      "search.clear": "Сбросить",
      "search.clearAria": "Сбросить поиск",
      "error.title": "Укажите название.",
      "error.urlEmpty": "Укажите ссылку.",
      "error.urlFormat": "Это не похоже на адрес — проверьте формат (например, wiki.example.com).",
      "error.duplicate": "Такая ссылка уже есть в закладках.",
      "search.noneQuery": "По запросу «{query}» ничего не найдено.",
      "card.delete": "Удалить закладку",
      "card.deleteAria": "Удалить закладку {title}",
      "quickLink.fallback": "Статус",
      "config.skipped": "Пропущено карточек в конфиге: {n} — у них нет названия или ссылки.",
      "error.storage": "Хранилище браузера недоступно — закладки не загружены и не сохранятся. Проверьте настройки приватности.",
      "error.validate": "Проверьте название и ссылку.",
      "error.import": "Не удалось импортировать: ожидается JSON-массив закладок.",
      "error.config": "Не удалось прочитать js/config.js. Проверьте синтаксис — лишняя запятая, незакрытая кавычка. Подробности в консоли браузера (F12).",
      "toast.deleted": "Закладка «{title}» удалена — «Отменить» вернёт её (~9 с)",
      "toast.undo": "Отменить",
      "toast.imported": "Импортировано {added}, пропущено {skipped} — «Отменить» вернёт как было (~9 с)",
      "toast.exported": "Загрузка файла запущена.",
      "toast.added": "Закладка добавлена."
    },
    en: {
      "theme.toggle": "Toggle theme",
      "lang.switchTo": "Switch language to {name}",
      "company.title": "Company bookmarks",
      "access.note": "Unless noted, access: {access}",
      "teach.reorder": "Personal bookmarks can be reordered: hold and drag",
      "teach.reorderKb": "or focus one and press Alt+↑/↓.",
      "teach.ok": "Got it",
      "personal.title": "My bookmarks",
      "personal.add": "Add",
      "personal.export": "Export",
      "personal.exportTitle": "Download personal bookmarks as JSON",
      "personal.import": "Import",
      "personal.importTitle": "Load personal bookmarks from JSON",
      "personal.empty": "Your personal bookmarks will appear here. They are stored only in this browser and are never sent anywhere.",
      "dialog.title": "New bookmark",
      "dialog.field.title": "Title",
      "dialog.field.url": "Link",
      "dialog.field.urlPh": "wiki.example.com",
      "dialog.field.desc": "Description",
      "dialog.field.access": "Access requirement",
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
      "help.keysTitle": "Keyboard shortcuts",
      "help.keys.digits": "Open a card",
      "help.keys.reorder": "Reorder a personal bookmark",
      "help.keys.search": "Search",
      "help.keys.or": "or",
      "help.keys.esc": "Clear search, cancel drag",
      "card.edit": "Edit",
      "card.editAria": "Edit bookmark {title}",
      "dialog.edit": "Edit bookmark",
      "dialog.save": "Save",
      "toast.updated": "Bookmark \"{title}\" updated — \"Undo\" restores it (~9 s)",
      "reorder.moved": "{title} moved to position {position} of {count}",
      "search.placeholder": "Search — / or Ctrl+K",
      "search.aria": "Search all bookmarks",
      "search.count": "{n} found",
      "search.clear": "Clear",
      "search.clearAria": "Clear search",
      "error.title": "Enter a title.",
      "error.urlEmpty": "Enter a URL.",
      "error.urlFormat": "That doesn't look like a valid URL — check the format (e.g. wiki.example.com).",
      "error.duplicate": "This URL is already bookmarked.",
      "search.noneQuery": "Nothing found for \"{query}\".",
      "card.delete": "Delete bookmark",
      "card.deleteAria": "Delete bookmark {title}",
      "quickLink.fallback": "Status",
      "config.skipped": "Skipped {n} config cards — missing a title or a link.",
      "error.storage": "Browser storage is unavailable — bookmarks are not loaded and will not be saved. Check privacy settings.",
      "error.validate": "Check the title and the link.",
      "error.import": "Import failed: expected a JSON array of bookmarks.",
      "error.config": "Could not read js/config.js. Check its syntax — a stray comma or an unclosed quote. See the browser console (F12) for details.",
      "toast.deleted": "Bookmark \"{title}\" deleted — \"Undo\" restores it (~9 s)",
      "toast.undo": "Undo",
      "toast.imported": "Imported {added}, skipped {skipped} — \"Undo\" restores the previous list (~9 s)",
      "toast.exported": "Download started.",
      "toast.added": "Bookmark added."
    }
  };

  var NAMES = { ru: "Русский", en: "English" };

  var SUFFIXES = ["", "-title", "-placeholder", "-aria-label"];
  var SELECTOR = SUFFIXES.map(function (s) { return "[data-i18n" + s + "]"; }).join(",");

  var root = document.documentElement;
  var sourceLang = root.getAttribute("lang") || "ru";
  var locales = Object.keys(DICT);
  var listeners = [];
  var locale;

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

  // Перевод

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

  function pick(value) {
    if (typeof value !== "object" || value === null) return value == null ? "" : String(value);
    var text = value[locale] != null ? value[locale] : value[sourceLang];
    if (text == null) {
      for (var k in value) if (value[k] != null) { text = value[k]; break; }
    }
    return text == null ? "" : String(text);
  }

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
    root.removeAttribute("data-i18n-pending");
  }

  // Смена языка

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
