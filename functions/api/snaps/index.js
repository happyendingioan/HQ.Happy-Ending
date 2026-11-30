// Snapshots for the hallway picture frames. Kept apart from the scene library: only snapshots are ever
// deleted here, never backgrounds.
// GET  /api/snaps  -> the newest snapshots, newest first: [{ id, at, by }]
// POST /api/snaps  -> add one (body: the JPEG or PNG; optional header x-snap-by: who took it).
//                     Only the newest KEEP are kept; older snapshots are deleted.
const KEEP = 24;                     // about one per picture frame in the hallway and the maze
const MAX_BYTES = 6 * 1024 * 1024;
const INDEX = 'snapindex';

export async function onRequestGet({ env }) {
  return json((await env.SCENES.get(INDEX, 'json')) || []);
}

export async function onRequestPost({ request, env }) {
  const type = request.headers.get('content-type') || '';
  if (!/^image\/(jpeg|png|webp)$/.test(type)) return json({ error: 'bad type' }, 400);
  const body = await request.arrayBuffer();
  if (!body.byteLength || body.byteLength > MAX_BYTES) return json({ error: 'too big' }, 413);
  const id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  const by = String(request.headers.get('x-snap-by') || '').slice(0, 24);
  await env.SCENES.put('snap:' + id, body, { metadata: { type } });
  const list = [{ id, at: Date.now(), by }, ...((await env.SCENES.get(INDEX, 'json')) || [])];
  for (const old of list.slice(KEEP)) await env.SCENES.delete('snap:' + old.id); // only snapshots
  await env.SCENES.put(INDEX, JSON.stringify(list.slice(0, KEEP)));
  return json({ id }, 201);
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
