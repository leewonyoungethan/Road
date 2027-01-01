// BEAMKEEPER simulation. No rendering, no DOM: the browser, the balance bot and the tests all run this file.
import { RNG } from './rng.js';
import {
  SLOTS, OPTICS, RELICS, ENEMIES, OMENS, KEEPERS, COST, RELIC_COST, ARENA, OPTIC_R,
  LAST_NIGHT, BENCH, MAX_LEVEL, MAX_ANCHORS,
} from './data.js';

const TAU = Math.PI * 2;
const BASE_POWER = 20;
const BASE_WIDTH = 0.42;
const ROOT_RANGE = 25;
const HOP_RANGE = 17;
const MAX_SEGS = 220;
const ISLAND = 2.1;
const SPLITTERS = { prism: 1, orb: 1, kaleido: 1 };

export const hpScale = (n) =>
  (1 + 0.15 * (n - 1)) * Math.pow(1.06, n - 1) * Math.exp(0.0007 * (n - 1) ** 3) * (n > LAST_NIGHT ? Math.pow(1.08, n - LAST_NIGHT) : 1);
export const nightLength = (n) => Math.min(30 + n * 1.6, 56);
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

const baseStats = () => ({
  power: 0, mult: 0, width: 0, oil: 0, focus: 0, hp: 0, slow: 0, income: 0, interest: 0,
  hop: 0, direct: 0, anchor: 0, flareCd: 0, mirror: 0, split: 0,
});

export class Game {
  constructor({ seed = 1, keeper = 'haru', tide = 0, optics, relics, daily = false } = {}) {
    this.seed = seed >>> 0;
    this.rng = new RNG(seed);
    this.keeper = keeper;
    this.tide = tide;
    this.daily = daily;
    this.poolO = optics || Object.keys(OPTICS);
    this.poolR = relics || Object.keys(RELICS);
    this.night = 1;
    this.phase = 'build';
    this.pearls = 0;
    this.anchors = 3;
    this.anchorBuys = 0;
    this.optics = [];          // placed: {uid,id,lv,slot,rot,...runtime}
    this.bench = Array(BENCH).fill(null);
    this.relics = [];
    this.shop = [];
    this.rerolls = 0;
    this.free = 0;
    this.picks = [];           // relic choices waiting for the player
    this.omens = ['calm'];
    this.omen = 'calm';
    this.uid = 1;
    this.stats = { kills: 0, ships: 0, bosses: 0, bestDps: 0, maxSegs: 0, maxChain: 0, flares: 0, dmg: {}, maxOptics: 0, time: 0, earned: 0 };
    this.feather = false;
    this.events = [];
    const k = KEEPERS[keeper];
    this.recompute();
    this.hp = this.maxHp;
    for (const [id, lv] of k.start) this.optics.push(this.mk(id, lv, this.firstSlot()));
    this.pearls = k.pearls || 0;
    this.recompute();
    this.resetNight();
  }

  mk(id, lv, slot = -1) {
    return { uid: this.uid++, id, lv, slot, rot: 0, off: 0, lit: 0, t: 0, mem: null, memT: 0, m: 1, glow: 0 };
  }
  // A starting optic sits straight to the right of the lighthouse, pointing down the screen.
  firstSlot() { return SLOTS.findIndex((s) => s.ring === 1 && s.q === 1 && s.r === 0); }

  has(r) { return this.relicSet.has(r); }

  recompute() {
    const s = baseStats();
    this.relicSet = new Set(this.relics);
    for (const r of this.relics) for (const k in RELICS[r].s || {}) s[k] += RELICS[r].s[k];
    for (const k in KEEPERS[this.keeper].s) s[k] += KEEPERS[this.keeper].s[k];
    this.st = s;
    let hp = 100 + s.hp - (this.tide >= 5 ? 20 : 0);
    if (this.has('eclipse')) hp *= 0.5;
    const old = this.maxHp;
    this.maxHp = Math.max(10, Math.round(hp));
    if (old && this.maxHp > old) this.hp += this.maxHp - old;
    if (this.hp > this.maxHp) this.hp = this.maxHp;
    this.maxOil = 100 * (1 + s.oil);
    this.cap = Math.min(MAX_ANCHORS, this.anchors) + s.anchor;
    this.flareMax = 18 * Math.max(0.3, 1 - s.flareCd);
    this.cacheOptics();
  }

  cacheOptics() {
    const at = new Map(this.optics.map((o) => [o.slot, o]));
    this.at = at;
    const kinds = new Set();
    this.optics.forEach((o, i) => {
      o.i = i;
      const sl = SLOTS[o.slot];
      o.x = sl.x; o.z = sl.z;
      kinds.add(o.id);
      let m = 1, n = 0;
      for (const j of sl.near) {
        const p = at.get(j);
        if (!p) continue;
        n++;
        if (p.id === 'crown' && o.id !== 'crown') m += OPTICS.crown.v[p.lv - 1].a / 100;
      }
      if (sl.axis && this.has('compass')) m += 0.3;
      if (n === 0 && this.has('lonely')) m += 0.4;
      if (n >= 3 && this.has('choir')) m += 0.45;
      if (o.id === 'mirror' || o.id === 'splitter') m += this.st.mirror;
      if (SPLITTERS[o.id]) m += this.st.split;
      o.m = m;
    });
    this.kinds = kinds.size;
  }

  // ---------------------------------------------------------------- economy
  price(o) { return o.cost + (this.tide >= 8 ? 1 : 0); }
  rerollCost() { return this.free > 0 ? 0 : 1 + this.rerolls; }
  anchorCost() { return 4 + this.anchorBuys * 3; }
  sellValue(o) { return Math.floor((COST[OPTICS[o.id].r] * Math.pow(2, o.lv - 1)) / 2); }

  rollShop() {
    const n = this.night, r = this.rng;
    const w = { common: Math.max(28, 78 - n * 5), uncommon: Math.min(46, 20 + n * 2.6), rare: Math.min(30, Math.max(0, n * 2.3 - 2)) };
    const shop = [];
    for (let i = 0; i < 4; i++) {
      // A gentle thumb on the scale toward what you already own, so level-ups feel reachable.
      const id = r.weighted(this.poolO, (x) => {
        const same = this.poolO.filter((y) => OPTICS[y].r === OPTICS[x].r).length;
        const own = this.optics.some((o) => o.id === x && o.lv < 3) || this.bench.some((o) => o && o.id === x && o.lv < 3);
        return (w[OPTICS[x].r] / same) * (own ? 1.5 : 1);
      });
      const lv = n >= 7 && r.chance(0.08 + n * 0.008) ? 2 : 1;
      shop.push({ kind: 'optic', id, lv, cost: lv === 2 ? Math.round(COST[OPTICS[id].r] * 1.9) : COST[OPTICS[id].r], sold: false });
    }
    const rid = this.rollRelics(1, w)[0];
    if (rid) shop.push({ kind: 'relic', id: rid, cost: RELIC_COST[RELICS[rid].r], sold: false });
    this.shop = shop;
  }
  rollRelics(n, w = { common: 50, uncommon: 36, rare: 14 }, only = null) {
    const out = [];
    const held = new Set([...this.relics, ...this.shop.filter((s) => s.kind === 'relic' && !s.sold).map((s) => s.id)]);
    while (out.length < n) {
      let pool = this.poolR.filter((x) => !held.has(x) && !out.includes(x) && (!only || RELICS[x].r === only));
      if (!pool.length && only) pool = this.poolR.filter((x) => !held.has(x) && !out.includes(x));
      if (!pool.length) break;
      const cnt = {};
      pool.forEach((x) => { cnt[RELICS[x].r] = (cnt[RELICS[x].r] || 0) + 1; });
      out.push(this.rng.weighted(pool, (x) => (w[RELICS[x].r] || 0.01) / cnt[RELICS[x].r]));
    }
    return out;
  }
  offerRelics(only = null) {
    const c = this.rollRelics(3 + (this.has('map') ? 1 : 0), undefined, only);
    if (c.length) this.picks.push(c);
  }
  pickRelic(i) {
    const p = this.picks.shift();
    if (i >= 0 && p[i]) this.addRelic(p[i]);
    else this.gain(5);
  }
  addRelic(id) {
    if (this.relics.includes(id)) return;
    this.relics.push(id);
    this.recompute();
    this.ev('relic', { id });
  }
  gain(n) { this.pearls += n; if (n > 0) this.stats.earned += n; }

