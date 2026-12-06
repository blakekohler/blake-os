// GET /api/journal?from=&to=&kind= — journal entries (data parsed), newest first. No from = everything.
export async function onRequestGet(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const q = new URL(context.request.url).searchParams;
  const from = q.get('from') || '0000-00-00', to = q.get('to') || '9999-12-31', kind = q.get('kind');
  const { results } = await db.prepare(
    `SELECT id, date, kind, task, data, created_at FROM journal
     WHERE user = ? AND date BETWEEN ? AND ? ${kind ? 'AND kind = ?' : ''} ORDER BY date DESC, id DESC`
  ).bind(...[user, from, to, kind].filter(v => v != null)).all();
  return Response.json(results.map(r => ({ ...r, data: JSON.parse(r.data || '{}') })));
}

// POST /api/journal — { date, kind, task, data } → { id }
export async function onRequestPost(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const { date, kind, task, data } = await context.request.json();
  if (!date || !kind) return Response.json({ error: 'date and kind are required' }, { status: 400 });
  const { meta } = await db.prepare(
    `INSERT INTO journal (user, date, kind, task, data, created_at) VALUES (?, ?, ?, ?, ?, ?)`
  ).bind(user, date, kind, task || '', JSON.stringify(data || {}), new Date().toISOString()).run();
  return Response.json({ ok: true, id: meta.last_row_id });
}
