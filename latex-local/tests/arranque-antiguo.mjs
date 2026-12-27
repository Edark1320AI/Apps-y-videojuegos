// Prueba de arranque simulando un WebView antiguo (sin las API de 2024-2026).
// Uso: node arranque-antiguo.mjs <carpeta de assets ya preparada>
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const root = path.resolve(process.argv[2]);
const OLD = `
for (const k of ['Iterator','Float16Array']) delete globalThis[k];
for (const [o, ks] of [[Promise,['try','withResolvers']],[Map.prototype,['getOrInsertComputed','getOrInsert']],
  [WeakMap.prototype,['getOrInsertComputed','getOrInsert']],[Math,['sumPrecise']],[Uint8Array,['fromBase64','fromHex']],
  [Uint8Array.prototype,['toHex','toBase64','setFromBase64']],[URL,['parse']],[AbortSignal,['any']],
  [Array.prototype,['findLast','findLastIndex','toSorted','at']],[Object,['hasOwn','groupBy']]])
  for (const k of ks) delete o[k];
`;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json' };

// Servidor local: el paquete de TeX (~340 MB) se envía por partes, no en memoria.
const server = http.createServer((req, res) => {
  const p = new URL(req.url, 'http://localhost').pathname;
  const file = path.join(root, p.replace(/^\/assets\//, ''));
  if (!file.startsWith(root) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  // El worker de PDF.js también debe correr sin las API nuevas.
  if (file.endsWith('pdf.worker.min.mjs')) return res.end(OLD + fs.readFileSync(file, 'utf8'));
  res.setHeader('Content-Length', fs.statSync(file).size);
  fs.createReadStream(file).pipe(res);
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1210, height: 700 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => console.log('[consola]', m.text().slice(0, 300)));
page.on('crash', () => console.log('La página se cerró por un fallo'));
await page.addInitScript(OLD);

const check = (ok, what) => { if (!ok) throw new Error(`FALLA: ${what}\n${errors.join('\n')}`); console.log('OK', what); };
try {
  await page.goto(`http://127.0.0.1:${server.address().port}/assets/www/index.html`);
  await page.waitForFunction(() => window.__ready, null, { timeout: 30000 }).catch(() => {});
  check(await page.evaluate(() => !!window.__ready), 'la app arranca');
  check(await page.evaluate(() => window.__latexLocal.templates.length >= 11), 'hay plantillas');
  await page.locator('.home-template-card').first().click();
  await page.waitForFunction(() => window.__latexLocal.view !== 'home', null, { timeout: 30000 }).catch(() => {});
  check(await page.evaluate(() => window.__latexLocal.view !== 'home'), 'crear proyecto abre el editor');
  await page.evaluate(() => window.__latexLocal.compile());
  await page.waitForFunction(() => window.__latexLocal.pdfPages > 0, null, { timeout: 300000 }).catch(() => {});
  if (!await page.evaluate(() => window.__latexLocal.pdfPages > 0))
    console.log('--- PANTALLA ---\n' + (await page.locator('body').innerText()).slice(-4000));
  check(await page.evaluate(() => window.__latexLocal.pdfPages > 0), 'compila y muestra el PDF');
  check(errors.length === 0, 'sin errores de JavaScript');
} finally {
  await browser.close();
  server.close();
}
