// «El experimento del sueño»: laboratorio de aislamiento, el vacío de los sueños y el dormitorio del científico.
import * as THREE from 'three';
import { clamp, lerp, smooth, ease, range, v3, noise1, flicker, makeFigure, M } from '/motor/src/builders.js';
import {
  PI, cam, look, shake, handheld, setFov, pulse, setEyes, eyeGlow, standPose, venv,
  buildLab, buildVoid, buildRoom, kneelPose, seatPose, addMouth, setMouth,
} from '/motor/src/kit.js';
import { T } from './timeline.js';

const COLD = { tint: [0.9, 1.0, 1.06], desat: 0.3 };
const NIGHT = { tint: [0.85, 0.95, 1.12], desat: 0.25 };

function put(f, x, z, ry = 0, y = 0) { f.root.visible = true; f.root.position.set(x, y, z); f.root.rotation.set(0, ry, 0); }
// de pie (k=0) a de rodillas (k=1)
function kneelK(f, k, plead = 0) {
  standPose(f);
  if (k <= 0) { f.skirt.visible = true; return; }
  kneelPose(f, plead);
  f.skirt.visible = false;
  const e = ease(k);
  f.hips.position.y = lerp(0.92, 0.52, e);
  for (const l of [f.legL, f.legR]) { l.hp.rotation.x = lerp(0, -0.08, e); l.kn.rotation.x = lerp(0, 1.62, e); }
}
// cabeza girada hacia un punto del mundo (giro antinatural incluido)
function headTo(f, target, amount = 1) {
  const p = f.root.position, dx = target.x - p.x, dz = target.z - p.z;
  let yaw = Math.atan2(dx, dz) - f.root.rotation.y;
  yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
  const pitch = Math.atan2(target.y - (p.y + f.hips.position.y + 0.85), Math.hypot(dx, dz));
  f.neckG.rotation.set(0, yaw * amount, 0); f.head.rotation.set(-pitch * amount, 0, 0);
}
const sob = (f, t, i, a = 1) => { f.spine.rotation.x += a * 0.06 * Math.max(0, Math.sin(t * 8.5 + i * 1.7)); f.spine.rotation.z = a * 0.02 * noise1(t * 6, i); };

// fila de rodillas mirando a la puerta (-x)
const ROW = [[-0.55, -3.25], [-0.95, -2.9], [-1.25, -2.45], [-0.95, -1.95], [-0.5, -1.6]];

