// Plantilla de planos. Cada plano: { name, start, end, scene, camera, update(t) -> parámetros de imagen }
//   t = segundos de la narración. Parámetros: exposure, tint[r,g,b], desat, vig, aberr, flash, glitch,
//   fadeIn, fadeOut, hardEnd, grain.  El plano 'hook' (start negativo) es el gancho / miniatura.
import * as THREE from 'three';
import { clamp, lerp, smooth, ease, range, v3, flicker, makeFigure } from '/motor/src/builders.js';
import { cam, look, shake, handheld, setFov, pulse, setEyes, eyeGlow, standPose, blobShadow, buildCorridor } from '/motor/src/kit.js';
import { T } from './timeline.js';

export function buildAllShots() {
  const C = buildCorridor();
  // el maniquí del fondo del pasillo
  const fig = makeFigure({ gown: 0x1b1a18, skin: 0xbfae9e, hair: 0x0c0a08 });
  eyeGlow(fig, 0.13, 'rgba(255,240,230,1)');
  C.scene.add(fig.root); standPose(fig);
  const sh = blobShadow(C.scene);
  const place = (z) => { fig.root.position.set(0, 0, z); fig.root.rotation.y = 0; sh.position.set(0, 0.006, z); };
  const lights = (t, k = 1) => C.bulbs.forEach(({ b, l }, i) => {
    const f = k * (i === 1 ? clamp(flicker(t, 5, 1.4), 0, 1.1) : 1);
    l.intensity = 2.6 * f; b.glassM.color.setScalar(f); b.glow.material.opacity = 0.5 * f;
  });
  const WARM = { tint: [1.05, 0.95, 0.82], desat: 0.35 };
  const shots = [];
  const mk = (name, start, end, fov, fn) => { const c = cam(fov); shots.push({ name, start, end, scene: C.scene, camera: c, update: (t) => fn(t, c) }); };

  // GANCHO: primer fotograma = miniatura. Figura clara + ojos brillando + texto de historia.json.
  mk('hook', -20, -19, 38, (th, c) => {
    lights(1); place(-10); setEyes(fig, 1);
    const kick = pulse(th, 0.12, 6);
    look(c, v3(0.15, 1.5, -4.5 - 0.8 * smooth(th / 1.3)), v3(0, 1.45, -10)); shake(c, th, 0.03 * kick, 2);
    return { exposure: 1.7, ...WARM, flash: kick * 0.25, aberr: 1.5 + kick * 4 };
  });
  // 1) avance lento por el pasillo
  mk('pasillo', 0, 5.0, 50, (t, c) => {
    lights(t); place(-13); setEyes(fig, 0.3);
    look(c, v3(0.1, 1.55, lerp(1.4, -1.5, ease(t / 5))), v3(0, 1.4, -14)); handheld(c, t, 0.01);
    return { exposure: 1.5, ...WARM, fadeIn: 0.8, fadeOut: 0.1 };
  });
  // 2) cada corte, la figura está más cerca
  mk('cerca', 5.0, 6.8, 46, (t, c) => {
    lights(t); place(t < 5.9 ? -7 : -4); setEyes(fig, 0.8);
    look(c, v3(0, 1.55, -0.5), v3(0, 1.45, -6)); handheld(c, t, 0.006);
    const hit = pulse(t, 5.9, 8);
    return { exposure: 1.5, ...WARM, flash: hit * 0.3, aberr: hit * 4 };
  });
  // 3) golpes: la cámara tiembla con cada TOC y la luz parpadea
  mk('golpes', 6.8, 10.0, 44, (t, c) => {
    let k = 0; for (const a of T.knocks) k += pulse(t, a, 9);
    lights(t, 1 - 0.7 * k); place(-4); setEyes(fig, 1);
    look(c, v3(0.3, 1.5, -1.0), v3(0, 1.45, -4)); shake(c, t, 0.05 * k, 4);
    return { exposure: 1.4, ...WARM, flash: k * 0.15, aberr: k * 3, fadeOut: 0.1 };
  });
  // 4) cámara de seguridad (visión nocturna por historia.json), plano fijo cenital
  mk('camara', 10.0, 14.5, 70, (t, c) => {
    lights(t, 0.25); place(lerp(-4, -2, range(t, 10, 14.5))); setEyes(fig, 1);
    look(c, v3(0.9, 2.55, 0.8), v3(0, 0.8, -4));
    return { exposure: 1.2 };
  });
  // 5) silencio antes del susto, luego la cara se abalanza
  mk('susto', 14.5, 20.0, 46, (t, c) => {
    const on = t < T.scare ? 0.15 : 1.2;
    lights(t, on); place(-1.6); setEyes(fig, 1);
    const k = ease(range(t, T.scare, T.scare + 0.35));
    look(c, v3(0, 1.5, lerp(0.8, -0.95, k)), v3(0, 1.55, -1.6)); setFov(c, lerp(46, 60, k));
    const hit = pulse(t, T.scare, 5); shake(c, t, 0.04 * hit, 9);
    return { exposure: 1.4 + hit, tint: [1.2, 0.85, 0.8], desat: 0.2, flash: hit * 0.4, aberr: 1 + hit * 5, glitch: hit * 0.6, fadeIn: 0.1, hardEnd: 19.2 };
  });
  return shots;
}
