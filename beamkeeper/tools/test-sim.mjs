// node tools/test-sim.mjs : rules that must always hold.
import assert from 'assert';
import { Game } from '../src/sim/sim.js';
import { OPTICS, RELICS, ENEMIES, OMENS, KEEPERS, ACHIEVEMENTS, LOG, START_OPTICS, SLOTS, TIDES } from '../src/sim/data.js';
import { build, playNight, makeRnd, run } from './bot.mjs';
let n = 0; const t = (name, f) => { f(); n++; console.log('ok  ', name); };
const fresh = (list = []) => { const g = new Game({ seed: 5 }); g.optics = []; list.forEach(([id, lv, slot, rot = 0]) => { const o = g.mk(id, lv, slot); o.rot = rot; g.optics.push(o); }); g.cap = 30; g.cacheOptics(); return g; };
const slot = (q, r) => SLOTS.findIndex((s) => s.q === q && s.r === r);
const tr = (g, a = 0) => { const s = []; g.trace(a, false, s, []); return s; };

t('there are 36 buoys and every one has a neighbour', () => { assert.equal(SLOTS.length, 36); assert(SLOTS.every((s) => s.near.length)); });
t('all text exists in both languages', () => { const two = (a) => assert(Array.isArray(a) && a.length === 2 && a[0] && a[1], JSON.stringify(a)); for (const D of [OPTICS, RELICS, ENEMIES, KEEPERS, ACHIEVEMENTS]) for (const k in D) { two(D[k].name); two(D[k].desc); } for (const k in OMENS) { two(OMENS[k].name); two(OMENS[k].bad); two(OMENS[k].good); } TIDES.forEach(two); });
t('numbers quoted in optic text come from the data', () => { for (const k in OPTICS) { const o = OPTICS[k], d = o.desc[0]; assert.equal(o.v.length, 3); if (d.includes('{b}')) assert(o.v.every((v) => v.b !== undefined)); if (d.includes('{a}')) assert(o.v.every((v) => v.a !== undefined)); } });
t('every locked optic is reachable through the logbook', () => { const all = new Set([...START_OPTICS, ...LOG.filter((x) => x[0] === 'o').map((x) => x[1])]); assert.deepEqual([...all].sort(), Object.keys(OPTICS).sort()); LOG.forEach(([k, id]) => assert((k === 'o' ? OPTICS : RELICS)[id])); });
t('a mirror turns the beam', () => { const s = tr(fresh([['mirror', 1, slot(1, 0), 3]])); assert.equal(s.length, 2); assert(Math.abs(s[1].dz - 1) < 1e-6); assert(Math.abs(s[1].P - 20 * 1.35) < 1e-6); });
t('a prism gives three beams, an orb six, a kaleidoscope seven', () => { for (const [id, k] of [['prism', 3], ['orb', 6], ['kaleido', 7]]) assert.equal(tr(fresh([[id, 1, slot(1, 0)]])).length, 1 + k); });
t('boosts add up along a chain', () => { const s = tr(fresh([['lens', 1, slot(1, 0)], ['lens', 1, slot(2, 0)]])); assert(Math.abs(s[2].P - 20 * 2.4) < 1e-6); });
t('light leaves every other gate', () => { const s = tr(fresh([['gate', 1, slot(1, 0)], ['gate', 1, slot(-1, 0)], ['gate', 1, slot(0, 1)]])); assert(s.some((q) => q.from === 1) && s.some((q) => q.from === 2)); });
t('a wall of splitters never exceeds the beam limit or hangs', () => { const g = fresh(SLOTS.slice(0, 18).map((_, i) => [['orb', 'kaleido', 'prism'][i % 3], 3, i])); g.relics = ['hall', 'second', 'worms']; g.recompute(); g.optics.forEach((o) => { o.seek = { x: 9, z: 9 }; }); const a = Date.now(), s = tr(g); assert(s.length <= 220); assert(s.every((q) => Number.isFinite(q.P + q.L + q.dx))); assert(Date.now() - a < 60); });
t('two equal optics merge, and merges cascade', () => { const g = fresh([['lens', 2, 0]]); g.pearls = 99; g.bench[0] = g.mk('lens', 1); g.addOptic('lens', 1); assert.equal(g.optics[0].lv, 3); assert(g.bench.every((b) => !b)); });
t('placing respects the anchor limit, and swapping always works', () => { const g = fresh([['lens', 1, 0]]); g.cap = 1; const p = g.addOptic('prism', 1); assert.equal(g.place(p, 5), false); assert.equal(g.place(p, 0), true); assert.equal(g.optics.length, 1); assert.equal(g.optics[0].id, 'prism'); assert(g.bench.some((b) => b && b.id === 'lens')); });
t('a saved run continues exactly as it would have', () => { const a = new Game({ seed: 9 }); a.startNight(); playNight(a, 0.5, makeRnd(1)); const j = JSON.parse(JSON.stringify(a)), b = Game.fromJSON(j), c = Game.fromJSON(j); for (const g of [b, c]) { build(g, 0.5, makeRnd(2)); g.startNight('calm'); playNight(g, 0.5, makeRnd(3)); } assert.deepEqual(JSON.parse(JSON.stringify(b)), JSON.parse(JSON.stringify(c))); assert.equal(b.night, 3); });
t('every relic, omen and keeper survives a night without breaking the numbers', () => {
  const cases = [...Object.keys(RELICS).map((r) => ({ relics: [r] })), ...Object.keys(OMENS).map((o) => ({ om: o })), ...Object.keys(KEEPERS).map((k) => ({ keeper: k }))];
  for (const c of cases) { const g = new Game({ seed: 3, keeper: c.keeper || 'haru' }); g.night = 7; g.relics = c.relics || []; ['ruby', 'sapphire', 'bell', 'prism', 'ember', 'vortex', 'storm', 'seeker'].forEach((id, i) => g.optics.push(g.mk(id, 2, SLOTS.findIndex((s, k) => k >= i * 3 && !g.optics.some((o) => o.slot === k))))); g.recompute(); g.hp = g.maxHp; g.startNight(c.om || 'calm'); playNight(g, 0.3, makeRnd(4), 1 / 20, 25); assert(Number.isFinite(g.hp + g.pearls + g.oil + g.stats.bestDps), JSON.stringify(c)); assert(g.enemies.every((e) => Number.isFinite(e.x + e.z + e.hp)), JSON.stringify(c)); }
});
t('every boss can be reached and ends its night, endless included', () => { for (const nn of [5, 10, 15, 20, 25, 30]) { const g = new Game({ seed: nn }); g.night = nn; g.startNight(); let k = 0; while (g.phase === 'night' && k++ < 9000) { g.hp = g.maxHp; if (k % 60 === 0) for (const e of g.enemies.slice()) g.hurt(e, e.max * 0.12, 'direct'); g.step(1 / 30, { aim: k * 0.02, focus: false }); } assert.notEqual(g.phase, 'night', 'night ' + nn); } });
t('a full run never throws', () => { for (let s = 100; s < 106; s++) run({ seed: s }, 0.5, 18); });
console.log(`${n} checks passed`);
