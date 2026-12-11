// Renderiza una historia fotograma a fotograma con Chromium headless.
//   node motor/render.js <slug> --preview 3,10,27        -> historias/<slug>/out/preview/t3.00.jpg ...  (segundos de la narración)
//   node motor/render.js <slug> --preview-hook 0,0.6     -> fotogramas del gancho
//   node motor/render.js <slug> --range 0:900 --out historias/<slug>/out/part0.mp4   (fotogramas del vídeo final, gancho incluido)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const SLUG = args[0];
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const FPS = 30;
const HDIR = path.join(ROOT, 'historias', SLUG || '');
if (!SLUG || !fs.existsSync(path.join(HDIR, 'historia.json'))) { console.error('Uso: node motor/render.js <slug> ...  (no existe historias/<slug>/historia.json)'); process.exit(1); }
const CONF = JSON.parse(fs.readFileSync(path.join(HDIR, 'historia.json'), 'utf8'));
const HOOKF = Math.round((CONF.gancho?.segundos || 0) * FPS);

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff' };
function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
      if (!p.startsWith(ROOT) || /audio\.|\.mp4$|\.wav$/.test(p) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(rsp);
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

(async () => {
  const srv = await serve();
  const qs = new URLSearchParams({ historia: SLUG });
  if (opt('--style')) qs.set('style', opt('--style'));
  const url = `http://127.0.0.1:${srv.address().port}/motor/index.html?${qs}`;
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 400, height: 700 } });
  page.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text()); });
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.ready || window.loadError, null, { timeout: 180000 });
  const err = await page.evaluate(() => window.loadError);
  if (err) { console.error(err); process.exit(1); }

  const prev = opt('--preview'), prevHook = opt('--preview-hook');
  if (prev || prevHook) {
    const dir = path.join(HDIR, 'out', 'preview'); fs.mkdirSync(dir, { recursive: true });
    for (const s of (prev || prevHook).split(',')) {
      const sec = parseFloat(s);
      const f = prev ? HOOKF + Math.round(sec * FPS) : Math.round(sec * FPS);
      const data = await page.evaluate((f) => window.renderFrame(f), f);
      fs.writeFileSync(path.join(dir, `${prev ? '' : 'gancho_'}t${sec.toFixed(2)}.jpg`), Buffer.from(data.split(',')[1], 'base64'));
    }
    console.log('previas en', dir);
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
      if ((f - a) % 150 === 0) console.log(`[${a}:${b}] fotograma ${f} · ${((Date.now() - t0) / (f - a + 1)).toFixed(0)} ms/fotograma`);
    }
    ff.stdin.end();
    await new Promise((r) => ff.on('close', r));
  }
  await browser.close(); srv.close();
})();
