// A reasonable (not superhuman) driver used for balance runs, the attract mode and smoke tests.
import { clamp } from './rng.js';
import { WEAPONS } from './data.js';
export function botInput(run, skill = 1) {
  const p = run.p; let best = 0, bs = -1e9;
  for (let i = -5; i <= 5; i++) {
    const x = i * 2.2; let s = -Math.abs(x - p.x) * .12 - Math.abs(x) * .05;
    for (const c of run.traffic) { if (c.fly > 0 || c.held) continue; const dz = c.z - p.z; if (dz < -2 || dz > 55) continue; const o = Math.abs(c.x - x) - c.hx - 1; if (c.k === 'ramp') { if (o < 0) s += 2; } else if (o < .4) s -= p.boosting ? 0 : 9 * (1 - dz / 60); else if (o < 1.8) s += 1; }
    for (const z of run.zones) if (z.kind === 'lane' ? Math.abs(z.x - x) < z.w + 1.4 : Math.hypot(z.x - x, z.z - p.z) < z.r + 1.6) s -= 12 * skill;
    for (const o of run.orbs) { const dz = o.z - p.z; if (dz < -2 || dz > 18) continue; const t = Math.max(0, dz / Math.max(4, -o.rz)); if (Math.abs(o.x + o.vx * t - x) < 2.1) s -= 5 * skill; }
    for (const e of run.enemies) { const dz = e.z - p.z, dx = Math.abs(e.x - x); if (Math.abs(dz) < 14 && dx < e.r + 2) s -= (1.6 + e.def.dmg * .05) * (1 - Math.abs(dz) / 18) * skill; if (e.type === 'ox' && e.st && dz > 0 && dx < 3.6) s -= 10; }
    for (const q of run.pickups) { const dz = q.z - p.z; if (dz > -10 && dz < 45 && Math.abs(q.x - x) < run.radius * .7) s += (q.k === 'xp' ? .25 : q.k === 'chest' ? 5 : q.k === 'heal' ? (p.hp < p.max * .7 ? 5 : .5) : .5); }
    for (const g of run.gates) { const dz = g.z - p.z; if (dz > 0 && dz < 70 && Math.abs(g.x - x) < 2) s += 3; } for (const c of run.traffic) if (c.gold && Math.abs(c.x - x) < 2) s += 3;
    if (s > bs) { bs = s; best = x; }
  }
  const d = best - p.x; let close = 0; for (const e of run.enemies) if (Math.hypot(e.x - p.x, e.z - p.z) < 9) close++;
  const h = run.held, th = .5 + skill * .9; /* reaction limits how well it times the release */ const hook = h ? !(h.t > th && (skill < .8 || h.front)) : !!run.target && run.time % 6 < 2 + skill * 3;
  return { hook, x: clamp(d * .7, -1, 1), brake: false, nitro: run.heat >= 100 ? run.time % 1 > .5 : p.nitro > (p.boosting ? 2 : 60) && (run.night < 160 || close > 3 || p.nitro > run.nitroMax * .95 || p.boosting), dash: skill > .6 && Math.abs(d) > 5 && bs > -8 && p.dashes > 0 && run.rand() < .05 };
}
export function botChoose(run) {
  const p = run.pending;
  if (p.type === 'level') { const v = o => o.kind === 'evo' ? 99 : o.kind === 'weapon' ? (o.lvl > 1 ? 5 + o.lvl * .3 : run.weapons.length < 4 ? 4.6 : 3) : o.kind === 'passive' ? (run.weapons.some(w => WEAPONS[w.id].evo === o.id) ? 5.2 : 3.4) : 1; let b = 0; p.options.forEach((o, i) => { if (v(o) > v(p.options[b])) b = i; }); run.choose(b); }
  else if (p.type === 'stop') { while (run.p.hp < run.p.max * .6 && run.buy('repair')); for (let i = 0; i < 3; i++) run.buy('relic', i); while (run.buy('tune')); run.depart(run.rand.pick(p.routes)); }
  else if (p.type === 'win') return false;
  else if (p.type === 'dead') return false;
  else run.resolve();
  return true;
}
