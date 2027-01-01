// Shared drawing tools: uniforms, toon materials with outlines, geometry kit, quad effects, post-processing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export const HALF = 72; // half-width of the square the bloom map covers
const c3 = (h) => new THREE.Color(h);
export const U = {
  uT: { value: 0 }, uB: { value: null }, uFocus: { value: new THREE.Vector2() }, uP: { value: new THREE.Vector3() }, uAll: { value: 0 },
  uDead: { value: ['#888', '#777', '#999'].map(c3) }, uGrass: { value: ['#5b4', '#8d4', '#2a6'].map(c3) }, uTip: { value: c3('#df6') }, uFl: { value: ['#f6a', '#fff', '#fd3', '#f95', '#b8f'].map(c3) },
  uSand: { value: c3('#fda') }, uWater: { value: ['#3bc', '#18a', '#dff'].map(c3) }, uWind: { value: 1 }, uSeed: { value: 0 },
};
export const GLSL = /* glsl */`
  uniform float uT,uAll,uWind,uSeed; uniform sampler2D uB; uniform vec2 uFocus; uniform vec3 uP,uTip,uSand; uniform vec3 uDead[3],uGrass[3],uFl[5],uWater[3];
  float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  vec2 h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ return vn(p)*.55+vn(p*2.1+7.3)*.3+vn(p*4.3+1.7)*.15; }
  vec2 bl(vec2 p){ return texture2D(uB,p/${(HALF * 2).toFixed(1)}+.5).rg; }
  float shore(vec2 p){ float a=atan(p.y,p.x),s=uSeed; return length(p)-(55.+3.2*sin(a*2.+s)+2.2*sin(a*3.-s*1.7)+1.3*sin(a*5.+s*2.3)+.6*sin(a*9.+s)); }
  vec3 landCol(vec2 p,float v){
    float n=fbm(p*.16+uSeed),m=fbm(p*.55+3.);
    vec3 d=mix(uDead[0],uDead[1],smoothstep(.35,.7,n)); d=mix(d,uDead[2],smoothstep(.55,.8,m)*.7);
    vec3 g=mix(uGrass[0],uGrass[1],smoothstep(.35,.65,n)); g=mix(g,uGrass[2],smoothstep(.52,.78,m)*.75);
    return mix(d,g,v);
  }
  // drifts of one flower colour
  vec3 drift(vec2 p,float r){ float n=fbm(p*.085+uSeed*2.3)*5.6-.35+(r-.5)*.9; int i=int(clamp(mod(n*1.7,5.),0.,4.99)); return i==0?uFl[0]:i==1?uFl[1]:i==2?uFl[2]:i==3?uFl[3]:uFl[4]; }
  float cloud(vec2 p){ return mix(.74,1.,smoothstep(.36,.6,fbm(p*.045+vec2(uT*.035,uT*.02)))); }
`;
// Injects shader code into a built-in material so it keeps three's lights and shadows.
export function patch(mat, { head = '', vert = '', normal = '', vhead = '', color = '', emissive = '', out = '' }) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}\n${head}\n${vhead}`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${normal}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${GLSL}\n${head}`).replace('#include <color_fragment>', `#include <color_fragment>\n${color}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissive}`).replace('#include <opaque_fragment>', `${out}\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => head + vert + vhead + normal + color + emissive + out;
  return mat;
}
const ramp = (() => { const t = new THREE.DataTexture(new Uint8Array([95, 95, 170, 235, 255, 255]), 6, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();

// ------------------------------------------------------------ creature materials
const MOVE = /* glsl */`
  if(aM>.5&&aM<1.5){ float w=sin(uT*17.+fx.y); transformed.y+=abs(transformed.x)*w*.75; }
  else if(aM>1.5&&aM<3.5){ float s=aM<2.5?1.:-1.; transformed.z+=sin(fx.y*2.)*s*.3; transformed.y+=max(0.,cos(fx.y*2.)*s)*.22; }
  else if(aM>3.5&&aM<4.5){ transformed.x+=sin(uT*3.+transformed.y*2.+fx.y)*.12*max(0.,transformed.y); }
  else if(aM>4.5){ float s=aM<5.5?1.:-1.; transformed.z+=sin(fx.y*2.)*s*.35*max(0.,1.6-transformed.y); }`;
const fxHead = (inst) => `varying vec4 vFx; varying float vE;`;
const fxV = (inst) => `attribute float aM,aE; ${inst ? 'attribute vec4 aFx;' : 'uniform vec4 uFx;'}`;
export function toon(inst = false) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp }); const uFx = { value: new THREE.Vector4(0, 0, 0, 0) };
  patch(m, {
    head: fxHead(inst), vhead: fxV(inst), vert: `vec4 fx=${inst ? 'aFx' : 'uFx'}; vFx=fx; vE=aE; ${MOVE}`,
    emissive: `float rim=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.); totalEmissiveRadiance+=vColor.rgb*vE*2.6+vec3(1.,.82,.7)*rim*.22*(1.-vE);`,
    out: `outgoingLight=mix(outgoingLight,vec3(1.35,1.3,1.2),clamp(vFx.x,0.,1.)); outgoingLight=mix(outgoingLight,vec3(1.5,.25,.2),clamp(vFx.w,0.,1.)*.75); outgoingLight=mix(outgoingLight,vec3(.5,.95,1.3)*(.4+dot(outgoingLight,vec3(.33))),clamp(vFx.z,0.,1.)*.6);`,
  });
  if (!inst) { const k = m.onBeforeCompile; m.onBeforeCompile = (s) => { k(s); s.uniforms.uFx = uFx; }; m.customProgramCacheKey = () => 'toon1'; m.fx = uFx.value; }
  return m;
}
export function outline(inst = false, w = 0.045, fxv) {
  const m = new THREE.MeshBasicMaterial({ color: '#2a1838', side: THREE.BackSide }), uFx = { value: fxv || new THREE.Vector4() };
  patch(m, { vhead: fxV(inst), vert: `vec4 fx=${inst ? 'aFx' : 'uFx'}; transformed+=normalize(normal)*${w.toFixed(3)}; ${MOVE}` });
  if (!inst) { const k = m.onBeforeCompile; m.onBeforeCompile = (s) => { k(s); s.uniforms.uFx = uFx; }; m.customProgramCacheKey = () => 'line1' + w; }
  return m;
}

// ------------------------------------------------------------ geometry kit
export class Kit {
  constructor() { this.list = []; }
  add(g, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], m = 0, e = 0, c2 = null } = {}) {
    g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); if (typeof s === 'number') s = [s, s, s];
    const pos0 = g.attributes.position, n = pos0.count, C = c3(color), D = c2 ? c3(c2) : C; g.computeBoundingBox(); const y0 = g.boundingBox.min.y, yh = Math.max(1e-3, g.boundingBox.max.y - y0), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const q = (pos0.getY(i) - y0) / yh; col[i * 3] = C.r + (D.r - C.r) * q; col[i * 3 + 1] = C.g + (D.g - C.g) * q; col[i * 3 + 2] = C.b + (D.b - C.b) * q; }
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(n).fill(m), 1)); g.setAttribute('aE', new THREE.BufferAttribute(new Float32Array(n).fill(e), 1)); this.list.push(g); return this;
  }
  ball(c, r, o) { return this.add(new THREE.SphereGeometry(r, 18, 13), c, o); }
  cone(c, r, h, o) { return this.add(new THREE.ConeGeometry(r, h, 14, 3), c, o); }
  cyl(c, a, b, h, o) { return this.add(new THREE.CylinderGeometry(a, b, h, 12, 2), c, o); }
  box(c, x, y, z, o) { return this.add(new THREE.BoxGeometry(x, y, z), c, o); }
  lathe(c, pts, o) { return this.add(new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(...q)), 20), c, o); }
  tube(c, pts, r, o) { const cv = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), g = new THREE.TubeGeometry(cv, 12, r, 7), P = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i <= 12; i++) { cv.getPointAt(i / 12, v); const k = 1 - (i / 12) * 0.85; for (let j = 0; j < 8; j++) { const q = i * 8 + j; P.setXYZ(q, v.x + (P.getX(q) - v.x) * k, v.y + (P.getY(q) - v.y) * k, v.z + (P.getZ(q) - v.z) * k); } } return this.add(g, c, o); }
  wing(c, pts, o) { const s = new THREE.Shape(pts.map((q) => new THREE.Vector2(...q))); const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false, curveSegments: 8 }); g.rotateX(-Math.PI / 2); return this.add(g, c, o); }
  build() { const g = mergeGeometries(this.list); g.computeBoundingSphere(); return g; }
}

// ------------------------------------------------------------ immediate-mode quads
// shape: 0 glow, 1 petal, 2 ring, 3 star, 4 beam, 5 danger disc, 6 danger lane, 7 disc, 8 thorn, 9 swirl
export class Quads {
  constructor(max, add, order, top) {
    this.max = max; this.n = 0; const g = (this.g = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.A = {}; for (const [k, n] of [['aP', 4], ['aS', 4], ['aC', 4]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); this.A[k] = a; }
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uT: U.uT }, transparent: true, depthWrite: false, depthTest: !top, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: /* glsl */`attribute vec4 aP,aS,aC; varying vec2 v; varying vec4 vC; varying float vK,vA;
        void main(){ v=position.xy; vC=aC; vK=floor(aP.w+.5); float flat_=aS.w; vA=aS.x/max(aS.y,1e-3); float c=cos(aS.z),s=sin(aS.z); vec2 q=position.xy*aS.xy; q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);
          if(flat_>1.5){ gl_Position=projectionMatrix*viewMatrix*vec4(aP.x+position.x*aS.x,aP.y+(position.y*.5+.5)*aS.y*2.,aP.z,1.); }
          else if(flat_>.5) gl_Position=projectionMatrix*viewMatrix*vec4(aP.xyz+vec3(q.x,0.,q.y),1.);
          else { vec4 m=viewMatrix*vec4(aP.xyz,1.); m.xy+=q; gl_Position=projectionMatrix*m; } }`,
      fragmentShader: /* glsl */`varying vec2 v; varying vec4 vC; varying float vK,vA; uniform float uT;
        void main(){ float r=length(v),a=0.; vec3 c=vC.rgb; int k=int(vK+.5);
          if(k==0) a=pow(max(0.,1.-r),2.2);
          else if(k==1){ float w=.62*(1.-v.y*v.y)*(1.+.35*v.y); a=smoothstep(w+.06,w-.06,abs(v.x)); c*=.86+.22*v.y; }
          else if(k==2) a=smoothstep(.62,.9,r)*smoothstep(1.,.95,r);
          else if(k==3){ vec2 q=abs(v); a=smoothstep(.0,.9,1.-pow(pow(q.x,.5)+pow(q.y,.5),1.)*.98)*1.6+pow(max(0.,1.-r),3.); }
          else if(k==4){ float e=smoothstep(1.,1.-min(.9,1.6/vA),abs(v.x)); a=(exp(-v.y*v.y*22.)*1.6+exp(-v.y*v.y*5.)*.45*smoothstep(1.,.6,abs(v.y)))*e; c=mix(c,vec3(1.6,1.5,1.15),exp(-v.y*v.y*60.)*.6); }
          else if(k==5){ a=smoothstep(1.,.97,r)*(.22+.55*smoothstep(.86,.96,r)+.16*step(r,vC.a)); gl_FragColor=vec4(c,a); return; }
          else if(k==6){ float e=max(abs(v.y),smoothstep(.0,1.,abs(v.x))*.0); float y=abs(v.y); float ar=step(.5,fract(v.x*vA*.5-y*.5-uT*2.)); a=.2+.5*smoothstep(.84,.94,y)+.14*ar; a*=step(v.x*.5+.5,1.); a+=.15*step(v.x*.5+.5,vC.a); gl_FragColor=vec4(c,a); return; }
          else if(k==7) a=smoothstep(1.,.93,r);
          else if(k==8){ float w=.75*(1.-(v.y*.5+.5)); a=step(abs(v.x+.18*sin(v.y*3.)),w); c*=.7+.5*step(0.,v.x)+.3*v.y; }
          else if(k==10){ float q=v.x*v.x; a=(exp(-q*26.)*1.7+exp(-q*6.)*.5*smoothstep(1.,.6,abs(v.x)))*smoothstep(1.,-.3,v.y)*smoothstep(-1.,-.86-.1*q,v.y); c=mix(c,vec3(1.6,1.45,1.05),exp(-q*50.)*.55); }
          else if(k==9){ float an=atan(v.y,v.x); a=smoothstep(1.,.5,r)*smoothstep(.1,.5,r)*(.4+.6*sin(an*3.+r*7.-uT*9.)); }
          if(a*vC.a<.004) discard; gl_FragColor=vec4(c,min(1.,a)*vC.a${add ? '*max(1.,a)' : ''}); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order ?? (add ? 6 : 5);
  }
  reset() { this.n = 0; }
  add(k, x, y, z, sx, sy, rot, r, g, b, a = 1, flat = 0) {
    if (this.n >= this.max) return; const i = this.n++ * 4, P = this.A.aP.array, S = this.A.aS.array, C = this.A.aC.array;
    P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = k; S[i] = sx; S[i + 1] = sy; S[i + 2] = rot; S[i + 3] = flat; C[i] = r; C[i + 1] = g; C[i + 2] = b; C[i + 3] = a;
  }
  flush() { this.g.instanceCount = this.n; for (const k in this.A) { const a = this.A[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } this.mesh.visible = this.n > 0; }
}

