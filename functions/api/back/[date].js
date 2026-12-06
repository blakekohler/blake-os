// DELETE /api/back/:date — remove a day's back entry
export async function onRequestDelete(context) {
  const user = context.data.user;
  const db = context.env.DB;
  await db.prepare(`DELETE FROM back_log WHERE user = ? AND date = ?`).bind(user, context.params.date).run();
  return Response.json({ ok: true });
}
