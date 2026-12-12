// MOTOR DE LOS SHORTS: postproceso, subtítulos, gancho inicial y visión nocturna.
// Carga la historia de /historias/<slug>/ (historia.json + timeline.js + scenes.js).
// URL: index.html?historia=<slug>[&style=vision]
import * as THREE from 'three';
import { clamp, smooth, noise1, FIGURES } from './builders.js';
import { VOICE } from './kit.js';
import { STYLE, CFG } from './style.js';

const qp = new URLSearchParams(location.search);
const SLUG = qp.get('historia');
const BASE = `/historias/${SLUG}/`;
const CONF = await (await fetch(BASE + 'historia.json')).json();
const { SUBS, FPS, WARP } = await import(BASE + 'timeline.js');
// WARP (opcional, para reparar un vídeo ya montado): [[t_viejo, t_voz], ...]. Los subtítulos van con el reloj
// de la voz; los planos se escribieron con el reloj viejo, así que se les pasa sceneT(t). Ver sincro.py.
const sceneT = !WARP ? (t) => t : (t) => {
  const P = [[0, 0], ...WARP, [1e4, 1e4]];
  for (let i = 1; i < P.length; i++) if (t <= P[i][1]) {
    const [o0, n0] = P[i - 1], [o1, n1] = P[i];
    return o0 + (o1 - o0) * (t - n0) / Math.max(1e-6, n1 - n0);
  }
  return t;
};
const { buildAllShots } = await import(BASE + 'scenes.js');
const DURATION = CONF.duracion;

const W = 1080, H = 1920, RS = 0.8;

const glc = document.createElement('canvas'); glc.width = W; glc.height = H;
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const RT_W = Math.round(W * RS), RT_H = Math.round(H * RS);
const rt = new THREE.WebGLRenderTarget(RT_W, RT_H, { type: THREE.HalfFloatType, samples: 4 });

