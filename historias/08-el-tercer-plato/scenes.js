// «El tercer plato»: el faro en la roca, la cocina con tres platos, la sala de la lámpara con la bitácora,
// el dormitorio de literas y los recuerdos en sepia. El relevo es un maniquí con un chubasquero amarillo.
import * as THREE from 'three';
import {
  clamp, lerp, smooth, ease, range, v3, noise1, flicker, canvasTex, rng, makeFigure, M, box, makeClock,
  woodTex, plasterTex, radialSprite, makeDust, walkPose, grain, stains,
} from '/motor/src/builders.js';
import { PI, cam, look, shake, handheld, setFov, pulse, standPose, seatPose, plane, makeRoom, eyeGlow, setEyes } from '/motor/src/kit.js';
import { T } from './timeline.js';

const WARM = { tint: [1.1, 0.96, 0.82], desat: 0.3 };
const NIGHT = { tint: [0.84, 0.95, 1.14], desat: 0.32 };
const SEPIA = { tint: [1.28, 1.0, 0.68], desat: 0.85, grain: 0.11, vig: 1.45 };
const COAT = { male: true, gown: 0xc9a12e, skin: 0xcbb8a6, hair: 0x1a120c, pants: 0x23252a };

// ---------- ayudas ----------
function holedWall(w, h, holes, mat) {
  const g = new THREE.Group();
  const xs = [-w / 2]; holes.forEach((o) => xs.push(o.a, o.b)); xs.push(w / 2);
  for (let i = 0; i < xs.length; i += 2) { const a = xs[i], b = xs[i + 1]; if (b - a > 0.001) { const p = plane(b - a, h, mat); p.position.set((a + b) / 2, h / 2, 0); g.add(p); } }
  for (const o of holes) {
    if (o.y0 > 0) { const p = plane(o.b - o.a, o.y0, mat); p.position.set((o.a + o.b) / 2, o.y0 / 2, 0); g.add(p); }
    if (o.y1 < h) { const p = plane(o.b - o.a, h - o.y1, mat); p.position.set((o.a + o.b) / 2, (o.y1 + h) / 2, 0); g.add(p); }
  }
  return g;
}
function noShadow(obj) { obj.traverse((o) => { if (o.isMesh) o.castShadow = false; }); }
const put = (f, x, z, ry, y = 0) => { f.root.visible = true; f.root.position.set(x, y, z); f.root.rotation.set(0, ry, 0); };
const headPos = (f) => { f.root.updateMatrixWorld(true); return f.head.getWorldPosition(v3(0, 0, 0)); };
// hacia dónde mira un objeto de rotación ry (los maniquíes miran a +z)
const fwd = (ry) => v3(Math.sin(ry), 0, Math.cos(ry));

// mano para primeros planos (palma + dedos)
function makeHand() {
  const g = new THREE.Group();
  const m = M.std({ color: 0xcbb8a6, roughness: 0.6 });
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), m); palm.scale.set(1, 1.15, 0.36); g.add(palm);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.06 - Math.abs(i - 1.5) * 0.01, 4, 10), m); f.position.set(-0.03 + i * 0.02, 0.085 - Math.abs(i - 1.5) * 0.006, 0); f.rotation.z = (i - 1.5) * 0.06; g.add(f); }
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.045, 4, 10), m); th.position.set(-0.058, 0.0, 0.006); th.rotation.z = 0.8; g.add(th);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.22, 16), M.std({ color: COAT.gown, roughness: 0.55 })); sleeve.position.y = -0.17; g.add(sleeve);
  return { g, m };
}
function makePen() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0045, 0.14, 12), M.std({ color: 0x0c0c0e, roughness: 0.3, metalness: 0.4 })); body.position.y = 0.07; g.add(body);
  const nib = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.016, 10), M.std({ color: 0xb8923a, metalness: 0.9, roughness: 0.25 })); nib.rotation.x = PI; nib.position.y = -0.008; g.add(nib);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.008, 12), M.std({ color: 0xb8923a, metalness: 0.9, roughness: 0.25 })); band.position.y = 0.1; g.add(band);
  return g;
}

// ---------- la letra de la bitácora: renglones ilegibles, tes con la barra larga y ladeada ----------
function scribble(g, x0, x1, y, r, amp = 1, tes = true) {
  let x = x0;
  while (x < x1 - 40) {
    const wlen = 50 + r() * 150, end = Math.min(x1, x + wlen);
    g.beginPath(); g.moveTo(x, y);
    let px = x;
    while (px < end) {
      px += 5 + r() * 4;
      const up = r() < 0.12 ? -(20 + r() * 14) : r() < 0.08 ? 16 + r() * 8 : (r() - 0.5) * 14;
      g.lineTo(px + (r() - 0.5) * 3 * amp, y + up * 0.8 + (r() - 0.5) * 2.5 * amp);
    }
    g.stroke();
    if (tes && r() < 0.45) {   // una «t»: palo alto y barra larga que sube hacia la derecha
      const tx = x + 10 + r() * (end - x - 20);
      g.beginPath(); g.moveTo(tx, y + 6); g.lineTo(tx - 2, y - 34); g.stroke();
      g.beginPath(); g.moveTo(tx - 14, y - 18); g.quadraticCurveTo(tx + 10, y - 22, tx + 34, y - 31); g.stroke();
    }
    x = end + 18 + r() * 16;
  }
}
const PAGE = { w: 2048, h: 1400, top: 150, lh: 58, lx: [90, 1078], rx: [960, 1950] };
const lineY = (i) => PAGE.top + i * PAGE.lh;
function bookTex() {
  return canvasTex(PAGE.w, PAGE.h, (g, w, h) => {
    const r = rng(808);
    g.fillStyle = '#d9cfb2'; g.fillRect(0, 0, w, h);
    stains(g, w, h, 14, r, '120,90,40', 0.18);
    const sp = g.createLinearGradient(w / 2 - 70, 0, w / 2 + 70, 0); sp.addColorStop(0, 'rgba(0,0,0,0)'); sp.addColorStop(0.5, 'rgba(60,40,10,0.45)'); sp.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sp; g.fillRect(w / 2 - 70, 0, 140, h);
    g.strokeStyle = 'rgba(120,140,170,0.35)'; g.lineWidth = 2;
    for (let i = 0; i < 22; i++) { const y = lineY(i) + 10; g.beginPath(); g.moveTo(60, y); g.lineTo(w / 2 - 50, y); g.moveTo(w / 2 + 50, y); g.lineTo(w - 60, y); g.stroke(); }
    g.strokeStyle = 'rgba(150,40,30,0.4)'; g.beginPath(); g.moveTo(170, 0); g.lineTo(170, h); g.moveTo(w / 2 + 130, 0); g.lineTo(w / 2 + 130, h); g.stroke();
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(38,26,16,0.92)'; g.lineWidth = 4;
    for (let i = 0; i < 21; i++) scribble(g, 190, 960, lineY(i), r, 1 + i * 0.04);          // página izquierda
    for (let i = 0; i < 14; i++) scribble(g, w / 2 + 150, 1950, lineY(i), r, 1.6 + i * 0.08);  // derecha: cada vez más temblorosa
    grain(g, w, h, 14, r);
  });
}
// renglón suelto con tinta todavía húmeda (se revela de izquierda a derecha)
function inkLine(seed, len = 900) {
  const tex = canvasTex(1024, 80, (g) => {
    const r = rng(seed);
    g.clearRect(0, 0, 1024, 80); g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(10,14,40,1)'; g.lineWidth = 5;
    scribble(g, 10, len, 52, r, 1.3);
  }, { repeat: [1, 1] });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  return tex;
}

