import { generateAuthenticationOptions, verifyAuthenticationResponse } from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import { rp, newSession, saveChallenge, takeChallenge } from '../../../lib/auth.js';

// GET /api/auth/login — sign-in options (discoverable passkeys, Face ID required)
export async function onRequestGet(context) {
  const options = await generateAuthenticationOptions({ rpID: rp(context.request).rpID, userVerification: 'required' });
  await saveChallenge(context.env.DB, options.challenge, 'login');
  return Response.json(options);
}

// POST /api/auth/login — { response } → session cookie
export async function onRequestPost(context) {
  const db = context.env.DB;
  const { response } = await context.request.json();
  const challenge = JSON.parse(new TextDecoder().decode(isoBase64URL.toBuffer(response.response.clientDataJSON))).challenge;
  if (!(await takeChallenge(db, challenge, 'login'))) return Response.json({ error: 'That took too long. Try again.' }, { status: 400 });
  const cred = await db.prepare(`SELECT id, user, public_key, counter, transports FROM auth_credentials WHERE id = ?`).bind(response.id).first();
  if (!cred) return Response.json({ error: 'This passkey isn’t set up for Life OS. Use your setup code to add it.' }, { status: 403 });
  const { rpID, origin } = rp(context.request);
  let v;
  try {
    v = await verifyAuthenticationResponse({
      response, expectedChallenge: challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
      credential: { id: cred.id, publicKey: isoBase64URL.toBuffer(cred.public_key), counter: cred.counter, transports: JSON.parse(cred.transports) }
    });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
  if (!v.verified) return Response.json({ error: 'Could not verify that passkey.' }, { status: 403 });
  await db.prepare(`UPDATE auth_credentials SET counter = ? WHERE id = ?`).bind(v.authenticationInfo.newCounter, cred.id).run();
  return new Response(JSON.stringify({ ok: true }), { headers: { 'content-type': 'application/json', 'set-cookie': await newSession(db, cred.user) } });
}
