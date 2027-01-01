// Crazy snacks (short power-ups), one signature rampage per kaiju and the buffet after each boss.
import { clamp, lerp, rand, pick, TAU, hyp } from './util.js';
import { T as PT } from './particles.js';
import { D } from './fx.js';
import { L, T, SNACKS, FEAST, KAIJU, NEWS } from './data.js';
import { killUnit } from './enemies.js';

const FOODS = ['burger', 'donut', 'cone', 'cake', 'sushi'];
export function resetSnacks(g) { g.sn = { next: 11, last: '' }; g.falls = []; g.feast = null; g.fvT = 0; g.fvA = 0; g.roll = 0; }

// ------------------------------------------------------------------ snacks
export const snackOn = (g) => Object.keys(SNACKS).find((k) => SNACKS[k].t > 0 && g.sn[k] > 0);
export function eatSnack(g, k) {
  const p = g.p, d = SNACKS[k], h = p.h; for (const q in SNACKS) g.sn[q] = 0; g.sn[k] = d.t; g.r.snacks = (g.r.snacks || 0) + 1; g.kj.st.chew = 1; g.kj.st.sqV += 9;
  g.ui.callout(L(d.name) + '!', 5); g.news(NEWS.snack); g.audio.play('eat', { r: 0.6, v: 1 }); g.audio.play('buy', { v: 0.6 }); g.fx.ring(p.x, p.z, h * 2.4, { c: d.c, k: 3, life: 0.6 }); g.fx.kick(0.3); g.fx.hitstop(0.06); g.heal(g.S.hp * 0.08); g.input.rumble(0.7, 0.7, 200);
  for (let i = 0; i < 22; i++) { const a = rand(TAU), v = rand(3, 9); g.parts.emit({ t: PT.sparkle, x: p.x, y: h * 0.7, z: p.z, vx: Math.cos(a) * v, vy: rand(3, 10), vz: Math.sin(a) * v, g: 12, s0: 0.9, s1: 0, life: rand(0.5, 1), c: d.c, k: 3, add: 1 }); }
  if (!g.cfg.bot) { const s = (g.save.snacks ||= {}); s[k] = 1; if (Object.keys(SNACKS).every((q) => s[q])) g.ach('picky'); }
  if (k === 'cola') for (let i = 0; i < 3; i++) g.after(0.15 + i * 0.38, () => burp(g, i));
  if (k === 'ice') { g.audio.play('ice', { v: 1, r: 0.7 }); for (const b of g.bullets) b.life = 0; g.R.fx.flash.set('#c8f4ff'); g.R.fx.flashA = g.save.set.flash ? 0.1 : 0.5; g.fx.ring(p.x, p.z, h * 7, { c: '#a9efff', k: 2.5, life: 0.9 }); }
  if (k === 'pudding') g.audio.play('slurp', { v: 0.9 });
}
function burp(g, i) {
  const p = g.p, h = p.h, R = (h * 2.2 + 3) * (1 + i * 0.28); g.audio.play('burp', { v: 1, r: 1.15 - i * 0.16, gap: 0, wet: 0.3 }); g.kj.st.roar = 1.3; g.fx.kick(0.5); g.R.fx.shock = Math.max(g.R.fx.shock, 0.6); g.fx.ring(p.x, p.z, R * 1.1, { c: '#b9ff6a', k: 2.6, life: 0.5, v: 0.35 }); g.fx.ring(p.x, p.z, R * 0.7, { c: '#ffffff', k: 2, life: 0.4 });
  for (const b of g.bullets) if (hyp(b.x - p.x, b.z - p.z) < R * 1.3) b.life = 0; g.hitArea(p.x, p.z, R, 62 * g.S.dmg * (1 + g.lvl * 0.03), { kb: 34, sm: 1.7, src: 'snack', src2: 'p' });
  for (let k = 0; k < 26; k++) { const a = rand(TAU), v = R * rand(1, 2.4); g.parts.emit({ t: k % 3 ? PT.bubble : PT.puff, x: p.x, y: h * 0.7, z: p.z, vx: Math.cos(a) * v, vy: rand(-1, 4), vz: Math.sin(a) * v, drag: 3, s0: h * 0.12, s1: h * rand(0.2, 0.5), life: rand(0.5, 1), c: '#d6ff9a', a: 0.85, ease: 1 }); }
}
function spot(g, near, far) { const p = g.p; let x = p.x, z = p.z; for (let q = 0; q < 24; q++) { const a = rand(TAU), R = rand(near, far); x = p.x + Math.cos(a) * R; z = p.z + Math.sin(a) * R; if (g.env.coast.inside(x, z) > 5 && !g.world.occupied(x, z, 1)) break; } return [x, z]; }
function snacks(g, dt) {
  const p = g.p, s = g.sn, h = p.h, have = g.picks.find((q) => q.kind.startsWith('s_'));
  if (have) { const c = SNACKS[have.kind.slice(2)].c, d = hyp(have.x - p.x, have.z - p.z); g.fx.seg(have.x, 0.3, have.z, have.x, 14 + h * 2, have.z, 0.5 + h * 0.06, c, 0.05, 0.8, 0.1); if (d > 42 + h * 4) { const [x, z] = spot(g, 8 + h, 12 + h * 2); have.x = have.it.x = x; have.z = have.it.z = z; } }
  else if (g.stageClearT <= 0 && !g.fever && !snackOn(g) && (s.next -= dt) <= 0) { s.next = rand(15, 22); const k = pick(Object.keys(SNACKS).filter((q) => q !== s.last)); s.last = k; const [x, z] = spot(g, 7 + h, 11 + h * 2); g.pickup('s_' + k, x, z); g.fx.ring(x, z, 4, { c: SNACKS[k].c, k: 3, life: 0.7 }); g.audio.note('level', 7, 0.35); }
  for (const k in SNACKS) if (s[k] > 0) s[k] = Math.max(0, s[k] - dt);
  if (s.chili > 0) { p.breath = 100; g.kj.mat.userData.u.uHitC.value.set('#ff3a1f'); g.kj.st.hit = Math.max(g.kj.st.hit, 0.22 + 0.1 * Math.sin(g.r.time * 22)); for (let i = 0; i < 2; i++) g.parts.emit({ t: PT.fire, x: p.x + rand(-0.2, 0.2) * h, y: h * rand(0.7, 1), z: p.z + rand(-0.2, 0.2) * h, vy: rand(3, 7), s0: h * 0.22, s1: 0.1, life: 0.45, c: '#ffc04a', c2: '#ff2a12', k: 2.6, add: 1 }); }
  if (s.ice > 0 && Math.random() < dt * 30) { const a = rand(TAU), d = rand(2, 10 + h * 3); g.parts.emit({ t: PT.sparkle, x: p.x + Math.cos(a) * d, y: rand(3, 8), z: p.z + Math.sin(a) * d, vy: -2.5, s0: 0.5, s1: 0.1, life: 1.2, c: '#e6fbff', k: 1.8, add: 1 }); }
  if (s.pudding > 0) vacuum(g, dt);
}
function vacuum(g, dt) { // everything in reach flies into the mouth, one building floor at a time
  const p = g.p, h = p.h, R = h * 3.2 + 7, m = g.mouth(0.35).clone(); g.kj.st.breath = 1; g.fx.kick(dt * 1.2);
  for (const e of [...g.enemies]) { if (e.dead || e.boss || e.elite || e.type === 'gold') continue; const dx = p.x - e.x, dz = p.z - e.z, d = hyp(dx, dz) || 1; if (d > R) continue; if (d < h * 0.42 + e.r + 0.5) { killUnit(g, e, { eaten: 1 }); continue; } const v = 9 + h * 1.5 + (1 - d / R) * 14; e.kx = (dx / d) * v; e.kz = (dz / d) * v; }
  for (const o of g.orbs) if (!o.sp) o.sp = 0.4;
  for (let i = 0; i < 2; i++) { const a = rand(TAU), d = R * rand(0.5, 1), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, t = 0.4; g.parts.emit({ t: PT.streak, x, y: rand(0.5, h), z, vx: (m.x - x) / t, vy: (m.y - 1) / t * 0.6, vz: (m.z - z) / t, s0: 0.7, s1: 0.1, life: t, c: '#ffe2a0', k: 2, add: 1 }); }
  if ((g.sn.vt = (g.sn.vt || 0) - dt) > 0) return; g.sn.vt = 0.13; g.fx.ring(p.x, p.z, R * 0.9, { c: '#ffd58a', k: 1.2, life: 0.3, a: 0.35 }); const props = [], cols = []; g.world.query(p.x, p.z, R * 0.8, (s) => { if (s.live) (s.type === 'col' ? cols : props).push(s); }); const slow = () => { const q = g.eats[g.eats.length - 1]; if (q) q.k = 2.4; };
  for (let i = 0; i < 2 && props.length; i++) { g.swallowProp(props.splice((Math.random() * props.length) | 0, 1)[0]); slow(); }
  for (let i = 0; i < 2 && cols.length; i++) { const s = pick(cols), it = g.world.rip(s, 'p'); if (it) { g.credit(s.x, 1, s.z, 3, 'p'); g.eat(it); slow(); g.fx.dust(s.x, s.z, 1.3, 4); g.audio.play('break', { v: 0.45, r: 1.1, gap: 0.1 }); } }
  g.audio.play('slurp', { v: 0.5, r: rand(0.9, 1.2), gap: 0.45 });
}

