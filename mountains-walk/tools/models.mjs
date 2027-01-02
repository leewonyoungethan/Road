import{clamp,mix,sstep,smin,smax,hash3,vnoise,fbm,worley,sph,ell,box,cap,cyl,torus,rot,rocky,rockMeta}from'./sdf.mjs';
const H=Math.hypot,A=Math.abs,sin=Math.sin,cos=Math.cos,PI=Math.PI;
// rock part helper
const R=(name,base,min,max,cell,o={},x={})=>({name,min,max,cell,grid:x.grid??Math.max(cell*1.35,(max[0]-min[0]+max[1]-min[1]+max[2]-min[2])/66),disp:(o.step??1)+(o.crack??.8),ao:x.ao??cell*7,
 f:(a,b,c)=>rocky(a,b,c,base(a,b,c),o),meta:(a,b,c)=>{const m=rockMeta(a,b,c,o);return x.meta?x.meta(a,b,c,m):m},...x.more});

// ============ WORLD PROPS ============
const karst=(seed,h,r,lean=0)=>(x,y,z)=>{const t=y/h,ox=lean*t*t*h*.25+4*sin(y*.045+seed),oz=3*cos(y*.05+seed*2);x-=ox;z-=oz;
 const a=Math.atan2(z,x),rad=r*(1.12-.34*t+.55*Math.pow(1-clamp(t,0,1),4)+.11*sin(y*.19+seed)+.08*sin(y*.47+seed*3)+.13*sin(a*3+seed+y*.02)+.06*sin(a*7+seed*5));
 const strata=.9*A(((y*.16+fbm(x*.05,y*.02,z*.05,2)*1.2)%1+1)%1-.5)*2;
 return smax((H(x,z)-rad-strata)*.8,y-h-1.5*vnoise(x*.15,0,z*.15)*2,3)};
const pil=(n,seed,h,r,lean)=>{const b=karst(seed,h,r,lean),ex=r*1.75+Math.abs(lean)*h*.25+7;return R(n,b,[-ex,-14,-ex],[ex,h+6,ex],Math.max(1.05,r/11),{cell:r*.62,step:1.7,crack:1.1,rough:1,sy:.55,seed},{grid:r/4.2})};
const arch=(n,seed,w,h,t)=>R(n,(x,y,z)=>{const q=H(x/w,Math.max(y,0)/h);const ring=A(q-1)*Math.min(w,h)-t*(1.1+.25*sin(x*.13+seed)+.35*(1-clamp(y/h,0,1)));const d=smax(ring,A(z)-t*(.95+.2*sin(x*.2+seed)),5);return d*.72},[-w-t*2.1,-10,-t*1.9],[w+t*2.1,h+t*2,t*1.9],1.25,{cell:6.5,step:1.6,crack:1,rough:1,seed},{grid:2.4});
const bould=(n,seed,s)=>R(n,(x,y,z)=>{let d=ell(x,y,z,s,s*.78,s*.9);for(let i=0;i<7;i++){const a=hash3(seed,i,1)*6.28,e=hash3(seed,i,2)*2-.8,l=H(1,e);d=smax(d,(cos(a)*x+sin(a)*z+e*y)/l-s*(.62+.25*hash3(seed,i,3)),s*.12)}return d},[-s*1.2,-s,-s*1.2],[s*1.2,s,s*1.2],s/16,{cell:s*.9,step:s*.06,crack:s*.05,rough:s*.05,seed},{grid:s/7});
const island=(n,seed,r,dp)=>R(n,(x,y,z)=>{const a=Math.atan2(z,x),q=H(x,z),rr=r*(1+.14*sin(a*3+seed)+.08*sin(a*5+seed*2));const t=clamp(-y/dp,0,1);const cone=q-rr*(1-Math.pow(t,.75))-1.5*sin(y*.5+a*4);return smax(smax(cone*.62,y-1.5-2.2*vnoise(x*.07,seed,z*.07),3),-y-dp,2)},[-r*1.35,-dp-3,-r*1.35],[r*1.35,8,r*1.35],r/17,{cell:r*.36,step:1.8,crack:1.2,rough:1.3,sy:.6,seed},{grid:r/8});
// little tiled pavilion (정자)
const C=(h)=>[h>>16,h>>8&255,h&255];
const roofY=(x,z,w)=>{const m=Math.max(A(x),A(z)),n=Math.min(A(x),A(z));return 3.1*Math.pow(clamp(1-m/w,0,1),1.35)+.55*Math.pow(n/w,4)*Math.pow(m/w,4)*3};
const pav={name:'pavilion',min:[-5.2,-.6,-5.2],max:[5.2,9,5.2],cell:.15,grid:.55,ao:1.2,eps:.06,disp:.3,slack:2.2,
 f:(x,y,z)=>{const ax=A(x),az=A(z);let d=box(x,y-.15,z,3.7,.35,3.7,.1);d=Math.min(d,cyl(ax-2.9,y-2.2,az-2.9,.22,2.2));
  const rail=Math.min(box(ax-2.9,y-1.25,z,.08,.09,2.9),box(x,y-1.25,az-2.9,2.9,.09,.08));d=Math.min(d,rail);for(let i=-2;i<3;i++)d=Math.min(d,box(ax-2.9,y-.85,z-i*.97,.05,.4,.05),box(x-i*.97,y-.85,az-2.9,.05,.4,.05));
  d=Math.min(d,box(x,y-4.15,z,3.25,.3,3.25,.05));const w=4.7,ry=4.5+roofY(x,z,w),m=Math.max(ax,az);const rib=.07*A(sin((ax>az?z:x)*6.5));let r=Math.max((A(y-ry+.16)-.2-rib)*.66,m-w);r=Math.min(r,sph(x,y-7.8,z,.34),cap(x,y,z,0,7.6,0,0,8.7,0,.14,.03));
  const dg=A(ax-az)*.7;r=Math.min(r,Math.max(H(dg,(y-ry-.08)*.75)-.17,m-w));return Math.min(d,r)},
 color:(x,y,z,nx,ny)=>{const ry=4.5+roofY(x,z,4.7);if(y>ry-.12)return C(0x2f4d63);if(y>4.45)return C(0x3f9b86);if(y>3.8)return A(sin(x*3)*sin(z*3+1.57))>.5?C(0x3aa08a):C(0xd1553a);if(y>.55)return y<1.5&&!(A(x)>2.6&&A(z)>2.6)?C(0x8a5a3a):C(0xc4452f);return C(0xb9ad98)},meta:()=>({tone:.5,crack:0,moss:0})};
