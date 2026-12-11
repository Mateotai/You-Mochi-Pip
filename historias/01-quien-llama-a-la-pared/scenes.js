import * as THREE from 'three';
import {
  rng, clamp, lerp, smooth, ease, range, v3, vlerp, knockEnv, noise1, flicker,
  canvasTex, wallpaperTex, woodTex, plasterTex, concreteTex, cardboardTex, radialSprite, cloudTex, stripesAlpha,
  M, makeFigure, poseSitting, poseHoldingBox, box, rbox, makeBulb, makeClock, makePhone, makeDust,
} from '/motor/src/builders.js';
import { cam, plane, look, shake, handheld, makeRoom, buildCorridor, buildBedroom } from '/motor/src/kit.js';
import { KNOCKS_1, KNOCKS_2, KNOCKS_3 } from './timeline.js';

export function shotIntro(C) {
  const camera = cam(52);
  return {
    name: 'intro', start: 0, end: 4.45, scene: C.scene, camera,
    update(t) {
      for (const d of C.doors) { d.pivot.rotation.y = 0; d.fig.root.visible = false; d.warm.intensity = 0; }
      const far = C.doors[3]; far.pivot.rotation.y = -far.s * 0.25;
      const p = ease(range(t, 0, 4.45));
      look(camera, v3(0.1, 1.55, 1.4 - p * 3.4), v3(-0.05, 1.35, -14));
      handheld(camera, t, 0.01);
      const f = flicker(t, 3, 1.3);
      C.bulbs[0].l.intensity = 2.2 * f; C.bulbs[0].b.glassM.color.setScalar(f); C.bulbs[0].b.glow.material.opacity = 0.6 * f;
      C.bulbs[1].l.intensity = 0.9 * flicker(t + 2, 8, 1.6); C.bulbs[1].b.glow.material.opacity = 0.4 * C.bulbs[1].l.intensity;
      C.bulbs[2].l.intensity = 0; C.bulbs[2].b.glow.material.opacity = 0; C.bulbs[2].b.glassM.color.setScalar(0.05);
      for (const b of C.bulbs) b.b.group.rotation.z = Math.sin(t * 1.1 + b.b.group.position.z) * 0.04;
      C.dust.userData.update(t);
      return { exposure: 1.5, tint: [1.05, 0.95, 0.82], desat: 0.35, fadeIn: 1.0, fadeOut: 0.35, vig: 1.0 };
    },
  };
}

export function shotNeighbors(C) {
  const camera = cam(50);
  return {
    name: 'vecinos', start: 30.5, end: 36.9, scene: C.scene, camera,
    update(t) {
      const angles = [0.95, 0.8, 0.7, 0.0];
      C.doors.forEach((d, i) => {
        const open = smooth(range(t, 30.6 + i * 0.5, 32.4 + i * 0.5)) * angles[i];
        d.pivot.rotation.y = -d.s * open;
        d.fig.root.visible = i < 3;
        d.warm.intensity = i < 3 ? 3.5 * smooth(range(t, 30.6 + i * 0.5, 32.0 + i * 0.5)) : 0;
        d.fig.head.rotation.y = 0.15 * Math.sin(i);
        d.fig.eyeM.opacity = 0.55 * smooth(range(t, 32.0, 33.0));
      });
      if (t < 33.4) {
        const p = ease(range(t, 30.5, 33.4));
        look(camera, v3(lerp(0.65, 0.5, p), 1.58, lerp(-0.6, -1.25, p)), v3(-1.6, 1.45, -2.75)); handheld(camera, t, 0.006);
      } else {
        const p = ease(range(t, 33.4, 36.9));
        look(camera, v3(lerp(0.0, -0.1, p), 1.6, lerp(-1.6, -3.4, p)), v3(0.15, 1.4, -10)); handheld(camera, t, 0.008);
      }
      C.bulbs[0].l.intensity = 2.6; C.bulbs[0].b.glassM.color.setScalar(1); C.bulbs[0].b.glow.material.opacity = 0.6;
      C.bulbs[1].l.intensity = 2.0 * flicker(t, 4, 0.8); C.bulbs[1].b.glow.material.opacity = 0.5;
      C.bulbs[2].l.intensity = 0.7; C.bulbs[2].b.glow.material.opacity = 0.3; C.bulbs[2].b.glassM.color.setScalar(0.7);
      C.dust.userData.update(t);
      return { exposure: 1.6, tint: [1.05, 0.95, 0.85], desat: 0.35, fadeIn: 0.3, fadeOut: 0.3 };
    },
  };
}

