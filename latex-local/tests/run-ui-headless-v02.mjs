// Prueba headless v0.2: UI real (build/assets) + motor BusyTeX + capturas.
// Verifica: código visible en CodeMirror, PDF renderizado en canvas (PDF.js),
// importar .tex + imagen y compilar con \includegraphics, importar .zip.
// Uso: CHROME_PATH=<chrome-headless-shell> node tests/run-ui-headless-v02.mjs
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

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--js-flags=--max-old-space-size=4096'],
});
const out = {};
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'error') console.log('[page error]', m.text().slice(0, 300)); });
  page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 500)));
  await page.goto(`http://127.0.0.1:${port}/www/index.html`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__ready === true, { timeout: 60000 });
  await new Promise(r => setTimeout(r, 800));

  // (a) Editor con código visible
  out.editor = await page.evaluate(() => {
    const content = document.querySelector('.cm-content');
    const gutters = document.querySelectorAll('.cm-lineNumbers .cm-gutterElement');
    const firstLine = document.querySelector('.cm-line');
    return {
      hasCodeMirror: !!content,
      codeVisible: !!content && content.textContent.includes('documentclass'),
      gutterNumbers: gutters.length,
      firstLineText: firstLine ? firstLine.textContent.slice(0, 60) : null,
      tabs: [...document.querySelectorAll('.tab')].map(t => t.textContent.trim()),
      treeFiles: [...document.querySelectorAll('#fileTree .fname')].map(t => t.textContent),
    };
  });
  await page.screenshot({ path: path.join(dist, 'captura-v0.2-editor.png') });

  // (b) Compilar plantilla y PDF en canvas
  const t0 = Date.now();
  out.compile1 = await page.evaluate(() => window.__latexLocal.compile());
  out.compile1.totalMs = Date.now() - t0;
  await new Promise(r => setTimeout(r, 600));
  out.pdf = await page.evaluate(() => {
    const canvases = [...document.querySelectorAll('.pdf-page canvas')];
    let nonWhite = 0;
    if (canvases[0]) {
      const c = canvases[0];
      const ctx = c.getContext('2d');
      const img = ctx.getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < img.length; i += 16) {
        if (img[i] < 240 || img[i + 1] < 240 || img[i + 2] < 240) nonWhite++;
      }
    }
    return {
      canvases: canvases.length,
      firstCanvas: canvases[0] ? [canvases[0].width, canvases[0].height] : null,
      nonWhiteSamples: nonWhite,
      pageInfo: document.getElementById('pdfPageInfo').textContent,
      status: document.getElementById('statusCompile').textContent,
    };
  });
  await page.screenshot({ path: path.join(dist, 'captura-v0.2-pdf.png') });

  // (c) Importar .tex + imagen PNG y compilar con \includegraphics
  out.importCompile = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 400; canvas.height = 240;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 400, 240);
    grad.addColorStop(0, '#1f9d55'); grad.addColorStop(1, '#0078d4');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 400, 240);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 36px sans-serif';
    ctx.fillText('Figura importada', 60, 130);
    const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
    const png = new Uint8Array(await blob.arrayBuffer());
    const capitulo = '\\section{Capítulo importado}\nTexto desde un archivo .tex importado del dispositivo.\n\n\\begin{figure}[h]\n\\centering\n\\includegraphics[width=0.7\\textwidth]{figura.png}\n\\caption{Imagen importada}\n\\end{figure}\n';
    const added = await window.__latexLocal.importFiles([
      { name: 'capitulo.tex', data: new TextEncoder().encode(capitulo) },
      { name: 'figura.png', data: png },
    ]);
    const st = window.__latexLocal.state;
    const main = st.files.get('main.tex');
    main.text = main.text.replace('\\end{document}', '\\input{capitulo}\n\n\\end{document}');
    window.__latexLocal.showInEditor('capitulo.tex');
    const result = await window.__latexLocal.compile();
    return { added, files: window.__latexLocal.files, result };
  });
  await new Promise(r => setTimeout(r, 600));
  await page.screenshot({ path: path.join(dist, 'captura-v0.2-importado.png') });

  // (d) Importar proyecto .zip
  const zipBytes = zipSync({
    'mi-proyecto/main.tex': strToU8('\\documentclass{article}\n\\usepackage[spanish]{babel}\n\\begin{document}\nHola desde ZIP.\n\\end{document}\n'),
    'mi-proyecto/notas.txt': strToU8('notas del proyecto'),
  });
  out.zipImport = await page.evaluate(async b64 => {
    const bin = atob(b64);
    const data = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i);
    const added = await window.__latexLocal.importFiles([{ name: 'mi-proyecto.zip', data }]);
    return { added, files: window.__latexLocal.files, mainPath: window.__latexLocal.state.mainPath };
  }, Buffer.from(zipBytes).toString('base64'));

  console.log(JSON.stringify(out, null, 2));
  const ok = out.editor.hasCodeMirror && out.editor.codeVisible && out.editor.gutterNumbers > 5
    && out.compile1.success && out.pdf.canvases >= 1 && out.pdf.nonWhiteSamples > 100
    && out.importCompile.result.success
    && out.zipImport.files.some(f => f.endsWith('notas.txt'));
  if (!ok) { console.error('VERIFICACIÓN FALLIDA'); process.exitCode = 2; }
  else console.log('VERIFICACIÓN OK');
} finally {
  await browser.close();
  server.close();
}
