import { TAU, wrap, clamp } from './util.js';
import { WEAPONS } from './data.js';
/** A driver used for the title-screen demo, trailer capture and balance runs. skill 0..1 */
export class Bot {
  constructor(skill = 1) { this.skill = skill; this.out = { mx: 0, mz: -1, drift: false }; this.t = 0; this.dt = 0; this.a = 0; }
  think(sim, dt) {
    this.t -= dt; this.dt += dt;
    if (this.t > 0) return this.out;
    this.t = 0.12 + (1 - this.skill) * 0.3;
    const c = sim.car, N = 20; let best = -1e9, ba = this.a;
    for (let i = 0; i < N; i++) {
      const a = i / N * TAU, dx = Math.cos(a), dz = Math.sin(a); let s = Math.cos(a - this.a) * 2.2;
      for (const L of [5, 10, 17]) {
        const x = c.x + dx * L, z = c.z + dz * L; let danger = 0, food = 0;
        sim.near(x, z, 4, (e) => { danger += e.boss ? 30 : e.heavy ? 5 : (e.hp > c.spd * 2.6 ? 1.6 : 0.35); if (L > 5 && !e.boss) food += 0.5; });
        for (const b of sim.bullets) { const q = L / 15; if ((b.x + b.vx * q - x) ** 2 + (b.z + b.vz * q - z) ** 2 < 9) danger += 5; }
        for (const w of sim.tele) if ((w.x - x) ** 2 + (w.z - z) ** 2 < (w.r + 2) ** 2) danger += 7;
        s -= danger * (17 / L) * 0.55 * this.skill; s += food;
        for (let ix = -1; ix <= 1; ix++) { const p = sim.prop(Math.floor(x / 9), Math.floor(z / 9)); if (p && p.hard && !sim.broken.has(p.key) && (p.x - x) ** 2 + (p.z - z) ** 2 < 9) s -= 5; }
      }
      for (let g = 0; g < sim.gems.length; g += 1 + (sim.gems.length >> 6)) { const q = sim.gems[g], ex = q.x - c.x, ez = q.z - c.z, d = Math.hypot(ex, ez); if (d < 26 && (ex * dx + ez * dz) / d > 0.92) s += 5.5 / (3 + d) * Math.min(3, q.v); }
      for (const q of sim.items) { const ex = q.x - c.x, ez = q.z - c.z, d = Math.hypot(ex, ez); if (d < 45 && (ex * dx + ez * dz) / d > 0.92) s += q.k === 'chest' || q.k === 'relic' ? 14 : q.k === 'wrench' && c.hp < c.max * 0.6 ? 12 : 3; }
      const st = sim.nextStation; if (st && sim.nextStationD < 90) { const d = sim.nextStationD; if (((st.x - c.x) * dx + (st.z - c.z) * dz) / (d || 1) > 0.9) s += c.hp < c.max * 0.65 ? 16 : 5; }
      if (s > best) { best = s; ba = a; }
    }
    this.a = ba;
    const st = sim.nextStation; let mag = 1;
    if (st && sim.nextStationD < 32 && !sim.bosses.length && this.skill > 0.3) { const at = Math.atan2(st.z - c.z, st.x - c.x), d = sim.nextStationD; ba = d < 5 ? at + 1.3 : at; mag = d < 7 ? 0.4 : d < 16 ? 0.7 : 1; }
    const df = Math.abs(wrap(ba - c.a));
    const drift = mag < 1 ? false : c.drift ? sim.tier() < (this.skill > 0.6 ? 3 : 1) && c.driftT < 4 : c.hb <= 0.2 && sim.enemies.length > 8 && (df > 0.5 || sim.rng.chance(0.15 * this.skill));
    if (c.drift) { this.w = (this.w || 0) + this.dt; ba += Math.sin(this.w * 2.2) * 0.9; }
    this.dt = 0; this.out = { mx: Math.cos(ba) * mag, mz: Math.sin(ba) * mag, drift };
    return this.out;
  }
  resolve(sim) {
    while (sim.pending > 0) {
      const wants = new Set(sim.weapons.map((w) => WEAPONS[w.id].evo[0]));
      const v = (c) => (c.type === 'weapon' ? (c.lvl > 1 ? 5 + c.lvl * 0.5 : sim.weapons.length < 4 ? 5.5 : 3) : wants.has(c.id) ? (c.lvl === 1 ? 6 : 3.4) : ['dmg', 'xenon', 'capacitor', 'tank', 'bumper'].includes(c.id) ? 4 : 2.5) + sim.rng.f() * (this.skill > 0.6 ? 1 : 5);
      sim.choose(sim.rollChoices().sort((a, b) => v(b) - v(a))[0]);
    }
    while (sim.pendingChests.length) sim.openChest();
    while (sim.pendingRelic > 0) { sim.pendingRelic--; sim.take(sim.rollRelics()[0]); }
    if (sim.pendingShop) { sim.pendingShop = null; for (const it of sim.rollShop()) if (it.type !== 'repair' || sim.car.hp < sim.car.max * 0.6) sim.buy(it); }
  }
}
export { clamp };
