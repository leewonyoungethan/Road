import * as THREE from 'three';
// One set of uniform objects shared by every material.
export const U = {
  uT: { value: 0 }, uAmb: { value: new THREE.Color() }, uMoon: { value: new THREE.Color() }, uMoonDir: { value: new THREE.Vector3(-0.45, 0.75, -0.48).normalize() },
  uBeam: { value: new THREE.Vector4() }, uBeam2: { value: new THREE.Vector4(17, 1, 0, 0) }, uBeamCol: { value: new THREE.Color('#ffe2ac') },
  uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowOn: { value: 1 },
  uLM: { value: null }, uLMc: { value: new THREE.Vector4(0, 0, 90, 0) }, uFog: { value: new THREE.Color() }, uFogD: { value: new THREE.Vector4(24, 62, 0, 0) },
  uDawn: { value: 0 }, uCar: { value: new THREE.Vector3() }, uDepth: { value: null }, uRes: { value: new THREE.Vector2(1, 1) },
};
export const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
`;
export const LIGHT = /* glsl */`
uniform float uT,uDawn,uShadowOn; uniform vec3 uAmb,uMoon,uMoonDir,uBeamCol,uFog,uCar; uniform vec4 uBeam,uBeam2,uLMc,uFogD;
uniform sampler2D uShadow,uLM; uniform mat4 uShadowM;
float shadowAt(vec3 wp,float bias){
  if(uShadowOn<.5) return 1.;
  vec4 q=uShadowM*vec4(wp,1.); if(q.w<=0.) return 1.; vec3 c=q.xyz/q.w*.5+.5;
  if(c.x<0.||c.x>1.||c.y<0.||c.y>1.) return 1.;
  float s=0.; vec2 e=vec2(1./1536.,1./512.);
  for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)-.5,float(i>>1)-.5)*1.6; s+=step(c.z-bias/q.w,texture2D(uShadow,c.xy+o*e).r);}
  return s*.25;
}
// The lit area is exactly the area that deals damage.
float beamMask(vec2 p){
  vec2 d=p-uBeam.xy; float r=length(d); float a=abs(mod(atan(d.y,d.x)-uBeam.z+3.14159,6.28318)-3.14159);
  float w=uBeam.w; float ang=smoothstep(w*1.06,w*.72,a); 
  float lobes=.78+.22*cos(a/w*6.);
  float len=smoothstep(uBeam2.x*1.04,uBeam2.x*.55,r);
  return ang*lobes*len*(1.1-.45*r/uBeam2.x)*smoothstep(.0,1.6,r);
}
vec3 lightAt(vec3 wp,vec3 n){
  vec3 L=uAmb*(.75+.25*n.y)+uMoon*max(0.,dot(n,uMoonDir));
  float b=beamMask(wp.xz);
  if(b>.001){ vec3 to=normalize(vec3(uBeam.x,1.3,uBeam.y)-wp); float nd=max(0.,dot(n,to)); float up=smoothstep(7.,1.5,wp.y);
    L+=uBeamCol*uBeam2.y*b*up*(n.y>.8?.62:(.18+.95*nd))*shadowAt(wp,.05); }
  vec2 lu=(wp.xz-uLMc.xy)/uLMc.z+.5; 
  vec3 lm=texture2D(uLM,lu).rgb; lm/=1.+.42*max(lm.r,max(lm.g,lm.b)); // overlapping fires and blasts saturate instead of whiting out the screen
  L+=lm*exp(-max(0.,wp.y-.5)*.28)*(.65+.35*n.y);
  if(uDawn>0.){ vec3 sd=normalize(vec3(.75,.38,-.55)); float w=smoothstep(0.,14.,uDawn*150.-distance(wp.xz,uCar.xz)); L+=w*(vec3(5.2,2.9,1.4)*max(0.,dot(n,sd))+vec3(1.,.82,.95)); }
  return L;
}
vec3 fogged(vec3 c,vec3 wp){
  float d=distance(wp.xz,uCar.xz); float f=smoothstep(uFogD.x,uFogD.y,d);
  float w=uDawn>0.?smoothstep(0.,14.,uDawn*150.-d):0.;
  return mix(c,mix(uFog,vec3(.95,.55,.36),w),f*mix(1.,.55,w));
}
`;
const V_INST = /* glsl */`
attribute vec4 aPart; attribute vec3 color; uniform float uT2;
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC;
varying vec3 vW,vN,vC,vL; varying vec4 vP,vB,vC2;
void deform(out vec3 p,out vec3 n){
  p=position; n=normal; float amp=aPart.z;
  #ifdef CREATURE
    float t=uT2*iC.x+iB.z;
    if(amp>0.){ float s=sin(t+aPart.y)*amp; float k=aPart.w-p.y; p.x+=s*k; p.y+=max(0.,cos(t+aPart.y))*amp*.35*step(.05,k); }
    if(amp<0.){ float s=sin(uT2*(aPart.y>.5?7.:26.)+iB.z); p.y+=s*(-amp)*abs(p.z); p.x-=abs(s)*(-amp)*.12*abs(p.z); }
    p.y+=abs(sin(t*.5))*.09;
    if(aPart.x>1.5&&aPart.x<2.5) p*=iC.y; 
    if(aPart.x>2.5) p*=1.+iC.z*.55;
    p.y*=1.-iB.w*.25; 
  #else
    float sw=sin(uT2*1.3+iA.x*.7+iA.z)*.02*aPart.z; p.x+=sw*p.y*p.y; 
  #endif
  p*=iA.w; float c=cos(iB.x),s2=sin(iB.x); 
  p=vec3(p.x*c-p.z*s2,p.y,p.x*s2+p.z*c); n=vec3(n.x*c-n.z*s2,n.y,n.x*s2+n.z*c);
  p+=iA.xyz;
}
void main(){ vec3 p,n; vL=position; deform(p,n); vW=p; vN=n; vC=color; vP=aPart; vB=iB; vC2=iC; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }
`;
const F_HEAD = /* glsl */`varying vec3 vW,vN,vC,vL; varying vec4 vP,vB,vC2;` + NOISE + LIGHT;
export const time2 = { value: 0 };
function mk(vs, fs, extra = {}, def = {}) {
  const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...U, uT2: time2, ...extra }, defines: def });
  m.depth = new THREE.ShaderMaterial({ vertexShader: vs, uniforms: { uT2: time2, ...extra }, defines: { ...def, DEPTH: 1 }, side: THREE.DoubleSide,
    fragmentShader: def.CREATURE ? NOISE + 'varying vec3 vL;varying vec4 vB;void main(){if(vB.w>0.&&vn(vL.xy*5.+vL.z*4.)<vB.w)discard;gl_FragColor=vec4(1.);}' : 'void main(){gl_FragColor=vec4(1.);}' });
  return m;
}
/** Shadow creatures: iA = xyz+scale, iB = heading, hit, phase, dissolve; iC = stride, shell, swell, lit(+10 if elite). */
export const creatureMat = (eye, lit) => mk(V_INST, F_HEAD + /* glsl */`
uniform vec3 uEye,uLit;
void main(){
  float elite=step(5.,vC2.w), lit=vC2.w-elite*10.; float ds=vB.w; float nz=vn(vL.xy*5.+vL.z*4.);
  if(ds>0.&&nz<ds) discard;
  vec3 n=normalize(vN); vec3 v=normalize(cameraPosition-vW); float fr=pow(1.-max(0.,dot(n,v)),2.5);
  vec3 L=lightAt(vW,n); vec3 base=mix(vec3(.018,.016,.03),uLit*vC*1.6,clamp(lit*1.1,0.,1.)*.55+.05);
  vec3 c=base*L; 
  c+=fr*(uMoon*.5+vec3(.03,.02,.06)); 
  float vein=abs(vn(vL.xy*2.3+vec2(vL.z*2.1,uT*.35))-.5)+.35*abs(vn(vL.zy*5.1-uT*.5)-.5); float burn=lit*smoothstep(.13,.015,vein); c+=burn*vec3(2.6,.75,.14)+lit*fr*vec3(1.1,.4,.1);
  if(vP.x>.5&&vP.x<1.5){ c=uEye*(2.4+.8*sin(uT*3.+vB.z))+lit*.4; }
  if(vP.x>1.5&&vP.x<2.5){ c=uLit*L*1.3+uEye*(fr*1.8+.06); }
  if(vP.x>2.5){ c+=uEye*(vC2.z*vC2.z*3.5*(.6+.4*sin(uT*40.))+.12); }
  c+=elite*(fr*vec3(2.2,1.3,.25)+vec3(.05,.03,0.));
  c=mix(c,vec3(3.2,2.7,2.2),vB.y*.6);
  if(ds>0.) c+=smoothstep(ds+.16,ds,nz)*vec3(5.,1.7,.35);
  gl_FragColor=vec4(fogged(c,vW),1.);
}`, { uEye: { value: new THREE.Color(eye) }, uLit: { value: new THREE.Color(lit) } }, { CREATURE: 1 });

/** Scenery and pickups: vertex coloured; aPart.x > 0 glows. */
export const propMat = (o = {}) => mk(V_INST, F_HEAD + /* glsl */`
uniform float uSpec,uGlowMul;
void main(){
  vec3 n=normalize(vN); vec3 v=normalize(cameraPosition-vW);
  vec3 L=lightAt(vW,n); float nz=.86+.28*vn(vL.xz*3.+vL.y*2.6); vec3 c=vC*L*nz;
  float fr=pow(1.-max(0.,dot(n,v)),3.); c+=fr*uMoon*.35*(1.+uSpec);
  if(vP.x>0.) c+=vC*vP.x*uGlowMul*vB.y;
  gl_FragColor=vec4(fogged(c,vW),1.);
}`, { uSpec: { value: o.spec || 0 }, uGlowMul: { value: 1 } });

const V_OBJ = /* glsl */`
attribute vec4 aPart; attribute vec3 color; varying vec3 vW,vN,vC,vL; varying vec4 vP,vB,vC2;
void main(){ vL=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vC=color; vP=aPart; vB=vec4(0.); vC2=vec4(0.); gl_Position=projectionMatrix*viewMatrix*w; }`;
/** The car and other single objects. aPart.x: 1 headlamp, 2 tail lamp, 3 paint, 4 glass, 5 generic glow. */
export const carMat = () => {
  const m = mk(V_OBJ, F_HEAD + /* glsl */`
