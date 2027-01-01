// Shared uniforms, GLSL and the two batches (beams, lit geometry) everything is drawn with.
import * as THREE from 'three';

export const LM = { w: 76, h: 54 };     // world area covered by the light map
export const U = {
  uTime: { value: 0 },
  uLight: { value: null },
  uLM: { value: new THREE.Vector2(LM.w, LM.h) },
  uSky: { value: new THREE.Color() },
  uGround: { value: new THREE.Color() },
  uSunDir: { value: new THREE.Vector3(0.3, 0.8, -0.5).normalize() },
  uSunCol: { value: new THREE.Color() },
  uDawn: { value: 0 },
  uDark: { value: 0 },
};

export const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(234.34,435.345)); p+=dot(p,p+34.23); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
`;
export const LIGHT = /* glsl */`
uniform sampler2D uLight; uniform vec2 uLM;
vec2 luv(vec2 xz){ return vec2(xz.x/uLM.x+.5, .5-xz.y/uLM.y); }
vec4 lm(vec2 xz){ return texture2D(uLight, luv(xz)); }
`;

// ------------------------------------------------------------------ lit vertex-colour material
export function litMaterial(extra = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uGlow: { value: 0 }, uGlowCol: { value: new THREE.Color(1, 0.8, 0.5) }, uFade: { value: 1 }, ...extra },
    vertexShader: /* glsl */`
      attribute vec4 aCol; varying vec3 vN; varying vec3 vW; varying vec4 vC;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vC=aCol; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      varying vec3 vN; varying vec3 vW; varying vec4 vC;
      uniform vec3 uSky,uGround,uSunDir,uSunCol,uGlowCol; uniform float uGlow,uDawn,uTime,uFade;
      ${LIGHT}
      void main(){
        vec3 N=normalize(vN); vec3 V=normalize(cameraPosition-vW);
        if(dot(N,V)<0.) N=-N;
        vec3 alb=vC.rgb; float emi=vC.a;
        vec3 l0=lm(vW.xz).rgb; l0/=1.+.22*dot(l0,vec3(.33));
        float e=.7;
        float gx=dot(lm(vW.xz+vec2(e,0)).rgb-lm(vW.xz-vec2(e,0)).rgb,vec3(.4));
        float gz=dot(lm(vW.xz+vec2(0,e)).rgb-lm(vW.xz-vec2(0,e)).rgb,vec3(.4));
        vec3 L=normalize(vec3(gx,.35+.25*length(l0),gz));
        float df=max(dot(N,L),0.)*.8+.2;
        vec3 H=normalize(L+V); float sp=pow(max(dot(N,H),0.),28.);
        vec3 amb=mix(uGround,uSky,N.y*.5+.5);
        float sun=max(dot(N,uSunDir),0.);
        vec3 sh=normalize(uSunDir+V);
        vec3 c=alb*(amb+uSunCol*sun)+uSunCol*pow(max(dot(N,sh),0.),40.)*.25;
        c+=min(l0,vec3(5.))*(alb*df*1.5+sp*.35);
        float rim=pow(1.-max(dot(N,V),0.),3.);
        c+=rim*(uSky*.9+l0*.25);
        float fac=emi<1.?.25+1.25*pow(max(dot(N,V),0.),2.5):1.; c+=alb*emi*fac*(1.+uGlow*1.5)+uGlowCol*alb*uGlow*.45*(.3+fac*.7);
        c*=mix(.55,1.,smoothstep(-.25,.35,vW.y));
        gl_FragColor=vec4(c,uFade);
      }`,
    side: THREE.DoubleSide,
  });
}

// ------------------------------------------------------------------ geometry builder (CPU, rebuilt or static)
export class Builder {
  constructor(maxVerts, dynamic = false) {
    this.pos = new Float32Array(maxVerts * 3); this.nor = new Float32Array(maxVerts * 3); this.col = new Float32Array(maxVerts * 4);
    this.idx = new Uint32Array(maxVerts * 6);
    this.max = maxVerts; this.v = 0; this.i = 0; this.dynamic = dynamic;
    this.r = 1; this.g = 1; this.b = 1; this.e = 0;
  }
  reset() { this.v = 0; this.i = 0; }
  color(r, g, b, e = 0) { this.r = r; this.g = g; this.b = b; this.e = e; return this; }
  vert(x, y, z, nx, ny, nz) {
    if (this.v >= this.max) return 0;
    const v = this.v++, a = v * 3, c = v * 4;
    this.pos[a] = x; this.pos[a + 1] = y; this.pos[a + 2] = z;
    this.nor[a] = nx; this.nor[a + 1] = ny; this.nor[a + 2] = nz;
    this.col[c] = this.r; this.col[c + 1] = this.g; this.col[c + 2] = this.b; this.col[c + 3] = this.e;
    return v;
  }
  tri(a, b, c) { if (this.i + 3 > this.idx.length) return; this.idx[this.i++] = a; this.idx[this.i++] = b; this.idx[this.i++] = c; }
  // flat triangle with its own normal
  flat(ax, ay, az, bx, by, bz, cx, cy, cz) {
    let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    this.tri(this.vert(ax, ay, az, nx, ny, nz), this.vert(bx, by, bz, nx, ny, nz), this.vert(cx, cy, cz, nx, ny, nz));
  }
  // Ellipsoid with yaw. u/v resolution kept low on purpose.
  ball(x, y, z, rx, ry, rz, yaw = 0, U0 = 8, V0 = 6) {
    const c = Math.cos(yaw), s = Math.sin(yaw), base = this.v;
    for (let j = 0; j <= V0; j++) {
      const p = (j / V0) * Math.PI, sp = Math.sin(p), cp = Math.cos(p);
      for (let i = 0; i <= U0; i++) {
        const t = (i / U0) * Math.PI * 2, a = sp * Math.cos(t), b = cp, d = sp * Math.sin(t);
        const nx = a / rx, ny = b / ry, nz = d / rz, l = Math.hypot(nx, ny, nz);
        const px = a * rx, pz = d * rz;
        this.vert(x + px * c - pz * s, y + b * ry, z + px * s + pz * c, (nx * c - nz * s) / l, ny / l, (nx * s + nz * c) / l);
      }
    }
    const w = U0 + 1;
    for (let j = 0; j < V0; j++) for (let i = 0; i < U0; i++) { const q = base + j * w + i; this.tri(q, q + 1, q + w); this.tri(q + 1, q + w + 1, q + w); }
  }
  // Tube through points [{x,y,z}], radius from rad(t). fh squashes it vertically. shade(t) -> [r,g,b,e]
  tube(pts, rad, sides = 6, fh = 1, shade = null, cap = true) {
    const n = pts.length; if (n < 2) return;
    const base = this.v;
    for (let k = 0; k < n; k++) {
      const p = pts[k], a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)];
      let tx = b.x - a.x, ty = b.y - a.y, tz = b.z - a.z; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      // side = t x up (fall back for vertical tubes)
      let sx = -tz, sy = 0, sz = tx, sl = Math.hypot(sx, sz);
      if (sl < 0.15) { sx = 1; sz = 0; sl = 1; }
      sx /= sl; sz /= sl;
      let ux = sy * tz - sz * ty, uy = sz * tx - sx * tz, uz = sx * ty - sy * tx;
      if (uy < 0) { ux = -ux; uy = -uy; uz = -uz; }
      const t = k / (n - 1), R = rad(t);
      if (shade) { const c = shade(t); this.color(c[0], c[1], c[2], c[3] || 0); }
      for (let i = 0; i <= sides; i++) {
        const q = (i / sides) * Math.PI * 2, c = Math.cos(q), s = Math.sin(q);
        const ox = sx * c + ux * s * fh, oy = uy * s * fh, oz = sz * c + uz * s * fh;
        const nx = sx * c + ux * s / fh, ny = uy * s / fh, nz = sz * c + uz * s / fh, nl = Math.hypot(nx, ny, nz) || 1;
        this.vert(p.x + ox * R, p.y + oy * R, p.z + oz * R, nx / nl, ny / nl, nz / nl);
      }
    }
    const w = sides + 1;
    for (let k = 0; k < n - 1; k++) for (let i = 0; i < sides; i++) { const q = base + k * w + i; this.tri(q, q + 1, q + w); this.tri(q + 1, q + w + 1, q + w); }
    if (cap) void 0;
  }
  box(x, y, z, w, h, d, yaw = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const P = (i) => { const a = (i & 1 ? w : -w) / 2, b = (i & 2 ? h : -h) / 2, e = (i & 4 ? d : -d) / 2; return [x + a * c - e * s, y + b, z + a * s + e * c]; };
    for (const [a, b, e, f] of [[0, 1, 3, 2], [5, 4, 6, 7], [4, 0, 2, 6], [1, 5, 7, 3], [2, 3, 7, 6], [4, 5, 1, 0]]) { this.flat(...P(a), ...P(b), ...P(e)); this.flat(...P(a), ...P(e), ...P(f)); }
  }
  // Surface of revolution: profile [[r,y,(r,g,b,e)]...]
  lathe(x, y, z, prof, seg = 20, yaw = 0, smooth = false) {
    for (let k = 0; k < prof.length - 1; k++) {
      const [r0, y0] = prof[k], [r1, y1] = prof[k + 1], c = prof[k][2];
      if (c) this.color(...c);
      const nl = Math.hypot(y1 - y0, r0 - r1) || 1, ny = (r0 - r1) / nl, nr = (y1 - y0) / nl;
      for (let i = 0; i < seg; i++) {
        const a = yaw + (i / seg) * Math.PI * 2, b = yaw + ((i + 1) / seg) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), m = (a + b) / 2;
        const na = smooth ? [ca, sa] : [Math.cos(m), Math.sin(m)], nb = smooth ? [cb, sb] : na;
        const p = this.vert(x + ca * r0, y + y0, z + sa * r0, na[0] * nr, ny, na[1] * nr), q = this.vert(x + cb * r0, y + y0, z + sb * r0, nb[0] * nr, ny, nb[1] * nr);
        const r = this.vert(x + cb * r1, y + y1, z + sb * r1, nb[0] * nr, ny, nb[1] * nr), s = this.vert(x + ca * r1, y + y1, z + sa * r1, na[0] * nr, ny, na[1] * nr);
        this.tri(p, r, q); this.tri(p, s, r);
      }
    }
  }
  ring(x, y, z, R, r, seg = 24, sides = 6, yaw = null) {
    // torus lying flat, or standing upright facing `yaw`
    const pts = [];
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; if (yaw === null) pts.push([Math.cos(a), 0, Math.sin(a)]); else pts.push([-Math.sin(yaw) * Math.cos(a), Math.sin(a), Math.cos(yaw) * Math.cos(a)]); }
    const base = this.v, ax = yaw === null ? [0, 1, 0] : [Math.cos(yaw), 0, Math.sin(yaw)];
    for (const p of pts) for (let j = 0; j <= sides; j++) {
      const t = (j / sides) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), n = [p[0] * c + ax[0] * s, p[1] * c + ax[1] * s, p[2] * c + ax[2] * s];
      this.vert(x + p[0] * R + n[0] * r, y + p[1] * R + n[1] * r, z + p[2] * R + n[2] * r, ...n);
    }
    const w = sides + 1;
    for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const q = base + i * w + j; this.tri(q, q + 1, q + w); this.tri(q + 1, q + w + 1, q + w); }
  }
  // Faceted gem: n-sided, girdle radius r, top/bottom heights
  gem(x, y, z, n, r, top, bot, table = 0.5, yaw = 0) {
    const A = (i, R) => [x + Math.cos(yaw + (i / n) * Math.PI * 2) * R, z + Math.sin(yaw + (i / n) * Math.PI * 2) * R];
    for (let i = 0; i < n; i++) {
      const [ax, az] = A(i, r), [bx, bz] = A(i + 1, r), [cx, cz] = A(i + 0.5, r * table), [dx, dz] = A(i + 1.5, r * table);
      this.flat(ax, y, az, cx, y + top, cz, bx, y, bz);
      this.flat(bx, y, bz, cx, y + top, cz, dx, y + top, dz);
      this.flat(cx, y + top, cz, x, y + top * 1.02, z, dx, y + top, dz);
      this.flat(ax, y, az, bx, y, bz, x, y - bot, z);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.dynamic ? this.pos : this.pos.slice(0, this.v * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.dynamic ? this.nor : this.nor.slice(0, this.v * 3), 3));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.dynamic ? this.col : this.col.slice(0, this.v * 4), 4));
    g.setIndex(new THREE.BufferAttribute(this.dynamic ? this.idx : this.idx.slice(0, this.i), 1));
    if (this.dynamic) { for (const k of ['position', 'normal', 'aCol']) g.attributes[k].setUsage(THREE.DynamicDrawUsage); g.index.setUsage(THREE.DynamicDrawUsage); }
    return g;
  }
  upload(g) {
    for (const [k, s] of [['position', 3], ['normal', 3], ['aCol', 4]]) { const a = g.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, this.v * s); a.needsUpdate = true; }
    g.index.clearUpdateRanges(); g.index.addUpdateRange(0, this.i); g.index.needsUpdate = true;
    g.setDrawRange(0, this.i);
  }
}

// ------------------------------------------------------------------ instanced quads
function instanced(max, attrs) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = {};
  for (const k in attrs) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * attrs[k]), attrs[k]); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); A[k] = a; }
  g.instanceCount = 0;
  return { g, A };
}
const flush = (b) => {
  b.g.instanceCount = b.n;
  for (const k in b.A) { const a = b.A[k]; a.clearUpdateRanges(); a.addUpdateRange(0, b.n * a.itemSize); a.needsUpdate = true; }
};

// Glowing ribbons that always face the camera: beams, lightning, trails.
export class BeamBatch {
  constructor(max = 700) {
    Object.assign(this, instanced(max, { aA: 3, aB: 3, aCol: 4, aPar: 4 }));
    this.max = max; this.n = 0;
    this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({
      uniforms: { ...U }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      // Screen blending: overlapping beams saturate toward a ceiling instead of summing to white.
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor,
      vertexShader: /* glsl */`
        attribute vec3 aA,aB; attribute vec4 aCol,aPar; varying vec2 vU; varying vec4 vC,vP; varying float vL;
        void main(){
          vec3 d=aB-aA; float L=length(d); d/=max(L,1e-4);
          float pad=aPar.x*.35; vec3 a=aA-d*pad, b=aB+d*pad*(1.-aPar.y);
          vec3 p=mix(a,b,position.x); vec3 v=normalize(cameraPosition-p); vec3 s=normalize(cross(d,v));
          p+=s*position.y*aPar.x; vU=vec2(position.x,position.y); vL=L; vC=aCol; vP=vec4(aPar.xyz,pad);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vU; varying vec4 vC,vP; varying float vL; uniform float uTime;
        ${NOISE}
        void main(){
          float v=abs(vU.y); float x=vU.x*vL;
          float fade=mix(1., 1.-smoothstep(.45,1.,vU.x), vP.y);
          float flow=vn(vec2(x*.9-uTime*5.,vU.y*3.+vP.z*17.));
          float dust=smoothstep(.72,.95,vn(vec2(x*3.2-uTime*1.5,vU.y*7.+vP.z*9.)));
          float core=exp(-v*v*70.), mid=exp(-v*v*13.), halo=exp(-v*v*4.)*smoothstep(1.,.6,v);
          vec3 tc=vC.rgb*vC.rgb; vec3 c=tc*(mid*(.4+.3*flow)+halo*.13+dust*mid*.8)+mix(tc,vec3(1.),.42)*core*.95;
          float e=vP.w*2.2; fade*=smoothstep(0.,e,vU.x*vL+vP.w*.1)*mix(smoothstep(0.,e,(1.-vU.x)*vL+vP.w*.1),1.,vP.y);
          c*=vC.a*fade; gl_FragColor=vec4(.76*(1.-exp(-c*1.25)),1.);
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 10;
  }
  reset() { this.n = 0; }
  add(ax, ay, az, bx, by, bz, w, r, g, b, i, fade = 0, seed = 0) {
    if (this.n >= this.max) return;
    const n = this.n++;
    this.A.aA.array.set([ax, ay, az], n * 3); this.A.aB.array.set([bx, by, bz], n * 3);
    this.A.aCol.array.set([r, g, b, i], n * 4); this.A.aPar.array.set([w, fade, seed, 0], n * 4);
  }
  flush() { flush(this); }
}

