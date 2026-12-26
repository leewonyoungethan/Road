import * as THREE from 'three';
import { U, NL, SKY, litMaterial, skyMaterial, nightMaterial, FSQ_V, DOWN_F, UP_F, FINAL_F } from './shaders.js';
import { Builder } from './builder.js';
import { World } from './world.js';
import { Fx, PAT, rgb } from './fx.js';
import * as M from './models.js';
import { WEAPONS, LEGS, CARS } from '../sim/data.js';
import { damp, clamp, lerp } from '../sim/rng.js';
import { ROAD, KMH } from '../sim/game.js';

// The whole game is one long sunrise. Stops: [dawn, zenith, mid, horizon, sun colour, sun up, stars, key light, ambient, fog, wetness]
const PAL = [
  [0.00, 0x03050f, 0x0a1230, 0x24356e, 0x000000, 0, 1, 0x5a74b8, 1.05, .0034, .35],
  [0.18, 0x03060f, 0x0b1836, 0x2c4a80, 0x000000, 0, 1, 0x6480c0, 1.05, .0034, .4],
  [0.21, 0x020a12, 0x07283a, 0x1c6470, 0x000000, 0, .8, 0x58a0b0, 1.05, .0032, .9],
  [0.39, 0x050a18, 0x0f2c48, 0x347a86, 0x000000, 0, .8, 0x68a8b8, 1.05, .0032, .9],
  [0.41, 0x07041a, 0x240e48, 0x7c2474, 0x000000, 0, .55, 0x7a5ac0, 1.0, .0036, .8],
  [0.59, 0x0b0620, 0x33104c, 0xa4346c, 0xff5a3a, .12, .5, 0x8a5ab8, 1.0, .0034, .6],
  [0.61, 0x120a2c, 0x4c1c4a, 0xc85038, 0xff6a2a, .3, .4, 0xb0607a, 1.0, .0030, .15],
  [0.79, 0x1c1240, 0x743050, 0xf07c40, 0xff8030, .6, .22, 0xd07a68, 1.05, .0028, .1],
  [0.81, 0x26306a, 0x9c5080, 0xffa060, 0xffa050, .8, .1, 0xe09a88, 1.1, .0024, .25],
  [0.96, 0x3a5ca8, 0xd8889a, 0xffc890, 0xffc070, 1, 0, 0xffc0a0, 1.15, .0022, .25],
  [1.00, 0x4a86d0, 0xf0b0a0, 0xffe0b0, 0xffd890, 1.25, 0, 0xffe0c0, 1.25, .0020, .2],
];
const cA = new THREE.Color(), cB = new THREE.Color(), V = () => new THREE.Vector3(), O = () => ({ x: 0, y: 0, z: 0, a: 0 });
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(0, 0, 0, 'YXZ'), v3 = V(), s3 = V(), t1 = O(), t2 = O(), t3 = O();
const HUES = [0xff4f6a, 0x4fd8ff, 0xffd24f, 0xb06aff, 0x5affa0, 0xff8a3a];
const near = (a, b) => 1 - clamp(Math.abs(a) / b, 0, 1);

class Inst { // one instanced draw call per model
  constructor(scene, geo, mat, max) { this.max = max; this.m = new THREE.InstancedMesh(geo, mat, max); this.m.frustumCulled = false; this.t = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); geo.setAttribute('iTint', this.t); geo.setAttribute('iAnim', this.a); scene.add(this.m); this.n = 0; }
  put(p, ry, s, r, g, b, w, f = 0, ph = 0, rx = 0, rz = 0) { if (this.n >= this.max) return; e3.set(rx, ry, rz); q4.setFromEuler(e3); m4.compose(v3.set(p.x, p.y, p.z), q4, s3.setScalar(s)); this.m.setMatrixAt(this.n, m4); this.t.setXYZW(this.n, r, g, b, w); this.a.setXY(this.n, f, ph); this.n++; }
  flush() { this.m.count = this.n; this.m.visible = this.n > 0; if (this.n) { this.m.instanceMatrix.needsUpdate = this.t.needsUpdate = this.a.needsUpdate = true; } this.n = 0; }
}

