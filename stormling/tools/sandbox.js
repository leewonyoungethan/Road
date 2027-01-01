import { View } from '../src/gfx/view.js'; import { BIOMES } from '../src/world/biomes.js'; import { U } from '../src/gfx/shared.js';
const p = new URLSearchParams(location.search), q = (k, d) => (p.has(k) ? +p.get(k) : d); window.__shot = 1;
const v = new View(document.getElementById('c'), q('q', 2)); const t0 = performance.now(); const w = v.load(BIOMES[q('b', 0)], q('seed', 7)); console.log('gen ms', performance.now() - t0, 'objs', w.objs.length, 'pieces', w.pieces.top);
const R = q('R', 1.2), x = q('x', w.start.x), z = q('z', w.start.z), y = w.h(x, z); U.uStorm.value.set(x, y, z, R * 2.6 + 1.5);
v.camera(1, { x, y: y + R * 2, z }, { snap: 1, dist: q('d', 14 + R * 9), pitch: q('p', 0.8), yaw: q('yaw', 0) });
let t = q('t', 10); for (let i = 0; i < 20; i++) v.storm.update(0.05, { x, y, z, R, vx: q('vx', 0), vz: 0, camYaw: v.yaw, tier: q('tier', 0) }); v.storm.setMood(p.get('mood') || 'calm', 9);
for (let i = 0; i < 3; i++) { v.storm.update(0.016, { x, y, z, R, vx: q('vx', 0), vz: 0, camYaw: v.yaw, tier: q('tier', 0) }); v.frame(0.016, t += 0.016); }
console.log('calls', v.r.info.render.calls, 'tris', v.r.info.render.triangles); window.__ready = 1;
