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
def ir(d,dec,lo=250,hi=7000): t=T(d); n=R.standard_normal((len(t),2))*np.exp(-t/dec)[:,None]; n=filt(filt(n,hi),lo,'high'); return n/np.sqrt((n**2).sum(0))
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
def fx():
    h=ir(1.4,.3,150,6000)
    for i in range(6): x=clash(40+i,1+.05*i); y=np.concatenate([x,np.zeros((int(.25*SR),2))]); save(f'hit{i}',y+fftconvolve(y,h,axes=0)[:len(y)]*.16,96)
    for i in range(3):
        x=clash(70+i,1.35,.11,1.3,1.); y=np.concatenate([x,np.zeros((int(.7*SR),2))]); t=T(len(y)/SR)[:len(y)]; bo=np.sin(2*np.pi*(34*t+3.4*(1-np.exp(-14*t))))*np.exp(-t/.34); y=y+st(bo)*1.6; save(f'big{i}',np.tanh(1.4*(y+fftconvolve(y,h,axes=0)[:len(y)]*.4)),112)
    x=np.zeros((int(1.9*SR),2)); [add(x,clash(90+i,.8+.12*i,.09,.5,.5),.0 if i<2 else R.uniform(.05,.9)*1,.9 if i<2 else .45/(1+i*.12)) for i in range(11)]; t=T(1.9); x+=st(np.sin(2*np.pi*(30*t+4*(1-np.exp(-12*t))))*np.exp(-t/.5))*1.7; save('burst',np.tanh(1.5*(x+fftconvolve(x,h,axes=0)[:len(x)]*.4)),112)
    t=T(3.2); n=R.standard_normal((len(t),2)); am=np.clip(filt(R.standard_normal(len(t)),7)*22+.6,0,2); x=filt(n,260,'low',2)*(np.exp(-t/.9)*am)[:,None]*3.2+filt(n,[700,5000],'band')*(np.exp(-t/.07))[:,None]*1.4; save('thunder',np.tanh(1.5*x),96)
    t=T(.75); x=np.zeros(len(t)); at=0
    while at<.36: i=int(at*SR); c=filt(R.standard_normal(900),[1500,6500],'band')*np.exp(-np.arange(900)/130); x[i:i+900]+=c[:len(x)-i]*(.5+at*1.6); at+=.024-.05*at if at<.3 else .009
    w=filt(R.standard_normal(len(t)),[500,5200],'band')*np.exp(-((t-.42)/.12)**2)*1.5; y=st(x+w); q=clash(33,1.1,.05,1,.34)*.8; i=int(.4*SR); y[i:i+len(q)]+=q[:len(y)-i]; save('rip',np.tanh(1.5*y),96)
    L=2*SR; f=np.fft.rfftfreq(L,1/SR); sp=np.exp(-((f-210)/110)**2)+.35*np.exp(-((f-900)/420)**2)+.12*np.exp(-((f-3200)/1500)**2); x=np.fft.irfft(sp*np.exp(1j*R.uniform(0,6.28,len(f))),L); t=T(2); x*=1+.35*np.sin(2*np.pi*22*t); save('spin',x,96,.8,True)
    t=T(.09); save('tick',filt(R.standard_normal(len(t)),[1800,5200],'band')*np.exp(-t/.009)+np.sin(2*np.pi*180*t)*np.exp(-t/.02)*.7,96,.6)
    x=np.zeros((int(.6*SR),2)); add(x,clash(120,.9,.03,.7,.25),0,.7); add(x,clash(121,1.2,.05,1,.35),.11,1); save('lock',np.tanh(x*1.4),96,.8)
    t=T(1.6); x=np.zeros((len(t),2)); [add(x,lead(m,.9 if i==3 else .13)*1.,i*.11,.5) for i,m in enumerate((64,71,76,83))]; add(x,crash()*.4,.33); save('win',x+fftconvolve(x,ir(1.5,.4),axes=0)[:len(x)]*.5,112,.8)
    t=T(1.2); x=np.zeros((len(t),2)); [add(x,lead(m,.5 if i else .2),i*.22,.5) for i,m in enumerate((55,50))]; save('lose',filt(x,1800),96,.7)
import sys
if len(sys.argv)<2: print('battle',battle(),'menu',menu())
fx()
