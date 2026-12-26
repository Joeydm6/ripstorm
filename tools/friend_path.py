"""Synthetic gift through account creation and the bracket. Local Worker only, port 8787 by default."""
import base64
import hashlib
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import json
import os
import secrets
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from playwright.sync_api import sync_playwright

API = "http://127.0.0.1:" + str(int(os.environ.get("CUP_TEST_PORT", "8787")))
code = secrets.token_hex(7)
name = "Pilot" + secrets.token_hex(3)
slots = "kern slagring frame schijf hoogtestuk punt".split()
tops = [dict(name=n, line="Test build", build=dict.fromkeys(slots, family))
        for n, family in zip(["Jet", "Frost", "Surge"], ["aanval", "verdediging", "balans"])]
gift = json.dumps(dict(name=name, line="A storm is coming.", tops=tops, **{"from": "Crew"})).encode()
salt, iv = os.urandom(16), os.urandom(12)
key = hashlib.pbkdf2_hmac("sha256", code.encode(), salt, 150000)
ct = AESGCM(key).encrypt(iv, gift, None)
fixture = {k: base64.b64encode(v).decode() for k, v in dict(salt=salt, iv=iv, ct=ct).items()}
fixture["id"] = hashlib.sha256(code.encode()).hexdigest()[:16]
Path("out").mkdir(exist_ok=True)


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


class Server(ThreadingHTTPServer):
    request_queue_size = 96


