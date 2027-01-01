// Grab & throw, rampage (giant) mode and the short street missions.
import { clamp, lerp, damp, rand, pick, TAU, hyp, wrapA } from './util.js';
import { CS } from './prefabs.js';
import { T as PT } from './particles.js';
import { D } from './fx.js';
import { L, T, MISSIONS, NEWS, KAIJU } from './data.js';
import { spawnUnit } from './enemies.js';
import { resetSnacks, updateSnacks } from './snacks.js';

export const FEVER_T = 9, GIANT = 1.6;
export function resetExtras(g, run) { resetSnacks(g); g.hold = null; g.thrown = []; g.mis = null; g.misT = 14; g.fever = 0; g.misLast = g.misLast || ''; if (run) { g.fevG = 0; g.fevN = 0; g.r.fevers = 0; g.r.throws = 0; g.r.missions = 0; } g.recalc(); }

// ------------------------------------------------------------------ rampage
export const fevNeed = (g) => Math.min(760, 190 + 130 * (g.fevN || 0));
export function feedFever(g, n) { if (g.fever > 0 || !g.r) return; g.fevG = Math.min(1, (g.fevG || 0) + n / fevNeed(g)); }
export function startFever(g) {
  const p = g.p; g.fever = FEVER_T; g.fevG = 0; g.fevN++; g.r.fevers++; g.recalc(); g.evolveFx('#ffc83a'); g.fvT = 0.3; g.ui.callout(L(KAIJU[g.cfg.kaiju].fev) + '!!', 6); g.audio.play('roar_' + g.cfg.kaiju, { r: 0.8, wet: 0.5 }); g.news(NEWS.fever); g.ach('fever'); p.breath = 100; g.input.rumble(1, 1, 400);
  for (const b of g.bullets) b.life = 0; g.hitArea(p.x, p.z, p.h * 2.6, 60 * g.S.dmg, { kb: 22, src: 'fever' });
}
function endFever(g) {
  const p = g.p; g.fever = 0; g.recalc(); p.inv = 1.2; const R = p.h * 2.4; g.fx.ring(p.x, p.z, R * 1.2, { c: '#ffd23f', k: 3, life: 0.7 }); g.fx.ring(p.x, p.z, R * 0.7, { c: '#ffffff', k: 3, life: 0.5 }); g.fx.decal(D.crack, p.x, p.z, R * 1.7, { life: 8, a: 1 }); g.fx.dust(p.x, p.z, R * 0.4, 16); g.fx.kick(0.7); g.fx.hitstop(0.08); g.audio.play('slam', { r: 0.7 }); g.audio.play('boom', { r: 0.7, v: 0.8 });
  g.hitArea(p.x, p.z, R, 110 * g.S.dmg, { kb: 26, sm: 2, src: 'fever', src2: 'p' });
}
function fever(g, dt) {
  const p = g.p; if (!g.fever) { if (g.combo === 0) g.fevG = Math.max(0, g.fevG - dt * 0.03); if (g.fevG >= 1 && g.state === 'play' && g.stageClearT <= 0 && !p.air) startFever(g); return; }
  p.breath = 100; g.kj.mat.userData.u.uHitC.value.set('#ffb52e'); g.kj.st.hit = Math.max(g.kj.st.hit, 0.1 + 0.08 * Math.sin(g.r.time * 16)); g.kj.st.charge = 1;
  for (const o of g.orbs) if (!o.sp && hyp(o.it.x - p.x, o.it.z - p.z) < p.h * 4) o.sp = 0.3;
  if (Math.random() < dt * 40) { const a = rand(TAU), r = p.h * rand(0.2, 0.5); g.parts.emit({ t: PT.sparkle, x: p.x + Math.cos(a) * r, y: rand(0, p.h), z: p.z + Math.sin(a) * r, vy: rand(3, 8), s0: rand(0.5, 1.1), s1: 0, life: 0.6, c: '#ffd23f', k: 3, add: 1 }); }
  if ((g.fever -= dt) <= 0) endFever(g);
}