// =====================================================================
// EXTERIOR: edificio viejo de noche, lluvia
// =====================================================================
export function shotBuilding() {
  const scene = new THREE.Scene();
  scene.background = canvasTex(16, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#03050a'); gr.addColorStop(0.6, '#0c1320'); gr.addColorStop(1, '#151a22');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  scene.fog = new THREE.FogExp2(0x101722, 0.018);
  const r = rng(40);
  const conc = M.std({ map: concreteTex(41, [2, 5]), color: 0x8a8680 });
  const concDark = M.std({ map: concreteTex(42, [2, 4]), color: 0x4c4a48 });
  const trim = M.std({ color: 0x6b665e });
  const glassDark = M.std({ color: 0x07090d, roughness: 0.15, metalness: 0.7 });
  // edificio principal
  const BW = 10, BH = 20.4, BD = 9, FZ = 4;
  const main = box(BW, BH, BD, conc); main.position.set(0, BH / 2, FZ - BD / 2); scene.add(main);
  for (let i = 1; i <= 7; i++) { const band = box(BW + 0.2, 0.12, 0.25, trim); band.position.set(0, i * 2.8 + 0.2, FZ + 0.1); scene.add(band); }
  const cols = [-3.45, -1.15, 1.15, 3.45];
  let litGlass = null, tvGlass = null, silh = null;
  for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) {
    const x = cols[j], y = 1.75 + i * 2.8;
    if (i === 0 && (j === 1 || j === 2)) continue;
    const lit = i === 6 && j === 2, tv = i === 2 && j === 0;
    const gm = lit || tv ? M.std({ color: 0x050505, emissive: lit ? 0xffa25a : 0x5a78ff, emissiveIntensity: 0, roughness: 0.4 }) : glassDark;
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.55), gm); gl.position.set(x, y, FZ + 0.01); scene.add(gl);
    if (lit) litGlass = gm; if (tv) tvGlass = gm;
    for (const [w, h, dx, dy] of [[1.3, 0.1, 0, 0.82], [1.3, 0.1, 0, -0.82], [0.1, 1.7, 0.6, 0], [0.1, 1.7, -0.6, 0]]) {
      const fr = box(w, h, 0.18, trim); fr.position.set(x + dx, y + dy, FZ); scene.add(fr);
    }
    const sill = box(1.45, 0.08, 0.32, trim); sill.position.set(x, y - 0.9, FZ + 0.12); scene.add(sill);
    // persiana a medio bajar
    if (!lit && r() < 0.55) {
      const amt = 0.2 + r() * 0.8;
      const sh = box(1.1, 1.55 * amt, 0.02, M.std({ color: 0x3d3a35, map: stripesAlpha(14) }));
      sh.position.set(x, y + 0.775 - 0.775 * amt, FZ + 0.025); scene.add(sh);
    }
  }
  // silueta tras la cortina del último piso
  silh = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.3), new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false,
    map: canvasTex(128, 256, (g, w, h) => {
      g.fillStyle = 'rgba(0,0,0,0.85)';
      g.beginPath(); g.ellipse(64, 50, 20, 25, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(40, 60); g.quadraticCurveTo(30, 120, 44, 256); g.lineTo(84, 256); g.quadraticCurveTo(98, 120, 88, 60); g.fill();
      g.beginPath(); g.moveTo(52, 80); g.lineTo(76, 80); g.lineTo(112, 256); g.lineTo(16, 256); g.fill();
    }),
  }));
  silh.position.set(1.15, 1.75 + 6 * 2.8 - 0.1, FZ + 0.02); scene.add(silh);
  const winLight = new THREE.PointLight(0xffa060, 0, 7, 2); winLight.position.set(1.15, 18.5, FZ + 1.2); scene.add(winLight);
  // portal
  const door = box(1.6, 2.6, 0.2, M.std({ color: 0x23170f })); door.position.set(0, 1.3, FZ - 0.05); scene.add(door);
  // azotea
  const par = box(BW + 0.2, 0.8, 0.25, trim); par.position.set(0, BH + 0.4, FZ); scene.add(par);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.6, 20), concDark); tank.position.set(-2.5, BH + 1.2, 0); tank.castShadow = true; scene.add(tank);
  for (const [x, z] of [[2.5, 1], [3.5, -1]]) { const ch = box(0.5, 1.6, 0.5, concDark); ch.position.set(x, BH + 0.8, z); scene.add(ch); }
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 4, 6), M.std({ color: 0x111111 })); ant.position.set(0.8, BH + 2, 1); scene.add(ant);
  for (let k = 0; k < 4; k++) { const bar = box(1.2 - k * 0.2, 0.03, 0.03, M.std({ color: 0x111111 })); bar.position.set(0.8, BH + 2.5 + k * 0.4, 1); scene.add(bar); }
  // edificios vecinos
  for (const [x, h, w] of [[-12.2, 16, 13], [12.6, 24, 14], [0, 30, 30]]) {
    const bz = x === 0 ? -14 : FZ - 6;
    const b = box(w, h, 12, concDark); b.position.set(x, h / 2, bz); scene.add(b);
    for (let k = 0; k < 10; k++) {
      if (x === 0) continue;
      const lit = r() < 0.12;
      const wm = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.4), lit ? new THREE.MeshBasicMaterial({ color: 0x8a6a3a }) : glassDark);
      wm.position.set(x + (r() - 0.5) * (w - 2), 2 + Math.floor(r() * (h / 2.8 - 1)) * 2.8, FZ + 0.01); scene.add(wm);
    }
  }
  // calle
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), M.std({ color: 0x0d0e10, roughness: 0.28, metalness: 0.35 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const walk = box(40, 0.15, 3, M.std({ color: 0x2e2d2b, map: concreteTex(43, [10, 1]) })); walk.position.set(0, 0.075, FZ + 1.5); scene.add(walk);
  // farola
  const lampG = new THREE.Group(); lampG.position.set(-4.2, 0, FZ + 3.2); scene.add(lampG);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 5, 10), M.std({ color: 0x151515, metalness: 0.6, roughness: 0.4 })); pole.position.y = 2.5; lampG.add(pole);
  const head = box(0.5, 0.18, 0.35, M.std({ color: 0x151515 })); head.position.set(0.2, 5, 0); lampG.add(head);
  const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(255,170,80,1)'), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.8 }));
  lampGlow.scale.set(2.2, 2.2, 1); lampGlow.position.set(0.2, 4.85, 0); lampG.add(lampGlow);
  const lampL = new THREE.PointLight(0xff9a40, 14, 16, 1.7); lampL.position.set(0.2, 4.7, 0); lampG.add(lampL);
  // luna, nubes
  const moonDir = v3(-0.45, 0.75, -0.5).normalize();
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(225,232,255,1)'), transparent: true, depthWrite: false, fog: false }));
  moon.position.copy(moonDir.clone().multiplyScalar(70)); moon.scale.set(9, 9, 1); scene.add(moon);
  const moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialSprite('rgba(120,150,210,0.6)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  moonHalo.position.copy(moon.position); moonHalo.scale.set(40, 40, 1); scene.add(moonHalo);
  const dl = new THREE.DirectionalLight(0x9fb4e0, 2.4); dl.position.copy(moonDir.clone().multiplyScalar(30)); dl.target.position.set(0, 8, 0);
  dl.castShadow = true; dl.shadow.mapSize.set(1024, 1024); Object.assign(dl.shadow.camera, { left: -16, right: 16, top: 20, bottom: -14, near: 1, far: 80 }); dl.shadow.bias = -0.001;
  scene.add(dl, dl.target);
  scene.add(new THREE.HemisphereLight(0x3a4a6a, 0x0a0a0a, 0.9));
  const clouds = [];
  const cT = cloudTex(44);
  for (let k = 0; k < 4; k++) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(70, 30), new THREE.MeshBasicMaterial({ map: cT, transparent: true, opacity: 0.55, depthWrite: false, color: 0x8090b0, fog: false }));
    c.position.set(-30 + k * 22, 38 + k * 3, -45 - k * 4); scene.add(c); clouds.push(c);
  }
  // lluvia
  const N = 2600, rr = rng(45), rp = new Float32Array(N * 6), base = [];
  for (let i = 0; i < N; i++) base.push([(rr() - 0.5) * 26, rr() * 28, -3 + rr() * 22, rr()]);
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x9fb0c8, transparent: true, opacity: 0.35 })); rain.frustumCulled = false; scene.add(rain);
  const camera = cam(55, 0.1, 300);
  return {
    name: 'edificio', start: 4.45, end: 13.0, scene, camera,
    update(t) {
      for (let i = 0; i < N; i++) {
        const b = base[i]; let y = (b[1] - (t * 16 + b[3] * 28)) % 28; if (y < 0) y += 28;
        rp[i * 6] = b[0]; rp[i * 6 + 1] = y; rp[i * 6 + 2] = b[2];
        rp[i * 6 + 3] = b[0] + 0.05; rp[i * 6 + 4] = y + 0.45; rp[i * 6 + 5] = b[2];
      }
      rg.attributes.position.needsUpdate = true;
      clouds.forEach((c, k) => { c.position.x = -30 + k * 22 + t * (0.6 + k * 0.2); });
      const lt = range(t, 4.45, 13.0);
      const p = ease(range(t, 4.6, 12.4));
      const pos = v3(lerp(0.6, 2.4, p), lerp(1.7, 18.9, p), lerp(17.5, 9.6, p));
      const tgt = v3(lerp(0, 1.15, p), lerp(9.5, 18.45, smooth(range(t, 5.5, 12.6))), lerp(0, 4, p));
      look(camera, pos, tgt); handheld(camera, t, 0.03);
      litGlass.emissiveIntensity = 0.75 * (0.92 + 0.08 * noise1(t * 6, 2));
      winLight.intensity = 4.0 * litGlass.emissiveIntensity / 0.75;
      tvGlass.emissiveIntensity = 0.25 + 0.2 * Math.abs(noise1(t * 8, 5));
      const sp = range(t, 9.4, 12.2);
      silh.position.x = 1.15 + lerp(-0.7, 0.75, sp); silh.material.opacity = Math.sin(sp * Math.PI) * 0.95;
      lampL.intensity = 14 * flicker(t, 12, 0.5);
      return { exposure: 1.7, tint: [0.82, 0.92, 1.12], desat: 0.3, fadeIn: 0.35, fadeOut: 0.3 };
    },
  };
}

