import { Rng, hash, randomSeed } from './rng.js';
import { dist, segments, selfCrossings, crossingsBetween, inside, segCircle } from './geom.js';
import { FIELD, PATTERNS, PAT, HARMONIES, TYPES, TYPE_IDS, OMENS, DECKS, ACTS } from './data.js';
import { MYTHS, MYTH, RARITY } from './myths.js';
import { COMETS, CHARTS, ITEM, PACKS, PACK, TOOLS, TOOL } from './items.js';
import { BOSSES, FINALS, BOSS } from './bosses.js';
import { nameFor } from './naming.js';
import { SPIRITS } from './spirits.js';

export const VERSION = 1;
export const BASE = { thread: 1400, sky: 12, casts: 4, drifts: 3, myths: 5, items: 2, wares: 3, interest: 5, weave: 2 };
export const TARGETS = [500, 1100, 2400, 4800, 8500, 14000, 22000, 32000];
const clone = o => JSON.parse(JSON.stringify(o));

export class Run {
  constructor(S) { this.S = S; this._index(); }
  _index() { this.byId = new Map(this.S.stars.map(s => [s.id, s])); }
  static create({ seed, deck = 'lighthouse', depth = 0, locked = [], daily = false } = {}) {
    seed = (seed || randomSeed()).toUpperCase();
    const h = hash(seed + '|' + deck);
    const S = {
      ver: VERSION, seed, deck, depth, daily, locked, r: { sky: h, market: h ^ 0x51ab, misc: h ^ 0x9e37, omen: h ^ 0x1234, boss: h ^ 0x7777 },
      act: 1, night: 0, phase: 'select', dust: 4, myths: [], items: [], tools: [], levels: PATTERNS.map(() => 1), patCount: PATTERNS.map(() => 0),
      stars: [], nextId: 1, pile: [], gone: [], sky: [], hidden: [], casts: 0, drifts: 0, turned: 0, castNo: 0, nightPats: [], score: 0, target: 0,
      curses: [], curseColor: -1, muted: 0, obstacle: null, old: [], atlas: [], market: null, omens: [], bonusThread: 0, freeWares: false, endless: false,
      stats: { casts: 0, best: 0, bestName: null, weaves: 0, enclosed: 0, dust: 0, destroyed: 0, nights: 0, skips: 0 }, bossBag: [], actBoss: [], spirits: [], wishes: 0,
    };
    const run = new Run(S);
    const R = run.rng('misc');
    const cols = deck === 'abbey' ? [1, 2, 3] : [0, 1, 2, 3, 4];
    if (deck === 'broken') for (let i = 0; i < 45; i++) run.addStar(R.int(5), 1 + R.int(9));
    else if (deck === 'hermit') for (const c of cols) for (const v of [2, 4, 6, 8, 9]) run.addStar(c, v);
    else for (let k = 0; k < (deck === 'abbey' ? 2 : 1); k++) for (const c of cols) for (let v = 1; v <= 9; v++) if (!(deck === 'abbey' && k && v % 2)) run.addStar(c, v);
    if (deck === 'mine') S.dust += 12;
    if (deck === 'glass') R.shuffle(S.stars.slice()).slice(0, 8).forEach((s, i) => { s.t = TYPE_IDS[i % TYPE_IDS.length]; });
    if (deck === 'broken') S.items = [R.pick(COMETS).id, R.pick(COMETS).id];
    run.rollAct();
    return run;
  }
  rng(k) { return new Rng(this.S.r, k); }
  addStar(c, v, t = null) { const s = { id: this.S.nextId++, c, v, t, x: 0, y: 0 }; this.S.stars.push(s); this.byId?.set(s.id, s); return s; }

