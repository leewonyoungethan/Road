// WebGL2 renderer: persistent ink paper, palette-mapped sprites, brush ribbons.
import { ARENA_W, ARENA_H } from './const.js';

const NOISE = `
uniform sampler2D u_noise;
float nz(vec2 p){ return texture(u_noise, p).r; }
float fbm(vec2 p){ return nz(p)*.5 + nz(p*2.03+.17)*.27 + nz(p*4.1+.53)*.15 + nz(p*8.3+.29)*.08; }
`;
const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\n';

const SPR_VS = HEAD + `
layout(location=0) in vec2 a_q;
layout(location=1) in vec4 a_rect;   // x y w h
layout(location=2) in vec4 a_uv;
layout(location=3) in vec4 a_col;
layout(location=4) in vec4 a_misc;   // rot flash skew theme
uniform vec4 u_view;                 // cx cy sx sy
out vec2 v_uv; out vec4 v_col; out vec2 v_misc;
void main(){
  vec2 q=a_q-.5; q.x+=a_misc.z*(-q.y);
  vec2 p=q*a_rect.zw; float c=cos(a_misc.x), s=sin(a_misc.x);
  p=vec2(p.x*c-p.y*s,p.x*s+p.y*c)+a_rect.xy;
  v_uv=mix(a_uv.xy,a_uv.zw,a_q); v_col=a_col; v_misc=vec2(a_misc.y,a_misc.w);
  gl_Position=vec4((p-u_view.xy)*u_view.zw,0.,1.);
}`;
const SPR_FS = HEAD + `
in vec2 v_uv; in vec4 v_col; in vec2 v_misc; out vec4 o;
uniform sampler2D u_tex; uniform vec3 u_ink,u_fill,u_gold; uniform float u_stamp;
void main(){
  vec4 t=texture(u_tex,v_uv);
  if(u_stamp>.5){ o=vec4((1.-v_col.rgb)*t.a*v_col.a, t.a*v_misc.x); return; }
  float ink=max(0.,t.a-t.r), acc=max(0.,t.r-t.g), gold=max(0.,t.g-t.b);
  vec3 c = t.b*u_fill + acc*v_col.rgb + gold*u_gold + ink*u_ink;
  if(v_misc.y>.5) c=v_col.rgb*t.a;               // flat tint sprites (particles, digits)
  vec3 fl = v_misc.x>0. ? v_col.rgb : u_fill;    // hit flash: + accent, - paper
  c=mix(c, fl*t.a, abs(v_misc.x));
  o=vec4(c,t.a)*v_col.a;
}`;
const RIB_VS = HEAD + `
layout(location=0) in vec2 a_p; layout(location=1) in vec4 a_t; layout(location=2) in vec4 a_col;
uniform vec4 u_view; out vec4 v_t; out vec4 v_col;
void main(){ v_t=a_t; v_col=a_col; gl_Position=vec4((a_p-u_view.xy)*u_view.zw,0.,1.); }`;
// a_t = u (length px), v (-1..1), dryness, kind
const RIB_FS = HEAD + NOISE + `
in vec4 v_t; in vec4 v_col; out vec4 o; uniform float u_stamp,u_time;
void main(){
  float v=abs(v_t.y), k=v_t.w, a;
  if(k<.5){                                       // brush stroke
    float n=nz(vec2(v_t.x*.0009+v_col.g*3.1, v_t.y*.31+.5+v_col.r));
    float f=nz(vec2(v_t.x*.006, v_t.y*.9+.2));
    float edge=1.-smoothstep(.72+.25*(f-.5),.98,v+ (f-.5)*.18);
    float dry=smoothstep(v_t.z*1.05-.22, v_t.z*1.05+.02, n*.72+f*.28+.06);
    a=edge*mix(1.,dry,step(.01,v_t.z));
  } else if(k<1.5){ a=1.-smoothstep(.55,1.,v); }   // soft line
  else if(k<2.5){                                  // dashed telegraph
    a=(1.-smoothstep(.7,1.,v))*step(.45,fract(v_t.x*.03-u_time*1.5)); }
  else if(k<3.5){                                  // scales (serpent)
    vec2 g=vec2(v_t.x*.042, v_t.y*2.4); g.y+=mod(floor(g.x),2.)*.5;
    vec2 f=fract(g)-vec2(.0,.5); float d=length(f*vec2(1.,1.15));
    float sc=smoothstep(.62,.72,d)*(1.-smoothstep(.78,.9,d));
    float e=1.-smoothstep(.9,1.,v); float rim=smoothstep(.74,.86,v);
    float ik=clamp(sc*.75+rim,0.,1.);
    vec3 c=mix(vec3(v_col.rgb), vec3(v_t.z), ik); o=vec4(c*e,e)*v_col.a; return; }
  else {                                           // lightning / fire core
    float n=nz(vec2(v_t.x*.01-u_time*2.,v_t.y*.4)); a=(1.-smoothstep(.2,.95,v+(n-.5)*.6)); }
  if(u_stamp>.5){ o=vec4((1.-v_col.rgb)*a*v_col.a, a*v_t.w*0.+a*.0); return; }
  o=vec4(v_col.rgb*a,a)*v_col.a;
}`;
const FS_VS = HEAD + `layout(location=0) in vec2 a_q; out vec2 v_q; void main(){ v_q=a_q; gl_Position=vec4(a_q*2.-1.,0.,1.); }`;

