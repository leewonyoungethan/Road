// Procedural destructible city. Buildings are grids of cells; kill a cell and everything above it comes down.
import * as THREE from 'three';
import { makeRng, clamp, rand, pick, lerp } from './util.js';
import { CS, PROPS } from './prefabs.js';
import { G } from './geo.js';
import { makeToyMaterial } from './material.js';
import { STAGES } from './themes.js';

const P = 21, HB = 7.5, GC = 4; // street pitch, half block, hash cell
const tc = new THREE.Color(); const rgb = (h) => { tc.set(h); return [tc.r, tc.g, tc.b]; };
const DEBRIS = ['chunk', 'chunk', 'brick', 'brick', 'slab', 'beam'];

export class World {
  constructor(scene, pools, env) { this.scene = scene; this.pools = pools; this.env = env; this.hash = new Map(); this.solids = []; this.rising = []; this.falling = []; this.debris = []; this.spin = []; this.floorMat = makeToyMaterial({ instanced: false, cut: false }); this.hooks = {}; this.maxDebris = 320; }
  key(x, z) { return (Math.floor(x / GC) + 512) * 1024 + Math.floor(z / GC) + 512; }
  insert(s) { const a = s.hx ?? s.r, b = s.hz ?? s.r; s.keys = []; for (let i = Math.floor((s.x - a) / GC); i <= Math.floor((s.x + a) / GC); i++) for (let j = Math.floor((s.z - b) / GC); j <= Math.floor((s.z + b) / GC); j++) { const k = (i + 512) * 1024 + j + 512; let l = this.hash.get(k); if (!l) this.hash.set(k, (l = [])); l.push(s); s.keys.push(k); } s.live = true; this.solids.push(s); }
  removeSolid(s) { if (!s.live) return; s.live = false; for (const k of s.keys) { const l = this.hash.get(k), i = l.indexOf(s); if (i >= 0) { l[i] = l[l.length - 1]; l.pop(); } } }
  // Visit solids touching a circle. cb(solid, distanceToEdge)
  query(x, z, r, cb) {
    const stamp = (this.stamp = (this.stamp || 0) + 1);
    for (let i = Math.floor((x - r) / GC); i <= Math.floor((x + r) / GC); i++) for (let j = Math.floor((z - r) / GC); j <= Math.floor((z + r) / GC); j++) {
      const l = this.hash.get((i + 512) * 1024 + j + 512); if (!l) continue;
      for (let n = l.length - 1; n >= 0; n--) { const s = l[n]; if (!s || s.stamp === stamp) continue; s.stamp = stamp; let d; if (s.hx) { const dx = Math.max(Math.abs(x - s.x) - s.hx, 0), dz = Math.max(Math.abs(z - s.z) - s.hz, 0); d = Math.sqrt(dx * dx + dz * dz); } else d = Math.hypot(x - s.x, z - s.z) - s.r; if (d <= r) cb(s, d); }
    }
  }
  nearest(x, z, r) { let b = null, bd = 1e9; this.query(x, z, r, (s, d) => { if (d < bd) { bd = d; b = s; } }); return b; }

