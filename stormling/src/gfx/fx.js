// Particles, ground decals (telegraphs / shockwaves) and lightning bolts.
import * as THREE from 'three';
import { U, NOISE } from './shared.js';
import { rand, TAU } from '../core/util.js';

function atlas() { // 4 cells: smoke puff, glow spark, shard/leaf, ring star
  const S = 256, c = document.createElement('canvas'); c.width = S * 4; c.height = S; const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) { const a = i * 2.4, d = Math.sqrt(i / 26) * 66, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, r = 54 - d * 0.28, G = g.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, 'rgba(255,255,255,.34)'); G.addColorStop(0.55, 'rgba(255,255,255,.17)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.fillRect(0, 0, S, S); }
  let G = g.createRadialGradient(S + 128, 128, 0, S + 128, 128, 126); G.addColorStop(0, '#fff'); G.addColorStop(0.16, 'rgba(255,255,255,.95)'); G.addColorStop(0.4, 'rgba(255,255,255,.25)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.fillRect(S, 0, S, S);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(S * 2 + 128, 20); g.quadraticCurveTo(S * 2 + 215, 110, S * 2 + 128, 236); g.quadraticCurveTo(S * 2 + 41, 110, S * 2 + 128, 20); g.fill();
  g.save(); g.translate(S * 3 + 128, 128); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? 26 : 120; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.restore();
  const t = new THREE.CanvasTexture(c); t.premultiplyAlpha = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
export const SMOKE = 0, GLOW = 1, LEAF = 2, STAR = 3;
export class Particles {
  constructor(scene, max) {
    this.max = max; this.n = 0; this.P = []; for (let i = 0; i < max; i++) this.P.push({}); this.cur = 0;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.a = at('iA', 4); this.c = at('iC', 4); this.b = at('iB', 4); this.g = g;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: atlas() } }, vertexShader: 'attribute vec4 iA,iC,iB; varying vec2 u; varying vec4 c; varying float ad; void main(){ float s=sin(iB.x),k=cos(iB.x); vec2 p=position.xy; p=vec2(p.x*k-p.y*s,p.x*s+p.y*k*iB.w); vec4 v=viewMatrix*vec4(iA.xyz,1.); v.xy+=p*iA.w; gl_Position=projectionMatrix*v; vec4 zz=projectionMatrix*(v+vec4(0.,0.,min(iA.w*.9,-v.z*.3),0.)); gl_Position.z=zz.z/zz.w*gl_Position.w; u=vec2((position.x*.5+.5+iB.y)*.25,position.y*.5+.5); c=iC; ad=iB.z; }', fragmentShader: 'uniform sampler2D t; varying vec2 u; varying vec4 c; varying float ad; void main(){ float a=texture2D(t,u).a*c.a; gl_FragColor=vec4(c.rgb*a,a*(1.-ad)); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; scene.add(this.mesh); this.scale = 1; this.density = 1;
  }
  // o: x,y,z, vx,vy,vz, life, s0,s1, r,g,b,a, type, add, drag, grav, spin, orbit
  emit(o) { const p = this.P[this.cur]; this.cur = (this.cur + 1) % this.max; p.on = true; p.t = 0; p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.life = o.life || 1; p.s0 = o.s0 ?? 1; p.s1 = o.s1 ?? p.s0; p.r = o.r ?? 1; p.g = o.g ?? 1; p.b = o.b ?? 1; p.a = o.a ?? 1; p.ty = o.type || 0; p.add = o.add || 0; p.drag = o.drag || 0; p.grav = o.grav || 0; p.rot = o.rot ?? rand(TAU); p.spin = o.spin || 0; p.flip = o.flip || 0; p.orb = o.orb || null; }
  burst(x, y, z, n, o) { n = Math.ceil(n * this.density); for (let i = 0; i < n; i++) { const a = rand(TAU), u = rand(-0.3, 1), s = o.sp * rand(0.35, 1), k = Math.sqrt(1 - u * u * 0.9); this.emit({ ...o, x: x + Math.cos(a) * (o.rad || 0) * rand(), y, z: z + Math.sin(a) * (o.rad || 0) * rand(), vx: Math.cos(a) * k * s, vy: u * s + (o.up || 0), vz: Math.sin(a) * k * s, life: o.life * rand(0.6, 1.2), s0: o.s0 * rand(0.6, 1.3), s1: (o.s1 ?? o.s0) * rand(0.7, 1.2), spin: rand(-4, 4) }); } }
  ring(x, y, z, n, rad, sp, o) { n = Math.ceil(n * this.density); for (let i = 0; i < n; i++) { const a = i / n * TAU + rand(0.2); this.emit({ ...o, x: x + Math.cos(a) * rad, y, z: z + Math.sin(a) * rad, vx: Math.cos(a) * sp, vy: (o.up || 0) * rand(0.5, 1), vz: Math.sin(a) * sp, life: o.life * rand(0.7, 1.2), s0: o.s0 * rand(0.7, 1.3) }); } }
  update(dt) {
    let n = 0; const A = this.a.array, C = this.c.array, B = this.b.array; for (const p of this.P) { if (!p.on) continue; p.t += dt; if (p.t >= p.life) { p.on = false; continue; } const k = p.t / p.life, d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d - p.grav * dt; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.orb) { const o = p.orb, x = p.x - o.x, z = p.z - o.z, w = o.w * dt, c = Math.cos(w), s = Math.sin(w); p.x = o.x + x * c - z * s; p.z = o.z + x * s + z * c; } p.rot += p.spin * dt; const q = n * 4; A[q] = p.x; A[q + 1] = p.y; A[q + 2] = p.z; A[q + 3] = p.s0 + (p.s1 - p.s0) * (1 - (1 - k) * (1 - k)); const fa = p.a * Math.min(1, k * 9) * (1 - k * k); C[q] = p.r; C[q + 1] = p.g; C[q + 2] = p.b; C[q + 3] = fa; B[q] = p.rot; B[q + 1] = p.ty; B[q + 2] = p.add; B[q + 3] = p.flip ? Math.cos(p.t * p.flip) : 1; n++; }
    this.g.instanceCount = n; this.mesh.visible = n > 0; for (const a of [this.a, this.b, this.c]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
  clear() { for (const p of this.P) p.on = false; }
}
export const D_CIRCLE = 0, D_RING = 1, D_LINE = 2, D_GLOW = 3, D_SPIRAL = 4, D_AIM = 5;
export class Decals { // immediate mode: push what you want drawn this frame
  constructor(scene, max = 160) {
    this.max = max; this.n = 0; const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(2, 2, 14, 14); g.index = b.index; g.setAttribute('position', b.attributes.position);
    const at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.a = at('iA', 4); this.b = at('iB', 4); this.c = at('iC', 4); this.g = g;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uHeight: U.uHeight, uWorld: U.uWorld, uTime: U.uTime },
      vertexShader: 'attribute vec4 iA,iB,iC; varying vec2 u; varying vec4 c,k; uniform sampler2D uHeight; uniform float uWorld; float H(vec2 p){ vec2 q=clamp((p/uWorld*.5+.5)*339.,0.,338.9); ivec2 i=ivec2(q); vec2 f=q-vec2(i); return mix(mix(texelFetch(uHeight,i,0).r,texelFetch(uHeight,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uHeight,i+ivec2(0,1),0).r,texelFetch(uHeight,i+ivec2(1,1),0).r,f.x),f.y); } void main(){ u=position.xy; vec2 p=position.xy*vec2(iA.z,iA.w); float s=sin(iB.z),q=cos(iB.z); p=vec2(p.x*q+p.y*s,-p.x*s+p.y*q)+iA.xy; c=iC; k=iB; gl_Position=projectionMatrix*viewMatrix*vec4(p.x,H(p)+.12+iA.z*.006,p.y,1.); }',
      fragmentShader: `varying vec2 u; varying vec4 c,k; uniform float uTime; ${NOISE} void main(){ float r=length(u),a=0.,ad=.25; vec3 col=c.rgb; int t=int(k.x+.5); float w=fwidth(r)*1.5;
      if(t==0){ if(r>1.)discard; a=.13+.35*smoothstep(k.y+w,k.y-w,r)+.95*smoothstep(.045+w,.02,abs(r-.955)); float s=sin(atan(u.y,u.x)*16.+uTime*3.); a+=.25*smoothstep(.3,.6,s)*smoothstep(.8,.9,r); }
      else if(t==1){ float q=k.y; a=smoothstep(.16,.0,abs(r-.84))*(.6+.4*vn(vec2(atan(u.y,u.x)*6.,uTime*3.))); ad=.6; }
      else if(t==2){ float e=max(abs(u.x),abs(u.y)); a=.15+.35*step(u.y*.5+.5,k.y)+.8*smoothstep(.06+w,.02,abs(abs(u.x)-.95)); float ch=fract(u.y*6.+abs(u.x)*.8-uTime*2.); a+=.18*step(.5,ch); }
      else if(t==3){ a=smoothstep(1.,0.,r); a*=a; ad=.9; }
      else if(t==4){ float s=sin(atan(u.y,u.x)*3.+r*9.-uTime*7.); a=smoothstep(1.,.75,r)*smoothstep(.15,.5,r)*(.25+.5*smoothstep(.2,.9,s)); ad=.5; }
      else { a=.9*smoothstep(.07+w,.03,abs(r-.8))*step(.35,abs(sin(atan(u.y,u.x)*2.+uTime*1.5)))+smoothstep(.14,.08,r); ad=.3; }
      a*=c.a; gl_FragColor=vec4(col*a,clamp(a,0.,1.)*(1.-ad)); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
  }
  add(type, x, z, r, prog, col, alpha = 1, len = r, rot = 0) { if (this.n >= this.max) return; const q = this.n++ * 4; this.a.array.set([x, z, r, len], q); this.b.array.set([type, prog, rot, 0], q); this.c.array.set([col[0], col[1], col[2], alpha], q); }
  flush() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const a of [this.a, this.b, this.c]) a.needsUpdate = true; this.n = 0; }
}
export class Bolts {
  constructor(scene, max = 40) { this.max = max; this.L = []; this.seg = 14; const V = max * this.seg * 4; this.pos = new Float32Array(V * 3); this.col = new Float32Array(V * 4); const idx = []; for (let i = 0; i < max * this.seg; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aC', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx); this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'attribute vec4 aC; varying vec4 c; void main(){ c=aC; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec4 c; void main(){ gl_FragColor=vec4(c.rgb*c.a,1.); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 21; scene.add(this.mesh); }
  add(x0, y0, z0, x1, y1, z1, w, col, life = 0.22) { if (this.L.length >= this.max) this.L.shift(); this.L.push({ a: [x0, y0, z0], b: [x1, y1, z1], w, col, life, t: 0, s: Math.random() * 99 }); }
  update(dt, cam) {
    let v = 0; const P = this.pos, C = this.col, n = this.seg; this.L = this.L.filter((l) => (l.t += dt) < l.life); const pts = []; for (const l of this.L) { const dx = l.b[0] - l.a[0], dy = l.b[1] - l.a[1], dz = l.b[2] - l.a[2], len = Math.hypot(dx, dy, dz), j = len * 0.07, fr = Math.floor(l.t * 26); pts.length = 0; for (let i = 0; i <= n; i++) { const t = i / n, e = i && i < n ? 1 : 0, h = (k) => (Math.sin((i * 12.9 + k * 78.2 + l.s + fr * 3.7) * 43.7) * 999 % 1) * j * e; pts.push([l.a[0] + dx * t + h(1), l.a[1] + dy * t + h(2) * 0.5, l.a[2] + dz * t + h(3)]); }
      const f = 1 - l.t / l.life; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1]; let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]; const cx = cam.x - a[0], cy = cam.y - a[1], cz = cam.z - a[2]; let nx = uy * cz - uz * cy, ny = uz * cx - ux * cz, nz = ux * cy - uy * cx; const m = l.w * f / (Math.hypot(nx, ny, nz) || 1); nx *= m; ny *= m; nz *= m; for (const [p, s] of [[a, 1], [a, -1], [b, 1], [b, -1]]) { P[v * 3] = p[0] + nx * s; P[v * 3 + 1] = p[1] + ny * s; P[v * 3 + 2] = p[2] + nz * s; C[v * 4] = l.col[0]; C[v * 4 + 1] = l.col[1]; C[v * 4 + 2] = l.col[2]; C[v * 4 + 3] = f * 3; v++; } } }
    this.g.setDrawRange(0, v / 4 * 6); this.mesh.visible = v > 0; this.g.attributes.position.needsUpdate = this.g.attributes.aC.needsUpdate = true;
  }
}
