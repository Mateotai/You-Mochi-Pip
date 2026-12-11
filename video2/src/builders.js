import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { STYLE, CFG } from './style.js';
export const FIGURES = [];

// ---------- utilidades ----------
export function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const ease = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const range = (t, a, b) => clamp((t - a) / (b - a));
export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export function vlerp(a, b, t) { return new THREE.Vector3(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t)); }

// Golpe: envolvente que salta en cada instante y decae rápido.
export function knockEnv(t, times, decay = 7) {
  let e = 0;
  for (const k of times) if (t >= k) e = Math.max(e, Math.exp(-(t - k) * decay));
  return e;
}

// Ruido 1D suave y determinista (para parpadeos y temblores).
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i;
  const h = (n) => { const s = Math.sin((n + seed * 101.3) * 127.1) * 43758.5453; return s - Math.floor(s); };
  const u = f * f * (3 - 2 * f);
  return lerp(h(i), h(i + 1), u) * 2 - 1;
}
export function flicker(t, seed = 0, amount = 1) {
  let v = 1 + amount * 0.18 * noise1(t * 13, seed);
  if (noise1(t * 2.7, seed + 5) > 0.55 - 0.15 * (amount - 1)) v *= 0.12 + 0.35 * Math.abs(noise1(t * 40, seed + 9));
  return v;
}

// ---------- texturas procedurales ----------
export function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function grain(g, w, h, amt, r) {
  const id = g.getImageData(0, 0, w, h), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(id, 0, 0);
}
export function stains(g, w, h, n, r, col = '50,35,15', maxA = 0.35) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, rad = 15 + r() * w * 0.22;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(${col},${0.08 + r() * maxA})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
}
export function drips(g, w, h, n, r) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, len = h * (0.2 + r() * 0.7), wd = 2 + r() * 8;
    const gr = g.createLinearGradient(0, 0, 0, len);
    gr.addColorStop(0, 'rgba(40,28,12,0.35)'); gr.addColorStop(1, 'rgba(40,28,12,0)');
    g.fillStyle = gr; g.fillRect(x, 0, wd, len);
  }
}
function cracks(g, w, h, n, r) {
  g.strokeStyle = 'rgba(20,18,16,0.55)';
  for (let i = 0; i < n; i++) {
    let x = r() * w, y = r() * h; g.lineWidth = 0.6 + r() * 1.4; g.beginPath(); g.moveTo(x, y);
    let a = r() * Math.PI * 2;
    for (let s = 0; s < 30; s++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * 6; y += Math.sin(a) * 6; g.lineTo(x, y); }
    g.stroke();
  }
}

