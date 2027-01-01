"""Embed only the glyphs the game uses. Run after changing any text:  python3 tools/fonts.py
Needs: pip install fonttools brotli, and npm install (for the OFL fonts)."""
import base64, glob, io, os, re
from fontTools import subset
from fontTools.ttLib import TTFont
R = os.path.join(os.path.dirname(__file__), '..')
chars = set(map(chr, range(32, 127))) | set('·“”…×−↺↻◆–—’‘')
for f in glob.glob(R + '/src/**/*.js', recursive=True) + [R + '/tools/trailer.mjs']: chars |= {c for c in open(f, encoding='utf8').read() if ord(c) > 0x2000}
out, got = [], 0
for fam, pkg, weights in [('Gowun Dodum', 'gowun-dodum', [400]), ('Gowun Batang', 'gowun-batang', [400, 700]), ('Cinzel', 'cinzel', [500, 700])]:
    for w in weights:
        css = open(f'{R}/node_modules/@fontsource/{pkg}/{w}.css', encoding='utf8').read()
        for src, rng in re.findall(r'url\(\./files/([^)]+\.woff2)\).*?unicode-range:\s*([^;]+);', css, re.S):
            want = set()
            for part in rng.split(','):
                a, _, b = part.strip()[2:].partition('-')
                lo, hi = int(a, 16), int(b or a, 16)
                want |= {c for c in chars if lo <= ord(c) <= hi}
            if not want: continue
            font = TTFont(f'{R}/node_modules/@fontsource/{pkg}/files/{src}')
            o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['*']; o.notdef_outline = True
            s = subset.Subsetter(o); s.populate(unicodes=[ord(c) for c in want]); s.subset(font)
            b = io.BytesIO(); font.flavor = 'woff2'; font.save(b); got += len(b.getvalue())
            ur = ','.join('U+%X' % ord(c) for c in sorted(want))
            out.append(f"@font-face{{font-family:'{fam}';font-weight:{w};font-display:block;src:url(data:font/woff2;base64,{base64.b64encode(b.getvalue()).decode()}) format('woff2');unicode-range:{ur}}}")
open(R + '/src/ui/fonts.css', 'w', encoding='utf8').write('\n'.join(out) + '\n')
print(len(chars), 'glyphs,', len(out), 'faces,', got // 1024, 'KB')