// =====================================================================
// SALÓN recién mudada
// =====================================================================
export function shotLiving() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x060403, 0.08);
  const room = makeRoom({ w: 5, d: 5, h: 2.8, wallMat: M.std({ map: wallpaperTex(51, [1, 1]), color: 0xc0b090 }), floorMat: M.std({ map: woodTex(52, [1, 1]), roughness: 0.55 }), ceilMat: M.std({ map: plasterTex(53, [1, 1]) }) });
  scene.add(room.group);
  const cb = M.std({ map: cardboardTex(54), roughness: 0.95 });
  const r = rng(55);
  for (const [x, z, s, st] of [[1.4, -1.6, 0.55, 2], [1.95, -1.1, 0.45, 1], [-1.8, -1.9, 0.6, 2], [1.0, 0.8, 0.5, 1], [-1.6, 1.2, 0.5, 1], [0.3, -2.0, 0.4, 3]]) {
    for (let k = 0; k < st; k++) { const b = box(s, s * 0.75, s * 0.9, cb); b.position.set(x + (r() - 0.5) * 0.05, s * 0.375 + k * s * 0.75, z); b.rotation.y = (r() - 0.5) * 0.4; scene.add(b); }
  }
  // sillón tapado con sábana
  const sheet = M.std({ color: 0xc9c4b8, roughness: 1 });
  const ch = rbox(1.0, 0.85, 0.9, 0.18, sheet); ch.position.set(-1.6, 0.42, -0.6); ch.rotation.y = 0.6; scene.add(ch);
  const chb = rbox(1.0, 0.7, 0.3, 0.14, sheet); chb.position.set(-1.85, 1.0, -0.85); chb.rotation.y = 0.6; scene.add(chb);
  // ventana con noche
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5), new THREE.MeshBasicMaterial({ color: 0x1a2a48 })); win.position.set(-2.49, 1.55, 1.0); win.rotation.y = Math.PI / 2; scene.add(win);
  for (const dz of [-0.7, 0.7]) { const cu = box(0.04, 2.3, 0.45, M.std({ color: 0x4a1e1a })); cu.position.set(-2.45, 1.45, 1.0 + dz); scene.add(cu); }
  // espejo cubierto / cuadro
  const frame = box(0.7, 0.9, 0.04, M.std({ color: 0x2a1a0e })); frame.position.set(0.6, 1.6, -2.47); frame.rotation.z = 0.06; scene.add(frame);
  const art = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.78), M.std({ color: 0x1c1d1a })); art.position.set(0.6, 1.6, -2.445); art.rotation.z = 0.06; scene.add(art);
  // bombilla colgante
  const bulb = makeBulb(0.75); bulb.group.position.set(0, 2.8, 0); scene.add(bulb.group);
  const bl = new THREE.PointLight(0xffc27a, 5, 10, 1.5); bl.castShadow = true; bl.shadow.mapSize.set(512, 512); bl.shadow.bias = -0.003; scene.add(bl);
  scene.add(new THREE.HemisphereLight(0x3a4660, 0x0a0806, 0.3));
  // mujer con caja
  const fig = makeFigure(); poseHoldingBox(fig); fig.root.position.set(-0.4, 0, -0.9); fig.root.rotation.y = 0.5; scene.add(fig.root);
  const held = box(0.42, 0.3, 0.32, cb); held.position.set(0, 0.2, 0.3); fig.spine.add(held);
  const dust = makeDust(160, 0.02, v3(0, 1.4, 0), v3(4, 2.6, 4), 56, 0xffe2b8, 0.35); scene.add(dust);
  const camera = cam(50);
  return {
    name: 'salon', start: 13.0, end: 17.0, scene, camera,
    update(t) {
      bulb.group.rotation.z = Math.sin(t * 1.4) * 0.09; bulb.group.rotation.x = Math.cos(t * 1.1) * 0.05;
      bulb.group.updateMatrixWorld(true);
      bl.position.copy(bulb.tip).applyMatrix4(bulb.group.matrixWorld);
      const k = t > 15.1 ? flicker(t, 21, 1.8) : flicker(t, 21, 0.4);
      bl.intensity = 5 * k; bulb.glassM.color.setScalar(clamp(k, 0.1, 1.2)); bulb.glow.material.opacity = 0.6 * k;
      const p = ease(range(t, 13.0, 17.0));
      const look2 = smooth(range(t, 15.1, 16.8));
      const tgt = vlerp(v3(-0.45, 1.2, -0.9), v3(0.4, 1.4, -2.5), look2);
      look(camera, v3(lerp(1.7, 1.0, p), lerp(1.6, 1.5, p), lerp(2.1, 1.2, p)), tgt); handheld(camera, t, 0.01);
      fig.head.rotation.y = lerp(0, -0.9, smooth(range(t, 15.3, 16.2)));
      fig.root.rotation.y = 0.5 + noise1(t * 0.3, 5) * 0.03;
      dust.userData.update(t);
      return { exposure: 1.35, tint: [1.06, 0.94, 0.8], desat: 0.3, fadeIn: 0.3, fadeOut: 0.25 };
    },
  };
}


