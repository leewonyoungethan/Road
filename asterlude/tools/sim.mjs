// Balance simulator: node tools/sim.mjs [runs] [skill] [deck] [depth]
import { Run } from '../js/core/engine.js';
import { MYTH } from '../js/core/myths.js';
import { ITEM } from '../js/core/items.js';
const [N = 20, skill = 400, deck = 'lighthouse', depth = 0] = process.argv.slice(2).map((v, i) => i === 2 ? v : +v);
function best(run, tries) {
  const S = run.S; let b = null;
  for (let t = 0; t < tries; t++) {
    if (t % 4 === 0 && S.sky.length > 5) { // star polygons and plain rings around a random centre
      const k = Math.min(S.sky.length, 4 + Math.floor(Math.random() * 4)), cx = 350 + Math.random() * 1220, cy = 165 + Math.random() * 625;
      const P = S.sky.map(i => run.byId.get(i)).sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)).slice(0, k);
      const mx = P.reduce((a, s) => a + s.x, 0) / k, my = P.reduce((a, s) => a + s.y, 0) / k; P.sort((a, b) => Math.atan2(a.y - my, a.x - mx) - Math.atan2(b.y - my, b.x - mx));
      const st = k % 2 && Math.random() < .7 ? 2 : 1, ids = []; for (let j = 0; j < k; j++) { const id = P[(j * st) % k].id; if (ids.length && run.canLink(ids, id)) break; ids.push(id); }
      const closed = ids.length > 2 && !run.canLink(ids, ids[0]); const r = run.evaluate(ids, closed); if (!b || r.total > b.v) b = { ids, closed, v: r.total, pid: r.pid }; continue;
    }
    const ids = [S.sky[Math.floor(Math.random() * S.sky.length)]]; let closed = false; const want = 2 + Math.floor(Math.random() * 7);
    while (true) {
      const a = run.byId.get(ids.at(-1));
      const c = S.sky.filter(i => !ids.includes(i)).map(i => [i, Math.hypot(run.byId.get(i).x - a.x, run.byId.get(i).y - a.y)]).sort((p, q) => p[1] - q[1]).slice(0, 6);
      if (ids.length > 2 && Math.random() < (ids.length >= want ? 0.9 : 0.15) && !run.canLink(ids, ids[0])) { closed = true; break; }
      if (ids.length >= want + 2 || !c.length) break;
      const nx = c[Math.floor(Math.random() * Math.random() * c.length)][0];
      if (run.canLink(ids, nx)) { if (ids.length > 2 && !run.canLink(ids, ids[0])) closed = true; break; }
      ids.push(nx);
    }
    const r = run.evaluate(ids, closed); const v = r.total; if (!b || v > b.v) b = { ids, closed, v, pid: r.pid };
  }
  return b;
}
function power(run) { // mean best cast over sample skies
  const c = Run.load(run.S); c.S.night = 0; let t = 0; for (let k = 0; k < 3; k++) { c.startNight(); t += best(c, 120).v; } return t / 3;
}
function play() {
  const run = Run.create({ deck, depth, seed: String(Math.random()) }), S0 = run; const log = [];
  for (let guard = 0; guard < 400; guard++) {
    const S = run.S;
    if (S.phase === 'select') run.startNight();
    else if (S.phase === 'night') {
      let i; while ((i = S.items.findIndex(x => ITEM[x].mode === 'now' && run.canUse(x))) >= 0) run.useSlot(i);
      if (S.items.length) { const d = ITEM[S.items[0]]; run.useSlot(0, S.sky.slice().sort((a, b) => (run.byId.get(b).v - run.byId.get(a).v) * (d.destroy ? -1 : 1)).slice(0, d.n)); continue; }
      let b = best(run, skill); const need = (S.target - S.score) / S.casts;
      while (S.drifts && b.v < need) { const pw = b; run.turn(pw.ids.slice(0, 3)); b = best(run, skill); }
      log.push([S.act, S.night, b.v, b.pid]); run.cast(b.ids, b.closed);
    } else if (S.phase === 'reward') run.collect();
    else if (S.phase === 'market') {
      for (let round = 0; round < 3; round++) {
        let base = power(run);
        for (let i = 0; i < S.market.wares.length; i++) {
          const w = S.market.wares[i]; if (!w) continue;
          if (w.k === 'myth' && S.dust >= run.wareCost(w)) {
            const t = Run.load(run.S); t.S.dust = 99; let sold = null;
            if (t.S.myths.length >= t.mythSlots) { // swap out the weakest
              let wk = [1e99]; for (const m of t.S.myths) { const u = Run.load(t.S); u.sellMyth(m.uid); const p = power(u); if (wk[0] === 1e99 || p > wk[0]) wk = [p, m.uid]; }
              sold = wk[1]; t.sellMyth(sold);
            }
            t.addMyth(w.id); const p = power(t);
            if (p > base * 1.08) { if (sold) run.sellMyth(sold); if (run.buy(i)) base = p; }
          } else if (w.k !== 'myth' && S.dust >= 8 && !run.buyCheck(w)) run.buy(i);
        }
        if (S.toolWare?.id && S.dust >= run.price(10)) run.buyTool();
        for (const k of [0, 1]) if (S.market.packs[k] && S.dust >= 9) { const P = run.buyPack(k); if (P) { const r = run.takePack(0); if (r?.err) S.pack = null; if (r?.use) run.useItem(r.use, run.cometHand().slice(0, 2)); } }
        if (S.dust >= 12 || (S.myths.length < 3 && S.dust >= 8)) run.reroll(); else break;
      }
      run.leaveMarket();
    } else break;
  }
  return { act: run.S.act, night: run.S.night, won: !!run.S.won, log, myths: run.S.myths.map(m => m.id), bosses: run.S.curses };
}
if (process.argv[6] === 'raw') { const a = []; for (let i = 0; i < 300; i++) { const r = Run.create({ seed: 'x' + i }); r.startNight(); a.push(best(r, skill)); } a.sort((x, y) => x.v - y.v); const h = {}; a.forEach(x => h[x.pid] = (h[x.pid] || 0) + 1); console.log('raw p10/50/90', a[30].v, a[150].v, a[270].v, h); process.exit(); }
const res = []; const t0 = Date.now(); for (let i = 0; i < N; i++) res.push(play());
const hist = {}; res.forEach(r => { const k = r.won ? 'WIN' : `a${r.act}n${r.night}${r.night === 2 ? ':' + r.bosses : ''}`; hist[k] = (hist[k] || 0) + 1; });
console.log(hist, 'ms/run', (Date.now() - t0) / N);
const A = {}; const P = {}; res.flatMap(r => r.log).forEach(([a, n, v, p]) => { (A[a] ||= []).push(v); (P[a] ||= {})[p] = (P[a][p] || 0) + 1; });
for (const a in A) { const s = A[a].sort((x, y) => x - y); console.log('act', a, 'median cast', s[s.length >> 1], 'p90', s[Math.floor(s.length * .9)], 'patterns', JSON.stringify(P[a])); }
const mw = {}; res.forEach(r => r.myths.forEach(m => { mw[m] ||= [0, 0]; mw[m][0]++; if (r.won) mw[m][1]++; })); console.log(Object.entries(mw).sort((a, b) => b[1][0] - a[1][0]).slice(0, 25).map(([k, v]) => k + ':' + v.join('/')).join(' '));
