import * as THREE from 'three';
import {
  rng, clamp, lerp, smooth, ease, range, v3, noise1, flicker,
  canvasTex, wallpaperTex, woodTex, plasterTex, radialSprite, stripesAlpha, grain, drips,
  M, makeFigure, walkPose, poseSitting, box, rbox, makeDust,
} from './builders.js';
import { T, WALK, FPS } from './timeline.js';

const ASPECT = 1080 / 1920;
const PI = Math.PI;
const cam = (fov = 50, near = 0.03, far = 160) => new THREE.PerspectiveCamera(fov, ASPECT, near, far);

// Envolvente de la voz (la rellena main.js) para sincronizar la boca del doble.
export const VOICE = { env: [] };
const venv = (t) => VOICE.env[clamp(Math.round(t * FPS), 0, Math.max(0, VOICE.env.length - 1))] || 0;

function plane(w, h, mat, tile = 1.2) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * h / tile);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}
function look(c, p, tg) { c.position.copy(p); c.lookAt(tg); }
function shake(c, t, amp, seed = 1) {
  if (amp <= 0) return;
  c.position.x += noise1(t * 40, seed) * amp; c.position.y += noise1(t * 43, seed + 2) * amp;
  c.rotation.z += noise1(t * 37, seed + 4) * amp * 0.6;
}
function handheld(c, t, amp = 0.006) {
  c.position.x += noise1(t * 0.7, 31) * amp; c.position.y += noise1(t * 0.6, 37) * amp;
  c.rotation.z += noise1(t * 0.5, 41) * amp * 0.5;
}
function setFov(c, f) { if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); } }
const pulse = (t, at, decay = 6) => (t >= at ? Math.exp(-(t - at) * decay) : 0);

// Paso del protagonista: fase y distancia recorrida en un tramo
function gait(t, [t0, t1, rate], stride) {
  const tt = clamp(t, t0, t1) - t0;
  return { phase: PI * tt * rate, dist: tt * rate * stride, moving: t >= t0 && t < t1 };
}

