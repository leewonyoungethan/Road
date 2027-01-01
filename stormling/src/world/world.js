// Builds one floating island: height field, painted ground, water, cliffs, and everything standing on it.
import * as THREE from 'three';
import { makeRng, fbm, noise2, smooth, lerp, clamp, TAU, hyp, hex } from '../core/util.js';
import { PREFABS } from './biomes.js';
import { Pieces } from './pieces.js';
import { U, NOISE, stormify } from '../gfx/shared.js';

export const TIER_XP = [1, 4, 13, 46, 130, 620];
export const TIER_HOLD = [0.05, 0.34, 0.9, 2.2, 4, 8.5];
const CELL = 12, GRID = 32;
const css = (c, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

export class World {
  constructor(scene, renderer, biome, seed, q) {
    Object.assign(this, { scene, renderer, biome, seed, q }); this.rng = makeRng(seed);
    this.root = new THREE.Group(); scene.add(this.root); this.objs = []; this.grid = Array.from({ length: GRID * GRID }, () => []); this.shaking = new Set(); this.spinners = []; this.critterSpawns = [];
    const r = this.rng; this.R = 185; U.uWorld.value = 215;
    this.ph = [r() * 9, r() * 9, r() * 9]; this.hs = Math.floor(r() * 1000);
    this.zones = []; this.layoutPlan(); this.buildHeight(); this.paint(); this.buildTerrain(); this.buildWater(); this.pieces = new Pieces(scene); this.populate(); this.buildGrass(); this.buildScar();
  }
  rb(a) { const [p, q, s] = this.ph; return this.R * (1 + 0.06 * Math.sin(2 * a + p) + 0.045 * Math.sin(3 * a + q) + 0.025 * Math.sin(5 * a + s) + 0.012 * Math.sin(11 * a + p * 3)); }
  inside(x, z, m = 0) { return hyp(x, z) < this.rb(Math.atan2(z, x)) - m; }
  clampIn(p, m) { const d = hyp(p.x, p.z), lim = this.rb(Math.atan2(p.z, p.x)) - m; if (d > lim) { p.x *= lim / d; p.z *= lim / d; return true; } return false; }
  layoutPlan() {
    const r = this.rng, b = this.biome; this.start = { x: 0, z: 128 };
    this.zones.push({ x: 0, z: -8, r: 27, land: 1 });
    this.villages = []; const n = 7; for (let i = 0; i < n; i++) { const a = Math.PI / 2 + (i + 0.5) * TAU / n + r.range(-0.1, 0.1), d = i % 2 ? r.range(72, 84) : r.range(108, 124); this.villages.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: r.range(20, 25) }); }
    for (const v of this.villages) this.zones.push({ ...v, r: v.r + 4 });
    const ang = Math.PI / 2 + (Math.floor(r() * 4) + 2) * TAU / n, la = ang; this.lake = { x: Math.cos(la) * 146, z: Math.sin(la) * 146, r: 15, a: la, kind: b.lake, ch: b.lake !== 'ice' && b.lake !== 'oasis' };
    this.lake.ex = Math.cos(la) * 215; this.lake.ez = Math.sin(la) * 215;
  }
  baseH(x, z) { return (fbm(x * 0.013 + 7, z * 0.013 + 3, this.hs, 3) - 0.5) * 11; }
  buildHeight() {
    for (const z of this.zones) z.h = this.baseH(z.x, z.z) * 0.5; const L = this.lake; L.y = this.baseH(L.x, L.z) * 0.4 - 0.9;
    const n = this.hn = 340, e = this.he = 215; this.H = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) this.H[j * n + i] = this.calcH((i / (n - 1) * 2 - 1) * e, (j / (n - 1) * 2 - 1) * e);
    const t = new THREE.DataTexture(this.H, n, n, THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; t.minFilter = t.magFilter = THREE.NearestFilter; this.hTex = t; U.uHeight.value = t;
  }
  calcH(x, z) {
    let h = this.baseH(x, z); for (const o of this.zones) { const d = hyp(x - o.x, z - o.z); if (d < o.r * 1.6) h = lerp(h, o.h, smooth(o.r * 1.6, o.r, d)); }
    const L = this.lake, d = (hyp(x - L.x, z - L.z) / L.r) * (0.86 + 0.28 * noise2(x * 0.13, z * 0.13, 5)); h = lerp(h, L.y + 0.9, smooth(2.1, 1.25, d)); let dip = smooth(1.16, 0.72, d);
    if (L.ch) { const t = clamp(((x - L.x) * (L.ex - L.x) + (z - L.z) * (L.ez - L.z)) / (hyp(L.ex - L.x, L.ez - L.z) ** 2)); const c = hyp(x - lerp(L.x, L.ex, t), z - lerp(L.z, L.ez, t)); h = lerp(h, L.y + 0.9, smooth(13, 6, c)); dip = Math.max(dip, smooth(5, 2.6, c)); }
    return lerp(h, L.y - 2, dip);
  }
  h(x, z) { const n = this.hn, e = this.he; let u = (x / e + 1) * 0.5 * (n - 1), v = (z / e + 1) * 0.5 * (n - 1); u = clamp(u, 0, n - 1.001); v = clamp(v, 0, n - 1.001); const i = u | 0, j = v | 0, H = this.H; u -= i; v -= j; const o = j * n + i; return (H[o] * (1 - u) + H[o + 1] * u) * (1 - v) + (H[o + n] * (1 - u) + H[o + n + 1] * u) * v; }
  nearLake(x, z) { const L = this.lake; if (hyp(x - L.x, z - L.z) < L.r * 2.1) return true; if (!L.ch) return false; const a = Math.cos(L.a), b = Math.sin(L.a); return x * a + z * b > 138 && Math.abs(-x * b + z * a) < 11; }
  basin(x, z) { const L = this.lake; if ((hyp(x - L.x, z - L.z) / L.r) * (0.86 + 0.28 * noise2(x * 0.13, z * 0.13, 5)) < 1.2) return true; if (!L.ch) return false; const a = Math.cos(L.a), b = Math.sin(L.a); return x * a + z * b > hyp(L.x, L.z) && Math.abs(-x * b + z * a) < 5.4; }
  dry(x, z, m) { return !this.nearLake(x, z) || this.h(x, z) > this.lake.y + m; }
  wet(x, z) { return this.basin(x, z) && this.h(x, z) <= this.lake.y - 0.1; }
  paint() {
    const S = this.q.groundTex, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), e = this.he, b = this.biome, r = makeRng(this.seed + 5), k = S / (2 * e); this.toPx = (v) => (v + e) * k;
    const px = this.toPx; g.fillStyle = css(b.ground); g.fillRect(0, 0, S, S);
    const blob = (x, z, rad, col, a) => { const G = g.createRadialGradient(px(x), px(z), 0, px(x), px(z), rad * k); G.addColorStop(0, css(col, a)); G.addColorStop(1, css(col, 0)); g.fillStyle = G; g.fillRect(px(x) - rad * k, px(z) - rad * k, rad * 2 * k, rad * 2 * k); };
    for (let i = 0; i < 560; i++) blob(r.range(-e, e), r.range(-e, e), r.range(6, 24), i % 2 ? b.ground2 : b.ground3, r.range(0.14, 0.4));
    // speckle
    for (let i = 0; i < 13000; i++) { g.fillStyle = css(r.chance(0.5) ? b.ground2 : b.ground3, r.range(0.1, 0.35)); const s = r.range(0.25, 1.1) * k; g.beginPath(); g.ellipse(px(r.range(-e, e)), px(r.range(-e, e)), s, s * 0.6, r() * 3, 0, 7); g.fill(); }
    // roads: wobbly double stroke
    const road = (x0, z0, x1, z1, w) => { const n = 26, pts = []; const nx = -(z1 - z0), nz = x1 - x0, L = hyp(nx, nz) || 1, ph = r() * 9, am = r.range(3, 7); for (let i = 0; i <= n; i++) { const t = i / n, o = Math.sin(t * 7 + ph) * am * Math.sin(t * Math.PI); pts.push([px(lerp(x0, x1, t) + nx / L * o), px(lerp(z0, z1, t) + nz / L * o)]); }
      for (const [ww, col, a] of [[w * 1.5, b.ground3, 0.5], [w * 1.15, b.path, 0.65], [w * 0.85, b.path, 1]]) { g.strokeStyle = css(col, a); g.lineWidth = ww * k; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); }
      for (let i = 0; i < L * 2.4; i++) { const p = pts[Math.floor(r() * (n + 1))]; g.fillStyle = css(r.chance(0.5) ? 0xffffff : 0x6b4426, 0.13); g.beginPath(); g.ellipse(p[0] + r.range(-w, w) * 0.45 * k, p[1] + r.range(-w, w) * 0.45 * k, r.range(0.15, 0.5) * k, 0.2 * k, r() * 3, 0, 7); g.fill(); } return pts; };
    this.villages.forEach((v, i) => { road(0, -8, v.x, v.z, 4.4); const w = this.villages[(i + 1) % this.villages.length]; if (i !== this.villages.length - 1) road(v.x, v.z, w.x, w.z, 3.2); });
    road(0, -8, this.start.x, this.start.z + 34, 4);
    const disc = (x, z, rad) => { for (const [m, a] of [[1.15, 0.5], [1, 1]]) { g.fillStyle = css(m > 1 ? b.ground3 : b.path, a); g.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40 * TAU, q = rad * m * (1 + 0.07 * Math.sin(t * 5 + x)); g.lineTo(px(x + Math.cos(t) * q), px(z + Math.sin(t) * q)); } g.fill(); }
      for (let q = 1.2; q < rad; q += 1.15) { const n = Math.round(q * 4.2); for (let i = 0; i < n; i++) { const t = i / n * TAU + q; g.fillStyle = css(r.chance(0.5) ? 0xffffff : 0x5a4636, r.range(0.05, 0.2)); g.beginPath(); g.ellipse(px(x + Math.cos(t) * q), px(z + Math.sin(t) * q), 0.58 * k, 0.48 * k, t, 0, 7); g.fill(); } } };
    disc(0, -8, 23); for (const v of this.villages) disc(v.x, v.z, v.r * 0.42);
    // farm plots
    this.fields = []; const tryField = (x, z) => { const w = r.range(9, 14), d = r.range(8, 12), a = r.range(-0.5, 0.5); if (!this.inside(x, z, 16) || hyp(x - this.lake.x, z - this.lake.z) < 34 || hyp(x, z + 8) < 40) return; for (const f of this.fields) if (hyp(f.x - x, f.z - z) < 18) return; for (const v of this.villages) if (hyp(v.x - x, v.z - z) < v.r + 5) return; this.fields.push({ x, z, w, d, a, crop: r.pick(b.fieldCrops) }); };
    for (const s of [[-15, 124], [16, 116], [-19, 144], [19, 140]]) tryField(s[0], s[1]); for (let i = 0; i < 160 && this.fields.length < 26; i++) { const v = r.pick(this.villages), a = r() * TAU, d = v.r + r.range(8, 16); tryField(v.x + Math.cos(a) * d, v.z + Math.sin(a) * d); }
    for (const f of this.fields) { g.save(); g.translate(px(f.x), px(f.z)); g.rotate(-f.a); g.fillStyle = css(b.field, 0.95); g.beginPath(); g.roundRect(-f.w / 2 * k, -f.d / 2 * k, f.w * k, f.d * k, 0.8 * k); g.fill(); for (let y = -f.d / 2 + 0.6; y < f.d / 2; y += 1.2) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(-f.w / 2 * k, y * k, f.w * k, 0.42 * k); g.fillStyle = 'rgba(255,255,255,.09)'; g.fillRect(-f.w / 2 * k, (y + 0.42) * k, f.w * k, 0.22 * k); } g.restore(); }
    // shore
    const L = this.lake, shore = L.kind === 'lava' ? 0x2c1c24 : L.kind === 'ice' ? 0xd8ecff : 0xf3dfae;
    const id = g.getImageData(0, 0, S, S), D = id.data, sc = [(shore >> 16) & 255, (shore >> 8) & 255, shore & 255];
    const x0 = Math.max(0, px(Math.min(L.x - 24, L.ch ? L.ex : 999)) | 0), x1 = Math.min(S, px(Math.max(L.x + 24, L.ch ? L.ex : -999)) | 0), y0 = Math.max(0, px(Math.min(L.z - 24, L.ch ? L.ez : 999)) | 0), y1 = Math.min(S, px(Math.max(L.z + 24, L.ch ? L.ez : -999)) | 0);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { if (!this.nearLake(x / k - e, y / k - e)) continue; const w = this.h(x / k - e, y / k - e) - L.y, a = smooth(0.85, 0.35, w); if (a > 0) { const o = (y * S + x) * 4, dk = 1 - 0.45 * smooth(0, -1.6, w); for (let q = 0; q < 3; q++) D[o + q] = lerp(D[o + q], sc[q] * dk, a); } }
    g.putImageData(id, 0, 0); this.ground = { D, S, k };
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; this.gTex = t;
  }
  groundCol(x, z) { const { D, S, k } = this.ground, e = this.he, o = ((clamp((z + e) * k, 0, S - 1) | 0) * S + (clamp((x + e) * k, 0, S - 1) | 0)) * 4; return [D[o], D[o + 1], D[o + 2]]; }
  buildTerrain() {
    const rings = 140, segs = 288, pos = [], uv = [], idx = [], e = this.he;
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= segs; j++) { const a = j / segs * TAU, t = i / rings, rr = this.rb(a) * t, x = Math.cos(a) * rr, z = Math.sin(a) * rr; pos.push(x, this.h(x, z) - (t > 0.975 ? (t - 0.975) * (t - 0.975) * 2200 : 0), z); uv.push((x / e + 1) / 2, (z / e + 1) / 2); if (i < rings && j < segs) { const p = i * (segs + 1) + j, q = p + segs + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = stormify(new THREE.MeshStandardMaterial({ map: this.gTex, vertexColors: true, roughness: this.biome.snow ? 0.6 : 0.95 }), 'terrain'); U.uScarCol.value.set(this.biome.scar);
    const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; this.root.add(mesh); this.terrain = mesh;
    // underside
    const cp = [], cc = [], ci = [], C = new THREE.Color(), c1 = new THREE.Color(this.biome.rock), c2 = new THREE.Color(this.biome.rock2), cg = new THREE.Color(this.biome.ground3), N = 26, M = 160;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const a = (j % M) / M * TAU, t = i / N, R = this.rb(a), nn = noise2(Math.cos(a) * 9 + 20, Math.sin(a) * 9 + 20 + t * 9, 3), step = Math.sin(t * 26 + nn * 5) * 0.02; let rr = i === 0 ? R * 0.998 : R * (1.004 - 0.1 * t - 0.86 * Math.pow(t, 2.1) + (nn - 0.5) * 0.15 * smooth(0, 0.15, t) + step); rr = Math.max(0.5, rr); const ex = Math.cos(a) * R, ez = Math.sin(a) * R, top = this.h(ex, ez) - 1.35, y = top - t * 15 - Math.pow(t, 1.5) * 75 - nn * 7 * t; cp.push(Math.cos(a) * rr, y, Math.sin(a) * rr); const s = 0.5 + 0.5 * Math.sin(y * 0.55 + nn * 5); C.copy(c1).lerp(c2, s * 0.75); C.lerp(cg, smooth(0.1, 0, t + nn * 0.05 - 0.02) * 0.95); C.multiplyScalar(1 - 0.5 * t); cc.push(C.r, C.g, C.b); if (i < N && j < M) { const p = i * (M + 1) + j, q = p + M + 1; ci.push(p, p + 1, q, q, p + 1, q + 1); } }
    const cg2 = new THREE.BufferGeometry(); cg2.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cg2.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); cg2.setIndex(ci); cg2.computeVertexNormals();
    this.root.add(new THREE.Mesh(cg2, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })));
  }
  buildWater() {
    const L = this.lake, step = 1.25, pos = [], dep = [], idx = [], map = new Map(); const x0 = Math.min(L.x - 26, L.ch ? L.ex - 8 : 999), x1 = Math.max(L.x + 26, L.ch ? L.ex + 8 : -999), z0 = Math.min(L.z - 26, L.ch ? L.ez - 8 : 999), z1 = Math.max(L.z + 26, L.ch ? L.ez + 8 : -999);
    const vid = (i, j) => { const k = i * 4096 + j; let v = map.get(k); if (v === undefined) { const x = x0 + i * step, z = z0 + j * step; v = pos.length / 3; map.set(k, v); pos.push(x, L.y, z); dep.push(L.y - this.h(x, z)); } return v; };
    for (let i = 0; x0 + i * step < x1; i++) for (let j = 0; z0 + j * step < z1; j++) { const x = x0 + i * step, z = z0 + j * step; if (!this.basin(x, z)) continue; let any = false; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (this.h(x + a * step, z + b * step) < L.y + 0.05) any = true; if (!any || !this.inside(x + step / 2, z + step / 2, -0.3)) continue; const a = vid(i, j), b = vid(i + 1, j), c = vid(i, j + 1), d = vid(i + 1, j + 1); idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(idx);
    const k = { water: [0x2aa9e0, 0x7df0e0, 0], oasis: [0x12a3b8, 0x8df5d5, 0], ice: [0x8fc8f0, 0xf0fbff, 2], lava: [0xff4a0a, 0xffc22e, 1] }[L.kind], mode = k[2];
    const mat = new THREE.ShaderMaterial({ transparent: true, uniforms: { uTime: U.uTime, uStorm: U.uStorm, uA: { value: new THREE.Color(k[0]) }, uB: { value: new THREE.Color(k[1]) }, uSky: { value: new THREE.Color(this.biome.sky[1]) }, uSunDir: U.uSunDir }, defines: { MODE: mode },
      vertexShader: `attribute float aD; varying float vD; varying vec3 vW; uniform float uTime; void main(){ vD=aD; vec3 p=position; p.y+=sin(uTime*1.5+p.x*.5+p.z*.4)*.05; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying float vD; varying vec3 vW; uniform float uTime; uniform vec4 uStorm; uniform vec3 uA,uB,uSky,uSunDir; ${NOISE}
      void main(){ vec2 p=vW.xz; vec3 c; float a=1.;
      #if MODE==1
        float n=fbm(p*.35+vec2(uTime*.12,uTime*.07)+fbm(p*.5-uTime*.1)); float cr=smoothstep(.42,.62,n); c=mix(uB*1.9,uA*.55,cr); c=mix(c,vec3(.13,.04,.05),smoothstep(.55,.72,n)); c+=uB*smoothstep(.5,.0,vD)*.9;
      #elif MODE==2
        float n=fbm(p*.25), k=abs(vn(p*.5+n*3.)-.5); c=mix(uA,uB,.35+.5*n); c=mix(c,vec3(1.),smoothstep(.035,.0,k)*.7); c=mix(c,vec3(1.),smoothstep(.6,.0,vD));
      #else
        float n=fbm(p*.5+vec2(uTime*.25,-uTime*.18)), m=fbm(p*.9-vec2(uTime*.2,uTime*.3)+n);
        c=mix(uB,uA,smoothstep(.1,1.7,vD)); vec3 N=normalize(vec3((n-.5)*.7,1.,(m-.5)*.7)); vec3 V=normalize(cameraPosition-vW); float f=pow(1.-max(dot(N,V),0.),4.); c=mix(c,uSky,.12+.6*f); c+=pow(max(dot(reflect(-uSunDir,N),V),0.),90.)*1.6;
        float fo=smoothstep(.42,.0,vD+ (n-.5)*.7); c=mix(c,vec3(1.),fo*.9); c=mix(c,vec3(1.),smoothstep(.69,.72,m)*.5);
        float l=length(p-uStorm.xz); float sw=sin(l*1.6-uTime*9.+atan(p.y-uStorm.z,p.x-uStorm.x)*3.); c=mix(c,vec3(1.),smoothstep(.3,1.,sw)*smoothstep(uStorm.w*1.4,uStorm.w*.3,l)*.7);
        a=.9;
      #endif
        gl_FragColor=vec4(c,a); }` });
    const w = new THREE.Mesh(g, mat); w.renderOrder = 1; this.root.add(w);
    if (L.ch) { // fall off the rim
      const R = this.rb(L.a), fx = Math.cos(L.a), fz = Math.sin(L.a), n = 24, W = 5.2, p2 = [], u2 = [], i2 = []; for (let i = 0; i <= n; i++) { const t = i / n, out = R - 1 + Math.pow(t, 0.55) * 8, y = L.y - t * t * 70 - t * 3 + 0.02; for (const s of [-1, -0.33, 0.33, 1]) { const ww = W * (1 - t * 0.25); p2.push(fx * (out + (1 - s * s) * 0.8) - fz * s * ww, y, fz * (out + (1 - s * s) * 0.8) + fx * s * ww); u2.push(s, t); } if (i < n) for (let k2 = 0; k2 < 3; k2++) { const a = i * 4 + k2; i2.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); } }
      const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(u2, 2)); g2.setIndex(i2);
      this.root.add(new THREE.Mesh(g2, new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { uTime: U.uTime, uA: { value: new THREE.Color(k[0]) }, uB: { value: new THREE.Color(mode ? k[1] : 0xffffff) }, uL: { value: mode === 1 ? 1.7 : 1 } }, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vU; uniform float uTime,uL; uniform vec3 uA,uB; ${NOISE} void main(){ float n=fbm(vec2(vU.x*7.,vU.y*9.-uTime*1.6)); float s=smoothstep(.35,.65,n); vec3 c=mix(uA,uB,s)*uL; float a=smoothstep(1.,.75,abs(vU.x)+(n-.5)*.3)*smoothstep(1.,.45,vU.y); gl_FragColor=vec4(c,a*.92); }` })));
    }
  }
  // ---- placement ----
  free(x, z, r, pad = 0.4) { if (!this.inside(x, z, r + 3) || !this.dry(x, z, 0.25)) return false; const R = Math.ceil((r + 18) / CELL), ci = this.ci(x), cj = this.ci(z); for (let j = Math.max(0, cj - R); j <= Math.min(GRID - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(GRID - 1, ci + R); i++) for (const o of this.grid[j * GRID + i]) if (hyp(o.x - x, o.z - z) < o.r + r + pad) return false; return true; }
  ci(v) { return clamp(Math.floor(v / CELL + GRID / 2), 0, GRID - 1); }
  place(name, x, z, ry = this.rng() * TAU, s = 1, pad, force) {
    const d = PREFABS[name](this.rng), r = d.r * s; if (!force && !this.free(x, z, r, pad)) return null; const y = this.h(x, z), c = Math.cos(ry), sn = Math.sin(ry), ids = [], C = new THREE.Color(), loc = [];
    const parts = d.parts.map((p, i) => [p, i]); const spin = d.spin ? new Set(d.spin) : null; parts.sort((a, b) => b[0][2] - a[0][2]);
    const vr = d.parts.length === 1 ? 0.9 + this.rng() * 0.2 : 1; let hgt = 0;
    for (const [p, i] of parts) { const id = this.pieces.alloc(p[0]); if (id < 0) break; const px = (p[1] * c + p[3] * sn) * s, pz = (-p[1] * sn + p[3] * c) * s, t = [x + px, y + p[2] * s - 0.04, z + pz, p[9] || 0, p[4] + ry, p[10] || 0, p[5] * s, p[6] * s, p[7] * s]; if (p[8]) { C.set(p[8]); } else C.setScalar(1); this.pieces.tint(id, C.r * vr, C.g * vr, C.b * vr); this.pieces.set(id, ...t); ids.push(id); loc.push(t); hgt = Math.max(hgt, p[2] * s + this.pieces.size(id) * p[6] * s * 1.4); if (spin && spin.has(i)) this.spinners.push({ id, t, s: 0.9 }); }
    const o = { name, x, y, z, r, h: hgt, tier: d.tier, hold: TIER_HOLD[d.tier] * s, max: TIER_HOLD[d.tier] * s, xp: TIER_XP[d.tier] * (d.xpMul || 1), ids, loc, n: ids.length, kind: d.kind || '', dead: false, shake: 0, cell: this.ci(z) * GRID + this.ci(x), k: this.rng() * 9 };
    this.objs.push(o); this.grid[o.cell].push(o); return o;
  }
  remove(o) { o.dead = true; const g = this.grid[o.cell], i = g.indexOf(o); if (i >= 0) { g[i] = g[g.length - 1]; g.pop(); } this.shaking.delete(o); }
  query(x, z, r, fn) { const R = r + 17, a = this.ci(x - R), b = this.ci(x + R), c = this.ci(z - R), d = this.ci(z + R); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const g = this.grid[j * GRID + i]; for (let k = g.length - 1; k >= 0; k--) { const o = g[k]; if (!o) continue; const dd = hyp(o.x - x, o.z - z); if (dd < r + o.r) fn(o, dd); } } }
  populate() {
    const r = this.rng, b = this.biome, L = b.landmark; this.landmark = this.place(L, 0, -8, 0, 1, 0, true);
    for (const v of this.villages) { // ring of homes around each square
      const q = r.pick(b.plaza); this.place(q, v.x, v.z, r() * TAU); this.place(r.pick(b.plaza), v.x + 5, v.z - 2);
      let n = 0; for (let ring = 0; ring < 2; ring++) { const rad = v.r * (ring ? 1.02 : 0.63), cnt = ring ? 11 : 6, off = r() * 6; for (let i = 0; i < cnt; i++) { const a = off + i / cnt * TAU, x = v.x + Math.cos(a) * rad + r.range(-1, 1), z = v.z + Math.sin(a) * rad + r.range(-1, 1); const o = this.place(r.pick(ring ? b.homes : b.homes.slice(0, 3)), x, z, Math.atan2(v.x - x, v.z - z) + r.range(-0.12, 0.12), 1, 0.8); if (o) { n++; for (let k = 0; k < 3; k++) { const t = r() * TAU; this.place(r.pick(b.yard), x + Math.cos(t) * (o.r + 1), z + Math.sin(t) * (o.r + 1), t, 1, 0.1); } } } }
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; this.place(b.lamp, v.x + Math.cos(a) * v.r * 0.38, v.z + Math.sin(a) * v.r * 0.38, a, 1, 0.1); }
    }
    for (const f of this.fields) { const c = Math.cos(f.a), s = Math.sin(f.a), at = (u, v) => [f.x + u * c + v * s, f.z - u * s + v * c]; for (let v = -f.d / 2 + 0.8; v < f.d / 2; v += 1.2) for (let u = -f.w / 2 + 0.7; u < f.w / 2; u += f.crop === 'wheat' ? 0.95 : 1.45) { const [x, z] = at(u, v); this.place(f.crop, x + r.range(-0.1, 0.1), z, r() * 6, r.range(0.85, 1.2), -0.3); }
      for (let u = -f.w / 2; u <= f.w / 2 - 1; u += 2.25) for (const v of [-f.d / 2 - 0.7, f.d / 2 + 0.7]) { if (r.chance(0.12)) continue; const [x, z] = at(u + 1, v); this.place(b.fence, x, z, f.a, 1, -0.5); } for (let v = -f.d / 2; v <= f.d / 2 - 1; v += 2.25) { const [x, z] = at(-f.w / 2 - 0.5, v + 1); this.place(b.fence, x, z, f.a + Math.PI / 2, 1, -0.5); } if (r.chance(0.6)) { const [x, z] = at(0, 0); this.place(b.id === 'meadow' ? 'scarecrow' : r.pick(b.yard), x, z, 0, 1.2, -1); } }
    const sp = (names, n, rad, cond, smin = 0.85, smax = 1.25, pad) => { let c = 0; for (let t = 0; t < n * 6 && c < n; t++) { const a = r() * TAU, d = Math.sqrt(r()) * rad, x = Math.cos(a) * d, z = Math.sin(a) * d; if (cond && !cond(x, z)) continue; if (this.place(r.pick(names), x, z, undefined, r.range(smin, smax), pad)) c++; } };
    const away = (x, z) => hyp(x - this.start.x, z - this.start.z) > 16, far = (x, z) => hyp(x - this.start.x, z - this.start.z) > 30;
    sp(b.bigs, 44, 176, far, 0.95, 1.2, 1.5); if (b.landmark2 !== L || 1) for (let t = 0; t < 40; t++) { const a = r() * TAU, d = r.range(110, 150); if (far(Math.cos(a) * d, Math.sin(a) * d) && this.place(b.landmark2, Math.cos(a) * d, Math.sin(a) * d, undefined, b.landmark2 === L ? 0.62 : 1, 1)) break; }
    const forest = (x, z) => away(x, z) && fbm(x * 0.03 + 50, z * 0.03 + 50, this.hs + 4, 2) > 0.52; sp(b.trees, 560, 185, forest, 0.8, 1.35, -0.25); sp(b.trees, 120, 185, away, 0.9, 1.3);
    sp(b.mid, 360, 185, (x, z) => away(x, z) || r.chance(0.25)); sp(b.yard, 100, 185, away);
    for (let i = 0; i < 120; i++) { const a = r() * TAU, d = r.range(3, 26); this.place(r.pick(b.small), this.start.x + Math.cos(a) * d, this.start.z + Math.sin(a) * d, undefined, r.range(0.9, 1.3), 0.1); } for (let i = 0; i < 26; i++) { const a = r() * TAU, d = r.range(9, 30); this.place(r.pick(['barrel', 'crate', ...b.mid]), this.start.x + Math.cos(a) * d, this.start.z + Math.sin(a) * d, undefined, 1, 0.2); }
    // flower clusters everywhere
    for (let c = 0; c < 230; c++) { const a = r() * TAU, d = Math.sqrt(r()) * 180, x = Math.cos(a) * d, z = Math.sin(a) * d, n = r.pick(b.small); for (let i = 0; i < 6; i++) this.place(n, x + r.range(-3, 3), z + r.range(-3, 3), undefined, r.range(0.9, 1.4), 0); }
    let ch = 0; for (let t = 0; t < 200 && ch < 10; t++) { const a = r() * TAU, d = r.range(30, 170); if (far(Math.cos(a) * d, Math.sin(a) * d) && this.place('chest', Math.cos(a) * d, Math.sin(a) * d)) ch++; }
    // where living things start
    for (const v of this.villages) for (let i = 0; i < 9; i++) this.critterSpawns.push({ t: r.pick(b.folk), x: v.x + r.range(-12, 12), z: v.z + r.range(-12, 12), folk: 1 });
    for (let c = 0; c < 24; c++) { const a = r() * TAU, d = r.range(25, 168), t = r.pick(b.animals), n = r.int(3, 6), x = Math.cos(a) * d, z = Math.sin(a) * d; for (let i = 0; i < n; i++) this.critterSpawns.push({ t, x: x + r.range(-5, 5), z: z + r.range(-5, 5) }); }
    for (let i = 0; i < 8; i++) this.critterSpawns.push({ t: i % 2 ? b.animals[1] : b.folk[2], x: this.start.x + r.range(-14, 14), z: this.start.z + r.range(-22, 2), folk: i % 2 ? 0 : 1 });
    this.total = this.objs.length;
  }
  buildGrass() {
    const b = this.biome, r = makeRng(this.seed + 9), n = Math.floor(this.q.grass * b.grassAmt); if (!n) return;
    const B = 7, pos = [], nrm = [], k = []; for (let i = 0; i < B; i++) { const a = i * 2.4, rr = 0.16 * Math.sqrt(i), x = Math.cos(a) * rr * 1.5, z = Math.sin(a) * rr * 1.5, w = 0.075, h = 0.34 + (i % 3) * 0.12, c = Math.cos(a * 1.7) * w, s = Math.sin(a * 1.7) * w, lx = Math.cos(a) * 0.16, lz = Math.sin(a) * 0.16; pos.push(x - c, 0, z - s, x + c, 0, z + s, x + lx, h, z + lz); k.push(0, 0, 1); nrm.push(0, 1, 0, 0, 1, 0, 0, 1, 0); }
    const secs = 9, E = 192, buckets = Array.from({ length: secs * secs }, () => []), gc = b.grass.map(hex);
    for (let i = 0; i < n; i++) { const x = r.range(-E, E), z = r.range(-E, E); if (!this.inside(x, z, 1.2) || !this.dry(x, z, 0.6)) continue; const c = this.groundCol(x, z), G = hex(b.ground); const dist = Math.abs(c[0] / 255 - G[0]) + Math.abs(c[1] / 255 - G[1]) + Math.abs(c[2] / 255 - G[2]); if (dist > 0.52) continue; const f = fbm(x * 0.05, z * 0.05, 77, 2); if (b.grassAmt < 0.5 && f < 0.5) continue; const t = r(); buckets[Math.floor((z + E) / (2 * E) * secs) * secs + Math.floor((x + E) / (2 * E) * secs)].push(x, z, r() * TAU, r.range(0.75, 1.35) * (0.75 + f * 0.6), lerp(c[0] / 255, lerp(gc[0][0], gc[1][0], t), 0.55), lerp(c[1] / 255, lerp(gc[0][1], gc[1][1], t), 0.55), lerp(c[2] / 255, lerp(gc[0][2], gc[1][2], t), 0.55)); }
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...U, uLit: { value: new THREE.Color() }, uFade: { value: 90 } }, fog: true,
      vertexShader: `attribute vec4 iP; attribute vec3 iC; attribute float aK; varying vec3 vC; varying vec3 vWP; varying float vK; uniform float uTime,uWorld,uFade; uniform vec4 uStorm; uniform sampler2D uScar;
#include <fog_pars_vertex>
      void main(){ vec3 ip=vec3(iP.x, position.y, iP.y); float sc=texture2D(uScar, iP.xy/(uWorld*2.)+.5).r; float s=iP.w*(1.-smoothstep(.15,.5,sc)); float cd=distance(cameraPosition, vec3(iP.x,iC.r*0.,iP.y)); s*=mix(1.,1.7,smoothstep(30.,90.,cd)); float c=cos(iP.z), n=sin(iP.z); vec3 p=vec3(position.x*c-position.z*n, position.y, position.x*n+position.z*c)*s; vec3 w=vec3(iP.x+p.x, p.y+aYv(), iP.y+p.z);
        float ph=w.x*.16+w.z*.12; float g=sin(uTime*1.8+ph)*.5+sin(uTime*3.1+ph*2.3)*.25; w.xz+=aK*s*vec2(g*.22+.08,g*.12);
        vec2 d=w.xz-uStorm.xz; float l=length(d)+.01; float k=smoothstep(uStorm.w*2.,uStorm.w*.3,l); w.xz+=aK*s*k*(vec2(-d.y,d.x)/l*.6-d/l*.35)*(1.+.4*sin(uTime*16.+ph*8.)); w.y-=aK*s*k*.15;
        vC=iC; vK=aK; vWP=w; vec4 mvPosition=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
      }`.replace('aYv()', 'iY').replace('attribute vec3 iC;', 'attribute vec3 iC; attribute float iY;'),
      fragmentShader: `varying vec3 vC; varying vec3 vWP; varying float vK; uniform vec3 uLit; uniform float uTime,uCloudSh;
#include <common>
      #include <fog_pars_fragment>
      ${NOISE} void main(){ float cs=smoothstep(.42,.66,fbm(vWP.xz*.011+uTime*vec2(.012,.007))); vec3 c=pow(vC,vec3(2.2))*uLit*(.72+.55*vK)*(1.-uCloudSh*cs); gl_FragColor=vec4(c,1.);
      #include <fog_fragment>
      }` });
    this.grassMat = mat;
    for (let s = 0; s < buckets.length; s++) { const a = buckets[s], m = a.length / 7; if (!m) continue; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1)); const P = new Float32Array(m * 4), C = new Float32Array(m * 3), Y = new Float32Array(m); for (let i = 0; i < m; i++) { const o = i * 7; P.set([a[o], a[o + 1], a[o + 2], a[o + 3]], i * 4); C.set([a[o + 4], a[o + 5], a[o + 6]], i * 3); Y[i] = this.h(a[o], a[o + 1]) - 0.03; } g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 3)); g.setAttribute('iY', new THREE.InstancedBufferAttribute(Y, 1)); g.instanceCount = m; const cx = -E + (s % secs + 0.5) * 2 * E / secs, cz = -E + (Math.floor(s / secs) + 0.5) * 2 * E / secs; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, 0, cz), E / secs * 1.5 + 6); this.root.add(new THREE.Mesh(g, mat)); }
  }
  // the storm's path of destruction, accumulated in a texture the ground and grass both read
  buildScar() {
    this.scarRT = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.UnsignedByteType, depthBuffer: false }); U.uScar.value = this.scarRT.texture;
    this.scarScene = new THREE.Scene(); this.scarCam = new THREE.OrthographicCamera(-215, 215, -215, 215, -10, 10); this.scarCam.position.set(0, 1, 0);
    this.dab = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uP: { value: new THREE.Vector4() } }, vertexShader: 'uniform vec4 uP; varying vec2 v; void main(){ v=position.xy; gl_Position=vec4((uP.xy+position.xy*uP.z)/215.,0.,1.); }', fragmentShader: 'varying vec2 v; uniform vec4 uP; void main(){ float a=smoothstep(1.,.1,length(v))*uP.w; gl_FragColor=vec4(a,a,a,1.); }' }));
    this.dab.frustumCulled = false; this.scarScene.add(this.dab); const o = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(this.scarRT); this.renderer.setClearColor(0, 1); this.renderer.clear(); this.renderer.setRenderTarget(o); this.scars = [];
  }
  scar(x, z, r, a = 1) { if (this.scars.length < 24) this.scars.push([x, z, r, a]); }
  flushScar() { if (!this.scars.length) return; const R = this.renderer, o = R.getRenderTarget(), ac = R.autoClear; R.autoClear = false; R.setRenderTarget(this.scarRT); for (const s of this.scars) { this.dab.material.uniforms.uP.value.set(s[0], s[1], s[2], s[3]); R.render(this.scarScene, this.scarCam); } R.setRenderTarget(o); R.autoClear = ac; this.scars.length = 0; }
  dispose() { this.pieces.dispose(); this.scene.remove(this.root); this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); this.gTex.dispose(); this.hTex.dispose(); this.scarRT.dispose(); }
}
