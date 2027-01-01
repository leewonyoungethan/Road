// Draws the state of a Game with the Renderer.
import { ARENA_W as AW, ARENA_H as AH, VIEW_H, COL } from './const.js';
import { SP } from './art.js';
import { TAU, clamp, lerp, smooth, ease, dist, resample } from './util.js';
import { drawWarn } from './enemies.js';
import { MV } from './moves.js';

const fr = (n, t, sp = 7) => SP[n][Math.floor(Math.abs(t) * sp) % SP[n].length];
const INKC = [0.1, 0.09, 0.12];

export function viewSize(r, k = 1) { const a = r.canvas.width / r.canvas.height; let h = VIEW_H, w = h * a; if (w < 840) { w = 840; h = w / a; } return { w: w / k, h: h / k }; }

export function applyStamps(r, G, raw) {
  const now = []; G.stamps = G.stamps.filter(s => { if (s.delay > 0) { s.delay -= raw; return true; } now.push(s); return false; });
  if (now.length) { r.beginStamp(); for (const s of now) { if (s.rib) { r.ribbon(s.rib, t => s.w * (0.35 + 0.65 * Math.min(1, t * 7)) * (0.5 + 0.5 * Math.min(1, (1 - t) * 4)), s.col, s.a, { dry: t => 0.12 + 0.72 * t, u: s.rib[0].x }); continue; } const q = SP[s.spr]?.[0]; if (!q) continue; const k = s.s / Math.max(q.w, q.h); r.spr(q, s.x, s.y, q.w * k, q.h * k, s.rot, s.col, s.a, s.rev); } r.endStamp(); }
  if (G.erase || G.erasePath) { r.beginStamp(true); const E = G.erase; if (E) r.spr(SP.soft[0], E.x, E.y, E.s * 1.5, E.s * 1.5, 0, [0, 0, 0], 1, 0.95); if (G.erasePath) for (let i = 0; i < G.erasePath.length; i += 3) { const p = G.erasePath[i]; r.spr(SP.soft[0], p.x, p.y, 190, 190, 0, [0, 0, 0], 0.9, 0.7); } r.endStamp(); G.erase = G.erasePath = null; }
}

