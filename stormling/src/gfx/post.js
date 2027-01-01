// HDR pipeline: MSAA scene -> SSAO -> physically based bloom chain -> grade (depth of field, tone map, vignette).
import * as THREE from 'three';
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(renderer, q) {
    this.r = renderer; this.q = q; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad);
    const m = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.down = m(`varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c=texture2D(t,v+o*px).rgb; return first>.5? min(c,vec3(14.)):c; } void main(){ vec3 c=s(vec2(0))*.25; c+=(s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))*.125; c+=(s(vec2(2,0))+s(vec2(-2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.0625; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = m(`varying vec2 v; uniform sampler2D t,b; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++){ float w=(x==0?2.:1.)*(y==0?2.:1.)/16.; c+=texture2D(t,v+vec2(x,y)*px).rgb*w; } gl_FragColor=vec4(mix(texture2D(b,v).rgb,c,k),1.); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0.62 } });
    this.ao = m(`varying vec2 v; uniform sampler2D d; uniform mat4 ip; uniform vec2 px; uniform float rad,proj,uT; vec3 P(vec2 u){ u=(floor(u/px+.01)+.5)*px; vec4 p=ip*vec4(vec3(u,texture2D(d,u).r)*2.-1.,1.); return p.xyz/p.w; } void main(){ vec2 w=(floor(gl_FragCoord.xy)*2.+.5)*px; vec3 p=P(w); if(p.z<-700.){ gl_FragColor=vec4(1.); return; } vec3 a=P(w+vec2(px.x,0.))-p,a2=p-P(w-vec2(px.x,0.)),b=P(w+vec2(0.,px.y))-p,b2=p-P(w-vec2(0.,px.y)); if(abs(a2.z)<abs(a.z))a=a2; if(abs(b2.z)<abs(b.z))b=b2; vec3 n=normalize(cross(a,b)); float h=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))))*6.283; float o=0.; float R=rad*proj/-p.z; for(int i=0;i<10;i++){ float f=(float(i)+.5)/10.; float t=h+f*15.; vec3 q=P(w+vec2(cos(t),sin(t)*px.y/px.x)*R*f)-p; float l=length(q)+1e-4; o+=max(0.,dot(n,q)/l-.2)*smoothstep(rad*1.8,rad*.3,l); } gl_FragColor=vec4(clamp(1.-o*.17,0.,1.)); }`, { d: { value: null }, ip: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, rad: { value: 1 }, proj: { value: 1 }, uT: { value: 0 } });
    this.fin = m(`varying vec2 v; uniform sampler2D t,bl,b1,ao,d; uniform vec2 px,nf; uniform float useAO,useDof,focus,expo,vig,hurt,uT,ca,sat,flash,warp; uniform vec3 grade,tintc;
      vec3 tm(vec3 x){ x=max(x,0.); vec3 a=x*(x*2.51+.03), b=x*(x*2.43+.59)+.14; vec3 f=clamp(a/b,0.,1.); float l=dot(x,vec3(.2126,.7152,.0722)); float pk=max(x.r,max(x.g,x.b)); vec3 h=x/(1.+pk*.62)*1.28; return mix(f,clamp(h,0.,1.),.45); }
      void main(){ vec2 uv=v; vec2 c=uv-.5; vec3 s; if(ca>.001){ s=vec3(texture2D(t,uv+c*ca*.02).r,texture2D(t,uv).g,texture2D(t,uv-c*ca*.02).b); } else s=texture2D(t,uv).rgb;
      if(useAO>.5){ float a=0.; for(int x=0;x<2;x++) for(int y=0;y<2;y++) a+=texture2D(ao,uv+(vec2(x,y)*2.-1.)*px*1.5).r; a*=.25; s*=mix(vec3(.16,.12,.3),vec3(1.),a); }
      vec3 B=texture2D(bl,uv).rgb; if(useDof>.5){ float z=texture2D(d,uv).r; z=nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); float co=clamp(abs(z-focus)/focus*1.35-.34,0.,1.); co=co*co*(z>600.?.35:1.); s=mix(s,texture2D(b1,uv).rgb,co*.85); }
      s=mix(s,B,.085)+max(B-.85,0.)*.55; s*=expo*grade; s=tm(s); float l=dot(s,vec3(.3,.59,.11)); s=mix(vec3(l),s,sat); s=mix(s,s*s*(3.-2.*s),.22);
      float vg=smoothstep(.95,.3,length(c*vec2(1.05,.95))); s*=mix(1.,vg,vig); s=mix(s,vec3(.85,.05,.12),hurt*(1.-vg)*.75); s=mix(s,tintc,flash);
      s=mix(s*12.92,1.055*pow(max(s,0.),vec3(1./2.4))-.055,step(.0031308,s)); s+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.; gl_FragColor=vec4(s,1.); }`,
      { t: { value: null }, bl: { value: null }, b1: { value: null }, ao: { value: null }, d: { value: null }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() }, useAO: { value: 1 }, useDof: { value: 1 }, focus: { value: 20 }, expo: { value: 1 }, vig: { value: 0.28 }, hurt: { value: 0 }, uT: { value: 0 }, ca: { value: 0 }, sat: { value: 1.04 }, flash: { value: 0 }, warp: { value: 0 }, grade: { value: new THREE.Vector3(1, 1, 1) }, tintc: { value: new THREE.Color(1, 1, 1) } });
    this.rts = [];
  }
  setSize(w, h) {
    if (this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); this.aoRT.dispose(); this.chain.forEach((c) => c.dispose()); this.ups.forEach((c) => c.dispose()); }
    this.w = w; this.h = h; const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.q.msaa }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.aoRT = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false }); this.chain = []; this.ups = []; for (let i = 1; i <= 6; i++) { const a = Math.max(2, w >> i), b = Math.max(2, h >> i); this.chain.push(new THREE.WebGLRenderTarget(a, b, o)); if (i < 6) this.ups.push(new THREE.WebGLRenderTarget(a, b, o)); }
  }
  pass(mat, rt) { this.quad.material = mat; this.r.setRenderTarget(rt); this.r.render(this.scene, this.cam); }
  render(scene, camera, o) {
    const R = this.r, f = this.fin.uniforms; R.setRenderTarget(this.rt); R.render(scene, camera);
    if (this.q.ao) { const a = this.ao.uniforms; a.d.value = this.rt.depthTexture; a.ip.value.copy(camera.projectionMatrixInverse); a.px.value.set(1 / this.w, 1 / this.h); a.rad.value = Math.max(0.7, o.focus * 0.032); a.proj.value = camera.projectionMatrix.elements[0] * 0.5; this.pass(this.ao, this.aoRT); }
    let src = this.rt, sw = this.w, sh = this.h; this.chain.forEach((c, i) => { const u = this.down.uniforms; u.t.value = src.texture; u.px.value.set(1 / sw, 1 / sh); u.first.value = i === 0 ? 1 : 0; this.pass(this.down, c); src = c; sw = c.width; sh = c.height; });
    for (let i = 4; i >= 0; i--) { const u = this.up.uniforms; u.t.value = src.texture; u.b.value = this.chain[i].texture; u.px.value.set(1 / src.width, 1 / src.height); this.pass(this.up, this.ups[i]); src = this.ups[i]; }
    f.t.value = this.rt.texture; f.bl.value = this.ups[0].texture; f.b1.value = this.chain[1].texture; f.ao.value = this.aoRT.texture; f.d.value = this.rt.depthTexture; f.px.value.set(1 / this.w, 1 / this.h); f.nf.value.set(camera.near, camera.far); f.useAO.value = this.q.ao ? 1 : 0; f.useDof.value = this.q.dof ? 1 : 0; f.focus.value = o.focus; f.hurt.value = o.hurt || 0; f.ca.value = o.ca || 0; f.flash.value = o.flash || 0; f.expo.value = o.expo || 1; if (o.grade) f.grade.value.set(...o.grade);
    this.pass(this.fin, null);
  }
}