// ------------------------------------------------------------ bloom map: target and grown value
export class BloomMap {
  constructor(res = 1024) {
    const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false }; this.T = new THREE.WebGLRenderTarget(res, res, o); this.V = [0, 1].map(() => new THREE.WebGLRenderTarget(res, res, o));
    this.q = []; this.cam = new THREE.Camera(); this.sA = new THREE.Scene(); this.sB = new THREE.Scene(); const max = 128; this.max = max;
    const g = (this.g = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('aS', this.a);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `attribute vec4 aS; varying vec2 v; varying float s,R; void main(){ v=position.xy; s=aS.w; R=aS.z; gl_Position=vec4((aS.xy+position.xy*aS.z*1.25)/${HALF.toFixed(1)},0.,1.); }`,
      fragmentShader: `varying vec2 v; varying float s,R; void main(){ float a=atan(v.y,v.x),r=length(v)*1.25; float e=1.+(.13*sin(a*5.+s*6.)+.09*sin(a*9.-s*11.)+.05*sin(a*17.+s*3.))*min(1.,2.2/R); gl_FragColor=vec4(smoothstep(e,e-.38*min(1.,2.5/R),r)); }` }));
    m.frustumCulled = false; this.sA.add(m);
    this.grow = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: this.T.texture }, p: { value: null }, k: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: 'varying vec2 v; uniform sampler2D t,p; uniform float k; void main(){ float T=texture2D(t,v).r,V=texture2D(p,v).r; V=min(T,V+k); gl_FragColor=vec4(V,T-V,0.,1.); }' });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.grow); q.frustumCulled = false; this.sB.add(q); this.wipe = true;
  }
  clear() { this.q.length = 0; this.wipe = true; }
  stamp(x, z, r) { this.q.push(x, z, r, Math.random()); }
  update(R, dt) {
    const ac = R.autoClear; R.autoClear = false;
    if (this.wipe) { for (const t of [this.T, ...this.V]) { R.setRenderTarget(t); R.setClearColor(0, 0); R.clear(); } this.wipe = false; }
    while (this.q.length) { const n = Math.min(this.max, this.q.length / 4); this.a.array.set(this.q.splice(0, n * 4)); this.a.needsUpdate = true; this.g.instanceCount = n; R.setRenderTarget(this.T); R.render(this.sA, this.cam); }
    this.V.reverse(); this.grow.uniforms.p.value = this.V[1].texture; this.grow.uniforms.k.value = dt * 1.5; R.setRenderTarget(this.V[0]); R.render(this.sB, this.cam); U.uB.value = this.V[0].texture; R.setRenderTarget(null); R.autoClear = ac;
  }
}

