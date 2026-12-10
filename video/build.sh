#!/usr/bin/env bash
# Renderiza el short completo: vídeo 3D en 3 procesos paralelos + mezcla de audio + montaje final.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p out
node render.js --range 0:890 --out out/part0.mp4 &
node render.js --range 890:1780 --out out/part1.mp4 &
node render.js --range 1780:2670 --out out/part2.mp4 &
wait
python3 audio.py
printf "file 'part0.mp4'\nfile 'part1.mp4'\nfile 'part2.mp4'\n" > out/parts.txt
ffmpeg -y -v error -f concat -safe 0 -i out/parts.txt -i out/mix.wav \
  -map 0:v -map 1:a -c:v copy -af "loudnorm=I=-14:TP=-1.5:LRA=11" -c:a aac -b:a 192k -ar 48000 \
  -movflags +faststart -shortest historia_de_miedo_short.mp4
echo "Listo: historia_de_miedo_short.mp4"