function clockCam(B, camera, t, t0, dist0 = 0.34, dist1 = 0.22) {
  const cp = new THREE.Vector3(); B.clock.group.getWorldPosition(cp);
  const n = v3(Math.sin(0.85), 0.12, Math.cos(0.85)).normalize();
  const d = lerp(dist0, dist1, ease(range(t, t0, t0 + 2.2)));
  look(camera, cp.clone().add(n.multiplyScalar(d)).add(v3(0, 0.015, 0)), cp);
  handheld(camera, t, 0.002);
}
function setClockAround310(B, t, tHit) {
  const s = 60 + (t - tHit); // en tHit pasa de 3:09:59 a 3:10:00
  const totalSec = 3 * 3600 + 9 * 60 + s;
  const h = Math.floor(totalSec / 3600), m = Math.floor((totalSec % 3600) / 60), sec = totalSec % 60;
  B.clock.setTime(h, m, Math.floor(sec));
}

export function shotBedroomKnocks(B) {
  const camera = cam(48);
  return {
    name: 'dormitorio', start: 17.0, end: 30.5, scene: B.scene, camera,
    update(t) {
      B.setMode('in'); B.sleeper.root.visible = true; B.bodyBump.visible = true; B.sitter.root.visible = false;
      B.doorL.rotation.y = -0.04; B.doorR.rotation.y = 0.02; B.eyeM.opacity = 0; B.eyeGlow.material.opacity = 0;
      B.phone.group.visible = false;
      setClockAround310(B, t, 19.95);
      const ke = knockEnv(t, KNOCKS_1, 6);
      B.bulge(ke);
      B.updateBurst(t, KNOCKS_1);
      B.dust.userData.update(t, ke);
            let fov = 48;
      if (t < 18.75) {
        const p = ease(range(t, 17.0, 18.9));
        look(camera, v3(lerp(2.3, 2.0, p), lerp(1.8, 1.7, p), lerp(2.6, 2.2, p)), v3(-1.7, 0.7, -2.0)); handheld(camera, t);
      } else if (t < 21.0) {
        clockCam(B, camera, t, 18.75); fov = 40;
      } else {
        const p = ease(range(t, 21.0, 25.9));
        const pos = vlerp(v3(1.6, 1.55, 1.5), v3(0.75, 1.38, -1.45), p);
        const tg = vlerp(v3(-1.0, 1.0, -2.6), v3(-0.75, 1.2, -3), p);
        look(camera, pos, tg); handheld(camera, t, 0.004); B.shaft.visible = false;
        // lenta aproximación durante los golpes
        camera.translateZ(-0.25 * smooth(range(t, 25.9, 30.4)));
        shake(camera, t, ke * 0.045, 3);
        // ella se gira hacia la pared
              }
      camera.fov = fov; camera.updateProjectionMatrix();
      B.moon.intensity = 60;
      return { exposure: 1.75, tint: [0.8, 0.9, 1.15], desat: 0.25, flash: ke * 0.14, aberr: ke * 3.5, fadeIn: 0.3, fadeOut: 0.3, cuts: [18.75, 21.0] };
    },
  };
}

