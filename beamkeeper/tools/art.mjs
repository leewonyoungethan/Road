// Steam graphics from the game itself: a staged scene, a wordmark, every size Steamworks asks for.
// node tools/art.mjs [raw]     writes steam/art/*.png|jpg and steam/icon.png (raw: only the uncropped scenes)
import { createRequire } from 'module';
import { mkdirSync } from 'fs';
const { chromium } = createRequire(process.env.PW_FROM || '/opt/x.js')('playwright');
const root = new URL('..', import.meta.url), at = (p) => new URL(p, root).pathname, only = process.argv[2];
mkdirSync(at('steam/art'), { recursive: true }); mkdirSync(at('release/art'), { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

// shot: canvas size, camera (distance, target z, target x, pitch, yaw, fov), lighthouse beam angle, kraken place
const shots = {
  wide: { w: 1920, h: 1080, cam: [25, -5.5, 2.5, 0.27, 0.12], fov: 40, slot: [5, 3], foe: [5, -20], s: 2, turn: 0.1 },
  tall: { w: 1200, h: 1800, cam: [31, -2, 2, 0.3, 0.1], fov: 42, slot: [4.5, 4], foe: [3.5, -22], s: 2, turn: 0.1 },
  hero: { w: 1920, h: 620, cam: [23, -7, 2, 0.24, 0.1], fov: 34, slot: [6, 2], foe: [13, -24], s: 2, turn: 0.1 },
};
async function stage(name, o) {
  const p = await b.newPage({ viewport: { width: o.w, height: o.h } }); p.setDefaultTimeout(90000);
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(new URL('dist/index.html', root).href); await p.waitForFunction('window.__bk');
  await p.evaluate((o) => {
    const k = window.__bk; window.__noBlur = true; for (const t of ['story', 'h_aim', 'h_mirror', 'h_focus', 'h_flare', 'h_buy', 'h_preview', 'h_rotate', 'h_ship']) k.S.meta.tips[t] = 1;
    k.begin({ seed: 7, keeper: 'haru', tide: 0 }); k.S.set.nums = 0;
  }, o);
  await p.waitForTimeout(700);
  await p.evaluate((o) => {
    const k = window.__bk, g = k.g, v = k.world;
    g.night = 5; k.startNight(); g.enemies.length = 0;
    for (let i = 0; i < 30 * 9 && !g.boss; i++) g.step(1 / 30, { aim: 0, focus: false });
    const e = g.boss; g.enemies = [e]; e.h = 0; g.events.length = 0; e.x = o.foe[0]; e.z = o.foe[1]; e.h = Math.atan2(-e.z, -e.x) + o.turn; e.age = 5;
    // a prism on the buoy nearest the wanted spot, throwing a fan of colour
    const { SLOTS } = k, near = SLOTS.map((q, i) => [Math.hypot(q.x - o.slot[0], q.z - o.slot[1]), i]).sort((a, b) => a[0] - b[0])[0][1], q = SLOTS[near];
    Object.assign(g.optics[0], { id: 'prism', lv: 3, slot: near });
    const seg = (x, z, a, L, c, from, w = 0.5, P = 90) => ({ x, z, dx: Math.cos(a), dz: Math.sin(a), L, P, w, c, from, to: -1, end: from >= 0, n: from >= 0 ? 1 : 0 });
    const A = Math.atan2(q.z, q.x), R = Math.hypot(q.x, q.z), to = Math.atan2(e.z - q.z, e.x - q.x);
    g.segs = [{ ...seg(0, 0, A, R, [1, 0.86, 0.55], -1), to: near, end: false }, ...[[1, 0.25, 0.2], [1, 0.62, 0.2], [0.35, 1, 0.55], [0.25, 0.75, 1], [0.7, 0.45, 1]].map((c, i) => seg(q.x, q.z, to + (i - 2) * 0.33, 30, c, near, 0.42, 110))];
    k.paused = true; document.querySelector('#ui').style.display = 'none'; document.querySelector('#fx').style.display = 'none';
    const P = v.pose.bind(v); v.pose = () => { v.cam.fov = o.fov; P(...o.cam); }; v.dawn = v.dawnTo = 0; v.hurt = v.shake = 0;
    const F = v.frame.bind(v), M = v.cr.mesh; v.frame = (...a) => { for (const m of v.optics.values()) { const u = m.userData; u.x = q.x; u.z = q.z; u.y = 0; } M.scale.setScalar(o.s); M.position.set(e.x * (1 - o.s), 0, e.z * (1 - o.s)); F(...a); };
  }, o);
  await p.waitForTimeout(2500); await p.screenshot({ path: at(`release/art/${name}.png`) }); await p.close();
}
await Promise.all(Object.entries(shots).map(([n, o]) => stage(n, o)));
if (only !== 'raw') await import('./art-compose.mjs').then((m) => m.compose(b, at));
await b.close();
