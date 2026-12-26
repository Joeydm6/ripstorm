import numpy as np, subprocess, wave, os
for d in ('wav','public/audio'): os.makedirs(d,exist_ok=True)
from scipy.signal import butter, sosfilt, fftconvolve
SR=44100; R=np.random.default_rng(7)
def T(d): return np.arange(int(d*SR))/SR
def filt(x,f,k='low',o=2): return sosfilt(butter(o,np.array(f)/(SR/2),k,output='sos'),x,axis=0)
def env(n,a,d): t=np.arange(n)/SR; return np.minimum(1,t/max(a,1e-4))*np.exp(-t/d)
def saw(f,t,ph=0): # bandbegrensd
    o=np.zeros_like(t); K=int(min(60,15000/f))
    for k in range(1,K+1): o+=np.sin(2*np.pi*f*k*t+ph*k)/k
    return o*.6
def ir(d,dec,lo=250,hi=7000,rng=R): t=T(d); n=rng.standard_normal((len(t),2))*np.exp(-t/dec)[:,None]; n=filt(filt(n,hi),lo,'high'); return n/np.sqrt((n**2).sum(0))
def st(x,p=0): return np.stack([x*np.sqrt((1-p)/2),x*np.sqrt((1+p)/2)],1)*1.0
def add(b,x,at,g=1.): # omloop, zodat de lus naadloos is
    i=int(round(at*SR)); n=len(b); x=x*g
    while len(x):
        i%=n; m=min(len(x),n-i); b[i:i+m]+=x[:m]; x=x[m:]; i+=m
def wrapconv(b,h): y=np.concatenate([b,b]); return fftconvolve(y,h,axes=0)[len(b):2*len(b)]
def save(name,x,kb=128,peak=.92,loop=False):
    x=x/np.abs(x).max()*peak
    if loop: x=np.concatenate([x[-int(.2*SR):],x,x[:int(.4*SR)]])
    if x.ndim==1: x=x[:,None]
    w=wave.open(f'wav/{name}.wav','wb'); w.setnchannels(x.shape[1]); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes()); w.close()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'wav/{name}.wav','-b:a',f'{kb}k',f'public/audio/{name}.mp3'],check=True)
N=lambda m:440*2**((m-69)/12)
# ---- drums
def kick(): t=T(.42); return np.tanh(2.6*(np.sin(2*np.pi*(46*t+ (170/28)*(1-np.exp(-28*t))))*np.exp(-t/.15)))+filt(R.standard_normal(len(t)),2500,'high')*np.exp(-t/.004)*.5
def snare(): t=T(.4); n=filt(R.standard_normal(len(t)),[900,9000],'band'); return np.tanh(1.8*(n*np.exp(-t/.085)*1.1+np.sin(2*np.pi*(185*t+4*(1-np.exp(-60*t))))*np.exp(-t/.07)))
def hat(d): t=T(d*5); return filt(R.standard_normal(len(t)),7500,'high',4)*np.exp(-t/d)
def crash(): t=T(2.4); return filt(R.standard_normal((len(t),2)),4200,'high')*np.exp(-t/.7)[:,None]
def taiko(f=62): t=T(.9); return np.tanh(2*np.sin(2*np.pi*(f*t+2.2*(1-np.exp(-22*t))))*np.exp(-t/.26))+filt(R.standard_normal(len(t)),700)*np.exp(-t/.03)*2
def chug(m,d,mute=True): # verzadigde kwintstapel met kastfilter
    t=T(d+.05); o=np.zeros((len(t),2))
    for c,dt in((0,-.004),(1,.004)):
        x=sum(saw(N(m+i)*(1+dt*(1+.3*k)),t,k+c) for k,i in enumerate((0,7,12))); x=np.tanh(7*x*np.exp(-t/(.09 if mute else 1.6))); x=filt(filt(filt(x,3600,'low',4),95,'high'),[380,900],'bandstop',1); o[:,c]=x
    e=np.minimum(1,(t[-1]-t)/.03)[:,None]; return o*e