  // ── derived stats
  eachPass(fn) {
    const S = this.S;
    for (let i = 0; i < S.myths.length; i++) { const d = this.mythAt(i); if (d?.def.pass) fn(d.def.pass); }
    for (const t of S.tools) fn(TOOL[t].pass);
  }
  sum(k) { let n = 0; this.eachPass(p => { n += p[k] || 0; }); return n; }
  has(flag) { return this.S.myths.some((m, i) => this.mythAt(i)?.def.flag === flag); }
  curse(id) { return this.S.curses.includes(id) && !this.has('nocurse'); }
  // Resolve mirrors: returns {def, m (the state used), own (the myth that displays it)}.
  mythAt(i) {
    const S = this.S, own = S.myths[i]; if (!own) return null;
    if (S.muted === own.uid && S.phase === 'night') return null;
    let j = i; while (j >= 0 && MYTH[S.myths[j].id].copy) j--;
    if (j < 0) return null;
    return { def: MYTH[S.myths[j].id], m: S.myths[j], own, copy: j !== i };
  }
  // Spirits awake tonight, one entry per trigger.
  get awake() { const a = (this.S.phase === 'night' && this.S.spirits) || []; return this.has('piper') ? a.flatMap(p => [p, p]) : a; }
  get threadMax() {
    const S = this.S; let t = BASE.thread + this.sum('thread') + S.bonusThread; for (const p of this.awake) t += SPIRITS[p].thread || 0;
    if (S.deck === 'hermit') t -= 150; if (S.depth >= 3) t -= 100;
    if (this.curse('shears')) t *= 2 / 3;
    return Math.round(t);
  }
  get skySize() { return Math.max(4, BASE.sky + this.sum('sky')); }
  get castsMax() { const S = this.S; return Math.max(1, BASE.casts + this.sum('casts') + (S.deck === 'iceDome' ? 1 : 0) - (this.curse('impatient') ? 1 : 0)); }
  get driftsMax() { const S = this.S; return this.curse('frost') ? 0 : Math.max(0, BASE.drifts + this.sum('drifts') + (S.deck === 'lighthouse' ? 1 : 0) - (S.deck === 'spinner' ? 1 : 0) - (S.depth >= 6 ? 1 : 0)); }
  get mythSlots() { return BASE.myths + this.sum('myths') - (this.S.deck === 'iceDome' ? 1 : 0); }
  get itemSlots() { return BASE.items + this.sum('items'); }
  get weavePower() { return BASE.weave + this.sum('weave') + (this.S.deck === 'spinner' ? 3 : 0); }
  get interestCap() { return this.S.deck === 'glass' ? 0 : (this.S.depth >= 7 ? 3 : BASE.interest) + this.sum('interest'); }
  targetFor(act, night, boss) {
    const S = this.S, g = S.depth >= 5 ? 1.5 : S.depth >= 2 ? 1.25 : 1;
    let b = act <= 8 ? TARGETS[act - 1] : TARGETS[7] * Math.pow(2.2, act - 8) * Math.pow(1.25, (act - 8) * (act - 9) / 2);
    b *= Math.pow(g, (Math.min(act, 8) - 1) / 3.5 + (act > 1 ? 0.25 : 0));
    b *= [1, 1.5, 2][night];
    if (boss === 'devourer' || boss === 'unweaver') b *= 1.25;
    const mag = Math.pow(10, Math.max(0, Math.floor(Math.log10(b)) - 1));
    return Math.round(b / mag) * mag;
  }

