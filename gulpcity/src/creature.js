// Kaiju factory: a signed-distance sculpture is meshed with surface nets, auto-skinned to a skeleton,
// then animated procedurally (foot IK, tail springs, jaw, look-at).
import * as THREE from 'three';
import { clamp, lerp, damp, dampA, smooth, TAU, wrapA, rand } from './util.js';
import { G } from './geo.js';
import { U, makeToyMaterial } from './material.js';

const BONES = { hips: [null, 0, 0.33, -0.02], chest: ['hips', 0, 0.5, 0.01], neck: ['chest', 0, 0.63, 0.03], head: ['neck', 0, 0.72, 0.05], jaw: ['head', 0, 0.705, 0.1],
  armL: ['chest', 0.15, 0.55, 0.06], foreL: ['armL', 0.215, 0.46, 0.1], armR: ['chest', -0.15, 0.55, 0.06], foreR: ['armR', -0.215, 0.46, 0.1],
  thighL: ['hips', 0.115, 0.3, 0], shinL: ['thighL', 0.14, 0.17, 0.05], footL: ['shinL', 0.14, 0.05, 0], thighR: ['hips', -0.115, 0.3, 0], shinR: ['thighR', -0.14, 0.17, 0.05], footR: ['shinR', -0.14, 0.05, 0],
  tail1: ['hips', 0, 0.26, -0.13], tail2: ['tail1', 0, 0.19, -0.27], tail3: ['tail2', 0, 0.145, -0.41], tail4: ['tail3', 0, 0.115, -0.54], tail5: ['tail4', 0, 0.1, -0.66] };

// prim: [bone, 'e', x,y,z, rx,ry,rz]  |  [bone, 'c', x1,y1,z1, r1, x2,y2,z2, r2]   optional trailing {c:color, k:blend, n:1 subtract}
const mirror = (p) => p.flatMap((a) => { if (!a[0].endsWith('L')) return [a]; const b = [...a]; b[0] = a[0].slice(0, -1) + 'R'; b[2] = -b[2]; if (b[1] === 'c') b[6] = -b[6]; return [a, b]; });
function sdPrim(a, x, y, z) {
  if (a[1] === 'e') { const px = (x - a[2]) / a[5], py = (y - a[3]) / a[6], pz = (z - a[4]) / a[7]; const k0 = Math.sqrt(px * px + py * py + pz * pz); const qx = px / a[5], qy = py / a[6], qz = pz / a[7]; const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1e-6; return (k0 * (k0 - 1)) / k1; }
  const dx = a[6] - a[2], dy = a[7] - a[3], dz = a[8] - a[4], px = x - a[2], py = y - a[3], pz = z - a[4]; const h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz));
  return Math.hypot(px - dx * h, py - dy * h, pz - dz * h) - lerp(a[5], a[9], h);
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

export function sculpt(prims, cell, paint, boneNames) {
  const opt = prims.map((a) => (typeof a[a.length - 1] === 'object' ? a[a.length - 1] : {}));
  const f = (x, y, z) => { let d = 1e3; for (let i = 0; i < prims.length; i++) { const s = sdPrim(prims[i], x, y, z); d = smin(d, s, opt[i].k || 0.045); } return d; };
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const a of prims) { const pts = a[1] === 'e' ? [[a[2], a[3], a[4], a[5], a[6], a[7]]] : [[a[2], a[3], a[4], a[5], a[5], a[5]], [a[6], a[7], a[8], a[9], a[9], a[9]]]; for (const p of pts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k] - p[k + 3] - cell * 3); hi[k] = Math.max(hi[k], p[k] + p[k + 3] + cell * 3); } }
  const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / cell) + 1), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => i + nx * (j + ny * k);
  // coarse-to-fine: skip 4³ blocks that are far from the surface
  const B = 4; for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = f(lo[0] + (i + 1.5) * cell, lo[1] + (j + 1.5) * cell, lo[2] + (k + 1.5) * cell); const far = Math.abs(d) > cell * 4.6;
    for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) V[id(a, b, c)] = far ? d : f(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell);
  }
  const pos = [], idx = [], map = new Int32Array(nx * ny * nz).fill(-1);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let s = 0, cx = 0, cy = 0, cz = 0, cnt = 0; const v = [];
    for (let q = 0; q < 8; q++) { const d = V[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; v.push(d); if (d < 0) s |= 1 << q; }
    if (s === 0 || s === 255) continue;
    for (let a = 0; a < 8; a++) for (const e of [1, 2, 4]) { if (a & e) continue; const b = a | e; if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); cx += (a & 1) + (e === 1 ? t : 0); cy += ((a >> 1) & 1) + (e === 2 ? t : 0); cz += (a >> 2) + (e === 4 ? t : 0); cnt++; }
    map[id(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + cx / cnt) * cell, lo[1] + (j + cy / cnt) * cell, lo[2] + (k + cz / cnt) * cell);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = V[id(i, j, k)] < 0;
    const face = (b, p, q, r, s2) => { if (a === b) return; const A = map[p], Bq = map[q], C = map[r], D = map[s2]; if (A < 0 || Bq < 0 || C < 0 || D < 0) return; a ? idx.push(A, Bq, C, A, C, D) : idx.push(A, C, Bq, A, D, C); };
    face(V[id(i + 1, j, k)] < 0, id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k));
    face(V[id(i, j + 1, k)] < 0, id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k), id(i, j, k - 1));
    face(V[id(i, j, k + 1)] < 0, id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k));
  }
  const N = pos.length / 3, nor = new Float32Array(N * 3), col = new Float32Array(N * 3), mat = new Float32Array(N * 3), si = new Uint16Array(N * 4), sw = new Float32Array(N * 4), c = new THREE.Color(), e = cell * 0.6;
  for (let i = 0; i < N; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; let gx, gy, gz, L;
    for (let it = 0; it < 2; it++) { gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); L = Math.hypot(gx, gy, gz) || 1; gx /= L; gy /= L; gz /= L; if (it === 0) { const d = clamp(f(x, y, z), -cell, cell); x -= gx * d; y -= gy * d; z -= gz * d; } }
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; nor[i * 3] = gx; nor[i * 3 + 1] = gy; nor[i * 3 + 2] = gz;
    const ws = new Map(); let own = 0, best = 9;
    prims.forEach((a, j) => { const d = Math.max(0, sdPrim(a, x, y, z)); if (d < best) { best = d; own = j; } const w = 1 / (d + 0.012) ** 4; ws.set(a[0], Math.max(ws.get(a[0]) || 0, w)); });
    const top = [...ws].sort((a, b) => b[1] - a[1]).slice(0, 4), s = top.reduce((a, b) => a + b[1], 0);
    top.forEach(([b, w], j) => { si[i * 4 + j] = boneNames.indexOf(b); sw[i * 4 + j] = w / s; });
    let tw = 0, lw = 0; for (const [b, w] of top) { if (/hips|chest|neck/.test(b)) tw += w / s; if (/tail/.test(b)) lw += w / s; }
    const m = paint(x, y, z, gx, gy, gz, prims[own][0], c, tw, lw) || [0, 0]; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; mat[i * 3] = m[0]; mat[i * 3 + 1] = m[1];
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(mat, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(idx); return g;
}

