// Damage of each weapon alone (next to a level 1 headlight) over 60 s of the same wave. Columns: level 1, level 6, evolved.
import { Sim } from '../src/core/sim.js'; import { Bot } from '../src/core/bot.js'; import { WEAPONS } from '../src/core/data.js';
const run = (id, lvl, evo, t0) => { let tot = 0; for (let k = 0; k < 3; k++) { const s = new Sim({ seed: 50 + k }), b = new Bot(1); s.t = t0; s.bossIdx = 9; s.weapons = [{ id: 'headlight', lvl: 1, cd: 0 }]; if (id !== 'headlight') s.weapons.push({ id, lvl, evo, cd: 0 }); else Object.assign(s.weapons[0], { lvl, evo }); s.recalc();
  for (let i = 0; i < 2700; i++) { s.step(1 / 60, b.think(s, 1 / 60)); s.car.hp = s.car.max; s.pending = 0; s.pendingChests.length = 0; s.xp = 0; s.pendingShop = null; s.ev.length = 0; } tot += (s.dmgBy[id] || 0) / 45 / 3; } return tot.toFixed(0).padStart(6); };
for (const id in WEAPONS) console.log(id.padEnd(12), run(id, 1, false, 60), run(id, 6, false, 300), run(id, 6, true, 480));
