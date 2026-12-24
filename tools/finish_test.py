"""Quick browser smoke test for the edge catch and decisive replays."""
from playwright.sync_api import sync_playwright


with sync_playwright() as p:
    browser = p.chromium.launch(args=[
        '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'
    ])
    page = browser.new_page(viewport={'width': 780, 'height': 390})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script('window.__hold=1')
    page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', lambda route: route.fulfill(
        path='node_modules/three/' + route.request.url.split('0.170.0/')[1]))
    page.goto('http://localhost:8130/public/index.html')
    page.wait_for_function('window.__g')
    page.evaluate('window.__skip=true')
    page.wait_for_function("document.querySelector('#lt')?.textContent==='Tap to start'")
    page.click('#load')
    page.evaluate('for(let i=0;i<60;i++)__g.frame(.05)')
    page.click('#sx')
    page.evaluate('for(let i=0;i<50;i++)__g.frame(.05)')
    page.click('#sgo')
    page.evaluate('for(let i=0;i<60;i++)__g.frame(.05)')
    page.click('#gCpu')
    page.click('#rl button:nth-child(1)')
    page.evaluate('for(let i=0;i<80;i++)__g.frame(.05)')
    page.click('#bgo')
    page.evaluate('for(let i=0;i<30;i++)__g.frame(.05)')
    page.evaluate('__g.launch({power:.95,straight:.95})')
    page.evaluate("""let i=0;
      while(__g.mode==='fight'&&i++<3000)__g.frame(.05);
      if(__g.mode==='replay')for(let k=0;k<8;k++)__g.frame(.05)""")
    page.screenshot(path='out/finish-replay.png')
    result = page.evaluate("""({
      mode: __g.mode,
      cause: __g.F?.cause,
      edge: __g.F?.events.filter(e=>e.k==='edge').length,
      replayCaption: document.querySelector('#rep i')?.textContent,
    })""")
    print(result, 'page errors:', errors)
    browser.close()