const PAPER_FS = HEAD + NOISE + `
in vec2 v_q; out vec4 o;
uniform sampler2D u_ink,u_bg; uniform vec4 u_cam; // cx cy w h
uniform vec2 u_arena; uniform vec3 u_paper,u_mount,u_mount2,u_inkc; 
uniform float u_all,u_inkk,u_dark,u_time,u_void,u_flat; uniform vec3 u_warm;
void main(){
  vec2 w=u_cam.xy+(vec2(v_q.x,1.-v_q.y)-.5)*u_cam.zw;
  vec2 p=w/u_arena;
  vec2 e=max(-w,w-u_arena); float ed=max(e.x,e.y);
  float fib=nz(w*.0021)*.5+nz(w*vec2(.0008,.011))*.5;
  float grain=nz(w*.0137);
  if(u_flat<.5 && ed>0.){                            // silk mounting around the painting
    vec2 g=w/64.; vec2 c=fract(g+vec2(mod(floor(g.y),2.)*.5,0.))-.5; float r=length(c);
    float m=smoothstep(.30,.33,r)*(1.-smoothstep(.37,.40,r));
    float a=atan(c.y,c.x); float fl=1.-smoothstep(.0,.03,r-.13-.05*cos(a*5.));
    vec3 col=mix(u_mount,u_mount2,clamp(m+fl,0.,1.)*.5);
    col*=.86+.22*nz(w*vec2(.03,.004))*1.+.1*nz(w*vec2(.004,.03));
    float band=smoothstep(10.,12.,ed)*(1.-smoothstep(17.,19.,ed)); col=mix(col,u_mount2*1.25,band*.8);
    col*=mix(.45,1.,smoothstep(0.,26.,ed)); col*=1.-.55*smoothstep(60.,420.,ed);
    o=vec4(col,1.); return; }
  vec2 off=(vec2(fib,grain)-.5)*vec2(7.,7.)/u_arena;
  vec4 ink=texture(u_ink,vec2(p.x,p.y)+off);
  vec3 bg=texture(u_bg,p+off*.4).rgb;
  float rv=smoothstep(.12,.62,ink.a+(fib-.5)*.35+(grain-.5)*.12);
  rv=max(rv,smoothstep(0.,1.,u_all*1.6-(1.-fbm(w*.0011))*.6));
  vec3 paper=u_paper*(.965+.07*fib+.035*(grain-.5));
  paper*=1.-vec3(.03,.045,.07)*smoothstep(.5,.85,nz(w*.0004+.3));
  float edge=smoothstep(0.,60.,-ed); paper*=mix(vec3(.90,.87,.82),vec3(1.),edge);
  vec3 abg=(1.-bg)*mix(.10,1.,rv);
  // darker rim where a wash dries
  vec3 i2=ink.rgb; float d=max(i2.r,max(i2.g,i2.b));
  float rim=smoothstep(.10,.2,d)*(1.-smoothstep(.2,.42,d));
  i2*=(.86+.28*fib)*(1.+rim*.35)*u_inkk;
  vec3 col;
  if(u_dark>.5){
    vec3 ab=clamp(abg,0.,1.); float l=dot(ab,vec3(.333));
    vec3 tint=ab-l; col=paper+ (u_inkc-paper)*l*.95 - tint*.9;
    float id=dot(i2,vec3(.333)); col=mix(col, u_inkc*.9, id*.42) - (i2-id)*.55;
  } else {
    col=paper*(1.-abg*.92)*(1.-clamp(i2,0.,1.)*.93);
    col+=vec3(.075,.07,.08)*smoothstep(.5,1.,d);
  }
  if(u_void>0.){ float vd=smoothstep(u_void*1.3,u_void*1.3-.12,length(p-.5)*1.3+ (fib-.5)*.25); col=mix(col,u_paper*1.03,vd); }
  col+=u_warm;
  o=vec4(max(col,0.),1.);
}`;

