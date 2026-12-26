"""Run a new player's first practice, scout change and full CPU match on mobile viewports."""
import os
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
    webkit = os.environ.get('CUP_ENGINE') == 'webkit'
    browser = pw.webkit.launch() if webkit else pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    try:
        page = browser.new_page(**pw.devices['iPhone 13']) if webkit else browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True)
        page.set_default_timeout(45000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script('window.__hold=1;window.__skip=true;crypto.getRandomValues=a=>(a[0]=42,a)')
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function('window.__g')
        click = page.tap if webkit else page.click
        js = page.evaluate

        def shot(name):
            js('for(let i=0;i<24;i++)__g.frame(.05);__skip=false;__g.frame(.016);__skip=true')
            page.wait_for_timeout(350)
            prefix = 'wk-first' if webkit else 'first'
            page.screenshot(path=out / f'{prefix}-{name}.png', scale='css')
            assert not errors, errors

        js("""async () => {
          const {audio} = await import('./audio.js');
          window.calls = [];
          const announce = audio.announce.bind(audio);
          audio.announce = cue => { calls.push(cue); announce(cue); };
        }""")
        click('#load')
        shot('pick')
        click('#sgo')
        click('#gSet')
        click('#testVoice')
        if webkit and not js('!!(window.AudioContext || window.webkitAudioContext)'):
            assert page.inner_text('#testVoice') == 'Audio unavailable'
            print('Web Audio unavailable in this WebKit build. Checked muted fallback.')
        else:
            page.wait_for_function("document.querySelector('#testVoice').textContent === 'Let it rip!'")
        shot('announcer')
        click('#settings .back')
        click('#gCpu')
        assert js('__g.me.build.kern') == 'balans'
        snapshot = js('JSON.stringify(__g.me)')
        height = 664 if webkit else 844
        for w, h in [(390, height), (844, 390)]:
            page.set_viewport_size(dict(width=w, height=h))
            shot(f'rivals-{w}')
            click('#practice')
            shot(f'aim-{w}')
            click('#practiceQuit')
            click('#practice')
            for i in range(2):
                pad = page.locator('#rip').bounding_box()
                x, y = pad['x'] + pad['width']/2, pad['y'] + 10
                page.mouse.move(x, y)
                count = js("calls.filter(c => c === 'launch').length")
                page.mouse.click(x, y)
                assert js("calls.filter(c => c === 'launch').length") == count
                page.mouse.down()
                page.mouse.move(x + i * 32, y + pad['height'] * .72, steps=4)
                assert js("calls.filter(c => c === 'launch').length") == count + 1
                page.mouse.up()
                assert js("calls.filter(c => c === 'launch').length") == count + 1
                page.wait_for_selector('#practiceResult.on')
                assert 'Power' in page.inner_text('#practiceStats') and page.inner_text('#practiceTip')
                if i == 0:
                    shot(f'practice-{w}')
                    click('#practiceRetry')
                else:
                    click('#practiceExit')
                assert js('__g.F === null && JSON.stringify(__g.me)') == snapshot
        page.set_viewport_size(dict(width=390, height=height))
        click('#rl button:first-child')
        js('for(let i=0;i<70;i++)__g.frame(.05)')
        page.wait_for_selector('#applyScout')
        assert js("calls.includes('ready')")
        shot('scout')
        selected = """Array.from(document.querySelectorAll('#tune [aria-pressed=true]'), b=>b.dataset.v)"""
        neutral = js(selected)
        click('#applyScout')
        assert sum(a != b for a,b in zip(neutral, js(selected))) == 1
        shot('applied')
        click('#applyScout')
        assert js(selected) == neutral
        click('#tune [data-k=weight][data-v="1"]')
        click('#applyScout')
        assert sum(a != b for a,b in zip(neutral, js(selected))) == 1
        for n in range(5):
            click('#bgo')
            assert not page.is_visible('#practiceQuit')
            count = js("calls.filter(c => c === 'launch').length")
            page.press('#rip', 'Enter')
            assert js("calls.filter(c => c === 'launch').length") == count + 1
            assert js('__g.mode') == 'fight'
            if not n:
                shot('fight')
            js("for(let i=0;i<3000 && ['fight','replay'].includes(__g.mode);i++)__g.frame(.05)")
            if js('__g.mode') == 'end':
                break
        assert js('__g.me.w + __g.me.l') == 1
        shot('result')
        if not js('__g.me.w'):
            assert js('__g.me.l') == 1
            js('for(let i=0;i<80;i++)__g.frame(.05); crypto.getRandomValues=a=>(a[0]=3,a);void 0')
            click('#eRe')
            js('for(let i=0;i<70;i++)__g.frame(.05)')
            click('#tune [data-k=tip][data-v="-1"]')
            for n in range(5):
                click('#bgo')
                page.press('#rip', 'Enter')
                js("for(let i=0;i<3000 && ['fight','replay'].includes(__g.mode);i++)__g.frame(.05)")
                if js('__g.mode') == 'end':
                    break
        assert js('__g.me.w') == 1
        js('for(let i=0;i<220;i++)__g.frame(.05)')
        click('#xOn')
        shot('won-part')
        before = js('JSON.stringify(__g.me.build)')
        click('#xFit')
        click('#fit')
        page.wait_for_function("__g.mode==='vs'")
        assert js('JSON.stringify(__g.me.build)') != before
        js('for(let i=0;i<70;i++)__g.frame(.05)')
        click('#bgo')
        page.press('#rip', 'Enter')
        assert js('__g.mode') == 'fight'

        assert not errors, errors
        print('Practice, scout, match passed', js('[__g.me.w,__g.me.l]'))
    finally:
        browser.close()
        server.shutdown()
