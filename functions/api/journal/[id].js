// DELETE /api/journal/:id
export async function onRequestDelete(context) {
  await context.env.DB.prepare(`DELETE FROM journal WHERE user = ? AND id = ?`).bind(context.data.user, Number(context.params.id)).run();
  return Response.json({ ok: true });
}
