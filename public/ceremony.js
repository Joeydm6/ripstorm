// Storm Cup presentation. It owns only short-lived DOM and never changes a match.
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[ch]);
const safePortrait = player => /^[a-z]+$/.test(player?.portrait || '') ? `img/${player.portrait}.webp` : '';
const initials = player => String(player?.name || 'Storm rider').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
const finishName = cause => ({ ringout: 'Ring out', spinout: 'Spin out', burst: 'Burst', forfeit: 'Forfeit', walkover: 'Walkover' }[cause] || 'Final win');
const finalMatch = data => data?.matches?.find(match => match.round === Math.log2(data.bracket || 2 ** Math.ceil(Math.log2(data?.size || 3))));
const route = (data, champion) => (data?.matches || []).filter(match => match.winner?.id === champion?.id).sort((a, b) => a.round - b.round).map(match => {
  const foe = match.a?.id === champion?.id ? match.b : match.a;
  return foe?.name || 'Bye';
});

function playerFace(player, side = '') {
  const src = safePortrait(player);
  return `<section class="ceremonyFace ${side}"><div>${src ? `<img src="${src}" alt="">` : `<i>${esc(initials(player))}</i>`}</div><small>${side === 'left' ? 'Finalist' : 'Challenger'}</small><b>${esc(player?.name || 'Storm rider')}</b></section>`;
}

function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

export async function finalEntrance(data, ctx, done = () => {}) {
  const final = finalMatch(data);
  if (!final?.a || !final?.b || document.querySelector('#cupFinalEntrance')) return done();
  const reduce = ctx?.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const requested = Number(data.finalAt) || 0;
  // Every device gets a readable 3-2-1, even after a late state refresh.
  const when = Math.max(Date.now() + 3000, Math.min(requested, Date.now() + 6500));
  const root = document.createElement('section');
  root.id = 'cupFinalEntrance';
  root.className = 'cupFinalEntrance';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Storm Cup final');
  const leftRoute = route(data, final.a).map(name => `<li>${esc(name)}</li>`).join('') || '<li>Final</li>';
  const rightRoute = route(data, final.b).map(name => `<li>${esc(name)}</li>`).join('') || '<li>Final</li>';
  const defending = data.defending?.id && [final.a.id, final.b.id].includes(data.defending.id)
    ? `<p class="ceremonyDefending">Defending champion · ${esc(data.defending.name)}</p>` : '';
  root.innerHTML = `<div class="ceremonyStorm"></div><header><img src="img/trophy.webp" alt=""><small>Storm Cup</small><h2>The final</h2><p>Platform 7</p>${defending}</header><main>${playerFace(final.a, 'left')}<div class="ceremonyVs"><b>VS</b><span class="ceremonyCount">3</span></div>${playerFace(final.b, 'right')}</main><footer><ol>${leftRoute}</ol><button class="alt ceremonySkip">Skip intro</button><ol>${rightRoute}</ol></footer>`;
  document.body.append(root);
  const skip = root.querySelector('.ceremonySkip');
  let closed = false;
  const close = () => { if (closed) return; closed = true; root.remove(); done(); };
  skip.onclick = close;
  if (reduce) return close();
  ctx?.audio?.play?.('thunder', .45);
  ctx?.vib?.(24);
  void root.offsetWidth;
  root.classList.add('on');
  const countdownAt = when - 3000;
  if (countdownAt > Date.now()) await wait(countdownAt - Date.now());
  if (closed) return;
  const count = root.querySelector('.ceremonyCount');
  let last = -1;
  await new Promise(resolve => {
    const tick = () => {
      if (closed) return resolve();
      const remain = Math.max(0, when - Date.now());
      const value = Math.max(1, Math.min(3, Math.ceil(remain / 1000)));
      if (value !== last) { last = value; count.textContent = String(value); ctx?.audio?.play?.(value === 1 ? 'thunder' : 'tick', value === 1 ? .45 : .55); ctx?.vib?.(value === 1 ? 28 : 12); }
      if (!remain) return resolve();
      requestAnimationFrame(tick);
    };
    tick();
  });
  if (closed) return;
  count.textContent = 'GO';
  ctx?.audio?.play?.('cheer', .55);
  await wait(2400);
  close();
}

function fontReady() { return document.fonts?.ready || Promise.resolve(); }
function loadImage(src) { return new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = src; }); }
function text(ctx, value, x, y, size, color, max = 940) { ctx.fillStyle = color; ctx.font = `900 ${size}px Disp, Impact, sans-serif`; ctx.fillText(String(value).slice(0, 24), x, y, max); }

