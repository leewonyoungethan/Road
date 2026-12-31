import * as THREE from 'three';
import { U, NOISE, LIGHT } from './shaders.js';
import { ROAD } from '../core/roads.js';

const f = (n) => Number(n).toFixed(5);
export const ROADS = /* glsl */`
float rX(float k,float z){ float e=1.; float a=k*2.4,b=k*1.3; if(abs(k)<.5){e=min(1.,abs(z)/90.);a=0.;b=0.;} return k*${f(ROAD.S)}+e*(${f(ROAD.A1)}*sin(z*${f(ROAD.F1)}+a)+${f(ROAD.A2)}*sin(z*${f(ROAD.F2)}+b)); }
float rZ(float k,float x){ return (k+.5)*${f(ROAD.S)}+${f(ROAD.A1)}*sin(x*${f(ROAD.F1)}+k*1.7+1.)+${f(ROAD.A2)}*sin(x*${f(ROAD.F2)}+k*3.1); }
vec4 roads(vec2 p){ // x,y: signed distance to the nearest north-south / east-west road
  float kx=floor(p.x/${f(ROAD.S)}+.5),kz=floor(p.y/${f(ROAD.S)}); float a=1e9,b=1e9;
  for(int i=-1;i<=1;i++){ float k=kx+float(i); float x=rX(k,p.y),s=(rX(k,p.y+.5)-x)*2.; float d=(p.x-x)/sqrt(1.+s*s); if(abs(d)<abs(a)) a=d;
    float q=kz+float(i); float z=rZ(q,p.x),t=(rZ(q,p.x+.5)-z)*2.; d=(p.y-z)/sqrt(1.+t*t); if(abs(d)<abs(b)) b=d; }
  return vec4(a,b,min(abs(a),abs(b)),0.); }
`;
export class Ground {
  constructor() {
    this.u = { ...U, uG: { value: new THREE.Color() }, uG2: { value: new THREE.Color() }, uR: { value: new THREE.Color() }, uKind: { value: 0 } };
    const g = new THREE.PlaneGeometry(260, 260); g.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u,
      vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec3 vW; uniform vec3 uG,uG2,uR; uniform float uKind;${NOISE}${LIGHT}${ROADS}
void main(){
  vec2 p=vW.xz; vec4 rd=roads(p+(vn(p*.6)-.5)*.07); float W=${f(ROAD.W)}; float road=smoothstep(W+.3,W-.25,rd.z+(vn(p*1.3)-.5)*.7);
  float n1=fbm(p*.09),n2=fbm(p*.9),n3=vn(p*7.); 
  vec3 g=mix(uG2,uG,smoothstep(.3,.65,n1))*(.62+.75*n2)*(.85+.3*n3); float spec=0.;
  float hN=fbm(p*.55); vec2 gr=vec2(fbm(p*.55+vec2(.12,0.))-hN,fbm(p*.55+vec2(0.,.12))-hN)*-5.5;
  if(uKind>.5&&uKind<1.5){ float rip=sin(dot(p,vec2(1.6,.7))*2.2+fbm(p*.25)*9.); gr+=vec2(1.6,.7)*rip*.09; g*=1.+rip*.07; }
  if(uKind>1.5&&uKind<2.5){ gr*=.6; spec=.25; }
  if(uKind>2.5){ vec2 t=abs(fract(p/3.)-.5); float j=smoothstep(.46,.49,max(t.x,t.y)); g=mix(uG,uG2,.5+.5*step(.5,h21(floor(p/3.)))*.6)*(.7+.5*n2)*(1.-j*.5); gr*=.25; spec=.35*smoothstep(.45,.6,fbm(p*.16+3.)); }
  float shoulder=smoothstep(W+2.6,W+.2,rd.z)*(1.-road); g=mix(g,mix(uR,uG2,.5)*(.6+.7*n2)*(.7+.6*n3),shoulder*.7);
  // asphalt
  vec3 a=uR*(.72+.35*n2+.3*(n3-.5)+.18*vn(p*22.)); float crack=smoothstep(.035,.0,abs(vn(p*.7+9.)-.5))*smoothstep(.45,.6,vn(p*.13)); a*=1.-crack*.45;
  bool ns=abs(rd.x)<abs(rd.y); float d=ns?rd.x:rd.y,al=ns?p.y:p.x; float cross_=step(max(abs(rd.x),abs(rd.y)),W+1.5);
  float wear=.45+.55*smoothstep(.35,.6,fbm(p*.8+4.)); float line=smoothstep(.13,.06,abs(abs(d)-W+.75))*(1.-cross_); float dash=smoothstep(.12,.06,abs(d))*step(fract(al/9.),.52)*(1.-cross_);
  float tyre=smoothstep(.55,.1,abs(abs(abs(d)-2.7)-.85)); a*=1.-tyre*.17;
  vec3 paint=vec3(.75,.74,.7)*line+vec3(.85,.6,.16)*dash; a=mix(a,paint,(line+dash)*wear*.85);
  float wet=uKind>2.5?smoothstep(.42,.6,fbm(p*.11+1.)):uKind>1.5?smoothstep(.45,.62,fbm(p*.09+2.)):0.; 
  if(uKind>1.5&&uKind<2.5) a=mix(a,vec3(.5,.62,.75)*(.6+.5*n2),wet*.3+.12);
  g=mix(g,a,road); spec=mix(spec,.1+wet*.8,road); gr*=1.-road*.88;
  vec3 n=normalize(vec3(gr.x,1.,gr.y)); vec3 L=lightAt(vW,n); vec3 c=g*L;
  float bm=beamMask(p); c+=paint*road*wear*bm*uBeamCol*uBeam2.y*.45*shadowAt(vW,.05);
  if(spec>.01){ vec3 v=normalize(vW-cameraPosition); vec3 r=reflect(v,normalize(vec3(gr.x*.35,1.,gr.y*.35))); vec2 off=r.xz/max(.15,r.y); 
    vec3 rl=vec3(0.); for(int i=1;i<=4;i++) rl+=texture2D(uLM,(p+off*float(i)*.8-uLMc.xy)/uLMc.z+.5).rgb; c+=rl*.13*spec*(1.+road); c+=uBeamCol*uBeam2.y*spec*.35*beamMask(p+off*1.6)*(.5+.5*n3)*shadowAt(vW,.05); c+=uMoon*spec*.10; }
  if(uKind>1.5&&uKind<2.5){ float sp=step(.985,h21(floor(p*9.)))*step(.5,sin(uT*2.+h21(floor(p*9.)+3.)*60.)); c+=sp*L*1.4*(1.-road); }
  gl_FragColor=vec4(fogged(c,vW),1.);
}` }));
    this.mesh.frustumCulled = false;
    // grass / pebbles: a wrapped field of blades, placed entirely on the GPU
    const N = 5200, bl = new THREE.InstancedBufferGeometry(); bl.setAttribute('position', new THREE.Float32BufferAttribute([-0.07, 0, 0, 0.07, 0, 0, 0.02, 0.62, 0.05, 0.03, 0, -0.07, 0.03, 0, 0.09, -0.12, 0.45, 0.02], 3));
    const o = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const c = (i % 5) / 5, k = Math.floor(i / 5); o.set([(Math.sin(k * 12.9898) * 43758.5453 % 1) * 68 + Math.cos(i * 2.4) * c * 1.2, (Math.sin(k * 78.233) * 12543.123 % 1) * 68 + Math.sin(i * 2.4) * c * 1.2, i * 1.7, 0.5 + Math.random() * 0.9], i * 4); }
    bl.setAttribute('iO', new THREE.InstancedBufferAttribute(o, 4)); bl.instanceCount = N;
    this.gu = { ...U, uGr: { value: new THREE.Color('#4c6b4a') } };
    this.grass = new THREE.Mesh(bl, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.gu, vertexShader: `attribute vec4 iO; varying vec3 vW; varying float vH; uniform float uT; uniform vec3 uCar;${ROADS}
void main(){ vec2 b=mod(iO.xy-uCar.xz+34.,68.)-34.+uCar.xz; float s=iO.w*smoothstep(${f(ROAD.W + 0.6)},${f(ROAD.W + 2.2)},roads(b).z); vec3 p=position*s; float c=cos(iO.z),q=sin(iO.z); p=vec3(p.x*c-p.z*q,p.y,p.x*q+p.z*c);
 float w=sin(uT*1.8+b.x*.35+b.y*.2)*.16*p.y; vec2 d=b-uCar.xz; float l=length(d); vec2 push=d/max(l,.1)*smoothstep(3.2,1.,l)*p.y*1.2; p.xz+=vec2(w)+push; p.y*=1.-.6*smoothstep(3.,1.,l); vW=vec3(b.x+p.x,p.y,b.y+p.z); vH=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: `varying vec3 vW; varying float vH; uniform vec3 uGr;${NOISE}${LIGHT} void main(){ gl_FragColor=vec4(fogged(uGr*(.35+vH*1.3)*lightAt(vW,vec3(0.,1.,0.))*1.25,vW),1.); }` }));
    this.grass.frustumCulled = false;
  }
  theme(id, pal) {
    this.u.uG.value.set(pal.ground); this.u.uG2.value.set(pal.ground2); this.u.uR.value.set(pal.road); this.u.uKind.value = { pine: 0, desert: 1, snow: 2, city: 3 }[id];
    this.gu.uGr.value.set({ pine: '#55785a', desert: '#8a7048', snow: '#8a9db3', city: '#39404f' }[id]); this.grass.geometry.instanceCount = { pine: 5200, desert: 1300, snow: 1500, city: 900 }[id];
  }
  follow(x, z) { this.mesh.position.set(Math.round(x), 0, Math.round(z)); }
}

