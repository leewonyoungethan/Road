// Bundles the game into one self-contained dist/index.html (fonts and art inlined). --dev keeps it readable.
import * as esbuild from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const root = path.resolve(import.meta.dirname, '..'), dev = process.argv.includes('--dev'); fs.mkdirSync(root + '/dist', { recursive: true });
const font = root + '/assets/jua-subset.woff2';
const r = await esbuild.build({ entryPoints: [root + '/src/main.js'], bundle: true, minify: !dev, format: 'iife', target: 'es2022', write: false, loader: { '.css': 'text', '.jpg': 'dataurl', '.woff2': 'dataurl' }, legalComments: 'none', define: { DEV: dev ? 'true' : 'false' }, sourcemap: dev ? 'inline' : false });
let js = r.outputFiles[0].text.replaceAll('</script', '<\\/script'); let html = fs.readFileSync(root + '/src/index.html', 'utf8');
const f2 = fs.existsSync(root + '/assets/jua-latin.woff2') ? fs.readFileSync(root + '/assets/jua-latin.woff2').toString('base64') : '';
const f = fs.existsSync(font) ? fs.readFileSync(font).toString('base64') : ''; html = html.replace('/*CSS*/', () => `@font-face{font-family:Jua;src:url(data:font/woff2;base64,${f}) format('woff2');font-display:block}\n@font-face{font-family:Jua;src:url(data:font/woff2;base64,${f2}) format('woff2');font-display:block;unicode-range:U+20-7E}\n` + fs.readFileSync(root + '/src/ui/style.css', 'utf8')).replace('/*JS*/', () => js);
fs.writeFileSync(root + '/dist/index.html', html); console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