export function shotIntoWall(B) {
  const camera = cam(46);
  return {
    name: 'muro', start: 36.9, end: 40.55, scene: B.scene, camera,
    update(t) {
      B.setMode('in'); B.sleeper.root.visible = true; B.bodyBump.visible = true; B.sitter.root.visible = false; B.phone.group.visible = false;
      B.bulge(0); B.updateBurst(t, []); B.dust.userData.update(t); B.shaft.visible = t < 38;
      const p = ease(range(t, 36.9, 40.55));
      look(camera, v3(lerp(0.5, -0.55, p), lerp(1.45, 1.24, p), lerp(0.1, -2.9, p)), v3(-0.55, 1.22, -3.2)); handheld(camera, t, 0.003);
      camera.fov = 46; camera.updateProjectionMatrix();
      return { exposure: 1.8, tint: [0.8, 0.88, 1.12], desat: 0.35, fadeIn: 0.3, fadeOut: 0.45 };
    },
  };
}

export function shotVoid(B) {
  const camera = cam(50, 0.05, 120);
  return {
    name: 'vacio', start: 40.55, end: 44.2, scene: B.scene, camera,
    update(t) {
      B.setMode('void'); B.bulge(0);
      B.voidDust.userData.update(t);
      const p = 1 - Math.pow(1 - range(t, 40.55, 44.4), 2.2);
      look(camera, vlerp(v3(-0.5, 1.3, -3.7), v3(4.5, 4.2, -15.5), p), vlerp(v3(-0.5, 1.25, -3.0), v3(0, 0.8, -1.5), p));
      camera.fov = 50; camera.updateProjectionMatrix(); handheld(camera, t, 0.01);
      return { exposure: 1.6, tint: [0.85, 0.9, 1.05], desat: 0.55, fadeIn: 0.15, fadeOut: 0.4 };
    },
  };
}

