import { challenge, who } from './net.js';

const $ = s => document.querySelector(s);
const pattern = /^#challenge-([a-f0-9]{32})$/;
let target = pattern.exec(location.hash)?.[1], current, screen, ui;
export const invited = () => !!target;
export function mount(ctx, redraw) {
  const box = document.createElement('div');
  box.id = 'challenges';
  $('#records').after(box);
  ui = { ctx, redraw };
  const id = target;
  target = null;
  if (id) return queueMicrotask(() => read(id));
  const recent = localStorage.getItem('ripstorm-challenge:' + who().name);
  box.innerHTML = '<button class="alt" id="asyncNew">Challenge a friend later</button>' +
    (recent ? '<button class="alt" id="asyncLast">Last challenge</button>' : '');
  $('#asyncNew').onclick = () => prepare('');
  if (recent) $('#asyncLast').onclick = () => read(recent);
}
function panel(message, buttons) {
  const { ctx } = ui;
  ctx.setMode('panel'); ctx.show('friends');
  const box = $('#fren');
  box.replaceChildren();
  const heading = document.createElement('h3');
  heading.textContent = 'One round · Exhibition';
  const p = document.createElement('p');
  p.textContent = message;
  box.append(heading, p);
  for (const [label, action] of buttons) {
    const b = document.createElement('button');
    b.className = box.querySelector('button') ? 'alt' : 'go';
    b.textContent = label;
    b.onclick = action;
    box.append(b);
  }
  screen = p;
  return p;
}
function close() {
  current = null;
  history.replaceState(null, '', location.pathname);
  ui.redraw();
}
function prepare(id) {
  panel('Launch once on Platform 7. Both pulls stay hidden until the second player launches. No XP or parts. The link lasts three days.',
    [['Launch', () => ui.ctx.challengeAim(launch => submit(id, launch), close)], ['Cancel', close]]);
}
async function submit(id, launch) {
  const build = ui.ctx.me.build;
  await read(id, { build, launch });
}
async function read(id, data) {
  const owner = who(), p = panel('Checking challenge…', []);
  try {
    const result = await challenge(id, data);
    if (!p.isConnected || owner !== who() || !$('#friends.on')) return;
    current = result;
    history.replaceState(null, '', location.pathname + '#challenge-' + result.id);
    if (result.seat < 0) {
      panel(result.names[0] + ' locked a launch. Bring your fitted top to Platform 7. No XP or parts.',
        [['Accept and launch', () => ui.ctx.challengeAim(launch => submit(id, launch), close)], ['Back', close]]);
      return;
    }
    localStorage.setItem('ripstorm-challenge:' + owner.name, result.id);
    showResult(false);
  } catch (x) {
    if (p.isConnected && $('#friends.on')) panel(x.message, [['Back to friends', close]]);
  }
}
function showResult(watched) {
  const { id, fight, names, expires } = current;
  if (!fight) {
    panel('Launch locked. Send this private link to one friend. First reply takes the seat. Expires ' + new Date(expires).toLocaleDateString('en-GB') + '.',
      [['Share challenge', share], ['Check for reply', () => read(id)], ['Back to friends', close]]);
  } else {
    const text = watched ? (fight.winner == null ? 'Draw' : names[fight.winner] + ' wins by ' + fight.cause) : names.join(' vs ') + ' · Both launches locked.';
    panel(text, [[watched ? 'Watch again' : 'Watch fight', () => ui.ctx.watchChallenge(current, () => showResult(true))], ['Back to friends', close]]);
  }
}
async function share() {
  const url = location.origin + location.pathname + '#challenge-' + current.id;
  try {
    if (navigator.share) await navigator.share({ title: 'Ripstorm', text: 'Can you beat my launch?', url });
    else { await navigator.clipboard.writeText(url); screen.textContent = 'Private challenge link copied.'; }
  } catch (x) { if (x.name !== 'AbortError') screen.textContent = url; }
}
