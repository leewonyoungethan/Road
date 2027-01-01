import * as THREE from 'three';
import { clamp, R } from './core.js';
import { part, merge, G, paintMat, oreGeos, oreMaterial, oreColor, oreShape, heartShape } from './scenery.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), tmp = V(), tmp2 = V(), M4 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), S1 = V(), C1 = new THREE.Color();
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const randDir = (o = V()) => { const y = rnd(-1, 1), a = rnd(6.283), s = Math.sqrt(1 - y * y); return o.set(s * Math.cos(a), y, s * Math.sin(a)); };
const PMAX = 2600, DMAX = 420;
export class FX {
  constructor(scene, world) {
    this.scene = scene; this.world = world; this.p = []; this.debris = []; this.rings = []; this.flashes = []; this.scale = 1;
    const g = new THREE.BufferGeometry(); this.pa = new THREE.BufferAttribute(new Float32Array(PMAX * 3), 3); this.ca = new THREE.BufferAttribute(new Float32Array(PMAX * 4), 4); this.sa = new THREE.BufferAttribute(new Float32Array(PMAX), 1);
    for (const a of [this.pa, this.ca, this.sa]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pa); g.setAttribute('col', this.ca); g.setAttribute('sz', this.sa); g.setDrawRange(0, 0);
    this.u = { uH: { value: 800 } };
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.u, vertexShader: 'attribute vec4 col; attribute float sz; varying vec4 vC; uniform float uH; void main(){vC=col; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(sz*uH/max(.1,-m.z),uH*.35);}', fragmentShader: 'varying vec4 vC; void main(){float d=length(gl_PointCoord-.5)*2.; if(d>1.)discard; float a=pow(1.-d,1.6); gl_FragColor=vec4(vC.rgb*a,abs(vC.a)*a);}' }));
    this.pts.frustumCulled = false; this.pts.renderOrder = 6; scene.add(this.pts);
    this.deb = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.11, 0), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), DMAX); this.deb.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(DMAX * 3), 3); this.deb.frustumCulled = false; this.deb.count = 0; scene.add(this.deb);
    this.ringG = new THREE.SphereGeometry(1, 32, 20);
  }
  // add = glow (additive) or smoke (alpha)
  spark(x, y, z, vx, vy, vz, color, size, life, { add = 1, grav = 0, drag = 1, bright = 2, grow = 0 } = {}) { if (this.p.length >= PMAX) this.p.shift(); C1.set(color); this.p.push({ x, y, z, vx, vy, vz, r: C1.r * bright, g: C1.g * bright, b: C1.b * bright, s: size, l: life, L: life, add, grav, drag, grow }); }
  burst(p, color, n, speed, { size = 0.14, life = 0.6, grav = 5, up = null, add = 1, bright = 2.4, drag = 1.5, grow = 0 } = {}) { n = Math.ceil(n * this.scale); for (let i = 0; i < n; i++) { randDir(tmp).multiplyScalar(speed * rnd(0.3, 1)); if (up) tmp.addScaledVector(up, speed * 0.5); this.spark(p.x, p.y, p.z, tmp.x, tmp.y, tmp.z, color, size * rnd(0.5, 1.3), life * rnd(0.5, 1.2), { add, grav, bright, drag, grow }); } }
  dust(p, color, n, speed = 1.6, size = 0.7) { this.burst(p, color, n, speed, { size, life: 0.9, grav: -0.2, add: 0, bright: 0.55, drag: 2.5, grow: 1.1 }); }
  rocks(p, color, n, speed, up, sc = 1) { n = Math.ceil(n * this.scale); for (let i = 0; i < n; i++) { if (this.debris.length >= DMAX) this.debris.shift(); randDir(tmp).multiplyScalar(speed * rnd(0.4, 1)); if (up) tmp.addScaledVector(up, speed * 0.7); C1.set(color).multiplyScalar(rnd(0.7, 1.25)); this.debris.push({ p: V(p.x + rnd(-0.3, 0.3), p.y + rnd(-0.3, 0.3), p.z + rnd(-0.3, 0.3)), v: tmp.clone(), a: rnd(6), w: rnd(-9, 9), ax: randDir(), s: rnd(0.45, 1.5) * sc, l: rnd(0.9, 1.9), c: [C1.r, C1.g, C1.b] }); } }
  ring(p, color, rad, life = 0.5, thick = 3) { const m = new THREE.Mesh(this.ringG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, o: { value: 1 } }, vertexShader: 'varying vec3 n,v; void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: `varying vec3 n,v; uniform vec3 c; uniform float o; void main(){gl_FragColor=vec4(c*pow(1.-abs(dot(n,v)),${thick.toFixed(1)})*o*2.2,1.);}` })); m.position.copy(p); m.scale.setScalar(0.1); this.scene.add(m); this.rings.push({ m, rad, l: 0, L: life }); }
  flash(p, color, power, dist, life = 0.35) { this.flashes.push({ p: p.clone ? p.clone() : V(p.x, p.y, p.z), c: color, i: power, d: dist, l: life, L: life }); }
  beam(a, b, color, n = 14) { for (let i = 0; i <= n; i++) { tmp.lerpVectors(a, b, i / n); randDir(tmp2).multiplyScalar(0.12); this.spark(tmp.x + tmp2.x, tmp.y + tmp2.y, tmp.z + tmp2.z, tmp2.x * 3, tmp2.y * 3, tmp2.z * 3, color, 0.2, 0.25, { bright: 4 }); } }
  update(dt, eye) {
    let n = 0; const P = this.pa.array, C = this.ca.array, S = this.sa.array;
    for (let i = 0; i < this.p.length; i++) {
      const q = this.p[i]; q.l -= dt; if (q.l <= 0) { const e = this.p.pop(); if (i < this.p.length) { this.p[i] = e; i--; } continue; }
      if (q.grav) { const l = Math.hypot(q.x, q.y, q.z) || 1; q.vx -= q.x / l * q.grav * dt; q.vy -= q.y / l * q.grav * dt; q.vz -= q.z / l * q.grav * dt; } const d = Math.exp(-q.drag * dt); q.vx *= d; q.vy *= d; q.vz *= d; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.s += q.grow * dt;
      const k = q.l / q.L, a = q.add ? k : k * 0.4; P[n * 3] = q.x; P[n * 3 + 1] = q.y; P[n * 3 + 2] = q.z; C[n * 4] = q.r * a; C[n * 4 + 1] = q.g * a; C[n * 4 + 2] = q.b * a; C[n * 4 + 3] = q.add ? 0 : a; S[n] = q.s * (q.add ? 0.4 + 0.6 * k : 1); n++;
    }
    this.pts.geometry.setDrawRange(0, n); this.pa.needsUpdate = this.ca.needsUpdate = this.sa.needsUpdate = true;
    n = 0; for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i]; d.l -= dt; if (d.l <= 0) { this.debris.splice(i, 1); continue; } const l = d.p.length() || 1; d.v.addScaledVector(d.p, -13 * dt / l); tmp.copy(d.p).addScaledVector(d.v, dt);
      if (this.world.sample(tmp.x, tmp.y, tmp.z) > 0) { this.world.normal(tmp, tmp2); const vn = d.v.dot(tmp2); d.v.addScaledVector(tmp2, -1.45 * vn).multiplyScalar(0.7); d.w *= 0.6; } else d.p.copy(tmp);
      d.a += d.w * dt; Q1.setFromAxisAngle(d.ax, d.a); S1.setScalar(d.s * Math.min(1, d.l * 3)); M4.compose(d.p, Q1, S1); this.deb.setMatrixAt(n, M4); this.deb.instanceColor.array.set(d.c, n * 3); n++;
    }
    this.deb.count = n; this.deb.visible = n > 0; this.deb.instanceMatrix.needsUpdate = true; this.deb.instanceColor.needsUpdate = true;
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.l += dt; const k = r.l / r.L; if (k >= 1) { this.scene.remove(r.m); r.m.material.dispose(); this.rings.splice(i, 1); continue; } r.m.scale.setScalar(0.1 + r.rad * (1 - Math.pow(1 - k, 3))); r.m.material.uniforms.o.value = 1 - k; }
    for (let i = this.flashes.length - 1; i >= 0; i--) if ((this.flashes[i].l -= dt) <= 0) this.flashes.splice(i, 1);
  }
  clear() { this.p.length = 0; this.debris.length = 0; this.flashes.length = 0; }
}

