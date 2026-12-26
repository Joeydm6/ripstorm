"""Render a repeatable, short Web Audio mix through the game's actual buses."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import wave
import numpy as np
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / 'out'
out.mkdir(exist_ok=True)


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=root / 'public')) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch()
    try:
        page = browser.new_page()
        page.route('**/test.html', lambda route: route.fulfill(content_type='text/html', body='<title>Mix</title>'))
        page.goto(f'http://127.0.0.1:{server.server_port}/test.html')
        page.evaluate("""async () => {
          const {audio: a} = await import('./audio.js');
          window.a = a;
          window.AudioContext = class extends OfflineAudioContext {
            constructor() { super(2, 44100 * 16, 44100); }
          };
          a.want = 'battle'; a.load(); a.wake = true;
        }""")
        page.wait_for_function('Object.keys(a.buf).length === 36')
        samples = page.evaluate("""async () => {
          let seed = 42;
          Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
          for (const [group, count] of [['hit',6], ['big',3], ['launch',2], ['reaction',3]]) {
            let prev;
            for (let i=0; i<100; i++) {
              const next = a.take(group,count);
              if (next === prev || !a.buf[next]) throw Error(next);
              prev = next;
            }
          }
          const c = a.ctx;
          performance.now = () => c.currentTime * 1000;
          a.crowd(.32);
          const events = [
            [.02, () => a.play('intro', .85)],
            [.62, () => { a.big(0); a.play('thunder',.35); a.play('cheer',.42); a.announce('title'); }],
            [2.4, () => { a.play('cheer',.6); a.play('big1',.7); a.announce('ready'); }],
            [4.28, () => a.announce('launch')],
            ...[
            [.15, () => a.play('servo',.45,1.25)],
            [.48, () => a.play('rip')],
            [.86, () => { a.spin(0,1,-4); a.spin(1,.95,4); a.play('lock',.9,.62); }],
            [1.32, () => a.hit(.55,-.4)],
            [1.89, () => a.hit(.92,.3)],
            [2.26, () => a.hit(.42,.1)],
            [2.83, () => { a.big(-.2); a.react();
              if (!a.voice || !Object.keys(a.buf).some(k => k.startsWith('reaction') && a.buf[k] === a.voice.s.buffer)) throw Error('missing reaction');
              a.play('ooh',.5); }],
            [3.6, () => { a.spin(0,.62,4); a.spin(1,.46,-4); a.hit(.78,.28); }],
            [4.1, () => { const last = a.reactionIndex; a.react(); if (a.reactionIndex !== last) throw Error('cooldown'); a.hit(1,.4); }],
            [4.85, () => { a.big(.2); a.finishCall('burst'); a.play('burst'); a.dip(.3,.9); a.play('cheer',.9); a.spin(1,0); }],
            [6.25, () => { a.spin(0,0); a.play('win',.8); }],
            [7.65, () => { a.big(0); a.finishCall('ringout'); a.play('cheer',.7); }],
            [9.6, () => { a.hit(.8,0); a.finishCall('spinout'); a.play('cheer',.7); }],
            [11.6, () => { a.vol = {music:0,sfx:0}; a.apply(); a.big(0); a.announce("launch"); }]
            ].map(([t, action]) => [t + 4, action])
          ];
          for (const [time, action] of events) c.suspend(time).then(() => { action(); c.resume(); });
          const b = await c.startRendering();
          return Array.from(b.getChannelData(0), (v,i) => [v,b.getChannelData(1)[i]]).flat();
        }""")
    finally:
        browser.close()
        server.shutdown()

x = np.asarray(samples).reshape(-1, 2)
print('Stereo peak', np.max(np.abs(x)), 'RMS dB', 10*np.log10(np.mean(x*x)))
assert np.isfinite(x).all() and np.max(np.abs(x[-4410:])) < .0001
assert np.max(np.abs(x)) < 1 and np.std(x[:44100]) > .01
with wave.open(str(out / 'mix.wav'), 'wb') as w:
    w.setparams((2, 2, 44100, 0, 'NONE', ''))
    w.writeframes((x*32767).astype('<i2').tobytes())
