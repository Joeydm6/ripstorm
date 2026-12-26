// Online transport: account, cloud save and the live room socket. Talks only to the Ripstorm Worker.
// No database key ever reaches the browser: the Worker holds the Neon connection string as a secret.
import { portraitSrc } from './portraits.js';
const LIVE = 'https://ripstorm.foil-circle.workers.dev'; // the deployed Worker (docs/ONLINE.md). Empty keeps online off.
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
export const API = (localStorage.getItem('ripstorm-api') || (local ? 'http://localhost:8787' : LIVE)).replace(/\/$/, '');
export const on = () => !!API;
let acct = null; try { acct = JSON.parse(localStorage.getItem('ripstorm-acct') || 'null'); } catch { }
export const who = () => acct;
const keep = a => { clearTimeout(saveT); last = null; acct = a; a ? localStorage.setItem('ripstorm-acct', JSON.stringify(a)) : localStorage.removeItem('ripstorm-acct'); };

async function call(path, body, method = body ? 'POST' : 'GET') {
  const owner = acct;
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', ...(acct ? { Authorization: 'Bearer ' + acct.token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (r.status === 401 && acct && acct === owner && path === '/save') keep(null); if (!r.ok) throw new Error(j.error || 'No connection.'); return j; }
export async function signUp(code, name, pass) { const j = await call('/signup', { code, name, pass }); keep({ token: j.token, name: j.name }); return j; }
export async function signIn(name, pass) { const j = await call('/signin', { name, pass }); keep({ token: j.token, name: j.name }); return j; }
export const signOut = () => { flush(); keep(null); };
// Send only the public artwork key, never the invitation or the save.
const cupArt = me => me?.builderPortrait === 'custom' ? undefined : portraitSrc(me?.gift).match(/^img\/([a-z]+)\.webp$/)?.[1];
export const createTournament = (size, me) => call('/tournament', { size, manual: true, portrait: cupArt(me) });
export const joinTournament = (id, me) => call(`/tournament/${id}/join`, { portrait: cupArt(me) });
export const attendance = (cup, id, absent, round, slot) => call(`/tournament/${cup}/attendance`, { id, absent, round, slot });
export const cheer = (id, choice) => call('/tournament/' + id + '/' + choice, {});
export const startTournament = id => call(`/tournament/${id}/start`, {});
export const tournament = id => call(`/tournament/${id}`);
export const watch = (id, round, slot) => call(`/tournament/${id}/watch/${round}/${slot}`);
export const tournamentRoom = id => call(`/tournament/${id}/room`, {});

// Capture the owner and a snapshot together. Never retry a save under another account.
export const pull = () => call('/save');
export const challenge = (id, body) => call('/challenge' + (id ? '/' + id : ''), body);
export const seasons = () => call('/seasons');
export const rivalries = () => call('/rivals');
let saveT = 0, last = null, sending = false;
export function push(me, now) {
  if (!acct || !API) return;
  last = { owner: acct, body: JSON.stringify({ data: me }) };
  clearTimeout(saveT);
  saveT = setTimeout(sendSave, now ? 0 : 4000);
}
async function sendSave() {
  const item = last;
  if (sending || !item || item.owner !== acct) return;
  sending = true;
  try {
    await call('/save', JSON.parse(item.body), 'PUT');
    if (item === last) last = null;
  } catch { /* Retry when the connection returns. */ }
  finally {
    sending = false;
    if (last && last !== item) sendSave();
  }
}
function flush() {
  if (!last || !acct || last.owner !== acct) return;
  clearTimeout(saveT);
  fetch(API + '/save', { method: 'PUT', keepalive: true, headers: {
    'Content-Type': 'application/json', Authorization: 'Bearer ' + acct.token
  }, body: last.body }).catch(() => {});
}
addEventListener('pagehide', flush);
addEventListener('online', sendSave);

// a room code: five letters and digits without the ones that look alike
export const code = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
// the room socket reconnects on its own for 30 seconds, so a phone that loses signal keeps its seat
export function room(id, hello, on, cup = '') { let ws = null, dead = false, tries = 0, t0 = 0, ping = 0, was = false;
  const open = () => { if (dead) return; ws = new WebSocket(API.replace(/^http/, 'ws') + `/room/${id}?t=${encodeURIComponent(acct.token)}${cup ? `&cup=${encodeURIComponent(cup)}` : ''}`);
    ws.onopen = () => { was = true; tries = 0; t0 = 0; ws.send(JSON.stringify({ t: 'hello', ...hello() })); clearInterval(ping); ping = setInterval(() => send({ t: 'ping' }), 20000); on({ t: 'open' }); };
    ws.onmessage = e => { try { on(JSON.parse(e.data)); } catch { } };
    ws.onclose = () => { clearInterval(ping); if (dead) return; t0 ||= Date.now(); if (!was && tries >= 2) { on({ t: 'lost', never: true }); return; } if (Date.now() - t0 > 30000) { on({ t: 'lost' }); return; } on({ t: 'retry' }); setTimeout(open, Math.min(4000, 500 * 2 ** tries++)); }; };
  const send = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  open(); return { send, close: () => { dead = true; clearInterval(ping); ws?.close(); } }; }
