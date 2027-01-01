// Road companions: one painted animal walks with you, fights in its own way and grows with every season.
import { TAU, clamp, damp, dist, lerp, rnd } from './util.js';
import { COL, ARENA_W as AW, ARENA_H as AH } from './const.js';

export const PETS = [
  { id: 'magpie', g: '鵲', c: '#1b1a20', n: ['까치', 'Magpie'], d: ['엽전을 물어 오고, 적 사이를 누비며 쪼아 댑니다.', 'Fetches coins and darts from enemy to enemy.'] },
  { id: 'dog', g: '犬', c: '#8a7f6d', n: ['삽살개', 'Sapsaree'], d: ['가장 센 적에게 달려들어 물고 늘어집니다. 물린 적은 기절합니다.', 'Leaps at the strongest enemy and stuns it with a bite.'] },
  { id: 'haetae', g: '獅', c: '#c98a10', n: ['새끼 해태', 'Haetae Cub'], d: ['날아오는 탄환을 삼킵니다. 배가 차면 불덩이를 뱉습니다.', 'Swallows bullets near you. Once full, it spits a great fireball.'] },
  { id: 'goldtoad', g: '蟾', c: '#b98312', n: ['금두꺼비', 'Golden Toad'], d: ['적이 몰린 곳으로 뛰어올라 찍어 누르고 엽전을 떨굽니다.', 'Jumps onto crowds, flattens them and shakes out coins.'] },
  { id: 'kit', g: '狐', c: '#c8321f', n: ['새끼 구미호', 'Fox Kit'], d: ['당신이 그은 획을 옆에서 그대로 따라 긋습니다.', 'Copies every stroke you draw, right beside you.'] },
];
export const PET = Object.fromEntries(PETS.map(p => [p.id, p]));
export const petLv = d => (d.rush ? 1 + Math.floor((d.rush - 1) / 2) : 1 + Math.min(3, d.chapter));
export function makePet(G, id, lv) { return { id, lv, x: G.P.x - 70, y: G.P.y + 20, t: 0, cd: 1.5, st: 0, stT: 0, face: 1, z: 0, full: 0, sq: 0, mv: 0 }; }
const live = e => !e.dead && e.born >= 0.5 && !e.hide && !e.down;
const at = (e, x, y) => (e.segs ? e.segs.reduce((m, s) => (dist(s.x, s.y, x, y) < dist(m.x, m.y, x, y) ? s : m)) : e);
function crowd(G, x, y, r, R) { let b = null, bn = 0; for (const e of G.foes) { if (!live(e) || dist(e.x, e.y, x, y) > r) continue; let n = e.boss ? 4 : 1; for (const f of G.foes) if (f !== e && live(f) && dist(e.x, e.y, f.x, f.y) < R) n++; if (n > bn) { bn = n; b = e; } } return b; }

