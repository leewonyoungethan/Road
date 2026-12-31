// DAWNCHASER simulation. No rendering, no DOM: the same code runs in the game, in tests and in balance bots.
// Coordinates are road space: x across (right is +), z along the road, y up.
// Everything that chases you lives in a moving frame (refV) that lags behind your speed,
// so braking makes pursuers overshoot and nitro leaves them behind.
import { WEAPONS, PASSIVES, RELICS, CARS, ENEMIES, LEGS, BOSSES, ROUTES, MAXLVL } from './data.js';
import { rng, clamp, damp } from './rng.js';
import { Track } from './track.js';

export const ROAD = 13;              // half width of the driveable road
export const KMH = 4;                // sim speed -> speedometer
const EDGE = ROAD - 1.1, SLOTS = 5, CAP = 150, NIGHT_MAX = 340;
const has = Object.prototype.hasOwnProperty;
const SAVED = ['seed', 'carId', 'g', 'mid', 'daily', 'day', 'time', 'weapons', 'passives', 'relics', 'banished', 'evolved', 'level', 'xp', 'scrap', 'kills', 'ramKills', 'score', 'rerolls', 'banishes', 'revives', 'rage', 'dmgBy', 'bestCombo', 'topSpeed', 'taken', 'won', 'endless', 'flags', 'closeCalls', 'night', 'touched', 'leg', 'paid', 'paidKills', 'counted', 'wonCounted', 'heat', 'bestChain', 'perfects', 'ods', 'bestThrow', 'throws'];
export const CHAIN = [25, 50, 100, 200, 400];

export class Run {
  constructor({ seed = 1, car = 'ember', garage = {}, midnight = 0, daily = false } = {}) {
    this.seed = seed; this.rand = rng(seed); this.track = new Track(seed);
    this.carId = car; this.car = CARS[car]; this.g = garage; this.mid = midnight; this.daily = daily;
    this.time = 0; this.events = []; this.pending = null; this.queue = [];
    this.weapons = []; this.passives = {}; this.relics = {}; this.banished = {}; this.evolved = 0;
    this.level = 1; this.xp = 0; this.scrap = 0; this.kills = 0; this.ramKills = 0; this.score = 0;
    this.rerolls = 1 + (garage.reroll | 0); this.banishes = garage.banish | 0;
    this.revives = (garage.spare | 0); this.rage = 0;
    this.enemies = []; this.shots = []; this.orbs = []; this.zones = []; this.pools = []; this.pickups = []; this.traffic = [];
    this.uid = 1; this.dmgBy = {}; this.combo = 0; this.bestCombo = 0; this.topSpeed = 0; this.taken = 0; this.won = false; this.over = false;
    this.flags = {}; this.closeCalls = 0;
    this.heat = 0; this.od = 0; this.chain = 0; this.chainT = 0; this.bestChain = 0; this.perfects = 0; this.ods = 0; this.bestThrow = 0; this.throws = 0; this.held = null; this.hookCd = 0; this.calm = 0; this.event = null; this.eventT = 24; this.gates = [];
    this.p = { x: 0, z: 0, y: 0, vy: 0, vx: 0, v: 40, hp: 1, max: 1, nitro: 50, boosting: false, dash: 0, dashDir: 0, dashCd: 0, dashes: 1, inv: 0, hurtT: 9, brake: false, steer: 0, slow: 0, air: false, airKills: 0 };
    this.refV = 40; this.night = 220 + 60 * (garage.head | 0); this.touched = false; this.burnT = 0;
    this.addWeapon(this.car.weapon);
    this.recalc(); this.p.hp = this.p.max; this.p.dashes = this.maxDash;
    this.startLeg(0, 'main');
  }
  emit(t, o = {}) { o.t = t; this.events.push(o); }
  drain() { const e = this.events; this.events = []; return e; }

  // ------------------------------------------------------------------ build
  addWeapon(id) { this.weapons.push({ id, lvl: 1, evo: false, t: .4, a: 0 }); }
  relic(id) { return has.call(this.relics, id); }
  recalc() {
    const P = id => this.passives[id] | 0, g = this.g, m = this.car.mod, r = this.route || {};
    this.power = (1 + .11 * P('bore')) * (1 + .05 * (g.power | 0)) * (this.relic('cursed') ? 1.35 : 1);
    this.area = 1 + .1 * P('lens') + (m.area || 0);
    this.rate = 1 / Math.max(.4, 1 - .07 * P('battery')) * (1 + .04 * P('ammo'));
    this.extra = Math.ceil(P('ammo') / 2);
    this.crit = .05 + .06 * P('dice') + (m.crit || 0);
    this.luck = 1 + .2 * P('dice');
    this.top = 62 * this.car.top * (1 + .06 * P('turbo')) * (1 + .02 * (g.engine | 0)) * (this.relic('leadfoot') ? 1.15 : 1) * (1 + (r.speed || 0));
    this.build = 1.5 * (1 + .25 * P('turbo'));
    this.nitroMax = 100 * (1 + .15 * P('tank'));
    this.nitroGain = (1 + .15 * P('tank')) * (1 + .1 * (g.nitro | 0)) * (1 + (r.nitro || 0));
    this.radius = 4.2 * (1 + .25 * P('magnet')) * (1 + .15 * (g.magnet | 0));
    this.xpMul = 1 + .06 * P('magnet') + .05 * (g.learn | 0) + (m.xp || 0) + (r.xp || 0);
    this.scrapMul = (1 + (m.scrap || 0) + .1 * (g.greed | 0)) * (this.relic('toll') ? 1.6 : 1) * (1 + (r.scrap || 0));
    this.regen = .35 * P('kit') + (m.regen || 0);
    this.armor = 2 * P('bar') + (m.armor || 0);
    this.ram = this.car.ram * (1 + .3 * P('bar'));
    this.maxDash = 1 + (m.dash || 0) + (this.relic('spare') ? 1 : 0);
    const max = this.car.hp + 12 * P('kit') + 10 * (g.hull | 0);
    if (this.p.max > 1 && max > this.p.max) this.p.hp += max - this.p.max;
    this.p.max = max;
  }
  options(n) {
    const out = [], pool = [], add = (o, w) => { if (!this.banished[o.id]) pool.push([o, w]); };
    const own = id => this.weapons.find(w => w.id === id);
    for (const w of this.weapons) {
      const d = WEAPONS[w.id];
      if (w.lvl >= MAXLVL && !w.evo && this.passives[d.evo]) out.push({ kind: 'evo', id: w.id });
      else if (w.lvl < MAXLVL) add({ kind: 'weapon', id: w.id, lvl: w.lvl + 1 }, 1.7);
    }
    if (this.weapons.length < SLOTS) for (const id in WEAPONS) if (!own(id)) add({ kind: 'weapon', id, lvl: 1 }, this.weapons.length < 3 ? 1.1 : .6);
    const np = Object.keys(this.passives).length;
    for (const id in PASSIVES) {
      const l = this.passives[id] | 0;
      const wanted = this.weapons.some(w => WEAPONS[w.id].evo === id);
      if (l ? l < 5 : np < SLOTS) add({ kind: 'passive', id, lvl: l + 1 }, l ? 1 : wanted ? 1.3 : .6);
    }
    out.splice(n);
    while (out.length < n && pool.length) {
      let sum = 0; for (const o of pool) sum += o[1];
      let r = this.rand() * sum, i = 0; while (i < pool.length - 1 && (r -= pool[i][1]) > 0) i++;
      out.push(pool.splice(i, 1)[0][0]);
    }
    if (out.length < n) out.push({ kind: 'heal', id: 'heal' });
    if (out.length < n) out.push({ kind: 'scrap', id: 'scrap' });
    return out;
  }
  apply(o) {
    if (o.kind === 'weapon') { const w = this.weapons.find(w => w.id === o.id); if (w) w.lvl = Math.min(MAXLVL, w.lvl + 1); else this.addWeapon(o.id); }
    else if (o.kind === 'passive') this.passives[o.id] = Math.min(5, (this.passives[o.id] | 0) + 1);
    else if (o.kind === 'evo') { const w = this.weapons.find(w => w.id === o.id); w.evo = true; this.evolved++; this.emit('evolve', { id: o.id }); }
    else if (o.kind === 'heal') this.heal(35);
    else if (o.kind === 'scrap') this.gainScrap(30);
    this.recalc();
  }
  nChoices() { return 3 + (this.relic('fuzzy') ? 1 : 0); }
  // pending screens: level | chest | stop | win | dead
  push(p) { if (this.pending || (this.od > 0 || this.held || this.calm > 0) && (p.type === 'level' || p.type === 'chest')) this.queue.push(p); /* rewards wait, nothing interrupts an overdrive */ else this.pending = p; }
  resolve() {
    this.pending = this.queue.shift() || null;
    if (this.pending && this.pending.type === 'level') this.pending.options = this.options(this.nChoices());
    this.p.inv = Math.max(this.p.inv, .7);
  }
  choose(i) {
    const p = this.pending; if (!p || p.type !== 'level' || !p.options[i]) return false;
    this.apply(p.options[i]);
    if (this.relic('mixtape')) this.explode(this.p.x, this.p.z, 22, 60 * this.legScale(), 'mixtape', 1);
    this.resolve(); return true;
  }
  reroll() { const p = this.pending; if (!p || p.type !== 'level' || this.rerolls < 1) return false; this.rerolls--; p.options = this.options(this.nChoices()); return true; }
  banish(i) {
    const p = this.pending; if (!p || p.type !== 'level' || this.banishes < 1) return false;
    const o = p.options[i]; if (!o || !['weapon', 'passive'].includes(o.kind) || o.lvl > 1) return false;
    this.banishes--; this.banished[o.id] = 1; p.options = this.options(this.nChoices()); return true;
  }
  // ---- rest stop
  price(c) { return Math.round(c * (1 + .22 * this.leg) * (this.mid >= 9 ? 1.4 : 1)); }
  openStop() {
    const ids = Object.keys(RELICS).filter(r => !this.relic(r)), relics = [];
    while (relics.length < 3 && ids.length) relics.push(ids.splice(this.rand.int(ids.length), 1)[0]);
    const rs = Object.keys(ROUTES).filter(r => r !== 'main'), a = rs.splice(this.rand.int(rs.length), 1)[0], b = this.rand() < .3 ? 'main' : this.rand.pick(rs);
    this.push({ type: 'stop', relics: relics.map(id => ({ id, cost: this.price(RELICS[id].cost), sold: false })), routes: [a, b], repair: this.price(25), tune: this.price(45), tuned: 0 });
  }
  buy(what, i) {
    const s = this.pending; if (!s || s.type !== 'stop') return false;
    const pay = c => { if (this.scrap < c) return false; this.scrap -= c; return true; };
    if (what === 'relic') { const r = s.relics[i]; if (!r || r.sold || !pay(r.cost)) return false; r.sold = true; this.relics[r.id] = 1; if (r.id === 'plates') this.revives++; this.recalc(); if (r.id === 'spare') this.p.dashes++; }
    else if (what === 'repair') { if (this.p.hp >= this.p.max || !pay(s.repair)) return false; this.heal(40); s.repair = Math.round(s.repair * 1.3); }
    else if (what === 'tune') { const u = this.upgradable(); if (!u.length || !pay(s.tune)) return false; const o = this.rand.pick(u); this.apply(o); s.last = o; s.tune = Math.round(s.tune * 1.5); }
    else return false;
    this.emit('buy'); return true;
  }
  upgradable() {
    const u = [];
    for (const w of this.weapons) { if (w.lvl < MAXLVL) u.push({ kind: 'weapon', id: w.id, lvl: w.lvl + 1 }); }
    for (const id in this.passives) if (this.passives[id] < 5) u.push({ kind: 'passive', id, lvl: this.passives[id] + 1 });
    return u;
  }
  depart(route) { if (!this.pending || this.pending.type !== 'stop' || !this.pending.routes.includes(route)) return false; this.startLeg(this.leg + 1, route); this.resolve(); return true; }
  goEndless() { if (!this.pending || this.pending.type !== 'win') return false; this.endless = true; this.resolve(); this.openStop(); return true; }

