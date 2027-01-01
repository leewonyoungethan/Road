import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright'); import { make } from './build.mjs';
const S = process.env.S; await make({ entry: 'src/testart.js', out: 'dist/art.html', minify: false });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('console', m => console.log(m.text())); p.on('pageerror', e => console.log(e.message));
await p.goto('file:///home/user/Road/onestroke/dist/art.html'); await p.waitForFunction('window.ready||window.err', null, { timeout: 60000 }); console.log(await p.evaluate('window.err||[T,AH]'));
const N = await p.evaluate('names'); const sets = { a: N.slice(0, 18).filter(x => x !== 'v_dash'), b: N.filter(n => /tiger|magpie|imugi|foxhead|foxbody|voidhand|stele/.test(n)), c: N.slice(N.indexOf('stele')) };
for (const [k, pi] of [['a', 0], ['b', 0], ['c', 2], ['a', 3]]) { const d = await p.evaluate(([n, pi, s]) => { show(pi, n, s); return document.getElementById('gl').toDataURL('image/jpeg', .9); }, [sets[k], pi, k === 'a' ? .8 : .9]); (await import('fs')).writeFileSync(`${S}/art_${k}${pi}.jpg`, Buffer.from(d.split(',')[1], 'base64')); }
await b.close();
