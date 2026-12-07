// GET /api/quote?date=YYYY-MM-DD&skip=0 — the day's quote (same all day), or the next ones with skip
export async function onRequestGet(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const q = new URL(context.request.url).searchParams;
  const date = q.get('date') || '';
  const skip = Math.max(0, Number(q.get('skip')) || 0);
  const { n } = await db.prepare(`SELECT COUNT(*) AS n FROM quotes WHERE user = ?`).bind(user).first();
  if (!n) return Response.json({ quote: null, total: 0 });
  // Days since 2000 walk through the list in a fixed shuffled order (stride coprime with n)
  const day = Math.floor(Date.parse(date + 'T12:00:00Z') / 86400000) || 0;
  let stride = 7919 % n || 1;
  while (gcd(stride, n) !== 1) stride++;
  const k = ((day + skip) * stride) % n;
  const row = await db.prepare(`SELECT id, text FROM quotes WHERE user = ? ORDER BY id LIMIT 1 OFFSET ?`).bind(user, k).first();
  return Response.json({ quote: row, total: n });
}
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
