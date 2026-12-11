import * as THREE from 'three';
import {
  rng, clamp, lerp, smooth, ease, range, v3, noise1, flicker, M, walkPose, poseSitting,
} from '/motor/src/builders.js';
import {
  PI, cam, look, shake, handheld, setFov, pulse, gait, setEyes, standPose, venv,
  buildMaze, buildOffice, buildRoom,
} from '/motor/src/kit.js';
import { T, WALK, FPS } from './timeline.js';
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
