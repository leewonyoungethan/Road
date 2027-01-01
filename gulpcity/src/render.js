// Renderer + post pipeline: HDR scene -> SSAO -> mip bloom -> tilt-shift, grade, tone-map.
import * as THREE from 'three';
import { clamp } from './util.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (fs, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });
const tex = () => ({ value: null });

export const QUALITY = {
  low: { px: 0.75, msaa: 0, ao: false, shadow: 1024, mips: 4, particles: 0.5 },
  medium: { px: 1, msaa: 2, ao: false, shadow: 2048, mips: 5, particles: 0.8 },
  high: { px: 1, msaa: 4, ao: true, shadow: 2048, mips: 6, particles: 1 },
  ultra: { px: 1.5, msaa: 4, ao: true, shadow: 4096, mips: 6, particles: 1.3 },
};

export class Renderer {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = true;
    r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.fsScene = new THREE.Scene(); this.fsScene.add(this.quad); this.fsCam = new THREE.Camera();
    this.fx = { shock: 0, flash: new THREE.Color(0, 0, 0), flashA: 0, sat: 1, dof: 1, vig: 1, hurt: 0, slow: 0 };
    this.grade = { lift: new THREE.Color(0, 0, 0), gain: new THREE.Color(1, 1, 1), exposure: 1 };
    this.aoM = pass(`varying vec2 vUv; uniform sampler2D tD; uniform mat4 uPI, uP; uniform vec2 uR; uniform float uRad;
      float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      vec3 vp(vec2 uv){ float d = texture2D(tD, uv).x; vec4 p = uPI * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
      void main(){
        float d = texture2D(tD, vUv).x; if (d > 0.99999) { gl_FragColor = vec4(1.0); return; }
        vec3 p = vp(vUv);
        vec3 a = vp(vUv + vec2(uR.x, 0.0)) - p, b = p - vp(vUv - vec2(uR.x, 0.0));
        vec3 c = vp(vUv + vec2(0.0, uR.y)) - p, e = p - vp(vUv - vec2(0.0, uR.y));
        vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(e.z) ? c : e));
        float rot = ign(gl_FragCoord.xy) * 6.2832, occ = 0.0, rad = uRad;
        float sr = rad * uP[1][1] / -p.z * 0.5;
        for (int i = 0; i < 12; i++) {
          float k = (float(i) + 0.5) / 12.0, an = rot + float(i) * 2.39996;
          vec2 o = vec2(cos(an), sin(an)) * sqrt(k) * sr; o.x *= uR.x / uR.y;
          vec3 q = vp(vUv + o) - p; float l = length(q);
          occ += max(0.0, dot(N, q / (l + 1e-4)) - 0.08) * smoothstep(rad * 1.6, rad * 0.3, l);
        }
        gl_FragColor = vec4(vec3(clamp(1.0 - occ / 12.0 * 2.3, 0.0, 1.0)), 1.0);
      }`, { tD: tex(), uPI: { value: new THREE.Matrix4() }, uP: { value: new THREE.Matrix4() }, uR: { value: new THREE.Vector2() }, uRad: { value: 1 } });
    this.blurM = pass(`varying vec2 vUv; uniform sampler2D tA; uniform vec2 uR;
      void main(){ float s = 0.0; for (int x = -1; x <= 2; x++) for (int y = -1; y <= 2; y++) s += texture2D(tA, vUv + (vec2(float(x), float(y)) - 0.5) * uR).r; gl_FragColor = vec4(vec3(s / 16.0), 1.0); }`, { tA: tex(), uR: { value: new THREE.Vector2() } });
    this.downM = pass(`varying vec2 vUv; uniform sampler2D tA; uniform vec2 uR; uniform float uFirst;
      vec3 t(vec2 o){ vec3 c = texture2D(tA, vUv + o * uR).rgb; if (uFirst > 0.5) { c = min(c, vec3(24.0)); c /= 1.0 + max(c.r, max(c.g, c.b)) * 0.15; } return c; }
      void main(){ vec3 c = t(vec2(0.0)) * 4.0 + t(vec2(-1.0)) + t(vec2(1.0)) + t(vec2(-1.0, 1.0)) + t(vec2(1.0, -1.0)); gl_FragColor = vec4(c / 8.0, 1.0); }`, { tA: tex(), uR: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.upM = pass(`varying vec2 vUv; uniform sampler2D tA, tB; uniform vec2 uR; uniform float uK;
      void main(){ vec3 s = vec3(0.0); s += texture2D(tA, vUv + vec2(-2.0, 0.0) * uR).rgb + texture2D(tA, vUv + vec2(2.0, 0.0) * uR).rgb + texture2D(tA, vUv + vec2(0.0, 2.0) * uR).rgb + texture2D(tA, vUv + vec2(0.0, -2.0) * uR).rgb;
        s += 2.0 * (texture2D(tA, vUv + uR).rgb + texture2D(tA, vUv - uR).rgb + texture2D(tA, vUv + vec2(-1.0, 1.0) * uR).rgb + texture2D(tA, vUv + vec2(1.0, -1.0) * uR).rgb);
        gl_FragColor = vec4(mix(max(texture2D(tB, vUv).rgb - uK, 0.0), s / 12.0, 0.62), 1.0); }`, { tA: tex(), tB: tex(), uR: { value: new THREE.Vector2() }, uK: { value: 0.0 } });
    this.outM = pass(`varying vec2 vUv; uniform sampler2D tS, tAO, tB, tL0, tL1; uniform float uAO, uBloom, uDof, uVig, uShock, uFlashA, uSat, uExp, uHurt, uTime, uFocusY; uniform vec3 uFlash, uLift, uGain; uniform vec2 uR;
      vec3 tm(vec3 x){ // filmic curve that keeps hues punchy
        x *= uExp * 0.62; float pk = max(x.r, max(x.g, x.b)); vec3 y = (x * (2.35 * x + 0.06)) / (x * (2.15 * x + 0.62) + 0.13);
        float pc = (pk * (2.35 * pk + 0.06)) / (pk * (2.15 * pk + 0.62) + 0.13); vec3 h = x / max(pk, 1e-4) * pc; h = mix(h, vec3(pc), smoothstep(1.2, 9.0, pk) * 0.85);
        return clamp(mix(y, h, 0.55), 0.0, 1.0); }
      vec3 smp(vec2 uv){ vec3 c = texture2D(tS, uv).rgb; if (uAO > 0.5) { float a = texture2D(tAO, uv).r; c *= mix(vec3(0.34, 0.27, 0.42), vec3(1.0), a); } return c; }
      void main(){
        vec2 uv = vUv, d = uv - 0.5; float r2 = dot(d, d);
        uv -= d * uShock * r2 * 0.5;
        vec3 c;
        if (uShock > 0.01) { vec2 o = d * uShock * 0.02; c = vec3(smp(uv - o).r, smp(uv).g, smp(uv + o).b); } else c = smp(uv);
        float y = abs(uv.y - uFocusY); float k = smoothstep(0.22, 0.62, y) * uDof;
        c = mix(c, mix(texture2D(tL0, uv).rgb, texture2D(tL1, uv).rgb, k), min(1.0, k * 1.6));
        c += texture2D(tB, uv).rgb * uBloom * 0.6;
        c += uFlash * uFlashA;
        c = tm(c);
        c = pow(c, vec3(1.0 / 2.2));
        c = c * uGain + uLift * (1.0 - c);
        float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, uSat);
        c = mix(c, smoothstep(0.0, 1.0, c), 0.45);
        float v = smoothstep(0.25, 0.85, r2 * 1.5); c *= 1.0 - v * 0.3 * uVig;
        c = mix(c, vec3(0.85, 0.05, 0.08), smoothstep(0.12, 0.6, r2) * uHurt);
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
        gl_FragColor = vec4(c, 1.0);
      }`, { tS: tex(), tAO: tex(), tB: tex(), tL0: tex(), tL1: tex(), uAO: { value: 0 }, uBloom: { value: 0.5 }, uDof: { value: 1 }, uVig: { value: 1 }, uShock: { value: 0 }, uFlashA: { value: 0 }, uSat: { value: 1 }, uExp: { value: 1 }, uHurt: { value: 0 }, uTime: { value: 0 }, uFocusY: { value: 0.5 }, uFlash: { value: new THREE.Color() }, uLift: { value: new THREE.Color() }, uGain: { value: new THREE.Color() }, uR: { value: new THREE.Vector2() } });
    this.setQuality('high');
  }
  setQuality(name) { this.qName = name; this.q = QUALITY[name] || QUALITY.high; this.sizeKey = ''; this.onQuality?.(this.q); }
  resize() {
    const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), dpr = Math.min(devicePixelRatio || 1, 2) * (this.scale || 1);
    const pr = Math.min(this.q.px, dpr) * (this.q.px < 1 ? 1 : 1), key = `${w}x${h}x${pr}x${this.qName}`;
    if (key === this.sizeKey) return false;
    this.sizeKey = key; this.r.setPixelRatio(pr); this.r.setSize(w, h, false);
    const W = Math.floor(w * pr), H = Math.floor(h * pr); this.W = W; this.H = H;
    for (const t of this.rts || []) t.dispose();
    this.rts = [];
    const rt = (a, b, o = {}) => { const t = new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o }); this.rts.push(t); return t; };
    this.scene = rt(W, H, { depthBuffer: true, samples: this.q.msaa, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    this.ao1 = rt(W / 2, H / 2, { type: THREE.UnsignedByteType }); this.ao2 = rt(W / 2, H / 2, { type: THREE.UnsignedByteType });
    this.down = []; this.up = [];
    for (let i = 0, a = W / 2, b = H / 2; i < this.q.mips; i++, a /= 2, b /= 2) { this.down.push(rt(a, b)); this.up.push(rt(a, b)); }
    return true;
  }
  blit(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.fsScene, this.fsCam); }
  render(scene, cam, focusDist) {
    const { r, fx } = this; r.info.reset();
    r.setRenderTarget(this.scene); r.render(scene, cam);
    r.shadowMap.autoUpdate = false;
    if (this.q.ao) {
      const u = this.aoM.uniforms; u.tD.value = this.scene.depthTexture; u.uPI.value.copy(cam.projectionMatrixInverse); u.uP.value.copy(cam.projectionMatrix);
      u.uR.value.set(1 / this.W, 1 / this.H); u.uRad.value = clamp(focusDist * 0.045, 0.5, 2.6);
      this.blit(this.aoM, this.ao1); this.blurM.uniforms.tA.value = this.ao1.texture; this.blurM.uniforms.uR.value.set(2 / this.W, 2 / this.H); this.blit(this.blurM, this.ao2);
    }
    let src = this.scene;
    this.down.forEach((t, i) => { const u = this.downM.uniforms; u.tA.value = src.texture; u.uR.value.set(1 / src.width, 1 / src.height); u.uFirst.value = i === 0 ? 1 : 0; this.blit(this.downM, t); src = t; });
    let low = this.down[this.down.length - 1];
    for (let i = this.down.length - 2; i >= 0; i--) { const u = this.upM.uniforms; u.tA.value = low.texture; u.tB.value = this.down[i].texture; u.uR.value.set(1 / low.width, 1 / low.height); u.uK.value = 1.1; this.blit(this.upM, this.up[i]); low = this.up[i]; }
    const u = this.outM.uniforms; u.tS.value = this.scene.texture; u.tAO.value = this.ao2.texture; u.uAO.value = this.q.ao ? 1 : 0; u.tB.value = low.texture; u.tL0.value = this.down[0].texture; u.tL1.value = this.down[1].texture;
    u.uDof.value = fx.dof; u.uVig.value = fx.vig; u.uShock.value = fx.shock; u.uFlashA.value = fx.flashA; u.uFlash.value.copy(fx.flash); u.uSat.value = fx.sat * (this.grade.sat || 1.12); u.uHurt.value = fx.hurt;
    u.uExp.value = this.grade.exposure; u.uLift.value.copy(this.grade.lift); u.uGain.value.copy(this.grade.gain); u.uBloom.value = this.grade.bloom ?? 0.6;
    this.blit(this.outM, null);
    r.shadowMap.autoUpdate = true;
  }
}
