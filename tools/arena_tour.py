# Every arena: versus screen, launch and fight in portrait and landscape, a motion strip, draw calls and a full match.
#   python3 tools/arena_tour.py [arena ...]      images in out/arena/, one contact sheet per arena
import subprocess,time,sys,os,json
from playwright.sync_api import sync_playwright
from PIL import Image
os.makedirs('out/arena',exist_ok=True);PORT=8154
ALL=['platform','rime','reef','sinkhole','deck'];want=sys.argv[1:] or ALL
srv=subprocess.Popen(['python3','-m','http.server',str(PORT),'-d','public'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
INIT="""window.__hold=1;window.__c=[0,0,0];for(const P of [WebGL2RenderingContext.prototype]){for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const o=P[n];P[n]=function(...a){__c[0]++;__c[1]+=(n.startsWith('drawE')?a[1]:a[2])/3*(n.endsWith('Instanced')?(n[4]==='E'?a[4]:a[3]):1);return o.apply(this,a)}}const l=P.linkProgram;P.linkProgram=function(...a){__c[2]++;return l.apply(this,a)}}"""
PO={'width':390,'height':844};LA={'width':844,'height':390};errs=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport=PO);pg.set_default_timeout(240000)
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]));pg.on('console',lambda m:errs.append(m.text[:300]) if m.type=='error' and 'ERR_CONNECTION' not in m.text else None);pg.on('requestfailed',lambda r:errs.append('failed '+r.url[:120]) if 'localhost' in r.url else None)
    pg.add_init_script(INIT);pg.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',lambda r:r.fulfill(path='node_modules/three/'+r.request.url.split('0.170.0/')[1]))
    t0=time.time();pg.goto(f'http://localhost:{PORT}/index.html');pg.wait_for_function("document.querySelector('#lt')?.textContent==='Tap to start'");print('load to Tap to start: %.1f s'%(time.time()-t0))
    pg.evaluate('window.__skip=true');pg.click('#load')
    F=lambda n,d=.05:pg.evaluate(f'for(let i=0;i<{n};i++)__g.frame({d})')
    def S(n): pg.evaluate('__skip=false;__g.frame(.001);__skip=true');pg.wait_for_timeout(900);pg.screenshot(path=f'out/arena/{n}.png');return f'out/arena/{n}.png'
    def M(): return pg.evaluate("()=>{__c.fill(0);__skip=false;__g.frame(.016);const a=[...__c];__skip=true;return [a[0],Math.round(a[1]/1000),a[2]]}")
    F(10)
    for a in want:
        i=pg.evaluate(f"import('./arenas.js').then(m=>__g.P.RIVALS.findIndex(r=>m.homeOf(r)==='{a}'))");pg.set_viewport_size(PO);F(2)
        pg.evaluate('__c.fill(0)');ms=pg.evaluate(f"()=>{{const t=performance.now();__g.start({i});return Math.round(performance.now()-t)}}");prog=pg.evaluate('__c[2]')
        F(8);sh=[S(a+'_vs_p')];pg.set_viewport_size(LA);pg.wait_for_timeout(400);F(2);sh.append(S(a+'_vs_l'));F(40);pg.click('#bgo');F(30);sh.append(S(a+'_aim_l'));aim=M()
        pg.set_viewport_size(PO);pg.wait_for_timeout(400);F(3);sh.append(S(a+'_aim_p'));pg.evaluate('__g.launch({power:.9,straight:.9})');F(50);sh.append(S(a+'_fight_p'));fp=M()
        pg.set_viewport_size(LA);pg.wait_for_timeout(400);F(2);sh.append(S(a+'_fight_l'));fl=M();mo=[]
        for k in range(6): F(2,.05);mo.append(S(f'{a}_mo{k}'))
        r=pg.evaluate('''()=>{let n=0,rounds=0;while(n++<60&&__g.mode!=='end'){if(__g.mode==='brief'){document.querySelector('#bgo').click();rounds++}if(__g.mode==='aim')__g.launch({power:.9,straight:.9});let i=0;while((__g.mode==='fight'||__g.mode==='replay'||__g.mode==='vs')&&i++<3000)__g.frame(.05)}return __g.mode+' after '+(rounds+1)+' rounds: '+document.querySelector('#es').textContent}''')
        print(f'{a}: build {ms} ms, {prog} programs compiled | aim calls {aim[0]} tris {aim[1]}k | fight portrait calls {fp[0]} tris {fp[1]}k new programs {fp[2]} | landscape calls {fl[0]} tris {fl[1]}k | {r}')
        P=[Image.open(x).convert('RGB') for x in sh];Mo=[Image.open(x).convert('RGB').resize((422,195)) for x in mo]
        W=390*3+844*1+40;C=Image.new('RGB',(390*3+30+844,max(844,390*3+20)+195*2+20),'#0a2529')
        for k,x in enumerate([P[0],P[3],P[4]]): C.paste(x,(k*400,0))
        for k,x in enumerate([P[1],P[2],P[5]]): C.paste(x,(1200,k*400))
        for k,x in enumerate(Mo): C.paste(x,((k%3)*432,860+(k//3)*205))
        C.save(f'out/arena/{a}_sheet.jpg',quality=85);F(20);pg.evaluate("document.querySelector('#eHm')?.click()");F(5)
    b.close()
finally: srv.terminate()
print('errors:',len(errs));[print(' ',e) for e in errs[:20]]
