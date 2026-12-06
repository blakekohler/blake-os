import { sessionUser } from '../lib/auth.js';

// Open without a session: sign-in page and its API, the Claude connector (secret URL), and the home-screen app files
const OPEN = [/^\/login(\.html)?$/, /^\/api\/auth\//, /^\/mcp\//, /^\/manifest\.webmanifest$/, /^\/icon-\d+\.png$/, /^\/vendor\//];

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const parts = url.pathname.split('/').filter(Boolean);
  if (OPEN.some(r => r.test(url.pathname))) return context.next();

  // AUTH_DISABLED=1 is only for local `wrangler pages dev` testing (.dev.vars); never set it on the live site
  const user = context.env.AUTH_DISABLED === '1' ? 'blake' : await sessionUser(context.request, context.env.DB);
  if (!user) {
    if (parts[0] === 'api') return Response.json({ error: 'Sign in required' }, { status: 401 });
    return Response.redirect(url.origin + '/login', 302);
  }

  // Single-user app — all API data belongs to Blake
  if (parts[0] === 'api') {
    context.data.user = 'blake';
    return context.next();
  }

  // Old per-user URLs from the multi-user era — send back to the app
  if (['blake', 'jamie', 'bronson', 'brisbane'].includes(parts[0])) {
    return Response.redirect(url.origin + '/', 301);
  }

  return context.next();
}
