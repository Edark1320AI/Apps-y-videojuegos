// Prueba headless de la UI real de la app (build/assets) + motor BusyTeX.
// Sirve build/assets como raíz (equivalente a /assets en Android) y compila
// la plantilla inicial con babel en español. Uso:
//   CHROME_PATH=<chrome-headless-shell> node tests/run-ui-headless.mjs
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../engine-test/package.json', import.meta.url))('puppeteer-core');
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'build', 'assets');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.wasm': 'application/wasm', '.data': 'application/octet-stream', '.json': 'application/json',
  '.txt': 'text/plain', '.css': 'text/css', '.ldf': 'text/plain', '.sty': 'text/plain' };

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
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1000 });
  page.on('console', m => console.log('[page]', m.type(), m.text().slice(0, 300)));
  page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 500)));
  await page.goto(`http://127.0.0.1:${port}/www/index.html`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__ready === true, { timeout: 60000 });
  const t0 = Date.now();
  const result = await page.evaluate(() => window.__latexLocal.compile());
  const logText = await page.evaluate(() => document.getElementById('log').textContent);
  const status = await page.evaluate(() => document.getElementById('status').textContent);
  console.log(JSON.stringify({
    ...result,
    totalMs: Date.now() - t0,
    status,
    babelSpanishInLog: /spanish\.ldf|babel.*spanish/i.test(logText),
    logTail: logText.slice(-1200),
  }, null, 2));
  if (!result.success || !result.pdfBytes) process.exitCode = 2;
} finally {
  await browser.close();
  server.close();
}
