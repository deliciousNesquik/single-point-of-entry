'use strict';
/*
 * Trusted-input e2e-проверка шаблона: настоящие события мыши и клавиатуры
 * (Playwright), а не синтетика — синтетические PointerEvent не видят
 * реальные клики браузера и пропускают целый класс багов.
 *
 * Запуск:  cd tests && npm i playwright-core && node verify.js ..
 * Браузер: ищется Chrome/Chromium автоматически; можно указать
 *          CHROME_PATH=/путь/к/браузеру. Приложению сборка не нужна.
 *
 * Покрывает: drag «потоком» (удержание → lift → placeholder → drop),
 * подавление клика после drag, медленный тап (ссылка открывается),
 * клавиатурное перемещение Alt+↑/↓ (фокус, live-регион, границы),
 * фильтр блокирует reorder, Escape-откат, инертность карточек компании,
 * draggable="false" на личных ссылках, undo правки без дубликатов,
 * форк без карточек компании (подсказка хоткеев), битый конфиг (бейджи),
 * рукописные id (числовой и с кавычкой).
 */

const { chromium } = require('playwright-core');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(process.argv[2] || '..');
const PORT = 8177;
const HOLD_MS = 450; // больше порога взведения (350 мс)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findInPlaywrightCache() {
  // Кэш playwright: берём любую установленную ревизию Chromium
  // (новейшую), независимо от версии самой playwright-core.
  const home = process.env.HOME || '';
  const roots = [
    home ? path.join(home, 'Library/Caches/ms-playwright') : null, // macOS
    home ? path.join(home, '.cache/ms-playwright') : null,         // Linux
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'ms-playwright') : null, // Windows
  ].filter(Boolean);
  const binaryNames = ['chrome-headless-shell', 'Chromium', 'Google Chrome for Testing', 'chrome'];
  for (let r = 0; r < roots.length; r++) {
    let versions;
    try { versions = fs.readdirSync(roots[r]); } catch (e) { continue; }
    const chromiumDirs = versions.filter((d) => d.indexOf('chromium') === 0).sort().reverse();
    for (let v = 0; v < chromiumDirs.length; v++) {
      const stack = [path.join(roots[r], chromiumDirs[v])];
      while (stack.length) {
        const cur = stack.pop();
        let entries;
        try { entries = fs.readdirSync(cur); } catch (e) { continue; }
        for (let i = 0; i < entries.length; i++) {
          const full = path.join(cur, entries[i]);
          let stat;
          try { stat = fs.statSync(full); } catch (e) { continue; }
          if (stat.isDirectory()) stack.push(full);
          else if (binaryNames.indexOf(entries[i]) >= 0) return full;
        }
      }
    }
  }
  return null;
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  for (let i = 0; i < candidates.length; i++) {
    try { if (fs.existsSync(candidates[i])) return candidates[i]; } catch (e) { /* ignore */ }
  }
  return findInPlaywrightCache();
}

const SEED3 = [{ id: 'k1', title: 'A', url: 'https://a.example.com/' }, { id: 'k2', title: 'B', url: 'https://b.example.com/' }, { id: 'k3', title: 'C', url: 'https://c.example.com/' }];

