import * as T from 'three';
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const P=(fs,u)=>new T.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 v;'+fs,uniforms:u,depthTest:false,depthWrite:false});
export class Post{
 constructor(r){this.r=r;this.scene=new T.Scene();this.cam=new T.OrthographicCamera(-1,1,1,-1,0,1);const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array([0,0,2,0,0,2]),2));this.q=new T.Mesh(g);this.q.frustumCulled=false;this.scene.add(this.q);
  this.down=P(`uniform sampler2D t;uniform vec2 px;uniform float first;void main(){vec4 s=vec4(0.);float w=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec3 c=min(texture2D(t,v+vec2(i,j)*px).rgb,vec3(14.));float k=(2.-abs(float(i)))*(2.-abs(float(j)));if(first>.5){float l=max(c.r,max(c.g,c.b));k/=1.+l;c*=smoothstep(.95,1.9,l);}s.rgb+=c*k;w+=k;}gl_FragColor=vec4(s.rgb/w,1.);}`,{t:{value:null},px:{value:new T.Vector2()},first:{value:0}});
  this.up=P(`uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 s=vec3(0.);s+=texture2D(t,v+px*vec2(-1,-1)).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb+texture2D(t,v+px*vec2(1,1)).rgb;s+=2.*(texture2D(t,v+px*vec2(-1,0)).rgb+texture2D(t,v+px*vec2(1,0)).rgb+texture2D(t,v+px*vec2(0,-1)).rgb+texture2D(t,v+px*vec2(0,1)).rgb)+4.*texture2D(t,v).rgb;gl_FragColor=vec4(s/16.*k,1.);}`,{t:{value:null},px:{value:new T.Vector2()},k:{value:1}});this.up.blending=T.AdditiveBlending;this.up.transparent=true;
  this.ray=P(`uniform sampler2D t;uniform vec2 s;uniform float k;float n(vec2 p){return fract(52.98*fract(dot(p,vec2(.0671,.00584))));}void main(){vec3 a=vec3(0.);vec2 d=(s-v)/22.;vec2 p=v+d*n(gl_FragCoord.xy);float w=1.;for(int i=0;i<22;i++){vec4 c=texture2D(t,p);a+=min(c.rgb,vec3(2.5))*(1.-clamp(c.a,0.,1.))*w;w*=.95;p+=d;}gl_FragColor=vec4(a/22.*k,1.);}`,{t:{value:null},s:{value:new T.Vector2()},k:{value:1}});
  this.fin=P(`uniform sampler2D t,b,g;uniform vec2 s,res;uniform vec3 sunC,tint,flashC;uniform float time,rayK,speed,ca,vig,flash,hurt,sat,fade,zen,bl,rf;
  float h1(float n){return fract(sin(n*91.7)*4375.5);}float vn(float x){float i=floor(x),f=fract(x);return mix(h1(i),h1(i+1.),f*f*(3.-2.*f));}
  vec3 tm(vec3 c){c*=.80;float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o*.6;float p=max(c.r,max(c.g,c.b));const float s=.62;if(p<s)return c;float d=1.-s;float np=1.-d*d/(p+d-s);c*=np/p;float q=1.-1./(.13*(p-np)+1.);return mix(c,vec3(np),q);}
  void main(){vec2 q=v-.5;float r=length(q*vec2(1.,.75));vec2 dir=q;float amt=speed*.055*smoothstep(.12,.65,r);vec3 c=vec3(0.);
   if(amt>.0015||ca>.001){float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));for(int i=0;i<7;i++){float f=(float(i)+j)/7.;vec2 u=v-dir*amt*f;vec2 e=dir*ca*.03;c+=vec3(texture2D(t,u-e).r,texture2D(t,u).g,texture2D(t,u+e).b);}c/=7.;}else c=texture2D(t,v).rgb;
   c+=texture2D(b,v).rgb*bl;vec3 gr=texture2D(g,v).rgb*sunC*rayK*exp(-rf*distance(v,s));c+=gr/(1.+rf*gr);
   float a=atan(q.y,q.x*1.6);float ln=vn(a*34.+floor(time*24.)*7.3)*vn(a*71.-floor(time*24.)*3.1);ln=smoothstep(.5,.85,ln)*smoothstep(.34,.62,r)*max(0.,speed-.3);c+=ln*.55*vec3(1.,.98,.92);
   c=tm(c);float l=dot(c,vec3(.25,.65,.1));c=mix(vec3(l),c,sat*(1.-zen*.3));c*=mix(vec3(1.),tint,.5);c=mix(c,c*c*(3.-2.*c),.22);c=mix(c,vec3(l)*vec3(.55,.75,1.05),zen*.16);
   c*=1.-vig*smoothstep(.32,.85,r);c=mix(c,vec3(.95,.12,.1),hurt*smoothstep(.22,.7,r)*.75);c=mix(c,flashC,flash);c=pow(max(c,0.),vec3(1./2.2));c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2))+time)*43758.5)-.5)/190.;gl_FragColor=vec4(c*(1.-fade),1.);}`,
   {t:{value:null},b:{value:null},g:{value:null},s:{value:new T.Vector2()},res:{value:new T.Vector2()},sunC:{value:new T.Color()},tint:{value:new T.Color(1,1,1)},flashC:{value:new T.Color(1,1,1)},time:{value:0},rayK:{value:.5},speed:{value:0},ca:{value:0},vig:{value:.35},flash:{value:0},hurt:{value:0},sat:{value:1.12},fade:{value:0},zen:{value:0},bl:{value:.32},rf:{value:0}});
  this.u=this.fin.uniforms;this.samples=4;this.sunW=new T.Vector3()}
 size(w,h){this.w=w;this.h=h;for(const k of['main','gr'])this[k]?.dispose();this.mips?.forEach(m=>m.dispose());const o={type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter};
  this.main=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:this.samples,depthBuffer:true});this.mips=[];let a=w>>1,b=h>>1;for(let i=0;i<6&&a>4&&b>4;i++){this.mips.push(new T.WebGLRenderTarget(a,b,o));a>>=1;b>>=1}this.gr=new T.WebGLRenderTarget(Math.max(4,w>>2),Math.max(4,h>>2),o)}
 pass(m,t){this.q.material=m;this.r.setRenderTarget(t);this.r.render(this.scene,this.cam)}
 render(scene,cam,sunDir){const r=this.r;r.setRenderTarget(this.main);r.clear();r.render(scene,cam);r.autoClear=false;
  const d=this.down.uniforms,M=this.mips;let src=this.main;for(let i=0;i<M.length;i++){d.t.value=src.texture;d.px.value.set(1/src.width,1/src.height);d.first.value=i?0:1;this.pass(this.down,M[i]);src=M[i]}
  const u=this.up.uniforms;for(let i=M.length-1;i>0;i--){u.t.value=M[i].texture;u.px.value.set(1/M[i].width,1/M[i].height);u.k.value=.85;this.pass(this.up,M[i-1])}
  const s=this.sunW.copy(sunDir).multiplyScalar(1e4).add(cam.position).project(cam);const f=sunDir.dot(cam.getWorldDirection(new T.Vector3()));const k=Math.max(0,Math.min(1,(f-.25)*2.2));
  const g=this.ray.uniforms;if(k>0){g.t.value=this.main.texture;g.s.value.set(s.x*.5+.5,s.y*.5+.5);g.k.value=k;this.pass(this.ray,this.gr)}
  const o=this.u;o.t.value=this.main.texture;o.b.value=M[0].texture;o.g.value=this.gr.texture;const rk=o.rayK.value;if(k<=0)o.rayK.value=0;this.pass(this.fin,null);o.rayK.value=rk;r.autoClear=true}
}
