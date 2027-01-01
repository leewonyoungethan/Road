// Raw WebGL2 renderer: baked nebula → HDR scene (sky + instanced sprites) → bloom → lake/landscape composite.
export const K = { GLOW: 0, LINE: 1, STAR: 2, RING: 3, MOON: 4, HOLE: 5, CLOUD: 6, STREAK: 7, ARCLINE: 8, ECLIPSE: 9 };
const STRIDE = 14, MAX = 6000;

export const PALETTES = [
  { top: '#050818', mid: '#16296a', low: '#3f5aa8', nebA: '#3157a8', nebB: '#7a4fb0', ridge: '#070a18', kind: 0, aurora: 0, mote: '#8fb7ff' },
  { top: '#03110f', mid: '#0c3f42', low: '#37856a', nebA: '#1f7a6a', nebB: '#8aa04a', ridge: '#03100d', kind: 1, aurora: 0, mote: '#c9ff8a' },
  { top: '#060a14', mid: '#123258', low: '#3a6ea0', nebA: '#2b62a0', nebB: '#3aa08a', ridge: '#04080d', kind: 2, aurora: 0.12, mote: '#a5d8ff' },
  { top: '#0a0616', mid: '#3a1d6c', low: '#8a4a96', nebA: '#6b3da8', nebB: '#d0587a', ridge: '#08050f', kind: 3, aurora: 0, mote: '#ffb0d0' },
  { top: '#0b0a1c', mid: '#3f3070', low: '#c07a78', nebA: '#8a5a9a', nebB: '#e08a5a', ridge: '#120c18', kind: 4, aurora: 0, mote: '#ffe0b0' },
  { top: '#020a16', mid: '#0a3a60', low: '#4aa0bc', nebA: '#1f6aa8', nebB: '#2fc0a0', ridge: '#0a1a28', kind: 5, aurora: 0.85, mote: '#d8f6ff' },
  { top: '#0c0406', mid: '#4a141c', low: '#b0442a', nebA: '#a02a2a', nebB: '#e07a2a', ridge: '#0a0304', kind: 6, aurora: 0, mote: '#ff9a5a' },
  { top: '#020106', mid: '#1a0c48', low: '#4c2a98', nebA: '#3a1f9a', nebB: '#c04ad0', ridge: '#020106', kind: 7, aurora: 0.25, mote: '#d0a0ff' },
];
const rgb = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);

const VS_FULL = `#version 300 es
out vec2 v; void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); v=p; gl_Position=vec4(p*2.-1.,0,1); }`;
const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
`;
const FS_BAKE = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform float seed; ${NOISE}
void main(){ vec2 p=v*vec2(3.2,1.9)+seed*7.3;
 vec2 q=vec2(fbm(p+1.7),fbm(p+vec2(8.2,2.8))); vec2 r=vec2(fbm(p+3.*q+vec2(1.7,9.2)),fbm(p+3.*q+vec2(8.3,2.8)));
 float a=fbm(p+2.6*r), b=fbm(p*1.3-2.*q+11.);
 vec2 m=v-.5; float ang=-.42+.2*sin(seed*3.); float d=m.y*cos(ang)-m.x*sin(ang)*1.3; d+=(fbm(v*5.+seed)-.5)*.16;
 float band=exp(-d*d*38.); float lane=smoothstep(.42,.62,fbm(v*vec2(7.,6.)+seed*2.+q*1.5)); 
 o=vec4(smoothstep(.3,.95,a),smoothstep(.35,.95,b),band*(1.-.75*lane*exp(-d*d*160.)),r.x); }`;
const FS_SKY = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D neb; uniform vec2 res; uniform vec3 top,mid,low,nA,nB; uniform float t,lit,rot,aur,zoom,hurt,dawn; uniform vec4 hole; uniform vec2 par; ${NOISE}
float stars(vec2 p,float dens,float sz){ vec2 i=floor(p),f=fract(p)-.5; float h=h21(i); if(h>dens) return 0.; vec2 off=(vec2(h21(i+7.1),h21(i+3.7))-.5)*.7; float d=length(f-off);
 float tw=.6+.4*sin(t*(1.+3.*h21(i+1.3))+h*900.); return tw*smoothstep(sz,0.,d)*(.3+.7*h21(i+9.)); }
