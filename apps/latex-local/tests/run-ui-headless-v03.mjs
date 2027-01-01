// Prueba headless v0.3: temas (20), XML importar/exportar, herramientas,
// plantillas (Beamer compila), responsive celular/tablet y capturas.
// Uso: CHROME_PATH=<chrome-headless-shell> node tests/run-ui-headless-v03.mjs
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../engine-test/package.json', import.meta.url))('puppeteer-core');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', 'build', 'assets');
const dist = path.join(here, '..', 'dist');
const exampleXml = fs.readFileSync(path.join(here, '..', 'temas', 'ejemplo-medianoche.xml'), 'utf8');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.wasm': 'application/wasm', '.data': 'application/octet-stream', '.json': 'application/json',
  '.txt': 'text/plain', '.css': 'text/css', '.ldf': 'text/plain', '.sty': 'text/plain',
  '.bcmap': 'application/octet-stream', '.pfb': 'application/octet-stream', '.ttf': 'font/ttf' };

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
const out = {};
const checks = [];
const check = (name, ok, detail = '') => { checks.push({ name, ok: !!ok, detail }); if (!ok) console.error('FALLO:', name, detail); };
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'error') console.log('[page error]', m.text().slice(0, 300)); });
  page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 500)));
  await page.goto(`http://127.0.0.1:${port}/www/index.html`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__ready === true, { timeout: 60000 });
  await sleep(700);

  // Temas: 20 famosos, 10 oscuros + 10 claros, Dracula por defecto
  out.themes = await page.evaluate(() => ({
    list: window.__latexLocal.themes,
    current: window.__latexLocal.currentThemeId,
    bgVar: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
    cards: document.querySelectorAll('.theme-card').length,
  }));
  check('20 temas', out.themes.list.length === 20, JSON.stringify(out.themes.list.length));
  check('10 oscuros', out.themes.list.filter(t => t.type === 'oscuro').length === 10);
  check('10 claros', out.themes.list.filter(t => t.type === 'claro').length === 10);
  check('dracula y cobalt presentes', out.themes.list.some(t => t.id === 'dracula') && out.themes.list.some(t => t.id === 'cobalt2'));
  check('tema por defecto dracula', out.themes.current === 'dracula' && out.themes.bgVar === '#282a36', out.themes.bgVar);

  // Compilar plantilla (Dracula) + captura tablet
  out.compile1 = await page.evaluate(() => window.__latexLocal.compile());
  await sleep(700);
  out.pdf = await page.evaluate(() => {
    const c = document.querySelector('.pdf-page canvas');
    let nonWhite = 0;
    if (c) {
      const img = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < img.length; i += 16) if (img[i] < 240 || img[i + 1] < 240 || img[i + 2] < 240) nonWhite++;
    }
    return { canvases: document.querySelectorAll('.pdf-page canvas').length, nonWhite,
      pageInfo: document.getElementById('pdfPageInfo').textContent };
  });
  check('compila plantilla', out.compile1.success, JSON.stringify(out.compile1).slice(0, 200));
  check('PDF renderizado', out.pdf.canvases >= 1 && out.pdf.nonWhite > 100, JSON.stringify(out.pdf));
  await page.screenshot({ path: path.join(dist, 'captura-v0.3-tablet-dracula.png') });

  // Tema claro cambia variables + captura
  out.lightTheme = await page.evaluate(() => {
    window.__latexLocal.setThemeById('github-light');
    return {
      current: window.__latexLocal.currentThemeId,
      bgVar: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
      editorBg: getComputedStyle(document.querySelector('.cm-editor')).backgroundColor,
    };
  });
  await sleep(500);
  check('tema claro aplica', out.lightTheme.current === 'github-light' && out.lightTheme.bgVar === '#ffffff', JSON.stringify(out.lightTheme));
  await page.screenshot({ path: path.join(dist, 'captura-v0.3-tablet-claro.png') });
  await page.evaluate(() => window.__latexLocal.setThemeById('dracula'));
  await sleep(400);

  // Selector de temas (sidebar ancha para la captura)
  await page.evaluate(() => {
    window.__latexLocal.showSideView('themes');
    document.getElementById('sidebar').style.width = '440px';
  });
  await sleep(500);
  out.themeCards = await page.evaluate(() => document.querySelectorAll('.theme-card').length);
  check('20 tarjetas de tema', out.themeCards === 20, String(out.themeCards));
  await page.screenshot({ path: path.join(dist, 'captura-v0.3-temas.png') });

  // XML: importar ejemplo, exportar válido, rechazar inválido
  out.xml = await page.evaluate(xml => {
    const theme = window.__latexLocal.importThemeXml(xml);
    const exported = window.__latexLocal.exportThemeXml();
    let invalidError = '';
    try { window.__latexLocal.importThemeXml('<tema nombre="X"><color nombre="fondo">rojo</color></tema>'); }
    catch (e) { invalidError = e.message; }
    return {
      imported: { id: theme.id, name: theme.name, type: theme.type },
      current: window.__latexLocal.currentThemeId,
      total: window.__latexLocal.themes.length,
      exportedHasTema: exported.includes('<tema') && exported.includes('nombre="fondo"'),
      exportedBg: (exported.match(/nombre="fondo">(#[0-9a-f]{6})/) || [])[1],
      invalidError,
    };
  }, exampleXml);
  check('XML importa y aplica', out.xml.current === out.xml.imported.id && out.xml.total === 21, JSON.stringify(out.xml));
  check('XML exporta válido', out.xml.exportedHasTema && out.xml.exportedBg === '#0f1420', JSON.stringify(out.xml));
  check('XML inválido rechazado', /no válidos|obligatorios/.test(out.xml.invalidError), out.xml.invalidError);
  await page.evaluate(() => {
    window.__latexLocal.setThemeById('dracula');
    document.getElementById('sidebar').style.width = '';
  });

  // Herramientas: panel + insertar símbolo y tabla
  await page.evaluate(() => window.__latexLocal.showSideView('tools'));
  await sleep(500);
  out.tools = await page.evaluate(() => ({
    insertButtons: document.querySelectorAll('#insertGrid .tool-btn').length,
    symbols: document.querySelectorAll('.symbol-btn').length,
    templates: document.querySelectorAll('.template-card').length,
    stats: document.getElementById('docStats').textContent.trim().slice(0, 80),
  }));
  check('herramientas presentes', out.tools.insertButtons >= 15 && out.tools.symbols > 60 && out.tools.templates === 7,
    JSON.stringify(out.tools));
  await page.screenshot({ path: path.join(dist, 'captura-v0.3-herramientas.png') });

  out.insert = await page.evaluate(() => {
    const api = window.__latexLocal;
    api.showInEditor('main.tex');
    document.querySelector('[data-symbol="\\\\alpha"]')?.click();
    api.insertSnippet(api.makeTable(3, 2));
    const text = api.state.files.get('main.tex').text;
    return { hasAlpha: text.includes('\\alpha'), hasTable: text.includes('\\begin{tabular}{ll}'),
      hasBooktabs: text.includes('\\toprule') };
  });
  check('insertar símbolo y tabla', out.insert.hasAlpha && out.insert.hasTable && out.insert.hasBooktabs,
    JSON.stringify(out.insert));

  // Paleta de comandos
  out.palette = await page.evaluate(() => {
    window.__latexLocal.openPalette();
    const total = document.querySelectorAll('.palette-item').length;
    const input = document.getElementById('paletteInput');
    input.value = 'tema';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const filtered = document.querySelectorAll('.palette-item').length;
    window.__latexLocal.closePalette();
    return { total, filtered };
  });
  check('paleta de comandos', out.palette.total > 20 && out.palette.filtered >= 20, JSON.stringify(out.palette));

  // Plantilla Beamer compila
  await page.evaluate(() => window.__latexLocal.showSideView('tools'));
  await sleep(300);
  await page.click('[data-template="beamer"]');
  await sleep(400);
  await page.click('#modalOk');
  await sleep(600);
  out.beamer = await page.evaluate(async () => {
    const isBeamer = window.__latexLocal.state.files.get('main.tex').text.includes('documentclass[aspectratio=169]{beamer}');
    const result = await window.__latexLocal.compile();
    return { isBeamer, result };
  });
  await sleep(700);
  check('plantilla Beamer compila', out.beamer.isBeamer && out.beamer.result.success && out.beamer.result.pages >= 3,
    JSON.stringify(out.beamer).slice(0, 300));

  // Celular 412x915: página que nace en tamaño celular (como abrir la app
  // en el teléfono), compila y salta sola a la vista PDF.
  const mp = await browser.newPage();
  await mp.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  mp.on('pageerror', e => console.log('[mobile pageerror]', String(e).slice(0, 300)));
  await mp.goto(`http://127.0.0.1:${port}/www/index.html`, { waitUntil: 'load', timeout: 60000 });
  await mp.waitForFunction(() => window.__ready === true, { timeout: 60000 });
  await sleep(700);
  out.mobileEditor = await mp.evaluate(() => ({
    innerWidth,
    bottomNavVisible: getComputedStyle(document.getElementById('bottomnav')).display !== 'none',
    compileVisible: !!document.getElementById('compileBtn').offsetParent,
    codeVisible: document.querySelector('.cm-content')?.textContent.includes('documentclass'),
    hScroll: document.documentElement.scrollWidth > innerWidth + 1,
    sidebarHidden: getComputedStyle(document.getElementById('sidebar')).display === 'none',
  }));
  check('celular editor', out.mobileEditor.bottomNavVisible && out.mobileEditor.compileVisible
    && out.mobileEditor.codeVisible && !out.mobileEditor.hScroll && out.mobileEditor.sidebarHidden,
    JSON.stringify(out.mobileEditor));
  await mp.screenshot({ path: path.join(dist, 'captura-v0.3-celular-editor.png') });

  out.mobileCompile = await mp.evaluate(() => window.__latexLocal.compile());
  await mp.waitForFunction(() => document.querySelectorAll('.pdf-page canvas').length >= 1,
    { timeout: 30000 }).catch(() => {});
  await sleep(600);
  out.mobilePdf = await mp.evaluate(() => {
    const c = document.querySelector('.pdf-page canvas');
    let nonWhite = 0;
    if (c) {
      const img = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < img.length; i += 32) if (img[i] < 240 || img[i + 1] < 240 || img[i + 2] < 240) nonWhite++;
    }
    return { canvases: document.querySelectorAll('.pdf-page canvas').length, nonWhite,
      view: document.body.dataset.mobileView,
      hScroll: document.documentElement.scrollWidth > innerWidth + 1,
      editorHidden: getComputedStyle(document.getElementById('editorPane')).display === 'none' };
  });
  check('celular PDF visible', out.mobileCompile.success && out.mobilePdf.canvases >= 1
    && out.mobilePdf.nonWhite > 50 && out.mobilePdf.view === 'pdf'
    && !out.mobilePdf.hScroll && out.mobilePdf.editorHidden, JSON.stringify(out.mobilePdf));
  await mp.screenshot({ path: path.join(dist, 'captura-v0.3-celular-pdf.png') });
  await mp.close();

  // Tablet vertical 768x1024: editor arriba, PDF abajo en modo dividido
  const tp = await browser.newPage();
  await tp.setViewport({ width: 768, height: 1024, deviceScaleFactor: 1 });
  await tp.goto(`http://127.0.0.1:${port}/www/index.html`, { waitUntil: 'load', timeout: 60000 });
  await tp.waitForFunction(() => window.__ready === true, { timeout: 60000 });
  await sleep(500);
  out.tabletCompile = await tp.evaluate(() => window.__latexLocal.compile());
  await tp.waitForFunction(() => document.querySelectorAll('.pdf-page canvas').length >= 1,
    { timeout: 30000 }).catch(() => {});
  await sleep(600);
  out.tabletPortrait = await tp.evaluate(() => ({
    innerWidth,
    hScroll: document.documentElement.scrollWidth > innerWidth + 1,
    editorVisible: !!document.querySelector('.cm-content')?.offsetParent,
    pdfVisible: !!document.querySelector('.pdf-page canvas')?.offsetParent,
  }));
  check('tablet vertical', out.tabletCompile.success && !out.tabletPortrait.hScroll
    && out.tabletPortrait.editorVisible && out.tabletPortrait.pdfVisible,
    JSON.stringify(out.tabletPortrait));
  await tp.screenshot({ path: path.join(dist, 'captura-v0.3-tablet-vertical.png') });
  await tp.close();

  console.log(JSON.stringify({ checks, compile1: out.compile1, beamer: out.beamer.result,
    themes: out.themes.list.map(t => t.id), xml: out.xml, tools: out.tools }, null, 2));
  const failed = checks.filter(c => !c.ok);
  if (failed.length) { console.error('VERIFICACIÓN FALLIDA:', failed.map(f => f.name).join(', ')); process.exitCode = 2; }
  else console.log(`VERIFICACIÓN OK (${checks.length} comprobaciones)`);
} finally {
  await browser.close();
  server.close();
}
