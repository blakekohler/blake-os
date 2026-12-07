// GET /api/fasts — the active fast (if any) and the last 500
export async function onRequestGet(context) {
  const { results } = await context.env.DB.prepare(
    `SELECT id, started_at, ended_at, intents, note FROM fasts WHERE user = ? ORDER BY started_at DESC LIMIT 500`
  ).bind(context.data.user).all();
  const rows = results.map(r => ({ ...r, intents: JSON.parse(r.intents || '[]') }));
  return Response.json({ active: rows.find(r => !r.ended_at) || null, recent: rows });
}

// POST /api/fasts — start { intents, started_at? } or end { id, ended_at?, note? }
export async function onRequestPost(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const b = await context.request.json();
  const now = new Date().toISOString();
  if (b.id) {
    await db.prepare(`UPDATE fasts SET ended_at = ?, note = COALESCE(?, note) WHERE user = ? AND id = ?`)
      .bind(b.ended_at || now, b.note ?? null, user, b.id).run();
    return Response.json({ ok: true });
  }
  const open = await db.prepare(`SELECT id FROM fasts WHERE user = ? AND ended_at IS NULL`).bind(user).first();
  if (open) return Response.json({ error: 'A fast is already running', id: open.id }, { status: 409 });
  const { meta } = await db.prepare(`INSERT INTO fasts (user, started_at, intents) VALUES (?, ?, ?)`)
    .bind(user, b.started_at || now, JSON.stringify(b.intents || [])).run();
  return Response.json({ ok: true, id: meta.last_row_id });
}
