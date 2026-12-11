// Tiempos (en segundos de la narración) sacados de las pausas del audio.
// [inicio, fin, texto, tipo]
export const SUBS = [
  [0.30, 2.24, 'Esta historia no tiene lugar.'],
  [3.16, 3.81, 'Porque el lugar'],
  [4.67, 5.41, 'es el problema.'],
  [6.88, 8.71, 'Le pasó a un chico que trabajaba hasta tarde.'],
  [9.63, 11.95, 'Una noche cruzó un pasillo de su oficina,'],
  [12.10, 14.00, 'uno que había cruzado mil veces.'],
  [14.69, 15.56, 'Y al girar la esquina...'],
  [16.40, 17.75, 'la esquina no terminaba.', 'reveal'],
  [18.92, 20.16, 'Las paredes eran amarillas.'],
  [20.70, 21.97, 'La alfombra olía a humedad.'],
  [22.64, 23.91, 'Y las luces zumbaban,'],
  [24.17, 24.75, 'sin parar,'],
  [25.49, 27.82, 'como si llevaran años encendidas'],
  [28.64, 29.18, 'esperándolo.', 'reveal'],
  [30.48, 31.50, 'Caminó durante horas.'],
  [32.26, 33.25, 'Habitaciones vacías,'],
  [33.87, 34.64, 'una tras otra.'],
  [35.46, 36.16, 'Ni ventanas.'],
  [36.58, 37.23, 'Ni puertas.'],
  [38.12, 39.22, 'Solo ese zumbido.'],
  [40.46, 41.53, 'Hasta que escuchó pasos.'],
  [42.64, 43.28, 'No eran suyos.', 'reveal'],
  [44.12, 45.04, 'Caminaban a su ritmo.'],
  [45.94, 46.60, 'Cuando él paraba,'],
  [47.39, 47.66, 'paraban.', 'reveal'],
  [48.59, 49.31, 'Cuando él corría...'],
  [50.14, 50.47, 'corrían.', 'reveal'],
  [51.61, 52.22, 'Y entonces,'],
  [52.46, 53.73, 'al fondo de un pasillo,'],
  [54.18, 55.00, 'vio una puerta.'],
  [55.97, 56.31, 'Ponía:'],
  [56.57, 57.05, 'SALIDA.', 'reveal'],
  [57.98, 59.32, 'La abrió con las manos temblando...'],
  [60.27, 61.12, 'y era su habitación.'],
  [62.20, 62.75, 'Su cama.'],
  [63.93, 64.40, 'Y en la cama'],
  [65.10, 66.11, 'había alguien durmiendo.'],
  [67.31, 67.64, 'Era él.', 'big'],
  [68.82, 71.75, 'La cosa que dormía en su cama abrió los ojos y le dijo,'],
  [72.19, 73.05, 'con su propia voz:'],
  [74.19, 75.09, 'Por fin has salido.', 'reveal'],
  [76.24, 77.37, 'Llevo años esperando', 'reveal'],
  [78.32, 79.39, 'a que volvieras a entrar.', 'reveal'],
];

// Momentos clave (tiempo de historia)
export const T = {
  corner: 16.40,      // la esquina no termina
  lightsOn: 28.64,    // "esperándolo": las luces se encienden hacia él
  steps: 40.46,       // empiezan los pasos ajenos
  stop1: 47.39,       // "paraban"
  run: 48.59,         // carrera
  door: 54.18,        // ve la puerta
  sign: 56.57,        // SALIDA
  open: 59.0,         // la puerta se abre
  room: 60.27,
  him: 67.31,         // "Era él"
  eyes: 70.55,        // abre los ojos
  voice: 74.19,       // habla con su voz
  slam: 79.55,        // portazo final
};
// Pasos del protagonista (andando) y pasos del "otro"
export const FPS = 30;
export const DURATION = 82.0;

// Tramos en los que el protagonista camina/corre: [inicio, fin, pasos por segundo]
// (las escenas y el audio usan los mismos datos para que los pasos cuadren)
export const WALK = {
  office: [9.4, 16.3, 1.9],
  carpet: [20.6, 22.5, 1.8],
  hours: [30.2, 35.2, 1.8],
  steps: [40.0, 46.3, 1.7],
  run: [48.5, 51.5, 3.2],
  door: [51.5, 55.6, 1.3],
};
