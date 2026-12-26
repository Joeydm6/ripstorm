"""Film four duels using the game's own rigs, simulation and camera hook."""
from pathlib import Path
import base64, threading, sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from playwright.sync_api import sync_playwright

JS = r"""
async () => {
 const g=__g, S=g.S;
 const builds = [
  ['ffd400','AABABA'],['8a3dff','BBBBVB'],['ff6a13','BABVAB'],['2440a8','VVVVVV'],
  ['0fae5b','UBVUUU'],['a5642a','VVAVVB'],['12c8e0','UBBABU'],['e01c2c','AAAAAA']
 ].map(([fin,k])=>({...Object.fromEntries(S.SLOTS.map((s,i)=>[s,({A:'aanval',V:'verdediging',B:'balans',U:'uithouding'})[k[i]]])),fin:'#'+fin}));
 const cv=document.createElement('canvas');cv.width=720;cv.height=1280;
 const x=cv.getContext('2d'), logo=new Image();logo.src='logo.svg';await logo.decode();
 x.drawImage(logo,0,0,720,179);
 window.snapLogo=cv.toDataURL();
 let F,hit,n,shot,angle,focus;
 window.choose=j=>{
   shot=j;
   const pair=builds.slice(j*2,j*2+2);
   const entries=pair.map((type,i)=>({type,tune:S.NEUTRAL,launch:{power:i?.91:1,straight:.97,pos:0,tilt:.35}}));
   let best=-1,seed;
   for(let sd=9;sd<80;sd++){
     const trial=S.runFight(entries,sd);
     for(const e of trial.events)if(e.k==='hit' && e.t>.7){
       const end=trial.t-e.t;
       const score=(e.p||0)-.12*Math.hypot(e.x,e.z)+(j===3&&trial.cause==='burst'&&end<.02?100:0);
       if(score>best){best=score;hit=e.t;seed=sd}
     }
     if(best>100)break;
   }
   F=S.createFight(entries,seed);
   g.setHall(false);g.setRigs(...pair);g.mode='home';
   while(F.t<hit-.26&&!F.over)S.step(F);
   const [a,b]=F.tops;
   angle=Math.atan2(a.z-b.z,a.x-b.x)+Math.PI/2;
   n=-1;focus=null;
   return [seed,hit,best]
 };
 window.__cam=(p,t,dt)=>{
    const [a,b]=F.tops;
    for(const s of F.tops){s.T=F.t;g.rigs[s.i].fight(s,dt,F.t)}
    const mid=[(a.x+b.x)/2,(a.z+b.z)/2];
    focus=focus?mid.map((v,k)=>focus[k]*.22+v*.78):mid;
    const r=Math.hypot(a.x-b.x,a.z-b.z), az=angle+(n-10)*[.027,-.036,.02,-.023][shot];
    const elev=[.26,.89,.41,.19][shot]+(n-10)*.004;
    const d=5.1+r*1.52+(shot===3&&n>13?(n-13)*.075:0);
    t.set(focus[0],.48+.034*Math.hypot(...focus),focus[1]);
    p.set(t.x+d*Math.cos(az)*Math.cos(elev),t.y+d*Math.sin(elev),t.z+d*Math.sin(az)*Math.cos(elev))
 };
 window.take=i=>{
    n=i;const ticks=i<7?4:i<13?1:shot===3?1:3;
    for(let k=0;k<ticks&&!F.over;k++)S.step(F);
    __skip=false;g.frame(ticks/120);__skip=true;
    x.drawImage(g.canvas,0,0,720,1280);
    return cv.toDataURL('image/jpeg',.965).split(',')[1]
 }
}
"""
class Server(ThreadingHTTPServer):
    request_queue_size=64
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

dest=Path('out/duels')
dest.mkdir(parents=True,exist_ok=True)
with Server(('127.0.0.1',0),partial(Handler,directory='public')) as srv:
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            try:
                pg=b.new_page(viewport={'width':540,'height':960})
                pg.set_default_timeout(240000)
                pg.add_init_script('window.__hold=1;window.__skip=true')
                pg.goto(f'http://127.0.0.1:{srv.server_port}/')
                pg.wait_for_function('window.__g')
                pg.evaluate(JS)
                (dest/'logo.png').write_bytes(base64.b64decode(pg.evaluate('snapLogo.split(",")[1]')))
                for j in (list(map(int,sys.argv[1:])) or [3,0,1,2]):
                    print(j,pg.evaluate('choose',j),flush=True)
                    for i in range(12 if j==3 else 24):
                        (dest/f'{j}-{i}.jpg').write_bytes(base64.b64decode(pg.evaluate('take',i)))
            finally: b.close()
    finally: srv.shutdown()
