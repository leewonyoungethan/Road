// Autopilot used for balance runs and trailer capture (dev builds only).
import { hyp, rand, TAU, wrapA } from './util.js';
export class Bot {
  constructor() { this.input = { mx: 0, mz: 0, aim: 0, slam: false, dash: false, breath: false, atk: false, device: 'bot' }; this.t = 0; this.wait = 0; }
  think(g, dt) {
    const p = g.p, I = this.input; I.slam = I.dash = I.grab = false; this.gt = (this.gt || 0) - dt; if (this.gt <= 0 && g.r.time > 3) { I.grab = true; this.gt = g.hold ? 0.35 : 0.9; } this.t -= dt; this.wait -= dt; const b = g.boss && !g.boss.dead ? g.boss : null;
    let ax = 0, az = 0; for (const d of g.fx.decals) { if (d.mode !== 2) continue; const dx = p.x - d.x, dz = p.z - d.z; if (d.t === 0) { const l = hyp(dx, dz); if (l < d.w / 2 + p.h * 0.35) { ax += (dx / (l || 1)) * 3; az += (dz / (l || 1)) * 3; } } else { const s = Math.sin(d.rot), c = Math.cos(d.rot), pe = dx * c - dz * s, al = dx * s + dz * c; if (Math.abs(al) < d.l / 2 + 2 && Math.abs(pe) < d.w / 2 + p.h * 0.3) { const k = pe >= 0 ? 3 : -3; ax += c * k; az -= s * k; } } }
    for (const q of g.fx.decals) if (q.t === 4 && q.life > 0.3 && q.y > 0.25) { const e = q.w / 2 - hyp(p.x - q.x, p.z - q.z); if (e > -2.6 && e < 0 && Math.random() < 0.6) I.slam = true; }
    if (this.t <= 0 || !this.goal) { this.t = 1.1; let best = null, bs = -1e9; for (const s of g.world.solids) { if (!s.live) continue; const d = hyp(s.x - p.x, s.z - p.z), v = (s.type === 'col' ? s.cells.length * 3 : s.xp) * 1.2 - d * 0.9; if (v > bs) { bs = v; best = s; } } let o = null, od = 16; for (const q of g.orbs) { const d = hyp(q.it.x - p.x, q.it.z - p.z); if (d < od && d > 3) { od = d; o = { x: q.it.x, z: q.it.z }; } } const hp = g.picks[0]; this.goal = hp ? hp : o && Math.random() < 0.55 ? o : best || { x: 0, z: 0 }; }
    let t = g.mis?.e || this.goal; if (b) { const A = Math.atan2(p.x - b.x, p.z - b.z) + 0.5, R = b.r + p.h * 0.95; t = { x: b.x + Math.sin(A) * R, z: b.z + Math.cos(A) * R }; } const dx = t.x - p.x, dz = t.z - p.z, l = hyp(dx, dz) || 1; let mx = dx / l + ax, mz = dz / l + az; const m = hyp(mx, mz) || 1; I.mx = mx / m; I.mz = mz / m; if (b && l < 0.8 && !ax) I.mx = I.mz = 0;
    const e = b || g.nearestEnemy(p.h * 5); I.aim = e ? Math.atan2(e.x - p.x, e.z - p.z) : Math.atan2(dx, dz); I.breath = p.firing ? p.breath > 1 : p.breath >= 99; if (this.wait <= 0 && p.slamCd <= 0 && (g.enemies.some((q) => q.type !== 'civ' && hyp(q.x - p.x, q.z - p.z) < p.h * 1.5) || Math.random() < dt)) { I.slam = true; this.wait = rand(0.4, 1.4); } if (p.dashCd <= 0 && (ax || az) && Math.random() < 0.1) I.dash = true;
  }
}
