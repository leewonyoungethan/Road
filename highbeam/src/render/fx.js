import * as THREE from 'three';
import { Batch, quad } from './batch.js';
import { U, NOISE, LIGHT } from './shaders.js';

const PM = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
const col = new THREE.Color();
export const rgb = (h) => { col.set(h); return [col.r, col.g, col.b]; };

// ------------------------------------------------------------------ ground decals; the same quads are also drawn into the light map
export const D = { GLOW: 0, RING: 1, SECTOR: 2, LINE: 3, WARN: 4, FIRE: 5, WEB: 6, DARK: 7, POOL: 8, PROG: 9, AIM: 10, SUN: 11 };
const dv = /* glsl */`attribute vec4 iA,iB,iC; uniform float uLight; varying vec2 vU; varying vec4 vB,vC; varying vec3 vW; varying float vS;
void main(){ vU=position.xy; vB=iB; vC=iC; vS=iA.z; float h=fract(iB.w); float lm=floor(iB.w); vec2 q=position.xy*iA.zw; if(iB.y>2.5&&iB.y<3.5||iB.y>9.5&&iB.y<10.5) q.x=(position.x*.5+.5)*iA.z;
 float c=cos(iB.x),s=sin(iB.x); q=vec2(q.x*c-q.y*s,q.x*s+q.y*c); vW=vec3(iA.x+q.x,h*4.+.06,iA.y+q.y); vec4 p=projectionMatrix*viewMatrix*vec4(vW,1.); 
 if(uLight>.5){ vC.rgb*=lm*.25; vC.a=0.; if(lm<.5) p=vec4(2.,2.,2.,0.); } gl_Position=p; }`;
const df = /* glsl */`uniform float uT,uLight; varying vec2 vU; varying vec4 vB,vC; varying vec3 vW; varying float vS;${NOISE}
void main(){ int k=int(vB.y+.5); float r=length(vU),p=vB.z; float a=0.; vec3 c=vC.rgb; float o=vC.a; vec3 add=vec3(0.);
 if(k==0){ a=pow(max(0.,1.-r),2.); }
 else if(k==1){ float w=mix(.22,.05,p); a=smoothstep(w,0.,abs(r-(1.-w)))*(1.-p); a+=smoothstep(1.,.2,r)*.12*(1.-p); }
 else if(k==2){ float g=abs(atan(vU.y,vU.x)); a=smoothstep(p*1.1,p*.55,g)*smoothstep(1.,.45,r)*(1.15-.55*r)*smoothstep(0.,.1,r); if(uLight<.5) a*=.30+.16*fbm(vW.xz*.45+uT*.5); }
 else if(k==3){ float e=abs(vU.y); a=(exp(-e*e*9.)+3.*smoothstep(.28,.0,e))*p*smoothstep(1.,.85,vU.x)*smoothstep(-1.,-.97,vU.x); }
 else if(k==4){ if(r>1.) discard; float f=step(r,p); a=smoothstep(.93,.98,r)*1.6+f*.35+.16+smoothstep(.06,.0,abs(r-p))*.8; a*=.85+.15*sin(uT*24.); o=.18; }
 else if(k==5){ float n=fbm(vW.xz*1.3+vec2(uT*.9,-uT*1.9)); a=smoothstep(1.,.25,r+n*.55-.12)*p; add=vec3(1.,.8,.35)*pow(a,3.)*n*1.4; if(uLight<.5) a*=.55+n; }
 else if(k==6){ if(r>1.) discard; float g=atan(vU.y,vU.x); float s=smoothstep(.06/r,.0,abs(fract(g/6.2832*9.)-.5)*.5); float q=r*5.+.35*cos(g*9.); a=(s+smoothstep(.12,.0,abs(fract(q)-.5)))*.5*smoothstep(1.,.8,r)*p; }
 else if(k==7){ float n=fbm(vW.xz*.7+uT*.06); a=smoothstep(1.,.5,r+n*.5-.2)*p; c*=a*(.4+n); o*=a; gl_FragColor=vec4(c,o); return; }
 else if(k==8){ a=smoothstep(1.,.0,r); a*=a*p; }
 else if(k==9){ float g=fract(atan(vU.x,-vU.y)/6.28318+1.); a=smoothstep(.03,.0,abs(r-.93))*(step(g,p)*2.2+.35)+smoothstep(1.,.6,r)*.05; }
 else if(k==10){ float e=abs(vU.y); a=(smoothstep(1.,.8,e)*.22+smoothstep(.85,.97,e)*step(e,1.)*.8)*(.4+.6*step(fract(vW.x*.0+vU.x*vS*.12-uT*3.),.5)); o=.12*step(e,1.); }
 else if(k==11){ a=(smoothstep(1.,.75,r)+smoothstep(.12,.0,abs(r-.9))*.8)*p; add=vec3(1.)*pow(max(0.,1.-r),1.5)*p*1.6; }
 gl_FragColor=vec4(c*a+add*(uLight>.5?.3:1.),o*min(1.,a)); }`;
