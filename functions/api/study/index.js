// GET /api/study?from=YYYY-MM-DD&to=YYYY-MM-DD — study entries in a date range (inclusive)
export async function onRequestGet(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const url = new URL(context.request.url);
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to') || from;
  if (!from) return Response.json([]);
  const { results } = await db.prepare(
    `SELECT id, date, subject, minutes, notes FROM study_log
     WHERE user = ? AND date >= ? AND date <= ? ORDER BY date, id`
  ).bind(user, from, to).all();
  return Response.json(results);
}

// POST /api/study — log a study block { date, subject, minutes, notes }
export async function onRequestPost(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const { date, subject, minutes, notes } = await context.request.json();
  if (!date || !subject) return Response.json({ error: 'date and subject are required' }, { status: 400 });
  const { meta } = await db.prepare(
    `INSERT INTO study_log (user, date, subject, minutes, notes) VALUES (?, ?, ?, ?, ?)`
  ).bind(user, date, subject.trim(), Math.round(minutes || 0), (notes || '').trim()).run();
  return Response.json({ ok: true, id: meta.last_row_id });
}