  // ── act & night flow
  rollAct() {
    const S = this.S, R = this.rng('boss');
    const draw = () => {
      let bag = S.bossBag.filter(id => BOSS[id].min <= S.act);
      if (!bag.length) { S.bossBag = BOSSES.map(b => b.id); bag = S.bossBag.filter(id => BOSS[id].min <= S.act); }
      const id = R.pick(bag); S.bossBag.splice(S.bossBag.indexOf(id), 1); return id;
    };
    S.actBoss = [S.act % 8 === 0 ? R.pick(FINALS).id : draw()];
    if (S.depth >= 8 || S.act > 8) S.actBoss.push(draw());
    const O = this.rng('omen'); S.omens = [O.pick(OMENS).id, O.pick(OMENS).id];
  }
  nightInfo(n) { const S = this.S; const b = n === 2 ? S.actBoss : []; return { target: this.targetFor(S.act, n, b[0]), bosses: b, reward: this.baseReward(n), omen: S.omens[n] }; }
  baseReward(n) { return n === 0 && this.S.depth >= 1 ? 0 : [3, 4, 6][n]; }
  skipNight() {
    const S = this.S; if (S.night > 1) return null;
    const o = S.omens[S.night], R = this.rng('omen'); let info = null; S.stats.skips++;
    if (o === 'dust') this.gain(10);
    if (o === 'chart') { const p = R.int(PATTERNS.length); this.levelUp(p, 2); info = { pat: p }; }
    if (o === 'star') info = { stars: [0, 1].map(() => this.addStar(R.int(5), 3 + R.int(7), R.pick(TYPE_IDS))) };
    if (o === 'comet') { info = { items: [] }; for (let i = 0; i < 2 && S.items.length < this.itemSlots; i++) { const c = R.pick(COMETS).id; S.items.push(c); info.items.push(c); } }
    if (o === 'spool') S.bonusThread += 600;
    if (o === 'free') S.freeWares = true;
    S.night++; return { omen: o, info };
  }
  startNight() {
    const S = this.S, R = this.rng('sky');
    S.phase = 'night'; S.spirits = this.has('ark') ? (S.spirits || []).slice(-1) : []; S.wishes = 2; S.score = 0; S.castNo = 0; S.turned = 0; S.nightPats = []; S.old = []; S.hidden = []; S.muted = 0; S.obstacle = null;
    S.curses = S.night === 2 ? S.actBoss.slice() : [];
    S.target = this.nightInfo(S.night).target;
    S.curseColor = this.curse('blight') ? this._commonColor(R) : -1;
    S.casts = this.castsMax; S.drifts = this.driftsMax;
    const c = { x: (FIELD.x0 + FIELD.x1) / 2, y: (FIELD.y0 + FIELD.y1) / 2 };
    if (this.curse('moon')) S.obstacle = { kind: 'moon', ...c, r: 135 };
    if (this.curse('devourer')) S.obstacle = { kind: 'hole', ...c, r: 70 };
    S.pile = R.shuffle(S.stars.map(s => s.id)); S.gone = []; S.sky = [];
    this.refill();
    if (this.curse('veil')) S.hidden = R.shuffle(S.sky.slice()).slice(0, 5);
    this._mute();
  }
  _commonColor(R) { const n = [0, 0, 0, 0, 0]; this.S.stars.forEach(s => n[s.c]++); return R.weighted([0, 1, 2, 3, 4], i => n[i]); }
  _mute() { const S = this.S; S.muted = 0; if (this.curse('mute') && S.myths.length) S.muted = this.rng('sky').pick(S.myths).uid; }
  refill() {
    const S = this.S, R = this.rng('sky'), added = [];
    while (S.sky.length < this.skySize) {
      if (!S.pile.length) { if (!S.gone.length) break; S.pile = R.shuffle(S.gone); S.gone = []; }
      const id = S.pile.pop(), s = this.byId.get(id); if (!s) continue;
      this.place(s, R); S.sky.push(id); added.push(id);
    }
    return added;
  }
  place(s, R) {
    const S = this.S, others = S.sky.map(i => this.byId.get(i)), ob = S.obstacle;
    let best = null, bd = -1;
    for (let k = 0; k < 6; k++) {
      const p = { x: R.range(FIELD.x0, FIELD.x1), y: R.range(FIELD.y0, FIELD.y1) };
      if (ob && dist(p, ob) < ob.r + 45) continue;
      let d = 320; for (const o of others) d = Math.min(d, dist(p, o));
      for (const c of S.old) for (const q of c.pts) d = Math.min(d, Math.hypot(p.x - q[0], p.y - q[1]) * 2);
      d *= R.range(0.75, 1); // keep the sky irregular
      if (d > bd) { bd = d; best = p; }
    }
    best ||= { x: FIELD.x0, y: FIELD.y0 };
    s.x = s.hx = Math.round(best.x); s.y = s.hy = Math.round(best.y);
  }

  // ── thread rules
  cost(a, b) { return b.t === 'ghost' ? 0 : dist(a, b); }
  pathLength(ids, closed) {
    let L = 0; const p = ids.map(i => this.byId.get(i));
    for (let i = 1; i < p.length; i++) L += this.cost(p[i - 1], p[i]);
    if (closed && p.length > 2) L += this.cost(p[p.length - 1], p[0]);
    return L;
  }
  // Why a segment is not allowed, or null.
  blocked(a, b) {
    const S = this.S;
    if (S.obstacle && !this.has('nocurse') && segCircle(a, b, S.obstacle)) return 'obstacle';
    if (this.curse('cutter')) for (const c of S.old) if (crossingsBetween([[a, b]], this.oldSegs(c)).length) return 'cutter';
    return null;
  }
  oldSegs(c) { return segments(c.pts.map(p => ({ x: p[0], y: p[1] })), c.closed); }
  canLink(ids, next) { // next = id, or ids[0] to close
    const a = this.byId.get(ids[ids.length - 1]), b = this.byId.get(next); if (!a || !b) return 'none';
    if (ids.includes(next) && !(next === ids[0] && ids.length > 2)) return 'used';
    const why = this.blocked(a, b); if (why) return why;
    if (this.pathLength(ids, false) + this.cost(a, b) > this.threadMax + 0.5) return 'length';
    return null;
  }
  patternOf(n, closed, cross) {
    if (!closed) return cross ? PAT.knot : n >= 4 ? PAT.river : PAT.spark;
    if (cross >= 3) return PAT.starburst; if (cross) return PAT.butterfly;
    return n === 3 ? PAT.triangle : n === 4 ? PAT.kite : n === 5 ? PAT.crown : PAT.wheel;
  }
  patBase(pid, n) {
    const P = PATTERNS[pid], lv = this.S.levels[pid] - 1;
    return { l: P.l + P.gl * lv, r: P.r + P.gr * lv + (P.per && n > P.min ? P.per * (n - P.min) : 0) };
  }

