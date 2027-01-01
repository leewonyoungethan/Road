// A journey: chapter/step structure, doors, rewards, difficulty.
import { RNG, hashStr } from './util.js';
import { SKILLS, SK, RELICS, COLORS, CHAPTERS, EVENTS, META, RUSH, ALT, MODS } from './data.js';
import { PETS } from './pets.js';
import { save } from './save.js';

export const STEPS = 7; // 0..5 then the boss
export function newRun(o = {}) {
  const seed = o.seed ?? (Math.random() * 2 ** 31) | 0, m = o.daily ? {} : { ...save.meta }, asc = o.daily ? 2 : save.asc, hp = 5 + (m.hp || 0) + (save.opt.assist ? 3 : 0) - (asc >= 8 ? 1 : 0);
  const br = new RNG((seed ^ 0x1b0b) >>> 0), bosses = CHAPTERS.map((c, i) => { const a = ALT[i], v = br.next(); if (!a) return c.boss; const seen = o.daily || save.ach[c.boss]; return seen && v < (o.daily || save.ach[a] ? 0.5 : 0.8) ? a : c.boss; });
  return { bosses, rush: o.rush ? 1 : 0, gifts: o.rush ? 4 : 1, seed, rs: seed, daily: o.daily || null, chapter: 0, step: o.rush ? 6 : 0, skills: {}, relics: [], brush: o.daily ? ['basic', 'great', 'fine', 'ring', 'twin', 'return'][seed % 6] : save.brush, meta: m, asc, hp, maxHp: hp, gold: 25 * (m.gold || 0), goldTotal: 0, ult: 0, score: 0, kills: 0, strokes: 0, seals: 0, maxCombo: 0, bestStroke: 0, dmgDone: 0, hits: 0, time: 0, rerolls: (m.reroll || 0) + (o.daily ? 1 : 0), revive: m.revive || 0, panels: [], usedEvents: [], won: false, door: o.rush ? { type: 'boss', reward: 'boss' } : { type: 'battle', reward: 'any' }, phase: 'gift' };
}
export class Run {
  constructor(d) { this.d = d; this.rng = new RNG(d.rs); }
  sync() { this.d.rs = this.rng.s; }
  get chap() { return CHAPTERS[this.d.chapter % 4]; }
  get bossId() { const d = this.d; return d.rush ? RUSH[d.rush - 1][1] : (d.bosses && d.bosses[d.chapter % 4]) || this.chap.boss; }
  roomSeed() { return hashStr(`${this.d.rush || ''}${this.d.seed}/${this.d.chapter}/${this.d.step}`); }
  config() {
    const d = this.d, c = d.chapter, s = d.step, r = new RNG(this.roomSeed()), a = d.asc, loop = Math.floor(c / 4), base = this.chap.hp * (loop ? 5.2 * 1.7 ** (loop * 4 + (c % 4) - 4) / this.chap.hp : 1), type = d.door.type;
    const hp = base * (1 + 0.07 * s) * (a >= 1 ? 1.15 : 1) * (a >= 10 ? 1.25 : 1); let obj = 'kill'; if (type === 'battle' && (c > 0 || s > 1)) obj = r.weighted([['kill', 50], ['survive', 24], ['stele', 26]], q => q[1])[0]; if (type === 'boss') obj = 'boss';
    const mod = type === 'battle' ? d.door.mod || '' : ''; if (['swarm', 'giant', 'burst'].includes(mod)) obj = 'kill'; if (type === 'trial') obj = 'trial';
    const more = (a >= 7 ? 1.25 : 1) * (mod === 'swarm' ? 2.1 : mod === 'giant' ? 0.58 : 1.35); return { mod, goldie: type === 'battle' && (c > 0 || s > 1) && r.chance(0.2), chapter: c, step: s, type, obj, seed: r.next() * 1e9, hp, bossHp: (d.rush ? [0.85, 0.8, 0.65, 0.6, 0.5, 0.5, 0.5][d.rush - 1] : 1) * (loop ? 2.2 * 1.45 ** (c - 4) : 1) * (a >= 5 ? 1.25 : 1) * (a >= 1 ? 1.1 : 1), speed: (1.03 + 0.06 * Math.min(c, 8)) * (a >= 3 ? 1.15 : 1), shotSpeed: (a >= 9 ? 1.25 : 1) * (1 + 0.04 * Math.min(c, 5)), boss: this.bossId, props: mod === 'jars' ? 14 : type === 'boss' ? 2 : c || s ? r.int(2, 5) : 2, quest: type !== 'boss' && type !== 'trial' && (c > 0 || s > 0) && r.chance(0.7), budget: Math.round((type === 'elite' ? 10 + c * 3 : 22 + Math.min(c, 6) * 5 + s * 2.5) * more), cap: Math.min(mod === 'swarm' ? 36 : 24, Math.round((11 + Math.min(c, 6) * 2.5 + s * 0.7) * more * (obj === 'stele' ? 0.68 : 1))), time: 26 + Math.min(c, 4) * 3 };
  }
  doors() {
    const d = this.d, s = d.step, r = this.rng, rewards = () => { const own = COLORS.filter(c => this.count(c)); const bag = COLORS.map(c => [c, 2 + (own.includes(c) ? 2.2 : 0)]).concat([['neutral', 2.4], ['gold', 2], ['hp', 0.9]]); return r.weighted(bag, x => x[1])[0]; };
    const out = [], uniq = new Set(), battle = t => { let w, n = 0; do w = t === 'elite' ? 'seal' : rewards(); while (uniq.has(w) && n++ < 9); uniq.add(w); const o = { type: t, reward: w }; if (t === 'battle' && (d.chapter || s > 1) && r.chance(0.42)) { const m = r.pick(Object.keys(MODS).filter(k => !out.some(q => q.mod === k) && k !== d.lastMod)); o.mod = m; d.lastMod = m; } return o; };
    if (d.rush) return d.rested ? [{ type: 'boss', reward: 'boss' }] : [{ type: 'shop' }, { type: 'rest' }];
    if (s === 6) return [{ type: 'boss', reward: 'boss' }]; const el = r.chance(d.asc >= 2 ? 0.55 : 0.3);
    if (s === 1) out.push(battle('battle'), battle('battle'), battle('battle')); if (s === 2) out.push(battle('battle'), battle('elite'), r.chance(0.6) ? { type: 'event' } : battle('battle')); if (s === 3) out.push({ type: 'shop' }, { type: 'event' }, battle('battle')); if (s === 4) out.push(battle('battle'), battle('battle'), el ? battle('elite') : battle('battle')); if (s === 5) out.push({ type: 'rest' }, { type: 'shop' }); if (!out.length) out.push(battle('battle'));
    if ((s === 1 || s === 4) && (d.chapter || s > 1) && !d.trialCh?.[d.chapter] && r.chance(0.75)) { out[out.length - 1] = { type: 'trial', reward: 'seal' }; (d.trialCh ||= {})[d.chapter] = 1; }
    this.sync(); return out;
  }
  petOffer() { const p = this.rng.shuffle(PETS.map(q => q.id)).slice(0, 3); this.sync(); return p; }
  count(c) { return SKILLS.filter(k => k.c === c && this.d.skills[k.id]).length; }
  offer(color, n = 3, o = {}) {
    const d = this.d, r = this.rng, luck = 1 + 0.2 * (d.meta.luck || 0) + (d.relics.includes('pouch') ? 0.7 : 0) + (o.luck || 0), can = k => !(d.skills[k.id] >= k.max), w = k => [10, 4.5 * luck, 1.1 * luck * (d.chapter > 0 || o.luck ? 1 : 0.5)][k.r] * (d.skills[k.id] ? 1.25 : 1);
    if (color === 'gift') { const a = r.shuffle(['m_line', 'm_zig', 'm_spiral', 'm_tri', 'm_eight']), b = r.pick(['ember', 'thunder', 'frost', 'echo', 'quake', 'splash', 'chain', 'wildfire']); this.sync(); return [a[0], a[1], b]; }
    let pool = SKILLS.filter(k => k.r < 3 && can(k) && (color === 'any' ? true : k.c === color) && (k.r < 2 || o.legend || this.count(k.c) >= 2)); if (o.legend) pool = SKILLS.filter(k => k.r === 2 && can(k)); const out = []; while (out.length < n && pool.length) { const k = r.weighted(pool, w); out.push(k.id); pool = pool.filter(x => x !== k); }
    if (out.length < n) { let rest = SKILLS.filter(k => k.r < 2 && can(k) && !out.includes(k.id) && (k.c === 'neutral' || o.legend)); if (rest.length < n - out.length) rest = SKILLS.filter(k => k.r < 2 && can(k) && !out.includes(k.id)); while (out.length < n && rest.length) { const k = r.pick(rest); out.push(k.id); rest = rest.filter(x => x !== k); } }
    const duo = SKILLS.filter(k => k.r === 3 && !d.skills[k.id] && k.c.every(c => this.count(c) >= 2) && (color === 'any' || k.c.includes(color))); if (duo.length && !o.legend && r.chance(0.45 * luck)) out[r.int(0, Math.max(0, out.length - 1))] = r.pick(duo).id; this.sync(); return out;
  }
  relics(n = 3) { const p = this.rng.shuffle(RELICS.filter(x => !this.d.relics.includes(x.id) && !(x.id === 'knot' && !Object.keys(this.d.skills).length))).slice(0, n).map(x => x.id); this.sync(); return p; }
  addSkill(id) { const d = this.d; d.skills[id] = Math.min(SK[id].max, (d.skills[id] || 0) + 1); save.seenSkills[id] = 1; }
  upRandom() { const c = Object.keys(this.d.skills).filter(k => this.d.skills[k] < SK[k].max); if (!c.length) return null; const k = this.rng.pick(c); this.d.skills[k]++; this.sync(); return k; }
  addRelic(id) { const d = this.d; if (!id) return; d.relics.push(id); if (id === 'hat') { d.maxHp++; d.hp = Math.min(d.maxHp, d.hp + 2); } if (id === 'ledger') d.gold += 40; if (id === 'knot') { this.upRandom(); this.upRandom(); } }
  price(b) { const d = this.d; return Math.round(b * (d.relics.includes('ledger') ? 0.75 : 1) * (d.asc >= 4 ? 1.3 : 1) * (1 + 0.1 * Math.min(6, d.chapter))); }
  shop() { const r = this.rng, it = this.offer('any', 3).map(id => ({ k: 'skill', id, cost: this.price([38, 55, 95, 80][SK[id].r] + r.int(-4, 5)) })); for (const id of this.relics(2)) it.push({ k: 'relic', id, cost: this.price(70 + r.int(-5, 10)) }); it.push({ k: 'heal', cost: this.price(28) }); this.sync(); return it; }
  event() { let p = EVENTS.filter(e => !this.d.usedEvents.includes(e.id)); if (!p.length) { this.d.usedEvents = []; p = EVENTS; } const e = this.rng.pick(p); this.d.usedEvents.push(e.id); this.sync(); return e; }
  advance(door) { const d = this.d; d.door = door; d.phase = 'room'; }
  next() { const d = this.d; if (d.rush) { if (d.door.type === 'boss') { d.rush = Math.min(RUSH.length, d.rush + 1); d.chapter = RUSH[d.rush - 1][0]; d.rested = 0; d.phoenixUsed = 0; } else d.rested = 1; return; } d.step++; if (d.step >= STEPS) { d.step = 0; d.chapter++; d.phoenixUsed = 0; } }
  inkReward() { const d = this.d; return Math.max(5, Math.round(((d.rush ? d.rush * 11 - 16 : d.chapter * 24) + d.step * 3.2 + d.kills * 0.05 + (d.won ? 60 : 0)) * (1 + 0.12 * d.asc))); }
}
export const metaCost = id => { const m = META.find(q => q.id === id), l = save.meta[id] || 0; return l >= m.max ? null : m.cost(l); };
