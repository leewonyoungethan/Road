// Shared uniforms, GLSL library and material factories (stylised toon-ish HDR shading).
import * as T from 'three';import{tex}from'../assets.js';
export const C=h=>new T.Color(h); // hex treated as sRGB -> linear working space
export const U={uTime:{value:0},uSun:{value:new T.Vector3(.4,.6,.3).normalize()},uSunC:{value:C('#fff1d0')},uSky:{value:C('#9cc8ff')},uGnd:{value:C('#6a7a58')},uFog:{value:C('#bcdcf5')},uFogS:{value:C('#fff0c8')},
 uFogP:{value:new T.Vector4(.0011,0,90,.9)},uBloomC:{value:new T.Vector3()},uBloomR:{value:0},uNoise:{value:null},uRock:{value:null},uWind:{value:1},uHero:{value:new T.Vector3()},
 uG1:{value:C('#6fae3c')},uG2:{value:C('#a8cf4a')},uG3:{value:C('#3f8243')},uDirt:{value:C('#b59a6a')},uB1:{value:C('#5f9f3a')},uB2:{value:C('#a8d050')},uFlA:{value:C('#ff9fc4')},uFlB:{value:C('#ffe36b')},uHitC:{value:C('#fff')},uSat:{value:1},
 // open world: region weights (r jeju, g maple, b snow, a cloud), per-region palettes and regions put back to sleep
 uOW:{value:0},uRgT:{value:null},uRP:{value:Array.from({length:24},()=>new T.Color())},uHealA:{value:new T.Vector4()},uHealB:{value:new T.Vector2()}};
export const initTex=()=>{U.uNoise.value=tex.noise;U.uRock.value=tex.rock};
export const LIB=/* glsl */`
uniform float uTime,uBloomR,uWind;uniform vec3 uSun,uSunC,uSky,uGnd,uFog,uFogS,uBloomC,uHero,uG1,uG2,uG3,uDirt,uFlA,uFlB,uB1,uB2;uniform vec4 uFogP,uHealA;uniform vec2 uHealB;uniform float uOW;uniform vec3 uRP[24];uniform sampler2D uNoise,uRock,uRgT;
vec4 regW(vec2 p,out float v,out float k){vec4 t=texture2D(uRgT,p/3072.+.5);k=smoothstep(600.,380.,length(p));t*=1.-k;v=max(0.,1.-k-dot(t,vec4(1.)));return t;}
vec3 fogged(vec3 c,vec3 w){vec3 v=w-cameraPosition;float d=length(v);vec3 r=v/max(d,.001);
 float hf=exp(-max(w.y-uFogP.y,0.)/uFogP.z);float a=1.-exp(-d*uFogP.x*(.35+.9*hf)-pow(d*uFogP.x*.55,2.));
 float s=pow(max(dot(r,uSun)*.5+.5,0.),5.);return mix(c,mix(uFog,uFogS,s*.85),clamp(a,0.,1.)*uFogP.w);}
// flower-bloom wave: 0 outside, 1 inside, plus bright rim at the wavefront
vec3 bloomFld(vec3 c,vec3 w,float k){vec3 a=texture2D(uNoise,w.xz*.0105+w.y*.007).rgb,b=texture2D(uNoise,w.xz*.07+w.y*.05).rgb;float f=smoothstep(.47,.56,a.r+(b.g-.5)*.22);vec3 fl=mix(uFlA,uFlB,smoothstep(.46,.54,a.g+(b.r-.5)*.5))*(.72+.5*b.b);return mix(c,fl,f*k*.85);}
float healed(vec3 w){if(uOW<.5)return 0.;float v,k;vec4 t=regW(w.xz,v,k);float h=v*uHealA.x+t.r*uHealA.y+t.g*uHealA.z+t.b*uHealA.w+t.a*uHealB.x+k*uHealB.y;return h<=.01?0.:h*smoothstep(.44,.6,texture2D(uNoise,w.xz*.0042+w.y*.003).r+.16*h*texture2D(uNoise,w.xz*.03).g);}
vec2 bloomWave(vec3 w){vec2 o=vec2(healed(w)*.9,0.);if(uBloomR<=0.)return o;float d=distance(w,uBloomC)+(texture2D(uNoise,w.xz*.013+w.y*.01).r-.5)*26.;float e=uBloomR-d;return vec2(max(o.x,smoothstep(0.,9.,e)*(uOW>.5?smoothstep(560.,380.,d):1.)),exp(-e*e*.02)*step(-14.,e)*(uOW>.5?smoothstep(520.,380.,d):1.));}
vec3 lit(vec3 al,vec3 N,vec3 V,float ao,float sh,float wrap){float nl=dot(N,uSun);float l=smoothstep(-.12-wrap,.42,nl)*sh;l=mix(l,smoothstep(.0,1.,nl),.25)*mix(.6,1.,sh)*step(-.5,l);
 vec3 amb=mix(uGnd,uSky,N.y*.5+.5)*(.35+.65*ao);float fr=pow(1.-max(dot(N,V),0.),3.5);
 return al*(amb+uSunC*l*(.55+.45*ao))+fr*(uSky*.35*ao+uSunC*.35*l)*(.35+al);}
vec3 groundCol(vec2 p){vec3 n=texture2D(uNoise,p*.0031).rgb;float m=texture2D(uNoise,p*.017).r;vec3 g1=uG1,g2=uG2,g3=uG3;if(uOW>.5){vec3 wn=texture2D(uNoise,p*.011).rgb-.5;float v,k;vec4 t=regW(p+wn.xy*70.,v,k);g1=uRP[0]*v+uRP[4]*t.r+uRP[8]*t.g+uRP[12]*t.b+uRP[16]*t.a+uRP[20]*k;g2=uRP[1]*v+uRP[5]*t.r+uRP[9]*t.g+uRP[13]*t.b+uRP[17]*t.a+uRP[21]*k;g3=uRP[2]*v+uRP[6]*t.r+uRP[10]*t.g+uRP[14]*t.b+uRP[18]*t.a+uRP[22]*k;}
 vec3 c=mix(g1,g2,smoothstep(.38,.68,n.r));c=mix(c,g3,smoothstep(.55,.8,m)*.7);return c*(.92+.16*texture2D(uNoise,p*.09).r);}
`;
const SHV=`#include <common>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
`,SHF=`#include <common>
#include <packing>
uniform bool receiveShadow;
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
`;
export function mat(o){const u=T.UniformsUtils.clone(T.UniformsLib.lights);for(const k in U)u[k]=U[k];Object.assign(u,o.uniforms);
 const m=new T.ShaderMaterial({uniforms:u,lights:o.lights!==false,side:o.side??T.FrontSide,transparent:!!o.transparent,depthWrite:o.depthWrite??true,blending:o.blending??T.NormalBlending,defines:o.defines??{},
  vertexShader:(o.lights!==false?SHV:'#include <common>\n')+LIB+o.vs,fragmentShader:(o.lights!==false?SHF:'#include <common>\n')+LIB+o.fs});if(o.offset){m.polygonOffset=true;m.polygonOffsetFactor=o.offset;m.polygonOffsetUnits=o.offset}return m}