  // Scores a thread. Pure when preview=true.
  evaluate(ids, closed, preview = true) {
    const S = this.S, path = ids.map(i => this.byId.get(i)), n = path.length;
    closed = closed && n > 2;
    const segs = segments(path, closed), selfX = selfCrossings(segs);
    const oldS = S.old.flatMap(c => this.oldSegs(c)), weaveX = crossingsBetween(segs, oldS);
    const pid = this.patternOf(n, closed, selfX.length);
    const on = new Set(ids), dull = s => s.c === S.curseColor && s.t !== 'prism' && this.curse('blight');
    const enc = closed ? S.sky.filter(i => !on.has(i)).map(i => this.byId.get(i)).filter(s => inside(s, path)) : [];
    const is = (s, c) => !dull(s) && (s.t === 'prism' || s.c === c);
    const ev = []; let light = 0, res = 0; const B = this.patBase(pid, n);
    const half = this.curse('thirst') ? 0.5 : 1;
    light = Math.ceil(B.l * half); res = Math.max(1, Math.ceil(B.r * half));
    ev.push({ k: 'pattern', pid, l: light, r: res, light, res });
    const push = (k, o, d) => { light += d.l || 0; res += d.r || 0; if (d.x) res *= d.x; ev.push({ k, ...o, ...d, light, res }); };
    // harmonies
    const harm = {};
    if (n >= 3) for (let c = 0; c < 5; c++) if (path.every(s => is(s, c))) harm.mono = true;
    { // spectrum: prisms fill in missing colours
      const set = new Set(); let pr = 0; for (const s of path) if (!dull(s)) s.t === 'prism' ? pr++ : set.add(s.c);
      if (n >= 5 && set.size + pr >= 5) harm.spectrum = true;
    }
    if (n >= 4) { let up = true, dn = true; for (let i = 1; i < n; i++) { if (path[i].v <= path[i - 1].v) up = false; if (path[i].v >= path[i - 1].v) dn = false; } if (up || dn) harm.ascent = true; }
    for (const k in harm) push('harm', { id: k }, { l: HARMONIES[k].l, r: HARMONIES[k].r });
    if (weaveX.length) push('weave', { pts: weaveX }, { r: this.weavePower * weaveX.length });
    let dust = 0;
    for (const p of this.awake) { const q = SPIRITS[p], d = { l: (q.l || 0) + (q.each || 0) * n, r: (q.r || 0) + (q.weave || 0) * weaveX.length, x: q.x || 0 }; if (q.dust) dust += q.dust; if (d.l || d.r || d.x || q.dust) push('spirit', { spirit: p, dust: q.dust || 0 }, d); }
    // myths (mirrors resolved). Preview works on copies so growth never leaks.
    const live = []; const shadow = new Map();
    for (let i = 0; i < S.myths.length; i++) {
      const a = this.mythAt(i); if (!a) continue;
      let m = a.m; if (preview) { if (!shadow.has(m.uid)) shadow.set(m.uid, { ...m }); m = shadow.get(m.uid); }
      live.push({ def: a.def, m, own: a.own, copy: a.copy });
    }
    let cur = null, curStar = null;
    const used = this.pathLength(ids, closed) / Math.max(1, this.threadMax);
    const c = {
      S, path, n, pid, closed, cross: selfX.length, weave: weaveX.length, enc, harm, used, is, castNo: S.castNo, first: S.castNo === 0, last: S.casts === 1,
      left: S.sky.length - n - enc.length, longSegs: segs.filter(s => dist(s[0], s[1]) >= 400).length,
      light: v => push('myth', { uid: cur.own.uid, sid: curStar?.id }, { l: v }), res: v => push('myth', { uid: cur.own.uid, sid: curStar?.id }, { r: v }),
      x: v => push('myth', { uid: cur.own.uid, sid: curStar?.id }, { x: Math.round(v * 100) / 100 }),
      grow: (m, v) => { if (!cur.copy) m.n = Math.round((m.n + v) * 100) / 100; },
    };
    const trigger = (s, i) => {
      if (dull(s)) { ev.push({ k: 'dull', sid: s.id, light, res }); return; }
      let times = 1 + (s.t === 'binary' ? 1 : 0);
      for (const a of live) if (a.def.retrig) { cur = a; times += a.def.retrig(c, a.m, s, i); }
      for (let t = 0; t < times; t++) {
        push('star', { sid: s.id, again: t > 0 }, { l: s.v + (s.t === 'giant' ? 30 : s.t === 'ghost' ? 10 : 0), r: s.t === 'pulsar' ? 4 : 0 });
        if (s.t === 'nova') push('star', { sid: s.id }, { x: 1.5 });
        if (s.t === 'jewel') { dust++; ev.push({ k: 'dust', sid: s.id, n: 1, light, res }); }
        curStar = s;
        for (const a of live) if (a.def.star) { cur = a; a.def.star(c, a.m, s); }
        curStar = null;
      }
    };
    path.forEach(trigger);
    const krak = this.has('kraken');
    for (const s of enc) {
      if (krak) trigger(s, -1); else if (dull(s)) continue; else push('star', { sid: s.id, enc: true }, { l: s.v });
      if (s.t === 'dark') push('star', { sid: s.id, enc: true }, { x: 1.5 });
      curStar = s; for (const a of live) if (a.def.enc) { cur = a; a.def.enc(c, a.m, s); } curStar = null;
    }
    for (const a of live) if (a.def.score) { cur = a; a.def.score(c, a.m); }
    let void_ = null;
    if (this.curse('hollow') && !closed) void_ = 'hollow';
    if (this.curse('tyrant') && n < 5) void_ = 'tyrant';
    if (this.curse('warden') && S.nightPats.includes(pid)) void_ = 'warden';
    const total = void_ ? 0 : Math.floor(light * res);
    return { pid, n, closed, light, res, total, ev, harm, enc: enc.map(s => s.id), selfX, weaveX, dust, void: void_, used, path, encStars: enc };
  }

