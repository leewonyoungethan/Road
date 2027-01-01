import { Game } from '../src/sim.js';
import { WEAPONS } from '../src/data.js';
import { layout } from '../src/layout.js';
const { hypot, cos, sin, PI } = Math;
// Plays like a person: looks ahead, picks the safest of 16 directions, sometimes reacts late (skill 0..1).
export function run({ seed, keeper = 'saemi', level = 0, garden = {}, skill = 0.6, endless = false, maxT = 1500, onStep }) {
  const g = new Game({ seed, keeper, level, garden, layout, endless }), R = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(seed + 7); let mv = [0, 0], think = 0; const log = [];
  while (g.time < maxT && g.phase !== 'over' && g.phase !== 'win') {
    if ((think -= 1 / 30) <= 0) {
      think = 0.08 + (1 - skill) * 0.22; const p = g.p; let bs = -1e9; for (let i = 0; i <= 16; i++) { const a = (i / 16) * 2 * PI, s = i === 16 ? 0 : 1, cx = cos(a) * s, cz = sin(a) * s; let v = 0; for (const la of [0.25, 0.55, 0.9]) { const x = p.x + cx * 6 * la, z = p.z + cz * 6 * la; for (const e of g.foes) { const d = hypot(e.x + cos(e.h) * e.sp * la * 0.6 - x, e.z + sin(e.h) * e.sp * la * 0.6 - z) - e.r; if (d < 3) v -= (3 - d) ** 2 * (e.d.boss ? 3 : 1); } for (const o of g.orbs) { const d = hypot(o.x + o.vx * la - x, o.z + o.vz * la - z); if (d < 1.6) v -= (1.6 - d) * 14; } for (const q of g.zones) { if (q.k === 'warn' && hypot(q.x - x, q.z - z) < q.r + 0.6) v -= 24; if (q.k === 'lane') { const t = (x - q.x) * cos(q.a) + (z - q.z) * sin(q.a), w = Math.abs((x - q.x) * sin(q.a) - (z - q.z) * cos(q.a)); if (t > -1 && t < q.L && w < q.r + 0.6) v -= 24; } } if (hypot(x, z) > 47) v -= (hypot(x, z) - 47) * 3; }
        let gx = 0; for (const k of g.picks) { const d = hypot(k.x - p.x, k.z - p.z); gx += ((k.x - p.x) * cx + (k.z - p.z) * cz) / (d + 1) * 7; } let bd = 99, bg = null; for (const k of g.gems) { const d = hypot(k.x - p.x, k.z - p.z); if (d < bd) { bd = d; bg = k; } } if (bg) gx += ((bg.x - p.x) * cx + (bg.z - p.z) * cz) / (bd + 1) * 5; for (const b of g.lay.buds) if (!b.on) gx += ((b.x - p.x) * cx + (b.z - p.z) * cz) / (hypot(b.x - p.x, b.z - p.z) + 1) * 1.5; v += gx + R() * (1 - skill) * 22; if (v > bs) { bs = v; mv = [cx, cz]; } }
      let th = 0; for (const e of g.foes) if (hypot(e.x - p.x, e.z - p.z) < 1.9 + e.r) th++; if (th > 4 - skill * 2 && R() < skill) g.dash(...mv); let n = 0; g.nearAll((e, d) => { if (d < 120) n++; }); if (n > 22 || g.p.hp < 40 || g.boss) g.burst();
    }
    g.step(1 / 30, { x: mv[0], z: mv[1], aim: null });
    while (g.pend > 0) { g.pend--; const c = g.choices(); let b = c[0], bv = -1; for (const q of c) { let v = q.k === 'w' ? 3 : q.k === 'c' ? 2 : 0.5; if (q.lv > 1) v += 1.2; if (q.k === 'c' && g.weapons.some((w) => WEAPONS[w.id].evo === q.id)) v += 1.5; v += R() * (1.5 + (1 - skill) * 4); if (v > bv) { bv = v; b = q; } } g.take(b); log.push([g.time | 0, g.stage]); }
    while (g.chests.length) { g.chests.pop(); g.openChest(); } for (const e of g.events) if (e.t === 'clear') g.nx = 1; onStep?.(g); g.events.length = 0; if (g.nx) { g.nx = 0; g.goNext(); }
  }
  return { g, log };
}
