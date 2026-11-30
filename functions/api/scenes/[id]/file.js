// GET /api/scenes/:id/file -> the saved picture or clip
const ID = /^[a-z0-9-]{3,80}$/;
export async function onRequestGet({ params, env }) {
  const id = params.id;
  if (!ID.test(id)) return new Response('bad id', { status: 400 });
  const [meta, buf] = await Promise.all([env.SCENES.get('meta:' + id, 'json'), env.SCENES.get('file:' + id, 'arrayBuffer')]);
  if (!buf) return new Response('not found', { status: 404 });
  return new Response(buf, { headers: { 'content-type': (meta && meta.mime) || 'application/octet-stream', 'cache-control': 'private, max-age=86400' } });
}
