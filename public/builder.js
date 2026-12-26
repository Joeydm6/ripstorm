// Cosmetic player portrait. It is DOM/SVG only, so it never changes a top or a fight.
import { portraitSrc, shareCard } from './portraits.js';
const $ = s => document.querySelector(s);
const SKIN = ['#7b4d38', '#b87854', '#d69a72', '#f0c4a0'];
const HAIR = ['Crew cut', 'Wave', 'Braids', 'Close crop'];
const HAIR_COLOR = ['#15191b', '#55382b', '#b35c34', '#d7e8e4'];
const JACKET = ['#f5e90a', '#ee4f1c', '#6ff0e2', '#e4f9ff'];
const GLOVES = ['#182a2c', '#f5e90a', '#ee4f1c', '#6ff0e2'];
let c, mini, editor;
let homePlayer;

const value = () => ({ skin: 2, hair: 0, hairColor: 0, jacket: 0, gloves: 0, ...(c.me.builder || {}) });
const save = next => { c.me.builder = { ...value(), ...next }; c.store(); draw(); };
const personal = () => portraitSrc(c?.me?.gift);
const personalOn = () => !!personal() && c.me.builderPortrait !== 'custom';
const choosePortrait = kind => { c.me.builderPortrait = kind; c.store(); draw(); };
const hairPath = hair => [
  '<path d="M34 47c2-20 15-31 34-31 21 0 34 12 35 33l-13 3-5-13-10 5-12-5-10 8-7 12z"/>',
  '<path d="M30 50c2-22 17-34 38-34 19 0 33 12 36 31-10-4-15-12-18-20-8 9-20 13-38 13l-9 13z"/><path d="M36 37c7-17 19-24 34-21" fill="none" stroke="currentColor" stroke-width="6"/>',
  '<path d="M32 50c3-21 17-34 36-34 18 0 31 11 35 31l-11 3-5-18-9 7-11-8-12 9-7 13z"/><path d="M36 43c-12 9-11 24-5 29M47 36c-12 18-5 31 2 38M89 36c11 16 6 30 0 38M99 43c11 10 8 24 2 29" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>',
  '<path d="M33 48c1-21 14-32 35-32 21 0 34 11 35 32l-11 4-5-16-9 8-11-8-13 7-8 12z"/><path d="M43 32h50" fill="none" stroke="currentColor" stroke-width="5"/>'
][hair];

function portrait({ id = '', compact = false } = {}) {
  const b = value(), wide = compact ? '96' : '210';
  return `<svg ${id ? `id="${id}"` : ''} class="builderPortrait${compact ? ' compact' : ''}" viewBox="0 0 136 160" width="${wide}" role="img" aria-label="Your builder" style="--skin:${SKIN[b.skin]};--hair:${HAIR_COLOR[b.hairColor]};--jacket:${JACKET[b.jacket]};--gloves:${GLOVES[b.gloves]}">
    <path class="bp-jacket" d="M13 158 20 117q8-20 29-24h38q22 4 29 24l7 41z"/><path class="bp-seam" d="M68 97v61M32 126l16 12m56-12-16 12"/>
    <path class="bp-neck" d="M55 82h26v21H55z"/><ellipse class="bp-face" cx="68" cy="56" rx="33" ry="39"/>
    <path class="bp-ear" d="M35 55q-12 1-7 16 3 8 10 6m60-22q12 1 7 16-3 8-10 6"/>
    <g class="bp-hair">${hairPath(b.hair)}</g><path class="bp-brow" d="M45 56q8-4 15 0m16 0q8-4 15 0"/><path class="bp-eye" d="M46 64h12m20 0h12"/><path class="bp-nose" d="m68 65-3 10 7 1"/><path class="bp-mouth" d="M57 83q11 6 22 0"/>
    <path class="bp-collar" d="m47 96 21 22 21-22-9 33H56z"/><path class="bp-glove" d="M17 132q-12 8-7 18 5 9 18 0l11-12-12-10zm102 0q12 8 7 18-5 9-18 0l-11-12 12-10z"/>
    <path class="bp-glow" d="M22 117h20m52 0h20"/>
  </svg>`;
}

function personalPortrait(compact = false) {
  const src = personal();
  return src ? `<img class="builderPortrait builderPersonal${compact ? ' compact' : ''}" src="${src}" alt="Your builder">` : '';
}

const shownPortrait = compact => personalOn() ? personalPortrait(compact) : portrait({ compact });

function draw() {
  const b = value();
  if (mini) mini.innerHTML = shownPortrait(true);
  const canvas = $('#builderCanvas'); if (canvas) canvas.innerHTML = shownPortrait(false);
  for (const button of editor?.querySelectorAll('[data-k]') || []) button.setAttribute('aria-pressed', String(+button.dataset.v === b[button.dataset.k]));
  for (const button of editor?.querySelectorAll('[data-portrait]') || []) button.setAttribute('aria-pressed', String((button.dataset.portrait === 'personal') === personalOn()));
  drawHomePlayer();
}