export function petTick(G, q, dt) {
  const P = G.P, dmg = G.st.dmg * (0.55 + 0.25 * q.lv); q.t += dt; q.sq = Math.max(0, q.sq - dt * 5); const ox = q.x; if (P.st === 'dead') return;
  const fight = G.state === 'fight' && !G.trial, home = (k = 5) => { q.x = damp(q.x, P.x - P.face * 78, k, dt); q.y = damp(q.y, P.y + 22, k, dt); }, run = (x, y, v) => { const d = dist(q.x, q.y, x, y), s = v * dt; if (d <= s) { q.x = x; q.y = y; return true; } q.x += ((x - q.x) / d) * s; q.y += ((y - q.y) / d) * s; return false; };
  const bite = (e, m, o = {}) => { const s = at(e, q.x, q.y); q.sq = 1; G.slash(s.x, s.y, rnd(TAU), 0.8); G.snd('hit', 2); G.hurt(e, dmg * m, { a: Math.atan2(s.y - P.y, s.x - P.x), kb: 130, x: s.x, y: s.y }); if (o.stun && !e.boss) e.stun = Math.max(e.stun, o.stun); G.addUlt(0.5); };
  if (fight) q.cd -= dt;
  if (q.id === 'magpie') {
    if (q.st === 1) { const e = q.tg; if (!e || !live(e)) q.tg = null; else { const s = at(e, q.x, q.y); if (run(s.x, s.y, 1350)) { bite(e, 0.75); q.seen.add(e); q.n--; q.tg = null; } }
      if (!q.tg) { let b = null, bd = 420; if (q.n > 0) for (const f of G.foes) if (live(f) && !q.seen.has(f)) { const d = dist(f.x, f.y, q.x, q.y); if (d < bd) { bd = d; b = f; } } q.tg = b; if (!b) { q.st = 0; q.cd = 2.5; } } }
    else { const c = G.coins.find(k => !k.mag && k.t > 0.3 && dist(k.x, k.y, P.x, P.y) > 120); if (c) { if (run(c.x, c.y, 950)) { c.mag = 1; q.sq = 1; for (const k of G.coins) if (dist(k.x, k.y, c.x, c.y) < 150) k.mag = 1; } } else home(); if (fight && q.cd <= 0) { const e = G.near(P.x, P.y, 560); if (e) { q.st = 1; q.tg = e; q.n = 2 + q.lv; q.seen = new Set(); } else q.cd = 0.5; } }
  } else if (q.id === 'dog') {
    if (q.st === 1) { const e = q.tg; if (!e || !live(e) || (q.stT -= dt) < 0) { q.st = 0; q.cd = 1; } else { const s = at(e, q.x, q.y); q.z = Math.abs(Math.sin(q.t * 14)) * 16; if (run(s.x, s.y, 920)) { bite(e, 2.1, { stun: 1.1 + 0.2 * q.lv }); G.shakeBy(5); q.st = 0; q.cd = 2.9; q.z = 0; } } }
    else { home(); q.z *= 0.8; if (fight && q.cd <= 0) { let b = null; for (const e of G.foes) if (live(e) && dist(e.x, e.y, P.x, P.y) < 640 && (!b || e.hp > b.hp)) b = e; if (b) { q.st = 1; q.tg = b; q.stT = 2; } else q.cd = 0.5; } }
  } else if (q.id === 'haetae') {
    home(6); if (fight) { q.eat = (q.eat || 0) - dt; if (q.eat <= 0) { let b = null, bd = 150 + 25 * q.lv; for (const s of G.shots) if (s.foe && s.t < 90) { const d = dist(s.x, s.y, P.x, P.y); if (d < bd) { bd = d; b = s; } } if (b) { b.t = 99; G.rib.push({ pts: [{ x: b.x, y: b.y }, { x: lerp(b.x, q.x, 0.5), y: lerp(b.y, q.y, 0.5) - 20 }, { x: q.x, y: q.y }], zap: 1, gold: 1, t: 0, life: 0.18, w: 7 }); q.full++; q.sq = 1; q.eat = 0.34 - 0.05 * q.lv; G.snd('pop'); } } if (q.cd <= 0) { q.cd = 1; q.full++; }
      if (q.full >= 6) { const e = crowd(G, P.x, P.y, 680, 200); if (e) { q.full = 0; q.sq = 1; const s = at(e, q.x, q.y), x = s.x, y = s.y; G.snd('roar'); for (let i = 1; i < 9; i++) G.part('flame', lerp(q.x, x, i / 9), lerp(q.y, y, i / 9), 0, -30, 46, 0, 0.25 + i * 0.03, COL.red, 0.9, 0); G.later(0.16, () => { G.boom(x, y, 190 + 15 * q.lv, 1.9 * (0.7 + 0.3 * q.lv), COL.red); G.area(x, y, 200, f => G.ignite(f)); G.shakeBy(9); }); } } }
  } else if (q.id === 'goldtoad') {
    if (q.st === 1) { q.stT += dt / 0.5; const k = clamp(q.stT); q.x = lerp(q.ox, q.tx, k); q.y = lerp(q.oy, q.ty, k); q.z = Math.sin(k * Math.PI) * 210; if (k >= 1) { q.st = 0; q.z = 0; q.cd = 3.4; q.sq = 1; const R = 135 + 15 * q.lv; let n = 0; G.snd('slam'); G.shakeBy(10); G.ringFx(q.x, q.y, R, COL.gold); G.area(q.x, q.y, R, e => { n++; G.hurt(e, dmg * 1.5, { col: COL.gold, a: Math.atan2(e.y - q.y, e.x - q.x), kb: 260 }); if (!e.boss) e.stun = Math.max(e.stun, 0.6); }); for (let i = 0; i < Math.min(3, Math.ceil(n / 3)); i++) G.coins.push({ x: q.x, y: q.y, vx: rnd(-200, 200), vy: rnd(-260, -40), t: 0, k: 'coin' }); } }
    else { home(4); q.z = Math.abs(Math.sin(q.t * 7)) * 12 * Math.min(1, q.mv); if (fight && q.cd <= 0) { const e = crowd(G, P.x, P.y, 620, 180); if (e) { const s = at(e, q.x, q.y); q.st = 1; q.stT = 0; q.ox = q.x; q.oy = q.y; q.tx = clamp(s.x, 60, AW - 60); q.ty = clamp(s.y, 60, AH - 60); } else q.cd = 0.5; } }
  } else { home(6); q.z = Math.abs(Math.sin(q.t * 10)) * 9 * Math.min(1, q.mv); }
  const v = (q.x - ox) / Math.max(dt, 1e-4); q.mv = damp(q.mv, Math.min(1, Math.abs(v) / 90), 8, dt); if (Math.abs(v) > 30) q.face = Math.sign(v); else if (!q.st) q.face = P.face;
}
// the fox kit repeats the stroke from where it stands
export function petStroke(G, q, pts) { if (q.id !== 'kit' || G.trial) return; const o = pts[0], dx = q.x - o.x || 60, dy = q.y - o.y, L = Math.hypot(dx, dy) || 1, k = 92 / L; G.ghost(pts.map(p => ({ x: p.x + dx * k, y: p.y + dy * k })), 0.38 + 0.12 * q.lv, 0.22, 'kit'); q.sq = 1; }
