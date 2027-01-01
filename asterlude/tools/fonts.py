"""Subset the OFL fonts to ASCII + the 2,350 KS X 1001 syllables + symbols used in the sources.
usage: python3 tools/fonts.py <dir with Hahmlet.ttf, Plex-Regular.ttf, Plex-SemiBold.ttf>"""
import sys, glob, subprocess, os
src = sys.argv[1]; root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ks = set()
for a in range(0xB0, 0xC9):
    for b in range(0xA1, 0xFF):
        try: ks.add(bytes([a, b]).decode('euc-kr'))
        except UnicodeDecodeError: pass
for f in glob.glob(root + '/js/**/*.js', recursive=True) + [root + '/index.html', root + '/css/style.css']: ks |= set(open(f, encoding='utf8').read())
ks |= set(map(chr, range(0x20, 0x17F))) | set('–—‘’“”…·×−←→°')
import tempfile; chars = os.path.join(tempfile.gettempdir(), 'asterlude-chars.txt'); open(chars, 'w', encoding='utf8').write(''.join(sorted(ks)))
for i, o in (('Hahmlet', 'hahmlet'), ('Plex-Regular', 'plexkr-400'), ('Plex-SemiBold', 'plexkr-600')):
    subprocess.check_call(['pyftsubset', f'{src}/{i}.ttf', f'--text-file={chars}', '--flavor=woff2', '--layout-features=kern,liga,tnum,lnum', f'--output-file={root}/fonts/{o}.woff2'])
