// KIT DE ESCENARIOS Y AYUDAS DE CÁMARA, reutilizable entre historias.
// Importa desde una historia:  import { buildBedroom, look, shake, ... } from '/motor/src/kit.js';
import * as THREE from 'three';
import {
  rng, clamp, lerp, smooth, ease, range, v3, vlerp, knockEnv, noise1, flicker,
  canvasTex, wallpaperTex, woodTex, plasterTex, concreteTex, cardboardTex, radialSprite, cloudTex, stripesAlpha, grain, drips,
  M, makeFigure, walkPose, poseSitting, poseHoldingBox, box, rbox, makeBulb, makeClock, makePhone, makeDust,
} from './builders.js';
const FPS = 30;

export const ASPECT = 1080 / 1920;
export const PI = Math.PI;
export const cam = (fov = 50, near = 0.02, far = 200) => new THREE.PerspectiveCamera(fov, ASPECT, near, far);

// Envolvente de la voz (0..1 por fotograma; la rellena main.js). Sirve para mover bocas al ritmo de la narración.
export const VOICE = { env: [] };
export const venv = (t) => VOICE.env[clamp(Math.round(t * FPS), 0, Math.max(0, VOICE.env.length - 1))] || 0;

export function plane(w, h, mat, tile = 1.2) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * h / tile);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}
export function look(c, p, tg) { c.position.copy(p); c.lookAt(tg); }
export function shake(c, t, amp, seed = 1) {
  if (amp <= 0) return;
  c.position.x += noise1(t * 40, seed) * amp; c.position.y += noise1(t * 43, seed + 2) * amp;
  c.rotation.z += noise1(t * 37, seed + 4) * amp * 0.6;
}
export function handheld(c, t, amp = 0.006) {
  c.position.x += noise1(t * 0.7, 31) * amp; c.position.y += noise1(t * 0.6, 37) * amp;
  c.rotation.z += noise1(t * 0.5, 41) * amp * 0.5;
}
export function setFov(c, f) { if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); } }
export const pulse = (t, at, decay = 6) => (t >= at ? Math.exp(-(t - at) * decay) : 0);

// Paso del protagonista: fase y distancia recorrida en un tramo
export function gait(t, [t0, t1, rate], stride) {
  const tt = clamp(t, t0, t1) - t0;
  return { phase: PI * tt * rate, dist: tt * rate * stride, moving: t >= t0 && t < t1 };
}

// ---------- texturas propias ----------
export function wrapBlots(g, w, h, n, r, col, maxA, minR = 15, maxR = 0.22) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, rad = minR + r() * w * maxR, a = 0.06 + r() * maxA;
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
      gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(0.7, `rgba(${col},${a * 0.5})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
    }
  }
}
export function yellowWallTex(seed = 71) {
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
export function carpetTex(seed = 72, base = '#8c7a3f', dark = '52,40,14', light = '170,150,90') {
  const r = rng(seed);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? dark : light},${0.1 + r() * 0.15})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    wrapBlots(g, w, h, 9, r, dark, 0.5, 20, 0.2);
    grain(g, w, h, 22, r);
  });
}
export function ceilTex(seed = 73, base = '#d4c99c', line = '#8c8260') {
  const r = rng(seed);
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(60,50,30,${0.15 + r() * 0.25})`; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
    wrapBlots(g, w, h, 3, r, '120,90,40', 0.25, 8, 0.15);
    g.fillStyle = line; for (const p of [0, w / 2]) { g.fillRect(p - 1, 0, 3, h); g.fillRect(0, p - 1, w, 3); }
    grain(g, w, h, 16, r);
  });
}
export function panelTex() {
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
export function screenTex(seed) {
  const r = rng(seed);
  return canvasTex(256, 160, (g, w, h) => {
    g.fillStyle = '#9fc4ff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d8e8ff'; g.fillRect(0, 0, w, 14);
    for (let y = 24; y < h - 8; y += 9) { g.fillStyle = `rgba(30,60,110,${0.35 + r() * 0.4})`; g.fillRect(12, y, 30 + r() * (w - 60), 4); }
  });
}
export function exitSignTex() {
  return canvasTex(512, 180, (g, w, h) => {
    g.fillStyle = '#0a7a2c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d6ffe0'; g.font = '900 120px Montserrat'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('SALIDA', w / 2, h / 2 + 6);
  });
}

// Paredes rectas fusionadas en una sola geometría (UV en metros reales)
export function wallGeometry(segs, H, th, US = 5.2) {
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

export function makeHero(scene, opts = {}) {
  const f = makeFigure({ male: true, gown: 0x8e9db4, skin: 0xcbb8a6, hair: 0x1a120c, pants: 0x2b2d33, ...opts });
  scene.add(f.root);
  return f;
}
export function eyeGlow(fig, size = 0.22, color = 'rgba(255,255,255,1)') {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite(color), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
  s.scale.set(size, size * 0.5, 1); s.position.z = 0.03; fig.eyes.add(s); fig.eyeSprite = s;
  return s;
}
export function setEyes(fig, a) { fig.eyeM.opacity = a; if (fig.eyeSprite) fig.eyeSprite.material.opacity = a * 0.6; }
export function blobShadow(scene, size = 0.9, op = 0.55) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: radialSprite('rgba(0,0,0,1)', 'rgba(0,0,0,0)'), transparent: true, opacity: op, depthWrite: false }));
  m.rotation.x = -PI / 2; m.position.y = 0.006; m.renderOrder = 1; scene.add(m); return m;
}
export function standPose(f) {
  for (const l of [f.legL, f.legR]) { l.hp.rotation.set(0, 0, 0); l.kn.rotation.set(0, 0, 0); }
  f.armL.sh.rotation.set(0, 0, 0.08); f.armR.sh.rotation.set(0, 0, -0.08); f.armL.el.rotation.set(-0.12, 0, 0); f.armR.el.rotation.set(-0.12, 0, 0);
  f.hips.position.y = 0.92; f.spine.rotation.set(0, 0, 0); f.neckG.rotation.set(0, 0, 0); f.head.rotation.set(0, 0, 0);
}

