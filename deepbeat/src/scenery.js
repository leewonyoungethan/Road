import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as C from './core.js';
import { R, rng, clamp } from './core.js';
import { U, LAYERS } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UPY = V(0, 1, 0);
// ---- little modelling helpers --------------------------------------------
export function part(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], top = null, glow = 0 } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (typeof s === 'number') s = [s, s, s];
  g.applyMatrix4(new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(...s)));
  const n = g.attributes.position.count, c = new Float32Array(n * 3), a = new THREE.Color(color), b = top !== null ? new THREE.Color(top) : a, t = new THREE.Color(), gl = new Float32Array(n).fill(glow);
  g.computeBoundingBox(); const y0 = g.boundingBox.min.y, h = Math.max(1e-4, g.boundingBox.max.y - y0);
  for (let i = 0; i < n; i++) { t.copy(a).lerp(b, (g.attributes.position.getY(i) - y0) / h); c[i * 3] = t.r; c[i * 3 + 1] = t.g; c[i * 3 + 2] = t.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('glow', new THREE.BufferAttribute(gl, 1));
  return g;
}
export const merge = (a) => mergeGeometries(a, false);
const G = {
  ico: (r, d = 1) => new THREE.IcosahedronGeometry(r, d), cyl: (a, b, h, s = 8) => new THREE.CylinderGeometry(a, b, h, s), sph: (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b),
  box: (x, y, z) => new THREE.BoxGeometry(x, y, z), tor: (r, t, a = 8, b = 24) => new THREE.TorusGeometry(r, t, a, b), cone: (r, h, s = 8) => new THREE.ConeGeometry(r, h, s), cap: (r, h) => new THREE.CapsuleGeometry(r, h, 6, 14), oct: (r) => new THREE.OctahedronGeometry(r, 0),
};
export { G };
function smoothBall(r, d, lump, seed) { // puffy foliage ball with soft normals
  const g = G.ico(r, d), p = g.attributes.position, rn = rng(seed), o = [rn() * 9, rn() * 9, rn() * 9];
  for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i), k = 1 + C.noise(v.x / r * 1.6 + o[0], v.y / r * 1.6 + o[1], v.z / r * 1.6 + o[2]) * lump; v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); }
  const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
function rockGeo(r, seed, lump = 0.5) { const g = G.ico(r, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i); v.multiplyScalar(1 + C.noise(v.x / r + seed, v.y / r, v.z / r + seed * 2) * lump); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
function crystalGeo(r, h) { const a = G.cyl(r * 0.8, r, h * 0.72, 6).translate(0, h * 0.36, 0), b = G.cyl(0, r * 0.8, h * 0.28, 6).translate(0, h * 0.86, 0); return merge([a.toNonIndexed(), b.toNonIndexed()]); }

// vertex-coloured standard material with per-vertex glow and optional wind
export function paintMat({ rough = 0.75, metal = 0, wind = 0, flat = false, beat = 0, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, flatShading: flat, side });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.uTime; s.uniforms.uBeat = U.uBeat;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow; uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGlow=glow;${wind ? `
        #ifdef USE_INSTANCING
        vec3 ip=instanceMatrix[3].xyz; float ph=dot(ip,vec3(.31,.17,.23));
        transformed.x+=sin(uTime*1.6+ph+position.y)*position.y*position.y*${wind.toFixed(4)}; transformed.z+=cos(uTime*1.25+ph*1.7)*position.y*position.y*${(wind * .8).toFixed(4)};
        #endif` : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; uniform float uBeat;')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance+=vColor.rgb*vGlow*(1.+uBeat*${beat.toFixed(2)});`);
  };
  m.customProgramCacheKey = () => 'paint' + wind + '|' + beat;
  return m;
}

