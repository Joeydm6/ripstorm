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
        page.add_init_script('window.__hold=1;window.__skip=true;crypto.getRandomValues=a=>(a[0]=3,a)')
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
        click('#storyOpen')
        shot('story')
        assert page.locator('#storyMap button:disabled').count() == 4
        assert page.locator('#storyFights button:disabled').count() == 3
        js('for(let i=0;i<3;i++) __g.me.riv["story"+i]={w:1,l:0}')
        click('#storyBack')
        click('#storyOpen')
        click('[data-stage="3"]')
        js('for(let i=0;i<70;i++)__g.frame(.05)')
        page.wait_for_selector('#applyScout')
        click('#applyScout')
        shot('boss')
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
        assert js('__g.me.extraSlots') == 1
        assert page.text_content('#eNx') == 'Next: Kit'
        js('__g.home()')
        click('#garageOpen')
        assert js("Object.values(__g.me.maintenance.parts).every(p=>p.wear<1)")
        click('[data-slot="slagring"] [data-material]')
        assert js("__g.me.maintenance.parts['slagring:balans'].material") == 'brass'
        page.locator('#maintenance').scroll_into_view_if_needed()
        shot('maintenance')
        scrap = js('__g.me.scrap')
        click('[data-slot="slagring"] [data-repair]')
        shot('catch')
        click('#forgeBolt button:last-child')
        assert js('__g.me.scrap') == scrap
        click('[data-slot="slagring"] [data-repair]')
        click('#forgeBolt button.alt')
        click('#forgeBolt button.go')
        assert js('__g.me.scrap') == scrap - 8
        assert js("__g.me.maintenance.parts['slagring:balans'].wear") == 1
        click('#editTop')
        shot('brass')
        click('#shop .back')
        click('#garageOpen')
        click('#clips summary')
        click('#clips button:first-of-type')
        assert js('__g.mode') == 'replay'
        shot('highlight')
        js("for(let i=0;i<500 && __g.mode==='replay';i++)__g.frame(.05)")
        assert js('__g.me.w') == 1
        assert page.is_visible('#garage.on')
        if page.locator('#clips button').count() > 1:
            click('#clips button:last-of-type')
            shot('record')
            js("for(let i=0;i<500 && __g.mode==='replay';i++)__g.frame(.05)")
            page.wait_for_function("document.querySelector('#clips button:last-of-type').textContent !== 'Make clip'")
            assert page.inner_text('#clips button:last-of-type') in ('Download','Share clip')

        assert js('__g.me.riv.story3.w') == 1
        js('for(let i=4;i<20;i++) __g.me.riv["story"+i]={w:1,l:0};__g.home()')
        click('#gCpu')
        click('#storyOpen')
        assert page.inner_text('#storyTitle') == 'Storm League'
        shot('league')
        assert not errors, errors
        assert js('__g.me.garage.tops[0].record.matches') == 1
        assert js('__g.me.garage.tops[1].record.matches || 0') == 0
        js('''__g.me.scrap=0; __g.me.owned.kern.push('aanval'); __g.me.build.kern='aanval';
          __g.me.maintenance.parts['kern:aanval']={wear:0,material:'steel'}; __g.start(0)''')
        page.wait_for_selector('#serviceAlert')
        assert page.is_disabled('[data-slot="kern"] [data-repair]')
        click('#useSpare')
        assert js('__g.me.build.kern') == 'balans'
        assert js('__g.me.scrap') == 0
        assert not errors, errors
        print('Garage, offline restart, match and career passed')
    finally:
        browser.close()
        server.shutdown()