// standard vertex body: outputs vW world pos, vN world normal, vL local pos, vLN local normal
const STDV=`attribute vec4 aMat;
#ifdef VCOL
attribute vec4 aCol;varying vec3 vCol;
#endif
#ifdef USE_INSTANCING
attribute vec4 aInst;
#endif
varying vec3 vW,vN,vL,vLN,vTX,vTY;varying vec4 vM;varying vec4 vI;
void main(){vI=vec4(1.);
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
mat4 mm=modelMatrix;
#ifdef USE_INSTANCING
mm=modelMatrix*instanceMatrix;vI=aInst;
#endif
vec4 worldPosition=mm*vec4(transformed,1.);
#ifdef WARP
WARP
#endif
vec4 mvPosition=viewMatrix*worldPosition;gl_Position=projectionMatrix*mvPosition;
#include <shadowmap_vertex>
float sc=length(mm[0].xyz);vW=worldPosition.xyz;vN=inverseTransformDirection(transformedNormal,viewMatrix);vL=position*sc;vLN=normal;vTX=mm[0].xyz/sc;vTY=mm[1].xyz/length(mm[1].xyz);vM=aMat;
#ifdef VCOL
vCol=pow(aCol.rgb,vec3(2.2));
#endif
}`;
const ROCKF=`varying vec3 vW,vN,vL,vLN,vTX,vTY;varying vec4 vM,vI;uniform vec3 uA,uB,uMo1,uMo2,uGlowC;uniform vec3 uStr,uHitP;uniform float uStK,uGlow,uHit,uMossA,uLush,uScale,uSnow,uDark;
vec3 tri(vec3 p,vec3 w,out vec3 dn){vec3 x=texture2D(uRock,p.zy).rgb,y=texture2D(uRock,p.xz).rgb,z=texture2D(uRock,p.xy).rgb;
 dn=vec3(0.,x.b-.5,x.g-.5)*w.x+vec3(y.g-.5,0.,y.b-.5)*w.y+vec3(z.g-.5,z.b-.5,0.)*w.z;return vec3(x.r*w.x+y.r*w.y+z.r*w.z);}
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float dist=distance(cameraPosition,vW);vec3 w=pow(abs(normalize(vLN)),vec3(4.));w/=w.x+w.y+w.z;
 vec3 d1,d2;float h1=tri(vL*.055*uScale,w,d1).x,h2=tri(vL*.23*uScale+.37,w,d2).x;float nf=1./(1.+dist*.012);vec3 dl=-(d1*.9+d2*1.1*nf);vec3 TZ=cross(vTX,vTY);
 float h=h1*.55+h2*.45;vec2 bw=bloomWave(vW);float lush=max(uLush,bw.x);
 vec3 al=mix(uA,uB,clamp(vM.a*.8+(h1-.5)*.7,0.,1.))*(.55+.85*h);al*=mix(vec3(1.),vec3(.96,.9,.84),smoothstep(.45,.55,fract(vW.y*.06+h1*.5))*.35);al=mix(al*(1.-.6*vM.b),uStr,uStK*smoothstep(.35,.6,vM.b));al*=vI.rgb;
 float ms=vM.g*uMossA+lush*(.55+.5*smoothstep(-.75,.35,N.y));float mk=smoothstep(.42,.56,ms+(h-.5)*.55);
 vec3 nz=texture2D(uNoise,vL.xz*.11+vL.y*.05).rgb;vec3 mo=mix(uMo1,uMo2,smoothstep(.3,.7,nz.r))*(.5+.5*nz.g);mo=mix(mo,mix(uB1,uB2,nz.r)*(.8+.4*nz.g),lush);
 if(lush>.01){vec3 q=vL*.33;float f=max(texture2D(uNoise,q.xz*.5).b*w.y,max(texture2D(uNoise,q.xy*.5).b*w.z,texture2D(uNoise,q.zy*.5).b*w.x));float k=smoothstep(.42,.55,f*1.15)*lush;mo=mix(mo,mix(uFlA,uFlB,step(.52,nz.r))*1.1,k);mo=bloomFld(mo,vW,lush);}
 al=mix(al,mo,mk);N=normalize(N+(vTX*dl.x+vTY*dl.y+TZ*dl.z)*mix(1.25,.5,mk));
 float sh=getShadowMask();vec3 c=lit(al,N,V,vM.r*mix(.8,1.,h),sh,.05);
 float pulse=.7+.3*sin(uTime*2.6+vL.y*.12);if(uGlow>0.){float gz=smoothstep(.42,.6,texture2D(uNoise,vL.xy*.013+vL.z*.009).r+uGlow*.06),gl=smoothstep(.8,1.,vM.b+(h-.5)*.35);c+=uGlowC*(gl*gz*min(uGlow,2.)*pulse*.85+pow(1.-max(dot(N,V),0.),3.)*(.1+.1*min(uGlow,2.)))*(1.-lush);}
 if(uHit>.01){vec3 hp=vW-uHitP;c=mix(c,uGlowC*1.5+.3,uHit*exp(-dot(hp,hp)*.006)*(.35+.5*pow(1.-max(dot(N,V),0.),2.)));}c+=mix(uFlB,uFlA,.4)*bw.y*1.6;
 gl_FragColor=vec4(fogged(c,vW),1.);}`;
