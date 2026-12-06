// GET /api/achievements — { id: unlocked_on }
export async function onRequestGet(context) {
  const { results } = await context.env.DB.prepare(`SELECT id, unlocked_on FROM achievements WHERE user = ?`).bind(context.data.user).all();
  return Response.json(Object.fromEntries(results.map(r => [r.id, r.unlocked_on])));
}

// POST /api/achievements — { id, unlocked_on } (first unlock wins)
export async function onRequestPost(context) {
  const { id, unlocked_on } = await context.request.json();
  if (!id || !unlocked_on) return Response.json({ error: 'id and unlocked_on are required' }, { status: 400 });
  await context.env.DB.prepare(`INSERT OR IGNORE INTO achievements (user, id, unlocked_on) VALUES (?, ?, ?)`)
    .bind(context.data.user, id, unlocked_on).run();
  return Response.json({ ok: true });
}