// ------------------------------------------------------------------ grab & throw
const WEIGHT = { tank: 1.5, rocketeer: 1.5, mech: 1.5, heli: 1.4, lasertower: 1.3, shielder: 1.3, drone: 0.9 };
export function grabTarget(g) {
  const p = g.p, reach = p.h * 0.75 + 2.4; let best = null, bs = -1e9; const see = (o, x, z, r, w) => { const d = Math.max(0, hyp(x - p.x, z - p.z) - r); if (d > reach) return; const s = w - d * 2.4 + Math.cos(wrapA(Math.atan2(x - p.x, z - p.z) - p.aim)) * 7; if (s > bs) { bs = s; best = o; } };
  for (const e of g.enemies) if (WEIGHT[e.type] && !e.elite && !e.dead && !(e.inv > 0)) see({ e }, e.x, e.z, e.r, 26);
  g.world.query(p.x, p.z, reach, (s) => { if (!s.live) return; if (s.type === 'col') see({ s }, s.x, s.z, CS / 2, 20); else if (s.def.h > 0.9) see({ s }, s.x, s.z, s.r, s.def.boom ? 25 : 12); }); return best;
}
function grab(g) {
  const p = g.p, t = grabTarget(g); if (!t) { g.audio.play('swipe', { v: 0.4, r: 1.6 }); return; } let it, w = 1, col = [0.5, 0.45, 0.4], boom = false, size = 1;
  if (t.e) { const e = t.e; e.dead = true; const i = g.enemies.indexOf(e); if (i >= 0) g.enemies.splice(i, 1); if (e.sub) g.pools.kill(e.sub); it = e.it; w = WEIGHT[e.type]; col = [0.35, 0.4, 0.45]; boom = true; size = e.r; g.r.kills++; g.addCombo(3); g.orb(e.x, 1, e.z, e.d.xp); }
  else if (t.s.type === 'col') { it = g.world.rip(t.s, 'p'); if (!it) return; w = 1.5; col = t.s.b.col; size = CS / 2; g.credit(t.s.x, 1, t.s.z, 3, 'p'); g.fx.dust(it.x, it.z, 1.6, 8); g.audio.play('break', { v: 0.8, r: 0.8 }); }
  else { const s = t.s; g.world.removeSolid(s); it = s.item; w = s.def.boom ? 1.7 : 1; col = s.col; boom = !!s.def.boom; size = Math.max(0.7, s.r); g.credit(s.x, 1, s.z, s.def.xp, 'p'); g.fx.dust(s.x, s.z, 1, 6); }
  g.pools.solid(it); const k = clamp((p.h * 0.92) / (size * 2), 0.6, 1.9); g.hold = { it, w, col, boom, size: size * k, t: 0, x: it.x, y: it.y, z: it.z, rx: it.rx || 0, s0: it.sx, s1: it.sx * k }; g.kj.st.sqV += 5; g.fx.kick(0.12); g.audio.play('swipe', { r: 0.8 }); g.audio.play('eat', { v: 0.6, r: 0.7 }); g.input.rumble(0.4, 0.4, 90);
}
function toss(g) {
  const p = g.p, H = g.hold, h = p.h; g.hold = null; p.grabCd = 0.22; let best = null, bs = 1e9; const far = 26 + h * 4;
  for (const e of g.enemies) { if (e.dead || e.type === 'civ' || e.inv > 0) continue; const d = hyp(e.x - p.x, e.z - p.z), a = Math.abs(wrapA(Math.atan2(e.x - p.x, e.z - p.z) - p.aim)); if (d > far || a > 0.42) continue; const s = d + a * 30 - (e.boss ? 14 : e.elite || e.type === 'gold' ? 10 : 0); if (s < bs) { bs = s; best = e; } }
  const aim = !best && !g.bot && g.aimPoint(); const S = 25 + h * 5; let tx, ty, tz; if (best) { const d = hyp(best.x - p.x, best.z - p.z); tx = best.x + (best.vx || 0) * d / S; tz = best.z + (best.vz || 0) * d / S; ty = (best.y || 0) + best.h * 0.45; } else { const d = aim ? clamp(hyp(aim.x - p.x, aim.z - p.z), h * 1.5 + 3, far) : 9 + h * 3; tx = p.x + Math.sin(p.aim) * d; tz = p.z + Math.cos(p.aim) * d; ty = 0.4; }
  const it = H.it, d = hyp(tx - it.x, tz - it.z), t = clamp(d / S, 0.16, 1), G = 34; g.thrown.push({ ...H, x: it.x, y: it.y, z: it.z, vx: (tx - it.x) / t, vz: (tz - it.z) / t, vy: (ty - it.y) / t + (G * t) / 2, G, life: 2.5, hit: new Set(), from: { x: p.x, z: p.z } });
  p.atkFace = 0.3; p.atkYaw = Math.atan2(tx - p.x, tz - p.z); g.kj.st.atk = 1; g.kj.st.atkSide = p.side; g.kj.st.sqV -= 6; g.r.throws++; g.fx.kick(0.18); g.audio.play('swipe', { r: 0.5, v: 1 }); g.audio.play('roar_' + g.cfg.kaiju, { r: 1.4, v: 0.3, gap: 0.8 }); g.input.rumble(0.7, 0.3, 120);
}
function land(g, q) {
  const h = g.p.h, R = (1.9 + q.size * 0.75 + h * 0.5) * (q.boom ? 1.2 : 1) * (0.6 + g.S.area * 0.4), dmg = 62 * q.w * g.S.dmg * (1 + g.lvl * 0.035) * (h / 1.9) ** 0.75, b = g.r.buildings, k = g.r.kills; let boss = false; for (const e of g.enemies) if (e.boss && hyp(e.x - q.x, e.z - q.z) < R + e.r) boss = true;
  g.pools.kill(q.it); g.hitArea(q.x, q.z, R, dmg, { kb: 18, sm: 2.1, src: 'throw', src2: 'p', y1: Math.max(q.y + 3, h * 1.05) }); g.fx.boom(q.x, Math.max(0.6, q.y), q.z, R * 0.55); g.fx.ring(q.x, q.z, R * 1.2, { c: '#fff1c8', k: 2.4, life: 0.4 }); g.fx.dust(q.x, q.z, R * 0.4, 12); g.world.spawnDebris(q.x, q.y + 0.6, q.z, q.col, 9, 8, 0.9); g.fx.kick(0.34); g.fx.hitstop(0.045); g.R.fx.shock = Math.max(g.R.fx.shock, 0.35); g.audio.play('boom', { v: 0.9, r: 0.9 }); g.audio.play('break', { v: 0.7, r: 0.8 });
  g.after(0.05, () => { const n = g.r.kills - k; if (n >= 3) { g.num(q.x, 4, q.z, L(T.strike) + ' x' + n, '#ffd23f', 1.7, 1.1); feedFever(g, n * 3); } }); if (boss || g.r.kills > k || g.r.buildings > b || q.hit.size) mission(g, 'throw'); if (!g.cfg.bot) { g.save.throws = (g.save.throws || 0) + 1; if (g.save.throws >= 50) g.ach('throw50'); }
}
function hands(g, dt, I) {
  const p = g.p, st = g.kj.st, h = p.h; p.grabCd = (p.grabCd || 0) - dt; if (I.grab) { I.grab = false; if (p.hp > 0 && p.grabCd <= 0) { if (g.hold) { if (g.hold.t > 0.5) toss(g); } else if (!p.firing) grab(g); } }
  const H = g.hold; st.carry = damp(st.carry || 0, H ? 1 : 0, 14, dt);
  if (H) { H.t = Math.min(1, H.t + dt * 5.5); const e = 1 - (1 - H.t) ** 2, it = H.it, s = lerp(H.s0, H.s1, e); it.x = lerp(H.x, p.x, e); it.z = lerp(H.z, p.z, e); it.y = lerp(H.y, p.y + h * 1.14 + Math.sin(g.r.time * 9) * 0.04 * h, e) + Math.sin(e * Math.PI) * h * 0.3; it.rx = H.rx * (1 - e); it.ry = lerp(it.ry, p.yaw, Math.min(1, dt * 9)); it.rz = Math.sin(g.r.time * 7) * 0.06; it.sx = it.sy = it.sz = s; it.dirty = true; }
  for (let i = g.thrown.length - 1; i >= 0; i--) {
    const q = g.thrown[i], it = q.it; q.life -= dt; q.vy -= q.G * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; it.x = q.x; it.y = q.y; it.z = q.z; it.rx += dt * 11; it.rz += dt * 4; it.dirty = true; g.parts.emit({ t: PT.glow, x: q.x, y: q.y + q.size * 0.5, z: q.z, s0: q.size * 2, s1: 0.2, life: 0.22, c: '#ffe2a0', k: 0.9, add: 1 }); let end = q.y <= 0.25 || q.life <= 0;
    for (const e of [...g.enemies]) { if (e.dead || q.hit.has(e) || e.inv > 0) continue; if (hyp(e.x - q.x, e.z - q.z) < e.r + q.size * 0.9 + h * 0.06 && q.y < (e.y || 0) + e.h + q.size && q.y + q.size * 2 > (e.y || 0)) { q.hit.add(e); if (e.boss || e.elite || e.type === 'gold') end = true; else g.hitEnemy(e, 40 * q.w * g.S.dmg * (1 + g.lvl * 0.035) * (h / 1.9) ** 0.75, { x: q.from.x, z: q.from.z, kb: 20, src: 'throw' }); } }
    if (!end && hyp(q.x - q.from.x, q.z - q.from.z) > h * 0.5 + 1) g.world.query(q.x, q.z, q.size * 0.5, (s) => { if (s.live && g.world.topOf(s) > q.y && (s.type === 'col' || s.def.h > 2)) end = true; }); if (end) { g.thrown.splice(i, 1); land(g, q); }
  }
}
export function dropHold(g) { if (g.hold) { g.pools.kill(g.hold.it); g.hold = null; } if (g.kj) g.kj.st.carry = 0; }

