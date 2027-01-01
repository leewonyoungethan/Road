// First steps. One continuous walk from a hidden glade down to the sleeping turtle. Nothing is explained:
// each ledge, gap and light needs exactly one new ability, a pale moth shows the way, and a small key
// glyph appears only if the player lingers. The last stroke wakes the first mountain in the same valley.
import * as T from 'three';import{models}from'../assets.js';import{glowMat,rockMat}from'../gfx/mat.js';import{GLOW,PETAL,SPARK,SOFT}from'../gfx/fx.js';import{clamp,damp,sstep,mix,f2,angDiff}from'../rng.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),v=V(),w=V(),o=new T.Object3D(),o2=new T.Object3D();
export const START=V(0,0,384),NEED=150;const SEAL_Z=46;
// terrain: glade 62, ledge 71 (double jump), terrace 103 (hook), windy chasm, mesa 58, then the arena
export function proH(x,z,h){if(z<150||z>480||Math.abs(x)>210)return h;const a=Math.abs(x),q=z+f2(x*.05,3.3,2)*9*sstep(6,30,a);let p,top;
 if(q>=404){p=top=122}else if(q>=362){p=62;top=100}else if(q>=326){p=71;top=116}else if(q>=298){p=103;top=q>308?126:103}else if(q>=202){p=18;top=mix(60,99,(q-202)/96)}else if(q>=166){p=58;top=60}else return h;
 const e=38+f2(z*.03,9.1,2)*15;p+=f2(x*.06+2,z*.06,2)*1.4;if(a>e)p=Math.max(p,top+f2(x*.022,z*.022,3)*22*sstep(e,e+30,a));
 return mix(h,p,sstep(208,140,a)*sstep(480,425,z))}
export function proLayout(W){W.st=W.st.filter(t=>!(t.z>120&&Math.abs(t.x)<225)&&!(Math.abs(t.x)-t.R*.5<30&&t.z>-20&&t.z<170)&&!(Math.hypot(t.x,t.z+60)<95&&!t.name.startsWith('rock')));const A=(n,x,y,z,s,a=0,f=0)=>W.add(n,x,y,z,s,a,{fr:f,isle:n.startsWith('isle'),pro:true}),G=(n,x,z,s,a=0,up=0)=>A(n,x,W.ground(x,z)+up,z,s,a,3*s);
 A('isleA',2,130,313,.34,.6);A('isleB',-9,124,268,.4,2);A('isleA',26,106,230,.42,4);A('isleB',0,112,66,.5,1);A('isleA',62,104,40,.5,3);
 G('totem',-9,368,1.5,.5);G('totem',9,368,1.5,-.5);G('cairn',-13,343,1.3);G('cairn',12,306,1.5);G('cairn',-8,172,1.5);G('rockB',-22,372,1.4,1,1);G('rockA',24,388,1.7,2,1);G('rockC',-27,352,1.5,3,1);G('rockA',25,336,1.5,4,1);G('rockB',-24,314,1.3,5,1);G('rockC',27,186,1.4,2,1);
 W.pv=G('pavilion',-24,186,1.25,.4,.3)}