def lead(m,d,v=1): t=T(d+.25); vb=1+.004*np.sin(2*np.pi*5.4*t)*np.minimum(1,t/.25); ph=np.cumsum(vb)/SR; o=np.zeros((len(t),2))
for_dt=(-.011,-.006,0,.006,.011)
def lead(m,d):
    t=T(d+.25); o=np.zeros((len(t),2))
    for k,dt in enumerate(for_dt): s=saw(N(m)*(1+dt),t,k*1.7); p=(k-2)/2.6; o+=st(s,p)
    e=np.minimum(1,t/.008)*np.where(t<d,1,np.exp(-(t-d)/.07))*(.6+.4*np.exp(-t/.2)); return filt(o,5200)*e[:,None]*.5
def pad(ms,d,br=1800):
    t=T(d+1.2); o=np.zeros((len(t),2))
    for m in ms:
        for k,dt in enumerate((-.007,.003,.008)): o+=st(saw(N(m)*(1+dt),t,k*2.1+m),(k-1)*.7)
    e=np.minimum(1,t/.7)*np.where(t<d,1,np.exp(-(t-d)/.4)); return filt(o,br)*e[:,None]*.3
K,SN=kick(),snare(); H=[hat(.018) for _ in range(4)]; HO=hat(.09); CR=crash(); TK=[taiko(58),taiko(74)]
def side(n,bpm,depth=.6): t=np.arange(n)/SR; b=(t*bpm/60)%1; return 1-depth*np.exp(-b*60/bpm/.09)
def battle():
    bpm=152; B=60/bpm; bars=32; L=bars*4*B; n=int(L*SR); dr=np.zeros((n,2)); mu=np.zeros((n,2)); ld=np.zeros((n,2)); s=B/4
    prog=[40,40,36,38, 40,40,43,38]   # E E C D  E E G D
    ch=[[52,59,64,67],[52,59,64,67],[48,55,64,67],[50,57,62,66],[52,59,64,67],[52,59,64,67],[55,59,62,67],[50,57,62,66]]
    mel=[[(0,76,3),(3,79,3),(6,78,2),(8,76,4),(12,74,4)],[(0,71,6),(6,74,2),(8,76,8)],[(0,79,3),(3,78,3),(6,76,2),(8,72,8)],[(0,74,4),(4,78,4),(8,81,6),(14,78,2)],[(0,83,6),(6,81,2),(8,79,4),(12,78,4)],[(0,76,6),(6,71,2),(8,76,8)],[(0,79,4),(4,83,4),(8,86,4),(12,83,4)],[(0,81,6),(6,78,2),(8,74,4),(12,78,4)]]
    pat=[1,0,1,1,0,1,1,0,1,0,1,1,0,1,0,1]
    for b in range(bars):
        t0=b*4*B; sec=b//8; r=prog[b%8]; half=sec==2 and b%8<6
        ks=[0,10] if half else ([0,3,6,8,11] if b%2 else [0,3,8,10])
        for q in ks: add(dr,st(K),t0+q*s,.95)
        for q in ([8] if half else [4,12]): add(dr,st(SN),t0+q*s,.62)
        if b%8==7:
            for i,q in enumerate(range(8,16)): add(dr,st(SN,.3*(-1)**i),t0+q*s,.22+.05*i)
        for q in range(0,16,1 if sec in(1,3) else 2): add(dr,st(H[q%4],.35*(-1)**(q//2)),t0+q*s,.16 if q%4 else .26)
        if not half:
            for q in(2,6,10,14): add(dr,st(HO,-.2),t0+q*s,.13)
        if b%8==0: add(dr,CR,t0,.42)
        if half or b%4==3:
            for q in(0,3,6,9,12,14): add(dr,st(TK[q%2],.4*(-1)**q),t0+q*s,.5)
        for q in range(16):
            if half: break
            if pat[q]: add(mu,chug(r,s*.95),t0+q*s,.36)
            t=T(s*.92); x=np.tanh(3*(saw(N(r-12+(12 if q%4==3 else 0)),t)))*np.minimum(1,(t[-1]-t)/.01); add(mu,st(filt(x,900+700*(q%4==3))),t0+q*s,.5)
        if half: add(mu,chug(r,4*B*.98,False),t0,.3); add(mu,pad(ch[b%8],4*B,2600),t0,.5)
        if sec in(1,3): 
            for q,m,d in mel[b%8]: add(ld,lead(m+(0 if sec==1 else 0),d*s*.94),t0+q*s,.34); sec==3 and add(ld,lead(m-12,d*s*.94),t0+q*s,.2)
            add(mu,pad(ch[b%8],4*B,1500),t0,.28)
        if sec in(0,2,3):
            for q in range(0,16): m=ch[b%8][[0,1,2,3,2,1,3,2][q%8]]+12; t=T(.2); x=filt(saw(N(m),t),[700,3800],'band')*np.exp(-t/.06); add(ld,st(x,.6*(-1)**q),t0+q*s,.16 if sec!=2 else .3)
        if b%16==15: t=T(4*B); x=R.standard_normal(len(t)); u=t/t[-1]; add(dr,st(filt(x,[1500,9000],'band')*u**3),t0,.4)
    sc=side(n,bpm,.45)[:,None]; mu*=sc; h=ir(1.6,.35); dl=np.roll(ld,int(3*s*SR),0)*.35+np.roll(ld,int(6*s*SR),0)[:,::-1]*.18
    m=dr+mu+ld*1.15+dl+wrapconv(dr*.16+ld*.5+mu*.08,h)*.8; m=filt(np.concatenate([m,m]),32,'high')[n:]; m/=np.abs(m).max(); save('battle',np.tanh(2.1*m),144,.9,True); return L
def menu():
    bpm=88; B=60/bpm; bars=16; L=bars*4*B; n=int(L*SR); m=np.zeros((n,2)); d=np.zeros((n,2)); p=np.zeros((n,2)); s=B/4
    ch=[[40,59,64,66,71],[40,59,64,67,71],[36,55,64,67,71],[38,57,62,66,69],[40,59,64,66,71],[43,59,62,67,74],[36,55,64,67,74],[38,57,62,69,74]]
    for b in range(bars):
        t0=b*4*B; c=ch[b%8]; add(m,pad(c[1:],4*B,1300+500*(b%8)/7),t0,.6)
        t=T(4*B); add(m,st(np.tanh(1.5*np.sin(2*np.pi*N(c[0]-12)*t)+.3*np.sin(2*np.pi*N(c[0])*t))*np.minimum(1,t/.05)*np.exp(-t/2.2)),t0,.5)
        for q in([0,6,10] if b%2 else [0,10]): add(d,st(TK[0]),t0+q*s,.55)
        if b%4==3:
            for i,q in enumerate((8,10,12,13,14,15)): add(d,st(TK[1],.4*(-1)**i),t0+q*s,.2+.06*i)
        if b>=4:
            for q in range(0,16,2): add(d,st(H[q%4],.3),t0+q*s,.07)
            add(d,st(SN),t0+8*s,.22)
        for q,k in((0,3),(3,4),(6,2),(8,3),(11,4),(14,1)): t=T(.7); f=N(c[k]+12); x=(np.sin(2*np.pi*f*t)+.4*np.sin(4*np.pi*f*t)*np.exp(-t/.05))*np.exp(-t/.2); add(p,st(x,.5*(-1)**q),t0+q*s,.13)
        if b%8==0: add(d,CR,t0,.16)
        if b>=8:
            for q,k,l in((0,4,6),(8,3,6)): add(p,lead(c[k],l*s)*.7,t0+q*s,.12)
    dl=np.roll(p,int(3*s*SR),0)*.5+np.roll(p,int(6*s*SR),0)[:,::-1]*.3; h=ir(3,.8); x=m+d+p+dl+wrapconv(p*.8+d*.35+m*.15,h); x=filt(np.concatenate([x,x]),30,'high')[n:]; x/=np.abs(x).max(); save('menu',np.tanh(1.6*x),128,.85,True); return L
# ---- effecten: dichte, korte metaalmodi geven een klap, geen toon
def clash(seed,size=1.,ring=.055,sub=.8,d=.55):
    r=np.random.default_rng(seed); t=T(d); x=np.zeros((len(t),2))
    for _ in range(64): f=r.uniform(650,7800)/size; a=(1500/f)**.55*r.uniform(.3,1); x+=st(np.sin(2*np.pi*f*t+r.uniform(0,6))*np.exp(-t/(ring*r.uniform(.25,1.2)*(1800/f)**.4)),r.uniform(-.5,.5))*a*.16
    n=r.standard_normal((len(t),2)); x+=filt(n,[1800,11000],'band')*np.exp(-t/.011)[:,None]*1.5+filt(n,[500,3200],'band')*np.exp(-t/.045)[:,None]*.55
    lo=np.sin(2*np.pi*(52/size*t+2.6*(1-np.exp(-35*t))))*np.exp(-t/(.085*size)); return np.tanh(1.7*(x+st(lo)*2.1*sub))
def mechanical():
    h=ir(1.4,.3,150,6000,np.random.default_rng(591))
    # A burst is a compressed mechanical failure: a heavy core impact, then a
    # short cloud of fragments.  The modes are deliberately very short, so it
    # reads as mass instead of a bell-like note on small phone speakers.
    t=T(1.9); x=np.zeros((len(t),2)); rr=np.random.default_rng(918)
    add(x,clash(90,.82,.018,.95,.34),0,1.25)
    add(x,clash(91,1.15,.014,.75,.27),.026,.78)
    for i in range(20):
        at=.038+rr.uniform(0,.62)*(1-i/28)
        add(x,clash(300+i,rr.uniform(.68,1.42),rr.uniform(.007,.021),rr.uniform(.15,.55),rr.uniform(.11,.28)),at,rr.uniform(.10,.31))
    sub=np.sin(2*np.pi*(38*t+5*(1-np.exp(-42*t))))*np.exp(-t/.16)
    grit=filt(rr.standard_normal((len(t),2)),[260,2400],'band')*np.exp(-t/.23)[:,None]
    tail=filt(rr.standard_normal((len(t),2)),[900,6200],'band')*np.exp(-t/.52)[:,None]
    x+=st(sub)*2.3+grit*.65+tail*.12
    save('burst',np.tanh(.68*(x+fftconvolve(x*.10,h,axes=0)[:len(x)])),128,.68)
    # Ripcord: rapid ratchet teeth, a dry cable scrape, then the loaded release.
    t=T(.75); rr=np.random.default_rng(121); y=np.zeros((len(t),2)); at=.018
    while at<.305:
        d=.020+at*.020+rr.uniform(-.002,.002); n=int(.026*SR)
        tooth=filt(rr.standard_normal(n),[1200,7600],'band')*np.exp(-np.arange(n)/(SR*.006))
        add(y,st(tooth,rr.uniform(-.18,.18)),at,.16+at*1.5); at+=d
    cable=filt(rr.standard_normal((len(t),2)),[420,3600],'band')
    cable*=np.exp(-((t-.24)/.17)**2)[:,None]*(.18+.42*np.minimum(1,t/.27)[:,None])
    y+=cable
    add(y,clash(33,.96,.016,.92,.28),.315,1.08)
    add(y,clash(34,1.35,.011,.45,.20),.352,.40)
    save('rip',np.tanh(1.12*y),128,.74)
    # Periodic spectral noise is seamless by construction.  Broad bands and a
    # slow uneven rotor wobble give a physical whirr without a singable pitch.
    L=2*SR; f=np.fft.rfftfreq(L,1/SR); rr=np.random.default_rng(712)
    sp=(.70*np.exp(-((f-155)/105)**2)+.46*np.exp(-((f-520)/300)**2)+.22*np.exp(-((f-1750)/980)**2)+.06*np.exp(-((f-5200)/1900)**2))
    phase=np.exp(1j*rr.uniform(0,2*np.pi,len(f))); x=np.fft.irfft(sp*phase,L)
    t=T(2); wob=.76+.16*np.sin(2*np.pi*7*t+.5)+.08*np.sin(2*np.pi*13*t+2.1)+.035*np.sin(2*np.pi*31*t)
    x*=wob; save('spin',x,96,.8,True)
    # A small detent used by menus.  It has an edge and body, with no pure tone.
    t=T(.09); rr=np.random.default_rng(443); x=filt(rr.standard_normal(len(t)),[1300,7800],'band')*np.exp(-t/.006)
    x+=filt(rr.standard_normal(len(t)),[260,1500],'band')*np.exp(-t/.018)*.55
    save('tick',np.tanh(1.45*x),96,.6)
    # Two clamp jaws closing, followed by a low, tightly damped housing thud.
    t=T(.6); x=np.zeros((len(t),2)); rr=np.random.default_rng(551)
    add(x,clash(120,.84,.012,.8,.20),0,.82)
    add(x,clash(121,1.08,.010,.9,.22),.094,1.02)
    add(x,clash(122,1.38,.008,.35,.15),.137,.38)
    body=np.sin(2*np.pi*(67*t+2*(1-np.exp(-55*t))))*np.exp(-t/.09)
    x+=st(body)*.7+filt(rr.standard_normal((len(t),2)),[350,2600],'band')*np.exp(-t/.13)[:,None]*.18
    save('lock',np.tanh(x*.88),112,.62)
    # Short servo engagement for panels and the launcher.  The torque ramp is
    # deliberately noisy and brief, then it seats with a compact gear click.
    t=T(.38); rr=np.random.default_rng(662); x=np.zeros((len(t),2))
    motor=filt(rr.standard_normal((len(t),2)),[180,2100],'band')
    motor*=np.minimum(1,t/.045)[:,None]*np.exp(-t/.13)[:,None]
    x+=motor*.48
    for at in (.038,.072,.108,.145):
        n=int(.018*SR); gear=filt(rr.standard_normal(n),[1100,6500],'band')*np.exp(-np.arange(n)/(SR*.0045))
        add(x,st(gear,rr.uniform(-.22,.22)),at,.19)
    add(x,clash(166,1.28,.007,.42,.13),.185,.34)
    save('servo',np.tanh(1.4*x),96,.65)

def fx():
    t=T(3.2); n=R.standard_normal((len(t),2)); am=np.clip(filt(R.standard_normal(len(t)),7)*22+.6,0,2); x=filt(n,260,'low',2)*(np.exp(-t/.9)*am)[:,None]*3.2+filt(n,[700,5000],'band')*(np.exp(-t/.07))[:,None]*1.4; save('thunder',np.tanh(1.5*x),96)
    t=T(1.6); x=np.zeros((len(t),2)); [add(x,lead(m,.9 if i==3 else .13)*1.,i*.11,.5) for i,m in enumerate((64,71,76,83))]; add(x,crash()*.4,.33); save('win',x+fftconvolve(x,ir(1.5,.4),axes=0)[:len(x)]*.5,112,.8)
    t=T(1.2); x=np.zeros((len(t),2)); [add(x,lead(m,.5 if i else .2),i*.22,.5) for i,m in enumerate((55,50))]; save('lose',filt(x,1800),96,.7)
import sys
if len(sys.argv)<2: print('battle',battle(),'menu',menu())
mechanical()
if "--mechanical" not in sys.argv: fx()
