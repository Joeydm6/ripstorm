// Versus friends: sign in with the gift code, cloud save, and live rooms through a link.
// The server runs every round; this file only shows screens and passes the result to game.js to play back.
import * as Async from './challenge.js';
import * as N from './net.js';
import * as L from './looks.js';
import * as Rewards from './reward.js';
import { revealDraw } from './draw.js';
import { cupView, visibleCup } from './cup.js';
import { followMatch } from './stands.js';
import { finalEntrance, mountChampion } from './ceremony.js';
const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const FIN = /^#[0-9a-f]{6}(\|#[0-9a-f]{6}(\|[0-9.]{1,4})?)?$/i;
let c = null, R = null, T = null, signup = true, busy = false, err = '', wantRoom = null; // R: the room you are in

let poll, initialCup = false, cupPassword = false;
export function cupStage() {
  if (!inCup()) return '';
  const d = T?.data, match = d?.matches.find(m => m.room === R.id);
  if (!match) return '';
  return ['Champion', 'Final', 'Semifinals', 'Quarterfinals'][Math.log2(d.bracket || d.seats.length) - match.round] || '';
}
export const cupFinal = () => cupStage() === 'Champion';
export const inCup = () => !!R?.cup;
export const hasCup = () => !!T;
export const hint = () => T ? 'Return to bracket' : !N.who() && c.me.gift ? 'Create account & play' : 'Storm Cup & duels';
export function init(ctx) { c = ctx;
  $('#friends .back').onclick = () => {
    clearTimeout(poll); wantRoom = null; leave(); c.home();
  };
  const m = /^#room-([A-Z0-9]{5})$/i.exec(location.hash); if (m) wantRoom = m[1].toUpperCase();
  const cup = /^#cup-([A-Z0-9]{5})$/i.exec(location.hash); if (cup) { initialCup = true; T = { id: cup[1].toUpperCase(), data: null }; }
  const t = document.createElement('div'); t.id = 'ntoast'; document.body.append(t);
  const w = document.createElement('div'); w.id = 'nwait'; w.innerHTML = '<i></i><b></b><span></span>'; document.body.append(w);
  if (N.on() && N.who()) sync(false);
  addEventListener('online', () => { if (N.who() && !R && c.mode === 'home') sync(false); }); }
export const live = () => !!(R && R.playing);
export const foe = () => R?.foe || null;
// home calls this: a room link opens the room once the menu is there
export function homeHook() {
  if (location.hash === '#storm-cup') {
    history.replaceState(null, '', location.pathname);
    host();
    return;
  }
  if (Async.invited() && !$('#friends.on')) { open(); return; }
  if (wantRoom) { const id = wantRoom; wantRoom = null; history.replaceState(null, '', location.pathname); open(id); }
  else if (initialCup) { initialCup = false; if (!N.who()) signup = false; open(); if (N.who()) joinCup(T.id); }
}
export function open(id) { c.setMode('panel'); c.show('friends'); err = ''; if (id && N.on() && N.who()) join(id); else { if (id) wantRoom = id; draw(); } }
export function host() {
  if (T && !R) return open();
  if (!N.who() && c.me.account) signup = false;
  open();
  requestAnimationFrame(() => {
    const target = $('#fCupGate') || $('#fCup');
    target?.scrollIntoView({ block: 'center' });
    target?.focus();
  });
}

