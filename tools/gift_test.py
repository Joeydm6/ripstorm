import os;os.makedirs('out',exist_ok=True)
# Opens every gift code. Local by default; pass the live site to test the published files:
#   python3 tools/gift_test.py https://joeydm6.github.io/ripstorm/
import subprocess,time,json,sys
from contextlib import ExitStack
LIVE=sys.argv[1].rstrip('/')+'/' if len(sys.argv)>1 else None
BASE=LIVE or 'http://localhost:8135/public/'
from playwright.sync_api import sync_playwright
srv=None if LIVE else subprocess.Popen(['python3','-m','http.server','8135'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(0 if LIVE else 1);C=json.load(open('private/codes.json'))
try:
  with sync_playwright() as p, ExitStack() as cleanup:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);k=0
    cleanup.callback(b.close)
    for k0,n in enumerate(C):
        shots=k0==0
        cx=b.new_context(viewport={'width':390,'height':780},service_workers='block');pg=cx.new_page();pg.set_default_timeout(120000)
        # Inspect the published cards without signing into or writing to real players' accounts.
        def preview(route):
            req=route.request
            if req.method=='GET' and req.url.startswith(BASE): return route.continue_()
            path=req.url.split('/')[-1]
            if path=='gift': return route.fulfill(json=dict(token='preview',name=n,created=True),headers={'access-control-allow-origin':'*'})
            if path=='save': return route.fulfill(json=dict(data=None),headers={'access-control-allow-origin':'*'})
            route.abort()
        cx.route('**/*',preview)
        pg.add_init_script('window.__hold=1;window.__skip=true')
        if not LIVE: pg.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',lambda r:r.fulfill(path='node_modules/three/'+r.request.url.split('0.170.0/')[1]))
        pg.goto(BASE+'invite.html#gift-'+C[n]);pg.wait_for_function("document.querySelector('#lt')?.textContent==='Tap to start'");pg.click('#load');pg.wait_for_timeout(500)
        F=lambda n,d=.05:pg.evaluate(f'for(let i=0;i<{n};i++)__g.frame({d})')
        def S():
            global k
            pg.evaluate('__skip=false;__g.frame(.001);__skip=true');pg.wait_for_timeout(1300);pg.screenshot(path=f'out/gift{k}.png');k+=1
        F(30);
        if shots:S()
        pg.click('#gopen');pg.wait_for_selector('#crate.on');F(30)
        if shots:S()
        for _ in range(3): pg.click('#crate');F(6)
        F(6)
        if shots:S()
        F(6);pg.wait_for_timeout(1700);F(40);S()
        if shots: pg.click('#sx');F(40);S();pg.click('#sp');F(20)
        pg.click('#sgo');pg.wait_for_timeout(900);F(40)
        if shots:S()
        assert pg.evaluate('__g.me.account')==n and C[n] not in pg.url and C[n] not in pg.evaluate('JSON.stringify(localStorage)')
        assert pg.evaluate('__g.me.name')==n and pg.evaluate("!!__g.me.gift && __g.mode==='home'")
        pg.reload();pg.wait_for_function("document.querySelector('#lt')?.textContent==='Tap to start'");pg.click('#load');pg.wait_for_timeout(300)
        assert pg.evaluate('__g.mode')=='home'
        print('Card',k0+1,'and reload passed');cx.close()
finally:
  if srv: srv.terminate();srv.wait()
import glob
from PIL import Image
f=sorted(glob.glob('out/gift?.png'))[:k];S=Image.new('RGB',(395*len(f),780),'white');[S.paste(Image.open(x).convert('RGB'),(i*395,0)) for i,x in enumerate(f)];S.save('out/gift.jpg')