export function shotVigil(B) {
  const camera = cam(48);
  return {
    name: 'vigilia', start: 44.2, end: 57.7, scene: B.scene, camera,
    update(t) {
      B.setMode('in'); B.sleeper.root.visible = false; B.bodyBump.visible = false; B.sitter.root.visible = true; B.phone.group.visible = true;
      B.doorL.rotation.y = -0.04; B.doorR.rotation.y = 0.02; B.eyeM.opacity = 0; B.eyeGlow.material.opacity = 0;
      const ke = knockEnv(t, KNOCKS_2, 6);
      B.bulge(ke); B.updateBurst(t, KNOCKS_2); B.dust.userData.update(t, ke);
      B.phone.draw('rec', t, { knock: ke }); B.phone.light.intensity = 0.25;
      setClockAround310(B, t, 50.9);
      // ella: respira, mira la pared; se sobresalta con cada golpe
      const S = B.sitter;
      S.spine.rotation.x = -0.12 + Math.sin(t * 1.7) * 0.015 - ke * 0.16;
      S.head.rotation.y = lerp(-0.75, 0.75, smooth(range(t, 50.6, 51.6))) + noise1(t * 0.4, 9) * 0.08 + ke * 0.4;
      S.head.rotation.x = 0.05 - ke * 0.1;
      let fov = 48;
      if (t < 48.5) {
        const p = ease(range(t, 44.2, 48.5));
        look(camera, vlerp(v3(-0.5, 1.45, 0.4), v3(-1.15, 1.42, -0.55), p), v3(-2.45, 1.3, -2.1)); handheld(camera, t);
      } else if (t < 50.2) {
        const p = ease(range(t, 48.5, 50.2));
        const pp = new THREE.Vector3(); B.phone.group.getWorldPosition(pp);
        look(camera, pp.clone().add(v3(lerp(0.28, 0.2, p), lerp(0.3, 0.2, p), lerp(0.22, 0.14, p))), pp); handheld(camera, t, 0.002); fov = 42;
      } else if (t < 52.3) {
        clockCam(B, camera, t, 50.2); fov = 40;
      } else {
        const p = ease(range(t, 52.3, 57.7));
        look(camera, vlerp(v3(1.1, 1.6, 0.6), v3(0.55, 1.5, -0.4), p), v3(-1.5, 1.1, -2.6)); handheld(camera, t, 0.005); B.shaft.visible = false;
        shake(camera, t, ke * 0.05, 7);
      }
      camera.fov = fov; camera.updateProjectionMatrix();
      return { exposure: 1.75, tint: [0.8, 0.9, 1.15], desat: 0.25, flash: ke * 0.14, aberr: ke * 3.5, fadeIn: 0.35, fadeOut: 0.2, cuts: [48.5, 50.2, 52.3] };
    },
  };
}

export function shotWardrobe(B) {
  const camera = cam(48);
  return {
    name: 'armario', start: 76.8, end: 89.0, scene: B.scene, camera,
    update(t) {
      B.setMode('in'); B.sleeper.root.visible = true; B.bodyBump.visible = true; B.sitter.root.visible = false; B.phone.group.visible = true;
      B.phone.draw('rec', t, { knock: knockEnv(t, KNOCKS_3, 6) }); B.phone.light.intensity = 0.15;
      B.bulge(0); B.updateBurst(t, []); B.dust.userData.update(t);
      setClockAround310(B, t, 80.0);
      const ke = knockEnv(t, KNOCKS_3, 5);
      const open = smooth(range(t, 87.0, 88.3));
      B.doorL.rotation.y = -0.04 - ke * 0.05 * Math.abs(Math.sin(t * 60));
      B.doorR.rotation.y = 0.03 + ke * 0.07 * Math.abs(Math.sin(t * 47)) + open * 0.75;
      const eyes = smooth(range(t, 87.5, 88.0));
      B.eyeM.opacity = eyes; B.eyeGlow.material.opacity = eyes * 0.25;
            let fov = 48;
      if (t < 79.2) {
        const p = ease(range(t, 76.8, 79.2));
        look(camera, vlerp(v3(-0.4, 1.7, 1.6), v3(-0.9, 1.6, 0.9), p), v3(-2.3, 0.75, -2.0)); handheld(camera, t);
      } else if (t < 81.3) {
        clockCam(B, camera, t, 79.2); fov = 40;
      } else {
        const p = ease(range(t, 81.3, 87.2));
        const pos = vlerp(v3(0.0, 1.6, 1.6), v3(1.25, 1.5, -0.35), p);
        look(camera, pos, v3(1.85, 1.35, -2.5)); B.shaft.visible = false;
        camera.translateZ(-0.25 * smooth(range(t, 87.2, 88.6)));
        handheld(camera, t, 0.004); shake(camera, t, ke * 0.05, 9);
      }
      camera.fov = fov; camera.updateProjectionMatrix();
      return { exposure: 1.75, tint: [0.8, 0.88, 1.15], desat: 0.3, flash: ke * 0.16, aberr: ke * 3.5 + eyes * 0.6, fadeIn: 0.3, fadeOut: 0.0, cuts: [79.2, 81.3], hardEnd: 88.5 };
    },
  };
}

