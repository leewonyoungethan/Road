import * as THREE from 'three';
import { FX_V, FX_F, U } from './shaders.js';
const MAX = 3600;
class Batch {
  constructor(scene, blending, order) {
    this.p = new Float32Array(MAX * 12); this.c = new Float32Array(MAX * 16); this.u = new Float32Array(MAX * 16); this.n = 0;
    const g = this.g = new THREE.BufferGeometry(), idx = new Uint16Array(MAX * 6); for (let i = 0; i < MAX; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('qc', new THREE.BufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('qu', new THREE.BufferAttribute(this.u, 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: FX_V, fragmentShader: FX_F, uniforms: { ...U, uK: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending })); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; scene.add(this.mesh);
  }
  quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, r, g, b, a, k, p, v0 = 0, v1 = 1) {
    if (this.n >= MAX) return; const i = this.n++, P = this.p, C = this.c, W = this.u, j = i * 12, q = i * 16;
    P[j] = ax; P[j + 1] = ay; P[j + 2] = az; P[j + 3] = bx; P[j + 4] = by; P[j + 5] = bz; P[j + 6] = cx; P[j + 7] = cy; P[j + 8] = cz; P[j + 9] = dx; P[j + 10] = dy; P[j + 11] = dz;
    for (let e = 0; e < 4; e++) { const o = q + e * 4; C[o] = r; C[o + 1] = g; C[o + 2] = b; C[o + 3] = a; W[o] = e === 1 || e === 2 ? 1 : 0; W[o + 1] = e > 1 ? v1 : v0; W[o + 2] = k; W[o + 3] = p; }
  }
  flush() { const g = this.g; g.setDrawRange(0, this.n * 6); for (const k of ['position', 'qc', 'qu']) { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4 * a.itemSize); a.needsUpdate = true; } this.n = 0; }
}
const _r = new THREE.Vector3(), _u = new THREE.Vector3();
// pattern ids, see FX_F
export const PAT = { glow: 0, beam: 1, circle: 2, lane: 3, ring: 4, smoke: 5, pool: 6, tar: 7, ember: 8, flame: 9, cone: 10 };
export class Fx {
  constructor(scene) { this.add = new Batch(scene, THREE.AdditiveBlending, 5); this.mix = new Batch(scene, THREE.NormalBlending, 3); this.parts = []; this.lights = []; this.q = {}; this.q2 = {}; this.density = 1; }
  begin(cam, track, origin) { this.track = track; this.o = origin; _r.setFromMatrixColumn(cam.matrixWorld, 0); _u.setFromMatrixColumn(cam.matrixWorld, 1); this.cam = cam.position; }
  // road space -> render space
  at(x, z, y, out) { this.track.at(x, z, y, out); out.x -= this.o.x; out.y -= this.o.y; out.z -= this.o.z; return out; }
  sprite(B, p, s, c, a, k = 0, v = 0, rot = 0) { const cs = Math.cos(rot) * s, sn = Math.sin(rot) * s, rx = _r.x * cs + _u.x * sn, ry = _r.y * cs + _u.y * sn, rz = _r.z * cs + _u.z * sn, ux = _u.x * cs - _r.x * sn, uy = _u.y * cs - _r.y * sn, uz = _u.z * cs - _r.z * sn; B.quad(p.x - rx - ux, p.y - ry - uy, p.z - rz - uz, p.x + rx - ux, p.y + ry - uy, p.z + rz - uz, p.x + rx + ux, p.y + ry + uy, p.z + rz + uz, p.x - rx + ux, p.y - ry + uy, p.z - rz + uz, c[0], c[1], c[2], a, k, v); }
  // camera-facing line between two render-space points
  line(B, a, b, w, c, al, core = .6) { let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; const vx = a.x - this.cam.x, vy = a.y - this.cam.y, vz = a.z - this.cam.z; let nx = dy * vz - dz * vy, ny = dz * vx - dx * vz, nz = dx * vy - dy * vx; const l = w / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l; B.quad(a.x - nx, a.y - ny, a.z - nz, a.x + nx, a.y + ny, a.z + nz, b.x + nx, b.y + ny, b.z + nz, b.x - nx, b.y - ny, b.z - nz, c[0], c[1], c[2], al, PAT.beam, core); }
  // flat decal on the road around x,z
  decal(B, x, z, rx, rz, c, a, k, v = 0, y = .06) { const p = this.at(x, z, y, this.q), q = p.a, cs = Math.cos(q), sn = Math.sin(q), X = rx * cs, Z = rx * sn, FX = rz * sn, FZ = -rz * cs; let b = p.y, f = p.y; if (rz > 2.5) { const h = this.track.height(z); b += this.track.height(z - rz) - h; f += this.track.height(z + rz) - h; } /* big ones lie on the slope */ B.quad(p.x - X - FX, b, p.z - Z - FZ, p.x + X - FX, b, p.z + Z - FZ, p.x + X + FX, f, p.z + Z + FZ, p.x - X + FX, f, p.z - Z + FZ, c[0], c[1], c[2], a, k, v); }
  // strip that follows the road; widths and centre can vary linearly
  strip(B, x0, x1, w0, w1, z0, z1, n, c, a, k, v, y = .07, vScale = 0) { let A = { ...this.at(x0 - w0, z0, y, this.q) }, D = { ...this.at(x0 + w0, z0, y, this.q) }; for (let i = 1; i <= n; i++) { const f = i / n, x = x0 + (x1 - x0) * f, w = w0 + (w1 - w0) * f, z = z0 + (z1 - z0) * f, E = { ...this.at(x - w, z, y, this.q) }, F = { ...this.at(x + w, z, y, this.q) }; B.quad(A.x, A.y, A.z, D.x, D.y, D.z, F.x, F.y, F.z, E.x, E.y, E.z, c[0], c[1], c[2], a, k, v, vScale ? (i - 1) / n * vScale : (i - 1) / n, vScale ? f * vScale : f); A = E; D = F; } }
  // particles live in road space and drift with fr (0 = left behind on the road, 1 = keeps pace with the action)
  part(o) { if (this.parts.length < 1500 * this.density) this.parts.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, life: .5, t: 0, s0: .5, s1: 0, c: [1, 1, 1], a: 1, k: 0, fr: 1, add: 1, rot: 0, vr: 0, streak: 0, ...o }); }
  burst(n, f) { n = Math.ceil(n * this.density); for (let i = 0; i < n; i++) this.part(f(i, n)); }
  light(x, y, z, r, c, life) { if (this.lights.length < 24) this.lights.push({ x, y, z, r, c, life, t: 0 }); }
  step(dt, ref) {
    const p = this.q2;
    for (const o of this.parts) { o.t += dt; if (o.t >= o.life) continue; o.vy -= o.g * dt; if (o.drag) { const d = Math.exp(-o.drag * dt); o.vx *= d; o.vy *= d; o.vz *= d; } o.x += o.vx * dt; o.y += o.vy * dt; o.z += (o.vz + ref * o.fr) * dt; if (o.y < .05 && o.g) { o.y = .05; o.vy *= -.35; } o.rot += o.vr * dt;
      const f = o.t / o.life, s = o.s0 + (o.s1 - o.s0) * f, a = o.a * (o.fadeIn ? Math.min(1, f * 5) : 1) * (1 - f * f), B = o.add ? this.add : this.mix; this.at(o.x, o.z, o.y, p); if (o.streak) { const q = this.at(o.x - o.vx * o.streak, o.z - (o.vz + ref * (o.fr - 1)) * o.streak, o.y - o.vy * o.streak, {}); this.line(B, p, q, s, o.c, a); } else this.sprite(B, p, s, o.c, a, o.k, o.k === PAT.smoke ? o.rot : f, o.rot); }
    this.parts = this.parts.filter(o => o.t < o.life); for (const l of this.lights) { l.t += dt; l.z += ref * dt; } this.lights = this.lights.filter(l => l.t < l.life);
  }
  flush() { this.add.flush(); this.mix.flush(); }
}
export const rgb = (h, k = 1) => [(h >> 16 & 255) / 255 * k, (h >> 8 & 255) / 255 * k, (h & 255) / 255 * k];
