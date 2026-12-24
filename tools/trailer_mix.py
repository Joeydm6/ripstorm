# Joins the filmed scenes and mixes music and effects on the logged moments.
import json,wave,subprocess,os,numpy as np
import sys;D=os.path.abspath('out/film')+'/';W='wav/';SR=44100
def rd(n):
    w=wave.open(W+n+'.wav');x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels())/32768;return np.repeat(x,2,1) if x.shape[1]==1 else x
SC=[('A',95),('B',95),('C',47),('D1',63),('D2',63),('D3',64),('E',95),('F',142)];N=sum(n for _,n in SC);L=int(N/30*SR);m=np.zeros((L,2));fx=np.zeros((L,2))
def add(b,x,t,g=1.,rate=1.,pan=0):
    if rate!=1: i=np.arange(0,len(x)-1,rate);x=np.stack([np.interp(i,np.arange(len(x)),x[:,c]) for c in(0,1)],1)
    i=int(t*SR);n=min(len(x),L-i)
    if n>0:b[i:i+n]+=x[:n]*g*np.array([1-max(0,pan),1+min(0,pan)])
bar=4*60/152;b=rd('battle');body=b[int(.2*SR):int((.2+32*bar)*SR)];s=int(19*bar*SR);song=np.concatenate([body[s:],body])[:L];m[:len(song)]=song
off={};t=0
for n,k in SC: off[n]=t/30;t+=k
duck=np.ones(L);tt=np.arange(L)/SR
def dip(t0,v,a,r):
    global duck;duck=np.minimum(duck,np.where(tt<t0,1,v+(1-v)*np.clip((tt-t0-a)/r,0,1)))
rng=np.random.default_rng(3);crowd=np.concatenate([rd('crowd')[int(.2*SR):int(8.2*SR)]]*4)[:L]
env=np.interp(tt,[0,off['B']-.1,off['B'],off['C'],off['C']+.3,off['E'],off['F'],N/30],[.35,.35,0,0,.5,.6,.45,.2])[:,None];fx+=crowd*env*.6
for n,_ in SC:
    for f,k,p,x in json.load(open(D+n+'.json')):
        T=off[n]+f/30;pan=float(np.clip(x/6,-.6,.6))
        if k=='thunder': add(fx,rd('thunder'),T,.95)
        elif k in('servo','lock','weld'): add(fx,rd(k),T,.9)
        elif k=='rip': add(fx,rd('rip'),T,1.3)
        elif k=='hit': add(fx,rd('big%d'%rng.integers(3)) if p>1.6 else rd('hit%d'%rng.integers(6)),T,min(1.15,.55+p*.22),rng.uniform(.92,1.08),pan)
        elif k in('discharge','surge'): add(fx,rd('thunder'),T,.6)
        elif k=='burst': add(fx,rd('burst'),T,1.5,.8);add(fx,rd('big0'),T,1.2,.6);add(fx,rd('cheer'),T+.15,1.1);dip(T-.03,.25,.7,.9)
        elif k=='final': add(fx,rd('big1'),T,1.4,.7);add(fx,rd('thunder'),T,.9);add(fx,rd('cheer'),T+.1,.7)
dip(off['A'],.55,2.2,1);m*=duck[:,None]*.62;x=np.tanh((m+fx*.62)*1.15);fade=np.interp(tt,[0,.05,N/30-1.1,N/30],[0,1,1,0])[:,None];x*=fade;x=x/np.abs(x).max()*.93
w=wave.open(D+'mix.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((x*32767).astype('<i2').tobytes());w.close()
for name,last in(('site','F'),('friends','F1')):
    open(D+'l.txt','w').write(''.join(f"file '{D}{n if n!='F' else last}.mp4'\n" for n,_ in SC))
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',D+'l.txt','-i',D+'mix.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',D+name+'.mp4'],check=True)
