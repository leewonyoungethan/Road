// Loads baked models/textures and turns them into three geometries + collision grids.
import * as T from 'three';
export const tex={}, models={}, packsLoaded={};
const base=new URL('../assets/',import.meta.url).href,ver=new URL(import.meta.url).search;
const TL=new T.TextureLoader();
export async function loadTextures(onp){
  await Promise.all(['rock','noise','leaf','cloud'].map(async n=>{const t=await TL.loadAsync(base+n+'.png'+ver);t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=n==='rock'||n==='noise'?T.RepeatWrapping:T.ClampToEdgeWrapping;t.anisotropy=4;tex[n]=t;onp?.()}));
}
const unb64=t=>{if(Uint8Array.fromBase64)return Uint8Array.fromBase64(t).buffer;const s=atob(t),n=s.length,o=new Uint8Array(n);for(let i=0;i<n;i++)o[i]=s.charCodeAt(i);return o.buffer};
export function loadPack(p){return packsLoaded[p]??=(async()=>{
  const[man,buf]=await Promise.all([fetch(base+p+'.json'+ver).then(r=>r.json()),fetch(base+p+'.txt'+ver).then(r=>{if(!r.ok)throw Error(p+' '+r.status);return r.text()}).then(unb64)]);
  for(const[name,e]of Object.entries(man)){const n=e.n,g=new T.BufferGeometry();
    const q=new Uint16Array(buf,e.pos,n*4),pos=new Float32Array(n*3),s=[0,1,2].map(i=>(e.max[i]-e.min[i])/65535);
    for(let i=0;i<n;i++)for(let a=0;a<3;a++)pos[i*3+a]=e.min[a]+q[i*4+a]*s[a];
    g.setAttribute('position',new T.BufferAttribute(pos,3));
    g.setAttribute('normal',new T.BufferAttribute(new Int8Array(buf,e.nor,n*4),4,true));
    g.setAttribute('aMat',new T.BufferAttribute(new Uint8Array(buf,e.mat,n*4),4,true));
    if(e.col!==undefined)g.setAttribute('aCol',new T.BufferAttribute(new Uint8Array(buf,e.col,n*4),4,true));
    if(e.si!==undefined){g.setAttribute('skinIndex',new T.BufferAttribute(new Uint8Array(buf,e.si,n*4),4));g.setAttribute('skinWeight',new T.BufferAttribute(new Uint8Array(buf,e.sw,n*4),4,true))}
    g.setIndex(new T.BufferAttribute(e.big?new Uint32Array(buf,e.idx,e.i):new Uint16Array(buf,e.idx,e.i),1));
    g.boundingBox=new T.Box3(new T.Vector3(...e.min),new T.Vector3(...e.max));g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere());
    let grid=null;if(e.grid){const[a,b,c]=e.grid.size,src=new Int16Array(buf,e.grid.o,a*b*c),d=new Float32Array(src.length);for(let i=0;i<d.length;i++)d[i]=src[i]*.01;grid=new Grid(e.grid.min,e.grid.size,e.grid.cell,d)}
    models[name]={geo:g,grid,min:e.min,max:e.max,name}}
})()}
export class Grid{constructor(min,size,cell,d){this.mx=min[0];this.my=min[1];this.mz=min[2];[this.nx,this.ny,this.nz]=size;this.c=cell;this.i=1/cell;this.d=d}
  sample(x,y,z){let u=(x-this.mx)*this.i,v=(y-this.my)*this.i,w=(z-this.mz)*this.i,o=0;const nx=this.nx,ny=this.ny,nz=this.nz;
    let ex=0,ey=0,ez=0;if(u<0){ex=-u;u=0}else if(u>nx-1.001){ex=u-nx+1.001;u=nx-1.001}if(v<0){ey=-v;v=0}else if(v>ny-1.001){ey=v-ny+1.001;v=ny-1.001}if(w<0){ez=-w;w=0}else if(w>nz-1.001){ez=w-nz+1.001;w=nz-1.001}
    if(ex||ey||ez)o=Math.sqrt(ex*ex+ey*ey+ez*ez)*this.c;
    const a=u|0,b=v|0,c=w|0,d=this.d,k=a+nx*(b+ny*c),r=nx*ny;u-=a;v-=b;w-=c;
    const p=d[k]*(1-u)+d[k+1]*u,q=d[k+nx]*(1-u)+d[k+nx+1]*u,s=d[k+r]*(1-u)+d[k+r+1]*u,t=d[k+r+nx]*(1-u)+d[k+r+nx+1]*u;
    const e=p*(1-v)+q*v,f=s*(1-v)+t*v,g=e*(1-w)+f*w;return o?Math.max(o,g*.5+o):g}
}