// Loose ore flying out of the rock and into the backpack
const LCAP = 160;
export class Loot {
  constructor(scene, world) {
    this.world = world; this.items = []; const g = oreGeos(); const mat = oreMaterial(); this.sets = {};
    for (const k in g) { const m = new THREE.InstancedMesh(g[k], mat, LCAP); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(LCAP * 3), 3); m.frustumCulled = false; m.count = 0; scene.add(m); this.sets[k] = m; }
  }
  drop(type, p, v, mult = 1) { if (this.items.length > 420) return; this.items.push({ type, p: p.clone(), v: v.clone(), t: 0, a: rnd(6), ax: randDir(), mult, pull: false }); }
  update(dt, player, magnet, canTake, take) {
    const cnt = {}; for (const k in this.sets) cnt[k] = 0;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const o = this.items[i]; o.t += dt; const dx = player.x - o.p.x, dy = player.y - o.p.y, dz = player.z - o.p.z, d = Math.hypot(dx, dy, dz), ok = canTake(o.type);
      if (ok && o.t > 0.32 && (d < magnet || o.pull)) { o.pull = true; const s = 9 + o.t * 12; o.v.lerp(tmp.set(dx / d * s, dy / d * s, dz / d * s), 1 - Math.exp(-dt * 11)); o.p.addScaledVector(o.v, dt); if (d < 0.9) { take(o); this.items.splice(i, 1); continue; } }
      else { o.pull = false; const l = o.p.length() || 1; o.v.addScaledVector(o.p, -14 * dt / l); tmp.copy(o.p).addScaledVector(o.v, dt); if (this.world.sample(tmp.x, tmp.y, tmp.z) > -0.12) { this.world.normal(tmp, tmp2); const vn = o.v.dot(tmp2); if (vn < 0) o.v.addScaledVector(tmp2, -1.4 * vn).multiplyScalar(0.72); o.p.addScaledVector(tmp2, 0.03); } else o.p.copy(tmp); }
      if (o.t > 90 || d > 70) { this.items.splice(i, 1); continue; }
      const k = oreShape(o.type), m = this.sets[k], n = cnt[k]; if (n >= LCAP) continue; cnt[k]++; o.a += dt * 3; Q1.setFromAxisAngle(o.ax, o.a); S1.setScalar(0.2 * Math.min(1, o.t * 8) * (o.type === 12 ? 1.4 : 1)); M4.compose(o.p, Q1, S1); m.setMatrixAt(n, M4); C1.set(oreColor(o.type)); if (o.type === 12) C1.setHSL((o.t + i * 0.1) % 1, 0.9, 0.7); m.instanceColor.array.set([C1.r, C1.g, C1.b], n * 3);
    }
    for (const k in this.sets) { const m = this.sets[k]; m.count = cnt[k]; m.visible = cnt[k] > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
}