// ------------------------------------------------------------ post
const VS = `varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
export class Post {
  constructor(r) {
    this.r = r; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const mat = (fs, u, add) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...(add ? { blending: THREE.AdditiveBlending, transparent: true } : {}) });
    this.down = mat(`varying vec2 vU; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c=min(texture2D(t,vU+o*px).rgb,vec3(12.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.95,2.2,l); } return c; }
      void main(){ vec3 c=s(vec2(0))*.25+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = mat(`varying vec2 vU; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=texture2D(t,vU).rgb*4.; for(int i=0;i<4;i++){ float a=float(i)*1.5708; c+=texture2D(t,vU+px*vec2(cos(a),sin(a))).rgb*2.+texture2D(t,vU+px*1.4*vec2(cos(a+.785),sin(a+.785))).rgb; } gl_FragColor=vec4(c/16.*.8,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } }, true);
    this.comp = mat(/* glsl */`varying vec2 vU; uniform sampler2D t,b; uniform float time,ca,hurt,flash,asp,grey,fade;
      vec3 film(vec3 x){ x*=.92; return clamp((x*(2.2*x+.12))/(x*(2.05*x+.62)+.1),0.,1.); }
      void main(){ vec2 d=vU-.5,o=d*dot(d,d)*ca; vec3 c=vec3(texture2D(t,vU+o).r,texture2D(t,vU).g,texture2D(t,vU-o).b); c+=texture2D(b,vU).rgb*.5; c*=1.+flash*1.1; c=film(c);
        float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.14-grey); c=mix(c,c*vec3(1.04,1.,.95),.6);
        float v=dot(d*vec2(min(asp,1.8)/1.5,1.),d*vec2(min(asp,1.8)/1.5,1.)); c*=1.-v*.42; c=mix(c,vec3(.75,.03,.08),hurt*smoothstep(.14,.75,v*1.6)*.85); c=pow(c,vec3(1./2.2)); gl_FragColor=vec4(c*fade,1.); }`,
      { t: { value: null }, b: { value: null }, time: { value: 0 }, ca: { value: 0 }, hurt: { value: 0 }, flash: { value: 0 }, asp: { value: 1.78 }, grey: { value: 0 }, fade: { value: 1 } });
  }
  size(w, h, msaa) {
    this.main?.dispose(); this.mips?.forEach((m) => m.dispose()); const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: msaa }); this.mips = [];
    for (let i = 0, a = w >> 1, b = h >> 1; i < 5; i++, a >>= 1, b >>= 1) this.mips.push(new THREE.WebGLRenderTarget(Math.max(2, a), Math.max(2, b), o)); this.comp.uniforms.asp.value = w / h;
  }
  pass(m, t, clear = true) { this.quad.material = m; this.r.setRenderTarget(t); if (clear && t) this.r.clear(); this.r.render(this.scene, this.cam); }
  render(scene, cam) {
    const r = this.r, D = this.down.uniforms, P = this.up.uniforms, M = this.mips; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); let src = this.main;
    r.shadowMap.autoUpdate = false; const ac = r.autoClear; r.autoClear = false;
    M.forEach((m, i) => { D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i === 0 ? 1 : 0; this.pass(this.down, m); src = m; });
    for (let i = M.length - 1; i > 0; i--) { P.t.value = M[i].texture; P.px.value.set(1 / M[i].width, 1 / M[i].height); this.pass(this.up, M[i - 1], false); }
    this.comp.uniforms.t.value = this.main.texture; this.comp.uniforms.b.value = M[0].texture; this.pass(this.comp, null); r.shadowMap.autoUpdate = true; r.autoClear = ac;
  }
}
