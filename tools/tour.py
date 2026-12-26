import sys, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
import os;os.makedirs('out',exist_ok=True)
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
class TourServer(ThreadingHTTPServer):
    request_queue_size = 64  # all module preloads arrive together
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
srv=TourServer(('127.0.0.1', 0), partial(Handler, directory='public'))
threading.Thread(target=srv.serve_forever, daemon=True).start()
P={'width':390,'height':780};L={'width':780,'height':390}
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
    pg=b.new_page(viewport=P);pg.set_default_timeout(120000)
    pg.on('console',lambda m:print('LOG',m.text[:500]) if m.type=='error' else None);pg.on('pageerror',lambda e:print('ERR',str(e)[:500]))
    pg.add_init_script('window.__hold=1');pg.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',lambda r:r.fulfill(path='node_modules/three/'+r.request.url.split('0.170.0/')[1]))
    pg.on('requestfailed',lambda r:print('FAILED',r.url))
    pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html');pg.wait_for_function('window.__g');pg.evaluate('window.__skip=true')
    F=lambda n,d=.05:pg.evaluate(f'for(let i=0;i<{n};i++)__g.frame({d})')
    def S(n): pg.evaluate('__skip=false;__g.frame(.001);__skip=true');pg.wait_for_timeout(1400);pg.screenshot(path=f'out/{n}.png')
    pg.wait_for_function("document.querySelector('#lt')?.textContent==='Tap to start'");pg.click('#load');F(12);pg.wait_for_timeout(500);F(20);S('start')
    pg.click('#sx');F(40);S('start2');pg.click('#sgo');F(10);pg.wait_for_timeout(900);F(30);S('home')
    pg.click('#gShop');F(50);S('shop');pg.click('#slots button:nth-child(6)');pg.click('#cards button:nth-child(1)');F(40);pg.wait_for_timeout(5000);S('shop2');pg.set_viewport_size(L);pg.wait_for_timeout(700);F(40);S('shopL');pg.click('#shop .back');F(30);S('homeL');pg.set_viewport_size(P);F(5)
    pg.click('#gCpu');F(5);S('riv');pg.click('#rl button:nth-child(1)');F(60);S('brief');pg.click('#bgo');F(30);S('aim');pg.set_viewport_size(L);pg.wait_for_timeout(700);F(30);S('aimL')
    pg.evaluate('__g.launch({power:.9,straight:.95})');F(70);S('fight');pg.evaluate("()=>{let i=0;while(__g.mode==='fight'&&i++<1500)__g.frame(.05);if(__g.mode==='replay')for(let k=0;k<44;k++)__g.frame(.05)}");print('na ronde',pg.evaluate('__g.mode'));S('rep');pg.evaluate("()=>{let i=0;while(__g.mode==='replay'&&i++<400)__g.frame(.05);for(let k=0;k<30;k++)__g.frame(.05)}");pg.set_viewport_size(P);pg.wait_for_timeout(500);F(5);S('brief2')
    r=pg.evaluate('''()=>{const o=[];for(let m=0;m<3;m++){let n=0;while(n++<400&&__g.mode!=='end'){if(__g.mode==='brief'){window.__br=1;document.querySelector('#bgo').click()};if(__g.mode==='aim')__g.launch({power:.95,straight:.95});let i=0;while((__g.mode==='fight'||__g.mode==='replay')&&i++<2500)__g.frame(.05)}o.push(document.querySelector('#et').textContent+' '+document.querySelector('#es').textContent+' | '+document.querySelector('#rw').textContent);for(let i=0;i<160;i++)__g.frame(.05);if(__g.mode==='reveal')document.querySelector('#xOn').click();if(m<2)document.querySelector('#eRe').click();for(let i=0;i<60;i++)__g.frame(.05)}return o}''');print('\n'.join(r));pg.set_viewport_size(P);F(20);S('end')
    pg.click('#eHm');F(5);pg.click('#gBoard');F(3);S('board');pg.click('#board .back');pg.click('#gSet');F(3);S('set');print(pg.evaluate('JSON.stringify(__g.me)')[:400]);print('audio',pg.evaluate("import('./audio.js').then(m=>Object.keys(m.audio.buf).length)"));b.close()
finally:
  srv.shutdown()
  srv.server_close()
