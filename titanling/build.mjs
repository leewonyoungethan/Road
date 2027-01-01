// node build.mjs [--dev] : bundles to dist/ (index.html + game.js + game.css) and dist/titanling.html (single file)
import * as esbuild from 'esbuild'; import fs from 'fs';
const dev = process.argv.includes('--dev'); const out = dev ? 'dist-dev' : 'dist'; fs.mkdirSync(out, { recursive: true });
const js = await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, minify: !dev, format: 'iife', target: 'es2022', write: false, legalComments: 'none', define: { DEV: String(dev) } });
const b64 = (f) => fs.readFileSync(f).toString('base64'); const font = (n, f) => `@font-face{font-family:${n};src:url(data:font/woff2;base64,${b64('assets/fonts/' + f)}) format("woff2");font-display:block}`;
const css = font('Disp', 'jua.woff2') + font('Head', 'blackhan.woff2') + font('Num', 'lilita.woff2') + (await esbuild.transform(fs.readFileSync('src/style.css', 'utf8'), { loader: 'css', minify: !dev })).code;
const html = fs.readFileSync('index.html', 'utf8'), code = js.outputFiles[0].text;
fs.writeFileSync(`${out}/index.html`, html); fs.writeFileSync(`${out}/game.js`, code); fs.writeFileSync(`${out}/game.css`, css);
fs.writeFileSync(`${out}/titanling.html`, html.replace('<link rel="stylesheet" href="game.css">', () => `<style>${css}</style>`).replace('<script src="game.js"></script>', () => `<script>${code.replaceAll('</script', '<\\/script')}</script>`));
console.log(out, (code.length / 1024) | 0, 'KB js', (css.length / 1024) | 0, 'KB css');
