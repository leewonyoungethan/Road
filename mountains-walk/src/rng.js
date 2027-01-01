export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,sstep=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},damp=(a,b,l,dt)=>mix(a,b,1-Math.exp(-l*dt));
export const angDiff=(a,b)=>{let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d};
export function rng(s){s=(s*2654435761)>>>0||1;const f=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};f.r=(a,b)=>a+(b-a)*f();f.i=n=>Math.floor(f()*n);f.pick=a=>a[f.i(a.length)];f.sh=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=f.i(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};return f}
const hs=(x,y)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
export function n2(x,y){const X=Math.floor(x),Y=Math.floor(y);let u=x-X,v=y-Y;u=u*u*(3-2*u);v=v*v*(3-2*v);return mix(mix(hs(X,Y),hs(X+1,Y),u),mix(hs(X,Y+1),hs(X+1,Y+1),u),v)*2-1}
export const f2=(x,y,o=4)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=a*n2(x,y);const t=x*1.6+y*1.2+7.3;y=y*1.6-x*1.2+2.1;x=t;a*=.5}return s};
