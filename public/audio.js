// Music and effects are rendered files in /audio, mixed with Web Audio.
const FILES = ['battle', 'menu', 'hit0', 'hit1', 'hit2', 'hit3', 'hit4', 'hit5', 'big0', 'big1', 'big2', 'burst', 'thunder', 'rip', 'spin', 'tick', 'lock', 'win', 'lose', 'crowd', 'cheer', 'ooh', 'weld', 'servo'];
const LOOP = { battle: 50.526315789473685, menu: 43.63636363636363 };
export const audio = { ctx: null, buf: {}, vol: { music: .7, sfx: .9 }, want: 'menu', cur: null, last: 0,
  // load() may run before any tap: the context starts suspended and decodes everything, init() on the first tap only resumes it
  load() { if (this.ctx) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { } // plays through the iPhone silent switch
    const c = this.ctx = new C(); this.master = c.createDynamicsCompressor(); this.master.threshold.value = -10; this.master.ratio.value = 5; this.master.connect(c.destination); this.mg = c.createGain(); this.sg = c.createGain(); this.duck = c.createGain(); this.mg.connect(this.duck); this.duck.connect(this.master); this.sg.connect(this.master); this.apply();
    FILES.forEach(n => fetch(`audio/${n}.mp3`).then(r => r.arrayBuffer()).then(b => new Promise((ok, no) => { const p = c.decodeAudioData(b, ok, no); p?.catch?.(no); })).then(b => { this.buf[n] = b; if (n === this.want) this.music(n); if (n === 'spin') this.hum(); if (n === 'crowd') this.crowdOn(); }).catch(() => { })); },
  init() { this.load(); if (this.ctx && this.ctx.state !== 'running') this.ctx.resume?.(); },
  get on() { return this.ctx?.state === 'running'; },
  apply() { if (!this.ctx) return; this.mg.gain.value = this.vol.music * .5; this.sg.gain.value = this.vol.sfx; },
  music(n) { this.want = n; if (!this.ctx || !this.buf[n] || this.cur?.n === n) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), g = c.createGain(); if (this.cur) { this.cur.g.gain.setTargetAtTime(0, t, .25); this.cur.s.stop(t + 1.5); } s.buffer = this.buf[n]; s.loop = true; s.loopStart = .2; s.loopEnd = .2 + LOOP[n]; g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(1, t, n === 'battle' ? .05 : .5); s.connect(g); g.connect(this.mg); s.start(t, .2); this.cur = { n, s, g }; },
  play(n, v = 1, rate = 1, pan = 0) { if (!this.ctx || !this.buf[n]) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[n]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.sg); } else g.connect(this.sg); s.start(); },
  hit(p, pan) { const t = performance.now(); if (t - this.last < 55) return; this.last = t; this.play('hit' + (Math.random() * 6 | 0), Math.min(1, .25 + p * .55), .88 + Math.random() * .22 - p * .06, pan); },
  big(pan) { this.last = performance.now(); this.play('big' + (Math.random() * 3 | 0), 1, .94 + Math.random() * .1, pan); this.dip(.45, .35); },
  dip(v, d) { if (!this.ctx) return; const t = this.ctx.currentTime, g = this.duck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, .015); g.setTargetAtTime(1, t + d, .22); },
  hum() { const c = this.ctx; this.h = [0, 1].map(i => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf.spin; s.loop = true; s.loopStart = .1; s.loopEnd = 1.9; g.gain.value = 0; s.connect(g); g.connect(this.sg); s.start(); return { s, g }; }); },
  crowdOn() { const c = this.ctx, s = c.createBufferSource(), g = this.cg = c.createGain(); s.buffer = this.buf.crowd; s.loop = true; s.loopStart = .2; s.loopEnd = 8.2; g.gain.value = 0; s.connect(g); g.connect(this.sg); s.start(); this.crowd(this.cl || 0); },
  crowd(v) { this.cl = v; if (this.cg) this.cg.gain.setTargetAtTime(v, this.ctx.currentTime, .4); },
  spin(i, k) { if (!this.h) return; const t = this.ctx.currentTime; this.h[i].g.gain.setTargetAtTime(k > .02 ? .05 + .17 * k : 0, t, .08); this.h[i].s.playbackRate.setTargetAtTime(.55 + k * 1.1 + i * .06, t, .08); } };
document.addEventListener('visibilitychange', () => { if (audio.ctx) document.hidden ? audio.ctx.suspend() : audio.ctx.resume(); });
// iPhone unlocks sound only inside a tap, so every kind of first touch counts
for (const e of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(e, () => audio.init(), { capture: true });