void main(){ float asp=res.x/res.y; vec2 p=(v-.5)*vec2(asp,1.); float lens=0.,ring=0.,shade=1.;
 if(hole.w>0.){ vec2 d=p-hole.xy; float l=length(d); float R=hole.z; float k=R*R/(l*l+1e-4); p-=d*min(k*.9,1.6)*hole.w; 
   float a=atan(d.y*2.1,d.x); float e=length(d*vec2(1.,2.1)); float sw=vn(vec2(a*3.-t*1.5,e*40.)); ring=(exp(-pow((l-R*1.12)/(R*.09),2.))*1.1+exp(-pow((e-R*2.1)/(R*.62),2.))*(.08+.55*sw*sw)*step(R*.9,l))*hole.w; shade=mix(1.,smoothstep(R*.92,R*1.06,l),hole.w); }
 vec2 uv=p/vec2(asp,1.)+.5; float y=uv.y;
 vec3 c=mix(low,mid,smoothstep(.08,.5,y)); c=mix(c,top,smoothstep(.38,1.05,y));
 float cr=cos(rot),sr=sin(rot); vec2 pole=vec2(.12,.34); vec2 q=mat2(cr,-sr,sr,cr)*(p-pole)+pole;
 vec2 nuv=q/vec2(1.9,1.06)*.86+.5+par*.012; vec4 n=texture(neb,nuv+vec2(t*.0009,0.)); vec4 n2=texture(neb,nuv*1.7+vec2(-t*.0013,.31));
 float L=mix(.34,1.0,lit);
 c+=nA*(n.r*.55+n2.r*.25)*L*(.35+.65*y); c+=nB*n.g*n2.g*.95*L; c+=(nA*.45+nB*.3+vec3(.32,.3,.36))*n.b*(.35+.5*n2.a)*L*.95;
 float s=stars(q*34.,.30,.10)*.7+stars(q*62.+9.,.34,.13)*.42+stars(q*120.+3.,.3+.4*n.b,.2)*.24; c+=vec3(.85,.92,1.)*s*(.35+1.1*lit+.5*n.b);
 if(aur>0.){ float x=uv.x*3.+fbm(vec2(uv.x*2.5,t*.05))*1.6; float cur=pow(vn(vec2(x*2.2,t*.11)),2.)*(.55+.45*vn(vec2(x*26.,t*.5))); float base=.42+.16*sin(x*1.3+t*.07); float h=smoothstep(base-.03,base+.02,y)*exp(-(y-base)*4.2);
   c+=mix(vec3(.12,.95,.55),vec3(.45,.25,.95),smoothstep(base,base+.34,y))*cur*h*aur*(.5+.9*lit)*1.25; }
 if(dawn>0.){ vec2 d=p-vec2(.2*asp,-.29+.05*dawn); float l=length(d); float ray=vn(vec2(atan(d.y,d.x)*7.,t*.12)); c+=dawn*(vec3(1.,.82,.5)*(smoothstep(.085,.07,l)*1.5+exp(-l*6.)*.8)+vec3(1.,.55,.28)*exp(-l*2.4)*ray*.4); }
 c*=shade; c+=vec3(1.,.58,.25)*ring*1.3; c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.1,.5,.45),hurt*.6);
 float cl=dot(c,vec3(.3,.5,.2)); c*=1./(1.+max(0.,cl-mix(.34,.4,dawn))*1.35); o=vec4(c*(.84+.24*lit),1.); }`;
const VS_SPR = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec2 b; layout(location=2) in vec4 c; layout(location=3) in vec4 d;
uniform vec4 view; out vec2 q; flat out vec2 hs; flat out float kind,prm; flat out vec4 ca; flat out vec3 cb;
void main(){ vec2 p=vec2((gl_VertexID&1)*2-1,(gl_VertexID>>1)*2-1); q=p; hs=a.zw; kind=b.y; ca=c; cb=d.xyz; prm=d.w; vec2 w=p*a.zw; float s=sin(b.x),k=cos(b.x); w=vec2(w.x*k-w.y*s,w.x*s+w.y*k)+a.xy; gl_Position=vec4(w*view.xy+view.zw,0,1); }`;
const FS_SPR = `#version 300 es
precision highp float; in vec2 q; flat in vec2 hs; flat in float kind,prm; flat in vec4 ca; flat in vec3 cb; uniform float t; out vec4 o; ${NOISE}
float spike(vec2 p,float n,float ph,float l,float w){ float a=atan(p.y,p.x)+ph; float k=6.28318/n; a=mod(a+k*.5,k)-k*.5; float r=length(p); vec2 z=vec2(cos(a),abs(sin(a)))*r; return exp(-z.y*w/(.02+max(0.,1.-z.x/l)))*smoothstep(l,0.,z.x); }
vec3 hue(float h){ return clamp(abs(mod(h*6.+vec3(0,4,2),6.)-3.)-1.,0.,1.); }
void main(){ int k=int(kind+.5); float l=length(q); vec3 c=vec3(0); float a=0.;
 if(k==0){ float g=exp(-l*l*5.)*smoothstep(1.,.6,l); c=ca.rgb*g*ca.a; }
 else if(k==1){ vec2 px=q*hs; float w=hs.y; float dx=max(0.,abs(px.x)-(hs.x-w)); float d=length(vec2(dx,px.y))/w; float u=q.x*.5+.5; vec3 m=mix(ca.rgb,cb,smoothstep(0.,1.,u));
   float flow=.75+.25*sin(px.x*.045-t*5.+prm*9.)+.5*pow(max(0.,sin(px.x*.012-t*2.3+prm*4.)),12.); c=(m*exp(-d*d*14.)*.55*flow+m*exp(-d*3.6)*.3+(m*.5+.5)*smoothstep(.13,.03,d)*1.15*flow)*ca.a; c*=smoothstep(1.,.75,d); }
 else if(k==2){ int col=int(mod(prm,10.)); int ty=int(floor(prm/10.)+.1); float ph=cb.x, bri=cb.y, sel=cb.z; vec3 m=ca.rgb; float tw=.9+.1*sin(t*2.2+ph*40.);
   if(ty==7) m=hue(fract(t*.12+ph+atan(q.y,q.x)*.159))*.8+.2; vec2 p=q; float s=0.,core;
   if(ty==3){ float an=t*1.6+ph*6.; vec2 of=vec2(cos(an),sin(an)*.55)*.15; core=exp(-dot(p-of,p-of)*150.)+exp(-dot(p+of,p+of)*190.); } else core=exp(-l*l*(ty==1?42.:95.));
   if(col==0) s=spike(p,4.,0.,.95,26.)+.35*spike(p,4.,.785,.45,30.);
   else if(col==1) s=.55*spike(p,2.,t*.1+ph*6.,.6,30.)+.55*exp(-pow((l-.3)*26.,2.));
   else if(col==2) s=.8*spike(p,8.,ph,.58,20.)+.25*spike(p,8.,ph+.39,.4,24.);
   else if(col==3){ float d=abs(p.x)+abs(p.y); s=.75*exp(-pow((d-.34)*22.,2.))+.4*spike(p,4.,0.,.62,26.); }
   else s=.95*spike(p,3.,1.5708,.8,22.)+.3*spike(p,3.,-1.5708,.42,24.);
   float halo=exp(-l*3.4)*.5*smoothstep(1.,.5,l); c=m*(s*.95+halo)*tw+(m*.72+.34)*core*1.45;
   if(ty==1) c+=m*exp(-pow((l-.52)*18.,2.))*.4; 
   if(ty==2){ float r=fract(t*.55+ph); c+=m*exp(-pow((l-r*.9)*22.,2.))*(1.-r)*1.5; }
   if(ty==4){ float f=vn(vec2(atan(p.y,p.x)*4.,t*3.+ph*9.)); c+=vec3(1.,.5,.2)*exp(-pow((l-.36-.12*f)*13.,2.))*.9; }
   if(ty==5){ c*=.55+.25*sin(t*1.3+ph*9.); c+=vec3(.5,1.,.85)*exp(-pow((l-.44-.03*sin(atan(p.y,p.x)*5.+t))*20.,2.))*.5; }
   if(ty==6){ vec2 g=abs(p); float d=max(g.x*.9+g.y*.55,g.y*1.05); c+=vec3(1.,.85,.4)*(exp(-pow((d-.38)*34.,2.))+.6*exp(-pow((g.x*.9-g.y*.55)*30.,2.))*step(d,.38)*.5); }
   if(ty==8){ float ho=smoothstep(.2,.27,l); c*=ho; a=(1.-ho)*.95*ca.a; c+=m*exp(-pow((l-.28)*30.,2.))*1.5; }
   c*=bri; c+=vec3(1.)*sel*(exp(-pow((l-.66)*44.,2.))*.75); c*=ca.a; }
 else if(k==3){ float w=max(cb.x,.004); c=ca.rgb*exp(-pow((l-(1.-w*3.))/w,2.))*ca.a; }
 else if(k==4){ float e=smoothstep(1.,.985,l*1.18); vec2 p=q*1.18; float z=sqrt(max(0.,1.-dot(p,p))); float n=fbm(p*3.+prm)+.5*fbm(p*9.); float cr=smoothstep(.62,.5,fbm(p*5.+4.)); float li=pow(max(0.,dot(vec3(p,z),normalize(vec3(-.45,.5,.75)))),.8); c=ca.rgb*(.35+.55*n-.18*cr)*li*1.1*e; a=e; float gl=exp(-max(0.,l*1.18-1.)*16.)*(1.-e); c+=ca.rgb*gl*.35*smoothstep(1.,.9,l); c*=ca.a; a*=ca.a; }
 else if(k==6){ float n=fbm(q*1.7+vec2(t*.05,0.)+prm*13.); float m=smoothstep(.95,.1,l+(n-.5)*.9); c=ca.rgb*(.22+.95*n*n)*m*ca.a; a=m*.95*ca.a; }
 else if(k==7){ float u=q.x*.5+.5; float d=abs(q.y); c=ca.rgb*pow(u,2.2)*exp(-d*d*9./(.06+u))*ca.a+vec3(1.)*exp(-dot((q-vec2(.9,0.))*vec2(hs.x/hs.y,1.),(q-vec2(.9,0.))*vec2(hs.x/hs.y,1.))*9.)*ca.a; }
 else if(k==9){ float R=l/.5, an=atan(q.y,q.x); float fl=.55+.9*vn(vec2(an*3.2,t*.5))*vn(vec2(an*9.,t*.9+4.)); float co=exp(-max(0.,R-1.)*(4.6-fl*2.4))*smoothstep(2.,1.5,R); float ds=smoothstep(1.02,.985,R); vec2 u=q*9.; vec2 w=vec2(vn(u*.8+3.),vn(u*.8+9.))*2.2; float cr=min(abs(vn(u+w)-.5),abs(vn(u*1.7+w+5.)-.5)*1.4); float on=smoothstep(0.,.25,cb.x*1.5-R*.55-vn(u*.6)*.45); float ln=smoothstep(.075,.0,cr)*on; c=(ca.rgb*co*1.5+vec3(1.,.95,.85)*exp(-pow((R-1.01)*26.,2.))*1.1)*(1.-ds)+ds*(vec3(.02,.015,.04)+ca.rgb*.1*pow(R,6.)+(ca.rgb*.6+vec3(.7,.55,.3))*ln*(1.3+.5*sin(t*6.+R*9.))+ca.rgb*on*cb.x*.18); c*=1.+cb.y*1.5; a=ds*.97*ca.a; c*=ca.a; }
 else if(k==8){ float d=abs(q.y); c=ca.rgb*exp(-d*d*6.)*smoothstep(1.,.7,abs(q.x))*ca.a; }
 o=vec4(c,a); }`;