// ---- sky ------------------------------------------------------------------
export class Sky {
  constructor(scene) {
    this.u = { uUp: { value: V(0, 1, 0) }, uSun: { value: V(0, 1, 0) }, uAlt: { value: 0 }, uTex: U.uTex, uTime: U.uTime, uBeat: U.uBeat, uDark: { value: 0 }, uFogC: { value: new THREE.Color() } };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 vD; void main(){vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vD; uniform vec3 uUp,uSun; uniform float uAlt,uTime,uBeat,uDark; uniform vec3 uFogC; uniform sampler2D uTex;
      float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      vec3 stars(vec3 d,float s,float th){vec3 q=d*s,i=floor(q),f=fract(q)-.5;float h=h3(i);if(h<th)return vec3(0.);vec3 o=(vec3(h3(i+3.1),h3(i+7.7),h3(i+5.3))-.5)*.6;float m=smoothstep(.13,.0,length(f-o));float tw=.65+.35*sin(uTime*2.+h*900.);return mix(vec3(1.,.8,.65),vec3(.7,.85,1.),h3(i+9.))*m*tw*(h-th)/(1.-th)*3.;}
      vec4 globe(vec3 d,vec3 c,float rad,vec3 A,vec3 B,float ring){ // angular sphere with optional ring
        vec3 x=normalize(cross(c,vec3(.2,1.,.1))),y=cross(x,c); float z=dot(d,c); if(z<.2)return vec4(0.); vec2 p=vec2(dot(d,x),dot(d,y))/z/rad; float l=length(p); vec4 o=vec4(0.);
        float aa=.02; if(l<1.+aa){vec3 n=normalize(vec3(p,sqrt(max(0.,1.-l*l))));vec3 wn=n.x*x+n.y*y-n.z*c; float bands=texture2D(uTex,vec2(n.y*.35+n.x*.08,.3+n.x*.05)).b; float li=smoothstep(-.15,.9,dot(wn,uSun)); o=vec4(mix(A,B,smoothstep(.3,.7,bands))*(li*1.25+.05)+vec3(.3,.5,.8)*pow(1.-n.z,3.)*li,smoothstep(1.+aa,1.-aa,l));}
        if(ring>0.){vec2 q=vec2(p.x+p.y*.22,(p.y-p.x*.22)*3.4);float rr=length(q);float a=smoothstep(1.35,1.42,rr)*smoothstep(2.3,2.2,rr)*(.35+.65*texture2D(uTex,vec2(rr*.9,.2)).r);if(!(l<1.&&q.y>0.)){o=vec4(mix(o.rgb,vec3(1.,.86,.72)*.9,a*.8),max(o.a,a*.8));}}
        return o;}
      void main(){vec3 d=normalize(vD); float mu=dot(d,uUp),sh=dot(uUp,uSun),ms=max(dot(d,uSun),0.); float day=smoothstep(-.18,.22,sh),dusk=exp(-pow((sh-.02)*4.2,2.)); float atm=exp(-max(uAlt,0.)*.045);
        float hz=pow(1.-clamp(mu*.95+.05,0.,1.),2.6);
        vec3 dayc=mix(vec3(.05,.30,.80),vec3(.55,.88,1.),hz), nig=mix(vec3(.018,.03,.10),vec3(.07,.13,.30),hz), c=mix(nig,dayc,day);
        float side=.5+.5*dot(normalize(d-uUp*mu+1e-4),normalize(uSun-uUp*sh+1e-4)); c=mix(c,mix(vec3(.55,.30,.62),vec3(1.25,.56,.30),side)*mix(.5,1.15,hz),dusk*mix(.25,.9,hz)*(.35+.65*side));
        c*=atm; vec3 sp=vec3(.012,.014,.035); vec4 nb=texture2D(uTex,d.xy*.35+d.z*.2),nb2=texture2D(uTex,d.zy*.6-d.x*.3);
        float band=exp(-pow(dot(d,normalize(vec3(.4,.55,-.7)))*2.6,2.)); sp+=band*(vec3(.30,.10,.36)*nb.b*nb.b+vec3(.05,.20,.34)*nb2.b*nb.r)*.85;
        float vis=1.-day*atm*.96; c+=(sp+stars(d,70.,.965)+stars(d,150.,.975)*.6)*vis;
        vec4 g=globe(d,normalize(vec3(-.55,.42,.72)),.17,vec3(.95,.55,.40),vec3(.98,.82,.62),1.); c=mix(c,c*.35+g.rgb*mix(1.,.75,day*atm),g.a*mix(1.,.62,day*atm));
        g=globe(d,normalize(vec3(.75,.5,.35)),.05,vec3(.45,.62,.80),vec3(.72,.85,.92),0.); c=mix(c,c*.3+g.rgb,g.a*mix(1.,.6,day*atm));
        c+=vec3(1.,.86,.62)*(smoothstep(.9993,.9997,ms)*14.+pow(ms,700.)*2.2+pow(ms,24.)*.22*atm)*smoothstep(-.12,.02,mu+uAlt*.02);
        c=mix(c,vec3(.03,.03,.06),smoothstep(-.02,-.5,mu)*atm*.6);
        gl_FragColor=vec4(mix(c,uFogC,uDark),1.);}`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -10; scene.add(this.mesh);
    // glowing rim seen from space
    this.rim = new THREE.Mesh(new THREE.SphereGeometry(R + 17, 96, 64), new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: 'varying vec3 vN,vW; void main(){vN=normalize(position); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
      fragmentShader: `varying vec3 vN,vW; uniform vec3 uSun; uniform float uBeat,uAlt; void main(){vec3 v=normalize(vW-cameraPosition); float f=dot(vN,v); float a=pow(clamp(f*1.9,0.,1.),4.2); float l=smoothstep(-.5,.7,dot(vN,uSun)); gl_FragColor=vec4((vec3(.25,.72,1.)*l*1.15+vec3(1.,.35,.45)*(.05+.22*uBeat))*a*smoothstep(8.,40.,uAlt),1.);}`,
    }));
    scene.add(this.rim);
    // puffy clouds on slow orbits
    const rn = rng(5), puff = [];
    for (let i = 0; i < 7; i++) puff.push(part(smoothBall(1.1 + rn() * 1.3, 2, 0.25, i), 0xffffff, { p: [(i - 3) * 1.5 + rn(), rn() * 0.8, rn() * 2 - 1], s: [1, 0.72, 1], top: 0xffffff }));
    this.clouds = new THREE.InstancedMesh(merge(puff), new THREE.MeshStandardMaterial({ color: 0xd4dae4, roughness: 1, emissive: 0xb8cdf0, emissiveIntensity: 0.55, fog: false, envMapIntensity: 0 }), 46);
    this.cd = []; for (let i = 0; i < 46; i++) { const y = rn() * 2 - 1, a = rn() * 6.28, s = Math.sqrt(1 - y * y); this.cd.push({ v: V(s * Math.cos(a), y, s * Math.sin(a)), h: R + 17 + rn() * 7, s: 0.9 + rn() * 1.5, q: rn() * 6 }); }
    this.clouds.frustumCulled = false; scene.add(this.clouds);
  }
  update(t, eye, up, sun, alt, underground) {
    this.mesh.position.copy(eye); this.u.uUp.value.copy(up); this.u.uSun.value.copy(sun); this.u.uAlt.value = alt;
    this.rim.visible = alt > 8; this.clouds.visible = !underground;
    if (!underground) {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), ax = V(0.25, 1, 0.1).normalize(), p = V(), s = V();
      this.cd.forEach((c, i) => { p.copy(c.v).applyAxisAngle(ax, t * 0.006); q.setFromUnitVectors(UPY, p); q2.setFromAxisAngle(UPY, c.q); q.multiply(q2); s.setScalar(c.s); m.compose(p.clone().multiplyScalar(c.h), q, s); this.clouds.setMatrixAt(i, m); });
      this.clouds.instanceMatrix.needsUpdate = true;
    }
  }
}

// ---- decorations, grass and ore ------------------------------------------
const KINDS = [
  { n: 1700, far: 1, cast: 1, cols: [0xff9fb8, 0xffb7a0, 0xff86a6, 0xffe0c2, 0x8fe0c4] }, { n: 1700, far: 1, cast: 1, cols: [0x4fc39a, 0x3aa98f, 0x83d17c, 0x59c9b4] },
  { n: 5000, cols: [0xffffff, 0xffe36b, 0xff8fb1, 0xa9b8ff, 0xffa35c] }, { n: 900, cast: 1, cols: [0xffffff, 0xe6d2c2, 0xcbb9c9] }, { n: 1600, cast: 1, cols: [0x58ffd9, 0x6fb9ff, 0xff8ff0, 0xb8ff7a] },
  { n: 1600, cols: [0xd59bff, 0x8f9bff, 0xff8fe0, 0x8fe9ff] }, { n: 900, cols: [0xffffff] }, { n: 400, cols: [0xffffff] }, { n: 900, cols: [0x5fffcf, 0x7fd8ff, 0xc2ff8a] }, { n: 1800, far: 1, cols: [0x7fd98a, 0x58bf8c, 0xffb3a2] },
];
function decorGeos() {
  const rn = rng(11), g = [];
  const leaf = (r, p, s = [1, 0.85, 1]) => part(smoothBall(r, 1, 0.3, rn() * 99), 0xa8a0b4, { p, s, top: 0xffffff });
  g[0] = merge([part(G.cyl(0.1, 0.24, 2, 6), 0x6b4a3e, { p: [0, 0.9, 0] }), part(G.cyl(0.05, 0.1, 1.1, 5), 0x6b4a3e, { p: [0.35, 1.7, 0], r: [0, 0, -0.9] }), leaf(1.15, [0, 2.7, 0]), leaf(0.8, [0.95, 2.25, 0.2]), leaf(0.75, [-0.85, 2.3, 0.35]), leaf(0.7, [0.1, 2.3, -0.9]), leaf(0.6, [0.2, 3.5, 0.1])]);
  g[1] = merge([part(G.cyl(0.09, 0.18, 1.2, 6), 0x6a4b44, { p: [0, 0.5, 0] }), ...[0, 1, 2, 3].map(i => part(smoothBall(1, 1, 0.16, i + 40), 0x8a90a8, { p: [0, 1.25 + i * 0.78, 0], s: [1.05 - i * 0.22, 0.75 - i * 0.08, 1.05 - i * 0.22], top: 0xffffff }))]);
  g[2] = merge([part(G.cyl(0.012, 0.016, 0.34, 4), 0x3f8a4a, { p: [0, 0.17, 0] }), ...[0, 1, 2, 3, 4].map(i => part(G.sph(0.062, 5, 4), 0xffffff, { p: [Math.cos(i * 1.257) * 0.08, 0.35, Math.sin(i * 1.257) * 0.08], s: [1.25, 0.5, 1.25], glow: 0.25 })), part(G.sph(0.045, 6, 4), 0xffd24a, { p: [0, 0.37, 0], glow: 0.15 })]);
  g[3] = merge([part(rockGeo(0.55, 3), 0x8d7a78, { p: [0, 0.18, 0], s: [1.1, 0.8, 0.9], top: 0xd3bfae }), part(rockGeo(0.3, 8), 0x8d7a78, { p: [0.6, 0.08, 0.2], top: 0xcdb7a6 })]);
  const mush = (h, r, x, z, tl) => [part(G.cyl(r * 0.16, r * 0.24, h, 7), 0xd8fff2, { p: [x, h / 2, z], r: [0, 0, tl], glow: 0.18 }), part(new THREE.SphereGeometry(r, 14, 7, 0, 6.283, 0, 1.6), 0xd9fff5, { p: [x - tl * h * 0.5, h * 0.96, z], s: [1, 0.72, 1], top: 0xffffff, glow: 0.38 }), part(G.cyl(r * 0.96, r * 0.3, r * 0.14, 14), 0xffffff, { p: [x - tl * h * 0.5, h * 0.93, z], glow: 0.7 })];
  g[4] = merge([...mush(1.05, 0.5, 0, 0, 0.08), ...mush(0.55, 0.28, 0.45, 0.2, -0.2), ...mush(0.38, 0.2, -0.36, 0.28, 0.25)]);
  g[5] = merge([[0, 0, 1, 0.16, 0, 0], [0.18, 0.05, 0.68, 0.12, 0.25, -0.5], [-0.2, 0.02, 0.75, 0.12, -0.2, 0.5], [0.02, 0.2, 0.55, 0.1, 0.55, 0.05], [0, -0.2, 0.5, 0.1, -0.6, 0]].map(([x, z, h, r, a, b]) => part(crystalGeo(r, h), 0x7a6a98, { p: [x, -0.05, z], r: [a, 0, b], top: 0xffffff, glow: 0.26 })));
  g[6] = merge([0, 1, 2, 3].map(i => part(G.cyl(0.055, 0.012, 1.1 + i * 0.25, 5), 0x8a5a3c, { p: [Math.cos(i * 2) * 0.22, 0.5, Math.sin(i * 2) * 0.22], r: [0.25 * Math.sin(i * 3), 0, 0.25 * Math.cos(i * 2)], top: 0xe0a86c })).map(x => x.scale(1, 1, 1)));
  g[7] = merge([part(G.cyl(0.2, 0.62, 0.55, 9), 0x3a2a30, { p: [0, 0.2, 0], top: 0x6a4038 }), part(G.cyl(0.17, 0.17, 0.05, 9), 0xff8a2a, { p: [0, 0.47, 0], glow: 5 })]);
  g[8] = merge([0, 1, 2].map(i => [part(G.cyl(0.012, 0.012, 1.2 + i * 0.4, 4), 0x3f9a8a, { p: [Math.cos(i * 2.1) * 0.16, 0.6 + i * 0.2, Math.sin(i * 2.1) * 0.16] }), ...[0.35, 0.7, 1].map(t => part(G.sph(0.055 + t * 0.03, 6, 5), 0xffffff, { p: [Math.cos(i * 2.1) * 0.16, (1.2 + i * 0.4) * t, Math.sin(i * 2.1) * 0.16], glow: 1.6 }))]).flat());
  g[9] = merge([leaf(0.5, [0, 0.28, 0], [1.1, 0.8, 1]), leaf(0.34, [0.45, 0.2, 0.15]), leaf(0.3, [-0.35, 0.18, -0.22])]);
  return g;
}

export class Decor {
  constructor(scene, world) {
    this.world = world; this.items = KINDS.map(() => []); this.byChunk = new Map();
    const geos = decorGeos(), base = paintMat({ rough: 0.8, wind: 0.012, beat: 0.9 }), still = paintMat({ rough: 0.35, beat: 0.9 }), fl = paintMat({ wind: 0.25, rough: 0.8 });
    this.mesh = KINDS.map((k, i) => { const m = new THREE.InstancedMesh(geos[i], i === 2 ? fl : i === 3 || i === 5 || i === 7 ? still : base, k.n); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(k.n * 3), 3); m.count = 0; m.frustumCulled = false; m.castShadow = !!k.cast; m.receiveShadow = true; scene.add(m); return m; });
    // grass blades
    const b = [], ix = []; for (let k = 0; k < 4; k++) { const a = k * 0.9 + 0.3, w = 0.035, h = 0.24 + (k % 2) * 0.13, ox = Math.cos(k * 2.4) * 0.12, oz = Math.sin(k * 2.4) * 0.12, lx = Math.cos(a), lz = Math.sin(a), o = b.length / 3; b.push(ox - lx * w, 0, oz - lz * w, ox + lx * w, 0, oz + lz * w, ox - lx * w * 0.7 + lz * 0.05, h * 0.55, oz - lz * w * 0.7, ox + lx * w * 0.7 + lz * 0.05, h * 0.55, oz + lz * w * 0.7, ox + lz * 0.16, h, oz - lx * 0.16); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b), 3)); g.setIndex(ix);
    this.gn = 22000; this.ga = new THREE.InstancedBufferAttribute(new Float32Array(this.gn * 4), 4); g.setAttribute('ip', this.ga); g.instanceCount = 0;
    const gm = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    gm.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uTime: U.uTime, uEye: U.uEye, uTex: U.uTex, uBloomed: U.uBloomed });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ip; uniform float uTime; uniform vec3 uEye; varying float vH; varying vec3 vP;')
        .replace('#include <beginnormal_vertex>', 'vec3 gu=normalize(ip.xyz); vec3 objectNormal=gu;')
        .replace('#include <begin_vertex>', `vec3 gx=normalize(cross(gu,vec3(.3,.1,.95))),gz=cross(gx,gu); float ca=cos(ip.w*50.),sa=sin(ip.w*50.); float k=smoothstep(27.,16.,distance(ip.xyz,uEye))*(.45+ip.w*.6);
          vec3 q=position*k; q.xz=mat2(ca,-sa,sa,ca)*q.xz*1.7; float wv=sin(uTime*2.+dot(ip.xyz,vec3(.5,.3,.4)))*.35+sin(uTime*5.+ip.w*40.)*.1; q.x+=wv*q.y*q.y*2.; vec3 transformed=ip.xyz+gx*q.x+gu*(q.y-.04)+gz*q.z; vH=position.y*3.; vP=ip.xyz;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; varying vec3 vP; uniform sampler2D uTex; uniform float uBloomed;')
        .replace('#include <color_fragment>', 'vec4 gt=texture2D(uTex,vP.xz*.035); diffuseColor.rgb=mix(vec3(.08,.30,.10),mix(vec3(.42,.72,.20),vec3(.22,.66,.44),smoothstep(.4,.7,gt.b)),clamp(vH,0.,1.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.5,.6),uBloomed*smoothstep(.5,.7,gt.r)*vH*.6);')
        .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
    };
    this.grass = new THREE.Mesh(g, gm); this.grass.frustumCulled = false; this.grass.receiveShadow = true; scene.add(this.grass);
    this.last = V(1e9, 0, 0); this.ver = -1; this.mode = -1; this.gv = -1; this.density = 1;
  }
  reset() { this.items = KINDS.map(() => []); this.byChunk.clear(); this.ver = -1; this.last.set(1e9, 0, 0); }
  sync() { // pull new chunks in
    const W = this.world; if (this.ver === W.decorVersion) return false; this.ver = W.decorVersion;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), n = V(), s = V(), c = new THREE.Color();
    for (const [i, d] of W.decor) {
      if (this.byChunk.has(i)) continue; const list = []; this.byChunk.set(i, list);
      for (let k = 0; k < d.length; k += 8) {
        const kind = d[k + 6], h = C.hash(d[k] * 100, d[k + 1] * 100, d[k + 2] * 100, 3);
        n.set(d[k + 3], d[k + 4], d[k + 5]); if (kind < 3 || kind === 9) n.set(d[k], d[k + 1], d[k + 2]).normalize();
        q.setFromUnitVectors(UPY, n); q2.setFromAxisAngle(UPY, h * 6.28); q.multiply(q2); const sc = d[k + 7] * (kind === 0 ? 1.15 : kind === 1 ? 1.3 : kind === 2 ? 1.5 : kind === 4 ? 1 + h * 0.9 : kind === 5 ? 0.8 + h * 1.1 : 1); s.setScalar(sc);
        m.compose(V(d[k], d[k + 1], d[k + 2]), q, s); const cols = KINDS[kind].cols; c.set(cols[(h * 977 | 0) % cols.length]);
        const it = { x: d[k], y: d[k + 1], z: d[k + 2], m: m.toArray(), c: [c.r, c.g, c.b], k: kind, dead: false, s: sc }; list.push(it); this.items[kind].push(it);
      }
    }
    return true;
  }
  hit(p, rad, cb) { // digging uproots things
    for (let k = 0; k < KINDS.length; k++) { const a = this.items[k]; for (let i = a.length - 1; i >= 0; i--) { const t = a[i], dx = t.x - p.x; if (dx > rad + 0.6 || dx < -rad - 0.6) continue; if (dx * dx + (t.y - p.y) ** 2 + (t.z - p.z) ** 2 < (rad + 0.25) ** 2) { a[i] = a[a.length - 1]; a.pop(); this.force = true; cb && cb(t); } } }
  }
  update(p, alt) {
    const fresh = this.sync(), mode = alt > 22 ? 1 : 0;
    if (!fresh && !this.force && mode === this.mode && this.last.distanceToSquared(p) < 9) return;
    this.force = false; this.mode = mode; this.last.copy(p); const r = Math.hypot(p.x, p.y, p.z), deep = R - r;
    KINDS.forEach((k, i) => {
      const M = this.mesh[i], a = this.items[i], mat = M.instanceMatrix.array, col = M.instanceColor.array; let n = 0;
      const surf = i < 3 || i === 9, lim = surf ? (deep > 16 ? 0 : mode && k.far ? 1e9 : i === 2 ? 30 * 30 : 62 * 62) : mode ? 0 : 42 * 42;
      if (lim) for (let j = 0; j < a.length && n < k.n; j++) { const t = a[j], d = (t.x - p.x) ** 2 + (t.y - p.y) ** 2 + (t.z - p.z) ** 2; if (d > lim) continue; mat.set(t.m, n * 16); col.set(t.c, n * 3); n++; }
      M.count = n; M.visible = n > 0; M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true;
    });
    // grass from the live mesh, so dug ground is bare
    let n = 0; const ga = this.ga.array, W = this.world;
    if (deep < 8 && alt < 30 && this.density > 0) {
      const cs = []; for (const o of W.group.children) { const d = W.d2(o.userData.i, p); if (d < 32 * 32 && W.crad[o.userData.i] > R - 14) cs.push([d, o]); } cs.sort((a, b) => a[0] - b[0]);
      for (const [, o] of cs) {
        const P = o.geometry.attributes.position.array, D = o.geometry.attributes.dep.array, NO = o.geometry.attributes.nao.array, ox = o.position.x, oy = o.position.y, oz = o.position.z;
        for (let i = 0; i < D.length && n < this.gn; i++) {
          if (D[i] > 0.35) continue; const x = ox + P[i * 3], y = oy + P[i * 3 + 1], z = oz + P[i * 3 + 2]; if ((x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2 > 27 * 27) continue;
          const l = Math.hypot(x, y, z); if ((NO[i * 4] * x + NO[i * 4 + 1] * y + NO[i * 4 + 2] * z) / l < 127 * 0.78 || l < C.LAKE_LEVEL + 0.35) continue;
          const cnt = 5 * this.density;
          for (let k = 0; k < cnt && n < this.gn; k++) { const h1 = C.hash(x * 91, y * 77, z * 83, k), h2 = C.hash(z * 91, x * 77, y * 83, k + 9), h3 = C.hash(y * 91, z * 77, x * 83, k + 5); const o4 = n * 4; ga[o4] = x + (h1 - 0.5) * 0.62; ga[o4 + 1] = y + (h3 - 0.5) * 0.1; ga[o4 + 2] = z + (h2 - 0.5) * 0.62; ga[o4 + 3] = h1; n++; }
        }
      }
    }
    this.grass.geometry.instanceCount = n; this.grass.visible = n > 0; this.ga.needsUpdate = true;
  }
}

