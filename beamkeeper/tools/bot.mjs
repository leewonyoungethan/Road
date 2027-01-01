// An imperfect player used for balance: picks a beam angle a few times a second and builds greedily.
import { Game, segHit } from '../src/sim/sim.js';
import { SLOTS, OPTICS, RELICS } from '../src/sim/data.js';
const TAU = Math.PI * 2;

const targets = [];
for (const R of [7, 11, 15]) for (let i = 0; i < 12; i++) targets.push({ x: Math.cos(i / 12 * TAU) * R * 1.15, z: Math.sin(i / 12 * TAU) * R });

export function layoutScore(g, A = 24) {
  const best = new Float64Array(targets.length), segs = [], lit = [];
  let util = 0;
  for (let i = 0; i < A; i++) {
    g.trace(i / A * TAU, false, segs, lit, true);
    let tot = 0;
    targets.forEach((t, k) => {
      let s = 0;
      for (const q of segs) if (segHit(q, t.x, t.z, 0.8)) s += q.P * (1 + q.burn * 0.8 + q.chill * 0.8 + q.exp * 0.5 + q.arc * 0.25);
      tot += s; if (s > best[k]) best[k] = s;
    });
    g.optics.forEach((o, j) => {
      if (!lit[j]) return;
      const v = OPTICS[o.id].v[o.lv - 1];
      if (o.id === 'bell') tot += lit[j] * v.a / 100 * 3;
      if (o.id === 'storm') tot += lit[j] * v.a / 100 * v.b;
      if (o.id === 'seeker') tot += lit[j] * 1.5;
      if (o.id === 'ember') tot += lit[j];
      if (o.id === 'vortex') tot += lit[j] * 0.5;
    });
    util = Math.max(util, tot);
  }
  let s = 0; for (const b of best) s += Math.sqrt(b);
  return s * s / targets.length / targets.length + util * 0.25;
}

export function build(g, skill, rnd) {
  const relicVal = (id) => ({ common: 1, uncommon: 1.6, rare: 2.4 }[RELICS[id].r]) + rnd() * (2.2 - skill);
  while (g.picks.length) { const p = g.picks[0]; let b = 0; p.forEach((id, i) => { if (relicVal(id) > relicVal(p[b])) b = i; }); g.pickRelic(b); }
  for (let it = 0; it < 14; it++) {
    const room = g.optics.length < g.cap, spare = g.bench.filter(Boolean).length;
    if (!room && g.anchorCost() <= g.pearls && g.anchorCost() <= 7 + g.night * 1.6) { if (!g.buyAnchor()) break; continue; }
    let bi = -1, bv = 0;
    g.shop.forEach((s, i) => {
      if (s.sold || g.price(s) > g.pearls) return;
      let v = s.kind === 'relic' ? relicVal(s.id) * 1.2 : g.canMerge(s.id, s.lv) ? 3 : room || spare < 1 ? 1.5 + rnd() : 0;
      v = v / Math.sqrt(s.cost);
      if (v > bv) { bv = v; bi = i; }
    });
    if (bi >= 0 && bv > 0.25) { if (g.buy(bi) !== 'ok') break; fill(g, rnd); continue; }
    if (g.pearls > 14 && g.rerollCost() <= 3) { g.reroll(); continue; }
    break;
  }
  fill(g, rnd);
  optimise(g, skill, rnd);
}
function fill(g, rnd) {
  for (const o of g.bench.slice()) if (o && g.optics.length < g.cap) {
    const free = SLOTS.map((_, i) => i).filter((i) => !g.at.has(i));
    g.place(o, free[Math.floor(rnd() * free.length)]);
  }
}
function optimise(g, skill, rnd) {
  const tries = Math.round(20 + 130 * skill);
  let cur = layoutScore(g);
  for (let t = 0; t < tries && g.optics.length; t++) {
    const o = g.optics[Math.floor(rnd() * g.optics.length)], old = o.slot, rot = o.rot;
    if (OPTICS[o.id].rot && rnd() < 0.5) g.rotate(o, Math.floor(rnd() * 12));
    else g.place(o, Math.floor(rnd() * SLOTS.length));
    const s = layoutScore(g);
    if (s >= cur) cur = s; else { o.rot = rot; g.place(o, old); }
  }
}

export function playNight(g, skill, rnd, dt = 1 / 30, limit = 1e9) {
  let aim = g.aim, focus = false, next = 0, guard = 0;
  const segs = [], lit = [], N = 18 + Math.round(18 * skill), think = 0.5 - 0.3 * skill;
  while (g.phase === 'night' && g.time < limit) {
    if (guard++ > 30 * 400) throw new Error(`night ${g.night} never ended: ${g.enemies.map((e) => e.type)}`);
    if (g.time >= next) {
      next = g.time + think;
      const thr = g.enemies.filter((e) => !e.sub && !e.dead).map((e) => ({ e, x: e.x + Math.cos(e.h) * e.sp * 0.12, z: e.z + Math.sin(e.h) * e.sp * 0.12, w: (e.type === 'tentacle' ? 6 + e.age : 1 + 26 / (2 + Math.hypot(e.x, e.z))) * (e.d.dmg / 5 + 0.6) * (e.type === 'eye' && e.state === 'shut' ? 0.05 : 1) }));
      let bs = -1;
      const cand = [];
      for (let i = 0; i < N; i++) cand.push((i + rnd()) / N * TAU);
      for (const t of thr.slice(0, 14)) cand.push(Math.atan2(t.z, t.x));
      for (const o of g.optics) cand.push(Math.atan2(o.z, o.x));
      for (const a of cand) {
        g.trace(a, false, segs, lit);
        let s = 0;
        for (const t of thr) { let p = 0; for (const q of segs) if (segHit(q, t.x, t.z, t.e.r)) p += q.P; s += Math.min(p * 0.5, t.e.hp) / t.e.max * t.w * (t.e.boss ? 6 : 1); }
        for (const sh of g.ships) for (const q of segs) if (segHit(q, sh.x, sh.z, 1)) { s += 1.2; break; }
        s *= 1 + (1 - skill) * rnd();
        if (s > bs) { bs = s; aim = a; }
      }
      if (g.keeper === 'automaton') { let d = (aim - g.aim) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; if (d * g.spin < 0) g.flip(); }
      focus = g.oil > 40 || (focus && g.oil > 5);
      const close = g.enemies.filter((e) => !e.sub && Math.hypot(e.x, e.z) < 7).length;
      if (g.flareCd <= 0 && close >= 3) g.flare();
    }
    g.step(dt, { aim, focus: focus && g.enemies.length > 0 });
    g.events.length = 0;
  }
}

export function makeRnd(seed) { let s = (seed * 7919 + 13) >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

export function run(opts, skill = 0.6, max = 15) {
  const g = new Game(opts), rnd = makeRnd(opts.seed), log = [];
  while (g.phase !== 'over' && g.night <= max) {
    if (g.phase === 'win') g.continueEndless();
    if (g.night > 1) build(g, skill, rnd);
    const om = g.omens.length > 1 && rnd() < 0.45 ? g.omens[1 + Math.floor(rnd() * 2)] : 'calm';
    const n = g.night;
    g.startNight(om);
    playNight(g, skill, rnd);
    log.push({ n, hp: Math.round(g.hp), t: Math.round(g.time), dps: Math.round(g.stats.bestDps), pearls: g.pearls, cap: g.optics.length, om });
  }
  return { g, log };
}