export class Decals {
  constructor(cap = 1100) {
    const u = (l) => ({ uT: U.uT, uLight: { value: l } });
    this.mat = new THREE.ShaderMaterial({ vertexShader: dv, fragmentShader: df, uniforms: u(0), ...PM, side: THREE.DoubleSide });
    this.lmat = new THREE.ShaderMaterial({ vertexShader: dv, fragmentShader: df, uniforms: u(1), ...PM, side: THREE.DoubleSide, depthTest: false });
    this.b = new Batch(quad(), this.mat, cap); this.b.mesh.renderOrder = 2;
  }
  /** light: how strongly it lights its surroundings (0..8); h: height 0..1 (x4 m) */
  add(type, x, z, rx, rz, rot, p, c, k = 1, light = 0, op = 0, h = 0) { this.b.add(x, z, rx, rz, rot, type, p, Math.round(Math.min(31, light * 4)) + Math.min(0.98, h), c[0] * k, c[1] * k, c[2] * k, op); }
}

// ------------------------------------------------------------------ particles
const pv = /* glsl */`attribute vec4 iA,iB,iC; varying vec2 vU; varying vec4 vC; varying float vK; varying vec3 vW;
void main(){ vU=position.xy; vC=iC; vK=floor(iB.w); vec4 v=viewMatrix*vec4(iA.xyz,1.); vec2 q=position.xy*iA.w;
 if(vK>.5&&vK<1.5){ vec3 d=mat3(viewMatrix)*iB.xyz; float l=length(d.xy); vec2 u=l>.01?d.xy/l:vec2(1.,0.); q=u*q.x*(1.+l*.07)+vec2(-u.y,u.x)*q.y*.35; }
 else { float r=iB.x; q=vec2(q.x*cos(r)-q.y*sin(r),q.x*sin(r)+q.y*cos(r)); }
 v.xy+=q; vW=iA.xyz; gl_Position=projectionMatrix*v; }`;
const pf = /* glsl */`varying vec2 vU; varying vec4 vC; varying float vK; varying vec3 vW;${NOISE}${LIGHT}
void main(){ float r=length(vU); if(r>1.) discard; int k=int(vK+.5); float a; vec3 c=vC.rgb; float o=vC.a;
 if(k==0){ a=1.-r; a*=a; gl_FragColor=vec4(c*a,0.); }
 else if(k==1){ a=smoothstep(1.,.0,r); gl_FragColor=vec4(c*a*2.2,0.); }
 else if(k==2){ a=smoothstep(1.,.1,r+.35*vn(vU*2.+vW.xz))*o; gl_FragColor=vec4(c*lightAt(vW,vec3(0.,1.,0.))*a,a); }
 else { a=step(max(abs(vU.x),abs(vU.y)*1.6),.7)*o; gl_FragColor=vec4(c*lightAt(vW,vec3(0.,1.,0.))*a,a); } }`;
export class Particles {
  constructor(cap = 4200) {
    this.cap = cap; this.p = []; this.free = [];
    this.mat = new THREE.ShaderMaterial({ vertexShader: pv, fragmentShader: pf, uniforms: { ...U }, ...PM });
    this.b = new Batch(quad(), this.mat, cap); this.b.mesh.renderOrder = 6; this.scale = 1;
  }
  /** kind: 0 glow, 1 streak, 2 smoke, 3 chip */
  add(kind, x, y, z, vx, vy, vz, size, life, c, k = 1, o = {}) {
    if (this.p.length >= this.cap || (this.scale < 1 && Math.random() > this.scale)) return;
    const q = this.free.pop() || {}; q.k = kind; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz; q.s = size; q.L = q.l = life; q.r = c[0] * k; q.g = c[1] * k; q.b = c[2] * k;
    q.gr = o.g || 0; q.dr = o.d ?? 1.5; q.gw = o.grow || 0; q.a = o.a ?? 0.5; q.ro = Math.random() * 6.3; q.sp = o.spin ?? (kind === 3 ? 6 : 0.4); this.p.push(q);
  }
  update(dt) {
    const P = this.p; let n = 0;
    for (let i = 0; i < P.length; i++) {
      const q = P[i]; q.l -= dt; if (q.l <= 0) { this.free.push(q); continue; }
      const d = Math.exp(-q.dr * dt); q.vx *= d; q.vz *= d; q.vy = q.vy * d - q.gr * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.y < 0.05 && q.gr > 0) { q.y = 0.05; q.vy *= -0.35; q.vx *= 0.6; q.vz *= 0.6; }
      q.ro += q.sp * dt; q.s += q.gw * dt; P[n++] = q;
      const u = q.l / q.L, f = q.k === 2 ? Math.min(1, u * 1.4) * Math.min(1, (1 - u) * 8 + 0.2) : Math.min(1, u * 1.7), s = q.k < 2 ? q.s * (0.35 + 0.65 * u) : q.s;
      if (q.k === 1) this.b.add(q.x, q.y, q.z, s, q.vx, q.vy, q.vz, 1.5, q.r * f, q.g * f, q.b * f, 0);
      else this.b.add(q.x, q.y, q.z, s, q.ro, 0, 0, q.k + 0.5, q.k > 1 ? q.r : q.r * f, q.k > 1 ? q.g : q.g * f, q.k > 1 ? q.b : q.b * f, q.k > 1 ? q.a * f : 0);
    }
    P.length = n; this.b.flush();
  }
}

