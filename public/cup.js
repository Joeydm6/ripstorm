const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const art = p => p?.portrait && /^[a-z]+$/.test(p.portrait)
  ? `<img src="img/${p.portrait}.webp" alt="">`
  : `<i aria-hidden="true">${p ? esc(p.name.slice(0, 2).toUpperCase()) : '–'}</i>`;
const trophy = '<img class="cupTrophy" src="img/trophy.webp" alt="">';

function lobby(d, active) {
  const seats = Array.from({length:d.size}, (_, i) => {
    const p = d.seats[i], absent = p && d.absent?.includes(p.id);
    return `<li class="cupSeat${p ? '' : ' open'}${absent ? ' absent' : ''}${p?.id === d.you ? ' mine' : ''}" ${p ? 'data-player="' + esc(p.id) + '"' : ''}>
      ${art(p)}<span>${p ? esc(p.name) : 'Open seat'}</span>
      <small>${absent ? 'No show' : !p ? 'Seat ' + (i+1) : p.id === d.you ? 'You' : 'Ready'}</small></li>`;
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
      const status = !m ? 'Next up' : m.bye ? 'Bye' : m.noShow ? 'Walkover' : m.winner ? 'Finished' : m.room ? 'Your match' : 'Paired';
      const watch = m?.a && m.b && !m.room && !m.noShow;
      return `<div class="cupTie"><article class="cupMatch${m?.room ? ' mine' : ''}${m ? '' : ' future'}" data-round="${round}" data-slot="${slot}">
        <small>${short(round)}${slot+1} · ${status}</small>${fighter(m?.a,0)}${fighter(m?.b,1)}
        ${watch ? `<button class="alt cupWatch" data-watch="${round}" data-slot="${slot}">Watch last round</button>` : ''}</article></div>`;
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
    <div class="cupActions"><button class="${mine || d.canStart ? 'alt' : 'go'}" id="cShare">${d.started ? 'Share bracket' : 'Invite players'}</button>
    ${d.canStart ? '<button class="go" id="cStart">Draw matches</button>' : ''}
    ${mine ? '<button class="go" id="cPlay">Play your match</button>' : ''}</div>
    ${d.started ? bracket(d) : lobby(d, active)}</section>`;
}