// =====================================================================
// LAS SALAS AMARILLAS
// =====================================================================
export function buildMaze() {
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
export function buildOffice() {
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
export function buildRoom() {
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
  const pillowM = M.std({ color: 0xe6e2d8 });
  const pillow = rbox(0.75, 0.13, 0.42, 0.06, pillowM); pillow.position.set(0, 0.62, -1.95); scene.add(pillow);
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
  return { scene, sleeper, mouth, blanket, pillow, pillowM, lamp, shade, hinge, hero, heroSh, moon, hemi, yLight, finPanelM, finLight, wallM, dust };
}

export function makeRoom({ w, d, h, wallMat, floorMat, ceilMat, skip = {} }) {
  const g = new THREE.Group(); const walls = {};
  const add = (k, mesh) => { walls[k] = mesh; g.add(mesh); };
  if (!skip.back) { const m = plane(w, h, wallMat); m.position.set(0, h / 2, -d / 2); add('back', m); }
  if (!skip.front) { const m = plane(w, h, wallMat); m.position.set(0, h / 2, d / 2); m.rotation.y = Math.PI; add('front', m); }
  if (!skip.left) { const m = plane(d, h, wallMat); m.position.set(-w / 2, h / 2, 0); m.rotation.y = Math.PI / 2; add('left', m); }
  if (!skip.right) { const m = plane(d, h, wallMat); m.position.set(w / 2, h / 2, 0); m.rotation.y = -Math.PI / 2; add('right', m); }
  const f = plane(w, d, floorMat); f.rotation.x = -Math.PI / 2; add('floor', f);
  const c = plane(w, d, ceilMat); c.rotation.x = Math.PI / 2; c.position.y = h; add('ceil', c);
  return { group: g, walls };
}
// =====================================================================
// PASILLO del edificio (intro y vecinos)
// =====================================================================
export function buildCorridor() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x010101);
  scene.fog = new THREE.FogExp2(0x020202, 0.1);
  const W = 2.2, H = 2.7, Z0 = 2, Z1 = -15;
  const wallM = M.std({ map: wallpaperTex(21, [1, 1]), color: 0xb8a890 });
  const floorM = M.std({ map: woodTex(22, [1, 1]), roughness: 0.6 });
  const ceilM = M.std({ map: plasterTex(23, [1, 1]) });
  const doorM = M.std({ color: 0x3a2618, roughness: 0.7 });
  const frameM = M.std({ color: 0x24170e });
  const L = Z0 - Z1, zc = (Z0 + Z1) / 2;
  const floor = plane(W, L, floorM); floor.rotation.x = -Math.PI / 2; floor.position.z = zc; scene.add(floor);
  const ceil = plane(W, L, ceilM); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, zc); scene.add(ceil);
  const end = plane(W, H, wallM); end.position.set(0, H / 2, Z1); scene.add(end);
  const back = plane(W, H, wallM); back.position.set(0, H / 2, Z0); back.rotation.y = Math.PI; scene.add(back);

  const doorSpecs = [
    { s: -1, z: -2.5 }, { s: 1, z: -5.5 }, { s: -1, z: -8.5 }, { s: 1, z: -11.5 },
  ];
  const doors = [];
  for (const s of [-1, 1]) {
    const ds = doorSpecs.filter((d) => d.s === s).map((d) => d.z).sort((a, b) => b - a);
    let zTop = Z0;
    const segs = [];
    for (const dz of ds) { segs.push([zTop, dz + 0.45]); zTop = dz - 0.45; }
    segs.push([zTop, Z1]);
    for (const [a, b] of segs) {
      const len = a - b; const m = plane(len, H, wallM);
      m.position.set(s * W / 2, H / 2, (a + b) / 2); m.rotation.y = -s * Math.PI / 2; scene.add(m);
    }
    for (const dz of ds) {
      const lin = plane(0.9, H - 2.1, wallM); lin.position.set(s * W / 2, 2.1 + (H - 2.1) / 2, dz); lin.rotation.y = -s * Math.PI / 2; scene.add(lin);
      // marco
      const fx = s * (W / 2 - 0.02);
      const f1 = box(0.06, 2.16, 0.08, frameM); f1.position.set(fx, 1.08, dz + 0.48); scene.add(f1);
      const f2 = f1.clone(); f2.position.z = dz - 0.48; scene.add(f2);
      const f3 = box(0.06, 0.08, 1.04, frameM); f3.position.set(fx, 2.14, dz); scene.add(f3);
      // habitación vecina, oscura
      const roomM = M.std({ color: 0x2b2520, side: THREE.BackSide });
      const room = new THREE.Mesh(new THREE.BoxGeometry(2.0, H, 2.0), roomM); room.position.set(s * (W / 2 + 1.0), H / 2, dz); room.receiveShadow = true; scene.add(room);
      const warm = new THREE.PointLight(0xff9a50, 0, 4, 2); warm.position.set(s * (W / 2 + 1.4), 1.9, dz - 0.4); scene.add(warm);
      // hoja de la puerta
      const pivot = new THREE.Group(); pivot.position.set(s * W / 2, 0, dz + 0.45); scene.add(pivot);
      const leaf = box(0.05, 2.08, 0.88, doorM); leaf.position.set(s * 0.025, 1.04, -0.44); pivot.add(leaf);
      for (const py of [0.55, 1.45]) { const pn = box(0.02, 0.6, 0.6, frameM); pn.position.set(-s * 0.02, py, -0.44); pivot.add(pn); }
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), M.std({ color: 0x8a7040, metalness: 0.8, roughness: 0.35 }));
      knob.position.set(-s * 0.05, 1.0, -0.8); pivot.add(knob);
      // vecino asomado
      const fig = makeFigure({ gown: 0x2a2724, skin: 0xb9a798, hair: s < 0 ? 0x6e6a64 : 0x1a1512 });
      fig.root.position.set(s * (W / 2 + 0.6), 0, dz - 0.42);
      fig.root.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2;
      fig.root.visible = false; scene.add(fig.root);
      doors.push({ s, z: dz, pivot, warm, fig });
    }
  }
  const bulbs = [];
  for (const bz of [-1.5, -7.5, -13]) {
    const b = makeBulb(0.55); b.group.position.set(0, H, bz); scene.add(b.group);
    const l = new THREE.PointLight(0xffc888, 3, 9, 1.6); l.position.set(0, H - 0.65, bz); scene.add(l);
    bulbs.push({ b, l });
  }
  bulbs[0].l.castShadow = true; bulbs[0].l.shadow.mapSize.set(512, 512); bulbs[0].l.shadow.bias = -0.002;
  scene.add(new THREE.HemisphereLight(0x4a5868, 0x100c08, 0.35));
  const dust = makeDust(220, 0.025, v3(0, 1.4, -4), v3(2, 2.6, 10), 5, 0xffe0b0, 0.35); scene.add(dust);
  return { scene, doors, bulbs, dust };
}
// =====================================================================
// DORMITORIO (golpes, vigilia, armario) + su exterior en el vacío
// =====================================================================
export function buildBedroom() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x05070c, 0.05);
  const W = 6, D = 6, H = 2.8;
  const wallM = M.std({ map: wallpaperTex(61, [1, 1]), color: 0xb7b09a });
  const room = makeRoom({ w: W, d: D, h: H, wallMat: wallM, floorMat: M.std({ map: woodTex(62, [1, 1]), roughness: 0.6 }), ceilMat: M.std({ map: plasterTex(63, [1, 1]) }), skip: { back: true, right: true } });
  scene.add(room.group);
  // pared de los golpes (segmentada para poder deformarla)
  const kg = new THREE.PlaneGeometry(W, H, 96, 48);
  { const uv = kg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W / 1.2, uv.getY(i) * H / 1.2); }
  const kWall = new THREE.Mesh(kg, wallM); kWall.position.set(0, H / 2, -D / 2); kWall.receiveShadow = true; scene.add(kWall);
  const kBase = kg.attributes.position.array.slice();
  const BULGE = { x: -0.55, y: 1.2 };
  function bulge(amount) {
    const a = kg.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      const dx = kBase[i] - BULGE.x, dy = kBase[i + 1] - (BULGE.y - H / 2);
      a[i + 2] = amount * 0.17 * Math.exp(-(dx * dx + dy * dy) / (2 * 0.16 * 0.16));
    }
    kg.attributes.position.needsUpdate = true; kg.computeVertexNormals();
  }
  // pared derecha con hueco de ventana
  const wz0 = -1.8, wz1 = -0.6, wy0 = 0.95, wy1 = 2.15;
  const rw = (len, h, zc, yc) => { const m = plane(len, h, wallM); m.position.set(W / 2, yc, zc); m.rotation.y = -Math.PI / 2; m.castShadow = true; scene.add(m); return m; };
  rw(wz0 + D / 2, H, (-D / 2 + wz0) / 2, H / 2);
  rw(D / 2 - wz1, H, (wz1 + D / 2) / 2, H / 2);
  rw(wz1 - wz0, wy0, (wz0 + wz1) / 2, wy0 / 2);
  rw(wz1 - wz0, H - wy1, (wz0 + wz1) / 2, (H + wy1) / 2);
  const wf = M.std({ color: 0xd8d2c2 });
  for (const [w, h, d, y, z] of [[0.12, 0.06, 1.3, wy0, (wz0 + wz1) / 2], [0.12, 0.06, 1.3, wy1, (wz0 + wz1) / 2], [0.12, 1.26, 0.06, (wy0 + wy1) / 2, wz0], [0.12, 1.26, 0.06, (wy0 + wy1) / 2, wz1]]) {
    const b = box(w, h, d, wf); b.position.set(W / 2 - 0.03, y, z); scene.add(b);
  }
  const slatM = M.std({ color: 0xcfc8b4 });
  for (let i = 0; i < 14; i++) { const s = box(0.03, 0.012, 1.18, slatM); s.position.set(W / 2 - 0.08, wy0 + 0.06 + i * 0.081, (wz0 + wz1) / 2); s.rotation.z = 0.55; scene.add(s); }
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshBasicMaterial({
    map: canvasTex(256, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1a2a4a'); gr.addColorStop(1, '#0a0f1a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#05070b'; const r = rng(64); let x = 0; while (x < w) { const bw = 20 + r() * 50, bh = 60 + r() * 120; g.fillRect(x, h - bh, bw, bh); x += bw; }
    }),
  }));
  sky.position.set(W / 2 + 1.5, 1.6, (wz0 + wz1) / 2); sky.rotation.y = -Math.PI / 2; scene.add(sky);
  // luz de luna a través de la persiana
  const moon = new THREE.SpotLight(0x9fb6ff, 70, 20, 0.25, 0.45, 1.2);
  moon.position.set(7.4, 2.4, 0.55); moon.target.position.set(-1.0, 0.85, -2.9);
  moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.01;
  scene.add(moon, moon.target);
  // haz volumétrico falso
  const wc = v3(W / 2, (wy0 + wy1) / 2, (wz0 + wz1) / 2), tgt = v3(-1.0, 0.85, -2.9);
  const len = wc.distanceTo(tgt);
  const shaftG = new THREE.BoxGeometry(1.15, 1.15, len); shaftG.translate(0, 0, len / 2);
  const shaft = new THREE.Mesh(shaftG, new THREE.MeshBasicMaterial({ color: 0x8aa0d8, alphaMap: stripesAlpha(12), transparent: true, opacity: 0.03, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  shaft.position.copy(wc); shaft.lookAt(tgt); scene.add(shaft);
  const amb = new THREE.HemisphereLight(0x3a4c74, 0x0a0a0c, 0.7); scene.add(amb);
  const fill = new THREE.PointLight(0x6a7cb0, 3.5, 9, 1.4); fill.position.set(0.6, 2.5, 0.8); scene.add(fill);
  const wfill = new THREE.SpotLight(0x8094c8, 16, 7, 0.45, 0.7, 1.2); wfill.castShadow = true; wfill.shadow.mapSize.set(512, 512); wfill.position.set(0.2, 2.6, 0.6); wfill.target.position.set(1.95, 1.1, -2.4); scene.add(wfill, wfill.target);
  // cama
  const woodD = M.std({ color: 0x2a1a10, roughness: 0.6 });
  const bed = new THREE.Group(); scene.add(bed);
  const base = box(2.05, 0.32, 1.55, woodD); base.position.set(-1.98, 0.2, -2.0); bed.add(base);
  const mat = rbox(1.95, 0.22, 1.45, 0.06, M.std({ color: 0xd8d2c4 })); mat.position.set(-1.98, 0.47, -2.0); bed.add(mat);
  const hb = box(0.08, 1.05, 1.62, woodD); hb.position.set(-2.96, 0.72, -2.0); bed.add(hb);
  const pillow = rbox(0.38, 0.13, 0.95, 0.06, M.std({ color: 0xe6e0d4 })); pillow.position.set(-2.66, 0.64, -2.0); bed.add(pillow);
  const blanketM = M.std({ color: 0x55606e, roughness: 1 });
  const blanket = rbox(1.5, 0.1, 1.55, 0.05, blanketM); blanket.position.set(-1.66, 0.6, -2.0); bed.add(blanket);
  const bodyBump = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.1, 6, 12), blanketM); bodyBump.rotation.z = Math.PI / 2; bodyBump.scale.set(1, 1, 0.75); bodyBump.position.set(-1.75, 0.66, -2.05); bodyBump.castShadow = true; bed.add(bodyBump);
  // cabeza en la almohada (cuando está acostada)
  const sl = makeFigure(); const sHead = sl.head; sHead.removeFromParent();
  const sleeperRoot = new THREE.Group(); sleeperRoot.add(sHead); scene.add(sleeperRoot);
  sHead.position.set(-2.6, 0.77, -2.0); sHead.rotation.set(-Math.PI / 2, Math.PI / 2, 0, 'YXZ');
  const sleeper = { root: sleeperRoot, head: sHead };
  // mujer sentada (vigilia)
  const sitter = makeFigure(); poseSitting(sitter); sitter.root.position.set(-2.52, -0.31, -2.0); sitter.root.rotation.y = Math.PI / 2; scene.add(sitter.root);
  // mesilla, reloj, móvil, lámpara
  const ns = box(0.5, 0.58, 0.46, woodD); ns.position.set(-2.72, 0.29, -0.85); scene.add(ns);
  const drawer = box(0.01, 0.16, 0.36, M.std({ color: 0x1c120b })); drawer.position.set(-2.465, 0.43, -0.85); scene.add(drawer);
  const clock = makeClock(); clock.group.position.set(-2.8, 0.665, -0.72); clock.group.rotation.y = 0.85; clock.group.rotation.x = -0.12; scene.add(clock.group);
  const phone = makePhone(); phone.group.position.set(-2.62, 0.585, -0.98); phone.group.rotation.set(-Math.PI / 2, 0, 0.5); scene.add(phone.group);
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.25, 12), M.std({ color: 0x3a3028 })); lampBase.position.set(-2.82, 0.705, -1.0); scene.add(lampBase);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 0.18, 16, 1, true), M.std({ color: 0x8a7a60, side: THREE.DoubleSide })); shade.position.set(-2.82, 0.88, -1.0); scene.add(shade);
  // cuadro torcido
  const pf = box(0.55, 0.7, 0.04, woodD); pf.position.set(0.55, 1.7, -2.97); pf.rotation.z = -0.08; scene.add(pf);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.6), M.std({ map: canvasTex(128, 160, (g, w, h) => { g.fillStyle = '#1f2420'; g.fillRect(0, 0, w, h); g.fillStyle = '#121512'; g.fillRect(0, h * 0.6, w, h); g.fillStyle = '#3a3a30'; g.beginPath(); g.arc(w * 0.7, h * 0.25, 10, 0, 7); g.fill(); g.fillStyle = '#0a0b0a'; g.fillRect(w * 0.45, h * 0.45, 8, 30); }) }));
  pic.position.set(0.55, 1.7, -2.948); pic.rotation.z = -0.08; scene.add(pic);
  // armario
  const wardrobe = new THREE.Group(); scene.add(wardrobe);
  const AX = 1.95, AW = 1.3, AH = 2.25, AD = 0.6, AZ = -D / 2 + AD; // frente en z=-2.4
  const inner = M.std({ color: 0x050403, roughness: 1 });
  const wbM = M.std({ color: 0x6a4a30, roughness: 0.5 });
  for (const [w, h, d, x, y, z] of [[0.05, AH, AD, AX - AW / 2, AH / 2, AZ - AD / 2], [0.05, AH, AD, AX + AW / 2, AH / 2, AZ - AD / 2], [AW + 0.1, 0.08, AD + 0.04, AX, AH + 0.04, AZ - AD / 2], [AW, 0.1, AD, AX, 0.05, AZ - AD / 2]]) {
    const b = box(w, h, d, wbM); b.position.set(x, y, z); wardrobe.add(b);
  }
  const back = box(AW, AH, 0.02, inner); back.position.set(AX, AH / 2, -D / 2 + 0.02); wardrobe.add(back);
  const crown = box(AW + 0.2, 0.08, AD + 0.1, wbM); crown.position.set(AX, AH + 0.12, AZ - AD / 2); wardrobe.add(crown);
  const mkDoor = (side) => {
    const pv = new THREE.Group(); pv.position.set(AX + side * AW / 2, 0.12, AZ); wardrobe.add(pv);
    const leaf = box(AW / 2 - 0.01, AH - 0.16, 0.03, wbM); leaf.position.set(-side * (AW / 4), (AH - 0.16) / 2, 0.015); pv.add(leaf);
    for (const py of [0.5, 1.45]) { const pn = box(AW / 2 - 0.16, 0.75, 0.015, M.std({ color: 0x4a3020 })); pn.position.set(-side * (AW / 4), py, 0.035); pv.add(pn); }
    const kn = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), M.std({ color: 0x8b7444, metalness: 0.8, roughness: 0.3 })); kn.position.set(-side * (AW / 2 - 0.08), 1.0, 0.05); pv.add(kn);
    return pv;
  };
  const doorL = mkDoor(-1), doorR = mkDoor(1);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0 });
  const eyes = new THREE.Group(); eyes.position.set(AX + 0.16, 1.6, AZ - 0.32); wardrobe.add(eyes);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), eyeM); e.position.x = s * 0.035; eyes.add(e); }
  const eyeGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(255,255,255,1)'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  eyeGlow.scale.set(0.12, 0.06, 1); eyes.add(eyeGlow);
  // alfombra
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.5), M.std({ map: canvasTex(256, 180, (g, w, h) => { g.fillStyle = '#4a1f1c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a5a3a'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24); g.strokeRect(30, 30, w - 60, h - 60); grainless(g, w, h); }) }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(-0.3, 0.005, -0.6); rug.receiveShadow = true; scene.add(rug);
  // carcasa exterior (vista desde el vacío)
  const outM = M.std({ map: plasterTex(65, [1, 1], '#7c776e'), color: 0xffffff });
  const outB = plane(W + 0.3, H + 0.3, outM); outB.position.set(0, H / 2, -D / 2 - 0.15); outB.rotation.y = Math.PI; scene.add(outB);
  const outL = plane(D + 0.3, H + 0.3, outM); outL.position.set(-W / 2 - 0.15, H / 2, 0); outL.rotation.y = -Math.PI / 2; scene.add(outL);
  const outR = plane(D + 0.3, H + 0.3, outM); outR.position.set(W / 2 + 0.15, H / 2, 0); outR.rotation.y = Math.PI / 2; scene.add(outR);
  const outBot = plane(W + 0.3, D + 0.3, outM); outBot.rotation.x = Math.PI / 2; outBot.position.set(0, -0.15, 0); scene.add(outBot);
  const outTop = plane(W + 0.3, D + 0.3, outM); outTop.rotation.x = -Math.PI / 2; outTop.position.set(0, H + 0.15, 0); scene.add(outTop);
  const voidLight = new THREE.DirectionalLight(0xb8c6e8, 0); voidLight.position.set(6, 9, -10); voidLight.target.position.set(0, 1, -3); scene.add(voidLight, voidLight.target);
  const voidDust = makeDust(400, 0.03, v3(0, 1, -7), v3(14, 10, 10), 66, 0xaab8d8, 0.4); scene.add(voidDust);
  // polvo dentro (en el haz de luz) y polvo que cae de la pared en cada golpe
  const dust = makeDust(260, 0.018, v3(0.2, 1.2, -1.6), v3(5, 2.2, 2.6), 67, 0xc8d4ff, 0.45); scene.add(dust);
  const NB = 90, burstPos = new Float32Array(NB * 3), br = rng(68), bvel = [];
  for (let i = 0; i < NB; i++) bvel.push([(br() - 0.5) * 0.6, br() * 0.3, 0.1 + br() * 0.5]);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
  const burst = new THREE.Points(bg, new THREE.PointsMaterial({ color: 0xd8d0c0, size: 0.012, transparent: true, opacity: 0, depthWrite: false })); burst.frustumCulled = false; scene.add(burst);
  function updateBurst(t, knocks) {
    let last = null; for (const k of knocks) if (t >= k) last = k;
    if (last === null || t - last > 1.6) { burst.material.opacity = 0; return; }
    const dt = t - last;
    for (let i = 0; i < NB; i++) {
      const v = bvel[i];
      burstPos[i * 3] = BULGE.x + v[0] * dt * 0.9 + (i % 9 - 4) * 0.035;
      burstPos[i * 3 + 1] = BULGE.y + 0.25 + v[1] * dt - 0.9 * dt * dt;
      burstPos[i * 3 + 2] = -D / 2 + 0.02 + v[2] * dt * 0.4;
    }
    bg.attributes.position.needsUpdate = true; burst.material.opacity = 0.8 * Math.exp(-dt * 1.5);
  }
  return {
    scene, kWall, bulge, BULGE, moon, shaft, amb, sleeper, sitter, bodyBump, clock, phone, doorL, doorR, eyeM, eyeGlow,
    voidLight, voidDust, dust, updateBurst, wardrobeFront: v3(AX, 1.2, AZ), H, D,
    setMode(mode) {
      const inside = mode !== 'void';
      scene.fog.color.set(inside ? 0x05070c : 0x000000); scene.fog.density = inside ? 0.05 : 0.07;
      voidLight.intensity = inside ? 0 : 3; fill.visible = inside; wfill.visible = inside; voidDust.visible = !inside; dust.visible = inside;
      shaft.visible = inside;
    },
  };
}
export function grainless() { }

