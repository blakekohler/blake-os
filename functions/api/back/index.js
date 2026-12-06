import { backRow, saveBack } from '../../../lib/back.js';

// GET /api/back?since=YYYY-MM-DD — entries since a date (default: past 180 days), newest first
export async function onRequestGet(context) {
  const user = context.data.user;
  const db = context.env.DB;
  let since = new URL(context.request.url).searchParams.get('since');
  if (!since) {
    const d = new Date();
    d.setDate(d.getDate() - 180);
    since = d.toISOString().slice(0, 10);
  }
  const { results } = await db.prepare(
    `SELECT date, severity, pattern, clearing, regions, triggers, did, note, extra FROM back_log
     WHERE user = ? AND date >= ? ORDER BY date DESC`
  ).bind(user, since).all();
  return Response.json(results.map(backRow));
}

// POST /api/back — save the day's entry { date, severity, pattern, clearing, regions, triggers, did, note }
export async function onRequestPost(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const e = await context.request.json();
  if (!e.date || e.severity == null) return Response.json({ error: 'date and severity are required' }, { status: 400 });
  await saveBack(db, user, e);
  return Response.json({ ok: true });
}