  cast(ids, closed) {
    const S = this.S, out = { unraveled: 0, removed: [], destroyed: [], notes: [], swallowed: [], leveled: [] };
    if (S.phase !== 'night' || !ids.length || S.casts < 1) return null;
    closed = closed && ids.length > 2;
    if (this.curse('unweaver') && S.castNo > 0) { out.unraveled = Math.floor(S.score / 4); S.score -= out.unraveled; }
    const r = this.evaluate(ids, closed, false); out.r = r;
    const before = S.score; S.score += r.total; (S.spirits ||= []).push(r.pid); out.spirit = r.pid;
    if (SPIRITS[r.pid].turn && !this.curse('frost')) S.drifts += SPIRITS[r.pid].turn; out.before = before;
    this.gain(r.dust); if (this.curse('toll')) { out.toll = Math.min(S.dust, r.n); S.dust -= out.toll; }
    S.stats.casts++; S.stats.weaves += r.weaveX.length; S.stats.enclosed += r.enc.length; S.patCount[r.pid]++;
    const h = hash(ids.join() + S.seed + S.stats.casts);
    const rec = { pts: r.path.map(s => [Math.round(s.x), Math.round(s.y), s.c, s.v]), closed, pid: r.pid, name: nameFor(r.pid, r.path, r.harm.spectrum, h), total: r.total, act: S.act, night: S.night };
    if (r.total > S.stats.best) { S.stats.best = r.total; S.stats.bestName = rec.name; }
    S.old.push(rec); S.atlas.push(rec); out.rec = rec;
    const dead = new Set();
    const info = { ...r, first: S.castNo === 0, note: (m, t) => out.notes.push({ uid: m.uid, t }), destroy: s => dead.add(s.id), dust: (n, m) => { this.gain(n); out.notes.push({ uid: m.uid, t: [`별가루 +${n}`, `+${n} Stardust`], dust: n }); } };
    for (let i = 0; i < S.myths.length; i++) { const a = this.mythAt(i); if (a?.def.cast) a.def.cast(S, a.own, info); }
    const R = this.rng('misc');
    for (const s of r.path) if (s.t === 'nova' && R.chance(0.25)) dead.add(s.id);
    S.nightPats.push(r.pid); S.castNo++; S.casts--;
    const stay = closed && this.has('stay');
    const gone = new Set([...(stay ? [] : ids), ...r.enc, ...dead]);
    out.removed = [...gone]; out.destroyed = [...dead];
    S.sky = S.sky.filter(i => !gone.has(i)); S.hidden = S.hidden.filter(i => !gone.has(i) && !ids.includes(i));
    for (const i of gone) if (!dead.has(i)) S.gone.push(i);
    dead.forEach(i => this.destroy(i));
    if (S.obstacle?.kind === 'hole' && !this.has('nocurse')) {
      S.obstacle.r += 34;
      for (const i of S.sky.slice()) if (dist(this.byId.get(i), S.obstacle) < S.obstacle.r + 18) { S.sky.splice(S.sky.indexOf(i), 1); S.gone.push(i); out.swallowed.push(i); }
    }
    if (S.score >= S.target) { out.outcome = 'win'; this.endNight(out); }
    else if (S.casts < 1) { out.outcome = 'lose'; S.phase = 'over'; }
    else { out.added = this.refill(); this._mute(); if (!S.sky.length) { out.outcome = 'lose'; S.phase = 'over'; } }
    return out;
  }
  // A shooting star caught by hand: a small gift, at most two a night.
  catchWish() {
    const S = this.S; if (S.phase !== 'night' || !(S.wishes > 0)) return null; S.wishes--; const R = this.rng('misc'), k = this.curse('frost') ? R.int(8) : R.int(10);
    for (const m of S.myths) MYTH[m.id].wish?.(m);
    if (k > 7) { S.drifts++; return { turn: 1 }; } const n = k > 5 ? 3 : 1; this.gain(n); return { dust: n };
  }
  // Turn the sky: kept stars stay, the rest are swept away.
  turn(keep) {
    const S = this.S; if (S.phase !== 'night' || S.drifts < 1) return null;
    const k = new Set(keep), removed = S.sky.filter(i => !k.has(i));
    if (!removed.length) return null;
    S.drifts--; S.turned++;
    S.sky = S.sky.filter(i => k.has(i)); S.hidden = S.hidden.filter(i => k.has(i));
    // Swept stars go under the pile only after refilling, so a turn always shows new stars when it can.
    const added = this.refill(); S.gone.push(...removed); if (S.sky.length < this.skySize) added.push(...this.refill());
    return { removed, added };
  }
  destroy(id) {
    const S = this.S, s = this.byId.get(id); if (!s) return;
    S.stars = S.stars.filter(x => x.id !== id); this.byId.delete(id);
    for (const k of ['pile', 'gone', 'sky', 'hidden']) S[k] = S[k].filter(i => i !== id);
    S.stats.destroyed++; for (const m of S.myths) MYTH[m.id].destroyed?.(m);
  }
  gain(n) { this.S.dust += n; if (n > 0) this.S.stats.dust += n; }
  levelUp(p, n) { this.S.levels[p] += n; }

