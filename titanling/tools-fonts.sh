#!/bin/bash
# Re-subset fonts to the glyphs used in src/ (run after changing text). Usage: FONTS=<dir with the three OFL .ttf files> tools-fonts.sh
set -e; cd "$(dirname "$0")"; cat src/*.js index.html > /tmp/tl-glyphs.txt
for p in "Jua-Regular jua" "BlackHanSans-Regular blackhan" "LilitaOne-Regular lilita"; do set -- $p "$1"; python3 -m fontTools.subset "$FONTS/$1.ttf" --text-file=/tmp/tl-glyphs.txt --unicodes="U+0020-007E" --flavor=woff2 --layout-features='*' --output-file="assets/fonts/$2.woff2"; done
