#!/usr/bin/env bash
# Re-renderiza solo unos tramos (fotogramas del vídeo final, gancho incluido) y los empalma en el vídeo,
# reutilizando las partes del último build (out/part*.mp4) y la mezcla out/mix.wav.
#   motor/herramientas/empalme.sh <slug> 45:190 1590:1665 ...
set -euo pipefail
cd "$(dirname "$0")/../.."
SLUG=${1:?Uso: empalme.sh <slug> a:b [a:b ...]}; shift
H=historias/$SLUG
VIDEO=$(python3 -c "import json;print(json.load(open('$H/historia.json'))['video'])")
D=$H/out/empalme; rm -rf $D; mkdir -p $D
ffmpeg -y -v error -f concat -safe 0 -i $H/out/parts.txt -c copy $D/base.mp4
TOTAL=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 $D/base.mp4)
: > $D/lista.txt; prev=0; i=0
for r in "$@"; do
  a=${r%:*}; b=${r#*:}
  node motor/render.js $SLUG --range $a:$b --out $D/fix$i.mp4 > $D/fix$i.log 2>&1 &
  [ $a -gt $prev ] && echo "$prev $a base" >> $D/lista.txt
  echo "$a $b fix$i" >> $D/lista.txt; prev=$b; i=$((i+1))
done
wait
[ $prev -lt $TOTAL ] && echo "$prev $TOTAL base" >> $D/lista.txt
: > $D/concat.txt; k=0
while read -r a b src; do
  if [ "$src" = base ]; then
    ffmpeg -nostdin -y -v error -i $D/base.mp4 -vf "trim=start_frame=$a:end_frame=$b,setpts=PTS-STARTPTS" -an \
      -c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p $D/seg$k.mp4
  else
    cp $D/$src.mp4 $D/seg$k.mp4
  fi
  echo "file 'seg$k.mp4'" >> $D/concat.txt; k=$((k+1))
done < $D/lista.txt
ffmpeg -y -v error -f concat -safe 0 -i $D/concat.txt -i $H/out/mix.wav \
  -map 0:v -map 1:a -c:v libx264 -preset slow -crf 21 -maxrate 9M -bufsize 18M -pix_fmt yuv420p \
  -af "loudnorm=I=-14:TP=-1.5:LRA=11" -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest $H/$VIDEO
N=$(ffprobe -v error -count_packets -select_streams v -show_entries stream=nb_read_packets -of csv=p=0 $H/$VIDEO)
echo "== $H/$VIDEO: $N fotogramas (base $TOTAL)"
