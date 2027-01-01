// Store screenshots from real play: the balance bot builds a run, the browser renders it.
// node tools/screens.mjs [outDir] [WxH] [locale] [scene,scene]   scenes: kraken swarm leviathan web storm eye build
import { createRequire } from 'module';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { Game } from '../src/sim/sim.js';
import { build, playNight, makeRnd } from './bot.mjs';
const { chromium } = createRequire(process.env.PW_FROM || '/opt/x.js')('playwright');
const out = process.argv[2] || 'steam/screenshots', [W, H] = (process.argv[3] || '1920x1080').split('x').map(Number), loc = process.argv[4] || 'ko-KR', only = process.argv[5]?.split(',');
const want = { kraken: 5, swarm: 8, leviathan: 10, web: 12, storm: 14, eye: 15, build: 12 };
const omens = { 14: 'storm', 8: 'swarm' };
mkdirSync(out, { recursive: true });

// Find runs that reach the deep nights and keep the save from just before each scene (cached between calls).
const cache = tmpdir() + '/beamkeeper-saves.json';
const saves = existsSync(cache) && !process.env.FRESH ? JSON.parse(readFileSync(cache, 'utf8')) : {};
if (!Object.keys(saves).length) {
  const nights = new Set(Object.values(want));
  for (let seed = 1; seed < 60 && Object.keys(saves).length < nights.size; seed++) {
    const g = new Game({ seed, keeper: ['haru', 'glass', 'merchant'][seed % 3] }), rnd = makeRnd(seed), mine = {};
    while (g.phase !== 'over' && g.night <= 15) {
      if (g.night > 1) build(g, 0.9, rnd);
      if (nights.has(g.night) && g.optics.length >= 5) mine[g.night] = JSON.parse(JSON.stringify(g));
      g.startNight(omens[g.night] || 'calm'); playNight(g, 0.9, rnd);
      if (g.phase === 'win') break;
    }
    if (g.night > 15 || g.phase === 'win') for (const n in mine) saves[n] ||= mine[n];
  }
  writeFileSync(cache, JSON.stringify(saves));
}

// Runs in the page: plays the night forward with an auto-aimed beam, then leaves the cursor on the best angle.
const stage = ({ name, omen, secs }) => {
  const k = window.__bk, g = k.g, v = k.world, segs = [], lit = [];
  g.startNight(omen);
  const hit = (s, e) => { const ox = e.x - s.x, oz = e.z - s.z, t = ox * s.dx + oz * s.dz; return t > 0 && t < s.L && Math.abs(ox * s.dz - oz * s.dx) < s.w + e.r; };
  const aimAt = (show) => {
    let bs = -1, best = 0;
    for (let i = 0; i < 72; i++) {
      const a = i / 72 * Math.PI * 2; g.trace(a, false, segs, lit);
      let s = Math.min(segs.length, 30) * show;
      for (const e of g.enemies) for (const q of segs) if (hit(q, e)) s += (e.boss ? 4 : 1) / (3 + Math.hypot(e.x, e.z));
      if (s > bs) { bs = s; best = a; }
    }
    return best;
  };
  const N = secs * 30; let aim = 0;
  for (let i = 0; i < N; i++) {
    if (i % 8 === 0) aim = aimAt(i > N - 40 ? 0.05 : 0.01);
    g.hp = Math.max(g.hp, g.maxHp * 0.8); if (g.boss) g.boss.hp = Math.max(g.boss.hp, g.boss.max * 0.55);
    for (const e of g.enemies) if (!e.boss) e.hp = Math.max(e.hp, e.max * 0.3);
    g.step(1 / 30, { aim, focus: false });
    if (i < N - 14) g.events.length = 0;
  }
  const q = v.project(Math.cos(aim) * 12, 0.5, Math.sin(aim) * 12); k.mouse.x = q[0]; k.mouse.y = q[1];
  g.events = g.events.filter((e) => !['hurt', 'boss', 'night'].includes(e.t)); v.hurt = v.shake = v.dawn = v.build = 0;
  document.querySelector('#banner').innerHTML = '';
  return name;
};

const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const url = new URL('../dist/index.html', import.meta.url).href;
await Promise.all(Object.entries(want).filter(([name]) => !only || only.includes(name)).map(async ([name, n]) => {
  if (!saves[n]) return console.log('no run for night', n);
  const c = await b.newContext({ viewport: { width: W, height: H }, locale: loc }), p = await c.newPage();
  p.setDefaultTimeout(90000); p.on('pageerror', (e) => console.log('ERR', name, e.message));
  await p.goto(url); await p.waitForFunction('window.__bk');
  await p.evaluate((run) => {
    const S = window.__bk.S; S.run = run; S.meta.best = 1; S.set.manualq = 1;
    for (const t of ['story', 'h_aim', 'h_mirror', 'h_focus', 'h_flare', 'h_buy', 'h_preview', 'h_rotate', 'h_ship']) S.meta.tips[t] = 1;
    localStorage.setItem('beamkeeper.v1', JSON.stringify(S));
  }, saves[n]);
  await p.reload(); await p.waitForFunction('window.__bk'); await p.evaluate('window.__noBlur=true');
  await p.click('[data-a=cont]'); await p.waitForTimeout(name === 'build' ? 7000 : 3000);
  if (name === 'build') {
    await p.evaluate(() => {
      const { g, world: v, mouse } = window.__bk; let most = 0, a = 0;
      for (let i = 0; i < 90; i++) { const s = []; g.trace(i / 90 * 6.283, false, s, [], true); if (s.length > most) { most = s.length; a = i / 90 * 6.283; } }
      const q = v.project(Math.cos(a) * 7, 0.5, Math.sin(a) * 7); mouse.x = q[0]; mouse.y = q[1];
    });
  } else {
    await p.click('[data-a=start]'); await p.evaluate(stage, { name, omen: omens[n] || 'calm', secs: { kraken: 17, leviathan: 19, eye: 13 }[name] || 21 });
  }
  await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/${name}.png` });
  console.log(name, await p.evaluate('__bk.g.segs.length+" beams, "+__bk.g.enemies.length+" foes"')); await c.close();
}));
await b.close();
