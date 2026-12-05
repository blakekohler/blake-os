// GET /api/food?from=YYYY-MM-DD&to=YYYY-MM-DD — logged meals in a date range (inclusive)
export async function onRequestGet(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const url = new URL(context.request.url);
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to') || from;
  if (!from) return Response.json([]);
  const { results } = await db.prepare(
    `SELECT id, date, name, calories, protein, carbs, fat, source FROM food_log
     WHERE user = ? AND date >= ? AND date <= ? ORDER BY date, id`
  ).bind(user, from, to).all();
  return Response.json(results);
}

// POST /api/food — log a meal { date, name, calories, protein, carbs, fat, source }
export async function onRequestPost(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const { date, name, calories, protein, carbs, fat, source } = await context.request.json();
  if (!date || !name) return Response.json({ error: 'date and name are required' }, { status: 400 });
  const { meta } = await db.prepare(
    `INSERT INTO food_log (user, date, name, calories, protein, carbs, fat, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(user, date, name, Math.round(calories || 0), Math.round(protein || 0), Math.round(carbs || 0), Math.round(fat || 0), source || 'manual').run();
  return Response.json({ ok: true, id: meta.last_row_id });
}
