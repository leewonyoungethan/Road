// Combat simulation. Knows nothing about menus; talks to the outside through `hooks`.
import { RNG, TAU, clamp, lerp, damp, dist, segDist, inPoly, polyArea, centroid, resample, chaikin, pathLen, rnd, fx } from './util.js';
import { ARENA_W as AW, ARENA_H as AH, COL, PALS } from './const.js';
import { ENEMIES, CHAPTERS, BRUSHES, SKILLS } from './data.js';
import { AI, drawWarn } from './enemies.js';
import { makeBoss } from './bosses.js';
import { recognize } from './moves.js';
import { makePet, petTick, petStroke, petLv } from './pets.js';

const M = 46; // arena margin for bodies
export const INK_PX = 0.118; // ink per pixel of stroke
export const TIERS = [0, 30, 60, 100]; // combo needed for each mood
const lvl = (G, id) => G.run.skills[id] || 0;
const V = (id, l, k = 0) => { const s = V.m[id]; return l ? s.v[k][Math.min(l, s.v[k].length) - 1] : 0; };
V.m = Object.fromEntries(SKILLS.map(s => [s.id, s]));

export class Game {
  constructor(audio) {
    this.a = audio; this.hooks = {}; this.opt = { shake: 1, flash: 1, assist: 0, numbers: 1 };
    this.ctl = { move: { x: 0, y: 0 }, aim: { x: 0, y: 0 }, trail: null, draw: false, dodge: false, ult: false };
    this.cam = { x: AW / 2, y: AH / 2, sx: 0, sy: 0, z: 1 }; this.reset(); this.active = false; this.t = 0; this.pal = PALS[0]; this.all = 0;
  }
  reset() {
    this.foes = []; this.shots = []; this.parts = []; this.nums = []; this.zones = []; this.tele = []; this.coins = []; this.ghosts = []; this.stamps = []; this.q = []; this.rib = []; this.seals = []; this.props = []; this.flings = []; this.pet = null; this.trial = null; this.fever = 0;
    this.boss = null; this.stop = 0; this.slow = 0; this.ts = 1; this.shake = 0; this.S = null; this.D = null; this.invertT = 0; this.warm = 0; this.time = 0; this.void = 0;
  }
  snd(n, a) { this.a && this.a.fx(n, a); }
  // ---------------------------------------------------------------- room
  start(run, cfg) {
    this.reset(); this.run = run; this.cfg = cfg; this.rng = new RNG(cfg.seed); this.pal = PALS[cfg.chapter % 4]; this.calc();
    this.P = { x: AW / 2, y: AH * 0.62, vx: 0, vy: 0, inv: 1, face: 1, st: 'move', anim: 0, dodge: 0, dodgeCd: 0, stun: 0, sash: Array.from({ length: 12 }, () => ({ x: AW / 2, y: AH * 0.62 })), step: 0 };
    this.cam.x = this.P.x; this.cam.y = this.P.y;
    this.ink = run.halfInk ? this.st.ink / 2 : this.st.ink; run.halfInk = 0; if (this.rl('crowfoot')) run.ult = Math.max(run.ult, 50);
    this.combo = 0; this.comboT = 0; this.killed = 0; this.hitsTaken = 0; this.firstStroke = true; this.rope = this.rl('rope'); this.ward = lvl(this, 'ward') ? 1 : 0; this.wardT = 0; this.calmT = 0; this.rageT = 0; this.tailT = 0; this.tigerT = 4; this.snowT = 2; this.scarT = 0;
    this.state = 'fight'; this.stT = 0; this.fightT = 0; this.spawnT = 0.7; this.spawned = 0; this.all = 0; this.obj = cfg.obj; this.budget = cfg.budget || 0; this.surv = cfg.time || 0; this.steles = [];
    if (cfg.obj === 'stele') for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU - 0.5 + this.rng.range(-0.2, 0.2); this.steles.push({ x: AW / 2 + Math.cos(a) * 640, y: AH / 2 + Math.sin(a) * 400, n: 0, need: cfg.chapter > 0 ? 2 : 1, t: 0 }); }
    if (cfg.type === 'boss') { this.boss = makeBoss(this, cfg.boss); this.foes.push(this.boss); }
    if (cfg.type === 'elite') this.spawnElite();
    this.tier = 0; this.edge = 0; this.mod = cfg.mod || ''; run.fv ||= 0; this.furnish(); this.ask(); this.pet = run.pet && !this.practice ? makePet(this, run.pet, petLv(run)) : null; this.goldT = cfg.goldie ? this.rng.range(5, 11) : 0;
    if (cfg.obj === 'trial') this.startTrial(); if (this.mod === 'frenzy') this.later(1.4, () => this.startFever()); this.active = true;
  }
  // every target in a single stroke. The course is built around a real path, so it can always be solved.
  startTrial() {
    const r = this.rng, ch = Math.min(this.cfg.chapter, 5), n = 6 + ch + r.int(0, 1), home = { x: AW / 2, y: AH / 2 + 300 }, sd = (a, b) => dist(a.x, a.y, b.x, b.y); let sol = null, marks = [], bad = [], len = 0;
    for (let g = 0; g < 400; g++) { const x = AW / 2 + r.range(-590, 590), y = AH / 2 + r.range(-280, 250); if (marks.length < n && sd({ x, y }, home) > 190 && marks.every(m => sd(m, { x, y }) > 175)) marks.push({ x, y, hit: 0, t: 0 }); }
    const tour = [], left = marks.slice(); let cur = home; while (left.length) { left.sort((a, b) => sd(a, cur) - sd(b, cur)); cur = left.shift(); tour.push(cur); } sol = [home, ...tour];
    const L = q => { let s = 0; for (let i = 1; i < q.length; i++) s += sd(q[i], q[i - 1]); return s; }; for (let k = 0, up = true; up && k < 30; k++) { up = false; for (let i = 1; i < sol.length - 1; i++) for (let j = i + 1; j < sol.length; j++) { const q = [...sol.slice(0, i), ...sol.slice(i, j + 1).reverse(), ...sol.slice(j + 1)]; if (L(q) < L(sol) - 1) { sol = q; up = true; } } } len = L(sol);
    const clear = (x, y) => sol.every((p, i) => !i || segDist(x, y, p.x, p.y, sol[i - 1].x, sol[i - 1].y) > 105) && marks.every(m => sd(m, { x, y }) > 120) && bad.every(m => sd(m, { x, y }) > 130) && sd(home, { x, y }) > 150; for (let g = 0; g < 200 && bad.length < 2 + ch; g++) { const x = AW / 2 + r.range(-560, 560), y = AH / 2 + r.range(-290, 260); if (clear(x, y)) bad.push({ x, y, t: 0, seed: r.range(0, 9) }); }
    this.trial = { marks, bad, sol, home, tries: 3, first: true, win: false, done: false, px: len * 1.22 + 90 }; this.P.x = home.x; this.P.y = home.y; this.P.inv = 9; this.props = []; this.st.ink = this.trial.px * INK_PX * this.st.cost; this.st.regen = 0; this.ink = this.st.ink;
  }
  trialEnd() {
    const T = this.trial, all = T.marks.every(m => m.hit) && !T.spoil, P = this.P; if (T.done) return; this.ink = this.st.ink; P.x = T.home.x; P.y = T.home.y; P.vx = P.vy = 0;
    if (all) { T.win = T.done = true; this.run.trialWin = 1; this.word('全', COL.gold, AW / 2 - 46, AH / 2 - 60); this.snd('ultend'); this.shakeBy(18); this.invertT = 0.12; T.marks.forEach((m, i) => this.later(i * 0.06, () => { this.bloom(m.x, m.y, 9); this.ringFx(m.x, m.y, 120, COL.gold); this.snd('hit', i); })); this.hooks.trial && this.hooks.trial(T.tries === 3); return; }
    T.tries--; this.snd('deny'); this.shakeBy(8); T.spoil = false; for (const m of T.marks) m.hit = 0; if (T.tries <= 0) { T.done = true; this.run.trialWin = 0; }
  }
  startFever() { if (this.state !== 'fight' || this.fever > 0) return; this.run.fv = 0; this.fever = 5; this.feverMax = 0; this.snd('fever'); this.invertT = 0.14; this.shakeBy(16); this.word('興', COL.red); for (let i = 0; i < 4; i++) this.ringFx(this.P.x, this.P.y, 120 + i * 90, i % 2 ? COL.red : COL.gold); this.slow = Math.max(this.slow, 0.3); for (let i = 0; i < 30; i++) this.part('petal', this.P.x, this.P.y, rnd(-620, 620), rnd(-620, 620), rnd(14, 28), rnd(TAU), rnd(0.5, 1.1), i % 2 ? COL.red : COL.gold); this.hooks.fever && this.hooks.fever(); }
  // a body sent flying knocks over whatever it meets
  fling(e, a, sid, n = 0) { const v = rnd(900, 1200) * (e.r > 45 ? 0.85 : 1); this.flings.push({ spr: e.spr, sc: e.sc, r: e.r, x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: 0, vr: rnd(14, 24) * (Math.cos(a) < 0 ? -1 : 1), t: 0, life: 0.5, hit: new Set([e]), sid, n, face: e.face }); if (!n) this.snd('fling'); }
  flingTick(dt) {
    for (const f of this.flings) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt; if (fx.chance(0.5)) this.part('drop' + (rnd(4) | 0), f.x, f.y, rnd(-60, 60), rnd(-60, 60), rnd(10, 26), rnd(TAU), 0.3, this.pal.ink, 0.8);
      for (const e of this.foes) { if (e.dead || e.born < 0.5 || e.down || e.hide || e.loop || f.hit.has(e) || f.hit.size > 7) continue; if (!this.touch(e, f.x, f.y, f.x, f.y, f.r)) continue; f.hit.add(e); const big = f.r > 45 ? 2.2 : 1; this.hurt(e, this.st.dmg * 0.55 * big, { fling: f.sid, flingN: f.n + 1, a: Math.atan2(f.vy, f.vx) + rnd(-0.5, 0.5), kb: 330 * big }); this.snd('bowl', f.hit.size + f.n); this.bump(); this.shakeBy(4); }
      if (f.x < M || f.y < M || f.x > AW - M || f.y > AH - M) { f.t = 9; this.puff(f.x, f.y, 6, this.pal.ink); } if (f.t >= f.life) { this.splat(f.x, f.y, f.r * 5, [0.1, 0.09, 0.12], 0.5); this.stampReveal(f.x, f.y, f.r * 11, 0.6); } }
    this.flings = this.flings.filter(f => f.t < f.life);
  }
  // things to cut: ink jars, stone lanterns, bronze bells
  furnish() {
    const c = this.cfg, r = new RNG((c.seed ^ 0x5f3a) >>> 0), n = c.props ?? 0, all = c.mod === 'jars' ? ['jar', 'jar', 'lantern'] : ['jar', 'jar', 'lantern', 'bell'], gap = c.mod === 'jars' ? 215 : 330; for (let i = 0, g = 0; i < n && g < 160; g++) { const x = r.range(260, AW - 260), y = r.range(220, AH - 220); if (dist(x, y, this.P.x, this.P.y) < 230 || this.props.some(p => dist(p.x, p.y, x, y) < gap) || this.steles.some(s => dist(s.x, s.y, x, y) < 190)) continue; this.props.push({ k: r.pick(all), x, y, t: 0, cd: 0, sq: 0 }); i++; }
  }
  breakProp(p) {
    if (p.dead || p.cd > 0) return; p.sq = 1; const k = this.rl('fuse') ? 1.8 : 1, { x, y } = p; this.q1('prop', 1);
    if (p.k === 'bell') { p.cd = 7; this.snd('bell'); this.shakeBy(10); this.ringFx(x, y, 430 * Math.sqrt(k), COL.gold); this.ringFx(x, y, 250, COL.gold); for (const s of this.shots) if (s.foe && dist(s.x, s.y, x, y) < 430 * k) { s.t = 99; this.puff(s.x, s.y, 2, COL.gold); } this.area(x, y, 430 * Math.sqrt(k), e => { this.hurt(e, this.st.dmg * 0.7 * k, { col: COL.gold, a: Math.atan2(e.y - y, e.x - x), kb: 200 }); if (!e.boss) e.stun = Math.max(e.stun, 1.6 * k); }); return; }
    p.dead = 1; this.props = this.props.filter(q => q !== p); this.shakeBy(14); this.stop = Math.max(this.stop, 0.05);
    if (p.k === 'jar') { this.boom(x, y, 215 * Math.sqrt(k), 2.6 * k, this.pal.dark ? COL.gold : COL.black); this.splat(x, y, 520, [0.1, 0.09, 0.12], 0.8); this.stampReveal(x, y, 620, 0.9); this.bleed({ x, y }, 0, 14); this.bleed({ x, y }, Math.PI, 14); this.ink = Math.min(this.st.ink, this.ink + 40); }
    else { this.boom(x, y, 190 * Math.sqrt(k), 1.4 * k, COL.red); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; this.zones.push({ k: 'fire', x: x + Math.cos(a) * 120, y: y + Math.sin(a) * 100, r: 52, t: -i * 0.02, life: 4, seed: i }); } }
    for (const q of this.props.slice()) if (q.k !== 'bell' && dist(q.x, q.y, x, y) < 260) this.later(0.14, () => this.breakProp(q));
  }
  // an optional request for each panel
  ask() {
    const c = this.cfg, ch = Math.min(c.chapter, 4), r = new RNG((c.seed ^ 0x77b1) >>> 0); this.quest = null; if (!c.quest) return;
    const l = [['multi', 5 + Math.min(ch, 3)], ['move', 3], ['parry', 2], ['seal', 5 + ch], ['nohit', 1]]; if (this.obj === 'kill') l.push(['fast', 42 + ch * 5]); if (this.props.length > 1) l.push(['prop', 2]); const [id, need] = r.pick(l); this.quest = { id, need, n: 0, gold: 16 + 6 * ch };
  }
  q1(id, v, max) { const q = this.quest; if (!q || q.done || q.fail || q.id !== id || this.state !== 'fight') return; q.n = max ? Math.max(q.n, v) : q.n + v; if (q.n >= q.need) this.questDone(); }
  questDone() { const q = this.quest, P = this.P; q.done = 1; q.n = q.need; this.snd('pick'); this.run.score += 250; this.run.asks = (this.run.asks || 0) + 1; for (let i = 0; i < q.gold; i++) this.coins.push({ x: P.x, y: P.y - 30, vx: rnd(-320, 320), vy: rnd(-420, -60), t: 0, k: 'coin' }); this.hooks.quest && this.hooks.quest(q); }
  // a hit dodged at the last moment, or an attacker cut mid-swing
  moment() {
    const P = this.P, l = lvl(this, 'moment'); if (P.pf) return; P.pf = 1; this.edge = 1; this.slow = Math.max(this.slow, l ? 0.9 : 0.6); this.ink = Math.min(this.st.ink, this.ink + 40); this.addUlt(6); this.snd('moment'); this.ringFx(P.x, P.y, 150, COL.gold); this.ringFx(P.x, P.y, 90, COL.white); this.word('瞬', COL.gold); this.bump(); this.q1('parry', 1); this.run.moments = (this.run.moments || 0) + 1;
    if (this.rl('mayfly') && this.run.moments % 6 === 0) this.heal(1); for (let i = 0; i < 10; i++) this.part('petal', P.x, P.y, rnd(-240, 240), rnd(-240, 240), rnd(12, 20), rnd(TAU), rnd(0.4, 0.8), COL.gold); this.hooks.moment && this.hooks.moment();
  }
  striking(e, s) { if (e.boss && e.st === 'dive') return !!(s || e.hitSeg)?.dive; if (e.boss) return ['charge', 'dash', 'aim', 'spin'].includes(e.st); if (e.st === 2 && ['egg', 'crow', 'general'].includes(e.kind)) return true; return this.tele.some(t => t.own === e && t.dur - t.t < 0.42); }
  word(g, col, x = this.P.x, y = this.P.y - 120) { this.nums.push({ seal: 'g' + g, x: x + 46, y, t: 0, life: 0.9, big: '', s: 74, sc: col }); }
  rl(id) { return this.run.relics.includes(id); }
  calc() {
    const r = this.run, b = (this.brush = BRUSHES.find(q => q.id === r.brush) || BRUSHES[0]), m = b.m, mt = r.meta || {}, L = id => V(id, r.skills[id] || 0), R = id => r.relics.includes(id);
    this.st = {
      dmg: 10 * (m.dmg || 1) * (1 + 0.06 * (mt.dmg || 0)) * (1 + L('dense') / 100) * (1 + (r.dmgUp || 0)), width: 46 * (m.width || 1) * (1 + L('bleed') / 100), cost: m.cost || 1,
      ink: 100 + 8 * (mt.ink || 0) + L('inkstone') + (R('stick') ? 30 : 0) + (r.inkUp || 0), regen: 27 * (1 + 0.07 * (mt.regen || 0)) * (1 + L('flow') / 100 + (R('dropper') ? 0.25 : 0)),
      crit: 0.05 + (m.crit || 0) + L('crit') / 100 + (R('hairpin') ? 0.06 : 0), critMul: 2 + (R('hairpin') ? 0.5 : 0), speed: 262 * (1 + L('step') / 100 + (R('feather') ? 0.1 : 0)),
      loop: 2.1 * (m.loop || 1) * (1 + (L('beacon') + L('sealer') + (r.skills.vein ? 25 : 0) + (r.skills.blizzard ? 20 : 0) + (R('norigae') ? 35 : 0)) / 100), chain: 0.1 + L('rhythm') / 100,
      ult: (1 + 0.1 * (mt.ult || 0)) * (1 + L('spirit') / 100), tol: 30 + (R('norigae') ? 28 : 0) + (m.loop ? 24 : 0),
    };
  }
  spawnElite() {
    const pool = { 0: ['egg', 'wisp', 'crow'], 1: ['toad', 'drown', 'wisp'], 2: ['fox', 'scare', 'egg'], 3: ['reaper', 'snow', 'general'] }[this.cfg.chapter % 4];
    const e = this.spawn(this.rng.pick(pool), AW / 2, AH * 0.3, { elite: 1 }); e.affix = this.rng.pick(['swift', 'volley', 'split', 'guard']); e.affT = 2; return e;
  }
  spawn(id, x, y, o = {}) {
    const b = ENEMIES[id], c = this.cfg, gi = this.mod === 'giant' && !o.elite && !b.flee, k = c.hp * (o.elite ? 9 : gi ? 2.7 : this.mod === 'swarm' ? 0.55 : 1);
    const e = { ...b, kind: id, x: clamp(x, M, AW - M), y: clamp(y, M, AH - M), vx: 0, vy: 0, kx: 0, ky: 0, hp: b.hp * k, max: b.hp * k, r: b.r * (o.elite ? 1.45 : gi ? 1.9 : 1), sc: o.elite ? 1.5 : gi ? 2 : 1, sp: b.sp * c.speed * (this.mod === 'wind' ? 1.4 : gi ? 0.8 : 1) * (0.9 + rnd(0.2)), elite: !!o.elite, born: o.fast ? 0.75 : 0, t: rnd(2), st: 0, stT: rnd(1, 2), face: 1, flash: 0, burn: 0, burnD: 0, chill: 0, chillT: 0, frz: 0, stun: 0, shock: 0, shield: 0, armor: b.armor || 0, seed: rnd(100), uid: (this.uid = (this.uid || 0) + 1), hitS: 0, free: o.free };
    if (o.elite) e.val = 14; this.foes.push(e); this.run.seen && this.run.seen(id); if (!o.fast) this.snd('warn'); return e;
  }
  spawner(dt) {
    const c = this.cfg, ch = CHAPTERS[c.chapter % 4]; if (c.type === 'boss' || this.trial) return; this.spawnT -= dt; if (this.goldT > 0 && (this.goldT -= dt) <= 0) { const a = this.rng.range(0, TAU), e = this.spawn('goldie', this.P.x + Math.cos(a) * 430, this.P.y + Math.sin(a) * 330, { free: 1 }); e.left = 12; this.hooks.goldie && this.hooks.goldie(); }
    const done = this.obj === 'kill' ? this.spawned >= this.budget : this.obj === 'survive' ? this.surv <= 0 : this.steles.every(s => s.n >= s.need); if (done || this.spawnT > 0) return;
    const alive = this.foes.length; if (alive >= c.cap) { this.spawnT = 0.3; return; } if (alive > c.cap * 0.45 && this.rng.chance(0.5)) { this.spawnT = 0.6; return; }
    let pool = Object.entries(ch.pool); if (c.chapter === 0) { const intro = CHAPTERS[0].intro.slice(0, 2 + c.step); pool = pool.filter(([k]) => intro.includes(k)); }
    if (this.mod === 'swarm') pool = [['blob', 12], ['egg', 1], [c.chapter % 4 === 1 ? 'drown' : 'crow', 2]]; if (this.mod === 'giant') pool = pool.filter(([k]) => !['twin', 'scare', 'mask', 'totem'].includes(k));
    const n = Math.min(this.rng.int(3, 5 + (c.cap > 13 ? 1 : 0)) + (this.mod === 'swarm' ? 4 : this.mod === 'giant' ? -2 : 1), this.obj === 'kill' ? this.budget - this.spawned : 9); const a = this.rng.range(0, TAU), d = this.rng.range(430, 600); let cx = this.P.x + Math.cos(a) * d, cy = this.P.y + Math.sin(a) * d * 0.8;
    if (cx < 100 || cx > AW - 100) cx = this.P.x - Math.cos(a) * d; if (cy < 100 || cy > AH - 100) cy = this.P.y - Math.sin(a) * d * 0.8;
    let id = this.rng.weighted(pool, p => p[1])[0];
    for (let i = 0; i < n; i++) {
      if (i && this.rng.chance(0.45)) id = this.rng.weighted(pool, p => p[1])[0]; const x = cx + this.rng.range(-130, 130), y = cy + this.rng.range(-110, 110);
      if (id === 'twin') { const p = this.spawn('twin', x, y), q = this.spawn('twin', x + 150, y + 60); p.pair2 = q; q.pair2 = p; this.spawned += 2; id = 'blob'; i++; continue; }
      if (['totem', 'scare', 'mask', 'general', 'snow', 'thorn'].includes(id) && this.foes.filter(e => e.kind === id).length >= 2) id = 'blob';
      this.spawn(id, x, y); this.spawned++;
    }
    this.spawnT = this.rng.range(0.9, 1.7) * (c.cap > 12 ? 0.85 : 1);
  }
  progress() { return this.obj === 'kill' ? clamp(this.killed / Math.max(1, this.budget)) : this.obj === 'survive' ? 1 - clamp(this.surv / this.cfg.time) : this.trial ? (this.trial.win ? 1 : this.trial.marks.filter(m => m.hit).length / this.trial.marks.length) : this.obj === 'stele' ? this.steles.reduce((a, s) => a + s.n / s.need, 0) / 3 : this.boss ? 1 - clamp(this.boss.hp / this.boss.max) : 0; }

  // ---------------------------------------------------------------- frame
  update(raw) {
    this.t += raw; if (!this.active) { this.fxTick(raw, raw); return; }
    const c = this.ctl; let tgt = 1;
    if (this.opt.assist) tgt = 0.85;
    if (this.S) tgt = this.S.ult ? 0 : this.rl('pole') ? 0.05 : 0.1; else if (this.slow > 0) { this.slow -= raw; tgt = 0.25; }
    if (this.stop > 0) { this.stop -= raw; tgt = 0.02; }
    this.ts = tgt < this.ts ? tgt : damp(this.ts, tgt, 14, raw); const dt = raw * this.ts; this.time += raw; this.a && this.a.muffle && this.a.muffle(!!this.S);
    for (let i = this.q.length; i--;) { const q = this.q[i]; if ((q.t -= q.world ? dt : raw) <= 0) { this.q.splice(i, 1); q.fn(); } }
    if (this.fever > 0) { if (!this.S || this.S.t > 2.5) this.fever -= dt * (this.S ? 6 : 1); this.ink = this.st.ink; if (fx.chance(0.5)) this.part('petal', this.P.x + rnd(-800, 800), this.P.y + rnd(-480, 300), rnd(-90, 90), rnd(200, 420), rnd(12, 24), rnd(TAU), 1.3, fx.chance(0.5) ? COL.red : COL.gold); } else if (this.run.fv >= 100 && this.foes.length && !this.S && !this.trial) this.startFever();
    this.player(raw, dt, c); if (this.pet) petTick(this, this.pet, dt); this.flingTick(dt); if (this.state === 'fight') { this.spawner(dt); if (this.obj === 'survive') this.surv -= dt; this.fightT = (this.fightT || 0) + raw; const q = this.quest; if (q && !q.done && !q.fail && q.id === 'fast' && this.fightT > q.need) q.fail = 1; }
    this.enemies(dt); this.shotsTick(dt); this.zonesTick(dt); this.teleTick(dt); this.ghostTick(raw, dt); this.coinTick(raw, dt); this.passives(dt); this.fxTick(raw, dt); this.check(raw); this.camera(raw);
    if (this.combo && (this.comboT -= dt) <= 0) this.combo = 0; for (const p of this.props) { p.t += raw; if (p.sq > 0) p.sq = Math.max(0, p.sq - raw * 2.5); if (p.cd > 0) p.cd -= dt; }
    let tr = 0; while (tr < 3 && this.combo >= TIERS[tr + 1]) tr++; if (tr > this.tier) { this.snd('tier', tr); this.ringFx(this.P.x, this.P.y, 120 + tr * 50, COL.gold); this.hooks.tier && this.hooks.tier(tr); } this.tier = tr;
  }
  later(t, fn, world = 0) { this.q.push({ t, fn, world }); }
  check(raw) {
    if (this.state === 'fight') {
      this.all = damp(this.all, this.progress() * 0.42, 2, raw); let ok = false;
      if (this.cfg.type === 'boss') ok = !this.boss || this.boss.dead;
      else if (this.trial) ok = this.trial.done; else if (this.obj === 'kill') ok = this.spawned >= this.budget && !this.foes.some(e => !e.flee);
      else if (this.obj === 'survive') ok = this.surv <= 0; else ok = this.steles.every(s => s.n >= s.need);
      if (ok && !this.D && this.P.st !== 'dead') this.clear();
    } else if (this.state === 'clear') { this.stT += raw; this.all = Math.max(this.all, clamp((this.stT - 0.3) / 1.5)); if (this.stT > (this.cfg.type === 'boss' ? 3.4 : 2.4) && !this.told) { this.told = true; this.active = false; this.hooks.clear && this.hooks.clear(); } }
    else if (this.state === 'dead') { this.stT += raw; if (this.stT > 2.6 && !this.told) { this.told = true; this.active = false; this.hooks.dead && this.hooks.dead(); } }
  }
  clear() {
    const qs = this.quest; if (qs && !qs.done && !qs.fail && (qs.id === 'nohit' || (qs.id === 'fast' && this.fightT <= qs.need))) this.questDone();
    this.state = 'clear'; this.stT = 0; this.told = false; this.S = null; this.shots.forEach(s => s.foe && this.puff(s.x, s.y, 3, COL.red)); this.shots = this.shots.filter(s => !s.foe); this.tele = []; this.P.inv = 9;
    for (const e of this.foes.slice()) if (!e.dead) { e.free = 1; this.kill(e, {}); } this.zones = this.zones.filter(z => !z.foe); this.snd('clear'); this.shakeBy(6); this.fever = 0; if (this.mod === 'wind') for (let i = 0; i < 40; i++) this.coins.push({ x: this.P.x, y: this.P.y - 30, vx: rnd(-420, 420), vy: rnd(-460, 60), t: 0, k: 'coin' });
    this.stampReveal(AW / 2, AH / 2, 1500, 0.5); if (this.run.skills.qilin) this.run.gold += 15;
  }

  // ---------------------------------------------------------------- player
  player(raw, dt, c) {
    const P = this.P, st = this.st; P.anim += raw; P.inv -= dt; P.dodgeCd -= raw; if (P.dodgeT > 0) P.dodgeT -= raw; if (this.tailT > 0) this.tailT -= dt;
    if (P.st === 'dead') return;
    if (this.D) { this.dash(raw); return this.sash(raw); }
    if (this.trial) { c.move = { x: 0, y: 0 }; c.dodge = c.ult = false; P.inv = 9; } if (c.ult && this.state === 'fight') this.startUlt(); c.ult = false;
    if (this.S) this.drawing(raw, c); else {
      const tail = this.tailT > 0 ? V('tailwind', lvl(this, 'tailwind')) / 100 : 0; let sp = st.speed * (1 + tail);
      if (P.stun > 0) { P.stun -= raw; sp *= 0.25; }
      if (P.dodge > 0) { P.dodge -= raw; P.x += P.dx * 820 * raw; P.y += P.dy * 820 * raw; if (fx.chance(0.7)) this.part('dry', P.x, P.y, 0, 0, 60, Math.atan2(P.dy, P.dx), 0.25, this.pal.ink, 0.35); }
      else {
        P.vx = damp(P.vx, c.move.x * sp, 16, dt || raw * 0.1); P.vy = damp(P.vy, c.move.y * sp, 16, dt || raw * 0.1); P.x += P.vx * dt; P.y += P.vy * dt; if (Math.abs(P.vx) > 20) P.face = Math.sign(P.vx);
        const mv = Math.hypot(P.vx, P.vy); if (mv > 60) { P.step += mv * dt; if (P.step > 62) { P.step = 0; this.stampDot('drop' + ((rnd(4)) | 0), P.x + rnd(-6, 6), P.y + 44, 26, 0.16); } }
        if (c.dodge && P.dodgeCd <= 0 && this.state !== 'clear') { const l = Math.hypot(c.move.x, c.move.y); P.dx = l ? c.move.x / l : P.face; P.dy = l ? c.move.y / l : 0; P.dodge = 0.17; P.dodgeT = 0.24; P.pf = 0; P.inv = Math.max(P.inv, 0.3); P.dodgeCd = this.rl('feather') ? 0.6 : 0.95; this.snd('dodge'); }
      }
      c.dodge = false; P.x = clamp(P.x, M, AW - M); P.y = clamp(P.y, M, AH - M);
      const rg = st.regen * (1 + [0, 0.2, 0.4, 0.6][this.tier || 0] + (this.tailT > 0 ? tail * 2 : 0)) + (this.inPool(P.x, P.y) ? V('pool', lvl(this, 'pool')) : 0) + (this.inWard(P.x, P.y) ? 45 : 0); this.ink = Math.min(st.ink, this.ink + rg * dt);
      if (c.draw && !this.held && P.stun <= 0 && P.dodge <= 0 && this.state === 'fight') { if (this.ink > 12) this.beginDraw(); else { this.snd('deny'); this.inkDeny = 0.4; this.held = true; } }
      if (!c.draw) this.held = false;
    }
    if (this.inkDeny > 0) this.inkDeny -= raw; this.sash(raw);
  }
  sash(raw) { const P = this.P, s = P.sash; s[0].x = P.x - P.face * 8; s[0].y = P.y - 14; for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i]; b.x -= P.face * (18 + 10 * Math.sin(this.t * 7 + i * 0.7)) * raw * 2; b.y += (26 + 40 * Math.sin(this.t * 5 + i * 0.9)) * raw; const d = dist(a.x, a.y, b.x, b.y), L = 7.5; if (d > L) { b.x = a.x + ((b.x - a.x) * L) / d; b.y = a.y + ((b.y - a.y) * L) / d; } } }
  startUlt() {
    if (this.run.ult < 100) { this.snd('deny'); return; } if (this.S) { this.ink = Math.min(this.st.ink, this.ink + this.S.used); }
    this.run.ult = 0; this.S = null; this.beginDraw(true); this.snd('ult'); this.hooks.ult && this.hooks.ult(); this.invertT = 0.12;
  }
  beginDraw(ult = false) { const P = this.P; this.S = { pts: [{ x: P.x, y: P.y }], len: 0, used: 0, loops: [], from: 0, ult, t: 0, armed: !ult }; P.vx = P.vy = 0; this.snd('draw'); }
  drawing(raw, c) {
    const S = this.S; S.t += raw;
    if (S.ult) { if (c.draw && !S.armed && S.t > 0.25) S.armed = true; if (S.t > 4.2) return this.release(); if (!S.armed) return; }
    if (!S.ult && !this.trial && !(this.fever > 0) && !this.rl('pole') && S.t > 0.5) { const d = Math.min(this.ink, 9 * raw); this.ink -= d; }
    if (c.trail) for (const p of c.trail) this.addPoint(p.x, p.y); c.trail = null; if (c.draw) this.addPoint(c.aim.x, c.aim.y);
    if (!S.ult && (S.mt = (S.mt || 0) - raw) <= 0) { S.mt = 0.06; const k = recognize(S.pts, S.loops).id; if (k !== S.mv) { S.mv = k; if (k) this.snd('shape'); } }
    if (!c.draw) this.release();
  }
  addPoint(x, y) {
    const S = this.S; x = clamp(x, 30, AW - 30); y = clamp(y, 30, AH - 30); let l = S.pts[S.pts.length - 1], d = dist(l.x, l.y, x, y); if (d < 5) return;
    const k = INK_PX * this.st.cost, maxd = S.ult ? 6000 - S.len : this.fever > 0 ? 3400 - S.len : this.ink / k; if (d > maxd) { if (maxd < 2) { if (!S.dry) { S.dry = true; this.snd('deny'); } return; } x = l.x + ((x - l.x) * maxd) / d; y = l.y + ((y - l.y) * maxd) / d; d = maxd; }
    const n = Math.ceil(d / 18), ox = l.x, oy = l.y; if (fx.chance(0.25)) this.snd('draw');
    for (let i = 1; i <= n; i++) { const p = { x: lerp(ox, x, i / n), y: lerp(oy, y, i / n) }; S.pts.push(p); S.len += d / n; p.l = S.len; this.findLoop(S); }
    if (!S.ult && !(this.fever > 0)) { this.ink -= d * k; S.used += d * k; }
  }
  findLoop(S) {
    const p = S.pts, n = p.length - 1, e = p[n], tol = this.st.tol; if (S.skip > 0) { S.skip--; return; }
    for (let i = S.from; i < n; i++) { const a = p[i]; if ((e.l || 0) - (a.l || 0) < 210) break; if (Math.abs(a.x - e.x) < tol && Math.abs(a.y - e.y) < tol && dist(a.x, a.y, e.x, e.y) < tol) { const poly = p.slice(i, n + 1).map(q => ({ x: q.x, y: q.y })); if (polyArea(poly) > 4200) { S.loops.push(poly); S.from = n; S.skip = 3; this.snd('loop'); return; } } }
  }
  release() {
    const S = this.S; this.S = null; this.held = true;
    if (S.len < 30) { this.ink = Math.min(this.st.ink, this.ink + S.used); if (S.ult) this.run.ult = 100; return; } if (this.trial && this.trial.done) return;
    const mv = S.ult ? { id: null, corners: [] } : recognize(S.pts, S.loops), edge = this.edge; this.edge = 0; const pts = resample(chaikin(S.pts, 1), 11), len = pathLen(pts); let a = 0; pts.forEach((p, i) => { if (i) a += dist(p.x, p.y, pts[i - 1].x, pts[i - 1].y); p.l = a; });
    const calm = this.calmT >= 5 && lvl(this, 'd_wk'); this.D = { pts, len, pos: 0, i: 0, spd: Math.max(len / (S.ult ? 0.75 : 0.34), 2600), loops: S.loops, ult: S.ult, hits: [], last: new Map(), w: this.st.width * (S.ult ? 1.7 : 1) * (calm ? 2 : 1) * (this.tier > 2 ? 1.25 : 1), calm, mv: mv.id, corners: mv.corners, edge, ctr: 0, id: (this.sid = (this.sid || 0) + 1) };
    if (calm) this.calmT = 0; this.P.inv = 9; this.snd('slash', clamp(len / 900)); this.run.strokes++; this.rib.push({ pts, w: this.D.w, t: 0, life: 0.75, D: this.D, col: this.pal.ink, seed: rnd(100) });
    if (lvl(this, 'd_yk')) { this.quake(pts[0].x, pts[0].y); const m = pts[pts.length >> 1]; this.later(0.1, () => this.quake(m.x, m.y)); }
  }
  dash(raw) {
    const D = this.D, P = this.P, p0 = D.pos; D.pos = Math.min(D.len, D.pos + D.spd * raw); const pts = D.pts; let end = D.pos >= D.len;
    while (D.i < pts.length - 1 && pts[D.i + 1].l <= D.pos) {
      const a = pts[D.i], b = pts[D.i + 1]; D.i++; if (Math.abs(b.x - a.x) > 1) P.face = Math.sign(b.x - a.x);
      for (const e of this.foes) { if (e.dead || e.born < 0.5 || e.down || e.hide) continue;
        if (!this.touch(e, a.x, a.y, b.x, b.y, D.w / 2)) continue; const L = D.last.get(e); if (L !== undefined && b.l - L < (e.boss ? 140 : 190)) continue; if (e.boss) { D.bh = (D.bh || 0) + 1; if (D.bh > (D.ult ? 9 : 5)) { D.bh--; continue; } }
        if (e.loop && !D.ult && !D.loops.length) { this.snd('clank'); this.stop = 0.1; this.shakeBy(9); P.stun = 0.35; e.kx += (b.x - a.x) * 12; e.ky += (b.y - a.y) * 12; e.bounce = 0.4; this.puff(b.x, b.y, 10, COL.gold); D.pos = b.l; D.len = b.l; D.cut = D.i; end = true; break; }
        D.last.set(e, b.l); const ctr = !D.ult && this.striking(e) && !D.hits.some(h => h.e === e && h.ctr); if (ctr) { D.ctr++; if (!e.boss) { e.stun = Math.max(e.stun, 0.9); this.tele = this.tele.filter(t => t.own !== e); e.st = 0; e.stT = 1; e.soft = 0; } } D.hits.push({ ctr, e, x: lerp(b.x, e.x, 0.6), y: lerp(b.y, e.y, 0.6), a: Math.atan2(b.y - a.y, b.x - a.x) }); e.marked = 1; this.stop = Math.max(this.stop, 0);
      }
      for (const s of this.shots) if (s.foe && segDist(s.x, s.y, a.x, a.y, b.x, b.y) < D.w / 2 + 14) { if (this.rl('fan')) { s.foe = false; s.vx *= -1.6; s.vy *= -1.6; s.dmg = this.st.dmg * 0.9; s.hit = new Set(); } else s.t = 99; this.puff(s.x, s.y, 2, COL.red); this.addUlt(0.25); }
      if (this.trial) { for (const m of this.trial.marks) if (!m.hit && segDist(m.x, m.y, a.x, a.y, b.x, b.y) < 52) { m.hit = 1; m.t = 1; this.snd('hit', this.trial.marks.filter(q => q.hit).length); this.ringFx(m.x, m.y, 80, COL.gold); } for (const m of this.trial.bad) if (segDist(m.x, m.y, a.x, a.y, b.x, b.y) < 50 && !m.t) { m.t = 1; this.trial.spoil = true; this.snd('clank'); this.ringFx(m.x, m.y, 110, COL.red); } }
      for (const o of this.props) if (!(o.cd > 0) && segDist(o.x, o.y, a.x, a.y, b.x, b.y) < D.w / 2 + 34) { const q = o; if (!q.hitBy || q.hitBy !== D.id) { q.hitBy = D.id; this.later(0.1, () => this.breakProp(q)); } }
      if (D.i % 5 === 0) this.part('drop' + ((rnd(4)) | 0), b.x + rnd(-14, 14), b.y + rnd(-14, 14), (b.x - a.x) * rnd(2, 9), (b.y - a.y) * rnd(2, 9), rnd(8, 22), rnd(TAU), rnd(0.25, 0.5), this.pal.ink, 0.8);
      if (end) break;
    }
    const q = pts[Math.min(D.i, pts.length - 1)]; P.x = clamp(q.x, M, AW - M); P.y = clamp(q.y, M, AH - M); P.dashA = Math.atan2(q.y - pts[Math.max(0, D.i - 2)].y, q.x - pts[Math.max(0, D.i - 2)].x); if (end) this.endStroke(D);
  }
  touch(e, ax, ay, bx, by, w) { if (e.segs) { for (const s of e.segs) if (segDist(s.x, s.y, ax, ay, bx, by) < s.r + w) { e.hitSeg = s; return true; } return false; } return segDist(e.x, e.y, ax, ay, bx, by) < e.r + w; }
  endStroke(D) {
    this.D = null; if (this.trial) this.later(0.45, () => this.trialEnd()); const P = this.P, st = this.st, n = D.hits.length, pts = D.cut ? D.pts.slice(0, D.cut + 1) : D.pts; P.inv = D.ult ? 1.4 : 0.4; P.vx = P.vy = 0;
    this.stampStroke(pts, D.w * 0.36, D.ult ? 0.7 : 0.5); this.strokeLen = (this.strokeLen || 0) + D.len;
    const first = this.firstStroke && this.rl('claw') ? 2 : 1; if (n) this.firstStroke = false;
    if (this.pet) petStroke(this, this.pet, pts); if (n >= 8) for (let i = 0; i < Math.min(12, n - 4); i++) this.coins.push({ x: P.x, y: P.y - 20, vx: rnd(-300, 300), vy: rnd(-360, -60), t: 0, k: 'coin' });
    const pow = this.power(), mul = (D.ult ? 3 : 1) * (this.fever > 0 ? 1.35 : 1) * first * (D.mv === 'line' ? 1 + 0.5 * pow : 1) * (D.edge ? 1 + V('moment', lvl(this, 'moment')) / 100 : 1), gap = Math.min(0.045, 0.42 / Math.max(1, n)), base = 0.07; if (n || D.loops.length) this.slow = Math.max(this.slow, base + gap * n * 0.6);
    D.hits.forEach((h, i) => this.later(base + gap * i, () => {
      const e = h.e; e.marked = 0; if (e.dead || e.down) return; this.snd('hit', i); this.slash(h.x, h.y, h.a, e.boss ? 1.5 : 1);
      if (h.ctr) { this.snd('counter'); this.stop = Math.max(this.stop, 0.09); this.shakeBy(12); this.word('破', COL.red, h.x, h.y - 60); this.addUlt(5); this.ringFx(h.x, h.y, 130, COL.red); this.q1('parry', 1); this.hooks.counter && this.hooks.counter(); }
      if (D.mv === 'line' && this.run.skills.m_line) this.ignite(e); this.hurt(e, st.dmg * mul * (h.ctr ? (this.rl('bamboo') ? 3 : 2) : 1) * (1 + st.chain * Math.min(i, 20)), { stroke: 1, pierce: D.mv === 'line', a: h.a, calm: D.calm || D.edge, sid: D.id, kb: 170, x: h.x, y: h.y }); this.onHit(e, i, D); this.addUlt(e.boss ? 1.1 : 1.5); this.bump(); if (i === n - 1) { this.stop = Math.min(0.1, 0.03 + n * 0.008); this.shakeBy(Math.min(14, 3 + n)); }
    }));
    const tl = base + gap * n + 0.05; D.loops.forEach((poly, i) => this.later(tl + i * 0.09, () => this.seal(poly, D, mul * (D.mv === 'eight' ? 1 + 0.7 * pow : 1)))); this.q1('multi', n, 1); if (D.mv) this.technique(D, pts, tl, pow);
    if (n >= 5) { const c = D.hits[n - 1]; this.later(tl, () => { this.nums.push({ txt: '斬', big: n, x: P.x, y: P.y - 110, t: 0, life: 1.1, seal: 'g斬', s: 64 + Math.min(40, n * 3) }); this.hooks.multi && this.hooks.multi(n); }); void c; }
    if (n >= 4 && this.rl('drumstick')) this.ink = Math.min(st.ink, this.ink + 30);
    this.best = Math.max(this.best || 0, n); this.run.bestStroke = Math.max(this.run.bestStroke || 0, n); if (D.ult) this.later(tl, () => { this.snd('ultend'); this.invertT = 0.16; this.shakeBy(22); this.stop = 0.14; });
    this.strokeEffects(pts, D, n, tl); this.hooks.stroke && this.hooks.stroke(n, D.loops.length);
  }
  power() { return (1 + V('hand', lvl(this, 'hand')) / 100) * (this.rl('album') ? 1.4 : 1); }
  technique(D, pts, tl, pow) {
    if (this.trial) return;
    const sk = this.run.skills, end = pts[pts.length - 1], dmg = this.st.dmg; this.run.moves = (this.run.moves || 0) + 1; this.q1('move', 1); this.hooks.move && this.hooks.move(D.mv); this.addUlt(2); this.snd('tech');
    if (D.mv === 'line') { const o = pts[Math.max(0, pts.length - 12)], a = Math.atan2(end.y - o.y, end.x - o.x); this.later(0.05, () => { const n = sk.m_line ? 3 : 1; for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * 0.24; this.shots.push({ x: end.x, y: end.y, vx: Math.cos(b) * 1500, vy: Math.sin(b) * 1500, r: 44, t: 0, life: 0.6, dmg: dmg * 1.3 * pow, hit: new Set(), k: 'wave', fire: !!sk.m_line }); } }); }
    if (D.mv === 'zig') D.corners.slice(0, 9).forEach((c, i) => this.later(0.06 + i * 0.07, () => { let b = null, bd = 290; for (const e of this.foes) if (!e.dead && e.born >= 0.5 && !e.down && !e.hide) { const s = e.segs ? e.segs.reduce((m, q) => (dist(q.x, q.y, c.x, c.y) < dist(m.x, m.y, c.x, c.y) ? q : m)) : e, d = dist(s.x, s.y, c.x, c.y); if (d < bd) { bd = d; b = e; } } const jumps = (sk.m_zig ? 2 : 0) + (lvl(this, 'chain') ? V('chain', lvl(this, 'chain')) : 0); if (b) this.zap(b, 1.3 * pow, jumps, null, new Set()); else this.bolt({ x: c.x + rnd(-90, 90), y: c.y - 520 }, c, 15); this.ringFx(c.x, c.y, 80, COL.blue); }));
    if (D.mv === 'spiral') { const c = centroid(pts.slice(-Math.ceil(pts.length * 0.6))); this.zones.push({ k: 'vortex', x: c.x, y: c.y, r: 330, t: 0, life: 0.75, seed: rnd(9) }); this.snd('whirl'); this.later(0.8, () => { this.boom(c.x, c.y, 230, 1.9 * pow, sk.m_spiral ? COL.blue : COL.seal); this.shakeBy(12); if (sk.m_spiral) this.area(c.x, c.y, 250, e => this.freeze(e, 1.8)); }); }
    if (D.mv === 'tri' && D.loops.length) { const poly = D.loops[0], c = centroid(poly); this.zones.push({ k: 'ward', poly, x: c.x, y: c.y, r: Math.sqrt(polyArea(poly) / Math.PI), t: 0, life: sk.m_tri ? 9 : 5, pow, seed: rnd(9) }); }
    if (D.mv === 'eight') { this.ink = Math.min(this.st.ink, this.ink + 35); if (sk.m_eight) D.loops.forEach((p, i) => this.ghost(p, 1.2 * pow, tl + 0.25 + i * 0.1, 'echo')); }
    if (D.mv === 'star') { this.invertT = 0.1; const f = this.foes.filter(e => !e.dead && e.born >= 0.5 && !e.hide); f.slice(0, 40).forEach((e, i) => this.later(0.1 + i * 0.04, () => { if (e.dead) return; const x = e.x, y = e.y; this.bolt({ x: x + 220, y: y - 640 }, { x, y }, 20, 1); this.ringFx(x, y, 110, COL.gold); this.bloom(x, y, 3); this.shakeBy(7); this.hurt(e, dmg * 2.6 * pow, { col: COL.gold, a: 2, kb: 120 }); })); }
  }
  bolt(a, b, w, gold) { const pts = [], n = 10, j0 = gold ? 0 : 26; for (let i = 0; i <= n; i++) { const j = i && i < n ? j0 : 0; pts.push({ x: lerp(a.x, b.x, i / n) + rnd(-j, j), y: lerp(a.y, b.y, i / n) + rnd(-j, j) }); } this.rib.push({ pts, zap: 1, gold, t: 0, life: 0.26, w }); this.snd(gold ? 'block' : 'zap'); }
  inWard(x, y) { for (const z of this.zones) if (z.k === 'ward' && inPoly(x, y, z.poly)) return true; return false; }
  strokeEffects(pts, D, n, tl) {
    const P = this.P, m = this.brush.m, end = pts[pts.length - 1], sk = this.run.skills;
    if (sk.wildfire) { const life = V('wildfire', sk.wildfire); for (let i = 2; i < pts.length; i += 4) this.zones.push({ k: 'fire', x: pts[i].x, y: pts[i].y, r: 34, t: -i * 0.004, life, seed: rnd(9) }); this.snd('burn'); }
    if (sk.quake) this.later(0.05, () => this.quake(end.x, end.y)); if (sk.d_ry) this.zones.push({ k: 'magma', x: end.x, y: end.y, r: 120, t: 0, life: 4, seed: rnd(9) });
    if (sk.tailwind) this.tailT = 2;
    if (m.twin) { const o = pts[0]; this.ghost(pts.map(p => ({ x: 2 * o.x - p.x, y: 2 * o.y - p.y })), m.twin, 0, 'twin'); }
    if (m.ret) { this.ghost(pts.slice().reverse(), m.ret, 0.16, 'ret'); this.later(0.16, () => { if (this.P.st !== 'dead' && !this.S && !this.D) { P.x = pts[0].x; P.y = pts[0].y; P.inv = Math.max(P.inv, 0.45); } }); }
    if (sk.echo) this.ghost(pts, V('echo', sk.echo) / 100, 0.5, 'echo'); if (sk.hyeonmu) this.ghost(pts.map(p => ({ x: 2 * end.x - p.x, y: 2 * end.y - p.y })).reverse(), 0.7, 0.12, 'shadow');
    if (sk.dragon && n >= 5) this.ghost(pts, 2.2, tl + 0.1, 'dragon'); if (sk.d_bk && n) for (let i = 0; i < 2; i++) this.later(tl + i * 0.1, () => this.zapNear(end.x, end.y, 1));
  }
  onHit(e, i, D) {
    const sk = this.run.skills; if (sk.ember) this.ignite(e); if (sk.frost) this.chill(e);
    if (sk.thunder && i % 3 === 2) this.zapNear(e.x, e.y, V('thunder', sk.thunder) / 100); if (sk.chain && i === 0) this.zapNear(e.x, e.y, Math.max(0.9, V('thunder', sk.thunder || 0) / 100)); void D;
  }
  seal(poly, D, mul) {
    const c = centroid(poly), sk = this.run.skills, area = polyArea(poly); let n = 0; const R = Math.sqrt(area / Math.PI), ins = [];
    for (const e of this.foes) { if (e.dead || e.born < 0.5 || e.down || e.hide) continue; if (e.segs ? e.segs.some(s => inPoly(s.x, s.y, poly)) : inPoly(e.x, e.y, poly)) ins.push(e); }
    for (const e of ins) { n++; if (sk.vein && !e.boss) { e.kx += (c.x - e.x) * 7; e.ky += (c.y - e.y) * 7; e.stun = Math.max(e.stun, V('vein', sk.vein)); } if (sk.beacon) this.ignite(e, 1); if (sk.blizzard) this.freeze(e, V('blizzard', sk.blizzard)); if (e.armor) { e.armor = 0; this.snd('clank'); this.puff(e.x, e.y, 14, COL.gold); } this.hurt(e, this.st.dmg * this.st.loop * mul, { loop: 1, sid: D.id, calm: D.calm }); this.addUlt(2); this.bump(); }
    for (const s of this.steles) if (s.n < s.need && inPoly(s.x, s.y, poly)) { s.n++; s.t = 1; n++; this.hooks.stele && this.hooks.stele(); if (s.n >= s.need) this.stampReveal(s.x, s.y, 700, 0.9); }
    for (const s of this.shots) if (s.foe && inPoly(s.x, s.y, poly)) { s.t = 99; this.puff(s.x, s.y, 2, COL.red); }
    if (sk.storm) this.zones.push({ k: 'storm', x: c.x, y: c.y, r: clamp(R, 90, 260), t: 0, life: V('storm', sk.storm), tick: 0 }); if (this.brush.m.loopInk && n) this.ink = Math.min(this.st.ink, this.ink + this.brush.m.loopInk);
    this.q1('seal', ins.length); for (const o of this.props.slice()) if (inPoly(o.x, o.y, poly)) this.breakProp(o);
    const s = clamp(R * 1.1, 90, 300); this.seals.push({ x: c.x, y: c.y, s, t: 0, poly, n }); this.stamps.push({ spr: n ? 'g印' : 'ring', x: c.x, y: c.y, s: s * 0.8, rot: rnd(-0.12, 0.12), col: COL.seal, a: n ? 0.5 : 0.16, rev: 0 }); this.stampReveal(c.x, c.y, R * 3.2, 0.5);
    if (n) { this.snd('seal'); this.stop = 0.07; this.shakeBy(8 + Math.min(8, n * 1.5)); this.run.seals += n; } this.hooks.seal && this.hooks.seal(n);
  }
  bump() { this.combo++; if (!(this.fever > 0) && !this.practice) this.run.fv = Math.min(100, (this.run.fv || 0) + (this.mod === 'frenzy' ? 2 : 1)); this.comboT = this.rl('bell') ? 5.2 : 3.2; this.run.maxCombo = Math.max(this.run.maxCombo || 0, this.combo); this.hooks.combo && this.hooks.combo(this.combo); }
  addUlt(v) { if (this.S?.ult || this.D?.ult) return; const b = this.run.ult; this.run.ult = Math.min(100, b + v * this.st.ult); if (b < 100 && this.run.ult >= 100) { this.snd('ultready'); this.hooks.ultReady && this.hooks.ultReady(); } }
  ghost(pts, mul, delay, kind) { const q = resample(pts.map(p => ({ x: clamp(p.x, 20, AW - 20), y: clamp(p.y, 20, AH - 20) })), 14); if (q.length < 2) return; this.ghosts.push({ pts: q, mul, t: -delay, i: 0, kind, hit: new Set(), spd: kind === 'dragon' ? 1500 : 3600 }); }
  ghostTick(raw) {
    for (const g of this.ghosts) { g.t += raw; if (g.t < 0 || g.done) { if (g.done) g.fade = (g.fade || 0) + raw; continue; } const to = Math.min(g.pts.length - 1, Math.floor((g.t * g.spd) / 14)); if (!g.i && g.kind === 'dragon') this.snd('roar'); if (!g.i && g.kind === 'echo') this.snd('slash', 0.3);
      const w = this.st.width * (g.kind === 'dragon' ? 0.9 : 0.5); while (g.i < to) { const a = g.pts[g.i], b = g.pts[++g.i]; for (const e of this.foes) if (!e.dead && e.born >= 0.5 && !e.down && !e.hide && !g.hit.has(e) && !e.loop && this.touch(e, a.x, a.y, b.x, b.y, w)) { g.hit.add(e); this.hurt(e, this.st.dmg * g.mul, { ghost: 1, a: Math.atan2(b.y - a.y, b.x - a.x), kb: 80 }); if (g.kind !== 'dragon') this.onHit(e, 1); this.slash(e.x, e.y, Math.atan2(b.y - a.y, b.x - a.x), 0.7); } }
      if (g.i >= g.pts.length - 1) { g.done = true; this.stampStroke(g.pts, w * 0.45, 0.22); } }
    this.ghosts = this.ghosts.filter(g => !(g.fade > 0.4));
  }

  // ---------------------------------------------------------------- damage
  hurt(e, d, o = {}) {
    if (e.dead || e.down || this.state === 'dead') return; const r = this.run, sk = r.skills; let crit = false;
    if (o.stroke || o.loop || o.ghost) { crit = !!o.calm || fx.chance(this.st.crit); if (crit) d *= this.st.critMul; }
    let k = 1; if (e.boss && e.t > 100) k += (e.t - 100) / 40 + ((e.t - 100) / 45) ** 2 + 2 * ((e.t - 100) / 60) ** 3; if (e.burn > 0) k += V('dancheong', sk.dancheong || 0) / 100; if (e.shock > 0) k += V('static', sk.static || 0) / 100; if (e.frz > 0) k += V('shatter', sk.shatter || 0) / 100; if (sk.mountain) k += (V('mountain', sk.mountain) * r.hp) / 100; if (sk.blank) k += (V('blank', sk.blank) * Math.min(5, Math.floor(this.calmT / 5))) / 100; if (sk.qilin) k += Math.min(0.7, r.gold / 400);
    if (this.rl('mirror') && (e.elite || e.boss)) k += 0.2; if (this.rl('bell')) k += Math.min(0.3, Math.floor(this.combo / 10) * 0.05); if (this.scarT > 0) k += 1; k += [0, 0.08, 0.16, 0.25][this.tier || 0]; if (this.rl('gourd') && r.hp <= 2) k += 0.45; d *= k;
    if (e.hitSeg?.weak && o.stroke) d *= 1.5; if (e.vuln) d *= e.vuln;
    if (e.shield > 0 && !o.loop && !o.dot && !o.pierce) { e.shield = 0; this.snd('block'); this.puff(e.x, e.y, 8, COL.blue); e.flash = -0.6; return; }
    if (e.armor && !o.loop) { d *= 0.25; if (!o.dot) { this.snd('clank'); this.puff(e.x, e.y, 5, COL.gold); } } if (e.loop && !o.loop) d *= 0.6;
    e.hp -= d; e.flash = o.dot ? Math.max(e.flash, 0.25) : 1; e.sq = 1; if (o.a !== undefined && !e.boss) { const kb = (o.kb || 100) / (e.elite ? 3 : 1); e.kx += Math.cos(o.a) * kb; e.ky += Math.sin(o.a) * kb; }
    if (e.flee) { const n = Math.min(4, 1 + Math.floor((d / e.max) * 8)); for (let i = 0; i < n; i++) this.coins.push({ x: e.x, y: e.y, vx: rnd(-260, 260), vy: rnd(-320, 0), t: 0, k: 'coin' }); }
    r.dmgDone += d; if (!o.dot || fx.chance(0.4)) this.num(Math.max(1, Math.round(d)), o.x ?? e.x, (o.y ?? e.y) - e.r, crit ? COL.gold : o.loop ? COL.seal : o.col || null, crit ? 1.5 : o.dot ? 0.55 : 1, crit);
    if (!o.dot && !o.loop) this.bleed(e, o.a ?? rnd(TAU), 3);
    if (sk.erase && !e.boss && e.hp > 0 && e.hp < (e.max * V('erase', sk.erase)) / 100 && !e.elite) { e.hp = 0; e.erased = true; } if (sk.d_rw && e.burn > 0 && e.frz > 0) { e.frz = 0; e.burn = 0; e.chill = 0; this.later(0.05, () => this.boom(e.x, e.y, 170, 2.2, COL.white)); }
    if (e.hp <= 0) { if (e.boss) { if (e.onDown && e.onDown()) return; this.bossDie(e); } else if (e.pair && e.pair2 && !e.pair2.dead && !e.pair2.down) { e.down = 3; e.hp = 1; this.puff(e.x, e.y, 8, COL.red); this.bleed(e, 0, 5); } else { this.kill(e, o); if (e.pair2 && e.pair2.down && !e.pair2.dead) this.kill(e.pair2, o); } }
  }
  kill(e, o) {
    if (e.dead) return; e.dead = true; if (this.fever > 0) { this.feverMax += 0.14; if (this.feverMax < 5) this.fever += 0.14; } if ((o.stroke || o.fling) && o.a !== undefined && (o.flingN || 0) < 4) { this.fling(e, o.a, o.sid || o.fling, o.flingN || 0); if (o.fling) { const s = (this.bowls ||= {}); if (s.id !== o.fling) { s.id = o.fling; s.n = 0; } if (++s.n === 5) this.hooks.bowl && this.hooks.bowl(); } }
    if (this.mod === 'burst' && !e.free && this.state === 'fight') this.later(0.12, () => this.boom(e.x, e.y, 150 + e.r, 0.85, COL.red)); if (e.flee && this.state === 'fight') { for (let i = 0; i < 26; i++) this.coins.push({ x: e.x, y: e.y, vx: rnd(-420, 420), vy: rnd(-460, 120), t: 0, k: 'coin' }); this.hooks.gotGoldie && this.hooks.gotGoldie(); }
    const r = this.run, sk = r.skills, ch = this.cfg.chapter % 4; this.killed++; r.kills++; r.score += Math.round(e.val * 10 * (1 + this.combo / 25)); this.snd('kill'); this.addUlt(1.6);
    const s = e.r * (e.elite ? 9 : 6.5) * rnd(0.85, 1.2); this.splat(e.x, e.y, s, [[0.1, 0.09, 0.12], [0.1, 0.12, 0.14], [0.13, 0.09, 0.07], [0.09, 0.1, 0.12]][ch], 0.62); this.stampReveal(e.x, e.y, e.r * 15, 0.75); this.bloom(e.x, e.y, e.elite ? 12 : 4);
    this.bleed(e, o.a ?? rnd(TAU), e.elite ? 26 : 9); for (let i = 0; i < 4; i++) this.part('drop' + i, e.x, e.y, rnd(-190, 190), rnd(-190, 190), rnd(18, 46), rnd(TAU), rnd(0.3, 0.55), this.pal.ink, 0.9);
    if (!e.free) { const g = (e.val * 0.25 + 0.14) * (this.mod === 'gold' ? 3 : this.mod === 'swarm' ? 0.5 : this.mod === 'giant' ? 2 : 1) * (this.fever > 0 ? 1.5 : 1) * (1 + V('goldust', sk.goldust || 0) / 100); let c = Math.floor(g) + (fx.chance(g % 1) ? 1 : 0); while (c-- > 0) this.coins.push({ x: e.x, y: e.y, vx: rnd(-150, 150), vy: rnd(-190, 60), t: 0, k: 'coin' }); if (fx.chance(e.elite ? 1 : 0.011) && r.hp < r.maxHp) this.coins.push({ x: e.x, y: e.y, vx: 0, vy: -90, t: 0, k: 'peach' }); }
    if (e.free) return; r.renewN = (r.renewN || 0) + 1; if (sk.renew && r.renewN >= V('renew', sk.renew)) { r.renewN = 0; this.heal(1); }
    if (sk.cracker && e.burn > 0) this.later(0.06, () => this.boom(e.x, e.y, 135, V('cracker', sk.cracker) / 100, COL.red)); if (sk.pool) this.zones.push({ k: 'pool', x: e.x, y: e.y, r: 74, t: 0, life: 5, seed: rnd(9) }); if (sk.d_rk) this.zones.push({ k: 'bfire', x: e.x, y: e.y, r: 72, t: 0, life: 3, seed: rnd(9) });
    if (sk.splash) { const n = V('splash', sk.splash); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd(1); this.shots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, r: 13, t: 0, life: 0.55, dmg: this.st.dmg * 0.45, hit: new Set([e]), k: 'ink' }); } } if (sk.shatter && e.frz > 0) { this.snd('ice'); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; this.shots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, r: 14, t: 0, life: 0.4, dmg: this.st.dmg * 0.6, hit: new Set([e]), k: 'ice' }); } }
    if (e.affix === 'split') for (let i = 0; i < 5; i++) this.spawn('blob', e.x + rnd(-60, 60), e.y + rnd(-60, 60), { fast: 1, free: 1 }); this.hooks.kill && this.hooks.kill(e);
  }
  bossDie(e) {
    e.dead = true; e.hp = 0; this.killed++; this.run.kills++; this.run.score += 2500 * (this.cfg.chapter + 1); this.snd('bossdie'); this.stop = 0.35; this.slow = 1.3; this.invertT = 0.22; this.shakeBy(30); this.tele = []; this.shots = []; this.S = null;
    for (const f of this.foes) if (f !== e && !f.dead) { f.free = 1; this.kill(f, {}); }
    for (let i = 0; i < 26; i++) this.later(i * 0.045, () => { const s = e.segs ? fx.pick(e.segs) : e, x = s.x + rnd(-130, 130), y = s.y + rnd(-110, 110); this.splat(x, y, rnd(180, 460), [0.1, 0.09, 0.12], 0.55); this.bloom(x, y, 9); this.stampReveal(x, y, 700, 0.6); this.bleed({ x, y, r: 30 }, rnd(TAU), 12); if (i % 4 === 0) this.shakeBy(14); });
    for (let i = 0; i < 24 + this.cfg.chapter * 4; i++) this.coins.push({ x: e.x, y: e.y, vx: rnd(-330, 330), vy: rnd(-360, 200), t: 0, k: 'coin' }); this.hooks.boss && this.hooks.boss(e, this.hitsTaken);
  }
  playerHit(x, y, n = 1, soft = 0) {
    const P = this.P, r = this.run; if (!soft && P.dodgeT > 0 && this.state === 'fight') this.moment(); if (P.inv > 0 || this.state !== 'fight' || P.st === 'dead' || this.S?.ult || this.D || this.god) return false;
    if (this.S) { this.ink = Math.min(this.st.ink, this.ink + this.S.used * 0.5); this.S = null; this.held = true; }
    const a = Math.atan2(P.y - y, P.x - x); P.vx = Math.cos(a) * 620; P.vy = Math.sin(a) * 620;
    if (this.ward > 0 || this.rope) { if (this.ward > 0) { this.ward = 0; this.wardT = 0; } else this.rope = false; P.inv = 1; this.snd('block'); this.ringFx(P.x, P.y, 130, COL.gold); return false; }
    r.hp -= n; this.hitsTaken++; if (this.quest && this.quest.id === 'nohit' && !this.quest.done) this.quest.fail = 1; r.hits++; P.inv = this.opt.assist ? 1.9 : 1.25; this.calmT = 0; this.combo = Math.floor(this.combo / 2); if (this.rl('scar')) this.scarT = 3; this.snd('hurt'); this.stop = 0.13; this.slow = 0.25; this.shakeBy(20); this.hurtT = 0.6; this.splat(P.x, P.y, 260, [0.72, 0.17, 0.11], 0.5); this.bleed(P, a, 16, COL.red); this.hooks.hurt && this.hooks.hurt();
    for (const s of this.shots) if (s.foe && dist(s.x, s.y, P.x, P.y) < 240) s.t = 99;
    if (r.hp <= 0) { if (r.skills.phoenix && !r.phoenixUsed) { r.phoenixUsed = 1; r.hp = Math.min(3, r.maxHp); P.inv = 2.5; this.boom(P.x, P.y, 420, 5, COL.red); for (let i = 0; i < 14; i++) { const q = (i / 14) * TAU; this.zones.push({ k: 'fire', x: P.x + Math.cos(q) * 200, y: P.y + Math.sin(q) * 200, r: 60, t: 0, life: 4, seed: i }); } this.hooks.toast && this.hooks.toast('phoenix'); }
      else if (r.revive) { r.revive = 0; r.hp = Math.min(2, r.maxHp); P.inv = 2.5; this.snd('ult'); this.boom(P.x, P.y, 320, 2, COL.gold); this.hooks.toast && this.hooks.toast('revive'); } else { r.hp = 0; P.st = 'dead'; this.state = 'dead'; this.stT = 0; this.told = false; this.S = null; this.snd('die'); this.slow = 1.6; this.invertT = 0.2; this.splat(P.x, P.y, 620, [0.1, 0.09, 0.12], 0.8); this.shots = []; this.tele = []; } }
    return true;
  }
  heal(n) { const r = this.run; if (r.hp >= r.maxHp) return; r.hp = Math.min(r.maxHp, r.hp + n); this.snd('heal'); for (let i = 0; i < 12; i++) this.part('petal', this.P.x + rnd(-30, 30), this.P.y + rnd(-20, 40), rnd(-30, 30), rnd(-120, -50), rnd(10, 18), rnd(TAU), rnd(0.6, 1), COL.pink, 1); }
  ignite(e, l) { const lv = Math.max(l || 0, lvl(this, 'ember'), 1); e.burn = 3; e.burnD = Math.max(e.burnD, (this.st.dmg * V('ember', lv)) / 300); }
  chill(e) { e.chillT = 2; if (e.frz > 0) return; e.chill = (e.chill || 0) + 1; if (e.chill >= 3) this.freeze(e, V('frost', lvl(this, 'frost')) || 1.2); }
  freeze(e, t) { if (e.boss) { e.chillT = 2; return; } e.frz = Math.max(e.frz, t * (e.elite ? 0.5 : 1)); e.chill = 0; this.snd('ice'); }
  quake(x, y) { const l = Math.max(1, lvl(this, 'quake')); this.snd('boom'); this.ringFx(x, y, 120 + l * 28, COL.yellow); this.area(x, y, 105 + l * 25, e => { this.hurt(e, (this.st.dmg * V('quake', l) * (lvl(this, 'd_yk') ? 1.4 : 1)) / 100, { col: COL.yellow, a: Math.atan2(e.y - y, e.x - x), kb: 150 }); if (!e.boss) e.stun = Math.max(e.stun, 0.5); }); }
  boom(x, y, r, mul, col) { this.snd('boom'); this.ringFx(x, y, r, col); for (let i = 0; i < 10; i++) this.part('flame', x, y, rnd(-260, 260), rnd(-260, 160), rnd(30, 60), rnd(-0.4, 0.4), rnd(0.25, 0.5), col, 0.9, 0); this.area(x, y, r, e => this.hurt(e, this.st.dmg * mul, { col, a: Math.atan2(e.y - y, e.x - x), kb: 160 })); this.shakeBy(5); }
  area(x, y, r, fn) { for (const e of this.foes.slice()) if (!e.dead && e.born >= 0.5 && !e.down && !e.hide) { if (e.segs) { const s = e.segs.find(q => dist(q.x, q.y, x, y) < r + q.r); if (s) fn(e); } else if (dist(e.x, e.y, x, y) < r + e.r) fn(e); } }
  zapNear(x, y, mul) { const c = this.foes.filter(e => !e.dead && e.born >= 0.5 && !e.down && !e.hide && dist(e.x, e.y, x, y) < 620); if (!c.length) return; this.zap(fx.pick(c), mul || 0.9, lvl(this, 'chain') ? V('chain', lvl(this, 'chain')) : 0, null, new Set()); }
  zap(e, mul, jumps, from, seen) {
    seen.add(e); const sk = this.run.skills; this.snd('zap'); const a = from || { x: e.x + rnd(-90, 90), y: e.y - 520 }, n = from ? 6 : 10, pts = []; for (let i = 0; i <= n; i++) { const j = i && i < n ? 26 : 0; pts.push({ x: lerp(a.x, e.x, i / n) + rnd(-j, j), y: lerp(a.y, e.y, i / n) + rnd(-j, j) }); } this.rib.push({ pts, zap: 1, t: 0, life: 0.26, w: from ? 9 : 15 });
    let m = mul; if (sk.d_rb) { if (e.burn > 0) m *= 2; this.ignite(e); } if (sk.static) { e.shock = 3; if (!e.boss) e.stun = Math.max(e.stun, 0.5); } if (sk.d_bw) this.freeze(e, 1.3); this.hurt(e, this.st.dmg * m, { col: COL.blue }); this.part('splat' + ((rnd(8)) | 0), e.x, e.y, 0, 0, 90, rnd(TAU), 0.2, COL.blue, 0.8);
    if (jumps > 0) { let b = null, bd = 300; for (const q of this.foes) if (!q.dead && !seen.has(q) && q.born >= 0.5 && !q.hide && !q.down) { const d = dist(q.x, q.y, e.x, e.y); if (d < bd) { bd = d; b = q; } } if (b) this.later(0.06, () => !b.dead && this.zap(b, mul * 0.85, jumps - 1, { x: e.x, y: e.y }, seen)); }
  }
  passives(dt) {
    if (this.state !== 'fight') return; const sk = this.run.skills, P = this.P; this.calmT += dt; this.scarT -= dt; if (this.hurtT > 0) this.hurtT -= dt;
    if (sk.ward && !this.ward && (this.wardT += dt) > V('ward', sk.ward)) { this.ward = 1; this.snd('block'); this.ringFx(P.x, P.y, 90, COL.gold); }
    if (sk.baekho && (this.tigerT -= dt) <= 0) { let b = null, bn = 0; for (const e of this.foes) if (!e.dead && e.born >= 0.5 && !e.hide) { let n = e.boss ? 3 : 1; for (const f of this.foes) if (dist(e.x, e.y, f.x, f.y) < 170) n++; if (n > bn) { bn = n; b = e; } } if (b) { this.tigerT = 7; const { x, y } = b; this.snd('roar'); this.part('tigerhead', x, y - 60, 0, 30, 200, 0, 0.7, COL.red, 0.9, 0); this.later(0.2, () => { this.part('claw', x, y, 0, 0, 340, rnd(-0.3, 0.3), 0.35, this.pal.ink, 1); this.shakeBy(10); this.area(x, y, 170, e => this.hurt(e, this.st.dmg * 3, { a: 0.6, kb: 200 })); }); } else this.tigerT = 1; }
    if (sk.d_yw && (this.snowT -= dt) <= 0) { this.snowT = 3; this.ringFx(P.x, P.y, 240, COL.white); this.area(P.x, P.y, 220, e => this.freeze(e, 1.3)); }
  }
  inPool(x, y) { for (const z of this.zones) if (z.k === 'pool' && dist(x, y, z.x, z.y) < z.r) return true; return false; }
  zonesTick(dt) {
    const P = this.P; for (const z of this.zones) { if (z.k === 'vortex') for (const e of this.foes) { if (e.dead || e.boss || e.born < 0.5 || e.hide || e.down) continue; const d = dist(e.x, e.y, z.x, z.y); if (d < z.r + 60 && d > 14) { const p = Math.min(d, 620 * dt * (e.elite ? 0.4 : 1)) / d; e.x += (z.x - e.x) * p; e.y += (z.y - e.y) * p; e.stun = Math.max(e.stun, 0.25); } } if (z.k === 'ward') for (const s of this.shots) if (s.foe && s.t < 90 && inPoly(s.x, s.y, z.poly)) { s.t = 99; this.puff(s.x, s.y, 2, COL.gold); } } for (const z of this.zones) { z.t += dt; if (z.t < 0) continue; z.tick = (z.tick || 0) - dt; if (z.tick > 0) continue; z.tick = z.k === 'storm' ? 0.38 : 0.25;
      if (z.k === 'fire' || z.k === 'magma' || z.k === 'bfire') this.area(z.x, z.y, z.r, e => { if (z.k === 'magma') this.hurt(e, this.st.dmg * 0.28, { dot: 1, col: COL.red }); if (z.k === 'bfire') this.hurt(e, this.st.dmg * 0.24, { dot: 1, col: COL.red }); this.ignite(e); }); else if (z.k === 'ward') { for (const e of this.foes) if (!e.dead && e.born >= 0.5 && !e.hide && !e.down && (e.segs ? e.segs.some(s => inPoly(s.x, s.y, z.poly)) : inPoly(e.x, e.y, z.poly))) { e.slowT = 0.35; this.hurt(e, this.st.dmg * 0.3 * z.pow, { dot: 1, col: COL.yellow }); } } else if (z.k === 'pool') this.area(z.x, z.y, z.r, e => (e.slowT = 0.35));
      else if (z.k === 'storm') { const c = []; this.area(z.x, z.y, z.r + 30, e => c.push(e)); if (c.length) this.zap(fx.pick(c), 0.7, V('chain', lvl(this, 'chain')), { x: z.x + rnd(-60, 60), y: z.y - 70 }, new Set()); }
      else if (z.foe && dist(P.x, P.y, z.x, z.y) < z.r * 0.85) this.playerHit(z.x, z.y); }
    this.zones = this.zones.filter(z => z.t < z.life);
  }
  teleTick(dt) { for (const t of this.tele) { if (t.own && (t.own.dead || t.own.down || t.own.frz > 0 || (t.own.stun > 0 && !t.own.boss))) { t.kill = 1; t.own.st = 0; t.own.stT = 0.6; continue; } t.t += dt; if (t.t >= t.dur) { t.kill = 1; t.fn && t.fn(t); } } this.tele = this.tele.filter(t => !t.kill); }
  warnLine(own, x, y, x2, y2, w, dur, fn) { const t = { k: 'line', own, x, y, x2, y2, w, t: 0, dur, fn }; this.tele.push(t); return t; }
  warnCircle(own, x, y, r, dur, fn) { const t = { k: 'circle', own, x, y, r, t: 0, dur, fn }; this.tele.push(t); return t; }
  strikeLine(x, y, x2, y2, w) { if (segDist(this.P.x, this.P.y, x, y, x2, y2) < w + 16) this.playerHit(x, y); }
  strikeCircle(x, y, r) { if (dist(this.P.x, this.P.y, x, y) < r + 8) this.playerHit(x, y); }
  shoot(x, y, a, sp, o = {}) { const k = this.cfg.shotSpeed || 1; this.shots.push({ x, y, vx: Math.cos(a) * sp * k, vy: Math.sin(a) * sp * k, r: o.r || 15, t: 0, life: o.life || 6, foe: true, hom: o.hom || 0, acc: o.acc || 0, k: o.k || 'b' }); }
  ring(x, y, n, sp, off = 0, o) { for (let i = 0; i < n; i++) this.shoot(x, y, (i / n) * TAU + off, sp, o); this.snd('shot'); }
  shotsTick(dt) {
    const P = this.P; for (const s of this.shots) { s.t += dt; if (s.hom) { const a = Math.atan2(P.y - s.y, P.x - s.x), sp = Math.hypot(s.vx, s.vy); s.vx += Math.cos(a) * s.hom * dt; s.vy += Math.sin(a) * s.hom * dt; const n = Math.hypot(s.vx, s.vy); s.vx *= sp / n; s.vy *= sp / n; } if (s.acc) { s.vx *= 1 + s.acc * dt; s.vy *= 1 + s.acc * dt; } s.x += s.vx * dt; s.y += s.vy * dt; if (s.x < 0 || s.y < 0 || s.x > AW || s.y > AH) s.t = 99;
      if (s.foe) { if (dist(s.x, s.y, P.x, P.y - 2) < s.r + 13 && this.playerHit(s.x, s.y)) s.t = 99; } else for (const e of this.foes) if (!e.dead && e.born >= 0.5 && !e.down && !e.hide && !s.hit.has(e) && this.touch(e, s.x, s.y, s.x, s.y, s.r)) { s.hit.add(e); if (s.fire) this.ignite(e); this.hurt(e, s.dmg, { col: s.k === 'gold' ? COL.gold : null, a: Math.atan2(s.vy, s.vx), kb: 60 }); if (s.k === 'gold') s.t = 99; } }
    this.shots = this.shots.filter(s => s.t < s.life);
  }
  coinTick(raw, dt) {
    const P = this.P, r = this.run, mag = this.state === 'clear' || r.skills.d_by ? 4000 : 150; for (const c of this.coins) { c.t += dt; const d = dist(c.x, c.y, P.x, P.y); if (c.t > 0.35 && (d < mag || c.mag || c.t > 7)) { const k = Math.min(1, dt * (this.state === 'clear' ? 9 : 7)); c.x = lerp(c.x, P.x, k); c.y = lerp(c.y, P.y, k); } else { c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= Math.exp(-5 * dt); c.vy *= Math.exp(-5 * dt); } c.x = clamp(c.x, 20, AW - 20); c.y = clamp(c.y, 20, AH - 20);
      if (d < 40 && c.t > 0.2) { c.dead = 1; if (c.k === 'peach') this.heal(1); else { r.gold++; r.goldTotal++; this.snd('coin'); if (this.state === 'fight') { if (r.skills.goldust) { const e = this.near(P.x, P.y, 700); if (e) { const a = Math.atan2(e.y - P.y, e.x - P.x); this.shots.push({ x: P.x, y: P.y, vx: Math.cos(a) * 900, vy: Math.sin(a) * 900, r: 14, t: 0, life: 0.9, dmg: this.st.dmg * 0.6, hit: new Set(), k: 'gold' }); } } if (r.skills.d_by) this.zapNear(P.x, P.y, 0.6); } } } }
    this.coins = this.coins.filter(c => !c.dead);
  }
  near(x, y, r) { let b = null; for (const e of this.foes) if (!e.dead && e.born >= 0.5 && !e.hide && !e.down) { const d = dist(e.x, e.y, x, y); if (d < r) { r = d; b = e; } } return b; }
  enemies(dt) {
    const P = this.P, F = this.foes; for (const e of F) {
      if (e.dead) continue; e.t += dt; e.flash *= Math.exp(-9 * Math.max(dt, 0.004)); if (e.sq) e.sq = Math.max(0, e.sq - Math.max(dt, 0.004) * 6); if (e.bounce > 0) e.bounce -= dt;
      if (e.born < 1) { e.born = Math.min(1, e.born + dt / (e.boss ? 1.6 : 0.75)); if (e.born < 1) continue; }
      if (e.down > 0) { e.down -= dt; if (e.down <= 0) { e.down = 0; e.hp = e.max * 0.6; e.born = 0.5; this.ringFx(e.x, e.y, 60, COL.red); } continue; }
      if (e.burn > 0) { e.burn -= dt; e.bt = (e.bt || 0) - dt; if (e.bt <= 0) { e.bt = 0.4; this.hurt(e, e.burnD * 0.4, { dot: 1, col: COL.red }); if (e.dead) continue; if (fx.chance(0.6)) this.part('flame', e.x + rnd(-e.r, e.r) * 0.6, e.y - rnd(e.r), 0, -70, rnd(18, 32), 0, 0.4, COL.red, 0.9, 0); } } else e.burnD = 0;
      if (e.shock > 0) e.shock -= dt; if (e.chillT > 0) e.chillT -= dt; else e.chill = 0; if (e.slowT > 0) e.slowT -= dt;
      e.x += e.kx * dt; e.y += e.ky * dt; const f = Math.exp(-7 * dt); e.kx *= f; e.ky *= f; const k = e.frz > 0 || e.stun > 0; if (e.frz > 0) e.frz -= dt; if (e.stun > 0) e.stun -= dt;
      const sl = (e.chillT > 0 ? 0.65 : 1) * (e.slowT > 0 ? 0.55 : 1); if (!k || e.boss) { if (e.boss) e.tick(dt * (e.chillT > 0 ? 0.85 : 1)); else { if (e.affix) this.affix(e, dt); AI[e.kind](this, e, dt * sl, P); } }
      if (!e.boss) { e.x = clamp(e.x, M, AW - M); e.y = clamp(e.y, M, AH - M); if (Math.abs(P.x - e.x) > 8 && !k) e.face = Math.sign(P.x - e.x); }
      if (!k && !e.hide && !e.soft && this.state === 'fight') { if (e.segs) { for (const s of e.segs) if (dist(s.x, s.y, P.x, P.y) < s.r + 10) { this.playerHit(s.x, s.y, 1, !this.striking(e, s)); break; } } else if (dist(e.x, e.y, P.x, P.y) < e.r + 12) this.playerHit(e.x, e.y, 1, !this.striking(e)); }
    }
    for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) { const a = F[i], b = F[j]; if (a.dead || b.dead || a.boss || b.boss || a.hide || b.hide) continue; const dx = b.x - a.x, dy = b.y - a.y, m = (a.r + b.r) * 0.92, d2 = dx * dx + dy * dy; if (d2 < m * m && d2 > 0.01) { const d = Math.sqrt(d2), p = ((m - d) / d) * Math.min(1, dt * 7) * 0.5; a.x -= dx * p; a.y -= dy * p; b.x += dx * p; b.y += dy * p; } }
    this.foes = F.filter(e => !e.dead);
  }
  affix(e, dt) { e.affT -= dt; if (e.affix === 'swift') e.sp = e.sp0 ? e.sp : ((e.sp0 = e.sp), e.sp * 1.5); if (e.affT > 0) return; e.affT = 3.2; if (e.affix === 'volley') this.ring(e.x, e.y, 9 + this.cfg.chapter * 2, 190, rnd(TAU)); if (e.affix === 'guard') { e.shield = 1; this.ringFx(e.x, e.y, 80, COL.blue); } }

  // ---------------------------------------------------------------- cosmetics
  camera(raw) {
    const P = this.P, c = this.cam, vw = this.vw || 1600, vh = this.vh || 900; let tx = P.x + P.vx * 0.16, ty = P.y + P.vy * 0.16; if (this.S) { tx = lerp(P.x, this.ctl.aim.x, 0.1); ty = lerp(P.y, this.ctl.aim.y, 0.1); } if (this.boss && !this.boss.dead) { tx = lerp(tx, this.boss.x, 0.22); ty = lerp(ty, this.boss.y, 0.22); }
    const pad = 70, lim = (v, view, A) => (view >= A + pad * 2 ? A / 2 : clamp(v, view / 2 - pad, A - view / 2 + pad)); tx = lim(tx, vw, AW); ty = lim(ty, vh, AH); if (this.trial) { tx = AW / 2; ty = AH / 2; } const k = this.S ? 1.5 : this.D ? 9 : 5.5; c.x = damp(c.x, tx, k, raw); c.y = damp(c.y, ty, k, raw); let z = this.S ? (this.S.ult ? 1.08 : 0.975) : this.D ? 1.02 : 1; if (this.state === 'dead') z = 0.72; if (this.trial) { z = Math.min(1, (vw * c.z) / 1420, (vh * c.z) / 860); } c.z = damp(c.z, z, 6, raw); if (this.state === 'clear') { const t = clamp((this.stT - 0.5) / 1.4), e = t * t * (3 - 2 * t); c.zc = e; } else c.zc = 0;
    this.shake = Math.max(0, this.shake - raw * 46); const s = this.shake * 0.55 * this.opt.shake; c.sx = Math.sin(this.t * 71) * s; c.sy = Math.cos(this.t * 83) * s;
  }
  shakeBy(v) { this.shake = Math.min(34, Math.max(this.shake, v)); }
  num(v, x, y, col, s, crit) { if (!this.opt.numbers) return; if (this.nums.length > 70) this.nums.shift(); this.nums.push({ v, x: x + rnd(-14, 14), y: y - rnd(8), t: 0, life: 0.75, col, s, crit }); }
  part(spr, x, y, vx, vy, s, rot, life, col, a = 1, flat = 1) { if (this.parts.length > 700) return; this.parts.push({ spr, x, y, vx, vy, s, rot, vr: rnd(-3, 3), t: 0, life, col, a, flat }); }
  puff(x, y, n, col) { for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(60, 330); this.part('drop' + ((rnd(4)) | 0), x, y, Math.cos(a) * v, Math.sin(a) * v, rnd(8, 24), rnd(TAU), rnd(0.2, 0.45), col); } }
  bleed(e, a, n, col) { for (let i = 0; i < n; i++) { const b = a + rnd(-0.7, 0.7), v = rnd(120, 620); this.part(fx.chance(0.5) ? 'dot' : 'drop' + ((rnd(4)) | 0), e.x, e.y, Math.cos(b) * v, Math.sin(b) * v, rnd(5, 20), rnd(TAU), rnd(0.2, 0.5), col || this.pal.ink); } }
  ringFx(x, y, r, col) { this.rib.push({ ring: 1, x, y, r, t: 0, life: 0.42, col }); }
  slash(x, y, a, s) { const L = 120 * s, off = rnd(-0.5, 0.5), dx = Math.cos(a + off), dy = Math.sin(a + off), nx = -dy * 18, ny = dx * 18; this.rib.push({ cut: 1, pts: [{ x: x - dx * L, y: y - dy * L }, { x: x + nx, y: y + ny }, { x: x + dx * L, y: y + dy * L }].reduce((o, p, i, A) => { if (i === 2) return o; const q = A[i + 1]; for (let k = 0; k < 5; k++) o.push({ x: lerp(p.x, q.x, k / 5), y: lerp(p.y, q.y, k / 5) }); return o; }, []), t: 0, life: 0.2, w: 9 * s }); }
  // paper stamps (persistent)
  stampDot(spr, x, y, s, a) { this.stamps.push({ spr, x, y, s, rot: rnd(TAU), col: [0.1, 0.09, 0.12], a, rev: 0 }); }
  splat(x, y, s, col, a) { const k = 'splat' + ((rnd(8)) | 0), rot = rnd(TAU); this.stamps.push({ spr: k, x, y, s: s * 0.72, rot, col, a: a * 0.5, rev: 0 }, { spr: k, x, y, s, rot, col, a: a * 0.55, rev: 0, delay: 0.07 }, { spr: 'soft', x, y, s: s * 1.3, rot: 0, col, a: 0.16, rev: 0, delay: 0.2 }); }
  stampReveal(x, y, s, rev) { this.stamps.push({ spr: 'soft', x, y, s: s * 0.7, rot: 0, col: [1, 1, 1], a: 1, rev, delay: 0.05 }, { spr: 'soft', x, y, s, rot: 0, col: [1, 1, 1], a: 1, rev: rev * 0.6, delay: 0.35 }); }
  stampStroke(pts, w, a) { this.stamps.push({ rib: pts, w, col: [0.1, 0.09, 0.12], a }); for (let i = 0; i < pts.length; i += 12) this.stampReveal(pts[i].x, pts[i].y, 260, 0.2); }
  bloom(x, y, n) { const ch = this.cfg.chapter % 4, sp = ['petal', 'leaf', 'maple', 'flake'][ch], cols = [[[0.9, 0.45, 0.5], [0.93, 0.62, 0.66]], [[0.2, 0.5, 0.45], [0.36, 0.6, 0.35]], [[0.82, 0.28, 0.12], [0.9, 0.55, 0.15]], [[0.3, 0.3, 0.3], [0.85, 0.3, 0.2]]][ch]; for (let i = 0; i < n; i++) { const a = rnd(TAU), d = rnd(30, 120); this.stamps.push({ spr: sp, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, s: rnd(22, 46), rot: rnd(TAU), col: fx.pick(cols), a: 0.75, rev: 0.4, delay: rnd(0.1, 0.7) }); } for (let i = 0; i < n; i++) this.part(sp, x, y, rnd(-130, 130), rnd(-170, -20), rnd(16, 28), rnd(TAU), rnd(0.7, 1.4), [COL.pink, COL.green, COL.red, [0.92, 0.88, 0.75]][ch]); }
  fxTick(raw, dt) {
    const k = Math.exp(-4.5 * dt); for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= k; p.vy *= k; p.rot += p.vr * dt; } this.parts = this.parts.filter(p => p.t < p.life); for (const n of this.nums) n.t += raw; this.nums = this.nums.filter(n => n.t < n.life);
    for (const r of this.rib) if (!r.D || this.D !== r.D) r.t += raw; this.rib = this.rib.filter(r => r.t < r.life); for (const s of this.seals) s.t += raw; this.seals = this.seals.filter(s => s.t < 0.7); for (const s of this.steles || []) s.t = Math.max(0, s.t - raw); if (this.invertT > 0) this.invertT -= raw;
  }
}
export { drawWarn };
