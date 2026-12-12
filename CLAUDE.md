# Canal de shorts de terror y misterio — instrucciones para Claude

Responde SIEMPRE en español. El usuario narra historias de miedo y misterio con su voz (nota de voz de
WhatsApp, `.opus`) y pega la transcripción. Tú devuelves el **short vertical terminado** (1080×1920, 30 fps):
escenas 3D estilo maniquí, subtítulos sincronizados, gancho/miniatura en el primer fotograma y efectos que
asusten. Después le das **título, descripción y etiquetas en tres bloques de código separados** para copiar.

## Reglas que no se rompen
1. **Privacidad**: la voz del usuario NUNCA se sube al repo. Ni `audio.*`, ni `.opus/.wav/.mp3`, ni ningún
   `.mp4` (contiene su voz). El `.gitignore` ya lo bloquea; comprueba `git status` antes de cada commit.
   El vídeo se entrega con SendUserFile (ruta absoluta), no por git.
2. **La línea «Título: …» de la transcripción NO se narra**: no va en los subtítulos ni cuenta para el
   alineado (alinear.py ya la quita). Si un subtítulo no coincide con lo que se oye, el vídeo está mal.
3. **Sin datos en pantalla**: nada de rótulos con fechas, cifras, nombres de lugares, etc. Solo los
   subtítulos (lo que se dice) y el texto del gancho.
4. **La voz manda**: efectos y ambiente nunca tapan la narración. `finish()` imprime la *claridad de la
   voz*; tiene que salir **≥ 12 dB**. Usa los niveles estándar (`amb_g=0.3, fx_g=0.36`).
5. No inventes una red nueva ni pidas permisos de red: no hay transcripción automática (Hugging Face está
   bloqueado). Los tiempos salen de los silencios del audio + el texto del usuario.
6. Nada de recrear juegos/películas concretas ni nombrarlos (p. ej. las «salas amarillas» son un estilo
   genérico; no uses nombres de franquicias).
7. Trabaja y sube solo a la rama indicada por la sesión. Commit + push al terminar (sin audio ni mp4).

## Flujo de cada vídeo (≈ 1 h de render para 80 s)
```bash
cd motor && npm install && cd ..        # solo la primera vez en una sesión nueva (three + fuentes)
# 1. Crear la historia (copia la plantilla, guarda el audio, alinea el texto)
motor/herramientas/nueva.sh 03-nombre-corto /ruta/al/audio.opus /ruta/texto.txt
# 2. Revisar la tabla de alineado; copiar out/subs.auto.js a timeline.js y marcar tipos (reveal/knock/big)
#    y COMPROBAR LA SINCRONÍA antes de escribir planos (los planos se cortan con estos tiempos):
python3 motor/herramientas/sincro.py 03-nombre-corto        # 0 subtítulos fuera de ±0.35 s
python3 motor/herramientas/sincro.py 03-nombre-corto --fix  # -> out/timeline.sincro.js (revisar y copiar)
# 3. Editar historia.json (gancho, visión nocturna), scenes.js (planos) y audio.py (efectos)
# 4. Previas rápidas y hoja de contactos
node motor/render.js 03-nombre-corto --preview-hook 0,0.6
node motor/render.js 03-nombre-corto --preview 2,10,25,40,60
motor/herramientas/hoja.sh 03-nombre-corto            # -> historias/<slug>/out/hoja.jpg (mírala con Read)
python3 historias/03-nombre-corto/audio.py             # comprueba la claridad ≥ 12 dB
# 5. Render final (3 procesos en paralelo; lanzar en segundo plano)
motor/build.sh 03-nombre-corto                         # -> historias/<slug>/<video>.mp4 + portada.jpg
```
Luego: enviar el mp4 (y la portada si ayuda), escribir `PUBLICACION.md` y darle al usuario los 3 bloques.

### Sincronía de subtítulos (sincro.py) — no saltársela
Pasó en los vídeos 03 y 05: al trocear a mano los tramos largos, los subtítulos acabaron una frase **por
delante** de la voz. `sincro.py` detecta las sílabas que se oyen en el audio (picos de energía de la voz) y las
compara con las sílabas del texto de cada subtítulo, anclando los cortes en las pausas reales. Informa del
desfase de cada subtítulo (positivo = sale antes que la voz) y con `--fix` propone tiempos nuevos.
- `build.sh` lo ejecuta y **no renderiza** si algún subtítulo pasa de ±0.35 s. Si lo has revisado a mano
  (frase muy corta, o la voz dice algo que no está en el texto), `FORZAR=1 motor/build.sh <slug>`.
- **No anules a mano lo que propone `--fix` basándote solo en las pausas**: en el vídeo 05 lo hice y el tramo
  8–21 s quedó 2–3 s adelantado. Para desempatar usa las eses/jotas de la voz (siseos agudos: s, z, ce/ci,
  j, ge/gi), que dicen qué frase suena; y si el usuario dice dónde falla, eso manda.
