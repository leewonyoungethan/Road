# Subsets Jua and Pretendard (both SIL OFL) to the characters used in src/.
import glob, subprocess, pathlib, tempfile, os
from fontTools.ttLib import TTFont
from fontTools.merge import Merger
root = pathlib.Path(__file__).resolve().parent.parent
chars = set(chr(c) for c in range(32, 127)) | set('…·×→↓↑∞—–’‘“”')
for f in list(root.glob('src/*')): chars |= set(f.read_text('utf8'))
text = ''.join(sorted(c for c in chars if c.isprintable()))
(root / 'fonts').mkdir(exist_ok=True)
def sub(src, out): subprocess.run(['pyftsubset', str(src), f'--text={text}', f'--output-file={out}', '--flavor=woff2', '--layout-features=kern'], check=True)
sub(root / 'node_modules/pretendard/dist/web/static/woff2/Pretendard-SemiBold.woff2', root / 'fonts/body.woff2')
# fontsource ships Jua in unicode-range slices: subset each, merge the hits
tmp = pathlib.Path(tempfile.mkdtemp()); parts = []; want = {ord(c) for c in text}; have = set()
for f in sorted(glob.glob(str(root / 'node_modules/@fontsource/jua/files/jua-*-400-normal.woff2'))):
    t = TTFont(f); hit = (set(t.getBestCmap()) & want) - have
    if not hit: continue
    have |= hit; o = tmp / (os.path.basename(f) + '.ttf')
    subprocess.run(['pyftsubset', f, '--unicodes=' + ','.join(hex(h)[2:] for h in hit), f'--output-file={o}', '--layout-features=', '--drop-tables+=GSUB,GPOS,GDEF,DSIG,vhea,vmtx'], check=True); parts.append(str(o))
m = Merger().merge(parts); m.flavor = 'woff2'; m.save(root / 'fonts/title.woff2')
print(len(text), 'chars, Jua covers', len(have), [p.stat().st_size for p in (root / 'fonts').glob('*')])