// Procedural ink landscape: mist-separated ridges, water, moon, sky washes.
const LAND_FS = HEAD + NOISE + `
in vec2 v_q; out vec4 o; uniform vec4 u_seed; uniform vec4 u_a; uniform vec3 u_c1,u_c2,u_c3; uniform vec4 u_moon;
// u_a: layers, base height, ruggedness, water level ; colours are absorptions' complements
float ridge(float x,float s,float rug){
  float a=0.,f=1.,g=.5; x=x*.055+s;
  for(int i=0;i<6;i++){ float n=nz(vec2(x*f,s*1.7+float(i)*.137)); n=1.-abs(n*2.-1.)*(.7+.3*rug); a+=n*g; f*=2.1; g*=mix(.36,.52,rug); }
  return a; }
void main(){
  vec2 p=v_q; float asp=${(ARENA_W / ARENA_H).toFixed(4)}; vec2 q=vec2(p.x*asp,p.y);
  vec3 ab=vec3(0.);
  float sky=fbm(q*.12+u_seed.xy); ab+= (1.-u_c2)*smoothstep(.42,.75,sky)*.20*(1.-p.y);
  float md=length(q-vec2(u_moon.x*asp,u_moon.y)); float mr=u_moon.z;
  if(mr>0.){ float halo=smoothstep(mr*4.5,mr,md)*(.75+.5*sky); ab+=vec3(.36,.34,.30)*halo*.55*smoothstep(mr*.98,mr*1.03,md);
    ab=mix(ab,(1.-u_c3)*u_moon.w*(.8+.3*nz(q*.4)),1.-smoothstep(mr*.98,mr*1.01,md)); }
  float L=u_a.x; float wl=u_a.w;
  for(float i=0.;i<8.;i++){ if(i>=L) break;
    float t=i/max(L-1.,1.);
    float base=mix(u_a.y, wl-.02, pow(t,1.15));
    float amp=mix(.38,.17,t)*(1.-.25*abs(p.x-.5));
    float sd=u_seed.x*3.+i*1.731+u_seed.z;
    float env=smoothstep(.25,.75,nz(vec2(p.x*.11+sd,sd*.7)));
    float r=ridge(q.x*(1.+t*.35),sd,u_a.z);
    float pk=smoothstep(.52,.86,nz(vec2(q.x*.085*(1.+t)+sd*1.3,sd*.31+.2))); float h=base-(r-.42)*amp*(.45+1.1*env)-pk*pk*mix(.26,.07,t)*(.75+.5*r);
    float dd=p.y-h; if(dd<=0.) continue;
    float mist=exp(-dd*mix(6.5,8.5,t)); float gap=smoothstep(.30,.62,fbm(vec2(q.x*.10+sd,q.y*.22)));
    // axe-cut texture strokes running down the slope
    float slope=(ridge(q.x*(1.+t*.35)+.03,sd,u_a.z)-r)*30.+(nz(vec2(q.x*.5+sd,.3))-.5)*2.4;
    vec2 tx=vec2(q.x*1.15+dd*slope*1.1+.12*nz(q*.9), dd*.62); 
    float cun=nz(tx*vec2(1.6,.7)+sd); cun=smoothstep(.50,.78,cun+ .25*nz(tx*vec2(5.,2.)));
    float line=smoothstep(.0052+.004*nz(q*2.),.0,dd)*(.55+.6*nz(vec2(q.x*2.,sd)));
    float dens=mix(.16,.62,t*t*.8+.2*t);
    float ab1=(mist*(.55+.75*cun)*mix(1.,.55,gap))*dens + line*dens*1.15 + cun*mist*smoothstep(0.,.02,dd)*dens*.55;
    float dots=smoothstep(.66,.74,nz(q*3.1+sd))*smoothstep(.05,.0,abs(dd-.02))*step(.4,t); ab1+=dots*dens*.9;
    vec3 tint=mix(1.-u_c1,1.-u_c2,clamp(t+(.4-env)*.5,0.,1.));
    float cover=clamp(1.-exp(-dd*90.),0.,1.);
    ab=mix(ab, ab*.10, cover*mix(.95,.8,gap));                    // nearer ridge hides farther
    ab+=ab1*mix(vec3(.92,.90,.86),tint,.52+.25*(1.-t));
    ab+=tint*mist*.16*(.5+nz(q*.3+sd));
  }
  float wl2=wl+.014*(nz(vec2(q.x*.45,.7))-.5); if(p.y>wl2){                                                      // water: broken horizontal strokes
    float d=(p.y-wl2)/(1.-wl2); ab*=mix(.72,.04,smoothstep(0.,.30,d));
    float wv=nz(vec2(q.x*.35+.2*nz(vec2(q.x*.5,p.y*4.)),p.y*mix(9.,3.2,d)+u_seed.y));
    float ln=smoothstep(.635,.70,wv)*(1.-smoothstep(.70,.80,wv));
    ab+=mix(vec3(.6),1.-u_c1,.65)*ln*.42*(1.-d*.55)*smoothstep(.35,.6,nz(vec2(q.x*.12+3.,p.y*.8)));
    ab+=(1.-u_c1)*.13*smoothstep(.3,.7,fbm(q*vec2(.1,.35)+u_seed.w))*(1.-d*.4); }
  ab*=.9+.25*nz(q*1.7);
  o=vec4(1.-clamp(ab,0.,.97),1.);
}`;
const TEX_FS = HEAD + `in vec2 v_q; out vec4 o; uniform sampler2D u_tex; void main(){ vec4 t=texture(u_tex,v_q); o=vec4(t.rgb+(1.-t.a),1.); }`;
const FULL_FS = HEAD + NOISE + `
in vec2 v_q; out vec4 o; uniform vec4 u_col; uniform float u_mode,u_amt,u_time; uniform vec2 u_res;
void main(){ vec2 c=(v_q-.5); float asp=u_res.x/u_res.y;
  if(u_mode<.5){ o=vec4(u_col.rgb*u_col.a,u_col.a); }
  else if(u_mode<1.5){ float r=length(c*vec2(1.,.92))*1.42; float n=fbm(v_q*vec2(asp,1.)*.35+.1);
    float a=smoothstep(1.12-u_amt*.55,1.35-u_amt*.35,r+(n-.5)*.5)*u_col.a; o=vec4(u_col.rgb*a,a); }
  else { // ink wipe
    float n=fbm(v_q*vec2(asp,1.)*.22); float d=v_q.x*.75+(1.-v_q.y)*.12+ (n-.45)*.55;
    float a=smoothstep(u_amt*1.6-.32,u_amt*1.6-.40,d); float b=nz(vec2(v_q.x*.1,v_q.y*.9)); 
    a=max(a,smoothstep(u_amt*1.6-.1,u_amt*1.6-.40,d)*step(.55,b)*.8); o=vec4(u_col.rgb*a,a)*step(.001,u_amt); }
}`;