export function oreGeos() {
  const nug = merge([part(rockGeo(0.62, 1, 0.55), 0x9a8f9a, { top: 0xffffff }), part(rockGeo(0.4, 5, 0.5), 0x9a8f9a, { p: [0.5, 0.25, 0.2], top: 0xffffff }), part(rockGeo(0.36, 9, 0.5), 0x9a8f9a, { p: [-0.35, 0.4, -0.3], top: 0xffffff })]);
  const dirs = [[0, 0], [0.7, 0.3], [-0.6, 0.5], [0.3, -0.8], [-0.5, -0.5], [1.5, -0.2], [-1.4, 0.1]];
  const gem = merge(dirs.map(([a, b], i) => part(crystalGeo(0.27 - i * 0.018, 1.25 - i * 0.09), 0x77708c, { r: [a, i, b], p: [0, -0.15, 0], top: 0xffffff })));
  const amb = merge([part(G.ico(0.6, 1), 0xb8a8a0, { s: [1, 0.85, 1], top: 0xffffff }), part(G.ico(0.35, 1), 0xb8a8a0, { p: [0.55, -0.1, 0.25], top: 0xffffff }), part(G.ico(0.3, 1), 0xb8a8a0, { p: [-0.5, 0.2, 0.3], top: 0xffffff })]);
  const pri = merge([part(G.oct(0.85), 0xffffff, { s: [0.8, 1.15, 0.8], glow: 0.6 }), part(G.oct(0.4), 0xffffff, { p: [0.75, -0.2, 0], r: [0, 0, 0.6], glow: 0.6 }), part(G.oct(0.34), 0xffffff, { p: [-0.55, 0.3, 0.45], r: [0.4, 0, 0], glow: 0.6 })]);
  const geo = merge([part(rockGeo(0.95, 12, 0.35), 0x6d5c66, { top: 0xa890a0 }), ...[0, 1, 2, 3, 4, 5].map(i => part(crystalGeo(0.14, 0.6), 0xb06bff, { p: [Math.cos(i) * 0.5, 0.55, Math.sin(i) * 0.5], r: [Math.sin(i) * 0.7, 0, -Math.cos(i) * 0.7], top: 0xffd0ff, glow: 1.2 }))]);
  const boom = merge([part(G.sph(0.66, 14, 10), 0xd8254a, { top: 0xff7a5a, glow: 0.5 }), ...Array.from({ length: 9 }, (_, i) => { const y = 1 - (i + 0.5) / 4.5, a = i * 2.4, s = Math.sqrt(1 - y * y); return part(G.cone(0.12, 0.4, 6), 0xffd060, { p: [Math.cos(a) * s * 0.75, y * 0.75, Math.sin(a) * s * 0.75], r: [Math.acos(y) * Math.sin(a), 0, -Math.acos(y) * Math.cos(a)], glow: 1 }); })]);
  const cell = merge([part(G.cap(0.3, 0.55), 0x50ffb0, { glow: 1.6 }), part(G.tor(0.34, 0.07, 6, 16), 0xe8f0ff, { p: [0, 0.3, 0], r: [1.57, 0, 0] }), part(G.tor(0.34, 0.07, 6, 16), 0xe8f0ff, { p: [0, -0.3, 0], r: [1.57, 0, 0] })]);
  return { nug, gem, amb, pri, geo, boom, cell };
}
const SHAPE = ['nug', 'gem', 'nug', 'amb', 'nug', 'gem', 'nug', 'gem', 'gem', 'amb', 'nug', 'gem', 'pri', 'geo', 'boom', 'cell'];
export const oreColor = (t) => t < 12 ? C.ORES[t].c : 0xffffff;
export const oreShape = (t) => SHAPE[t];