// =====================================================================
// POSES EXTRA
// =====================================================================
export function kneelPose(f, plead = 0) {
  f.skirt.visible = false;
  f.hips.position.y = 0.52;
  for (const l of [f.legL, f.legR]) { l.hp.rotation.set(-0.08, 0, 0); l.kn.rotation.set(1.62, 0, 0); }
  f.spine.rotation.set(0.25 + 0.1 * plead, 0, 0); f.neckG.rotation.set(0.45 - 0.75 * plead, 0, 0); f.head.rotation.set(0, 0, 0);
  // manos juntas suplicando (plead 0..1) o caídas
  f.armL.sh.rotation.set(lerp(0.1, -1.05, plead), 0, lerp(0.08, -0.32, plead));
  f.armR.sh.rotation.set(lerp(0.1, -1.05, plead), 0, lerp(-0.08, 0.32, plead));
  f.armL.el.rotation.set(lerp(-0.2, -0.95, plead), 0, 0); f.armR.el.rotation.set(lerp(-0.2, -0.95, plead), 0, 0);
}
export function seatPose(f, seatY = 0.47) {
  f.skirt.visible = false;
  f.hips.position.y = seatY + 0.05;
  for (const l of [f.legL, f.legR]) { l.hp.rotation.set(-PI / 2, 0, 0); l.kn.rotation.set(PI / 2, 0, 0); }
  f.spine.rotation.set(0.12, 0, 0); f.neckG.rotation.set(0.1, 0, 0); f.head.rotation.set(0, 0, 0);
  f.armL.sh.rotation.set(-0.45, 0, 0.12); f.armR.sh.rotation.set(-0.45, 0, -0.12);
  f.armL.el.rotation.set(-0.9, 0, 0); f.armR.el.rotation.set(-0.9, 0, 0);
}
export function addMouth(fig, color = 0x050202) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 10), new THREE.MeshBasicMaterial({ color }));
  m.position.set(0, -0.058, 0.094); m.scale.set(1.2, 0.08, 0.35); fig.head.add(m); fig.mouth = m;
  return m;
}
// abre la boca (0..1), por ejemplo con venv(t)
export function setMouth(fig, a) { if (fig.mouth) fig.mouth.scale.y = 0.08 + 0.9 * clamp(a); }

