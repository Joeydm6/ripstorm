const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const art = p => p?.portrait && /^[a-z]+$/.test(p.portrait)
  ? `<img src="img/${p.portrait}.webp" alt="">`
  : `<i aria-hidden="true">${p ? esc(p.name.slice(0, 2).toUpperCase()) : '–'}</i>`;
const trophy = '<img class="cupTrophy" src="img/trophy.webp" alt="">';
const includes = (m, id) => m.a?.id === id || m.b?.id === id;
const keyOf = m => m.round + '/' + m.slot;
const stage = (d, round) => ['Final','Semifinals','Quarterfinals','Round of 16'][Math.log2(d.bracket) - round];

// Downstream pairings and title badges can give away a result too.
export function visibleCup(data, viewed, now = Date.now()) {
  const last = Math.log2(data.bracket);
  let through = last;
  const masked = data.matches.map(m => {
    if (!m.played || includes(m, data.you) || viewed?.has(keyOf(m))) return m;
    const sealed = m.winner && m.round === last && m.watchable;
    if (m.revealAt <= now && !sealed) return m;
    if (m.winner) through = Math.min(through, m.round);
    return { ...m, hidden: true, winner: null, status: 'live', score: null, top: null, build: null, cause: null,
      showResult: !!sealed && m.revealAt <= now };
  });
  const matches = masked.filter(m => m.round <= through);
  const champion = matches.some(m => m.round === last && m.winner) ? data.champion : null;
  return { ...data, matches, champion };
}

function nextAction(d, mine) {
  if (!d.started || d.champion) return '';
  const last = d.matches.filter(m => includes(m, d.you)).at(-1);
  const final = d.matches.find(m => m.round === Math.log2(d.bracket));
  const lost = last?.winner && last.winner.id !== d.you;
  const pending = d.matches.filter(m => !m.winner && m.a && m.b && !m.room);
  const next = final || pending.find(m => m.slot === (last?.slot ^ 1) && m.round === last?.round) ||
    pending.find(m => m.status === 'live') || pending[0];
  let head, message;
  if (mine) {
    const rival = mine.a.id === d.you ? mine.b : mine.a;
    head = stage(d, mine.round) + ' · Your match';
    message = 'You vs ' + rival.name;
  } else if (final) {
    head = 'Storm Cup final';
    message = final.a.name + ' vs ' + final.b.name;
  } else {
    head = lost ? 'Out of the cup · Spectating' : last?.winner ? (last.bye ? 'Bye · You advance' : 'You’re through') : 'In the stands';
    const pair = next && next.a.name + ' vs ' + next.b.name;
    const rival = !lost && last && d.matches.find(m => m.round === last.round && m.slot === (last.slot ^ 1))?.winner;
    message = rival ? 'Next vs ' + rival.name + ' · Waiting for this round' : !next ? 'Waiting for the draw' : lost || !last ? pair : 'Waiting for ' + pair;
  }
  const action = !mine && next ? `<button class="go" data-watch="${next.round}" data-slot="${next.slot}">${final ? 'Watch final' : 'Follow live'}</button>` : '';
  return `<div class="cupNext"><div><small>${esc(head)}</small><b>${esc(message)}</b></div>${action}
    ${!mine && final?.showResult ? '<button id="cReveal" class="alt">Reveal result</button>' : ''}</div>`;
}

function lobby(d, active) {
  const seats = Array.from({length:d.size}, (_, i) => {
    const p = d.seats[i], absent = p && d.absent?.includes(p.id);
    return `<li class="cupSeat${p ? '' : ' open'}${absent ? ' absent' : ''}${p?.id === d.you ? ' mine' : ''}" ${p ? 'data-player="' + esc(p.id) + '"' : ''}>
      ${art(p)}<span>${p ? esc(p.name) : 'Open seat'}</span>
      <small>${absent ? 'No show' : !p ? 'Seat ' + (i+1) : p.defending ? 'Defending champion' : p.titles ? 'Cup champion ×' + p.titles : p.id === d.you ? 'You' : 'Ready'}</small></li>`;
  }).join('');
  const byes = active >= 3 ? 2 ** Math.ceil(Math.log2(active)) - active : 0;
  const note = active < 3 ? 'At least three players are needed.' : !d.isHost ? 'The host will draw the matchups.'
    : byes ? `Draw now for ${byes} automatic advance${byes === 1 ? '' : 's'}.` : 'Everyone marked ready will play.';
  return `<section class="cupLobby"><h3>Roll call <em>${active} / ${d.size} ready</em></h3><p>${note}</p><ol class="cupSeats">${seats}</ol></section>`;
}

