// Momentum after a match: the victory shot, the crate for drops and level ups, finishes per level, XP and the climb.
// Draws nothing in a fight. Everything here runs on the end screen, in the hall or in menus.
import { createVictory } from './victory.js';
import { portraitSrc } from './portraits.js';
import * as P from './parts.js';
import * as L from './looks.js';
const $ = s => document.querySelector(s), cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = k => 1 - (1 - k) ** 3;
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
export const XPL = 250; // xp per level, matches level() in game.js

// one finish per level: paint, light seams and gem. Looks only, never power.
export const FIN = [[2, 'Arc', '#2f8cff'], [3, 'Volt', '#f5e90a'], [4, 'Seaglass', '#3dffc8'], [5, 'Crimson', '#ff2d4b'], [6, 'Frost', '#e4f9ff'], [7, 'Lime', '#9dff2e'], [8, 'Cobalt', '#2a5bff'], [9, 'Ion', '#18e0ff'], [10, 'Signal', '#ff6a1a'], [11, 'Halogen', '#fff3b0'], [12, 'Chrome', '#ffffff']].map(([lv, n, c]) => ({ lv, n, c }));
const LVSCRAP = 50; // past the last finish a level gives scrap

let c = null, E = null, X = null, crateG = null, beam = null, coachId = 0; // crate group and its light beam, found in the hall
let liveAward = null, victory;
export const celebrating = () => E?.won && E.phase === 'beat';
export function setLiveAward(award) {
  liveAward = award || null;
  if (!award && E) E.pending = false;
  if (award && E?.pending && c.mode === 'end' && c.foe.id === 'live') {
    E.pending = false;
    end(E.won, E.why, true);
  }
}
export function init(ctx) {
  victory = createVictory();
  c = ctx; crateG = c.hall.scene.children.find(o => o.userData && o.userData.core); beam = c.hall.scene.children.find(o => o.material?.uniforms?.a && o.position.y === 6)?.material.uniforms.a || null;
  const me = c.me; me.crates ||= 0; pf(); P.FAM.forEach(a => { new Image().src = `img/slagring-${a}.webp`; }); // the unlock card shows these if (!me.lb) { const s = standing(me); me.lb = { p: s.p, r: s.r }; }
  // the reveal screen and the extra end button live here, so the shared files stay small
  const x = document.createElement('div'); x.className = 'scr'; x.id = 'xr';
  x.innerHTML = '<b id="xt"></b><div id="roll"><div class="win"><div class="trk"></div></div><i class="mk"></i></div><div class="rc"><span class="tag" id="xk"></span><h1 id="xn"></h1><p id="xp"></p><div class="st" id="xs"></div><div id="xl"></div><div class="ac"><button class="go" id="xFit">Fit it now</button><button class="alt" id="xOn">Continue</button></div></div>';
  $('#end').after(x);
  const nx = document.createElement('button'); nx.className = 'go'; nx.id = 'eNx'; $('#end .ac').prepend(nx);
  x.onclick = e => { if (e.target.closest('button')) return; tapCrate(); };
  $('#end').addEventListener('click', e => { if (E && E.phase === 'beat' && !e.target.closest('button')) E.t = Math.max(E.t, E.beat - .02); });
  const fins = document.createElement('div'); fins.id = 'fins'; $('#shop .scrl').append(fins);
  btn('#eNx', () => E?.next && c.start(E.next)); btn('#xOn', () => X?.view === 'look' && (X.part || X.fin || X.lv) ? partCard() : leave()); btn('#xFit', () => { if (X.view === 'look') return wear(); const p = X.part; unhide(); c.shop(p[0], p[1], E?.won && c.foe.id !== 'live' ? 'rematch' : null); });
}
const btn = (s, f) => { $(s).onclick = e => { e.stopPropagation(); c.audio.init(); c.audio.play('tick', .8); f(); }; };

