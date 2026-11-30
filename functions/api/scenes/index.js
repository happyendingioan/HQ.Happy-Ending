// GET  /api/scenes  -> every saved scene's details (not the files)
// POST /api/scenes  -> save a new scene (form fields: meta = JSON, file = the picture or clip)
const MAX_BYTES = 25 * 1024 * 1024; // KV's limit per value
const ID = /^[a-z0-9-]{3,80}$/;

export async function onRequestGet({ env }) {
  const out = [];
  let cursor;
  do {
    const page = await env.SCENES.list({ prefix: 'meta:', cursor });
    for (const k of page.keys) { const m = await env.SCENES.get(k.name, 'json'); if (m) out.push(m); }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  out.sort((a, b) => (a.savedAt || 0) - (b.savedAt || 0));
  return json(out);
}

export async function onRequestPost({ request, env }) {
  const form = await request.formData();
  let meta;
  try { meta = JSON.parse(form.get('meta') || '{}'); } catch { return json({ error: 'bad meta' }, 400); }
  const file = form.get('file');
  if (!ID.test(meta.id || '')) return json({ error: 'bad id' }, 400);
  if (!['photo', 'holes', 'video'].includes(meta.kind)) return json({ error: 'bad kind' }, 400);
  if (!file || typeof file === 'string') return json({ error: 'no file' }, 400);
  if (file.size > MAX_BYTES) return json({ error: 'too big' }, 413);
  const type = file.type || '';
  if (!/^(image|video)\//.test(type)) return json({ error: 'bad type' }, 400);
  const clean = {
    id: meta.id, kind: meta.kind, name: String(meta.name || 'Scene').slice(0, 40), mime: type,
    spots: cleanSpots(meta.spots),
    savedBy: String(meta.savedBy || '').slice(0, 24), savedAt: Date.now(),
  };
  if (meta.kind === 'video') {
    clean.tracks = Array.isArray(meta.tracks) ? meta.tracks.slice(0, 16) : [];
    clean.rate = Number(meta.rate) || 12;
    clean.mode = meta.mode === 'face' ? 'face' : 'key';
  }
  await env.SCENES.put('file:' + meta.id, await file.arrayBuffer());
  await env.SCENES.put('meta:' + meta.id, JSON.stringify(clean));
  return json(clean, 201);
}

function cleanSpots(a) {
  return (Array.isArray(a) ? a : []).slice(0, 12)
    .filter(e => e && ['x', 'y', 'rx', 'ry'].every(k => Number.isFinite(e[k])))
    .map(e => ({ x: +e.x, y: +e.y, rx: Math.max(4, +e.rx), ry: Math.max(4, +e.ry), rot: Number.isFinite(e.rot) ? +e.rot : 0 }));
}
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