// The light map: every light in the game, drawn flat from above. rgb = light, a = foam.
export class LightMap {
  constructor(max = 900, res = 1) {
    Object.assign(this, instanced(max, { aL: 4, aW: 2, aC: 4 }));
    this.max = max; this.n = 0;
    this.rt = new THREE.WebGLRenderTarget(Math.round(1216 * res), Math.round(864 * res), { type: THREE.HalfFloatType, depthBuffer: false });
    U.uLight.value = this.rt.texture;
    this.scene = new THREE.Scene();
    const m = new THREE.Mesh(this.g, new THREE.ShaderMaterial({
      uniforms: { uLM: U.uLM }, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: /* glsl */`
        attribute vec4 aL,aC; attribute vec2 aW; uniform vec2 uLM; varying vec2 vP,vA,vB; varying vec4 vC; varying vec2 vW;
        void main(){
          vec2 a=aL.xy,b=aL.zw; float R=aW.x*3.2; vec2 d=b-a; float l=length(d); d=l<1e-3?vec2(1,0):d/l; vec2 n=vec2(-d.y,d.x);
          vec2 p=mix(a-d*R,b+d*R,position.x)+n*position.y*R; vP=p; vA=a; vB=b; vC=aC; vW=aW;
          gl_Position=vec4(p.x/uLM.x*2.,-p.y/uLM.y*2.,0.,1.);
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vP,vA,vB; varying vec4 vC; varying vec2 vW;
        void main(){
          vec2 ba=vB-vA; float q=dot(ba,ba); float h=q<1e-5?0.:clamp(dot(vP-vA,ba)/q,0.,1.);
          float d=length(vP-vA-ba*h)/vW.x;
          float f=exp(-d*d*1.1)+.22*exp(-d*d*.28)*smoothstep(3.2,2.2,d);
          f*=mix(1.,1.-smoothstep(.45,1.,h),vW.y);
          gl_FragColor=vC*f;
        }`,
    }));
    m.frustumCulled = false; this.scene.add(m);
    this.cam = new THREE.Camera();
  }
  reset() { this.n = 0; }
  line(ax, az, bx, bz, w, r, g, b, foam = 0, fade = 0) {
    if (this.n >= this.max) return;
    const n = this.n++;
    this.A.aL.array.set([ax, az, bx, bz], n * 4); this.A.aW.array.set([w, fade], n * 2); this.A.aC.array.set([r, g, b, foam], n * 4);
  }
  point(x, z, R, r, g, b, foam = 0) { this.line(x, z, x, z, R * 0.55, r, g, b, foam); }
  render(renderer) {
    flush(this);
    renderer.setRenderTarget(this.rt); renderer.setClearColor(0, 0); renderer.clear();
    renderer.render(this.scene, this.cam); renderer.setRenderTarget(null);
  }
}

