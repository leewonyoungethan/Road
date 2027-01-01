// The hero: a cute cloud head riding a real swirling funnel.
import * as THREE from 'three';
import { NOISE, U } from './shared.js';
import { GB } from '../world/geo.js';
import { damp, clamp, TAU, angDiff, lerp } from '../core/util.js';

const BEND = `uniform vec2 uBend; uniform float uR,uH,uTime,uWob; uniform vec3 uPos;
 vec2 off(float h){ return uBend*pow(h,1.45)+uR*uWob*h*vec2(sin(h*4.6-uTime*3.1),cos(h*3.9-uTime*2.5)); }
 float prof(float h){ return uR*(.36+.42*h+.85*h*h+.6*exp(-h*13.)); }`;
export class StormView {
  constructor(scene) {
    this.g = new THREE.Group(); scene.add(this.g); this.bend = new THREE.Vector2(); this.face = 0; this.mood = 'calm'; this.moodT = 0; this.blink = 3.4; this.sq = 0; this.sqv = 0;
    this.u = { uBend: { value: this.bend }, uR: { value: 1 }, uH: { value: 5 }, uTime: U.uTime, uWob: { value: 0.3 }, uPos: { value: new THREE.Vector3() }, cA: { value: new THREE.Color(1, 1, 1) }, cB: { value: new THREE.Color(0.5, 0.65, 0.9) }, cE: { value: new THREE.Color(0, 0, 0) }, uSunDir: U.uSunDir, uOp: { value: 1 } };
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 56, 40, true); cyl.translate(0, 0.5, 0);
    this.layers = [[1, 1, 0, 0.52], [0.84, 1.5, 3, 0.6], [0.62, 2.1, 7, 0.72], [0.4, 2.9, 11, 0.9]].map(([s, sp, se, a], i) => {
      const m = new THREE.Mesh(cyl, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: i === 0 ? THREE.FrontSide : THREE.DoubleSide, uniforms: { ...this.u, k: { value: new THREE.Vector4(s, sp, se, a) } },
        vertexShader: `${BEND} uniform vec4 k; varying vec3 n,w; varying float h,an; void main(){ h=position.y; float r=prof(h)*k.x; an=atan(position.z,position.x); float lump=1.+.07*sin(an*3.+h*14.-uTime*k.y*7.)+.05*sin(an*5.-h*23.+uTime*5.); vec2 o=off(h); vec3 p=vec3(position.x*r*lump+o.x,h*uH,position.z*r*lump+o.y)+uPos; w=p; n=normalize(vec3(position.x,-.35*h,position.z)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        fragmentShader: `varying vec3 n,w; varying float h,an; uniform vec4 k; uniform float uTime,uOp; uniform vec3 cA,cB,cE,uSunDir; ${NOISE}
        float pn(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float x0=mod(i.x,per),x1=mod(i.x+1.,per); return mix(mix(h21(vec2(x0,i.y)),h21(vec2(x1,i.y)),f.x),mix(h21(vec2(x0,i.y+1.)),h21(vec2(x1,i.y+1.)),f.x),f.y); }
        void main(){ float u=an/6.28318+.5; float tw=u+h*1.15-uTime*k.y*.62; float s=pn(vec2(tw*9.,h*15.+k.z),9.)*.6+pn(vec2(tw*22.,h*34.-k.z),22.)*.4; float st=smoothstep(.34,.72,s);
        vec3 V=normalize(cameraPosition-w); float f=abs(dot(n,V)); float l=dot(n,uSunDir)*.5+.5; vec3 c=mix(cB,cA,clamp(l*.65+st*.55-.08,0.,1.)); c+=cE*(.35+st*1.3); c=mix(c,cA*1.12,smoothstep(.72,.92,s)*.7);
        float a=k.w*(.22+.78*st)*smoothstep(.06,.5,f)*smoothstep(0.,.05,h)*smoothstep(1.,.86,h)*uOp; gl_FragColor=vec4(c,a); }` }));
      m.frustumCulled = false; m.renderOrder = 13 - i; this.g.add(m); return m; });
    // cartoon wind ribbons
    const rn = 12, sg = 26, p = [], ix = []; for (let r = 0; r < rn; r++) for (let i = 0; i <= sg; i++) for (const s of [-1, 1]) { p.push(r, i / sg, s); if (i < sg && s < 0) { const v = r * (sg + 1) * 2 + i * 2; ix.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); rg.setIndex(ix);
    this.rib = new THREE.Mesh(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `${BEND} varying float a; varying float sd; void main(){ float r=position.x,t=position.y; float sd0=fract(sin(r*91.7)*437.5); float cyc=fract(uTime*(.35+.25*sd0)+sd0*7.); float h=clamp(.04+sd0*.35+cyc*.5+t*.09,0.,1.); float an=r*2.4+uTime*(5.5+sd0*2.)+t*2.3; float R=prof(h)*(1.2+.35*sd0)+uR*.18; vec2 o=off(h); float w=uR*.055*sin(t*3.1416); vec3 p=vec3(cos(an)*R+o.x,h*uH+position.z*w,sin(an)*R+o.y)+uPos; a=sin(cyc*3.1416)*sin(t*3.1416); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: 'varying float a; uniform vec3 cA,cE; uniform float uOp; void main(){ gl_FragColor=vec4(cA*1.15+cE*1.5,a*.8*uOp); }' }));
    this.rib.frustumCulled = false; this.rib.renderOrder = 15; this.g.add(this.rib);
    // head
    this.head = new THREE.Group(); this.g.add(this.head); this.puffs = []; this.headU = { cA: this.u.cA, cB: this.u.cB, cE: this.u.cE, uSunDir: U.uSunDir, uTime: U.uTime, uHit: { value: 0 }, uDark: { value: 0 } };
    this.hm = new THREE.ShaderMaterial({ uniforms: this.headU, vertexShader: 'varying vec3 n,w,o; uniform float uTime; void main(){ vec4 c=modelMatrix*vec4(0.,0.,0.,1.); vec3 p=position*(1.+.035*sin(uTime*3.+position.x*5.+c.x)+.03*sin(uTime*2.3+position.y*7.)); vec4 q=modelMatrix*vec4(p,1.); w=q.xyz; n=normalize(mat3(modelMatrix)*normal); o=q.xyz-c.xyz; gl_Position=projectionMatrix*viewMatrix*q; }', fragmentShader: `varying vec3 n,w,o; uniform vec3 cA,cB,cE,uSunDir; uniform float uHit,uDark,uTime; ${NOISE} void main(){ vec3 N=normalize(n); float l=dot(N,uSunDir)*.5+.5; float t=smoothstep(.2,.95,l*.78+N.y*.22+.03); vec3 c=mix(cB*.8,cA*.86,t); c*=mix(1.,.62,uDark*(1.-t)); vec3 v=normalize(cameraPosition-w); float f=pow(1.-max(dot(N,v),0.),2.6); c+=cA*f*.28+cE*(f*.9+.12); c=mix(c,vec3(2.2,1.,1.),uHit); gl_FragColor=vec4(c,1.); }` });
    const sph = new THREE.IcosahedronGeometry(1, 4), add = (x, y, z, r, sy = 0.92) => { const m = new THREE.Mesh(sph, this.hm); m.position.set(x, y, z); m.scale.set(r, r * sy, r); m.castShadow = true; m.userData = { x, y, z, r, sy }; this.head.add(m); this.puffs.push(m); return m; };
    add(0, 0, 0, 1, 0.95); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.39; if (Math.abs(angDiff(a, Math.PI / 2)) < 0.95) continue; add(Math.cos(a) * 0.93, -0.28 + 0.07 * (i % 2), Math.sin(a) * 0.86, 0.52 + 0.08 * (i % 3), 0.85); }
    add(0.45, 0.7, -0.2, 0.55); add(-0.42, 0.78, -0.25, 0.6); add(0.03, 1.02, -0.3, 0.5); add(0.98, 0.22, 0.05, 0.42); add(-1.0, 0.18, 0.05, 0.44);
    this.tuft = add(0.12, 1.45, -0.22, 0.24);
    // face
    const F = this.faceG = new THREE.Group(); this.head.add(F); const bm = (c, e = 0) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1 + e) }); const blk = bm(0x1c1830), wht = bm(0xffffff, 0.4), pnk = new THREE.MeshBasicMaterial({ color: 0xff8fa8, transparent: true, opacity: 0.75, depthWrite: false }), red = bm(0xc8324a), tng = bm(0xff7f8f);
    const sm = new THREE.IcosahedronGeometry(1, 3), mk = (geo, m, x, y, z, sx, sy, sz, par = F) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); par.add(o); return o; };
    this.eyes = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.36, 0.17, 0.9); e.rotation.y = s * 0.34; F.add(e); mk(sm, blk, 0, 0, 0, 0.135, 0.205, 0.07, e); mk(sm, wht, 0.04, 0.085, 0.055, 0.052, 0.062, 0.03, e); mk(sm, wht, -0.045, -0.085, 0.055, 0.026, 0.03, 0.02, e); return e; });
    const arc = new THREE.TorusGeometry(0.13, 0.036, 8, 18, Math.PI); this.happy = [-1, 1].map((s) => { const m = mk(arc, blk, s * 0.37, 0.14, 0.93, 1, 1, 1); m.rotation.y = s * 0.34; return m; });
    this.hurtE = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.37, 0.18, 0.95); g.rotation.y = s * 0.34; F.add(g); const bx = new THREE.CapsuleGeometry(0.033, 0.17, 4, 8); for (const q of [-1, 1]) { const m = new THREE.Mesh(bx, blk); m.rotation.z = q * 1.1 ; m.position.y = q * 0.055 ; if (s > 0) m.rotation.z *= -1; g.add(m); } return g; });
    this.brows = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.24, 4, 8), blk); m.position.set(s * 0.36, 0.44, 0.9); m.rotation.set(-0.25, s * 0.3, 1.57 + s * 0.42); F.add(m); return m; });
    for (const s of [-1, 1]) { const c = mk(sm, pnk, s * 0.62, -0.08, 0.8, 0.13, 0.075, 0.05); c.rotation.y = s * 0.7; c.renderOrder = 1; }
    this.smile = mk(new THREE.TorusGeometry(0.1, 0.028, 8, 16, Math.PI), blk, 0, -0.06, 1.0, 1, 1, 1); this.smile.rotation.z = Math.PI; this.mouth = new THREE.Group(); this.mouth.position.set(0, -0.13, 0.965); F.add(this.mouth); mk(sm, blk, 0, 0, 0, 0.16, 0.16, 0.05, this.mouth); mk(sm, red, 0, -0.015, 0.02, 0.13, 0.13, 0.045, this.mouth); mk(sm, tng, 0, -0.075, 0.045, 0.085, 0.06, 0.03, this.mouth);
    const cb = new GB(); cb.cyl(0.52, 0.46, 0.2, 14, 0xffc72e, { top: 0xffe27a, soft: 1, open: true }); cb.cyl(0.46, 0.44, 0.18, 14, 0x9a2a4a, {}); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; cb.cone(0.13, 0.32, 4, 0xffd23e, { x: Math.sin(a) * 0.48, z: Math.cos(a) * 0.48, y: 0.17, top: 0xfff0a0 }); cb.ball(0.055, i % 2 ? 0x4de0ff : 0xff4f7e, { x: Math.sin(a) * 0.5, z: Math.cos(a) * 0.5, y: 0.1, detail: 1, glow: 0.6 }); }
    this.crown = new THREE.Mesh(cb.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.2, emissive: 0x553300, side: THREE.DoubleSide })); this.crown.position.set(0, 1.32, -0.2); this.crown.castShadow = true; this.head.add(this.crown); this.crownS = 0;
  }
  setSkin(a, b) { this.u.cA.value.set(a); this.u.cB.value.set(b); }
  punch(v) { this.sqv += v; }
  setMood(m, t = 0.5) { this.mood = m; this.moodT = t; }
  height(R) { return 2.3 + R * 3.1; }
  update(dt, s) { // s: x,y,z,R,vx,vz,element rgb,camYaw,tier,hit,eat,fury
    const R = s.R, H = this.height(R) * (s.squash || 1), t = U.uTime.value; const lag = 0.11 + R * 0.006; this.bend.x = damp(this.bend.x, -s.vx * lag, 5, dt); this.bend.y = damp(this.bend.y, -s.vz * lag, 5, dt);
    const u = this.u; u.uR.value = R; u.uH.value = H; u.uPos.value.set(s.x, s.y, s.z); u.uWob.value = 0.22 + (s.fury ? 0.15 : 0); u.cE.value.setRGB(...(s.el || [0, 0, 0])); this.headU.uHit.value = damp(this.headU.uHit.value, s.hit ? 0.7 : 0, 14, dt); this.headU.uDark.value = clamp(s.tier / 5) * 0.55 + (s.fury ? 0.5 : 0);
    const wob = R * u.uWob.value; const ox = this.bend.x + wob * Math.sin(4.6 - t * 3.1), oz = this.bend.y + wob * Math.cos(3.9 - t * 2.5); this.sqv += (-this.sq * 190 - this.sqv * 13) * dt; this.sq = clamp(this.sq + this.sqv * dt, -0.4, 0.5); const hs = R * 0.98 + 0.42; this.hx = s.x + ox; this.hy = s.y + H * 0.96 + hs * 0.35; this.hz = s.z + oz; this.hs = hs;
    this.head.position.set(this.hx, this.hy + Math.sin(t * 2.2) * hs * 0.05, this.hz); const q = this.sq; this.head.scale.set(hs * (1 + q * 0.6), hs * (1 - q), hs * (1 + q * 0.6));
    const sp = Math.hypot(s.vx, s.vz); let want = s.camYaw; if (sp > 1) want += clamp(angDiff(s.camYaw, Math.atan2(s.vx, s.vz)), -0.75, 0.75); this.face += angDiff(this.face, want) * (1 - Math.exp(-9 * dt)); this.head.rotation.set(0, this.face, 0); const roll = angDiff(s.camYaw, Math.atan2(s.vx, s.vz)); this.head.rotateZ(-Math.sin(roll) * Math.min(0.2, sp * 0.012)); this.head.rotateX(-0.5);
    this.puffs.forEach((p, i) => { const d = p.userData; p.position.set(d.x + 0.03 * Math.sin(t * 2 + i), d.y + 0.035 * Math.sin(t * 2.6 + i * 2), d.z); }); this.tuft.position.x = 0.12 + 0.12 * Math.sin(t * 3) - this.sqv * 0.01;
    this.moodT -= dt; if (this.moodT <= 0) this.mood = s.fury ? 'angry' : 'calm'; this.blink -= dt; if (this.blink < -0.13) this.blink = 1.5 + Math.random() * 3.5; const m = this.mood, open = this.blink < 0 ? 0.1 : 1, n = m === 'calm' || m === 'angry' || m === 'eat'; for (const e of this.eyes) { e.visible = n; e.scale.y = damp(e.scale.y, open * (m === 'angry' ? 0.8 : 1), 30, dt); } this.happy.forEach((o) => (o.visible = m === 'happy')); this.hurtE.forEach((o) => (o.visible = m === 'hurt')); this.brows.forEach((o) => (o.visible = m === 'angry')); const op = m === 'eat' || m === 'happy' || m === 'angry' ? 1 : m === 'hurt' ? 0.6 : 0; this.mouthO = damp(this.mouthO || 0, op, 16, dt); this.mouth.visible = this.mouthO > 0.12; this.smile.visible = !this.mouth.visible; this.mouth.scale.set(0.75 + this.mouthO * 0.5, this.mouthO * (1 + 0.22 * Math.sin(t * 19)), 1);
    this.crownS = damp(this.crownS, s.tier >= 5 || s.crown ? 1 : 0, 5, dt); this.crown.visible = this.crownS > 0.02; this.crown.scale.setScalar(this.crownS * 0.95);
  }
  dispose(scene) { scene.remove(this.g); }
}
