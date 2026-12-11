// Renderiza el vídeo fotograma a fotograma con Chromium headless.
//   node render.js --preview 3,10,27          -> PNGs de prueba en out/preview
//   node render.js --range 0:2670 --out out/part0.mp4
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const ROOT = __dirname;
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const FPS = 30;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff' };
function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(rsp);
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

(async () => {
  const srv = await serve();
  const qs = new URLSearchParams({ style: opt('--style', 'maniqui') });
  for (const k of ['label', 'hook', 'nv']) if (opt('--' + k)) qs.set(k, opt('--' + k));
  const url = `http://127.0.0.1:${srv.address().port}/index.html?${qs}`;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 400, height: 700 } });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error('[page]', m.text()); });
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.ready || window.loadError, null, { timeout: 180000 });
  const err = await page.evaluate(() => window.loadError);
  if (err) { console.error(err); process.exit(1); }

  const prev = opt('--preview');
  if (prev) {
    const dir = path.join(ROOT, 'out', 'preview'); fs.mkdirSync(dir, { recursive: true });
    for (const s of prev.split(',')) {
      const f = Math.round(parseFloat(s) * FPS);
      const t0 = Date.now();
      const data = await page.evaluate((f) => window.renderFrame(f), f);
      fs.writeFileSync(path.join(dir, `${opt('--style', 'maniqui')}_t${parseFloat(s).toFixed(2)}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
      console.log('frame', f, 'ms', Date.now() - t0);
    }
  } else {
    const [a, b] = opt('--range').split(':').map(Number);
    const outFile = path.resolve(opt('--out'));
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', outFile], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let f = a; f < b; f++) {
      const data = await page.evaluate((f) => window.renderFrame(f), f);
      const buf = Buffer.from(data.split(',')[1], 'base64');
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if ((f - a) % 60 === 0) console.log(`[${a}:${b}] frame ${f} ${((Date.now() - t0) / (f - a + 1)).toFixed(0)} ms/frame`);
    }
    ff.stdin.end();
    await new Promise((r) => ff.on('close', r));
  }
  await browser.close(); srv.close();
})();
