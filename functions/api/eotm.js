// Employee of the Month, in each office's hallway: whoever scored the most points in one visit this month.
// GET  /api/eotm?room=ross-office -> { month: '2026-11', name, points, img } (or { month } when nobody's scored yet)
// POST /api/eotm?room=ross-office -> { name, points, img }: kept only if it beats this month's best
// img is a small JPEG of their character (a data URL), drawn by the browser.
const monthNow = () => new Date().toISOString().slice(0, 7);
const roomOf = request => (new URL(request.url).searchParams.get('room') || 'lobby').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 60);
const keyFor = (request, month) => `eotm:${roomOf(request)}:${month}`;

export async function onRequestGet({ request, env }) {
  if (!env.SCENES) return json({ error: 'no storage' }, 503);
  const month = monthNow();
  return json((await env.SCENES.get(keyFor(request, month), 'json')) || { month });
}

export async function onRequestPost({ request, env }) {
  if (!env.SCENES) return json({ error: 'no storage' }, 503);
  let b; try { b = await request.json(); } catch (e) { return json({ error: 'bad entry' }, 400); }
  const name = String((b && b.name) || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 32);
  const points = Math.floor(+(b && b.points));
  const img = String((b && b.img) || '');
  const ok = name && Number.isFinite(points) && points > 0 && points <= 1e6 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(img) && img.length < 60000;
  if (!ok) return json({ error: 'bad entry' }, 400);
  const month = monthNow(), key = keyFor(request, month), now = (await env.SCENES.get(key, 'json')) || { month };
  if (now.points && now.points >= points) return json({ ok: false, best: now }, 200); // someone's already better
  const entry = { month, name, points, img, at: Date.now() };
  await env.SCENES.put(key, JSON.stringify(entry), { expirationTtl: 60 * 60 * 24 * 400 });
  return json({ ok: true, best: entry }, 201);
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
