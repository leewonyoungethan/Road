// Plays many full runs with the bot and prints how they went. usage: node tools/balance.mjs [runs] [map] [night] [skill] [car] [garageLevel]
import { fork } from 'node:child_process';
import { cpus } from 'node:os';
import { Sim } from '../src/core/sim.js';
import { Bot } from '../src/core/bot.js';
import { GARAGE } from '../src/core/data.js';
const [n = 10, map = 'pine', night = 1, skill = 1, car = 'dusty', g = 0] = process.argv.slice(2);
const garage = {}; for (const k in GARAGE) garage[k] = Math.min(GARAGE[k].max, +g);
const play = (i) => {
  const s = new Sim({ seed: 1000 + i * 7, map, night: +night, car, garage }), b = new Bot(+skill); const lv = {}, boss = []; let ms = 0, peak = 0;
  while (!s.dead && !s.won && s.t < 1100) {
    const t0 = performance.now(); s.step(1 / 60, b.think(s, 1 / 60)); ms = Math.max(ms, performance.now() - t0); b.resolve(s); peak = Math.max(peak, s.enemies.length);
    for (const e of s.ev) { if (e.t === 'boss') boss.push(e.k + '@' + s.t.toFixed(0)); if (e.t === 'bossdown') boss.push('x' + s.t.toFixed(0)); }
    s.ev.length = 0; const m = Math.floor(s.t / 120); if (!(m in lv)) lv[m] = s.level;
  }
  return { won: s.won, dmg: s.dmgBy, row: [s.won ? 'WIN ' : 'dead', s.t.toFixed(0).padStart(4), 'lv' + s.level, 'k' + s.kills, 'ram' + s.ramKills, 'st' + s.stationsLit, 'evo' + s.evoCount, 'b' + s.boltsRun, 'pk' + peak, 'by ' + s.killedBy, 'lv/2m ' + Object.values(lv).join(','), boss.join(' '), ms.toFixed(1) + 'ms'].join(' ') };
};
if (process.send) process.on('message', (i) => process.send(play(i)));
else {
  const res = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(cpus().length, +n) }, () => new Promise((done) => {
    const w = fork(process.argv[1], process.argv.slice(2)); const go = () => (next < +n ? w.send(next++) : (w.kill(), done()));
    w.on('message', (r) => { res.push(r); go(); }); go();
  })));
  const agg = {}; for (const r of res) for (const k in r.dmg) agg[k] = (agg[k] || 0) + r.dmg[k];
  const tot = Object.values(agg).reduce((a, b) => a + b, 0);
  console.log(res.map((r) => r.row).join('\n')); console.log('win', res.filter((r) => r.won).length + '/' + n);
  console.log(Object.entries(agg).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + (v / tot * 100).toFixed(0) + '%').join('  '));
}
