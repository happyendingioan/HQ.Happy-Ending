// Spray paint on the street game (street/src/spray.js): everyone's pieces on the walls, pavements and the station,
// kept per office like the toilets' graffiti (api/wall).
// GET  /api/spray?room=ross-office -> [{ i, pl, c, w, p: [[a, b], ...] }, ...] (oldest first)
// POST /api/spray?room=ross-office -> add one stroke (body: { i: id, pl: 'azimuth_elevation_distance' of the surface,
//      c: '#rrggbb', w: nozzle width in metres, p: points in metres across that surface })
// Only the newest KEEP strokes are kept, so the walls slowly get painted over, as real ones do.
const KEEP = 1500, MAX_POINTS = 300;
const keyFor = (request) => 'spray:' + (new URL(request.url).searchParams.get('room') || 'street').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60);

export async function onRequestGet({ request, env }) {
  if (!env.SCENES) return json({ error: 'no storage' }, 503);
  return json((await env.SCENES.get(keyFor(request), 'json')) || []);
}

export async function onRequestPost({ request, env }) {
  if (!env.SCENES) return json({ error: 'no storage' }, 503);
  let s; try { s = await request.json(); } catch (e) { return json({ error: 'bad stroke' }, 400); }
  const ok = s && /^[a-z0-9]{6,12}$/.test(s.i) && /^-?\d{1,3}_-?\d{1,2}_-?\d{1,4}\.\d{2}$/.test(s.pl) && /^#[0-9a-f]{6}$/i.test(s.c)
    && Number.isFinite(s.w) && s.w > 0.01 && s.w < 0.6 && Array.isArray(s.p) && s.p.length >= 1 && s.p.length <= MAX_POINTS
    && s.p.every((q) => Array.isArray(q) && q.length === 2 && q.every((n) => Number.isFinite(n) && Math.abs(n) < 2000));
  if (!ok) return json({ error: 'bad stroke' }, 400);
  const key = keyFor(request), list = (await env.SCENES.get(key, 'json')) || [];
  list.push({ i: s.i, pl: s.pl, c: s.c, w: +s.w.toFixed(3), p: s.p.map((q) => q.map((n) => +n.toFixed(2))) });
  await env.SCENES.put(key, JSON.stringify(list.slice(-KEEP)));
  return json({ ok: true }, 201);
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
