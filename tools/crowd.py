import sys;sys.argv=['x','none']
src=open('tools/audio.py').read().split("import sys\nif len(sys.argv)<2")[0];exec(src)
from numpy.fft import rfft,irfft
def voices(d,n,f0,f1,shape,seed):
    r=np.random.default_rng(seed);t=T(d);o=np.zeros((len(t),2))
    for i in range(n):
        a=r.uniform(0,d*.35);f=r.uniform(f0,f1);g=f*(1+.22*np.sin(np.clip((t-a)/d,0,1)*np.pi)+.01*np.sin(2*np.pi*r.uniform(4,7)*t+r.uniform(0,6)));ph=2*np.pi*np.cumsum(g)/SR
        x=sum(np.sin(k*ph)*np.exp(-((k*f-r.choice([700,1100]))/600)**2) for k in range(1,9))+.25*r.standard_normal(len(t))
        o+=st(x*np.clip((t-a)/.12,0,1)*np.exp(-np.clip(t-a-shape,0,9)/.45),r.uniform(-.9,.9))
    return o/n**.5
def claps(d,rate,seed):
    r=np.random.default_rng(seed);o=np.zeros((int(d*SR),2));c=filt(r.standard_normal(700),[900,4200],'band')*np.exp(-np.arange(700)/120)
    for _ in range(int(d*rate)): add(o,st(c,r.uniform(-.9,.9)),r.uniform(0,d),r.uniform(.2,1))
    return o
h=ir(1.6,.45,150,5200)
L=8.0;n=int(L*SR);f=np.fft.rfftfreq(n,1/SR);sp=np.exp(-((f-520)/330)**2)+.55*np.exp(-((f-1250)/520)**2)+.12*np.exp(-((f-2700)/900)**2);x=np.stack([irfft(sp*np.exp(1j*R.uniform(0,6.28,len(f))),n) for _ in range(2)],1);t=np.arange(n)/SR
x/=np.abs(x).max();x*=(.75+.25*np.sin(2*np.pi*t/L*2)+.15*np.sin(2*np.pi*t/L*5+1))[:,None]
v=np.zeros((n,2))
for i in range(16): add(v,voices(1.1,3,170,420,.4,200+i),R.uniform(0,L),.18)
x=x+v+claps(L,9,3)*.12;x=x+wrapconv(x,h)*.6;save('crowd',x,96,.8,True)
t=T(3.4);e=np.minimum(1,t/.18)*np.exp(-np.clip(t-1.3,0,9)/.75);nz=filt(R.standard_normal((len(t),2)),[380,2600],'band')*e[:,None];c=nz*1.1+voices(3.4,46,190,560,1.2,7)*e[:,None]*.9+claps(3.4,70,8)*np.minimum(1,t/.8)[:,None]*np.exp(-np.clip(t-2,0,9)/.6)[:,None]*.4;save('cheer',np.tanh(1.2*(c+fftconvolve(c,h,axes=0)[:len(c)]*.5)/np.abs(c).max()*1.4),112,.9)
t=T(1.5);e=np.minimum(1,t/.09)*np.exp(-np.clip(t-.35,0,9)/.32);c=filt(R.standard_normal((len(t),2)),[300,1500],'band')*e[:,None]+voices(1.5,26,150,330,.3,17)*e[:,None]*1.1;save('ooh',c+fftconvolve(c,h,axes=0)[:len(c)]*.5,96,.85)
t=T(1.0);x=np.zeros((len(t),2));[add(x,st(filt(R.standard_normal(int(.05*SR)),[2500,9000],'band')*np.exp(-T(.05)/.012)),q,R.uniform(.3,1)) for q in np.sort(R.uniform(0,.75,34))];x+=st(filt(R.standard_normal(len(t)),[1200,7000],'band')*np.exp(-t/.3))*.35;save('weld',x,96,.7)
t=T(.5);save('servo',st(filt(saw(1,t)*0+np.sin(2*np.pi*np.cumsum(180+260*np.sin(np.pi*t/.5))/SR)+.4*np.sin(4*np.pi*np.cumsum(180+260*np.sin(np.pi*t/.5))/SR),1600)*np.sin(np.pi*t/.5)),96,.45)
