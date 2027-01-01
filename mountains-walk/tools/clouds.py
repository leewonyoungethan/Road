# raymarched cumulus sprites, one process per cloud
import numpy as np
from PIL import Image
from multiprocessing import Pool
from scipy.ndimage import gaussian_filter, map_coordinates
# --- raymarched cumulus sprites (R light, G density, B rim)
def n3(shape,f,o,seed):
    s=0;a=1;t=0
    for i in range(o):
        r=np.random.default_rng(seed+i);k=[max(2,int(f*2**i*d/max(shape)))+3 for d in shape];g=r.random(k);c=[1+np.linspace(0,kk-3.01,d) for kk,d in zip(k,shape)]
        g=map_coordinates(g,np.meshgrid(*c,indexing='ij',sparse=False),order=1,output=np.float32);s=s+a*g;t+=a;a*=.52
    return s/t
def cloud(seed,W=512,Hh=288,D=112,flat=.3,blobs=34,spread=1.):
    r=np.random.default_rng(seed);ys=np.linspace(1,-.125,Hh,dtype=np.float32)[:,None,None];xs=np.linspace(-1,1,W,dtype=np.float32)[None,:,None];zs=np.linspace(-.35,.35,D,dtype=np.float32)[None,None,:]
    f=np.full((Hh,W,D),-9.,np.float32)
    for q in range(blobs):
        cx=np.clip(r.normal()*.34*spread,-.72,.72);R=r.uniform(.05,.17)*(1.2-abs(cx));cy=r.random()**1.5*.6*max(.06,1-abs(cx)*1.45)**1.2+.02;cz=r.normal()*.09
        f=np.maximum(f,1-np.sqrt((xs-cx)**2+((ys-cy)*1.1)**2+(zs-cz)**2)/R) if q%3 else np.logaddexp(f*9,(1-np.sqrt((xs-cx)**2+((ys-cy)*1.1)**2+(zs-cz)**2)/R)*9)/9
    nz=n3((Hh,W,D),7,5,seed*10);f=f*.5+(nz-.5)*1.9-(n3((Hh,W,D),34,3,seed*10+7)-.5)*-.55;f-=np.clip(.03-ys,0,1)*7
    den=np.clip(f*3.2,0,1)**1.3*.34
    # light from upper-left-front
    L=den.copy();acc=np.zeros_like(den);sh=(3,4,-1)
    lx=den
    for k in range(1,15):
        s=int(k*1.6)+1;acc+=np.roll(np.roll(np.roll(den,s*1,0),s*1,1),-s//2,2)*1.6
    light=.16+np.exp(-acc*.17)*.5+np.exp(-acc*.045)*.42
    T=np.cumprod(1-den,axis=2);T0=np.concatenate([np.ones((Hh,W,1),np.float32),T[:,:,:-1]],2);c=(T0*den*light).sum(2);a=1-T[:,:,-1]
    c=c/np.maximum(a,.02);rim=np.clip(gaussian_filter(1-a,7)*a*2.2,0,1)
    ex=np.minimum(1,(1-np.abs(xs[0,:,0]))*9);a=a*ex[None]*np.clip((1-ys[:,0,0])*12,0,1)[:,None];return np.stack([np.clip(c,0,1),np.clip(a,0,1),rim],-1)
def job(a): return cloud(a[0],blobs=a[1],spread=a[2])
if __name__=='__main__':
    with Pool(4) as p: cl=p.map(job,[(11,70,1.1),(23,95,1.3),(37,60,.95),(52,110,1.5)])
    A=np.concatenate([np.concatenate(cl[:2],1),np.concatenate(cl[2:],1)],0);Image.fromarray((A*255).astype('uint8')).save('../assets/cloud.png')
