#!/usr/bin/env bash
# Monta el short completo de una historia:
#   1) vídeo 3D en 3 procesos paralelos (gancho incluido)
#   2) mezcla de audio (voz + ambiente + efectos + golpe del gancho)
#   3) montaje final + portada (primer fotograma) y recorte cuadrado
# Uso: motor/build.sh <slug> [procesos=3]
set -euo pipefail
cd "$(dirname "$0")/.."
SLUG=${1:?Uso: motor/build.sh <slug> [procesos]}
P=${2:-3}
H=historias/$SLUG
[ -f "$H/historia.json" ] || { echo "No existe $H/historia.json"; exit 1; }
ls $H/audio.* >/dev/null 2>&1 || { echo "Falta $H/audio.opus (la nota de voz)"; exit 1; }
read -r TOTAL VIDEO < <(python3 -c "
import json,re; c=json.load(open('$H/historia.json'))
v=c.get('video') or re.sub(r'^\d+-','','$SLUG').replace('-','_')+'_short.mp4'
print(round((c.get('gancho',{}).get('segundos',0)+c['duracion'])*30), v)")
mkdir -p $H/out
# Subtítulos sincronizados con la voz: si alguno va >0.35 s por delante/detrás, no se renderiza.
if ! python3 motor/herramientas/sincro.py $SLUG --strict > $H/out/sincro.txt; then
  grep -E "POR (DELANTE|DETRÁS)|peor" $H/out/sincro.txt | grep -v "no cuenta"
  echo "!! Los subtítulos no van con la voz. Arréglalo con: python3 motor/herramientas/sincro.py $SLUG --fix"
  echo "   (o FORZAR=1 motor/build.sh $SLUG si ya lo has revisado a mano)"
  [ "${FORZAR:-0}" = 1 ] || exit 1
fi
echo "== $SLUG: $TOTAL fotogramas en $P procesos -> $H/$VIDEO"
T0=$(date +%s)
python3 $H/audio.py &
APID=$!
: > $H/out/parts.txt
for i in $(seq 0 $((P-1))); do
  a=$((TOTAL*i/P)); b=$((TOTAL*(i+1)/P))
  node motor/render.js $SLUG --range $a:$b --out $H/out/part$i.mp4 > $H/out/render$i.log 2>&1 &
  echo "file 'part$i.mp4'" >> $H/out/parts.txt
done
wait $APID
for job in $(jobs -p); do wait $job || { echo "Falló el render, mira $H/out/render*.log"; exit 1; }; done
ffmpeg -y -v error -f concat -safe 0 -i $H/out/parts.txt -i $H/out/mix.wav \
  -map 0:v -map 1:a -c:v libx264 -preset slow -crf 21 -maxrate 9M -bufsize 18M -pix_fmt yuv420p \
  -af "loudnorm=I=-14:TP=-1.5:LRA=11" -c:a aac -b:a 192k -ar 48000 \
  -movflags +faststart -shortest $H/$VIDEO
ffmpeg -y -v error -i $H/$VIDEO -frames:v 1 -q:v 2 $H/portada.jpg
ffmpeg -y -v error -i $H/portada.jpg -vf crop=1080:1080:0:420 -q:v 2 $H/portada_recorte_cuadrado.jpg
echo "== Listo en $(( ($(date +%s)-T0)/60 )) min: $H/$VIDEO  (+ portada.jpg, portada_recorte_cuadrado.jpg)"
