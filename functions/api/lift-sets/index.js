// GET /api/lift-sets?since=YYYY-MM-DD — every logged set since a date (default: past year)
export async function onRequestGet(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const url = new URL(context.request.url);
  let since = url.searchParams.get('since');
  if (!since) {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 1);
    since = d.toISOString().slice(0, 10);
  }
  const { results } = await db.prepare(
    `SELECT date, workout_day, exercise, set_num, weight, reps, seconds FROM lift_sets
     WHERE user = ? AND date >= ? ORDER BY date, exercise, set_num`
  ).bind(user, since).all();
  return Response.json(results);
}

// POST /api/lift-sets — log or overwrite one set { date, workout_day, exercise, set_num, weight, reps, seconds }
export async function onRequestPost(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const { date, workout_day, exercise, set_num, weight, reps, seconds } = await context.request.json();
  if (!date || !exercise || !set_num) return Response.json({ error: 'date, exercise and set_num are required' }, { status: 400 });
  await db.prepare(
    `INSERT INTO lift_sets (user, date, workout_day, exercise, set_num, weight, reps, seconds)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user, date, exercise, set_num) DO UPDATE SET
       workout_day = excluded.workout_day, weight = excluded.weight, reps = excluded.reps, seconds = excluded.seconds`
  ).bind(user, date, workout_day || null, exercise, set_num, weight ?? null, reps ?? null, seconds ?? null).run();
  return Response.json({ ok: true });
}

// DELETE /api/lift-sets?date=&exercise=&set_num= — un-log a set
export async function onRequestDelete(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const url = new URL(context.request.url);
  await db.prepare(
    `DELETE FROM lift_sets WHERE user = ? AND date = ? AND exercise = ? AND set_num = ?`
  ).bind(user, url.searchParams.get('date'), url.searchParams.get('exercise'), Number(url.searchParams.get('set_num'))).run();
  return Response.json({ ok: true });
}