export function wallpaperTex(seed = 1, repeat = [3, 1.4]) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#5d6149'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(210,200,150,0.07)'; g.fillRect(x, 0, 28, h); g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(x + 30, 0, 3, h); }
    g.fillStyle = 'rgba(190,175,120,0.16)';
    for (let y = 0; y < h + 64; y += 64) for (let x = 0; x < w + 64; x += 64) {
      const ox = (y / 64) % 2 ? 32 : 0; const cx = x + ox, cy = y;
      g.beginPath(); g.moveTo(cx, cy - 18); g.quadraticCurveTo(cx + 12, cy, cx, cy + 18); g.quadraticCurveTo(cx - 12, cy, cx, cy - 18); g.fill();
      g.beginPath(); g.arc(cx, cy - 22, 3, 0, Math.PI * 2); g.fill();
    }
    stains(g, w, h, 18, r); drips(g, w, h, 14, r); grain(g, w, h, 26, r);
  }, { repeat });
}
export function woodTex(seed = 2, repeat = [3, 3]) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, w, h) => {
    const n = 8, ph = h / n;
    for (let i = 0; i < n; i++) {
      const b = 52 + r() * 22; g.fillStyle = `rgb(${b + 18},${b},${b - 18})`; g.fillRect(0, i * ph, w, ph);
      for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(20,12,5,${0.05 + r() * 0.15})`; g.lineWidth = 0.5 + r(); const y = i * ph + r() * ph; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + (r() - .5) * 8, w * .6, y + (r() - .5) * 8, w, y + (r() - .5) * 6); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, i * ph, w, 2);
      const cut = r() * w; g.fillRect(cut, i * ph, 2, ph);
    }
    stains(g, w, h, 10, r, '10,6,2', 0.3); grain(g, w, h, 22, r);
  }, { repeat });
}
export function plasterTex(seed = 3, repeat = [2, 1], base = '#77736b') {
  const r = rng(seed);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    stains(g, w, h, 30, r, '30,28,25', 0.3); cracks(g, w, h, 9, r); drips(g, w, h, 8, r); grain(g, w, h, 34, r);
  }, { repeat });
}
export function concreteTex(seed = 4, repeat = [2, 4]) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#5c5a56'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, y, w, 1); }
    stains(g, w, h, 35, r, '15,14,12', 0.35); drips(g, w, h, 30, r); cracks(g, w, h, 6, r); grain(g, w, h, 30, r);
  }, { repeat });
}
export function cardboardTex(seed = 5) {
  const r = rng(seed);
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#8a6a44'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(200,190,160,0.5)'; g.fillRect(0, h * 0.45, w, h * 0.1);
    stains(g, w, h, 8, r, '60,40,20', 0.3); grain(g, w, h, 20, r);
  });
}
export function radialSprite(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  return canvasTex(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, inner); gr.addColorStop(0.25, inner.replace(/[\d.]+\)$/, '0.5)')); gr.addColorStop(1, outer);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}
export function cloudTex(seed = 9) {
  const r = rng(seed);
  return canvasTex(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = w * (0.1 + r() * 0.8), y = h * (0.3 + r() * 0.4), rad = 20 + r() * 70;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }, { srgb: true });
}
export function stripesAlpha(n = 9) {
  return canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { const y = (i + 0.5) * h / n; const gr = g.createLinearGradient(0, y - h / n / 2, 0, y + h / n / 2); gr.addColorStop(0, '#000'); gr.addColorStop(0.5, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, y - h / n / 2, w, h / n); }
  }, { srgb: false });
}

// ---------- materiales ----------
export const M = {
  std: (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o }),
};

// ---------- figura humana estilizada ----------
export function makeFigure({ gown = 0xb9b5aa, skin = 0xcbb8a6, hair = 0x100c0a, male = false, pants = 0x2a2c31, shadow = false } = {}) {
  const clay = CFG.face === 'clay', retro = CFG.face === 'painted', anime = CFG.face === 'anime', sil = STYLE === 'siluetas';
  const main = gown === 0xb9b5aa;
  if (anime) { gown = main ? 0xeae6f2 : 0x3a3448; skin = 0xf2d6c6; hair = main ? 0x16162a : 0x9a96a0; }
  if (STYLE === 'papel') { gown = main ? 0xe0d2b0 : 0x5a4838; skin = 0xecc8a4; hair = main ? 0x2a1a12 : 0x8a8580; }
  if (STYLE === 'plastilina') { gown = gown === 0xb9b5aa ? 0x8fa8cf : 0x5a4a6a; skin = 0xe9b896; hair = hair === 0x100c0a ? 0x3b2015 : 0x8a8580; }
  if (retro) { gown = gown === 0xb9b5aa ? 0xcfc8b0 : 0x3a3530; skin = 0xd8c0a8; }
  const mk = (color, rough) => sil ? new THREE.MeshBasicMaterial({ color: 0x000000 }) : M.std({ color, roughness: clay ? 1.0 : rough });
  const gM = shadow ? M.std({ color: 0x030303, roughness: 1 }) : mk(gown, 0.95);
  const sM = shadow ? gM : mk(skin, 0.7);
  const hM = shadow ? gM : mk(hair, 0.6);
  const pM = shadow ? gM : male ? mk(pants, 0.9) : null;
  const root = new THREE.Group();
  const cap = (r, l, m) => { const me = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), m); me.castShadow = true; me.receiveShadow = true; return me; };

  const hips = new THREE.Group(); hips.position.y = 0.92; root.add(hips);
  // camisón: cono truncado
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.27, 0.9, 20, 1, true), gM); skirt.material.side = THREE.DoubleSide;
  skirt.position.y = -0.38; skirt.castShadow = true; hips.add(skirt);
  const spine = new THREE.Group(); hips.add(spine);
  const torso = cap(0.15, 0.36, gM); torso.position.y = 0.3; torso.scale.set(1.05, 1, 0.75); spine.add(torso);
  const neckG = new THREE.Group(); neckG.position.y = 0.6; spine.add(neckG);
  const neck = cap(0.045, 0.08, sM); neck.position.y = 0.03; neckG.add(neck);
  const head = new THREE.Group(); head.position.y = 0.16; neckG.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.105, 24, 18), sM); skull.scale.set(0.9, 1.12, 1); skull.castShadow = true; head.add(skull);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.115, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), hM); hairCap.scale.set(0.95, 1.15, 1.05); hairCap.position.set(0, 0.012, -0.012); hairCap.rotation.x = -0.5; head.add(hairCap);
  if (male) { hairCap.rotation.x = -0.75; hairCap.scale.set(0.97, 1.08, 1.08); hairCap.position.set(0, 0.02, -0.01); }
  else {
    const hairBack = cap(0.1, 0.32, hM); hairBack.position.set(0, -0.17, -0.06); hairBack.scale.set(1.05, 1, 0.55); head.add(hairBack);
    const hairL = cap(0.03, 0.28, hM); hairL.position.set(0.085, -0.13, 0.02); head.add(hairL);
    const hairR = hairL.clone(); hairR.position.x = -0.085; head.add(hairR);
  }
  // ojos (apagados salvo en momentos concretos)
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0 });
  const eyes = new THREE.Group(); head.add(eyes);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), eyeM); e.position.set(s * 0.035, 0.01, 0.097); eyes.add(e); }
  // caras según el estilo
  const face = new THREE.Group(); head.add(face);
  if (clay) {
    head.scale.setScalar(1.32);
    const white = M.std({ color: 0xf4f1ea, roughness: 0.5 }), black = M.std({ color: 0x0a0806, roughness: 0.3 });
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.027, 16, 12), white); w.scale.set(1, 1.15, 0.6); w.position.set(s * 0.04, 0.012, 0.092); face.add(w);
      const pu = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), black); pu.position.set(s * 0.038, 0.006, 0.106); face.add(pu);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); hl.position.set(s * 0.034 + 0.004, 0.012, 0.119); face.add(hl);
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.028, 4, 8), M.std({ color: 0x2a160c })); brow.rotation.z = Math.PI / 2 + s * 0.35; brow.position.set(s * 0.04, 0.05, 0.088); face.add(brow);
      const ck = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), M.std({ color: 0xe08a80 })); ck.scale.set(1, 0.6, 0.3); ck.position.set(s * 0.058, -0.03, 0.079); face.add(ck);
    }
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 6, 14, Math.PI), M.std({ color: 0x5a2018 })); mouth.position.set(0, -0.066, 0.09); face.add(mouth);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), sM); nose.position.set(0, -0.015, 0.1); face.add(nose);
    eyes.position.z = 0.02;
  } else if (anime) {
    head.scale.setScalar(1.12);
    const white = M.std({ color: 0xffffff, roughness: 0.4 }), black = new THREE.MeshBasicMaterial({ color: 0x050308 });
    const iris = M.std({ color: STYLE === 'manga' ? 0x2a2a2a : 0x8a1c2a, roughness: 0.3 });
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), white); w.scale.set(1, 1.3, 0.45); w.position.set(s * 0.04, 0.008, 0.092); face.add(w);
      const ir = new THREE.Mesh(new THREE.SphereGeometry(0.019, 14, 10), iris); ir.scale.set(0.85, 1.25, 0.4); ir.position.set(s * 0.039, 0.004, 0.101); face.add(ir);
      const pu = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), black); pu.scale.set(1, 1.3, 0.4); pu.position.set(s * 0.039, 0.004, 0.106); face.add(pu);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); hl.position.set(s * 0.039 + 0.007, 0.014, 0.109); face.add(hl);
      const lash = new THREE.Mesh(new THREE.CapsuleGeometry(0.0045, 0.04, 4, 8), black); lash.rotation.z = Math.PI / 2 - s * 0.18; lash.position.set(s * 0.041, 0.04, 0.096); face.add(lash);
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0025, 0.026, 4, 8), black); brow.rotation.z = Math.PI / 2 + s * 0.3; brow.position.set(s * 0.04, 0.062, 0.088); face.add(brow);
    }
    const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.0025, 0.014, 4, 8), black); mouth.rotation.z = Math.PI / 2; mouth.position.set(0, -0.06, 0.094); face.add(mouth);
    eyes.position.z = 0.02;
  } else if (retro) {
    const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
    for (const s of [-1, 1]) { const so = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), black); so.scale.set(1, 1.4, 0.4); so.position.set(s * 0.036, 0.012, 0.095); face.add(so); }
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), black); m.scale.set(1.3, 0.5, 0.4); m.position.set(0, -0.05, 0.097); face.add(m);
  }

  const mkArm = (s) => {
    const sh = new THREE.Group(); sh.position.set(s * 0.19, 0.52, 0); spine.add(sh);
    const up = cap(0.045, 0.26, gM); up.position.y = -0.16; sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.32; sh.add(el);
    const fo = cap(0.035, 0.24, sM); fo.position.y = -0.14; el.add(fo);
    const ha = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), sM); ha.scale.set(0.8, 1.3, 0.5); ha.position.y = -0.3; el.add(ha);
    sh.rotation.z = s * 0.08;
    return { sh, el };
  };
  const mkLeg = (s) => {
    const hp = new THREE.Group(); hp.position.set(s * 0.085, 0, 0); hips.add(hp);
    const th = cap(0.065, 0.36, pM || gM); th.position.y = -0.23; hp.add(th);
    const kn = new THREE.Group(); kn.position.y = -0.46; hp.add(kn);
    const sh = cap(male ? 0.05 : 0.045, 0.36, pM || sM); sh.position.y = -0.22; kn.add(sh);
    if (male) { const ft = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.2), M.std({ color: 0x0c0b0a, roughness: 0.5 })); ft.position.set(0, -0.45, 0.04); kn.add(ft); }
    return { hp, kn };
  };
  const armL = mkArm(1), armR = mkArm(-1), legL = mkLeg(1), legR = mkLeg(-1);
  if (male) { skirt.visible = false; torso.scale.set(1.18, 1.02, 0.8); }
  root.traverse((o) => { if (o.isMesh && o !== skirt) { o.castShadow = true; } });
  const fig = { root, hips, spine, neckG, head, eyes, eyeM, armL, armR, legL, legR, skirt, skull };
  FIGURES.push(fig);
  return fig;
}
// Ciclo de caminar/correr. phase en radianes; amp 0..1; run 0..1
export function walkPose(f, phase, amp = 1, run = 0) {
  const s = Math.sin(phase), c = Math.cos(phase);
  const leg = (0.42 + 0.35 * run) * amp, arm = (0.32 + 0.55 * run) * amp;
  f.legL.hp.rotation.x = s * leg; f.legR.hp.rotation.x = -s * leg;
  f.legL.kn.rotation.x = Math.max(0, -c) * (0.55 + 0.9 * run) * amp + 0.05;
  f.legR.kn.rotation.x = Math.max(0, c) * (0.55 + 0.9 * run) * amp + 0.05;
  f.armL.sh.rotation.x = -s * arm; f.armR.sh.rotation.x = s * arm;
  f.armL.el.rotation.x = f.armR.el.rotation.x = -(0.15 + 1.1 * run) * amp - 0.1;
  f.hips.position.y = 0.92 - (0.02 + 0.05 * run) * amp + Math.abs(c) * (0.025 + 0.04 * run) * amp;
  f.spine.rotation.x = 0.3 * run * amp; f.spine.rotation.y = s * 0.08 * amp;
  f.neckG.rotation.x = -0.15 * run * amp;
}
export function poseSitting(f) {
  f.legL.hp.rotation.x = f.legR.hp.rotation.x = -Math.PI / 2;
  f.skirt.visible = false;
  f.armL.sh.rotation.x = f.armR.sh.rotation.x = -0.35;
  f.armL.el.rotation.x = f.armR.el.rotation.x = -0.9;
}
export function poseHoldingBox(f) {
  f.armL.sh.rotation.x = f.armR.sh.rotation.x = -0.6;
  f.armL.el.rotation.x = f.armR.el.rotation.x = -0.95;
  f.armL.sh.rotation.z = 0.25; f.armR.sh.rotation.z = -0.25;
}

// ---------- mobiliario ----------
export function box(w, h, d, mat, { cast = true, recv = true } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = cast; m.receiveShadow = recv; return m;
}
export function rbox(w, h, d, r, mat) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat); m.castShadow = true; m.receiveShadow = true; return m;
}
export function makeBulb(cordLen = 0.7) {
  const g = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, cordLen, 6), M.std({ color: 0x111111 })); cord.position.y = -cordLen / 2; g.add(cord);
  const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.06, 12), M.std({ color: 0x222222, metalness: 0.5, roughness: 0.5 })); sock.position.y = -cordLen - 0.02; g.add(sock);
  const glassM = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false });
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), glassM); glass.scale.y = 1.25; glass.position.y = -cordLen - 0.09; g.add(glass);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(255,200,130,1)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 }));
  glow.scale.set(0.6, 0.6, 1); glow.position.copy(glass.position); g.add(glow);
  return { group: g, glassM, glow, tip: glass.position.clone() };
}
export function makeClock() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 32), M.std({ color: 0x3b2a1a, roughness: 0.5, metalness: 0.2 }));
  body.rotation.x = Math.PI / 2; body.castShadow = true; g.add(body);
  const faceTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#d9cfb4'; c.beginPath(); c.arc(128, 128, 126, 0, Math.PI * 2); c.fill();
    const gr = c.createRadialGradient(128, 128, 40, 128, 128, 128); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(60,40,10,0.45)'); c.fillStyle = gr; c.fill();
    c.strokeStyle = '#2a2015';
    for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, L = i % 5 ? 8 : 20; c.lineWidth = i % 5 ? 2 : 6; c.beginPath(); c.moveTo(128 + Math.cos(a) * (112 - L), 128 + Math.sin(a) * (112 - L)); c.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); c.stroke(); }
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.075, 40), M.std({ map: faceTex, roughness: 0.6 })); face.position.z = 0.026; g.add(face);
  const handM = M.std({ color: 0x120c06 });
  const hourP = new THREE.Group(); hourP.position.z = 0.03; g.add(hourP);
  const hh = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.032, 0.003), handM); hh.position.y = 0.014; hourP.add(hh);
  const minP = new THREE.Group(); minP.position.z = 0.032; g.add(minP);
  const mh = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.06, 0.003), handM); mh.position.y = 0.027; minP.add(mh);
  const secP = new THREE.Group(); secP.position.z = 0.034; g.add(secP);
  const sh = new THREE.Mesh(new THREE.BoxGeometry(0.0025, 0.066, 0.002), M.std({ color: 0x7a1010 })); sh.position.y = 0.024; secP.add(sh);
  const setTime = (hours, minutes, seconds) => {
    minP.rotation.z = -(minutes + seconds / 60) / 60 * Math.PI * 2;
    hourP.rotation.z = -((hours % 12) + minutes / 60) / 12 * Math.PI * 2;
    secP.rotation.z = -Math.floor(seconds) / 60 * Math.PI * 2;
  };
  return { group: g, setTime };
}

// Pantalla del móvil (grabando / reproduciendo), sin cifras ni datos.
export function makePhone() {
  const g = new THREE.Group();
  const body = rbox(0.075, 0.155, 0.009, 0.006, M.std({ color: 0x0c0c0e, roughness: 0.35, metalness: 0.6 }));
  g.add(body);
  const c = document.createElement('canvas'); c.width = 360; c.height = 760;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const scrM = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.069, 0.146), scrM); scr.position.z = 0.0047; g.add(scr);
  const light = new THREE.PointLight(0xaab8ff, 0.0, 1.2, 2); light.position.z = 0.08; g.add(light);
  const ctx = c.getContext('2d');
  const wave = (() => { const r = rng(77); const a = []; for (let i = 0; i < 220; i++) a.push(r()); return a; })();
  function draw(mode, t, p = {}) {
    const w = c.width, h = c.height;
    ctx.fillStyle = '#07080b'; ctx.fillRect(0, 0, w, h);
    if (mode === 'rec') {
      const pulse = 0.6 + 0.4 * Math.sin(t * 5);
      ctx.fillStyle = `rgba(230,30,30,${pulse})`; ctx.beginPath(); ctx.arc(w / 2, h * 0.73, 46, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(w / 2, h * 0.73, 60, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,80,80,0.95)'; ctx.font = 'bold 44px Montserrat'; ctx.textAlign = 'center'; ctx.fillText('● REC', w / 2, h * 0.14);
      // forma de onda en vivo
      ctx.fillStyle = 'rgba(255,90,90,0.9)';
      const n = 46, bw = w / n;
      for (let i = 0; i < n; i++) {
        const amp = 6 + 26 * Math.abs(noise1(t * 6 + i * 0.7, 3)) + (p.knock || 0) * 240 * Math.exp(-Math.abs(i - n + 4) * 0.12);
        ctx.fillRect(i * bw + 2, h * 0.4 - amp / 2, bw - 4, amp);
      }
    } else {
      // reproducción: golpes grandes, y entre ellos una voz que se va revelando
      const prog = p.progress ?? 0, voice = p.voice ?? 0, glitch = p.glitch ?? 0;
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(30, h * 0.12, w - 60, 2);
      const n = 70, bw = (w - 40) / n, cy = h * 0.42;
      const knocksAt = [14, 33, 52];
      for (let i = 0; i < n; i++) {
        let amp = 4 + wave[i] * 10;
        for (const k of knocksAt) amp += 300 * Math.exp(-Math.abs(i - k) * 0.9);
        const inVoice = (i > 18 && i < 29) || (i > 37 && i < 48);
        if (inVoice) amp += voice * (18 + wave[i + 80] * 60);
        const played = i / n < prog;
        ctx.fillStyle = inVoice && voice > 0.2 ? `rgba(255,${Math.round(90 - 60 * voice)},${Math.round(90 - 60 * voice)},1)` : played ? 'rgba(235,235,240,0.95)' : 'rgba(150,150,160,0.55)';
        const jx = glitch ? (wave[(i * 7 + Math.floor(t * 30)) % 220] - 0.5) * 30 * glitch : 0;
        ctx.fillRect(20 + i * bw + 1 + jx, cy - amp / 2, bw - 2, amp);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(20 + prog * (w - 40), cy - 190, 3, 380);
      // botón de reproducir
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.moveTo(w / 2 - 26, h * 0.78 - 34); ctx.lineTo(w / 2 + 34, h * 0.78); ctx.lineTo(w / 2 - 26, h * 0.78 + 34); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(30, h * 0.64, w - 60, 6); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(30, h * 0.64, (w - 60) * prog, 6);
      if (glitch > 0) {
        for (let k = 0; k < 8; k++) { const y = (wave[(k * 13 + Math.floor(t * 24)) % 220]) * h; ctx.drawImage(c, 0, y, w, 20, (wave[k * 5] - 0.5) * 60 * glitch, y, w, 20); }
        ctx.fillStyle = `rgba(255,0,0,${0.15 * glitch})`; ctx.fillRect(0, 0, w, h);
      }
    }
    tex.needsUpdate = true;
  }
  return { group: g, draw, light, scrM };
}

// Partículas de polvo flotando en un volumen.
export function makeDust(n, size, center, ext, seed = 11, color = 0xcfd6ff, opacity = 0.5) {
  const r = rng(seed), pos = new Float32Array(n * 3), base = [];
  for (let i = 0; i < n; i++) { base.push([r(), r(), r(), r() * 10]); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color, size, map: radialSprite(), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.userData.update = (t, extra = 0) => {
    for (let i = 0; i < n; i++) {
      const b = base[i];
      pos[i * 3] = center.x + (b[0] - 0.5) * ext.x + Math.sin(t * 0.3 + b[3]) * 0.08;
      let y = b[1] - t * 0.012 - extra * b[3] * 0.02; y = y - Math.floor(y);
      pos[i * 3 + 1] = center.y + (y - 0.5) * ext.y;
      pos[i * 3 + 2] = center.z + (b[2] - 0.5) * ext.z + Math.cos(t * 0.25 + b[3]) * 0.08;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return pts;
}
