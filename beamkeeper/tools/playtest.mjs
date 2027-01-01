// End-to-end check in a real browser: node tools/playtest.mjs [outDir] [menus|early|late]  (no part = all three, side by side)
// Clicks through the whole game like a player would and fails on any script error.
import { createRequire } from 'module';
import { mkdirSync } from 'fs';
const part = process.argv[3];
if (!part) {
  const { spawn } = await import('child_process');
  const codes = await Promise.all(['menus', 'early', 'late'].map((k) => new Promise((done) => spawn(process.execPath, [process.argv[1], process.argv[2] || '/tmp/beamkeeper-shots', k], { stdio: 'inherit' }).on('exit', done))));
  process.exit(codes.some(Boolean) ? 1 : 0);
}
const require = createRequire(process.env.PW_FROM || '/opt/x.js');
const { chromium } = require('playwright');
const out = process.argv[2] || '/tmp/beamkeeper-shots'; mkdirSync(out, { recursive: true });
const html = new URL('../dist/index.html', import.meta.url).href, errors = [];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 }, locale: process.env.LOC || 'ko-KR' });
p.on('pageerror', (e) => errors.push(e.stack.slice(0, 500))); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
p.setDefaultTimeout(5000);
const shot = (n) => p.screenshot({ path: `${out}/${n}.png` }), wait = (ms) => p.waitForTimeout(ms);
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) errors.push(m); };
await p.goto(html); await p.waitForFunction('window.__bk'); await p.evaluate('window.__noBlur=true;__bk.world.quality(0)'); 
const finishNight = () => p.evaluate(() => { const k = __bk, g = k.g; let n = 0; while (g.phase === 'night' && n++ < 20000) { const e = g.nearest(0, 0); if (n % 400 === 0) g.flare(); g.hp = g.maxHp; for (const f of g.enemies) if (n % 90 === 0) g.hurt(f, f.max * 0.5, 'direct'); g.step(1 / 30, { aim: e ? Math.atan2(e.z, e.x) : 0, focus: true }); } return g.night; });
if (part === 'menus') {
await wait(2500); await shot('01-title');
await p.click('[data-a=log]'); await wait(300); await p.click('[data-t=foes]'); await shot('02-logbook'); await p.click('[data-c]');
await p.click('[data-a=settings]'); await wait(200); await shot('03-settings'); await p.click('[data-c]');
await p.click('[data-a=play]'); await wait(300); await shot('04-keepers'); await p.click('[data-x=go]'); await wait(1500); await p.click('#story'); await wait(2600); await shot('05-night1');
ok(await p.evaluate('__bk.screen') === 'night', 'night 1 starts');
await p.keyboard.down('Space'); await p.keyboard.up('Space'); await wait(400); await shot('06-flare');
await p.keyboard.press('Escape'); await wait(200); await shot('07-pause'); await p.click('[data-a=r]');
await finishNight(); await wait(2600); await shot('08-relic'); ok((await p.$$('.picks .card')).length >= 3, 'relic choice offered'); await p.click('.picks .card'); await wait(500);
await p.evaluate('__bk.g.pearls=60;__bk.g.shop[0]={kind:"optic",id:"prism",lv:1,cost:5,sold:false};__bk.renderBuild()'); await p.click('[data-s="0"]'); await wait(200);
ok(await p.evaluate('__bk.g.bench.some(o=>o&&o.id==="prism")'), 'bought optic goes to the hold');
const at = (slot) => p.evaluate((i) => { const s = __bk.g.constructor && window.__slots[i]; return __bk.world.project(s.x, 0.5, s.z); }, slot);
await p.evaluate(() => { const H = 3.7; window.__slots = []; for (let r = 1; r <= 3; r++) for (let q = -r; q <= r; q++) for (let k = -r; k <= r; k++) if (Math.max(Math.abs(q), Math.abs(k), Math.abs(q + k)) === r) __slots.push({ q, r: k, x: H * (q + k / 2), z: H * Math.sqrt(3) / 2 * k }); });
const cell = await (await p.$('.cell.full')).boundingBox(), [sx, sy] = await at(3);
await p.mouse.move(cell.x + 20, cell.y + 20); await p.mouse.down(); await p.mouse.move(700, 450, { steps: 3 }); await p.mouse.move(sx, sy, { steps: 4 }); await wait(400); await shot('09-drag'); await p.mouse.up(); await wait(300);
ok(await p.evaluate('__bk.g.optics.length') === 2, 'optic dropped onto the sea');
const ms = await p.evaluate('__bk.g.optics.find(o=>o.id==="mirror").slot'), [mx, my] = await at(ms);
await p.mouse.move(mx, my); await p.mouse.wheel(0, 100); await wait(150); ok(await p.evaluate('__bk.g.optics.find(o=>o.id==="mirror").rot') === 1, 'wheel turns the mirror');
await p.mouse.down(); await p.mouse.up(); await wait(250); ok(await p.isVisible('#pop'), 'clicking an optic opens its panel'); await shot('10-build');
await p.reload(); await p.waitForFunction('window.__bk'); await p.evaluate('window.__noBlur=true;__bk.world.quality(0)'); await wait(700); await p.click('[data-a=cont]'); await wait(1500);
ok(await p.evaluate('__bk.g.optics.length===2&&__bk.g.night===2'), 'run survives a reload');
} else {
  // Play on from a given night, checking that every night starts, renders and ends.
  const [from, to] = part === 'early' ? [2, 9] : [10, 16];
  await p.evaluate((n) => { const m = __bk.S.meta; m.tips.story = 1; __bk.begin({ seed: 4, keeper: 'haru', tide: 0 }); const g = __bk.g; g.night = n; g.phase = 'build'; g.openDawn(); __bk.toBuild(); }, from);
  await wait(600);
  for (let n = from; n <= to; n++) {
    while (await p.$('.picks .card')) { await p.click('.picks .card'); await wait(350); }
    if (n === 16) break;
    if (n === 6) { await p.setViewportSize({ width: 420, height: 800 }); await wait(700); await shot('12-portrait'); await p.setViewportSize({ width: 1280, height: 720 }); await wait(400); }
    await p.click('[data-a=start]'); await wait(n % 5 === 0 ? 3200 : 500);
    ok(await p.evaluate('__bk.screen') === 'night', `night ${n} starts`);
    if (n % 5 === 0) { await p.evaluate(() => { const g = __bk.g, v = __bk.world; for (let i = 0; i < 300; i++) { g.hp = g.maxHp; g.step(1 / 30, { aim: g.boss ? Math.atan2(g.boss.z, g.boss.x) : 0, focus: false }); } g.events.length = 0; v.hurt = 0; }); await wait(900); await shot(`11-boss${n}`); }
    await finishNight(); await wait(n === 15 ? 3000 : 1500);
  }
  if (part === 'late') {
    await shot('13-victory'); ok(await p.isVisible('[data-a=f]'), 'victory screen'); await p.click('[data-a=e]'); await wait(1200);
    while (await p.$('.picks .card')) { await p.click('.picks .card'); await wait(350); }
    await p.click('[data-a=start]'); await wait(600); await p.evaluate('__bk.g.feather=true;__bk.g.hp=1;__bk.g.hit(99,3,3)'); await wait(3200); await shot('14-over'); ok(await p.isVisible('[data-a=g]'), 'game over screen');
    await p.click('[data-a=g]'); await wait(900); ok(await p.evaluate('__bk.screen==="night"&&__bk.g.night===1'), 'play again starts a new run');
  }
}
await b.close();
console.log(errors.length ? 'PROBLEMS:\n' + [...new Set(errors)].join('\n') : 'all good'); process.exit(errors.length ? 1 : 0);
