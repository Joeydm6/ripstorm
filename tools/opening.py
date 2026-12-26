"""Run duels.py, opening_score.py and then this file from the project root."""
from pathlib import Path
from io import BytesIO
import math, subprocess
import cv2 as cv
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont

cv.setNumThreads(2)
out = Path('out/duels')
W,H = 720,1280
rng = np.random.default_rng(42)
art = {p.stem:cv.resize(cv.imread(str(p)),(W,H),interpolation=cv.INTER_AREA)
       for p in Path('tools/film').glob('*.webp')}
font = TTFont('public/fonts/display.woff2')
font.flavor = None
buf = BytesIO()
font.save(buf)

def label(text,size,color):
    f = ImageFont.truetype(BytesIO(buf.getvalue()),size)
    a = Image.new('RGBA',(1400,300))
    d = ImageDraw.Draw(a)
    d.text((700,150),text,font=f,anchor='mm',fill=color,stroke_width=8,stroke_fill='#061323')
    return cv.cvtColor(np.array(a.crop(a.getbbox())),cv.COLOR_RGBA2BGRA)

def layer(bg,fg,x,y,w):
    h = round(fg.shape[0]*w/fg.shape[1])
    l,t = int(x-w/2),int(y-h/2)
    a,b,c,d = max(0,l),max(0,t),min(bg.shape[1],l+w),min(bg.shape[0],t+h)
    if a>=c or b>=d:return
    img = cv.resize(fg,(w,h))[b-t:d-t,a-l:c-l]
    mask = cv.cvtColor(img[:,:,3],cv.COLOR_GRAY2BGR)
    bg[b:d,a:c] = cv.add(cv.multiply(img[:,:,:3],mask,scale=1/255),
                         cv.multiply(bg[b:d,a:c],255-mask,scale=1/255))

vs = label('VS',176,'#ffec35')
title = label('EIGHT FRIENDS',84,'white')
end = label('YOUR TURN',80,'#ffed32')
logo = cv.imread(str(out/'logo.png'),-1)[:179]
names = 'volt violet orange cobalt emerald copper teal crimson'.split()
colors = 'ffbd00 9039ff ff550a 2967ff 13d77c cd7432 00e8ed f71433'.split()
panels = []
y,x = np.mgrid[:800,:940]
for i,name in enumerate(names):
    color = np.array(list(bytes.fromhex(colors[i]))[::-1])
    radius = np.hypot((x-470)/580,(y-320)/550)
    bg = (np.maximum(.05,1.35-radius)[:,:,None]*color+[20,12,6]).clip(0,255).astype('uint8')
    bg[(x%11)**2+(y%11)**2<12] //= 2
    for _ in range(95):
        a = rng.uniform(-math.pi,math.pi)
        v = np.array([math.cos(a),math.sin(a)*.62])
        points = np.int32([[470,300]+v*r for r in [rng.uniform(200,460),900,900]])
        points[2,1] += rng.integers(2,42)
        cv.fillConvexPoly(bg,points,(24,13,9),cv.LINE_AA)
    layer(bg,cv.imread('public/img/'+name+'.webp',-1),470,401,776)
    panels.append(bg)

seam = np.int32([(i,700-i/6+rng.uniform(-6,6)) for i in range(-10,745,14)])
mask = np.zeros((H,W),np.uint8)
cv.fillPoly(mask,[np.vstack((seam,[[740,H],[-10,H]])).astype(np.int32)],255)
rain = rng.uniform(0,1,(460,3))
rays = rng.uniform(0,1,(220,4))

def weather(img,n):
    fx = np.zeros_like(img)
    for x,y,z in rain:
        a,b = int((x*W-n*(6+z*13))%780),int((y*H+n*(23+z*39))%1400)-100
        cv.line(fx,(a,b),(a-int(10+z*24),b+int(30+z*70)),(103,83,56),1,cv.LINE_AA)
    cv.add(img,fx,img)

