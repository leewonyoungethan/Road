// Bundles everything into one self-contained file: dist/index.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { createServer } from 'http';
const here = new URL('.', import.meta.url).pathname;
const r = await build({ entryPoints: [here + 'src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, legalComments: 'none' });
const css = ['src/ui/fonts.css', 'src/ui/style.css'].map((f) => readFileSync(here + f, 'utf8')).join('\n');
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = readFileSync(here + 'src/index.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
mkdirSync(here + 'dist', { recursive: true });
writeFileSync(here + 'dist/index.html', html);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' KB');
if (process.argv.includes('--serve')) createServer((_, res) => { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(readFileSync(here + 'dist/index.html')); }).listen(5173, () => console.log('http://localhost:5173'));
