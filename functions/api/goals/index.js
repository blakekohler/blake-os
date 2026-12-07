import '../../../public/config.js';
import { goalProgress, goalYears, logGoal } from '../../../lib/goals.js';

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Denver' }).format(new Date());

// GET /api/goals?year= — goals with progress. No year = this year if it has goals, else the next one that does.
export async function onRequestGet(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const years = await goalYears(db, user);
  const now = Number(today().slice(0, 4));
  const asked = Number(new URL(context.request.url).searchParams.get('year'));
  const year = asked || (years.includes(now) ? now : years.find(y => y > now) || years[years.length - 1] || now);
  return Response.json({ ...(await goalProgress(db, user, globalThis.CONFIG, year, today())), years, today: today() });
}

// POST /api/goals — log progress { goal_id, date, value?, note? } → { id }
export async function onRequestPost(context) {
  const b = await context.request.json();
  if (!b.goal_id || !b.date) return Response.json({ error: 'goal_id and date are required' }, { status: 400 });
  const r = await logGoal(context.env.DB, context.data.user, b);
  return Response.json(r, { status: r.error ? 400 : 200 });
}
