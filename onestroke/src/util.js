// Small math / random toolbox shared by every module.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const ease = {
  outCubic: t => 1 - (1 - t) ** 3,
  inCubic: t => t * t * t,
  outQuint: t => 1 - (1 - t) ** 5,
  inOut: t => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  outBack: t => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
  outElastic: t => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
};

export class RNG {
  constructor(seed = 1) { this.s = seed >>> 0 || 1; }
  next() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  weighted(items, w) {
    let sum = 0; for (const it of items) sum += w(it);
    let r = this.next() * sum;
    for (const it of items) { r -= w(it); if (r <= 0) return it; }
    return items[items.length - 1];
  }
}
export const fx = new RNG(Date.now() & 0xffffffff); // cosmetic randomness only
export const rnd = (a = 1, b) => (b === undefined ? fx.next() * a : fx.range(a, b));
export const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

export const hex = h => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];

// --- geometry -------------------------------------------------------------
export function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const t = l ? clamp(((px - ax) * dx + (py - ay) * dy) / l) : 0;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
export function segHit(ax, ay, bx, by, cx, cy, dx, dy) {
  const rX = bx - ax, rY = by - ay, sX = dx - cx, sY = dy - cy;
  const d = rX * sY - rY * sX;
  if (Math.abs(d) < 1e-9) return null;
  const t = ((cx - ax) * sY - (cy - ay) * sX) / d, u = ((cx - ax) * rY - (cy - ay) * rX) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { t, u, x: ax + rX * t, y: ay + rY * t } : null;
}
export function polyArea(p) {
  let a = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j].x + p[i].x) * (p[j].y - p[i].y);
  return Math.abs(a / 2);
}
export function inPoly(x, y, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
export function centroid(p) {
  let x = 0, y = 0; for (const q of p) { x += q.x; y += q.y; }
  return { x: x / p.length, y: y / p.length };
}
export function resample(pts, step) {
  if (pts.length < 2) return pts.slice();
  const out = [{ x: pts[0].x, y: pts[0].y }];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = dist(a.x, a.y, b.x, b.y);
    if (!d) continue;
    let t = step - carry;
    while (t <= d) { out.push({ x: lerp(a.x, b.x, t / d), y: lerp(a.y, b.y, t / d) }); t += step; }
    carry = d - (t - step);
  }
  const l = pts[pts.length - 1], o = out[out.length - 1];
  if (dist(l.x, l.y, o.x, o.y) > step * 0.3) out.push({ x: l.x, y: l.y });
  return out;
}
export function chaikin(pts, n = 1) {
  for (; n > 0; n--) {
    if (pts.length < 3) return pts;
    const o = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      o.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    o.push(pts[pts.length - 1]); pts = o;
  }
  return pts;
}
export function pathLen(p) { let l = 0; for (let i = 1; i < p.length; i++) l += dist(p[i - 1].x, p[i - 1].y, p[i].x, p[i].y); return l; }
