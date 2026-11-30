// PATCH  /api/scenes/:id  -> change a scene's face spots, name or picture position, or hide/unhide a built-in picture.
//        For the built-in pictures (ids starting "pack-") this saves your own spot positions on top.
// DELETE /api/scenes/:id  -> remove a saved scene (or your spot changes to a built-in one)
const ID = /^[a-z0-9-]{3,80}$/;

export async function onRequestPatch({ params, request, env }) {
  const id = params.id;
  if (!ID.test(id)) return json({ error: 'bad id' }, 400);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad body' }, 400); }
  let m = await env.SCENES.get('meta:' + id, 'json');
  if (!m) {
    if (!id.startsWith('pack-') && id !== 'farm') return json({ error: 'not found' }, 404);
    m = { id, kind: 'override', savedAt: Date.now() };
  }
  if (Array.isArray(body.spots)) m.spots = cleanSpots(body.spots);
  if (typeof body.hidden === 'boolean') m.hidden = body.hidden;
  if (body.view === null) delete m.view;
  else if (body.view && [body.view.cx, body.view.cy, body.view.z].every(n => Number.isFinite(+n)))
    m.view = { cx: Math.min(1, Math.max(0, +body.view.cx)), cy: Math.min(1, Math.max(0, +body.view.cy)), z: Math.min(5, Math.max(0.2, +body.view.z)) };
  if (typeof body.name === 'string' && body.name.trim()) m.name = body.name.trim().slice(0, 40);
  m.updatedAt = Date.now();
  await env.SCENES.put('meta:' + id, JSON.stringify(m));
  return json(m);
}

export async function onRequestDelete({ params, env }) {
  const id = params.id;
  if (!ID.test(id)) return json({ error: 'bad id' }, 400);
  await env.SCENES.delete('meta:' + id);
  await env.SCENES.delete('file:' + id);
  return json({ ok: true });
}

function cleanSpots(a) {
  return (Array.isArray(a) ? a : []).slice(0, 12)
    .filter(e => e && ['x', 'y', 'rx', 'ry'].every(k => Number.isFinite(e[k])))
    .map(e => ({ x: +e.x, y: +e.y, rx: Math.max(4, +e.rx), ry: Math.max(4, +e.ry), rot: Number.isFinite(e.rot) ? +e.rot : 0 }));
}
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