  clear() { this.hash.clear(); this.solids.length = this.falling.length = this.debris.length = this.spin.length = 0; if (this.floor) { this.scene.remove(this.floor); this.floor.geometry.dispose(); this.floor = null; } }
  generate(stage, seed, hpMul = 1) {
    this.clear(); const th = (this.th = STAGES[stage]), r = (this.rng = makeRng(seed)); this.hpMul = hpMul; this.totalXp = 0; this.nCells = 0;
    this.env.apply(th, r, th.R); const coast = this.env.coast, g = new G(), road = th.road; const blocks = [];
    const ok = (x, z, m) => coast.inside(x, z) > m;
    for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const x = i * P, z = j * P; if (ok(x, z, 15) && ok(x + HB, z + HB, 7) && ok(x - HB, z - HB, 7) && ok(x + HB, z - HB, 7) && ok(x - HB, z + HB, 7)) blocks.push({ i, j, x, z, d: Math.hypot(i, j) }); }
    const has = new Set(blocks.map((b) => b.i + ',' + b.j)); this.blocks = blocks;
    // streets: draw a strip on every side of each block
    const drawn = new Set();
    const strip = (x, z, w, d) => { const k = `${x},${z}`; if (drawn.has(k)) return; drawn.add(k); g.box(w, 0.1, d, x, -0.02, z, road, { ch: 0.001 }); const lo = { glow: th.lineGlow || 0, ch: 0.001 }; if (w > 7) for (let q = -3; q <= 3; q++) g.box(1.1, 0.02, 0.16, x + q * 2.2, 0.035, z, th.line, lo); else if (d > 7) for (let q = -3; q <= 3; q++) g.box(0.16, 0.02, 1.1, x, 0.035, z + q * 2.2, th.line, lo); };
    for (const b of blocks) { for (const s of [-1, 1]) { strip(b.x, b.z + s * P / 2, HB * 2, 6); strip(b.x + s * P / 2, b.z, 6, HB * 2); for (const t of [-1, 1]) strip(b.x + s * P / 2, b.z + t * P / 2, 6, 6); } }
    for (const b of blocks) for (const s of [-1, 1]) if (has.has(b.i + ',' + (b.j + s))) for (let q = -2; q <= 2; q++) { g.box(0.45, 0.02, 1.5, b.x + HB + 0.9 + q * 0 + 1.2 + q * 0.85, 0.037, b.z + s * (HB + 0.1), th.line, { ch: 0.001 }); }
    const ranked = [...blocks].sort((a, b) => a.d - b.d); const marks = new Map(); const centerPark = ranked[0];
    const cand = r.shuffle(ranked.slice(1, 14)); th.marks.forEach((m, i) => marks.set(cand[i], m)); cand.slice(3, 5).forEach((b) => { b.plaza = true; }); if (centerPark) centerPark.plaza = true;
    for (const b of blocks) this.block(b, g, r, th, marks.get(b));
    // shoreline dressing
    for (let k = 0; k < 120; k++) { const a = r() * 6.283, R = coast.at(Math.cos(a), Math.sin(a)), d = r.range(1.2, 6), x = Math.cos(a) * (R - d), z = Math.sin(a) * (R - d); let n = r.pick(th.beach); if (n === 'boat' && d > 3) n = th.beach[0]; if (!this.occupied(x, z, 1.6)) this.prop(n, x, z, n === 'boat' ? a + 1.57 : r() * 6.28); }
    for (let k = 0; k < 190; k++) { const a = r() * 6.283, R = coast.at(Math.cos(a), Math.sin(a)), q = Math.sqrt(r()) * (R - 7), x = Math.cos(a) * q, z = Math.sin(a) * q; if (this.onStreet(x, z) || this.occupied(x, z, 1.4)) continue; this.prop(r.chance(0.7) ? r.pick(th.trees) : 'bush', x, z); }
    const gc = th.lawn ? [rgb('#7fd848'), rgb('#4fae3a'), rgb('#a8e060')] : [rgb('#d8b050'), rgb('#a8a040'), rgb('#e0c070')]; if (stage === 3) gc.splice(0, 3, rgb('#3f9aa8'), rgb('#5a70d0'), rgb('#8a5ae0'));
    for (let k = 0; k < 1500; k++) { const a = r() * 6.283, R = coast.at(Math.cos(a), Math.sin(a)), q = Math.sqrt(r()) * (R - 6.5), x = Math.cos(a) * q, z = Math.sin(a) * q; if (this.onStreet(x, z) || this.occupied(x, z, 0.3)) continue; const c = r.pick(gc), s = r.range(0.8, 1.5); if (r.chance(0.12)) { const f = rgb(r.pick(['#ffffff', '#ff7fb0', '#ffd23f', '#a07cff'])); this.pools.add('flower', { x, z, ry: r() * 6, r: f[0], g: f[1], b: f[2], sx: s, sy: s, sz: s }); } else this.pools.add('grass', { x, z, ry: r() * 6, r: c[0], g: c[1], b: c[2], sx: s, sy: s, sz: s }); }
    this.floor = new THREE.Mesh(g.build(), this.floorMat); this.floor.receiveShadow = true; this.scene.add(this.floor);
  }
  onStreet(x, z) { for (const b of this.blocks) if (Math.abs(x - b.x) < P / 2 + 3.2 && Math.abs(z - b.z) < P / 2 + 3.2) return true; return false; }
  occupied(x, z, r) { let f = false; this.query(x, z, r, () => { f = true; }); return f; }
  block(b, g, r, th, mark) {
    const { x, z } = b; g.box(HB * 2, 0.16, HB * 2, x, 0.04, z, th.walk, { ch: 0.04 });
    const lawn = th.lawn ? (th.id === 'neon' ? '#40688a' : th.id === 'blossom' ? '#8fcc55' : '#74cc42') : '#f2c070';
    const pad = (w, d, c, ox = 0, oz = 0) => g.box(w, 0.06, d, x + ox, 0.12, z + oz, c, { ch: 0.02 });
    const T = () => r.pick(th.trees), D = () => r.pick(th.deco);
    const tile = () => { pad(14, 14, th.plaza); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if ((i + j) & 1) g.box(2.6, 0.03, 2.6, x + i * 2.75, 0.145, z + j * 2.75, th.walk, { ch: 0.01 }); };
    if (mark) { tile(); const n = mark.n; this.building(x, z, n, n, mark.fl, { g: mark.g, w: mark.w, roofs: [mark.roof], colors: mark.colors, rc: [mark.rc || '#ffffff'], ...mark, mark: true }, r); if (n < 4) for (const [a, c] of [[-6, -6], [6, 6], [-6, 6], [6, -6]]) this.prop(T(), x + a, z + c); }
    else if (b.plaza) { tile(); this.prop(r.pick(th.center), x, z); for (const [a, c] of [[-5.5, -5.5], [5.5, 5.5], [-5.5, 5.5], [5.5, -5.5]]) this.prop(r.pick(th.shops), x + a, z + c, Math.atan2(-a, -c)); for (let k = 0; k < 4; k++) { const a = k * 1.571; this.prop('bench', x + Math.cos(a) * 3.8, z + Math.sin(a) * 3.8, -a - 1.571); this.prop(T(), x + Math.cos(a) * 6.3, z + Math.sin(a) * 6.3); } }
    else if (r.chance(0.13)) { pad(14, 14, lawn); g.box(1.8, 0.05, 14, x, 0.15, z, th.walk, { ch: 0.01 }); for (let k = 0; k < 15; k++) { const a = r.range(-6.4, 6.4), c = r.range(-6.4, 6.4); if (Math.abs(a) < 1.3 || this.occupied(x + a, z + c, 0.9)) continue; this.prop(r.chance(0.55) ? T() : D(), x + a, z + c, r() * 6.28); } }
    else {
      pad(14, 14, lawn); const core = clamp(1 - b.d / 4.5); const layout = r();
      const st = () => (r.chance(0.3 + core * 0.45) ? th.styles[1] : th.styles[0]);
      const fl = (s) => Math.round(lerp(s.fl[0], s.fl[1], clamp(r() * 0.6 + core * 0.55)));
      if (layout < 0.5) { for (const a of [-1, 1]) for (const c of [-1, 1]) { const s = st(), n = s.n[1] === 1 ? 1 : r.int(s.n[0], s.n[1]), m = r.int(s.n[0], s.n[1]); if (r.chance(0.9)) this.building(x + a * 4.2, z + c * 4.2, n, m, fl(s), s, r); else { this.prop(T(), x + a * 4.2, z + c * 4.2); this.prop(D(), x + a * 4.2 + 1.6, z + c * 4.2 + 1, r() * 6); } } if (r.chance(0.7)) this.prop(D(), x, z, r() * 6.28); g.box(14, 0.05, 1.4, x, 0.14, z, th.walk, { ch: 0.01 }); g.box(1.4, 0.05, 14, x, 0.14, z, th.walk, { ch: 0.01 }); }
      else if (layout < 0.8) { for (const c of [-1, 1]) { const s = st(); const w = r.int(1, 2); this.building(x - 3.7, z + c * 4.2, w + 1, 1 + (s.n[1] > 1 ? r.int(0, 1) : 0), fl(s), s, r); const s2 = st(); this.building(x + 4.2, z + c * 4.2, 1, 2, fl(s2), s2, r); } for (let k = 0; k < 5; k++) this.prop(k % 2 ? D() : T(), x - 6 + k * 3, z, r() * 6); }
      else { const s = st(); this.building(x - 1.6, z - 1.6, 3, 3, fl(s) + 1, { ...s, roofs: s.roofs.filter((q) => q !== 'gable').length ? s.roofs.filter((q) => q !== 'gable') : ['terrace'] }, r); for (let k = 0; k < 4; k++) { this.prop(k % 2 ? T() : D(), x - 6 + k * 3.6, z + 5.4, r() * 6); this.prop(k % 2 ? D() : T(), x + 5.4, z - 6 + k * 3, r() * 6); } }
    }
    const lampN = PROPS[th.street] ? th.street : 'palm'; for (const [a, c] of [[-7, -2.5], [7, 2.5], [2.5, -7], [-2.5, 7]]) if (!this.occupied(x + a, z + c, 0.3)) this.prop(lampN, x + a, z + c, Math.atan2(a, c) - 1.571);
  }
  prop(name, x, z, ry = this.rng() * 6.283) {
    const d = PROPS[name][1]; const c = rgb(this.rng.pick(['#ff6f7d', '#ffd23f', '#5fc8ff', '#ffffff', '#8fe07a', '#ff9f4a'])); const s = 0.9 + this.rng() * 0.25;
    const it = this.pools.add(name, { x, y: 0.05, z, ry, r: c[0], g: c[1], b: c[2], sx: s, sy: s, sz: s });
    const o = { type: 'prop', name, def: d, x, z, r: d.r, h: d.h, hp: d.hp * this.hpMul, item: it, xp: d.xp, col: c }; this.insert(o); this.totalXp += d.xp; return o;
  }
  building(cx, cz, nx, nz, floors, st, r) {
    const col = rgb(r.pick(st.colors)), col2 = st.band ? st.colors.map(rgb) : null; const b = { cols: [], alive: 0, ground: 0, roofs: [], x: cx, z: cz, floors, col, mark: st.mark, xp: 0 };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = cx + (i - (nx - 1) / 2) * CS, z = cz + (j - (nz - 1) / 2) * CS; const edge = Math.min(i, j, nx - 1 - i, nz - 1 - j);
      let H = floors; if (st.pyr) H = Math.min(floors, (edge + 1) * 2); else if (st.step && edge === 0 && nx > 2 && !(i % (nx - 1) === 0 && j % (nz - 1) === 0)) H = floors - 1; else if (st.step && edge === 0 && nx > 2) H = Math.ceil(floors * 0.55); if (st.pyr && edge >= 2) H = 6;
      const c = { type: 'col', x, z, hx: CS / 2, hz: CS / 2, cells: [], b, falling: 0 };
      for (let k = 0; k < H; k++) { const q = col2 ? col2[k % 2] : col, sh = 1 - ((i * 7 + j * 13 + k * 5) % 5) * 0.012; const it = this.pools.add('c_' + (k === 0 ? st.g : st.w), { x, y: 0.1 + k * CS, z, ry: 0, r: q[0] * sh, g: q[1] * sh, b: q[2] * sh }); if (edge > 0 && !st.pyr && k < H - 1 && !st.step) it.hide = true; const hp = 15 * this.hpMul * (1 + Math.min(1.2, floors * 0.07)); c.cells.push({ it, hp, max: hp }); b.alive++; this.nCells++; }
      b.cols.push(c); b.ground++; this.insert(c);
    }
    b.total = b.alive; this.totalXp += b.total * 3 + (st.mark ? 40 : 10);
    const addRoof = (name, x, z, sx, sz, y, cols, tint) => { const t = rgb(tint); const it = this.pools.add('r_' + name, { x, y, z, sx, sy: Math.min(1.6, (sx + sz) / 2), sz, r: t[0], g: t[1], b: t[2] }); b.roofs.push({ it, cols, n: cols.length }); return it; };
    if (!st.pyr) {
      const top = b.cols.filter((c) => c.cells.length === floors); const all = top.length === b.cols.length; const rt = r.pick(st.rc || ['#ffffff']);
      let name = r.pick(st.roofs); if (name === 'gable' && nx * nz > 4) name = 'terrace';
      if (all || nx > 2) { const fx = all ? nx : 1, fz = all ? nz : 1; if (['holo', 'spire', 'helipad', 'flatroof', 'golddome', 'dome'].includes(name) && (fx > 1 || fz > 1) && name !== 'flatroof') { const s = Math.min(fx, fz); const n2 = s > 1 ? s * 0.95 : 1; addRoof(name, cx, cz, n2, n2, 0.1 + floors * CS, top, rt); } else { const it = addRoof(name, cx, cz, fx, fz, 0.1 + floors * CS, top, rt); if (name === 'gable') { it.sy = Math.max(1, fz * 0.9); if (fz > fx || (fz === fx && r.chance(0.5))) { it.ry = Math.PI / 2; it.sx = fz; it.sz = fx; it.sy = Math.max(1, fx * 0.9); } } } if (!all) for (const c of b.cols) if (c.cells.length < floors) addRoof(st.roof === 'pagoda' ? 'pagoda' : 'flatroof', c.x, c.z, 1, 1, 0.1 + c.cells.length * CS, [c], st.roof === 'pagoda' ? rt : '#ffffff').sy = 0.7; }
      if (st.eaves) for (let k = 1; k < floors; k++) { const it = addRoof('pagoda', cx, cz, nx * 1.04, nz * 1.04, k * CS - 0.35, b.cols, rt); it.sy = 0.55; it.noTop = true; }
    }
    if (st.k === 'mill') this.spin.push(b.roofs[0].it);
    return b;
  }
  nLive() { let n = 0; for (const s of this.solids) if (s.live && s.type === 'col') n++; return n; }
  topOf(c) { return c.type === 'col' ? c.cells.length * CS + 0.1 : c.h; }

  // Deal damage to one solid. y0..y1 = vertical reach. Returns amount destroyed (0 if it survived).
  damage(s, dmg, y0, y1, src) {
    if (!s.live) return 0;
    if (s.type === 'prop') { s.hp -= dmg; s.item.flash = 1; if (s.hp > 0) return 0; this.removeSolid(s); this.pools.kill(s.item); this.hooks.prop?.(s, src); return 1; }
    const a = clamp(Math.floor((y0 - 0.1) / CS), 0, s.cells.length - 1), e = clamp(Math.floor((y1 - 0.1) / CS), a, s.cells.length - 1);
    let broke = -1; for (let k = a; k <= e; k++) { const c = s.cells[k]; c.hp -= dmg; c.it.flash = 1; if (c.it.hide) c.it.hide = false; if (c.hp <= 0 && broke < 0) broke = k; }
    if (broke < 0) { this.hooks.hit?.(s, src); return 0; }
    return this.breakFrom(s, broke, src);
  }
  // Take the top floor off a column and hand its mesh to the caller.
  rip(s, src) { if (!s.live || !s.cells.length) return null; const b = s.b, c = s.cells.pop(); for (const q of b.cols) for (const w of q.cells) w.it.hide = false; c.it.hide = false; b.alive--; this.settle(s, b, 1, src); return c.it; }
  breakFrom(s, k, src) {
    const b = s.b, n = s.cells.length - k; const up = s.cells.splice(k);
    for (const c of b.cols) for (const q of c.cells) q.it.hide = false;
    up.forEach((c, i) => { b.alive--; if (i === 0 || c.hp <= 0) this.shatter(c.it, b.col, CS, src); else this.drop(c.it, i * 0.05, b.col); });
    this.settle(s, b, n, src); return n;
  }
  settle(s, b, n, src) {
    if (!s.cells.length) { this.removeSolid(s); b.ground--; this.leave(s, b); }
    for (let i = b.roofs.length - 1; i >= 0; i--) { const R = b.roofs[i]; const lost = R.cols.filter((c) => (c.cells.length + 0.5) * CS < R.it.y).length; if (lost * 2 >= R.n) { b.roofs.splice(i, 1); this.drop(R.it, 0.05 + n * 0.04, b.col, true); } }
    if (!b.down && b.alive > 0 && b.ground < b.cols.length * 0.56) { b.down = true; this.collapse(b, src); } else if (!b.down && b.alive <= 0) { b.down = true; this.hooks.building?.(b, src); }
  }
  collapse(b, src) {
    this.hooks.building?.(b, src);
    for (const s of b.cols) { const d0 = rand(0.25); const up = s.cells.splice(0); up.forEach((c, i) => { b.alive--; this.drop(c.it, d0 + i * 0.045, b.col); }); if (s.live) { this.removeSolid(s); this.leave(s, b); } }
    for (const R of b.roofs) this.drop(R.it, 0.25, b.col, true); b.roofs.length = 0;
  }
  leave(s, b) { const k = rand(0.62, 0.85), q = rand(0.85, 1.25); this.rising.push({ t: -0.25, q, it: this.pools.add('rubble', { x: s.x + rand(-0.4, 0.4), y: 0.05, z: s.z + rand(-0.4, 0.4), ry: rand(6.28), sx: 0.01, sy: 0.01, sz: 0.01, r: b.col[0] * k, g: b.col[1] * k, b: b.col[2] * k }) }); }
  drop(it, delay, col, roof) { if (this.spin.includes(it)) this.spin.splice(this.spin.indexOf(it), 1); this.falling.push({ it, delay, vy: 0, vx: rand(-1.4, 1.4), vz: rand(-1.4, 1.4), rx: rand(-0.9, 0.9), rz: rand(-0.9, 0.9), col, roof }); }
  shatter(it, col, size, src, quiet) { this.pools.kill(it); this.hooks.cell?.(it.x, it.y + 1.4, it.z, col, src, quiet); this.spawnDebris(it.x, it.y + 1.4, it.z, col, quiet ? 2 : 4, 5); }
  spawnDebris(x, y, z, col, n, pow, sz = 1) {
    if (this.debris.length > this.maxDebris) n = Math.min(n, 1);
    for (let i = 0; i < n; i++) { const a = rand(6.283), v = rand(0.4, 1) * pow, s = rand(0.45, 1.15) * sz; const name = Math.random() < 0.12 ? 'glassbit' : pick(DEBRIS); const k = rand(0.65, 1); this.debris.push({ it: this.pools.add(name, { x: x + rand(-1, 1) * sz, y: y + rand(-1, 1) * sz, z: z + rand(-1, 1) * sz, rx: rand(6), ry: rand(6), rz: rand(6), sx: s, sy: s, sz: s, r: col[0] * k, g: col[1] * k, b: col[2] * k }), vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rand(0.5, 1.5) * pow, w: rand(-9, 9), w2: rand(-9, 9), life: rand(1.6, 3.4), s }); }
    while (this.debris.length > this.maxDebris * 1.3) { const d = this.debris.shift(); this.pools.kill(d.it); }
  }
  update(dt) {
    for (let i = this.rising.length - 1; i >= 0; i--) { const f = this.rising[i]; f.t += dt * 3; const e = clamp(f.t); f.it.sx = f.it.sz = Math.max(0.01, f.q * 1.25 * e); f.it.sy = Math.max(0.01, f.q * e); f.it.dirty = true; if (f.t >= 1) this.rising.splice(i, 1); }
    for (const it of this.spin) { it.rz = 0; it.ry += 0; }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i]; f.delay -= dt; if (f.delay > 0) continue; const it = f.it; f.vy -= 26 * dt; it.y += f.vy * dt; it.x += f.vx * dt; it.z += f.vz * dt; it.rx += f.rx * dt; it.rz += f.rz * dt; it.dirty = true;
      if (it.y < 0.2) { this.falling[i] = this.falling[this.falling.length - 1]; this.falling.pop(); it.y = 0; this.pools.kill(it); this.hooks.impact?.(it.x, it.z, f.col, f.roof); this.spawnDebris(it.x, 0.8, it.z, f.col, 3, 6); }
    }
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i], it = d.it; d.life -= dt; if (d.life <= 0) { this.debris[i] = this.debris[this.debris.length - 1]; this.debris.pop(); this.pools.kill(it); continue; }
      if (!d.rest) { d.vy -= 24 * dt; it.x += d.vx * dt; it.y += d.vy * dt; it.z += d.vz * dt; it.rx += d.w * dt; it.rz += d.w2 * dt; if (it.y < 0.22 * d.s) { it.y = 0.22 * d.s; if (Math.abs(d.vy) < 2) d.rest = true; d.vy *= -0.38; d.vx *= 0.6; d.vz *= 0.6; d.w *= 0.5; d.w2 *= 0.5; } it.dirty = true; }
      if (d.life < 0.5) { const s = d.s * d.life * 2; it.sx = it.sy = it.sz = s; it.dirty = true; }
    }
  }
}
