// The one material used by the whole toy city plus the instanced pools that feed it.
import * as THREE from 'three';

export const U = {
  uFocus: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() }, uCut: { value: 3 },
  uGlow: { value: 1 }, uTime: { value: 0 }, uRim: { value: new THREE.Color(0.5, 0.7, 1) },
};

export function makeToyMaterial({ instanced = true, cut = true } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
  m.defines = { ...(m.defines || {}) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uFx: (m.userData.fx ||= { value: new THREE.Vector2(0, 1) }) });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aMat; varying vec3 vMat; varying vec3 vWP; varying vec2 vFx;
        ${instanced ? 'attribute vec3 iTint; attribute vec2 iFx;' : 'uniform vec2 uFx;'}`)
      .replace('#include <color_vertex>', `#include <color_vertex>
        vMat = aMat;
        ${instanced ? 'vColor.rgb *= mix(vec3(1.0), iTint, aMat.z); vFx = iFx;' : 'vFx = uFx;'}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w4 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          w4 = instanceMatrix * w4;
        #endif
        vWP = (modelMatrix * w4).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vMat; varying vec3 vWP; varying vec2 vFx;
        uniform vec3 uFocus, uCam, uRim; uniform float uCut, uGlow, uTime;
        float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${cut ? `{ vec3 d = uFocus - uCam; float L = length(d); d /= L; vec3 q = vWP - uCam; float t = dot(q, d);
          if (t < L - uCut * 0.55) { float r = length(q - d * t); float a = smoothstep(uCut * 0.55, uCut * 1.15, r);
            a = max(a, 0.12 * step(vWP.y, 0.6)); if (a < ign(gl_FragCoord.xy)) discard; } }` : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.12, vMat.y);')
      .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance += vColor.rgb * vMat.x * uGlow * vFx.y * 2.4;
        { float f = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); totalEmissiveRadiance += uRim * vColor.rgb * f * 0.35; }
        totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(2.2, 1.9, 1.5), clamp(vFx.x, 0.0, 1.0) * 0.75);`);
  };
  m.userData.fx = { value: new THREE.Vector2(0, 1) };
  m.customProgramCacheKey = () => `toy${instanced}${cut}`;
  return m;
}

const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), M = new THREE.Matrix4();
const fr = new THREE.Frustum(), PV = new THREE.Matrix4(), sph = new THREE.Sphere();

// Pool of identical meshes. Items are plain objects; visible ones are compacted into the GPU buffer each frame.
export class Pool {
  constructor(scene, geo, mat, { cap = 256, shadow = true, receive = true } = {}) {
    this.src = geo; this.mat = mat; this.scene = scene; this.items = []; this.shadow = shadow; this.receive = receive;
    this.r = geo.boundingSphere.radius + geo.boundingSphere.center.length();
    this.alloc(cap);
  }
  alloc(cap) {
    if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.dispose(); }
    const g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'color', 'aMat']) g.setAttribute(k, this.src.attributes[k]);
    g.setIndex(this.src.index);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.fx = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iTint', this.tint); g.setAttribute('iFx', this.fx);
    this.mesh = new THREE.InstancedMesh(g, this.mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.castShadow = this.shadow; this.mesh.receiveShadow = this.receive; this.mesh.count = 0;
    this.cap = cap; this.scene.add(this.mesh);
  }
  add(o) {
    const it = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1, r: 1, g: 1, b: 1, flash: 0, glow: 1, dirty: true, m: new Float32Array(16), pool: this, ...o };
    it.idx = this.items.length; this.items.push(it); return it;
  }
  remove(it) {
    if (it.idx < 0) return;
    const last = this.items.pop();
    if (last !== it) { this.items[it.idx] = last; last.idx = it.idx; }
    it.idx = -1;
  }
  clear() { for (const i of this.items) i.idx = -1; this.items.length = 0; this.mesh.count = 0; }
  flush(frustum, dt) {
    const list = this.items;
    if (list.length > this.cap) this.alloc(Math.ceil(list.length * 1.4));
    const im = this.mesh.instanceMatrix.array, t = this.tint.array, f = this.fx.array;
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (it.flash > 0) it.flash = Math.max(0, it.flash - dt * 7);
      if (it.hide) continue;
      sph.center.set(it.x, it.y, it.z); sph.radius = this.r * Math.max(it.sx, it.sy, it.sz);
      if (frustum && !frustum.intersectsSphere(sph)) continue;
      if (it.dirty) {
        E.set(it.rx, it.ry, it.rz, 'YXZ'); Q.setFromEuler(E); P.set(it.x, it.y, it.z); S.set(it.sx, it.sy, it.sz);
        M.compose(P, Q, S).toArray(it.m); it.dirty = false;
      }
      im.set(it.m, n * 16);
      t[n * 3] = it.r; t[n * 3 + 1] = it.g; t[n * 3 + 2] = it.b; f[n * 2] = it.flash; f[n * 2 + 1] = it.glow; n++;
    }
    this.mesh.count = n; this.mesh.visible = n > 0;
    if (n) for (const a of [this.mesh.instanceMatrix, this.tint, this.fx]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
}

export class Pools {
  constructor(scene) { this.scene = scene; this.mat = makeToyMaterial(); this.noCut = makeToyMaterial({ cut: false }); this.map = new Map(); }
  def(name, geo, o = {}) { this.map.set(name, new Pool(this.scene, geo, o.noCut ? this.noCut : this.mat, o)); }
  has(n) { return this.map.has(n); }
  add(name, o) { const p = this.map.get(name); if (!p) throw new Error('no prefab ' + name); return p.add(o); }
  kill(it) { it.pool.remove(it); }
  // Move an item to a twin pool that ignores the see-through cut, e.g. something held overhead.
  solid(it) { const p = it.pool; if (p.mat === this.noCut) return; if (!p.twin) { p.twin = new Pool(this.scene, p.src, this.noCut, { cap: 6 }); this.map.set('~' + this.map.size, p.twin); } p.remove(it); it.pool = p.twin; it.idx = p.twin.items.length; p.twin.items.push(it); }
  clear() { for (const p of this.map.values()) p.clear(); }
  flush(camera, dt) {
    // widen the frustum a little so off-screen towers still cast shadows into view
    PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(PV);
    for (let i = 0; i < 4; i++) fr.planes[i].constant += 7;
    for (const p of this.map.values()) p.flush(fr, dt);
  }
}
