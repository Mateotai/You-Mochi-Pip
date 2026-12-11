// «El hombre del sombrero»: el sueño compartido, el dormitorio de la chica y lo que hay en el armario.
import * as THREE from 'three';
import { clamp, lerp, smooth, ease, range, v3, noise1, flicker, canvasTex, rng, makeFigure, M } from '/motor/src/builders.js';
import {
  PI, cam, look, shake, handheld, setFov, pulse, setEyes, eyeGlow, standPose, venv,
  buildBedroom, buildVoid, makeHatMan, makeSleeperBed, addMouth, setMouth,
} from '/motor/src/kit.js';
import { T } from './timeline.js';

const NIGHT = { tint: [0.86, 0.94, 1.12], desat: 0.3 };
const VOIDT = { tint: [0.85, 0.92, 1.1], desat: 0.35 };

export function buildAllShots() {
  // ---------------- el vacío: miles de personas soñando con él ----------------
  const V = buildVoid(1);
  V.figs.forEach((f) => { f.root.visible = false; });
  const beds = [];
  const r = rng(41);
  const spots = [[-2.6, -3.2], [0.6, -4.2], [3.0, -2.6], [-1.4, -7.4], [2.2, -8.6], [-3.6, -10.4], [0.9, -12.5], [4.2, -12.0], [-2.0, -14.8]];
  spots.forEach(([x, z], i) => { const b = makeSleeperBed(V.scene, i % 2 === 0, i); b.group.position.set(x, 0, z); b.group.rotation.y = (r() - 0.5) * 1.2; beds.push(b); });
  const VH = makeHatMan(); V.scene.add(VH.root); standPose(VH);
  const vSpot = new THREE.SpotLight(0xa8b6e0, 0, 14, 0.32, 0.6, 1.2); vSpot.position.set(0.4, 7, -6.5); vSpot.target = VH.root; V.scene.add(vSpot);
  const rim = new THREE.PointLight(0x8090c0, 0, 6, 1.5); V.scene.add(rim);

  // ---------------- el dormitorio ----------------
  const B = buildBedroom(); B.setMode('inside');
  const wardrobe = B.doorL.parent; wardrobe.rotation.y = PI; wardrobe.position.set(-0.05, 0, 0); // armario en la pared de enfrente, detrás de su cabeza
  const WFRONT = v3(-2.0, 1.2, 2.4);
  B.sitter.root.visible = false;
  const girlHead = B.sleeper.head;
  const gEyes = girlHead.children.find((c) => c.isGroup);
  const girlEyeM = gEyes.children[0].material; girlEyeM.color.set(0x040303);
  const girl = { head: girlHead }; addMouth(girl);
  const HM = makeHatMan(); B.scene.add(HM.root); standPose(HM);
  B.amb.intensity = 1.25;
  const ceilL = new THREE.PointLight(0x7f8fc0, 0, 5, 1.2); ceilL.position.set(-2.6, 2.45, -1.7); B.scene.add(ceilL);
  const wSpot = new THREE.SpotLight(0x8a9ac8, 0, 7, 0.5, 0.7, 1.2); wSpot.position.set(0.5, 2.6, 0.4); wSpot.target.position.copy(v3(-2.0, 1.1, 2.4)); B.scene.add(wSpot, wSpot.target);
  // la persona del armario
  const CL = makeFigure({ gown: 0xd6d2c6, skin: 0xd8cfc2, hair: 0x080605 }); eyeGlow(CL, 0.12, 'rgba(255,245,235,1)'); addMouth(CL);
  B.scene.add(CL.root); standPose(CL);
  const closetLight = new THREE.PointLight(0x9aa8d0, 0, 3, 2); closetLight.position.set(-2.0, 1.6, 2.0); B.scene.add(closetLight);
  // móvil con la pantalla encendida (sin textos legibles: barras borrosas y una foto oscura)
  const scrTex = canvasTex(240, 480, (g, w, h) => {
    g.fillStyle = '#0d1016'; g.fillRect(0, 0, w, h);
    const rr = rng(9);
    for (let k = 0; k < 3; k++) {
      const y0 = 30 + k * 150;
      g.fillStyle = '#1c2230'; g.fillRect(14, y0, w - 28, 130);
      g.fillStyle = '#05060a'; g.fillRect(24, y0 + 10, 90, 110);
      g.fillStyle = '#12151c'; g.beginPath(); g.ellipse(69, y0 + 52, 12, 14, 0, 0, PI * 2); g.fill();
      g.fillRect(52, y0 + 62, 34, 58); g.fillRect(46, y0 + 36, 46, 5); g.fillRect(58, y0 + 22, 22, 15);
      for (let l = 0; l < 5; l++) { g.fillStyle = `rgba(150,160,180,${0.35 + rr() * 0.3})`; g.fillRect(126, y0 + 16 + l * 20, 60 + rr() * 40, 7); }
    }
  });
  const phone = new THREE.Group(); B.scene.add(phone);
  const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.155, 0.01), M.std({ color: 0x0b0b0d, roughness: 0.3, metalness: 0.6 })); phone.add(pBody);
  const pScrM = new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false });
  const pScr = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.145), pScrM); pScr.position.z = 0.0055; phone.add(pScr);
  const pLight = new THREE.PointLight(0xb8c8ff, 0, 1.6, 2); pLight.position.z = 0.15; phone.add(pLight);

  function bedroom(t, o = {}) {
    B.dust.userData.update(t);
    B.sleeper.root.visible = true; B.bodyBump.visible = true; B.sitter.root.visible = false;
    girlEyeM.opacity = (o.eyes ?? 0) > 0.3 ? 1 : 0; setMouth(girl, o.mouth ?? 0);
    HM.root.visible = false; standPose(HM); HM.root.rotation.set(0, 0, 0);
    CL.root.visible = false; standPose(CL); setEyes(CL, 0); setMouth(CL, 0);
    B.doorL.rotation.y = 0; B.doorR.rotation.y = 0; closetLight.intensity = 0;
    phone.visible = false; pLight.intensity = 0; pScrM.color.setScalar(1);
    B.moon.intensity = 70 * (o.moon ?? 1); B.eyeM.opacity = 0; B.eyeGlow.material.opacity = 0; ceilL.intensity = o.ceil ?? 0; wSpot.intensity = o.ward ?? 4;
  }
  const hatAt = (x, z, ry, lean = 0) => { HM.root.visible = true; HM.root.position.set(x, 0, z); HM.root.rotation.set(0, ry, 0); HM.spine.rotation.x = lean; HM.neckG.rotation.x = lean * 0.6; };
  const headPos = (f) => { f.root.updateMatrixWorld(true); return f.head.getWorldPosition(v3(0, 0, 0)); };
  const PILLOW_EYE = v3(-2.62, 0.9, -2.0);          // sus ojos, tumbada
  const FOOT = [-0.45, -2.0, -PI / 2];                // al pie de la cama, mirándola
  const OVER = [-2.25, -1.0, PI];                      // a su lado, inclinado sobre ella

  const shots = [];
  const mk = (name, scene, start, end, fov, fn) => { const c = cam(fov); shots.push({ name, start, end, scene, camera: c, update: (t) => fn(t, c) }); };

  // ---------- GANCHO / MINIATURA: desde su almohada, él al pie de la cama ----------
  mk('hook', B.scene, -20, -19, 46, (th, c) => {
    bedroom(th, { moon: 1.9, eyes: 0 }); hatAt(-0.3, -1.68, -PI / 2 - 0.12, 0.12); HM.head.rotation.z = 0.12;
    const kick = pulse(th, 0.12, 6), push = th >= 0.12 ? 1 - Math.exp(-(th - 0.12) * 3) : 0;
    look(c, v3(-2.5 + 0.3 * push, 1.0, -2.0), v3(-0.3, 1.3, -1.68)); setFov(c, 62); shake(c, th, 0.02 * kick, 3);
    return { exposure: 2.25, ...NIGHT, flash: kick * 0.25, aberr: 1.5 + kick * 4 };
  });

  // ---------- 1-2. el sueño compartido ----------
  function voidBase(t, spot = 1) {
    V.dust.userData.update(t);
    HM.root.visible = false;
    VH.root.visible = true; VH.root.position.set(0.3, 0, -8.2); VH.root.rotation.set(0, 0, 0); standPose(VH);
    vSpot.intensity = 60 * spot; V.top.intensity = 30; V.hemi.intensity = 1.4;
  }
  mk('mundo', V.scene, 0, 3.6, 50, (t, c) => {
    voidBase(t);
    const k = ease(range(t, 0, 3.6));
    look(c, v3(lerp(-1.5, 0.2, k), lerp(5.5, 3.6, k), lerp(3.5, 1.5, k)), v3(0.2, 0.6, -8)); handheld(c, t, 0.01);
    return { exposure: 1.8, ...VOIDT, fadeIn: 1.0, fadeOut: 0.12 };
  });
  mk('gente', V.scene, 3.6, 7.6, 44, (t, c) => {
    voidBase(t);
    const k = ease(range(t, 3.6, 7.6));
    look(c, v3(lerp(3.2, 1.6, k), 1.0, lerp(-1.2, -3.2, k)), v3(lerp(-1.5, 0.3, k), 0.9, -8.2)); handheld(c, t, 0.008);
    return { exposure: 1.8, ...VOIDT, fadeIn: 0.1, fadeOut: 0.1 };
  });
  // ---------- 3. alto, con sombrero, sin cara ----------
  mk('alto', V.scene, 7.6, 8.62, 50, (t, c) => {
    voidBase(t); rim.intensity = 4; rim.position.set(0.3, 1.5, -9.2);
    const k = ease(range(t, 7.6, 8.62));
    look(c, v3(0.3, 0.25, -6.4), v3(0.3, lerp(0.8, 1.9, k), -8.2)); setFov(c, 50);
    const hit = pulse(t, T.tall, 7);
    return { exposure: 1.8, ...VOIDT, flash: hit * 0.15, aberr: hit * 2, fadeIn: 0.05 };
  });
  mk('sombrero', V.scene, 8.62, 10.15, 34, (t, c) => {
    voidBase(t); rim.intensity = 5; rim.position.set(-0.6, 2.6, -9.0);
    const hp = headPos(VH);
    const k = ease(range(t, 8.62, 10.15));
    look(c, v3(hp.x + lerp(0.9, 0.6, k), hp.y - 0.15, hp.z + lerp(1.2, 0.9, k)), v3(hp.x, hp.y + 0.12, hp.z)); handheld(c, t, 0.004);
    return { exposure: 1.9, ...VOIDT, fadeIn: 0.05 };
  });
  mk('sincara', V.scene, 10.15, 12.5, 30, (t, c) => {
    voidBase(t, 1.2); rim.intensity = 6; rim.position.set(0.3, 2.2, -9.3);
    const hp = headPos(VH);
    const k = ease(range(t, 10.15, 12.5));
    look(c, v3(hp.x, hp.y + 0.02, hp.z + lerp(1.6, 0.75, k)), v3(hp.x, hp.y + 0.04, hp.z));
    const hit = pulse(t, T.noface, 4); shake(c, t, 0.01 * hit, 2);
    return { exposure: 1.9, ...VOIDT, flash: hit * 0.25, aberr: 1 + hit * 4, glitch: hit * 0.4, fadeOut: 0.3 };
  });
  // ---------- 4. la chica ----------
  mk('chica', B.scene, 12.5, 14.85, 48, (t, c) => {
    bedroom(t);
    const k = ease(range(t, 12.5, 14.85));
    look(c, v3(lerp(1.4, 0.9, k), lerp(2.1, 1.9, k), lerp(0.6, 0.2, k)), v3(-2.0, 0.6, -2.0)); handheld(c, t, 0.005);
    return { exposure: 1.85, ...NIGHT, fadeIn: 0.4 };
  });
  mk('despierta', B.scene, 14.85, 17.25, 38, (t, c) => {
    bedroom(t, { eyes: smooth(range(t, T.wake, T.wake + 0.15)) * 0.9 });
    look(c, v3(-2.25, 1.32, -1.72), v3(-2.6, 0.8, -2.0));
    c.position.y += 0.004 * Math.sin(t * 2.2); shake(c, t, 0.004 * pulse(t, T.wake, 4), 2);
    return { exposure: 1.9, ...NIGHT, vig: 1.25, fadeIn: 0.05 };
  });
  // ---------- 5. ahí estaba: al pie de la cama ----------
  mk('ahi', B.scene, 17.25, 23.2, 50, (t, c) => {
    bedroom(t, { eyes: 0.9 });
    hatAt(-0.35, -1.7, -PI / 2 - 0.12, 0.05);
    HM.neckG.rotation.z = 0.18 * smooth(range(t, 21.5, 22.6));            // ladea la cabeza: «mirándola»
    const k = ease(range(t, 19.0, 23.2));
    look(c, v3(PILLOW_EYE.x + 0.3 * k, PILLOW_EYE.y, PILLOW_EYE.z), v3(-0.3, lerp(1.15, 1.45, k), -1.7)); setFov(c, lerp(60, 44, k));
    c.position.y += 0.003 * Math.sin(t * 2.4);
    const hit = pulse(t, T.there, 4);
    return { exposure: 1.9, ...NIGHT, flash: hit * 0.2, aberr: 0.5 + hit * 3, vig: 1.2, fadeIn: 0.05 };
  });
  // ---------- 6. cada noche, un poco más cerca (cámara de la habitación, visión nocturna) ----------
  const NIGHTS = [[-0.45, -2.0, -PI / 2, 0], [-0.75, -0.75, -PI * 0.75, 0.1], [-1.5, -0.95, PI, 0.2], [-2.2, -1.05, PI, 0.75]];
  mk('noches', B.scene, 23.2, 25.65, 64, (t, c) => {
    bedroom(t);
    let i = 0; T.nights.forEach((a, k) => { if (t >= a) i = k; });
    const [x, z, ry, lean] = NIGHTS[i]; hatAt(x, z, ry, lean);
    look(c, v3(1.5, 2.45, 1.3), v3(-1.6, 0.6, -1.7));
    const g = Math.max(...T.nights.slice(1).map((a) => pulse(t, a, 10)));
    return { exposure: 1.5, glitch: 0.5 * g };
  });
  // ---------- 7. buscó en internet ----------
  function reading(t) {
    bedroom(t, { moon: 0.55 });
    B.sleeper.root.visible = false; B.bodyBump.visible = false; B.sitter.root.visible = true;
    const S = B.sitter; S.armL.sh.rotation.set(-0.9, 0, -0.25); S.armR.sh.rotation.set(-0.9, 0, 0.25); S.armL.el.rotation.x = S.armR.el.rotation.x = -1.2;
    S.neckG.rotation.x = 0.45; S.spine.rotation.x = 0.1;
    const hp = headPos(S);
    phone.visible = true; phone.position.set(hp.x + 0.38, hp.y - 0.32, hp.z); phone.rotation.set(0, -PI / 2, 0); phone.rotateX(-0.55);
    pLight.intensity = 0.7;
    return hp;
  }
  mk('movil', B.scene, 25.65, 29.55, 40, (t, c) => {
    const hp = reading(t);
    const k = ease(range(t, 25.65, 29.55));
    look(c, v3(hp.x + lerp(1.35, 1.0, k), hp.y + 0.05, hp.z + lerp(0.55, 0.35, k)), v3(hp.x + 0.2, hp.y - 0.15, hp.z)); handheld(c, t, 0.005);
    return { exposure: 1.6, tint: [0.88, 0.95, 1.15], desat: 0.25, fadeIn: 0.1 };
  });
  mk('pantalla', B.scene, 29.55, 32.45, 30, (t, c) => {
    reading(t);
    scrTex.offset.y = -0.25 * range(t, 29.55, 32.45);
    phone.updateMatrixWorld(true); const pp = phone.getWorldPosition(v3(0, 0, 0));
    look(c, v3(pp.x - 0.18, pp.y + 0.22, pp.z + 0.08), pp); handheld(c, t, 0.003);
    return { exposure: 1.35, tint: [0.9, 0.95, 1.1], desat: 0.2, fadeIn: 0.06 };
  });
  // ---------- 8. nunca le hables · si te habla, no respondas ----------
  mk('advertencia', B.scene, 32.45, 37.95, 46, (t, c) => {
    reading(t);
    const off = t >= T.dark;
    if (off) { pLight.intensity = 0; pScrM.color.setScalar(0); }
    // detrás, en la penumbra junto al armario: él
    hatAt(-0.85, -2.72, -PI / 2 + 0.3, 0.05);
    const k = ease(range(t, 32.45, 37.95));
    look(c, v3(lerp(0.9, 0.5, k), 1.5, lerp(0.9, 0.4, k)), v3(lerp(-2.2, -1.4, k), 1.15, lerp(-2.0, -2.5, k))); setFov(c, 50); handheld(c, t, 0.006);
    const hit = pulse(t, T.dark, 5);
    return { exposure: off ? 1.7 : 1.8, ...NIGHT, flash: hit * 0.12, aberr: hit * 2, fadeOut: 0.3 };
  });
  // ---------- 9. esa noche, otra vez. paralizada ----------
  mk('paralizada', B.scene, 37.95, 40.84, 40, (t, c) => {
    bedroom(t, { eyes: 0.9 });
    const a = lerp(0, 0.35, range(t, 37.95, 40.84));
    look(c, v3(-2.6, lerp(1.9, 1.6, range(t, 37.95, 40.84)), -2.0), v3(-2.6, 0.78, -2.0)); c.rotation.z += a;
    return { exposure: 1.9, ...NIGHT, vig: 1.3, fadeIn: 0.3, aberr: 0.8 * range(t, 39.9, 40.8) };
  });
  // ---------- 10. ya no estaba al pie de la cama ----------
  mk('vacio', B.scene, 40.84, 44.0, 50, (t, c) => {
    bedroom(t, { eyes: 0.9 });
    look(c, v3(PILLOW_EYE.x + 0.1, PILLOW_EYE.y, PILLOW_EYE.z), v3(-0.3, 1.3, -2.0));
    c.rotation.y += 0.12 * smooth(range(t, 42.2, 43.5)) * Math.sin(t * 0.9);
    return { exposure: 1.9, ...NIGHT, vig: 1.25, fadeIn: 0.05 };
  });
  // ---------- 11. inclinado sobre ella ----------
  mk('inclinado', B.scene, 44.0, 45.95, 46, (t, c) => {
    bedroom(t, { eyes: 0.9, ceil: 2 });
    hatAt(...OVER, 0.95); HM.neckG.rotation.x = 0.55;
    look(c, v3(-0.75, 1.4, -0.15), v3(-2.35, 1.05, -1.6)); setFov(c, 50); handheld(c, t, 0.004);
    const hit = pulse(t, T.over, 4);
    return { exposure: 1.9, ...NIGHT, flash: hit * 0.25, aberr: 1 + hit * 4, glitch: hit * 0.3, fadeIn: 0.03 };
  });
  // POV: ella mira hacia arriba, él encima
  function povUp(t, c, d0, d1, a, b) {
    bedroom(t, { eyes: 0.9, ceil: 14 });
    hatAt(...OVER, 0.95); HM.neckG.rotation.x = 0.55;
    HM.spine.rotation.x += 0.03 * Math.sin(t * 2.3);   // respira
    const hp = headPos(HM);
    const k = ease(range(t, a, b));
    const eye = v3(-2.58, 0.92, -2.0);
    const pos = eye.clone().lerp(hp, lerp(d0, d1, k));
    look(c, pos, hp.clone().add(v3(0, 0.05, 0))); setFov(c, 66);
    return hp;
  }
  mk('aliento', B.scene, 45.95, 49.0, 52, (t, c) => {
    povUp(t, c, -0.15, 0.05, 45.95, 49.0);
    return { exposure: 2.0, ...NIGHT, vig: 1.35 };
  });
  mk('hablo', B.scene, 49.0, 51.95, 40, (t, c) => {
    povUp(t, c, 0.05, 0.25, 49.0, 51.95);
    const hit = pulse(t, T.spoke, 4); shake(c, t, 0.01 * hit, 5);
    return { exposure: 2.0, ...NIGHT, flash: hit * 0.2, aberr: 1 + hit * 4, glitch: hit * 0.35, vig: 1.35 };
  });
  mk('voz1', B.scene, 51.95, 56.85, 46, (t, c) => {
    povUp(t, c, -0.1, 0.1, 51.95, 56.85);
    HM.head.rotation.z = 0.15 * Math.sin(t * 0.8);
    return { exposure: 2.0, tint: [0.95, 0.9, 1.1], desat: 0.3, aberr: 0.6 + venv(t), vig: 1.35 };
  });
  // ---------- 12. ella responde ----------
  mk('responde', B.scene, 56.85, 62.75, 36, (t, c) => {
    bedroom(t, { eyes: 0.9, mouth: t > 61.0 && t < 61.8 ? venv(t) * 1.6 : 0 });
    hatAt(...OVER, 0.95); HM.neckG.rotation.x = 0.55;
    const k = ease(range(t, 56.85, 62.75));
    look(c, v3(-2.22, lerp(1.32, 1.18, k), lerp(-1.62, -1.75, k)), v3(-2.6, 0.82, -2.0));
    const hit = pulse(t, T.ask, 5);
    return { exposure: 1.95, ...NIGHT, vig: 1.3, aberr: hit * 2, fadeIn: 0.05 };
  });
  // ---------- 13. «vengo a protegerte...» : gira la cabeza hacia el armario ----------
  mk('voz2', B.scene, 62.75, T.closet, 44, (t, c) => {
    const hp = povUp(t, c, -0.1, 0.1, 62.75, T.closet);
    const turn = smooth(range(t, 64.6, 66.6));
    HM.neckG.rotation.y = 1.1 * turn;
    return { exposure: 2.0, tint: [0.95, 0.9, 1.1], desat: 0.3, aberr: 0.6 + venv(t), vig: 1.35 };
  });
  mk('armario', B.scene, T.closet, 69.0, 40, (t, c) => {
    bedroom(t, { eyes: 0.9, ward: 9 });
    hatAt(...OVER, 0.95); HM.neckG.rotation.set(0.55, 1.1, 0);
    const k = ease(range(t, T.closet, T.closet + 0.45));
    // barrido rápido hacia el armario
    const tgt = v3(-2.4, 1.15, -1.0).lerp(WFRONT, k);
    look(c, v3(-1.5, 1.25, -1.65), tgt); setFov(c, lerp(50, 34, ease(range(t, T.closet + 0.3, 69))));
    B.eyeM.opacity = 0.25 * smooth(range(t, 67.8, 68.6)); B.doorR.rotation.y = 0.04;
    const w = pulse(t, T.closet + 0.2, 6);
    return { exposure: 1.85, ...NIGHT, aberr: w * 3, vig: 1.3 };
  });
  // ---------- 14. detrás de ella, el armario se abre ----------
  function closet(t, open) {
    bedroom(t, { eyes: 0.9, ward: 8 });
    B.doorR.rotation.y = 1.25 * open; B.doorL.rotation.y = -0.15 * open;
    CL.root.visible = true; CL.root.position.set(-2.12, 0.08, 2.72); CL.root.rotation.set(0, PI + 0.15, 0);
    CL.neckG.rotation.set(0.25, 0, 0.12); setEyes(CL, smooth(range(t, 73.4, 73.9)));
    closetLight.intensity = 0.6 * open;
  }
  mk('detras', B.scene, 69.0, 72.45, 50, (t, c) => {
    closet(t, 0.04 + 0.1 * smooth(range(t, T.creak, 72.45)));
    look(c, v3(-2.78, 1.42, -2.82), v3(-2.15, 1.0, 2.4)); handheld(c, t, 0.004);
    return { exposure: 1.95, ...NIGHT, vig: 1.3, fadeIn: 0.05 };
  });
  mk('abre', B.scene, 72.45, T.out, 38, (t, c) => {
    closet(t, 0.14 + 0.86 * smooth(range(t, T.open, T.out)));
    const k = ease(range(t, 72.45, T.out));
    look(c, v3(-2.7, 1.35, lerp(-2.4, -1.4, k)), v3(-2.05, 1.3, 2.5));
    return { exposure: 1.95, ...NIGHT, vig: 1.3, aberr: 0.5 + range(t, 73.4, 74.3) };
  });
  // ---------- 15. sale del armario y se abalanza ----------
  mk('susto', B.scene, T.out, 76.0, 44, (t, c) => {
    closet(t, 1);
    const k = ease(range(t, T.out, T.lunge + 0.35));
    const p = v3(-2.12, 0.08, 2.72).lerp(v3(-2.45, 0.08, -0.5), k);
    CL.root.position.copy(p); setEyes(CL, 1); setMouth(CL, smooth(range(t, T.lunge - 0.1, T.lunge + 0.1)));
    CL.spine.rotation.x = 0.35 * k; CL.neckG.rotation.set(0.2 - 0.3 * k, 0, 0.12);
    CL.armL.sh.rotation.x = CL.armR.sh.rotation.x = -1.3 * k;
    const cp = v3(-2.6, 1.2, -1.75);
    look(c, cp, headPos(CL)); shake(c, t, 0.02 + 0.03 * pulse(t, T.lunge, 4), 11);
    const hit = pulse(t, T.lunge, 6);
    return { exposure: 2.1, tint: [1.2, 0.85, 0.85], desat: 0.25, flash: hit * 0.4, aberr: 2 + hit * 4, glitch: 0.2 + hit * 0.5, hardEnd: T.end };
  });

  return shots.sort((a, b) => a.start - b.start);
}
