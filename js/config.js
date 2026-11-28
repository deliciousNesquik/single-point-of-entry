// ============================================================
// ЕДИНСТВЕННЫЙ ФАЙЛ ДЛЯ БАЗОВОЙ НАСТРОЙКИ ПОРТАЛА.
// Правьте под себя после форка — код трогать не нужно.
// ============================================================
//
// Текстовые поля могут быть:
//   - обычной строкой  -> "База знаний" (показывается на всех языках);
//   - картой языка     -> { ru: "База знаний", en: "Knowledge base" }.
//
// ВАЖНО: меняя текст на карте, обновляйте ОБА языка. Если правите
// только русский — удалите en-вариант, иначе англоязычные посетители
// увидят старый текст из демо-конфига.
//
// Карты допустимы в: name, tagline, quickLink.label, quickLink.hint,
// cards[].title / description / access / url / help, footer.support, footer.note.
// Не карты: accent, logoUrl, cards[].icon, cards[].accessLevel.
//
// cards[].help — необязательная справка для кнопки «?» на карточке:
// что за сервис и как получить/настроить доступ. Переносы строк — \n.
//
// accessLevel — семантика бейджа доступа (необязательно):
//   "open"    — зелёный: доступ сразу;
//   "login"   — янтарный: нужна учётная запись;
//   "request" — нейтральный: доступ по заявке.
// Без поля бейдж нейтральный — не приукрашиваем ограничения.

// Формат .js (а не .json) позволяет объявлять общие значения один раз
// и переиспользовать их в карточках:
var ACCESS_ACCOUNT = { ru: "по учётной записи", en: "company account" };

window.SPOE_CONFIG = {
  // Название портала (в шапке и в заголовке вкладки)
  name: { ru: "Моя компания", en: "My Company" },
  // Подпись под названием
  tagline: { ru: "Инструменты сотрудника", en: "Employee tools" },

  // Акцентный цвет (кружок логотипа, ссылки, кнопки)
  accent: "#E30613",

  // Свой логотип: URL картинки. Пусто — кружок с первой буквой названия.
  // Favicon задаётся отдельно, data-URI в <head> файла index.html.
  logoUrl: "",

  // Ссылка-пилюля в шапке (например, статус инфраструктуры).
  // Блок опционален: удалите его (или поле url) — пилюля исчезнет из шапки.
  quickLink: {
    label: { ru: "Статус сервисов", en: "Service status" },
    url: "https://status.example.com/",
    hint: { ru: "Проверить доступность сервисов", en: "Check service availability" },
  },

  // Базовые карточки сервисов.
  // Поля:
  //   title       — название (обязательно)
  //   url         — ссылка (обязательно, можно без https://; допускается карта {ru, en})
  //   description — описание, что это и зачем
  //   access      — бейдж условия доступа
  //   icon        — эмодзи перед названием (необязательно)
  cards: [
    {
      title: { ru: "База знаний", en: "Knowledge base" },
      url: "https://kb.example.com/",
      description: {
        ru: "Регламенты, инструкции и шаблоны документов.",
        en: "Policies, how-tos and document templates.",
      },
      access: ACCESS_ACCOUNT,
      accessLevel: "login",
      help: {
        ru: "Вход по корпоративной учётной записи.\nНет доступа — заявка руководителю в DOC-V.",
        en: "Sign in with your company account.\nNo access yet — ask your manager via DOC-V.",
      },
    },
    {
      title: { ru: "Чат", en: "Chat" },
      url: "https://chat.example.com/",
      description: {
        ru: "Корпоративный мессенджер: комнаты отделов и обсуждения.",
        en: "Corporate messenger: team rooms and discussions.",
      },
      access: ACCESS_ACCOUNT,
      accessLevel: "login",
    },
    {
      title: { ru: "Почта", en: "Mail" },
      url: "https://mail.example.com/",
      description: {
        ru: "Рабочая почта: письма, календарь, встречи.",
        en: "Work email: messages, calendar, meetings.",
      },
      access: { ru: "по логину", en: "login" },
      accessLevel: "login",
    },
    {
      title: { ru: "Документооборот", en: "Document management" },
      url: "https://docs.example.com/",
      description: {
        ru: "Заявки, заказы, согласования.",
        en: "Requests, orders and approvals.",
      },
      access: { ru: "по заявке", en: "by request" },
      accessLevel: "request",
      help: {
        ru: "Доступ по заявке: руководитель создаёт учётную запись в DOC-V, обычно 1–2 дня.",
        en: "Access by request: your manager creates an account via DOC-V, usually 1–2 days.",
      },
    },
    {
      title: { ru: "Телефонный справочник", en: "Phone directory" },
      url: "https://directory.example.com/",
      description: {
        ru: "Сотрудники, отделы и внутренние номера.",
        en: "Employees, departments and extension numbers.",
      },
      access: { ru: "доступ сразу", en: "open access" },
      accessLevel: "open",
    },
    {
      title: { ru: "ВКС", en: "Video calls" },
      url: "https://meet.example.com/",
      description: {
        ru: "Видеоконференции с коллегами и клиентами — прямо в браузере.",
        en: "Video meetings with colleagues and clients — right in the browser.",
      },
      access: ACCESS_ACCOUNT,
      accessLevel: "login",
    },
    {
      title: { ru: "Обучение", en: "Learning" },
      url: "https://learn.example.com/",
      description: {
        ru: "Курсы и материалы для профессионального роста.",
        en: "Courses and materials for professional growth.",
      },
      access: ACCESS_ACCOUNT,
      accessLevel: "login",
    },
    {
      title: { ru: "Идеи и предложения", en: "Ideas & feedback" },
      url: "https://ideas.example.com/",
      description: {
        ru: "Куда нести предложения по улучшениям.",
        en: "Where to bring improvement ideas.",
      },
      access: { ru: "доступ сразу", en: "open access" },
      accessLevel: "open",
    },
  ],

  // Минимальный подвал
  footer: {
    support: { ru: "ИТ-поддержка: 1000 · 1001", en: "IT support: 1000 · 1001" },
    // Обычная строка — одинакова на всех языках.
    note: "Powered by single-point-of-entry",
  },
};
