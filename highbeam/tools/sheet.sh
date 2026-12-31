#!/bin/bash
# tools/sheet.sh out.png json json json json -> contact sheet of four moments
S=/tmp/claude-0/s/626190605585/scratchpad; o=$1; shift; a=(); i=0; for j in "$@"; do a+=("$S/_$i.png" "$j"); i=$((i+1)); done
timeout 115 node tools/shot.mjs "${a[@]}" | grep -v '"ms"'; python3 -c "
from PIL import Image
n=$i;im=Image.new('RGB',(2560,720*((n+1)//2)))
for i in range(n): im.paste(Image.open('$S/_%d.png'%i).convert('RGB'),((i%2)*1280,(i//2)*720))
im.resize((1920,540*((n+1)//2))).save('$o')"
