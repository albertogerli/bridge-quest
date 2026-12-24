#!/bin/bash
# Dalle fotografie dello studio ai file del sito: consegna.sh <cartella di lavoro>
set -e; cd "$(dirname "$0")/../.."; mkdir -p public/3d/medaglie public/3d/semi
for f in "$1"/finali/medaglia-*.png "$1"/finali/posto-*.png; do [ -f "$f" ] || continue; n=$(basename "$f" .png); cwebp -quiet -q 84 -alpha_q 90 -crop 30 30 420 420 -resize 320 320 "$f" -o "public/3d/medaglie/${n#medaglia-}.webp"; done
for f in "$1"/finali/seme-*.png; do n=$(basename "$f" .png); cwebp -quiet -q 86 -alpha_q 90 -resize 400 400 "$f" -o "public/3d/semi/${n#seme-}.webp"; done
for x in largo alto; do [ -f "$1/finali/tavolo-$x.png" ] && cwebp -quiet -q 82 "$1/finali/tavolo-$x.png" -o "public/3d/tavolo-$x.webp"; done; du -sh public/3d
