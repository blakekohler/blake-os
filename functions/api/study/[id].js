// DELETE /api/study/:id — remove a study entry
export async function onRequestDelete(context) {
  const user = context.data.user;
  const db = context.env.DB;
  await db.prepare(`DELETE FROM study_log WHERE user = ? AND id = ?`).bind(user, Number(context.params.id)).run();
  return Response.json({ ok: true });
}
