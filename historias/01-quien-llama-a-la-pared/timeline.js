// Línea de tiempo de la narración (segundos), alineada con las pausas detectadas en el audio.
export const SUBS = [
  [0.00, 1.24, 'Acércate.'],
  [1.87, 3.97, 'Esto no se lo cuento a cualquiera.'],
  [4.77, 8.72, 'Hace unos años, una mujer se mudó a un piso viejo,'],
  [9.08, 12.07, 'en el último piso de un edificio de Gijón.'],
  [13.25, 13.92, 'Todo normal...'],
  [15.17, 16.40, 'salvo una cosa.'],
  [17.33, 18.32, 'Cada noche,'],
  [18.79, 20.22, 'a las tres y diez,'],
  [21.01, 24.68, 'oía tres golpes suaves en la pared del dormitorio.'],
  [26.17, 26.68, 'TOC.', 'knock'],
  [27.74, 28.22, 'TOC.', 'knock'],
  [29.20, 29.67, 'TOC.', 'knock'],
  [30.89, 32.79, 'Preguntó a los vecinos.'],
  [33.22, 35.84, 'Y todos le dijeron lo mismo, muy serios:'],
  [37.11, 40.10, '"Ese piso lleva años sin pared compartida.'],
  [40.67, 41.60, 'Al otro lado,'],
  [42.02, 42.89, 'no hay nada."'],
  [44.48, 46.26, 'Una noche no aguantó más.'],
  [46.77, 48.07, 'Esperó despierta,'],
  [48.55, 49.64, 'con el móvil grabando.'],
  [50.23, 51.73, 'A las tres y diez...'],
  [52.31, 53.21, 'los golpes.'],
  [54.29, 54.60, 'TOC.', 'knock'],
  [55.54, 55.85, 'TOC.', 'knock'],
  [56.87, 57.18, 'TOC.', 'knock'],
  [57.99, 60.26, 'Por la mañana escuchó la grabación.'],
  [60.96, 61.97, 'Y entre los golpes,'],
  [62.97, 63.67, 'muy bajito,'],
  [64.49, 65.52, 'se oía una voz.'],
  [67.12, 67.64, 'Una voz...'],
  [68.38, 69.33, 'que decía su nombre.'],
  [70.46, 72.19, 'Pero lo peor no fue eso.'],
  [72.79, 74.27, 'Lo peor fue que la voz...'],
  [75.26, 75.89, 'era la suya.', 'reveal'],
  [77.13, 78.44, 'Y esa noche,'],
  [79.30, 80.35, 'a las tres y diez...'],
  [81.32, 82.25, 'los golpes llegaron'],
  [82.96, 84.72, 'desde dentro del armario.', 'reveal'],
];

// Golpes (en la voz y los tres finales, que se añaden como efecto de sonido).
export const KNOCKS_1 = [26.17, 27.74, 29.20];
export const KNOCKS_2 = [54.29, 55.54, 56.87];
export const KNOCKS_3 = [85.45, 86.05, 86.65];
export const ALL_KNOCKS = [...KNOCKS_1, ...KNOCKS_2, ...KNOCKS_3];

export const FPS = 30;
export const DURATION = 89.0;
