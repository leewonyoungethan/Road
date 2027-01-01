import test from 'node:test'; import assert from 'node:assert/strict';
import { SPIRITS, pose } from '../js/core/spirits.js';
import { Run } from '../js/core/engine.js'; import { MYTHS, MYTH } from '../js/core/myths.js'; import { COMETS, CHARTS, TOOLS, ITEM } from '../js/core/items.js'; import { BOSSES, FINALS } from '../js/core/bosses.js'; import { PAT, PATTERNS, DECKS, TYPE_IDS } from '../js/core/data.js'; import { segHit, inside } from '../js/core/geom.js';

// A night with hand-placed stars: [x, y, colour, value, type]
function sky(list, opt = {}) {
  const r = Run.create({ seed: 'T', ...opt }); r.startNight(); const S = r.S; S.stars = []; S.sky = []; S.pile = []; S.gone = []; r._index();
  for (const [x, y, c, v, t] of list) { const s = r.addStar(c, v, t || null); Object.assign(s, { x, y, hx: x, hy: y }); S.sky.push(s.id); } return { r, S, ids: S.sky.slice() };
}
const sq = [[500, 300, 0, 2], [700, 300, 1, 2], [700, 500, 2, 2], [500, 500, 3, 2]];

test('geometry', () => { assert.ok(segHit({ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 2 }, { x: 2, y: 0 })); assert.equal(segHit({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 2 }), null); assert.ok(inside({ x: 1, y: 1 }, [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 0, y: 3 }])); });
test('every pattern is recognised', () => {
  const { r, ids } = sky(sq); const P = (i, c) => PATTERNS[r.evaluate(i.map(k => ids[k]), c).pid].id;
  assert.equal(P([0, 1], false), 'spark'); assert.equal(P([0, 1, 2, 3], false), 'river'); assert.equal(P([0, 1, 2], true), 'triangle'); assert.equal(P([0, 1, 2, 3], true), 'kite'); assert.equal(P([0, 2, 1, 3], false), 'knot'); assert.equal(P([0, 2, 1, 3], true), 'butterfly');
  const ring = n => Array.from({ length: n }, (_, i) => [900 + 150 * Math.sin(i * 2 * Math.PI / n), 450 - 150 * Math.cos(i * 2 * Math.PI / n), i % 5, 3]);
  const a = sky(ring(5)); assert.equal(a.r.evaluate(a.ids, true).pid, PAT.crown); assert.equal(a.r.evaluate([0, 2, 4, 1, 3].map(k => a.ids[k]), true).pid, PAT.starburst); const b = sky(ring(6)); assert.equal(b.r.evaluate(b.ids, true).pid, PAT.wheel);
});
test('scoring adds stars, enclosure and harmony exactly', () => {
  const { r, ids } = sky([...sq, [600, 400, 4, 9]]); const e = r.evaluate(ids.slice(0, 4), true); assert.deepEqual(e.enc, [ids[4]]); assert.equal(e.light, 40 + 8 + 9); assert.equal(e.res, 3); assert.equal(e.total, 171);
  const m = sky([[500, 300, 2, 1], [600, 300, 2, 2], [700, 300, 2, 3], [800, 300, 2, 4]]); const h = m.r.evaluate(m.ids, false); assert.ok(h.harm.mono && h.harm.ascent); assert.equal(h.light, 25 + 20 + 20 + 10); assert.equal(h.res, 2 + 3 + 3);
  const p = sky([[500, 300, 0, 5], [600, 300, 1, 5], [700, 300, 2, 5], [800, 300, 3, 5], [900, 300, 0, 5, 'prism']]); assert.ok(p.r.evaluate(p.ids, false).harm.spectrum);
});
test('weaving counts crossings with earlier threads', () => { const { r, S, ids } = sky([...sq, [400, 400, 0, 5], [800, 400, 0, 5]]); S.target = 1e9; r.cast(ids.slice(0, 4), true); const e = r.evaluate(ids.slice(4, 6), false); assert.equal(e.weaveX.length, 2); assert.equal(e.res, 1 + 4); });
test('star types', () => {
  const one = (t, v = 5) => { const q = sky([[500, 300, 0, v, t]]); return q.r.evaluate(q.ids, false); }; assert.equal(one('giant').light, 45); assert.equal(one('pulsar').res, 5); assert.equal(one('binary').light, 20); assert.equal(one('nova').res, 1.5); assert.equal(one('jewel').dust, 1);
  const g = sky([[400, 300, 0, 1], [1500, 700, 0, 1, 'ghost']]); assert.equal(g.r.pathLength(g.ids, false), 0); const d = sky([...sq, [600, 400, 0, 1, 'dark']]); assert.equal(d.r.evaluate(d.ids.slice(0, 4), true).res, 4.5);
});
test('preview equals the real cast and never mutates', () => {
  for (const d of MYTHS) { const { r, S, ids } = sky([...sq, [600, 400, 4, 9]]); S.target = 1e12; r.addMyth('tortoise'); r.addMyth(d.id); r.addMyth('mirror'); const before = JSON.stringify(S); const p = r.evaluate(ids.slice(0, 4), true); assert.equal(JSON.stringify(S), before, d.id + ' mutated in preview'); const q = r.cast(ids.slice(0, 4), true); assert.equal(q.r.total, p.total, d.id); assert.ok(Number.isFinite(q.r.total)); }
});
test('mirror copies the myth above and does not double its growth', () => { const { r, S, ids } = sky(sq); S.target = 1e9; r.addMyth('tortoise'); r.addMyth('mirror'); const e = r.cast(ids, true); assert.equal(S.myths[0].n, 8); assert.equal(e.r.light, 40 + 8 + 8 + 8); });
test('thread length, obstacles and cutter block links', () => {
  const { r, S, ids } = sky([[400, 200, 0, 1], [1500, 750, 0, 1], [700, 470, 0, 1], [1200, 470, 0, 1]]); assert.equal(r.canLink([ids[0], ids[1]], ids[2]), 'length'); S.curses = ['moon']; S.obstacle = { kind: 'moon', x: 960, y: 477, r: 135 }; assert.equal(r.canLink([ids[2]], ids[3]), 'obstacle'); r.addMyth('labyrinth'); assert.equal(r.canLink([ids[2]], ids[3]), null);
});
test('every curse survives a full night', () => {
  for (const b of [...BOSSES, ...FINALS]) { const r = Run.create({ seed: 'B' + b.id }); r.addMyth('moth'); r.addMyth('hare'); r.S.night = 2; r.S.actBoss = [b.id]; r.startNight(); r.S.target = 1e15; for (let i = 0; i < 9 && r.S.phase === 'night'; i++) { if (i === 1) r.turn(r.S.sky.slice(0, 1)); assert.ok(r.S.sky.length > 0, b.id); r.cast(r.S.sky.slice(0, 2), false); } assert.equal(r.S.phase, 'over', b.id); }
});
test('hollow, tyrant and warden void a cast', () => { const { r, S, ids } = sky(sq); S.curses = ['hollow']; assert.equal(r.evaluate(ids.slice(0, 2), false).total, 0); S.curses = ['tyrant']; assert.equal(r.evaluate(ids, true).total, 0); S.curses = ['warden']; S.nightPats = [PAT.kite]; assert.equal(r.evaluate(ids, true).total, 0); });
test('turn keeps threaded stars and replaces the rest', () => { const r = Run.create({ seed: 'K' }); r.startNight(); const keep = r.S.sky.slice(0, 3), old = r.S.sky.slice(3), n = r.S.drifts; const t = r.turn(keep); assert.deepEqual(r.S.sky.slice(0, 3), keep); assert.equal(r.S.sky.length, r.skySize); assert.ok(old.every(i => !r.S.sky.includes(i))); assert.equal(r.S.drifts, n - 1); assert.equal(t.added.length, 9); });
test('stars are conserved across casts and turns', () => { const r = Run.create({ seed: 'C' }); r.startNight(); r.S.target = 1e15; for (let i = 0; i < 4; i++) { if (r.S.drifts) r.turn([]); r.cast(r.S.sky.slice(0, 3), false); const all = [...r.S.sky, ...r.S.pile, ...r.S.gone].sort((a, b) => a - b); assert.equal(new Set(all).size, 45); assert.equal(all.length, 45); } });
test('all comets, charts and instruments work', () => {
  for (const d of [...COMETS, ...CHARTS]) for (const inNight of [true, false]) { const r = Run.create({ seed: 'I' + d.id }); if (inNight) r.startNight(); r.S.items = [d.id]; const n = r.S.stars.length, h = r.cometHand(); const o = r.useSlot(0, h); assert.ok(o, d.id); assert.equal(r.S.items.length, 0); if (d.destroy) assert.equal(r.S.stars.length, n - 2); if (d.dup) assert.equal(r.S.stars.length, n + 1); }
  const r = Run.create({ seed: 'X' }); r.S.tools = TOOLS.map(t => t.id); assert.equal(r.mythSlots, 6); assert.equal(r.castsMax, 5); assert.equal(r.interestCap, 10); assert.equal(r.price(10), 7);
});
test('oracle refuses when slots are full and the item is kept', () => { const r = Run.create({ seed: 'O' }); for (let i = 0; i < 5; i++) r.addMyth(MYTHS[i].id); r.S.items = ['oracle']; assert.equal(r.useSlot(0), null); assert.deepEqual(r.S.items, ['oracle']); });
test('market: buy, sell, reroll, packs, leave', () => {
  for (let k = 0; k < 40; k++) { const r = Run.create({ seed: 'M' + k }); r.startNight(); r.S.target = 1; r.cast(r.S.sky.slice(0, 3), false); assert.equal(r.S.phase, 'reward'); r.collect(); const S = r.S; S.dust = 200; r.reroll(); for (let i = 0; i < 3; i++) r.buy(i); r.buyTool(); for (const i of [0, 1]) { const p = r.buyPack(i); assert.equal(new Set(p.opts.map(o => o.id || JSON.stringify(o.star) + Math.random())).size, p.opts.length); const t = r.takePack(0); if (t.use) r.useItem(t.use, r.cometHand()); } assert.ok(S.dust >= 0); assert.equal(new Set(S.myths.map(m => m.id)).size, S.myths.length); if (S.myths[0]) { const d = S.dust; r.sellMyth(S.myths[0].uid); assert.ok(S.dust > d); } r.leaveMarket(); assert.equal(S.phase, 'select'); assert.equal(S.night, 1); }
});
test('same seed, same run; save round-trips mid-night', () => { const go = () => { const r = Run.create({ seed: 'SAME' }); r.startNight(); r.turn(r.S.sky.slice(0, 2)); return r; }; assert.deepEqual(go().save(), go().save()); const a = go(), b = Run.load(a.save()); a.S.target = b.S.target = 1e9; a.cast(a.S.sky.slice(0, 4), true); b.cast(b.S.sky.slice(0, 4), true); assert.deepEqual(a.save(), b.save()); });
test('every deck starts; a full journey can be won and continued endlessly', () => {
  for (const d of DECKS) for (const depth of [0, 8]) { const r = Run.create({ seed: 'D' + d.id, deck: d.id, depth }); let g = 0; while (r.S.phase !== 'won' && g++ < 400) { const S = r.S; if (S.phase === 'select') r.startNight(); else if (S.phase === 'night') { S.target = 1; const c = S.sky.slice(0, 5); r.cast(c, true); if (S.phase === 'over') { S.phase = 'night'; S.casts = 1; } } else if (S.phase === 'reward') r.collect(); else if (S.phase === 'market') r.leaveMarket(); } assert.equal(r.S.phase, 'won', d.id); r.goEndless(); r.leaveMarket(); assert.equal(r.S.act, 9); assert.ok(r.nightInfo(2).target > 1e5); }
});
test('locked myths never appear', () => { const locked = MYTHS.filter(m => m.r >= 2).map(m => m.id), r = Run.create({ seed: 'L', locked }); for (let i = 0; i < 500; i++) assert.ok(!locked.includes(r.rollMyth(r.rng('market')))); });
test('text is complete in both languages', () => { for (const o of [...MYTHS, ...COMETS, ...CHARTS, ...TOOLS, ...BOSSES, ...FINALS, ...DECKS, ...PATTERNS]) for (const k of ['name', 'desc']) { assert.equal(o[k].length, 2, o.id); assert.ok(o[k][0] && o[k][1]); assert.ok(/[가-힣]/.test(o[k][0]), o.id); assert.ok(!/[가-힣]/.test(o[k][1]), o.id); for (const t of o[k]) assert.equal((t.match(/<\w+>/g) || []).length, (t.match(/<\/\w+>/g) || []).length, o.id); } });

