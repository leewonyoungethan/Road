export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrap = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

/** Small seeded generator (mulberry32) so that a run can be replayed from its seed. */
export class RNG {
  constructor(seed) { this.s = seed >>> 0; }
  f() {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.f(); }
  int(n) { return Math.floor(this.f() * n); }
  pick(a) { return a[this.int(a.length)]; }
  chance(p) { return this.f() < p; }
  weighted(items, wf) {
    let sum = 0;
    for (const i of items) sum += wf(i);
    let r = this.f() * sum;
    for (const i of items) { r -= wf(i); if (r <= 0) return i; }
    return items[items.length - 1];
  }
}

export function hash2(x, y, s = 0) {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263 + (s | 0) * 1274126177;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function todaySeed(d = new Date()) {
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}
