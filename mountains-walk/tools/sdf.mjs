// Tiny SDF sculpting kit: primitives, noise, surface-nets mesher, AO + collision-grid baking.
export const clamp=(x,a,b)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t;
export const sstep=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const H=Math.hypot;
export const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
export const smax=(a,b,k)=>-smin(-a,-b,k);
export function hash3(x,y,z){let h=(x*374761393+y*668265263+z*2147483647%4294967296)|0;h=(x*73856093^y*19349663^z*83492791)|0;h=Math.imul(h^(h>>>13),1274126177);h^=h>>>16;h=Math.imul(h,2654435761|0);h^=h>>>15;return (h>>>0)/4294967296}
export function vnoise(x,y,z){const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);let u=x-X,v=y-Y,w=z-Z;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
 const a=hash3(X,Y,Z),b=hash3(X+1,Y,Z),c=hash3(X,Y+1,Z),d=hash3(X+1,Y+1,Z),e=hash3(X,Y,Z+1),f=hash3(X+1,Y,Z+1),g=hash3(X,Y+1,Z+1),h=hash3(X+1,Y+1,Z+1);
 return mix(mix(mix(a,b,u),mix(c,d,u),v),mix(mix(e,f,u),mix(g,h,u),v),w)*2-1}
export const fbm=(x,y,z,o=3)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*vnoise(x,y,z);x=x*2.03+17.1;y=y*2.03+3.7;z=z*2.03+9.2;a*=.5}return s};
const W={f1:0,f2:0,id:0};
export function worley(x,y,z){const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);let a=9,b=9,id=0;
 for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(let k=-1;k<2;k++){const cx=X+i,cy=Y+j,cz=Z+k,h=hash3(cx,cy,cz),h2=hash3(cx+57,cy-31,cz+11),h3=hash3(cx-91,cy+23,cz+71);
  const dx=cx+.15+.7*h-x,dy=cy+.15+.7*h2-y,dz=cz+.15+.7*h3-z,d=dx*dx+dy*dy+dz*dz;if(d<a){b=a;a=d;id=h*7.13%1}else if(d<b)b=d}
 W.f1=Math.sqrt(a);W.f2=Math.sqrt(b);W.id=id;return W}
// primitives
export const sph=(x,y,z,r)=>H(x,y,z)-r;
export const ell=(x,y,z,a,b,c)=>{const k0=H(x/a,y/b,z/c),k1=H(x/(a*a),y/(b*b),z/(c*c));return k1<1e-9?-Math.min(a,b,c):k0*(k0-1)/k1};
export const box=(x,y,z,a,b,c,r=0)=>{const X=Math.abs(x)-a+r,Y=Math.abs(y)-b+r,Z=Math.abs(z)-c+r;return H(Math.max(X,0),Math.max(Y,0),Math.max(Z,0))+Math.min(Math.max(X,Y,Z),0)-r};
// tapered capsule a->b radius ra->rb
export function cap(x,y,z,ax,ay,az,bx,by,bz,ra,rb=ra){const px=x-ax,py=y-ay,pz=z-az,dx=bx-ax,dy=by-ay,dz=bz-az;const t=clamp((px*dx+py*dy+pz*dz)/(dx*dx+dy*dy+dz*dz),0,1);return H(px-dx*t,py-dy*t,pz-dz*t)-mix(ra,rb,t)}
export const cyl=(x,y,z,r,h,rd=0)=>{const a=H(x,z)-r+rd,b=Math.abs(y)-h+rd;return Math.min(Math.max(a,b),0)+H(Math.max(a,0),Math.max(b,0))-rd};
export const torus=(x,y,z,R,r)=>H(H(x,z)-R,y)-r;
export const rot=(a,b,t)=>{const c=Math.cos(t),s=Math.sin(t);return[c*a-s*b,s*a+c*b]};
// chunky fractured-rock displacement
export function rocky(x,y,z,d,{cell=6,step=1,crack=.8,rough=.5,sy=1,seed=0}={}){const w=worley(x/cell+seed,y/cell*sy+seed*1.7,z/cell-seed);const c=1-sstep(.02,.16,w.f2-w.f1);
 return d+(w.id-.5)*step+crack*c+rough*fbm(x/cell*1.7,y/cell*1.7,z/cell*1.7,3)}
export function rockMeta(x,y,z,{cell=6,sy=1,seed=0}={}){const w=worley(x/cell+seed,y/cell*sy+seed*1.7,z/cell-seed);return{tone:w.id,crack:1-sstep(.02,.2,w.f2-w.f1)}}

