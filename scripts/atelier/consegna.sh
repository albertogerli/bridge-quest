#!/bin/bash
# Dalle fotografie dello studio ai file del sito: consegna.sh <cartella di lavoro>
set -e; cd "$(dirname "$0")/../.."; mkdir -p public/3d/gettoni public/3d/medaglie public/3d/semi
for f in "$1"/finali/medaglia-*.png "$1"/finali/posto-*.png; do [ -f "$f" ] || continue; n=$(basename "$f" .png); cwebp -quiet -q 84 -alpha_q 90 -crop 30 30 420 420 -resize 320 320 "$f" -o "public/3d/medaglie/${n#medaglia-}.webp"; done
for f in "$1"/finali/seme-*.png; do n=$(basename "$f" .png); cwebp -quiet -q 86 -alpha_q 90 -resize 400 400 "$f" -o "public/3d/semi/${n#seme-}.webp"; done
for f in "$1"/finali/gettone-*.png; do [ -f "$f" ] || continue; n=$(basename "$f" .png); cwebp -quiet -q 84 -alpha_q 90 -crop 24 24 232 232 -resize 232 232 "$f" -o "public/3d/gettoni/${n#gettone-}.webp"; done
for x in tavolo-largo tavolo-alto panno-largo panno-alto; do [ ! -f "$1/finali/$x.png" ] || cwebp -quiet -q 84 "$1/finali/$x.png" -o "public/3d/$x.webp"; done
# I giri: 168 fotogrammi a 24 al secondo, sette secondi che si richiudono.
for x in largo alto; do [ ! -f "$1/video/$x/0167.png" ] || ffmpeg -loglevel error -y -framerate 24 -i "$1/video/$x/%04d.png" -vf "hqdn3d=5:4:9:9,format=yuv420p" -c:v libx264 -preset veryslow -crf 29 -movflags +faststart -an "public/3d/tavolo-$x.mp4"; done
 du -sh public/3d