// =====================================================================
// LA GRABACIÓN (por la mañana)
// =====================================================================
export function shotRecording() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0c10);
  scene.fog = new THREE.FogExp2(0x9aa6b8, 0.4);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), M.std({ map: woodTex(71, [3, 3]), roughness: 0.6 }));
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);
  const phone = makePhone(); phone.group.rotation.set(-Math.PI / 2, 0, 0.18); phone.group.position.y = 0.0046; scene.add(phone.group);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.09, 24, 1, true), M.std({ color: 0xd8d4cc, side: THREE.DoubleSide })); mug.position.set(0.12, 0.045, -0.1); mug.castShadow = true; scene.add(mug);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.038, 24), M.std({ color: 0x1a0d05, roughness: 0.2 })); coffee.rotation.x = -Math.PI / 2; coffee.position.set(0.12, 0.08, -0.1); scene.add(coffee);
  const keys = rbox(0.03, 0.006, 0.05, 0.003, M.std({ color: 0x777777, metalness: 0.9, roughness: 0.3 })); keys.position.set(-0.11, 0.003, 0.08); keys.rotation.y = 0.7; scene.add(keys);
  const sun = new THREE.DirectionalLight(0xd6e2ff, 2.2); sun.position.set(-1.2, 1.6, -0.6); sun.target.position.set(0, 0, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -0.5, right: 0.5, top: 0.5, bottom: -0.5, near: 0.1, far: 5 }); sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);
  // sombra de persiana sobre la mesa
  const blind = new THREE.Group(); blind.position.set(-0.6, 0.8, -0.3); blind.lookAt(sun.position.clone().multiplyScalar(-1)); scene.add(blind);
  for (let i = 0; i < 12; i++) { const s = box(1.2, 0.025, 0.01, M.std({ color: 0x333333 })); s.position.y = -0.3 + i * 0.055; s.material.colorWrite = false; blind.add(s); }
  scene.add(new THREE.HemisphereLight(0xb8c4d8, 0x2a2420, 0.5));
  const camera = cam(42, 0.01, 10);
  return {
    name: 'grabacion', start: 57.7, end: 70.1, scene, camera,
    update(t) {
      const progress = range(t, 58.4, 69.8);
      const voice = smooth(range(t, 63.2, 65.2));
      let glitch = 0;
      if (t > 67.0) glitch = 0.35 + 0.65 * Math.abs(noise1(t * 9, 3));
      if (t > 68.3) glitch = Math.max(glitch, 0.9);
      phone.draw('play', t, { progress, voice, glitch });
      const p = ease(range(t, 57.7, 70.1));
      const tg = v3(lerp(-0.02, 0, p), 0, lerp(0.02, 0, p));
      look(camera, v3(lerp(0.12, 0.02, p), lerp(0.42, 0.205, p), lerp(0.32, 0.06, p)), tg); handheld(camera, t, 0.0015);
      if (glitch > 0) shake(camera, t, glitch * 0.0025, 11);
      const red = t > 67.0 ? 0.25 * glitch : 0;
      return { exposure: 1.05, tint: [0.95 + red, 0.98 - red * 0.6, 1.05 - red * 0.6], desat: 0.55, aberr: glitch * 2.5, fadeIn: 0.35, fadeOut: 0.3, grain: 0.06 + glitch * 0.06 };
    },
  };
}

