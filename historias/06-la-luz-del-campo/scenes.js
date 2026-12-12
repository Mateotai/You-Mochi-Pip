// «La luz del campo»: el valle de noche, la cocina del abuelo, la luz en su silla y la sombra que llora en la pared.
import * as THREE from 'three';
import {
  clamp, lerp, smooth, ease, range, v3, noise1, flicker, canvasTex, rng, makeFigure, M, box,
  woodTex, plasterTex, wallpaperTex, radialSprite, makeDust, walkPose, grain, stains,
} from '/motor/src/builders.js';
import { PI, cam, look, shake, handheld, setFov, pulse, standPose, seatPose, plane, makeRoom } from '/motor/src/kit.js';
import { T } from './timeline.js';

const WARM = { tint: [1.1, 0.96, 0.82], desat: 0.3 };
const NIGHT = { tint: [0.86, 0.95, 1.12], desat: 0.3 };

// ---------- ayudas ----------
// pared con huecos: holes = [{a, b, y0, y1}] a lo largo del ancho (de -w/2 a w/2)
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
function makeOrb(scene, size = 1, shadow = false) {
  const g = new THREE.Group(); scene.add(g);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(255,170,80,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
  halo.scale.setScalar(0.55 * size); g.add(halo);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(255,240,200,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  core.scale.setScalar(0.12 * size); g.add(core);
  const l = new THREE.PointLight(0xffb060, 0, 7, 1.6); g.add(l);
  if (shadow) { l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.004; l.shadow.camera.near = 0.05; }
  const o = { g, halo, core, l, size };
  o.set = (a, li = 3) => { g.visible = a > 0.001; halo.material.opacity = 0.8 * a; core.material.opacity = a; l.intensity = li * a; };
  o.set(0);
  return o;
}
function invisible(fig) {
  fig.root.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.colorWrite = false; o.material.depthWrite = false; o.castShadow = true; } });
}
function noShadow(obj) { obj.traverse((o) => { if (o.isMesh) o.castShadow = false; }); }
function barefoot(fig, skin) { fig.legL.kn.children.concat(fig.legR.kn.children).forEach((o) => { if (o.isMesh && o.geometry.type === 'BoxGeometry') o.material = M.std({ color: skin, roughness: 0.7 }); }); }
// mano para los primeros planos (palma + dedos); glow() la ilumina desde dentro
function makeHand() {
  const g = new THREE.Group();
  const m = M.std({ color: 0xcbb8a6, roughness: 0.6, emissive: 0x000000 });
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), m); palm.scale.set(1, 1.15, 0.36); g.add(palm);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.06 - Math.abs(i - 1.5) * 0.01, 4, 10), m); f.position.set(-0.03 + i * 0.02, 0.085 - Math.abs(i - 1.5) * 0.006, 0); f.rotation.z = (i - 1.5) * 0.06; g.add(f); }
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.045, 4, 10), m); th.position.set(-0.058, 0.0, 0.006); th.rotation.z = 0.8; g.add(th);
  const l = new THREE.PointLight(0xff5a20, 0, 1.2, 2); l.position.z = 0.06; g.add(l);
  const glowS = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(255,90,30,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); glowS.scale.setScalar(0.35); glowS.position.z = 0.02; g.add(glowS);
  const hand = { g, m, l, glowS };
  hand.glow = (a) => { m.emissive.setRGB(0.75 * a, 0.08 * a, 0.02 * a); m.color.setRGB(0.8 - 0.1 * a, 0.72 - 0.5 * a, 0.65 - 0.55 * a); l.intensity = 1.2 * a; glowS.material.opacity = 0.55 * a; };
  hand.glow(0);
  return hand;
}

