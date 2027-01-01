import * as THREE from 'three';
import { clamp, damp, lerp, wrap, TAU } from '../core/util.js';
import { ENEMIES, MAPS, CARS, WEAPONS } from '../core/data.js';
import { propAt, stationAt, PROP_CELL, STATION_CELL, roadDist } from '../core/roads.js';
import { Batch } from './batch.js';
import { Decals, D, Particles, Digits, Skids, rgb } from './fx.js';
import { Ground, Weather } from './ground.js';
import { Post } from './post.js';
import { U, creatureMat, propMat, carMat, time2 } from './shaders.js';
import * as models from './models.js';

const EMBER = [1, 0.42, 0.1], HOT = [1, 0.85, 0.5], WHITE = [1, 1, 1];
const SECT = [rgb('#ffe2ac'), rgb('#ff2a1c'), rgb('#ff2038'), rgb('#2a55ff')];
const TIER = [[0.5, 0.5, 0.6], [0.35, 0.65, 1], [1, 0.62, 0.15], [1, 0.25, 0.85]];
const GEM = [[0.35, 0.95, 1], [0.5, 1, 0.45], [1, 0.75, 0.25], [1, 0.4, 0.8]];
const rnd = (a = 1) => (Math.random() - 0.5) * 2 * a;
const LIT_PROPS = { lamp: ['#ffc98a', 7.5, 1.5, 0.55], neon: ['#ff4fc8', 6, 0.3, 0.55], vending: ['#cfefff', 4.5, 0.9, 0.55], shop: ['#ff6bd6', 8, 0, 0.6], mailbox: ['#ffd54a', 2, 0, 0.25], wreck: ['#ff9a3c', 3, 1.8, 0.35] };

export class View {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = true; r.info.autoReset = false;
    this.sc = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(42, 1, 0.5, 220); this.post = new Post(r);
    this.set = { shake: 1, shadows: true, scale: 1, msaa: 4, particles: 1, numbers: true, bright: 1, flash: 1 };
    // light map
    this.lm = new THREE.WebGLRenderTarget(384, 384, { type: THREE.HalfFloatType, depthBuffer: false }); this.lmSc = new THREE.Scene();
    this.lmCam = new THREE.OrthographicCamera(-45, 45, 45, -45, 0.1, 50); this.lmCam.up.set(0, 0, 1); U.uLM.value = this.lm.texture; U.uLMc.value.z = 90;
    // headlight shadow map
    this.sh = new THREE.WebGLRenderTarget(1536, 512, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.sh.depthTexture = new THREE.DepthTexture(1536, 512, THREE.UnsignedIntType); U.uShadow.value = this.sh.depthTexture;
    this.shCam = new THREE.PerspectiveCamera(50, 3, 0.7, 40); this.shCam.layers.set(1);
    this.casters = []; this.ground = new Ground(); this.weather = new Weather(); this.dec = new Decals(); this.parts = new Particles(); this.nums = new Digits(); this.skid = new Skids();
    this.sc.add(this.ground.mesh, this.ground.grass, this.weather.mesh, this.dec.b.mesh, this.parts.b.mesh, this.nums.b.mesh, this.skid.mesh);
    this.lmMesh = new THREE.Mesh(this.dec.b.g, this.dec.lmat); this.lmMesh.frustumCulled = false; this.lmSc.add(this.lmMesh);
    this.cre = {}; for (const k in models.creatures) { const e = ENEMIES[k]; this.cre[k] = this.batch(models.creatures[k](), creatureMat(e.eye, e.lit), e.boss ? 4 : 460); }
    this.prp = {}; for (const k in models.props) this.prp[k] = this.batch(models.props[k](), propMat({ spec: k === 'icerock' ? 2 : 0 }), 420);
    this.thg = {}; for (const k in models.things) this.thg[k] = this.batch(models.things[k](), propMat(), k === 'gem' ? 340 : k === 'orb' ? 270 : 60, k !== 'gem');
    this.stationB = this.batch(models.station(), propMat(), 8);
    // car
    this.carG = new THREE.Group(); this.carBody = new THREE.Group(); this.carG.add(this.carBody); this.carM = carMat(); this.wheelM = carMat(); this.sc.add(this.carG); this.cars = {};
    this.volume(); this.corpses = []; this.rays = []; this.debris = []; this.trail = [];
    this.trauma = 0; this.zoom = 1; this.t = 0; this.hurtFx = 0; this.flashFx = 0; this.camP = new THREE.Vector3(); this.hbK = 0; this.beamR = 17; this.beamH = 0.44; this.roll = 0; this.pitch = 0; this.spin = 0; this.gemTick = 0; this.slowmo = 0; this.menu = 0; this.menuA = 0.6;
    this.paint = null;
  }
  batch(geo, mat, cap, cast = true) { const b = new Batch(geo, mat, cap); this.sc.add(b.mesh); if (cast) { b.mesh.layers.enable(1); this.casters.push(b.mesh); } return b; }

  /** The visible shaft of light: a slab above the road, marched through the shadow map. */
  volume() {
    const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); g.translate(0.5, 0, 0);
    const lib = this.ground.mesh.material.fragmentShader.split('varying vec3 vW; uniform vec3 uG,uG2,uR; uniform float uKind;')[1].split('float rX(')[0];
    this.vol = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uDens: { value: 1 } }, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec3 vW; uniform float uDens;${lib}