uniform vec3 uPaint; uniform float uHead,uTail,uFlash,uGhost;
void main(){
  vec3 n=normalize(vN),v=normalize(cameraPosition-vW),r=reflect(-v,n); int k=int(vP.x+.5);
  vec3 alb=k==3?uPaint*vC:vC; vec3 L=lightAt(vW+n*.6,n)+uAmb*.8+uMoon*.35*max(0.,n.y);
  float fr=pow(1.-max(0.,dot(n,v)),4.); vec3 c=alb*L*1.25;
  float sky=smoothstep(-.1,.9,r.y); vec3 env=mix(vec3(.02),uMoon*1.1+uAmb,sky)+texture2D(uLM,(vW.xz+r.xz*3.-uLMc.xy)/uLMc.z+.5).rgb*.7;
  float gl=k==3?.05+.4*fr:k==4?.4+.5*fr:.02+.15*fr; c+=env*gl; 
  c+=uMoon*pow(max(0.,dot(r,uMoonDir)),60.)*(k==3||k==4?2.2:.2);
  if(k==1) c=uBeamCol*(1.2+uHead*3.6); if(k==2) c=vec3(1.,.05,.03)*(.8+uTail*4.); if(k==5) c=vC*2.4; if(k==6) c=vec3(.15,.3,1.)*(.3+3.5*step(0.,sin(uT*14.))); if(k==7) c=vec3(1.,.06,.05)*(.3+3.5*step(sin(uT*14.),0.));
  c=mix(c,vec3(2.6,.35,.25),uFlash*.55);
  gl_FragColor=vec4(fogged(c,vW),1.);
}`, { uPaint: { value: new THREE.Color('#e8643c') }, uHead: { value: 1 }, uTail: { value: 0 }, uFlash: { value: 0 }, uGhost: { value: 0 } });
  return m;
};
