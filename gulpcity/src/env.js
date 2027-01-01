// Lighting, sky dome, ocean, island ground.
import * as THREE from 'three';
import { TAU, lerp, smooth, vnoise, fbm, clamp } from './util.js';
import { U } from './material.js';

const NOISE = `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fb(vec2 p){ return vn(p) * 0.5 + vn(p * 2.03 + 7.0) * 0.27 + vn(p * 4.1 + 13.0) * 0.15 + vn(p * 8.3) * 0.08; }`;

// Coast radius as a function of angle – shared by ground mesh, water shader and gameplay clamp.
export class Coast {
  constructor(rng, R) {
    this.R = R; this.N = 256; this.t = new Float32Array(this.N); const o = rng.range(0, 100);
    for (let i = 0; i < this.N; i++) { const a = (i / this.N) * TAU; this.t[i] = R * (0.9 + 0.26 * (fbm(Math.cos(a) * 1.7 + o, Math.sin(a) * 1.7 + o, 3) - 0.4)); }
    const d = new Float32Array(this.N * 4); for (let i = 0; i < this.N; i++) d[i * 4] = this.t[i];
    this.tex = new THREE.DataTexture(d, this.N, 1, THREE.RGBAFormat, THREE.FloatType); this.tex.wrapS = THREE.RepeatWrapping; this.tex.needsUpdate = true;
  }
  at(x, z) { let a = (Math.atan2(z, x) / TAU) * this.N; if (a < 0) a += this.N; const i = Math.floor(a), f = a - i; return lerp(this.t[i % this.N], this.t[(i + 1) % this.N], f); }
  // distance to shore, positive inland
  inside(x, z) { return this.at(x, z) - Math.hypot(x, z); }
}

