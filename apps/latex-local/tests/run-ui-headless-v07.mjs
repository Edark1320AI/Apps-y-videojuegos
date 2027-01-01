// Prueba headless v0.7: zoom del PDF corregido (posición, no solo
// escala), sin botones duplicados, pestañas de proyectos tipo VS Code
// con sesión persistente, y regresión básica (compilar, temas,
// ecuaciones, home).
// Uso: CHROME_PATH=<chrome-headless-shell> node tests/run-ui-headless-v07.mjs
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

  // ---------- Regresión: home, temas, plantillas ----------
  const home = await page.evaluate(() => ({
    view: window.__latexLocal.view,
    projects: document.querySelectorAll('.project-card').length,
    templates: document.querySelectorAll('#homeTemplateGrid .home-template-card').length,
    themes: window.__latexLocal.themes.length,
    catalog: window.__latexLocal.mathCatalogCount,
  }));
  check('home con proyectos, 11 plantillas, 34 temas y catálogo',
    home.view === 'home' && home.projects >= 1 && home.templates === 11 &&
      home.themes === 34 && home.catalog >= 300, JSON.stringify(home));

  await page.click('.project-card');
  await page.waitForFunction(() => window.__latexLocal.view === 'editor', { timeout: 15000 });
  await sleep(600);

  // ---------- Sin duplicados ----------
  const dup = await page.evaluate(() => {
    const texts = [...document.querySelectorAll('button')]
      .filter(b => b.offsetParent !== null)
      .map(b => b.textContent.trim());
    return {
      compile: texts.filter(t => t === 'Compilar').length,
      quickCompile: !!document.querySelector('[data-quick="compilar"]'),
      badge: !!document.getElementById('mainFileBadge'),
      homeTop: !!document.getElementById('homeTopBtn'),
      import2: !!document.getElementById('importBtn2'),
      tabs: [...document.querySelectorAll('#tabbar .tab')].map(t => t.dataset.path),
    };
  });
  check('un solo botón Compilar y sin duplicados',
    dup.compile === 1 && !dup.quickCompile && !dup.badge && !dup.homeTop && !dup.import2,
    JSON.stringify(dup));
  check('pestañas de archivo sin repetir',
    new Set(dup.tabs).size === dup.tabs.length, JSON.stringify(dup.tabs));

  // Abrir un archivo ya abierto enfoca, no duplica
  await page.evaluate(() => {
    window.__latexLocal.showInEditor('main.tex');
    window.__latexLocal.showInEditor('main.tex');
  });
  await sleep(300);
  const tabsAfter = await page.evaluate(() =>
    [...document.querySelectorAll('#tabbar .tab')].map(t => t.dataset.path));
  check('abrir archivo abierto no duplica pestaña',
    tabsAfter.filter(p => p === 'main.tex').length === 1, JSON.stringify(tabsAfter));

  // ---------- Compilar ----------
  const compiled = await page.evaluate(() => window.__latexLocal.compile());
  await sleep(700);
  check('plantilla compila a PDF', compiled.success && compiled.pages >= 1,
    JSON.stringify(compiled));

  const pdfGeom = () => page.evaluate(() => {
    const L = window.__latexLocal;
    const scroll = document.getElementById('pdfScroll');
    const pages = document.getElementById('pdfPages');
    const pageEl = document.querySelector('#pdfPages .pdf-page');
    const sr = scroll.getBoundingClientRect();
    const pr = pageEl.getBoundingClientRect();
    const center = { x: scroll.clientWidth / 2, y: scroll.clientHeight / 2 };
    return {
      scale: L.pdfScale, fitWidth: L.pdfFitWidth, fitScale: L.pdfViewer.fitScale,
      scrollLeft: scroll.scrollLeft, scrollTop: scroll.scrollTop,
      scrollW: scroll.scrollWidth, clientW: scroll.clientWidth,
      contentW: parseFloat(pages.style.width) || 0,
      pageLeftRel: pr.left - sr.left, pageRightRel: pr.right - sr.left,
      pageW: pr.width,
      centerPoint: L.pdfViewer.docPointAt(center),
      label: document.getElementById('zoomLabel').textContent,
    };
  });
  const fit0 = await pdfGeom();
  check('ajuste de ancho centrado (márgenes iguales)',
    fit0.fitWidth && Math.abs(fit0.pageLeftRel - (fit0.clientW - fit0.pageRightRel)) < 3 &&
      fit0.scrollLeft === 0,
    JSON.stringify(fit0));

  // ---------- Pellizco centrado: el punto bajo los dedos se queda ----------
  const pinchAt = (fx, fy, factor) => page.evaluate(async ({ fx, fy, factor }) => {
    const el = document.getElementById('pdfScroll');
    const r = el.getBoundingClientRect();
    const cx = r.left + fx, cy = r.top + fy;
    const L = window.__latexLocal;
    const before = L.pdfViewer.docPointAt({ x: fx, y: fy });
    const fire = (type, id, x, y) => el.dispatchEvent(new PointerEvent(type, {
      pointerId: id, clientX: x, clientY: y, pointerType: 'touch',
      isPrimary: id === 1, bubbles: true, cancelable: true,
    }));
    const wait = ms => new Promise(res => setTimeout(res, ms));
    const d0 = 60, d1 = 60 * factor;
    fire('pointerdown', 1, cx - d0, cy);
    fire('pointerdown', 2, cx + d0, cy);
    for (let i = 1; i <= 6; i++) {
      const d = d0 + (d1 - d0) * i / 6;
      fire('pointermove', 1, cx - d, cy);
      fire('pointermove', 2, cx + d, cy);
      await wait(30);
    }
    fire('pointerup', 1, cx - d1, cy);
    fire('pointerup', 2, cx + d1, cy);
    await wait(900);
    const after = L.pdfViewer.docPointAt({ x: fx, y: fy });
    return { before, after, scale: L.pdfScale };
  }, { fx, fy, factor });
  const pinch = await pinchAt(260, 300, 2.2);
  const g1 = await pdfGeom();
  check('pellizco acerca y el punto bajo los dedos permanece',
    pinch.scale > fit0.scale * 1.9 &&
      Math.abs(pinch.after.fx - pinch.before.fx) < 0.02 &&
      Math.abs(pinch.after.fy - pinch.before.fy) < 0.02 &&
      pinch.after.page === pinch.before.page,
    JSON.stringify({ pinch, scrollLeft: g1.scrollLeft }));
  check('con zoom hay área desplazable real a ambos lados',
    g1.scrollW > g1.clientW && g1.scrollLeft > 0 &&
      g1.scrollLeft < g1.scrollW - g1.clientW,
    JSON.stringify({ scrollW: g1.scrollW, clientW: g1.clientW, scrollLeft: g1.scrollLeft }));

  // ---------- Arrastre con un dedo en ambas direcciones ----------
  const panBy = (dx, dy) => page.evaluate(async ({ dx, dy }) => {
    const el = document.getElementById('pdfScroll');
    const r = el.getBoundingClientRect();
    const cx = r.left + el.clientWidth / 2, cy = r.top + el.clientHeight / 2;
    const before = { left: el.scrollLeft, top: el.scrollTop };
    const fire = (type, x, y) => el.dispatchEvent(new PointerEvent(type, {
      pointerId: 9, clientX: x, clientY: y, pointerType: 'touch',
      isPrimary: true, bubbles: true, cancelable: true,
    }));
    const wait = ms => new Promise(res => setTimeout(res, ms));
    fire('pointerdown', cx, cy);
    for (let i = 1; i <= 5; i++) {
      fire('pointermove', cx + dx * i / 5, cy + dy * i / 5);
      await wait(40);
    }
    // pausa para que no haya inercia al soltar
    await wait(160);
    fire('pointerup', cx + dx, cy + dy);
    await wait(300);
    return { before, after: { left: el.scrollLeft, top: el.scrollTop } };
  }, { dx, dy });
  const panLeft = await panBy(-160, -120); // dedo a la izquierda/arriba: el scroll avanza
  check('arrastre desplaza el PDF (scroll avanza al arrastrar a la izquierda)',
    panLeft.after.left > panLeft.before.left + 100 &&
      panLeft.after.top > panLeft.before.top + 60,
    JSON.stringify(panLeft));
  const panRight = await panBy(160, 120);
  check('arrastre de vuelta regresa el PDF',
    Math.abs(panRight.after.left - panLeft.before.left) < 8 &&
      Math.abs(panRight.after.top - panLeft.before.top) < 8,
    JSON.stringify(panRight));
  await page.screenshot({ path: path.join(dist, 'captura-v0.7-zoom.png') });

  // ---------- Botones +/− centrados en el centro visible ----------
  const btnZoom = await page.evaluate(async () => {
    const L = window.__latexLocal;
    const el = document.getElementById('pdfScroll');
    const center = { x: el.clientWidth / 2, y: el.clientHeight / 2 };
    const before = L.pdfViewer.docPointAt(center);
    document.getElementById('zoomIn').click();
    await new Promise(r => setTimeout(r, 900));
    const after = L.pdfViewer.docPointAt(center);
    return { before, after, scale: L.pdfScale };
  });
  check('botón + acerca centrado en el centro visible',
    Math.abs(btnZoom.after.fx - btnZoom.before.fx) < 0.02 &&
      Math.abs(btnZoom.after.fy - btnZoom.before.fy) < 0.02,
    JSON.stringify(btnZoom));

  // ---------- Ajustar recentra ----------
  await page.click('#zoomFit');
  await sleep(900);
  const fit1 = await pdfGeom();
  check('Ajustar vuelve a ancho completo y centrado',
    fit1.fitWidth && fit1.scrollLeft === 0 &&
      Math.abs(fit1.pageLeftRel - (fit1.clientW - fit1.pageRightRel)) < 3,
    JSON.stringify(fit1));

  // ---------- Doble toque centrado en el toque ----------
  const doubleTapAt = (fx, fy) => page.evaluate(async ({ fx, fy }) => {
    const el = document.getElementById('pdfScroll');
    const r = el.getBoundingClientRect();
    const L = window.__latexLocal;
    const before = L.pdfViewer.docPointAt({ x: fx, y: fy });
    const fire = type => el.dispatchEvent(new PointerEvent(type, {
      pointerId: 7, clientX: r.left + fx, clientY: r.top + fy,
      pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true,
    }));
    const wait = ms => new Promise(res => setTimeout(res, ms));
    fire('pointerdown'); await wait(60); fire('pointerup');
    await wait(120);
    fire('pointerdown'); await wait(60); fire('pointerup');
    await wait(900);
    const after = L.pdfViewer.docPointAt({ x: fx, y: fy });
    return { before, after, scale: L.pdfScale, fitWidth: L.pdfFitWidth };
  }, { fx, fy });
  const tapZoom = await doubleTapAt(240, 280);
  check('doble toque acerca centrado en el toque',
    !tapZoom.fitWidth && tapZoom.scale >= 1.9 &&
      Math.abs(tapZoom.after.fx - tapZoom.before.fx) < 0.03 &&
      Math.abs(tapZoom.after.fy - tapZoom.before.fy) < 0.03,
    JSON.stringify(tapZoom));
  const tapFit = await doubleTapAt(240, 280);
  check('segundo doble toque vuelve a ajuste centrado',
    tapFit.fitWidth, JSON.stringify(tapFit));

  // ---------- Recompilar conserva zoom y posición ----------
  await pinchAt(300, 320, 2);
  const beforeRecompile = await pdfGeom();
  const recompiled = await page.evaluate(() => window.__latexLocal.compile());
  await sleep(700);
  const afterRecompile = await pdfGeom();
  check('recompilar conserva escala y posición',
    recompiled.success &&
      Math.abs(afterRecompile.scale - beforeRecompile.scale) < 0.01 &&
      Math.abs(afterRecompile.scrollLeft - beforeRecompile.scrollLeft) < 6 &&
      Math.abs(afterRecompile.scrollTop - beforeRecompile.scrollTop) < 6,
    JSON.stringify({ beforeRecompile, afterRecompile }));

  // ---------- Pestañas de proyectos ----------
  const firstProjectId = await page.evaluate(() => window.__latexLocal.projectId);
  await page.evaluate(() => window.__latexLocal.goHome());
  await sleep(600);
  const second = await page.evaluate(async () => {
    const L = window.__latexLocal;
    const rec = await L.createFromTemplate(
      { id: 'tarea', name: 'Tarea', desc: '', files: {
        'main.tex': '\\documentclass{article}\n\\usepackage[spanish]{babel}\n\\begin{document}\nSegundo proyecto.\n\\end{document}\n',
      } }, { name: 'segundo-proyecto' });
    return { id: rec.id, open: L.openProjects, active: L.projectId };
  });
  await sleep(700);
  const wsTabs = await page.evaluate(() => ({
    tabs: [...document.querySelectorAll('#workspaceBar .ws-tab')].map(t => t.textContent.trim()),
    open: window.__latexLocal.openProjects,
  }));
  check('dos proyectos abiertos en pestañas sin reemplazar',
    second.open.length === 2 && second.active === second.id &&
      wsTabs.tabs.length === 2,
    JSON.stringify({ second, wsTabs }));
  await page.screenshot({ path: path.join(dist, 'captura-v0.7-pestanas.png') });

  // Compilar el segundo y volver al primero: conserva PDF y zoom
  const compiled2 = await page.evaluate(() => window.__latexLocal.compile());
  await sleep(700);
  await page.evaluate(id => window.__latexLocal.openProject(id), firstProjectId);
  await sleep(900);
  const backFirst = await pdfGeom();
  check('volver al primer proyecto conserva su PDF y zoom',
    compiled2.success && backFirst.scale > backFirst.fitScale * 1.5 &&
      Math.abs(backFirst.scale - afterRecompile.scale) < 0.01 &&
      Math.abs(backFirst.scrollLeft - afterRecompile.scrollLeft) < 8,
    JSON.stringify({ backFirst, expected: afterRecompile.scale }));
  await page.evaluate(id => window.__latexLocal.openProject(id), second.id);
  await sleep(900);
  const backSecond = await page.evaluate(() => ({
    pages: window.__latexLocal.pdfPages,
    pdfBytes: window.__latexLocal.lastPdfBytes,
    active: window.__latexLocal.projectId,
  }));
  check('el segundo proyecto conserva su PDF compilado',
    backSecond.active === second.id && backSecond.pages >= 1 && backSecond.pdfBytes > 0,
    JSON.stringify(backSecond));

  // Sesión persistente tras recargar
  await page.reload({ waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__ready === true, { timeout: 60000 });
  await sleep(800);
  const session = await page.evaluate(() => ({
    open: window.__latexLocal.openProjects,
    active: window.__latexLocal.projectId,
    tabs: document.querySelectorAll('#workspaceBar .ws-tab').length,
  }));
  check('sesión de pestañas restaurada tras recargar',
    session.open.length === 2 && session.active === second.id && session.tabs === 2,
    JSON.stringify(session));

  // Cerrar pestaña no borra el proyecto
  await page.evaluate(id => window.__latexLocal.closeWorkspaceTab(id), second.id);
  await sleep(900);
  const afterClose = await page.evaluate(() => ({
    open: window.__latexLocal.openProjects,
    active: window.__latexLocal.projectId,
    projects: window.__latexLocal.projects.map(p => p.name),
  }));
  check('cerrar pestaña cambia al otro y no borra el proyecto',
    afterClose.open.length === 1 && afterClose.active === firstProjectId &&
      afterClose.projects.includes('segundo-proyecto'),
    JSON.stringify(afterClose));

  // ---------- Regresión: temas y ecuaciones ----------
  const themeOk = await page.evaluate(() => {
    window.__latexLocal.setThemeById('kanagawa');
    const a = window.__latexLocal.currentThemeId;
    window.__latexLocal.setThemeById('dracula');
    return a === 'kanagawa' && window.__latexLocal.currentThemeId === 'dracula';
  });
  check('temas siguen aplicando', themeOk);
  const eqOk = await page.evaluate(async () => {
    const L = window.__latexLocal;
    L.openEquationEditor();
    await new Promise(r => setTimeout(r, 500));
    const has = !!document.querySelector('#sheetBody textarea, #sheetBody input');
    document.getElementById('sheetClose').click();
    return has;
  });
  check('editor de ecuaciones abre', eqOk);

  // Celular: barra de proyectos desplazable y un solo Compilar
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await page.waitForFunction(() => window.__ready === true, { timeout: 60000 });
  await page.evaluate(() => window.__latexLocal.enterEditor());
  await sleep(700);
  const mobile = await page.evaluate(() => {
    const bar = document.getElementById('workspaceBar');
    const compileBtns = [...document.querySelectorAll('button')]
      .filter(b => b.offsetParent !== null && b.textContent.trim() === 'Compilar').length;
    return {
      barVisible: bar.offsetParent !== null || bar.getClientRects().length > 0,
      barScrollW: bar.scrollWidth, barClientW: bar.clientWidth,
      compileBtns,
      noHScroll: document.documentElement.scrollWidth <= innerWidth + 1,
    };
  });
  check('celular: barra de proyectos usable y un solo Compilar',
    mobile.barVisible && mobile.compileBtns === 1 && mobile.noHScroll,
    JSON.stringify(mobile));
  await page.screenshot({ path: path.join(dist, 'captura-v0.7-celular.png') });
} finally {
  await browser.close();
  server.close();
}
const failed = checks.filter(c => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} comprobaciones OK`);
process.exit(failed.length ? 1 : 0);
