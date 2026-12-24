import * as THREE from 'three';
// One set of uniforms shared by every material, so the whole world is lit by the same few lights.
export const NL = 10;
export const U = {
  uTime: { value: 0 }, uZenith: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() },
  uSunDir: { value: new THREE.Vector3(0, .05, -1) }, uSunUp: { value: 0 }, uStars: { value: 1 }, uKeyDir: { value: new THREE.Vector3(.4, .8, .3).normalize() }, uKeyCol: { value: new THREE.Color() }, uAmb: { value: 1 },
  uHeadPos: { value: new THREE.Vector3() }, uHeadDir: { value: new THREE.Vector3(0, 0, -1) }, uHeadCol: { value: new THREE.Color(1, .9, .7) }, uHeadCone: { value: new THREE.Vector2(.93, .985) }, uHeadRange: { value: 60 },
  uLP: { value: Array.from({ length: NL }, () => new THREE.Vector4()) }, uLC: { value: Array.from({ length: NL }, () => new THREE.Vector3()) },
  uFog: { value: .0032 }, uWet: { value: .3 }, uFlashK: { value: 1 },
};
export const SKY = /* glsl */`
uniform float uTime,uSunUp,uStars; uniform vec3 uZenith,uMid,uHorizon,uSunCol,uSunDir;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=0.,s=.5;for(int i=0;i<4;i++){a+=s*vn(p);p=p*2.03+7.1;s*=.5;}return a;}
vec3 skyBase(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHorizon,uMid,smoothstep(0.,.2,y));c=mix(c,uZenith,smoothstep(.12,.62,y));
 float s=max(dot(d,uSunDir),0.);c+=uSunCol*(pow(s,6.)*.28+pow(s,48.)*.45)*uSunUp;return c;}
`;
const LIT_V = /* glsl */`
attribute vec3 acol; attribute vec4 aux;
#ifdef USE_INSTANCING
attribute vec4 iTint; attribute vec2 iAnim;
#endif
uniform float uTime; uniform vec4 uTint; uniform vec2 uAnim;
varying vec3 vP,vN,vC,vL; varying vec4 vA; varying vec4 vT;
void main(){
 vec3 p=position; vec4 T=uTint; vec2 an=uAnim;
#ifdef USE_INSTANCING
 T=iTint; an=iAnim;
#endif
 if(aux.y!=0.){ if(aux.w>3.5) p.y+=sin(uTime*an.x+an.y)*aux.y; else {float s=sin(uTime*an.x+an.y+aux.z);p.z+=s*aux.y;p.y+=max(0.,cos(uTime*an.x+an.y+aux.z))*abs(aux.y)*.35;} }
 mat4 M=modelMatrix;
#ifdef USE_INSTANCING
 M=modelMatrix*instanceMatrix;
#endif
 vec4 w=M*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(M)*normal); vC=acol; vA=aux; vT=T; vL=position; gl_Position=projectionMatrix*viewMatrix*w;
}`;
const LIGHTS = /* glsl */`
#define NL ${NL}
uniform vec3 uKeyDir,uKeyCol,uHeadPos,uHeadDir,uHeadCol; uniform vec2 uHeadCone; uniform float uHeadRange,uAmb,uFog; uniform vec4 uLP[NL]; uniform vec3 uLC[NL];
float headlight(vec3 p,out vec3 L){L=uHeadPos-p;float d=length(L);L/=d;float c=dot(-L,uHeadDir);return smoothstep(uHeadCone.x,uHeadCone.y,c)*smoothstep(uHeadRange,uHeadRange*.25,d)*(1.+6./(1.+d*.25));}
vec3 lightAll(vec3 p,vec3 n){vec3 a=mix(uHorizon*.35,uMid*.9+uZenith*.7,n.y*.5+.5)*uAmb;a+=uKeyCol*max(dot(n,uKeyDir),0.);
 a+=uSunCol*uSunUp*max(dot(n,normalize(uSunDir+vec3(0,.25,0))),0.)*.8;
 vec3 L;float h=headlight(p,L);a+=uHeadCol*h*(max(dot(n,L),0.)*.8+.12);
 for(int i=0;i<NL;i++){vec3 q=uLP[i].xyz-p;float r=uLP[i].w;float d=length(q);if(d<r){float f=1.-d/r;a+=uLC[i]*f*f*(max(dot(n,q/max(d,.01)),0.)*.8+.2);}}float l=max(a.r,max(a.g,a.b));return a*(l>2.2?(2.2+(l-2.2)*.25)/l:1.);}
vec3 fog(vec3 c,vec3 p){vec3 v=p-cameraPosition;float d=length(v);v/=d;float f=1.-exp(-pow(d*uFog,1.7));f*=mix(1.,.55,smoothstep(0.,.25,v.y));return mix(c,skyBase(normalize(vec3(v.x,max(v.y,.0),v.z))),clamp(f,0.,1.));}
`;
const LIT_F = /* glsl */`
precision highp float;
${SKY}${LIGHTS}
uniform vec3 uRim; uniform float uRimK,uFlashK; varying vec3 vP,vN,vC,vL; varying vec4 vA; varying vec4 vT;
void main(){
 vec3 n=normalize(vN),V=normalize(cameraPosition-vP); vec3 base=vC; float emi=vA.x; float gloss=0.;
 if(uRimK<=0.) base*=vT.rgb;
 if(vA.w>.5&&vA.w<1.5){ // window facade
  float u=abs(n.x)>.5?vL.z:vL.x;vec2 g=vec2(u*.42,vL.y*.36);vec2 id=floor(g),f=fract(g);float r=h21(id+floor(vL.x*.05)*7.);float w=step(.18,f.x)*step(f.x,.82)*step(.25,f.y)*step(f.y,.78)*step(abs(n.y),.5);
  vec3 wc=mix(vec3(1.,.72,.35),mix(vec3(.3,.9,1.),vec3(1.,.3,.75),step(.5,fract(r*17.))),step(.72,fract(r*7.)));float on=step(.66,r)*(.6+.4*step(.03,fract(r*91.+uTime*.05)));
  base=mix(base,wc*wc*.34,w*on);emi=max(emi,w*on);base=mix(base,vec3(.02,.03,.06),w*(1.-on));
 } else if(vA.w>1.5&&vA.w<2.5){ vec2 g=floor(vL.xy*9.);float s=h21(g+floor(uTime*24.));float bar=smoothstep(.0,.3,abs(fract(vL.y*.18+uTime*.4)-.5));base=mix(vec3(.5,.75,1.),vec3(1.,.4,.8),step(.93,s))*(.25+s*.8)*bar;emi=1.; }
 else if(vA.w>2.5&&vA.w<3.5) gloss=1.;
 vec3 c=base*lightAll(vP,n);
 if(gloss>0.){vec3 R=reflect(-V,n);float fr=.08+.92*pow(1.-max(dot(n,V),0.),4.);c+=skyBase(normalize(vec3(R.x,abs(R.y),R.z)))*fr*1.1;c+=uKeyCol*pow(max(dot(R,uKeyDir),0.),40.)*2.;}
 c=mix(c,base*2.6,clamp(emi,0.,1.))+base*max(emi-1.,0.)*2.;
 if(uRimK>0.){float r=pow(1.-max(dot(n,V),0.),3.2);c*=.35+emi*.65;c+=vT.rgb*(r*uRimK+.012);c=mix(c,vec3(1.6,1.5,1.4),vT.a*.75*uFlashK);} else c=mix(c,vec3(2.),vT.a*.6*uFlashK);
 gl_FragColor=vec4(fog(c,vP),1.);
}`;
export function litMaterial(o = {}) {
  return new THREE.ShaderMaterial({ vertexShader: LIT_V, fragmentShader: LIT_F, side: o.side ?? THREE.FrontSide, uniforms: { ...U, uTint: { value: new THREE.Vector4(1, 1, 1, 0) }, uAnim: { value: new THREE.Vector2(0, 0) }, uRim: { value: new THREE.Color() }, uRimK: { value: o.rim || 0 } } });
}
export function roadMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: `attribute vec2 ruv;varying vec2 vR;varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vR=ruv;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: /* glsl */`precision highp float;${SKY}${LIGHTS} uniform float uWet; varying vec2 vR; varying vec3 vP;
    void main(){ vec2 r=vR; float n=vn(r*vec2(3.,1.2)),g=h21(floor(r*14.)); float big=fbm(r*vec2(.12,.05)); float lane=abs(fract((r.x+12.6)/4.2)-.5)*4.2;
     vec3 c=vec3(.052,.055,.066)*(.8+n*.35+g*.16+big*.35); c*=1.-.28*smoothstep(1.25,.75,abs(lane-1.1));
     float px=fwidth(r.x); float crack=smoothstep(.035,.0,abs(fbm(r*vec2(.35,.16)+3.)-.5))*.5; c*=1.-crack;
     float edge=smoothstep(.16+px,.16,abs(abs(r.x)-12.5)); float w=2.1-lane; float dash=smoothstep(.09+px,.09,w)*step(fract(r.y/12.),.42)*step(abs(r.x),11.); float wear=smoothstep(.2,.55,vn(r*vec2(5.,2.)));
     float mid=smoothstep(.09+px,.09,abs(abs(r.x)-.22)); vec3 paint=vec3(.62,.62,.58)*max(edge,dash*(1.-step(abs(r.x),1.)))*wear; paint+=vec3(.75,.46,.08)*mid*wear; c=mix(c,paint,clamp(max(max(edge,dash*(1.-step(abs(r.x),1.))),mid)*wear,0.,1.));
     vec3 N=vec3((vn(r*vec2(6.,2.4))-.5)*.05,1.,(vn(r*vec2(6.,2.4)+9.)-.5)*.05); N=normalize(N); vec3 V=normalize(cameraPosition-vP),R=reflect(-V,N);
     vec3 o=c*lightAll(vP,vec3(0,1,0)); float puddle=smoothstep(.5,.62,big+uWet*.22)*uWet; float fr=pow(1.-max(dot(N,V),0.),4.); float refl=mix(.10,1.,fr)*(uWet*.35+puddle*.65);
     o+=skyBase(normalize(vec3(R.x,abs(R.y)+.02,R.z)))*refl;
     for(int i=0;i<NL;i++){vec3 q=uLP[i].xyz-vP;float d=length(q);float rr=uLP[i].w*2.2;if(d<rr){vec3 L=q/d;vec3 H=normalize(L+V);float s=pow(max(dot(vec3(0,1,0),H),0.),60.);o+=uLC[i]*s*(1.-d/rr)*(.25+refl*1.6);}}
     float cat=smoothstep(.13,.05,length(vec2(abs(r.x)-12.1,(fract(r.y/12.)-.5)*12.*.5))); vec3 hl; float hh=headlight(vP,hl); o+=vec3(1.,.55,.15)*cat*(.35+hh*2.);
     gl_FragColor=vec4(fog(o,vP),1.); }` });
}
export function skyMaterial() {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U }, vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader: /* glsl */`precision highp float;${SKY} varying vec3 vD; void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d);
     if(d.y>0.){ vec2 q=d.xz/(d.y+.12); vec2 g=q*46.; vec2 id=floor(g); float r=h21(id); vec2 f=fract(g)-.5; float st=smoothstep(.09*r,.0,length(f+(vec2(h21(id+3.),h21(id+5.))-.5)*.6))*step(.86,r); c+=vec3(.8,.9,1.)*st*uStars*(.6+.4*sin(uTime*2.+r*90.))*smoothstep(.02,.25,d.y)*1.3;
      c+=vec3(.22,.26,.5)*pow(fbm(q*vec2(.7,1.9)+4.),3.)*uStars*.55*smoothstep(.1,.5,d.y);
      vec3 md=normalize(vec3(-.42,.36,-.83)); float m=dot(d,md); float disc=smoothstep(.99925,.99945,m)*(1.-smoothstep(.9990,.9996,dot(d,normalize(md+vec3(.017,.010,0))))); c+=vec3(1.,.96,.85)*(disc*2.2+pow(max(m,0.),900.)*.35+pow(max(m,0.),60.)*.07)*uStars;
      float cl=fbm(vec2(q.x*.9+uTime*.006,q.y*2.6)); cl=smoothstep(.46,.86,cl)*smoothstep(.015,.14,d.y)*smoothstep(.9,.25,d.y); float s=max(dot(d,uSunDir),0.); c=mix(c,uHorizon*(.55+.7*pow(s,4.)*uSunUp)+uMid*.35,cl*.6); }
     float sd=dot(d,uSunDir); c+=uSunCol*smoothstep(.9962,.9968,sd)*uSunUp*2.2*smoothstep(-.02,.004,d.y);
     gl_FragColor=vec4(c,1.); }` });
}
// The Night: a storm front with eyes. Seen in the mirror, on the title screen, and when it catches you.
export function nightMaterial() {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { ...U, uNear: { value: 0 }, uFace: { value: 1 }, uFaceX: { value: 0 } }, vertexShader: `varying vec2 vU;varying vec3 vP;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: /* glsl */`precision highp float;${SKY} uniform float uNear,uFace,uFaceX; varying vec2 vU; varying vec3 vP;
     float eye(vec2 p,float seed,out float g){vec2 id=floor(p);vec2 f=fract(p)-.5;float r=h21(id+seed);float open=smoothstep(.0,.25,sin(uTime*(.25+r*.5)+r*40.)-.1+uNear*.5);float s=.2+.22*h21(id+8.);f+=(vec2(h21(id+1.+seed),h21(id+2.+seed))-.5)*(.98-2.*s);vec2 q=f/s;float lid=1.-pow(abs(q.x),2.);float w=.42*open*lid;float e=smoothstep(.06,-.02,abs(q.y)-w)*step(abs(q.x),1.)*step(.62,r)*step(.03,open);float pu=smoothstep(.17,.12,length(q-vec2(sin(uTime*.6+r*9.)*.25,0.)));g=smoothstep(1.,.0,length(q))*step(.62,r)*open;return e*(1.-pu);}
     void main(){ vec2 u=vec2(vU.x*9.,vU.y*2.6); float t=uTime*.16; float n=fbm(u*1.6+vec2(fbm(u*2.+t),-t*2.6)); float n2=fbm(u*3.6-vec2(t*1.4,t*3.4)+n*2.);
      float a=smoothstep(.98,.42,vU.y+(n-.5)*.75); vec3 c=vec3(.006,.004,.014); c+=vec3(.16,.05,.32)*pow(n2,2.6)*1.5; c+=vec3(.55,.2,.95)*smoothstep(.06,.0,abs(n-.46))*.13; c+=uHorizon*smoothstep(.45,.95,vU.y+(n-.5)*.5)*.35;
      float g,g2;float e=eye(vec2(vU.x*16.,vU.y*4.5),0.,g);e+=eye(vec2(vU.x*7.+.3,vU.y*2.2+.4),5.,g2);c+=vec3(1.,.93,.8)*e*(1.5+uNear)+vec3(.8,.15,.3)*(g+g2)*.10;
      if(uFace>.01){ vec2 f=(vU-vec2(.5+uFaceX,.40))*vec2(5.5,1.); f+=(vec2(fbm(f*9.+t*2.),fbm(f*9.-t*2.+5.))-.5)*.022; float sx=abs(f.x); vec2 q=vec2(sx-.17,f.y-.045); q=mat2(.93,-.36,.36,.93)*q; float bl=smoothstep(.0,.06,abs(sin(uTime*.37))); float lid=(.036*bl)*(1.-pow(min(abs(q.x)/.105,1.),2.)); float ey=smoothstep(.006,-.004,abs(q.y+.010)-lid)*step(abs(q.x),.105);
       float pu=smoothstep(.019,.014,length((q-vec2(-.015+sin(uTime*.5)*.02,-.008))*vec2(1.5,.75))); float my=-.115+sx*sx*1.05; float th=.034*(1.-pow(min(sx/.27,1.),2.)); float mo=smoothstep(.005,-.003,abs(f.y-my)-th)*step(sx,.27); float tooth=smoothstep(.0,.12,abs(fract(sx*17.)-.5)-.04); float halo=exp(-length(q*vec2(1.,1.9))*15.)+exp(-abs(f.y-my)*24.)*smoothstep(.34,.1,sx)*.7;
       c=mix(c,vec3(.004,.002,.012),uFace*smoothstep(.62,.15,length(f*vec2(1.,1.5)))*.85); c+=uFace*(vec3(1.,.8,.48)*1.15*(ey*(1.-pu)+mo*tooth)+vec3(1.,.32,.12)*halo*.42); }
      gl_FragColor=vec4(c,a*smoothstep(0.,.05,vU.x)*smoothstep(1.,.95,vU.x)); }` });
}
// ---------- fullscreen passes ----------
export const FSQ_V = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export const DOWN_F = `precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float first;vec3 s(vec2 o){vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(24.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.75,1.5,l);}return c;}
void main(){vec3 c=s(vec2(0))*.25;c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625;gl_FragColor=vec4(c,1.);}`;
export const UP_F = `precision highp float;varying vec2 vUv;uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,vUv+vec2(x,y)*px).rgb*w;}gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.*k,1.);}`;
export const FINAL_F = /* glsl */`precision highp float;varying vec2 vUv;uniform sampler2D tScene,tBloom,tMirror;uniform vec4 mirror;uniform float mirrorOn,bloom,uTime,aspect,speed,hurt,dread,ca,fade,flash,gray,grain;uniform vec3 flashCol;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 c=vUv-.5;float r2=dot(c*vec2(aspect,1.),c*vec2(aspect,1.));vec2 dir=c*r2;vec3 col=vec3(0.);
 float sp=speed*.05;
 if(sp>.001){float j=h(vUv*917.+uTime);for(int i=0;i<6;i++){float k=(float(i)+j)/6.;vec2 o=dir*sp*k*3.;col+=vec3(texture2D(tScene,vUv-o-dir*ca).r,texture2D(tScene,vUv-o).g,texture2D(tScene,vUv-o+dir*ca).b);}col/=6.;}
 else col=vec3(texture2D(tScene,vUv-dir*ca).r,texture2D(tScene,vUv).g,texture2D(tScene,vUv+dir*ca).b);
 col+=texture2D(tBloom,vUv).rgb*bloom;
 col=mix(col,vec3(dot(col,vec3(.3,.6,.1))),gray);
 col=aces(col*1.12);col=pow(col,vec3(1./2.2));col=mix(col,col*col*(3.-2.*col),.32);
 float v=smoothstep(.95,.22,r2*1.15);col*=mix(.62,1.,v);
 col=mix(col,vec3(.75,.03,.07),hurt*smoothstep(.12,.75,r2)*.75);
 if(dread>.0){float a=atan(c.y,c.x*aspect);float n=vn(vec2(a*5.,uTime*.7))*.5+vn(vec2(a*13.,uTime*1.5+9.))*.3;float e=smoothstep(1.62-dread*1.0,1.95-dread*.95,sqrt(r2)*1.35+n*.55)*smoothstep(0.,.15,dread);col=mix(col,vec3(.012,.0,.03),clamp(e,0.,1.));col+=vec3(.35,.08,.6)*smoothstep(.0,.5,e)*smoothstep(1.,.5,e)*.35*dread;}
 if(mirrorOn>.5){vec2 m=(vUv-mirror.xy)/mirror.zw;if(m.x>0.&&m.x<1.&&m.y>0.&&m.y<1.){vec2 q=abs(m-.5)*mirror.zw*vec2(aspect,1.);vec2 hs=mirror.zw*vec2(aspect,1.)*.5;float rad=.018;float d=length(max(q-hs+rad,0.))-rad;float in_=smoothstep(.0,-.002,d);vec3 mc=aces(texture2D(tMirror,vec2(1.-m.x,m.y)).rgb*1.5);mc=pow(mc,vec3(1./2.2));mc*=.85+.25*m.y;mc=mix(mc,vec3(.02,.02,.03),smoothstep(-.007,-.004,d));col=mix(col,mc,in_);}}
 col+=(h(vUv*vec2(1921.,1083.)+fract(uTime)*7.)-.5)*grain;col=mix(col,flashCol,flash);gl_FragColor=vec4(col*fade,1.);}`;
