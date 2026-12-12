# Recursos del canal (catálogo para montar historias rápido)

## Escenarios listos (`motor/src/kit.js`)
| Función | Qué es | Usado en |
|---|---|---|
| `buildCorridor()` | Pasillo de edificio viejo: 4 puertas con vecinos-maniquí que se asoman (`doors[i].fig`, `.pivot`, `.warm`), 3 bombillas (`bulbs[i].l/.b`), polvo | 01, plantilla |
| `buildBedroom()` | Dormitorio de noche: pared que se abomba con los golpes (`bulge(k)`, `updateBurst`), luna por la ventana, durmiente, reloj, móvil, armario (`doorL/doorR`, ojos en la oscuridad), modo «vacío» (`setMode('void')`) | 01 |
| `buildOffice()` | Oficina de noche: pantallas, fluorescentes, trabajador sentado y caminante, pasillo con esquina hacia luz amarilla | 02 |
| `buildMaze()` | Salas amarillas infinitas: paneles de luz que zumban/parpadean (`apply()`), protagonista y «el otro», puerta con letrero SALIDA, mano en el picaporte | 02 |
| `buildRoom()` | Habitación con la cama y el doble durmiente (boca que se mueve con la voz: `mouth` + `venv(t)`), puerta | 02 |
| `buildLab()` | Laboratorio de aislamiento: sala de azulejos con 5 catres, mesa y sillas (`seats`), cristal de observación con huellas (`handsM`) y vaho (`fogM`), sala de científicos con monitores, puerta de acero (`hinge`, `doorLight`) a un pasillo blanco, cámara de vigilancia (`CAMPOS`, `ledM`), marcas de días en la pared (`setDays(n)`), 5 sujetos (`subjects`, con boca) y 3 científicos (`scientists`); `lights(nivel, t, parpadeo)`, `reset()` | 03 |
| `buildVoid()` | El vacío de los sueños: niebla azul oscura, suelo mojado y filas de siluetas negras con ojos rojos (`figs`) | 03 |
| `makeSleeperBed(scene)` | Cama con alguien durmiendo, para montajes («miles de personas soñando») | 04 |
| Historia 05 (`scenes.js`) | Casa con pared de ladrillo (ladrillo suelto + diente que brilla), cocina con tabla que se levanta, río de noche con salpicadura, fachada de escuela, **aula** con pupitres, pizarra y **cuarto de limpieza** (puerta con cerradura, luz y sombra de pies por debajo). Objetos: `makeKey`, `makeTooth`, `makeLetter(letterTex)` (papel de colegio con margen rojo y letra ilegible), `makeTorch` (linterna con haz visible), `ghostify` (figura fantasma), `addSmile`, `addGapMouth` (boca con un diente que falta). Cópialos si los necesitas | 05 |
| Historia 08 (`scenes.js`) | **Faro en una roca** con mar animado (olas, marea, tormenta con lluvia, relámpagos y una ola que rompe por encima del fanal), haz giratorio que se enciende y apaga, casa del farero, muelle y barcazas con farol. **Cocina** con tres platos, reloj parado, puerta con dos cerrojos y luz bajo la puerta con la sombra de unos pies. **Sala de la lámpara**: lente, escritorio, **bitácora** con letra ilegible y renglones de tinta húmeda que se escriben (`lineA/lineB`), página que pasa, estantería llena de bitácoras iguales, reloj de pulsera con corona que gira y mano que escribe. Dormitorio de literas. Cópialos si los necesitas | 08 |
| `makeRoom({w,d,h,...})` | Caja de habitación genérica para construir escenarios nuevos | — |

## Personajes (maniquíes, `builders.js`)
- `makeFigure({gown, skin, hair, male, pants, shadow})` → `{root, hips, spine, neckG, head, eyes, eyeM, armL, armR, legL, legR}`.
  `male:true` pelo corto + pantalón; `shadow:true` figura negra (la sombra / el otro).
- `makeHatMan()` el hombre del sombrero: sombra negra pura (alto, abrigo largo, sombrero, sin cara). Se lee como silueta: ponlo delante de algo iluminado (ventana con luna, techo con `PointLight`, niebla clara).
- `makeHero(scene)` protagonista masculino; `eyeGlow(fig, 0.13)` + `setEyes(fig, 0..1)` ojos que brillan;
  `blobShadow(scene)` sombra de contacto; `addMouth(fig)` + `setMouth(fig, venv(t))` boca que habla con tu voz.
