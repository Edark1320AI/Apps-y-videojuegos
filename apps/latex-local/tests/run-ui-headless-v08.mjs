// Prueba headless v0.8: interfaz estilo Overleaf (menú superior, barra de
// formato, Código/Visual), plantilla IEEE compilando con el motor real y
// regresión (pestañas de proyectos, zoom, temas, ecuaciones, celular).
// Uso: CHROME_PATH=<chrome-headless-shell> node tests/run-ui-headless-v08.mjs
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../engine-test/package.json', import.meta.url))('puppeteer-core');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', 'build', 'assets');
const dist = path.join(here, '..', 'dist');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.wasm': 'application/wasm', '.data': 'application/octet-stream', '.json': 'application/json',
  '.txt': 'text/plain', '.css': 'text/css', '.ldf': 'text/plain', '.sty': 'text/plain',
  '.cls': 'text/plain',
  '.bcmap': 'application/octet-stream', '.pfb': 'application/octet-stream', '.ttf': 'font/ttf',
  '.woff': 'font/woff', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(root, url === '/' ? 'www/index.html' : url);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, {
    'Content-Type': mime[path.extname(file)] || 'application/octet-stream',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--js-flags=--max-old-space-size=4096'],
});
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'OK  ' : 'FALLO'} ${name}${detail ? ' — ' + detail : ''}`);
};
const url = `http://127.0.0.1:${port}/www/index.html`;
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1, hasTouch: true });
  page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 500)));
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__ready === true, { timeout: 60000 });
  await sleep(700);

  // ---------- Home: 12 plantillas (incl. IEEE), temas, catálogo ----------
  const home = await page.evaluate(() => ({
    view: window.__latexLocal.view,
    templates: document.querySelectorAll('#homeTemplateGrid .home-template-card').length,
    ieee: !!document.querySelector('[data-template="articulo-ieee"]'),
    themes: window.__latexLocal.themes.length,
    catalog: window.__latexLocal.mathCatalogCount,
    menus: [...document.querySelectorAll('#menubar .menu-btn')].map(b => b.textContent),
  }));
  check('home con 12 plantillas (incl. Artículo IEEE), 34 temas y catálogo',
    home.view === 'home' && home.templates === 12 && home.ieee &&
      home.themes === 34 && home.catalog >= 300, JSON.stringify(home));
  check('menú superior estilo Overleaf en español',
    JSON.stringify(home.menus) === JSON.stringify(
      ['Archivo', 'Editar', 'Insertar', 'Ver', 'Formato', 'Ayuda']),
    JSON.stringify(home.menus));

  await page.click('.project-card');
  await page.waitForFunction(() => window.__latexLocal.view === 'editor', { timeout: 15000 });
  await sleep(600);

  // ---------- Barra de formato: orden, sin barra duplicada, un Compilar ----------
  const bar = await page.evaluate(() => {
    const items = [...document.querySelectorAll('#formatBar > *')].map(el =>
      el.dataset.format || (el.id === 'styleSelect' ? 'estilo'
        : el.classList.contains('mode-switch') ? 'modo'
        : el.classList.contains('qb-sep') ? 'sep' : 'spacer'));
    const texts = [...document.querySelectorAll('button')]
      .filter(b => b.offsetParent !== null).map(b => b.textContent.trim());
    return {
      items,
      quickBar: !!document.getElementById('quickBar'),
      compile: texts.filter(t => t === 'Compilar').length,
      looseButtons: ['paletteBtn', 'importBtn', 'exportZipBtn']
        .filter(id => document.getElementById(id)),
      modeBtns: [...document.querySelectorAll('#formatBar [data-mode]')]
        .map(b => b.textContent + (b.classList.contains('active') ? '*' : '')),
      styleOpts: [...document.querySelectorAll('#styleSelect option')].map(o => o.textContent),
    };
  });
  const expectedOrder = ['deshacer', 'rehacer', 'sep', 'estilo', 'sep', 'negrita',
    'cursiva', 'subrayado', 'sep', 'tabla', 'simbolos', 'sep', 'enlace',
    'comentario', 'etiqueta', 'cita', 'ref', 'figura', 'lista', 'numerada',
    'spacer', 'modo', 'buscar'];
  check('barra de formato en orden Overleaf, sin barra duplicada',
    JSON.stringify(bar.items) === JSON.stringify(expectedOrder) && !bar.quickBar,
    JSON.stringify(bar.items));
  check('un solo Compilar y sin botones sueltos duplicados',
    bar.compile === 1 && bar.looseButtons.length === 0, JSON.stringify(bar));
  check('conmutador Código/Visual (Código activo) y selector de estilo',
    JSON.stringify(bar.modeBtns) === JSON.stringify(['Código*', 'Visual']) &&
      JSON.stringify(bar.styleOpts) === JSON.stringify(
        ['Texto', 'Título', 'Sección', 'Subsección', 'Subsubsección']),
    JSON.stringify({ mode: bar.modeBtns, style: bar.styleOpts }));

  const docText = () => page.evaluate(() =>
    window.__latexLocal.editorView.state.doc.toString());
  const count = (s, re) => (s.match(re) || []).length;

  // ---------- Menú Insertar: abre y ejecuta acción real ----------
  const before1 = await docText();
  await page.click('#menubar [data-menu="Insertar"]');
  await sleep(400);
  const menu1 = await page.evaluate(() => ({
    open: document.querySelector('.menu-dropdown')?.dataset.menu,
    items: [...document.querySelectorAll('.menu-dropdown [data-menu-item]')]
      .map(b => b.dataset.menuItem),
  }));
  check('menú Insertar abre con sus funciones',
    menu1.open === 'Insertar' && menu1.items.includes('Sección') &&
      menu1.items.includes('Ecuación visual…') && menu1.items.includes('Etiqueta \\label'),
    JSON.stringify(menu1.items));
  await page.screenshot({ path: path.join(dist, 'captura-v0.8-menu.png') });
  await page.click('.menu-dropdown [data-menu-item="Sección"]');
  await sleep(400);
  const after1 = await docText();
  check('Insertar › Sección inserta \\section y el menú se cierra',
    count(after1, /\\section\{/g) === count(before1, /\\section\{/g) + 1 &&
      await page.evaluate(() => !document.querySelector('.menu-dropdown')),
    '');

  // ---------- Menú Formato: negrita real ----------
  const before2 = await docText();
  await page.click('#menubar [data-menu="Formato"]');
  await sleep(350);
  await page.click('.menu-dropdown [data-menu-item="Negrita"]');
  await sleep(400);
  const after2 = await docText();
  check('Formato › Negrita inserta \\textbf',
    count(after2, /\\textbf\{/g) === count(before2, /\\textbf\{/g) + 1, '');

  // ---------- Selector de estilo y botón B de la barra ----------
  const before3 = await docText();
  await page.select('#styleSelect', 'subseccion');
  await sleep(400);
  const after3 = await docText();
  check('selector de estilo inserta \\subsection',
    count(after3, /\\subsection\{/g) === count(before3, /\\subsection\{/g) + 1, '');
  await page.click('#formatBar [data-format="cursiva"]');
  await sleep(400);
  const after4 = await docText();
  check('botón I de la barra inserta \\textit',
    count(after4, /\\textit\{/g) === count(after3, /\\textit\{/g) + 1, '');
  // Deshacer desde la barra revierte la cursiva
  await page.click('#formatBar [data-format="deshacer"]');
  await sleep(400);
  const after5 = await docText();
  check('deshacer de la barra revierte la última inserción',
    count(after5, /\\textit\{/g) === count(after3, /\\textit\{/g), '');

  // ---------- Código/Visual ----------
  await page.click('#formatBar [data-mode="visual"]');
  await sleep(600);
  const visual = await page.evaluate(() => ({
    mode: window.__latexLocal.editorMode,
    visible: !document.getElementById('visualView').hidden,
    editorHidden: document.getElementById('editorHost').style.display === 'none',
    blocks: document.querySelectorAll('#visualView .visual-block').length,
    hasTitle: !!document.querySelector('#visualView .visual-title'),
    hasH1: [...document.querySelectorAll('#visualView .visual-h1')].map(e => e.textContent),
    hasMath: !!document.querySelector('#visualView .katex'),
    note: document.querySelector('#visualView .visual-note')?.textContent || '',
  }));
  check('Visual muestra el documento formateado (título, secciones, KaTeX)',
    visual.mode === 'visual' && visual.visible && visual.editorHidden &&
      visual.blocks >= 4 && visual.hasTitle && visual.hasH1.length >= 1 &&
      visual.hasMath && /lectura/.test(visual.note),
    JSON.stringify(visual));
  await page.screenshot({ path: path.join(dist, 'captura-v0.8-visual.png') });

  // Tocar un bloque en Visual lleva a su línea en Código
  const tap = await page.evaluate(() => {
    const block = document.querySelector('#visualView .visual-block .visual-h1')
      ?.closest('.visual-block');
    const line = Number(block.dataset.line);
    block.click();
    const L = window.__latexLocal;
    const pos = L.editorView.state.selection.main.head;
    return { line, mode: L.editorMode,
      cursorLine: L.editorView.state.doc.lineAt(pos).number };
  });
  await sleep(400);
  check('tocar bloque en Visual salta a su línea en Código',
    tap.mode === 'codigo' && tap.cursorLine === tap.line, JSON.stringify(tap));

  // ---------- Plantilla IEEE compila con el motor real ----------
  await page.evaluate(() => window.__latexLocal.goHome());
  await sleep(600);
  await page.click('[data-template="articulo-ieee"]');
  await page.waitForFunction(() => window.__latexLocal.view === 'editor', { timeout: 15000 });
  await sleep(600);
  const ieeeDoc = await docText();
  check('plantilla IEEE con journal IEEEtran y paquetes de la captura',
    /\\documentclass\[journal\]\{IEEEtran\}/.test(ieeeDoc) &&
      /\\usepackage\[spanish\]\{babel\}/.test(ieeeDoc) &&
      /\\usepackage\{cite\}/.test(ieeeDoc) && /\\usepackage\{float\}/.test(ieeeDoc), '');
  const compiled = await page.evaluate(() => window.__latexLocal.compile());
  await sleep(800);
  check('Artículo IEEE compila a PDF (IEEEtran + cite reales)',
    compiled.success && compiled.pages >= 1, JSON.stringify(compiled));
  await page.screenshot({ path: path.join(dist, 'captura-v0.8-editor.png') });

  // Zoom regresión: pellizco centrado sigue funcionando
  const pinch = await page.evaluate(async () => {
    const el = document.getElementById('pdfScroll');
    const r = el.getBoundingClientRect();
    const fx = 240, fy = 280, cx = r.left + fx, cy = r.top + fy;
    const L = window.__latexLocal;
    const before = L.pdfViewer.docPointAt({ x: fx, y: fy });
    const fire = (type, id, x, y) => el.dispatchEvent(new PointerEvent(type, {
      pointerId: id, clientX: x, clientY: y, pointerType: 'touch',
      isPrimary: id === 1, bubbles: true, cancelable: true }));
    const wait = ms => new Promise(res => setTimeout(res, ms));
    fire('pointerdown', 1, cx - 60, cy); fire('pointerdown', 2, cx + 60, cy);
    for (let i = 1; i <= 6; i++) {
      const d = 60 + 72 * i / 6;
      fire('pointermove', 1, cx - d, cy); fire('pointermove', 2, cx + d, cy);
      await wait(30);
    }
    fire('pointerup', 1, cx - 132, cy); fire('pointerup', 2, cx + 132, cy);
    await wait(900);
    const after = L.pdfViewer.docPointAt({ x: fx, y: fy });
    return { before, after, scale: L.pdfScale };
  });
  check('zoom del PDF sigue centrado (regresión v0.7)',
    Math.abs(pinch.after.fx - pinch.before.fx) < 0.02 &&
      Math.abs(pinch.after.fy - pinch.before.fy) < 0.02,
    JSON.stringify(pinch));
  await page.click('#zoomFit');
  await sleep(700);

  // ---------- Dos proyectos: pestañas, PDF y modo por proyecto ----------
  const ieeeId = await page.evaluate(() => window.__latexLocal.projectId);
  await page.evaluate(() => window.__latexLocal.setEditorMode('visual'));
  await sleep(400);
  await page.evaluate(() => window.__latexLocal.goHome());
  await sleep(600);
  const otherId = await page.evaluate(id =>
    window.__latexLocal.projects.find(p => p.id !== id)?.id, ieeeId);
  await page.evaluate(id => window.__latexLocal.openProject(id), otherId);
  await sleep(700);
  const tabsState = await page.evaluate(() => ({
    open: window.__latexLocal.openProjects,
    wsTabs: document.querySelectorAll('#workspaceBar .ws-tab').length,
    mode: window.__latexLocal.editorMode,
  }));
  check('dos proyectos en pestañas; el otro abre en Código',
    tabsState.open.length === 2 && tabsState.wsTabs === 2 &&
      tabsState.mode === 'codigo', JSON.stringify(tabsState));
  await page.evaluate(id => window.__latexLocal.openProject(id), ieeeId);
  await sleep(900);
  const backState = await page.evaluate(() => ({
    mode: window.__latexLocal.editorMode,
    pdfBytes: window.__latexLocal.lastPdfBytes,
    pages: window.__latexLocal.pdfPages,
    visualVisible: !document.getElementById('visualView').hidden,
  }));
  check('al volver al IEEE conserva PDF y modo Visual',
    backState.mode === 'visual' && backState.pdfBytes > 0 &&
      backState.pages >= 1 && backState.visualVisible,
    JSON.stringify(backState));
  await page.evaluate(() => window.__latexLocal.setEditorMode('codigo'));
  await sleep(400);

  // ---------- Temas y ecuaciones (regresión) ----------
  const theme = await page.evaluate(() => {
    const L = window.__latexLocal;
    L.setThemeById('cobalt2');
    const applied = L.currentThemeId;
    L.setThemeById('dracula');
    return { applied, back: L.currentThemeId };
  });
  check('temas siguen aplicando (Cobalt2 → Dracula)',
    theme.applied === 'cobalt2' && theme.back === 'dracula', JSON.stringify(theme));
  await page.click('#formatBar [data-format="simbolos"]');
  await sleep(700);
  const eq = await page.evaluate(() => ({
    sheet: !document.getElementById('sheetBackdrop').hidden,
    title: document.getElementById('sheetTitle').textContent,
    catalog: document.querySelectorAll('#sheetBody .symbol-btn').length,
  }));
  check('Ω abre el editor de ecuaciones con catálogo',
    eq.sheet && eq.catalog > 20, JSON.stringify(eq));
  await page.keyboard.press('Escape');
  await sleep(300);

  // ---------- Celular 412×915 ----------
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await sleep(500);
  await page.evaluate(() => window.__latexLocal.setMobileView('editor'));
  await sleep(600);
  const mobile = await page.evaluate(() => {
    const vis = el => !!el && el.getBoundingClientRect().width > 0 &&
      getComputedStyle(el).display !== 'none';
    const texts = [...document.querySelectorAll('button')]
      .filter(b => b.offsetParent !== null).map(b => b.textContent.trim());
    return {
      menubar: vis(document.getElementById('menubar')),
      menus: document.querySelectorAll('#menubar .menu-btn').length,
      formatBar: vis(document.getElementById('formatBar')),
      modeSwitch: vis(document.querySelector('#formatBar .mode-switch')),
      compile: texts.filter(t => t === 'Compilar').length,
      compileVisible: vis(document.getElementById('compileBtn')),
    };
  });
  check('celular: menú, barra de formato y un Compilar visibles',
    mobile.menubar && mobile.menus === 6 && mobile.formatBar &&
      mobile.modeSwitch && mobile.compile === 1 && mobile.compileVisible,
    JSON.stringify(mobile));
  await page.tap('#menubar [data-menu="Archivo"]');
  await sleep(500);
  const mobileMenu = await page.evaluate(() => {
    const dd = document.querySelector('.menu-dropdown');
    if (!dd) return null;
    const r = dd.getBoundingClientRect();
    return { menu: dd.dataset.menu, left: r.left, right: r.right, vw: innerWidth,
      items: dd.querySelectorAll('[data-menu-item]').length };
  });
  check('celular: menú Archivo abre dentro de la pantalla',
    mobileMenu && mobileMenu.menu === 'Archivo' && mobileMenu.left >= 0 &&
      mobileMenu.right <= mobileMenu.vw && mobileMenu.items >= 8,
    JSON.stringify(mobileMenu));
  await page.screenshot({ path: path.join(dist, 'captura-v0.8-celular.png') });
} finally {
  await browser.close();
  server.close();
}
const failed = checks.filter(c => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} comprobaciones OK`);
if (failed.length) process.exit(1);
