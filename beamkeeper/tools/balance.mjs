// node tools/balance.mjs [runs] [skill] [keeper] [tide] : plays full runs on all cores.
import { Worker, isMainThread, workerData, parentPort } from 'worker_threads';
import { cpus } from 'os';
import { run } from './bot.mjs';
import { START_OPTICS, LOG, RELICS } from '../src/sim/data.js';
// NEW=1 plays with only what a first-time player has unlocked.
const pool = process.env.NEW ? { optics: START_OPTICS, relics: Object.keys(RELICS).filter((r) => !LOG.some((l) => l[1] === r)) } : {};
if (!isMainThread) {
  const { seeds, skill, keeper, tide } = workerData;
  for (const seed of seeds) {
    const t = Date.now(), { g, log } = run({ seed, keeper, tide, ...pool }, skill);
    parentPort.postMessage({ seed, night: g.phase === 'over' ? g.night : 16, log, relics: g.relics, optics: g.optics.map((o) => [o.id, o.lv]), dmg: g.stats.dmg, ships: g.stats.ships, time: g.stats.time, ms: Date.now() - t, segs: g.stats.maxSegs });
  }
} else {
  const [N = 24, skill = 0.6, keeper = 'haru', tide = 0] = process.argv.slice(2);
  const C = cpus().length, res = [];
  await Promise.all([...Array(C)].map((_, c) => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { seeds: [...Array(+N)].map((_, i) => i + 1).filter((i) => i % C === c), skill: +skill, keeper, tide: +tide } });
    w.on('message', (m) => res.push(m)); w.on('error', no); w.on('exit', ok);
  })));
  const wins = res.filter((r) => r.night > 15);
  console.log(`${keeper} tide${tide} skill${skill}: win ${wins.length}/${res.length}  died at: ${res.filter((r) => r.night <= 15).map((r) => r.night).sort((a, b) => a - b).join(' ')}`);
  if (process.env.BRIEF) process.exit();
  console.log('night  reach   hp    dps   sec pearls optics');
  for (let n = 1; n <= 15; n++) {
    const l = res.map((r) => r.log[n - 1]).filter(Boolean); if (!l.length) break;
    const av = (k) => String(Math.round(l.reduce((a, b) => a + b[k], 0) / l.length)).padStart(6);
    console.log(String(n).padStart(5), String(l.length).padStart(6), av('hp'), av('dps'), av('t'), av('pearls'), av('cap'));
  }
  const tot = {}; let all = 0;
  for (const r of res) for (const k in r.dmg) { tot[k] = (tot[k] || 0) + r.dmg[k]; all += r.dmg[k]; }
  console.log('damage share:', Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / all * 100).toFixed(1)}`).join(', '));
  const rate = (get) => { const m = {}; for (const r of res) for (const k of new Set(get(r))) { (m[k] ||= [0, 0]); m[k][0]++; m[k][1] += Math.min(15, r.night - 1); } return Object.entries(m).filter((x) => x[1][0] >= 3).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]).map(([k, v]) => `${k}:${(v[1] / v[0]).toFixed(1)}(${v[0]})`).join(' '); };
  console.log('nights cleared with optic:', rate((r) => r.optics.map((o) => o[0])));
  console.log('with relic:', rate((r) => r.relics));
  console.log('ms/run', Math.round(res.reduce((a, r) => a + r.ms, 0) / res.length), 'sec/run', Math.round(res.reduce((a, r) => a + r.time, 0) / res.length), 'segs', Math.max(...res.map((r) => r.segs)));
}