const jang={name:'totem',min:[-1.7,-.6,-1.5],max:[1.7,7.6,2],cell:.11,grid:.4,ao:.6,eps:.05,slack:2,disp:.2,
 f:(x,y,z)=>{const ax=A(x);let d=cyl(x,y-3,z,.85+.08*sin(y*2),3.4,.1);d=smin(d,ell(x,y-5.1,z+.02,1.05,1.25,1),.3);d=Math.min(d,cyl(x,y-6.35,z,1.3,.13,.05),cyl(x,y-6.8,z,.72,.45,.1));
  d=smin(d,cap(x,y,z,0,5.3,.95,0,4.75,1.25,.16,.3),.12);d=smin(d,torus(ax-.42,z-.82,y-5.35,.27,.1),.05);d=Math.min(d,sph(ax-.42,y-5.35,z-.86,.19));d=smin(d,cap(x,y,z,.2,5.78,.95,.75,5.9,.8,.1),.05);d=smin(d,cap(x,y,z,-.2,5.78,.95,-.75,5.9,.8,.1),.05);
  d=smax(d,-box(x,y-4.25,z-1,.55,.2,.4,.08),.05);for(let i=-2;i<3;i++)d=Math.min(d,box(x-i*.2,y-4.25,z-.88,.08,.17,.06));return d},
 color:(x,y,z)=>{const ax=A(x);if(y>6.15)return C(0x2b2f3a);if(H(ax-.42,y-5.35)<.21&&z>.8)return H(ax-.42,y-5.35)<.1?C(0x17171d):C(0xf4efe0);if(A(y-4.25)<.19&&ax<.52&&z>.75)return C(0xf4efe0);if(y>5.68&&z>.6)return C(0x2b2f3a);if(y>4)return C(0xd2583b);if(z>.5&&ax<.38&&y<3.6&&y>.9)return C(0xe9dcc0);return C(0x9a6742)},meta:()=>({tone:.5,crack:0,moss:0})};
const cairn=R('cairn',(x,y,z)=>{let d=99,yy=0;for(let i=0;i<6;i++){const s=1.5*Math.pow(.78,i);d=Math.min(d,ell(x-.15*sin(i*2.3),y-yy-s*.5,z-.12*cos(i*3.1),s*1.15,s*.55,s));yy+=s*.95}return d},[-2,-.5,-2],[2,6,2],.16,{cell:2,step:.05,crack:.02,rough:.12,seed:3},{grid:.5});

// ============ BOSS 1 : 현무 tortoise ============
const shellPeaks=[[0,8,-4,0,38,-7,13,4.2],[-13,6,6,-16,27,7,9,3],[13,6,2,15,30,-1,9.5,3],[-9,5,-20,-11,24,-24,9,3],[9,5,-21,12,19,-25,8,2.6],[3,7,16,4,23,18,8,2.6]];
const oT={cell:8.5,step:2.2,crack:1.3,rough:1.3,seed:2};
const turtle=()=>[
 R('tBody',(x,y,z)=>{let d=ell(x,y-2,z,29,19,37);d=smax(d,-(y+9+.006*z*z),6);d=smin(d,smax(ell(x,y+2,z,33,8,41),-(y+7),3),5);d=smin(d,ell(x,y+7,z,22,9,31),5);
  for(const p of shellPeaks)d=smin(d,cap(x,y,z,...p)+1.6*sin(y*.4+p[0])*.5,7);return d*.85},[-37,-19,-45],[37,44,45],1.35,oT,{ao:13}),
 R('tNeck',(x,y,z)=>smin(cap(x,y,z,0,0,-4,0,3,20,9.5,7.5),cap(x,y,z,0,4,0,0,8,16,6,4.5),4),[-13,-12,-16],[13,16,31],.95,{cell:6,step:1.3,crack:.8,rough:.7,seed:4}),
 R('tHead',(x,y,z)=>{const ax=A(x);let d=ell(x,y,z-7,9.5,8.5,12);d=smin(d,ell(x,y-1,z-17,6.5,5.5,7),4);d=smin(d,cap(x,y,z,0,2,20,0,-4.5,24.5,3.6,1.5),2);d=smax(d,-(y+4.5),1);
  d=smin(d,cap(ax,y,z,4.5,6,10,8.5,5,4,2.6,2),1.6);d=smax(d,-sph(ax-7.6,y-2.1,z-10.5,2.7),1);d=smin(d,cap(ax,y,z,5,6,0,10,15,-9,3,.7),2);d=smin(d,cap(x,y,z,0,8,4,0,13,-4,2.8,.8),2);return d},[-15,-10,-15],[15,20,29],.72,{cell:5,step:.45,crack:.3,rough:.4,seed:6},{meta:(a,b,c,m)=>({tone:m.tone*.6+.3,crack:m.crack*.45})}),
 R('tJaw',(x,y,z)=>smax(smin(ell(x,y,z-9,7.2,4,13),cap(x,y,z,0,-2,6,0,-5,1,3,1),2),y-1.2,1),[-9,-8,-7],[9,3,24],.7,{cell:5,step:.8,crack:.5,rough:.5,seed:7}),
 R('tLegU',(x,y,z)=>smin(cap(x,y,z,0,1,0,0,-16,0,10,8),ell(x,y+2,z,11,9,11),4),[-15,-27,-15],[15,13,15],1,{cell:6,step:1.5,crack:.9,rough:.8,seed:8}),
 R('tLegL',(x,y,z)=>{let d=smin(cap(x,y,z,0,0,0,0,-11,0,7.6,8.4),cyl(x,y+12.5,z,9.5,2.8,1.5),4);for(const a of[-.7,0,.7]){const s=sin(a)*9.3,c=cos(a)*9.3;d=smin(d,cap(x,y,z,s*.8,-11,c*.8,s*1.2,-14,c*1.2,3,2),1.5)}return smax(d,-y-16,1)},[-14,-18,-13],[14,10,16],.9,{cell:5.5,step:1.2,crack:.8,rough:.7,seed:9}),
 R('tTail',(x,y,z)=>smin(cap(x,y,z,0,0,4,0,-5,-24,7.5,2),cap(x,y,z,0,5,-4,0,8,-10,3,1),3),[-10,-11,-29],[10,12,13],.85,{cell:5,step:1,crack:.7,rough:.6,seed:10})];

