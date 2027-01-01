// Behaviours for regular spirits. Each gets (game, enemy, dt, player).
import { TAU, damp, dist, rnd, clamp, lerp } from './util.js';
import { ARENA_W as AW, ARENA_H as AH, COL } from './const.js';

const go = (e, a, sp, dt, k = 5) => { e.vx = damp(e.vx, Math.cos(a) * sp, k, dt); e.vy = damp(e.vy, Math.sin(a) * sp, k, dt); e.x += e.vx * dt; e.y += e.vy * dt; };
const to = (e, P) => Math.atan2(P.y - e.y, P.x - e.x);
const next = (e, s, t) => { e.st = s; e.stT = t; };
const orbit = (e, P, want, dt, sp = e.sp) => { const d = dist(e.x, e.y, P.x, P.y), a = to(e, P); e.dir ||= rnd() < 0.5 ? -1 : 1; if (e.x < 90 || e.y < 90 || e.x > AW - 90 || e.y > AH - 90) { if (!(e.turn > 0)) { e.dir *= -1; e.turn = 1; } } e.turn = (e.turn || 0) - dt; go(e, a + (d > want + 50 ? 0.35 : d < want - 50 ? Math.PI - 0.6 : 1.45) * e.dir, sp, dt, 3); };
const lunge = (G, e, dt, P, o) => { // shared telegraph -> dash -> recover cycle
  e.stT -= dt;
  if (e.st === 1) { e.vx *= 0.8; e.vy *= 0.8; return true; }
  if (e.st === 2) { e.x += Math.cos(e.a) * o.speed * dt; e.y += Math.sin(e.a) * o.speed * dt; if (e.stT <= 0) next(e, 3, o.rest); return true; }
  if (e.st === 3) { e.vx *= 0.9; e.vy *= 0.9; if (e.stT <= 0) next(e, 0, rnd(o.cd, o.cd * 1.7)); return true; }
  if (e.stT <= 0 && dist(e.x, e.y, P.x, P.y) < o.range) { e.a = to(e, P); next(e, 1, 9); const L = o.speed * o.time; G.warnLine(e, e.x, e.y, e.x + Math.cos(e.a) * L, e.y + Math.sin(e.a) * L, e.r * 0.9, o.warn, () => next(e, 2, o.time)); G.snd('warn'); return true; }
  return false;
};

