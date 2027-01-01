// Mesh builder: every prop, building and vehicle is assembled from primitives
// into one vertex-coloured geometry, so the whole city shares a single material.
import * as THREE from 'three';

const col = new THREE.Color(), v = new THREE.Vector3(), n = new THREE.Vector3();
const M = new THREE.Matrix4(), N3 = new THREE.Matrix3(), E = new THREE.Euler(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3();

function chamferBox(w, h, d, c) {
  const X = w / 2, Y = h / 2, Z = d / 2;
  c = Math.min(c, X * 0.9, Y * 0.9, Z * 0.9);
  const pos = [], nor = [], idx = [], id = {};
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const k = `${sx}${sy}${sz}`;
    id[k] = pos.length / 3;
    pos.push(sx * X, sy * (Y - c), sz * (Z - c), sx * (X - c), sy * Y, sz * (Z - c), sx * (X - c), sy * (Y - c), sz * Z);
    nor.push(sx, 0, 0, 0, sy, 0, 0, 0, sz);
  }
  const at = (sx, sy, sz, a) => id[`${sx}${sy}${sz}`] + a;
  const tri = (a, b, c2, out) => {
    const p = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    const A = p(a), B = p(b), C = p(c2);
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    const d2 = (uy * vz - uz * vy) * out[0] + (uz * vx - ux * vz) * out[1] + (ux * vy - uy * vx) * out[2];
    d2 > 0 ? idx.push(a, b, c2) : idx.push(a, c2, b);
  };
  const quad = (a, b, c2, d2, o) => { tri(a, b, c2, o); tri(a, c2, d2, o); };
  for (const s of [-1, 1]) {
    quad(at(s, -1, -1, 0), at(s, 1, -1, 0), at(s, 1, 1, 0), at(s, -1, 1, 0), [s, 0, 0]);
    quad(at(-1, s, -1, 1), at(1, s, -1, 1), at(1, s, 1, 1), at(-1, s, 1, 1), [0, s, 0]);
    quad(at(-1, -1, s, 2), at(1, -1, s, 2), at(1, 1, s, 2), at(-1, 1, s, 2), [0, 0, s]);
    for (const t of [-1, 1]) {
      quad(at(s, t, -1, 0), at(s, t, 1, 0), at(s, t, 1, 1), at(s, t, -1, 1), [s, t, 0]);
      quad(at(s, -1, t, 0), at(s, 1, t, 0), at(s, 1, t, 2), at(s, -1, t, 2), [s, 0, t]);
      quad(at(-1, s, t, 1), at(1, s, t, 1), at(1, s, t, 2), at(-1, s, t, 2), [0, s, t]);
      for (const r of [-1, 1]) tri(at(s, t, r, 0), at(s, t, r, 1), at(s, t, r, 2), [s, t, r]);
    }
  }
  return { pos, nor, idx };
}
const fromThree = (g) => ({ pos: g.attributes.position.array, nor: g.attributes.normal.array, idx: g.index ? g.index.array : [...Array(g.attributes.position.count).keys()] });
const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };

