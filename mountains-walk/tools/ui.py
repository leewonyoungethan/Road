# Menu surfaces: hanji paper, ink brush marks, lacquered wood, dancheong bands, seal stamps -> ../assets/ui/*.webp
# needs the title font as ttf: python3 -c "from fontTools.ttLib import TTFont as T;t=T('../fonts/han.woff2');t.flavor=None;t.save('/tmp/han_ui.ttf')"
import numpy as np,os
from PIL import Image,ImageDraw,ImageFont
from scipy.ndimage import gaussian_filter as gf,map_coordinates
O='../assets/ui/';os.makedirs(O,exist_ok=True)
def pn(n,m,fy,fx,seed):
    r=np.random.default_rng(seed).random((fy,fx));r=np.pad(r,3,mode='wrap');yy,xx=np.meshgrid(3+np.arange(n)*fy/n,3+np.arange(m)*fx/m,indexing='ij');return map_coordinates(r,[yy,xx],order=3)
def pf(n,m,fy,fx,o,seed,g=.5):
    s=0;a=1;t=0
    for i in range(o): s=s+a*pn(n,m,fy*2**i,fx*2**i,seed+i);t+=a;a*=g
    return s/t
hx=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)])
mix=lambda a,b,t:a+(b-a)*np.clip(t,0,1)[...,None]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def save(n,rgb,a=None,q=86):
    im=rgb if a is None else np.dstack([np.broadcast_to(rgb,a.shape+(3,)),a]);Image.fromarray((np.clip(im,0,1)*255).astype('uint8')).save(O+n+'.webp',quality=q,alpha_quality=90,method=6);print(n,os.path.getsize(O+n+'.webp')//1000,'KB')
# hanji: cloudy pulp + long mulberry fibres (tileable)
def fibres(N,n,seed,L=(30,120)):
    r=np.random.default_rng(seed);S=2;im=Image.new('L',(N*S,N*S));d=ImageDraw.Draw(im)
    for _ in range(n):
        x,y=r.random(2)*N*S;a=r.random()*6.28;l=r.uniform(*L);p=[]
        for _ in range(14): p.append((x,y));a+=r.normal()*.22;x+=np.cos(a)*l*S/14;y+=np.sin(a)*l*S/14
        c=int(r.uniform(60,255))
        for ox in(-N*S,0,N*S):
            for oy in(-N*S,0,N*S): d.line([(q[0]+ox,q[1]+oy) for q in p],fill=c,width=int(r.integers(1,4)))
    return gf(np.asarray(im.resize((N,N),Image.LANCZOS))/255.,.5,mode='wrap')
N=768
def hanji(lo,hi,fb,seed):
    c=pf(N,N,3,3,5,seed);c=(c-c.min())/np.ptp(c);g=pf(N,N,96,96,2,seed+20)-.5;f1,f2=fibres(N,420,seed),fibres(N,230,seed+1,(14,60))
    o=mix(hx(lo)[None,None],hx(hi)[None,None],c*.9+g*.5);o=mix(o,hx('#fffdf4')[None,None],f1*.6);o=mix(o,hx(fb)[None,None],f2*.4);e=gf(f1-f2*.6,.8,mode='wrap');return o*(1+(e-np.roll(e,(1,1),(0,1)))*.35+g*.05)[...,None]
save('hanji',hanji('#e9d8b2','#f8efd8','#a87f4a',1),q=80)
# lacquered wood (tileable)
M=512;w=pf(M,M,3,1,3,50);y=np.arange(M)[:,None]/M;gr=np.sin((y*9+w*3.2)*2*np.pi)*.5+.5;fine=pf(M,M,110,3,3,60);c=gr*.45+fine*.75-.1;o=mix(hx('#2a1512')[None,None],hx('#6b3721')[None,None],c);k=ss(.62,.75,pf(M,M,150,4,2,70));o=o*(1-.45*k)[...,None];save('wood',o,q=78)
# ink brush strokes as alpha masks
def stroke(n,W,H,seed,dry=.5,th=.36,taper=.05,bend=.05,rgb=(0,0,0)):
    r=np.random.default_rng(seed);x=np.linspace(0,1,W)[None];y=np.linspace(-.5,.5,H)[:,None];mid=bend*np.sin(x*3.1+seed)+.03*(pn(1,W,1,6,seed)-.5)
    press=(.82+.18*np.sin(x*2.6+.4))*ss(0,taper,x+.006)**.5*(1-.35*ss(.55,1,x));br=pf(H,W,60,5,3,seed+5);br=(br-br.min())/np.ptp(br);rag=(pf(H,W,26,3,3,seed+9)-.5)
    v=(y-mid)/(th*press+1e-3);e=np.abs(v)+rag*.28;a=1-ss(.9,1.02,e);end=ss(.0,1,(x-(.97-.1*br-.12*np.abs(v)**2+rag*.1))*22);a=a*(1-end)*ss(0,.02,x-.012-.02*br)
    d=ss(1-dry*.72*ss(.3,1,x)-dry*.14,1.02-dry*.45*ss(.3,1,x),br+.12*(rag));a=a*(1-d);a=a*(.86+.14*pf(H,W,3,8,3,seed+14)*1.4);save(n,np.array(rgb,float),gf(np.clip(a,0,1),.6),q=70)
stroke('brush1',1100,220,3,.62,.40)
stroke('brush2',900,150,8,.35,.38,bend=.02)
stroke('line',1200,40,12,.5,.24,bend=.06)
# ink ring (enso) behind relic art
n=520;yy,xx=np.meshgrid(np.linspace(-1,1,n),np.linspace(-1,1,n),indexing='ij');q=np.hypot(xx,yy);t=((np.arctan2(yy,xx)+2.2)/(2*np.pi))%1
pol=lambda f,g,s:map_coordinates(np.pad(pf(256,1024,f,g,3,s),((0,0),(0,8)),mode='wrap'),[np.clip(q*255,0,255),t*1023],order=1)
b=pol(70,6,31);b=(b-b.min())/np.ptp(b);rg=pol(20,9,35)-.5;wd=.115*(1-.62*t)*(ss(0,.03,t)**.5);a=1-ss(.85,1.05,np.abs(q-.82-.02*np.sin(t*9)-rg*.05)/wd+rg*.4);a*=1-ss(1-.75*t,1.05-.5*t,b);a*=1-ss(.93,.985,t+.06*b);save('ring',np.zeros(3),gf(a,.6),q=70)
# ink wash bloom & splatter edge used behind titles
a=ss(.95,.15,q+.5*(pf(n,n,3,3,5,90)-.5)*1.6);save('wash',np.zeros(3),a*(.75+.5*(pf(n,n,5,5,4,97)-.5)),q=60)
# dancheong band: lotus + layered bands (tileable horizontally, 256x64 @2x)
def danch(name,A,B,C,D):
    S=3;W,H=320,72;im=Image.new('RGB',(W*S,H*S),B);d=ImageDraw.Draw(im);ink='#1b2030';R=lambda x0,y0,x1,y1,c:d.rectangle([x0*S,y0*S,x1*S,y1*S],fill=c)
    def el(cx,cy,rx,ry,c): d.ellipse([(cx-rx)*S,(cy-ry)*S,(cx+rx)*S,(cy+ry)*S],fill=c)
    cy=H/2
    for cx in(0,W):  # lotus roundel with stepped halos
        for i,cc in enumerate([ink,'#fff3d6',A,'#fff3d6',C,ink]): el(cx,cy,54-i*5+(i>3)*2,54-i*5+(i>3)*2,cc)
        for a in range(8):
            th=a*np.pi/4
            for rr,c2,sz in((17,'#fff3d6',8.4),(17,A,6.6),(18.5,D,3.6)): el(cx+np.cos(th)*rr,cy+np.sin(th)*rr,sz,sz,c2)
        el(cx,cy,10.5,10.5,ink);el(cx,cy,9,9,'#ffc93c');el(cx,cy,4,4,A)
    for s in(-1,1): # wave bands toward the centre
        for i,c2 in enumerate([ink,'#fff3d6',C,'#8fd6c0',ink,'#fff3d6',A,'#ff9a6a',ink,'#fff3d6',D,ink]):
            off=102-i*5
            pts=[(W/2+s*(off+7*np.cos((yy0/H-.5)*np.pi*3)),yy0) for yy0 in np.linspace(0,H,40)];pts+=[(W/2,H),(W/2,0)];d.polygon([(p[0]*S,p[1]*S) for p in pts],fill=c2)
    d.rectangle([(W/2-44)*S,0,(W/2+44)*S,H*S],fill=B)
    for s in(-1,1):
        pts=[(W/2+s*(50+7*np.cos((yy0/H-.5)*np.pi*3)),yy0) for yy0 in np.linspace(0,H,40)];d.polygon([(p[0]*S,p[1]*S) for p in pts+[(W/2,H),(W/2,0)]],fill=B)
    for a in range(6): # centre flower
        th=a*np.pi/3+np.pi/6
        for rr,c2,sz in((14,'#fff3d6',9),(14,D,7.2),(16,A,4)): el(W/2+np.cos(th)*rr,cy+np.sin(th)*rr,sz,sz,c2)
    el(W/2,cy,9,9,'#fff3d6');el(W/2,cy,7,7,'#ffc93c');el(W/2,cy,3,3,A)
    for yb in(0,H-6): R(0,yb,W,yb+6,ink);R(0,yb+1.4,W,yb+4.6,'#ffc93c')
    a=np.asarray(im.resize((W*2,H*2),Image.LANCZOS))/255.;gn=pf(H*2,W*2,18,80,3,7)-.5;worn=ss(.72,.86,pf(H*2,W*2,9,40,4,17));a=a*(1+gn*.38)[...,None];a=mix(a,hx('#c9a878')[None,None],worn*.55);sh=np.linspace(1.1,.82,H*2)[:,None,None];save(name,a*sh,q=84)
danch('dan0','#2f8f74','#2c6b5c','#2a5f9e','#d8482e');danch('dan1','#2f6fc0','#234a8c','#2f8f74','#d8482e');danch('dan2','#d8352a','#a3221c','#2f6fc0','#ffb03a')
# gold leaf (rare card border / emphasis), tileable
g=pf(M,M,4,4,5,120);g=(g-g.min())/np.ptp(g);f=pf(M,M,70,70,2,130);o=mix(hx('#dca640')[None,None],hx('#fff0b4')[None,None],ss(.1,.85,g*.7+f*.35));save('gold',o,q=76)
# red seal stamps: 산 (logo), 승 (win)
def seal(name,txt,sz=300):
    im=Image.new('L',(sz,sz));d=ImageDraw.Draw(im);d.rounded_rectangle([10,10,sz-10,sz-10],26,fill=255);d.rounded_rectangle([24,24,sz-24,sz-24],16,outline=0,width=6)
    F=ImageFont.truetype('/tmp/han_ui.ttf',int(sz*(.66 if len(txt)==1 else .37)))
    if not txt: pass
    elif len(txt)==1: d.text((sz/2,sz/2),txt,font=F,fill=0,anchor='mm')
    else:
        for i,c in enumerate(txt): d.text((sz*(.32+.36*(1-i//2)),sz*(.32+.36*(i%2))),c,font=F,fill=0,anchor='mm')
    a=np.asarray(im)/255.;dx,dy=(pf(sz,sz,24,24,2,5)-.5)*9,(pf(sz,sz,24,24,2,6)-.5)*9;yy,xx=np.meshgrid(np.arange(sz),np.arange(sz),indexing='ij');a=map_coordinates(a,[yy+dy,xx+dx],order=1);a=a*(1-.9*ss(.62,.74,pf(sz,sz,40,40,3,9)));a=gf(a,.7);rgb=mix(hx('#b81f16')[None,None],hx('#dd3a26')[None,None],pf(sz,sz,6,6,3,11));box=ss(6,14,np.minimum(np.minimum(xx,yy),sz-1-np.maximum(xx,yy)))
    if txt: rgb=mix(hx('#f8ecd2')[None,None],rgb,a);a=np.maximum(a,box)
    save(name,rgb,a,q=75)
seal('stamp','');seal('seal','산');seal('seal_win','화산만개')