// ---------------------------------------------------------------- species
const bodyPrims = (s = {}) => { const f = s.fat || 1, t = s.tail || 1; return [
  ['hips', 'e', 0, 0.335, -0.01, 0.17 * f, 0.155, 0.165 * f], ['chest', 'e', 0, 0.49, 0.02, 0.15 * f, 0.14, 0.135 * f], ['neck', 'c', 0, 0.58, 0.02, 0.11, 0, 0.68, 0.04, 0.1],
  ['armL', 'c', 0.13, 0.55, 0.05, 0.058, 0.215, 0.46, 0.1, 0.045], ['foreL', 'c', 0.215, 0.46, 0.1, 0.045, 0.215, 0.42, 0.185, 0.046, { k: 0.02 }],
  ['thighL', 'c', 0.105, 0.3, 0, 0.1, 0.14, 0.18, 0.045, 0.075], ['shinL', 'c', 0.14, 0.17, 0.04, 0.068, 0.14, 0.06, 0.0, 0.055], ['footL', 'e', 0.145, 0.042, 0.05, 0.072, 0.045, 0.105],
  ['tail1', 'c', 0, 0.3, -0.1, 0.125 * t, 0, 0.2, -0.27, 0.095 * t], ['tail2', 'c', 0, 0.2, -0.27, 0.095 * t, 0, 0.145, -0.41, 0.07 * t], ['tail3', 'c', 0, 0.145, -0.41, 0.07 * t, 0, 0.115, -0.54, 0.05 * t], ['tail4', 'c', 0, 0.115, -0.54, 0.05 * t, 0, 0.1, -0.66, 0.034 * t], ['tail5', 'c', 0, 0.1, -0.66, 0.034 * t, 0, 0.1, -0.78, 0.016 * t]]; };
const C = (h) => new THREE.Color(h);
const painter = (pal) => { const a = C(pal.body), b = C(pal.belly), d = C(pal.dark), sp = C(pal.spot || pal.dark);
  return (x, y, z, nx, ny, nz, bone, c, tw, lw) => {
    c.copy(a); c.lerp(d, smooth(0.1, 0.9, ny) * 0.55 * (bone === 'footL' || bone === 'footR' ? 0.3 : 1));
    const stripe = Math.sin(z * 34 + Math.abs(x) * 20) * 0.5 + 0.5; if (pal.stripes && ny > -0.1) c.lerp(sp, smooth(0.62, 0.78, stripe) * smooth(0.0, 0.5, ny + 0.25) * 0.8);
    if (pal.spots) { const q = Math.sin(x * 38 + 1) * Math.sin(y * 34) * Math.sin(z * 36 + 2); c.lerp(sp, smooth(0.28, 0.36, q) * 0.85); }
    const isB = Math.max(smooth(0.2, 0.4, nz - Math.abs(nx) * 0.6) * smooth(0.45, 0.7, tw), smooth(0.3, 0.55, -ny) * smooth(0.45, 0.7, lw));
    if (isB) { const seg = 0.9 + 0.1 * smooth(0.25, 0.4, Math.abs(((y * 17) % 1) - 0.5) * 2); c.lerp(new THREE.Color().copy(b).multiplyScalar(seg), isB); }
    return [0, pal.gloss ?? 0.25];
  }; };