- `sincro.py` también escribe `palabras.json` (inicio de cada palabra medido en la voz). main.js muestra los
  subtítulos en grupos de 2-3 palabras con esos tiempos (modo por defecto; `"subtitulos": "frase"` en
  historia.json para el modo antiguo). Con la frase entera en pantalla el texto se lee antes que la voz.
- **Reparar un vídeo ya montado** sin reescribir planos: pon los SUBS corregidos y añade a timeline.js
  `export const WARP = [[t_viejo, t_voz], ...]` (inicio viejo → inicio nuevo de cada subtítulo movido). El motor
  pasa los planos (main.js) y los efectos/envolventes de audio.py (`place`/`env` en sfx.py) al reloj de la voz.
  Ejemplo: historias/05-las-cartas/timeline.js.

Si el usuario pide un arreglo pequeño, re-renderiza solo el tramo afectado con
`node motor/render.js <slug> --range a:b --out ...` y empalma (fotogramas del vídeo final, gancho incluido).

## Estructura
```
motor/                 motor común (no por historia)
  index.html, src/main.js   postproceso, subtítulos, gancho, visión nocturna, REC
  src/style.js         estilos: maniqui (por defecto) | vision (todo en visión nocturna, ?style=vision)
  src/builders.js      maniquíes (makeFigure), poses, texturas, objetos (bombilla, reloj, móvil...)
  src/kit.js           escenarios listos + ayudas de cámara (ver RECURSOS.md)
  sfx.py               librería de sonido sintetizado + mezcla final (finish)
  render.js, build.sh  render con Chromium headless + montaje
  herramientas/        nueva.sh, alinear.py, hoja.sh
historias/<NN-slug>/   una carpeta por vídeo
  historia.json        título, archivo, duración, gancho, tramo de visión nocturna
  texto.txt            transcripción (sí se sube; es texto)
  timeline.js          SUBS + tiempos clave (T, WALK...) compartidos con audio.py
  scenes.js            planos de esa historia (incluido el plano 'hook')
  audio.py             diseño sonoro de esa historia
  envelope.json        volumen de la voz por fotograma (lo genera alinear.py)
  PUBLICACION.md       título, descripción, etiquetas
  audio.opus, *.mp4, out/   ← locales, ignorados por git
historias/_plantilla/  historia de ejemplo completa para copiar
```

## historia.json
```json
{ "titulo": "…", "video": "nombre_short.mp4", "duracion": 82.0,
  "gancho": { "segundos": 1.3, "lineas": ["LÍNEA BLANCA", "LÍNEA ROJA"] },
  "vision_nocturna": [50.2, 57.7] }
```
`duracion` = narración + ~1.5 s de cola para el golpe final. `vision_nocturna` = `null` si no hay tramo; admite
varios tramos: `[[20.0, 24.5], [55.6, 68.6]]`.

Con la transcripción del usuario, guárdala tal cual en `texto.txt` (la línea «Título:» se ignora sola).
Las zonas que alinear.py marca con «REVISAR» suelen ser susurros o frases dichas muy rápido: mira
`envelope.json` alrededor y ajusta a mano.

## Estilo del canal (lo que ha funcionado)
- **Gancho = miniatura** (1.3 s antes de la narración): el plano `'hook'` muestra la amenaza clara
  (figura con ojos brillando, la cosa en la cama, la pared…), con un golpe + impacto + nota disonante
  (`gancho(sec)` en audio.py). Texto en 2 líneas cortas en mayúsculas, blanca y **roja la última**,
  centrado a 0.6·alto: dentro del recorte cuadrado de Shorts (crop 1080:1080:0:420). Pregunta o
  advertencia: «¿QUIÉN LLAMA / A LA PARED?», «NUNCA GIRES / ESA ESQUINA».
- **Estilo maniquí**: personajes sin cara (maniquíes), escenarios realistas con niebla, polvo,
  bombillas que parpadean, grano, viñeta, aberración cromática y arañazos de película.
- **Visión nocturna** cuando la historia habla de grabar/cámara/vigilar: verde, REC, ojos que brillan.
- **Subtítulos**: palabra activa en rojo; `'reveal'` para la frase del giro; `'knock'` para cada TOC;
  `'big'` para la frase final de impacto (ERA ÉL).
- **Sustos**: ver la lista en RECURSOS.md. Regla de oro: *silencio → susto*. Baja ambiente y luz justo
  antes, y golpea imagen (flash, shake, glitch) y sonido a la vez, en el mismo segundo.
- Cada plano dura 2–6 s; cortes en las pausas de la voz; nunca un plano estático largo.
- Encuadre vertical: el ancho visible es ~0.56 del alto. Comprueba las previas: personajes que se salen
  por los lados, cámaras pegadas a una cabeza (usa la posición real de la cabeza con `getWorldPosition`).
- Citas de «la criatura»: dóblalas con `pitch_shift` (ver `doubled()` en la historia 03).
