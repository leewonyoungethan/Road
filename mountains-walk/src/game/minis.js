// 돌나비: stone moths. Combo fodder, healing and stepping stones.
import * as T from 'three';import{models}from'../assets.js';import{rockMat,glowMat,C,U}from'../gfx/mat.js';import{SPARK,GLOW,PETAL}from'../gfx/fx.js';import{clamp}from'../rng.js';
const v=new T.Vector3(),w=new T.Vector3(),o=new T.Object3D(),o2=new T.Object3D(),M=24;
export class Minis{
 constructor(g){this.g=g;this.l=[];const mk=(geo,mt)=>{const m=new T.InstancedMesh(geo.clone(),mt,M);m.geometry.setAttribute('aInst',new T.InstancedBufferAttribute(new Float32Array(M*4).fill(1),4));m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.count=0;g.scene.add(m);return m};this.bm=rockMat({a:'#5a4a6a',b:'#9a86a8',m1:'#ff9a5a',m2:'#ffd07a',moss:.35,g:2.4,glow:'#ff6ab0',scale:5});this.wm=glowMat({c1:'#e0508a',c2:'#ffd0a8',pow:.95});this.wm.side=T.DoubleSide;this.body=mk(models.mBody.geo,this.bm);this.wl=mk(models.mWing.geo,this.wm);this.wr=mk(models.mWing.geo,this.wm)}
 count(){return this.l.length}
 spawn(p){if(this.l.length>=M)return;const g=this.g,m={p:p.clone(),v:new T.Vector3((Math.random()-.5)*20,14,(Math.random()-.5)*20),t:Math.random()*9,mini:true,alive:true,r:2,st:0,cd:2+Math.random()*3,yaw:0,pi:0,kill(){this.alive=false}};this.l.push(m);g.fx.burst(p,10,{type:GLOW,col:'#ff9ac8',speed:12,size:.6,drag:2});return m}
 clear(){this.l.length=0;this.body.count=this.wl.count=this.wr.count=0}
 update(dt){const g=this.g,p=g.p.pos;let i=0;for(const m of this.l){m.t+=dt;m.cd-=dt;v.copy(p).sub(m.p);const L=v.length();if(m.home){w.copy(m.home).sub(m.p);w.y+=Math.sin(m.t*1.6)*1.2;m.v.addScaledVector(w,dt*9);m.v.multiplyScalar(1-dt*3);m.cd=9}else if(m.st===0){const a=m.t*.6+m.r*i,R=26+Math.sin(m.t*.7)*6;w.set(p.x+Math.sin(a+i)*R,p.y+9+Math.sin(m.t*1.3+i)*6,p.z+Math.cos(a+i)*R).sub(m.p);m.v.addScaledVector(w,dt*1.9);m.v.multiplyScalar(1-dt*1.5);if(m.v.length()>26)m.v.setLength(26);if(m.cd<0&&L<50&&!g.cine){m.st=1;m.w=.75;g.sfx('chirp',m.p)}}
   else if(m.st===1){m.w-=dt;m.v.multiplyScalar(1-dt*4);if(Math.random()<dt*30)g.fx.put(m.p.x,m.p.y,m.p.z,0,0,0,.4,GLOW,'#ff3a5a',1.6);if(m.w<0){m.st=2;m.w=.9;m.v.copy(v).addScaledVector(g.p.vel,.3).setLength(46)}}
   else{m.w-=dt;if(L<2.5){g.p.hurt(.5,m.v.clone().setLength(12).setY(8));m.w=-1}if(m.w<0){m.st=0;m.cd=3.5+Math.random()*3}}
   m.p.addScaledVector(m.v,dt);const gy=g.world.ground(m.p.x,m.p.z)+3;if(m.p.y<gy){m.p.y=gy;m.v.y=Math.abs(m.v.y)}
   const ty=Math.atan2(m.st===1||m.home?v.x:m.v.x,m.st===1||m.home?v.z:m.v.z);let d=(ty-m.yaw)%6.283;if(d>3.1416)d-=6.283;if(d<-3.1416)d+=6.283;m.yaw+=d*clamp(dt*6);
   if(!m.alive){g.fx.burst(m.p,22,{type:PETAL,col:[g.world.b.petal[0],'#ffb0c8'],speed:20,size:.4,grav:3,drag:1.5,life:3});g.fx.debris(m.p,3,1.3,14,1.6);g.fx.show('orb',m.p,6,.35,'#ffa0c0',{bill:true});continue}
   o.position.copy(m.p);o.rotation.set(m.st===1?-.4:clamp(-m.v.y*.02,-.5,.5),m.yaw,0,'YXZ');o.scale.setScalar(1.45);o.updateMatrix();this.body.setMatrixAt(i,o.matrix);const fl=Math.sin(m.t*(m.st===2?30:17))*.8+.15;for(const s of[1,-1]){o2.position.set(s*.75,.35,.1);o2.rotation.set(0,0,s*fl);o2.scale.set(s,1,1);o2.updateMatrix();o2.matrix.premultiply(o.matrix);(s>0?this.wl:this.wr).setMatrixAt(i,o2.matrix)}i++}
  this.l=this.l.filter(m=>m.alive);for(const q of[this.body,this.wl,this.wr]){q.count=i;q.instanceMatrix.needsUpdate=true}}
}
