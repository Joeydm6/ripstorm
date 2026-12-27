// Online transport: account, cloud save and the live room socket. Talks only to the Ripstorm Worker.
// No database key ever reaches the browser: the Worker holds the Neon connection string as a secret.
import { portraitSrc } from './portraits.js';
const LIVE = 'https://ripstorm.foil-circle.workers.dev'; // the deployed Worker (docs/ONLINE.md). Empty keeps online off.
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
export const API = (local ? localStorage.getItem('ripstorm-api') || 'http://localhost:8787' : LIVE).replace(/\/$/, '');
export const on = () => !!API;
let acct = null; try { acct = JSON.parse(localStorage.getItem('ripstorm-acct') || 'null'); } catch { }
// A gift link is a credential. Remove the raw code stored by older builds.
try { localStorage.removeItem('ripstorm-code'); } catch { }
export const who = () => acct;
const keep = a => { clearTimeout(saveT); last = null; acct = a; a ? localStorage.setItem('ripstorm-acct', JSON.stringify(a)) : localStorage.removeItem('ripstorm-acct'); };

async function call(path, body, method = body ? 'POST' : 'GET') {
  const owner = acct;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const r = await fetch(API + path, { method, signal: controller.signal, headers: { 'Content-Type': 'application/json', ...(owner ? { Authorization: 'Bearer ' + owner.token } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = r.status === 204 ? null : await r.json().catch(() => null);
    if (r.status === 401 && acct && acct === owner) keep(null);
    if (!r.ok || (!data && r.status !== 204)) throw Object.assign(new Error(data?.error || 'No connection.'), { status: r.status });
    return data;
  } finally { clearTimeout(timeout); }
}
export async function signUp(code, name, pass) { const j = await call('/signup', { code, name, pass }); keep({ token: j.token, name: j.name }); return j; }
export async function signIn(name, pass) { const j = await call('/signin', { name, pass }); keep({ token: j.token, name: j.name }); return j; }
export async function gift(code, name) {
  const j = await call('/gift', { code, name });
  if (!j.token || (acct && acct.name !== j.name)) throw Error('This gift belongs to another signed-in player. Sign out first.');
  keep({ token: j.token, name: j.name });
  return j;
}
export const signOut = () => { flush(); keep(null); };
// Send only the public artwork key, never the invitation or the save.
const cupArt = me => me?.builderPortrait === 'custom' ? undefined : portraitSrc(me?.gift).match(/^img\/([a-z]+)\.webp$/)?.[1];
export const createTournament = (size, me) => call('/tournament', { size, manual: true, portrait: cupArt(me) });
export const joinTournament = (id, me) => call(`/tournament/${id}/join`, { portrait: cupArt(me) });
export const attendance = (cup, id, absent, round, slot) => call(`/tournament/${cup}/attendance`, { id, absent, round, slot });
export const cheer = (id, choice) => call('/tournament/' + id + '/' + choice, {});
export const startTournament = id => call(`/tournament/${id}/start`, {});
export const tournament = id => call(`/tournament/${id}`);
export const watch = (id, round, slot, after) => call(`/tournament/${id}/watch/${round}/${slot}` + (after == null ? '' : '?after=' + after));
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
    else if (last && acct) saveT = setTimeout(sendSave, 8000);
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
// A new socket may send game input only after receiving its own seat snapshot.
// In particular an iOS foreground event can precede the close of the old socket.
export function room(id, hello, on, cup = '') {
  const owner = acct;
  let ws, closed = false, ready = false, joined = false, tries = 0, since = 0;
  let retry, watchdog, ping, nextPing;
  const clear = () => { clearTimeout(retry); clearTimeout(watchdog); clearInterval(ping); };
  function detach() {
    clear(); ready = false;
    if (!ws) return;
    ws.onclose = ws.onerror = ws.onmessage = ws.onopen = null;
    ws.close(); ws = null;
  }
  function close() {
    closed = true; detach();
    removeEventListener('online', wake);
    removeEventListener('pageshow', wake);
    document.removeEventListener('visibilitychange', wake);
  }
  function reconnect() {
    if (closed) return;
    detach();
    since ||= Date.now();
    if (owner !== acct || (!joined && tries >= 3 && navigator.onLine) || Date.now() - since > 30000) {
      close(); on({ t: 'lost', never: !joined }); return;
    }
    on({ t: 'retry' });
    retry = setTimeout(open, Math.min(3000, 350 * 2 ** tries++));
  }
  function send(m) {
    if (!ready || ws?.readyState !== 1) return false;
    try { ws.send(JSON.stringify(m)); return true; }
    catch { reconnect(); return false; }
  }
  function probe() {
    if (ready && ws?.readyState !== 1) return reconnect();
    if (!send({ t: 'ping' })) return;
    nextPing = Date.now() + 8000;
    clearTimeout(watchdog);
    watchdog = setTimeout(reconnect, 4500);
  }
  function wake() {
    if (document.hidden || closed) return;
    if (ready && ws?.readyState === 1) probe();
    else if (!ws || ws.readyState >= 2) open();
  }
  function open() {
    if (closed || owner !== acct) return;
    detach();
    const url = new URL(API.replace(/^http/, 'ws') + '/room/' + id);
    url.searchParams.set('t', owner.token);
    if (cup) url.searchParams.set('cup', cup);
    ws = new WebSocket(url);
    watchdog = setTimeout(reconnect, 6500);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', ...hello() }));
    ws.onmessage = e => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'room') {
        ready = joined = true; tries = since = 0;
        clear(); nextPing = Date.now() + 8000;
        // A dropped mobile connection can stay in CLOSING without a close event.
        ping = setInterval(() => {
          if (ws?.readyState !== 1 || Date.now() >= nextPing) probe();
        }, 1000);
      } else if (ready) clearTimeout(watchdog);
      if (m.t !== 'pong') on(m);
    };
    ws.onclose = ws.onerror = reconnect;
  }
  addEventListener('online', wake);
  addEventListener('pageshow', wake);
  document.addEventListener('visibilitychange', wake);
  open();
  return { send, close };
}
