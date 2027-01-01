// Every creature is built from scratch each frame: chains that follow the head, tubes, fins and glowing eyes.
import * as THREE from 'three';
import { Builder, litMaterial } from './core.js';
const { sin, cos, max, min, PI, hypot, atan2, abs } = Math;
const TAU = PI * 2;

const SEG = { minnow: [4, 0.3], jellet: [3, 0.3], eel: [11, 0.42], jelly: [6, 0.4], ray: [7, 0.4], squid: [6, 0.35], worm: [8, 0.55], siren: [8, 0.35], angler: [5, 0.5], turtle: [2, 0.6], ghost: [2, 1], crab: [2, 0.5] };

export class Creatures {
  constructor() {
    this.b = new Builder(90000, true);
    this.mesh = new THREE.Mesh(this.b.geometry(), litMaterial());
    this.mesh.frustumCulled = false;
  }
  begin() { this.b.reset(); }
  end() { this.b.upload(this.mesh.geometry); }

  chain(e) {
    const def = SEG[e.type]; if (!def) return null;
    const [n, len] = def, L = len * e.big;
    let c = e.ch;
    if (!c) { c = e.ch = []; for (let i = 0; i < n; i++) c.push({ x: e.x - cos(e.h) * L * i, z: e.z - sin(e.h) * L * i }); }
    c[0].x = e.x; c[0].z = e.z;
    for (let i = 1; i < n; i++) {
      const a = c[i - 1], p = c[i], dx = p.x - a.x, dz = p.z - a.z, d = hypot(dx, dz) || 1e-3;
      p.x = a.x + dx / d * L; p.z = a.z + dz / d * L;
    }
    return c;
  }

  // Colours shift with what the light is doing to the creature.
  tone(e, r, g, b, em = 0) {
    const hit = e.hitN * 0.22;
    let R = r, G = g, B = b, E = em + hit;
    if (e.burnT > 0) { R += 0.5; G += 0.14; E += 0.5 + 0.25 * sin(e.age * 23 + e.s); }
    if (e.chillT > 0) { R *= 0.6; G += 0.1; B += 0.3; E += 0.1; }
    if (e.expose > 0) { G += 0.18 * min(1, e.expose * 1.5); }
    if (e.elite) { R += 0.22; G += 0.02; B += 0.05; E += 0.18 + 0.1 * sin(e.age * 4); }
    return [R, G, B, E];
  }
  eye(x, y, z, r, c) { this.b.color(c[0], c[1], c[2], c[3] ?? 5).ball(x, y, z, r, r, r, 0, 5, 4); }
  eyes(e, x, y, z, h, side, fwd, r, c) {
    const fx = cos(h), fz = sin(h);
    for (const s of [-1, 1]) this.eye(x + fx * fwd - fz * side * s, y, z + fz * fwd + fx * side * s, r, c);
  }

  draw(e, t, lm) {
    const f = this['d_' + e.type];
    if (e.sub) { lm.point(e.x, e.z, 1.2, 0.02, 0.05, 0.06, 0.9); const c = this.chain(e); this.b.color(0.1, 0.4, 0.42, 1); for (let i = 0; i < 4; i++) this.b.ball(c[i].x, 0.03, c[i].z, 0.2, 0.03, 0.2, 0, 5, 3); return; }
    if (f) f.call(this, e, t, lm);
  }

  swim(e, amp, freq, wave, y = 0.25) {
    const c = this.chain(e), n = c.length;
    return c.map((p, i) => {
      const a = c[max(0, i - 1)], b = c[min(n - 1, i + 1)], dx = a.x - b.x, dz = a.z - b.z, l = hypot(dx, dz) || 1;
      const w = sin(e.age * freq + e.s - i * wave) * amp * (i / n) * (e.stun > 0 ? 0.2 : 1);
      return { x: p.x - dz / l * w, y: y - 0.1 * i / n, z: p.z + dx / l * w };
    });
  }