// ============ BOSS 2 : 돌하르방 ============
const pores=(x,y,z,s)=>{const w=worley(x/s,y/s,z/s);return w.id>.45?(1-sstep(.12,.3,w.f1))*s*.22:0};
const oH={cell:11,step:.9,crack:.5,rough:.6,seed:12};const PR=(b,s=2.6)=>(x,y,z)=>{const d=b(x,y,z);return A(d)<3?d+pores(x,y,z,s):d};
const fingers=(x,y,z,L=7)=>{let d=box(x,y+3.5,z,2.6,4,4.6,1.6);for(let i=0;i<4;i++){const o=-3.3+i*2.2;d=smin(d,cap(x,y,z,0,-6,o,-.5,-6-L*.55,o*1.05,1.35),.5);d=smin(d,cap(x,y,z,-.5,-6-L*.55,o*1.05,-2.2,-6-L,o*1.05,1.3,1.1),.4)}return smin(d,cap(x,y,z,0,-2,4.2,-1.8,-7,6.6,1.5,1.2),.7)};
const harubang=()=>[
 R('hPelvis',PR((x,y,z)=>smin(ell(x,y,z,13,8,11),cyl(x,y-3,z,12.2,3,2),4)),[-15,-10,-13],[15,9,13],.95,oH),
 R('hTorso',PR((x,y,z)=>{let d=ell(x,y-13,z,14,20,11.8);d=smin(d,ell(x,y-9,z-3,12,11,10.5),5);d=smin(d,ell(A(x)-9,y-23,z,6.5,6,7),4);d=smax(d,-(y+2),2);d=smin(d,torus(x/1.14,y-4.5,z/1.0,11.9,1.1),.8);return d}),[-18,-5,-15],[18,35,16],1.1,oH,{ao:9}),
 R('hHead',PR((x,y,z)=>{const ax=A(x);let d=ell(x,y-10,z,11.4,14,10.6);d=smin(d,ell(x,y-5,z-1,11.5,8,10.5),4);
  d=smin(d,cap(x,y,z,0,13.5,9.5,0,6.2,13,1.5,2.9),1.2);d=smin(d,sph(ax-1.9,y-5.8,z-11.8,1.8),.9);
  d=smin(d,torus(ax-5,z-9.3,y-12,3.1,.75),.5);d=smin(d,sph(ax-5,y-12,z-7.9,2.75),.3);d=smin(d,cap(ax,y,z,1.9,16.1,10.1,7.8,16.6,7.6,1.1),.8);
  d=smax(d,-cap(ax,y,z,0,1.6,11.6,4.3,2,9.9,.55),.5);d=smin(d,cap(ax,y,z,0,.2,11,3.4,.6,10,.9),.7);d=smin(d,ell(ax-11.2,y-9,z+.5,1.7,4.6,2.7),.9);
  d=smin(d,cyl(x,y-19.5,z,13.2,1.1,.9),1);d=smin(d,ell(x,y-21,z,9.8,9.5,9.6),1.2);return d}),[-15,-5,-14],[15,32,18],.8,{...oH,cell:9,step:.4,crack:.25,rough:.4},{ao:5,meta:(a,b,c,m)=>({tone:m.tone*.6+.3,crack:m.crack*.45})}),
 R('hArmU',PR((x,y,z)=>cap(x,y,z,0,0,0,0,-15,0,6,4.8),2),[-8,-22,-8],[8,8,8],.8,oH),
 R('hArmL',PR((x,y,z)=>smin(smin(cap(x,y,z,0,0,0,0,-12,0,4.8,4.3),torus(x,y+10.5,z,4.3,.9),.6),fingers(x,y+13.5,z,7),1),2),[-8,-30,-8],[8,7,10],.68,{...oH,cell:8,step:.5},{ao:3.5}),
 R('hLegU',PR((x,y,z)=>cap(x,y,z,0,0,0,0,-10,0,7.2,6.4),2),[-9,-19,-9],[9,9,9],.85,oH),
 R('hLegL',PR((x,y,z)=>{let d=cap(x,y,z,0,0,0,0,-8,0,6.3,6);d=smin(d,box(x,y+10,z-2.5,6,2.6,8.5,2.2),2.5);return smax(d,-y-12.4,.6)},2),[-8,-14,-10],[8,8,13],.8,oH),
 ];

// ============ BOSS 3 : 이무기 serpent ============
const oS={cell:5.5,step:.9,crack:.6,rough:.5,seed:21};
const scale=(x,y,z,r)=>{const a=Math.atan2(x,y)*5.1,u=z*.55+(Math.floor(a)&1)*.5;return .5*A(((u%1)+1)%1-.5)};
const serpent=()=>[
 R('sHead',(x,y,z)=>{const ax=A(x);let d=ell(x,y+.5,z-5,8.2,7.3,12);d=smin(d,box(x,y+.2,z-18,5.2,3.6,10,2.6),4);d=smax(d,-(y+3.4),.8);d=smin(d,ell(ax-3,y-3.7,z-26,2.2,1.9,2.8),1.2);
  d=smin(d,cap(ax,y,z,3.4,5.6,13,8,7,2,2,2.2),1.5);d=smax(d,-sph(ax-6.9,y-2.6,z-9,2.5),.7);
  d=smin(d,cap(ax,y,z,4.5,5.5,0,9,15,-12,2.6,1.7),1.5);d=smin(d,cap(ax,y,z,9,15,-12,8,22,-23,1.7,.4),1);d=smin(d,cap(ax,y,z,8.6,14,-11,13.5,18,-12,1.3,.4),.8);
  d=smin(d,cap(ax,y,z,7.5,-1,-1,15,-2,-11,2.6,.4),1.5);d=smin(d,cap(ax,y,z,7.5,2,-3,14,5,-13,2.2,.3),1.5);for(let i=0;i<5;i++)d=smin(d,cap(ax,y,z,4.1,-2.6,13+i*3,4.3,-5.2,13.4+i*3,.75,.15),.3);return d},[-17,-8,-26],[17,24,31],.72,{...oS,cell:4.5,step:.5,crack:.4},{ao:4.5,meta:(a,b,c,m)=>({tone:m.tone*.6+.3,crack:m.crack*.45})}),
 R('sJaw',(x,y,z)=>{let d=smax(box(x,y,z-12,4.9,2.6,14,2.2),y-1,.6);for(let i=0;i<4;i++)d=smin(d,cap(A(x),y,z,3.7,.6,14+i*3,3.8,3,14.3+i*3,.7,.15),.3);return smin(d,cap(x,y,z,0,-1,10,0,-8,6,2,.3),1)},[-7,-10,-4],[7,4,28],.62,oS),
 R('sSeg',(x,y,z)=>{let d=(H(x,y*1.03)-7.1+.07*A(z)-scale(x,y,z))*.9;d=smax(d,A(z)-7.5,2.5);d=smin(d,smax(cyl(x,y+4.6,z,0,0)*0+ell(x,y+4,z,4.8,4.4,7.5),A(((z*.4%1)+1)%1-.5)*-1+.05,1.2),1.2);d=smin(d,cap(x,y,z,0,5.5,2,0,12.5,-4.5,2.5,.4),1.6);d=smin(d,cap(A(x),y,z,4.5,5,1,8,8.5,-4,1.6,.3),1.2);return d},[-11,-11,-9.5],[11,14.5,9.5],.72,oS,{ao:4}),
 R('sTail',(x,y,z)=>{let d=cap(x,y,z,0,0,4,0,0,-20,5.4,1)-scale(x,y,z)*.6;d=smin(d,smax(ell(x,y-1,z+24,.9,8,10),-(z+34-A(y)*.9),1),1.2);return smin(d,cap(x,y,z,0,4,0,0,9,-6,2,.3),1)},[-7,-11,-37],[7,13,10],.68,oS)];

