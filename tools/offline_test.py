"""Verify saved tops, offline reload and a full rival match."""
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
        page.add_init_script('window.__hold=1;window.__skip=true;crypto.getRandomValues=a=>(a[0]=42,a)')
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function('window.__g')
        click = page.click
        js = page.evaluate

        def shot(name):
            js('for(let i=0;i<24;i++)__g.frame(.05);__skip=false;__g.frame(.016);__skip=true')
            page.wait_for_timeout(350)
            page.screenshot(path=out / f'offline-{name}.png')
            assert not errors, errors

        click('#load')
        click('#sgo')
        page.wait_for_selector('#home.on')
        page.wait_for_function('navigator.serviceWorker.controller')
        shot('home')
        click('#garageOpen')
        click('[data-mark="2"]')
        click('[data-copy]')
        click('#editTop')
        page.fill('#tn', 'Riptide')
        page.press('#tn', 'Tab')
        click('#shop .back')
        click('#garageOpen')
        assert js('__g.me.top') == 'Riptide'
        click('[data-top="0"]')
        assert js('__g.me.top') == 'Crosswind'
        click('[data-top="1"]')
        shot('garage')
        page.context.set_offline(True)
        page.reload()
        page.wait_for_function('window.__g')
        click('#load')
        click('#garageOpen')
        assert js('__g.me.top') == 'Riptide'
        click('[data-top="0"]')
        assert js('__g.me.top') == 'Crosswind'
        assert js('__g.me.garage.tops[0].badge') == 2
        click('#garage .back')
        click('#gCpu')
        click('#rl button:first-child')
        js('for(let i=0;i<70;i++)__g.frame(.05)')
        page.wait_for_selector('#applyScout')
        click('#applyScout')
        for n in range(5):
            click('#bgo')
            assert not page.is_visible('#practiceQuit')
            page.press('#rip', 'Enter')
            assert js('__g.mode') == 'fight'
            if not n:
                shot('fight')
            js("for(let i=0;i<3000 && ['fight','replay'].includes(__g.mode);i++)__g.frame(.05)")
            if js('__g.mode') == 'end':
                break
        assert js('__g.me.w + __g.me.l') == 1
        shot('result')
        assert not errors, errors
        assert js('__g.me.garage.tops[0].record.matches') == 1
        assert js('__g.me.garage.tops[1].record.matches || 0') == 0
        print('Garage, offline restart, match and career passed')
    finally:
        browser.close()
        server.shutdown()