(async () => {
  const server = http.createServer((req, res) => {
    const fp = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    fs.readFile(fp, (e, d) => {
      if (e) { res.writeHead(404); return res.end(); }
      res.writeHead(200, {
        'Content-Type': fp.endsWith('.html') ? 'text/html' : fp.endsWith('.js') ? 'text/javascript' : fp.endsWith('.css') ? 'text/css' : 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(d);
    });
  });
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

  const exe = findChrome();
  const browser = await chromium.launch(exe ? { headless: true, executablePath: exe } : { headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1400 }, locale: 'en-US' });
  // Внешние ссылки открываются в попапе — отдаём заглушку, чтобы попап закоммитился.
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.fulfill({ body: '<html><body>ok</body></html>', contentType: 'text/html' }));
  const page = await ctx.newPage();
  page.setDefaultTimeout(3000);

  const checks = [];
  const check = (name, pass, detail) => checks.push({ name, pass, detail });

  const seed = (list) => page.evaluate((l) => localStorage.setItem('spoe:personal-bookmarks', JSON.stringify(l)), list);
  const load = async (configBody, expectCards) => {
    if (configBody) {
      await page.route('**/js/config.js', (r) => r.fulfill({ body: configBody, contentType: 'text/javascript' }));
    } else {
      await page.unroute('**/js/config.js');
    }
    await page.goto('http://127.0.0.1:' + 8177 + '/index.html?v=' + Math.random());
    await page.waitForSelector('#personal-cards', { state: 'attached' });
    if (expectCards !== false) await page.waitForSelector('#personal-cards .card');
  };
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('spoe:personal-bookmarks')).map((x) => x.id));
  const center = (sel) => page.evaluate((sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);

  // Разогрев: первый заход, посев, перезагрузка
  await page.goto('http://127.0.0.1:' + 8177 + '/index.html');
  await page.waitForSelector('#personal-cards', { state: 'attached' });
  await seed(SEED3);
  await load();

  // --- 1. Drag «потоком»: удержание → перенос → drop → чистое состояние → клик жив
  {
    const themeBefore = await page.evaluate(() => document.documentElement.getAttribute('data-theme') || 'auto');
    const k1 = await center('#personal-cards .card[data-id="k1"]');
    const k3 = await center('#personal-cards .card[data-id="k3"]');
    await page.mouse.move(k1.x, k1.y); await page.mouse.down(); await sleep(HOLD_MS);
    const armed = await page.evaluate(() => !!document.querySelector('.drag-armed'));
    await page.mouse.move(k3.x + 15, k3.y, { steps: 14 }); await sleep(50);
    const started = await page.evaluate(() => !!document.querySelector('.dragging') && !!document.querySelector('.drop-slot'));
    await page.mouse.up(); await sleep(200);
    const order = await stored();
    const clean = await page.evaluate(() => ({ slot: !!document.querySelector('.drop-slot'), dragging: !!document.querySelector('.dragging'), body: document.body.classList.contains('is-dragging') }));
    await page.click('#theme-toggle'); await sleep(150);
    const themeAfter = await page.evaluate(() => document.documentElement.getAttribute('data-theme') || 'auto');
    check('drag: порядок после drop', JSON.stringify(order) === JSON.stringify(['k2', 'k3', 'k1']), JSON.stringify(order));
    check('drag: armed → dragging+drop-slot', armed && started, 'armed=' + armed + ' started=' + started);
    check('drag: состояние снято после drop', !clean.slot && !clean.dragging && !clean.body, JSON.stringify(clean));
    check('drag: первый клик после drag работает', themeAfter !== themeBefore, 'theme ' + themeBefore + ' → ' + themeAfter);
  }

  // --- 2. Медленный тап: взведён-но-неподвижен = обычный клик, ссылка открывается
  {
    await seed(SEED3); await load();
    const pagesBefore = ctx.pages().length;
    const k1 = await center('#personal-cards .card[data-id="k1"]');
    await page.mouse.move(k1.x, k1.y); await page.mouse.down(); await sleep(HOLD_MS + 100); await page.mouse.up(); await sleep(400);
    const comp = await center('#cards .card');
    await page.mouse.click(comp.x, comp.y); await sleep(400);
    const popups = ctx.pages().length - pagesBefore;
    const order = await stored();
    check('медленный тап: порядок не изменился, клики открывают ссылки', popups >= 1 && order[0] === 'k1', 'popups=' + popups + ' order0=' + order[0]);
  }

  // --- 3. Клавиатура: Alt+↑/↓ с возвратом фокуса, live-регион, граница
  {
    await seed(SEED3); await load();
    await page.focus('#personal-cards .card[data-id="k1"] .card-link');
    await page.keyboard.press('Alt+ArrowDown'); await sleep(150);
    const moved = await stored();
    const focusOn = await page.evaluate(() => { const c = document.activeElement.closest('.card'); return c ? c.getAttribute('data-id') : document.activeElement.tagName; });
    const live = await page.evaluate(() => document.getElementById('reorder-live').textContent);
    check('клавиатура: Alt+↓ переставляет', JSON.stringify(moved) === JSON.stringify(['k2', 'k1', 'k3']), JSON.stringify(moved));
    check('клавиатура: фокус возвращён, live-текст есть', focusOn === 'k1' && live.indexOf('A') >= 0, 'focus=' + focusOn + ' live="' + live + '"');
    await page.focus('#personal-cards .card[data-id="k2"] .card-link');
    await page.keyboard.press('Alt+ArrowUp'); await sleep(100);
    const noop = await stored();
    check('клавиатура: граница сверху — no-op', JSON.stringify(noop) === JSON.stringify(['k2', 'k1', 'k3']), JSON.stringify(noop));
  }

  // --- 4. Фильтр блокирует клавиатуру и drag; снятие фильтра возвращает
  {
    await page.fill('#search', 'a.example'); await sleep(100);
    await page.focus('#personal-cards .card[data-id="k1"] .card-link');
    await page.keyboard.press('Alt+ArrowDown'); await sleep(100);
    const kbOrder = await stored();
    const f = await center('#personal-cards .card[data-id="k1"]');
    await page.mouse.move(f.x, f.y); await page.mouse.down(); await sleep(HOLD_MS);
    const armed = await page.evaluate(() => !!document.querySelector('.drag-armed'));
    await page.mouse.up(); await sleep(100);
    await page.fill('#search', ''); await sleep(150);
    const visible = await page.evaluate(() => document.querySelectorAll('#cards .card:not([hidden])').length);
    // количество карточек компании берём из конфига — считаем до фильтра
    const total = await page.evaluate(() => document.querySelectorAll('#cards .card').length);
    check('фильтр: блокирует клавиатуру и drag', JSON.stringify(kbOrder) === JSON.stringify(['k2', 'k1', 'k3']) && !armed, 'order=' + JSON.stringify(kbOrder) + ' armed=' + armed);
    check('фильтр: после снятия видны все карточки компании', visible === total, 'visible=' + visible + '/' + total);
  }

  // --- 5. Escape в середине drag откатывает
  {
    const k1 = await center('#personal-cards .card[data-id="k1"]');
    await page.mouse.move(k1.x, k1.y); await page.mouse.down(); await sleep(HOLD_MS);
    await page.mouse.move(k1.x + 40, k1.y + 10, { steps: 8 });
    await page.keyboard.press('Escape'); await sleep(100);
    await page.mouse.up(); await sleep(150);
    const order = await stored();
    const clean = await page.evaluate(() => ({ slot: !!document.querySelector('.drop-slot'), dragging: !!document.querySelector('.dragging') }));
    check('Escape: порядок цел, состояние чисто', JSON.stringify(order) === JSON.stringify(['k2', 'k1', 'k3']) && !clean.slot && !clean.dragging, JSON.stringify({ order, clean }));
  }

  // --- 6. Карточки компании инертны к удержанию
  {
    const comp = await center('#cards .card');
    await page.mouse.move(comp.x, comp.y); await page.mouse.down(); await sleep(HOLD_MS);
    const armed = await page.evaluate(() => !!document.querySelector('.drag-armed, .dragging, .drop-slot'));
    await page.mouse.up(); await sleep(100);
    check('компания: удержание ничего не взводит', !armed, 'armed=' + armed);
  }

  // --- 7. Личные ссылки несут draggable="false" (iOS-фолбэк)
  {
    const ok = await page.evaluate(() => [...document.querySelectorAll('#personal-cards .card-link')].map((a) => a.getAttribute('draggable')).every((v) => v === 'false'));
    check('iOS-фолбэк: draggable=false на личных ссылках', ok);
  }

  // --- 8. Правка → «Отменить» не дублирует закладку
  {
    await seed(SEED3); await load();
    await page.evaluate(() => document.querySelector('#personal-cards .card[data-id="k2"] .card-edit').click());
    await page.fill('#f-title', 'B2-edited');
    await page.click('#card-dialog-submit'); await sleep(150);
    await page.click('#toast-undo'); await sleep(150);
    const titles = await page.evaluate(() => JSON.parse(localStorage.getItem('spoe:personal-bookmarks')).map((x) => x.title));
    const unique = await page.evaluate(() => { const l = JSON.parse(localStorage.getItem('spoe:personal-bookmarks')); return new Set(l.map((x) => x.id)).size === l.length; });
    check('undo правки: без дубликатов, значение вернулось', unique && titles.join(',') === 'A,B,C', JSON.stringify(titles));
  }

  // --- 9. Форк без карточек компании: подсказка хоткеев живёт
  {
    await page.evaluate(() => localStorage.setItem('spoe:personal-bookmarks', JSON.stringify([{ id: 'k1', title: 'A', url: 'https://a.example.com/' }])));
    await load('window.SPOE_CONFIG = { name: "T", cards: [] };');
    const r = await page.evaluate(() => ({ badge: (document.querySelector('#personal-cards .card-key') || {}).textContent || null, teach: !document.getElementById('teach-reorder').hidden }));
    check('форк без компаний: бейдж «1» и teach-подсказка видны', r.badge === '1' && r.teach, JSON.stringify(r));
  }

  // --- 10. Битый конфиг: error-<p> не сдвигает личные бейджи
  {
    await seed(SEED3);
    await load('window.SPOE_CONFIG = "broken";');
    const r = await page.evaluate(() => ({ err: !!document.querySelector('#cards > p'), badge: (document.querySelector('#personal-cards .card-key') || {}).textContent || null }));
    check('битый конфиг: первый личный бейдж — «1»', r.err && r.badge === '1', JSON.stringify(r));
  }

  // --- 11. Рукописный импорт: числовой id — drag безопасный no-op
  {
    await page.unroute('**/js/config.js');
    await page.evaluate(() => localStorage.setItem('spoe:personal-bookmarks', JSON.stringify([{ id: 'k1', title: 'A', url: 'https://a.example.com/' }, { id: 42, title: 'N', url: 'https://n.example.com/' }, { id: 'k3', title: 'C', url: 'https://c.example.com/' }])));
    await load();
    const n = await center('#personal-cards .card[data-id="42"]');
    const k1 = await center('#personal-cards .card[data-id="k1"]');
    await page.mouse.move(n.x, n.y); await page.mouse.down(); await sleep(HOLD_MS);
    await page.mouse.move(k1.x - 15, k1.y, { steps: 10 }); await page.mouse.up(); await sleep(200);
    const order = await stored();
    check('числовой id: drag — no-op без порчи порядка', JSON.stringify(order) === JSON.stringify(['k1', 42, 'k3']), JSON.stringify(order));
  }

  // --- 12. Рукописный импорт: id с кавычкой — фокус и live-регион живы
  {
    await page.evaluate(() => localStorage.setItem('spoe:personal-bookmarks', JSON.stringify([{ id: 'k"1', title: 'A', url: 'https://a.example.com/' }, { id: 'k2', title: 'B', url: 'https://b.example.com/' }])));
    await load();
    await page.evaluate(() => { const cards = document.querySelectorAll('#personal-cards .card'); for (let i = 0; i < cards.length; i++) { if (cards[i].getAttribute('data-id') === 'k"1') { cards[i].querySelector('.card-link').focus(); break; } } });
    await page.keyboard.press('Alt+ArrowDown'); await sleep(150);
    const r = await page.evaluate(() => ({ focus: document.activeElement.tagName + (document.activeElement.closest('.card') ? ':' + document.activeElement.closest('.card').getAttribute('data-id') : ''), live: document.getElementById('reorder-live').textContent }));
    check('id с кавычкой: фокус и live-регион работают', r.focus === 'A:k"1' && r.live.indexOf('A') >= 0, JSON.stringify(r));
  }

  // --- 13. M1: мышь без нажатой кнопки в середине drag — отмена, призрак не липнет
  {
    await seed(SEED3); await load();
    const k1 = await center('#personal-cards .card[data-id="k1"]');
    await page.mouse.move(k1.x, k1.y); await page.mouse.down(); await sleep(HOLD_MS);
    await page.mouse.move(k1.x + 40, k1.y + 10, { steps: 6 });
    const started = await page.evaluate(() => !!document.querySelector('.dragging'));
    // потерянный pointerup: движение мыши с отпущенной кнопкой
    await page.evaluate(() => { const el = document.querySelector('.dragging'); if (!el) return; const r = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, isPrimary: true, pointerType: 'mouse', buttons: 0, clientX: r.left + 10, clientY: r.top + 10 })); });
    await sleep(150);
    const still = await page.evaluate(() => !!document.querySelector('.dragging'));
    const order = await stored();
    check('M1: mousemove с buttons=0 отменяет drag', started && !still && JSON.stringify(order) === JSON.stringify(['k1', 'k2', 'k3']), 'started=' + started + ' still=' + still + ' order=' + JSON.stringify(order));
  }

  // --- 14. M2: Ctrl+click (macOS = правый клик) не взводит drag
  {
    await seed(SEED3); await load();
    const k1 = await center('#personal-cards .card[data-id="k1"]');
    await page.keyboard.down('Control');
    await page.mouse.move(k1.x, k1.y); await page.mouse.down(); await sleep(HOLD_MS);
    const armed = await page.evaluate(() => !!document.querySelector('.drag-armed, .dragging'));
    await page.mouse.up(); await page.keyboard.up('Control'); await sleep(150);
    const order = await stored();
    check('M2: Ctrl+удержание не взводит drag', !armed && JSON.stringify(order) === JSON.stringify(['k1', 'k2', 'k3']), 'armed=' + armed);
  }

  // --- 15. M8: слот посадки различим — цвет границы = --muted, не --line
  {
    const r = await page.evaluate(() => { const probe = document.createElement('div'); probe.style.borderTopColor = 'var(--muted)'; document.body.appendChild(probe); const muted = getComputedStyle(probe).borderTopColor; probe.remove(); const d = document.createElement('div'); d.className = 'drop-slot'; document.body.appendChild(d); const border = getComputedStyle(d).borderTopColor; d.remove(); return { border, muted }; });
    check('M8: слот посадки окрашен --muted (видим)', r.border === r.muted, JSON.stringify(r));
  }

  // --- 16. M9: после drop фокус на перетащенной закладке, а не в <body>
  {
    await seed(SEED3); await load();
    const k1 = await center('#personal-cards .card[data-id="k1"]');
    const k3 = await center('#personal-cards .card[data-id="k3"]');
    await page.mouse.move(k1.x, k1.y); await page.mouse.down(); await sleep(HOLD_MS);
    await page.mouse.move(k3.x + 15, k3.y, { steps: 12 }); await page.mouse.up(); await sleep(200);
    const focusOn = await page.evaluate(() => { const c = document.activeElement.closest('.card'); return c ? c.getAttribute('data-id') : document.activeElement.tagName; });
    check('M9: после drop фокус на перемещённой закладке', focusOn === 'k1', 'focus=' + focusOn);
  }

  // --- 17. Teach: drag-часть без Alt, клавиатурная отдельно, «Понятно» прячет и ставит флаг
  {
    try {
      await seed(SEED3); await load();
      const r1 = await page.evaluate(() => ({ visible: !document.getElementById('teach-reorder').hidden, msg: document.getElementById('teach-reorder-msg').textContent, kb: document.getElementById('teach-reorder-kb').textContent }));
      await page.click('#teach-reorder-ok'); await sleep(120);
      const r2 = await page.evaluate(() => ({ hidden: document.getElementById('teach-reorder').hidden, flag: localStorage.getItem('spoe:teach-reorder') }));
      check('teach: drag-часть без Alt, клавиатурная отдельно, «Понятно» прячет и ставит флаг', r1.visible && r1.msg.indexOf('Alt') < 0 && r1.msg.indexOf('drag') >= 0 && r1.kb.indexOf('Alt') >= 0 && r2.hidden && r2.flag === 'done', JSON.stringify({ r1, r2 }));
    } catch (e) {
      check('teach: drag-часть без Alt, клавиатурная отдельно, «Понятно» прячет и ставит флаг', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 18. Футер виден без прокрутки: «Powered by» и подсказки в кадре
  // (вьюпорт ноутбучной высоты — на 1400px всё влезает и без фикса)
  {
    await page.setViewportSize({ width: 1280, height: 800 });
    const r = await page.evaluate(() => { const f = document.querySelector('.footer').getBoundingClientRect(); const n = document.getElementById('footer-note'); const nr = n.getBoundingClientRect(); return { footerTop: Math.round(f.top), footerBottom: Math.round(f.bottom), vh: window.innerHeight, noteVisible: nr.top >= 0 && nr.bottom <= window.innerHeight && nr.height > 0 }; });
    check('футер: виден без прокрутки, «Powered by» в кадре', r.footerTop < r.vh && r.footerBottom <= r.vh + 1 && r.noteVisible, JSON.stringify(r));
  }


  // --- 19. Поиск в топбаре: область «всё», живой счётчик найденного
  {
    await page.setViewportSize({ width: 1280, height: 800 });
    await seed(SEED3); await load();
    const r = await page.evaluate(() => ({
      inTopbar: !!document.getElementById('search').closest('header'),
      placeholder: document.getElementById('search').placeholder,
      aria: document.getElementById('search').getAttribute('aria-label'),
      brandTruncated: (() => { const b = document.querySelector('.brand-name'); return b ? b.scrollWidth > b.clientWidth + 1 : false; })()
    }));
    await page.fill('#search', 'a.example'); await sleep(120);
    const count = await page.evaluate(() => { const c = document.getElementById('search-count'); return { hidden: c ? c.hidden : null, text: c ? c.textContent : null }; });
    await page.fill('#search', ''); await sleep(120);
    const countHiddenAfter = await page.evaluate(() => { const c = document.getElementById('search-count'); return c ? c.hidden : null; });
    check('поиск: в топбаре, «по закладкам», счётчик живой', r.inTopbar && /закладк|bookmark/i.test(r.aria) && !r.brandTruncated && count.hidden === false && count.text.length > 0 && countHiddenAfter === true, JSON.stringify({ r, count, countHiddenAfter }));
  }

  // --- 20. Teach-флаг переживает перезагрузку; без закладок подсказки нет
  {
    try {
      await seed([]); await load(null, false);
      const emptyHidden = await page.evaluate(() => document.getElementById('teach-reorder').hidden);
      await seed([{ id: 'k1', title: 'A', url: 'https://a.example.com/' }]); await load();
      const afterFlag = await page.evaluate(() => document.getElementById('teach-reorder').hidden);
      check('teach: без закладок скрыта, с флагом не возвращается после перезагрузки', emptyHidden && afterFlag, JSON.stringify({ emptyHidden, afterFlag }));
    } catch (e) {
      check('teach: без закладок скрыта, с флагом не возвращается после перезагрузки', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 21. Удаление: фокус на «Отменить», undo возвращает закладку и фокус
  {
    await seed([{ id: 'k1', title: 'A', url: 'https://a.example.com/' }, { id: 'k2', title: 'B', url: 'https://b.example.com/' }]); await load();
    await page.click('#personal-cards .card[data-id="k2"] .card-del'); await sleep(120);
    const r1 = await page.evaluate(() => ({ focus: document.activeElement.id || document.activeElement.tagName, toast: document.getElementById('toast-msg').textContent }));
    await page.click('#toast-undo'); await sleep(150);
    const r2 = await page.evaluate(() => ({ stored: JSON.parse(localStorage.getItem('spoe:personal-bookmarks')).map((x) => x.id), focus: (() => { const c = document.activeElement.closest('.card'); return c ? c.getAttribute('data-id') : document.activeElement.tagName; })() }));
    check('удаление: фокус на «Отменить» (~9 с в тексте), undo вернул закладку и фокус', r1.focus === 'toast-undo' && r1.toast.indexOf('9') >= 0 && JSON.stringify(r2.stored) === JSON.stringify(['k1', 'k2']) && r2.focus === 'k2', JSON.stringify({ r1, r2 }));
  }

  // --- 22. Битое хранилище: громкая ошибка, запись не затирает данные
  {
    await page.evaluate(() => localStorage.setItem('spoe:personal-bookmarks', '{broken json'));
    await load(null, false);
    const err = await page.evaluate(() => ({ text: document.getElementById('personal-empty').textContent, visible: !document.getElementById('personal-empty').hidden }));
    await page.click('#add-card-btn');
    await page.fill('#f-title', 'Test');
    await page.fill('#f-url', 'https://t.example.com/');
    await page.click('#card-dialog-submit'); await sleep(200);
    const raw = await page.evaluate(() => localStorage.getItem('spoe:personal-bookmarks'));
    check('битое хранилище: ошибка видна, запись не затирает данные', err.visible && /Хранилище|storage/i.test(err.text) && raw === '{broken json', JSON.stringify({ err, raw }));
  }

  // --- 23. Телефон 390×844: футер одной строкой, подписи кнопок видны
  {
    await seed(SEED3);
    await page.setViewportSize({ width: 390, height: 844 });
    await load();
    const r = await page.evaluate(() => { const f = document.querySelector('.footer').getBoundingClientRect(); const hints = ['footer-hotkeys', 'footer-reorder', 'footer-reorder-kb'].map((id) => document.getElementById(id)); return { h: Math.round(f.height), hintsGone: hints.every((x) => x === null), labelVisible: (() => { const l = document.querySelector('#export-btn .btn-label'); return !!l && getComputedStyle(l).display !== 'none'; })() }; });
    check('мобилка: футер ≤ 44px и без подсказок, подписи Экспорт/Импорт видны', r.h <= 44 && r.hintsGone && r.labelVisible, JSON.stringify(r));
    await page.setViewportSize({ width: 1280, height: 800 });
  }


  // --- 24. Форма: ошибка называет поле, aria-invalid, фокус на первом невалидном
  {
    try {    await page.click('#add-card-btn');
    await page.click('#card-dialog-submit'); await sleep(120);
    const e1 = await page.evaluate(() => ({ invalid: document.getElementById('f-title').getAttribute('aria-invalid'), focus: document.activeElement.id, err: document.getElementById('form-error').textContent, describedby: document.getElementById('f-title').getAttribute('aria-describedby') }));
    await page.fill('#f-title', 'Тестовая');
    await page.click('#card-dialog-submit'); await sleep(120);
    const e2 = await page.evaluate(() => ({ invalid: document.getElementById('f-url').getAttribute('aria-invalid'), focus: document.activeElement.id, err: document.getElementById('form-error').textContent, open: document.getElementById('card-dialog').open }));
    await page.fill('#f-url', 'abc def!!');
    await page.click('#card-dialog-submit'); await sleep(120);
    const e3 = await page.evaluate(() => ({ invalid: document.getElementById('f-url').getAttribute('aria-invalid'), focus: document.activeElement.id, err: document.getElementById('form-error').textContent, open: document.getElementById('card-dialog').open }));
    // финальный шаг — на свежей странице, чтобы не зависеть от состояния диалога
    await load();
    await page.click('#add-card-btn');
    await page.fill('#f-title', 'Тестовая');
    await page.fill('#f-url', 'https://ok.example.com/');
    await page.click('#card-dialog-submit'); await sleep(150);
    const closed = await page.evaluate(() => !document.getElementById('card-dialog').open);
          check('форма: ошибка называет поле, aria-invalid + фокус на невалидном', e1.invalid === 'true' && e1.focus === 'f-title' && e1.err === 'Enter a title.' && e1.describedby === 'form-error' && e2.invalid === 'true' && e2.focus === 'f-url' && e2.err === 'Enter a URL.' && e2.open === true && /valid URL/i.test(e3.err) && e3.open === true && closed, JSON.stringify({ e1, e2, e3, closed }));
    } catch (e) {
      check('форма: ошибка называет поле, aria-invalid + фокус на невалидном', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 25. Кнопка очистки поиска рядом со счётчиком
  {
    try {    await page.fill('#search', 'по'); await sleep(120);
    const visible = await page.evaluate(() => { const b = document.getElementById('search-clear'); return b ? !b.hidden : null; });
    await page.click('#search-clear'); await sleep(120);
    const r = await page.evaluate(() => ({ q: document.getElementById('search').value, countHidden: document.getElementById('search-count').hidden, focus: document.activeElement.id }));
          check('поиск: «Сбросить» очищает и возвращает фокус в поле', visible === true && r.q === '' && r.countHidden === true && r.focus === 'search', JSON.stringify({ visible, r }));
    } catch (e) {
      check('поиск: «Сбросить» очищает и возвращает фокус в поле', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 26. Пусто в обеих секциях под фильтром: одно эхо над компанией
  {
    try {
      await page.evaluate(() => localStorage.setItem('spoe:personal-bookmarks', '[]'));
      await page.goto('http://127.0.0.1:' + 8177 + '/index.html?v=' + Math.random()); await page.waitForSelector('#personal-cards', { state: 'attached' });
      await page.fill('#search', 'почта'); await sleep(120);
      const r = await page.evaluate(() => ({ standing: !document.getElementById('personal-empty').hidden, personalEcho: !document.getElementById('personal-filter-empty').hidden, companyEcho: !document.getElementById('company-filter-empty').hidden, echo: document.getElementById('company-filter-empty').textContent }));
      check('пусто в обеих секциях: одно эхо — над компанией, личное скрыто', !r.standing && !r.personalEcho && r.companyEcho && /почта/i.test(r.echo), JSON.stringify(r));
      await page.fill('#search', ''); await sleep(120);
    } catch (e) {
      check('пусто в обеих секциях: одно эхо — над компанией, личное скрыто', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 27. Удаление под активным фильтром: несоответствующие карточки остаются скрытыми
  {
    try {    await seed([{ id: 'k1', title: 'Alpha', url: 'https://a.example.com/' }, { id: 'k2', title: 'Beta', url: 'https://b.example.com/' }]); await load();
    await page.fill('#search', 'alpha'); await sleep(120);
    const before = await page.evaluate(() => ({ k1: !document.querySelector('#personal-cards .card[data-id="k1"]').hidden, k2: !document.querySelector('#personal-cards .card[data-id="k2"]').hidden }));
    await page.click('#personal-cards .card[data-id="k1"] .card-del'); await sleep(150);
    const after = await page.evaluate(() => ({ k2: !document.querySelector('#personal-cards .card[data-id="k2"]').hidden, personalEcho: !document.getElementById('personal-filter-empty').hidden, companyEcho: !document.getElementById('company-filter-empty').hidden }));
          check('удаление под фильтром: оставшиеся скрыты, эхо единственное — над компанией', before.k1 && !before.k2 && !after.k2 && !after.personalEcho && after.companyEcho, JSON.stringify({ before, after }));
    } catch (e) {
      check('удаление под фильтром: оставшиеся несоответствия остаются скрыты, эхо видно', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 28. Типографика: заголовок карточки ≥1.25 к описанию; на таче бейджей хоткеев нет
  {
    try {
      const ratio = await page.evaluate(() => { const t = parseFloat(getComputedStyle(document.querySelector('.card-title')).fontSize); const d = parseFloat(getComputedStyle(document.querySelector('.card-desc')).fontSize); return Math.round((t / d) * 100) / 100; });
      check('типографика: заголовок ≥1.25× описания', ratio >= 1.25, 'ratio=' + ratio);
      const touch = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const tp = await touch.newPage();
      await tp.goto('http://127.0.0.1:' + 8177 + '/index.html'); await tp.waitForSelector('#personal-cards', { state: 'attached' });
      await tp.evaluate(() => localStorage.setItem('spoe:personal-bookmarks', JSON.stringify([{ id: 'k1', title: 'A', url: 'https://a.example.com/' }])));
      await tp.reload(); await tp.waitForSelector('#personal-cards .card');
      const coarse = await tp.evaluate(() => matchMedia('(pointer: coarse)').matches);
      const badgeVisible = await tp.evaluate(() => { const b = document.querySelector('#personal-cards .card-key'); return b ? getComputedStyle(b).display !== 'none' : false; });
      check('тач: бейджи хоткеев скрыты (coarse)', coarse === true && !badgeVisible, 'coarse=' + coarse + ' badgeVisible=' + badgeVisible);
      await touch.close();
    } catch (e) {
      check('тач: бейджи хоткеев скрыты (coarse)', false, 'error: ' + String(e).slice(0, 140));
    }
  }


  console.log('DBG: reached 29');
  // --- 29. Esc в поиске: «Сбросить» прячется, фокус остаётся в поле
  {
    try {
      await page.click('#search'); await sleep(80);
      await page.fill('#search', 'по'); await sleep(100);
      const before = await page.evaluate(() => ({ clear: !document.getElementById('search-clear').hidden, focus: document.activeElement.id }));
      await page.keyboard.press('Escape'); await sleep(120);
      const after = await page.evaluate(() => ({ q: document.getElementById('search').value, clear: !document.getElementById('search-clear').hidden, focus: document.activeElement.id }));
      console.log('DBG29 values:', JSON.stringify({ before, after }));
      check('Esc: запрос очищен, «Сбросить» скрыт, фокус в поле', before.clear === true && after.q === '' && after.clear === false && after.focus === 'search', JSON.stringify({ before, after }));
    } catch (e) {
      check('Esc: запрос очищен, «Сбросить» скрыт, фокус в поле', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 30. Тёмная тема: плейсхолдеры читаемы, но не выглядят введённым значением (= --placeholder)
  {
    try {
      await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await sleep(80);
      const r = await page.evaluate(() => { const ph = getComputedStyle(document.getElementById('f-url'), '::placeholder').color; const probe = document.createElement('div'); probe.style.color = 'var(--placeholder)'; document.body.appendChild(probe); const phComputed = getComputedStyle(probe).color; probe.remove(); return { ph, phComputed }; });
      await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light')); await sleep(80);
      check('тёмная тема: плейсхолдер диалога = --placeholder (тусклее значения, AA)', r.ph === r.phComputed, JSON.stringify(r));
    } catch (e) {
      check('тёмная тема: плейсхолдер диалога = --placeholder (тусклее значения, AA)', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 31. Конфиг: единый язык бейджей и описание Обучения без слова-висяки
  {
    try {
      const r = await page.evaluate(() => { const titleStr = (c) => (c.title && typeof c.title === 'object' && !Array.isArray(c.title)) ? ((c.title.ru || '') + ' ' + (c.title.en || '')) : String(c.title || ''); const mail = window.SPOE_CONFIG.cards.find((c) => (c.url || '').indexOf('mail') >= 0); const learn = window.SPOE_CONFIG.cards.find((c) => /Обучение|Learning/i.test(titleStr(c))); const d = learn && learn.description; const learnEn = typeof d === 'object' ? (d.en || '') : String(d || ''); return { mailAccess: mail && mail.access && (mail.access.ru || mail.access), learnEn: learnEn }; });
      const singleBadgeLanguage = r.mailAccess === 'по учётной записи';
      const noStraggler = /development\.$/.test(r.learnEn);
      console.log('DBG31:', JSON.stringify(r));
      check('конфиг: Почта — «по учётной записи» (без «по логину»), EN Обучения без висяки', singleBadgeLanguage && noStraggler, JSON.stringify(r));
    } catch (e) {
      check('конфиг: Почта — «по учётной записи» (без «по логину»), EN Обучения без висяки', false, 'error: ' + String(e).slice(0, 140));
    }
  }


  // --- 32. Тост не перекрывает прилипающий футер
  {
    try {
      await seed([{ id: 'k1', title: 'Alpha', url: 'https://a.example.com/' }]);
      await load();
      await page.click('#add-card-btn');
      await page.fill('#f-title', 'Новая');
      await page.fill('#f-url', 'https://new.example.com/');
      await page.click('#card-dialog-submit'); await sleep(150);
      const r = await page.evaluate(() => { const t = document.getElementById('toast').getBoundingClientRect(); const f = document.querySelector('.footer').getBoundingClientRect(); return { toastBottom: Math.round(t.bottom), footerTop: Math.round(f.top), overlap: t.bottom > f.top + 1 }; });
      check('тост: не перекрывает прилипающий футер', r.overlap === false, JSON.stringify(r));
    } catch (e) {
      check('тост: не перекрывает прилипающий футер', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 33. Футер компактный на низком вьюпорте (зум-прокси)
  {
    try {
      await page.setViewportSize({ width: 1280, height: 400 }); await sleep(100);
      const h = await page.evaluate(() => Math.round(document.querySelector('.footer').getBoundingClientRect().height));
      check('низкий вьюпорт: футер ≤ 44px', h <= 44, 'h=' + h);
      await page.setViewportSize({ width: 1280, height: 800 }); await sleep(100);
    } catch (e) {
      check('низкий вьюпорт: футер ≤ 44px', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 34. Ошибка формы сидит под невалидным полем
  {
    try {
      await page.click('#add-card-btn');
      await page.click('#card-dialog-submit'); await sleep(120);
      const r = await page.evaluate(() => { const err = document.getElementById('form-error'); const label = err.previousElementSibling; return { underTitle: err.previousElementSibling === document.querySelector('#card-form label'), inForm: !!err.closest('#card-form'), visible: !err.hidden }; });
      check('ошибка формы: под полем, в форме, видима', r.underTitle && r.inForm && r.visible, JSON.stringify(r));
      await page.click('#card-cancel'); await sleep(100);
    } catch (e) {
      check('ошибка формы: под полем, в форме, видима', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 35. Дубликат URL при добавлении: блокируется с понятной ошибкой
  {
    try {
      await page.click('#add-card-btn');
      await page.fill('#f-title', 'Дубль БЗ');
      await page.fill('#f-url', 'kb.example.com');
      await page.click('#card-dialog-submit'); await sleep(120);
      const r = await page.evaluate(() => ({ open: document.getElementById('card-dialog').open, err: document.getElementById('form-error').textContent, errVisible: !document.getElementById('form-error').hidden }));
      const before = await page.evaluate(() => JSON.parse(localStorage.getItem('spoe:personal-bookmarks')).length);
      check('дубликат: блокируется, ошибка про ссылку, хранилище не выросло', r.open === true && r.errVisible && /уже|already/i.test(r.err) && before === 2, JSON.stringify({ r, before }));
      await page.click('#card-cancel'); await sleep(100);
    } catch (e) {
      check('дубликат: блокируется, ошибка про ссылку, хранилище не выросло', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 36. Дубликат из конфига: kb.example.com тоже блокируется (company-карточка)
  {
    try {
      await page.click('#add-card-btn');
      await page.fill('#f-title', 'Дубль компании');
      await page.fill('#f-url', 'kb.example.com/');
      await page.click('#card-dialog-submit'); await sleep(120);
      const r = await page.evaluate(() => ({ open: document.getElementById('card-dialog').open, err: document.getElementById('form-error').textContent }));
      await page.click('#card-cancel'); await sleep(100);
      check('конфиг-дубликат: блокируется', r.open === true && /уже|already/i.test(r.err), JSON.stringify(r));
    } catch (e) {
      check('конфиг-дубликат: блокируется', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 37. Хоткей: raw-URL не мапится, валидный сосед работает
  {
    try {
      await seed([{ id: 'k1', title: 'JS', url: 'javascript:alert(1)' }, { id: 'k2', title: 'OK', url: 'https://ok.example.com/' }]);
      await load('window.SPOE_CONFIG = { name: "T", cards: [] };');
      const before = ctx.pages().length;
      await page.keyboard.press('1'); await sleep(300);
      const afterJs = ctx.pages().length;
      await page.keyboard.press('2'); await sleep(300);
      const afterOk = ctx.pages().length;
      check('хоткей: raw-URL не открывается цифрой, валидный сосед открывается', afterJs === before && afterOk === before + 1, 'before=' + before + ' js=' + afterJs + ' ok=' + afterOk);
    } catch (e) {
      check('хоткей: raw-URL не открывается цифрой, валидный сосед открывается', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 38. Импорт: не-нормализуемые URL пропускаются и считаются
  {
    try {
      await seed(SEED3); await load();
      const bad = [
        { id: 'i1', title: 'Good', url: 'good.example.com' },
        { id: 'i2', title: 'JS', url: 'javascript:alert(1)' },
        { id: 'i3', title: 'NoURL' },
      ];
      const tmp = path.join(os.tmpdir(), 'spoe-import-' + Date.now() + '.json');
      fs.writeFileSync(tmp, JSON.stringify(bad));
      await page.setInputFiles('#import-file', tmp);
      await sleep(250);
      const r = await page.evaluate(() => ({ toast: document.getElementById('toast-msg').textContent, ids: JSON.parse(localStorage.getItem('spoe:personal-bookmarks')).map((x) => x.id) }));
      fs.unlinkSync(tmp);
      check('импорт: без нормализации URL пропускается, счётчик честный', JSON.stringify(r.ids) === JSON.stringify(['k1', 'k2', 'k3', 'i1']) && /Imported 1, skipped 2/.test(r.toast), JSON.stringify(r));
    } catch (e) {
      check('импорт: без нормализации URL пропускается, счётчик честный', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 39. Ошибка записи: флаг залпается, секция кричит, данные не затёрты
  {
    try {
      await seed(SEED3); await load();
      await page.evaluate(() => { const orig = Storage.prototype.setItem; window.__origSetItem = orig; Storage.prototype.setItem = function (k, v) { if (k === 'spoe:personal-bookmarks') throw new Error('quota'); return orig.call(this, k, v); }; });
      await page.click('#personal-cards .card[data-id="k1"] .card-del'); await sleep(200);
      const first = await page.evaluate(() => ({ visible: !document.getElementById('personal-empty').hidden, text: document.getElementById('personal-empty').textContent, raw: localStorage.getItem('spoe:personal-bookmarks'), role: document.getElementById('toast').getAttribute('role'), toast: document.getElementById('toast-msg').textContent }));
      await page.click('#personal-cards .card[data-id="k2"] .card-del'); await sleep(200);
      const again = await page.evaluate(() => ({ visible: !document.getElementById('personal-empty').hidden, raw: localStorage.getItem('spoe:personal-bookmarks') }));
      await page.evaluate(() => { Storage.prototype.setItem = window.__origSetItem; });
      check('ошибка записи: громкая секция, assertive-тост без лжи, данные целы', first.visible && /Хранилище|storage/i.test(first.text) && JSON.parse(first.raw).length === 3 && again.visible && again.raw === first.raw && first.role === 'alert' && !/удалена|deleted/i.test(first.toast), JSON.stringify({ first, again }));
    } catch (e) {
      check('ошибка записи: громкая секция, повтор блокирован, данные целы', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 40. Storage-событие: закладки и тема приходят из другой вкладки
  {
    try {
      await seed(SEED3); await load();
      const p2 = await ctx.newPage();
      await p2.goto('http://127.0.0.1:' + 8177 + '/index.html?v=' + Math.random());
      await p2.waitForSelector('#personal-cards', { state: 'attached' });
      await p2.evaluate(() => localStorage.setItem('spoe:personal-bookmarks', JSON.stringify([{ id: 'x1', title: 'X', url: 'https://x.example.com/' }])));
      await p2.evaluate(() => localStorage.setItem('spoe:theme', 'dark'));
      await sleep(300);
      const ids = await stored();
      const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      const pressed = await page.evaluate(() => document.getElementById('theme-toggle').getAttribute('aria-pressed'));
      check('storage-событие: карточки и тема приходят из другой вкладки', JSON.stringify(ids) === JSON.stringify(['x1']) && theme === 'dark' && pressed === 'true', JSON.stringify({ ids, theme, pressed }));
      await p2.close();
    } catch (e) {
      check('storage-событие: карточки и тема приходят из другой вкладки', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 41. A11y: aria-pressed следует за темой, диалоги подписаны
  {
    try {
      await load();
      const before = await page.evaluate(() => ({ pressed: document.getElementById('theme-toggle').getAttribute('aria-pressed'), theme: document.documentElement.getAttribute('data-theme') }));
      await page.click('#theme-toggle'); await sleep(120);
      const after = await page.evaluate(() => ({ pressed: document.getElementById('theme-toggle').getAttribute('aria-pressed'), theme: document.documentElement.getAttribute('data-theme') }));
      const lbl = await page.evaluate(() => ({ help: document.getElementById('help-dialog').getAttribute('aria-labelledby'), card: document.getElementById('card-dialog').getAttribute('aria-labelledby') }));
      check('a11y: aria-pressed следует за темой, диалоги подписаны', (before.theme === 'dark') === (before.pressed === 'true') && (after.theme === 'dark') === (after.pressed === 'true') && before.pressed !== after.pressed && lbl.help === 'help-title' && lbl.card === 'card-dialog-title', JSON.stringify({ before, after, lbl }));
    } catch (e) {
      check('a11y: aria-pressed следует за темой, диалоги подписаны', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 42. Пропуск карточек конфига виден на странице, а не только в консоли
  {
    try {
      await load('window.SPOE_CONFIG = { name: "T", cards: [{ title: "A", url: "https://a.example.com/" }, { title: "Без ссылки" }, { url: "https://no-title.example.com/" }] };');
      const r = await page.evaluate(() => ({ note: !document.getElementById('config-warn').hidden, text: document.getElementById('config-warn').textContent, cards: document.querySelectorAll('#cards .card').length }));
      check('конфиг: пропуск карточек виден на странице с числом', r.note && r.cards === 1 && /[Ss]kipped/.test(r.text) && /2/.test(r.text), JSON.stringify(r));
    } catch (e) {
      check('конфиг: пропуск карточек виден на странице с числом', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 50. «/» и Ctrl+K фокусируют поиск, ввод «/» в поле не перехватывается
  {
    try {
      await load();
      await page.evaluate(() => document.body.focus());
      await page.keyboard.press('/'); await sleep(100);
      const f1 = await page.evaluate(() => document.activeElement.id);
      await page.keyboard.press('Escape'); await sleep(80);
      await page.evaluate(() => document.body.focus());
      await page.keyboard.press('Control+k'); await sleep(100);
      const f2 = await page.evaluate(() => document.activeElement.id);
      await page.keyboard.press('/'); await sleep(80);
      const q = await page.evaluate(() => document.getElementById('search').value);
      check('хоткеи поиска: «/» и Ctrl+K фокусируют поле, «/» в поле печатается', f1 === 'search' && f2 === 'search' && q === '/', JSON.stringify({ f1, f2, q }));
      await page.click('#search-clear'); await sleep(80);
    } catch (e) {
      check('хоткеи поиска: «/» и Ctrl+K фокусируют поле, «/» в поле печатается', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 51. Тема: svg-иконки sun/moon следуют за data-theme
  {
    try {
      const r = await page.evaluate(() => { const moon = document.querySelector('.theme-icon-moon'); const sun = document.querySelector('.theme-icon-sun'); document.documentElement.setAttribute('data-theme', 'light'); const moonL = getComputedStyle(moon).display, sunL = getComputedStyle(sun).display; document.documentElement.setAttribute('data-theme', 'dark'); const moonD = getComputedStyle(moon).display, sunD = getComputedStyle(sun).display; document.documentElement.setAttribute('data-theme', 'light'); return { moonL, sunL, moonD, sunD }; });
      check('тема: svg-иконки — луна в светлой, солнце в тёмной', r.moonL !== 'none' && r.sunL === 'none' && r.moonD === 'none' && r.sunD !== 'none', JSON.stringify(r));
    } catch (e) {
      check('тема: svg-иконки — луна в светлой, солнце в тёмной', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 52. Поиск: нативный webkit-cancel ✕ скрыт, остаётся только «Сбросить»
  {
    try {
      const r = await page.evaluate(() => { const st = getComputedStyle(document.getElementById('search'), '::-webkit-search-cancel-button'); const computed = st.webkitAppearance || st.appearance; let ruleShipped = false; for (const sheet of document.styleSheets) { try { for (const rule of sheet.cssRules) { if (rule.selectorText && rule.selectorText.indexOf('search-cancel-button') >= 0 && rule.style && (rule.style.webkitAppearance === 'none' || rule.style.appearance === 'none')) ruleShipped = true; } } catch (e) {} } return { computed, ruleShipped }; });
      check('поиск: нативный webkit-cancel скрыт (appearance none)', r.computed === 'none' || (r.computed !== 'block' && r.ruleShipped), JSON.stringify(r));
    } catch (e) {
      check('поиск: нативный webkit-cancel скрыт (appearance none)', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 53. Плейсхолдеры: поиск зовёт хоткеи, примеры в диалоге только где нужны
  {
    try {
      await load();
      const r = await page.evaluate(() => ({ ph: document.getElementById('search').placeholder, titlePh: document.getElementById('f-title').placeholder || '', urlPh: document.getElementById('f-url').placeholder || '' }));
      check('поиск: плейсхолдер зовёт «/» и Ctrl+K; в диалоге пример только у ссылки', /Ctrl\+K/.test(r.ph) && (r.ph.indexOf('/') >= 0) && r.titlePh === '' && r.urlPh !== '', JSON.stringify(r));
    } catch (e) {
      check('поиск: плейсхолдер зовёт «/» и Ctrl+K; в диалоге пример только у ссылки', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 54. ↗-афорденс: на каждой карточке, ховер-правило в CSS
  {
    try {
      const r = await page.evaluate(() => { const n = document.querySelectorAll('.card .card-open svg').length; const total = document.querySelectorAll('.card').length; let rule = false; for (const sheet of document.styleSheets) { try { for (const css of sheet.cssRules) { if (css.selectorText && css.selectorText.indexOf('.card:hover .card-open') >= 0) rule = true; } } catch (e) {} } return { n, total, rule }; });
      check('афорденс: ↗ стоит на каждой карточке, подсветка на ховере заявлена в CSS', r.n === r.total && r.rule, JSON.stringify(r));
    } catch (e) {
      check('афорденс: ↗ стоит на каждой карточке, подсветка на ховере заявлена в CSS', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 55. Справка: сводка горячих клавиш с kbd-чипами
  {
    try {
      await page.click('#cards .card .card-help'); await sleep(150);
      const r = await page.evaluate(() => ({ visible: !document.getElementById('help-keys').hidden, keys: document.querySelectorAll('#help-keys kbd').length, title: document.querySelector('#help-keys h4').textContent }));
      await page.click('#help-close'); await sleep(100);
      check('справка: сводка горячих клавиш видна, kbd-чипы на месте', r.visible && r.keys >= 6 && /shortcuts|клавиши/i.test(r.title), JSON.stringify(r));
    } catch (e) {
      check('справка: сводка горячих клавиш видна, kbd-чипы на месте', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 56. Аватар-буква личной карточки: нейтральные чернила, не красный
  {
    try {
      const bg = await page.evaluate(() => getComputedStyle(document.querySelector('#personal-cards .card-letter')).backgroundColor);
      check('аватар-буква: нейтральный фон вместо красного', bg !== 'rgb(227, 6, 19)', bg);
    } catch (e) {
      check('аватар-буква: нейтральный фон вместо красного', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 57. Экспорт: тост честный — «запущена», не «сохранён»
  {
    try {
      await page.click('#export-btn'); await sleep(200);
      const toast = await page.evaluate(() => document.getElementById('toast-msg').textContent);
      check('экспорт: тост сообщает о запуске загрузки, не о факте сохранения', /запущена|started/i.test(toast) && !/сохранён|saved/i.test(toast), toast);
    } catch (e) {
      check('экспорт: тост сообщает о запуске загрузки, не о факте сохранения', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 58. Справка всегда под рукой: «?» в топбаре открывает общий режим
  {
    try {
      await load();
      await page.click('#help-toggle'); await sleep(150);
      const r = await page.evaluate(() => ({ open: document.getElementById('help-dialog').open, title: document.getElementById('help-title').textContent, linkHidden: document.getElementById('help-link').hidden, keys: document.querySelectorAll('#help-keys kbd').length, focus: document.activeElement.id }));
      await page.keyboard.press('Escape'); await sleep(100);
      check('справка: «?» в топбаре — общий режим без card-полей, фокус на «Закрыть»', r.open && /справка|help/i.test(r.title) && r.linkHidden && r.keys >= 6 && r.focus === 'help-close', JSON.stringify(r));
    } catch (e) {
      check('справка: «?» в топбаре — общий режим без card-полей, фокус на «Закрыть»', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 59. Поиск: поле шире, плейсхолдер короткий с хоткеями, семантика в aria-label
  {
    try {
      const r = await page.evaluate(() => ({ basis: getComputedStyle(document.getElementById('search')).flexBasis, ph: document.getElementById('search').placeholder, aria: document.getElementById('search').getAttribute('aria-label') }));
      check('поиск: 280px, плейсхолдер с хоткеями не обрезан, полный текст в aria', r.basis === '280px' && /Ctrl\+K/.test(r.ph) && r.ph.length < 30 && /закладк|bookmark/i.test(r.aria), JSON.stringify(r));
    } catch (e) {
      check('поиск: 280px, плейсхолдер с хоткеями не обрезан, полный текст в aria', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 60. Бейджи: доминирующий уровень в заметке, отклонения бейджами, поиск по доступу жив
  {
    try {
      await load();
      const r = await page.evaluate(() => ({ note: !document.getElementById('company-access-note').hidden, noteText: document.getElementById('company-access-note').textContent, login: document.querySelectorAll('#cards .badge--login').length, open: document.querySelectorAll('#cards .badge--open').length, request: document.querySelectorAll('#cards .badge--request').length }));
      await page.fill('#search', 'account'); await sleep(120);
      const visible = await page.evaluate(() => document.querySelectorAll('#cards .card:not([hidden])').length);
      await page.fill('#search', ''); await sleep(100);
      check('бейджи: 5 янтарных сведены в заметку, отклонения на месте, поиск по доступу жив', r.note && r.login === 0 && r.open === 2 && r.request === 1 && /учётной записи|company account/i.test(r.noteText) && visible === 5, JSON.stringify({ r, visible }));
    } catch (e) {
      check('бейджи: 5 янтарных сведены в заметку, отклонения на месте, поиск по доступу жив', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 61. Импорт: «Отменить» возвращает список до импорта
  {
    try {
      await seed(SEED3); await load();
      const tmp = path.join(os.tmpdir(), 'spoe-import-undo-' + Date.now() + '.json');
      fs.writeFileSync(tmp, JSON.stringify([{ id: 'n1', title: 'Fresh', url: 'fresh.example.com' }]));
      await page.setInputFiles('#import-file', tmp);
      await sleep(250);
      const r1 = await page.evaluate(() => ({ ids: JSON.parse(localStorage.getItem('spoe:personal-bookmarks')).map((x) => x.id), undoVisible: !document.getElementById('toast-undo').hidden }));
      await page.click('#toast-undo'); await sleep(150);
      const r2 = await page.evaluate(() => ({ ids: JSON.parse(localStorage.getItem('spoe:personal-bookmarks')).map((x) => x.id), toastHidden: document.getElementById('toast').hidden }));
      fs.unlinkSync(tmp);
      check('импорт: «Отменить» возвращает список до импорта', JSON.stringify(r1.ids) === JSON.stringify(['k1', 'k2', 'k3', 'n1']) && r1.undoVisible && JSON.stringify(r2.ids) === JSON.stringify(['k1', 'k2', 'k3']) && r2.toastHidden, JSON.stringify({ r1, r2 }));
    } catch (e) {
      check('импорт: «Отменить» возвращает список до импорта', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 62. Импорт: дубль URL (личные и компания) уходит в «пропущено»
  {
    try {
      await seed(SEED3); await load();
      const tmp = path.join(os.tmpdir(), 'spoe-import-dup-' + Date.now() + '.json');
      fs.writeFileSync(tmp, JSON.stringify([{ id: 'd1', title: 'Dup A', url: 'https://a.example.com/' }, { id: 'd2', title: 'Fresh', url: 'fresh2.example.com' }, { id: 'd3', title: 'Dup company', url: 'kb.example.com' }]));
      await page.setInputFiles('#import-file', tmp);
      await sleep(250);
      const r = await page.evaluate(() => ({ ids: JSON.parse(localStorage.getItem('spoe:personal-bookmarks')).map((x) => x.id), toast: document.getElementById('toast-msg').textContent }));
      fs.unlinkSync(tmp);
      check('импорт: дубли URL не добавляются, счётчик честный', JSON.stringify(r.ids) === JSON.stringify(['k1', 'k2', 'k3', 'd2']) && /Imported 1, skipped 2/.test(r.toast), JSON.stringify(r));
    } catch (e) {
      check('импорт: дубли URL не добавляются, счётчик честный', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 63. Ошибка формы: скрыта при повторном открытии диалога (flex не перебивает hidden)
  {
    try {
      await load();
      await page.click('#add-card-btn');
      await page.click('#card-dialog-submit'); await sleep(120);
      const shown = await page.evaluate(() => !document.getElementById('form-error').hidden && getComputedStyle(document.getElementById('form-error')).display !== 'none');
      await page.fill('#f-title', 'X');
      await page.fill('#f-url', 'hidden-check.example.com');
      await page.click('#card-dialog-submit'); await sleep(150);
      await page.click('#add-card-btn'); await sleep(120);
      const r = await page.evaluate(() => ({ hidden: document.getElementById('form-error').hidden, display: getComputedStyle(document.getElementById('form-error')).display }));
      await page.click('#card-cancel'); await sleep(100);
      check('ошибка формы: при повторном открытии диалога скрыта', shown && r.hidden && r.display === 'none', JSON.stringify({ shown, r }));
    } catch (e) {
      check('ошибка формы: при повторном открытии диалога скрыта', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 64. Teach: прячется под фильтром, возвращается после сброса
  {
    try {
      await seed(SEED3); await load();
      await page.evaluate(() => localStorage.removeItem('spoe:teach-reorder'));
      await load();
      const v0 = await page.evaluate(() => !document.getElementById('teach-reorder').hidden);
      await page.fill('#search', 'b.example'); await sleep(120);
      const h1 = await page.evaluate(() => document.getElementById('teach-reorder').hidden);
      await page.fill('#search', ''); await sleep(120);
      const v2 = await page.evaluate(() => !document.getElementById('teach-reorder').hidden);
      check('teach: не мешает фильтру — скрыт во время поиска, вернулся после сброса', v0 && h1 && v2, JSON.stringify({ v0, h1, v2 }));
    } catch (e) {
      check('teach: не мешает фильтру — скрыт во время поиска, вернулся после сброса', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 65. Демо-конфиг: иконка на каждой карточке — цельный образец для форков
  {
    try {
      const r = await page.evaluate(() => ({ total: window.SPOE_CONFIG.cards.length, withIcon: window.SPOE_CONFIG.cards.filter((c) => !!c.icon).length }));
      check('демо-конфиг: иконки на всех карточках', r.total === 8 && r.withIcon === 8, JSON.stringify(r));
    } catch (e) {
      check('демо-конфиг: иконки на всех карточках', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 66. Тач: топбар-таргеты ≥44px
  {
    try {
      const touch = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const tp = await touch.newPage();
      await tp.goto('http://127.0.0.1:' + 8177 + '/index.html'); await tp.waitForSelector('#personal-cards', { state: 'attached' });
      const r = await tp.evaluate(() => { const btn = document.getElementById('theme-toggle').getBoundingClientRect(); const pill = document.querySelector('.pill').getBoundingClientRect(); return { coarse: matchMedia('(pointer: coarse)').matches, btnW: Math.round(btn.width), btnH: Math.round(btn.height), pillH: Math.round(pill.height) }; });
      await touch.close();
      check('тач: «?»/тема/пилюля в топбаре ≥44px', r.coarse && r.btnW >= 44 && r.btnH >= 44 && r.pillH >= 44, JSON.stringify(r));
    } catch (e) {
      check('тач: «?»/тема/пилюля в топбаре ≥44px', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  // --- 67. Карточка: edit/delete видны в покое (opacity .7, не только на ховере)
  {
    try {
      await seed([{ id: 'k1', title: 'A', url: 'https://a.example.com/' }]); await load();
      const op = await page.evaluate(() => getComputedStyle(document.querySelector('#personal-cards .card-del')).opacity);
      check('карточка: edit/delete в покое читаемы (opacity 0.7)', op === '0.7', op);
    } catch (e) {
      check('карточка: edit/delete в покое читаемы (opacity 0.7)', false, 'error: ' + String(e).slice(0, 140));
    }
  }

  await browser.close();
  server.close();

  let failed = 0;
  for (let i = 0; i < checks.length; i++) {
    if (!checks[i].pass) failed++;
    console.log((checks[i].pass ? 'PASS' : 'FAIL') + '  ' + checks[i].name + (checks[i].pass ? '' : '  ← ' + checks[i].detail));
  }
  console.log('\n' + (checks.length - failed) + '/' + checks.length + ' проверок пройдено');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('SUITE FAIL:', e); process.exit(1); });
