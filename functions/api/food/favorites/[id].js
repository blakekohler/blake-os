// DELETE /api/food/favorites/:id
export async function onRequestDelete(context) {
  const user = context.data.user;
  const db = context.env.DB;
  await db.prepare(`DELETE FROM food_favorites WHERE user = ? AND id = ?`).bind(user, context.params.id).run();
  return Response.json({ ok: true });
}