/* ---------- finishes ---------- */
// a gift top arrives with a personal finish: remember it so a level finish never takes it away
function pf() { const me = c.me; if (me.gift && me.build.fin && !me.pfin && !FIN.some(f => f.c === me.build.fin)) me.pfin = me.build.fin; }
export const finsOwned = () => { const lv = c.level(); return [{ n: 'Factory', c: null }, ...(c.me.pfin ? [{ n: 'Personal', c: c.me.pfin }] : []), ...FIN.filter(f => f.lv <= lv)]; };
export function fins() { pf(); const me = c.me, L0 = L.state(me), worn = L.ORDER.map(k => L.get(L.worn(me, k))).filter(Boolean);
  $('#fins').innerHTML = `<h4>Looks <span>Paint, aura, trail and more. Looks only.</span></h4><button class="lkb" id="toLock"><span class="ic">${worn.slice(0, 4).map(i => `<i>${L.icon(i)}</i>`).join('') || '<em>Factory look</em>'}</span><b>Locker</b><small>${L0.own.length} of ${L.ITEMS.length} looks, ${L0.frag} shards</small></button>`;
  $('#toLock').onclick = () => { c.audio.play('tick', .8); c.lock('paint'); }; }

/* ---------- xp ---------- */
const xpOf = xp => ({ lv: 1 + Math.floor(xp / XPL), k: (xp % XPL) / XPL, left: XPL - xp % XPL });
export const xpBar = xp => `<i class="xpb" title="${XPL - xp % XPL} XP to level ${2 + Math.floor(xp / XPL)}"><u style="width:${(xp % XPL) / XPL * 100}%"></u></i>`;

/* ---------- the table: rivals hold their points, beating one puts you above them ---------- */
const RB = r => 400 + Math.round(r.skill * 900);
export function standing(me) { const beat = P.RIVALS.filter(r => me.riv[r.id]?.w), floor = beat.length ? Math.max(...beat.map(RB)) + 15 : 300, p = Math.max(floor, floor + me.w * 15 + me.best * 5 - me.l * 5);
  const rows = P.RIVALS.map(r => ({ id: r.id, n: r.name, t: r.top, p: RB(r) })).concat({ id: 'me', n: me.name, t: me.top, p, me: 1 }).sort((a, b) => b.p - a.p || (a.me ? -1 : 1));
  return { p, r: rows.findIndex(x => x.me) + 1, rows }; }
const rowsHTML = rows => rows.map((r, i) => `<li data-id="${r.id}" class="${r.me ? 'me' : ''}"><b>${i + 1}</b><span>${esc(r.n)}<small>${esc(r.t)}</small></span><em>${r.p}</em></li>`).join('');
export function board() { const me = c.me, s = standing(me), was = me.lb || { p: 300, r: P.RIVALS.length + 1 }, bl = $('#bl'); me.lb = { p: s.p, r: s.r }; c.store();
  $('#bs').innerHTML = [['Won', me.w], ['Lost', me.l], ['Streak', me.streak], ['Best streak', me.best]].map(([a, b]) => `<div><b>${b}</b>${a}</div>`).join('');
  $('#bc')?.remove(); if (!was || (was.r <= s.r && was.p >= s.p)) { bl.innerHTML = rowsHTML(s.rows); return; }
  // replay the climb since the last look: old order first, then every row slides to its new place
  const old = s.rows.map(r => r.me ? { ...r, p: was.p } : r).sort((a, b) => b.p - a.p || (a.me ? -1 : 1)), passed = s.rows.slice(s.r).filter(r => old.findIndex(o => o.id === r.id) < old.findIndex(o => o.me)).map(r => r.n);
  bl.innerHTML = rowsHTML(old); const note = document.createElement('p'); note.id = 'bc'; note.className = 'climb'; note.textContent = passed.length ? `Up ${passed.length}. Passed ${passed.join(', ')}.` : `+${s.p - was.p} points`; bl.before(note);
  setTimeout(() => { if (!bl.isConnected || !$('#board').classList.contains('on')) { bl.innerHTML = rowsHTML(s.rows); return; } const y0 = {}; bl.querySelectorAll('li').forEach(li => y0[li.dataset.id] = li.getBoundingClientRect().top); bl.innerHTML = rowsHTML(s.rows);
    bl.querySelectorAll('li').forEach(li => { const d = y0[li.dataset.id] - li.getBoundingClientRect().top; if (!d) return; li.style.transition = 'none'; li.style.transform = `translateY(${d}px)`; requestAnimationFrame(() => requestAnimationFrame(() => { li.style.transition = ''; li.style.transform = ''; })); });
    const m = bl.querySelector('.me'); m?.classList.add('up'); const em = m?.querySelector('em'); if (em) { let t0 = 0; const run = n => { t0 ||= n; const k = cl((n - t0) / 900); em.textContent = Math.round(was.p + (s.p - was.p) * ease(k)); if (k < 1) requestAnimationFrame(run); }; requestAnimationFrame(run); } if (passed.length) { c.audio.play('lock', .7); c.audio.play('cheer', .35); c.vib(25); } }, 450); }