export class G {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; this.stack = []; this.base = new THREE.Matrix4(); }
  // Run fn with a local transform (x,y,z, rotY, scale)
  at(x, y, z, ry, s, fn, rx = 0, rz = 0) {
    const old = this.base.clone();
    this.base.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s)));
    fn(this); this.base = old; return this;
  }
  add(src, x, y, z, color, o = {}) {
    E.set(o.rx || 0, o.ry || 0, o.rz || 0); Q.setFromEuler(E);
    S.set(o.sx || 1, o.sy || 1, o.sz || 1); P.set(x, y, z);
    M.compose(P, Q, S).premultiply(this.base); N3.getNormalMatrix(M);
    const b = this.p.length / 3, { pos, nor, idx } = src;
    col.set(color); const r = col.r, g = col.g, bl = col.b;
    let c2 = null; if (o.top) c2 = new THREE.Color(o.top);
    let y0 = Infinity, y1 = -Infinity;
    if (c2) for (let k = 1; k < pos.length; k += 3) { y0 = Math.min(y0, pos[k]); y1 = Math.max(y1, pos[k]); }
    for (let k = 0; k < pos.length; k += 3) {
      v.set(pos[k], pos[k + 1], pos[k + 2]).applyMatrix4(M); n.set(nor[k], nor[k + 1], nor[k + 2]).applyMatrix3(N3).normalize();
      this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z);
      if (c2) { const t = (pos[k + 1] - y0) / (y1 - y0); this.c.push(r + (c2.r - r) * t, g + (c2.g - g) * t, bl + (c2.b - bl) * t); } else this.c.push(r, g, bl);
      this.m.push(o.glow || 0, o.gloss || 0, o.mask || 0);
    }
    const flip = M.determinant() < 0;
    for (let k = 0; k < idx.length; k += 3) flip ? this.i.push(b + idx[k], b + idx[k + 2], b + idx[k + 1]) : this.i.push(b + idx[k], b + idx[k + 1], b + idx[k + 2]);
    return this;
  }
  box(w, h, d, x, y, z, c, o = {}) { const ch = o.ch ?? Math.min(w, h, d) * 0.12; if (ch <= 0.02) return this.add(memo(`b${w},${h},${d}`, () => fromThree(new THREE.BoxGeometry(w, h, d))), x, y, z, c, o); return this.add(chamferBox(w, h, d, ch), x, y, z, c, o); }
  // Single outward quad facing +z (rotated by ry) – used for glass.
  quad(w, h, x, y, z, c, o = {}) { return this.add({ pos: [-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0], nor: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], idx: [0, 1, 2, 0, 2, 3] }, x, y, z, c, o); }
  cyl(rt, rb, h, x, y, z, c, o = {}) { const s = o.seg || 10; return this.add(memo(`c${rt},${rb},${h},${s}`, () => fromThree(new THREE.CylinderGeometry(rt, rb, h, s))), x, y, z, c, o); }
  cone(r, h, x, y, z, c, o = {}) { const s = o.seg || 10; return this.add(memo(`k${r},${h},${s}`, () => fromThree(new THREE.ConeGeometry(r, h, s))), x, y, z, c, o); }
  sph(r, x, y, z, c, o = {}) { const s = o.seg || 10; return this.add(memo(`s${r},${s}`, () => fromThree(new THREE.SphereGeometry(r, s, Math.max(5, s * 0.7 | 0)))), x, y, z, c, o); }
  ico(r, x, y, z, c, o = {}) { const d = o.det ?? 1; return this.add(memo(`i${r},${d}`, () => fromThree(new THREE.IcosahedronGeometry(r, d))), x, y, z, c, o); }
  dome(r, x, y, z, c, o = {}) { const s = o.seg || 14; return this.add(memo(`d${r},${s}`, () => fromThree(new THREE.SphereGeometry(r, s, 7, 0, Math.PI * 2, 0, Math.PI / 2))), x, y, z, c, o); }
  tor(r, t, x, y, z, c, o = {}) { const s = o.seg || 16; return this.add(memo(`t${r},${t},${s}`, () => fromThree(new THREE.TorusGeometry(r, t, 6, s))), x, y, z, c, o); }
  // Gable prism, ridge along x
  prism(w, h, d, x, y, z, c, o = {}) {
    const X = w / 2, Z = d / 2, L = Math.hypot(Z, h), ny = Z / L, nz = h / L;
    const pos = [-X, 0, Z, X, 0, Z, X, h, 0, -X, h, 0, X, 0, -Z, -X, 0, -Z, -X, h, 0, X, h, 0, X, 0, Z, X, 0, -Z, X, h, 0, -X, 0, -Z, -X, 0, Z, -X, h, 0];
    const nor = [0, ny, nz, 0, ny, nz, 0, ny, nz, 0, ny, nz, 0, ny, -nz, 0, ny, -nz, 0, ny, -nz, 0, ny, -nz, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0];
    return this.add({ pos, nor, idx: [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 11, 12, 13] }, x, y, z, c, o);
  }
  // Surface of revolution: pts = [[r,y],...]
  lathe(pts, x, y, z, c, o = {}) { return this.add(fromThree(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), o.seg || 14)), x, y, z, c, o); }
  // Darken toward the bottom for fake contact shadow.
  ao(h = 1, k = 0.35) { for (let j = 0; j < this.p.length / 3; j++) { const t = 1 - k * Math.max(0, 1 - this.p[j * 3 + 1] / h); this.c[j * 3] *= t; this.c[j * 3 + 1] *= t; this.c[j * 3 + 2] *= t; } return this; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 3));
    g.setIndex(this.i); g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
