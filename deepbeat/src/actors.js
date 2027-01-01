import * as THREE from 'three';
import * as C from './core.js';
import { clamp, R } from './core.js';
import { LAYERS, U } from './world.js';
import { part, merge, G, paintMat, heartShape } from './scenery.js';
import { randDir } from './fx.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), a1 = V(), a2 = V(), a3 = V(), UPY = V(0, 1, 0), M = new THREE.Matrix4();
function face(o, fwd, up) { a3.crossVectors(up, fwd).normalize(); a2.crossVectors(fwd, a3).normalize(); M.makeBasis(a3, a2, fwd); o.quaternion.setFromRotationMatrix(M); }
const mat = () => paintMat({ rough: 0.35, beat: 1.2 });

function miteGeo(c) { return merge([part(G.sph(0.34, 14, 10), c, { s: [1, 0.85, 1.1], glow: 0.08 }), part(G.sph(0.22, 12, 8), 0x2a1b33, { p: [0, 0.02, 0.3] }), ...[-1, 1].flatMap(s => [part(G.sph(0.075, 8, 6), 0xffffff, { p: [s * 0.1, 0.1, 0.47], glow: 0.7 }), part(G.sph(0.035, 6, 5), 0x1a0f20, { p: [s * 0.1, 0.1, 0.54] }), part(G.cyl(0.015, 0.02, 0.3, 5), 0x2a1b33, { p: [s * 0.12, 0.34, 0.26], r: [0.4, 0, -s * 0.4] }), part(G.sph(0.05, 6, 5), c, { p: [s * 0.18, 0.48, 0.32], glow: 2.5 }), ...[0, 1, 2].map(i => part(G.cap(0.035, 0.16), 0x2a1b33, { p: [s * 0.3, -0.22, -0.18 + i * 0.18], r: [0, 0, s * 0.6] }))])]); }
function thiefGeo() { const f = 0xf2e6d8; return merge([part(G.sph(0.36, 16, 12), f, { s: [1, 0.95, 1.35], top: 0xffffff }), part(G.sph(0.27, 14, 10), f, { p: [0, 0.14, 0.42], top: 0xffffff }), part(G.box(0.56, 0.15, 0.3), 0x3a2f5c, { p: [0, 0.2, 0.55] }), part(G.sph(0.07, 8, 6), 0xff6f9a, { p: [0, 0.08, 0.7], glow: 0.4 }), ...[-1, 1].flatMap(s => [part(G.sph(0.06, 8, 6), 0xfff6b0, { p: [s * 0.13, 0.21, 0.69], glow: 2 }), part(G.sph(0.14, 10, 8), 0xffb8c8, { p: [s * 0.22, 0.42, 0.32], s: [1, 1, 0.35] }), part(G.cap(0.07, 0.1), 0xffb8c8, { p: [s * 0.25, -0.3, 0.3] }), part(G.cap(0.07, 0.1), 0xffb8c8, { p: [s * 0.25, -0.3, -0.25] })]), part(G.sph(0.34, 12, 10), 0xc9824a, { p: [0, 0.5, -0.25], top: 0xffc07a }), part(G.tor(0.12, 0.04, 6, 14), 0xffd75a, { p: [0, 0.78, -0.25], r: [1.57, 0, 0], glow: 0.5 }), part(G.cyl(0.03, 0.01, 0.7, 6), 0xffb8c8, { p: [0, 0, -0.7], r: [1.9, 0, 0] })]); }
function jellyGeo() { return merge([part(new THREE.SphereGeometry(0.5, 18, 10, 0, 6.3, 0, 1.7), 0x35d8c0, { top: 0x9affec, glow: 0.35 }), part(G.sph(0.2, 10, 8), 0xff9ae0, { p: [0, 0.14, 0], glow: 2 }), ...[0, 1, 2, 3, 4, 5].map(i => part(G.cyl(0.03, 0.008, 0.9 + (i % 2) * 0.4, 5), 0x8ffff0, { p: [Math.cos(i * 1.047) * 0.3, -0.5, Math.sin(i * 1.047) * 0.3], glow: 1 }))]); }
function spitGeo() { return merge([part(G.ico(0.5, 1), 0x3a2440, { top: 0x6a3a5a }), part(G.sph(0.3, 14, 10), 0xfff2e0, { p: [0, 0, 0.32], glow: 0.5 }), part(G.sph(0.17, 12, 8), 0xff4a2a, { p: [0, 0, 0.53], glow: 2 }), part(G.sph(0.08, 8, 6), 0x1a0a10, { p: [0, 0, 0.66] }), ...Array.from({ length: 8 }, (_, i) => part(G.cone(0.1, 0.42, 5), 0x6a3a5a, { p: [Math.cos(i * 0.785) * 0.55, Math.sin(i * 0.785) * 0.55, -0.08], r: [0, 0, i * 0.785 - 1.57], top: 0xff8a5a, glow: 0.4 }))]); }