void main(){ vec3 v=normalize(vW-cameraPosition); float top=2.1; vec3 a=vW+v*((top-vW.y)/v.y),b=vW+v*((.08-vW.y)/v.y); float s=0.; float j=h21(gl_FragCoord.xy+fract(uT)*61.);
 for(int i=0;i<9;i++){ float u=(float(i)+j)/9.; vec3 p=mix(a,b,u); float m=beamMask(p.xz); if(m>.004){ float r=distance(p.xz,uBeam.xy); float hh=exp(-pow((p.y-.85)/(.35+r*.055),2.)); s+=m*hh*shadowAt(p,.04)*(.55+.9*vn(p.xz*.55+vec2(uT*.7,-uT*.45)+p.y))*(1.+5.*exp(-r*.55)); } }
 gl_FragColor=vec4(uBeamCol*uBeam2.y*s/9.*.15*uDens*(1.-uDawn),1.); }` })); this.vol.renderOrder = 3; this.vol.frustumCulled = false; this.sc.add(this.vol);
  }
  setCar(id, paint) {
    const c = CARS[id], b = this.cars[id] ||= (() => { const m = models.car(c.body), G = new THREE.Group(); const body = new THREE.Mesh(m.geo, this.carM); G.add(body); const wg = models.wheelGeo(m.wheels[2]); const ws = []; for (const [x, z, f] of [[m.wheels[0], 1, 1], [m.wheels[0], -1, 1], [m.wheels[1], 1, 0], [m.wheels[1], -1, 0]]) { const p = new THREE.Group(), w = new THREE.Mesh(wg, this.wheelM); p.position.set(x, m.wheels[2], z * (m.w - 0.1)); p.add(w); ws.push({ p, w, f }); } return { G, ws, m, wheels: ws }; })();
    this.carBody.clear(); this.carG.clear(); this.carG.add(this.carBody); this.carBody.add(b.G); for (const w of b.ws) this.carG.add(w.p); this.carNow = b; this.carM.uniforms.uPaint.value.set(paint || c.col);
  }
  begin(sim, paint) {
    this.sim = sim; const pal = MAPS[sim.mapId].pal; this.pal = pal;
    this.ground.theme(sim.mapId, pal); this.weather.theme(sim.mapId, this.set.particles); U.uAmb.value.set(pal.amb); { const a = U.uAmb.value, l = (a.r + a.g + a.b) / 3; a.lerp(new THREE.Color(l, l, l), 0.4); } U.uAmb.value.multiplyScalar({ pine: 9.5, desert: 7, snow: 2.6, city: 5.5 }[sim.mapId]); U.uMoon.value.set(pal.moon).multiplyScalar({ pine: 1.35, desert: 0.95, snow: 0.38, city: 0.8 }[sim.mapId]); U.uFog.value.set(pal.fog).multiplyScalar(1.5); this.sc.background = U.uFog.value;
    this.post.u.uTint.value.set(pal.accent).lerp(new THREE.Color(1, 1, 1), 0.55); U.uDawn.value = 0; this.accent = rgb(pal.accent);
    this.setCar(sim.carId, paint); this.cell = null; this.corpses.length = 0; this.parts.p.length = 0; this.nums.l.length = 0; this.rays.length = 0; this.debris.length = 0; this.skid.al.fill(-99); this.skid.mesh.geometry.attributes.aT.needsUpdate = true; this.trauma = 0; this.hurtFx = 0; this.dawn = 0; this.deadT = 0;
    this.camP.set(sim.car.x, 0, sim.car.z); this.pa = sim.car.a;
  }
  resize(w, h) { this.w = w; this.h = h; const s = this.set.scale; this.r.setSize(Math.round(w * s), Math.round(h * s), false); this.post.size(Math.round(w * s), Math.round(h * s), this.set.msaa); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  apply(set) { Object.assign(this.set, set); this.parts.scale = this.set.particles; U.uShadowOn.value = this.set.shadows ? 1 : 0; this.post.u.uBright.value = this.set.bright; if (this.w) this.resize(this.w, this.h); if (this.sim) this.weather.theme(this.sim.mapId, this.set.particles); }
  shake(n) { this.trauma = Math.min(1, this.trauma + n * this.set.shake); }

  // ---------------------------------------------------------------- one-shot effects
  burst(x, y, z, n, c, v, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = v * (0.3 + Math.random()); this.parts.add(o.kind ?? 1, x + rnd(0.3), y + rnd(0.3), z + rnd(0.3), Math.cos(a) * s + (o.vx || 0), (o.up ?? 4) * Math.random(), Math.sin(a) * s + (o.vz || 0), (o.size || 0.16) * (0.6 + Math.random() * 0.8), (o.life || 0.6) * (0.5 + Math.random() * 0.8), c, o.k || 3, { g: o.g ?? 9, d: o.d ?? 2, a: o.a }); } }
  handle(e) {
    const s = this.sim, c = s.car, P = this.parts;
    switch (e.t) {
      case 'kill': {
        const big = e.boss ? 1 : 0; if (this.corpses.length < 260) this.corpses.push({ k: e.k, x: e.x, z: e.z, a: e.a, s: e.s || 1, t: 0, T: big ? 2.4 : 0.42, elite: e.elite, vx: e.src === 'ram' ? c.vx * 0.9 : 0, vz: e.src === 'ram' ? c.vz * 0.9 : 0, y: 0, vy: e.src === 'ram' ? 7 + Math.random() * 5 : 0 });
        const n = e.elite ? 26 : Math.min(9, 4 + e.r * 3);
        for (let i = 0; i < n; i++) P.add(i % 3 ? 0 : 1, e.x + rnd(e.r * 0.7), 0.4 + Math.random() * e.r * 2, e.z + rnd(e.r * 0.7), rnd(2.4), 1.5 + Math.random() * 4, rnd(2.4), 0.1 + Math.random() * 0.12, 0.5 + Math.random() * 0.9, EMBER, 4, { g: -1.5, d: 1.6 });
        for (let i = 0; i < (e.elite ? 8 : 2); i++) P.add(2, e.x + rnd(0.4), 0.8, e.z + rnd(0.4), rnd(1), 1.6, rnd(1), 0.7 + e.r * 0.4, 0.8, [0.1, 0.09, 0.13], 1, { grow: 1.2, a: 0.5 });
        this.pulse(e.x, e.z, 2.6 + e.r, EMBER, 1.3, 0.22); if (e.elite) { this.shake(0.3); this.ring(e.x, e.z, 7, HOT, 0.5); } break;
      }
      case 'bossdown': this.shake(1); this.slowmo = 1.1; this.flashFx = 0.7; for (let i = 0; i < 4; i++) this.ring(e.x, e.z, 9 + i * 8, i % 2 ? EMBER : HOT, 0.6 + i * 0.25); this.burst(e.x, 3, e.z, 170, EMBER, 20, { up: 16, life: 1.8, size: 0.24, k: 6 }); this.pulse(e.x, e.z, 30, HOT, 5, 1.2); break;
      case 'ram': this.shake(e.heavy ? 0.3 : 0.07); this.burst(e.x, 0.8, e.z, e.heavy ? 14 : 5, HOT, 8, { vx: c.vx * 0.5, vz: c.vz * 0.5, k: 3 }); break;
      case 'crack': this.burst(e.x, 1, e.z, 16, [0.4, 0.8, 1], 9, { kind: 1, k: 3 }); this.ring(e.x, e.z, 3, [0.4, 0.8, 1], 0.3); break;
      case 'smash': {
        const col = { pine: [0.2, 0.36, 0.27], bush: [0.24, 0.38, 0.24], snowpine: [0.75, 0.84, 0.95], snowdrift: [0.8, 0.88, 0.97], snowman: [0.85, 0.92, 1], cactus: [0.3, 0.48, 0.3], barrel: [0.75, 0.28, 0.18], skull: [0.85, 0.8, 0.7] }[e.k] || [0.45, 0.4, 0.36];
        for (let i = 0; i < 15; i++) P.add(3, e.x + rnd(0.6), 0.4 + Math.random() * 1.8, e.z + rnd(0.6), e.vx * (0.3 + Math.random() * 0.7) + rnd(5), 3 + Math.random() * 7, e.vz * (0.3 + Math.random() * 0.7) + rnd(5), 0.12 + Math.random() * 0.24, 1.1 + Math.random() * 0.6, col, 1.4, { g: 18, d: 0.7, a: 1 });
        for (let i = 0; i < 4; i++) P.add(2, e.x, 0.7, e.z, rnd(2) + e.vx * 0.2, 1, rnd(2) + e.vz * 0.2, 0.9, 0.7, col, 0.7, { grow: 1.6, a: 0.4 });
        if (this.debris.length < 24) this.debris.push({ k: e.k, x: e.x, z: e.z, s: e.s, a: e.a, y: 0, vx: e.vx * 0.85, vz: e.vz * 0.85, vy: 5, t: 0 }); this.shake(0.12); break;
      }
      case 'bump': this.shake(clamp(e.v / 26, 0.1, 0.5)); this.burst(e.x, 0.7, e.z, 16, HOT, 9, { k: 4 }); break;
      case 'hurt': this.hurtFx = 1; this.shake(clamp(0.28 + e.n / 60, 0.3, 0.75)); this.burst(c.x, 1, c.z, 12, [1, 0.3, 0.2], 9, { k: 3 }); break;
      case 'block': this.ring(c.x, c.z, 5, [0.7, 0.9, 1], 0.4); this.burst(c.x, 1, c.z, 20, [0.7, 0.9, 1], 10, { k: 3 }); break;
      case 'chrome': this.ring(c.x, c.z, 3, [0.6, 0.8, 1], 0.4); break;
      case 'dead': this.shake(1); this.deadT = 0.001; this.slowmo = 1.6; this.burst(c.x, 1, c.z, 120, EMBER, 15, { up: 12, life: 1.5, k: 5, size: 0.22 }); this.ring(c.x, c.z, 14, EMBER, 0.8); this.pulse(c.x, c.z, 22, EMBER, 5, 0.7); for (let i = 0; i < 20; i++) P.add(2, c.x + rnd(1), 1, c.z + rnd(1), rnd(3), 3, rnd(3), 1.4, 2.4, [0.07, 0.06, 0.07], 1, { grow: 1.8, a: 0.8 }); break;
      case 'revive': this.ring(c.x, c.z, 18, HOT, 0.8); break;
      case 'highbeam': this.hbK = 1; this.shake(0.12 + e.n * 0.09); this.ring(c.x, c.z, 5 + e.n * 2, TIER[e.n], 0.4); this.flashFx = Math.max(this.flashFx, 0.1 * e.n * this.set.flash); for (let i = 0; i < 18 * e.n; i++) P.add(1, c.x - Math.cos(c.a) * 1.8, 0.5, c.z - Math.sin(c.a) * 1.8, -Math.cos(c.a) * (8 + Math.random() * 16) + rnd(4), Math.random() * 3, -Math.sin(c.a) * (8 + Math.random() * 16) + rnd(4), 0.15, 0.5, TIER[e.n], 5, { g: 4 }); break;
      case 'tier': this.ring(c.x, c.z, 2.5 + e.n * 0.6, TIER[e.n], 0.25); this.burst(c.x, 0.4, c.z, 14, TIER[e.n], 7, { k: 5 }); break;
      case 'ring': this.ring(e.x, e.z, e.r, rgb(e.col), 0.45, 3); this.pulse(e.x, e.z, e.r * 1.3, rgb(e.col), 1.6, 0.3); break;
      case 'horn': for (let i = 0; i < 3; i++) this.rays.push({ k: 'horn', x: e.x, z: e.z, a: e.a, h: e.half, r: e.r, t: -i * 0.07, T: 0.32 }); this.shake(0.08); break;
      case 'bolt2': this.rays.push({ k: 'bolt', p: e.pts, t: 0, T: 0.2, s: Math.random() * 99 }); for (const [x, z] of e.pts.slice(1)) { this.burst(x, 1, z, 3, [0.5, 0.8, 1], 5, { k: 4, life: 0.3 }); } break;
      case 'ray': { const col = new THREE.Color().setHSL(s.weaponEvo('mirrorball') ? e.hue : 0.86 + e.hue * 0.1, 0.9, 0.6); this.rays.push({ k: 'ray', x: e.x, z: e.z, a: e.a, l: e.l, c: [col.r, col.g, col.b], t: 0, T: 0.24 }); break; }
      case 'boom': this.ring(e.x, e.z, e.r * 1.25, rgb(e.col), 0.35, 3); this.pulse(e.x, e.z, e.r * 2, rgb(e.col), 2.4, 0.3); this.burst(e.x, 0.6, e.z, e.small ? 8 : 16, rgb(e.col), 9, { up: 9, k: 4 }); if (!e.small) this.shake(0.07); break;
      case 'mark': this.rays.push({ k: 'mark', x: e.x, z: e.z, r: e.r, t: 0, T: e.T }); break;
      case 'sun': this.rays.push({ k: 'sun', x: e.x, z: e.z, r: e.r, t: 0, T: 0.55 }); this.pulse(e.x, e.z, e.r * 3, HOT, 4, 0.5); this.burst(e.x, 0.5, e.z, 24, HOT, 11, { up: 14, k: 5 }); this.shake(0.12); break;
      case 'camflash': this.pulse(e.x, e.z, e.r * 1.7, [0.85, 0.92, 1], 5, 0.25); this.ring(e.x, e.z, e.r, [0.85, 0.92, 1], 0.3, 3); break;
      case 'zap': this.burst(e.x, 1, e.z, 4, [0.75, 1, 0.3], 5, { k: 4, life: 0.35 }); break;
      case 'flash': this.flashFx = Math.max(this.flashFx, 0.8 * this.set.flash); this.pulse(c.x, c.z, 44, WHITE, 5, 0.6); this.ring(c.x, c.z, 40, HOT, 0.7); break;
      case 'station': this.ring(e.x, e.z, 16, HOT, 0.8, 3); this.pulse(e.x, e.z, 26, HOT, 3, 0.8); this.shake(0.25); break;
      case 'level': this.ring(c.x, c.z, 9, [0.5, 0.95, 1], 0.6, 2); this.burst(c.x, 0.6, c.z, 40, [0.5, 0.95, 1], 8, { up: 10, k: 4 }); break;
      case 'num': if (this.set.numbers && (e.n >= 7 + s.level * 0.5 || e.c)) this.nums.add(e.x, e.r * 1.6, e.z, e.n, e.c); break;
      case 'slam': this.shake(0.1); this.ring(e.x, e.z, e.r * 1.2, [1, 0.25, 0.25], 0.35, 2); this.burst(e.x, 0.3, e.z, 12, [0.9, 0.2, 0.3], 8, { up: 8, k: 3 }); for (let i = 0; i < 4; i++) P.add(2, e.x + rnd(e.r * 0.6), 0.4, e.z + rnd(e.r * 0.6), rnd(3), 1.5, rnd(3), 1, 0.7, [0.2, 0.18, 0.2], 1, { grow: 2, a: 0.5 }); break;
      case 'charge': this.ring(e.x, e.z, e.big ? 7 : 3, [1, 0.3, 0.15], 0.3); if (e.big) this.shake(0.3); break;
      case 'phase': this.shake(0.9); this.flashFx = 0.4 * this.set.flash; break;
      case 'boss': this.shake(0.6); break;
      case 'heal': for (let i = 0; i < Math.min(14, e.n); i++) P.add(0, c.x + rnd(1.2), 0.4, c.z + rnd(1.2), c.vx * 0.6, 3 + Math.random() * 2, c.vz * 0.6, 0.18, 0.8, [0.35, 1, 0.5], 3, { d: 0.6 }); break;
    }
  }
  ring(x, z, r, c, T, k = 2.4) { this.rays.push({ k: 'ring', x, z, r, c, t: 0, T, i: k }); }
  pulse(x, z, r, c, i, T) { if (this.rays.length < 420) this.rays.push({ k: 'pulse', x, z, r, c, i, t: 0, T }); }

  // ---------------------------------------------------------------- per frame
  update(dt, real) {
    const s = this.sim; if (!s) return; const c = s.car; this.t += dt; U.uT.value = this.t; time2.value = this.t; const d = this.dec;
    const tier = c.drift ? s.tier() : 0;
    this.dawn = s.dawnT >= 0 ? Math.min(1, s.dawnT / 5) : damp(this.dawn || 0, 0, 0.5, dt); U.uDawn.value = this.dawn; U.uCar.value.set(c.x, 0, c.z);
    // headlights
    const b = s.beam || { x: c.x + Math.cos(c.a) * 1.2, z: c.z + Math.sin(c.a) * 1.2, a: c.a, half: 0.44, range: 17, dim: 1, hb: 0 };
    const off = s.dead ? 1 : 0; this.beamR = damp(this.beamR, b.range, 14, dt); this.beamH = damp(this.beamH, b.half, 12, dt); this.hbK = damp(this.hbK, b.hb > 0 ? 1 : 0, b.hb ? 18 : 5, dt);
    const flick = b.dim < 1 ? 0.35 + 0.25 * Math.sin(this.t * 47) * Math.sin(this.t * 31) : 1; const L = c.x + Math.cos(c.a) * (this.carNow.m.L / 2 - 0.35), Lz = c.z + Math.sin(c.a) * (this.carNow.m.L / 2 - 0.35);
    U.uBeam.value.set(L, Lz, c.a, this.beamH); const inten = (1.9 + this.hbK * 1.7) * flick * (1 - off) * (this.menu ? this.menuFlick ?? 1 : 1); U.uBeam2.value.set(this.beamR + 1, inten, this.hbK, 0);
    U.uBeamCol.value.setRGB(1, 0.74, 0.4).lerp(new THREE.Color(0.86, 0.92, 1), this.hbK * 0.75);
    this.vol.position.set(L, 1.1, Lz); this.vol.rotation.y = -c.a; this.vol.scale.set(this.beamR * 1.25 + 3, 1, this.beamR * 2 * Math.min(1, Math.sin(Math.min(1.5, this.beamH * 1.15))) + 5); this.vol.visible = inten > 0.05;
    d.add(D.GLOW, L, Lz, 3.4, 3.4, 0, 0, [1, 0.85, 0.6], 0.3 * inten / 1.55, 0, 0, 0.18);
    // everything else that glows
    for (const q of s.sectors) d.add(D.SECTOR, q.x, q.z, q.range, q.range, q.a, q.half, SECT[q.col], q.i * 1.1, 1.8, 0, 0.17);
    this.carFrame(dt, tier); this.props(dt); this.creaturesFrame(dt); this.weaponsFrame(dt); this.pickups(dt); this.hostiles(); this.transient(dt);
    this.camera(dt, real); this.parts.update(dt); this.nums.update(dt); d.b.flush();
    this.ground.follow(c.x, c.z);
    for (const m of [this.cre, this.prp, this.thg]) for (const k in m) m[k].flush(); this.stationB.flush();
    this.hurtFx = Math.max(0, this.hurtFx - real * 2.6); this.flashFx = Math.max(0, this.flashFx - real * 2.4); const u = this.post.u;
    u.uT.value = this.t; u.uHurt.value = this.hurtFx; u.uLow.value = damp(u.uLow.value, !this.menu && c.hp < c.max * 0.3 && !s.dead ? 1 : 0, 4, real); u.uHB.value = this.hbK * this.set.flash; u.uExp.value = 1.25 + this.flashFx * 5; u.uDawn.value = this.dawn; u.uCA.value = 0.0025 + this.hbK * 0.004;
  }
  carFrame(dt, tier) {
    const s = this.sim, c = s.car, g = this.carG, w = this.carNow, m = this.carM.uniforms; g.position.set(c.x, 0, c.z); g.rotation.y = -c.a; g.visible = true;
    const ca = Math.cos(c.a), sa = Math.sin(c.a), vf = c.vx * ca + c.vz * sa, vl = -c.vx * sa + c.vz * ca; const acc = dt > 0 ? (vf - (this.pvf || 0)) / dt : 0; this.pvf = vf;
    this.roll = damp(this.roll, clamp(vl * 0.018 + c.steer * c.spd * 0.004, -0.2, 0.2), 9, dt); this.pitch = damp(this.pitch, clamp(acc * 0.0022, -0.07, 0.09), 8, dt);
    this.carBody.rotation.set(this.roll, 0, this.pitch); const rough = c.onRoad ? 0.012 : 0.035; this.carBody.position.y = Math.sin(this.t * 31) * rough * clamp(c.spd / 14, 0, 1) + Math.sin(this.t * 17) * rough * 0.7 * clamp(c.spd / 14, 0, 1);
    this.spin -= vf * dt / 0.38; for (const q of w.ws) { q.p.rotation.y = q.f ? -c.steer * 0.5 + (c.drift ? c.slip * -0.5 : 0) : 0; q.w.rotation.z = this.spin; }
    m.uHead.value = this.menu ? U.uBeam2.value.y / 1.55 : s.dead ? -1 : 1 + this.hbK * 1.6; m.uTail.value = s.dead ? 0 : c.drift || Math.abs(acc) > 20 && acc < 0 ? 1.5 : 0.35; m.uFlash.value = c.inv > 0 && c.sinceHit < 0.5 && !this.menu ? 0.5 + 0.5 * Math.sin(this.t * 50) : 0;
    const sld = !s.dead && (c.drift || Math.abs(vl) > 4) && c.spd > 4; const R = w.m.wheels[1], W = w.m.w - 0.1;
    for (let i = 0; i < 2; i++) { const o = i ? W : -W, x = c.x + ca * R - sa * o, z = c.z + sa * R + ca * o; this.skid.put(i, x, z, Math.atan2(c.vz, c.vx), sld);
      if (sld && dt > 0) { const n = this.pal === MAPS.snow.pal ? [0.75, 0.84, 0.95] : this.pal === MAPS.desert.pal ? [0.5, 0.37, 0.25] : [0.42, 0.42, 0.46]; if (Math.random() < dt * 34) this.parts.add(2, x, 0.25, z, c.vx * 0.25 + rnd(1.4), 0.9, c.vz * 0.25 + rnd(1.4), 0.55, 0.9, n, 0.8, { grow: 2.4, a: 0.3 });
        if (c.drift && Math.random() < dt * (30 + tier * 34)) { const cc = TIER[tier]; this.parts.add(1, x, 0.12, z, c.vx * 0.35 + rnd(5), 1.5 + Math.random() * 4.5, c.vz * 0.35 + rnd(5), 0.12 + tier * 0.03, 0.35 + Math.random() * 0.2, tier ? cc : HOT, 4 + tier, { g: 14 }); } } }
    if (c.drift && tier) { this.dec.add(D.GLOW, c.x - ca * 1.3, c.z - sa * 1.3, 3.2 + tier * 0.6, 3.2 + tier * 0.6, 0, 0, TIER[tier], 0.55, 2.4); }
    if (c.boost > 0) for (let i = 0; i < 2; i++) this.parts.add(0, c.x - ca * 2.1 + rnd(0.3), 0.5, c.z - sa * 2.1 + rnd(0.3), -ca * 7, 0.4, -sa * 7, 0.42, 0.22, TIER[c.hbTier] || HOT, 3);
    if (c.hp < c.max * 0.35 && !this.menu && Math.random() < dt * 16) this.parts.add(2, c.x + ca * 1.2, 1.1, c.z + sa * 1.2, c.vx * 0.3 + rnd(0.5), 2.4, c.vz * 0.3 + rnd(0.5), 0.45, 1.1, [0.06, 0.06, 0.07], 1, { grow: 1.6, a: 0.6 });
    if (s.dead && Math.random() < dt * 40) this.parts.add(0, c.x + rnd(1), 0.9, c.z + rnd(0.8), 0, 4, 0, 0.5, 0.5, EMBER, 3);
    this.dec.add(D.DARK, c.x, c.z, 2.9, 1.5, c.a, 1, [0, 0, 0], 1, 0, 0.55); this.dec.add(D.GLOW, c.x - ca * 2.4, c.z - sa * 2.4, 2.6, 2.6, 0, 0, [1, 0.08, 0.05], m.uTail.value * 0.3, 1.6);
    if (s.has('chrome') && c.chrome) this.dec.add(D.RING, c.x, c.z, 2.9, 2.9, 0, 0.5, [0.6, 0.8, 1], 0.7, 0, 0, 0.1);
  }
  props(dt) {
    const s = this.sim, c = s.car, ix = Math.floor(c.x / PROP_CELL), iz = Math.floor(c.z / PROP_CELL), key = ix + ',' + iz;
    if (key !== this.cell) { this.cell = key; this.near = []; for (let i = -8; i <= 8; i++) for (let j = -8; j <= 7; j++) { const p = propAt(ix + i, iz + j, s.seed, s.map); if (p) this.near.push(p); } }
    for (const p of this.near) {
      if (s.broken.has(p.key)) continue; let g = 1; const L = LIT_PROPS[p.k];
      if (L) { const h = (p.a * 97) % 1, broken = p.k === 'lamp' && h < 0.45; g = broken ? 0 : h > 0.8 ? (Math.sin(this.t * 23 + p.a * 9) * Math.sin(this.t * 7.3) > -0.3 ? 1 : 0.15) : 1; if (!broken) { const x = p.x + Math.cos(p.a) * L[2] * p.s, z = p.z + Math.sin(p.a) * L[2] * p.s; this.dec.add(D.POOL, x, z, L[1] * p.s, L[1] * p.s, 0, 1, rgb(L[0]), g * L[3] * 0.35, 7, 0); } }
      this.prp[p.k].add(p.x, 0, p.z, p.s, p.a, g, 0, 0, 0, 0, 0, 0);
    }
    for (const q of this.debris) { q.t += dt; q.vy -= 16 * dt; q.y = Math.max(-3, q.y + q.vy * dt); q.x += q.vx * dt; q.z += q.vz * dt; if (q.y > -3 && q.t < 1.4) this.prp[q.k].add(q.x, q.y, q.z, q.s * Math.max(0.05, 1 - q.t * 0.75), q.a + q.t * 6, 1, 0, 0, 0, 0, 0, 0); }
    this.debris = this.debris.filter((q) => q.t < 1.4);
    const cx = Math.round(c.x / STATION_CELL), cz = Math.floor(c.z / STATION_CELL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const q = s.stations.get((cx + i) + ',' + (cz + j)) ?? stationAt(cx + i, cz + j, s.seed); if (!q || (q.x - c.x) ** 2 + (q.z - c.z) ** 2 > 6000) continue;
      const on = q.lit > 0, fl = on ? 1 : q.used ? 0.06 : 0.32 + 0.12 * Math.sin(this.t * 19) * Math.sin(this.t * 5); this.stationB.add(q.x + q.side * 4.5, 0, q.z, 1, q.side > 0 ? Math.PI : 0, fl, 0, 0, 0, 0, 0, 0);
      this.dec.add(D.POOL, q.x, q.z, on ? 19 : 11, on ? 19 : 11, 0, 1, [1, 0.86, 0.6], on ? 0.75 : fl * 0.5, 6); if (!q.used) this.dec.add(D.PROG, q.x, q.z, 6.5, 6.5, 0, q.prog || 0, [0.45, 1, 0.65], 0.9 + 0.3 * Math.sin(this.t * 4), 0.6);
    }
  }
  creaturesFrame(dt) {
    const s = this.sim;
    for (const e of s.enemies) {
      if (e.dead) continue; const sp = e.spawnT > 0 ? e.spawnT / 0.35 : 0, b = this.cre[e.k], stride = e.boss ? (e.mv || 0) * 0.55 + 1.5 : clamp((e.mv ?? e.spd) * 1.35, 0.6, 17);
      const jx = e.stun > 0 ? rnd(0.05) : 0; const swell = e.k === 'tick' && e.st === 1 ? 1 - Math.max(0, e.stT) / 0.7 : e.k === 'spitter' ? clamp(1 - e.stT / 0.8, 0, 1) * 0.6 : 0;
      b.add(e.x + jx, e.fly && !e.boss ? 0.25 + Math.sin(this.t * 3 + e.ph) * 0.3 : e.k === 'eclipse' ? Math.sin(this.t) * 0.6 : 0, e.z, e.s, e.k === 'eclipse' ? Math.atan2(s.car.z - e.z, s.car.x - e.x) : e.a, e.hit * (e.boss ? 0.4 : 1), e.ph, sp * 0.85, stride, e.shell > 0 ? 1 : 0.02, swell, Math.min(1, e.lit) * (e.boss ? 0.45 : 1) + (e.elite ? 10 : 0));
      if (e.elite) this.dec.add(D.RING, e.x, e.z, e.r * 1.9, e.r * 1.9, 0, 0.35, [1, 0.65, 0.15], 0.7, 0.8);
      if (e.k === 'charger' && e.st === 1) this.dec.add(D.AIM, e.x, e.z, 22, e.r * 1.1, e.dirA || 0, 1, [1, 0.25, 0.12], 0.7);
      if (e.boss) this.bossFx(e, dt);
    }
    for (const q of this.corpses) { q.t += dt; const u = q.t / q.T; if (q.vy) { q.vy -= 26 * dt; q.y = Math.max(0, q.y + q.vy * dt); q.x += q.vx * dt; q.z += q.vz * dt; q.a += dt * 9; } if (u < 1) this.cre[q.k].add(q.x, q.y, q.z, q.s, q.a, Math.max(0, 0.5 - u), 1, 0.08 + u * 0.92, 0, 0.02, 0, 1 + (q.elite ? 10 : 0)); if (q.T > 1 && Math.random() < 0.7) this.burst(q.x + rnd(3), 2 + rnd(2), q.z + rnd(3), 3, EMBER, 6, { up: 9, k: 5, life: 1 }); }
    this.corpses = this.corpses.filter((q) => q.t < q.T);
  }
  bossFx(e, dt) {
    const d = this.dec, eye = rgb(ENEMIES[e.k].eye); d.add(D.GLOW, e.x, e.z, e.r * 4, e.r * 4, 0, 0, eye, 0.2, 1.2);
    if (e.k === 'stag' && e.st === 'aim') d.add(D.AIM, e.x, e.z, 34, 2.6, e.dirA || e.a, 1, [1, 0.2, 0.1], 0.9);
    if (e.k === 'mother' && e.st === 'swoopaim') d.add(D.AIM, e.x, e.z, 31, 2.6, e.dirA, 1, [1, 0.2, 0.2], 0.9);
    if (e.k === 'convoy') { d.add(D.SECTOR, e.x + Math.cos(e.a) * 4.6, e.z + Math.sin(e.a) * 4.6, 20, 20, e.a, 0.3, [1, 0.5, 0.2], 1.5, 2.2, 0, 0.25); if (Math.random() < dt * 40) this.parts.add(2, e.x + Math.cos(e.a) * 1.5, 5, e.z + Math.sin(e.a) * 1.5, rnd(1), 3, rnd(1), 0.6, 1.2, [0.05, 0.05, 0.06], 1, { grow: 2, a: 0.6 }); }
    if (e.k === 'stag' && Math.random() < dt * 30) this.parts.add(0, e.x + Math.cos(e.a) * 2.3 + rnd(1.6), 6.4 + rnd(1), e.z + Math.sin(e.a) * 2.3 + rnd(1.6), 0, 1, 0, 0.2, 0.8, eye, 4);
    if (e.k === 'eclipse') { for (let i = 0; i < 2; i++) { const a = Math.random() * TAU; this.parts.add(0, e.x + Math.cos(a) * 4.4, 5.2 + rnd(1.4), e.z + Math.sin(a) * 4.4, Math.cos(a) * 2, 1, Math.sin(a) * 2, 0.4, 0.8, [1, 0.45, 0.1], 3); } d.add(D.SUN, e.x, e.z, 8, 8, 0, 0.12 + 0.03 * Math.sin(this.t * 3), [1, 0.35, 0.08], 1, 1);
      if (e.st === 'pull') for (let i = 0; i < 3; i++) this.ringPull(e, i);
      for (const b of e.beams) { if (b.warm > 0) d.add(D.AIM, e.x, e.z, b.len, 1.2, b.a, 1, [1, 0.15, 0.25], 0.8); else { d.add(D.LINE, e.x, e.z, b.len, 2.1, b.a, 1, [1, 0.12, 0.3], 1.5, 3, 0, 0.25); } } }
  }
  ringPull(e, i) { const u = 1 - ((this.t * 0.7 + i / 3) % 1); this.dec.add(D.RING, e.x, e.z, 4 + u * 24, 4 + u * 24, 0, 0.25 + u * 0.7, [1, 0.3, 0.5], 1.6, 0); }
  weaponsFrame(dt) {
    const s = this.sim, c = s.car, d = this.dec;
    for (const w of s.weapons) if (w.id === 'underglow' && w.r) { const cc = w.evo ? [1, 0.6, 0.2] : [0.15, 1, 0.75]; d.add(D.SUN, c.x, c.z, w.r, w.r, 0, 0.22 + 0.04 * Math.sin(this.t * 6), cc, 1, 2.6); }
    for (const z of s.zones) {
      const f = Math.min(1, z.t * 2) * Math.min(1, (z.T - z.t) * 6 + 0.2);
      if (z.k === 'fire') { d.add(D.FIRE, z.x, z.z, z.r * 1.55, z.r * 1.55, 0, f, [1, 0.3, 0.05], 0.4, 0.8); if (Math.random() < dt * 5) this.parts.add(0, z.x + rnd(z.r * 0.6), 0.4, z.z + rnd(z.r * 0.6), 0, 3.5, 0, 0.34, 0.5, EMBER, 2.4); }
      else if (z.k === 'flare') { d.add(D.FIRE, z.x, z.z, z.r * 1.4, z.r * 1.4, 0, f, [1, 0.2, 0.28], 1.3, 3.4); if (Math.random() < dt * 20) this.parts.add(1, z.x, 0.3, z.z, rnd(4), 3 + Math.random() * 5, rnd(4), 0.14, 0.5, [1, 0.35, 0.4], 5, { g: 10 }); }
      else if (z.k === 'sun') { d.add(D.SUN, z.x, z.z, z.r, z.r, 0, f * 1.1, [1, 0.8, 0.4], 1.6, 4); this.pillar(z.x, z.z, z.r * 0.8, f * 0.7); }
      else if (z.k === 'dust') d.add(D.DARK, z.x, z.z, z.r * 1.2, z.r * 1.2, 0, f, [0.1, 0.32, 0.28], 0.8, 0, 0.85, 0.15);
      else if (z.k === 'oil') d.add(D.DARK, z.x, z.z, z.r * 1.15, z.r * 1.15, 0, f, [0.03, 0.02, 0.05], 1, 0, 0.95);
      else if (z.k === 'web') d.add(D.WEB, z.x, z.z, z.r, z.r, z.x, f, [0.9, 0.5, 0.85], 0.7, 0.5);
    }
    for (const p of s.shots) { this.parts.add(1, p.x, 0.6, p.z, p.vx, 0, p.vz, 0.26, 0.09, HOT, 5); if (Math.random() < 0.3) d.add(D.GLOW, p.x, p.z, 1.6, 1.6, 0, 0, EMBER, 0.6, 3); }
    for (const f of s.flares) if (f.t > 0) { this.thg.flare.add(f.x, f.y, f.z, 1, f.t * 12, 1, 0, 0, 0, 0, 0, 0); d.add(D.GLOW, f.x, f.z, 4, 4, 0, 0, [1, 0.25, 0.3], 0.6, 3); this.parts.add(f.evo ? 0 : 1, f.x, f.y, f.z, rnd(2), rnd(2), rnd(2), f.evo ? 0.8 : 0.16, 0.45, [1, 0.35, 0.35], 4); }
    for (const m of s.cams) { this.thg.cam.add(m.x, 0, m.z, 1, m.a, 1, 0, 0, 0, 0, 0, 0); d.add(D.RING, m.x, m.z, m.s.area * 0.62, m.s.area * 0.62, 0, 0.75, [0.8, 0.9, 1], 0.5, 0); }
    for (const f of s.flies) { this.parts.add(0, f.x, 1.2 + Math.sin(this.t * 5 + f.i) * 0.3, f.z, f.vx * 0.1, 0, f.vz * 0.1, 0.34, 0.22, [0.75, 1, 0.25], 2.6); d.add(D.GLOW, f.x, f.z, 2.4, 2.4, 0, 0, [0.7, 1, 0.25], 0.5, 3.2); }
  }
  pillar(x, z, r, k) { for (let i = 0; i < 7; i++) this.dec.add(D.GLOW, x, z, r * 1.5, r * 1.5, 0, 0, [1, 0.85, 0.5], k * 0.8, 0, 0, 0.98 * i / 7); }
  pickups(dt) {
    const s = this.sim, d = this.dec, c = s.car; let n = 0;
    for (const g of s.gems) { const t = g.v >= 60 ? 3 : g.v >= 15 ? 2 : g.v >= 4 ? 1 : 0, q = GEM[t]; this.thg.gem.add(g.x, 0.55 + Math.sin(this.t * 3 + g.t) * 0.12, g.z, 1 + t * 0.35, this.t * 2 + g.t, 1.5, 0, 0, 0, 0, 0, 0); this.gemCol(q); if ((g.x - c.x) ** 2 + (g.z - c.z) ** 2 < 900 && n++ < 240) d.add(D.GLOW, g.x, g.z, 1.25 + t * 0.6, 1.25 + t * 0.6, 0, 0, q, 0.4, 1.5); }
    for (const i of s.items) {
      const big = i.k === 'chest' || i.k === 'relic', y = Math.sin(this.t * 3 + i.x) * 0.15; this.thg[i.k].add(i.x, (big ? 0.25 : 0.8) + y + Math.max(0, 0.5 - i.t) * 3, i.z, big ? 1.25 : 1, this.t * (big ? 0.9 : 2), 1, 0, 0, 0, 0, 0, 0); const q = i.k === 'relic' ? [0.75, 0.5, 1] : i.k === 'chest' ? [1, 0.7, 0.25] : i.k === 'wrench' ? [1, 0.3, 0.3] : [1, 0.8, 0.3];
      d.add(D.GLOW, i.x, i.z, big ? 5 : 2, big ? 5 : 2, 0, 0, q, big ? 0.9 : 0.6, 3); if (big) { for (let j = 0; j < 6; j++) d.add(D.GLOW, i.x, i.z, 1.3 - j * 0.12, 1.3 - j * 0.12, 0, 0, q, 0.5, 0, 0, j / 6.5); if (Math.random() < dt * 14) this.parts.add(0, i.x + rnd(0.8), 0.4, i.z + rnd(0.8), 0, 3, 0, 0.16, 1.2, q, 3); }
    }
  }
  gemCol() { }
  hostiles() {
    const s = this.sim, d = this.dec; for (const b of s.bullets) { this.thg.orb.add(b.x, 1, b.z, b.r * 1.5, this.t * 4, 1, 0, 0, 0, 0, 0, 0); d.add(D.GLOW, b.x, b.z, b.r * 3.6, b.r * 3.6, 0, 0, [1, 0.18, 0.75], 0.95, 2.4, 0, 0.12); }
    for (const w of s.tele) d.add(D.WARN, w.x, w.z, w.r, w.r, 0, 1 - w.t / w.T, [1, 0.16, 0.16], 1, 1.2);
  }
  transient(dt) {
    const d = this.dec, k = []; for (const q of this.rays) {
      q.t += dt; if (q.t >= q.T) continue; k.push(q); if (q.t < 0) continue; const u = q.t / q.T, e = 1 - (1 - u) ** 3, f = 1 - u;
      if (q.k === 'ring') d.add(D.RING, q.x, q.z, q.r * e + 0.3, q.r * e + 0.3, 0, 0.25 + u * 0.75, q.c, q.i * 0.7, 1);
      else if (q.k === 'pulse') d.add(D.GLOW, q.x, q.z, q.r, q.r, 0, 0, q.c, f * q.i * 0.3, 3);
      else if (q.k === 'ray') { d.add(D.LINE, q.x, q.z, q.l, 0.75 * f + 0.05, q.a, 1, q.c, 2.6 * f, 3, 0, 0.25); }
      else if (q.k === 'horn') { const r = q.r * e; if (q.h > 3) d.add(D.RING, q.x, q.z, r, r, 0, u, [1, 0.93, 0.8], 3, 2, 0, 0.15); else for (let i = -7; i <= 7; i++) { const a = q.a + i / 7 * q.h * 0.92, h = q.h * 0.085 * r; d.add(D.LINE, q.x + Math.cos(a) * r - Math.cos(a + 1.571) * h, q.z + Math.sin(a) * r - Math.sin(a + 1.571) * h, h * 2.1, 0.55, a + 1.571, 1, [1, 0.93, 0.8], 1.5 * f, 1.5, 0, 0.15); } }
      else if (q.k === 'bolt') { for (let i = 0; i < q.p.length - 1; i++) { let [x0, z0] = q.p[i]; const [x1, z1] = q.p[i + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.ceil(L / 1.4)), X = x0, Z = z0; for (let j = 1; j <= n; j++) { const v = j / n, w = j < n ? Math.sin(q.s + j * 7.3 + i * 3.1 + Math.floor(q.t * 30) * 5) * 0.7 : 0, x = lerp(X, x1, v) - (z1 - Z) / L * w, z = lerp(Z, z1, v) + (x1 - X) / L * w; d.add(D.LINE, x0, z0, Math.hypot(x - x0, z - z0) + 0.1, 0.42, Math.atan2(z - z0, x - x0), 1, [0.45, 0.75, 1], 3.4 * f, 2.6, 0, 0.27); x0 = x; z0 = z; } } }
      else if (q.k === 'mark') { d.add(D.PROG, q.x, q.z, q.r, q.r, 0, u, [1, 0.85, 0.5], 1.2, 1); d.add(D.GLOW, q.x, q.z, q.r * u, q.r * u, 0, 0, HOT, 0.7, 1); }
      else if (q.k === 'sun') { d.add(D.SUN, q.x, q.z, q.r, q.r, 0, f * 0.6, [1, 0.72, 0.32], 2.4, 5); this.pillar(q.x, q.z, q.r * f, f * 0.55); }
    } this.rays = k;
  }
  camera(dt, real) {
    const s = this.sim, c = s.car, cam = this.cam;
    if (this.menu) {
      const T = this.menuCam || { a: 0.7, r: 9, h: 2.4, ty: 1.1, fov: 36, off: 0 }; const cur = this.mc ||= { ...T }; for (const k in T) cur[k] = damp(cur[k], T[k], 3.2, real); const a = c.a + cur.a + Math.sin(this.t * 0.16) * 0.09;
      if (cam.fov !== cur.fov) { cam.fov = cur.fov; cam.updateProjectionMatrix(); } const as = Math.max(1, 1.35 / cam.aspect); cam.position.set(c.x + Math.cos(a) * cur.r * as, cur.h, c.z + Math.sin(a) * cur.r * as); const sx = -Math.sin(a) * cur.off, sz = Math.cos(a) * cur.off; cam.position.x += sx; cam.position.z += sz; cam.lookAt(c.x + sx, cur.ty, c.z + sz); return;
    }
    if (cam.fov !== 42) { cam.fov = 42; cam.updateProjectionMatrix(); } this.mc = null;
    const boss = s.bosses.length ? 0.16 : 0, z = 1.04 + clamp(c.spd / 26, 0, 1) * 0.1 + this.hbK * 0.07 + boss + (s.dawnT >= 0 ? s.dawnT * 0.03 : 0) - (s.dead ? 0.35 : 0); this.zoom = damp(this.zoom, z * Math.max(1, Math.min(1.5, 1.15 / cam.aspect + 0.28)), 2.2, real);
    this.camP.x = damp(this.camP.x, c.x + c.vx * 0.3 + Math.cos(c.a) * 1.6, 5, dt); this.camP.z = damp(this.camP.z, c.z + c.vz * 0.3 + Math.sin(c.a) * 1.6, 5, dt);
    this.trauma = Math.max(0, this.trauma - real * 1.7); const q = this.trauma ** 2 * 1.5, t = this.t * 38;
    cam.position.set(this.camP.x + q * Math.sin(t), 27.5 * this.zoom, this.camP.z + 18.5 * this.zoom + q * Math.cos(t * 1.3)); cam.lookAt(this.camP.x + q * Math.sin(t) * 0.7, 0, this.camP.z - 0.6 + q * Math.cos(t * 1.3) * 0.7); cam.rotation.z += q * 0.012 * Math.sin(t * 0.8);
  }
  render(target = null) {
    const r = this.r, c = this.sim.car; r.info.reset();
    if (this.set.shadows && U.uBeam2.value.y > 0.05) {
      const k = this.shCam, b = U.uBeam.value, hf = clamp(this.beamH * 1.12 + 0.05, 0.3, 1.25); k.position.set(b.x, 1.15, b.y); k.up.set(0, 1, 0); k.lookAt(b.x + Math.cos(b.z), 1.0, b.y + Math.sin(b.z)); k.aspect = Math.tan(hf) / Math.tan(0.42); k.fov = 0.84 * 180 / Math.PI; k.far = this.beamR + 6; k.updateProjectionMatrix(); k.updateMatrixWorld();
      U.uShadowM.value.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse); const m = this.casters.map((q) => q.material); this.casters.forEach((q) => { q.material = q.material.depth; });
      const bg = this.sc.background; this.sc.background = null; U.uShadow.value = null; r.setRenderTarget(this.sh); r.clear(); r.render(this.sc, k); this.casters.forEach((q, i) => { q.material = m[i]; }); this.sc.background = bg; U.uShadow.value = this.sh.depthTexture;
    }
    U.uLMc.value.set(this.camP.x, this.camP.z, 90, 0); if (this.menu) U.uLMc.value.set(c.x, c.z, 90, 0); const l = this.lmCam; l.position.set(U.uLMc.value.x, 30, U.uLMc.value.y); l.up.set(0, 0, 1); l.lookAt(l.position.x, 0, l.position.z); l.updateMatrixWorld();
    r.setRenderTarget(this.lm); r.setClearColor(0, 1); r.clear(); this.lmMesh.visible = this.dec.b.g.instanceCount > 0; r.render(this.lmSc, l);
    r.setRenderTarget(this.post.rt); r.clear(); r.render(this.sc, this.cam); this.post.run(target);
  }
  project(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.cam); return [(v.x * 0.5 + 0.5) * this.w, (-v.y * 0.5 + 0.5) * this.h, v.z]; }
}