  endNight(out) {
    const S = this.S, lines = []; S.phase = 'reward'; S.stats.nights++; S.muted = 0;
    lines.push({ id: 'base', n: this.baseReward(S.night) });
    if (S.casts) lines.push({ id: 'casts', n: S.casts, k: S.casts });
    const over = S.score / S.target; if (over >= 2) lines.push({ id: 'over', n: over >= 4 ? 4 : 2, k: Math.floor(over) });
    const api = { dust: (n, m) => lines.push({ id: 'myth', uid: m.uid, myth: m.id, n }), enchantRandom: () => { const R = this.rng('misc'), a = S.stars.filter(s => !s.t); if (a.length) { const s = R.pick(a); s.t = R.pick(TYPE_IDS); lines.push({ id: 'enchant', star: { ...s }, n: 0 }); } } };
    for (let i = 0; i < S.myths.length; i++) { const a = this.mythAt(i); if (a?.def.night) a.def.night(S, a.own, api); }
    const int = Math.min(this.interestCap, Math.floor(Math.max(0, S.dust) / 5)); if (int) lines.push({ id: 'interest', n: int });
    S.reward = lines; S.bonusThread = 0;
    if (S.act === 8 && S.night === 2 && !S.endless) { S.won = true; out.victory = true; }
  }
  collect() {
    const S = this.S; if (S.phase !== 'reward') return; this.gain(S.reward.reduce((a, l) => a + l.n, 0)); S.reward = null;
    if (S.won && !S.endless) { S.phase = 'won'; return; }
    this.openMarket();
  }
  goEndless() { const S = this.S; S.endless = true; this.openMarket(); }