// ============ BOSS 4 : 구름고래 sky whale ============
const oW={cell:9,step:1.2,crack:.7,rough:.7,seed:31};
const pleat=(x,y)=>y<-2?.8*Math.max(0,sin(Math.atan2(x,-y)*13))*sstep(-2,-7,y):0;
const whale=()=>[
 R('wFront',(x,y,z)=>{const ax=A(x);let d=ell(x,y,z-9,18,15.5,40);d=smin(d,ell(x,y+2,z-32,13.5,10,20),5);d=d+pleat(x,y);d=smax(d,-cap(ax,y,z,0,-3,54,15.5,-1.2,20,.9),.9);d=smin(d,ell(ax-15.6,y-1.8,z-17,2.4,2.1,3),1.2);d=smax(d,-(z+13),4);
  d=smin(d,smax(ell(x,y-13.2,z-2,14,4.5,24),-(z+13),3),3);d=smin(d,cap(x,y,z,-4,15,4,-5,31,2,6,2),3);d=smin(d,cap(x,y,z,6,15,-4,8,25,-5,5,1.6),3);for(let i=0;i<5;i++)d=smin(d,sph(ax-3,y-10+i*.8,z-30-i*3.4,1.3),1);return d},[-22,-21,-17],[22,35,55],1.15,{...oW,step:.7,crack:.45},{ao:10,meta:(a,b,c,m)=>({tone:m.tone*.6+.3,crack:m.crack*.45})}),
 R('wMid',(x,y,z)=>{const r=mix(17,10.5,sstep(8,-34,z));let d=(H(x/1.08,y)-r)*.9+pleat(x,y)*.8;d=smax(d,A(z+13)-22,5);d=smin(d,cap(x,y,z,0,9,-16,0,17,-25,4.5,1),3);d=smin(d,smax(ell(x,y-13,z,11,3.5,14),z-8,2),3);return d},[-20,-19,-38],[20,21,12],1.15,oW,{ao:9}),
 R('wTail',(x,y,z)=>{let d=cap(x,y*.9,z,0,0,4,0,0,-34,9.6,3.4);return smin(d,cap(x,y,z,0,5,-14,0,10,-20,2.5,.5),2)},[-11,-12,-39],[11,13,15],.95,oW),
 R('wFluke',(x,y,z)=>{const ax=A(x);let d=smax(ell(ax-10,y-.04*ax*ax*.1,z+5+.28*ax,14,2,7.5),-(z+14-.0*ax),1);d=smax(d,-cyl(x,y,z+19,7,9),2);return smin(d,ell(x,y,z,4,2.8,7),3)},[-26,-5,-19],[26,7,8],.85,oW),
 R('wFin',(x,y,z)=>{const t=clamp(x/34,0,1);let d=ell(x-16,y,z+.25*x-1+.006*x*x,19,2.3,6.8);d=smin(d,ell(x,y,z,6,3.6,6.5),3);return d+.5*Math.max(0,sin(z*1.3+x*.4))*t*.6},[-8,-5,-21],[37,6,10],.85,oW)];

// ============ BOSS 5 : 백호 tiger ============
const oB={cell:7,step:.7,crack:.35,rough:.45,seed:41};
const stripe=(u,v,w)=>sstep(.62,.8,A(sin(u*.62+1.5*vnoise(u*.12,v*.16,w*.16)+.25*A(v))))*sstep(-.35,.1,vnoise(v*.1+9,w*.15,u*.1)+.25);
const BT=(n,b,mn,mx,c,x={})=>R(n,(a,p,q)=>b(a,p,q)+.45*stripe(q,p,a),mn,mx,c,oB,{...x,meta:(a,p,q,m)=>({tone:m.tone,crack:stripe(q,p,a),moss:undefined})});
const tiger=()=>[
 BT('bChest',(x,y,z)=>{let d=ell(x,y,z,10.5,12.5,16);d=smin(d,ell(A(x)-6,y-3,z-5,6,9,8),4);d=smin(d,cap(x,y,z,0,3,6,0,10,19,9,7.5),5);d=smin(d,cap(x,y,z,0,10,-6,0,11,-16,5,5),5);for(let i=0;i<4;i++)d=smin(d,cap(x,y,z,0,9,9-i*7,0,17-i,5-i*7,3,.6),2);return d},[-15,-16,-24],[15,22,30],.95,{ao:8}),
 BT('bHip',(x,y,z)=>{let d=ell(x,y,z+2,9,10.5,14);d=smin(d,ell(A(x)-5.5,y,z+5,5.5,9,8),4);d=smin(d,cap(x,y,z,0,2,0,0,3,18,8,7.5),5);for(let i=0;i<2;i++)d=smin(d,cap(x,y,z,0,8,5-i*7,0,14-i*2,1-i*7,2.6,.6),2);return d},[-13,-13,-19],[13,17,29],.95,{ao:8}),
 BT('bHead',(x,y,z)=>{const ax=A(x);let d=ell(x,y,z-3,9,8.5,9);d=smin(d,ell(ax-2.2,y+2.4,z-11,3.5,3.3,5.5),2);d=smin(d,box(x,y-.5,z-11,2.4,1.5,5.5,1.2),1.5);d=smax(d,-(y+4.6),.8);d=smin(d,ell(x,y+.2,z-16.6,1.9,1.3,1.1),.5);
  d=smin(d,cap(ax,y,z,1.6,4.2,10,7,5.7,6.5,1.5,1.3),1);d=smax(d,-ell(ax-4.6,y-2,z-10.4,2,1.25,2),.6);d=smin(d,smax(ell(ax-6.6,y-9.2,z-1,3,4,1.7),-sph(ax-6.4,y-9,z-3,2.3),.5),1.5);d=smin(d,cap(ax,y,z,7,-2,2,11.5,-3.5,-5,3,.5),2);d=smin(d,cap(ax,y,z,7,1.5,0,11.5,2,-7,2.6,.4),2);d=smin(d,cap(ax,y,z,2.6,-4,12.4,2.7,-8.8,13,.95,.15),.4);return d},[-14,-10,-10],[14,15,20],.64,{ao:4}),
 BT('bJaw',(x,y,z)=>{let d=smax(ell(x,y,z-7,4.4,2.9,8.4),y-.8,.6);return smin(d,cap(A(x),y,z,2.3,0,12,2.4,3.6,12.6,.8,.15),.3)},[-6,-5,-3],[6,5,17],.55),
 BT('bLegU',(x,y,z)=>smin(cap(x,y,z,0,0,0,0,-14,0,6.2,4.1),ell(x,y+2,z-.5,5.5,8,6.5),3),[-8,-20,-9],[8,8,9],.75),
 BT('bLegL',(x,y,z)=>{let d=cap(x,y,z,0,0,0,0,-11,0,4.1,3.3);d=smin(d,ell(x,y+12.4,z-2,4.7,3,6),2);for(let i=-1;i<2;i++){d=smin(d,ell(x-i*2.8,y+12.9,z-6.2,1.7,1.9,2.4),.7);d=smin(d,cap(x,y,z,i*2.8,-13,8,i*2.9,-14.5,9.8,.65,.15),.3)}return smax(d,-y-15,.4)},[-7,-16.5,-7],[7,6,12],.65,{ao:3.5}),
 BT('bTail',(x,y,z)=>cap(x,y,z,0,0,1,0,0,-10,2.9,2.6),[-4,-4,-14],[4,4,5],.6)];

