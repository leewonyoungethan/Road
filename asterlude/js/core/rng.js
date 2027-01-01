// Deterministic RNG. Streams live inside the run state so a seed replays exactly.
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function next(holder, key) {
  let a = (holder[key] = (holder[key] + 0x6d2b79f5) | 0);
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export class Rng {
  constructor(holder, key) { this.h = holder; this.k = key; }
  f() { return next(this.h, this.k); }
  int(n) { return Math.floor(this.f() * n); }
  range(a, b) { return a + this.f() * (b - a); }
  pick(a) { return a[this.int(a.length)]; }
  chance(p) { return this.f() < p; }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  weighted(items, w) {
    let t = 0; for (const i of items) t += w(i);
    let r = this.f() * t;
    for (const i of items) { r -= w(i); if (r <= 0) return i; }
    return items[items.length - 1];
  }
}
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function randomSeed() { let s = ''; for (let i = 0; i < 8; i++) s += ABC[Math.floor(Math.random() * ABC.length)]; return s; }