  // ── market
  price(base) { const S = this.S; return Math.max(1, Math.floor((base + (S.depth >= 4 ? 1 : 0)) * (1 - Math.min(0.5, this.sum('off'))))); }
  rollMyth(R, exclude = []) {
    const S = this.S, own = new Set([...S.myths.map(m => m.id), ...S.locked, ...exclude]);
    let pool = MYTHS.filter(m => !own.has(m.id)); if (!pool.length) pool = [MYTH.moth];
    const byR = [0, 1, 2, 3].filter(r => pool.some(m => m.r === r)), r = R.weighted(byR, x => RARITY[x].w);
    return R.pick(pool.filter(m => m.r === r)).id;
  }
  rollStar(R, special) { return { c: R.int(5), v: 1 + R.int(9), t: R.chance(special) ? R.pick(TYPE_IDS) : null }; }
  rollWares() {
    const S = this.S, R = this.rng('market'), out = [], n = BASE.wares + this.sum('wares'), ids = [];
    for (let i = 0; i < n; i++) {
      const k = R.weighted(['myth', 'comet', 'chart', 'star'], x => ({ myth: 60, comet: 20, chart: 20, star: this.sum('stars') ? 20 : 0 }[x]));
      if (k === 'myth') { const id = this.rollMyth(R, ids); ids.push(id); out.push({ k, id, cost: MYTH[id].cost }); }
      else if (k === 'star') { const s = this.rollStar(R, 0.8); out.push({ k, star: s, cost: s.t ? 4 : 2 }); }
      else { const it = R.pick(k === 'comet' ? COMETS : CHARTS); out.push({ k, id: it.id, cost: it.cost }); }
    }
    return out;
  }
  openMarket() {
    const S = this.S, R = this.rng('market'); S.phase = 'market';
    const newAct = S.night === 2 || !S.toolWare;
    if (newAct) { const pool = TOOLS.filter(t => !S.tools.includes(t.id)); S.toolWare = pool.length ? { id: R.pick(pool).id, cost: 10, act: S.act } : { id: null }; }
    S.market = { wares: this.rollWares(), packs: [R.pick(PACKS), R.pick(PACKS)].map(p => ({ id: p.id, cost: p.cost })), reroll: 0, bought: 0, free: this.sum('reroll') };
    if (S.freeWares) { S.freeWares = false; let a = 0, b = 0; for (const w of S.market.wares) { if (w.k === 'myth' && !a) a = w.cost = 0, a = 1; else if (w.k === 'comet' && !b) w.cost = 0, b = 1; } if (!a) S.market.wares[0] = { k: 'myth', id: this.rollMyth(R), cost: 0 }; }
  }
  rerollCost() { const M = this.S.market; return M.free > 0 ? 0 : 4 + M.reroll; }
  reroll() { const S = this.S, M = S.market, c = this.rerollCost(); if (S.dust < c) return false; S.dust -= c; if (M.free > 0) M.free--; else M.reroll++; M.wares = this.rollWares(); return true; }
  wareCost(w) { return w.cost === 0 ? 0 : this.price(w.cost); }
  addMyth(id) { const S = this.S; if (S.myths.length >= this.mythSlots) return null; const m = { uid: S.nextId++, id, n: MYTH[id].init ?? 0, paid: MYTH[id].cost }; S.myths.push(m); return m; }
  sellValue(m) { return Math.max(1, Math.floor((m.paid ?? MYTH[m.id].cost) / 2)); }
  sellMyth(uid) { const S = this.S, i = S.myths.findIndex(m => m.uid === uid); if (i < 0) return 0; const v = this.sellValue(S.myths[i]); S.myths.splice(i, 1); this.gain(v); return v; }
  sellItem(i) { const S = this.S, d = ITEM[S.items[i]]; if (!d) return 0; S.items.splice(i, 1); const v = Math.max(1, Math.floor(d.cost / 2)); this.gain(v); return v; }
  moveMyth(uid, dir) { const a = this.S.myths, i = a.findIndex(m => m.uid === uid), j = i + dir; if (i < 0 || j < 0 || j >= a.length) return false; [a[i], a[j]] = [a[j], a[i]]; return true; }
  // returns null or a reason
  buyCheck(w) {
    const S = this.S; if (S.dust < this.wareCost(w)) return 'dust';
    if (w.k === 'myth' && S.myths.length >= this.mythSlots && !MYTH[w.id].pass?.myths) return 'mythRoom';
    if ((w.k === 'comet' || w.k === 'chart') && S.items.length >= this.itemSlots) return 'itemRoom';
    return null;
  }
  buy(i) {
    const S = this.S, w = S.market.wares[i]; if (!w || this.buyCheck(w)) return null;
    S.dust -= this.wareCost(w); S.market.wares[i] = null; S.market.bought++;
    if (w.k === 'myth') return { myth: this.addMyth(w.id) }; if (w.k === 'star') return { star: this.addStar(w.star.c, w.star.v, w.star.t) };
    S.items.push(w.id); return { item: w.id };
  }
  buyTool() { const S = this.S, t = S.toolWare; if (!t?.id || S.dust < this.price(t.cost)) return null; S.dust -= this.price(t.cost); S.tools.push(t.id); S.market.bought++; const id = t.id; t.id = null; return id; }
  buyPack(i) {
    const S = this.S, p = S.market.packs[i]; if (!p || S.dust < this.price(p.cost)) return null;
    S.dust -= this.price(p.cost); S.market.packs[i] = null; S.market.bought++; const P = PACK[p.id], R = this.rng('market'), opts = [];
    while (opts.length < P.show) {
      if (P.of === 'star') opts.push({ k: 'star', star: this.rollStar(R, 0.45) });
      if (P.of === 'comet') { const c = R.pick(COMETS).id; if (!opts.some(o => o.id === c)) opts.push({ k: 'comet', id: c }); }
      if (P.of === 'chart') { const c = R.pick(CHARTS).id; if (!opts.some(o => o.id === c)) opts.push({ k: 'chart', id: c }); }
      if (P.of === 'myth') opts.push({ k: 'myth', id: this.rollMyth(R, opts.map(o => o.id)) });
    }
    S.pack = { id: p.id, opts }; return S.pack;
  }
  takePack(i) {
    const S = this.S, o = S.pack?.opts[i]; if (!o) return null;
    if (o.k === 'myth' && S.myths.length >= this.mythSlots) return { err: 'mythRoom' };
    S.pack = null;
    if (o.k === 'star') return { star: this.addStar(o.star.c, o.star.v, o.star.t) };
    if (o.k === 'myth') return { myth: this.addMyth(o.id) };
    return { use: o.id };
  }
  leaveMarket() {
    const S = this.S; for (const m of S.myths) MYTH[m.id].leave?.(m, S.market.bought); S.market = null;
    S.night++; if (S.night > 2) { S.night = 0; S.act++; this.rollAct(); }
    S.phase = 'select';
  }

