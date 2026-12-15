// The gallery override, from the Gallery tab of the "Happy Rooms – Portfolio Drop-offs" spreadsheet (read through the
// sheet's own script: PORTFOLIO_SHEET_URL, the same one the drop-offs use).
// GET /api/gallery -> { on: false } (the gallery picks for itself), or
//                     { on: true, walls: [ { text, page, items: [ { t: 'img'|'video'|'embed', src, hls, poster, ar } ] } x3 ] }
// The walls are back, left and right. A wall with nothing in it (no text, no links) is left to pick for itself.
// Links can be: a picture or GIF's address (from the website: right-click it, Copy image address), a Vimeo link, a
// YouTube link, or a Squarespace video's link (from the Library tab). Cached for a minute, so changes show up quickly.
const SITE = 'https://www.happyendingagency.co.uk';

export async function onRequestGet({ request, env, waitUntil }) {
  const cache = caches.default, key = new Request(new URL(request.url).origin + '/api/gallery?cached');
  const hit = await cache.match(key); if (hit) return hit;
  let body = { on: false };
  if (env.PORTFOLIO_SHEET_URL) {
    try {
      const u = new URL(env.PORTFOLIO_SHEET_URL); u.searchParams.set('tab', 'gallery');
      const g = await (await fetch(u, { redirect: 'follow' })).json();
      if (g && g.on) body = { on: true, walls: await Promise.all((g.walls || []).slice(0, 3).map(wall)) };
    } catch (e) { body = { on: false, error: 'sheet unreachable' }; }
  }
  const res = new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  const keep = new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=60' } });
  waitUntil(cache.put(key, keep));
  return res;
}

async function wall(w) {
  const text = String(w.text || '').trim().slice(0, 200);
  const items = (await Promise.all((w.slots || []).slice(0, 3).map(s => piece(String(s || '').trim())))).filter(Boolean);
  let page = String(w.page || '').trim();
  if (page && !/^https?:\/\//.test(page)) page = SITE + '/' + page.replace(/^\/+/, '');
  return { text, page, items };
}

async function piece(s) {
  if (!/^https?:\/\//i.test(s)) return null;
  try {
    const u = new URL(s);
    // Vimeo: vimeo.com/123, vimeo.com/123/abcdef (unlisted), player.vimeo.com/video/123?h=abcdef
    const vm = s.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/([0-9a-f]{6,}))?/);
    if (vm) {
      const id = vm[1], h = vm[2] || u.searchParams.get('h') || '';
      const r = await fetch('https://vimeo.com/api/oembed.json?width=1280&url=' + encodeURIComponent('https://vimeo.com/' + id + (h ? '/' + h : '')), { cf: { cacheTtl: 86400 } });
      const j = r.ok ? await r.json() : {};
      return { t: 'embed', src: 'https://player.vimeo.com/video/' + id + (h ? '?h=' + h : ''), poster: j.thumbnail_url || '', ar: j.width && j.height ? j.width / j.height : 16 / 9, title: j.title || '' };
    }
    // YouTube
    const yt = s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
    if (yt) return { t: 'embed', src: 'https://www.youtube.com/embed/' + yt[1], poster: 'https://i.ytimg.com/vi/' + yt[1] + '/hqdefault.jpg', ar: 16 / 9 };
    // a Squarespace video (its playlist link, from the Library tab)
    if (/\.m3u8$/i.test(u.pathname)) return { t: 'video', hls: s, poster: s.replace(/playlist\.m3u8$/i, 'thumbnail'), ar: 16 / 9 };
    // otherwise, a picture or GIF
    return { t: 'img', src: s.split('?')[0] };
  } catch (e) { return null; }
}