with Server(('127.0.0.1', 0), partial(Handler, directory='public')) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    BASE = f'http://127.0.0.1:{server.server_port}/'
    browser = pw.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    try:
        page = browser.new_page(viewport={"width": 390, "height": 844})
        page.set_default_timeout(120000)
        errors = []
        page.on("pageerror", lambda e: (errors.append(str(e)), print(e)))
        assert page.request.post(API + "/dev/invite", data={"code": code}).ok
        page.route("**/gifts.json", lambda route: route.fulfill(json=[fixture]))
        page.add_init_script("window.__skip=true;localStorage.setItem('ripstorm-api','" + API + "')")
        page.add_init_script('''window.sockets=[];window.snapshots=0;
          window.WebSocket=class extends WebSocket {
            constructor(...args){ super(...args); sockets.push(this);
              this.addEventListener('message', e=>{if(JSON.parse(e.data).t==='room') snapshots++}); }
          }''')
        page.goto(BASE + "#gift-" + code)
        page.wait_for_function("window.__g")
        page.click("#load")
        page.wait_for_function("document.querySelector('#tv').currentTime > .1")
        assert page.locator("#film.on").is_visible()
        assert not page.locator("#gift.on").count()
        page.wait_for_selector("#gift.on")
        assert page.inner_text("#gn") == name
        page.click("#gopen")
        for _ in range(3):
            page.click("#crate")
        page.click("#sx")
        page.click("#sgo")
        page.click("#gCup")
        page.click("#fCupGate")
        assert page.input_value("[name=name]") == name
        assert not page.locator("[name=code]").count()
        page.fill("[name=pass]", "test-password")
        page.click("#fform button")
        page.wait_for_selector("#fCup")
        page.click("#fOut")
        page.click('[data-m="0"]')
        page.fill("[name=name]", name)
        page.fill("[name=pass]", "test-password")
        page.click("#fform button")
        page.click("#fCup")
        page.wait_for_selector("#cShare")
        page.wait_for_timeout(500)
        page.screenshot(path="out/friend-cup.png")
        assert page.evaluate("__g.me.top === 'Frost' && !!__g.me.gift")
        print("Cup opened")
        page.evaluate("localStorage.setItem('ripstorm-opening-20261226','1')")
        page.reload()
        page.wait_for_function("window.__g")
        assert page.inner_text("#lt") == "Resume cup"
        page.click("#load")
        page.wait_for_selector("#cShare")
        assert not page.is_visible("#film.on") and not page.evaluate("document.querySelector('#tv').currentSrc")
        page.click("#cPractice")
        page.wait_for_selector("#aim.on")
        page.press("#rip", "Enter")
        page.wait_for_selector("#practiceResult.on")
        page.click("#practiceExit")
        page.wait_for_selector("#cShare")
        assert page.evaluate("__g.me.top === 'Frost' && !__g.me.w && !__g.me.l")
        page.click("#friends .back")
        page.wait_for_selector("#home.on")
        page.click("#gFriend")
        page.wait_for_selector("#cShare")
        # Fill the other seats with independent local accounts. One of them
        # plays the browser through the real room socket.
        cup = page.url.split("#cup-")[1]
        accounts = {}
        for i in range(7):
            invite = secrets.token_hex(7)
            assert page.request.post(API + "/dev/invite", data={"code": invite}).ok
            account = page.request.post(API + "/signup", data={
                "code": invite, "name": "Crew" + invite[:7], "pass": "test-password"
            }).json()
            accounts[account["name"]] = account["token"]
            state = page.request.post(API + "/tournament/" + cup + "/join", data={},
                                      headers={"Authorization": "Bearer " + account["token"]}).json()
        page.wait_for_function("document.querySelectorAll('.cupSeat[data-player]').length === 8")
        page.wait_for_selector("#cStart")
        absent = page.locator(".cupSeat[data-player]").last
        absent.locator(".cupNoShow").click()
        page.wait_for_selector(".cupSeat.absent")
        assert page.locator(".cupSeat.absent").count() == 1
        page.locator(".cupSeat.absent .cupNoShow").click()
        page.wait_for_selector(".cupSeat.absent", state="detached")
        assert not state["started"]
        page.once("dialog", lambda dialog: dialog.accept())
        page.click("#cStart")
        page.wait_for_selector("#cupDraw")
        page.wait_for_timeout(800)
        page.screenshot(path="out/friend-reveal.png")
        page.wait_for_selector("#cupDraw", state="detached")
        page.wait_for_selector("#cPlay")
        state = page.request.get(API + "/tournament/" + cup,
            headers={"Authorization": "Bearer " + account["token"]}).json()
        match = next(m for m in state["matches"] if name in [m["a"]["name"], m["b"]["name"]])
        other = next(p["name"] for p in (match["a"], match["b"]) if p["name"] != name)
        page.screenshot(path="out/friend-draw.png")
        page.locator(".cupWatch").first.click()
        page.wait_for_selector("#stands")
        page.click("#stands button")
        page.click("#cPlay")
        page.wait_for_selector("#fLeave")
        room = page.inner_text("#fren .rm b")
        page.evaluate("""({url, build}) => {
          const ws = window.opponent = new WebSocket(url);
          const send = msg => ws.send(JSON.stringify(msg));
          ws.onopen = () => send({t:'hello', build, top:'Jet'});
          ws.onmessage = event => {
            const m = JSON.parse(event.data);
            if (m.t === 'room' || (m.t === 'fight' && !m.over))
              send({t:'rip', round:m.round + (m.t === 'fight' ? 1 : 0),
                    launch:{power:.82,straight:.85,pos:0,tilt:.2},tune:{}});
          };
        }""", {"url": API.replace("http:", "ws:") + "/room/" + room + "?cup=" + cup +
               "&t=" + accounts[other], "build": tops[0]["build"]})
        page.wait_for_function("__g.mode === 'vs'")
        for index in range(5):
            page.evaluate("for(let i=0;i<60;i++)__g.frame(.05)")
            page.click("#bgo")
            # Drop the connection during launch. The replacement socket must
            # recover this exact input after confirming the player's seat.
            page.evaluate("first=>{if(first)sockets[0].close();__g.launch({power:.93,straight:.98})}", index == 0)
            page.wait_for_function("__g.mode === 'fight'")
            seed = page.evaluate('__g.F.net.m.seed')
            if index == 0:
                page.evaluate('sockets.at(-1).close()')
                page.wait_for_function('snapshots >= 4',timeout=8000)
                assert page.evaluate('__g.mode === "fight" && __g.F.net.m.seed') == seed
            if page.evaluate('__g.F.net.m.over'):
                # The result has already been recorded and its room is no
                # longer advertised. Reload and finish watching the same track.
                page.reload()
                page.wait_for_function("window.__g")
                page.click('#load')
                page.wait_for_function("__g.mode === 'fight'", timeout=12000)
                assert page.evaluate('__g.F.net.m.seed') == seed
            mode = page.evaluate("""() => {
              for(let i=0;i<3500 && ['fight','replay'].includes(__g.mode);i++) __g.frame(.05);
              return __g.mode;
            }""")
            if mode == "end":
                break
        assert mode == "end"
        page.evaluate("for(let i=0;i<220;i++)__g.frame(.05)")
        for _ in range(2):
            if page.evaluate("__g.mode !== 'reveal'"):
                break
            page.click("#xOn")
            page.evaluate("for(let i=0;i<60;i++)__g.frame(.05)")
        assert page.inner_text("#eRe") == "Back to bracket"
        page.click("#eRe")
        page.wait_for_selector("#cShare")
        page.wait_for_function("!document.querySelector('#cPlay')")
        assert not errors, errors
        print("Gift, trailer, crate, top, signup, sign-in, cup, reload, live match and bracket return passed.")
    finally:
        browser.close()
        server.shutdown()
