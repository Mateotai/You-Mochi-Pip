import * as THREE from 'three';
import { SUBS, FPS, DURATION } from './timeline.js';
import { buildAllShots } from './scenes.js';
import { clamp, smooth, noise1 } from './builders.js';

const W = 1080, H = 1920, RS = 0.8;

const glc = document.createElement('canvas'); glc.width = W; glc.height = H;
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const rt = new THREE.WebGLRenderTarget(Math.round(W * RS), Math.round(H * RS), { type: THREE.HalfFloatType, samples: 4 });

// ---------- postproceso ----------
const post = new THREE.ShaderMaterial({
  uniforms: {
    tDiffuse: { value: rt.texture }, uTime: { value: 0 }, uFade: { value: 0 }, uFlash: { value: 0 }, uAberr: { value: 0 },
    uGrain: { value: 0.05 }, uVig: { value: 1 }, uDesat: { value: 0.3 }, uTint: { value: new THREE.Vector3(1, 1, 1) },
    uExposure: { value: 1 }, uRes: { value: new THREE.Vector2(W, H) }, uScratch: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `
    precision highp float;
    uniform sampler2D tDiffuse; uniform float uTime, uFade, uFlash, uAberr, uGrain, uVig, uDesat, uExposure, uScratch;
    uniform vec3 uTint; uniform vec2 uRes; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0., 1.); }
    void main(){
      vec2 uv = vUv; vec2 d = uv - 0.5;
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
      col *= uTint;
      // sombras frías, luces cálidas (split toning suave)
      col += vec3(-0.01, 0.0, 0.025) * (1.0 - l) + vec3(0.02, 0.01, -0.01) * l;
      float v = smoothstep(0.95, 0.18, length(d * vec2(1.0, 0.72)));
      col *= mix(1.0, v, 0.85 * uVig);
      col = pow(max(col, 0.0), vec3(1.0 / 2.2));
      float g = hash(floor(uv * uRes / 1.5) + fract(uTime * 13.17) * 91.7) - 0.5;
      col += g * uGrain;
      // rayas de película ocasionales
      float sx = fract(sin(floor(uTime * 8.0) * 91.3) * 437.5);
      col += uScratch * 0.12 * smoothstep(0.0015, 0.0, abs(uv.x - sx)) * step(0.7, fract(sx * 13.0));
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
const out = document.createElement('canvas'); out.width = W; out.height = H;
const ctx = out.getContext('2d');
document.body.appendChild(out);

const subs = SUBS.map((s, i) => {
  const [a, b, text, kind] = s;
  const words = text.split(' ');
  const wts = words.map((w) => w.replace(/[^\p{L}]/gu, '').length + 1.5);
  const tot = wts.reduce((x, y) => x + y, 0);
  let acc = a;
  const wt = words.map((w, j) => { const st = acc; acc += (b - a) * wts[j] / tot; return [st, acc]; });
  const next = SUBS[i + 1] ? SUBS[i + 1][0] : DURATION;
  const hold = Math.min(next - 0.06, b + (kind === 'knock' ? 0.45 : 0.85));
  return { a, b, hold, words, wt, kind };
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

function drawSubs(t) {
  const s = subs.find((x) => t >= x.a - 0.03 && t < x.hold);
  if (!s) return;
  const inA = smooth((t - (s.a - 0.03)) / 0.12), outA = smooth((s.hold - t) / 0.14);
  const alpha = Math.min(inA, outA);
  ctx.save();
  ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  if (s.kind === 'knock') {
    const k = clamp((t - s.a) / 0.5);
    const size = 210 * (1.25 - 0.25 * smooth(k * 3));
    const jx = noise1(t * 60, 1) * 18 * (1 - k), jy = noise1(t * 57, 2) * 18 * (1 - k);
    ctx.font = `900 ${size}px Montserrat`; ctx.textAlign = 'center';
    ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(160,0,0,0.9)'; ctx.shadowBlur = 40;
    ctx.lineWidth = 22; ctx.strokeStyle = '#000'; ctx.strokeText('TOC', W / 2 + jx, H * 0.66 + jy);
    ctx.shadowBlur = 0; ctx.fillStyle = '#e8261f'; ctx.fillText('TOC', W / 2 + jx, H * 0.66 + jy);
    ctx.restore(); return;
  }
  const size = s.kind === 'reveal' ? 92 : 76;
  const font = `900 ${size}px Montserrat`;
  const { lines, space } = layout(s.words, font, 900);
  const lh = size * 1.22;
  const y0 = H * 0.685 - (lines.length - 1) * lh / 2;
  const pop = 0.92 + 0.08 * smooth((t - s.a) / 0.18);
  ctx.translate(W / 2, H * 0.685); ctx.scale(pop, pop); ctx.translate(-W / 2, -H * 0.685);
  ctx.globalAlpha = alpha;
  lines.forEach((ln, li) => {
    let x = W / 2 - ln.w / 2; const y = y0 + li * lh;
    for (const it of ln.items) {
      const [ws, we] = s.wt[it.i];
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
      if (active) col = s.kind === 'reveal' ? '#ff5a4a' : '#ff3b30';
      ctx.fillStyle = col; ctx.fillText(it.word, 0, 0);
      ctx.restore();
      x += it.ww + space;
    }
  });
  ctx.restore();
}

// ---------- montaje ----------
let shots = [], env = [];
function shotAt(t) { return shots.find((s) => t >= s.start && t < s.end) || shots[shots.length - 1]; }

window.renderFrame = (f) => {
  const t = f / FPS;
  const shot = shotAt(t);
  const p = shot.update(t) || {};
  renderer.setRenderTarget(rt); renderer.render(shot.scene, shot.camera); renderer.setRenderTarget(null);
  const e = env[Math.min(env.length - 1, f)] || 0;
  let fade = 0;
  if (p.fadeIn) fade = Math.max(fade, 1 - smooth((t - shot.start) / p.fadeIn));
  if (p.fadeOut) fade = Math.max(fade, 1 - smooth((shot.end - t) / p.fadeOut));
  if (p.hardEnd && t >= p.hardEnd) fade = 1;
  const U = post.uniforms;
  U.uTime.value = t; U.uFade.value = clamp(fade); U.uFlash.value = p.flash || 0; U.uAberr.value = p.aberr || 0;
  U.uGrain.value = p.grain ?? 0.055; U.uVig.value = p.vig ?? 1; U.uDesat.value = p.desat ?? 0.3;
  U.uExposure.value = (p.exposure ?? 1) * (1 + 0.05 * e) * (1 + 0.03 * noise1(t * 2.3, 77));
  U.uTint.value.set(...(p.tint || [1, 1, 1])); U.uScratch.value = 1;
  renderer.render(postScene, postCam);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(glc, 0, 0);
  drawSubs(t);
  return out.toDataURL('image/jpeg', 0.94);
};

(async () => {
  await document.fonts.load('900 80px Montserrat');
  await document.fonts.load('800 40px Montserrat');
  env = await (await fetch('assets/envelope.json')).json();
  shots = buildAllShots();
  // precompila shaders de todas las escenas
  for (const s of shots) { s.update(s.start + 0.01); renderer.compile(s.scene, s.camera); }
  window.ready = true;
})().catch((e) => { window.loadError = String(e && e.stack || e); });
