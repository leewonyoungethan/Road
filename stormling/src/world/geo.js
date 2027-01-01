// Geometry builder: everything in the game is modelled in code from tinted primitives
// that get merged into one vertex-coloured buffer per piece.
import * as THREE from 'three';
import { noise2, clamp, lerp } from '../core/util.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Matrix3(), _v = new THREE.Vector3();
const _c = new THREE.Color();

export class GB {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.fx = []; }
  // o: {x,y,z,rx,ry,rz,sx,sy,sz, color, top (colour at the top), ao, sway, glow, jitter, flat}
  add(geo, color, o = {}) {
    let g = geo;
    if (o.warp) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); o.warp(_v); p.setXYZ(i, _v.x, _v.y, _v.z); } g.computeVertexNormals(); }
    if (g.index) g = g.toNonIndexed();
    if (o.flat) g.computeVertexNormals();
    g.computeBoundingBox();
    const bb = g.boundingBox, hy = Math.max(1e-4, bb.max.y - bb.min.y);
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); _q.setFromEuler(_e);
    _m.compose(_p.set(o.x || 0, o.y || 0, o.z || 0), _q, _s.set(o.sx ?? o.s ?? 1, o.sy ?? o.s ?? 1, o.sz ?? o.s ?? 1));
    _n.getNormalMatrix(_m);
    const P = g.attributes.position, N = g.attributes.normal;
    const a = _c.set(color).clone(), b = o.top !== undefined ? new THREE.Color(o.top) : a;
    const ao = o.ao ?? 0.16, jit = o.jitter ?? 0.05;
    let fj = 1;
    for (let i = 0; i < P.count; i++) {
      if (i % 3 === 0) fj = 1 + (Math.sin(i * 12.9898 + this.pos.length * 0.37) * 43758.5453 % 1) * jit;
      _v.fromBufferAttribute(P, i);
      const ty = (_v.y - bb.min.y) / hy;
      _v.applyMatrix4(_m); this.pos.push(_v.x, _v.y, _v.z);
      const sway = typeof o.sway === 'function' ? o.sway(_v) : (o.sway || 0);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); this.nor.push(_v.x, _v.y, _v.z);
      const k = (1 - ao * (1 - ty)) * fj;
      this.col.push(lerp(a.r, b.r, ty) * k, lerp(a.g, b.g, ty) * k, lerp(a.b, b.b, ty) * k);
      this.fx.push(sway, o.glow || 0);
    }
    return this;
  }
  box(w, h, d, c, o = {}) { // origin at base centre; taper shrinks the top, bev chamfers vertical edges
    let g;
    if (o.bev) { const s = new THREE.Shape(), b = o.bev, x = w / 2, z = d / 2; s.moveTo(-x + b, -z); s.lineTo(x - b, -z); s.lineTo(x, -z + b); s.lineTo(x, z - b); s.lineTo(x - b, z); s.lineTo(-x + b, z); s.lineTo(-x, z - b); s.lineTo(-x, -z + b); s.closePath(); g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); }
    else { g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); }
    if (o.taper !== undefined) { const t = o.taper, p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = lerp(1, t, p.getY(i) / h); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * (o.taperZ === undefined ? k : lerp(1, o.taperZ, p.getY(i) / h))); } o = { ...o, flat: true }; }
    return this.add(g, c, o);
  }
  cyl(rt, rb, h, seg, c, o = {}) { const g = new THREE.CylinderGeometry(rt, rb, h, seg, o.hs || 1, !!o.open); g.translate(0, h / 2, 0); return this.add(g, c, { flat: !o.soft, ...o }); }
  cone(r, h, seg, c, o = {}) { return this.cyl(0.0001, r, h, seg, c, o); }
  ball(r, c, o = {}) { // smooth-shaded sphere; rough displaces it with noise
    const g = new THREE.IcosahedronGeometry(r, o.detail ?? 2);
    if (o.rough) { const p = g.attributes.position, f = (o.freq || 1.6) / r; for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i); const n = noise2(_v.x * f + 9.1 + _v.y * f * 0.7, _v.z * f - _v.y * f * 0.9 + 4.2, o.seed || 3); _v.multiplyScalar(1 + (n - 0.5) * 2 * o.rough); p.setXYZ(i, _v.x, _v.y, _v.z); } }
    if (o.flat !== true) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { _v.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, _v.x, _v.y, _v.z); } }
    return this.add(g, c, { ao: 0.3, ...o });
  }
  prism(w, h, d, c, o = {}) { // triangular roof volume, ridge along z
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return this.add(g, c, { flat: true, ...o });
  }
  torus(r, t, c, o = {}) { return this.add(new THREE.TorusGeometry(r, t, o.seg2 || 6, o.seg || 14, o.arc || Math.PI * 2), c, { flat: false, ...o }); }
  rock(r, c, o = {}) { return this.ball(r, c, { detail: 1, rough: 0.28, flat: true, ao: 0.35, jitter: 0.1, ...o }); }
  lathe(pts, seg, c, o = {}) { return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg), c, { flat: !o.soft, ...o }); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aFx', new THREE.Float32BufferAttribute(this.fx, 2));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
