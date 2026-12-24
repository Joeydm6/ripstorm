# Films the trailer out of the game itself, frame by frame. Usage: trailer.py <scene> [stills]
import subprocess,time,sys,json,base64,os
from playwright.sync_api import sync_playwright
SC=sys.argv[1];ST=[int(x) for x in sys.argv[2].split(',')] if len(sys.argv)>2 else None;OUT=os.environ.get('OUT','/home/claude/tol/film');os.makedirs(OUT,exist_ok=True);PORT=str(8140+['A','B','C','D1','D2','D3','E','F'].index(SC))
NAMES=json.loads(os.environ.get('NAMES','[]'))
W,H=720,1280;LEN=dict(A=95,B=95,C=47,D1=63,D2=63,D3=64,E=95,F=142)[SC]
JS=r'''
window.__skip=true;const g=__g,W=720,H=1280,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');window.ev=[];let f=-1;
const logo=new Image();logo.src='logo.svg';window.lg=logo.decode();
const b=(fin,...p)=>Object.assign(Object.fromEntries(['kern','slagring','frame','schijf','hoogtestuk','punt'].map((s,i)=>[s,p[i]])),{fin}),A='aanval',V='verdediging',U='uithouding',B='balans';
const YEL=b('#ffd400',A,A,A,A,A,A),RED=b('#e01c2c',A,A,A,A,B,A),BLU=b('#2440a8',V,V,V,V,V,V),VIO=b('#8a3dff',B,B,B,B,V,B),CYA=b('#12c8e0',U,U,U,U,U,U),ORA=b('#ff6a13',B,B,B,V,A,B);
const ease=t=>1-(1-Math.min(1,Math.max(0,t)))**3,mix=(a,b,t)=>a+(b-a)*t;let seed=1;crypto.getRandomValues=a=>{a[0]=seed;return a};let rs=7;Math.random=()=>{rs=(rs*16807)%2147483647;return rs/2147483647};
document.querySelectorAll('.scr').forEach(e=>e.style.display='none');
function text(t,tag,age,y=.79){if(age<0)return;const s=age<4?mix(2.1,1,ease(age/4)):1,al=Math.min(1,age/3);x.save();x.globalAlpha=al;x.translate(W/2,H*y);x.transform(1,0,-.2,1,0,0);x.scale(s,s);x.textAlign='center';x.textBaseline='middle';let p=150;do x.font=`900 ${p}px Disp`;while(x.measureText(t).width>W*.86&&(p-=4));x.lineJoin='round';x.lineWidth=26;x.strokeStyle='#0a2529';x.strokeText(t,0,0);x.fillStyle='#eef8f5';x.fillText(t,0,0);if(tag){x.font='700 30px Txt';const w=x.measureText(tag).width+44;x.fillStyle='#f5e90a';x.fillRect(-w/2,p*.52,w,50);x.fillStyle='#15302c';x.fillText(tag,0,p*.52+27)}x.restore()}
const evs=()=>{const F=g.F;if(!F)return;while(evs.i<F.events.length){const e=F.events[evs.i++];if(['hit','burst','ringout','surge','discharge','shock'].includes(e.k))ev.push([f,e.k,+(e.p||1).toFixed(2),e.x])}};evs.i=0;
function fight(a,bb,sd,skip,l={}){seed=sd;g.start(l.foe??1);Object.assign(g.me,{build:a,top:'x'});g.setHall(false);g.S;g.setRigs(a,bb);const R=g.P.RIVALS[l.foe??1];R.build=bb;g.mode='aim';g.frame(.03);g.launch({power:.95,straight:.95});for(let i=0;i<skip;i++)g.frame(1/30);evs.i=g.F.events.length;document.querySelectorAll('.scr').forEach(e=>e.style.display='none')}
// look ahead in the simulation for the two busiest seconds
function best(a,bb,foe,from,min){let o=[0,0,0];const P=g.P,Q=g.S;for(let sd=from;sd<from+70;sd++){const F=Q.createFight([{type:a,tune:Q.NEUTRAL,launch:{power:.95,straight:.95,pos:0,tilt:.35}},{type:bb,tune:Q.NEUTRAL,launch:Q.cpuLaunch(Q.mulberry(sd^77),P.RIVALS[foe].skill)}],sd);let n=0;while(!F.over&&n++<120*14)Q.step(F);const h=F.events.filter(e=>e.k==='hit'&&e.t>min);for(const e of h){if(F.t-e.t<2.4)break;const q=h.filter(z=>z.t>=e.t&&z.t<e.t+1.75).reduce((s,z)=>s+.6+Math.min(z.p,2.5)*.4,0);if(q>o[0])o=[q,sd,Math.max(0,Math.round((e.t-.22)*30))]}}return o}
const mid=()=>{const t=g.rigs.map(r=>r.g.position);return[(t[0].x+t[1].x)/2,(t[0].z+t[1].z)/2,Math.hypot(t[0].x-t[1].x,t[0].z-t[1].z)]};let sm=null;
const S={
A:{init(){g.setHall(false);g.setRigs(YEL);g.mode='home';for(let i=0;i<20;i++)g.frame(.05);g.rigs[0].g.visible=false;window.__cam=(p,t)=>{const k=f/95,a=2.3+k*.75,r=mix(12.8,9.6,ease(k));p.set(Math.cos(a)*r,mix(8.2,2.0,ease(k*.95)),Math.sin(a)*r);t.set(0,mix(1.2,2.2,k),0)}},step(){g.rigs[0].g.visible=false;if([14,50,78].includes(f)){const r=g.dress&&f===14?[8,4]:f===50?[-9,-6]:[2,-11];g.strike([r[0]*1.1,17,r[1]*1.1],[r[0],3.4,r[1]],.16);g.flash=1;g.dress.cheer(1);ev.push([f,'thunder',1,0])}},draw(){text('THE STORM IS IN','Platform 7, open sea',f-26)}},
B:{init(){g.setHall(true);g.setSel('slagring');g.stage(YEL,false);g.mode='shop';g.setView('whole');for(let i=0;i<40;i++)g.frame(.05);window.__cam=(p,t)=>{const k=f/95,a=-.55+k*1.0,r=mix(9.4,6.6,ease(k*1.1));p.set(Math.sin(a)*r,mix(2.9,1.0,k),Math.cos(a)*r);t.set(0,mix(.55,-.25,ease(k*1.2)),0)}},step(){if(f===44){g.setView('join');g.hall.work();ev.push([f,'servo',1,0])}if(f===56){ev.push([f,'lock',1,0]);ev.push([f+2,'weld',1,0])}if(f>=56&&f<80&&f%4===0)g.hall.spark.intensity=110},draw(){text('BUILD IT','24 parts, 4096 tops',f-10)}},
C:{init(){g.setHall(false);g.setRigs(YEL,BLU);g.mode='aim';for(let i=0;i<20;i++)g.frame(.05);window.__cam=(p,t)=>{const k=f/47;p.set(mix(4.6,3.4,k),mix(2.7,2.1,k),mix(9.0,8.0,k));t.set(0,1.0,2.9)}},step(){const k=f/47;g.pull=k<.55?.12*Math.sin(k*20)**2:ease((k-.55)/.28);if(f===24)ev.push([f,'rip',1,0]);if(f===40){seed=5;g.launch({power:1,straight:1})}},draw(){text('PULL','',f-6)}},
D1:{init(){{const o=best(RED,CYA,1,1,.6);fight(RED,CYA,o[1],o[2])}window.__cam=cam(5.6,1.5,.2)},step:evs},D2:{init(){{const o=best(ORA,BLU,1,100,.6);fight(ORA,BLU,o[1],o[2])}window.__cam=cam(4.9,.95,2.4)},step:evs},D3:{init(){{const o=best(VIO,YEL,1,200,.6);fight(VIO,YEL,o[1],o[2])}window.__cam=cam(6.8,4.2,4.1)},step:evs},
E:{init(){let s=100,ok=false;while(!ok&&s++<160){fight(YEL,VIO,s,0);let i=0;while(!g.F.over&&i++<900)g.frame(1/30);ok=g.F.cause==='burst'&&g.F.winner===0&&g.F.t>4}window.sd=s;let i=0;while(g.mode!=='replay'&&i++<200)g.frame(1/30);const T0=g.rep.T0;evs.i=g.F.events.length;let q=0;while(g.rep.t<T0-.42&&q++<90)g.frame(1/30)},step(){const r=g.rep;if(r&&!this.d&&r.t>=r.T0){this.d=f;ev.push([f,'burst',1,0])}if(r&&r.t>r.end-.05)r.end=r.t+1},draw(){text('BREAK THEM','',f-(this.d??999)-9)}},
F:{init(){g.setHall(false);g.setRigs(YEL);g.mode='home';for(let i=0;i<20;i++)g.frame(.05);window.__cam=(p,t)=>{const a=1.2+f/142*.55,r=mix(6.8,8.6,f/142);p.set(Math.cos(a)*r,1.9,Math.sin(a)*r);t.set(0,1.05,0)}},step(){if(f===2){g.flash=1;g.dress.cheer(1.2);ev.push([f,'final',1,0])}},draw(n){const k=ease(f/9),q=x.createLinearGradient(0,0,0,H);q.addColorStop(0,'rgba(10,37,41,.35)');q.addColorStop(.45,'rgba(10,37,41,.1)');q.addColorStop(1,'rgba(10,37,41,.94)');x.fillStyle=q;x.fillRect(0,0,W,H);const w=W*.93*mix(1.7,1,k),h=w*logo.naturalHeight/logo.naturalWidth;x.globalAlpha=Math.min(1,f/4);x.drawImage(logo,(W-w)/2,H*.2-h/2,w,h);x.globalAlpha=1;
 if(f>26){text('MERRY CHRISTMAS','',f-26,n.length?.655:.76)}if(n.length&&f>40){x.textAlign='center';x.textBaseline='middle';n.forEach((s,i)=>{const a=ease((f-40-i*3)/8);x.globalAlpha=a;x.font='900 58px Disp';x.fillStyle='#f5e90a';x.fillText(s,W*(i%2?.7:.3),H*(.735+(i>>1)*.05)+(1-a)*24)});x.globalAlpha=1}if(f>62){x.globalAlpha=ease((f-62)/10);x.font='700 32px Txt';x.fillStyle='#eef8f5';x.textAlign='center';x.fillText(n.length?'Your top is waiting. From Joey':'Your top is waiting',W/2,H*(n.length?.955:.86));x.globalAlpha=1}}}};
function cam(r,y,a0){return(p,t,dt)=>{const m=mid();sm??=m;sm=sm.map((v,i)=>v+(m[i]-v)*.16);const a=a0+f*.011,d=r+sm[2]*.75;p.set(sm[0]*.5+Math.cos(a)*d,y+.5+d*.1,sm[1]*.5+Math.sin(a)*d);t.set(sm[0]*.85,.35,sm[1]*.85)}}
const s=S[SCENE];window.init=()=>{s.init();return 1};window.shot=(i,draw,names)=>{f=i;s.step&&s.step();__skip=!draw;__g.frame(1/30);__skip=true;if(!draw)return null;const src=__g.canvas;const go=n=>{x.drawImage(src,0,0,W,H);s.draw&&s.draw(n);return cv.toDataURL('image/jpeg',.93).split(',')[1]};return names.map(go)};
'''
srv=subprocess.Popen(['python3','-m','http.server',PORT,'-d','public'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);pg=b.new_page(viewport={'width':W,'height':H});pg.set_default_timeout(280000);pg.on('pageerror',lambda e:print('ERR',str(e)[:400]))
    pg.add_init_script("window.__hold=1;window.__skip=true;localStorage.setItem('ripstorm',JSON.stringify({started:true,set:{gfx:'high',music:0,sfx:0}}))");pg.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',lambda r:r.fulfill(path='node_modules/three/'+r.request.url.split('0.170.0/')[1]))
    pg.goto(f'http://localhost:{PORT}/index.html');pg.wait_for_function("document.querySelector('#lt')?.textContent==='Tap to start'");pg.evaluate("document.querySelector('#load').style.display='none'");pg.evaluate('(()=>{const SCENE='+json.dumps(SC)+';'+JS+'})()');pg.evaluate('lg');pg.evaluate('init()')
    V=[[]]+([NAMES] if SC=='F' and NAMES else []);enc=None
    if not ST: enc=[subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','medium','-crf','18','-pix_fmt','yuv420p','-color_range','tv','-vf','scale=out_range=tv',f'{OUT}/{SC}{i or ""}.tmp.mp4'],stdin=subprocess.PIPE) for i in range(len(V))]
    t=time.time()
    for i in range(LEN):
        r=pg.evaluate('([i,d,n])=>shot(i,d,n)',[i,(not ST) or i in ST,V])
        if r:
            for k,d in enumerate(r):
                d=base64.b64decode(d)
                if ST: open(f'{OUT}/still_{SC}{k or ""}_{i}.jpg','wb').write(d)
                else: enc[k].stdin.write(d)
    if enc:
        for i,e in enumerate(enc): e.stdin.close();assert e.wait()==0;os.replace(f'{OUT}/{SC}{i or ""}.tmp.mp4',f'{OUT}/{SC}{i or ""}.mp4')
    json.dump(pg.evaluate('ev'),open(f'{OUT}/{SC}.json','w'));print(SC,LEN,'beelden',round(time.time()-t),'s');b.close()
finally: srv.terminate()
