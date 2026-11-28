# single-point-of-entry

English | [Русский](README.md)

An everything-in-one-place start page: a single static entry point with links
to your team's or company's services. No backend, no build step, no external
dependencies — fork it, edit the config, and deploy to any static hosting.

## Features

- **Header** — logo, name, a pill link (e.g. infrastructure status), language
  toggle, theme toggle.
- **Service cards** — defined in `js/config.js`, shared with everyone.
- **Personal bookmarks** — everyone adds their own via «Добавить» (Add);
  stored in the browser's `localStorage`, with JSON export/import.
- **Two languages** — Russian and English: the interface is always translated,
  config content is up to the author (`{ru, en}` maps).
- **Theme** — light/dark, persisted in `localStorage`; defaults to the system
  preference.
- **Hotkeys** — «1»–«9», «0» open the first ten cards; badges on the cards
  show the current mapping.
- **Search** — lives in the header and filters both sections by title,
  description, access condition and URL; a live found-counter and a Clear
  button sit next to the field (Esc clears too).
- **Editing** — a personal bookmark can be changed: the pencil on the card
  opens the same form pre-filled with current values.
- **Drag-to-reorder** — personal bookmark order changes by press-and-hold
  (~0.35 s): the card "lifts", neighbors make room, the new order is saved on
  release. Only in the personal section; hotkeys renumber. From the keyboard —
  Alt+↑/↓ on a focused card. The gesture is verified on desktop browsers; on
  real iOS/Android please check: if Safari sends `pointercancel` after the
  cancelled `dragstart`, add `draggable="false"` to personal links (the code
  already does this preemptively).
- Responsive layout (buttons shrink to icons on narrow screens), zero
  trackers and external scripts.

## Quick start

1. Fork the repository (or just copy the files).
2. Open `js/config.js` — the only file you need to edit for basic setup:
   name, accent color, logo, cards, footer.
3. Deploy the static files as-is: GitHub Pages, Netlify, nginx — anything.

### Running locally

No build needed — just open `index.html` in a browser. Or run a local server:

```bash
python3 -m http.server 8000
# → http://localhost:8000
```

## Layout

```
single-point-of-entry/
├── index.html        # markup: header, sections, footer, dialogs; data-i18n attrs
├── .github/
│   └── workflows/    # CI: runs the e2e suite on every push
├── css/
│   └── styles.css    # themes (light/dark via data-theme) and components
├── js/
│   ├── config.js     # CONFIG: name, logo, cards, footer
│   ├── i18n.js       # interface dictionaries (ru/en), language selection
│   └── app.js        # rendering, themes, personal bookmarks, search, drag reorder
├── tests/            # trusted-input e2e suite (see tests/README.md)
├── README.md         # docs (RU)
├── README.en.md      # docs (EN)
├── GLOSSARY.md       # terminology
├── PRODUCT.md        # product frame
├── CHANGELOG.md      # release history
└── LICENSE           # MIT
```

## Cards in the config

```js
{
  title: { ru: "База знаний", en: "Knowledge base" },
  url: "wiki.company.local",
  description: { ru: "Регламенты и инструкции.", en: "Policies and guides." },
  access: "по учётной записи",     // access-condition badge text
  accessLevel: "login",            // badge semantics: "open" | "login" | "request"
  help: "Sign in with your corporate account.\nNo access — ask your manager.", // '?' help
  icon: "📘",                      // emoji before the title (optional)
}
```

The access badge is colored by `accessLevel`: green = open, amber = account
required, neutral = on request (and anything unknown). The `help` field (text
or a `{ru, en}` map, `\n` for line breaks) adds a «?» button to the card:
clicking it opens the help — description, access condition and how to get or
set up access. Without `help` there is no button. The whole card is one link:
clicking anywhere on it opens the service; middle-click and "copy link
address" work like on a normal link. URLs are normalized and only http/https
is allowed — schemes like `javascript:` are rejected at the door. Bookmark
deletion and editing can be undone with a toast (~9 seconds).

**Many cards or a generated list?** No need to touch the template code: the
script order in `<head>` (`i18n → config → app`) is the extension point. Add
your own file between the config and the logic:

```html
<script src="js/config.js"></script>
<script src="js/cards.js"></script> <!-- your file -->
<script src="js/app.js"></script>
```

```js
// js/cards.js — replaces the config's cards:
window.SPOE_CONFIG.cards = [ /* your database or generated list */ ];
```

Upstream adds new optional config fields at the end of the object — so fork
edits and template updates conflict less on merge.

## Languages

The `RU`/`EN` toggle is in the header, next to the theme. On first visit the
language comes from the browser; the choice is persisted in `localStorage`
(key `spoe:locale`).

