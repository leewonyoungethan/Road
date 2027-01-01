"""Synthesises every sound in the game offline (numpy only, no samples).
usage: python3 audio.py [sfx|title|valley|...]   -> ../assets/audio/"""
import numpy as np, json, sys, subprocess, wave, os, functools
from multiprocessing import Pool
from scipy.signal import fftconvolve, butter, sosfilt
SR=44100; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../assets/audio/'); PI2=2*np.pi
def T(d): return np.arange(int(d*SR))/SR
def nz(n,seed=0): return np.random.default_rng(seed).standard_normal(n)
def filt(x,kind,f,o=2): return sosfilt(butter(o,np.clip(np.array(f)/(SR/2),1e-4,.98),kind,output='sos'),x)
def lp(x,f,o=2): return filt(x,'low',f,o)
def hp(x,f,o=2): return filt(x,'high',f,o)
def bp(x,a,b,o=2): return filt(x,'band',[a,b],o)
def osc(f,t,ph=0): # f array or scalar
    return PI2*(np.cumsum(np.broadcast_to(f,t.shape))/SR)+ph
def fade(x,a=.003,r=.01):
    n=len(x);i=min(int(a*SR),n//2);j=min(int(r*SR),n//2);x=x.copy();x[:i]*=np.linspace(0,1,i) if i else 1
    if j:x[-j:]*=np.linspace(1,0,j)
    return x
def norm(x,p=.9): return x*(p/(np.abs(x).max()+1e-9))
# ---------------------------------------------------------------- instruments
@functools.lru_cache(None)
def gaya(f,d=1.6,br=1.):   # plucked silk string with a slow bend
    t=T(d);b=1+.006*np.exp(-t*30)+.0035*np.sin(PI2*5.2*t)*np.clip((t-.18)*4,0,1)*np.exp(-t*1.2);p=osc(f*b,t);y=np.zeros_like(t)
    for k in range(1,15):
        if f*k>15000:break
        y+=np.sin(p*k*(1+.00012*k*k)+k)*(np.sin(k*np.pi*.17)+.08)/k**(1.05/br)*np.exp(-t*(1.7+.55*k+f*.0012))
    y+=bp(nz(len(t),int(f)),800,5000)*np.exp(-t*130)*.25
    return fade(norm(y,.8),.0008,.05)
@functools.lru_cache(None)
def marim(f,d=.9):
    t=T(d);y=np.sin(PI2*f*t)*np.exp(-t*6)+.35*np.sin(PI2*f*3.93*t)*np.exp(-t*16)+.12*np.sin(PI2*f*9.2*t)*np.exp(-t*40);return fade(norm(y,.8),.001,.05)
@functools.lru_cache(None)
def flute(f,d):            # daegeum: breathy, with the buzzing membrane
    t=T(d+.12);v=1+.011*np.sin(PI2*5.4*t+.4)*np.clip((t-.22)*3,0,1)-.018*np.exp(-t*26);p=osc(f*v,t);e=np.minimum(1,t/.05)*np.clip((d+.12-t)/.12,0,1)*(.86+.14*np.sin(PI2*5.4*t))
    y=np.sin(p)+.42*np.sin(2*p+.5)+.2*np.sin(3*p)+.1*np.sin(4*p+1)+.05*np.sin(5*p);y=np.tanh(y*1.3)
    n=bp(nz(len(t),int(f)+1),max(300,f*.9),min(f*3.5,9000));return fade((y*.62+n*.17+bp(y**3,2500,7500)*.5)*e,.004,.03)
def saw(p,f,n=40):
    y=np.zeros_like(p);f=np.max(f)
    for k in range(1,n):
        if f*k>12000:break
        y+=np.sin(p*k)/k
    return y*.6
@functools.lru_cache(None)
def strings(f,d,a=.18,cut=2600,seed=0):
    t=T(d+.25);L=[]
    for ch in(0,1):
        y=0
        for i,dt in enumerate((-.0045,.0012,.0052)):
            p=osc(f*(1+dt*(1 if ch else -1))*(1+.003*np.sin(PI2*(4.6+i*.5)*t+i*2+ch)),t,i*1.7+ch);y=y+saw(p,f,26)
        L.append(y)
    e=np.minimum(1,t/a)*np.clip((d+.25-t)/.25,0,1);return np.stack([lp(l,min(cut,f*9),2)*e*.3 for l in L])
@functools.lru_cache(None)
def stac(f,d=.17):
    t=T(d+.1);y=saw(osc(f*1.002,t),f)+saw(osc(f*.997,t,1),f);e=np.exp(-t*11)*np.minimum(1,t/.006);return fade((lp(y,2400)+bp(nz(len(t),5),1800,6000)*np.exp(-t*60)*.5)*e*.6,.001,.03)
@functools.lru_cache(None)
def brass(f,d):
    t=T(d+.15);y=0
    for dt in(-.003,.0025):y=y+saw(osc(f*(1+dt-.02*np.exp(-t*25)),t,dt*900),f)
    e=np.minimum(1,t/.06)*np.clip((d+.15-t)/.15,0,1)*(.75+.25*np.exp(-t*4));lo=lp(y,700);hi=lp(y,3400);m=np.exp(-t*2.2)*.8+.25*np.clip(t/d,0,1);return fade(np.tanh((lo+hi*m)*e*.9)*.6,.004,.03)
@functools.lru_cache(None)
def choir(f,d,a=.5):
    t=T(d+.5);L=[]
    for ch in(0,1):
        y=0
        for i,dt in enumerate((-.006,0,.005)):
            p=osc(f*(1+dt*(1-2*ch))*(1+.006*np.sin(PI2*(4.9+.4*i)*t+i*2.1+ch)),t,i*2+ch);y=y+saw(p,f,24)
        L.append(bp(y,520,900)*1.1+bp(y,1000,1400)*.7+bp(y,2500,3100)*.25)
    e=np.minimum(1,t/a)*np.clip((d+.5-t)/.5,0,1);return np.stack(L)*e*.42
@functools.lru_cache(None)
def bass(f,d):
    t=T(d+.05);p=osc(f,t);y=np.sin(p)*.8+lp(saw(p,f),300+900*0+520)*.9;e=np.minimum(1,t/.005)*np.clip((d+.05-t)/.05,0,1)*(.55+.45*np.exp(-t*7));return fade(np.tanh(y*1.4)*e*.62,.001,.02)
@functools.lru_cache(None)
def drum(k):
    if k=='buk':t=T(.9);y=np.sin(osc(48+62*np.exp(-t*22),t))*np.exp(-t*5.2)+lp(nz(len(t),1),900)*np.exp(-t*45)*1.1+.35*np.sin(osc(96+70*np.exp(-t*30),t))*np.exp(-t*10);return fade(np.tanh(y*1.5)*.85,.0005,.05)
    if k=='kung':t=T(.4);y=np.sin(osc(88+60*np.exp(-t*34),t))*np.exp(-t*12)+bp(nz(len(t),2),200,1400)*np.exp(-t*60)*.7;return fade(y*.8,.0005,.05)
    if k=='deok':t=T(.2);y=bp(nz(len(t),3),900,6500)*np.exp(-t*48)+.6*np.sin(osc(410+240*np.exp(-t*70),t))*np.exp(-t*42);return fade(norm(y,.7),.0005,.03)
    if k=='gi':t=T(.12);y=bp(nz(len(t),4),1400,8000)*np.exp(-t*70)+.4*np.sin(PI2*620*t)*np.exp(-t*70);return fade(norm(y,.5),.0005,.02)
    if k=='kick':t=T(.35);y=np.sin(osc(46+130*np.exp(-t*38),t))*np.exp(-t*9)+hp(nz(len(t),6),2500)*np.exp(-t*260)*.3;return fade(np.tanh(y*1.7)*.85,.0005,.04)
    if k=='snare':t=T(.3);y=bp(nz(len(t),7),900,9000)*np.exp(-t*17)*.7+np.sin(osc(185+80*np.exp(-t*50),t))*np.exp(-t*24)*.8;return fade(norm(y,.75),.0005,.05)
    if k=='hat':t=T(.07);return fade(norm(hp(nz(len(t),8),7500)*np.exp(-t*75),.4),.0005,.01)
    if k=='shk':t=T(.09);return fade(norm(bp(nz(len(t),9),4500,11000)*np.minimum(1,t/.02)*np.exp(-t*45),.35),.001,.02)
    if k=='kkw':
        t=T(.5);y=0
        for r,a,d in((1,1,9),(1.47,.8,12),(2.09,.7,14),(2.56,.6,18),(3.4,.5,22),(4.3,.35,30)):y=y+a*np.sin(PI2*690*r*(1-.012*np.exp(-t*20))*t+r)*np.exp(-t*d)
        return fade(norm(y,.5),.0005,.05)
    if k=='jing':
        t=T(3.6);y=0
        for r,a,d in((1,1,.9),(1.52,.7,1.3),(2.03,.6,1.6),(2.71,.5,2.2),(3.6,.35,3),(5.1,.25,5)):y=y+a*np.sin(osc(132*r*(1+.02*(1-np.exp(-t*3))),t,r))*np.exp(-t*d)
        return fade(norm(y*np.minimum(1,t/.012)+lp(nz(len(t),11),1200)*np.exp(-t*30)*.8,.7),.001,.3)
    if k=='rise':t=T(1.8);return fade(norm(bp(nz(len(t),12),900,9000)*(t/1.8)**2.5,.45),.01,.01)
    if k=='crash':t=T(2.2);return fade(norm(hp(nz(len(t),13),3500)*np.exp(-t*2.6),.5),.0005,.2)
def room(sec,dec,seed,br=5200):
    t=T(sec);a=np.stack([nz(len(t),seed),nz(len(t),seed+1)])*np.exp(-t*dec);a=lp(a,br);a[:,:int(.012*SR)]*=.2;return a/np.sqrt((a**2).sum(1,keepdims=True))
# ---------------------------------------------------------------- sequencer
MIN=[0,3,5,7,10];MAJ=[0,2,4,7,9]
TR={ # bpm, root midi, scale, chords (semitones from root,quality) 8 bars
'title': dict(b=88,r=62,s=MAJ,ch=[(0,'M'),(7,'M'),(9,'m'),(5,'M'),(0,'M'),(4,'m'),(5,'M'),(7,'M')],feel='soft'),
'valley':dict(b=134,r=62,s=MAJ,ch=[(0,'M'),(7,'M'),(9,'m'),(5,'M'),(0,'M'),(7,'M'),(5,'M'),(7,'M')],feel='run'),
'jeju':  dict(b=118,r=67,s=MAJ,ch=[(0,'M'),(5,'M'),(0,'M'),(7,'M'),(9,'m'),(5,'M'),(7,'M'),(0,'M')],feel='lilt'),
'maple': dict(b=146,r=64,s=MIN,ch=[(0,'m'),(8,'M'),(3,'M'),(10,'M'),(0,'m'),(8,'M'),(10,'M'),(0,'m')],feel='war'),
'cloud': dict(b=108,r=65,s=MAJ,ch=[(5,'M'),(0,'M'),(7,'M'),(9,'m'),(5,'M'),(0,'M'),(2,'m'),(7,'M')],feel='air'),
'snow':  dict(b=152,r=59,s=MIN,ch=[(0,'m'),(0,'m'),(8,'M'),(10,'M'),(0,'m'),(5,'m'),(8,'M'),(10,'M')],feel='hunt'),
'peak':  dict(b=140,r=61,s=MIN,ch=[(0,'m'),(8,'M'),(10,'M'),(0,'m'),(5,'m'),(8,'M'),(3,'M'),(10,'M')],feel='epic')}
def P(s): return [(None if a=='r' else int(a),float(b)) for a,b in(x.split(':') for x in s.split())]
THEME=P('5:1.5 4:.5 3:1 5:1 7:2 6:1 5:1 4:1.5 5:.5 3:1 2:1 3:3 r:1 5:1.5 4:.5 3:1 5:1 7:2 8:1 9:1 10:1.5 9:.5 8:1 7:1 8:3 r:1')
B1=P('10:1 9:.5 8:.5 7:1 8:1 9:2 7:1 6:1 8:1 7:.5 6:.5 5:1 6:1 7:3 r:1 10:1 9:.5 10:.5 12:1 10:1 9:2 8:1 7:1 8:1.5 9:.5 7:1 6:1 5:3 r:1')
MEL={
'title':THEME+B1+THEME,
'valley':THEME+B1+THEME,
'jeju':P('5:1 7:.5 8:.5 7:1 5:1 6:1 5:.5 3:.5 5:2 5:1 7:.5 8:.5 10:1 8:1 7:3 r:1 8:1 7:.5 5:.5 6:1 8:1 7:1 5:.5 3:.5 2:2 3:1 5:.5 6:.5 7:1 6:1 5:3 r:1')*1+P('10:1.5 8:.5 10:1 12:1 10:2 8:1 7:1 8:1.5 7:.5 5:1 7:1 8:3 r:1 7:1.5 5:.5 7:1 8:1 10:2 8:1 7:1 6:1 7:1 6:1 3:1 5:3 r:1')+P('5:1 7:.5 8:.5 7:1 5:1 6:1 5:.5 3:.5 5:2 5:1 7:.5 8:.5 10:1 8:1 7:3 r:1 8:1 7:.5 5:.5 6:1 8:1 7:1 5:.5 3:.5 2:2 3:1 5:.5 6:.5 7:1 6:1 5:3 r:1'),
'maple':P('5:.5 5:.5 6:.5 5:1.5 3:1 4:1 3:.5 2:.5 3:2 5:.5 5:.5 6:.5 7:1.5 8:1 7:3 r:1 8:.5 8:.5 9:.5 8:1.5 7:1 6:1 7:.5 6:.5 5:2 4:1 5:.5 4:.5 3:1 2:1 5:3 r:1')+P('10:2 9:1 8:1 9:1.5 8:.5 7:2 8:2 7:1 6:1 7:3 r:1 10:2 11:1 10:1 9:1.5 8:.5 9:2 8:1 7:1 6:1 7:1 5:3 r:1')+THEME,
'cloud':P('7:3 8:1 5:3 r:1 6:2 7:1 8:1 7:3 r:1 10:3 9:1 7:3 r:1 8:2 7:1 6:1 5:3 r:1')+THEME+P('12:3 10:1 9:3 r:1 10:2 9:1 8:1 7:3 r:1 8:3 9:1 10:3 r:1 9:2 8:1 6:1 5:3 r:1'),
'snow':P('5:.5 r:.5 5:.5 6:.5 5:1 3:1 5:.5 r:.5 5:.5 7:.5 6:1 5:1 8:1.5 7:.5 6:1 5:1 6:3 r:1 5:.5 r:.5 5:.5 6:.5 5:1 3:1 4:.5 r:.5 4:.5 5:.5 6:1 8:1 7:1.5 6:.5 5:1 4:1 5:3 r:1')+P('10:1.5 10:.5 9:1 8:1 9:1.5 8:.5 7:1 5:1 8:1.5 8:.5 7:1 6:1 7:3 r:1 10:1.5 10:.5 11:1 10:1 12:1.5 11:.5 10:1 9:1 8:1 9:1 7:1 6:1 5:3 r:1')+THEME,
'peak':THEME+P('10:2 10:.5 11:.5 12:1 10:3 9:1 10:2 9:.5 8:.5 7:1 8:3 r:1 10:2 10:.5 11:.5 12:1 13:2 12:1 10:1 11:1.5 10:.5 9:1 8:1 10:3 r:1')+THEME}
DR={'run':('K..k..K.K..k..S.','D..g..D.g.D.S.gg','x.xxx.xxx.xxx.xx'),'lilt':('K...k.S.....K.S.','D...g...D.g.D...','x..xx..xx..xx..x'),'war':('K..KK.S.K.KK..S.','B..g..Dgg.D.B.gg','xxxxxxxxxxxxxxxx'),
'air':('K.......S.....k.','D.....g.....g.D.','x...x.x.x...x.x.'),'hunt':('K.K...S..KK...S.','B.ggD.gB..ggD.gg','xxxxxxxxxxxxxxxx'),'epic':('K..K..S.K..K..SS','B..gD.B.B.g.D.BB','x.xxx.xxx.xxx.xx'),'soft':('................','D.......g...g...','....x.......x...')}
def hz(m): return float(440*2**((m-69)/12))
def track(name):
    c=TR[name];feel=c['feel'];beat=60/c['b'];bars=24;N=int(round(bars*4*beat*SR));rng=np.random.default_rng(len(name)*7+c['b'])
    bus={k:np.zeros((2,N)) for k in('ad','ar','bd','br')}
    def put(st,t,x,g,pan=0,wet=.25):
        i=int(t*SR)%N
        if x.ndim==1:x=np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)])*1.2
        idx=(np.arange(x.shape[1])+i)%N
        for k,w in((st+'d',1-wet*.4),(st+'r',wet)):
            if i+x.shape[1]<=N:bus[k][:,i:i+x.shape[1]]+=x*g*w
            else:np.add.at(bus[k],(slice(None),idx),x*g*w)
    sw=lambda st:(st//4)*beat+((st%4)/4 if feel!='lilt' else [0,.17,.66,.84][st%4])*beat
    note=lambda d:c['r']+12*(d//5)+c['s'][d%5]
    # melody --------------------------------------------------------------
    t=0
    for d,l in MEL[name]:
        bar=int(t//4);sec=bar//8
        if d is not None:
            f=hz(note(d)-(12 if d>=10 and c['r']>=65 else 0));tt=t*beat;dur=l*beat*.96
            if feel in('soft','air'):put('a',tt,flute(round(f,3),round(dur,3)),.30,.1,.5)
            elif sec==1:put('a',tt,flute(round(f,3),round(dur,3)),.25,.15,.45)
            else:
                ins=marim if feel=='lilt' else gaya;put('a',tt,ins(round(f,3)),.42,-.1,.3)
                if l>=2:
                    for q in range(1,int(l*2)):put('a',tt+q*beat/2,ins(round(f,3)),.16,-.1,.35)
            if feel not in('soft',):
                lead=brass if feel in('war','hunt','epic') else None
                if lead and sec!=0 or feel=='epic':put('b',tt,brass(round(f/2,3),round(dur,3)),.30,-.2,.35)
                elif not lead:put('b',tt,strings(round(f,3),round(dur,3),.05,4200),.30,0,.4)
                elif feel in('war','hunt'):put('b',tt,brass(round(f/2,3),round(dur*.7,3)),.2,-.2,.35)
                if sec==2 and feel in('run','war','epic','hunt'):put('b',tt,strings(round(f,3),round(dur,3),.04,5000),.22,.2,.4)
        t+=l
    # harmony -------------------------------------------------------------
    for b in range(bars):
        off,q=c['ch'][b%8];root=c['r']+off;tri=[0,4 if q=='M' else 3,7];t0=b*4*beat;L=4*beat
        base=root-12 if root-12<=c['r'] else root-24
        for iv in tri+[12]:
            put('a',t0,strings(round(hz(base+iv),3),round(L,3),.5,1500),.11 if feel!='air' else .09,0,.5)
            if feel in('air','epic') :put('a' if feel=='air' else 'b',t0,choir(round(hz(base+iv+(12 if feel=='air' else 0)),3),round(L,3)),.20,0,.6)
        # plucked arpeggio in the calm stem
        pat={'run':[0,2,3,2,4,3,2,3],'lilt':[0,2,4,3],'war':[0,3,2,3,0,3,4,3],'air':[0,2,3,4,5,4,3,2],'hunt':[0,0,3,0,2,0,3,2],'epic':[0,3,4,3,5,4,3,2],'soft':[0,2,3,4,5,4,3,2]}[feel];ext=tri+[12,12+tri[1],19]
        for i in range(8):
            st=i*2;p=ext[pat[i%len(pat)]%6];put('a',t0+sw(st),gaya(round(hz(root-12+p),3),1.3,.9),.17+.05*(i%4==0),-.45 if i%2 else .45,.3)
        # bass and ostinato in the intense stem
        br=root-24 if root>=62 else root-12
        if feel!='soft':
            bp_={'run':'x..x..x.x..xx.x.','lilt':'x...x...x..x..x.','war':'x.xxx.xxx.xxx.xx','air':'x.......x.....x.','hunt':'xxx.xx.xxxx.xx.x','epic':'x.xxx.xxx.xxx.xx'}[feel]
            for i,ch in enumerate(bp_):
                if ch=='x':put('b',t0+sw(i),bass(round(hz(br+(7 if i in(7,15) else 0)),3),round(beat*.24,3)),.40,0,.03)
            if feel not in('air','lilt'):
                op=[0,0,12,0,7,0,12,7] if feel!='hunt' else [0,0,0,3 if q=='m' else 4,0,0,7,0]
                for i in range(16):put('b',t0+sw(i),stac(round(hz(root-12+op[i%8]),3)),.15+.05*(i%4==0),.35 if i%2 else -.35,.25)
            elif feel=='lilt':
                for i in(0,4,6,8,12,14):put('b',t0+sw(i),marim(round(hz(root+tri[i//2%3]),3)),.2,.4,.3)
            else:
                for i in range(0,16,2):put('b',t0+sw(i),stac(round(hz(root+ext[(i//2*2)%6]),3),.25),.12,.4 if i%4 else -.4,.5)
    # percussion ----------------------------------------------------------
    k,j,h=DR[feel]
    for b in range(bars):
        t0=b*4*beat;fill=b%8==7
        for i in range(16):
            hum=rng.normal(0,.0025);tt=t0+sw(i)+hum;vel=.88+.12*rng.random()
            if j[i]!='.':
                nm={'D':'kung','g':'gi','S':'deok','B':'kung'}[j[i]];put('a',tt,drum(nm),(.24 if nm!='gi' else .12)*vel,.2 if nm=='gi' else -.1,.25)
                if j[i] in'DB'and feel!='soft':put('b',tt,drum('buk'),.5*vel,0,.22)
                if j[i] in'gS':put('b',tt,drum('deok'),.24*vel,.3,.25)
            if feel=='soft':continue
            if k[i] in'Kk':put('b',tt,drum('kick'),(.55 if k[i]=='K' else .32)*vel,0,.02)
            if k[i]=='S':put('b',tt,drum('snare'),.34*vel,.05,.22)
            if h[i]=='x':put('b',tt,drum('hat' if i%2==0 else 'shk'),(.15 if i%4==2 else .1)*vel,-.3,.05)
            if feel in('run','war','hunt','epic') and b%2 and i in(3,6,10,14):put('b',tt,drum('kkw'),.055*vel,.5,.3)
            if fill and i>=8 and feel!='air':put('b',tt,drum('buk'),(.22+.045*(i-8))*vel,(i%2-.5)*.7,.25)
        if b%8==0:put('b',t0,drum('crash'),.2,0,.3);put('a',t0,drum('jing'),.12,0,.5)
        if b%8==7 and feel!='soft':put('b',t0+4*beat-1.8,drum('rise'),.22,0,.3)
    out={}
    ir=room(2.6 if feel in('air','soft','epic') else 1.9,2.3 if feel in('air','soft','epic') else 3.4,3)
    for s in'ab':
        w=bus[s+'r'];w3=np.concatenate([w[:,-ir.shape[1]:],w],1) if ir.shape[1]<N else w
        y=np.stack([fftconvolve(hp(w3[c_],180),ir[c_])[ir.shape[1]:ir.shape[1]+N] for c_ in(0,1)]);m=bus[s+'d']+y*.75
        out[s]=m
    g=.5/np.sqrt(((out['a']+out['b'])**2).mean())*.36
    res={}
    for s in'ab':
        y=out[s]*g*(1.25 if s=='a' else 1);y=np.tanh(y*1.05)/1.02;pre=int(.5*SR);y=np.concatenate([y[:,-pre:],y,y[:,:pre]],1);fn=name if name=='title' else f'{name}_{s}'
        if name=='title' and s=='b':break
        if name=='title':y=norm(y,.7)
        wv(OUT+fn+'.wav',y);subprocess.run(['ffmpeg','-y','-loglevel','error','-i',OUT+fn+'.wav','-codec:a','libmp3lame','-b:a','128k',OUT+fn+'.mp3'],check=True);os.remove(OUT+fn+'.wav')
    return name,{'s':.5,'l':N/SR}
def wv(fn,y):
    with wave.open(fn,'wb') as w:w.setnchannels(y.shape[0]);w.setsampwidth(2);w.setframerate(SR);w.writeframes((np.clip(y,-1,1).T*32767).astype('<i2').tobytes())
# ---------------------------------------------------------------- effects
def sweep(d,a,b,k=6): t=T(d);return osc(b+(a-b)*np.exp(-t*k),t),t
def rv(x,sec=1.,dec=5,wet=.35,seed=21,pad=.5,br=4500):
    ir=room(sec,dec,seed,br)[0];y=np.concatenate([x,np.zeros(int(pad*SR))]);return y+fftconvolve(y,ir)[:len(y)]*wet
def whoosh(d,f0,f1,f2,seed=1,pk=.4,w=.5):
    t=T(d);n=nz(len(t),seed);u=t/d;f=np.where(u<pk,f0+(f1-f0)*u/pk,f1+(f2-f1)*(u-pk)/(1-pk));p=osc(f,t);y=0
    lo=lp(n,f1*w+80);y=lo*np.sin(p)*1.4;e=np.sin(np.pi*np.clip(u**.8,0,1))**1.6;return y*e
def rumble(d,f=90,seed=2,dec=3): t=T(d);return lp(nz(len(t),seed),f,3)*np.exp(-t*dec)*6
def voice(d,f,form,seed=3,rough=.5,env=None): # big animal/stone throat
    t=T(d);fm=f(t/d) if callable(f) else np.full_like(t,f);j=1+.035*lp(nz(len(t),seed),28)*9*rough;p=osc(fm*j,t);y=saw(p,fm,50)+.6*saw(osc(fm*.5*j,t,1),fm,50);y=y*(1+rough*lp(nz(len(t),seed+1),60)*5);n=nz(len(t),seed+2)*.3*rough;o=0
    for a,b,g in form:o=o+bp(y+n,a,b)*g
    e=np.sin(np.pi*np.clip(t/d,0,1)**.55)**.8 if env is None else env(t/d);return np.tanh(o*e*1.6)
def click(f,d,dec,seed=4,a=200,b=6000): t=T(d);return bp(nz(len(t),seed),a,b)*np.exp(-t*dec)+np.sin(PI2*f*t)*np.exp(-t*dec*.7)*.7
def metal(f,d,R=(1,2.76,5.4,8.9),dec=7,seed=0): t=T(d);return sum(np.sin(PI2*f*r*t+i)*np.exp(-t*dec*(1+i*.5))/(1+i*.6) for i,r in enumerate(R))
def mix(*a):
    n=max(len(x)+int(o*SR) for x,o,g in a);y=np.zeros(n)
    for x,o,g in a:i=int(o*SR);y[i:i+len(x)]+=x*g
    return y
def arp(ns,dt,ins=gaya,g=.6,d=1.2): return mix(*[(ins(round(hz(n),3),d),i*dt,g) for i,n in enumerate(ns)])
def sfx():
    S={};A=lambda k,x,v=1,r=.12,g=.04,p=.9:S.__setitem__(k,(norm(fade(x,.0008,.03),p),v,r,g))
    A('hook',mix((whoosh(.22,500,2600,1400,1,.5),0,1),(metal(1900,.3,dec=16),.07,.35),(click(300,.1,60),0,.6)),.5)
    A('release',mix((whoosh(.3,900,1900,500,2,.3),0,1),(metal(1300,.2,dec=22),0,.18)),.42)
    A('jump',mix((whoosh(.24,350,1100,700,3),0,1),(click(160,.08,50),0,.5)),.4);A('jump2',mix((whoosh(.34,500,2000,1100,4),0,1),(np.sin(sweep(.25,420,900,-6)[0]*.5)*np.exp(-T(.25)*12),0,.25)),.45)
    A('dash',mix((whoosh(.42,500,2400,350,5,.25),0,1),(rumble(.3,300,6,10),0,.35)),.55)
    A('slash',mix((whoosh(.24,1500,4200,900,6,.3),0,1),(metal(2600,.25,dec=18),.02,.13)),.5,.2)
    hit=mix((np.sin(sweep(.35,210,52,18)[0])*np.exp(-T(.35)*9),0,1.1),(click(700,.12,38,7,500,7000),0,.9),(metal(1450,.5,dec=8),0,.22),(rumble(.3,500,8,14),0,.5));A('hit',rv(np.tanh(hit*1.6),.7,7,.2,pad=.2),.85,.16,.03)
    A('hitSmall',mix((np.sin(sweep(.2,420,120,24)[0])*np.exp(-T(.2)*16),0,.9),(click(1200,.08,55,9,900,8000),0,.9)),.6,.22)
    crit=mix((np.sin(sweep(.7,260,36,11)[0])*np.exp(-T(.7)*4.2),0,1.2),(click(900,.2,24,10,300,9000),0,1),(metal(1180,1.1,(1,1.5,2.02,3.1,4.7),4.2),0,.34),(whoosh(.5,2500,5000,600,11,.1),0,.5),(rumble(.8,160,12,4),0,.7));A('crit',rv(np.tanh(crit*1.8),1.2,4.5,.32,pad=.5),1,.08)
    A('clank',rv(mix((metal(880,.7,(1,1.41,2.3,3.9,5.2),7),0,1),(click(2200,.06,70,13,1500,9000),0,.9)),.6,8,.25,pad=.2),.75)
    gl=sum(np.pad(metal(1700+900*np.random.default_rng(i).random()*3,.35,dec=14)*(.3+.7*np.random.default_rng(i+50).random()),(int(SR*.018*i*(1+.06*i)),int(SR*(.9-.018*i*(1+.06*i))))) [:int(SR*1.2)] for i in range(16));A('shatter',rv(mix((gl,0,.5),(click(500,.3,16,14,700,10000),0,1)),.9,5,.3,pad=.3),.85)
    cb=mix((np.sin(sweep(1.5,190,28,5)[0])*np.exp(-T(1.5)*2.3),0,1.3),(click(300,.5,9,15,150,8000),0,1),(gl,.03,.4),(rumble(1.6,140,16,2.1),0,1),(arp([74,78,81,86,90],.05,gaya,.55),.08,.55));A('coreBreak',rv(np.tanh(cb*1.5),1.8,3,.4,pad=.7),1,.04)
    A('step',rv(mix((np.sin(sweep(.9,74,31,7)[0])*np.exp(-T(.9)*4.6),0,1.4),(rumble(.9,240,17,5),0,.8)),1,4.5,.3,pad=.3),.95,.14,.12)
    A('slam',rv(np.tanh(mix((np.sin(sweep(1.3,120,27,6)[0])*np.exp(-T(1.3)*2.8),0,1.5),(click(150,.4,11,18,80,3500),0,1.2),(rumble(1.5,300,19,2.6),0,1),(lp(nz(int(SR*1.3),20),1800)*np.exp(-T(1.3)*5)*np.abs(lp(nz(int(SR*1.3),21),40))*9,.06,.55))*1.4),1.5,3.4,.35,pad=.5),1,.12,.08)
    A('boom',rv(np.tanh(mix((np.sin(sweep(.8,150,36,9)[0])*np.exp(-T(.8)*4.5),0,1.3),(click(200,.35,13,22,100,5000),0,1.2),(rumble(.8,420,23,5),0,.8))*1.4),1,4.5,.3,pad=.3),.9)
    A('whoosh',mix((whoosh(1.1,140,620,160,24,.45,.9),0,1),(whoosh(1.1,400,1500,300,25,.45),0,.35)),.8)
    gr=[(90,260,1.2),(330,620,.9),(900,1500,.3)]
    A('growl',rv(voice(1.3,lambda u:48-9*u,gr,31,.85),1.4,3.5,.35,pad=.4),.85,.2,.4);A('groan',rv(voice(1.5,lambda u:78-26*u,gr,32,.6),1.6,3,.4,pad=.4),.8,.16,.4);A('groanBig',rv(voice(2.6,lambda u:66-34*u**.7,gr,33,.7),2.2,2.4,.5,pad=.8),1,.08,1)
    A('roar',rv(mix((voice(2.1,lambda u:92+50*np.sin(np.pi*np.minimum(u*1.6,1))-50*u,[(120,420,1.1),(500,1100,1.1),(1300,2600,.6)],34,1.),0,1),(rumble(2,150,35,1.3),0,.5)),2,2.6,.45,pad=.8),1,.1,.5)
    tw=T(3.2);uw=tw/3.2;wf=190+150*np.sin(np.pi*uw**1.4)+70*np.sin(PI2*1.1*uw)*uw;pw=osc(wf*(1+.008*np.sin(PI2*5.5*tw)),tw);wh=(np.sin(pw)+.4*np.sin(2*pw)+.2*np.sin(3*pw)+.5*np.sin(pw*.5))*np.sin(np.pi*uw**.7)**1.2;A('whale',rv(wh,3,1.5,1.1,pad=1.6),.85,.1,.8)
    A('launch',rv(mix((np.sin(sweep(.6,80,190,-3)[0]*.5)*np.exp(-T(.6)*5),0,1),(click(120,.4,10,36,80,2500),0,1.2),(whoosh(.7,200,900,300,37,.2),0,.6)),.9,5,.3,pad=.3),.8,.2,.06)
    A('orb',rv(mix((np.sin(sweep(.5,300,940,5)[0]+2*np.sin(PI2*33*T(.5)))*np.exp(-T(.5)*6),0,1)),.9,4.5,.5,pad=.3),.42,.25,.05)
    A('ice',rv(mix((metal(2300,.5,(1,1.34,1.9,2.7,3.8),11),0,.8),(click(900,.16,30,38,1500,11000),0,1)),.7,6,.3,pad=.2),.55,.3,.05)
    t=T(1.2);A('charge',(np.sin(osc(110+620*(t/1.2)**2,t))*.6+saw(osc(55+310*(t/1.2)**2,t),400)*.5)*(t/1.2)**1.3*(1+.4*np.sin(PI2*(14+22*t)*t)),.6,.05)
    A('dry',mix((click(420,.07,70),0,1),(click(300,.07,70),.07,.6)),.32);A('grab',mix((click(260,.12,38,39,200,3500),0,1),(metal(900,.2,dec=26),0,.2)),.5)
    A('land',mix((np.sin(sweep(.25,130,55,16)[0])*np.exp(-T(.25)*14),0,1),(click(200,.16,26,40,150,2600),0,.9)),.6);A('foot',click(170,.07,60,41,250,2600),.2,.35,.1)
    A('cloud',rv(mix((whoosh(.9,200,1000,300,42,.25,.9),0,1),(np.sin(sweep(.6,180,420,-4)[0]*.6)*np.exp(-T(.6)*5),0,.4)),1.2,4,.4,pad=.3),.7);ts=T(1.6);A('splash',rv(lp(nz(len(ts),43),2600)*np.minimum(1,ts/.05)*np.exp(-ts*2.6)+rumble(1.6,160,44,2)*.6,1.6,3,.4,pad=.4),.85)
    A('heal',rv(arp([74,78,81,86],.06),1.4,3.5,.5,pad=.5),.55,.03);A('hurt',mix((np.sin(sweep(.45,340,60,13)[0])*np.exp(-T(.45)*7),0,1.1),(click(300,.25,16,45,200,5000),0,1),(metal(310,.5,(1,1.19,1.8),7),0,.35)),.9)
    th=T(1.6);A('thunder',rv(np.tanh((hp(nz(len(th),46),600)*np.exp(-th*26)*1.5+lp(nz(len(th),47),700)*np.exp(-th*3)*np.abs(lp(nz(len(th),48),22))*22)),1.5,3,.35,pad=.4),.85)
    A('burstOut',rv(mix((np.sin(sweep(.6,90,240,-5)[0]*.4)*np.exp(-T(.6)*5),0,1),(whoosh(.6,400,2200,300,49,.15,.8),0,1.2),(click(240,.2,18),0,.8)),.9,5,.3,pad=.3),.8)
    A('reflect',rv(mix((metal(1320,.9,(1,2.01,3.02,4.6),5),0,.8),(np.sin(sweep(.4,300,60,12)[0])*np.exp(-T(.4)*8),0,1),(click(1600,.07,60,50,1000,9000),0,.8)),1,4.5,.35,pad=.4),.95)
    A('ult',rv(mix((drum('jing'),0,1),(whoosh(1.2,300,3800,600,51,.5),0,.6),(arp([62,69,74,78,81,86],.045),.05,.6),(rumble(1.5,120,52,1.6),0,.8)),2,2.4,.45,pad=.8),1,.02);A('ready',rv(arp([81,86,90],.07),1.2,3.5,.5,pad=.4),.55,.02)
    A('chirp',np.sin(sweep(.12,1500,2600,12)[0])*np.exp(-T(.12)*22),.25,.4);A('ui',click(900,.05,80,53,700,5000)*.6+np.sin(PI2*880*T(.05))*np.exp(-T(.05)*70),.22,.05);A('uiOk',rv(mix((marim(round(hz(74),3),.4),0,1),(marim(round(hz(81),3),.5),.055,1)),.6,6,.2,pad=.1),.4,.02)
    A('relic',rv(mix((arp([74,76,81,86,88,93],.055),0,1),(drum('kkw'),0,.14)),1.6,3,.5,pad=.6),.7,.01)
    A('win',rv(mix((drum('jing'),0,1),(arp([62,66,69,74,78,81,86],.09,gaya,.7,2.),.1,1),(strings(round(hz(62),3),2.4).mean(0),.2,1),(strings(round(hz(69),3),2.4).mean(0),.3,1),(strings(round(hz(78),3),2.4).mean(0),.4,1)),2.4,2,.5,pad=1.2),1,.0);A('lose',rv(mix((drum('jing'),0,.9),(arp([69,67,64,62,57],.2,gaya,.7,2.),.1,1)),2.2,2.2,.5,pad=1),.9,.0)
    mk=np.zeros(int(.2*SR));mk[int(.1*SR):int(.1*SR)+20]=.95;off=.2;M={'_mark':.1};L=[mk]  # click at 0.1 s: lets the player measure decoder delay
    for k,(x,v,r,g) in S.items():M[k]={'o':round(off,4),'d':round(len(x)/SR,4),'v':v,'r':r,'g':g};L+=[x,np.zeros(int(.06*SR))];off+=len(x)/SR+.06
    y=np.concatenate(L);wv(OUT+'sfx_.wav',y[None]);subprocess.run(['ffmpeg','-y','-loglevel','error','-i',OUT+'sfx_.wav','-codec:a','libmp3lame','-b:a','112k',OUT+'sfx.mp3'],check=True);os.remove(OUT+'sfx_.wav')
    json.dump(M,open(OUT+'sfx.json','w'));print('sfx',len(M),round(off,1),'s');return 'sfx',None
def job(n): return sfx() if n=='sfx' else track(n)
if __name__=='__main__':
    want=sys.argv[1:] or['sfx']+list(TR);p=OUT+'music.json';inf=json.load(open(p)) if os.path.exists(p) else {}
    with Pool(4) as q:
        for n,i in q.imap_unordered(job,want):
            if i:inf[n]=i
            print(n,'ok',flush=True)
    json.dump(inf,open(p,'w'))
