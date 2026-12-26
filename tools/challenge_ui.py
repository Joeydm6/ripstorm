"""Exercise two private launches against a local test Worker."""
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
        import sys
        import secrets
        import json
        api = sys.argv[1]
        errors = []
        def player():
            page = browser.new_page(viewport={'width': 390, 'height': 844})
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.set_default_timeout(30000)
            code = secrets.token_hex(5)
            assert page.request.post(api + '/dev/invite', data=dict(code=code)).ok
            user = page.request.post(api + '/signup', data=dict(code=code, name='R'+code, **{'pass':'testing'})).json()
            page.add_init_script('window.__skip=true;window.__hold=1;localStorage.setItem("ripstorm-api",'+json.dumps(api)+');localStorage.setItem("ripstorm-acct",JSON.stringify('+json.dumps(user)+'));')
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            page.wait_for_function('window.__g')
            page.click('#load')
            page.click('#sgo')
            page.click('#gFriend')
            return page
        a = player()
        a.click('#friends .back')
        a.click('#garageOpen')
        a.click('[data-copy]')
        a.click('#editTop')
        a.fill('#tn','Storm runner')
        a.press('#tn','Tab')
        a.click('#shop .back')
        a.click('#gFriend')
        name = a.evaluate("JSON.parse(localStorage['ripstorm-acct']).name")
        with a.expect_response(lambda r: r.url.endswith('/save') and r.request.method=='PUT') as sent:
            a.wait_for_timeout(4100)
        assert sent.value.ok
        second = browser.new_page(viewport={'width': 844, 'height': 390})
        second.on('pageerror', lambda e: errors.append(str(e)))
        second.add_init_script('window.__skip=true;window.__hold=1;localStorage.setItem("ripstorm-api",'+json.dumps(api)+');')
        second.goto(f'http://127.0.0.1:{server.server_port}/')
        second.wait_for_function('window.__g')
        second.click('#load')
        second.click('#sx')
        second.click('#sgo')
        second.click('#gFriend')
        second.click('[data-m="0"]')
        second.fill('[name=name]',name)
        second.fill('[name=pass]','testing')
        second.click('#fform button')
        second.wait_for_selector('#fOut')
        assert second.evaluate('__g.me.top') == 'Storm runner'
        assert second.evaluate('__g.me.owned') == a.evaluate('__g.me.owned')
        assert second.evaluate('__g.me.garage.active') == 1
        second.close()
        a.select_option('#fCupSize', '3')
        a.click('#fCup')
        a.click('#cupCheers button:nth-child(2)')
        a.wait_for_selector('#cupCheers [aria-pressed=true]')
        assert '1' in a.inner_text('#cupCheers button:nth-child(2)')
        a.screenshot(path=out / 'cup-cheer.png')
        a.click('#cBack')
        print('Fresh browser restored a named build, second slot and parts at equal XP')
        a.click('#asyncNew')
        a.click('#fren .go')
        a.press('#rip', 'Enter')
        a.wait_for_selector('text=Share challenge')
        link = a.url
        assert '#challenge-' in link and '#gift' not in link
        b = player()
        b.goto(link)
        b.reload()
        b.wait_for_function('window.__g')
        b.click('#load')
        b.click('text=Accept and launch')
        b.press('#rip', 'Enter')
        b.wait_for_selector('text=Watch fight')
        a.click('text=Check for reply')
        for page in [a,b]:
            page.click('text=Watch fight')
            assert page.evaluate('__g.mode') == 'fight'
            page.evaluate("for(let i=0;i<3500 && ['fight','replay'].includes(__g.mode);i++)__g.frame(.05)")
            page.wait_for_selector('text=Watch again')
            assert page.evaluate('__g.me.xp') == 0
            assert not errors, errors
        assert a.inner_text('#fren p') == b.inner_text('#fren p')
        print('Two separate accounts watched the same exhibition without changing XP')
    finally:
        browser.close()
        server.shutdown()
