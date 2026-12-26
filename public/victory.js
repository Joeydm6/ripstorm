const make = (tag, className, text) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
};

const clean = value => String(value || '').trim();

function initials(name) {
  const letters = clean(name).split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]);
  return (letters.join('') || 'YOU').toUpperCase();
}

function cupLine(cup, final) {
  if (final) return 'STORM CUP CHAMPION';
  if (cup) return `INTO THE ${clean(cup).toUpperCase()}`;
  return 'MATCH WON';
}

export function createVictory() {
  const root = make('section', 'victory');
  root.hidden = true;
  root.setAttribute('aria-live', 'polite');
  root.setAttribute('aria-atomic', 'true');
  root.setAttribute('role', 'status');

  const wash = make('div', 'victory__wash');
  const rays = make('div', 'victory__rays');
  const particles = make('div', 'victory__particles');
  particles.setAttribute('aria-hidden', 'true');

  const portrait = make('div', 'victory__portrait');
  portrait.setAttribute('aria-hidden', 'true');
  const portraitGlow = make('div', 'victory__portrait-glow');
  const portraitArt = make('div', 'victory__portrait-art');
  portrait.append(portraitGlow, portraitArt);

  const card = make('div', 'victory__card');
  const kicker = make('div', 'victory__kicker');
  const title = make('h2', 'victory__title');
  const detail = make('div', 'victory__detail');
  const scoreBox = make('div', 'victory__score');
  const scoreWinner = make('b', 'victory__score-winner');
  const scoreDash = make('span', 'victory__score-dash', '—');
  const scoreFoe = make('span', 'victory__score-foe');
  scoreBox.append(scoreWinner, scoreDash, scoreFoe);
  card.append(kicker, title, detail, scoreBox);

  const trophy = make('div', 'victory__trophy');
  trophy.setAttribute('aria-hidden', 'true');
  const trophyImage = make('img', 'victory__trophy-image');
  trophyImage.src = 'img/trophy.webp';
  trophyImage.alt = '';
  trophyImage.decoding = 'async';
  trophy.append(trophyImage, make('div', 'victory__trophy-shine'));

  root.append(wash, rays, particles, portrait, card, trophy);
  document.body.append(root);

  let activeDuration = 2.8;

  function setPortrait(source, name) {
    portraitArt.replaceChildren();
    const fallback = make('span', 'victory__portrait-fallback', initials(name));
    if (!source) {
      portraitArt.append(fallback);
      return;
    }
    const image = new Image();
    image.className = 'victory__portrait-image';
    image.src = source;
    image.alt = '';
    image.decoding = 'async';
    image.onerror = () => {
      if (image.parentNode === portraitArt) portraitArt.replaceChildren(fallback);
    };
    portraitArt.append(image);
  }

  function seedParticles(champion) {
    particles.replaceChildren();
    const amount = champion ? 48 : 16;
    for (let index = 0; index < amount; index += 1) {
      const particle = make('i', champion ? 'victory__particle victory__particle--confetti' : 'victory__particle');
      const spread = champion ? 5 + ((index * 37) % 92) : 20 + ((index * 29) % 60);
      particle.style.setProperty('--x', `${spread}vw`);
      particle.style.setProperty('--y', `${8 + ((index * 17) % 34)}vh`);
      particle.style.setProperty('--delay', `${((index * 47) % 360) / 1000}s`);
      particle.style.setProperty('--turn', `${(index * 71) % 540}deg`);
      particle.style.setProperty('--drift', `${-12 + ((index * 19) % 25)}vw`);
      particle.style.setProperty('--hue', `${38 + ((index * 53) % 120)}`);
      particles.append(particle);
    }
  }

  function clear() {
    root.classList.remove('victory--on', 'victory--leaving', 'victory--cup', 'victory--champion');
    root.hidden = true;
    root.style.removeProperty('--victory-progress');
    particles.replaceChildren();
  }

  function start({ name, top, portrait: portraitSrc, foe, score, cup, final, duration } = {}) {
    clear();
    const playerName = clean(name) || 'YOU';
    const playerTop = clean(top) || 'STORM RIDER';
    const opponent = clean(foe) || 'RIVAL';
    const result = Array.isArray(score) ? score : [3, 0];
    const champion = Boolean(final);
    activeDuration = Math.max(0.5, Number(duration) || (champion ? 4.2 : cup ? 3.2 : 2.8));

    root.hidden = false;
    root.classList.toggle('victory--cup', Boolean(cup));
    root.classList.toggle('victory--champion', champion);
    root.style.setProperty('--victory-duration', `${activeDuration}s`);
    root.style.setProperty('--victory-progress', '0');
    kicker.textContent = champion ? 'FINAL WON' : cup ? 'KNOCKOUT WIN' : 'BATTLE RESULT';
    title.textContent = cupLine(cup, champion);
    detail.textContent = `${playerName} · ${playerTop}`;
    scoreWinner.textContent = String(result[0] ?? 3);
    scoreFoe.textContent = `${String(result[1] ?? 0)}  ${opponent}`;
    setPortrait(clean(portraitSrc), playerName);
    seedParticles(champion);

    // Restart CSS keyframes after a previous result without touching the 3D canvas.
    void root.offsetWidth;
    root.classList.add('victory--on');
  }

  function tick(seconds) {
    if (root.hidden) return false;
    const progress = Math.max(0, Math.min(1, Number(seconds) / activeDuration || 0));
    root.style.setProperty('--victory-progress', String(progress));
    root.classList.toggle('victory--leaving', progress > 0.84);
    return progress < 1;
  }

  return { start, tick, clear };
}
