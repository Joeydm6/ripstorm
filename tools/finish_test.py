"""Exercise the finish scenes against the local game with deterministic fights."""
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
output = root / 'out'
output.mkdir(exist_ok=True)


class TestHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            pass


handler = functools.partial(TestHandler, directory=root / 'public')
with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as playwright:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = playwright.chromium.launch(args=[
        '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    ])
    try:
        page = browser.new_page(viewport={'width': 780, 'height': 390})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script('''window.__hold=1; window.__skip=true;
            crypto.getRandomValues = a => (a[0] = window.testSeed, a);''')
        page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', lambda route: route.fulfill(
            path=root / 'node_modules' / 'three' / route.request.url.split('0.170.0/')[1]))
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function('window.__g')
        page.locator('#load').click()
        page.locator('#sgo').click()
        page.locator('#home.on').wait_for()
        page.evaluate("""async () => {
            const {audio} = await import('./audio.js');
            window.finishCalls = [];
            const call = audio.finishCall.bind(audio);
            audio.finishCall = cause => { finishCalls.push(cause); call(cause); };
        }""")
        seeds = page.evaluate('''async () => {
            const { S, P, me } = __g, foe = P.RIVALS[0], found = {};
            const { homeOf } = await import('./arenas.js');
            for (let seed = 1; seed <= 200 && Object.keys(found).length < 4; seed++) {
                const f = S.runFight([
                    { type: me.build, launch: { power: .8, straight: .8, pos: 0, tilt: .35 } },
                    { type: foe.build, launch: S.cpuLaunch(S.mulberry(seed ^ 77), foe.skill) }
                ], seed, homeOf(foe));
                if (f.winner === null) continue;
                found[f.cause] ??= seed;
                if (f.events.some(e => e.k === 'edge')) found.edge ??= seed;
            }
            return found;
        }''')
        for cause in ('edge', 'spinout', 'ringout', 'burst'):
            page.evaluate('''seed => {
                window.testSeed = seed; finishCalls.length = 0;
                __g.start(0);
                for (let i = 0; i < 80; i++) __g.frame(.05);
            }''', seeds[cause])
            page.locator('#bgo').click()
            page.locator('#rip').press('Enter')
            if cause == 'edge':
                assert page.evaluate('''() => {
                    for (let i = 0; i < 3000 && __g.mode === 'fight'; i++) {
                        __g.frame(.05);
                        if (__g.F.events.some(e => e.k === 'edge')) return __g.rigs.some(r => r.tee);
                    }
                    return false;
                }''')
            else:
                page.evaluate('''() => {
                    for (let i = 0; i < 3000 && __g.mode === 'fight'; i++) __g.frame(.05);
                    for (let i = 0; i < 25 && __g.mode === 'replay'; i++) __g.frame(.05);
                }''')
                assert page.evaluate('__g.F.cause') == cause
                assert page.evaluate('finishCalls') == [cause]
                assert page.locator('#rep.on').is_visible()
                caption = page.locator('#rep i').text_content()
                if cause == 'spinout':
                    assert 'spun out' in caption
                elif cause == 'ringout':
                    assert 'over the rim' in caption
                else:
                    assert caption == ''
            page.evaluate('__skip=false;__g.frame(.016);__skip=true')
            page.screenshot(path=output / f'finish-{cause}.png')
            assert not errors, errors
            print(f'{cause}: passed')
    finally:
        browser.close()
        server.shutdown()
