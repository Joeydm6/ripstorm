// Music and effects are rendered files in /audio, mixed with Web Audio.
const FILES = ['intro', 'title', 'launch0', 'launch1', 'ready', 'final', 'reaction0', 'reaction1', 'reaction2', 'call-burst', 'call-ringout', 'call-spinout', 'battle', 'menu', 'hit0', 'hit1', 'hit2', 'hit3', 'hit4', 'hit5', 'big0', 'big1', 'big2', 'burst', 'thunder', 'rip', 'spin', 'tick', 'lock', 'win', 'lose', 'crowd', 'cheer', 'ooh', 'weld', 'servo'];
// Match the louder ambience and stingers to the close-up mechanical sounds.
const TRIM = { thunder: .45, cheer: .48, ooh: .78, lose: .65 };
const LOOP = { battle: 50.526315789473685, menu: 43.63636363636363 };
export const audio = { ctx: null, buf: {}, vol: { music: .7, sfx: .9 }, want: 'menu', cur: null, last: -Infinity, kit: null, wake: false, // kit: the hit sound from the locker
  // load() may run before any tap: the context starts suspended and decodes everything, init() on the first tap only resumes it
  load() { if (this.ctx) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { } // plays through the iPhone silent switch
    const c = this.ctx = new C();
    this.master = c.createDynamicsCompressor();
    this.master.threshold.value = -9; this.master.knee.value = 10;
    this.master.ratio.value = 8; this.master.attack.value = .003; this.master.release.value = .15;
    // Leave headroom for simultaneous finish, impact and crowd transients.
    const output = this.output = c.createGain(); output.gain.value = .8;
    this.master.connect(output); output.connect(c.destination);
    this.mg = c.createGain(); this.sg = c.createGain();
    this.duck = c.createGain(); this.ambience = c.createGain();
    this.mg.connect(this.duck); this.duck.connect(this.master);
    this.effects = c.createGain(); this.effects.connect(this.sg);
    this.ambience.connect(this.sg); this.sg.connect(this.master); this.apply();
    this.loading = new Map();
    FILES.forEach(n => this.decode(n));
  },
  decode(n) {
    if (this.buf[n]) return Promise.resolve(this.buf[n]);
    if (this.loading.has(n)) return this.loading.get(n);
    const job = (async () => {
      for (const cache of ['default', 'reload']) {
        try {
          const r = await fetch(`audio/${n}.mp3`, { cache });
          if (!r.ok) continue;
          const bytes = await r.arrayBuffer();
          const buffer = await new Promise((ok, no) => {
            this.ctx.decodeAudioData(bytes, ok, no)?.catch?.(no);
          });
          this.buf[n] = buffer;
          if (n === this.want) this.music(n);
          if (n === 'spin') this.hum();
          if (n === 'crowd') this.crowdOn();
          return buffer;
        } catch { /* Retry a transient network or decode failure once. */ }
      }
    })().finally(() => this.loading.delete(n));
    this.loading.set(n, job);
    return job;
  },
  init() {
    this.load(); this.wake = true;
    if (!this.ctx) return;
    if (this.ctx.state !== 'running') this.ctx.resume?.()?.catch?.(() => {});
    if (!this.unlocked) {
      // Start a real source in the touch handler, even while the MP3s are loading.
      const s = this.ctx.createBufferSource();
      s.buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      s.connect(this.ctx.destination); s.start();
      s.onended = () => { this.unlocked = true; };
    }
  },
  get on() { return this.ctx?.state === 'running'; },
  film(active) { if (this.output) this.output.gain.value = active ? 0 : .8; },
  apply() { if (!this.ctx) return; this.mg.gain.value = this.vol.music * .5; this.sg.gain.value = this.vol.sfx; },
  music(n) { this.want = n; if (!this.ctx || !this.buf[n] || this.cur?.n === n) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), g = c.createGain(); if (this.cur) { this.cur.g.gain.setTargetAtTime(0, t, .25); this.cur.s.stop(t + 1.5); } s.buffer = this.buf[n]; s.loop = true; s.loopStart = .2; s.loopEnd = .2 + LOOP[n]; g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(n === 'battle' ? .72 : 1, t, n === 'battle' ? .05 : .5); s.connect(g); g.connect(this.mg); s.start(t, .2); this.cur = { n, s, g }; },
  // before the first tap the context is suspended: sounds are dropped instead of piling up and firing all at once on the tap
  play(n, v = 1, rate = 1, pan = 0, f = null) { if (!this.ctx || !this.buf[n] || (!this.wake && this.ctx.state !== 'running')) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[n]; s.playbackRate.value = rate; g.gain.value = v * (TRIM[n] ?? 1); if (f) { const q = c.createBiquadFilter(); q.type = f[0]; q.frequency.value = f[1]; s.connect(q); q.connect(g); } else s.connect(g); if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.effects); } else g.connect(this.effects); s.start();
    if (n === 'rip') this.dip(.54, .32);
  },
  async testVoice(button) {
    this.init();
    const label = text => {
      button.textContent = text;
      clearTimeout(this.testTimer);
      this.testTimer = setTimeout(() => { button.textContent = 'Test announcer'; }, 3000);
    };
    if (!this.ctx) return label('Audio unavailable');
    if (!this.vol.sfx) return label('Raise Effects first');
    if (!this.buf.launch0) label('Loading voice…');
    const clip = await this.decode('launch0');
    if (!button.closest('.on')) return;
    if (!clip) return label('Voice unavailable · Retry');
    if (!this.on) return label('Tap again for sound');
    this.announce('launch');
    label('Let it rip!');
  },
  react() {
    const t = this.ctx?.currentTime;
    if (t == null || t < this.nextReaction || t < this.speakingUntil) return;
    this.announce(this.take('reaction', 3));
    this.nextReaction = t + 4;
  },
  finishCall(cause) {
    if (['burst', 'ringout', 'spinout'].includes(cause)) this.announce('call-' + cause);
  },
  // Keep the announcer on the SFX slider, but clear space above the launcher.
  announce(cue) {
    const c = this.ctx;
    if (!c || !this.vol.sfx || (!this.wake && c.state !== 'running')) return;
    const name = cue === 'launch' ? this.take('launch', 2) : cue;
    const buffer = this.buf[name] || (cue === 'launch' && (this.buf.launch0 || this.buf.launch1));
    if (!buffer) return;
    this.stopAnnouncement();
    const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime;
    const impact = cue.startsWith('reaction') || cue.startsWith('call-');
    const start = t + (impact ? .16 : cue === 'title' ? .12 : 0);
    this.speakingUntil = start + buffer.duration - .35;
    if (cue === 'launch') this.nextReaction = 0;
    s.buffer = buffer; s.connect(g); g.connect(this.sg);
    g.gain.value = cue === 'final' ? .9 : 1.08;
    const bed = this.effects.gain;
    bed.cancelScheduledValues(t);
    bed.setTargetAtTime(cue === 'launch' ? .52 : .68, t, .018);
    bed.setTargetAtTime(1, start + buffer.duration - .5, .09);
    this.dip(.34, start - t + buffer.duration - .5);
    this.voice = { s, g };
    s.onended = () => { if (this.voice?.s === s) this.voice = null; };
    s.start(start);
  },
  stopAnnouncement() {
    if (!this.voice) return;
    const t = this.ctx.currentTime, { s, g } = this.voice;
    this.voice = null; this.speakingUntil = 0;
    g.gain.setTargetAtTime(0, t, .008); s.stop(t + .04);
    this.effects.gain.cancelScheduledValues(t);
    this.effects.gain.setTargetAtTime(1, t, .06);
    if (this.dipLevel === .34) {
      this.dipUntil = t;
      this.dip(1, 0);
    }
  },
  // Pick any take except the one just heard, even in a rapid exchange.
  take(group, count) {
    const last = this[group + 'Index'];
    let i = Math.floor(Math.random() * (last === undefined ? count : count - 1));
    if (i >= last) i++;
    this[group + 'Index'] = i;
    return group + i;
  },
  hit(p, pan) { const t = performance.now(); if (t - this.last < 55) return; this.last = t; const k = this.kit || {}, v = Math.min(1, .25 + p * .55); this.play(this.take('hit', 6), v, (.88 + Math.random() * .22 - p * .06) * (k.r || 1), pan, k.f); if (k.lay) this.play(k.lay[0], v * k.lay[1], k.lay[2] * (.94 + Math.random() * .12), pan); },
  // Locker previews never touch kit. A preview therefore cannot leak into a real match or race another preview.
  stopPreview() { clearTimeout(this.previewMid); clearTimeout(this.previewEnd); },
  preview(k = {}) { this.stopPreview(); const hit = (p, pan, i) => { const v = Math.min(1, .25 + p * .55); this.play('hit' + i, v, (1 - p * .06) * (k.r || 1), pan, k.f); if (k.lay) this.play(k.lay[0], v * k.lay[1], k.lay[2], pan); };
    hit(.7, -.32, 1); this.previewMid = setTimeout(() => hit(.9, .32, 4), 220); this.previewEnd = setTimeout(() => { this.play('big1', 1, (1.02) * (k.r || 1), 0, k.f); if (k.big) this.play(k.big[0], k.big[1], k.big[2], 0); }, 470); },
  big(pan) { this.last = performance.now(); const k = this.kit || {}; this.play(this.take('big', 3), 1, (.94 + Math.random() * .1) * (k.r || 1), pan, k.f); if (k.big) this.play(k.big[0], k.big[1], k.big[2], pan); this.dip(.45, .35); },
  dip(v, d) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (t < this.dipUntil && v > this.dipLevel) return;
    this.dipUntil = t + d; this.dipLevel = v;
    for (const bus of [this.duck, this.ambience]) {
      const g = bus.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(v, t, .012);
      g.setTargetAtTime(1, t + d, .16);
    }
  },
  hum() {
    const c = this.ctx;
    this.h = [0, 1].map(i => {
      const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner?.();
      // tools/audio.py pads a complete two-second loop with 200 ms of pre-roll.
      s.buffer = this.buf.spin; s.loop = true; s.loopStart = .2; s.loopEnd = 2.2;
      g.gain.value = 0; s.connect(g);
      if (p) { g.connect(p); p.connect(this.ambience); } else g.connect(this.ambience);
      s.start(0, .2 + i * .73);
      return { s, g, p };
    });
  },
  crowdOn() { const c = this.ctx, s = c.createBufferSource(), g = this.cg = c.createGain(); s.buffer = this.buf.crowd; s.loop = true; s.loopStart = .2; s.loopEnd = 8.2; g.gain.value = 0; s.connect(g); g.connect(this.ambience); s.start(); this.crowd(this.cl || 0); },
  crowd(v) { this.cl = v; if (this.cg) this.cg.gain.setTargetAtTime(v * .65, this.ctx.currentTime, .4); },
  spin(i, k, x = 0) {
    const h = this.h?.[i]; if (!h) return;
    const t = this.ctx.currentTime;
    h.g.gain.setTargetAtTime(k > .02 ? .05 + .17 * k : 0, t, .08);
    h.s.playbackRate.setTargetAtTime(.55 + k * 1.1 + i * .06, t, .08);
    h.p?.pan.setTargetAtTime(Math.max(-.55, Math.min(.55, x / 10)), t, .065);
  }
};
function syncAudio() {
  if (!audio.ctx || !audio.wake) return;
  if (document.hidden) audio.ctx.suspend()?.catch(() => {});
  else if (audio.ctx.state !== 'running') audio.ctx.resume()?.catch(() => {});
}
document.addEventListener('visibilitychange', syncAudio);
addEventListener('pageshow', syncAudio);
// iPhone unlocks sound only inside a tap, so every kind of first touch counts
for (const e of ['pointerdown', 'touchstart', 'touchend', 'click', 'keydown']) addEventListener(e, () => audio.init(), { capture: true });