export function renderGame(r, G, raw) {
  const pal = G.pal, c = G.cam, t = G.t; r.pal = pal; r.time = t; applyStamps(r, G, raw);
  let { w, h } = viewSize(r, c.z); let x = c.x + c.sx, y = c.y + c.sy; G.vw = w; G.vh = h;
  if (c.zc > 0) { const a = r.canvas.width / r.canvas.height, H = Math.max(AH * 1.07, (AW * 1.05) / a), W = H * a; w = lerp(w, W, c.zc); h = lerp(h, H, c.zc); x = lerp(x, AW / 2, c.zc); y = lerp(y, AH / 2, c.zc); }
  r.view = { x, y, w, h };
  r.paper({ all: G.all, ink: lerp(0.76, 0.88, c.zc || 0), void: G.void });
  const P = G.P; if (!P) return; const S = G.S, ink = pal.ink, fade = 1 - (c.zc || 0);
  // ground effects
  for (const z of G.zones) { if (z.t < 0) continue; const a = Math.min(1, z.t * 6) * Math.min(1, (z.life - z.t) * 3);
    if (z.k === 'pool') { const s = SP['splat' + ((z.seed * 7 | 0) % 8)][0]; r.spr(s, z.x, z.y, z.r * 3, z.r * 2.5, z.seed, ink, 0.42 * a, 0, 0, 1); }
    if (z.k === 'magma') { const s = SP['splat' + ((z.seed * 7 | 0) % 8)][0]; r.spr(s, z.x, z.y, z.r * 3, z.r * 2.7, z.seed, COL.red, 0.72 * a, 0, 0, 1); r.spr(s, z.x, z.y, z.r * (2 + 0.15 * Math.sin(t * 6)), z.r * 1.8, z.seed + 1, COL.gold, 0.8 * a, 0, 0, 1); }
    if (z.k === 'bfire') { const s = SP['splat' + ((z.seed * 7 | 0) % 8)][0]; r.spr(s, z.x, z.y, z.r * 2.6, z.r * 2.2, z.seed, ink, 0.55 * a, 0, 0, 1); }
  }
  for (const z of G.zones) { const a = Math.min(1, Math.max(0, z.t) * 6) * Math.min(1, (z.life - z.t) * 3);
    if (z.k === 'ward') { r.poly(z.poly, COL.gold, 0.2 * a + 0.05 * a * Math.sin(t * 5)); r.ribbon(z.poly.concat([z.poly[0]]), () => 6, COL.gold, 0.95 * a, { kind: 1 }); const g = SP['g陣'][0], k = Math.min(150, z.r * 1.1); r.spr(g, z.x, z.y, k, k, 0, COL.gold, 0.4 * a, 0, 0, 1); }
    if (z.k === 'vortex') for (let j = 0; j < 4; j++) { const q = []; for (let i = 0; i <= 26; i++) { const u = i / 26, k = u * 5.2 - t * 11 + j * 1.571, R = z.r * (1 - z.t * 0.55) * (0.12 + 0.88 * u); q.push({ x: z.x + Math.cos(k) * R, y: z.y + Math.sin(k) * R * 0.86 }); } r.ribbon(q, u => 4 + 24 * u * (1 - u) * 3, j % 2 ? ink : COL.seal, 0.75 * a, { dry: () => 0.35, u: j * 50 }); }
  }
  for (const p of G.props) drawProp(r, G, p, t, fade);
  for (const s of G.steles) { const q = SP.stele[0], done = s.n >= s.need, pu = s.t; r.spr(SP.shadow[0], s.x, s.y + 62, 130, 44, 0, ink, 0.3 * fade, 0, 0, 1); ringP(r, s.x, s.y, 96 + pu * 30 + Math.sin(t * 3) * 4, done ? COL.gold : COL.red, done ? 0.35 : 0.7, 2.5, (s.n / s.need)); r.spr(q, s.x, s.y, q.w * (1 + pu * 0.15), q.h * (1 + pu * 0.15), 0, done ? COL.gold : COL.red, fade, pu * 0.5); }
  for (const e of G.foes) { if (e.dead || (e.hide && !e.z)) continue; const sh = e.boss ? e.shadow : [e.r * 1.15, e.r * 0.42, e.r * 1.25]; if (!sh) continue; const k = e.z ? 1 - e.z / 480 : 1; r.spr(SP.shadow[0], e.x, e.y + sh[2], sh[0] * 2.3 * k, sh[1] * 2.3 * k, 0, pal.dark ? [0, 0, 0] : ink, (e.born < 1 ? e.born : 1) * 0.36, 0, 0, 1); }
  if (P.st !== 'dead') r.spr(SP.shadow[0], P.x, P.y + 50, 84, 30, 0, pal.dark ? [0, 0, 0] : ink, 0.4 * fade, 0, 0, 1);
  for (const q of G.tele) drawWarn(r, G, q);
  for (const k of G.coins) { const s = k.k === 'peach' ? SP.peach[0] : SP.coin[0], sq = k.k === 'peach' ? 1 : Math.abs(Math.cos(k.t * 5)) * 0.8 + 0.2; r.spr(s, k.x, k.y + Math.sin(k.t * 4) * 3, s.w * 0.62 * sq, s.h * 0.62, 0, COL.red, 1); }
  for (const g of G.rib) if (!g.zap && !g.cut && !g.ring && !g.edge) strokeRib(r, G, g);
  // twin threads
  for (const e of G.foes) if (e.pair2 && !e.dead && !e.pair2.dead && e.uid < e.pair2.uid && e.born >= 1) { const q = e.pair2, pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push({ x: lerp(e.x, q.x, k), y: lerp(e.y, q.y, k) + Math.sin(k * Math.PI) * 26 + Math.sin(t * 6 + k * 9) * 5 }); } r.ribbon(pts, () => 2.2, COL.red, e.down || q.down ? 0.35 : 0.9, { kind: 1 }); }
  if (G.trial) drawTrial(r, G, G.trial, t, fade);
  // actors, back to front
  const act = G.foes.filter(e => !e.dead).map(e => ({ y: e.y + (e.boss ? 30 : 0), e })); act.push({ y: P.y + 46, p: 1 }); if (G.pet) act.push({ y: G.pet.y + 26, q: G.pet }); act.sort((a, b) => a.y - b.y);
  for (const a of act) a.p ? drawPlayer(r, G, P, t, fade) : a.q ? drawPet(r, G, a.q, t, fade) : drawFoe(r, G, a.e, t);
  for (const z of G.zones) { if (z.t < 0) continue; const a = Math.min(1, z.t * 6) * Math.min(1, (z.life - z.t) * 3); if (z.k === 'fire' || z.k === 'bfire') { const n = z.k === 'fire' ? 1 : 3; for (let i = 0; i < n; i++) { const s = fr('flame', t + z.seed + i * 0.37, 9), o = i * 2.1 + z.seed, d = n > 1 ? z.r * 0.5 : 6; r.spr(s, z.x + Math.cos(o) * d, z.y + Math.sin(o) * d * 0.7 - 14, s.w * (0.72 + 0.1 * Math.sin(t * 8 + z.seed)), s.h * 0.78 * a, 0, z.k === 'fire' ? COL.red : ink, a * 0.95); } } if (z.k === 'storm') { const s = SP.cloud[0]; r.spr(s, z.x + Math.sin(t * 2) * 8, z.y - 92, s.w * (z.r / 105), s.h * (z.r / 125), 0, COL.blue, 0.88 * a); ringP(r, z.x, z.y, z.r, COL.blue, 0.4 * a, 2); } }
  for (const s of G.shots) { if (s.foe) { const q = fr('bullet', s.t + s.x * 0.01, 8), k = (s.r / 15) * (s.t < 0.15 ? s.t / 0.15 : 1); r.spr(q, s.x, s.y, q.w * 0.92 * k, q.h * 0.92 * k, 0, COL.red, 1); } else if (s.k === 'wave') { const a = Math.atan2(s.vy, s.vx), q = SP.wave[0], o = 1 - (s.t / s.life) ** 2; r.spr(q, s.x, s.y, q.w * 1.15, q.h * 1.05, a, pal.fill, o * 0.9, 0, 0, 1); r.spr(q, s.x, s.y, q.w, q.h * 0.95, a, s.fire ? COL.red : ink, o, 0, 0, 1); if (s.fire) { const f = fr('flame', s.t, 12); r.spr(f, s.x, s.y, 46, 60, a - 1.57, COL.red, o); } } else { const a = Math.atan2(s.vy, s.vx), q = s.k === 'ice' ? SP.ice[0] : SP.drop1[0]; s.k === 'ice' ? r.spr(q, s.x, s.y, 20, 42, a + Math.PI / 2, COL.blue, 1) : r.spr(q, s.x, s.y, 48, 26, a, s.k === 'gold' ? COL.gold : ink, 1, 0, 0, 1); } }
  for (const f of G.flings) { const s = fr(f.spr, t, 6), k = 1 - Math.max(0, f.t / f.life - 0.7) * 2; r.spr(SP.soft[0], f.x - f.vx * 0.03, f.y - f.vy * 0.03, f.r * 4, f.r * 4, 0, ink, 0.35, 0, 0, 1); r.spr(s, f.x, f.y, s.w * f.sc * k, s.h * f.sc * k, f.rot, COL.red, 1, -0.25, 0, 0, f.face < 0); }
  for (const g of G.ghosts) drawGhost(r, G, g, t);
  if (S) drawPreview(r, G, S, t);
  for (const g of G.rib) { const k = g.t / g.life; if (g.edge) { const W = u => g.w * 0.5 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)) ** 0.5; r.ribbon(g.pts, u => W(u) + 5, ink, 1 - k, { dry: () => k * 0.9 }); r.ribbon(g.pts, W, g.col, 1 - k, { dry: () => k * 0.9 }); }
    if (g.zap) { const a = 1 - k; r.ribbon(g.pts, () => g.w, g.gold ? COL.gold : COL.blue, a * 0.85, { kind: 4 }); r.ribbon(g.pts, () => g.w * 0.38, pal.dark ? [1, 1, 1] : [0.86, 0.95, 1], a, { kind: 1 }); }
    if (g.ring) { const e = ease.outCubic(k); const q = SP.ring[0]; r.spr(q, g.x, g.y, g.r * 2.5 * e, g.r * 2.5 * e, g.x, g.col, (1 - k) * 0.9, 0, 0, 1); ringP(r, g.x, g.y, g.r * e, g.col, (1 - k) * 0.8, 9 * (1 - k)); }
    if (g.cut) { const a = 1 - k * k; r.ribbon(g.pts, u => g.w * 2 * (1 - k * 0.6) * Math.sin(Math.PI * clamp(u, 0.02, 0.98)), ink, a, { kind: 1 }); r.ribbon(g.pts, u => g.w * (1 - k) * Math.sin(Math.PI * clamp(u, 0.02, 0.98)), pal.dark ? [1, 1, 0.92] : [1, 0.98, 0.92], a, { kind: 1 }); } }
  for (const p of G.parts) { const s = SP[p.spr]; if (!s) continue; const q = s[Math.floor(p.t * 10) % s.length], k = p.t / p.life, a = p.a * (1 - k * k), m = p.s / Math.max(q.w, q.h); r.spr(q, p.x, p.y, q.w * m * (1 - k * 0.3), q.h * m * (1 - k * 0.3), p.rot, p.col, a, 0, 0, p.flat); }
  for (const s of G.seals) { const k = s.t / 0.7, e = s.t < 0.09 ? lerp(2.1, 1, s.t / 0.09) : 1, a = s.t < 0.35 ? 1 : 1 - (s.t - 0.35) / 0.35; if (s.poly) { const q = s.poly.concat([s.poly[0]]); r.poly(s.poly, COL.seal, 0.2 * (1 - k)); r.ribbon(q, () => 6 * (1 - k), COL.seal, 1 - k, { kind: 1 }); } if (s.n) r.spr(SP[s.white ? 'g白' : 'g印'][0], s.x, s.y, s.s * 0.72 * e, s.s * 0.72 * e, -0.06, s.white ? pal.fill : COL.seal, a * 0.94, 0, 0, 1); }
  for (const n of G.nums) drawNum(r, G, n);
  // screen-space moods
  if (S) r.overlay(1, [...(pal.dark ? [0, 0, 0] : INKC), S.ult ? 0.94 : 0.8], S.ult ? 1 : smooth(0, 0.2, S.t) * 0.7); else r.overlay(1, [...(pal.dark ? [0, 0, 0.02] : [0.25, 0.18, 0.1]), 0.3 * fade], 0.25);
  if (G.fever > 0) r.overlay(1, [0.86, 0.32, 0.06, (0.34 + 0.1 * Math.sin(t * 9)) * Math.min(1, G.fever * 2)], 0.85);
  const low = G.run && G.run.hp <= 1 && G.state === 'fight' ? 0.34 + 0.16 * Math.sin(t * 5) : 0, hu = Math.max(0, G.hurtT || 0) * 1.3; if (low + hu > 0) r.overlay(1, [0.72, 0.13, 0.08, clamp(low + hu)], 0.75);
  if (G.state === 'dead') r.overlay(0, [...INKC, clamp(G.stT / 2.4) * 0.82]);
  if (G.invertT > 0 && G.opt.flash) r.invert(); r.flush();
}
function ringP(r, x, y, R, c, a, w, part = 1) { const q = [], n = 40; for (let i = 0; i <= n; i++) { const k = (i / n) * TAU - Math.PI / 2; q.push({ x: x + Math.cos(k) * R, y: y + Math.sin(k) * R }); } r.ribbon(q, () => w, c, part < 1 ? a * 0.45 : a, { kind: 1 }); if (part < 1 && part > 0) r.ribbon(q.slice(0, Math.ceil(n * part) + 1), () => w * 2.4, c, a, { kind: 1 }); }