export function oreMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.35, flatShading: true, envMapIntensity: 1.6 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.uTime; s.uniforms.uBeat = U.uBeat; s.uniforms.uFever = U.uFever;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow; varying vec3 vIp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow=glow; vIp=vec3(0.);\n#ifdef USE_INSTANCING\nvIp=instanceMatrix[3].xyz;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; varying vec3 vIp; uniform float uTime,uBeat,uFever;')
      .replace('#include <emissivemap_fragment>', `float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.); float gl2=.5+.5*sin(uTime*3.+dot(vIp,vec3(1.3,2.1,.7))+dot(normal,vec3(9.,5.,7.))); totalEmissiveRadiance+=vColor.rgb*(.30+vGlow+.35*uBeat+fr*.9+pow(gl2,8.)*.8);`);
  };
  return m;
}
const CAP = 900;
// Ore embedded in the rock: streamed around the player, with a see-through pulse pass.
export class Ores {
  constructor(scene, world) {
    this.world = world; this.scene = scene; this.active = new Map(); this.gone = new Set(); this.last = V(1e9, 0, 0); this.luck = 1;
    this.geos = oreGeos(); this.mat = oreMaterial();
    this.xmat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, blending: THREE.AdditiveBlending, uniforms: { uWaveR: U.uWaveR, uWaveA: U.uWaveA, uEye: U.uEye, uScan: U.uScan, uFever: U.uFever },
      vertexShader: `uniform float uWaveR,uWaveA,uScan,uFever; uniform vec3 uEye; attribute vec3 color; varying vec3 vC; varying vec3 vN2,vV;
        void main(){vec4 w=instanceMatrix*vec4(position,1.); vec3 ip=instanceMatrix[3].xyz; float t=(uWaveR-length(ip))/42.; float a=step(0.,t)*exp(-t*2.3)*uWaveA; float dd=distance(ip,uEye); float sc=max(uScan,uFever*26.); a=max(a,uFever*.55)*smoothstep(sc,sc*.7,dd);
          #ifdef USE_INSTANCING_COLOR
          vC=instanceColor*a*mix(vec3(1.),color*1.25+.08,step(2.99,instanceColor.r+instanceColor.g+instanceColor.b)); 
          #else
          vC=vec3(a);
          #endif
          vec4 mv=viewMatrix*w; vN2=normalize(mat3(viewMatrix)*mat3(instanceMatrix)*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv;}`,
      fragmentShader: 'varying vec3 vC,vN2,vV; void main(){float f=.22+.9*pow(1.-abs(dot(normalize(vN2),vV)),1.5); gl_FragColor=vec4(vC*f*1.5,1.);}',
    });
    this.sets = {};
    for (const k of Object.keys(this.geos)) {
      const a = new THREE.InstancedMesh(this.geos[k], this.mat, CAP); a.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3); a.count = 0; a.frustumCulled = false;
      const b = new THREE.InstancedMesh(this.geos[k], this.xmat, CAP); b.instanceMatrix = a.instanceMatrix; b.instanceColor = a.instanceColor; b.count = 0; b.frustumCulled = false; b.renderOrder = 5;
      scene.add(a, b); this.sets[k] = { a, b };
    }
  }
  reset(seed, gone) { this.seed = seed; this.active.clear(); this.gone = gone || new Set(); this.last.set(1e9, 0, 0); this.dirtyI = true; }
  stream(p) {
    if (this.last.distanceToSquared(p) > 4) {
      this.last.copy(p); const rad = 27, r2 = rad * rad, a = C.nodeCell(p.x - rad), b = C.nodeCell(p.x + rad), c = C.nodeCell(p.y - rad), d = C.nodeCell(p.y + rad), e = C.nodeCell(p.z - rad), f = C.nodeCell(p.z + rad);
      for (const [k, n] of this.active) if ((n.x - p.x) ** 2 + (n.y - p.y) ** 2 + (n.z - p.z) ** 2 > r2 * 1.3) this.active.delete(k);
      for (let z = e; z <= f; z++) for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) {
        const key = x + y * 64 + z * 4096; if (this.active.has(key) || this.gone.has(key)) continue;
        const n = C.nodeAt(x, y, z, this.seed, this.luck); if (!n || (n.x - p.x) ** 2 + (n.y - p.y) ** 2 + (n.z - p.z) ** 2 > r2) continue;
        if (this.world.sample(n.x, n.y, n.z) < -0.15 || this.world.rooms.some(o => Math.hypot(o.x - n.x, o.y - n.y, o.z - n.z) < o.r)) { this.gone.add(key); continue; }
        n.hp = n.hp0 = [1, 1.3, 1.6, 1.9, 2.2, 2.6][n.layer] * (n.type === 13 ? 2.2 : n.type === 12 ? 1.6 : 1); n.shake = 0; this.active.set(key, n);
      }
      this.dirtyI = true;
    }
    if (this.dirtyI) this.rebuild();
  }
  remove(n) { this.active.delete(n.key); this.gone.add(n.key); this.dirtyI = true; }
  rebuild() {
    this.dirtyI = false; const cnt = {}; for (const k in this.sets) cnt[k] = 0;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), s = V();
    for (const n of this.active.values()) {
      const k = SHAPE[n.type], S = this.sets[k], i = cnt[k]; if (i >= CAP) continue; cnt[k]++;
      q.setFromUnitVectors(UPY, V(n.x, n.y, n.z).normalize()); q.multiply(new THREE.Quaternion().setFromEuler(e.set(Math.sin(n.rot) * 0.6, n.rot, Math.cos(n.rot * 1.3) * 0.6)));
      s.setScalar(n.size * (n.type === 13 ? 1.5 : n.type === 12 ? 1.15 : 1.25) * (1 + n.shake * 0.18)); m.compose(V(n.x, n.y, n.z), q, s); S.a.setMatrixAt(i, m);
      if (n.type === 12) c.setHSL((n.rot * 0.1) % 1, 0.85, 0.72); else c.set(oreColor(n.type)); if (n.shake > 0) c.lerp(new THREE.Color(1, 1, 1), n.shake * 0.7); S.a.setColorAt(i, c);
    }
    for (const k in this.sets) { const S = this.sets[k]; S.a.count = S.b.count = cnt[k]; S.a.visible = S.b.visible = cnt[k] > 0; S.a.instanceMatrix.needsUpdate = true; S.a.instanceColor.needsUpdate = true; }
  }
  near(p, rad, out) { out.length = 0; for (const n of this.active.values()) { const q = rad + n.size * 0.8; if ((n.x - p.x) ** 2 + (n.y - p.y) ** 2 + (n.z - p.z) ** 2 < q * q) out.push(n); } return out; }
}

