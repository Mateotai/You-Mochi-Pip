// «Las cartas»: la casa de la madre, el pasillo del vecino, el río, la escuela vacía y el cuarto de limpieza.
import * as THREE from 'three';
import {
  clamp, lerp, smooth, ease, range, v3, noise1, flicker, canvasTex, rng, makeFigure, M, box,
  woodTex, plasterTex, wallpaperTex, concreteTex, radialSprite, makeBulb, makeDust, walkPose, grain, stains,
} from '/motor/src/builders.js';
import {
  PI, cam, look, shake, handheld, setFov, pulse, setEyes, eyeGlow, standPose, kneelPose, plane, makeRoom, buildCorridor,
} from '/motor/src/kit.js';
import { T } from './timeline.js';

const HOUSE = { tint: [1.08, 0.96, 0.84], desat: 0.32 };
const NIGHT = { tint: [0.86, 0.95, 1.12], desat: 0.3 };
const PAST = { tint: [1.22, 1.0, 0.74], desat: 0.6, grain: 0.14 };

// ---------- texturas ----------
function brickTex() {
  const r = rng(61);
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#4a4038'; g.fillRect(0, 0, w, h);
    const rows = 12, cols = 4, bh = h / rows, bw = w / cols;
    for (let i = 0; i < rows; i++) {
      const off = ((rows - 1 - i) % 2) ? bw / 2 : 0;
      for (let k = -1; k <= cols; k++) {
        const x = k * bw + off, y = i * bh, c = 95 + r() * 45;
        g.fillStyle = `rgb(${c + 30},${c * 0.62},${c * 0.45})`; g.fillRect(x + 5, y + 5, bw - 10, bh - 10);
        for (let s = 0; s < 40; s++) { g.fillStyle = `rgba(0,0,0,${r() * 0.15})`; g.fillRect(x + 5 + r() * (bw - 14), y + 5 + r() * (bh - 14), 3 + r() * 9, 2 + r() * 5); }
      }
    }
    stains(g, w, h, 16, r, '20,14,8', 0.35); grain(g, w, h, 30, r);
  });
}
// Carta escolar: papel pautado con margen rojo y letra a mano ilegible (sin texto real)
function letterTex(seed, lines = 9, firstLine = 0) {
  const r = rng(seed);
  return canvasTex(512, 724, (g, w, h) => {
    g.fillStyle = '#e8e2d0'; g.fillRect(0, 0, w, h);
    stains(g, w, h, 6, r, '150,120,70', 0.12);
    for (let y = 70; y < h; y += 30) { g.fillStyle = 'rgba(90,120,170,0.45)'; g.fillRect(0, y, w, 1.5); }
    g.fillStyle = 'rgba(200,30,30,0.85)'; g.fillRect(78, 0, 3, h);
    g.strokeStyle = 'rgba(25,25,45,0.9)'; g.lineWidth = 2.2; g.lineCap = 'round';
    for (let l = 0; l < lines; l++) {
      const y = 96 + (firstLine + l) * 30; let x = 96;
      const end = l === lines - 1 ? 220 + r() * 120 : w - 30 - r() * 40;
      g.beginPath(); g.moveTo(x, y);
      while (x < end) {
        if (r() < 0.14) { x += 10 + r() * 8; g.moveTo(x, y); continue; }
        const hh = r() < 0.2 ? 18 : 8;
        g.quadraticCurveTo(x + 3, y - hh, x + 6, y - 2); g.quadraticCurveTo(x + 8, y + 3, x + 10, y);
        x += 10;
      }
      g.stroke();
    }
    grain(g, w, h, 12, r);
  }, { repeat: [1, 1] });
}
function inkBlotTex() {
  const r = rng(5);
  return canvasTex(512, 724, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = 100 + r() * 380, y = 80 + r() * 330, rad = 8 + r() * 46;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(120,0,0,0.9)'); gr.addColorStop(1, 'rgba(120,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 14; i++) { const x = 100 + r() * 380, len = 120 + r() * 300; g.fillStyle = 'rgba(110,0,0,0.75)'; g.fillRect(x, 200 + r() * 100, 3 + r() * 5, len); }
  });
}
function keyholeTex() {
  return canvasTex(64, 128, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff';
    g.beginPath(); g.arc(32, 40, 18, 0, PI * 2); g.fill();
    g.beginPath(); g.moveTo(24, 50); g.lineTo(40, 50); g.lineTo(46, 118); g.lineTo(18, 118); g.closePath(); g.fill();
  }, { srgb: false });
}
const KH = keyholeTex();
function boardTex() {
  const r = rng(8);
  return canvasTex(1024, 384, (g, w, h) => {
    g.fillStyle = '#1d2a22'; g.fillRect(0, 0, w, h);
    stains(g, w, h, 20, r, '200,210,200', 0.06);
    g.strokeStyle = 'rgba(220,220,210,0.35)'; g.lineWidth = 3;
    for (let k = 0; k < 6; k++) { g.beginPath(); let x = 60 + r() * 600, y = 60 + k * 50; g.moveTo(x, y); for (let s = 0; s < 20; s++) { x += 10 + r() * 14; y += (r() - 0.5) * 8; g.lineTo(x, y); } g.stroke(); }
    grain(g, w, h, 14, r);
  });
}

// ---------- objetos ----------
function makeKey() {
  const g = new THREE.Group(), m = M.std({ color: 0x8a7656, metalness: 0.35, roughness: 0.4 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 8, 20), m); ring.position.x = -0.05; g.add(ring);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.085, 8), m); shaft.rotation.z = PI / 2; shaft.position.x = 0.0; g.add(shaft);
  const bit = box(0.012, 0.022, 0.004, m); bit.position.set(0.035, -0.012, 0); g.add(bit);
  const bit2 = box(0.006, 0.01, 0.004, m); bit2.position.set(0.026, -0.022, 0); g.add(bit2);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function makeTooth() {
  const g = new THREE.Group(), m = M.std({ color: 0xe9e1cc, roughness: 0.35 });
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 12, 10), m); crown.scale.set(1, 0.85, 0.9); g.add(crown);
  for (const s of [-1, 1]) { const rt = new THREE.Mesh(new THREE.ConeGeometry(0.0028, 0.012, 8), M.std({ color: 0xcdbf9c, roughness: 0.5 })); rt.rotation.z = PI; rt.position.set(s * 0.0025, -0.009, 0); g.add(rt); }
  return g;
}
function makeLetter(tex) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), m); p.receiveShadow = true; p.castShadow = true;
  return p;
}
// linterna: foco + cono visible
function makeTorch(scene, shadow = false) {
  const l = new THREE.SpotLight(0xffe2b0, 0, 12, 0.36, 0.55, 1.3); scene.add(l, l.target);
  if (shadow) { l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.002; }
  const coneM = new THREE.MeshBasicMaterial({ map: radialSprite('rgba(255,230,180,1)', 'rgba(255,230,180,0)'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.75, 3.2, 20, 1, true), coneM); scene.add(cone);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.16, 10), M.std({ color: 0x1a1a1a, metalness: 0.5 })); scene.add(body);
  const tr = { l, cone, coneM, body };
  tr.set = (p, tg, on = 1, beam = 0.05) => {
    l.position.copy(p); l.target.position.copy(tg); l.intensity = 7 * on;
    const d = tg.clone().sub(p).normalize();
    body.position.copy(p).addScaledVector(d, -0.08); body.quaternion.setFromUnitVectors(v3(0, 1, 0), d); body.visible = on > 0;
    cone.position.copy(p).addScaledVector(d, 1.6); cone.quaternion.setFromUnitVectors(v3(0, -1, 0), d); coneM.opacity = beam * on;
  };
  tr.off = () => { l.intensity = 0; coneM.opacity = 0; body.visible = false; };
  return tr;
}
// fantasma: copia los materiales a transparentes
function ghostify(fig) {
  const mats = [];
  const m = new THREE.MeshBasicMaterial({ color: 0x8e98aa, transparent: true, depthWrite: false, fog: true }); mats.push(m);
  fig.root.traverse((o) => { if (o.isMesh && o.material !== fig.eyeM) o.material = m; });
  return (a) => mats.forEach((m) => { m.opacity = a; });
}
// sonrisa fina (madre) y boca con un hueco en los dientes (niño)
function addSmile(fig) {
  const m = new THREE.MeshBasicMaterial({ color: 0x1a0808 });
  const s = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0035, 6, 18, PI * 0.75), m);
  s.rotation.z = PI + PI * 0.125; s.position.set(0, -0.025, 0.096); fig.head.add(s); fig.smile = s; return s;
}
function addGapMouth(fig) {
  const g = new THREE.Group(); g.position.set(0, -0.048, 0.1); g.rotation.x = -0.15; fig.head.add(g);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.024, 20), new THREE.MeshBasicMaterial({ color: 0x120404 })); g.add(hole);
  const gum = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.008), new THREE.MeshBasicMaterial({ color: 0x6a2626 })); gum.position.z = 0.001; g.add(gum);
  const teeth = [];
  for (let i = 0; i < 6; i++) {
    if (i === 2) continue;                                   // el hueco
    const tt = new THREE.Mesh(new THREE.BoxGeometry(0.0062, 0.009, 0.003), M.std({ color: 0xe6dfcc, roughness: 0.4 }));
    tt.position.set(-0.0145 + i * 0.0058, 0, 0.0022); g.add(tt); teeth.push(tt);
  }
  fig.mouthG = g; fig.mouthHole = hole; fig.gum = gum; fig.teeth = teeth;
  fig.setMouth = (a) => {
    const o = 0.08 + 0.92 * clamp(a);
    hole.scale.set(0.8 + 0.2 * o, o, 1);
    const top = 0.024 * o;
    gum.position.y = top - 0.004; teeth.forEach((tt) => { tt.position.y = top - 0.0095; tt.visible = o > 0.3; }); gum.visible = o > 0.3;
  };
  fig.setMouth(0);
}

