// The island: ground, sea, grass, flowers, trees. All of it reads the bloom map.
import * as THREE from 'three';
import { U, patch, Kit, toon, outline } from './gfx.js';
import { layout } from './layout.js';
import { PALETTES } from './palette.js';
const { sin, cos, PI, max, min, hypot } = Math;
const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function leafTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), R = rng(5);
  for (let i = 0; i < 46; i++) { const a = R() * 7, r = Math.sqrt(R()) * 46, x = 64 + cos(a) * r, y = 64 + sin(a) * r, l = 200 + ((i / 46) * 55) | 0; g.save(); g.translate(x, y); g.rotate(R() * 7); g.fillStyle = `rgb(${l},${l},${l})`; g.beginPath(); g.ellipse(0, 0, 13, 8, 0, 0, 7); g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// A cloud of leaf cards whose normals all point away from the middle: reads as one soft, fluffy volume.
function canopyGeo(blobs, per, size, seed) {
  const R = rng(seed), pos = [], nor = [], uv = [], sh = [], q = new THREE.Quaternion(), v = new THREE.Vector3(), d = new THREE.Vector3();
  let lo = 1e9, hi = -1e9; for (const b of blobs) { lo = min(lo, b[1] - b[3]); hi = max(hi, b[1] + b[3]); }
  for (const [bx, by, bz, br] of blobs) for (let i = 0; i < per; i++) {
    const y = 1 - (2 * (i + 0.5)) / per, a = i * 2.39996 + R() * 0.5, h = Math.sqrt(1 - y * y); d.set(cos(a) * h, y, sin(a) * h); if (y < -0.75) continue;
    q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * 1.1, (R() - 0.5) * 1.1, R() * 6)));
    const s = size * (0.8 + R() * 0.45), c = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const [x, z] of c) { v.set(x * s, z * s, 0).applyQuaternion(q); const X = bx + d.x * br * 0.86 + v.x, Y = by + d.y * br * 0.86 + v.y, Z = bz + d.z * br * 0.86 + v.z; pos.push(X, Y, Z); nor.push(d.x, d.y * 0.9 + 0.25, d.z); uv.push(x * 0.5 + 0.5, z * 0.5 + 0.5); sh.push((Y - lo) / (hi - lo)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aY', new THREE.Float32BufferAttribute(sh, 1)); return g;
}
const rawNormal = (m) => { const k = m.onBeforeCompile; m.onBeforeCompile = (s) => { k(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); }; return m; };

export class Land {
  constructor(scene, q = 2) {
    this.group = new THREE.Group(); scene.add(this.group); this.leaf = leafTexture(); this.uLeaf = { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] };
    // ground
    const gg = new THREE.RingGeometry(0.01, 66, 96, 40); gg.rotateX(-PI / 2);
    const gm = patch(new THREE.MeshLambertMaterial({ color: '#fff' }), {
      vhead: 'varying vec3 vW;', vert: 'float sh=shore(transformed.xz); transformed.y-=1.5*smoothstep(-2.2,5.,sh); vW=transformed;', head: '',
      color: `vec2 p=vW.xz; vec2 B=bl(p); float v=smoothstep(.15,.75,B.r); vec3 c=landCol(p,v);
        float cr=abs(vn(p*.9+vn(p*2.)*.6)-.5); c*=mix(mix(.72,1.,smoothstep(.0,.05,cr)),1.,v); c*=mix(.94+.12*h1(floor(p*9.)),1.,v);
        vec3 fc=drift(p,.5); float fl=smoothstep(.5,.7,fbm(p*.13+uSeed+9.)); c=mix(c,fc,fl*v*.22);
        float s=shore(p)+vn(p*.5)*1.6; c=mix(c,mix(uSand*vec3(.72,.68,.78),uSand,max(v,uAll)),smoothstep(-3.2,-2.2,s));
        diffuseColor.rgb=c*cloud(p);`,
      emissive: 'totalEmissiveRadiance+=vec3(1.3,.95,.35)*smoothstep(.02,.5,B.g)*B.r*(1.-B.r)*3.2;',
    });
    { const k = gm.onBeforeCompile; gm.onBeforeCompile = (s) => { k(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;'); }; }
    const ground = new THREE.Mesh(gg, gm); ground.receiveShadow = true; this.group.add(ground);
    // sea
    const wg = new THREE.PlaneGeometry(420, 420); wg.rotateX(-PI / 2); const water = new THREE.Mesh(wg, new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 w; void main(){ w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `${GL_} varying vec3 w; void main(){ vec2 p=w.xz; float s=shore(p); vec2 q=p+vec2(vn(p*.3+uT*.25),vn(p*.3-uT*.2+9.))*1.6; float n=vn(q*.55+uT*.1); vec3 deep=mix(uWater[1],uWater[0],smoothstep(16.,1.,s)); vec3 dead=vec3(.24,.22,.32)+.1*smoothstep(12.,0.,s); vec3 c=mix(dead,deep,.35+.65*uAll);
        float cau=smoothstep(.06,.0,abs(vn(q*.8)-.5))*smoothstep(22.,0.,s); c+=uWater[2]*cau*.28;
        float f=sin(s*1.7-uT*1.1+n*3.); float foam=smoothstep(.72,.95,f)*smoothstep(8.,1.5,s)+smoothstep(1.9+n,1.1+n,s); c=mix(c,uWater[2],clamp(foam,0.,1.)*.85); c+=step(.985,h1(floor(p*2.+uT*.6)))*.25*uAll; gl_FragColor=vec4(c,1.); }` })); water.position.y = -0.42; this.group.add(water); wg.translate(0, 0, 0);
    water.material.vertexShader = 'varying vec3 w; void main(){ w=position; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }';
    // grass
    const blade = new THREE.InstancedBufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -0.72, 0.5, 0, 0.72, 0.5, 0, 0, 1, 0], 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(5).fill([0, 1, 0]).flat(), 3)); blade.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
    const N = [12000, 26000, 44000][q], R = rng(3), off = new Float32Array(N * 4); for (let i = 0; i < N; i++) off.set([R(), R(), R(), R()], i * 4); blade.setAttribute('aO', new THREE.InstancedBufferAttribute(off, 4)); blade.instanceCount = N;
    const tile = 'vec2 T=vec2(54.,42.); vec2 w=aO.xy*T; w=uFocus+mod(w-uFocus+T*.5,T)-T*.5;';
    const grm = rawNormal(patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
      head: 'varying vec3 vG;', vhead: 'attribute vec4 aO;',
      vert: `${tile} vec2 B=bl(w); float v=smoothstep(.1,.8,B.r),y=position.y; float sh=shore(w); float keep=step(sh,-2.6-aO.z*.8)*step(aO.w,mix(.35,1.,v));
        float pop=sin(clamp(B.r,0.,1.)*3.1416)*step(.01,B.g); float h=mix(.16+.14*aO.z,.38+.42*aO.z*aO.z+.16*vn(w*.3),v)*(1.+pop*.9)*keep; float ang=aO.w*6.28; float wd=mix(.045,.085,v)*keep;
        vec3 o=vec3(cos(ang)*position.x*wd,y*h,sin(ang)*position.x*wd*.6); float gust=sin(uT*1.9+w.x*.33+w.y*.21)*.5+vn(w*.25+uT*.7); vec2 lean=(vec2(cos(ang*3.),sin(ang*3.))*.2+vec2(.28,.1)*gust*uWind)*h;
        vec2 dp=w-uP.xz; float pl=length(dp); lean+=dp/max(pl,.01)*smoothstep(1.3,.2,pl)*h*1.1; o.y*=1.-smoothstep(1.,.15,pl)*.45; o.xz+=lean*y*y; transformed=vec3(w.x+o.x,o.y,w.y+o.z);
        vec3 c=landCol(w,v); vec3 tip=mix(c*1.12,mix(c*1.25,uTip,.34+.3*aO.z),v); float fl=smoothstep(.5,.7,fbm(w*.13+uSeed+9.)); tip=mix(tip,drift(w,aO.z),fl*v*.0); vG=mix(c*.82,tip,y)*cloud(w)*(1.+pop*1.6*y);`,
      color: 'diffuseColor.rgb=vG;',
    })); this.grass = new THREE.Mesh(blade, grm); this.grass.frustumCulled = false; this.grass.receiveShadow = true; this.group.add(this.grass);
    // flowers
    const fg = new THREE.InstancedBufferGeometry(), fp = [], fc = [], fi = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * PI, b = fp.length / 3; for (const [r, d, y] of [[0.12, 0, 0.04], [0.62, -0.42, 0.12], [1, 0, 0.2], [0.62, 0.42, 0.12]]) { fp.push(cos(a + d) * r, y, sin(a + d) * r); fc.push(r > 0.9 ? 1 : 0.86); } fi.push(b, b + 1, b + 2, b, b + 2, b + 3); } const cb = fp.length / 3; for (let i = 0; i < 6; i++) { fp.push(cos(i * 1.047) * 0.26, 0.12, sin(i * 1.047) * 0.26); fc.push(-1); } fp.push(0, 0.24, 0); fc.push(-1); for (let i = 0; i < 6; i++) fi.push(cb + 6, cb + ((i + 1) % 6), cb + i);
    fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(fp.length / 3).fill([0, 1, 0]).flat(), 3)); fg.setAttribute('aK', new THREE.Float32BufferAttribute(fc, 1)); fg.setIndex(fi); const M = [2200, 4600, 7600][q], fo = new Float32Array(M * 4); for (let i = 0; i < M; i++) fo.set([R(), R(), R(), R()], i * 4); fg.setAttribute('aO', new THREE.InstancedBufferAttribute(fo, 4)); fg.instanceCount = M;
    this.flowers = new THREE.Mesh(fg, rawNormal(patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
      head: 'varying vec3 vG;', vhead: 'attribute vec4 aO; attribute float aK;',
      vert: `${tile} vec2 B=bl(w); float cl=smoothstep(.42,.66,fbm(w*.13+uSeed+9.)); float v=smoothstep(.45+.3*aO.z,.95,B.r); float on=step(aO.w,.1+.9*cl)*step(shore(w),-3.6); float s=(.15+.13*aO.z)*on*v*(1.+sin(v*3.14)*.8);
        float a=aO.z*40.; vec3 o=position; o=vec3(o.x*cos(a)-o.z*sin(a),o.y,o.x*sin(a)+o.z*cos(a)); float ti=.55+.35*aO.w; o=vec3(o.x,o.y*cos(ti)-o.z*sin(ti)*.9,o.y*sin(ti)+o.z*cos(ti)); float gust=sin(uT*1.9+w.x*.33+w.y*.21)*.5+vn(w*.25+uT*.7); float pl=length(w-uP.xz); float H=(.36+.34*aO.z)*v*(1.-.6*smoothstep(1.,.2,pl));
        transformed=vec3(w.x+gust*.16,H,w.y+gust*.05)+o*s; vec3 c=drift(w,aO.z); vG=aK<0.?vec3(1.,.72,.12):c*aK; vG*=cloud(w)*1.08;`, color: 'diffuseColor.rgb=vG;', emissive: 'totalEmissiveRadiance+=vG*.16;',
    }))); this.flowers.frustumCulled = false; this.flowers.receiveShadow = true; this.group.add(this.flowers);
    this.props = new THREE.Group(); this.group.add(this.props);
    this.canopy = [canopyGeo([[0, 3.5, 0, 1.5], [1.2, 3, 0.3, 1.05], [-1.1, 3.1, -0.4, 1.1], [0.2, 2.9, 1.1, 1], [0, 4.5, -0.2, 0.95]], 46, 0.62, 1), canopyGeo([[0, 0.5, 0, 0.72], [0.55, 0.38, 0.2, 0.5], [-0.5, 0.4, -0.1, 0.55]], 30, 0.4, 2)];
  }
  stage(pal, seed) {
    const P = PALETTES[pal % PALETTES.length]; this.pal = P; const L = (this.lay = layout(seed)); U.uSeed.value = L.s; P.dead.forEach((c, i) => U.uDead.value[i].set(c)); P.grass.forEach((c, i) => U.uGrass.value[i].set(c)); U.uTip.value.set(P.tip); P.flowers.forEach((c, i) => U.uFl.value[i].set(c)); U.uSand.value.set(P.sand); P.water.forEach((c, i) => U.uWater.value[i].set(c)); P.leaf.forEach((c, i) => this.uLeaf.value[i].set(c));
    this.props.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.userData.own) o.geometry.dispose(); }); this.props.clear();
    const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s3 = new THREE.Vector3();
    const inst = (g, mat, list, line, fy = 0, sc = 1, own = true) => {
      const fx = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4); g.setAttribute('aFx', fx); const out = [];
      for (const m of line ? [mat, line] : [mat]) { const o = new THREE.InstancedMesh(g, m, list.length); o.userData.own = own; list.forEach((t, i) => o.setMatrixAt(i, M4.compose(v.set(t.x, fy, t.z), q.setFromAxisAngle(up, t.rot || 0), s3.setScalar((t.k || 1) * sc)))); o.castShadow = m === mat; o.receiveShadow = m === mat; o.frustumCulled = false; this.props.add(o); out.push(o); } return { fx, out };
    };
    const T = (this._t ||= toon(true)), OL = (this._o ||= outline(true, 0.05));
    const tk = new Kit(); const bk = P.bark; tk.tube(bk, [[0, -0.2, 0], [0.1, 1, 0.05], [-0.05, 2.2, 0], [0.1, 3.4, 0]], 0.3, { c2: '#a98a86' }); for (const [a, y, l, r] of [[0.4, 1.6, 1.5, 0.15], [2.4, 1.9, 1.4, 0.15], [4.4, 2.2, 1.3, 0.13], [5.5, 2.7, 1, 0.1], [1.5, 2.9, 0.9, 0.09]]) tk.tube(bk, [[0, y, 0], [cos(a) * l * 0.5, y + 0.35 * l, sin(a) * l * 0.5], [cos(a) * l, y + 1.0 * l, sin(a) * l]], r, { c2: '#a98a86' }); tk.cone(bk, 0.55, 0.5, { p: [0, 0.1, 0] });
    inst(tk.build(), T, L.trees, OL);
    const rk = new Kit(); const ro = (r, p, s) => { const g = new THREE.IcosahedronGeometry(r, 3), a = g.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const n = 1 + 0.16 * sin(v.x * 4 + s) * cos(v.z * 3 + s) + 0.1 * sin(v.y * 5 + s); v.multiplyScalar(n); v.y *= 0.72; a.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); rk.add(g, '#6b6080', { p, c2: '#a89db6' }); }; ro(0.85, [0, 0.25, 0], 1); ro(0.45, [0.85, 0.12, 0.35], 3); ro(0.3, [-0.6, 0.1, 0.75], 5); inst(rk.build(), T, L.rocks, OL);
    const life = (this.life = {}); const can = (g0, list, key, sc, yy) => {
      const g = g0.clone(), a = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2); list.forEach((t, i) => (a.array[i * 2 + 1] = t.h)); g.setAttribute('aL', a);
      const vert = 'float L=aL.x; transformed=vec3(position.x*L,position.y*(.4+.6*L),position.z*L)*step(.01,L); float gw=sin(uT*1.6+position.x*1.5+position.y*2.+aL.y*9.)*.045; transformed.xz+=gw*position.y*.5; vY=aY; vH=aL.y; vW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;', vhead = 'attribute vec2 aL; attribute float aY; varying vec3 vW; varying float vY,vH;';
      const mat = (this['_c' + key] ||= (() => { const m = rawNormal(patch(new THREE.MeshLambertMaterial({ map: this.leaf, alphaTest: 0.5, side: THREE.DoubleSide }), { vhead, vert, color: `vec3 a=mix(uLeaf[2],uLeaf[0],smoothstep(.05,.5,vY)); a=mix(a,uLeaf[1],smoothstep(.5,1.,vY)); a=mix(a,mix(uLeaf[vH>.66?1:0],uLeaf[2],vH),.28); diffuseColor.rgb*=a*cloud(vW.xz); vec2 dd=vW.xz-uP.xz; float cut=1.-smoothstep(.45,1.1,length((dd-vec2(0.,2.9))/vec2(3.1,3.9))); if(vW.y>1.&&h1(floor(gl_FragCoord.xy))<cut*.86) discard;`, emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*.2;' }));
        const k = m.onBeforeCompile; m.onBeforeCompile = (s) => { k(s); s.uniforms.uLeaf = this.uLeaf; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying float vY,vH; uniform vec3 uLeaf[3];'); }; return m; })());
      const o = new THREE.InstancedMesh(g, mat, list.length); o.userData.own = true; list.forEach((t, i) => o.setMatrixAt(i, M4.compose(v.set(t.x, yy, t.z), q.setFromAxisAngle(up, t.rot), s3.setScalar(t.k * sc)))); o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
      o.customDepthMaterial = this['_d' + key] ||= patch(new THREE.MeshDepthMaterial({ map: this.leaf, alphaTest: 0.5, side: THREE.DoubleSide }), { vhead, vert }); this.props.add(o); life[key] = { a, v: list.map(() => ({ t: 0, on: false })) };
    };
    can(this.canopy[0], L.trees, 'trees', 1, 0); can(this.canopy[1], L.bushes, 'bushes', 0.85, 0);
    // three great buds
    this.buds = L.buds.map((b) => {
      const g = new THREE.Group(); g.position.set(b.x, 0, b.z); const mk = (k) => { const geo = k.build(), m = toon(), a = new THREE.Mesh(geo, m), l = new THREE.Mesh(geo, outline(false, 0.05, m.fx)); a.castShadow = true; a.userData.own = true; const s = new THREE.Group(); s.add(a, l); s.mat = m; return s; };
      const base = mk(new Kit().ball('#6d6480', 1.25, { p: [0, 0.1, 0], s: [1, 0.45, 1], c2: '#a69bb3' }).tube('#4f8a5b', [[1.1, 0, 0], [1.9, 0.5, 0.3], [2.3, 0.1, 0.9]], 0.16, {}).tube('#4f8a5b', [[-1, 0, 0.3], [-1.7, 0.6, 0.6], [-2.3, 0.1, 0.2]], 0.16, {})); g.add(base); const pet = [];
      const pk = new Kit(); { const pg = new THREE.SphereGeometry(1, 14, 12), a = pg.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i), w = 1 - 0.55 * max(0, y); a.setXYZ(i, a.getX(i) * 0.72 * w, (y + 1) * 1.05, a.getZ(i) * 0.16 - 0.34 * (1 - y * y)); } pg.computeVertexNormals(); pk.add(pg, P.flowers[0], { c2: P.leaf[1] }); }
      for (let i = 0; i < 7; i++) { const h = new THREE.Group(), m = mk(pk.list.length === 1 && i ? { build: () => pet[0].m.children[0].geometry } : pk); h.rotation.y = (i / 7) * 2 * PI; m.position.z = 0.55; m.position.y = 0.3; h.add(m); g.add(h); pet.push({ m }); }
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 0.8) })); core.position.y = 0.75; g.add(core); this.props.add(g); return { g, pet, core, t: 0, on: false };
    });
  }
  wake(key, i) { const l = this.life[key]?.v[i]; if (l) l.on = true; }
  frame(dt) {
    for (const k in this.life) { const { a, v } = this.life[k]; let ch = false; v.forEach((l, i) => { if (l.on && l.t < 1) { l.t = min(1, l.t + dt * 1.25); const t = l.t; a.array[i * 2] = t >= 1 ? 1 : 1 - Math.pow(2, -9 * t) * cos(t * 9); ch = true; } }); if (ch) a.needsUpdate = true; }
    const t = U.uT.value; for (const b of this.buds || []) { b.t = b.on ? min(1, b.t + dt * 0.8) : b.t; const o = b.t ? 1 - Math.pow(2, -8 * b.t) * cos(b.t * 8) : 0; b.pet.forEach((p, i) => { p.m.rotation.x = -0.12 + o * (1.05 + (i % 2) * 0.16) + sin(t * 1.3 + i) * 0.025; const s = 0.95 + o * 0.35; p.m.scale.setScalar(s); p.m.mat.fx.x = b.on ? 0 : 0; }); b.core.scale.setScalar(0.25 + o * 0.9 + sin(t * 4) * 0.05); }
  }
}
import { GLSL as GL_ } from './gfx.js';