// ============ BOSS 6 : 산신 mountain king ============
const oK={cell:12,step:2,crack:1.2,rough:1.3,seed:51};
const kHair=(x,y,z)=>{const ax=A(x);let d=smax(ell(x,y+12,z-5,11.5,22,7.5)-beard(x,y,z),y-1.2,1.5);d=Math.min(d,cap(ax,y,z,1.3,1.4,14.6,9,-2,11.8,2.3,1.5),cap(ax,y,z,9,-2,11.8,14,-10,9,1.5,.4));return Math.min(d,cap(ax,y,z,2,14.6,12.8,8,17.6,10.6,1.9,2.2),cap(ax,y,z,8,17.6,10.6,15.5,15,6,2.2,.5))};
const beard=(x,y,z)=>{const a=x*.9+1.6*fbm(x*.1,y*.06,1,2);return .9*A(((a*.28%1)+1)%1-.5)*2};
const king=()=>[
 R('kBase',(x,y,z)=>{const q=H(x,z),a=Math.atan2(z,x);const r=17+34*Math.pow(clamp(-y/46,0,1),1.5)+2.2*sin(a*9+y*.06)+1.2*sin(y*.35);return smax((q-r)*.72,A(y+22)-24,4)},[-58,-47,-58],[58,4,58],2,oK,{ao:16}),
 R('kTorso',(x,y,z)=>{const ax=A(x);let d=ell(x,y-18,z,22,26,16);d=smin(d,ell(ax-17,y-32,z,11.5,10,11.5),6);d=smax(d,-(y+2),3);for(const p of[[20,38,-2,24,56,-4,6,1],[27,34,3,34,46,3,4.5,.8],[13,40,-8,14,54,-11,5,1]])d=smin(d,cap(ax,y,z,...p),3);d=smin(d,torus(x/1.25,y-5,z/.95,16.5,1.8),1.5);return d},[-42,-5,-20],[42,60,22],1.55,oK,{ao:13}),
 R('kHead',(x,y,z)=>{const ax=A(x);let d=ell(x,y-9,z,13,14,11.5);d=smin(d,ell(ax-7.2,y-4.6,z-8,3.8,3.2,3.6),1.4);d=smax(d,-ell(ax-5.3,y-10.6,z-12,3.9,2.5,4.6),.8);d=smin(d,cap(x,y,z,0,13.5,10.6,0,4.8,15.8,1.8,3.5),1.2);d=smin(d,ell(ax-2.9,y-4.6,z-13.6,2,1.7,2.1),.8);d=smin(d,ell(ax-13.4,y-8,z,1.9,6,3.2),1);
  d=Math.min(d,kHair(x,y,z)*.9);
  for(const p of[[0,21,-1,0,43,-5,6,1],[7,20,-1,11,35,-4,4.8,.9],[11.5,16,-3,19,29,-6,3.8,.7]])d=smin(d,cap(ax,y,z,...p),2.2);return d},[-24,-36,-14],[24,46,21],1,{...oK,cell:8,step:.3,crack:.2,rough:.3},{ao:7,meta:(a,b,c,m)=>kHair(a,b,c)<1.1?{tone:1,crack:0,moss:0}:{tone:m.tone*.35+(b>21?.35:.05),crack:m.crack*.3,moss:b>24?m.moss:0}}),
 R('kHand',(x,y,z)=>{let d=box(x,y,z,9,4,9,3.4);for(let i=0;i<4;i++){const o=-6.9+i*4.6,l=[0,2.5,2,-.8][i];d=smin(d,cap(x,y,z,o,0,7,o*1.1,-.5,15+l,2.7,2.4),1);d=smin(d,cap(x,y,z,o*1.1,-.5,15+l,o*1.12,-4,21+l,2.4,1.9),.6)}d=smin(d,cap(x,y,z,8,-1,-1,15.5,-2,5,2.9,2.5),1.5);d=smin(d,cap(x,y,z,15.5,-2,5,17,-4.5,10.5,2.5,1.9),.7);d=smin(d,smax(cyl(x,z+10,y,5.5,5,1),-cyl(x,z+15,y,3,4),1),1.5);return d},[-14,-9,-18],[21,7,29],.95,{...oK,cell:7,step:.9,crack:.6,rough:.6},{ao:6}),
 R('kFist',(x,y,z)=>{let d=box(x,y,z,9,7,8,4);for(let i=0;i<4;i++){const o=-6.9+i*4.6;d=smin(d,cap(x,y,z,o,2.6,8.5,o,-4.5,8.8,2.9,2.7),.7)}d=smin(d,cap(x,y,z,9,0,1,5,-2.5,11.5,2.9,2.4),1);return smin(d,cyl(x,z+10,y,6,4,1),1.5)},[-13,-10,-17],[14,10,15],.9,{...oK,cell:7,step:.9,crack:.6,rough:.6},{ao:6})];

