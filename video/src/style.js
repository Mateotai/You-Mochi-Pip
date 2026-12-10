// Estilo visual, elegido por la URL: ?style=maniqui | siluetas | retro | plastilina
const q = new URLSearchParams(location.search);
export const STYLE = q.get('style') || 'maniqui';
export const LABEL = q.get('label');

export const STYLES = {
  maniqui: { name: 'MANIQUÍ', mode: 0 },
  siluetas: { name: 'SILUETAS', mode: 1 },
  retro: { name: 'RETRO PS1', mode: 2 },
  plastilina: { name: 'PLASTILINA', mode: 3 },
};
export const CFG = STYLES[STYLE] || STYLES.maniqui;