/* ---------- end of a match ---------- */
export function end(won, why, settling = false) {
  const me = c.me, foe = c.foe, pts = c.pts, i = P.RIVALS.indexOf(foe), v = me.riv[foe.id] ??= { w: 0, l: 0 }, lv0 = c.level(), xp0 = me.xp, st0 = standing(me); pf();
  const live = foe.id === 'live', award = live ? liveAward : null; liveAward = null;
  let part = null, scrap = live ? (award?.scrap ?? 0) : (won ? 60 + Math.round(foe.skill * 50) : 25), gain = live ? (award?.xp ?? 0) : (won ? 100 : 40);
  if (won) {
    if (!settling) { me.w++; v.w++; me.streak++; me.best = Math.max(me.best, me.streak); }
    if (award?.part && c.S.SLOTS.includes(award.part[0]) && P.FAM.includes(award.part[1]) && !c.have(award.part[0], award.part[1])) { part = award.part; me.owned[part[0]].push(part[1]); } else if (!live) { const no = c.S.SLOTS.flatMap(s => P.FAM.filter(a => !c.have(s, a)).map(a => [s, a])), fav = no.filter(([s, a]) => foe.build[s] === a), pool = fav.length ? fav : no; if (pool.length && (me.w <= 6 || Math.random() < .5)) { part = pool[Math.random() * pool.length | 0]; me.owned[part[0]].push(part[1]); } } }
  else if (!settling) { me.l++; v.l++; me.streak = 0; }
  const look = award?.look ? L.grant(me, award.look) : won && !live ? L.roll(me) : null; me.xp += gain; me.scrap += scrap; const lv1 = c.level(); let fin = null, bonus = 0;
  if (lv1 > lv0) { fin = FIN.find(f => f.lv === lv1) || null; if (fin) { fin = { ...fin, on: !me.build.fin || FIN.some(f => f.c === me.build.fin) }; if (fin.on) me.build = { ...me.build, fin: fin.c }; } else { bonus = LVSCRAP; me.scrap += bonus; } }
  const open = k => !k || !!me.riv[P.RIVALS[k - 1].id]?.w, unl = !foe.chapter && !live && won && v.w === 1 && P.RIVALS[i + 1] ? P.RIVALS[i + 1] : null;
  const next = foe.chapter ? (won ? foe.next : null) : won && !live ? unl || P.RIVALS.find((r, k) => r !== foe && open(k) && !me.riv[r.id]?.w) || null : null, st1 = standing(me); c.store();
  const previous = settling ? E : null;
  E = { won, why, pending: live && !award, part, look, scrap, gain, xp0, lv0, lv1, fin, bonus, unl, next, st0, st1, t: 0, ht: 0, phase: 'beat', crate: !!(look || part || lv1 > lv0), a0: null, xpGo: 0 };
  const cup = live ? c.cupStage() : '', final = cup === 'Champion';
  E.beat = previous?.beat ?? (won ? (final ? 4.2 : cup ? 3.2 : 2.8) : 1.5);
  if (previous) {
    // A server award can arrive mid-shot. Keep the same camera and timeline.
    E.t = previous.phase === 'beat' ? previous.t : E.beat;
    E.ht = previous.ht; E.a0 = previous.a0; E.wt = previous.wt;
  }
  const e = $('#end'); e.className = 'scr beat' + (won ? ' won' : ''); $('#et').textContent = won ? 'Victory' : 'Defeat'; $('#et').className = won ? 'won' : '';
  $('#es').textContent = `${pts[0]} to ${pts[1]} against ${foe.name}. ${why}`;
  const x = xpOf(xp0), up = st1.r < st0.r, at = (s, id) => s.rows.findIndex(o => o.id === id), passed = P.RIVALS.filter(r => at(st0, r.id) < st0.r - 1 && at(st1, r.id) > st1.r - 1).map(r => r.name);
  $('#rw').innerHTML = (unl ? `<div class="unl"><figure><img src="img/slagring-${unl.build.slagring}.webp" alt=""></figure><span><small>Rival unlocked</small><b>${esc(unl.name)}</b>${esc(unl.top)}. ${esc(unl.line)}</span></div>` : '')
    + `<div class="xpw"><span>Level <b id="xlv">${x.lv}</b></span><em>+${gain} XP</em><i class="xpb big"><u id="xb" style="width:${x.k * 100}%"></u></i><small id="xto">${x.left} to level ${x.lv + 1}</small></div>`
    + `<div class="chips"><div><b>+${scrap + bonus}</b>Scrap</div><div class="${up ? 'up' : ''}"><b>${up ? `${st0.r}<i>&#9656;</i>${st1.r}` : '#' + st1.r}</b>${passed.length ? `Passed ${esc(passed.join(', '))}` : up || st1.p === st0.p ? 'Rank' : `${st1.p > st0.p ? '+' : '-'}${Math.abs(st1.p - st0.p)} points`}</div></div>`;
  if (E.pending) $('#rw').insertAdjacentHTML('afterbegin', '<p>Waiting for the server to confirm your rewards.</p>');
  const ac = $('#end .ac'), nx = $('#eNx'), re = $('#eRe'), sh = $('#eShop'); ac.classList.toggle('n4', !!next); nx.hidden = !next; if (next) nx.textContent = `Next: ${next.name}`; re.className = next ? 'alt' : 'go';
  sh.textContent = part ? 'Fit it now' : 'Workshop'; sh.onclick = e => { e.stopPropagation(); c.audio.play('tick'); if (part && c.me.build[part[0]] !== part[1]) c.shop(part[0], part[1], live ? null : 'rematch'); else c.shop(); };
  re.disabled = E.pending;
  c.show('end');
  if (!won && !live && c.F) coachLoss(E, c.F.cause);
  if (won && E.t < E.beat) e.classList.add('celebrating');
  if (won && !settling) {
    victory.start({ name: me.name, top: me.top, portrait: me.builderPortrait === 'custom' ? '' : portraitSrc(me.gift),
      foe: foe.name, score: [...pts], cup, final, duration: E.beat });
    c.audio.crowd(.42); c.dress.cheer(1.3); c.audio.play('cheer', 1); c.fx({ flash: .6 }); }
}

