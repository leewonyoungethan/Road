import { RNG, TAU, clamp, lerp, wrap, damp } from './util.js';
import { roadDist, propAt, stationAt, PROP_CELL, STATION_CELL } from './roads.js';
import { RUN, WEAPONS, EVOS, PASSIVES, RELICS, ENEMIES, MAPS, CARS, GARAGE, FLAT } from './data.js';
import { bossInit, bossThink } from './bosses.js';

const GC = 4, GN = 44, GH = GN / 2; // spatial grid: 44x44 cells of 4 m, centred on the car
const MAX_ENEMIES = 520, MAX_GEMS = 320;
const STAT_KEYS = ['dmg', 'area', 'haste', 'dur', 'speed', 'drift', 'ram', 'hp', 'magnet', 'xp', 'bolts'];

export const xpNeed = (l) => Math.round(5 + l * 4.2 + Math.pow(l, 1.95) * 0.42);

/** Weapon numbers at a given level, before the player's own bonuses. */
export function weaponStats(id, lvl, evolved) {
  const w = WEAPONS[id], out = { ...w.s }, mul = {};
  for (let i = 0; i < lvl - 1; i++) for (const k in w.lv[i]) {
    if (FLAT.has(k)) out[k] += w.lv[i][k]; else mul[k] = (mul[k] || 0) + w.lv[i][k];
  }
  for (const k in mul) out[k] *= 1 + mul[k];
  if (evolved) {
    const e = EVOS[w.evo[1]];
    for (const k in e.m || {}) out[k] *= e.m[k];
    for (const k in e.a || {}) out[k] += e.a[k];
  }
  return out;
}

/** The complete game rules. Knows nothing about rendering, sound or the DOM. */
export class Sim {
  constructor(opt = {}) {
    this.seed = (opt.seed ?? 1) >>> 0;
    this.rng = new RNG(this.seed);
    this.mapId = opt.map || 'pine';
    this.map = MAPS[this.mapId];
    this.carId = opt.car || 'dusty';
    this.night = opt.night || 1;
    this.daily = !!opt.daily;
    this.garage = opt.garage || {};
    this.assist = opt.assist || 1; // incoming damage multiplier (accessibility option)
    this.t = 0;
    this.ev = [];
    this.enemies = []; this.gems = []; this.items = []; this.bullets = []; this.shots = [];
    this.zones = []; this.flares = []; this.cams = []; this.flies = []; this.tele = []; this.strikes = [];
    this.sectors = [];
    this.broken = new Set();
    this.stations = new Map();
    this.heads = new Int32Array(GN * GN).fill(-1); this.next = new Int32Array(MAX_ENEMIES + 80);
    this.kills = 0; this.ramKills = 0; this.tier3 = 0; this.stationsLit = 0; this.boltsRun = 0; this.evoCount = 0;
    this.longestDrift = 0; this.bestNoHit = 0; this.dmgBy = {}; this.killedBy = null; this.newEvos = [];
    this.level = 1; this.xp = 0; this.pending = 0; this.pendingChests = []; this.pendingRelic = 0; this.pendingShop = null;
    this.bossIdx = 0; this.bosses = []; this.dead = false; this.won = false; this.dawnT = -1; this.endless = false;
    this.spawnAcc = 0; this.eventT = 70; this.eliteT = 100; this.rageStacks = 0; this.rageT = 0; this.solarN = 0;
    const c = CARS[this.carId];
    this.weapons = [{ id: 'headlight', lvl: 1, evo: false, cd: 0 }];
    if (c.w !== 'headlight') this.weapons.push({ id: c.w, lvl: 1, evo: false, cd: 0 });
    this.passives = []; this.relics = [];
    this.banished = new Set();
    this.car = { x: 0, z: 0, vx: 0, vz: 0, a: -Math.PI / 2, spd: 0, drift: false, slip: 0, charge: 0, driftT: 0, side: 1, hb: 0, hbMax: 1, hbTier: 0, boost: 0, hp: 1, max: 1, inv: 0, dim: 0, oil: 0, web: 0, sinceHit: 0, chrome: true, onRoad: true, shake: 0, steer: 0, hornT: 0 };
    this.recalc();
    this.car.hp = this.car.max;
    this.rerolls = Math.round(this.P.reroll); this.banishes = 2;
  }

  has(r) { return this.relics.includes(r); }
  emit(t, o) { o = o || {}; o.t = t; this.ev.push(o); return o; }

  // ---- stats -------------------------------------------------------------
  recalc() {
    const c = CARS[this.carId], P = { armor: 0, regen: 0, luck: 0, crit: 0.05, reroll: 1, grip: this.map.grip };
    for (const k of STAT_KEYS) P[k] = 1;
    const add = (st, n = 1) => { for (const k in st) P[k] = (P[k] || 0) + st[k] * n; };
    add(c.st);
    for (const k in this.garage) if (GARAGE[k]) add(GARAGE[k].st, this.garage[k]);
    for (const p of this.passives) add(PASSIVES[p.id].st, p.lvl);
    if (this.carId === 'dusty') P.dmg += 0.02 * Math.floor(this.level / 5);
    if (this.has('glass')) { P.dmg += 0.6; P.hp *= 0.6; }
    if (this.has('cruise')) P.haste += 0.25;
    if (this.has('longnight')) P.xp += 0.35;
    if (this.has('plow')) P.ram += 1.5;
    this.P = P;
    const old = this.car.max;
    this.car.max = Math.round(c.hp * P.hp);
    if (this.car.max > old && old > 1) this.car.hp += this.car.max - old;
    this.car.hp = Math.min(this.car.hp, this.car.max);
    for (const w of this.weapons) {
      const s = weaponStats(w.id, w.lvl, w.evo);
      s.dmg *= P.dmg; s.area *= P.area || 1;
      if (s.half) s.half = Math.min(Math.PI, s.half * (1 + (P.area - 1) * 0.5));
      if (s.cd) s.cd /= P.haste;
      if (s.dur) s.dur *= P.dur;
      w.s = s;
    }
  }
  dyn() {
    let d = 1;
    if (this.has('speedo')) d += 0.6 * clamp((this.car.spd - 6) / 16, 0, 1);
    if (this.has('insomnia')) d += 0.04 * Math.floor(this.t / 60);
    if (this.has('roadrage')) d += 0.03 * this.rageStacks;
    return d;
  }