// ---------- texturas propias ----------
function wrapBlots(g, w, h, n, r, col, maxA, minR = 15, maxR = 0.22) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, rad = minR + r() * w * maxR, a = 0.06 + r() * maxA;
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
      gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(0.7, `rgba(${col},${a * 0.5})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
    }
  }
}
function yellowWallTex(seed = 71) {
  const r = rng(seed);
  return canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#cfb95e'); gr.addColorStop(1, '#b9a24c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(110,88,28,0.13)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(240,222,140,0.08)'; g.fillRect(x + 6, 0, 10, h); }
    g.fillStyle = 'rgba(120,96,30,0.12)';
    for (let y = 10; y < h; y += 40) for (let x = 16; x < w; x += 32) { g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 4, y); g.lineTo(x, y + 5); g.lineTo(x - 4, y); g.fill(); }
    wrapBlots(g, w, h, 16, r, '95,72,22', 0.22);
    drips(g, w, h, 22, r);
    const bg = g.createLinearGradient(0, h * 0.72, 0, h); bg.addColorStop(0, 'rgba(70,52,16,0)'); bg.addColorStop(1, 'rgba(60,44,12,0.5)');
    g.fillStyle = bg; g.fillRect(0, h * 0.72, w, h * 0.28);
    g.fillStyle = '#5e4f24'; g.fillRect(0, h * 0.955, w, h * 0.045); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, h * 0.952, w, 3);
    grain(g, w, h, 20, r);
  });
}
function carpetTex(seed = 72, base = '#8c7a3f', dark = '52,40,14', light = '170,150,90') {
  const r = rng(seed);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? dark : light},${0.1 + r() * 0.15})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    wrapBlots(g, w, h, 9, r, dark, 0.5, 20, 0.2);
    grain(g, w, h, 22, r);
  });
}
function ceilTex(seed = 73, base = '#d4c99c', line = '#8c8260') {
  const r = rng(seed);
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(60,50,30,${0.15 + r() * 0.25})`; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
    wrapBlots(g, w, h, 3, r, '120,90,40', 0.25, 8, 0.15);
    g.fillStyle = line; for (const p of [0, w / 2]) { g.fillRect(p - 1, 0, 3, h); g.fillRect(0, p - 1, w, 3); }
    grain(g, w, h, 16, r);
  });
}
function panelTex() {
  const r = rng(55);
  return canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#d9d6cc'; g.fillRect(0, 0, w, h);
    for (const x of [w * 0.3, w * 0.7]) { const gr = g.createLinearGradient(x - 22, 0, x + 22, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - 22, 6, 44, h - 12); }
    g.strokeStyle = 'rgba(120,115,100,0.35)'; g.lineWidth = 1;
    for (let x = 0; x < w; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(30,25,15,${0.5 + r() * 0.4})`; g.beginPath(); g.ellipse(r() * w, h * (0.6 + r() * 0.38), 1.5 + r() * 3, 1 + r() * 2, r() * 3, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(90,80,50,0.35)'; g.fillRect(0, h * 0.85, w, h * 0.15);
    g.strokeStyle = '#8a8578'; g.lineWidth = 6; g.strokeRect(0, 0, w, h);
  });
}
function screenTex(seed) {
  const r = rng(seed);
  return canvasTex(256, 160, (g, w, h) => {
    g.fillStyle = '#9fc4ff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d8e8ff'; g.fillRect(0, 0, w, 14);
    for (let y = 24; y < h - 8; y += 9) { g.fillStyle = `rgba(30,60,110,${0.35 + r() * 0.4})`; g.fillRect(12, y, 30 + r() * (w - 60), 4); }
  });
}
function exitSignTex() {
  return canvasTex(512, 180, (g, w, h) => {
    g.fillStyle = '#0a7a2c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d6ffe0'; g.font = '900 120px Montserrat'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('SALIDA', w / 2, h / 2 + 6);
  });
}

// Paredes rectas fusionadas en una sola geometría (UV en metros reales)
function wallGeometry(segs, H, th, US = 5.2) {
  const pos = [], nor = [], uv = [], idx = [];
  const quad = (a, b, c, d, n, u0, u1, v0, v1) => {
    const i = pos.length / 3; pos.push(...a, ...b, ...c, ...d);
    for (let k = 0; k < 4; k++) nor.push(...n);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1); idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  for (const s of segs) {
    let [x0, z0, x1, z1, t = th] = s;
    const L = Math.hypot(x1 - x0, z1 - z0); const tx = (x1 - x0) / L, tz = (z1 - z0) / L, nx = -tz, nz = tx, h = t / 2;
    x0 -= tx * h; z0 -= tz * h; x1 += tx * h; z1 += tz * h;
    const s0 = (x0 * tx + z0 * tz) / US, s1 = (x1 * tx + z1 * tz) / US;
    const A0 = [x0 + nx * h, 0, z0 + nz * h], A1 = [x1 + nx * h, 0, z1 + nz * h];
    const B0 = [x0 - nx * h, 0, z0 - nz * h], B1 = [x1 - nx * h, 0, z1 - nz * h];
    const up = (p) => [p[0], H, p[2]];
    quad(A0, A1, up(A1), up(A0), [nx, 0, nz], s0, s1, 0, 1);
    quad(B1, B0, up(B0), up(B1), [-nx, 0, -nz], -s1, -s0, 0, 1);
    quad(B0, A0, up(A0), up(B0), [-tx, 0, -tz], 0, t / US, 0, 1);
    quad(A1, B1, up(B1), up(A1), [tx, 0, tz], 0, t / US, 0, 1);
    quad(up(A0), up(A1), up(B1), up(B0), [0, 1, 0], 0, 0.01, 0.98, 0.99);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function makeHero(scene, opts = {}) {
  const f = makeFigure({ male: true, gown: 0x8e9db4, skin: 0xcbb8a6, hair: 0x1a120c, pants: 0x2b2d33, ...opts });
  scene.add(f.root);
  return f;
}
function eyeGlow(fig, size = 0.22, color = 'rgba(255,255,255,1)') {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite(color), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
  s.scale.set(size, size * 0.5, 1); s.position.z = 0.03; fig.eyes.add(s); fig.eyeSprite = s;
  return s;
}
function setEyes(fig, a) { fig.eyeM.opacity = a; if (fig.eyeSprite) fig.eyeSprite.material.opacity = a * 0.6; }
function blobShadow(scene, size = 0.9, op = 0.55) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: radialSprite('rgba(0,0,0,1)', 'rgba(0,0,0,0)'), transparent: true, opacity: op, depthWrite: false }));
  m.rotation.x = -PI / 2; m.position.y = 0.006; m.renderOrder = 1; scene.add(m); return m;
}
function standPose(f) {
  for (const l of [f.legL, f.legR]) { l.hp.rotation.set(0, 0, 0); l.kn.rotation.set(0, 0, 0); }
  f.armL.sh.rotation.set(0, 0, 0.08); f.armR.sh.rotation.set(0, 0, -0.08); f.armL.el.rotation.set(-0.12, 0, 0); f.armR.el.rotation.set(-0.12, 0, 0);
  f.hips.position.y = 0.92; f.spine.rotation.set(0, 0, 0); f.neckG.rotation.set(0, 0, 0); f.head.rotation.set(0, 0, 0);
}

// =====================================================================
// LAS SALAS AMARILLAS
// =====================================================================
function buildMaze() {
  const scene = new THREE.Scene();
  const FOG = new THREE.Color(0x2e2710);
  scene.background = FOG.clone(); scene.fog = new THREE.FogExp2(FOG.clone(), 0.06);
  const H = 2.6, r = rng(2024);
  const segs = [];
  const XL = [], ZL = [];
  for (let k = -10; k <= 11; k++) XL.push(-1.5 + 3 * k);
  for (let m = 2; m >= -37; m--) ZL.push(3 * m);
  const corridorSolid = (z0) => (z0 <= -36 && z0 > -57) || z0 <= -78;
  const pathRow = (z0) => z0 === -24;          // fila de habitaciones en hilera (z -24..-27)
  for (const x of XL) for (let i = 0; i < ZL.length - 1; i++) {
    const z0 = ZL[i], z1 = ZL[i + 1];
    const isCorr = Math.abs(Math.abs(x) - 1.5) < 0.01;
    if (pathRow(z0) && x <= -1.5) { segs.push([x, z0, x, z0 - 1.0]); segs.push([x, z0 - 2.0, x, z1]); continue; }
    const p = isCorr ? (corridorSolid(z0) ? 1 : 0.8) : 0.42;
    if (r() > p) continue;
    if (!isCorr && r() < 0.35) { segs.push([x, z0, x, z0 - 1.0]); segs.push([x, z0 - 2.0, x, z1]); }
    else segs.push([x, z0, x, z1]);
  }
  for (const z of ZL) for (let i = 0; i < XL.length - 1; i++) {
    const x0 = XL[i], x1 = XL[i + 1];
    if (x0 === -1.5) { if (z === -99) segs.push([x0, z, x1, z]); continue; }
    if ((z === -24 || z === -27) && x1 <= -1.5) { segs.push([x0, z, x1, z]); continue; }
    if (r() > 0.42) continue;
    if (r() < 0.35) { segs.push([x0, z, x0 + 1.0, z]); segs.push([x0 + 2.0, z, x1, z]); } else segs.push([x0, z, x1, z]);
  }
  for (const x of XL) for (const z of ZL) if (Math.abs(x) > 2 && r() < 0.06) segs.push([x + 1.5 - 0.22, z + 1.5, x + 1.5 + 0.22, z + 1.5, 0.44]);
  const wallM = M.std({ map: yellowWallTex(), roughness: 0.9 });
  const walls = new THREE.Mesh(wallGeometry(segs, H, 0.16), wallM); walls.receiveShadow = true; scene.add(walls);
  const carpetM = M.std({ map: carpetTex(), roughness: 1 });
  const floor = plane(72, 124, carpetM, 2); floor.rotation.x = -PI / 2; floor.position.set(0, 0, -52); scene.add(floor);
  const ceilM = M.std({ map: ceilTex(), roughness: 1 });
  const ceil = plane(72, 124, ceilM, 1.2); ceil.rotation.x = PI / 2; ceil.position.set(0, H, -52); scene.add(ceil);
  // manchas húmedas brillantes en la moqueta
  const wetM = M.std({ color: 0x3c3214, roughness: 0.25, metalness: 0.0, transparent: true, opacity: 0.55, map: radialSprite('rgba(255,255,255,1)'), depthWrite: false });
  for (const [x, z, s] of [[0.2, -10.2, 1.4], [-0.4, -13.5, 0.9], [0.5, -44, 1.2], [-0.3, -61, 1.6], [0.1, -90, 1.0], [-8, -25.5, 1.3], [0.3, -17.6, 1.1]]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.7), wetM); w.rotation.x = -PI / 2; w.position.set(x, 0.004, z); scene.add(w);
  }
  // paneles fluorescentes
  const P = [];
  for (let k = -10; k <= 10; k++) for (let m = 1; m >= -37; m--) {
    const x = 3 * k, z = 3 * m + 1.5;
    const corr = k === 0;
    if (!corr && r() < 0.1) continue;
    P.push({ x, z, corr, dead: !corr && r() < 0.07, flick: r() < (corr ? 0.1 : 0.14), seed: r() * 100 });
  }
  const NP = P.length;
  const pg = new THREE.PlaneGeometry(0.62, 1.22); pg.rotateX(PI / 2);
  const panels = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ color: 0xffffff, map: panelTex() }), NP);
  const hg = new THREE.PlaneGeometry(2.6, 3.2); hg.rotateX(PI / 2);
  const halos = new THREE.InstancedMesh(hg, new THREE.MeshBasicMaterial({ map: radialSprite('rgba(255,240,190,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }), NP);
  const mtx = new THREE.Matrix4(), col = new THREE.Color();
  P.forEach((p, i) => {
    mtx.makeTranslation(p.x, H - 0.006, p.z); panels.setMatrixAt(i, mtx);
    mtx.makeTranslation(p.x, H - 0.012, p.z); halos.setMatrixAt(i, mtx);
    panels.setColorAt(i, col.set(0xffffff)); halos.setColorAt(i, col);
  });
  scene.add(panels, halos);
  const hemi = new THREE.HemisphereLight(0xe8d08a, 0x3a3010, 0.5); scene.add(hemi);
  const NL = 9, lights = [];
  for (let i = 0; i < NL; i++) { const l = new THREE.PointLight(0xffe6a6, 0, 11, 2); scene.add(l); lights.push(l); }
  const top = new THREE.DirectionalLight(0xfff0c0, 0); top.position.set(8, 40, -10); top.target.position.set(0, 0, -22); scene.add(top, top.target);

  // personajes
  const hero = makeHero(scene); const heroShadow = blobShadow(scene);
  const other = makeFigure({ male: true, shadow: true }); other.root.scale.setScalar(1.08); scene.add(other.root); eyeGlow(other, 0.13); other.eyes.children.forEach((e) => { if (e.isMesh) e.scale.setScalar(1.7); });
  const otherShadow = blobShadow(scene, 1.1, 0.7);
  // puerta de salida al fondo del pasillo (z = -99)
  const DZ = -99 + 0.09;
  const door = new THREE.Group(); door.position.set(0, 0, DZ); scene.add(door);
  const frameM = M.std({ color: 0x5a5a4e, roughness: 0.5, metalness: 0.3 });
  for (const [w, h, x, y] of [[0.1, 2.2, -0.55, 1.1], [0.1, 2.2, 0.55, 1.1], [1.2, 0.1, 0, 2.2]]) { const b = box(w, h, 0.08, frameM); b.position.set(x, y, 0.02); door.add(b); }
  const hinge = new THREE.Group(); hinge.position.set(-0.5, 0, 0); door.add(hinge);
  const slabM = M.std({ color: 0x4d5a4a, roughness: 0.55, metalness: 0.35 });
  const slab = box(1.0, 2.13, 0.05, slabM); slab.position.set(0.5, 1.07, 0); hinge.add(slab);
  const lever = new THREE.Group(); lever.position.set(0.85, 1.0, 0.06); hinge.add(lever);
  const lm = M.std({ color: 0xb8b4a8, metalness: 0.9, roughness: 0.25 });
  const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 16), lm); lb.rotation.x = PI / 2; lever.add(lb);
  const lh = box(0.16, 0.025, 0.025, lm); lh.position.set(-0.07, 0, 0.03); lever.add(lh);
  const beyond = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.13), new THREE.MeshBasicMaterial({
    map: canvasTex(128, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#02040a'); gr.addColorStop(0.6, '#0d1a36'); gr.addColorStop(1, '#03060c'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(120,150,220,0.25)'; g.fillRect(w * 0.55, h * 0.2, w * 0.12, h * 0.7); }),
  }));
  beyond.position.set(0, 1.07, -0.08); door.add(beyond);
  const sign = new THREE.Group(); sign.position.set(0, 2.42, 0.06); door.add(sign);
  const signBox = box(0.62, 0.22, 0.08, M.std({ color: 0xdedcd0 })); sign.add(signBox);
  const signM = new THREE.MeshBasicMaterial({ map: exitSignTex(), toneMapped: false });
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.18), signM); signFace.position.z = 0.041; sign.add(signFace);
  const signGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(60,255,120,1)'), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  signGlow.scale.set(1.6, 0.8, 1); signGlow.position.z = 0.1; sign.add(signGlow);
  const signLight = new THREE.PointLight(0x30ff70, 2.5, 6, 2); signLight.position.set(0, 2.2, DZ + 0.6); scene.add(signLight);
  // mano para el primer plano del picaporte
  const handRig = new THREE.Group(); scene.add(handRig);
  { const sleeve = M.std({ color: 0x8e9db4, roughness: 0.95 }), skin = M.std({ color: 0xcbb8a6, roughness: 0.7 });
    const fa = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.32, 6, 12), sleeve); fa.rotation.x = PI / 2; fa.position.set(0, 0, 0.24); handRig.add(fa);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.03, 0.1), skin); palm.position.set(0, 0.0, 0.02); handRig.add(palm);
    for (let i = 0; i < 4; i++) { const fi = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.055, 4, 8), skin); fi.rotation.x = PI / 2 + 0.9; fi.position.set(-0.03 + i * 0.02, -0.02, -0.045); handRig.add(fi); }
    const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.045, 4, 8), skin); th.rotation.set(PI / 2, 0, 0.9); th.position.set(0.05, 0.005, 0.0); handRig.add(th);
  }
  handRig.visible = false;
  const dust = makeDust(420, 0.02, v3(0, 1.6, -10), v3(5, 2.4, 8), 77, 0xfff0c0, 0.4); scene.add(dust);

  const levels = new Float32Array(NP);
  const baseLevel = (i, t) => {
    const p = P[i];
    if (p.dead) return 0.02;
    if (p.flick) return clamp(flicker(t * 1.25, p.seed, 1.25), 0, 1.15);
    return 1 + 0.03 * noise1(t * 31, p.seed);
  };
  const tmp = v3(0, 0, 0), fwd = v3(0, 0, 0);
  const order = new Array(NP).fill(0).map((_, i) => i);
  function apply(t, camera, { level = null, focus = null, lightGain = 1, ceiling = true, panelsOn = true, fog = 0.06, topLight = 0, radius = 9 } = {}) {
    ceil.visible = ceiling; panels.visible = halos.visible = ceiling && panelsOn;
    scene.fog.density = fog; top.intensity = topLight;
    for (let i = 0; i < NP; i++) {
      let lv = baseLevel(i, t); if (level) lv = level(i, P[i], t, lv);
      levels[i] = lv;
      const c = clamp(lv, 0, 1.6);
      panels.setColorAt(i, col.setRGB(0.18 + 0.95 * c, 0.17 + 0.9 * c, 0.12 + 0.72 * c));
      halos.setColorAt(i, col.setRGB(c, c, c));
    }
    panels.instanceColor.needsUpdate = true; halos.instanceColor.needsUpdate = true;
    if (focus) tmp.copy(focus); else { camera.getWorldDirection(fwd); tmp.copy(camera.position).addScaledVector(fwd, 3.5); }
    const d2 = (i) => (P[i].x - tmp.x) ** 2 + (P[i].z - tmp.z) ** 2;
    order.sort((a, b) => d2(a) - d2(b));
    for (let k = 0; k < NL; k++) {
      const i = order[k], l = lights[k];
      const dist = Math.sqrt(d2(i));
      l.position.set(P[i].x, H - 0.25, P[i].z);
      l.intensity = (ceiling && panelsOn ? 1 : 0) * 9 * lightGain * clamp(levels[i], 0, 1.6) * smooth((radius - dist) / (radius * 0.35));
    }
  }
  function placeFig(f, sh, x, z, ry) { f.root.position.set(x, 0, z); f.root.rotation.set(0, ry, 0); sh.position.set(x, 0.006, z); }
  return { scene, H, P, apply, hero, heroShadow, other, otherShadow, placeFig, door, hinge, lever, sign, signM, signGlow, signLight, handRig, dust, walls, floor, ceil, top };
}

// =====================================================================
// LA OFICINA (de noche) + el pasillo con la esquina
// =====================================================================
function buildOffice() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020304); scene.fog = new THREE.FogExp2(0x030406, 0.045);
  const H = 2.7;
  const carpetM = M.std({ map: carpetTex(91, '#3c4148', '20,22,26', '90,96,104'), roughness: 1 });
  const wallM = M.std({ map: plasterTex(92, [1, 1], '#8e8f8a'), color: 0xffffff, roughness: 0.9 });
  const ceilM = M.std({ map: ceilTex(93, '#8e8e88', '#5a5a56'), roughness: 1 });
  const floor = plane(26, 30, carpetM, 2); floor.rotation.x = -PI / 2; floor.position.set(3, 0, -6); scene.add(floor);
  const ceil = plane(26, 30, ceilM, 1.2); ceil.rotation.x = PI / 2; ceil.position.set(3, H, -6); scene.add(ceil);
  // paredes de la oficina abierta (x -7..7, z -7..7) + pasillo A (x -1..1, z -7..-20) + pasillo B (z -20..-18, x -1..40)
  const segs = [
    [-7, 7, 7, 7], [-7, 7, -7, -7], [7, 7, 7, -7], [-7, -7, -1, -7], [1, -7, 7, -7],
    [-1, -7, -1, -20], [1, -7, 1, -18], [-1, -20, 40, -20], [1, -18, 40, -18],
  ];
  const walls = new THREE.Mesh(wallGeometry(segs.slice(0, 7), H, 0.14, 2.6), wallM); scene.add(walls);
  // el último tramo (tras la esquina) ya es amarillo
  const yWallM = M.std({ map: yellowWallTex(74), roughness: 0.9 });
  const yWalls = new THREE.Mesh(wallGeometry([[1, -20, 40, -20], [1, -18, 40, -18]], 2.6, 0.14), yWallM); scene.add(yWalls);
  const cornerWall = new THREE.Mesh(wallGeometry([[-1, -20, 1, -20]], H, 0.14, 2.6), wallM); scene.add(cornerWall);
  const yCarpet = plane(40, 2, M.std({ map: carpetTex(), roughness: 1 }), 2); yCarpet.rotation.x = -PI / 2; yCarpet.position.set(21, 0.003, -19); scene.add(yCarpet);
  const yCeil = plane(40, 2, M.std({ map: ceilTex(), roughness: 1 }), 1.2); yCeil.rotation.x = PI / 2; yCeil.position.set(21, 2.6, -19); scene.add(yCeil);
  // ventanal con la ciudad de noche
  const win = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.9), new THREE.MeshBasicMaterial({
    map: canvasTex(1024, 180, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b1426'); gr.addColorStop(1, '#16223a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const r = rng(5); let x = 0;
      while (x < w) { const bw = 30 + r() * 70, bh = 40 + r() * 120; g.fillStyle = '#04060c'; g.fillRect(x, h - bh, bw, bh);
        for (let yy = h - bh + 6; yy < h - 4; yy += 9) for (let xx = x + 4; xx < x + bw - 4; xx += 8) if (r() < 0.12) { g.fillStyle = `rgba(255,${200 + r() * 40},140,${0.4 + r() * 0.5})`; g.fillRect(xx, yy, 3, 4); }
        x += bw + 2; }
    }),
  }));
  win.position.set(-6.92, 1.45, 0); win.rotation.y = PI / 2; scene.add(win);
  for (let i = -6; i <= 6; i += 1.5) { const m = box(0.06, 1.95, 0.08, M.std({ color: 0x1a1c20 })); m.position.set(-6.9, 1.45, i); scene.add(m); }
  // mesas, monitores, sillas
  const deskM = M.std({ color: 0x8a8278, roughness: 0.6 }), legM = M.std({ color: 0x2a2a2c, metalness: 0.6, roughness: 0.4 });
  const chairM = M.std({ color: 0x18191c, roughness: 0.7 });
  const screens = [];
  for (const dx of [-4, -0.5, 3]) for (const dz of [-3.5, 0.5, 4]) {
    const g = new THREE.Group(); g.position.set(dx, 0, dz); scene.add(g);
    const top = box(1.5, 0.04, 0.75, deskM); top.position.set(0, 0.74, 0); g.add(top);
    for (const [lx, lz] of [[-0.7, -0.33], [0.7, -0.33], [-0.7, 0.33], [0.7, 0.33]]) { const l = box(0.04, 0.72, 0.04, legM); l.position.set(lx, 0.36, lz); g.add(l); }
    const mon = box(0.6, 0.36, 0.03, M.std({ color: 0x0c0c0e, roughness: 0.4 })); mon.position.set(0, 1.04, -0.22); g.add(mon);
    const st = box(0.05, 0.22, 0.05, legM); st.position.set(0, 0.85, -0.25); g.add(st);
    const on = dx === 3 && dz === 0.5;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.32), new THREE.MeshBasicMaterial({ map: on ? screenTex(7) : null, color: on ? 0xffffff : 0x050608 }));
    scr.position.set(0, 1.04, -0.204); g.add(scr); if (on) screens.push(scr);
    const kb = box(0.42, 0.02, 0.14, M.std({ color: 0x1a1a1c })); kb.position.set(0, 0.77, 0.08); g.add(kb);
    const seat = box(0.48, 0.07, 0.46, chairM); seat.position.set(0, 0.46, 0.62); g.add(seat);
    const back = box(0.46, 0.55, 0.06, chairM); back.position.set(0, 0.8, 0.86); g.add(back);
    const post = box(0.05, 0.4, 0.05, legM); post.position.set(0, 0.22, 0.62); g.add(post);
  }
  // luces: casi todo apagado
  const hemi = new THREE.HemisphereLight(0x5a6a8a, 0x101014, 0.35); scene.add(hemi);
  const panelOn = new THREE.MeshBasicMaterial({ color: 0xe8f0ff }), panelOff = new THREE.MeshBasicMaterial({ color: 0x2a2c30 });
  const panelGeo = new THREE.PlaneGeometry(0.6, 1.2); panelGeo.rotateX(PI / 2);
  for (const x of [-4, -0.5, 3]) for (const z of [-3.5, 0.5, 4]) { const p = new THREE.Mesh(panelGeo, x === 3 && z === 0.5 ? panelOn : panelOff); p.position.set(x, H - 0.005, z + 0.3); scene.add(p); }
  const deskLight = new THREE.SpotLight(0xdce6ff, 30, 9, 0.8, 0.6, 2); deskLight.position.set(3, H - 0.1, 0.8); deskLight.target.position.set(3, 0.5, 0.8);
  deskLight.castShadow = true; deskLight.shadow.mapSize.set(1024, 1024); deskLight.shadow.bias = -0.0005; scene.add(deskLight, deskLight.target);
  const monLight = new THREE.PointLight(0x8ab4ff, 1.8, 3, 2); monLight.position.set(3, 1.1, 0.6); scene.add(monLight);
  // pasillo A: fluorescentes fríos
  const corrPanels = [], corrLights = [];
  for (const z of [-9, -12, -15, -18.4]) {
    const m = new THREE.MeshBasicMaterial({ color: 0xe8f0ff }); const p = new THREE.Mesh(panelGeo, m); p.position.set(0, H - 0.005, z); scene.add(p); corrPanels.push(m);
    const l = new THREE.PointLight(0xd8e4ff, 5, 8, 2); l.position.set(0, H - 0.3, z); scene.add(l); corrLights.push(l);
  }
  const shadowSpot = new THREE.SpotLight(0xd8e4ff, 20, 10, 0.9, 0.7, 2); shadowSpot.castShadow = true; shadowSpot.shadow.mapSize.set(1024, 1024); shadowSpot.shadow.bias = -0.0005;
  scene.add(shadowSpot, shadowSpot.target);
  // la esquina: luz amarilla que se cuela
  const yPanels = [];
  for (let x = 2.5; x < 40; x += 3) { const m = new THREE.MeshBasicMaterial({ color: 0xfff0b0 }); const p = new THREE.Mesh(panelGeo, m); p.rotation.y = PI / 2; p.position.set(x, 2.595, -19); scene.add(p); yPanels.push(m); }
  const yLight = new THREE.PointLight(0xffd36a, 14, 12, 2); yLight.position.set(2.6, 2.2, -19); scene.add(yLight);
  const yLight2 = new THREE.PointLight(0xffd36a, 10, 12, 2); yLight2.position.set(7.5, 2.2, -19); scene.add(yLight2);
  // personajes: sentado y caminando
  const sitter = makeHero(scene); poseSitting(sitter); sitter.root.position.set(3, -0.4, 1.12); sitter.root.rotation.y = PI;
  const walker = makeHero(scene); const wShadow = blobShadow(scene, 0.9, 0.5);
  return { scene, screens, corrPanels, corrLights, yLight, yLight2, yPanels, sitter, walker, wShadow, shadowSpot, deskLight };
}

// =====================================================================
// EL DORMITORIO
// =====================================================================
function buildRoom() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x04060c, 0.04);
  const W = 4.4, D = 4.6, H = 2.6;
  const wallM = M.std({ map: wallpaperTex(81, [1, 1]), color: 0x9aa6c4, roughness: 0.9 });
  const segs = [[-2.2, -2.3, 2.2, -2.3], [-2.2, -2.3, -2.2, 2.3], [2.2, -2.3, 2.2, 2.3], [-2.2, 2.3, 0.6, 2.3], [1.5, 2.3, 2.2, 2.3]];
  const walls = new THREE.Mesh(wallGeometry(segs, H, 0.14, 1.2), wallM); walls.receiveShadow = true; scene.add(walls);
  const lintel = box(0.9, H - 2.1, 0.14, wallM); lintel.position.set(1.05, 2.1 + (H - 2.1) / 2, 2.3); scene.add(lintel);
  const floor = plane(W, D + 0.2, M.std({ map: woodTex(82, [1, 1]), roughness: 0.6 }), 1.4); floor.rotation.x = -PI / 2; scene.add(floor);
  const ceil = plane(W, D, M.std({ map: plasterTex(83, [1, 1], '#7a7c80') }), 1.4); ceil.rotation.x = PI / 2; ceil.position.y = H; scene.add(ceil);
  // ventana con luna (pared izquierda)
  const winM = new THREE.MeshBasicMaterial({ map: canvasTex(128, 160, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#22345e'); gr.addColorStop(1, '#0a1020'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#04060a'; g.fillRect(w / 2 - 3, 0, 6, h); g.fillRect(0, h / 2 - 3, w, 6); }) });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.2), winM); win.position.set(-2.12, 1.5, -0.6); win.rotation.y = PI / 2; scene.add(win);
  const moon = new THREE.SpotLight(0x93acff, 45, 9, 0.55, 0.6, 1.6); moon.position.set(-2.0, 2.0, -0.6); moon.target.position.set(0.2, 0.5, -1.2);
  moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); moon.shadow.bias = -0.0006; scene.add(moon, moon.target);
  const hemi = new THREE.HemisphereLight(0x3c4c78, 0x0a0a0e, 0.85); scene.add(hemi);
  // cama
  const woodD = M.std({ color: 0x2a1c12, roughness: 0.6 });
  const base = box(1.7, 0.36, 2.2, woodD); base.position.set(0, 0.18, -1.2); scene.add(base);
  const mat = rbox(1.62, 0.2, 2.1, 0.06, M.std({ color: 0xd4d0c6 })); mat.position.set(0, 0.45, -1.2); scene.add(mat);
  const hb = box(1.78, 1.05, 0.08, woodD); hb.position.set(0, 0.6, -2.28); scene.add(hb);
  const pillow = rbox(0.75, 0.13, 0.42, 0.06, M.std({ color: 0xe6e2d8 })); pillow.position.set(0, 0.62, -1.95); scene.add(pillow);
  const blanketM = M.std({ color: 0x3f4a5e, roughness: 1 });
  const blanket = rbox(1.66, 0.32, 1.55, 0.08, blanketM); blanket.position.set(0, 0.68, -0.85); blanket.castShadow = true; scene.add(blanket);
  // el doble, acostado boca arriba
  const sleeper = makeHero(scene); eyeGlow(sleeper, 0.2);
  sleeper.root.rotation.x = -PI / 2; sleeper.root.position.set(0, 0.66, -0.2);
  const mouthM = new THREE.MeshBasicMaterial({ color: 0x050202 });
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 10), mouthM); mouth.position.set(0, -0.058, 0.092); mouth.scale.set(1.2, 0.08, 0.35); sleeper.head.add(mouth);
  // mesilla y lámpara
  const ns = box(0.48, 0.55, 0.42, woodD); ns.position.set(1.15, 0.275, -1.95); scene.add(ns);
  const lampB = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.25, 12), M.std({ color: 0x3a3028 })); lampB.position.set(1.15, 0.675, -1.95); scene.add(lampB);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 0.18, 16, 1, true), M.std({ color: 0xffd8a0, emissive: 0xff9a40, emissiveIntensity: 0.5, side: THREE.DoubleSide })); shade.position.set(1.15, 0.85, -1.95); scene.add(shade);
  const lamp = new THREE.PointLight(0xffa860, 2.2, 5, 2); lamp.position.set(1.15, 0.86, -1.95); scene.add(lamp);
  // puerta (abierta hacia dentro) y pasillo amarillo detrás
  const hinge = new THREE.Group(); hinge.position.set(1.5, 0, 2.3); scene.add(hinge);
  const leaf = box(0.88, 2.08, 0.045, M.std({ color: 0xcac4b4, roughness: 0.6 })); leaf.position.set(-0.45, 1.04, 0); hinge.add(leaf);
  hinge.rotation.y = -1.6;
  const yWallM = M.std({ map: yellowWallTex(75), roughness: 0.9 });
  const ySegs = [[0.6, 2.37, 0.6, 9], [1.5, 2.37, 1.5, 9], [-3, 9, 4, 9]];
  const yw = new THREE.Mesh(wallGeometry(ySegs, 2.6, 0.12), yWallM); scene.add(yw);
  const yf = plane(1.0, 7, M.std({ map: carpetTex(), roughness: 1 }), 2); yf.rotation.x = -PI / 2; yf.position.set(1.05, 0.002, 5.7); scene.add(yf);
  const yc = plane(1.0, 7, M.std({ map: ceilTex(), roughness: 1 }), 1.2); yc.rotation.x = PI / 2; yc.position.set(1.05, 2.6, 5.7); scene.add(yc);
  const ypg = new THREE.PlaneGeometry(0.6, 1.2); ypg.rotateX(PI / 2);
  const yPanelM = new THREE.MeshBasicMaterial({ color: 0xfff0b0 });
  for (const z of [3.6, 6.6]) { const p = new THREE.Mesh(ypg, yPanelM); p.position.set(1.05, 2.595, z); scene.add(p); }
  const yLight = new THREE.PointLight(0xffd36a, 12, 10, 2); yLight.position.set(1.05, 2.2, 3.8); scene.add(yLight);
  const yLight2 = new THREE.PointLight(0xffd36a, 6, 10, 2); yLight2.position.set(1.05, 2.2, 6.8); scene.add(yLight2);
  // el protagonista en la puerta
  const hero = makeHero(scene); hero.root.position.set(1.05, 0, 2.75); hero.root.rotation.y = PI;
  const heroSh = blobShadow(scene, 0.9, 0.5); heroSh.position.set(1.05, 0.006, 2.75);
  // fluorescente del final (el cuarto se vuelve amarillo)
  const finPanelM = new THREE.MeshBasicMaterial({ color: 0x202020 });
  const finPanel = new THREE.Mesh(ypg, finPanelM); finPanel.position.set(0, H - 0.005, 0); scene.add(finPanel);
  const finLight = new THREE.PointLight(0xffdf80, 0, 10, 2); finLight.position.set(0, H - 0.3, 0); scene.add(finLight);
  const dust = makeDust(260, 0.016, v3(0, 1.3, -0.8), v3(3.6, 2.2, 3.5), 84, 0xb8c8ff, 0.35); scene.add(dust);
  return { scene, sleeper, mouth, blanket, hinge, hero, heroSh, moon, hemi, yLight, finPanelM, finLight, wallM, dust };
}

// =====================================================================
// PLANOS
// =====================================================================
function office(O) {
  const c = cam(48);
  const base = { scene: O.scene, camera: c };
  function common(t) {
    O.corrPanels.forEach((m, i) => {
      const f = i === 1 ? clamp(flicker(t * 1.4, 11, 1.4), 0, 1.1) : 1 + 0.03 * noise1(t * 29, i);
      m.color.setRGB(0.15 + 0.8 * f, 0.15 + 0.85 * f, 0.18 + 0.82 * f); O.corrLights[i].intensity = 5 * f;
    });
    const y = 1 + 0.06 * noise1(t * 23, 5) + (noise1(t * 3.1, 9) > 0.6 ? -0.5 : 0);
    O.yLight.intensity = 14 * y; O.yLight2.intensity = 10 * y;
    O.yPanels.forEach((m, i) => { const f = i === 2 ? clamp(flicker(t, 31, 1.3), 0, 1.1) : y; m.color.setRGB(f, 0.94 * f, 0.7 * f); });
  }
  const pathAt = (sd) => (sd <= 9.0 ? v3(0, 0, -10.0 - sd) : v3(sd - 9.0, 0, -19.0));
  function walkerAt(t) {
    const g = gait(t, WALK.office, 0.72);
    const sd = g.dist + 0.25 * Math.max(0, t - WALK.office[1]);
    let { x, z } = pathAt(sd);
    const ry = lerp(PI, PI / 2, smooth((sd - 8.5) / 0.9));
    if (sd > 8.5 && sd <= 9.0) x = 0.15 * smooth((sd - 8.5) / 0.5);
    O.walker.root.position.set(x, 0, z); O.walker.root.rotation.y = ry; O.wShadow.position.set(x, 0.006, z);
    walkPose(O.walker, g.phase, g.moving ? 1 : 0.4, 0);
    O.shadowSpot.position.set(x, 2.6, z + 0.4); O.shadowSpot.target.position.set(x, 0, z);
    return { x, z, sd };
  }
  return [
    { ...base, name: 'oficinaIntro', start: 0, end: 3.0, update(t) {
      common(t); O.sitter.root.visible = false; O.walker.root.visible = false; O.wShadow.visible = false; O.shadowSpot.intensity = 0;
      const k = ease(range(t, 0, 3.0));
      look(c, v3(0.15, 1.62, lerp(-7.6, -11.2, k)), v3(0.25, 1.45, -20)); setFov(c, 46); handheld(c, t, 0.008);
      return { exposure: 1.45, tint: [0.95, 0.97, 1.05], desat: 0.3, fadeIn: 0.7, fadeOut: 0.12, vig: 1.1 };
    } },
    { ...base, name: 'oficina', start: 6.6, end: 9.4, update(t) {
      common(t); O.sitter.root.visible = true; O.walker.root.visible = false; O.wShadow.visible = false; O.shadowSpot.intensity = 0;
      const s = O.sitter; s.armL.el.rotation.x = -0.9 + 0.08 * Math.max(0, noise1(t * 9, 1)); s.armR.el.rotation.x = -0.9 + 0.08 * Math.max(0, noise1(t * 9.5, 2));
      s.neckG.rotation.x = 0.12; s.head.rotation.y = 0.05 * noise1(t * 0.5, 3);
      const k = ease(range(t, 6.6, 9.4));
      look(c, v3(lerp(4.7, 4.2, k), lerp(1.75, 1.6, k), lerp(2.9, 2.3, k)), v3(2.85, 1.0, 0.55)); setFov(c, 44); handheld(c, t, 0.006);
      return { exposure: 1.6, tint: [0.92, 0.98, 1.1], desat: 0.25, fadeIn: 0.25, fadeOut: 0.15 };
    } },
    { ...base, name: 'pasilloOficina', start: 9.4, end: 14.4, update(t) {
      common(t); O.sitter.root.visible = false; O.walker.root.visible = true; O.wShadow.visible = true; O.shadowSpot.intensity = 20;
      const w = walkerAt(t);
      look(c, v3(w.x + 0.25, 1.68 + 0.015 * Math.sin(t * PI * 1.9), w.z + 2.4), v3(w.x + 0.1, 1.3, w.z - 6)); setFov(c, 50); handheld(c, t, 0.01);
      return { exposure: 1.55, tint: [0.95, 0.97, 1.05], desat: 0.28, fadeIn: 0.15, fadeOut: 0.1 };
    } },
    { ...base, name: 'esquina', start: 14.4, end: 16.4, update(t) {
      common(t); O.sitter.root.visible = false; O.walker.root.visible = true; O.wShadow.visible = true; O.shadowSpot.intensity = 20;
      const w = walkerAt(t);
      const pan = smooth(range(t, 15.5, 16.35));
      const cp = pathAt(Math.min(w.sd - lerp(1.8, 1.0, pan), 8.6)), tp = pathAt(w.sd + 4.5);
      const p = v3(lerp(0.3, -0.65, pan), 1.66, cp.z);
      look(c, p, v3(lerp(0.3, tp.x, pan), 1.45, lerp(cp.z - 6, tp.z, pan))); setFov(c, lerp(52, 50, pan));
      handheld(c, t, 0.012); shake(c, t, 0.004 * range(t, 14.8, 16.4), 7);
      const hb = Math.max(pulse(t % 0.8, 0, 9), 0);
      return { exposure: 1.55 + 0.25 * pan, tint: [1.0 + 0.08 * pan, 0.97, 1.0 - 0.12 * pan], desat: 0.25, fadeIn: 0.1, aberr: 0.6 * range(t, 14.8, 16.4) + hb * 0.3 * range(t, 14.4, 16.4), vig: 1.2 };
    } },
  ];
}

function maze(Y) {
  const shots = [];
  const mk = (name, start, end, fov, fn) => { const c = cam(fov); shots.push({ name, start, end, scene: Y.scene, camera: c, update: (t) => fn(t, c) }); };
  const hide = () => { Y.hero.root.visible = Y.heroShadow.visible = false; Y.other.root.visible = Y.otherShadow.visible = false; Y.handRig.visible = false; Y.dust.visible = false; setEyes(Y.other, 0); };
  const showHero = () => { Y.hero.root.visible = Y.heroShadow.visible = true; };
  const showOther = () => { Y.other.root.visible = Y.otherShadow.visible = true; };
  const YT = { tint: [1.06, 1.0, 0.82], desat: 0.12 };

  // gancho (fuera de la historia): la silueta al fondo del pasillo
  mk('hook', -20, -19, 40, (th, c) => {
    hide(); showOther(); standPose(Y.other); Y.placeFig(Y.other, Y.otherShadow, 0.05, -46.4, 0); setEyes(Y.other, 1);
    const kick = pulse(th, 0.12, 6), push = th >= 0.12 ? 1 - Math.exp(-(th - 0.12) * 4) : 0;
    look(c, v3(0.1, 1.45, -38.6 - 1.6 * push), v3(0.05, 1.55, -46.4)); setFov(c, 40);
    shake(c, th, 0.025 * kick, 3);
    Y.apply(th, c, { level: (i, p, t, lv) => (p.corr && Math.abs(p.z + 46.5) < 1 ? 1.2 * (t > 0.5 ? clamp(flicker(t * 2, 5, 1.5), 0.2, 1.2) : 1) : p.corr && p.z < -40 && p.z > -46 ? 0.04 : lv), lightGain: 1.1 });
    return { exposure: 1.35, ...YT, flash: kick * 0.18, aberr: 1.5 + kick * 4 };
  });
  mk('vista', 0, 3.0, 42, (t, c) => {
    hide(); showHero(); standPose(Y.hero); Y.placeFig(Y.hero, Y.heroShadow, 0, -21, PI);
    const k = ease(range(t, 0, 3.0));
    const h = lerp(30, 17, k), a = lerp(0.3, -0.25, k);
    c.up.set(Math.sin(a), 0, -Math.cos(a)); look(c, v3(0, h, -21), v3(0, 0, -21.001));
    Y.apply(t, c, { ceiling: false, fog: 0.012, topLight: 2.2, focus: v3(0, 0, -21), lightGain: 0 });
    return { exposure: 1.2, ...YT, desat: 0.2, fadeIn: 0.35, fadeOut: 0.15, vig: 1.3 };
  });
  mk('lugar', 3.0, 6.6, 70, (t, c) => {
    hide();
    const k = ease(range(t, 3.0, 6.6));
    look(c, v3(-12, 0.75 + 0.2 * k, lerp(-30, -32.5, k)), v3(-12.6, 1.5, -40)); handheld(c, t, 0.01);
    Y.apply(t, c, { lightGain: 1.0 });
    return { exposure: 1.35, ...YT, fadeIn: 0.15, fadeOut: 0.12 };
  });
  // la esquina no termina: efecto vértigo
  mk('revelacion', 16.4, 18.8, 22, (t, c) => {
    hide(); showHero(); standPose(Y.hero); Y.placeFig(Y.hero, Y.heroShadow, 0.15, -3.0, PI);
    Y.hero.head.rotation.y = 0.15 * smooth(range(t, 17.2, 18.4));
    const k = ease(range(t, T.corner, 18.6));
    const d = lerp(3.4, 0.95, k), fov = 2 * Math.atan(3.4 * Math.tan((22 * PI / 180) / 2) / d) * 180 / PI;
    look(c, v3(0.32, 1.6, -3.0 + d), v3(0.05, 1.45, -40)); setFov(c, fov);
    const hit = pulse(t, T.corner, 5); shake(c, t, 0.02 * hit, 5);
    Y.apply(t, c, { lightGain: 1.05 });
    return { exposure: 1.4 + 0.6 * hit, ...YT, flash: hit * 0.3, aberr: hit * 4 + 0.5, fadeOut: 0.08 };
  });
  mk('paredes', 18.8, 20.6, 46, (t, c) => {
    hide(); Y.dust.visible = true; Y.dust.userData.update(t);
    const k = range(t, 18.8, 20.6);
    look(c, v3(0.55, 1.55, lerp(-6.0, -7.6, k)), v3(1.6, 1.25, lerp(-6.9, -8.4, k))); handheld(c, t, 0.006);
    Y.apply(t, c, { lightGain: 1.0 });
    return { exposure: 1.45, ...YT, fadeIn: 0.1 };
  });
  mk('alfombra', 20.6, 22.5, 60, (t, c) => {
    hide(); showHero();
    const g = gait(t, WALK.carpet, 0.72);
    const z = -9.0 - g.dist; Y.placeFig(Y.hero, Y.heroShadow, 0.15, z, PI); walkPose(Y.hero, g.phase, 1, 0);
    look(c, v3(-0.35, 0.16, lerp(-7.2, -8.2, range(t, 20.6, 22.5))), v3(0.2, 0.25, z - 2.5)); handheld(c, t, 0.005);
    Y.apply(t, c, {});
    return { exposure: 1.5, ...YT, fadeIn: 0.08 };
  });
  // las luces zumban... y se encienden hacia él
  mk('luces', 22.5, 30.2, 50, (t, c) => {
    hide();
    if (t < 25.4) {
      Y.dust.visible = true; Y.dust.userData.update(t);
      const a = t * 0.08;
      look(c, v3(0.0, 1.55, -14.2), v3(Math.sin(a) * 0.3, 2.6, -15.9 + Math.cos(a) * 0.2)); setFov(c, 50);
      shake(c, t, 0.0015, 9);
      Y.apply(t, c, { level: (i, p, tt, lv) => (p.corr && Math.abs(p.z + 16.5) < 0.1 ? clamp(flicker(tt * 1.6, 4, 1.5), 0.05, 1.2) : lv) });
      return { exposure: 1.35, ...YT, fadeIn: 0.1, cut: 25.4 };
    }
    const k = ease(range(t, 25.4, 30.2));
    look(c, v3(0.05, 1.6, -20 - 1.2 * k), v3(0, 1.4, -60)); setFov(c, 50); handheld(c, t, 0.006);
    const blackout = t >= 28.15 && t < T.lightsOn;
    const level = (i, p, tt, lv) => {
      if (tt < 28.15) return lv;
      if (!p.corr && Math.abs(p.x) < 7 && p.z < -18 && p.z > -64) {
        if (blackout) return 0.02;
        const on = T.lightsOn + 0.95 * clamp((p.z + 64) / 44, 0, 1);
        return tt < on ? 0.02 : lv * (1 + 0.8 * pulse(tt, on, 10));
      }
      if (!p.corr || p.z > -18 || p.z < -64) return lv;
      if (blackout) return 0.02;
      const on = T.lightsOn + 0.95 * clamp((p.z + 64) / 44, 0, 1);
      return tt < on ? 0.02 : 1.0 + 0.9 * pulse(tt, on, 9);
    };
    Y.apply(t, c, { level, lightGain: 1.0 });
    const fl = pulse(t, T.lightsOn + 0.95, 5);
    shake(c, t, 0.012 * fl, 2);
    return { exposure: 1.4, ...YT, flash: fl * 0.25, aberr: fl * 3, fadeOut: 0.1 };
  });
  // camina durante horas: habitaciones en hilera
  mk('horas', 30.2, 35.2, 52, (t, c) => {
    hide(); showHero();
    const g = gait(t, WALK.hours, 0.72);
    if (t < 32.2) {
      const x = 0.6 - g.dist, z = -25.5 + clamp(0.6 - g.dist, 0, 1) * 0;
      Y.placeFig(Y.hero, Y.heroShadow, x, z, -PI / 2); walkPose(Y.hero, g.phase, 1, 0);
      look(c, v3(1.2, 1.55, -21.6), v3(-1.6, 1.05, -25.5)); setFov(c, 58); handheld(c, t, 0.006);
      Y.apply(t, c, {});
      return { exposure: 1.4, ...YT, fadeIn: 0.12 };
    }
    if (t < 33.8) {
      const x = -1.8 - (g.dist - 2.6);
      Y.placeFig(Y.hero, Y.heroShadow, x, -25.5, -PI / 2); walkPose(Y.hero, g.phase, 1, 0);
      look(c, v3(0.9, 1.3, -25.5), v3(-30, 1.25, -25.5)); setFov(c, 38);
      Y.apply(t, c, { focus: v3(x - 2, 0, -25.5) });
      return { exposure: 1.45, ...YT };
    }
    const x = -14 - (g.dist - 5.0) * 1.0;
    Y.placeFig(Y.hero, Y.heroShadow, x, -25.5, -PI / 2); walkPose(Y.hero, g.phase, 1, 0);
    look(c, v3(-19.6, 1.9, -24.6), v3(x + 0.5, 1.0, -25.6)); setFov(c, 62); handheld(c, t, 0.004);
    Y.apply(t, c, { focus: v3(-17, 0, -25.5) });
    return { exposure: 1.45, ...YT, fadeOut: 0.1 };
  });
  // ni ventanas, ni puertas, solo el zumbido
  mk('nada', 35.2, 40.0, 50, (t, c) => {
    hide();
    if (t < 36.45) {
      const k = range(t, 35.2, 36.45);
      look(c, v3(lerp(-8.6, -10.4, k), 1.5, -25.0), v3(lerp(-8.9, -10.7, k), 1.35, -27)); setFov(c, 52);
      Y.apply(t, c, {});
      return { exposure: 1.45, ...YT, fadeIn: 0.1 };
    }
    if (t < 38.0) {
      showHero(); standPose(Y.hero); Y.placeFig(Y.hero, Y.heroShadow, 0.55, -45, -PI / 2);
      Y.hero.head.rotation.y = 0.5 * Math.sin((t - 36.45) * 3.0) * smooth(range(t, 36.6, 37.0));
      Y.hero.armR.sh.rotation.x = -1.35; Y.hero.armR.el.rotation.x = -0.15;
      const k = range(t, 36.45, 38.0);
      look(c, v3(-0.9, 1.6, lerp(-43.2, -43.6, k)), v3(1.4, 1.4, -45.4)); setFov(c, 50); handheld(c, t, 0.006);
      Y.apply(t, c, {});
      return { exposure: 1.45, ...YT };
    }
    Y.dust.visible = true; Y.dust.userData.update(t * 1.5);
    const a = (t - 38) * 0.15;
    look(c, v3(0.15, 1.7, -45.2), v3(Math.sin(a) * 0.2, 2.6, -46.55)); setFov(c, lerp(52, 36, range(t, 38, 40)));
    const buzz = range(t, 38, 39.6);
    shake(c, t, 0.004 * buzz, 4);
    Y.apply(t, c, { level: (i, p, tt, lv) => (p.corr && Math.abs(p.z + 46.5) < 0.1 ? clamp(flicker(tt * 2.2, 8, 1.6), 0.05, 1.3) : lv) });
    return { exposure: 0.85, ...YT, aberr: buzz * 1.5, fadeOut: 0.06 };
  });
  // pasos que no son suyos
  const heroZ = (t) => {
    if (t < WALK.steps[1]) return -37 - gait(t, WALK.steps, 0.7).dist;
    if (t < WALK.run[0]) return -37 - gait(WALK.steps[1], WALK.steps, 0.7).dist;
    return -37 - gait(WALK.steps[1], WALK.steps, 0.7).dist - gait(t, WALK.run, 1.15).dist;
  };
  const otherZ = (t) => {
    if (t < WALK.run[0]) return heroZ(Math.min(t, WALK.steps[1] + 0.45)) + 10.2 - 0.3 * range(t, WALK.steps[1], WALK.steps[1] + 0.45);
    const k = range(t, WALK.run[0], WALK.run[1]);
    return heroZ(t) + lerp(9.9, 2.4, k * k);
  };
  mk('pasos', 40.0, 44.0, 50, (t, c) => {
    hide(); showHero(); showOther();
    const g = gait(t, WALK.steps, 0.7), z = heroZ(t);
    Y.placeFig(Y.hero, Y.heroShadow, 0.1, z, PI); walkPose(Y.hero, g.phase, 1, 0);
    Y.hero.head.rotation.y = -0.9 * smooth(range(t, 41.8, 42.4)) * (1 - smooth(range(t, 43.3, 43.9)));
    const oz = otherZ(t), og = gait(t, [WALK.steps[0], WALK.steps[1] + 0.45, WALK.steps[2]], 0.7);
    Y.placeFig(Y.other, Y.otherShadow, -0.1, oz, PI); walkPose(Y.other, og.phase, 1, 0);
    const reveal = t > 42.55 && t < 43.7;
    setEyes(Y.other, reveal ? 0.9 : 0);
    look(c, v3(-0.2, 1.62, z - 2.3), v3(0.1, 1.45, z + 4)); setFov(c, 46); handheld(c, t, 0.01);
    const level = (i, p, tt, lv) => {
      if (!p.corr) return lv;
      if (p.z > oz - 1.5 && p.z < oz + 4) return reveal ? clamp(flicker(tt * 2, 21, 1.6), 0.05, 1.2) * 1.1 : 0.03;
      return lv;
    };
    Y.apply(t, c, { level });
    const st = pulse(t, 42.64, 4);
    return { exposure: 1.4, ...YT, aberr: st * 3, flash: st * 0.12, fadeIn: 0.1 };
  });
  mk('ritmo', 44.0, 48.5, 46, (t, c) => {
    hide(); showHero(); showOther();
    const g = gait(t, WALK.steps, 0.7), z = heroZ(t);
    Y.placeFig(Y.hero, Y.heroShadow, 0.1, z, PI); walkPose(Y.hero, g.phase, g.moving ? 1 : 0, 0);
    const oz = otherZ(t), og = gait(t, [WALK.steps[0], WALK.steps[1] + 0.45, WALK.steps[2]], 0.7);
    Y.placeFig(Y.other, Y.otherShadow, -0.1, oz, PI); walkPose(Y.other, og.phase, og.moving ? 1 : 0, 0);
    if (t < 46.9) {
      look(c, v3(0.45, 1.55, z - 2.6), v3(-0.1, 1.4, z + 6)); setFov(c, 44); handheld(c, t, 0.008);
      setEyes(Y.other, 0.35);
      Y.apply(t, c, { level: (i, p, tt, lv) => (p.corr && p.z > oz - 1 && p.z < oz + 2 ? 0.5 * lv : lv) });
      return { exposure: 1.4, ...YT, fadeIn: 0.08 };
    }
    // él se para... y el otro también: plano largo sobre su hombro
    Y.hero.head.rotation.y = -0.7;
    const k = ease(range(t, 46.9, 48.5));
    look(c, v3(-0.35, 1.62, z - 0.9 + 0.3 * k), v3(-0.1, 1.55, oz)); setFov(c, lerp(24, 15, k));
    setEyes(Y.other, smooth(range(t, T.stop1 - 0.05, T.stop1 + 0.15)));
    const st = pulse(t, T.stop1, 3);
    Y.apply(t, c, { level: (i, p, tt, lv) => (p.corr && Math.abs(p.z - (oz - 0.5)) < 1.6 ? clamp(flicker(tt * 1.5, 13, 1.3), 0.1, 1.1) : lv) });
    return { exposure: 1.45, ...YT, aberr: st * 2.5, flash: st * 0.08, fadeOut: 0.05 };
  });
  mk('carrera', 48.5, 51.5, 55, (t, c) => {
    hide(); showHero(); showOther();
    const g = gait(t, WALK.run, 1.15), z = heroZ(t);
    Y.placeFig(Y.hero, Y.heroShadow, 0.1 + 0.1 * Math.sin(g.phase), z, PI); walkPose(Y.hero, g.phase, 1, 1);
    const oz = otherZ(t);
    Y.placeFig(Y.other, Y.otherShadow, -0.15, oz, PI); walkPose(Y.other, g.phase * 1.08 + 1, 1, 1);
    setEyes(Y.other, 0.9);
    const corr = t >= 50.14 && t < 50.62;
    if (corr) {
      look(c, v3(0.1, 1.5, z + 0.6), v3(-0.15, 1.5, oz)); setFov(c, 62);
      Y.other.root.position.z = z + 0.6 + 1.3 - 1.0 * range(t, 50.14, 50.62); Y.otherShadow.position.z = Y.other.root.position.z;
    } else {
      look(c, v3(0.25, 1.55, z - 2.4), v3(0, 1.35, z + 4)); setFov(c, 58);
    }
    shake(c, t, corr ? 0.07 : 0.035, 6);
    const lv = (i, p, tt, l) => (p.corr ? clamp(flicker(tt * 3, p.seed, 1.8), 0.03, 1.3) : l);
    Y.apply(t, c, { level: lv });
    const gl = corr ? 1 : 0.25 + 0.75 * pulse(t, 49.9, 3) + range(t, 51.15, 51.5);
    return { exposure: 1.4, ...YT, glitch: gl, aberr: 2 + gl * 3, flash: corr ? 0.15 : 0, fadeIn: 0.05 };
  });
  // la puerta de SALIDA
  mk('puerta', 51.5, 57.9, 45, (t, c) => {
    hide(); Y.hinge.rotation.y = 0; Y.lever.rotation.z = 0;
    const sf = t > T.sign - 0.3 ? clamp(flicker(t * 2.2, 3, 1.3), 0.15, 1.2) : 1;
    Y.signM.color.setScalar(sf); Y.signGlow.material.opacity = 0.7 * sf; Y.signLight.intensity = 2.5 * sf;
    if (t < 55.9) {
      showHero(); const g = gait(t, WALK.door, 0.62), z = -88.2 - g.dist;
      Y.placeFig(Y.hero, Y.heroShadow, 0.05, z, PI); walkPose(Y.hero, g.phase, g.moving ? 0.8 : 0, 0);
      const k = ease(range(t, 51.5, 55.9));
      look(c, v3(0.35, 1.62, lerp(-85.6, -88.6, k)), v3(0, 1.45, -99)); setFov(c, lerp(46, 38, k)); handheld(c, t, 0.008);
      Y.apply(t, c, { level: (i, p, tt, lv) => (p.corr && p.z < -80 && p.z > -91 && p.z < -84 ? 0.04 : lv) });
      const see = pulse(t, T.door, 3);
      return { exposure: 1.35, ...YT, aberr: see * 2, fadeIn: 0.1 };
    }
    const k = ease(range(t, 55.9, 57.9));
    look(c, v3(0.05, 2.05, lerp(-97.2, -97.9, k)), v3(0, 2.38, -98.9)); setFov(c, 42); shake(c, t, 0.002, 8);
    Y.apply(t, c, {});
    const hit = pulse(t, T.sign, 5);
    return { exposure: 1.3, ...YT, aberr: hit * 3, flash: hit * 0.1, fadeOut: 0.08 };
  });
  mk('manos', 57.9, 60.27, 45, (t, c) => {
    hide(); Y.handRig.visible = true;
    const press = smooth(range(t, 58.7, 59.0));
    Y.lever.rotation.z = 0.55 * press;
    const open = ease(range(t, T.open, 60.27));
    Y.hinge.rotation.y = -1.1 * open;
    const tr = 0.006 * (1 - press * 0.6);
    const lp = new THREE.Vector3(0.3, 1.0 - 0.05 * press, -98.79);
    Y.handRig.position.set(lp.x + noise1(t * 30, 1) * tr, lp.y + noise1(t * 33, 2) * tr + 0.015, lp.z + noise1(t * 27, 3) * tr * 0.5);
    Y.handRig.rotation.set(0.2 + 0.45 * press, -0.5, 0);
    if (open > 0) { Y.handRig.position.z -= 0.5 * open; Y.handRig.position.x += 0.3 * open; }
    look(c, v3(lerp(0.95, 0.4, open), 1.36, lerp(-97.65, -97.9, open)), v3(lerp(0.2, -0.15, open), 1.05, -98.9)); setFov(c, lerp(50, 58, open)); handheld(c, t, 0.004);
    Y.apply(t, c, {});
    return { exposure: 1.35, ...YT, fadeIn: 0.06, fadeOut: 0.25, aberr: 0.6 };
  });
  return shots;
}

function room(R) {
  const shots = [];
  const mk = (name, start, end, fov, fn) => { const c = cam(fov); shots.push({ name, start, end, scene: R.scene, camera: c, update: (t) => fn(t, c) }); };
  const S = R.sleeper;
  const lying = (t) => {
    S.root.rotation.set(-PI / 2, 0, 0); S.root.position.set(0, 0.66, -0.2); S.spine.rotation.set(0, 0, 0); S.neckG.rotation.set(0, 0, 0);
    for (const l of [S.legL, S.legR]) { l.hp.rotation.set(0, 0, 0); l.kn.rotation.set(0, 0, 0); }
    S.armL.sh.rotation.set(0, 0, 0.05); S.armR.sh.rotation.set(0, 0, -0.05);
    S.spine.position.y = 0.004 * Math.sin(t * 1.4); // respiración
    R.blanket.position.y = 0.68 + 0.006 * Math.sin(t * 1.4); R.blanket.scale.set(1, 1, 1); R.blanket.position.z = -0.85;
  };
  const base = (t, extra = {}) => {
    R.dust.userData.update(t);
    R.hinge.rotation.y = -1.6; R.finPanelM.color.setScalar(0.12); R.finLight.intensity = 0; R.wallM.color.set(0x9aa6c4);
    R.hero.root.visible = R.heroSh.visible = false; R.mouth.scale.y = 0.08; setEyes(S, 0); S.head.rotation.set(0, 0, 0);
    R.yLight.intensity = 12 * (1 + 0.05 * noise1(t * 20, 2));
    return { exposure: 2.1, tint: [0.9, 0.95, 1.1], desat: 0.22, ...extra };
  };
  mk('habitacion', 60.27, 63.85, 52, (t, c) => {
    lying(t); const p = base(t, { fadeIn: 0.2 });
    if (t < 62.1) {
      const k = ease(range(t, 60.27, 62.1));
      look(c, v3(lerp(1.05, 0.95, k), 1.6, lerp(2.9, 2.0, k)), v3(-0.1, 0.6, -1.3)); handheld(c, t, 0.006);
      return p;
    }
    const k = ease(range(t, 62.1, 63.85));
    look(c, v3(0.75, 1.42, lerp(0.95, 0.6, k)), v3(0, 0.65, -1.4)); setFov(c, 48); handheld(c, t, 0.005);
    return p;
  });
  mk('durmiendo', 63.85, 67.25, 46, (t, c) => {
    lying(t); const p = base(t);
    S.head.rotation.set(0, -0.35, 0);
    const k = ease(range(t, 63.85, 67.25));
    look(c, v3(lerp(1.25, 0.7, k), lerp(1.55, 1.3, k), lerp(0.0, -1.2, k)), v3(0, 0.76, -1.85)); handheld(c, t, 0.005);
    return p;
  });
  mk('eraEl', 67.25, 68.75, 40, (t, c) => {
    lying(t); const p = base(t);
    S.head.rotation.set(0, -0.35, 0);
    const hit = pulse(t, T.him, 5);
    look(c, v3(0.32, 1.5, -1.2), v3(0, 0.76, -1.86)); setFov(c, lerp(44, 30, smooth(range(t, T.him, T.him + 0.2))));
    shake(c, t, 0.01 * hit, 4);
    return { ...p, flash: hit * 0.25, aberr: hit * 4, exposure: 1.95 };
  });
  mk('ojos', 68.75, 74.05, 34, (t, c) => {
    lying(t); const p = base(t);
    const turn = smooth(range(t, 71.4, 73.2));
    S.head.rotation.set(0, lerp(-0.35, 0.25, turn), 0);
    const op = smooth(range(t, T.eyes, T.eyes + 0.18));
    setEyes(S, op);
    const k = ease(range(t, 68.75, 74.05));
    look(c, v3(lerp(0.14, 0.24, turn), lerp(1.18, 1.08, k), lerp(-1.55, -1.62, k)), v3(0, 0.79, -1.86)); handheld(c, t, 0.003);
    const hit = pulse(t, T.eyes, 4);
    shake(c, t, 0.006 * hit, 3);
    return { ...p, flash: hit * 0.15, aberr: hit * 3, exposure: 1.9, vig: 1.25 };
  });
  mk('voz', 74.05, 79.45, 40, (t, c) => {
    lying(t); const p = base(t);
    // sentado en la cama, mirando hacia la puerta
    S.spine.rotation.x = 1.42; S.neckG.rotation.x = 0.12; R.blanket.scale.set(1, 1, 0.62); R.blanket.position.z = -0.45;
    S.armL.sh.rotation.set(-1.0, 0, 0.25); S.armR.sh.rotation.set(-1.0, 0, -0.25);
    setEyes(S, 1);
    const v = venv(t);
    R.mouth.scale.y = 0.15 + 1.1 * v;
    if (t < 76.15 || t >= 78.25) {
      const close = t >= 78.25;
      const k = ease(range(t, close ? 78.25 : 74.05, close ? 79.45 : 76.15));
      S.head.rotation.set(0, 0, 0.12 * Math.sin(t * 0.8));
      const fp = v3(0, 1.36, -0.98);
      if (close) look(c, v3(0.06, 1.36, lerp(-0.25, -0.55, k)), fp);
      else look(c, v3(0.55, 1.55, lerp(1.25, 0.6, k)), fp);
      setFov(c, close ? 38 : 40); handheld(c, t, 0.004);
      if (close) shake(c, t, 0.002 + 0.01 * v, 5);
      return { ...p, exposure: 1.9, tint: [0.98, 0.9, 1.05], aberr: 0.6 + 2.5 * v, vig: 1.3 };
    }
    // contraplano: el protagonista en la puerta, a contraluz
    R.hero.root.visible = R.heroSh.visible = true; standPose(R.hero); R.hero.armL.sh.rotation.x = -0.1;
    const k = ease(range(t, 76.15, 78.25));
    look(c, v3(-0.35, 1.48, lerp(-1.7, -1.4, k)), v3(1.05, 1.45, 2.75)); setFov(c, 44); handheld(c, t, 0.004);
    return { ...p, exposure: 1.8 };
  });
  mk('final', 79.45, 82.5, 46, (t, c) => {
    lying(t); const p = base(t);
    if (t < 80.3) {
      S.root.visible = true; S.spine.rotation.x = 1.42; R.blanket.scale.set(1, 1, 0.62); R.blanket.position.z = -0.45; setEyes(S, 1);
      R.hero.root.visible = R.heroSh.visible = true; standPose(R.hero);
      const yank = ease(range(t, T.slam - 0.05, T.slam + 0.18));
      R.hero.root.position.set(1.05, 0, 2.75 + 3.5 * yank); R.hero.spine.rotation.x = 0.5 * yank; R.heroSh.position.z = R.hero.root.position.z;
      R.hinge.rotation.y = lerp(-1.6, 0, ease(range(t, T.slam + 0.05, T.slam + 0.2)));
      const on = t > T.slam + 0.3 ? clamp(flicker(t * 3, 9, 1.6), 0, 1.2) : 0;
      R.finPanelM.color.setRGB(0.12 + on, 0.12 + on * 0.94, 0.1 + on * 0.6); R.finLight.intensity = 14 * on; R.wallM.color.lerpColors(new THREE.Color(0x9aa6c4), new THREE.Color(0xd8c070), Math.min(1, on));
      look(c, v3(-0.5, 1.45, -1.3), v3(1.0, 1.35, 2.5)); setFov(c, 46);
      const hit = pulse(t, T.slam + 0.15, 5); shake(c, t, 0.04 * hit, 9);
      return { ...p, exposure: 1.8 + on * 0.2, flash: hit * 0.4, aberr: hit * 5, tint: [0.95 + on * 0.15, 0.95, 1.1 - on * 0.3] };
    }
    // susto final: la cara se abalanza hacia la cámara
    S.spine.rotation.x = 1.42; R.blanket.scale.set(1, 1, 0.62); R.blanket.position.z = -0.45; setEyes(S, 1); R.mouth.scale.y = 1.6;
    R.finPanelM.color.setRGB(1, 0.94, 0.6); R.finLight.intensity = 14; R.wallM.color.set(0xd8c070);
    const k = ease(range(t, 80.3, 80.75));
    look(c, v3(0, 1.38, lerp(0.6, -0.72, k)), v3(0, 1.36, -0.98)); setFov(c, 50);
    shake(c, t, 0.03, 11);
    return { ...p, exposure: 2.0, tint: [1.25, 0.85, 0.8], flash: 0.15 * pulse(t, 80.3, 8), aberr: 5, glitch: 0.6, hardEnd: 80.85 };
  });
  return shots;
}

export function buildAllShots() {
  const O = buildOffice(), Y = buildMaze(), R = buildRoom();
  const all = [...office(O).filter((x) => x.name !== 'oficinaIntro'), ...maze(Y), ...room(R)];
  return all.sort((a, b) => a.start - b.start);
}
