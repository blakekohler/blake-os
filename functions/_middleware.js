export async function onRequest(context) {
  const url = new URL(context.request.url);
  const parts = url.pathname.split('/').filter(Boolean);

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
