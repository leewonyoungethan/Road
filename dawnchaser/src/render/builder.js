import * as THREE from 'three';
// Builds flat-shaded, vertex-coloured geometry. Everything in the game is made with this: no imported assets.
// aux = (emissive, swing amplitude, swing phase, material id)   material ids: 0 plain, 1 window facade, 2 tv static, 3 glossy paint
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _col = new THREE.Color(), _e = new THREE.Euler();
export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.aux = []; this.m = new THREE.Matrix4(); this.stack = []; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { this.stack.push(this.m.clone()); const t = new THREE.Matrix4().makeRotationFromEuler(_e.set(rx, ry, rz)); t.setPosition(x, y, z); if (s !== 1) t.scale(_v.set(s, s, s)); this.m.multiply(t); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  tri(a, b, c, color, o = {}) {
    _a.fromArray(a).applyMatrix4(this.m); _b.fromArray(b).applyMatrix4(this.m); _c.fromArray(c).applyMatrix4(this.m);
    const n = _v.copy(_b).sub(_a).cross(_c.clone().sub(_a)).normalize(); _col.setHex(color); if (!(o.emi > .8)) { _col.r **= 1.65; _col.g **= 1.65; _col.b **= 1.65; }
    const sw = o.swing, P = [a, b, c], W = [_a, _b, _c];
    for (let i = 0; i < 3; i++) { this.pos.push(W[i].x, W[i].y, W[i].z); this.nor.push(n.x, n.y, n.z); this.col.push(_col.r, _col.g, _col.b); this.aux.push(o.emi || 0, sw ? sw.amp * sw.w(W[i]) : 0, sw ? sw.phase : 0, o.mat || 0); }
    return this;
  }
  quad(a, b, c, d, color, o) { this.tri(a, b, c, color, o); return this.tri(a, c, d, color, o); }
  // box centred at x,y,z; top can be tapered (tx, tz) and shifted (sz)
  box(w, h, d, x, y, z, color, o = {}) {
    const W = w / 2, H = h / 2, D = d / 2, tw = W * (o.tx ?? 1), td = D * (o.tz ?? 1), s = o.sz || 0;
    if (o.rx || o.ry || o.rz) { this.push(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0); x = y = z = 0; }
    const p = [[-W, -H, -D], [W, -H, -D], [W, -H, D], [-W, -H, D], [-tw, H, -td + s], [tw, H, -td + s], [tw, H, td + s], [-tw, H, td + s]].map(q => [q[0] + x, q[1] + y, q[2] + z]);
    const f = (a, b, c, e, cc) => this.quad(p[a], p[b], p[c], p[e], cc ?? color, o);
    f(4, 7, 6, 5, o.top); f(0, 1, 2, 3); f(3, 2, 6, 7); f(1, 0, 4, 5); f(2, 1, 5, 6); f(0, 3, 7, 4);
    if (o.rx || o.ry || o.rz) this.pop();
    return this;
  }
  // tapered cylinder along y
  cyl(r0, r1, h, seg, x, y, z, color, o = {}) {
    this.push(x, y, z, o.rx || 0, o.ry || 0, o.rz || 0); const q = { ...o };
    for (let i = 0; i < seg; i++) {
      const a = i / seg * 6.2832, b = (i + 1) / seg * 6.2832, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      const A = [ca * r0, -h / 2, sa * r0], B = [cb * r0, -h / 2, sb * r0], C = [cb * r1, h / 2, sb * r1], D = [ca * r1, h / 2, sa * r1];
      if (r0 > 0) this.tri(A, C, B, color, q); if (r1 > 0) this.tri(A, D, C, color, q);
      if (r1 > 0 && !o.open) this.tri(D, [0, h / 2, 0], C, o.top ?? color, q); if (r0 > 0 && !o.open) this.tri(B, [0, -h / 2, 0], A, color, q);
    }
    return this.pop();
  }
  ico(r, x, y, z, color, o = {}) {
    const g = new THREE.IcosahedronGeometry(1, o.detail ?? 1), p = g.attributes.position, sx = o.sx ?? 1, sy = o.sy ?? 1, sz = o.sz ?? 1, j = o.jitter || 0;
    const k = i => { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), n = 1 + j * Math.sin(X * 12.9 + Y * 78.2 + Z * 37.7); return [X * r * sx * n + x, Y * r * sy * n + y, Z * r * sz * n + z]; };
    for (let i = 0; i < p.count; i += 3) this.tri(k(i), k(i + 1), k(i + 2), color, o); g.dispose(); return this;
  }
  // side profile [[z,y],...] extruded across x, with per-point half widths
  hull(pts, color, o = {}) {
    const n = pts.length;
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], c = (o.colors && o.colors[i]) ?? color, q = o.opts && o.opts[i] || o; this.quad([-b[2], b[1], b[0]], [b[2], b[1], b[0]], [a[2], a[1], a[0]], [-a[2], a[1], a[0]], c, q); }
    const cz = pts.reduce((s, p) => s + p[0], 0) / n, cy = pts.reduce((s, p) => s + p[1], 0) / n, cw = Math.max(...pts.map(p => p[2])) * (o.bulge ?? 1.0);
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], c = o.side ?? color; this.tri([a[2], a[1], a[0]], [b[2], b[1], b[0]], [cw, cy, cz], c, o); this.tri([-b[2], b[1], b[0]], [-a[2], a[1], a[0]], [-cw, cy, cz], c, o); }
    return this;
  }
  arrays() { return { pos: new Float32Array(this.pos), nor: new Float32Array(this.nor), col: new Float32Array(this.col), aux: new Float32Array(this.aux) }; }
  // copy a prebuilt template into this one
  stamp(t, x, y, z, ry = 0, s = 1, sy = s, tint = 1) {
    const c = Math.cos(ry), q = Math.sin(ry), P = t.pos, N = t.nor, n = P.length;
    for (let i = 0; i < n; i += 3) { const X = P[i] * s, Z = P[i + 2] * s; this.pos.push(X * c + Z * q + x, P[i + 1] * sy + y, -X * q + Z * c + z); this.nor.push(N[i] * c + N[i + 2] * q, N[i + 1], -N[i] * q + N[i + 2] * c); this.col.push(t.col[i] * tint, t.col[i + 1] * tint, t.col[i + 2] * tint); }
    const A = t.aux; for (let i = 0; i < A.length; i++) this.aux.push(A[i]); return this;
  }
  geometry() { return toGeometry(this.arrays()); }
}
export function toGeometry(a) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3));
  g.setAttribute('acol', new THREE.BufferAttribute(a.col, 3)); g.setAttribute('aux', new THREE.BufferAttribute(a.aux, 4)); g.computeBoundingSphere(); return g;
}