export function tileTex(seed = 91) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#8a8d86'; g.fillRect(0, 0, w, h);
    const n = 8, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const b = 138 + r() * 22; g.fillStyle = `rgb(${b},${b + 3},${b - 4})`; g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4); }
    g.fillStyle = 'rgba(70,70,62,0.8)'; for (let i = 0; i <= n; i++) { g.fillRect(i * s - 1, 0, 3, h); g.fillRect(0, i * s - 1, w, 3); }
    stains(g, w, h, 40, r, '50,45,28', 0.4); drips(g, w, h, 30, r); grain(g, w, h, 22, r);
  });
}
// marcas de días rayadas en la pared (n = cuántas se ven)
export function tallyTex(n = 15) {
  const r = rng(5);
  return canvasTex(1024, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(25,20,18,0.9)'; g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const grp = Math.floor(i / 5), k = i % 5, x0 = 40 + grp * 230;
      g.lineWidth = 7 + r() * 3; g.beginPath();
      if (k < 4) { const x = x0 + k * 40 + (r() - 0.5) * 8; g.moveTo(x, 50 + r() * 14); g.lineTo(x + (r() - 0.5) * 12, 200 + r() * 14); }
      else { g.moveTo(x0 - 20, 180); g.lineTo(x0 + 150, 70); }
      g.stroke();
    }
  });
}
function stains(g, w, h, n, r, col, maxA) { wrapBlots(g, w, h, n, r, col, maxA, 10, 0.12); }

