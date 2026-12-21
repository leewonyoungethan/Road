// Checks every level is solvable with a single fixed light placement (riding shadows
// while dragging the light only adds more solutions), and reports how many placements work.
// Usage: node shadow/tools/solve.mjs
import { LEVELS, PLAYER, H, computeShadows, shadowSurfaces } from '../levels.js';

const { speed, jumpV: v, g } = PLAYER, hw = PLAYER.w / 2;
const SAFETY = 0.8;

function reach(dy) { // dy > 0: target is higher
  const disc = v * v - 2 * g * dy;
  if (disc < 0) return -1;
  return speed * ((v + Math.sqrt(disc)) / g) * SAFETY;
}

function solvable(level, light, t, starHits) {
  const plats = level.ledges.map((l) => ({ x0: l.x, x1: l.x + l.w, y: l.y }));
  for (const s of shadowSurfaces(computeShadows(level, light, t))) if (s.y < H && s.y > 20) plats.push(s);
  const goal = level.ledges.length - 1, seen = new Set([0]), q = [0];
  let won = false;
  while (q.length) {
    const a = plats[q.shift()];
    if (starHits) level.stars.forEach((st, k) => {
      const cy = a.y - 15; // player centre when standing
      if (st.x > a.x0 - 25 && st.x < a.x1 + 25 && st.y < cy + 24 && st.y > cy - 24 - 0.85 * (v * v) / (2 * g)) starHits[k] = true;
    });
    for (let j = 0; j < plats.length; j++) {
      if (seen.has(j)) continue;
      const b = plats[j], dy = a.y - b.y;
      const gap = Math.max(0, b.x0 - a.x1, a.x0 - b.x1) - 2 * hw;
      const r = reach(Math.max(dy, -400));
      if (r < 0 || dy > 0.9 * (v * v) / (2 * g)) continue;
      if (gap > r) continue;
      if (j === goal) { won = true; if (!starHits) return true; }
      seen.add(j); q.push(j);
    }
  }
  return won;
}

let ok = true;
LEVELS.forEach((lv, i) => {
  const L = lv.light, times = lv.objects.some((o) => o.move) ? [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4] : [0];
  let good = 0, total = 0, sample = null;
  const tAny = new Set();
  const configs = [];
  if (L.type === 'lamp') {
    const [x0, y0, x1, y1] = L.region;
    for (let x = x0; x <= x1; x += 10) for (let y = y0; y <= y1; y += 10) configs.push({ type: 'lamp', D: L.D, x, y });
    if (y0 === y1) for (let x = x0; x <= x1; x += 5) configs.push({ type: 'lamp', D: L.D, x, y: y0 });
  } else {
    for (let a = L.range[0]; a <= L.range[1]; a += 0.005) configs.push({ ...L, a });
  }
  const starOk = lv.stars.map(() => false);
  for (const c of configs) for (const t of times) {
    total++;
    const hits = []; solvable(lv, c, t, hits); hits.forEach((h, k) => { if (h) starOk[k] = true; });
    if (solvable(lv, c, t)) { good++; tAny.add(t); sample ??= { ...c, t }; }
  }
  const initial = solvable(lv, { ...L }, 0);
  const s = sample ? (sample.type === 'lamp' ? `lamp(${sample.x},${sample.y})` : `sun a=${(sample.a / Math.PI).toFixed(3)}π`) + ` t=${sample.t}` : '-';
  console.log(`${i + 1}. ${lv.name.padEnd(10)} ${good ? 'OK ' : 'NO!'} ${(100 * good / total).toFixed(1).padStart(5)}% of placements  e.g. ${s}${initial ? '  (WARN: solvable at start)' : ''}`);
  starOk.forEach((h, k) => { if (!h) { ok = false; console.log(`   ✗ star ${k + 1} at (${lv.stars[k].x},${lv.stars[k].y}) unreachable`); } });
  if (!good) ok = false;
});
process.exit(ok ? 0 : 1);