test('spirits wake, help later casts, and leave at dawn', () => {
  const r = Run.create({ seed: 'SP' }); r.startNight(); const S = r.S; S.target = 1e12; const ids = S.sky.slice(0, 2), plain = r.evaluate(ids, false).total;
  S.spirits = [PAT.crown]; assert.equal(r.evaluate(ids, false).res, 4); S.spirits = [PAT.spark]; assert.equal(r.evaluate(ids, false).light, plain + 15); const th = r.threadMax; S.spirits = [PAT.river]; assert.equal(r.threadMax, th + 250);
  S.spirits = [PAT.wheel]; r.addMyth('piper'); assert.equal(r.evaluate(ids, false).res, 1.3 * 1.3); S.spirits = []; const d = S.dust; S.spirits = [PAT.triangle]; r.cast(ids, false); assert.equal(S.dust, d + 2); assert.deepEqual(S.spirits, [PAT.triangle, PAT.spark]);
  r.addMyth('ark'); r.startNight(); assert.deepEqual(S.spirits, [PAT.spark]); S.myths = []; r.startNight(); assert.deepEqual(S.spirits, []);
  for (const q of SPIRITS) { assert.equal(PATTERNS[SPIRITS.indexOf(q)].id, q.pat); for (const t of [0, 0.7, 3]) assert.ok(pose(q, t).every(p => p.every(Number.isFinite))); for (const [a, b] of q.e) assert.ok(q.n[a] && q.n[b], q.id); }
});
test('shooting stars: two gifts a night, and the hunter grows', () => { const r = Run.create({ seed: 'W' }); r.startNight(); const m = r.addMyth('catcher'); assert.ok(r.catchWish()); assert.ok(r.catchWish()); assert.equal(r.catchWish(), null); assert.equal(Math.round(m.n * 100), 130); });
test('saves from before spirits still load', () => { const r = Run.create({ seed: 'OLD' }); r.startNight(); const o = r.save(); delete o.spirits; delete o.wishes; const q = Run.load(o); assert.equal(q.catchWish(), null); q.S.target = 1e12; assert.ok(q.cast(q.S.sky.slice(0, 3), false)); });