export function buildAllShots() {
  const headPos = (f) => { f.root.updateMatrixWorld(true); return f.head.getWorldPosition(v3(0, 0, 0)); };
  const handPos = (f, right = true) => { f.root.updateMatrixWorld(true); const a = right ? f.armR : f.armL; return a.el.localToWorld(v3(0, -0.3, 0)); };
  const put = (f, x, z, ry, y = 0) => { f.root.visible = true; f.root.position.set(x, y, z); f.root.rotation.set(0, ry, 0); };
  const ABUC = { male: true, gown: 0x6a5040, skin: 0xc4b2a0, hair: 0xd4d0c8, pants: 0x3a3630 };
  const NARC = { male: true, gown: 0x4b5058, skin: 0xcbb8a6, hair: 0x15100c, pants: 0x25272c };
  const SONC = { male: true, gown: 0x8a9ab0, skin: 0xcbb8a6, hair: 0x2a2018, pants: 0x8a9ab0 };

  // =================== EL VALLE ===================
  const VL = { scene: new THREE.Scene() };
  VL.scene.background = new THREE.Color(0x0b1019); VL.scene.fog = new THREE.FogExp2(0x0d121c, 0.016);
  const hgt = (x, z) => { const r = Math.hypot(x, z); return smooth(range(r, 16, 90)) * (11 + 6 * Math.sin(x * 0.045) + 5 * Math.cos(z * 0.06)) + 0.4 * Math.sin(x * 0.3) * Math.cos(z * 0.25); };
  {
    const geo = new THREE.PlaneGeometry(320, 320, 140, 140); geo.rotateX(-PI / 2);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, hgt(p.getX(i), p.getZ(i)));
    geo.computeVertexNormals();
    const grassTex = canvasTex(256, 256, (g, w, h) => { const r = rng(5); g.fillStyle = '#26301f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${60 + r() * 50},${70 + r() * 50},${40 + r() * 30},0.5)`; g.fillRect(r() * w, r() * h, 1, 3 + r() * 4); } }, { repeat: [80, 80] });
    const ground = new THREE.Mesh(geo, M.std({ map: grassTex, roughness: 1 })); ground.receiveShadow = true; VL.scene.add(ground);
    // la casa
    const wallM = M.std({ map: plasterTex(81, [2, 1], '#9a8f7c'), roughness: 1 });
    const house = new THREE.Group(); VL.scene.add(house);
    const body = box(7, 3, 5, wallM); body.position.y = 1.5; house.add(body);
    const roofM = M.std({ color: 0x4a2c22, roughness: 0.9 });
    for (const s of [-1, 1]) { const r = box(7.6, 0.15, 3.1, roofM); r.position.set(0, 3.75, s * 1.3); r.rotation.x = s * 0.55; house.add(r); }
    const gable = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 7, 3, 1), wallM); gable.rotation.z = PI / 2; gable.scale.set(1, 1, 0.5); gable.position.y = 3.0; noShadow(gable);
    VL.winM = new THREE.MeshBasicMaterial({ color: 0xffb468, toneMapped: false });
    VL.wins = [];
    for (const x of [-2.2, 2.2]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.0), VL.winM); w.position.set(x, 1.7, 2.51); house.add(w); VL.wins.push(w); const fr = box(1.0, 1.1, 0.05, M.std({ color: 0x2a1c12 })); fr.position.set(x, 1.7, 2.49); house.add(fr); }
    const door = box(1.0, 2.1, 0.06, M.std({ color: 0x3a2618 })); door.position.set(0, 1.05, 2.52); house.add(door);
    VL.winL = new THREE.PointLight(0xffa860, 0, 9, 1.6); VL.winL.position.set(0, 1.7, 3.6); VL.scene.add(VL.winL);
    // la valla
    const fM = M.std({ color: 0x3a2e22, roughness: 0.95 });
    for (let x = -14; x <= 14; x += 1.4) { const p = box(0.1, 1.15, 0.1, fM); p.position.set(x, 0.57, 9); VL.scene.add(p); }
    for (const y of [0.45, 0.95]) { const r = box(28.2, 0.07, 0.05, fM); r.position.set(0, y, 9); VL.scene.add(r); }
    // luces del pueblo en las laderas
    VL.village = [];
    const r = rng(17);
    for (let i = 0; i < 70; i++) {
      const a = (r() - 0.5) * PI * 1.3, d = 45 + r() * 90, x = Math.sin(a) * d, z = 15 + Math.cos(a) * d;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(255,190,110,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      s.position.set(x, hgt(x, z) + 0.5, z); s.scale.setScalar(0.9 + r() * 1.2); VL.scene.add(s); VL.village.push(s);
    }
    VL.moon = new THREE.DirectionalLight(0x8ea0c8, 1.6); VL.moon.position.set(-20, 30, 25); VL.scene.add(VL.moon);
    VL.hemi = new THREE.HemisphereLight(0x4a5a7a, 0x0a0c08, 0.9); VL.scene.add(VL.hemi);
    VL.fill = new THREE.PointLight(0x9fb0d8, 0, 6, 1.5); VL.scene.add(VL.fill);
    VL.orb = makeOrb(VL.scene, 1.6);
    VL.orbs = [];
    for (let i = 0; i < 26; i++) { const o = makeOrb(VL.scene, 0.9 + r() * 0.8); o.l.distance = 3; o.home = v3((r() - 0.5) * 26, 0.4 + r() * 1.2, i < 9 ? 3 + r() * 5 : 10 + r() * 14); VL.orbs.push(o); }
    VL.abu = makeFigure(ABUC); barefoot(VL.abu, 0xc4b2a0); VL.scene.add(VL.abu.root);
    VL.nar = makeFigure(NARC); VL.son = makeFigure(SONC); VL.son.root.scale.setScalar(0.55); VL.scene.add(VL.nar.root, VL.son.root);
    VL.hand = makeHand(); VL.scene.add(VL.hand.g);
    VL.dust = makeDust(200, 0.04, v3(0, 2, 8), v3(30, 4, 20), 9, 0xb8c8e8, 0.25); VL.scene.add(VL.dust);
  }
  function valley(t, o = {}) {
    VL.dust.userData.update(t);
    const vil = o.village ?? 1, win = o.win ?? 1;
    VL.village.forEach((s, i) => { s.material.opacity = vil * (0.75 + 0.25 * Math.sin(t * 1.3 + i)); s.visible = vil > 0.01; });
    VL.winM.color.setRGB(1, 0.7, 0.41).multiplyScalar(win); VL.winL.intensity = 3 * win;
    VL.moon.intensity = 1.6 * (o.moon ?? 1); VL.hemi.intensity = 0.9 * (o.moon ?? 1); VL.fill.intensity = 0;
    VL.orb.set(o.orb ?? 0, 2.5); if (o.orbAt) VL.orb.g.position.copy(o.orbAt);
    VL.orbs.forEach((b, i) => { b.set((o.orbs ?? 0) * (0.6 + 0.4 * Math.sin(t * 2 + i)), 0.8); b.g.position.copy(b.home).add(v3(0.2 * Math.sin(t * 0.7 + i), 0.08 * Math.sin(t * 1.3 + i * 2), 0)); });
    VL.abu.root.visible = false; VL.nar.root.visible = false; VL.son.root.visible = false; VL.hand.g.visible = false; VL.hand.glow(0);
    standPose(VL.abu); standPose(VL.nar); standPose(VL.son);
  }
  // el narrador con el niño en brazos; mano sobre sus ojos
  const fillAt = (p, i = 1.2) => { VL.fill.position.copy(p); VL.fill.intensity = i; };
  function carry(t, x, z, ry, walk = 0) {
    put(VL.nar, x, z, ry); walkPose(VL.nar, t * 5, walk);
    VL.nar.armL.sh.rotation.set(-0.75, 0, 0.35); VL.nar.armL.el.rotation.set(-1.2, 0, 0);
    VL.nar.armR.sh.rotation.set(-1.55, 0, -0.1); VL.nar.armR.el.rotation.set(-0.9, 0, 0);
    const fw = v3(Math.sin(ry), 0, Math.cos(ry)), rt = v3(Math.cos(ry), 0, -Math.sin(ry));
    VL.son.root.visible = true; VL.son.root.position.set(x, 0.6, z).addScaledVector(fw, 0.22).addScaledVector(rt, -0.05); VL.son.root.rotation.set(0, ry + PI / 2, 0);
    VL.son.legL.hp.rotation.set(-1.1, 0, -0.3); VL.son.legR.hp.rotation.set(-1.1, 0, 0.3); VL.son.legL.kn.rotation.x = VL.son.legR.kn.rotation.x = 1.0;
    VL.son.armL.sh.rotation.set(-0.3, 0, 0.3); VL.son.armR.sh.rotation.set(-0.3, 0, -0.3); VL.son.neckG.rotation.set(0.1, 0, 0.0);
    // mano sobre los ojos del niño
    VL.son.root.updateMatrixWorld(true);
    const eye = VL.son.eyes.localToWorld(v3(0, 0, 0.13));
    VL.nar.armR.sh.rotation.set(-1.45, 0, -0.45); VL.nar.armR.el.rotation.set(-1.25, 0, 0);
    VL.hand.g.visible = true; VL.hand.g.position.copy(eye); VL.hand.g.lookAt(headPos(VL.son)); VL.hand.g.rotateZ(1.4);
    VL.hand.g.scale.setScalar(0.85);
    return eye;
  }

  // =================== LA COCINA (y los dos cuartos) ===================
  const K = { scene: new THREE.Scene() };
  K.scene.background = new THREE.Color(0x010102); K.scene.fog = new THREE.FogExp2(0x030304, 0.06);
  {
    const wallM = M.std({ map: plasterTex(91, [1, 1], '#a39a86'), roughness: 1 });
    const floor = plane(4.5, 4.5, M.std({ map: woodTex(92, [1, 1]), roughness: 0.75 })); floor.rotation.x = -PI / 2; K.scene.add(floor);
    const ceil = plane(4.5, 4.5, M.std({ map: plasterTex(93, [1, 1]) })); ceil.rotation.x = PI / 2; ceil.position.y = 2.6; K.scene.add(ceil);
    const left = plane(4.5, 2.6, wallM); left.position.set(-2.25, 1.3, 0); left.rotation.y = PI / 2; K.scene.add(left);
    const right = holedWall(4.5, 2.6, [{ a: -0.6, b: 0.4, y0: 0.95, y1: 1.95 }], wallM); right.position.set(2.25, 0, 0); right.rotation.y = -PI / 2; K.scene.add(right);
    const back = holedWall(4.5, 2.6, [{ a: -1.85, b: -0.95, y0: 0, y1: 2.05 }], wallM); back.position.set(0, 0, -2.25); K.scene.add(back);
    const front = holedWall(4.5, 2.6, [{ a: -1.65, b: -0.75, y0: 0, y1: 2.05 }], wallM); front.position.set(0, 0, 2.25); front.rotation.y = PI; K.scene.add(front);
    // ventana: marco, cristal y la noche detrás
    const frM = M.std({ color: 0x3a2a1c, roughness: 0.8 });
    const wx = 2.24;
    for (const [dz, dy, w, h] of [[0, 0.95, 1.06, 0.06], [0, 1.95, 1.06, 0.06], [-0.5, 1.45, 0.06, 1.06], [0.5, 1.45, 0.06, 1.06], [0, 1.45, 0.04, 1.0]]) { const b = box(0.08, h, w, frM); b.position.set(wx, dy, 0.1 + dz); K.scene.add(b); }
    K.glassM = new THREE.MeshBasicMaterial({ color: 0x0c1220, transparent: true, opacity: 0.85 });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), K.glassM); glass.position.set(2.27, 1.45, 0.1); glass.rotation.y = -PI / 2; K.scene.add(glass);
    K.farOrb = makeOrb(K.scene, 1.2); K.farOrb.g.position.set(14, 1.1, -1.5); K.farOrb.l.distance = 0.01;
    const fence = new THREE.Group(); for (let z = -6; z <= 6; z += 1.0) { const p = box(0.08, 1.0, 0.08, M.std({ color: 0x1a1612 })); p.position.set(11, 0.5, z); fence.add(p); } K.scene.add(fence);
    // mesa, mantel, sillas
    const wM = M.std({ map: woodTex(94, [0.5, 0.5]), roughness: 0.7, color: 0x8a6a48 });
    K.table = new THREE.Group();
    const top = box(1.3, 0.05, 0.85, wM); top.position.y = 0.75; K.table.add(top);
    for (const [x, z] of [[-0.58, -0.36], [0.58, -0.36], [-0.58, 0.36], [0.58, 0.36]]) { const l = box(0.06, 0.75, 0.06, wM); l.position.set(x, 0.375, z); K.table.add(l); }
    K.table.position.set(0, 0, -0.2); K.scene.add(K.table);
    const clothTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d8d0bc'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(150,40,40,0.45)'; for (let i = 0; i < 8; i++) { g.fillRect(i * 32, 0, 14, h); g.fillRect(0, i * 32, w, 14); } grain(g, w, h, 14, rng(3)); }, { repeat: [2, 2] });
    const clothM = M.std({ map: clothTex, roughness: 1, side: THREE.DoubleSide });
    K.cloth = new THREE.Group();
    const ct = box(1.5, 0.012, 1.05, clothM); ct.position.y = 0.782; K.cloth.add(ct);
    for (const [x, z, w, d] of [[0, 0.52, 1.5, 0.01], [0, -0.52, 1.5, 0.01], [0.75, 0, 0.01, 1.05], [-0.75, 0, 0.01, 1.05]]) { const s = box(w, 0.28, d, clothM); s.position.set(x, 0.64, z); K.cloth.add(s); }
    K.cloth.position.copy(K.table.position); K.scene.add(K.cloth);
    K.clothWin = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.1), clothM); K.clothWin.position.set(2.2, 1.45, 0.1); K.clothWin.rotation.y = -PI / 2; K.scene.add(K.clothWin);
    K.clothFloor = new THREE.Mesh(new THREE.CircleGeometry(0.5, 9), clothM); K.clothFloor.rotation.x = -PI / 2; K.clothFloor.scale.set(1.3, 0.8, 1); K.clothFloor.position.set(1.45, 0.006, 0.2); K.scene.add(K.clothFloor);
    const mkChair = () => {
      const g = new THREE.Group(); const s = box(0.44, 0.04, 0.42, wM); s.position.y = 0.46; g.add(s);
      const b = box(0.44, 0.55, 0.04, wM); b.position.set(0, 0.76, -0.2); g.add(b);
      for (const [x, z] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) { const l = box(0.035, 0.46, 0.035, wM); l.position.set(x, 0.23, z); g.add(l); }
      K.scene.add(g); return g;
    };
    K.chairA = mkChair(); K.chairA.position.set(0, 0, -0.95);
    K.chairN = mkChair(); K.chairN.position.set(0.1, 0, 0.6); K.chairN.rotation.y = PI;
    K.cup = new THREE.Group();
    const cupM = M.std({ color: 0xe8e2d6, roughness: 0.4 });
    const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.08, 16), cupM); cb.position.y = 0.04; K.cup.add(cb);
    const hdl = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 12), cupM); hdl.position.set(0.045, 0.045, 0); K.cup.add(hdl);
    K.scene.add(K.cup);
    // candil
    K.lamp = new THREE.Group();
    const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.08, 16), M.std({ color: 0x8a7040, metalness: 0.6, roughness: 0.4 })); lb.position.y = 0.04; K.lamp.add(lb);
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.18, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, roughness: 0.1 })); ch.position.y = 0.17; K.lamp.add(ch);
    K.flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(255,200,110,1)'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); K.flame.scale.set(0.06, 0.1, 1); K.flame.position.y = 0.15; K.lamp.add(K.flame);
    K.lampL = new THREE.PointLight(0xffb468, 0, 7, 1.5); K.lampL.position.y = 0.3; K.lamp.add(K.lampL);
    K.lamp.position.set(-0.35, 0.79, -0.15); K.scene.add(K.lamp);
    K.moon = new THREE.SpotLight(0x8ea4d8, 0, 8, 0.5, 0.6, 1.2); K.moon.position.set(3.6, 2.3, 0.1); K.moon.target.position.set(0.3, 0, 0.2); K.scene.add(K.moon, K.moon.target);
    K.hemi = new THREE.HemisphereLight(0x46526a, 0x0a0806, 0.2); K.scene.add(K.hemi);
    // cuarto del narrador (delante) y del hijo (detrás)
    const roomM = M.std({ map: plasterTex(95, [1, 1], '#8c8472') });
    const fl = M.std({ map: woodTex(96, [1, 1]), roughness: 0.8 }), ce = M.std({ map: plasterTex(97, [1, 1]) });
    const nr = makeRoom({ w: 3, d: 3, h: 2.6, wallMat: roomM, floorMat: fl, ceilMat: ce, skip: { back: true } }); nr.group.position.set(-1.2, 0, 3.76); K.scene.add(nr.group);
    const sr = makeRoom({ w: 3, d: 3, h: 2.6, wallMat: roomM, floorMat: fl, ceilMat: ce, skip: { front: true } }); sr.group.position.set(-1.4, 0, -3.76); K.scene.add(sr.group);
    K.roomL = new THREE.PointLight(0x8ea4d8, 0, 4, 1.5); K.scene.add(K.roomL);
    const bedM = M.std({ color: 0x6a6458, roughness: 1 }), sheetM = M.std({ color: 0xb8b2a6, roughness: 1 });
    const bed1 = box(1.0, 0.45, 2.0, bedM); bed1.position.set(-2.0, 0.225, 3.9); K.scene.add(bed1);
    const sh1 = box(1.02, 0.12, 1.5, sheetM); sh1.position.set(-2.0, 0.5, 4.15); K.scene.add(sh1);
    const bed2 = box(0.8, 0.4, 1.6, bedM); bed2.position.set(-1.4, 0.2, -4.4); K.scene.add(bed2);
    K.sheet2 = box(0.82, 0.1, 1.1, sheetM); K.sheet2.position.set(-1.4, 0.44, -4.2); K.scene.add(K.sheet2);
    // las luces
    K.orb = makeOrb(K.scene, 1.0, true);
    K.small = [0, 1, 2, 3, 4, 5].map((i) => { const o = makeOrb(K.scene, 0.55 - i * 0.03); o.l.distance = 2; return o; });
    // el hombre que no está: solo su sombra en la pared
    K.man = makeFigure({ male: true }); invisible(K.man); K.scene.add(K.man.root);
    [K.table, K.cloth, K.chairA, K.chairN, K.cup, K.lamp].forEach(noShadow);
    // personajes
    K.abu = makeFigure(ABUC); K.nar = makeFigure(NARC); K.son = makeFigure(SONC); K.son.root.scale.setScalar(0.55);
    [K.abu, K.nar, K.son].forEach((f) => { noShadow(f.root); K.scene.add(f.root); });
    K.dust = makeDust(120, 0.02, v3(0, 1.3, 0), v3(4.4, 2.6, 4.4), 7, 0xffd9a0, 0.3); K.scene.add(K.dust);
  }
  function kitchen(t, o = {}) {
    K.dust.userData.update(t);
    const lamp = o.lamp ?? 0, f = flicker(t, 3, 0.15);
    K.lampL.intensity = 3.2 * lamp * (1 - 0.2 * f); K.flame.material.opacity = lamp; K.flame.scale.set(0.06, 0.1 + 0.01 * Math.sin(t * 17), 1);
    K.moon.intensity = 6 * (o.moon ?? 0.5); K.hemi.intensity = lerp(0.12, 0.45, lamp);
    K.farOrb.set(o.far ?? 0);
    const cl = o.cloth ?? 'table';
    K.cloth.visible = cl === 'table'; K.clothWin.visible = cl === 'win'; K.clothFloor.visible = cl === 'floor';
    K.cup.position.set(0.18, 0.79, -0.5);
    K.chairA.position.set(0, 0, -0.95); K.chairA.rotation.set(0, 0, 0);
    K.orb.set(o.orb ?? 0, 2.6); K.orb.g.position.set(0, 1.15, -0.95);
    K.small.forEach((s) => s.set(0));
    K.man.root.visible = (o.man ?? 0) > 0; put(K.man, -1.45, -0.6, PI / 2 + 0.25); standPose(K.man); K.man.root.visible = (o.man ?? 0) > 0;
    [K.abu, K.nar, K.son].forEach((p) => { p.root.visible = false; standPose(p); p.root.rotation.set(0, 0, 0); });
    K.roomL.intensity = o.room ?? 0; if (o.roomAt) K.roomL.position.copy(o.roomAt); K.sheet2.visible = true;
  }
  const abuSeated = (asleep = 0) => {
    put(K.abu, 0, -0.95, 0); seatPose(K.abu, 0.48);
    K.abu.neckG.rotation.set(0.1 + 0.75 * asleep, 0, 0.2 * asleep); K.abu.spine.rotation.x = 0.12 + 0.15 * asleep;
    K.abu.armL.sh.rotation.set(-0.5 + 0.2 * asleep, 0, 0.12); K.abu.armR.sh.rotation.set(-0.5 + 0.2 * asleep, 0, -0.12);
  };

  const shots = [];
  const mk = (name, scene, start, end, fov, fn) => { const c = cam(fov); shots.push({ name, start, end, scene, camera: c, update: (t) => fn(t, c) }); };

  // ---------- GANCHO / MINIATURA: la luz en su silla y la sombra del hombre en la pared ----------
  mk('hook', K.scene, -20, -19, 50, (th, c) => {
    kitchen(th, { orb: 1, man: 1, cloth: 'floor', moon: 0.2 });
    K.man.neckG.rotation.x = 0.35; K.man.armR.sh.rotation.set(-0.4, 0, 0.3); K.man.armR.el.rotation.x = -1.6;
    const kick = pulse(th, 0.12, 6), push = th >= 0.12 ? 1 - Math.exp(-(th - 0.12) * 3) : 0;
    look(c, v3(lerp(1.6, 1.45, push), 1.25, lerp(0.75, 0.6, push)), v3(-2.25, 1.35, -0.55)); setFov(c, 56); shake(c, th, 0.02 * kick, 3);
    return { exposure: 1.7, ...WARM, flash: kick * 0.25, aberr: 1.5 + kick * 4, vig: 1.25 };
  });

  // ---------- 1. el valle ----------
  mk('valle', VL.scene, 0, 4.0, 46, (t, c) => {
    valley(t, { orb: 1, orbAt: v3(3, 0.9, 16) });
    const k = ease(range(t, 0, 4.0));
    look(c, v3(lerp(-6, -4.5, k), lerp(5.5, 4.2, k), lerp(-8, -6, k)), v3(2, 1.5, 20)); handheld(c, t, 0.01);
    return { exposure: 1.9, ...NIGHT, fadeIn: 0.8 };
  });
  mk('dormido', K.scene, 4.0, 7.35, 44, (t, c) => {
    kitchen(t, { lamp: 1 });
    abuSeated(smooth(range(t, 5.6, T.sleep)));
    const hp = headPos(K.abu);
    const k = ease(range(t, 4.0, 7.35));
    look(c, v3(lerp(1.3, 1.0, k), 1.35, lerp(0.9, 0.6, k)), v3(hp.x, hp.y - 0.15, hp.z)); handheld(c, t, 0.005);
    return { exposure: 1.75, ...WARM, fadeIn: 0.1 };
  });
  mk('oscuras', VL.scene, 7.35, 10.6, 50, (t, c) => {
    const off = t >= T.dark ? 0 : 1;
    valley(t, { village: off, win: off, orb: off, orbAt: v3(3, 0.9, 16), moon: lerp(1, 0.35, smooth(range(t, T.dark, T.dark + 0.3))) });
    const k = ease(range(t, 7.35, 10.6));
    look(c, v3(lerp(-3, -2.5, k), 3.2, lerp(-6, -5.2, k)), v3(4, 3, 30));
    return { exposure: 1.9, ...NIGHT, flash: 0.15 * pulse(t, T.dark, 8), fadeIn: 0.05 };
  });
  // ---------- 2. la taza · abrió los ojos ----------
  mk('taza', K.scene, 10.6, 13.7, 40, (t, c) => {
    kitchen(t, { lamp: 0.25, moon: 0.4 });
    abuSeated(1 - smooth(range(t, 13.3, 13.7)) * 0.3);
    put(K.nar, 0.55, -0.2, -PI / 2); K.nar.spine.rotation.x = 0.25;
    const reach = smooth(range(t, 10.9, 11.4)) - 0.3 * smooth(range(t, 12.3, 12.9)); K.nar.armR.sh.rotation.set(-1.1 * reach, 0, 0.15);
    const hand = handPos(K.nar);
    const moved = smooth(range(t, 11.3, 12.0));
    K.cup.position.set(lerp(0.18, 0.42, moved), 0.79, lerp(-0.5, -0.35, moved));
    look(c, v3(0.1, 1.65, 0.95), v3(0.25, 0.8, -0.45)); handheld(c, t, 0.004);
    return { exposure: 1.85, ...WARM, fadeIn: 0.05 };
  });
  mk('vuelve', K.scene, 13.7, 16.35, 42, (t, c) => {
    const on = t >= T.back ? 1 : 0;
    kitchen(t, { lamp: 0.25 + 0.75 * on, far: on, moon: 0.4 });
    abuSeated(0);
    const hp = headPos(K.abu);
    look(c, v3(hp.x - 0.75, hp.y + 0.05, hp.z + 0.85), v3(hp.x + 0.35, hp.y - 0.05, hp.z)); handheld(c, t, 0.004);
    return { exposure: 1.8, ...WARM, flash: 0.12 * pulse(t, T.back, 6), fadeIn: 0.05 };
  });
  // ---------- 3. pequeña, del color de una vela, al otro lado de la valla ----------
  mk('vela', K.scene, 16.35, 21.7, 30, (t, c) => {
    kitchen(t, { lamp: 1, far: 1, moon: 0.3 });
    K.farOrb.g.position.set(14, 1.1 + 0.05 * Math.sin(t * 1.4), -1.5);
    const k = ease(range(t, 16.35, 21.7));
    look(c, v3(lerp(0.6, 1.5, k), 1.45, lerp(0.15, 0.0, k)), v3(14, 1.1, -1.5)); setFov(c, lerp(34, 18, k)); handheld(c, t, 0.003);
    return { exposure: 1.85, ...WARM, fadeIn: 0.05 };
  });
  mk('linterna', VL.scene, 21.7, 27.2, 40, (t, c) => {
    valley(t, { orb: 1, orbAt: v3(lerp(-4, 2, range(t, 21.7, 27.2)), 0.95 + 0.04 * Math.sin(t * 5.5), 15) });
    const op = VL.orb.g.position;
    const k = ease(range(t, 21.7, 27.2));
    look(c, v3(op.x - lerp(1.5, 0.4, k), 1.15, 9.6), v3(op.x, lerp(0.9, 1.3, k), op.z)); handheld(c, t, 0.008);
    // nadie la lleva: se revela al final del plano
    return { exposure: 1.9, ...NIGHT, fadeIn: 0.05, fadeOut: 0.1 };
  });
  // ---------- 4. se frotó los ojos · «no la mires de frente» ----------
  mk('frota', K.scene, 27.2, 30.0, 40, (t, c) => {
    kitchen(t, { lamp: 1 });
    abuSeated(0);
    const r2 = smooth(range(t, 27.4, 27.9)) - smooth(range(t, 29.2, 29.8));
    K.abu.armR.sh.rotation.set(-0.5 - 1.6 * r2, 0, 0.1 - 0.3 * r2); K.abu.armR.el.rotation.x = -0.9 - 0.9 * r2;
    K.abu.armR.sh.rotation.z += 0.04 * Math.sin(t * 14) * r2;
    const hp = headPos(K.abu);
    look(c, v3(hp.x + 0.55, hp.y + 0.02, hp.z + 0.9), v3(hp.x, hp.y - 0.1, hp.z)); handheld(c, t, 0.004);
    return { exposure: 1.8, ...WARM, fadeIn: 0.05 };
  });
  mk('advierte', K.scene, 30.0, 35.85, 34, (t, c) => {
    kitchen(t, { lamp: 1 });
    abuSeated(0); K.abu.neckG.rotation.set(-0.05, 0.25, 0); K.abu.spine.rotation.x = 0.25 + 0.08 * smooth(range(t, 31.0, 33.0));
    const hp = headPos(K.abu);
    const k = ease(range(t, 30.0, 35.85));
    look(c, v3(hp.x + 0.25, hp.y, hp.z + lerp(1.1, 0.6, k)), hp);
    const hit = pulse(t, T.warn, 4);
    return { exposure: 1.8, ...WARM, aberr: hit * 2, vig: 1.25, fadeIn: 0.05 };
  });
  // ---------- 5. tapó el cristal con el mantel ----------
  mk('mantel', K.scene, 35.85, 40.65, 44, (t, c) => {
    const w = smooth(range(t, 37.9, 39.3));
    kitchen(t, { lamp: 1, far: 1, cloth: w < 0.5 ? 'table' : 'win' });
    const p = range(t, 37.0, 39.4);
    put(K.abu, lerp(0.6, 1.85, smooth(p)), lerp(-0.6, 0.15, smooth(p)), lerp(PI / 2, PI / 2 + 0.1, p)); walkPose(K.abu, t * 5, p > 0 && p < 1 ? 0.6 : 0);
    K.abu.armL.sh.rotation.set(-1.4 * w, 0, 0.2); K.abu.armR.sh.rotation.set(-1.4 * w, 0, -0.2); K.abu.spine.rotation.x = 0.08;
    K.clothWin.scale.set(1, 0.4 + 0.6 * smooth(range(t, 38.8, 39.4)), 1); K.clothWin.position.y = 1.9 - 0.45 * smooth(range(t, 38.8, 39.4));
    const k = ease(range(t, 35.85, 40.65));
    look(c, v3(lerp(-0.9, -0.6, k), 1.45, lerp(1.3, 1.0, k)), v3(1.8, 1.25, 0.0)); handheld(c, t, 0.005);
    return { exposure: 1.75, ...WARM, fadeIn: 0.05 };
  });
  // ---------- 6. la promesa: ninguna lámpara ----------
  mk('promesa', K.scene, 40.65, 44.0, 40, (t, c) => {
    kitchen(t, { lamp: 1, cloth: 'win' });
    abuSeated(0); K.abu.neckG.rotation.set(0.05, 0, 0); K.abu.armR.sh.rotation.set(-1.2, 0, 0.1); K.abu.armR.el.rotation.x = -0.4;
    put(K.nar, 0.1, 0.62, PI); seatPose(K.nar, 0.48);
    const k = ease(range(t, 40.65, 44.0));
    look(c, v3(lerp(1.4, 1.2, k), 1.35, lerp(0.9, 0.6, k)), v3(0.0, 0.95, -0.4)); handheld(c, t, 0.005);
    return { exposure: 1.75, ...WARM, fadeIn: 0.05 };
  });
  mk('lampara', K.scene, 44.0, 48.95, 30, (t, c) => {
    const off = 1 - smooth(range(t, T.lampOff, T.lampOff + 0.2));
    kitchen(t, { lamp: off * (1 - 0.3 * flicker(t, 7, 0.6)), cloth: 'win', moon: 0.15 });
    const lp = v3(-0.35, 0.95, -0.15);
    const k = ease(range(t, 44.0, 48.95));
    look(c, v3(lp.x + lerp(1.3, 1.0, k), lp.y + 0.35, lp.z + lerp(1.4, 1.1, k)), lp.clone().add(v3(0, -0.1, 0)));
    return { exposure: 1.75, ...WARM, fadeIn: 0.05 };
  });
  // ---------- 7. esa noche · a las cuatro, una silla en la cocina ----------
  mk('noche', VL.scene, 48.95, 52.5, 46, (t, c) => {
    valley(t, { win: 1 - smooth(range(t, 50.6, 50.75)), orb: 0 });
    const k = ease(range(t, 48.95, 52.5));
    look(c, v3(lerp(-4, -3, k), 2.2, lerp(12, 10.5, k)), v3(0, 1.7, 0)); handheld(c, t, 0.006);
    return { exposure: 1.9, ...NIGHT, fadeIn: 0.1 };
  });
  mk('despierta', K.scene, 52.5, 57.45, 46, (t, c) => {
    kitchen(t, { cloth: 'floor', moon: 0.8, orb: 0.25, room: 5.0, roomAt: v3(-0.9, 2.1, 4.9) });
    K.orb.l.intensity = 0.4;
    put(K.nar, -2.0, 4.3, PI); seatPose(K.nar, 0.5); K.nar.root.position.y = 0.0;
    const up = smooth(range(t, T.four - 0.1, T.four + 0.5));
    K.nar.legL.hp.rotation.x = K.nar.legR.hp.rotation.x = -PI / 2; K.nar.spine.rotation.x = lerp(-1.3, 0.05, up); K.nar.root.position.z = 4.3;
    K.nar.neckG.rotation.set(0, -0.6 * smooth(range(t, T.drag, T.drag + 0.6)), 0);
    const k = ease(range(t, 52.5, 57.45));
    look(c, v3(-0.6, 1.5, lerp(5.2, 5.0, k)), v3(-2.0, 0.85, 4.0)); handheld(c, t, 0.006);
    shake(c, t, 0.004 * pulse(t, T.drag, 2), 3);
    return { exposure: 1.9, ...NIGHT, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 8. por la puerta entreabierta: el mantel en el suelo ----------
  mk('rendija', K.scene, 57.45, 61.45, 40, (t, c) => {
    kitchen(t, { cloth: 'floor', moon: 1.0, orb: 0.5 });
    K.orb.core.material.opacity = 0; K.orb.halo.material.opacity = 0;
    const k = ease(range(t, 57.45, 61.45));
    look(c, v3(lerp(-1.25, -1.15, k), 1.5, lerp(2.9, 2.5, k)), v3(lerp(-0.6, 1.4, smooth(range(t, 58.6, 60.0))), lerp(0.9, 0.05, smooth(range(t, 58.6, 60.0))), lerp(0.5, 0.2, k)));
    return { exposure: 1.9, ...NIGHT, vig: 1.35, fadeIn: 0.05 };
  });
  // ---------- 9. donde siempre se sentaba él: una luz a la altura de su cara ----------
  mk('luz', K.scene, 61.45, 68.5, 40, (t, c) => {
    const a = smooth(range(t, 62.4, T.light + 0.3));
    kitchen(t, { cloth: 'floor', moon: 0.4, orb: 0.15 + 0.85 * a });
    K.chairA.rotation.y = 0.15; K.chairA.position.set(0.05, 0, -1.0);
    const k = ease(range(t, 61.45, 68.5));
    look(c, v3(lerp(-1.15, -1.0, k), 1.4, lerp(2.6, 1.6, k)), v3(0, lerp(0.8, 1.1, k), -0.95)); handheld(c, t, 0.004);
    const hit = pulse(t, T.light, 4);
    return { exposure: 1.8, ...WARM, flash: hit * 0.1, aberr: 1 + hit * 2, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 10. miré a la pared · ni la silla ni la mesa · solo un hombre de pie ----------
  const wallShot = (t, c, man, z0, z1, ta, tb) => {
    kitchen(t, { cloth: 'floor', moon: 0.25, orb: 1, man });
    K.man.neckG.rotation.x = 0.35 + 0.05 * Math.sin(t * 0.8);
    const sob = smooth(range(t, T.shake - 0.6, T.shake)) * (0.5 + 0.5 * Math.sin(t * 2.3));
    K.man.armR.sh.rotation.set(-0.4, 0, 0.3); K.man.armR.el.rotation.x = -1.6;
    K.man.armL.sh.rotation.z = 0.08 + 0.09 * sob * Math.sin(t * 19); K.man.spine.rotation.z = 0.02 * sob * Math.sin(t * 19 + 1);
    const k = ease(range(t, ta, tb));
    look(c, v3(0.6, 1.35, lerp(z0, z1, k)), v3(-2.25, 1.3, lerp(-0.5, -0.8, k))); handheld(c, t, 0.004);
  };
  mk('pared', K.scene, 68.5, 71.7, 46, (t, c) => {
    const turn = smooth(range(t, 69.6, 70.6));
    kitchen(t, { cloth: 'floor', moon: 0.25, orb: 1, man: 0 });
    look(c, v3(-1.0, 1.4, 1.6), v3(lerp(0, -2.25, turn), lerp(1.1, 1.3, turn), lerp(-0.95, -0.4, turn))); handheld(c, t, 0.005);
    return { exposure: 1.8, ...WARM, vig: 1.3, fadeIn: 0.05 };
  });
  mk('sinsombra', K.scene, 71.7, 75.05, 46, (t, c) => {
    wallShot(t, c, 0, 1.4, 1.2, 71.7, 75.05);
    return { exposure: 1.8, ...WARM, vig: 1.3, fadeIn: 0.05 };
  });
  mk('hombre', K.scene, 75.05, 82.6, 46, (t, c) => {
    wallShot(t, c, 1, 1.2, 0.6, 75.05, 82.6);
    const hit = pulse(t, T.man, 4);
    return { exposure: 1.8, ...WARM, flash: hit * 0.1, aberr: 1 + hit * 3, glitch: hit * 0.2, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 11. su voz venía del patio ----------
  mk('patio', VL.scene, 82.6, 88.45, 44, (t, c) => {
    valley(t, { win: 0.12, moon: 0.8 });
    put(VL.abu, 1.2, 6.2, 0);
    const k = ease(range(t, 82.6, 88.45));
    const hp = headPos(VL.abu); fillAt(hp.clone().add(v3(0.5, 0.5, -1.5)), 1.0);
    look(c, v3(lerp(-0.6, -0.2, k), 1.6, lerp(3.0, 3.9, k)), v3(hp.x, hp.y - 0.3, hp.z)); handheld(c, t, 0.006);
    const hit = pulse(t, T.voice, 4);
    return { exposure: 2.0, ...NIGHT, aberr: hit * 2, fadeIn: 0.1 };
  });
  mk('dile', VL.scene, 88.45, 92.4, 36, (t, c) => {
    valley(t, { win: 0.12, moon: 0.8 });
    put(VL.abu, 1.2, 6.2, PI); VL.abu.neckG.rotation.x = 0.1;
    const hp = headPos(VL.abu); fillAt(hp.clone().add(v3(0.4, 0.3, -1.2)), 0.8);
    const k = ease(range(t, 88.45, 92.4));
    look(c, v3(hp.x - 0.25, hp.y - 0.05, hp.z - lerp(1.6, 1.0, k)), hp);
    return { exposure: 2.0, ...NIGHT, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 12. la luz se movió · otra en el suelo · otra debajo de la mesa ----------
  mk('semueve', K.scene, 92.4, 97.3, 44, (t, c) => {
    kitchen(t, { cloth: 'floor', moon: 0.25, orb: 1 });
    const mv = smooth(range(t, T.moved, 93.6));
    K.orb.g.position.set(lerp(0, -0.4, mv), lerp(1.15, 1.25, mv), lerp(-0.95, -1.2, mv));
    const s1 = smooth(range(t, T.floor - 0.2, T.floor + 0.3));
    K.small[0].set(s1, 1.0); K.small[0].g.position.set(0.7, 0.08, 0.5);
    const k = ease(range(t, 92.4, 97.3));
    look(c, v3(lerp(-0.9, -1.1, k), lerp(1.5, 1.0, k), 2.0), v3(lerp(-0.2, 0.5, smooth(range(t, 93.8, 95.0))), lerp(1.1, 0.2, smooth(range(t, 93.8, 95.0))), lerp(-1.0, 0.5, smooth(range(t, 93.8, 95.0))))); handheld(c, t, 0.005);
    const hit = pulse(t, T.floor, 5);
    return { exposure: 1.8, ...WARM, aberr: 1 + hit * 2, vig: 1.3, fadeIn: 0.05 };
  });
  mk('mesa', K.scene, 97.3, 100.0, 40, (t, c) => {
    kitchen(t, { cloth: 'floor', moon: 0.25, orb: 0 });
    K.small[0].set(1, 1.0); K.small[0].g.position.set(0.7, 0.08, 0.5);
    const s2 = smooth(range(t, T.under - 0.2, T.under + 0.3));
    K.small[1].set(s2, 1.2); K.small[1].g.position.set(-0.1, 0.25, -0.2);
    look(c, v3(1.2, 0.45, 1.2), v3(-0.1, 0.3, -0.2)); handheld(c, t, 0.004);
    const hit = pulse(t, T.under, 5);
    return { exposure: 1.85, ...WARM, aberr: 1 + hit * 2, vig: 1.3, fadeIn: 0.05 };
  });
  // ---------- 13. con el rabillo del ojo: llegan hasta la puerta de mi hijo ----------
  mk('rabillo', K.scene, 100.0, 106.35, 50, (t, c) => {
    kitchen(t, { cloth: 'floor', moon: 0.2, orb: 1 });
    K.orb.g.position.set(-0.6, 1.2, -1.5);
    const D = v3(-1.4, 0.1, -2.2);
    K.small.forEach((s, i) => {
      const p = clamp(range(t, 100.4 + i * 0.4, 104.4 + i * 0.3));
      const from = v3(0.9 - i * 0.25, 0.08 + (i % 2) * 0.15, 0.6 - i * 0.2);
      s.set(1, 0.9); s.g.position.copy(from).lerp(D.clone().add(v3(0.15 * (i - 2.5), 0.12 * (i % 3), 0.2 * i)), smooth(p));
    });
    // mira a la pared; las luces pasan por el borde del encuadre (desenfocado por la viñeta)
    const k = ease(range(t, 100.0, 106.35));
    look(c, v3(0.9, 1.35, 1.4), v3(-2.25, 1.0, lerp(0.6, -0.4, k))); setFov(c, 62); handheld(c, t, 0.005);
    const hit = pulse(t, T.son, 4);
    return { exposure: 1.8, ...WARM, aberr: 2 + hit * 3, vig: 1.45, glitch: hit * 0.2, fadeIn: 0.05 };
  });
  // ---------- 14. lo cogí en brazos · la mano sobre los ojos ----------
  mk('brazos', K.scene, 106.35, 109.2, 40, (t, c) => {
    kitchen(t, { cloth: 'floor', moon: 0.5, orb: 0, room: 3.0, roomAt: v3(-0.6, 2.0, -3.3) });
    K.small.forEach((s, i) => { s.set(0.9, 0.9); s.g.position.set(-1.4 + 0.15 * (i - 2.5), 0.1 + 0.12 * (i % 3), -2.2 + 0.2 * i - 0.6); });
    const lift = smooth(range(t, T.grab, 107.6));
    put(K.nar, -1.4, -3.75, PI); K.nar.spine.rotation.x = 0.7 * (1 - lift); K.nar.armL.sh.rotation.set(-1.1, 0, 0.3); K.nar.armR.sh.rotation.set(-1.1, 0, -0.3);
    put(K.son, lerp(-1.4, -0.85, lift), -4.2, 0, lerp(0.45, 1.08, lift));
    K.son.root.rotation.x = lerp(-PI / 2, 0, lift); K.son.root.rotation.z = lerp(0, PI / 2, lift);
    K.sheet2.visible = lift < 0.5;
    look(c, v3(0.1, 1.35, -3.3), v3(-1.4, 0.8, -4.0)); setFov(c, 54); handheld(c, t, 0.006);
    return { exposure: 1.95, ...NIGHT, vig: 1.35, fadeIn: 0.05 };
  });
  mk('ojos', VL.scene, 109.2, 113.6, 40, (t, c) => {
    valley(t, { win: 0, moon: 0.8, orbs: 0.35 });
    const w = range(t, 109.2, 113.6);
    const eye = carry(t, lerp(0, 0.6, w), lerp(2.8, 5.0, w), 0.15, 0.8); fillAt(eye.clone().add(v3(0.8, 0.4, 1.0)), 0.8);
    const k = ease(w);
    const R = v3(Math.cos(0.15), 0, -Math.sin(0.15));
    look(c, eye.clone().addScaledVector(R, lerp(1.1, 0.85, k)).add(v3(0, 0.1, 0.35)), eye.clone().add(v3(0, -0.1, 0))); handheld(c, t, 0.006);
    return { exposure: 2.0, ...NIGHT, fadeIn: 0.05 };
  });
  // ---------- 15. el abuelo junto a la valla, descalzo ----------
  mk('valla', VL.scene, 113.6, 116.7, 40, (t, c) => {
    valley(t, { win: 0, moon: 1.2, orbs: 0.5 });
    put(VL.abu, -1.5, 8.4, PI + 0.3); fillAt(v3(-0.9, 1.6, 7.4), 4.5);
    const up = smooth(range(t, 114.6, 116.0));
    look(c, v3(-0.9, lerp(0.35, 1.2, up), 6.9), v3(-1.5, lerp(0.1, 1.4, up), 8.4)); handheld(c, t, 0.005);
    return { exposure: 2.0, ...NIGHT, fadeIn: 0.05 };
  });
  mk('nombre', VL.scene, 116.7, 120.45, 44, (t, c) => {
    valley(t, { win: 0, moon: 0.8, orbs: 0.5 });
    put(VL.abu, -1.5, 8.4, PI + 0.3);
    const tn = smooth(range(t, 116.8, 117.6)); VL.abu.root.rotation.y = lerp(PI + 0.3, PI / 2 + 0.2, tn); VL.abu.armR.sh.rotation.set(-1.2 * tn, 0, 0);
    const w = range(t, 116.7, 120.45);
    carry(t, lerp(0.6, 1.4, w), lerp(5.4, 8.0, w), 0.3, 0.8);
    const k = ease(w);
    fillAt(v3(1.5, 2.0, 6.5), 1.2);
    look(c, v3(lerp(2.6, 2.9, k), 1.5, lerp(5.2, 6.6, k)), v3(lerp(0.2, 0.0, k), 1.15, lerp(7.0, 8.2, k))); handheld(c, t, 0.006);
    return { exposure: 2.0, ...NIGHT, fadeIn: 0.05 };
  });
  // ---------- 16. «¿Ya puedo salir?» · le dije que sí ----------
  mk('salir', VL.scene, 120.45, 124.75, 32, (t, c) => {
    valley(t, { win: 0, moon: 0.7, orbs: 0.6 });
    const eye = carry(t, 1.4, 8.2, 0.3, 0); fillAt(eye.clone().add(v3(-0.6, 0.3, 1.0)), 0.7);
    VL.son.neckG.rotation.z = 0.35 + 0.15 * Math.sin(range(t, T.stir, 121.4) * PI * 2);
    const k = ease(range(t, 120.45, 124.75));
    const R = v3(Math.cos(0.3), 0, -Math.sin(0.3));
    look(c, eye.clone().addScaledVector(R, lerp(0.75, 0.5, k)).add(v3(0, 0.05, 0.15)), eye);
    const hit = pulse(t, T.ask, 4);
    return { exposure: 2.0, ...NIGHT, aberr: 1 + hit * 2, vig: 1.3, fadeIn: 0.05 };
  });
  mk('si', VL.scene, 124.75, 127.0, 36, (t, c) => {
    valley(t, { win: 0, moon: 0.7, orbs: 0.6 });
    carry(t, 1.4, 8.2, 0.3, 0);
    const hp = headPos(VL.nar); fillAt(hp.clone().add(v3(0.5, 0.3, 1.0)), 0.7);
    look(c, v3(hp.x + 0.35, hp.y + 0.02, hp.z + 0.75), hp); handheld(c, t, 0.004);
    return { exposure: 2.0, ...NIGHT, vig: 1.3, fadeIn: 0.05 };
  });
  mk('parpados', VL.scene, 127.0, 130.2, 26, (t, c) => {
    valley(t, { win: 0, moon: 0.6, orbs: 0.6 });
    const eye = carry(t, 1.4, 8.2, 0.3, 0);
    VL.hand.glow(0.25 * smooth(range(t, T.lids, 129.6)));
    const k = ease(range(t, 127.0, 130.2));
    const R = v3(Math.cos(0.3), 0, -Math.sin(0.3));
    look(c, eye.clone().addScaledVector(R, lerp(0.42, 0.3, k)).add(v3(0, 0.03, 0.06)), eye);
    return { exposure: 2.0, ...NIGHT, vig: 1.35, fadeIn: 0.05 };
  });
  // ---------- 17. desde la casa, el campo y la valla: todas se apagan ----------
  mk('luces', VL.scene, 130.2, 134.65, 46, (t, c) => {
    valley(t, { win: 1, moon: 0.6, orbs: 1, orb: 1, orbAt: v3(2, 1.0, 13) });
    carry(t, 1.4, 8.2, 0.3, 0); VL.hand.glow(0.25);
    const k = ease(range(t, 130.2, 134.65));
    look(c, v3(lerp(6, 5, k), lerp(4.5, 3.8, k), lerp(20, 18, k)), v3(0, 1.2, 4)); handheld(c, t, 0.008);
    return { exposure: 1.9, ...NIGHT, fadeIn: 0.05 };
  });
  mk('apagan', VL.scene, 134.65, 137.75, 46, (t, c) => {
    const on = t < T.out ? 1 : 0;
    valley(t, { win: on, moon: on ? 0.6 : 0.12, orbs: on, orb: on, orbAt: v3(2, 1.0, 13), village: on });
    carry(t, 1.4, 8.2, 0.3, 0); VL.hand.glow(on ? 0.25 : 0.6);
    look(c, v3(5, 3.8, 18), v3(0, 1.2, 4));
    shake(c, t, 0.02 * pulse(t, T.out, 6), 4);
    return { exposure: 1.9, ...NIGHT, flash: 0.1 * pulse(t, T.out, 10), fadeIn: 0.05 };
  });
  // ---------- 18. todas menos una ----------
  mk('una', VL.scene, 137.75, 140.1, 40, (t, c) => {
    valley(t, { win: 0, moon: 0.12, village: 0 });
    const eye = carry(t, 1.4, 8.2, 0.3, 0); VL.hand.glow(0.7);
    const k = ease(range(t, 137.75, 140.1));
    look(c, eye.clone().add(v3(lerp(2.6, 1.6, k), 0.3, lerp(3.2, 2.0, k))), eye);
    return { exposure: 1.9, ...NIGHT, vig: 1.4, fadeIn: 0.05 };
  });
  // ---------- 19. me iluminaba la palma desde dentro ----------
  mk('palma', VL.scene, 140.1, 145.0, 30, (t, c) => {
    valley(t, { win: 0, moon: 0.1, village: 0 });
    const eye = carry(t, 1.4, 8.2, 0.3, 0);
    const g = 0.7 + 0.3 * smooth(range(t, T.inside - 0.3, T.inside + 0.2));
    VL.hand.glow(g);
    const k = ease(range(t, 140.1, T.inside + 0.6));
    VL.hand.g.updateMatrixWorld(true); const hpp = VL.hand.g.getWorldPosition(v3(0, 0, 0));
    const R = v3(Math.cos(0.3), 0, -Math.sin(0.3));
    const cp = hpp.clone().addScaledVector(R, lerp(0.5, 0.24, k)).add(v3(0, 0.02, 0.05));
    look(c, cp, hpp);
    const hit = pulse(t, T.inside, 5);
    shake(c, t, 0.002 + 0.01 * hit, 9);
    return { exposure: 1.9, tint: [1.15, 0.9, 0.85], desat: 0.25, flash: hit * 0.3, aberr: 1 + hit * 4, glitch: hit * 0.35, vig: 1.4, hardEnd: T.end, fadeIn: 0.05 };
  });

  return shots.sort((a, b) => a.start - b.start);
}
