// Run state, player controller, combat and progression.
import * as THREE from 'three';
import { clamp, lerp, damp, dampA, rand, pick, TAU, hyp, wrapA, makeRng, smooth } from './util.js';
import { CS } from './prefabs.js';
import { U } from './material.js';
import { Kaiju } from './creature.js';
import { T as PT } from './particles.js';
import { D } from './fx.js';
import { STAGES } from './themes.js';
import { WEAPONS, PASSIVES, KAIJU, LAB, DANGER, MAXLV, SLOTS, wstat, SKINS, NEWS, COMBO_TXT, T, L, ACH, BOSS_TXT, STAGE_TXT } from './data.js';
import { updateWeapons, resetWeapons } from './weapons.js';
import { updateEnemies, director, spawnUnit, resetEnemies, killUnit } from './enemies.js';
import { createBoss } from './bosses.js';
import { writeSave } from './save.js';
import { eatSnack, startFeast, resetSnacks } from './snacks.js';
import { updateExtras, resetExtras, dropHold, feedFever, mission, GIANT } from './extras.js';

const V = new THREE.Vector3(), V2 = new THREE.Vector3(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
export const H0 = 1.9, H1 = 7.6;
const HP_STAGE = [1.15, 3.1, 7, 13.5], CELL_STAGE = [1.35, 2.9, 5.4, 8.8], DMG_STAGE = [1, 1.35, 1.8, 2.3], GOAL = [0.66, 0.64, 0.62, 0.58];
const MONEY = [30000, 400000, 2200000, 9000000];

export class Game {
  constructor(o) { Object.assign(this, o); this.enemies = []; this.bullets = []; this.shots = []; this.orbs = []; this.eats = []; this.picks = []; this.nums = []; this.zones = []; this.timers = []; this.state = 'title'; this.cam.pos = new THREE.Vector3(0, 20, 20); this.cam.look = new THREE.Vector3(); this.ts = 1; this.titleT = 0; this.hookWorld(); }
  after(t, f) { this.timers.push({ t, f }); }

  // ------------------------------------------------------------------ run setup
  startRun(cfg) {
    this.cfg = { mode: 'story', kaiju: 'rekko', skin: 0, danger: 0, seed: (Math.random() * 1e9) | 0, stage: 0, ...cfg }; const c = this.cfg, K = KAIJU[c.kaiju]; this.rng = makeRng(c.seed); this.K = K; this.dg = DANGER[c.danger];
    this.r = { time: 0, money: 0, buildings: 0, kills: 0, eaten: 0, dna: 0, maxCombo: 0, marks: 0, evos: 0, stage: c.stage, loop: 0, dmgBy: {} };
    this.w = { claw: { lv: 1 }, [K.start]: { lv: 1 } }; this.ps = {}; this.lvl = 1; this.xp = 0; this.need = this.needFor(1); this.queue = 0; this.rerolls = 1 + (this.save.lab.reroll || 0); this.revives = this.save.lab.revive || 0;
    const p = (this.p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0.4, aim: 0.4, h: H0, hp: 1, inv: 0, dashT: 0, dashCd: 0, slamCd: 0, air: false, atkT: 0, side: 1, contact: 0, breath: 0, firing: false, fireT: 0 });
    if (this.kj) { this.scene.remove(this.kj.group); this.kj.dispose(); } this.kj = new Kaiju(c.kaiju, { pal: SKINS[c.kaiju][c.skin] }); this.scene.add(this.kj.group); this.kj.onStep = (s) => this.step(s); this.kj.mutate(K.start, 1);
    this.recalc(); p.hp = this.S.hp; this.stageClearT = 0; resetWeapons(this); this.fevN = 0; this.fevG = 0; this.r.fevers = this.r.throws = this.r.missions = 0; this.giant = 1; this.beginStage(c.stage); this.queue = this.save.lab.egg || 0; this.save.runs++; writeSave();
  }
  recalc() {
    const q = (k) => (this.ps[k] || 0) * PASSIVES[k].v, l = (k) => this.save.lab[k] || 0, m = this.K.mod, old = this.S?.hp;
    const fv = this.fever > 0; this.S = { dmg: (fv ? 1.5 : 1) * this.K.dmg * (1 + q('rage') / 100) * (1 + l('power') * 0.06), cdr: 1 / (1 + q('metab') / 100 + l('haste') * 0.03), breath: 1 + q('furnace') / 100 + l('furnace') * 0.08 + (m.breath || 0), sp: (fv ? (this.cfg.kaiju === 'bolder' ? 1.75 : 1.2) : 1) * this.K.sp * (1 + q('legs') / 100) * (1 + l('speed') * 0.03), hp: this.K.hp + (this.lvl || 1) * 1.5 + q('heart') + l('vital') * 10, armor: (1 - (m.armor || 0)) * (1 - q('hide') / 100) * (1 - l('skin') * 0.03), crit: 0.05 + q('crit') / 100 + (m.crit || 0), area: 1 + q('gene') / 100, xp: 1 + q('glutton') / 100 + l('brain') * 0.04, magnet: 1 + (this.ps.glutton || 0) * 0.18, slam: 1 + q('jump') / 100, regen: q('regen') + (m.regen || 0), luck: 1 + q('luck') / 100 + l('greed') * 0.08 };
    if (old && this.S.hp > old) this.p.hp += this.S.hp - old;
  }
  needFor(l) { return Math.round(8 + l * 7.6 + l * l * 0.6); }
  get hpMul() { return HP_STAGE[this.r.stage] * (1 + this.stT * 0.0022) * this.dg.hp * (1 + this.r.loop * 2.2); }
  get dmgMul() { return DMG_STAGE[this.r.stage] * this.dg.dmg * (1 + this.r.loop * 0.5); }
  clearWorld() { resetSnacks(this); this.hold = null; this.thrown = []; this.mis = null; if (this.kj) this.kj.st.carry = 0; for (const q of this.bossObjs || []) this.scene.remove(q); this.bossObjs = []; this.ui.bossEnd(); resetEnemies(this); for (const l of ['bullets', 'shots', 'orbs', 'eats', 'picks', 'nums', 'zones', 'timers']) this[l].length = 0; this.pools.clear(); this.parts.clear(); this.fx.clear(); this.boss = null; this.minis = []; }
  setTheme(i) { const th = STAGES[i], g = th.grade; this.th = th; this.R.grade = { lift: new THREE.Color(g.lift).convertLinearToSRGB(), gain: new THREE.Color(g.gain).convertLinearToSRGB(), exposure: g.exposure, sat: g.sat, bloom: g.bloom }; this.parts.alpha.mesh.material.uniforms.uL.value.set(th.light || '#ffffff'); }
  beginStage(i) {
    this.clearWorld(); this.titleStage = null; this.r.stage = i; this.setTheme(i); this.world.generate(i, (this.cfg.seed + i * 7919 + this.r.loop * 104729) >>> 0, CELL_STAGE[i] * (1 + this.r.loop * 1.2) * Math.sqrt(this.dg.hp));
    this.stXp = 0; this.stT = 0; this.goal = this.world.totalXp * GOAL[i]; this.budget = 0; this.combo = 0; this.comboT = 0; this.comboI = 0; this.bossDone = false; this.nextElite = 55; this.nextEvent = 40; this.petT = 0;
    const p = this.p; const b = this.world.blocks; let s = { x: 10.5, z: 10.5 }, far = 0; // start on the street furthest from the centre
    for (const k of b) { const x = k.x + 10.5, z = k.z + 10.5, d = hyp(x, z); if (d > far && this.env.coast.inside(x, z) > 12) { far = d; s = { x, z }; } }
    p.x = s.x; p.z = s.z; p.y = 0; p.vx = p.vz = p.vy = 0; p.h = H0; p.air = false; p.dashT = 0; p.firing = false; p.inv = 1.5; p.yaw = p.aim = Math.atan2(-p.x, -p.z); this.kj.lastYaw = p.yaw; resetExtras(this); this.giant = 1;
    for (let n = 0; n < 26; n++) this.civ();
    this.state = 'intro'; this.introT = 0; this.introDur = this.cfg.skipIntro ? 0.01 : 3.4; this.audio.music(this.th.id); this.audio.intensity = 0; this.ui.stageIntro(i); this.news(NEWS.start[i]); this.camSnap = true;
  }
  civ() { const a = rand(TAU), d = rand(12, 48), x = this.p.x + Math.cos(a) * d, z = this.p.z + Math.sin(a) * d; if (this.env.coast.inside(x, z) > 6) spawnUnit(this, 'civ', x, z); }
  get metres() { const m = STAGES[this.r.stage].metres; return lerp(m[0], m[1], clamp((this.p.h - H0) / (H1 - H0))); }
  news(list) { this.ui.news(L(pick(list))); }

  // ------------------------------------------------------------------ world events
  hookWorld() {
    const W = this.world.hooks, hex = (c) => '#' + new THREE.Color(c[0], c[1], c[2]).getHexString();
    const vol = (x, z) => clamp(1.15 - hyp(x - this.p.x, z - this.p.z) / (this.p.h * 9 + 22), 0, 1); this.vol = vol;
    W.cell = (x, y, z, col, src) => { const v = vol(x, z); this.credit(x, y, z, 3, src); if (v <= 0) return; const c = hex(col); for (let i = 0; i < 4; i++) { const a = rand(TAU); this.parts.emit({ t: i & 1, x: x + rand(-1, 1), y: y + rand(-1, 1), z: z + rand(-1, 1), vx: Math.cos(a) * 3, vy: rand(0.5, 3), vz: Math.sin(a) * 3, drag: 3, s0: 1, s1: rand(2.4, 3.8), life: rand(0.5, 0.9), c, c2: '#e8dccc', a: 0.8, ease: 1, vr: rand(-1, 1) }); } this.fx.spark(x, y, z, 3, '#ffe9b0', 8, 0.3); this.audio.play(Math.random() < 0.5 ? 'break' : 'crunch', { v: 0.5 * v, r: rand(0.8, 1.2), pan: (x - this.p.x) / 30, gap: 0.045 }); this.fx.kick(0.06 * v); if (src === 'p') this.fx.hitstop(0.018); };
    W.impact = (x, z, col, roof) => { const v = vol(x, z); this.credit(x, 1, z, roof ? 6 : 3, 'f'); if (v <= 0) return; this.fx.dust(x, z, roof ? 2.4 : 1.7, roof ? 8 : 4, hex(col.map((q) => lerp(q, 0.75, 0.55)))); this.fx.kick(0.07 * v); this.audio.play('break', { v: 0.45 * v, r: 0.75, gap: 0.05, pan: (x - this.p.x) / 30 }); for (const e of this.enemies) if (!e.boss && !e.fly && hyp(e.x - x, e.z - z) < 2.2) this.hitEnemy(e, 20 * this.S.dmg); };
    W.building = (b, src) => { this.r.buildings++; mission(this, 'topple'); const v = vol(b.x, b.z); this.slamCount = (this.slamCount || 0) + 1; this.credit(b.x, 2, b.z, b.mark ? 40 : 10, src, true); this.ach('first'); if (v > 0) { this.audio.play('collapse', { v: (b.mark ? 1 : 0.6) * v, gap: 0.12, pan: (b.x - this.p.x) / 30 }); this.fx.kick((b.mark ? 0.6 : 0.2) * v); this.fx.dust(b.x, b.z, b.mark ? 7 : 3.6, 12); } const bill = b.total * MONEY[this.r.stage] * 2; this.r.money += bill; if (b.mark) { this.r.marks++; this.save.marks++; if (this.save.marks >= 10) this.ach('tower'); this.news(NEWS.mark); this.dropDna(b.x, b.z, 6); this.slowmo(0.35, 0.5); } };
    W.prop = (s) => { const v = vol(s.x, s.z), d = s.def; this.credit(s.x, d.h * 0.5, s.z, d.xp, 'p'); const c = hex(s.col); this.world.spawnDebris(s.x, d.h * 0.4, s.z, d.petals ? [1, 0.4, 0.6] : d.metal ? [0.3, 0.35, 0.45] : [0.5, 0.3, 0.16], 2, 4, 0.5); if (d.petals) for (let i = 0; i < 12; i++) this.parts.emit({ t: PT.petal, x: s.x + rand(-1, 1), y: d.h * 0.7 + rand(-0.5, 0.5), z: s.z + rand(-1, 1), vx: rand(-3, 3), vy: rand(1, 4), vz: rand(-3, 3), g: 3, drag: 1.5, s0: 0.22, s1: 0.16, life: rand(0.9, 1.8), c: d.petals, vr: rand(-6, 6), hold: 0.7 }); else if (v > 0) this.fx.dust(s.x, s.z, 0.7 + d.r * 0.6, 4); if (v > 0) this.audio.play('crunch', { v: 0.4 * v, r: 1.25, gap: 0.05 }); if (d.food && Math.random() < 0.35) this.heal(3); if (d.boom) { this.fx.boom(s.x, 0.8, s.z, d.h > 3 ? 3.5 : 1.8); this.audio.play('boom', { v: 0.6 * v }); this.after(0.06, () => this.hitArea(s.x, s.z, d.h > 3 ? 7 : 4, 45 * this.S.dmg, { kb: 8 })); } };
    W.hit = (s, src) => { if (src === 'p' && Math.random() < 0.5) { const q = 0.55; this.fx.dust(lerp(this.p.x, s.x, q), lerp(this.p.z, s.z, q), 0.8, 2); } };
  }
  credit(x, y, z, xp, src, big) {
    this.r.money += xp * MONEY[this.r.stage] * rand(0.7, 1.3) * (1 + this.combo * 0.004) * (this.fever > 0 ? 3 : 1); this.addCombo(1); this.p.breath = clamp(this.p.breath + xp * 0.19 * this.S.breath, 0, 100); if (this.cfg.mode === 'free') this.p.breath = 100;
    const n = big ? 3 : 1; for (let i = 0; i < n; i++) this.orb(x + rand(-0.6, 0.6), y, z + rand(-0.6, 0.6), xp / n, n > 1);
  }
  addCombo(n) { this.combo += n; feedFever(this, n); mission(this, 'combo', n); this.comboT = 3.2; if (this.combo > this.r.maxCombo) this.r.maxCombo = this.combo; const c = COMBO_TXT[this.comboI]; if (c && this.combo >= c[0]) { this.comboI++; this.ui.callout(L(c[1]), this.comboI); this.audio.note('level', this.comboI * 2, 0.5); if (c[0] === 100) this.ach('combo100'); if (c[0] === 500 || c[0] === 900) this.ach('combo500'); } }
  orb(x, y, z, v, pop) {
    if (this.orbs.length > 420) { const o = this.orbs[(Math.random() * this.orbs.length) | 0]; o.v += v; return; } const big = v > 12 ? 2 : v > 4 ? 1 : 0, c = [[0.25, 1, 0.45], [0.2, 0.65, 1], [0.8, 0.35, 1]][big], s = [0.34, 0.46, 0.62][big] * (0.7 + this.p.h * 0.1); const a = rand(TAU), q = pop ? 7 : 3.5;
    this.orbs.push({ it: this.pools.add('gem', { x, y, z, sx: s, sy: s, sz: s, r: c[0], g: c[1], b: c[2] }), v, vx: Math.cos(a) * rand(q), vz: Math.sin(a) * rand(q), vy: rand(4, 8), t: 0, sp: 0 });
  }
  dropDna(x, z, n) { n = Math.round(n * this.S.luck * this.dg.dna); this.r.dna += n; this.num(x, this.p.h, z, `DNA +${n}`, '#d9a0ff', 1.3, 1.2); }
  pickup(kind, x, z) { this.picks.push({ kind, x, z, t: 0, it: this.pools.add(kind, { x, y: 1, z, sx: 1.2, sy: 1.2, sz: 1.2 }) }); }
  num(x, y, z, t, c = '#fff', s = 1, life = 0.7) { if (this.nums.length > 70) this.nums.shift(); this.nums.push({ x: x + rand(-0.4, 0.4), y, z, t, c, s, life, max: life, vx: rand(-20, 20) }); }
  ach(k) { if (this.save.ach[k] || this.cfg?.bot) return; this.save.ach[k] = 1; const a = ACH[k]; this.save.dna += a[2]; this.ui.achieve(L(a[0]), a[2]); window.desktop?.achieve?.(k); this.audio.play('buy', { v: 0.8 }); writeSave(); }
  slowmo(k, t) { this.fx.slowK = k; this.fx.slow = Math.max(this.fx.slow, t); }

  // ------------------------------------------------------------------ damage
  crit(d) { const c = Math.random() < this.S.crit; return [d * (c ? 2 : 1), c]; }
  hitEnemy(e, dmg, o = {}) {
    if (e.dead || e.inv > 0) return; let [d, c] = o.nocrit ? [dmg, false] : this.crit(dmg); if (e.shield > 0) d *= 0.4; if (e.boss && e.armor) d *= e.armor; e.hp -= d; e.flash = 1; if (o.src) this.r.dmgBy[o.src] = (this.r.dmgBy[o.src] || 0) + d;
    if (o.kb && !e.boss) { const dx = e.x - (o.x ?? this.p.x), dz = e.z - (o.z ?? this.p.z), l = hyp(dx, dz) || 1, k = o.kb * (e.elite ? 0.25 : 1) / (e.mass || 1); e.kx = (dx / l) * k; e.kz = (dz / l) * k; } if (o.slow) { e.slow = Math.max(e.slow || 0, o.slow); }
    if (this.save.set.numbers && e.type !== 'civ' && (d >= 1)) { if (o.tick) { e.acc = (e.acc || 0) + d; if ((e.accT || 0) < this.r.time) { e.accT = this.r.time + 0.28; this.num(e.x, e.y + e.h, e.z, Math.round(e.acc), '#ffe9a8', 0.8); e.acc = 0; } } else this.num(e.x, e.y + e.h, e.z, Math.round(d) + (c ? '!' : ''), c ? '#ffd23f' : '#ffffff', c ? 1.35 : 0.9); }
    if (e.hp <= 0) killUnit(this, e, o);
  }
  // Radial hit on everything. sm = multiplier against structures.
  hitArea(x, z, r, dmg, o = {}) {
    for (let i = this.enemies.length - 1; i >= 0; i--) { const e = this.enemies[i]; if (!e || e.dead) continue; const d = hyp(e.x - x, e.z - z); if (d < r + e.r && (!o.ground || !e.fly)) this.hitEnemy(e, dmg, { x, z, ...o }); }
    if (o.sm !== 0) { const l = []; this.world.query(x, z, r, (s) => l.push(s)); const y0 = o.y0 ?? 0, y1 = o.y1 ?? Math.max(2.9, this.p.h * 1.05); for (const s of l) this.world.damage(s, dmg * (o.sm || 1), y0, y1, o.src2); }
  }
  heal(n) { const p = this.p; if (p.hp <= 0) return; const a = Math.min(n, this.S.hp - p.hp); if (a <= 0) return; p.hp += a; if (n >= 3) { this.num(p.x, p.h, p.z, '+' + Math.round(n), '#7dffa0', 1); for (let i = 0; i < 4; i++) this.parts.emit({ t: PT.heart, x: p.x + rand(-1, 1) * p.h * 0.3, y: p.h * rand(0.3, 0.9), z: p.z + 0.3, vy: 2.5, s0: 0.5, s1: 0.2, life: 0.8, c: '#ff6f9a', rot: 0 }); } }
  hurt(d, x, z) {
    const p = this.p; if (this.fever > 0 || this.sn.jelly > 0 || p.inv > 0 || p.dashT > 0 || p.hp <= 0 || this.state !== 'play') return false; d *= this.S.armor * this.dmgMul; p.hp -= d; p.inv = 0.38; this.kj.st.hit = 1; this.kj.mat.userData.u.uHitC.value.set('#ff4a4a'); this.fx.kick(0.18 + Math.min(0.4, d * 0.012)); this.R.fx.hurt = Math.min(1, this.R.fx.hurt + 0.35 + d * 0.015); this.audio.play('hurt', { v: 0.6 }); this.input.rumble(0.5, 0.6, 140); this.num(p.x, p.h * 1.1, p.z, '-' + Math.round(d), '#ff6a6a', 1.1); if (this.boss) this.boss.hitPlayer = true;
    if (p.hp < this.S.hp * 0.25 && !this.lowNews) { this.lowNews = true; this.news(NEWS.low); } if (p.hp <= 0) this.die(); return true;
  }
  die() {
    const p = this.p; if (this.revives > 0) { this.revives--; p.hp = this.S.hp * 0.6; p.inv = 3; this.ui.callout(L(T.revived), 5); this.audio.play('evolve'); this.hitArea(p.x, p.z, p.h * 3, 150 * this.S.dmg, { kb: 30 }); this.fx.ring(p.x, p.z, p.h * 3.4, { c: '#ffd23f', k: 3, life: 0.8 }); for (const b of this.bullets) b.life = 0; return; }
    p.hp = 0; this.state = 'dying'; this.dyingT = 0; this.stopFire(); dropHold(this); this.slowmo(0.25, 1.2); this.audio.play('roar_' + this.cfg.kaiju, { r: 0.72, wet: 0.5 }); this.audio.music(null); this.fx.kick(0.8);
  }

  // ------------------------------------------------------------------ progression
  gainXp(v) {
    this.stXp += v; if (this.cfg.mode !== 'free' || true) this.xp += v * this.S.xp;
    while (this.xp >= this.need) { this.xp -= this.need; this.lvl++; this.need = this.needFor(this.lvl); this.queue++; this.recalc(); }
  }
  options(n, rare) {
    const o = []; for (const id in this.w) { const w = this.w[id], d = WEAPONS[id]; if (w.lv >= MAXLV && !w.evo && this.ps[d.evo]) o.push({ kind: 'evo', id, weight: 1e6 }); }
    const ws = Object.keys(this.w).filter((k) => k !== 'claw').length, pn = Object.keys(this.ps).length; const pool = [];
    for (const id in WEAPONS) { const w = this.w[id]; if (w) { if (w.lv < MAXLV) pool.push({ kind: 'weapon', id, lv: w.lv + 1, weight: 1.5 }); } else if (ws < SLOTS) pool.push({ kind: 'weapon', id, lv: 1, weight: this.lvl < 8 ? 1.4 : 0.8 }); }
    for (const id in PASSIVES) { const l = this.ps[id] || 0; const wants = Object.keys(this.w).some((k) => WEAPONS[k].evo === id); if (l ? l < MAXLV : pn < SLOTS) pool.push({ kind: 'passive', id, lv: l + 1, weight: l ? 1 : wants ? 1.3 : 0.55 }); }
    while (o.length < n && pool.length) { let t = pool.reduce((a, b) => a + b.weight, 0) * this.rng(), i = 0; while (i < pool.length - 1 && (t -= pool[i].weight) > 0) i++; o.push(pool.splice(i, 1)[0]); }
    while (o.length < n) { const k = ['meal', 'dna', 'surge'][o.length % 3]; o.push({ kind: 'bonus', id: k }); } for (const q of o) q.rare = rare; return o.slice(0, n);
  }
  apply(o) {
    const up = o.rare ? 2 : 1; if (o.kind === 'weapon') { const w = (this.w[o.id] ||= { lv: 0 }); w.lv = Math.min(MAXLV, w.lv + up); this.kj.mutate(o.id, w.lv); } else if (o.kind === 'passive') { this.ps[o.id] = Math.min(MAXLV, (this.ps[o.id] || 0) + up); this.recalc(); }
    else if (o.kind === 'evo') { this.w[o.id].evo = true; this.kj.mutate(o.id, 8); this.r.evos++; this.ach('evo1'); if (this.r.evos >= 3) this.ach('evo3'); this.evolveFx(WEAPONS[o.id].c); this.ui.callout(L(WEAPONS[o.id].evoName) + '!', 6); this.news(NEWS.evo); } else if (o.id === 'meal') this.heal(this.S.hp * 0.4); else if (o.id === 'dna') this.r.dna += 15; else this.p.breath = 100;
    const p = this.p; this.fx.ring(p.x, p.z, p.h * 2.2, { c: '#8fffc0', k: 2.4, life: 0.6 }); this.hitArea(p.x, p.z, p.h * 1.7, 20 * this.S.dmg, { kb: 14, sm: 0.5 }); this.kj.st.sqV += 7; p.inv = Math.max(p.inv, 0.8);
  }
  evolveFx(c) { const p = this.p; this.audio.play('evolve'); this.fx.kick(0.6); this.slowmo(0.3, 0.7); this.R.fx.flash.set(c); this.R.fx.flashA = this.save.set.flash ? 0.15 : 0.8; for (let i = 0; i < 40; i++) { const a = rand(TAU), v = rand(4, 14); this.parts.emit({ t: PT.sparkle, x: p.x, y: p.h * 0.5, z: p.z, vx: Math.cos(a) * v, vy: rand(2, 12), vz: Math.sin(a) * v, g: 8, drag: 1, s0: rand(0.6, 1.3), s1: 0, life: rand(0.7, 1.4), c, k: 3, add: 1, vr: 4 }); } this.fx.ring(p.x, p.z, p.h * 4, { c, k: 3.5, life: 0.9 }); this.kj.st.roar = 1.6; }
  openLevel(rare) { this.state = 'levelup'; this.stopFire(); this.audio.play(rare ? 'evolve' : 'level', { v: 0.8 }); this.audio.muffle(true); const show = () => this.ui.levelup(this.options(3 + (this.rng() < 0.12 * this.S.luck ? 1 : 0), rare), { rare, rerolls: this.rerolls, pick: (o) => { this.apply(o); this.closeLevel(); }, reroll: () => { if (this.rerolls > 0) { this.rerolls--; show(); } }, skip: () => { this.heal(this.S.hp * 0.15); this.closeLevel(); } }); show(); }
  closeLevel() { this.audio.muffle(false); this.state = 'play'; this.p.inv = Math.max(this.p.inv, 0.8); }

  // ------------------------------------------------------------------ player
  step(s) { const p = this.p; if (p.air || !this.p) return; const big = p.h > 3; const a = p.yaw, k = (s ? 1 : -1) * p.h * 0.14, x = p.x + Math.cos(a) * k, z = p.z - Math.sin(a) * k; if (this.state === 'play' || this.state === 'title') { this.audio.play('step', { v: 0.25 + p.h * 0.05, r: 1.35 - p.h * 0.07, gap: 0.08 }); this.fx.dust(x, z, 0.25 + p.h * 0.1, 3); if (big) { this.fx.kick(0.012 * p.h); this.fx.decal(D.crack, x, z, p.h * 0.42, { life: 5, a: 0.55 }); } if (this.w?.magma) this.magmaStep = { x, z }; if (this.env.coast.inside(x, z) < 2) this.splash(x, z, p.h * 0.2); } }
  splash(x, z, s) { for (let i = 0; i < 7; i++) { const a = rand(TAU); this.parts.emit({ t: PT.glow, x, y: 0, z, vx: Math.cos(a) * 3 * s * 2, vy: rand(4, 9) * Math.sqrt(s), vz: Math.sin(a) * 3 * s * 2, g: 16, s0: s * 1.2, s1: s * 0.5, life: 0.6, c: '#dff8ff', a: 0.9 }); } }
  aimPoint() { if (this.input.device !== 'kb') return null; ndc.set((this.input.mouse.x / innerWidth) * 2 - 1, -(this.input.mouse.y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, this.cam); const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -0.01) return null; const t = (this.p.h * 0.3 - o.y) / d.y; return V.set(o.x + d.x * t, 0, o.z + d.z * t); }
  nearestEnemy(R, skip) { let b = null, bd = R; for (const e of this.enemies) { if (e.dead || e.type === 'civ' || e === skip || e.inv > 0) continue; const d = hyp(e.x - this.p.x, e.z - this.p.z) - e.r; if (d < bd) { bd = d; b = e; } } return b; }
  stopFire() { if (this.p?.firing) { this.p.firing = false; this.audio.loop(false); } }
  updatePlayer(dt) {
    const p = this.p, S = this.S, I = this.bot ? this.bot.input : this.input, st = this.kj.st, h = p.h;
    p.inv = Math.max(0, p.inv - dt); p.dashCd -= dt; p.slamCd -= dt; if (S.regen) this.heal(S.regen * dt);
    const gt = clamp(this.stXp / this.goal), fv = this.fever > 0, th = lerp(H0, H1, gt ** 0.85) * (fv ? GIANT : 1); this.giant = damp(this.giant, fv ? GIANT : 1, 4, dt); if (th < p.h - 0.01) p.h = damp(p.h, th, 3, dt); else if (fv) p.h = damp(p.h, th, 5, dt); else if (th > p.h + 0.001) { const o = Math.floor(p.h * 1.5); p.h = damp(p.h, th, 2.5, dt); if (Math.floor(p.h * 1.5) > o) { st.sqV += 5; this.num(p.x, p.h * 1.2, p.z, L(T.grow), '#8fffb0', 1.3, 1); this.audio.note('level', -5, 0.3); } }
    // aim
    let aim = null; if (this.bot) aim = I.aim; else if (I.aim !== null) aim = I.aim; else if (I.device === 'kb') { const a = this.aimPoint(); if (a) aim = Math.atan2(a.x - p.x, a.z - p.z); } if (aim === null) { const e = this.boss && !this.boss.dead ? this.boss : this.nearestEnemy(h * 5); aim = e ? Math.atan2(e.x - p.x, e.z - p.z) : p.yaw; }
    p.aim = dampA(p.aim, aim, p.firing ? 7 : 16, dt);
    // breath
    const want = (I.breath || this.sn.chili > 0) && p.hp > 0 && !(this.fever > 0 && this.cfg.kaiju === 'bolder'); if (!p.firing && want && p.breath >= 25 && !p.air) { p.firing = true; p.fireT = 0; this.audio.play('charge', { r: 2.6, v: 0.7 }); if (Math.random() < 0.2) this.news(NEWS.breath); } if (p.firing && (!want || p.breath <= 0) && p.fireT > 0.5) this.stopFire();
    if (p.firing) { p.fireT += dt; if (p.fireT > 0.28) { p.breath = Math.max(0, p.breath - dt * 30); this.fireBreath(dt); } }
    st.charge = damp(st.charge, p.firing ? 1.3 : p.breath >= 99 ? 0.55 : 0, 10, dt); st.breath = damp(st.breath, p.firing && p.fireT > 0.2 ? 1 : 0, 16, dt);
    // locomotion
    let sp = (5.2 + h * 1.5) * S.sp * (p.firing ? (fv || this.sn.chili > 0 ? 0.95 : 0.4) : 1) * (this.tarpit > 0 ? 0.6 : 1); const mv = Math.hypot(I.mx, I.mz); let tx = I.mx * sp, tz = I.mz * sp;
    if (I.dash && p.dashCd <= 0 && !p.firing) { p.dashT = 0.34; p.dashCd = 1.9 * S.cdr; const a = mv > 0.1 ? Math.atan2(I.mx, I.mz) : p.yaw; p.dx = Math.sin(a); p.dz = Math.cos(a); p.yaw = a; this.audio.play('swipe', { r: 0.55, v: 1 }); this.audio.play('roar_' + this.cfg.kaiju, { r: 1.5, v: 0.35, gap: 1 }); this.fx.dust(p.x, p.z, h * 0.5, 8); st.sqV -= 4; }
    if (p.dashT > 0) { p.dashT -= dt; const v = (11 + h * 4.6) * Math.sqrt(S.sp); p.vx = p.dx * v; p.vz = p.dz * v; if (p.dashT <= 0) { p.vx *= 0.4; p.vz *= 0.4; } this.parts.emit({ t: PT.glow, x: p.x, y: h * 0.45, z: p.z, s0: h * 0.8, s1: h * 0.2, life: 0.25, c: this.kj.pal.breath, k: 0.8, add: 1 }); this.fx.seg(p.x - p.dx * h, h * rand(0.15, 0.85), p.z - p.dz * h, p.x - p.dx * h * 2.6, h * rand(0.15, 0.85), p.z - p.dz * h * 2.6, 0.06 * h, '#ffffff', 0.14, 1.2, 0); } else { const k = p.air ? 3 : 11; p.vx = damp(p.vx, tx, k, dt); p.vz = damp(p.vz, tz, k, dt); }
    updateExtras(this, dt, I);
    st.dash = damp(st.dash, p.dashT > 0 ? 1 : 0, 18, dt);
    // leap & slam
    const jel = this.sn.jelly > 0; if ((I.slam || jel) && p.slamCd <= 0 && !p.air && !p.firing) { p.air = true; const ap = (h * 0.55 + 1.6) * (jel ? 1.35 : 1), tt = 0.62; p.g = (8 * ap) / (tt * tt); p.vy = (p.g * tt) / 2; p.slamCd = jel ? 0.1 : 1.15 * S.cdr + 0.62; if (jel) this.audio.play('boing', { r: 1.25 - h * 0.05 }); st.sqV += jel ? 11 : 7; this.audio.play('swipe', { r: 0.7 }); this.fx.dust(p.x, p.z, h * 0.4, 6); if (mv > 0.1 && p.dashT <= 0) { p.vx = I.mx * sp * 1.35; p.vz = I.mz * sp * 1.35; } }
    if (p.air) { p.vy -= p.g * (p.vy < 0 ? 1.35 : 1) * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = 0; p.air = false; p.vy = 0; this.slam(); } } st.air = damp(st.air, p.air ? 1 : 0, 20, dt);
    p.x += p.vx * dt; p.z += p.vz * dt; const edge = this.env.coast.inside(p.x, p.z); if (edge < -1) { const a = Math.atan2(p.z, p.x), R = this.env.coast.at(p.x, p.z) + 1; p.x = Math.cos(a) * R; p.z = Math.sin(a) * R; }
    this.collide(dt);
    // facing
    const v = hyp(p.vx, p.vz); const face = p.firing ? p.aim : p.atkFace > 0 ? p.atkYaw : mv > 0.1 ? Math.atan2(p.vx, p.vz) : p.yaw; p.atkFace = (p.atkFace || 0) - dt; const oy = p.yaw; p.yaw = dampA(p.yaw, face, p.firing ? 14 : 12, dt); st.lean = damp(st.lean, clamp(wrapA(oy - p.yaw) / dt * 0.06, -0.5, 0.5), 8, dt); st.look = damp(st.look, clamp(wrapA(p.aim - p.yaw), -1, 1) * 0.6, 8, dt);
    st.atk = Math.max(0, st.atk - dt * 4.2); st.roar = Math.max(0, st.roar - dt * 1.5); st.chew = Math.max(0, st.chew - dt * 2.2);
    // group transform
    const g = this.kj.group; g.position.set(p.x, p.y + Math.min(0, edge * 0.12) - (edge < 0 ? 0.3 : 0) + 0.08, p.z); g.rotation.order = 'YXZ'; g.rotation.set(0, p.yaw, 0); if (this.roll) { const q = this.roll, c = h * 0.42; g.rotation.x = q; g.position.x -= Math.sin(p.yaw) * Math.sin(q) * c; g.position.y += c - Math.cos(q) * c; g.position.z -= Math.cos(p.yaw) * Math.sin(q) * c; } g.scale.setScalar(h); this.kj.update(dt, p.air ? 0.3 : v / h, p.yaw);
    if (p.inv > 0.4 && Math.floor(this.r.time * 20) % 2 && p.inv < 2.9 && this.state === 'play' && this.stT > 2) st.hit = Math.max(st.hit, 0.25), this.kj.mat.userData.u.uHitC.value.set('#ffffff');
  }
  collide(dt) {
    const p = this.p, h = p.h, pr = h * 0.25; p.contact -= dt; const tick = p.contact <= 0; if (tick) p.contact = 0.085; const sp = hyp(p.vx, p.vz), moving = sp > 1.5; const list = []; this.world.query(p.x, p.z, pr + (p.dashT > 0 ? h * 0.18 : 0), (s, d) => list.push([s, d])); let hit = 0;
    const base = 13 * (1 + (this.w.claw.lv - 1) * 0.3) * this.S.dmg * (h / H0) ** 1.15;
    for (const [s] of list) {
      if (!s.live) continue; const top = this.world.topOf(s); if (p.y > top) continue;
      if (s.type === 'prop' && (s.def.h < h * 0.62 || s.def.hp <= 3)) { if (s.def.h < h * 0.42 && s.def.r < h * 0.3 && !s.def.boom) this.swallowProp(s); else this.world.damage(s, 1e6, 0, h, 'p'); continue; }
      if (tick && (moving || p.air || p.dashT > 0)) { this.world.damage(s, base * (this.fever > 0 ? 5 : 1) * (p.dashT > 0 ? 2.4 : p.air ? 1.5 : 0.5), p.y, p.y + h * 0.92, 'p'); hit = 1; }
      if (s.live && p.dashT <= 0 && !p.air && !this.fever) { // push out of whatever still stands
        if (s.hx) { const dx = p.x - s.x, dz = p.z - s.z, ox = s.hx + pr - Math.abs(dx), oz = s.hz + pr - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) p.x += Math.sign(dx) * ox * 0.6; else p.z += Math.sign(dz) * oz * 0.6; } } else { const dx = p.x - s.x, dz = p.z - s.z, l = hyp(dx, dz) || 1, o = s.r + pr - l; if (o > 0) { p.x += (dx / l) * o * 0.6; p.z += (dz / l) * o * 0.6; } }
      }
    }
    if (hit) { this.kj.st.chew = Math.max(this.kj.st.chew, 0.35); this.audio.play('crunch', { v: 0.35, r: 1.1 - h * 0.05, gap: 0.09 }); }
  }
  swallowProp(s) { this.world.removeSolid(s); const it = s.item; this.credit(s.x, 0.6, s.z, s.def.xp, 'p'); if (s.def.food) this.heal(2); this.eat(it); }
  eat(it) { this.r.eaten++; if (this.r.eaten === 200) this.ach('eat200'); this.eats.push({ it, x: it.x, y: it.y, z: it.z, s: it.sx, t: 0 }); this.kj.st.chew = 0.9; this.audio.play('eat', { v: 0.5, r: 1.3 - this.p.h * 0.05, gap: 0.06 }); }
  mouth(f = 0.3) { const p = this.p; return V2.set(p.x + Math.sin(p.yaw) * p.h * f, p.y + p.h * 0.76, p.z + Math.cos(p.yaw) * p.h * f); }
  slam() {
    const p = this.p, h = p.h, jel = this.sn.jelly > 0 ? 1.7 : 1, R = (h * 1.15 + 1.2) * (jel > 1 ? 1.2 : 1) * this.S.slam * (0.6 + this.S.area * 0.4), dmg = 34 * jel * this.S.dmg * this.S.slam * (h / H0) ** 0.7; this.slamCount = 0; this.fx.hitstop(0.05); this.fx.kick(0.28 + h * 0.05); this.kj.st.sqV -= 11;
    this.fx.ring(p.x, p.z, R * 1.15, { c: '#fff1c8', k: 2, life: 0.4 }); this.fx.ring(p.x, p.z, R * 0.8, { c: '#ffb85a', k: 2.4, life: 0.3, v: 0.25 }); this.fx.decal(D.crack, p.x, p.z, R * 2, { life: 7, a: 0.95 }); this.fx.dust(p.x, p.z, R * 0.42, 14); this.world.spawnDebris(p.x, 0.5, p.z, [0.45, 0.4, 0.36], 5, 7, 0.6); this.audio.play('slam', { v: 1, r: 1.25 - h * 0.05 }); this.input.rumble(0.9, 0.5, 180); this.R.fx.shock = Math.max(this.R.fx.shock, 0.5);
    this.hitArea(p.x, p.z, R, dmg, { kb: 13, sm: 1.25, ground: 1, src: 'slam', src2: 'p' }); this.after(0.25, () => { if (this.slamCount >= 3) { this.ach('slam5'); this.news(NEWS.slam); } });
  }
  fireBreath(dt) {
    const p = this.p, h = p.h, m = this.mouth(0.34).clone(), a = p.aim, len = (h * 5.6 + 5) * (0.7 + this.S.area * 0.3), w = h * 0.17, pitch = Math.atan2(m.y - h * 0.12, len), pal = this.kj.pal; this.audio.loop(true); this.fx.beam(0, m.x, m.y, m.z, a, pitch, len, w * (1 + 0.08 * Math.sin(this.r.time * 50)), pal.breath, pal.breath2); this.fx.kick(dt * 1.9); this.R.fx.shock = Math.max(this.R.fx.shock, 0.25); this.input.rumble(0.35, 0.5, 60);
    const dx = Math.sin(a), dz = Math.cos(a); this.parts.emit({ t: PT.glow, x: m.x, y: m.y, z: m.z, s0: w * 6, s1: w * 3, life: 0.07, c: pal.breath, k: 2.5, add: 1, must: 1 }); this.light.position.set(m.x + dx * len * 0.4, h * 0.9, m.z + dz * len * 0.4); this.light.color.set(pal.breath); this.light.intensity = 90 * h; this.light.distance = len * 1.4;
    for (let i = 0; i < 3; i++) { const t = rand(0.15, 1), x = m.x + dx * len * t, z = m.z + dz * len * t, y = lerp(m.y, h * 0.12, t); this.parts.emit({ t: PT.fire, x, y, z, vx: rand(-4, 4), vy: rand(1, 6), vz: rand(-4, 4), s0: w * 2.4, s1: w * 0.5, life: rand(0.2, 0.5), c: pal.breath, c2: pal.breath2, k: 3, add: 1 }); }
    p.beamT = (p.beamT || 0) - dt; if (p.beamT > 0) return; p.beamT = 0.08; const dmg = 11 * this.S.dmg * this.S.breath * (1 + this.lvl * 0.035); const hitS = new Set(); const n = Math.ceil(len / (w * 2.2));
    for (let i = 1; i <= n; i++) { const t = (i / n) * len, x = m.x + dx * t, z = m.z + dz * t; this.world.query(x, z, w * 1.5, (s) => hitS.add(s)); if (Math.random() < 0.12) this.fx.decal(D.scorch, x, z, w * 6, { life: 6, a: 0.8 }); }
    for (const s of hitS) this.world.damage(s, dmg * 1.5, 0, h * 0.95, 'b');
    for (const e of [...this.enemies]) { const ex = e.x - m.x, ez = e.z - m.z, al = ex * dx + ez * dz, pe = Math.abs(ex * dz - ez * dx); if (al > -e.r && al < len + e.r && pe < w * 1.7 + e.r) this.hitEnemy(e, dmg, { tick: 1, src: 'breath', slow: this.cfg.kaiju === 'lotl' ? 1 : 0 }); }
    for (const b of this.bullets) { const ex = b.x - m.x, ez = b.z - m.z, al = ex * dx + ez * dz; if (al > 0 && al < len && Math.abs(ex * dz - ez * dx) < w * 2) b.life = 0; }
    const ex = m.x + dx * len, ez = m.z + dz * len; this.fx.boom(ex, h * 0.2, ez, w * 2.2, { c: pal.breath, c2: pal.breath2, air: 1 });
  }

  // ------------------------------------------------------------------ main update
  update(real) {
    const fx = this.fx, rf = this.R.fx; rf.hurt = damp(rf.hurt, this.p && this.state === 'play' && this.p.hp < this.S.hp * 0.25 ? 0.3 + 0.12 * Math.sin(U.uTime.value * 6) : 0, 4, real); rf.flashA = Math.max(0, rf.flashA - real * 2.2); rf.shock = damp(rf.shock, 0, 6, real); this.light.intensity = damp(this.light.intensity, 0, 10, real);
    let k = 1; if (fx.stop > 0) { fx.stop -= real; k = 0.06; } else if (fx.slow > 0) { fx.slow -= real; k = fx.slowK; } if (['levelup', 'paused', 'result', 'chest'].includes(this.state)) k = 0; let dt = real * k;
    if (this.state === 'title') { this.titleUpdate(real); return; } if (!this.p) return;
    if (this.state === 'intro') { this.introT += real; this.updateIdle(real, 1); if (this.introT >= this.introDur) { this.state = 'play'; this.ui.stageStart(); } this.camera(real); this.finish(real); return; }
    if (this.state === 'bossintro') { this.bossT += real; this.boss.introUpdate?.(real, this.bossT); this.updateIdle(real, 0); this.finish(real); this.camera(real); if (this.bossT > (this.cfg.skipIntro ? 0.02 : 3.1)) { this.state = 'play'; this.p.inv = 1; this.ui.bossStart(); } return; }
    if (k > 0) { let n = Math.ceil(dt / 0.02); n = Math.min(n, 4); const s = Math.min(dt / n, 0.03); for (let i = 0; i < n; i++) this.sim(s); }
    this.camera(real); this.finish(dt, real);
  }
  updateIdle(dt) { const p = this.p, g = this.kj.group; g.position.set(p.x, 0.08, p.z); g.scale.setScalar(p.h); g.rotation.y = p.yaw; this.kj.st.roar = this.state === 'intro' && this.introT > 1.7 && this.introT < 2.7 ? 1 : Math.max(0, this.kj.st.roar - dt * 2); if (this.state === 'intro' && this.introT > 1.7 && !this.roared) { this.roared = true; this.audio.play('roar_' + this.cfg.kaiju, { v: 0.9, wet: 0.4 }); } this.kj.update(dt, 0, p.yaw); this.world.update(dt); for (const e of this.enemies) if (!e.boss && e.idle) e.idle(dt); }
  sim(dt) {
    this.roared = false; this.r.time += dt; this.stT += dt; this.tarpit = Math.max(0, (this.tarpit || 0) - dt);
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; if ((t.t -= dt) <= 0) { this.timers.splice(i, 1); t.f(); } }
    if (this.state === 'dying') { this.dyingT += dt; const g = this.kj.group; this.kj.st.roar = Math.max(0, 1 - this.dyingT * 1.4); g.rotation.z = smooth(0.25, 0.9, this.dyingT) * 1.45; if (this.dyingT > 0.85 && !this.fell) { this.fell = true; this.fx.dust(this.p.x, this.p.z, this.p.h * 0.7, 14); this.audio.play('slam'); this.fx.kick(0.7); } this.kj.update(dt, 0, this.p.yaw); this.world.update(dt); updateEnemies(this, dt); this.updateShots(dt); if (this.dyingT > 2.2) { this.fell = false; this.endRun(false); } return; }
    if (this.bot) this.bot.think(this, dt);
    if (this.combo > 0 && (this.comboT -= dt) <= 0) { this.combo = 0; this.comboI = 0; }
    this.updatePlayer(dt); if (this.state !== 'play') return; updateWeapons(this, dt); director(this, dt); updateEnemies(this, dt); this.updateShots(dt); this.updateOrbs(dt); this.world.update(dt); this.ambient(dt);
    if (this.boss && !this.boss.dead) this.boss.update(dt * (this.sn.ice > 0 ? 0.4 : 1));
    if (this.state !== 'play') return; // a capsule opened this step: the boss waits until it is closed
    this.audio.intensity = this.fever > 0 ? 1 : clamp(0.15 + this.stXp / this.goal * 0.5 + Math.min(0.4, this.combo / 200) + (this.boss ? 0.4 : 0));
    if (this.stageClearT > 0) { if ((this.stageClearT -= dt) <= 0) this.stageEnd(); return; }
    if (this.queue > 0 && !this.fever && !this.p.air && !this.p.firing && this.state === 'play') { this.queue--; this.openLevel(); return; }
    if (!this.boss && !this.bossDone && !this.fever && (this.stXp >= this.goal || (this.stT > 330 && this.cfg.mode !== 'free') || (this.stT > 20 && this.world.nLive() < 14)) && !this.p.air && !this.p.firing) { if (this.cfg.mode === 'free') { this.bossDone = true; this.stageClearT = 2; this.ui.banner(L(T.stageClear), L(T.next)); } else this.summonBoss(); }
  }
  ambient(dt) { const th = this.th, p = this.p; if (th.petals && (this.petT -= dt) < 0) { this.petT = 0.06; const R = 12 + p.h * 3; this.parts.emit({ t: PT.petal, x: p.x + rand(-R, R), y: rand(4, 7 + p.h * 1.6), z: p.z + rand(-R, R), vx: rand(0.5, 2), vy: -rand(0.5, 1.2), vz: rand(-0.6, 0.6), s0: 0.2, s1: 0.17, life: 4, c: th.petals, vr: rand(-4, 4), hold: 0.8, fin: 0.1 }); } }
  summonBoss() {
    const p = this.p; this.boss = createBoss(this, this.r.stage); this.state = 'bossintro'; this.bossT = 0; this.stopFire(); this.ui.bossIntro(L(BOSS_TXT[this.r.stage][0]), L(BOSS_TXT[this.r.stage][1])); this.news(NEWS.boss); this.audio.music('boss'); this.audio.play('siren'); this.after(0.4, () => {}); this.audio.play(this.r.stage === 3 ? 'roar_mecha' : 'roar_boss', { wet: 0.6 }); for (const e of this.enemies) if (!e.boss && e.type !== 'civ') e.hp *= 0.5;
  }
  bossDead(b) {
    const i = this.r.stage; this.bossDone = true; if (this.cfg.mode !== 'free') { this.ach('boss' + (i + 1)); if (!b.hitPlayer) this.ach('nohit'); } this.slowmo(0.18, 1.5); this.fx.kick(1.2); this.audio.music(null); this.audio.play('boom', { v: 1, r: 0.6 }); this.R.fx.flash.set('#fff2d0'); this.R.fx.flashA = this.save.set.flash ? 0.15 : 0.9; this.ui.bossEnd();
    for (let k = 0; k < 9; k++) this.after(0.08 + k * 0.13, () => { this.fx.boom(b.x + rand(-3, 3), rand(1, b.h), b.z + rand(-3, 3), rand(2.5, 4.5)); this.audio.play('boom', { v: 0.7, r: rand(0.7, 1.1) }); this.fx.kick(0.25); }); for (let k = 0; k < 26; k++) this.orb(b.x + rand(-3, 3), rand(1, b.h), b.z + rand(-3, 3), 8 + i * 5, true);
    for (const e of [...this.enemies]) if (!e.boss && e.type !== 'civ') this.after(rand(0.1, 1.2), () => killUnit(this, e, {})); for (const q of this.bullets) q.life = 0; this.heal(this.S.hp * 0.5); this.dropDna(b.x, b.z, 25 + i * 20); this.p.breath = 100; this.stageClearT = 4.4; if (i < 3 || this.cfg.mode === 'endless') startFeast(this); this.after(1.8, () => this.ui.banner(L(T.stageClear), L(STAGE_TXT[i][0])));
  }
  stageEnd() {
    const i = this.r.stage; this.orbs.forEach((o) => this.gainXp(o.v)); if (i === 3 && this.cfg.mode !== 'free' && this.cfg.mode !== 'endless') { this.endRun(true); return; }
    this.state = 'evolving'; this.evolveFx(this.kj.pal.breath); this.ui.fade(() => { let n = i + 1; if (n > 3) { n = 0; this.r.loop++; } this.beginStage(n); });
  }
  endRun(win) {
    this.state = 'result'; this.stopFire(); const r = this.r, s = this.save, m = this.cfg.mode; r.win = win; const stage = r.stage + r.loop * 4; const bonus = m === 'free' ? 0 : Math.round((stage * 30 + this.stXp / this.goal * 25 + r.kills * 0.08 + r.buildings * 0.25 + (win ? 120 : 0)) * this.dg.dna * this.S.luck); r.dnaTotal = m === 'free' ? 0 : r.dna + bonus; r.metres = this.metres; r.lvl = this.lvl;
    if (!this.cfg.bot) { s.dna += r.dnaTotal; s.total += r.dnaTotal; s.kills += r.kills; if (s.kills >= 2000) this.ach('kills2000'); const key = m === 'daily' ? 'daily' + this.cfg.seed : m; const b = (s.best[key] ||= { money: 0, time: 0 }); r.record = r.money > b.money; if (r.record) b.money = r.money; b.time = Math.max(b.time, r.time); if (r.money >= 1e10) this.ach('money'); if (m === 'endless' && r.time >= 600) this.ach('endless10'); if (win && m === 'story') { s.cleared++; if (!s.owned.nova) { s.owned.nova = 1; r.unlocked = 'nova'; } s.dangerMax = Math.max(s.dangerMax, Math.min(5, this.cfg.danger + 1)); if (this.cfg.danger >= 3) this.ach('danger3'); if (this.cfg.danger >= 5) this.ach('danger5'); } writeSave(); }
    this.audio.music(win ? 'title' : null); this.ui.results(r, win); this.onEnd?.(r, win);
  }
  continueEndless() { this.cfg.mode = 'endless'; this.r.loop++; this.r.dna = 0; this.beginStage(0); }

  // ------------------------------------------------------------------ orbs, pickups, projectiles
  updateOrbs(dt) {
    const p = this.p, mag = (p.h * 1.5 + 2.2) * this.S.magnet, clr = this.stageClearT > 0; this.chain = Math.max(0, (this.chain || 0) - dt * 9);
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i], it = o.it; o.t += dt; const dx = p.x - it.x, dz = p.z - it.z, d = hyp(dx, dz); if (o.t > 0.45 && (d < mag || clr || o.sp)) { o.sp = Math.min(1, o.sp + dt * 3.2); const v = (6 + o.sp * 46) * dt, ty = p.y + p.h * 0.5 - it.y, l = Math.hypot(dx, ty, dz) || 1; it.x += (dx / l) * v; it.y += (ty / l) * v; it.z += (dz / l) * v; if (l < p.h * 0.3 + 0.5) { this.gainXp(o.v); this.chain = Math.min(24, this.chain + 1); this.audio.note('gem', [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, this.chain / 2.2 | 0)], 0.13); this.pools.kill(it); this.orbs[i] = this.orbs[this.orbs.length - 1]; this.orbs.pop(); continue; } }
      else { if (it.y > 0.45 || o.vy > 0) { o.vy -= 20 * dt; it.y += o.vy * dt; it.x += o.vx * dt; it.z += o.vz * dt; if (it.y < 0.45) { it.y = 0.45; o.vy = o.vy < -3 ? -o.vy * 0.4 : 0; o.vx *= 0.5; o.vz *= 0.5; } } else it.y = 0.45 + Math.sin(o.t * 4) * 0.06; }
      it.ry += dt * 4; it.dirty = true;
    }
    for (let i = this.eats.length - 1; i >= 0; i--) { const e = this.eats[i], it = e.it; e.t += dt * (e.k || 5.5); const m = this.mouth(0.25), t = e.t; if (t >= 1) { this.pools.kill(it); this.eats.splice(i, 1); continue; } it.x = lerp(e.x, m.x, t); it.y = lerp(e.y, m.y, t) + Math.sin(t * Math.PI) * p.h * 0.25; it.z = lerp(e.z, m.z, t); const s = e.s * (1 - t * 0.75); it.sx = it.sy = it.sz = s; it.rx += dt * 9; it.dirty = true; }
    for (let i = this.picks.length - 1; i >= 0; i--) { const q = this.picks[i], it = q.it; q.t += dt; it.y = (q.kind === 'chest' ? 0.3 : 1.2) + Math.abs(Math.sin(q.t * 3)) * 0.35; it.ry += dt * 2; const s = (q.kind === 'chest' ? 1.3 : q.kind[1] === '_' ? 2 : 1.2) * (0.8 + p.h * 0.12); it.sx = it.sy = it.sz = s; it.dirty = true; if (Math.random() < dt * 6) this.parts.emit({ t: PT.sparkle, x: q.x + rand(-1, 1), y: rand(0.5, 2.5), z: q.z + rand(-1, 1), vy: 1.5, s0: 0.5, s1: 0, life: 0.7, c: q.kind === 'heart' ? '#ff8fb0' : '#ffe27a', k: 2, add: 1 }); if (hyp(p.x - q.x, p.z - q.z) < p.h * 0.45 + 0.9) { this.pools.kill(it); this.picks.splice(i, 1); if (q.kind === 'heart') { this.heal(this.S.hp * 0.25); this.audio.play('buy'); } else if (q.kind === 'magnet') { for (const o of this.orbs) o.sp = 0.5; this.audio.play('buy'); } else if (q.kind[1] === '_') eatSnack(this, q.kind.slice(2)); else { this.dropDna(p.x, p.z, 8); this.openLevel(true); } } }
  }
  shoot(o) { // enemy projectile
    const n = o.kind === 'm' ? 'missile' : 'bullet', s = o.s || (o.kind === 'm' ? 1.2 : 0.5); const it = this.pools.add(n, { x: o.x, y: o.y, z: o.z, ry: Math.atan2(o.vx, o.vz), sx: s, sy: s, sz: s, r: o.c?.[0] ?? 1, g: o.c?.[1] ?? 0.16, b: o.c?.[2] ?? 0.14 }); this.bullets.push({ vy: 0, life: 5, r: s * 0.45, dmg: 5, ...o, it });
  }
  updateShots(dt) {
    const p = this.p;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i], it = b.it; b.life -= dt; let boom = false;
      if (b.kind === 'm') { const a = Math.atan2(b.vx, b.vz), sp = Math.min(b.max || 13, hyp(b.vx, b.vz) + dt * 9), d = hyp(p.x - b.x, p.z - b.z); let na = a; if (d > 2) { const w = Math.atan2(p.x - b.x, p.z - b.z); na = a + clamp(wrapA(w - a), -b.turn * dt, b.turn * dt); } b.vx = Math.sin(na) * sp; b.vz = Math.cos(na) * sp; b.y = damp(b.y, p.h * 0.45 + 0.3, 1.6, dt); it.ry = na; if (Math.random() < dt * 40) this.parts.emit({ t: 0, x: b.x, y: b.y, z: b.z, s0: 0.35, s1: 0.9, life: 0.5, c: '#dcd6e0', a: 0.6 }); if (b.life <= 0) boom = true; }
      if (b.g) b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; it.x = b.x; it.y = b.y; it.z = b.z; it.dirty = true;
      if (b.dmg > 0 && b.life > 0 && b.y > p.y - 0.3 && b.y < p.y + p.h && hyp(b.x - p.x, b.z - p.z) < p.h * 0.24 + b.r) { if (p.dashT <= 0) { this.hurt(b.dmg, b.x, b.z); this.fx.hit(b.x, b.y, b.z, 1, '#ff8a5a'); } boom = b.kind === 'm'; b.life = 0; }
      if (b.y < 0) b.life = 0;
      if (b.life <= 0) { if (boom) { this.fx.boom(b.x, b.y, b.z, 1.3); this.audio.play('boom', { v: 0.35 * this.vol(b.x, b.z), r: 1.5 }); } this.pools.kill(it); this.bullets[i] = this.bullets[this.bullets.length - 1]; this.bullets.pop(); }
    }
    for (let i = this.zones.length - 1; i >= 0; i--) { const q = this.zones[i]; q.life -= dt; q.t = (q.t || 0) - dt; if (q.t <= 0) { q.t = q.rate || 0.4; q.tick(q); } if (q.life <= 0) this.zones.splice(i, 1); }
  }

  // ------------------------------------------------------------------ camera
  camera(dt) {
    const c = this.cam, p = this.p, h = p.h / (1 + ((this.giant || 1) - 1) * 0.6); let d = h * 3.85 + 10.8, tx = p.x + p.vx * 0.22, tz = p.z + p.vz * 0.22 - h * 0.15, ty = h * 0.42 + p.y * 0.35, el = 0.72, az = 0;
    if (this.boss && !this.boss.dead && this.state === 'play') { const b = this.boss, q = clamp(hyp(b.x - p.x, b.z - p.z) / 40); d *= 1.14 + q * 0.14; tx = lerp(tx, b.x, 0.22 * (1 - q * 0.5)); tz = lerp(tz, b.z, 0.22 * (1 - q * 0.5)); }
    if (this.state === 'intro') { const t = smooth(0, 1, this.introT / this.introDur); d = lerp(7.5, d, smooth(0.35, 1, t)); el = lerp(0.2, el, smooth(0.35, 1, t)); az = lerp(p.yaw + 0.55, 0, smooth(0.3, 1, t)); az = Math.atan2(Math.sin(az), Math.cos(az)); tx = p.x; tz = p.z; ty = h * 0.55; }
    if (this.state === 'bossintro') { const b = this.boss, t = smooth(0.1, 0.9, this.bossT), o = 1 - smooth(2.5, 3.1, this.bossT), k = t * o; tx = lerp(tx, b.x, k); tz = lerp(tz, b.z, k); ty = lerp(ty, b.h * 0.55, k); d = lerp(d, b.h * 2.1 + 8, k); el = lerp(el, 0.34, k); az = wrapA(b.yaw + 0.5) * k; }
    if (this.state === 'dying' || (this.state === 'result' && !this.r.win)) { d *= 0.62; el = 0.5; } if (this.state === 'evolving') { d *= 0.6; el = 0.4; az = 0.5; } if (this.state === 'result' && this.r.win) { d *= 0.75; el = 0.32; az = U.uTime.value * 0.12; }
    if (innerWidth < innerHeight) d *= 1.35;
    const snap = this.camSnap || ['intro', 'bossintro'].includes(this.state); const s = (this.cs ||= { d, x: tx, y: ty, z: tz, el, az }); if (snap) { if (this.camSnap || this.state === 'intro') Object.assign(s, { d, x: tx, y: ty, z: tz, el, az }); else { for (const [k, v] of Object.entries({ d, x: tx, y: ty, z: tz, el, az })) s[k] = damp(s[k], v, 9, dt); } this.camSnap = false; } else { s.d = damp(s.d, d, 2.6, dt); s.x = damp(s.x, tx, 7, dt); s.y = damp(s.y, ty, 6, dt); s.z = damp(s.z, tz, 7, dt); s.el = damp(s.el, el, 4, dt); s.az = damp(s.az, az, 4, dt); }
    const sh = this.fx.shake * this.fx.shake * this.save.set.shake * s.d * 0.035, t = U.uTime.value * 34; const ox = Math.sin(t * 1.13) * Math.cos(t * 0.71) * sh, oy = Math.sin(t * 0.97 + 2) * Math.cos(t * 1.31) * sh;
    const ce = Math.cos(s.el); c.position.set(s.x + Math.sin(s.az) * ce * s.d + ox, s.y + Math.sin(s.el) * s.d + oy, s.z + Math.cos(s.az) * ce * s.d); c.lookAt(s.x + ox * 0.6, s.y + oy * 0.6, s.z); c.updateMatrixWorld();
    this.camD = s.d; U.uCam.value.copy(c.position); U.uFocus.value.set(p.x, p.y + h * 0.5, p.z); U.uCut.value = h * 1.15; if (this.state === 'bossintro') { U.uFocus.value.set(this.boss.x, this.boss.h * 0.5, this.boss.z); U.uCut.value = this.boss.h; }
    V.set(s.x, 0, s.z); this.env.follow(V, s.d * 1.08, s.d); this.R.fx.dof = this.state === 'intro' ? 0.6 : 1;
  }
  titleUpdate(dt) {
    this.titleT += dt; const t = this.titleT, k = this.kj; if (!k) return; const h = 3.1; this.p ||= { x: 0, z: 0, y: 0, h, yaw: 0, vx: 0, vz: 0, hp: 1 }; const s = this.titleSpot; k.group.position.set(s.x, 0.08, s.z); k.group.scale.setScalar(h); k.group.rotation.y = 0.35 + Math.sin(t * 0.3) * 0.12; const cyc = t % 9; k.st.roar = cyc > 5 && cyc < 6.2 ? Math.sin(((cyc - 5) / 1.2) * Math.PI) : 0; k.st.charge = k.st.roar; k.update(dt, 0, k.group.rotation.y); this.world.update(dt); for (const e of this.enemies) e.idle?.(dt); this.p.x = s.x; this.p.z = s.z; this.ambientTitle(dt);
    const c = this.cam, wide = innerWidth / innerHeight > 1.2, q = this.titleZoom = damp(this.titleZoom ?? 0, this.ui.screen === 'kaiju' ? 1 : 0, 4, dt), off = wide ? lerp(-3.6, -2.2, q) : 0; const az = 0.2 + Math.sin(t * 0.13) * 0.1, D2 = lerp(wide ? 11 : 15, wide ? 8.6 : 13, q), ty = wide ? 2.1 : lerp(1.5, 0.4, q); V.set(s.x + Math.cos(az) * off, ty, s.z - Math.sin(az) * off); c.position.set(V.x + Math.sin(az) * D2, 2.6 + Math.sin(t * 0.2) * 0.3, V.z + Math.cos(az) * D2); c.lookAt(V); c.updateMatrixWorld(); U.uCam.value.copy(c.position); U.uFocus.value.set(s.x, 1.6, s.z); U.uCut.value = 2.6; this.env.follow(V, 20, 14); this.camD = 13; this.R.fx.dof = 0.35; this.finish(dt, dt);
  }
  ambientTitle(dt) { const s = this.titleSpot; if (Math.random() < dt * 5) this.parts.emit({ t: PT.petal, x: s.x + rand(-12, 12), y: rand(3, 9), z: s.z + rand(-6, 9), vx: rand(0.4, 1.6), vy: -rand(0.5, 1), vz: rand(-0.4, 0.4), s0: 0.16, s1: 0.13, life: 5, c: pick(['#ffb8d6', '#ffffff', '#ffe08a']), vr: rand(-4, 4), hold: 0.8, fin: 0.1 }); }
  showTitle(kaiju, skin = 0) {
    if (this.titleStage !== 0 || this.state !== 'title') { this.clearWorld(); this.setTheme(0); this.world.generate(0, 77); this.titleStage = 0; const sd = this.th.sunDir, sl = hyp(sd[0], sd[2]), lit = (b) => { let n = 0; for (let q = 2; q < 34; q += 1.5) this.world.query(b.x + 10.5 + (sd[0] / sl) * q, b.z + 10.5 + (sd[2] / sl) * q, 2.2, (s) => { if (s.type === 'col' && this.world.topOf(s) > (q - 2) * sd[1] / sl) n++; }); return n; }; const b = this.world.blocks.slice().sort((a, c) => lit(a) * 30 + hyp(a.x, a.z) - lit(c) * 30 - hyp(c.x, c.z))[0]; this.titleSpot = { x: b.x + 10.5, z: b.z + 10.5 }; this.p = { x: this.titleSpot.x, z: this.titleSpot.z, y: 0, h: 3.1, yaw: 0, vx: 0, vz: 0, hp: 1 }; for (let i = 0; i < 16; i++) { const a = rand(TAU), d = rand(4, 14); spawnUnit(this, 'civ', this.titleSpot.x + Math.cos(a) * d, this.titleSpot.z + Math.sin(a) * d); } }
    this.state = 'title'; this.audio.music('title'); this.audio.muffle(false); this.R.fx.hurt = 0; this.setPreview(kaiju, skin);
  }
  setPreview(kaiju, skin) { const k = kaiju + skin; if (this.pv === k && this.kj?.key === kaiju && this.kj.pv) return; this.pv = k; if (this.kj) { this.scene.remove(this.kj.group); this.kj.dispose(); } this.kj = new Kaiju(kaiju, { pal: SKINS[kaiju][skin] }); this.kj.pv = true; this.scene.add(this.kj.group); this.kj.st.sqV = 6; }
  finish(dt, real = dt) { this.parts.update(dt); this.fx.update(dt, real); for (let i = this.nums.length - 1; i >= 0; i--) { const n = this.nums[i]; n.life -= real; if (n.life <= 0) this.nums.splice(i, 1); } this.pools.flush(this.cam, dt || 0.0001); this.parts.write(this.cam); this.fx.write(); }
}
