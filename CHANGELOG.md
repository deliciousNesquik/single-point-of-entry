# Changelog

All notable changes to this project are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## 1.1.8 — 2026-11-30

### Fixed

- Topbar touch targets are now 44×44 on coarse pointers («?», theme, language,
  quick-link pill, search-clear) instead of 38px.
- Personal-card edit/delete rest at 0.7 opacity (was 0.45 — invisible until
  hover) and reveal fully on `:focus-within`.
- Search failure speaks once: the query echo shows above the company grid;
  the personal echo appears only when the company section has matches. The
  reorder teach tip stays out of the way while a filter is active.
- Success toasts no longer lie when storage is latched broken — nothing was
  saved, so no «добавлено/удалено/импортировано» is announced; the error
  toast is `role="alert"` (assertive).
- RU demo copy widows reworded («и встречи», «номера компании») and
  `.card-desc` gets `text-wrap: pretty` where supported.

### Changed

- Demo config now ships an icon on every card — forks copy a coherent
  reference instead of a half-iconed mix.

## 1.1.7 — 2026-11-30

### Fixed

- `.form-error[hidden]` and `.badge[hidden]` now actually hide: their
  `display: flex` / `inline-block` rules used to override the `hidden`
  attribute, so a stale form error reappeared when the dialog was reopened
  and an empty access badge showed as a gray dash in general help.

### Added

- Help is always one click away: a «?» button in the topbar opens the help
  dialog in general mode — keyboard-shortcuts reference survives any fork
  that trims `card.help`; per-card «?» still opens the card details.
- Import guardrails: duplicates by normalized URL (company, personal, or
  already-imported) are counted as skipped, and every import is undoable for
  ~9 s — the toast restores the pre-import list, mirroring delete/edit undo.

### Changed

- Dominant access level is stated once per section as a muted note
  («Если не указано иное — доступ: …»); badges remain only on deviations.
  Search over access text still works.
- Search input widened to 280px with a compact placeholder («Поиск — «/» или
  Ctrl+K») so the shortcut hint renders unclipped; the full «Поиск по всем
  закладкам» semantics live in `aria-label`.

## 1.1.6 — 2026-11-30

### Fixed

- Dialog placeholders no longer read as entered values: empty fields are
  visibly empty (examples kept only where they teach — URL and icon), and a
  dedicated `--placeholder` token sits dimmer than body text in both themes
  while staying above AA contrast.
- The red accent no longer argues with itself at point of use: the form error
  is a drawn alert-icon message under its field (not floating red text above
  the red submit), and personal-card letter avatars use neutral ink — red on
  cards now means danger (delete) or brand only. The pinned palette in
  PRODUCT.md is unchanged.
- The primary action is visible at rest: every card foot carries a small
  muted ↗ beside the digit chip, turning ink on hover/focus.
- Export toast is honest — «Загрузка файла запущена.» (it cannot know the
  file was actually saved).

### Added

- `/` and Ctrl/Cmd+K are surfaced: the search placeholder names them, and the
  help dialog gained an aggregate keyboard-shortcuts block (digits, Alt+↑/↓,
  search, Esc) with kbd chips.

### Changed

- Demo config showcases the template's own `icon` field on half the cards.
- Short descriptions no longer force two-line voids; card feet stay pinned to
  the row baseline.
- Dark amber access badge background raised to 16% alpha for separation from
  the card fill.

## 1.1.5 — 2026-11-29

### Security / Hardening

- Digit hotkeys (1–9, 0) and bookmarks imported from JSON no longer fall back
  to the raw URL value: only `http(s)` URLs normalized by `normalizeUrl()` are
  opened or stored, so `javascript:`/`data:` values can't slip in.
- Import skips entries whose URL can't be normalized and counts them in
  «пропущено {skipped}» instead of inserting them as-is.
- A failed `localStorage.setItem` now latches the broken-storage flag: later
  writes are blocked (existing data is never overwritten), and the personal
  section shows the same loud persistent error as the read path.

### Added

- Cross-tab consistency: a `storage` listener re-renders bookmarks and applies
  theme changes coming from another browser tab.
- One-time reorder teaching: with the first personal bookmark, a dismissible
  hint above the grid explains hold-and-drag plus Alt+↑/↓; the footer returns
  to support + note only on every viewport. «Понятно» persists the dismissal
  in `localStorage`; the keyboard sentence stays hidden on touch devices.
- `/` and Ctrl/Cmd+K (the RU-layout `л` too) focus the search field.
- Skipped config cards surface as a muted in-page note with a count, not only
  a console warning.

### Changed

- The theme toggle uses drawn SVG sun/moon icons (was unicode glyphs), swapped
  by `data-theme` in CSS; the toggle announces its state via `aria-pressed`.
