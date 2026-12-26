"""Original 150 bpm score and collision cues for the 16 second opening."""
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io.wavfile import write
import subprocess

SR=44100
rng=np.random.default_rng(814)
tau=2*np.pi
def seconds(d): return np.arange(round(d*SR))/SR
def filtered(x,f,kind='low'): return sosfilt(butter(2,f,kind,fs=SR,output='sos'),x,axis=0)
def sound(name):
    raw=subprocess.check_output(['ffmpeg','-loglevel','error','-i','public/audio/'+name+'.mp3','-f','f32le','-ac','2','-ar',str(SR),'-'])
    return np.frombuffer(raw,'<f').reshape(-1,2)
def score(dest):
    t=seconds(16);mix=np.zeros((len(t),2));bus=mix.copy()
    def add(at,clip,vol,pan=0,wet=False):
        if clip.ndim==1: clip=clip[:,None]
        i=round(at*SR); n=min(len(clip),len(t)-i)
        if n>0: (bus if wet else mix)[i:i+n]+=clip[:n]*vol*np.sqrt([1-pan,1+pan])
    def drum(at,root=54,g=.8):
        x=seconds(.65)
        wave=np.sin(tau*(root*x+2.6*(1-np.exp(-65*x))+4*(1-np.exp(-10*x))))
        add(at,np.tanh(2*wave)*np.exp(-8*x)+rng.normal(size=len(x))*.32*np.exp(-150*x),g)
    def rush(at,d,pan):
        x=seconds(d);y=filtered(rng.normal(size=len(x)),[320,5800],'band')
        add(at,y*(x/d)**2*.36,1,pan,True)
    def brass(at,n,d,g):
        x=seconds(d);root=55*2**(n/12)
        for side in (-1,1):
            tone=np.zeros(len(x))
            for ratio in [1,1.5,2,3.008]:
                phase=root*ratio*(x*(1+side*.002)+.002*np.exp(-36*x))
                tone+=((phase%1)*2-1)
            env=np.minimum(1,x*110)*np.minimum(1,(d-x)*18)
            add(at,filtered(np.tanh(tone*1.6),1450)*env*(.35+.65*np.exp(-x*8)),g,side*.75,True)
        add(at,np.sin(tau*root*x)*env,g*1.4)
    # A distant wall of people and a low metallic swell before the downbeat.
    crowd=np.tile(sound('crowd'),(4,1))[:len(t)]
    add(0,crowd*np.interp(t,[0,1.2,9.6,11.9,13,14,16],[.09,.32,.18,.04,.65,.38,.16])[:,None],1)
    add(0,sound('thunder'),.64);drum(0,42);brass(0,-2,1.12,.28)
    sn=seconds(.38)
    clap=filtered(rng.normal(size=len(sn)),[900,10400],'band')*np.exp(-sn*14)+np.sin(tau*188*sn)*np.exp(-sn*21)
    # Three six-beat matchups followed by a double-time launch build.
    for j,key in enumerate([0,-2,3,5]):
        a=1.2+j*2.4
        for offset,n,d in [(0,0,.27),(.3,0,.095),(.6,12,.14),(.8,7,.35),(1.2,0,.17),(1.5,10,.095),(1.6,0,.61)]:
            if a+offset>=10:break
            brass(a+offset,key+n,d,.205)
        for k in (0,3,6,10,12,16,19,22):
            if a+k*.1<10: drum(a+k*.1,g=.63 if k%4==0 else .44)
        for k in (4,12,20):
            if a+k*.1<10:add(a+k*.1,clap,.36,-.12,True)
        for k in range(12):
            if a+.2*k<10:add(a+.2*k,filtered(rng.normal(size=len(sn)),7200,'high')*np.exp(-sn*48),.082,(-1)**k*.45)
        for k in range(2):
            rush(a-.22+k*.2,.22,(-1)**k*.6)
            add(a+k*.2,sound('lock'),.56,(-1)**k*.52)
        if j<3:
            add(a+1.53,sound('rip'),.43)
            add(a+1.93,sound('big'+str(j)),.95,wet=True)
            add(a+1.96,sound('hit'+str(j)),.56)
    for k in range(12):
        at=10+k*.15
        drum(at,64+4*k,.36+.025*k)
        if k%2==0:add(at,clap,.21,wet=True)
    for at,pitch,pan in [(10,5,-.4),(11.2,7,.4)]:
        brass(at,pitch,.51,.245);add(at,sound('launch0'),.43,pan)
        rush(at+.32,.37,pan);add(at+.58,sound('rip'),.63,pan)
    rush(11.25,.78,.1)
    add(12.32,sound('spin'),.42)
    drum(12.4,49);brass(12.4,-2,.29,.26)
    add(12.73,sound('burst'),1.05);add(12.74,sound('big2'),.95,wet=True)
    drum(12.75,43);add(12.96,sound('cheer'),.54)
    rush(13.45,.54,0)
    drum(14,48,1);brass(14,0,1.3,.28);brass(14,12,.76,.12)
    add(14,sound('big0'),.91);add(14,sound('thunder'),.52)
    # Short stereo reflections, then leave room for the menu.
    x=seconds(.94)
    for i in [0,1]:
        ir=filtered(rng.normal(size=len(x)),[240,5400],'band')*np.exp(-5*x)
        ir[:850]=0
        mix[:,i]+=bus[:,i]+.36*fftconvolve(bus[:,i],ir/np.linalg.norm(ir))[:len(t)]
    mix=filtered(mix,31,'high')
    mix=np.tanh(mix*1.32)*np.interp(t,[0,.004,15.28,15.98],[0,1,1,0])[:,None]
    write(dest,SR,(mix*29200).astype('<i2'))
if __name__=='__main__':score(Path('out/duels/score.wav'))