function drawHomePlayer() {
  if (!homePlayer) return;
  const featured = !!personal();
  homePlayer.hidden = !featured;
  homePlayer.classList.toggle('personal', featured);
  if (!featured) return;
  homePlayer.innerHTML = `<div class="homePlayerArt">${shownPortrait(true)}</div><div class="homePlayerCopy"><small>Your builder</small><b></b><span></span></div>`;
  const [name, top] = homePlayer.querySelectorAll('.homePlayerCopy b,.homePlayerCopy span');
  name.textContent = c.me.name || 'Builder';
  top.textContent = c.me.top || 'First top';
}

function open() { editor.classList.add('on'); draw(); }
function close() { editor.classList.remove('on'); }
function controls(key, values, names = values) { return `<div class="builderRow"><b>${key === 'hairColor' ? 'Hair colour' : key[0].toUpperCase() + key.slice(1)}</b><div>${values.map((color, i) => `<button data-k="${key}" data-v="${i}" ${color.startsWith('#') ? `style="--sw:${color}" class="swatch"` : ''} aria-label="${names[i] || color}">${color.startsWith('#') ? '<i></i>' : names[i]}</button>`).join('')}</div></div>`; }

function editorContent() {
  const personalChoices = personal() ? `<div class="builderRow portraitChoice"><b>Portrait</b><div><button data-portrait="personal">Personal</button><button data-portrait="custom">Custom</button></div></div><button class="alt portraitShare">Share with top</button>` : '';
  const customChoices = `<div id="customPortraitOptions">${controls('skin', SKIN, ['Deep', 'Warm', 'Golden', 'Light'])}${controls('hair', HAIR, HAIR)}${controls('hairColor', HAIR_COLOR, ['Black', 'Brown', 'Copper', 'Silver'])}${controls('jacket', JACKET, ['Volt', 'Buoy', 'Teal', 'Frost'])}${controls('gloves', GLOVES, ['Ink', 'Volt', 'Buoy', 'Teal'])}</div>`;
  return `<div class="builderPanel"><div class="tl"><button class="builderClose" aria-label="Close">‹</button><h2>Your builder</h2></div><div id="builderCanvas"></div>${personalChoices}${customChoices}<button class="go builderClose">Ready</button></div>`;
}

function renderEditor() {
  editor.innerHTML = editorContent();
  editor.querySelectorAll('.builderClose').forEach(button => button.onclick = close);
  draw();
}

async function sharePortrait() {
  const button = $('.portraitShare');
  button.disabled = true;
  try {
    await shareCard($('#builderCanvas img'), c.me.top || 'My top', c.renderTop);
    button.textContent = 'Share with top';
  } catch {
    button.textContent = 'Try sharing again';
  } finally { button.disabled = false; }
}

export function init(ctx) {
  c = ctx;
  if ($('#builderEditor')) return;
  if (!document.querySelector('link[href="builder.css"]')) { const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'builder.css'; document.head.append(css); }
  const setting = document.createElement('button'); setting.id = 'builderOpen'; setting.className = 'alt'; setting.innerHTML = '<span>Builder</span><small>Face, hair and jacket</small>';
  $('#settings .p').insertBefore(setting, $('#rs'));
  editor = document.createElement('div'); editor.id = 'builderEditor'; editor.className = 'scr';
  renderEditor();
  document.body.append(editor);
  mini = document.createElement('div'); mini.id = 'builderMini'; mini.setAttribute('aria-hidden', 'true'); document.body.append(mini);
  homePlayer = document.createElement('div'); homePlayer.id = 'homePlayer'; homePlayer.setAttribute('aria-hidden', 'true');
  $('#home').append(homePlayer);
  setting.onclick = () => { renderEditor(); open(); };
  editor.addEventListener('click', e => { const button = e.target.closest('[data-k]'); if (button) save({ [button.dataset.k]: +button.dataset.v }); const kind = e.target.closest('[data-portrait]'); if (kind) choosePortrait(kind.dataset.portrait); if (e.target.closest('.portraitShare')) sharePortrait(); });
  const show = () => { const mode = ['shop', 'aim', 'end', 'home'].find(id => $('#' + id)?.classList.contains('on')); if (mode && mode !== mini.dataset.mode) draw(); mini.dataset.mode = mode || ''; };
  const watch = new MutationObserver(show);
  ['shop', 'aim', 'end', 'home'].forEach(id => $('#'+id) && watch.observe($('#' + id), { attributes: true, attributeFilter: ['class'] }));
  draw(); show();
}
