import os;os.makedirs('out',exist_ok=True)
# Opens every gift code. Local by default; pass the live site to test the published files:
#   python3 tools/gift_test.py https://joeydm6.github.io/ripstorm/
import subprocess,time,json,sys
LIVE=sys.argv[1].rstrip('/')+'/' if len(sys.argv)>1 else None
BASE=LIVE or 'http://localhost:8135/public/'
from playwright.sync_api import sync_playwright
srv=None if LIVE else subprocess.Popen(['python3','-m','http.server','8135'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(0 if LIVE else 1);C=json.load(open('private/codes.json'))
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);k=0
    for k0,n in enumerate(C):
        shots=k0==0
        cx=b.new_context(viewport={'width':390,'height':780});pg=cx.new_page();pg.set_default_timeout(120000);pg.on('pageerror',lambda e:print('ERR',str(e)[:300]));pg.on('console',lambda m:print('LOG',m.text[:300]) if m.type=='error' else None)
        pg.add_init_script('window.__hold=1;window.__skip=true')
        if not LIVE: pg.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',lambda r:r.fulfill(path='node_modules/three/'+r.request.url.split('0.170.0/')[1]))
        pg.goto(BASE+'index.html#gift-'+C[n]);pg.wait_for_function("document.querySelector('#lt')?.textContent==='Tap to start'");pg.click('#load');pg.wait_for_timeout(500)
        F=lambda n,d=.05:pg.evaluate(f'for(let i=0;i<{n};i++)__g.frame({d})')
        def S():
            global k
            pg.evaluate('__skip=false;__g.frame(.001);__skip=true');pg.wait_for_timeout(1300);pg.screenshot(path=f'out/gift{k}.png');k+=1
        F(30);
        if shots:S()
        pg.click('#gopen');F(30)
        if shots:S()
        for _ in range(3): pg.click('#crate');F(6)
        F(6)
        if shots:S()
        F(6);pg.wait_for_timeout(1700);F(40);S()
        if shots: pg.click('#sx');F(40);S();pg.click('#sp');F(20)
        pg.click('#sgo');pg.wait_for_timeout(900);F(40)
        if shots:S()
        print(n,pg.evaluate('[__g.me.name,__g.me.top,__g.mode,!!__g.me.gift].join(" ")'));pg.reload();pg.wait_for_function("document.querySelector('#lt')?.textContent==='Tap to start'");pg.click('#load');pg.wait_for_timeout(300);print(' na herladen:',pg.evaluate('__g.mode'));cx.close()
    b.close()
finally:
  if srv: srv.terminate()
import glob
from PIL import Image
f=sorted(glob.glob('out/gift?.png'))[:k];S=Image.new('RGB',(395*len(f),780),'white');[S.paste(Image.open(x).convert('RGB'),(i*395,0)) for i,x in enumerate(f)];S.save('out/gift.jpg')
