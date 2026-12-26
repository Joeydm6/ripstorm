"""Test UI with a simulated account service and synthetic players."""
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
            page.screenshot(path=out / f'accounts-{name}.png')
            assert not errors, errors

        saves = {}
        def account(route):
            req = route.request
            path = req.url.split('/')[-1]
            owner = req.headers.get('authorization', '').replace('Bearer ', '')
            data = req.post_data_json if req.post_data else {}
            if path in ('signup', 'signin'):
                name = data['name']
                response = dict(token=name, name=name)
            elif path == 'save':
                assert owner
                if req.method == 'PUT':
                    saves[owner] = data['data']
                response = dict(data=saves.get(owner))
            elif path == 'rivals':
                response = dict(rivals=[dict(name='Pilot B', wins=4, losses=2, mine_score=3, rival_score=1)])
            else:
                raise AssertionError(path)
            route.fulfill(json=response, headers={'access-control-allow-origin': '*'})
        page.route('http://localhost:8787/**', account)
        js("navigator.share = async d => window.shared = d")
        click('#load')
        click('#sgo')
        click('#gFriend')
        def login(name, signup=False):
            if not signup:
                click('[data-m="0"]')
            else:
                page.fill('[name=code]', 'testonly')
            page.fill('[name=name]', name)
            page.fill('[name=pass]', 'testonly')
            click('#fform button')
            page.wait_for_selector('#fOut')
        login('Pilot A', True)
        click('#records summary')
        page.wait_for_selector('#records article')
        shot('history')
        click('#records article button:last-child')
        assert js("shared.text.includes('4–2') && !shared.url && !shared.text.includes('#gift')")
        click('#friends .back')
        click('#garageOpen')
        click('[data-copy]')
        click('#garage .back')
        click('#gFriend')
        click('#fOut')
        login('Pilot B', True)
        assert js('__g.me.account') == 'Pilot B'
        assert js('!__g.me.garage')
        click('#fOut')
        login('Pilot A')
        assert js('__g.me.garage.active') == 1
        click('#fOut')
        page.wait_for_timeout(300)
        assert saves['Pilot A']['garage']['active'] == 1
        assert 'garage' not in saves['Pilot B']
        assert not errors, errors
        print('Save isolation, account switching and rivalry sharing passed')
    finally:
        browser.close()
        server.shutdown()
