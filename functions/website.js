// The company website, read for the hallway: the projects (for the gallery and the whiteboard) and the about pages (for the brochure).
// The site is Squarespace. This reads the published pages on the server, picks out the pictures, videos and words
// in the order you'd read them (top to bottom, left to right), and hands that over as JSON. Results are cached
// for a few hours, so a new project on the website turns up in the office on its own.
//
//   GET /website?list=projects       -> { projects: [{ slug, title, tags, thumb }] }   (in the order the Projects page shows them)
//   GET /website?page=red-nose-day-26 -> { slug, title, items: [{ t: 'img'|'video'|'h'|'p', ... }] }
//
// Only pages on SITE are read. No storage needed (this lives outside /api on purpose).
const SITE = 'https://www.happyendingagency.co.uk';
const TTL = 60 * 60 * 4; // seconds
// (if you change what this reads, bump the &v= here and WEB_V in lobby.js together, so browsers fetch it afresh)

export async function onRequestGet({ request, waitUntil }) {
  const url = new URL(request.url);
  const list = url.searchParams.get('list'), page = (url.searchParams.get('page') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80);
  if (!list && !page) return json({ error: 'say which: ?list=projects or ?page=slug' }, 400);
  const cache = caches.default, key = new Request(url.origin + '/website?' + (list ? 'list=projects' : 'page=' + page) + '&v=5');
  const hit = await cache.match(key); if (hit) return hit;
  let body;
  try {
    const parsed = await read(SITE + '/' + (list ? 'projects' : page));
    body = list ? { projects: projectList(parsed) } : { slug: page, title: parsed.title, items: await withPosters(pageItems(parsed)) };
  } catch (e) { return json({ error: 'could not read the website', detail: String(e && e.message || e) }, 502); }
  const res = json(body, 200, { 'cache-control': `public, max-age=${TTL}` });
  waitUntil(cache.put(key, res.clone()));
  return res;
}

