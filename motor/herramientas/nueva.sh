#!/usr/bin/env bash
# Crea una historia nueva a partir de la plantilla.
#   motor/herramientas/nueva.sh <slug> <ruta_audio> [ruta_texto]
#   ej.: motor/herramientas/nueva.sh 03-la-ultima-llamada ~/nota.opus texto.txt
# Numera las carpetas (01-, 02-, 03-...) para mantener el orden del canal.
set -euo pipefail
cd "$(dirname "$0")/../.."
SLUG=${1:?Uso: nueva.sh <slug> <audio> [texto]}; AUD=${2:?falta el audio}
H=historias/$SLUG
[ -e "$H" ] && { echo "Ya existe $H"; exit 1; }
cp -r historias/_plantilla "$H"
rm -f "$H/envelope.json"
ffmpeg -v error -y -i "$AUD" -c:a libopus -b:a 96k "$H/audio.opus"   # la voz: nunca se sube (.gitignore)
[ -n "${3:-}" ] && cp "$3" "$H/texto.txt"
VID=$(echo "$SLUG" | sed -E 's/^[0-9]+-//; s/-/_/g')_short.mp4
python3 - "$H" "$VID" <<'PY'
import json, sys
h, vid = sys.argv[1:]
c = json.load(open(f'{h}/historia.json'))
c.update(titulo='', video=vid, duracion=None, vision_nocturna=None)
c['gancho']['lineas'] = ['LÍNEA BLANCA', 'LÍNEA ROJA']
json.dump(c, open(f'{h}/historia.json', 'w'), ensure_ascii=False, indent=2)
PY
echo "Creada $H"
[ -f "$H/texto.txt" ] && python3 motor/herramientas/alinear.py "$SLUG" || echo "Añade $H/texto.txt y ejecuta: python3 motor/herramientas/alinear.py $SLUG"