  canMerge(id, lv) { return lv < MAX_LEVEL && (this.optics.some((o) => o.id === id && o.lv === lv) || this.bench.some((o) => o && o.id === id && o.lv === lv)); }
  buy(i) {
    const s = this.shop[i];
    if (!s || s.sold || this.phase !== 'build') return 'no';
    const cost = this.price(s);
    if (this.pearls < cost) return 'poor';
    if (s.kind === 'optic' && !this.canMerge(s.id, s.lv) && !this.bench.includes(null)) return 'full';
    this.pearls -= cost;
    s.sold = true;
    if (s.kind === 'relic') this.addRelic(s.id);
    else this.addOptic(s.id, s.lv);
    return 'ok';
  }
  addOptic(id, lv) {
    const twin = lv < MAX_LEVEL && (this.optics.find((o) => o.id === id && o.lv === lv) || this.bench.find((o) => o && o.id === id && o.lv === lv));
    if (twin) { this.levelUp(twin); return twin; }
    const i = this.bench.indexOf(null);
    if (i < 0) return null;
    return (this.bench[i] = this.mk(id, lv));
  }
  levelUp(o) {
    o.lv++;
    this.ev('merge', { o });
    if (o.lv >= MAX_LEVEL) { this.cacheOptics(); return; }
    // The upgraded piece may now match another one.
    const other = this.optics.find((p) => p !== o && p.id === o.id && p.lv === o.lv) || this.bench.find((p) => p && p !== o && p.id === o.id && p.lv === o.lv);
    if (other) {
      const keep = o.slot >= 0 ? o : other, drop = keep === o ? other : o;
      this.detach(drop);
      this.levelUp(keep);
    }
    this.cacheOptics();
  }
  detach(o) {
    const b = this.bench.indexOf(o);
    if (b >= 0) this.bench[b] = null;
    const p = this.optics.indexOf(o);
    if (p >= 0) this.optics.splice(p, 1);
  }
  reroll() {
    const c = this.rerollCost();
    if (this.pearls < c) return false;
    if (this.free > 0) this.free--; else { this.pearls -= c; this.rerolls++; }
    this.rollShop();
    return true;
  }
  buyAnchor() {
    const c = this.anchorCost();
    if (this.pearls < c || this.anchors >= MAX_ANCHORS) return false;
    this.pearls -= c;
    this.anchorBuys++; this.anchors++;
    this.recompute();
    return true;
  }
  // Move an optic (from bench or sea) to a buoy. Occupied buoys swap.
  place(o, slot) {
    const occ = this.at.get(slot);
    if (occ === o) return true;
    const fromSea = o.slot >= 0;
    if (!fromSea && !occ && this.optics.length >= this.cap) return false;
    const bi = this.bench.indexOf(o), old = o.slot;
    if (occ) {
      if (fromSea) occ.slot = old;
      else { this.detach(occ); occ.slot = -1; }
    }
    if (!fromSea) { this.bench[bi] = occ || null; this.optics.push(o); }
    o.slot = slot;
    this.cacheOptics();
    return true;
  }
  stow(o, i = -1) {
    if (o.slot < 0) {
      const from = this.bench.indexOf(o);
      if (i >= 0 && i !== from) { this.bench[from] = this.bench[i]; this.bench[i] = o; }
      return true;
    }
    if (i < 0 || this.bench[i]) i = this.bench.indexOf(null);
    if (i < 0) return false;
    this.detach(o);
    o.slot = -1;
    this.bench[i] = o;
    this.cacheOptics();
    return true;
  }
  sell(o) {
    const v = this.sellValue(o);
    this.detach(o);
    this.pearls += v;
    this.cacheOptics();
    return v;
  }
  rotate(o, d = 1) { o.rot = (o.rot + d + 12) % 12; }

  // ---------------------------------------------------------------- night setup
  ev(t, d = {}) { d.t = t; this.events.push(d); }

  resetNight() {
    this.time = 0;
    this.enemies = [];
    this.ships = [];
    this.inks = [];
    this.segs = [];
    this.queue = [];
    this.boss = null;
    this.oil = this.maxOil;
    this.flareCd = 0;
    this.sandT = 0;
    this.gullT = 1;
    this.stormT = 7;
    this.nightKills = 0;
    this.nightHurt = 0;
    this.nightDmg = {};
    this.dps = 0;
    this.dpsAcc = 0;
    this.dpsT = 0;
    this.aim = this.aim ?? 0;
    this.spin = 1;
    this.focusing = false;
    for (const o of this.optics) { o.off = 0; o.lit = 0; o.t = 0; o.mem = null; o.memT = 0; }
  }

  isBossNight(n = this.night) { return n % 5 === 0; }
  bossOf(n = this.night) { return n % 5 ? null : ['kraken', 'leviathan', 'eye'][(n / 5 - 1) % 3]; }

  startNight(omen = 'calm') {
    this.omen = omen;
    this.resetNight();
    const r = this.rng, n = this.night, om = omen, D = nightLength(n);
    this.hpMul = hpScale(n) * (this.tide >= 1 ? 1.1 : 1) * (this.tide >= 6 ? 1.08 : 1) * (this.tide >= 10 ? 1.05 : 1)
      * (om === 'swarm' ? 0.8 : om === 'giants' ? 2 : om === 'blood' ? 1.2 : 1);
    this.spdMul = Math.min(1.5, 1 + n * 0.012) * (this.tide >= 3 ? 1.06 : 1) * (this.tide >= 10 ? 1.05 : 1) * (om === 'blood' ? 1.3 : 1) * (1 - this.st.slow);
    let budget = (17 + n * 7.5 + n * n * 0.42) * (this.tide >= 9 ? 1.1 : 1)
      * (om === 'swarm' ? 1.6 : om === 'giants' ? 0.55 : om === 'convoy' ? 1.25 : 1);
    const q = [];
    const boss = this.bossOf(n);
    if (boss) { q.push({ t: 2, type: boss, a: r.range(0, TAU) }); budget *= 0.45; }
    const types = Object.keys(ENEMIES).filter((k) => ENEMIES[k].from <= n);
    // Each night leans on two or three kinds so that nights feel different from one another.
    const lead = r.sample(types.filter((t) => t !== 'minnow'), 2);
    const fresh = types.find((t) => ENEMIES[t].from === n);
    if (fresh && !lead.includes(fresh)) lead[0] = fresh;
    if (om === 'hunt' && types.includes('crab')) lead.push('crab');
    let first = true;
    while (budget > 0) {
      const ty = first ? 'minnow' : r.weighted(types, (t) => (lead.includes(t) ? 4 : t === 'minnow' ? 2.2 : 0.8));
      const d = ENEMIES[ty];
      const cnt = r.int(d.group[0], d.group[1] + (d.cost < 6 ? Math.floor(n / 5) : 0));
      const t = first ? 1 : r.range(1.5, D), a = r.range(0, TAU);
      first = false;
      for (let i = 0; i < cnt && budget > 0; i++) {
        q.push({ t: t + i * (ty === 'minnow' ? 0.16 : 0.9), type: ty, a: a + r.range(-0.17, 0.17) });
        budget -= Math.max(0.5, d.cost);
      }
    }
    let elites = n < 3 ? 0 : (n % 5 === 3 ? 1 : 0) + Math.floor(n / 7) + (this.tide >= 4 ? 1 : 0) + (om === 'hunt' ? 2 : 0);
    const el = types.filter((t) => t !== 'minnow');
    while (elites-- > 0 && el.length) q.push({ t: r.range(D * 0.3, D), type: r.pick(el), a: r.range(0, TAU), elite: true });
    let ships = n < 2 ? 0 : (n % 2 === 0 ? 1 : 0) + (om === 'convoy' ? 2 : 0) + (this.keeper === 'merchant' ? 1 : 0);
    for (let i = 0; i < ships; i++) q.push({ t: r.range(3, D * 0.65), type: 'ship', a: r.range(0, TAU) });
    q.sort((a, b) => a.t - b.t);
    this.queue = q;
    this.total = q.length;
    this.length = D;
    this.phase = 'night';
    this.ev('night', { n, boss });
  }

