// Ground decals / telegraphs, lightning & laser ribbons, breath beams and ready-made explosion recipes.
import * as THREE from 'three';
import { rand, TAU, clamp, lerp } from './util.js';
import { T } from './particles.js';
import { U } from './material.js';

const inst = (scene, cap, attrs, geo, mat, order) => {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.attributes.position); const a = {};
  for (const [n, s] of Object.entries(attrs)) { a[n] = new THREE.InstancedBufferAttribute(new Float32Array(cap * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a[n]); }
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return { g, a, m, cap };
};
export const D = { circle: 0, line: 1, crack: 2, scorch: 3, ring: 4, lava: 5, acid: 6, frost: 7, shadow: 8, target: 9 };

export class Fx {
  constructor(scene, parts) {
    this.scene = scene; this.p = parts; this.decals = []; this.ribs = []; this.beams = []; this.shake = 0; this.stop = 0; this.slow = 0; this.slowK = 1;
    this.G = inst(scene, 700, { aP: 4, aS: 4, aC: 4 }, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uTime: U.uTime },
      vertexShader: 'attribute vec4 aP, aS, aC; varying vec2 vU; flat varying vec4 vC; varying vec3 vT; void main(){ float c = cos(aP.w), s = sin(aP.w); vec2 q = position.xz * aS.xy; vec3 w = vec3(aP.x + q.x * c + q.y * s, aP.y, aP.z - q.x * s + q.y * c); vU = position.xz * 2.0; vC = aC; vT = vec3(aS.z, aS.w, aS.x / aS.y); vec4 v = viewMatrix * vec4(w, 1.0), q2 = projectionMatrix * vec4(v.xy, v.z + 0.4, 1.0); gl_Position = projectionMatrix * v; gl_Position.z = q2.z / q2.w * gl_Position.w; }',
      fragmentShader: `uniform float uTime; varying vec2 vU; flat varying vec4 vC; varying vec3 vT;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main(){ float r = length(vU), a = 0.0, t = vT.y; vec3 c = vC.rgb; int k = int(vT.x + 0.5);
          if (k == 0) { a = smoothstep(1.0, 0.97, r) * (0.16 + 0.34 * step(r, t)) + smoothstep(0.9, 0.93, r) * smoothstep(1.0, 0.97, r) * 0.9; }
          else if (k == 1) { vec2 e = abs(vU); float y = vU.y * 0.5 + 0.5; a = 0.18 + 0.34 * step(e.x, t) + smoothstep(0.86, 0.9, e.x) * 0.7 + 0.25 * step(0.6, fract(y * 8.0 / max(vT.z * 2.0, 0.2) * 0.25 - uTime * 2.0 + e.x * 0.5)); a *= smoothstep(0.0, 0.04, y); }
          else if (k == 2) { float an = atan(vU.y, vU.x); float s = h(vec2(vC.g * 50.0, 1.0)) * 6.0; float w = 9.0; float q = an / 6.28318 * w + s + (n(vU * 5.0 + s) - 0.5) * 0.9; float l = abs(fract(q) - 0.5); a = smoothstep(0.07 + 0.07 * (1.0 - r), 0.0, l * r) * step(r, 0.55 + 0.45 * h(vec2(floor(q), s))) * smoothstep(1.0, 0.3, r); a = max(a, smoothstep(0.42, 0.1, r) * 0.5); c = vec3(0.07, 0.045, 0.06); }
          else if (k == 3) { a = smoothstep(1.0, 0.2, r + (n(vU * 4.0 + vC.g * 30.0) - 0.5) * 0.7) * 0.72; c = mix(vec3(0.05, 0.035, 0.05), vec3(1.8, 0.45, 0.05), smoothstep(0.55, 0.8, n(vU * 6.0 + vC.g * 30.0)) * max(0.0, 1.0 - t * 3.0)); }
          else if (k == 4) { float w = vT.y; a = smoothstep(1.0, 0.98, r) * smoothstep(1.0 - w, 1.0 - w * 0.25, r); }
          else if (k == 5) { float q = n(vU * 3.5 + vec2(uTime * 0.5, vC.g * 20.0)); float e = r + (n(vU * 3.0 + vC.g * 9.0) - 0.5) * 0.5; a = smoothstep(0.95, 0.8, e); c = mix(vec3(0.35, 0.04, 0.02), vec3(3.2, 1.0, 0.12), smoothstep(0.35, 0.65, q)); c = mix(vec3(3.5, 1.8, 0.4), c, smoothstep(0.95, 0.72, e)); }
          else if (k == 6) { float e = r + (n(vU * 3.0 + vC.g * 9.0) - 0.5) * 0.5; a = smoothstep(0.95, 0.85, e) * 0.85; float b = smoothstep(0.62, 0.7, n(vU * 6.0 + uTime)); c = mix(vec3(0.35, 0.85, 0.05), vec3(1.2, 2.0, 0.3), b + smoothstep(0.7, 0.9, e)); }
          else if (k == 7) { float an = abs(fract(atan(vU.y, vU.x) / 6.28318 * 6.0) - 0.5); a = smoothstep(1.0, 0.75, r) * (0.25 + 0.5 * smoothstep(0.1, 0.0, abs(an) * r) + 0.35 * step(0.62, n(vU * 9.0)) + smoothstep(0.85, 0.97, r)); c = vC.rgb; }
          else if (k == 8) { a = smoothstep(1.0, 0.0, r) * 0.55; c = vec3(0.02, 0.01, 0.05); }
          else { float an = atan(vU.y, vU.x) + uTime * 2.0; a = smoothstep(0.72, 0.76, r) * smoothstep(0.88, 0.84, r) * step(0.3, fract(an / 6.28318 * 4.0)) + smoothstep(0.12, 0.08, r); }
          gl_FragColor = vec4(c, clamp(a, 0.0, 1.0) * vC.a); if (gl_FragColor.a < 0.01) discard; }` }), 2);
    this.R = inst(scene, 700, { aA: 4, aB: 4, aC: 4 }, new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec4 aA, aB, aC; varying vec2 vU; varying vec4 vC; void main(){ vec3 p = mix(aA.xyz, aB.xyz, position.y + 0.5); vec3 d = normalize(aB.xyz - aA.xyz + 1e-5), v = normalize(cameraPosition - p); vec3 s = normalize(cross(d, v)); p += s * position.x * mix(aA.w, aB.w, position.y + 0.5) + d * position.y * aA.w * 0.3; vU = position.xy * 2.0; vC = aC; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }',
      fragmentShader: 'varying vec2 vU; varying vec4 vC; void main(){ float x = abs(vU.x); float g = pow(1.0 - x, 2.0); float core = smoothstep(0.34, 0.16, x); gl_FragColor = vec4(mix(vC.rgb, vec3(1.0) * max(vC.r, max(vC.g, vC.b)), core) * (g * 0.8 + core), vC.a); }' }), 7);
    this.beamPool = [0, 1, 2, 3, 4].map(() => this.makeBeam());
  }
  makeBeam() {
    const g = new THREE.CylinderGeometry(1, 1, 1, 20, 24, true).rotateX(Math.PI / 2).translate(0, 0, 0.5); const grp = new THREE.Group();
    const mk = (core) => new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: U.uTime, uC: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uL: { value: 1 }, uA: { value: 1 } },
      vertexShader: `uniform float uTime, uL; varying vec2 vU; varying float vF; void main(){ vec3 p = position; float z = p.z; float w = ${core ? '0.45' : '1.0'} * (0.35 + 0.65 * smoothstep(0.0, 0.12, z)) * (1.0 + 0.13 * sin(z * uL * 0.9 - uTime * 42.0)); p.xy *= w; vU = vec2(atan(position.y, position.x) / 6.28318, z * uL); vec4 mv = modelViewMatrix * vec4(p, 1.0); vec3 n = normalize(normalMatrix * vec3(position.xy, 0.0)); vF = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: core ? 'uniform vec3 uC; uniform float uA; varying float vF; void main(){ gl_FragColor = vec4(mix(uC, vec3(1.0), 0.75) * (1.0 + 3.0 * vF), uA); }' : `uniform vec3 uC, uC2; uniform float uTime, uA; varying vec2 vU; varying float vF; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main(){ float q = n(vec2(vU.x * 10.0 + vU.y * 0.25, vU.y * 0.7 - uTime * 26.0)) * 0.6 + n(vec2(vU.x * 22.0, vU.y * 1.6 - uTime * 40.0)) * 0.4; float a = smoothstep(0.25, 0.8, q) * smoothstep(0.0, 0.6, vF) + pow(vF, 3.0) * 0.5; gl_FragColor = vec4(mix(uC2, uC, q) * 2.4, a * uA); }` }));
    const a = mk(false), b = mk(true); grp.add(a, b); grp.visible = false; grp.traverse((m) => { m.frustumCulled = false; m.renderOrder = 8; }); this.scene.add(grp); return { grp, a, b };
  }
  // position/aim one of the reusable beams; call each frame while firing
  beam(i, x, y, z, yaw, pitch, len, w, c1, c2, alpha = 1) { const B = this.beamPool[i]; B.on = 2; B.grp.visible = true; B.grp.position.set(x, y, z); B.grp.rotation.set(pitch, yaw, 0, 'YXZ'); B.grp.scale.set(w, w, len); for (const m of [B.a, B.b]) { const u = m.material.uniforms; u.uC.value.set(c1); u.uC2.value.set(c2); u.uL.value = len / Math.max(w, 0.3); u.uA.value = alpha; } }

  decal(t, x, z, w, o = {}) { const c = new THREE.Color(o.c || '#ffffff'); const d = { t, x, z, y: o.y ?? 0.2, w, l: o.l ?? w, rot: o.rot ?? rand(TAU), life: o.life ?? 1, max: o.life ?? 1, r: c.r * (o.k || 1), g: c.g * (o.k || 1), b: c.b * (o.k || 1), a: o.a ?? 1, v: o.v ?? 0, grow: o.grow || 0, mode: o.mode || 0 }; if (t === D.crack || t === D.scorch || (t >= 5 && t <= 6)) d.g = o.seed ?? Math.random(); this.decals.push(d); if (this.decals.length > 650) this.decals.shift(); return d; }
  ring(x, z, r, o = {}) { return this.decal(D.ring, x, z, 0.1, { life: 0.45, v: 0.2, a: 0.75, mode: 1, grow: r * 2, c: '#ffffff', ...o }); }
  // warning marker that fills up over `life`
  warn(x, z, r, life, c = '#ff2a3c') { return this.decal(D.circle, x, z, r * 2, { life, mode: 2, c, k: 1.6, y: 0.24 }); }
  warnLine(x, z, yaw, len, w, life, c = '#ff2a3c') { return this.decal(D.line, x + Math.sin(yaw) * len / 2, z + Math.cos(yaw) * len / 2, w, { l: len, rot: yaw, life, mode: 2, c, k: 1.6, y: 0.24 }); }
  seg(ax, ay, az, bx, by, bz, w, c, life = 0.12, k = 3, w2) { const q = new THREE.Color(c); this.ribs.push({ ax, ay, az, bx, by, bz, w, w2: w2 ?? w, r: q.r * k, g: q.g * k, b: q.b * k, life, max: life }); if (this.ribs.length > 690) this.ribs.shift(); }
  bolt(ax, ay, az, bx, by, bz, w, c, life = 0.16) { const n = 7, j = Math.hypot(bx - ax, by - ay, bz - az) * 0.1; let px = ax, py = ay, pz = az; for (let i = 1; i <= n; i++) { const t = i / n, q = i === n ? 0 : j; const x = lerp(ax, bx, t) + rand(-q, q), y = lerp(ay, by, t) + rand(-q, q), z = lerp(az, bz, t) + rand(-q, q); this.seg(px, py, pz, x, y, z, w * (1.1 - t * 0.5), c, life, 3.5); if (i < n && Math.random() < 0.4) this.seg(x, y, z, x + rand(-j, j) * 2, y + rand(-j, j) * 2, z + rand(-j, j) * 2, w * 0.4, c, life * 0.8, 2.5); px = x; py = y; pz = z; } }

  kick(a) { this.shake = Math.min(1.6, this.shake + a); }
  hitstop(t) { this.stop = Math.max(this.stop, t); }
  // recipes --------------------------------------------------
  boom(x, y, z, s, o = {}) {
    const p = this.p, c = o.c || '#ffb03a', c2 = o.c2 || '#ff3d12';
    p.emit({ t: T.glow, x, y, z, s0: s * 3.4, s1: s * 1.2, life: 0.16, c, k: 4, add: 1, must: 1 });
    p.emit({ t: T.star, x, y, z, s0: s * 1.4, s1: s * 3, life: 0.13, c: '#fff6d8', k: 3, add: 1 });
    const n = Math.min(14, 5 + s * 1.5 | 0);
    for (let i = 0; i < n; i++) { const a = rand(TAU), e = rand(-0.2, 1), v = rand(1, 3.4) * s; p.emit({ t: T.fire, x, y, z, vx: Math.cos(a) * v, vy: e * v, vz: Math.sin(a) * v, drag: 5, s0: s * rand(0.5, 0.9), s1: s * 0.15, life: rand(0.25, 0.55), c, c2, k: 3, k2: 1, add: 1, vr: rand(-3, 3) }); }
    for (let i = 0; i < n * 0.6; i++) { const a = rand(TAU), v = rand(0.6, 2.2) * s; p.emit({ t: i & 1, x, y: y + 0.3 * s, z, vx: Math.cos(a) * v, vy: rand(0.5, 2) * s * 0.7, vz: Math.sin(a) * v, drag: 3, s0: s * 0.5, s1: s * rand(1.2, 1.9), life: rand(0.6, 1.1), c: o.smoke || '#6a5f6e', c2: '#b8aeb8', a: 0.85, ease: 1, vr: rand(-1, 1) }); }
    for (let i = 0; i < n * 0.7; i++) { const a = rand(TAU), v = rand(3, 7) * Math.sqrt(s); p.emit({ t: T.streak, x, y, z, vx: Math.cos(a) * v, vy: rand(2, 8) * Math.sqrt(s), vz: Math.sin(a) * v, g: 14, s0: 0.35 * Math.sqrt(s), s1: 0.05, life: rand(0.3, 0.7), c, k: 4, add: 1 }); }
    if (y < s * 1.6 && !o.air) { this.ring(x, z, s * 1.9, { c, k: 2 }); this.decal(D.scorch, x, z, s * 2.4, { life: 7, a: 0.9, y: 0.17 }); }
  }
  dust(x, z, s, n = 8, c = '#e6d8c4') { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rand(0.5), v = rand(1.6, 3) * s; this.p.emit({ t: i & 1, x: x + Math.cos(a) * s * 0.4, y: 0.25 * s, z: z + Math.sin(a) * s * 0.4, vx: Math.cos(a) * v, vy: rand(0.1, 0.6) * s, vz: Math.sin(a) * v, drag: 4, s0: s * 0.35, s1: s * rand(0.8, 1.3), life: rand(0.45, 0.85), c, a: 0.75, ease: 1, vr: rand(-1, 1) }); } }
  spark(x, y, z, n, c, v = 6, s = 0.3) { for (let i = 0; i < n; i++) { const a = rand(TAU), e = rand(-0.5, 1); this.p.emit({ t: T.streak, x, y, z, vx: Math.cos(a) * v * rand(0.4, 1), vy: e * v, vz: Math.sin(a) * v * rand(0.4, 1), g: 9, s0: s, s1: 0.02, life: rand(0.2, 0.45), c, k: 3.5, add: 1 }); } }
  hit(x, y, z, s, c = '#fff3c0') { this.p.emit({ t: T.star, x, y, z, s0: s * 0.7, s1: s * 1.7, life: 0.12, c, k: 2.6, add: 1 }); this.spark(x, y, z, 4, c, 5 * Math.sqrt(s), 0.25 * s); }
  clear() { this.decals.length = this.ribs.length = 0; this.shake = this.stop = this.slow = 0; for (const b of this.beamPool) b.grp.visible = false; }

  update(dt, real) {
    for (let i = this.decals.length - 1; i >= 0; i--) { const d = this.decals[i]; d.life -= dt; if (d.life <= 0 || d.dead) { this.decals.splice(i, 1); continue; } const t = 1 - d.life / d.max; if (d.mode === 1) { d.w = d.l = 0.1 + d.grow * (1 - (1 - t) ** 3); d.fade = 1 - t * t; } else if (d.mode === 2) { d.v = t; d.fade = 1; } else { if (d.t === D.scorch) d.v = t * 2; d.fade = clamp(d.life / Math.min(1.2, d.max * 0.3)); } }
    for (let i = this.ribs.length - 1; i >= 0; i--) { const r = this.ribs[i]; r.life -= dt; if (r.life <= 0) { this.ribs[i] = this.ribs[this.ribs.length - 1]; this.ribs.pop(); } }
    for (const b of this.beamPool) if (b.on > 0 && --b.on === 0) b.grp.visible = false;
    this.shake = Math.max(0, this.shake - real * (1.1 + this.shake * 2.6));
  }
  write() {
    const { a, g, cap } = this.G, P = a.aP.array, S = a.aS.array, C = a.aC.array; let n = Math.min(cap, this.decals.length);
    for (let i = 0; i < n; i++) { const d = this.decals[i], j = i * 4; P[j] = d.x; P[j + 1] = d.y + (i % 40) * 0.0004; P[j + 2] = d.z; P[j + 3] = d.rot; S[j] = d.w; S[j + 1] = d.l; S[j + 2] = d.t; S[j + 3] = d.v; C[j] = d.r; C[j + 1] = d.g; C[j + 2] = d.b; C[j + 3] = d.a * (d.fade ?? 1); }
    g.instanceCount = n; this.G.m.visible = n > 0; for (const k in a) { a[k].clearUpdateRanges(); a[k].addUpdateRange(0, n * 4); a[k].needsUpdate = true; }
    const r = this.R, A = r.a.aA.array, B = r.a.aB.array, K = r.a.aC.array; n = Math.min(r.cap, this.ribs.length);
    for (let i = 0; i < n; i++) { const s = this.ribs[i], j = i * 4, t = s.life / s.max; A[j] = s.ax; A[j + 1] = s.ay; A[j + 2] = s.az; A[j + 3] = s.w * (0.4 + t * 0.6); B[j] = s.bx; B[j + 1] = s.by; B[j + 2] = s.bz; B[j + 3] = s.w2 * (0.4 + t * 0.6); K[j] = s.r; K[j + 1] = s.g; K[j + 2] = s.b; K[j + 3] = t; }
    r.g.instanceCount = n; r.m.visible = n > 0; for (const k in r.a) { r.a[k].clearUpdateRanges(); r.a[k].addUpdateRange(0, n * 4); r.a[k].needsUpdate = true; }
  }
}