  d_minnow(e, t, lm) {
    const k = e.big, p = this.swim(e, 0.22 * k, 13, 1.1, 0.16), B = this.b, c = this.tone(e, 0.16, 0.27, 0.34);
    B.tube(p, (q) => 0.24 * k * (q < 0.25 ? 0.5 + 2 * q : 1.15 * (1 - q) + 0.05), 5, 0.9, (q) => [c[0], c[1], c[2], c[3] + (q > 0.9 ? 0.3 : 0)]);
    const a = p[2], z = p[3], dx = z.x - a.x, dz = z.z - a.z, l = hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    B.color(...c).flat(z.x - ux * 0.05, 0.14, z.z - uz * 0.05, z.x + ux * 0.34 * k - uz * 0.2 * k, 0.18, z.z + uz * 0.34 * k + ux * 0.2 * k, z.x + ux * 0.34 * k + uz * 0.2 * k, 0.18, z.z + uz * 0.34 * k - ux * 0.2 * k);
    this.eyes(e, e.x, 0.28, e.z, e.h, 0.11 * k, 0.03, 0.065 * k, [1, 0.28, 0.12]);
    lm.point(e.x, e.z, 0.5, 0, 0, 0, 0.16);
  }
  d_jellet(e, t, lm) { this.jelly(e, lm, 0.5); }
  d_jelly(e, t, lm) { this.jelly(e, lm, 1); }
  jelly(e, lm, k) {
    k *= e.big; const B = this.b, pulse = max(0, sin(e.age * 2.6 + e.s)), R = 0.85 * k * (1 - 0.18 * pulse), c = this.tone(e, 0.34, 0.16, 0.42, 0.25);
    const q = this.chain(e);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + e.s, pts = [];
      for (let j = 0; j < 5; j++) { const m = q[min(q.length - 1, j)], w = sin(e.age * 3 + i * 1.7 - j * 0.9) * 0.14 * j * k; pts.push({ x: m.x + cos(a) * R * 0.62 * (1 - j * 0.14) + w, y: 0.16 - j * 0.02, z: m.z + sin(a) * R * 0.62 * (1 - j * 0.14) + w * 0.7 }); }
      B.tube(pts, (s) => 0.07 * k * (1.1 - s), 3, 1, (s) => [0.7, 0.3, 0.75, 0.3 + s * 0.5 + c[3] * 0.4]);
    }
    B.color(...c).ball(e.x, 0.22 * k, e.z, R, 0.62 * k * (1 + 0.25 * pulse), R, e.h, 12, 7);
    B.color(0.95, 0.45, 0.7, 1.1).ball(e.x, 0.5 * k, e.z, R * 0.42, 0.36 * k, R * 0.42, e.h, 7, 4);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + e.s; this.eye(e.x + cos(a) * R * 0.93, 0.24 * k, e.z + sin(a) * R * 0.93, 0.055 * k, [1, 0.5, 0.8, 2.4]); }
    lm.point(e.x, e.z, 1.5 * k, 0.16, 0.05, 0.14, 0.25);
  }
  d_eel(e, t, lm) {
    const k = e.big, p = this.swim(e, 0.5 * k, 5.5, 0.75, 0.26), B = this.b, c = this.tone(e, 0.07, 0.19, 0.2), n = p.length;
    B.tube(p, (q) => 0.36 * k * (q < 0.12 ? 0.55 + q * 4 : 1.03 * (1 - q * 0.86)), 7, 0.85, (q) => { const s = sin(q * 38) > 0.4 ? 1 : 0; return [c[0] + s * 0.07, c[1] + s * 0.14, c[2] + s * 0.11, c[3]]; });
    for (let i = 1; i < n - 1; i++) {
      const a = p[i], b = p[i + 1], r = 0.36 * k * (1.1 - i / n), h = 0.5 * k * sin((i / n) * PI) + 0.12;
      B.color(0.12 + c[0] * 0.5, 0.55, 0.5, 0.28 + c[3]).flat(a.x, a.y + r * 0.6, a.z, b.x, b.y + r * 0.5, b.z, (a.x + b.x) / 2, a.y + r * 0.6 + h * 0.75, (a.z + b.z) / 2);
      if (i % 2) this.eye(a.x, a.y + r * 0.85, a.z, 0.05 * k, [0.25, 1, 0.8, 2.6]);
      if (i % 3 === 0) lm.point(a.x, a.z, 0.7, 0, 0.01, 0.01, 0.2);
    }
    this.eyes(e, e.x, 0.46 * k, e.z, e.h, 0.2 * k, 0.02, 0.085 * k, [1, 0.75, 0.15]);
    lm.point(e.x, e.z, 0.8, 0, 0, 0, 0.3);
  }
  d_crab(e, t, lm) {
    const k = e.big, B = this.b, c = this.tone(e, 0.32, 0.13, 0.09), h = e.h, fx = cos(h), fz = sin(h), y = 0.42 * k;
    const at = (f, s) => [e.x + fx * f * k - fz * s * k, e.z + fz * f * k + fx * s * k];
    B.color(...c).ball(e.x, y, e.z, 0.68 * k, 0.42 * k, 0.95 * k, h, 9, 6);
    for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4, [x, z] = at(-0.15 + 0.3 * cos(a * 1.3), 0.62 * sin(a)); B.color(c[0] * 1.5, c[1] * 1.5, c[2] * 1.5, c[3]).gem(x, y + 0.3 * k, z, 5, 0.13 * k, 0.28 * k, 0.05, 0.1, i); }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const g = sin(e.age * 9 + i * 1.6 + (s > 0 ? PI : 0)) * 0.16 * (e.sp > 0 && e.stun <= 0 ? 1 : 0.1), [a, b] = at(-0.36 + i * 0.24, 0.75 * s), [u, v] = at(-0.62 + i * 0.4 + g, 1.28 * s), [m, n] = at(-0.78 + i * 0.5 + g * 1.5, 1.75 * s);
        B.tube([{ x: a, y, z: b }, { x: u, y: y + 0.3 * k, z: v }, { x: m, y: 0.02, z: n }], (q) => 0.105 * k * (1.15 - q * 0.85), 4, 1, () => c);
      }
      const snap = 0.12 + 0.1 * sin(e.age * 5 + s), [a, b] = at(0.5, 0.62 * s), [u, v] = at(1.0, 0.95 * s), [m, n] = at(1.5, 0.55 * s);
      B.tube([{ x: a, y, z: b }, { x: u, y: y + 0.12, z: v }, { x: m, y, z: n }], (q) => 0.13 * k + q * 0.13 * k, 5, 0.8, () => [c[0] * 1.25, c[1] * 1.2, c[2], c[3]]);
      for (const j of [-1, 1]) { const [p, q] = at(2.05, (0.42 + j * snap) * s), [o, w] = at(1.55, (0.55 + j * 0.2) * s); B.color(c[0] * 1.5, c[1] * 1.3, c[2] * 1.1, c[3]).flat(m, y + 0.16 * k, n, o, y, w, p, y + 0.05, q); B.flat(m, y - 0.1 * k, n, p, y + 0.05, q, o, y, w); }
    }
    this.eyes(e, e.x, y + 0.36 * k, e.z, h, 0.2 * k, 0.5 * k, 0.085 * k, [1, 0.55, 0.1]);
    lm.point(e.x, e.z, 1.5 * k, 0, 0, 0, 0.3);
  }
  d_ray(e, t, lm) {
    const k = e.big, B = this.b, c = this.tone(e, 0.1, 0.11, 0.25), ch = this.chain(e), h = atan2(e.z - ch[1].z, e.x - ch[1].x), fx = cos(h), fz = sin(h);
    const N = 6, flap = (u) => 0.28 + sin(e.age * 6 + e.s - abs(u) * 1.8) * 0.42 * abs(u) ** 1.4;
    const P = (u, v) => { const w = 1 - abs(u) ** 1.3; const f = v ? -0.75 * w - 0.12 : 0.72 * w ** 0.8 - 0.25 * abs(u); return [e.x + (fx * f - fz * u * 1.45) * k, flap(u) + (v ? -0.04 : 0.03), e.z + (fz * f + fx * u * 1.45) * k]; };
    for (let i = -N; i < N; i++) {
      const a = P(i / N, 0), b = P((i + 1) / N, 0), d = P(i / N, 1), g = P((i + 1) / N, 1), o = 1 + 0.5 * (abs(i + 0.5) / N);
      B.color(c[0] * o, c[1] * o, c[2] * o, c[3]); B.flat(...a, ...b, ...d); B.flat(...b, ...g, ...d);
      if (i % 2 === 0) { const s = P((i + 0.5) / N, 0.0); this.eye((s[0] + d[0]) / 2, s[1] + 0.05, (s[2] + d[2]) / 2, 0.05 * k, [0.35, 0.6, 1, 2.2]); }
    }
    B.color(...c).ball(e.x, 0.34, e.z, 0.62 * k, 0.2 * k, 0.34 * k, h, 7, 5);
    B.tube(ch.map((q, i) => ({ x: q.x - fx * 0.55 * k, y: 0.3, z: q.z - fz * 0.55 * k + sin(e.age * 5 - i) * 0.05 * i })), (q) => 0.1 * k * (1.1 - q), 4, 1, (q) => [c[0], c[1], c[2], c[3] + q * 0.5]);
    this.eyes(e, e.x, 0.52, e.z, h, 0.2 * k, 0.4 * k, 0.075 * k, e.state ? [1, 0.15, 0.1, 9] : [0.4, 0.75, 1]);
    lm.point(e.x, e.z, 1.2, 0, 0, 0, 0.22);
  }
  d_angler(e, t, lm) {
    const k = e.big, B = this.b, c = this.tone(e, 0.17, 0.13, 0.12), ch = this.chain(e), h = e.h, fx = cos(h), fz = sin(h), y = 0.5 * k;
    const wind = e.state === 1 && e.st > 0, jaw = wind ? 0.9 : e.state === 1 ? 0.3 + 0.5 * abs(sin(e.age * 16)) : 0.35 + 0.1 * sin(e.age * 2), sh = wind ? sin(e.age * 50) * 0.05 : 0;
    const X = e.x + sh;
    B.color(...c).ball(X - fx * 0.15 * k, y, e.z - fz * 0.15 * k, 1.12 * k, 0.8 * k, 0.95 * k, h, 11, 8);
    B.tube(ch.slice(1).map((q, i) => ({ x: q.x, y: y * 0.8, z: q.z + sin(e.age * 6 - i) * 0.08 * i })), (q) => 0.6 * k * (1 - q * 0.8), 6, 1, () => c);
    const tl = ch[4], w = sin(e.age * 6 - 4) * 0.25; B.flat(tl.x, y, tl.z, tl.x - fx * 0.8 * k - fz * (0.5 + w) * k, y + 0.3, tl.z - fz * 0.8 * k + fx * (0.5 + w) * k, tl.x - fx * 0.8 * k + fz * (0.5 - w) * k, y + 0.3, tl.z - fz * 0.8 * k - fx * (0.5 - w) * k);
    // mouth: dark maw, a rim of teeth
    B.color(0.3, 0.02, 0.02, 0.35 + jaw * 0.6).ball(X + fx * 0.72 * k, y, e.z + fz * 0.72 * k, 0.36 * k, 0.42 * k * (0.4 + jaw), 0.72 * k, h, 8, 6);
    B.color(0.9, 0.85, 0.68, 0.12);
    for (let i = -4; i <= 4; i++) {
      const s = i * 0.16 * k, f = (1.02 - 0.012 * i * i) * k, x = X + fx * f - fz * s, z = e.z + fz * f + fx * s, o = 0.05 * k;
      const hi = y + 0.34 * k * (0.5 + jaw), lo = y - 0.24 * k * (0.5 + jaw), T = 0.3 * k;
      B.flat(x - fz * -o, hi, z + fx * -o, x - fz * o, hi, z + fx * o, x + fx * 0.14, hi - T, z + fz * 0.14);
      B.flat(x - fz * -o + fx * 0.1, lo, z + fx * -o + fz * 0.1, x - fz * o + fx * 0.1, lo, z + fx * o + fz * 0.1, x + fx * 0.26, lo + T, z + fz * 0.26);
    }
    const bob = sin(e.age * 2.2) * 0.15, lx = X + fx * 2.05 * k, lz = e.z + fz * 2.05 * k + bob * 0.4, ly = 1.35 * k + bob;
    B.tube([{ x: X + fx * 0.2, y: y + 0.7 * k, z: e.z + fz * 0.2 }, { x: X + fx * 0.9 * k, y: 1.9 * k, z: e.z + fz * 0.9 * k }, { x: X + fx * 1.7 * k, y: 1.85 * k + bob * 0.5, z: e.z + fz * 1.7 * k }, { x: lx, y: ly, z: lz }], () => 0.045 * k, 4, 1, () => c);
    const L = wind ? 9 : 5; this.eye(lx, ly, lz, 0.17 * k, wind ? [1, 0.2, 0.1, L] : [0.45, 1, 0.75, L]);
    lm.point(lx, lz, 2.2 * k, wind ? 0.5 : 0.1, wind ? 0.05 : 0.3, 0.14, 0.15);
    this.eyes(e, X, y + 0.5 * k, e.z, h, 0.5 * k, 0.5 * k, 0.11 * k, wind ? [1, 0.1, 0.05, 9] : [0.9, 0.95, 0.5, 3]);
    lm.point(e.x, e.z, 1.6, 0, 0, 0, 0.3);
  }
  d_squid(e, t, lm) {
    const k = e.big, B = this.b, c = this.tone(e, 0.26, 0.09, 0.2), h = e.h, fx = cos(h), fz = sin(h), p = this.swim(e, 0.1, 4, 0.8, 0.35);
    B.tube([{ x: e.x - fx * 1.5 * k, y: 0.35, z: e.z - fz * 1.5 * k }, { x: e.x - fx * 1.0 * k, y: 0.4, z: e.z - fz * 1.0 * k }, { x: e.x - fx * 0.3 * k, y: 0.42, z: e.z - fz * 0.3 * k }, { x: e.x + fx * 0.3 * k, y: 0.36, z: e.z + fz * 0.3 * k }], (q) => k * (0.06 + 0.5 * sin(q * 2.3)), 8, 0.85, (q) => [c[0], c[1], c[2], c[3] + (sin(q * 20 + e.age * 4) > 0.5 ? 0.35 : 0)]);
    const f = 0.2 * sin(e.age * 5); for (const s of [-1, 1]) B.color(...c).flat(e.x - fx * 1.5 * k, 0.4, e.z - fz * 1.5 * k, e.x - fx * 0.7 * k, 0.4, e.z - fz * 0.7 * k, e.x - fx * 1.3 * k - fz * 0.85 * k * s, 0.4 + f, e.z - fz * 1.3 * k + fx * 0.85 * k * s);
    for (let i = 0; i < 8; i++) {
      const s = (i - 3.5) / 3.5, pts = []; for (let j = 0; j < 6; j++) { const g = 0.3 + j * 0.3, w = s * (0.25 + j * 0.11) + sin(e.age * 4 + i * 1.3 - j * 0.8) * 0.06 * j; pts.push({ x: e.x + (fx * g - fz * w) * k, y: 0.32 - j * 0.03, z: e.z + (fz * g + fx * w) * k }); }
      B.tube(pts, (q) => 0.085 * k * (1.1 - q), 4, 1, () => [c[0] * 1.3, c[1] * 1.3, c[2] * 1.2, c[3]]);
    }
    this.eyes(e, e.x, 0.5 * k, e.z, h, 0.36 * k, 0.28 * k, 0.12 * k, [1, 0.35, 0.85, 4]);
    void p; lm.point(e.x, e.z, 1.2, 0, 0, 0, 0.25);
  }
  d_worm(e, t, lm) {
    const k = e.big, p = this.swim(e, 0.3, 7, 0.8, 0.32), B = this.b, c = this.tone(e, 0.36, 0.2, 0.2), rise = max(0, e.stun) * 1.6;
    p.forEach((q, i) => { q.y += rise * max(0, 1 - i / 3) + abs(sin(e.age * 7 - i)) * 0.18; });
    B.tube(p, (q) => 0.44 * k * (1 - q * 0.65) * (1 + 0.14 * sin(q * 60)), 7, 0.9, (q) => { const s = sin(q * 60) > 0 ? 1.35 : 0.7; return [c[0] * s, c[1] * s, c[2] * s, c[3]]; });
    const y = p[0].y; B.color(1, 0.2, 0.15, 2.4).ring(e.x + cos(e.h) * 0.2, y, e.z + sin(e.h) * 0.2, 0.3 * k, 0.07, 10, 4, e.h);
    B.color(0.9, 0.85, 0.7, 0.2); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, s = cos(a) * 0.3 * k, u = sin(a) * 0.3 * k; B.flat(e.x - sin(e.h) * s, y + u, e.z + cos(e.h) * s, e.x - sin(e.h) * s * 0.7, y + u * 0.8, e.z + cos(e.h) * s * 0.7, e.x + cos(e.h) * 0.6, y + u * 0.3, e.z + sin(e.h) * 0.6); }
    lm.point(e.x, e.z, 1.2, 0.04, 0, 0, 0.4);
  }
  d_turtle(e, t, lm) {
    const k = e.big, B = this.b, c = this.tone(e, 0.14, 0.17, 0.13), h = e.h, fx = cos(h), fz = sin(h), at = (f, s) => [e.x + (fx * f - fz * s) * k, e.z + (fz * f + fx * s) * k];
    for (const s of [-1, 1]) for (const [f, a, l] of [[0.75, 0.6, 1.25], [-0.85, 2.4, 0.85]]) {
      const g = sin(e.age * 2.4 + (f > 0 ? 0 : 2)) * 0.45, [x, z] = at(f, 0.95 * s), q = a + g, [u, v] = at(f + cos(q) * l, (0.95 + sin(q) * l) * s), [m, n] = at(f + cos(q + 0.5) * l * 0.55, (0.95 + sin(q + 0.5) * l * 0.55) * s);
      B.color(c[0] * 1.5, c[1] * 1.6, c[2] * 1.3, c[3]).flat(x, 0.3, z, u, 0.14, v, m, 0.28, n); const [o, w] = at(f - 0.35, 0.9 * s); B.flat(x, 0.3, z, m, 0.28, n, o, 0.3, w);
    }
    B.color(c[0] * 1.4, c[1] * 1.5, c[2] * 1.2, c[3]).ball(...at(1.75, 0).flatMap((v, i) => (i ? [v] : [v, 0.45 * k])), 0.48 * k, 0.34 * k, 0.36 * k, h, 7, 5);
    B.color(...c).ball(e.x, 0.3 * k, e.z, 1.5 * k, 0.95 * k, 1.28 * k, h, 10, 6);
    for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.33 * Math.sqrt(i), [x, z] = at(cos(a) * r * 1.05, sin(a) * r * 0.9), y = 0.3 * k + 0.95 * k * Math.sqrt(max(0, 1 - (r / 1.35) ** 2)) - 0.1; B.color(0.2 + c[0], 0.2 + c[1] * 0.9, 0.17 + c[2], c[3]).gem(x, y, z, 6, 0.27 * k, (0.2 + 0.25 * ((i * 7) % 3) / 2) * k, 0.1, 0.55, a); if (i % 4 === 1) this.eye(x, y + 0.42 * k, z, 0.06, [0.3, 1, 0.6, 2]); }
    this.eyes(e, ...[e.x, 0.68 * k, e.z], h, 0.2 * k, 1.9 * k, 0.07 * k, [0.6, 1, 0.5]);
    lm.point(e.x, e.z, 2.3 * k, 0, 0, 0, 0.35);
  }
  d_siren(e, t, lm) {
    const k = e.big, B = this.b, c = this.tone(e, 0.36, 0.42, 0.5), h = e.h, fx = cos(h), fz = sin(h), sing = e.state === 1 && e.lit < 0.3, y = 0.15 + 0.1 * sin(e.age * 1.6);
    const sw = sin(e.age * 1.3) * 0.14;
    B.tube([{ x: e.x, y: y - 0.3, z: e.z }, { x: e.x, y: y + 0.5 * k, z: e.z }, { x: e.x + sw * 0.5, y: y + 1.05 * k, z: e.z }, { x: e.x + sw, y: y + 1.45 * k, z: e.z }], (q) => k * (0.36 - 0.28 * q + 0.1 * sin(q * 8)), 7, 1, () => c);
    B.color(...c).ball(e.x + sw + fx * 0.03, y + 1.72 * k, e.z + fz * 0.03, 0.24 * k, 0.3 * k, 0.22 * k, h, 7, 6);
    const arm = sing ? 1.15 : 0.4; for (const s of [-1, 1]) B.tube([{ x: e.x + sw - fz * 0.2 * s * k, y: y + 1.35 * k, z: e.z + fx * 0.2 * s * k }, { x: e.x - fz * 0.62 * s * k + fx * 0.25, y: y + (1.1 + arm * 0.25) * k, z: e.z + fx * 0.62 * s * k + fz * 0.25 }, { x: e.x - fz * 0.75 * s * k + fx * 0.65, y: y + (1 + arm * 0.9) * k, z: e.z + fx * 0.75 * s * k + fz * 0.65 }], (q) => 0.085 * k * (1.1 - q * 0.6), 5, 1, () => c);
    for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.3, pts = []; for (let j = 0; j < 6; j++) { const g = j * 0.34, w = sin(e.age * 2.2 + i - j * 0.8) * 0.09 * j; pts.push({ x: e.x + sw + (-fx * cos(a) * (0.1 + g * 0.8) - fz * (sin(a) * (0.2 + g) + w)) * k, y: y + (1.9 - j * j * 0.07) * k, z: e.z + (-fz * cos(a) * (0.1 + g * 0.8) + fx * (sin(a) * (0.2 + g) + w)) * k }); } B.tube(pts, (q) => 0.1 * k * (1.15 - q), 4, 0.6, (q) => [0.12, 0.35 + q * 0.3, 0.5 + q * 0.3, 0.3 + q * (sing ? 1.4 : 0.4)]); }
    this.eyes(e, e.x + sw, y + 1.76 * k, e.z, h, 0.09 * k, 0.2 * k, 0.045 * k, [0.6, 1, 1, sing ? 9 : 3]);
    if (sing) { lm.point(e.x, e.z, 3.2, 0.05, 0.2, 0.3, 0.3); }
    lm.point(e.x, e.z, 1, 0, 0, 0, 0.5);
  }
  d_ghost(e, t, lm) {
    const k = e.big * 1.15, h = e.h, fx = cos(h), fz = sin(h), B = this.b, c = this.tone(e, 0.12, 0.3, 0.26, 0.2), y = 0.25 + 0.1 * sin(e.age * 1.4), at = (f, s) => [e.x + (fx * f - fz * s) * k, e.z + (fz * f + fx * s) * k];
    const pts = []; for (let i = 0; i < 7; i++) { const f = 1.9 - i * 0.62, [x, z] = at(f, 0); pts.push({ x, y: y + 0.12 * (i - 3) ** 2 * 0.25, z }); }
    B.tube(pts, (q) => k * (0.1 + 0.62 * sin(min(1, q * 1.25) * 1.9)), 6, 0.8, () => c);
    for (const [f, H] of [[0.7, 2.3], [-0.65, 2.7]]) {
      const [x, z] = at(f, 0), lean = sin(e.age * 1.1 + f) * 0.14; B.tube([{ x, y, z }, { x: x + lean, y: y + H * k, z }], () => 0.06 * k, 4, 1, () => c);
      for (let r = 0; r < 2; r++) {
        const y0 = y + (0.75 + r * 0.85) * k, y1 = y0 + 0.75 * k, w = (0.85 - r * 0.2); for (let s = -3; s < 3; s++) { const a = s / 3 * w, b = (s + 1) / 3 * w, bl = 0.35 + 0.1 * sin(e.age * 3 + s); const [x0, z0] = at(f + bl * (1 - (s / 3) ** 2), a), [x1, z1] = at(f + bl * (1 - ((s + 1) / 3) ** 2), b), [x2, z2] = at(f, a), [x3, z3] = at(f, b), rag = ((s * 13 + r * 7 + 40) % 5) * 0.07 * k;
          B.color(c[0] * 1.5, c[1] * 1.5, c[2] * 1.5, c[3] + 0.35).flat(x2, y1, z2, x3, y1, z3, x0, y0 + rag, z0); if ((s + r) % 4) B.flat(x3, y1, z3, x1, y0 + rag, z1, x0, y0 + rag, z0); }
      }
    }
    const [lx, lz] = at(-1.75, 0); this.eye(lx, y + 0.95 * k, lz, 0.17, [0.35, 1, 0.65, 7]); const [bx, bz] = at(1.9, 0); this.eye(bx, y + 0.45 * k, bz, 0.13, [0.35, 1, 0.65, 7]);
    lm.point(e.x, e.z, 3.4, 0.03, 0.22, 0.12, 0.4);
  }
  d_wisp(e, t, lm) { const s = 1 + 0.2 * sin(e.age * 20); this.eye(e.x, 0.9, e.z, 0.24 * s, [0.4, 1, 0.6, 7]); this.b.color(0.15, 0.6, 0.35, 1.5).ball(e.x, 0.9, e.z, 0.4, 0.4, 0.4, 0, 6, 4); lm.point(e.x, e.z, 1.9, 0.06, 0.4, 0.2); }

  arm(x, z, H, curl, lean, thick, phase, c, lm, slam = 0) {
    const pts = []; let px = x, py = -0.3, pz = z, a = 0; const dx = cos(lean), dz = sin(lean);
    for (let i = 0; i < 12; i++) { const q = i / 11; pts.push({ x: px, y: max(0.1, py), z: pz }); a += curl * (0.05 + q * 0.34) + slam * 0.2 + sin(phase - i * 0.55) * 0.1; const L = H / 11; px += sin(a) * dx * L; pz += sin(a) * dz * L; py += cos(a) * L; }
    this.b.tube(pts, (q) => thick * (1.12 - q * 0.95), 8, 1, (q) => { const s = sin(q * 50) > 0.1 ? 1 : 0.72; return [c[0] * s, c[1] * s, c[2] * s, c[3]]; });
    this.b.color(0.95, 0.5, 0.4, 0.45 + c[3]); for (let i = 1; i < 11; i++) { const p = pts[i], r = thick * (1.12 - i / 11 * 0.95); this.b.ball(p.x + dx * r * 0.85, p.y, p.z + dz * r * 0.85, r * 0.3, r * 0.3, r * 0.3, 0, 5, 3); }
    lm.point(x, z, 1.5, 0, 0, 0, 0.8);
  }
  d_tentacle(e, t, lm) {
    const up = min(1, e.age * 1.6), k = e.age > 6.4 ? (e.age - 6.4) / 0.6 : 0, warn = max(0, e.age - 3.5) / 3.5, c = this.tone(e, 0.34, 0.09, 0.12, warn * 0.4);
    this.arm(e.x, e.z, 3.8 * up * e.big, 0.55 - k * 0.2, e.h, 0.4 * e.big, e.age * 3.4, c, lm, k * 1.3);
    if (warn > 0) lm.point(e.x, e.z, 1.8, 0.45 * warn * (0.6 + 0.4 * sin(e.age * 14)), 0.02, 0.01);
  }
  d_kraken(e, t, lm) {
    const B = this.b, c = this.tone(e, 0.3, 0.07, 0.11), h = e.h, fx = cos(h), fz = sin(h), br = 1 + 0.04 * sin(e.age * 1.7), at = (f, s) => [e.x + fx * f - fz * s, e.z + fz * f + fx * s];
    B.color(...c).ball(e.x - fx * 1.5, 0.9, e.z - fz * 1.5, 3.1 * br, 1.95 * br, 2.25 * br, h, 16, 10);
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.24 * Math.sqrt(i + 1), X = cos(a) * r, Z = sin(a) * r, [x, z] = at(-1.5 + X * 3.1, Z * 2.25); B.color(c[0] * 1.7, c[1] * 2, c[2] * 1.7, c[3] + 0.12).gem(x, 0.9 + 1.95 * Math.sqrt(max(0, 1 - r * r)) - 0.12, z, 5, 0.3, 0.2, 0.1, 0.4, a); }
    for (let i = 0; i < 8; i++) { const s = (i - 3.5) / 3.5, a = h + s * 2.0, [x, z] = [e.x + cos(a) * 1.9, e.z + sin(a) * 1.9], pts = []; for (let j = 0; j < 9; j++) { const g = j * 0.52, w = a + sin(e.age * 1.5 + i * 1.1 - j * 0.5) * 0.35 + s * j * 0.07; pts.push({ x: x + cos(w) * g, y: 0.5 + 0.55 * sin(e.age * 1.3 + i - j * 0.6) * (j / 9) + 0.25, z: z + sin(w) * g }); } B.tube(pts, (q) => 0.52 * (1.1 - q * 0.98), 7, 1, (q) => { const k = sin(q * 40) > 0.1 ? 1.15 : 0.8; return [c[0] * k, c[1] * k, c[2] * k, c[3]]; }); }
    for (const s of [-1, 1]) { const [x, z] = at(0.95, 1.25 * s); B.color(0.08, 0.02, 0.03).ball(x, 1.5, z, 0.52, 0.52, 0.52, 0, 8, 6); const [u, v] = at(1.2, 1.32 * s); this.eye(u, 1.72, v, 0.36, [1, 0.62, 0.12, 3.6]); const [m, n] = at(1.38, 1.36 * s); B.color(0, 0, 0).ball(m, 1.95, n, 0.1, 0.16, 0.24, h, 5, 4); }
    lm.point(e.x - fx, e.z - fz, 5, 0.06, 0.01, 0.01, 0.75);
  }
  d_leviathan(e, t, lm) {
    const B = this.b, c = this.tone(e, 0.06, 0.2, 0.19), P = e.path || [], pts = [{ x: e.x, y: 0.9, z: e.z }];
    for (let i = 1; i < P.length; i += 2) pts.push({ x: P[i].x, y: 0.55 + 0.65 * sin(i * 0.28 - e.age * 1.8), z: P[i].z });
    if (pts.length > 3) {
      B.tube(pts, (q) => 1.5 * (q < 0.06 ? 0.7 + q * 5 : 1.05 * (1 - q * 0.88)), 10, 0.9, (q) => { const s = sin(q * 110) > 0 ? 1.3 : 0.72; return [c[0] * s, c[1] * s, c[2] * s, c[3]]; });
      for (let i = 2; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], r = 1.45 * (1 - i / pts.length * 0.9), dx = b.x - a.x, dz = b.z - a.z; B.color(0.2, 0.75, 0.62, 0.35 + c[3]).flat(a.x, a.y + r * 0.8, a.z, b.x, b.y + r * 0.7, b.z, b.x + dx * 0.5, a.y + r * 1.9, b.z + dz * 0.5); for (const s of [-1, 1]) this.eye(a.x - dz * r * 0.62 * s, a.y + r * 0.42, a.z + dx * r * 0.62 * s, 0.1, [0.2, 1, 0.8, 2.6]); if (i % 2) lm.point(a.x, a.z, r * 1.7, 0.01, 0.045, 0.04, 0.45); }
    }
    const h = e.h, fx = cos(h), fz = sin(h), at = (f, s) => [e.x + fx * f - fz * s, e.z + fz * f + fx * s], jaw = 0.3 + 0.25 * sin(e.age * 2.3);
    B.color(c[0] * 1.3, c[1] * 1.2, c[2] * 1.2, c[3]); { const [x, z] = at(0.9, 0); B.ball(x, 1.25, z, 1.75, 0.62, 1.1, h, 10, 7); const [u, v] = at(0.8, 0); B.ball(u, 0.55 - jaw * 0.5, v, 1.5, 0.35, 0.85, h, 9, 5); }
    B.color(0.92, 0.88, 0.72, 0.15); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const f = 2.5 - i * 0.32, w = 0.38 + i * 0.1, [x, z] = at(f, w * s), [u, v] = at(f - 0.2, w * s); B.flat(x, 1, z, u, 1, v, (x + u) / 2, 0.55, (z + v) / 2); }
    for (const s of [-1, 1]) for (const [f, l] of [[0.1, 2.1], [-0.5, 1.5]]) { const [x, z] = at(f, 0.6 * s), [u, v] = at(f - l * 0.6, (0.6 + l * 0.35) * s), [m, n] = at(f - l * 1.25, (0.6 + l * 0.4) * s); B.tube([{ x, y: 1.6, z }, { x: u, y: 2.1, z: v }, { x: m, y: 2.5, z: n }], (q) => 0.2 * (1.05 - q), 5, 1, () => [0.75, 0.7, 0.55, 0.1 + c[3]]); }
    for (const s of [-1, 1]) { const [x, z] = at(1.25, 0.78 * s); this.eye(x, 1.68, z, 0.22, [1, 0.85, 0.2, 6]); }
    lm.point(e.x, e.z, 3, 0.1, 0.09, 0.02, 0.7);
  }
  d_eye(e, t, lm) {
    const B = this.b, c = this.tone(e, 0.13, 0.07, 0.17), h = e.h, fx = cos(h), fz = sin(h), R = 2.7;
    e.lid = (e.lid ?? 1) + ((e.state === 'shut' ? 1 : 0) - (e.lid ?? 1)) * 0.12;
    const ch = e.state === 'charge' ? 1 - e.st / 2.6 : 0, y = 1.5 + 0.15 * sin(e.age);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, pts = []; for (let j = 0; j < 9; j++) { const r = R * 0.85 + j * 0.46, w = a + sin(e.age * 1.2 + i * 0.9 - j * 0.45) * 0.28; pts.push({ x: e.x + cos(w) * r, y: 0.45 + 0.4 * sin(e.age * 1.6 + i * 2 - j * 0.6) * (j / 8), z: e.z + sin(w) * r }); } B.tube(pts, (q) => 0.4 * (1.1 - q), 6, 1, (q) => [c[0], c[1], c[2] + q * 0.15, c[3] + q * (0.25 + ch)]); }
    // The eyeball looks up and toward the lighthouse, so the iris always faces the camera and the player.
    const v = new THREE.Vector3(fx * 0.5, 0.86, fz * 0.5 + 0.28).normalize(), px = (r) => [e.x + v.x * r, y + v.y * r, e.z + v.z * r];
    B.color(0.62 + ch * 0.3, 0.5, 0.48, 0.1 + ch * 0.25 + e.hitN * 0.15).ball(e.x, y, e.z, R, R, R, 0, 20, 14);
    const u = new THREE.Vector3(1, 0, 0).cross(v).normalize(), w = u.clone().cross(v), disc = (r, rad, n) => { const o = px(r); for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; B.flat(...o, o[0] + (u.x * cos(a) + w.x * sin(a)) * rad, o[1] + (u.y * cos(a) + w.y * sin(a)) * rad, o[2] + (u.z * cos(a) + w.z * sin(a)) * rad, o[0] + (u.x * cos(b) + w.x * sin(b)) * rad, o[1] + (u.y * cos(b) + w.y * sin(b)) * rad, o[2] + (u.z * cos(b) + w.z * sin(b)) * rad); } };
    if (e.lid < 0.85) {
      const pu = 0.62 - ch * 0.38 + 0.05 * sin(e.age * 3);
      B.color(0.75, 0.16 + ch * 0.1, 0.95 - ch * 0.8, 1.1 + ch * 3); disc(R * 0.985 + 0.06, 1.5, 26);
      B.color(1, 0.55, 0.3, 1.6 + ch * 4); disc(R * 0.985 + 0.1, 0.95, 20);
      B.color(0, 0, 0, 0); disc(R * 0.985 + 0.14, pu, 18);
    }
    if (e.lid > 0.03) { // two lids close over it
      const close = e.lid * 1.62; B.color(c[0] * 1.5, c[1] * 1.3, c[2] * 1.3, c[3]);
      for (const s of [-1, 1]) for (let i = 0; i < 16; i++) for (let j = 0; j < 5; j++) {
        const P = (ii, jj) => { const a = (ii / 16) * PI, q = PI / 2 - (jj / 5) * close + 0.02, d = u.clone().multiplyScalar(cos(a)).addScaledVector(w, sin(a) * s * sin(q)).addScaledVector(v, sin(a) * cos(q)); return [e.x + d.x * (R + 0.22), y + d.y * (R + 0.22), e.z + d.z * (R + 0.22)]; };
        B.flat(...P(i, j), ...P(i + 1, j), ...P(i, j + 1)); B.flat(...P(i + 1, j), ...P(i + 1, j + 1), ...P(i, j + 1));
      }
    }
    lm.point(e.x, e.z, 6.5, 0.14 + ch * 0.7, 0.03, 0.2 * (1 - ch), 0.6);
  }
}