// The recommendation compares the fitted build with one changed part. The worker
// receives a fixed query, so the two odds use exactly the same simulated fights.
function coachLoss(end, cause) {
  const id = ++coachId, F = c.F, q = { me: { ...c.me.build }, foe: c.foe.build, tune: c.tune?.[0] || {}, ftune: c.tune?.[1] || {}, skill: c.foe.skill, power: F.launch?.power || .8, straight: F.launch?.straight || .85, pts: [0, 0], bowl: c.bowl, cause, parts: c.me.maintenance?.parts, n: 16 };
  try {
    const worker = new Worker('bench.js', { type: 'module' });
    worker.onmessage = e => { worker.terminate(); if (id !== coachId || E !== end || c.mode !== 'end') return; showCoach(e.data.r); };
    worker.onerror = () => worker.terminate();
    worker.postMessage({ id, coach: q });
  } catch { }
}
function showCoach({ base, best }) {
  if (!best) return;
  const p = P.PART[best.slot][best.family], from = Math.round(base.match * 100), to = Math.round(best.result.match * 100), owned = c.have(best.slot, best.family), candidate = { ...c.me.build, [best.slot]: best.family };
  const downside = P.uiStats(candidate).map(([name, value], i) => ({ name, value: value - P.uiStats(c.me.build)[i][1] })).filter(x => x.value < 0).sort((a, b) => a.value - b.value)[0];
  const card = document.createElement('div'); card.className = 'np coach';
  card.innerHTML = `<figure><img src="img/${best.slot}-${best.family}.webp" alt=""></figure><span><small>Try against ${esc(c.foe.name)}</small><b>${esc(p.n)}</b><em>${from}% → ${to}% match chance</em><p>${esc(p.t)}${downside ? ` Gives up ${Math.abs(downside.value)} ${esc(downside.name).toLowerCase()}.` : ''}</p></span><button class="alt">${owned ? 'Test it' : 'Inspect it'}</button>`;
  card.querySelector('button').onclick = e => { e.stopPropagation(); c.audio.play('tick', .8); c.shop(best.slot, best.family, 'rematch'); };
  $('#rw').append(card);
}
// the end screen after the crate, or straight after the beat: everything you can do next
function full() { if (!E) return; E.phase = 'full'; const e = $('#end'); e.classList.remove('beat'); e.classList.add('full'); c.show('end');
  if (E.lv1 > E.lv0) { const x = xpOf(c.me.xp), b = $('#xb'); b.style.transition = 'none'; b.style.width = '0%'; $('#xlv').textContent = x.lv; $('#xto').textContent = `${x.left} to level ${x.lv + 1}`; $('#end .xpw').classList.remove('lvup'); void b.offsetWidth; b.style.transition = ''; b.style.width = x.k * 100 + '%'; }
  if (E.unl) setTimeout(() => { if (E?.phase === 'full' && c.mode === 'end') { c.audio.play('lock', 1); c.audio.play('thunder', .45); c.vib(30); } }, 650); }