  // ------------------------------------------------------------------ legs
  startLeg(i, route) {
    this.leg = i; this.def = LEGS[i % LEGS.length]; this.route = ROUTES[route]; this.routeId = route;
    this.legStart = this.p.z; this.legT = 0; this.budget = i ? 6 : 13; this.event = null; this.gates = []; this.eventT = i ? 14 : 24; this.boss = null; this.bossDone = 0; this.nextElite = 45; this.wave = 0;
    this.held = null; this.trafficT = 1; this.rampT = 14; this.coinT = 6; this.healT = 40; this.bossHurt = 0;
    this.recalc(); this.emit('leg', { i });
  }
  get progress() { return clamp((this.p.z - this.legStart) / this.def.len, 0, 1); }
  // 0 at midnight, 1 at sunrise: drives the whole look of the game
  get dawn() { return this.leg >= LEGS.length ? 1 : (this.leg + this.progress) / LEGS.length; }
  legScale() { const l = this.leg + this.progress * .8; return (1 + .9 * l + .78 * l * l) * (this.leg > 4 ? 1.35 ** (this.leg - 4) : 1); }
  hpScale() { return 1.6 * this.legScale() * (this.mid >= 1 ? 1.15 : 1) * (this.mid >= 8 ? 1.25 : 1); }
  dmgScale() { return 1.4 * (1 + .33 * this.leg) * (this.mid >= 4 ? 1.2 : 1); }

  // ------------------------------------------------------------------ step
  step(dt, inp) {
    if (this.pending || this.over) return;
    this.time += dt; this.legT += dt;
    this.stepPlayer(dt, inp);
    this.stepNight(dt);
    this.refV = damp(this.refV, this.p.v, 1.15, dt);
    this.direct(dt);
    this.stepWeapons(dt);
    this.stepShots(dt);
    this.stepEnemies(dt);
    this.stepOrbs(dt);
    this.stepZones(dt);
    this.stepPools(dt);
    this.stepHook(dt, inp);
    this.stepTraffic(dt);
    this.stepPickups(dt);
    this.stepFun(dt);
    if (this.bossDone > 0 && (this.bossDone -= dt) <= 0) this.endLeg();
  }
  momentum() { return clamp((this.p.v - 38) / 32, 0, 1.6); }
  dmgMul() {
    const p = this.p; let m = this.power * (1 + this.momentum() * (this.relic('speedo') ? .9 : .6)) * (1 + this.rage) * (this.od > 0 ? 1.6 : 1);
    if (p.air && this.relic('moonroof')) m *= 2;
    if (this.car.mod.nightborn && this.night < 220) m *= 1.5;
    return m;
  }
  stepPlayer(dt, inp) {
    const p = this.p, oldZ = p.z;
    const ix = clamp(inp.x || 0, -1, 1); p.steer = damp(p.steer, ix, 10, dt);
    // swerve
    if (p.dashes < this.maxDash && (p.dashCd -= dt) <= 0) { p.dashes++; p.dashCd = 2; }
    if (inp.dash && p.dash <= 0 && p.dashes > 0) {
      p.dash = .24; p.dashDir = ix ? Math.sign(ix) : (p.x > 0 ? -1 : 1); if (p.dashes === this.maxDash) p.dashCd = 2; p.dashes--; p.inv = Math.max(p.inv, .38); p.dashAt = this.time; p.perfect = 0; this.emit('dash');
    }
    if (p.dash > 0) { p.dash -= dt; p.vx = p.dashDir * 38; }
    else p.vx = damp(p.vx, ix * (19 + p.v * .07) * this.car.handling * (p.air ? .6 : 1) * (p.slow > 0 ? .6 : 1), 9, dt);
    // the outside of a bend tugs at you
    const push = p.air ? 0 : -this.track.curve(p.z) * p.v * p.v * .22;
    p.x += (p.vx + push) * dt;
    if (Math.abs(p.x) > EDGE) {
      const hard = Math.abs(p.vx) > 14; p.x = Math.sign(p.x) * EDGE; if (Math.sign(p.vx) === Math.sign(p.x)) p.vx = 0;
      if (!p.air) { p.v -= 5 * dt; this.scrape = (this.scrape || 0) + dt; if (hard && this.scrape > .1) { this.scrape = -.4; this.emit('scrape', { x: p.x, z: p.z }); } }
    } else this.scrape = 0;
    // speed: gets to cruise fast, then momentum builds for as long as you stay clean
    p.brake = !!inp.brake && !this.relic('leadfoot'); p.slow = Math.max(0, p.slow - dt);
    const wasBoost = p.boosting;
    if (inp.nitro && !this.nitroHeld && this.heat >= 100 && !(this.od > 0)) this.overdrive(); this.nitroHeld = !!inp.nitro;
    if (this.od > 0) p.boosting = true; else if (inp.nitro && !p.brake && (p.boosting ? p.nitro > 0 : p.nitro >= 15)) { p.boosting = true; p.nitro = Math.max(0, p.nitro - 34 * dt); } else p.boosting = false;
    if (p.boosting && !wasBoost) this.emit('nitro');
    const top = p.slow > 0 ? this.top * .72 : this.top;
    if (p.boosting) p.v = damp(p.v, this.top + (this.od > 0 ? 36 : 28), 2.6, dt);
    else if (p.brake) p.v = Math.max(22, p.v - 42 * dt);
    else if (p.v > top) p.v = Math.max(top, p.v - 13 * dt);
    else p.v = Math.min(top, p.v + (p.v < 48 ? 11 : this.build) * dt * (this.night < 1 ? 2.2 : 1));
    p.z += p.v * dt; this.topSpeed = Math.max(this.topSpeed, p.v);
    if (p.v * KMH >= 400) this.ach('REDLINE');
    if (p.boosting && this.relic('cables') && (this.cabT = (this.cabT || 0) - dt) <= 0) { this.cabT = .28; let n = 0; for (const e of this.enemies) if (n < 6 && Math.hypot(e.x - p.x, e.z - p.z) < 13) { n++; this.emit('arc', { x: p.x, z: p.z, y: 1, x2: e.x, z2: e.z, y2: e.y }); this.hit(e, 16 * this.legScale() ** .6, 'cables'); } }
    // air
    if (p.air) {
      p.vy -= 27 * dt; p.y += p.vy * dt;
      if (p.y <= 0) { p.y = 0; p.air = false; this.emit('land'); this.explode(p.x, p.z, 9, 26 * this.legScale() * this.ram, 'landing', .9); if (p.airKills >= 15) this.ach('AIR'); }
    }
    p.inv = Math.max(0, p.inv - dt); p.hurtT += dt;
    if (this.regen) p.hp = Math.min(p.max, p.hp + this.regen * dt);
    this.score += (p.z - oldZ) * .1;
    if (p.z * .00111 >= 80) this.ach('ENDLESS');
  }
  stepNight(dt) {
    const p = this.p, tired = this.mid >= 10 ? 1 : .8;
    // It accelerates through each leg; bosses hold it back a little.
    let nv = (53 + this.leg * 1.7 + Math.min(this.legT, 220) * .062 * (this.boss ? tired : 1)) * (this.mid >= 3 ? 1.04 : 1) * (this.relic('cursed') ? 1.06 : 1) * (this.route.night || 1);
    if (this.leg > 4) nv += (this.leg - 4) * 1.5;
    if (this.bossDone > 0) nv = 20;
    this.nightV = nv;
    this.night = clamp(this.night + (p.v - nv) * .9 * dt, -6, NIGHT_MAX);
    if (this.night <= 0) {
      if (!this.touched) this.emit('caught'); this.touched = true; this.burnT += dt;
      p.hp -= (5 + this.burnT * 3) * dt * (this.car.mod.nightborn ? .5 : 1); p.hurtT = 0;
      if (p.hp <= 0) this.die('night');
    } else { this.burnT = Math.max(0, this.burnT - dt); if (this.touched && this.night > 250) { this.touched = false; this.ach('NIGHTMARE'); } }
  }
  ach(id) { if (!this.flags[id]) { this.flags[id] = 1; this.emit('ach', { id }); } }
  heal(n) { const p = this.p, k = Math.min(p.max - p.hp, n * (this.mid >= 6 ? .5 : 1)); p.hp += k; if (k > .5) this.emit('heal', { n: k }); }
  gainScrap(n) { this.scrap += n * this.scrapMul; if (this.scrap >= 300) this.ach('RICH'); }
  hurt(d, why) {
    const p = this.p; if (p.inv > 0 || this.over || this.od > 0 || p.boosting && why !== 'orb' && why !== 'zone') return false;
    d = Math.max(1, d * this.dmgScale() - this.armor); if (this.relic('baby') && p.hp < p.max * .35) d *= .5;
    p.hp -= d; p.inv = .55; p.hurtT = 0; this.taken += d; this.bossHurt += d; this.combo = 0; this.heat *= .75;
    p.v = Math.max(28, p.v * .9 - 1.5);
    if (this.relic('piggy')) this.drop('scrap', p.x, p.z + 12, 3);
    this.emit('hurt', { d, why }); if (p.hp <= 0) this.die(why); return true;
  }
  die(why) {
    const p = this.p;
    if (this.revives > 0) { this.revives--; p.hp = p.max * .5; p.inv = 3; this.night = Math.max(this.night, 220); this.burnT = 0; this.emit('revive'); this.explode(p.x, p.z, 40, 200 * this.legScale(), 'revive', 2); return; }
    p.hp = 0; this.over = true; this.cause = why; this.emit('dead', { why }); this.pending = { type: 'dead' };
  }

