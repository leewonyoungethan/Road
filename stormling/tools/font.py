# keeps only the glyphs the game actually shows
import glob,subprocess,os
r=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');cs=set(map(chr,range(32,127)))
for f in glob.glob(r+'/src/**/*.js',recursive=True)+[r+'/src/index.html']:cs|=set(c for c in open(f,encoding='utf8').read() if ord(c)>126)
os.makedirs(r+'/assets',exist_ok=True);open('/tmp/glyphs.txt','w').write(''.join(sorted(cs)))
subprocess.check_call(['pyftsubset',r+'/node_modules/@fontsource/jua/files/jua-korean-400-normal.woff2','--text-file=/tmp/glyphs.txt','--flavor=woff2','--output-file='+r+'/assets/jua-subset.woff2'])
subprocess.check_call(['pyftsubset',r+'/node_modules/@fontsource/jua/files/jua-latin-400-normal.woff2','--unicodes=U+20-7E','--flavor=woff2','--output-file='+r+'/assets/jua-latin.woff2'])
print(len(cs),os.path.getsize(r+'/assets/jua-subset.woff2'))
