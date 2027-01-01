// usage: node bake.mjs [pack...]   -> ../assets/<pack>.txt (base64) + .json
import{Worker,isMainThread,parentPort,workerData}from'worker_threads';import fs from'fs';import{bake}from'./sdf.mjs';import{packs}from'./models.mjs';
if(!isMainThread){parentPort.on('message',({p,i})=>{const m=packs[p]()[i],t=Date.now(),r=bake(m);parentPort.postMessage({p,i,name:m.name,r,ms:Date.now()-t})});}
else{const want=process.argv.slice(2).length?process.argv.slice(2):Object.keys(packs),jobs=[];for(const p of want)packs[p]().forEach((m,i)=>jobs.push({p,i}));const out={};let left=jobs.length;
 const fin=()=>{for(const p of want){const list=packs[p](),man={},bufs=[];let off=0;const put=a=>{const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength),o=off;bufs.push(b);off+=b.length;const pad=(4-off%4)%4;if(pad){bufs.push(Buffer.alloc(pad));off+=pad}return o};let tv=0,tt=0;
  list.forEach((m,i)=>{const r=out[p+i],n=r.n,mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let q=0;q<n*3;q++){mn[q%3]=Math.min(mn[q%3],r.P[q]);mx[q%3]=Math.max(mx[q%3],r.P[q])}
   const pos=new Uint16Array(n*4),nor=new Int8Array(n*4);for(let q=0;q<n;q++)for(let a=0;a<3;a++){pos[q*4+a]=Math.round((r.P[q*3+a]-mn[a])/(mx[a]-mn[a])*65535);nor[q*4+a]=Math.round(r.N[q*3+a]*127)}
   const big=n>65535,e={n,i:r.I.length,min:mn,max:mx,pos:put(pos),nor:put(nor),mat:put(r.M),idx:put(big?r.I:new Uint16Array(r.I)),big};
   if(r.C)e.col=put(r.C);if(r.skin){e.si=put(r.skin.i);e.sw=put(r.skin.w)}if(r.grid)e.grid={min:r.grid.min,size:r.grid.size,cell:r.grid.cell,o:put(r.grid.data)};if(m.extra)e.extra=m.extra;man[m.name]=e;tv+=n;tt+=r.I.length/3});
  fs.writeFileSync('../assets/'+p+'.txt',Buffer.concat(bufs).toString('base64')); // base64 text: every static host serves it inline
  fs.writeFileSync('../assets/'+p+'.json',JSON.stringify(man));console.log(p,'verts',tv,'tris',tt,'MB',(off/1e6).toFixed(2))}process.exit(0)};
 for(let w=0;w<4;w++){const k=new Worker(new URL(import.meta.url),{workerData:0});const next=()=>{const j=jobs.shift();if(j)k.postMessage(j)};k.on('error',e=>{console.error(e);process.exit(1)});k.on('message',m=>{out[m.p+m.i]=m.r;if(m.ms>8000)console.log(' slow',m.name,m.ms);if(--left===0)fin();else next()});next()}}