  // ------------------------------------------------------------------ the fun part: risk fills the heat, heat buys overdrive
  addHeat(n) { if (this.od > 0) return; const was = this.heat; this.heat = Math.min(100, was + n * .36); if (was < 100 && this.heat >= 100) this.emit('odready'); }
  overdrive() { this.heat = 0; this.od = 6; this.odT = 0; this.ods++; this.p.nitro = this.nitroMax; this.emit('od'); this.explode(this.p.x, this.p.z, 24, 60 * this.legScale(), 'overdrive', 2); }
  // a swerve at the very last moment
  perfect() {
    const p = this.p; if (p.perfect) return; p.perfect = 1; this.perfects++; p.inv = Math.max(p.inv, .6); p.dashes = Math.min(this.maxDash, p.dashes + 1); this.nitro(25); this.addHeat(18); this.score += 100;
    this.emit('perfect'); this.explode(p.x, p.z + 5, 17, 48 * this.legScale(), 'counter', 1.6);
  }
  chainReward(e) {
    const n = this.chain, i = CHAIN.indexOf(n); if (i < 0 && !(n > 400 && n % 200 === 0)) return; this.emit('chain', { n, i: i < 0 ? 4 : i });
    if (i === 0) this.drop('scrap', e.x, e.z, 4); else if (i === 1) { this.nitro(40); this.vacuum = 1; } else if (i === 2) { this.addHeat(35); this.vacuum = 1; } else this.drop('chest', e.x, e.z, 1);
  }
  startEvent() {
    const p = this.p, R = this.rand, kinds = ['gold', 'gates', 'bowl'].filter(k => k !== this.lastEvent), type = this.lastEvent = R.pick(kinds), E = this.event = { type, n: 0, goal: { gold: 3, gates: 6, bowl: 8 }[type], t: { gold: 20, gates: 14, bowl: 17 }[type] };
    if (type === 'gold') { this.addTraffic('truck', R.range(-7, 7), 90, p.v); Object.assign(this.traffic.at(-1), { gold: 1, hp: 3, tx: 0, turn: 0, wait: 0 }); p.nitro = Math.max(p.nitro, 70); }
    else if (type === 'gates') { let x = p.x; for (let i = 0; i < E.goal; i++) { x = clamp(x + R.sign() * R.range(4, 8.5), -9.5, 9.5); this.gates.push({ x, z: p.z + 170 + i * 74, i, hit: 0 }); } }
    else { const gap = R.int(6); for (let row = 0; row < 5; row++) for (let l = 0; l < 6; l++) if (l !== gap && (l + row) % 2 === 0) this.addTraffic(R() < .2 ? 'truck' : 'car', -10.5 + 4.2 * l, 190 + row * 13, 16); p.nitro = this.nitroMax; }
    this.emit('event', { type });
  }
  eventWin() {
    const E = this.event, p = this.p; if (!E || E.won) return; E.won = 1; E.t = Math.min(E.t, 2); this.emit('eventwin', { type: E.type }); this.addHeat(30); this.score += 1000; this.vacuum = 1;
    if (E.type === 'gates') { this.gainScrap(20); p.nitro = this.nitroMax; this.heal(12); } else this.drop('chest', clamp(p.x, -9, 9), p.z + 16, 1);
  }
  stepFun(dt) {
    const p = this.p, E = this.event;
    if (this.od > 0 && (this.odT += dt) && (this.od -= dt) <= 0) { this.od = 0; p.inv = Math.max(p.inv, 1); this.emit('odend'); this.explode(p.x, p.z, 30, 80 * this.legScale(), 'overdrive', 2); }
    if (this.chain && !this.boss && (this.chainT -= dt) <= 0) { if (this.chain >= CHAIN[0]) this.emit('chainend', { n: this.chain }); this.chain = 0; }
    if (this.queue.length && !this.pending && !(this.od > 0 || this.held || this.calm > 0)) this.resolve();
    if (this.vacuum > 0) this.vacuum -= dt;
    for (const g of this.gates) if (!g.past && p.z >= g.z) { g.past = 1; if (Math.abs(p.x - g.x) < 3.5) { g.hit = 1; if (E) E.n++; this.nitro(12); this.addHeat(5); this.emit('gate', { n: E?.n || 1, x: g.x, z: g.z }); } else this.emit('gatemiss'); }
    this.gates = this.gates.filter(g => g.z > p.z - 30);
    if (E) { if (E.n >= E.goal) this.eventWin(); if ((E.t -= dt) <= 0) { this.event = null; if (!E.won) this.emit('eventfail', { type: E.type }); } }
    else if (!this.boss && !this.bossDone && this.progress < .84 && (this.eventT -= dt) <= 0) { this.eventT = this.rand.range(24, 34); this.startEvent(); }
  }
  // one car sent flying into another sends that one flying too
  launch(c, v, ram, by) {
    const e = this.nearest(c.x, c.z + 20, 30); c.hit = 1; c.fly = 2.2; c.vy = 7; c.v = v; c.vx = by ? clamp((c.x - by.x) * 5 + this.rand.range(-6, 6), -16, 16) : e ? clamp((e.x - c.x) * 1.6, -16, 16) : this.rand.range(-6, 6);
    if (ram) { this.score += 50; this.addHeat(3); if (this.event?.type === 'bowl') this.event.n++; } this.emit('crash', { x: c.x, z: c.z, ram, by: !!by });
  }
  stepGold(c, dt) {
    const p = this.p, R = this.rand, dz = c.z - p.z; c.wait -= dt; if ((c.turn -= dt) <= 0) { c.turn = R.range(.9, 1.7); c.tx = R.range(-9, 9); } c.x = damp(c.x, c.tx, 1.6, dt);
    c.v = this.event?.type === 'gold' && !this.event.won ? damp(c.v, c.wait > 0 ? this.top + 40 : p.boosting ? this.top + 4 : p.v + clamp((27 - dz) * .8, -30, 30), 5, dt) : c.v + 40 * dt;
    if (c.wait <= 0 && Math.abs(dz) < c.hz + 2.6 && Math.abs(c.x - p.x) < c.hx + 1.4 && p.y < 2) this.goldHit(c); else if (dz > 260) c.gone = 1;
  }
  goldHit(c) {
    const R = this.rand; {
      c.hp--; c.wait = .7; if (this.event?.type === 'gold') this.event.n++; for (let i = 0; i < 6; i++) this.drop('scrap', c.x + R.range(-3, 3), c.z + R.range(-1, 5), 2); this.emit('goldhit', { x: c.x, z: c.z, left: c.hp });
      if (c.hp <= 0) { c.gone = 1; this.explode(c.x, c.z, 16, 120 * this.legScale(), 'barrel', 1.6); }
    }
  }
  // ------------------------------------------------------------------ the hook: grab a car, swing it, throw it
  hookable(c) { return !c.held && !c.hit && !c.gold && !c.gone && !(c.fly > 0) && c.k !== 'ramp'; }
  hookTarget() { const p = this.p; let b = null, bs = 1e9; for (const c of this.traffic) { const dz = c.z - p.z; if (!this.hookable(c) || dz < -6 || dz > 62) continue; const s = Math.abs(dz) + Math.abs(c.x - p.x) * 1.4; if (s < bs) { bs = s; b = c; } } return b; }
  // where a throw goes: the boss, else whatever is worth the most ahead, nudged by the wheel
  aim() { if (this.boss && !this.boss.hidden) return this.boss; const p = this.p; let b = null, bs = -1e9; for (const e of this.enemies) { const dz = e.z - p.z; if (e.dead || e.hidden || dz < 8 || dz > 105) continue; let s = -Math.abs(e.x - p.x - p.steer * 9) * .5 - dz * .03 + (e.elite ? 12 : 0); for (const o of this.enemies) if (Math.abs(o.x - e.x) < 6 && Math.abs(o.z - e.z) < 9) s++; if (s > bs) { bs = s; b = e; } } return b; }
  hookDmg(h) { return this.legScale() * this.ram * (1 + this.level * .02) * (1 + .22 * (h.load - 1)); }
  stepHook(dt, inp) {
    const p = this.p; this.calm = Math.max(0, this.calm - dt); this.hookCd = Math.max(0, this.hookCd - dt); const h = this.held, on = !!inp.hook, edge = on && !this.hookWas; this.hookWas = on; this.target = h ? null : this.hookTarget();
    if (!h) {
      if (on && this.hookCd <= 0) { const c = this.target; if (c) { const dx = c.x - p.x, dz = c.z - p.z - 2; c.held = 1; this.held = { c, a: Math.atan2(dx, dz), d: Math.hypot(dx, dz), w: 3, dir: dx > 0 ? -1 : 1, t: 0, load: 1, hits: 0, cd: new Map() }; this.emit('grab', { x: c.x, z: c.z }); } else if (edge) this.emit('hookmiss'); }
      return;
    }
    const c = h.c, R = 7 + (h.load - 1) * .7 + (c.k === 'truck' ? 1.2 : 0), was = h.a; h.t += dt; h.d = damp(h.d, R, 11, dt); if (h.d < R + 5) h.w = damp(h.w, 12.5, 2.4, dt); h.a += h.w * h.dir * dt;
    c.x = p.x + Math.sin(h.a) * h.d; c.z = p.z + 2 + Math.cos(h.a) * h.d * .92; c.y = p.y + .5 + Math.min(1, h.t) * .5; c.spin = h.a; h.charge = Math.min(1, h.t / 1.2); if (h.charge === 1 && !h.full) { h.full = 1; this.emit('charged'); }
    h.front = Math.cos(h.a) > .72; if (Math.floor(h.a / 6.283) !== Math.floor(was / 6.283)) this.emit('swing', { w: h.w });
    const reach = 1.6 + h.load * .45, D = this.hookDmg(h);
    if (h.d < R + 9) {
      for (const e of this.enemies) if (!e.dead && Math.abs(e.x - c.x) < e.r + reach && Math.abs(e.z - c.z) < e.r + reach + .6 && !(h.cd.get(e.id) > this.time)) { h.cd.set(e.id, this.time + .3); const k = this.kills; this.hit(e, 9 * D * (.6 + .6 * h.charge), 'hook', { k: 26, kx: Math.sin(h.a), kz: Math.cos(h.a) }); h.hits += this.kills - k; this.addHeat(.2); this.emit('swinghit', { x: e.x, z: e.z, r: e.r }); }
      for (const o of this.traffic) { if (o === c || Math.abs(o.x - c.x) > o.hx + reach + .4 || Math.abs(o.z - c.z) > o.hz + reach + .4) continue; if (o.gold) { if (o.wait <= 0) this.goldHit(o); } else if (this.hookable(o)) { if (h.load < 6) { o.gone = 1; h.load++; this.addHeat(2); if (this.event?.type === 'bowl') this.event.n++; this.emit('grow', { n: h.load, x: o.x, z: o.z }); } else this.launch(o, p.v + 34, 1, c); } }
      for (const o of this.orbs) if (Math.hypot(o.x - c.x, o.z - c.z) < 2.6 + h.load * .2) o.life = 0; // a car on a chain stops bullets
    }
    if ((!on && h.d < R + 6) || h.t > 4.5) this.throwCar();
  }
  throwCar() {
    const h = this.held, p = this.p, c = h.c, perfect = !!h.front && h.t > .45; this.held = null; this.hookCd = .25; this.calm = .9; this.throws++; const tgt = this.aim(); // aim before the load leaves the chain
    Object.assign(c, { held: 0, thrown: 1, hit: 1, fly: 1.5, tgt, load: h.load, dmg: 21 * this.hookDmg(h) * (.6 + h.charge * 1.1) * (perfect ? 1.6 : 1), k0: h.hits, perfect, charge: h.charge, seen: new Set(), vy: 0, dx: 0, dz: 1 }); if (perfect) this.addHeat(6); this.emit('throw', { x: c.x, z: c.z, perfect, n: h.load });
  }
  stepThrown(c, dt) {
    const p = this.p, sp = 105; c.fly -= dt; c.spin += dt * 16; let q = c.tgt; if (q && !q.dead && !q.hidden && !c.seen.has(q.id)) { const dx = q.x - c.x, dz = q.z + (q.rz || 0) * .02 - c.z, d = Math.hypot(dx, dz) || 1, m = Math.min(1, dt * 16); c.dx += (dx / d - c.dx) * m; c.dz += (dz / d - c.dz) * m; }
    c.x += c.dx * sp * dt; c.z += (p.v + c.dz * sp) * dt; c.y = damp(c.y, 1, 5, dt); if (Math.abs(c.x) > ROAD + 3) c.dx *= -.6; const w = 1.4 + c.load * .55; let end = c.fly <= 0;
    for (const e of this.enemies) if (!e.dead && !c.seen.has(e.id) && Math.abs(e.x - c.x) < e.r + w && Math.abs(e.z - c.z) < e.r + w + 1.6) { c.seen.add(e.id); const k = this.kills; this.hit(e, e.boss ? Math.max(c.dmg, e.max * .004 * (1 + c.charge) * (c.perfect ? 1.6 : 1) * (1 + .3 * (c.load - 1))) : c.dmg, 'hook', { k: 34, kx: this.rand.range(-.7, .7), kz: 1 }); c.k0 += this.kills - k; this.emit('swinghit', { x: e.x, z: e.z, r: e.r }); if (e.boss || e.elite || e === c.tgt) end = 1; }
    for (const o of this.traffic) if (o !== c && !o.held && !o.thrown && !o.hit && !o.gone && o.k !== 'ramp' && Math.abs(o.x - c.x) < o.hx + w && Math.abs(o.z - c.z) < o.hz + w + 1) { if (o.gold) { if (o.wait <= 0) this.goldHit(o); end = 1; } else if (o.k === 'barrel') { o.hit = o.gone = 1; const k = this.kills; this.explode(o.x, o.z, 11, 75 * this.legScale(), 'barrel', 1.4); c.k0 += this.kills - k; } else this.launch(o, p.v + 40, 1, c); }
    if (!end) return; c.gone = 1; const k = this.kills; this.explode(c.x, c.z, (c.k === 'barrel' ? 14 : 9) + 5 * c.charge + c.load * 1.4, c.dmg * .6, 'hook', 1.8); const n = c.k0 + this.kills - k; this.bestThrow = Math.max(this.bestThrow, n); this.score += n * n * 10; this.addHeat(n * .4); if (n >= 5) this.nitro(20); if (n >= 9) this.drop('scrap', c.x, c.z, n >> 1); if (n >= 14) this.vacuum = 1;
    this.emit('thrown', { x: c.x, z: c.z, n, load: c.load, perfect: c.perfect });
  }
  // ------------------------------------------------------------------ director
  spawn(type, x, z, elite = false) {
    const d = ENEMIES[type], hs = this.hpScale();
    const e = { id: this.uid++, type, def: d, x, z, y: d.fly ? 3 : 0, vx: 0, rz: 0, hp: d.hp * hs * (elite ? 9 : 1), r: d.r * (elite ? 1.7 : 1), elite, st: 0, t: this.rand() * 2, cd: 0, flash: 0, burn: 0, burnD: 0, side: this.rand.sign(), age: 0, bite: 0, px: 0 };
    e.max = e.hp; this.enemies.push(e); return e;
  }
  direct(dt) {
    const p = this.p, R = this.rand, pr = this.progress, l = Math.min(this.leg, 9);
    if (!this.boss && !this.bossDone && pr >= 1) this.startBoss();
    if (this.bossDone > 0) return;
    // waves breathe: pressure swells and relents so there is room to feel powerful
    const breathe = .72 + .5 * Math.sin(this.legT * .22 - 1);
    const rate = 1.6 * (2.4 + 1.5 * l + pr * (2.4 + l * .7)) * breathe * (this.route.spawn || 1) * (this.mid >= 5 ? 1.2 : 1) * (this.boss ? .3 : 1);
    this.budget += Math.max(.5, rate) * dt;
    const late = pr > .45 || this.leg > 4;
    if (this.budget > 0 && this.enemies.length < CAP) {
      const pool = late ? [...this.def.pool, ...this.def.late, ...this.def.late] : this.def.pool;
      const type = R.pick(pool), d = ENEMIES[type];
      let n = d.cost < 1.5 ? 3 + R.int(4 + l) : d.cost < 3 ? 1 + R.int(2 + l * .5) : 1 + (R() < .15 * l ? 1 : 0);
      if (type === 'moth') n += 4;
      if (type === 'stalker' && this.enemies.some(e => e.type === 'stalker')) n = 0;
      const ahead = type === 'ox' || type === 'stalker' || type === 'spitter' || type === 'hollow' || R() < .55, cx = R.range(-9, 9);
      for (let i = 0; i < n; i++) this.spawn(type, clamp(cx + R.range(-5, 5), -14, 14), p.z + (ahead ? R.range(105, 135) : R.range(-48, -36)));
      this.budget -= n * d.cost + .3;
    }
    if (!this.boss && this.legT > this.nextElite) {
      this.nextElite += 48 / ((this.route.elites || 1) * (this.mid >= 2 ? 1.4 : 1));
      const e = this.spawn(R.pick(this.def.pool.filter(t => t !== 'moth' && t !== 'ox')), R.range(-6, 6), p.z + 110, true); this.emit('elite', { id: e.id });
    }
    // the road itself: there is always something to throw
    if ((this.preyT = (this.preyT || 0) - dt) <= 0) { this.preyT = .35; let n = 0; for (const c of this.traffic) if (this.hookable(c) && c.z > p.z + 30) n++; if (n < 5) this.trafficT = Math.min(this.trafficT, .2); }
    if ((this.trafficT -= dt * p.v / 50) <= 0) {
      this.trafficT = R.range(1.1, 2.6) / (this.route.traffic || 1) * (this.boss ? 2 : 1);
      const r = R(), x = -10.5 + 4.2 * R.int(6);
      if (r < .62) this.addTraffic(R() < .25 ? 'truck' : 'car', x, 260, R.range(16, 27));
      else if (r < .82) this.addTraffic('barrel', x, 260, 0);
      else this.addTraffic('wreck', x, 260, 0);
    }
    if ((this.rampT -= dt) <= 0) { this.rampT = R.range(16, 26) / (this.route.ramps || 1) / (this.relic('moonroof') ? 1.6 : 1); const x = R.range(-8, 8); this.addTraffic('ramp', x, 270, 0); for (let i = 0; i < 7; i++) this.pickups.push({ k: 'scrap', x, z: p.z + 290 + i * 7, y: 3 + Math.sin(i / 6 * Math.PI) * 3, n: 1, fix: 1, t: 0 }); }
    if ((this.coinT -= dt) <= 0) { this.coinT = R.range(6, 11); let x = R.range(-9, 9); const s = R.range(-1.2, 1.2); for (let i = 0; i < 6; i++) this.pickups.push({ k: 'scrap', x: clamp(x += s, -11, 11), z: p.z + 220 + i * 8, y: 1, n: 1, fix: 1, t: 0 }); }
    if ((this.healT -= dt) <= 0) { this.healT = R.range(34, 48) / (this.route.heals || 1); this.pickups.push({ k: R() < .3 ? 'nitro' : 'heal', x: R.range(-9, 9), z: p.z + 220, y: 1, n: 1, fix: 1, t: 0 }); }
  }
  addTraffic(k, x, ahead, v) { this.traffic.push({ id: this.uid++, k, x, z: this.p.z + ahead, y: 0, v, vx: 0, vy: 0, hx: k === 'truck' ? 1.5 : k === 'ramp' ? 2.6 : k === 'barrel' ? .8 : 1.1, hz: k === 'truck' ? 4.6 : k === 'ramp' ? 3.5 : k === 'barrel' ? .8 : 2.3, fly: 0, hits: 0, spin: 0, close: 0, tint: this.rand() }); }

