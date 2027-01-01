import * as THREE from 'three';
import * as C from './core.js';
import { VS, CN, GC, N, HALF, CLAMP, Q, R, PN, PAD, cid, clamp } from './core.js';
import WORKER from 'worker-src';

// Shared uniforms: every material that reacts to the heartbeat reads these.
export const U = {
  uTime: { value: 0 }, uWaveR: { value: -99 }, uWaveA: { value: 1 }, uBeat: { value: 0 }, uFever: { value: 0 }, uScan: { value: 14 },
  uEye: { value: new THREE.Vector3() }, uCrack: { value: 0 }, uTex: { value: null }, uBloomed: { value: 0 }, uAmb: { value: 1 }, uSafe: { value: 0 },
};

export const LAYERS = [
  { a: 0xa8603c, b: 0x6f3a2c, glow: 0xffb074, fog: 0x7a4632, amb: 0xffc9a0 },
  { a: 0xd9953f, b: 0x8f4f2a, glow: 0xffc860, fog: 0x8a5526, amb: 0xffd48a },
  { a: 0x2f7f8a, b: 0x2b3f74, glow: 0x46ffd8, fog: 0x1c5468, amb: 0x8fe8ff },
  { a: 0x6a55b8, b: 0x3b2c7e, glow: 0xd08bff, fog: 0x4a3590, amb: 0xc9b4ff },
  { a: 0x5a3a3e, b: 0x2c2230, glow: 0xff6a1e, fog: 0x6e2a20, amb: 0xffa98a },
  { a: 0x5b2f58, b: 0x2a1738, glow: 0xff5f9e, fog: 0x57204a, amb: 0xffa6cf },
];

function makeNoiseTexture() {
  // R fine grain, G crack distance, B soft large noise, A pebbles. Tileable.
  const S = 256, d = new Uint8Array(S * S * 4), rnd = C.rng(42);
  const grid = (n) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rnd(); return a; };
  const gs = [8, 16, 32, 64, 128].map(n => [n, grid(n)]);
  const vn = ([n, a], x, y) => { x = x / S * n; y = y / S * n; const X = x | 0, Y = y | 0; let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const X1 = (X + 1) % n, Y1 = (Y + 1) % n; return (a[X + Y * n] * (1 - u) + a[X1 + Y * n] * u) * (1 - v) + (a[X + Y1 * n] * (1 - u) + a[X1 + Y1 * n] * u) * v; };
  const cells = (n) => { const p = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) p.push([(i + rnd()) / n * S, (j + rnd()) / n * S]); return [n, p]; };
  const vor = ([n, p], x, y) => { let a = 1e9, b = 1e9; const cx = Math.floor(x / S * n), cy = Math.floor(y / S * n); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const q = p[((cx + i + n) % n) + ((cy + j + n) % n) * n]; let dx = Math.abs(q[0] - x), dy = Math.abs(q[1] - y); if (dx > S / 2) dx = S - dx; if (dy > S / 2) dy = S - dy; const t = dx * dx + dy * dy; if (t < a) { b = a; a = t; } else if (t < b) b = t; } return [Math.sqrt(a), Math.sqrt(b)]; };
  const c1 = cells(7), c2 = cells(18);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (x + y * S) * 4, w = vn(gs[1], x, y) * 14;
    const v1 = vor(c1, (x + w) % S, (y + w * 0.7) % S), v2 = vor(c2, x, y);
    d[i] = 255 * (vn(gs[2], x, y) * 0.35 + vn(gs[3], x, y) * 0.35 + vn(gs[4], x, y) * 0.3);
    d[i + 1] = clamp((v1[1] - v1[0]) * 11, 0, 255);
    d[i + 2] = 255 * (vn(gs[0], x, y) * 0.65 + vn(gs[1], x, y) * 0.35);
    d[i + 3] = clamp((v2[1] - v2[0]) * 24, 0, 255);
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