const plates = (pal, sc, list, shape) => (g, side) => {};
export const SPECIES = {
  rekko: { nose: [0.028, 0.825, 0.3], pal: { body: '#3fbf6b', belly: '#ffe9a8', dark: '#1d8a63', plate: '#ff7a2e', eye: '#ffb61e', spot: '#1f9a74', stripes: true, tongue: '#ff6a7d', claw: '#fff3dc', breath: '#4de8ff', breath2: '#2a7bff' },
    head: [['head', 'e', 0, 0.79, 0.04, 0.145, 0.125, 0.14], ['head', 'e', 0, 0.775, 0.19, 0.108, 0.072, 0.115], ['head', 'e', 0, 0.8, 0.265, 0.07, 0.045, 0.05], ['head', 'c', 0.07, 0.87, 0.1, 0.045, 0.03, 0.86, 0.17, 0.03], ['head', 'c', -0.07, 0.87, 0.1, 0.045, -0.03, 0.86, 0.17, 0.03]],
    jaw: { y: -0.015, z: 0.1, w: 0.095, l: 0.14 }, eye: { x: 0.098, y: 0.845, z: 0.115, r: 0.043 }, plates: 'dorsal', body: {} },
  mochi: { pal: { body: '#ffd9c2', belly: '#fffaf2', dark: '#ff9f7a', plate: '#ff5d8f', eye: '#5fd6ff', spot: '#ff8f5e', stripes: true, tongue: '#ff7a9c', claw: '#ffffff', gloss: 0.1, breath: '#ffe44d', breath2: '#ff9d1e' },
    head: [['head', 'e', 0, 0.8, 0.05, 0.19, 0.155, 0.15], ['head', 'e', 0.045, 0.755, 0.18, 0.055, 0.045, 0.045], ['head', 'e', -0.045, 0.755, 0.18, 0.055, 0.045, 0.045], ['head', 'c', 0.115, 0.88, 0.03, 0.07, 0.155, 1.0, 0.02, 0.016, { k: 0.02 }], ['head', 'c', -0.115, 0.88, 0.03, 0.07, -0.155, 1.0, 0.02, 0.016, { k: 0.02 }]],
    jaw: { y: 0.0, z: 0.085, w: 0.075, l: 0.1 }, eye: { x: 0.1, y: 0.825, z: 0.165, r: 0.047, cute: 1 }, plates: 'tuft', body: { tail: 0.72, fat: 1.02 }, cat: true },
  bolder: { nose: [0.035, 0.79, 0.262], pal: { body: '#e0b35a', belly: '#fff0c4', dark: '#a5713a', plate: '#3f8f6a', eye: '#ff6a3d', spot: '#8a5a30', spots: true, tongue: '#ff7766', claw: '#4a3a30', breath: '#a6ff4d', breath2: '#2fbf4f' },
    head: [['head', 'e', 0, 0.77, 0.07, 0.125, 0.115, 0.14], ['head', 'e', 0, 0.755, 0.2, 0.095, 0.068, 0.075], ['head', 'c', 0, 0.78, 0.25, 0.045, 0, 0.725, 0.29, 0.02]],
    jaw: { y: -0.02, z: 0.1, w: 0.085, l: 0.12 }, eye: { x: 0.095, y: 0.82, z: 0.13, r: 0.038 }, plates: 'shell', body: { fat: 1.18, tail: 0.85 } },
  lotl: { nose: [0.03, 0.79, 0.25], pal: { body: '#ff9ec7', belly: '#ffe6f1', dark: '#ff6fb0', plate: '#9a5cff', eye: '#2b2140', spot: '#ff77b4', spots: true, tongue: '#d9366f', claw: '#ffd0e6', gloss: 0.6, breath: '#9fefff', breath2: '#5aa8ff' },
    head: [['head', 'e', 0, 0.78, 0.07, 0.2, 0.125, 0.15], ['head', 'e', 0, 0.765, 0.17, 0.15, 0.075, 0.085]],
    jaw: { y: 0.0, z: 0.085, w: 0.125, l: 0.11 }, eye: { x: 0.15, y: 0.82, z: 0.15, r: 0.034, dot: 1 }, plates: 'gills', body: { tail: 1.05 } },
  nova: { nose: [0.022, 0.823, 0.33], pal: { body: '#4a3fa8', belly: '#ffc46b', dark: '#2b2270', plate: '#ffd23f', eye: '#ffef5e', spot: '#7c5cff', stripes: true, tongue: '#ff5470', claw: '#ffe08a', gloss: 0.45, breath: '#ff8cf2', breath2: '#8a3dff' },
    head: [['head', 'e', 0, 0.79, 0.04, 0.13, 0.115, 0.14], ['head', 'e', 0, 0.77, 0.2, 0.09, 0.06, 0.14], ['head', 'c', 0.08, 0.86, -0.0, 0.05, 0.16, 0.99, -0.14, 0.012, { k: 0.02 }], ['head', 'c', -0.08, 0.86, -0.0, 0.05, -0.16, 0.99, -0.14, 0.012, { k: 0.02 }], ['head', 'e', 0, 0.8, 0.31, 0.05, 0.035, 0.035]],
    jaw: { y: -0.02, z: 0.1, w: 0.078, l: 0.17 }, eye: { x: 0.088, y: 0.835, z: 0.11, r: 0.038 }, plates: 'dorsal', wings: true, body: { tail: 1.05, fat: 0.95 } },
};
SPECIES.mecha = { nose: [0.028, 0.825, 0.3], pal: { body: '#aeb9cc', belly: '#4b5468', dark: '#7f8ba3', plate: '#ff3048', eye: '#ff2030', tongue: '#ff5030', claw: '#39404f', gloss: 0.9, breath: '#ff5a3d', breath2: '#ff1f4a' }, head: SPECIES.rekko.head, jaw: SPECIES.rekko.jaw, eye: SPECIES.rekko.eye, plates: 'dorsal', body: {}, mecha: true };