  // ── items
  itemApi() { return { dust: n => this.gain(n), levelUp: (p, n) => this.levelUp(p, n), mythRoom: () => this.S.myths.length < this.mythSlots, giveMyth: () => this.addMyth(this.rollMyth(this.rng('misc'))) }; }
  canUse(id) { const d = ITEM[id]; return !d.can || d.can(this.S, this.itemApi()); }
  // Comet hand: in a night the sky itself is offered, otherwise eight random stars.
  cometHand() { const S = this.S; return S.phase === 'night' ? S.sky.slice() : this.rng('misc').shuffle(S.stars.map(s => s.id)).slice(0, 8); }
  useItem(id, targets = []) {
    const S = this.S, d = ITEM[id], res = { id, changed: [], destroyed: [] };
    if (d.mode === 'now') { if (!this.canUse(id)) return null; res.out = d.use(S, this.itemApi()); if (d.kind === 'chart') for (const m of S.myths) MYTH[m.id].chart?.(m); res.pat = d.pat; return res; }
    targets = targets.slice(0, d.n); if (!targets.length) return null;
    for (const t of targets) {
      const s = this.byId.get(t); if (!s) continue;
      if (d.destroy) { this.destroy(t); res.destroyed.push(t); }
      else if (d.dup) { const n = this.addStar(s.c, s.v, s.t); if (S.phase === 'night') { this.place(n, this.rng('sky')); S.sky.push(n.id); } res.changed.push(n.id); }
      else { d.apply(s); res.changed.push(t); }
    }
    return res;
  }
  useSlot(i, targets) { const S = this.S, id = S.items[i]; if (!id || !this.canUse(id)) return null; S.items.splice(i, 1); const r = this.useItem(id, targets); if (!r) S.items.splice(i, 0, id); return r; }

  save() { return clone(this.S); }
  static load(S) { return new Run(clone(S)); }
}
export { ACTS, DECKS };