export function buildAllShots() {
  const L = buildLab(), V = buildVoid(), R = buildRoom();
  const S = L.subjects, SC = L.scientists, LOOKER = S[2];
  const shots = [];
  const mk = (name, scene, start, end, fov, fn) => { const c = cam(fov); shots.push({ name, start, end, scene, camera: c, update: (t) => fn(t, c) }); };

  // ---------- dormitorio: los 5 alrededor de la cama y la cara de la almohada ----------
  R.hero.root.visible = false; R.heroSh.visible = false;
  const visitors = [0, 1, 2, 3, 4].map((i) => {
    const f = makeFigure(i % 2 ? { male: false, gown: 0x5f655a, hair: 0x15100c } : { male: true, gown: 0x5f655a, pants: 0x50564d, hair: 0x15100c });
    eyeGlow(f, 0.13, 'rgba(255,240,230,1)'); addMouth(f); R.scene.add(f.root); f.root.visible = false; return f;
  });
  const VIS = [[-1.05, -1.85, PI / 2 - 0.25], [-1.08, -0.95, PI / 2 + 0.15], [1.05, -1.8, -PI / 2 + 0.25], [1.08, -0.9, -PI / 2 - 0.15], [-0.55, -2.12, 0.6]];
  const pFace = new THREE.Group(); R.scene.add(pFace);
  const pSkull = new THREE.Mesh(new THREE.SphereGeometry(0.11, 28, 20), R.pillowM); pSkull.scale.set(0.9, 1.12, 0.6); pFace.add(pSkull);
  const holeM = new THREE.MeshBasicMaterial({ color: 0x050303, toneMapped: false });
  const pEyes = [-1, 1].map((s) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 8), holeM); e.position.set(s * 0.036, 0.02, 0.075); e.scale.set(1.5, 0.9, 0.6); pFace.add(e); return e; });
  for (const e of pEyes) e.position.z = 0.058;
  const pMouth = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 8), holeM); pMouth.position.set(0, -0.052, 0.058); pMouth.scale.set(1.0, 0.1, 0.4); pFace.add(pMouth);
  const pupilM = new THREE.MeshBasicMaterial({ color: 0xff2a10, toneMapped: false, transparent: true, opacity: 0 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 6), pupilM); p.position.set(s * 0.036, 0.02, 0.07); pFace.add(p); }
  // la cara sale de la almohada junto a la oreja, mirando hacia arriba
  function pillowFace(rise, open = 0, glow = 0) {
    pFace.visible = rise > 0;
    pFace.position.set(0.24, lerp(0.6, 0.73, rise), -1.98); pFace.rotation.set(-PI / 2 + 0.15, 0, 0.3);
    pMouth.scale.y = 0.1 + 0.9 * open;
    pupilM.opacity = glow;
  }
  function bedroom(t, lamp = 1) {
    for (const f of visitors) f.root.visible = false;
    pillowFace(0); R.pillow.scale.set(1, 1, 1);
    R.lamp.intensity = 2.2 * lamp; R.shade.material.emissiveIntensity = 0.5 * lamp;
    R.finLight.intensity = 0; R.hinge.rotation.y = 0; // puerta cerrada: no se ve el pasillo
    R.sleeper.root.visible = true; setEyes(R.sleeper, 0); R.mouth.scale.y = 0.08;
    R.dust.userData.update(t);
  }

  // ---------- GANCHO / MINIATURA: los cinco pegados al cristal, ojos encendidos ----------
  mk('hook', L.scene, -20, -19, 40, (th, c) => {
    L.reset(); L.lights(0.6, th * 3, 1); L.setDays(15); L.handsM.opacity = 0.5;
    const pos = [[0, -0.32], [-0.72, -0.75], [0.74, -0.8], [-0.38, -1.45], [0.42, -1.6]];
    S.forEach((f, i) => { put(f, pos[i][0], pos[i][1], 0); setEyes(f, 1); f.neckG.rotation.x = i ? -0.05 : 0.08; f.head.rotation.z = [0, 0.25, -0.2, 0.15, -0.3][i]; });
    for (const f of [S[0]]) { f.armL.sh.rotation.set(-2.3, 0, 0.3); f.armR.sh.rotation.set(-2.3, 0, -0.3); f.armL.el.rotation.x = f.armR.el.rotation.x = -0.25; }
    setMouth(S[0], 0.6);
    const kick = pulse(th, 0.12, 6), push = th >= 0.12 ? 1 - Math.exp(-(th - 0.12) * 3) : 0;
    look(c, v3(0.05, 1.3, 1.75 - 0.35 * push), v3(0, 1.58, -0.6)); setFov(c, 42); shake(c, th, 0.025 * kick, 3);
    return { exposure: 1.45, tint: [1.0, 0.92, 0.9], desat: 0.3, flash: kick * 0.25, aberr: 1.5 + kick * 4 };
  });

  // ---------- 1. sala de observación ----------
  mk('observacion', L.scene, 0, 3.4, 46, (t, c) => {
    L.reset(); L.lights(1, t, 1);
    S.forEach((f, i) => { const [x, z, ry] = L.seats[i]; put(f, x, z, ry); seatPose(f); f.neckG.rotation.x = 0.35; });
    put(SC[0], -0.75, 1.35, PI); put(SC[1], 0.85, 1.15, PI); SC[1].neckG.rotation.x = 0.15;
    const k = ease(range(t, 0, 3.4));
    look(c, v3(0.35 - 0.2 * k, 1.62, 2.85 - 0.6 * k), v3(0, 1.15, -2.4)); handheld(c, t, 0.006);
    L.dust.userData.update(t);
    return { exposure: 1.45, ...COLD, fadeIn: 0.9, fadeOut: 0.12, vig: 1.15 };
  });
  // ---------- 2. tu almohada ----------
  mk('almohada', R.scene, 3.4, 7.9, 44, (t, c) => {
    bedroom(t, t < 5.6 ? 1 : clamp(flicker(t * 3, 5, 1.6) - range(t, 5.6, 6.4) * 1.5, 0, 1));
    R.sleeper.root.visible = false;
    const k = ease(range(t, 3.4, 7.9));
    look(c, v3(lerp(0.25, 0.1, k), lerp(1.75, 1.3, k), lerp(-1.25, -1.55, k)), v3(0, 0.63, -1.98)); handheld(c, t, 0.005);
    return { exposure: 1.6, ...NIGHT, fadeIn: 0.15, fadeOut: 0.12, aberr: 0.6 * range(t, 5.4, 7) };
  });
  // ---------- 3. el encierro: entran y la puerta se cierra ----------
  mk('encierro', L.scene, 7.9, 11.85, 50, (t, c) => {
    L.reset(); L.lights(1, t, 1);
    const pos = [[-1.5, -3.4, 0.6], [0.2, -3.9, -0.4], [1.3, -1.2, -1.2], [-0.4, -1.2, 2.8]];
    pos.forEach(([x, z, ry], i) => { put(S[i], x, z, ry); S[i].neckG.rotation.y = 0.4 * Math.sin(t * 0.7 + i); });
    // el último entra por la puerta
    const w = range(t, 7.9, 9.8);
    put(S[4], lerp(-3.6, -2.2, w), -2.45, PI / 2); walkPose(S[4], t * 2 * PI * 0.9, 1 - smooth(range(t, 9.4, 9.8)));
    const close = ease(range(t, 10.55, T.slam));
    L.hinge.rotation.y = lerp(-1.45, 0, close); L.doorLight.intensity = 40 * (1 - close);
    put(SC[0], -3.75, -2.6, PI / 2); SC[0].root.visible = t < T.slam;
    look(c, v3(2.3, 2.25, -4.55), v3(-2.2, 0.9, -2.2)); handheld(c, t, 0.006);
    const hit = pulse(t, T.slam, 7); shake(c, t, 0.05 * hit, 4);
    return { exposure: 1.4, ...COLD, flash: hit * 0.3, aberr: hit * 4, fadeOut: 0.06 };
  });
  // ---------- 4. no podían dormir · quince días (la cámara que vigila) ----------
  mk('ojos', L.scene, 11.85, 14.05, 36, (t, c) => {
    L.reset(); L.lights(1, t, 1);
    put(S[1], 0, -3.65, 0); seatPose(S[1], 0.48); S[1].neckG.rotation.x = -0.05;
    put(S[0], -1.2, -3.7, 0.2); seatPose(S[0], 0.48);
    const k = ease(range(t, 11.85, 14.05));
    look(c, v3(0.12, 1.25, lerp(-2.2, -2.65, k)), v3(0, 1.22, -3.6)); handheld(c, t, 0.004);
    return { exposure: 1.45, ...COLD, fadeIn: 0.08 };
  });
  mk('vigilancia', L.scene, 14.05, 15.8, 30, (t, c) => {
    L.reset(); L.lights(1, t, 1);
    const k = ease(range(t, 14.05, 15.8));
    L.ledM.color.setRGB(Math.floor(t * 2) % 2 ? 0.15 : 1, 0.05, 0.05);
    look(c, v3(lerp(1.3, 1.75, k), lerp(1.5, 1.75, k), lerp(-1.7, -1.3, k)), L.CAMPOS); setFov(c, 24);
    return { exposure: 1.35, ...COLD, fadeIn: 0.06 };
  });
  // ---------- 5. la puerta: saldrían libres ----------
  mk('puerta', L.scene, 15.8, 18.85, 44, (t, c) => {
    L.reset(); L.lights(0.9, t, 1);
    put(S[0], -1.7, -1.6, -PI / 2 - 0.3); put(S[3], -1.5, -3.2, -PI / 2 + 0.35);
    const k = ease(range(t, 15.8, 18.85));
    look(c, v3(lerp(0.6, -0.9, k), 1.55, lerp(-0.9, -1.9, k)), v3(-3, 1.45, -2.45)); handheld(c, t, 0.006);
    return { exposure: 1.4, ...COLD, fadeIn: 0.08, fadeOut: 0.12 };
  });
  // ---------- 6. los primeros días: hablaban, se reían ----------
  mk('risas', L.scene, 18.85, 23.95, 44, (t, c) => {
    L.reset(); L.lights(1.05, t, 0); L.setDays(2);
    S.forEach((f, i) => {
      const [x, z, ry] = L.seats[i]; put(f, x, z, ry); seatPose(f);
      const g = noise1(t * 1.3, i * 3);
      f.armR.sh.rotation.x = -0.6 - 0.5 * Math.max(0, g); f.armR.el.rotation.x = -1.1 - 0.4 * noise1(t * 2.1, i);
      f.neckG.rotation.y = 0.5 * noise1(t * 0.6, i + 9);
      const laugh = smooth(range(t, T.laugh - 0.1, T.laugh + 0.3)) * (1 - smooth(range(t, 23.85, 24.2)));
      f.neckG.rotation.x = 0.05 - 0.45 * laugh; f.spine.rotation.x = 0.12 - 0.15 * laugh + laugh * 0.05 * Math.sin(t * 22 + i);
    });
    const a = lerp(-0.4, 0.5, ease(range(t, 18.85, 23.95)));
    look(c, v3(2.3 * Math.sin(a), 1.75, -2.1 + 2.3 * Math.cos(a)), v3(0, 0.95, -2.1)); handheld(c, t, 0.006);
    return { exposure: 1.45, tint: [1.04, 0.98, 0.9], desat: 0.25, fadeIn: 0.1 };
  });
  // ---------- 7. las confesiones ----------
  function confPose(t) {
    L.reset(); L.setDays(5);
    put(S[2], 0.1, -2.3, 0.2); S[2].neckG.rotation.x = 0.3; setMouth(S[2], venv(t) * 1.4);
    S[2].armL.sh.rotation.x = S[2].armR.sh.rotation.x = 0.05; S[2].spine.rotation.x = 0.12;
    [[0, -2.4, -3.6, 0.6], [1, -1.2, -3.7, 0], [3, 1.2, -3.7, -0.3], [4, 2.4, -3.6, -0.7]].forEach(([i, x, z, ry]) => { put(S[i], x, z, ry); seatPose(S[i], 0.48); S[i].neckG.rotation.x = 0.55; S[i].spine.rotation.x = 0.4; });
  }
  mk('confesion', L.scene, 23.95, 26.6, 48, (t, c) => {
    confPose(t); L.lights(0.6, t * 1.3, 1);
    look(c, v3(-1.6, 1.7, -0.55), v3(0.6, 1.1, -3.2)); handheld(c, t, 0.006);
    return { exposure: 1.45, ...COLD, fadeIn: 0.08 };
  });
  mk('horribles', L.scene, 26.6, 29.25, 34, (t, c) => {
    confPose(t); L.lights(0.5, t * 1.6, 1); setEyes(S[2], 0.35 * smooth(range(t, T.horrible, T.horrible + 0.5)));
    const k = ease(range(t, 26.6, 29.25));
    look(c, v3(0.4, lerp(1.05, 1.15, k), lerp(-0.75, -1.15, k)), v3(0.1, 1.5, -2.3)); handheld(c, t, 0.004);
    const hit = pulse(t, T.horrible, 4);
    return { exposure: 1.35, tint: [1.2, 0.88, 0.85], desat: 0.3, aberr: 1 + hit * 3, flash: hit * 0.12, vig: 1.3, fadeOut: 0.08 };
  });
  // ---------- 8. el noveno día: hablando solo junto al cristal ----------
  function glassPose(t) {
    L.reset(); L.setDays(9); L.handsM.opacity = 0.45;
    const f = S[2]; put(f, 0.2, -0.34, 0);
    f.armL.sh.rotation.set(-2.25, 0, 0.35); f.armR.sh.rotation.set(-2.1, 0, -0.4); f.armL.el.rotation.x = f.armR.el.rotation.x = -0.35;
    f.neckG.rotation.x = 0.12; f.spine.rotation.x = 0.06;
    const wh = range(t, T.whisper, T.whisper + 0.4);
    setMouth(f, venv(t) * (1.6 - wh) + 0.08 * Math.sin(t * 13) * (t < T.whisper ? 1 : 0));
    // los demás, tumbados en los catres
    [0, 1, 3, 4].forEach((i, k) => { const g = S[i]; g.root.visible = true; g.root.position.set([-2.4, -1.2, 1.2, 2.4][k], 0.55, -3.05); g.root.rotation.set(-PI / 2, 0, 0); });
    put(SC[0], 0.95, 1.1, PI + 0.2);
    L.fogM.opacity = 0.5 * smooth(range(t, T.whisper - 0.3, T.whisper + 0.8)) * (0.75 + 0.25 * Math.sin(t * 5)); L.breath.position.set(0.2, 1.52, 0.006);
  }
  mk('cristal', L.scene, 29.25, 31.0, 50, (t, c) => {
    glassPose(t); L.lights(0.75, t, 1);
    look(c, v3(-0.9, 1.7, 2.6), v3(0.1, 1.3, -0.8)); handheld(c, t, 0.006);
    return { exposure: 1.45, ...COLD, fadeIn: 0.06 };
  });
  mk('susurro', L.scene, 31.0, 35.55, 40, (t, c) => {
    glassPose(t);
    const dim = smooth(range(t, T.whisper - 0.4, T.whisper + 0.6));
    L.lights(0.75 - 0.5 * dim, t * 2, 1);
    const k = ease(range(t, 31.0, 35.55));
    look(c, v3(lerp(0.75, 0.3, k), 1.58, lerp(1.55, 0.6, k)), v3(0.2, 1.52, -0.34)); handheld(c, t, 0.004);
    return { exposure: 1.45, ...COLD, aberr: 0.5 + dim, vig: 1.1 + 0.3 * dim, fadeOut: 0.1 };
  });
  // ---------- 9. día catorce: abren la puerta ----------
  const FLOOR = [[-2.3, -4.3, 0.4], [1.0, -4.5, -0.4], [2.5, -1.6, -1.6], [-0.6, -3.5, 0], [0.4, -1.0, PI + 0.4]];
  function day14(t) {
    L.reset(); L.setDays(14);
    FLOOR.forEach(([x, z, ry], i) => { put(S[i], x, z, ry); kneelK(S[i], 1); S[i].spine.rotation.x = 0.7; S[i].neckG.rotation.x = 0.6; });
    const open = ease(range(t, T.open, T.open + 1.3));
    L.hinge.rotation.y = -1.4 * open; L.doorLight.intensity = 30 * open;
    put(SC[0], -3.55, -2.7, PI / 2); put(SC[1], -3.75, -2.15, PI / 2);
    SC[0].root.visible = SC[1].root.visible = t > T.open + 0.3;
    // giran la cabeza hacia la luz
    S.forEach((f, i) => { if (t > T.open + 0.5 + i * 0.2) headTo(f, v3(-3, 1.2, -2.45), smooth(range(t, T.open + 0.5 + i * 0.2, T.open + 1.3 + i * 0.2))); });
    return open;
  }
  mk('dia14', L.scene, 35.55, 41.65, 48, (t, c) => {
    const open = day14(t); L.lights(0.3, t * 2, 1);
    const k = ease(range(t, 35.55, 41.65));
    look(c, v3(lerp(2.4, 1.9, k), lerp(1.4, 1.2, k), lerp(-4.4, -4.0, k)), v3(-2.6, 1.0, -2.3)); handheld(c, t, 0.006);
    const hit = pulse(t, T.open, 3);
    return { exposure: 1.35 + 0.15 * open, ...COLD, flash: hit * 0.15, aberr: hit * 2, fadeIn: 0.1 };
  });
  // ---------- 10. de rodillas, suplicando ----------
  function kneelRow(t, plead) {
    L.reset(); L.setDays(14); L.lights(0.3, t * 2, 1);
    L.hinge.rotation.y = -1.4; L.doorLight.intensity = 10;
    S.forEach((f, i) => {
      put(f, ROW[i][0], ROW[i][1], -PI / 2);
      const k = range(t, T.kneel - 0.2 + i * 0.12, T.kneel + 0.5 + i * 0.12);
      kneelK(f, k, plead); f.neckG.rotation.x = lerp(0.3, 0.45 - 0.75 * plead, k); sob(f, t, i, k);
    });
  }
  mk('rodillas', L.scene, 41.65, 44.95, 52, (t, c) => {
    kneelRow(t, smooth(range(t, 43.6, 44.9)) * 0.6);
    put(SC[0], -2.95, -1.95, PI / 2 + 0.1); put(SC[1], -3.3, -3.05, PI / 2 - 0.1);
    look(c, v3(-2.85, 1.7, -2.45), v3(-0.8, 0.55, -2.45)); setFov(c, 56); handheld(c, t, 0.007);
    return { exposure: 1.3, ...COLD, fadeIn: 0.08 };
  });
  mk('suplican', L.scene, 44.95, 48.0, 40, (t, c) => {
    kneelRow(t + 5, 1);
    const k = ease(range(t, 44.95, 48));
    look(c, v3(lerp(-2.35, -2.15, k), 0.95, lerp(-1.55, -1.7, k)), v3(-1.0, 1.0, -2.6)); handheld(c, t, 0.006);
    return { exposure: 1.3, ...COLD, fadeIn: 0.06 };
  });
  mk('nodormir', L.scene, 48.0, 50.95, 36, (t, c) => {
    kneelRow(t + 5, 1);
    const f = S[2]; f.neckG.rotation.x = -0.4; setEyes(f, 0.3 + 0.4 * range(t, 48.9, 50.5)); setMouth(f, venv(t) * 0.8);
    const k = ease(range(t, 48, 50.95)), hp = headPos(f);
    look(c, v3(hp.x - lerp(0.85, 0.6, k), hp.y + lerp(0.3, 0.22, k), hp.z + 0.04), hp); shake(c, t, 0.004, 5);
    return { exposure: 1.3, ...COLD, aberr: 0.8, vig: 1.25, fadeOut: 0.1 };
  });
  // ---------- 11. en los sueños, ya los estaban esperando ----------
  mk('suenos', V.scene, 50.95, 55.62, 50, (t, c) => {
    V.figs.forEach((f, i) => { const on = smooth(range(t, T.waiting + i * 0.045, T.waiting + 0.25 + i * 0.045)); setEyes(f, on); f.root.position.y = 0; });
    V.dust.userData.update(t);
    const k = range(t, 50.95, 55.62);
    look(c, v3(0, 1.55, lerp(2.5, -0.8, ease(k))), v3(0, 1.4, -8)); handheld(c, t, 0.01);
    const hit = pulse(t, T.waiting, 3);
    V.top.intensity = 40 * (0.5 + 0.5 * flicker(t, 3, 1.2));
    return { exposure: 1.6, tint: t >= T.waiting ? [1.0 + 0.3 * range(t, T.waiting, T.waiting + 0.5), 0.88, 0.9] : [0.9, 0.95, 1.1], desat: 0.3, flash: hit * 0.2, aberr: 1 + hit * 4, glitch: hit * 0.4, fadeIn: 0.3, fadeOut: 0.12 };
  });
  // ---------- 12. LA CÁMARA (visión nocturna) ----------
  const camTgt = L.CAMPOS.clone();
  const headPos = (f) => { f.root.updateMatrixWorld(true); return f.head.getWorldPosition(v3(0, 0, 0)); };
  function nvRow(t, allLook) {
    kneelRow(t + 20, 0.3); L.hinge.rotation.y = 0; L.doorLight.intensity = 0; L.lights(0.08, t, 0);
    S.forEach((f, i) => {
      const turn = i === 2 ? smooth(range(t, T.look, T.look + 1.6)) : allLook;
      if (turn > 0) headTo(f, camTgt, turn);
      if (i === 2 || allLook > 0) setEyes(f, 1);
    });
    setMouth(LOOKER, venv(t) * 1.5);
  }
  mk('cctv', L.scene, 55.62, 59.0, 72, (t, c) => {
    nvRow(t, 0);
    const z = ease(range(t, T.zoom, T.zoom + 0.35));
    const face = headPos(LOOKER);
    look(c, v3(L.CAMPOS.x - 0.12, L.CAMPOS.y - 0.08, L.CAMPOS.z - 0.12), vlerpXYZ(v3(-0.8, 0.5, -2.5), face, z)); setFov(c, lerp(72, 16, z));
    return { exposure: 1.2, glitch: 0.15 * pulse(t, T.zoom, 5) };
  });
  mk('carademo', L.scene, 59.0, 64.72, 40, (t, c) => {
    nvRow(t, 0);
    const face = headPos(LOOKER);
    const dir = camTgt.clone().sub(face).normalize();
    const d = lerp(0.95, 0.5, ease(range(t, 59, 64.7)));
    look(c, face.clone().add(dir.multiplyScalar(d)), face); handheld(c, t, 0.003);
    return { exposure: 1.25, glitch: 0.25 * pulse(t, T.quote, 6) };
  });
  mk('todosmiran', L.scene, 64.72, 67.0, 66, (t, c) => {
    nvRow(t, smooth(range(t, 64.72, 64.95)));
    look(c, v3(L.CAMPOS.x - 0.12, L.CAMPOS.y - 0.08, L.CAMPOS.z - 0.12), v3(-0.85, 0.75, -2.45));
    const hit = pulse(t, 64.75, 4);
    return { exposure: 1.25, glitch: 0.6 * hit + 0.1, aberr: 2 * hit };
  });
  mk('mirandote', L.scene, 67.0, 68.62, 34, (t, c) => {
    nvRow(t, 1);
    const face = headPos(LOOKER);
    const dir = camTgt.clone().sub(face).normalize();
    look(c, face.clone().add(dir.multiplyScalar(lerp(0.62, 0.45, range(t, 67, 68.6)))), face); shake(c, t, 0.004, 3);
    return { exposure: 1.25, glitch: 0.2 + 0.6 * range(t, 68.1, 68.62), hardEnd: 68.55 };
  });
  // ---------- 13. esa noche, el último científico ----------
  mk('acostarse', R.scene, 68.62, 72.45, 42, (t, c) => {
    const off = t > T.lampOff ? 0 : 1;
    bedroom(t, off);
    const k = ease(range(t, 68.62, 72.45));
    look(c, v3(lerp(1.95, 1.75, k), lerp(1.55, 1.45, k), lerp(0.9, 0.55, k)), v3(0, 0.72, -1.6)); setFov(c, 42); handheld(c, t, 0.004);
    return { exposure: 1.6, ...NIGHT, fadeIn: 0.35, flash: 0.05 * pulse(t, T.lampOff, 9) };
  });
  // ---------- 14. la almohada ----------
  mk('dentro', R.scene, 72.45, T.scare, 40, (t, c) => {
    bedroom(t, 0);
    const rise = smooth(range(t, T.pillow, 77.6)) * 0.55 + smooth(range(t, T.voice - 0.2, T.voice + 0.5)) * 0.45;
    const breathe = range(t, T.pillow - 0.4, T.pillow + 0.6);
    R.pillow.scale.set(1, 1 + 0.12 * breathe * (0.5 + 0.5 * Math.sin(t * 2.4)), 1);
    pillowFace(Math.max(0.001, rise), t > T.voice ? venv(t) * 1.2 : 0, smooth(range(t, T.voice, T.voice + 0.4)));
    const k = ease(range(t, 72.45, T.scare));
    look(c, v3(lerp(0.9, 0.62, k), lerp(1.35, 1.08, k), lerp(-1.2, -1.45, k)), v3(0.12, 0.68, -1.97)); handheld(c, t, 0.003);
    return { exposure: 1.7, ...NIGHT, fadeIn: 0.06, aberr: 0.5 + 1.5 * range(t, T.voice, T.scare), vig: 1.2 };
  });
  // ---------- 15. susto final ----------
  mk('susto', R.scene, T.scare, 81.5, 50, (t, c) => {
    bedroom(t, 0); pillowFace(1, 0.9, 1);
    visitors.forEach((f, i) => { const [x, z, ry] = VIS[i]; put(f, x, z, ry); standPose(f); f.spine.rotation.x = i === 4 ? 0.35 : 0.55; f.neckG.rotation.x = 0.6; setEyes(f, 1); });
    const hit = pulse(t, T.scare, 5);
    if (t < 79.95) {
      look(c, v3(0.05, 1.95, 0.95), v3(0, 0.95, -1.55)); setFov(c, 70); shake(c, t, 0.03 * hit, 8);
      return { exposure: 1.9, tint: [1.05, 0.9, 1.05], desat: 0.2, flash: hit * 0.35, aberr: 1 + hit * 4, glitch: hit * 0.3 };
    }
    // uno de ellos se abalanza a cámara, boca abierta
    const k = ease(range(t, 79.95, 80.32));
    const g = visitors[1]; g.spine.rotation.x = 0.2; g.neckG.rotation.x = 0; setMouthV(g, 1);
    g.root.updateMatrixWorld(true);
    const fp = g.head.getWorldPosition(v3(0, 0, 0));
    look(c, v3(fp.x + lerp(1.1, 0.24, k), fp.y + 0.02, fp.z + 0.02), fp); setFov(c, 48);
    shake(c, t, 0.025, 11);
    const h2 = pulse(t, 79.95, 6);
    return { exposure: 2.0, tint: [1.25, 0.82, 0.8], desat: 0.2, flash: h2 * 0.35, aberr: 4, glitch: 0.6, hardEnd: T.end };
  });

  return shots.sort((a, b) => a.start - b.start);
}

function setMouthV(f, a) { setMouth(f, a); }
function vlerpXYZ(a, b, t) { return v3(lerp(a.x, b.x, t), lerp(a.y, b.y, t), lerp(a.z, b.z, t)); }
function walkPose(f, phase, amp) {
  const s = Math.sin(phase), co = Math.cos(phase);
  f.legL.hp.rotation.x = s * 0.42 * amp; f.legR.hp.rotation.x = -s * 0.42 * amp;
  f.legL.kn.rotation.x = Math.max(0, -co) * 0.55 * amp + 0.05; f.legR.kn.rotation.x = Math.max(0, co) * 0.55 * amp + 0.05;
  f.armL.sh.rotation.x = -s * 0.3 * amp; f.armR.sh.rotation.x = s * 0.3 * amp;
}
