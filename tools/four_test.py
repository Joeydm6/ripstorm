"""Measure four-top exhibitions in two orientations."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / 'out'
out.mkdir(exist_ok=True)


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=root / 'public')) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    try:
        page = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True)
        page.set_default_timeout(45000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script('window.__hold=1;window.__skip=true;crypto.getRandomValues=a=>(a[0]=3,a)')
        page.add_init_script("""window.__hold=1;window.__c=[0,0,0,0];for(const P of [WebGL2RenderingContext.prototype]){for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const o=P[n];P[n]=function(...a){__c[0]++;__c[1]+=(n.startsWith('drawE')?a[1]:a[2])/3*(n.endsWith('Instanced')?(n[4]==='E'?a[4]:a[3]):1);return o.apply(this,a)}}const l=P.linkProgram;P.linkProgram=function(...a){__c[2]++;return l.apply(this,a)};const t=P.texImage2D;P.texImage2D=function(...a){__c[3]++;return t.apply(this,a)}}""")
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function('window.__g')
        click = page.click
        js = page.evaluate

        def shot(name):
            js('for(let i=0;i<24;i++)__g.frame(.05);__skip=false;__g.frame(.016);__skip=true')
            page.wait_for_timeout(350)
            page.screenshot(path=out / f'four-{name}.png')
            assert not errors, errors

        click('#load')
        click('#sgo')
        page.wait_for_selector('#home.on')

        click('#gCpu')
        click('#soloFour')
        click('#practiceQuit')
        peak = [0,0,0]
        for kind in ['soloFour', 'teamFour']:
            if kind == 'teamFour':
                page.set_viewport_size({'width':844,'height':390})
            click('#'+kind)
            shot(kind+'-aim')
            page.press('#rip', 'Enter')
            assert js('__g.mode') == 'four'
            for step in range(10):
                counts = js('''() => {
                  for(let i=0;i<12;i++)__g.frame(.05);
                  __c.fill(0); __skip=false; __g.frame(.016); __skip=true; return __c
                }''')
                peak = [max(a,b) for a,b in zip(peak,counts)]
                if step == 1: page.screenshot(path=out / f'four-{kind}.png')
                if js('__g.F.over'): break
            js('for(let i=0;i<2000 && !__g.F.over;i++)__g.frame(.05)')
            shot(kind+'-end')
            print(kind, page.inner_text('#fourResult h2'), peak, flush=True)
            assert page.is_visible('#fourResult')
            assert js('__g.me.xp') == 0
            click('#fourAgain')
            click('#practiceQuit')
            assert page.is_visible('#rivals.on')
        assert peak[0]<=230 and peak[1]<=650000 and peak[2]==0, peak
        assert not errors, errors
    finally:
        browser.close()
        server.shutdown()