- Dialogs are labelled via `aria-labelledby` (`#help-dialog`, `#card-dialog`).
- The native WebKit search-cancel ✕ is hidden — clearing is only the
  explicit «Сбросить» button.

### Cleanup

- Dead `.search-clear` font-size declaration removed; duplicate
  `prefers-reduced-motion` blocks merged into one.

## 1.1.4 — 2026-11-28

### Fixed

- The «Сбросить» (Clear) button no longer stays visible after Esc clears
  the search: applyFilter's empty-query early return skipped the button
  update. Esc also keeps focus in the search field now instead of dropping
  it to `<body>`.
- Dialog placeholders are readable in the dark theme: they use `--muted`
  (was the browser-default gray at ~4.1:1 contrast).
- The form error message now sits directly under the failing field instead
  of at the bottom of the dialog.
- Adding a bookmark with a URL that is already present (company or personal,
  excluding the edited one) is blocked with «Такая ссылка уже есть в
  закладках.» — duplicates can no longer slip in through the form.

### Changed

- The toast floats above the sticky footer (was: covering the hint strip).
- On short viewports (≤560px height: 200%-zoom, split view) the footer
  trims padding and font size to keep more of the frame visible.
- The demo config speaks one badge language: «Почта» points at
  `ACCESS_ACCOUNT` instead of an inline «по логину» map.
- The Learning card description no longer ends in a one-word straggler
  ("growth." alone on the last line at common card widths).
- The config header documents the ink/accent color decision (neutral focus
  and hover; red reserved for danger and the primary button) so forks
  inherit it.

### Added

- `urlExists()` guard + 6 new e2e scenarios (43 total: toast/footer
  geometry, short viewport, error placement, duplicate URLs).

## 1.1.3 — 2026-11-28

### Fixed

- The «Сбросить» (Clear) button no longer stays visible after Esc clears the
  search: applyFilter's empty-query early return skipped the button update.
  Esc also keeps focus in the search field now instead of dropping it to
  `<body>`.
- Dialog placeholders are readable in the dark theme: they use `--muted`
  (was the browser-default gray at ~4.1:1 contrast).

### Changed

- The demo config speaks one badge language: «Почта» points at
  `ACCESS_ACCOUNT` instead of an inline «по логину» map.
- The Learning card description no longer ends in a one-word straggler
  ("growth." alone on the last line at common card widths).
- The config header documents the ink/accent color decision (neutral focus
  and hover; red reserved for danger and the primary button) so forks
  inherit it.

## 1.1.2 — 2026-11-28

### Changed

- Demo config restored to neutral placeholders («Моя компания»,
  `example.com` services) after a temporary real-content test fill.
  The neutral fill is the state intended for publishing.
- Phone-directory demo card now uses `directory.example.com` instead of
  a private IP address.
- Publishing hygiene: the URL-format error example no longer references an
  internal hostname (`wiki.example.com` now), and dev-workflow artifacts
  (`.impeccable/`) are untracked.
- CI: the trusted-input suite runs on every push/PR
  (`.github/workflows/verify.yml`, 35 scenarios).

## 1.1.1 — 2026-11-27

### Added

- Per-field form validation: the error names the failing field — empty title,
  empty URL, or a URL that cannot be parsed (including values with spaces,
  which Chromium silently percent-encodes into a broken address). The invalid
  input gets `aria-invalid` + `aria-describedby` and receives focus.
- A visible «Сбросить» (Clear) button next to the search counter.
- `PRODUCT.md`: the product frame (audience, intentional neutrality, storage
  decisions) so design critiques stop re-litigating settled choices.
- The e2e suite grew to 35 scenarios (form validation per field, search
  clear button, personal-section empty state under filter, delete under
  active filter, type scale, coarse-pointer badge hiding).

### Changed

- Card titles step up to 17px (≥1.25× over descriptions); section titles are
  proper 11px-cap eyebrows — no more size inversion with body text.
- Delete/edit buttons are visible at rest at reduced weight (full on
  hover/focus; touch sizing unchanged) — the affordance no longer hides.
- Hotkey badges are hidden on touch devices (`pointer: coarse`), matching
  the footer hint behaviour.

### Fixed

- Under an active search the personal section shows the query-aware empty
  state too — the standing «bookmarks will appear here» text is suppressed
  while filtering.
- Deleting or editing bookmarks under an active filter no longer reveals
  non-matching cards: the filter re-applies after every personal-list
  mutation (before, a re-render showed cards the query should have hidden).

## 1.1.0 — 2026-11-27

### Added

- Live «Найдено: N» counter next to the search field — the result count for
  both sections is visible while typing.
- Trustworthy failure for browser storage: if `localStorage` is unreadable
  (privacy mode, broken JSON), the personal section shows an error banner and
  writes are blocked, instead of silently showing an empty list that the next
  «Добавить» would write over the real data.