  // ------------------------------------------------------------------ damage
  hit(e, dmg, src, o = {}) {
    if (e.dead || e.hidden) return;
    const p = this.p; dmg *= this.dmgMul() * (src === 'hook' ? 1 : 1.3);
    if (this.relic('rear') && e.z < p.z) dmg *= 1.45;
    const crit = this.rand() < this.crit * (o.crit || 1); if (crit) dmg *= o.critX || 2;
    e.hp -= dmg; e.flash = 1; this.dmgBy[src] = (this.dmgBy[src] || 0) + dmg;
    if (!e.boss && o.k) { const m = o.k / (e.def.cost > 3 ? 3 : 1) / (e.elite ? 3 : 1); e.vx += (o.kx || 0) * m; e.rz += (o.kz === undefined ? 1 : o.kz) * m; }
    if (o.burn) { if (e.burn <= 0 || o.burn >= e.burnD) { e.burnD = o.burn; e.burnS = src; } e.burn = 2.5; }
    this.emit('hit', { x: e.x, y: e.y + e.r, z: e.z, d: dmg, crit, src });
    if (e.hp <= 0) this.kill(e, src);
  }
  kill(e, src) {
    if (e.dead) return; e.dead = true;
    if (e.boss) return this.bossDead(e);
    this.kills++; this.score += e.def.xp * 5 * (e.elite ? 10 : 1) * (1 + Math.min(4, this.chain / 50)); this.addHeat(e.elite ? 8 : src === 'ram' ? .7 : .14); if (this.od > 0 && this.odT < 8) this.od = Math.min(6, this.od + .05); // kills stretch it, up to a point
    this.chain++; this.chainT = Math.max(.9, 2.4 - this.chain * .006); this.bestChain = Math.max(this.bestChain, this.chain); this.chainReward(e);
    if (this.kills === 1) this.ach('FIRST_KILL'); if (this.kills === 1000) this.ach('KILL_1K');
    if (src === 'ram') { this.ramKills++; this.emit('ramkill'); if (this.relic('rage')) this.rage = Math.min(.4, this.rage + .01); if (this.ramKills === 100) this.ach('RAM_100'); }
    if (this.p.air) this.p.airKills++;
    if (this.relic('pine') && this.kills % 25 === 0) this.heal(3);
    this.p.nitro = Math.min(this.nitroMax, this.p.nitro + .35 * this.nitroGain);
    this.drop('xp', e.x, e.z, e.def.xp * (e.elite ? 8 : 1));
    if (this.rand() < .035 * this.luck) this.drop('scrap', e.x, e.z, 2);
    if (this.rand() < .0035 * this.luck) this.drop('heal', e.x, e.z, 1);
    if (e.elite) { this.drop('chest', e.x, e.z, 1); if (this.relic('lantern')) this.night = Math.min(NIGHT_MAX, this.night + 150); }
    this.emit('kill', { x: e.x, y: e.y, z: e.z, type: e.type, elite: e.elite, r: e.r, src });
    if (e.type === 'ticker') this.boom(e);
  }
  boom(e) { this.explode(e.x, e.z, 6, 34 * this.legScale(), 'ticker', 1); const p = this.p; if (Math.hypot(p.x - e.x, p.z - e.z) < 4.2 && p.y < 2) this.hurt(e.def.dmg, 'ticker'); }
  explode(x, z, r, dmg, src, k = .6) {
    this.emit('boom', { x, z, r, src });
    for (const e of this.enemies.slice()) { const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz); if (d < r + e.r && !e.dead) this.hit(e, dmg * (1 - .4 * Math.min(1, d / r)), src, { k: 16 * k, kx: dx / (d || 1), kz: dz / (d || 1) }); }
  }
  drop(k, x, z, n) {
    if (k === 'xp' && this.pickups.length > 260) { const q = this.pickups.find(q => q.k === 'xp'); if (q) { q.n += n; return; } }
    this.pickups.push({ k, x: clamp(x, -11, 11), z, y: 1, n, fix: 0, t: 0, vx: this.rand.range(-3, 3) });
  }

  // ------------------------------------------------------------------ weapons
  nearest(x, z, max, skip, ahead) {
    let b = null, bd = max * max;
    for (const e of this.enemies) { if (e.dead || e.hidden || skip && skip.has(e.id) || ahead && e.z < z - 4) continue; const dx = e.x - x, dz = e.z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; b = e; } }
    return b;
  }
  shot(kind, src, x, z, a, spd, o) { const s = { kind, src, x, z, y: 1.4, vx: Math.sin(a) * spd, rz: Math.cos(a) * spd, r: .5, life: 1.2, pierce: 0, seen: null, ...o }; this.shots.push(s); return s; }
  stepWeapons(dt) {
    const p = this.p, R = this.rand, A = this.area;
    const rate = this.rate * (this.relic('coffee') && this.night < 160 ? 1.4 : 1);
    for (const w of this.weapons) {
      const s = WEAPONS[w.id].lv(w.lvl), n = (s.n || 1) + this.extra; w.t -= dt * rate; const late = clamp(w.t, -.1, 0); // carry the overshoot, or low frame rates would fire less
      switch (w.id) {
        case 'beams': {
          if (w.t > 0) break; w.t = .1 + late; const range = s.range * A, sp = s.spread * A * (w.evo ? 2 : 1), d = s.dps * .1 * (w.evo ? 1.7 : 1);
          for (const e of this.enemies) { const dz = e.z - p.z; if (dz > 0 && dz < range + e.r && Math.abs(e.x - p.x) < 1.5 + dz * sp + e.r) this.hit(e, d, 'beams', w.evo ? { burn: s.dps * .35 } : {}); }
          break; }
        case 'nails': {
          if (w.t > 0) break; const e = this.nearest(p.x, p.z, 52 * A); if (!e) { w.t = .1; break; } w.t = s.cd * (w.evo ? .58 : 1) + late;
          const lead = Math.hypot(e.x - p.x, e.z - p.z) / 95, a = Math.atan2(e.x + e.vx * lead * .6 - p.x, e.z + e.rz * lead - p.z);
          for (let i = 0; i < n; i++) this.shot('nail', 'nails', p.x, p.z, a + (i - (n - 1) / 2) * .07, 95, { dmg: s.dmg * (w.evo ? 1.25 : 1), pierce: w.evo ? 9 : s.pierce, life: .75 });
          this.emit('shoot', { w: 'nails' }); break; }
        case 'saws': {
          if (w.t > 0) break; w.t = s.cd + late; const big = w.evo ? 1 + this.momentum() * .8 : 1;
          for (let i = 0; i < n; i++) { const a = (i % 2 ? -1 : 1) * R.range(.5, 1.25) + (i % 4 > 1 ? Math.PI * .75 : 0); this.shot('saw', 'saws', p.x, p.z, a, 30, { y: .7, dmg: s.dmg * big, r: 1.1 * A * big * (w.evo ? 1.4 : 1), life: s.life * (w.evo ? 2 : 1), pierce: 999, re: .45, bounce: 1 }); }
          this.emit('shoot', { w: 'saws' }); break; }
        case 'tail': {
          w.a += dt * 5; if (w.t > 0) break; w.t = .1 + late; const range = s.range * A;
          for (const e of this.enemies) { const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz); if (d > range + e.r) continue; let ok; if (w.evo) { ok = true; } else ok = dz < 0 && Math.abs(dx) < 1.8 + -dz * .45 + e.r; if (ok) this.hit(e, s.dps * .1 * (w.evo ? 1.1 : 1), 'tail', { burn: s.burn * 2 }); }
          break; }
        case 'tesla': {
          if (w.t > 0) break; let e = this.nearest(p.x, p.z, 30 * A); if (!e) { w.t = .15; break; } w.t = s.cd + late;
          for (let k = 0; k < 1 + (this.extra > 1 ? 1 : 0); k++) { const seen = new Set(); let x = p.x, z = p.z, y = 2.2; e = k ? this.rand.pick(this.enemies) : e; for (let i = 0; i < s.chain + this.extra && e; i++) { seen.add(e.id); this.emit('arc', { x, y, z, x2: e.x, y2: e.y + e.r, z2: e.z }); x = e.x; z = e.z; y = e.y + e.r; if (w.evo) { this.emit('bolt', { x, z }); this.explode(x, z, 3.6 * A, s.dmg * .75, 'tesla', .3); } this.hit(e, s.dmg, 'tesla'); e = this.nearest(x, z, 15 * A, seen); } }
          this.emit('shoot', { w: 'tesla' }); break; }
        case 'fireworks': {
          if (w.t > 0) break; if (!this.enemies.length) { w.t = .2; break; } w.t = s.cd + late;
          for (let i = 0; i < n; i++) this.shot('rocket', 'fireworks', p.x, p.z, R.range(-.9, .9), 34, { y: 2, dmg: s.dmg, home: 1, boom: s.r * A, split: w.evo ? 5 : 0, life: 2.4, hue: R() });
          this.emit('shoot', { w: 'fireworks' }); break; }
        case 'stereo': {
          if (w.pull > 0) { w.pull -= dt; const r = s.r * A * 1.5; for (const e of this.enemies) { const dx = p.x - e.x, dz = p.z + 4 - e.z, d = Math.hypot(dx, dz); if (d < r && d > 4 && !e.boss) { e.vx += dx / d * 60 * dt; e.rz += dz / d * 60 * dt; } } if (w.pull <= 0) this.bass(s, w, 1.9); }
          if (w.t > 0) break; w.t = s.cd * (w.evo ? 1.15 : 1) + late; if (w.evo) { w.pull = .4; } else this.bass(s, w, 1); break; }
        case 'mirror': {
          w.a += s.spin * dt; if (w.t > 0) break; w.t = .1 + late; const rays = n * (w.evo ? 2 : 1), range = s.range * A;
          for (const e of this.enemies) { const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz); if (d > range + e.r) continue; const a = Math.atan2(dx, dz), half = Math.atan2(e.r + .8, d) + .04; let q = (a - w.a) / (Math.PI * 2 / rays); q = Math.abs(q - Math.round(q)) * (Math.PI * 2 / rays); if (q < half) this.hit(e, s.dmg * .62, 'mirror', w.evo ? { crit: 3, critX: 3 } : {}); }
          break; }
        case 'flares': {
          if (w.t > 0) break; w.t = s.cd + late;
          for (let i = 0; i < n; i++) { const e = this.enemies.length ? R.pick(this.enemies) : null, x = e ? e.x : R.range(-9, 9), z = p.z + (e ? clamp(e.z - p.z, -16, 34) : R.range(6, 26)); this.pools.push({ x: clamp(x, -11, 11), z, r: s.r * A * (w.evo ? 1.6 : 1), t: -.45, life: s.life, dps: s.dps * (w.evo ? 1.4 : 1), src: 'flares', evo: w.evo, tick: 0, fx: p.x, fz: p.z }); }
          this.emit('shoot', { w: 'flares' }); break; }
        case 'shotgun': {
          if (w.t > 0) break; const e = this.nearest(p.x, p.z, s.range * A * 1.1); if (!e) { w.t = .12; break; } w.t = s.cd + late; const a = Math.atan2(e.x - p.x, e.z - p.z), dirs = w.evo ? 4 : 1;
          for (let k = 0; k < dirs; k++) for (let i = 0; i < s.pellets + this.extra; i++) this.shot('pellet', 'shotgun', p.x, p.z, a + k * Math.PI / 2 + R.range(-.3, .3), R.range(60, 80), { dmg: s.dmg, life: s.range * A / 70, pierce: 2, knock: 7 });
          this.emit('shoot', { w: 'shotgun', a }); break; }
      }
    }
  }
  bass(s, w, m) { const p = this.p, r = s.r * this.area * (w.evo ? 1.25 : 1); this.emit('bass', { r, evo: w.evo }); for (const e of this.enemies.slice()) { const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1; if (d < r + e.r) this.hit(e, s.dmg * m, 'stereo', { k: 20, kx: dx / d, kz: dz / d }); } }
  stepShots(dt) {
    const E = this.enemies;
    for (const s of this.shots) {
      s.life -= dt; if (s.life <= 0) { if (s.boom) this.burst(s); continue; }
      if (s.home) { s.tt = (s.tt || 0) + dt; if (!s.tgt || s.tgt.dead) s.tgt = this.nearest(s.x, s.z, 60); if (s.tgt && s.tt > .15) { const dx = s.tgt.x - s.x, dz = s.tgt.z - s.z, d = Math.hypot(dx, dz) || 1; s.vx = damp(s.vx, dx / d * 48, 7, dt); s.rz = damp(s.rz, dz / d * 48, 7, dt); s.y = damp(s.y, s.tgt.y + 1, 4, dt); } }
      s.x += s.vx * dt; s.z += (this.refV + s.rz) * dt;
      if (s.bounce && Math.abs(s.x) > ROAD - .5) { s.x = Math.sign(s.x) * (ROAD - .5); s.vx *= -1; s.spark = 1; }
      if (s.bounce) { const dz = s.z - this.p.z; if (dz > 38 && s.rz > 0 || dz < -20 && s.rz < 0) s.rz *= -1; }
      for (let i = 0; i < E.length; i++) {
        const e = E[i]; if (e.dead || e.hidden) continue; const dz = e.z - s.z, rr = e.r + s.r + (s.rz > 50 ? .6 : 0); if (dz > rr || dz < -rr) continue; const dx = e.x - s.x; if (dx * dx + dz * dz > rr * rr) continue;
        if (s.boom) { s.life = 0; this.burst(s); break; }
        if (s.re) { s.seen ??= new Map(); if ((s.seen.get(e.id) || -9) > this.time - s.re) continue; s.seen.set(e.id, this.time); }
        else if (s.pierce) { s.seen ??= new Set(); if (s.seen.has(e.id)) continue; s.seen.add(e.id); }
        this.hit(e, s.dmg, s.src, { k: s.knock || 2.5, kx: Math.sign(s.vx) * .4, kz: s.rz > 0 ? 1 : -1 });
        if (s.pierce-- <= 0) { s.life = 0; break; }
      }
    }
    this.shots = this.shots.filter(s => s.life > 0);
  }
  burst(s) { if (s.done) return; s.done = 1; this.emit('firework', { x: s.x, y: s.y, z: s.z, r: s.boom, hue: s.hue }); this.explode(s.x, s.z, s.boom, s.dmg, s.src, .5); for (let i = 0; i < s.split; i++) this.shot('rocket', s.src, s.x, s.z, i / s.split * 6.28, 24, { y: s.y + 1, dmg: s.dmg * .42, home: 1, boom: s.boom * .7, split: 0, life: .9, hue: this.rand() }); }

  // ------------------------------------------------------------------ enemies
  zone(o) { this.zones.push({ kind: 'circle', x: 0, z: 0, r: 3, w: 2, t: 0, delay: 1, dmg: 14, ...o }); }
  orb(x, z, vx, rz, dmg = 9) { this.orbs.push({ x, z, y: 1.2, vx, rz, life: 7, dmg, r: .75 }); }
  stepEnemies(dt) {
    const p = this.p, E = this.enemies, R = this.rand;
    for (let i = 1; i < E.length; i++) { const e = E[i]; let j = i - 1; while (j >= 0 && E[j].z > e.z) { E[j + 1] = E[j]; j--; } E[j + 1] = e; } // kept sorted by z
    for (let i = 0; i < E.length; i++) {
      const e = E[i]; if (e.dead) continue;
      e.age += dt; e.t -= dt; e.flash = Math.max(0, e.flash - dt * 7); e.bite -= dt;
      if (e.burn > 0) { e.burn -= dt; e.cd += dt; if (e.cd > .4) { e.cd -= .4; this.hit(e, e.burnD * .4, e.burnS); if (e.dead) continue; } }
      if (e.boss) { this.stepBoss(e, dt); this.touch(e); continue; }
      const dx = p.x - e.x, dz = p.z - e.z, ad = Math.abs(dz), S = e.def.spd * (e.elite ? .85 : 1);
      let tx = 0, tz = 0, k = 4;
      switch (e.type) {
        case 'hound': case 'ticker': {
          const d = Math.hypot(dx, dz) || 1, s = S * (1 + ad / 34); tx = dx / d * S * 1.05; tz = dz / d * s;
          if (e.type === 'ticker') { if (d < 7 && !e.st) { e.st = 1; e.t = .75; this.emit('tick'); } if (e.st && e.t <= 0) { e.hp = 0; this.kill(e, 'self'); continue; } }
          break; }
        case 'moth': { const a = e.age * 2.3 + e.id; tx = dx * 1.5 + Math.cos(a) * 12; tz = clamp(dz * 1.4, -40, 40) + Math.sin(a * 1.3) * 12; e.y = 2 + Math.sin(a * 1.7) * .8; break; }
        case 'crow': {
          if (e.st === 0) { tx = (e.side * 9 - e.x) * 1.4 + dx * .3; tz = clamp(dz + 30, -45, 45); e.y = damp(e.y, 5.5, 3, dt); if (dz + 30 < 8 && dz + 30 > -8 && e.t <= 0) { e.st = 1; e.t = .55; e.px = clamp(p.x + p.vx * .5, -11, 11); this.emit('caw'); } }
          else if (e.st === 1) { tx = 0; tz = 4; if (e.t <= 0) { e.st = 2; e.t = 2; } }
          else { const d = Math.max(.2, (e.z - p.z) / 34); tx = clamp((e.px - e.x) / d, -30, 30); tz = -34; e.y = damp(e.y, 1, 4, dt); k = 7; if (dz > 16) { e.st = 0; e.t = R.range(1.5, 3); e.side *= -1; } }
          break; }
        case 'rider': {
          if (e.st === 0) { tx = clamp((clamp(p.x + e.side * 7.5, -12, 12) - e.x) * 3, -16, 16); tz = clamp(dz * 2 + 2, -S * 1.5, S * 1.5); if (Math.abs(dz) < 5 && Math.abs(Math.abs(dx) - 7.5) < 3 && e.t <= 0) { e.st = 1; e.t = .6; this.emit('rev'); } }
          else if (e.st === 1) { tx = e.side * 3; tz = clamp(dz * 4, -S, S); if (e.t <= 0) { e.st = 2; e.t = .55; } }
          else { tx = -e.side * 32; k = 12; if (e.t <= 0) { e.st = 0; e.t = R.range(1.6, 2.8); e.side = e.x > p.x ? 1 : -1; } }
          break; }
        case 'spitter': { tx = clamp((Math.sin(e.age * .8 + e.id) * 9 - e.x) * 2, -10, 10); tz = clamp((dz + 32) * 1.5, -S * 1.6, S * 1.6); if (e.t <= 0 && e.z - p.z < 46 && e.z > p.z + 10) { e.t = R.range(2.2, 3); const n = e.elite ? 7 : 3, a = Math.atan2(dx, dz); for (let q = 0; q < n; q++) { const b = a + (q - (n - 1) / 2) * .2; this.orb(e.x, e.z, Math.sin(b) * 17, Math.cos(b) * 17, e.def.dmg); } this.emit('spit', { x: e.x, z: e.z }); } break; }
        case 'hollow': { tx = clamp(dx * 1.2, -7, 7); tz = clamp((dz + 15) * 1.2, -S, S); if (e.t <= 0 && e.z > p.z + 6) { e.t = R.range(2.4, 3.6); this.pools.push({ x: e.x, z: e.z - 3, r: 2.8, t: 0, life: 6, tar: 1, tick: 0 }); } break; }
        case 'ox': { if (e.st === 0) { tx = clamp(dx * 2.2, -9, 9); tz = clamp((dz + 62) * 1.5, -30, 30); if (Math.abs(dz + 62) < 12 && e.t <= 0) { e.st = 1; e.t = .85; e.px = clamp(e.x, -11, 11); this.zone({ kind: 'lane', x: e.px, w: 2.2, delay: 1.0, dmg: 0, fake: 1 }); this.emit('ox'); } } else if (e.st === 1) { tx = (e.px - e.x) * 5; tz = 0; if (e.t <= 0) e.st = 2; } else { tx = 0; tz = -S * 1.7; k = 9; if (dz > 34) { e.dead = true; } } break; }
        case 'stalker': { tx = clamp((Math.sin(e.age * .5 + e.id) * 8 - e.x) * 1.2, -6, 6); tz = clamp((dz + 24) * 1.3, -26, 26); if (e.t <= 0 && Math.abs(dz + 24) < 8) { e.t = 1.7; this.zone({ x: clamp(p.x + p.vx * .35 + R.range(-1, 1), -11, 11), z: p.z + R.range(-2, 3), r: 4, delay: .95, dmg: e.def.dmg, foot: e.id }); } break; }
      }
      e.vx = damp(e.vx, tx, k, dt); e.rz = damp(e.rz, tz, k, dt);
      e.x += e.vx * dt; e.z += (this.refV + e.rz) * dt; e.x = clamp(e.x, -16, 16);
      if (!e.def.fly) for (let q = i + 1; q < E.length && q < i + 4; q++) { const o = E[q]; if (o.def.fly || o.boss) continue; const sz = o.z - e.z, m = (e.r + o.r) * .85; if (sz > m) break; const sx = o.x - e.x; if (Math.abs(sx) < m) { const f = (m - Math.abs(sx)) * 3 * dt * (sx < 0 ? -1 : 1); e.x -= f; o.x += f; } }
      const back = e.z - p.z; if (back < -75) e.z = p.z - 50; else if (back > 175) e.z = p.z + 130;
      this.touch(e);
    }
    this.enemies = E.filter(e => !e.dead);
  }
  touch(e) {
    const p = this.p; if (e.dead || e.hidden || e.bite > 0) return;
    if (Math.abs(e.x - p.x) > e.r * .8 + 1.05 || Math.abs(e.z - p.z) > e.r * .8 + 2.1 || Math.abs((e.def.fly ? e.y - 1 : 0) - p.y) > 2.4) return;
    e.bite = .45; const side = Math.sign(e.x - p.x) || 1;
    const power = (p.boosting ? 62 : p.dash > 0 ? 48 : 9) * this.ram * this.legScale() ** .75;
    if (p.boosting || p.dash > 0) { this.emit('ram', { x: e.x, z: e.z, big: e.def.cost > 3 }); this.hit(e, power, 'ram', { k: 26, kx: side * .7, kz: 1 }); if (p.boosting && !e.dead && e.def.cost > 5) p.v *= .93; return; }
    if (e.type === 'ticker') { e.hp = 0; this.kill(e, 'self'); return; }
    if (this.hurt(e.def.dmg * (e.elite ? 1.5 : 1), e.boss ? 'boss' : e.type)) { this.hit(e, power, 'ram', { k: 18, kx: side, kz: e.z > p.z ? .8 : -.8 }); }
  }
  stepOrbs(dt) {
    const p = this.p;
    for (const o of this.orbs) { o.life -= dt; o.x += o.vx * dt; o.z += (this.refV + o.rz) * dt; if (Math.abs(o.x) > 17 || o.z < p.z - 25) o.life = 0; if (Math.abs(o.x - p.x) < 1.15 + o.r * .5 && Math.abs(o.z - p.z) < 2 + o.r * .5 && p.y < 1.8) { if (p.dash > 0) { o.life = 0; this.perfect(); continue; } if (p.inv > 0) continue; o.life = 0; this.hurt(o.dmg, 'orb'); } }
    this.orbs = this.orbs.filter(o => o.life > 0);
  }
  stepZones(dt) {
    const p = this.p;
    for (const z of this.zones) {
      z.t += dt; z.z += this.refV * dt; if (z.follow) z.z = p.z + z.follow;
      if (z.sweep && z.t > z.delay) { const f = (z.t - z.delay) / z.hold; z.x = z.x0 + (z.x1 - z.x0) * f; }
      const near = z.dmg && (z.kind === 'lane' ? Math.abs(p.x - z.x) < z.w + .7 : Math.hypot(p.x - z.x, p.z - z.z) < z.r + .8); if (near) z.seen = this.time;
      const active = z.t >= z.delay && z.t < z.delay + (z.hold || .12);
      if (active && !z.on) { z.on = 1; if (!z.fake) this.emit('slam', { kind: z.kind, x: z.x, z: z.z, r: z.r, w: z.w, foot: z.foot, sweep: z.sweep }); }
      if (active && z.dmg && !z.dodged && p.dashAt > this.time - .4 && z.seen > this.time - .32) { z.dodged = 1; this.perfect(); }
      if (active && near && p.y < 2.2) this.hurt(z.dmg, 'zone');
    }
    this.zones = this.zones.filter(z => z.t < z.delay + (z.hold || .35));
  }
  stepPools(dt) {
    const p = this.p;
    for (const q of this.pools) {
      q.t += dt; q.z += (this.refV - (q.tar ? 11 : 4)) * dt; if (q.t < 0) continue; q.tick -= dt;
      const mine = Math.hypot(p.x - q.x, p.z - q.z) < q.r + .8 && p.y < 1;
      if (q.tar) { if (mine && !p.boosting) p.slow = .3; }
      else if (q.tick <= 0) { q.tick = Math.max(q.tick, -.1) + .2; if (q.evo && mine) p.hp = Math.min(p.max, p.hp + .8); for (const e of this.enemies) { const dx = e.x - q.x, dz = e.z - q.z; if (dx * dx + dz * dz < (q.r + e.r) ** 2) this.hit(e, q.dps * .2, q.src); } }
    }
    this.pools = this.pools.filter(q => q.t < q.life && q.z > p.z - 45);
  }
  // ------------------------------------------------------------------ traffic
  stepTraffic(dt) {
    const p = this.p, R = this.rand;
    for (const c of this.traffic) {
      if (c.held) continue; if (c.thrown) { this.stepThrown(c, dt); continue; }
      if (c.fly > 0) {
        c.fly -= dt; c.vy -= 24 * dt; c.y += c.vy * dt; if (c.y < 0) { c.y = 0; c.vy = Math.abs(c.vy) * .45; } c.x += c.vx * dt; c.z += c.v * dt; c.spin += dt * 8; if (Math.abs(c.x) > ROAD - 1) c.vx = -Math.sign(c.x) * Math.abs(c.vx);
        for (const e of this.enemies) if (!e.dead && Math.abs(e.x - c.x) < e.r + c.hx + .5 && Math.abs(e.z - c.z) < e.r + c.hz && !(c.seen ??= new Set()).has(e.id)) { c.seen.add(e.id); const was = this.kills; this.hit(e, 70 * this.legScale() * this.ram, 'launch', { k: 22, kx: R.range(-.6, .6), kz: 1 }); c.hits += this.kills - was; if (c.hits >= 5) this.ach('STRIKE'); }
        if (c.y < 2.5) for (const o of this.traffic) if (o !== c && !o.hit && !o.gold && o.k !== 'ramp' && !o.gone && Math.abs(o.x - c.x) < o.hx + c.hx + .4 && Math.abs(o.z - c.z) < o.hz + c.hz) { if (o.k === 'barrel') { o.hit = o.gone = 1; this.explode(o.x, o.z, 11, 75 * this.legScale(), 'barrel', 1.4); } else this.launch(o, c.v * .9, 1, c); }
        if (c.fly <= 0) { c.gone = 1; this.explode(c.x, c.z, 7, 55 * this.legScale(), 'launch', 1); } continue;
      }
      if (c.gold) { this.stepGold(c, dt); c.z += c.v * dt; continue; }
      if (c.v > 0) { let v = c.v0 ??= c.v; for (const o of this.traffic) if (o !== c && !(o.fly > 0) && Math.abs(o.x - c.x) < o.hx + c.hx && o.z > c.z && o.z - c.z < o.hz + c.hz + 14) v = Math.min(v, o.v + (o.z - c.z - o.hz - c.hz - 3) * 1.5); c.v = damp(c.v, Math.max(.01, v), 5, dt); } // nobody drives through a wreck
      c.z += c.v * dt; const dz = c.z - p.z, dx = c.x - p.x;
      if (dz < -40) { c.gone = 1; continue; }
      if (Math.abs(dz) > c.hz + 2.4) continue;
      const over = Math.abs(dx) - c.hx - 1;
      if (c.k === 'ramp') { if (over < 0 && !p.air && dz < 1) { p.air = true; p.vy = 12.5 + p.v * .035; p.y = .5; p.airKills = 0; this.emit('jump'); this.nitro(8); } continue; }
      if (over < 0 && p.y < 1.9 && !c.hit) {
        c.hit = 1;
        if (c.k === 'barrel') { c.gone = 1; this.explode(c.x, c.z, 11, 75 * this.legScale(), 'barrel', 1.4); if (!p.boosting && p.dash <= 0) this.hurt(8, 'traffic'); continue; }
        const ram = p.boosting || p.dash > 0; this.launch(c, p.v + (ram ? 34 : 12), ram); if (!ram) { this.hurt(12, 'traffic'); p.v = Math.max(26, p.v * .72); }
      } else if (over >= 0 && over < 1.9 && !c.close && !c.hit && dz < .5) {
        c.close = 1; this.combo++; this.closeCalls++; this.bestCombo = Math.max(this.combo, this.bestCombo); if (this.combo === 10) this.ach('CLOSE_10');
        this.nitro(11 + Math.min(8, this.combo)); this.addHeat(6 + Math.min(6, this.combo)); p.v = Math.min(this.top + 6, p.v + 1.2); this.score += 20 * this.combo; this.emit('close', { n: this.combo, x: c.x, z: c.z });
        if (this.relic('dashcam')) { const seen = new Set(); for (let i = 0; i < 4; i++) { const e = this.nearest(p.x, p.z, 45, seen); if (!e) break; seen.add(e.id); this.emit('arc', { x: p.x, y: 1.5, z: p.z, x2: e.x, y2: e.y + 1, z2: e.z }); this.hit(e, 38 * this.legScale() ** .8, 'dashcam'); } }
      }
    }
    this.traffic = this.traffic.filter(c => !c.gone);
  }
  nitro(n) { this.p.nitro = Math.min(this.nitroMax, this.p.nitro + n * this.nitroGain); }
  // ------------------------------------------------------------------ pickups
  stepPickups(dt) {
    const p = this.p;
    for (const q of this.pickups) {
      q.t += dt; const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz * .6);
      const rad = this.radius * (q.k === 'xp' || q.k === 'scrap' ? 1 : 1.35);
      if (q.pull || d < rad && Math.abs(q.y - 1 - p.y) < 3.5 || (this.bossDone > 0 || this.od > 0 || this.vacuum > 0) && !q.fix) { q.pull = (q.pull || 0) + dt; const s = 1 - Math.exp(-dt * (5 + q.pull * 22)); q.x += dx * s; q.z += dz * s + p.v * dt * (1 - s); q.y += (1 + p.y - q.y) * s; if (Math.abs(dx) < 1.6 && Math.abs(dz) < 3) { q.gone = 1; this.collect(q); } continue; }
      if (q.fix) { if (dz > 15) q.gone = 1; continue; }
      // loot slides towards you along the road; lining up with it is your job
      q.x = clamp(q.x + (q.vx || 0) * dt, -11.5, 11.5); q.vx = damp(q.vx || 0, 0, 3, dt);
      const slide = q.t < .35 ? 0 : clamp(dz * 1.2, -15, 15); q.z += (this.refV + slide) * dt; if (q.t > (q.k === 'chest' ? 40 : 11)) q.gone = 1;
    }
    this.pickups = this.pickups.filter(q => !q.gone);
  }
  collect(q) {
    if (q.k === 'xp') this.gainXp(q.n); else if (q.k === 'scrap') { this.gainScrap(q.n); this.emit('coin'); }
    else if (q.k === 'heal') this.heal(22); else if (q.k === 'nitro') { this.nitro(45); this.emit('can'); }
    else if (q.k === 'chest') { const n = this.rand() < .1 * this.luck ? 3 : this.rand() < .25 * this.luck ? 2 : 1, items = []; for (let i = 0; i < n; i++) { const w = this.weapons.find(w => w.lvl >= MAXLVL && !w.evo && this.passives[WEAPONS[w.id].evo]), u = this.upgradable(), o = w ? { kind: 'evo', id: w.id } : u.length ? this.rand.pick(u) : { kind: 'heal', id: 'heal' }; this.apply(o); items.push(o); if (o.kind === 'heal') break; } this.gainScrap(12); this.emit('chest'); this.push({ type: 'chest', items }); }
  }
  need() { const l = this.level; if (l < 3) return l * 4; return Math.round(5 + l * 3.6 + l * l * .62); }
  gainXp(n) { this.xp += n * this.xpMul; this.emit('xp'); while (this.xp >= this.need()) { this.xp -= this.need(); this.level++; this.emit('level'); const o = { type: 'level', n: this.level }; if (!this.pending) o.options = this.options(this.nChoices()); this.push(o); } }

  // ------------------------------------------------------------------ bosses
  startBoss() {
    const id = this.def.boss, b = BOSSES[id], again = Math.floor(this.leg / LEGS.length);
    const hp = b.hp * 3.6 * (this.mid >= 1 ? 1.15 : 1) * (this.mid >= 8 ? 1.25 : 1) * (again ? 6 * 2.4 ** (this.leg - 5) * 170000 / b.hp : 1);
    this.boss = { id: this.uid++, boss: id, type: 'boss', def: { dmg: 20, cost: 99, xp: 0, fly: id === 'signal' }, x: 0, z: this.p.z + 130, y: 0, vx: 0, rz: 0, hp, max: hp, r: b.r, st: 'enter', t: 2.4, cd: 0, flash: 0, burn: 0, burnD: 0, age: 0, bite: 0, phase: 1, next: 2.5, q: [], home: 28, side: 1 };
    this.enemies.push(this.boss); this.bossHurt = 0; this.event = null; this.gates = []; this.traffic = this.traffic.filter(c => !c.gold); this.emit('boss', { id });
  }
  stepBoss(b, dt) {
    const p = this.p, R = this.rand, id = b.boss;
    if (b.phase === 1 && b.hp < b.max * .5) { b.phase = 2; this.emit('phase', { id }); this.zones = []; }
    const F = b.phase === 2 ? 1.3 : 1, rush = F * (this.mid >= 7 ? 1.25 : 1);
    for (const q of b.q) { q.at -= dt; if (q.at <= 0 && !q.done) { q.done = 1; q.f(); } } b.q = b.q.filter(q => !q.done);
    const later = (at, f) => b.q.push({ at, f });
    let tx = Math.sin(b.age * .7) * 8, tz = p.z + b.home;
    if (id === 'undertow') tx = Math.sin(b.age * 1.5) * 10; if (id === 'giant') { tx = Math.sin(b.age * .35) * 5; b.home = 36; } if (id === 'night') { tx = Math.sin(b.age * .3) * 3; b.home = 52; }
    if (b.st === 'charge') { tx = b.cx; if (b.t > 0) { b.t -= dt; tz = p.z + b.home + 8; } else { tz = p.z - 30; if (b.z < p.z - 22) { b.st = 'move'; b.z = p.z + 60; this.emit('bossback'); } } b.rz = damp(b.rz, b.t > 0 ? clamp((tz - b.z) * 3, -30, 30) : -62, 6, dt); }
    else b.rz = damp(b.rz, clamp((tz - b.z) * 2, -40, 60), 5, dt);
    b.vx = damp(b.vx, clamp((tx - b.x) * 3, -22, 22), 5, dt); b.x += b.vx * dt; b.z += (this.refV + b.rz) * dt;
    if (b.age < 1.8 || b.st === 'charge' || (b.next -= dt * rush) > 0) return;
    const lanes = (n, delay = 1.05) => { const all = [-10.8, -7.2, -3.6, 0, 3.6, 7.2, 10.8]; for (let i = 0; i < n; i++) this.zone({ kind: 'lane', x: all.splice(R.int(all.length), 1)[0], w: 1.8, delay, dmg: 18, hold: .25 }); };
    const circles = (n, foot) => { for (let i = 0; i < n; i++) later(i * .32, () => this.zone({ x: clamp(p.x + (i % 2 ? R.range(-7, 7) : p.vx * .3), -11, 11), z: p.z + R.range(-2, 4), r: 3.6, delay: .95, dmg: 18, foot })); };
    const ring = (n, s = 15) => { const o = R() * .3; for (let i = 0; i < n; i++) { const a = Math.PI + (i + o - (n - 1) / 2) * (2.1 / n); this.orb(b.x, b.z - 2, Math.sin(a) * s, Math.cos(a) * s, 10); } this.emit('spit', { x: b.x, z: b.z }); };
    const spiral = (n) => { for (let i = 0; i < n; i++) later(i * .09, () => { const a = Math.PI + Math.sin(i * .33) * .95; this.orb(b.x, b.z - 2, Math.sin(a) * 17, Math.cos(a) * 17, 9); }); this.emit('spit', { x: b.x, z: b.z }); };
    const summon = (t, n) => { for (let i = 0; i < n; i++) this.spawn(t, clamp(b.x + R.range(-6, 6), -12, 12), b.z + R.range(-4, 4)); this.emit('summon'); };
    const charge = () => { b.st = 'charge'; b.t = 1; b.cx = clamp(p.x, -9, 9); this.zone({ kind: 'lane', x: b.cx, w: b.r, delay: 1.1, fake: 1, dmg: 0 }); this.emit('ox'); };
    const sweep = () => { const s = R.sign(); this.zone({ kind: 'lane', sweep: 1, x: -s * 13, x0: -s * 13, x1: s * 5, w: 1.5, delay: 1, hold: 2.1 / F, dmg: 20 }); };
    const kits = {
      hearse: [[() => ring(7 + F * 2), 2.4], [() => summon('hound', 6), 2.6], [charge, 4], [() => lanes(2 + (F > 1)), 2]],
      undertow: [[() => spiral(26), 3.6], [charge, 3.6], [() => circles(5), 3], [() => summon('moth', 10), 2]],
      signal: [[sweep, 4], [() => { ring(9); later(.6, () => ring(8)); }, 3], [() => lanes(3 + (F > 1)), 2], [() => summon('crow', 6), 2.4], [() => spiral(30), 3.8]],
      giant: [[() => circles(7, b.id), 3.6], [() => { lanes(3); later(.9, () => lanes(3)); }, 3], [() => summon('ox', 2), 3], [() => { circles(3, b.id); ring(9); }, 3]],
      night: [[() => { lanes(4); later(1.1, () => lanes(4)); }, 3.4], [() => { spiral(36); }, 4], [() => { sweep(); if (F > 1) later(1.2, () => circles(3)); }, 4.2], [() => { ring(11); later(.55, () => ring(10)); later(1.1, () => ring(11)); }, 3.6], [() => summon(R.pick(['rider', 'ticker', 'hollow']), 3), 2.4], [() => circles(9), 4]],
    };
    const kit = kits[id]; let i = R.int(kit.length); if (i === b.last) i = (i + 1) % kit.length; b.last = i; kit[i][0](); b.next = kit[i][1];
  }
  bossDead(b) {
    this.emit('bossdead', { id: b.boss, x: b.x, z: b.z }); this.score += 2000 * (this.leg + 1); this.kills++;
    this.orbs = []; this.zones = []; this.boss = null; this.bossDone = 4.5; this.night = Math.max(this.night, 260);
    for (const e of this.enemies) if (!e.dead) { e.dead = true; this.kills++; this.drop('xp', e.x, e.z, e.def.xp); this.emit('kill', { x: e.x, y: e.y, z: e.z, type: e.type, r: e.r }); }
    this.gainScrap(45 + this.leg * 15); this.heal(20); for (let i = 0; i < 10; i++) this.drop('xp', b.x + this.rand.range(-5, 5), b.z + this.rand.range(-5, 5), 4 + this.leg * 3);
    this.p.inv = 4.5; const n = LEGS.findIndex(l => l.boss === b.boss); this.ach(n === 4 ? 'DAWN' : 'BOSS_' + (n + 1)); if (this.bossHurt <= 0) this.ach('NO_HIT');
    if (n === 4 && !this.endless) { this.won = true; if (this.mid >= 5) this.ach('MID_5'); if (this.mid >= 10) this.ach('MID_10'); }
  }
  endLeg() { this.bossDone = 0; if (this.won && !this.endless) this.push({ type: 'win' }); else this.openStop(); }

  // ------------------------------------------------------------------ save and resume, only at a rest stop
  save() {
    if (this.pending?.type !== 'stop') return null; const o = { v: 1, rand: this.rand.state(), pending: this.pending, queue: this.queue.map(q => ({ type: q.type, n: q.n, items: q.items })), route: this.routeId, p: { z: this.p.z, x: this.p.x, hp: this.p.hp, nitro: this.p.nitro } };
    for (const k of SAVED) o[k] = this[k]; return JSON.parse(JSON.stringify(o));
  }
  static load(o) {
    if (o?.v !== 1 || !CARS[o.carId] || o.pending?.type !== 'stop') return null; const r = new Run({ seed: o.seed, car: o.carId, garage: o.g, midnight: o.mid, daily: o.daily }); o = JSON.parse(JSON.stringify(o));
    for (const k of SAVED) r[k] = o[k]; r.route = ROUTES[o.route]; r.routeId = o.route; r.def = LEGS[r.leg % LEGS.length]; r.legStart = o.p.z - r.def.len; r.recalc(); Object.assign(r.p, o.p); r.p.dashes = r.maxDash; r.pending = o.pending; r.queue = o.queue; r.rand.state(o.rand); r.events = []; return r;
  }

  // sparks: the permanent currency
  sparks() { return Math.round((this.p.z / 160 + this.kills * .05 + this.leg * 22 + (this.won ? 180 : 0)) * (1 + .1 * (this.g.greed | 0)) * (1 + .12 * this.mid)); }
}
