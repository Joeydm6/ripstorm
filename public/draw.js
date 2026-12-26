// Reveal the server's locked order. No client ever generates its own pairings.
const revealed = new Set();
const colors = { volt:'#ffda00', crimson:'#ff294b', orange:'#ff762a', emerald:'#13dc81',
  copper:'#e19445', violet:'#9963ff', teal:'#0fe8e4', cobalt:'#4783ff' };

function fighter(player, side, you, defendingId) {
  const panel = document.createElement('section');
  panel.className = 'drawSide ' + side + (player?.id === defendingId ? ' defending' : '');
  const key = player?.portrait;
  const art = Object.hasOwn(colors, key);
  panel.style.setProperty('--team', art ? colors[key] : side === 'left' ? '#38c4d2' : '#f16828');
  panel.innerHTML = '<div class="drawFace"></div><div class="drawName"><small></small><b></b></div>';
  if (art) {
    const img = new Image();
    img.src = 'img/' + key + '.webp';
    img.alt = '';
    panel.firstChild.append(img);
  } else panel.firstChild.textContent = player ? player.name.slice(0, 2).toUpperCase() : '—';
  const label = panel.querySelector('b');
  label.textContent = player?.name || 'Bye';
  label.style.setProperty('--chars', Math.max(8, label.textContent.length));
  panel.querySelector('small').textContent = player?.id === defendingId ? 'Defending champion' : player?.id === you ? 'Your match' : player ? 'Challenger' : 'Automatic advance';
  return panel;
}

export function revealDraw(id, d, c) {
  if (!d.started || d.champion || d.matches.some(m => m.winner && !m.bye)) return;
  const pairs = d.matches.filter(m => m.round === 1 && (m.a || m.b)).sort((a,b) => a.slot-b.slot);
  const defendingId = d.defending?.id || d.seats?.find(player => player?.defending)?.id;
  if (!pairs.length || document.querySelector('#cupDraw')) return;
  const key = 'ripstorm-draw-' + id;
  if (revealed.has(key)) return;
  try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch {}
  revealed.add(key);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const screen = document.createElement('dialog');
  screen.id = 'cupDraw';
  screen.setAttribute('aria-label', 'Storm Cup draw');
  screen.innerHTML = '<header><small>Storm Cup</small><h2></h2><div></div></header><main aria-live="polite"></main><footer><span></span><button class="alt">View bracket</button></footer>';
  const last = Math.log2(d.bracket || pairs.length * 2);
  screen.querySelector('h2').textContent = last === 3 ? 'Quarterfinals' : last === 2 ? 'Semifinals' : 'Round one';
  const track = screen.querySelector('header div');
  pairs.forEach(() => track.append(document.createElement('i')));
  const stage = screen.querySelector('main');
  const lookup = p => p && (d.seats.find(x => x.id === p.id) || p);
  let index = 0, timer;
  const stop = () => { clearTimeout(timer); screen.remove(); };
  screen.onclose = stop;
  screen.querySelector('button').onclick = () => screen.close();
  document.body.append(screen);
  screen.showModal();
  function turn() {
    if (index >= pairs.length || !document.querySelector('#friends.on')) return screen.close();
    const m = pairs[index];
    track.children[index].className = 'lit';
    screen.querySelector('footer span').textContent = 'Draw ' + (++index) + ' / ' + pairs.length;
    const mark = document.createElement('strong');
    mark.textContent = m.bye ? 'BYE' : 'VS';
    stage.replaceChildren(fighter(lookup(m.a), 'left', d.you, defendingId), fighter(lookup(m.b), 'right', d.you, defendingId), mark);
    c.audio.play('rip', .48);
    timer = setTimeout(() => {
      c.audio.play('big' + (index % 3), .66);
      if (m.a?.id === d.you || m.b?.id === d.you) { c.vib(25); c.audio.play('cheer', .48); }
      timer = setTimeout(turn, 1560);
    }, 420);
  }
  turn();
}