const geoCache = {};
const boneNames = Object.keys(BONES);
function makeMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }); const u = { uHit: { value: 0 }, uHitC: { value: new THREE.Color('#fff') }, uCharge: { value: 0 }, uChC: { value: new THREE.Color('#4de8ff') } };
  m.userData.u = u;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u, { uRim: U.uRim, uTime: U.uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMat; varying vec3 vMat; varying vec3 vO; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat; vO = position; vON = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMat, vO, vON; uniform float uHit, uCharge, uTime; uniform vec3 uHitC, uRim, uChC;
      vec2 cel(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); vec2 o = fract(sin(vec2(dot(i + g, vec2(127.1, 311.7)), dot(i + g, vec2(269.5, 183.3)))) * 43758.5); float d = length(g + 0.1 + o * 0.8 - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return vec2(a, b); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 an = abs(vON); vec2 q = an.x > an.y && an.x > an.z ? vO.yz : an.y > an.z ? vO.xz : vO.xy; vec2 c = cel(q * 30.0); float e = smoothstep(0.0, 0.22, c.y - c.x); diffuseColor.rgb *= mix(1.0, mix(0.8, 1.05, e), 0.75 * step(vMat.x, 0.01)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.85, 0.18, vMat.y);')
      .replace('#include <emissivemap_fragment>', `{ float f = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.6); totalEmissiveRadiance += (uRim * 0.5 + vColor.rgb * 0.5) * f * 0.35; }
        totalEmissiveRadiance += vColor.rgb * vMat.x * 2.5 + uChC * uCharge * vMat.z * (2.2 + sin(uTime * 40.0 + vO.y * 30.0));
        totalEmissiveRadiance = mix(totalEmissiveRadiance, uHitC * 1.6, uHit * 0.7);`); };
  return m;
}