function strokeRib(r, G, g) {
  const D = g.D; let pts = g.pts; if (D && G.D === D) pts = pts.slice(0, D.i + 1); else if (D && D.cut) pts = pts.slice(0, D.cut + 1); if (pts.length < 2) return; const k = g.t / g.life;
  const W = t => g.w * 0.55 * (0.3 + 0.7 * Math.min(1, t * 9)) * (0.25 + 0.75 * Math.min(1, (1 - t) * 5)); r.ribbon(pts, t => W(t) + 5, G.pal.fill, 0.75 * (1 - k), { dry: t => 0.1 + k * 0.9 + t * 0.3 }); r.ribbon(pts, W, g.col, 1, { dry: t => clamp(0.1 + 0.42 * t + k * 1.1, 0, 1.25), u: g.seed * 40, alpha: () => 1 - k * k });
  if (D && G.D === D) { const n = pts.length, h = pts.slice(Math.max(0, n - 16)); r.ribbon(h, t => 11 * t, COL.red, 0.9, { kind: 1 }); }
}
function drawPreview(r, G, S, t) {
  const pts = S.pts.length > 220 ? S.pts.filter((_, i) => i % 2 === 0 || i === S.pts.length - 1) : S.pts, w = G.st.width * (S.ult ? 1.7 : 1), pal = G.pal; for (const l of S.loops) { r.poly(l, COL.seal, 0.2 + 0.07 * Math.sin(t * 9)); r.ribbon(l.concat([l[0]]), () => 5, COL.seal, 0.95, { kind: 1 }); }
  if (pts.length > 1) { r.ribbon(pts, () => w * 0.55, pal.ink, 0.2, { kind: 1 }); r.ribbon(pts, u => w * 0.3 * (0.4 + 0.6 * Math.min(1, u * 8)), pal.ink, 0.95, { dry: () => 0.18, u: 7 }); r.ribbon(pts, () => 2.2, S.dry ? COL.red : COL.gold, 0.95, { kind: 2 }); }
  const q = G.S.pts[G.S.pts.length - 1], b = SP.tip[0], a = Math.sin(t * 13) * 0.05 + 0.34, m = S.ult ? 1.7 : 1.05; for (const e of G.foes) if (!e.dead && !e.hide && e.born >= 0.5 && !e.segs && !e.down) { let hit = false; for (let i = 1; i < S.pts.length && !hit; i += 2) if (dist(S.pts[i].x, S.pts[i].y, e.x, e.y) < e.r + w / 2 + 6) hit = true; if (hit) { const bad = e.loop && !S.ult && !S.loops.length; ringP(r, e.x, e.y, e.r + 15 + Math.sin(t * 12) * 2, bad ? COL.blue : COL.red, 0.95, 3); } }
  if (S.mv) { const g = SP['g' + MV[S.mv].g][0], z = 64 + 4 * Math.sin(t * 9); r.spr(g, q.x - 52, q.y - 52, z, z, -0.06, COL.seal, 0.95, 0, 0, 1); }
  if (G.trial) for (const [L, ok] of [[G.trial.marks, 1], [G.trial.bad, 0]]) for (const o of L) { let hit = false; for (let i = 1; i < S.pts.length && !hit; i++) if (dist(S.pts[i].x, S.pts[i].y, o.x, o.y) < 44) hit = true; if (hit) ringP(r, o.x, o.y, 54 + Math.sin(t * 12) * 2, ok ? COL.gold : COL.red, 1, 5); }
  for (const o of G.props) if (!(o.cd > 0)) { let hit = false; for (let i = 1; i < S.pts.length && !hit; i += 2) if (dist(S.pts[i].x, S.pts[i].y, o.x, o.y) < w / 2 + 34) hit = true; if (hit) ringP(r, o.x, o.y, 62 + Math.sin(t * 12) * 2, COL.gold, 0.95, 3); }
  r.spr(b, q.x + 24 * m, q.y - 50 * m, b.w * m, b.h * m, a, COL.red, 1);
}
function drawProp(r, G, p, t, fade) { const s = SP[p.k][0], h = s.h * 0.5 - 8, on = !(p.cd > 0), sq = p.sq || 0, al = Math.min(1, p.t * 3) * fade; r.spr(SP.shadow[0], p.x, p.y + h - 4, s.w * 1.1, 40, 0, G.pal.dark ? [0, 0, 0] : G.pal.ink, 0.4 * al, 0, 0, 1); if (on) r.spr(SP.soft[0], p.x, p.y, s.h * 1.5, s.h * 1.5, 0, p.k === 'lantern' ? COL.red : COL.gold, (0.3 + 0.1 * Math.sin(t * 3 + p.x)) * al, 0, 0, 1); r.spr(s, p.x, p.y, s.w, s.h, Math.sin(t * 26) * 0.1 * sq, COL.red, al * (on ? 1 : 0.5), sq * 0.5); }
function drawPet(r, G, q, t, fade) { if (fade < 0.02) return; const n = SP['pet_' + q.id], s = n[Math.floor(q.t * (q.mv > 0.3 || q.st ? 11 : 3.5)) % n.length], k = (0.8 + 0.1 * q.lv) * (1 + q.sq * 0.18), fly = q.id === 'magpie' ? 26 + Math.sin(t * 5) * 5 : 0, y = q.y - q.z - fly; r.spr(SP.shadow[0], q.x, q.y + 24, 70 * k, 24 * k, 0, G.pal.dark ? [0, 0, 0] : G.pal.ink, 0.35 * fade, 0, 0, 1); if (q.id === 'haetae' && q.full > 2) r.spr(SP.soft[0], q.x, y, 130, 130, 0, COL.red, Math.min(1, q.full / 6) * 0.5 * fade, 0, 0, 1); if (q.lv > 2) r.spr(SP.soft[0], q.x, y, 120, 120, 0, COL.gold, 0.35 * fade, 0, 0, 1); r.spr(s, q.x, y, s.w * k, s.h * k * (1 - q.sq * 0.1), Math.sin(t * 4) * 0.03, COL.red, fade, 0, 0, 0, q.face < 0); }
function drawTrial(r, G, T, t, fade) {
  for (const m of T.marks) { m.t = Math.max(0, m.t - 0.03); const s = SP.target[0], k = 0.86 + m.t * 0.35 + 0.03 * Math.sin(t * 3 + m.x); r.spr(SP.shadow[0], m.x, m.y + 42, 80, 26, 0, G.pal.dark ? [0, 0, 0] : G.pal.ink, 0.3 * fade, 0, 0, 1); r.spr(SP.soft[0], m.x, m.y, 150, 150, 0, COL.gold, (m.hit ? 0.9 : 0.35) * fade, 0, 0, 1); r.spr(s, m.x, m.y, s.w * k, s.h * k, 0, m.hit ? COL.gold : COL.red, fade, m.t * 0.6); }
  for (const m of T.bad) { m.t = Math.max(0, m.t - 0.03); const s = fr('thorn', t + m.seed, 5); r.spr(SP.shadow[0], m.x, m.y + 36, 74, 24, 0, G.pal.ink, 0.3 * fade, 0, 0, 1); r.spr(s, m.x, m.y, s.w * (1 + m.t * 0.3), s.h * (1 + m.t * 0.3), 0, COL.red, fade, m.t); ringP(r, m.x, m.y, 46, COL.red, 0.5 * fade, 2); }
}
function drawPlayer(r, G, P, t, fade) {
  if (P.st === 'dead' || fade < 0.02) return; const blink = P.inv > 0 && P.inv < 1.3 && G.hitsTaken && G.calmT < 1.3 && Math.floor(t * 18) % 2, D = G.D, mv = Math.hypot(P.vx, P.vy) > 50, a = (blink ? 0.35 : 1) * fade;
  if (G.edge || G.tier) r.spr(SP.soft[0], P.x, P.y, 190 + 40 * (G.tier || 0), 190 + 40 * (G.tier || 0), 0, G.edge ? COL.gold : COL.red, (G.edge ? 0.5 : 0.13 * G.tier) * a * (0.85 + 0.15 * Math.sin(t * 8)), 0, 0, 1);
  r.ribbon(P.sash, u => 7.5 * (1 - u * 0.55), COL.red, a, { kind: 1, byIndex: 1 });
  let s = D || P.dodge > 0 ? fr('p_dash', t, 10) : mv ? fr('p_run', P.anim, 10) : fr('p_idle', P.anim, 5); const sx = G.S ? 0.95 : 1; r.spr(s, P.x, P.y - 6, s.w * sx, s.h * (G.S ? 1.04 : 1), 0, COL.red, a, 0, 0, 0, P.face < 0);
  if (G.ward > 0 || G.rope) { const c = SP.charm[0]; for (let i = 0; i < (G.ward > 0 && G.rope ? 2 : 1); i++) { const q = t * 2.4 + i * Math.PI; r.spr(c, P.x + Math.cos(q) * 54, P.y - 8 + Math.sin(q) * 20, c.w * 0.55, c.h * 0.55, Math.sin(t * 3) * 0.2, COL.red, a); } }
  const k = G.st.ink ? G.ink / G.st.ink : 1, hot = G.fever > 0; if (G.state === 'fight') { const X = P.x, Y = P.y + 66, W = 44; r.line(X - W, Y, X + W, Y, 5, G.pal.fill, 0.85); r.line(X - W, Y, X + W, Y, 3.2, G.pal.ink, 0.22); if (k > 0.02) r.line(X - W, Y, X - W + 2 * W * k, Y, 3.4, G.inkDeny > 0 && Math.floor(t * 20) % 2 ? COL.red : hot ? COL.gold : k < 0.14 ? COL.red : G.pal.ink, 1); }
}
function drawFoe(r, G, e, t) {
  const pal = G.pal; if (e.hide) return;
  if (e.born < 1 && !e.boss) { const k = e.born, s = SP['splat' + (e.uid % 8)][0], z = e.r * 5 * Math.min(1, k * 2.4) * (k > 0.7 ? 1 - (k - 0.7) * 1.6 : 1); r.spr(s, e.x, e.y + e.r * 0.5, z, z * 0.62, e.seed, e.elite ? COL.red : pal.ink, 0.75, 0, 0, 1); if (k < 0.45) return; const q = fr(e.spr, t, 6), m = ease.outBack(clamp((k - 0.45) / 0.55)); r.spr(q, e.x, e.y + (1 - m) * 26, q.w * e.sc, q.h * e.sc * m, 0, COL.red, 1, -0.5 * (1 - m), 0, 0, e.face < 0); return; }
  if (e.boss) { if (e.born < 1) { const k = e.born; for (let i = 0; i < 3; i++) { const s = SP['splat' + (i * 2 + 1)][0], z = 620 * ease.outCubic(Math.min(1, k * 1.7)) * (1 - 0.18 * i) * (k > 0.8 ? 1 - (k - 0.8) * 3 : 1); r.spr(s, e.x, e.y, z, z * 0.8, i + t * 0.1, i === 1 ? COL.red : pal.ink, 0.5, 0, 0, 1); } if (k < 0.55) return; } e.draw(r); status(r, G, e, t); return; }
  const frozen = e.frz > 0, s = frozen ? SP[e.spr][0] : fr(e.spr, t + e.seed, e.fly ? 9 : 6), sq = e.sq || 0, bob = e.fly ? Math.sin(t * 4 + e.seed) * 7 - 12 : 0, wob = frozen ? 0 : Math.sin(e.t * 6 + e.seed) * 0.035, y = e.y - 6 * e.sc + bob - (e.z || 0), sh = e.st === 1 && ['egg', 'crow', 'general', 'fox'].includes(e.kind) ? Math.sin(t * 60) * 2.5 : 0;
  if (e.elite) r.spr(SP.soft[0], e.x, y, e.r * 6, e.r * 6, 0, COL.red, 0.42 + 0.1 * Math.sin(t * 5), 0, 0, 1);
  if (e.down) { r.spr(s, e.x, e.y + 14, s.w * 0.95, s.h * 0.35, 0, COL.red, 0.55, -0.4); ringP(r, e.x, e.y, 34, COL.red, 0.8, 3, clamp(1 - e.down / 3)); return; }
  let rot = wob; if (e.kind === 'crow' && e.st === 2) rot = Math.cos(e.a) < 0 ? e.a + Math.PI : e.a; r.spr(s, e.x + sh, y, s.w * e.sc * (1 + sq * 0.22), s.h * e.sc * (1 - sq * 0.16), rot, e.elite ? [0.85, 0.16, 0.1] : COL.red, 1, e.flash, 0, 0, (e.kind === 'crow' && e.st === 2 ? Math.cos(e.a) < 0 : e.face < 0)); status(r, G, e, t);
  if (e.shield > 0) { ringP(r, e.x, y, e.r * 1.5 + Math.sin(t * 4) * 3, COL.blue, 0.85, 3.4); r.spr(SP.soft[0], e.x, y, e.r * 4, e.r * 4, 0, COL.blue, 0.2, 0, 0, 1); }
  if (e.loop) { const q = []; for (let i = 0; i <= 26; i++) { const k = (i / 26) * TAU + t * 0.7; q.push({ x: e.x + Math.cos(k) * (e.r * 1.95), y: y + Math.sin(k) * (e.r * 1.95) }); } r.ribbon(q, () => 2.4, COL.blue, 0.75, { kind: 2 }); }
  if (e.armor) { const c = SP.coin[0]; r.spr(c, e.x - e.r * 1.1, y - e.r * 1.5, c.w * 0.5, c.h * 0.5, 0, COL.red, 1); }
  if (e.hp < e.max && (e.elite || e.max > 24)) { const W = e.r * 1.1, Y = y - e.r * 1.9 * e.sc; r.line(e.x - W, Y, e.x + W, Y, 4.6, pal.ink, 0.9); r.line(e.x - W, Y, e.x - W + 2 * W * clamp(e.hp / e.max), Y, 2.8, COL.red, 1); }
}
function status(r, G, e, t) {
  const R = e.boss ? Math.min(e.r, 70) : e.r; if (e.frz > 0) for (let i = 0; i < 3; i++) { const q = SP.ice[0], a = i * 2.1 + e.seed; r.spr(q, e.x + Math.cos(a) * R * 0.8, e.y + R * 0.45 + Math.sin(a) * 9, q.w * 0.62 * e.sc, q.h * 0.72 * e.sc, Math.cos(a) * 0.35, COL.blue, 0.92); }
  else if (e.chillT > 0) { const q = SP.flake[0]; for (let i = 0; i < Math.max(1, e.chill || 1); i++) { const a = t * 1.5 + i * 2.1; r.spr(q, e.x + Math.cos(a) * R * 1.1, e.y - R + Math.sin(a) * 8, 17, 17, t, COL.blue, 0.9, 0, 0, 1); } }
  if (e.stun > 0 && !e.boss && !(e.frz > 0)) for (let i = 0; i < 3; i++) { const a = t * 7 + i * 2.1, q = SP.petal[0]; r.spr(q, e.x + Math.cos(a) * 24, e.y - R * 1.6 + Math.sin(a) * 7, 12, 12, a, COL.gold, 1, 0, 0, 1); }
}
function drawGhost(r, G, g, t) {
  if (g.t < 0) { if (g.kind === 'echo') r.ribbon(g.pts, () => 3, G.pal.ink, 0.4, { kind: 2 }); return; } const pts = g.pts.slice(0, g.i + 1), al = 1 - (g.fade || 0) / 0.4; if (pts.length < 2) return; const W = G.st.width * 0.42;
  if (g.kind === 'dragon') { const tail = resample(pts.slice(-46), 16), n = tail.length; if (n < 3) return; r.ribbon(tail, u => 30 * Math.min(1, u * 2.4) + 4, G.pal.ink, al, { kind: 1 }); r.ribbon(tail, u => 30 * Math.min(1, u * 2.4), [0.32, 0.6, 0.86], al, { kind: 3, z: 0.1 }); const h = SP.imugihead[0], A = Math.atan2(tail[n - 1].y - tail[n - 2].y, tail[n - 1].x - tail[n - 2].x), l = Math.cos(A) < 0; r.spr(h, tail[n - 1].x, tail[n - 1].y, h.w * 0.72, h.h * 0.72, l ? A + Math.PI : A, COL.blue, al, 0, 0, 0, l); return; }
  const c = g.kind === 'kit' ? COL.red : g.kind === 'shadow' ? [0.28, 0.2, 0.4] : g.kind === 'echo' ? (G.pal.dark ? [0.5, 0.5, 0.6] : [0.42, 0.42, 0.48]) : G.pal.ink; r.ribbon(pts, u => W * (0.3 + 0.7 * Math.min(1, u * 8)) * (0.3 + 0.7 * Math.min(1, (1 - u) * 5)), c, 0.85 * al, { dry: u => 0.35 + 0.3 * u + (1 - al) * 0.6 }); void t;
}
function drawNum(r, G, n) {
  const k = n.t / n.life; if (n.seal) { const e = n.t < 0.1 ? lerp(2.4, 1, n.t / 0.1) : 1, a = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1; r.spr(SP[n.seal][0], n.x - 46, n.y, n.s * e, n.s * e, -0.08, n.sc || COL.seal, a, 0, 0, 1); digits(r, String(n.big), n.x + 22, n.y, n.s * 1.15 * e, COL.seal, a, G); return; }
  const s = 34 * n.s * (k < 0.16 ? 0.6 + (k / 0.16) * 0.6 : 1.2 - 0.2 * Math.min(1, (k - 0.16) * 5)), a = k > 0.55 ? 1 - (k - 0.55) / 0.45 : 1; digits(r, n.v + (n.crit ? '!' : ''), n.x, n.y - ease.outCubic(k) * 42, s, n.col || G.pal.ink, a, G);
}
function digits(r, s, x, y, h, col, a, G) { const w = h * 0.46, x0 = x - ((s.length - 1) * w) / 2; for (let p = 0; p < 2; p++) for (let i = 0; i < s.length; i++) { const q = SP['n' + s[i]]?.[0]; if (!q) continue; if (!p) for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) r.spr(q, x0 + i * w + dx, y + dy, h * 0.714, h, 0, G.pal.fill, a * 0.8, 0, 0, 1); else r.spr(q, x0 + i * w, y, h * 0.714, h, 0, col, a, 0, 0, 1); } }