// ---- mesher: naive surface nets with block skipping
export function bake(m){
 const {f,min,max}=m,cell=m.cell,sz=[0,1,2].map(i=>Math.ceil((max[i]-min[i])/cell)+1),[nx,ny,nz]=sz;
 const g=new Float32Array(nx*ny*nz).fill(1e3),B=4,sl=m.slack??1.6,diag=cell*B*.9*sl+(m.disp??0);
 const at=(i,j,k)=>i+nx*(j+ny*k);
 for(let k=0;k<nz;k+=B)for(let j=0;j<ny;j+=B)for(let i=0;i<nx;i+=B){
  const d=f(min[0]+(i+B/2-.5)*cell,min[1]+(j+B/2-.5)*cell,min[2]+(k+B/2-.5)*cell);
  const skip=Math.abs(d)>diag;
  for(let c=k;c<Math.min(k+B,nz);c++)for(let b=j;b<Math.min(j+B,ny);b++)for(let a=i;a<Math.min(i+B,nx);a++)
   g[at(a,b,c)]=skip?d:f(min[0]+a*cell,min[1]+b*cell,min[2]+c*cell)}
 const idx=new Int32Array(nx*ny*nz).fill(-1),P=[],I=[];
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
  let mask=0;const v=[];for(let q=0;q<8;q++){const s=g[at(i+(q&1),j+(q>>1&1),k+(q>>2))];v.push(s);if(s<0)mask|=1<<q}
  if(mask===0||mask===255)continue;let n=0,X=0,Y=0,Z=0;
  for(let a=0;a<8;a++)for(let b=1;b<8;b<<=1){if(a&b)continue;const c=a|b;if((v[a]<0)===(v[c]<0))continue;const t=v[a]/(v[a]-v[c]);X+=(a&1)+(b===1?t:0);Y+=(a>>1&1)+(b===2?t:0);Z+=(a>>2)+(b===4?t:0);n++}
  idx[at(i,j,k)]=P.length/3;P.push(min[0]+(i+X/n)*cell,min[1]+(j+Y/n)*cell,min[2]+(k+Z/n)*cell)}
 const quad=(a,b,c,d,fl)=>{if(a<0||b<0||c<0||d<0)return;fl?I.push(a,b,c,a,c,d):I.push(a,c,b,a,d,c)};
 for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const s=g[at(i,j,k)]<0;
  if(s!==g[at(i+1,j,k)]<0)quad(idx[at(i,j-1,k-1)],idx[at(i,j,k-1)],idx[at(i,j,k)],idx[at(i,j-1,k)],s);
  if(s!==g[at(i,j+1,k)]<0)quad(idx[at(i-1,j,k-1)],idx[at(i-1,j,k)],idx[at(i,j,k)],idx[at(i,j,k-1)],s);
  if(s!==g[at(i,j,k+1)]<0)quad(idx[at(i-1,j-1,k)],idx[at(i,j-1,k)],idx[at(i,j,k)],idx[at(i-1,j,k)],s)}
 const n=P.length/3,N=new Float32Array(n*3),M=new Uint8Array(n*4),C=m.color?new Uint8Array(n*4):null;
 const e=m.eps??cell*.6,ao=m.ao??cell*8;const skin=m.bones?{i:new Uint8Array(n*4),w:new Uint8Array(n*4)}:null;
 for(let q=0;q<n;q++){let x=P[q*3],y=P[q*3+1],z=P[q*3+2];
  let gx=f(x+e,y,z)-f(x-e,y,z),gy=f(x,y+e,z)-f(x,y-e,z),gz=f(x,y,z+e)-f(x,y,z-e),l=H(gx,gy,gz)||1;gx/=l;gy/=l;gz/=l;
  N[q*3]=gx;N[q*3+1]=gy;N[q*3+2]=gz;
  let occ=0,wt=0;for(let s=1;s<=5;s++){const h=ao*s*s/25,w=1/s;occ+=w*clamp((h-f(x+gx*h,y+gy*h,z+gz*h))/h,0,1);wt+=w}
  const A=clamp(1-occ/wt*1.15,0,1),r=m.meta?m.meta(x,y,z):{tone:.5,crack:0};
  const moss=r.moss??clamp(sstep(.35,.8,gy+fbm(x/(ao*2),y/(ao*2),z/(ao*2),2)*.6)*(.5+.5*A),0,1);
  M[q*4]=A*255;M[q*4+1]=clamp(moss,0,1)*255;M[q*4+2]=clamp(r.crack,0,1)*255;M[q*4+3]=clamp(r.tone,0,1)*255;
  if(C){const c=m.color(x,y,z,gx,gy,gz);C[q*4]=c[0];C[q*4+1]=c[1];C[q*4+2]=c[2];C[q*4+3]=c[3]??255}
  if(skin){const ws=m.bones.map(b=>{const d=b.a?cap(x,y,z,...b.a,...b.b,0):.001;return[b.i,1/(Math.pow(Math.max(d,.004),m.sharp??4))]}).sort((a,b)=>b[1]-a[1]).slice(0,4);const t=ws.reduce((a,b)=>a+b[1],0);let sum=0;ws.forEach((w,o)=>{skin.i[q*4+o]=w[0];const v=Math.round(w[1]/t*255);skin.w[q*4+o]=v;sum+=v});skin.w[q*4]+=255-sum}
 }
 // collision grid
 let grid=null;if(m.grid){const c=m.grid,pad=c*1.01,mn=min.map(v=>v-pad),gs=[0,1,2].map(i=>Math.ceil((max[i]-min[i]+2*pad)/c)+1),a=new Int16Array(gs[0]*gs[1]*gs[2]);let o=0;
  for(let k=0;k<gs[2];k++)for(let j=0;j<gs[1];j++)for(let i=0;i<gs[0];i++)a[o++]=clamp(Math.round(f(mn[0]+i*c,mn[1]+j*c,mn[2]+k*c)*100),-32000,32000);grid={min:mn,size:gs,cell:c,data:a}}
 return{P:new Float32Array(P),N,M,C,I:new Uint32Array(I),skin,grid,n}
}