export class Kaiju {
  constructor(key, opts = {}) {
    const sp = (this.sp = SPECIES[key]), pal = (this.pal = { ...sp.pal, ...(opts.pal || {}) }); this.key = key;
    this.group = new THREE.Group(); this.inner = new THREE.Group(); this.group.add(this.inner);
    this.mat = makeMat(); this.mat.userData.u.uChC.value.set(pal.breath); if (sp.mecha) this.mat.metalness = 0.75;
    const bones = (this.b = {}), rest = (this.rest = {});
    for (const n of boneNames) { const [p, x, y, z] = BONES[n]; const b = new THREE.Bone(); b.name = n; const q = p ? BONES[p] : [0, 0, 0, 0]; b.position.set(x - q[1], y - q[2], z - q[3]); rest[n] = b.position.clone(); bones[n] = b; p ? bones[p].add(b) : this.inner.add(b); }
    const ck = key + JSON.stringify(opts.pal || '');
    const geo = geoCache[ck] || (geoCache[ck] = sculpt(mirror([...bodyPrims(sp.body), ...sp.head]), opts.cell || 0.0135, painter(pal), boneNames));
    this.mesh = new THREE.SkinnedMesh(geo, this.mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.inner.add(this.mesh);
    this.inner.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(boneNames.map((n) => bones[n])), new THREE.Matrix4());
    this.details(sp, pal);
    this.phase = 0; this.tailYaw = [0, 0, 0, 0, 0]; this.tv = [0, 0, 0, 0, 0]; this.lastYaw = 0; this.blink = 2; this.t = rand(10);
    this.st = { jaw: 0, atk: 0, atkSide: 1, spin: 0, squash: 1, sqV: 0, roar: 0, lean: 0, look: 0, hit: 0, charge: 0, air: 0, breath: 0, dash: 0, chew: 0 };
  }
  attach(bone, g, cast = true) { const p = BONES[bone]; const geo = g instanceof G ? g.build() : g; geo.translate(-p[1], -p[2], -p[3]); const m = new THREE.Mesh(geo, this.mat); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; this.b[bone].add(m); return m; }
  details(sp, pal) {
    // jaw
    const J = sp.jaw, jb = BONES.jaw, g = new G();
    const jy = jb[2] + J.y, jz = jb[3];
    g.add(jawGeo(J.w, J.l, 0.045), 0, jy, jz, pal.body, { gloss: pal.gloss ?? 0.25 });
    g.add(jawGeo(J.w * 0.86, J.l * 0.93, 0.02), 0, jy + 0.012, jz, '#8c2440'); g.add(jawGeo(J.w * 0.5, J.l * 0.8, 0.02), 0, jy + 0.022, jz, pal.tongue, { gloss: 0.7 });
    const tooth = (G2, x, y, z, s, up) => G2.cone(0.0125 * s, 0.036 * s, x, y, z, '#fffbe8', { seg: 6, rx: up ? 0 : Math.PI, gloss: 0.5 });
    for (let i = 0; i < 9; i++) { const a = ((i / 8) * 2 - 1) * 1.35; tooth(g, Math.sin(a) * J.w * 0.84, jy + 0.026, jz + Math.cos(a) * J.l * 0.88, i % 2 ? 1 : 0.75, true); }
    this.attach('jaw', g);
    const h = new G();
    for (let i = 0; i < 8; i++) { const a = ((i / 7) * 2 - 1) * 1.25; tooth(h, Math.sin(a) * J.w * 0.95, jy + 0.03, jz + Math.cos(a) * J.l * 1.0, i === 1 || i === 6 ? 1.5 : 0.9, false); }
    // eyes
    const e = sp.eye;
    for (const s of [-1, 1]) {
      const ex = e.x * s, yaw = s * (e.cute ? 0.35 : 0.62);
      h.at(ex, e.y, e.z, yaw, 1, () => {
        if (e.dot) { h.sph(e.r, 0, 0, 0, '#1c1430', { seg: 14, gloss: 1 }); h.sph(e.r * 0.34, s * -0.008, e.r * 0.45, e.r * 0.72, '#ffffff', { glow: 0.35, seg: 8 }); return; }
        h.sph(e.r * 1.12, 0, 0, -0.006, pal.dark, { seg: 14 });
        h.sph(e.r, 0, 0, 0.004, sp.mecha ? '#ff2030' : '#ffffff', { seg: 16, gloss: 0.9, glow: sp.mecha ? 1.4 : 0.06 });
        if (sp.mecha) return;
        const k = e.cute ? 0.86 : 0.72; h.sph(e.r * k, 0, 0, e.r * (e.cute ? 0.3 : 0.42), pal.eye, { seg: 16, gloss: 1, glow: 0.15 }); h.sph(e.r * (e.cute ? 0.62 : 0.5), 0, 0, e.r * (e.cute ? 0.62 : 0.7), '#160d22', { seg: 14, gloss: 1, sx: e.cute ? 0.8 : 0.5 }); if (e.cute) h.sph(e.r * 0.13, e.r * 0.2, -e.r * 0.25, e.r * 1.2, '#ffffff', { glow: 0.4, seg: 6 });
        h.sph(e.r * 0.2, -0.006, e.r * 0.36, e.r * (e.cute ? 1.1 : 1.06), '#ffffff', { glow: 0.5, seg: 8 });
      });
      if (!e.dot && !e.cute) h.box(e.r * 2.5, e.r * 0.62, e.r * 1.6, ex * 0.97, e.y + e.r * 0.92, e.z + 0.012, sp.mecha ? '#39404f' : pal.dark, { ry: yaw, rz: s * 0.34, rx: 0.15, ch: 0.012, gloss: 0.3 });
    }
    if (sp.cat) { h.sph(0.02, 0, 0.785, 0.235, '#ff6f91', { sx: 1.3, sy: 0.8, gloss: 0.8 }); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) h.cyl(0.0025, 0.0025, 0.14, s * 0.155, 0.765 + (i - 1) * 0.02, 0.185, '#ffffff', { rz: Math.PI / 2 + s * (i - 1) * 0.18, ry: s * 0.4, seg: 4 }); h.cone(0.036, 0.085, s * 0.136, 0.945, 0.06, '#ff8fab', { rz: -s * 0.32, seg: 8 }); h.sph(0.03, s * 0.15, 0.775, 0.16, '#ff9fb0', { sz: 0.3, ry: s * 0.6 }); } }
    else for (const s of [-1, 1]) h.sph(0.011, s * sp.nose[0], sp.nose[1], sp.nose[2], '#1a1020');
    if (sp.plates === 'gills') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) h.at(s * 0.175, 0.83 + (i - 1) * 0.055, 0.0, 0, 1, () => { h.cyl(0.011, 0.02, 0.15, s * 0.07, 0.03 * (i - 0.4), 0, '#ff5fa8', { rz: -s * (1.2 - i * 0.4), seg: 7 }); for (let k = 0; k < 4; k++) h.sph(0.019, s * (0.03 + k * 0.032) * Math.cos(0.38 - (1.2 - i * 0.4) + 1.2), (0.025 + 0.02 * k) * (i - 0.5) + 0.016, 0, pal.plate, { seg: 7, glow: 0.35 }); });
    this.attach('head', h);
    // claws
    for (const [S, s] of [['L', 1], ['R', -1]]) { const a = new G(), f = new G(); for (let i = -1; i <= 1; i++) { a.cone(0.014, 0.05, s * 0.215 + i * 0.026, 0.412, 0.238, pal.claw, { rx: Math.PI / 2 + 0.3, seg: 7, gloss: 0.6 }); f.cone(0.019, 0.055, s * 0.145 + i * 0.042, 0.022, 0.158 - Math.abs(i) * 0.014, pal.claw, { rx: Math.PI / 2, seg: 7, gloss: 0.6 }); } this.attach('fore' + S, a); this.attach('foot' + S, f); }
    // back decoration – aMat.z channel lights up while charging breath
    const plate = (bone, y, z, s, tilt) => { const q = new G(); q.add(plateGeo(), 0, y, z, pal.plate, { sx: s, sy: s, sz: s, rx: tilt, top: C(pal.plate).lerp(C('#fff'), 0.45), mask: 1, glow: sp.mecha ? 0.5 : 0.12 }); if (s > 0.07) for (const k of [-1, 1]) q.add(plateGeo(), k * s * 0.5, y - s * 0.12, z + s * 0.1, pal.plate, { sx: s * 0.6, sy: s * 0.6, sz: s * 0.6, rx: tilt, rz: -k * 0.45, mask: 1, glow: 0.08 }); const m = this.attach(bone, q); m.userData.base = 1; (this.plates ||= []).push(m); };
    if (sp.plates === 'dorsal') { plate('head', 0.9, -0.06, 0.07, -0.5); plate('neck', 0.72, -0.07, 0.1, -0.7); plate('chest', 0.57, -0.115, 0.15, -0.95); plate('hips', 0.42, -0.165, 0.15, -1.1); plate('tail1', 0.33, -0.235, 0.115, -0.9); plate('tail2', 0.245, -0.37, 0.085, -0.8); plate('tail3', 0.19, -0.5, 0.06, -0.8); plate('tail4', 0.15, -0.61, 0.042, -0.8); }
    if (sp.plates === 'tuft') { const q = new G(); q.sph(0.05, 0, 0.1, -0.8, '#ffffff', { seg: 12, mask: 1 }); q.cone(0.05, 0.09, 0, 0.1, -0.86, '#ffffff', { rx: -Math.PI / 2, mask: 1 }); this.attach('tail5', q); const c = new G(); c.tor(0.135, 0.02, 0, 0.625, 0.03, pal.plate, { rx: Math.PI / 2 - 0.1, mask: 1, seg: 24 }); c.sph(0.035, 0, 0.59, 0.17, '#ffd23f', { gloss: 1, mask: 1, seg: 12 }); c.box(0.045, 0.006, 0.01, 0, 0.585, 0.204, '#6b4a10'); this.attach('neck', c); }
    if (sp.plates === 'shell') { const q = new G(); q.sph(0.235, 0, 0.44, -0.1, pal.plate, { seg: 20, sz: 0.78, sy: 1.08, gloss: 0.45, rx: 0.15 }); q.tor(0.225, 0.035, 0, 0.44, -0.07, '#e9d9a6', { seg: 26, sy: 1.1, rx: 0.1 }); for (let i = 0; i < 7; i++) { const a = (i / 6) * TAU, r = i === 6 ? 0 : 0.125; q.cone(0.06, 0.1, Math.cos(a) * r, 0.44 + Math.sin(a) * r * 1.1, -0.27 + r * 0.45, '#7fd6a0', { rx: -Math.PI / 2 - Math.sin(a) * 0.5 * (r ? 1 : 0), rz: 0, seg: 6, mask: 1, glow: 0.1 }); } this.attach('chest', q); }
    if (sp.mecha) { const q = new G(); q.box(0.2, 0.12, 0.05, 0, 0.53, 0.155, '#39404f', { ch: 0.02, gloss: 0.8 }); q.sph(0.035, 0, 0.53, 0.185, '#ff3048', { glow: 2, seg: 12 }); for (const s of [-1, 1]) { q.box(0.1, 0.1, 0.13, s * 0.19, 0.6, 0.03, '#d8dee9', { ch: 0.025, rz: -s * 0.3, gloss: 0.8 }); q.cyl(0.03, 0.03, 0.16, s * 0.1, 0.62, -0.13, '#39404f', { rx: 0.9, gloss: 0.7 }); } this.attach('chest', q); }
    if (sp.wings) this.addWings(pal.spot, pal.plate);
  }
  addWings(c1, c2) { if (this.wings) return; this.wings = []; for (const s of [-1, 1]) { const q = new G(); q.add(wingGeo(s), s * 0.06, 0.6, -0.1, c1, { top: c2 }); const pts = [[0, 0], [0.2, 0.26], [0.52, 0.22]]; for (let i = 0; i < 2; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1]; q.cyl(0.011, 0.016, Math.hypot(c - a, d - b), s * (0.06 + (a + c) / 2), 0.6 + (b + d) / 2, -0.1, c2, { rz: -s * Math.atan2(c - a, d - b), seg: 6 }); } const grp = new THREE.Group(); const p = BONES.chest; grp.position.set(s * 0.06, 0.6 - p[2], -0.1 - p[3]); const geo = q.build(); geo.translate(-s * 0.06, -0.6, 0.1); const m = new THREE.Mesh(geo, this.wingMat ||= Object.assign(this.mat.clone(), { side: THREE.DoubleSide, onBeforeCompile: this.mat.onBeforeCompile })); m.castShadow = true; m.frustumCulled = false; grp.add(m); this.b.chest.add(grp); this.wings.push(grp); } }
  // Visible mutations grow on the body as weapons level up.
  mutate(id, lvl) {
    this.mut ||= {}; const old = this.mut[id]; if (old) for (const m of old) m.parent.remove(m); const out = []; const s = 0.7 + lvl * 0.14; const A = (b, g) => out.push(this.attach(b, g));
    if (id === 'bolt') { const g = new G(); for (const k of [-1, 1]) { g.cone(0.03 * s, 0.2 * s, k * 0.09, 0.93 + 0.06 * s, 0.0, '#ffe14d', { rz: -k * 0.35, rx: -0.25, seg: 7, glow: 0.7 }); g.sph(0.022 * s, k * (0.09 + 0.045 * s), 0.93 + 0.155 * s, -0.03 * s, '#fffbe0', { glow: 1.8 }); } A('head', g); }
    if (id === 'spikes') { const g = new G(); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) g.cone(0.022 * s, 0.13 * s, k * 0.13, 0.6 - i * 0.075, -0.1, '#ff4d6d', { rx: -1.2, rz: -k * 0.9, seg: 6, glow: 0.5 }); A('chest', g); }
    if (id === 'magma') for (const [b, k] of [['footL', 1], ['footR', -1]]) { const g = new G(); g.tor(0.07, 0.017 * s, k * 0.145, 0.075, 0.01, '#ff6a1a', { rx: Math.PI / 2, glow: 1.5 }); A(b, g); }
    if (id === 'laser') { const g = new G(); g.sph(0.03 * s, 0, 0.9, 0.13, '#ff2d55', { glow: 1.6, seg: 12 }); g.tor(0.032 * s, 0.009, 0, 0.9, 0.135, '#ffd23f', { gloss: 1 }); A('head', g); }
    if (id === 'quake') { const g = new G(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; g.cone(0.02 * s, 0.08 * s, Math.cos(a) * 0.055, 0.1 + Math.sin(a) * 0.055, -0.77, '#fff0c8', { rz: a - Math.PI / 2, seg: 6, gloss: 0.5 }); } g.ico(0.06 * s, 0, 0.1, -0.77, '#8a6f5a'); A('tail5', g); }
    if (id === 'frost') { const g = new G(); for (let i = 0; i < 5; i++) g.cone(0.024 * s, (0.09 + (i % 2) * 0.05) * s, (i - 2) * 0.055, 0.64, -0.09, '#bff4ff', { rx: -0.5, rz: -(i - 2) * 0.25, seg: 5, glow: 0.6, gloss: 1 }); A('neck', g); }
    if (id === 'acid') { const g = new G(); for (const k of [-1, 1]) for (let i = 0; i < 2; i++) g.sph((0.035 - i * 0.008) * s, k * 0.1, 0.62 - i * 0.05, 0.095 + i * 0.015, '#b6ff3d', { glow: 0.7, gloss: 1 }); A('neck', g); }
    if (id === 'roar') { const g = new G(); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) g.cone(0.025 * s, 0.14 * s, k * 0.14, 0.86 - i * 0.05, -0.03, '#b57bff', { rz: -k * (1.0 + i * 0.4), rx: -0.4, seg: 5, glow: 0.4 }); A('head', g); }
    if (id === 'rubble') { const g = new G(); for (const k of [-1, 1]) g.ico(0.05 * s, k * 0.17, 0.6, 0.02, '#8f8477'); A('chest', g); }
    if (id === 'meteor') { const g = new G(); g.add(starGeo(), 0, 0.88, 0.17, '#ffb52e', { sx: 0.045 * s, sy: 0.045 * s, sz: 0.045 * s, glow: 1.3 }); A('head', g); }
    if (id === 'brood') { const g = new G(); for (let i = 0; i < Math.min(3, lvl); i++) g.sph(0.045, (i - 1) * 0.07, 0.47 + (i === 1 ? 0.06 : 0), -0.14, '#fff4d6', { sy: 1.25, glow: 0.12 }); A('chest', g); }
    this.mut[id] = out;
  }
  // st is mutated by gameplay: speed (body lengths/s), yaw, air etc.
  update(dt, speed, yaw) {
    const b = this.b, s = this.st; this.t += dt; const t = this.t;
    const mv = clamp(speed / 1.1), run = clamp(speed / 3.2);
    const stride = lerp(0.3, 0.5, run); this.phase = (this.phase + (speed * dt) / (stride * 2)) % 1; if (this.onStep) { const h = this.phase < 0.5 ? 0 : 1; if (h !== this.half && mv > 0.2 && s.air < 0.1) this.onStep(h); this.half = h; }
    const ph = this.phase * TAU;
    // squash & stretch spring
    s.sqV += (1 - s.squash) * 260 * dt; s.sqV *= Math.exp(-13 * dt); s.squash = clamp(s.squash + s.sqV * dt, 0.6, 1.5); const q = s.squash; this.inner.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q));
    const bob = Math.abs(Math.sin(ph)) * 0.022 * mv, breathe = Math.sin(t * 2.1) * 0.006;
    b.hips.position.y = this.rest.hips.y - 0.012 * mv + bob + breathe * 0.4 - s.dash * 0.03 + s.air * 0.01;
    b.hips.rotation.set(0.12 * mv + 0.16 * run + s.dash * 0.35 - s.air * 0.15 + s.breath * 0.06, Math.sin(ph) * 0.1 * mv, Math.cos(ph) * 0.07 * mv + s.lean * 0.25);
    const atk = s.atk, sw = Math.sin(clamp(atk) * Math.PI);
    b.chest.rotation.set(-0.06 * mv + breathe * 2 + s.roar * -0.28 + s.breath * 0.1 + sw * 0.25, -Math.sin(ph) * 0.16 * mv + s.atkSide * (atk > 0 ? lerp(-0.7, 0.8, smooth(0.75, 0.25, atk)) * sw : 0), -Math.cos(ph) * 0.05 * mv);
    b.neck.rotation.set(-0.05 * mv - 0.08 * run + s.roar * -0.3 + s.breath * -0.04 - s.dash * 0.2, s.look * 0.45, 0);
    b.head.rotation.set(-0.02 * mv + Math.sin(ph * 2) * 0.03 * mv - s.roar * 0.3 - s.breath * 0.1 + Math.sin(t * 1.3) * 0.02 + s.chew * Math.sin(t * 24) * 0.06, s.look * 0.5 - Math.sin(ph) * 0.04 * mv, Math.sin(t * 0.9) * 0.03);
    b.jaw.rotation.x = 0.05 + Math.max(s.jaw, s.roar, s.breath * 0.95, s.chew * (0.5 + 0.5 * Math.sin(t * 24)) * 0.7, sw * 0.6) * 0.62;
    for (const [L, k] of [['L', 1], ['R', -1]]) {
      const swing = Math.sin(ph + (k > 0 ? Math.PI : 0)) * 0.55 * mv, a = atk > 0 && s.atkSide === k ? 1 : 0; const w = clamp(1 - atk);
      b['arm' + L].rotation.set(swing - 0.15 - s.roar * 0.7 - (s.carry || 0) * 2.75 + s.air * -1.2 * (1 - (s.carry || 0)) + a * lerp(-2.3, 0.5, smooth(0.25, 0.65, w)) * sw - s.dash * -0.8, a * -k * 1.0 * sw, k * (0.05 + s.roar * 0.8 + s.air * 0.7 + Math.sin(t * 2.1) * 0.03));
      b['fore' + L].rotation.set(-0.35 - 0.3 * run + s.roar * 0.3 - a * 0.4 * sw, 0, 0);
      // foot IK in the sagittal plane
      let p = (this.phase + (k > 0 ? 0 : 0.5)) % 1, fz, fy; if (p < 0.55) { fz = lerp(stride * 0.5, -stride * 0.5, p / 0.55); fy = 0; } else { const u = (p - 0.55) / 0.45; fz = lerp(-stride * 0.5, stride * 0.5, smooth(0, 1, u)); fy = Math.sin(u * Math.PI) * (0.07 + 0.05 * run); }
      fz *= mv; fy *= mv; fy = lerp(fy, 0.07 + k * 0.02, s.air); fz = lerp(fz, k * 0.07 - 0.02, s.air);
      const hy = b.hips.position.y - 0.03, ty = 0.05 + fy - hy, tz = fz - b.hips.position.z; const l1 = Math.hypot(0.13, 0.05), l2 = Math.hypot(0.12, 0.05); let D = Math.hypot(ty, tz); D = Math.min(D, (l1 + l2) * 0.995);
      const base = Math.atan2(tz, -ty), A1 = Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), f1 = base + A1, A2 = Math.acos(clamp((l1 * l1 + l2 * l2 - D * D) / (2 * l1 * l2), -1, 1)), f2 = f1 - (Math.PI - A2);
      const r1 = Math.atan2(0.05, 0.13), r2 = Math.atan2(-0.05, 0.12), hr = b.hips.rotation.x; const th = -(f1 - r1) - hr, sh = -(f2 - r2) - hr - th;
      b['thigh' + L].rotation.x = th; b['shin' + L].rotation.x = sh; b['foot' + L].rotation.x = -(hr + th + sh) + (p > 0.55 ? 0.35 * mv * Math.sin(((p - 0.55) / 0.45) * Math.PI) : 0) + s.air * 0.4;
    }
    // tail: springy follow-through
    const turn = clamp(wrapA(yaw - this.lastYaw) / Math.max(dt, 1e-3), -9, 9); this.lastYaw = yaw; let prev = -turn * 0.085 + Math.sin(ph) * 0.16 * mv + Math.sin(t * 1.5) * 0.08;
    for (let i = 0; i < 5; i++) { const tgt = prev * (1 + i * 0.05) + Math.sin(t * 1.5 - i * 0.7) * 0.04 + (s.spin > 0 ? 0.25 : 0); this.tv[i] += (tgt - this.tailYaw[i]) * (150 - i * 20) * dt; this.tv[i] *= Math.exp(-(10 - i) * dt); this.tailYaw[i] = clamp(this.tailYaw[i] + this.tv[i] * dt, -0.75, 0.75); prev = this.tailYaw[i];
      b['tail' + (i + 1)].rotation.set(-b.hips.rotation.x * (i === 0 ? 0.9 : 0) + (i < 1 ? 0 : 0.055 + Math.sin(t * 1.9 - i) * 0.03) + s.air * 0.12 - s.roar * 0.1, this.tailYaw[i], 0); }
    if (this.wings) this.wings.forEach((w, i) => { const k = i ? 1 : -1, fl = Math.sin(t * (4 + s.air * 14)) * (0.15 + s.air * 0.5 + run * 0.15); w.rotation.set(0.1, k * (0.5 - s.air * 0.3 - s.roar * 0.4), k * fl); });
    if (this.plates) this.plates.forEach((m, i) => { const g = 1 + 0.16 * s.charge * Math.sin(t * 30 + i) + s.roar * 0.12; m.scale.setScalar(g); });
    const u = this.mat.userData.u; s.hit = Math.max(0, s.hit - dt * 5); u.uHit.value = s.hit; u.uCharge.value = s.charge;
  }
  dispose() { this.mesh.skeleton.dispose(); }
}
function jawGeo(w, l, h) { const pos = [], nor = [], idx = [], N = 12, M = 4; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = ((i / N) * 2 - 1) * 1.62, p = (j / M) * (Math.PI / 2), r = Math.cos(p); const x = Math.sin(a) * w * r, z = Math.max(-0.05, Math.cos(a) * l * r), y = -Math.sin(p) * h; pos.push(x, y, z); const L = Math.hypot(x / w, y / h, z / l) || 1; nor.push(x / w / L, y / h / L, z / l / L); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } const c = pos.length / 3; pos.push(0, 0, 0); nor.push(0, 1, 0); for (let i = 0; i <= N; i++) { pos.push(pos[i * 3], 0, pos[i * 3 + 2]); nor.push(0, 1, 0); } for (let i = 0; i < N; i++) idx.push(c, c + 1 + i, c + 2 + i); return { pos, nor, idx }; }
function shapeGeo(pts, d) { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: d * 0.5, bevelThickness: d * 0.5, bevelSegments: 1 }); g.translate(0, 0, -d / 2); return { pos: g.attributes.position.array, nor: g.attributes.normal.array, idx: [...Array(g.attributes.position.count).keys()] }; }
let _p, _s; function plateGeo() { if (_p) return _p; const g = shapeGeo([[-0.5, 0], [-0.62, 0.45], [-0.3, 0.62], [-0.22, 1.0], [0.05, 0.85], [0.3, 1.25], [0.34, 0.75], [0.6, 0.5], [0.45, 0]], 0.13); for (const a of ['pos', 'nor']) for (let i = 0; i < g[a].length; i += 3) { const x = g[a][i]; g[a][i] = g[a][i + 2]; g[a][i + 2] = -x; } return (_p = g); }
function starGeo() { if (_s) return _s; const p = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + Math.PI / 2, r = i % 2 ? 0.5 : 1.1; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return (_s = shapeGeo(p, 0.3)); }
function wingGeo(s) { const e = [[0, 0], [0.2, 0.26], [0.52, 0.22], [0.5, 0.02], [0.4, -0.04], [0.33, -0.2], [0.22, -0.12], [0.14, -0.24], [0.06, -0.12]]; return shapeGeo(e.map(([x, y]) => [x * s, y]), 0.008); }