// ---- base camp -------------------------------------------------------------
export function placeOn(obj, x, z, yaw = 0, lift = 0) { // tangent-plane metres from the pole
  const d = V(x, R, z).normalize(), h = C.heightAt(d.x, d.y, d.z) + lift; obj.position.copy(d).multiplyScalar(h);
  obj.quaternion.setFromUnitVectors(UPY, d).multiply(new THREE.Quaternion().setFromAxisAngle(UPY, yaw)); return obj;
}
export const CAMP = { shop: [5.6, 5.2], hopper: [-5.4, 5.4], pad: [0, -2.6], house: [0.5, -7.2], flag: [0, 12.5], spawn: [0, 3.5] };
export function buildCamp(scene) {
  const g = new THREE.Group(); scene.add(g); const mat = paintMat({ rough: 0.55, beat: 0.25 }), M = (geo) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; };
  const cream = 0xfff1dc, coral = 0xff6f61, teal = 0x2ec4b6, navy = 0x2b3a67, gold = 0xffc145, wood = 0xb8794e;
  // rocket house
  const leg = [0, 1, 2].map(i => part(G.cyl(0.09, 0.13, 1.5, 7), navy, { p: [Math.cos(i * 2.094) * 1.75, 0.45, Math.sin(i * 2.094) * 1.75], r: [Math.sin(i * 2.094) * 0.5, 0, -Math.cos(i * 2.094) * 0.5] }));
  const prof = [[0.01, 0.55], [1.15, 0.6], [1.6, 1.1], [1.72, 1.9], [1.6, 2.9], [1.25, 3.8], [0.72, 4.6], [0.28, 5.05], [0.01, 5.2]].map(a => new THREE.Vector2(...a));
  const nose = [[1.32, 3.66], [1.25, 3.86], [0.74, 4.66], [0.3, 5.12], [0.01, 5.3]].map(a => new THREE.Vector2(...a));
  const house = M(merge([...leg, part(new THREE.LatheGeometry(prof, 28), cream), part(new THREE.LatheGeometry(nose, 28), coral), part(G.tor(1.7, 0.09, 8, 32), coral, { p: [0, 1.55, 0], r: [1.57, 0, 0] }), part(G.sph(0.14), gold, { p: [0, 5.45, 0], glow: 1.5 }),
    ...[0, 1, 2].map(i => part(G.box(0.14, 1.5, 1.1), coral, { p: [Math.cos(i * 2.094 + 1) * 1.95, 1.3, Math.sin(i * 2.094 + 1) * 1.95], r: [0, -(i * 2.094 + 1) + 1.57, 0] })),
    part(G.tor(0.46, 0.09, 8, 24), navy, { p: [0, 2.75, 1.56], r: [-0.12, 0, 0] }), part(G.sph(0.42), 0xffd98a, { p: [0, 2.75, 1.48], s: [1, 1, 0.3], glow: 1.6 }),
    part(G.box(0.95, 1.35, 0.16), wood, { p: [0, 1.35, 1.66] }), part(G.sph(0.06), gold, { p: [0.33, 1.3, 1.78] }), ...[0, 1, 2].map(i => part(G.box(1.1, 0.14, 0.34), 0xd8a070, { p: [0, 0.62 - i * 0.24, 1.9 + i * 0.3] }))]));
  // workshop stall with striped awning
  const stripes = []; for (let i = 0; i < 8; i++) stripes.push(part(G.box(0.44, 0.07, 1.9), i % 2 ? cream : teal, { p: [-1.54 + i * 0.44, 2.55, 0.25], r: [0.3, 0, 0] }), part(G.sph(0.22, 8, 6), i % 2 ? cream : teal, { p: [-1.54 + i * 0.44, 2.24, 1.14], s: [1, 0.9, 0.25] }));
  const stall = M(merge([...stripes, ...[-1.6, 1.6].flatMap(x => [part(G.cyl(0.07, 0.07, 2.6, 7), wood, { p: [x, 1.25, 0.9] }), part(G.cyl(0.07, 0.07, 2.9, 7), wood, { p: [x, 1.4, -0.6] })]), part(G.box(3.4, 0.14, 0.9), 0xd99a62, { p: [0, 1, 0.65] }), part(G.box(3.2, 0.95, 0.7), wood, { p: [0, 0.48, 0.65] }), part(G.box(0.8, 0.5, 0.06), gold, { p: [0, 0.55, 1.02] }),
    part(G.cyl(0.16, 0.16, 0.3, 10), coral, { p: [-1.1, 1.22, 0.6] }), part(G.cone(0.2, 0.55, 10), 0xcfd8e6, { p: [1.05, 1.24, 0.6], r: [0, 0, 1.2] }), part(G.tor(0.16, 0.05, 6, 12), navy, { p: [0.55, 1.12, 0.75], r: [1.57, 0, 0] })]));
  // Moru the mole, shopkeeper
  const mole = new THREE.Group(), fur = 0x8a6a78;
  const body = M(merge([part(G.sph(0.5), fur, { p: [0, 0.5, 0], s: [1, 1.15, 0.9], top: 0xa88796 }), part(G.sph(0.34), 0xe9cdbb, { p: [0, 0.42, 0.22], s: [1, 1.1, 0.7] }), part(G.sph(0.4), fur, { p: [0, 1.15, 0.05], top: 0xb394a3 }), part(G.sph(0.2), 0xe9cdbb, { p: [0, 1.06, 0.36], s: [1.1, 0.8, 1] }), part(G.sph(0.085), 0xff7f9a, { p: [0, 1.12, 0.57], glow: 0.2 }),
    part(G.sph(0.055), 0x1a1420, { p: [-0.15, 1.24, 0.38] }), part(G.sph(0.055), 0x1a1420, { p: [0.15, 1.24, 0.38] }), part(G.sph(0.018), 0xffffff, { p: [-0.135, 1.262, 0.432], glow: 1 }), part(G.sph(0.018), 0xffffff, { p: [0.165, 1.262, 0.432], glow: 1 }),
    part(new THREE.SphereGeometry(0.43, 18, 8, 0, 6.3, 0, 1.4), gold, { p: [0, 1.22, 0.02] }), part(G.cyl(0.52, 0.52, 0.04, 20), gold, { p: [0, 1.29, 0.08] }), part(G.sph(0.1), 0xfff2b0, { p: [0, 1.48, 0.4], glow: 2.5 }), part(G.cyl(0.12, 0.13, 0.1, 10), navy, { p: [0, 1.47, 0.34], r: [1.2, 0, 0] })]));
  const arm = (x) => { const a = M(merge([part(G.cap(0.1, 0.3), fur, { p: [0, -0.18, 0] }), part(G.sph(0.13), 0xffb9a8, { p: [0, -0.42, 0.05], s: [1.2, 0.8, 1] })])); a.position.set(x, 0.85, 0.1); return a; };
  const aL = arm(-0.5), aR = arm(0.5); mole.add(body, aL, aR); mole.position.set(0, 0.35, -0.25); stall.add(mole);
  // hopper that eats ore
  const fun = [[0.34, 1.15], [0.42, 1.3], [1.25, 2.2], [1.35, 2.3], [1.28, 2.34], [0.3, 1.34]].map(a => new THREE.Vector2(...a));
  const hopper = M(merge([part(new THREE.LatheGeometry(fun, 24), gold), part(G.cyl(0.85, 1.05, 1.2, 20), teal, { p: [0, 0.6, 0] }), part(G.tor(0.95, 0.08, 8, 28), cream, { p: [0, 0.95, 0], r: [1.57, 0, 0] }), part(G.sph(0.24), 0x8affd0, { p: [0, 0.62, 0.86], s: [1, 1, 0.5], glow: 1.8 }), part(G.tor(0.27, 0.06, 8, 20), navy, { p: [0, 0.62, 0.9] }), part(G.cyl(0.14, 0.14, 0.9, 8), navy, { p: [1.1, 0.5, 0], r: [0, 0, 1.1] }), part(G.box(0.9, 0.55, 0.9), coral, { p: [1.75, 0.28, 0] })]));
  // warp pad
  const pad = M(merge([part(G.cyl(1.2, 1.35, 0.18, 28), navy, { p: [0, 0.09, 0] }), part(G.tor(1.05, 0.07, 8, 32), 0x7ff0ff, { p: [0, 0.2, 0], r: [1.57, 0, 0], glow: 1.6 }), ...[0, 1, 2].map(i => part(G.cap(0.07, 0.8), cream, { p: [Math.cos(i * 2.094) * 1.2, 0.5, Math.sin(i * 2.094) * 1.2] })), ...[0, 1, 2].map(i => part(G.sph(0.11), 0x7ff0ff, { p: [Math.cos(i * 2.094) * 1.2, 1.05, Math.sin(i * 2.094) * 1.2], glow: 2 }))]));
  const swirl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.6, 32, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uOn: { value: 0 } }, vertexShader: 'varying vec2 vUv2; void main(){vUv2=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vUv2; uniform float uTime,uOn; void main(){float s=sin(vUv2.x*25.+vUv2.y*9.-uTime*4.)*.5+.5; gl_FragColor=vec4(vec3(.3,.9,1.)*s*pow(1.-vUv2.y,1.6)*uOn*.8,1.);}' })); swirl.position.y = 1.5; pad.add(swirl);
  // dig-here flag
  const flag = M(merge([part(G.cyl(0.035, 0.035, 1.9, 6), cream, { p: [0, 0.95, 0] }), part(G.sph(0.08), gold, { p: [0, 1.93, 0] }), part(G.cone(0.3, 0.8, 3), coral, { p: [0.4, 1.62, 0], r: [0, 0, -1.57], s: [1, 1, 0.12] })]));
  // string lights and lamps
  const bits = []; const posts = [[-3.4, 8.2], [3.4, 8.2], [7.6, 1.5], [-7.4, 1.5]];
  placeOn(house, ...CAMP.house, 0, -0.1); placeOn(stall, ...CAMP.shop, Math.PI + 0.9, -0.03); placeOn(hopper, ...CAMP.hopper, Math.PI - 0.9, -0.03); placeOn(pad, ...CAMP.pad); placeOn(flag, ...CAMP.flag); g.add(house, stall, hopper, pad, flag);
  const postG = merge([part(G.cyl(0.05, 0.08, 3.9, 7), navy, { p: [0, 1.95, 0] }), part(G.sph(0.17), 0xffe3a0, { p: [0, 3.98, 0], glow: 1.6 }), part(G.cone(0.26, 0.18, 10), coral, { p: [0, 4.16, 0] })]);
  const tops = posts.map(([x, z]) => { const m = M(postG); placeOn(m, x, z); g.add(m); m.updateMatrixWorld(); return m.localToWorld(V(0, 3.82, 0)); });
  for (const [a, b] of [[0, 3], [1, 2], [3, 2]]) for (let i = 1; i < 12; i++) { const t = i / 12, p = tops[a].clone().lerp(tops[b], t); const u = p.clone().normalize(); p.addScaledVector(u, -Math.sin(t * Math.PI) * 0.55); bits.push(part(G.sph(0.055, 8, 6), [0xffc25a, 0xff7a90, 0x6ae0cc][i % 3], { p: p.toArray(), glow: 1.1 })); }
  g.add(M(merge(bits)));
  // lake surface
  const lk = V(C.LAKE.x, C.LAKE.y, C.LAKE.z).normalize(), lg = new THREE.SphereGeometry(C.LAKE_LEVEL, 48, 16, 0, 6.2832, 0, 11.6 / R);
  const lake = new THREE.Mesh(lg, new THREE.ShaderMaterial({
    transparent: true, uniforms: { uTime: U.uTime, uTex: U.uTex, uSun: { value: V(0, 1, 0) }, uBeat: U.uBeat }, vertexShader: 'varying vec3 vW,vN; void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vW,vN; uniform sampler2D uTex; uniform float uTime,uBeat; uniform vec3 uSun; void main(){vec2 p=vW.xz; float a=texture2D(uTex,p*.07+uTime*.012).b,b=texture2D(uTex,p*.11-uTime*.016).b; vec3 n=normalize(vN+vec3(a-.5,0.,b-.5)*.32); vec3 v=normalize(cameraPosition-vW); float f=pow(1.-max(dot(n,v),0.),3.); float day=smoothstep(-.15,.25,dot(vN,uSun)); vec3 c=mix(vec3(.02,.30,.36),vec3(.10,.62,.62),a); c=mix(c,vec3(.62,.86,.95),f*.85)*(.12+.9*day); c+=vec3(1.,.9,.7)*pow(max(dot(reflect(-v,n),uSun),0.),140.)*2.; c+=vec3(.5,.9,1.)*smoothstep(.64,.7,a*.6+b*.5)*.25*(.2+day); gl_FragColor=vec4(c,.86+f*.12);}` }));
  lake.quaternion.setFromUnitVectors(UPY, lk); g.add(lake);
  return { group: g, house, stall, mole, arms: [aL, aR], hopper, pad, swirl, flag, lake };
}

// ---- rooms: chests and pulse shrines ---------------------------------------
export function buildChest() {
  const mat = paintMat({ rough: 0.4, metal: 0.25, beat: 1 }), g = new THREE.Group(), gold = 0xffc94a, wood = 0x7a3f5c;
  const box = new THREE.Mesh(merge([part(G.box(1.2, 0.6, 0.8), wood, { p: [0, 0.32, 0], top: 0xa85a78 }), ...[-0.5, 0, 0.5].map(x => part(G.box(0.12, 0.64, 0.86), gold, { p: [x, 0.32, 0] })), part(G.box(1.26, 0.1, 0.86), gold, { p: [0, 0.06, 0] }), part(G.box(1.1, 0.05, 0.7), 0xfff0a0, { p: [0, 0.61, 0], glow: 3 })]), mat);
  const lid = new THREE.Mesh(merge([part(G.cyl(0.42, 0.42, 1.2, 14).rotateZ(1.5708), wood, { p: [0, 0, 0.4], s: [1, 0.8, 1], top: 0xc26f8c }), ...[-0.5, 0, 0.5].map(x => part(G.cyl(0.45, 0.45, 0.12, 14).rotateZ(1.5708), gold, { p: [x, 0, 0.4], s: [1, 0.82, 1] })), part(G.sph(0.13), 0x8affe0, { p: [0, 0, 0.84], glow: 2 })]), mat);
  lid.position.set(0, 0.64, -0.4); g.add(box, lid); g.userData.lid = lid; return g;
}
export function heartShape(s = 1, depth = 0.35) { const h = new THREE.Shape(); h.moveTo(0, -0.9); h.bezierCurveTo(-1.5, 0.1, -0.95, 1.15, 0, 0.45); h.bezierCurveTo(0.95, 1.15, 1.5, 0.1, 0, -0.9); const g = new THREE.ExtrudeGeometry(h, { depth, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.14, bevelSegments: 4, curveSegments: 12 }); g.translate(0, 0, -depth / 2); g.scale(s, s, s); return g; }
export function buildShrine(layer) {
  const g = new THREE.Group(), L = LAYERS[layer], gc = L.glow, mat = paintMat({ rough: 0.6, beat: 1.2 });
  const st = 0x4a4058, tp = 0x8a7c98; const a = [part(G.cyl(1.7, 2.1, 0.35, 12), st, { p: [0, 0.17, 0], top: tp }), part(G.cyl(1.1, 1.3, 0.35, 12), st, { p: [0, 0.5, 0], top: tp }), part(G.tor(1.45, 0.06, 6, 36), gc, { p: [0, 0.37, 0], r: [1.57, 0, 0], glow: 1.4 })];
  for (let i = 0; i < 6; i++) { const an = i * 1.0472; a.push(part(G.cyl(0.16, 0.24, 1.5 + (i % 2) * 0.5, 6), st, { p: [Math.cos(an) * 3.1, 0.7, Math.sin(an) * 3.1], r: [Math.sin(an) * 0.12, 0, -Math.cos(an) * 0.12], top: tp })); }
  const base = new THREE.Mesh(merge(a), mat); base.receiveShadow = true; g.add(base);
  const lamps = []; for (let i = 0; i < 6; i++) { const an = i * 1.0472, m = new THREE.Mesh(G.oct(0.24), new THREE.MeshStandardMaterial({ color: gc, emissive: gc, emissiveIntensity: 0.25, roughness: 0.3, flatShading: true })); m.position.set(Math.cos(an) * 3.1, 1.95 + (i % 2) * 0.5, Math.sin(an) * 3.1); g.add(m); lamps.push(m); }
  const heart = new THREE.Mesh(heartShape(0.62), new THREE.MeshStandardMaterial({ color: gc, emissive: gc, emissiveIntensity: 0.5, roughness: 0.15, metalness: 0.1 })); heart.position.y = 1.75; g.add(heart);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.9, 9, 20, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(gc) }, o: { value: 0 }, uBeat: U.uBeat }, vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v; uniform vec3 c; uniform float o,uBeat; void main(){gl_FragColor=vec4(c*pow(1.-v.y,1.5)*o*(.35+.5*uBeat),1.);}' })); beam.position.y = 4.9; g.add(beam);
  g.userData = { heart, lamps, beam, color: gc }; return g;
}
