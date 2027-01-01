// Pure terrain maths shared by the main thread and the chunk workers.
// The planet is a signed field sampled on a grid: positive = rock, negative = air (metres).
export const VS = 0.6;            // voxel size (m)
export const CN = 20;             // voxels per chunk side
export const GC = 17;             // chunks per side
export const N = CN * GC;         // voxels per side
export const HALF = N / 2;
export const CLAMP = 1.2;         // field is clamped to +-CLAMP metres
export const Q = 127 / CLAMP;
export const R = 90;              // planet radius
export const HEART_R = 17;        // hollow chamber around the heart
export const SHELL_R = 22.5;      // sealed shell around the chamber
export const LAYER_DEPTH = [0, 12, 25, 37, 47, 56, 90];

export function layerAt(r) {
  const d = R - r;
  for (let i = 5; i > 0; i--) if (d >= LAYER_DEPTH[i]) return i;
  return 0;
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;

export function hash(x, y, z, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- gradient noise ------------------------------------------------------
const P = new Uint8Array(512);
let seeded = -1;
export function seedNoise(seed) {
  if (seeded === seed) return;
  seeded = seed;
  const r = rng(seed * 7919 + 17), p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0, t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
}
function g(h, x, y, z) {
  h &= 15;
  const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14) ? x : z;
  return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
}
export function noise(x, y, z) {
  const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
  const X = fx & 255, Y = fy & 255, Z = fz & 255;
  x -= fx; y -= fy; z -= fz;
  const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
  const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
  const a = g(P[AA], x, y, z), b = g(P[BA], x - 1, y, z), c = g(P[AB], x, y - 1, z), d = g(P[BB], x - 1, y - 1, z);
  const e = g(P[AA + 1], x, y, z - 1), f = g(P[BA + 1], x - 1, y, z - 1), h = g(P[AB + 1], x, y - 1, z - 1), i = g(P[BB + 1], x - 1, y - 1, z - 1);
  const l1 = a + u * (b - a), l2 = c + u * (d - c), l3 = e + u * (f - e), l4 = h + u * (i - h);
  const m1 = l1 + v * (l2 - l1), m2 = l3 + v * (l4 - l3);
  return m1 + w * (m2 - m1);
}

// ---- planet layout -------------------------------------------------------
// The base camp sits on the +Y pole. The lake is a short walk away.
const LA = 40 / R;
export const LAKE = { x: Math.sin(LA) * 0.8, y: Math.cos(LA), z: Math.sin(LA) * 0.6, r: 11 };
export const LAKE_LEVEL = R - 0.75;

export function heightAt(nx, ny, nz) {
  let h = noise(nx * 2.6 + 7, ny * 2.6, nz * 2.6) * 4.2 + noise(nx * 6, ny * 6 + 3, nz * 6) * 1.7 + noise(nx * 15, ny * 15, nz * 15 + 9) * 0.45;
  const m = noise(nx * 1.7 + 31, ny * 1.7 + 5, nz * 1.7);
  if (m > 0.12) h += (m - 0.12) * 17;
  h = clamp(h, -4.5, 7.5);
  const a = Math.acos(clamp(ny, -1, 1)) * R;
  h *= smooth(9, 27, a);
  const b = Math.acos(clamp(nx * LAKE.x + ny * LAKE.y + nz * LAKE.z, -1, 1)) * R;
  if (b < 20) {
    const t = b / LAKE.r, bowl = -3.1 + 3.0 * Math.min(1.15, t * t);
    h = mix(bowl, h, smooth(10.5, 20, b));
  }
  return R + h;
}

const WORM = [0.075, 0.1, 0.15, 0.125, 0.115, 0.07, 0];
const CAVERN = [0.62, 0.52, 0.34, 0.4, 0.46, 0.6, 0.6];
const WG = 1 / 0.085;
let rooms = [];
export function makeRooms(seed) {
  const r = rng(seed * 31 + 5), out = [];
  const place = (kind, layer, ang, az, rr, size) => {
    const s = Math.sin(ang);
    out.push({ kind, layer, x: s * Math.cos(az) * rr, y: Math.cos(ang) * rr, z: s * Math.sin(az) * rr, r: size });
  };
  let az = r() * 6.28;
  for (let l = 0; l < 6; l++) {
    const top = R - LAYER_DEPTH[l], bot = l === 5 ? SHELL_R + 1 : R - LAYER_DEPTH[l + 1];
    const mid = l === 5 ? 30.5 : mix(bot, top, 0.3);
    az += 1.9 + r() * 1.1;
    place('shrine', l, l === 5 ? 0.5 : 0.1 + 9 / mid + r() * 0.08, az, l === 0 ? 79.5 : mid, l === 5 ? 5 : 6.2);
    const nChest = 4;
    for (let i = 0; i < nChest; i++) {
      for (let tries = 0; tries < 30; tries++) {
        const rr = l === 5 ? 27 + r() * 4 : mix(bot + 3, top - 4, r()), an = 0.12 + (i * 0.14 + r() * 0.2) * (70 / rr), zz = r() * 6.28;
        const x = Math.sin(an) * Math.cos(zz) * rr, y = Math.cos(an) * rr, z = Math.sin(an) * Math.sin(zz) * rr;
        if (out.every(o => Math.hypot(o.x - x, o.y - y, o.z - z) > o.r + 5)) { place('chest', l, an, zz, rr, 2.6); break; }
      }
    }
  }
  return out;
}
export function setPlanet(seed) { seedNoise(seed); rooms = makeRooms(seed); return rooms; }

// Pristine field value at a world point.
export function fieldAt(x, y, z, near) {
  const r = Math.sqrt(x * x + y * y + z * z);
  if (r > R + 9) return -CLAMP;
  if (r < 0.001) return -CLAMP;
  let s;
  if (r > R - 7) s = heightAt(x / r, y / r, z / r) - r; else s = 6;
  if (s < -CLAMP) return -CLAMP;
  if (r < HEART_R + 3) { s = Math.min(s, r - HEART_R + noise(x * 0.3, y * 0.3, z * 0.3) * 1.3); }
  else if (r > SHELL_R + 1 && s > 1.5) {
    const d = R - r;
    let l = 0; while (l < 5 && d >= LAYER_DEPTH[l + 1]) l++;
    const k = smooth(5, 9, d) * smooth(SHELL_R + 1, SHELL_R + 4, r);
    if (k > 0) {
      const a = noise(x * 0.055, y * 0.055, z * 0.055), b = noise(x * 0.055 + 40, y * 0.055 + 17, z * 0.055 + 90);
      const w = (Math.sqrt(a * a + b * b) - WORM[l] * k) * WG + noise(x * 0.35, y * 0.35, z * 0.35) * 0.55;
      if (w < s) s = w;
      const c = (CAVERN[l] - noise(x * 0.036 + 11, y * 0.036, z * 0.036 + 23)) * 20 + (1 - k) * 8 + a * 3;
      if (c < s) s = c;
    }
  }
  const list = near || rooms;
  for (let i = 0; i < list.length; i++) {
    const o = list[i], dx = x - o.x, dy = y - o.y, dz = z - o.z, q = dx * dx + dy * dy + dz * dz, e = o.r + CLAMP;
    if (q < e * e) {
      const or = Math.sqrt(o.x * o.x + o.y * o.y + o.z * o.z), up = (dx * o.x + dy * o.y + dz * o.z) / or;
      const c = Math.max(Math.sqrt(q) - o.r, -up - o.r * 0.42);
      if (c < s) s = c;
    }
  }
  return s;
}

// ---- chunk generation and meshing ----------------------------------------
export const PAD = 2;
export const PN = CN + PAD * 2 + 1; // samples -2..CN+2
export const cid = (x, y, z) => x + y * GC + z * GC * GC;

export function genPadded(cx, cy, cz, out) {
  const bx = (cx * CN - HALF) * VS, by = (cy * CN - HALF) * VS, bz = (cz * CN - HALF) * VS, c = CN * VS / 2;
  const near = rooms.filter(o => Math.hypot(o.x - bx - c, o.y - by - c, o.z - bz - c) < o.r + 13);
  const rc = Math.hypot(bx + c, by + c, bz + c);
  if (rc > R + 9 + 12) { out.fill(-127); return false; }
  let i = 0, pos = false, neg = false;
  for (let z = -PAD; z <= CN + PAD; z++) for (let y = -PAD; y <= CN + PAD; y++) for (let x = -PAD; x <= CN + PAD; x++) {
    const s = clamp(fieldAt(bx + x * VS, by + y * VS, bz + z * VS, near), -CLAMP, CLAMP), q = Math.round(s * Q);
    out[i++] = q; if (q > 0) pos = true; else neg = true;
  }
  return pos && neg;
}

const CELL = CN + 1;
const vmap = new Int32Array(CELL * CELL * CELL);
const vp = new Float32Array(3 * 30000), vn = new Int8Array(4 * 30000), vd = new Float32Array(30000), vi = new Uint32Array(6 * 40000);
// Naive surface nets over a padded chunk. Chunk-local positions.
export function meshPadded(F, cx, cy, cz) {
  const S1 = PN, S2 = PN * PN, bx = (cx * CN - HALF) * VS, by = (cy * CN - HALF) * VS, bz = (cz * CN - HALF) * VS;
  const at = (x, y, z) => (x + PAD) + (y + PAD) * S1 + (z + PAD) * S2;
  const smp = (x, y, z) => { // trilinear in voxel units, clamped to the pad
    x = clamp(x + PAD, 0, PN - 1.001); y = clamp(y + PAD, 0, PN - 1.001); z = clamp(z + PAD, 0, PN - 1.001);
    const X = x | 0, Y = y | 0, Z = z | 0, i = X + Y * S1 + Z * S2; x -= X; y -= Y; z -= Z;
    const a = F[i] + (F[i + 1] - F[i]) * x, b = F[i + S1] + (F[i + S1 + 1] - F[i + S1]) * x;
    const c = F[i + S2] + (F[i + S2 + 1] - F[i + S2]) * x, d = F[i + S1 + S2] + (F[i + S1 + S2 + 1] - F[i + S1 + S2]) * x;
    const e = a + (b - a) * y, f = c + (d - c) * y; return e + (f - e) * z;
  };
  let nv = 0, ni = 0, m = 0;
  for (let z = -1; z < CN; z++) for (let y = -1; y < CN; y++) for (let x = -1; x < CN; x++, m++) {
    const o = at(x, y, z);
    const a = F[o], b = F[o + 1], c = F[o + S1], d = F[o + S1 + 1], e = F[o + S2], f = F[o + S2 + 1], h = F[o + S2 + S1], k = F[o + S2 + S1 + 1];
    const mask = (a > 0) | (b > 0) << 1 | (c > 0) << 2 | (d > 0) << 3 | (e > 0) << 4 | (f > 0) << 5 | (h > 0) << 6 | (k > 0) << 7;
    if (mask === 0 || mask === 255) { vmap[m] = -1; continue; }
    let px = 0, py = 0, pz = 0, n = 0, t;
    if ((a > 0) !== (b > 0)) { t = a / (a - b); px += t; n++; }
    if ((c > 0) !== (d > 0)) { t = c / (c - d); px += t; py++; n++; }
    if ((e > 0) !== (f > 0)) { t = e / (e - f); px += t; pz++; n++; }
    if ((h > 0) !== (k > 0)) { t = h / (h - k); px += t; py++; pz++; n++; }
    if ((a > 0) !== (c > 0)) { t = a / (a - c); py += t; n++; }
    if ((b > 0) !== (d > 0)) { t = b / (b - d); py += t; px++; n++; }
    if ((e > 0) !== (h > 0)) { t = e / (e - h); py += t; pz++; n++; }
    if ((f > 0) !== (k > 0)) { t = f / (f - k); py += t; px++; pz++; n++; }
    if ((a > 0) !== (e > 0)) { t = a / (a - e); pz += t; n++; }
    if ((b > 0) !== (f > 0)) { t = b / (b - f); pz += t; px++; n++; }
    if ((c > 0) !== (h > 0)) { t = c / (c - h); pz += t; py++; n++; }
    if ((d > 0) !== (k > 0)) { t = d / (d - k); pz += t; px++; py++; n++; }
    px /= n; py /= n; pz /= n;
    // outward normal = -gradient of rock field
    let gx = -((b - a) * (1 - py) * (1 - pz) + (d - c) * py * (1 - pz) + (f - e) * (1 - py) * pz + (k - h) * py * pz);
    let gy = -((c - a) * (1 - px) * (1 - pz) + (d - b) * px * (1 - pz) + (h - e) * (1 - px) * pz + (k - f) * px * pz);
    let gz = -((e - a) * (1 - px) * (1 - py) + (f - b) * px * (1 - py) + (h - c) * (1 - px) * py + (k - d) * px * py);
    const gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl;
    const X = x + px, Y = y + py, Z = z + pz;
    // open space in front of the surface -> ambient occlusion
    const o1 = -smp(X + gx * 1.2, Y + gy * 1.2, Z + gz * 1.2) / 127 * 1.66, o2 = -smp(X + gx * 2.2, Y + gy * 2.2, Z + gz * 2.2) / 127;
    const ao = clamp(0.35 * clamp(o1, 0, 1) + 0.65 * clamp(o2, 0, 1), 0, 1);
    vp[nv * 3] = X * VS; vp[nv * 3 + 1] = Y * VS; vp[nv * 3 + 2] = Z * VS;
    vn[nv * 4] = gx * 127; vn[nv * 4 + 1] = gy * 127; vn[nv * 4 + 2] = gz * 127; vn[nv * 4 + 3] = ao * 127;
    const wx = bx + X * VS, wy = by + Y * VS, wz = bz + Z * VS, r = Math.hypot(wx, wy, wz);
    vd[nv] = r > R - 8 ? heightAt(wx / r, wy / r, wz / r) - r : R - r;
    vmap[m] = nv++;
  }
  const M = (x, y, z) => vmap[(x + 1) + (y + 1) * CELL + (z + 1) * CELL * CELL];
  const quad = (a, b, c, d, flip) => {
    // split along the shorter diagonal for smoother slopes
    const q = (i, j) => { const x = vp[i * 3] - vp[j * 3], y = vp[i * 3 + 1] - vp[j * 3 + 1], z = vp[i * 3 + 2] - vp[j * 3 + 2]; return x * x + y * y + z * z; };
    if (flip) { const t = b; b = d; d = t; }
    if (q(a, c) <= q(b, d)) { vi[ni++] = a; vi[ni++] = b; vi[ni++] = c; vi[ni++] = a; vi[ni++] = c; vi[ni++] = d; }
    else { vi[ni++] = b; vi[ni++] = c; vi[ni++] = d; vi[ni++] = b; vi[ni++] = d; vi[ni++] = a; }
  };
  for (let z = 0; z < CN; z++) for (let y = 0; y < CN; y++) for (let x = 0; x < CN; x++) {
    const o = at(x, y, z), s = F[o] > 0;
    if (s !== (F[o + 1] > 0)) quad(M(x, y - 1, z - 1), M(x, y, z - 1), M(x, y, z), M(x, y - 1, z), !s);
    if (s !== (F[o + S1] > 0)) quad(M(x - 1, y, z - 1), M(x - 1, y, z), M(x, y, z), M(x, y, z - 1), !s);
    if (s !== (F[o + S2] > 0)) quad(M(x - 1, y - 1, z), M(x, y - 1, z), M(x, y, z), M(x - 1, y, z), !s);
  }
  if (!ni) return null;
  return { pos: vp.slice(0, nv * 3), nor: vn.slice(0, nv * 4), dep: vd.slice(0, nv), idx: nv < 65536 ? new Uint16Array(vi.subarray(0, ni)) : vi.slice(0, ni) };
}

// Decoration anchors taken from pristine mesh vertices.
// kinds: 0 round tree, 1 tall tree, 2 flower, 3 rock, 4 mushroom, 5 crystal, 6 root, 7 ember vent, 8 hanging vine, 9 bush
export function decorate(mesh, cx, cy, cz, seed) {
  const out = [], bx = (cx * CN - HALF) * VS, by = (cy * CN - HALF) * VS, bz = (cz * CN - HALF) * VS;
  const { pos, nor, dep } = mesh, r = rng(Math.floor(hash(cx, cy, cz, seed + 99) * 1e9));
  for (let i = 0; i < dep.length; i++) {
    const t = r(); if (t > 0.12) continue;
    const x = bx + pos[i * 3], y = by + pos[i * 3 + 1], z = bz + pos[i * 3 + 2], R0 = Math.hypot(x, y, z), nx = nor[i * 4] / 127, ny = nor[i * 4 + 1] / 127, nz = nor[i * 4 + 2] / 127;
    const up = (nx * x + ny * y + nz * z) / R0, sc = 0.75 + r() * 0.6;
    let k = -1;
    if (dep[i] < 0.5) {
      const a = Math.acos(clamp(y / R0, -1, 1)) * R, b = Math.acos(clamp((x * LAKE.x + y * LAKE.y + z * LAKE.z) / R0, -1, 1)) * R;
      if (a < 11 || b < LAKE.r + 1) continue;
      const f = noise(x * 0.05, y * 0.05, z * 0.05 + 50);
      if (up > 0.86) k = t < 0.0045 + Math.max(0, f) * 0.016 ? (noise(x * 0.03 + 9, y * 0.03, z * 0.03) > 0.02 ? 0 : 1) : t < 0.02 ? 9 : t < 0.05 ? 2 : -1;
      else if (t < 0.02) k = 3;
    } else if (R0 > SHELL_R) {
      const l = layerAt(R0), floor = up > 0.55;
      if (l === 0) k = up < -0.5 && t < 0.05 ? 6 : floor && t < 0.02 ? 3 : -1;
      else if (l === 1) k = floor && t < 0.02 ? 3 : floor && t < 0.035 ? 4 : up < -0.5 && t < 0.03 ? 6 : -1;
      else if (l === 2) k = floor && t < 0.07 ? 4 : up < -0.5 && t < 0.045 ? 8 : -1;
      else if (l === 3) k = t < 0.036 ? 5 : floor && t < 0.042 ? 4 : -1;
      else if (l === 4) k = floor && t < 0.03 ? 7 : t < 0.016 ? 3 : -1;
      else k = t < 0.03 ? 5 : -1;
    }
    if (k >= 0) out.push(x, y, z, nx, ny, nz, k, sc);
  }
  return new Float32Array(out);
}

// ---- ore nodes -----------------------------------------------------------
export const NC = 3.3;
const NG = 64;
export const ORES = [
  { id: 'copper', v: 5, c: 0xff8a4a, l: 0 }, { id: 'quartz', v: 9, c: 0xff9ed2, l: 0 },
  { id: 'iron', v: 17, c: 0x6f9cff, l: 1 }, { id: 'amber', v: 30, c: 0xffb01f, l: 1 },
  { id: 'silver', v: 54, c: 0xb4dcff, l: 2 }, { id: 'lumite', v: 92, c: 0x3dffd0, l: 2 },
  { id: 'gold', v: 155, c: 0xffd23d, l: 3 }, { id: 'amethyst', v: 260, c: 0xc46bff, l: 3 },
  { id: 'ruby', v: 430, c: 0xff3b58, l: 4 }, { id: 'sunstone', v: 700, c: 0xff7a1c, l: 4 },
  { id: 'starmetal', v: 1150, c: 0x8fb4ff, l: 5 }, { id: 'heartgem', v: 1900, c: 0xff6fb5, l: 5 },
];
// specials share the node system: 12 prism, 13 geode, 14 boomberry, 15 cell
export const SPECIAL = { PRISM: 12, GEODE: 13, BOOM: 14, CELL: 15 };
export function nodeAt(ix, iy, iz, seed, luck = 1) {
  const h = hash(ix, iy, iz, seed + 1);
  if (h > 0.5) return null;
  const x = (ix - NG / 2 + 0.2 + 0.6 * hash(ix, iy, iz, seed + 2)) * NC, y = (iy - NG / 2 + 0.2 + 0.6 * hash(ix, iy, iz, seed + 3)) * NC, z = (iz - NG / 2 + 0.2 + 0.6 * hash(ix, iy, iz, seed + 4)) * NC;
  const r = Math.hypot(x, y, z);
  if (r > R - 1.2 || r < SHELL_R + 0.8) return null;
  const l = layerAt(r), rich = noise(x * 0.06 + 5, y * 0.06, z * 0.06 + 70);
  if (h > 0.36 + rich * 0.28) return null;
  const t = hash(ix, iy, iz, seed + 5), s = hash(ix, iy, iz, seed + 6);
  let type;
  if (t < 0.008 * luck) type = SPECIAL.PRISM;
  else if (t > 0.965 && l > 0) type = SPECIAL.GEODE;
  else if (t > 0.925 && l > 0) type = SPECIAL.BOOM;
  else if (t > 0.90) type = SPECIAL.CELL;
  else if (t > 0.80 && l > 0) type = (l - 1) * 2 + (s > 0.5 ? 1 : 0);
  else type = l * 2 + (t > 0.52 ? 1 : 0);
  return { key: ix + iy * NG + iz * NG * NG, x, y, z, type, size: 0.34 + s * 0.3, layer: l, rot: t * 40 };
}
export const nodeCell = (v) => Math.floor(v / NC) + NG / 2;