// ---------- postproceso ----------
// uMode 0 = maniquí (normal), 6 = visión nocturna
const post = new THREE.ShaderMaterial({
  uniforms: {
    tDiffuse: { value: rt.texture }, uTime: { value: 0 }, uFade: { value: 0 }, uFlash: { value: 0 }, uAberr: { value: 0 },
    uGrain: { value: 0.05 }, uVig: { value: 1 }, uDesat: { value: 0.3 }, uTint: { value: new THREE.Vector3(1, 1, 1) },
    uExposure: { value: 1 }, uRes: { value: new THREE.Vector2(W, H) }, uScratch: { value: 0 }, uMode: { value: CFG.mode }, uGlitch: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `
    precision highp float;
    uniform sampler2D tDiffuse; uniform float uTime, uFade, uFlash, uAberr, uGrain, uVig, uDesat, uExposure, uScratch, uGlitch; uniform int uMode;
    uniform vec3 uTint; uniform vec2 uRes; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0., 1.); }
    void main(){
      vec2 uv = vUv;
      if (uMode == 6) { vec2 c = vUv - 0.5; uv = 0.5 + c * (1.0 - 0.06 * dot(c, c)); }
      if (uGlitch > 0.0) {   // interferencia VHS
        float band = floor(vUv.y * 48.0 + floor(uTime * 24.0) * 7.0);
        float on = step(1.0 - 0.35 * uGlitch, hash(vec2(band, floor(uTime * 24.0))));
        uv.x += (hash(vec2(band, 3.0 + floor(uTime * 30.0))) - 0.5) * 0.12 * uGlitch * on;
        uv.y += (hash(vec2(floor(uTime * 15.0), 9.0)) - 0.5) * 0.01 * uGlitch;
      }
      vec2 d = uv - 0.5;
      float ab = 0.0015 + uAberr * 0.004;
      vec2 off = d * ab * (1.0 + length(d) * 2.0);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + off).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - off).b;
      col *= uExposure;
      col = aces(col);
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(l), uDesat);
      if (uMode == 6) {
        float L = pow(clamp(l * 1.6, 0.0, 1.0), 0.75);
        col = vec3(0.12, 1.0, 0.3) * L + vec3(0.0, 0.03, 0.0);
      } else col *= uTint;
      col += vec3(-0.01, 0.0, 0.025) * (1.0 - l) + vec3(0.02, 0.01, -0.01) * l;   // sombras frías, luces cálidas
      float v = smoothstep(0.95, 0.18, length(d * vec2(1.0, 0.72)));
      col *= mix(1.0, v, 0.85 * uVig);
      col = pow(max(col, 0.0), vec3(1.0 / 2.2));
      if (uMode == 6) {
        col *= 0.82 + 0.18 * sin(vUv.y * uRes.y * 1.4);
        col *= smoothstep(0.72, 0.38, length((vUv - 0.5) * vec2(1.0, 0.62)));
      }
      float g = hash(floor(uv * uRes / 1.5) + fract(uTime * 13.17) * 91.7) - 0.5;
      col += g * uGrain;
      float sx = fract(sin(floor(uTime * 8.0) * 91.3) * 437.5);   // rayas de película
      col += uScratch * 0.12 * smoothstep(0.0015, 0.0, abs(uv.x - sx)) * step(0.7, fract(sx * 13.0));
      if (uGlitch > 0.0) { float sl = step(0.5, fract(vUv.y * uRes.y * 0.25)); col *= 1.0 - 0.18 * uGlitch * sl; col.rb += (hash(vec2(floor(vUv.y * 90.0), floor(uTime * 20.0))) - 0.5) * 0.15 * uGlitch; }
      col += uFlash;
      col *= 1.0 - uFade;
      gl_FragColor = vec4(col, 1.0);
    }`,
  depthTest: false, depthWrite: false,
});
const postScene = new THREE.Scene();
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

// ---------- subtítulos ----------
// tipos: (normal) blanco con palabra activa en rojo · 'reveal' rojo tembloroso · 'title' amarillo
//        'big' palabra enorme roja (ERA ÉL) · 'knock' «TOC» gigante que tiembla
const out = document.createElement('canvas'); out.width = W; out.height = H;
const ctx = out.getContext('2d');
document.body.appendChild(out);

// Tiempos de cada palabra medidos en la voz (palabras.json, lo escribe motor/herramientas/sincro.py).
// Sin ese archivo se reparten por letras entre inicio y fin del subtítulo.
const PAL = await fetch(BASE + 'palabras.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
// Modo de subtítulos: 'grupos' (por defecto: 2-3 palabras cada vez, nunca se lee por delante de la voz)
// o 'frase' (la frase entera, como en los primeros vídeos).
const SUB_MODE = CONF.subtitulos || 'grupos';
const subs = SUBS.map((s, i) => {
  const [a, b, text, kind] = s;
  const words = text.split(' ');
  let wt;
  const pw = PAL && PAL.subs && PAL.subs[i];
  if (pw && pw.length === words.length) {
    wt = pw.map((st, j) => [st, j + 1 < pw.length ? pw[j + 1] : Math.max(b, st + 0.2)]);
  } else {
    const wts = words.map((w) => w.replace(/[^\p{L}]/gu, '').length + 1.5);
    const tot = wts.reduce((x, y) => x + y, 0);
    let acc = a;
    wt = words.map((w, j) => { const st = acc; acc += (b - a) * wts[j] / tot; return [st, acc]; });
  }
  // grupos de hasta 3 palabras (y ~20 letras); se corta también tras una coma o un punto
  const groups = []; let cur = [], len = 0;
  words.forEach((w, j) => {
    if (cur.length && (cur.length >= 3 || len + w.length > 15)) { groups.push(cur); cur = []; len = 0; }
    cur.push(j); len += w.length + 1;
    if (/[.,:;?!…]["»”]?$/.test(w)) { groups.push(cur); cur = []; len = 0; }
  });
  if (cur.length) groups.push(cur);
  // un grupo de una sola palabra corta se une al anterior si cabe
  for (let g = groups.length - 1; g > 0; g--) {
    const prev = groups[g - 1], gg = groups[g];
    const w0 = words[prev[prev.length - 1]];
    if (gg.length === 1 && words[gg[0]].length <= 4 && prev.length < 3 && !/[.,:;?!…]["»”]?$/.test(w0)) { prev.push(gg[0]); groups.splice(g, 1); }
  }
  const next = SUBS[i + 1] ? SUBS[i + 1][0] : DURATION;
  const hold = Math.min(next - 0.06, b + (kind === 'knock' ? 0.45 : kind === 'big' ? 0.55 : 0.85));
  return { a, b, hold, words, wt, kind, groups };
});

function layout(words, font, maxW) {
  ctx.font = font;
  const space = ctx.measureText(' ').width + 5;
  const lines = []; let cur = [], w = 0;
  words.forEach((word, i) => {
    const ww = ctx.measureText(word).width;
    if (cur.length && w + space + ww > maxW) { lines.push({ items: cur, w }); cur = []; w = 0; }
    cur.push({ word, i, ww }); w += (cur.length > 1 ? space : 0) + ww;
  });
  if (cur.length) lines.push({ items: cur, w });
  return { lines, space };
}

function bigText(txt, t, s, alpha, size0) {
  const k = clamp((t - s.a) / 0.5);
  // frases largas: en dos líneas y encogidas para que nunca se salgan por los lados
  ctx.font = `900 ${size0}px Montserrat`;
  let lines = [txt];
  if (ctx.measureText(txt).width > W * 0.9 && txt.includes(' ')) {
    const w = txt.split(' '); let best = null;
    for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '); const m = Math.max(ctx.measureText(a).width, ctx.measureText(b).width); if (!best || m < best[0]) best = [m, [a, b]]; }
    lines = best[1];
  }
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const fit = Math.min(1, (W * 0.88) / (widest * 1.25));
  const size = size0 * fit * (1.25 - 0.25 * smooth(k * 3));
  const jx = noise1(t * 60, 1) * 18 * (1 - k), jy = noise1(t * 57, 2) * 18 * (1 - k);
  ctx.font = `900 ${size}px Montserrat`; ctx.textAlign = 'center';
  ctx.globalAlpha = alpha;
  lines.forEach((l, i) => {
    const y = H * 0.66 + jy + (i - (lines.length - 1) / 2) * size * 0.95;
    ctx.shadowColor = 'rgba(160,0,0,0.9)'; ctx.shadowBlur = 40;
    ctx.lineWidth = 22; ctx.strokeStyle = '#000'; ctx.strokeText(l, W / 2 + jx, y);
    ctx.shadowBlur = 0; ctx.fillStyle = '#e8261f'; ctx.fillText(l, W / 2 + jx, y);
  });
}

function drawSubs(t) {
  const s = subs.find((x) => t >= x.a - 0.03 && t < x.hold);
  if (!s) return;
  const inA = smooth((t - (s.a - 0.03)) / 0.12), outA = smooth((s.hold - t) / 0.14);
  const alpha = Math.min(inA, outA);
  ctx.save();
  ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  if (s.kind === 'knock') { bigText('TOC', t, s, alpha, 210); ctx.restore(); return; }
  if (s.kind === 'big') { bigText(s.words.join(' ').toUpperCase(), t, s, alpha, 190); ctx.restore(); return; }
  // grupo visible: el último cuyo primer palabra ya ha empezado (con 0.05 s de margen)
  let gi = 0, words = s.words, idx = s.words.map((w, i) => i), gStart = s.a;
  if (SUB_MODE === 'grupos') {
    for (let g = 0; g < s.groups.length; g++) if (t >= s.wt[s.groups[g][0]][0] - 0.05) gi = g;
    idx = s.groups[gi]; words = idx.map((i) => s.words[i]); gStart = Math.max(s.a, s.wt[idx[0]][0] - 0.05);
  }
  const size = SUB_MODE === 'grupos' ? (s.kind === 'reveal' ? 104 : 96) : s.kind === 'reveal' ? 92 : s.kind === 'title' ? 96 : 76;
  const font = `900 ${size}px Montserrat`;
  const { lines, space } = layout(words, font, 900);
  const lh = size * 1.22;
  const y0 = H * 0.685 - (lines.length - 1) * lh / 2;
  const pop = 0.92 + 0.08 * smooth((t - gStart) / 0.14);
  ctx.translate(W / 2, H * 0.685); ctx.scale(pop, pop); ctx.translate(-W / 2, -H * 0.685);
  ctx.globalAlpha = alpha;
  lines.forEach((ln, li) => {
    let x = W / 2 - ln.w / 2; const y = y0 + li * lh;
    for (const it of ln.items) {
      const [ws, we] = s.wt[idx[it.i]];
      const active = t >= ws && t < we + 0.05 && t <= s.b + 0.05;
      const spoken = t >= ws;
      const cx = x + it.ww / 2;
      ctx.save();
      const sc = active ? 1.06 : 1.0;
      let jx = 0, jy = 0;
      if (s.kind === 'reveal') { jx = noise1(t * 30 + it.i, 4) * 4; jy = noise1(t * 33 + it.i, 5) * 4; }
      ctx.translate(cx + jx, y + jy); ctx.scale(sc, sc);
      ctx.font = font; ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 4;
      ctx.lineWidth = 15; ctx.strokeStyle = '#050505'; ctx.strokeText(it.word, 0, 0);
      ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      let col = spoken ? '#ffffff' : 'rgba(255,255,255,0.92)';
      if (s.kind === 'reveal') col = '#f2302a';
      if (s.kind === 'title') col = spoken ? '#ffd84a' : 'rgba(255,216,74,0.9)';
      if (active) col = s.kind === 'reveal' ? '#ff5a4a' : s.kind === 'title' ? '#ffffff' : '#ff3b30';
      ctx.fillStyle = col; ctx.fillText(it.word, 0, 0);
      ctx.restore();
      x += it.ww + space;
    }
  });
  ctx.restore();
}

// ---------- montaje ----------
let shots = [], env = [];
function shotAt(t) { return shots.find((s) => s.start >= 0 && t >= s.start && t < s.end) || shots[shots.length - 1]; }

// Marco de cámara grabando (visión nocturna)
function drawRec(t) {
  ctx.save(); ctx.strokeStyle = 'rgba(200,255,200,0.75)'; ctx.lineWidth = 6;
  for (const [x, y, sx, sy] of [[70, 250, 1, 1], [W - 70, 250, -1, 1], [70, H - 330, 1, -1], [W - 70, H - 330, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x, y + sy * 80); ctx.lineTo(x, y); ctx.lineTo(x + sx * 80, y); ctx.stroke();
  }
  ctx.font = '800 46px Montserrat'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(210,255,210,0.85)'; ctx.fillText('REC', 160, 300);
  if (Math.floor(t * 1.5) % 2 === 0) { ctx.fillStyle = '#ff3030'; ctx.beginPath(); ctx.arc(125, 300, 16, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

const HOOK = CONF.gancho?.segundos || 0, HOOKF = Math.round(HOOK * FPS);
const HOOK_LINES = CONF.gancho?.lineas || [];
// tramos en visión nocturna: [inicio, fin] o varios [[a, b], [c, d]] (segundos de la narración)
const NVR = !CONF.vision_nocturna ? [] : Array.isArray(CONF.vision_nocturna[0]) ? CONF.vision_nocturna : [CONF.vision_nocturna];
const nvAt = (t) => NVR.find(([a, b]) => t >= a && t < b) || null;
const NV_P = { exposure: 2.4, grain: 0.16, vig: 0.5 };

// Texto del gancho: franja central (y = 0.6·alto) para sobrevivir al recorte cuadrado de la miniatura.
function drawHookText(th) {
  const kick = th >= 0.12 ? Math.exp(-(th - 0.12) * 7) : 0;
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  HOOK_LINES.forEach((ln, i) => {
    const y = H * 0.6 + i * 150;
    const jx = noise1(th * 50 + i, 3) * 14 * kick, jy = noise1(th * 47 + i, 6) * 14 * kick;
    const sc = 1 + 0.08 * kick;
    ctx.save(); ctx.translate(W / 2 + jx, y + jy); ctx.scale(sc, sc);
    ctx.font = '900 128px Montserrat';
    ctx.shadowColor = 'rgba(200,0,0,0.95)'; ctx.shadowBlur = 50;
    ctx.lineWidth = 22; ctx.strokeStyle = '#000'; ctx.strokeText(ln, 0, 0);
    ctx.shadowBlur = 0; ctx.fillStyle = i === HOOK_LINES.length - 1 ? '#ff2a22' : '#ffffff'; ctx.fillText(ln, 0, 0);
    ctx.restore();
  });
  ctx.restore();
}

function renderHook(fAll) {
  const th = fAll / FPS;
  const shot = shots.find((s) => s.name === 'hook');
  const p = shot.update(th) || {};
  const kick = th >= 0.12 ? Math.exp(-(th - 0.12) * 6) : 0;
  renderer.setRenderTarget(rt); renderer.render(shot.scene, shot.camera); renderer.setRenderTarget(null);
  const U = post.uniforms;
  U.uMode.value = 0; U.uTime.value = th; U.uFade.value = smooth((th - (HOOK - 0.18)) / 0.18);
  U.uFlash.value = p.flash || 0; U.uAberr.value = p.aberr || 0; U.uGrain.value = 0.06; U.uVig.value = 1.1; U.uDesat.value = p.desat ?? 0.2;
  U.uExposure.value = p.exposure || 1.4; U.uTint.value.set(...(p.tint || [1, 1, 1])); U.uScratch.value = 1; U.uGlitch.value = p.glitch ?? 0.3 * kick;
  renderer.render(postScene, postCam);
  ctx.clearRect(0, 0, W, H); ctx.drawImage(glc, 0, 0);
  ctx.globalAlpha = 1 - U.uFade.value; drawHookText(th); ctx.globalAlpha = 1;
  return out.toDataURL('image/jpeg', 0.94);
}

window.renderFrame = (fAll) => {
  if (fAll < HOOKF) return renderHook(fAll);
  const f = fAll - HOOKF;
  const tv = f / FPS;          // reloj de la voz (subtítulos)
  const t = sceneT(tv);        // reloj de los planos
  const NV = nvAt(t), nvNow = CFG.eyeshine || !!NV;
  const shot = shotAt(t);
  const p = shot.update(t) || {};
  if (nvNow) {
    p.exposure = (p.exposure ?? 1) * NV_P.exposure; p.grain = NV_P.grain; p.desat = 0; p.vig = NV_P.vig;
    if (NV) { const edge = Math.min(Math.abs(t - NV[0]), Math.abs(t - NV[1])); p.aberr = (p.aberr || 0) + 3 * Math.exp(-edge * 12); }
  }
  // en visión nocturna los ojos de los maniquíes brillan
  const savedEyes = nvNow ? FIGURES.map((fg) => fg.eyeM.opacity) : null;
  if (nvNow) for (const fg of FIGURES) fg.eyeM.opacity = Math.max(fg.eyeM.opacity, 0.85);
  renderer.setRenderTarget(rt); renderer.render(shot.scene, shot.camera); renderer.setRenderTarget(null);
  if (savedEyes) FIGURES.forEach((fg, i) => { fg.eyeM.opacity = savedEyes[i]; });
  const e = env[Math.min(env.length - 1, f)] || 0;
  let fade = 0;
  if (p.fadeIn) fade = Math.max(fade, 1 - smooth((t - shot.start) / p.fadeIn));
  if (p.fadeOut) fade = Math.max(fade, 1 - smooth((shot.end - t) / p.fadeOut));
  if (p.hardEnd && t >= p.hardEnd) fade = 1;
  const U = post.uniforms;
  U.uMode.value = nvNow ? 6 : CFG.mode;
  U.uTime.value = t; U.uFade.value = clamp(fade); U.uGlitch.value = p.glitch || 0; U.uFlash.value = p.flash || 0; U.uAberr.value = p.aberr || 0;
  U.uGrain.value = p.grain ?? 0.055; U.uVig.value = p.vig ?? 1; U.uDesat.value = p.desat ?? 0.3;
  U.uExposure.value = (p.exposure ?? 1) * (1 + 0.05 * e) * (1 + 0.03 * noise1(t * 2.3, 77));
  U.uTint.value.set(...(p.tint || [1, 1, 1])); U.uScratch.value = nvNow ? 0 : 1;
  renderer.render(postScene, postCam);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(glc, 0, 0);
  drawSubs(tv);
  if (nvNow) drawRec(tv);
  return out.toDataURL('image/jpeg', 0.94);
};

(async () => {
  await document.fonts.load('900 80px Montserrat');
  await document.fonts.load('800 40px Montserrat');
  env = await (await fetch(BASE + 'envelope.json')).json(); VOICE.env = env;
  shots = buildAllShots();
  for (const s of shots) { s.update(s.start + 0.01); renderer.compile(s.scene, s.camera); }
  window.ready = true;
})().catch((e) => { window.loadError = String(e && e.stack || e); });
