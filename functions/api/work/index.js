// GET /api/work?from=YYYY-MM-DD&to=YYYY-MM-DD — work summaries in a date range (inclusive), newest first
export async function onRequestGet(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const url = new URL(context.request.url);
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to') || from;
  if (!from) return Response.json([]);
  const { results } = await db.prepare(
    `SELECT date, summary, source, updated_at FROM work_log WHERE user = ? AND date >= ? AND date <= ? ORDER BY date DESC`
  ).bind(user, from, to).all();
  return Response.json(results);
}

// POST /api/work — save a day's summary { date, summary, source: 'auto' | 'manual' }
export async function onRequestPost(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const { date, summary, source } = await context.request.json();
  if (!date || summary == null) return Response.json({ error: 'date and summary are required' }, { status: 400 });
  // The end-of-day routine posts source 'auto'; never let it overwrite a summary Blake edited
  if (source === 'auto') {
    const prev = await db.prepare(`SELECT source FROM work_log WHERE user = ? AND date = ?`).bind(user, date).first();
    if (prev && prev.source === 'manual') return Response.json({ error: 'Already edited by hand; not overwriting.' }, { status: 409 });
  }
  await db.prepare(
    `INSERT INTO work_log (user, date, summary, source, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user, date) DO UPDATE SET summary = excluded.summary, source = excluded.source, updated_at = excluded.updated_at`
  ).bind(user, date, String(summary).trim(), source === 'auto' ? 'auto' : 'manual', new Date().toISOString()).run();
  return Response.json({ ok: true });
}