// ------------------------------------------------------------------ signature rampages
function line(g, x, z, a, len, w, dmg) { // damage everything along a ray
  const dx = Math.sin(a), dz = Math.cos(a), S = new Set(), n = Math.ceil(len / (w * 2)); for (let i = 1; i <= n; i++) g.world.query(x + dx * len * i / n, z + dz * len * i / n, w, (s) => S.add(s)); for (const s of S) g.world.damage(s, dmg * 1.4, 0, g.p.h * 0.9, 'b');
  for (const e of [...g.enemies]) { const X = e.x - x, Z = e.z - z, al = X * dx + Z * dz; if (al > 0 && al < len + e.r && Math.abs(X * dz - Z * dx) < w + e.r) g.hitEnemy(e, dmg, { tick: 1, src: 'fever' }); }
}
const SIG = {
  rekko(g, dt) { const p = g.p, h = p.h, len = h * 4.4 + 5, pal = g.kj.pal; g.fvA += dt * 3.3; const hit = (g.fvT -= dt) <= 0; if (hit) g.fvT = 0.09; for (let i = 0; i < 2; i++) { const a = g.fvA + i * Math.PI; g.fx.beam(3 + i, p.x, p.y + h * 0.5, p.z, a, 0.05, len, h * 0.13, pal.breath, pal.breath2, 0.9); if (hit) line(g, p.x, p.z, a, len, h * 0.2, 9 * g.S.dmg * (1 + g.lvl * 0.035)); } },
  mochi(g, dt) { if ((g.fvT -= dt) > 0) return; g.fvT = 0.26; const p = g.p, h = p.h, l = g.enemies.filter((e) => !e.dead && e.type !== 'civ' && hyp(e.x - p.x, e.z - p.z) < 5 + h * 1.7 && e.z < p.z + h * 0.5); let t = l.length ? pick(l) : null; if (!t) { const s = []; g.world.query(p.x, p.z, 5 + h * 1.5, (q) => { if (q.live && hyp(q.x - p.x, q.z - p.z) > h * 0.6 && q.z < p.z + h * 0.5) s.push(q); }); t = s.length ? pick(s) : { x: p.x + rand(-9, 9), z: p.z - rand(9) }; } const q = h * 0.42; g.fx.decal(D.shadow, t.x, t.z, q * 3, { life: 0.42, a: 1 }); g.falls.push({ k: 'paw', x: t.x, z: t.z, y: 17 + h * 2, t: 0, q, it: g.pools.add('paw', { x: t.x, y: 40, z: t.z, sx: q, sy: q, sz: q, ry: rand(-0.5, 0.5), r: g.pawC.r, g: g.pawC.g, b: g.pawC.b }) }); },
  bolder(g, dt) { const p = g.p, h = p.h, v = hyp(p.vx, p.vz); g.roll = (g.roll + (v / (h * 0.42)) * dt) % TAU; if (Math.random() < dt * 24) g.fx.dust(p.x - Math.sin(p.yaw) * h * 0.4, p.z - Math.cos(p.yaw) * h * 0.4, h * 0.22, 2); if ((g.fvT -= dt) > 0 || v < 3) return; g.fvT = 0.16; g.hitArea(p.x, p.z, h * 0.62, 46 * g.S.dmg * (1 + g.lvl * 0.03), { kb: 26, sm: 2.2, src: 'fever', src2: 'p' }); g.fx.decal(D.crack, p.x, p.z, h * 0.8, { life: 5, a: 0.7 }); g.fx.kick(0.06); g.audio.play('step', { v: 0.8, r: 0.8, gap: 0.1 }); },
  lotl(g, dt) { g.sn.ice = Math.max(g.sn.ice || 0, 0.3); if ((g.fvT -= dt) > 0) return; g.fvT = 0.55; const p = g.p, h = p.h; g.fvA = (g.fvA % 3) + 1; const R = h * (0.5 + g.fvA * 0.62), n = 5 + (g.fvA | 0) * 3, q = 0.7 + h * 0.2; g.fx.ring(p.x, p.z, R * 1.25, { c: '#a9efff', k: 2.2, life: 0.5 }); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + g.fvA; g.shots.push({ type: 'spike', it: g.pools.add('ice', { x: p.x + Math.sin(a) * R, y: -2, z: p.z + Math.cos(a) * R, ry: a, sx: q, sy: q * 1.3, sz: q }), t: 0, q: q * 1.3 }); } g.audio.play('ice', { v: 0.6, r: 0.9 }); g.hitArea(p.x, p.z, R * 1.2, 52 * g.S.dmg * (1 + g.lvl * 0.03), { kb: 6, sm: 1.6, slow: 1, src: 'fever', src2: 'w' }); },
  nova(g, dt) { if ((g.fvT -= dt) > 0) return; g.fvT = 0.2; const p = g.p, h = p.h, e = Math.random() < 0.6 && pick(g.enemies.filter((q) => !q.dead && q.type !== 'civ' && hyp(q.x - p.x, q.z - p.z) < 12 + h * 3)), a = rand(TAU), d = h * rand(0.8, 3), x = e ? e.x : p.x + Math.cos(a) * d, z = e ? e.z : p.z + Math.sin(a) * d, r = h * 0.36 + 1.2, q = 0.5 + r * 0.3; g.fx.decal(D.target, x, z, r * 1.8, { life: 0.7, c: g.kj.pal.breath, k: 1.5, a: 0.8 }); g.shots.push({ type: 'meteor', it: g.pools.add('meteor', { sx: q, sy: q, sz: q, x, y: 99, z }), x: x - 9, y: 26, z: z - 5, tx: x, tz: z, t: 0, r, dmg: 44 * g.S.dmg * (1 + g.lvl * 0.03) }); },
};
function falling(g, dt) {
  const p = g.p, h = p.h;
  for (let i = g.falls.length - 1; i >= 0; i--) {
    const f = g.falls[i], it = f.it; f.t += dt; it.dirty = true; let end = false;
    if (f.k === 'paw') { const t = f.t / 0.4; if (t < 1) it.y = lerp(f.y, 0.1, t * t * t); else { if (!f.hit) { f.hit = 1; it.y = 0.1; const R = f.q * 2.1; g.fx.ring(f.x, f.z, R * 1.5, { c: '#ffe7b0', k: 2.6, life: 0.4 }); g.fx.dust(f.x, f.z, R * 0.5, 10); g.fx.decal(D.crack, f.x, f.z, R * 1.8, { life: 6 }); g.fx.kick(0.22); g.fx.hitstop(0.03); g.audio.play('slam', { v: 0.7, r: 1.2, gap: 0.05 }); g.audio.play('roar_mochi', { v: 0.3, r: rand(1.3, 1.7), gap: 0.3 }); g.hitArea(f.x, f.z, R, 78 * g.S.dmg * (1 + g.lvl * 0.03), { kb: 14, sm: 2.2, src: 'fever', src2: 'p', y1: 9 }); } const u = f.t - 0.4; it.sy = f.q * (1 - 0.3 * Math.exp(-u * 12)); if (u > 0.3) it.y = (u - 0.3) ** 2 * 260; end = u > 0.65; } }
    else { // buffet food
      f.vy = Math.max(-15, f.vy - 26 * dt); f.y += f.vy * dt; if (f.y < 0.15) { if (f.vy < -5) { g.fx.dust(f.x, f.z, f.q * 0.5, 4); f.sq = 1; } f.y = 0.15; f.vy = f.vy < -5 ? -f.vy * 0.35 : 0; } f.sq = (f.sq || 0) * Math.exp(-9 * dt); it.y = f.y; it.ry += dt * 2; it.sy = f.q * (1 - f.sq * 0.35); it.sx = it.sz = f.q * (1 + f.sq * 0.25);
      if (hyp(f.x - p.x, f.z - p.z) < h * 0.5 + f.q * 0.55 && f.y < p.y + h) { g.falls.splice(i, 1); nom(g, f); continue; } if (!g.feast) end = true;
    }
    if (end) { g.pools.kill(it); g.falls.splice(i, 1); }
  }
}

