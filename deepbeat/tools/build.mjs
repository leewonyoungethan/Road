// Bundles everything into one self-contained dist/index.html
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const root = new URL('..', import.meta.url).pathname, rd = (p) => readFileSync(root + p, 'utf8');
mkdirSync(root + 'dist', { recursive: true }); mkdirSync(root + 'fonts', { recursive: true });
const wk = await build({ entryPoints: [root + 'src/worker.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022' });
const out = await build({ entryPoints: [root + 'src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', plugins: [{ name: 'w', setup(b) { b.onResolve({ filter: /^worker-src$/ }, () => ({ path: 'w', namespace: 'w' })); b.onLoad({ filter: /.*/, namespace: 'w' }, () => ({ contents: `export default ${JSON.stringify(wk.outputFiles[0].text)}` })); } }] });
// fonts are subset to the characters the game uses; run `python3 tools/fonts.py` after changing text
const ff = [['DB Title', 'title'], ['DB Body', 'body']].filter(([, f]) => existsSync(root + `fonts/${f}.woff2`)).map(([n, f]) => `@font-face{font-family:"${n}";src:url(data:font/woff2;base64,${readFileSync(root + `fonts/${f}.woff2`).toString('base64')}) format("woff2");font-weight:${f === 'body' ? '100 900' : 400}}`).join('\n');
const html = rd('src/index.html').replace('/*CSS*/', () => ff + rd('src/style.css')).replace('/*JS*/', () => out.outputFiles[0].text.replaceAll('</script', '<\\/script'));
writeFileSync(root + 'dist/index.html', html); console.log('dist/index.html', (html.length / 1024 | 0) + ' KB');
