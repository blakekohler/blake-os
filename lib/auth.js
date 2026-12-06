// Passkey sign-in helpers: the relying party comes from the request host, sessions are long-lived cookies.
export const COOKIE = 'los_session';
const YEAR = 365 * 24 * 3600;

export function rp(request) {
  const url = new URL(request.url);
  return { rpID: url.hostname, origin: url.origin };
}

const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export async function sha256(text) {
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
}

export async function sessionUser(request, db) {
  const m = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return null;
  const row = await db.prepare(`SELECT user, expires_at FROM auth_sessions WHERE token_hash = ?`).bind(await sha256(m[1])).first();
  return row && row.expires_at > new Date().toISOString() ? row.user : null;
}

// Creates a session and returns the Set-Cookie header value
export async function newSession(db, user) {
  const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const expires = new Date(Date.now() + YEAR * 1000).toISOString();
  await db.prepare(`INSERT INTO auth_sessions (token_hash, user, expires_at) VALUES (?, ?, ?)`).bind(await sha256(token), user, expires).run();
  return `${COOKIE}=${token}; Path=/; Max-Age=${YEAR}; HttpOnly; Secure; SameSite=Lax`;
}

export async function saveChallenge(db, challenge, purpose) {
  await db.prepare(`DELETE FROM auth_challenges WHERE expires_at < ?`).bind(new Date().toISOString()).run();
  await db.prepare(`INSERT INTO auth_challenges (challenge, purpose, expires_at) VALUES (?, ?, ?)`)
    .bind(challenge, purpose, new Date(Date.now() + 5 * 60 * 1000).toISOString()).run();
}
// One-time use: deletes the challenge and reports whether it was valid for this purpose
export async function takeChallenge(db, challenge, purpose) {
  const row = await db.prepare(`SELECT purpose, expires_at FROM auth_challenges WHERE challenge = ?`).bind(challenge).first();
  await db.prepare(`DELETE FROM auth_challenges WHERE challenge = ?`).bind(challenge).run();
  return !!row && row.purpose === purpose && row.expires_at > new Date().toISOString();
}
