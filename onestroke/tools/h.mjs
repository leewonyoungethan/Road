// shared browser harness
import { createRequire } from 'node:module'; import { make } from './build.mjs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'); const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function open({ w = 1280, h = 720, dev = true, build = true, dsf = 1, touch = false, init } = {}) {
  if (build) await make({ entry: dev ? 'src/main-dev.js' : 'src/main.js', out: dev ? 'dist/dev.html' : 'dist/index.html', minify: !dev });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }); const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, hasTouch: touch, locale: 'ko-KR' }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => { errs.push(e.stack || e.message); console.log('ERR', (e.stack || e.message).slice(0, 700)); }); p.on('console', m => m.type() === 'error' && (errs.push(m.text()), console.log('CON', m.text().slice(0, 500)))); if (init) await p.addInitScript(init);
  await p.goto('file://' + root + (process.env.PAGE || dev ? '/dist/' + (process.env.PAGE || 'dev.html') : '/dist/index.html')); await p.waitForFunction('window.__app&&__app.ui&&document.querySelector(".layer.on")', null, { timeout: 60000 }); return { b, p, errs, ctx };
}
