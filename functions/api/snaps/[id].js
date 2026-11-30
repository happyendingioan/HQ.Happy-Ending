// GET /api/snaps/:id -> one snapshot picture
export async function onRequestGet({ params, env }) {
  const id = String(params.id || '');
  if (!/^[a-z0-9-]{3,40}$/.test(id)) return new Response('not found', { status: 404 });
  const { value, metadata } = await env.SCENES.getWithMetadata('snap:' + id, 'arrayBuffer');
  if (!value) return new Response('not found', { status: 404 });
  return new Response(value, { headers: { 'content-type': (metadata && metadata.type) || 'image/jpeg', 'cache-control': 'private, max-age=31536000, immutable' } });
}
