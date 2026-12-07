// DELETE /api/goals/:id — remove one goal log entry (undo)
export async function onRequestDelete(context) {
  await context.env.DB.prepare(`DELETE FROM goal_log WHERE user = ? AND id = ?`).bind(context.data.user, Number(context.params.id)).run();
  return Response.json({ ok: true });
}
