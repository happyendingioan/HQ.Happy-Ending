// Runs before every /api request.
// - SCENES must be a KV namespace bound to this Pages project (Settings > Bindings).
// - If a LIBRARY_KEY variable is set, every request must send it (the app asks for it once).
export async function onRequest(context) {
  const { env, request } = context;
  if (!env.SCENES) return json({ error: 'not-configured' }, 503);
  if (env.LIBRARY_KEY && request.headers.get('x-library-key') !== env.LIBRARY_KEY) return json({ error: 'key' }, 401);
  try { return await context.next(); }
  catch (e) { return json({ error: String((e && e.message) || e) }, 500); }
}
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
