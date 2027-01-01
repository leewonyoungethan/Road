#!/usr/bin/env python3
"""Subset the OFL fonts to the glyphs the game uses. Usage: subset_fonts.py <dir with original TTFs>"""
import sys, re, pathlib, subprocess
root = pathlib.Path(__file__).resolve().parent.parent
src = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else root / 'assets' / 'fonts-src')
text = ''.join(p.read_text('utf8') for p in (root / 'src').rglob('*') if p.suffix in ('.js', '.css', '.html')) + (root / 'tools' / 'trailer.mjs').read_text('utf8')
chars = set(text) | set(chr(c) for c in range(32, 127)) | set('·…—–×→←↑↓★☆✓')
hanja = {c for c in chars if '\u4e00' <= c <= '\u9fff'}
jobs = [('EastSeaDokdo-Regular.ttf', 'brush', chars - hanja), ('GowunBatang-Regular.ttf', 'body', chars), ('GowunBatang-Bold.ttf', 'bodyb', chars), ('YujiBoku-Regular.ttf', 'hanja', hanja)]
for f, n, cs in jobs:
    out = root / 'assets' / f'{n}.woff2'
    subprocess.check_call(['pyftsubset', str(src / f), '--text=' + ''.join(sorted(c for c in cs if ord(c) >= 32)), '--flavor=woff2', '--layout-features=*', f'--output-file={out}'])
    print(out.name, out.stat().st_size // 1024, 'KB')