export class Actors {
  constructor(g) { this.g = g; this.list = []; this.orbs = []; this.bombs = []; this.mat = mat(); this.geo = {}; this.tMite = 8; this.tThief = 50; this.tJelly = 3; this.orbG = new THREE.IcosahedronGeometry(0.3, 2); this.bombG = merge([part(G.sph(0.19, 14, 10), 0x35305a, { top: 0x6a64a8 }), part(G.cyl(0.07, 0.07, 0.08, 8), 0xffc145, { p: [0, 0.2, 0] }), part(G.sph(0.06, 8, 6), 0xffe07a, { p: [0, 0.3, 0], glow: 5 })]); }
  geom(k, f) { return this.geo[k] || (this.geo[k] = f()); }
  clear() { for (const a of this.list) { a.dead = true; this.g.scene.remove(a.m); } for (const o of this.orbs) this.g.scene.remove(o.m); for (const b of this.bombs) this.g.scene.remove(b.m); this.list = []; this.orbs = []; this.bombs = []; this.tThief = 50; this.tMite = 8; }
  // an open spot with room to stand, near p
  findAir(p, lo, hi, clear = 0.8) { const W = this.g.world; for (let i = 0; i < 40; i++) { randDir(a1).multiplyScalar(rnd(lo, hi)).add(p); const r = a1.length(); if (r < C.SHELL_R + 1 || r > R - 6) continue; if (W.sample(a1.x, a1.y, a1.z) < -clear) return a1.clone(); } return null; }
  add(kind, p, o = {}) {
    const L = C.layerAt(p.length()), geo = kind === 'mite' ? this.geom('mite' + L, () => miteGeo(LAYERS[L].glow)) : kind === 'thief' ? this.geom('thief', thiefGeo) : kind === 'jelly' ? this.geom('jelly', jellyGeo) : this.geom('spit', spitGeo);
    const m = new THREE.Mesh(geo, this.mat); m.position.copy(p); this.g.scene.add(m);
    const a = { kind, m, p: m.position, v: V(), hp: 1, t: 0, L, fwd: randDir(), up: p.clone().normalize(), ph: rnd(0, 6), hit: 0, fuse: 0, cd: 0, ...o }; if (kind === 'mite') a.hp = 1 + L * 0.35; if (kind === 'thief') a.hp = 3; if (kind === 'spit') a.hp = 2.6 + L * 0.3; this.list.push(a); return a;
  }
  kill(a, loot = true) {
    const g = this.g; const at = this.list.indexOf(a); if (at < 0) return; a.dead = true; g.scene.remove(a.m); this.list.splice(at, 1); if (!loot) return;
    const c = a.kind === 'thief' ? 0xffd75a : a.kind === 'jelly' ? 0x6fffe0 : LAYERS[a.L].glow; g.fx.burst(a.p, c, 26, 6, { size: 0.2 }); g.fx.dust(a.p, c, 6, 1.5, 0.5); g.audio.breakOre(4); g.fx.flash(a.p, c, 22, 9);
    if (a.kind === 'mite' || a.kind === 'spit') { g.stats.kills++; g.addFever(4); const n = a.kind === 'spit' ? 3 : 1; for (let i = 0; i < n; i++) g.loot.drop(a.L * 2 + (Math.random() < 0.4 ? 1 : 0), a.p, randDir().multiplyScalar(4)); if (g.mut === 'hive') g.earn(Math.round(C.ORES[a.L * 2].v * 2), a.p); if (a.shrine) g.shrineKill(); }
    if (a.kind === 'jelly') g.gainEnergy(18, a.p);
    if (a.kind === 'thief') { g.unlock('thief'); g.toast(g.t('슬쩍이를 잡았다! 보너스 광석!', 'Caught the Snatcher! Bonus ore!'), 'gold'); g.audio.chest(); for (const ty of a.loot) g.loot.drop(ty, a.p, randDir().multiplyScalar(rnd(3, 7))); for (let i = 0; i < 8; i++) g.loot.drop(Math.min(11, a.L * 2 + 1), a.p, randDir().multiplyScalar(rnd(3, 7))); if (Math.random() < 0.4) g.loot.drop(12, a.p, randDir().multiplyScalar(5)); }
  }
  damage(p, rad, dmg, blast) { let any = false; for (const a of [...this.list]) if (a.p.distanceToSquared(p) < (rad + 0.45) ** 2) { any = true; if (a.kind === 'thief' && a.hit > 0) continue; a.hp -= a.kind === 'thief' ? (blast ? 2 : 1) : dmg; a.hit = a.kind === 'thief' ? 0.3 : 0.12; a1.subVectors(a.p, this.g.pl.pos).normalize(); a.v.addScaledVector(a1, blast ? 7 : 2); this.g.fx.burst(a.p, 0xffffff, 5, 4, { size: 0.12, life: 0.25 }); if (a.hp <= 0) this.kill(a); }
    if (blast) for (const o of this.orbs) if (!o.mine && o.m.position.distanceToSquared(p) < (rad + 1.6) ** 2) { o.mine = true; o.v.copy(this.g.pl.look).multiplyScalar(26); o.m.material = this.orbMat(0x7affea); o.t = 0; this.g.audio.zap(); this.g.pop(this.g.t('되받아치기!', 'Returned!'), '#7affea'); any = true; }
    return any; }
  orbMat(c) { this.om = this.om || {}; return this.om[c] || (this.om[c] = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.6) })); }
  shoot(p, v, c = 0xff5a3a) { const m = new THREE.Mesh(this.orbG, this.orbMat(c)); m.position.copy(p); this.g.scene.add(m); this.orbs.push({ m, v: v.clone(), t: 0, c, mine: false }); }
  throwBomb(p, v, mini = false) { const m = new THREE.Mesh(this.bombG, this.mat); m.position.copy(p); this.g.scene.add(m); this.bombs.push({ m, v: v.clone(), t: mini ? rnd(0.6, 0.9) : 1.5, mini }); }
  update(dt, hitBeat) {
    const g = this.g, W = g.world, pl = g.pl, pp = pl.pos, r = pp.length(), L = C.layerAt(r), inCave = R - r > 14 && r > C.SHELL_R + 1;
    // spawns
    if (inCave && !g.sandbox && !g.shrineRun) {
      this.tMite -= dt * (g.mut === 'hive' ? 2 : 1); const foes = this.list.filter(a => a.kind === 'mite' || a.kind === 'spit').length;
      if (this.tMite < 0) { this.tMite = rnd(9, 15); if (foes < (g.mut === 'hive' ? 8 : 3 + (L > 2 ? 1 : 0))) { const p = this.findAir(pp, 8, 16); if (p) this.add(L >= 3 && Math.random() < 0.45 ? 'spit' : 'mite', p); } }
      this.tJelly -= dt; if (this.tJelly < 0) { this.tJelly = 5; if (L === 2 && this.list.filter(a => a.kind === 'jelly').length < 7) { const p = this.findAir(pp, 9, 22, 1); if (p) this.add('jelly', p); } }
      this.tThief -= dt; if (this.tThief < 0) { this.tThief = rnd(80, 130); if (g.cargoN >= 8 && !this.list.some(a => a.kind === 'thief')) { const p = pp.clone().addScaledVector(pl.fwd, 6).addScaledVector(pl.up, 1); if (!W.protectedAt(p.x, p.y, p.z)) { const a = this.add('thief', p, { loot: [], mode: 0 }); a.fwd.copy(pl.fwd).negate(); g.audio.squeak(); g.toast(g.t('슬쩍이다! 광석을 지켜!', 'A Snatcher! Protect your ore!'), 'red'); } } }
    }
    const slow = g.has('ice') ? 0.6 : 1;
    for (const a of [...this.list]) {
      if (a.dead) continue; a.t += dt; a.hit = Math.max(0, a.hit - dt); a.up.copy(a.p).normalize(); const dx = a1.subVectors(pp, a.p).addScaledVector(pl.up, 0.8), d = dx.length(); dx.multiplyScalar(1 / (d || 1));
      if (d > 48) { this.kill(a, false); continue; }
      if (a.kind === 'mite') {
        // hop on the beat towards the player
        a.v.addScaledVector(a.up, -15 * dt); const s = W.sample(a.p.x, a.p.y, a.p.z); if (s > -0.35) { W.normal(a.p, a2); const vn = a.v.dot(a2); if (vn < 0) a.v.addScaledVector(a2, -vn); a.p.addScaledVector(a2, s + 0.35); a.v.multiplyScalar(Math.exp(-dt * 9)); a.gr = true; } else a.gr = false;
        if (hitBeat && a.gr && !a.fuse) { a.v.addScaledVector(dx, rnd(4.5, 6.5) * slow).addScaledVector(a.up, 5.2); }
        if (d < 1.9 && !a.fuse) { a.fuse = 0.75; g.audio.squeak(); } if (a.fuse) { a.fuse -= dt; a.m.scale.setScalar(1 + (0.75 - a.fuse) * 0.9 + Math.sin(a.t * 50) * 0.07); if (a.fuse <= 0) { const p = a.p.clone(); this.kill(a, false); if (a.shrine) g.shrineKill(); g.explode(p, 1.9, { foe: true, dmg: 14 + a.L * 5 }); continue; } } else a.m.scale.set(1, a.gr ? 0.9 + 0.1 * Math.sin(a.t * 7) : 1.15, 1);
        a.p.addScaledVector(a.v, dt); a.fwd.copy(dx).addScaledVector(a.up, -dx.dot(a.up)).normalize(); face(a.m, a.fwd, a.up);
      } else if (a.kind === 'jelly') {
        a.v.set(Math.sin(a.t * 0.4 + a.ph), Math.sin(a.t * 0.5 + a.ph * 2), Math.cos(a.t * 0.37 + a.ph)).multiplyScalar(0.7); a2.copy(a.p).addScaledVector(a.v, dt * 3); if (W.sample(a2.x, a2.y, a2.z) < -0.9) a.p.addScaledVector(a.v, dt); a.m.quaternion.setFromUnitVectors(UPY, a.up); const k = 1 + 0.16 * g.beat; a.m.scale.set(k, 2 - k, k);
      } else if (a.kind === 'spit') {
        a.v.multiplyScalar(Math.exp(-dt * 2)); const want = d > 9 ? 1 : d < 6 ? -1 : 0; a.v.addScaledVector(dx, want * 5 * dt * slow); a.v.x += Math.sin(a.t * 1.3 + a.ph) * dt * 2; a.v.z += Math.cos(a.t * 1.1 + a.ph) * dt * 2; const s = W.sample(a.p.x, a.p.y, a.p.z); if (s > -0.8) { W.normal(a.p, a2); a.v.addScaledVector(a2, 14 * dt * (s + 1.2)); if (s > -0.5) a.p.addScaledVector(a2, s + 0.5); } a.p.addScaledVector(a.v, dt); face(a.m, dx, a.up);
        if (hitBeat && d < 20) { a.cd++; if (a.cd % 3 === 0) { const e = a2.copy(pp).addScaledVector(pl.up, 1.2); if (W.raycast(a.p, dx, d - 1) < 0) { const p = a.p.clone().addScaledVector(dx, 0.8); this.shoot(p, e.sub(p).normalize().multiplyScalar(8.5 * slow)); g.audio.zap(); } } } a.m.scale.setScalar(1 + (a.cd % 3 === 2 ? 0.22 * g.beat : 0));
      } else if (a.kind === 'thief') {
        // tunnels through solid rock, leaving a passage to chase through
        if (a.mode === 0) { a.fwd.lerp(dx, 1 - Math.exp(-dt * 5)).normalize(); a.p.addScaledVector(a.fwd, 9 * dt); if (d < 1.3) { a.mode = 1; a.t = 0; const n = g.steal(10); a.loot = n; g.audio.squeak(); if (n.length) g.toast(g.t(`슬쩍이가 광석 ${n.length}개를 훔쳤다! 쫓아가!`, `The Snatcher took ${n.length} ore! Chase it!`), 'red'); a.fwd.copy(pl.fwd); g.shake(0.3); } if (a.t > 7) a.mode = 1; }
        else { const t = a.t; a2.copy(a.up).multiplyScalar(Math.sin(t * 1.1 + a.ph) * 0.35 + (a.p.length() > R - 9 ? -0.8 : a.p.length() < C.SHELL_R + 5 ? 0.9 : 0)); a3.crossVectors(a.up, a.fwd).multiplyScalar(Math.sin(t * 1.7 + a.ph) * 1.1); a.fwd.addScaledVector(a2.add(a3), dt * 2.2).normalize(); a.p.addScaledVector(a.fwd, (d > 13 ? 3.2 : 5.9) * slow * (a.hit > 0 ? 0.3 : 1) * dt); a.cd -= dt; if (a.cd <= 0) { a.cd = 0.13; W.carve(a2.copy(a.p).addScaledVector(a.up, 0.25), 1.35, 3); g.fx.rocks(a.p, LAYERS[a.L].a, 2, 3, a.up); if (Math.random() < 0.3) g.audio.squeak(); } if (Math.random() < dt * 20) g.fx.spark(a.p.x, a.p.y, a.p.z, 0, 0, 0, 0xffe07a, 0.25, 0.8);
          if (t > 24) { g.toast(g.t('슬쩍이를 놓쳤다…', 'The Snatcher got away...'), ''); this.kill(a, false); continue; } }
        face(a.m, a.fwd, a.up); a.m.scale.setScalar(1.25 + Math.sin(a.t * 18) * 0.06);
      }
      if (a.hit > 0) a.m.scale.multiplyScalar(1.15);
    }
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i]; if (!o) continue; const p = o.m.position; o.t += dt; p.addScaledVector(o.v, dt); o.m.scale.setScalar(1 + 0.25 * Math.sin(o.t * 20)); if (Math.random() < dt * 25) g.fx.spark(p.x, p.y, p.z, 0, 0, 0, o.mine ? 0x7affea : o.c, 0.3, 0.35);
      let end = o.t > 7 || W.sample(p.x, p.y, p.z) > 0;
      if (o.mine) { if (this.damage(p, 0.9, 4, false)) end = true; if (g.finale && g.finale.orbHit(p)) end = true; } else { a1.copy(pp).addScaledVector(pl.up, 0.9); if (p.distanceToSquared(a1) < 0.9) { g.hurt(14 + L * 3); end = true; } }
      if (end) { g.fx.burst(p, o.mine ? 0x7affea : o.c, 12, 4, { size: 0.16, life: 0.35 }); g.scene.remove(o.m); const at = this.orbs.indexOf(o); if (at >= 0) this.orbs.splice(at, 1); }
    }
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i]; if (!b) continue; const p = b.m.position; b.t -= dt; if (!pl.zeroG) b.v.addScaledVector(a1.copy(p).normalize(), -16 * g.grav * dt); a2.copy(p).addScaledVector(b.v, dt); if (W.sample(a2.x, a2.y, a2.z) > -0.16) { W.normal(a2, a1); const vn = b.v.dot(a1); if (vn < 0) b.v.addScaledVector(a1, -1.4 * vn).multiplyScalar(0.6); p.addScaledVector(a1, 0.04); } else p.copy(a2);
      b.m.rotation.x += dt * 6; b.m.scale.setScalar(1 + (b.t < 0.5 ? Math.abs(Math.sin(b.t * 30)) * 0.35 : 0)); if (Math.random() < dt * 40) g.fx.spark(p.x, p.y, p.z, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), 0xffc04a, 0.14, 0.3);
      if (b.t <= 0) { g.scene.remove(b.m); this.bombs.splice(i, 1); g.explode(p.clone(), b.mini ? 2.2 : 3 + g.up.bomb * 0.28, {}); }
    }
  }
}