export const FLOATS = 16;
const MAXS = 4096, MAXV = 24000, RV = 10;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = (this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' }));
    if (!gl) throw new Error('WebGL2 unavailable');
    this.lost = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.init(); this.onrestore && this.onrestore(); });
    this.scaleQ = 1; this.init();
  }
  prog(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  tex(w, h, data, opt = {}) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!opt.premul);
    if (data && !ArrayBuffer.isView(data)) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data || null);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const wr = opt.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (opt.mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return t;
  }
  fbo(w, h, opt) {
    const gl = this.gl, t = this.tex(w, h, null, opt), f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t, f, w, h };
  }
  init() {
    const gl = this.gl;
    this.pS = this.prog(SPR_VS, SPR_FS); this.pR = this.prog(RIB_VS, RIB_FS); this.pP = this.prog(FS_VS, PAPER_FS);
    this.pL = this.prog(FS_VS, LAND_FS); this.pT = this.prog(FS_VS, TEX_FS); this.pF = this.prog(FS_VS, FULL_FS);
    // smooth tileable value noise
    const N = 256, d = new Uint8Array(N * N * 4), lat = {};
    let s = 7919; const r = () => ((s = (s * 48271) % 2147483647) / 2147483647);
    const oct = [[8, .3], [16, .28], [32, .22], [64, .2]];
    const v = new Float32Array(N * N);
    for (const [n, a] of oct) {
      const g = (lat[n] = Float32Array.from({ length: n * n }, r)), c = N / n;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const gx = x / c, gy = y / c, ix = gx | 0, iy = gy | 0; let fx = gx - ix, fy = gy - iy;
        fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const A = g[iy * n + ix], B = g[iy * n + ((ix + 1) % n)], C = g[((iy + 1) % n) * n + ix], D = g[((iy + 1) % n) * n + ((ix + 1) % n)];
        v[y * N + x] += a * (A + (B - A) * fx + (C - A) * fy + (A - B - C + D) * fx * fy);
      }
    }
    for (let i = 0; i < N * N; i++) { const q = Math.max(0, Math.min(255, ((v[i] - .5) * 1.55 + .5) * 255)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = q; d[i * 4 + 3] = 255; }
    this.noise = this.tex(N, N, d, { repeat: true, mip: true });
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    this.vaoQ = gl.createVertexArray(); gl.bindVertexArray(this.vaoQ); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.vaoS = gl.createVertexArray(); gl.bindVertexArray(this.vaoS); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.sb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.sb); this.sd = new Float32Array(MAXS * FLOATS);
    gl.bufferData(gl.ARRAY_BUFFER, this.sd.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, FLOATS * 4, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
    this.vaoR = gl.createVertexArray(); gl.bindVertexArray(this.vaoR); this.rb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.rb);
    this.rd = new Float32Array(MAXV * RV); gl.bufferData(gl.ARRAY_BUFFER, this.rd.byteLength, gl.DYNAMIC_DRAW);
    let o = 0; [2, 4, 4].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, RV * 4, o); o += n * 4; });
    gl.bindVertexArray(null);
    this.ns = 0; this.nr = 0; this.mode = ''; this.stamping = false;
    this.ink = this.fbo(ARENA_W, ARENA_H); this.bg = this.fbo(ARENA_W, ARENA_H);
    this.view = { x: ARENA_W / 2, y: ARENA_H / 2, w: 1600, h: 900 };
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
  }
  setAtlas(canvas) { if (this.atlas) this.gl.deleteTexture(this.atlas); this.aw = canvas.width; this.ah = canvas.height; this.atlas = this.tex(0, 0, canvas, { premul: true, mip: true }); }
  resize(cssW, cssH, quality = 1) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * quality;
    let w = cssW * dpr, h = cssH * dpr; const cap = 2560 * 1440 * (quality >= 1 ? 1.6 : 0.6); const k = Math.min(1, Math.sqrt(cap / (w * h)));
    w = Math.max(2, Math.round(w * k)); h = Math.max(2, Math.round(h * k));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }
  // --- batching ------------------------------------------------------------
  projection() {
    const v = this.view;
    if (this.stamping) return [ARENA_W / 2, ARENA_H / 2, 2 / ARENA_W, 2 / ARENA_H]; // y-down texture space
    return [v.x, v.y, 2 / v.w, -2 / v.h];
  }
  flush() {
    const gl = this.gl;
    if (this.mode === 's' && this.ns) {
      gl.useProgram(this.pS.p); const u = this.pS.u;
      gl.uniform4f(u.u_view, ...this.projection()); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.atlas); gl.uniform1i(u.u_tex, 0);
      gl.uniform3fv(u.u_ink, this.pal.ink); gl.uniform3fv(u.u_fill, this.pal.fill); gl.uniform3fv(u.u_gold, this.pal.gold); gl.uniform1f(u.u_stamp, this.stamping ? 1 : 0);
      gl.bindVertexArray(this.vaoS); gl.bindBuffer(gl.ARRAY_BUFFER, this.sb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.sd, 0, this.ns * FLOATS);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.ns);
    }
    if (this.mode === 'r' && this.nr) {
      gl.useProgram(this.pR.p); const u = this.pR.u;
      gl.uniform4f(u.u_view, ...this.projection()); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.uniform1i(u.u_noise, 0);
      gl.uniform1f(u.u_stamp, this.stamping ? 1 : 0); gl.uniform1f(u.u_time, this.time || 0);
      gl.bindVertexArray(this.vaoR); gl.bindBuffer(gl.ARRAY_BUFFER, this.rb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.rd, 0, this.nr * RV);
      gl.drawArrays(gl.TRIANGLES, 0, this.nr);
    }
    this.ns = 0; this.nr = 0;
  }
  // x,y centre; s = atlas entry {u0,v0,u1,v1,w,h}
  spr(s, x, y, w, h, rot = 0, col = WHITE, a = 1, flash = 0, skew = 0, flat = 0, flip = false) {
    if (!s) return;
    if (this.mode !== 's') { this.flush(); this.mode = 's'; } else if (this.ns >= MAXS) this.flush();
    const d = this.sd; let i = this.ns++ * FLOATS;
    d[i++] = x; d[i++] = y; d[i++] = w; d[i++] = h;
    d[i++] = flip ? s.u1 : s.u0; d[i++] = s.v0; d[i++] = flip ? s.u0 : s.u1; d[i++] = s.v1;
    d[i++] = col[0]; d[i++] = col[1]; d[i++] = col[2]; d[i++] = a;
    d[i++] = rot; d[i++] = flash; d[i++] = skew; d[i] = flat;
  }
  // pts [{x,y}], width fn(t)->half width
  ribbon(pts, wf, col, a = 1, opt = {}) {
    const n = pts.length; if (n < 2) return;
    if (this.mode !== 'r') { this.flush(); this.mode = 'r'; }
    if (this.nr + n * 6 > MAXV) this.flush(); if (n * 6 > MAXV) return;
    const kind = opt.kind || 0, u0 = opt.u || 0; let len = 0, px, py, pu, pd, plx, ply, prx, pry, pa;
    let total = 0; if (!opt.byIndex) for (let i = 1; i < n; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    const d = this.rd;
    const V = (x, y, u, v, dr, al) => { let k = this.nr++ * RV; d[k++] = x; d[k++] = y; d[k++] = u; d[k++] = v; d[k++] = dr; d[k++] = kind; d[k++] = col[0]; d[k++] = col[1]; d[k++] = col[2]; d[k] = al; };
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[Math.max(0, i - 1)], r = pts[Math.min(n - 1, i + 1)];
      if (i) len += Math.hypot(p.x - px, p.y - py);
      let tx = r.x - q.x, ty = r.y - q.y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      const t = opt.byIndex ? i / (n - 1) : total ? len / total : 0, w = wf(t);
      const lx = p.x - ty * w, ly = p.y + tx * w, rx = p.x + ty * w, ry = p.y - tx * w;
      const dr = opt.dry ? opt.dry(t) : opt.z || 0, al = a * (opt.alpha ? opt.alpha(t) : 1), u = u0 + len;
      if (i) { V(plx, ply, pu, 1, pd, pa); V(prx, pry, pu, -1, pd, pa); V(lx, ly, u, 1, dr, al); V(lx, ly, u, 1, dr, al); V(prx, pry, pu, -1, pd, pa); V(rx, ry, u, -1, dr, al); }
      px = p.x; py = p.y; pu = u; pd = dr; pa = al; plx = lx; ply = ly; prx = rx; pry = ry;
    }
  }
  line(x0, y0, x1, y1, w, col, a = 1, kind = 1) { this.ribbon([{ x: x0, y: y0 }, { x: x1, y: y1 }], () => w, col, a, { kind }); }
  poly(pts, col, a) { // fan fill
    const c = { x: 0, y: 0 }; for (const p of pts) { c.x += p.x; c.y += p.y; } c.x /= pts.length; c.y /= pts.length;
    if (this.mode !== 'r') { this.flush(); this.mode = 'r'; } if (this.nr + pts.length * 3 > MAXV) this.flush(); if (pts.length * 3 > MAXV) return;
    const d = this.rd, V = p => { let k = this.nr++ * RV; d[k++] = p.x; d[k++] = p.y; d[k++] = p.x; d[k++] = 0; d[k++] = 0; d[k++] = 1; d[k++] = col[0]; d[k++] = col[1]; d[k++] = col[2]; d[k] = a; };
    for (let i = 0; i < pts.length; i++) { V(c); V(pts[i]); V(pts[(i + 1) % pts.length]); }
  }
  // --- passes --------------------------------------------------------------
  beginStamp(erase = false) {
    const gl = this.gl; this.flush(); this.stamping = true; gl.bindFramebuffer(gl.FRAMEBUFFER, this.ink.f); gl.viewport(0, 0, ARENA_W, ARENA_H);
    gl.enable(gl.BLEND); if (erase) gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_COLOR), gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_COLOR, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ONE), gl.blendFuncSeparate(gl.ONE_MINUS_DST_COLOR, gl.ONE, gl.ONE, gl.ONE);
  }
  endStamp() { this.flush(); this.stamping = false; this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null); this.gl.viewport(0, 0, this.canvas.width, this.canvas.height); this.gl.blendFunc(this.gl.ONE, this.gl.ONE_MINUS_SRC_ALPHA); }
  clearInk() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.ink.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  full(p, setup) { const gl = this.gl; gl.useProgram(p.p); setup(p.u); gl.bindVertexArray(this.vaoQ); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  bindT(unit, t, loc) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); }
  landscape(L, overlay) {
    const gl = this.gl; this.flush(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.bg.f); gl.viewport(0, 0, ARENA_W, ARENA_H); gl.disable(gl.BLEND);
    this.full(this.pL, u => { this.bindT(0, this.noise, u.u_noise); gl.uniform4fv(u.u_seed, L.seed); gl.uniform4fv(u.u_a, L.a); gl.uniform3fv(u.u_c1, L.c1); gl.uniform3fv(u.u_c2, L.c2); gl.uniform3fv(u.u_c3, L.c3); gl.uniform4fv(u.u_moon, L.moon); });
    if (overlay) { const t = this.tex(0, 0, overlay, { premul: true }); gl.enable(gl.BLEND); gl.blendFunc(gl.DST_COLOR, gl.ZERO); this.full(this.pT, u => this.bindT(0, t, u.u_tex)); gl.deleteTexture(t); }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  paper(st, target) {
    const gl = this.gl, v = st.view || this.view, P = this.pal; this.flush(); gl.disable(gl.BLEND);
    if (target) { gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, target.w, target.h); } else gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.full(this.pP, u => {
      this.bindT(0, this.noise, u.u_noise); this.bindT(1, this.ink.t, u.u_ink); this.bindT(2, this.bg.t, u.u_bg);
      gl.uniform4f(u.u_cam, v.x, v.y, v.w, v.h); gl.uniform2f(u.u_arena, ARENA_W, ARENA_H); gl.uniform3fv(u.u_paper, P.paper); gl.uniform3fv(u.u_mount, P.mount); gl.uniform3fv(u.u_mount2, P.mount2); gl.uniform3fv(u.u_inkc, P.ink);
      gl.uniform1f(u.u_all, st.all || 0); gl.uniform1f(u.u_inkk, st.ink ?? 1); gl.uniform1f(u.u_dark, P.dark ? 1 : 0); gl.uniform1f(u.u_void, st.void || 0); gl.uniform1f(u.u_flat, st.flat || 0); gl.uniform3fv(u.u_warm, st.warm || [0, 0, 0]);
    });
    gl.activeTexture(gl.TEXTURE0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.mode = '';
    if (target) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); }
  }
  overlay(mode, col, amt = 0) {
    const gl = this.gl; this.flush(); this.mode = '';
    this.full(this.pF, u => { this.bindT(0, this.noise, u.u_noise); gl.uniform4fv(u.u_col, col); gl.uniform1f(u.u_mode, mode); gl.uniform1f(u.u_amt, amt); gl.uniform1f(u.u_time, this.time || 0); gl.uniform2f(u.u_res, this.canvas.width, this.canvas.height); });
  }
  invert() { const gl = this.gl; this.flush(); this.mode = ''; gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ZERO); this.full(this.pF, u => { gl.uniform4f(u.u_col, 1, 1, 1, 1); gl.uniform1f(u.u_mode, 0); }); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
  // Finished painting -> small canvas for the scroll
  snapshot(w, h, all = 1) {
    const gl = this.gl, f = this.fbo(w, h); this.paper({ view: { x: ARENA_W / 2, y: ARENA_H / 2, w: ARENA_W, h: ARENA_H }, all, ink: .8, flat: 1 }, f);
    const px = new Uint8ClampedArray(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(f.f); gl.deleteTexture(f.t);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    x.putImageData(im, 0, 0); return c;
  }
}
const WHITE = [1, 1, 1];
