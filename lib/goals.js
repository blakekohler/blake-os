// Yearly goals shared by the API and the Claude connector. A goal is either logged by hand (goal_log)
// or computed from what the app already records (source):
//   task:<checklist task text>  days that task was checked off
//   swims    swim sessions or the swim task       double   days with both a swim and a lift
//   fasts    fasts started                         visits   ministering entries marked Visit
//   study60  days with an hour or more of study    noflare  days since the back last hit Loud (3+)
//   weight   latest weigh-in, against a cut-then-build target (CONFIG.weight)

const yearRange = y => [`${y}-01-01`, `${y}-12-31`];

// Share of the year gone by on `date` (0 before the year starts, 1 after it ends)
function yearShare(year, date) {
  const [from, to] = yearRange(year);
  if (date < from) return 0;
  if (date > to) return 1;
  const day = (Date.parse(date) - Date.parse(from)) / 86400000 + 1;
  const len = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
  return day / len;
}

async function taskDays(db, user, config, name, from, to) {
  const i = config.checklist.flatMap(b => b.tasks).indexOf(name);
  if (i < 0) return [];
  const { results } = await db.prepare(`SELECT date FROM checklist WHERE user = ? AND task_index = ? AND done = 1 AND date BETWEEN ? AND ?`).bind(user, i, from, to).all();
  return results.map(r => r.date);
}
const datesOf = async (db, sql, ...args) => (await db.prepare(sql).bind(...args).all()).results.map(r => r.date);

async function computeSource(db, user, config, source, year, today) {
  const [from, to] = yearRange(year);
  if (source.startsWith('task:')) return (await taskDays(db, user, config, source.slice(5), from, to)).length;
  if (source === 'swims' || source === 'double') {
    const swims = new Set([...await datesOf(db, `SELECT date FROM swim_sessions WHERE user = ? AND date BETWEEN ? AND ?`, user, from, to),
      ...await taskDays(db, user, config, 'Swim 30 min (weekdays)', from, to)]);
    if (source === 'swims') return swims.size;
    const lifts = new Set([...await datesOf(db, `SELECT date FROM lift_sessions WHERE user = ? AND date BETWEEN ? AND ?`, user, from, to),
      ...await taskDays(db, user, config, 'Lift ~30 min (Mon · Tue · Thu · Fri)', from, to)]);
    return [...swims].filter(d => lifts.has(d)).length;
  }
  if (source === 'fasts') {
    const r = await db.prepare(`SELECT COUNT(*) AS n FROM fasts WHERE user = ? AND substr(started_at, 1, 10) BETWEEN ? AND ?`).bind(user, from, to).first();
    return r.n;
  }
  if (source === 'visits') {
    const r = await db.prepare(`SELECT COUNT(*) AS n FROM journal WHERE user = ? AND kind = 'ministering' AND date BETWEEN ? AND ? AND data LIKE '%"Visit"%'`).bind(user, from, to).first();
    return r.n;
  }
  if (source === 'study60') {
    const { results } = await db.prepare(`SELECT date FROM study_log WHERE user = ? AND date BETWEEN ? AND ? GROUP BY date HAVING SUM(minutes) >= 60`).bind(user, from, to).all();
    return results.length;
  }
  if (source === 'noflare') {
    const last = await db.prepare(`SELECT MAX(date) AS d FROM back_log WHERE user = ? AND severity >= 3 AND date <= ?`).bind(user, today).first();
    const first = await db.prepare(`SELECT MIN(date) AS d FROM back_log WHERE user = ?`).bind(user).first();
    const since = last.d || first.d;
    return since ? Math.round((Date.parse(today) - Date.parse(since)) / 86400000) : 0;
  }
  if (source === 'weight') {
    const latest = await db.prepare(`SELECT value FROM weight_log WHERE user = ? ORDER BY date DESC LIMIT 1`).bind(user).first();
    return latest ? latest.value : null;
  }
  return null;
}

// Weight phase: cut to goal first; once a weigh-in since the plan started reaches it, build to `then`
export async function weightPhase(db, user, config) {
  const w = config.weight || {};
  const low = await db.prepare(`SELECT MIN(value) AS v FROM weight_log WHERE user = ? AND date >= ?`).bind(user, w.since || '0000').first();
  const reached = low && low.v != null && low.v <= w.goal;
  return reached && w.then ? { phase: 'build', target: w.then, cut_to: w.goal, lowest: low.v } : { phase: 'cut', target: w.goal, then: w.then || null, lowest: low ? low.v : null };
}

export async function goalYears(db, user) {
  const { results } = await db.prepare(`SELECT DISTINCT year FROM goals WHERE user = ? ORDER BY year`).bind(user).all();
  return results.map(r => r.year);
}

// Every goal for the year with its value, pace and recent log entries
export async function goalProgress(db, user, config, year, today) {
  const [from, to] = yearRange(year);
  const goals = (await db.prepare(`SELECT id, cat, name, kind, target, unit, source FROM goals WHERE user = ? AND year = ? ORDER BY sort, name`).bind(user, year).all()).results;
  const logs = (await db.prepare(`SELECT id, goal_id, date, value, note FROM goal_log WHERE user = ? AND date BETWEEN ? AND ? ORDER BY date, id`).bind(user, from, to).all()).results;
  const share = yearShare(year, today);
  const phase = goals.some(g => g.source === 'weight') ? await weightPhase(db, user, config) : null;
  const out = [];
  for (const g of goals) {
    const mine = logs.filter(l => l.goal_id === g.id);
    let value;
    if (g.source) value = await computeSource(db, user, config, g.source, year, today);
    else if (g.kind === 'done') value = mine.length ? 1 : 0;
    else if (g.kind === 'latest') value = mine.length ? mine[mine.length - 1].value : null;
    else if (g.kind === 'best') value = mine.length ? Math.max(...mine.map(l => l.value)) : null;
    else if (g.kind === 'best_low') value = mine.length ? Math.min(...mine.map(l => l.value)) : null;
    else value = mine.reduce((t, l) => t + l.value, 0);
    const row = { ...g, value, entries: mine.length, recent: mine.slice(-5).reverse() };
    if (g.source === 'weight' && phase) { row.target = phase.target; row.weight = phase; }
    const lowWins = g.kind === 'best_low' || (g.source === 'weight' && phase && phase.phase === 'cut');
    row.done = value != null && row.target != null && (g.kind === 'done' ? value >= 1 : lowWins ? value <= row.target : value >= row.target);
    // Pace only makes sense for things that pile up over the year
    if (g.kind === 'count' && row.target && g.source !== 'noflare') {
      row.expected = Math.round(row.target * share);
      row.status = share === 0 ? 'not started' : row.done ? 'done' : value >= row.expected * 0.95 ? 'on track' : 'behind';
    }
    out.push(row);
  }
  return { year, share: Math.round(share * 1000) / 1000, goals: out };
}

export async function logGoal(db, user, { goal_id, date, value, note }) {
  const g = await db.prepare(`SELECT id, source, kind FROM goals WHERE user = ? AND id = ?`).bind(user, goal_id).first();
  if (!g) return { error: `No goal "${goal_id}"` };
  if (g.source) return { error: 'That goal counts itself from the app' };
  const { meta } = await db.prepare(`INSERT INTO goal_log (user, goal_id, date, value, note, created_at) VALUES (?, ?, ?, ?, ?, ?)`)
    .bind(user, goal_id, date, value == null ? 1 : Number(value), note || '', new Date().toISOString()).run();
  return { ok: true, id: meta.last_row_id };
}