- The e2e suite grew to 29 scenarios (search placement and counter, hint
  freshness, delete-focus flow, broken-storage behaviour, phone footer).

### Changed

- Search moved to the header with an explicit scope — «Поиск по всем
  закладкам…»; on narrow screens it takes its own full-width row, and the
  brand no longer truncates.
- On phones (≤560px) the footer collapses to one line (support + «Powered
  by»); keyboard hints are hidden at narrow widths — they are useless there.
- Export/Import buttons keep their text labels on narrow screens: the icons
  alone (↓/↑) differed only by arrow direction.
- Delete/edit toasts now surface the ~9-second undo window in the toast copy.

### Fixed

- Footer hints no longer go stale between full re-renders: deleting the last
  personal bookmark hides them immediately, adding one back shows them.
- Deleting a bookmark moves focus to the toast's «Отменить» button and returns
  it to the bookmark afterwards (before, focus silently fell to `<body>`).

## 1.0.3 — 2026-11-27

### Fixed

- Older engines (Chrome ≤110, Safari ≤16.1, Firefox ESR ≤112) dropped
  `color-mix()` declarations with no fallback: the sticky footer rendered
  with a transparent background, card hover lost its border tint and
  `::selection` was invisible. Every `color-mix` line now sits after a
  plain-color fallback; the frosted footer degrades to an opaque bar.

## 1.0.2 — 2026-11-27

### Changed

- The footer is a sticky bottom bar: «Powered by», the hotkey and drag hints
  are visible without scrolling at any screen height. Compact frosted styling
  (translucent background, backdrop blur, hairline top border); hints wrap on
  narrow screens, keyboard hints stay hidden on touch devices.

## 1.0.1 — 2026-11-27

### Fixed

- A drag no longer sticks to the mouse when the button is released outside
  the window: mousemove with no pressed buttons cancels the drag in any
  state, not only before arming.
- Ctrl+click (the macOS right-click semantic) no longer starts a drag or
  suppresses the context menu on personal bookmarks.
- The drop slot is visible now: its border uses `--muted` (`--line` gave
  ~1.2:1 contrast against the background).
- Focus returns to the dragged bookmark after a drop instead of falling to
  `<body>` (the post-drop re-render detached the node).

### Changed

- Footer hints split in two: the drag hint shows everywhere, the keyboard
  hint (Alt+Arrow) only on hover-capable devices. Wording follows the
  glossary («закладка» for personal items).

## 1.0.0 — 2026-11-27

First tagged release of the start-page template.

### Added

- Company bookmarks from a single-file config (`js/config.js`) — the only file
  a fork author needs to edit; graceful fallbacks for missing optional fields.
- Personal bookmarks in `localStorage`: add/edit/delete, all undoable via toast
  (~9 s); JSON export/import with merge and de-duplication.
- Press-and-hold drag-to-reorder (~350 ms, flow model with a live drop slot)
  for personal bookmarks; safe around scrolling, native link drag and system
  long-press menus.
- Keyboard reorder Alt+ArrowUp/ArrowDown on a focused personal bookmark with
  an `aria-live` announcement (WCAG 2.2, criterion 2.5.7).
- Hotkeys «1»–«9», «0» open the first ten cards; positional digit badges,
  recalculated on every render.
- Search filter across both sections (Esc clears, empty state echoes the
  query).
- RU/EN interface with pre-paint locale resolution; config text fields accept
  `{ru, en}` maps.
- Light/dark themes; status pill; per-card «?» help dialog; access-level
  badges (open / login / request).
- URL normalization with an http/https allowlist — imported `javascript:` or
  `data:` URLs cannot execute.
- Emoji icons are trimmed by graphemes (`Intl.Segmenter`) — multi-codepoint
  emoji survive.
- Extension point between config and app (`js/cards.js`) for generated or
  large bookmark lists.
- Trusted-input e2e suite (`tests/verify.js`, 18 scenarios) with real mouse
  and keyboard events.

### Fixed

- Hotkey badges no longer vanish after the first edit/delete/reorder
  (assignment is positional and recomputed on every render).
- The first click after a drag is no longer swallowed (post-drop re-render
  detaches the dragged node, so no click event fires and the one-shot
  suppressor stayed armed).
- Edit → «Отменить» no longer duplicates the bookmark (undo replaces by id).
- Footer hotkeys hint stays visible for forks without company cards.
- A broken config no longer shifts personal hotkey badges by one.
- Dragging a bookmark whose id is missing from storage is a safe no-op.
- Ids containing quotes no longer lose focus and live announcements on
  keyboard reorder.

### Security

- Bookmark URLs are normalized and allowlisted to http/https; `javascript:`
  and `data:` schemes from a malicious import are rejected on entry.