// ------------------------------------------------------------------ damage numbers
export class Digits {
  constructor() {
    const c = document.createElement('canvas'); c.width = 640; c.height = 96; const g = c.getContext('2d'); g.font = '900 84px Overpass, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (let i = 0; i < 10; i++) { g.strokeStyle = 'rgba(0,0,0,1)'; g.lineWidth = 14; g.strokeText(i, i * 64 + 32, 53); g.fillStyle = '#fff'; g.fillText(i, i * 64 + 32, 53); }
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.NoColorSpace;
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { uM: { value: this.tex } },
      vertexShader: `attribute vec4 iA,iB,iC;varying vec2 vU;varying vec4 vC;void main(){vU=vec2((iB.y+position.x*.5+.5)*.1,position.y*.5+.5);vC=iC;vec4 v=viewMatrix*vec4(iA.xyz,1.);v.xy+=vec2(position.x*.36+iB.x*.62,position.y*.54)*iA.w;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `uniform sampler2D uM;varying vec2 vU;varying vec4 vC;void main(){vec4 t=texture2D(uM,vU);if(t.a<.02)discard;gl_FragColor=vec4(vC.rgb*t.r,t.a*vC.a);}` });
    this.b = new Batch(quad(), this.mat, 900); this.b.mesh.renderOrder = 9; this.l = [];
  }
  add(x, y, z, n, crit) { if (this.l.length < 170) this.l.push({ x: x + (Math.random() - 0.5) * 0.8, y, z, n: String(Math.max(1, Math.round(n))), t: 0, crit, vx: (Math.random() - 0.5) * 2 }); }
  update(dt) {
    let k = 0;
    for (const d of this.l) { d.t += dt; if (d.t > 0.75) continue; this.l[k++] = d; const pop = d.t < 0.08 ? d.t / 0.08 * 1.35 : Math.max(1, 1.35 - (d.t - 0.08) * 3), s = (d.crit ? 1.5 : 0.95) * pop * Math.min(1.5, 0.8 + d.n.length * 0.13), y = d.y + 1.2 + d.t * 2.6 - d.t * d.t * 1.2, a = Math.min(1, (0.75 - d.t) * 4); const L = d.n.length;
      for (let i = 0; i < L; i++) this.b.add(d.x + d.vx * d.t, y, d.z, s, i - (L - 1) / 2, +d.n[i], 0, 0, d.crit ? 1.5 : 1, d.crit ? 0.75 : 0.95, d.crit ? 0.15 : 0.85, a); }
    this.l.length = k; this.b.flush();
  }
}

// ------------------------------------------------------------------ tyre marks
export class Skids {
  constructor(n = 700) {
    this.n = n; this.i = 0; this.pos = new Float32Array(n * 12); this.al = new Float32Array(n * 4).fill(-99); const ix = []; for (let i = 0; i < n; i++) { const o = i * 4; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aT', new THREE.BufferAttribute(this.al, 1).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix);
    this.mat = new THREE.ShaderMaterial({ ...PM, uniforms: { uT: U.uT, uC: { value: new THREE.Color('#000') } }, vertexShader: 'attribute float aT;uniform float uT;varying float vA;void main(){vA=clamp(1.-(uT-aT)/9.,0.,1.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying float vA;uniform vec3 uC;void main(){gl_FragColor=vec4(uC*vA*.5,vA*.5);}' });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.last = [null, null];
  }
  put(w, x, z, a, on) {
    const L = this.last[w]; if (!on) { this.last[w] = null; return; }
    if (L && Math.hypot(x - L.x, z - L.z) < 0.35) return;
    const nx = -Math.sin(a) * 0.13, nz = Math.cos(a) * 0.13, c = { x, z, nx, nz };
    if (L) { const i = this.i++ % this.n, o = i * 12, P = this.pos, y = 0.035; P.set([L.x - L.nx, y, L.z - L.nz, L.x + L.nx, y, L.z + L.nz, x - nx, y, z - nz, x + nx, y, z + nz], o); this.al.fill(U.uT.value, i * 4, i * 4 + 4); const g = this.mesh.geometry; g.attributes.position.needsUpdate = true; g.attributes.aT.needsUpdate = true; }
    this.last[w] = c;
  }
}