// ------------------------------------------------------------------ buffet
export function startFeast(g) { g.mis = null; for (const q of g.picks.filter((o) => o.kind.startsWith('s_'))) { g.pools.kill(q.it); g.picks.splice(g.picks.indexOf(q), 1); } g.feast = { k: 'feast', n: 0, goal: FEAST.goal, t: FEAST.t, max: FEAST.t, wait: 4.5, drop: 0, done: 0 }; g.stageClearT = FEAST.t + 6.4; }
function nom(g, f) {
  const F = g.feast, p = g.p; g.eat(f.it); g.eats[g.eats.length - 1].k = 3.4; g.addCombo(2); g.heal(2); g.kj.st.sqV += 3; if (!F) return; F.n++; g.audio.note('gem', Math.min(24, F.n) * 0.75, 0.3); g.num(p.x, p.h * 1.15, p.z, 'x' + F.n, F.n >= F.goal ? '#ffd23f' : '#ffffff', 1 + Math.min(0.9, F.n * 0.03), 0.8); g.fx.ring(f.x, f.z, p.h * 0.8, { c: '#ffd0e0', k: 2, life: 0.3 });
  if (F.n === F.goal) { F.done = 1; g.queue++; g.dropDna(p.x, p.z, 10 + g.r.stage * 5); g.ui.callout(L(T.feastWin), 6); g.audio.play('evolve', { v: 0.8 }); g.evolveFx('#ffb0d0'); g.ach('feast'); }
}
function feast(g, dt) {
  const F = g.feast, p = g.p, h = p.h; if (!F) return; if (F.wait > 0) { if ((F.wait -= dt) <= 0) { g.ui.callout(L(T.feast), 5); g.audio.play('level', { v: 0.9 }); g.news(NEWS.feast); } return; }
  F.t -= dt; if (F.t <= 0) { if (F.n) g.r.feast = Math.max(g.r.feast || 0, F.n); if (!F.done) g.ui.callout(L(T.feastEnd) + ' x' + F.n, 3); g.feast = null; return; }
  if (F.t > 1.4 && (F.drop -= dt) <= 0) { F.drop = 0.17; const [x, z] = spot(g, h * 0.6, 4 + h * 2.1), q = h * rand(0.32, 0.46), k = pick(FOODS); g.fx.decal(D.shadow, x, z, q * 2, { life: 1.1, a: 0.9 }); g.falls.push({ k: 'food', x, z, y: 14 + h, vy: -4, q, t: 0, it: g.pools.add(k, { x, y: 30, z, ry: rand(TAU), sx: q, sy: q, sz: q }) }); }
}
export function updateSnacks(g, dt) {
  const S = SIG[g.cfg.kaiju]; if (g.fever > 0) { g.pawC ||= new g.Color(); g.pawC.set(g.kj.pal.body); S(g, dt); } else if (g.roll) { g.roll += dt * 9; if (g.roll > TAU) g.roll = 0; }
  snacks(g, dt); falling(g, dt); feast(g, dt);
}