// called every frame on the end screen; returns true while it owns the camera
export function hero(dt, wp, wt, port) {
  if (!E || E.phase === 'reveal') return false; const t0 = E.t; E.t += dt; E.ht += dt;
  if (t0 < .45 && E.t >= .45) { const x = xpOf(c.me.xp), lv = E.lv1 > E.lv0; $('#end .xpw')?.classList.add('in'); const b = $('#xb'); if (b) b.style.width = (lv ? 100 : x.k * 100) + '%'; if (!lv && $('#xto')) $('#xto').textContent = `${x.left} to level ${x.lv + 1}`; c.audio.play('servo', .5, 1.4); }
  if (E.lv1 > E.lv0 && t0 < 1.5 && E.t >= 1.5) { const w = $('#end .xpw'); w?.classList.add('lvup'); if ($('#xlv')) $('#xlv').textContent = E.lv1; if ($('#xto')) $('#xto').textContent = 'Level up'; c.audio.play('lock', 1); c.audio.play('big1', .5, 1.2); c.fx({ flash: .5 }); c.vib(40); }
  if (celebrating()) {
    if (E.t < E.beat) victory.tick(E.t);
    else { victory.clear(); $('#end').classList.remove('celebrating'); }
  }
  if (E.phase === 'beat' && E.t >= E.beat) { if (E.crate) reveal(); else full(); }
  if (!E.won || !c.F) return false;
  const F = c.F, w = c.rigs[0], o = F.tops[1], s = F.tops[0], k = E.ht;
  if (!w || !s.alive) return false;
  const x = w.g.position.x, y = w.g.position.y, z = w.g.position.z;
  if (E.a0 === null) { const ox = o.rx ?? o.x, oz = o.rz ?? o.z; let dx = x - ox, dz = z - oz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const r = Math.hypot(x, z) || 1; dx -= x / r * .55; dz -= z / r * .55; E.a0 = Math.atan2(dz, dx); E.wt = 0; const f = L.get(L.state(c.me).on.win); c.tint(f?.c || null); }
  L.finisher(L.state(c.me).on.win, c, x, y, z, E.wt, dt); E.wt += dt;
  // the winner stands tall, spins hard and its seams burn; the beaten top lies behind it
  w.a += dt * 26; w.top.rotation.y = -w.a; w.lean.rotation.set(Math.sin(k * 6) * .035, 0, Math.cos(k * 6) * .035); w.aura.userData.tick(c.clock, .5 + .12 * Math.sin(k * 3)); w.blur.userData.tick(c.clock, .4);
  c.light(x, y + 2.2, z, 16 + 8 * Math.sin(k * 2.2));
  if (Math.random() < dt * 3) { const a = Math.random() * 6.28; c.sparks.userData.emit(x + Math.cos(a) * .7, y + .15, z + Math.sin(a) * .7, 4, a); }
  if (celebrating()) {
    const p = k / E.beat, rush = c.reduce ? 1 : ease(cl(p * 2.6));
    const a = E.a0 - 1.25 + rush + (c.reduce ? 0 : .58 * p);
    const d = (port ? 7.6 : 4.8) + (1 - rush) * 3 + .55 * p;
    const shift = port ? .16 : .86;
    wp.set(x + Math.cos(a) * d, y + 1.65 + 3.6 * (1 - rush) + p, z + Math.sin(a) * d);
    wt.set(x - Math.sin(a) * shift, y + .33, z + Math.cos(a) * shift);
    if (!c.reduce && t0 < .56 && E.t >= .56) {
      c.ring(x, y + .12, z, 3.4); c.light(x, y + 1.6, z, 72);
      c.strike([x + 2, 14, z - 2], [x, y + .5, z], .11);
      c.sparks.userData.emit(x, y + .4, z, 56);
      c.audio.play('thunder', .48); c.vib([25, 45, 50]);
    }
    return true;
  }
  const a = E.a0 - .4 + k * .08, D = port ? 11 : 7.4, h = port ? 3.3 : 2.0;
  wp.set(x + Math.cos(a) * D, y + h, z + Math.sin(a) * D); wt.set(x, y + (port ? -2.1 : .2), z);
  if (!port) { const rx = -Math.sin(a), rz = Math.cos(a); wt.x += rx * 2.6; wt.z += rz * 2.6; }
  return true;
}

