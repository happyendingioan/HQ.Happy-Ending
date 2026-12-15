// The office's own things, on top of office.js: the website brought in (the whiteboard, the gallery, the brochure),
// sitting down on the sofa and the armchairs, and the crawl through the little door.
//
// Everything from the website comes through /website (functions/website.js), which reads the company site and
// hands back the pictures, videos and words in reading order. A new project on the site turns up here on its own.

import { makeEggs } from './eggs.js';
const SITE = 'https://www.happyendingagency.co.uk';
// the end of the tunnel: the website's own opening animation (the "Lost" sequence: tunnel/lost/000.png .. 199.png, as
// supplied), played by how far along the tunnel you've crawled: forwards as you go on, backwards if you back up. Its
// see-through edges show the tunnel at first; at the end it flies apart onto the Projects page (built here from the
// website's own list, each project a link to it).
export const TUNNEL_END = { frames: 200, frame: n => `tunnel/lost/${String(n).padStart(3, '0')}.png`, link: 'https://www.happyendingagency.co.uk/projects',
  backdropFrom: 185, // from this frame on the animation's opaque until it starts to break up: the Projects page goes in behind it here
  landAt: 196 };     // and from here it's all gone: you're on the page

export function makeLobby(ctx){
  const { THREE, office, camera, player, hallEl, renderer, touchFirst } = ctx;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const say = (t, ms) => ctx.say && ctx.say(t, ms);
  const sized = (src, w) => src && /squarespace-cdn\.com/.test(src) ? src.split('?')[0] + '?format=' + w + 'w' : src;

  /* ---------- the website ---------- */
  async function getJSON(u){
    const r = await fetch(u); if(!r.ok || !(r.headers.get('content-type') || '').includes('json')) throw new Error('no');
    return r.json();
  }
  const imgCache = new Map();
  function img(src){
    if(!src) return Promise.resolve(null);
    if(!imgCache.has(src)) imgCache.set(src, new Promise(res => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));
    return imgCache.get(src);
  }
  const pages = {};
  // WEB_V: bump it whenever functions/website.js changes what it reads, so browsers don't keep using what they saved before
  const WEB_V = 5;
  const page = slug => pages[slug] ||= getJSON('website?page=' + encodeURIComponent(slug) + '&v=' + WEB_V).catch(() => null);
  let projects = [];
  const firstImage = p => p && (p.items.find(i => i.t === 'img') || p.items.find(i => i.t === 'video' && i.poster));
  const site = (async () => {
    try{ projects = (await getJSON('website?list=projects&v=' + WEB_V)).projects || []; }catch(e){ projects = []; }
    // the banner of each project: the first picture on its page (the thumbnails on the Projects page are mostly GIFs)
    await Promise.all(projects.slice(0, 8).map(async p => { const pg = await page(p.slug), f = firstImage(pg); p.banner = f ? sized(f.src || f.poster, 750) : null; }));
    return projects;
  })();

  /* ---------- the whiteboard: the work, pinned up: each project's thumbnail from the Projects page ---------- */
  // (they're mostly animated GIFs: on the board, a still from a third of the way in, past any fade up from blank)
  async function still(src){
    const whole = await img(src);
    if(!/\.gif(\?|$)/i.test(src) || !('ImageDecoder' in window)) return whole;
    try{
      const r = await fetch(src), type = (r.headers.get('content-type') || 'image/gif').split(';')[0]; if(!await ImageDecoder.isTypeSupported(type)) return whole; const dec = new ImageDecoder({ data: r.body, type });
      await dec.tracks.ready; const n = dec.tracks.selectedTrack ? dec.tracks.selectedTrack.frameCount : 1;
      const { image } = await dec.decode({ frameIndex: Math.floor(n / 3) });
      const c = document.createElement('canvas'); c.width = image.displayWidth; c.height = image.displayHeight; c.getContext('2d').drawImage(image, 0, 0); image.close(); dec.close();
      return c;
    }catch(e){ return whole; }
  }
  Promise.all([site, office.ready]).then(([list]) => { if(list.length) office.fillWhiteboard(list.map(p => ({ ...p, banner: null, thumb: sized(p.thumb, 500) || p.banner })), src => still(src)); });

  /* ---------- the overlay: the brochure, a closer look at the gallery, the end of the tunnel ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .lobbyOv{position:absolute;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(8,8,10,.78);backdrop-filter:blur(4px);font-family:"Bricolage Grotesque",system-ui,sans-serif;color:#f2f0ea}
  .lobbyOv[hidden]{display:none}
  .lobbyOv .x{position:absolute;right:18px;top:14px;background:#f2c21b;color:#17171a;border:0;border-radius:99px;font:700 15px/1 inherit;padding:10px 16px;cursor:pointer;z-index:2}
  .lobbyOv .nav{position:absolute;top:50%;transform:translateY(-50%);width:46px;height:46px;border-radius:50%;border:0;background:#f2c21b;color:#17171a;font:700 22px/1 inherit;cursor:pointer;z-index:2}
  .lobbyOv .nav.l{left:16px}.lobbyOv .nav.r{right:16px}.lobbyOv .nav:disabled{opacity:.25;cursor:default}
  .bro{display:flex;width:min(1040px,92vw);height:min(640px,80vh);box-shadow:0 30px 80px #000;perspective:1600px}
  .bro .pg{flex:1;background:#17171a;padding:clamp(18px,3.4vw,44px);overflow:hidden;position:relative;display:flex;flex-direction:column;gap:12px}
  .bro .pg + .pg{border-left:1px solid #2c2c30}
  .bro .pg.y{background:#f2c21b;color:#17171a}
  .bro h1,.bro h2{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;line-height:.95;margin:0;color:#f2c21b}
  .bro .y h1,.bro .y h2{color:#17171a}
  .bro h1{font-size:clamp(44px,7vw,92px)}.bro h2{font-size:clamp(24px,3vw,40px)}
  .bro p{margin:0;font-size:clamp(13px,1.35vw,16px);line-height:1.45;opacity:.92}
  .bro .pic{flex:1;min-height:0;background:#000 center/cover no-repeat;border:6px solid #f2c21b}
  .bro .cap{font-family:Anton,Impact,sans-serif;text-transform:uppercase;font-size:20px;color:#f2c21b}
  .bro .folio{position:absolute;bottom:14px;right:20px;font-size:12px;opacity:.5}
  .bro a{color:inherit}
  @media (max-width:760px){.bro .pg:nth-child(2){display:none}}
  .look{max-width:92vw;max-height:84vh;display:flex;flex-direction:column;gap:12px;align-items:center}
  .look img,.look video{max-width:92vw;max-height:72vh;box-shadow:0 20px 60px #000;background:#000}
  .look iframe{width:min(92vw,calc(72vh * var(--ar,1.778)));aspect-ratio:var(--ar,1.778);max-height:72vh;border:0;box-shadow:0 20px 60px #000;background:#000}
  .look .txt{background:#f2f0ea;color:#17171a;padding:28px 34px;max-width:720px;font-size:18px;line-height:1.5;max-height:70vh;overflow:auto}
  .look .txt h2{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;font-size:40px;margin:0 0 10px}
  .look .meta{display:flex;gap:16px;align-items:center;font-size:14px}
  .look .meta a{background:#f2c21b;color:#17171a;padding:9px 14px;border-radius:99px;text-decoration:none;font-weight:700}
  .tun{text-align:center;max-width:520px}.tun canvas{max-width:90vw;max-height:70vh}
  .tun h2{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;font-size:46px;color:#ffcf6a;margin:0 0 6px}
  .tun a{display:inline-block;margin-top:14px;background:#ffcf6a;color:#17171a;padding:10px 18px;border-radius:99px;text-decoration:none;font-weight:700}
  .wbl{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px;width:min(1000px,92vw);max-height:80vh;overflow:auto;padding:4px}
  .wbl a{display:block;background:#fff;color:#17171a;text-decoration:none;padding:8px 8px 12px;box-shadow:0 8px 24px #0008;transform:rotate(var(--r))}
  .wbl a div{aspect-ratio:3/2;background:#ddd center/cover}
  .wbl a span{display:block;font:600 15px "Comic Sans MS","Marker Felt",cursive;margin-top:8px}
  `;
  document.head.append(css);
  const ov = document.createElement('div'); ov.className = 'lobbyOv'; ov.hidden = true; hallEl.append(ov);
  let onKey = null, playing = null;
  function openOv(html, keys){
    if(document.pointerLockElement) document.exitPointerLock();
    ov.innerHTML = html + '<button class="x" type="button">Close ✕</button>'; ov.hidden = false; onKey = keys || null;
    ov.querySelector('.x').onclick = closeOv;
  }
  function closeOv(){ ov.hidden = true; ov.innerHTML = ''; onKey = null; if(playing){ playing.stop(); playing = null; } }
  ov.addEventListener('pointerdown', e => { if(e.target === ov) closeOv(); });
  addEventListener('keydown', e => {
    if(ov.hidden) return;
    if(e.code === 'Escape' || e.code === 'KeyE' && !onKey){ e.preventDefault(); closeOv(); return; }
    if(onKey) onKey(e);
  }, true);
  const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  /* ---------- the brochure: why, how and our people, from the website, in black and yellow ---------- */
  async function brochurePages(){
    const [why, how, people, list] = await Promise.all([page('why'), page('how'), page('our-people'), site]);
    const pics = list.filter(p => p.banner);
    const out = [`<div class="pg y"><h1>Happy<br>Ending<br>Agency</h1><p style="margin-top:auto"><b>Why, how, and who.</b><br>Take one, we've got loads.</p></div>`];
    let picI = 0;
    const picPage = () => { const p = pics[picI++ % Math.max(1, pics.length)]; return p ? `<div class="pg"><div class="pic" style="background-image:url('${esc(sized(p.banner, 1000))}')"></div><div class="cap">${esc(p.title)}</div></div>` : null; };
    for(const [name, pg] of [['Why', why], ['How', how], ['Our people', people]]){
      if(!pg || !pg.items) continue;
      // the words, a page at a time; the section's own pictures where they are, else a piece of work
      let cur = `<h2>${esc(name)}</h2>`, len = 0, any = false;
      const flush = () => { if(len){ out.push(`<div class="pg">${cur}</div>`); any = true; } cur = ''; len = 0; };
      for(const it of pg.items){
        if(it.t === 'h'){ if(len > 380) flush(); cur += `<h2>${esc(it.text)}</h2>`; len += 60; }
        else if(it.t === 'p'){ if(len + it.text.length > 760) flush(); cur += `<p>${esc(it.text)}</p>`; len += it.text.length; }
        else if(it.t === 'img' && it.w > 400){ flush(); out.push(`<div class="pg"><div class="pic" style="background-image:url('${esc(sized(it.src, 1000))}')"></div></div>`); }
      }
      flush();
      if(any){ const p = picPage(); if(p) out.push(p); }
    }
    if(out.length === 1) out.push(`<div class="pg"><h2>Lost in the post</h2><p>We couldn't fetch the brochure from the website just now.</p><p><a href="${SITE}" target="_blank" rel="noopener">Have a look at happyendingagency.co.uk ↗</a></p></div>`);
    out.push(`<div class="pg y"><h2>Say hello</h2><p><a href="${SITE}" target="_blank" rel="noopener">happyendingagency.co.uk ↗</a></p></div>`);
    if(out.length % 2) out.splice(out.length - 1, 0, picPage() || '<div class="pg"></div>');
    return out;
  }
  async function openBrochure(){
    openOv('<div class="bro"><div class="pg y"><h1>Happy<br>Ending</h1><p>Opening…</p></div></div>');
    const list = await brochurePages(); if(ov.hidden) return;
    let at = 0; const step = () => innerWidth <= 760 ? 1 : 2;
    const draw = () => {
      const n = step(), shown = list.slice(at, at + n).map((h, i) => h.replace('</div>', '') + `<span class="folio">${at + i + 1}</span></div>`).join('');
      ov.querySelector('.bro').innerHTML = shown;
      ov.querySelector('.nav.l').disabled = at === 0; ov.querySelector('.nav.r').disabled = at + n >= list.length;
    };
    openOv('<div class="bro"></div><button class="nav l" type="button">‹</button><button class="nav r" type="button">›</button>', e => {
      if(['ArrowRight', 'KeyD', 'Space'].includes(e.code)){ e.preventDefault(); go(1); }
      if(['ArrowLeft', 'KeyA'].includes(e.code)){ e.preventDefault(); go(-1); }
    });
    const go = d => { const n = step(); at = Math.max(0, Math.min(list.length - 1, at + d * n)); at -= at % n; draw(); };
    ov.querySelector('.nav.l').onclick = () => go(-1); ov.querySelector('.nav.r').onclick = () => go(1);
    draw();
  }

  /* ---------- the whiteboard, up close: all the work, each one a link to the website ---------- */
  async function openBoard(){
    const list = await site;
    if(!list.length){ say('The whiteboard: pictures of the work go up here when the website answers.'); return; }
    openOv(`<div class="wbl">${list.map((p, i) => `<a href="${SITE}/${esc(p.slug)}" target="_blank" rel="noopener" style="--r:${((i * 37) % 7 - 3) * .6}deg"><div style="background-image:url('${esc(sized(p.thumb, 500) || p.banner)}')"></div><span>${esc(p.title)}</span></a>`).join('')}</div>`);
  }

  /* ---------- the gallery: three projects, a wall each: their videos and big pictures ---------- */
  // The projects are picked in hallway/hallway.js (gallery: [...]): back wall, left wall, right wall (the newest three on
  // the Projects page if none are picked). Each wall starts with the project's name, then its moving pictures (videos,
  // embedded videos, big GIFs), then its big still pictures (each in page order) until the wall is full. Left out: client logos and small page details
  // (anything small, with 'logo' in its name, see-through, or mostly one flat colour). Click one for its project.
  const G = office.galleryGroup, pickables = [office.brochure, office.glassDoors];
  const gTex = []; // { mat, src } to load when you first come near
  const videos = []; // { mesh, hls, poster, el, tex, x, z }
  const gifs = []; // { mat, src, x, z }: animated on the wall when you're close
  const frameMat = new THREE.MeshStandardMaterial({ color: '#17171a', roughness: .5 });
  const blank = new THREE.MeshBasicMaterial({ color: '#e4e2dc' });
  const tag = (o, thing) => { o.traverse(m => { m.userData.lobby = thing; }); pickables.push(o); return o; };
  function vinyl(lines, w, opts = {}){
    // words on the wall: Anton for headings, the body in a plain sans, dark on white
    const px = 220, cw = Math.round(w * px), pad = 10, c = document.createElement('canvas'), x = c.getContext('2d');
    const body = opts.size || 34, head = opts.head || 96;
    const wrap = (t, f, maxW) => { x.font = f; const out = []; let line = ''; for(const wd of t.split(/\s+/)){ const tr = line ? line + ' ' + wd : wd; if(x.measureText(tr).width > maxW && line){ out.push(line); line = wd; } else line = tr; } if(line) out.push(line); return out; };
    const rows = [];
    for(const l of lines){
      const f = l.h ? `400 ${head}px Anton, Impact, sans-serif` : `400 ${body}px "Bricolage Grotesque", system-ui, sans-serif`;
      for(const r of wrap(l.h ? l.text.toUpperCase() : l.text, f, cw - pad * 2)) rows.push({ f, r, lh: l.h ? head * 1.02 : body * 1.42, col: l.col || '#17171a' });
      rows.push({ gap: l.h ? head * .25 : body * .7 });
    }
    let hgt = pad * 2 + rows.reduce((s, r) => s + (r.gap || r.lh), 0); hgt = Math.min(hgt, (opts.maxH || 2.3) * px);
    c.width = cw; c.height = Math.ceil(hgt);
    let y = pad; x.textBaseline = 'top';
    for(const r of rows){ if(r.gap){ y += r.gap; continue; } if(y + r.lh > c.height) break; x.font = r.f; x.fillStyle = r.col; x.fillText(r.r, pad, y); y += r.lh; }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    return { mat: new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }), w, h: c.height / px };
  }
  const frameParts = [];
  // moving pictures go up first: videos (the website's own, background ones too), embedded Vimeo/YouTube players (as a
  // still with a play badge; click to watch) and big GIFs; then the big still pictures, if there's room
  const isGif = it => it.t === 'img' && /\.gif$/i.test(it.src);
  const MOVING = it => (it.t === 'video' && (it.hls || it.poster)) || (it.t === 'embed' && it.poster)
    || (isGif(it) && Math.max(it.w, it.h) >= 600 && Math.min(it.w, it.h) >= 300 && it.w / it.h > .45 && it.w / it.h < 2.6 && !/logo/i.test(it.src + ' ' + (it.alt || '')));
  const BIG = it => it.t === 'img' && !isGif(it) && Math.max(it.w, it.h) >= 1500 && Math.min(it.w, it.h) >= 800 && it.w / it.h > .45 && it.w / it.h < 2.6 && !/logo/i.test(it.src + ' ' + (it.alt || ''));
  // look at a small copy: see-through anywhere, or mostly one flat colour (a logo, a type card)?
  async function fitForWall(it){
    if(it.t === 'video' || it.t === 'embed') return !!(it.hls || it.poster);
    const im = isGif(it) ? await still(sized(it.src, 100)) : await img(sized(it.src, 100)); if(!im) return false; // (a GIF: a frame from a third of the way in)
    try{
      const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 48, 48);
      const d = x.getImageData(0, 0, 48, 48).data, bins = new Map(); let n = 0;
      for(let i = 0; i < d.length; i += 4){ if(d[i + 3] < 245) return false; const k = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4; bins.set(k, (bins.get(k) || 0) + 1); n++; }
      const counts = [...bins.values()].sort((p, q) => q - p), main = counts[0] / n, real = counts.filter(c => c / n > .01).length;
      return !(main > .6 && real <= 6);
    }catch(e){ return true; } // (couldn't look: hang it anyway)
  }
  // hang one piece (a picture, GIF, video or embedded video) in its frame, in group g, w x h metres
  function hangPiece(g, it, w, h, proj){
    const kind = it.t;
    const mat = blank.clone(), face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); g.add(face);
    g.updateMatrix(); for(const [bw, bh, bx, by] of [[w + .1, .05, 0, h / 2 + .025], [w + .1, .05, 0, -h / 2 - .025], [.05, h, w / 2 + .025, 0], [.05, h, -w / 2 - .025, 0]]) frameParts.push(new THREE.BoxGeometry(bw, bh, .035).translate(bx, by, -.015).applyMatrix4(g.matrix));
    gTex.push({ mat, src: kind === 'embed' ? it.poster : sized(kind === 'img' ? it.src : it.poster, touchFirst ? 750 : 1500), gif: isGif(it) });
    if(isGif(it)) gifs.push({ mat, src: sized(it.src, 750), x: g.position.x, z: g.position.z, on: false });
    if(kind === 'embed'){ const play = new THREE.Mesh(new THREE.CircleGeometry(.12, 20), new THREE.MeshBasicMaterial({ color: '#f2c21b', transparent: true, opacity: .85, toneMapped: false })); play.position.z = .004; g.add(play); }
    if(kind === 'video'){
      videos.push({ mesh: face, hls: it.hls, x: g.position.x, z: g.position.z, el: null, tex: null });
      const play = new THREE.Mesh(new THREE.CircleGeometry(.12, 20), new THREE.MeshBasicMaterial({ color: '#f2c21b', transparent: true, opacity: .85, toneMapped: false })); play.position.z = .004; g.add(play); videos[videos.length - 1].badge = play;
    }
    tag(g, { kind, src: kind === 'img' ? it.src : it.poster, hls: it.hls, embed: kind === 'embed' ? it.src : null, ar: w / h, project: proj });
  }
  // a wall: where the next piece goes along it (r: which run, s: how far along)
  function wallPlacer(n, start = .2){
    const runs = office.galleryRuns(n); let r = 0, s = start;
    const room = () => { const R = runs[r]; return Math.hypot(R.to[0] - R.from[0], R.to[1] - R.from[1]); };
    const place = (w, h, cy) => {
      while(r < runs.length && s + w > room() - .1){ r++; s = .2; }
      if(r >= runs.length) return null;
      const R = runs[r], L = room(), ux = (R.to[0] - R.from[0]) / L, uz = (R.to[1] - R.from[1]) / L, nx = Math.sin(R.ry), nz = Math.cos(R.ry);
      const cx = R.from[0] + ux * (s + w / 2) + nx * .035, cz = R.from[1] + uz * (s + w / 2) + nz * .035;
      const g = new THREE.Group(); g.position.set(cx, cy, cz); g.rotation.y = R.ry; G.add(g); s += w + .45;
      return g;
    };
    const length = runs.reduce((t, R) => t + Math.hypot(R.to[0] - R.from[0], R.to[1] - R.from[1]), 0);
    return { place, length, at: v => { s = v; } };
  }
  // the gallery override, from the Gallery tab of the spreadsheet (functions/api/gallery.js): exactly what's in the
  // wall's slots, in order, scaled down if they won't all fit, with the wall's text first
  async function hangOverride(n, ov){
    const W = wallPlacer(n), lines = String(ov.text || '').split(/\n+/).map(t => t.trim()).filter(Boolean);
    const href = ov.page || '', proj = { title: lines[0] || '', slug: '', href, tags: lines.slice(1).join(' · ') };
    // each piece's shape (pictures: from a small copy)
    const items = (await Promise.all((ov.items || []).map(async it => {
      if(it.t !== 'img') return { ...it, ar: it.ar || 16 / 9 };
      const im = isGif(it) ? await still(sized(it.src, 100)) : await img(sized(it.src, 100));
      const iw = im && (im.naturalWidth || im.width), ih = im && (im.naturalHeight || im.height);
      return iw && ih ? { ...it, ar: iw / ih } : null;
    }))).filter(Boolean);
    const v = lines.length ? vinyl([{ h: true, text: lines[0] }, ...lines.slice(1).map(text => ({ text }))], 2.2, { head: 110 }) : null;
    // fit: everything at 1.3 m tall if it'll go, smaller if not
    const sizeAt = h => items.map(it => { let w = h * it.ar; return w > 2.4 * h / 1.3 ? [2.4 * h / 1.3, 2.4 * h / 1.3 / it.ar] : [w, h]; });
    const gaps = .45 * Math.max(0, items.length - 1) + (v ? v.w + .45 : 0), avail = W.length - .5 - gaps;
    const wide = sizeAt(1.3).reduce((t, [w]) => t + w, 0), k = wide > avail && wide > 0 ? Math.max(.5, avail / wide) : 1;
    const sizes = sizeAt(1.3 * k), total = sizes.reduce((t, [w]) => t + w, 0) + gaps;
    W.at(Math.max(.2, (W.length - total) / 2)); // (centred on the wall)
    if(v){ const g = W.place(v.w, v.h, 2.25 - v.h / 2); if(g){ g.add(new THREE.Mesh(new THREE.PlaneGeometry(v.w, v.h), v.mat)); tag(g, { kind: 'words', lines: lines.map((text, i) => ({ h: !i, text })), project: proj }); } }
    let pieces = 0;
    items.forEach((it, i) => { const [w, h] = sizes[i], g = W.place(w, h, 1.6); if(g){ hangPiece(g, it, w, h, proj); pieces++; } });
    return pieces;
  }
  async function hangGallery(list, over){
    let pieces = 0;
    for(let n = 0; n < 3; n++){
      const ov = over && over[n];
      if(ov && (ov.text || (ov.items || []).length)){ pieces += await hangOverride(n, ov); continue; } // (this wall's picked in the sheet)
      const proj = list[n]; if(!proj) continue;
      const its = (proj.page && proj.page.items) || [], maxMedia = touchFirst ? 5 : 9, W = wallPlacer(n);
      // the case study's own videos first (video blocks, Vimeo/YouTube), then GIFs, then background loops, then big pictures
      const rank = i => i.t === 'video' && !i.bg ? 0 : i.t === 'embed' ? 0 : isGif(i) ? 1 : 2;
      const todo = [...its.filter(MOVING).map((it, k) => ({ it, k })).sort((p, q) => rank(p.it) - rank(q.it) || p.k - q.k).map(o => o.it), ...its.filter(BIG)];
      let media = 0;
      // the project's name first (so you know whose wall it is)
      { const v = vinyl([{ h: true, text: proj.title }, ...(proj.tags ? [{ text: proj.tags }] : []), ...(projects[0] && proj.slug === projects[0].slug ? [{ text: 'LATEST', col: '#c99a00' }] : [])], 2.2, { head: 110 });
        const g = W.place(v.w, v.h, 2.25 - v.h / 2); if(g){ g.add(new THREE.Mesh(new THREE.PlaneGeometry(v.w, v.h), v.mat)); tag(g, { kind: 'words', lines: [{ h: true, text: proj.title }, { text: proj.tags || '' }], project: proj }); } }
      // then its videos and big pictures, checked a few at a time
      while(todo.length && media < maxMedia){
        const batch = todo.splice(0, 4), ok = await Promise.all(batch.map(fitForWall));
        for(let k = 0; k < batch.length && media < maxMedia; k++){
          if(!ok[k]) continue;
          const it = batch[k], ar = it.t === 'video' || it.t === 'embed' ? (it.ar || 16 / 9) : it.w / it.h;
          let h = 1.3, w = h * ar; if(w > 2.4){ w = 2.4; h = w / ar; }
          const g = W.place(w, h, 1.6); if(!g){ todo.length = 0; break; }
          hangPiece(g, it, w, h, proj); media++; pieces++;
        }
      }
    }
    return pieces;
  }
  const galleryReady = site.then(async list => {
    // the override from the spreadsheet's Gallery tab, if it's switched on (else, or if it can't be reached: automatic)
    let over = null;
    try{ const o = await (await fetch('api/gallery', { cache: 'no-store' })).json(); if(o && o.on) over = o.walls || null; }catch(e){}
    const picked = ((window.UPBYERE_HALLWAY || {}).gallery || []).filter(Boolean).slice(0, 3);
    const top = picked.length ? picked.map(sl => list.find(p => p.slug === sl) || { slug: sl, title: '', tags: '' }) : list.slice(0, 3);
    await Promise.all(top.map(async (p, n) => { if(over && over[n] && (over[n].text || (over[n].items || []).length)) return; p.page = await page(p.slug); if(!p.title && p.page) p.title = (p.page.title || '').split(/ [—–|-] /)[0]; }));
    const n = top.length || over ? await hangGallery(top, over) : 0;
    if(!top.length && !over){ const v = vinyl([{ h: true, text: 'New work' }, { text: 'Coming soon.' }], 2.2); const m = new THREE.Mesh(new THREE.PlaneGeometry(v.w, v.h), v.mat); const R = office.galleryRuns(0)[0]; m.position.set((R.from[0] + R.to[0]) / 2, 1.8, R.from[1] - .035); m.rotation.y = R.ry; G.add(m); }
    const fg = office.merge(frameParts); if(fg){ fg.computeBoundingSphere(); G.add(new THREE.Mesh(fg, frameMat)); }
    return n;
  });

  // pictures load when you first get near the gallery; videos play (muted) when you're close, one at a time
  let gLoaded = false, hlsMod = null;
  const inGallery = () => office.inGallery(player.x, player.z) || office.galleryAmount(player.x, player.z) > 0;
  function loadGallery(){ // (GIFs: a frame from a third of the way in, past any fade from blank)
    gLoaded = true;
    for(const g of gTex) (g.gif ? still(g.src) : img(g.src)).then(im => { if(!im) return; const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.needsUpdate = true; g.mat.map = t; g.mat.color.set('#ffffff'); g.mat.needsUpdate = true; });
  }
  async function startVideo(v){
    if(v.el) { v.el.play().catch(() => {}); return; }
    const el = document.createElement('video'); el.muted = true; el.loop = true; el.playsInline = true; el.crossOrigin = 'anonymous'; v.el = el;
    if(el.canPlayType('application/vnd.apple.mpegurl')) el.src = v.hls;
    else {
      try{ hlsMod ||= (await import('https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.mjs')).default; }catch(e){ return; }
      if(!hlsMod.isSupported()) return;
      const h = new hlsMod({ capLevelToPlayerSize: true, maxBufferLength: 10 }); h.loadSource(v.hls); h.attachMedia(el); v.hlsObj = h;
    }
    el.width = 640; el.height = 360;
    el.addEventListener('playing', () => { if(!v.tex){ v.tex = new THREE.VideoTexture(el); v.tex.colorSpace = THREE.SRGBColorSpace; v.mesh.material.map = v.tex; v.mesh.material.color.set('#ffffff'); v.mesh.material.needsUpdate = true; v.badge.visible = false; } });
    el.play().catch(() => {});
  }
  function stopVideo(v){ if(v.el) v.el.pause(); }
  // a GIF on the wall plays while you're close (where the browser can decode GIFs frame by frame; elsewhere it's a still)
  async function playGif(g){
    g.on = true;
    if(!('ImageDecoder' in window) || g.running) return;
    g.running = true;
    try{
      if(!g.dec){
        const r = await fetch(g.src), type = (r.headers.get('content-type') || 'image/gif').split(';')[0]; if(!await ImageDecoder.isTypeSupported(type)) return;
        g.dec = new ImageDecoder({ data: r.body, type }); await g.dec.tracks.ready; await g.dec.completed.catch(() => {});
        g.n = g.dec.tracks.selectedTrack ? g.dec.tracks.selectedTrack.frameCount : 1; g.i = Math.floor(g.n / 3);
      }
      if(g.n < 2) return;
      while(g.on){
        const { image } = await g.dec.decode({ frameIndex: g.i });
        if(!g.cv){ g.cv = document.createElement('canvas'); g.cv.width = image.displayWidth; g.cv.height = image.displayHeight; g.tex = new THREE.CanvasTexture(g.cv); g.tex.colorSpace = THREE.SRGBColorSpace; g.tex.anisotropy = maxAniso; }
        g.cv.getContext('2d').drawImage(image, 0, 0); g.tex.needsUpdate = true;
        if(g.mat.map !== g.tex){ g.mat.map = g.tex; g.mat.color.set('#ffffff'); g.mat.needsUpdate = true; }
        const ms = Math.max(30, (image.duration || 80000) / 1000); image.close();
        g.i = (g.i + 1) % g.n; await new Promise(res => setTimeout(res, ms));
      }
    }catch(e){ g.on = false; }
    finally{ g.running = false; }
  }
  let nearV = null;
  function updateGallery(){
    if(!inGallery()){ if(nearV){ stopVideo(nearV); nearV = null; } return; }
    if(!gLoaded) loadGallery();
    if(touchFirst) return; // phones: pictures only on the wall; tap one to watch it
    for(const g of gifs){ const near = Math.hypot(g.x - player.x, g.z - player.z) < 7; if(near && !g.on) playGif(g); else if(!near) g.on = false; }
    let best = null, bd = 5.5;
    for(const v of videos){ const d = Math.hypot(v.x - player.x, v.z - player.z); if(d < bd){ bd = d; best = v; } }
    if(best !== nearV){ if(nearV) stopVideo(nearV); nearV = best; if(best) startVideo(best); }
  }
  // a closer look: the picture big, the video with sound, the words to read; and the way to the project on the website
  async function openPiece(p){
    const href = p.project.href || (p.project.slug ? SITE + '/' + p.project.slug : '');
    const link = `<div class="meta"><span>${esc(p.project.title || '')}</span>${href ? `<a href="${esc(href)}" target="_blank" rel="noopener">See the project ↗</a>` : ''}</div>`;
    if(p.kind === 'img') openOv(`<div class="look"><img src="${esc(sized(p.src, 2500))}" alt="">${link}</div>`);
    else if(p.kind === 'embed'){
      const u = new URL(p.embed); u.searchParams.set('autoplay', '1');
      openOv(`<div class="look"><iframe src="${esc(u.href)}" style="--ar:${(+p.ar || 16 / 9).toFixed(3)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>${link}</div>`);
    }
    else if(p.kind === 'words') openOv(`<div class="look"><div class="txt">${p.lines.map(l => l.h ? `<h2>${esc(l.text)}</h2>` : `<p>${esc(l.text)}</p>`).join('')}</div>${link}</div>`);
    else {
      openOv(`<div class="look"><video controls autoplay playsinline poster="${esc(sized(p.src, 1500))}"></video>${link}</div>`);
      const el = ov.querySelector('video');
      if(el.canPlayType('application/vnd.apple.mpegurl')) el.src = p.hls;
      else { try{ hlsMod ||= (await import('https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.mjs')).default; const h = new hlsMod(); h.loadSource(p.hls); h.attachMedia(el); playing = { stop: () => h.destroy() }; }catch(e){} }
    }
  }

  /* ---------- sitting down: the sofa and the armchairs round the coffee table ---------- */
  let seat = -1;
  { const hit = new THREE.MeshBasicMaterial({ visible: false }); // something to click on each seat
    office.SEATS.forEach((st, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.75, .5, .75), hit); m.position.set(st.x, .45, st.z); m.userData.lobby = 'seat:' + i; office.root.add(m); pickables.push(m); }); }
  office.ready.then(() => { const wb = office.whiteboard(); if(wb){ wb.userData.lobby = 'board'; pickables.push(wb); } });

  /* ---------- the fax machine: fax us your ideas. Your message goes into a new email in your own email app (like the
     computers' email), to hello@, ready to send from your own account; the fax machine plays along ---------- */
  /* ---------- the little things to find and play with (eggs.js): each can be clicked (or tapped), or used with E when
     you're near it and facing it ---------- */
  const handlers = {}, near = [];
  // key; obj (what to click: or null); label ('to …': shown as "Press E to …"); use(); opts: pos() (where it is: else obj's), r (how near), when()
  function thing(key, obj, label, use, o = {}){
    handlers[key] = use;
    if(obj){ obj.traverse(m => { m.userData.lobby = key; }); pickables.push(obj); }
    const wp = new THREE.Vector3();
    near.push({ key, label, use, r: o.r, when: o.when, pos: o.pos || (() => obj.getWorldPosition(wp)) });
  }
  let eggs = null;
  office.ready.then(() => { try{ eggs = makeEggs({ ...ctx, thing, openOv, closeOv, ov: () => ov, say, esc, pickOne, busyFlag: v => { eggBusy = v; } }); }catch(e){ console.warn('eggs', e); } });
  let eggBusy = false;
  const FAX_TO = 'hello@happyendingagency.co.uk';
  if(office.fax){ office.fax.group.traverse(m => { m.userData.lobby = 'fax'; }); pickables.push(office.fax.group); }
  const faxCss = document.createElement('style');
  faxCss.textContent = `
  .fax{width:min(520px,92vw);background:#f6f4ee;color:#17171a;padding:30px 30px 24px;box-shadow:0 30px 80px #000;font-family:"Courier New",Courier,monospace;position:relative;
    background-image:repeating-linear-gradient(0deg,transparent 0 27px,rgba(0,0,0,.035) 27px 28px)}
  .fax .hd{display:flex;justify-content:space-between;font-size:11px;letter-spacing:.08em;text-transform:uppercase;opacity:.65;border-bottom:2px solid #17171a;padding-bottom:8px;margin-bottom:16px}
  .fax h2{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;font-size:clamp(28px,5vw,40px);line-height:.95;margin:0 0 6px}
  .fax p{margin:0 0 16px;font-size:15px}
  .fax label{display:block;font-size:12px;text-transform:uppercase;letter-spacing:.06em;margin:10px 0 4px}
  .fax input,.fax textarea{width:100%;box-sizing:border-box;font:16px "Courier New",Courier,monospace;background:transparent;border:0;border-bottom:2px dashed #17171a;padding:6px 2px;color:#17171a;outline:none}
  .fax textarea{min-height:120px;resize:vertical;border:2px dashed #17171a;padding:8px;margin-top:2px}
  .fax input:focus,.fax textarea:focus{background:#fffbe6}
  .fax .row{display:flex;gap:12px;align-items:center;margin-top:16px}
  .fax button.send{background:#17171a;color:#f2c21b;border:0;border-radius:99px;font:700 15px/1 "Bricolage Grotesque",system-ui,sans-serif;padding:13px 20px;cursor:pointer}
  .fax button.send:disabled{opacity:.5;cursor:wait}
  .fax .faxst{font-size:13px}
  .fax .faxst.bad{color:#b3122b}
  .fax .faxst a{color:inherit}
  `;
  document.head.append(faxCss);
  function openFax(){
    openOv(`<form class="fax" novalidate><div class="hd"><span>Fax · Happy Ending Agency</span><span>To: Happy Ending</span></div>
      <h2>Want to create something together?</h2><p>Fax us your ideas and let's talk!</p>
      <label for="faxName">Your name</label><input id="faxName" autocomplete="name" placeholder="So we know who it's from">
      <label for="faxMsg">Your message</label><textarea id="faxMsg" required placeholder="We've got this idea…"></textarea>
      <div class="row"><button class="send" type="submit">Send fax ☎</button><span class="faxst" role="status">Opens your own email app, to send it from your account.</span></div></form>`, () => {}); // (keys go to the form: E doesn't close it)
    const f = ov.querySelector('.fax'), name = f.querySelector('#faxName'), msg = f.querySelector('#faxMsg'), st = f.querySelector('.faxst');
    setTimeout(() => name.focus(), 50);
    f.onsubmit = e => {
      e.preventDefault(); st.className = 'faxst';
      if(msg.value.trim().length < 3){ st.className = 'faxst bad'; st.textContent = 'Say something first!'; msg.focus(); return; }
      const who = name.value.trim(), subject = 'A fax from The Happy Rooms' + (who ? ' - ' + who : ''), body = msg.value.trim() + (who ? '\n\n' + who : '');
      const a = document.createElement('a'); a.href = `mailto:${FAX_TO}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`; a.click();
      closeOv(); sendFax();
    };
  }
  // the fax going: the sheet feeds in, the screen counts it through, the old screech of the line
  let faxAnim = null;
  function sendFax(){
    const F = office.fax; if(!F) return;
    faxAnim = { t: 0 }; F.lcd('DIALLING'); faxNoise();
    say("Your email app has your fax: press send there, and we'll be in touch.", 4200);
  }
  function updateFax(dt){
    if(!faxAnim) return; const F = office.fax; faxAnim.t += dt; const t = faxAnim.t;
    if(t > 1.2 && t < 5.2){ F.lcd(t < 2 ? 'CONNECTING' : 'SENDING ' + Math.min(100, Math.round((t - 2) / 3 * 100)) + '%'); const k = Math.min(1, Math.max(0, (t - 2) / 3)); F.sheet.position.set(.03, .19 - k * .1, -.17 + k * .14); F.sheet.scale.y = 1 - k * .95; F.out.scale.y = 1 + k * 160; F.out.position.z = .16 + k * .1; }
    if(t >= 5.2 && !faxAnim.done){ faxAnim.done = true; F.lcd('SENT  OK'); }
    if(t > 9){ F.lcd('READY'); F.sheet.position.set(.03, .19, -.17); F.sheet.scale.y = 1; F.out.scale.y = 1; F.out.position.z = .16; faxAnim = null; }
  }
  function faxNoise(){ // a dial, then the handshake: warbling tones and a hiss
    const S = window.SFX; if(!ctx.soundOn() || !S || !S.ctx) return; const a = S.ctx(); if(!a) return; const t0 = a.currentTime;
    const beep = (f, at, dur, type = 'sine', vol = .06) => { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(vol, t0 + at + .01); g.gain.setValueAtTime(vol, t0 + at + dur - .02); g.gain.linearRampToValueAtTime(0, t0 + at + dur); o.connect(g).connect(a.destination); o.start(t0 + at); o.stop(t0 + at + dur + .02); return o; };
    [941, 1336, 1209, 852, 1477, 697, 1336].forEach((f, i) => { beep(f, i * .12, .08, 'sine', .05); beep(f * .75, i * .12, .08, 'sine', .04); }); // the number, dialled
    beep(2100, 1.0, .9, 'sine', .04); beep(1100, 2.0, .5, 'sine', .05);
    const w = beep(1650, 2.6, 2.4, 'square', .03); for(let i = 0; i < 24; i++) w.frequency.setValueAtTime(i % 2 ? 1850 : 1650 + (i % 5) * 60, t0 + 2.6 + i * .1);
    const n = Math.floor(a.sampleRate * 2.4), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0); for(let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * .5;
    const src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain(); src.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 2; g.gain.value = .05;
    src.connect(bp).connect(g).connect(a.destination); src.start(t0 + 2.7);
  }
  function nearSeat(){
    let best = -1, bd = 1.5;
    office.SEATS.forEach((s, i) => { const d = Math.hypot(s.x - player.x, s.z - player.z); if(d < bd){ bd = d; best = i; } });
    return best;
  }
  function sit(i){
    const s = office.SEATS[i]; if(!s) return;
    seat = i; player.x = s.x; player.z = s.z; player.heading = s.heading; ctx.lookAhead && ctx.lookAhead();
    say(pickOne(['Comfy.', 'Ahh. A sit down.', 'Very ergonomic.', "Don't mind if I do."]) + (touchFirst ? ' Walk to get up.' : ' Walk (or E) to get up.'), 2800);
  }
  function stand(){
    if(seat < 0) return;
    const s = office.SEATS[seat]; seat = -1;
    // out in front of the seat, or wherever there's room
    const tries = [[1.1, 0], [1.0, 0], [.9, 0], [1.05, .45], [1.05, -.45], [1.1, 1.3], [1.1, -1.3], [1.2, Math.PI]];
    for(const d of [1.4, 1.8, 2.3]) for(let k = 0; k < 16; k++) tries.push([d, k * Math.PI / 8]); // (then anywhere nearby with room)
    for(const [d, a] of tries){
      const h = s.heading + a, x = s.x - Math.sin(h) * d, z = s.z - Math.cos(h) * d;
      if([[0, 0], [.25, 0], [-.25, 0], [0, .25], [0, -.25]].every(([dx, dz]) => ctx.walkable(x + dx, z + dz))){ player.x = x; player.z = z; return; }
    }
  }

  /* ---------- the little door: duck down to get in, and the tunnel's end ---------- */
  // you have to crouch yourself (C, or the Crouch button) to get through, and stand up yourself once you're out
  let lastNudge = 0, wasLow = false;
  function updateCrawl(){
    const ahead = .7, h = player.heading, ax = player.x - Math.sin(h) * ahead, az = player.z - Math.cos(h) * ahead;
    const inLow = office.lowAt(player.x, player.z), now = performance.now();
    if(!inLow && office.lowAt(ax, az) && !ctx.crouched() && now - lastNudge > 6000 && Math.abs(player.z - office.LITTLE_DOOR.z) < 1.2){
      lastNudge = now; say(touchFirst ? 'Too low to walk through: tap Crouch to get down' : 'Too low to walk through: press C to crouch', 2600);
    }
    if(wasLow && !inLow && ctx.crouched() && !cut) say(touchFirst ? 'Tap Crouch to stand up' : 'C to stand up', 1800);
    wasLow = inLow;
    updateSequence();
  }

  /* ---------- through the tunnel: the door slams, the lights go, and the website's opening animation waits at the end ---------- */
  // The tunnel's lit like everywhere else (the console look and all) and there's nothing at the end yet. A third of the
  // way along, a short scene plays: the little door creaks behind you, you turn round, it slams, and it's pitch black
  // (the console look gone with the light). You turn back and there, far off in the dark, is the screen. Crawl up to it;
  // once it fills your view it plays as you push through, and it breaks apart onto the website's Projects page (a copy
  // of it, built here from the website's own list: each project a link to the real one).
  // Crawl back to the little door in the dark and it creaks open again: the light comes back.
  const TN = office.TUNNEL, SEQ_START = TN.x1 - 4.2, SEQ_END = TN.x1 - .6, CUT_AT = TN.x0 + 5, REOPEN_AT = TN.x0 + .7;
  const NF = TUNNEL_END.frames, STEP = touchFirst ? 2 : 1; // (phones: every other frame, half the download)
  const frames = [], loaded = new Uint8Array(NF);
  let seqStarted = false, loading = false;
  function loadFrames(){ // in order, a few at a time: the ones you'll need first arrive first
    if(loading) return; loading = true;
    let next = 0;
    const one = () => { if(next >= NF) return; const n = next; next += STEP; const im = new Image(); frames[n] = im; im.onload = () => { loaded[n] = 1; one(); }; im.onerror = () => one(); im.src = TUNNEL_END.frame(n); };
    for(let i = 0; i < 6; i++) one();
  }
  if(office.glow) office.glow.visible = false; // (nothing at the end of the tunnel, until the lights go)

  // the little door: how far open it is (its ajar angle, as built) and the sounds it makes
  const DOOR_SHUT = -Math.PI / 2, DOOR_AJAR = office.littleDoor ? office.littleDoor.rotation.y : DOOR_SHUT - .9;
  const setDoor = open => { if(office.littleDoor) office.littleDoor.rotation.y = DOOR_SHUT + (DOOR_AJAR - DOOR_SHUT) * open; };
  function audio(){ const S = window.SFX; return ctx.soundOn() && S && S.ctx ? S.ctx() : null; }
  function creak(dur, vol = .5, pitch = 1){ // an old hinge: a rough, sticky squeal that wanders in pitch, in a small space
    const a = audio(); if(!a) return; const t = a.currentTime;
    const o = a.createOscillator(), o2 = a.createOscillator(), stick = a.createOscillator(), sg = a.createGain(), bp = a.createBiquadFilter(), bp2 = a.createBiquadFilter(), g = a.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; stick.type = 'square';
    const f = o.frequency; f.setValueAtTime(95 * pitch, t);
    for(let i = 1, n = Math.ceil(dur * 6); i <= n; i++) f.linearRampToValueAtTime((80 + Math.random() * 70 + i / n * 40) * pitch, t + dur * i / n);
    o2.frequency.value = 3.01; o2.connect(a.createGain()).connect(f); // (a slight shudder)
    stick.frequency.setValueAtTime(18, t); stick.frequency.linearRampToValueAtTime(34, t + dur); // stick and slip
    sg.gain.value = .5; stick.connect(sg); const amp = a.createGain(); amp.gain.value = .5; sg.connect(amp.gain);
    bp.type = 'bandpass'; bp.frequency.value = 1150 * pitch; bp.Q.value = 7; bp2.type = 'bandpass'; bp2.frequency.value = 2300 * pitch; bp2.Q.value = 9;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .15); g.gain.setValueAtTime(vol, t + dur - .3); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(amp); amp.connect(bp); amp.connect(bp2); bp.connect(g); bp2.connect(g); g.connect(a.destination);
    try{ const v = window.SFX.reverb(); const s = a.createGain(); s.gain.value = .5; g.connect(s).connect(v); }catch(e){}
    for(const x of [o, o2, stick]){ x.start(t); x.stop(t + dur + .05); }
  }
  function slam(){ // the door hitting its frame: a heavy thud, a crack of wood, a rattle, then the echo down the tunnel
    const a = audio(); if(!a) return; const t = a.currentTime;
    const th = a.createOscillator(), tg = a.createGain(); th.type = 'sine'; th.frequency.setValueAtTime(110, t); th.frequency.exponentialRampToValueAtTime(38, t + .35);
    tg.gain.setValueAtTime(1.1, t); tg.gain.exponentialRampToValueAtTime(.001, t + .6); th.connect(tg).connect(a.destination); th.start(t); th.stop(t + .65);
    const n = Math.floor(a.sampleRate * .5), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for(let i = 0; i < n; i++){ const k = i / a.sampleRate; d[i] = (Math.random() * 2 - 1) * (Math.exp(-k * 28) + .25 * Math.exp(-k * 6) * (Math.sin(k * 90) > .6 ? 1 : .2)); }
    const src = a.createBufferSource(), lp = a.createBiquadFilter(), ng = a.createGain(); src.buffer = buf; lp.type = 'lowpass'; lp.frequency.value = 2600; ng.gain.value = .9;
    src.connect(lp).connect(ng).connect(a.destination); src.start(t);
    try{ const v = window.SFX.reverb(); const s = a.createGain(); s.gain.value = 1.3; ng.connect(s).connect(v); tg.connect(s); }catch(e){}
  }

  // the scene: a little timeline (ms from when it starts). You face down the tunnel at the start and the end of it.
  let cut = null, dark = false, darkAmt = 0, doorOpen = 1, doorTween = null;
  const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const sine = t => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, t)))) / 2;
  const span = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const T = { creak: 0, turnFrom: 350, turnTo: 1500, slamFrom: 2350, slamAt: 2520, backFrom: 3900, backTo: 8100, done: 8300 }; // (turning back: slow, so the screen drifts into view)
  function startCut(){
    const from = player.heading, h0 = from + Math.atan2(Math.sin(-Math.PI / 2 - from), Math.cos(-Math.PI / 2 - from)); // (down the tunnel, nearest to how you're facing)
    cut = { t0: performance.now(), h0, from, slammed: false };
    ctx.lookAhead && ctx.lookAhead();
    creak(2.3, .45);
  }
  function updateCut(){
    const t = performance.now() - cut.t0, back = cut.h0 + Math.PI;
    if(t < T.backFrom) player.heading = cut.from + (back - cut.from) * ease(span(t, T.turnFrom, T.turnTo));
    else player.heading = back + (cut.h0 + 2 * Math.PI - back) * sine(span(t, T.backFrom, T.backTo)); // (on round the same way: back to facing down the tunnel)
    ctx.setLook && ctx.setLook(0, t < T.backFrom ? .06 * ease(span(t, T.turnFrom, T.turnTo)) : .06 * (1 - sine(span(t, T.backFrom, T.backTo))));
    if(!cut.slammed){
      const drift = .25 * span(t, 0, T.slamFrom), sl = span(t, T.slamFrom, T.slamAt); // creeping, then swung hard shut
      doorOpen = (1 - drift) * (1 - sl * sl * sl);
      if(t >= T.slamAt){ cut.slammed = true; doorOpen = 0; slam(); dark = true; darkAmt = 1; ctx.duck && ctx.duck(1); }
    }
    setDoor(doorOpen);
    if(t >= T.done){ player.heading = cut.h0 + 2 * Math.PI; cut = null; }
  }
  function reopen(){ // back at the little door in the dark: it creaks open and the light comes back
    dark = false; creak(1.1, .3, 1.15); ctx.duck && ctx.duck(0);
    doorTween = { t0: performance.now(), from: doorOpen };
  }
  function resetTunnel(){ if(dark) ctx.duck && ctx.duck(0); cut = null; dark = false; darkAmt = 0; doorOpen = 1; doorTween = null; setDoor(1); }

  const seqCss = document.createElement('style');
  seqCss.textContent = `
  .seqOv{position:absolute;inset:0;pointer-events:none;opacity:0}
  .seqOv canvas{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none}
  /* the Projects page, as the website has it: black, yellow type, the smile spinning at the top */
  .seqOv .proj{--y:#f3b241;position:absolute;inset:0;overflow:auto;background:#000;color:var(--y);opacity:0;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;padding:0 clamp(18px,3.9vw,60px) 110px}
  .seqOv .proj a{color:inherit;text-decoration:none}
  .seqOv .proj .top{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:24px 0}
  .seqOv .proj .nav{display:flex;gap:clamp(10px,1.2vw,18px);font-size:clamp(14px,1.55vw,17px)}
  .seqOv .proj .nav a.on{text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:1px}
  .seqOv .proj .smile img{display:block;width:clamp(36px,4.6vw,50px)}
  .seqOv .proj .right{display:flex;justify-content:flex-end;gap:6px}
  .seqOv .proj .circ,.seqOv .proj .pill{display:flex;align-items:center;justify-content:center;border:1px solid var(--y);border-radius:99px;height:clamp(32px,3.7vw,40px)}
  .seqOv .proj .circ{width:clamp(32px,3.7vw,40px)}
  .seqOv .proj .circ svg{width:44%;height:44%}
  .seqOv .proj .pill{padding:0 clamp(12px,1.9vw,21px);font-size:clamp(12px,1.45vw,16px);text-transform:uppercase;letter-spacing:.01em}
  .seqOv .proj h1{font-weight:700;letter-spacing:-.045em;font-size:clamp(40px,5.6vw,84px);line-height:1;margin:clamp(70px,13vw,190px) 0 clamp(30px,4.5vw,60px)}
  .seqOv .proj .grid{display:grid;grid-template-columns:1fr 1fr;column-gap:clamp(24px,8.9vw,130px);row-gap:clamp(40px,6vw,90px)}
  .seqOv .proj .pjc div{aspect-ratio:7/8;border-radius:clamp(12px,1.9vw,26px);background:#111 center/cover no-repeat}
  .seqOv .proj .pjc h4{margin:16px 0 4px;font-size:clamp(16px,1.8vw,22px);font-weight:700;letter-spacing:-.02em}
  .seqOv .proj .pjc p{margin:0;font-size:clamp(12px,1.25vw,15px);opacity:.75}
  .seqOv .proj .foot{margin-top:clamp(80px,11vw,160px);border-top:1px solid #f3b24155;padding-top:36px;display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:28px;font-size:14px;line-height:1.45}
  .seqOv .proj .foot b{display:block;margin-bottom:4px}
  .seqOv .proj .foot .copy{grid-column:1/-1;font-weight:700;margin-top:20px}
  @media (max-width:640px){ .seqOv .proj .nav{display:none} .seqOv .proj .circ{display:none} .seqOv .proj .grid{grid-template-columns:1fr} }
  .seqOv .back{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);display:flex;gap:10px;opacity:0;transition:opacity .4s;pointer-events:none}
  .seqOv.landed{z-index:60} /* (on the page: over the hallway's own buttons too) */
  .seqOv.landed .back{opacity:1;pointer-events:auto}
  .seqOv .back a,.seqOv .back button{font:400 14px/1 "Helvetica Neue",Helvetica,Arial,sans-serif;text-transform:uppercase;padding:12px 18px;border-radius:99px;border:1px solid #f3b241;cursor:pointer;text-decoration:none;background:#000;color:#f3b241;box-shadow:0 4px 18px #000;white-space:nowrap}
  .seqOv .back a{background:#f3b241;color:#000}
  `;
  document.head.append(seqCss);
  const IG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r=".6" fill="currentColor"/></svg>';
  const IN = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="9" width="4" height="12"/><circle cx="5" cy="4.6" r="2.3"/><path d="M10 9h3.8v1.8c.6-1.1 2-2.1 4.1-2.1 4 0 4.6 2.5 4.6 5.8V21h-4v-5.8c0-1.5 0-3.3-2-3.3s-2.4 1.5-2.4 3.2V21H10z"/></svg>';
  const L = (h, s, c = '') => `<a href="${h.startsWith('http') ? h : SITE + h}" target="_blank" rel="noopener"${c ? ` class="${c}"` : ''}>${s}</a>`;
  const INSTA = 'https://www.instagram.com/happyendingagency/', LINKEDIN = 'https://www.linkedin.com/company/happy-ending-agency/';
  const seqEl = document.createElement('div'); seqEl.className = 'seqOv';
  seqEl.innerHTML = `<div class="proj">
    <div class="top"><div class="nav">${L('/our-people', 'Who')}${L('/projects', 'Work', 'on')}${L('/how', 'How')}${L('/why', 'Why')}</div>
      ${L('/', '<img src="office/logo-smile.webp" alt="Happy Ending">', 'smile')}
      <div class="right">${L(INSTA, IG, 'circ')}${L(LINKEDIN, IN, 'circ')}${L('/contact', 'Get in touch', 'pill')}</div></div>
    <h1>Projects</h1><div class="grid"></div>
    <div class="foot"><div><b>London</b>Protein Studios<br>31 New Inn Yard,<br>EC2A 3EY</div><div><b>Bristol</b>Gather Round<br>15-16 Brunswick Square, St Paul's,<br>BS2 8NX</div>
      <div><b>Cornwall</b>The Ho House,<br>Hope Yard,<br>Newquay,<br>TR7 1NN</div>
      <div><b>Digital world</b>${L(INSTA, 'Instagram')}<br>${L(LINKEDIN, 'LinkedIn')}</div><div><b>Real world</b>${L('/contact', 'Get in touch')}</div>
      <div class="copy">©HappyEndingAgency2026</div></div></div><canvas></canvas>
    <div class="back"><button type="button">← Crawl back to the office</button><a href="${TUNNEL_END.link}" target="_blank" rel="noopener">Open on the website ↗</a></div>`;
  const canvasEl = renderer.domElement; canvasEl.after(seqEl); // (over the 3D view, under the hallway's buttons)
  const seqCv = seqEl.querySelector('canvas'), seqCx = seqCv.getContext('2d'), proj = seqEl.querySelector('.proj');
  site.then(list => { // the projects, as the website lists them (for the copy)
    seqEl.querySelector('.grid').innerHTML = list.length ? list.map(p => `<a class="pjc" href="${SITE}/${esc(p.slug)}" target="_blank" rel="noopener"><div style="background-image:url('${esc(sized(p.thumb, 1000) || p.banner || '')}')"></div><h4>${esc(p.title)}</h4><p>${esc(p.tags || '')}</p></a>`).join('')
      : `<p>The projects are on the website: <a href="${TUNNEL_END.link}" target="_blank" rel="noopener">happyendingagency.co.uk/projects ↗</a></p>`;
  });
  function crawlBack(){ // turned round, by the little door: it opens and the light comes back
    player.x = TN.x0 + .45; player.z = (TN.z0 + TN.z1) / 2; player.heading = Math.PI / 2; ctx.lookAhead && ctx.lookAhead();
    if(dark) reopen();
  }
  seqEl.querySelector('.back button').onclick = crawlBack;
  let landed = false, screenZone = false, retroAmt = 1; const _v = new THREE.Vector3(), _c = new THREE.Vector3(), _t = new THREE.Vector3();
  // the animation's picture, as a big screen in the dark at the very end of the tunnel: its middle and its height in the
  // world. It holds on its first frame, growing as you crawl up, and only plays once it fills your view (none of it cut off)
  const SCREEN = { x: TN.x1 - .05, y: .6, z: (TN.z0 + TN.z1) / 2, h: 3.0 }, ASPECT = 16 / 9;
  function setLanded(on){
    if(on === landed) return; landed = on;
    seqEl.classList.toggle('landed', on); seqEl.style.pointerEvents = on ? 'auto' : 'none'; seqCv.style.visibility = on ? 'hidden' : '';
    if(on && document.pointerLockElement) document.exitPointerLock();
  }
  function updateSequence(){
    const near = player.x > TN.x0 - 4 && player.z > TN.z0 - 4 && player.z < TN.z1 + 4; // (by the little door, or in the tunnel)
    if(near) loadFrames();
    const inTunnel = office.lowAt(player.x, player.z) && player.x > TN.x0 - .4;
    if(!inTunnel && !cut){ if(dark || doorOpen < 1) resetTunnel(); } // (out of the tunnel some other way)
    if(cut) updateCut();
    else if(inTunnel && !dark && !doorTween && player.x > CUT_AT) startCut();
    else if(dark && player.x < REOPEN_AT) reopen();
    if(doorTween){ const k = span(performance.now() - doorTween.t0, 0, 1100); doorOpen = doorTween.from + (1 - doorTween.from) * ease(k); setDoor(doorOpen); if(k >= 1) doorTween = null; }
    if(!dark && darkAmt > 0) darkAmt = Math.max(0, darkAmt - .06); // (the light coming back: quickly, not all at once)
    retroAmt = dark ? 0 : 1; // the console look goes with the light, and comes back with it
    const cam = ctx.camera, w0 = seqEl.clientWidth || innerWidth, h0 = seqEl.clientHeight || innerHeight;
    const fillAt = SCREEN.x - SCREEN.h * h0 / (2 * Math.tan(cam.fov * Math.PI / 360) * Math.max(w0 / ASPECT, h0)); // (where it fills the view)
    const p = dark && inTunnel ? (player.x - fillAt) / (SEQ_END - fillAt) : -1;
    screenZone = dark && inTunnel && player.x > fillAt - .6; seqStarted = dark && p >= 0;
    seqEl.style.opacity = darkAmt.toFixed(3);
    if(darkAmt <= 0){ setLanded(false); return; }
    const want = Math.round(Math.max(0, Math.min(1, p)) * (NF - 1));
    let n = want - (want % STEP); while(n > 0 && !loaded[n]) n -= STEP; // (the nearest one that's here: the rest are on their way)
    const backdrop = want >= TUNNEL_END.backdropFrom;
    proj.style.opacity = backdrop ? '1' : '0';
    const w = Math.round(seqEl.clientWidth * Math.min(devicePixelRatio, 1.5)), h = Math.round(seqEl.clientHeight * Math.min(devicePixelRatio, 1.5));
    if(seqCv.width !== w || seqCv.height !== h){ seqCv.width = w; seqCv.height = h; }
    seqCx.clearRect(0, 0, w, h); if(!backdrop){ seqCx.fillStyle = '#000'; seqCx.fillRect(0, 0, w, h); } // (black, until it lands)
    if(dark){
      cam.updateMatrixWorld();
      _c.set(SCREEN.x, SCREEN.y, SCREEN.z).project(cam);
      if(loaded[n] && _c.z < 1 && Math.abs(_c.x) < 2 && Math.abs(_c.y) < 2 && cam.getWorldDirection(_v).x > .05){ // (in front of you: the whole picture, where the screen is and as big)
        // its size from how far away it is (not from the projection, which stretches things at the edges of the view: a
        // turn would swing it huge for a moment as it came round)
        const im = frames[n], dist = _t.set(SCREEN.x, SCREEN.y, SCREEN.z).distanceTo(cam.position);
        const cover = Math.max(w / im.naturalWidth, h / im.naturalHeight) * im.naturalHeight; // (the height that fills the view)
        const ih = Math.min(SCREEN.h / (2 * dist * Math.tan(cam.fov * Math.PI / 360)) * h, cover), iw = ih * im.naturalWidth / im.naturalHeight, t = ih / cover;
        const cx = (_c.x + 1) / 2 * w, cy = (1 - _c.y) / 2 * h; // (where the screen is: drifting to the middle as it fills the view)
        seqCx.drawImage(im, cx + (w / 2 - cx) * t * t - iw / 2, cy + (h / 2 - cy) * t * t - ih / 2, iw, ih);
      }
    }
    setLanded(dark && want >= TUNNEL_END.landAt);
  }

  /* ---------- the gallery's music: the Vision On gallery tune, round and round, louder the further in you go ---------- */
  let tune = null, tuneVol = 0, lastDuck = -1;
  function updateTune(dt){
    const inside = office.galleryAmount(player.x, player.z); // from just outside the way in to a few steps in
    const want = ctx.soundOn() ? inside * .55 : 0;
    tuneVol += (want - tuneVol) * Math.min(1, dt * 2.5);
    if(want > 0 && !tune){ tune = new Audio('sounds/gallery-tune.mp3'); tune.loop = true; tune.volume = 0; }
    if(tune){
      tune.volume = Math.max(0, Math.min(1, tuneVol));
      if(tuneVol > .005 && tune.paused) tune.play().catch(() => {});
      if(tuneVol <= .005 && !tune.paused) tune.pause();
    }
    const duck = Math.round(Math.min(1, tuneVol / .55) * 20) / 20; // the lift music steps back while it plays
    if(duck !== lastDuck){ lastDuck = duck; ctx.duck && ctx.duck(duck); }
  }

  const inKitchen = () => { const K = office.KITCHEN; return player.x > K.x0 && player.x < K.x1 && player.z > K.z0 && player.z < K.z1; };
  const pickOne = a => a[Math.floor(Math.random() * a.length)];

  /* ---------- what hall.js calls ---------- */
  return {
    busy: () => !ov.hidden || !!cut || landed || eggBusy, // (looking at something, the scene in the tunnel, or on the website)
    inKitchen,
    close(){ if(landed) crawlBack(); else closeOv(); },
    seated: () => seat >= 0,
    stand, nearSeat, sit,
    pickables: () => pickables,
    thingOf(o){ while(o){ if(o.userData.lobby) return o.userData.lobby; if(o === office.brochure) return 'brochure'; o = o.parent; } return null; },
    use(th){
      if(th === 'brochure'){ if(inKitchen()) openBrochure(); }
      else if(th === 'board') openBoard();
      else if(th === 'fax') openFax();
      else if(th && handlers[th]) handlers[th]();
      else if(th === 'exit'){ // out through the glass doors onto the street (street/, the blocks round the office)
        say('Popping out for some air…', 1500);
        try{ sessionStorage.setItem('hq-room-hash', location.hash || ''); }catch(e){}
        setTimeout(() => { location.href = 'street/'; }, 700);
      }
      else if(th && typeof th === 'string' && th.startsWith('seat:')) sit(+th.slice(5));
      else if(th && th.kind) openPiece(th);
    },
    update(dt){ if(seat < 0) updateCrawl(); updateGallery(); updateTune(dt); updateFax(dt); if(eggs) eggs.update(dt); },
    eggs: () => eggs, nearThings: () => near, nearLabel: (k, touch) => { const n = near.find(n => n.key === k); return n ? (typeof n.label === 'function' ? n.label(touch) : (touch ? 'Tap ' : 'Press E ') + n.label) : ''; },
    useNear: k => { const n = near.find(n => n.key === k); if(n) n.use(); },
    inSequence: () => landed || parseFloat(seqEl.style.opacity) > .5,
    retro: () => retroAmt,
    speedScale: () => screenZone ? .4 : dark ? 1.8 : 1, // (quicker through the long dark; then pushing through the last bit, slowly: the animation's got time to play)
    stop(){ if(tune){ tune.pause(); tune = null; } closeOv(); resetTunnel(); if(eggs && eggs.stop) eggs.stop(); seqEl.style.opacity = 0; setLanded(false); },
    galleryReady, site,
  };
}
