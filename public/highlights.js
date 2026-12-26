const key = me => 'ripstorm-highlights:' + (me.account || 'guest');
const read = me => {
  try { return JSON.parse(localStorage.getItem(key(me)) || '[]'); } catch { return []; }
};
let behind = false;
export function begin() { behind = false; }
export function score(pts) { behind ||= pts[0] === 0 && pts[1] === 2; }

// Keep a few actual finishes on this device. No resimulation and no cloud-save bloat.
export function save(me, foe, arena, fight, hist, pts, snap) {
  if (!hist.length || !fight.tops.some(t => !t.alive)) return;
  const won = fight.winner === 0, t = fight.t;
  const kind = fight.tops.every(top => !top.alive) ? 'Double exit' :
    won && behind ? 'Comeback' : won && fight.tops[0].spin < .05 ? 'Last spin' :
    ({ ringout: 'Ring out', spinout: 'Spin out', burst: 'Burst' })[fight.cause];
  const frames = hist.filter((h, i) => h.t >= t - 1.3 && (i % 2 === 0 || i === hist.length - 1));
  const clip = { kind, won, pts: [...pts], arena, names: [me.name, foe.name], builds: [me.build, foe.build],
    frames, result: { t, over: true, cause: fight.cause, winner: fight.winner, tops: fight.tops.map(snap),
      events: fight.events.filter(e => e.t >= t - 1.4) } };
  try { localStorage.setItem(key(me), JSON.stringify([clip, ...read(me)].slice(0, 5))); } catch { /* Storage can be full or disabled. */ }
}

export function mount(ctx, root, back) {
  const clips = read(ctx.me);
  root.replaceChildren();
  if (!clips.length) return;
  const list = document.createElement('details');
  list.innerHTML = '<summary>Recent finishes · This device</summary>';
  root.append(list);
  for (const clip of clips) {
    const row = document.createElement('div');
    const title = document.createElement('span');
    title.textContent = clip.kind + ' · ' + clip.pts.join('–') + ' vs ' + clip.names[1];
    const play = document.createElement('button');
    play.className = 'alt';
    play.textContent = 'Replay';
    play.onclick = () => ctx.highlight(clip, back);
    row.append(title, play);
    const canvas = document.querySelector('#gl');
    if (canvas.captureStream && window.MediaRecorder) {
      const record = document.createElement('button');
      record.className = 'alt';
      record.textContent = 'Make clip';
      record.onclick = () => {
        let stream, recorder;
        try {
          stream = canvas.captureStream(30);
          recorder = new MediaRecorder(stream);
          const parts = [];
          recorder.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
          recorder.onstop = () => {
            stream.getTracks().forEach(t => t.stop());
            if (!parts.length) return;
            const type = parts[0].type.split(';')[0];
            const file = new File(parts, type === 'video/mp4' ? 'ripstorm.mp4' : 'ripstorm.webm', { type });
            const share = navigator.canShare?.({ files: [file] });
            record.textContent = share ? 'Share clip' : 'Download';
            record.onclick = async () => {
              if (share) {
                try { await navigator.share({ files: [file], title: 'Ripstorm' }); } catch { }
              } else {
                const a = document.createElement('a');
                a.href = URL.createObjectURL(file); a.download = file.name; a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 30000);
              }
            };
          };
          recorder.start();
          ctx.highlight(clip, () => { if (recorder.state === 'recording') recorder.stop(); back(); });
        } catch { stream?.getTracks().forEach(t => t.stop()); record.textContent = 'Unavailable'; }
      };
      row.append(record);
    }
    list.append(row);
  }
}