// =====================================================================
// LABORATORIO DE AISLAMIENTO: sala del encierro (azulejos, 5 catres, mesa, cámara en la esquina),
// cristal de observación (z = 0) con la sala de los científicos detrás, puerta de acero (pared izquierda)
// que da a un pasillo muy iluminado. 5 sujetos (uniforme gris) y 3 científicos (bata blanca).
// =====================================================================
export function buildLab() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x0a0c0c, 0.035);
  const W = 6, D = 5, H = 2.8;
  const tileM = M.std({ map: tileTex(), roughness: 0.45, side: THREE.DoubleSide });
  const floorM = M.std({ map: concreteTex(95, [1, 1]), roughness: 0.7 });
  const ceilM = M.std({ map: plasterTex(96, [1, 1], '#8a8c88') });
  // paredes de la sala (sin la del cristal)
  const add = (m) => { scene.add(m); return m; };
  const back = add(plane(W, H, tileM)); back.position.set(0, H / 2, -D);
  const right = add(plane(D, H, tileM)); right.position.set(W / 2, H / 2, -D / 2); right.rotation.y = -PI / 2;
  // pared izquierda con hueco de puerta (z -2.9 .. -2.0, alto 2.1)
  const DZ0 = -2.9, DZ1 = -2.0, DH = 2.1;
  const l1 = add(plane(D + DZ0, H, tileM)); l1.position.set(-W / 2, H / 2, (-D + DZ0) / 2); l1.rotation.y = PI / 2;
  const l2 = add(plane(-DZ1, H, tileM)); l2.position.set(-W / 2, H / 2, DZ1 / 2); l2.rotation.y = PI / 2;
  const l3 = add(plane(DZ1 - DZ0, H - DH, tileM)); l3.position.set(-W / 2, DH + (H - DH) / 2, (DZ0 + DZ1) / 2); l3.rotation.y = PI / 2;
  const fl = add(plane(W, D + 3.2, floorM)); fl.rotation.x = -PI / 2; fl.position.z = -D / 2 + 1.6;
  const ce = add(plane(W, D + 3.2, ceilM)); ce.rotation.x = PI / 2; ce.position.set(0, H, -D / 2 + 1.6);
  // pared del cristal (z = 0): hueco x -1.5..1.5, y 0.9..2.1
  const wallObsM = M.std({ map: tileTex(97), roughness: 0.5, side: THREE.DoubleSide });
  const wx = 1.5, wy0 = 0.9, wy1 = 2.1;
  for (const [w, h, x, y] of [[W / 2 - wx, H, -(W / 2 + wx) / 2, H / 2], [W / 2 - wx, H, (W / 2 + wx) / 2, H / 2], [2 * wx, wy0, 0, wy0 / 2], [2 * wx, H - wy1, 0, (H + wy1) / 2]]) {
    const m = add(plane(w, h, wallObsM)); m.position.set(x, y, 0);
  }
  const frameM = M.std({ color: 0x1c1d1e, metalness: 0.6, roughness: 0.4 });
  for (const [w, h, x, y] of [[2 * wx + 0.1, 0.06, 0, wy0], [2 * wx + 0.1, 0.06, 0, wy1], [0.06, wy1 - wy0, -wx, (wy0 + wy1) / 2], [0.06, wy1 - wy0, wx, (wy0 + wy1) / 2]]) {
    const b = box(w, h, 0.12, frameM); b.position.set(x, y, 0); scene.add(b);
  }
  const glassM = new THREE.MeshStandardMaterial({ color: 0x9fb0b8, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.8, depthWrite: false, side: THREE.DoubleSide });
  const glass = add(new THREE.Mesh(new THREE.PlaneGeometry(2 * wx, wy1 - wy0), glassM)); glass.position.set(0, (wy0 + wy1) / 2, 0);
  // huellas de manos en el cristal
  const handsTex = canvasTex(512, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); const r = rng(33);
    for (let i = 0; i < 16; i++) {
      const x = 40 + r() * (w - 80), y = 30 + r() * (h - 60), s = 0.42 + r() * 0.15, a = 0.2 + r() * 0.3;
      g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.8); g.scale(s, s); g.fillStyle = `rgba(235,235,230,${a})`;
      g.beginPath(); g.ellipse(0, 10, 16, 20, 0, 0, PI * 2); g.fill();
      for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(-16 + k * 8 + (k === 0 ? -6 : 0), -18 - (k === 2 ? 6 : 0) + (k === 0 ? 18 : 0), 3.5, 11, (k - 2) * 0.15 + (k === 0 ? -0.8 : 0), 0, PI * 2); g.fill(); }
      g.restore();
    }
  });
  const handsM = new THREE.MeshBasicMaterial({ map: handsTex, transparent: true, opacity: 0, depthWrite: false });
  const hands = add(new THREE.Mesh(new THREE.PlaneGeometry(2 * wx, wy1 - wy0), handsM)); hands.position.set(0, (wy0 + wy1) / 2, 0.004);
  // vaho en el cristal (cuando susurra)
  const fogM = new THREE.MeshBasicMaterial({ map: radialSprite('rgba(220,225,230,0.8)'), transparent: true, opacity: 0, depthWrite: false });
  const breath = add(new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.4), fogM)); breath.position.set(0, 1.5, 0.006);

  // sala de observación (z 0..3): oscura, monitores, mesa
  const obsM = M.std({ color: 0x1a1c1e, roughness: 0.9, side: THREE.DoubleSide });
  const ob = add(plane(W, H, obsM)); ob.position.set(0, H / 2, 3.2); ob.rotation.y = PI;
  const ol = add(plane(3.2, H, obsM)); ol.position.set(-W / 2, H / 2, 1.6); ol.rotation.y = PI / 2;
  const or = add(plane(3.2, H, obsM)); or.position.set(W / 2, H / 2, 1.6); or.rotation.y = -PI / 2;
  const desk = box(3.4, 0.06, 0.7, M.std({ color: 0x2a2b2c })); desk.position.set(0, 0.76, 0.6); scene.add(desk);
  const screens = [];
  for (const x of [-1.2, -0.4, 0.4, 1.2]) {
    const sm = new THREE.MeshBasicMaterial({ map: screenTex(Math.round(x * 10 + 50)), color: 0x8fa8b0 });
    const scr = box(0.55, 0.36, 0.03, M.std({ color: 0x111111 })); scr.position.set(x, 1.0, 0.85); scene.add(scr);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.31), sm); face.position.set(x, 1.0, 0.834); face.rotation.y = PI; scene.add(face);
    screens.push(sm);
  }
  const screenLight = new THREE.PointLight(0x7fa6c0, 1.2, 3, 2); screenLight.position.set(0, 1.1, 1.3); scene.add(screenLight);

  // luz de la sala: 2 fluorescentes
  const tubeG = new THREE.BoxGeometry(1.3, 0.04, 0.22);
  const tubes = [], tubeLights = [];
  for (const z of [-1.4, -3.4]) {
    const tm = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const tb = new THREE.Mesh(tubeG, tm); tb.position.set(0, H - 0.03, z); scene.add(tb); tubes.push(tm);
    const l = new THREE.PointLight(0xe8f2ff, 6, 9, 1.6); l.position.set(0, H - 0.35, z); scene.add(l); tubeLights.push(l);
  }
  tubeLights[0].castShadow = true; tubeLights[0].shadow.mapSize.set(1024, 1024); tubeLights[0].shadow.bias = -0.002;
  const hemi = new THREE.HemisphereLight(0x8a9aa0, 0x1a1a18, 0.22); scene.add(hemi);

  // catres contra la pared del fondo
  const metalM = M.std({ color: 0x4a4f52, metalness: 0.6, roughness: 0.5 });
  const mattM = M.std({ color: 0x8d8f86, roughness: 1 });
  for (const x of [-2.4, -1.2, 0, 1.2, 2.4]) {
    const fr = box(0.8, 0.05, 1.9, metalM); fr.position.set(x, 0.4, -D + 1.0); scene.add(fr);
    for (const [dx, dz] of [[-0.37, -0.92], [0.37, -0.92], [-0.37, 0.92], [0.37, 0.92]]) { const lg = box(0.04, 0.4, 0.04, metalM); lg.position.set(x + dx, 0.2, -D + 1.0 + dz); scene.add(lg); }
    const mt = rbox(0.74, 0.1, 1.84, 0.04, mattM); mt.position.set(x, 0.48, -D + 1.0); scene.add(mt);
  }
  // mesa y sillas
  const table = box(1.9, 0.05, 0.95, M.std({ color: 0x6c6a62, roughness: 0.6 })); table.position.set(0, 0.74, -2.1); scene.add(table);
  for (const [dx, dz] of [[-0.9, -0.42], [0.9, -0.42], [-0.9, 0.42], [0.9, 0.42]]) { const lg = box(0.04, 0.74, 0.04, metalM); lg.position.set(dx, 0.37, -2.1 + dz); scene.add(lg); }
  const chairs = [];
  const seats = [[-0.55, -2.85, 0], [0.55, -2.85, 0], [-0.55, -1.35, PI], [0.55, -1.35, PI], [1.25, -2.1, -PI / 2]];
  for (const [x, z, ry] of seats) {
    const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = ry; scene.add(c);
    const st = box(0.44, 0.04, 0.42, metalM); st.position.y = 0.45; c.add(st);
    const bk = box(0.44, 0.45, 0.03, metalM); bk.position.set(0, 0.7, -0.21); c.add(bk);
    for (const [dx, dz] of [[-0.2, -0.19], [0.2, -0.19], [-0.2, 0.19], [0.2, 0.19]]) { const lg = box(0.03, 0.45, 0.03, metalM); lg.position.set(dx, 0.225, dz); c.add(lg); }
    chairs.push(c);
  }
  // marcas de días en la pared derecha (se van revelando)
  const tally = [];
  for (let n = 0; n <= 15; n++) tally.push(new THREE.MeshBasicMaterial({ map: tallyTex(n), transparent: true, opacity: 0.85, depthWrite: false }));
  const tallyMesh = add(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), tally[0])); tallyMesh.position.set(W / 2 - 0.01, 1.55, -2.6); tallyMesh.rotation.y = -PI / 2;
  const setDays = (n) => { tallyMesh.material = tally[clamp(Math.round(n), 0, 15)]; };
  // cámara de vigilancia en la esquina (x+, cerca del cristal)
  const camBody = new THREE.Group(); camBody.position.set(W / 2 - 0.3, H - 0.3, -0.35); scene.add(camBody);
  const arm = box(0.03, 0.03, 0.25, M.std({ color: 0x8a8a86 })); arm.position.set(0.1, 0.12, 0.05); arm.rotation.y = 0.6; scene.add(arm); arm.position.add(camBody.position);
  const housing = box(0.11, 0.09, 0.22, M.std({ color: 0xcfcfc8, roughness: 0.4 })); camBody.add(housing);
  const lensM = new THREE.MeshBasicMaterial({ color: 0x050505 });
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16), lensM); lens.rotation.x = PI / 2; lens.position.set(0, 0, 0.115); camBody.add(lens);
  const glint = new THREE.Mesh(new THREE.CircleGeometry(0.012, 12), new THREE.MeshBasicMaterial({ color: 0x5a7090 })); glint.position.set(0.01, 0.01, 0.131); camBody.add(glint);
  const ledM = new THREE.MeshBasicMaterial({ color: 0xff2020, toneMapped: false });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), ledM); led.position.set(0.04, 0.03, 0.112); camBody.add(led);
  camBody.lookAt(v3(-0.8, 0.6, -2.5));
  const CAMPOS = camBody.position.clone();

  // puerta de acero con ventanuco + pasillo blanco detrás
  const steelM = M.std({ color: 0x5d6466, metalness: 0.7, roughness: 0.45 });
  const hinge = new THREE.Group(); hinge.position.set(-W / 2, 0, DZ1); scene.add(hinge);
  const leaf = box(0.06, DH - 0.02, DZ1 - DZ0 - 0.04, steelM); leaf.position.set(0, DH / 2, -(DZ1 - DZ0) / 2); hinge.add(leaf);
  const slot = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.32), new THREE.MeshBasicMaterial({ color: 0xf4f8ff, toneMapped: false }));
  slot.position.set(0.032, 1.55, -(DZ1 - DZ0) / 2); slot.rotation.y = PI / 2; hinge.add(slot);
  const handle = box(0.05, 0.04, 0.18, metalM); handle.position.set(0.06, 1.0, -(DZ1 - DZ0) + 0.12); hinge.add(handle);
  const corrM = new THREE.MeshBasicMaterial({ color: 0xeef3ff, toneMapped: false, side: THREE.BackSide });
  const corr = add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, 3.2), corrM)); corr.position.set(-W / 2 - 1.1, 1.3, (DZ0 + DZ1) / 2);
  const doorLight = new THREE.SpotLight(0xf0f6ff, 0, 10, 0.75, 0.5, 1.2); doorLight.position.set(-W / 2 - 0.9, 1.8, (DZ0 + DZ1) / 2); doorLight.target.position.set(1, 0, (DZ0 + DZ1) / 2);
  doorLight.castShadow = true; doorLight.shadow.mapSize.set(1024, 1024); doorLight.shadow.bias = -0.001; scene.add(doorLight, doorLight.target);

  // personas
  const looks = [
    { male: true, gown: 0x6e7468, pants: 0x5d6359, hair: 0x15100c }, { male: false, gown: 0x6e7468, hair: 0x2a1a10 },
    { male: true, gown: 0x6e7468, pants: 0x5d6359, hair: 0x050505 }, { male: false, gown: 0x6e7468, hair: 0x6a5a4a },
    { male: true, gown: 0x6e7468, pants: 0x5d6359, hair: 0x3a2a1c },
  ];
  const subjects = looks.map((o) => { const f = makeFigure(o); eyeGlow(f, 0.12, 'rgba(255,250,240,1)'); addMouth(f); scene.add(f.root); return f; });
  const scientists = [0, 1, 2].map((i) => { const f = makeFigure({ male: true, gown: 0xd9d6cc, pants: 0x2d2f33, hair: [0x2a2420, 0x8c8a86, 0x15100c][i] }); scene.add(f.root); f.root.visible = false; return f; });
  const dust = makeDust(240, 0.014, v3(0, 1.4, -2.4), v3(5.6, 2.6, 4.6), 97, 0xe8f0ff, 0.3); scene.add(dust);

  // luz general (0..1.2) con parpadeo opcional
  function lights(level = 1, t = 0, flick = 0) {
    tubes.forEach((m, i) => {
      const f = level * (flick && i === 1 ? clamp(flicker(t, 7, 1.4), 0, 1.1) : 1);
      m.color.setScalar(0.08 + 0.92 * clamp(f, 0, 1.2)); tubeLights[i].intensity = 6 * f;
    });
  }
  function reset() {
    for (const f of [...subjects, ...scientists]) { f.root.visible = false; f.root.rotation.set(0, 0, 0); standPose(f); f.skirt.visible = true; setEyes(f, 0); setMouth(f, 0); }
    hinge.rotation.y = 0; doorLight.intensity = 0; handsM.opacity = 0; fogM.opacity = 0; setDays(0); lights(1);
  }
  return {
    scene, W, D, H, subjects, scientists, hinge, doorLight, corrM, glass, handsM, fogM, breath, screens, screenLight,
    tubes, tubeLights, hemi, chairs, seats, setDays, camBody, ledM, CAMPOS, dust, lights, reset, DOOR: v3(-W / 2, 0, (DZ0 + DZ1) / 2),
  };
}