  spawnPos(a) { return [Math.cos(a) * ARENA.a, Math.sin(a) * ARENA.b]; }

  spawn(type, x, z, opt = {}) {
    const d = ENEMIES[type], r = this.rng;
    const big = opt.elite ? 1.45 : this.omen === 'giants' && !d.boss ? 1.3 : 1;
    let hp = d.hp * this.hpMul * (opt.elite ? 4.5 : 1);
    if (d.boss) {
      const home = { kraken: 5, leviathan: 10, eye: 15 }[type], n = this.night;
      hp = d.hp * (this.hpMul / hpScale(n)) * (this.tide >= 7 ? 1.15 : 1) * (n > home ? hpScale(n) / hpScale(home) : 1);
    }
    const e = {
      id: this.uid++, type, d, x, z, h: Math.atan2(-z, -x), hp, max: hp, r: d.r * big, big, elite: !!opt.elite,
      spd: d.spd * (opt.elite ? 0.85 : 1), t: 0, s: r.next() * 100, burn: 0, burnT: 0, chill: 0, chillT: 0, expose: 0, stun: 0,
      lit: 0, hitN: 0, acc: 0, accT: 0, arcT: 0, state: 0, st: 0, sub: type === 'worm', dead: false, boss: !!d.boss, k: 0,
      age: 0, sp: 1, circles: null, target: null,
    };
    if (type === 'kraken') { e.ang = Math.atan2(z, x); e.R = 17; e.st = 2; }
    if (type === 'leviathan') { e.ang = Math.atan2(z, x); e.R = 21; e.path = []; e.circles = []; }
    if (type === 'eye') { e.ang = Math.atan2(z, x); e.R = 13; e.state = 'open'; e.st = 6; }
    if (type === 'ray') { e.dir = r.chance(0.5) ? 1 : -1; e.st = r.range(3, 6); }
    this.enemies.push(e);
    if (d.boss) { this.boss = e; this.ev('boss', { e }); }
    return e;
  }

  // ---------------------------------------------------------------- light
  rootPower() {
    const s = this.st;
    let p = BASE_POWER * (1 + s.power) * (1 + s.mult);
    if (this.has('monocle')) p *= 1 + 0.07 * this.kinds;
    if (this.has('candle') && this.hp < this.maxHp / 2) p *= 1.7;
    if (this.has('scales')) p *= 1 + Math.min(0.9, this.pearls * 0.015);
    if (this.has('sunheart')) p *= 1 + Math.min(1, this.nightKills * 0.01);
    return p;
  }

