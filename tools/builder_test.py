"""Check the cosmetic builder editor and its small in-game portraits."""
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
        page.add_init_script('window.__hold=1;window.__skip=true')
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function('window.__g')
        page.click('#load')
        page.click('#sgo')
        page.wait_for_selector('#home.on')
        page.click('#gSet')
        page.click('#builderOpen')
        page.wait_for_selector('#builderEditor.on')
        page.click('#builderEditor [data-k=hair][data-v="2"]')
        page.click('#builderEditor [data-k=skin][data-v="0"]')
        page.click('#builderEditor [data-k=gloves][data-v="3"]')
        assert page.evaluate('__g.me.builder.hair') == 2
        for width, height in [(390, 844), (844, 390)]:
            page.set_viewport_size({'width': width, 'height': height})
            page.screenshot(path=out / f'builder-editor-{width}.png')
        page.click('.go.builderClose')
        page.wait_for_selector('#builderEditor.on', state='hidden')
        page.evaluate('__g.shop()')
        page.wait_for_selector('#shop.on')
        page.wait_for_selector('#builderMini[data-mode=shop]')
        page.evaluate('for(let i=0;i<36;i++)__g.frame(.05);__skip=false;__g.frame(.016);__skip=true')
        page.screenshot(path=out / 'builder-shop.png')
        page.evaluate('__g.start(0);for(let i=0;i<66;i++)__g.frame(.05)')
        page.click('#bgo')
        page.evaluate('for(let i=0;i<36;i++)__g.frame(.05);__skip=false;__g.frame(.016);__skip=true')
        page.wait_for_selector('#aim.on')
        page.wait_for_selector('#builderMini[data-mode=aim]')
        page.screenshot(path=out / 'builder-aim.png')
        page.evaluate("document.querySelector('#aim').classList.remove('on');document.querySelector('#end').classList.add('on')")
        page.wait_for_selector('#builderMini[data-mode=end]')
        page.screenshot(path=out / 'builder-end.png')
        # A reset replaces the progress object. The builder reads c.me dynamically.
        page.evaluate('__g.home()')
        page.click('#gSet')
        page.click('#rs')
        page.click('#rs')
        page.click('#sgo')
        page.wait_for_selector('#home.on')
        assert page.evaluate('__g.me.builder === undefined')
        assert not errors, errors
        print('Builder passed')
    finally:
        browser.close()
        server.shutdown()
