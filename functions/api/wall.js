// Graffiti in the hallway toilets: everyone's doodles on the walls, doors and ceiling, kept per office.
// GET  /api/wall?room=ross-office -> [{ s, c, w, p: [[u, v], ...] }, ...] (oldest first)
// POST /api/wall?room=ross-office -> add one stroke (body: { s: surface, c: '#rrggbb', w: width in metres, p: points 0..1 across the surface })
// (strokes from the old drawing board have no s: the browser moves them onto the right-hand wall)
// Only the newest KEEP strokes are kept, so the walls slowly paint over themselves.
const KEEP = 2500, MAX_POINTS = 400;
const keyFor = request => 'wall:' + (new URL(request.url).searchParams.get('room') || 'lobby').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60);

export async function onRequestGet({ request, env }) {
  if (!env.SCENES) return json({ error: 'no storage' }, 503);
  return json((await env.SCENES.get(keyFor(request), 'json')) || []);
}

export async function onRequestPost({ request, env }) {
  if (!env.SCENES) return json({ error: 'no storage' }, 503);
  let s; try { s = await request.json(); } catch (e) { return json({ error: 'bad stroke' }, 400); }
  const ok = s && (s.s === undefined || /^[a-z0-9-]{1,16}$/.test(s.s)) && /^#[0-9a-f]{6}$/i.test(s.c) && Number.isFinite(s.w) && s.w > 0 && s.w < .05 && Array.isArray(s.p) && s.p.length >= 1 && s.p.length <= MAX_POINTS
    && s.p.every(q => Array.isArray(q) && q.length === 2 && q.every(n => Number.isFinite(n) && n >= 0 && n <= 1));
  if (!ok) return json({ error: 'bad stroke' }, 400);
  const key = keyFor(request), list = (await env.SCENES.get(key, 'json')) || [];
  list.push({ ...(s.s ? { s: s.s } : {}), c: s.c, w: +s.w.toFixed(4), p: s.p.map(q => q.map(n => +n.toFixed(4))) });
  await env.SCENES.put(key, JSON.stringify(list.slice(-KEEP)));
  return json({ ok: true }, 201);
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
