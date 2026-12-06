// Deacons quorum. GET /api/quorum?from= — roster plus events (sunday | activity | presidency) since a date
export async function onRequestGet(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const from = new URL(context.request.url).searchParams.get('from') || '0000-00-00';
  const [roster, events] = await Promise.all([
    db.prepare(`SELECT id, name, role, active FROM quorum_roster WHERE user = ? ORDER BY active DESC, name`).bind(user).all(),
    db.prepare(`SELECT date, kind, data, updated_at FROM quorum_events WHERE user = ? AND date >= ? ORDER BY date DESC`).bind(user, from).all()
  ]);
  return Response.json({ roster: roster.results, events: events.results.map(e => ({ ...e, data: JSON.parse(e.data || '{}') })) });
}

// POST /api/quorum — { roster: {id?, name, role, active} } or { event: {date, kind, data} } (replaces that date+kind)
export async function onRequestPost(context) {
  const user = context.data.user;
  const db = context.env.DB;
  const b = await context.request.json();
  if (b.roster) {
    const r = b.roster;
    if (r.id) {
      await db.prepare(`UPDATE quorum_roster SET name = ?, role = ?, active = ? WHERE user = ? AND id = ?`)
        .bind(r.name, r.role || 'member', r.active === false ? 0 : 1, user, r.id).run();
      return Response.json({ ok: true, id: r.id });
    }
    const { meta } = await db.prepare(`INSERT INTO quorum_roster (user, name, role) VALUES (?, ?, ?)`).bind(user, r.name.trim(), r.role || 'member').run();
    return Response.json({ ok: true, id: meta.last_row_id });
  }
  if (b.event) {
    const e = b.event;
    if (!e.date || !['sunday', 'activity', 'presidency'].includes(e.kind)) return Response.json({ error: 'date and a valid kind are required' }, { status: 400 });
    await db.prepare(
      `INSERT INTO quorum_events (user, date, kind, data, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(user, date, kind) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`
    ).bind(user, e.date, e.kind, JSON.stringify(e.data || {}), new Date().toISOString()).run();
    return Response.json({ ok: true });
  }
  return Response.json({ error: 'Send roster or event' }, { status: 400 });
}