// ============ small things ============
const oM={cell:.9,step:.12,crack:.09,rough:.08,seed:61};
const minis=()=>[
 R('mBody',(x,y,z)=>{const ax=A(x);let d=ell(x,y,z,1.05,.85,1.35);d=smin(d,ell(x,y+.1,z-1.1,.75,.6,.7),.3);d=smax(d,-sph(ax-.42,y-.16,z-1.55,.24),.08);d=smin(d,cap(ax,y,z,.35,.5,.9,.85,1.35,.2,.2,.04),.12);d=smin(d,cap(x,y,z,0,-.1,-1,0,.25,-2.6,.5,.06),.25);return d},[-1.4,-1.1,-2.9],[1.4,1.6,2.1],.075,oM,{grid:.4}),
 R('mWing',(x,y,z)=>{let d=ell(x-1.5,y,z+.25*x*.6,1.7,.13,.95);return smin(d,cap(x,y,z,-.1,0,.3,2.6,.1,.3,.2,.06),.12)},[-.4,-.4,-1.8],[3.4,.5,1],.08,oM,{grid:.4}),
 R('crystal',(x,y,z)=>{let d=99;for(const[a,b,c,h,r,tx,tz]of[[0,0,0,3.4,.8,0,0],[.9,0,.2,2.2,.55,.5,.1],[-.8,0,.4,2,.5,-.5,.3],[.1,0,-.9,1.9,.5,.1,-.55],[-.2,0,.9,1.5,.42,-.1,.6]]){const X=x-a-tx*Math.max(y,0)*.6,Z=z-c-tz*Math.max(y,0)*.6;let q=-9;for(let i=0;i<5;i++){const t=i*1.2566+a*3;q=Math.max(q,cos(t)*X+sin(t)*Z-r*(1-.12*y))}q=Math.max(q,(y-h+H(X,Z)*1.3)*.6,-y-.8);d=Math.min(d,q)}return d},[-2.8,-.8,-2.8],[2.8,3.7,2.8],.1,{cell:9,step:0,crack:0,rough:0},{grid:.5}),
 R('core',(x,y,z)=>{const s=H(x,y,z);const a=Math.atan2(y,x),p=A(sin(a*3));let d=sph(x,y,z,1.55);for(let i=0;i<7;i++){const t=i*2.399,u=1-i/3.4,v=Math.sqrt(Math.max(0,1-u*u));d=smax(d,(cos(t)*v*x+sin(t)*v*y+u*z)-1.3,.06)}return d},[-1.8,-1.8,-1.8],[1.8,1.8,1.8],.09,{cell:9,step:0,crack:0,rough:0},{grid:.5}),
 R('ring',(x,y,z)=>{const a=Math.atan2(y,x),q=H(x,y);let d=H(Math.max(A(q-2.9)-.5,0),z*.9)-.42;const s=A(((a/PI*4%1)+1)%1-.5);return smax(d,(.05-s)*q*.9,.1)},[-4,-4,-1],[4,4,1],.13,{cell:2,step:.15,crack:.08,rough:.12},{grid:.5})];

// ============ HERO ============
const B={hips:0,spine:1,chest:2,neck:3,head:4,uaL:5,faL:6,haL:7,uaR:8,faR:9,haR:10,thL:11,shL:12,ftL:13,thR:14,shR:15,ftR:16};
export const bonePos=[[0,.78,0],[0,.9,0],[0,1.05,0],[0,1.2,0],[0,1.27,0],[.15,1.15,0],[.4,1.15,0],[.63,1.15,0],[-.15,1.15,0],[-.4,1.15,0],[-.63,1.15,0],[.1,.74,0],[.1,.41,0],[.1,.09,0],[-.1,.74,0],[-.1,.41,0],[-.1,.09,0]];
export const boneParent=[-1,0,1,2,3,2,5,6,2,8,9,0,11,12,0,14,15];
const bp=(n)=>bonePos[B[n]],seg=(a,b)=>({i:B[a],a:bp(a),b:b?(typeof b==='string'?bp(b):b):bp(a)});
const P=(name,f,color,min,max,cell,bones,o={})=>({name,f,color:(x,y,z,...n)=>{const c=color(x,y,z,...n);return typeof c==='number'?C(c):c},min,max,cell,bones,ao:o.ao??.09,eps:cell*.7,slack:2.2,meta:()=>({tone:.5,crack:0,moss:0}),disp:.03,sharp:o.sharp??4});
const J=0x1d5f6e,J2=0x17505f,WH=0xf6efdf,RD=0xe5432c,PT=0xece2cc,DK=0x2a2f45,SK=0xf7cda6,BZ=0xc98b3c;
const hero=()=>[
 P('head',(x,y,z)=>{const ax=A(x);y-=1.44;let d=ell(x,y,z,.178,.18,.172);d=smin(d,ell(x,y+.07,z-.03,.13,.11,.13),.06);d=smin(d,sph(ax-.178,y+.02,z,.035),.02);d=smin(d,sph(x,y+.045,z-.176,.014),.015);d=smin(d,cap(x,y,z,0,-.1,0,0,-.27,0,.06),.03);return d},
  (x,y,z)=>{y-=1.44;const ax=A(x);if(z>.08){const e=H((ax-.07)/.03,(y+.01)/.047);if(e<1){return H((x-.082+(x<0?.14:0))/1,(y-.012))<.013?0xffffff:0x2b1d22}if(H((ax-.072)/.045,(y-.062+.25*A(ax-.07))/.011)<1)return 0x3a2620;if(H((ax-.11)/.032,(y+.068)/.018)<1)return 0xf4a07f;if(ax<.026&&A(y+.088-.25*ax*ax*20*.1)<.0065)return 0x8a3b32}return SK},[-.24,1.14,-.22],[.24,1.64,.24],.0085,[{i:4}]),
 P('hair',(x,y,z)=>{const ax=A(x);y-=1.44;let d=smax(ell(x,y-.012,z+.014,.2,.2,.196),-smax(smax(ell(x,y+.05,z-.15,.15,.135,.16),y-.105,.02),-z+.02,.01),.02);d=smax(d,-(y+.13),.02);d=smin(d,cap(ax,y,z,.165,.03,.1,.17,-.12,.075,.03,.008),.02);d=smin(d,cap(x,y,z,.03,.1,.17,-.05,.055,.19,.03,.01),.02);d=smin(d,sph(x,y+.05,z+.2,.06),.04);d=smin(d,cap(x,y,z,0,-.05,-.22,0,-.3,-.25,.05,.012),.03);return d+.006*sin(x*60+y*20)},
  (x,y,z)=>H(x,(y-1.385)*1,z+.2)<.07&&A(y-1.385)<.02?RD:0x35242c,[-.25,1.08,-.33],[.25,1.68,.25],.0115,[{i:4}]),
 P('hat',(x,y,z)=>{y-=1.545;const q=H(x,z),a=Math.atan2(z,x);const top=.235*(1-Math.pow(q/.43,.92))+.0;let d=A(y-top+.012)*.86-.014-.0035*A(sin(q*95))-.002*A(sin(a*26));d=smax(d,q-.43,.012);d=smin(d,torus(x,y-.0,z,.425,.012),.01);d=smin(d,sph(x,y-.232,z,.03),.02);return d},
  (x,y,z)=>{const q=H(x,z),a=Math.atan2(z,x);if(q>.412)return 0xa8662c;if(q<.035)return RD;if(q>.235&&q<.27)return RD;const t=.5+.5*sin(a*26)*.5+.25*sin(q*95);const c1=C(0xe9bd68),c2=C(0xc98f3f);return[mix(c2[0],c1[0],t),mix(c2[1],c1[1],t),mix(c2[2],c1[2],t)]},[-.47,1.5,-.47],[.47,1.83,.47],.0135,[{i:4}]),
 P('coat',(x,y,z)=>{const ax=A(x);let d=ell(x,y-1.05,z,.165,.17,.115);d=smin(d,ell(x,y-.9,z,.145,.12,.11),.08);const sk=H(x/1.12,z)-(.118+.42*clamp(.92-y,0,.3));let s=smax(sk,A(y-.8)-.115,.02);s=smax(s,-(H(x/1.12,z)-(.095+.42*clamp(.92-y,0,.3))),.01);d=smin(d,s,.03);const sl=cap(ax,y,z,.13,1.15,0,.56,1.15,0,.068,.1)+.006*sin(ax*50);d=smin(d,smax(sl,ax-.56,.015),.05);d=smax(d,-cap(ax,y,z,.52,1.15,0,.6,1.15,0,.08,.085),.01);d=smin(d,torus(x,y-1.21,z,.075,.028),.02);return d},
  (x,y,z)=>{const ax=A(x);if(ax>.525)return RD;if(y>1.195&&ax<.13)return WH;const dd=A(x-(y-.93)*-.38+.0)-.022;if(z>.03&&y>.93&&y<1.22&&A(x+ (y-1.2)*.35)<.022)return WH;if(A(y-.885)<.034&&ax<.2)return RD;if(y<.72)return 0xe9b44c;return ax>.2&&A(y-1.15)<.3?J:J},[-.62,.64,-.24],[.62,1.27,.24],.0125,[seg('hips','spine'),seg('spine','chest'),seg('chest','neck'),seg('uaL','faL'),seg('faL','haL'),seg('uaR','faR'),seg('faR','haR')],{sharp:5}),
 P('pants',(x,y,z)=>{const ax=A(x);let d=ell(x,y-.77,z,.14,.11,.105);d=smin(d,cap(ax,y,z,.085,.74,0,.1,.44,.005,.088,.1),.04);d=smin(d,cap(ax,y,z,.1,.44,.005,.1,.27,0,.1,.062),.03);return d+.005*sin(y*70+x*12)},(x,y,z)=>PT,[-.25,.2,-.17],[.25,.89,.17],.0125,[seg('hips','spine'),seg('thL','shL'),seg('shL','ftL'),seg('thR','shR'),seg('shR','ftR')],{sharp:5}),
 P('boots',(x,y,z)=>{const ax=A(x);let d=cap(ax,y,z,.1,.3,0,.1,.1,0,.056,.047)-.004*sin(y*90);d=smin(d,cap(ax,y,z,.1,.055,-.03,.104,.05,.1,.052,.05),.03);d=smin(d,sph(ax-.106,y-.085,z-.15,.022),.03);return smax(d,-y,.01)},(x,y,z)=>y>.1?(A(y-.29)<.018||A(y-.115)<.014?RD:DK):y<.022?WH:0x6a3b2a,[-.18,-.01,-.11],[.18,.35,.19],.0105,[seg('shL','ftL'),{i:13,a:[.1,.06,0],b:[.1,.05,.12]},seg('shR','ftR'),{i:16,a:[-.1,.06,0],b:[-.1,.05,.12]}],{sharp:6}),
 P('hands',(x,y,z)=>{const ax=A(x);y-=1.15;let d=cap(ax,y,z,.5,0,0,.62,0,0,.036);d=smin(d,ell(ax-.69,y,z,.055,.032,.048),.02);d=smin(d,cap(ax,y,z,.7,-.012,0,.755,-.035,0,.034,.026),.015);d=smin(d,cap(ax,y,z,.66,0,.03,.7,-.01,.07,.02,.016),.015);
   let g=smax(cyl(y,ax-.555,z,.066,.065,.01),-.1,.01);g=Math.min(g,torus(y,ax-.5,z,.066,.01),torus(y,ax-.61,z,.06,.01));g=Math.min(g,box(ax-.57,y-.075,z,.05,.022,.026,.008),cap(ax,y,z,.6,.078,0,.69,.078,0,.014));return Math.min(d,g)},(x,y,z)=>{const ax=A(x);y-=1.15;if(ax<.626&&H(y,z)>.046)return A(ax-.5)<.014||A(ax-.61)<.014?BZ:DK;if(y>.05)return BZ;return SK},[-.8,1.05,-.1],[.8,1.27,.11],.0095,[{i:6,a:[.5,1.15,0],b:[.6,1.15,0]},{i:7,a:[.66,1.15,0],b:[.75,1.15,0]},{i:9,a:[-.5,1.15,0],b:[-.6,1.15,0]},{i:10,a:[-.66,1.15,0],b:[-.75,1.15,0]}],{sharp:8})];

