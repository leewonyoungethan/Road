// Owns the renderer, camera rig and all visual systems. Game logic talks to it through small calls.
import * as THREE from 'three';
import { Env } from './env.js'; import { Post } from './post.js'; import { Particles, Decals, Bolts } from './fx.js'; import { StormView } from './storm.js'; import { U } from './shared.js';
import { World } from '../world/world.js'; import { clamp, damp, lerp } from '../core/util.js';
export const QUALITY = [
  { name: 'low', groundTex: 1024, grass: 37700, shadow: 1024, msaa: 0, ao: 0, dof: 0, parts: 900, pr: 0.75, minPix: 1.6e-5 },
  { name: 'medium', groundTex: 2048, grass: 101500, shadow: 2048, msaa: 2, ao: 0, dof: 1, parts: 1800, pr: 1, minPix: 7e-6 },
  { name: 'high', groundTex: 2048, grass: 188500, shadow: 2048, msaa: 4, ao: 1, dof: 1, parts: 3000, pr: 1.25, minPix: 3.5e-6 },
  { name: 'ultra', groundTex: 4096, grass: 319000, shadow: 4096, msaa: 4, ao: 1, dof: 1, parts: 4000, pr: 2, minPix: 1.5e-6 },
];
export class View {
  constructor(canvas, quality) {
    this.canvas = canvas; const q = this.q = QUALITY[quality]; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__shot }); r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = q.shadow > 0; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(42, 1, 1, 4200); this.env = new Env(this.scene, q); this.post = new Post(r, q); this.parts = new Particles(this.scene, q.parts); this.parts.density = q.parts / 3000; this.decals = new Decals(this.scene); this.bolts = new Bolts(this.scene); this.storm = new StormView(this.scene);
    this.shake = 0; this.shakeT = 0; this.cf = new THREE.Vector3(); this.dist = 24; this.yaw = 0; this.pitch = 0.85; this.ca = 0; this.hurt = 0; this.flash = 0; this.fov = 42; this.scaleAdj = 1; this.orbit = null; this.ray = new THREE.Raycaster(); this.v = new THREE.Vector3(); this.resize();
  }
  resize() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, this.q.pr) * this.scaleAdj; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.post.setSize(Math.max(2, Math.floor(w * pr)), Math.max(2, Math.floor(h * pr))); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  load(biome, seed) { if (this.world) this.world.dispose(); this.parts.clear(); this.env.setBiome(biome); this.biome = biome; this.world = new World(this.scene, this.r, biome, seed, this.q); return this.world; }
  addShake(a) { this.shake = Math.min(1.2, this.shake + a * (this.shakeK ?? 1)); }
  // f: focus point, R: storm radius
  camera(dt, f, o = {}) {
    const portrait = this.cam.aspect < 1 ? 1.3 : 1; const D = (o.dist ?? 24) * portrait, k = o.snap ? 1 : 1 - Math.exp(-(o.k ?? 5) * dt); this.dist += (D - this.dist) * (o.snap ? 1 : 1 - Math.exp(-2.2 * dt)); this.cf.x += (f.x - this.cf.x) * k; this.cf.y += (f.y - this.cf.y) * k; this.cf.z += (f.z - this.cf.z) * k; this.pitch = o.snap ? (o.pitch ?? this.pitch) : damp(this.pitch, o.pitch ?? 0.85, 2, dt); this.yaw = o.snap ? (o.yaw ?? 0) : damp(this.yaw, o.yaw ?? 0, 3, dt);
    this.fov = damp(this.fov, (o.fov ?? 42), 6, dt); if (Math.abs(this.cam.fov - this.fov) > 0.02) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
    const c = this.cam, cp = Math.cos(this.pitch); c.position.set(this.cf.x + Math.sin(this.yaw) * cp * this.dist, this.cf.y + Math.sin(this.pitch) * this.dist, this.cf.z + Math.cos(this.yaw) * cp * this.dist); c.lookAt(this.cf.x, this.cf.y, this.cf.z); this.shakeT += dt * 31; const s = this.shake * this.shake * 0.05; c.rotateX(Math.sin(this.shakeT * 1.13) * s * 0.7); c.rotateY(Math.sin(this.shakeT * 1.37 + 2) * s * 0.7); c.rotateZ(Math.sin(this.shakeT * 0.91 + 5) * s); this.shake = Math.max(0, this.shake - dt * 1.7); const nr = Math.max(0.8, this.dist * 0.12); if (Math.abs(c.near - nr) > nr * 0.05) { c.near = nr; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
  groundAt(nx, ny, y = 0) { this.v.set(nx, ny, 0.5).unproject(this.cam).sub(this.cam.position).normalize(); const t = this.v.y < -0.02 ? (y - this.cam.position.y) / this.v.y : 400; return { x: this.cam.position.x + this.v.x * t, z: this.cam.position.z + this.v.z * t }; }
  toScreen(x, y, z) { this.v.set(x, y, z).project(this.cam); return { x: (this.v.x * 0.5 + 0.5) * innerWidth, y: (-this.v.y * 0.5 + 0.5) * innerHeight, ok: this.v.z < 1 }; }
  frame(dt, t) {
    U.uTime.value = t; const w = this.world, vs = this.dist * 0.62; this.ca = damp(this.ca, 0, 5, dt); this.hurt = damp(this.hurt, 0, 3.2, dt); this.flash = damp(this.flash, 0, 7, dt);
    this.env.update(dt, t, this.cf, Math.max(20, vs * 1.25), this.bflash || 0); this.bflash = damp(this.bflash || 0, 0, 9, dt); this.parts.update(dt); this.bolts.update(dt, this.cam.position); this.decals.flush(); w.flushScar(); w.pieces.pack(this.cam, this.dist * 0.16, this.q.minPix);
    if (w.grassMat) { const l = w.grassMat.uniforms.uLit.value; l.set(this.biome.sun).multiplyScalar(this.env.sun.intensity * 0.32); l.r += this.env.hemi.color.r * this.env.hemi.intensity * 0.3; l.g += this.env.hemi.color.g * this.env.hemi.intensity * 0.3; l.b += this.env.hemi.color.b * this.env.hemi.intensity * 0.3; }
    this.r.info.reset(); this.post.render(this.scene, this.cam, { focus: this.focusD || this.dist, hurt: this.hurt, ca: this.ca, flash: this.flash, grade: this.biome.grade });
  }
}
