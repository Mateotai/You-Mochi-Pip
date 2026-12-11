// Subtítulos: [inicio, fin, texto, tipo] en segundos de la narración (SIN contar el gancho).
// Sácalos con:  python3 motor/herramientas/alinear.py <slug>   -> out/subs.auto.js
// Tipos: (normal) | 'reveal' (rojo, tiembla) | 'title' (amarillo) | 'big' (enorme, rojo) | 'knock' («TOC» gigante)
export const FPS = 30;
export const SUBS = [
  [0.30, 2.20, 'Esto es una plantilla de ejemplo.'],
  [2.60, 4.80, 'Al fondo del pasillo hay alguien.'],
  [5.20, 6.40, 'Cada vez más cerca.', 'reveal'],
  [7.00, 7.50, 'TOC.', 'knock'],
  [8.00, 8.50, 'TOC.', 'knock'],
  [10.20, 13.80, 'La cámara de seguridad lo grabó todo.'],
  [15.00, 16.20, 'Y entonces...'],
  [17.40, 18.40, 'ERA ÉL.', 'big'],
];
// Momentos clave compartidos por escenas y audio (mismos números en audio.py)
export const T = { knocks: [7.0, 8.0], scare: 17.4 };
