// Sky, sun, sea of clouds, distant islets.
import * as THREE from 'three';
import { NOISE, U } from './shared.js';
import { GB } from '../world/geo.js';
import { makeRng, TAU } from '../core/util.js';

export class Env {
  constructor(scene, q) {
    this.scene = scene; this.q = q; this.g = new THREE.Group(); scene.add(this.g);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = q.shadow > 0;
    if (q.shadow) { this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.06; this.sun.shadow.intensity = 0.82; }
    scene.add(this.hemi, this.sun, this.sun.target); scene.fog = new THREE.Fog(0xffffff, 200, 900);
    this.u = { uTime: U.uTime, uSunDir: U.uSunDir, uGloom: U.uGloom, a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, cl: { value: new THREE.Color() }, cd: { value: new THREE.Color() }, fo: { value: new THREE.Color() }, sunC: { value: new THREE.Color() } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1900, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position.z=gl_Position.w*.99999; }', fragmentShader: `varying vec3 d; uniform vec3 a,b,c,cl,cd,sunC,uSunDir; uniform float uTime,uGloom; ${NOISE} void main(){ vec3 n=normalize(d); float h=n.y; vec3 col=mix(c,b,smoothstep(-.02,.16,h)); col=mix(col,a,smoothstep(.1,.62,h)); float s=max(dot(n,uSunDir),0.); col+=sunC*(pow(s,500.)*5.+pow(s,24.)*.22); if(h>.02){ vec2 p=n.xz/(h+.12); float f=fbm(p*1.1+uTime*.006); float w=smoothstep(.52,.8,f)*smoothstep(.02,.2,h); col=mix(col,cl,w*.75); } col=mix(col,col*vec3(.32,.3,.48),uGloom); gl_FragColor=vec4(col,1.); }` }));
    sky.frustumCulled = false; sky.renderOrder = -10; this.g.add(sky);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(7000, 7000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `varying vec3 w; uniform vec3 b,c,cl,cd,fo,uSunDir; uniform float uTime,uGloom; ${NOISE} float f(vec2 p){ float q=fbm(p*.5+uTime*.01); return fbm(p+q*1.7+uTime*.016); } void main(){ vec2 p=w.xz*.0105; float n=f(p), m=f(p+normalize(uSunDir.xz)*.16); float l=clamp((n-m)*4.2+.5,0.,1.); vec3 col=mix(cd,cl,l*.75+.35*smoothstep(.3,.75,n)); float ao=smoothstep(360.,150.,length(w.xz)); col*=1.-.28*ao; float D=length(w-cameraPosition); col=mix(col,fo,smoothstep(260.,900.,D)*.75); col=mix(col,c,smoothstep(500.,1500.,D)); col=mix(col,col*vec3(.32,.3,.48),uGloom); gl_FragColor=vec4(col,1.); }` }));
    sea.position.y = -74; sea.renderOrder = -9; this.g.add(sea);
    // soft cloud puffs drifting around the rim
    const pg = new GB(); [[0, 0, 0, 1], [1.05, -0.15, 0.1, 0.75], [-1.05, -0.12, 0, 0.8], [0.4, 0.45, -0.2, 0.7], [-0.45, 0.35, 0.2, 0.66], [1.75, -0.32, 0, 0.46], [-1.75, -0.3, 0.1, 0.5], [0.1, -0.1, 0.7, 0.7]].forEach(([x, y, z, r]) => pg.ball(r, 0xffffff, { x, y, z, sy: 0.8, detail: 3, ao: 0, jitter: 0 }));
    this.puffGeo = pg.build(); this.puffMat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec3 n; varying vec3 w; varying float y; void main(){ vec4 p=instanceMatrix*vec4(position,1.); w=p.xyz; n=normalize(mat3(instanceMatrix)*normal); y=position.y; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: 'varying vec3 n,w; varying float y; uniform vec3 cl,cd,fo,uSunDir; uniform float uGloom; void main(){ float l=dot(normalize(n),uSunDir)*.5+.5; vec3 c=mix(cd,cl,smoothstep(.12,.7,l*.8+y*.25+.1)); vec3 v=normalize(cameraPosition-w); c+=cl*.22*pow(1.-max(dot(normalize(n),v),0.),2.5); c=mix(c,fo,smoothstep(260.,1100.,length(w-cameraPosition))*.85); c=mix(c,c*vec3(.32,.3,.48),uGloom); gl_FragColor=vec4(c,1.); }' });
    this.puffs = new THREE.InstancedMesh(this.puffGeo, this.puffMat, 90); this.puffs.frustumCulled = false; this.g.add(this.puffs); this.pd = []; const r = makeRng(4); for (let i = 0; i < 90; i++) this.pd.push({ a: r() * TAU, d: i < 50 ? r.range(208, 300) : r.range(310, 800), y: i < 50 ? r.range(-62, -24) : r.range(-70, 40), s: i < 50 ? r.range(9, 24) : r.range(22, 60), v: r.range(0.002, 0.007) });
    this.islets = null; this._o = new THREE.Object3D(); this.gloom = 0;
  }
  setBiome(b) {
    this.b = b; const u = this.u; u.a.value.set(b.sky[0]); u.b.value.set(b.sky[1]); u.c.value.set(b.sky[2]); u.cl.value.set(b.cloud[0]); u.cd.value.set(b.cloud[1]); u.fo.value.set(b.fog); u.sunC.value.set(b.sun); U.uSunDir.value.set(...b.sunDir).normalize(); U.uRim.value.set(b.rim);
    this.sun.color.set(b.sun); this.hemi.color.set(b.amb); this.hemi.groundColor.set(b.amb2); this.scene.fog.color.set(b.fog); this.scene.fog.near = b.fogD[0]; this.scene.fog.far = b.fogD[1];
    if (this.islets) { this.g.remove(this.islets); this.islets.geometry.dispose(); this.islets.material.dispose(); }
    const g = new GB(), r = makeRng(12 + b.music); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + r.range(-0.2, 0.2), d = r.range(340, 680), s = r.range(12, 34), x = Math.cos(a) * d, z = Math.sin(a) * d, y = r.range(-45, 15); g.cyl(s, s * 0.12, s * 1.25, 11, b.rock, { x, z, y: y - s * 1.25, top: b.rock2, jitter: 0.25 }); g.cyl(s * 0.93, s * 1.03, s * 0.12, 11, b.ground3, { x, z, y, top: b.ground }); for (let k = 0; k < 7; k++) { const t = r() * TAU, q = s * r.range(0.1, 0.75), h = s * r.range(0.18, 0.4); if (k % 2) g.cone(h * 0.4, h * 1.3, 7, b.leaf, { x: x + Math.cos(t) * q, z: z + Math.sin(t) * q, y: y + s * 0.1, ao: 0.4 }); else g.ball(h * 0.45, b.leaf, { detail: 1, x: x + Math.cos(t) * q, z: z + Math.sin(t) * q, y: y + s * 0.1 + h * 0.3, ao: 0.4 }); } }
    this.islets = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); this.g.add(this.islets);
  }
  update(dt, t, focus, view, flash = 0) {
    const b = this.b, k = 1 - 0.62 * this.gloom; U.uGloom.value = this.gloom; this.sun.intensity = b.sunI * k + flash * 5; this.hemi.intensity = b.ambI * (1 - 0.35 * this.gloom) + flash * 2;
    const d = U.uSunDir.value, S = view * 0.95, sh = this.sun.shadow; this.scene.fog.color.set(b.fog).multiplyScalar(1 - 0.55 * this.gloom);
    if (this.q.shadow) { const c = sh.camera; if (Math.abs(c.right - S) > S * 0.04) { c.left = -S; c.right = S; c.top = S; c.bottom = -S; c.near = 1; c.far = 520; c.updateProjectionMatrix(); } const tx = 2 * c.right / this.q.shadow; focus = { x: Math.round(focus.x / tx) * tx, y: 0, z: Math.round(focus.z / tx) * tx }; }
    this.sun.target.position.set(focus.x, 0, focus.z); this.sun.position.set(focus.x + d.x * 260, d.y * 260, focus.z + d.z * 260);
    const o = this._o; this.pd.forEach((p, i) => { p.a += p.v * dt; o.position.set(Math.cos(p.a) * p.d, p.y + Math.sin(t * 0.3 + i) * 1.5, Math.sin(p.a) * p.d); o.rotation.y = -p.a + 1.57; o.scale.set(p.s, p.s * 0.75, p.s * 0.8); o.updateMatrix(); this.puffs.setMatrixAt(i, o.matrix); }); this.puffs.instanceMatrix.needsUpdate = true;
  }
}