// =====================================================================
// LA VOZ ERA LA SUYA (espejo en el vacío)
// =====================================================================
export function shotMirror() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x000000, 0.18);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), M.std({ color: 0x0b0b0c, roughness: 0.25, metalness: 0.5 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const A = makeFigure(); A.root.position.set(0, 0, 1.15); A.root.rotation.y = Math.PI; scene.add(A.root);
  const Bf = makeFigure(); Bf.root.position.set(0, 0, -1.15); scene.add(Bf.root);
  for (const f of [A, Bf]) { f.armL.sh.rotation.z = 0.06; f.armR.sh.rotation.z = -0.06; }
  const fm = M.std({ color: 0x3a2a12, roughness: 0.35, metalness: 0.6 });
  for (const [w, h, x, y] of [[1.4, 0.12, 0, 2.36], [1.4, 0.12, 0, 0.04], [0.12, 2.4, -0.64, 1.2], [0.12, 2.4, 0.64, 1.2]]) { const b = box(w, h, 0.1, fm); b.position.set(x, y, 0); scene.add(b); }
  const orn = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 20, Math.PI), fm); orn.position.set(0, 2.42, 0); scene.add(orn);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 2.2), new THREE.MeshStandardMaterial({ color: 0x8090a0, transparent: true, opacity: 0.06, roughness: 0.05, metalness: 1 })); glass.position.set(0, 1.2, 0); scene.add(glass);
  const spot = new THREE.SpotLight(0xd8e0ff, 40, 12, 0.55, 0.6, 1.4); spot.position.set(0, 4.5, 0.2); spot.target.position.set(0, 0, 0);
  spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); scene.add(spot, spot.target);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2.3, 4.5, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x8090c0, transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  cone.position.set(0, 2.25, 0.1); scene.add(cone);
  const rim = new THREE.PointLight(0x5068a8, 3, 6, 2); rim.position.set(0, 2, -3); scene.add(rim);
  const rim2 = new THREE.PointLight(0x5068a8, 2, 6, 2); rim2.position.set(0, 2, 3.2); scene.add(rim2);
  const dust = makeDust(200, 0.02, v3(0, 2, 0), v3(3, 4, 4), 81, 0xc0ccff, 0.4); scene.add(dust);
  const camera = cam(46);
  return {
    name: 'espejo', start: 70.1, end: 76.8, scene, camera,
    update(t) {
      const breathe = Math.sin(t * 1.5) * 0.01;
      A.spine.rotation.x = breathe; Bf.spine.rotation.x = breathe;
      const rev = smooth(range(t, 75.2, 75.7));
      Bf.head.rotation.z = rev * 0.42; Bf.head.rotation.x = rev * 0.12;
      Bf.eyeM.opacity = rev; Bf.eyes.scale.setScalar(1 + rev * 0.4);
      const p = ease(range(t, 70.1, 75.2));
      const pos = vlerp(v3(0.85, 1.7, 4.2), v3(0.38, 1.58, 2.15), p);
      look(camera, pos, v3(0, 1.48, -1.1));
      camera.translateZ(-0.35 * ease(range(t, 75.25, 76.8)));
      handheld(camera, t, 0.006);
      const flash = Math.exp(-Math.max(0, t - 75.26) * 5) * (t >= 75.26 ? 1 : 0);
      shake(camera, t, flash * 0.02, 13);
      dust.userData.update(t);
      return { exposure: 1.5, tint: [0.9 + rev * 0.25, 0.9 - rev * 0.15, 1.0 - rev * 0.15], desat: 0.6 - rev * 0.2, flash: flash * 0.25, aberr: flash * 3, fadeIn: 0.35, fadeOut: 0.3 };
    },
  };
}

// Gancho (primer fotograma = miniatura): plano por encima del hombro hacia el espejo
function shotHook(mirror) {
  return {
    name: 'hook', start: -20, end: -19, scene: mirror.scene, camera: mirror.camera,
    update(th) {
      mirror.update(75.9 + th * 0.4);
      const c = mirror.camera;
      const push = th >= 0.12 ? 1 - Math.exp(-(th - 0.12) * 5) : 0;
      const kick = th >= 0.12 ? Math.exp(-(th - 0.12) * 6) : 0;
      c.position.set(0.36 - 0.2 * push, 1.64 - 0.04 * push, 1.85 - 0.8 * push); c.lookAt(0.0, 1.42, -1.15);
      c.fov = 42; c.updateProjectionMatrix();
      c.position.x += noise1(th * 40, 1) * 0.03 * kick; c.position.y += noise1(th * 43, 2) * 0.03 * kick;
      return { exposure: 1.7, tint: [1.1, 0.85, 0.85], desat: 0.4, flash: kick * 0.3, aberr: 1.5 + kick * 4, glitch: 0 };
    },
  };
}

export function buildAllShots() {
  const C = buildCorridor();
  const B = buildBedroom();
  const mirror = shotMirror();
  return [
    shotHook(mirror), shotIntro(C), shotBuilding(), shotLiving(), shotBedroomKnocks(B), shotNeighbors(C),
    shotIntoWall(B), shotVoid(B), shotVigil(B), shotRecording(), mirror, shotWardrobe(B),
  ];
}