// ============ OPEN WORLD PROPS ============
// each part: [distance, colour]; the nearest part gives the colour
const Q=(name,parts,min,max,cell,o={})=>{const f=(x,y,z)=>{let m=99;for(const q of parts(x,y,z))if(q[0]<m)m=q[0];return m};return{name,min,max,cell,grid:o.grid??cell*4,ao:o.ao??.35,eps:cell*.6,slack:2.2,disp:.06,f,color:(x,y,z)=>{let m=99,c=0;for(const q of parts(x,y,z))if(q[0]<m){m=q[0];c=q[1]}return C(c)},meta:()=>({tone:.5,crack:0,moss:0})}};
const WD=0x8a4526,WD2=0x6b3018,BR=0xe2ad3c,wood=(x,y,z)=>{const t=.5+.5*sin(y*16+sin(x*3)*1.4+z*2);return t>.72?0x7a3a1e:t<.2?0x9c5430:WD};
const chestB=(x,y,z)=>{const ax=A(x),az=A(z);let d=box(x,y-.72,z,1.25,.56,.72,.05);d=smax(d,-box(x,y-1.2,z,1.12,.5,.6,.03),.02);const ft=Math.min(box(ax-1.05,y-.09,az-.56,.16,.12,.14,.03)),b=Math.min(box(ax-1.14,y-.72,z,.14,.6,.755,.03),box(ax-.45,y-.72,z-.02,.075,.58,.74,.02));const rv=Math.min(sph(ax-1.14,y-1.1,z-.77,.05),sph(ax-1.14,y-.35,z-.77,.05),sph(ax-.45,y-1.1,z-.75,.045),sph(ax-.45,y-.35,z-.75,.045));const lk=Math.min(cyl(x,z-.74,y-.86,.27,.05,.02),box(x,y-.72,z-.77,.1,.17,.05,.03));return[[d,wood(x,y,z)],[ft,WD2],[smax(b,-box(x,y-1.2,z,1.12,.5,.6,.03),.02),BR],[rv,0xffe08a],[lk,0xffc94a]]};
const chestL=(x,y,z)=>{const ax=A(x);let d=smax(H((y+.22)*1.05,z)-.82,-y,.05);d=Math.max(d,ax-1.3);d=smax(d,-Math.max(H((y+.22)*1.05,z)-.68,ax-1.15),.02);const b=Math.max(smax(H((y+.22)*1.05,z)-.865,-y-.01,.03),Math.min(A(ax-1.16)-.15,A(ax-.45)-.08),-(H((y+.22)*1.05,z)-.7));const h=Math.max(H(x*.8,z-.8,y-.03)-.2,A(z-.78)-.1);return[[d*.85,wood(x,y*2,z)],[b*.85,BR],[h,0xffc94a]]};
const lamp=(x,y,z)=>{const ax=A(x),az=A(z),a=Math.atan2(z,x),q=H(x,z),oc=(r,X=x,Z=z)=>{const t=((a/(PI/4)%1)+1.5)%1-.5;return q*cos(t*PI/4)-r};const st=0xb9b2a2,s2=0x8d877c;const c=.5+.5*fbm(x*3,y*3,z*3,2)>.56?st:0xa8a294;let d=Math.max(oc(.95),A(y-.14)-.16)-.03;d=smin(d,Math.max(oc(.72-.35*clamp((y-.3)*1.6,0,1)),A(y-.45)-.2)-.02,.1);d=Math.min(d,Math.max(oc(.27+.03*sin(y*9)),A(y-1.15)-.62));d=smin(d,Math.max(oc(.34+.42*clamp((y-1.65)*2.2,0,1)),A(y-1.85)-.2)-.02,.08);
 let bx=Math.max(oc(.58),A(y-2.42)-.4);bx=smax(bx,-(Math.max(oc(.47),A(y-2.42)-.37)),.02);const op=Math.min(box(x,y-2.42,z,.2,.25,2,.04),box(x,y-2.42,z,2,.25,.2,.04));bx=smax(bx,-op,.02);d=Math.min(d,bx);let r=oc(1.12-.72*Math.pow(clamp((y-2.82)/.62,0,1),.7));r=Math.max(r,2.8-.1*Math.pow(q,4)*.6+.12*Math.pow(q,3)*0-y,y-3.5);d=Math.min(d,r*.7-.02);d=Math.min(d,sph(x,y-3.58,z,.2),ell(x,y-3.85,z,.11,.2,.11));return[[d+.012*fbm(x*5,y*5,z*5,2),y<.3&&fbm(x*4,y,z*4,2)>.05?0x6f8f4a:c]]};