const FS_DOWN = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D s; uniform vec2 px; uniform float first;
void main(){ vec3 c=texture(s,v).rgb*4.; c+=texture(s,v+px*vec2(1,1)).rgb+texture(s,v+px*vec2(-1,1)).rgb+texture(s,v+px*vec2(1,-1)).rgb+texture(s,v-px).rgb; c/=8.; if(first>.5){ float b=max(c.r,max(c.g,c.b)); c*=smoothstep(.38,1.1,b); } o=vec4(c,1); }`;
const FS_UP = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D s; uniform vec2 px; uniform float k;
void main(){ vec3 c=texture(s,v+px*vec2(-2,0)).rgb+texture(s,v+px*vec2(2,0)).rgb+texture(s,v+px*vec2(0,2)).rgb+texture(s,v+px*vec2(0,-2)).rgb+2.*(texture(s,v+px*vec2(1,1)).rgb+texture(s,v+px*vec2(-1,1)).rgb+texture(s,v+px*vec2(1,-1)).rgb+texture(s,v-px).rgb); o=vec4(c/12.*k,1); }`;
const FS_FINAL = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D s,bl,boat; uniform vec2 res; uniform vec3 ridge,low,mid,lamp; uniform float t,lit,kind,flash,calm,sat,seed,grain,lake; uniform vec4 wave; uniform vec2 par; uniform vec4 bpos; ${NOISE}
float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h21(vec2(i,seed)),h21(vec2(i+1.,seed)),f); }
float prof(float x,float l){ float s=x*(2.+l*1.4)+l*17.+seed; int k=int(kind+.5); float b=n1(s)*.6+n1(s*2.3)*.28+n1(s*5.1)*.12;
 if(k==0) return b+.05*n1(s*26.);
 if(k==1) return b*.35+.12*pow(n1(s*70.),3.)*(1.+l)+.05*n1(s*160.);
 if(k==2){ float c=s*(20.-l*4.); float f=abs(fract(c)-.5)*2.; return b*.55+(1.-f)*(.16+.3*h21(vec2(floor(c),l)))*.9; }
 if(k==3){ float c=s*(13.-l*2.); float h=h21(vec2(floor(c),l+3.)); float w=abs(fract(c)-.5); return b*.15+h*h*.85*step(w,.36+.1*h)+.14*step(w,.02)*h; }
 if(k==4) return .18+.3*(.5+.5*sin(s*1.1))*n1(s*.6);
 if(k==5){ float c=s*3.; float f=fract(c); float h=h21(vec2(floor(c),l)); float pk=min(f/(.25+.4*h),(1.-f)/(.75-.4*h)); return .06+h*.75*pk*(.72+.28*n1(s*14.))+.05*n1(s*40.); }
 if(k==6){ float pk=exp(-pow((x-.62)*3.2,2.))*(1.-l*.3); return b*.38+pk*.85+.04*n1(s*30.); }
 return .1+.9*pow(n1(s*1.8),3.)+.05*n1(s*40.); }