export function rockMat(p={}){const d={};if(p.instanced===undefined){}return mat({vs:STDV,fs:ROCKF,defines:d,side:p.side,uniforms:{uA:{value:C(p.a??'#8b8a86')},uB:{value:C(p.b??'#b9b3a4')},uMo1:{value:C(p.m1??'#5f9a3c')},uMo2:{value:C(p.m2??'#9cc548')},uGlowC:{value:C(p.glow??'#ff7a2e')},uGlow:{value:p.g??0},uHit:{value:0},uHitP:{value:new T.Vector3()},uMossA:{value:p.moss??1},uLush:{value:0},uScale:{value:p.scale??1},uStr:{value:C('#232a4e')},uStK:{value:p.stripe??0}}})}
// vertex-coloured (hero, pavilion, totem)
export function colMat(p={}){return mat({vs:STDV,defines:{VCOL:1},uniforms:{uTint:{value:C('#fff')},uHit:{value:0},uRim:{value:p.rim??.5},uA1:{value:C('#1d5f6e')},uA2:{value:C('#1d5f6e')}},fs:`varying vec3 vW,vN,vL,vLN,vTX,vTY,vCol;varying vec4 vM,vI;uniform vec3 uTint,uA1,uA2;uniform float uHit,uRim;
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float sh=getShadowMask();vec3 al=vCol;float k=1.-smoothstep(.02,.07,distance(al,uA1));al=mix(al,uA2,k);al*=uTint*(.93+.12*texture2D(uNoise,vL.xy*3.+vL.z).g);vec3 c=lit(al,N,V,vM.r,sh,.12);
 float f=pow(1.-max(dot(N,V),0.),3.);c+=f*uSunC*uRim*(.3+.7*sh)*(.4+al);c=mix(c,vec3(2.,1.6,1.2),uHit*(.3+.7*f));gl_FragColor=vec4(fogged(c,vW),1.);}`})}
// glowing core / crystal
export function glowMat(p={}){return mat({vs:STDV,uniforms:{uC1:{value:C(p.c1??'#ff5a2a')},uC2:{value:C(p.c2??'#ffe08a')},uPow:{value:p.pow??1},uHit:{value:0}},fs:`varying vec3 vW,vN,vL,vLN,vTX,vTY;varying vec4 vM,vI;uniform vec3 uC1,uC2;uniform float uPow,uHit;
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float f=1.-max(dot(N,V),0.);float fa=.5+.5*dot(normalize(vLN),vec3(.4,.8,.3));float sp=pow(max(dot(reflect(-uSun,N),V),0.),24.);
 vec3 c=mix(uC1*(.55+.9*fa),uC2,pow(f,1.7))*uPow*vI.rgb;c+=uC2*(.25+.35*sin(uTime*4.+vL.y))*uPow*.5+sp*1.5;c=mix(c,vec3(3.),uHit);gl_FragColor=vec4(fogged(c,vW),1.);}`})}
