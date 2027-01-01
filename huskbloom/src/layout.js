const { sin, cos, PI, hypot } = Math;
const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const shoreR = (a, s) => 55 + 3.2 * sin(a * 2 + s) + 2.2 * sin(a * 3 - s * 1.7) + 1.3 * sin(a * 5 + s * 2.3) + 0.6 * sin(a * 9 + s);
// Where the trees, bushes, rocks and the three great buds stand. Shared with the rules, so it has no drawing in it.
export function layout(seed) {
  const R = rng(seed * 7919 + 13), s = seed * 1.37, trees = [], bushes = [], rocks = [], buds = [], free = (x, z, d) => [...trees, ...rocks, ...buds].every((q) => hypot(q.x - x, q.z - z) > d + q.r);
  for (let i = 0; i < 3; i++) { const a = R() * 0.5 + (i * 2 * PI) / 3 + seed, r = 27 + R() * 9; buds.push({ x: cos(a) * r, z: sin(a) * r, r: 2, i }); }
  const put = (list, n, rr, gap, lo) => { for (let i = 0, k = 0; i < n && k < 4000; k++) { const a = R() * 2 * PI, r = lo + Math.sqrt(R()) * (shoreR(a, s) - 4 - lo), x = cos(a) * r, z = sin(a) * r; if (!free(x, z, gap)) continue; list.push({ x, z, r: rr, rot: R() * 2 * PI, k: 0.8 + R() * 0.5, h: R() }); i++; } };
  put(trees, 52, 0.55, 5.2, 9); put(rocks, 30, 0.9, 3, 8); put(bushes, 90, 0, 1.4, 6);
  return { trees, bushes, rocks, buds, s };
}

