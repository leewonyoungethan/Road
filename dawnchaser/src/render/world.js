import * as THREE from 'three';
import { Builder, toGeometry } from './builder.js';
import { litMaterial, roadMaterial } from './shaders.js';
import { rng, clamp } from '../sim/rng.js';
export const CHUNK = 96, AHEAD = 7;
const tpl = f => { const b = new Builder(); f(b); return b.arrays(); };
const C = { trunk: 0x1b1420, fir: 0x12283a, fir2: 0x1a3a4c, steel: 0x39404f, steel2: 0x23283a, conc: 0x3a3b46, warm: 0xffb861, white: 0xeef3ff };
let T = null;
function templates() {
  return {
    fir: tpl(b => { b.cyl(.35, .25, 2.4, 5, 0, 1.2, 0, C.trunk); b.cyl(2.7, .7, 3.6, 7, 0, 3.8, 0, C.fir); b.cyl(2.0, .4, 3.2, 7, 0, 6.2, 0, C.fir2); b.cyl(1.35, 0, 3.4, 7, 0, 8.8, 0, 0x24506a); }),
    dead: tpl(b => { b.cyl(.35, .12, 7, 5, 0, 3.5, 0, 0x2a2430, { rz: .06 }); for (let i = 0; i < 5; i++) b.cyl(.12, .02, 2.6, 4, Math.sin(i * 2) * .9, 3.4 + i * .75, Math.cos(i * 2) * .9, 0x2a2430, { rz: -Math.sin(i * 2) * 1.0, rx: Math.cos(i * 2) * 1.0 }); }),
    rock: tpl(b => b.ico(1.6, 0, .5, 0, 0x2b2d3c, { jitter: .22, sy: .8 })),
    lamp: tpl(b => { b.cyl(.13, .09, 9, 6, 0, 4.5, 0, C.steel); b.box(3.2, .12, .16, -1.5, 9, 0, C.steel); b.box(1.1, .1, .4, -2.7, 8.9, 0, 0xffd79a, { emi: 1.9 }); }),
    lampCold: tpl(b => { b.cyl(.13, .09, 9, 6, 0, 4.5, 0, C.steel); b.box(3.2, .12, .16, -1.5, 9, 0, C.steel); b.box(1.1, .1, .4, -2.7, 8.9, 0, 0x9fe8ff, { emi: 1.9 }); }),
    pole: tpl(b => { b.cyl(.2, .15, 11, 6, 0, 5.5, 0, 0x2a2028); b.box(3.6, .18, .18, 0, 9.9, 0, 0x2a2028); b.box(2.6, .14, .16, 0, 8.9, 0, 0x2a2028); for (const x of [-1.6, -.6, .6, 1.6]) b.box(.12, .24, .12, x, 10.1, 0, 0x6fa0b0); }),
    cabin: tpl(b => { b.box(8, 4, 6, 0, 2, 0, 0x2a2026); b.hull([[-3.6, 3.9, 4.6], [0, 6.6, 4.6], [3.6, 3.9, 4.6]], 0x191d2b, { side: 0x2a2026 }); for (const x of [-2.2, 2.2]) b.box(1.3, 1.3, 6.1, x, 2.2, 0, C.warm, { emi: 1.3 }); b.box(.9, 2.4, .9, 2.6, 6.4, 1, 0x3a3038); }),
    buoy: tpl(b => { b.cyl(1.2, .8, 1.4, 8, 0, .3, 0, 0x7a2222); b.cyl(.5, .1, 2.6, 5, 0, 2, 0, C.steel, { open: 1 }); b.ico(.26, 0, 3.5, 0, 0xff3a2a, { emi: 2.2, detail: 0 }); }),
    light: tpl(b => { b.cyl(6, 9, 3, 9, 0, 0, 0, 0x2b2d3c); b.cyl(3, 2.1, 20, 12, 0, 11, 0, 0x9aa4b8); for (let i = 0; i < 3; i++) b.cyl(2.93 - i * .28, 2.75 - i * .28, 2.4, 12, 0, 5 + i * 6, 0, 0x8a2020); b.cyl(2.7, 2.7, .4, 12, 0, 21.2, 0, C.steel2); b.cyl(1.4, 1.4, 2.2, 8, 0, 22.5, 0, 0xfff2c4, { emi: 2.3 }); b.cyl(2, 0, 1.8, 8, 0, 24.5, 0, 0x8a2020); }),
    hull_: tpl(b => { b.push(0, 0, 0, .1, 0, .38); b.hull([[-14, 2, .8], [-15, 9, 2], [-6, 7, 5], [12, 8, 4.6], [13, 1, 3.6], [-8, -2, 2.6]], 0x33262a); b.box(6, 5, 7, 0, 9.4, 6, 0x3d4252); b.cyl(1, .9, 6, 8, 0, 14, 7, 0x6e2a22); b.box(.25, 11, .25, 0, 12, -5, C.steel); b.pop(); }),
    pylon: tpl(b => { for (const s of [-1, 1]) b.cyl(1.0, 1.0, 12, 8, s * 11, -6.6, 0, 0x343744); b.box(28, 1.4, 2.4, 0, -1.2, 0, 0x343744); }),
    gantry: tpl(b => { for (const s of [-1, 1]) b.box(.5, 9.4, .5, s * 15, 4.7, 0, C.steel); b.box(30.4, .4, .5, 0, 9.4, 0, C.steel); b.box(30.4, .4, .5, 0, 8.3, 0, C.steel); for (let i = 0; i < 15; i++) b.box(.16, 1.3, .16, -14 + i * 2, 8.85, 0, C.steel, { rz: i % 2 ? .7 : -.7 }); for (const [x, w] of [[-6.6, 9], [5.6, 7]]) { b.box(w, 3.4, .24, x, 8.9, .5, 0x0c4a38, { emi: .35 }); b.box(w - .3, .1, .3, x, 10.4, .52, C.white, { emi: .9 }); b.box(w - .3, .1, .3, x, 7.4, .52, C.white, { emi: .9 }); for (let r = 0; r < 2; r++) { let q = -w / 2 + .8; let k = 0; while (q < w / 2 - 1.2) { const l = .5 + ((k * 7 + r * 3 + w) % 5) * .28; b.box(l, .5, .3, x + q + l / 2, 9.5 - r * 1.1, .54, C.white, { emi: 1.0 }); q += l + .22; k++; } } } }),
    rib: tpl(b => { for (const s of [-1, 1]) { let px = s * 19, py = -1; for (let i = 0; i < 8; i++) { const a = (i + 1) / 8 * 1.45, x = s * 19 * Math.cos(a), y = 17 * Math.sin(a), dx = x - px, dy = y - py, l = Math.hypot(dx, dy); b.cyl(1.15 - i * .11, 1.04 - i * .11, l + .3, 6, (x + px) / 2, (y + py) / 2, 0, 0xb9a694, { rz: -Math.atan2(dx, dy) }); px = x; py = y; } } }),
    skull: tpl(b => { b.ico(5, 0, 4.2, 0, 0xb9a694, { sz: 1.3, jitter: .06 }); b.box(5, 3, 5, 0, 1.6, 6, 0xa89684, { tx: .8 }); for (const s of [-1, 1]) { b.ico(1.3, s * 2.4, 4.8, 4.6, 0x0c0810, {}); b.cyl(1, 0, 9, 6, s * 6, 7.8, -1, 0xc8b6a2, { rz: -s * 1.0, rx: .3 }); } }),
    cactus: tpl(b => { b.cyl(.5, .45, 5, 7, 0, 2.5, 0, 0x20402f); for (const s of [-1, 1]) { b.cyl(.3, .3, 1.4, 6, s * .9, 2.4 + s * .5, 0, 0x20402f, { rz: Math.PI / 2 }); b.cyl(.3, .26, 1.9, 6, s * 1.5, 3.2 + s * .5, 0, 0x265038); } }),
    tower: tpl(b => { for (const s of [-1, 1]) { b.box(2.4, 74, 3.2, s * 17, 27, 0, 0x7a3a3e, { tx: .72, tz: .72 }); b.ico(.5, s * 17, 65.2, 0, 0xff3a2a, { emi: 2.4, detail: 0 }); for (let i = 0; i < 6; i++) b.box(.3, 2.6, .3, s * 15.6, 6 + i * 8.6, 1.4, 0xffd79a, { emi: 1.2 }); } for (const y of [22, 40, 58]) b.box(33, 2.6, 2.2, 0, y, 0, 0x8a4448); }),
    billboard: tpl(b => { for (const s of [-1, 1]) b.box(.5, 9, .5, s * 4, 4.5, 0, C.steel); b.box(13, 6.4, .5, 0, 11, 0, 0x111420); b.box(12.5, 5.9, .1, 0, 11, .3, 0x1d2550, { emi: .5 }); }),
  };
}
const NEON = [0xff2f7a, 0x27e0ff, 0xffb02e, 0x9a5bff, 0x39ff9d];
// ground palette and heightfield per biome
const GROUND = {
  pines: { c: [0x121a2a, 0x18263a], h: (x, n) => clamp((x - 20) / 60, 0, 1) * (6 + n * 30) + n * 1.5 - .6 },
  coast: { water: 1, c: [0x07202c, 0x0c3442], h: () => -7 },
  city: { c: [0x14121f, 0x1b1828], h: () => -.5 },
  mesa: { c: [0x3b1f2c, 0x57302f], h: (x, n) => clamp((x - 26) / 90, 0, 1) * (n * 16) + n * 2.4 - 1 },
  dawn: { water: 2, c: [0x8a5a80, 0xf0a890], h: (x, n) => -34 + n * 12 },
};
export class World {
  constructor(scene) { this.scene = scene; this.chunks = new Map(); this.lit = litMaterial(); this.road = roadMaterial(); T ??= templates(); this.lamps = []; }
  reset(track, biome) { for (const k of [...this.chunks.keys()]) this.drop(k); this.track = track; this.biome = biome; this.queue = []; }
  drop(k) { const c = this.chunks.get(k); c.road.geometry.dispose(); c.scene.geometry.dispose(); this.scene.remove(c.road, c.scene); this.chunks.delete(k); }
  update(z, origin, all) {
    const i0 = Math.floor(z / CHUNK), lo = i0 - 2, hi = i0 + AHEAD; let made = 0;
    for (const k of [...this.chunks.keys()]) if (k < lo || k > hi) this.drop(k);
    for (let i = i0 - 1; i <= hi; i++) if (!this.chunks.has(i)) { this.make(i); if (!all && ++made) break; }
    if (!this.chunks.has(lo) && !made) this.make(lo);
    for (const c of this.chunks.values()) { c.road.position.set(c.o.x - origin.x, c.o.y - origin.y, c.o.z - origin.z); c.scene.position.copy(c.road.position); }
  }
  make(i) {
    const z0 = i * CHUNK, tr = this.track, o = tr.center(z0, {}), R = rng(i * 7919 + tr.w[0][2] * 1000 | 0), p = {}, org = { x: o.x, y: o.y, z: o.z };
    const at = (x, z, y) => { tr.at(x, z, y, p); return [p.x - org.x, p.y - org.y, p.z - org.z]; };
    // road surface
    const N = 24, pos = [], uv = [], idx = [];
    for (let j = 0; j <= N; j++) for (const x of [-14, -5, 5, 14]) { pos.push(...at(x, z0 + j * CHUNK / N, 0)); uv.push(x, (z0 + j * CHUNK / N) % 12000); }
    for (let j = 0; j < N; j++) for (let q = 0; q < 3; q++) { const a = j * 4 + q; idx.push(a, a + 1, a + 5, a, a + 5, a + 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('ruv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
    const b = new Builder(), G = GROUND[this.biome]; this.terrain(b, G, z0, at, R); this.rails(b, z0, at); this['b_' + this.biome](b, z0, at, R, i, G);
    const road = new THREE.Mesh(g, this.road), scene = new THREE.Mesh(b.geometry(), this.lit); this.scene.add(road, scene); this.chunks.set(i, { road, scene, o: org });
  }
  put(b, t, at, x, z, y = 0, s = 1, ry = 0, sy = s, tint = 1) { const q = at(x, z, y); b.stamp(T[t], q[0], q[1], q[2], -this.track.heading(z) + ry, s, sy, tint); }
  n(x, z) { const f = (a, b) => Math.sin(a * .031 + b * .017) * .5 + Math.sin(a * .071 - b * .043 + 2) * .3 + Math.sin(a * .013 + b * .061 + 5) * .4; return clamp(f(x, z) * .5 + .5, 0, 1.2); }
  terrain(b, G, z0, at, R) {
    const xs = [14, 17, 22, 30, 42, 60, 85, 125, 190, 320], M = 8, c0 = new THREE.Color(G.c[0]), c1 = new THREE.Color(G.c[1]), c = new THREE.Color();
    for (const s of [-1, 1]) {
      const V = []; for (let j = 0; j <= M; j++) { const z = z0 + j * CHUNK / M; V.push(xs.map((x, k) => { const n = this.n(s * x, z); return [at(s * x, z, k === 0 ? (G.water ? -.6 : -.12) : G.h(x, n)), n]; })); }
      for (let j = 0; j < M; j++) for (let k = 0; k < xs.length - 1; k++) {
        const A = V[j][k], B = V[j][k + 1], D = V[j + 1][k + 1], E = V[j + 1][k], first = G.water && k === 0; if (first) { // bridge side wall
          const q = [at(s * 14, z0 + j * CHUNK / M, -2.4), at(s * 14, z0 + (j + 1) * CHUNK / M, -2.4), at(s * 14, z0 + (j + 1) * CHUNK / M, 0), at(s * 14, z0 + j * CHUNK / M, 0)]; s > 0 ? b.quad(q[0], q[1], q[2], q[3], C.conc) : b.quad(q[3], q[2], q[1], q[0], C.conc); }
        c.copy(c0).lerp(c1, clamp((A[1] + D[1]) * .5 + (R() - .5) * .22, 0, 1)); const h = c.getHex(), o = G.water === 1 ? { mat: 3 } : G.water === 2 ? { emi: .28 } : undefined;
        s > 0 ? b.quad(A[0], B[0], D[0], E[0], h, o) : b.quad(B[0], A[0], E[0], D[0], h, o);
      }
    }
  }
  rails(b, z0, at) { const n = 12, L = CHUNK / n; for (const s of [-1, 1]) for (let j = 0; j < n; j++) { const z = z0 + j * L, a = at(s * 13.4, z, .55), c = at(s * 13.4, z + L, .55), d = at(s * 13.4, z + L, .95), e = at(s * 13.4, z, .95); b.quad(a, c, d, e, 0x566072, { mat: 3 }); b.quad(e, d, c, a, 0x566072, { mat: 3 }); const q = at(s * 13.5, z, .45); b.box(.16, .95, .16, q[0], q[1], q[2], C.steel); b.box(.2, .16, .1, q[0], q[1] + .62, q[2] + .1, 0xff7a20, { emi: 1.1 }); } }
  wires(b, z, L, x, y, at) { let a = at(x, z, y); for (let j = 1; j <= 6; j++) { const f = j / 6, c = at(x, z + L * f, y - Math.sin(f * Math.PI) * 1.3); b.quad(a, c, [c[0], c[1] + .05, c[2]], [a[0], a[1] + .05, a[2]], 0x0a0a12); b.quad([a[0], a[1] + .05, a[2]], [c[0], c[1] + .05, c[2]], c, a, 0x0a0a12); a = c; } }
  b_pines(b, z0, at, R, i, G) {
    for (let k = 0; k < 74; k++) { const s = R.sign(), x = 17 + R() ** 1.7 * 105, z = z0 + R() * CHUNK, S = R.range(.75, 1.7); this.put(b, R() < .06 ? 'dead' : 'fir', at, s * x, z, G.h(x, this.n(s * x, z)) - .3, S, R() * 6, S * R.range(.9, 1.35), R.range(.7, 1.25)); }
    for (let k = 0; k < 5; k++) { const s = R.sign(), x = R.range(15.5, 24), z = z0 + R() * CHUNK; this.put(b, 'rock', at, s * x, z, -.2, R.range(.4, 1.1), R() * 6); }
    for (const q of [0, 48]) { this.put(b, 'pole', at, -16.5, z0 + q); for (const x of [-1.6, 1.6]) this.wires(b, z0 + q, 48, -16.5 + x, 10.2, at); }
    if (R() < .3) { const s = R.sign(), z = z0 + 40, x = 34; this.put(b, 'cabin', at, s * x, z, G.h(x, this.n(s * x, z)) - .4, 1, R() * .8); }
    if (i % 9 === 5) this.put(b, 'gantry', at, 0, z0 + 20); if (i % 5 === 2) this.put(b, 'lamp', at, 14.6, z0 + 60);
  }
  b_coast(b, z0, at, R, i) {
    this.put(b, 'pylon', at, 0, z0); this.put(b, 'pylon', at, 0, z0 + 48); this.put(b, 'lampCold', at, 14.4, z0 + 10); this.put(b, 'lampCold', at, -14.4, z0 + 58, 0, 1, Math.PI);
    for (let k = 0; k < 3; k++) this.put(b, 'buoy', at, R.sign() * R.range(30, 120), z0 + R() * CHUNK, -6.6, R.range(.9, 1.6)); for (let k = 0; k < 5; k++) this.put(b, 'rock', at, R.sign() * R.range(26, 150), z0 + R() * CHUNK, -8, R.range(1.5, 5), R() * 6);
    if (i % 6 === 3) this.put(b, 'light', at, R.sign() * 62, z0 + 40, -7, 1.3); if (i % 5 === 1) this.put(b, 'hull_', at, R.sign() * 52, z0 + 50, -7, 1.3, R() * 6); if (i % 11 === 6) this.put(b, 'gantry', at, 0, z0 + 30);
    for (let k = 0; k < 26; k++) { const q = at(R.sign() * R.range(20, 160), z0 + R() * CHUNK, -6.85); b.box(R.range(1.5, 6), .05, .14, q[0], q[1], q[2], 0x9fe8ff, { emi: .35, ry: R() * .5 }); }
  }
  b_city(b, z0, at, R, i) {
    for (const s of [-1, 1]) for (let row = 0; row < 3; row++) { let z = z0; while (z < z0 + CHUNK - 6) { const d = R.range(13, 24), w = R.range(12, 22), h = R.range(14, 34) * (1 + row * .85) * (R() < .12 ? 2 : 1), x = 29 + row * 30 + w / 2; const q = at(s * x, z + d / 2, h / 2 - 1), ry = -this.track.heading(z); b.push(q[0], q[1], q[2], 0, ry); b.box(w, h, d, 0, 0, 0, 0x191627, { mat: 1, top: 0x0e0c17 }); if (R() < .5) b.box(w * .4, 3, d * .4, 0, h / 2 + 1.5, 0, 0x14111f); if (R() < .3) { b.box(.2, 9, .2, 0, h / 2 + 5, 0, C.steel); b.ico(.35, 0, h / 2 + 9.6, 0, 0xff3040, { emi: 2.2, detail: 0 }); }
        if (row === 0) { const c = R.pick(NEON), t = R(); if (t < .45) b.box(.4, h * .55, 1.6, -s * (w / 2 + .5), R.range(-2, 3), d * .3, c, { emi: 1.5 }); else if (t < .8) { b.box(.3, .35, d * .9, -s * (w / 2 + .15), -h / 2 + 6, 0, c, { emi: 1.7 }); b.box(.3, .35, d * .9, -s * (w / 2 + .15), -h / 2 + 7.2, 0, R.pick(NEON), { emi: 1.5 }); } }
        b.pop(); z += d + R.range(1.5, 7); } }
    this.put(b, 'lampCold', at, 14.6, z0 + 24); this.put(b, 'lampCold', at, -14.6, z0 + 72, 0, 1, Math.PI); if (i % 4 === 1) this.put(b, 'gantry', at, 0, z0 + 50);
    if (i % 3 === 0) { const s = R.sign(), z = z0 + R() * 80; this.put(b, 'billboard', at, s * 21, z, -.4, 1, -s * .5); const q = at(s * 21, z, 11.4); b.push(q[0], q[1], q[2], 0, -this.track.heading(z) - s * .5); for (let k = 0; k < 6; k++) b.box(R.range(1, 5), .6, .1, R.range(-3, 3), 1.6 - k * .7, .45, R.pick(NEON), { emi: 1.6 }); b.pop(); }
    if (i % 7 === 4) { const n = 8; for (let k = 0; k < n; k++) { const q = at(-56 + k * 16, z0 + 70, 15); b.box(16.4, 1.6, 9, q[0], q[1], q[2], 0x23202f, { ry: -this.track.heading(z0) }); b.box(16.4, .18, .2, q[0], q[1] - .5, q[2] + 4.6, 0xff2f7a, { emi: 1.7, ry: -this.track.heading(z0) }); if (Math.abs(k - 3.5) > 1) b.box(2, 16, 2, q[0], q[1] - 8, q[2], 0x23202f); } }
  }
  b_mesa(b, z0, at, R, i, G) {
    for (let k = 0; k < 3; k++) { const s = R.sign(), x = R.range(80, 230), z = z0 + R() * CHUNK, r = R.range(14, 34), h = R.range(22, 62), q = at(s * x, z, 0); let y = q[1] - 4, rr = r; for (let l = 0; l < 4; l++) { const hh = h * [.34, .22, .3, .14][l]; b.cyl(rr, rr * .88, hh, 9, q[0], y + hh / 2, q[2], [0x4a2430, 0x7a3c38, 0x5c2c34, 0x8f4a3e][l], { ry: l * .4 }); y += hh; rr *= [.8, .97, .8, .9][l]; } }
    for (let k = 0; k < 10; k++) { const s = R.sign(), x = R.range(17, 90), z = z0 + R() * CHUNK; this.put(b, R() < .45 ? 'cactus' : 'rock', at, s * x, z, G.h(x, this.n(s * x, z)) - .3, R.range(.8, 1.7), R() * 6, undefined, 1.3); }
    if (i % 3 === 1) for (let k = 0; k < 4; k++) this.put(b, 'rib', at, 0, z0 + 14 + k * 17, 0, 1 + Math.sin(k * .9) * .14, 0); if (i % 5 === 3) this.put(b, 'skull', at, R.sign() * 32, z0 + 40, -1, 1.25, R.range(-.6, .6)); if (i % 4 === 0) this.put(b, 'lamp', at, 14.6, z0 + 60);
  }
  b_dawn(b, z0, at, R, i) {
    if (i % 2 === 0) this.put(b, 'tower', at, 0, z0); const n = 8, L = CHUNK / n, y = z => { const f = ((z / (CHUNK * 2)) % 1 + 1) % 1; return 6 + 56 * (2 * f - 1) ** 2; };
    for (const s of [-1, 1]) for (let j = 0; j < n; j++) { const z = z0 + j * L, a = at(s * 16.2, z, y(z)), c = at(s * 16.2, z + L, y(z + L)); for (const f of [0, 1]) { const A = [a[0], a[1] + .4, a[2]], D = [c[0], c[1] + .4, c[2]]; f ? b.quad(a, c, D, A, 0x9a4a4c) : b.quad(A, D, c, a, 0x9a4a4c); } const m = at(s * 16.2, z, y(z) / 2); b.box(.12, y(z), .12, m[0], m[1], m[2], 0x8a4448); }
    for (let k = 0; k < 7; k++) { const q = at(R.sign() * R.range(40, 260), z0 + R() * CHUNK, R.range(-30, -20)); b.ico(R.range(8, 22), q[0], q[1], q[2], 0xe0a0a0, { sy: .35, jitter: .1, emi: .3 }); }
    this.put(b, 'pylon', at, 0, z0 + 48);
  }
}