- **Interface** (buttons, dialogs, headings) is always translated —
  dictionaries live in `js/i18n.js`.
- **Config content** is up to you: a text field can be a plain string (shown
  in every language) or a `{ ru: "...", en: "..." }` map.

```js
title: { ru: "База знаний", en: "Knowledge base" }, // map
description: "Регламенты и инструкции.",            // string — every language
```

**Note:** if you edit the Russian text of a demo card, update or remove its
`en` counterpart — otherwise English-speaking visitors see a stale translation.

Maps are allowed in: `name`, `tagline`, `quickLink.label`, `quickLink.hint`,
`cards[].title` / `description` / `access` / `url`, `footer.support`,
`footer.note`. Plain values only: `accent`, `logoUrl`, `cards[].icon`.

**Adding a language:** add a block to `DICT` and a name to `NAMES` in
`js/i18n.js` — the toggle picks it up automatically. An interface dictionary
is optional for a content-only language, but the language button appears once
`DICT` holds two or more languages.

Not translated: personal bookmark content (user text), `<meta description>`,
the export file name.

## Personal bookmarks

The point of the feature is separating work from personal. Work links live on
the portal: connect to the corporate network, open `start.company.local` —
your work bookmarks are there on any computer. Your personal browser stays
personal: designs, programming and everything else don't mix with work — no
separate browser profiles or tab folders.

- The «Добавить» (Add) button opens a form: title, URL, description, access
  condition, emoji.
- Storage: `localStorage`, key `spoe:personal-bookmarks`.
- «Экспорт» (Export) downloads `personal-bookmarks.json`; «Импорт» (Import)
  merges it with the current bookmarks (no duplicates; `{ru, en}` maps from a
  foreign export resolve to the current language).
- Bookmarks are visible only in the browser where they were created. This is
  deliberate: what everyone needs belongs in the config, not in personal
  copies. To move between computers — export/import; sync is on the roadmap.
- The pencil on a bookmark opens the edit form (same fields, "Edit bookmark"
  heading).
- Bookmark order changes by drag-and-drop: press and hold a card (~0.35 s)
  and drag — neighbors make room, releasing saves the order. Company cards
  are not draggable. While search is active, dragging is off. From the
  keyboard — focus a bookmark and press Alt+↑/↓.
- Emoji in the "Icon" field are trimmed by graphemes via `Intl.Segmenter` —
  multi-codepoint emoji (👨‍👩‍👧, flags) don't break.

## Hotkeys

- «1»–«9», «0» open the first ten cards in a new tab: config cards first,
  then personal bookmarks. A card with a key shows a digit badge in its
  bottom-right corner.
- Cards beyond the tenth get no keys; the mapping is recalculated on every
  render, so badges always show the actual state.
- Keys don't fire in text fields or open dialogs, or together with modifiers
  (Ctrl/Cmd/Alt/Shift) — those combos belong to the system.
- Alt+↑/↓ is the exception: on a focused personal bookmark it swaps the card
  with its neighbor (an accessible alternative to dragging, WCAG 2.2,
  criterion 2.5.7). Alt+←/→ are left alone — they are Back/Forward.

## Customization

- Accent color and logo — the `accent` and `logoUrl` fields in `js/config.js`.
- Favicon — inline SVG data-URI in `index.html`'s `<head>` (change the `fill`).
- Colors and radii — CSS variables at the top of `css/styles.css`.

## Verification

`tests/verify.js` is an e2e suite with **trusted input** — real mouse and
keyboard events via Playwright. The full scenario list lives in
[tests/README.md](tests/README.md).

```bash
cd tests && npm install playwright-core && node verify.js ..
```

The script finds a Chrome/Chromium on its own (or set `CHROME_PATH`). The
same suite runs on every push in GitHub Actions —
`.github/workflows/verify.yml`.

## Roadmap ideas

- edge auto-scroll while dragging a card toward the viewport edge;
- smooth sibling slide during drag (FLIP animation);
- "move earlier/later" buttons in the edit dialog — a reorder fallback for
  screens where the gesture is unavailable;
- section groups (e.g. «Продажи», «ИТ»);
- import preview ("+3 new, 2 skipped") before writing;
- two-digit combos 00–99 for portals with many cards;
- pinning the language in the config for monolingual forks;
- optional sync of personal bookmarks across devices;
- the «?» help as a desktop side panel (≥900px), modal on mobile: the panel
  doesn't block the grid and lets you flip through several cards (the
  "compare services" scenario); the modal stays because it serves the
  dominant scenario — "how do I get into this service" — and native
  `<dialog>` gives accessibility (focus trap, Esc, focus restore) for free;
- a live status indicator: optional `statusApi` in the config (URL + parser),
  the dot colored by actual state.

## License

[MIT](LICENSE)
