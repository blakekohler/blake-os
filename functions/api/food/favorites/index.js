// GET /api/food/favorites — saved meals
export async function onRequestGet(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const { results } = await db.prepare(
    `SELECT id, name, calories, protein, carbs, fat FROM food_favorites WHERE user = ? ORDER BY name`
  ).bind(user).all();
  return Response.json(results);
}

// POST /api/food/favorites — save a meal { name, calories, protein, carbs, fat }
export async function onRequestPost(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const { name, calories, protein, carbs, fat } = await context.request.json();
  if (!name) return Response.json({ error: 'name is required' }, { status: 400 });
  const { meta } = await db.prepare(
    `INSERT INTO food_favorites (user, name, calories, protein, carbs, fat) VALUES (?, ?, ?, ?, ?, ?)`
  ).bind(user, name, Math.round(calories || 0), Math.round(protein || 0), Math.round(carbs || 0), Math.round(fat || 0)).run();
  return Response.json({ ok: true, id: meta.last_row_id });
}