- Poses: `kneelPose(f, suplica)` (de rodillas, manos juntas), `seatPose(f)` (sentado en silla/catre), `standPose`, `walkPose(f, fase, amp, run)`, `poseSitting`, `poseHoldingBox`; `gait(t, [t0,t1,pasos/s], zancada)`
  sincroniza la caminata con los pasos del audio (mismos datos en `timeline.js` WALK y `audio.py`).
- Objetos: `makeBulb`, `makeClock`, `makePhone`, `makeDust`, `box`, `rbox`. Texturas: papel pintado, madera,
  yeso, hormigón, cartón, moqueta, techo de placas, paneles de luz.

## Cámara y luz (`kit.js`)
`cam(fov)`, `look(c, pos, objetivo)`, `handheld(c, t, amp)` (cámara en mano), `shake(c, t, amp)` (golpe),
`setFov`, `pulse(t, en, caída)` (pico que decae: para golpes), `flicker(t, semilla, cant)` (parpadeo de luz),
`venv(t)` (volumen de la voz en ese instante: bocas, luces que laten con la voz).

Parámetros de imagen que devuelve cada plano: `exposure, tint[r,g,b], desat, vig, aberr, flash, glitch
(rasgado VHS), grain, fadeIn, fadeOut, hardEnd (negro de golpe)`.

## Sonidos (`motor/sfx.py`, todo sintetizado)
`knock(fuerza)` TOC en la pared · `boom(seg)` impacto grave · `riser(seg)` subida de tensión ·
`sting(seg)` acorde disonante · `screech(seg)` chillido · `whoosh(seg)` barrido de corte ·
`heartbeat()` latido · `step('carpet'|'hard'|'heavy'|'run')` pasos · `steps_of((t0,t1,ritmo))` serie de pasos ·
`creak(seg)` puerta que cruje · `rattle(seg)` picaporte · `slam()` portazo · `clunk()` relé de luz ·
`zap(seg)` chispazo · `tick()` reloj · `drone(N)` dron grave · `buzz_tone(N)` zumbido de fluorescente ·
`room_tone()` aire de habitación · `pitch_shift(voz, 0.8)` voz grave/doblada · `reverb`, `filt`, `env`, `place`.
Mezcla: `finish(V, amb, fx, hook=gancho)` → aparta el fondo cuando hablas, añade el gancho delante, limita y
mide la claridad (≥ 12 dB).

## Sustos que funcionan (combina imagen + sonido en el mismo segundo)
1. **TOC TOC**: subtítulo `'knock'`, `knock()` fuerte, la pared se abomba, la cámara tiembla, la luz cae.
2. **Silencio → susto**: el ambiente baja a 0 ~0.6 s antes; luego `boom + screech/sting`, `flash`, `glitch`.
3. **Cada corte, más cerca**: la figura aparece más próxima en cada plano, con `whoosh` en el corte.
4. **Ojos en la oscuridad**: `setEyes(fig, 1)` en el armario, al fondo del pasillo, en la cama.
5. **Apagón y luz**: `clunk()` + luces a 0; al volver, la figura ya está ahí.
6. **Pasos que no son tuyos**: `steps_of` desfasados del protagonista; se paran cuando él se para.
7. **Grabación**: tramo en visión nocturna con REC y siseo; glitch VHS cuando pasa lo imposible.
8. **La puerta**: `rattle` del picaporte, `creak` al abrir, `slam` al cerrar.
9. **Voz doblada**: `pitch_shift(V_tramo, 0.8)` mezclado bajo la frase de la criatura.
10. **La cabeza que gira**: un personaje gira la cabeza de forma imposible hacia la cámara de vigilancia (crujido + visión nocturna); luego todos lo hacen a la vez.
11. **La cara en la almohada / en la tela**: un relieve con cuencas oscuras que asoma junto al protagonista; pupilas rojas al hablar.
12. **Más cerca cada noche**: cámara de la habitación en visión nocturna, un corte por noche y la figura cada vez más cerca de la cama (zap + golpe en cada corte).
13. **Desde su almohada**: punto de vista de la víctima paralizada; la silueta inclinada encima, recortada contra el techo; su voz doblada grave.
14. **La hoja por debajo de la puerta**: luz bajo la puerta, la sombra de unos pies y un papel que sale despacio (roce de papel).
15. **El ojo de la cerradura**: el agujero se enciende cuando habla «la otra voz».
16. **Recuerdo**: tinte sepia, glitch al entrar y salir, caja de música desafinada de fondo.
17. **Final**: la cara se abalanza a cámara + `screech` + `boom` + negro seco (`hardEnd`) + subtítulo `'big'`.