const imp=(x,y,z)=>{const ax=A(x);const G=0x57b98a,G2=0x8fe0ac,CR=0xfff2d4;let b=ell(x,y-.62,z,.56,.54,.5);b=smin(b,ell(x,y-.25,z,.36,.26,.32),.16);b=smin(b,cap(ax,y,z,.44,.42,.06,.66,.24,.2,.1,.085),.06);b=smin(b,cap(ax,y,z,.18,.14,0,.2,.02,.08,.12,.13),.05);b=smin(b,ell(ax-.6,y-.74,z-.02,.17,.1,.05),.05);
 const face=ell(x,y-.6,z-.13,.42,.36,.42),eye=ell(ax-.17,y-.66,z-.515,.07,.1,.05),gl=sph(ax-.15,y-.7,z-.565,.024),ck=ell(ax-.3,y-.5,z-.43,.075,.05,.05),m=smax(torus(x,z-.5,y-.58,.085,.02),y-.57,.01),hn=cap(x,y,z,0,1.08,.12,.03,1.42,.2,.1,.02);
 const lf=Math.min(...[[-.55,.35],[.62,.2],[.05,-.62]].map(([a,c])=>{const u=x-a*.45,w=z-c*.45+.1,l=H(a,c);const p=(u*a+w*c)/l,t=(u*c-w*a)/l;return ell(p-.05,y-1.12-.22*p*p*-1+.18*p*p,t,.38,.035,.17)}));const tc=Math.min(cap(x,y,z,-.3,.16,.2,.3,.16,.2,.16,.16),ell(x,y-.2,z,.4,.13,.36));
 return[[b,fbm(x*5,y*5,z*5,2)>.18?0x48a67a:G],[face,y<.5?CR:G2],[eye,0x1c2030],[gl,0xffffff],[ck,0xff9a94],[m,0x8a3038],[hn,y>1.3?0xfff0c0:0xffc24a],[lf,A(x*3%0.2)>.17?0x3f9a3a:0x74c244],[tc,0xe2492c]]};
const sotdae=(x,y,z)=>{const p=cap(x+.05*sin(y*.9),y,z,0,-.5,0,0,6.2,0,.11,.075);let d=ell(x,y-6.55,z+.05,.2,.2,.52);d=smin(d,cap(x,y,z,0,6.6,.35,0,6.98,.55,.1,.085),.1);d=smin(d,sph(x,y-7.02,z-.58,.13),.05);const bk=cap(x,y,z,0,7,.66,0,6.96,.92,.06,.03);d=smin(d,cap(x,y,z,0,6.62,-.45,0,6.74,-.82,.12,.03),.08);const rib=Math.min(torus(x,y-5.3,z,.11,.05),torus(x,y-5.15,z,.11,.05));const fl=[[.16,0xe2402c],[-.16,0x2f7fd8]].map(([o,c])=>[Math.max(A(x-o-.12*sin(y*3+o*9))-.06,A(z-.12-.1*sin(y*2.4))-.02,A(y-4.45)-.75)*.7,c]);return[[p,0x9a6b42],[d,A(z+.1)<.3&&y>6.6?0x4a3428:0xb98a56],[bk,0xf2b23a],[rib,0xe2402c],...fl]};
const open=()=>[Q('oChest',chestB,[-1.45,-.1,-.9],[1.45,1.4,.95],.045),Q('oLid',chestL,[-1.45,-.12,-.95],[1.45,.75,1.05],.045),Q('oLamp',lamp,[-1.2,-.15,-1.2],[1.2,4.2,1.2],.055,{grid:.22,ao:.6}),Q('oImp',imp,[-.95,-.2,-.75],[.95,1.55,.8],.026,{ao:.25}),Q('oSot',sotdae,[-.5,-.5,-1],[.5,7.3,1.05],.06,{ao:.4})];

const lo=m=>({...m,name:m.name+'_lo',cell:m.cell*2.1,grid:0});
export const packs={
 world:()=>[...['a','b','c','d'].map((_,i)=>lo([pil('pillarA',1,86,13,0),pil('pillarB',4.2,118,15,.35),pil('pillarC',7.7,62,16,-.2),pil('pillarD',11.3,140,18,.1)][i])),lo(arch('archA',2,34,44,8.5)),lo(arch('archB',5,24,58,7.5)),lo(island('isleA',1,22,30)),lo(island('isleB',4,15,24)),lo(pav),
  pil('pillarA',1,86,13,0),pil('pillarB',4.2,118,15,.35),pil('pillarC',7.7,62,16,-.2),pil('pillarD',11.3,140,18,.1),arch('archA',2,34,44,8.5),arch('archB',5,24,58,7.5),bould('rockA',1,5),bould('rockB',2,5),bould('rockC',3,5),island('isleA',1,22,30),island('isleB',4,15,24),pav,jang,cairn,...minis()],
 hero,turtle,harubang,serpent,whale,tiger,king,open};
