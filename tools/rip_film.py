# Films the rip frame by frame (dt 1/30) in portrait and landscape, with a scripted pull.
#   python3 tools/rip_film.py [name] [pull ms] [crooked px] [port]
# Frames land in out/rip/<name>-<P|L>/, plus a contact sheet and an mp4 per orientation (needs ffmpeg).
import subprocess,time,sys,os,glob,shutil
from playwright.sync_api import sync_playwright
NAME=sys.argv[1] if len(sys.argv)>1 else 'rip'; MS=float(sys.argv[2]) if len(sys.argv)>2 else 140; CROOK=float(sys.argv[3]) if len(sys.argv)>3 else 0; PORT=int(sys.argv[4]) if len(sys.argv)>4 else 8151
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if not NAME or not all(c.isascii() and (c.isalnum() or c in '-_') for c in NAME):
    sys.exit('Use only ASCII letters, numbers, hyphens and underscores in the clip name.')
srv=subprocess.Popen(['python3','-m','http.server',str(PORT),'-d',os.path.join(ROOT,'public')],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
errs=[]
def film(b,vp,tag):
    captures=os.path.realpath(os.path.join(ROOT,'out','rip'))
    out=os.path.join(captures,f'{NAME}-{tag}')
    if os.path.commonpath([ROOT, os.path.realpath(out)]) != ROOT or os.path.dirname(os.path.realpath(out)) != captures:
        raise ValueError('Capture directory must stay inside out/rip.')
    if os.path.isdir(out): shutil.rmtree(out)
    os.makedirs(out)
    pg=b.new_page(viewport=vp);pg.set_default_timeout(180000)
    pg.on('console',lambda m:errs.append(m.text[:300]) if m.type=='error' else None);pg.on('pageerror',lambda e:errs.append(str(e)[:300]))
    pg.add_init_script("window.__hold=1;localStorage.setItem('ripstorm',JSON.stringify({started:true,set:{words:true,replay:true,music:0,sfx:0}}))")
    pg.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',lambda r:r.fulfill(path=os.path.join(ROOT,'node_modules','three',r.request.url.split('0.170.0/')[1])))
    pg.goto(f'http://localhost:{PORT}/index.html');pg.wait_for_function('window.__g');pg.evaluate('window.__skip=true')
    pg.wait_for_function("document.querySelector('#lt')?.textContent==='Tap to start'");pg.click('#load');pg.wait_for_timeout(500)
    F=lambda n,d=1/30:pg.evaluate(f'for(let i=0;i<{n};i++)__g.frame({d})')
    F(10);pg.evaluate('__g.start(0)');F(90)
    pg.evaluate("document.querySelector('#bgo').click()");F(40);pg.wait_for_timeout(1600)
    n=[0]
    def shot(dt=1/30):
        pg.evaluate(f'__skip=false;__g.frame({dt});__skip=true');pg.screenshot(path=os.path.join(out,'f%03d.png'%n[0]));n[0]+=1
    for _ in range(int(os.environ.get("PRE","6"))): shot()
    # scripted pull: synthetic pointer events with a controlled timeStamp, so power does not depend on how slow the test runs
    box=pg.evaluate("(()=>{const r=document.querySelector('#rip').getBoundingClientRect();return [r.left+r.width/2,r.top+40,r.height]})()")
    x0,y0,h=box;D=h-50;steps=max(2,round(MS/1000*30))
    ev=lambda typ,x,y,t: pg.evaluate(f"(()=>{{const e=new PointerEvent('{typ}',{{clientX:{x},clientY:{y},pointerId:1,bubbles:true,isPrimary:true,pointerType:'touch'}});Object.defineProperty(e,'timeStamp',{{value:{t}}});document.querySelector('#rip').dispatchEvent(e)}})()")
    T=100000;ev('pointerdown',x0,y0,T);shot()
    # hold briefly, then pull with an ease-in like a real yank
    for i in range(1,steps+1):
        k=i/steps;y=y0+D*(k*k*.6+k*.4);x=x0+CROOK*k*k
        ev('pointermove',x,y,T+MS*k);
        if pg.evaluate('__g.mode')!='aim': break
        shot()
    if pg.evaluate('__g.mode')=='aim': ev('pointerup',x,y,T+MS+16)
    for _ in range(int(os.environ.get("POST","100"))): shot()
    mode=pg.evaluate('__g.mode');pg.close()
    # contact sheet and mp4
    subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','30','-i',os.path.join(out,'f%03d.png'),'-vf','scale=trunc(iw/2)*2:trunc(ih/2)*2','-pix_fmt','yuv420p',os.path.join(ROOT,'out','rip',f'{NAME}-{tag}.mp4')])
    fr=sorted(glob.glob(os.path.join(out,'f*.png')));return out,len(fr),mode
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    for vp,tag in [({'width':390,'height':844},'P'),({'width':844,'height':390},'L')]:
        if len(sys.argv)>5 and sys.argv[5]!=tag: continue
        print(tag,*film(b,vp,tag))
    b.close()
finally: srv.terminate()
print('errors',errs[:10])
