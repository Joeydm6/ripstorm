// Ripstorm fight simulation. No rendering, fixed time step, all luck comes from one seed.
export const DT = 1 / 120, RIM = 4.3 * 1.26, WIDE = 1.26, TOP_R = 1.08;
export const BOWLS = { platform: { slope: .24, fric: .16, rim: 3.6 },
  // arena character: slope pulls to the middle, fric slows, rim is the ring out speed, rough kicks sideways at random, shake adds wobble, ridge [radius, width, push]
  rime: { slope: .24, fric: .16, rim: 3.6, ridge: [3.3, .2, .12] }, reef: { slope: .24, fric: .2, rim: 3.6, rough: .9 }, sinkhole: { slope: .255, fric: .165, rim: 3.75 }, deck: { slope: .24, fric: .165, rim: 3.58 } };
// mass, attack, defence, stamina loss, tip grip (how hard it hunts), clamp (burst resistance), core
export const TYPES = {
  aanval: {"name": "Shearbolt", "style": "Attack", "mass": 1.112, "atk": 1.124, "def": 0.835, "loss": 0.995, "grip": 1.397, "clamp": 1.014, "core": "discharge"},
  verdediging: {"name": "Breakwater", "style": "Defense", "mass": 1.19, "atk": 0.92, "def": 1.049, "loss": 1.001, "grip": 0.592, "clamp": 1.062, "core": "pulse"},
  uithouding: {"name": "Barometer", "style": "Stamina", "mass": 1.146, "atk": 0.815, "def": 0.99, "loss": 0.908, "grip": 0.646, "clamp": 1.054, "core": "pulse"},
  balans: {"name": "Crosswind", "style": "Balance", "mass": 1.137, "atk": 0.955, "def": 0.945, "loss": 0.932, "grip": 0.98, "clamp": 0.994, "core": "discharge"}
};
export const G = {"seek": 1.689, "rimHit": 0.881, "kick": 1.382, "spinDmg": 1.021, "burst": 0.812, "decay": 1.534, "lunge": 0.458, "drive": 0.496, "bounce": 0.787};
export const NEUTRAL = { weight: 0, clamp: 0, tip: 0 }; // each -1, 0 or 1
// Applied only when an entry carries maintenance data. Ordinary, live and friend
// entries omit it, so their numbers and seeded outcomes stay exactly the same.
export const MATERIALS = {
  steel: { n: 'Steel', c: '#b9c8c8', short: 'steady' },
  brass: { n: 'Brass', c: '#e5b55d', short: '+ attack', atk: 1.04, grip: 1.02, clamp: .99 },
  titanium: { n: 'Titanium', c: '#9eb6c5', short: '+ spin', mass: .97, loss: .97, def: 1.01 },
  polymer: { n: 'Polymer', c: '#6ff0e2', short: '+ grip', mass: .98, grip: 1.05, clamp: 1.04, atk: .99 }
};
export function mulberry(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const cl = (x, a, b) => x < a ? a : x > b ? b : x;
// every part carries a share of its family's character, so a full set equals the family
export const SLOTS = ['kern', 'slagring', 'frame', 'schijf', 'hoogtestuk', 'punt'];
export const SHARE = { atk: { slagring: .7, frame: .1, kern: .1, hoogtestuk: .1 }, def: { slagring: .4, hoogtestuk: .3, frame: .3 }, loss: { schijf: .5, punt: .4, slagring: .1 }, grip: { punt: .85, hoogtestuk: .15 }, clamp: { frame: .6, kern: .2, slagring: .2 }, mass: { schijf: .6, slagring: .4 } };
// keeps mixed builds fair: strong parts cost a little spin
// evens out the four complete families, which are the starter tops
export const SET = { aanval: .015, verdediging: .03, uithouding: -.04, balans: .03 };
export const COST = {"kern":{"aanval":-0.134,"verdediging":0.047,"uithouding":0.067,"balans":0.02},"slagring":{"aanval":-0.105,"verdediging":-0.06,"uithouding":0.22,"balans":-0.055},"frame":{"aanval":-0.058,"verdediging":0.047,"uithouding":0.025,"balans":-0.014},"schijf":{"aanval":-0.064,"verdediging":-0.05,"uithouding":0.125,"balans":-0.012},"hoogtestuk":{"aanval":-0.06,"verdediging":-0.011,"uithouding":-0.033,"balans":0.104},"punt":{"aanval":-0.075,"verdediging":-0.064,"uithouding":0.076,"balans":0.063}};
export const fullSet = t => Object.fromEntries(SLOTS.map(s => [s, t]));
export function baseStats(build, raw) { const b = typeof build === 'string' ? fullSet(build) : build, o = { core: TYPES[b.kern].core }; for (const k in SHARE) { o[k] = 0; for (const s in SHARE[k]) o[k] += SHARE[k][s] * TYPES[b[s]][k]; } let c = 0; for (const s of SLOTS) c += COST[s]?.[b[s]] || 0; if (SLOTS.every(s => b[s] === b.kern)) c += SET[b.kern]; if (!raw) o.loss *= Math.exp(c); return o; }
export function makeStats(type, tune = NEUTRAL, maintenance = null) {
  const t = baseStats(type), w = tune.weight, c = tune.clamp, p = tune.tip;
  const s = { ...t, loss: t.loss * (1 - .05 * w) * (1 + .05 * p), atk: t.atk * (1 - .05 * w), def: t.def * (1 - .05 * c), clamp: t.clamp * (1 + .16 * c), grip: t.grip * (1 + .28 * p) };
  if (!maintenance) return s;
  for (const stat in SHARE) {
    let strength = 0, material = 0, hasMaterial = false;
    for (const slot in SHARE[stat]) { const share = SHARE[stat][slot], wear = maintenance.condition?.[slot] ?? 1, mat = MATERIALS[maintenance.material?.[slot]] || MATERIALS.steel, partStrength = wear >= .7 ? 1 : 1 - .15 * (.7 - wear) / .7; strength += share * partStrength; material += share * (mat[stat] ?? 1); hasMaterial ||= mat !== MATERIALS.steel; }
    s[stat] *= stat === 'loss' ? 1 / strength : strength;
    if (hasMaterial) s[stat] *= material;
  }
  return s;
}
// launch: { power 0..1, straight 0..1, tilt 0..1, pos -1..1 }, side +1 (near) or -1 (far)
export function createFight(entries, seed, bowl = 'platform') {
  const R = mulberry(seed), B = BOWLS[bowl], n = entries.length;
  const tops = entries.map((e, i) => {
    const s = makeStats(e.type, e.tune, e.maintenance), b = typeof e.type === 'string' ? fullSet(e.type) : e.type, L = b === 0 ? e.launch : e.launch, keel = b.hoogtestuk === 'balans', base = Math.PI / 2 + (n === 2 ? i * Math.PI : i * 2 * Math.PI / n), a = base - L.pos * .7 * (i === 0 ? 1 : -1), r = 3.5;
    const x = r * Math.cos(a), z = r * Math.sin(a), v = 2.2 + 3.0 * L.power + 1.5 * L.tilt, d = i % 2 ? 1 : 1;
    // launch direction: mostly along the bowl, tilt turns it toward the middle
    const inn = .25 + .75 * L.tilt, tan = 1 - .55 * L.tilt, q = Math.hypot(inn, tan);
    return { i, s, b, use: { kern: 0, slagring: 0, frame: 0, schijf: 0, hoogtestuk: keel ? 1 : 0, punt: 0 }, dealt: 0, taken: 0, nHit: 0, blocks: 2, px: x, pz: z, team: e.team ?? i, x, z, vx: (-Math.cos(a) * inn - Math.sin(a) * tan * d) / q * v, vz: (-Math.sin(a) * inn + Math.cos(a) * tan * d) / q * v,
      spin: .85 + .15 * L.power * (.6 + .4 * L.straight), wob: keel ? 0 : .2 * (1 - L.straight), hp: 1, charge: 0, used: false, pulses: 0, nextPulse: 3 + R() * 2, saved: false, tiltK: keel ? 0 : L.tilt, alive: true, out: null, dash: 0, shield: 0, hitT: -9, next: .35 + R() * .3, charge2: 0, y: 0, vy: 0 };
  });
  return { t: 0, tops, R, B, events: [], over: false, winner: null, cause: null, lastHit: {}, surge: 5 + R() * 5 };
}
export function step(F) {
  const { tops, R, B } = F; F.t += DT; for (const T of tops) { T.px = T.x; T.pz = T.z; } const ev = (o) => { o.t = F.t; F.events.push(o); };
  const late = Math.max(0, F.t - 18), late2 = Math.max(0, F.t - 23); // rounds never drag on
  if (F.t > F.surge) { F.surge = F.t + 9 + R() * 8; const a = tops.filter(t => t.alive); if (a.length > 1 && R() < .6) { const lo = a.reduce((p, q) => q.spin < p.spin ? q : p), up = R() < STORM.trail, t = up ? lo : a.filter(q => q !== lo)[R() * (a.length - 1) | 0]; t.spin = Math.min(1, t.spin + STORM.surge); t.wob *= .5; ev({ k: 'surge', i: t.i, x: t.x, z: t.z, trail: up }); } }
  for (const T of tops) {
    if (!T.alive) continue; const s = T.s, b = T.b, tired = 1 + (b.schijf === 'balans' ? late2 : late) * .12, coneLow = b.punt === 'balans' && T.spin < .5, grip = s.grip * (coneLow ? .5 : 1), lossK = (b.punt === 'uithouding' ? TRAIT.needle : 1) * (coneLow ? TRAIT.cone : 1); if (coneLow) T.use.punt = 1; if (b.schijf === 'balans' && late > 0 && !late2) T.use.schijf = late; const r = Math.hypot(T.x, T.z) || 1e-6, nx = T.x / r, nz = T.z / r, v = Math.hypot(T.vx, T.vz);
    // spin decay, faster when it wobbles or races around on a grippy tip
    T.spin -= DT * G.decay * lossK * (.0165 * s.loss * (1 + .5 * T.tiltK * .5) + .0045 * T.wob + .0011 * v * s.grip) * tired; T.wob = Math.max(0, T.wob - DT * (b.hoogtestuk === 'balans' ? .34 : .16) * T.spin);
    const g = 9.8 * B.slope * r / WIDE * .9; T.vx -= nx * g * DT; T.vz -= nz * g * DT;
    if (B.ridge) { const d = r - B.ridge[0], w = B.ridge[1]; if (d * d < w * w) { const k = B.ridge[2] * Math.sign(d) * (1 - Math.abs(d) / w) * DT; T.vx += nx * k; T.vz += nz * k; } } if (B.rough && R() < DT * 6) { const a = R() * 6.283, k = B.rough * (.5 + R()); T.vx += Math.cos(a) * k; T.vz += Math.sin(a) * k; } if (B.shake && R() < DT * 4) T.wob = Math.min(1, T.wob + B.shake * R());
    // the tip bites and drives the top around the bowl
    const dr = G.drive * grip * T.spin * 2.0 * (r < 4.3 ? 1 : .35); T.vx += -nz * dr * DT; T.vz += nx * dr * DT;
    if (T.spin > .12) { let o = null, bd = 99; for (const u of tops) if (u.alive && u.team !== T.team) { const d = Math.hypot(u.x - T.x, u.z - T.z); if (d < bd) { bd = d; o = u; } } if (o) { const h = G.seek * (.75 + .55 * grip) * (.45 + T.spin); T.vx += (o.x - T.x) / bd * h * DT; T.vz += (o.z - T.z) / bd * h * DT;
      // every top regularly throws itself at its rival; grippy tips do it more often and harder
      T.next -= DT * (.55 + .6 * grip); if (T.next <= 0 && bd > 2.45) { T.next = .55 + R() * .75; if (b.punt === 'aanval') T.use.punt++; const tri = b.schijf === 'aanval' ? TRAIT.trident : 1; if (tri > 1) T.use.schijf++; const k = G.lunge * tri * (2.6 + 2.3 * grip * T.spin), lead = .16, tx = o.x + o.vx * lead - T.x, tz = o.z + o.vz * lead - T.z, q = Math.hypot(tx, tz) || 1; T.vx = T.vx * .35 + tx / q * k; T.vz = T.vz * .35 + tz / q * k; T.lungeT = F.t; ev({ k: 'lunge', i: T.i, x: T.x, z: T.z }); } } }
    const f = 1 - DT * (B.fric + .32 / (.6 + s.grip)); T.vx *= f; T.vz *= f;
    if (T.dash > 0) T.dash -= DT; if (T.shield > 0) T.shield -= DT;
    if (s.core === 'pulse' && F.t > T.nextPulse && T.pulses < 4 && T.spin > .1) { T.pulses++; T.nextPulse = F.t + 2.8 + R() * 2; T.use.kern++; if (b.kern === 'uithouding') { T.wob = 0; T.spin = Math.min(1, T.spin + TRAIT.pulseHeal + .012); } else { T.wob *= .4; T.spin = Math.min(1, T.spin + .01); T.shield = 1.8; } ev({ k: 'pulse', i: T.i, x: T.x, z: T.z }); }
    if (s.core === 'discharge' && !T.used && T.charge >= 1 && F.t > 3) { let o = null, bd = 99; for (const u of tops) if (u.alive && u.team !== T.team) { const d = Math.hypot(u.x - T.x, u.z - T.z); if (d < bd) { bd = d; o = u; } } if (o && b.kern === 'balans' && bd < 3.6) { T.used = true; T.use.kern++; const k = 6.4 / o.s.def; o.vx += (o.x - T.x) / bd * k; o.vz += (o.z - T.z) / bd * k; o.hitT = F.t; o.spin -= .035; o.wob = Math.min(1, o.wob + .3); T.dealt += .035; ev({ k: 'shock', i: T.i, x: T.x, z: T.z }); } else if (o && b.kern !== 'balans' && bd > 2.3) { T.used = true; T.use.kern++; T.dash = .9; const k = 7.2; T.vx = (o.x - T.x) / bd * k; T.vz = (o.z - T.z) / bd * k; ev({ k: 'discharge', i: T.i, x: T.x, z: T.z }); } }
    T.x += T.vx * DT; T.z += T.vz * DT;
    // rim: slow tops bounce, fast ones fly out
    const r2 = Math.hypot(T.x, T.z); if (r2 > RIM - TOP_R * .55) { const ux = T.x / r2, uz = T.z / r2, vr = T.vx * ux + T.vz * uz; if (vr > 0) { const thr = B.rim * G.rimHit * (T.s.mass * .55 + .45) * (b.hoogtestuk === 'verdediging' ? TRAIT.buoy : 1) * (F.t - T.hitT < .8 || T.dash > 0 ? 1 : 2.2), m = vr / thr; if (m > EDGE.lo) {
        // a top that barely clears the rim can catch the lip and teeter back in; more spin, better odds
        const near = m < EDGE.hi; if (near && R() < EDGE.keep * (.3 + .7 * T.spin) * ((EDGE.hi - m) / (EDGE.hi - EDGE.lo)) ** .6) { T.vx -= ux * vr * 1.12; T.vz -= uz * vr * 1.12; T.vx *= .45; T.vz *= .45; T.spin -= EDGE.cost; T.wob = Math.min(1, T.wob + .35); ev({ k: 'edge', i: T.i, x: T.x, z: T.z, m }); continue; }
        T.alive = false; T.out = 'ringout'; ev({ k: 'ringout', i: T.i, x: T.x, z: T.z, vx: T.vx, vz: T.vz, m, edge: near }); continue; } if (b.hoogtestuk === 'verdediging' && vr > B.rim * G.rimHit * (T.s.mass * .55 + .45)) { T.use.hoogtestuk++; ev({ k: 'trait', i: T.i, s: 'hoogtestuk', x: T.x, z: T.z }); } T.vx -= ux * vr * 1.55; T.vz -= uz * vr * 1.55; T.spin -= .003 * vr; if (vr > 1) ev({ k: 'rim', i: T.i, x: T.x, z: T.z, p: vr }); } }
    if (T.spin < .14 && !T.saved) { T.saved = true; const gy = b.frame === 'balans'; if (R() < (gy ? TRAIT.gyro : TRAIT.save)) { if (gy) T.use.frame++; T.spin += gy ? .08 : .055; T.wob = 0; ev({ k: 'save', i: T.i, x: T.x, z: T.z }); } }
    if (T.spin <= .035) { T.alive = false; T.out = 'spinout'; ev({ k: 'spinout', i: T.i, x: T.x, z: T.z }); }
  }
  for (let a = 0; a < tops.length; a++) for (let b = a + 1; b < tops.length; b++) {
    const A = tops[a], C = tops[b]; if (!A.alive || !C.alive) continue; const dx = C.x - A.x, dz = C.z - A.z, d = Math.hypot(dx, dz) || 1e-6; if (d >= TOP_R * 2) continue;
    const nx = dx / d, nz = dz / d, ov = TOP_R * 2 - d, mA = A.s.mass, mC = C.s.mass, tot = mA + mC; A.x -= nx * ov * mC / tot; A.z -= nz * ov * mC / tot; C.x += nx * ov * mA / tot; C.z += nz * ov * mA / tot;
    const vn = (A.vx - C.vx) * nx + (A.vz - C.vz) * nz; if (vn <= 0) continue; const key = a * 9 + b; if (F.t - (F.lastHit[key] ?? -1) < .12) { const j = vn * mA * mC / tot * 1.2; A.vx -= nx * j / mA; A.vz -= nz * j / mA; C.vx += nx * j / mC; C.vz += nz * j / mC; continue; } F.lastHit[key] = F.t; A.hitT = C.hitT = F.t;
    // sweet spot: visible luck
    const roll = T => { const r = R(), base = .1 + .05 * (T.s.atk - 1), rz = T.b.frame === 'aanval' ? TRAIT.razor : 0, w = .8 + R() * .4; T.nHit++; let m = w; if (r < base + rz) { m = T.b.slagring === 'aanval' ? TRAIT.talon : TRAIT.crit; if (r >= base) T.use.frame++; if (T.b.slagring === 'aanval') T.use.slagring++; T.crit = true; } else T.crit = false; if (T.b.slagring === 'balans' && T.nHit % 3 === 0) { m *= TRAIT.hammer; T.use.slagring++; } return m; }, cA = roll(A), cC = roll(C);
    const dA = A.dash > 0 ? 1.7 : 1, dC = C.dash > 0 ? 1.7 : 1, hA = A.s.atk * A.spin * cA * dA, hC = C.s.atk * C.spin * cC * dC, sA = A.shield > 0 ? .55 : 1, sC = C.shield > 0 ? .55 : 1;
    const e = 1.5 + .45 * G.bounce, j = vn * e * mA * mC / tot, knock = T => (T.b.schijf === 'verdediging' ? TRAIT.anchor : 1) * (T.b.punt === 'verdediging' ? TRAIT.ball : T.b.punt === 'uithouding' ? 1.1 : 1), fang = T => T.b.hoogtestuk === 'aanval' ? TRAIT.fang : 1, kC = G.kick * (.95 * hA + .25 * hC) * sC / C.s.def * knock(C) * fang(A), kA = G.kick * (.95 * hC + .25 * hA) * sA / A.s.def * knock(A) * fang(C); for (const T of [A, C]) { if (T.b.schijf === 'verdediging') T.use.schijf++; if (T.b.hoogtestuk === 'aanval') T.use.hoogtestuk++; if (T.b.punt === 'verdediging') T.use.punt++; }
    A.vx -= nx * (j / mA + kA); A.vz -= nz * (j / mA + kA); C.vx += nx * (j / mC + kC); C.vz += nz * (j / mC + kC); const tw = .5 * (A.spin + C.spin); A.vx += nz * tw * .9; A.vz -= nx * tw * .9; C.vx -= nz * tw * .9; C.vz += nx * tw * .9;
    const im = .5 + vn * .32, soak = (T, d) => { if (T.b.frame === 'verdediging' && T.blocks > 0 && d > .9) { T.blocks--; T.use.frame++; ev({ k: 'trait', i: T.i, s: 'frame', x: T.x, z: T.z }); return d * TRAIT.bulk; } if (T.b.frame === 'uithouding' && R() < TRAIT.halo) { T.use.frame++; return d * .3; } return d; };
    let dmgC = soak(C, hA * im * sC / C.s.def), dmgA = soak(A, hC * im * sA / A.s.def); if (A.b.slagring === 'verdediging') { dmgC += dmgA * TRAIT.reflect; A.use.slagring += dmgA * TRAIT.reflect; } if (C.b.slagring === 'verdediging') { dmgA += dmgC * TRAIT.reflect; C.use.slagring += dmgC * TRAIT.reflect; }
    for (const [T, o] of [[A, C], [C, A]]) if (T.b.slagring === 'uithouding') { const q = Math.min(TRAIT.steal, o.spin * .02); T.spin = Math.min(1, T.spin + q); o.spin -= q * .6; T.use.slagring += q; }
    const fl = T => T.b.schijf === 'uithouding' ? TRAIT.fly : 1, ms = T => T.b.hoogtestuk === 'uithouding' ? TRAIT.mast : 1, sl0 = [A.spin, C.spin]; C.spin -= fl(C) * G.spinDmg * (.0135 * dmgC + .002); A.spin -= fl(A) * G.spinDmg * (.0135 * dmgA + .002); if (fl(A) < 1) A.use.schijf += .2 / .8 * (sl0[0] - A.spin); if (fl(C) < 1) C.use.schijf += .2 / .8 * (sl0[1] - C.spin); if (ms(A) < 1) A.use.hoogtestuk += dmgA; if (ms(C) < 1) C.use.hoogtestuk += dmgC; A.dealt += dmgC; C.dealt += dmgA; A.taken += dmgA; C.taken += dmgC; C.hp -= G.burst * .043 * ms(C) * dmgC / C.s.clamp; A.hp -= G.burst * .043 * ms(A) * dmgA / A.s.clamp; C.wob = Math.min(1, C.wob + .16 * dmgC); A.wob = Math.min(1, A.wob + .16 * dmgA); A.charge += .08 + .04 * dmgA; C.charge += .08 + .04 * dmgC;
    const p = Math.max(dmgA, dmgC); ev({ k: 'hit', x: (A.x + C.x) / 2, z: (A.z + C.z) / 2, nx, nz, p, crit: A.crit || C.crit, by: dmgC > dmgA ? a : b, dash: dA > 1 || dC > 1 });
    for (const T of [A, C]) if (T.hp <= 0 && T.alive) { T.alive = false; T.out = 'burst'; ev({ k: 'burst', i: T.i, x: T.x, z: T.z }); }
  }
  const teams = new Set(tops.filter(t => t.alive).map(t => t.team));
  if (teams.size <= 1) { F.over = true; F.winner = teams.size ? [...teams][0] : null; const L = tops.filter(t => !t.alive).at(-1); const last = F.events.filter(e => ['ringout', 'burst', 'spinout'].includes(e.k)).at(-1); F.cause = last.k; if (F.winner === null) { const s = tops.slice().sort((a, b) => b.spin - a.spin); F.winner = s[0].team; F.cause = 'spinout'; } }
  return F;
}
// what each part does by itself, beyond its share of the stats
export const TRAIT = { pulseHeal: .02, crit: 1.75, talon: 2.1, reflect: .13, steal: .007, hammer: 1.55, razor: .07, bulk: .5, halo: .18, save: .33, gyro: .8, trident: 1.12, anchor: .76, fly: .8, fang: 1.13, buoy: 1.32, mast: .78, ball: .88, needle: .9, cone: .82 };
export const POINTS = { spinout: 1, ringout: 2, burst: 2 };
// finishes: ring outs start at lo times the rim threshold, up to hi a top may catch the lip (edge catch)
export const EDGE = { lo: .75, hi: 1.6, keep: 1, cost: .02 };
// the storm surge mostly feeds the top that is behind on spin, so rounds can turn
export const STORM = { trail: .75, surge: .07 };
export function cpuLaunch(R, skill = .6) { return { power: cl(.55 + skill * .35 + (R() - .5) * .3, .2, 1), straight: cl(.6 + skill * .3 + (R() - .5) * .3, .1, 1), tilt: R(), pos: R() * 2 - 1 }; }
export function runFight(entries, seed, bowl) { const F = createFight(entries, seed, bowl); let g = 0; while (!F.over && g++ < 120 * 120) step(F); return F; }