def streaks(img,n,cx,cy,burst=False):
    fx = np.zeros_like(img)
    for a,s,r,l in rays:
        dist = (n**.76*(30+s*135)*r) if burst else 255+(s*670+n*(19+42*r))%650
        vx,vy = math.cos(a*math.tau),math.sin(a*math.tau)
        length = dist*(.04+l*.29)
        x,y = int(cx+vx*dist),int(cy+vy*dist)
        b = (int(x+vx*length),int(y+vy*length))
        cv.line(fx,(x,y),b,(88,213,255) if burst else (97,88,73),1+int(burst and r>.6),cv.LINE_AA)
    if burst:
        cv.circle(fx,(cx,cy),max(0,88-9*n),(255,255,255),-1)
        glow = cv.GaussianBlur(cv.resize(fx,(180,320)),(0,0),4)
        cv.addWeighted(fx,1,cv.resize(glow,(W,H)),2.6,0,fx)
    cv.add(img,fx,img)

def camera(name,z,cx=.5,cy=.5):
    return cv.warpAffine(art[name],np.float32([[z,0,(1-z)*W*cx],[0,z,(1-z)*H*cy]]),(W,H))

def flash(img,n):
    if 0<=n<4:cv.addWeighted(img,1,np.full_like(img,255),[.78,.32,.13,.04][n],0,img)

def duel(j,n):
    img = np.zeros((H,W,3),np.uint8)
    for k in (0,1):
        m = n-k*6
        if m<0:
            cv.copyTo(cv.convertScaleAbs(art['arena'],alpha=.56),mask,img)
            continue
        side = 1-2*k
        dx = int(side*(-155*math.exp(-m*.6)+m*1.6-46))
        mat = np.float32([[1,0,dx-110],[0,1,580*k+6]])
        panel = cv.warpAffine(panels[2*j+k],mat,(W,H),borderMode=cv.BORDER_REPLICATE)
        if k:cv.copyTo(panel,mask,img)
        else:img = panel
    streaks(img,n,360,640)
    if n>=6:
        for w,c in [(30,(13,8,4)),(9,(255,246,170)),(4,(255,255,255))]:
            cv.polylines(img,[seam],False,c,w,cv.LINE_AA)
        layer(img,vs,360,640,int(164+146*math.exp(-(n-6)*.6)))
        if n<15:streaks(img,n-6,360,640,True)
    flash(img,n)
    return img

grade = np.clip((np.arange(256)-60)*1.24+39,0,255).astype('uint8')
def frame(i):
    if i<36:
        img = camera('arena',1+i*.008+.21*(i/36)**6,.49,.42)
        weather(img,i)
        layer(img,title,360,868,round(545+i*1.6))
        flash(img,i-3)
    elif i<300 and (i-36)%72<48:
        j,n = divmod(i-36,72)
        img = duel(j,n)
    elif 300<=i<372:
        j,n = divmod(i-300,36)
        name = ('teal','red')[j]
        if n<15:img = camera(name,1.85-.027*n,.5,.09)
        else:img = camera(name,1+.63*((n-15)/21)**2,.43,.99)
        weather(img,n)
        streaks(img,n,330,940 if n>=15 else 260)
        flash(img,n)
    elif i<384:
        j,n = divmod(i-84,72) if i<300 else (3,i-372)
        img = cv.LUT(cv.imread(str(out/f'{j}-{n}.jpg')),grade)
        streaks(img,n,360,640)
        if n>=10:streaks(img,n-10,360,640,True)
        flash(img,n-10)
    elif i<420:
        n = i-384
        img = camera('impact',1+.56*math.exp(-n*.36)+.3*(n/36)**3,.45,.48)
        streaks(img,n+2,315,613,True)
        streaks(img,n,315,613)
        flash(img,n)
    else:
        n = i-420
        img = cv.convertScaleAbs(camera('arena',1.22-n*.003),alpha=.51)
        weather(img,n)
        layer(img,logo,360,566,int(656+460*math.exp(-n*.52)+n*.53))
        if n>=8:layer(img,end,360,742,int(318+63*math.exp(-(n-8)*.45)))
        flash(img,n)
        if n>51:img = cv.convertScaleAbs(img,alpha=(59-n)/8)
    return img

if __name__=='__main__':
    cmd = ['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','720x1280',
           '-r','30','-i','-','-i',str(out/'score.wav'),'-c:v','libx264','-threads','4',
           '-preset','fast','-crf','18','-maxrate','3250k','-bufsize','4M','-pix_fmt','yuv420p',
           '-af','volume=-5dB','-c:a','aac','-b:a','160k','-movflags','+faststart',str(out/'new.mp4')]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
        for i in range(480):
            proc.stdin.write(frame(i).tobytes())
    if proc.returncode:raise SystemExit(proc.returncode)