/* ---------- the crate ---------- */
function reveal() { const me = c.me; E.phase = 'reveal'; const fast = (me.crates || 0) >= 3; me.crates = (me.crates || 0) + 1; c.store();
  X = { t: 0, open: -1, hit: 0, landed: false, fast, drop: fast ? .3 : .45, auto: fast ? .25 : E.look ? 1 : 1.6, part: E.part, fin: E.fin, look: E.look, card: false, lv: E.lv1 > E.lv0 ? E.lv1 : 0, view: E.look ? 'look' : 'part', roll: null };
  c.setMode('reveal'); c.setHall(true); $('#xr').classList.remove('card', 'rolling', 'landed'); $('#xt').textContent = ''; c.show('xr'); c.audio.crowd(0); c.audio.play('servo', .6, .8);
  if (X.look) { lookCard(); stripUp(); } else partCard(true);
}
// put a build on the stand inside the crate, every part at home
function put(nb) { c.stage(nb); const r = c.show3; r.ex = 0; for (const k in r.top.userData.parts) { const o = r.top.userData.parts[k]; o.userData.q = [0, 0, 0, 1]; o.position.set(0, 0, 0); o.scale.setScalar(1); } return r; }
function partCard(first) { const me = c.me; X.view = 'part';
  const nb = X.part ? { ...me.build, [X.part[0]]: X.part[1] } : { ...me.build }; if (X.fin && !X.fin.on && !X.part) nb.fin = X.fin.c; // a finish you do not wear yet is previewed only on its own
  const r = put(nb); if (first) r.g.visible = false;
  const p = X.part; $('#xk').style.color = $('#xk').style.background = ''; if (!first) { $('#xr').classList.remove('card'); X.card = false; X.cardAt = X.open + (X.fast ? .1 : .3); c.audio.play('servo', .6, 1.1); }
  $('#xk').textContent = p ? `New ${P.SLOT[p[0]].toLowerCase()}` : `Level ${X.lv}`; $('#xn').textContent = p ? P.PART[p[0]][p[1]].n : X.fin ? X.fin.n : 'Level up';
  $('#xp').textContent = p ? P.PART[p[0]][p[1]].t : X.fin ? (X.fin.on ? 'A new finish, fitted. Looks only.' : 'A new finish. Wear it from the workshop.') : `+${E.bonus} scrap for reaching level ${X.lv}.`;
  $('#xs').innerHTML = p ? c.bars(nb, me.build) : ''; $('#xs').hidden = !p;
  $('#xl').innerHTML = (p && X.lv ? `<div class="lvr"><i style="--c:${X.fin?.c || 'var(--volt)'}"></i><span>Level ${X.lv}</span><b>${X.fin ? X.fin.n + ' finish' : '+' + E.bonus + ' scrap'}</b></div>` : '')
    + (!p && X.fin ? `<div class="sw sm">${finsOwned().map(f => `<i class="${f.c === X.fin.c ? 'o' : ''}${f.c ? '' : ' fac'}" style="--c:${f.c || '#cfdcdc'}"></i>`).join('')}</div>` : '');
  $('#xFit').hidden = !p; $('#xFit').textContent = 'Fit it now'; $('#xOn').textContent = 'Continue'; $('#xOn').className = p ? 'alt' : 'go'; $('#xr .ac').classList.toggle('one', !p);
}
/* ---------- the case: a strip of looks rolls past and stops on yours ---------- */
const lookBuild = it => { const b = { ...c.me.build }; if (it.k === 'paint') b.fin = it.c; if (it.k === 'aura' || it.k === 'trail') b[it.k] = it.id; return b; };
function lookCard() { const it = L.get(X.look.id), R = L.RAR[it.r], me = c.me, on = L.worn(me, it.k) === it.id, more = X.part || X.fin || X.lv;
  put(lookBuild(it)).g.visible = false;
  $('#xk').textContent = `${R.n} ${L.CAT[it.k].toLowerCase()}`; $('#xk').style.background = R.c; $('#xk').style.color = '#06191c'; $('#xn').textContent = it.n; $('#xr').style.setProperty('--rc', R.c);
  $('#xp').textContent = L.line(it) + (X.look.dup ? ` Already yours: +${X.look.frag} shards.` : '');
  $('#xs').hidden = true; $('#xl').innerHTML = `<div class="lk"><i>${L.icon(it)}</i><span><b>${L.state(me).own.length} of ${L.ITEMS.length}</b> looks<br><b>${L.state(me).frag}</b> shards</span></div>`;
  $('#xFit').hidden = on; $('#xFit').textContent = 'Wear it'; $('#xOn').textContent = more ? 'Next' : 'Continue'; $('#xOn').className = on ? 'go' : 'alt'; $('#xr .ac').classList.toggle('one', on); }