// ---- the heart chamber ------------------------------------------------------
export function whaleGeo() { // a lofted little star whale, nose towards +Z
  const N = 44, S = 28, pos = [], col = [], gl = [], idx = [], prof = (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.8) * (1 - 0.55 * smoothT(t)) + 0.035, c = new THREE.Color(), top = new THREE.Color(0x5b86f2), bel = new THREE.Color(0xffdcec), mid = new THREE.Color(0xa98cff);
  function smoothT(t) { return C.smooth(0.25, 1, t); }
  for (let i = 0; i <= N; i++) { const t = i / N, z = 3.2 - t * 7.2, r = prof(t) * 1.55, y0 = C.smooth(0.55, 1, t) * 0.55; for (let j = 0; j <= S; j++) { const a = j / S * 6.28318, cx = Math.cos(a), sy = Math.sin(a), x = cx * r * 1.08, y = sy * r * (sy < 0 ? 0.82 : 0.95) + y0; pos.push(x, y, z); const k = C.smooth(-0.45, 0.1, sy); c.copy(bel).lerp(k > 0.5 ? mid : bel, k).lerp(top, C.smooth(0.0, 0.8, sy)); col.push(c.r, c.g, c.b); gl.push(0.05 + (sy < -0.1 && j % 2 === 0 && t < 0.5 ? 0.16 : 0)); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(gl, 1));
  const fin = (x, z, rz, s, ry = 0) => part(G.sph(1, 14, 8), 0x5f78e0, { p: [x, -0.35, z], r: [0, ry, rz], s, top: 0x8fa0ff });
  return merge([g.toNonIndexed(), fin(1.75, 1.0, -0.35, [1.15, 0.13, 0.48], 0.5), fin(-1.75, 1.0, 0.35, [1.15, 0.13, 0.48], -0.5), part(G.sph(1, 14, 8), 0x5f78e0, { p: [0.72, 0.62, -4.25], r: [0, 0.6, 0.12], s: [0.95, 0.1, 0.45], top: 0x9fb0ff }), part(G.sph(1, 14, 8), 0x5f78e0, { p: [-0.72, 0.62, -4.25], r: [0, -0.6, -0.12], s: [0.95, 0.1, 0.45], top: 0x9fb0ff }),
    ...[-1, 1].flatMap(s => { const at = (z, a, k = 1) => { const t = (3.2 - z) / 7.2, r = prof(t) * 1.55 * k, sy = Math.sin(a); return [s * Math.cos(a) * r * 1.08, sy * r * (sy < 0 ? 0.82 : 0.95) + C.smooth(0.55, 1, t) * 0.55, z]; };
      const grin = new THREE.CatmullRomCurve3([at(3.02, -0.5, 1.01), at(2.8, -0.42, 1.01), at(2.45, -0.3, 1.01), at(2.1, -0.12, 1.01)].map(p => V(...p)));
      return [part(G.sph(0.25, 16, 12), 0x1b1838, { p: at(1.75, 0.02, 1.0), s: [0.45, 1, 1] }), part(G.sph(0.085, 10, 8), 0xffffff, { p: at(1.83, 0.09, 1.07), glow: 0.5 }), part(G.sph(0.22, 12, 8), 0xff8ab0, { p: at(1.5, -0.25, 0.97), s: [0.3, 0.7, 1], glow: 0.3 }), part(new THREE.TubeGeometry(grin, 14, 0.028, 5), 0x1b1838, {}),
        ...Array.from({ length: 22 }, (_, i) => { const z = 2.0 - i * 0.25, a = 0.42 + 0.85 * Math.abs(Math.sin(i * 2.4)); return part(G.sph(0.035 + (i % 4) * 0.016, 7, 5), i % 3 ? 0xfff0a8 : 0x9fe8ff, { p: at(z, a, 1.0), glow: 1.6 }); })]; })]);
}
export function whaleMat() { const m = paintMat({ rough: 0.35, beat: 0.8 }), b = m.onBeforeCompile; m.onBeforeCompile = (s) => { b(s); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'float wz=clamp((1.-position.z)*.22,0.,1.3); transformed.y+=sin(uTime*1.5-position.z*.45)*wz*wz*.75; float fx=max(abs(position.x)-1.,0.); transformed.y+=sin(uTime*1.5+1.)*fx*.55;\n#include <project_vertex>'); }; m.customProgramCacheKey = () => 'whale'; return m; }

