// Canvas-2D brush: every sprite in the game is painted with this at start-up.
import { RNG, TAU, clamp, lerp } from './util.js';

export const K = '#000', W = '#fff', R = '#f00', G = '#ff0'; // palette channels (ink, paper, accent, gold)

function spline(f) { // flat [x,y,...] -> dense catmull-rom
  const p = []; for (let i = 0; i < f.length; i += 2) p.push([f[i], f[i + 1]]);
  if (p.length < 2) return p;
  const o = [], n = p.length;
  for (let i = 0; i < n - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n - 1, i + 2)];
    const st = Math.max(3, Math.min(18, Math.hypot(c[0] - b[0], c[1] - b[1]) / 5 | 0));
    for (let k = 0; k < st; k++) {
      const t = k / st, t2 = t * t, t3 = t2 * t;
      o.push([0, 1].map(m => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t2 + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t3)));
    }
  }
  o.push(p[n - 1]); return o;
}

export class Painter {
  constructor(ctx, seed, boil = 0, wob = 0.9) { this.c = ctx; this.r = new RNG(seed); this.b = new RNG(seed * 31 + boil * 977 + 5); this.wob = wob; }
  j(a = 1) { return (this.b.next() - 0.5) * 2 * a * this.wob; }
  // A loaded-brush stroke. w: max width; o.c colour; o.dry 0..1; o.i / o.o taper in/out lengths (0..1); o.a alpha
  s(f, w, o = {}) {
    const c = this.c, p = spline(f), n = p.length; if (n < 2) return this;
    const col = o.c || K, dry = o.dry || 0, ti = o.i ?? 0.15, to = o.o ?? 0.35, al = o.a ?? 1;
    const ph = this.b.range(0, 9), wb = this.wob;
    const L = [], Rr = [], nm = [];
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1;
      const t = i / (n - 1), ww = (w / 2) * (0.18 + 0.82 * Math.min(1, ti ? t / ti : 1) ** 0.6) * (0.1 + 0.9 * Math.min(1, to ? (1 - t) / to : 1) ** 0.7) * (1 + 0.1 * Math.sin(ph + t * 9));
      nm.push([-ty / l, tx / l, ww, t]);
    }
    c.fillStyle = col; c.strokeStyle = col; c.globalAlpha = al;
    if (dry < 0.02 || w < 4) {
      for (let i = 0; i < n; i++) { const [nx, ny, ww] = nm[i], a = this.j(0.5), b = this.j(0.5); L.push([p[i][0] + nx * ww + a, p[i][1] + ny * ww + a]); Rr.push([p[i][0] - nx * ww + b, p[i][1] - ny * ww + b]); }
      c.beginPath(); L.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); for (let i = n - 1; i >= 0; i--) c.lineTo(Rr[i][0], Rr[i][1]); c.closePath(); c.fill();
    } else {
      const m = Math.max(5, Math.ceil(w / 1.5)); c.lineCap = 'round'; c.lineJoin = 'round';
      for (let k = 0; k < m; k++) {
        const v = (k / (m - 1)) * 2 - 1, load = this.r.range(0.55, 1.25), st = this.r.range(0, 0.05), en = clamp(load - dry * this.r.range(0, 0.9), 0.25, 1), gap = this.r.next() < dry * 0.55 ? this.r.range(0.2, 0.9) : 9;
        c.lineWidth = this.r.range(1.3, 2.7); c.beginPath(); let on = false;
        for (let i = 0; i < n; i++) {
          const [nx, ny, ww, t] = nm[i]; if (t < st || t > en || (t > gap && t < gap + 0.16)) { on = false; continue; }
          const x = p[i][0] + nx * ww * v + this.j(0.35), y = p[i][1] + ny * ww * v + this.j(0.35); on ? c.lineTo(x, y) : c.moveTo(x, y); on = true;
        }
        c.stroke();
      }
    }
    c.globalAlpha = 1; return this;
  }
  // closed organic shape through points
  f(f, col = K, o = {}) {
    const c = this.c, q = spline(f.concat(f.slice(0, 2))); c.globalAlpha = o.a ?? 1; c.fillStyle = col; c.beginPath();
    q.forEach((p, i) => { const x = p[0] + this.j(0.6), y = p[1] + this.j(0.6); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.fill();
    if (o.l) { const n = q.length, st = o.st ? this.r.int(0, n) : 0; const w = o.l; c.strokeStyle = o.lc || K; c.lineCap = 'round';
      for (let i = 0; i < n - 1; i++) { const a = q[(i + st) % n], b = q[(i + 1 + st) % n]; c.lineWidth = w * (0.55 + 0.55 * Math.abs(Math.sin((i / n) * 5 + (o.ph || 1)))); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } }
    c.globalAlpha = 1; return this;
  }
  e(x, y, rx, ry = rx, col = K, o = {}) { const p = []; const n = o.n || 8; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + (o.rot || 0); p.push(x + Math.cos(a) * rx * (1 + this.j(0.012)), y + Math.sin(a) * ry * (1 + this.j(0.012))); } return this.f(p, col, o); }
  splat(x, y, r, col = K, spikes = 9, amt = 0.35) {
    const c = this.c, q = this.r, n = 64, ph = Array.from({ length: spikes }, () => [q.range(0, TAU), q.range(0.25, 1), q.range(0.05, 0.16)]);
    c.fillStyle = col; c.beginPath();
    for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; let k = 0.62 + 0.05 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 7); for (const [p, h, w] of ph) { let d = Math.abs(((a - p + Math.PI * 3) % TAU) - Math.PI); k += h * amt * Math.exp(-(d * d) / (w * w)); } const X = x + Math.cos(a) * r * k, Y = y + Math.sin(a) * r * k; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }
    c.fill();
    for (const [p, h] of ph) { const m = q.int(1, 3); for (let i = 0; i < m; i++) { const d = r * (0.72 + h * amt + q.range(0.03, 0.3)); const s = r * q.range(0.015, 0.06); c.beginPath(); c.ellipse(x + Math.cos(p) * d, y + Math.sin(p) * d, s * 1.6, s, p, 0, TAU); c.fill(); } }
    return this;
  }
}

// paper-coloured halo so silhouettes stay readable over dark ink
export function halo(src, r = 4) {
  const w = src.width, h = src.height, m = document.createElement('canvas'); m.width = w; m.height = h; const x = m.getContext('2d');
  x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  const o = document.createElement('canvas'); o.width = w; o.height = h; const y = o.getContext('2d');
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; y.drawImage(m, Math.cos(a) * r, Math.sin(a) * r); }
  y.drawImage(src, 0, 0); return o;
}
export { lerp };