// Additive soft particles, plus flat rings on the water.
export class Particles {
  constructor(max = 2600) {
    Object.assign(this, instanced(max, { aP: 4, aC: 4 }));
    this.max = max; this.n = 0; this.list = [];
    this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({
      uniforms: { ...U }, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aP,aC; varying vec2 vU; varying vec4 vC;
        void main(){ vU=vec2(position.x*2.-1.,position.y); vC=aC; vec4 m=viewMatrix*vec4(aP.xyz,1.); m.xy+=vU*aP.w; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec2 vU; varying vec4 vC; void main(){ float d=dot(vU,vU); float f=exp(-d*5.)*.8+exp(-d*40.); gl_FragColor=vec4(vC.rgb*vC.a*f*step(d,1.),1.); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 11;
  }
  emit(x, y, z, vx, vy, vz, life, size, r, g, b, o = {}) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({ x, y, z, vx, vy, vz, t: 0, life, size, r, g, b, grav: o.grav ?? 0, drag: o.drag ?? 1.5, to: o.to, grow: o.grow ?? 0, i: o.i ?? 1 });
  }
  burst(x, y, z, n, sp, life, size, r, g, b, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, u = Math.random(), s = sp * (0.3 + 0.7 * Math.random());
      this.emit(x, y, z, Math.cos(a) * s * (1 - u * 0.5), (o.up ?? 0.6) * s * u, Math.sin(a) * s * (1 - u * 0.5), life * (0.5 + Math.random() * 0.7), size * (0.6 + Math.random() * 0.8), r, g, b, o);
    }
  }
  update(dt) {
    let w = 0; const L = this.list, P = this.A.aP.array, C = this.A.aC.array;
    for (const p of L) {
      p.t += dt; if (p.t >= p.life) continue;
      const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.grav * dt;
      if (p.to) { const f = Math.min(1, dt * (2 + 9 * p.t)); p.x += (p.to[0] - p.x) * f; p.y += (p.to[1] - p.y) * f; p.z += (p.to[2] - p.z) * f; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.03) { p.y = 0.03; p.vy *= -0.3; }
      const q = 1 - p.t / p.life, a = Math.min(1, q * 2) * p.i, j = w * 4;
      P[j] = p.x; P[j + 1] = p.y; P[j + 2] = p.z; P[j + 3] = p.size * (0.4 + 0.6 * q + p.grow * (1 - q));
      C[j] = p.r; C[j + 1] = p.g; C[j + 2] = p.b; C[j + 3] = a;
      L[w++] = p;
    }
    L.length = w; this.n = w; flush(this);
  }
}

export class Rings {
  constructor(max = 120) {
    Object.assign(this, instanced(max, { aP: 4, aC: 4, aR: 2 }));
    this.max = max; this.n = 0; this.list = []; this.now = [];
    this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({
      uniforms: { ...U }, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aP,aC; attribute vec2 aR; varying vec2 vU,vR; varying vec4 vC;
        void main(){ vU=vec2(position.x*2.-1.,position.y); vC=aC; vR=aR; gl_Position=projectionMatrix*viewMatrix*vec4(aP.xyz+vec3(vU.x,0.,vU.y)*aP.w,1.); }`,
      fragmentShader: `varying vec2 vU,vR; varying vec4 vC; uniform float uTime;
        void main(){ float d=length(vU); float w=vR.x; float f=smoothstep(w,0.,abs(d-(1.-w))); f+=vR.y*smoothstep(1.,.3,d)*step(d,1.)*.35;
          gl_FragColor=vec4(vC.rgb*vC.a*f,1.); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9;
  }
  add(x, z, r0, r1, life, r, g, b, i = 1, w = 0.1, y = 0.12) { this.list.push({ x, z, y, r0, r1, t: 0, life, r, g, b, i, w }); }
  still(x, z, R, r, g, b, i, w = 0.08, fill = 0, y = 0.1) { this.now.push([x, y, z, R, r, g, b, i, w, fill]); }
  update(dt) {
    let n = 0; const put = (x, y, z, R, r, g, b, i, w, f) => { if (n >= this.max) return; this.A.aP.array.set([x, y, z, R], n * 4); this.A.aC.array.set([r, g, b, i], n * 4); this.A.aR.array.set([w, f], n * 2); n++; };
    this.list = this.list.filter((p) => { p.t += dt; if (p.t >= p.life) return false; const q = p.t / p.life, e = 1 - (1 - q) ** 3; p.R = p.r0 + (p.r1 - p.r0) * e; p.a = p.i * (1 - q) ** 1.5; put(p.x, p.y, p.z, p.R, p.r, p.g, p.b, p.a, p.w, 0); return true; });
    for (const s of this.now) put(...s);
    this.now.length = 0; this.n = n; flush(this);
  }
}