const float H=.175;
vec3 world(vec2 p){ vec3 c=texture(s,p).rgb+texture(bl,p).rgb*.95; float asp=res.x/res.y; float x0=(p.x-.5)*asp;
 if(p.y<.5) for(int i=0;i<3;i++){ float l=float(i); float x=x0+par.x*(.004+.006*l)+l*3.3; float h=H+prof(x,l)*(.17-.042*l)*(kind>6.5?.6:1.)-.004; float px=1.5/res.y; float m=smoothstep(h+px,h-px,p.y);
   vec3 rc=mix(mix(low*.55+ridge*.5,mid,.35),ridge,.35+.32*l); rc+=low*.25*exp(-max(0.,h-p.y)*60.)*lit*(1.-l*.3);
   rc=mix(rc,low*(.35+.5*lit),(1.-l*.38)*.4*exp(-(p.y-H)*16.)); 
   if(kind>2.5&&kind<3.5&&l>0.){ vec2 g=vec2(x*90.,p.y*150.); vec2 gi=floor(g); float on=step(.93-.05*lit,h21(gi+l)); vec2 gf=fract(g)-.5; rc+=vec3(1.,.72,.4)*on*step(abs(gf.x),.25)*step(abs(gf.y),.28)*(.25+.7*lit); }
   if(kind>5.5&&kind<6.5&&i==0){ rc+=vec3(1.,.3,.08)*exp(-abs(x-.62+.02*sin(p.y*40.))*70.)*smoothstep(H,h,p.y)*(.7+.3*sin(t))*.9; }
   c=mix(c,rc,m); }
 c+=low*.20*exp(-abs(p.y-H)*22.)*(.4+.8*lit); return c; }
