// Ripstorm finishes: slow-motion replays for spin outs and ring outs, and the teeter when a top catches the rim.
// Draws only with what game.js already has on screen (rigs, sparks, rings, scratches), so nothing new compiles mid-fight.
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);

// teeter on the rim: the top leans out over the lip, rocks and settles back in. Runs after Rig.fight sets its pose.
export function teeter(rig, s, dt) {
  const q = rig.tee; q.t += dt; const t = q.t; if (t > 1.1 || !s.alive) { rig.tee = null; return; }
  const env = Math.exp(-t * 3.2), a = q.a * env * Math.cos(t * 15), lift = Math.max(0, Math.cos(t * 15)) * env;
  rig.lean.rotation.x += q.uz * a; rig.lean.rotation.z -= q.ux * a;
  rig.g.position.x += q.ux * .3 * lift; rig.g.position.z += q.uz * .3 * lift; rig.g.position.y += .2 * lift;
}

export function makeFinish(c) {
  let R = null;
  // caption under the replay tag: whose top went, in the player (volt) or rival (buoy) colour
  const cap = document.createElement('i'); cap.style.cssText = 'position:absolute;left:calc(18px + var(--l,0px));bottom:calc(11vh + 12px);font:700 16px/1.2 Txt,sans-serif;font-style:normal;color:#eef8f5;text-shadow:0 2px 6px #04181b;z-index:2;pointer-events:none;letter-spacing:.02em';
  document.querySelector('#rep').append(cap);
  const say = (i, txt) => { const n = c.names()[i]; cap.replaceChildren(); const b = document.createElement('b'); b.style.color = i === 0 ? '#f5e90a' : '#ee4f1c'; b.textContent = n; cap.append(b, ' ' + txt); };
  const at = t => { const H = c.hist; let h = H.at(-1), h0 = h, q = 0; for (let i = 1; i < H.length; i++) if (H[i].t >= t) { h = H[i]; h0 = H[i - 1]; q = cl((t - h0.t) / (h.t - h0.t || 1)); break; } return { h0, h, q }; };

  function edge(e) {
    const r = c.rigs[e.i], d = Math.hypot(e.x, e.z) || 1, ux = e.x / d, uz = e.z / d, K = c.K, y = K.BOWL(d);
    r.tee = { t: 0, ux, uz, a: .55 + .25 * cl((e.m - .8) / .8) };
    c.fx.slow = .5; c.fx.zoom = .78; c.audio.play('ooh', 1, .96 + Math.random() * .08); c.audio.hit(.35, cl(e.x / 6, -.7, .7)); c.dress.cheer(1); c.dress.pulse(e.x, e.z, 1.6);
    c.sparks.userData.emit(e.x + ux * .5, y + .1, e.z + uz * .5, 16); c.scratch(e.x + ux * .3, e.z + uz * .3, Math.atan2(uz, ux) + 1.57, .8); c.feed(e.i, 'Caught the rim');
  }

  function replay() {
    const F = c.F, L = F.tops.find(t => !t.alive), W = F.tops.find(t => t !== L), T0 = F.t, e = F.events.filter(x => x.k === L.out).at(-1), hit = F.events.filter(x => x.k === 'hit' && x.t <= T0 && x.t > T0 - 1.2).at(-1);
    const spin = L.out === 'spinout', d = Math.hypot(e.x, e.z) || 1, ux = e.x / d, uz = e.z / d;
    R = { F, L, W, T0, e, hit, spin, ux, uz, t: T0 - (spin ? 1.2 : .9), real: 0, post: 0, clk: c.clock, ev: 0, ping: 0, flew: false, thud: false, ooh: false,
      side: Math.sign((W.x - L.x) * uz - (W.z - L.z) * ux) || 1 };
    R.ev = F.events.findIndex(x => x.t > R.t); if (R.ev < 0) R.ev = F.events.length;
    c.mode = 'replay'; c.rigs.forEach(r => r.reset()); c.pop.visible = false; c.fx.cut = true; c.show('rep'); say(L.i, spin ? 'spun out' : 'went over the rim'); c.audio.spin(W.i, .2); c.audio.spin(L.i, 0);
  }

  // sim time speed: spin out slows into the last wobble, ring out slows on the blow that sent it
  const speed = t => { if (R.spin) return t < R.T0 - .7 ? .55 : .3; const h = R.hit?.t ?? R.T0; return t > h - .1 && t < h + .3 ? .2 : .5; };

  function step(dt) {
    const { F, L, W, T0, K = c.K } = R, p = R.t; R.real += dt; if (R.t < T0) R.t = Math.min(T0, R.t + dt * speed(R.t)); else R.post += dt;
    const g = R.t - p, { h0, h, q } = at(R.t), done = R.t >= T0; R.clk += dt * (R.spin ? .75 : .5);
    c.rigs.forEach((r, i) => { const a = h0.s[i], b = h.s[i], o = { ...b, x: lerp(a.x, b.x, q), z: lerp(a.z, b.z, q), T: 9, alive: done ? F.tops[i].alive : true, out: F.tops[i].out };
      // after the finish the loser plays its fall at near real speed, the winner keeps spinning slowly
      const rd = !done ? g : i === L.i ? dt * (R.spin ? .9 : R.e.edge ? .5 : .62) : dt * .3; r.fight(o, rd, R.clk);
      if (i === L.i && r.dead === 'ringout' && !R.flew) { R.flew = true; if (R.e.edge) { r.v[0] *= .55; r.v[1] = 2.2; r.v[2] *= .55; } }
      if (i === L.i && R.spin && !done) c.audio.spin(i, cl(b.spin * 3) * .6); });
    while (R.ev < F.events.length && F.events[R.ev].t <= R.t) { const e = F.events[R.ev++], y = K.BOWL(Math.hypot(e.x, e.z)); if (e.k === 'hit') { const k = Math.atan2(e.nz, e.nx); c.impact(e, y, .85); c.sparks.userData.emit(e.x, y + .2, e.z, 26, k + 1.57); c.sparks.userData.emit(e.x, y + .2, e.z, 18, k - 1.57); c.hitL.position.set(e.x, y + .5, e.z); c.fx.hitI = 60; c.audio.play('hit2', .8, .5); } else if (e.k === 'edge') { const d = Math.hypot(e.x, e.z) || 1; c.rigs[e.i].tee = { t: 0, ux: e.x / d, uz: e.z / d, a: .6 }; c.audio.play('ooh', .8); } else if (e.k === 'ringout') cross(); }
    if (R.spin) spinCam(dt); else ringCam(dt);
    c.sparks.userData.tick((done ? dt * .5 : g) * 1.2);
    if (R.post > (R.spin ? 1.75 : 1.7)) c.finish();
  }

  // where it went over: sparks on the lip, a scuff in the bowl and a ring that keeps pulsing on the spot
  function cross() {
    const { ux, uz, e, K = c.K } = R, x = ux * 5.2, z = uz * 5.2, y = K.BOWL(5.2);
    c.impact(e, y, 1.25); c.sparks.userData.emit(x, y + .2, z, 70); c.hitL.position.set(x, y + .7, z); c.fx.hitI = 110; c.fx.shake = .22; c.fx.flash = .5;
    c.scratch(ux * 4.9, uz * 4.9, Math.atan2(uz, ux) + 1.57, 1); c.scratch(ux * 5.1, uz * 5.1, Math.atan2(uz, ux) + 1.57, 1); c.dress.pulse(x, z, 3); c.dress.cheer(1.25);
    c.audio.play('big0', 1, .6); if (e.edge) c.audio.play('ooh', .9, .9); c.ringAt(x, y - .78, z, 1.5);
  }

  function ringCam(dt) {
    const { L, ux, uz, K = c.K } = R, r = c.rigs[L.i], port = c.cam.aspect < 1, D = port ? 6.8 : 5, s = R.side * .62;
    // look out over the rim from inside the bowl, a little to the side so the flight reads as an arc
    const ox = ux * Math.cos(s) - uz * Math.sin(s), oz = uz * Math.cos(s) + ux * Math.sin(s);
    let tx, ty, tz; if (R.t < R.T0) { const l = at(R.t).h.s[L.i]; tx = l.x; tz = l.z; ty = K.BOWL(Math.hypot(tx, tz)) + .1; } else { tx = r.g.position.x; ty = Math.max(r.g.position.y, -.4); tz = r.g.position.z; R.ping -= dt; if (R.ping <= 0 && R.post < 1.3) { R.ping = .32; c.ringAt(ux * 5.2, K.BOWL(5.2) - .78, uz * 5.2, 1.2); } }
    const k = R.t < R.T0 ? 0 : ease(cl(R.post / 1.2)), back = D * (1 - .25 * k), cx = tx - ox * back, cz = tz - oz * back, cr = Math.hypot(cx, cz), lim = 4.6;
    const sc = cr > lim ? lim / cr : 1; c.wp.set(cx * sc, K.BOWL(Math.min(cr, lim)) + (port ? 1.9 : 1.25) + .6 * k, cz * sc); c.wt.set(tx, ty + .1 - .3 * k, tz);
  }

  function spinCam(dt) {
    const { L, W, T0, K = c.K } = R, l = at(Math.min(R.t, T0)).h.s[L.i], w = at(Math.min(R.t, T0)).h.s[W.i], port = c.cam.aspect < 1;
    // close and low on the loser, the winner still spinning behind it
    let dx = l.x - w.x, dz = l.z - w.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    const k = ease(cl((R.t - (T0 - 1.2)) / 1.1)), a = (.75 - .25 * k + R.post * .12) * R.side, D = (port ? 5 : 4.2) - (port ? 1 : .6) * k;
    let cx = l.x + (dx * Math.cos(a) - dz * Math.sin(a)) * D, cz = l.z + (dz * Math.cos(a) + dx * Math.sin(a)) * D; const cr = Math.hypot(cx, cz); if (cr > 4.7) { cx *= 4.7 / cr; cz *= 4.7 / cr; }
    // Near the rim the clamped camera can sit inside the losing top. Pull up
    // and around the tangent, keeping the rim in the foreground.
    const short = Math.max(0, 3.6 - Math.hypot(cx - l.x, cz - l.z));
    const radius = Math.hypot(l.x, l.z) || 1;
    cx -= l.z / radius * short * R.side; cz += l.x / radius * short * R.side;
    c.wp.set(cx, K.BOWL(Math.hypot(cx, cz)) + (port ? 1.45 : 1.1) - .25 * k + short * .85, cz); c.wt.set(lerp(l.x, w.x, .12), K.BOWL(Math.hypot(l.x, l.z)) + .05, lerp(l.z, w.z, .12));
    if (!R.ooh && R.t > T0 - .75) { R.ooh = true; c.audio.play('ooh', .75, .9); c.dress.cheer(.9); }
    const r = c.rigs[L.i]; if (!R.thud && r.dead && r.dt > 1.0) { R.thud = true; const y = K.BOWL(Math.hypot(l.x, l.z)); c.audio.hit(1, 0); c.audio.play('big2', .55, .7); c.sparks.userData.emit(l.x, y - .5, l.z, 22); c.ringAt(l.x, y - .9, l.z, 1.6); c.fx.shake = .12; c.dress.cheer(1.25); c.audio.play('cheer', .6); }
  }

  return { edge, replay, step, clearCaption: () => cap.replaceChildren() };
}