// Squarespace puts JSON (and HTML) in attributes with the quotes escaped (&quot;), and HTMLRewriter hands attributes
// over as written, so unescape them before reading
const unesc = s => (s || '').replace(/&quot;|&#34;|&#x22;/g, '"').replace(/&#39;|&#x27;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/* read one page: every block, with where it sits on the page's grid, and what's in it (in page order) */
async function read(href) {
  const res = await fetch(href, { headers: { 'user-agent': 'HappyRooms/1.0 (+office hallway)' }, cf: { cacheTtl: 600 } });
  if (!res.ok) throw new Error('website said ' + res.status);
  const out = { title: '', blocks: [], css: '' };
  let section = -1, block = null, text = null, inTitle = false, order = 0;
  const newBlock = id => { block = { id, section, order: order++, items: [], links: [] }; out.blocks.push(block); return block; };
  const here = () => block && block.section === section ? block : newBlock(null);
  const rw = new HTMLRewriter()
    .on('title', { element(){ inTitle = true; }, text(t){ if (inTitle) out.title += t.text; if (t.lastInTextNode) inTitle = false; } })
    .on('main section', { element(){ section++; block = null; } })
    .on('main style', { text(t){ out.css += t.text; } })
    .on('main .fe-block', { element(el){ const m = (el.getAttribute('class') || '').match(/fe-block-([\w-]+)/); newBlock(m ? m[1] : null); } })
    .on('main a[href]', { element(el){ const h = el.getAttribute('href') || ''; if (/^\/[a-z0-9-]+\/?$/i.test(h)) here().links.push(h.replace(/\//g, '')); } })
    .on('main img', { element(el){
      const src = el.getAttribute('data-src') || el.getAttribute('data-image') || el.getAttribute('src') || '';
      if (!/squarespace-cdn\.com/.test(src)) return;
      const dims = (el.getAttribute('data-image-dimensions') || '').split('x').map(Number);
      here().items.push({ t: 'img', src: unesc(src).split('?')[0], w: dims[0] || 0, h: dims[1] || 0, alt: unesc(el.getAttribute('alt')) });
    } })
    .on('main .sqs-native-video', { element(el){
      try {
        const v = JSON.parse(unesc(el.getAttribute('data-config-video')) || '{}'), base = v.alexandriaUrl || '';
        if (base) here().items.push({ t: 'video', hls: base.replace('{variant}', 'playlist.m3u8'), poster: base.replace('{variant}', 'thumbnail'), ar: v.aspectRatio || 16 / 9 });
      } catch (e) {}
    } })
    .on('main [data-config-native-video]', { element(el){ // background videos (a section's moving backdrop)
      try {
        const v = JSON.parse(unesc(el.getAttribute('data-config-native-video')) || '{}'), base = v.alexandriaUrl || '';
        if (base) here().items.push({ t: 'video', hls: base.replace('{variant}', 'playlist.m3u8'), poster: base.replace('{variant}', 'thumbnail'), ar: v.aspectRatio || 16 / 9, bg: true });
      } catch (e) {}
    } })
    .on('main iframe', { element(el){ // embedded players (Vimeo / YouTube), straight in the page
      const src = unesc(el.getAttribute('src') || el.getAttribute('data-src') || ''); if (/player\.vimeo\.com|youtube(-nocookie)?\.com\/embed/.test(src)) here().items.push({ t: 'embed', src });
    } })
    .on('main [data-html]', { element(el){ // embedded videos (YouTube / Vimeo)
      const m = unesc(el.getAttribute('data-html')).match(/src="([^"]+)"/); if (m && /youtube|vimeo/.test(m[1])) here().items.push({ t: 'embed', src: unesc(m[1]) });
    } })
    .on('main .sqs-html-content h1, main .sqs-html-content h2, main .sqs-html-content h3, main .sqs-html-content h4, main .sqs-html-content p, main .sqs-html-content li', {
      element(el){ text = { t: /^h/i.test(el.tagName) ? 'h' : 'p', level: /^h(\d)/i.test(el.tagName) ? +el.tagName[1] : 0, text: '' }; const b = here(), item = text; b.items.push(item); el.onEndTag(() => { item.text = clean(item.text); }); },
      text(t){ if (text) text.text += t.text; },
    });
  await rw.transform(res).arrayBuffer();
  // where each block sits on the desktop grid (the first grid-area given for it: the desktop one)
  const area = {};
  for (const m of out.css.matchAll(/\.fe-block-([\w-]+)\s*\{\s*grid-area:\s*(\d+)\s*\/\s*(\d+)/g)) if (!area[m[1]]) area[m[1]] = [+m[2], +m[3]];
  for (const b of out.blocks){ const a = b.id && area[b.id]; b.row = a ? a[0] : 0; b.col = a ? a[1] : 0; b.items = b.items.filter(i => i.t !== 'p' && i.t !== 'h' || i.text); }
  out.blocks.sort((a, b) => a.section - b.section || a.row - b.row || a.col - b.col || a.order - b.order);
  out.title = clean(out.title).replace(/\s*[—–-]?\s*Happy Ending Agency$/i, '');
  return out;
}
const clean = s => s.replace(/&amp;/g, '&').replace(/&nbsp;|&#160;/g, ' ').replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();

/* the Projects page: a picture that links to the project, then its title, then what kind of work it was */
function projectList(page) {
  const list = [], seen = new Set();
  let cur = null;
  for (const b of page.blocks) {
    const link = b.links.find(l => l && !['projects', 'our-people', 'how', 'why', 'contact'].includes(l));
    const img = b.items.find(i => i.t === 'img');
    if (link && !seen.has(link)) { seen.add(link); cur = { slug: link, title: '', tags: '', thumb: img ? img.src : '' }; list.push(cur); }
    else if (cur && img && !cur.thumb) cur.thumb = img.src;
    for (const i of b.items) {
      if (!cur) break;
      if (i.t === 'h' && !cur.title) cur.title = i.text;
      else if (i.t === 'p' && cur.title && !cur.tags && i.text.length < 80) cur.tags = i.text;
    }
  }
  return list.filter(p => p.title || p.thumb);
}

/* a project (or about) page, in reading order: pictures, videos, headings and paragraphs */
function pageItems(page) {
  const items = [], seen = new Set();
  for (const b of page.blocks) for (const i of b.items) {
    const k = i.src || i.hls || (i.t + ':' + i.text);
    if (seen.has(k)) continue; seen.add(k);
    items.push(i);
  }
  return items.slice(0, 80);
}

/* embedded videos: a still for each (Vimeo's own thumbnail, or YouTube's), and its shape */
async function withPosters(items) {
  const embeds = items.filter(i => i.t === 'embed').slice(0, 16);
  await Promise.all(embeds.map(async it => {
    try {
      const u = new URL(it.src);
      if (/vimeo/.test(u.host)) {
        const id = u.pathname.split('/').pop(), h = u.searchParams.get('h');
        const r = await fetch('https://vimeo.com/api/oembed.json?width=1280&url=' + encodeURIComponent('https://vimeo.com/' + id + (h ? '/' + h : '')), { cf: { cacheTtl: 86400 } });
        if (r.ok) { const j = await r.json(); it.poster = j.thumbnail_url || ''; it.ar = j.width && j.height ? j.width / j.height : 16 / 9; it.title = j.title || ''; }
      } else {
        const id = u.pathname.split('/').pop(); it.poster = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg'; it.ar = 16 / 9;
      }
    } catch (e) {}
  }));
  return items;
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', ...headers } });
}

