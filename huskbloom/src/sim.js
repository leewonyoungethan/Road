// The rules, with no drawing. Everything visible is announced through this.ev(type, data).
import { KEEPERS, WEAPONS, CHARMS, FOES, STAGES, GARDEN, LEVELS, STAGE_TIME } from './data.js';
const { sin, cos, PI, hypot, atan2, min, max, floor, sqrt, abs } = Math, TAU = PI * 2;
const SH = (a, s) => 55 + 3.2 * sin(a * 2 + s) + 2.2 * sin(a * 3 - s * 1.7) + 1.3 * sin(a * 5 + s * 2.3) + 0.6 * sin(a * 9 + s);
export const GN = 144, GS = 144 / GN; // bloom grid: one cell per unit
export const mulberry = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const CELL = 2.4, HN = 64, MAXF = 420;

export class Game {
  constructor({ seed = (Math.random() * 1e9) | 0, keeper = 'saemi', level = 0, garden = {}, endless = false, layout } = {}) {
    this.R = mulberry(seed); this.seed = seed; this.layoutFn = layout; this.keeper = keeper; this.level = level; this.L = LEVELS[level]; this.endless = endless; this.events = [];
    this.weapons = []; this.charms = []; this.base = { might: 0, haste: 0, area: 0, speed: 0, hp: 0, regen: 0, crit: 0.05, luck: 0, xp: 0, magnet: 0, bloom: 0, reroll: 1, revive: 0, dash: 0 };
    for (const k in KEEPERS[keeper].s) this.base[k] += KEEPERS[keeper].s[k]; for (const k in garden) for (const q in GARDEN[k].s) this.base[q] += GARDEN[k].s[q] * garden[k];
    this.p = { x: 0, z: 0, vx: 0, vz: 0, face: PI / 2, aim: PI / 2, hp: 100, inv: 0, dash: 0, dashes: 1, dashCd: 0, dx: 0, dz: 0, lv: 1, xp: 0, hurtT: 9 };
    this.stats = { kills: 0, dmg: {}, combo: 0, hits: 0, bloom: 0, evo: 0, burst: 0, petals: 0, time: 0, bestBurst: 0, ach: {} };
    this.rerolls = this.base.reroll; this.revives = this.base.revive; this.petals = 0; this.pend = 0; this.chests = []; this.combo = 0; this.comboT = 0; this.ult = 0; this.ultNeed = 70; this.time = 0;
    this.addWeapon(KEEPERS[keeper].weapon); this.p.hp = this.maxHp; this.hash = new Map(); this.stage = -1; this.nextStage();
  }
  ev(t, d = {}) { d.t = t; this.events.push(d); return d; }
  calc() {
    const s = { ...this.base }; for (const c of this.charms) for (const k in CHARMS[c.id].s) s[k] += CHARMS[c.id].s[k] * c.lv; this.s = s; const o = this.maxHp || 0; this.maxHp = max(20, 100 + s.hp); if (o && this.maxHp > o) this.p.hp += this.maxHp - o; this.maxDash = 1 + s.dash;
  }
  addWeapon(id) { const w = this.weapons.find((q) => q.id === id); if (w) w.lv = min(5, w.lv + 1); else this.weapons.push({ id, lv: 1, t: 0.3, evo: false, a: 0, list: [] }); this.calc(); }
  addCharm(id) { const c = this.charms.find((q) => q.id === id); if (c) c.lv = min(5, c.lv + 1); else this.charms.push({ id, lv: 1 }); this.calc(); }

