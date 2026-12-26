import { PART } from './parts.js';

// The timing game is optional. Only the final weld spends scrap.
export function catchBolt(c, slot, cost, weld) {
  const box = document.createElement('dialog');
  box.id = 'forgeBolt';
  box.setAttribute('aria-labelledby', 'forgeTitle');
  box.innerHTML = '<small>Storm forge</small><h2 id="forgeTitle"></h2><p aria-live="polite">Catch the bolt in the yellow zone.</p><div class="rail"><i></i></div><button class="go">Catch lightning</button><button class="alt">Charge automatically</button><button class="alt">Cancel</button>';
  box.querySelector('h2').textContent = PART[slot][c.me.build[slot]].n;
  const [action, auto, cancel] = box.querySelectorAll('button'), bolt = box.querySelector('i');
  const message = box.querySelector('p');
  let caught = false;
  function charge() {
    caught = true;
    bolt.style.animation = 'none';
    box.classList.add('charged');
    c.audio.play('lock', .7); c.vib(20);
    message.textContent = 'Charged. Weld to restore this part to 100%.';
    action.textContent = 'Weld · ' + cost + ' scrap';
    auto.hidden = true; action.focus();
  }
  action.onclick = () => {
    if (caught) {
      action.disabled = true;
      box.close(); weld(); return;
    }
    const rail = bolt.parentElement.getBoundingClientRect(), pos = bolt.getBoundingClientRect();
    const distance = Math.abs(pos.left + pos.width / 2 - rail.left - rail.width / 2);
    if (distance <= rail.width * .2) charge();
    else message.textContent = 'Missed. Try again or charge automatically.';
  };
  auto.onclick = charge;
  cancel.onclick = () => box.close();
  box.onclose = () => box.remove();
  document.body.append(box); box.showModal();
}
