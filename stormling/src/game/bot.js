// A simple player used for the title-screen demo and for automated balance runs.
import { hyp, rand, angDiff, pick } from '../core/util.js'; import { CARD } from './data.js';
export class Bot {
  constructor(g, o = {}) { this.g = g; this.o = o; this.t = 0; this.a = 0; this.tg = null; }
  drive(dt) {
    const g = this.g, p = g.p, i = g.input; this.t -= dt; if (this.t <= 0 || (this.tg && this.tg.dead)) { this.t = 0.5; let b = null, bs = -1; const R = 16 + p.R * 7; g.w.query(p.x, p.z, R, (o, d) => { if (o.dead || o.tier > p.tier) return; const s = o.xp / (d + 6 + p.R) * rand(0.7, 1); if (s > bs) { bs = s; b = o; } }); this.tg = b || (this.tg && !this.tg.dead ? this.tg : g.w.objs.find((o) => !o.dead && o.tier <= p.tier && Math.random() < 0.02)) || { x: rand(-90, 90), z: rand(-90, 90) }; }
    let dx = (this.tg ? this.tg.x : 0) - p.x, dz = (this.tg ? this.tg.z : 0) - p.z; const bo = g.boss; if (bo && bo.alive) { const a = Math.atan2(p.x - bo.x, p.z - bo.z) + (this.o.sloppy ? 0.25 : 0.5), r = 42; dx = bo.x + Math.sin(a) * r - p.x; dz = bo.z + Math.cos(a) * r - p.z; } let l = hyp(dx, dz) || 1; dx /= l; dz /= l;
    if (!this.o.calm && this.o.sloppy) { i.fire = true; i.aimAuto = true; i.dash = Math.random() < 0.004; i.ult = p.ult >= 1 && !!bo; } else if (!this.o.calm) { let ex = 0, ez = 0, close = 0; for (const b of g.foes.B) { const ax = p.x - b.x, az = p.z - b.z, d = hyp(ax, az); if (d < p.R * 2.5 + 9) { const k = (1 - d / (p.R * 2.5 + 9)); ex += ax / d * k; ez += az / d * k; if (d < p.R * 1.2 + 3) close++; } } for (const z of g.foes.Z) { const ax = p.x - z.x, az = p.z - z.z, d = hyp(ax, az) || 1; if (!z.line && d < z.r + p.R) { ex += ax / d * 2; ez += az / d * 2; if (z.t > z.T * 0.7) close += 2; } } dx += ex * 1.6; dz += ez * 1.6; i.dash = close > 1 && Math.random() < 0.3; i.ult = p.ult >= 1 && (g.foes.L.length > 4 || !!bo); i.fire = g.foes.L.length > 0 || !!bo || !!g.blocked; i.aimAuto = true; } const k = this.o.calm ? 0.55 : 1; l = Math.max(1, hyp(dx, dz)); i.mx = dx / l * k; i.mz = dz / l * k;
  }
  choose() { const g = this.g, c = g.choices; return c.find((x) => x.evo) || c.find((x) => CARD[x.id].kind === 'a' && g.lv(x.id) < 5) || pick(c); }
}
