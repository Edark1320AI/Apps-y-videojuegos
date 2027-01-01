// Prueba headless v0.4: pantalla de inicio, múltiples proyectos,
// migración v0.3, plantillas nuevas (artículo científico, libro,
// recetario, Beamer), importar imagen y ZIP, capturas.
// Uso: CHROME_PATH=<chrome-headless-shell> node tests/run-ui-headless-v04.mjs
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../engine-test/package.json', import.meta.url))('puppeteer-core');
const { zipSync, strToU8 } = createRequire(new URL('../web-src/package.json', import.meta.url))('fflate');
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
  // --- Migración del proyecto único v0.3 (contexto limpio) ---
  const ctx = await browser.createBrowserContext();
  const mig = await ctx.newPage();
  await mig.setViewport({ width: 1280, height: 800 });
  await mig.evaluateOnNewDocument(() => {
    try {
      localStorage.setItem('latexlocal.v2.project', JSON.stringify({
        projectName: 'proyecto-v03', engine: 'pdflatex', mainPath: 'main.tex',
        themeId: 'nord', customThemes: [], fontSize: 15, wordWrap: false, tabSize: 2,
        textFiles: {
          'main.tex': '\\documentclass{article}\n\\usepackage[spanish]{babel}\n\\begin{document}\nProyecto de la v0.3 migrado.\n\\end{document}\n',
          'refs.bib': '',
        },
        binaryPaths: [], openTabs: ['main.tex'], activePath: 'main.tex',
      }));
    } catch (e) { window.__migError = String(e); }
  });
  mig.on('pageerror', e => console.log('[mig pageerror]', String(e).slice(0, 300)));
  await mig.goto(url, { waitUntil: 'load', timeout: 60000 });
  await mig.waitForFunction(() => window.__ready === true, { timeout: 60000 });
  await sleep(600);
  const migOut = await mig.evaluate(() => ({
    view: window.__latexLocal.view,
    projects: window.__latexLocal.projects.map(p => p.name),
    cards: [...document.querySelectorAll('.project-card h4')].map(e => e.textContent),
    theme: window.__latexLocal.currentThemeId,
    files: window.__latexLocal.files,
  }));
  check('migración v0.3: proyecto aparece en el home',
    migOut.projects.includes('proyecto-v03') && migOut.cards.includes('proyecto-v03'),
    JSON.stringify(migOut));
  check('migración v0.3: tema y archivos conservados',
    migOut.theme === 'nord' && migOut.files.includes('main.tex'));
  check('al abrir se muestra el home', migOut.view === 'home');
  await ctx.close();

  // --- Flujo principal ---
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'error') console.log('[page error]', m.text().slice(0, 300)); });
  page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 500)));
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__ready === true, { timeout: 60000 });
  await sleep(700);

  const home = await page.evaluate(() => ({
    view: window.__latexLocal.view,
    homeVisible: getComputedStyle(document.getElementById('homeView')).display !== 'none',
    projectCards: document.querySelectorAll('.project-card').length,
    templateCards: document.querySelectorAll('#homeTemplateGrid .home-template-card').length,
    templates: window.__latexLocal.templates,
    search: !!document.getElementById('homeSearch'),
    newBtn: !!document.getElementById('homeNewBtn'),
    importBtn: !!document.getElementById('homeImportBtn'),
  }));
  check('home al abrir con proyectos y plantillas',
    home.view === 'home' && home.homeVisible && home.projectCards >= 1
      && home.templateCards === 11 && home.search && home.newBtn && home.importBtn,
    JSON.stringify(home));
  check('plantillas nuevas presentes',
    ['articulo-cientifico', 'libro', 'recetario', 'beamer', 'en-blanco']
      .every(id => home.templates.includes(id)), home.templates.join(','));

  const openTemplate = async id => {
    await page.evaluate(() => window.__latexLocal.goHome());
    await sleep(350);
    await page.click(`#homeTemplateGrid [data-template="${id}"]`);
    await page.waitForFunction(() => window.__latexLocal.view === 'editor', { timeout: 15000 });
    await sleep(400);
    return page.evaluate(() => ({
      files: window.__latexLocal.files,
      projectId: window.__latexLocal.projectId,
      name: window.__latexLocal.state.projectName,
    }));
  };

  // Artículo científico con Biber
  const art = await openTemplate('articulo-cientifico');
  check('plantilla artículo científico crea proyecto', art.files.includes('refs.bib'), JSON.stringify(art));
  const artCompile = await page.evaluate(() => window.__latexLocal.compile());
  await sleep(600);
  check('artículo científico compila con Biber',
    artCompile.success && artCompile.pdfBytes > 10000, JSON.stringify(artCompile));
  await page.screenshot({ path: path.join(dist, 'captura-v0.4-editor.png') });

  // Imagen real importada por la ruta JS + figura + miniatura
  const imgOut = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 480; canvas.height = 300;
    const g = canvas.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 480, 300);
    grad.addColorStop(0, '#1f6feb'); grad.addColorStop(1, '#50fa7b');
    g.fillStyle = grad; g.fillRect(0, 0, 480, 300);
    g.fillStyle = '#ffffff'; g.font = 'bold 42px sans-serif';
    g.fillText('Figura de prueba', 60, 160);
    const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
    const data = new Uint8Array(await blob.arrayBuffer());
    const added = await window.__latexLocal.importFiles(
      [{ name: 'figura-prueba.png', data }], 'editor');
    window.__latexLocal.showInEditor('main.tex');
    const lines = window.__latexLocal.state.files.get('main.tex').text.split('\n');
    const disc = lines.findIndex(l => l.includes('\\section{Discusión}'));
    window.__latexLocal.gotoLine(disc + 2);
    window.__latexLocal.insertSnippet(
      '\\begin{figure}[h]\n\\centering\n\\includegraphics[width=0.7\\textwidth]{figura-prueba.png}\n' +
      '\\caption{Imagen importada desde el dispositivo}\n\\label{fig:importada}\n\\end{figure}\n');
    return {
      added,
      files: window.__latexLocal.files,
      thumbs: document.querySelectorAll('#fileTree .tree-thumb').length,
    };
  });
  await sleep(500);
  const imgCompile = await page.evaluate(() => window.__latexLocal.compile());
  check('importar imagen + \\includegraphics compila',
    imgOut.added.includes('figura-prueba.png') && imgCompile.success,
    JSON.stringify({ imgOut, imgCompile }));
  check('miniatura de imagen en el explorador', imgOut.thumbs >= 1, `thumbs=${imgOut.thumbs}`);

  // Libro con capítulos separados
  const libro = await openTemplate('libro');
  check('plantilla libro con capítulos separados',
    libro.files.includes('capitulo1.tex') && libro.files.includes('capitulo2.tex'),
    JSON.stringify(libro));
  const libroCompile = await page.evaluate(() => window.__latexLocal.compile());
  check('libro compila', libroCompile.success && libroCompile.pages >= 4,
    JSON.stringify(libroCompile));

  // Recetario
  await openTemplate('recetario');
  const recCompile = await page.evaluate(() => window.__latexLocal.compile());
  check('recetario compila', recCompile.success && recCompile.pages >= 2,
    JSON.stringify(recCompile));

  // Beamer (diapositivas)
  await openTemplate('beamer');
  const beamerCompile = await page.evaluate(() => window.__latexLocal.compile());
  check('presentación Beamer compila', beamerCompile.success && beamerCompile.pages >= 4,
    JSON.stringify(beamerCompile));

  // Duplicar / renombrar / borrar / buscar
  const ops = await page.evaluate(async () => {
    const api = window.__latexLocal;
    await api.goHome();
    const before = api.projects.length;
    const target = api.projects.find(p => p.name.includes('Recetario')) || api.projects[0];
    const copy = await api.duplicateProject(target.id);
    const afterDup = api.projects.length;
    await api.renameProject(copy.id, 'Recetario de la abuela');
    const renamed = api.projects.some(p => p.name === 'Recetario de la abuela');
    const deleted = await api.deleteProject(copy.id, { confirm: false });
    const afterDel = api.projects.length;
    return { before, afterDup, renamed, deleted, afterDel,
      names: api.projects.map(p => p.name) };
  });
  check('duplicar/renombrar/borrar proyecto',
    ops.afterDup === ops.before + 1 && ops.renamed && ops.deleted
      && ops.afterDel === ops.before, JSON.stringify(ops));

  await page.type('#homeSearch', 'libro');
  await sleep(350);
  const searchOut = await page.evaluate(() => ({
    cards: [...document.querySelectorAll('.project-card h4')].map(e => e.textContent),
  }));
  check('buscador de proyectos filtra',
    searchOut.cards.length >= 1 && searchOut.cards.every(n => /libro/i.test(n)),
    JSON.stringify(searchOut));
  await page.evaluate(() => {
    const input = document.getElementById('homeSearch');
    input.value = ''; input.dispatchEvent(new Event('input'));
  });
  await sleep(350);
  await page.screenshot({ path: path.join(dist, 'captura-v0.4-home-tablet.png') });

  // Importar ZIP crea proyecto nuevo y compila
  const zipBytes = zipSync({
    'mi-proyecto/main.tex': strToU8(
      '\\documentclass{article}\n\\usepackage[spanish]{babel}\n' +
      '\\begin{document}\nProyecto importado desde ZIP.\n\\end{document}\n'),
    'mi-proyecto/notas.txt': strToU8('notas'),
  });
  const zipB64 = Buffer.from(zipBytes).toString('base64');
  const zipOut = await page.evaluate(async b64 => {
    const bin = atob(b64);
    const data = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
    const before = window.__latexLocal.projects.length;
    await window.__latexLocal.importFiles([{ name: 'mi-proyecto.zip', data }], 'home');
    return {
      before, after: window.__latexLocal.projects.length,
      name: window.__latexLocal.state.projectName,
      files: window.__latexLocal.files, view: window.__latexLocal.view,
    };
  }, zipB64);
  const zipCompile = await page.evaluate(() => window.__latexLocal.compile());
  check('importar ZIP crea proyecto nuevo y compila',
    zipOut.after === zipOut.before + 1 && zipOut.files.includes('main.tex')
      && zipCompile.success, JSON.stringify({ zipOut, zipCompile }));

  // Exportar ZIP de un proyecto (descarga interceptada en headless)
  const exportOut = await page.evaluate(async () => {
    const id = window.__latexLocal.projectId;
    return { ok: await window.__latexLocal.exportProjectZip(id) };
  });
  check('exportar proyecto como ZIP', exportOut.ok === true, JSON.stringify(exportOut));

  // Persistencia: recargar y seguir viendo los proyectos en el home
  await page.reload({ waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__ready === true, { timeout: 60000 });
  await sleep(700);
  const afterReload = await page.evaluate(() => ({
    view: window.__latexLocal.view,
    projects: window.__latexLocal.projects.map(p => p.name),
    cards: document.querySelectorAll('.project-card').length,
  }));
  check('proyectos persisten tras recargar',
    afterReload.view === 'home' && afterReload.projects.length >= 5
      && afterReload.cards === afterReload.projects.length,
    JSON.stringify(afterReload));

  // Home en celular
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 1 });
  await sleep(700);
  const mobile = await page.evaluate(() => ({
    view: window.__latexLocal.view,
    homeVisible: getComputedStyle(document.getElementById('homeView')).display !== 'none',
    bottomnav: getComputedStyle(document.getElementById('bottomnav')).display !== 'none',
    inicioActive: document.querySelector('#bottomnav [data-mobile="inicio"]')?.classList.contains('active'),
    overflow: document.documentElement.scrollWidth - innerWidth,
    cards: document.querySelectorAll('.project-card').length,
  }));
  check('home en celular con navegación inferior sin desborde',
    mobile.view === 'home' && mobile.homeVisible && mobile.bottomnav
      && mobile.inicioActive && mobile.overflow <= 1, JSON.stringify(mobile));
  await page.screenshot({ path: path.join(dist, 'captura-v0.4-home-celular.png') });

  // Abrir proyecto desde el home en celular
  await page.click('.project-card');
  await page.waitForFunction(() => window.__latexLocal.view === 'editor', { timeout: 15000 });
  await sleep(500);
  const mobileEditor = await page.evaluate(() => ({
    view: window.__latexLocal.view,
    editorVisible: !!document.querySelector('.cm-editor'),
    code: document.querySelector('.cm-content')?.textContent.slice(0, 60) || '',
  }));
  check('abrir proyecto desde el home en celular',
    mobileEditor.view === 'editor' && mobileEditor.editorVisible
      && mobileEditor.code.includes('documentclass'), JSON.stringify(mobileEditor));
} finally {
  await browser.close();
  server.close();
}
const failed = checks.filter(c => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} comprobaciones OK`);
if (failed.length) process.exit(1);
