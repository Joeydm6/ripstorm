// A separate circuit keeps existing rival wins and arena unlocks intact.
import { RIVALS } from './parts.js';
import { SLOTS } from './sim.js';
const families = ['aanval', 'verdediging', 'uithouding', 'balans'];
const chapters = [
  ['reef', 'The Reef', 'First pull', 'Mara has found a launcher in the wreck. Prove you can use it.',
    ['Nix', 'Foam', '333333', 'Flick straight down. A crooked pull starts a wobble.'],
    ['Sol', 'Keel', '131133', 'A quick flick gives more power than a long drag.'],
    ['Pike', 'Red Tide', '003033', 'Start away from the first charge to protect your spin.'],
    'Mara guards the rim. A flat launch saves spin for the finish.'],
  ['deck', 'Cloud Deck', 'Moving weight', 'The cargo lift is down. Kade offers a ride to anyone who can hold the deck.',
    ['Kit', 'Updraft', '223323', 'Move weight inside for harder early hits.'],
    ['Rio', 'Gust', '000303', 'The rim is low. A loose clamp adds defense but cuts burst guard.'],
    ['Ona', 'Freight', '111311', 'Move weight outside to spin longer against a heavy frame.'],
    'Kade goes for a quick knockout. Trade a little attack for stamina if you can survive the opening.'],
  ['rime', 'Rime Shelf', 'Finding grip', 'An icebreaker is stuck in the channel. Rook has carved a practice bowl in the ice.',
    ['Luz', 'Drift', '010330', 'A round tip gives up aggression for stamina.'],
    ['Fen', 'Skate', '222122', 'Use a sharp tip to chase a slower rival.'],
    ['Juno', 'Floe', '133122', 'Watch the first collision. A sharper tip brings more contact.'],
    'Rook wins long rounds. Try a sharp tip and an early collision.'],
  ['sinkhole', 'The Sinkhole', 'Reading the bowl', 'The jungle has swallowed a launch pad. Vex rebuilds it with a steep rim.',
    ['Moss', 'Root', '113113', 'High walls make ring outs harder. Try winning on spin.'],
    ['Lux', 'Vine', '232322', 'An angled launch brings contact before their stamina pays off.'],
    ['Paz', 'Quake', '030010', 'A tight clamp can save a burst. Watch your defense drop.'],
    'Vex mixes attack and stamina. Check the estimated odds before changing your setup.'],
  ['platform', 'Platform 7', 'One last change', 'The beacon is dark. Beat the night crew to take the controls from the Warden.',
    ['Ivo', 'Beacon', '132102', 'In My tops, try brass for harder hits or titanium for more spin. Steel keeps your original stats.'],
    ['Ena', 'Static', '020001', 'Protect your clamp. One burst costs two points.'],
    ['Dex', 'Squall', '322322', 'Try an inside weight to finish before stamina takes over.'],
    'The Warden holds the rim. Save spin with a round tip and watch for a burst.']
];
export function circuit(hard = false) {
  const events = chapters.flatMap(([arena, place, lesson, story, ...crew], chapter) => crew.map((entry, stage) => {
    const boss = stage === 3, rival = RIVALS[chapter], n = 4 * chapter + stage;
    const [name, top, pattern, line] = boss ? [rival.name, rival.top, null, entry] : entry;
    const build = boss ? { ...rival.build } : Object.fromEntries(SLOTS.map((s, i) => [s, families[+pattern[i]]]));
    if (hard) {
      const slot = SLOTS[n % SLOTS.length];
      build[slot] = families[(families.indexOf(build[slot]) + 1) % 4];
      build.slagring = families[(families.indexOf(build.slagring) + 2) % 4];
    }
    return { id: (hard ? 'league' : 'story') + n, chapter: chapter + 1, boss, arena, place, lesson, story,
      name, top, build, line, hard, skill: Math.min(1, (hard ? .76 : .12) + n * (hard ? .012 : .042)) };
  }));
  events.forEach((f, i) => { f.next = events[i + 1] || null; });
  return events;
}
const rounds = [circuit(), circuit(true)];
export function prize(me, foe) {
  if (!foe.chapter || !foe.boss || me.riv[foe.id]?.w) return '';
  if (foe.hard) return foe.next ? '' : 'Storm League complete.';
  me.extraSlots = (me.extraSlots || 0) + 1;
  return 'New top slot unlocked.' + (foe.next ? '' : ' Storm League unlocked.');
}
export function init(c) {
  const $ = s => document.querySelector(s);
  let chapter = 0, league = 0;
  const beaten = f => !!c.me.riv[f.id]?.w;
  function draw() {
    const events = rounds[league], first = events[chapter * 4];
    $('#storyLeague').hidden = !beaten(rounds[0][19]);
    $('#storyLeague').textContent = league ? 'Back to campaign' : 'Enter Storm League';
    $('#storyTitle').textContent = league ? 'Storm League' : 'Storm circuit';
    $('#storyMap').innerHTML = chapters.map((_, i) => `<button aria-label="Chapter ${i + 1}" aria-pressed="${chapter === i}" ${i && !beaten(events[i*4-1]) ? 'disabled' : ''}>${i+1}</button>`).join('');
    $('#storyPlace').textContent = first.place + ' · ' + first.lesson;
    $('#storyLine').textContent = league ? 'The crew rebuilt their tops. Expect stronger launches.' : first.story;
    $('#storyFights').innerHTML = events.slice(chapter*4, chapter*4+4).map((f, i) => {
      const open = !i || beaten(events[chapter*4+i-1]);
      return `<button data-stage="${i}" ${open ? '' : 'disabled'}><img src="img/slagring-${f.build.slagring}.webp" alt=""><span><b>${f.name}</b>${f.top}</span><em>${beaten(f) ? 'Won' : f.boss ? 'Boss' : open ? 'Fight' : 'Locked'}</em></button>`;
    }).join('');
    $('#storyPrize').textContent = league ? 'Beat the boss to clear this chapter.' : 'Boss reward · One more slot in My tops';
    $('#story .p').scrollTop = 0;
  }
  $('#storyOpen').onclick = () => {
    league = +beaten(rounds[0][19]);
    const n = rounds[league].findIndex(f => !beaten(f));
    chapter = n < 0 ? 4 : Math.floor(n / 4);
    c.show('story'); draw();
  };
  $('#storyBack').onclick = () => c.rivals();
  $('#storyLeague').onclick = () => { league = 1 - league; chapter = 0; draw(); };
  $('#storyMap').onclick = e => { const b = e.target.closest('button:enabled'); if (b) { chapter = +b.textContent - 1; draw(); } };
  $('#storyFights').onclick = e => { const b = e.target.closest('button:enabled'); if (b) c.start(rounds[league][chapter * 4 + +b.dataset.stage]); };
}
