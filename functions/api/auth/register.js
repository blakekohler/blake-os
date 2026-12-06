import { generateRegistrationOptions, verifyRegistrationResponse } from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import { rp, newSession, saveChallenge, takeChallenge, sessionUser } from '../../../lib/auth.js';

const USER = 'blake';
// Adding a passkey needs the one-time setup code (SETUP_CODE secret) or an existing signed-in session
async function allowed(context, code) {
  if (await sessionUser(context.request, context.env.DB)) return true;
  const want = context.env.SETUP_CODE;
  return !!want && !!code && code.trim().toUpperCase() === want.toUpperCase();
}

// GET /api/auth/register (header x-setup-code) — registration options for a new passkey
export async function onRequestGet(context) {
  const db = context.env.DB;
  const code = context.request.headers.get('x-setup-code');
  if (!(await allowed(context, code))) return Response.json({ error: 'That setup code is not right.' }, { status: 403 });
  const { results } = await db.prepare(`SELECT id, transports FROM auth_credentials WHERE user = ?`).bind(USER).all();
  const options = await generateRegistrationOptions({
    rpName: 'Life OS', rpID: rp(context.request).rpID, userName: 'Blake', userDisplayName: 'Blake',
    userID: new TextEncoder().encode(USER), attestationType: 'none',
    excludeCredentials: results.map(r => ({ id: r.id, transports: JSON.parse(r.transports) })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' }
  });
  await saveChallenge(db, options.challenge, 'register');
  return Response.json(options);
}

// POST /api/auth/register — { code, response, device } → saves the passkey and signs this device in
export async function onRequestPost(context) {
  const db = context.env.DB;
  const { code, response, device } = await context.request.json();
  if (!(await allowed(context, code))) return Response.json({ error: 'That setup code is not right.' }, { status: 403 });
  const challenge = JSON.parse(new TextDecoder().decode(isoBase64URL.toBuffer(response.response.clientDataJSON))).challenge;
  if (!(await takeChallenge(db, challenge, 'register'))) return Response.json({ error: 'That took too long. Try again.' }, { status: 400 });
  const { rpID, origin } = rp(context.request);
  let v;
  try {
    v = await verifyRegistrationResponse({ response, expectedChallenge: challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
  if (!v.verified) return Response.json({ error: 'Could not verify the passkey.' }, { status: 400 });
  const c = v.registrationInfo.credential;
  await db.prepare(`INSERT INTO auth_credentials (id, user, public_key, counter, transports, device, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .bind(c.id, USER, isoBase64URL.fromBuffer(c.publicKey), c.counter, JSON.stringify(c.transports || []), String(device || '').slice(0, 60), new Date().toISOString()).run();
  return new Response(JSON.stringify({ ok: true }), { headers: { 'content-type': 'application/json', 'set-cookie': await newSession(db, USER) } });
}