export const proTrees=[[6,392,2.1],[-15,378,1.3],[20,358,1.5],[-20,338,1.2],[24,318,1.6],[18,178,1.4],[-10,192,1.1]];
const ARCS=[[[0,66,368],[0,76,361],[0,73,353],6],[[1,77,337],[2,97,329],[2,108,316],6],[[0,105,299],[-5,92,276],[2,98,250],8],[[2,98,250],[14,80,226],[3,64,194],8],[[0,62,166],[0,80,138],[0,84,82],0],[[0,78,76],[0,52,62],[0,18,SEAL_Z+3],7]];
export class Prologue{
 constructor(g){this.g=g;this.s=0;this.t=0;this.st=0;this.fail=0;const S=this.grp=new T.Group();g.scene.add(S);
  // seeds strung along the arc a good jump or swing would take
  const geo=new T.OctahedronGeometry(1,1),n=geo.attributes.position.count;geo.deleteAttribute('uv');const a=new Uint8Array(n*4).fill(140);geo.setAttribute('aMat',new T.BufferAttribute(a,4,true));this.seeds=[];for(const[p,q,r,k]of ARCS)for(let i=0;i<k;i++){const u=(i+.5)/k;this.seeds.push({p:V(...[0,1,2].map(j=>(1-u)**2*p[j]+2*u*(1-u)*q[j]+u*u*r[j])),on:true,t:i*.25})}
  geo.setAttribute('aInst',new T.InstancedBufferAttribute(new Float32Array(this.seeds.length*4).fill(1),4));this.sm=new T.InstancedMesh(geo,glowMat({c1:'#ff9c1a',c2:'#fff0a0',pow:1.5}),this.seeds.length);this.sm.frustumCulled=false;S.add(this.sm);
  // the pale moth
  this.gm=glowMat({c1:'#58c4ff',c2:'#f4fdff',pow:1.9});this.gm.side=T.DoubleSide;this.gd=new T.Group();this.wg=[1,-1].map(s=>{const m=new T.Mesh(models.mWing.geo,this.gm);m.userData.shared=true;m.scale.x=s;this.gd.add(m);return m});this.gd.scale.setScalar(.55);S.add(this.gd);this.gp=V(2.5,65,380);this.gv=V();
  // seal: same language as every mountain's heart - a glow, a stone ring, blue crystal that wants speed
  const gy=g.world.ground(0,SEAL_Z);this.sp=V(0,gy+8.5,SEAL_Z);const k=this.sg=new T.Group();k.position.copy(this.sp);const ad=(n,m,s=1)=>{const q=new T.Mesh(models[n].geo,m);q.userData.shared=true;q.castShadow=true;q.scale.setScalar(s);k.add(q);return q};this.core=ad('core',glowMat({c1:'#ff6a1e',c2:'#ffe28a',pow:1.7}));this.ring=ad('ring',rockMat({a:'#4a3f44',b:'#8a7468',moss:0,g:2.2,glow:'#ffa040',scale:3}));this.cr=ad('crystal',glowMat({c1:'#3f8ae8',c2:'#e8fbff',pow:.95}),.95);this.cr.rotation.x=Math.PI/2;k.scale.setScalar(2);S.add(k);
  const pd=new T.Mesh(models.rockC.geo,g.world.rockM);pd.userData.shared=pd.userData.keep=true;pd.position.set(0,gy+1,SEAL_Z);pd.scale.set(1.1,1.3,1.1);pd.castShadow=pd.receiveShadow=true;S.add(pd);
  this.seal={p:this.sp,wp:null,r:4,mini:true,seal:true,alive:true,kill:k=>this.hitSeal(k)};this.moths=[V(0,69,142),V(0,76,113),V(0,82,86)].map(p=>({p,m:null}));this.spawn()}
 spawn(){for(const q of this.moths)if(!q.m?.alive){q.m=this.g.mini.spawn(q.p);if(q.m){q.m.home=q.p;q.m.v.set(0,0,0)}}}
 *targets(){if(this.seal.alive)yield this.seal}
 hitSeal(kmh){const g=this.g;if(!this.seal.alive)return false;if(kmh<NEED){this.fail++;g.fx.burst(this.sp,16,{type:SPARK,col:'#bfe8ff',speed:22,size:.25});g.sfx('clank',this.sp);g.popText(this.sp,'armor');this.cf=1;return false}
  this.seal.alive=false;this.sg.visible=false;g.fx.burst(this.sp,70,{type:SPARK,col:['#bfe8ff','#ffffff','#ffc060'],speed:60,size:.5,grav:24});g.fx.burst(this.sp,60,{type:PETAL,col:['#ffc2d8','#ffffff'],speed:26,size:.5,grav:3,drag:1,life:5});g.fx.show('ring',this.sp,60,.9,'#ffe6b0',{bill:true});g.fx.show('orb',this.sp,34,.6,'#ffd080',{bill:true});g.fx.debris(this.sp,14,5,26);g.sfx('shatter',this.sp);g.sfx('coreBreak',this.sp);g.wake();return true}
 go(s){if(s>this.s){this.s=s;this.st=0}}
 // where the moth waits, and what the player still has to find out: [position, key, seconds of patience]
 want(){const g=this.g,p=g.p,P=p.pos,air=!p.grounded;switch(this.s){case 0:return[v.set(1.5,64.5,380),'move',2.6];case 1:return[v.set(0,67,368),'move',3];case 2:return[v.set(0,75,357),P.z<376?'jump':'move',P.z<376?2.2:4,w.set(0,67,361)];
   case 3:return[v.set(2,112,318),P.z<352?'hook':'move',P.z<352?1.1:4,w.set(2,122,314)];case 4:return[v.set(0,107,303),'move',4];
   case 5:return P.z>255?[v.set(-7,106,268),P.z<314?'hook':'move',3.2,w.set(-9,117,268)]:[v.set(16,90,224),'hook',2.4,w.set(26,98,230)];
   case 6:{const m=this.moths.find(q=>q.m?.alive);return[v.copy(m?m.p:this.sp).add(w.set(0,4,-3)),p.lock?'strike':P.z>176?'move':air?null:'jump',p.lock?.5:4,w.copy(p.lock?.p??P)]}
   default:{if(air&&P.y>34&&!p.diving&&p.mode==='air')return[v.copy(this.sp).y+=6,'dive',.35,w.copy(this.sp)];if(p.lock===this.seal&&(p.recent*3.6>=NEED||!this.fail))return[v.copy(this.sp).y+=6,'strike',.3,w.copy(this.sp)];return[v.set(0,92,64),!air||P.y<34?'hook':null,2,w.set(0,104,66)]}}}
 update(dt){const g=this.g,p=g.p,P=p.pos;this.t+=dt;this.st+=dt;const s=this.s;
  if(s===1&&P.z<374)this.go(2);if(s<3&&P.y>70&&P.z<361)this.go(3);if(s<4&&P.y>101&&P.z<326)this.go(4);if(this.s===4&&P.y>100.5&&P.z<323&&!this.seen){this.seen=true;g.vista();this.go(5)}else if(this.s===4&&P.z<290)this.go(5);if(s<6&&P.z<206&&P.y>50){this.go(6)}if(s<7&&(P.z<92||s===6&&P.z<160&&this.moths.every(q=>!q.m?.alive)||P.z<150&&P.y<40))this.go(7);
  if(p.grounded&&P.z>160&&this.s>=5)this.spawn();
  // the chasm breathes upward: a fall is only a detour
  if(P.z>200&&P.z<300&&g.world.ground(P.x,P.z)<34){if(P.y<40&&p.vel.y<20){p.release(true);p.mode='air';p.grounded=false;p.vel.y=66;p.vel.x*=.5;p.vel.z*=.5;p.airJ=p.mod.airJumps;p.cl=p.mod.clouds;g.sfx('cloud');g.fx.burst(P,30,{type:PETAL,col:['#ffc2d8','#ffffff','#d8f4ff'],speed:16,up:26,size:.5,drag:1,life:3})}}
  if(P.z<345&&P.z>170)for(let k=dt*26+Math.random();k>1;k--){const x=(Math.random()-.5)*70,z=204+Math.random()*92;g.fx.put(x,22+Math.random()*30,z,0,22+Math.random()*14,0,3.4,Math.random()<.3?SOFT:PETAL,Math.random()<.5?'#ffffff':'#ffd0e0',Math.random()<.3?1.6:.34)}
  // moth
  const q=this.want(),near=this.gp.distanceTo(P),b=w.copy(q[0]);b.x+=Math.sin(this.t*1.7)*1.6;b.y+=Math.sin(this.t*2.6)*.8;b.z+=Math.cos(this.t*1.3)*1.4;const f=b.sub(this.gp),L=f.length();this.gv.lerp(f.setLength(Math.min(L*2.4,near>60?12:34)),1-Math.exp(-3.5*dt));this.gp.addScaledVector(this.gv,dt);this.gd.position.copy(this.gp);if(this.gv.length()>.8)this.gd.rotation.y+=angDiff(this.gd.rotation.y,Math.atan2(this.gv.x,this.gv.z))*(1-Math.exp(-6*dt));const fl=Math.sin(this.t*15)*.85+.2;this.wg[0].rotation.z=fl;this.wg[1].rotation.z=-fl;if(Math.random()<dt*22)g.fx.put(this.gp.x,this.gp.y,this.gp.z,(Math.random()-.5)*2,-1,(Math.random()-.5)*2,1.5,GLOW,'#8fdcff',.42);
  // seeds
  let i=0;for(const e of this.seeds){if(!e.on)continue;if(e.p.distanceToSquared(P)<16){e.on=false;g.sv.seeds++;this.got=(this.got??0)+1;g.audio.play('orb',.45);g.fx.burst(e.p,8,{type:SPARK,col:'#ffe08a',speed:12,size:.2});continue}o.position.copy(e.p);o.position.y+=Math.sin(this.t*2+e.t*4)*.25;o.rotation.y=this.t*2+e.t;o.scale.set(.42,.66,.42);o.updateMatrix();this.sm.setMatrixAt(i++,o.matrix)}this.sm.count=i;this.sm.instanceMatrix.needsUpdate=true;
  if(this.seal.alive){this.cf=damp(this.cf??0,0,6,dt);this.sg.lookAt(g.cam.pos);this.core.scale.setScalar(.95+.07*Math.sin(this.t*4)+this.cf*.3);this.ring.rotation.z=-this.t*.4;if(Math.random()<dt*10)g.fx.put(this.sp.x+(Math.random()-.5)*6,this.sp.y,this.sp.z,0,7+Math.random()*5,0,2,GLOW,'#9adcff',.7)}}
 dispose(){this.g.scene.remove(this.grp);this.grp.traverse(m=>{if(!m.isMesh)return;if(!m.userData.shared)m.geometry.dispose();if(!m.userData.keep)m.material.dispose()})}
}
