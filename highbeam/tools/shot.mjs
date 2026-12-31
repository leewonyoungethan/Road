// Renders one moment of a bot run. usage: node tools/shot.mjs out.png '{"map":"pine","t":120,"w":["tesla"],...}' ...
import { createRequire } from 'node:module'; import esbuild from 'esbuild'; import fs from 'node:fs';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
await esbuild.build({ entryPoints: ['tools/dev-entry.js'], bundle: true, outfile: '/tmp/hbdev/dev.js', format: 'iife', logLevel: 'error' }); fs.copyFileSync('tools/dev.html', '/tmp/hbdev/dev.html');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('console', (m) => { if (m.type() === 'error' || m.text().includes('ERROR')) console.log(m.text().slice(0, 1500)); }); p.on('pageerror', (e) => console.log('PAGEERR', e.message, e.stack.slice(0, 400)));
  await p.goto('file:///tmp/hbdev/dev.html');
  const info = await p.evaluate((o) => {
    const { Sim, Bot, View } = HB; const s = new Sim({ seed: o.seed || 7, map: o.map || 'pine', car: o.car || 'dusty' }), bot = new Bot(1); const v = new View(document.getElementById('c')); v.apply({ msaa: 4 }); v.resize(1280, 720); v.begin(s); window.v = v; window.s = s;
    if (o.t0) { s.t = o.t0; s.bossIdx = o.boss ?? 9; } for (const w of o.w || []) { const q = s.weapons.find((x) => x.id === w); if (q) { q.lvl = 6; q.evo = !!o.evo; } else s.weapons.push({ id: w, lvl: 6, evo: !!o.evo, cd: 0 }); } s.recalc(); if (o.spawnBoss) { s.bossIdx = 1; s.spawnBoss(o.spawnBoss, s.car.x + 16, s.car.z - 10); }
    const T = o.t || 20; let k = 0; const until = o.until; while (k < T * 60) { s.step(1 / 60, bot.think(s, 1 / 60)); s.car.hp = Math.max(s.car.hp, s.car.max * 0.7); bot.resolve(s); if (k > T * 60 - 120) { for (const e of s.ev) v.handle(e); v.update(1 / 60, 1 / 60); v.dec.b.n = 0; } s.ev.length = 0; k++; }
    if (until) { let g = 0; while (g++ < 1500 && !(until === 'hb' ? s.car.hb > 0.4 && s.car.hbTier > 1 : until === 'drift' ? s.tier() > 1 : true)) { s.step(1 / 60, bot.think(s, 1 / 60)); bot.resolve(s); s.car.hp = s.car.max; for (const e of s.ev) v.handle(e); s.ev.length = 0; v.update(1 / 60, 1 / 60); } }
    if (o.menu) { v.menu = 1; v.menuCam = o.menu; } v.update(1 / 60, 1 / 60); const t0 = performance.now(); v.render(); const gl = v.r.getContext(); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const url = v.r.domElement.toDataURL('image/png'); return { url, ms: performance.now() - t0, calls: v.r.info.render.calls, tris: v.r.info.render.triangles, en: s.enemies.length };
  }, JSON.parse(args[i + 1]));
  fs.writeFileSync(args[i], Buffer.from(info.url.split(',')[1], 'base64')); delete info.url; console.log(args[i], JSON.stringify(info)); await p.close();
}
await b.close();