function bracket(d) {
  const size = d.bracket || 2 ** Math.ceil(Math.log2(d.seats.length));
  const last = Math.log2(size);
  const title = r => ['Final','Semifinals','Quarterfinals','Round of 16'][last-r];
  const short = r => ['F','SF','QF','R'][last-r];
  const columns = Array.from({length:last}, (_, i) => {
    const round = i+1, count = size / (2 ** round);
    const cards = Array.from({length:count}, (_, slot) => {
      const m = d.matches.find(x => x.round === round && x.slot === slot);
      const fighter = (p,k) => {
        const previous = slot*2+k;
        const prior = d.matches.find(x => x.round === i && x.slot === previous);
        const player = p || prior?.winner;
        const label = player ? player.name : m ? 'Bye' : 'Winner ' + short(i) + (previous+1);
        return `<div class="cupFighter${player && player.id === m?.winner?.id ? ' winner' : ''}${player && player.id === m?.noShow ? ' absent' : ''}">${art(player)}<b>${esc(label)}</b></div>`;
      };
      const status = !m ? 'Next up' : m.bye ? 'Bye' : m.noShow ? 'Walkover' : m.winner ? 'Finished' : m.room ? 'Your match' : m.hidden ? 'On air' : m.played ? 'In progress' : 'Paired';
      const watch = m?.a && m.b && !m.room && !m.noShow && (!m.winner || (m.watchable ?? !!m.winner));
      return `<div class="cupTie"><article class="cupMatch${m?.room ? ' mine' : ''}${m ? '' : ' future'}" data-round="${round}" data-slot="${slot}">
        <small>${short(round)}${slot+1} · ${status}${m?.score && m.played ? ' · ' + m.score.join('–') : ''}</small>${fighter(m?.a,0)}${fighter(m?.b,1)}
        ${watch ? `<button class="alt cupWatch" data-watch="${round}" data-slot="${slot}">${m.winner ? 'Replay finish' : 'Follow live'}</button>` : ''}</article></div>`;
    }).join('');
    return `<section class="cupRound"><h4>${title(round)}</h4>${cards}</section>`;
  }).join('');
  return `<section class="cupBracket"><h3>Road to the cup</h3><div class="cupRounds">${columns}</div></section>`;
}

export function cupView(id,d) {
  const active = d.seats.filter(p => !d.absent?.includes(p.id)).length;
  const mine = d.matches.find(m => m.room && !m.winner);
  const champ = d.champion;
  const headline = champ ? `<section class="cupChampion">${art(champ)}<div><small>Storm Cup champion</small><h2>${esc(champ.name)}</h2></div>${trophy}</section>`
    : `<header class="cupHero"><div><small>${d.size} player tournament</small><h2>Storm Cup</h2><div class="cupCode">Cup code <b>${esc(id)}</b></div></div>${trophy}</header>`;
  return `<section class="stormCup">${headline}
    ${nextAction(d, mine)}
    <div class="cupActions"><button class="${mine || d.canStart || d.started ? 'alt' : 'go'}" id="cShare">${d.started ? 'Share bracket' : 'Invite players'}</button>
    ${!mine && !champ && !d.matches.some(m => m.round === Math.log2(d.bracket)) ? '<button class="alt" id="cPractice">Practice rip</button>' : ''}
    ${d.canStart ? '<button class="go" id="cStart">Draw matches</button>' : ''}
    ${mine ? '<button class="go" id="cPlay">Play your match</button>' : ''}</div>
    ${d.started ? bracket(d) : lobby(d, active)}</section>`;
}
