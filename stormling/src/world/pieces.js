// One pool for every solid thing on screen (props, debris, creatures, bosses, projectiles).
// Every frame the visible ones are packed into per-type instance buffers, so cost follows what you see.
import * as THREE from 'three';
import { PROPS, getGeo } from './props.js';
import { stormify } from '../gfx/shared.js';

export class Pieces {
  constructor(scene, max = 16000) {
    this.scene = scene; this.max = max;
    this.M = new Float32Array(max * 16); this.T = new Float32Array(max * 3); this.R = new Float32Array(max);
    this.type = new Int16Array(max).fill(-1); this.free = []; this.top = 0; this.hidden = new Uint8Array(max);
    this.types = []; this.byName = new Map();
    this.mat = stormify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 }));
    this.group = new THREE.Group(); scene.add(this.group);
    this.planes = new Float32Array(24); this._f = new THREE.Frustum(); this._pm = new THREE.Matrix4();
  }
  typeId(name) {
    let id = this.byName.get(name); if (id !== undefined) return id;
    const geo = getGeo(name).clone(), o = PROPS[name]; id = this.types.length;
    const t = { name, geo, rad: geo.boundingSphere.radius + geo.boundingSphere.center.length(), size: geo.boundingSphere.radius, cap: 0, mesh: null, n: 0, shadow: o.shadow }; this.types.push(t); this.byName.set(name, id); this.grow(t, 32); return id;
  }
  grow(t, cap) {
    const old = t.mesh; const m = new THREE.InstancedMesh(t.geo, this.mat, cap); m.frustumCulled = false; m.castShadow = t.shadow; m.receiveShadow = true;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); m.instanceColor.array.set(old.instanceColor.array); this.group.remove(old); old.dispose(); }
    t.mesh = m; t.cap = cap; this.group.add(m);
  }
  alloc(name) {
    const i = this.free.length ? this.free.pop() : this.top < this.max ? this.top++ : -1; if (i < 0) return -1;
    const ty = this.typeId(name); this.type[i] = ty; this.hidden[i] = 0; this.T[i * 3] = this.T[i * 3 + 1] = this.T[i * 3 + 2] = 1; this.R[i] = this.types[ty].rad; return i;
  }
  release(i) { if (i < 0 || this.type[i] < 0) return; this.type[i] = -1; this.free.push(i); }
  size(i) { return this.types[this.type[i]].size; }
  // position + yaw/pitch/roll + scale, without allocating
  set(i, x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) {
    const M = this.M, o = i * 16, a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz), ce = c * e, cf = c * f, de = d * e, df = d * f;
    M[o] = (ce + df * b) * sx; M[o + 4] = (de * b - cf) * sy; M[o + 8] = a * d * sz; M[o + 1] = a * f * sx; M[o + 5] = a * e * sy; M[o + 9] = -b * sz; M[o + 2] = (cf * b - de) * sx; M[o + 6] = (df + ce * b) * sy; M[o + 10] = a * c * sz;
    M[o + 3] = M[o + 7] = M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
    this.R[i] = this.types[this.type[i]].rad * Math.max(sx, sy, sz);
  }
  setM(i, m4) { this.M.set(m4.elements, i * 16); const e = m4.elements; this.R[i] = this.types[this.type[i]].rad * Math.hypot(e[0], e[1], e[2]) * 1.2; }
  tint(i, r, g, b) { const o = i * 3; this.T[o] = r; this.T[o + 1] = g; this.T[o + 2] = b; }
  pack(camera, margin, minPix) {
    this._pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this._f.setFromProjectionMatrix(this._pm);
    const P = this.planes; this._f.planes.forEach((p, k) => { P[k * 4] = p.normal.x; P[k * 4 + 1] = p.normal.y; P[k * 4 + 2] = p.normal.z; P[k * 4 + 3] = p.constant; });
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, M = this.M, T = this.T, R = this.R, types = this.types;
    for (const t of types) t.n = 0;
    for (let i = 0; i < this.top; i++) {
      const ty = this.type[i]; if (ty < 0 || this.hidden[i]) continue;
      const o = i * 16, x = M[o + 12], y = M[o + 13], z = M[o + 14], r = R[i], rr = r + margin; let ok = true;
      for (let k = 0; k < 20; k += 4) if (P[k] * x + P[k + 1] * y + P[k + 2] * z + P[k + 3] < -rr) { ok = false; break; }
      if (!ok) continue;
      const dx = x - cx, dy = y - cy, dz = z - cz; if (r * r < (dx * dx + dy * dy + dz * dz) * minPix) continue;
      const t = types[ty]; if (t.n >= t.cap) this.grow(t, t.cap * 2);
      const a = t.mesh.instanceMatrix.array, q = t.n * 16; for (let k = 0; k < 16; k++) a[q + k] = M[o + k];
      const c = t.mesh.instanceColor.array, w = t.n * 3, v = i * 3; c[w] = T[v]; c[w + 1] = T[v + 1]; c[w + 2] = T[v + 2]; t.n++;
    }
    for (const t of types) { const m = t.mesh; m.count = t.n; m.visible = t.n > 0; if (t.n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, t.n * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, t.n * 3); m.instanceColor.needsUpdate = true; } }
  }
  dispose() { for (const t of this.types) { t.mesh.dispose(); t.geo.dispose(); } this.mat.dispose(); this.scene.remove(this.group); }
}
