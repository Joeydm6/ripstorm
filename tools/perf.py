from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory='public')) as srv, sync_playwright() as p:
    Thread(target=srv.serve_forever,daemon=True).start()
    try:
        b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);pg=b.new_page(viewport={'width':390,'height':780});pg.set_default_timeout(120000)
        pg.on('pageerror',lambda e:print('ERR',str(e)[:300]));pg.add_init_script("""window.__hold=1;window.__c=[0,0,0,0];for(const P of [WebGL2RenderingContext.prototype]){for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const o=P[n];P[n]=function(...a){__c[0]++;__c[1]+=(n.startsWith('drawE')?a[1]:a[2])/3*(n.endsWith('Instanced')?(n[4]==='E'?a[4]:a[3]):1);return o.apply(this,a)}}const l=P.linkProgram;P.linkProgram=function(...a){__c[2]++;return l.apply(this,a)};const t=P.texImage2D;P.texImage2D=function(...a){__c[3]++;return t.apply(this,a)}}""")
        pg.goto(f'http://127.0.0.1:{srv.server_port}/');pg.wait_for_function('window.__g')
        def m(n):
            r=pg.evaluate("()=>{__c.fill(0);const t=performance.now();__skip=false;__g.frame(.016);const a=[...__c];__c.fill(0);__g.frame(.016);const b=[...__c];__skip=true;return [a,b]}");print(n,'eerste beeld: calls %d tris %dk programma %d texturen %d'%(r[0][0],r[0][1]/1000,r[0][2],r[0][3]),'| daarna: calls %d tris %dk'%(r[1][0],r[1][1]/1000))
        pg.evaluate('window.__skip=true');F=lambda n:pg.evaluate(f'for(let i=0;i<{n};i++)__g.frame(.05)')
        m('titel');pg.wait_for_function("document.querySelector('#lt')?.textContent==='Tap to start'");pg.click('#load');F(5);m('tolkeuze');pg.click('#sgo');pg.wait_for_timeout(900);F(5);m('menu');t=pg.evaluate("()=>{const t=performance.now();__g.shop();return performance.now()-t}");F(5);m('werkplaats');print('werkplaats openen ms',round(t));t=pg.evaluate("()=>{const t=performance.now();document.querySelector('#cards button:nth-child(4)').click();return performance.now()-t}");print('onderdeel wisselen ms',round(t))
        pg.evaluate('__g.start(1)');F(50);pg.click('#bgo');F(3);m('launch');pg.evaluate('__g.launch({power:.9,straight:.9})');F(1);m('gevecht')
        print(pg.evaluate("()=>{let mx=0,n=0,s=0;for(let i=0;i<250;i++){const t=performance.now();__g.frame(.016);const d=performance.now()-t;mx=Math.max(mx,d);s+=d;n++}return 'rekentijd per beeld gem '+(s/n).toFixed(2)+' max '+mx.toFixed(1)+' ms'}"))
    finally:
        if 'b' in locals(): b.close()
        srv.shutdown()