const v3 = (h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
const pick = (k) => LAYERS.map((l, i) => i === 0 ? `vec3 c=${v3(l[k])};` : `c=mix(c,${v3(l[k])},smoothstep(${(C.LAYER_DEPTH[i] - .7).toFixed(1)},${(C.LAYER_DEPTH[i] + .7).toFixed(1)},d));`).join('');
// GLSL shared by the terrain and the title-screen cross section.
export const STRATA = `
uniform sampler2D uTex; uniform float uTime,uWaveR,uWaveA,uBeat,uFever,uCrack,uBloomed,uAmb; uniform vec3 uEye;
vec3 layA(float d){${pick('a')}return c;} vec3 layB(float d){${pick('b')}return c;} vec3 layG(float d){${pick('glow')}return c;} vec3 layM(float d){${pick('amb')}return c;}
vec4 tri(vec3 p,vec3 w){return texture2D(uTex,p.zy)*w.x+texture2D(uTex,p.xz)*w.y+texture2D(uTex,p.xy)*w.z;}
`;

export function makeTerrainMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 nao; attribute float dep; varying vec3 vWp; varying vec3 vWn; varying float vAo; varying float vDep;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(nao.xyz);')
      .replace('#include <begin_vertex>', `vec3 transformed = position; vWp=(modelMatrix*vec4(position,1.)).xyz; vWn=normalize(nao.xyz); vAo=max(nao.w,0.); vDep=dep;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; varying vec3 vWn; varying float vAo; varying float vDep; ${STRATA}
      vec3 gEm; vec3 gAmb; float gTop;
      float hgt(vec3 p,vec3 w){vec4 a=tri(p*.55+3.7,w),b=tri(p*.16,w);return a.r*.55+a.a*.25+smoothstep(0.,.3,b.g)*.4;}`)
      .replace('#include <color_fragment>', `
      vec3 wn=normalize(vWn); float r=length(vWp); vec3 up=vWp/r; vec3 w=pow(abs(wn),vec3(4.)); w/=w.x+w.y+w.z;
      vec4 t1=tri(vWp*.16,w), t2=tri(vWp*.55+3.7,w), t0=tri(vWp*.035,w);
      float dist=length(vWp-uEye), fine=smoothstep(45.,8.,dist);
      float d=${R.toFixed(1)}-r+(t0.b-.5)*5.;
      float band=texture2D(uTex,vec2(r*.11+t0.b*.35,t0.r*.12)).b; band=smoothstep(.34,.66,band);
      vec3 c=mix(layB(d),layA(d),band*.8+t1.b*.35-.1);
      float crack=smoothstep(.0,.3,t1.g);
      c*=mix(.62,1.08,crack)*(.78+.5*t2.r); c*=mix(1.,.8+.45*t2.a,.6);
      vec3 gl=layG(d); float amt=0.; 
      float hot=smoothstep(45.5,48.5,d)*(1.-smoothstep(55.,57.,d)), core=smoothstep(54.5,58.,d);
      float moss=smoothstep(23.,27.,d)*(1.-smoothstep(36.,38.,d))*smoothstep(.5,.72,t0.r*.45+t1.b*.55)*smoothstep(-.4,.6,dot(wn,up));
      c=mix(c,vec3(.05,.42,.36),moss*.75);
      float line=1.-smoothstep(.0,.13,t1.g);
      gEm=gl*(moss*.10*(.6+.6*uBeat)+line*hot*(1.1+1.3*uBeat)*smoothstep(.42,.6,t0.b+.05)+line*core*(.35+2.2*uBeat));
      gEm+=gl*pow(t2.r,9.)*9.*smoothstep(35.,39.,d)*(1.-smoothstep(46.,48.,d))*fine*(.5+.5*sin(uTime*2.+r*9.+t2.a*30.));
      // living surface
      float slope=dot(wn,up); float top=smoothstep(.5,.12,vDep+ (t2.r-.5)*.5)*smoothstep(.45,.68,slope+(t1.r-.5)*.3);
      vec3 gr=mix(vec3(.10,.36,.12),vec3(.34,.62,.16),t0.b*.9+t2.r*.45); gr=mix(gr,vec3(.10,.42,.33),smoothstep(.5,.75,t0.r)); 
      gr=mix(gr,vec3(.72,.34,.42),uBloomed*smoothstep(.56,.7,t1.b)*.5);
      vec3 cliff=mix(vec3(.62,.44,.36),vec3(.86,.68,.52),band); cliff*=.75+.45*crack*t2.r*1.4;
      float shell=smoothstep(1.4,.5,vDep); c=mix(c,cliff,shell*(1.-top)); 
      float lk=smoothstep(.5,-.2,vDep)*smoothstep(${(C.LAKE_LEVEL + .5).toFixed(2)},${(C.LAKE_LEVEL).toFixed(2)},r); 
      c=mix(c,gr,top); c=mix(c,vec3(.86,.74,.52),lk*shell); 
      // cracks when the planet wakes
      if(uCrack>0.){float ln=1.-smoothstep(0.,.03+.11*uCrack,t0.g);gEm+=vec3(1.,.42,.30)*ln*uCrack*(.7+1.1*uBeat);}
      // heartbeat ring travelling outward through the rock
      float q=uWaveR-r; float ring=exp(-q*q*.9)+.22*exp(-max(q,0.)*.35)*step(0.,q);
      float under=smoothstep(.3,2.5,vDep); gEm+=gl*ring*uWaveA*(.10+.8*line+.25*t2.r)*(under*.95+.10)*smoothstep(60.,20.,dist)*(1.+uFever);
      float vis=exp(-max(vDep-.3,0.)*.20); gAmb=mix(layM(d)*(.55+.2*uBeat*uFever),vec3(1.),vis);
      
      gTop=top; diffuseColor.rgb=c;`)
      .replace('#include <normal_fragment_maps>', `if(fine>.01){vec3 tx=normalize(cross(wn,vec3(.31,.9,.3))),ty=cross(wn,tx); float e=.07,h0=hgt(vWp,w),hx=hgt(vWp+tx*e,w)-h0,hy=hgt(vWp+ty*e,w)-h0; vec3 bn=normalize(wn-(tx*hx+ty*hy)*(.13/e)*fine*(1.-gTop*.75)); normal=normalize((viewMatrix*vec4(bn,0.)).xyz);}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gEm;')
      .replace('#include <aomap_fragment>', `float ao=mix(.22,1.,vAo); reflectedLight.indirectDiffuse*=ao*gAmb; reflectedLight.directDiffuse*=mix(.6,1.,vAo); reflectedLight.indirectSpecular*=ao*.5;`);
  };
  return m;
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.field = new Int8Array(N * N * N);
    this.state = new Uint8Array(GC * GC * GC);      // 0 none, 1 requested, 2 ready
    this.meshes = new Array(GC * GC * GC).fill(null);
    this.edited = new Set();
    this.dirty = new Set();
    this.decor = new Map();                         // chunk id -> Float32Array
    this.group = new THREE.Group(); scene.add(this.group);
    U.uTex.value = makeNoiseTexture();
    this.mat = makeTerrainMaterial();
    this.F = new Int8Array(PN * PN * PN);
    this.gen = 0; this.queue = []; this.busy = 0;
    this.onDecor = null; this.onEdit = null;
    this.unlockedShell = false; this.free = false;
    const url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }));
    this.workers = [];
    const n = clamp((navigator.hardwareConcurrency || 4) - 1, 2, 6);
    for (let i = 0; i < n; i++) { const w = new Worker(url); w.load = 0; w.onmessage = (e) => this.receive(w, e.data); this.workers.push(w); }
    // chunk centres
    this.centres = new Float32Array(GC * GC * GC * 3); this.crad = new Float32Array(GC * GC * GC);
    for (let z = 0; z < GC; z++) for (let y = 0; y < GC; y++) for (let x = 0; x < GC; x++) {
      const i = cid(x, y, z), c = (v) => ((v + 0.5) * CN - HALF) * VS;
      this.centres[i * 3] = c(x); this.centres[i * 3 + 1] = c(y); this.centres[i * 3 + 2] = c(z); this.crad[i] = Math.hypot(c(x), c(y), c(z));
    }
  }
  reset(seed, saved) {
    this.gen++; this.seed = seed; this.rooms = C.setPlanet(seed);
    for (const w of this.workers) { w.postMessage({ seed }); w.load = 0; }
    for (let i = 0; i < this.meshes.length; i++) if (this.meshes[i]) { this.group.remove(this.meshes[i]); this.meshes[i].geometry.dispose(); this.meshes[i] = null; }
    this.field.fill(127); this.state.fill(0); this.edited.clear(); this.dirty.clear(); this.decor.clear(); this.queue.length = 0;
    this.saved = saved || new Map(); this.unlockedShell = false;
    // the visible shell of the planet first, nearest to the camp first
    const list = [];
    for (let i = 0; i < this.crad.length; i++) if (this.crad[i] > R - 13.5 && this.crad[i] < R + 16) list.push(i);
    list.sort((a, b) => this.centres[b * 3 + 1] - this.centres[a * 3 + 1]);
    this.total = list.length; this.done = 0;
    for (const i of list) this.request(i);
    this.pump();
  }
  request(i) { if (this.state[i]) return; this.state[i] = 1; this.queue.push(i); }
  pump() {
    for (const w of this.workers) while (w.load < 3 && this.queue.length) {
      const i = this.queue.shift(); if (this.state[i] === 2) continue;
      w.load++; w.postMessage({ gen: this.gen, x: i % GC, y: ((i / GC) | 0) % GC, z: (i / (GC * GC)) | 0 });
    }
  }
  receive(w, m) {
    if (m.gen !== this.gen) return;
    w.load--; const i = cid(m.x, m.y, m.z);
    if (this.state[i] !== 2) { this.store(i, m.x, m.y, m.z, m.data); this.setMesh(i, m.mesh); this.addDecor(i, m.decor); }
    this.done++; this.pump();
  }
  store(i, cx, cy, cz, data) {
    const sv = this.saved.get(i); if (sv) { data = sv; this.edited.add(i); this.markAround(cx, cy, cz); }
    let k = 0; for (let z = 0; z < CN; z++) for (let y = 0; y < CN; y++) { const o = (cx * CN) + (cy * CN + y) * N + (cz * CN + z) * N * N; this.field.set(data.subarray(k, k + CN), o); k += CN; }
    this.state[i] = 2;
  }
  markAround(cx, cy, cz) { for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) this.dirty.add(cid(cx + x, cy + y, cz + z)); }
  addDecor(i, d) {
    if (!d || !d.length) return;
    if (this.saved.has(i)) { // drop decorations whose ground was dug away
      const out = []; for (let k = 0; k < d.length; k += 8) if (Math.abs(this.sample(d[k], d[k + 1], d[k + 2])) < 0.35) out.push(...d.subarray(k, k + 8)); d = new Float32Array(out);
    }
    this.decor.set(i, d); this.decorVersion = (this.decorVersion || 0) + 1;
  }
  ensure(cx, cy, cz) {
    const i = cid(cx, cy, cz); if (this.state[i] === 2 || cx < 0 || cy < 0 || cz < 0 || cx >= GC || cy >= GC || cz >= GC) return;
    const F = this.F, mixed = C.genPadded(cx, cy, cz, F), d = new Int8Array(CN * CN * CN); let k = 0;
    for (let z = 0; z < CN; z++) for (let y = 0; y < CN; y++) for (let x = 0; x < CN; x++) d[k++] = F[(x + PAD) + (y + PAD) * PN + (z + PAD) * PN * PN];
    const m = mixed ? C.meshPadded(F, cx, cy, cz) : null;
    this.store(i, cx, cy, cz, d); this.setMesh(i, m); if (m) this.addDecor(i, C.decorate(m, cx, cy, cz, this.seed));
  }
  setMesh(i, m) {
    let o = this.meshes[i];
    if (!m) { if (o) { this.group.remove(o); o.geometry.dispose(); this.meshes[i] = null; } return; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3));
    const na = new THREE.BufferAttribute(m.nor, 4, true); g.setAttribute('nao', na); g.setAttribute('normal', na);
    g.setAttribute('dep', new THREE.BufferAttribute(m.dep, 1));
    g.setIndex(new THREE.BufferAttribute(m.idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(CN * VS / 2, CN * VS / 2, CN * VS / 2), CN * VS * 0.9);
    if (o) { o.geometry.dispose(); o.geometry = g; o.userData.v++; }
    else {
      const x = i % GC, y = ((i / GC) | 0) % GC, z = (i / (GC * GC)) | 0;
      o = new THREE.Mesh(g, this.mat); o.position.set((x * CN - HALF) * VS, (y * CN - HALF) * VS, (z * CN - HALF) * VS);
      o.castShadow = o.receiveShadow = true; o.userData = { v: 0, i }; o.updateMatrixWorld(); o.matrixAutoUpdate = false; this.group.add(o); this.meshes[i] = o;
    }
  }
  remesh(i) {
    const cx = i % GC, cy = ((i / GC) | 0) % GC, cz = (i / (GC * GC)) | 0;
    if (this.state[i] !== 2) return;
    for (let z = -1; z <= 1; z++) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) this.ensure(cx + x, cy + y, cz + z);
    const F = this.F, f = this.field; let k = 0;
    for (let z = -PAD; z <= CN + PAD; z++) for (let y = -PAD; y <= CN + PAD; y++) {
      const o = (cx * CN - PAD) + (cy * CN + y) * N + (cz * CN + z) * N * N;
      for (let x = 0; x < PN; x++) F[k++] = f[o + x];
    }
    this.setMesh(i, C.meshPadded(F, cx, cy, cz));
  }
  // dug but not yet meshed chunks; the nearest ones first
  flush(max, p) {
    if (!this.dirty.size) return;
    const a = [...this.dirty].filter(i => this.state[i] === 2);
    if (a.length > max) a.sort((x, y) => this.d2(x, p) - this.d2(y, p));
    for (let k = 0; k < Math.min(max, a.length); k++) { this.remesh(a[k]); this.dirty.delete(a[k]); }
    for (const i of this.dirty) if (this.state[i] === 0) this.dirty.delete(i);
  }
  d2(i, p) { const c = this.centres; return (c[i * 3] - p.x) ** 2 + (c[i * 3 + 1] - p.y) ** 2 + (c[i * 3 + 2] - p.z) ** 2; }
  stream(p, far) {
    // generate interior chunks near the player, hide what cannot be seen
    const pr = Math.hypot(p.x, p.y, p.z), deep = R - pr, c = this.centres;
    const reach = pr < 26 ? 37 : 30, cc = (v) => Math.floor((v / VS + HALF) / CN), k = Math.ceil(reach / (CN * VS)), X = cc(p.x), Y = cc(p.y), Z = cc(p.z);
    const want = [];
    if (pr < R + 20) for (let z = Z - k; z <= Z + k; z++) for (let y = Y - k; y <= Y + k; y++) for (let x = X - k; x <= X + k; x++) {
      if (x < 0 || y < 0 || z < 0 || x >= GC || y >= GC || z >= GC) continue;
      const i = cid(x, y, z); if (!this.state[i] && this.d2(i, p) < reach * reach) want.push(i);
    }
    if (want.length) { want.sort((a, b) => this.d2(a, p) - this.d2(b, p)); for (const i of want) { this.state[i] = 1; } this.queue = want.concat(this.queue); this.pump(); }
    for (const o of this.group.children) {
      const i = o.userData.i, d = this.d2(i, p), cr = this.crad[i];
      if (far) { o.visible = cr > R - 14; continue; }
      if (deep > 14) { // underground: nearby caves, plus the sky end of the shaft
        const dot = (c[i * 3] * p.x + c[i * 3 + 1] * p.y + c[i * 3 + 2] * p.z) / (cr * pr);
        o.visible = d < 46 * 46 || (dot > 0.97 && cr > pr);
      } else if (cr < R - 14) o.visible = d < 34 * 34;
      else { const dot = (c[i * 3] * p.x + c[i * 3 + 1] * p.y + c[i * 3 + 2] * p.z) / (cr * pr); o.visible = d < 900 || dot > R / Math.max(pr, R) - 0.28; }
    }
  }
  sample(x, y, z) { // rock depth in metres, trilinear
    x = x / VS + HALF; y = y / VS + HALF; z = z / VS + HALF;
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    if (X < 1 || Y < 1 || Z < 1 || X >= N - 2 || Y >= N - 2 || Z >= N - 2) return -CLAMP;
    const c = ((X / CN) | 0) + ((Y / CN) | 0) * GC + ((Z / CN) | 0) * GC * GC;
    if (this.state[c] !== 2) return clamp(C.fieldAt((x - HALF) * VS, (y - HALF) * VS, (z - HALF) * VS), -CLAMP, CLAMP);
    x -= X; y -= Y; z -= Z;
    const f = this.field, i = X + Y * N + Z * N * N, n2 = N * N;
    const a = f[i] + (f[i + 1] - f[i]) * x, b = f[i + N] + (f[i + N + 1] - f[i + N]) * x, d = f[i + n2] + (f[i + n2 + 1] - f[i + n2]) * x, e = f[i + n2 + N] + (f[i + n2 + N + 1] - f[i + n2 + N]) * x;
    const g = a + (b - a) * y, h = d + (e - d) * y; return (g + (h - g) * z) / Q;
  }
  normal(p, out) { const e = 0.4, s = (x, y, z) => this.sample(x, y, z); out.set(s(p.x - e, p.y, p.z) - s(p.x + e, p.y, p.z), s(p.x, p.y - e, p.z) - s(p.x, p.y + e, p.z), s(p.x, p.y, p.z - e) - s(p.x, p.y, p.z + e)); const l = out.length(); return l > 1e-5 ? out.multiplyScalar(1 / l) : out.copy(p).normalize(); }
  raycast(o, d, max) {
    let t = 0, prev = 0;
    while (t < max) {
      const s = this.sample(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t);
      if (s > 0) { let a = prev, b = t; for (let k = 0; k < 5; k++) { const m = (a + b) / 2; if (this.sample(o.x + d.x * m, o.y + d.y * m, o.z + d.z * m) > 0) b = m; else a = m; } return b; }
      prev = t; t += Math.max(0.12, -s * 0.75);
    }
    return -1;
  }
  protectedAt(x, y, z) {
    const r = Math.hypot(x, y, z); if (r < 1) return true;
    if (!this.unlockedShell && r < SHELL) return true;
    if (r < C.HEART_R) return false;
    if (this.free) return false;
    if (r > R - 5) { const a = Math.acos(clamp(y / r, -1, 1)) * R; if (a < 8.5 && r < R + 0.5) return true; }
    if (r > R - 7.5) { const b = Math.acos(clamp((x * C.LAKE.x + y * C.LAKE.y + z * C.LAKE.z) / r, -1, 1)) * R; if (b < C.LAKE.r + 2.5) return true; }
    return false;
  }
  // Remove rock in a sphere. power = metres shaved per call at the centre.
  carve(p, rad, power) {
    const X0 = Math.max(2, Math.floor((p.x - rad) / VS + HALF)), X1 = Math.min(N - 3, Math.ceil((p.x + rad) / VS + HALF));
    const Y0 = Math.max(2, Math.floor((p.y - rad) / VS + HALF)), Y1 = Math.min(N - 3, Math.ceil((p.y + rad) / VS + HALF));
    const Z0 = Math.max(2, Math.floor((p.z - rad) / VS + HALF)), Z1 = Math.min(N - 3, Math.ceil((p.z + rad) / VS + HALF));
    const f0 = (v) => (v / CN) | 0;
    for (let z = f0(Z0 - 2); z <= f0(Z1 + 2); z++) for (let y = f0(Y0 - 2); y <= f0(Y1 + 2); y++) for (let x = f0(X0 - 2); x <= f0(X1 + 2); x++) this.ensure(x, y, z);
    const f = this.field; let vol = 0, prot = false, touched = false;
    for (let z = Z0; z <= Z1; z++) for (let y = Y0; y <= Y1; y++) {
      let i = X0 + y * N + z * N * N;
      for (let x = X0; x <= X1; x++, i++) {
        const v = f[i], wx = (x - HALF) * VS, wy = (y - HALF) * VS, wz = (z - HALF) * VS, d = Math.hypot(wx - p.x, wy - p.y, wz - p.z) - rad;
        if (d > 0.3) continue;
        const target = Math.max(-127, d * Q); if (v <= target) continue;
        if (this.protectedAt(wx, wy, wz)) { if (d < 0) prot = true; continue; }
        const nv = Math.max(target, v - power * Q * Math.min(1, 0.35 - d / rad)) | 0;
        if (nv >= v) continue;
        vol += Math.max(0, v) - Math.max(0, nv); f[i] = nv; touched = true;
      }
    }
    if (touched) {
      for (let z = f0(Z0 - 3); z <= f0(Z1 + 2); z++) for (let y = f0(Y0 - 3); y <= f0(Y1 + 2); y++) for (let x = f0(X0 - 3); x <= f0(X1 + 2); x++) this.dirty.add(cid(x, y, z));
      for (let z = f0(Z0); z <= f0(Z1); z++) for (let y = f0(Y0); y <= f0(Y1); y++) for (let x = f0(X0); x <= f0(X1); x++) this.edited.add(cid(x, y, z));
      if (this.onEdit) this.onEdit(p, rad);
    }
    this.lastProtected = prot;
    return vol / 127 * VS * VS * VS;
  }
  exportEdits() {
    const out = new Map();
    for (const i of this.edited) {
      if (this.state[i] !== 2) continue;
      const cx = i % GC, cy = ((i / GC) | 0) % GC, cz = (i / (GC * GC)) | 0, d = new Int8Array(CN * CN * CN); let k = 0;
      for (let z = 0; z < CN; z++) for (let y = 0; y < CN; y++) { const o = (cx * CN) + (cy * CN + y) * N + (cz * CN + z) * N * N; d.set(this.field.subarray(o, o + CN), k); k += CN; }
      out.set(i, d);
    }
    for (const [i, d] of this.saved) if (!out.has(i)) out.set(i, d); // chunks not revisited this session
    return out;
  }
}
const SHELL = C.SHELL_R;
