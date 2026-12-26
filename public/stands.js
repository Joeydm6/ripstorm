// A spectator never joins a room. Only locked, server-recorded rounds are played.
import { tournament, watch } from './net.js';

export function followMatch(cup, match, c, done) {
  const panel = document.createElement('aside');
  panel.id = 'stands';
  panel.innerHTML = '<div><small></small><strong></strong><p role="status"></p></div><button class="alt">Back to cup</button>';
  document.body.append(panel);
  const title = panel.querySelector('small'), names = panel.querySelector('strong'), status = panel.querySelector('p');
  let timer, closed = false, after = match.played ? null : 0;
  const final = match.round === Math.log2(cup.data.bracket);
  const label = final ? 'Storm Cup final' : 'Storm Cup';
  title.textContent = label;
  names.textContent = match.a.name + ' vs ' + match.b.name;
  c.show(); c.setMode('panel');
  function close() {
    if (closed) return;
    closed = true; clearTimeout(timer);
    document.removeEventListener('visibilitychange', visible);
    panel.remove(); c.stopWatching(); done();
  }
  panel.querySelector('button').onclick = close;
  function schedule(message, ms = 1500) {
    status.textContent = message;
    clearTimeout(timer);
    timer = setTimeout(tick, ms);
  }
  function visible() {
    if (!document.hidden && timer) { clearTimeout(timer); tick(); }
  }
  document.addEventListener('visibilitychange', visible);
  async function tick() {
    timer = 0;
    if (closed) return;
    if (document.hidden) return schedule('Waiting for the arena');
    try {
      const data = await tournament(cup.id);
      if (closed) return;
      cup.data = data;
      const m = data.matches.find(m => m.round === match.round && m.slot === match.slot);
      if (!m || m.noShow || (m.winner && (!m.watchable || after >= m.played))) return close();
      if (!m.watchable || (after && m.played <= after)) {
        const ready = data.matches.some(x => x.room && !x.winner);
        return schedule(ready ? 'Your match is ready. Return to the cup to play.' : 'Waiting for both launches…');
      }
      const replay = await watch(cup.id, m.round, m.slot, after);
      if (closed) return;
      if (!replay?.fight || replay.round <= after) return schedule('Waiting for the next round…');
      after = replay.round;
      title.textContent = (match.winner ? 'Replay' : 'Live') + ' · ' + label + ' · R' + after;
      panel.classList.add('playing');
      c.watchChallenge(replay, () => {
        if (closed) return;
        panel.classList.remove('playing');
        c.stopWatching(); c.show();
        const over = replay.over || (m.winner && after === m.played);
        if (over) {
          cup.viewed ||= new Set();
          cup.viewed.add(m.round + '/' + m.slot);
          return close();
        }
        title.textContent = label;
        names.textContent = replay.names.join('  vs  ');
        schedule(replay.pts.join(' – ') + '  ·  Waiting for the next round', 850);
      });
    } catch (e) {
      if (closed) return;
      if ([401,403,404].includes(e.status)) return close();
      schedule(e.status === 409 ? 'Waiting for both launches…' : 'Reconnecting to the arena…', 2200);
    }
  }
  status.textContent = 'Joining the stands…';
  tick();
}