  // Follow the light through every optic. Pure: writes only into `segs` and `lit`.
  trace(aim, focus, segs, lit, preview = false) {
    segs.length = 0;
    const O = this.optics, n = O.length, s = this.st;
    for (let i = 0; i < n; i++) lit[i] = 0;
    const p0 = this.rootPower() * (focus ? 2.2 + s.focus : 1);
    const w0 = BASE_WIDTH * (1 + s.width) * (focus ? 0.75 : 1);
    const reach = this.omen === 'fog' && !preview ? 0.65 : this.dark ? 0.75 : 1;
    const rays = [];
    const root = (a, k) => rays.push({ x: 0, z: 0, dx: Math.cos(a), dz: Math.sin(a), p: p0 * k, b: 0, w: w0, L: ROOT_RANGE * reach, n: 0, m1: 0, m2: 0, from: -1, mem: false, burn: 0, chill: 0, exp: 0, arc: 0, c: [1, 0.86, 0.55], src: 'direct' });
    if (this.keeper === 'twins') { root(aim, 0.7); root(aim + Math.PI, 0.7); } else root(aim, 1);
    if (this.has('second')) root(aim + Math.PI, 0.7);
    if (!preview) for (let i = 0; i < n; i++) {
      const o = O[i];
      if (o.id === 'ember' && o.memT > 0 && o.mem && !o.off) {
        const q = o.mem;
        rays.push({ ...q, x: o.x, z: o.z, p: q.p * (OPTICS.ember.v[o.lv - 1].a / 100) * o.m, L: HOP_RANGE * reach, from: i, m1: 1 << i, m2: 1 << i, mem: true, src: 'ember' });
      }
    }
    const hall = this.has('hall');
    let wormed = !this.has('worms') || preview;
    for (let qi = 0; ; qi++) {
      if (qi >= rays.length) {
        if (wormed) break;
        wormed = true;
        for (let i = 0; i < n; i++) {
          const o = O[i];
          if (lit[i] || o.off || !o.seek) continue;
          const dx = o.seek.x - o.x, dz = o.seek.z - o.z, l = Math.hypot(dx, dz) || 1;
          rays.push({ x: o.x, z: o.z, dx: dx / l, dz: dz / l, p: p0 * 0.3 * o.m, b: 0, w: w0 * 0.8, L: HOP_RANGE * reach, n: 0, m1: 1 << i, m2: 1 << i, from: i, mem: true, burn: 0, chill: 0, exp: 0, arc: 0, c: [0.5, 1, 0.9], src: 'worms' });
        }
        if (qi >= rays.length) break;
      }
      if (segs.length >= MAX_SEGS) break;
      const y = rays[qi];
      // nearest optic on the path
      let hit = null, L = y.L;
      for (let i = 0; i < n; i++) {
        const o = O[i], bit = 1 << i;
        if (i === y.from || o.off || (y.m2 & bit) || ((y.m1 & bit) && !hall)) continue;
        const ox = o.x - y.x, oz = o.z - y.z;
        const t = ox * y.dx + oz * y.dz;
        if (t <= 0.5 || t >= L) continue;
        if (Math.abs(ox * y.dz - oz * y.dx) < OPTIC_R) { L = t; hit = o; }
      }
      if (this.blockers && !preview) for (const e of this.blockers) {
        const ox = e.x - y.x, oz = e.z - y.z, t = ox * y.dx + oz * y.dz, rr = e.r * 0.8;
        if (t <= 0 || t - rr >= L) continue;
        if (Math.abs(ox * y.dz - oz * y.dx) < rr) { L = Math.max(0.3, t - rr * 0.4); hit = null; }
      }
      let dx = y.dx, dz = y.dz;
      if (hit) { dx = hit.x - y.x; dz = hit.z - y.z; L = Math.hypot(dx, dz); dx /= L; dz /= L; }
      const P = y.p * (1 + y.b) * (y.n === 0 && y.from < 0 ? 1 + s.direct : 1);
      segs.push({ x: y.x, z: y.z, dx, dz, L, P, w: y.w, c: y.c, burn: y.burn, chill: y.chill, exp: y.exp, arc: y.arc, src: y.src, n: y.n, end: !hit, from: y.from, to: hit ? hit.i : -1 });
      if (!hit || y.n >= 24) continue;
      const o = hit, i = o.i, v = OPTICS[o.id].v[o.lv - 1], bit = 1 << i, m = o.m;
      lit[i] += P;
      const col = OPTICS[o.id].color;
      const k = { ...y, x: o.x, z: o.z, dx: y.dx, dz: y.dz, L: HOP_RANGE * reach, n: y.n + 1, from: i, p: y.p * (1 + s.hop), m1: y.m1 | bit, m2: y.m2 | (y.m1 & bit), src: o.id };
      const add = (pct) => { k.b = y.b + (1 + pct / 100) * m - 1; };
      const fan = (angles, pct) => {
        const a0 = Math.atan2(y.dz, y.dx), p = k.p * (pct / 100) * m;
        angles.forEach((a, j) => {
          const h = angles.length > 3 ? j / angles.length : [0.98, 0.33, 0.6][j];
          rays.push({ ...k, dx: Math.cos(a0 + a), dz: Math.sin(a0 + a), p, c: mixHue(y.c, h, 0.45) });
        });
      };
      const tint = (t) => { k.c = [lerp(y.c[0], col[0], t), lerp(y.c[1], col[1], t), lerp(y.c[2], col[2], t)]; };
      const turn = (r) => { const a = (o.rot * Math.PI) / 6; r.dx = Math.cos(a); r.dz = Math.sin(a); };
      switch (o.id) {
        case 'mirror': add(v.a); turn(k); rays.push(k); break;
        case 'lens': add(v.a); rays.push(k); break;
        case 'prism': fan([-0.36, 0, 0.36], v.a); break;
        case 'wide': add(v.a); k.w = Math.min(3.2, y.w * v.b); rays.push(k); break;
        case 'ruby': add(v.a); k.burn = Math.max(y.burn, v.b / 100); tint(0.85); rays.push(k); break;
        case 'sapphire': add(v.a); k.chill = Math.max(y.chill, v.b / 100); tint(0.85); rays.push(k); break;
        case 'emerald': add(v.a); k.exp = Math.max(y.exp, v.b / 100); tint(0.85); rays.push(k); break;
        case 'topaz': add(v.a); k.arc = Math.max(y.arc, v.b); tint(0.6); rays.push(k); break;
        case 'splitter': {
          k.p *= (v.a / 100) * m;
          rays.push(k);
          const b = { ...k }; turn(b); rays.push(b);
          break;
        }
        case 'seeker': {
          add(v.a);
          if (o.seek && !preview) { const ax = o.seek.x - o.x, az = o.seek.z - o.z, l = Math.hypot(ax, az) || 1; k.dx = ax / l; k.dz = az / l; }
          rays.push(k); break;
        }
        case 'ember': rays.push(k); break;
        case 'orb': {
          const a0 = Math.atan2(y.dz, y.dx), p = k.p * (v.a / 100) * m;
          for (let j = 0; j < 6; j++) rays.push({ ...k, dx: Math.cos(a0 + j * TAU / 6), dz: Math.sin(a0 + j * TAU / 6), p });
          break;
        }
        case 'vortex': add(v.a); rays.push(k); break;
        case 'sun': k.p *= v.a * m; rays.push(k); break;
        case 'gate': {
          const others = O.filter((g) => g.id === 'gate' && g !== o && !g.off && !(y.m2 & (1 << g.i)) && (hall || !(y.m1 & (1 << g.i))));
          k.p *= (v.a / 100) * m;
          if (!others.length) rays.push(k);
          for (const g of others) rays.push({ ...k, x: g.x, z: g.z, from: g.i, m1: k.m1 | (1 << g.i), m2: k.m2 | (y.m1 & (1 << g.i)) });
          break;
        }
        case 'kaleido': fan([-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9], v.a); break;
        default: if (m > 1 && o.id !== 'crown') add(0); rays.push(k); // bell, storm, crown: the light goes on
      }
    }
    return segs;
  }

  // ---------------------------------------------------------------- damage
  hurt(e, amt, src, quiet) {
    if (e.dead || e.sub) return;
    if (e.expose) amt *= 1 + e.expose;
    if (e.chillT > 0 && this.has('ice')) amt *= 1.25;
    const d = Math.hypot(e.x, e.z);
    if (d > 13 && this.has('spyglass')) amt *= 1.35;
    if (d < 7.5 && this.has('harpoon')) amt *= 1.45;
    if ((e.boss || e.elite) && this.has('levscale')) amt *= 1.5;
    if (e.inked) amt *= 0.5;
    if (e.type === 'eye') {
      if (e.state === 'shut') amt *= 0.08;
      if (e.state === 'charge') { amt *= 1.3; e.k += amt; }
    }
    amt = Math.min(amt, e.hp);
    e.hp -= amt;
    e.acc += amt;
    this.dpsAcc += amt;
    this.nightDmg[src] = (this.nightDmg[src] || 0) + amt;
    if (!quiet) e.hitN = 1;
    if (e.hp <= 0.001 || (!e.boss && this.has('tooth') && e.hp < e.max * 0.15)) this.kill(e, src);
  }