// a handful of real lights shared by everything that glows
export class Lights {
  constructor(scene, n) { this.l = []; for (let i = 0; i < n; i++) { const p = new THREE.PointLight(0xffffff, 0, 10, 1.8); scene.add(p); this.l.push(p); } }
  apply(list, eye) { for (const c of list) c.w = c.i * (c.d + 6) / (4 + tmp.copy(c.p).distanceToSquared(eye) * 0.2); list.sort((a, b) => b.w - a.w); this.l.forEach((p, i) => { const c = list[i]; if (!c) { p.intensity = 0; return; } p.position.copy(c.p); p.color.set(c.c); p.intensity = c.i; p.distance = c.d; }); }
}

// the drill you hold
export function buildTool() {
  const g = new THREE.Group(), mat = paintMat({ rough: 0.34, metal: 0.15, beat: 1.4 }), cream = 0xfff1dc, coral = 0xff6f61, teal = 0x2ec4b6, navy = 0x2b3a67, steel = 0xd6dfec;
  const body = new THREE.Mesh(merge([part(G.cap(0.15, 0.3).rotateX(1.5708), coral, {}), part(G.tor(0.155, 0.03, 8, 24), cream, { p: [0, 0, -0.13] }), part(G.tor(0.155, 0.03, 8, 24), cream, { p: [0, 0, 0.1] }), part(G.cyl(0.13, 0.16, 0.12, 20).rotateX(1.5708), navy, { p: [0, 0, -0.33] }), part(G.cap(0.045, 0.2), navy, { p: [0, -0.2, 0.1], r: [0.35, 0, 0] }), part(G.cap(0.04, 0.16).rotateX(1.5708), teal, { p: [0.15, 0.05, 0] }), part(G.cap(0.04, 0.16).rotateX(1.5708), teal, { p: [-0.15, 0.05, 0] }),
    // glove and sleeve
    part(G.sph(0.11), cream, { p: [0.01, -0.22, 0.13], s: [1, 1.05, 1.1] }), ...[0, 1, 2].map(i => part(G.cap(0.032, 0.07), cream, { p: [-0.05, -0.16 - i * 0.055, 0.045], r: [0, 0, 1.57] })), part(G.cyl(0.1, 0.14, 0.5, 14), teal, { p: [0.06, -0.4, 0.38], r: [1.0, 0, 0.1] }), part(G.tor(0.11, 0.035, 8, 18), coral, { p: [0.035, -0.29, 0.22], r: [1.0 + 1.57, 0, 0] })]), mat);
  const gauge = new THREE.Mesh(heartShape(0.062, 0.3), new THREE.MeshStandardMaterial({ color: 0xff5a7a, emissive: 0xff3a66, emissiveIntensity: 1, roughness: 0.2 })); gauge.position.set(0, 0.16, 0.05); gauge.rotation.x = -0.9;
  const bit = new THREE.Group(), cone = new THREE.Mesh(merge([part(G.cone(0.15, 0.46, 20).rotateX(-1.5708), steel, { p: [0, 0, -0.23] }), ...Array.from({ length: 30 }, (_, i) => { const k = i / 30, r = 0.155 * (1 - k); return part(G.box(0.05, 0.022, 0.045), 0xffc145, { p: [Math.cos(i * 0.75) * r, Math.sin(i * 0.75) * r, -0.02 - k * 0.43], r: [0, 0, i * 0.75], s: 1 - k * 0.5 }); })]), paintMat({ rough: 0.2, metal: 0.7 }));
  bit.add(cone); bit.position.z = -0.38; g.add(body, gauge, bit); g.userData = { bit, gauge, mat }; return g;
}