// =====================================================================
// EL VACÍO DE LOS SUEÑOS: negro con niebla, suelo húmedo, filas de siluetas que esperan
// =====================================================================
export function buildVoid(n = 23) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  scene.background = new THREE.Color(0x1b2030); scene.fog = new THREE.FogExp2(0x1b2030, 0.11);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), M.std({ color: 0x0c0d10, roughness: 0.25, metalness: 0.4 })); fl.rotation.x = -PI / 2; fl.receiveShadow = true; scene.add(fl);
  const top = new THREE.SpotLight(0x8a96b8, 40, 30, 0.5, 0.8, 1.2); top.position.set(0, 9, -4); top.target.position.set(0, 0, -8); scene.add(top, top.target);
  const hemi = new THREE.HemisphereLight(0x303850, 0x000000, 0.4); scene.add(hemi);
  const r = rng(61), figs = [];
  for (let i = 0; i < n; i++) {
    const f = makeFigure({ shadow: true, male: r() > 0.5 }); eyeGlow(f, 0.14, 'rgba(255,60,40,1)');
    f.eyeM.color.set(0xff3020);
    const row = Math.floor(i / 6);
    f.root.position.set((i % 6 - 2.5) * 1.3 + (r() - 0.5) * 0.6 + (row % 2) * 0.6, 0, -4 - row * 2.4 - r() * 0.8);
    f.root.rotation.y = (r() - 0.5) * 0.3; standPose(f); f.neckG.rotation.x = (r() - 0.5) * 0.2; f.head.rotation.z = (r() - 0.5) * 0.3;
    scene.add(f.root); figs.push(f);
  }
  const dust = makeDust(300, 0.02, v3(0, 1.5, -6), v3(10, 3, 12), 62, 0x9aa8ff, 0.25); scene.add(dust);
  return { scene, figs, top, hemi, dust };
}

