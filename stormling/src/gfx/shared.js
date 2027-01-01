// Uniforms and shader patches shared by every surface, so wind, cloud shadows,
// rim light and the storm's pull look the same on everything.
import * as THREE from 'three';
export const U = {
  uTime: { value: 0 }, uStorm: { value: new THREE.Vector4(0, 0, 0, 1) }, // xyz + pull radius
  uFocus: { value: new THREE.Vector4(0, -999, 0, 1) }, // hero centre + radius: things standing between it and the lens dissolve
  uRim: { value: new THREE.Color(0.5, 0.7, 1) }, uCloudSh: { value: 0.34 }, uGloom: { value: 0 },
  uWorld: { value: 170 }, uScar: { value: null }, uHeight: { value: null },
  uGlow: { value: 1 }, uScarCol: { value: new THREE.Color(0x6b4a2e) }, uSunDir: { value: new THREE.Vector3(0.5, 0.8, 0.3) },
};
export const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,v=0.; for(int i=0;i<4;i++){ v+=a*vn(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return v; }
`;
export function stormify(mat, kind = 'piece') {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      ${kind === 'piece' ? 'attribute vec2 aFx;' : ''}
      varying vec2 vFx; varying vec3 vWP; uniform float uTime; uniform vec4 uStorm;`)
      .replace('#include <project_vertex>', `
      vec4 wp = vec4(transformed,1.0);
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp;
      #endif
      wp = modelMatrix * wp;
      vFx = ${kind === 'piece' ? 'aFx' : 'vec2(0.)'};
      if (vFx.x > 0.0) {
        float ph = wp.x*.21 + wp.z*.17;
        wp.xz += vFx.x * vec2(sin(uTime*1.7+ph)+.4*sin(uTime*4.1+ph*3.), cos(uTime*1.4+ph)) * .09;
        vec2 d = uStorm.xz - wp.xz; float l = length(d)+.001;
        float k = smoothstep(uStorm.w*1.7, uStorm.w*.35, l);
        wp.xz += (d/l*.8 + vec2(-d.y,d.x)/l*.6) * k * vFx.x * (1.1+.35*sin(uTime*17.+ph*9.));
      }
      vWP = wp.xyz;
      vec4 mvPosition = viewMatrix * wp;
      gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vFx; varying vec3 vWP; uniform float uTime,uCloudSh,uWorld,uGlow,uGloom; uniform vec3 uRim,uScarCol,uSunDir; uniform vec4 uFocus; uniform sampler2D uScar;
      ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${kind === 'terrain' ? `
        vec2 suv = vWP.xz/(uWorld*2.)+.5;
        float n1 = fbm(vWP.xz*1.3), n2 = vn(vWP.xz*6.);
        diffuseColor.rgb *= .86 + .2*n1 + .09*n2;
        float sc = texture2D(uScar, suv).r;
        sc = smoothstep(.12,.75, sc + (n1-.5)*.55*step(.02,sc));
        diffuseColor.rgb = mix(diffuseColor.rgb, uScarCol*(.62+.62*n1), sc*.86);` : ''}
      ${kind === 'piece' ? `{ vec3 fc=uFocus.xyz-cameraPosition; float fl=length(fc); fc/=fl; vec3 fq=vWP-cameraPosition; float ft=dot(fq,fc); if(ft<fl-uFocus.w*2.9){ float rr=uFocus.w*3.1*clamp(ft/fl+.12,0.,1.); float k=smoothstep(rr*1.25,rr*.7,length(fq-fc*ft))*.84*smoothstep(fl-uFocus.w*2.9,fl-uFocus.w*3.7,ft); if(k>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard; } }` : ''}
      float cs = smoothstep(.42,.66, fbm(vWP.xz*.011 + uTime*vec2(.012,.007)));
      diffuseColor.rgb *= 1. - uCloudSh*cs;`)
      .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance += vColor.rgb * vFx.y * uGlow * 2.4;
        float fr = pow(1.-clamp(dot(normal, normalize(vViewPosition)),0.,1.), 3.);
        totalEmissiveRadiance += uRim * fr * ${kind === 'terrain' ? '.05' : '.3'} * (.5+.5*clamp((vec4(normal,0.)*viewMatrix).y,0.,1.));`);
  };
  mat.customProgramCacheKey = () => 'storm-' + kind;
  return mat;
}
