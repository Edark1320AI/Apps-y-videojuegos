// Prueba headless v0.5: zoom con dedos (pellizco simulado + doble
// toque), 34 temas mejorados/nuevos con buscador, importar XML nuevo,
// compilar plantilla, home/proyectos intactos y capturas por tema.
// Uso: CHROME_PATH=<chrome-headless-shell> node tests/run-ui-headless-v05.mjs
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
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'OK  ' : 'FALLO'} ${name}${detail ? ' — ' + detail : ''}`);
};
const url = `http://127.0.0.1:${port}/www/index.html`;
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1, hasTouch: true });
  page.on('console', m => { if (m.type() === 'error') console.log('[page error]', m.text().slice(0, 300)); });
  page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 500)));
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__ready === true, { timeout: 60000 });
  await sleep(700);

  const home = await page.evaluate(() => ({
    view: window.__latexLocal.view,
    projects: document.querySelectorAll('.project-card').length,
    templates: document.querySelectorAll('#homeTemplateGrid .home-template-card').length,
    themes: window.__latexLocal.themes,
  }));
  check('home intacto con proyectos y 11 plantillas',
    home.view === 'home' && home.projects >= 1 && home.templates === 11,
    JSON.stringify({ view: home.view, projects: home.projects, templates: home.templates }));
  const dark = home.themes.filter(t => t.type === 'oscuro').length;
  const light = home.themes.filter(t => t.type === 'claro').length;
  check('temas >= 30 (oscuros y claros)',
    home.themes.length >= 30 && dark >= 15 && light >= 15,
    `${home.themes.length} temas: ${dark} oscuros, ${light} claros`);
  check('temas nuevos presentes',
    ['synthwave-84', 'palenight', 'ayu-dark', 'everforest-dark', 'kanagawa',
     'rose-pine', 'github-dark', 'catppuccin-frappe', 'rose-pine-dawn',
     'everforest-light', 'kanagawa-lotus', 'flexoki-light', 'modus-operandi',
     'papercolor-light'].every(id => home.themes.some(t => t.id === id)));

  // Abrir el proyecto de ejemplo y compilar
  await page.click('.project-card');
  await page.waitForFunction(() => window.__latexLocal.view === 'editor', { timeout: 15000 });
  await sleep(500);
  const compiled = await page.evaluate(() => window.__latexLocal.compile());
  await sleep(600);
  check('plantilla compila a PDF', compiled.success && compiled.pages >= 1,
    JSON.stringify(compiled));

  const pdfState = () => page.evaluate(() => {
    const canvas = document.querySelector('#pdfPages canvas');
    return {
      scale: window.__latexLocal.pdfScale,
      fitWidth: window.__latexLocal.pdfFitWidth,
      label: document.getElementById('zoomLabel').textContent,
      canvasW: canvas ? canvas.width : 0,
      canvasCssW: canvas ? parseFloat(canvas.style.width) : 0,
      touchAction: getComputedStyle(document.getElementById('pdfScroll')).touchAction,
    };
  });
  const before = await pdfState();
  check('visor en ajuste de ancho con touch-action none',
    before.fitWidth && before.canvasW > 0 && before.touchAction === 'none',
    JSON.stringify(before));

  // Pellizco simulado: dos dedos que se separan al doble de distancia
  await page.evaluate(async () => {
    const el = document.getElementById('pdfScroll');
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 3;
    const fire = (type, id, x, y) => el.dispatchEvent(new PointerEvent(type, {
      pointerId: id, clientX: x, clientY: y, pointerType: 'touch',
      isPrimary: id === 1, bubbles: true, cancelable: true,
    }));
    const wait = ms => new Promise(res => setTimeout(res, ms));
    fire('pointerdown', 1, cx - 60, cy);
    fire('pointerdown', 2, cx + 60, cy);
    for (let i = 1; i <= 6; i++) {
      fire('pointermove', 1, cx - 60 - i * 20, cy);
      fire('pointermove', 2, cx + 60 + i * 20, cy);
      await wait(30);
    }
    fire('pointerup', 1, cx - 180, cy);
    fire('pointerup', 2, cx + 180, cy);
  });
  await sleep(1200);
  const afterPinch = await pdfState();
  check('pellizco acerca el PDF y re-renderiza nítido',
    afterPinch.scale > before.scale * 1.6 && !afterPinch.fitWidth &&
      afterPinch.canvasW > before.canvasW * 1.6 &&
      afterPinch.label === Math.round(afterPinch.scale * 100) + ' %',
    JSON.stringify({ before: before.scale, after: afterPinch }));
  await page.screenshot({ path: path.join(dist, 'captura-v0.5-pdf-zoom.png') });

  // Doble toque: vuelve a ajuste de ancho
  const doubleTap = () => page.evaluate(async () => {
    const el = document.getElementById('pdfScroll');
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 3;
    const fire = type => el.dispatchEvent(new PointerEvent(type, {
      pointerId: 7, clientX: cx, clientY: cy, pointerType: 'touch',
      isPrimary: true, bubbles: true, cancelable: true,
    }));
    const wait = ms => new Promise(res => setTimeout(res, ms));
    fire('pointerdown'); await wait(60); fire('pointerup');
    await wait(120);
    fire('pointerdown'); await wait(60); fire('pointerup');
  });
  await doubleTap();
  await sleep(1200);
  const afterTapFit = await pdfState();
  check('doble toque vuelve a ajuste de ancho', afterTapFit.fitWidth,
    JSON.stringify(afterTapFit));
  // Doble toque otra vez: zoom 200 %
  await doubleTap();
  await sleep(1200);
  const afterTapZoom = await pdfState();
  check('doble toque acerca a ~200 %',
    !afterTapZoom.fitWidth && Math.abs(afterTapZoom.scale - 2) < 0.05,
    JSON.stringify(afterTapZoom));

  // Botones sincronizados
  await page.click('#zoomFit');
  await sleep(900);
  const afterBtnFit = await pdfState();
  await page.click('#zoomIn');
  await sleep(900);
  const afterBtnIn = await pdfState();
  check('botones Ajustar/+ sincronizados con la etiqueta',
    afterBtnFit.fitWidth && afterBtnIn.scale > afterBtnFit.scale &&
      afterBtnIn.label === Math.round(afterBtnIn.scale * 100) + ' %',
    JSON.stringify({ fit: afterBtnFit.scale, in: afterBtnIn.scale, label: afterBtnIn.label }));
  await page.click('#zoomFit');
  await sleep(900);

  // Capturas por tema (editor + PDF)
  const shots = [
    ['dracula', 'captura-v0.5-dracula.png'],
    ['cobalt2', 'captura-v0.5-cobalt.png'],
    ['github-light', 'captura-v0.5-claro.png'],
    ['synthwave-84', 'captura-v0.5-nuevo.png'],
  ];
  for (const [id, file] of shots) {
    await page.evaluate(themeId => {
      window.__latexLocal.setThemeById(themeId);
      window.__latexLocal.showSideView('explorer');
    }, id);
    await sleep(700);
    const applied = await page.evaluate(() => window.__latexLocal.currentThemeId);
    check(`tema ${id} aplicado`, applied === id);
    await page.screenshot({ path: path.join(dist, file) });
  }

  // Selector de temas con buscador
  await page.evaluate(() => {
    window.__latexLocal.setThemeById('dracula');
    window.__latexLocal.showSideView('themes');
  });
  await sleep(600);
  const themePanel = await page.evaluate(() => ({
    cards: document.querySelectorAll('.theme-card').length,
    groups: [...document.querySelectorAll('.theme-group-title')].map(e => e.textContent),
    search: !!document.getElementById('themeSearch'),
  }));
  check('selector lista todos los temas agrupados con buscador',
    themePanel.cards >= 30 && themePanel.search &&
      themePanel.groups.length === 2,
    JSON.stringify(themePanel));
  await page.screenshot({ path: path.join(dist, 'captura-v0.5-temas.png') });
  await page.type('#themeSearch', 'rose');
  await sleep(400);
  const filtered = await page.evaluate(() =>
    [...document.querySelectorAll('.theme-card .theme-name span:first-child')]
      .map(e => e.textContent));
  check('buscador de temas filtra', filtered.length === 2 &&
    filtered.every(n => n.includes('Rosé')), filtered.join(', '));
  await page.evaluate(() => {
    const input = document.getElementById('themeSearch');
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await sleep(300);

  // Importar XML de un tema nuevo generado en temas/
  const xml = fs.readFileSync(path.join(here, '..', 'temas', 'tema-kanagawa.xml'), 'utf8');
  const imported = await page.evaluate(xmlText => {
    const theme = window.__latexLocal.importThemeXml(xmlText);
    return {
      name: theme.name, type: theme.type,
      bg: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
      current: window.__latexLocal.currentThemeId,
    };
  }, xml);
  check('importar XML nuevo reproduce el tema',
    imported.name === 'Kanagawa' && imported.bg === '#1f1f28',
    JSON.stringify(imported));
  const exported = await page.evaluate(() => window.__latexLocal.exportThemeXml());
  check('exportar XML del tema actual', exported.includes('<tema') &&
    exported.includes('#1f1f28'));

  // --- Ampliación: barra rápida, ecuaciones, catálogo, paneles ---
  await page.evaluate(() => window.__latexLocal.setThemeById('dracula'));
  const docText = () => page.evaluate(() =>
    window.__latexLocal.state.files.get(window.__latexLocal.activePath).text);
  const quick = await page.evaluate(() =>
    [...document.querySelectorAll('#quickBar [data-quick]')].map(b => b.dataset.quick));
  check('barra rápida con botones funcionales', quick.length >= 18 &&
    ['deshacer', 'negrita', 'seccion', 'lista', 'ecuaciones', 'compilar']
      .every(id => quick.includes(id)), quick.join(','));
  await page.evaluate(() => {
    const view = window.__latexLocal.editorView;
    view.dispatch({ selection: { anchor: view.state.doc.length } });
    view.focus();
  });
  await page.click('#quickBar [data-quick="negrita"]');
  await sleep(300);
  check('botón negrita inserta \\textbf', (await docText()).includes('\\textbf{'));
  await page.click('#quickBar [data-quick="seccion"]');
  await sleep(300);
  check('botón sección inserta \\section', (await docText()).includes('\\section{'));
  await page.click('#quickBar [data-quick="lista"]');
  await sleep(300);
  const withList = await docText();
  check('botón lista inserta itemize', withList.includes('\\begin{itemize}'));
  await page.click('#quickBar [data-quick="deshacer"]');
  await sleep(300);
  check('botón deshacer revierte la lista',
    !(await docText()).includes('\\begin{itemize}'));

  const catalogCount = await page.evaluate(() => window.__latexLocal.mathCatalogCount);
  check('catálogo de símbolos >= 200', catalogCount >= 200, String(catalogCount));

  // Editor visual de ecuaciones desde la barra rápida
  await page.click('#quickBar [data-quick="ecuaciones"]');
  await sleep(700);
  const eqOpen = await page.evaluate(() => ({
    preview: !!document.querySelector('#eqPreview .katex'),
    templates: document.querySelectorAll('[data-eq-template]').length,
    categories: [...document.querySelectorAll('#eqCatalog details')]
      .map(d => d.dataset.category),
    catalogButtons: document.querySelectorAll('#eqCatalog .symbol-btn').length,
  }));
  check('panel de ecuaciones con vista previa KaTeX y categorías',
    eqOpen.preview && eqOpen.templates >= 18 && eqOpen.catalogButtons >= 200 &&
      eqOpen.categories.some(c => c.includes('Griego')) &&
      eqOpen.categories.some(c => c.includes('Integrales')),
    JSON.stringify(eqOpen));
  await page.screenshot({ path: path.join(dist, 'captura-v0.5-ecuaciones.png') });

  // Construir integral con límites + suma con límites + griega desde el catálogo
  await page.evaluate(() => {
    const ta = document.getElementById('eqLatex');
    ta.value = '';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.focus();
  });
  const clickSymbol = codePart => page.evaluate(part => {
    const ta = document.getElementById('eqLatex');
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
    const btn = [...document.querySelectorAll('#eqCatalog .symbol-btn')]
      .find(b => b.dataset.symbol.includes(part));
    if (!btn) return false;
    btn.click();
    return true;
  }, codePart);
  check('insertar integral con límites del catálogo', await clickSymbol('\\int_{'));
  await sleep(250);
  check('insertar suma con límites del catálogo', await clickSymbol('\\sum_{i=1}'));
  await sleep(250);
  await page.type('#eqCatalogSearch', 'alpha');
  await sleep(400);
  const alphaFound = await page.evaluate(() =>
    [...document.querySelectorAll('#eqCatalog .symbol-btn')]
      .some(b => b.dataset.symbol === '\\alpha'));
  check('buscador del catálogo encuentra alpha', alphaFound);
  await clickSymbol('\\alpha');
  await sleep(300);
  const eqBuilt = await page.evaluate(() => ({
    latex: document.getElementById('eqLatex').value,
    previewOk: !!document.querySelector('#eqPreview .katex') &&
      !document.getElementById('eqPreview').classList.contains('eq-error'),
  }));
  check('ecuación construida renderiza en KaTeX sin error',
    eqBuilt.previewOk && eqBuilt.latex.includes('\\int_{') &&
      eqBuilt.latex.includes('\\sum_{i=1}') && eqBuilt.latex.includes('\\alpha'),
    eqBuilt.latex);
  // Insertar en el documento (modo destacada) y compilar: cursor antes
  // de \end{document} para que la ecuación entre en el PDF.
  await page.evaluate(() => {
    const view = window.__latexLocal.editorView;
    const doc = view.state.doc.toString();
    const at = doc.lastIndexOf('\\end{document}');
    view.dispatch({ selection: { anchor: at }, scrollIntoView: true });
  });
  await page.evaluate(() => {
    [...document.querySelectorAll('.sheet-actions button')]
      .find(b => b.textContent.includes('Insertar en el documento')).click();
  });
  await sleep(500);
  const docWithEq = await docText();
  check('ecuación insertada en el documento',
    docWithEq.includes('\\int_{') && docWithEq.includes('\\sum_{i=1}'));
  const compiledEq = await page.evaluate(() => window.__latexLocal.compile());
  await sleep(600);
  check('documento con la ecuación compila a PDF',
    compiledEq.success && compiledEq.pages >= 1, JSON.stringify(compiledEq));

  // Pegar LaTeX y verlo renderizado
  await page.click('#quickBar [data-quick="ecuaciones"]');
  await sleep(600);
  await page.evaluate(() => {
    const ta = document.getElementById('eqLatex');
    ta.value = '\\oint_C \\vec{B} \\cdot d\\vec{l} = \\mu_0 I';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await sleep(400);
  const pasted = await page.evaluate(() => ({
    previewOk: !!document.querySelector('#eqPreview .katex') &&
      !document.getElementById('eqPreview').classList.contains('eq-error'),
  }));
  check('pegar LaTeX se renderiza en la vista previa', pasted.previewOk);
  await page.evaluate(() => {
    [...document.querySelectorAll('.sheet-actions button')]
      .find(b => b.textContent === 'Cancelar').click();
  });
  await sleep(400);

  // Editar ecuación existente: cursor dentro de la insertada y reemplazar
  await page.evaluate(() => {
    const view = window.__latexLocal.editorView;
    const doc = view.state.doc.toString();
    const at = doc.indexOf('\\int_{');
    view.dispatch({ selection: { anchor: at + 3 }, scrollIntoView: true });
    view.focus();
  });
  await page.click('#quickBar [data-quick="ecuaciones"]');
  await sleep(600);
  const editing = await page.evaluate(() => ({
    title: document.getElementById('sheetTitle').textContent,
    latex: document.getElementById('eqLatex').value,
  }));
  check('editar ecuación existente la carga en el panel',
    editing.title.includes('Editar') && editing.latex.includes('\\int_{'),
    JSON.stringify(editing));
  await page.evaluate(() => {
    const ta = document.getElementById('eqLatex');
    ta.value = 'E = mc^2';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    [...document.querySelectorAll('.sheet-actions button')]
      .find(b => b.textContent.includes('Reemplazar')).click();
  });
  await sleep(500);
  const docEdited = await docText();
  check('reemplazar ecuación en el documento',
    docEdited.includes('E = mc^2') && !docEdited.includes('\\sum_{i=1}'));

  // Paneles redimensionables: arrastrar el divisor editor|PDF
  const dragResizer = (selector, dx, dy = 0) => page.evaluate(async (sel, ddx, ddy) => {
    const el = document.querySelector(sel);
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const fire = (type, cx, cy) => el.dispatchEvent(new PointerEvent(type, {
      pointerId: 3, clientX: cx, clientY: cy, pointerType: 'touch',
      isPrimary: true, bubbles: true, cancelable: true,
    }));
    const wait = ms => new Promise(res => setTimeout(res, ms));
    fire('pointerdown', x, y);
    for (let i = 1; i <= 5; i++) { fire('pointermove', x + ddx * i / 5, y + ddy * i / 5); await wait(40); }
    fire('pointerup', x + ddx, y + ddy);
  }, selector, dx, dy);
  const paneWidths = () => page.evaluate(() => ({
    editor: document.getElementById('editorPane').getBoundingClientRect().width,
    pdf: document.getElementById('pdfPane').getBoundingClientRect().width,
    sidebar: document.getElementById('sidebar').getBoundingClientRect().width,
    layout: JSON.parse(localStorage.getItem('latexlocal.layout') || '{}'),
    resizerW: document.getElementById('splitResizer').getBoundingClientRect().width,
  }));
  const widthsBefore = await paneWidths();
  await dragResizer('#splitResizer', -260);
  await sleep(900);
  const widthsAfter = await paneWidths();
  check('divisor editor|PDF redimensiona (PDF más ancho) y persiste',
    widthsAfter.pdf > widthsBefore.pdf + 150 &&
      widthsAfter.layout.splitPct < 50 && widthsAfter.resizerW >= 12,
    JSON.stringify({ before: widthsBefore, after: widthsAfter }));
  await page.screenshot({ path: path.join(dist, 'captura-v0.5-paneles.png') });
  await dragResizer('#sidebarResizer', 90);
  await sleep(500);
  const widthsSidebar = await paneWidths();
  check('divisor del panel lateral redimensiona y persiste',
    widthsSidebar.sidebar > widthsAfter.sidebar + 50 &&
      widthsSidebar.layout.sidebarW > 300,
    JSON.stringify(widthsSidebar));

  // Persistencia tras recargar
  await page.reload({ waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__ready === true, { timeout: 60000 });
  await sleep(700);
  await page.click('.project-card');
  await page.waitForFunction(() => window.__latexLocal.view === 'editor', { timeout: 15000 });
  await sleep(700);
  const widthsReload = await paneWidths();
  check('tamaños de paneles persisten tras recargar',
    Math.abs(widthsReload.pdf - widthsSidebar.pdf) < 60 &&
      Math.abs(widthsReload.sidebar - widthsSidebar.sidebar) < 30,
    JSON.stringify(widthsReload));
  // Doble clic en el divisor restablece
  await page.evaluate(() => {
    document.getElementById('splitResizer')
      .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  });
  await sleep(700);
  const widthsReset = await paneWidths();
  check('doble toque/clic en el divisor restablece el tamaño',
    !widthsReset.layout.splitPct &&
      Math.abs(widthsReset.editor - widthsReset.pdf) < widthsReset.editor * 0.35,
    JSON.stringify(widthsReset));

  // Volver a Dracula y comprobar que el editor sigue vivo
  await page.evaluate(() => window.__latexLocal.setThemeById('dracula'));
  await sleep(400);
  const finalState = await page.evaluate(() => ({
    theme: window.__latexLocal.currentThemeId,
    files: window.__latexLocal.files,
    pdfPages: window.__latexLocal.pdfPages,
  }));
  check('estado final sano', finalState.theme === 'dracula' &&
    finalState.files.includes('main.tex'),
    JSON.stringify(finalState));
} finally {
  await browser.close();
  server.close();
}
const failed = checks.filter(c => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} comprobaciones OK`);
process.exit(failed.length ? 1 : 0);