/* ---------- screens ---------- */
function draw() { const el = $('#fren'), me = c.me, who = N.who();
  if (!N.on()) { el.innerHTML = `<p>Live battles are not switched on yet. Your build, parts and looks are saved on this phone.</p><button class="go" id="fRiv">Fight a rival</button>`; $('#fRiv').onclick = () => c.rivals(); return; }
  if (!who && T?.id && !cupPassword) {
    el.innerHTML = `<section class="cupGate"><img src="img/trophy.webp" alt=""><div><small>Storm Cup</small><b>Cup ${esc(T.id)}</b><span>Open your personal gift link in this browser first. Then return to this cup link.</span></div></section>
      <button class="alt" id="cupPassword">Use an existing password</button>`;
    $('#cupPassword').onclick = () => { cupPassword = true; signup = false; draw(); };
    return;
  }
  if (!who) { const hostGate = !T?.id && !wantRoom ? `<section class="cupGate"><img src="img/trophy.webp" alt=""><div><small>Storm Cup</small><b>8-player tournament</b><span>Open your private gift link to play without a password.</span></div><button class="go" id="fCupGate">Host cup</button></section>` : '';
    el.innerHTML = `${hostGate}<div class="seg"><button data-m="1" aria-pressed="${signup}">New account</button><button data-m="0" aria-pressed="${!signup}">Sign in</button></div>
    <p class="dim">${signup ? 'Your invite is the code at the end of your gift link, after #gift-.' : 'Open your gift link to play without a password, or sign in below.'}</p>
    <form id="fform" autocomplete="on"><label>Name<input name="name" maxlength="16" autocomplete="username" required value="${esc(signup ? me.name : '')}"></label><label>Password<input name="pass" type="password" minlength="6" autocomplete="${signup ? 'new-password' : 'current-password'}" required></label>${signup ? '<label>Gift code<input name="code" autocomplete="off" autocapitalize="off" spellcheck="false" required></label>' : ''}
    <p class="err">${esc(err)}</p><button class="go" ${busy ? 'disabled' : ''}>${busy ? 'One moment' : signup ? 'Create account' : 'Sign in'}</button></form>`;
    el.querySelectorAll('.seg button').forEach(b => b.onclick = () => { signup = b.dataset.m === '1'; err = ''; draw(); });
    $('#fCupGate')?.addEventListener('click', () => {
      $('#fCupGate').textContent = signup ? 'Create your account below' : 'Sign in below to host';
      const field = $('#fform [name=name]');
      field.focus();
      field.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    $('#fform').onsubmit = async e => { e.preventDefault(); if (busy) return; const f = new FormData(e.target), name = String(f.get('name')).trim(), pass = String(f.get('pass')), gc = String(f.get('code') || '').trim().toLowerCase().replace(/^.*#gift-/, '');
      busy = true; err = ''; draw(); try { if (signup) await N.signUp(gc, name, pass); else await N.signIn(name, pass); await sync(true, signup); } catch (x) { err = x.message; } busy = false; if (N.who() && wantRoom) { const id = wantRoom; wantRoom = null; join(id); } else if (N.who() && T?.id) joinCup(T.id); else draw(); };
    return; }
  if (T && !R) { drawCup(el); return; }
  if (!R) { el.innerHTML = `<p class="who2">Signed in as <b>${esc(who.name)}</b> <button class="lnk" id="fOut">Sign out</button></p>
    <section class="cupEntry"><header><small>Single elimination</small><h3>STORM CUP</h3></header><label class="cupSize">Players<select id="fCupSize" aria-label="Tournament players">${Array.from({ length: 8 }, (_, i) => i + 3).map(n => `<option value="${n}" ${n === 8 ? 'selected' : ''}>${n}</option>`).join('')}</select></label><button class="go" id="fCup">Host cup</button><form id="fCupJoin" class="join"><input name="id" maxlength="5" placeholder="Cup code" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Tournament code"><button class="alt">Enter</button></form></section>
    <button class="alt" id="fNew">Create a room</button><p class="dim">You get a link to send. Your friend opens it, and the fight starts when you are both in.</p>
    <form id="fJoin" class="join"><input name="id" maxlength="5" placeholder="Room code" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Room code"><button class="alt">Join</button></form><p class="err">${esc(err)}</p>`;
    records(el, who);
    seasonTable(el, who);
    Async.mount(c, draw);
    $('#fOut').onclick = () => { N.signOut(); draw(); }; $('#fNew').onclick = () => { c.pickArena(() => join(N.code(), true)); };
    $('#fJoin').onsubmit = e => { e.preventDefault(); const id = String(new FormData(e.target).get('id')).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (id.length === 5) join(id); };
    $('#fCup').onclick = async () => { if (busy) return; const size = +$('#fCupSize').value; busy = true; $('#fCup').disabled = true; try { const j = await N.createTournament(size, c.me); T = { id: j.id, data: j }; history.replaceState(null, '', `${location.pathname}#cup-${j.id}`); } catch (x) { err = x.message; } busy = false; draw(); };
    $('#fCupJoin').onsubmit = async e => { e.preventDefault(); const id = String(new FormData(e.target).get('id')).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (id.length !== 5) return; try { T = { id, data: await N.joinTournament(id, c.me) }; history.replaceState(null, '', `${location.pathname}#cup-${id}`); } catch (x) { err = x.message; } draw(); };
    return; }
  const s = R.seats, mine = s[R.seat], his = s[1 - R.seat], url = location.origin + location.pathname + (R.cup ? '#cup-' + R.cup : '#room-' + R.id);
  el.innerHTML = `<div class="rm"><small>Room</small><b>${R.id}</b><button class="go" id="fShare">Send the link</button></div>
    <ul class="seats"><li class="on"><b>${esc(mine?.name || N.who().name)}</b><span>${esc(mine?.top || c.me.top)}</span></li><li class="${his ? 'on' : 'wt'}"><b>${his ? esc(his.name) : 'Waiting for a friend'}</b><span>${his ? esc(his.top || '') : R.state}</span></li></ul>
    <p class="err">${esc(err)}</p><button class="alt" id="fLeave">Leave room</button>`;
  $('#fShare').onclick = async () => { const d = { title: 'Ripstorm', text: R.cup ? 'Your Ripstorm tournament match is ready.' : `Fight me in Ripstorm. Room ${R.id}.`, url }; try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(url); toast('Link copied'); } } catch { } };
  $('#fLeave').onclick = () => { leave(); draw(); }; }

function drawCup(el) { const d = T.data && visibleCup(T.data, T.viewed), share = `${location.origin}${location.pathname}#cup-${T.id}`;
  if (!d) {
    el.innerHTML = T.retry ? '<p class="err">Could not load your cup.</p><button class="go" id="retryCup">Try again</button>' : '<p class="dim">Reading the bracket…</p>';
    if (T.retry) $('#retryCup').onclick = () => { T.retry = false; draw(); joinCup(T.id); };
    return;
  }
  const final = d.matches.find(m => m.round === Math.log2(d.bracket));
  if (!final) revealDraw(T.id, d, c);
  const oldLeft = el.querySelector('.cupRounds')?.scrollLeft || 0;
  const mine = d.matches.find(m => m.room && !m.winner && (m.a?.id === d.you || m.b?.id === d.you));
  el.innerHTML = `${cupView(T.id, d)}<button class="alt" id="cBack">Close bracket</button><p class="err">${esc(err)}</p>`;
  const cup = T;
  cup.visible = JSON.stringify(d);
  const scroll = el.querySelector('.cupRounds');
  if (scroll) {
    const active = mine?.round ?? final?.round ?? d.matches.find(m => !m.winner)?.round;
    const target = active && scroll.children[active - 1];
    if (target && active !== cup.focus) {
      scroll.scrollLeft = target.offsetLeft - scroll.firstElementChild.offsetLeft;
      $('#friends .p').scrollTop = 0;
    } else scroll.scrollLeft = oldLeft;
    cup.focus = active;
  }
  if (final?.a && final.b && !final.winner && !final.played && !cup.intro) {
    cup.intro = true;
    const defending = d.seats.find(p => p.defending);
    finalEntrance({ ...d, defending, finalAt: d.finalAt > Date.now() ? d.finalAt : Date.now() + 3300 }, c);
  }
  if (d.champion) mountChampion(el.querySelector('.stormCup'), d, c);
  if ($('#cPractice')) $('#cPractice').onclick = () => {
    clearTimeout(poll);
    cup.practising = true;
    c.cupPractice(() => {
      cup.practising = false; clearTimeout(poll);
      if (T !== cup) return;
      draw(); refreshCup();
    });
    poll = setTimeout(refreshCup, 1200);
  };
  if ($('#cReveal')) $('#cReveal').onclick = () => {
    cup.viewed ||= new Set(); cup.viewed.add(final.round + '/' + final.slot); draw();
  };
  async function change(request) {
    if (cup.pending) return;
    cup.pending = true;
    clearTimeout(poll);
    try {
      const data = await request();
      if (T !== cup) return;
      cup.data = data; err = '';
      if (!d.started && data.started) $('#friends .p').scrollTop = 0;
    } catch (x) { if (T === cup) toast(x.message, 3500); }
    finally {
      cup.pending = false;
      if (T === cup && !R && $('#friends.on')) draw();
    }
  }
  if (!d.started && d.isHost) el.querySelectorAll('.cupSeat[data-player]').forEach(seat => {
    const id = seat.dataset.player, absent = d.absent?.includes(id);
    const button = document.createElement('button');
    button.className = 'alt cupNoShow';
    button.textContent = absent ? 'Mark present' : 'No show';
    button.setAttribute('aria-label', button.textContent + ' · ' + seat.querySelector('span').textContent);
    button.onclick = () => change(() => N.attendance(cup.id, id, !absent));
    seat.append(button);
  });
  if (d.started && d.isHost) d.matches.filter(m => !m.winner && !m.played && m.a && m.b).forEach(m => {
    const node = el.querySelector(`.cupMatch[data-round="${m.round}"][data-slot="${m.slot}"]`);
    const button = document.createElement('button');
    button.className = 'alt cupWalk'; button.textContent = 'No show';
    button.onclick = () => {
      const chooser = document.createElement('div');
      chooser.className = 'cupWalkChoice';
      chooser.innerHTML = '<small>Who is absent?</small>';
      for (const player of [m.a,m.b]) {
        const pick = document.createElement('button');
        pick.className = 'alt'; pick.textContent = player.name;
        const winner = player === m.a ? m.b : m.a;
        pick.onclick = () => {
          if (confirm(`Mark ${player.name} as a no-show? ${winner.name} wins this match. This cannot be undone.`))
            change(() => N.attendance(cup.id, player.id, true, m.round, m.slot));
        };
        chooser.append(pick);
      }
      const cancel = document.createElement('button');
      cancel.textContent = 'Cancel'; cancel.onclick = () => chooser.replaceWith(button);
      chooser.append(cancel); button.replaceWith(chooser);
    };
    node.append(button);
  });
  const reactions = document.createElement('div');
  reactions.id = 'cupCheers';
  const labels = ['Roar', 'Clap', 'Thunder'];
  ['cheer', 'clap', 'storm'].forEach((choice, i) => {
    const b = document.createElement('button');
    b.className = 'alt'; b.textContent = labels[i] + ' · ' + (d.cheers?.[i] || 0);
    b.setAttribute('aria-pressed', d.reaction === choice);
    b.onclick = async () => {
      const cup = T;
      clearTimeout(poll);
      try {
        const data = await N.cheer(cup.id, choice);
        if (T !== cup || R || !$('#friends.on')) return;
        cup.data = data; c.audio.play(['cheer', 'lock', 'thunder'][i], .6); draw();
      } catch (x) { if (T === cup && !R) { toast(x.message); draw(); } }
    };
    reactions.append(b);
  });
  el.querySelector('.stormCup').after(reactions);
  if (d.champion && !T.celebrated) {
    T.celebrated = true; c.audio.play('cheer', .85); c.vib(25);
    $('#friends .p').scrollTop = 0;
  }
  $('#cShare').onclick = async () => { try { if (navigator.share) await navigator.share({ title: 'Ripstorm tournament', text: d.started ? 'Return to the Ripstorm bracket.' : `Join my ${d.size || 8}-player Ripstorm tournament. Code ${T.id}.`, url: share }); else { await navigator.clipboard.writeText(share); toast('Tournament link copied'); } } catch { } };
  el.querySelectorAll('[data-watch]').forEach(b => b.onclick = () => {
    const match = d.matches.find(m => m.round === +b.dataset.watch && m.slot === +b.dataset.slot);
    if (!match || R || !$('#friends.on') || T !== cup) return;
    clearTimeout(poll);
    followMatch(cup, match, c, () => {
      if (T !== cup) return;
      draw(); refreshCup();
    });
  });
  const play = $('#cPlay'); if (mine && play) play.onclick = () => join(mine.room, false, T.id);
  if (d.canStart) $('#cStart').onclick = () => {
    const count = d.seats.length - (d.absent?.length || 0);
    if (confirm(`Draw matches for ${count} players? The draw is final and entries will close.`))
      change(() => N.startTournament(cup.id));
  };
  $('#cBack').onclick = () => { clearTimeout(poll); T = null; history.replaceState(null, '', location.pathname); draw(); };
  clearTimeout(poll);
  if (!d.champion && !final?.showResult) poll = setTimeout(refreshCup, d.started ? 1700 : 2800);
}
function cupActive(cup) {
  return T === cup && !R && !cup.pending && (cup.practising || $('#friends.on'));
}
async function refreshCup() {
  const cup = T;
  if (!cup || !cupActive(cup) || cup.checking || !cup.data) return;
  const previous = cup.data;
  cup.checking = true;
  try {
    if (document.hidden) return;
    const data = await N.tournament(cup.id);
    if (!cupActive(cup) || previous !== cup.data || document.querySelector('.cupWalkChoice')) return;
    const visible = visibleCup(data, cup.viewed);
    cup.data = data; err = '';
    if (cup.practising) {
      if (visible.matches.some(m => m.room || m.round === Math.log2(data.bracket))) {
        c.finishPractice(); toast('Your cup is ready');
      }
    } else if (cup.visible !== JSON.stringify(visible)) draw();
  } catch (x) {
    if (cupActive(cup) && !err) { err = 'Reconnecting to your cup…'; toast(err); }
    if (!N.who() && cupActive(cup)) {
      if (cup.practising) c.finishPractice();
      signup = false; draw();
    }
  } finally {
    cup.checking = false;
    if (cupActive(cup) && N.who()) {
      clearTimeout(poll);
      const d = visibleCup(cup.data, cup.viewed);
      if (cup.visible !== JSON.stringify(d) || (!d.champion && !d.matches.some(m => m.showResult))) poll = setTimeout(refreshCup, d.started ? 1700 : 2800);
    }
  }
}
function wakeCup() {
  if (document.hidden || !T || R || !N.who()) return;
  if (T.retry && $('#friends.on')) joinCup(T.id);
  else if (!T.data?.champion) refreshCup();
}
document.addEventListener('visibilitychange', wakeCup);
addEventListener('online', wakeCup);

/* ---------- cloud save ---------- */
// Prefer newer edits at equal XP, including a change of build without another match.
async function sync(loud, signup = false, giftId = null) {
  const owner = N.who();
  try {
    const { data: cloud } = await N.pull(), me = c.me;
    if (!owner || owner !== N.who() || (!loud && !['boot','cine','home','start'].includes(c.mode))) return;
    const switched = me.account && me.account !== owner.name;
    if (switched) {
      localStorage.setItem('ripstorm-local:' + me.account, JSON.stringify(me));
      const local = JSON.parse(localStorage.getItem('ripstorm-local:' + owner.name) || 'null');
      if (local || !cloud) {
        for (const k of Object.keys(me)) delete me[k];
        Object.assign(me, local || c.fresh(), { name: owner.name, account: owner.name });
        if (!local && !giftId) {
          me.started = true;
          for (const s of c.S.SLOTS) me.owned[s] = [me.build[s]];
        }
      }
    }
    // Unrelated guest progress must not displace an existing gift account.
    const restoreGift = giftId && !me.account && me.gift !== giftId && cloud?.started;
    const take = cloud && (restoreGift || (loud && !signup && !me.account && cloud.started && cloud.xp >= me.xp) || (me.account && me.account !== owner.name) || (cloud.started && !me.started) ||
      cloud.xp > me.xp || (cloud.xp === me.xp && (cloud.edited || 0) >= (me.edited || 0)));
    if (take) {
      for (const k of Object.keys(me)) delete me[k];
      Object.assign(me, cloud, { account: owner.name });
      localStorage.setItem('ripstorm', JSON.stringify(me));
      c.wore();
      if (loud) toast('Progress loaded from your account');
      if (['home','start'].includes(c.mode) && me.started && !R && !loud) c.home();
    } else {
      if (signup || giftId) me.name = owner.name;
      me.account = owner.name;
      localStorage.setItem('ripstorm', JSON.stringify(me));
      c.wore();
      if (!giftId || (me.started && me.gift === giftId)) N.push(me, true);
    }
  } catch (x) { if (loud) { N.signOut(); err = x.message; } }
}
// The gift code remains only in memory until this intentional card tap.
export async function claimGift(card) {
  if (!card?.code || !card?.name) throw Error('This gift link is incomplete.');
  const account = await N.gift(card.code, card.name);
  await sync(true, account.created, card.id);
  if (!N.who()) throw Error(err || 'Could not load this account.');
  // A phone can close after claiming the link and before choosing a top.
  return !c.me.started || c.me.gift !== card.id;
}
export const saved = (me, now = false) => {
  if (N.who() && me.account === N.who().name) N.push(me, now);
};

/* ---------- the room ---------- */
const roomKey = 'ripstorm-active-room';
function lastRoom() {
  try {
    const s = JSON.parse(sessionStorage.getItem(roomKey));
    if (s && s.name === N.who()?.name && Date.now() - s.at < 2 * 3600000) return s;
  } catch { }
}
export function roundReady() { remember(); }
function remember() {
  if (!R?.playing || R.finished) return;
  try {
    sessionStorage.setItem(roomKey, JSON.stringify({ name: N.who()?.name, id: R.id, cup: R.cup,
      pairing: R.pairing, round: c.round, pending: R.pending, at: Date.now() }));
  } catch { }
}
addEventListener('pagehide', remember);
export function finished() {
  if (!R) return;
  R.finished = true;
  try { sessionStorage.removeItem(roomKey); } catch { }
}
export function fastEntry() { return !!N.who() && !!(initialCup || wantRoom); }
function join(id, host, cup = '') {
  const prior = lastRoom();
  leave(); err = '';
  R = { id, cup, seat: -1, seats: [null, null], playing: false, state: host ? 'Send the link to start' : 'Connecting', pending: null, again: false };
  const pairing = cup && T?.data?.matches.find(m => m.room === id);
  if (pairing) R.pairing = [pairing.round, pairing.slot];
  if (prior?.id === id && prior.cup === cup) {
    R.restore = prior.round;
    if (prior.pending?.t === 'rip' && prior.pending.round === prior.round) R.pending = prior.pending;
  }
  clearTimeout(poll);
  history.replaceState(null, '', location.pathname + (cup ? '#cup-' + cup : '#room-' + id));
  draw();
  const here = R;
  const { fin, aura, trail } = c.me.build;
  const hello = { build: slots(c.me.build), top: c.me.top, title: L.get(L.state(c.me).on.title)?.n || '', look: { fin, aura, trail }, arena: cup ? 'platform' : (c.me.arena || 'platform') };
  R.sock = N.room(id, () => {
    const current = here.playing ? c.round : here.restore;
    return current && !here.finished ? { ...hello, resumeRound: current - 1 } : hello;
  }, m => { if (R === here) msg(m); }, cup);
}
const slots = b => Object.fromEntries(['kern', 'slagring', 'frame', 'schijf', 'hoogtestuk', 'punt'].map(s => [s, b[s]]));
export function leave() {
  Rewards.setLiveAward(null);
  if (!R) return;
  finished(); clearTimeout(R.fallback); R.sock?.close(); R = null; wait(null);
  if (location.hash.startsWith('#room-')) history.replaceState(null, '', location.pathname);
}
function foeOf(p) { const lk = p.look || {}, b = { ...p.build }; if (typeof lk.fin === 'string' && FIN.test(lk.fin)) b.fin = lk.fin; if (L.get(lk.aura)?.k === 'aura') b.aura = lk.aura; if (L.get(lk.trail)?.k === 'trail') b.trail = lk.trail;
  return { id: 'live', name: p.name, top: p.top || 'Top', build: b, skill: .6, line: 'Your friend, live.', title: p.title || '' }; }
function localScore(pts) { return R.seat ? [pts[1], pts[0]] : pts; }
function restoreScore(m) {
  clearTimeout(R.fallback); R.recover = null; R.pending = null; wait(null);
  c.forfeit(localScore(m.pts), m.round, m.over, m.t !== 'forfeit');
  if (m.over) finished();
  else remember();
}
function snapshot(m) {
  const wasPlaying = R.playing;
  R.connected = true; err = '';
  R.seat = m.you;
  R.seats = m.seats.map((p, i) => p && { ...R.seats[i], ...p });
  R.arena = m.arena || 'platform'; R.resume = m;
  R.theirs = !!m.ripped?.[1 - R.seat];
  if (m.award) Rewards.setLiveAward(m.award);
  if (!wasPlaying) maybeStart();
  if (!R) return;
  if (!R.playing) { R.state = 'Connected'; draw(); return; }
  if (R.finished) {
    if (R.again && m.over) R.sock.send({ t: 'again' });
    else if (!m.over) msg({ t: 'rematch' });
    return;
  }
  // The server advances when both launches lock. A phone still playing the
  // previous track owns a complete local copy, even while offline.
  if (['fight', 'replay'].includes(c.mode) && m.round === c.round + 1) return;
  if (m.round !== c.round) {
    if (m.round === c.round + 1 && (R.pending || R.restore || c.mode === 'wait')) {
      const current = R;
      clearTimeout(R.fallback); R.recover = m;
      wait('Restoring round');
      R.fallback = setTimeout(() => { if (R === current && R.recover === m) restoreScore(m); }, 2200);
    } else restoreScore(m);
    return;
  }
  R.restore = null;
  if (m.ripped?.[R.seat]) {
    c.waitLive(); wait('Launch locked', 'Waiting for your rival');
  } else if (R.pending?.round === m.round) {
    c.waitLive();
    sendLaunch();
  } else if (c.mode === 'wait') restoreScore(m);
  else if (wasPlaying) toast('Connected');
}
function playback(m) {
  if (!R.playing || R.finished || c.round !== m.round || ['fight','replay'].includes(c.mode)) return;
  if (m.award) Rewards.setLiveAward(m.award);
  clearTimeout(R.fallback); R.recover = R.restore = R.pending = null;
  R.theirs = false; wait(null); $('#ntoast').classList.remove('on');
  const launch = { ...m.entries[R.seat].launch };
  if (R.seat) launch.pos = -launch.pos;
  c.netFight({ ...m, seat: R.seat }, launch);
}
function msg(m) {
  const other = () => R.seats[1 - R.seat];
  if (m.t === 'room') snapshot(m);
  else if (m.t === 'seats') {
    R.seats = m.seats; R.arena = m.arena || R.arena;
    if (R.connected) maybeStart();
    if (R && !R.playing) draw();
  }
  else if (m.t === 'ripped' && m.i !== R.seat) {
    R.theirs = true;
    if (R.pending) wait('Here it comes');
    else if (!['fight','replay','end','reveal'].includes(c.mode)) toast(other().name + ' has ripped');
  }
  else if (m.t === 'fight') playback(m);
  else if (m.t === 'resume' && R.recover && m.round === c.round) playback({ ...m.fight, round: m.round, pts: m.pts, over: m.over, before: localScore(m.before || [0,0]) });
  else if (m.t === 'left' && !R.finished && m.i !== R.seat) toast((other()?.name || 'Your friend') + ' lost connection. 30 seconds to come back.', 4000);
  else if (m.t === 'back' && !R.finished && m.i !== R.seat) toast(other()?.name + ' is back');
  else if (m.t === 'forfeit' && !R.finished && m.round > c.round) {
    if (m.award) Rewards.setLiveAward(m.award);
    toast(other()?.name + ' did not come back. Round to you.', 3500); restoreScore(m);
  }
  else if (m.t === 'award' && m.award) Rewards.setLiveAward(m.award);
  else if (m.t === 'again' && m.i !== R.seat) toast(other()?.name + ' wants a rematch', 3000);
  else if (m.t === 'rematch') {
    Rewards.setLiveAward(null); R.again = R.finished = R.theirs = false;
    R.pending = null; wait(null); c.startLive(R.foe, [0, 0], 1); remember();
  }
  else if (m.t === 'walkover' && R.cup) {
    leave(); open(); toast('Walkover recorded. Updating the bracket.'); refreshCup();
  }
  else if (m.t === 'retry') {
    R.connected = false;
    if (R.playing && !R.finished) {
      if (c.mode === 'wait') wait('Reconnecting', 'Keeping your launch');
      else toast('Reconnecting', 2400);
    } else if (!R.playing) { R.state = 'Reconnecting'; draw(); }
  }
  else if (m.t === 'lost') {
    if (R.finished || (c.F?.net?.m?.over && ['fight','replay'].includes(c.mode))) {
      R.dropped = true; return;
    }
    const reason = m.never ? 'Room unavailable. Check the code or connection.' : 'Connection lost. Rejoin to continue.';
    const cup = R.cup, id = R.id;
    leave(); c.home(); toast(reason, 4000);
    if (cup) { open(); refreshCup(); }
    else { open(); const input = $('#fJoin input'); if (input) input.value = id; }
  }
  else if (m.t === 'error') { toast(m.error); err = m.error; }
}
function maybeStart() {
  const s = R.seats;
  if (R.playing || R.seat < 0 || !s[0]?.build || !s[1]?.build) return;
  const r = R.resume;
  if (r.over && R.restore !== r.round - 1) {
    leave(); err = 'This match has ended.'; draw(); if (T) refreshCup(); return;
  }
  R.playing = true;
  R.foe = { ...foeOf(s[1 - R.seat]), arena: R.arena || 'platform' };
  const n = R.restore && R.restore === r.round - 1 ? R.restore : r.round;
  c.startLive(R.foe, localScore(r.pts), n); remember();
}
function sendLaunch() {
  if (!R.connected || !R.sock.send(R.pending)) wait('Reconnecting', 'Keeping your launch');
  else wait(R.theirs ? 'Here it comes' : 'Waiting for ' + R.foe.name, R.theirs ? '' : 'They rip, then you both watch');
}
export function rip(l, round, tune) {
  if (!R || R.pending || R.finished) return;
  R.pending = { t: 'rip', round, launch: { ...l, pos: R.seat ? -l.pos : l.pos }, tune: { ...tune } };
  remember(); sendLaunch();
}
export function again() {
  if (!R || R.cup) { if (R?.cup) { leave(); open(); refreshCup(); } return; }
  if (R.dropped) { leave(); open(); toast('Create a room for your next duel.'); return; }
  R.again = true; R.sock.send({ t: 'again' }); toast('Asked ' + R.foe.name + ' for a rematch', 2500);
}

async function joinCup(id) {
  try {
    const data = await N.joinTournament(id, c.me);
    T = { id, data }; err = '';
    const prior = lastRoom();
    if (prior?.cup === id && $('#friends.on')) {
      // A locked deciding launch already removed the room from the bracket.
      // The room still authorizes its two players during the replay window.
      const match = data.matches.find(m => m.room === prior.id || (
        m.round === prior.pairing?.[0] && m.slot === prior.pairing?.[1] &&
        (m.a?.id === data.you || m.b?.id === data.you) && m.winner && !m.noShow &&
        Date.now() - m.finishedAt < 120000 && m.played === prior.round));
      if (match) { match.room = prior.id; join(prior.id, false, id); return; }
    }
    history.replaceState(null, '', location.pathname + '#cup-' + id);
  } catch (x) {
    err = x.message;
    if (x.status === 403 || x.status === 404 || x.status === 409) {
      T = null; history.replaceState(null, '', location.pathname);
    } else if (T) T.retry = true;
  }
  if ($('#friends').classList.contains('on')) draw();
}

/* ---------- small overlays ---------- */
let tT = 0; function toast(s, ms = 2200) { const t = $('#ntoast'); t.textContent = s; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(() => t.classList.remove('on'), ms); }
function wait(s, sub = '') { const w = $('#nwait'); if (!s) return w.classList.remove('on'); w.querySelector('b').textContent = s; w.querySelector('span').textContent = sub; w.classList.add('on'); }
function records(el, owner) {
  const box = document.createElement('details');
  box.id = 'records';
  box.innerHTML = '<summary>Head to head</summary><div></div>';
  $('#fJoin').after(box);
  const list = box.querySelector('div');
  box.ontoggle = async () => {
    if (!box.open) return;
    list.textContent = 'Loading matches…';
    try {
      const { rivals } = await N.rivalries();
      if (!el.contains(box) || owner !== N.who()) return;
      list.textContent = rivals.length ? '' : 'Finish a duel to start a rivalry.';
      for (const r of rivals) {
        const card = document.createElement('article');
        const lead = r.wins === r.losses ? 'Level' : r.wins > r.losses ? 'You lead' : r.name + ' leads';
        const score = r.mine_score == null ? '' : ' · Last match ' + r.mine_score + '–' + r.rival_score;
        card.innerHTML = `<b>${esc(r.name)}</b><strong>${Number(r.wins)} – ${Number(r.losses)}</strong><p>${esc(lead + score)}</p><button class="alt">Rematch</button><button class="alt">Share record</button>`;
        const [play, share] = card.querySelectorAll('button');
        play.onclick = () => c.pickArena(() => join(N.code(), true));
        share.onclick = async () => {
          const text = `Ripstorm · ${owner.name} vs ${r.name} · ${r.wins}–${r.losses}${score}`;
          try {
            if (navigator.share) await navigator.share({ title: 'Ripstorm', text });
            else { await navigator.clipboard.writeText(text); toast('Record copied'); }
          } catch (x) { if (x.name !== 'AbortError') toast('Could not share record'); }
        };
        list.append(card);
      }
    } catch { list.textContent = 'Records unavailable. Reopen to retry.'; }
  };
}

function seasonTable(el, owner) {
  const box = document.createElement('details');
  box.id = 'season';
  box.innerHTML = '<summary>Season standings</summary><div></div>';
  $('#records').after(box);
  const list = box.querySelector('div');
  box.ontoggle = async () => {
    if (!box.open) return;
    list.textContent = 'Loading standings…';
    try {
      const { month, week, season, champions } = await N.seasons();
      if (!el.contains(box) || owner !== N.who()) return;
      const table = (name, rows) => '<h4>' + esc(name) + '</h4>' + (rows.length ? rows.map(r =>
        `<p class="${r.name === owner.name ? 'me' : ''}"><b>${esc(r.name)}</b><span>${r.wins} W · ${r.losses} L</span></p>`).join('') : '<p>No matches yet</p>');
      list.innerHTML = table('This week', week) + table(month, season) +
        '<small>Most wins, then fewest losses. Weeks start Monday, 00:00 UTC.</small>' +
        (champions.length ? '<h4>Season champions</h4>' + champions.map(t => `<p><b>${esc(t.names.join(' & '))}</b>${esc(t.month)}</p>`).join('') : '');
    } catch { list.textContent = 'Standings unavailable. Reopen to retry.'; }
  };
}