// =====================================================================
// EL HOMBRE DEL SOMBRERO: figura de sombra alta, abrigo largo, sombrero de ala, sin cara
// =====================================================================
export function makeHatMan(scale = 1.13) {
  const f = makeFigure({ shadow: true, male: true });
  f.root.scale.setScalar(scale);
  const blk = M.std({ color: 0x040405, roughness: 0.75 });
  const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.31, 1.05, 20, 1, true), blk); coat.material.side = THREE.DoubleSide;
  coat.position.y = -0.36; coat.castShadow = true; f.hips.add(coat);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.2, 0.16, 16, 1, true), blk); collar.position.y = 0.6; f.spine.add(collar);
  const hat = new THREE.Group(); hat.position.set(0, 0.085, -0.005); hat.rotation.x = -0.06; f.head.add(hat);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.012, 32), blk); brim.castShadow = true; hat.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.118, 0.17, 24), blk); crown.position.y = 0.09; crown.castShadow = true; hat.add(crown);
  const dent = new THREE.Mesh(new THREE.SphereGeometry(0.105, 20, 8, 0, PI * 2, 0, PI / 2), blk); dent.scale.y = 0.25; dent.position.y = 0.175; hat.add(dent);
  f.coat = coat; f.hat = hat;
  // sombra pura: negro sin brillo (se recorta contra la luz del fondo)
  const voidM = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  f.root.traverse((o) => { if (o.isMesh && o.material !== f.eyeM) o.material = voidM; });
  return f;
}

