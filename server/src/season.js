// Competition windows are UTC calendar months and Monday-based weeks.
const day = 86400000;
export function standings(matches, now = Date.now()) {
  const d = new Date(now), month = d.toISOString().slice(0, 7);
  const monday = Math.floor(now / day) * day - ((d.getUTCDay() + 6) % 7) * day;
  const tables = new Map();
  function count(key, name, won) {
    if (!tables.has(key)) tables.set(key, new Map());
    const table = tables.get(key);
    const row = table.get(name) || { name, wins: 0, losses: 0 };
    if (won) row.wins++; else row.losses++;
    table.set(name, row);
  }
  for (const m of matches) {
    const t = Date.parse(m.created);
    if (!m.a || !m.b || ![m.a,m.b].includes(m.winner) || !(t <= now)) continue;
    const keys = [new Date(t).toISOString().slice(0, 7)];
    if (t >= monday) keys.push('week');
    for (const key of keys) {
      count(key, m.a, m.a === m.winner);
      count(key, m.b, m.b === m.winner);
    }
  }
  const rank = key => [...(tables.get(key)?.values() || [])].sort((a,b) =>
    b.wins - a.wins || a.losses - b.losses || a.name.localeCompare(b.name));
  const champions = [...tables.keys()].filter(k => k < month).sort().reverse().map(key => {
    const rows = rank(key), top = rows[0];
    return { month: key, names: rows.filter(r => r.wins === top.wins && r.losses === top.losses).map(r => r.name) };
  });
  return { month, week: rank('week'), season: rank(month), champions };
}
