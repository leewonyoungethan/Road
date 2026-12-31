import { hash2 } from './util.js';
// Roads are a warped grid. The ground shader evaluates the very same formula (see render/ground.js),
// so what the player sees and what the simulation knows never disagree.
export const ROAD = { S: 190, W: 6.2, A1: 26, F1: 0.021, A2: 9, F2: 0.057 };

export function roadX(k, z) {
  if (k === 0) { const e = Math.min(1, Math.abs(z) / 90); return e * (ROAD.A1 * Math.sin(z * ROAD.F1) + ROAD.A2 * Math.sin(z * ROAD.F2)); }
  return k * ROAD.S + ROAD.A1 * Math.sin(z * ROAD.F1 + k * 2.4) + ROAD.A2 * Math.sin(z * ROAD.F2 + k * 1.3);
}
export function roadZ(k, x) {
  return (k + 0.5) * ROAD.S + ROAD.A1 * Math.sin(x * ROAD.F1 + k * 1.7 + 1) + ROAD.A2 * Math.sin(x * ROAD.F2 + k * 3.1);
}
/** Approximate distance to the nearest road centre line. */
export function roadDist(x, z) {
  let best = 1e9;
  const kx = Math.round(x / ROAD.S), kz = Math.round(z / ROAD.S - 0.5);
  for (let i = -1; i <= 1; i++) {
    const a = roadX(kx + i, z), sa = (roadX(kx + i, z + 0.5) - a) * 2;
    best = Math.min(best, Math.abs(x - a) / Math.sqrt(1 + sa * sa));
    const b = roadZ(kz + i, x), sb = (roadZ(kz + i, x + 0.5) - b) * 2;
    best = Math.min(best, Math.abs(z - b) / Math.sqrt(1 + sb * sb));
  }
  return best;
}

export const STATION_CELL = 190;
/** One petrol station per road cell, set beside a north-south road. */
export function stationAt(cx, cz, seed) {
  if (cx === 0 && cz === 0) return null;
  const h = hash2(cx, cz, seed + 77);
  if (h < 0.28) return null;
  const z = (cz - 0.18 + 0.36 * hash2(cx, cz, seed + 5)) * STATION_CELL; // stays clear of the east-west roads at +0.5
  const side = hash2(cx, cz, seed + 9) < 0.5 ? -1 : 1;
  return { id: cx + ',' + cz, x: roadX(cx, z) + side * 15, z, side };
}

const CELL = 9;
export const PROP_CELL = CELL;
/** Deterministic prop for a grid cell, or null. s = scale; r = collision radius; hard = cannot be smashed. */
export function propAt(ix, iz, seed, map) {
  const h = hash2(ix, iz, seed);
  if (h > map.density) return null;
  const x = (ix + 0.15 + 0.7 * hash2(ix, iz, seed + 1)) * CELL;
  const z = (iz + 0.15 + 0.7 * hash2(ix, iz, seed + 2)) * CELL;
  if (x * x + z * z < 150) return null;
  const rd = roadDist(x, z);
  const roll = hash2(ix, iz, seed + 3);
  let acc = 0, kind = null;
  const near = rd < 10.5;
  for (const p of map.props) {
    if (!!p.road !== near) continue;
    acc += p.w;
    if (roll < acc) { kind = p; break; }
  }
  if (!kind || rd < (near ? 7.6 : 10.5)) return null;
  const cx = Math.round(x / STATION_CELL), cz = Math.floor(z / STATION_CELL);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const st = stationAt(cx + i, cz + j, seed);
    if (st && (st.x - x) ** 2 + (st.z - z) ** 2 < 260) return null;
  }
  const s = 0.75 + 0.6 * hash2(ix, iz, seed + 4);
  return { key: ix + ',' + iz, x, z, k: kind.k, s, r: kind.r * s, hard: !!kind.hard, loot: kind.loot || 0, a: hash2(ix, iz, seed + 6) * 6.283 };
}