  kill(e, src) {
    if (e.dead) return;
    e.dead = true;
    if (e.acc > 0) this.num(e);
    this.stats.kills++; this.nightKills++;
    this.ev('kill', { x: e.x, z: e.z, type: e.type, r: e.r, elite: e.elite, boss: e.boss, h: e.h, src });
    const r = this.rng;
    if (!['jellet', 'wisp', 'tentacle'].includes(e.type)) {
      let p = e.boss ? 0 : Math.min(0.9, 0.055 + e.d.cost * 0.05);
      if (this.has('midas')) p *= 2;
      let n = e.boss ? 15 : e.elite ? 4 : Math.floor(p) + (r.chance(p % 1) ? 1 : 0);
      if (n) { this.gain(n); this.ev('pearl', { x: e.x, z: e.z, n }); }
    }
    if (this.has('comb') && this.stats.kills % 20 === 0) this.heal(2);
    if (this.has('bellow')) this.oil = Math.min(this.maxOil, this.oil + 3);
    if (this.has('glass') && r.chance(0.15)) this.bolt(this.nearest(e.x, e.z, 9), this.rootPower() * 2.5, 'glass');
    if (this.has('keg') && e.burnT > 0) {
      this.ev('boom', { x: e.x, z: e.z, r: 3.2 });
      this.area(e.x, e.z, 3.2, Math.max(this.rootPower(), e.burn * 2), 'keg');
    }
    if (this.has('shatter') && e.chillT > 0) {
      this.ev('shatter', { x: e.x, z: e.z });
      let c = 0;
      for (const f of this.enemies) if (!f.dead && !f.sub && c < 6 && Math.hypot(f.x - e.x, f.z - e.z) < 6) { c++; this.hurt(f, this.rootPower() * 1.2, 'shatter'); }
    }
    if (e.type === 'jelly') for (let i = 0; i < 3; i++) {
      const j = this.spawn('jellet', e.x + Math.cos(i * 2.1) * e.r, e.z + Math.sin(i * 2.1) * e.r, {});
      j.stun = 0.35;
    }
    if (e.type === 'tentacle' && this.boss && this.boss.type === 'kraken' && !this.boss.dead) this.hurt(this.boss, this.boss.max * 0.05, 'tentacle');
    if (e.boss) {
      this.stats.bosses++;
      this.ev('bossdead', { type: e.type, x: e.x, z: e.z });
      this.boss = null; this.dark = false;
      for (const f of this.enemies) if (f.type === 'tentacle' && !f.dead) this.kill(f, src);
    }
  }
  num(e) { this.ev('num', { x: e.x, z: e.z, r: e.r, v: e.acc, big: e.acc > e.max * 0.4 }); e.acc = 0; e.accT = 0; }
  area(x, z, r, dmg, src) { for (const e of this.enemies) if (!e.dead && !e.sub && Math.hypot(e.x - x, e.z - z) < r + e.r) this.hurt(e, dmg, src); }
  nearest(x, z, max = 99, skip = null) {
    let b = null, bd = max;
    for (const e of this.enemies) {
      if (e.dead || e.sub || e === skip) continue;
      const d = Math.hypot(e.x - x, e.z - z) - e.r;
      if (d < bd) { bd = d; b = e; }
    }
    return b;
  }
  bolt(e, dmg, src) {
    if (!e) return;
    this.ev('bolt', { x: e.x, z: e.z });
    this.hurt(e, dmg, src);
  }
  heal(n) { const h = Math.min(this.maxHp, this.hp + n); if (h > this.hp) { this.ev('heal', { n: h - this.hp }); this.hp = h; } }
  hit(dmg, x, z) {
    if (this.phase !== 'night') return;
    const n = this.night;
    dmg *= 1 + Math.max(0, n - LAST_NIGHT) * 0.15;
    if (this.has('brass')) dmg = Math.max(1, dmg - 1);
    this.hp -= dmg; this.nightHurt += dmg;
    this.ev('hurt', { dmg, x, z });
    if (this.hp <= 0) {
      if (this.has('feather') && !this.feather) {
        this.feather = true; this.hp = this.maxHp / 2;
        this.ev('revive');
        for (const e of this.enemies) if (!e.boss) { const d = Math.hypot(e.x, e.z) || 1; e.x += (e.x / d) * 8; e.z += (e.z / d) * 8; e.stun = 2; }
        return;
      }
      this.hp = 0; this.phase = 'over';
      this.ev('over');
    }
  }
  disable(o, t) {
    if (!o || this.has('brass')) return;
    o.off = Math.max(o.off, t);
    this.ev('disable', { x: o.x, z: o.z });
  }