function wear() { const it = L.get(X.look.id), me = c.me; if (it.k === 'paint') me.build = { ...me.build, fin: it.c }; else if (it.k === 'aura' || it.k === 'trail') me.build = { ...me.build, [it.k]: it.id }; else L.state(me).on[it.k] = it.id;
  c.store(); c.wore?.(); c.audio.play('lock', .9, 1.2); c.vib(20); if (it.k === 'sound') demo(it); $('#xFit').hidden = true; $('#xOn').className = 'go'; $('#xr .ac').classList.add('one'); }
export function demo(it) { c.audio.preview(it?.s || {}); }
function stripUp() { const el = $('#roll .trk'), items = L.strip(X.look.id, 44, 37); el.innerHTML = items.map(i => `<div class="cell" style="--rc:${L.RAR[i.r].c}"><small>${L.RAR[i.r].n}</small><i>${L.icon(i)}</i><b>${esc(i.n)}</b></div>`).join(''); el.style.transform = 'translateX(0)'; X.roll = { k: -1, x: 0, end: 0, cell: -1, at: 37, D: matchMedia('(prefers-reduced-motion:reduce)').matches ? .01 : X.fast ? 2.4 : 3.6, j: (Math.random() - .5) * .6 }; }
const rollEnd = (R, w, cw) => R.at * cw + cw * (.5 + R.j * .7) - w / 2;
function rollTick(dt) { const R = X.roll; if (!R || R.k < 0 || R.k >= 1) return; const el = $('#roll .trk'), w = $('#roll .win').clientWidth, cw = el.firstElementChild.offsetWidth + 8;
  R.end = rollEnd(R, w, cw); R.k = Math.min(1, R.k + dt / R.D); const e = 1 - (1 - R.k) ** 4, x = R.end * e; el.style.transform = `translateX(${-x}px)`;
  const n = Math.floor((x + w / 2) / cw); if (n !== R.cell) { R.cell = n;
    $('#roll').style.setProperty('--caseHue', el.children[n]?.style.getPropertyValue('--rc') || '#6ff0e2'); c.audio.play('tick', .3 + .3 * (1 - e), 1.35 + Math.random() * .15); }
  if (R.k >= 1) land(); }
function land() { const R = X.roll, it = L.get(X.look.id), r = it.r; R.k = 1; const el = $('#roll .trk'), w = $('#roll .win').clientWidth, cw = el.firstElementChild.offsetWidth + 8; el.style.transform = `translateX(${-rollEnd(R, w, cw)}px)`;
  el.children[R.at].classList.add('got'); $('#xr').classList.add('landed'); X.landAt = X.open;
  c.audio.play('lock', 1, r >= 2 ? .8 : 1); c.vib(r >= 2 ? [40, 30, 80] : 30); c.hall.spark.intensity = 60 + r * 40; c.sparks.userData.emit(0, .4, 0, 30 + r * 35);
  if (r >= 1) c.audio.play('big1', .45 + r * .1, 1.2); if (r >= 2) { c.audio.play('cheer', .6); c.fx({ flash: .5 }); } if (r >= 3) { c.audio.play('thunder', .8); c.fx({ flash: .9, shake: .3 }); } }
