import * as THREE from 'three';
import { U, BeamBatch, LightMap, Particles, Rings, litMaterial, NOISE } from './core.js';
import { makeSea } from './sea.js';
import { Post } from './post.js';
import { Creatures } from './creatures.js';
import { makeIsland, makeShip, opticGeometry, LAMP_Y } from './props.js';
import { SLOTS, OPTICS } from '../sim/data.js';
const { sin, cos, min, max, PI, log2 } = Math;
const lerp = (a, b, t) => a + (b - a) * t;
const BY = 0.92;
const col = (r, g, b) => new THREE.Color().setRGB(r, g, b);
const NIGHT = { sky: col(0.05, 0.095, 0.15), ground: col(0.006, 0.012, 0.02), sun: col(0.1, 0.17, 0.27), dir: new THREE.Vector3(-0.35, 0.62, -0.7).normalize() };
const DAWN = { sky: col(0.5, 0.48, 0.62), ground: col(0.13, 0.15, 0.2), sun: col(1.5, 0.88, 0.55), dir: new THREE.Vector3(0.5, 0.42, -0.75).normalize() };

export class World {
  constructor(canvas, opt = {}) {
    this.canvas = canvas;
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.preserve }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false; r.info.autoReset = true;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(30, 1, 1, 400);
    this.sea = makeSea(); this.scene.add(this.sea);
    this.island = makeIsland(); this.scene.add(this.island);
    this.cr = new Creatures(); this.scene.add(this.cr.mesh);
    this.beams = new BeamBatch(900); this.lm = new LightMap(1400); this.parts = new Particles(2600); this.rings = new Rings(140);
    this.scene.add(this.beams.mesh, this.parts.mesh, this.rings.mesh);
    this.post = new Post(r);
    this.optics = new Map(); this.ships = new Map();
    this.time = 0; this.dawn = 1; this.dawnTo = 1; this.build = 1; this.buildTo = 1;
    this.shake = 0; this.flash = 0; this.hurt = 0; this.ca = 0; this.zoomPunch = 0;
    this.bolts = []; this.look = new THREE.Vector2(); this.fitN = 60; this.fitB = 40; this.orbit = 0; this.title = 0; this.titleTo = 0;
    this.shakeAmt = 1; this.drag = null; this.hover = -1; this.showSlots = false; this.lampGlow = 1;
    this.glares = [];
    this.inkPool = [...Array(10)].map(() => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: { ...U, uA: { value: 0 }, uS: { value: 0 } }, transparent: true, depthWrite: false,
        vertexShader: `varying vec2 vU; void main(){ vU=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `varying vec2 vU; uniform float uA,uS,uTime; ${NOISE} void main(){ float n=fbm(vU*2.4+uS+uTime*.12); float d=length(vU)+(n-.5)*.9; float a=smoothstep(.95,.35,d)*uA; gl_FragColor=vec4(vec3(.05,.015,.075)*(.5+n)+vec3(.16,.04,.2)*smoothstep(.55,.8,n)*.6,a*.93); }`,
      }));
      m.rotation.x = -PI / 2; m.position.y = 1.25; m.renderOrder = 8; m.visible = false; this.scene.add(m); return m;
    });
    this.scale = 1; this.msaa = 4;
    this.resize();
  }

  quality(q) { // 0 low, 1 medium, 2 high
    this.scale = [0.65, 0.85, 1][q]; this.msaa = [0, 2, 4][q]; this.post.levels = q ? 6 : 5;
    this.resize();
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, pr = min(window.devicePixelRatio || 1, 2, Math.sqrt(3.9e6 / (w * h))) * this.scale;
    this.w = w; this.h = h;
    this.r.setPixelRatio(pr); this.r.setSize(w, h, false);
    this.post.size(max(2, Math.floor(w * pr)), max(2, Math.floor(h * pr)), this.msaa);
    this.cam.aspect = w / h;
    const portrait = w < h;
    this.fitN = this.fit(portrait ? 16 : 27, 17, 1, 0.99); this.fitB = this.fit(portrait ? 12 : 15, 12.5, 0.60, 0.97);
  }
  // Distance at which the ellipse (hx,hz) fits into the given share of the screen height.
  fit(hx, hz, shareY, shareX) {
    let lo = 15, hi = 260; const v = new THREE.Vector3();
    for (let i = 0; i < 22; i++) {
      const d = (lo + hi) / 2; this.pose(d, 0, 0); let ok = true; let top = -9, bot = 9;
      for (let a = 0; a < 16; a++) { v.set(cos(a / 8 * PI) * hx, 0, sin(a / 8 * PI) * hz).project(this.cam); if (Math.abs(v.x) > shareX) ok = false; top = max(top, v.y); bot = min(bot, v.y); }
      if (top - bot > 2 * shareY) ok = false;
      if (ok) hi = d; else lo = d;
    }
    return hi;
  }
  pose(d, tz, tx, pitch = 1.02, yaw = 0) {
    const c = this.cam; c.position.set(tx + sin(yaw) * cos(pitch) * d, sin(pitch) * d, tz + cos(yaw) * cos(pitch) * d);
    c.lookAt(tx, 0, tz); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  pick(sx, sy, y = 0) {
    const v = new THREE.Vector3((sx / this.w) * 2 - 1, 1 - (sy / this.h) * 2, 0.5).unproject(this.cam), o = this.cam.position;
    v.sub(o); const t = (y - o.y) / v.y; return [o.x + v.x * t, o.z + v.z * t];
  }
  project(x, y, z) { const v = (this._v ||= new THREE.Vector3()).set(x, y, z).project(this.cam); return [(v.x + 1) * this.w / 2, (1 - v.y) * this.h / 2, v.z]; }

  // ------------------------------------------------------------ events
  event(e) {
    const P = this.parts, R = this.rings;
    switch (e.t) {
      case 'kill': {
        const big = e.r, c = e.elite ? [1, 0.45, 0.25] : [1, 0.72, 0.38];
        P.burst(e.x, 0.5, e.z, Math.round(5 + big * 9), 3 + big * 3, 0.7, 0.14 + big * 0.06, ...c, { grav: 5, up: 1.5, i: 1.3 });
        P.burst(e.x, 0.1, e.z, Math.round(4 + big * 5), 2.5 + big * 2, 0.6, 0.16, 0.3, 0.45, 0.5, { grav: 9, up: 2.2, i: 0.6 });
        R.add(e.x, e.z, 0.2, 1 + big * 1.5, 0.5, 1, 0.7, 0.4, 0.55, 0.2);
        this.glare(e.x, e.z, 1 + big, 0.9, 0.55, 0.25, 0.25);
        if (e.elite) { this.kick(0.25); R.add(e.x, e.z, 0.5, 6, 0.7, 1, 0.5, 0.3, 0.9); }
        break;
      }
      case 'bossdead': this.kick(1.2); this.flash = 0.9; for (let i = 0; i < 5; i++) R.add(e.x, e.z, 0.5, 8 + i * 6, 0.9 + i * 0.3, 1, 0.75, 0.45, 1.6); P.burst(e.x, 1, e.z, 320, 15, 2.2, 0.32, 1, 0.75, 0.4, { grav: 2.5, up: 1.4, i: 1.8, drag: 1 }); break;
      case 'pearl': for (let i = 0; i < min(12, e.n); i++) P.emit(e.x, 0.6, e.z, (Math.random() - 0.5) * 7, 4, (Math.random() - 0.5) * 7, 0.85 + i * 0.05, 0.24, 0.75, 0.95, 1, { to: [0, 3, 0], i: 1.6, drag: 3 }); break;
      case 'flare': this.flash = 0.75; this.kick(0.4); for (let i = 0; i < 3; i++) R.add(0, 0, 1, 15 + i, 0.7 + i * 0.18, 1, 0.86, 0.6, 1.2 - i * 0.3, 0.035); this.glare(0, 0, 16, 2.2, 1.7, 1.1, 0.7); P.burst(0, 2.5, 0, 90, 22, 0.9, 0.2, 1, 0.85, 0.55, { i: 1.3 }); break;
      case 'bell': R.add(e.x, e.z, 0.5, e.r, 0.55, 1, 0.75, 0.35, 0.8, 0.09); this.glare(e.x, e.z, e.r * 0.8, 0.35, 0.24, 0.08, 0.3); break;
      case 'boom': R.add(e.x, e.z, 0.3, e.r, 0.4, 1, 0.4, 0.12, 1.4, 0.3); P.burst(e.x, 0.5, e.z, 22, 8, 0.6, 0.3, 1, 0.42, 0.12, { grav: 2, i: 1.3 }); this.glare(e.x, e.z, e.r, 2, 0.7, 0.2, 0.3); break;
      case 'shatter': P.burst(e.x, 0.6, e.z, 14, 11, 0.5, 0.16, 0.5, 0.8, 1, { i: 1.6, drag: 0.6 }); R.add(e.x, e.z, 0.2, 3, 0.4, 0.5, 0.8, 1, 0.8); break;
      case 'bolt': this.bolts.push({ a: [e.x + 2.5, 13, e.z - 3], b: [e.x, 0.3, e.z], t: 0.28, c: e.bad ? [1, 0.45, 0.5] : [0.65, 0.85, 1], w: 0.9, n: 7 }); this.glare(e.x, e.z, 3.2, 1.1, 1.5, 2, 0.25); P.burst(e.x, 0.4, e.z, 8, 7, 0.4, 0.15, 0.7, 0.88, 1, { i: 1.5 }); if (e.bad) this.kick(0.25); break;
      case 'arc': this.bolts.push({ a: [e.x, 0.8, e.z], b: [e.x2, 0.7, e.z2], t: 0.16, c: [1, 0.92, 0.45], w: 0.5, n: 4 }); break;
      case 'gull': this.bolts.push({ a: [0, 4.5, 0], b: [e.x, 0.6, e.z], t: 0.14, c: [0.9, 0.95, 1], w: 0.22, n: 1 }); P.burst(e.x, 0.6, e.z, 5, 4, 0.4, 0.12, 1, 1, 1); break;
      case 'hurt': this.kick(0.25 + min(1, e.dmg / 18)); this.hurt = Math.max(this.hurt, min(0.9, 0.14 + e.dmg / 28)); this.ca = 1; P.burst(e.x * 0.6, 0.6, e.z * 0.6, 26, 8, 0.8, 0.22, 1, 0.3, 0.18, { grav: 8, up: 1.6 }); break;
      case 'slam': P.burst(e.x, 0.1, e.z, 50, 9, 0.9, 0.28, 0.5, 0.65, 0.75, { grav: 10, up: 2 }); R.add(e.x, e.z, 0.5, 4.5, 0.6, 0.8, 0.85, 1, 0.7, 0.2); this.kick(0.4); break;
      case 'disable': P.burst(e.x, 0.8, e.z, 24, 6, 0.8, 0.16, 1, 0.5, 0.3, { grav: 8, up: 1.4 }); R.add(e.x, e.z, 0.3, 2.2, 0.5, 1, 0.25, 0.2, 1); break;
      case 'repair': R.add(e.x, e.z, 1.8, 0.5, 0.5, 0.6, 1, 0.8, 0.8); break;
      case 'lit': R.add(e.x, e.z, 0.5, 1.5, 0.3, ...OPTICS[e.id].color, 0.5); break;
      case 'emerge': case 'ink': P.burst(e.x, 0.1, e.z, 22, 6, 0.8, 0.22, ...(e.t === 'ink' ? [0.35, 0.1, 0.45] : [0.4, 0.6, 0.65]), { grav: 9, up: 2 }); break;
      case 'shipsafe': for (let i = 0; i < 3; i++) R.add(0, 0, 2, 6 + i * 2, 0.9 + i * 0.2, 0.5, 1, 0.75, 0.9); P.burst(e.x, 1, e.z, 40, 6, 1.4, 0.2, 0.6, 1, 0.75, { grav: 2, up: 2 }); break;
      case 'shiphit': case 'shiplost': P.burst(e.x, 0.6, e.z, e.t === 'shiplost' ? 60 : 16, 6, 0.9, 0.2, 1, 0.5, 0.25, { grav: 8, up: 1.6 }); if (e.t === 'shiplost') this.kick(0.3); break;
      case 'revive': this.flash = 1.2; for (let i = 0; i < 4; i++) R.add(0, 0, 1, 20, 1 + i * 0.25, 1, 0.55, 0.2, 1.6); P.burst(0, 1, 0, 220, 16, 1.8, 0.3, 1, 0.55, 0.2, { up: 1.5, grav: -2 }); break;
      case 'gaze': this.bolts.push({ a: [e.x, 2.6, e.z], b: [0, 1.5, 0], t: 0.7, c: [1, 0.12, 0.2], w: 3.6, n: 1 }); this.kick(0.9); this.glare(e.x * 0.5, e.z * 0.5, 8, 1.6, 0.1, 0.15, 0.6); break;
      case 'interrupt': this.kick(0.5); R.add(e.x, e.z, 1, 7, 0.6, 1, 0.9, 0.6, 1.4); P.burst(e.x, 2, e.z, 60, 10, 1, 0.24, 1, 0.9, 0.6); break;
      case 'boss': this.kick(0.6); this.ca = 1; break;
      case 'roar': R.add(e.x, e.z, 0.5, 3.5, 0.5, 1, 0.2, 0.15, 0.9); break;
      case 'cannon': P.burst(e.x, 1, e.z, 12, 4, 0.5, 0.25, 0.4, 1, 0.6); break;
      case 'heal': R.add(0, 0, 3.5, 1.5, 0.6, 0.5, 1, 0.6, 0.7); break;
      case 'merge': if (e.o.slot >= 0) { const s = SLOTS[e.o.slot]; for (let i = 0; i < 3; i++) R.add(s.x, s.z, 0.3, 2 + i, 0.6 + i * 0.15, ...OPTICS[e.o.id].color, 1.2); P.burst(s.x, 1, s.z, 46, 6, 1.1, 0.2, ...OPTICS[e.o.id].color, { up: 2, grav: 2 }); } break;
    }
  }
  kick(a) { this.shake = min(1.5, this.shake + a * this.shakeAmt); }
  glare(x, z, r, R, G, B, t) { this.glares.push({ x, z, r, R, G, B, t, T: t }); }

  // ------------------------------------------------------------ beams
  lightSegs(segs, k = 1) {
    // Exposure: the more light a build throws around, the dimmer each beam is drawn, so foes stay readable.
    let sum = 0; for (const s of segs) sum += s.L * (s.w * 2.1 + 0.42);
    const want = min(1, (50 / max(1, sum)) ** 0.66); this.expo = (this.expo ?? want) + (want - (this.expo ?? want)) * 0.12; k *= this.expo;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i], I = min(2.1, 0.5 + 0.24 * log2(1 + s.P / 14)) * k * min(1, (0.7 / s.w) ** 0.95), ex = s.x + s.dx * s.L, ez = s.z + s.dz * s.L, root = s.from < 0, c = s.c;
      const y0 = root ? LAMP_Y - 0.1 : BY, vis = s.w * 2.1 + 0.42, sx = s.x, sz = s.z;
      if (root && s.L > 11) { const mx = sx + s.dx * 11, mz = sz + s.dz * 11; this.beams.add(sx, y0, sz, mx, 0.45, mz, vis, c[0], c[1], c[2], I * 0.66, 0, i); this.beams.add(mx, 0.45, mz, ex, 0.45, ez, vis, c[0], c[1], c[2], I * 0.66, s.end ? 1 : 0, i); } else this.beams.add(sx, y0, sz, ex, BY, ez, vis, c[0], c[1], c[2], I * 0.66, s.end ? 1 : 0, i * 0.37);
      const a = root ? 2.4 : 0; if (s.L > a) this.lm.line(s.x + s.dx * a, s.z + s.dz * a, ex, ez, s.w * 1.15 + 0.12, c[0] * I * 1.15, c[1] * I * 1.15, c[2] * I * 1.15, 0, s.end ? 1 : 0);
    }
  }

  // ------------------------------------------------------------ frame
  frame(dt, g, segs, paused = false) {
    const real = dt; if (paused) dt = 0;
    this.time += dt; U.uTime.value = this.time;
    const k = 1 - Math.exp(-real * 1.7), kb = 1 - Math.exp(-real * 3.2);
    this.dawn += (this.dawnTo - this.dawn) * k; this.build += (this.buildTo - this.build) * kb; this.title += (this.titleTo - this.title) * (1 - Math.exp(-real * 2.2));
    const d = this.dawn; U.uDawn.value = d;
    U.uSky.value.lerpColors(NIGHT.sky, DAWN.sky, d); U.uGround.value.lerpColors(NIGHT.ground, DAWN.ground, d); U.uSunCol.value.lerpColors(NIGHT.sun, DAWN.sun, d); U.uSunDir.value.lerpVectors(NIGHT.dir, DAWN.dir, d).normalize();
    U.uDark.value += ((g && g.dark ? 1 : 0) - U.uDark.value) * k;

    this.shake *= Math.exp(-real * 5); this.flash *= Math.exp(-real * 5.5); this.hurt *= Math.exp(-real * 2.6); this.ca *= Math.exp(-real * 3);
    const t = this.time, T = this.title, sh = this.shake * this.shake;
    const dist = lerp(lerp(this.fitN, this.fitB, this.build), 25, T);
    const landscape = this.w > this.h;
    this.orbit += real * 0.035 * (T > 0.02 ? 1 : 0);
    const tz = lerp(lerp(0.6, this.fitB * 0.118, this.build), -0.5, T), tx = lerp(0, landscape ? -5.2 : 0, T);
    this.pose(dist, tz + this.look.y * 0.5 * (1 - T) + sin(t * 31) * sh * 0.7, tx + this.look.x * 0.6 * (1 - T) + sin(t * 37 + 1) * sh * 0.7, lerp(1.02, 0.42, T), T * (0.35 + 0.1 * sin(this.orbit * 3)));

    const lm = this.lm, B = this.beams; lm.reset(); B.reset();
    const night = 1 - d;
    lm.point(0, 0, 5.2, 0.5 * night + 0.05, 0.34 * night + 0.03, 0.16 * night + 0.02); lm.point(2.9, 1.7, 1.6, 0.4 * night, 0.24 * night, 0.08 * night);
    this.glares = this.glares.filter((q) => { q.t -= dt; if (q.t <= 0) return false; const a = (q.t / q.T) ** 1.5; lm.point(q.x, q.z, q.r, q.R * a, q.G * a, q.B * a); return true; });

    if (segs) this.lightSegs(segs, lerp(1, 0.5, d));
    this.island.userData.lens.rotation.y = -(g ? g.aim : t * 0.5);
    this.island.userData.lens.material.uniforms.uGlow.value = g && g.focusing ? 1.6 : 0.5;
    if (g) { this.syncOptics(g, segs, dt); this.syncShips(g, dt); this.syncFoes(g, dt); this.syncInk(g); }
    if (this.showSlots && g) this.drawSlots(g);
    for (const b of this.bolts) {
      b.t -= dt; const I = min(1.6, b.t * 9); let [x, y, z] = b.a;
      for (let i = 1; i <= b.n; i++) { const q = i / b.n, j = i < b.n ? b.w * 0.9 : 0, nx = lerp(b.a[0], b.b[0], q) + (Math.random() - 0.5) * j, ny = lerp(b.a[1], b.b[1], q), nz = lerp(b.a[2], b.b[2], q) + (Math.random() - 0.5) * j; if (I > 0) B.add(x, y, z, nx, ny, nz, b.w, ...b.c, I); x = nx; y = ny; z = nz; }
    }
    this.bolts = this.bolts.filter((b) => b.t > 0);
    if (g && g.phase === 'night' && g.omen === 'storm') for (let i = 0; i < 90; i++) { const x = (Math.random() - 0.5) * 64, z = (Math.random() - 0.5) * 44, y = Math.random() * 8; B.add(x, y + 1.6, z, x - 0.35, y, z + 0.2, 0.035, 0.5, 0.65, 0.8, 0.45); }
    if (d < 0.6 && Math.random() < dt * 14) { const a = Math.random() * 6.28, r = 5 + Math.random() * 22; this.parts.emit(cos(a) * r * 1.3, 0.3, sin(a) * r, 0.4, 0.25, 0, 3.5, 0.07, 0.35, 0.6, 0.65, { i: 0.5, drag: 0.1 }); }
    if (d > 0.4 && Math.random() < dt * 10) { const a = Math.random() * 6.28, r = 4 + Math.random() * 16; this.parts.emit(cos(a) * r * 1.3, 0.4, sin(a) * r, 0.5, 0.35, -0.1, 4, 0.08, 1, 0.75, 0.5, { i: 0.6, drag: 0.1 }); }

    B.flush(); this.parts.update(dt); this.rings.update(dt);
    lm.render(this.r);
    const C = this.post.comp.uniforms; C.ca.value = 0.012 + this.ca * 0.09 + this.shake * 0.02; C.hurt.value = this.hurt + (g && g.phase === 'night' && g.hp < g.maxHp * 0.3 ? 0.18 + 0.1 * sin(t * 5) : 0); C.flash.value = this.flash * (this.flashAmt ?? 1); C.dawn.value = d; C.bloom.value = lerp(0.72, 0.3, d);
    this.r.setClearColor(0, 1);
    this.post.render(this.scene, this.cam, t);
  }

  drawSlots(g) {
    const over = this.drag ? this.drag.slot : this.hover;
    for (const s of SLOTS) {
      const occ = g.at.get(s.i), hot = s.i === over;
      if (occ && !hot) continue;
      const a = hot ? 1.1 : this.drag ? 0.4 + 0.1 * sin(this.time * 4 + s.i) : 0.17;
      const ax = s.axis && g.has('compass') ? [1, 0.8, 0.35] : [0.85, 0.97, 1];
      this.rings.still(s.x, s.z, hot ? 1.15 : 0.9, ...ax, a, 0.09, hot ? 0.8 : 0.1);
    }
  }

  mkOptic(o) {
    const m = new THREE.Mesh(opticGeometry(o.id, o.lv, OPTICS[o.id].color), litMaterial());
    m.userData = { lv: o.lv, glow: 0, yaw: -(o.rot * PI) / 6, drop: 1 };
    const c = OPTICS[o.id].color; m.material.uniforms.uGlowCol.value.setRGB(...c);
    this.scene.add(m); return m;
  }
  syncOptics(g, segs, dt) {
    const seen = new Set(), t = this.time, list = g.optics.slice();
    if (this.drag && this.drag.o.slot < 0) list.push(this.drag.o);
    for (const o of list) {
      seen.add(o.uid);
      let m = this.optics.get(o.uid);
      if (m && m.userData.lv !== o.lv) { this.scene.remove(m); m.material.dispose(); m = null; }
      if (!m) { m = this.mkOptic(o); this.optics.set(o.uid, m); }
      const u = m.userData, dr = this.drag && this.drag.o === o;
      const s = o.slot >= 0 ? SLOTS[o.slot] : null; let x = s ? s.x : 0, z = s ? s.z : 0, y = 0;
      if (dr) { x = this.drag.x; z = this.drag.z; y = 0.9; if (this.drag.slot >= 0) { const q = SLOTS[this.drag.slot]; x = q.x; z = q.z; y = 0.5; } }
      u.x = lerp(u.x ?? x, x, min(1, dt * 18 + 0.02)); u.z = lerp(u.z ?? z, z, min(1, dt * 18 + 0.02)); u.y = lerp(u.y ?? 1.5, y, min(1, dt * 10));
      let inc = null; if (segs) for (const q of segs) if (q.to === o.i && !dr) { inc = q; break; }
      const rot = OPTICS[o.id].rot; let want = rot ? -(o.rot * PI) / 6 : inc ? -Math.atan2(inc.dz, inc.dx) : u.yaw;
      if (o.id === 'seeker' && o.seek && o.lit) want = -Math.atan2(o.seek.z - o.z, o.seek.x - o.x);
      if (['orb', 'kaleido', 'sun', 'vortex', 'ruby', 'sapphire', 'topaz', 'emerald', 'crown', 'prism'].includes(o.id)) want = u.yaw + dt * (inc ? 1.6 : 0.25);
      let dy = ((want - u.yaw + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; u.yaw += dy * min(1, dt * 11);
      const lit = inc || (o.lit && g.phase === 'night') || o.memT > 0 ? 1 : 0;
      u.glow += ((o.off ? -0.25 : lit) - u.glow) * min(1, dt * 10);
      m.material.uniforms.uGlow.value = max(-0.28, u.glow * 1.15);
      const b = o.uid * 1.7, sc = (0.92 + o.lv * 0.1) * (dr ? 1.12 : 1);
      m.position.set(u.x, u.y + 0.1 + sin(t * 1.3 + b) * 0.06 - (o.off ? 0.18 : 0), u.z);
      m.rotation.set(sin(t * 1.1 + b) * 0.05 + (o.off ? 0.28 : 0), u.yaw, cos(t * 0.9 + b) * 0.05); m.scale.setScalar(sc);
      const c = OPTICS[o.id].color; if (u.glow > 0.02) this.lm.point(u.x, u.z, 2.4, c[0] * u.glow * 0.9, c[1] * u.glow * 0.9, c[2] * u.glow * 0.9, 0); this.lm.point(u.x, u.z, 1.5, 0.02, 0.025, 0.03, dr ? 0 : 0.42);
      if (o.id === 'vortex' && lit && !o.off) this.rings.still(u.x, u.z, 7.5 * (1 - (t * 0.6) % 1), 0.45, 0.4, 1, 0.35 * ((t * 0.6) % 1), 0.06);
      if (o.off && Math.random() < dt * 8) this.parts.emit(u.x, 0.8, u.z, (Math.random() - 0.5) * 2, 2, (Math.random() - 0.5) * 2, 0.6, 0.1, 1, 0.6, 0.3, { grav: 6 });
    }
    for (const [id, m] of this.optics) if (!seen.has(id)) { this.scene.remove(m); m.material.dispose(); this.optics.delete(id); }
  }
  syncShips(g, dt) {
    const seen = new Set();
    for (const s of g.ships) {
      seen.add(s.id); let m = this.ships.get(s.id); if (!m) { m = makeShip(); this.scene.add(m); this.ships.set(s.id, m); }
      const t = this.time; m.position.set(s.x, 0.12 + sin(t * 1.7 + s.id) * 0.07, s.z); m.rotation.set(sin(t * 1.4) * 0.07, -s.h, cos(t * 1.1) * 0.05); m.scale.setScalar(1.15); m.material.uniforms.uGlow.value = s.lit * 0.35;
      this.lm.point(s.x, s.z, 2.3, 0.35, 0.22, 0.08, 0.3); this.lm.line(s.x, s.z, s.x - cos(s.h) * 2.4, s.z - sin(s.h) * 2.4, 0.5, 0, 0, 0, 0.35 + s.lit * 0.5, 1);
      this.rings.still(s.x, s.z, 1.9, 0.45, 1, 0.7, 0.28 + 0.14 * sin(t * 4) + s.lit * 0.4, 0.06);
    }
    for (const [id, m] of this.ships) if (!seen.has(id)) { this.scene.remove(m); this.ships.delete(id); }
  }
  syncFoes(g) {
    this.cr.begin();
    for (const e of g.enemies) if (!e.dead) {
      this.cr.draw(e, this.time, this.lm);
      if (e.elite && !e.sub) this.rings.still(e.x, e.z, e.r * 1.5, 1, 0.25, 0.15, 0.4, 0.07);
      if (e.type === 'siren' && e.state === 1 && e.lit < 0.3) { const q = (this.time * 0.5) % 1; this.rings.still(e.x, e.z, 1 + q * 5, 0.3, 0.9, 1, 0.5 * (1 - q), 0.05); this.rings.still(e.x, e.z, 1 + ((q + 0.5) % 1) * 5, 0.3, 0.9, 1, 0.5 * (1 - (q + 0.5) % 1), 0.05); }
    }
    this.cr.end();
  }
  syncInk(g) { this.inkPool.forEach((m, i) => { const k = g.inks[i]; m.visible = !!k; if (k) { m.position.x = k.x; m.position.z = k.z; m.scale.setScalar(k.r * 1.35); m.material.uniforms.uA.value = min(1, (9 - k.t) * 1.6, k.t); m.material.uniforms.uS.value = k.s; } }); }

  // ------------------------------------------------------------ icons: the real models, photographed once at start-up
  icons(list, size = 168) {
    const r = this.r, rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 }), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
    cam.position.set(1.7, 2.75, 4.3); cam.lookAt(0, 0.66, 0);
    const save = [U.uSky.value.clone(), U.uGround.value.clone(), U.uSunCol.value.clone(), U.uSunDir.value.clone()];
    U.uSky.value.setRGB(0.24, 0.3, 0.42); U.uGround.value.setRGB(0.07, 0.06, 0.09); U.uSunCol.value.setRGB(0.95, 0.78, 0.6); U.uSunDir.value.set(0.55, 0.75, 0.45).normalize();
    const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true; const lt = U.uLight.value; U.uLight.value = blank;
    const out = {}, buf = new Uint8Array(size * size * 4), cv = document.createElement('canvas'); cv.width = cv.height = size; const cx = cv.getContext('2d');
    for (const id of list) {
      const m = new THREE.Mesh(opticGeometry(id, 1, OPTICS[id].color), litMaterial()); m.material.uniforms.uGlow.value = 0.02; m.material.uniforms.uGlowCol.value.setRGB(...OPTICS[id].color); m.rotation.y = -0.45; sc.add(m);
      r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, size, size, buf); sc.remove(m);
      const im = cx.createImageData(size, size); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const a = ((size - 1 - y) * size + x) * 4, b = (y * size + x) * 4; for (let c = 0; c < 3; c++) im.data[b + c] = 255 * (buf[a + c] / 255) ** (1 / 2.2); im.data[b + 3] = buf[a + 3]; }
      cx.putImageData(im, 0, 0); out[id] = cv.toDataURL();
    }
    U.uLight.value = lt; U.uSky.value.copy(save[0]); U.uGround.value.copy(save[1]); U.uSunCol.value.copy(save[2]); U.uSunDir.value.copy(save[3]); r.setRenderTarget(null); rt.dispose();
    return out;
  }
  // Creature portraits for the logbook, drawn by the same code as in the game.
  portraits(types, defs, size = 200) {
    const r = this.r, rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 }), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 90), c2 = new Creatures(); sc.add(c2.mesh);
    const lm = { point() {}, line() {} }, out = {}, buf = new Uint8Array(size * size * 4), cv = document.createElement('canvas'); cv.width = cv.height = size; const cx = cv.getContext('2d');
    const save = [U.uSky.value.clone(), U.uGround.value.clone(), U.uSunCol.value.clone(), U.uSunDir.value.clone()];
    U.uSky.value.setRGB(0.32, 0.45, 0.6); U.uGround.value.setRGB(0.06, 0.08, 0.12); U.uSunCol.value.setRGB(1.35, 1.1, 0.8); U.uSunDir.value.set(0.35, 0.8, 0.45).normalize();
    const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true; const lt = U.uLight.value; U.uLight.value = blank;
    for (const type of types) {
      const h = 0.9, span = { minnow: 1.1, jellet: 1, eel: 3, jelly: 1.7, crab: 2.5, ray: 2.2, angler: 2.9, squid: 2.6, worm: 3, turtle: 3, siren: 2.1, ghost: 3.3, wisp: 1, tentacle: 3, kraken: 7.2, leviathan: 7.5, eye: 7 }[type];
      const e = { type, d: defs[type], x: 0, z: 0, h, age: 2.2, s: 1, r: 1, big: 1, hitN: 0, burnT: 0, chillT: 0, expose: 0, stun: 0, state: type === 'siren' ? 1 : type === 'eye' ? 'open' : 0, st: 1, lit: 0, sp: 1, lid: 0, path: [] };
      if (type === 'leviathan') for (let i = 0; i < 40; i++) e.path.push({ x: -cos(h + i * 0.045) * i * 0.36, z: -sin(h + i * 0.045) * i * 0.36 });
      c2.begin(); c2.draw(e, 0, lm); c2.end();
      const off = { eel: 1.6, worm: 1.4, minnow: 0.35, leviathan: 2.6, kraken: 0.6, squid: 0.1, ray: 0.9 }[type] || 0, ox = -cos(h) * off, oz = -sin(h) * off, D = span * 2.15 + 1.5; cam.position.set(ox, D * 0.8, oz + D * 0.72); cam.lookAt(ox, type === 'tentacle' || type === 'siren' || type === 'ghost' ? 1 : 0.3, oz); cam.updateMatrixWorld();
      r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, size, size, buf);
      const im = cx.createImageData(size, size); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const a = ((size - 1 - y) * size + x) * 4, b = (y * size + x) * 4; for (let c = 0; c < 3; c++) im.data[b + c] = 255 * (buf[a + c] / 255) ** (1 / 2.2); im.data[b + 3] = buf[a + 3]; }
      cx.putImageData(im, 0, 0); out[type] = cv.toDataURL();
    }
    U.uLight.value = lt; U.uSky.value.copy(save[0]); U.uGround.value.copy(save[1]); U.uSunCol.value.copy(save[2]); U.uSunDir.value.copy(save[3]); r.setRenderTarget(null); rt.dispose(); c2.mesh.geometry.dispose();
    return out;
  }
}
