// Back flare log (L5-S1) helpers shared by the API and the Claude connector.
// One entry per day; list fields are stored as JSON text.
const LISTS = ['regions', 'triggers', 'did'];

export function backRow(r) {
  const out = { ...r, extra: JSON.parse(r.extra || '{}') };
  for (const k of LISTS) out[k] = JSON.parse(r[k] || '[]');
  return out;
}

// Upsert that keeps any imported extra fields on the existing row
export async function saveBack(db, user, e) {
  await db.prepare(
    `INSERT INTO back_log (user, date, severity, pattern, clearing, regions, triggers, did, note, saved_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user, date) DO UPDATE SET severity = excluded.severity, pattern = excluded.pattern, clearing = excluded.clearing,
       regions = excluded.regions, triggers = excluded.triggers, did = excluded.did, note = excluded.note, saved_at = excluded.saved_at`
  ).bind(user, e.date, Number(e.severity), e.pattern || null, e.clearing || null,
    JSON.stringify(e.regions || []), JSON.stringify(e.triggers || []), JSON.stringify(e.did || []),
    (e.note || '').trim(), new Date().toISOString()).run();
}

export const SEVERITY = ['Quiet', 'Static', 'Noticeable', 'Loud', 'Rough'];
export const BACK_REGIONS = ['L foot', 'R foot', 'L thigh', 'R thigh', 'L hamstring', 'R hamstring', 'Low back', 'Saddle/groin'];
export const BACK_TRIGGERS = ['Sitting', 'Driving', 'Flying', 'Standing still', 'Bending', 'Lifting', 'Sleep position', 'Nothing obvious'];
export const BACK_DID = ['Swim', 'Lift', 'PT work', 'Walked', 'Iced'];

// Readable entry for Claude
export function backBrief(e) {
  const out = { date: e.date, severity: `${e.severity} ${SEVERITY[e.severity] || ''}`.trim() };
  for (const k of ['pattern', 'clearing']) if (e[k]) out[k] = e[k];
  for (const k of ['regions', 'triggers', 'did']) if (e[k] && e[k].length) out[k] = e[k];
  if (e.note) out.note = e.note;
  if (e.extra && Object.keys(e.extra).length) Object.assign(out, e.extra);
  return out;
}

// Same trend numbers as the old artifact: 30 days ending on `date`
export async function backStats(db, user, date) {
  const from = shiftDate(date, -29);
  const { results } = await db.prepare(`SELECT date, severity, pattern, clearing FROM back_log WHERE user = ? AND date BETWEEN ? AND ?`).bind(user, from, date).all();
  const daysAgo = d => Math.round((new Date(date + 'T12:00:00Z') - new Date(d + 'T12:00:00Z')) / 86400000);
  const moving = results.filter(r => r.pattern === 'moving').length;
  const fixed = results.filter(r => r.pattern === 'fixed');
  const avg = rows => rows.length ? Math.round(rows.reduce((t, r) => t + r.severity, 0) / rows.length * 10) / 10 : null;
  return {
    days_logged: results.length,
    moving_days: moving,
    fixed_days: fixed.length,
    days_since_fixed: fixed.length ? Math.min(...fixed.map(r => daysAgo(r.date))) : null,
    days_did_not_clear: results.filter(r => r.clearing === 'stuck').length,
    avg_severity_last_7: avg(results.filter(r => daysAgo(r.date) < 7)),
    avg_severity_prior_7: avg(results.filter(r => daysAgo(r.date) >= 7 && daysAgo(r.date) < 14))
  };
}

function shiftDate(d, days) {
  const t = new Date(d + 'T12:00:00Z');
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}
