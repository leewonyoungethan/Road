import * as THREE from 'three';
import { U, NOISE, LIGHT } from './core.js';

export function makeSea() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(260, 200), new THREE.ShaderMaterial({
    uniforms: { ...U },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      varying vec3 vW; uniform float uTime,uDawn,uDark; uniform vec3 uSunDir,uSunCol;
      ${NOISE}${LIGHT}
      float wave(vec2 p){
        float t=uTime; float h=0.;
        h+=.55*vn(p*.28+vec2(t*.16,t*.1)); h+=.3*vn(p*.7+vec2(-t*.25,t*.2)); h+=.16*vn(p*1.7+vec2(t*.4,-t*.33));
        h+=.07*vn(p*4.1+vec2(-t*.7,t*.5)); return h;
      }
      void main(){
        vec2 p=vW.xz; float e=.09;
        float h=wave(p), hx=wave(p+vec2(e,0.)), hz=wave(p+vec2(0.,e));
        vec3 N=normalize(vec3((h-hx)/e*.62,1.,(h-hz)/e*.62));
        vec3 V=normalize(cameraPosition-vW); float r=length(p);
        float fr=.02+.98*pow(1.-max(dot(N,V),0.),5.);
        // body colour
        vec3 deepN=vec3(.0035,.011,.021), deepD=vec3(.008,.095,.135);
        vec3 deep=mix(deepN,deepD,uDawn); deep*=.65+.8*h;
        vec3 R=reflect(-V,N);
        vec3 skyN=mix(vec3(.02,.045,.075),vec3(.045,.085,.13),R.y);
        float g=clamp(-p.y/60.+.45+N.z*.8,0.,1.);
        vec3 skyD=mix(vec3(.42,.5,.62),vec3(1.15,.55,.4),g);
        vec3 c=mix(deep,mix(skyN,skyD,uDawn),clamp(fr*1.7+uDawn*.13,0.,1.));
        // moon / sun glitter
        vec3 H=normalize(uSunDir+V); float nh=max(dot(N,H),0.);
        float gk=mix(.2,.5,uDawn); c+=uSunCol*(pow(nh,340.)*1.5+pow(nh,40.)*.06)*gk;
        // the lights
        vec2 off=N.xz*1.1; vec4 L=lm(p+off*.55); vec4 L2=lm(p+off*1.6); L.rgb/=1.+.5*dot(L.rgb,vec3(.33)); L2.rgb/=1.+.5*dot(L2.rgb,vec3(.33));
        float gl=pow(clamp(vn(p*5.3+vec2(uTime*1.3,-uTime))*.6+vn(p*9.7-uTime*1.1)*.5,0.,1.),5.);
        float crest=smoothstep(.45,.85,h);
        vec3 wt=vec3(.16,.34,.38);
        c+=L.rgb*wt*(.35+.55*crest)+L2.rgb*vec3(.10,.12,.11)+min(L.rgb,vec3(6.))*gl*1.5;
        // foam: shore, wakes, buoys
        float n=fbm(p*1.5+vec2(uTime*.12,-uTime*.1));
        float shore=r+1.3*(n-.5)+.18*sin(uTime*.9+n*5.);
        float foam=smoothstep(3.55,2.9,shore)*smoothstep(.34,.6,n+.16);
        foam+=smoothstep(.16,.0,abs(shore-3.95))*.45*smoothstep(.4,.62,n);
        float wk=lm(p).a; foam+=smoothstep(.32,.75,wk*(.35+1.1*n))*.75;
        vec3 fc=mix(vec3(.055,.085,.11),vec3(.95,.8,.74),uDawn)+L.rgb*.42;
        c=mix(c,fc,clamp(foam,0.,1.));
        // the night closes in toward the rim
        float rim=smoothstep(11.,33.,length(p*vec2(.72,1.)));
        c*=1.-rim*(1.-uDawn)*.8; c*=1.-uDark*.4*smoothstep(5.,18.,r);
        c=mix(c,vec3(1.,.5,.36),uDawn*smoothstep(6.,60.,-p.y)*.55);
        gl_FragColor=vec4(c,1.);
      }`,
  }));
  m.rotation.x = -Math.PI / 2;
  return m;
}
