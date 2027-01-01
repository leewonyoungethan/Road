import * as THREE from 'three';
const VS = `varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.scene = new THREE.Scene(); this.cam = new THREE.Camera();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const mat = (fs, u, add) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...(add ? { blending: THREE.AdditiveBlending, transparent: true } : {}) });
    this.down = mat(`varying vec2 vU; uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(vec2 o){ vec3 c=min(texture2D(t,vU+o*px).rgb,vec3(18.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.45,1.5,l); } return c; }
      void main(){ vec3 c=s(vec2(0))*.25+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625; gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = mat(`varying vec2 vU; uniform sampler2D t; uniform vec2 px; uniform float k;
      void main(){ vec3 c=texture2D(t,vU).rgb*4.; c+=(texture2D(t,vU+px*vec2(1,0)).rgb+texture2D(t,vU-px*vec2(1,0)).rgb+texture2D(t,vU+px*vec2(0,1)).rgb+texture2D(t,vU-px*vec2(0,1)).rgb)*2.;
      c+=texture2D(t,vU+px).rgb+texture2D(t,vU-px).rgb+texture2D(t,vU+px*vec2(1,-1)).rgb+texture2D(t,vU+px*vec2(-1,1)).rgb; gl_FragColor=vec4(c/16.*k,1.); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, true);
    this.comp = mat(/* glsl */`
      varying vec2 vU; uniform sampler2D t,b; uniform float time,ca,bloom,hurt,flash,dawn,fade,grain,asp,bright;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+time)*43758.5453); }
      void main(){
        vec2 d=vU-.5; vec2 o=d*dot(d,d)*ca;
        vec3 c=vec3(texture2D(t,vU+o).r,texture2D(t,vU).g,texture2D(t,vU-o).b);
        c+=texture2D(b,vU).rgb*bloom; c*=bright*(1.+flash*2.5);
        c+=flash*vec3(1.,.85,.6)*.35;
        float m=max(c.r,max(c.g,c.b)); if(m>.8){ float n=.8+.55*log(1.+(m-.8)/.55*.8); c*=n/m; } c=aces(c*1.12);
        float l=dot(c,vec3(.3,.59,.11));
        c=mix(vec3(l),c,1.12);
        c=mix(c,c*vec3(.93,1.,1.06)+vec3(0.,.003,.009),(1.-dawn));
        float v=dot(d*vec2(min(asp,1.7)/1.5,1.),d*vec2(min(asp,1.7)/1.5,1.)); c*=1.-v*mix(1.05,.45,dawn);
        c=mix(c,vec3(.55,.02,.015),hurt*smoothstep(.16,.8,v*1.6)*.9);
        c=pow(c,vec3(1./2.2)); c+=(h(vU*900.)-.5)*grain; gl_FragColor=vec4(c*fade,1.);
      }`, { t: { value: null }, b: { value: null }, time: { value: 0 }, ca: { value: 0.01 }, bloom: { value: 0.85 }, hurt: { value: 0 }, flash: { value: 0 }, dawn: { value: 0 }, fade: { value: 1 }, grain: { value: 0.028 }, asp: { value: 1.78 }, bright: { value: 1 } });
    this.levels = 6;
  }
  size(w, h, msaa = 4) {
    this.main?.dispose(); this.mips?.forEach((m) => m.dispose());
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: msaa });
    this.mips = [];
    for (let i = 0, a = w >> 1, b = h >> 1; i < this.levels; i++, a >>= 1, b >>= 1) this.mips.push(new THREE.WebGLRenderTarget(Math.max(2, a), Math.max(2, b), o));
    this.comp.uniforms.asp.value = w / h;
  }
  pass(mat, target, clear = true) { this.quad.material = mat; this.r.setRenderTarget(target); if (clear && target) this.r.clear(); this.r.render(this.scene, this.cam); }
  render(scene, cam, time) {
    const r = this.r;
    r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    const D = this.down.uniforms, P = this.up.uniforms, M = this.mips;
    let src = this.main;
    M.forEach((m, i) => { D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.first.value = i === 0 ? 1 : 0; this.pass(this.down, m); src = m; });
    for (let i = M.length - 1; i > 0; i--) { P.t.value = M[i].texture; P.px.value.set(1 / M[i].width, 1 / M[i].height); P.k.value = 0.82; this.pass(this.up, M[i - 1], false); }
    const C = this.comp.uniforms; C.t.value = this.main.texture; C.b.value = M[0].texture; C.time.value = time % 10;
    this.pass(this.comp, null);
  }
}