export function buildAllShots() {
  // ======================================================================
  // EXTERIOR: el mar, la roca, el faro, la casa, el muelle y las barcazas
  // ======================================================================
  const EX = { scene: new THREE.Scene() };
  const EXBG = new THREE.Color(0x060a12);
  EX.scene.background = EXBG.clone(); EX.scene.fog = new THREE.FogExp2(0x0a111c, 0.011);
  {
    const S = EX.scene;
    // mar
    const geo = new THREE.PlaneGeometry(220, 220, 150, 150); geo.rotateX(-PI / 2);
    EX.seaGeo = geo; EX.seaBase = Float32Array.from(geo.attributes.position.array);
    EX.sea = new THREE.Mesh(geo, M.std({ color: 0x0a1722, roughness: 0.22, metalness: 0.35 })); EX.sea.receiveShadow = false; S.add(EX.sea);
    // roca
    const rockM = M.std({ color: 0x3a3a3c, roughness: 0.95, flatShading: true });
    const isl = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 12, 3.2, 18, 2), rockM); isl.position.y = 0.4; S.add(isl);
    const r = rng(41);
    for (let i = 0; i < 26; i++) {
      const a = r() * PI * 2, d = 9 + r() * 4, s = 1 + r() * 2.2;
      const k = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), rockM); k.position.set(Math.cos(a) * d, 0.2 + r() * 1.2, Math.sin(a) * d); k.rotation.set(r() * 3, r() * 3, r() * 3); S.add(k);
    }
    // el faro
    const towerTex = canvasTex(64, 512, (g, w, h) => { g.fillStyle = '#d8d4c8'; g.fillRect(0, 0, w, h); g.fillStyle = '#8a1c18'; g.fillRect(0, h * 0.18, w, h * 0.16); g.fillRect(0, h * 0.55, w, h * 0.16); grain(g, w, h, 20, rng(4)); });
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 13, 28), M.std({ map: towerTex, roughness: 0.9 })); tower.position.set(0, 8.5, -2); S.add(tower);
    const ironM = M.std({ color: 0x1a1c1e, roughness: 0.6, metalness: 0.5 });
    const gal = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.16, 28), ironM); gal.position.set(0, 15.05, -2); S.add(gal);
    const rail = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.03, 6, 40), ironM); rail.rotation.x = PI / 2; rail.position.set(0, 15.95, -2); S.add(rail);
    for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; const p = box(0.03, 0.9, 0.03, ironM); p.position.set(Math.cos(a) * 1.75, 15.5, -2 + Math.sin(a) * 1.75); S.add(p); }
    EX.glassM = new THREE.MeshStandardMaterial({ color: 0x223040, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.2 });
    const lant = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.8, 16, 1, true), EX.glassM); lant.position.set(0, 16.05, -2); S.add(lant);
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; const p = box(0.06, 1.8, 0.06, ironM); p.position.set(Math.cos(a) * 1.0, 16.05, -2 + Math.sin(a) * 1.0); S.add(p); }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.9, 16), M.std({ color: 0x2a0e0c, roughness: 0.6 })); roof.position.set(0, 17.4, -2); S.add(roof);
    EX.lensM = M.std({ color: 0x55585a, roughness: 0.2, metalness: 0.3, emissive: 0xffd890, emissiveIntensity: 0 });
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.0, 16), EX.lensM); lens.position.set(0, 16.0, -2); S.add(lens);
    EX.lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(255,236,190,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); EX.lampGlow.scale.setScalar(5); EX.lampGlow.position.set(0, 16.0, -2); S.add(EX.lampGlow);
    EX.lampL = new THREE.PointLight(0xffe0a0, 0, 45, 1.2); EX.lampL.position.set(0, 16.0, -2); S.add(EX.lampL);
    // el haz que gira
    EX.beam = new THREE.Group(); EX.beam.position.set(0, 16.0, -2); S.add(EX.beam);
    EX.beamM = new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (const s of [1, -1]) { const cg = new THREE.ConeGeometry(4.5, 60, 24, 1, true); cg.translate(0, -30, 0); cg.rotateZ(s * PI / 2); EX.beam.add(new THREE.Mesh(cg, EX.beamM)); }
    // la casa
    const wallM = M.std({ map: plasterTex(81, [2, 1], '#9e9a90'), roughness: 1 });
    const house = new THREE.Group(); house.position.set(4.6, 2, 3); S.add(house);
    const body = box(5, 2.8, 3.5, wallM); body.position.y = 1.4; house.add(body);
    const roofM = M.std({ color: 0x3a2420, roughness: 0.9 });
    for (const s of [-1, 1]) { const rr = box(5.4, 0.14, 2.1, roofM); rr.position.set(0, 3.25, s * 0.9); rr.rotation.x = s * 0.5; house.add(rr); }
    EX.winM = new THREE.MeshBasicMaterial({ color: 0x0c1218 });
    for (const x of [-1.5, 1.6]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.9), EX.winM); w.position.set(x, 1.6, 1.76); house.add(w); }
    EX.doorP = new THREE.Group(); EX.doorP.position.set(-0.45, 0, 1.76); house.add(EX.doorP);
    const door = box(0.9, 2.05, 0.06, M.std({ color: 0x2c3a40, roughness: 0.8 })); door.position.set(0.45, 1.025, 0.03); EX.doorP.add(door);
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.05), new THREE.MeshBasicMaterial({ color: 0x010101 })); hole.position.set(0, 1.025, 1.751); house.add(hole);
    // el muelle
    const woodM = M.std({ map: woodTex(83, [1, 6]), roughness: 0.9, color: 0x6a5a48 });
    const deck = box(2, 0.14, 14, woodM); deck.position.set(3, 1.93, 15.5); S.add(deck);
    for (let z = 9; z <= 22; z += 2.2) for (const x of [2.1, 3.9]) { const p = box(0.2, 2.6, 0.2, woodM); p.position.set(x, 0.7, z); S.add(p); }
    // barcazas (la de mi llegada y la del próximo relevo)
    const mkBarge = () => {
      const g = new THREE.Group(); S.add(g);
      const hull = box(1.6, 0.9, 4.0, M.std({ color: 0x3a1e18, roughness: 0.8 })); hull.position.y = 0.3; g.add(hull);
      const cab = box(1.2, 0.95, 1.2, M.std({ color: 0x8a8a80, roughness: 0.8 })); cab.position.set(0, 1.2, -0.6); g.add(cab);
      const mast = box(0.06, 1.6, 0.06, ironM); mast.position.set(0, 2.2, -0.6); g.add(mast);
      const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(255,200,120,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); lamp.scale.setScalar(0.9); lamp.position.set(0, 2.95, -0.6); g.add(lamp);
      const l = new THREE.PointLight(0xffb060, 2.5, 12, 1.5); l.position.set(0, 2.9, -0.6); g.add(l);
      return { g, lamp, l };
    };
    EX.barge = mkBarge(); EX.barge2 = mkBarge();
    // la luna
    EX.moonS = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(220,230,255,1)'), transparent: true, fog: false, depthWrite: false })); EX.moonS.scale.setScalar(9); EX.moonS.position.set(-40, 45, -90); S.add(EX.moonS);
    EX.moon = new THREE.DirectionalLight(0x9fb2d8, 1.4); EX.moon.position.set(-30, 40, -60); S.add(EX.moon);
    EX.hemi = new THREE.HemisphereLight(0x3a4a66, 0x05070a, 0.7); S.add(EX.hemi);
    EX.bolt = new THREE.DirectionalLight(0xdfe8ff, 0); EX.bolt.position.set(20, 40, 30); S.add(EX.bolt);
    EX.fill = new THREE.PointLight(0xffc888, 0, 14, 1.3); S.add(EX.fill);
    // personajes: yo y el próximo relevo (el mismo abrigo)
    EX.nar = makeFigure(COAT); EX.nw = makeFigure(COAT); S.add(EX.nar.root, EX.nw.root);
    // lluvia
    const RN = 1800;
    EX.rainPos = new Float32Array(RN * 6); EX.rainSeed = []; for (let i = 0; i < RN; i++) EX.rainSeed.push([r(), r(), r(), 0.7 + r() * 0.6]);
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(EX.rainPos, 3));
    EX.rainM = new THREE.LineBasicMaterial({ color: 0xaab8d0, transparent: true, opacity: 0, depthWrite: false });
    EX.rain = new THREE.LineSegments(rg, EX.rainM); EX.rain.frustumCulled = false; S.add(EX.rain);
    // la ola por encima del fanal: espuma que sube y cae
    const SN = 2600; EX.sprayPos = new Float32Array(SN * 3); EX.spraySeed = []; for (let i = 0; i < SN; i++) EX.spraySeed.push([r() * PI * 2, 1.2 + r() * 6, r(), r()]);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(EX.sprayPos, 3));
    EX.sprayM = new THREE.PointsMaterial({ color: 0xdfe8f0, size: 0.35, map: radialSprite(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    EX.spray = new THREE.Points(sg, EX.sprayM); EX.spray.frustumCulled = false; S.add(EX.spray);
  }
  function exterior(t, o = {}) {
    // olas
    const amp = o.amp ?? 0.18, tide = o.tide ?? 0;
    const p = EX.seaGeo.attributes.position.array, b = EX.seaBase;
    for (let i = 0; i < p.length; i += 3) {
      const x = b[i], z = b[i + 2];
      p[i + 1] = tide + amp * (Math.sin(0.17 * x + 0.8 * t) + 0.6 * Math.sin(0.23 * z - 1.1 * t + 0.1 * x) + 0.35 * Math.sin(0.55 * (x + z) + 1.7 * t));
    }
    EX.seaGeo.attributes.position.needsUpdate = true; EX.seaGeo.computeVertexNormals();
    // la lámpara del faro
    const lamp = o.lamp ?? 0;
    EX.lensM.emissiveIntensity = 2.2 * lamp; EX.lampGlow.material.opacity = 0.9 * lamp; EX.lampL.intensity = 60 * lamp;
    EX.beamM.opacity = 0.085 * lamp; EX.beam.rotation.y = t * 0.75;
    // tormenta: relámpago, lluvia y luna
    const bolt = o.bolt ?? 0;
    EX.bolt.intensity = 5 * bolt; EX.scene.background.copy(EXBG).lerp(new THREE.Color(0x5a6a88), 0.6 * bolt);
    EX.moon.intensity = 2.8 * (o.moon ?? 1); EX.moonS.material.opacity = o.moon ?? 1; EX.hemi.intensity = 1.4 * (o.moon ?? 1) + 0.8 * bolt;
    EX.rainM.opacity = 0.35 * (o.rain ?? 0); EX.rain.visible = (o.rain ?? 0) > 0;
    if (EX.rain.visible) {
      const c = o.rainAt || v3(0, 8, 10);
      EX.rainSeed.forEach(([a, bb, cc, sp], i) => {
        let y = (bb - t * 1.4 * sp) % 1; if (y < 0) y += 1;
        const x = c.x + (a - 0.5) * 30 + y * 3, yy = c.y + (y - 0.5) * 22, z = c.z + (cc - 0.5) * 30;
        EX.rainPos.set([x, yy, z, x - 0.25, yy + 0.9, z], i * 6);
      });
      EX.rain.geometry.attributes.position.needsUpdate = true;
    }
    const sp = o.spray ?? -1;   // segundos desde que rompe la ola
    EX.spray.visible = sp >= 0 && sp < 4;
    if (EX.spray.visible) {
      EX.sprayM.opacity = 0.75 * (1 - smooth(range(sp, 2.2, 4)));
      EX.spraySeed.forEach(([a, rad, h, s], i) => {
        const up = (9 + h * 10) * sp - 4.9 * sp * sp;
        const rr = rad + sp * (1.5 + s * 2.5);
        EX.sprayPos.set([Math.cos(a) * rr + 4, Math.max(0, 1 + up), -2 + Math.sin(a) * rr + 3], i * 3);
      });
      EX.spray.geometry.attributes.position.needsUpdate = true;
    }
    EX.winM.color.setHex(o.win ? 0x8a6a40 : 0x0c1218);
    EX.doorP.rotation.y = -(o.door ?? 0);
    EX.barge.g.visible = !!o.barge; if (o.barge) EX.barge.g.position.copy(o.barge);
    EX.barge2.g.visible = !!o.barge2; if (o.barge2) EX.barge2.g.position.copy(o.barge2);
    for (const bg of [EX.barge, EX.barge2]) { bg.g.rotation.z = 0.04 * amp * 4 * Math.sin(t * 1.3); bg.g.rotation.x = 0.03 * Math.sin(t * 0.9 + 1); bg.g.position.y = (bg.g.position.y || 0) + 0; }
    EX.nar.root.visible = false; EX.nw.root.visible = false; standPose(EX.nar); standPose(EX.nw);
    EX.fill.intensity = 0;
  }
  const fillEX = (p, i = 1.2) => { EX.fill.position.copy(p); EX.fill.intensity = i; };

  // ======================================================================
  // COCINA (y el dormitorio de literas, al lado)
  // ======================================================================
  const K = { scene: new THREE.Scene() };
  K.scene.background = new THREE.Color(0x010102); K.scene.fog = new THREE.FogExp2(0x030405, 0.05);
  {
    const S = K.scene;
    const wallM = M.std({ map: plasterTex(91, [1, 1], '#8e9a96'), roughness: 1 });
    const floor = plane(4.4, 4.4, M.std({ map: woodTex(92, [1, 1]), roughness: 0.8 })); floor.rotation.x = -PI / 2; S.add(floor);
    const ceil = plane(4.4, 4.4, M.std({ map: plasterTex(93, [1, 1]) })); ceil.rotation.x = PI / 2; ceil.position.y = 2.5; S.add(ceil);
    const left = plane(4.4, 2.5, wallM); left.position.set(-2.2, 1.25, 0); left.rotation.y = PI / 2; S.add(left);
    const right = holedWall(4.4, 2.5, [{ a: -0.5, b: 0.5, y0: 1.0, y1: 1.9 }], wallM); right.position.set(2.2, 0, 0); right.rotation.y = -PI / 2; S.add(right);
    const back = holedWall(4.4, 2.5, [{ a: -0.45, b: 0.45, y0: 0, y1: 2.05 }], wallM); back.position.set(0, 0, -2.2); S.add(back);
    const front = plane(4.4, 2.5, wallM); front.position.set(0, 1.25, 2.2); front.rotation.y = PI; S.add(front);
    // ventana al mar
    const frM = M.std({ color: 0x2a2a28, roughness: 0.8 });
    for (const [dz, dy, w, h] of [[0, 1.0, 1.06, 0.06], [0, 1.9, 1.06, 0.06], [-0.5, 1.45, 0.06, 0.96], [0.5, 1.45, 0.06, 0.96], [0, 1.45, 0.04, 0.9]]) { const b = box(0.08, h, w, frM); b.position.set(2.18, dy, dz); S.add(b); }
    K.glassM = new THREE.MeshBasicMaterial({ color: 0x0b1424 });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.9), K.glassM); glass.position.set(2.24, 1.45, 0); glass.rotation.y = -PI / 2; S.add(glass);
    // la puerta, con dos cerrojos
    K.doorP = new THREE.Group(); K.doorP.position.set(-0.45, 0, -2.2); S.add(K.doorP);
    const doorM = M.std({ map: woodTex(95, [0.4, 1]), color: 0x5a6a6a, roughness: 0.8 });
    const door = box(0.9, 2.0, 0.05, doorM); door.position.set(0.45, 1.05, 0); K.doorP.add(door);
    const knobM = M.std({ color: 0x6a5a40, metalness: 0.8, roughness: 0.35 });
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), knobM); knob.position.set(0.78, 1.0, 0.05); K.doorP.add(knob);
    K.bolts = [];
    for (const y of [1.3, 1.75]) {
      const base = box(0.16, 0.05, 0.02, knobM); base.position.set(0.74, y, 0.035); K.doorP.add(base);
      const sl = box(0.14, 0.025, 0.03, knobM); sl.position.set(0.8, y, 0.05); K.doorP.add(sl);
      const keep = box(0.05, 0.07, 0.04, knobM); keep.position.set(0.47, y, -2.17); S.add(keep);
      K.bolts.push({ sl, keep });
    }
    // fuera de la puerta: la noche y el farol del que llega
    const night = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshBasicMaterial({ color: 0x050a12 })); night.position.set(0, 1.5, -4.5); S.add(night);
    const porch = plane(3, 3, M.std({ map: woodTex(96, [1, 1]), roughness: 0.9 })); porch.rotation.x = -PI / 2; porch.position.set(0, 0.001, -3.7); S.add(porch);
    K.outL = new THREE.PointLight(0xffb060, 0, 5, 1.5); K.outL.position.set(0.35, 1.1, -3.1); S.add(K.outL);
    K.gapM = new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0 });
    const gap = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.5), K.gapM); gap.rotation.x = -PI / 2; gap.position.set(0, 0.003, -2.45); S.add(gap);
    K.feet = new THREE.Group(); S.add(K.feet);
    for (const x of [-0.1, 0.12]) { const f = box(0.11, 0.05, 0.26, new THREE.MeshBasicMaterial({ color: 0x000000 })); f.position.set(x, 0.025, -2.4); K.feet.add(f); }
    // reloj de pared (parado)
    K.clock = makeClock(); K.clock.group.scale.setScalar(2.6); K.clock.group.position.set(-2.16, 1.8, -0.6); K.clock.group.rotation.y = PI / 2; S.add(K.clock.group);
    K.clock.setTime(3, 17, 0);
    // cocina de hierro y alacena
    const ironM = M.std({ color: 0x1c1c1e, roughness: 0.5, metalness: 0.6 });
    const stove = box(0.9, 0.85, 0.6, ironM); stove.position.set(-1.6, 0.425, -1.85); S.add(stove);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 12), ironM); pipe.position.set(-1.6, 1.65, -2.05); S.add(pipe);
    const cupboard = box(1.1, 0.9, 0.35, M.std({ map: woodTex(97, [0.5, 0.5]), color: 0x6a5038 })); cupboard.position.set(-1.6, 1.8, 2.0); S.add(cupboard);
    // mesa, tres sillas, tres platos
    const wM = M.std({ map: woodTex(94, [0.5, 0.5]), roughness: 0.7, color: 0x8a6a48 });
    K.table = new THREE.Group(); S.add(K.table);
    const top = box(0.95, 0.05, 1.45, wM); top.position.y = 0.76; K.table.add(top);
    for (const [x, z] of [[-0.42, -0.66], [0.42, -0.66], [-0.42, 0.66], [0.42, 0.66]]) { const l = box(0.06, 0.76, 0.06, wM); l.position.set(x, 0.38, z); K.table.add(l); }
    const mkChair = () => {
      const g = new THREE.Group(); const s = box(0.44, 0.04, 0.42, wM); s.position.y = 0.46; g.add(s);
      const bk = box(0.44, 0.55, 0.04, wM); bk.position.set(0, 0.76, -0.2); g.add(bk);
      for (const [x, z] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) { const l = box(0.035, 0.46, 0.035, wM); l.position.set(x, 0.23, z); g.add(l); }
      S.add(g); return g;
    };
    K.chairL = mkChair(); K.chairL.position.set(-0.72, 0, -0.2); K.chairL.rotation.y = PI / 2;
    K.chairR = mkChair(); K.chairR.position.set(0.72, 0, -0.35); K.chairR.rotation.y = -PI / 2;
    K.chairM = mkChair(); K.chairM.position.set(0, 0, 1.02); K.chairM.rotation.y = PI;   // la mía
    const plateM = M.std({ color: 0xe8e4da, roughness: 0.35 }), stewM = M.std({ color: 0x5a3a22, roughness: 0.6 }), spoonM = M.std({ color: 0x9a9a9a, metalness: 0.9, roughness: 0.3 });
    const mkPlate = (x, z, eaten, ry) => {
      const g = new THREE.Group(); g.position.set(x, 0.785, z); g.rotation.y = ry; S.add(g);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.025, 28), plateM); p.position.y = 0.012; g.add(p);
      const st = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 10, 0, PI * 2, 0, PI / 2), stewM); st.scale.set(1, 0.22, 1); st.position.y = 0.022; g.add(st);
      if (eaten) { st.scale.set(0.62, 0.12, 0.5); st.position.set(0.03, 0.022, 0.02); const sp = box(0.012, 0.006, 0.16, spoonM); sp.position.set(-0.04, 0.035, 0.03); sp.rotation.set(0.15, 0.4, 0); g.add(sp); }
      else { const bread = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), M.std({ color: 0xa8743a, roughness: 0.9 })); bread.scale.set(1.3, 0.6, 0.8); bread.position.set(0.17, 0.02, -0.05); g.add(bread); const sp = box(0.012, 0.006, 0.16, spoonM); sp.position.set(-0.17, 0.003, 0); g.add(sp); }
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.1, 16), new THREE.MeshStandardMaterial({ color: 0xaab4bc, transparent: true, opacity: 0.45, roughness: 0.05 })); cup.position.set(0.12, 0.05, 0.16); g.add(cup);
      return g;
    };
    K.p1 = mkPlate(-0.27, -0.2, true, PI / 2); K.p2 = mkPlate(0.27, -0.35, true, -PI / 2); K.p3 = mkPlate(0, 0.5, false, 0);
    // quinqué colgado (solo en el recuerdo)
    K.lamp = new THREE.Group(); K.lamp.position.set(0, 1.75, 0); S.add(K.lamp);
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.2, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, roughness: 0.1 })); K.lamp.add(ch);
    const cord = box(0.01, 0.75, 0.01, ironM); cord.position.y = 0.45; K.lamp.add(cord);
    K.flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(255,200,110,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); K.flame.scale.set(0.12, 0.18, 1); K.lamp.add(K.flame);
    K.lampL = new THREE.PointLight(0xffb468, 0, 8, 1.4); K.lamp.add(K.lampL);
    // luz que llevo (farol en la mano), luna por la ventana, relámpago
    K.handL = new THREE.PointLight(0xffc080, 0, 6, 1.6); S.add(K.handL);
    K.moon = new THREE.SpotLight(0x8ea4d8, 0, 9, 0.55, 0.6, 1.2); K.moon.position.set(3.4, 2.3, 0); K.moon.target.position.set(0.0, 0.4, 0.2); S.add(K.moon, K.moon.target);
    K.boltL = new THREE.SpotLight(0xdfe8ff, 0, 12, 0.7, 0.4, 1); K.boltL.position.set(3.6, 2.2, 0); K.boltL.target.position.set(-0.5, 0.6, 0.3); S.add(K.boltL, K.boltL.target);
    K.hemi = new THREE.HemisphereLight(0x46526a, 0x0a0806, 0.12); S.add(K.hemi);
    // personajes
    K.nar = makeFigure(COAT); K.nw = makeFigure(COAT); K.ghost = makeFigure({ male: true, shadow: true }); eyeGlow(K.ghost, 0.12, 'rgba(255,240,220,1)'); eyeGlow(K.nar, 0.1, 'rgba(255,240,220,1)');
    K.mom = makeFigure({ gown: 0x5a4a52, skin: 0xcbb8a6, hair: 0x2a1a10 }); K.kid = makeFigure({ male: true, gown: 0x7a8aa0, pants: 0x3a3a40 }); K.kid.root.scale.setScalar(0.6);
    [K.nar, K.nw, K.ghost, K.mom, K.kid].forEach((f) => S.add(f.root));
    K.dust = makeDust(120, 0.018, v3(0, 1.3, 0), v3(4.2, 2.4, 4.2), 7, 0xffd9a0, 0.25); S.add(K.dust);
    // ---- dormitorio de literas (al lado, x + 12) ----
    const roomM = M.std({ map: plasterTex(98, [1, 1], '#7c8480') });
    const br = makeRoom({ w: 3.2, d: 3.2, h: 2.4, wallMat: roomM, floorMat: M.std({ map: woodTex(99, [1, 1]), roughness: 0.8 }), ceilMat: M.std({ map: plasterTex(100, [1, 1]) }) });
    br.group.position.set(12, 0, 0); S.add(br.group);
    const bedM = M.std({ color: 0x2a2420, roughness: 0.8 }), sheetM = M.std({ color: 0x9a9488, roughness: 1 }), blanketM = M.std({ color: 0x3a4450, roughness: 1 });
    for (const x of [10.95, 13.05]) {
      for (const y of [0.42, 1.45]) {
        const fr = box(0.9, 0.08, 2.0, bedM); fr.position.set(x, y, 0.4); S.add(fr);
        const mt = box(0.84, 0.12, 1.94, sheetM); mt.position.set(x, y + 0.1, 0.4); S.add(mt);
        const bl = box(0.86, 0.06, 1.3, blanketM); bl.position.set(x, y + 0.18, 0.7); S.add(bl);
      }
      for (const z of [-0.58, 1.38]) { const p = box(0.06, 1.9, 0.06, bedM); p.position.set(x + (x < 12 ? -0.42 : 0.42), 0.95, z); S.add(p); }
    }
    K.bedL = new THREE.PointLight(0x9fb0d8, 0, 5, 1.5); K.bedL.position.set(12, 2.0, -1.0); S.add(K.bedL);
  }
  function kitchen(t, o = {}) {
    K.dust.userData.update(t);
    const lamp = o.lamp ?? 0, f = flicker(t, 3, 0.15);
    K.lampL.intensity = 4 * lamp * (1 - 0.15 * f); K.flame.material.opacity = lamp;
    const bolt = o.bolt ?? 0;
    K.moon.intensity = 7 * (o.moon ?? 0.5); K.boltL.intensity = 40 * bolt;
    K.glassM.color.setRGB(0.043 + 0.5 * bolt, 0.078 + 0.55 * bolt, 0.14 + 0.6 * bolt);
    K.hemi.intensity = 0.12 + 0.35 * lamp + 0.3 * bolt;
    K.handL.intensity = 0; if (o.hand) { K.handL.position.copy(o.hand); K.handL.intensity = o.handI ?? 2.2; }
    K.outL.intensity = o.out ?? 0; K.gapM.opacity = o.gap ?? 0; K.feet.visible = !!o.feet;
    K.doorP.rotation.y = -(o.door ?? 0);
    const bs = o.bolted ?? 0;
    K.bolts.forEach(({ sl }) => { sl.position.x = 0.8 - 0.42 * bs; });
    K.clock.setTime(3, 17, 0);
    K.bedL.intensity = o.bed ?? 0;
    for (const p of [K.nar, K.nw, K.ghost, K.mom, K.kid]) { p.root.visible = false; standPose(p); setEyes(p, 0); }
  }
  const narSeated = (f, x, z, ry) => { put(f, x, z, ry); seatPose(f, 0.47); f.armL.sh.rotation.set(-0.75, 0, 0.1); f.armR.sh.rotation.set(-0.75, 0, -0.1); f.armL.el.rotation.set(-0.5, 0, 0); f.armR.el.rotation.set(-0.5, 0, 0); };

  // ======================================================================
  // SALA DE LA LÁMPARA: la lente, el escritorio, la bitácora, la estantería
  // ======================================================================
  const TW = { scene: new THREE.Scene() };
  TW.scene.background = new THREE.Color(0x020306); TW.scene.fog = new THREE.FogExp2(0x030407, 0.05);
  {
    const S = TW.scene;
    const R = 2.0;
    const ironM = M.std({ color: 0x2a3432, roughness: 0.6, metalness: 0.4 });
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1.15, 40, 1, true), M.std({ map: plasterTex(110, [6, 1], '#5a6a66'), roughness: 0.9, side: THREE.BackSide })); lower.position.y = 0.575; S.add(lower);
    TW.skyM = new THREE.MeshBasicMaterial({ color: 0x0a1424, side: THREE.BackSide });
    const sky = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.05, R + 0.05, 1.6, 40, 1, true), TW.skyM); sky.position.y = 1.95; S.add(sky);
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; const m = box(0.06, 1.6, 0.06, ironM); m.position.set(Math.cos(a) * R * 0.98, 1.95, Math.sin(a) * R * 0.98); S.add(m); }
    const sill = new THREE.Mesh(new THREE.TorusGeometry(R * 0.98, 0.04, 6, 48), ironM); sill.rotation.x = PI / 2; sill.position.y = 1.16; S.add(sill);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 12, 0, PI * 2, 0, PI / 2), M.std({ color: 0x14100e, roughness: 0.9, side: THREE.BackSide })); dome.position.y = 2.75; S.add(dome);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 40), M.std({ map: woodTex(111, [2, 2]), roughness: 0.85 })); floor.rotation.x = -PI / 2; floor.receiveShadow = true; S.add(floor);
    // la lente
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.95, 20), ironM); ped.position.y = 0.475; S.add(ped);
    const lensTex = canvasTex(64, 256, (g, w, h) => { for (let y = 0; y < h; y += 8) { const gr = g.createLinearGradient(0, y, 0, y + 8); gr.addColorStop(0, '#2a2e30'); gr.addColorStop(0.5, '#e8e4d0'); gr.addColorStop(1, '#2a2e30'); g.fillStyle = gr; g.fillRect(0, y, w, 8); } });
    TW.lensM = M.std({ map: lensTex, color: 0x9aa4a6, roughness: 0.15, metalness: 0.3, emissive: 0xffd890, emissiveMap: lensTex, emissiveIntensity: 0 });
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.0, 24), TW.lensM); lens.position.y = 1.45; S.add(lens);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 8, 0, PI * 2, 0, PI / 2), TW.lensM); cap.position.y = 1.95; S.add(cap);
    TW.lensGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(255,230,170,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); TW.lensGlow.scale.setScalar(2.2); TW.lensGlow.position.y = 1.45; S.add(TW.lensGlow);
    TW.lensL = new THREE.PointLight(0xffe2a8, 0, 6, 1.4); TW.lensL.position.set(0, 1.45, 0.6); S.add(TW.lensL);
    // escritorio contra la pared (x negativa); quien escribe mira a -x
    const wM = M.std({ map: woodTex(112, [0.5, 0.5]), roughness: 0.7, color: 0x6a4a30 });
    const desk = new THREE.Group(); S.add(desk);
    const dt = box(0.6, 0.04, 0.95, wM); dt.position.set(-1.42, 0.75, 0.1); desk.add(dt);
    for (const [x, z] of [[-1.68, -0.32], [-1.68, 0.52], [-1.16, -0.32], [-1.16, 0.52]]) { const l = box(0.04, 0.75, 0.04, wM); l.position.set(x, 0.375, z); desk.add(l); }
    const chair = new THREE.Group(); chair.position.set(-0.78, 0, 0.1); chair.rotation.y = -PI / 2; S.add(chair);
    { const s = box(0.42, 0.04, 0.4, wM); s.position.y = 0.46; chair.add(s); const bk = box(0.42, 0.5, 0.04, wM); bk.position.set(0, 0.74, -0.19); chair.add(bk); for (const [x, z] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) { const l = box(0.035, 0.46, 0.035, wM); l.position.set(x, 0.23, z); chair.add(l); } }
    // la bitácora abierta (el borde inferior de las páginas mira a +x, hacia quien escribe)
    TW.book = new THREE.Group(); TW.book.position.set(-1.4, 0.772, 0.1); TW.book.rotation.y = PI / 2; S.add(TW.book);
    TW.bookIn = new THREE.Group(); TW.bookIn.rotation.x = -PI / 2; TW.book.add(TW.bookIn);
    const cover = box(0.48, 0.32, 0.012, M.std({ color: 0x1e3428, roughness: 0.7 })); cover.position.z = -0.007; TW.bookIn.add(cover);
    TW.pageTex = bookTex();
    TW.pageTex.wrapS = TW.pageTex.wrapT = THREE.ClampToEdgeWrapping;
    TW.pages = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.31), M.std({ map: TW.pageTex, roughness: 0.9 })); TW.pages.receiveShadow = true; TW.bookIn.add(TW.pages);
    // coordenadas de la textura -> la página (metros, sistema de la bitácora)
    TW.px = (u) => (u / PAGE.w - 0.5) * 0.46; TW.py = (v) => (0.5 - v / PAGE.h) * 0.31;
    const mkInk = (seed, row, len) => {
      const tex = inkLine(seed, len);
      const w = 0.46 * 1024 / PAGE.w, h = 0.31 * 80 / PAGE.h;
      const g = new THREE.PlaneGeometry(w, h); g.translate(w / 2, 0, 0);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.08, metalness: 0.1, depthWrite: false }));
      m.position.set(TW.px(PAGE.w / 2 + 150), TW.py(lineY(row) - 12), 0.0012); TW.bookIn.add(m);
      return { m, tex, w, set(k) { k = clamp(k); m.visible = k > 0.001; tex.repeat.set(k, 1); m.scale.x = Math.max(k, 0.001); } };
    };
    TW.lineA = mkInk(901, 14, 900); TW.lineB = mkInk(902, 15, 760);
    // la página que pasa
    const fg = new THREE.PlaneGeometry(0.225, 0.305); fg.translate(0.1125, 0, 0);
    TW.flipTex = canvasTex(512, 700, (g, w, h) => { const r = rng(77); g.fillStyle = '#d6cbad'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(38,26,16,0.9)'; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 20; i++) { g.save(); g.scale(0.5, 0.5); scribble(g, 60, 960, 150 + i * 58, r); g.restore(); } grain(g, w, h, 12, r); });
    TW.flip = new THREE.Mesh(fg, M.std({ map: TW.flipTex, roughness: 0.9, side: THREE.DoubleSide })); TW.flipP = new THREE.Group(); TW.flipP.position.z = 0.002; TW.flipP.add(TW.flip); TW.bookIn.add(TW.flipP);
    // pluma y tintero
    TW.pen = makePen(); S.add(TW.pen);
    const well = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.05, 16), new THREE.MeshStandardMaterial({ color: 0x101820, roughness: 0.1 })); well.position.set(-1.55, 0.795, 0.48); S.add(well);
    // reloj de la torre, de sobremesa, parado a la misma hora
    TW.clock = makeClock(); TW.clock.group.scale.setScalar(1.5); TW.clock.group.position.set(-1.62, 0.92, -0.25); TW.clock.group.rotation.y = PI / 2; S.add(TW.clock.group);
    const stand = box(0.08, 0.16, 0.18, wM); stand.position.set(-1.66, 0.84, -0.25); S.add(stand);
    TW.clock.setTime(3, 17, 0);
    // farol de mesa
    TW.deskL = new THREE.PointLight(0xffc080, 0, 3.5, 1.6); TW.deskL.position.set(-1.25, 1.15, 0.55); S.add(TW.deskL);
    TW.deskGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(255,190,110,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); TW.deskGlow.scale.setScalar(0.3); TW.deskGlow.position.set(-1.5, 0.95, 0.5); S.add(TW.deskGlow);
    const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.2 })); lb.position.set(-1.5, 0.87, 0.5); S.add(lb);
    // estantería: decenas de bitácoras iguales
    const shelf = new THREE.Group(); shelf.position.set(-0.3, 0, -1.48); S.add(shelf);
    for (const y of [0.05, 0.42, 0.79]) { const b = box(1.4, 0.03, 0.28, wM); b.position.set(0, y, 0); shelf.add(b); }
    for (const x of [-0.71, 0.71]) { const b = box(0.03, 1.15, 0.3, wM); b.position.set(x, 0.575, 0); shelf.add(b); }
    const spineTex = canvasTex(32, 128, (g, w, h) => { g.fillStyle = '#1e3428'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8a060'; g.fillRect(0, h * 0.2, w, 5); g.fillRect(0, h * 0.75, w, 5); g.fillStyle = '#d8cfb2'; g.fillRect(6, h * 0.36, w - 12, h * 0.22); grain(g, w, h, 18, rng(5)); });
    const spM = M.std({ map: spineTex, roughness: 0.75 });
    TW.books = [];
    for (const y of [0.065, 0.435, 0.805]) for (let i = 0; i < 18; i++) {
      const bk = box(0.07, 0.3, 0.24, [M.std({ color: 0x1e3428 }), M.std({ color: 0x1e3428 }), M.std({ color: 0xcfc6a8 }), M.std({ color: 0xcfc6a8 }), spM, M.std({ color: 0x1e3428 })]);
      bk.position.set(-0.64 + i * 0.075, y + 0.15, 0.01); bk.rotation.z = (i % 7 === 3) ? 0.04 : 0; shelf.add(bk); TW.books.push(bk);
    }
    // reloj de pulsera (primer plano): antebrazo, esfera, corona y dedos
    TW.watch = new THREE.Group(); S.add(TW.watch);
    const skin = M.std({ color: 0xcbb8a6, roughness: 0.6 });
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.3, 6, 14), skin); arm.rotation.z = PI / 2; TW.watch.add(arm);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 16), M.std({ color: COAT.gown, roughness: 0.55 })); sleeve.rotation.z = PI / 2; sleeve.position.x = -0.24; TW.watch.add(sleeve);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.008, 8, 24), M.std({ color: 0x3a2618, roughness: 0.7 })); strap.rotation.y = PI / 2; strap.position.x = 0.06; TW.watch.add(strap);
    TW.wclock = makeClock(); TW.wclock.group.scale.setScalar(0.36); TW.wclock.group.position.set(0.06, 0.04, 0); TW.wclock.group.rotation.x = -PI / 2; TW.watch.add(TW.wclock.group); TW.wclock.setTime(3, 17, 0);
    TW.crown = new THREE.Group(); TW.crown.position.set(0.06, 0.04, -0.034); TW.watch.add(TW.crown);
    const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.008, 10), M.std({ color: 0xc0a050, metalness: 0.9, roughness: 0.3 })); cr.rotation.x = PI / 2; TW.crown.add(cr);
    const knurl = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.0095, 0.006), M.std({ color: 0x3a2a10 })); TW.crown.add(knurl);
    TW.fingers = new THREE.Group(); TW.watch.add(TW.fingers);
    const f1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.05, 4, 10), skin); f1.rotation.x = PI / 2; f1.position.set(0.06, 0.05, -0.068); TW.fingers.add(f1);
    const f2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.04, 4, 10), skin); f2.rotation.x = PI / 2; f2.position.set(0.06, 0.028, -0.064); TW.fingers.add(f2);
    TW.watch.position.set(0.9, 1.0, 1.1);
    // mano que escribe
    TW.hand = makeHand(); TW.handPen = makePen(); TW.handPen.position.set(0.0, 0.04, 0.03); TW.handPen.rotation.set(0.35, 0, -0.5); TW.hand.g.add(TW.handPen); S.add(TW.hand.g);
    // quien escribe
    TW.nar = makeFigure(COAT); S.add(TW.nar.root);
    TW.moon = new THREE.DirectionalLight(0x8ea4d8, 0.5); TW.moon.position.set(4, 3, 2); S.add(TW.moon);
    TW.hemi = new THREE.HemisphereLight(0x3a4660, 0x0a0806, 0.15); S.add(TW.hemi);
    TW.glint = new THREE.PointLight(0xfff0d0, 0, 1.2, 2); S.add(TW.glint);
    TW.dust = makeDust(90, 0.015, v3(-0.5, 1.4, 0), v3(3.4, 2.4, 3.4), 13, 0xffd9a0, 0.25); S.add(TW.dust);
  }
  // punto de la bitácora en el mundo (u, v en píxeles de la textura)
  const pagePt = (u, v, lift = 0) => { TW.bookIn.updateMatrixWorld(true); return TW.bookIn.localToWorld(v3(TW.px(u), TW.py(v), lift)); };
  function tower(t, o = {}) {
    TW.dust.userData.update(t);
    const lamp = o.lamp ?? 0;
    TW.lensM.emissiveIntensity = 1.6 * lamp; TW.lensGlow.material.opacity = 0.8 * lamp; TW.lensL.intensity = 8 * lamp;
    const d = o.desk ?? 1;
    TW.deskL.intensity = 1.6 * d * (1 - 0.1 * flicker(t, 6, 0.3)); TW.deskGlow.material.opacity = 0.8 * d;
    const bolt = o.bolt ?? 0;
    TW.skyM.color.setRGB(0.04 + 0.5 * bolt, 0.08 + 0.5 * bolt, 0.14 + 0.55 * bolt); TW.moon.intensity = 0.5 + 4 * bolt;
    TW.lineA.set(o.lineA ?? 1); TW.lineB.set(o.lineB ?? 0);
    TW.flipP.visible = o.flip !== undefined; TW.flipP.rotation.y = -(o.flip ?? 0);
    TW.watch.visible = !!o.watch; TW.hand.g.visible = false; TW.glint.intensity = 0;
    // la pluma, junto a la bitácora (o en la mano)
    TW.pen.visible = !o.penInHand; TW.pen.position.set(-1.3, 0.78, 0.42); TW.pen.rotation.set(0, 0, PI / 2); TW.pen.rotation.order = 'YXZ'; TW.pen.rotation.y = 0.4;
    TW.nar.root.visible = false; standPose(TW.nar);
  }
  // escribir: la mano sigue la punta del renglón
  const writeAt = (line, k, t) => {
    // el renglón de tinta ocupa 1024 px de la página a partir de u0; k = fracción revelada
    const u0 = PAGE.w / 2 + 150, row = line === 'A' ? 14 : 15;
    const tip = pagePt(u0 + k * 1024, lineY(row), 0.002);
    TW.hand.g.visible = true;
    const wig = 0.004 * Math.sin(t * 23) + 0.002 * Math.sin(t * 41);
    TW.hand.g.position.copy(tip).add(v3(0.06, 0.055 + wig, 0.03));
    TW.hand.g.rotation.set(-1.0, -PI / 2 + 0.3, 0.2);
    return tip;
  };
  const writerSeated = () => {
    put(TW.nar, -0.8, 0.1, -PI / 2); seatPose(TW.nar, 0.47);
    TW.nar.spine.rotation.x = 0.32; TW.nar.neckG.rotation.x = 0.45;
    TW.nar.armR.sh.rotation.set(-1.0, 0, -0.1); TW.nar.armR.el.rotation.set(-0.7, 0, 0);
    TW.nar.armL.sh.rotation.set(-0.9, 0, 0.25); TW.nar.armL.el.rotation.set(-0.9, 0, 0);
  };

  const shots = [];
  const mk = (name, scene, start, end, fov, fn) => { const c = cam(fov); shots.push({ name, start, end, scene, camera: c, update: (t) => fn(t, c) }); };
  const flash = (t, ts, d = 9) => ts.reduce((a, x) => Math.max(a, pulse(t, x, d) * (0.7 + 0.3 * Math.sin((t - x) * 80))), 0);

  // ---------- GANCHO / MINIATURA: el tercer plato y quien se sienta delante ----------
  mk('hook', K.scene, -20, -19, 50, (th, c) => {
    kitchen(th, { moon: 0.35, bolt: th < 0.12 ? 0 : 0.6 * pulse(th, 0.12, 4), hand: v3(0.0, 1.9, -0.2), handI: 3.0 });
    narSeated(K.ghost, 0, 1.02, PI); setEyes(K.ghost, 1); K.ghost.neckG.rotation.x = -0.05;
    const kick = pulse(th, 0.12, 6), push = th >= 0.12 ? 1 - Math.exp(-(th - 0.12) * 3) : 0;
    look(c, v3(0.05, lerp(1.6, 1.55, push), lerp(-0.75, -0.6, push)), v3(0, 0.98, 0.95)); shake(c, th, 0.02 * kick, 3);
    return { exposure: 1.85, ...WARM, flash: kick * 0.25, aberr: 1.5 + kick * 4, vig: 1.25 };
  });

  // ---------- 1. el faro apagado · cuando llegué ----------
  mk('llegada', EX.scene, 0, 4.6, 46, (t, c) => {
    exterior(t, { barge: v3(5.6, 0, lerp(30, 23, ease(range(t, 0, 4.6)))) });
    const k = ease(range(t, 0, 4.6));
    look(c, v3(lerp(8, 7.5, k), lerp(4.2, 3.8, k), lerp(44, 41, k)), v3(2, 6.5, -2)); handheld(c, t, 0.02);
    return { exposure: 2.0, ...NIGHT, fadeIn: 0.9 };
  });
  // ---------- 2. tres platos servidos ----------
  mk('mesa', K.scene, 4.6, 7.75, 44, (t, c) => {
    kitchen(t, { moon: 0.5, hand: v3(0.5, 1.7, 1.5) });
    const k = ease(range(t, 4.6, 7.75));
    look(c, v3(lerp(0.15, 0.05, k), lerp(2.35, 2.0, k), lerp(1.75, 1.35, k)), v3(0, 0.76, 0.0)); handheld(c, t, 0.006);
    return { exposure: 1.85, ...WARM, fadeIn: 0.1 };
  });
  mk('empezados', K.scene, 7.75, 9.8, 36, (t, c) => {
    kitchen(t, { moon: 0.5, hand: v3(0.6, 1.4, 0.5) });
    const k = ease(range(t, 7.75, 9.8));
    look(c, v3(lerp(0.75, 0.6, k), 1.18, lerp(0.35, 0.2, k)), v3(0.0, 0.79, -0.28)); handheld(c, t, 0.004);
    return { exposure: 1.85, ...WARM, fadeIn: 0.05 };
  });
  mk('tercero', K.scene, 9.8, 12.0, 34, (t, c) => {
    kitchen(t, { moon: 0.5, hand: v3(0.4, 1.3, 1.2) });
    const k = ease(range(t, 9.8, 12.0));
    look(c, v3(lerp(0.45, 0.32, k), lerp(1.35, 1.2, k), lerp(1.4, 1.15, k)), v3(0, 0.8, 0.5)); handheld(c, t, 0.004);
    return { exposure: 1.85, ...WARM, fadeIn: 0.05 };
  });
  mk('silla', K.scene, 12.0, 15.6, 42, (t, c) => {
    kitchen(t, { moon: 0.45, hand: v3(0.4, 1.4, -1.0), handI: 1.8 });
    const k = ease(range(t, 12.0, 15.6));
    look(c, v3(0.02, lerp(0.95, 1.05, k), lerp(-1.25, -0.45, k)), v3(0, 0.72, 1.05));
    const hit = pulse(t, T.mine, 4); shake(c, t, 0.006 * hit, 2);
    return { exposure: 1.85, ...WARM, aberr: 1 + hit * 3, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 3. subí como relevo · la puerta no estaba forzada ----------
  mk('relevo', EX.scene, 15.6, 19.5, 40, (t, c) => {
    exterior(t, { barge: v3(5.6, 0, 16) });
    const w = range(t, 15.6, 19.5);
    put(EX.nar, 3, lerp(19.5, 13.0, w), PI, 2.0); walkPose(EX.nar, t * 5.2, 0.8);
    const hp = headPos(EX.nar); fillEX(hp.clone().add(v3(0.6, 0.4, 1.2)), 1.5);
    look(c, v3(lerp(1.0, 1.4, w), 3.1, hp.z + 4.2), v3(3.6, 2.6, hp.z - 6)); handheld(c, t, 0.012);
    return { exposure: 2.0, ...NIGHT, fadeIn: 0.05 };
  });
  mk('puerta', EX.scene, 19.5, 21.45, 40, (t, c) => {
    const op = smooth(range(t, T.door - 0.2, T.door + 1.3));
    exterior(t, { door: 1.1 * op });
    put(EX.nar, 4.25, 5.35, PI, 2.0); EX.nar.armR.sh.rotation.set(-1.25 * (1 - 0.4 * op), 0, 0.1);
    fillEX(v3(4.9, 3.6, 6.2), 2.0);
    look(c, v3(5.6, 3.55, 7.3), v3(4.4, 3.1, 4.75)); handheld(c, t, 0.006);
    return { exposure: 2.0, ...NIGHT, fadeIn: 0.05 };
  });
  // ---------- 4. los dos relojes, parados a la misma hora ----------
  mk('relojes', K.scene, 21.45, 24.8, 30, (t, c) => {
    kitchen(t, { moon: 0.4, hand: v3(-1.0, 1.9, -0.2), handI: 1.6 });
    const k = ease(range(t, 21.45, 24.8));
    look(c, v3(lerp(-0.1, -0.35, k), 1.7, -0.35 + 0.08 * (1 - k)), v3(-2.16, 1.8, -0.6)); setFov(c, 38);
    return { exposure: 1.85, ...WARM, vig: 1.3, fadeIn: 0.05 };
  });
  mk('cocina', K.scene, 24.8, 26.3, 46, (t, c) => {
    kitchen(t, { moon: 0.45, hand: v3(0.6, 1.6, 1.4) });
    const k = ease(range(t, 24.8, 26.3));
    look(c, v3(lerp(1.0, 0.85, k), 1.5, lerp(1.6, 1.4, k)), v3(-1.6, 1.4, -0.6)); handheld(c, t, 0.005);
    return { exposure: 1.85, ...WARM, fadeIn: 0.05 };
  });
  mk('torre', TW.scene, 26.3, 28.6, 30, (t, c) => {
    tower(t, { desk: 0.8 });
    const k = ease(range(t, 26.3, 28.6));
    look(c, v3(lerp(-0.5, -0.6, k), 1.05, -0.05 + 0.05 * (1 - k)), v3(-1.62, 0.92, -0.25)); setFov(c, 34);
    const hit = pulse(t, T.tower, 4);
    return { exposure: 1.9, ...WARM, aberr: 1 + hit * 2, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 5. la bitácora seguía abierta ----------
  mk('bitacora', TW.scene, 28.6, 30.9, 40, (t, c) => {
    tower(t, {});
    const k = ease(range(t, 28.6, 30.9));
    look(c, v3(lerp(-0.6, -0.85, k), lerp(1.45, 1.25, k), lerp(0.55, 0.35, k)), v3(-1.4, 0.77, 0.1)); handheld(c, t, 0.004);
    return { exposure: 1.9, ...WARM, fadeIn: 0.05 };
  });
  // ---------- 6. la tormenta que describía: olas por encima del fanal ----------
  mk('tormenta', EX.scene, 30.9, 35.95, 44, (t, c) => {
    const bolt = flash(t, [31.4, T.storm, 33.6, T.waves + 0.2]);
    exterior(t, { amp: 1.3, moon: 0.55, rain: 1, rainAt: v3(-4, 8, 14), bolt, spray: t - T.waves });
    const k = ease(range(t, 30.9, 35.95));
    look(c, v3(lerp(-12, -10, k), lerp(5, 6.5, k), lerp(22, 19, k)), v3(0, 10, -2)); handheld(c, t, 0.03);
    shake(c, t, 0.08 * pulse(t, T.waves, 3), 5);
    const g = pulse(t, 30.9, 8) + pulse(t, T.waves, 5);
    return { exposure: 1.9, ...NIGHT, desat: 0.55, flash: 0.35 * bolt, glitch: 0.5 * g, aberr: 1 + 3 * g, fadeIn: 0.05 };
  });
  // ---------- 7. esa noche el mar había estado en calma ----------
  mk('calma', EX.scene, 35.95, 39.3, 40, (t, c) => {
    exterior(t, { amp: 0.08 });
    const k = ease(range(t, 35.95, 39.3));
    look(c, v3(lerp(-5, -4, k), 1.2, lerp(30, 27, k)), v3(0, 6, -2));
    return { exposure: 2.0, ...NIGHT, fadeIn: 0.05 };
  });
  mk('registros', TW.scene, 39.3, 42.9, 44, (t, c) => {
    tower(t, {});
    put(TW.nar, 1.25, 0.85, 0.95); TW.nar.neckG.rotation.x = 0.15;
    const hp = headPos(TW.nar);
    const k = ease(range(t, 39.3, 42.9));
    look(c, v3(hp.x - lerp(1.3, 1.0, k), hp.y + 0.05, hp.z - lerp(1.1, 0.85, k)), hp.clone().add(v3(0.8, -0.1, 0.6))); handheld(c, t, 0.005);
    return { exposure: 1.95, ...NIGHT, fadeIn: 0.05 };
  });
  // ---------- 8. las últimas páginas · describían mi llegada ----------
  mk('paginas', TW.scene, 42.9, 45.7, 34, (t, c) => {
    const ph = range(t, 43.3, 45.2) * 5;
    tower(t, { flip: smooth(ph % 1) * PI * (ph < 5 ? 1 : 0) });
    const pc = pagePt(1024, 700, 0);
    look(c, pc.clone().add(v3(0.42, 0.42, 0.05)), pc); handheld(c, t, 0.003);
    return { exposure: 1.9, ...WARM, fadeIn: 0.05 };
  });
  mk('llegada2', TW.scene, 45.7, 48.0, 26, (t, c) => {
    tower(t, {});
    const k = ease(range(t, 45.7, 48.0));
    const p = pagePt(lerp(1400, 1550, k), lineY(10), 0);
    look(c, p.clone().add(v3(lerp(0.3, 0.2, k), lerp(0.28, 0.18, k), 0.02)), p);
    const hit = pulse(t, T.arrival, 3);
    return { exposure: 1.95, ...WARM, aberr: 1 + hit * 3, vig: 1.35, fadeIn: 0.05 };
  });
  // ---------- 9. la marea baja, la barcaza, el color de mi abrigo ----------
  mk('marea', EX.scene, 48.0, 49.35, 40, (t, c) => {
    exterior(t, { amp: 0.1, tide: -0.7, barge: v3(5.6, -0.7, 16) });
    fillEX(v3(9, 6, 14), 25); look(c, v3(lerp(15, 14.4, range(t, 48, 49.35)), 5.0, 24), v3(6.5, 0, 12)); handheld(c, t, 0.006);
    const g = pulse(t, 48.0, 7);
    return { exposure: 2.0, ...NIGHT, glitch: 0.4 * g, aberr: 1 + 3 * g, fadeIn: 0.03 };
  });
  mk('barcaza', EX.scene, 49.35, 50.5, 36, (t, c) => {
    exterior(t, { amp: 0.1, tide: -0.7, barge: v3(5.6, -0.7, 16) });
    fillEX(v3(9.5, 3, 19), 18); look(c, v3(10.5, 1.0, lerp(21.5, 21, range(t, 49.35, 50.5))), v3(5.6, 0.9, 15.5)); handheld(c, t, 0.006);
    const g = pulse(t, 49.35, 7);
    return { exposure: 2.0, ...NIGHT, glitch: 0.4 * g, aberr: 1 + 3 * g, fadeIn: 0.03 };
  });
  mk('abrigo', EX.scene, 50.5, 52.4, 34, (t, c) => {
    exterior(t, { amp: 0.1, tide: -0.7, barge: v3(5.6, -0.7, 16) });
    put(EX.nar, 3, 15, PI * 0.9, 2.0);
    const hp = headPos(EX.nar); fillEX(hp.clone().add(v3(0.8, -0.2, -0.6)), 3.0);
    const k = ease(range(t, 50.5, 52.4));
    look(c, hp.clone().add(v3(lerp(0.9, 0.75, k), -0.2, -lerp(1.9, 1.6, k))), hp.clone().add(v3(0, -0.4, 0))); handheld(c, t, 0.005);
    const g = pulse(t, 50.5, 7);
    return { exposure: 2.0, ...NIGHT, desat: 0.15, glitch: 0.4 * g, aberr: 1 + 3 * g, fadeIn: 0.03 };
  });
  // ---------- 10. escritas cinco días antes ----------
  mk('antes', TW.scene, 52.4, 56.6, 38, (t, c) => {
    tower(t, {});
    const k = ease(range(t, 52.4, 56.6));
    const pc = pagePt(1300, 600, 0);
    look(c, pc.clone().add(v3(lerp(0.35, 0.55, k), lerp(0.35, 0.5, k), lerp(0.1, 0.25, k))), pc);
    const hit = pulse(t, T.before, 3);
    return { exposure: 1.9, ...WARM, glitch: 0.35 * pulse(t, T.before, 6), aberr: 1 + hit * 3, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 11. la letra · temblorosa · mi manera de cruzar las tes ----------
  mk('letra', TW.scene, 56.6, 59.8, 26, (t, c) => {
    tower(t, {});
    const k = ease(range(t, 56.6, 59.8));
    const p = pagePt(lerp(400, 800, k), lineY(6), 0);
    look(c, p.clone().add(v3(0.22, 0.2, 0.04)), p);
    return { exposure: 1.95, ...WARM, vig: 1.3, fadeIn: 0.05 };
  });
  mk('temblorosa', TW.scene, 59.8, 61.1, 24, (t, c) => {
    tower(t, {});
    const p = pagePt(1500, lineY(12), 0);
    look(c, p.clone().add(v3(0.2, 0.18, -0.02)), p); shake(c, t, 0.0025, 7);
    return { exposure: 1.95, ...WARM, vig: 1.3, fadeIn: 0.05 };
  });
  mk('tes', TW.scene, 61.1, 63.8, 20, (t, c) => {
    tower(t, {});
    const k = ease(range(t, 61.1, 63.8));
    const p = pagePt(1700, lineY(8) - 20, 0);
    look(c, p.clone().add(v3(lerp(0.2, 0.12, k), lerp(0.18, 0.11, k), 0.01)), p);
    const hit = pulse(t, T.tes + 1.0, 3);
    return { exposure: 1.95, ...WARM, aberr: 1 + hit * 2, vig: 1.4, fadeIn: 0.05 };
  });
  // ---------- 12. un detalle: dos vueltas a la corona del reloj ----------
  mk('detalle', TW.scene, 63.8, 66.8, 40, (t, c) => {
    tower(t, {}); writerSeated();
    TW.nar.armL.sh.rotation.set(-1.25, 0, 0.45); TW.nar.armL.el.rotation.set(-1.2, 0, 0); TW.nar.neckG.rotation.set(0.5, 0.25, 0);
    const hp = headPos(TW.nar);
    const k = ease(range(t, 63.8, 66.8));
    look(c, hp.clone().add(v3(lerp(0.75, 0.6, k), 0.2, lerp(1.45, 1.2, k))), hp.clone().add(v3(-0.2, -0.3, 0))); handheld(c, t, 0.004);
    return { exposure: 1.9, ...WARM, fadeIn: 0.05 };
  });
  const crownShot = (t, c, t0, a, b) => {
    tower(t, { watch: true });
    const turn = smooth(range(t, t0, t0 + 0.6)) + smooth(range(t, t0 + 0.75, t0 + 1.35));
    TW.crown.rotation.z = turn * PI * 2; TW.fingers.rotation.x = 0.12 * Math.sin(turn * PI * 2);
    TW.watch.updateMatrixWorld(true);
    const wp = TW.crown.getWorldPosition(v3(0, 0, 0));
    const k = ease(range(t, a, b));
    look(c, wp.clone().add(v3(lerp(0.1, 0.07, k), lerp(0.1, 0.07, k), -lerp(0.12, 0.09, k))), wp.clone().add(v3(0, -0.005, 0.02)));
    TW.glint.position.copy(wp).add(v3(0.1, 0.15, -0.05)); TW.glint.intensity = 0.4;
  };
  mk('corona', TW.scene, 66.8, 72.2, 30, (t, c) => {
    crownShot(t, c, T.crown, 66.8, 72.2);
    return { exposure: 1.9, ...WARM, vig: 1.35, fadeIn: 0.05 };
  });
  // ---------- 13. «el relevo dio dos vueltas a su reloj y se sentó a escribir esto» ----------
  mk('decia', TW.scene, 72.2, 74.5, 28, (t, c) => {
    tower(t, {});
    const k = ease(range(t, 72.2, 74.5));
    const p = pagePt(lerp(1150, 1350, k), lineY(13), 0);
    look(c, p.clone().add(v3(0.24, 0.24, 0.03)), p);
    return { exposure: 1.95, ...WARM, vig: 1.3, fadeIn: 0.05 };
  });
  mk('vueltas', TW.scene, 74.5, 76.85, 22, (t, c) => {
    tower(t, {});
    const k = ease(range(t, 74.5, 76.85));
    const p = pagePt(lerp(1180, 1700, k), lineY(14) - 12, 0);
    look(c, p.clone().add(v3(0.16, 0.15, 0.02)), p);
    TW.glint.position.copy(p).add(v3(0.1, 0.12, 0.05)); TW.glint.intensity = 0.6;
    return { exposure: 1.95, ...WARM, vig: 1.35, fadeIn: 0.05 };
  });
  mk('escribir', TW.scene, 76.85, 79.05, 40, (t, c) => {
    tower(t, { penInHand: true }); writerSeated();
    const tip = writeAt('A', 1, t); TW.hand.g.visible = false;
    const k = ease(range(t, 76.85, 79.05));
    look(c, v3(lerp(0.35, 0.05, k), lerp(1.75, 1.6, k), lerp(0.75, 0.55, k)), v3(-1.25, 0.85, 0.1));
    const hit = pulse(t, T.sat, 3); shake(c, t, 0.006 * hit, 3);
    return { exposure: 1.9, ...WARM, aberr: 1 + hit * 3, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 14. la tinta todavía fresca · la pluma aún caliente ----------
  mk('tinta', TW.scene, 79.05, 82.45, 20, (t, c) => {
    tower(t, {});
    const k = ease(range(t, 79.05, 82.45));
    const p = pagePt(lerp(1200, 1650, k), lineY(14) - 12, 0);
    look(c, p.clone().add(v3(0.12, 0.1, 0.035)), p);
    TW.glint.position.copy(p).add(v3(0.08, 0.12, lerp(-0.08, 0.08, k))); TW.glint.intensity = 0.3;
    return { exposure: 1.45, ...WARM, vig: 1.35, fadeIn: 0.05 };
  });
  mk('pluma', TW.scene, 82.45, 85.95, 24, (t, c) => {
    tower(t, {});
    const pp = TW.pen.position.clone();
    const k = ease(range(t, 82.45, 85.95));
    look(c, pp.clone().add(v3(lerp(0.3, 0.16, k), lerp(0.16, 0.08, k), lerp(0.16, 0.08, k))), pp);
    const hit = pulse(t, T.hot, 3);
    return { exposure: 1.95, ...WARM, tint: [1.2, 0.9, 0.78], aberr: 1 + hit * 3, vig: 1.4, fadeIn: 0.05 };
  });
  // ---------- 15. bajé corriendo · los cerrojos · debajo de las camas ----------
  mk('corre', K.scene, 85.95, 88.89, 50, (t, c) => {
    const bs = smooth(range(t, T.bolts, T.bolts + 0.35));
    kitchen(t, { moon: 0.4, bolted: bs, hand: v3(0.2, 1.6, -1.2), handI: 1.8 });
    put(K.nar, 0.35, -1.55, PI); K.nar.armR.sh.rotation.set(-2.2 + 0.3 * Math.sin(t * 30) * bs, 0, 0.3); K.nar.armR.el.rotation.x = -0.4;
    const w = range(t, 85.95, T.bolts);
    look(c, v3(lerp(0.6, 0.9, w), 1.55, lerp(1.4, -0.6, ease(w))), v3(0.3, 1.4, -2.2)); handheld(c, t, 0.03); shake(c, t, 0.01 * (1 - w) + 0.01 * pulse(t, T.bolts, 6), 6);
    return { exposure: 1.85, ...WARM, fadeIn: 0.05 };
  });
  mk('camas', K.scene, 88.89, 91.0, 56, (t, c) => {
    kitchen(t, { bed: 3.0, hand: v3(11.8, 0.5, -0.8), handI: 1.6 });
    const k = ease(range(t, 88.89, 91.0));
    look(c, v3(lerp(11.6, 11.75, k), 0.28, -1.2), v3(lerp(10.7, 11.2, k), 0.2, 0.6)); handheld(c, t, 0.01);
    return { exposure: 1.9, ...NIGHT, vig: 1.4, fadeIn: 0.05 };
  });
  mk('nadie', K.scene, 91.0, 92.6, 50, (t, c) => {
    kitchen(t, { bed: 4.5, hand: v3(12, 1.6, -1.1), handI: 1.2 });
    look(c, v3(12.75, 1.6, -1.4), v3(11.3, 0.7, 1.0)); setFov(c, 66); handheld(c, t, 0.008);
    return { exposure: 1.9, ...NIGHT, vig: 1.35, fadeIn: 0.05 };
  });
  mk('nunca', K.scene, 92.6, 94.05, 46, (t, c) => {
    kitchen(t, { moon: 0.4, hand: v3(1.2, 1.5, 1.6), handI: 1.4 });
    look(c, v3(1.45, 1.6, 1.75), v3(0, 0.8, 0)); handheld(c, t, 0.005);
    return { exposure: 1.85, ...WARM, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 16. RECUERDO: la voz de mi madre, la primera vez ----------
  mk('madre', K.scene, 94.05, 99.0, 42, (t, c) => {
    kitchen(t, { lamp: 1, moon: 0.2 });
    narSeated(K.kid, 0, 1.02, PI); K.kid.root.position.y = 0.2; K.kid.neckG.rotation.x = 0.3;
    put(K.mom, 0.25, 1.55, PI + 0.2); K.mom.armR.sh.rotation.set(-0.9, 0, 0.35); K.mom.neckG.rotation.x = 0.35;
    const k = ease(range(t, 94.05, 99.0));
    look(c, v3(lerp(-1.35, -1.15, k), 1.3, lerp(-0.55, -0.25, k)), v3(0.05, 0.95, 1.15)); handheld(c, t, 0.004);
    const g = pulse(t, 94.05, 5) + pulse(t, 98.4, 4) * (t > 98.4 ? 1 : 0);
    return { exposure: 1.8, ...SEPIA, glitch: 0.6 * g, aberr: 1.5 + 3 * g, fadeIn: 0.05 };
  });
  // ---------- 17. no era la primera vez: la estantería llena de bitácoras ----------
  mk('primera', TW.scene, 99.0, 101.65, 40, (t, c) => {
    tower(t, { desk: 0.9 });
    const k = ease(range(t, 99.0, 101.65));
    look(c, v3(lerp(-0.9, 0.3, k), 0.75, -0.15), v3(lerp(-0.75, 0.15, k), 0.5, -1.5));
    const hit = pulse(t, 100.2, 3);
    return { exposure: 1.95, ...WARM, aberr: 1 + hit * 3, vig: 1.35, fadeIn: 0.05 };
  });
  // ---------- 18. la bocina de la barcaza del próximo relevo ----------
  mk('bocina', EX.scene, 101.65, 105.15, 38, (t, c) => {
    exterior(t, { amp: 0.15, barge2: v3(5.6, 0, lerp(52, 38, ease(range(t, 101.65, 105.15)))) });
    look(c, v3(2.4, 3.6, 9.5), v3(5.4, 1.6, 40)); handheld(c, t, 0.008);
    const hit = pulse(t, T.horn, 2);
    return { exposure: 2.0, ...NIGHT, aberr: 1 + hit * 2, fadeIn: 0.05 };
  });
  // ---------- 19. la oí como se oye un recuerdo (desde la galería) ----------
  mk('recuerdo', EX.scene, 105.15, 108.65, 40, (t, c) => {
    exterior(t, { amp: 0.15, barge2: v3(5.6, 0, 16.5) });
    put(EX.nw, 3.0, 18.5, PI + 0.1, 2.0); EX.nw.neckG.rotation.x = -0.5;
    fillEX(v3(3.4, 4.0, 19.5), 7.0);
    const k = ease(range(t, 105.15, 108.65));
    look(c, v3(lerp(1.4, 1.5, k), 16.4, lerp(-0.3, -0.1, k)), v3(3.0, 2.2, 18.5)); setFov(c, lerp(24, 20, k));
    const g = pulse(t, 105.15, 5) + pulse(t, 108.2, 5) * (t > 108.2 ? 1 : 0);
    return { exposure: 2.0, ...SEPIA, glitch: 0.6 * g, aberr: 1.5 + 3 * g, fadeIn: 0.05 };
  });
  // ---------- 20. sé lo que va a encontrar ----------
  mk('encontrar', EX.scene, 108.65, 110.15, 42, (t, c) => {
    exterior(t, { amp: 0.15, barge2: v3(5.6, 0, 16.5) });
    put(EX.nw, 3.0, lerp(17.5, 16.6, range(t, 108.65, 110.15)), PI, 2.0); walkPose(EX.nw, t * 5, 0.7);
    fillEX(v3(3.4, 3.6, 18), 2.5);
    look(c, v3(2.1, 9.0, 7.0), v3(3.0, 2.0, 16.8)); handheld(c, t, 0.006);
    return { exposure: 2.0, ...NIGHT, fadeIn: 0.05 };
  });
  mk('puesta', K.scene, 110.15, 111.5, 40, (t, c) => {
    kitchen(t, { moon: 0.5, hand: v3(0.5, 1.7, 1.5) });
    look(c, v3(-0.7, 1.7, 1.45), v3(0, 0.78, 0.05)); handheld(c, t, 0.005);
    return { exposure: 1.85, ...WARM, fadeIn: 0.03 };
  });
  mk('parados', K.scene, 111.5, 113.05, 28, (t, c) => {
    kitchen(t, { moon: 0.4, hand: v3(-1.0, 1.9, -0.2), handI: 1.6 });
    look(c, v3(-0.25, 1.65, -0.3), v3(-2.16, 1.8, -0.6)); setFov(c, 38);
    return { exposure: 1.85, ...WARM, vig: 1.3, fadeIn: 0.03 };
  });
  // ---------- 21. un hombre que jura que acaba de llegar ----------
  mk('hombre', K.scene, 113.05, 115.75, 40, (t, c) => {
    const op = smooth(range(t, 113.1, 114.2));
    kitchen(t, { moon: 0.35, door: 1.25 * op, out: 3.0, hand: v3(0.2, 1.6, -1.3), handI: 1.6 });
    put(K.nw, 0.02, -2.85, 0); K.nw.armR.sh.rotation.set(-0.5, 0, -0.1); K.nw.armR.el.rotation.x = -0.9;
    const k = ease(range(t, 113.05, 115.75));
    look(c, v3(0.25, 1.45, lerp(0.95, 0.45, k)), v3(0.0, 1.35, -2.4)); handheld(c, t, 0.004);
    const hit = pulse(t, T.man + 0.9, 3);
    return { exposure: 1.85, ...WARM, aberr: 1 + hit * 3, vig: 1.35, fadeIn: 0.05 };
  });
  // ---------- 22. cogí la pluma · mi mano ya sabía qué escribir ----------
  mk('pluma2', TW.scene, 115.75, 117.55, 30, (t, c) => {
    const lift = smooth(range(t, T.pen2 + 0.1, T.pen2 + 0.8));
    tower(t, { penInHand: lift > 0.5 });
    const pp = v3(-1.3, 0.78, 0.42);
    TW.hand.g.visible = true; TW.hand.g.position.copy(pp).add(v3(0.06, lerp(0.08, 0.14, lift), 0.02)); TW.hand.g.rotation.set(-1.0, -PI / 2 + 0.3, 0.2);
    TW.handPen.visible = lift > 0.5;
    look(c, pp.clone().add(v3(0.62, 0.5, 0.35)), pp.clone().add(v3(0, 0.05, 0)));
    return { exposure: 1.9, ...WARM, vig: 1.3, fadeIn: 0.05 };
  });
  mk('mano', TW.scene, 117.55, 119.55, 26, (t, c) => {
    const kk = range(t, T.hand, 119.2) * 0.3;
    tower(t, { penInHand: true, lineB: kk }); TW.handPen.visible = true;
    const tip = writeAt('B', kk, t);
    look(c, tip.clone().add(v3(0.38, 0.5, -0.3)), tip.clone().add(v3(-0.03, 0, -0.02)));
    return { exposure: 1.9, ...WARM, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 23. igual que sabía encender la lámpara ----------
  mk('lampara', TW.scene, 119.55, 122.65, 40, (t, c) => {
    const on = smooth(range(t, T.lamp, T.lamp + 0.25));
    tower(t, { lamp: on * (1 - 0.15 * flicker(t, 9, 0.5) * (1 - range(t, T.lamp, T.lamp + 0.8))), lineB: 0.3 });
    const k = ease(range(t, 119.55, 122.65));
    look(c, v3(lerp(1.05, 0.85, k), lerp(1.2, 1.35, k), lerp(0.75, 0.6, k)), v3(0, 1.45, 0));
    const hit = pulse(t, T.lamp, 4);
    return { exposure: 1.9, ...WARM, flash: 0.25 * hit, aberr: 1 + hit * 3, fadeIn: 0.05 };
  });
  // ---------- 24. escribí la última línea, con la letra tranquila ----------
  mk('linea', TW.scene, 122.65, 126.85, 26, (t, c) => {
    const kk = 0.3 + 0.45 * range(t, T.line, 126.3);
    tower(t, { penInHand: true, lineB: kk, lamp: 0.5 }); TW.handPen.visible = true;
    const tip = writeAt('B', kk, t);
    const k = ease(range(t, 122.65, 126.85));
    look(c, tip.clone().add(v3(lerp(0.4, 0.32, k), lerp(0.55, 0.45, k), lerp(-0.35, -0.2, k))), tip.clone().add(v3(-0.03, 0, 0)));
    return { exposure: 1.9, ...WARM, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 25. «Cuando… llame a la puerta, no le abras» ----------
  mk('cuando', K.scene, 126.85, 128.4, 40, (t, c) => {
    const g = smooth(range(t, T.glow, T.glow + 0.4));
    kitchen(t, { moon: 0.5, gap: 0.9 * g, out: 2.5 * g, bolted: 1, hand: v3(0.5, 1.9, -1.0), handI: 0.6 });
    look(c, v3(0.55, 1.15, -0.55), v3(0.05, 0.55, -2.2)); handheld(c, t, 0.003);
    return { exposure: 1.8, ...NIGHT, vig: 1.45, fadeIn: 0.05 };
  });
  mk('llame', K.scene, 128.4, 130.45, 44, (t, c) => {
    kitchen(t, { moon: 0.3, gap: 1, out: 3, feet: t > 128.9, bolted: 1 });
    const k = ease(range(t, 128.4, 130.45));
    look(c, v3(0.05, 0.22, lerp(-0.85, -1.25, k)), v3(0, 0.05, -2.2));
    return { exposure: 1.9, ...NIGHT, vig: 1.45, fadeIn: 0.05 };
  });
  mk('abras', K.scene, 130.45, 131.65, 34, (t, c) => {
    kitchen(t, { moon: 0.2, gap: 1, out: 3, feet: true, bolted: 1, hand: v3(0.7, 1.6, -1.4), handI: 0.9 });
    look(c, v3(0.75, 1.5, -1.35), v3(0.3, 1.5, -2.2));
    const hit = pulse(t, T.abras, 5); shake(c, t, 0.02 * hit, 8);
    return { exposure: 1.85, ...NIGHT, flash: 0.15 * hit, aberr: 1 + hit * 4, glitch: 0.2 * hit, vig: 1.4, fadeIn: 0.03 };
  });
  // ---------- 26. apagué el faro, porque la tormenta estaba llegando ----------
  mk('apague', EX.scene, 131.65, 133.85, 44, (t, c) => {
    const on = t < T.off ? 1 : 0;
    exterior(t, { amp: 0.3, lamp: on, moon: 0.6 });
    look(c, v3(-11, 4.5, 30), v3(0, 10, -2)); handheld(c, t, 0.01);
    return { exposure: 2.0, ...NIGHT, flash: 0.08 * pulse(t, T.off, 10), fadeIn: 0.05 };
  });
  mk('llega', EX.scene, 133.85, 136.85, 44, (t, c) => {
    const bolt = flash(t, [T.bolt, 136.1]);
    const s = smooth(range(t, 133.85, 136.5));
    exterior(t, { amp: lerp(0.4, 1.2, s), moon: 0.15, rain: s, rainAt: v3(-3, 8, 20), bolt });
    const k = ease(range(t, 133.85, 136.85));
    look(c, v3(lerp(-7, -6, k), lerp(3.5, 3, k), lerp(27, 25, k)), v3(2, 6, -2)); handheld(c, t, 0.02);
    return { exposure: 1.95, ...NIGHT, flash: 0.35 * bolt, fadeIn: 0.05 };
  });
  // ---------- 27. me senté a esperarle en la oscuridad, delante del tercer plato ----------
  mk('oscuridad', K.scene, 136.85, 139.95, 46, (t, c) => {
    const bolt = flash(t, [137.6, 139.3]);
    kitchen(t, { moon: 0.3, bolt, gap: 0.5, out: 2, hand: v3(0.3, 1.9, 0.3), handI: 0.5 });
    const sit = smooth(range(t, T.sit + 0.1, T.sit + 1.4));
    put(K.nar, 0, lerp(1.35, 1.02, sit), PI);
    if (sit > 0.5) narSeated(K.nar, 0, 1.02, PI); else { walkPose(K.nar, t * 4, 0.4 * (1 - sit)); }
    K.nar.hips.position.y = lerp(0.92, 0.52, sit);
    look(c, v3(0.08, 1.45, -1.55), v3(0, 0.95, 0.9));
    return { exposure: 1.85, ...NIGHT, flash: 0.25 * bolt, vig: 1.4, fadeIn: 0.05 };
  });
  mk('plato', K.scene, 139.95, 144.0, 40, (t, c) => {
    const bolt = flash(t, [140.8, T.k2 + 0.05]);
    const kn = pulse(t, T.k1, 8) + pulse(t, T.k2, 8);
    kitchen(t, { moon: 0.2, bolt, gap: 0.5, out: 2, feet: true, hand: v3(0.0, 1.5, 0.0), handI: 0.9 * smooth(range(t, 139.95, 140.6)) });
    narSeated(K.nar, 0, 1.02, PI); K.nar.neckG.rotation.x = lerp(0.1, -0.08, smooth(range(t, T.k1, T.k1 + 0.3)));
    setEyes(K.nar, smooth(range(t, T.eyes, T.eyes + 0.6)) * (t < T.k1 ? 0.5 : 1));
    const k = ease(range(t, 139.95, T.k1));
    const hp = headPos(K.nar);
    look(c, v3(0.04, 1.2, lerp(-0.35, -0.15, k)), v3(0, 1.0, 1.0)); setFov(c, 56);
    shake(c, t, 0.025 * kn, 9);
    return { exposure: 1.85, ...NIGHT, flash: 0.3 * bolt + 0.1 * kn, aberr: 1 + 4 * kn, glitch: 0.25 * kn, vig: 1.45, hardEnd: T.end, fadeIn: 0.05 };
  });

  return shots.sort((a, b) => a.start - b.start);
}
