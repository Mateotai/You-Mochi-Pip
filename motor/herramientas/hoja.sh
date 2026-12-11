#!/usr/bin/env bash
# Hoja de contactos de las previas de una historia.
#   motor/herramientas/hoja.sh <slug> [columnas]  -> historias/<slug>/out/hoja.jpg
set -euo pipefail
cd "$(dirname "$0")/../.."
d=historias/$1/out/preview; out=historias/$1/out/hoja.jpg; cols=${2:-6}
files=$(ls $d/*.jpg | python3 -c "import sys,re; fs=sys.stdin.read().split(); print(' '.join(sorted(fs,key=lambda f:(0 if 'gancho' in f else 1, float(re.search(r't([\d.]+)\.jpg',f).group(1))))))")
n=$(echo $files | wc -w); args=""; fc=""; lay=""; i=0
for f in $files; do args="$args -i $f"; fc="$fc[$i]scale=270:480[s$i];"; lay="$lay$((i%cols*270))_$((i/cols*480))|"; i=$((i+1)); done
for j in $(seq 0 $((n-1))); do fc="$fc[s$j]"; done
if [ "$n" -eq 1 ]; then ffmpeg -v error -y -i $files -vf scale=270:480 $out; else ffmpeg -v error -y $args -filter_complex "${fc}xstack=inputs=$n:layout=${lay%|}:fill=black" $out; fi
echo $out