vec4 boatAt(vec2 p){ vec2 q=(p-bpos.xy)/bpos.zw; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) return vec4(0); return texture(boat,vec2(q.x,1.-q.y)); }
void main(){ vec2 p=v; float asp=res.x/res.y; 
 if(wave.w>0.){ vec2 d=(p-wave.xy)*vec2(asp,1.); float l=length(d); float k=exp(-pow((l-wave.z)*16.,2.))*wave.w; p-=d/max(l,.001)/vec2(asp,1.)*k*.03; }
 vec3 c; float hz=mix(-1.,H,lake); 
 if(p.y>hz){ c=world(p); vec4 b=boatAt(p); c=mix(c,b.rgb*.02+ridge*.7,b.a); }
 else { float d=(H-p.y)/H; float per=1./(d*.9+.06); float w1=vn(vec2(p.x*asp*26.*per*.5,per*9.+t*.55)),w2=vn(vec2(p.x*asp*60.*per*.4-t*.3,per*22.-t*.8)); float am=(.0035+.02*d)*calm; vec2 r=vec2(p.x+(w1-.5)*am*.9,H+(H-p.y)*2.25+(w2-.5)*am*2.4); r.y=clamp(r.y,H,.999);
   c=world(r)*mix(vec3(.80),vec3(.42)+low*.25,d); c+=low*.10*pow(w1*w2,2.)*(.5+lit)*3.; 
   vec2 rb=vec2(p.x+(w1-.5)*.006,2.*(bpos.y+bpos.w*.11)-p.y+(w2-.5)*.008); vec4 b=boatAt(rb); if(p.y<bpos.y+bpos.w*.12) c=mix(c,ridge*.6,b.a*.75); vec4 b2=boatAt(p); c=mix(c,b2.rgb*.015+ridge*.7+vec3(1.,.6,.25)*.10*smoothstep(.12,0.,length((p-lamp.xy)*vec2(asp,1.))),b2.a); 
   float gx=(p.x-lamp.x)*asp; c+=vec3(1.,.62,.26)*exp(-gx*gx*700.)*exp(-(H-p.y)*9.)*smoothstep(.35,.8,w1)*.75*lamp.z; }
 vec2 ld=(p-lamp.xy)*vec2(asp,1.); float ll=dot(ld,ld); c+=vec3(1.,.66,.3)*(exp(-ll*9000.)*1.5+exp(-sqrt(ll)*26.)*.42)*lamp.z*(.93+.07*sin(t*7.)*sin(t*3.1));
 c+=flash*vec3(.9,.93,1.)*.55;
 c=vec3(1.)-exp(-c*1.38); c=pow(c,vec3(1.04)); float g=dot(c,vec3(.3,.55,.15)); c=mix(vec3(g)*vec3(.9,.95,1.1),c,sat);
 vec2 q=v-.5; c*=1.-dot(q,q)*.62; c+=(h21(v*res+fract(t)*61.)-.5)*.022*grain; o=vec4(c,1.); }`;

function boatCanvas() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 384; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineCap = 'round'; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(40, 268); x.quadraticCurveTo(70, 340, 150, 344); x.lineTo(350, 344); x.quadraticCurveTo(440, 338, 486, 246); x.quadraticCurveTo(430, 292, 340, 296); x.lineTo(170, 296); x.quadraticCurveTo(90, 296, 40, 268); x.fill(); // hull
  x.beginPath(); x.moveTo(206, 300); x.quadraticCurveTo(200, 200, 236, 168); x.quadraticCurveTo(262, 150, 284, 172); x.quadraticCurveTo(312, 220, 318, 300); x.fill(); // cloak
  x.beginPath(); x.ellipse(260, 146, 21, 24, 0, 0, 7); x.fill();
  x.beginPath(); x.moveTo(206, 142); x.quadraticCurveTo(258, 92, 312, 140); x.quadraticCurveTo(260, 128, 206, 142); x.fill(); // straw hat
  x.lineWidth = 9; x.beginPath(); x.moveTo(284, 196); x.lineTo(330, 190); x.stroke();
  x.lineWidth = 6; x.beginPath(); x.moveTo(324, 322); x.lineTo(352, 96); x.quadraticCurveTo(362, 70, 392, 76); x.stroke(); x.lineWidth = 3; x.beginPath(); x.moveTo(392, 76); x.lineTo(392, 98); x.stroke(); // lantern pole
  x.lineWidth = 5; x.beginPath(); x.moveTo(178, 120); x.lineTo(120, 360); x.stroke(); x.lineWidth = 8; x.beginPath(); x.moveTo(222, 214); x.lineTo(160, 190); x.stroke(); // oar
  return c;
}

// Sunrise: what the sky turns into when a night is won.
const DAWN = { top: rgb('#1f3f9c'), mid: rgb('#a8447a'), low: rgb('#f0803c'), nebA: rgb('#b04a6a'), nebB: rgb('#d0804a'), ridge: rgb('#2a1a44') };

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL2');
    this.hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('OES_texture_float_linear');
    this.quality = 1; this.data = new Float32Array(MAX * STRIDE); this.n = 0; this.t = 0;
    this.u = { lit: 0.2, rot: 0, hurt: 0, flash: 0, sat: 1, lake: 1, lamp: 1, calm: 1, grain: 1, hole: null, wave: null, par: [0, 0], boatX: 560, aurora: 0, dawn: 0, dawnT: 0 };
    this._init(); this.setPalette(0, true);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this._init(); this.lost = false; this.W = 0; this.resize(); this._bake(); });
  }
  _prog(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); this._sh = h; if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); }
    gl.linkProgram(p); const U = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, U };
  }
  _init() {
    const gl = this.gl;
    this.P = { bake: this._prog(VS_FULL, FS_BAKE), sky: this._prog(VS_FULL, FS_SKY), spr: this._prog(VS_SPR, FS_SPR), down: this._prog(VS_FULL, FS_DOWN), up: this._prog(VS_FULL, FS_UP), fin: this._prog(VS_FULL, FS_FINAL) };
    this.vaoE = gl.createVertexArray(); this.vao = gl.createVertexArray(); this.buf = gl.createBuffer();
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    [[0, 4, 0], [1, 2, 16], [2, 4, 24], [3, 4, 40]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, STRIDE * 4, o); gl.vertexAttribDivisor(l, 1); });
    gl.bindVertexArray(null);
    this.neb = this._target(1024, 576, false, gl.MIRRORED_REPEAT);
    this.boat = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.boat); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, boatCanvas()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  _target(w, h, hdr, wrap) {
    const gl = this.gl, tex = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex);
    if (hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap || gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (hdr && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { this.hdr = false; gl.deleteTexture(tex); gl.deleteFramebuffer(fb); return this._target(w, h, false, wrap); }
    return { tex, fb, w, h };
  }
  setPalette(i, now) { const P = PALETTES[i % PALETTES.length]; this.palI = i; this.target = Object.fromEntries(['top', 'mid', 'low', 'nebA', 'nebB', 'ridge'].map(k => [k, rgb(P[k])])); this.kind = P.kind; this.aurT = P.aurora; this.seed = (i * 2.37 + 1.13) % 10; if (now || !this.pal) { this.pal = JSON.parse(JSON.stringify(this.target)); this.u.aurora = this.aurT; } this._bake(); }
  _bake() { const gl = this.gl; gl.useProgram(this.P.bake.p); gl.uniform1f(this.P.bake.U.seed, this.seed); gl.disable(gl.BLEND); this._full(this.neb); }
  _full(t) { const gl = this.gl; gl.bindVertexArray(this.vaoE); gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, t ? t.w : this.W, t ? t.h : this.H); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.max(2, Math.round(innerWidth * dpr * this.quality)), H = Math.max(2, Math.round(innerHeight * dpr * this.quality));
    if (W === this.W && H === this.H) return; this.W = this.canvas.width = W; this.H = this.canvas.height = H;
    const gl = this.gl; for (const t of this.targets || []) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
    this.scene = this._target(W, H, this.hdr); this.mips = []; let w = W, h = H; for (let i = 0; i < 6; i++) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); this.mips.push(this._target(w, h, this.hdr)); }
    this.targets = [this.scene, ...this.mips];
    this.s = Math.min(W / 1920, H / 1080); this.ox = (W - 1920 * this.s) / 2; this.oy = (H - 1080 * this.s) / 2;
  }
  nx(x) { return (x * this.s + this.ox) / this.W; } ny(y) { return 1 - (y * this.s + this.oy) / this.H; }
  add(kind, x, y, hx, hy, rot, c, a, c2, p) {
    if (this.n >= MAX) return; const d = this.data; let i = this.n++ * STRIDE;
    d[i++] = x; d[i++] = y; d[i++] = hx; d[i++] = hy; d[i++] = rot; d[i++] = kind; d[i++] = c[0]; d[i++] = c[1]; d[i++] = c[2]; d[i++] = a; d[i++] = c2 ? c2[0] : 0; d[i++] = c2 ? c2[1] : 0; d[i++] = c2 ? c2[2] : 0; d[i] = p || 0;
  }
  line(x0, y0, x1, y1, w, c, a, c2, p) { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); this.add(K.LINE, (x0 + x1) / 2, (y0 + y1) / 2, l / 2 + w, w, Math.atan2(dy, dx), c, a, c2 || c, p); }
  render(dt) {
    if (this.lost) { this.n = 0; return; }
    const gl = this.gl, u = this.u, { W, H } = this; this.t += dt; const t = this.t % 3600; const k = 1 - Math.exp(-dt * 1.6);
    for (const key in this.pal) for (let i = 0; i < 3; i++) this.pal[key][i] += (this.target[key][i] - this.pal[key][i]) * k; u.aurora += (this.aurT - u.aurora) * k; u.dawn += (u.dawnT - u.dawn) * (1 - Math.exp(-dt * 1.4)); if (u.dawn < 0.003) u.dawn = 0; const dw = u.dawn, p = {}; for (const key in this.pal) p[key] = this.pal[key].map((v, i) => v + (DAWN[key][i] - v) * dw * 0.92);
    gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0);
    const S = this.P.sky; gl.useProgram(S.p); gl.bindTexture(gl.TEXTURE_2D, this.neb.tex); gl.uniform1i(S.U.neb, 0); gl.uniform2f(S.U.res, W, H);
    gl.uniform3fv(S.U.top, p.top); gl.uniform3fv(S.U.mid, p.mid); gl.uniform3fv(S.U.low, p.low); gl.uniform3fv(S.U.nA, p.nebA); gl.uniform3fv(S.U.nB, p.nebB);
    gl.uniform1f(S.U.t, t); gl.uniform1f(S.U.lit, u.lit); gl.uniform1f(S.U.rot, u.rot); gl.uniform1f(S.U.aur, u.aurora * (1 - dw)); gl.uniform1f(S.U.dawn, dw); gl.uniform1f(S.U.hurt, u.hurt); gl.uniform2fv(S.U.par, u.par);
    const h = u.hole; if (h) gl.uniform4f(S.U.hole, (this.nx(h.x) - 0.5) * W / H, this.ny(h.y) - 0.5, h.r * this.s / H, h.a); else gl.uniform4f(S.U.hole, 0, 0, 0, 0);
    this._full(this.scene);
    if (this.n) {
      const R = this.P.spr; gl.useProgram(R.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.n * STRIDE));
      gl.uniform4f(R.U.view, 2 * this.s / W, -2 * this.s / H, 2 * this.ox / W - 1, 1 - 2 * this.oy / H); gl.uniform1f(R.U.t, t); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n); gl.disable(gl.BLEND);
    }
    this.n = 0;
    const D = this.P.down; gl.useProgram(D.p); gl.uniform1i(D.U.s, 0); let src = this.scene; for (let i = 0; i < this.mips.length; i++) { gl.bindTexture(gl.TEXTURE_2D, src.tex); gl.uniform2f(D.U.px, 1 / src.w, 1 / src.h); gl.uniform1f(D.U.first, i ? 0 : 1); this._full(this.mips[i]); src = this.mips[i]; }
    const Q = this.P.up; gl.useProgram(Q.p); gl.uniform1i(Q.U.s, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.mips.length - 1; i > 0; i--) { gl.bindTexture(gl.TEXTURE_2D, this.mips[i].tex); gl.uniform2f(Q.U.px, 0.5 / this.mips[i].w, 0.5 / this.mips[i].h); gl.uniform1f(Q.U.k, 0.62); this._full(this.mips[i - 1]); } gl.disable(gl.BLEND);
    const F = this.P.fin; gl.useProgram(F.p); gl.bindTexture(gl.TEXTURE_2D, this.scene.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.mips[0].tex); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.boat);
    gl.uniform1i(F.U.s, 0); gl.uniform1i(F.U.bl, 1); gl.uniform1i(F.U.boat, 2); gl.uniform2f(F.U.res, W, H); gl.uniform3fv(F.U.ridge, p.ridge); gl.uniform3fv(F.U.low, p.low); gl.uniform3fv(F.U.mid, p.mid);
    for (const q of ['lit', 'flash', 'calm', 'sat', 'grain', 'lake']) gl.uniform1f(F.U[q], u[q]); gl.uniform1f(F.U.t, t); gl.uniform1f(F.U.kind, this.kind); gl.uniform1f(F.U.seed, this.seed); gl.uniform2fv(F.U.par, u.par);
    const w = u.wave; if (w) gl.uniform4f(F.U.wave, this.nx(w.x), this.ny(w.y), w.r, w.a); else gl.uniform4f(F.U.wave, 0, 0, 0, 0);
    const bw = 190 * this.s, bh = bw * 0.75, bob = Math.sin(t * 0.9) * 0.0022, bx = this.nx(u.boatX) , by = 0.112 + bob; gl.uniform4f(F.U.bpos, bx, by, bw / W, bh / H); gl.uniform3f(F.U.lamp, bx + 0.766 * bw / W, by + 0.715 * bh / H, u.lamp);
    this._full(null); gl.activeTexture(gl.TEXTURE0);
  }
}