export class Finale {
  constructor(g) {
    this.g = g; const grp = this.grp = new THREE.Group(); g.scene.add(grp); this.state = 'idle'; this.t = 0;
    // translucent egg-heart with the sleeper curled inside
    this.whale = new THREE.Mesh(whaleGeo(), whaleMat()); this.whale.scale.setScalar(0.78); grp.add(this.whale);
    this.shell = new THREE.Mesh(new THREE.IcosahedronGeometry(4.6, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uOpen: { value: 0 } }, vertexShader: 'uniform float uTime,uBeat; varying vec3 vN,vV,vP; void main(){vec3 n=normalize(position); float w=sin(n.x*3.+uTime)*.05+sin(n.y*4.-uTime*.7)*.05; vec3 p=position*(1.+w+uBeat*.055); vP=n; vec4 m=modelViewMatrix*vec4(p,1.); vN=normalize(normalMatrix*n); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float uTime,uBeat,uOpen; uniform sampler2D uTex; varying vec3 vN,vV,vP; void main(){float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2); float v=1.-smoothstep(0.,.14,texture2D(uTex,vP.xy*.55+vP.z*.3).g); vec3 c=mix(vec3(1.,.42,.55),vec3(1.,.78,.45),vP.y*.5+.5); gl_FragColor=vec4(c*(f*1.5+v*(.5+1.6*uBeat)+.10+.15*uBeat),(f*.75+v*.35+.13)*(1.-uOpen));}' }));
    this.shell.renderOrder = 4; grp.add(this.shell);
    this.thorns = []; const tm = this.tm = paintMat({ rough: 0.5, beat: 1.5 });
    for (let i = 0; i < 6; i++) {
      const y = 1 - (i + 0.5) / 3, a = i * 2.4 + 0.4, s = Math.sqrt(1 - y * y), d = V(s * Math.cos(a), y, s * Math.sin(a)), side = V().crossVectors(d, V(0.3, 1, 0.2)).normalize(), pts = [], geos = [];
      for (let k = 0; k <= 10; k++) { const t = k / 10; pts.push(d.clone().multiplyScalar(18.5 - t * 13.6).addScaledVector(side, Math.sin(t * 5 + i) * 1.3 * Math.sin(t * Math.PI))); }
      const curve = new THREE.CatmullRomCurve3(pts); geos.push(part(new THREE.TubeGeometry(curve, 40, 0.5, 8), 0x2c1834, {})); for (let k = 0; k < 20; k++) { const t = 0.05 + k / 21, p = curve.getPoint(t), o = randDir(); geos.push(part(G.cone(0.16, 0.9, 5).translate(0, 0.45, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UPY, o)), 0x4a2450, { p: p.toArray(), top: 0xff4a7a, glow: 0.35 })); }
      const m = new THREE.Mesh(merge(geos), tm), bp = curve.getPoint(0.42), bulb = new THREE.Mesh(merge([part(G.ico(1.05, 3), 0xff3a5e, { top: 0xffa05a, glow: 0.9 }), part(G.tor(1.0, 0.16, 6, 20), 0x4a2450, {}), part(G.tor(1.0, 0.16, 6, 20), 0x4a2450, { r: [1.57, 0, 0] })]), tm); bulb.position.copy(bp); grp.add(m, bulb); this.thorns.push({ m, bulb, hp: 1, p: bp, dead: false, hit: 0 });
    }
    // the parasite itself
    this.boss = new THREE.Group(); const bg = [part(G.ico(1.9, 3), 0x3a1c44, { top: 0x6a2a5a }), part(G.sph(1.25, 24, 18), 0xfff0e4, { p: [0, 0, 1.0], glow: 0.35 }), part(G.sph(0.72, 20, 14), 0xff2f55, { p: [0, 0, 1.72], glow: 1.4 }), part(G.sph(0.34, 14, 10), 0x16060f, { p: [0, 0, 2.22] })];
    for (let i = 0; i < 26; i++) { const o = randDir(); if (o.z > 0.35) o.z *= -1; bg.push(part(G.cone(0.3, rnd(1.2, 2.3), 6).translate(0, 0.9, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UPY, o)), 0x4a2450, { p: o.clone().multiplyScalar(1.5).toArray(), top: 0xff5a7a, glow: 0.5 })); }
    this.boss.add(new THREE.Mesh(merge(bg), tm)); this.boss.visible = false; grp.add(this.boss); this.bhp = 1; this.bd = V(0, 1, 0); this.bt = 0; this.reset(false);
  }
  reset(done) { this.state = done ? 'done' : 'idle'; for (const t of this.thorns) { t.dead = done; t.hp = 1; t.m.visible = t.bulb.visible = !done; t.m.scale.setScalar(1); } this.boss.visible = false; this.bhp = 1; this.shell.visible = true; this.shell.material.uniforms.uOpen.value = 0; this.n = 0; }
  orbHit(p) { return this.damage(p, 0.9, 5); }
  damage(p, rad, dmg) {
    if (this.state === 'thorns') for (const t of this.thorns) if (!t.dead && t.p.distanceTo(p) < rad + 1.2) { t.hp -= dmg * 0.034; t.hit = 0.15; this.g.fx.burst(p, 0xff6a7a, 8, 5, { size: 0.16, life: 0.3, grav: 0 }); if (t.hp <= 0) this.killThorn(t); return true; }
    if (this.state === 'boss' && this.boss.position.distanceTo(p) < rad + 2.1) { this.bhp -= dmg * 0.0066; this.hitT = 0.14; this.g.fx.burst(p, 0xffa0a0, 8, 6, { size: 0.18, life: 0.3, grav: 0 }); if (this.bhp <= 0) this.win(); return true; }
    return false;
  }
  killThorn(t) { const g = this.g; t.dead = true; t.bulb.visible = false; this.n++; g.fx.burst(t.p, 0xff5a7a, 70, 11, { size: 0.3, life: 0.9, grav: 0 }); g.fx.ring(t.p, 0xff8aa0, 5, 0.6); g.fx.flash(t.p, 0xff6a7a, 90, 20, 0.5); g.audio.boom(0.7); g.shake(0.6); g.gainEnergy(40, t.p); g.heal(30); const left = this.thorns.filter(x => !x.dead).length; if (left) g.toast(g.t(`가시 뿌리 ${left}개 남음`, `${left} thorn roots left`), 'red'); else { this.state = 'pause'; this.t = 0; g.say('planet', g.t('…조심해! 저게 눈을 떴어!', '...Look out! It opened its eye!'), 3.5); } }
  win() { const g = this.g; this.state = 'won'; this.t = 0; const p = this.boss.position; this.boss.visible = false; g.actors.clear(); for (let i = 0; i < 4; i++) g.fx.burst(p, [0xff5a7a, 0xffc07a, 0xffffff, 0xc06aff][i], 90, 8 + i * 5, { size: 0.35, life: 1.4, grav: 0 }); g.fx.ring(p, 0xffc0d0, 14, 1.2); g.fx.ring(p, 0xffffff, 8, 0.8); g.fx.flash(p, 0xffc0a0, 220, 40, 1.2); g.audio.boom(1.5); g.shake(1); g.slow = 1.2; g.bossBar(null); }
  update(dt, hitBeat) {
    const g = this.g, pl = g.pl, near = pl.pos.length() < 34; this.grp.visible = near || g.titleOn || this.cine; if (!this.grp.visible) return; this.t += dt;
    if (!this.cine) { this.whale.position.set(0, -0.3, 0); this.whale.rotation.set(0.5 + Math.sin(U.uTime.value * 0.3) * 0.08, U.uTime.value * 0.12, 0.25); }
    for (const t of this.thorns) { t.hit = Math.max(0, t.hit - dt); if (t.dead) { if (t.m.visible) { const k = t.m.scale.x + dt * 0.25; t.m.scale.setScalar(k); if (k > 1.22) t.m.visible = false; } } else { t.bulb.scale.setScalar((0.9 + 0.16 * g.beat) * (t.hit > 0 ? 1.18 : 1)); t.bulb.rotation.y += dt; } }
    if (g.titleOn || this.cine) return; const inside = pl.pos.length() < C.HEART_R - 1;
    if (this.state === 'idle' && inside) { this.state = 'thorns'; g.say('planet', g.t('와 줬구나. 가시를 끊어 줘. 박자에 맞춰서!', 'You came. Please break the thorns. On the beat!'), 5); g.unlock('heart'); g.audio.setSong(7); }
    if (this.state === 'thorns' && inside && hitBeat) { const live = this.thorns.filter(t => !t.dead); if (live.length && ++this.bt % 2 === 0) { const t = live[(Math.random() * live.length) | 0], d = V().subVectors(pl.eye, t.p).normalize(), sp = 7 + this.n * 0.6; g.actors.shoot(t.p.clone().addScaledVector(d, 1.6), d.multiplyScalar(sp), 0xff4a6a); g.audio.zap(); } }
    if (this.state === 'pause' && this.t > 2.6) { this.state = 'boss'; this.t = 0; this.bhp = 1; this.boss.visible = true; this.bd.copy(pl.pos).negate().normalize(); if (this.bd.lengthSq() < 0.5) this.bd.set(0, 1, 0); g.audio.boom(1); g.shake(0.8); g.toast(g.t('가시 눈 · 심장을 쥔 자', 'THORN EYE · the one who holds the heart'), 'red'); }
    if (this.state === 'boss') {
      const k = this.bhp < 0.5 ? 1.5 : 1; this.hitT = Math.max(0, (this.hitT || 0) - dt); const ax = a1.set(Math.sin(this.t * 0.23), Math.cos(this.t * 0.31), Math.sin(this.t * 0.17 + 2)).normalize(); this.bd.applyAxisAngle(ax, dt * 0.33 * k).normalize(); this.boss.position.copy(this.bd).multiplyScalar(10.4); a2.subVectors(pl.eye, this.boss.position).normalize(); face(this.boss, a2.clone(), this.bd); this.boss.scale.setScalar((1 + 0.07 * g.beat) * (this.hitT > 0 ? 1.07 : 1));
      if (hitBeat && inside) { const n = ++this.bt, o = this.boss.position, d = V().subVectors(pl.eye, o).normalize(); if (n % 4 === 0) { const u = V().crossVectors(d, this.bd).normalize(), w = V().crossVectors(d, u), c = this.bhp < 0.5 ? 12 : 8; for (let i = 0; i < c; i++) { const a = i / c * 6.283 + n; g.actors.shoot(o.clone().addScaledVector(d, 2), d.clone().multiplyScalar(0.9).addScaledVector(u, Math.cos(a) * 0.55).addScaledVector(w, Math.sin(a) * 0.55).normalize().multiplyScalar(7.5), 0xff7a3a); } g.audio.burst(1); } else if (n % 2 === 0) { for (let i = -1; i <= 1; i++) g.actors.shoot(o.clone().addScaledVector(d, 2.2), d.clone().applyAxisAngle(this.bd, i * 0.17).multiplyScalar(10), 0xff3a6a); g.audio.zap(); } }
      g.bossBar(this.bhp);
    }
    if (this.state === 'won' && this.t > 3) { this.state = 'done'; g.choice(); }
  }
}
