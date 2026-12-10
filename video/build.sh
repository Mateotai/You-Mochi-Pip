#!/usr/bin/env bash
# Renderiza el short completo: vídeo 3D en 3 procesos paralelos + mezcla de audio + montaje final.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p out
A="--hook 1.3 --nv 50.2:57.7"
node render.js $A --range 0:903 --out out/part0.mp4 &
node render.js $A --range 903:1806 --out out/part1.mp4 &
node render.js $A --range 1806:2709 --out out/part2.mp4 &
wait
python3 audio.py 1.3 50.2:57.7
printf "file 'part0.mp4'\nfile 'part1.mp4'\nfile 'part2.mp4'\n" > out/parts.txt
ffmpeg -y -v error -f concat -safe 0 -i out/parts.txt -i out/mix.wav \
  -map 0:v -map 1:a -c:v copy -af "loudnorm=I=-14:TP=-1.5:LRA=11" -c:a aac -b:a 192k -ar 48000 \
  -movflags +faststart -shortest quien_llama_a_la_pared_short.mp4
echo "Listo: quien_llama_a_la_pared_short.mp4"
