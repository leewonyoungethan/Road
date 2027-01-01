// CPU-simulated billboards drawn in two instanced draws (alpha + additive) from a procedural atlas.
import * as THREE from 'three';
import { rand, lerp, TAU } from './util.js';

function atlas() {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N * 4; const x = c.getContext('2d');
  const cell = (i, f) => { x.save(); x.translate((i % 4) * N + N / 2, ((i / 4) | 0) * N + N / 2); x.beginPath(); x.rect(-N / 2, -N / 2, N, N); x.clip(); f(); x.restore(); };
  const blob = (px, py, r, stops) => { const g = x.createRadialGradient(px, py, 0, px, py, r); stops.forEach(([t, s]) => g.addColorStop(t, s)); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); };
  let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // 0,1: cartoon smoke puffs with a lit top and shaded bottom
  for (const i of [0, 1]) cell(i, () => {
    const parts = []; for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + rnd(), d = 18 + rnd() * 12; parts.push([Math.cos(a) * d, Math.sin(a) * d, 17 + rnd() * 10]); } parts.push([0, 0, 32]);
    for (const [a, b, r] of parts) { x.fillStyle = 'rgb(168,160,178)'; x.beginPath(); x.arc(a, b + 2, r, 0, TAU); x.fill(); }
    for (const [a, b, r] of parts) { x.fillStyle = 'rgb(222,216,224)'; x.beginPath(); x.arc(a - 1, b - 3, r * 0.86, 0, TAU); x.fill(); }
    for (const [a, b, r] of parts) blob(a - 3, b - 7, r * 0.72, [[0, 'rgba(255,255,255,1)'], [0.6, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']]);
  });
  cell(2, () => blob(0, 0, 60, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']])); // glow
  cell(3, () => { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(0, 0, 50, 7, 0, 0, TAU); x.fill(); blob(0, 0, 20, [[0, '#fff'], [1, 'rgba(255,255,255,0)']]); }); // streak
  cell(4, () => { for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, r = 14 + rnd() * 16; blob(Math.cos(a) * 22, Math.sin(a) * 22, r, [[0, 'rgba(255,255,255,.9)'], [0.5, 'rgba(255,255,255,.6)'], [1, 'rgba(255,255,255,0)']]); } blob(0, 0, 36, [[0, '#fff'], [0.6, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']]); }); // fire
  cell(5, () => { x.strokeStyle = '#fff'; for (const [r, w, a] of [[52, 7, 1], [46, 12, 0.35]]) { x.globalAlpha = a; x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.stroke(); } }); // ring
  cell(6, () => { x.fillStyle = '#fff'; x.beginPath(); for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, r = k % 2 ? 16 : 56; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); }); // impact star
  cell(7, () => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(-30, 20); x.lineTo(4, -40); x.lineTo(34, 26); x.fill(); }); // shard
  cell(8, () => { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(0, 0, 44, 24, 0, 0, TAU); x.fill(); }); // petal
  cell(9, () => { x.fillStyle = '#fff'; for (const s of [0, TAU / 4]) { x.save(); x.rotate(s); x.beginPath(); x.moveTo(0, -56); x.quadraticCurveTo(5, -5, 56, 0); x.quadraticCurveTo(5, 5, 0, 56); x.quadraticCurveTo(-5, 5, -56, 0); x.quadraticCurveTo(-5, -5, 0, -56); x.fill(); x.restore(); } }); // sparkle
  cell(10, () => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, 44); x.bezierCurveTo(-74, -6, -34, -60, 0, -24); x.bezierCurveTo(34, -60, 74, -6, 0, 44); x.fill(); }); // heart
  cell(11, () => { blob(0, 0, 50, [[0, 'rgba(255,255,255,.15)'], [0.75, 'rgba(255,255,255,.3)'], [0.9, '#fff'], [1, 'rgba(255,255,255,0)']]); blob(-16, -18, 12, [[0, '#fff'], [1, 'rgba(255,255,255,0)']]); }); // bubble
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.flipY = false; return t;
}
export const T = { puff: 0, puff2: 1, glow: 2, streak: 3, fire: 4, ring: 5, star: 6, shard: 7, petal: 8, sparkle: 9, heart: 10, bubble: 11 };

const VS = `attribute vec4 aP; attribute vec4 aC; attribute vec4 aX; varying vec2 vUv; varying vec4 vC; varying vec2 vQ;
  void main(){ vec4 mv = viewMatrix * vec4(aP.xyz, 1.0); float c = cos(aX.x), s = sin(aX.x); vec2 q = position.xy * vec2(aX.z, 1.0);
    vec2 r = vec2(q.x * c - q.y * s, q.x * s + q.y * c) * aP.w; mv.xy += r; mv.z += aP.w * 0.35; gl_Position = projectionMatrix * mv;
    vec2 t = vec2(mod(aX.y, 4.0), floor(aX.y / 4.0)); vec2 u = position.xy + 0.5; u.y = 1.0 - u.y; vUv = (t + u) / 4.0; vC = aC; vQ = position.xy; }`;
const FS = `uniform sampler2D tM; uniform vec3 uL; varying vec2 vUv; varying vec4 vC; void main(){ vec4 t = texture2D(tM, vUv); gl_FragColor = vec4(t.rgb * vC.rgb * uL, t.a * vC.a); if (gl_FragColor.a < 0.004) discard; }`;

class Batch {
  constructor(scene, cap, add, tex) {
    this.cap = cap; this.list = []; this.add = add;
    const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.at = ['aP', 'aC', 'aX'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; });
    this.g = g;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { tM: { value: tex }, uL: { value: new THREE.Color(1, 1, 1) } }, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = add ? 6 : 5; scene.add(this.mesh);
  }
  write(cam) {
    const l = this.list, [P, C, X] = this.at.map((a) => a.array);
    if (!this.add) { const e = cam.matrixWorldInverse.elements; for (const p of l) p.d = e[2] * p.x + e[6] * p.y + e[10] * p.z; l.sort((a, b) => a.d - b.d); }
    const n = Math.min(l.length, this.cap);
    for (let i = 0; i < n; i++) {
      const p = l[i], t = 1 - p.life / p.max, j = i * 4;
      const s = lerp(p.s0, p.s1, p.ease ? 1 - (1 - t) ** 3 : t), fade = p.fin ? Math.min(1, t / p.fin) : 1;
      P[j] = p.x; P[j + 1] = p.y; P[j + 2] = p.z; P[j + 3] = s;
      C[j] = lerp(p.r, p.r2, t); C[j + 1] = lerp(p.g, p.g2, t); C[j + 2] = lerp(p.b, p.b2, t); C[j + 3] = p.a * fade * (p.hold ? Math.min(1, (1 - t) / (1 - p.hold)) : 1 - t);
      X[j] = p.rot; X[j + 1] = p.t; X[j + 2] = p.asp;
    }
    this.g.instanceCount = n; this.mesh.visible = n > 0;
    for (const a of this.at) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
}
const cc = new THREE.Color(), cache = {};
const rgb = (h) => cache[h] || (cc.set(h), (cache[h] = [cc.r, cc.g, cc.b]));

export class Particles {
  constructor(scene) { const t = atlas(); this.tex = t; this.alpha = new Batch(scene, 2200, false, t); this.addi = new Batch(scene, 2200, true, t); this.mul = 1; }
  // o: {t,x,y,z,vx,vy,vz,s0,s1,life,c,c2,a,k(intensity),g(gravity),drag,rot,vr,add,asp,hold,fin,ease}
  emit(o) {
    const B = o.add ? this.addi : this.alpha;
    if (B.list.length >= B.cap * Math.min(1, this.mul) || (this.mul < 1 && Math.random() > this.mul && !o.must)) return;
    const a = rgb(o.c || '#ffffff'), b = o.c2 ? rgb(o.c2) : a, k = o.k || 1, k2 = o.k2 ?? k;
    B.list.push({ t: o.t || 0, x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, s0: o.s0 ?? 1, s1: o.s1 ?? 0, life: o.life || 1, max: o.life || 1, r: a[0] * k, g: a[1] * k, b: a[2] * k, r2: b[0] * k2, g2: b[1] * k2, b2: b[2] * k2, a: o.a ?? 1, gr: o.g || 0, drag: o.drag || 0, rot: o.rot ?? rand(TAU), vr: o.vr || 0, asp: o.asp || 1, hold: o.hold || 0, fin: o.fin || 0, ease: o.ease, floor: o.floor });
  }
  update(dt) {
    for (const B of [this.alpha, this.addi]) {
      const l = B.list;
      for (let i = l.length - 1; i >= 0; i--) {
        const p = l[i]; p.life -= dt;
        if (p.life <= 0) { l[i] = l[l.length - 1]; l.pop(); continue; }
        p.vy -= p.gr * dt; if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt;
        if (p.floor && p.y < 0.1) { p.y = 0.1; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
      }
    }
  }
  write(cam) { this.alpha.write(cam); this.addi.write(cam); }
  clear() { this.alpha.list.length = this.addi.list.length = 0; }
}
