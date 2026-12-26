// Storm Cup presentation. It owns only short-lived DOM and never changes a match.
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[ch]);
const safePortrait = player => /^[a-z]+$/.test(player?.portrait || '') ? `img/${player.portrait}.webp` : '';
const initials = player => String(player?.name || 'Storm rider').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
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
  const when = requested > Date.now() + 3000 ? requested : Date.now() + 3000;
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
  const sky = pen.createLinearGradient(0, 0, 0, 1200); sky.addColorStop(0, '#173f46'); sky.addColorStop(.52, '#061e23'); sky.addColorStop(1, '#071d21'); pen.fillStyle = sky; pen.fillRect(0, 0, 1080, 1320);
  pen.strokeStyle = '#f5e90a'; pen.lineWidth = 12; pen.beginPath(); pen.moveTo(58, 160); pen.lineTo(1022, 160); pen.stroke();
  const logo = await loadImage('logo.svg').catch(() => null); if (logo) pen.drawImage(logo, 66, 55, 390, 105);
  const portrait = await loadImage(safePortrait(winner)).catch(() => null);
  if (portrait) { pen.save(); pen.beginPath(); pen.moveTo(0, 300); pen.lineTo(510, 210); pen.lineTo(580, 1120); pen.lineTo(0, 1260); pen.clip(); pen.drawImage(portrait, -120, 235, 720, 720); pen.restore(); }
  pen.fillStyle = '#0a2529'; pen.fillRect(0, 1270, 1080, 650);
  pen.fillStyle = '#6ff0e2'; pen.font = '700 32px Txt, sans-serif'; pen.fillText('STORM CUP CHAMPION', 66, 1330);
  text(pen, winner?.name || 'Storm rider', 62, 1438, 118, '#f5e90a');
  pen.fillStyle = '#eef8f5'; pen.font = '700 38px Txt, sans-serif'; pen.fillText((final.score ? `FINAL · ${final.score.join(' – ')} ${opponent?.name || ''}` : final.cause === 'walkover' ? 'FINAL · WALKOVER' : 'FINAL · DECIDING ROUND').slice(0, 42), 66, 1505);
  pen.fillStyle = '#a9c6c4'; pen.font = '700 30px Txt, sans-serif'; pen.fillText((final.cause || 'Deciding round').toString().toUpperCase(), 66, 1558);
  pen.fillStyle = '#6ff0e2'; pen.font = '700 26px Txt, sans-serif'; pen.fillText('ROAD TO THE CUP', 66, 1650);
  route(data, winner).forEach((name, i) => { pen.fillStyle = i === route(data, winner).length - 1 ? '#f5e90a' : '#eef8f5'; pen.font = '700 38px Txt, sans-serif'; pen.fillText(`${i + 1}. ${name}`, 74, 1710 + i * 58); });
  try { ctx?.renderTop?.(pen, 518, 270, 510, winner?.build); } catch { /* The portrait and result remain shareable if WebGL is unavailable. */ }
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('Card export failed')), 'image/png'));
}

export function mountChampion(root, data, ctx) {
  const winner = data?.champion;
  if (!root || !winner || root.querySelector('.championMoment')) return;
  const final = finalMatch(data) || {};
  const opponents = route(data, winner);
  const panel = document.createElement('section'); panel.className = 'championMoment';
  const titles = Number(winner.titles || winner.titleCount || 0);
  panel.innerHTML = `<div><small>Title secured${titles > 1 ? ` · ${titles} titles` : ''}</small><h3>${esc(winner.name)} takes Platform 7</h3><p>${esc((final.cause || 'Final win').toString())} · ${opponents.length} wins to the cup</p></div><button class="go">Share champion card</button>`;
  panel.querySelector('button').onclick = async event => {
    const button = event.currentTarget; button.disabled = true; button.textContent = 'Making card';
    try {
      const blob = await championCard(data, ctx); const file = new File([blob], 'ripstorm-champion.png', { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) { await navigator.share({ title: 'Storm Cup champion', files: [file] }); button.textContent = 'Shared'; }
      else { const link = document.createElement('a'); link.href = URL.createObjectURL(file); link.download = file.name; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 30000); button.textContent = 'Card downloaded'; }
    } catch (error) { button.textContent = error?.name === 'AbortError' ? 'Share champion card' : 'Card unavailable'; }
    finally { button.disabled = false; }
  };
  (root.querySelector('.cupChampion') || root).after(panel);
}