export class Env {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.05; this.sun.shadow.radius = 2.2;
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight('#bfe', '#864', 1); scene.add(this.hemi);
    this.fill = new THREE.DirectionalLight('#88f', 0.4); scene.add(this.fill, this.fill.target);
    this.skyU = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3() }, uCloud: { value: new THREE.Color() }, uTime: U.uTime, uStars: { value: 0 }, uAmt: { value: 0.5 } };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; uniform vec3 uTop, uHor, uSunC, uSun, uCloud; uniform float uTime, uStars, uAmt; ${NOISE}
        void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.0); vec3 c = mix(uHor, uTop, pow(smoothstep(0.0, 0.65, y), 0.7));
          float s = max(dot(d, uSun), 0.0); c += uSunC * (pow(s, 6.0) * 0.18 + pow(s, 60.0) * 0.5 + smoothstep(0.9988, 0.9993, s) * 9.0);
          if (d.y > 0.01) { vec2 p = d.xz / (d.y + 0.12); float n = fb(p * 1.1 + uTime * 0.006), n2 = fb(p * 1.1 + uSun.xz * 0.14 + uTime * 0.006); float k = smoothstep(1.0 - uAmt, 1.16 - uAmt, n + 0.25) * smoothstep(0.02, 0.22, d.y);
            vec3 cl = uCloud * (1.0 + clamp((n - n2) * 2.0, -0.16, 0.4)) + uSunC * pow(s, 8.0) * 0.4; c = mix(c, cl, k * 0.92);
            vec2 q = floor(d.xz / (d.y + 0.3) * 90.0); c += vec3(step(0.994, h21(q))) * uStars * (1.0 - k) * (0.4 + 0.6 * sin(uTime * 2.0 + h21(q + 3.0) * 40.0)); }
          gl_FragColor = vec4(c, 1.0); }` }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -10; scene.add(this.sky);
    this.waterU = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: U.uTime, tCoast: { value: null }, uDeep: { value: new THREE.Color() }, uShal: { value: new THREE.Color() }, uSkyC: { value: new THREE.Color() }, uSun: this.skyU.uSun, uSunC: this.skyU.uSunC, uCamP: U.uCam, uFoam: { value: new THREE.Color(1, 1, 1) } };
    this.water = new THREE.Mesh(new THREE.CircleGeometry(900, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ fog: true, transparent: true, uniforms: this.waterU,
      vertexShader: `varying vec3 vW; #include <fog_pars_vertex>
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex>
        }`.replace(/; #include/g, ';\n#include'),
      fragmentShader: `varying vec3 vW; uniform sampler2D tCoast; uniform vec3 uDeep, uShal, uSkyC, uSun, uSunC, uCamP, uFoam; uniform float uTime;
        #include <fog_pars_fragment>
        ${NOISE}
        float hgt(vec2 p){ return vn(p * 0.35 + uTime * 0.25) * 0.6 + vn(p * 0.8 - uTime * 0.3) * 0.28 + vn(p * 2.1 + uTime * 0.5) * 0.12; }
        void main(){ vec2 p = vW.xz; float a = atan(p.y, p.x) / 6.28318530718; float R = texture2D(tCoast, vec2(a + 0.5 / 256.0, 0.5)).r; float d = length(p) - R;
          vec3 V = normalize(uCamP - vW); float dist = length(uCamP - vW);
          float e = 0.35; float h = hgt(p); vec3 N = normalize(vec3(h - hgt(p + vec2(e, 0.0)), e * (1.6 + dist * 0.02), h - hgt(p + vec2(0.0, e))));
          vec3 c = mix(uShal, uDeep, smoothstep(0.0, 26.0, d + h * 4.0));
          float fr = 0.04 + 0.7 * pow(1.0 - max(dot(N, V), 0.0), 4.0); c = mix(c, uSkyC, fr);
          vec3 H = normalize(V + uSun); float sp = pow(max(dot(N, H), 0.0), 220.0); c += uSunC * sp * 2.5;
          c += uShal * smoothstep(0.62, 0.85, h) * 0.25;
          float n = vn(p * 1.3 + uTime * 0.2); float w = sin(d * 1.15 - uTime * 1.3 + n * 2.2); float foam = smoothstep(0.86, 0.97, w) * smoothstep(9.0, 1.0, d) + smoothstep(1.3, 0.3, d + n * 1.1);
          foam *= 0.55 + 0.45 * step(0.36, vn(p * 3.2 + uTime * 0.3)); c = mix(c, uFoam, clamp(foam, 0.0, 1.0) * 0.9);
          float al = mix(0.62, 1.0, smoothstep(0.0, 8.0, d)); gl_FragColor = vec4(c, max(al, foam));
          #include <fog_fragment>
        }` }));
    this.water.position.y = -0.55; scene.add(this.water);
    this.groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    this.gU = { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } };
    this.groundMat.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.gU);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform vec3 uA, uB; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
        { float n = fb(vW.xz * 0.16), m = vn(vW.xz * 2.6) * 0.6 + vn(vW.xz * 7.0) * 0.4; float g = smoothstep(0.02, 0.2, vW.y + 0.16);
          vec3 tint = mix(vec3(1.0), mix(uA, uB, smoothstep(0.35, 0.62, n)), g); diffuseColor.rgb *= tint * (0.9 + 0.2 * m);
          diffuseColor.rgb *= mix(1.0, 0.94 + 0.12 * step(0.5, fract((vW.x + vW.z) * 0.12)), g * 0.5);
          diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(-0.35, -0.6, vW.y); }`); };
    this.fog = scene.fog = new THREE.Fog('#fff', 60, 400);
  }
  apply(th, rng, R) {
    const c = (u, h) => u.value.set(h);
    c(this.skyU.uTop, th.sky[0]); c(this.skyU.uHor, th.sky[1]); c(this.skyU.uSunC, th.sunC); c(this.skyU.uCloud, th.cloud); this.skyU.uStars.value = th.stars || 0; this.skyU.uAmt.value = th.clouds ?? 0.5;
    this.sunDir = new THREE.Vector3(...th.sunDir).normalize(); this.skyU.uSun.value.copy(this.sunDir);
    this.sun.color.set(th.sunC); this.sun.intensity = th.sunI; this.hemi.color.set(th.hemi[0]); this.hemi.groundColor.set(th.hemi[1]); this.hemi.intensity = th.hemiI;
    this.fill.color.set(th.fill || '#8af'); this.fill.intensity = th.fillI ?? 0.35;
    this.fog.color.set(th.fog); this.fogFar = th.fogFar || 1;
    c(this.waterU.uDeep, th.water[0]); c(this.waterU.uShal, th.water[1]); c(this.waterU.uSkyC, th.sky[1]); c(this.waterU.uFoam, th.foam || '#ffffff');
    c(this.gU.uA, th.ground[0]); c(this.gU.uB, th.ground[1]); U.uRim.value.set(th.sky[0]).lerp(new THREE.Color('#fff'), 0.3); U.uGlow.value = th.glow ?? 1;
    this.coast = new Coast(rng, R); this.waterU.tCoast.value?.dispose(); this.waterU.tCoast.value = this.coast.tex;
    this.buildGround(th);
    // image based light from the sky itself
    const pm = new THREE.PMREMGenerator(this.renderer), s = new THREE.Scene(); const m = new THREE.Mesh(this.sky.geometry, this.sky.material); s.add(m);
    const g = new THREE.Mesh(new THREE.CircleGeometry(500, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(th.ground[0]).multiplyScalar(0.5) })); g.position.y = -12; s.add(g);
    this.envRT?.dispose(); this.envRT = pm.fromScene(s, 0.02, 1, 2000); this.scene.environment = this.envRT.texture; this.scene.environmentIntensity = th.envI ?? 0.45; pm.dispose();
  }
  buildGround(th) {
    if (this.ground) { this.scene.remove(this.ground); this.ground.geometry.dispose(); }
    const A = 256, rows = [0, 0.35, 0.7, -12, -8, -6, -5, -4, -3, -2, -1, 0.01, 1, 2.5, 5, 9]; const pos = [], colr = [], idx = [];
    const sand = new THREE.Color(th.sand), white = new THREE.Color(1, 1, 1), c = new THREE.Color();
    rows.forEach((r, j) => { for (let i = 0; i <= A; i++) {
      const a = (i / A) * TAU, R = this.coast.t[i % A]; const rr = j < 3 ? r * (R - 12) : R + r; const x = Math.cos(a) * rr, z = Math.sin(a) * rr; const d = j < 3 ? 99 : -r + (vnoise(x * 0.3, z * 0.3) - 0.5) * (j < 11 ? 2.5 : 0);
      const y = d > 5 ? 0 : d > 0 ? -0.55 * (1 - smooth(0, 6.5, d)) - 0.0 : -0.55 + d * 0.32;
      pos.push(x, y - (d < 4.5 ? 0.06 : 0), z); c.copy(white).lerp(sand, 1 - smooth(3.6, 4.6, d)); colr.push(c.r, c.g, c.b);
    } });
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + 1, d = a + A + 1, e = d + 1; idx.push(a, b, d, b, e, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); g.setIndex(idx); g.computeVertexNormals();
    this.ground = new THREE.Mesh(g, this.groundMat); this.ground.receiveShadow = true; this.scene.add(this.ground);
  }
  // Keep shadow box tight around the action.
  follow(focus, span, camDist) {
    const s = this.sun.shadow.camera; const k = Math.max(12, span);
    if (Math.abs(s.right - k) > 0.5) { s.left = s.bottom = -k; s.right = s.top = k; s.near = 1; s.far = 260; s.updateProjectionMatrix(); }
    const tx = (2 * k) / this.sun.shadow.mapSize.x, x = Math.round(focus.x / tx / 8) * tx * 8, z = Math.round(focus.z / tx / 8) * tx * 8;
    this.sun.target.position.set(x, 0, z); this.sun.position.copy(this.sunDir).multiplyScalar(120).add(this.sun.target.position);
    this.fill.position.set(focus.x - this.sunDir.x * 50, 30, focus.z - this.sunDir.z * 50); this.fill.target.position.copy(focus);
    this.sky.position.set(U.uCam.value.x, 0, U.uCam.value.z);
    this.fog.near = camDist * 1.6 + 30; this.fog.far = (camDist * 5 + 260) * this.fogFar;
  }
}
