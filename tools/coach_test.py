"""Exercise loss coaching and the earned-part rematch path on mobile layouts."""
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
        page.set_default_timeout(60000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script('window.__hold=1;window.__skip=true;crypto.getRandomValues=a=>(a[0]=42,a)')
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function('window.__g')
        page.click('#load')
        page.click('#sgo')
        page.wait_for_selector('#home.on')
        page.click('#gCpu')
        # An Attack full set creates a repeatable difficult test against Mara.
        page.evaluate("__g.me.build=__g.S.fullSet('aanval')")
        page.click('#rl button:first-child')
        page.evaluate('for(let i=0;i<80;i++)__g.frame(.05)')
        page.wait_for_selector('#brief.on #bgo')
        page.click('#bgo')
        page.evaluate("__g.launch({power:.8,straight:.85});__g.F.cause='spinout';__g.mode='end'")
        page.evaluate("import('./reward.js').then(m=>m.end(false, 'You ran out of spin first.'))")
        page.wait_for_selector('#end.on')
        page.wait_for_selector('#rw .coach')
        page.evaluate('for(let i=0;i<80;i++)__g.frame(.05)')
        for width, height in [(390, 844), (844, 390)]:
            page.set_viewport_size({'width': width, 'height': height})
            page.evaluate('__skip=false;__g.frame(.016);__skip=true')
            page.screenshot(path=out / f'coach-{width}.png')
            assert page.locator('#rw .coach').is_visible()
        before = page.evaluate('JSON.stringify(__g.me.build)')
        page.click('#rw .coach button')
        page.wait_for_selector('#shop.on')
        assert page.evaluate('JSON.stringify(__g.me.build)') == before
        assert page.locator('#fit').is_disabled() or page.locator('#fit').inner_text() in ('Fit part', 'Craft for 100 scrap')
        assert not errors, errors
        print('Loss coach passed')
        # A storage retry may deliver a personal award after the victory screen.
        page.evaluate('''async () => {
          const rewards = await import('./reward.js');
          __g.P.RIVALS[0].id = 'live'; __g.mode = 'end';
          rewards.end(true, 'Round won.');
          window.late = () => rewards.setLiveAward({ xp: 100, scrap: 90, part: ['kern','uithouding'] });
        }''')
        assert page.is_disabled('#eRe')
        before = page.evaluate('[__g.me.w, __g.me.xp, __g.me.scrap]')
        page.evaluate('late();late()')
        assert page.evaluate('[__g.me.w, __g.me.xp, __g.me.scrap]') == [before[0],before[1]+100,before[2]+90]
        assert page.is_enabled('#eRe')
        assert not errors, errors
        print('Delayed award settled once')
    finally:
        browser.close()
        server.shutdown()
