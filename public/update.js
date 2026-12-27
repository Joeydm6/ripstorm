// A previous offline release can still show the old password form on first navigation.
// Use the fresh invite entry page to update that cache before opening the game.
const gift = /^#gift-[a-z0-9]{8,24}$/.test(location.hash);
const target = './' + (gift || location.hash === '#storm-cup' ? location.hash : '');
const link = document.querySelector('a');
link.href = target;
async function update() {
  if (!('serviceWorker' in navigator)) return;
  // A new player can start immediately. The game installs its own cache.
  if (gift && !navigator.serviceWorker.controller) return;
  const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
  if (!reg.installing && !reg.waiting) await reg.update();
  const worker = reg.installing || reg.waiting || reg.active;
  if (!worker) throw Error();
  await new Promise((resolve, reject) => {
    const check = () => {
      if (worker.state === 'installed') worker.postMessage('activate-release');
      if (worker.state === 'activated') resolve();
      if (worker.state === 'redundant') reject();
    };
    worker.addEventListener('statechange', check);
    check();
  });
}
const timeout = new Promise((_, reject) => setTimeout(reject, 30000));
try {
  await Promise.race([update(), timeout]);
  location.replace(target);
} catch {
  link.hidden = false;
  document.querySelector('p').textContent = 'Update interrupted. Reload to retry.';
}