export function buildAllShots() {
  const headPos = (f) => { f.root.updateMatrixWorld(true); return f.head.getWorldPosition(v3(0, 0, 0)); };
  const handPos = (f, right = true) => { f.root.updateMatrixWorld(true); const a = right ? f.armR : f.armL; return a.el.localToWorld(v3(0, -0.3, 0)); };
  const NARC = { male: true, gown: 0x4b5058, skin: 0xcbb8a6, hair: 0x15100c, pants: 0x25272c };
  const VECC = { male: true, gown: 0x5d4a38, skin: 0xbfae9c, hair: 0x8a8680, pants: 0x34302b };

  // =================== LA CASA DE LA MADRE ===================
  const H = { scene: new THREE.Scene() };
  H.scene.background = new THREE.Color(0x020202); H.scene.fog = new THREE.FogExp2(0x050302, 0.12);
  {
    const R = makeRoom({ w: 4, d: 4, h: 2.6, wallMat: M.std({ map: wallpaperTex(31, [1, 1]), color: 0x9a8c78 }), floorMat: M.std({ map: woodTex(32, [1, 1]), roughness: 0.7 }), ceilMat: M.std({ map: plasterTex(33, [1, 1]) }) });
    H.scene.add(R.group);
    R.group.remove(R.walls.back);
    const bw = plane(4, 2.6, M.std({ map: brickTex(), roughness: 0.95 }), 1.0); bw.position.set(0, 1.3, -2); H.scene.add(bw);
    // el tercer ladrillo (fila 3 desde el suelo) y su hueco
    H.hole = new THREE.Mesh(new THREE.PlaneGeometry(0.236, 0.074), new THREE.MeshBasicMaterial({ color: 0x050302 })); H.hole.position.set(0.125, 0.2083, -1.998); H.scene.add(H.hole);
    H.brick = box(0.236, 0.074, 0.1, M.std({ color: 0x8e5a40, roughness: 0.95 })); H.scene.add(H.brick);
    H.tooth = makeTooth(); H.scene.add(H.tooth);
    H.toothL = new THREE.PointLight(0xff8a40, 0, 0.5, 2); H.scene.add(H.toothL);
    H.toothG = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(255,140,60,1)'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    H.toothG.scale.set(0.07, 0.07, 1); H.scene.add(H.toothG);
    const bulb = makeBulb(0.6); bulb.group.position.set(0.3, 2.6, -0.4); H.scene.add(bulb.group); H.bulb = bulb;
    H.light = new THREE.PointLight(0xffc27a, 4, 8, 1.6); H.light.position.set(0.3, 1.88, -0.4); H.light.castShadow = true; H.light.shadow.mapSize.set(512, 512); H.light.shadow.bias = -0.003; H.scene.add(H.light);
    H.scene.add(new THREE.HemisphereLight(0x3a3a48, 0x120a06, 0.35));
    // mecedora vacía en la esquina
    const cm = M.std({ color: 0x3a2618, roughness: 0.7 }); const ch = new THREE.Group();
    const seat = box(0.48, 0.04, 0.45, cm); seat.position.y = 0.45; ch.add(seat);
    const back = box(0.48, 0.6, 0.04, cm); back.position.set(0, 0.78, -0.22); back.rotation.x = -0.12; ch.add(back);
    for (const [x, z] of [[-0.21, -0.18], [0.21, -0.18], [-0.21, 0.18], [0.21, 0.18]]) { const lg = box(0.035, 0.45, 0.035, cm); lg.position.set(x, 0.225, z); ch.add(lg); }
    for (const x of [-0.22, 0.22]) { const rk = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.015, 6, 24, 0.9), cm); rk.rotation.y = PI / 2; rk.position.set(x, 0.62, 0); rk.rotation.z = -PI / 2 - 0.45; ch.add(rk); }
    const shawl = box(0.5, 0.25, 0.03, M.std({ color: 0x6b5e52, roughness: 1 })); shawl.position.set(0, 0.95, -0.2); ch.add(shawl);
    ch.position.set(-1.3, 0, -1.25); ch.rotation.y = 0.6; H.scene.add(ch); H.chair = ch;
    H.ghost = makeFigure({ gown: 0x8f8678, skin: 0xb8ada0, hair: 0x3a3632 }); standPose(H.ghost); H.ghost.root.position.set(-1.55, 0, -1.65); H.ghost.root.rotation.y = 0.5; H.scene.add(H.ghost.root);
    H.ghostA = ghostify(H.ghost);
    H.ghostL = new THREE.PointLight(0x9fb0d8, 0, 2.5, 2); H.ghostL.position.set(-1.25, 1.75, -1.15); H.scene.add(H.ghostL);
    H.dust = makeDust(160, 0.02, v3(0, 1.3, -0.5), v3(4, 2.6, 3.5), 7, 0xffd9a0, 0.4); H.scene.add(H.dust);
    H.letter = makeLetter(letterTex(3, 9)); H.scene.add(H.letter);
    H.letter2 = makeLetter(letterTex(4, 1, 0)); H.scene.add(H.letter2);
    H.ink = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.297), new THREE.MeshBasicMaterial({ map: inkBlotTex(), transparent: true, opacity: 0, depthWrite: false })); H.scene.add(H.ink);
    H.nar = makeFigure(NARC); H.scene.add(H.nar.root);
  }
  function house(t, o = {}) {
    H.dust.userData.update(t);
    const f = (o.flick ?? 0) * flicker(t, 3, 1);
    H.light.intensity = 4 * (1 - f * 0.6); H.bulb.glassM.color.setScalar(1 - f * 0.5);
    const out = o.brick ?? 0;
    const sl = smooth(range(out, 0, 0.6)), fall = range(out, 0.6, 1);
    H.brick.position.set(0.125 + 0.12 * fall, 0.2083 - 0.17 * fall * fall, -2.046 + 0.13 * sl + 0.08 * fall); H.brick.rotation.set(0.6 * fall, 0, -0.4 * fall);
    H.tooth.visible = out > 0.3; H.tooth.position.set(0.125, 0.183, -1.992); H.tooth.rotation.set(0.3, 0.4, PI / 2);
    const w = o.warm ?? 0; H.toothL.position.set(0.125, 0.2, -1.95); H.toothL.intensity = 0.25 * w; H.toothG.position.set(0.125, 0.185, -1.985); H.toothG.material.opacity = 0.55 * w;
    H.ghostA(o.ghost ?? 0); H.ghost.root.visible = (o.ghost ?? 0) > 0; H.ghostL.intensity = 7 * (o.ghost ?? 0);
    H.letter.visible = false; H.letter2.visible = false; H.ink.material.opacity = 0; H.nar.root.visible = false;
  }
  const floorLetter = (L, x, z, rz = 0.3) => { L.visible = true; L.position.set(x, 0.003, z); L.rotation.set(-PI / 2, 0, rz); };

  // =================== EL PASILLO (vecino) ===================
  const C = buildCorridor();
  const nDoor = C.doors[0], myDoor = C.doors[2];
  C.doors.forEach((d) => { d.fig.root.visible = false; });
  {
    const mm = M.std({ color: 0x6d6e6a, metalness: 0.6, roughness: 0.5 });
    C.boxes = [];
    for (const y of [1.28, 1.52]) for (const z of [0.45, 0.8, 1.15]) {
      const b = box(0.08, 0.2, 0.3, mm); b.position.set(1.06, y, z); C.scene.add(b);
      const slot = box(0.005, 0.012, 0.2, M.std({ color: 0x050505 })); slot.position.set(1.018, y + 0.05, z); C.scene.add(slot);
      C.boxes.push(b);
    }
    // cerradura del vecino a los dos lados de su puerta
    const plM = M.std({ color: 0x8a7040, metalness: 0.8, roughness: 0.35 });
    const plOut = box(0.006, 0.12, 0.05, M.std({ color: 0x4a3a22, metalness: 0.3, roughness: 0.5 })); plOut.position.set(0.005, 0.9, -0.8); nDoor.pivot.add(plOut);
    const plIn = box(0.006, 0.12, 0.05, plM); plIn.position.set(-0.055, 0.9, -0.8); nDoor.pivot.add(plIn);
    C.slotM = new THREE.MeshBasicMaterial({ color: 0xffb060, toneMapped: false });
    C.slotM.alphaMap = KH; C.slotM.transparent = true;
    const kh = new THREE.Mesh(new THREE.PlaneGeometry(0.014, 0.028), C.slotM); kh.rotation.y = PI / 2; kh.position.set(0.0085, 0.885, -0.8); nDoor.pivot.add(kh);
    const kh2 = new THREE.Mesh(new THREE.PlaneGeometry(0.009, 0.026), new THREE.MeshBasicMaterial({ color: 0x050505 })); kh2.rotation.y = -PI / 2; kh2.position.set(-0.0585, 0.885, -0.8); nDoor.pivot.add(kh2);
    C.key = makeKey(); C.scene.add(C.key);
    C.fill = new THREE.PointLight(0xffc888, 0, 4, 1.8); C.scene.add(C.fill);
    C.mailLetter = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.11), new THREE.MeshStandardMaterial({ map: letterTex(9, 4), side: THREE.DoubleSide })); C.scene.add(C.mailLetter);
    C.l1 = makeLetter(letterTex(11, 1)); C.l2 = makeLetter(letterTex(12, 1)); C.scene.add(C.l1, C.l2);
    C.nar = makeFigure(NARC); C.vec = makeFigure(VECC); C.scene.add(C.nar.root, C.vec.root);
  }
  function corridor(t, o = {}) {
    C.dust.userData.update(t);
    C.bulbs.forEach((b, i) => { const f = flicker(t, i + 5, o.flick ?? 0.15); b.l.intensity = 3 * (1 - 0.7 * f); b.b.glassM.color.setScalar(1 - 0.6 * f); });
    C.doors.forEach((d) => { d.pivot.rotation.y = 0; d.warm.intensity = 0; });
    standPose(C.nar); standPose(C.vec); C.nar.root.visible = false; C.vec.root.visible = false;
    C.key.visible = false; C.mailLetter.visible = false; C.l1.visible = false; C.l2.visible = false;
    C.slotM.color.setRGB(1, 0.69, 0.38).multiplyScalar(o.slot ?? 0);
    C.fill.intensity = o.fill ?? 0; if (o.fillAt) C.fill.position.copy(o.fillAt);
  }

  // =================== LA COCINA DEL VECINO ===================
  const K = { scene: new THREE.Scene() };
  K.scene.background = new THREE.Color(0x020202); K.scene.fog = new THREE.FogExp2(0x040302, 0.12);
  {
    const R = makeRoom({ w: 3.2, d: 3.2, h: 2.5, wallMat: M.std({ map: plasterTex(41, [1, 1], '#8a8270') }), floorMat: M.std({ map: woodTex(42, [1, 1]), roughness: 0.7 }), ceilMat: M.std({ map: plasterTex(43, [1, 1]) }) });
    K.scene.add(R.group);
    const cM = M.std({ color: 0x5a4632, roughness: 0.75 }), topM = M.std({ color: 0x9a948a, roughness: 0.5 });
    const cnt = box(3.0, 0.88, 0.6, cM); cnt.position.set(0, 0.44, -1.3); K.scene.add(cnt);
    const top = box(3.05, 0.04, 0.64, topM); top.position.set(0, 0.9, -1.3); K.scene.add(top);
    for (let i = 0; i < 5; i++) { const dd = box(0.56, 0.7, 0.01, M.std({ color: 0x4a3828 })); dd.position.set(-1.2 + i * 0.6, 0.43, -0.995); K.scene.add(dd); }
    K.cavity = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.9), new THREE.MeshBasicMaterial({ color: 0x030202 })); K.cavity.rotation.x = -PI / 2; K.cavity.position.set(0.25, 0.002, 0.3); K.scene.add(K.cavity);
    K.pivot = new THREE.Group(); K.pivot.position.set(0.325, 0.012, 0.3); K.scene.add(K.pivot);
    K.plank = box(0.15, 0.022, 0.9, M.std({ map: woodTex(44, [0.3, 1]), roughness: 0.7 })); K.plank.position.set(-0.075, 0, 0); K.pivot.add(K.plank);
    K.key = makeKey(); K.key.rotation.set(PI / 2, 0, 0.5);
    K.spot = new THREE.PointLight(0xffd8a0, 0.8, 1.5, 2); K.spot.position.set(0.0, 0.5, 0.5); K.scene.add(K.spot); K.key.position.set(0.25, 0.006, 0.32); K.scene.add(K.key);
    const bulb = makeBulb(0.5); bulb.group.position.set(0.1, 2.5, 0.1); K.scene.add(bulb.group);
    K.light = new THREE.PointLight(0xffc27a, 3.5, 7, 1.6); K.light.position.set(0.1, 1.86, 0.1); K.light.castShadow = true; K.light.shadow.mapSize.set(512, 512); K.light.shadow.bias = -0.003; K.scene.add(K.light);
    K.scene.add(new THREE.HemisphereLight(0x3a4050, 0x120a06, 0.4));
    K.vec = makeFigure(VECC); K.scene.add(K.vec.root);
    K.dust = makeDust(100, 0.02, v3(0, 1.2, 0), v3(3, 2.4, 3), 9, 0xffd9a0, 0.35); K.scene.add(K.dust);
  }

  // =================== EL RÍO (recuerdo) ===================
  const RV = { scene: new THREE.Scene() };
  RV.scene.background = new THREE.Color(0x26303e); RV.scene.fog = new THREE.FogExp2(0x26303e, 0.07);
  {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(80, 80, 1, 1), M.std({ color: 0x0a1016, roughness: 0.12, metalness: 0.7 }));
    water.rotation.x = -PI / 2; RV.scene.add(water);
    const rail = box(6, 0.12, 0.25, M.std({ map: concreteTex(51, [2, 0.2]), roughness: 0.95 })); rail.position.set(0, 1.6, 1.0); RV.scene.add(rail);
    for (let i = -6; i <= 6; i++) { const p = box(0.1, 0.8, 0.1, M.std({ map: concreteTex(52, [0.2, 0.5]) })); p.position.set(i * 0.45, 1.15, 1.0); RV.scene.add(p); }
    const deck = box(6, 0.3, 1.2, M.std({ map: concreteTex(53, [2, 0.5]) })); deck.position.set(0, 0.6, 1.5); RV.scene.add(deck);
    // la escuela al otro lado del río
    const sch = box(9, 4, 2, M.std({ color: 0x1a1c22, roughness: 1 })); sch.position.set(2, 2, -18); RV.scene.add(sch);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const wn = box(0.8, 0.9, 0.05, new THREE.MeshBasicMaterial({ color: 0x050608 })); wn.position.set(-1.2 + i * 1.3, 1.2 + j * 1.6, -16.97); RV.scene.add(wn); }
    const moon = new THREE.DirectionalLight(0x9fb0d8, 1.3); moon.position.set(-4, 8, -12); RV.scene.add(moon);
    RV.scene.add(new THREE.HemisphereLight(0x405070, 0x05070a, 0.6));
    const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(170,190,230,1)'), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); glint.scale.set(1.2, 6, 1); glint.position.set(-1.5, 0.02, -8); RV.scene.add(glint);
    RV.key = makeKey(); RV.key.scale.setScalar(1.6); RV.scene.add(RV.key);
    RV.rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 40), new THREE.MeshBasicMaterial({ color: 0xa8b8d8, transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -PI / 2; m.position.set(0.2, 0.01, -1.6); RV.scene.add(m); return m; });
    RV.drops = makeDust(40, 0.03, v3(0.2, 0.2, -1.6), v3(0.5, 0.4, 0.5), 3, 0xc8d4f0, 0); RV.scene.add(RV.drops);
    RV.kid = makeFigure({ male: true, gown: 0x55657a, skin: 0xcbb8a6, hair: 0x6a5a48, pants: 0x2a2c31 }); RV.kid.root.scale.setScalar(0.66); RV.scene.add(RV.kid.root);
  }

  // =================== LA ESCUELA (fuera) ===================
  const E = { scene: new THREE.Scene() };
  E.scene.background = new THREE.Color(0x0b0f16); E.scene.fog = new THREE.FogExp2(0x0e131c, 0.08);
  {
    const ground = plane(40, 40, M.std({ map: concreteTex(61, [1, 1]), color: 0x5a5a5a }), 2); ground.rotation.x = -PI / 2; E.scene.add(ground);
    const fac = plane(18, 7, M.std({ map: plasterTex(62, [1, 1], '#6a6458'), roughness: 1 }), 2); fac.position.set(0, 3.5, -6); E.scene.add(fac);
    const winM = new THREE.MeshBasicMaterial({ color: 0x07080b }), frM = M.std({ color: 0x2a2620 });
    for (let i = 0; i < 7; i++) for (let j = 0; j < 2; j++) {
      const x = -6 + i * 2, y = 2.6 + j * 2.4;
      const fr = box(1.25, 1.55, 0.06, frM); fr.position.set(x, y, -5.98); E.scene.add(fr);
      const wn = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.4), winM); wn.position.set(x, y, -5.94); E.scene.add(wn);
      const bar = box(0.04, 1.4, 0.04, frM); bar.position.set(x, y, -5.92); E.scene.add(bar);
    }
    // ventana baja
    const lf = box(1.1, 0.75, 0.06, frM); lf.position.set(1.0, 0.55, -5.97); E.scene.add(lf);
    const lw = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.6), new THREE.MeshBasicMaterial({ color: 0x020203 })); lw.position.set(1.0, 0.55, -5.93); E.scene.add(lw);
    const roof = box(18.5, 0.4, 1.0, M.std({ color: 0x1a1816 })); roof.position.set(0, 7.0, -5.6); E.scene.add(roof);
    const moon = new THREE.DirectionalLight(0x8fa2d0, 2.6); moon.position.set(5, 10, 8); E.scene.add(moon);
    E.scene.add(new THREE.HemisphereLight(0x5a6a88, 0x08090c, 1.1));
    // valla y árboles secos
    for (let i = -10; i <= 10; i++) { const p = box(0.04, 1.3, 0.04, M.std({ color: 0x1a1a1a, metalness: 0.5 })); p.position.set(i * 0.5, 0.65, 3.5); E.scene.add(p); }
    const rl = box(10.5, 0.04, 0.04, M.std({ color: 0x1a1a1a })); rl.position.set(0, 1.25, 3.5); E.scene.add(rl);
    E.t1 = makeTorch(E.scene, true); E.t2 = makeTorch(E.scene);
    E.nar = makeFigure(NARC); E.vec = makeFigure(VECC); E.scene.add(E.nar.root, E.vec.root);
    E.dust = makeDust(200, 0.03, v3(0, 2, -1), v3(12, 4, 10), 13, 0xb8c8e8, 0.3); E.scene.add(E.dust);
  }

  // =================== EL AULA y EL CUARTO DE LIMPIEZA ===================
  const A = { scene: new THREE.Scene() };
  A.scene.background = new THREE.Color(0x020203); A.scene.fog = new THREE.FogExp2(0x05070a, 0.09);
  {
    const wallM = M.std({ map: plasterTex(71, [1, 1], '#7e7866'), roughness: 1 });
    const R = makeRoom({ w: 7, d: 8, h: 3, wallMat: wallM, floorMat: M.std({ map: woodTex(72, [1, 1]), roughness: 0.75 }), ceilMat: M.std({ map: plasterTex(73, [1, 1]) }), skip: { back: true } });
    A.scene.add(R.group);
    // pared del fondo con el hueco de la puerta (x 1.35..2.25)
    const segL = plane(4.85, 3, wallM); segL.position.set(-1.075, 1.5, -4); A.scene.add(segL);
    const segR = plane(1.25, 3, wallM); segR.position.set(2.875, 1.5, -4); A.scene.add(segR);
    const lin = plane(0.9, 0.95, wallM); lin.position.set(1.8, 2.525, -4); A.scene.add(lin);
    const frM = M.std({ color: 0x3a3226, roughness: 0.8 });
    for (const x of [1.32, 2.28]) { const f = box(0.06, 2.1, 0.1, frM); f.position.set(x, 1.05, -3.98); A.scene.add(f); }
    const fT = box(1.02, 0.06, 0.1, frM); fT.position.set(1.8, 2.08, -3.98); A.scene.add(fT);
    // cuarto de limpieza
    const cl = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 1.3), M.std({ map: plasterTex(74, [1, 1], '#5a554a'), side: THREE.BackSide })); cl.position.set(1.8, 1.2, -4.66); cl.receiveShadow = true; A.scene.add(cl);
    const shelf = box(1.3, 0.03, 0.3, frM); shelf.position.set(1.8, 1.6, -5.15); A.scene.add(shelf);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.25, 14), M.std({ color: 0x4a5560, metalness: 0.4 })); bucket.position.set(2.25, 0.125, -5.05); A.scene.add(bucket);
    const mop = box(0.025, 1.3, 0.025, M.std({ color: 0x6a5a40 })); mop.position.set(1.25, 0.65, -5.1); mop.rotation.z = 0.12; A.scene.add(mop);
    A.clL = new THREE.PointLight(0xb8c4e0, 0, 3, 2); A.clL.position.set(1.8, 2.0, -4.8); A.scene.add(A.clL);
    // puerta y cerradura
    A.hinge = new THREE.Group(); A.hinge.position.set(1.35, 0, -4.0); A.scene.add(A.hinge);
    const leaf = box(0.9, 2.04, 0.045, M.std({ color: 0x6a6350, roughness: 0.8 })); leaf.position.set(0.45, 1.04, 0); A.hinge.add(leaf);
    for (const y of [0.55, 1.5]) { const pn = box(0.7, 0.7, 0.01, M.std({ color: 0x5c5544 })); pn.position.set(0.45, y, 0.027); A.hinge.add(pn); }
    const plM = M.std({ color: 0x3a3632, metalness: 0.8, roughness: 0.4 });
    const lock = box(0.1, 0.18, 0.02, plM); lock.position.set(0.78, 1.0, 0.032); A.hinge.add(lock);
    A.khM = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    A.khM.alphaMap = KH; A.khM.transparent = true;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(0.016, 0.036), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: KH, transparent: true })); back.position.set(0.78, 0.98, 0.0425); A.hinge.add(back);
    const kh = new THREE.Mesh(new THREE.PlaneGeometry(0.016, 0.036), A.khM); kh.position.set(0.78, 0.98, 0.043); A.hinge.add(kh);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), plM); knob.position.set(0.8, 1.12, 0.06); A.hinge.add(knob);
    A.keyhole = () => { A.hinge.updateMatrixWorld(true); return kh.getWorldPosition(v3(0, 0, 0)); };
    // luz por debajo de la puerta
    A.gapM = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    const gap = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.012), A.gapM); gap.position.set(1.8, 0.006, -3.975); A.scene.add(gap);
    A.gapL = new THREE.PointLight(0xb8c4e0, 0, 1.2, 2); A.gapL.position.set(1.8, 0.08, -4.2); A.scene.add(A.gapL);
    A.feet = box(0.3, 0.01, 0.06, new THREE.MeshBasicMaterial({ color: 0x000000 })); A.feet.position.set(1.85, 0.007, -3.972); A.scene.add(A.feet);
    // pizarra
    const bd = plane(3.6, 1.25, M.std({ map: boardTex(), roughness: 0.9 }), 3.6); bd.position.set(-0.4, 1.55, 3.98); bd.rotation.y = PI; A.scene.add(bd);
    // ventanas (pared derecha) con luz de luna
    A.winM = new THREE.MeshBasicMaterial({ color: 0x334055, toneMapped: false });
    A.wins = [];
    for (const [z, y, h] of [[-2.3, 1.75, 1.3], [-0.2, 1.75, 1.3], [1.9, 0.75, 0.75]]) {
      const wn = new THREE.Mesh(new THREE.PlaneGeometry(1.2, h), A.winM); wn.position.set(3.49, y, z); wn.rotation.y = -PI / 2; A.scene.add(wn);
      const bx = box(0.05, h, 0.04, frM); bx.position.set(3.47, y, z); A.scene.add(bx);
      const by = box(0.05, 0.04, 1.2, frM); by.position.set(3.47, y, z); A.scene.add(by);
      const sp = new THREE.SpotLight(0x8ea4d8, 0, 9, 0.5, 0.6, 1.2); sp.position.set(3.3, y + 0.6, z); sp.target.position.set(-0.6, 0, z - 0.3); A.scene.add(sp, sp.target);
      A.wins.push(sp);
    }
    A.hemi = new THREE.HemisphereLight(0x46526a, 0x0a0806, 0.3); A.scene.add(A.hemi);
    A.sun = new THREE.DirectionalLight(0xffd8a0, 0); A.sun.position.set(8, 6, 2); A.scene.add(A.sun);
    // pupitres
    const dM = M.std({ color: 0x7a5c3a, roughness: 0.7 }), lM = M.std({ color: 0x2a2a2a, metalness: 0.5, roughness: 0.5 });
    const r = rng(77);
    for (const x of [-2.5, -1.1, 0.3]) for (const z of [-2.6, -1.2, 0.2, 1.6]) {
      const g = new THREE.Group();
      const tp = box(0.62, 0.035, 0.45, dM); tp.position.y = 0.72; g.add(tp);
      for (const [lx, lz] of [[-0.27, -0.19], [0.27, -0.19], [-0.27, 0.19], [0.27, 0.19]]) { const l = box(0.025, 0.72, 0.025, lM); l.position.set(lx, 0.36, lz); g.add(l); }
      const ch = new THREE.Group(); const cs = box(0.38, 0.03, 0.36, dM); cs.position.y = 0.43; ch.add(cs);
      const cb = box(0.38, 0.3, 0.03, dM); cb.position.set(0, 0.62, 0.18); ch.add(cb);
      for (const [lx, lz] of [[-0.17, -0.16], [0.17, -0.16], [-0.17, 0.16], [0.17, 0.16]]) { const l = box(0.02, 0.43, 0.02, lM); l.position.set(lx, 0.215, lz); ch.add(l); }
      ch.position.set(0, 0, 0.42); g.add(ch);
      if (r() < 0.25) { ch.rotation.x = -PI / 2; ch.position.set(0.1, 0.18, 0.75); }
      g.position.set(x + (r() - 0.5) * 0.15, 0, z + (r() - 0.5) * 0.12); g.rotation.y = PI + (r() - 0.5) * 0.25; A.scene.add(g);
    }
    for (let i = 0; i < 14; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.29), M.std({ color: 0xbab3a0, side: THREE.DoubleSide })); p.rotation.set(-PI / 2, 0, r() * PI); p.position.set(-3 + r() * 6, 0.002 + i * 0.0003, -3 + r() * 6); A.scene.add(p); }
    A.dust = makeDust(260, 0.022, v3(0.5, 1.4, -1.5), v3(6, 2.8, 6), 17, 0xd8e0f0, 0.35); A.scene.add(A.dust);
    A.fall = makeDust(90, 0.012, v3(1.75, 1.3, -3.0), v3(0.9, 0.9, 0.6), 23, 0xe0d8c8, 0); A.scene.add(A.fall);
    A.t1 = makeTorch(A.scene, true); A.t2 = makeTorch(A.scene);
    // personajes
    A.nar = makeFigure(NARC); A.vec = makeFigure(VECC); A.scene.add(A.nar.root, A.vec.root);
    A.mad = makeFigure({ gown: 0xb7ae9a, skin: 0xbdb3a6, hair: 0x3c3a36 }); eyeGlow(A.mad, 0.1, 'rgba(255,240,225,1)'); addSmile(A.mad); A.scene.add(A.mad.root);
    A.nin = makeFigure({ male: true, gown: 0x55657a, skin: 0xbdb3a6, hair: 0x2a2420, pants: 0x2a2c31 }); A.nin.root.scale.setScalar(0.62); eyeGlow(A.nin, 0.1, 'rgba(255,240,225,1)'); addGapMouth(A.nin); A.scene.add(A.nin.root);
    A.kNar = makeFigure({ male: true, gown: 0x7a5a4a, skin: 0xcbb8a6, hair: 0x15100c, pants: 0x2a2c31 }); A.kNar.root.scale.setScalar(0.62); A.scene.add(A.kNar.root);
    A.kVec = makeFigure({ male: true, gown: 0x55657a, skin: 0xcbb8a6, hair: 0x6a5a48, pants: 0x2a2c31 }); A.kVec.root.scale.setScalar(0.64); A.scene.add(A.kVec.root);
    // polvo gris sobre la madre y el niño
    for (const f of [A.mad, A.nin]) f.root.traverse((o) => { if (o.isMesh && o.material !== f.eyeM && o.material.color && o.material.isMeshStandardMaterial) { o.material = o.material.clone(); o.material.color.lerp(new THREE.Color(0x5e5a54), 0.65); } });
    A.sheet = makeLetter(letterTex(21, 3)); A.scene.add(A.sheet);
    A.key = makeKey(); A.scene.add(A.key);
    A.tooth = makeTooth(); A.tooth.scale.setScalar(1.3); A.scene.add(A.tooth);
  }
  const ALL = () => [A.nar, A.vec, A.mad, A.nin, A.kNar, A.kVec];
  function school(t, o = {}) {
    A.dust.userData.update(t); A.fall.userData.update(t * 3, 2); A.fall.material.opacity = o.fall ?? 0;
    const past = o.past ?? 0;
    A.hemi.intensity = lerp(0.3, 1.5, past); A.hemi.color.set(past ? 0xfff0d8 : 0x46526a);
    A.sun.intensity = 2.2 * past;
    A.winM.color.set(past ? 0xfff2d0 : 0x334055);
    A.wins.forEach((s) => { s.intensity = past ? 40 : 6 * (o.moon ?? 1); s.color.set(past ? 0xffe0a8 : 0x8ea4d8); });
    A.hinge.rotation.y = o.door ?? 0;
    A.clL.intensity = o.cl ?? 0;
    const g = o.gap ?? 0; A.gapM.color.setRGB(0.75 * g, 0.8 * g, 0.95 * g); A.gapL.intensity = 0.5 * g; A.feet.visible = (o.feet ?? 0) > 0;
    A.khM.color.setRGB(0.8, 0.85, 1).multiplyScalar(o.kh ?? 0);
    ALL().forEach((f) => { f.root.visible = false; standPose(f); f.root.rotation.set(0, 0, 0); setEyes(f, 0); });
    A.mad.smile.scale.set(1, 1, 1); A.mad.smile.visible = false; A.nin.setMouth(0);
    A.sheet.visible = false; A.key.visible = false; A.tooth.visible = false;
    A.t1.off(); A.t2.off();
  }
  const front = (f, dist, side = 0, dy = 0) => {
    const hp = headPos(f), ry = f.root.rotation.y, fw = v3(Math.sin(ry), 0, Math.cos(ry)), rt = v3(Math.cos(ry), 0, -Math.sin(ry));
    return hp.clone().addScaledVector(fw, dist).addScaledVector(rt, side).add(v3(0, dy, 0));
  };
  const put = (f, x, z, ry) => { f.root.visible = true; f.root.position.set(x, 0, z); f.root.rotation.set(0, ry, 0); };
  // linterna en la mano derecha de un personaje, apuntando a un punto
  const holdTorch = (tr, f, tg, on = 1, beam = 0.05) => {
    f.armR.sh.rotation.set(-1.2, 0, -0.1); f.armR.el.rotation.set(-0.2, 0, 0);
    tr.set(handPos(f), tg, on, beam);
  };

  const shots = [];
  const mk = (name, scene, start, end, fov, fn) => { const c = cam(fov); shots.push({ name, start, end, scene, camera: c, update: (t) => fn(t, c) }); };

  // ---------- GANCHO / MINIATURA: el cuarto abierto, la madre y el niño mirándote, la hoja en el suelo ----------
  mk('hook', A.scene, -20, -19, 50, (th, c) => {
    school(th, { door: 1.75, cl: 0.6, moon: 0.0, gap: 0 }); A.hemi.intensity = 0.12;
    A.t2.set(v3(1.75, 0.25, -2.7), v3(1.75, 1.55, -3.75), 0.4, 0.0);
    put(A.mad, 1.62, -3.75, -0.08); put(A.nin, 2.1, -3.65, -0.15); setEyes(A.mad, 1); setEyes(A.nin, 1);
    A.mad.smile.visible = true; A.mad.smile.scale.set(1.25, 1, 1);
    A.mad.armL.sh.rotation.set(-0.25, 0, 0.35); A.nin.armR.sh.rotation.set(-0.2, 0, -0.3);
    A.sheet.visible = true; A.sheet.position.set(1.55, 0.004, -2.3); A.sheet.rotation.set(-PI / 2, 0, 0.35);
    A.t1.set(v3(0.9, 1.0, -0.2), v3(1.6, 0.0, -2.4), 0.9, 0.07);
    const kick = pulse(th, 0.12, 6), push = th >= 0.12 ? 1 - Math.exp(-(th - 0.12) * 3) : 0;
    look(c, v3(1.5, 0.85, lerp(-1.55, -1.75, push)), v3(1.85, 1.3, -3.8)); setFov(c, 50); shake(c, th, 0.02 * kick, 3);
    return { exposure: 1.75, ...NIGHT, flash: kick * 0.25, aberr: 1.5 + kick * 4, vig: 1.2 };
  });

  // ---------- 1. la primera carta ----------
  mk('carta', H.scene, 0, 3.85, 40, (t, c) => {
    house(t); floorLetter(H.letter, 0.15, -1.45, 0.25);
    const k = ease(range(t, 0, 3.85));
    const up = smooth(range(t, 2.6, 3.85));
    look(c, v3(0.15 + 0.1 * k, lerp(0.75, 0.45, k), lerp(-1.05, -1.15, k)), v3(lerp(0.15, 0.125, up), lerp(0.0, 0.21, up), lerp(-1.45, -2.0, up))); handheld(c, t, 0.004);
    return { exposure: 1.7, ...HOUSE, fadeIn: 0.6 };
  });
  // ---------- 2. mi madre llevaba doce años muerta ----------
  mk('madre', H.scene, 3.85, 6.95, 46, (t, c) => {
    house(t, { ghost: 0.5 * smooth(range(t, 4.6, 6.2)), flick: 0.4 });
    H.chair.rotation.x = 0.05 * Math.sin(t * 2.2);
    const k = ease(range(t, 3.85, 6.95));
    look(c, v3(lerp(1.3, 1.0, k), 1.25, lerp(1.6, 1.1, k)), v3(-1.3, 1.0, -1.45)); handheld(c, t, 0.005);
    const hit = pulse(t, T.dead + 0.9, 5);
    return { exposure: 1.75, ...HOUSE, aberr: hit * 2, fadeIn: 0.05 };
  });
  // ---------- 3. el tercer ladrillo y el diente caliente ----------
  mk('ladrillo', H.scene, 6.95, 10.3, 34, (t, c) => {
    const out = smooth(range(t, 6.95, 7.9));
    const w = smooth(range(t, 8.0, 8.6)) * (0.75 + 0.25 * Math.sin(t * 7));
    house(t, { brick: out, warm: w });
    const k = ease(range(t, 6.95, 10.3));
    look(c, v3(lerp(-0.05, 0.02, k), lerp(0.42, 0.3, k), lerp(-1.5, -1.72, k)), v3(0.125, 0.19, -2.0)); handheld(c, t, 0.0025);
    const hit = pulse(t, 8.3, 4);
    return { exposure: 1.8, ...HOUSE, flash: hit * 0.12, aberr: hit * 2, fadeIn: 0.05 };
  });
  // ---------- 4. sin firma · papel de colegio ----------
  mk('firma', H.scene, 10.3, 12.0, 34, (t, c) => {
    house(t); floorLetter(H.letter, 0.15, -1.45, 0.25);
    const k = ease(range(t, 10.3, 12.0));
    const lp = v3(0.15, 0.003, -1.45);
    look(c, v3(lp.x + lerp(-0.02, 0.06, k), 0.33, lp.z + lerp(0.0, 0.1, k)), v3(lp.x + lerp(0.0, 0.05, k), 0, lp.z + lerp(-0.02, 0.1, k)));
    return { exposure: 1.75, ...HOUSE, fadeIn: 0.05 };
  });
  mk('papel', H.scene, 12.0, 14.9, 44, (t, c) => {
    house(t);
    H.nar.root.visible = true; standPose(H.nar); H.nar.root.position.set(0.4, 0, -0.6); H.nar.root.rotation.set(0, PI - 0.3, 0);
    H.nar.armL.sh.rotation.set(-1.05, 0, 0.25); H.nar.armR.sh.rotation.set(-1.05, 0, -0.25); H.nar.armL.el.rotation.x = H.nar.armR.el.rotation.x = -0.6; H.nar.neckG.rotation.x = 0.35;
    const hp = headPos(H.nar);
    const fwd = v3(Math.sin(PI - 0.3), 0, Math.cos(PI - 0.3));
    H.letter.visible = true; H.letter.position.copy(hp).addScaledVector(fwd, 0.42).add(v3(0, -0.36, 0)); H.letter.lookAt(hp); H.letter.rotateX(-0.2);
    const k = ease(range(t, 12.0, 14.9));
    look(c, hp.clone().add(v3(lerp(0.35, 0.28, k), 0.12, lerp(0.35, 0.22, k))), H.letter.position); handheld(c, t, 0.004);
    return { exposure: 1.8, ...HOUSE, fadeIn: 0.05 };
  });
  mk('margen', H.scene, 14.9, 16.8, 30, (t, c) => {
    house(t); floorLetter(H.letter, 0.15, -1.45, 0);
    const k = ease(range(t, 14.9, 16.8));
    // recorre la línea roja del margen (x del papel = 78/512)
    const mx = 0.15 - 0.105 + 0.21 * 78 / 512;
    const z = lerp(-1.56, -1.36, k);
    look(c, v3(mx + 0.05, 0.16, z + 0.08), v3(mx, 0, z));
    return { exposure: 1.75, ...HOUSE, fadeIn: 0.05, fadeOut: 0.1 };
  });

  // ---------- 5. el buzón del vecino ----------
  mk('buzon', C.scene, 16.8, 21.1, 44, (t, c) => {
    corridor(t, { fill: 1.6, fillAt: v3(0.2, 2.1, 0.6) });
    put(C.nar, 0.55, 0.95, PI / 2);
    const reach = smooth(range(t, 17.4, 18.2)) - smooth(range(t, 19.6, 20.6));
    C.nar.armR.sh.rotation.set(-1.35 * reach, 0, -0.1); C.nar.neckG.rotation.x = -0.1;
    const pull = smooth(range(t, 18.3, 19.4));
    C.mailLetter.visible = true; C.mailLetter.position.set(1.0 - 0.18 * pull, 1.56 + 0.02 * pull, 0.8); C.mailLetter.rotation.set(0, PI / 2, PI / 2 - 0.1 + 0.3 * pull);
    if (pull > 0.95) C.mailLetter.position.copy(handPos(C.nar)).add(v3(0.02, 0.06, 0));
    const k = ease(range(t, 16.8, 21.1));
    look(c, v3(lerp(-0.6, -0.4, k), 1.5, lerp(-0.7, -0.3, k)), v3(0.9, 1.35, 0.9)); handheld(c, t, 0.006);
    return { exposure: 1.7, ...HOUSE, fadeIn: 0.05 };
  });
  // ---------- 6. la tabla de la cocina ----------
  mk('cocina', K.scene, 21.1, 24.0, 46, (t, c) => {
    K.dust.userData.update(t);
    put(K.vec, 0.62, 0.3, -PI / 2); kneelPose(K.vec, 0); K.vec.spine.rotation.x = 0.75; K.vec.neckG.rotation.x = 0.3;
    K.vec.armR.sh.rotation.set(-0.9, 0, 0); K.vec.armL.sh.rotation.set(-0.7, 0, 0); K.vec.armR.el.rotation.x = K.vec.armL.el.rotation.x = -0.1;
    K.pivot.rotation.z = -1.2 * smooth(range(t, 22.2, 23.4)); K.key.visible = true; K.key.position.set(0.25, 0.006, 0.32); K.key.rotation.set(PI / 2, 0, 0.5);
    const k = ease(range(t, 21.1, 24.0));
    look(c, v3(lerp(-0.5, -0.35, k), lerp(1.9, 1.7, k), lerp(1.3, 1.1, k)), v3(0.35, 0.1, 0.3)); setFov(c, 50); handheld(c, t, 0.005);
    return { exposure: 1.75, ...HOUSE, fadeIn: 0.05 };
  });
  mk('llave', K.scene, 24.0, 25.5, 30, (t, c) => {
    K.dust.userData.update(t);
    put(K.vec, 0.62, 0.3, -PI / 2); kneelPose(K.vec, 0); K.vec.spine.rotation.x = 0.75; K.vec.neckG.rotation.x = 0.3; K.vec.armR.sh.rotation.set(-0.9, 0, 0);
    K.pivot.rotation.z = -1.2; K.key.visible = true;
    const k = ease(range(t, 24.0, 25.5));
    K.key.position.set(0.25, 0.006, 0.32); K.key.rotation.set(PI / 2, 0, 0.5);
    look(c, v3(lerp(0.05, 0.12, k), lerp(0.36, 0.26, k), 0.62), v3(0.25, 0, 0.32));
    const hit = pulse(t, T.key + 0.25, 5);
    return { exposure: 1.85, ...HOUSE, aberr: hit * 2, flash: hit * 0.08, fadeIn: 0.05 };
  });
  mk('reconoce', K.scene, 25.5, 27.7, 34, (t, c) => {
    K.dust.userData.update(t);
    put(K.vec, 0.62, 0.3, -PI / 2); kneelPose(K.vec, 0); K.vec.spine.rotation.x = 0.15; K.vec.neckG.rotation.x = 0.1;
    K.vec.armR.sh.rotation.set(-1.25, 0, 0.25); K.vec.armR.el.rotation.x = -0.9;
    K.key.visible = true; K.pivot.rotation.z = -1.2;
    const hp = headPos(K.vec), hand = handPos(K.vec);
    K.key.position.copy(hand).add(v3(0, 0.03, 0)); K.key.rotation.set(0, 0, PI / 2);
    const k = ease(range(t, 25.5, 27.7));
    look(c, v3(hp.x - lerp(1.2, 0.85, k), hp.y + 0.02, hp.z + lerp(0.45, 0.3, k)), v3(hp.x, hp.y - 0.12, hp.z));
    return { exposure: 1.8, ...HOUSE, vig: 1.25, fadeIn: 0.05, fadeOut: 0.12 };
  });
  // ---------- 7. la tiré al río (recuerdo) ----------
  mk('rio', RV.scene, 27.7, 32.0, 50, (t, c) => {
    put(RV.kid, -0.2, 1.35, PI); RV.kid.root.position.y = 0.75; RV.kid.root.rotation.y = PI;
    const thr = smooth(range(t, 28.2, 28.7));
    RV.kid.armR.sh.rotation.set(-1.6 * thr - 0.3 * (1 - thr), 0, 0);
    const kf = range(t, 28.6, T.splash);
    const hand = handPos(RV.kid);
    const p = v3(lerp(hand.x, 0.2, kf), lerp(hand.y, 0.0, kf * kf) + 0.6 * Math.sin(kf * PI) * 0.4, lerp(hand.z, -1.6, kf));
    RV.key.visible = t < T.splash; RV.key.position.copy(t < 28.6 ? hand : p); RV.key.rotation.set(t * 6, t * 3, 0);
    RV.rings.forEach((m, i) => { const a = t - T.splash - i * 0.25; m.material.opacity = a > 0 ? 0.6 * Math.exp(-a * 1.3) : 0; const s = a > 0 ? 0.05 + a * 0.5 : 0.01; m.scale.set(s, s, s); });
    RV.drops.userData.update(t * 2); RV.drops.material.opacity = 0.7 * pulse(t, T.splash, 4);
    const k = ease(range(t, 27.7, 32.0));
    const fol = smooth(range(t, 28.7, 29.7));
    look(c, v3(lerp(0.7, 0.9, k), lerp(0.45, 0.35, k), lerp(-4.2, -4.6, k)), v3(lerp(-0.2, 0.2, fol), lerp(1.9, 0.2, fol), lerp(1.3, -1.6, fol)));
    handheld(c, t, 0.006);
    const hit = pulse(t, T.splash, 5);
    return { exposure: 1.9, ...PAST, flash: hit * 0.1, glitch: 0.12 + 0.3 * pulse(t, 27.7, 8), aberr: 1 + hit * 2, fadeIn: 0.05, fadeOut: 0.15 };
  });

  // ---------- 8. le pregunté qué abría · se metió en casa ----------
  const NX = -0.62, NZ = -2.35;
  mk('pregunta', C.scene, 32.0, 36.5, 44, (t, c) => {
    corridor(t);
    put(C.nar, 0.3, -1.6, -PI / 2 - 0.5); put(C.vec, NX, NZ, PI / 2 + 0.3);
    C.vec.armR.el.rotation.x = -1.1; C.vec.armR.sh.rotation.x = -0.4;
    C.key.visible = true; C.key.position.copy(handPos(C.vec)); C.key.rotation.set(0, 0, -PI / 2);
    const turn = smooth(range(t, 35.2, 36.4)); C.vec.root.rotation.y = lerp(PI / 2 + 0.3, -PI / 2 - 0.2, turn);
    C.nar.neckG.rotation.y = 0.0;
    const k = ease(range(t, 32.0, 36.5));
    look(c, v3(lerp(0.75, 0.6, k), 1.3, lerp(0.2, -0.3, k)), v3(-0.45, 1.25, -2.4)); handheld(c, t, 0.006);
    return { exposure: 1.7, ...HOUSE, fadeIn: 0.05 };
  });
  mk('portazo', C.scene, 36.5, 39.4, 40, (t, c) => {
    corridor(t);
    const w = smooth(range(t, 36.6, 37.9));
    put(C.vec, lerp(NX, -1.75, w), lerp(NZ, -2.55, w), -PI / 2 - 0.2); walkPose(C.vec, t * 6.5, w < 1 ? 1 : 0);
    const open = 1.25 * (smooth(range(t, 36.5, 36.9)) - smooth(range(t, 38.0, 38.45)) * 1);
    nDoor.pivot.rotation.y = Math.max(0, open); nDoor.warm.intensity = 1.2 * Math.max(0, open);
    if (t > 38.45) C.vec.root.visible = false;
    look(c, v3(0.75, 1.55, -1.0), v3(-1.1, 1.2, -2.55)); handheld(c, t, 0.006);
    shake(c, t, 0.025 * pulse(t, 38.45, 7), 4);
    return { exposure: 1.7, ...HOUSE, flash: 0.08 * pulse(t, 38.45, 8), fadeIn: 0.05 };
  });
  // ---------- 9. cada vez que pasaba delante de su puerta ----------
  mk('pasa', C.scene, 39.4, 42.3, 46, (t, c) => {
    corridor(t, { flick: 0.3 });
    const k = range(t, 39.4, 42.6);
    put(C.nar, 0.15, lerp(1.2, -1.4, k), PI); walkPose(C.nar, t * 5.5, 0.8);
    const hp = headPos(C.nar);
    look(c, v3(hp.x + 0.35, hp.y + 0.15, hp.z + 1.3), v3(-0.6, 1.1, -2.9)); handheld(c, t, 0.006);
    return { exposure: 1.7, ...HOUSE, fadeIn: 0.05 };
  });
  mk('oreja', C.scene, 42.3, 45.15, 40, (t, c) => {
    corridor(t, { flick: 0.3, slot: 0.5 });
    const k = smooth(range(t, 42.3, 43.6));
    put(C.nar, lerp(0.05, -0.72, k), lerp(-1.6, -2.75, k), lerp(PI, -PI / 2, k)); walkPose(C.nar, t * 5.5, 1 - k);
    C.nar.spine.rotation.x = 0.15 * k; C.nar.neckG.rotation.set(0.15 * k, 0, 0.25 * k);
    const hp = headPos(C.nar);
    look(c, v3(0.55, 1.45, -3.6), v3(lerp(-0.4, -0.9, k), lerp(1.4, 1.25, k), -2.75)); handheld(c, t, 0.006);
    return { exposure: 1.7, ...HOUSE, vig: 1.2, fadeIn: 0.05 };
  });
  // ---------- 10. probaba la llave en la cerradura ----------
  mk('cerradura', C.scene, 45.15, 48.7, 30, (t, c) => {
    // la luz de dentro se ve por el ojo de la cerradura y la tapa la llave al moverse
    const j = 0.5 + 0.5 * Math.sin(t * 9) * Math.sin(t * 3.7);
    corridor(t, { flick: 0.3, slot: 0.25 + 0.75 * j, fill: 2.5, fillAt: v3(-0.6, 1.3, -2.5) });
    const kh = v3(-1.091, 0.885, -2.85);
    const k = ease(range(t, 45.15, 48.7));
    look(c, v3(kh.x + lerp(0.38, 0.2, k), kh.y + 0.03, kh.z + lerp(0.22, 0.12, k)), kh); shake(c, t, 0.0015 * j, 7);
    return { exposure: 1.7, ...HOUSE, vig: 1.3, fadeIn: 0.05 };
  });
  mk('dentro', C.scene, 48.7, 53.0, 44, (t, c) => {
    corridor(t, { slot: 0 });
    nDoor.warm.intensity = 3.0 * (1 - 0.3 * flicker(t, 9, 1)); nDoor.warm.position.set(-2.6, 1.9, -2.2);
    put(C.vec, -1.48, -2.8, PI / 2); C.vec.armR.sh.rotation.set(-1.05, 0, 0.35); C.vec.armR.el.rotation.x = -0.35; C.vec.neckG.rotation.x = 0.25; C.vec.spine.rotation.x = 0.1;
    const kh = v3(-1.16, 0.885, -2.85);
    const turn = (t < T.half ? 1.1 * smooth(range(t, 48.9, T.half)) : 1.1 * (1 - smooth(range(t, T.half + 0.9, T.half + 1.4)))) + 0.05 * Math.sin(t * 13) * (t > T.half && t < T.half + 0.9 ? 1 : 0);
    C.key.visible = true; C.key.position.set(kh.x - 0.045, kh.y, kh.z); C.key.rotation.set(turn, 0, 0);
    const k = ease(range(t, 48.7, 53.0));
    look(c, v3(lerp(-3.0, -2.85, k), 1.7, lerp(-1.6, -1.75, k)), v3(-1.25, 0.95, -2.85)); setFov(c, 60); handheld(c, t, 0.004);
    return { exposure: 1.85, ...HOUSE, vig: 1.3, fadeIn: 0.05, fadeOut: 0.15 };
  });
  // ---------- 11. la misma carta a los dos ----------
  mk('dos', C.scene, 53.0, 57.7, 46, (t, c) => {
    corridor(t, { flick: 0.2, fill: 1.2, fillAt: v3(0, 1.0, lerp(-2.4, -4.8, range(t, 53, 57.7))) });
    C.l1.visible = true; C.l1.position.set(-0.95, 0.003, -2.6); C.l1.rotation.set(-PI / 2, 0, 1.3);
    const sl = smooth(range(t, 54.6, 55.6));
    C.l2.visible = true; C.l2.position.set(lerp(1.15, 0.92, sl), 0.003, -5.55); C.l2.rotation.set(-PI / 2, 0, -1.4);
    const k = ease(range(t, 53.0, 57.7));
    const pan = smooth(range(t, 54.4, 56.0));
    look(c, v3(lerp(0.25, 0.1, k), 0.55, lerp(-1.4, -3.4, k)), v3(lerp(-0.95, 0.9, pan), 0, lerp(-2.6, -5.55, pan))); handheld(c, t, 0.004);
    return { exposure: 1.75, ...HOUSE, fadeIn: 0.05 };
  });
  // ---------- 12. no decía dónde buscar · «traed lo que os llevasteis» ----------
  const LP = v3(0.15, 0.003, -1.45);
  mk('buscar', H.scene, 57.7, 61.35, 36, (t, c) => {
    house(t, { flick: 0.2 }); floorLetter(H.letter2, LP.x, LP.z, 0.08);
    const k = ease(range(t, 57.7, 61.35));
    look(c, v3(LP.x + 0.02, lerp(0.62, 0.48, k), LP.z + 0.08), v3(LP.x, 0, LP.z - 0.01)); handheld(c, t, 0.003);
    return { exposure: 1.75, ...HOUSE, fadeIn: 0.08 };
  });
  mk('traed', H.scene, 61.35, 65.0, 30, (t, c) => {
    house(t, { flick: 0.6 }); floorLetter(H.letter2, LP.x, LP.z, 0.08);
    H.ink.position.set(LP.x, 0.004, LP.z); H.ink.rotation.set(-PI / 2, 0, 0.08); H.ink.material.opacity = smooth(range(t, T.bring + 0.2, 64.4));
    const k = ease(range(t, 61.35, 65.0));
    look(c, v3(LP.x + 0.01, lerp(0.36, 0.26, k), LP.z + 0.05), v3(LP.x, 0, LP.z - 0.06));
    const hit = pulse(t, T.bring, 4);
    shake(c, t, 0.006 * hit, 5);
    return { exposure: 1.8, ...HOUSE, flash: hit * 0.18, aberr: 1 + hit * 4, glitch: hit * 0.5, fadeOut: 0.4 };
  });

  // ---------- 13. la escuela vacía ----------
  function outside(t) {
    E.dust.userData.update(t); standPose(E.nar); standPose(E.vec);
  }
  mk('escuela', E.scene, 65.0, 68.1, 46, (t, c) => {
    outside(t);
    const w = range(t, 65.0, 68.1);
    put(E.nar, lerp(0.2, 0.7, w), lerp(1.8, -3.4, w), PI); walkPose(E.nar, t * 5.5, 0.8);
    put(E.vec, lerp(1.2, 1.5, w), lerp(2.3, -3.0, w), PI); walkPose(E.vec, t * 5.5 + 1, 0.8);
    holdTorch(E.t1, E.nar, v3(1.0, 0.6, -6), 1, 0.06); holdTorch(E.t2, E.vec, v3(1.0, 0.9 + 0.3 * Math.sin(t), -6), 1, 0.06);
    const k = ease(w);
    look(c, v3(lerp(-1.5, -1.0, k), lerp(1.6, 1.4, k), lerp(5.5, 4.4, k)), v3(0.6, lerp(3.4, 1.4, k), -6)); handheld(c, t, 0.006);
    return { exposure: 2.0, ...NIGHT, fadeIn: 0.25 };
  });
  // ---------- 14. una ventana baja (desde dentro del aula) ----------
  mk('ventana', A.scene, 68.1, 69.75, 50, (t, c) => {
    school(t);
    const k = smooth(range(t, 68.2, 69.75));
    put(A.nar, lerp(4.0, 3.0, k), 1.85, -PI / 2); A.nar.root.position.y = lerp(0.15, 0, k);
    A.nar.spine.rotation.x = lerp(1.0, 0.2, k); A.nar.legL.hp.rotation.x = -1.2 * (1 - k); A.nar.legR.hp.rotation.x = -0.3 * (1 - k);
    holdTorch(A.t1, A.nar, v3(0.5, 0.3, 1.0), 1, 0.05);
    look(c, v3(0.9, 1.1, 0.2), v3(3.2, 0.7, 1.85)); handheld(c, t, 0.006);
    return { exposure: 1.85, ...NIGHT, fadeIn: 0.05 };
  });
  // ---------- 15. al fondo del aula, la puerta del cuarto de limpieza ----------
  mk('aula', A.scene, 69.75, 72.4, 50, (t, c) => {
    school(t);
    const w = range(t, 69.75, 72.4);
    put(A.nar, 2.0, lerp(0.8, -0.6, w), PI); walkPose(A.nar, t * 5, 0.7);
    put(A.vec, 2.8, lerp(1.6, 0.2, w), PI + 0.2); walkPose(A.vec, t * 5 + 1.5, 0.7);
    holdTorch(A.t1, A.nar, v3(lerp(0.0, 1.8, smooth(w)), 0.8, -4.0), 1, 0.05); holdTorch(A.t2, A.vec, v3(lerp(-1.5, 1.6, smooth(w)), 1.2, -3.8), 1, 0.05);
    const k = ease(w);
    look(c, v3(lerp(1.6, 1.5, k), 1.75, lerp(2.9, 2.0, k)), v3(lerp(0.0, 1.6, k), 1.1, -4.0)); handheld(c, t, 0.006);
    return { exposure: 1.85, ...NIGHT, fadeIn: 0.05 };
  });
  mk('cerrojo', A.scene, 72.4, 76.45, 34, (t, c) => {
    school(t);
    const kh = A.keyhole();
    A.t1.set(v3(1.4, 1.4, -1.4), kh.clone().add(v3(0, 0.05, 0)), 1, 0.04);
    const k = ease(range(t, 72.4, 76.45));
    look(c, v3(kh.x - lerp(0.5, 0.12, k), kh.y + lerp(0.25, 0.04, k), kh.z + lerp(1.6, 0.45, k)), kh); handheld(c, t, 0.004);
    return { exposure: 1.85, ...NIGHT, vig: 1.25, fadeIn: 0.05 };
  });
  // ---------- 16. me pidió el diente ----------
  function pair(t) {
    put(A.nar, 1.35, -2.35, PI * 0.82); put(A.vec, 2.45, -2.7, -PI * 0.62);
    A.vec.armR.sh.rotation.set(-1.05, 0, 0.3); A.vec.armR.el.rotation.x = -0.3;
    holdTorch(A.t1, A.nar, v3(1.9, 0.9, -3.95), 1, 0.015);
    A.vec.armL.sh.rotation.set(-0.9, 0, 0.2); A.t2.set(handPos(A.vec, false), v3(1.8, 0.4, -3.6), 0.9, 0.015);
  }
  mk('diente', A.scene, 76.45, 82.0, 44, (t, c) => {
    school(t); pair(t);
    A.nar.armL.sh.rotation.set(-0.9, 0, 0.1); A.nar.armL.el.rotation.x = -0.6;
    A.tooth.visible = true; A.tooth.position.copy(handPos(A.nar, false)).add(v3(0, 0.03, 0));
    const look2 = smooth(range(t, 78.8, 79.6)); A.vec.neckG.rotation.y = 0.9 * look2;     // mira hacia la ventana: quiere irse
    const k = ease(range(t, 76.45, 82.0));
    look(c, v3(lerp(3.2, 3.0, k), 1.45, lerp(-1.3, -1.6, k)), v3(1.85, 1.15, -2.55)); handheld(c, t, 0.006);
    return { exposure: 1.85, ...NIGHT, fadeIn: 0.05 };
  });
  // ---------- 17. alguien deslizó una hoja por debajo de la puerta ----------
  mk('hoja', A.scene, 82.0, 88.1, 40, (t, c) => {
    const g = smooth(range(t, 82.3, 83.4));
    school(t, { gap: g, feet: t > 83.6 ? 1 : 0 });
    A.t1.set(v3(1.3, 1.3, -1.6), v3(1.8, 0.1, -3.9), 0.15, 0.01);
    const sl = smooth(range(t, T.slide, 86.6));
    A.sheet.visible = true; A.sheet.position.set(1.85, 0.003, lerp(-4.2, -3.72, sl)); A.sheet.rotation.set(-PI / 2, 0, 0.1);
    const k = ease(range(t, 82.0, 88.1));
    look(c, v3(lerp(1.6, 1.75, k), lerp(0.35, 0.28, k), lerp(-2.6, -3.0, k)), v3(1.85, 0.05, -3.85)); handheld(c, t, 0.003);
    const hit = pulse(t, T.slide, 3);
    return { exposure: 1.7, ...NIGHT, aberr: hit * 2, vig: 1.3, fadeIn: 0.05 };
  });
  mk('letra', A.scene, 88.1, 91.2, 32, (t, c) => {
    school(t, { gap: 0.3 });
    A.t1.set(v3(1.7, 1.0, -3.0), v3(1.85, 0, -3.72), 0.18, 0.0);
    A.sheet.visible = true; A.sheet.position.set(1.85, 0.003, -3.72); A.sheet.rotation.set(-PI / 2, 0, 0.1);
    const k = ease(range(t, 88.1, 91.2));
    look(c, v3(1.86, lerp(0.42, 0.3, k), -3.62), v3(1.85, 0, -3.74));
    return { exposure: 1.85, ...NIGHT, tint: [1.0, 0.95, 0.9], fadeIn: 0.05 };
  });
  // ---------- 18. «Dijiste que ibas a volver por mí» (un ojo en la cerradura) ----------
  mk('dijiste', A.scene, 91.2, 95.3, 32, (t, c) => {
    school(t, { gap: 0.6, kh: 0.0 });
    const kh = A.keyhole();
    A.t1.set(v3(1.6, 1.3, -2.0), kh, 0.5, 0.02);
    const k = ease(range(t, 91.2, 95.3));
    look(c, v3(kh.x - 0.02, kh.y + 0.01, kh.z + lerp(0.6, 0.18, k)), kh);
    A.khM.color.setRGB(1, 0.95, 0.9).multiplyScalar(smooth(range(t, T.said, T.said + 0.25)) * (1 - 0.6 * flicker(t, 4, 1)));
    const hit = pulse(t, T.said, 4);
    return { exposure: 1.9, ...NIGHT, flash: hit * 0.12, aberr: 1 + hit * 3, glitch: hit * 0.25, vig: 1.35, fadeIn: 0.05 };
  });
  // ---------- 19. yo nunca había estado en esa escuela ----------
  mk('nunca', A.scene, 95.3, 99.4, 40, (t, c) => {
    school(t, { gap: 0.6 }); pair(t);
    A.t1.set(handPos(A.nar), v3(1.85, 0.0, -3.72), 1, 0.03);
    const hp = headPos(A.nar);
    const k = ease(range(t, 95.3, 99.4));
    A.t2.set(hp.clone().add(v3(0.3, -0.6, -0.5)), hp, 0.25, 0);
    look(c, front(A.nar, lerp(1.0, 0.65, k), 0.25, 0.05), v3(hp.x, hp.y - 0.02, hp.z)); handheld(c, t, 0.005);
    return { exposure: 1.9, ...NIGHT, vig: 1.25, fadeIn: 0.05 };
  });
  mk('toca', A.scene, 99.4, 101.7, 40, (t, c) => {
    school(t, { gap: 0.6 });
    A.sheet.visible = true; A.sheet.position.set(1.85, 0.003, -3.72); A.sheet.rotation.set(-PI / 2, 0, 0.1);
    put(A.nar, 1.8, -3.05, PI); kneelPose(A.nar, 0); A.nar.spine.rotation.x = 0.5; A.nar.neckG.rotation.x = 0.4;
    const reach = smooth(range(t, 99.5, T.touch)); A.nar.armR.sh.rotation.set(-0.4 - 0.9 * reach, 0, 0); A.nar.armR.el.rotation.x = -0.2;
    A.t1.set(v3(1.3, 0.7, -2.8), v3(1.85, 0, -3.72), 0.9, 0.02);
    look(c, v3(1.2, 0.55, -3.3), v3(1.85, 0.12, -3.7)); handheld(c, t, 0.004);
    const hit = pulse(t, T.touch, 3);
    return { exposure: 1.9, ...NIGHT, flash: hit * 0.85, aberr: hit * 5, glitch: hit * 0.4, fadeIn: 0.05 };
  });
  // ---------- 20. RECUERDO: el sabor a sangre, la llave, el niño encerrado ----------
  mk('sangre', A.scene, 101.7, 104.05, 40, (t, c) => {
    school(t, { past: 1, door: 0 });
    put(A.kNar, 2.0, -2.2, PI * 0.85); A.kNar.armL.sh.rotation.set(-2.2, 0, -0.35); A.kNar.armL.el.rotation.x = -1.5; A.kNar.neckG.rotation.x = 0.2; A.kNar.spine.rotation.x = 0.2;
    const hp = headPos(A.kNar);
    const k = ease(range(t, 101.7, 104.05));
    look(c, front(A.kNar, lerp(1.4, 1.1, k), 0.35, 0.1), v3(hp.x, hp.y - 0.2, hp.z)); handheld(c, t, 0.007);
    const r = smooth(range(t, T.blood + 0.6, T.blood + 1.2)) * (1 - smooth(range(t, 103.6, 104.05)));
    return { exposure: 2.0, tint: [1.25 + 0.5 * r, 1.0 - 0.45 * r, 0.74 - 0.35 * r], desat: 0.6, grain: 0.15, glitch: 0.15 + 0.35 * pulse(t, 101.7, 6), aberr: 2 + 3 * r, fadeIn: 0.05 };
  });
  mk('quita', A.scene, 104.05, 107.1, 42, (t, c) => {
    school(t, { past: 1 });
    put(A.kNar, 1.6, -2.5, PI / 2 + 0.2); put(A.kVec, 2.35, -2.45, -PI / 2 + 0.1);
    A.kNar.armR.sh.rotation.set(-1.2, 0, 0); A.kNar.armR.el.rotation.x = -0.3;
    const g = smooth(range(t, 104.8, 105.4));
    A.kVec.armR.sh.rotation.set(-1.3 * g + -0.1, 0, 0); A.kVec.armR.el.rotation.x = -0.4;
    const pull = smooth(range(t, 105.4, 106.0));
    A.kVec.root.position.x = 2.35 + 0.35 * pull;
    A.key.visible = true;
    A.key.position.copy(pull < 0.05 ? handPos(A.kNar) : handPos(A.kVec)); A.key.rotation.set(0, 0, 0.3);
    const k = ease(range(t, 104.05, 107.1));
    look(c, v3(lerp(2.0, 1.95, k), 1.0, lerp(-0.6, -0.9, k)), v3(2.05, 0.6, -2.5)); handheld(c, t, 0.007);
    return { exposure: 2.0, ...PAST, glitch: 0.12 + 0.3 * pulse(t, 104.05, 6), aberr: 1.5, fadeIn: 0.05 };
  });
  mk('entra', A.scene, 107.1, 110.0, 44, (t, c) => {
    const w = smooth(range(t, 107.2, 109.4));
    school(t, { past: 1, door: 1.6, cl: 0.4 });
    put(A.mad, lerp(1.0, 1.85, w), lerp(-2.2, -4.55, w), PI - 0.2 * (1 - w)); walkPose(A.mad, t * 5.5, 1 - smooth(range(t, 109.2, 109.6)));
    const k = ease(range(t, 107.1, 110.0));
    look(c, v3(lerp(0.4, 0.6, k), 1.5, lerp(0.2, -0.6, k)), v3(1.7, 1.1, -4.2)); handheld(c, t, 0.007);
    return { exposure: 2.0, ...PAST, glitch: 0.12 + 0.3 * pulse(t, 107.1, 6), aberr: 1.5, fadeIn: 0.05 };
  });
  mk('encerrado', A.scene, 110.0, 114.0, 42, (t, c) => {
    const close = smooth(range(t, 110.1, 111.1));
    school(t, { past: 1, door: 1.6 * (1 - close), cl: 0.4 });
    put(A.mad, 1.85, -4.55, PI);
    put(A.kNar, 2.55, -3.45, PI + 0.4); A.kNar.armR.sh.rotation.set(-1.3, 0, 0.2);
    put(A.kVec, 2.9, -2.6, PI + 0.6); A.kVec.armR.sh.rotation.set(-0.3, 0, 0); A.key.visible = true; A.key.position.copy(handPos(A.kVec));
    const hit = pulse(t, 111.1, 6);
    look(c, v3(0.6, 1.3, -1.4), v3(2.0, 0.9, -3.9)); handheld(c, t, 0.006); shake(c, t, 0.03 * hit, 8);
    const out = smooth(range(t, 112.8, 114.0));
    return { exposure: 2.0 - 1.0 * out, ...PAST, glitch: 0.15 + 0.5 * hit + 0.6 * out, flash: hit * 0.2, aberr: 1.5 + 3 * out, fadeIn: 0.05 };
  });

  // ---------- 21. le hice un gesto · giró la llave ----------
  mk('gesto', A.scene, 114.0, 116.1, 40, (t, c) => {
    school(t, { gap: 0.3 }); pair(t);
    A.nar.neckG.rotation.set(0.25 * Math.sin(range(t, 114.3, 115.0) * PI), 0, 0);
    A.key.visible = true; A.key.position.copy(handPos(A.vec)); A.key.rotation.set(0, 0, -PI / 2);
    const hp = headPos(A.nar);
    A.t2.set(hp.clone().add(v3(0.3, -0.6, -0.5)), hp, 0.25, 0);
    look(c, front(A.nar, 1.4, -0.5, 0.1), v3(lerp(hp.x, 2.3, 0.4), hp.y - 0.15, lerp(hp.z, -2.8, 0.4))); handheld(c, t, 0.005);
    return { exposure: 1.9, ...NIGHT, fadeIn: 0.12 };
  });
  mk('abre', A.scene, 116.1, 119.2, 36, (t, c) => {
    const open = smooth(range(t, T.open, 118.9));
    school(t, { door: 1.3 * open, cl: 0.12 });
    const kh = A.keyhole();
    put(A.vec, 2.6, -3.25, PI + 0.5); A.vec.armR.sh.rotation.set(-1.2, 0, 0.45);
    A.key.visible = true; A.key.position.copy(kh).add(v3(0, 0, 0.05)); A.key.rotation.set(0, PI / 2, PI / 2 * smooth(range(t, T.turn, T.turn + 0.3)));
    A.t1.set(v3(1.2, 1.5, -1.6), v3(1.75, 1.0, -4.3), 1, 0.05);
    const k = ease(range(t, 116.1, 119.2));
    look(c, v3(lerp(1.1, 1.25, k), 1.35, lerp(-1.6, -2.1, k)), v3(1.8, 1.1, -4.2)); handheld(c, t, 0.005);
    const hit = pulse(t, T.turn, 6);
    return { exposure: 1.9, ...NIGHT, aberr: hit * 2, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 22. salen del brazo ----------
  const madAt = (k) => { put(A.mad, lerp(1.7, 1.65, k), lerp(-4.55, -3.3, k), 0); put(A.nin, lerp(2.0, 2.05, k), lerp(-4.5, -3.2, k), 0); A.mad.armL.sh.rotation.set(0.12, 0, 0.42); A.nin.armR.sh.rotation.set(0.1, 0, -0.3); };
  mk('salen', A.scene, 119.2, 122.15, 44, (t, c) => {
    school(t, { door: 1.75, cl: 0.25, fall: 0.6 });
    const w = smooth(range(t, 119.3, 121.8)); madAt(w);
    walkPose(A.mad, t * 3.5, 0.35 * (1 - w)); walkPose(A.nin, t * 3.5 + 1, 0.35 * (1 - w)); A.mad.armL.sh.rotation.set(0.12, 0, 0.42); A.nin.armR.sh.rotation.set(0.1, 0, -0.3);
    A.t1.set(v3(1.3, 1.45, -1.2), v3(1.85, 1.0, -3.8), 1, 0.06);
    look(c, v3(1.45, 1.35, -0.9), v3(1.85, 0.95, -3.9)); handheld(c, t, 0.006);
    return { exposure: 1.9, ...NIGHT, vig: 1.25, fadeIn: 0.05 };
  });
  mk('polvo', A.scene, 122.15, 125.3, 34, (t, c) => {
    school(t, { door: 1.75, cl: 0.25, fall: 0.9 }); madAt(1);
    A.fall.position.set(0, 0.2, -0.2);
    A.t1.set(v3(1.4, 1.5, -1.5), v3(1.8, 1.25, -3.25), 1, 0.03);
    const a = headPos(A.mad), b = headPos(A.nin), m = a.clone().lerp(b, 0.5);
    const k = ease(range(t, 122.15, 125.3));
    setFov(c, 42); look(c, v3(m.x - 0.05, a.y - 0.2, m.z + lerp(1.8, 1.5, k)), v3(m.x, a.y - 0.3, m.z)); handheld(c, t, 0.004);
    return { exposure: 1.95, ...NIGHT, desat: 0.45, fadeIn: 0.05 };
  });
  // ---------- 23. me miró y sonrió · creí que me había perdonado ----------
  mk('sonrie', A.scene, 125.3, 128.8, 30, (t, c) => {
    school(t, { door: 1.75, cl: 0.25, fall: 0.5 }); madAt(1);
    A.mad.smile.visible = true; A.mad.smile.scale.set(lerp(0.5, 1.15, smooth(range(t, 126.6, 127.4))), 1, 1);
    A.mad.neckG.rotation.set(0.05, 0.12, 0.08);
    A.t1.set(v3(1.4, 1.5, -1.5), v3(1.65, 1.45, -3.25), 1, 0.02);
    const hp = headPos(A.mad);
    const k = ease(range(t, 125.3, 128.8));
    look(c, v3(hp.x - 0.08, hp.y, hp.z + lerp(0.9, 0.6, k)), hp);
    return { exposure: 1.95, ...NIGHT, desat: 0.4, vig: 1.25, fadeIn: 0.05 };
  });
  mk('perdon', A.scene, 128.8, 131.65, 40, (t, c) => {
    school(t, { door: 1.75, cl: 0.25 }); pair(t);
    A.t1.set(handPos(A.nar), v3(1.8, 0.2, -3.4), 1, 0.03);
    A.nar.neckG.rotation.x = -0.05 * smooth(range(t, 129.0, 130.0)); A.nar.armR.sh.rotation.x = -1.2 + 0.4 * smooth(range(t, 129.2, 130.4));
    const hp = headPos(A.nar);
    const k = ease(range(t, 128.8, 131.65));
    A.t2.set(hp.clone().add(v3(0.3, -0.6, -0.5)), hp, 0.25, 0);
    look(c, front(A.nar, lerp(0.85, 0.65, k), -0.15, 0.02), hp); handheld(c, t, 0.004);
    return { exposure: 1.9, ...NIGHT, fadeIn: 0.05 };
  });
  // ---------- 24. el niño abrió la boca: un hueco en la encía ----------
  mk('boca', A.scene, 131.65, 133.75, 34, (t, c) => {
    school(t, { door: 1.75, cl: 0.25, fall: 0.4 }); madAt(1);
    A.nin.setMouth(smooth(range(t, 132.0, 133.2)));
    A.t1.set(v3(1.5, 1.2, -1.8), v3(2.05, 1.0, -3.2), 1, 0.02);
    const hp = headPos(A.nin);
    const k = ease(range(t, 131.65, 133.75));
    look(c, v3(hp.x + 0.3, hp.y - 0.03, hp.z + lerp(0.75, 0.5, k)), hp); handheld(c, t, 0.003);
    return { exposure: 1.95, ...NIGHT, desat: 0.4, vig: 1.25, fadeIn: 0.05 };
  });
  mk('hueco', A.scene, 133.75, 136.3, 26, (t, c) => {
    school(t, { door: 1.75, cl: 0.25 }); madAt(1);
    A.nin.setMouth(1);
    A.t1.set(v3(1.6, 1.3, -1.8), v3(2.05, 0.95, -3.2), 0.25, 0);
    A.nin.root.updateMatrixWorld(true); const mp = A.nin.mouthG.getWorldPosition(v3(0, 0, 0));
    const k = ease(range(t, 133.75, 136.3));
    look(c, v3(mp.x + 0.02, mp.y + 0.005, mp.z + lerp(0.26, 0.17, k)), mp);
    const hit = pulse(t, T.gap, 4);
    shake(c, t, 0.004 * hit, 3);
    return { exposure: 1.6, ...NIGHT, desat: 0.35, flash: hit * 0.15, aberr: 1 + hit * 4, glitch: hit * 0.3, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 25. detrás de mí, el vecino soltó la llave ----------
  mk('suelta', A.scene, 136.3, 139.7, 40, (t, c) => {
    school(t, { door: 1.75, cl: 0.25 }); pair(t);
    put(A.vec, 2.5, -2.2, PI + 0.4);
    A.vec.armR.sh.rotation.set(-0.5, 0, 0.1); A.vec.armR.el.rotation.x = -0.4;
    const hand = handPos(A.vec);
    const f = range(t, T.drop, T.drop + 0.42);
    const bounce = t > T.drop + 0.42 ? 0.03 * Math.abs(Math.sin((t - T.drop - 0.42) * 14)) * Math.exp(-(t - T.drop - 0.42) * 6) : 0;
    A.key.visible = true; A.key.position.set(hand.x, lerp(hand.y, 0.012, f * f) + bounce, hand.z); A.key.rotation.set(f * 3, 0, f > 0.99 ? PI / 2 : 0.5 + f * 2);
    if (f > 0.99) A.key.rotation.set(PI / 2, 0, 0.7);
    const k = ease(range(t, 136.3, 139.7));
    look(c, v3(hand.x - 0.5, lerp(0.9, 0.35, smooth(range(t, T.drop, T.drop + 0.5))), hand.z + 0.75), v3(hand.x, lerp(hand.y, 0.05, smooth(range(t, T.drop, T.drop + 0.45))), hand.z)); handheld(c, t, 0.004);
    shake(c, t, 0.01 * pulse(t, T.drop + 0.42, 8), 6);
    return { exposure: 1.9, ...NIGHT, fadeIn: 0.05 };
  });
  // ---------- 26. sin dejar de sonreír ----------
  mk('sonriendo', A.scene, 139.7, 144.4, 36, (t, c) => {
    school(t, { door: 1.75, cl: 0.25, fall: 0.3, moon: 0.6 }); madAt(1);
    A.mad.smile.visible = true; A.mad.smile.scale.set(1.15, 1, 1);
    A.mad.neckG.rotation.set(0.05, 0.12, 0.08 + 0.18 * smooth(range(t, 141.0, 143.5)));
    A.t1.set(v3(1.4, 1.5, -1.5), v3(1.8, 1.3, -3.25), 0.9, 0.02);
    const a = headPos(A.mad), b = headPos(A.nin), m = a.clone().lerp(b, 0.35);
    const k = ease(range(t, 139.7, 144.4));
    look(c, v3(m.x, m.y - 0.15, m.z + lerp(2.0, 1.1, k)), v3(m.x, m.y - 0.15, m.z)); handheld(c, t, 0.003);
    return { exposure: 1.9, ...NIGHT, desat: 0.4, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 27. «Hijo,» (mira al niño) ----------
  mk('hijo', A.scene, 144.4, 146.25, 34, (t, c) => {
    school(t, { door: 1.75, cl: 0.25, moon: 0.6 }); madAt(1);
    A.mad.smile.visible = true; A.mad.smile.scale.set(1.15, 1, 1);
    const turn = smooth(range(t, 144.45, 145.0));
    A.mad.neckG.rotation.set(0.05 + 0.4 * turn, 0.6 * turn, -0.15 * turn);
    A.nin.neckG.rotation.x = -0.3 * turn;
    A.t1.set(v3(1.4, 1.5, -1.5), v3(1.8, 1.3, -3.25), 0.9, 0.02);
    const a = headPos(A.mad), b = headPos(A.nin), m = a.clone().lerp(b, 0.5);
    look(c, v3(m.x + 0.45, m.y - 0.1, m.z + 1.1), v3(m.x, m.y + 0.05, m.z)); handheld(c, t, 0.003);
    return { exposure: 1.9, ...NIGHT, desat: 0.4, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 28. «¿quién es ese señor que te ha traído el diente?» ----------
  mk('final', A.scene, 146.25, 150.6, 40, (t, c) => {
    school(t, { door: 1.75, cl: 0.25, moon: 0.5 }); madAt(1);
    A.mad.smile.visible = true; A.mad.smile.scale.set(1.25, 1, 1);
    const turn = smooth(range(t, 146.3, 147.2));
    A.mad.neckG.rotation.set(0.45 * (1 - turn), 0.6 * (1 - turn), -0.15 * (1 - turn) + 0.15 * turn);
    const e = smooth(range(t, 147.0, 147.5)); setEyes(A.mad, e); setEyes(A.nin, smooth(range(t, 147.6, 148.0)));
    A.nin.neckG.rotation.x = -0.3 * (1 - turn); A.nin.setMouth(smooth(range(t, 147.6, 148.2)));
    const lunge = smooth(range(t, T.last, T.last + 0.35));
    A.mad.root.position.z = -3.25 + 1.0 * lunge; A.mad.spine.rotation.x = 0.3 * lunge; A.mad.armL.sh.rotation.set(-1.3 * lunge, 0, 0.2);
    A.t1.set(v3(1.4, 1.5, -1.5), v3(1.7, 1.3, -3.25), 1, 0.02);
    const hp = headPos(A.mad);
    const k = ease(range(t, 146.25, T.last));
    look(c, v3(lerp(1.4, 1.55, k), lerp(1.45, 1.5, k), lerp(-1.6, -2.15, k) + 0.6 * lunge), hp);
    const hit = pulse(t, T.last, 5);
    shake(c, t, 0.004 + 0.03 * hit, 11);
    return { exposure: 1.75, tint: [1.1, 0.88, 0.85], desat: 0.35, flash: hit * 0.3, aberr: 1 + hit * 5, glitch: 0.1 + hit * 0.5, vig: 1.3, hardEnd: T.end, fadeIn: 0.05 };
  });

  return shots.sort((a, b) => a.start - b.start);
}
