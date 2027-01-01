// dev helper: node tools/shot.mjs script.js  (script gets page, shot)
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/')('playwright');
export async function open({ w = 1280, h = 720, url = '', args = [], ctx = {} } = {}) {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', ...args] }); const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'ko-KR', ...ctx }); const page = await c.newPage(); const errs = [];
  page.on('pageerror', e => { errs.push(String(e)); console.log('PAGEERR', e.stack?.slice(0, 900)); }); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') { const s = m.text(); if (!/GPU stall|swiftshader|GL Driver/i.test(s)) { errs.push(s); console.log(m.type(), s.slice(0, 1500)); } } });
  await page.goto(url || pathToFileURL(new URL('../dist/index.html', import.meta.url).pathname).href); return { b, c, page, errs };
}
// Manual clock: software rendering is slow, so simulate freely and draw only when asked.
export async function openManual(o = {}) {
  const r = await (async () => { const s = await open({ ...o, url: 'about:blank' }); return s; })(); const { page } = r;
  await page.addInitScript(() => { window.__manual = true; }); await page.goto(pathToFileURL(new URL('../dist/index.html', import.meta.url).pathname).href + (o.q || ''));
  await page.waitForFunction(() => window.DB, null, { timeout: 30000 });
  await page.evaluate(() => { const g = DB.game; window.sim = (s, f = 1 / 60) => { for (let t = 0; t < s; t += f) { g.audio.now = () => g.time; g.frame(f); } }; window.draw = () => { DB.renderer.shadowMap.autoUpdate = true; DB.comp.render(0.016); }; window.K = (k, v = true) => { g.input.k[k] = v; if (v) g.input.hit[k] = true; }; window.start = (opt) => { DB.ui.close(true); g.begin({ ...opt, fast: true }); g.input.enabled = true; sim(0.1); }; });
  await page.waitForFunction(() => DB.game.world.done >= DB.game.world.total, null, { timeout: 40000 }); await page.evaluate(() => { const l = document.getElementById('load'); l && l.remove(); });
  r.snap = async (p) => { await page.evaluate(() => draw()); await page.screenshot({ path: p, timeout: 60000 }); }; return r;
}