async function championCard(data, ctx) {
  const winner = data.champion;
  const final = finalMatch(data) || {};
  const opponent = final.a?.id === winner?.id ? final.b : final.a;
  const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1920;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#071d21'; pen.fillRect(0, 0, canvas.width, canvas.height);
  const asset = src => src && loadImage(src).catch(() => null);
  const [logo, sky, portrait, trophy] = await Promise.all([
    asset('logo.svg'), asset('img/storm.webp'), asset(safePortrait(winner)), asset('img/trophy.webp'), fontReady()
  ]);
  if (sky) {
    const scale = Math.max(1080 / sky.width, 1410 / sky.height);
    pen.drawImage(sky, (1080 - sky.width * scale) / 2, 0, sky.width * scale, sky.height * scale);
  }
  const shade = pen.createLinearGradient(0, 0, 0, 1400);
  shade.addColorStop(0, '#071d21cc'); shade.addColorStop(.55, '#071d2144'); shade.addColorStop(1, '#071d21');
  pen.fillStyle = shade; pen.fillRect(0, 0, 1080, 1410);
  function label(name, x, y, size, color, width = 950) {
    pen.fillStyle = color; pen.font = '700 ' + size + 'px Txt, sans-serif'; pen.fillText(name, x, y, width);
  }
  if (logo) pen.drawImage(logo, 60, 38, 390, 105);
  label('PLATFORM 7', 755, 115, 38, '#6ff0e2');
  pen.fillStyle = '#f5e90a'; pen.fillRect(60, 163, 960, 8);
  pen.save(); pen.translate(58, 335); pen.transform(1, 0, -.12, 1, 0, 0);
  text(pen, 'STORM CUP CHAMPION', 0, 0, 155, '#f5e90a', 940); pen.restore();
  if (portrait) pen.drawImage(portrait, -190, 378, 930, 930);
  else text(pen, initials(winner), 80, 890, 320, '#6ff0e2', 450);
  if (trophy) pen.drawImage(trophy, 585, 375, 420, 420);
  if (winner.build) {
    pen.save(); pen.beginPath(); pen.arc(777, 990, 254, 0, Math.PI * 2);
    pen.strokeStyle = '#f5e90a'; pen.lineWidth = 20; pen.stroke(); pen.clip();
    try { ctx?.renderTop?.(pen, 518, 731, 518, winner.build); } finally { pen.restore(); }
  }
  pen.beginPath(); pen.moveTo(0, 1300); pen.lineTo(1080, 1218);
  pen.lineTo(1080, 1920); pen.lineTo(0, 1920); pen.closePath(); pen.fillStyle = '#0a2529'; pen.fill();
  pen.lineWidth = 10; pen.strokeStyle = '#f5e90a'; pen.stroke();
  const score = final.score && (final.a?.id === winner.id ? final.score : [...final.score].reverse());
  text(pen, winner.name.toUpperCase(), 62, 1438, 148, '#f5e90a');
  const result = score ? score.join(' – ') + '  vs  ' + opponent.name : 'WALKOVER';
  label('FINAL   ' + result, 66, 1510, 46, '#eef8f5');
  const finisher = finishName(final.cause);
  label([winner.top, finisher].filter(Boolean).join('   /   ').toUpperCase(), 66, 1575, 37, '#6ff0e2');
  label('ROAD TO THE CUP', 66, 1665, 31, '#a9c6c4');
  const path = route(data, winner);
  path.forEach((name, i) => {
    const x = 66 + (i % 2) * 484, y = 1740 + Math.floor(i / 2) * 80;
    label('0' + (i + 1), x, y, 35, '#6ff0e2');
    label(name, x + 70, y, 44, i === path.length - 1 ? '#f5e90a' : '#eef8f5', 378);
  });
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('Card export failed')), 'image/png'));
}

export function mountChampion(root, data, ctx) {
  const winner = data?.champion;
  if (!root || !winner || root.querySelector('.championMoment')) return;
  const final = finalMatch(data) || {};
  const wins = data.matches.filter(m => m.winner?.id === winner.id && !m.bye).length;
  const panel = document.createElement('section'); panel.className = 'championMoment';
  const titles = Number(winner.titles || winner.titleCount || 0);
  panel.innerHTML = `<div><small>Title secured${titles > 1 ? ` · ${titles} titles` : ''}</small><h3>${esc(winner.name)} takes Platform 7</h3><p>${esc(finishName(final.cause))} · ${wins} win${wins === 1 ? '' : 's'} to the cup</p></div><button class="go">Share champion card</button>`;
  // Have the file ready before the tap. Safari needs the share call
  // inside the user gesture, before asynchronous canvas encoding.
  const button = panel.querySelector('button');
  button.disabled = true;
  championCard(data, ctx).then(blob => {
    const file = new File([blob], 'ripstorm-champion.png', { type: 'image/png' });
    button.disabled = false;
    const download = () => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file); link.download = file.name; link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      button.textContent = 'Card downloaded';
    };
    button.onclick = async () => {
      button.disabled = true;
      try {
        if (navigator.share && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ title: 'Storm Cup champion', files: [file] });
          button.textContent = 'Shared';
        } else download();
      } catch (error) {
        if (error?.name === 'AbortError') button.textContent = 'Share champion card';
        else { button.textContent = 'Download card'; button.onclick = download; }
      } finally { button.disabled = false; }
    };
  }).catch(() => { button.textContent = 'Card unavailable'; });
  (root.querySelector('.cupChampion') || root).after(panel);
}
