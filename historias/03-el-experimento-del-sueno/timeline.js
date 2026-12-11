// «El experimento del sueño» — tiempos de la narración (s), sacados de las pausas del audio.
// [inicio, fin, texto, tipo]
export const FPS = 30;
export const SUBS = [
  [0.28, 2.88, 'Te voy a contar el experimento del que nadie habla.'],
  [3.68, 4.71, 'Y si lo escuchas entero,'],
  [5.51, 6.93, 'esta noche te va a costar dormir.', 'reveal'],
  [8.64, 11.02, 'Encerraron a cinco personas en una habitación.'],
  [12.02, 13.49, 'Les dijeron que no podían dormir.'],
  [14.17, 15.25, 'Quince días.'],
  [16.05, 16.47, 'A cambio,'],
  [17.14, 18.02, 'saldrían libres.'],
  [19.18, 22.21, 'Los primeros días hablaban entre ellos.'],
  [23.06, 23.77, 'Se reían.'],
  [24.23, 25.99, 'Al quinto día empezaron a confesar cosas.'],
  [26.73, 28.37, 'Cosas horribles que habían hecho.', 'reveal'],
  [29.48, 29.95, 'Al noveno,'],
  [30.55, 32.85, 'uno se pasó horas hablando solo junto al cristal...'],
  [33.58, 34.22, 'hasta que la voz se le rompió'],
  [34.22, 34.87, 'y solo le quedó un susurro.'],
  [35.69, 37.11, 'Al día catorce,'],
  [38.31, 40.58, 'los científicos abrieron la puerta.'],
  [41.78, 42.31, 'Y los cinco'],
  [42.78, 43.98, 'se pusieron de rodillas,'],
  [44.62, 44.92, 'llorando,'],
  [46.01, 48.00, 'suplicando que no los sacaran.'],
  [48.92, 50.04, 'Que no los dejaran dormir.'],
  [50.94, 51.81, 'Porque en los sueños,'],
  [52.12, 52.59, 'decían,'],
  [53.40, 54.60, 'ya los estaban esperando.', 'reveal'],
  [55.81, 57.36, 'Uno de ellos miró a la cámara,'],
  [57.89, 58.29, 'directo,'],
  [59.04, 59.37, 'y dijo:'],
  [60.55, 61.32, '"Cuando duermes,', 'reveal'],
  [61.95, 63.69, 'nosotros también podemos verte.', 'reveal'],
  [64.78, 66.34, 'Llevamos mucho tiempo', 'reveal'],
  [67.04, 67.91, 'mirándote dormir."', 'reveal'],
  [69.04, 69.49, 'Esa noche,'],
  [70.06, 71.53, 'el último científico se acostó...'],
  [72.63, 73.05, 'y escuchó,'],
  [73.95, 75.68, 'desde dentro de su propia almohada,'],
  [76.61, 77.08, 'una voz:'],
  [78.40, 79.26, 'YA ESTÁS SOÑANDO.', 'big'],
];
// Momentos clave (los mismos números en audio.py)
export const T = {
  slam: 11.1,        // se cierra la puerta del encierro
  laugh: 23.06,      // se reían
  horrible: 26.73,
  whisper: 33.58,
  open: 38.4,        // los científicos abren la puerta
  kneel: 42.8,
  dream: 50.9,       // el vacío de los sueños
  waiting: 53.4,     // aparecen los que esperan
  look: 55.9,        // gira la cabeza hacia la cámara
  zoom: 57.9,
  quote: 60.55,
  lampOff: 71.4,
  pillow: 73.95,
  voice: 78.40,
  scare: 79.35,
  end: 80.45,
};
