import numpy as np, sys
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom, map_coordinates
rng=np.random.default_rng(7)
def pn(n,f,seed):  # periodic value noise (smooth)
    r=np.random.default_rng(seed).random((f,f));r=np.pad(r,((3,3),(3,3)),mode='wrap')
    c=3+np.arange(n)*f/n;yy,xx=np.meshgrid(c,c,indexing='ij');return map_coordinates(r,[yy,xx],order=3)
def pf(n,f,o,seed,g=.5):
    s=0;a=1;t=0
    for i in range(o): s=s+a*pn(n,f*2**i,seed+i);t+=a;a*=g
    return s/t
def norm(a): return (a-a.min())/(a.max()-a.min())
def wor(n,k,seed):
    p=np.random.default_rng(seed).random((k,2));y,x=np.meshgrid(np.arange(n)/n,np.arange(n)/n,indexing='ij')
    d=np.stack([((np.abs(x-q[0])-np.round(np.abs(x-q[0])))**2+(np.abs(y-q[1])-np.round(np.abs(y-q[1])))**2)**.5 for q in p]);i=d.argmin(0);d.sort(0);return d[0],d[1],i
# --- rock detail: faceted painterly chips
N=512
h=np.zeros((N,N))
for k,a,s in[(26,.6,1),(90,.45,2),(300,.22,3)]:
    f1,f2,i=wor(N,k,s);r=np.random.default_rng(s).random((k,3))-.5
    y,x=np.meshgrid(np.arange(N)/N,np.arange(N)/N,indexing='ij');p=np.random.default_rng(s).random((k,2))
    dx=x-p[i,0];dx-=np.round(dx);dy=y-p[i,1];dy-=np.round(dy);sc=k**.5
    h+=a*(r[i,0]*.9+(r[i,1]*dx+r[i,2]*dy)*sc*1.3)-a*.35*np.exp(-((f2-f1)*sc*9)**2)
h+=.35*(pf(N,8,5,9)-.5);h=gaussian_filter(h,.9,mode='wrap')
gy=(np.roll(h,-1,0)-np.roll(h,1,0))*9;gx=(np.roll(h,-1,1)-np.roll(h,1,1))*9
Image.fromarray((np.stack([norm(h),np.clip(.5-gx*.5,0,1),np.clip(.5-gy*.5,0,1)],-1)*255).astype('uint8')).save('../assets/rock.png')
# --- multi-purpose noise: R soft fbm, G streaky brush, B cells/dots
b=norm(map_coordinates(np.pad(pf(N,10,5,20),0),np.meshgrid((np.arange(N)*1)%N,(np.arange(N)*4)%N,indexing='ij'),order=1,mode='wrap'))
f1,f2,i=wor(N,420,30)
Image.fromarray((np.stack([norm(pf(N,4,6,40)),b,norm(np.exp(-(f1*20.5*1.5)**2*2)*(.35+.65*np.random.default_rng(5).random(420)[i]))],-1)*255).astype('uint8')).save('../assets/noise.png')
# --- leaf clusters: 2x2 atlas. R shade, G mask, B hue
def cluster(seed,kind,S=256,SS=3):
    r=np.random.default_rng(seed);M=S*SS;sh=np.zeros((M,M));ma=np.zeros((M,M));hu=np.zeros((M,M));y,x=np.meshgrid(np.linspace(-1,1,M),np.linspace(-1,1,M),indexing='ij')
    n={'round':85,'maple':52,'pine':46,'blossom':95}[kind]
    for q in range(n):
        a=r.random()*6.283;d=(r.random()**.55)*.74*(1-.45*q/n);cx,cy=np.cos(a)*d,np.sin(a)*d;t=a+r.normal()*.8 if kind!='pine' else a+r.normal()*.25
        s=r.uniform(.15,.23);X=((x-cx)*np.cos(t)+(y-cy)*np.sin(t))/s;Y=(-(x-cx)*np.sin(t)+(y-cy)*np.cos(t))/s
        if kind=='round': m=np.abs(Y)<.5*np.clip(1-X**2,0,1)**.8;v=.8+.2*(Y>0)-.12*(np.abs(Y)<.05)
        elif kind=='blossom':
            R=np.hypot(X,Y)*1.25;A=np.arctan2(Y,X);m=R<.55+.4*np.abs(np.cos(A*2.5));v=.82+.2*R-.5*(R<.16)
        elif kind=='maple':
            R=np.hypot(X,Y);A=np.arctan2(Y,X);m=R<(.38+.62*np.abs(np.cos(A*2.5))**1.3)*(1-.12*np.abs(np.sin(A*12)));v=.84+.16*np.cos(A*5)-.15*(np.abs(np.sin(A*2.5))>.985)
        else: m=np.abs(Y)<.16*np.clip(1-X**2,0,1);v=.85+.15*(Y>0)
        up=.62+.38*np.clip(.5-cy*.7+q/n*.5-.25,0,1);sh=np.where(m,np.clip(v*up*(.75+.25*q/n),0,1),sh);hu=np.where(m,r.random(),hu);ma=np.maximum(ma,m)
    f=lambda A:np.asarray(Image.fromarray((A*255).astype('uint8')).resize((S,S),Image.BOX))
    sh=np.where(ma>0,sh,gaussian_filter(sh,8)/np.maximum(gaussian_filter(ma,8),.01)*.9);return np.stack([f(np.clip(sh,0,1)),f(ma),f(hu)],-1)
at=np.concatenate([np.concatenate([cluster(1,'round'),cluster(2,'maple')],1),np.concatenate([cluster(3,'blossom'),cluster(4,'pine')],1)],0);Image.fromarray(at).save('../assets/leaf.png')