// ---------- effects batch: every particle, beam, telegraph and trail is a quad with a pattern id ----------
export const FX_V = `attribute vec4 qc;attribute vec4 qu;varying vec4 vC;varying vec4 vU;varying vec3 vP;void main(){vC=qc;vU=qu;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
export const FX_F = /* glsl */`precision highp float;${SKY} uniform float uK; varying vec4 vC,vU;varying vec3 vP;
void main(){vec2 u=vU.xy*2.-1.;float k=vU.z,p=vU.w,a=0.;vec3 c=vC.rgb;float r=length(u);
 if(k<.5){a=pow(max(1.-r,0.),2.2);} // glow
 else if(k<1.5){float e=1.-abs(u.x);a=pow(max(e,0.),1.5);c+=vec3(1.)*pow(max(e,0.),8.)*p;} // beam / streak
 else if(k<2.5){float ring=smoothstep(.06,.0,abs(r-.95));float fill=step(r,p)*step(r,.95);float hat=step(.5,fract((vU.x+vU.y)*7.-uTime*1.6));a=(ring+fill*.55+step(r,.95)*(.12+hat*.10));} // telegraph circle
 else if(k<3.5){float e=smoothstep(.10,.0,abs(abs(u.x)-.93));float hat=step(.55,fract(vU.y*.12+abs(u.x)*.35-uTime*2.2));a=e+step(abs(u.x),p)*.42+hat*.15;} // telegraph lane
 else if(k<4.5){a=smoothstep(.14,.0,abs(r-.84))*(1.-p*.2);c+=vec3(.6)*a*a;} // shock ring
 else if(k<5.5){float n=fbm(vU.xy*3.+p*7.);a=smoothstep(1.,.15,r+(n-.5)*.9);} // smoke
 else if(k<6.5){float n=fbm(u*2.2+vec2(p*3.,uTime*.9));float n2=fbm(u*4.-uTime*.7);a=smoothstep(1.,.5,r+(n-.5)*.5)*(.35+n2*.9)+smoothstep(.12,.0,abs(r-.9))*.5;} // burning pool
 else if(k<7.5){float n=fbm(u*2.4+p);a=smoothstep(.95,.75,r+(n-.5)*.35);} // tar / shadow
 else if(k<8.5){float d=abs(u.x)+abs(u.y);a=smoothstep(1.,.55,d);c+=smoothstep(.55,.1,d)*.8;} // ember diamond
 else if(k<9.5){float n=fbm(vec2(u.x*2.,vU.y*5.-uTime*7.)+p);a=smoothstep(1.,.1,abs(u.x)+vU.y*.25)*(1.-vU.y)*(.35+n*1.3);c=mix(c,vec3(1.,.9,.6),smoothstep(.55,.0,vU.y)*.6);} // flame cone
 else {float e=smoothstep(1.,.25,abs(u.x));a=e*(1.-vU.y)*(1.-vU.y)*(.75+.25*vn(vec2(vU.y*9.-uTime*2.,u.x*3.)));} // light cone
 a*=vC.a*uK; if(a<.003)discard; gl_FragColor=vec4(c,a);}`;
