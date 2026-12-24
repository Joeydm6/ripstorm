// Ripstorm fight simulation. No rendering, fixed time step, all luck comes from one seed.
export const DT = 1 / 120, RIM = 4.3 * 1.26, WIDE = 1.26, TOP_R = 1.08;
export const BOWLS = { platform: { slope: .24, fric: .16, rim: 3.6 } };
// mass, attack, defence, stamina loss, tip grip (how hard it hunts), clamp (burst resistance), core
export const TYPES = {
  aanval: {"name": "Shearbolt", "style": "Attack", "mass": 1.103, "atk": 1.26, "def": 0.794, "loss": 1.096, "grip": 1.609, "clamp": 1.012, "core": "discharge"},
  verdediging: {"name": "Breakwater", "style": "Defense", "mass": 1.182, "atk": 0.884, "def": 1.098, "loss": 1.104, "grip": 0.454, "clamp": 0.968, "core": "pulse"},
  uithouding: {"name": "Barometer", "style": "Stamina", "mass": 1.13, "atk": 0.727, "def": 1.035, "loss": 0.921, "grip": 0.535, "clamp": 1.093, "core": "pulse"},
  balans: {"name": "Crosswind", "style": "Balance", "mass": 1.232, "atk": 1.081, "def": 0.851, "loss": 0.799, "grip": 1.016, "clamp": 0.988, "core": "discharge"}
};
export const G = {"seek": 2.006, "rimHit": 0.796, "kick": 1.57, "spinDmg": 1.001, "burst": 0.812, "decay": 1.306, "lunge": 0.458, "drive": 0.414, "bounce": 0.897};
export const NEUTRAL = { weight: 0, clamp: 0, tip: 0 }; // each -1, 0 or 1
export function mulberry(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const cl = (x, a, b) => x < a ? a : x > b ? b : x;
// every part carries a share of its family's character, so a full set equals the family
export const SLOTS = ['kern', 'slagring', 'frame', 'schijf', 'hoogtestuk', 'punt'];
export const SHARE = { atk: { slagring: .7, frame: .1, kern: .1, hoogtestuk: .1 }, def: { slagring: .4, hoogtestuk: .3, frame: .3 }, loss: { schijf: .5, punt: .4, slagring: .1 }, grip: { punt: .85, hoogtestuk: .15 }, clamp: { frame: .6, kern: .2, slagring: .2 }, mass: { schijf: .6, slagring: .4 } };
// keeps mixed builds fair: strong parts cost a little spin
// evens out the four complete families, which are the starter tops
export const SET = { aanval: .035, verdediging: -.065, uithouding: 0, balans: -.035 };
export const COST = {"kern":{"aanval":-0.101,"verdediging":0.125,"uithouding":0.116,"balans":-0.14},"slagring":{"aanval":0.15,"verdediging":-0.026,"uithouding":-0.157,"balans":0.057},"frame":{"aanval":-0.02,"verdediging":0.042,"uithouding":0.011,"balans":-0.033},"schijf":{"aanval":-0.068,"verdediging":-0.061,"uithouding":0.028,"balans":0.101},"hoogtestuk":{"aanval":-0.024,"verdediging":0.04,"uithouding":0.009,"balans":-0.025},"punt":{"aanval":-0.052,"verdediging":-0.024,"uithouding":0.047,"balans":0.055}};
export const fullSet = t => Object.fromEntries(SLOTS.map(s => [s, t]));
export function baseStats(build) { const b = typeof build === 'string' ? fullSet(build) : build, o = { core: TYPES[b.kern].core }; for (const k in SHARE) { o[k] = 0; for (const s in SHARE[k]) o[k] += SHARE[k][s] * TYPES[b[s]][k]; } let c = 0; for (const s of SLOTS) c += COST[s]?.[b[s]] || 0; if (SLOTS.every(s => b[s] === b.kern)) c += SET[b.kern]; o.loss *= Math.exp(c); return o; }
export function makeStats(type, tune = NEUTRAL) {
  const t = baseStats(type), w = tune.weight, c = tune.clamp, p = tune.tip;
  return { ...t, loss: t.loss * (1 - .05 * w) * (1 + .05 * p), atk: t.atk * (1 - .05 * w), def: t.def * (1 - .05 * c), clamp: t.clamp * (1 + .16 * c), grip: t.grip * (1 + .28 * p) };
}
// launch: { power 0..1, straight 0..1, tilt 0..1, pos -1..1 }, side +1 (near) or -1 (far)
export function createFight(entries, seed, bowl = 'platform') {
  const R = mulberry(seed), B = BOWLS[bowl], n = entries.length;
  const tops = entries.map((e, i) => {
    const s = makeStats(e.type, e.tune), L = e.launch, base = Math.PI / 2 + (n === 2 ? i * Math.PI : i * 2 * Math.PI / n), a = base - L.pos * .7 * (i === 0 ? 1 : -1), r = 3.5;
    const x = r * Math.cos(a), z = r * Math.sin(a), v = 2.2 + 3.0 * L.power + 1.5 * L.tilt, d = i % 2 ? 1 : 1;
    // launch direction: mostly along the bowl, tilt turns it toward the middle
    const inn = .25 + .75 * L.tilt, tan = 1 - .55 * L.tilt, q = Math.hypot(inn, tan);
    return { i, s, team: e.team ?? i, x, z, vx: (-Math.cos(a) * inn - Math.sin(a) * tan * d) / q * v, vz: (-Math.sin(a) * inn + Math.cos(a) * tan * d) / q * v,
      spin: .85 + .15 * L.power * (.6 + .4 * L.straight), wob: .2 * (1 - L.straight), hp: 1, charge: 0, used: false, pulses: 0, nextPulse: 3 + R() * 2, saved: false, tiltK: L.tilt, alive: true, out: null, dash: 0, shield: 0, hitT: -9, next: .35 + R() * .3, charge2: 0, y: 0, vy: 0 };
  });
  return { t: 0, tops, R, B, events: [], over: false, winner: null, cause: null, lastHit: {}, surge: 5 + R() * 5 };
}
export function step(F) {
  const { tops, R, B } = F; F.t += DT; const ev = (o) => { o.t = F.t; F.events.push(o); };
  const tired = 1 + Math.max(0, F.t - 18) * .12; // rounds never drag on
  if (F.t > F.surge) { F.surge = F.t + 9 + R() * 8; const a = tops.filter(t => t.alive); if (a.length > 1 && R() < .6) { const t = a[R() * a.length | 0]; t.spin = Math.min(1, t.spin + .07); t.wob *= .5; ev({ k: 'surge', i: t.i, x: t.x, z: t.z }); } }
  for (const T of tops) {
    if (!T.alive) continue; const s = T.s, r = Math.hypot(T.x, T.z) || 1e-6, nx = T.x / r, nz = T.z / r, v = Math.hypot(T.vx, T.vz);
    // spin decay, faster when it wobbles or races around on a grippy tip
    T.spin -= DT * G.decay * (.0165 * s.loss * (1 + .5 * T.tiltK * .5) + .0045 * T.wob + .0011 * v * s.grip) * tired; T.wob = Math.max(0, T.wob - DT * .16 * T.spin);
    const g = 9.8 * B.slope * r / WIDE * .9; T.vx -= nx * g * DT; T.vz -= nz * g * DT;
    // the tip bites and drives the top around the bowl
    const dr = G.drive * s.grip * T.spin * 2.0 * (r < 4.3 ? 1 : .35); T.vx += -nz * dr * DT; T.vz += nx * dr * DT;
    if (T.spin > .12) { let o = null, bd = 99; for (const u of tops) if (u.alive && u.team !== T.team) { const d = Math.hypot(u.x - T.x, u.z - T.z); if (d < bd) { bd = d; o = u; } } if (o) { const h = G.seek * (.75 + .55 * s.grip) * (.45 + T.spin); T.vx += (o.x - T.x) / bd * h * DT; T.vz += (o.z - T.z) / bd * h * DT;
      // every top regularly throws itself at its rival; grippy tips do it more often and harder
      T.next -= DT * (.55 + .6 * s.grip); if (T.next <= 0 && bd > 2.45) { T.next = .55 + R() * .75; const k = G.lunge * (2.6 + 2.3 * s.grip * T.spin), lead = .16, tx = o.x + o.vx * lead - T.x, tz = o.z + o.vz * lead - T.z, q = Math.hypot(tx, tz) || 1; T.vx = T.vx * .35 + tx / q * k; T.vz = T.vz * .35 + tz / q * k; T.lungeT = F.t; ev({ k: 'lunge', i: T.i, x: T.x, z: T.z }); } } }
    const f = 1 - DT * (B.fric + .32 / (.6 + s.grip)); T.vx *= f; T.vz *= f;
    if (T.dash > 0) T.dash -= DT; if (T.shield > 0) T.shield -= DT;
    if (s.core === 'pulse' && F.t > T.nextPulse && T.pulses < 4 && T.spin > .1) { T.pulses++; T.nextPulse = F.t + 2.8 + R() * 2; T.wob *= .3; T.spin = Math.min(1, T.spin + .018); T.shield = 1.6; ev({ k: 'pulse', i: T.i, x: T.x, z: T.z }); }
    if (s.core === 'discharge' && !T.used && T.charge >= 1 && F.t > 3) { let o = null, bd = 99; for (const u of tops) if (u.alive && u.team !== T.team) { const d = Math.hypot(u.x - T.x, u.z - T.z); if (d < bd) { bd = d; o = u; } } if (o && bd > 2.3) { T.used = true; T.dash = .9; const k = 7.2; T.vx = (o.x - T.x) / bd * k; T.vz = (o.z - T.z) / bd * k; ev({ k: 'discharge', i: T.i, x: T.x, z: T.z }); } }
    T.x += T.vx * DT; T.z += T.vz * DT;
    // rim: slow tops bounce, fast ones fly out
    const r2 = Math.hypot(T.x, T.z); if (r2 > RIM - TOP_R * .55) { const ux = T.x / r2, uz = T.z / r2, vr = T.vx * ux + T.vz * uz; if (vr > 0) { if (vr > B.rim * G.rimHit * (T.s.mass * .55 + .45) * (F.t - T.hitT < .8 || T.dash > 0 ? 1 : 2.2)) { T.alive = false; T.out = 'ringout'; ev({ k: 'ringout', i: T.i, x: T.x, z: T.z, vx: T.vx, vz: T.vz }); continue; } T.vx -= ux * vr * 1.55; T.vz -= uz * vr * 1.55; T.spin -= .003 * vr; if (vr > 1) ev({ k: 'rim', i: T.i, x: T.x, z: T.z, p: vr }); } }
    if (T.spin < .14 && !T.saved) { T.saved = true; if (R() < .33) { T.spin += .055; T.wob = 0; ev({ k: 'save', i: T.i, x: T.x, z: T.z }); } }
    if (T.spin <= .035) { T.alive = false; T.out = 'spinout'; ev({ k: 'spinout', i: T.i, x: T.x, z: T.z }); }
  }
  for (let a = 0; a < tops.length; a++) for (let b = a + 1; b < tops.length; b++) {
    const A = tops[a], C = tops[b]; if (!A.alive || !C.alive) continue; const dx = C.x - A.x, dz = C.z - A.z, d = Math.hypot(dx, dz) || 1e-6; if (d >= TOP_R * 2) continue;
    const nx = dx / d, nz = dz / d, ov = TOP_R * 2 - d, mA = A.s.mass, mC = C.s.mass, tot = mA + mC; A.x -= nx * ov * mC / tot; A.z -= nz * ov * mC / tot; C.x += nx * ov * mA / tot; C.z += nz * ov * mA / tot;
    const vn = (A.vx - C.vx) * nx + (A.vz - C.vz) * nz; if (vn <= 0) continue; const key = a * 9 + b; if (F.t - (F.lastHit[key] ?? -1) < .12) { const j = vn * mA * mC / tot * 1.2; A.vx -= nx * j / mA; A.vz -= nz * j / mA; C.vx += nx * j / mC; C.vz += nz * j / mC; continue; } F.lastHit[key] = F.t; A.hitT = C.hitT = F.t;
    // sweet spot: visible luck
    const pA = .1 + .05 * (A.s.atk - 1), pC = .1 + .05 * (C.s.atk - 1), cA = R() < pA ? 1.75 : .8 + R() * .4, cC = R() < pC ? 1.75 : .8 + R() * .4;
    const dA = A.dash > 0 ? 1.7 : 1, dC = C.dash > 0 ? 1.7 : 1, hA = A.s.atk * A.spin * cA * dA, hC = C.s.atk * C.spin * cC * dC, sA = A.shield > 0 ? .55 : 1, sC = C.shield > 0 ? .55 : 1;
    const e = 1.5 + .45 * G.bounce, j = vn * e * mA * mC / tot, kC = G.kick * (.95 * hA + .25 * hC) * sC / C.s.def, kA = G.kick * (.95 * hC + .25 * hA) * sA / A.s.def;
    A.vx -= nx * (j / mA + kA); A.vz -= nz * (j / mA + kA); C.vx += nx * (j / mC + kC); C.vz += nz * (j / mC + kC); const tw = .5 * (A.spin + C.spin); A.vx += nz * tw * .9; A.vz -= nx * tw * .9; C.vx -= nz * tw * .9; C.vz += nx * tw * .9;
    const im = .5 + vn * .32, dmgC = hA * im * sC / C.s.def, dmgA = hC * im * sA / A.s.def; C.spin -= G.spinDmg * (.0135 * dmgC + .002); A.spin -= G.spinDmg * (.0135 * dmgA + .002); C.hp -= G.burst * .043 * dmgC / C.s.clamp; A.hp -= G.burst * .043 * dmgA / A.s.clamp; C.wob = Math.min(1, C.wob + .16 * dmgC); A.wob = Math.min(1, A.wob + .16 * dmgA); A.charge += .08 + .04 * dmgA; C.charge += .08 + .04 * dmgC;
    const p = Math.max(dmgA, dmgC); ev({ k: 'hit', x: (A.x + C.x) / 2, z: (A.z + C.z) / 2, nx, nz, p, crit: cA > 1.5 || cC > 1.5, by: dmgC > dmgA ? a : b, dash: dA > 1 || dC > 1 });
    for (const T of [A, C]) if (T.hp <= 0 && T.alive) { T.alive = false; T.out = 'burst'; ev({ k: 'burst', i: T.i, x: T.x, z: T.z }); }
  }
  const teams = new Set(tops.filter(t => t.alive).map(t => t.team));
  if (teams.size <= 1) { F.over = true; F.winner = teams.size ? [...teams][0] : null; const L = tops.filter(t => !t.alive).at(-1); const last = F.events.filter(e => ['ringout', 'burst', 'spinout'].includes(e.k)).at(-1); F.cause = last.k; if (F.winner === null) { const s = tops.slice().sort((a, b) => b.spin - a.spin); F.winner = s[0].team; F.cause = 'spinout'; } }
  return F;
}
export const POINTS = { spinout: 1, ringout: 2, burst: 2 };
export function cpuLaunch(R, skill = .6) { return { power: cl(.55 + skill * .35 + (R() - .5) * .3, .2, 1), straight: cl(.6 + skill * .3 + (R() - .5) * .3, .1, 1), tilt: R(), pos: R() * 2 - 1 }; }
export function runFight(entries, seed) { const F = createFight(entries, seed); let g = 0; while (!F.over && g++ < 120 * 120) step(F); return F; }