// Cama sencilla con alguien durmiendo (para escenas de sueños / montajes)
export function makeSleeperBed(scene, female = true, seed = 1) {
  const g = new THREE.Group(); scene.add(g);
  const woodD = M.std({ color: 0x2a1c12, roughness: 0.6 });
  const base = box(1.0, 0.32, 2.0, woodD); base.position.y = 0.16; g.add(base);
  const mat = rbox(0.95, 0.18, 1.95, 0.05, M.std({ color: 0xcfcac0 })); mat.position.y = 0.41; g.add(mat);
  const pil = rbox(0.6, 0.12, 0.35, 0.05, M.std({ color: 0xe2ddd2 })); pil.position.set(0, 0.55, -0.78); g.add(pil);
  const f = makeFigure(female ? { gown: 0x8c8a84 } : { male: true, gown: 0x6c7a8c, pants: 0x3a3e46 });
  f.root.rotation.x = -PI / 2; f.root.position.set(0, 0.56, 1.0); g.add(f.root);
  const bl = rbox(0.98, 0.14, 1.45, 0.06, M.std({ color: [0x3f4a5e, 0x5a4a3e, 0x4a5a4a][seed % 3], roughness: 1 })); bl.position.set(0, 0.62, 0.22); g.add(bl);
  return { group: g, fig: f };
}
