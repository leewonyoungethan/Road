import * as THREE from 'three';
const V = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fs, u) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 vU;' + fs, uniforms: u, depthTest: false, depthWrite: false });
/** HDR target -> dual-filter bloom -> tone map and grade. */
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.q); this.bloom = 1;
    this.down = pass(`uniform sampler2D t;uniform vec2 e;uniform float f;vec3 s(vec2 o){vec3 c=texture2D(t,vU+o*e).rgb;c=min(c,vec3(7.));if(f>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.9,2.4,l);}return c;}
      void main(){vec3 c=s(vec2(0.))*4.+s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.));gl_FragColor=vec4(c/8.,1.);}`, { t: { value: null }, e: { value: new THREE.Vector2() }, f: { value: 0 } });
    this.up = pass(`uniform sampler2D t;uniform vec2 e;uniform float k;vec3 s(float x,float y){return texture2D(t,vU+vec2(x,y)*e).rgb;}
      void main(){vec3 c=s(-2.,0.)+s(2.,0.)+s(0.,2.)+s(0.,-2.)+2.*(s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.));gl_FragColor=vec4(c/12.*k,1.);}`, { t: { value: null }, e: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.up.blending = THREE.AdditiveBlending; this.up.transparent = true;
    this.fin = pass(`uniform sampler2D t,b;uniform float uT,uBloom,uHurt,uLow,uCA,uHB,uDawn,uExp,uGrain,uFade,uBright;uniform vec3 uTint;
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);} float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
      void main(){vec2 d=vU-.5;float r2=dot(d,d);float ca=(uCA+uHurt*.012)*r2;vec3 c;c.r=texture2D(t,vU-d*ca*2.).r;c.g=texture2D(t,vU).g;c.b=texture2D(t,vU+d*ca*2.).b;c+=texture2D(b,vU).rgb*uBloom;
        c*=uExp*uBright*mix(1.-r2*1.1,1.-r2*.35,uDawn); c+=vec3(1.,.72,.35)*uHB*r2*.02; c=aces(c*1.05); float l=dot(c,vec3(.3,.6,.1)); c=mix(c,c*uTint*1.12,.55*(1.-l)*(1.-uDawn)); c=mix(vec3(l),c,1.14);
        float e=smoothstep(.12,.52,r2); c=mix(c,vec3(.75,.03,.06),e*(uHurt*.24+uLow*(.2+.12*sin(uT*5.)))); c+=(h(vU*vec2(917.,613.)+fract(uT)*7.)-.5)*uGrain; 
        gl_FragColor=vec4(pow(max(c*uFade,0.),vec3(1./2.2)),1.);}`, { t: { value: null }, b: { value: null }, uT: { value: 0 }, uBloom: { value: 0.42 }, uHurt: { value: 0 }, uLow: { value: 0 }, uCA: { value: 0.006 }, uHB: { value: 0 }, uDawn: { value: 0 }, uExp: { value: 1.25 }, uGrain: { value: 0.012 }, uFade: { value: 1 }, uBright: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) } });
    this.fin.toneMapped = false; this.u = this.fin.uniforms;
  }
  size(w, h, msaa) {
    this.rt?.dispose(); this.m?.forEach((m) => m.dispose());
    const o = { type: THREE.HalfFloatType, depthBuffer: true, samples: msaa }; this.rt = new THREE.WebGLRenderTarget(w, h, o); this.m = [];
    for (let i = 1; i <= 6; i++) this.m.push(new THREE.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), { type: THREE.HalfFloatType, depthBuffer: false }));
  }
  draw(mat, to) { this.q.material = mat; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  run(out = null) {
    const r = this.r, ac = r.autoClear; r.autoClear = false; let src = this.rt;
    this.m.forEach((m, i) => { this.down.uniforms.t.value = src.texture; this.down.uniforms.e.value.set(1 / src.width, 1 / src.height); this.down.uniforms.f.value = i ? 0 : 1; this.draw(this.down, m); src = m; });
    for (let i = this.m.length - 1; i > 0; i--) { this.up.uniforms.t.value = this.m[i].texture; this.up.uniforms.e.value.set(1 / this.m[i].width, 1 / this.m[i].height); this.up.uniforms.k.value = 0.72; this.draw(this.up, this.m[i - 1]); }
    this.u.t.value = this.rt.texture; this.u.b.value = this.m[0].texture; this.draw(this.fin, out); r.autoClear = ac;
  }
}