export class View {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.autoClear = false; this.r.info.autoReset = false; THREE.ColorManagement.enabled = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(64, 1, .3, 1500); this.mcam = new THREE.PerspectiveCamera(30, 4, .5, 900);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), skyMaterial()); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
    this.nightM = nightMaterial(); this.wall = new THREE.Mesh(new THREE.PlaneGeometry(1100, 200), this.nightM); this.wall.frustumCulled = false; this.wall.renderOrder = 2; this.scene.add(this.wall);
    this.world = new World(this.scene); this.fx = new Fx(this.scene); this.lit = this.world.lit; this.shade = litMaterial({ rim: 1.15 });
    this.en = {}; for (const k in M.SHADES) this.en[k] = new Inst(this.scene, M.shadeGeometry(k), this.shade, k === 'stalker' || k === 'ox' ? 24 : 160);
    this.tr = {}; for (const k of ['car', 'truck', 'wreck', 'barrel', 'ramp']) this.tr[k] = new Inst(this.scene, M.trafficGeometry(k), this.lit, 40);
    this.saw = new Inst(this.scene, M.sawGeometry(), this.lit, 60); this.seg = new Inst(this.scene, M.bossGeometry('segment'), this.shade, 16); this.hand = new Inst(this.scene, M.bossGeometry('hand'), this.shade, 4);
    this.bossMat = litMaterial({ rim: 1.5 }); this.bossMesh = {}; this.car = new THREE.Group(); this.body = new THREE.Group(); this.car.add(this.body); this.scene.add(this.car); this.carMat = litMaterial(); this.mounts = {};
    this.station = new THREE.Mesh(stationGeo(), this.lit); this.station.visible = false; this.scene.add(this.station);
    this.origin = O(); this.camS = { x: 0, h: 6, d: 10, fov: 64, lx: 0, roll: 0 }; this.shake = 0; this.t = 0; this.arcs = []; this.rings = []; this.post = { hurt: 0, flash: 0, fc: [1, 1, 1], gray: 0, fade: 1, ca: 0 }; this.slow = 1; this.slowT = 0; this.freeze = 0; this.trail = []; this.path = [];
    this.opt = { shake: 1, flash: 1, quality: 2, mirror: true }; this.initPost(); this.resize(); this.sunUp = 0;
  }
  // ------------------------------------------------------------------ post chain
  initPost() {
    this.fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.fsq.frustumCulled = false; this.fscene = new THREE.Scene(); this.fscene.add(this.fsq); this.fcam = new THREE.Camera();
    const mk = (f, u) => new THREE.ShaderMaterial({ vertexShader: FSQ_V, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
    this.down = mk(DOWN_F, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } }); this.up = mk(UP_F, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: .8 } });
    const u = {}; for (const k of ['tScene', 'tBloom', 'tMirror']) u[k] = { value: null }; for (const k of ['mirrorOn', 'bloom', 'uTime', 'aspect', 'speed', 'hurt', 'dread', 'ca', 'fade', 'flash', 'gray', 'grain']) u[k] = { value: 0 }; u.mirror = { value: new THREE.Vector4(.36, .83, .28, .14) }; u.flashCol = { value: new THREE.Color(1, 1, 1) }; this.final = mk(FINAL_F, u);
  }
  pass(mat, target) { this.fsq.material = mat; this.r.setRenderTarget(target); this.r.render(this.fscene, this.fcam); }
  resize() {
    const w = innerWidth, h = innerHeight, q = this.opt.quality, pr = Math.min(devicePixelRatio || 1, [.7, 1, 1.5, 2][q]); this.r.setPixelRatio(pr); this.r.setSize(w, h, false); const W = Math.max(2, Math.floor(w * pr)), H = Math.max(2, Math.floor(h * pr));
    for (const t of [this.rt, this.mrt, ...(this.dn || []), ...(this.un || [])]) t?.dispose(); const o = { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter };
    this.rt = new THREE.WebGLRenderTarget(W, H, { ...o, samples: q >= 2 ? 4 : 0 }); this.mrt = new THREE.WebGLRenderTarget(q ? 640 : 320, q ? 160 : 80, o); this.dn = []; this.un = []; let a = W, b = H; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.dn.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); this.un.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); }
    const S = this.ui = clamp(Math.min(w / 1280, h / 720), 1, 3.5), css = document.documentElement.style; css.setProperty('--z', S); css.setProperty('--vw', w / 100 / S + 'px'); css.setProperty('--vh', h / 100 / S + 'px'); // the interface keeps its proportions on big screens
    this.cam.aspect = w / h; this.fx.density = [.45, .75, 1, 1.2][q]; const mw = w < 700 ? Math.min(.52, 230 / w) : Math.min(.3, 520 * S / w), mh = mw * w / h / 4; this.final.uniforms.mirror.value.set(.5 - mw / 2, 1 - mh - 14 * S / h, mw, mh); this.mirrorCss = { w: mw * w / S, h: mh * h / S };
  }
  render(mirrorOn) {
    const r = this.r, f = this.final.uniforms; r.info.reset(); if (mirrorOn && (this.opt.quality || (this.mf = !this.mf))) { this.car.visible = false; r.setRenderTarget(this.mrt); r.clear(); r.render(this.scene, this.mcam); this.car.visible = this.carVis !== false; }
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.cam); let src = this.rt;
    this.dn.forEach((t, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.px.value.set(1 / src.width, 1 / src.height); this.down.uniforms.first.value = i ? 0 : 1; this.pass(this.down, t); src = t; });
    for (let i = this.dn.length - 2; i >= 0; i--) { this.up.uniforms.t.value = src.texture; this.up.uniforms.b.value = this.dn[i].texture; this.up.uniforms.px.value.set(1 / src.width, 1 / src.height); this.pass(this.up, this.un[i]); src = this.un[i]; }
    f.tScene.value = this.rt.texture; f.tBloom.value = src.texture; f.tMirror.value = this.mrt.texture; f.mirrorOn.value = mirrorOn ? 1 : 0; f.bloom.value = .4 * (this.addK ?? 1) ** .5; f.aspect.value = this.cam.aspect; f.uTime.value = this.t % 100; f.grain.value = .035; this.pass(this.final, null);
  }
  // ------------------------------------------------------------------ setup
  setCar(id) {
    if (this.carId === id) return; this.carId = id; const s = M.CAR_SPECS[id]; this.body.traverse(o => o.geometry?.dispose()); for (const w of this.wheels || []) w.geometry.dispose(); this.body.clear(); this.car.children.slice().forEach(c => c !== this.body && this.car.remove(c));
    this.body.add(new THREE.Mesh(M.carGeometry(id, CARS[id].color), this.carMat)); this.wheels = []; const g = M.wheel(s.r, .28); for (const z of [-s.wb, s.wb]) for (const x of [-s.tr, s.tr]) { const w = new THREE.Mesh(g, this.carMat); w.position.set(x, s.r, z); w.rotation.order = 'YXZ'; w.front = z < 0; this.car.add(w); this.wheels.push(w); }
    this.roof = new THREE.Group(); this.roof.position.set(0, { ember: 1.48, sal: 2.1, viper: 1.22, taxi: 1.52, icecream: 2.18, hearse: 1.62 }[id], .3); this.body.add(this.roof); this.mounts = {};
  }
  start(run) { this.run = run; this.fx.track = run.track; this.fx.o = this.origin; this.setCar(run.carId); this.roof.children.slice().forEach(c => { c.geometry.dispose(); this.roof.remove(c); }); this.mounts = {}; this.fx.parts = []; this.arcs = []; this.rings = []; this.path = []; this.trail = []; this.world.reset(run.track, LEGS[run.leg % LEGS.length].biome); run.track.center(run.p.z, this.origin); this.world.update(run.p.z, this.origin, true); this.post.gray = 0; this.slowT = 0; this.shake = 0; this.dawnS = run.dawn; }
  palette(d) {
    let i = 0; while (i < PAL.length - 2 && PAL[i + 1][0] < d) i++; const a = PAL[i], b = PAL[i + 1], f = clamp((d - a[0]) / (b[0] - a[0]), 0, 1), mix = (u, k) => u.value.setHex(a[k]).lerp(cB.setHex(b[k]), f);
    mix(U.uZenith, 1); mix(U.uMid, 2); mix(U.uHorizon, 3); mix(U.uSunCol, 4); const hot = clamp((d - .55) / .3, 0, 1), ex = 1 + hot * .75; for (const u of [U.uZenith, U.uMid, U.uHorizon]) { u.value.r **= ex; u.value.g **= ex; u.value.b **= ex; } this.addK = 1 - hot * .45; U.uSunUp.value = lerp(a[5], b[5], f) * .8; U.uStars.value = lerp(a[6], b[6], f); mix(U.uKeyCol, 7); U.uKeyCol.value.multiplyScalar(.62); U.uAmb.value = lerp(a[8], b[8], f); U.uFog.value = lerp(a[9], b[9], f); U.uWet.value = lerp(a[10], b[10], f);
    const el = lerp(-.07, .16, clamp((d - .6) / .4, 0, 1)); U.uSunDir.value.set(.1, el, -1).normalize(); if (d > .7) U.uKeyDir.value.set(.3, .5, -.7).normalize(); else U.uKeyDir.value.set(-.4, .75, -.1).normalize();
  }
  // ------------------------------------------------------------------ events -> spectacle
  handle(ev, run) {
    const fx = this.fx, R = Math.random, p = run.p, rr = (a, b) => a + (b - a) * R();
    const spark = (x, y, z, n, c, sp = 14, o = {}) => fx.burst(n, () => { const a = R() * 6.28, u = R() * 1.2 - .1; return { x, y, z, vx: Math.cos(a) * sp * R(), vy: u * sp * .8, vz: Math.sin(a) * sp * R(), g: 26, life: rr(.25, .6), s0: .07, s1: .02, c, streak: .03, ...o }; });
    switch (ev.t) {
      case 'hit': if (R() < .5) spark(ev.x, ev.y, ev.z, ev.crit ? 5 : 2, ev.crit ? [2, 1.4, .4] : [1.2, 1.1, 1.4], 12); break;
      case 'kill': {
        const c = rgb(M.TINT[ev.elite ? 'elite' : ev.type] || 0xffffff, 1.5), big = ev.r > 1.6 ? 2 : 1; if (Math.abs(ev.z - p.z) > 90) break;
        fx.burst(7 * big, () => ({ x: ev.x + rr(-.6, .6), y: ev.y + rr(.4, 1.6), z: ev.z + rr(-.6, .6), vx: rr(-7, 7), vy: rr(1, 8), vz: rr(-7, 7), drag: 2.5, life: rr(.3, .7), s0: rr(.6, 1.1) * big, s1: 1.8 * big, c: [.025, .015, .05], a: .85, k: PAT.smoke, add: 0, rot: R() * 6, vr: 1 }));
        spark(ev.x, ev.y + 1, ev.z, 6 * big, c, 17 * big ** .5); fx.part({ x: ev.x, y: ev.y + 1, z: ev.z, life: .2, s0: 2.6 * big, s1: .4, c, a: .7 }); fx.light(ev.x, ev.y + 1, ev.z, 11 * big, c.map(v => v * .8), .2);
        if (ev.elite) { this.kick(.5); this.freeze = Math.max(this.freeze, .05); this.ring(ev.x, ev.z, 14, [2, 1.4, .4], .5); } break; }
      case 'ram': this.kick(ev.big ? .7 : .35); this.freeze = Math.max(this.freeze, ev.big ? .07 : .025); spark(ev.x, 1, ev.z, 16, [2.2, 1.4, .5], 26); fx.part({ x: ev.x, y: 1, z: ev.z, life: .16, s0: 5, s1: 1, c: [1.6, 1.1, .6], a: .9 }); fx.light(ev.x, 1.5, ev.z, 18, [3, 2, 1], .2); break;
      case 'crash': this.kick(.9); this.freeze = .06; spark(ev.x, 1, ev.z, 26, [2.2, 1.3, .4], 30); fx.burst(8, () => ({ x: ev.x, y: 1, z: ev.z, vx: rr(-12, 12), vy: rr(4, 14), vz: rr(-6, 20), g: 30, life: 1, s0: .22, s1: .15, c: [.12, .13, .16], a: 1, k: PAT.tar, add: 0, rot: R() * 6, vr: 14 })); fx.light(ev.x, 1.5, ev.z, 22, [3, 2, 1], .25); break;
      case 'boom': {
        const r = ev.r; if (ev.src === 'tesla' || ev.src === 'fireworks') break; const warm = ev.src === 'landing' ? [.8, .9, 1.3] : ev.src === 'mixtape' ? [1.4, .6, 1.8] : [2, .95, .3]; this.ring(ev.x, ev.z, r * 1.15, warm, .4); this.kick(clamp(r * .05, .15, .9)); if (ev.src === 'landing') { fx.burst(14, i => ({ x: ev.x, y: .3, z: ev.z, vx: Math.cos(i) * 14, vy: 2, vz: Math.sin(i) * 14, drag: 3, life: .6, s0: .8, s1: 2.4, c: [.25, .25, .3], a: .35, k: PAT.smoke, add: 0 })); break; }
        fx.part({ x: ev.x, y: 1.4, z: ev.z, life: .28, s0: r * .9, s1: r * .3, c: warm, a: 1 }); fx.burst(12, () => ({ x: ev.x + rr(-1, 1), y: rr(.5, 2), z: ev.z + rr(-1, 1), vx: rr(-r, r) * 1.6, vy: rr(2, 9), vz: rr(-r, r) * 1.6, drag: 3, life: rr(.35, .8), s0: r * .22, s1: r * .42, c: R() < .5 ? [1.7, .6, .14] : [.05, .04, .06], a: .8, k: PAT.smoke, add: R() < .5 ? 1 : 0, rot: R() * 6, vr: 1 })); spark(ev.x, 1, ev.z, 18, [2.4, 1.3, .4], 28); fx.light(ev.x, 2, ev.z, r * 3, [4, 2, .8], .35); break; }
      case 'firework': { const c = rgb(HUES[Math.floor(ev.hue * 6) % 6], 1.9); fx.burst(20, i => { const a = i / 20 * 6.28 * 3.1, u = rr(-.4, 1); return { x: ev.x, y: ev.y, z: ev.z, vx: Math.cos(a) * 15 * Math.sqrt(1 - u * u * .9), vy: u * 14, vz: Math.sin(a) * 15 * Math.sqrt(1 - u * u * .9), drag: 2.6, g: 7, life: rr(.4, .8), s0: .12, s1: .02, c, streak: .05 }; }); fx.part({ x: ev.x, y: ev.y, z: ev.z, life: .22, s0: ev.r * .9, s1: .5, c, a: .85 }); fx.light(ev.x, ev.y + 1, ev.z, 20, c.map(v => v * 1.6), .3); break; }
      case 'arc': this.arcs.push({ ...ev, life: .13, seed: R() * 99 }); fx.light(ev.x2, ev.y2, ev.z2, 12, [.8, 1.6, 2.6], .13); break;
      case 'bolt': this.arcs.push({ x: ev.x + rr(-3, 3), y: 34, z: ev.z + rr(-3, 3), x2: ev.x, y2: 0, z2: ev.z, life: .16, seed: R() * 99, big: 1 }); this.ring(ev.x, ev.z, 4.5, [.8, 1.4, 2], .3); fx.light(ev.x, 3, ev.z, 26, [1.5, 2.6, 4], .16); break;
      case 'bass': for (let i = 0; i < 3; i++) this.rings.push({ x: p.x, z: p.z, r: ev.r * (1 - i * .16), life: .42, t: -i * .05, c: ev.evo ? [1.6, .5, 1.8] : [.9, .6, 1.9], me: 1 }); this.kick(ev.evo ? .4 : .14); this.pulse = 1; break;
      case 'shoot': if (ev.w === 'shotgun') { fx.part({ x: p.x + .8, y: 1.8, z: p.z + 1.5, life: .09, s0: 1.8, s1: .5, c: [1, 2, 1.5], fr: 1 }); this.kick(.12); } break;
      case 'od': this.flash([1, .7, .3], .8); this.kick(1.4); this.slowT = .35; for (let i = 0; i < 6; i++) this.ring(p.x, p.z, 10 + i * 8, rgb(HUES[i], 2.2), .45 + i * .12); fx.burst(70, i => { const a = i * .7; return { x: p.x, y: 1, z: p.z, vx: Math.cos(a) * rr(10, 34), vy: rr(2, 16), vz: Math.sin(a) * rr(10, 34), g: 14, life: rr(.5, 1.1), s0: .16, s1: .03, c: rgb(HUES[i % 6], 2.2), streak: .05 }; }); fx.light(p.x, 3, p.z, 60, [5, 3, 1.4], .6); break;
      case 'odend': this.kick(1); this.ring(p.x, p.z, 34, [2, 1.4, .5], .6); fx.light(p.x, 3, p.z, 50, [4, 2.6, 1], .5); break;
      case 'perfect': this.slowT = Math.max(this.slowT, .42); this.kick(.6); this.flash([.6, .95, 1], .4); this.ring(p.x, p.z, 17, [.7, 2, 2.4], .5); this.ring(p.x, p.z, 9, [1.6, 2, 2.2], .35); fx.burst(26, i => ({ x: p.x, y: 1, z: p.z, vx: Math.cos(i) * rr(12, 26), vy: rr(1, 9), vz: Math.sin(i) * rr(12, 26), g: 10, life: rr(.4, .8), s0: .12, s1: .02, c: [.7, 2, 2.4], streak: .05 })); break;
      case 'gate': this.kick(.2); this.ring(p.x, p.z, 8, [2, 1.6, .5], .35); fx.burst(14, i => ({ x: ev.x + (i % 2 ? 3.4 : -3.4), y: rr(.5, 5), z: ev.z, vx: rr(-6, 6), vy: rr(2, 9), vz: rr(10, 40), g: 14, life: .6, s0: .12, s1: .02, c: [2, 1.6, .5], streak: .04 })); break;
      case 'goldhit': this.kick(.9); this.freeze = Math.max(this.freeze, .07); fx.burst(34, () => ({ x: ev.x, y: rr(1, 3), z: ev.z, vx: rr(-16, 16), vy: rr(6, 22), vz: rr(-10, 30), g: 30, life: rr(.6, 1.2), s0: .2, s1: .12, c: [2.3, 1.6, .3], k: PAT.ember, rot: R() * 6 })); fx.light(ev.x, 2, ev.z, 30, [4, 2.8, .8], .35); if (!ev.left) { this.flash([1, .85, .4], .7); this.slowT = .5; } break;
      case 'eventwin': case 'chain': for (let i = 0; i < 3; i++) this.ring(p.x, p.z, 9 + i * 6, ev.t === 'chain' ? rgb(HUES[(ev.i + i) % 6], 2) : [2, 1.6, .5], .4 + i * .12); this.kick(.3); break;
      case 'close': this.ring(p.x, p.z, 5, [.6, 1.6, 2], .3); this.kick(.1); break;
      case 'nitro': this.kick(.4); this.ring(p.x, p.z, 8, [.5, 1.1, 2.4], .35); break; case 'dash': this.kick(.1); break; case 'jump': this.kick(.3); break;
      case 'scrape': spark(ev.x + Math.sign(ev.x), .6, ev.z, 16, [2.4, 1.5, .5], 16, { vz: -22 }); this.kick(.15); break;
      case 'hurt': this.kick(.8); this.post.hurt = 1; this.freeze = Math.max(this.freeze, .05); break;
      case 'caught': this.kick(1); break;
      case 'slam': if (ev.sweep) break; this.kick(ev.kind === 'lane' ? .3 : .45); if (ev.kind === 'circle') { this.ring(ev.x, ev.z, ev.r * 1.5, [1.4, .5, 1.2], .35); fx.burst(10, i => ({ x: ev.x + Math.cos(i) * ev.r * .6, y: .3, z: ev.z + Math.sin(i) * ev.r * .6, vx: Math.cos(i) * 9, vy: rr(3, 9), vz: Math.sin(i) * 9, drag: 2, life: .7, s0: .7, s1: 2.2, c: [.05, .03, .08], a: .8, k: PAT.smoke, add: 0 })); } else for (let k = -1; k < 9; k++) fx.part({ x: ev.x, y: 1.5, z: p.z + k * 7, life: .3, s0: 3.6, s1: 1, c: [1.6, .35, .9], a: .8 }); break;
      case 'elite': break;
      case 'phase': this.flash([.9, .2, .5], .45); this.kick(1); break;
      case 'bossdead': this.slowT = 1.7; this.flash([1, .95, .85], .85); this.kick(1.6); for (let i = 0; i < 5; i++) this.ring(ev.x, ev.z, 14 + i * 9, [2, 1.6, 1], .7 + i * .22); fx.burst(110, () => ({ x: ev.x + rr(-3, 3), y: rr(1, 8), z: ev.z + rr(-3, 3), vx: rr(-26, 26), vy: rr(2, 26), vz: rr(-26, 26), g: 12, drag: .8, life: rr(.8, 1.9), s0: .16, s1: .04, c: rgb(HUES[Math.floor(R() * 6)], 2), streak: .05 })); fx.burst(34, () => ({ x: ev.x, y: rr(1, 7), z: ev.z, vx: rr(-16, 16), vy: rr(0, 14), vz: rr(-16, 16), drag: 1.6, life: rr(.8, 1.6), s0: 2, s1: 6, c: [.03, .02, .06], a: .9, k: PAT.smoke, add: 0, rot: R() * 6 })); fx.light(ev.x, 5, ev.z, 80, [6, 5, 3.5], 1.2); break;
      case 'level': this.ring(p.x, p.z, 11, [1.8, 1.5, .7], .5); break; case 'evolve': this.flash([1, .9, .6], .7); this.kick(.8); for (let i = 0; i < 3; i++) this.ring(p.x, p.z, 12 + i * 8, [2, 1.6, .6], .6 + i * .15); break;
      case 'revive': this.flash([1, .9, .7], .8); this.kick(1.4); this.slowT = 1; break;
      case 'dead': this.kick(1.4); this.slowT = 2.2; fx.burst(50, () => ({ x: p.x, y: 1, z: p.z, vx: rr(-16, 16), vy: rr(4, 20), vz: rr(-10, 20), g: 22, life: rr(.8, 1.6), s0: .1, c: [2, 1, .3], streak: .04 })); fx.light(p.x, 2, p.z, 40, [5, 2.4, .8], .8); break;
      case 'heal': fx.burst(10, () => ({ x: p.x + rr(-1.4, 1.4), y: rr(.3, 1.5), z: p.z + rr(-2, 2), vy: rr(2, 5), life: .7, s0: .16, c: [.4, 2, .9], k: PAT.ember })); break;
      case 'leg': if (this.run === run) { this.world.reset(run.track, LEGS[ev.i % LEGS.length].biome); run.track.center(p.z, this.origin); this.world.update(p.z, this.origin, true); } break;
    }
  }
  kick(k) { this.shake = Math.min(1.8, Math.max(this.shake, k) + k * .25); }
  flash(c, k) { if (this.opt.flash) { this.post.flash = k * this.opt.flash; this.post.fc = c; } }
  emit(n, f) { if (this.fx.parts.length > 1000 * this.fx.density) return; /* leave room for explosions */ for (n *= this.k; n > 0; n--) if (Math.random() < n) f(); } // n = average count per 1/60 s, whatever the frame rate
  ring(x, z, r, c, life) { this.rings.push({ x, z, r, c, life, t: 0 }); }

  // ------------------------------------------------------------------ frame. mode: play | menu | garage | stop | dead | win
  frame(run, dt, mode, real = dt) {
    const p = run.p, fx = this.fx, tr = run.track, ref = run.refV; this.t += real; this.k = dt * 60; U.uTime.value = this.t % 7200; const R = Math.random;
    tr.center(p.z, this.origin); const o = this.origin; this.world.update(p.z, o); this.dawnS = mode === 'win' ? damp(this.dawnS, 1, .5, real) : damp(this.dawnS ?? run.dawn, Math.max(run.dawn, 0), 1, real); this.palette(this.menuDawn ?? this.dawnS);
    this.camera(run, real, mode); fx.begin(this.cam, tr, o); this.nLights = 1;
    // car
    const cp = fx.at(p.x, p.z, p.y, t1), a = cp.a, slope = Math.atan((tr.height(p.z + 2) - tr.height(p.z - 2)) / 4); this.car.position.set(cp.x, cp.y, cp.z); const yaw = clamp(p.vx * .012, -.4, .4); this.car.rotation.set(slope + (p.air ? clamp(p.vy * .018, -.25, .3) : 0), -a - yaw, p.dash > 0 ? 0 : 0, 'YXZ');
    const acc = (p.v - (this.pv ?? p.v)) / Math.max(dt, .004); this.pv = p.v; this.pitch = damp(this.pitch || 0, dt ? clamp(acc * .0022, -.09, .08) : 0, 7, real); this.body.rotation.x = this.pitch; this.body.rotation.z = damp(this.body.rotation.z, clamp(p.vx * .009, -.16, .16), 9, real); this.body.position.y = Math.sin(this.t * 31) * .008 * p.v * .02;
    this.spin = (this.spin || 0) - p.v * dt / .42; for (const w of this.wheels) { w.rotation.x = this.spin; w.rotation.y = w.front ? -p.steer * .35 : 0; }
    this.carMat.uniforms.uTint.value.set(1, 1, 1, p.inv > 0 && p.hurtT < .6 && Math.sin(this.t * 50) > 0 ? .7 : 0); this.car.visible = this.carVis = !(mode === 'dead' && this.deadT > .1);
    for (const w of run.weapons) if (!this.mounts[w.id]) { const g = this.mounts[w.id] = new THREE.Mesh(M.mountGeometry(w.id), this.carMat); this.roof.add(g); } if (this.mounts.mirror) this.mounts.mirror.rotation.y = this.t * 2; if (this.mounts.saws) this.mounts.saws.rotation.x = this.spin;
    fx.decal(fx.mix, p.x, p.z, 1.7 + p.y * .1, 3.1 + p.y * .1, [0, 0, 0], .62 / (1 + p.y * .2), PAT.tar, 3, .03);
    const hd = U.uHeadDir.value.set(Math.sin(a + yaw), -.055, -Math.cos(a + yaw)).normalize(); U.uHeadPos.value.set(cp.x + hd.x * 2, cp.y + .9, cp.z + hd.z * 2); const beams = run.weapons.find(w => w.id === 'beams'); U.uHeadCone.value.set(beams?.evo ? .78 : .9, .985); U.uHeadRange.value = 88; const day = 1 - this.dawnS * .55; U.uHeadCol.value.setRGB(2.5 * day, 2.2 * day, 1.75 * day); if (mode === 'dead') U.uHeadCol.value.setScalar(0);
    this.light(0, cp.x - hd.x * 3, cp.y + 5, cp.z - hd.z * 3, 15, .5, .46, .5);
    if (mode !== 'dead') for (const s of [-1, 1]) { const q = fx.at(p.x + s * .6 - yaw * 2.2, p.z - 2.2, p.y + .78, t2); fx.sprite(fx.add, q, p.brake ? 1.1 : .55, [2, .16, .1], p.brake ? 1 : .55); const h = fx.at(p.x + s * .6, p.z + 2.3, p.y + .68, t2); if (mode === 'menu') { fx.sprite(fx.add, h, .62, [1.4, 1.2, .8], .8); } }
    // the soft pool of the ordinary headlights
    if (mode !== 'dead' && !beams) fx.strip(fx.add, p.x, p.x + p.vx * .1, 1.0, 6, p.z + 2.4, p.z + 34, 6, [1, .85, .6], .07 * day, PAT.cone, 0, .3);
    if (mode !== 'garage') this.weaponsFx(run, dt, real);
    this.funFx(run); this.nitroFx(run, dt); this.entities(run, dt); this.hazards(run);
    // the Night
    const nd = mode === 'menu' || mode === 'garage' ? (mode === 'menu' ? 128 : 150) : Math.max(15, 15 + run.night * .72), w = fx.at(0, p.z - nd, 0, t2); this.wall.position.set(w.x, w.y + 62 - clamp(nd, 0, 60) * .1, w.z); this.wall.rotation.y = Math.atan2(cp.x - w.x, cp.z - w.z) + Math.PI; const close = clamp(1 - run.night / 190, 0, 1); this.nightM.uniforms.uNear.value = mode === 'menu' ? .5 : close; this.nightM.uniforms.uFace.value = mode === 'menu' ? 1 : mode === 'garage' ? .5 : clamp(1.25 - run.night / 260, .25, 1); this.nightM.uniforms.uFaceX.value = mode === 'menu' && this.cam.aspect > 1 ? -.043 : 0; this.wall.visible = mode !== 'win' && mode !== 'stop' && !(run.bossDone > 0);
    if (mode === 'play' && close > .1 && dt) this.emit(close * 1.6, () => fx.part({ x: (R() - .5) * 28, y: R() * 3, z: p.z - 16 - R() * 6, vz: 7 + close * 12 * R(), vy: 1 + R() * 2, vx: (R() - .5) * 3, life: .9, s0: 1.6, s1: 3.4, c: [.02, .0, .045], a: .75 * close, k: PAT.smoke, add: 0, rot: R() * 6, fadeIn: 1 }));
    // ambience: rain, snow-like ash, spray
    const bio = this.world.biome, rain = bio === 'coast' ? 5 : bio === 'city' ? 2 : 0; if (dt && this.opt.quality) { if (rain) this.emit(rain, () => fx.part({ x: (R() - .5) * 46, y: 9 + R() * 6, z: p.z + R() * 52 - 6, vy: -38, vx: -5, life: .34, s0: .022, s1: .022, c: [.5, .75, .9], a: .35, streak: .03, fr: .55 })); else this.emit(.35, () => fx.part({ x: (R() - .5) * 50, y: R() * 9, z: p.z + 40 + R() * 40, vx: (R() - .5) * 3, vy: (R() - .4) * 1.4, life: 2.2, s0: .06, s1: .05, c: bio === 'pines' ? [.6, 1.4, .8] : [2, .9, .3], a: .8, fr: .1, fadeIn: 1 })); if (p.v > 45 && !p.air) this.emit(U.uWet.value * .8, () => fx.part({ x: p.x + (R() < .5 ? -.8 : .8), y: .3, z: p.z - 2, vx: (R() - .5) * 3, vy: 2 + R() * 2, vz: 0, life: .45, s0: .4, s1: 1.4, c: [.4, .5, .6], a: .13, k: PAT.smoke, add: 0, fr: .75, rot: R() * 6 })); }
    fx.add.mesh.material.uniforms.uK.value = this.addK; fx.step(dt, ref);
    for (const l of fx.lights) { const f = 1 - l.t / l.life; if (this.nLights < NL) { const q = fx.at(l.x, l.z, l.y, t2); this.light(this.nLights++, q.x, q.y, q.z, l.r, l.c[0] * f, l.c[1] * f, l.c[2] * f); } } for (let i = this.nLights; i < NL; i++) U.uLP.value[i].w = .001;
    this.flushAll(); fx.flush();
    if (mode === 'stop') { const q = fx.at(20, p.z + 3, 0, t2); this.station.position.set(q.x, q.y - .05, q.z); this.station.rotation.y = -q.a; } this.station.visible = mode === 'stop';
    // post
    const P = this.post, f = this.final.uniforms; P.hurt = damp(P.hurt, p.hp < p.max * .3 && mode === 'play' ? .35 + Math.sin(this.t * 6) * .12 : 0, 4, real); P.flash = damp(P.flash, 0, 5, real); P.gray = damp(P.gray, mode === 'dead' ? .8 : 0, 2, real); f.hurt.value = P.hurt; f.flash.value = P.flash; f.flashCol.value.setRGB(...P.fc); f.gray.value = P.gray; f.fade.value = P.fade; f.dread.value = damp(f.dread.value, mode === 'play' ? clamp(1 - run.night / 130, 0, 1) : 0, 3, real); f.speed.value = damp(f.speed.value, mode === 'play' && this.opt.quality ? clamp((p.v - 62) / 30, 0, 1.3) : 0, 5, real); f.ca.value = .012 + (p.boosting ? .04 : 0) + (run.od > 0 ? .05 : 0) + this.shake * .03 + P.hurt * .03;
    if (mode === 'play' && this.opt.mirror) { const c = fx.at(p.x * .6, p.z - 1, 3.3, t2); this.mcam.position.set(c.x, c.y, c.z); const l = fx.at(p.x * .4, p.z - 40, 5.6, t3); this.mcam.up.set(0, 1, 0); this.mcam.lookAt(l.x, l.y, l.z); this.mcam.updateMatrixWorld(); this.mirrorOn = 1; } else this.mirrorOn = 0;
    this.render(this.mirrorOn); this.shake = damp(this.shake, 0, 5.5, real);
  }
  light(i, x, y, z, r, a, b, c) { U.uLP.value[i].set(x, y, z, r); U.uLC.value[i].set(a, b, c); }
  camera(run, dt, mode) {
    const p = run.p, s = this.camS, tr = run.track, o = this.origin, k = (x, z, y, out) => { tr.at(x, z, y, out); out.x -= o.x; out.y -= o.y; out.z -= o.z; return out; }; let A, B, fov, roll = 0;
    const portrait = this.cam.aspect < 1;
    if (mode === 'menu') { const t = this.t * .13; A = k(p.x + 3.6 + Math.sin(t) * 1.6, p.z + 9.5 + Math.sin(t * .7) * 1.0, 1.25 + Math.sin(t * .9) * .3, t2); B = k(p.x + (portrait ? 0 : 2.4), p.z - 4, portrait ? 3.4 : 2.3, t3); fov = portrait ? 74 : 52; }
    else if (mode === 'garage') { const t = this.t * .35; A = k(p.x + Math.sin(t) * 7.4, p.z + Math.cos(t) * 7.4, 2.5, t2); B = k(p.x, p.z, portrait ? -1.6 : -.95, t3); fov = portrait ? 78 : 56; }
    else if (mode === 'stop') { const t = this.t * .1 + 3.5; A = k(p.x + Math.sin(t) * 11, p.z + Math.cos(t) * 11, 3.1, t2); B = k(p.x, p.z, 1.2, t3); fov = 58; }
    else if (mode === 'win') { this.winT = (this.winT || 0) + dt; A = k(p.x - 4.5 + this.winT * .2, p.z - 9.5, 1.9 + this.winT * .06, t2); B = k(p.x + 1, p.z + 20, 4.6, t3); fov = 58; }
    else if (mode === 'dead') { this.deadT = (this.deadT || 0) + dt; const t = this.deadT * .25; A = k(p.x + Math.sin(t) * 12, p.z - Math.cos(t) * 12, 5 + t, t2); B = k(p.x, p.z, 1.5, t3); fov = 60; }
    else {
      this.deadT = this.winT = 0; const sp = clamp((p.v - 40) / 50, 0, 1.2); s.x = damp(s.x, p.x, 7, dt); s.d = damp(s.d, 10.2 + sp * 1.6 + (run.boss ? 2.4 : 0), 3, dt); s.h = damp(s.h, 6.0 + p.y * .75 + (run.boss ? 1.6 : 0), 5, dt); s.fov = damp(s.fov, 62 + sp * 20 + (p.boosting ? 8 : 0) + (run.od > 0 ? 9 : 0), 4, dt);
      A = k(s.x * .8, p.z - s.d, s.h, t2); B = k(s.x * .86, p.z + 15, 1.1 + p.y * .4, t3); fov = s.fov * (portrait ? 1.22 : 1); s.roll = damp(s.roll, -p.vx * .0021 + tr.curve(p.z) * p.v * .12, 4, dt); roll = s.roll;
    }
    const j = this.shake ** 1.5 * this.opt.shake * .42, n = q => Math.sin(this.t * q) + Math.sin(this.t * q * 1.7 + 2); this.cam.fov = fov; this.cam.position.set(A.x + n(47) * j * .5, A.y + n(53) * j * .5, A.z + n(41) * j * .3); this.cam.up.set(0, 1, 0); this.cam.lookAt(B.x, B.y + n(37) * j * .5, B.z); this.cam.rotateZ(roll + n(29) * j * .02); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); this.sky.position.copy(this.cam.position);
  }
  // screen position of a road-space point, for DOM/canvas overlays
  project(x, y, z) { const q = this.fx.at(x, z, y, t2); v3.set(q.x, q.y, q.z).project(this.cam); return v3.z > 1 ? null : { x: (v3.x * .5 + .5) * innerWidth, y: (.5 - v3.y * .5) * innerHeight }; }

  weaponsFx(run, dt, real) {
    const p = run.p, fx = this.fx, A = run.area, R = Math.random, dawnK = 1 - this.dawnS * .4;
    for (const w of run.weapons) {
      const s = WEAPONS[w.id].lv(w.lvl);
      if (w.id === 'beams') { const L = s.range * A, sp = s.spread * A * (w.evo ? 2 : 1), c = w.evo ? [1.7, 1.15, .5] : [1.35, 1.15, .75], fl = .92 + .08 * Math.sin(this.t * 40); for (const q of [-1, 1]) fx.strip(fx.add, p.x + q * .6, p.x + q * (.6 + L * sp * .45), .5, .5 + L * sp * .62, p.z + 2.2, p.z + 2 + L, 8, c, (w.evo ? .42 : .3) * dawnK * fl, PAT.cone, 0, .35 + p.y); this.emit(.5, () => fx.part({ x: p.x + (R() - .5) * L * sp, y: R() * 2.4, z: p.z + 6 + R() * L * .7, vz: -26, vy: R(), life: .5, s0: .05, c: [2, 1.6, .9], a: .7, fadeIn: 1 })); }
      else if (w.id === 'tail' && dt) { const L = s.range * A; if (w.evo) for (let i = 0; i < 4; i++) { const a = w.a + i * Math.PI / 2, d = 2 + R() * 2; this.emit(1, () => fx.part({ x: p.x + Math.sin(a) * d, y: .8, z: p.z + Math.cos(a) * d, vx: Math.sin(a) * L * 2.1, vz: Math.cos(a) * L * 2.1, vy: 1.5, drag: 1.2, life: .5, s0: .9, s1: 3.2, c: R() < .4 ? [2.2, 1.3, .4] : [1.9, .5, .1], a: .75, k: PAT.smoke, rot: R() * 6, vr: 3 })); } else for (const q of [-.45, .45]) this.emit(.9, () => fx.part({ x: p.x + q, y: .5, z: p.z - 2.3, vx: (R() - .5) * 9, vz: -L * 2.1, vy: R() * 1.6, drag: .8, life: .5, s0: .35, s1: 2.6, c: R() < .4 ? [2.2, 1.3, .4] : [1.9, .5, .1], a: .7, k: PAT.smoke, rot: R() * 6, vr: 3 })); this.emit(.3, () => fx.light(p.x, 1.4, p.z - 5, 14, [2.2, .9, .3], .09)); }
      else if (w.id === 'mirror') { const rays = ((s.n || 1) + run.extra) * (w.evo ? 2 : 1), L = s.range * A, P0 = { ...fx.at(p.x, p.z - .8, p.y + 2.2, t2) }; for (let i = 0; i < rays; i++) { const a = w.a + i / rays * 6.2832, c = rgb(HUES[i % 6], w.evo ? 1.9 : 1.3), x = p.x + Math.sin(a) * L, z = p.z + Math.cos(a) * L; fx.line(fx.add, P0, { ...fx.at(clamp(x, -30, 30), z, .5, t3) }, .3, c, .62, .8); if (Math.abs(x) < ROAD) fx.decal(fx.add, x * .8 + p.x * .2, p.z + (z - p.z) * .8, 1.4, 1.4, c, .7, PAT.glow, 0, .1); } }
    }
    for (const s of run.shots) {
      if (Math.abs(s.z - p.z) > 90) continue; const q = { ...fx.at(s.x, s.z, s.y, t2) };
      if (s.kind === 'saw') { this.saw.put(q, this.t * 25, Math.min(1.9, s.r * .8), .3, .5, .75, 0); fx.decal(fx.add, s.x, s.z, s.r * 1.3, s.r * 1.3, [.3, .6, 1.2], .22, PAT.glow); if (s.spark) { s.spark = 0; fx.burst(5, () => ({ x: s.x, y: .7, z: s.z, vx: -Math.sign(s.x) * R() * 14, vy: R() * 9, vz: (R() - .5) * 14, g: 25, life: .4, s0: .06, c: [2, 1.6, .8], streak: .03 })); } continue; }
      const c = s.kind === 'nail' ? [2, 1.3, .55] : s.kind === 'pellet' ? [.6, 2, 1.4] : rgb(HUES[Math.floor((s.hue || 0) * 6) % 6], 2), len = s.kind === 'rocket' ? .05 : .035, e = fx.at(s.x - s.vx * len, s.z - s.rz * len, s.y, t3); fx.line(fx.add, q, e, s.kind === 'nail' ? .13 : .15, c, 1, 1.2); if (s.kind === 'rocket') { fx.sprite(fx.add, q, .55, c, .9); this.emit(.7, () => fx.part({ x: s.x, y: s.y, z: s.z, vx: (R() - .5) * 2, vy: (R() - .5) * 2, vz: -s.rz * .1, life: .4, s0: .16, s1: .02, c: [2, 1.2, .5], a: .8 })); }
    }
    for (const a of this.arcs) { a.life -= dt || real; const n = a.big ? 9 : 6; let P = { ...fx.at(a.x, a.z + 0, a.y, t2) }, S = { ...P }, E = { ...fx.at(a.x2, a.z2, a.y2, t3) }; const j = Math.hypot(E.x - S.x, E.y - S.y, E.z - S.z) * .11; for (let i = 1; i <= n; i++) { const f = i / n, jj = i === n ? 0 : j, Q = { x: lerp(S.x, E.x, f) + (R() - .5) * jj, y: lerp(S.y, E.y, f) + (R() - .5) * jj, z: lerp(S.z, E.z, f) + (R() - .5) * jj }; fx.line(fx.add, P, Q, a.big ? .5 : .17, [.7, 1.4, 2.4], 1, 1.5); P = Q; } a.z += run.refV * dt; a.z2 += run.refV * dt; } this.arcs = this.arcs.filter(a => a.life > 0);
    for (const r of this.rings) { r.t += dt || real * .5; if (r.t < 0) continue; const f = clamp(r.t / r.life, 0, 1), e = 1 - (1 - f) ** 3; if (r.me) { r.x = p.x; r.z = p.z; } else r.z += run.refV * dt; fx.decal(fx.add, r.x, r.z, r.r * (.15 + e * 1.05), r.r * (.15 + e * 1.05), r.c, (1 - f) * .95, PAT.ring, f, .12); } this.rings = this.rings.filter(r => r.t < r.life);
  }
  nitroFx(run, dt) {
    const p = run.p, fx = this.fx, R = Math.random; if (p.boosting) { const l = 3.6 + Math.sin(this.t * 60) * .5; for (const s of [-.45, .45]) { const a = { ...fx.at(p.x + s, p.z - 2.2, p.y + .45, t2) }, b = { ...fx.at(p.x + s, p.z - 2.2 - l, p.y + .45, t3) }; fx.line(fx.add, a, b, .5, [.5, 1.1, 2.6], .95, 1.6); fx.sprite(fx.add, a, 1.3, [.6, 1.1, 2.4], .9); } this.light(this.nLights++, ...Object.values(fx.at(p.x, p.z - 4, 1, t2)).slice(0, 3), 16, .8, 1.7, 3.6); this.emit(2, () => fx.part({ x: (R() - .5) * 30, y: R() * 8 + .5, z: p.z + 30 + R() * 30, life: .4, s0: .035, c: [.8, 1.1, 1.6], a: .6, vz: -90, streak: .06 })); }
    if (dt) { const h = { x: p.x - clamp(p.vx * .012, -.4, .4) * 2.1, z: p.z, y: p.y, t: run.time }; if (this.trail[1] && h.t - this.trail[1].t < 1 / 61) this.trail[0] = h; else this.trail.unshift(h); while (this.trail.length > 2 && h.t - this.trail.at(-1).t > .43) this.trail.pop(); } const T = this.trail, glow = clamp((p.v - 46) / 24, 0, 1.4); if (glow > .02 && T.length > 2) for (const s of [-.72, .72]) for (let i = 0; i < T.length - 1; i++) { const A = { ...fx.at(T[i].x + s, T[i].z - 2.1, T[i].y + .8, t2) }, B = { ...fx.at(T[i + 1].x + s, T[i + 1].z - 2.1, T[i + 1].y + .8, t3) }; fx.line(fx.add, A, B, .07, run.od > 0 ? rgb(HUES[(i + Math.floor(this.t * 20)) % 6], 2.2) : p.boosting ? [.5, 1, 2.6] : [2.2, .22, .14], (1 - i / T.length) * glow * .8, .4); }
    if (p.air || p.slow > 0) { if (p.slow > 0) this.emit(1, () => fx.part({ x: p.x + R() - .5, y: .2, z: p.z - 2, vy: 2, life: .5, s0: .3, s1: .8, c: [.02, .0, .04], a: .9, k: PAT.smoke, add: 0 })); }
  }
  funFx(run) {
    const p = run.p, fx = this.fx, t = this.t, R = Math.random; this.odK = damp(this.odK || 0, run.od > 0 ? 1 : 0, 6, 1 / 60);
    if (run.od > 0) { for (let i = 0; i < 3; i++) fx.decal(fx.add, p.x, p.z, 4 + i * 1.8, 5 + i * 1.8, rgb(HUES[Math.floor(t * 9 + i * 2) % 6], 1), .2, PAT.ring, (t * 1.6 + i * .33) % 1, .14); this.emit(3, () => { const s = R() < .5 ? -1 : 1; fx.part({ x: p.x + s * .9, y: .4 + R(), z: p.z - 2, vx: s * R() * 9, vy: R() * 7, vz: -18, life: .7, s0: .5, s1: .1, c: rgb(HUES[Math.floor(R() * 6)], 2), a: .8, fr: .8 }); }); if (this.nLights < NL) { const q = fx.at(p.x, p.z + 3, 2, t2), c = rgb(HUES[Math.floor(t * 9) % 6], 2.2); this.light(this.nLights++, q.x, q.y, q.z, 34, c[0], c[1], c[2]); } }
    else if (run.heat >= 100) { fx.decal(fx.add, p.x, p.z, 3.4, 4.4, [2.2, 1, .25], .5 + .3 * Math.sin(t * 12), PAT.ring, 0, .1); this.emit(.8, () => fx.part({ x: p.x + (R() - .5) * 2, y: 1.4, z: p.z + (R() - .5) * 3, vy: 5, life: .5, s0: .4, s1: .05, c: [2.2, .9, .2], a: .8 })); }
    for (const g of run.gates) { const next = !g.past && !run.gates.some(o => !o.past && o.z < g.z), c = g.hit ? [.4, 2, .8] : g.past ? [.5, .1, .15] : next ? [2.2, 1.7, .5] : [.4, 1.4, 2], A = { ...fx.at(g.x - 3.4, g.z, 0, t2) }, B = { ...fx.at(g.x - 3.4, g.z, 6, t2) }, C = { ...fx.at(g.x + 3.4, g.z, 6, t2) }, D = { ...fx.at(g.x + 3.4, g.z, 0, t2) }, w = next ? .34 : .22; fx.line(fx.add, A, B, w, c, 1, 1.4); fx.line(fx.add, B, C, w, c, 1, 1.4); fx.line(fx.add, C, D, w, c, 1, 1.4); fx.decal(fx.add, g.x, g.z, 3.4, 2, c, .6, PAT.glow); }
  }
  entities(run, dt) {
    const p = run.p, fx = this.fx, t = this.t, R = Math.random;
    for (const e of run.enemies) {
      const dz = e.z - p.z; if (e.boss) { this.bossFx(run, e, dt); continue; } const q = fx.at(e.x, e.z, e.y, t2); let face = dz > 6 ? Math.PI : 0; if (e.type === 'rider' || e.type === 'crow' && e.st < 2) face = 0; if (e.type === 'hollow') face = 0; e.fa = damp(e.fa ?? face, face, 6, dt); const tn = rgb(M.TINT[e.elite ? 'elite' : e.type], e.elite ? 1.7 : 1.15), s = e.elite ? 1.75 : 1, S = e.type === 'stalker' ? 1.15 : 1.15, grow = clamp(e.age * 3, 0, 1); let fl = clamp(e.flash, 0, 1), rz = clamp(-e.vx * .02, -.4, .4), rx = 0; if (e.type === 'ticker' && e.st) { fl = Math.sin(t * 40) * .15 + .15; tn[0] = 3 + Math.sin(t * 40) * 2; } if (e.type === 'rider') { rz = e.st === 2 ? e.side * .7 : e.st === 1 ? -e.side * .3 : -e.vx * .03; if (e.st === 1) fl = Math.max(fl, Math.sin(t * 40) * .4 + .3); } if (e.type === 'crow' && e.st === 2) rx = -.4; if (e.type === 'ox' && e.st === 1) { rx = -.25; fl = Math.sin(t * 30) * .3 + .3; } if (e.type === 'crow' && e.st === 1) fl = .5 + .5 * Math.sin(t * 40);
      this.en[e.type].put(q, -q.a + e.fa - clamp(e.vx * .02, -.5, .5) * (face ? -1 : 1), S * s * grow, tn[0], tn[1], tn[2], fl, { hound: 17, ticker: 15, moth: 26, crow: 13, ox: 15, stalker: 5.5, spitter: 9 }[e.type] || 10, e.id * 1.7, rx, rz);
      fx.decal(fx.mix, e.x, e.z, e.r * 1.25, e.r * 1.6, [0, 0, 0], .5, PAT.tar, e.id % 7, .035); fx.decal(fx.add, e.x, e.z, e.r * 2.4, e.r * 2.4, tn, e.elite ? .4 : .13, PAT.glow, 0, .05);
      if (e.elite) { const c = fx.at(e.x, e.z, e.y + e.r * 2.6, t2); fx.sprite(fx.add, c, .8, [2, 1.4, .4], .8, PAT.ember, 0, t); }
      if (e.burn > 0) this.emit(.3, () => fx.part({ x: e.x + (R() - .5) * e.r, y: e.y + .8, z: e.z, vy: 4, life: .4, s0: .5, s1: .1, c: [2, .8, .2], a: .8 })); if (e.type === 'rider') this.emit(.4, () => fx.part({ x: e.x, y: .5, z: e.z - 1.2, vz: -9, vy: 1.5, life: .4, s0: .4, s1: .1, c: [.2, 1.6, 1], a: .7 })); if (e.type === 'hollow') for (const h of [-1, 1]) { const g = fx.at(e.x + h * .7, e.z + 2.6, .9, t2); fx.sprite(fx.add, g, .9, [.9, 1.2, 2], .7); }
    }
    for (const c of run.traffic) { const q = fx.at(c.x, c.z, c.y, t2), g = [[.85, .9, 1], [.5, .16, .14], [.2, .34, .55], [.5, .5, .52], [.62, .5, .24], [.16, .3, .22]][Math.floor(c.tint * 6)], T = c.gold ? [2.6, 1.7, .32] : c.k === 'car' || c.k === 'truck' ? g : [1, 1, 1]; if (c.gold) { const u = { ...fx.at(c.x, c.z, 3, t2) }, v = { ...fx.at(c.x, c.z, 26, t3) }; fx.line(fx.add, u, v, 1.1, [2.2, 1.5, .3], .5, .3); fx.decal(fx.add, c.x, c.z, 7, 9, [2.2, 1.5, .3], .5, PAT.glow); this.emit(1.2, () => fx.part({ x: c.x + (R() - .5) * 3, y: 1 + R() * 3, z: c.z - 3, vy: 3, life: .6, s0: .2, s1: .05, c: [2.3, 1.7, .5], k: PAT.ember, fr: .4 })); } this.tr[c.k].put(q, -q.a + (c.fly > 0 ? c.spin * .6 : 0), 1, T[0], T[1], T[2], 0, 0, 0, c.fly > 0 ? c.spin * .5 : Math.atan((run.track.height(c.z + 2) - run.track.height(c.z - 2)) / 4), c.fly > 0 ? c.spin * .8 : 0); if (c.k !== 'ramp') fx.decal(fx.mix, c.x, c.z, c.hx * 1.5, c.hz * 1.3, [0, 0, 0], .55, PAT.tar, 2, .03); if (c.k === 'wreck' && c.z - p.z < 90) this.emit(.35, () => fx.part({ x: c.x + .3, y: 1, z: c.z + 1.4, vy: 5, life: .8, s0: .8, s1: 2.2, c: R() < .6 ? [1.7, .55, .1] : [.04, .04, .05], a: .6, k: PAT.smoke, add: R() < .6 ? 1 : 0, fr: 0, rot: R() * 6 })); if (c.k === 'barrel') fx.decal(fx.add, c.x, c.z, 3.4, 3.4, [1.8, .5, .1], .3 + .15 * Math.sin(t * 8), PAT.glow); if (c.k === 'ramp') fx.decal(fx.add, c.x, c.z, 4.4, 7, [1.6, .9, .2], .28, PAT.glow, 0, .04); if (c.k === 'car' || c.k === 'truck') for (const s of [-1, 1]) { const b = fx.at(c.x + s * c.hx * .65, c.z - c.hz + .1, c.y + .75, t2); fx.sprite(fx.add, b, .8, [2, .2, .12], .6); } if (c.fly > 0) this.emit(1, () => fx.part({ x: c.x, y: c.y + .6, z: c.z, vz: 10, life: .5, s0: 1, s1: 2, c: [1.8, .7, .2], a: .6, k: PAT.smoke, rot: R() * 6 })); }
    for (const q of run.pickups) { const dz = q.z - p.z; if (dz > 130 || dz < -30) continue; const b = fx.at(q.x, q.z, q.y + .25 * Math.sin(t * 5 + q.x), t2); if (q.k === 'xp') fx.sprite(fx.add, b, q.n > 5 ? .62 : q.n > 2 ? .48 : .36, q.n > 5 ? [2, .9, .3] : [1.0, 1.5, .5], 1, PAT.ember, 0, 0); else if (q.k === 'scrap') { fx.sprite(fx.add, b, .42 * (.55 + .45 * Math.abs(Math.sin(t * 5 + q.z))), [2, 1.4, .3], 1, PAT.ring, 0); fx.sprite(fx.add, b, .3, [1.6, 1, .2], .9); } else { const c = q.k === 'heal' ? [.35, 2, .8] : q.k === 'nitro' ? [.4, 1.1, 2.4] : [2.2, 1.5, .4], big = q.k === 'chest' ? 1.5 : 1; fx.sprite(fx.add, b, .75 * big, c, 1, PAT.ember, 0, t * 1.5); fx.sprite(fx.add, b, 1.9 * big, c, .55); const u = { ...fx.at(q.x, q.z, 11 * big, t3) }; fx.line(fx.add, { ...b }, u, .45 * big, c, .33, .2); fx.decal(fx.add, q.x, q.z, 1.8 * big, 1.8 * big, c, .6, PAT.ring, 0); } }
    for (const o of run.orbs) { const q = fx.at(o.x, o.z, o.y, t2); fx.sprite(fx.add, q, 1.5, [2, .25, .9], .75); fx.sprite(fx.add, q, .62, [2.4, 1.8, 2.2], 1); fx.decal(fx.mix, o.x, o.z, 1, 1, [0, 0, 0], .5, PAT.tar, 1); fx.decal(fx.add, o.x, o.z, 1.1, 1.1, [2, .25, .8], .5, PAT.ring, 0); }
  }
  bossFx(run, b, dt) {
    const fx = this.fx, id = b.boss, t = this.t, m = this.bossMesh[id] ??= (() => { const g = new THREE.Mesh(M.bossGeometry(id), this.bossMat); g.frustumCulled = false; this.scene.add(g); return g; })(); this.curBoss = id; const lift = id === 'signal' ? 1 + Math.sin(t * 1.4) * .5 : id === 'undertow' ? Math.sin(t * 3) * .7 : id === 'night' ? Math.sin(t * .8) * 1.1 : 0, q = fx.at(b.x, b.z, lift, t2), c = { hearse: [.75, .35, 1.5], undertow: [.25, 1.4, 1.2], signal: [1.5, .3, .9], giant: [1.6, .8, .35], night: [.8, .45, 1.6] }[id]; m.visible = true; m.position.set(q.x, q.y, q.z); const sc = { giant: .72, signal: 1.15, night: 1.2 }[id] || 1; m.scale.setScalar(sc); m.rotation.set(b.st === 'charge' && b.t > 0 ? -.12 : 0, -q.a + (id === 'undertow' ? Math.PI : 0) - clamp(b.vx * .02, -.4, .4), clamp(-b.vx * .015, -.3, .3), 'YXZ'); this.bossMat.uniforms.uTint.value.set(c[0], c[1], c[2], clamp(b.flash * (id === 'night' ? .14 : .26), 0, .4) + (b.phase === 2 ? .04 + .04 * Math.sin(t * 9) : 0)); this.bossMat.uniforms.uAnim.value.set(id === 'giant' ? 4.2 : 0, 0);
    fx.decal(fx.mix, b.x, b.z, b.r * 2.2, b.r * 2.4, [0, 0, 0], .7, PAT.tar, 2); fx.decal(fx.add, b.x, b.z, b.r * 4.5, b.r * 4.5, c, .4, PAT.glow); if (this.nLights < NL) this.light(this.nLights++, q.x, q.y + 4, q.z + 4, 34, c[0] * 1.3, c[1] * 1.3, c[2] * 1.3);
    if (id === 'undertow') { if (dt) { const h = { x: b.x, t: run.time }; if (this.path[1] && h.t - this.path[1].t < 1 / 61) this.path[0] = h; else this.path.unshift(h); if (this.path.length > 200) this.path.pop(); } for (let i = 1; i <= 11; i++) { let q = 0; while (q < this.path.length - 1 && run.time - this.path[q].t < i * .117) q++; const x = this.path[q]?.x ?? b.x, s = fx.at(x, b.z + 3 + i * 3.5, Math.sin(t * 3 - i * .7) * 1.4 - .2, t2); this.seg.put(s, -s.a, 1.05 - i * .055, c[0], c[1], c[2], clamp(b.flash * .3, 0, .5)); this.emit(.2, () => fx.part({ x, y: .3, z: b.z + 3 + i * 3.5, vx: (Math.random() - .5) * 9, vy: 5, g: 14, life: .6, s0: .3, s1: .9, c: [.5, .9, 1], a: .3, k: PAT.smoke })); } }
    if (id === 'night') for (const s of [-1, 1]) { const slam = run.zones.length ? 1 : 0; b.hs = damp(b.hs || 0, slam, 5, dt); const h = fx.at(b.x + s * (15 - b.hs * 3), b.z - 10 - b.hs * 14 + Math.sin(t * 1.3 + s) * 1.5, 6.5 + b.hs * 4.5 + Math.sin(t * 1.7 + s * 2) * .8, t2); this.hand.put(h, -h.a + Math.PI, 1.5, c[0], c[1], c[2], clamp(b.flash * .3, 0, .4), 0, 0, -.35 + b.hs * .5, s * .22); this.emit(1, () => fx.part({ x: b.x + s * (17 + Math.random() * 8), y: 4 + Math.random() * 12, z: b.z + 2, vx: s * 3, vy: 3, life: 1.2, s0: 3, s1: 6, c: [.015, .008, .03], a: .8, k: PAT.smoke, add: 0, fadeIn: 1, rot: Math.random() * 6 })); }
    if (id === 'hearse') for (const s of [-1, 1]) this.emit(.6, () => fx.part({ x: b.x + s * 1.2, y: 1.5, z: b.z - 6, vz: -10, vy: 1.5, life: .8, s0: .7, s1: 2, c: [.4, .12, .8], a: .4, k: PAT.smoke, rot: Math.random() * 6 }));
  }
  hazards(run) {
    const p = run.p, fx = this.fx, t = this.t, blink = .75 + .25 * Math.sin(t * 26);
    for (const z of run.zones) { const f = clamp(z.t / z.delay, 0, 1), on = z.t >= z.delay, c = z.fake ? [1.8, .8, .2] : [1.9, .22, .5];
      if (z.kind === 'circle') { fx.decal(fx.add, z.x, z.z, z.r, z.r, c, on ? 1 : .8 * blink, PAT.circle, on ? 1 : f, .1); if (z.foot && !on) { const h = (1 - f) ** 2 * 40, a = { ...fx.at(z.x, z.z, h, t2) }, b = { ...fx.at(z.x, z.z, h + 14, t3) }; fx.line(fx.mix, a, b, 1.1, [.02, .015, .04], .92 * f, 0); } }
      else if (z.sweep && on) { fx.strip(fx.add, z.x, z.x, z.w * 1.6, z.w * 1.6, p.z - 12, p.z + 62, 12, [2.2, .3, .9], .9, PAT.beam, 2, .15); const a = { ...fx.at(z.x, p.z - 12, 1.2, t2) }, b = { ...fx.at(z.x, p.z + 40, 5, t3) }; fx.line(fx.add, a, b, 1.2, [2, .5, 1.2], .8, 2); if (this.nLights < NL - 2) { const l = fx.at(z.x, p.z + 4, 1.5, t2); this.light(this.nLights++, l.x, l.y, l.z, 22, 4, .6, 1.8); } }
      else fx.strip(fx.add, z.x, z.x, z.w, z.w, p.z - 12, p.z + 66, 12, c, on && !z.fake ? 1 : .62 * blink, PAT.lane, on ? 1 : f * .93, .1, 78);
    }
    for (const q of run.pools) { if (q.tar) { fx.decal(fx.mix, q.x, q.z, q.r * 1.15, q.r * 1.15, [.012, .006, .025], .95, PAT.tar, q.life * 7 % 5, .05); fx.decal(fx.add, q.x, q.z, q.r * 1.15, q.r * 1.15, [.5, .2, 1], .35, PAT.ring, 0, .06); continue; } if (q.t < 0) { const f = 1 + q.t / .45, x = lerp(p.x, q.x, f), z = lerp(p.z, q.z, f), y = 1.5 + Math.sin(f * Math.PI) * 5, s = fx.at(x, z, y, t2); fx.sprite(fx.add, s, 1, [2.4, .5, .3], 1); continue; } const f = clamp(Math.min(q.t * 6, (q.life - q.t) * 3), 0, 1), c = q.evo ? [2, 1.3, .6] : [2, .42, .22]; fx.decal(fx.add, q.x, q.z, q.r * f * 1.1, q.r * f * 1.1, c, .34 * f, PAT.pool, q.r % 1, .08); if (this.nLights < NL - 3) { const l = fx.at(q.x, q.z, 1.6, t2); this.light(this.nLights++, l.x, l.y, l.z, q.r * 2.6, c[0] * f * .4, c[1] * f * .4, c[2] * f * .4); } }
  }
  flushAll() { for (const k in this.en) this.en[k].flush(); for (const k in this.tr) this.tr[k].flush(); this.saw.flush(); this.seg.flush(); this.hand.flush(); for (const k in this.bossMesh) if (k !== this.curBoss) this.bossMesh[k].visible = false; this.curBoss = null; }
}
function stationGeo() {
  const b = new Builder(), K = 0x23283a; b.box(16, .5, 14, -4, 6.4, 0, 0x8a2f3a); b.box(16.2, .22, 14.2, -4, 6.1, 0, 0xffe0b0, { emi: 1.3 }); for (const z of [-4, 4]) { b.box(.5, 6.2, .5, -4, 3.1, z, K); b.box(1.1, 1.9, .8, -4, .95, z * .6, 0xd8dce8, { mat: 3 }); b.box(.9, .5, .84, -4, 1.4, z * .6, 0x8affc8, { emi: 1.2 }); }
  b.box(13, 5, 18, 13, 2.5, 0, 0x33293a); b.box(.1, 2.6, 13, 6.4, 2.1, 0, 0xffc880, { emi: .95 }); for (let i = 0; i < 6; i++) b.box(.16, 2.8, .16, 6.35, 2.1, -6.5 + i * 2.6, K); b.box(13.4, .5, 18.4, 13, 5.2, 0, 0x8a2f3a); b.box(.3, .3, 18.5, 6.3, 5.2, 0, 0xff4f7a, { emi: 1.8 });
  b.cyl(.25, .2, 13, 6, -3, 6.5, -13, K); b.box(5, 2.6, .5, -3, 13, -13, 0x1a1020); for (const s of [-1, 1]) { b.box(4.6, .2, .1, -3, 14.0, -13 + s * .3, 0xff4f7a, { emi: 1.8 }); b.box(4.6, .2, .1, -3, 12.0, -13 + s * .3, 0xff4f7a, { emi: 1.8 }); b.ico(.7, -3, 13, -13 + s * .3, 0xffc04a, { emi: 1.7, sz: .15 }); for (let i = 0; i < 7; i++) { const a = i / 6 * Math.PI; b.box(.5, .1, .1, -3 + Math.cos(a) * 1.25, 12.75 + Math.sin(a) * 1.1, -13 + s * .3, 0xffc04a, { emi: 1.7, rz: a }); } }
  return b.geometry();
}