function tapCrate() { if (!X) return; c.audio.init(); if (X.open < 0) { if (!X.landed) X.t = X.drop; open(); } else if (X.roll && X.roll.k < 1) { if (X.roll.k < 0) { X.roll.k = 0; $('#xr').classList.add('rolling'); } land(); } else if (!X.card) X.open = Math.max(X.open, X.view === 'look' ? (X.landAt ?? 0) + 1 : X.cardAt ?? .9); }
function open() { if (X.open >= 0) return; X.open = 0; X.hit = 1; $('#xt').textContent = ''; c.fx({ flash: .6, shake: .2 }); c.audio.play('burst', .85); c.audio.play('thunder', .5); c.audio.play('cheer', .45); c.vib([50, 30, 90]); c.sparks.userData.emit(0, .4, 0, 100); c.hall.spark.intensity = 120; }
function unhide() { c.audio.stopPreview(); $('#xr').classList.remove('rolling', 'landed'); const r = c.show3; if (!r) return; r.trail.m.visible = false; r.trail.L = 0; r.g.visible = true; r.lean.visible = true; for (const k in r.top.userData.parts) r.top.userData.parts[k].visible = true; X = null; }
function leave() { unhide(); c.setHall(false); c.setMode('end'); c.refit(); E.t = Math.max(E.t, E.beat); full(); }
// called every frame in the hall while the crate is on stage
export function hall(dt, wp, wt, port) {
  if (!X) return; const t0 = X.t; X.t += dt; X.hit *= Math.exp(-dt * 5); const r = c.show3;
  if (!X.landed && X.t >= X.drop) { X.landed = true; X.hit = .8; c.fx({ shake: .3 }); c.audio.play('big0', .9, .8); c.audio.play('lock', 1, .7); c.vib(40); c.hall.spark.intensity = 100; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; c.sparks.userData.emit(Math.cos(a) * 1.3, -.85, Math.sin(a) * 1.3, 7, a); } if (!X.fast) $('#xt').textContent = 'Tap to open'; }
  if (X.landed && X.open < 0 && X.t >= X.drop + X.auto) open();
  if (X.open >= 0) X.open += dt;
  if (X.roll && X.roll.k < 0 && X.open > .35) { X.roll.k = 0; $('#xr').classList.add('rolling'); } rollTick(dt);
  const k = X.open >= 0 ? cl(X.open / 1.1) || .001 : 0; c.hall.crate({ k, hit: X.hit, t: c.clock });
  if (crateG) { const u = cl(X.t / X.drop); crateG.position.y += 7 * (1 - u * u); if (X.open > .5) { const f = 1 - .7 * cl((X.open - .5) / .8); crateG.userData.core.intensity *= f; if (beam) beam.value *= f; } }
  const look = X.view === 'look', wait = look && X.roll && X.roll.k < 1;
  if (r) { const q = cl((X.open - (look ? (X.landAt ?? 99) : X.cardAt ? X.cardAt - .3 : .12)) / .8), part = look ? null : X.part?.[0]; r.g.visible = q > 0; r.g.position.set(0, -1.4 + 1.5 * ease(q), 0);
    if (part) { r.pose(dt, 'part', part); for (const s in r.top.userData.parts) r.top.userData.parts[s].visible = s === part; } else r.pose(dt, 'join');
    if (look && q > 0 && L.get(X.look.id).k === 'trail') {
      const a = c.clock * 2.65;
      r.g.position.x = Math.cos(a)*1.3*q;
      r.g.position.z = Math.sin(a)*q;
      r.trail.tick(r.g.position.x, r.g.position.z, 2.5*q, -.36);
    } else { r.trail.m.visible = false; r.trail.L = 0; }
    r.aura.userData.tick(c.clock, look && r.build.aura ? .75 : X.open > 0 ? cl(1.2 - X.open * .4, .35, 1) : 0); c.hall.holo(X.open > .6 && part ? 1 : 0); }
  if (!X.card && !wait && X.open > (look ? (X.landAt ?? 99) + (X.fast ? .5 : .9) : X.cardAt ?? (X.fast ? .55 : .8))) { if (look) {
      $('#xr').classList.remove('rolling');
      const prize = L.get(X.look.id);
      if (prize.k === 'sound') demo(prize);
    } X.card = true; $('#xr').classList.add('card'); c.audio.play('lock', .8, 1.2); }
  const o = Math.sin(c.clock * .22) * .2 + .15, D = (port ? 11.2 : 8.4) - Math.min(.8, Math.max(0, X.open) * .8);
  wp.set(Math.sin(o) * D, port ? 2.6 : 2.1, Math.cos(o) * D); wt.set(port ? 0 : 2.0, port ? -1.7 : -.05, 0);
}
export const state = () => ({ E, X });