export const AI = {
  blob(G, e, dt, P) { const hop = 0.55 + 0.9 * Math.max(0, Math.sin(e.t * 5.4)); go(e, to(e, P) + Math.sin(e.t * 1.7 + e.seed) * 0.4, e.sp * hop * 1.25, dt, 9); },
  egg(G, e, dt, P) { if (!lunge(G, e, dt, P, { range: 330, speed: 900, time: 0.36, warn: 0.62, rest: 0.8, cd: 1.3 })) go(e, to(e, P), e.sp, dt); },
  crow(G, e, dt, P) { if (!lunge(G, e, dt, P, { range: 560, speed: 1150, time: 0.5, warn: 0.6, rest: 0.35, cd: 1.8 })) orbit(e, P, 340, dt); },
  wisp(G, e, dt, P) { orbit(e, P, 360, dt); if ((e.stT -= dt) <= 0) { e.stT = rnd(2.3, 3.2); const a = to(e, P), n = e.elite ? 5 : G.cfg.chapter > 0 ? 3 : 1; for (let i = 0; i < n; i++) G.shoot(e.x, e.y, a + (i - (n - 1) / 2) * 0.22, 215); G.snd('shot'); e.sq = 1; } },
  thorn(G, e, dt, P) { if (e.bounce > 0) return; go(e, to(e, P), e.sp * (1 + 0.5 * Math.sin(e.t * 2)), dt, 2.5); },
  toad(G, e, dt, P) {
    e.stT -= dt; if (e.st === 0 && e.stT <= 0) { const d = Math.min(dist(e.x, e.y, P.x, P.y), 420), a = to(e, P); e.ox = e.x; e.oy = e.y; e.tx = clamp(e.x + Math.cos(a) * d, 60, AW - 60); e.ty = clamp(e.y + Math.sin(a) * d, 60, AH - 60); const R = 98 * (e.elite ? 1.5 : 1); next(e, 1, 0.45); G.warnCircle(e, e.tx, e.ty, R, 1, () => { G.strikeCircle(e.tx, e.ty, R); G.snd('slam'); G.shakeBy(7); G.ringFx(e.tx, e.ty, R, G.pal.ink); G.stampDot('splat3', e.tx, e.ty, R * 1.7, 0.25); e.soft = 0; e.z = 0; next(e, 0, rnd(1, 1.9)); if (e.elite) G.ring(e.tx, e.ty, 10, 200); }); }
    else if (e.st === 1 && e.stT <= 0) { next(e, 2, 0.55); e.soft = 1; } else if (e.st === 2) { const t = clamp(1 - e.stT / 0.55); e.x = lerp(e.ox, e.tx, t); e.y = lerp(e.oy, e.ty, t); e.z = Math.sin(t * Math.PI) * 130; }
  },
  drown(G, e, dt, P) {
    e.stT -= dt; if (e.st === 0) { go(e, to(e, P), e.sp, dt); if (e.stT <= 0) { next(e, 1, 1.1); e.hide = 1; G.puff(e.x, e.y, 8, G.pal.ink); G.stampDot('splat1', e.x, e.y, 120, 0.3); } }
    else if (e.st === 1 && e.stT <= 0) { const x = P.x + P.vx * 0.25, y = P.y + P.vy * 0.25; e.x = clamp(x, 60, AW - 60); e.y = clamp(y, 60, AH - 60); next(e, 2, 9); G.warnCircle(null, e.x, e.y, 76, 0.75, () => { if (e.dead) return; e.hide = 0; G.strikeCircle(e.x, e.y, 76); G.ringFx(e.x, e.y, 76, G.pal.ink); G.puff(e.x, e.y, 14, G.pal.ink); G.snd('boom'); e.sq = 1; next(e, 0, rnd(2.6, 4)); }); }
  },
  twin(G, e, dt, P) { const q = e.pair2; let a = to(e, P); if (q && !q.dead) { const d = dist(e.x, e.y, q.x, q.y); if (d < 130) a = Math.atan2(e.y - q.y, e.x - q.x) * 0.5 + a * 0.5; if (d > 360) a = Math.atan2(q.y - e.y, q.x - e.x); if (q.down) a = Math.atan2(q.y - e.y, q.x - e.x); } go(e, a, e.sp * (0.8 + 0.4 * Math.sin(e.t * 4)), dt, 4); },
  totem(G, e, dt) { e.stT -= dt; if (e.stT <= 0) { if (e.st < 3) { e.st++; e.stT = 0.28; G.ring(e.x, e.y - 20, e.elite ? 12 : 8, 170, e.t * 0.9); e.sq = 1; } else { e.st = 0; e.stT = 2.5; } } },
  fox(G, e, dt, P) {
    e.stT -= dt; if (e.st === 0) { orbit(e, P, 330, dt); if (e.stT <= 0) { next(e, 1, 0.35); e.a = to(e, P); } } else if (e.st === 1) { if (e.stT <= 0) { const a = to(e, P), n = e.elite ? 7 : 5; for (let i = 0; i < n; i++) G.shoot(e.x, e.y, a + (i - (n - 1) / 2) * 0.2, 250); G.snd('shot'); next(e, 2, 0.3); } }
    else if (e.stT <= 0) { G.puff(e.x, e.y, 8, COL.red); const a = to(e, P) + rnd(1.2, 5); e.x = clamp(P.x + Math.cos(a) * 340, 70, AW - 70); e.y = clamp(P.y + Math.sin(a) * 300, 70, AH - 70); G.puff(e.x, e.y, 8, COL.red); e.sq = 1; next(e, 0, rnd(1.5, 2.4)); }
  },
  scare(G, e, dt, P) { orbit(e, P, 420, dt); if ((e.stT -= dt) <= 0) { e.stT = 4.6; if (G.foes.length < 22) for (let i = 0; i < (e.elite ? 3 : 2); i++) { const c = G.spawn('crow', e.x + rnd(-50, 50), e.y - 30, { fast: 1, free: 1 }); c.stT = rnd(0.8, 1.6); } G.ringFx(e.x, e.y, 80, COL.gold); } },
  mask(G, e, dt, P) { orbit(e, P, 380, dt); if ((e.stT -= dt) <= 0) { e.stT = 4; let n = 0; for (const f of G.foes) if (f !== e && !f.boss && f.kind !== 'mask' && !f.loop && dist(f.x, f.y, e.x, e.y) < 330 && n++ < 4) f.shield = 1; if (n) { G.ringFx(e.x, e.y, 330, COL.blue); G.snd('block'); } } },
  reaper(G, e, dt, P) {
    e.stT -= dt; if (e.st === 0) { go(e, to(e, P), e.sp, dt); if (e.stT <= 0) { G.puff(e.x, e.y, 10, G.pal.ink); e.hide = 1; next(e, 1, 0.5); } }
    else if (e.st === 1 && e.stT <= 0) { const s = rnd() < 0.5 ? -1 : 1; e.x = clamp(P.x + s * rnd(190, 260), 70, AW - 70); e.y = clamp(P.y + rnd(-130, 130), 70, AH - 70); e.hide = 0; e.sq = 1; G.puff(e.x, e.y, 10, G.pal.ink); const a = to(e, P), L = 560; next(e, 2, 9); G.warnLine(e, e.x - Math.cos(a) * 80, e.y - Math.sin(a) * 80, e.x + Math.cos(a) * L, e.y + Math.sin(a) * L, 34, 0.78, t => { G.strikeLine(t.x, t.y, t.x2, t.y2, 34); G.rib.push({ pts: [{ x: t.x, y: t.y }, { x: lerp(t.x, t.x2, 0.5), y: lerp(t.y, t.y2, 0.5) + 14 }, { x: t.x2, y: t.y2 }], t: 0, life: 0.3, w: 60, col: COL.red, seed: 1 }); G.snd('slash', 0.5); G.shakeBy(5); next(e, 0, rnd(1.8, 2.8)); }); }
  },
  general(G, e, dt, P) { if (!lunge(G, e, dt, P, { range: 420, speed: 760, time: 0.55, warn: 0.85, rest: 1, cd: 1.7 })) go(e, to(e, P), e.sp, dt); },
  goldie(G, e, dt, P) { e.soft = 1; e.left -= dt; const d = dist(e.x, e.y, P.x, P.y); let a = Math.atan2(e.y - P.y, e.x - P.x) + Math.sin(e.t * 1.3 + e.seed) * 0.9; const px = (AW / 2 - e.x) / AW, py = (AH / 2 - e.y) / AH, w = Math.max(Math.abs(px), Math.abs(py)) * 2.6; a = Math.atan2(Math.sin(a) + py * w * 2, Math.cos(a) + px * w * 2); go(e, a, e.sp * (d < 330 ? 1.25 : 0.6), dt, 5); if (rnd() < dt * 1.2) G.coins.push({ x: e.x, y: e.y, vx: rnd(-60, 60), vy: -80, t: 0, k: 'coin' }); if (e.left <= 0) { e.dead = true; G.puff(e.x, e.y, 16, COL.gold); G.ringFx(e.x, e.y, 90, COL.gold); G.snd('pop'); } },
  snow(G, e, dt, P) { orbit(e, P, 400, dt); if ((e.stT -= dt) <= 0) { e.stT = rnd(3, 4); const a = to(e, P); G.snd('warn'); for (let i = 1; i <= 7; i++) { const x = e.x + Math.cos(a) * i * 92, y = e.y + Math.sin(a) * i * 92; G.warnCircle(e, x, y, 46, 0.5 + i * 0.1, () => { G.strikeCircle(x, y, 46); G.part('ice', x, y - 24, 0, 0, 100, rnd(-0.2, 0.2), 0.45, COL.blue, 1, 0); G.snd('ice'); }); } } },
};
export function drawWarn(r, G, t) {
  const p = clamp(t.t / t.dur), c = COL.red; if (t.k === 'line') { const a = Math.atan2(t.y2 - t.y, t.x2 - t.x), nx = -Math.sin(a) * t.w, ny = Math.cos(a) * t.w; r.line(t.x, t.y, t.x2, t.y2, t.w, c, 0.13 + 0.1 * p); r.line(t.x, t.y, lerp(t.x, t.x2, p), lerp(t.y, t.y2, p), t.w, c, 0.24); for (const s of [-1, 1]) r.line(t.x + nx * s, t.y + ny * s, t.x2 + nx * s, t.y2 + ny * s, 2.6, c, 0.75, 1); }
  else { const q = []; for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU; q.push({ x: t.x + Math.cos(a) * t.r, y: t.y + Math.sin(a) * t.r }); } r.poly(q, c, 0.13 + 0.08 * p); r.poly(q.map(v => ({ x: lerp(t.x, v.x, p), y: lerp(t.y, v.y, p) })), c, 0.24); q.push(q[0]); r.ribbon(q, () => 3, c, 0.8, { kind: 1 }); }
}