// ------------------------------------------------------------------ missions
export function mission(g, k, n = 1) { const m = g.mis; if (!m || m.k !== k || m.done) return; m.n = Math.min(m.goal, m.n + n); if (m.n >= m.goal) win(g, m); }
function begin(g) {
  const i = g.r.stage, keys = Object.keys(MISSIONS).filter((k) => k !== g.misLast && (k !== 'topple' || g.world.nLive() > 50)), k = pick(keys), d = MISSIONS[k]; g.misLast = k; g.mis = { k, n: 0, goal: d.goal[i], t: d.t, max: d.t, done: 0 }; g.audio.note('level', 4, 0.5); g.ui.callout(L(T.mission), 2);
  if (k === 'gold') { const p = g.p; let x = p.x, z = p.z; for (let q = 0; q < 20; q++) { const a = rand(TAU), R = 9 + p.h * 2; x = p.x + Math.cos(a) * R; z = p.z + Math.sin(a) * R; if (g.env.coast.inside(x, z) > 6 && !g.world.occupied(x, z, 1)) break; } g.mis.e = spawnUnit(g, 'gold', x, z); g.fx.ring(x, z, 4, { c: '#ffd23f', k: 3 }); g.audio.play('buy'); g.news(NEWS.gold); }
}
function win(g, m) { const p = g.p; m.done = 1.6; g.r.missions++; g.audio.play('evolve', { v: 0.7 }); g.ui.callout(L(T.misWin), 4); g.dropDna(p.x, p.z, 6 + g.r.stage * 3); g.fevG = Math.min(1, g.fevG + 0.4); for (let i = 0; i < 14; i++) g.orb(p.x + rand(-3, 3), p.h, p.z + rand(-3, 3), g.need * 0.05, true); if (m.k === 'gold') g.ach('pig'); else { const a = p.yaw, R = p.h + 3; g.pickup(Math.random() < 0.3 ? 'chest' : 'heart', p.x + Math.sin(a) * R, p.z + Math.cos(a) * R); } if (!g.cfg.bot) { g.save.missions = (g.save.missions || 0) + 1; if (g.save.missions >= 20) g.ach('mission20'); } }
function missions(g, dt) {
  const m = g.mis; if (!m) { if (!g.boss && g.stageClearT <= 0 && !g.bossDone && (g.misT -= dt) <= 0) begin(g); return; } if (m.done) { if ((m.done -= dt) <= 0) { g.mis = null; g.misT = rand(13, 20); } return; }
  m.t -= dt; if (m.t <= 0 || g.boss) { if (m.e && !m.e.dead) { const e = m.e; e.dead = true; g.enemies.splice(g.enemies.indexOf(e), 1); g.pools.kill(e.it); g.fx.dust(e.x, e.z, 1.4, 10); } g.mis = null; g.misT = rand(12, 18); if (!g.boss) g.ui.callout(L(T.misFail), 1, true); }
}
export function updateExtras(g, dt, I) { hands(g, dt, I); fever(g, dt); missions(g, dt); updateSnacks(g, dt); }