  flare() {
    if (this.flareCd > 0 || this.phase !== 'night') return false;
    this.flareCd = this.flareMax;
    this.stats.flares++;
    this.ev('flare');
    const dmg = this.rootPower() * 2.5;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x, e.z);
      if (e.dead || e.sub || d > 14) continue;
      this.hurt(e, dmg, 'flare');
      if (!e.boss && e.type !== 'tentacle') { const k = (e.elite ? 1.5 : 4) / (d || 1); e.x += e.x * k; e.z += e.z * k; e.stun = Math.max(e.stun, 1.1); e.state = e.type === 'angler' ? 0 : e.state; }
    }
    if (this.keeper === 'storm') {
      const l = this.enemies.filter((e) => !e.dead && !e.sub);
      for (const e of this.rng.sample(l, 8)) this.bolt(e, this.rootPower() * 3, 'flare');
    }
    if (this.has('sand')) this.sandT = 4;
    return true;
  }
  flip() { if (this.keeper === 'automaton') this.spin *= -1; }

  // ---------------------------------------------------------------- step
  // input: { aim: radians, focus: bool }
  step(dt, input) {
    if (this.phase !== 'night') return;
    this.time += dt; this.stats.time += dt;
    const r = this.rng;
    while (this.queue.length && this.queue[0].t <= this.time) {
      const q = this.queue.shift(), [x, z] = this.spawnPos(q.a);
      if (q.type === 'ship') {
        this.ships.push({ id: this.uid++, x: x * 0.97, z: z * 0.97, hp: 3, lit: 0, h: Math.atan2(-z, -x), cd: 0, t: 0 });
        this.ev('ship', { x, z });
      } else this.spawn(q.type, x, z, { elite: q.elite });
    }

    // aim
    let a = input.aim;
    if (this.keeper === 'automaton') a = this.aim + this.spin * 1.5 * dt;
    this.pull = 0;
    for (const e of this.enemies) if (e.type === 'siren' && e.state === 1 && !e.dead && e.lit < 0.3) {
      const d = angDiff(Math.atan2(e.z, e.x), a);
      this.pull += Math.sign(d) * Math.min(Math.abs(d), 0.3);
    }
    if (this.pull) a += Math.max(-0.4, Math.min(0.4, this.pull));
    const da = angDiff(a, this.aim);
    this.aim += da * Math.min(1, dt * 26);
    const can = this.omen !== 'dry' && this.keeper !== 'automaton';
    if (!input.focus || this.oil <= 0) this.focusing = false;
    else if (can && (this.focusing || this.oil > 12)) this.focusing = true;
    if (this.focusing) this.oil = Math.max(0, this.oil - 30 * dt);
    else this.oil = Math.min(this.maxOil, this.oil + 13 * (1 + this.st.oil) * dt);
    this.flareCd = Math.max(0, this.flareCd - dt);
    this.sandT = Math.max(0, this.sandT - dt);

    // light
    this.blockers = null;
    for (const e of this.enemies) if (e.type === 'turtle' && !e.dead) (this.blockers ||= []).push(e);
    for (const o of this.optics) {
      if (o.off > 0) { o.off -= dt; if (o.off <= 0) { o.off = 0; this.ev('repair', { x: o.x, z: o.z }); } }
      o.seek = o.id === 'seeker' || this.has('worms') ? this.nearest(o.x, o.z, 18) : null;
    }
    this.litArr ||= [];
    this.trace(this.aim, this.focusing, this.segs, this.litArr);
    this.applyLight(dt);
    this.stepOptics(dt);
    this.stepEnemies(dt);
    this.stepShips(dt);

    if (this.has('gull')) {
      this.gullT -= dt;
      if (this.gullT <= 0) {
        this.gullT = 1;
        const e = this.nearest(0, 0, 22);
        if (e) { this.ev('gull', { x: e.x, z: e.z }); this.hurt(e, this.rootPower() * 2, 'gull'); }
      }
    }
    if (this.omen === 'storm') {
      this.stormT -= dt;
      if (this.stormT <= 0 && this.optics.length) {
        this.stormT = 7;
        const o = r.pick(this.optics);
        this.ev('bolt', { x: o.x, z: o.z, bad: true });
        this.disable(o, 5);
      }
    }

    this.dpsT += dt;
    if (this.dpsT > 0.5) {
      const d = this.dpsAcc / this.dpsT;
      this.dps = d; this.dpsAcc = 0; this.dpsT = 0;
      if (d > this.stats.bestDps) this.stats.bestDps = d;
    }
    let w = 0;
    for (const e of this.enemies) if (!e.dead) this.enemies[w++] = e;
    this.enemies.length = w;
    this.stats.maxSegs = Math.max(this.stats.maxSegs, this.segs.length);
    if (this.phase === 'night' && !this.queue.length && !w && !this.ships.length) this.endNight();
  }

  applyLight(dt) {
    const S = this.segs, conv = this.has('converge'), tinder = this.has('tinder') ? 1.8 : 1;
    for (const s of S) if (s.n > this.stats.maxChain) this.stats.maxChain = s.n;
    for (const sh of this.ships) sh.hitL = false;
    const list = this.enemies.slice();
    for (const e of list) {
      if (e.dead || e.sub) { e.lit = Math.max(0, e.lit - dt * 4); continue; }
      let n = 0, sum = 0;
      const cs = e.circles && e.circles.length ? e.circles : null;
      for (const s of S) {
        let mul = 0;
        if (cs) {
          for (const c of cs) { const q = segHit(s, c.x, c.z, c.r); if (q && c.m > mul) mul = c.m; }
        } else if (segHit(s, e.x, e.z, e.r)) mul = 1;
        if (!mul) continue;
        n++;
        let P = s.P * mul;
        if (e.d.armor) P = Math.max(P * 0.1, P - e.d.armor * this.hpMul * 0.5);
        sum += P;
        if (s.burn && !(e.burnT > 2.9 && e.burn > P * s.burn * tinder)) { e.burn = Math.max(e.burn * 0.98, P * s.burn * tinder); e.burnT = 3; }
        if (s.chill) { e.chill = Math.max(e.chill, e.boss ? s.chill * 0.4 : s.chill); e.chillT = 1.5; }
        if (s.exp) e.expose = Math.min(Math.max(s.exp, e.expose), e.expose + s.exp * 0.4 * dt);
        if (s.arc && e.arcT <= 0) {
          e.arcT = 0.5;
          const near = list.filter((f) => f !== e && !f.dead && !f.sub && Math.hypot(f.x - e.x, f.z - e.z) < 6.5).slice(0, s.arc);
          for (const f of near) { this.ev('arc', { x: e.x, z: e.z, x2: f.x, z2: f.z }); this.hurt(f, s.P * 0.4, 'topaz'); }
        }
        if (!conv) { this.hurt(e, P * dt, s.src); if (e.dead) break; }
      }
      if (conv && n) { const k = 1 + 0.15 * (n - 1); for (const s of S) { if (segHit(s, e.x, e.z, e.r)) this.hurt(e, s.P * dt * k, s.src); if (e.dead) break; } if (cs && !e.dead) this.hurt(e, sum * dt * k * 0.6, 'direct'); }
      e.lit += ((n ? 1 : 0) - e.lit) * Math.min(1, dt * (n ? 14 : 4));
    }
    for (const sh of this.ships) for (const s of S) if (segHit(s, sh.x, sh.z, 1.1)) { sh.hitL = true; break; }
  }

  stepOptics(dt) {
    this.optics.forEach((o, i) => {
      const P = this.litArr[i] || 0, was = o.lit;
      o.lit = P;
      if (P && !was) this.ev('lit', { x: o.x, z: o.z, id: o.id });
      const v = OPTICS[o.id].v[o.lv - 1];
      if (o.id === 'ember') {
        let best = null;
        for (const s of this.segs) if (s.to === i && s.src !== 'ember' && (!best || s.P > best.P)) best = s;
        if (best) {
          o.mem = { dx: best.dx, dz: best.dz, p: best.P, b: 0, w: best.w, n: 1, burn: best.burn, chill: best.chill, exp: best.exp, arc: best.arc, c: best.c };
          o.memT = 0; o.hold = v.b;
        } else if (o.hold) { o.memT = o.hold; o.hold = 0; } else o.memT = Math.max(0, o.memT - dt);
      }
      if (!P) { if (o.id !== 'bell') o.t = Math.min(o.t, 0.5); return; }
      if (o.id === 'bell') {
        o.t += dt;
        if (o.t >= 0.8) { o.t = 0; this.ev('bell', { x: o.x, z: o.z, r: 5.4 }); this.area(o.x, o.z, 5.4, P * (v.a / 100) * o.m, 'bell'); }
      } else if (o.id === 'storm') {
        o.t += dt;
        if (o.t >= 1) {
          o.t = 0;
          const l = this.enemies.filter((e) => !e.dead && !e.sub);
          for (const e of this.rng.sample(l, v.b)) this.bolt(e, P * (v.a / 100) * o.m, 'storm');
        }
      } else if (o.id === 'vortex') {
        for (const e of this.enemies) {
          if (e.boss || e.sub || e.type === 'tentacle') continue;
          const dx = o.x - e.x, dz = o.z - e.z, d = Math.hypot(dx, dz);
          if (d < 7.5 && d > 0.8) { const k = (v.b * 2.1 * (e.elite ? 0.5 : 1) * dt) / d; e.x += dx * k; e.z += dz * k; }
        }
      }
    });
  }

  stepEnemies(dt) {
    const r = this.rng;
    const late = Math.max(0, this.time - this.length - 22) * 0.04;
    const sand = this.sandT > 0 ? 0.12 : 1;
    for (const k of this.inks) k.t -= dt;
    this.inks = this.inks.filter((k) => k.t > 0);
    const list = this.enemies.slice();
    for (const e of list) {
      if (e.dead) continue;
      e.age += dt; e.t += dt;
      e.arcT -= dt;
      e.hitN = Math.max(0, e.hitN - dt * 6);
      e.accT += dt;
      if (e.acc > 0 && e.accT > 0.34) this.num(e);
      if (e.burnT > 0) { e.burnT -= dt; this.hurt(e, e.burn * dt, 'ruby', true); if (e.dead) continue; }
      if (e.chillT > 0) { e.chillT -= dt; if (e.chillT <= 0) e.chill = 0; }
      if (e.stun > 0) { e.stun -= dt; continue; }
      e.inked = false;
      for (const k of this.inks) if (Math.hypot(k.x - e.x, k.z - e.z) < k.r) e.inked = true;
      const sp = e.spd * this.spdMul * (1 - e.chill) * sand * (1 + late) * (e.age < 1 ? 1.6 : 1);
      e.sp = sp;
      const d = Math.hypot(e.x, e.z);
      let tx = 0, tz = 0, go = sp, wob = 0;
      // hungry foes peel off toward a nearby ship
      if (this.ships.length && !e.boss && !['wisp', 'tentacle', 'ghost', 'siren', 'crab'].includes(e.type)) {
        for (const sh of this.ships) if (Math.hypot(sh.x - e.x, sh.z - e.z) < 6.5) { tx = sh.x; tz = sh.z; }
      }
      switch (e.type) {
        case 'minnow': wob = Math.sin(e.age * 5 + e.s) * 0.5; break;
        case 'jellet': wob = Math.sin(e.age * 4 + e.s) * 0.6; break;
        case 'eel': wob = Math.sin(e.age * 2.1 + e.s) * 0.95; break;
        case 'jelly': go = sp * (0.55 + 0.9 * Math.max(0, Math.sin(e.age * 2.6 + e.s))); break;
        case 'crab': {
          if (!e.target || e.target.off || !this.optics.includes(e.target)) {
            e.target = null;
            let bd = e.k ? 0 : 99;   // one optic per crab, then the lighthouse
            for (const o of this.optics) { const q = Math.hypot(o.x - e.x, o.z - e.z); if (!o.off && q < bd) { bd = q; e.target = o; } }
          }
          if (e.target) {
            tx = e.target.x; tz = e.target.z;
            if (Math.hypot(tx - e.x, tz - e.z) < 1.5) { e.st += dt; go = 0; if (e.st > 1.1) { this.disable(e.target, 7); e.st = 0; e.k++; e.target = null; } }
          }
          break;
        }
        case 'ray': {
          e.st -= dt;
          if (e.state === 0) {
            const a = Math.atan2(e.z, e.x) + e.dir * 0.5;
            if (d < 15) { const R = Math.max(9, d - 0.6); tx = Math.cos(a) * R; tz = Math.sin(a) * R; if (e.st <= 0) { e.state = 1; this.ev('dive', { x: e.x, z: e.z }); } }
          } else go = sp * 1.9;
          break;
        }
        case 'angler':
          if (e.state === 0 && d < 9.5) { e.state = 1; e.st = 1.3; this.ev('roar', { x: e.x, z: e.z }); }
          if (e.state === 1) { e.st -= dt; go = e.st > 0 ? 0 : sp * 6; }
          break;
        case 'squid':
          if (e.k < 3 && d < 13) {
            go = 0; e.st += dt;
            if (e.st > 2.2) { e.st = 0; e.k++; const a = r.range(0, TAU); this.inks.push({ x: e.x * 0.82 + Math.cos(a) * 2, z: e.z * 0.82 + Math.sin(a) * 2, r: 3.4, t: 9, s: a }); this.ev('ink', { x: e.x, z: e.z }); }
          }
          break;
        case 'worm': if (e.sub && d < 9) { e.sub = false; e.stun = 0.7; this.ev('emerge', { x: e.x, z: e.z }); } break;
        case 'siren':
          if (d < 13.5 && e.age < 26) { go = 0; if (!e.state) { e.state = 1; this.ev('song', { x: e.x, z: e.z }); } } else if (e.age >= 26) e.state = 0;
          break;
        case 'ghost':
          if (d < 15 && e.age < 34) {
            const a = Math.atan2(e.z, e.x) + 0.3; tx = Math.cos(a) * 14; tz = Math.sin(a) * 14; go = sp * 0.5;
            e.st += dt;
            if (e.st > 3.4) { e.st = 0; this.spawn('wisp', e.x, e.z); this.ev('cannon', { x: e.x, z: e.z }); }
          }
          break;
        case 'tentacle':
          go = 0;
          if (e.age > 7) {
            e.dead = true;
            let o = null, bd = 4.5;
            for (const p of this.optics) { const q = Math.hypot(p.x - e.x, p.z - e.z); if (q < bd) { bd = q; o = p; } }
            this.disable(o, 8);
            this.ev('slam', { x: e.x, z: e.z });
            this.hit(e.d.dmg, e.x, e.z);
            continue;
          }
          break;
        case 'kraken': this.stepKraken(e, dt, sp); continue;
        case 'leviathan': this.stepLeviathan(e, dt, sp); continue;
        case 'eye': this.stepEye(e, dt, sp); continue;
      }
      if (e.type === 'tentacle') continue;
      const want = Math.atan2(tz - e.z, tx - e.x) + (d > 4 ? wob : 0);
      const turn = e.type === 'ray' ? 4 : e.type === 'angler' && e.state === 1 ? 9 : 6;
      e.h += angDiff(want, e.h) * Math.min(1, dt * turn);
      e.x += Math.cos(e.h) * go * dt;
      e.z += Math.sin(e.h) * go * dt;
      // soft separation keeps schools readable
      if (e.d.cost && !e.boss) for (const f of list) {
        if (f === e || f.dead || f.boss || f.type === 'tentacle') continue;
        const dx = e.x - f.x, dz = e.z - f.z, q = dx * dx + dz * dz, R = (e.r + f.r) * 0.75;
        if (q < R * R && q > 1e-4) { const l = Math.sqrt(q), k = ((R - l) / l) * dt * 2.2; e.x += dx * k; e.z += dz * k; }
      }
      for (const sh of this.ships) if (sh.cd <= 0 && Math.hypot(sh.x - e.x, sh.z - e.z) < 1.1 + e.r && !e.sub) {
        sh.cd = 1.4; sh.hp--; e.stun = 1.2;
        this.ev('shiphit', { x: sh.x, z: sh.z });
      }
      if (Math.hypot(e.x, e.z) < ISLAND + e.r * 0.5) {
        e.dead = true;
        this.ev('crash', { x: e.x, z: e.z, type: e.type });
        this.hit(e.d.dmg * (e.elite ? 2 : 1), e.x, e.z);
        if (this.phase !== 'night') return;
      }
    }
  }

  stepKraken(e, dt, sp) {
    const r = this.rng;
    e.ang += 0.07 * dt;
    e.R -= (e.R > 12 ? 0.9 : 0.11) * dt * (sp / e.spd);
    if (e.R < 4.6) { this.hit(e.d.dmg, e.x, e.z); this.ev('slam', { x: e.x * 0.5, z: e.z * 0.5 }); e.R = 15; if (this.phase !== 'night') return; }
    e.x += (Math.cos(e.ang) * e.R * 1.25 - e.x) * Math.min(1, dt * 2);
    e.z += (Math.sin(e.ang) * e.R - e.z) * Math.min(1, dt * 2);
    e.h = Math.atan2(-e.z, -e.x);
    e.st -= dt;
    const arms = this.enemies.filter((f) => f.type === 'tentacle' && !f.dead).length;
    if (e.st <= 0 && arms < 6) {
      e.st = e.hp < e.max * 0.5 ? 2.1 : 3.2;
      let x, z;
      if (this.optics.length && r.chance(0.5)) { const o = r.pick(this.optics), a = r.range(0, TAU); x = o.x + Math.cos(a) * 2.4; z = o.z + Math.sin(a) * 2.4; }
      if (x === undefined || Math.hypot(x, z) < 5) { const a = r.range(0, TAU), R = r.range(6, 12); x = Math.cos(a) * R; z = Math.sin(a) * R; }
      this.spawn('tentacle', x, z);
      this.ev('emerge', { x, z });
    }
  }

  stepLeviathan(e, dt, sp) {
    const fast = e.hp < e.max * 0.4 ? 1.25 : 1;
    e.ang += (sp * fast * dt) / Math.max(4, e.R);
    e.R -= 0.4 * dt * fast * (sp / e.spd);
    const R = e.R, wob = Math.sin(e.age * 1.3) * 0.8;
    const nx = Math.cos(e.ang) * (R + wob) * (1 + 0.38 * Math.min(1, R / 16)), nz = Math.sin(e.ang) * (R + wob);
    if (e.path.length) e.h = Math.atan2(nz - e.z, nx - e.x);
    e.x = nx; e.z = nz;
    const last = e.path[0];
    if (!last || Math.hypot(last.x - nx, last.z - nz) > 0.5) { e.path.unshift({ x: nx, z: nz }); if (e.path.length > 64) e.path.pop(); }
    e.circles.length = 0;
    e.circles.push({ x: nx, z: nz, r: e.r, m: 1.5 });
    for (let i = 4; i < Math.min(54, e.path.length); i += 4) e.circles.push({ x: e.path[i].x, z: e.path[i].z, r: e.r * (1 - i / 90), m: 0.55 });
    e.st += dt;
    if (e.st > 7) { e.st = 0; for (let i = 0; i < 4; i++) this.spawn('minnow', nx + i * 0.5, nz); }
    if (R < 4.4) {
      this.hit(e.d.dmg, nx, nz);
      this.ev('slam', { x: nx * 0.5, z: nz * 0.5 });
      e.R = 20;
    }
  }

  stepEye(e, dt, sp) {
    const r = this.rng, rage = e.hp < e.max * 0.5;
    this.dark = rage;
    e.st -= dt;
    e.x += (Math.cos(e.ang) * e.R * 1.3 - e.x) * Math.min(1, dt * 1.6);
    e.z += (Math.sin(e.ang) * e.R - e.z) * Math.min(1, dt * 1.6);
    e.h = Math.atan2(-e.z, -e.x);
    if (e.state === 'open') {
      e.ang += 0.06 * dt * sp;
      if (e.st <= 0) { e.state = 'charge'; e.st = rage ? 2.1 : 2.6; e.k = 0; this.ev('charge', { e }); }
    } else if (e.state === 'charge') {
      if (e.k > e.max * 0.035) { e.state = 'open'; e.st = 3; this.ev('interrupt', { x: e.x, z: e.z }); } else if (e.st <= 0) {
        const l = Math.hypot(e.x, e.z), dx = -e.x / l, dz = -e.z / l;
        for (const o of this.optics) {
          const ox = o.x - e.x, oz = o.z - e.z, t = ox * dx + oz * dz;
          if (t > 0 && t < l + 2 && Math.abs(ox * dz - oz * dx) < 2.6) this.disable(o, 6);
        }
        this.ev('gaze', { x: e.x, z: e.z });
        this.hit(e.d.dmg, e.x, e.z);
        if (this.phase !== 'night') return;
        e.state = 'shut'; e.st = 3.8;
        const k = rage ? 3 : 2;
        for (let i = 0; i < k; i++) {
          const a = e.ang + r.range(-1.2, 1.2), ty = r.pick(['eel', 'minnow', 'ray', 'minnow']);
          for (let j = 0; j < (ty === 'minnow' ? 5 : 2); j++) this.spawn(ty, Math.cos(a) * 24 + j * 0.7, Math.sin(a) * 19 + j * 0.4);
        }
        this.ev('shut', { x: e.x, z: e.z });
      }
    } else if (e.st <= 0) {
      e.state = 'open'; e.st = rage ? 4.6 : 6;
      e.ang += r.range(1.2, 2.6) * (r.chance(0.5) ? 1 : -1);
      e.R = Math.max(8, e.R - 0.7);
      this.ev('open', { x: e.x, z: e.z });
    }
  }

  stepShips(dt) {
    const fl = this.has('flags');
    for (const s of this.ships) {
      s.t += dt; s.cd -= dt;
      s.lit += ((s.hitL ? 1 : 0) - s.lit) * Math.min(1, dt * 6);
      const d = Math.hypot(s.x, s.z), v = (0.75 + 2.1 * s.lit) * (fl ? 1.6 : 1);
      s.h = Math.atan2(-s.z, -s.x);
      s.x -= (s.x / d) * v * dt; s.z -= (s.z / d) * v * dt;
      if (s.hp <= 0) { s.dead = true; this.ev('shiplost', { x: s.x, z: s.z }); } else if (d < 3.4) {
        s.dead = true; this.stats.ships++;
        const p = 5 + Math.floor(this.night / 3) + (fl ? 6 : 0);
        this.gain(p); this.heal(8);
        this.ev('shipsafe', { x: s.x, z: s.z, p });
      }
    }
    this.ships = this.ships.filter((s) => !s.dead);
  }

  // ---------------------------------------------------------------- dawn
  endNight() {
    const n = this.night, om = OMENS[this.omen];
    for (const k in this.nightDmg) this.stats.dmg[k] = (this.stats.dmg[k] || 0) + this.nightDmg[k];
    this.stats.maxOptics = Math.max(this.stats.maxOptics, this.optics.length);
    const interest = Math.min(5 + this.st.interest, Math.floor(this.pearls / 10));
    const rep = { night: n, kills: this.nightKills, base: 8 + Math.min(10, Math.floor(n * 0.7)) + this.st.income - (this.tide >= 2 ? 2 : 0), interest, omen: om.pearls || 0, hurt: this.nightHurt, dmg: { ...this.nightDmg } };
    this.gain(rep.base + rep.interest + rep.omen);
    this.report = rep;
    this.picks = [];
    if (this.isBossNight(n)) this.offerRelics('rare');
    else if (n === 1 || n % 2 === 0 || n === 7) this.offerRelics();
    if (om.relic) this.offerRelics();
    this.heal(8);
    this.ev('dawn', { n });
    this.dark = false;
    this.won = this.won || n === LAST_NIGHT;
    this.phase = n === LAST_NIGHT ? 'win' : 'build';
    this.night++;
    this.openDawn();
  }
  openDawn() {
    this.segs = []; this.inks = [];
    this.rerolls = 0;
    this.free = this.has('coin') ? 2 : 0;
    this.rollShop();
    const n = this.night;
    this.omens = ['calm'];
    if (n >= 3 && !this.isBossNight(n)) this.omens.push(...this.rng.sample(Object.keys(OMENS).filter((o) => o !== 'calm'), 2));
  }
  continueEndless() { if (this.phase === 'win') this.phase = 'build'; }

  score() {
    const s = this.stats, n = this.night - 1;
    return Math.round((n * 1000 + s.kills * 10 + s.ships * 400 + s.bosses * 2500 + Math.log10(1 + s.bestDps) * 600) * (1 + this.tide * 0.15));
  }

  // ---------------------------------------------------------------- save (only between nights)
  toJSON() {
    const o = (p) => p && { id: p.id, lv: p.lv, slot: p.slot, rot: p.rot };
    // Copied, never shared: the save must not change while the next night is being played.
    return structuredClone({
      v: 1, seed: this.seed, rs: this.rng.s, keeper: this.keeper, tide: this.tide, daily: this.daily, poolO: this.poolO, poolR: this.poolR,
      night: this.night, phase: this.phase, pearls: this.pearls, anchors: this.anchors, anchorBuys: this.anchorBuys, hp: this.hp,
      optics: this.optics.map(o), bench: this.bench.map(o), relics: this.relics, shop: this.shop, rerolls: this.rerolls, free: this.free,
      picks: this.picks, omens: this.omens, stats: this.stats, feather: this.feather, report: this.report, won: this.won,
    });
  }
  static fromJSON(src) {
    const j = structuredClone(src);
    const g = new Game({ seed: j.seed, keeper: j.keeper, tide: j.tide, optics: j.poolO, relics: j.poolR, daily: j.daily });
    const mk = (p) => p && Object.assign(g.mk(p.id, p.lv, p.slot), { rot: p.rot });
    for (const k of ['night', 'phase', 'pearls', 'anchors', 'anchorBuys', 'relics', 'shop', 'rerolls', 'free', 'picks', 'omens', 'stats', 'feather', 'report', 'won']) g[k] = j[k];
    g.optics = j.optics.map(mk); g.bench = j.bench.map(mk);
    g.recompute();
    g.hp = j.hp; g.rng.s = j.rs;
    g.resetNight(); g.events.length = 0;
    return g;
  }
}

const lerp = (a, b, t) => a + (b - a) * t;
function mixHue(c, h, t) {
  const f = (k) => 0.55 + 0.45 * Math.cos(TAU * (h + k));
  return [lerp(c[0], f(0), t), lerp(c[1], f(0.67), t), lerp(c[2], f(0.33), t)];
}
export function segHit(s, x, z, r) {
  const ox = x - s.x, oz = z - s.z;
  const t = ox * s.dx + oz * s.dz;
  if (t < -r * 0.6 || t > s.L + r * 0.6) return false;
  return Math.abs(ox * s.dz - oz * s.dx) < s.w + r;
}