/** Dust, snow, rain and ash. Purely GPU animated; motes light up when a beam crosses them. */
export class Weather {
  constructor() {
    const N = 2600, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const o = new Float32Array(N * 4); for (let i = 0; i < o.length; i++) o[i] = Math.random(); g.setAttribute('iO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = N;
    this.u = { ...U, uK: { value: 0 }, uV: { value: new THREE.Vector3() }, uSz: { value: 0.05 }, uCol: { value: new THREE.Color() }, uBase: { value: 0.1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader: `attribute vec4 iO; varying vec3 vC; varying vec2 vU; uniform vec3 uV,uCol; uniform float uK,uSz,uBase;${NOISE}${LIGHT}
void main(){ vec3 B=vec3(60.,14.,52.); vec3 b=iO.xyz*B+uV*uT*(.7+.6*iO.w); b.x+=sin(uT*.7+iO.w*40.)*.8; b.z+=cos(uT*.6+iO.x*50.)*.8; vec3 c0=uCar+vec3(0.,0.,3.); vec3 p; p.xz=mod(b.xz-c0.xz+B.xz*.5,B.xz)-B.xz*.5+c0.xz; p.y=mod(b.y,B.y);
 vU=position.xy; vec4 v=viewMatrix*vec4(p,1.); vec2 q=position.xy*uSz*(.5+iO.w); if(uK>2.5){ q=vec2(position.x*.012,position.y*.42); } v.xy+=q; 
 float lit=beamMask(p.xz)*smoothstep(4.,.5,p.y)*uBeam2.y; vec3 L=uCol*uBase+uBeamCol*lit*.9+texture2D(uLM,(p.xz-uLMc.xy)/uLMc.z+.5).rgb*exp(-p.y*.3)*.5; vC=L*smoothstep(0.,1.,p.y+.3)*(1.-uDawn*.7); gl_Position=projectionMatrix*v; }`,
      fragmentShader: 'varying vec3 vC;varying vec2 vU;void main(){float r=length(vU);gl_FragColor=vec4(vC*smoothstep(1.,.1,r),1.);}' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  theme(id, q = 1) { const c = { pine: [0.35, -0.15, 0.2, 0.05, '#8fb6d8', 0.05, 1100], desert: [5, 0.1, 1.5, 0.06, '#c99a6a', 0.12, 1700], snow: [1.6, -2.6, 0.8, 0.075, '#bcd3ee', 0.4, 2600], city: [0.6, -22, 0.4, 0.05, '#8a86c9', 0.16, 1500] }[id]; this.u.uV.value.set(c[0], c[1], c[2]); this.u.uSz.value = c[3]; this.u.uCol.value.set(c[4]); this.u.uBase.value = c[5]; this.mesh.geometry.instanceCount = Math.round(c[6] * q); this.u.uK.value = id === 'city' ? 3 : 0; }
}
