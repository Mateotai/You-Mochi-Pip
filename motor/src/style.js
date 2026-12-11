// Estilo visual del canal: MANIQUÍ (por defecto). «vision» = todo el vídeo en visión nocturna.
// Para un tramo concreto en visión nocturna usa "vision_nocturna" en historia.json.
const q = new URLSearchParams(location.search);
export const STYLES = {
  maniqui: { name: 'MANIQUÍ', mode: 0, face: 'none' },
  vision: { name: 'VISIÓN NOCTURNA', mode: 6, face: 'none', eyeshine: true },
};
export const STYLE = STYLES[q.get('style')] ? q.get('style') : 'maniqui';
export const CFG = STYLES[STYLE];