  // ---- spatial queries -----------------------------------------------------
  buildGrid() {
    this.heads.fill(-1);
    const ox = this.car.x - GH * GC, oz = this.car.z - GH * GC; this.ox = ox; this.oz = oz;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      const cx = clamp(((e.x - ox) / GC) | 0, 0, GN - 1), cz = clamp(((e.z - oz) / GC) | 0, 0, GN - 1);
      const c = cz * GN + cx; this.next[i] = this.heads[c]; this.heads[c] = i;
    }
  }
  /** Calls fn(enemy, squaredDistance) for each living enemy touching the circle. */
  near(x, z, r, fn) {
    const R = r + 2.4;
    const x0 = clamp(((x - R - this.ox) / GC) | 0, 0, GN - 1), x1 = clamp(((x + R - this.ox) / GC) | 0, 0, GN - 1);
    const z0 = clamp(((z - R - this.oz) / GC) | 0, 0, GN - 1), z1 = clamp(((z + R - this.oz) / GC) | 0, 0, GN - 1);
    const n = this.gridCount;
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
      for (let i = this.heads[cz * GN + cx]; i >= 0; i = this.next[i]) {
        if (i >= n) continue;
        const e = this.enemies[i];
        if (!e || e.dead || e.boss) continue;
        const dx = e.x - x, dz = e.z - z, d2 = dx * dx + dz * dz, rr = r + e.r;
        if (d2 < rr * rr) fn(e, d2);
      }
    }
    for (const e of this.bosses) { // too big for the grid's margin, so checked on their own
      const dx = e.x - x, dz = e.z - z, d2 = dx * dx + dz * dz, rr = r + e.r;
      if (!e.dead && d2 < rr * rr) fn(e, d2);
    }
  }
  sector(x, z, a, half, range, fn) {
    this.near(x, z, range, (e, d2) => {
      const d = Math.sqrt(d2);
      if (d < e.r + 0.8) return fn(e, d);
      const da = Math.abs(wrap(Math.atan2(e.z - z, e.x - x) - a));
      if (da < half + Math.min(0.5, e.r / d)) fn(e, d);
    });
  }
  nearest(x, z, r, skip) {
    let best = null, bd = 1e9;
    this.near(x, z, r, (e, d2) => { if (d2 < bd && !(skip && skip.has(e))) { bd = d2; best = e; } });
    return best;
  }
  crowd(r, tries = 14) {
    let best = null, bn = -1;
    for (let i = 0; i < tries; i++) {
      const e = this.enemies[this.rng.int(this.enemies.length)];
      if (!e || e.dead || (e.x - this.car.x) ** 2 + (e.z - this.car.z) ** 2 > r * r) continue;
      let n = e.boss ? 14 : e.elite ? 5 : 0;
      this.near(e.x, e.z, 4, () => n++);
      if (n > bn) { bn = n; best = e; }
    }
    return best;
  }

  // ---- combat --------------------------------------------------------------
  /** kind: 'light' damage is stopped by shells; 'crack' breaks them. */
  hit(e, amt, src, kind = 'light', kx = 0, kz = 0, quiet = false) {
    if (e.dead || e.spawnT > 0) return;
    if (e.shell > 0) {
      if (kind === 'crack') { e.shell = 0; this.emit('crack', { x: e.x, z: e.z }); }
      else amt *= 0.15;
    }
    let crit = false;
    const cc = this.P.crit + (src === 'mirrorball' && this.weaponEvo('mirrorball') ? 0.35 : 0);
    if (!quiet && this.rng.f() < cc) { amt *= 2; crit = true; }
    amt *= this.dynMul;
    e.hp -= amt; e.hit = Math.max(e.hit, quiet ? 0.22 : 1);
    this.dmgBy[src] = (this.dmgBy[src] || 0) + Math.min(amt, amt + Math.min(0, e.hp));
    e.num = (e.num || 0) + amt; if (crit) e.numCrit = true;
    if (kx || kz) { const m = e.boss ? 0.04 : e.heavy ? 0.4 : 1; e.vx += kx * m; e.vz += kz * m; }
    if (e.hp <= 0) this.kill(e, src);
  }
  weaponEvo(id) { const w = this.weapons.find((q) => q.id === id); return w && w.evo; }
  kill(e, src) {
    if (e.dead) return;
    e.dead = true; this.kills++;
    this.emit('kill', { x: e.x, z: e.z, k: e.k, r: e.r, elite: e.elite, boss: e.boss, src, a: e.a, s: e.s });
    const rng = this.rng;
    if (src === 'ram') { this.ramKills++; if (this.has('roadrage')) { this.rageStacks = Math.min(25, this.rageStacks + 1); this.rageT = 6; } }
    if (this.car.hb > 0 && this.has('bloodfuel')) this.heal(1);
    if (this.carId === 'hearse' && this.kills % 40 === 0) this.heal(3);
    if (this.has('solar') && ++this.solarN >= 120) { this.solarN = 0; this.flash(60, 'relic'); }
    if (e.k === 'splitter') for (let i = 0; i < 3; i++) this.spawn('skitter', e.x + rng.range(-1, 1), e.z + rng.range(-1, 1), { pop: true });
    if (e.k === 'tick') this.burst(e.x, e.z, 4, 30 * this.hpMul(), 'chain');
    const boom = src === 'headlight' && this.weaponEvo('headlight') && rng.chance(0.4);
    if (boom || (this.has('ashcloud') && rng.chance(0.18))) this.burst(e.x, e.z, boom ? 3.4 : 3, Math.min(e.max, 400) * 0.35 + 12, boom ? 'headlight' : 'relic');
    if (e.boss) return this.bossDown(e);
    this.gem(e.x, e.z, e.xp * (e.elite ? 6 : 1));
    if (e.elite) this.items.push({ k: 'chest', x: e.x, z: e.z, t: 0 });
    else if (rng.chance(0.045 * (1 + this.P.luck))) this.items.push({ k: 'bolt', n: rng.chance(0.12) ? 10 : 2, x: e.x, z: e.z, t: 0 });
    else if (rng.chance(0.005 * (1 + this.P.luck))) this.items.push({ k: rng.weighted(['wrench', 'magnet', 'bulb'], (k) => ({ wrench: 5, magnet: 2, bulb: 2 })[k]), x: e.x, z: e.z, t: 0 });
  }
  /** Delayed so chain explosions ripple instead of recursing. */
  burst(x, z, r, dmg, src) { if (this.strikes.length < 60) this.strikes.push({ x, z, r, dmg, src, t: 0.09, kind: 'burst' }); }
  flash(dmg, src) {
    this.emit('flash', {});
    this.near(this.car.x, this.car.z, 42, (e) => this.hit(e, e.boss ? dmg * 3 : dmg + e.max * 0.5, src, 'crack'));
    this.bullets.length = 0;
  }
  gem(x, z, v) {
    if (v <= 0) return;
    if (this.gems.length >= MAX_GEMS) { const g = this.gems[this.rng.int(this.gems.length)]; g.v += v; return; }
    this.gems.push({ x, z, v, pull: 0, t: this.rng.f() * 6 });
  }
  heal(n) {
    const c = this.car, b = c.hp; c.hp = Math.min(c.max, c.hp + n);
    if (c.hp - b >= 1) this.emit('heal', { n: c.hp - b });
  }
  hurt(dmg, from, x, z) {
    const c = this.car;
    if (this.dead || c.inv > 0 || this.dawnT >= 0) return false;
    dmg *= this.assist * (0.62 + this.t / 60 * 0.095) * (this.night >= 5 ? 1.3 : 1);
    if (c.drift && this.has('ghostplate')) dmg *= 0.5;
    dmg = Math.max(1, dmg - this.P.armor * 1.3);
    c.inv = 0.5;
    if (this.has('chrome') && c.chrome) { c.chrome = false; c.sinceHit = 0; this.emit('block', {}); return true; }
    this.bestNoHit = Math.max(this.bestNoHit, c.sinceHit);
    c.sinceHit = 0; c.chrome = false;
    c.hp -= dmg; this.emit('hurt', { n: dmg, x, z });
    if (c.hp <= 0) {
      const i = this.relics.indexOf('blackbox');
      if (i >= 0 && !this.usedBox) { this.usedBox = true; c.hp = c.max * 0.5; c.inv = 2.5; this.flash(120, 'relic'); this.emit('revive', {}); }
      else { c.hp = 0; this.dead = true; this.killedBy = from; this.emit('dead', {}); }
    }
    return true;
  }

  // ---- progression ---------------------------------------------------------
  gainXp(v) {
    this.xp += v * this.P.xp;
    while (this.xp >= xpNeed(this.level)) { this.xp -= xpNeed(this.level); this.level++; this.pending++; this.emit('level', {}); }
  }
  canEvolve(w) { return w.lvl >= 6 && !w.evo && this.passives.some((p) => p.id === WEAPONS[w.id].evo[0]); }
  pool() {
    const out = [];
    for (const id in WEAPONS) {
      if (this.banished.has(id)) continue;
      const w = this.weapons.find((q) => q.id === id);
      if (w) { if (w.lvl < 6) out.push({ type: 'weapon', id, lvl: w.lvl + 1 }); }
      else if (this.weapons.length < RUN.slots) out.push({ type: 'weapon', id, lvl: 1 });
    }
    for (const id in PASSIVES) {
      if (this.banished.has(id)) continue;
      const p = this.passives.find((q) => q.id === id);
      if (p) { if (p.lvl < 5) out.push({ type: 'passive', id, lvl: p.lvl + 1 }); }
      else if (this.passives.length < RUN.passiveSlots) out.push({ type: 'passive', id, lvl: 1 });
    }
    return out;
  }
  rollChoices() {
    const pool = this.pool(), out = [];
    const n = 3 + (this.has('fork') ? 1 : 0) + (this.rng.chance(this.P.luck * 0.35) ? 1 : 0);
    const wants = new Set(this.weapons.map((w) => WEAPONS[w.id].evo[0]));
    const wt = (c) => {
      let v = c.lvl > 1 ? 1.7 : 1;
      if (c.type === 'passive' && c.lvl === 1 && wants.has(c.id)) v *= 1.5;
      if (c.type === 'weapon' && c.lvl === 1 && this.weapons.length < 3) v *= 1.6;
      return v;
    };
    while (out.length < n && pool.length) { const c = this.rng.weighted(pool, wt); pool.splice(pool.indexOf(c), 1); out.push(c); }
    if (!out.length) out.push({ type: 'repair' }, { type: 'bolts' });
    return out;
  }
  take(c) {
    if (c.type === 'weapon') {
      const w = this.weapons.find((q) => q.id === c.id);
      if (w) w.lvl = Math.min(6, w.lvl + 1); else this.weapons.push({ id: c.id, lvl: 1, evo: false, cd: 0 });
    } else if (c.type === 'passive') {
      const p = this.passives.find((q) => q.id === c.id);
      if (p) p.lvl = Math.min(5, p.lvl + 1); else this.passives.push({ id: c.id, lvl: 1 });
    } else if (c.type === 'relic') { this.relics.push(c.id); if (c.id === 'chrome') this.car.chrome = true; }
    else if (c.type === 'repair') this.heal(this.car.max * 0.3);
    else if (c.type === 'bolts') this.addBolts(25);
    this.recalc();
  }
  choose(c) { if (this.pending > 0) { this.pending--; this.take(c); this.car.inv = Math.max(this.car.inv, 0.6); } }
  reroll() { if (this.rerolls <= 0) return null; this.rerolls--; return this.rollChoices(); }
  banish(c) { if (this.banishes <= 0 || !c.id) return null; this.banishes--; this.banished.add(c.id); return this.rollChoices(); }
  rollRelics(n = 3) {
    const pool = Object.keys(RELICS).filter((r) => !this.relics.includes(r)), out = [];
    while (out.length < n && pool.length) out.push({ type: 'relic', id: pool.splice(this.rng.int(pool.length), 1)[0] });
    return out;
  }
  /** Returns the list of upgrades found; they are applied immediately. */
  openChest() {
    this.pendingChests.shift();
    const w = this.weapons.find((q) => this.canEvolve(q));
    this.car.inv = Math.max(this.car.inv, 0.6);
    if (w) {
      w.evo = true; this.evoCount++; this.newEvos.push(WEAPONS[w.id].evo[1]); this.recalc();
      this.addBolts(20);
      return [{ type: 'evo', id: WEAPONS[w.id].evo[1], of: w.id }];
    }
    const n = this.rng.chance(0.08 + this.P.luck * 0.2) ? 3 : 1, out = [];
    for (let i = 0; i < n; i++) {
      const own = this.pool().filter((c) => c.lvl > 1);
      if (!own.length) break;
      const c = this.rng.pick(own); this.take(c); out.push(c);
    }
    this.addBolts(15);
    if (!out.length) out.push({ type: 'bolts' });
    return out;
  }
  addBolts(n) { n = Math.round(n * this.P.bolts); this.boltsRun += n; this.emit('bolt', { n }); }
  rollShop() {
    const infl = 1 + this.stationsLit * 0.35;
    const items = this.rollRelics(2).map((r) => ({ ...r, cost: Math.round(55 * infl) }));
    const own = this.pool().filter((c) => c.lvl > 1);
    for (let i = 0; i < 2 && own.length; i++) items.push({ ...own.splice(this.rng.int(own.length), 1)[0], cost: Math.round(32 * infl) });
    items.push({ type: 'repair', cost: Math.round(15 * infl) });
    return items;
  }
  buy(it) { if (it.sold || this.boltsRun < it.cost) return false; this.boltsRun -= it.cost; it.sold = true; this.take(it); return true; }

  // ---- spawning ------------------------------------------------------------
  hpMul() {
    const m = this.t / 60;
    let v = (1 + m * 0.15 + m * m * 0.085) * (this.map.hpMul || 1);
    if (this.night >= 2) v *= 1.25;
    if (this.night >= 9) v *= 1.4;
    if (this.t > RUN.length) v *= Math.pow(1.32, (this.t - RUN.length) / 60);
    return v;
  }
  spawn(k, x, z, o = {}) {
    if (this.enemies.length >= MAX_ENEMIES && !o.force) return null;
    const d = ENEMIES[k], el = !!o.elite, hm = d.boss ? 1 : this.hpMul();
    const e = {
      k, x, z, vx: 0, vz: 0, hp: d.hp * hm * (el ? 9 : 1), spd: d.spd * (this.night >= 3 ? 1.1 : 1) * (0.9 + this.rng.f() * 0.2) * (el ? 0.92 : 1),
      dmg: d.dmg * (el ? 1.5 : 1), r: d.r * (el ? 1.7 : 1), s: el ? 1.7 : 1, xp: d.xp, elite: el, boss: !!d.boss, heavy: !!d.heavy || el, fly: !!d.fly,
      a: 0, st: 0, stT: this.rng.range(0.5, 3), ph: this.rng.f() * TAU, shell: d.shell && !o.noShell ? 1 : 0, slow: 0, slowT: 0, stun: 0, cd: 0, hit: 0, lit: 0, dead: false,
      spawnT: o.pop ? 0 : 0.35, num: 0, numT: 0, pack: o.pack || 0, dir: o.dir, life: o.life || 0,
    };
    e.max = e.hp; this.enemies.push(e);
    if (d.boss) bossInit(this, e);
    return e;
  }
  ringPos(ahead = true, dist) {
    const c = this.car, r = dist || this.rng.range(38, 46);
    let a = this.rng.f() * TAU;
    if (ahead && c.spd > 5 && this.rng.chance(0.55)) a = Math.atan2(c.vz, c.vx) + (this.rng.f() + this.rng.f() - 1) * 1.3;
    return [c.x + Math.cos(a) * r, c.z + Math.sin(a) * r];
  }
  director(dt) {
    if (this.dawnT >= 0) return;
    const W = this.map.waves; let i = 0;
    while (i < W.length - 1 && this.t >= W[i + 1].t) i++;
    const w = W[i], w2 = W[Math.min(W.length - 1, i + 1)];
    const f = w2 === w ? 1 : clamp((this.t - w.t) / (w2.t - w.t), 0, 1);
    let mul = (this.night >= 7 ? 1.3 : 1) * (this.has('longnight') ? 1.25 : 1);
    if (this.bosses.length) mul *= 0.55;
    if (this.endless) mul *= 1.25;
    const target = Math.min(480, lerp(w.n, w2.n, f) * mul), rate = lerp(w.rate, w2.rate, f) * mul;
    this.spawnAcc = Math.min(this.spawnAcc + rate * dt * (this.enemies.length < target * 0.4 ? 2.2 : 1), 30);
    const keys = Object.keys(w.mix);
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      if (this.enemies.length >= target) continue;
      const k = this.rng.weighted(keys, (q) => w.mix[q]), [x, z] = this.ringPos();
      const n = k === 'skitter' ? 3 : k === 'moth' ? 2 : 1;
      for (let j = 0; j < n; j++) this.spawn(k, x + this.rng.range(-2, 2), z + this.rng.range(-2, 2));
    }
    // set pieces between bosses
    this.eventT -= dt;
    if (this.eventT <= 0 && !this.bosses.length) {
      this.eventT = this.rng.range(34, 52);
      const m = this.t / 60, ev = this.rng.pick(m < 3 ? ['ring', 'stampede'] : ['ring', 'stampede', 'cloud', 'ambush']);
      const c = this.car;
      if (ev === 'ring') { const n = Math.round(22 + m * 3.2), k = m > 6 ? this.rng.pick(['shade', 'husk']) : 'shade'; for (let j = 0; j < n; j++) { const a = j / n * TAU; this.spawn(k, c.x + Math.cos(a) * 31, c.z + Math.sin(a) * 31); } }
      else if (ev === 'stampede') { const a = this.rng.f() * TAU, dx = Math.cos(a), dz = Math.sin(a), n = Math.round(20 + m * 4); for (let j = 0; j < n; j++) { const s = this.rng.range(-9, 9), b = this.rng.range(36, 54); this.spawn('skitter', c.x - dx * b - dz * s, c.z - dz * b + dx * s, { dir: a, life: 6.5 }); } }
      else if (ev === 'cloud') { const [x, z] = this.ringPos(true, 34); for (let j = 0; j < 18 + m * 2; j++) this.spawn('moth', x + this.rng.range(-6, 6), z + this.rng.range(-6, 6)); }
      else for (let j = 0; j < 4 + m * 0.5; j++) { const [x, z] = this.ringPos(false, 30); this.spawn(this.rng.pick(['stalker', 'charger']), x, z); }
      this.emit('event', { k: ev });
    }
    this.eliteT -= dt;
    if (this.eliteT <= 0) {
      this.eliteT = (this.endless ? 26 : 50) / (this.night >= 4 ? 2 : 1);
      const [x, z] = this.ringPos(true, 34);
      this.spawn(this.rng.pick(this.t < 200 ? ['shade', 'husk'] : ['husk', 'charger', 'shell', 'spitter', 'stalker']), x, z, { elite: true, force: true });
      this.emit('elite', { x, z });
    }
    const bt = this.endless ? this.nextBoss : RUN.bossTimes[this.bossIdx];
    if (bt !== undefined && this.t >= bt && !this.bosses.length) {
      const id = this.endless ? this.rng.pick(['stag', 'mother', 'convoy', 'widow']) : this.map.bosses[this.bossIdx];
      const n = id === 'eclipse' && this.night >= 10 ? 2 : 1;
      for (let j = 0; j < n; j++) { const [x, z] = this.ringPos(true, 30); this.spawnBoss(id, x + j * 14, z); }
      this.bossIdx++;
      if (this.endless) this.nextBoss = this.t + 100;
    }
  }
  spawnBoss(id, x, z) {
    const e = this.spawn(id, x, z, { force: true });
    const base = [0.72, 4.6, 6][Math.min(this.bossIdx, 2)] * (this.map.hpMul || 1);
    e.hp *= base * (this.night >= 2 ? 1.15 : 1) * (this.night >= 6 ? 1.5 : 1) * (this.endless ? 2.4 * Math.pow(1.35, (this.t - RUN.length) / 60) : 1);
    e.max = e.hp; this.bosses.push(e);
    this.emit('boss', { k: id });
    return e;
  }
  bossDown(e) {
    this.bosses = this.bosses.filter((b) => b !== e);
    this.bullets.length = 0; this.tele.length = 0; this.zones = this.zones.filter((z) => !z.foe);
    this.emit('bossdown', { k: e.k, x: e.x, z: e.z });
    for (let i = 0; i < 14; i++) this.gem(e.x + this.rng.range(-5, 5), e.z + this.rng.range(-5, 5), 6 + this.t / 20);
    for (let i = 0; i < 10; i++) this.items.push({ k: 'bolt', n: 6, x: e.x + this.rng.range(-5, 5), z: e.z + this.rng.range(-5, 5), t: 0 });
    if (e.k === 'eclipse') { if (!this.bosses.length) { this.dawnT = 0; this.emit('dawn', {}); } }
    else { this.items.push({ k: 'chest', x: e.x + 2, z: e.z, t: 0 }); this.items.push({ k: 'relic', x: e.x - 2, z: e.z, t: 0 }); }
  }
  goEndless() { this.endless = true; this.won = true; this.dawnT = -1; this.t = Math.max(this.t, RUN.length); this.nextBoss = this.t + 60; }

  // ---- main step -----------------------------------------------------------
  /** input: {mx, mz} desired direction (length 0..1), or {steer, gas} when wheel is set; drift: boolean */
  step(dt, input) {
    if (this.dead) return;
    this.t += dt;
    this.sectors.length = 0;
    if (this.rageT > 0 && (this.rageT -= dt) <= 0) this.rageStacks = 0;
    this.dynMul = this.dyn();
    this.gridCount = this.enemies.length;
    this.buildGrid();
    this.moveCar(dt, input);
    this.collideProps();
    if (this.dawnT >= 0) this.dawnStep(dt); else this.director(dt);
    if (this.dawnT < 0) this.fire(dt);
    this.moveEnemies(dt);
    this.moveHostiles(dt);
    this.collect(dt);
    this.stationStep(dt);
    if (this.P.regen) this.car.hp = Math.min(this.car.max, this.car.hp + this.P.regen * dt);
    this.enemies = this.enemies.filter((e) => !e.dead);
  }
  dawnStep(dt) {
    this.dawnT += dt;
    const R = this.dawnT * 26;
    for (const e of this.enemies) if (!e.dead && Math.hypot(e.x - this.car.x, e.z - this.car.z) < R) { e.dead = true; this.emit('kill', { x: e.x, z: e.z, k: e.k, r: e.r, src: 'dawn', a: e.a, s: e.s }); }
    if (this.dawnT > 5.5 && !this.won) { this.won = true; this.emit('win', {}); }
  }

  moveCar(dt, inp) {
    const c = this.car, C = CARS[this.carId], P = this.P;
    c.inv -= dt; c.dim = Math.max(0, c.dim - dt); c.oil -= dt; c.web -= dt; c.hornT -= dt;
    c.sinceHit += dt; if (c.sinceHit > 8 && this.has('chrome') && !c.chrome) { c.chrome = true; this.emit('chrome', {}); }
    this.bestNoHit = Math.max(this.bestNoHit, c.sinceHit);
    c.onRoad = roadDist(c.x, c.z) < 6.4;
    let mag, diff;
    if (inp.wheel) { mag = inp.gas; diff = inp.steer * 1.5; }
    else { mag = Math.min(1, Math.hypot(inp.mx, inp.mz)); diff = mag > 0.1 ? wrap(Math.atan2(inp.mz, inp.mx) - c.a) : 0; }
    let max = C.spd * P.speed * (c.onRoad ? 1.1 : 1) * (c.web > 0 ? 0.5 : 1);
    if (c.boost > 0) { c.boost -= dt; max *= 1.38; }
    const spd = Math.hypot(c.vx, c.vz), want = !!inp.drift && spd > 4 && this.dawnT < 0;
    if (want && !c.drift) { c.drift = true; c.charge = 0; c.driftT = 0; c.side = diff >= 0 ? 1 : -1; this.emit('driftstart', {}); }
    if (c.drift && Math.abs(diff) > 0.25) c.side = Math.sign(diff);
    if (c.drift && !want) this.releaseDrift();
    // heading
    let aim = diff;
    if (c.drift && mag > 0.1 && !inp.wheel) aim += c.side * 0.42;
    const tr = (c.drift ? 5.6 : 3.9) * C.turn * clamp(spd / 5 + 0.25, 0, 1);
    const turn = clamp(aim * 9, -tr, tr);
    c.steer = damp(c.steer, clamp(turn / 3.5, -1, 1), 12, dt);
    c.a = wrap(c.a + turn * dt);
    // velocity split along / across the heading
    const ca = Math.cos(c.a), sa = Math.sin(c.a);
    let vf = c.vx * ca + c.vz * sa, vl = -c.vx * sa + c.vz * ca;
    const grip = (c.drift ? 1.5 : 8.5) * P.grip * (c.oil > 0 ? 0.2 : 1);
    const keep = Math.exp(-grip * dt), lost = Math.abs(vl) * (1 - keep);
    vl *= keep; vf += lost * (c.drift ? 0.55 : 0.75) * (mag > 0.1 ? 1 : 0);
    const target = max * mag * (c.drift ? 0.94 : 1) * (Math.abs(diff) > 2.2 && !c.drift ? 0.45 : 1);
    if (vf < target) vf = Math.min(target, vf + (c.boost > 0 ? 60 : 21 * P.speed) * dt);
    else vf = damp(vf, target, mag > 0.1 ? 2.2 : 1.6, dt);
    c.vx = vf * ca - vl * sa; c.vz = vf * sa + vl * ca;
    c.x += c.vx * dt; c.z += c.vz * dt;
    c.spd = Math.hypot(c.vx, c.vz);
    c.slip = c.spd > 2 ? wrap(Math.atan2(c.vz, c.vx) - c.a) : 0;
    if (c.drift) {
      c.driftT += dt; this.longestDrift = Math.max(this.longestDrift, c.driftT);
      const sl = Math.abs(c.slip);
      if (sl > 0.12) {
        const b = this.tier(); c.charge += dt * (0.45 + Math.min(1, sl) * 0.9) * P.drift; const n = this.tier();
        if (n > b) this.emit('tier', { n });
      }
    }
    if (c.hb > 0) { c.hb -= dt; if (c.hb <= 0) this.emit('hboff', {}); }
  }
  tier() { const q = this.car.charge; return q > 2.7 ? 3 : q > 1.5 ? 2 : q > 0.6 ? 1 : 0; }
  releaseDrift() {
    const c = this.car, n = this.tier();
    c.drift = false; c.charge = 0;
    if (!n) return;
    let d = [0, 1, 1.7, 2.8][n] * this.P.dur;
    if (this.has('overcharge')) d *= 1.4;
    if (this.carId === 'volt') d *= 1.25;
    if (n >= c.hbTier || c.hb <= 0) c.hbTier = n;
    c.hb = Math.max(c.hb, d); c.hbMax = c.hb; c.boost = [0, 0.25, 0.4, 0.6][n];
    const kick = 2.5 + n * 1.5; c.vx += Math.cos(c.a) * kick; c.vz += Math.sin(c.a) * kick;
    if (n === 3) { this.tier3++; if (this.has('towhook')) for (const g of this.gems) g.pull = 1; }
    this.emit('highbeam', { n });
  }

  prop(ix, iz) {
    if (!this.pcache) this.pcache = new Map();
    const k = ix * 73856093 ^ iz * 19349663;
    let p = this.pcache.get(k);
    if (p === undefined || (p && p.key !== ix + ',' + iz)) { p = propAt(ix, iz, this.seed, this.map); if (this.pcache.size > 4000) this.pcache.clear(); this.pcache.set(k, p); }
    return p;
  }
  collideProps() {
    const c = this.car, ix = Math.floor(c.x / PROP_CELL), iz = Math.floor(c.z / PROP_CELL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const p = this.prop(ix + i, iz + j);
      if (!p || this.broken.has(p.key)) continue;
      const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz), R = p.r + 1.15;
      if (d >= R || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d, vn = c.vx * nx + c.vz * nz;
      if (!p.hard && c.spd > 5) {
        this.broken.add(p.key);
        const small = p.r < 0.5 || p.loot;
        if (!this.has('plow') && c.boost <= 0) { const f = small ? 0.97 : 0.86; c.vx *= f; c.vz *= f; }
        this.emit('smash', { k: p.k, x: p.x, z: p.z, s: p.s, a: p.a, vx: c.vx, vz: c.vz });
        if (p.loot) { const r = this.rng.f(); this.items.push({ k: r < 0.3 ? 'wrench' : 'bolt', n: 6, x: p.x + c.vx * 0.2, z: p.z + c.vz * 0.2, t: 0 }); }
      } else {
        c.x = p.x + nx * R; c.z = p.z + nz * R;
        if (vn < 0) { c.vx -= nx * vn * 1.35; c.vz -= nz * vn * 1.35; if (vn < -7) { this.emit('bump', { x: p.x + nx * p.r, z: p.z + nz * p.r, v: -vn }); } }
      }
    }
  }

  // ---- weapons -------------------------------------------------------------
  fire(dt) {
    const c = this.car, rng = this.rng, ca = Math.cos(c.a), sa = Math.sin(c.a);
    this.tickT = (this.tickT || 0) + dt;
    const tick = this.tickT >= 0.1; if (tick) this.tickT -= 0.1;
    const TK = 0.1;
    const hb = c.hb > 0, hbDmg = hb ? [0, 2.2, 2.7, 3.3][c.hbTier] * (this.has('overcharge') ? 1.5 : 1) * (this.carId === 'volt' ? 1.3 : 1) : 1;
    for (const w of this.weapons) {
      const s = w.s; w.cd -= dt;
      switch (w.id) {
        case 'headlight': {
          const range = s.area * (hb ? 1.45 : 1), half = s.half * (hb ? 1.12 : 1), dim = c.dim > 0 ? 0.55 : 1;
          const x = c.x + ca * 1.2, z = c.z + sa * 1.2;
          this.beam = { x, z, a: c.a, half, range, dim, hb: hb ? c.hbTier : 0 };
          const go = (a, m) => this.sector(x, z, a, half, range, (e, d) => {
            e.litNow = 1;
            if (this.has('mothlamp')) { e.slow = Math.max(e.slow, 0.35); e.slowT = 0.25; }
            if (tick) this.hit(e, s.dmg * TK * hbDmg * dim * m * (1.15 - 0.45 * d / range), 'headlight', hb ? 'crack' : 'light', 0, 0, true);
          });
          go(c.a, 1);
          if (hb && this.has('echo')) { go(c.a + Math.PI, 0.8); this.sectors.push({ x: c.x - ca, z: c.z - sa, a: c.a + Math.PI, half, range, col: 0, i: 1.4 }); }
          break;
        }
        case 'taillight': {
          const x = c.x - ca * 1.5, z = c.z - sa * 1.5, a = c.a + Math.PI;
          this.sectors.push({ x, z, a, half: s.half, range: s.area, col: 1, i: w.evo ? 1.7 : 1.05 });
          this.sector(x, z, a, s.half, s.area, (e, d) => {
            e.litNow = Math.max(e.litNow || 0, 0.6); e.slow = Math.max(e.slow, Math.min(0.75, s.slow)); e.slowT = 0.25;
            if (w.evo && !e.boss && d > 2) { e.vx += (x - e.x) / d * 26 * dt; e.vz += (z - e.z) / d * 26 * dt; }
            if (tick) this.hit(e, s.dmg * TK, 'taillight', 'light', 0, 0, true);
          });
          break;
        }
        case 'underglow': {
          const k = w.evo ? clamp(c.spd / 20, 0.3, 1.4) : 1, r = s.area * (w.evo ? 0.8 + 0.3 * k : 1);
          w.r = r;
          if (tick) this.near(c.x, c.z, r, (e) => { e.litNow = Math.max(e.litNow || 0, 0.5); this.hit(e, s.dmg * TK * (w.evo ? 0.7 + 0.6 * k : 1), 'underglow', 'light', 0, 0, true); });
          break;
        }
        case 'siren': {
          w.ph = (w.ph || 0) + dt * (w.evo ? 5.2 : 3) * Math.sqrt(this.P.haste);
          const n = Math.round(s.count);
          for (let i = 0; i < n; i++) {
            const a = w.ph + i / n * TAU;
            this.sectors.push({ x: c.x, z: c.z, a, half: s.half, range: s.area, col: i % 2 ? 2 : 3, i: 1.25 });
            if (tick) this.sector(c.x, c.z, a, s.half + 0.1, s.area, (e) => { e.litNow = Math.max(e.litNow || 0, 0.7); this.hit(e, s.dmg * TK * 1.6, 'siren', 'light', 0, 0, true); });
          }
          break;
        }
        case 'hazard':
          if (w.cd <= 0) {
            w.cd += s.cd; this.emit('ring', { x: c.x, z: c.z, r: s.area, col: '#ff9a1f' });
            this.near(c.x, c.z, s.area, (e, d2) => { const d = Math.sqrt(d2) || 1; if (w.evo) e.stun = Math.max(e.stun, 0.5); this.hit(e, s.dmg, 'hazard', 'light', (e.x - c.x) / d * 13, (e.z - c.z) / d * 13); });
          }
          break;
        case 'flare':
          if (w.cd <= 0) {
            const n = Math.round(s.count); let any = false;
            for (let i = 0; i < n; i++) {
              const e = this.crowd(24, 6); if (!e) continue; any = true;
              const x = e.x + rng.range(-1.5, 1.5), z = e.z + rng.range(-1.5, 1.5);
              this.flares.push({ x0: w.evo ? x - 8 : c.x, z0: w.evo ? z - 12 : c.z, x1: x, z1: z, x: c.x, z: c.z, y: 1, t: -i * 0.1, T: w.evo ? 0.5 : 0.62, s, evo: w.evo });
            }
            w.cd = any ? s.cd : 0.3; if (any) this.emit('shoot', { k: 'flare' });
          }
          break;
        case 'sparks': {
          const on = c.drift || (w.evo && (hb || c.boost > 0));
          if (on && w.cd <= 0 && c.spd > 4) {
            w.cd = s.cd;
            // sparks fly off the sliding side, fanning around the direction of the slide
            const base = c.drift ? c.a + Math.PI * (0.5 + 0.35) * -c.side : c.a + Math.PI;
            for (let i = 0; i < Math.round(s.count); i++) {
              const a = base + rng.range(-0.75, 0.75), v = rng.range(17, 27);
              this.shots.push({ x: c.x - ca * 1.6, z: c.z - sa * 1.6, vx: Math.cos(a) * v + c.vx * 0.4, vz: Math.sin(a) * v + c.vz * 0.4, r: 0.4, dmg: s.dmg, pierce: s.pierce, life: 0.62, src: 'sparks', seen: new Set() });
            }
          }
          break;
        }
        case 'firetrail': {
          w.dist = (w.dist || 0) + c.spd * dt;
          if (w.dist > s.area * 1.15 && c.spd > 5) { w.dist = 0; this.zones.push({ k: 'fire', x: c.x - ca * 1.8, z: c.z - sa * 1.8, r: s.area, t: s.dur, T: s.dur, dmg: s.dmg, src: 'firetrail', slow: w.evo ? 0.6 : 0 }); }
          break;
        }
        case 'tesla':
          if (w.cd <= 0) {
            const seen = new Set(), pts = [[c.x, c.z]]; let x = c.x, z = c.z, r = s.area;
            for (let i = 0; i < Math.round(s.count); i++) {
              const e = this.nearest(x, z, r, seen); if (!e) break;
              seen.add(e); pts.push([e.x, e.z]); x = e.x; z = e.z; r = s.area * 0.6;
              e.stun = Math.max(e.stun, 0.14); e.litNow = 1; this.hit(e, s.dmg * Math.pow(0.95, i), 'tesla');
            }
            if (pts.length > 1) { w.cd = s.cd; this.emit('bolt2', { pts }); } else w.cd = 0.2;
          }
          break;
        case 'mirrorball':
          if (w.cd <= 0) {
            w.cd = s.cd; const n = Math.round(s.count), off = rng.f() * TAU;
            for (let i = 0; i < n; i++) {
              let a = off + i / n * TAU;
              const e = i < Math.ceil(n / 2) && this.crowd(s.area, 3); if (e) a = Math.atan2(e.z - c.z, e.x - c.x);
              const dx = Math.cos(a), dz = Math.sin(a);
              this.emit('ray', { x: c.x, z: c.z, a, l: s.area, hue: rng.f() });
              this.near(c.x + dx * s.area / 2, c.z + dz * s.area / 2, s.area / 2, (q) => {
                const px = q.x - c.x, pz = q.z - c.z, al = px * dx + pz * dz;
                if (al > 0 && al < s.area && Math.abs(px * dz - pz * dx) < q.r + 0.55) { q.litNow = 1; this.hit(q, s.dmg, 'mirrorball'); }
              });
            }
          }
          break;
        case 'fireflies': {
          const n = Math.round(s.count);
          while (this.flies.length < n) this.flies.push({ x: c.x, z: c.z, vx: 0, vz: 0, cd: rng.f(), e: null, i: this.flies.length });
          for (const f of this.flies) {
            f.cd -= dt;
            if (f.e && (f.e.dead || Math.hypot(f.e.x - c.x, f.e.z - c.z) > s.area * 1.4)) f.e = null;
            if (!f.e && f.cd <= 0) { f.e = this.crowd(s.area, 2) || this.nearest(c.x, c.z, s.area); if (!f.e) f.cd = 0.2; }
            const oa = this.t * 1.6 + f.i / n * TAU, tx = f.e ? f.e.x : c.x + Math.cos(oa) * 3.2, tz = f.e ? f.e.z : c.z + Math.sin(oa) * 3.2;
            const dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz) || 1, v = f.e ? 34 : Math.min(30, d * 7);
            f.vx = damp(f.vx, dx / d * v, 9, dt); f.vz = damp(f.vz, dz / d * v, 9, dt); f.x += f.vx * dt; f.z += f.vz * dt;
            if (f.e && d < f.e.r + 0.6) { f.e.litNow = 1; this.hit(f.e, s.dmg, 'fireflies'); f.e = null; f.cd = s.cd; this.emit('zap', { x: f.x, z: f.z }); }
          }
          break;
        }
        case 'horn':
          if (w.cd <= 0) {
            let n = 0; this.sector(c.x, c.z, c.a, s.half, s.area, () => n++);
            if (!n) { w.cd = 0.15; break; }
            w.cd = s.cd; c.hornT = 0.3; this.emit('horn', { x: c.x, z: c.z, a: c.a, half: Math.min(Math.PI, s.half), r: s.area });
            this.sector(c.x, c.z, c.a, s.half, s.area, (e, d) => { d = d || 1; e.stun = Math.max(e.stun, e.boss ? 0.1 : 0.55); this.hit(e, s.dmg, 'horn', 'crack', (e.x - c.x) / d * 17, (e.z - c.z) / d * 17); });
          }
          break;
        case 'speedcam':
          if (w.cd <= 0) {
            w.cd = s.cd;
            for (let i = 0; i < Math.round(s.count); i++) { const o = i ? (i % 2 ? 4 : -4) : 0; this.cams.push({ x: c.x - ca * 2.5 - sa * o, z: c.z - sa * 2.5 + ca * o, a: c.a + Math.PI, t: s.dur, arm: 0.35, n: w.evo ? 3 : 1, s }); }
            if (this.cams.length > 14) this.cams.splice(0, this.cams.length - 14);
          }
          break;
        case 'sunstrike':
          if (w.cd <= 0) {
            let any = false;
            for (let i = 0; i < Math.round(s.count); i++) { const e = this.crowd(26, 10); if (!e) continue; any = true; this.strikes.push({ x: e.x, z: e.z, r: s.area, dmg: s.dmg, src: 'sunstrike', t: 0.55 + i * 0.22, kind: 'sun', T: 0.55 + i * 0.22, evo: w.evo }); this.emit('mark', { x: e.x, z: e.z, r: s.area, T: 0.55 + i * 0.22 }); }
            w.cd = any ? s.cd : 0.4;
          }
          break;
      }
    }
    // things already in flight
    for (const p of this.shots) {
      p.life -= dt; p.x += p.vx * dt; p.z += p.vz * dt; p.vx *= 1 - 1.6 * dt; p.vz *= 1 - 1.6 * dt;
      if (p.life > 0) this.near(p.x, p.z, p.r, (e) => { if (p.pierce < 0 || p.seen.has(e)) return; p.seen.add(e); p.pierce--; this.hit(e, p.dmg, p.src, 'light', p.vx * 0.12, p.vz * 0.12); });
    }
    this.shots = this.shots.filter((p) => p.life > 0 && p.pierce >= 0);
    for (const f of this.flares) {
      f.t += dt; const u = clamp(f.t / f.T, 0, 1);
      f.x = lerp(f.x0, f.x1, u); f.z = lerp(f.z0, f.z1, u); f.y = f.evo ? 1 + (1 - u) * 22 : 1 + Math.sin(u * Math.PI) * 6;
      if (f.t >= f.T) {
        f.done = true; this.zones.push({ k: 'flare', x: f.x1, z: f.z1, r: f.s.area, t: f.s.dur, T: f.s.dur, dmg: f.s.dmg, src: 'flare' });
        this.emit('boom', { x: f.x1, z: f.z1, r: f.s.area * (f.evo ? 1.2 : 0.7), col: '#ff5a6e', small: !f.evo });
        this.near(f.x1, f.z1, f.s.area, (e) => this.hit(e, f.s.dmg * (f.evo ? 2.6 : 0.9), 'flare'));
      }
    }
    this.flares = this.flares.filter((f) => !f.done);
    for (const m of this.cams) {
      m.t -= dt; m.arm -= dt;
      if (m.arm <= 0 && this.nearest(m.x, m.z, m.s.area * 0.62)) {
        m.n--; m.arm = 0.45; this.emit('camflash', { x: m.x, z: m.z, r: m.s.area });
        this.near(m.x, m.z, m.s.area, (e) => { e.stun = Math.max(e.stun, e.boss ? 0.15 : 0.9); e.litNow = 1; this.hit(e, m.s.dmg, 'speedcam'); });
      }
    }
    this.cams = this.cams.filter((m) => m.t > 0 && m.n > 0);
    for (const k of this.strikes) {
      k.t -= dt; if (k.t > 0) continue;
      if (k.kind === 'burst') { this.emit('boom', { x: k.x, z: k.z, r: k.r, col: '#ffb060' }); this.near(k.x, k.z, k.r, (e) => this.hit(e, k.dmg, k.src)); if (k.src === 'chain' && (k.x - c.x) ** 2 + (k.z - c.z) ** 2 < 9) this.hurt(16, 'tick', k.x, k.z); }
      else {
        this.emit('sun', { x: k.x, z: k.z, r: k.r, evo: k.evo });
        this.near(k.x, k.z, k.r, (e) => { e.litNow = 1; this.hit(e, k.dmg, 'sunstrike', 'crack'); });
        if (k.evo) this.zones.push({ k: 'sun', x: k.x, z: k.z, r: k.r * 0.8, t: 2.2, T: 2.2, dmg: k.dmg * 0.7, src: 'sunstrike', chase: 9 });
      }
      k.done = true;
    }
    this.strikes = this.strikes.filter((k) => !k.done);
    for (const z of this.zones) {
      z.t -= dt; if (z.foe) continue;
      if (z.chase) { const e = this.nearest(z.x, z.z, 16); if (e) { const d = Math.hypot(e.x - z.x, e.z - z.z) || 1; z.x += (e.x - z.x) / d * Math.min(d, z.chase * dt); z.z += (e.z - z.z) / d * Math.min(d, z.chase * dt); } }
      if (tick) this.near(z.x, z.z, z.r, (e) => { if (e.fly && z.k === 'fire') return; e.litNow = Math.max(e.litNow || 0, 0.5); if (z.slow) { e.slow = Math.max(e.slow, z.slow); e.slowT = 0.2; } this.hit(e, z.dmg * TK, z.src, 'light', 0, 0, true); });
    }
    this.zones = this.zones.filter((z) => z.t > 0);
  }

  // ---- enemies -------------------------------------------------------------
  moveEnemies(dt) {
    const c = this.car, rng = this.rng, fx = Math.cos(c.a), fz = Math.sin(c.a);
    const hbHit = c.boost > 0 ? 1.6 : 1;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i]; if (e.dead) continue;
      const L = e.litNow || 0; e.litNow = 0; e.lit = damp(e.lit, L, L > e.lit ? 18 : 5, dt);
      e.hit = Math.max(0, e.hit - dt * 7);
      e.numT -= dt; if (e.num >= 1 && e.numT <= 0) { this.emit('num', { x: e.x, z: e.z, r: e.r, n: e.num, c: e.numCrit }); e.num = 0; e.numCrit = false; e.numT = 0.5; }
      if (e.spawnT > 0) { e.spawnT -= dt; continue; }
      const dx = c.x - e.x, dz = c.z - e.z, d = Math.hypot(dx, dz) || 1e-3;
      if (e.life > 0 && (e.life -= dt) <= 0) e.dir = undefined;
      if (d > 60 && !e.boss) { const [x, z] = this.ringPos(true, 44); e.x = x; e.z = z; e.vx = e.vz = 0; e.dir = undefined; continue; }
      if (e.slowT > 0) e.slowT -= dt; else e.slow = 0;
      if (e.stun > 0) e.stun -= dt;
      let ux = dx / d, uz = dz / d, sp = e.spd * (1 - e.slow);
      if (e.boss) { bossThink(this, e, dt, dx, dz, d); }
      else if (e.stun > 0) sp = 0;
      else {
        e.stT -= dt;
        switch (e.k) {
          case 'skitter': {
            if (e.dir !== undefined) { ux = Math.cos(e.dir); uz = Math.sin(e.dir); break; }
            const s = Math.sin(this.t * 5 + e.ph) * 0.8; const q = ux; ux += -uz * s; uz += q * s; break;
          }
          case 'moth': { // heads for the lit patch ahead of the car, then the car itself
            const tx = c.x + fx * 6 + Math.cos(this.t * 2 + e.ph) * 3, tz = c.z + fz * 6 + Math.sin(this.t * 2.3 + e.ph) * 3;
            if (d > 5) { const q = Math.hypot(tx - e.x, tz - e.z) || 1; ux = (tx - e.x) / q; uz = (tz - e.z) / q; } break;
          }
          case 'stalker': if (L > 0 || e.lit > 0.35) sp = 0; break;
          case 'spitter':
            if (d < 15) sp *= d < 10 ? -0.7 : 0;
            if (e.stT <= 0 && d < 24) { e.stT = 3.2; const lead = d / 15, a = Math.atan2(dz + c.vz * lead * 0.6, dx + c.vx * lead * 0.6); const n = e.elite ? 5 : 1; for (let j = 0; j < n; j++) this.shootFoe(e.x, e.z, a + (j - (n - 1) / 2) * 0.22, 14, e.dmg, 0.55); }
            break;
          case 'charger':
            if (e.st === 0) { if (d < 17 && e.stT <= 0) { e.st = 1; e.stT = 0.75; } }
            else if (e.st === 1) { sp = 0; e.dirA = Math.atan2(dz + c.vz * 0.35, dx + c.vx * 0.35); if (e.stT <= 0) { e.st = 2; e.stT = 0.85; this.emit('charge', { x: e.x, z: e.z }); } }
            else { sp = 27; ux = Math.cos(e.dirA); uz = Math.sin(e.dirA); if (e.stT <= 0) { e.st = 0; e.stT = 2.5; } }
            break;
          case 'tick':
            if (e.st === 0 && d < 4.2) { e.st = 1; e.stT = 0.7; }
            else if (e.st === 1) { sp *= 0.5; if (e.stT <= 0) { e.dead = true; this.kills++; this.emit('boom', { x: e.x, z: e.z, r: 4.2, col: '#ff2f7d' }); this.burst(e.x, e.z, 4, 40 * this.hpMul(), 'chain2'); if (d < 4.8) this.hurt(e.dmg, 'tick', e.x, e.z); this.gem(e.x, e.z, e.xp); continue; } }
            break;
        }
        // separation: looks at the grid cell only, which is plenty at this density
        const cx = clamp(((e.x - this.ox) / GC) | 0, 0, GN - 1), cz = clamp(((e.z - this.oz) / GC) | 0, 0, GN - 1);
        let n = 0, px = 0, pz = 0;
        for (let j = this.heads[cz * GN + cx]; j >= 0 && n < 8; j = this.next[j]) {
          if (j === i || j >= this.gridCount) continue; const o = this.enemies[j]; if (o.dead || o.fly !== e.fly) continue; n++;
          const ax = e.x - o.x, az = e.z - o.z, q = ax * ax + az * az, R = (e.r + o.r) * 0.95;
          if (q < R * R && q > 1e-5) { const l = Math.sqrt(q), m = (R - l) / l * (o.heavy && !e.heavy ? 1 : 0.5); px += ax * m; pz += az * m; }
        }
        e.x += px * Math.min(1, dt * 9); e.z += pz * Math.min(1, dt * 9);
      }
      if (!e.boss) {
        e.x += (ux * sp + e.vx) * dt; e.z += (uz * sp + e.vz) * dt;
        const k = Math.exp(-5.5 * dt); e.vx *= k; e.vz *= k; e.mv = Math.abs(sp);
        if (sp > 0.1) e.a = wrap(e.a + wrap(Math.atan2(uz, ux) - e.a) * Math.min(1, dt * 9));
        else if (e.stun <= 0) e.a = wrap(e.a + wrap(Math.atan2(dz, dx) - e.a) * Math.min(1, dt * 6));
      }
      // contact with the car: the car is a capsule along its heading
      if (d < e.r + 2.7 && !this.dead) {
        const rx = e.x - c.x, rz = e.z - c.z, al = clamp(rx * fx + rz * fz, -1.35, 1.35);
        const qx = rx - fx * al, qz = rz - fz * al, q = Math.hypot(qx, qz) || 1e-3, R = e.r + 0.95;
        if (q < R) {
          const nx = qx / q, nz = qz / q, vn = c.vx * nx + c.vz * nz; // closing speed into the enemy
          e.cd -= dt;
          if (vn > 7 && e.cd <= 0) {
            e.cd = 0.35;
            const dmg = vn * 2.5 * this.P.ram * hbHit * (1 + this.level * 0.035);
            this.hit(e, dmg, 'ram', 'crack', nx * vn * 1.25, nz * vn * 1.25);
            this.emit('ram', { x: e.x, z: e.z, v: vn, heavy: e.heavy });
            if (!e.dead) { // survived: that costs you
              if (!this.has('plow')) { const m = e.boss ? 0.9 : e.heavy ? 0.5 : 0.1; c.vx -= nx * vn * m; c.vz -= nz * vn * m; }
              if (e.heavy) this.hurt(e.dmg * 0.6, e.k, e.x, e.z);
            } else if (!this.has('plow') && c.boost <= 0) { const m = e.heavy ? 0.9 : 0.982; c.vx *= m; c.vz *= m; }
          } else if (e.cd <= 0) {
            if (this.hurt(e.dmg, e.k, e.x, e.z)) { if (e.k === 'moth') { c.dim = 2.2; this.emit('dim', {}); e.vx += nx * 12; e.vz += nz * 12; } }
            e.cd = 0.5;
          }
          if (!e.dead && !e.boss) { e.x += nx * (R - q); e.z += nz * (R - q); }
        }
      }
    }
  }
  shootFoe(x, z, a, v, dmg, r = 0.55, life = 4, from = 'spitter') { if (this.bullets.length < 260) this.bullets.push({ x, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, dmg, r, life, from }); }
  warn(x, z, r, T, dmg, from) { this.tele.push({ x, z, r, t: T, T, dmg, from }); }
  moveHostiles(dt) {
    const c = this.car;
    for (const b of this.bullets) {
      b.life -= dt; b.x += b.vx * dt; b.z += b.vz * dt;
      if ((b.x - c.x) ** 2 + (b.z - c.z) ** 2 < (b.r + 1) ** 2) { if (this.hurt(b.dmg, b.from, b.x, b.z)) b.life = 0; }
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);
    for (const w of this.tele) {
      w.t -= dt; if (w.t > 0) continue; w.done = true;
      this.emit('slam', { x: w.x, z: w.z, r: w.r });
      if ((w.x - c.x) ** 2 + (w.z - c.z) ** 2 < (w.r + 0.7) ** 2) this.hurt(w.dmg, w.from, w.x, w.z);
    }
    this.tele = this.tele.filter((w) => !w.done);
    for (const z of this.zones) if (z.foe && (z.x - c.x) ** 2 + (z.z - c.z) ** 2 < z.r * z.r) { if (z.k === 'dust') c.dim = Math.max(c.dim, 0.3); if (z.k === 'oil') c.oil = 0.3; if (z.k === 'web') c.web = 0.2; }
  }

  // ---- pickups and stations --------------------------------------------------
  collect(dt) {
    const c = this.car, R = 4.6 * this.P.magnet, all = this.dawnT >= 0;
    let got = 0;
    for (const g of this.gems) {
      const dx = c.x - g.x, dz = c.z - g.z, d2 = dx * dx + dz * dz;
      if (all || d2 < R * R) g.pull = Math.max(g.pull, 0.01);
      if (g.pull > 0) {
        g.pull += dt; const d = Math.sqrt(d2) || 1, v = Math.min(12 + g.pull * 70 + c.spd, 90);
        g.x += dx / d * Math.min(d, v * dt); g.z += dz / d * Math.min(d, v * dt);
        if (d < 1.8) { got += g.v; g.got = true; this.emit('gem', { v: g.v }); }
      }
    }
    if (got) { this.gems = this.gems.filter((g) => !g.got); this.gainXp(got); }
    for (const it of this.items) {
      it.t += dt; const dx = c.x - it.x, dz = c.z - it.z, d = Math.hypot(dx, dz) || 1, rr = it.k === 'chest' || it.k === 'relic' ? 2.6 : R;
      if (it.t > 0.4 && d < rr) { it.pull = (it.pull || 0) + dt; const v = 14 + it.pull * 60 + c.spd; it.x += dx / d * Math.min(d, v * dt); it.z += dz / d * Math.min(d, v * dt); }
      if (it.t > 0.4 && d < 1.9) {
        it.got = true; this.emit('item', { k: it.k, x: it.x, z: it.z });
        if (it.k === 'bolt') this.addBolts(it.n);
        else if (it.k === 'wrench') this.heal(this.car.max * 0.2);
        else if (it.k === 'magnet') for (const g of this.gems) g.pull = 1;
        else if (it.k === 'bulb') this.flash(60, 'relic');
        else if (it.k === 'chest') this.pendingChests.push(1);
        else if (it.k === 'relic') this.pendingRelic++;
      }
    }
    this.items = this.items.filter((i) => !i.got && (i.k === 'chest' || i.k === 'relic' || i.t < 90));
  }
  stationStep(dt) {
    const c = this.car, cx = Math.round(c.x / STATION_CELL), cz = Math.floor(c.z / STATION_CELL);
    let best = null, bd = 1e9;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const id = (cx + i) + ',' + (cz + j);
      let s = this.stations.get(id);
      if (s === undefined) { s = stationAt(cx + i, cz + j, this.seed); if (s) Object.assign(s, { prog: 0, lit: 0, used: false }); this.stations.set(id, s); }
      if (!s) continue;
      const d = Math.hypot(s.x - c.x, s.z - c.z);
      if (!s.used && d < bd) { bd = d; best = s; }
      if (s.lit > 0) {
        s.lit -= dt;
        this.near(s.x, s.z, 14, (e) => { e.litNow = 1; e.slow = Math.max(e.slow, 0.3); e.slowT = 0.2; this.hit(e, 45 * dt * Math.sqrt(this.hpMul()), 'station', 'light', 0, 0, true); });
      }
      if (!s.used && this.dawnT < 0) {
        if (d < 6.5) {
          s.prog += dt / 2.6;
          if (s.prog >= 1) {
            s.used = true; s.lit = 14; this.stationsLit++; this.heal(c.max * (this.night >= 8 ? 0.18 : 0.35)); c.dim = 0;
            this.near(s.x, s.z, 15, (e) => { const q = Math.hypot(e.x - s.x, e.z - s.z) || 1; this.hit(e, 40, 'station', 'crack', (e.x - s.x) / q * 22, (e.z - s.z) / q * 22); });
            this.pendingShop = s; this.emit('station', { x: s.x, z: s.z });
          }
        } else s.prog = Math.max(0, s.prog - dt * 0.4);
      }
    }
    this.nextStation = best; this.nextStationD = bd;
  }

  summary() {
    return { map: this.mapId, car: this.carId, night: this.night, daily: this.daily, time: this.t, kills: this.kills, ramKills: this.ramKills, level: this.level, bolts: this.boltsRun, won: this.won, tier3: this.tier3, longestDrift: this.longestDrift, bestNoHit: this.bestNoHit, stations: this.stationsLit, evos: this.evoCount, newEvos: this.newEvos, relics: this.relics.length, killedBy: this.killedBy, dmgBy: { ...this.dmgBy }, seed: this.seed, bossKills: Math.max(0, this.bossIdx - this.bosses.length) };
  }
}
