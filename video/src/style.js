// Estilo visual, elegido por la URL: ?style=<clave>&label=<n>
const q = new URLSearchParams(location.search);
export const STYLE = q.get('style') || 'maniqui';
export const LABEL = q.get('label');

// mode = rama del postproceso; face = tipo de cara; fps = animación a saltos (stop-motion)
export const STYLES = {
  maniqui: { name: 'MANIQUÍ', mode: 0, face: 'none' },
  siluetas: { name: 'SILUETAS', mode: 1, face: 'none' },
  retro: { name: 'RETRO PS1', mode: 2, face: 'painted' },
  plastilina: { name: 'PLASTILINA', mode: 3, face: 'clay', fps: 12 },
  anime: { name: 'ANIME', mode: 4, face: 'anime', toon: true, edges: true },
  manga: { name: 'MANGA B/N', mode: 5, face: 'anime', edges: true },
  vision: { name: 'VISIÓN NOCTURNA', mode: 6, face: 'none', eyeshine: true },
  papel: { name: 'PAPEL RECORTADO', mode: 7, face: 'clay', toon: true, edges: true, fps: 8 },
};
export const CFG = STYLES[STYLE] || STYLES.maniqui;
