// Balance report: node tools/bots.mjs [runs] [skill] [garage 0|1] [midnight]
import { Run } from '../src/sim/game.js'; import { botInput, botChoose } from '../src/sim/bot.js'; import { CARS, GARAGE, LEGS } from '../src/sim/data.js';
const [n = 60, skill = 1, meta = 0, mid = 0] = process.argv.slice(2).map(Number);
const garage = {}; if (meta) for (const k in GARAGE) garage[k] = Math.round(GARAGE[k].max * meta);
const cars = Object.keys(CARS), legs = Array(7).fill(0), by = {}, pick = {}, carW = {}, causes = {}; let wins = 0, t = 0, lv = 0, k = 0, ms = 0, sp = 0, evo = 0; const bossT = {}, near = [], fun = {}; 
for (let i = 0; i < n; i++) {
  const car = cars[i % cars.length], r = new Run({ seed: 1000 + i * 77, car, garage, midnight: mid }); const t0 = performance.now(); let bs = 0, steps = 0;
  while (r.time < 2400) { if (r.pending) { if (!botChoose(r)) break; } { const inp = botInput(r, skill); for (let q = 0; q < 2 && !r.pending; q++) r.step(1 / 80, q ? { ...inp, dash: false } : inp); } steps++; near[r.leg] ||= [0, 0]; near[r.leg][0]++; near[r.leg][1] += r.night < 120; for (const e of r.drain()) { if (e.t === 'boss') bs = r.time; if (e.t === 'event') r.evN = (r.evN | 0) + 1; if (e.t === 'eventwin') r.evWin = (r.evWin | 0) + 1; if (e.t === 'bossdead') (bossT[e.id] ||= []).push(r.time - bs); } }
  ms += (performance.now() - t0) / steps; legs[r.leg + (r.won ? 1 : 0)]++; t += r.time; lv += r.level; k += r.kills; sp += r.sparks(); evo += r.evolved; for (const k of ['ods', 'perfects', 'bestChain', 'evWin', 'evN']) fun[k] = (fun[k] || 0) + (r[k] || 0) / n; if (r.won) wins++; else causes[r.cause] = (causes[r.cause] || 0) + 1;
  carW[car] ||= [0, 0, 0]; carW[car][0]++; carW[car][1] += r.won; carW[car][2] += r.leg + r.progress;
  const tot = Object.values(r.dmgBy).reduce((a, b) => a + b, 0); for (const w of r.weapons) { pick[w.id] ||= [0, 0]; pick[w.id][0]++; pick[w.id][1] += (r.dmgBy[w.id] || 0) / tot; }
}
const f = x => (+x).toFixed(2);
console.log(`runs ${n} win ${f(wins / n)} time ${f(t / n / 60)}m level ${f(lv / n)} kills ${f(k / n)} evolutions ${f(evo / n)} sparks ${f(sp / n)} ms/step ${(ms / n).toFixed(3)}`);
console.log('ended in leg', LEGS.map((l, i) => l.biome + ':' + legs[i]).join(' '), 'won:' + legs[5]); console.log('causes', causes);
console.log('boss s', Object.entries(bossT).map(([a, b]) => a + ':' + f(b.reduce((x, y) => x + y, 0) / b.length)).join(' '));
console.log('time with night <120m by leg', near.map(a => f(a[1] / a[0])).join(' '));
console.log('fun per run', Object.entries(fun).map(([a, b]) => a + ':' + f(b)).join(' ')); console.log('car win/avg leg', Object.entries(carW).map(([a, b]) => `${a}:${f(b[1] / b[0])}/${f(b[2] / b[0])}`).join(' ')); console.log('weapon dmg share', Object.entries(pick).map(([a, b]) => `${a}:${f(b[1] / b[0])}(${b[0]})`).join(' '));