  // ---------------------------------------------------------- stages
  nextStage() {
    this.stage++; const i = this.stage % 3; this.def = STAGES[i]; this.loop = floor(this.stage / 3); this.t = 0; this.phase = 'play'; this.foes = []; this.shots = []; this.orbs = []; this.gems = []; this.zones = []; this.bombs = []; this.pets = []; this.picks = []; this.spawnA = 0; this.boss = null; this.clearT = 0; this.spikes = [];
    const ls = this.seed % 97 + this.stage * 3 + 1; this.lseed = ls; this.lay = this.layoutFn ? this.layoutFn(ls) : { trees: [], rocks: [], bushes: [], buds: [], s: ls * 1.37 }; for (const k of ['trees', 'bushes', 'buds']) this.lay[k].forEach((t) => (t.on = false));
    this.grid = new Uint8Array(GN * GN); this.land = 0; for (let z = 0; z < GN; z++) for (let x = 0; x < GN; x++) { const X = x + 0.5 - 72, Z = z + 0.5 - 72; if (hypot(X, Z) < SH(atan2(Z, X), this.lay.s) - 2) this.land++; else this.grid[z * GN + x] = 2; }
    this.alive = 0; this.mile = 0; this.waves = [[30, 'ring'], [58, 'elite'], [88, 'rush'], [112, 'elite'], [140, 'ring'], [160, 'elite']]; const p = this.p; p.x = 0; p.z = 0; p.inv = 1.5; p.hp = min(this.maxHp, p.hp + this.maxHp * 0.4); this.bossHits = 0;
    this.ev('stage', { i: this.stage }); this.bloom(0, 0, 4.2);
  }
  scale() { const st = this.stage, m = this.t / 60; return { hp: this.L.hp * (1 + m * 0.34) * [1, 3.3, 8][st % 3] * 9 ** this.loop, dmg: this.L.dmg * [1.1, 1.6, 2.2][st % 3] * 1.5 ** this.loop }; }
  bdmg() { return this.L.dmg * [0.68, 0.95, 1.2][this.stage % 3] * 1.4 ** this.loop; }
  bloom(x, z, r) {
    r *= 1 + this.s.bloom; this.ev('bloom', { x, z, r }); let n = 0; const x0 = max(0, floor(x - r + 72)), x1 = min(GN - 1, floor(x + r + 72)), z0 = max(0, floor(z - r + 72)), z1 = min(GN - 1, floor(z + r + 72));
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) if (!this.grid[j * GN + i] && hypot(i + 0.5 - 72 - x, j + 0.5 - 72 - z) < r * 0.92) { this.grid[j * GN + i] = 1; n++; }
    this.alive += n; if (!n) return 0;
    for (const k of ['trees', 'bushes', 'buds']) this.lay[k].forEach((t, i) => { if (t.on || hypot(t.x - x, t.z - z) > r + (k === 'buds' ? 0.8 : 0.1)) return; t.on = true; this.ev('wake', { k, i, x: t.x, z: t.z }); if (this.phase === 'clear') return; if (k === 'trees') { this.gem(t.x, t.z + 1, 3); if (this.R() < 0.12) this.pick('heart', t.x, t.z + 1.2); } else if (k === 'buds') { this.pick('chest', t.x, t.z + 2.6); if (this.lay.buds.every((b) => b.on)) this.stats.ach.buds = 1; } });
    const q = this.alive / this.land; if (this.phase === 'play' && this.mile < 3 && q >= [0.2, 0.4, 0.6][this.mile]) { this.mile++; this.ev('mile', { n: this.mile }); this.ult = this.ultNeed; this.heal(25); }
    return n;
  }
  get pct() { return this.alive / this.land; }
  onBloom(x, z) { const i = floor(x + 72), j = floor(z + 72); return this.grid[j * GN + i] === 1; }
  heal(n) { const p = this.p; p.hp = min(this.maxHp, p.hp + n); }

  // ---------------------------------------------------------- things
  spawn(id, x, z, o = {}) {
    if (this.foes.length >= MAXF && !FOES[id].boss) return null; const d = FOES[id], k = this.scale(), e = { id, d, x, z, vx: 0, vz: 0, h: 0, hp: 0, max: 0, r: d.r, s: 1, sp: d.spd * (0.9 + this.R() * 0.2), flash: 0, slow: 0, hitT: 0, t: this.R() * 3, st: 0, ph: this.R() * 9, kx: 0, kz: 0, age: 0, orb: 0, elite: false, dead: false, ...o };
    if (d.boss) { e.max = d.hp * this.L.hp * 7 ** this.loop; } else e.max = d.hp * k.hp * (e.elite ? 11 : 1); if (id === 'titan') e.s = 1.2; if (e.elite) { e.s = 1.75; e.r *= 1.6; e.sp *= 0.95; } e.hp = e.max; e.dmg = d.dmg * (d.boss ? this.bdmg() : k.dmg) * (e.elite ? 1.3 : 1); this.foes.push(e); return e;
  }
  rim() { const p = this.p; for (let k = 0; k < 14; k++) { const a = this.R() * TAU, r = 19 + this.R() * 3, x = p.x + cos(a) * r * 1.12, z = p.z + sin(a) * r * 0.82; if (hypot(x, z) < SH(atan2(z, x), this.lay.s) - 1.5) return [x, z]; } const a = atan2(-p.z, -p.x); return [p.x + cos(a) * 19, p.z + sin(a) * 19]; }
  gem(x, z, v) { if (this.gems.length > 260) { const g = this.gems[floor(this.R() * this.gems.length)]; g.v += v; return; } const a = this.R() * TAU; this.gems.push({ x, z, v, vx: cos(a) * 3, vz: sin(a) * 3, t: 0, m: false }); }
  pick(k, x, z) { this.picks.push({ k, x, z, t: 0 }); this.ev('drop', { k, x, z }); }
  build() { const h = (this.hash ||= new Map()); h.clear(); for (const e of this.foes) { const k = (floor(e.x / CELL) + HN) * 256 + floor(e.z / CELL) + HN, a = h.get(k); if (a) a.push(e); else h.set(k, [e]); } }
  near(x, z, r, f) { const x0 = floor((x - r - 1.3) / CELL) + HN, x1 = floor((x + r + 1.3) / CELL) + HN, z0 = floor((z - r - 1.3) / CELL) + HN, z1 = floor((z + r + 1.3) / CELL) + HN; for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const a = this.hash.get(i * 256 + j); if (a) for (const e of a) { if (e.dead) continue; const q = r + e.r, dx = e.x - x, dz = e.z - z; if (dx * dx + dz * dz < q * q) f(e); } } }
  hit(e, dmg, src, kx = 0, kz = 0, o = {}) {
    if (e.dead || e.age < 0) return 0; const s = this.s; let c = this.R() < s.crit; dmg *= (1 + s.might) * (0.9 + this.R() * 0.2) * (c ? 2.1 : 1); if (e.guard) dmg *= 0.25;
    e.hp -= dmg; if (e.age > (e.fa || 0)) { e.flash = 1; e.fa = e.age + (e.elite || e.d.boss ? 0.4 : 0.22); } this.stats.dmg[src] = (this.stats.dmg[src] || 0) + dmg; const m = e.d.boss ? 0 : 1 / (e.r * e.r * 3.2 + 0.4); e.kx += kx * m; e.kz += kz * m; if (o.slow) e.slow = max(e.slow, o.slow); this.ev('hit', { x: e.x, z: e.z, d: dmg, c, r: e.r, src }); if (e.hp <= 0) this.kill(e, src); return dmg;
  }
  kill(e, src) {
    if (e.dead) return; e.dead = true; const d = e.d; this.stats.kills++; this.combo++; this.comboT = 2.2; this.stats.combo = max(this.stats.combo, this.combo); if (this.bursting) this.burstN++;
    this.ev('kill', { x: e.x, z: e.z, r: e.r, id: e.id, elite: e.elite, boss: d.boss, combo: this.combo, h: e.h, s: e.s }); if (src !== 'burst') this.ult = min(this.ultNeed, this.ult + (e.elite ? 10 : d.hp > 50 ? 2 : 1));
    if (d.boss) { this.bossDown(e); return; }
    this.bloom(e.x, e.z, e.elite ? 4.2 : 0.95 + e.r * 0.85); this.gem(e.x, e.z, d.xp * (e.elite ? 8 : 1)); if (this.R() < 0.035) { this.petals++; this.stats.petals++; this.ev('coin', { x: e.x, z: e.z }); }
    if (e.elite) { this.pick('chest', e.x, e.z); this.petals += 6; } else if (this.R() < (this.boss ? 0.012 : 0.0032) * (1 + this.s.luck)) this.pick(['heart', 'heart', 'magnet', 'star'][floor(this.R() * 4)], e.x, e.z);
    if (e.id === 'slime' && !e.elite) for (let i = 0; i < 4; i++) { const a = i * 1.57 + this.R(); this.spawn('wisp', e.x + cos(a) * 0.8, e.z + sin(a) * 0.8, { kx: cos(a) * 9, kz: sin(a) * 9 }); }
    if (e.id === 'puffer') { this.ev('boom', { x: e.x, z: e.z, r: 2.6, bad: 1 }); this.zones.push({ k: 'pop', x: e.x, z: e.z, r: 2.6, t: 0 }); }
  }
  hurt(d, x, z) {
    const p = this.p; if (p.inv > 0 || p.dash > 0 || this.phase === 'clear' || this.phase === 'over') return false; p.hp -= d; p.inv = 0.55; p.hurtT = 0; this.stats.hits++; this.bossHits++; this.ev('hurt', { d, x: p.x, z: p.z });
    this.near(p.x, p.z, 2.6, (e) => { const a = atan2(e.z - p.z, e.x - p.x); e.kx += cos(a) * 9; e.kz += sin(a) * 9; });
    if (p.hp <= 0) { if (this.revives > 0) { this.revives--; p.hp = this.maxHp * 0.6; p.inv = 3; this.ev('revive', { x: p.x, z: p.z }); this.fullBloom(true); } else { p.hp = 0; this.phase = 'over'; this.ev('over'); } } return true;
  }

  // ---------------------------------------------------------- actions
  dash(mx, mz) { const p = this.p; if (p.dashes <= 0 || p.dash > 0 || this.phase === 'over') return false; const l = hypot(mx, mz), a = l > 0.1 ? atan2(mz, mx) : p.face; p.dx = cos(a); p.dz = sin(a); p.dash = 0.2; p.dashes--; if (p.dashCd <= 0) p.dashCd = 1.5; p.inv = max(p.inv, 0.28); this.ev('dash', { x: p.x, z: p.z, a }); return true; }
  burst() { if (this.ult < this.ultNeed || this.phase === 'over' || this.wave) return false; this.ult = 0; this.ultNeed = min(260, this.ultNeed * 1.16 + 6); this.fullBloom(); return true; }
  fullBloom(free) { this.wave = { x: this.p.x, z: this.p.z, r: 0, R: 15 * (1 + this.s.area * 0.5), hit: new Set(), n: this.stats.kills }; this.p.inv = max(this.p.inv, 1); this.ev('burst', { x: this.p.x, z: this.p.z, R: this.wave.R, free }); }

  // ---------------------------------------------------------- choices
  choices(n = 3) {
    const W = this.weapons, C = this.charms, R = this.R, pool = []; for (const w of W) if (w.lv < 5) pool.push({ k: 'w', id: w.id, lv: w.lv + 1, w: 3 }); for (const c of C) if (c.lv < 5) pool.push({ k: 'c', id: c.id, lv: c.lv + 1, w: 2.2 });
    if (W.length < 5) for (const id in WEAPONS) if (!W.find((w) => w.id === id)) pool.push({ k: 'w', id, lv: 1, w: W.length < 3 ? 2.4 : 1.2 }); if (C.length < 5) for (const id in CHARMS) if (!C.find((c) => c.id === id)) pool.push({ k: 'c', id, lv: 1, w: W.some((w) => WEAPONS[w.id].evo === id) ? 1.9 : 0.9 });
    const out = []; if (R() < 0.1 + this.s.luck * 0.25) n++; while (out.length < n && pool.length) { let s = 0; for (const q of pool) s += q.w; let r = R() * s, i = 0; while (i < pool.length - 1 && (r -= pool[i].w) > 0) i++; out.push(pool.splice(i, 1)[0]); }
    while (out.length < 3) out.push(out.some((o) => o.k === 'heal') ? { k: 'coin' } : { k: 'heal' }); return out.slice(0, max(3, n));
  }
  take(c) { if (c.k === 'w') this.addWeapon(c.id); else if (c.k === 'c') this.addCharm(c.id); else if (c.k === 'heal') this.heal(this.maxHp * 0.5); else this.petals += 15; this.ev('take', c); }
  canEvo() { return this.weapons.find((w) => w.lv >= 5 && !w.evo && this.charms.some((c) => c.id === WEAPONS[w.id].evo)); }
  // A chest: a final form if one is ready, otherwise one, three or five free upgrades.
  openChest() {
    const got = [], w = this.canEvo(); if (w) { w.evo = true; w.t = 0; this.stats.evo++; got.push({ k: 'evo', id: w.id }); this.ev('evo', { id: w.id }); } const r = this.R(), L = 1 + this.s.luck; let n = r < 0.06 * L ? 5 : r < 0.27 * L ? 3 : 1; if (w) n--;
    for (let i = 0; i < n; i++) { const pool = [...this.weapons.filter((q) => q.lv < 5).map((q) => ({ k: 'w', id: q.id, lv: q.lv + 1 })), ...this.charms.filter((q) => q.lv < 5).map((q) => ({ k: 'c', id: q.id, lv: q.lv + 1 }))]; if (!pool.length) { got.push({ k: 'coin' }); this.petals += 15; continue; } const c = pool[floor(this.R() * pool.length)]; this.take(c); got.push(c); } return got;
  }
  need() { const l = this.p.lv; return floor(4 + l * 3.1 + l * l * 0.42); }
  gain(v) { const p = this.p; p.xp += v * (1 + this.s.xp); while (p.xp >= this.need()) { p.xp -= this.need(); p.lv++; this.pend++; this.ev('level', { x: p.x, z: p.z }); } }

  // ---------------------------------------------------------- frame
  step(dt, inp) {
    if (this.phase === 'over' || this.phase === 'win') return; const p = this.p, s = this.s, R = this.R; this.time += dt; this.stats.time = this.time; this.t += dt; if (this.comboT > 0 && (this.comboT -= dt) <= 0) { if (this.combo >= 20) this.ev('comboend', { n: this.combo }); this.combo = 0; }
    // player
    p.inv -= dt; p.hurtT += dt; if (p.dashes < this.maxDash) { p.dashCd -= dt; if (p.dashCd <= 0) { p.dashes++; p.dashCd = 1.5; this.ev('dashready'); } }
    const ml = hypot(inp.x, inp.z), on = this.onBloom(p.x, p.z), sp = 6.1 * (1 + s.speed) * (on ? 1.14 : 1); this.home = on; if (p.dash > 0) { p.dash -= dt; p.vx = p.dx * 23; p.vz = p.dz * 23; this.dashB = (this.dashB || 0) + dt; if (this.dashB > 0.05) { this.dashB = 0; this.bloom(p.x, p.z, 1.15); this.near(p.x, p.z, 1.3, (e) => this.hit(e, 14, 'dash', p.dx * 16, p.dz * 16)); } if (p.dash <= 0) { p.vx *= 0.35; p.vz *= 0.35; } }
    else { const k = min(1, dt * 14), q = ml > 1 ? 1 / ml : 1; p.vx += (inp.x * q * sp - p.vx) * k; p.vz += (inp.z * q * sp - p.vz) * k; } if (ml > 0.1) p.face = atan2(inp.z, inp.x);
    p.x += p.vx * dt; p.z += p.vz * dt; { const r = hypot(p.x, p.z), m = SH(atan2(p.z, p.x), this.lay.s) - 2; if (r > m) { p.x *= m / r; p.z *= m / r; } } this.solid(p, 0.35); if (s.regen || on) this.heal((s.regen + (on ? 0.35 : 0)) * dt);
    if (inp.aim != null) p.aim = inp.aim; else { let b = null, bd = 1e9; this.nearAll((e, d) => { if (d < bd) { bd = d; b = e; } }); p.aim = b && bd < 196 ? atan2(b.z - p.z, b.x - p.x) : p.face; }
    this.build(); if (this.phase === 'clear') { this.clearStep(dt); this.gemStep(dt); this.misc(dt); return; } this.director(dt); this.foeStep(dt); this.build(); this.waveStep(dt); for (const w of this.weapons) this.fire(w, dt); this.shotStep(dt); this.gemStep(dt); this.misc(dt); this.foes = this.foes.filter((e) => !e.dead);
  }
  nearAll(f) { const p = this.p; for (const e of this.foes) if (!e.dead && e.age >= 0) f(e, (e.x - p.x) ** 2 + (e.z - p.z) ** 2); }
  solid(o, r) { for (const k of ['trees', 'rocks', 'buds']) for (const t of this.lay[k]) { const dx = o.x - t.x, dz = o.z - t.z, q = r + t.r * (t.k || 1); if (abs(dx) < q && abs(dz) < q) { const d = hypot(dx, dz); if (d < q && d > 1e-4) { o.x = t.x + (dx / d) * q; o.z = t.z + (dz / d) * q; } } } }
  director(dt) {
    const t = this.t, st = this.stage, R = this.R, N = this.L.n; if (this.phase === 'play') {
      const want = min(MAXF - 60, (24 + t * 0.95 + st * 26 + (t > 120 ? (t - 120) * 0.8 : 0)) * N); let rate = (6.5 + t * 0.09 + st * 2.6) * N; if (this.foes.length < want * 0.5) rate *= 2; if (this.foes.length < want) this.spawnA += rate * dt;
      while (this.spawnA >= 1) { this.spawnA--; const m = this.def.mix.filter((q) => t >= q[0]); let s = 0; for (const q of m) s += q[2]; let r = R() * s, i = 0; while (i < m.length - 1 && (r -= m[i][2]) > 0) i++; const id = m[i][1], [x, z] = this.rim(), n = id === 'wisp' || id === 'moth' || id === 'runner' ? 1 + floor(R() * 3) : 1; for (let k = 0; k < n; k++) this.spawn(id, x + R() * 2 - 1, z + R() * 2 - 1); }
      if (this.waves.length && t >= this.waves[0][0]) { const [, k] = this.waves.shift(), p = this.p; this.ev('wave', { k }); if (k === 'ring') { const n = floor((26 + st * 8) * N); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; this.spawn(st ? 'runner' : 'wisp', p.x + cos(a) * 15, p.z + sin(a) * 12.5, { sp: 2.1 }); } } else if (k === 'rush') { const a = R() * TAU, n = floor((34 + st * 10) * N); for (let i = 0; i < n; i++) this.spawn('moth', p.x + cos(a) * (18 + i * 0.35) + R() * 9 - 4.5, p.z + sin(a) * (18 + i * 0.35) + R() * 9 - 4.5, { sp: 4.2 }); } else { const [x, z] = this.rim(); this.spawn(['slime', 'beetle', 'golem'][min(2, st % 3)], x, z, { elite: true }); } }
      if (t >= STAGE_TIME) { if (this.pct >= 0.7) this.stats.ach.bloom80 = 1; this.phase = 'boss'; this.bossHits = 0; const p = this.p, a = R() * TAU, k = hypot(p.x, p.z) > 38 ? atan2(-p.z, -p.x) : a; for (const e of this.foes) if (!e.elite && R() < 0.6) { e.dead = true; this.ev('fade', { x: e.x, z: e.z }); } this.boss = this.spawn(this.def.boss, p.x + cos(k) * 11, p.z + sin(k) * 9, { age: -2 }); this.boss.t = 1.5; this.heal(this.maxHp * 0.3); this.ev('boss', { id: this.def.boss, x: this.boss.x, z: this.boss.z }); }
    } else if (this.phase === 'boss') { const want = (26 + st * 12) * N; if (this.foes.length < want) this.spawnA += 5 * dt * N; while (this.spawnA >= 1) { this.spawnA--; const [x, z] = this.rim(); this.spawn(['wisp', 'moth', 'runner'][floor(R() * 3)], x, z); } }
  }
  orb(x, z, a, sp, o = {}) { this.orbs.push({ x, z, vx: cos(a) * sp, vz: sin(a) * sp, r: 0.34, t: 7, d: 10 * (this.boss ? this.bdmg() * 1.1 : this.scale().dmg), ...o }); }
  zone(x, z, r, t, o = {}) { this.zones.push({ k: 'warn', x, z, r, t: 0, T: t, d: 18 * (this.boss ? this.bdmg() * 1.1 : this.scale().dmg), ...o }); }
  foeStep(dt) {
    const p = this.p, R = this.R; for (const e of this.foes) {
      if (e.dead) continue; e.age += dt; e.flash = max(0, e.flash - dt * 7); if (e.age < 0) continue; if (e.slow > 0) e.slow -= dt; const dx = p.x - e.x, dz = p.z - e.z, d = hypot(dx, dz) || 1e-3, ux = dx / d, uz = dz / d; let sp = e.sp * (e.slow > 0 ? 0.3 : 1) * (this.onBloom(e.x, e.z) ? 0.86 : 1), mx = ux, mz = uz; e.hitT -= dt;
      if (e.d.boss) { this.bossStep(e, dt, d, ux, uz); } else {
        if (d > 34) { [e.x, e.z] = this.rim(); continue; }
        if (e.id === 'moth') { const w = sin(e.age * 2.2 + e.ph) * 0.75; mx = ux * cos(w) - uz * sin(w); mz = ux * sin(w) + uz * cos(w); }
        else if (e.id === 'spitter') { if (d < 8) sp *= -0.5; else if (d < 10.5) sp = 0; e.t -= dt; if (e.t < 0 && d < 13) { e.t = 2.6 + R(); this.orb(e.x, e.z, atan2(dz, dx), 6.2); this.ev('spit', { x: e.x, z: e.z }); } }
        else if (e.id === 'beetle' || (e.elite && e.id !== 'puffer')) { e.t -= dt; if (e.st === 0) { if (e.t < 0 && d < 10) { e.st = 1; e.t = 0.75; e.a = atan2(dz, dx); this.zones.push({ k: 'lane', x: e.x, z: e.z, a: e.a, L: 10, r: e.r + 0.15, t: 0, T: 0.75, src: e }); } } else if (e.st === 1) { sp = 0; if (e.t < 0) { e.st = 2; e.t = 0.55; this.ev('charge', { x: e.x, z: e.z }); } } else { mx = cos(e.a); mz = sin(e.a); sp = 18; if (e.t < 0) { e.st = 0; e.t = 3 + R() * 2; } } }
        else if (e.id === 'puffer') { if (e.st === 0 && d < 2.3) { e.st = 1; e.t = 0.7; } if (e.st === 1) { sp = 0; e.t -= dt; e.warn = 1 - e.t / 0.7; if (e.t < 0) { e.hp = 0; this.zones.push({ k: 'bang', x: e.x, z: e.z, r: 2.7, t: 0, d: e.dmg }); this.kill(e, 'self'); continue; } } }
        e.x += (mx * sp + e.kx) * dt; e.z += (mz * sp + e.kz) * dt; const f = Math.exp(-dt * 8); e.kx *= f; e.kz *= f; let sx = 0, sz = 0, n = 0; const cx = floor(e.x / CELL) + HN, cz = floor(e.z / CELL) + HN; for (let i = cx - 1; i <= cx + 1 && n < 7; i++) for (let j = cz - 1; j <= cz + 1 && n < 7; j++) { const a = this.hash.get(i * 256 + j); if (a) for (const o of a) { if (o === e || o.dead) continue; const X = e.x - o.x, Z = e.z - o.z, q = (e.r + o.r) * 0.92, D = X * X + Z * Z; if (D < q * q && D > 1e-5) { const l = sqrt(D), w = (q - l) / l * (o.r / (o.r + e.r)); sx += X * w; sz += Z * w; if (++n > 6) break; } } } e.x += sx * min(1, dt * 11); e.z += sz * min(1, dt * 11);
        if (!e.d.fly) this.solid(e, e.r * 0.7); e.h = atan2(mz, mx); e.ph += dt * (4 + abs(sp) * 1.1);
      }
      if (d < e.r + 0.42 && e.hitT <= 0 && e.age > 0.3) { if (this.hurt(e.dmg, e.x, e.z)) e.hitT = 0.6; }
    }
  }
  bossStep(e, dt, d, ux, uz) {
    const R = this.R, p = this.p; e.t -= dt; const rage = e.hp < e.max * 0.5, sp = e.sp * (rage ? 1.3 : 1); let mv = 0, mx = ux, mz = uz; e.h += ((((e.st === 2 ? e.a : atan2(uz, ux)) - e.h + PI) % TAU + TAU) % TAU - PI) * min(1, dt * 6); e.ph += dt * 5;
    if (e.st === 0) { mv = d > 4 ? sp : sp * 0.3; if (e.t < 0) { const L = { stag: ['charge', 'rings', 'charge', 'shards'], queen: ['spiral', 'rain', 'swoop', 'call'], titan: ['slam', 'rocks', 'sweep', 'slam', 'call'] }[e.id]; e.i = ((e.i ?? -1) + 1) % L.length; e.atk = L[e.i]; e.st = 1; e.n = 0; e.t = 0.3; e.reps = { charge: rage ? 4 : 3, rings: 3, shards: rage ? 5 : 3, spiral: 44, rain: rage ? 6 : 4, swoop: rage ? 4 : 3, call: 1, slam: rage ? 4 : 3, rocks: rage ? 7 : 5, sweep: 50 }[e.atk]; this.ev('atk', { id: e.id, a: e.atk, x: e.x, z: e.z }); } }
    else if (e.st === 1) { if (e.t < 0) { if (e.n >= e.reps) { e.st = 0; e.t = rage ? 1 : 1.7; } else { e.n++; const A = atan2(uz, ux); switch (e.atk) {
      case 'charge': case 'swoop': e.a = A; e.T = rage ? 0.55 : 0.75; this.zones.push({ k: 'lane', x: e.x, z: e.z, a: A, L: 17, r: e.r + 0.5, t: 0, T: e.T, src: e }); e.st = 3; e.t = e.T; break;
      case 'rings': this.ev('stomp', { x: e.x, z: e.z }); this.zones.push({ k: 'ring', x: e.x, z: e.z, r: 0.5, t: 0, v: 9, R: 17, d: 15 * this.bdmg() }); e.t = 0.95; break;
      case 'shards': for (let i = 0; i < 14; i++) this.orb(e.x, e.z, A + (i / 14) * TAU + e.n * 0.2, 5.5 + e.n * 0.5); this.ev('spit', { x: e.x, z: e.z }); e.t = 0.6; break;
      case 'spiral': for (let i = 0; i < 3; i++) this.orb(e.x, e.z, e.n * 0.21 + (i / 3) * TAU, 5); if (e.n % 3 === 0) this.ev('spit', { x: e.x, z: e.z }); e.t = 0.075; break;
      case 'rain': for (let i = 0; i < 7; i++) this.zone(p.x + (i ? (R() - 0.5) * 15 : 0), p.z + (i ? (R() - 0.5) * 12 : 0), 2, 0.95); e.t = 0.8; break;
      case 'call': this.ev('roar', { x: e.x, z: e.z }); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; this.spawn(e.id === 'titan' ? 'runner' : 'moth', e.x + cos(a) * 3, e.z + sin(a) * 3, { kx: cos(a) * 12, kz: sin(a) * 12 }); } e.t = 1; break;
      case 'slam': this.zone(e.x + ux * min(d, 5), e.z + uz * min(d, 5), 4.2, 0.85, { ring: 1, big: 1, d: 26 * this.bdmg() }); e.t = 1.35; break;
      case 'rocks': for (let i = 0; i < 6; i++) this.zone(p.x + p.vx * 0.5 + (i ? (R() - 0.5) * 17 : 0), p.z + p.vz * 0.5 + (i ? (R() - 0.5) * 13 : 0), 2.4, 1, { rock: 1 }); e.t = 0.7; break;
      case 'sweep': for (let i = 0; i < 4; i++) { this.orb(e.x, e.z, e.n * 0.075 + (i / 4) * TAU, 7.5, { r: 0.42 }); } if (e.n % 3 === 0) this.ev('spit', { x: e.x, z: e.z }); e.t = 0.085; break; } } } }
    else if (e.st === 3) { if (e.t < 0) { e.st = 2; e.t = 17 / 27; this.ev('charge', { x: e.x, z: e.z, big: 1 }); } } else if (e.st === 2) { mv = 27; mx = cos(e.a); mz = sin(e.a); if (e.t < 0) { e.st = 1; e.t = 0.35; } }
    e.x += mx * mv * dt; e.z += mz * mv * dt; e.kx = e.kz = 0; const r = hypot(e.x, e.z), m = SH(atan2(e.z, e.x), this.lay.s) - 3; if (r > m) { e.x *= m / r; e.z *= m / r; }
  }
  bossDown(e) { if (this.bossHits === 0) this.stats.ach.nohit = 1; this.phase = 'clear'; this.clearT = 0; this.wave2 = { x: e.x, z: e.z, r: 1 }; this.orbs = []; this.zones = []; this.shots = []; this.bombs = []; this.spikes = []; this.wave = null; for (const w of this.weapons) w.list = []; this.petals += 30 + this.stage * 20; this.stats.petals += 30; this.boss = null; this.ev('bossdown', { x: e.x, z: e.z, id: e.id }); }
  clearStep(dt) {
    this.clearT += dt; const w = this.wave2, o = w.r; w.r += dt * (8 + w.r * 0.9); if (w.r < 130) { if (floor(w.r / 2.2) !== floor(o / 2.2)) this.bloom(w.x, w.z, w.r / (1 + this.s.bloom)); for (const e of this.foes) if (!e.dead && hypot(e.x - w.x, e.z - w.z) < w.r) { e.dead = true; this.ev('kill', { x: e.x, z: e.z, r: e.r, id: e.id, soft: 1, combo: 0, h: 0, s: 1 }); this.gem(e.x, e.z, e.d.xp); } } this.foes = this.foes.filter((e) => !e.dead); for (const g of this.gems) g.m = true;
    if (!this.cleared && this.clearT > 5.2) { this.cleared = true; if (!this.endless && this.stage >= 2) { this.phase = 'win'; this.ev('win'); } else this.ev('clear', { i: this.stage }); }
  }
  goNext() { this.cleared = false; this.nextStage(); }
  waveStep(dt) { const w = this.wave; if (!w) return; const o = w.r; w.r += dt * 24; this.bursting = true; this.burstN ||= 0; for (const e of this.foes) { if (e.dead || w.hit.has(e) || e.age < 0) continue; const d = hypot(e.x - w.x, e.z - w.z); if (d < w.r) { w.hit.add(e); const a = atan2(e.z - w.z, e.x - w.x); this.hit(e, e.d.boss ? 180 + this.p.lv * 22 : 70 + this.p.lv * 16 + e.max * 0.35, 'burst', cos(a) * 26, sin(a) * 26); } } this.bursting = false; this.orbs = this.orbs.filter((q) => hypot(q.x - w.x, q.z - w.z) > w.r); if (floor(w.r / 2) !== floor(o / 2)) this.bloom(w.x, w.z, w.r / (1 + this.s.bloom)); if (w.r > w.R) { this.stats.bestBurst = max(this.stats.bestBurst, this.burstN); this.ev('burstend', { n: this.burstN }); this.burstN = 0; this.wave = null; } }

  // ---------------------------------------------------------- weapons
  fire(w, dt) {
    const W = WEAPONS[w.id], i = w.lv - 1, s = this.s, p = this.p, R = this.R, ar = 1 + s.area, D = W.dmg[i] * (w.evo ? 1.45 : 1), id = w.id; w.t -= dt * (1 + s.haste); w.a += dt;
    const ready = (cd) => { if (w.t > 0) return false; w.t = cd; return true; };
    if (id === 'lance') { if (!ready(W.cd[i])) return; const n = w.evo ? 8 : W.n[i], D = W.dmg[i] * (w.evo ? 0.95 : 1), L = W.len[i] * (1 + s.area * 0.4), wd = W.w[i] * ar * (w.evo ? 1.25 : 1); this.ev('cast', { a: p.aim }); for (let k = 0; k < n; k++) { const a = w.evo ? p.aim + (k / n) * TAU : p.aim + (k - (n - 1) / 2) * 0.24, c = cos(a), q = sin(a); this.ev('lance', { x: p.x, z: p.z, a, L, w: wd }); for (const e of this.foes) { if (e.dead || e.age < 0) continue; const dx = e.x - p.x, dz = e.z - p.z, t = dx * c + dz * q; if (t > -0.3 && t < L + e.r && abs(dx * q - dz * c) < wd * 0.55 + e.r) this.hit(e, D, id, c * 9, q * 9); } } }
    else if (id === 'prism') { const rings = w.evo ? 2 : 1; w.list = []; for (let g = 0; g < rings; g++) { const n = W.n[i] + (g ? 3 : 0), r = W.r[i] * ar * (g ? 1.75 : 1), v = w.a * W.sp[i] * (1 + s.haste * 0.5) * (g ? -0.75 : 1); for (let k = 0; k < n; k++) { const a = v + (k / n) * TAU, x = p.x + cos(a) * r, z = p.z + sin(a) * r; w.list.push({ x, z, a }); this.near(x, z, 0.62 * ar, (e) => { if ((e.orb || 0) > this.time) return; e.orb = this.time + 0.24; const b = atan2(e.z - p.z, e.x - p.x); this.hit(e, D, id, cos(b) * 8, sin(b) * 8); }); } } }
    else if (id === 'seed') { if (!ready(W.cd[i])) return; for (let k = 0; k < W.n[i]; k++) { const e = this.crowd(13); if (!e) { w.t = 0.2; return; } this.bombs.push({ x0: p.x, z0: p.z, x: e.x + e.d.spd * cos(e.h) * 0.3, z: e.z + e.d.spd * sin(e.h) * 0.3, t: -k * 0.1, T: 0.62, r: W.r[i] * ar, d: D, evo: w.evo }); this.ev('lob', { x: p.x, z: p.z }); } }
    else if (id === 'arc') { if (!ready(W.cd[i])) return; let n = w.evo ? 16 : W.n[i], x = p.x, z = p.z, rng = 9 * ar; const seen = new Set(), pts = [[x, z]]; while (n-- > 0) { let b = null, bd = rng * rng; for (const e of this.foes) { if (e.dead || seen.has(e) || e.age < 0) continue; const d = (e.x - x) ** 2 + (e.z - z) ** 2; if (d < bd) { bd = d; b = e; } } if (!b) break; seen.add(b); pts.push([b.x, b.z]); x = b.x; z = b.z; rng = 5.5 * ar; this.hit(b, D, id, 0, 0, { slow: 0.25 }); if (w.evo && R() < 0.3) { this.ev('strike', { x, z }); this.near(x, z, 1.8 * ar, (e) => this.hit(e, D * 0.7, id)); } } if (pts.length > 1) this.ev('arc', { pts }); else w.t = 0.2; }
    else if (id === 'petal') { if (!ready(w.evo ? 0.09 : W.cd[i])) return; const n = w.evo ? 3 : W.n[i]; for (let k = 0; k < n; k++) { const a = w.evo ? w.a * 5 + (k / n) * TAU : p.aim + (k - (n - 1) / 2) * 0.15; this.shots.push({ k: 'petal', x: p.x, z: p.z, a, v: 15, t: 0, T: w.evo ? 1.0 : 0.62, back: !w.evo, d: D, r: 0.5 * ar, hit: new Map(), src: id }); } if (!w.evo || (this.time * 10 | 0) % 3 === 0) this.ev('petals', { x: p.x, z: p.z }); }
    else if (id === 'pillar') { if (w.evo) { const n = 4, r = W.r[i] * ar * 1.1; w.list.length || (w.list = Array.from({ length: n }, (_, k) => ({ x: p.x + cos(k * 1.57) * 4, z: p.z + sin(k * 1.57) * 4, t: 0 }))); w.tick = (w.tick || 0) - dt; const tk = w.tick <= 0; if (tk) w.tick = 0.3 / (1 + s.haste); w.list.forEach((q, k) => { let b = null, bd = 260; for (const e of this.foes) { if (e.dead || e.age < 0) continue; const d = (e.x - q.x) ** 2 + (e.z - q.z) ** 2 + ((e.x - p.x) ** 2 + (e.z - p.z) ** 2) * 0.5; if (d < bd && w.list.every((o) => o === q || hypot(o.tx - e.x, o.tz - e.z) > r)) { bd = d; b = e; } } q.tx = b ? b.x : p.x + cos(k * 1.57 + w.a) * 4; q.tz = b ? b.z : p.z + sin(k * 1.57 + w.a) * 4; const d = hypot(q.tx - q.x, q.tz - q.z) || 1, v = min(d, 7.5 * dt); q.x += ((q.tx - q.x) / d) * v; q.z += ((q.tz - q.z) / d) * v; q.r = r; if (tk) { this.near(q.x, q.z, r, (e) => this.hit(e, D * 0.33, id)); } }); return; }
      if (!ready(W.cd[i])) return; const c = this.foes.filter((e) => !e.dead && e.age >= 0 && hypot(e.x - p.x, e.z - p.z) < 13).sort((a, b) => b.hp - a.hp); if (!c.length) { w.t = 0.2; return; } for (let k = 0; k < W.n[i]; k++) { const e = c[min(k * 2, c.length - 1)]; this.zones.push({ k: 'sky', x: e.x, z: e.z, r: W.r[i] * ar, t: -k * 0.08, T: 0.28, d: D, src: id, f: e }); } }
    else if (id === 'vine') { if (!ready(W.cd[i])) return; const n = w.evo ? 8 : W.n[i], L = W.len[i] * (1 + s.area * 0.5); let a0 = p.aim; if (!w.evo) { const e = this.crowd(11); if (e) a0 = atan2(e.z - p.z, e.x - p.x); } for (let k = 0; k < n; k++) { const a = a0 + (w.evo ? (k / n) * TAU : k * 2.1); for (let q = 1; q < L; q += 0.95) this.spikes.push({ x: p.x + cos(a + sin(q) * 0.06) * q, z: p.z + sin(a + sin(q) * 0.06) * q, t: -q * 0.028, d: D, r: 0.75 * ar, hit: false }); } this.ev('vine', { x: p.x, z: p.z }); }
    else if (id === 'fox') { const n = w.evo ? 9 : W.n[i]; while (w.list.length < n) w.list.push({ x: p.x, z: p.z, a: w.list.length, t: 0, tg: null, hit: new Map() }); for (const f of w.list) { f.t -= dt; if (!f.tg || f.tg.dead || f.t < 0) { const far = hypot(f.x - p.x, f.z - p.z) > 12; f.tg = far ? null : this.randomFoe(11); f.t = 0.8; } const tx = f.tg ? f.tg.x : p.x + cos(f.a + w.a) * 2, tz = f.tg ? f.tg.z : p.z + sin(f.a + w.a) * 2, ta = atan2(tz - f.z, tx - f.x), d = hypot(tx - f.x, tz - f.z); let q = ((ta - f.h + PI) % TAU + TAU) % TAU - PI; f.h = (f.h || 0) + (Number.isNaN(q) ? 0 : q) * min(1, dt * 11); const v = W.sp[i] * (f.tg || d > 3 ? 1 : 0.35); f.v = v; f.x += cos(f.h) * v * dt; f.z += sin(f.h) * v * dt; this.near(f.x, f.z, 0.65 * ar, (e) => { if ((f.hit.get(e) || 0) > this.time) return; f.hit.set(e, this.time + 0.45); this.hit(e, D, id, cos(f.h) * 7, sin(f.h) * 7); }); if (f.hit.size > 60) f.hit.clear(); if (w.evo) { f.b = (f.b || 0) - dt; if (f.b < 0) { f.b = 0.22; this.zones.push({ k: 'flame', x: f.x, z: f.z, r: 0.9 * ar, t: 0, T: 1.2, d: D * 0.3, tk: 0 }); } } } }
  }
  randomFoe(r) { const p = this.p, c = this.foes; for (let k = 0; k < 12 && c.length; k++) { const e = c[floor(this.R() * c.length)]; if (!e.dead && e.age >= 0 && hypot(e.x - p.x, e.z - p.z) < r) return e; } return null; }
  crowd(r) { let b = null, bn = -1; for (let k = 0; k < 7; k++) { const e = this.randomFoe(r); if (!e) continue; let n = e.d.boss || e.elite ? 6 : 0; this.near(e.x, e.z, 2, () => n++); if (n > bn) { bn = n; b = e; } } return b; }
  boomAt(x, z, r, d, src, k = 12) { this.near(x, z, r, (e) => { const a = atan2(e.z - z, e.x - x); this.hit(e, d, src, cos(a) * k, sin(a) * k); }); }
  shotStep(dt) {
    const p = this.p; this.bombs = this.bombs.filter((b) => { b.t += dt; if (b.t < b.T) return true; this.ev('seedboom', { x: b.x, z: b.z, r: b.r }); this.boomAt(b.x, b.z, b.r, b.d, 'seed'); this.bloom(b.x, b.z, b.r * 0.75); if (b.evo) for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + this.R(); this.bombs2 ||= []; this.bombs2.push({ x0: b.x, z0: b.z, x: b.x + cos(a) * 3.4, z: b.z + sin(a) * 3.4, t: 0, T: 0.4, r: b.r * 0.72, d: b.d * 0.5, evo: false }); } return false; }); if (this.bombs2) { this.bombs.push(...this.bombs2); this.bombs2 = null; }
    this.shots = this.shots.filter((q) => { q.t += dt; let v = q.v; if (q.back) { const k = q.t / q.T; v *= max(0.05, 1 - k); if (k > 1) { const a = atan2(p.z - q.z, p.x - q.x); q.a = a; v = q.v * min(1.3, (k - 1) * 2.4); if (!q.ret) { q.ret = true; q.hit.clear(); } if (hypot(p.x - q.x, p.z - q.z) < 0.7 || k > 4) return false; } } else if (q.t > q.T) return false; q.x += cos(q.a) * v * dt; q.z += sin(q.a) * v * dt; if (!q.back) q.a += dt * 1.4; this.near(q.x, q.z, q.r, (e) => { if (q.hit.has(e)) return; q.hit.set(e, 1); this.hit(e, q.d, q.src, cos(q.a) * 5, sin(q.a) * 5); }); return true; });
    this.spikes = this.spikes.filter((q) => { q.t += dt; if (q.t > 0 && !q.hit) { q.hit = true; this.near(q.x, q.z, q.r, (e) => this.hit(e, q.d, 'vine', 0, 0, { slow: 1.1 })); } return q.t < 0.7; });
    this.orbs = this.orbs.filter((o) => { o.t -= dt; o.x += o.vx * dt; o.z += o.vz * dt; if (hypot(o.x - p.x, o.z - p.z) < o.r + 0.3) { if (p.dash > 0) { this.ev('graze', { x: o.x, z: o.z }); return false; } if (this.hurt(o.d, o.x, o.z)) return false; } return o.t > 0 && hypot(o.x - p.x, o.z - p.z) < 30; });
    this.zones = this.zones.filter((z) => { z.t += dt; switch (z.k) {
      case 'pop': this.boomAt(z.x, z.z, z.r, 20 * this.scale().hp, 'puffer', 16); return false;
      case 'bang': this.ev('boom', { x: z.x, z: z.z, r: z.r, bad: 1 }); if (hypot(p.x - z.x, p.z - z.z) < z.r) this.hurt(z.d, z.x, z.z); return false;
      case 'lane': if (z.src) { if (z.src.dead) return false; } return z.t < z.T;
      case 'warn': if (z.t < z.T) return true; this.ev('boom', { x: z.x, z: z.z, r: z.r, bad: 1, rock: z.rock, big: z.big }); if (hypot(p.x - z.x, p.z - z.z) < z.r + 0.2) this.hurt(z.d, z.x, z.z); if (z.ring) this.zones2 = [{ k: 'ring', x: z.x, z: z.z, r: z.r, t: 0, v: 9, R: 15, d: z.d * 0.6 }]; return false;
      case 'ring': { const o = z.r; z.r += z.v * dt; const d = hypot(p.x - z.x, p.z - z.z); if (d > o - 0.35 && d < z.r + 0.35) this.hurt(z.d, z.x, z.z); return z.r < z.R; }
      case 'sky': if (z.t < z.T) { if (z.f && !z.f.dead) { z.x = z.f.x; z.z = z.f.z; } return true; } this.ev('sky', { x: z.x, z: z.z, r: z.r }); this.boomAt(z.x, z.z, z.r, z.d, 'pillar', 6); this.bloom(z.x, z.z, z.r * 0.8); return false;
      case 'flame': z.tk -= dt; if (z.tk < 0) { z.tk = 0.4; this.near(z.x, z.z, z.r, (e) => this.hit(e, z.d, 'fox')); } return z.t < z.T; } return false; }); if (this.zones2) { this.zones.push(...this.zones2); this.zones2 = null; }
  }
  gemStep(dt) {
    const p = this.p, mr = 2.6 * (1 + this.s.magnet); this.gems = this.gems.filter((g) => { g.t += dt; const dx = p.x - g.x, dz = p.z - g.z, d = hypot(dx, dz) || 1e-3; if (!g.m) { const f = Math.exp(-dt * 6); g.x += g.vx * dt; g.z += g.vz * dt; g.vx *= f; g.vz *= f; if (d < mr && g.t > 0.25) { g.m = true; g.v2 = -5; } return true; } g.v2 = min(34, (g.v2 ?? -5) + dt * 62); const v = g.v2 * dt; if (d < 0.5 + max(0, v)) { this.gain(g.v); this.ev('gem', { v: g.v }); return false; } g.x += (dx / d) * v; g.z += (dz / d) * v; return true; });
    this.picks = this.picks.filter((k) => { k.t += dt; if (k.t < 0.3 || hypot(p.x - k.x, p.z - k.z) > 1.15) return true; if (k.k === 'heart') this.heal(30); else if (k.k === 'magnet') for (const g of this.gems) g.m = true; else if (k.k === 'star') this.ult = this.ultNeed; else this.chests.push(1); this.ev('pick', { k: k.k, x: k.x, z: k.z }); return false; });
  }
  misc() {}
}
