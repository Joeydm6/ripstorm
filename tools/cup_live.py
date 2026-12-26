"""Exercise the spectator path with two real room sockets and an isolated cup member."""
import os
import secrets
from functools import partial
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / 'out'
out.mkdir(exist_ok=True)
api = 'http://127.0.0.1:' + str(int(os.environ['CUP_TEST_PORT']))
engine = os.environ.get('CUP_ENGINE', 'chromium')


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


class Server(ThreadingHTTPServer):
    request_queue_size = 96


with Server(('127.0.0.1', 0), partial(Handler, directory=root / 'public')) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = getattr(pw, engine).launch(**({'args':['--use-angle=swiftshader','--enable-unsafe-swiftshader']} if engine == 'chromium' else {}))
    try:
        page = browser.new_page(**pw.devices['iPhone 13'])
        page.set_default_timeout(32000)
        errors = []
        page.on('pageerror', lambda e: (errors.append(str(e)), print(e)))
        js = page.evaluate

        def request(path, who=None, body=None):
            headers = {'Authorization': 'Bearer ' + who['token']} if who else {}
            res = page.request.fetch(api + path, headers=headers, method='GET' if body is None else 'POST', data=body)
            assert res.ok, (path, res.status, res.text()[:100])
            return res.json()

        players = []
        for i in range(3):
            code = secrets.token_hex(7)
            request('/dev/invite', body=dict(code=code))
            players.append(request('/signup', body=dict(code=code, name=['Nova','Blaze','Cyclone'][i] + code[:3], **{'pass':'testing'})))
        cup = request('/tournament', players[0], dict(size=3, manual=True, portrait='cobalt'))['id']
        path = '/tournament/' + cup
        for player, portrait in zip(players[1:], ['crimson','emerald']):
            request(path+'/join',player,dict(portrait=portrait))
        d = request(path+'/start',players[0],{})
        semi = next(m for m in d['matches'] if not m['bye'])
        request(path+'/attendance', players[0], dict(id=semi['a']['id'], round=1,slot=semi['slot'],absent=True))
        d = request(path, players[0])
        final = next(m for m in d['matches'] if m['round']==2)
        a,b,viewer = [next(p for p in players if p['name']==seat['name']) for seat in (final['a'],final['b'],semi['a'])]
        room = request(path + '/room', a, {})['room']
        page.add_init_script("window.__hold=1;window.__skip=true;localStorage.setItem('ripstorm-api','" + api + "');")
        base = f'http://127.0.0.1:{server.server_port}/'
        page.goto(base)
        page.wait_for_function('window.__g')
        page.tap('#load'); page.tap('#sgo')
        js("p=>localStorage.setItem('ripstorm-acct',JSON.stringify(p))", dict(name=viewer['name'],token=viewer['token']))
        page.goto(base + '?join#cup-' + cup)
        page.wait_for_function('window.__g')
        assert page.inner_text('#lt') == 'Resume cup'
        page.tap('#load')
        page.wait_for_selector('#cupFinalEntrance')
        page.wait_for_timeout(950)
        page.screenshot(path=out / f'{engine}-final-intro.png',scale='css')
        page.wait_for_selector('#cupFinalEntrance',state='detached')
        assert not page.locator('#cPlay').count()
        page.screenshot(path=out / f'{engine}-final-bracket.png',scale='css')
        before=js('[__g.me.w,__g.me.l,__g.me.xp,__g.me.scrap]')
        page.tap('.cupNext [data-watch]')
        page.wait_for_selector('#stands')
        page.screenshot(path=out / f'{engine}-watch-wait.png',scale='css')
        js("""async urls=>{
          window.games=[[],[]];
          window.clients=[];
          for (const [i,url] of urls.entries()) {
            const ws=new WebSocket(url); clients.push(ws);
            await new Promise((ok,fail)=>{
              ws.onopen=()=>ws.send(JSON.stringify({t:'hello',top:i?'Blizzard':'Razor',build:__g.S.fullSet(i?'balans':'aanval')}));
              ws.onerror=fail;
              ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.t==='room')ok();if(m.t==='fight')games[i].push(m)};
            });
          }
        }""", [api.replace('http:', 'ws:')+'/room/'+room+'?cup='+cup+'&t='+p['token'] for p in [b,a]])
        for n in range(1,7):
            js("""round=>clients.forEach((s,i)=>s.send(JSON.stringify({t:'rip',round,launch:{power:i?.96:.81,straight:.92,tilt:.25,pos:0},tune:{}})))""",n)
            page.wait_for_function('n=>games.every(g=>g.length===n)',arg=n)
            if js("games[0].at(-1).over"):
                break
        # Both players can be ahead of a slow viewer. Never skip a queued
        # round or show the winner before the last track has played.
        state = request(path, viewer)
        assert js('''async state => {
          const {visibleCup} = await import('./cup.js');
          const masked = visibleCup(state, null, Date.now()+60000);
          return !masked.champion && !masked.matches.at(-1).winner && masked.matches.at(-1).showResult;
        }''', state)
        for turn in range(n):
            page.wait_for_function("__g.mode==='fight'")
            assert js("i=>__g.F.net.m.seed===games[0][i].seed && games[0][i].seed===games[1][i].seed", turn)
            if turn == 0:
                page.set_viewport_size(dict(width=844,height=390))
                page.wait_for_timeout(250)
                js("for(let i=0;i<55;i++)__g.frame(.05);__skip=false;__g.frame(.016);__skip=true")
                page.wait_for_timeout(400)
                page.screenshot(path=out / f'{engine}-watch.png',scale='css')
            assert not page.is_visible('.cupChampion')
            js("for(let i=0;i<2500 && ['fight','replay'].includes(__g.mode);i++)__g.frame(.05)")
        page.wait_for_selector('.cupChampion')
        assert js('[__g.me.w,__g.me.l,__g.me.xp,__g.me.scrap]') == before
        assert not page.locator('#stands').count()
        winner = b if js("games[0].at(-1).winner") == 0 else a
        assert page.inner_text('.cupChampion h2').lower() == winner['name'].lower()
        result = request(path, viewer)
        assert result['matches'][-1]['score'] == js("[...games[0].at(-1).pts].reverse()")
        assert result['champion']['titles'] == 1
        next_cup = request('/tournament', winner, dict(size=3, manual=True))
        assert next_cup['seats'][0]['defending'] and next_cup['seats'][0]['titles'] == 1
        page.set_viewport_size(dict(width=390,height=664))
        page.wait_for_timeout(850)
        page.screenshot(path=out / f'{engine}-cup-champion.png',scale='css')
        page.wait_for_selector('.championMoment button')
        if engine == 'chromium':
            with page.expect_download() as download:
                page.tap('.championMoment button')
            download.value.save_as(out / 'champion-export.png')
            assert (out / 'champion-export.png').stat().st_size > 100000
        assert not errors, errors
        print(engine,'spectator saw',n,'identical rounds and champion, no awards')
        js('clients.forEach(s=>s.close())')
    finally:
        browser.close()
        server.shutdown()
