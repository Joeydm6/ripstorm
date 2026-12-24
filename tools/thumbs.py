import subprocess,time,base64
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8126'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);g=b.new_page();g.set_default_timeout(120000);g.on('pageerror',lambda e:print('ERR',e));g.on('console',lambda m:print(m.text[:300]) if m.type=='error' else None)
    g.goto('http://localhost:8126/tools/thumbs.html');g.wait_for_function('window.ready===1')
    for s in('kern','slagring','frame','schijf','hoogtestuk','punt'):
        for a in('aanval','verdediging','uithouding','balans'): open(f'public/img/{s}-{a}.webp','wb').write(base64.b64decode(g.evaluate('([s,a])=>th(s,a)',[s,a]).split(',')[1]))
    b.close()
finally: srv.terminate()
