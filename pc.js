/*
  The Happy Rooms: the computers on the desks (eggs.js opens this). A little desktop of our own:
    · the browser, open on a search for Happy Ending Agency: About Us, then every project, each opening in a new tab
      (from the website itself, through /website: functions/website.js)
    · Muddy on the Loose! (muddy.html)
    · the recycle bin: everything on the website's Pinboard ("ideas, experiments, routes that never made it")
    · the email: an inbox of the clients from hell, and a New message that really sends (from your own email app,
      with any photocopies you've made attached)
  Windows minimise to the taskbar, close, and drag about by their title bars.
*/
const SITE = 'https://www.happyendingagency.co.uk';

const MAIL = [
  { from: 'Gary, Marketing Director', at: '09:02', subject: 'Logo', body: "Hi guys,\n\nLove it. LOVE it. Can we make the logo bigger?\n\nAlso, can it be smaller? But bigger.\n\nGary" },
  { from: 'Linda (Brand Team)', at: '09:15', subject: 'Re: Re: Re: Fwd: FINAL brief', body: "Sorry, ignore the last brief, and the one before that.\n\nThe new brief is attached as a voice note of a dream our CEO had. It's mostly about a horse.\n\nCan we see first concepts by lunch?\n\nL x" },
  { from: 'Dave', at: '10:31', subject: 'URGENT!!!!!', body: "Need this by yesterday. Is that doable?\n\nIf not, could you do the day before?\n\nDave\n\nSent from my phone, which is in a pub" },
  { from: 'Startup Founder', at: '11:00', subject: 'Exciting opportunity!!', body: "Hey!\n\nWe can't pay anything right now, but it'll be GREAT exposure. Our Instagram has 212 followers (mostly my mum, but she shares everything).\n\nWe need a logo, website, app, 3 ads, a mascot and a jingle. Thursday OK?\n\nCheers!" },
  { from: 'Pam in Procurement', at: '12:47', subject: 'White', body: "Hello,\n\nThe white on page 3. Could it be a bit more white?\n\nNot too white. Just white enough.\n\nThanks,\nPam" },
  { from: 'Kevin', at: '14:05', subject: 'Font', body: "Can we use Comic Sans but make it look expensive?\n\nThe board are very keen on Comic Sans. One of them made it, apparently. (He didn't.)\n\nK" },
  { from: 'Head of Digital', at: '15:20', subject: 'Video', body: "We need a video that goes viral.\n\nBudget: £50 and a meal deal (sandwich, crisps, drink).\n\nCan it be 10 seconds long but tell our whole 140-year history?" },
  { from: 'Gary, Marketing Director', at: '16:58', subject: 'Re: Logo', body: "Hi again,\n\nShowed my wife. She says she likes the first one.\n\nCan we go back to the first one? (Not that first one. The other first one.)\n\nGary\n\nP.S. Make it pop." },
];

export function makePC({ openOv, ov, say, esc }){
  const css = document.createElement('style');
  css.textContent = `
  .pc{--f:"MS Sans Serif","Microsoft Sans Serif",Tahoma,Geneva,Verdana,sans-serif;--y:#f2c21b;--up:inset -1px -1px #2a1e00,inset 1px 1px #fff6c8,inset -2px -2px #a87e00,inset 2px 2px #ffe27a;--down:inset -1px -1px #fff6c8,inset 1px 1px #2a1e00,inset -2px -2px #ffe27a,inset 2px 2px #a87e00;--field:inset -1px -1px #fff6c8,inset 1px 1px #a87e00,inset -2px -2px #ffe27a,inset 2px 2px #2a1e00}
  .pc{width:min(1180px,97vw);aspect-ratio:16/10;max-height:90vh;background:#d8d2bf;border-radius:16px 16px 10px 10px;padding:18px 18px 34px;box-shadow:0 30px 90px #000,inset 0 0 0 2px #b8b2a0,inset 0 -6px 0 #b8b2a0;position:relative;box-sizing:border-box}
  .pc:after{content:'HAPPY';position:absolute;left:50%;bottom:11px;transform:translateX(-50%);font:700 10px/1 Arial,sans-serif;letter-spacing:.3em;color:#8a8470}
  .pc .crk{position:absolute;inset:0;pointer-events:none;z-index:100000}.pc .crk svg{width:100%;height:100%;display:block}
  .pc .scr{position:relative;width:100%;height:100%;overflow:hidden;background:#140a26;font:11px/1.3 var(--f);color:#000;user-select:none;box-shadow:0 0 0 3px #2a2a2a}
  .pc .scr:before{content:'';position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,#0000 0 2px,#0000000c 2px 3px);z-index:99}
  .pc .wall{position:absolute;inset:0 0 28px;background:radial-gradient(120% 90% at 85% 10%,#2c1356 0,#1c0d38 45%,#110820 100%)}
  .pc .wall svg{position:absolute;right:10%;top:18%;width:26%;opacity:.12}.pc .wall svg [stroke]{stroke:#f2c21b}.pc .wall svg circle[fill="#17171a"]{fill:#f2c21b}
  .pc .icons{position:absolute;left:8px;top:8px;display:grid;gap:10px}
  .pc .ic{width:78px;padding:2px;text-align:center;cursor:pointer;color:#fff;background:none;border:0;font:11px/1.2 var(--f);display:block;white-space:normal}
  .pc .ic b{display:block;font-size:30px;line-height:1.15;margin-bottom:3px}
  .pc .ic:focus{outline:none}.pc .ic:focus span,.pc .ic:hover span{background:#f2c21b;color:#17171a;outline:1px dotted #fff6c8}
  .pc .bar{position:absolute;left:0;right:0;bottom:0;height:28px;background:var(--y);box-shadow:inset 0 1px #ffe27a,inset 0 2px #fff6c8;display:flex;align-items:center;gap:3px;padding:2px 3px 0;z-index:50}
  .pc .bar button{height:22px;border:0;border-radius:0;background:var(--y);box-shadow:var(--up);color:#000;font:11px var(--f);padding:0 8px;cursor:pointer;max-width:150px;min-width:110px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left;display:inline-block}
  .pc .bar button.on{box-shadow:var(--down);background:repeating-conic-gradient(var(--y) 0 25%,#fff6c8 0 50%) 0 0/2px 2px;font-weight:700}
  .pc .bar .hb{font-weight:700;min-width:0}
  .pc .bar .tasks{display:flex;gap:3px;min-width:0;overflow:hidden}
  .pc .bar .clk{margin-left:auto;box-shadow:inset -1px -1px #fff6c8,inset 1px 1px #a87e00;padding:4px 10px;font:11px var(--f)}
  .pc .win{position:absolute;background:var(--y);box-shadow:inset -1px -1px #2a1e00,inset 1px 1px #ffe27a,inset -2px -2px #a87e00,inset 2px 2px #fff6c8;padding:3px;display:flex;flex-direction:column;min-width:260px;box-sizing:border-box}
  .pc .win[hidden]{display:none}
  .pc .tb{height:20px;flex:none;display:flex;align-items:center;gap:2px;padding:0 2px 0 4px;background:linear-gradient(90deg,#000080,#1084d0);color:#fff;font:700 11px var(--f);cursor:move}
  .pc .win:not(.front) .tb{background:linear-gradient(90deg,#8a6a10,#c9a440);color:#f3e6b8}
  .pc .tb span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .pc .tb button{width:16px;height:14px;border:0;border-radius:0;background:var(--y);box-shadow:var(--up);color:#000;font:700 9px/1 var(--f);cursor:pointer;padding:0;display:inline-block}
  .pc .tb button:active{box-shadow:var(--down)}.pc .tb .cl{margin-left:2px}
  .pc .bd{flex:1;min-height:0;overflow:auto;position:relative;margin-top:2px}
  .pc button:focus-visible{outline:1px dotted #000;outline-offset:-4px}
  /* the browser */
  .pc .pcnav{display:flex;gap:4px;align-items:center;padding:3px 2px 5px}
  .pc .pcnav .q{flex:1;display:flex;align-items:center;gap:4px}
  .pc .pcnav .q:before{content:'Address';font:11px var(--f);margin-right:2px}
  .pc .pcnav input{flex:1;border:0;outline:0;font:11px var(--f);background:#fff;color:#000;min-width:0;user-select:text;box-shadow:var(--field);padding:4px 5px}
  .pc .pcnav button{border:0;border-radius:0;background:var(--y);box-shadow:var(--up);color:#000;font:11px var(--f);padding:4px 10px;cursor:pointer;display:inline-block}
  .pc .pcnav button:active{box-shadow:var(--down)}
  .pc .pcnav .pcdim{color:#a87e00;text-shadow:1px 1px #fff6c8;cursor:default}
  .pc .pcnav .q>span{display:none}
  .pc .res{padding:10px 16px 16px;background:#fff;box-shadow:var(--field);min-height:calc(100% - 34px);box-sizing:border-box;font:13px/1.35 "Times New Roman",Times,serif}
  .pc .res .n{color:#555;font-size:12px;margin-bottom:8px}
  .pc .res h4{margin:14px 0 6px;font:700 16px "Times New Roman",Times,serif}
  .pc .hit{display:flex;gap:10px;align-items:flex-start;padding:5px 4px;text-decoration:none;color:inherit}
  .pc .hit img{width:64px;height:48px;object-fit:cover;background:#ddd;flex:none;image-rendering:pixelated;border:1px solid #808080}
  .pc .hit .u{color:#008000;font-size:12px}.pc .hit .ht{color:#0000ee;font-size:15px;text-decoration:underline}.pc .hit:visited .ht{color:#551a8b}.pc .hit .d{color:#333;font-size:12px}
  .pc .hit.top{background:#ffffc0;outline:1px dashed #c0c000}
  /* the bin */
  .pc .binbar{display:flex;gap:8px;align-items:center;padding:3px 2px 5px;font:11px var(--f)}
  .pc .binbar button{border:0;border-radius:0;background:var(--y);box-shadow:var(--up);color:#000;font:11px var(--f);padding:4px 10px;cursor:pointer;margin-left:auto;display:inline-block}
  .pc .binbar button:active{box-shadow:var(--down)}
  .pc .pcgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;padding:8px;background:#fff;box-shadow:var(--field);min-height:calc(100% - 34px);box-sizing:border-box;align-content:start}
  .pc .pcgrid button{display:block;white-space:normal;text-align:center;border:0;background:none;padding:3px;cursor:pointer;font:11px/1.2 var(--f);color:#000;word-break:break-all}
  .pc .pcgrid button:hover span,.pc .pcgrid button:focus span{background:#000080;color:#fff}
  .pc .pcgrid img{width:100%;aspect-ratio:1;object-fit:cover;background:#ddd;display:block;margin-bottom:3px;border:1px solid #808080}
  .pc .pclook{position:absolute;inset:0;background:var(--y);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:10px}
  .pc .pclook img{max-width:100%;max-height:calc(100% - 44px);object-fit:contain;box-shadow:var(--field);padding:2px;background:#fff}
  .pc .pclook button,.pc .cmp .send{border:0;border-radius:0;background:var(--y);box-shadow:var(--up);color:#000;font:11px var(--f);padding:5px 16px;cursor:pointer;min-width:75px;display:inline-block}
  .pc .pclook button:active,.pc .cmp .send:active{box-shadow:var(--down)}
  /* the mail */
  .pc .mail{display:grid;grid-template-columns:110px 220px 1fr;gap:3px;height:100%}
  .pc .mail .fold{background:var(--y);padding:2px;display:grid;align-content:start;gap:3px}
  .pc .mail .fold button{display:block;text-align:left;border:0;border-radius:0;background:var(--y);box-shadow:var(--up);font:11px var(--f);padding:5px 8px;cursor:pointer;color:#000}
  .pc .mail .fold button.on{box-shadow:var(--down);font-weight:700}.pc .mail .fold .new{font-weight:700;margin-bottom:4px;text-align:center}
  .pc .mail .list{overflow:auto;background:#fff;box-shadow:var(--field);padding:2px}
  .pc .mail .it{display:block;white-space:normal;width:100%;text-align:left;border:0;border-radius:0;background:none;padding:4px 6px;cursor:pointer;font:11px/1.3 var(--f);color:#000;border-bottom:1px dotted #e6dcb4}
  .pc .mail .it.on{background:#000080;color:#fff}.pc .mail .it.on i{color:#ddd}
  .pc .mail .it b{display:flex;justify-content:space-between;gap:6px;text-align:left;font-weight:400}.pc .mail .it.unread b{font-weight:700}.pc .mail .it .dot{display:none}
  .pc .mail .it i{display:block;font-style:normal;color:#555;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .pc .mail .read{overflow:auto;padding:10px 14px;white-space:pre-wrap;user-select:text;background:#fff;box-shadow:var(--field);font:13px/1.4 "Courier New",Courier,monospace}
  .pc .mail .read h3{margin:0 0 2px;font:700 14px var(--f);white-space:normal}.pc .mail .read .who{color:#444;font:11px var(--f);margin-bottom:10px;white-space:normal;border-bottom:1px solid #e6dcb4;padding-bottom:6px}
  .pc .mail .read .att{display:flex;gap:6px;margin-top:12px}.pc .mail .read .att img{width:96px;border:1px solid #808080}
  .pc .cmp{display:grid;gap:6px;padding:8px 10px;font:11px var(--f)}
  .pc .cmp label{display:grid;grid-template-columns:60px 1fr;align-items:center;gap:6px;font:11px var(--f)}
  .pc .cmp input,.pc .cmp textarea{font:12px var(--f);border:0;border-radius:0;box-shadow:var(--field);padding:5px 6px;background:#fff;color:#000;user-select:text;min-width:0}
  .pc .cmp textarea{min-height:110px;resize:vertical;font:13px "Courier New",Courier,monospace}
  .pc .cmp .atts{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}
  .pc .cmp .atts label{display:block;position:relative;cursor:pointer}
  .pc .cmp .atts img{width:88px;display:block;border:1px solid #808080;outline:2px solid transparent}
  .pc .cmp .atts input{position:absolute;left:3px;top:3px;box-shadow:none}
  .pc .cmp .atts input:checked+img{outline-color:#000080}
  .pc .cmp .pcrow{display:flex;gap:10px;align-items:center}
  .pc .cmp .send{font-weight:700}
  .pc .cmp small{color:#444}
  .pc .muddy{width:100%;height:100%;border:0;display:block;background:#120a06}
  @media (max-width:760px){ .pc .mail{grid-template-columns:1fr} .pc .mail .fold{display:flex;flex-wrap:wrap} .pc .mail .list{max-height:30%} }
  `;
  document.head.append(css);
  const getJSON = u => fetch(u).then(r => r.ok ? r.json() : Promise.reject(r.status));
  const sized = (src, w) => src && /squarespace-cdn/.test(src) ? src.split('?')[0] + '?format=' + w + 'w' : src;
  const load = (k, d) => { try{ const v = JSON.parse(localStorage.getItem('upbyere-' + k)); return v === null ? d : v; }catch(e){ return d; } };
  const keep = (k, v) => { try{ localStorage.setItem('upbyere-' + k, JSON.stringify(v)); }catch(e){} };
  let projects = null, pinboard = null;
  const SMILE = `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="#17171a" stroke-width="8"/><path d="M28 58 Q50 80 72 58" fill="none" stroke="#17171a" stroke-width="9" stroke-linecap="round"/><circle cx="66" cy="40" r="5" fill="#17171a"/></svg>`;

  // a smashed screen (physics.js cracked the monitor): cracks over everything, the same ones each time for that monitor
  function cracks(seed){
    let r = seed * 9301 + 49297; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    const cx = 300 + rnd() * 400, cy = 180 + rnd() * 260, lines = [];
    const go = (x, y, a, len, w) => { if(len < 14 || w < .35) return; const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; lines.push(`<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke-width="${w.toFixed(2)}"/>`); go(x2, y2, a + (rnd() - .5) * .8, len * .78, w * .82); if(rnd() < .4) go(x2, y2, a + (rnd() < .5 ? .9 : -.9), len * .5, w * .6); };
    for(let i = 0; i < 11; i++) go(cx, cy, i / 11 * Math.PI * 2 + rnd() * .4, 60 + rnd() * 70, 2.6);
    const rings = [28, 56].map(rr => `<circle cx="${cx}" cy="${cy}" r="${rr + rnd() * 10}" fill="none" stroke-width="1" stroke-dasharray="${14 + rnd() * 20} ${8 + rnd() * 14}"/>`).join('');
    return `<div class="crk"><svg viewBox="0 0 1000 625" preserveAspectRatio="none"><g stroke="#000" stroke-opacity=".55" transform="translate(1.5 1.5)">${lines.join('')}${rings}</g><g stroke="#fff" stroke-opacity=".9" stroke-linecap="round">${lines.join('')}${rings}</g><circle cx="${cx}" cy="${cy}" r="9" fill="#fff" fill-opacity=".85"/><rect x="${(rnd() * 900).toFixed(0)}" y="0" width="3" height="625" fill="#ff2bd0" fill-opacity=".5"/></svg></div>`;
  }
  function open(broken){
    openOv(`<div class="pc"><div class="scr"><div class="wall">${SMILE}</div>
      <div class="icons">
        <button class="ic" data-app="web"><b>🌐</b><span>Happy Browser</span></button>
        <button class="ic" data-app="mail"><b>📨</b><span>HappyMail</span></button>
        <button class="ic" data-app="muddy"><b>🐶</b><span>Muddy on the Loose!</span></button>
        <button class="ic" data-app="bin"><b>🗑️</b><span>Recycle Bin</span></button>
      </div>
      <div class="bar"><button class="hb" type="button">☺ Happy</button><span class="tasks"></span><span class="clk"></span></div>
    </div></div>`, () => {}); // (keys stay in the computer: E, typing, all of it; Esc still leaves)
    const root = ov(), scr = root.querySelector('.scr'), tasks = root.querySelector('.tasks'), clk = root.querySelector('.clk');
    if(broken) scr.insertAdjacentHTML('beforeend', cracks(broken));
    const tick = () => { if(!root.contains(clk)) return clearInterval(ti); const d = new Date(); clk.textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
    const ti = setInterval(tick, 10000); tick();
    const wins = {};
    let z = 10;
    const front = w => { for(const o of Object.values(wins)) o.el.classList.remove('front'); w.el.classList.add('front'); w.el.style.zIndex = ++z; renderTasks(); };
    function renderTasks(){
      tasks.innerHTML = ''; for(const [k, w] of Object.entries(wins)){ const b = document.createElement('button'); b.type = 'button'; b.textContent = w.title; b.classList.toggle('on', !w.el.hidden && w.el.classList.contains('front'));
        b.onclick = () => { if(w.el.hidden){ w.el.hidden = false; front(w); } else if(w.el.classList.contains('front')){ w.el.hidden = true; renderTasks(); } else front(w); }; tasks.append(b); }
    }
    function win(key, title, html, { x = .08, y = .05, w = .78, h = .8 } = {}){
      if(wins[key]){ const o = wins[key]; o.el.hidden = false; front(o); return o; }
      const el = document.createElement('div'); el.className = 'win';
      el.style.left = (x * 100) + '%'; el.style.top = (y * 100) + '%'; el.style.width = (w * 100) + '%'; el.style.height = `calc(${h * 100}% - 34px)`;
      el.innerHTML = `<div class="tb"><span>${esc(title)}</span><button class="mn" type="button" title="Minimise">_</button><button class="cl" type="button" title="Close">✕</button></div><div class="bd">${html}</div>`;
      scr.append(el); const o = { el, title, body: el.querySelector('.bd') }; wins[key] = o;
      el.addEventListener('pointerdown', () => front(o));
      el.querySelector('.mn').onclick = e => { e.stopPropagation(); el.hidden = true; renderTasks(); };
      el.querySelector('.cl').onclick = e => { e.stopPropagation(); el.remove(); delete wins[key]; renderTasks(); if(o.onClose) o.onClose(); };
      // drag it about by its title bar
      const tb = el.querySelector('.tb'); let d = null;
      tb.addEventListener('pointerdown', e => { if(e.target.closest('button')) return; const r = el.getBoundingClientRect(), s = scr.getBoundingClientRect(); d = { dx: e.clientX - r.left, dy: e.clientY - r.top, s }; tb.setPointerCapture(e.pointerId); });
      tb.addEventListener('pointermove', e => { if(!d) return; const s = d.s; el.style.left = Math.max(-el.offsetWidth + 80, Math.min(s.width - 80, e.clientX - s.left - d.dx)) + 'px'; el.style.top = Math.max(0, Math.min(s.height - 64, e.clientY - s.top - d.dy)) + 'px'; });
      tb.addEventListener('pointerup', () => { d = null; });
      front(o); return o;
    }
    const apps = { web: browser, mail, muddy, bin };
    for(const b of root.querySelectorAll('.ic')){ b.ondblclick = () => apps[b.dataset.app](); b.onclick = e => { b.focus(); if(e.pointerType === 'touch' || matchMedia('(pointer:coarse)').matches) apps[b.dataset.app](); }; b.onkeydown = e => { if(e.key === 'Enter'){ e.preventDefault(); apps[b.dataset.app](); } }; } // (double-click, like the real thing)
    root.querySelector('.hb').onclick = () => { for(const w of Object.values(wins)) w.el.hidden = true; renderTasks(); }; // (back to the desktop)

    /* ---------- the browser: a search for us, About Us first, then the work ---------- */
    function browser(){
      const w = win('web', 'Happy Browser', `<div class="pcnav"><button class="pcdim" type="button" disabled>◀</button><button class="pcdim" type="button" disabled>▶</button>
        <form class="q"><span>🔍</span><input name="q" value="Happy Ending Agency" autocomplete="off" spellcheck="false"><button type="submit">Search</button></form></div><div class="res"></div>`, { x: .06, y: .04, w: .8, h: .9 });
      const res = w.body.querySelector('.res'), form = w.body.querySelector('form');
      const results = async q => {
        if(!/happy|ending|agency|hea\b/i.test(q)){ res.innerHTML = `<div class="n">No results for <b>${esc(q)}</b>.</div><p>Did you mean: <a href="#" class="dym"><b>Happy Ending Agency</b></a>?</p>`; res.querySelector('.dym').onclick = e => { e.preventDefault(); form.q.value = 'Happy Ending Agency'; results(form.q.value); }; return; }
        res.innerHTML = `<div class="n">Searching…</div>`;
        if(!projects){ try{ const j = await getJSON('website?list=projects'); projects = Array.isArray(j.projects) ? j.projects.filter(p => p && p.slug) : []; }catch(e){ projects = []; } }
        const hit = (href, title, desc, img, top) => `<a class="hit${top ? ' top' : ''}" href="${href}" target="_blank" rel="noopener">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : ''}<div><div class="u">${esc(href.replace(/^https?:\/\/(www\.)?/, ''))}</div><div class="ht">${esc(title)}</div>${desc ? `<div class="d">${esc(desc)}</div>` : ''}</div></a>`;
        res.innerHTML = `<div class="n">About ${(projects.length + 1).toLocaleString()} results (0.00${Math.floor(Math.random() * 9) + 1} seconds)</div>
          ${hit(SITE + '/why', 'About Us | Happy Ending Agency', 'Who we are, why we do it and how. A creative agency in London, Bristol and Cornwall.', '', true)}
          <h4>Projects</h4>
          ${projects.length ? projects.map(p => hit(`${SITE}/${p.slug}`, p.title || p.slug, Array.isArray(p.tags) ? p.tags.join(' · ') : String(p.tags || ''), sized(p.thumb, 300))).join('') : hit(SITE + '/projects', 'Projects | Happy Ending Agency', 'All of our work.', '')}`;
      };
      form.onsubmit = e => { e.preventDefault(); results(form.q.value.trim()); };
      results(form.q.value);
    }

    /* ---------- the recycle bin: the Pinboard ---------- */
    async function bin(){
      const w = win('bin', 'Recycle Bin', `<div class="binbar"><span class="cnt">Looking…</span><button type="button" class="pcempty">Empty Recycle Bin</button></div><div class="pcgrid"></div>`, { x: .14, y: .08, w: .72, h: .84 });
      const grid = w.body.querySelector('.pcgrid'), cnt = w.body.querySelector('.cnt');
      w.body.querySelector('.pcempty').onclick = () => say("Nah. We never throw anything away.", 2400);
      if(!pinboard){ try{ const pg = await getJSON('website?page=pinboard'); pinboard = (pg.items || []).filter(i => i.t === 'img' && i.src); }catch(e){ pinboard = []; } }
      const NAMES = ['route_B_FINAL', 'idea_v7_nope', 'client_said_no', 'final_final_2', 'logo_draft_3', 'too_weird', 'maybe_next_time', 'experiment_04', 'not_this_one', 'killed_at_pitch', 'version_12', 'ross_liked_it'];
      cnt.textContent = pinboard.length ? `${pinboard.length} items · ideas, experiments, routes that never made it` : "The bin's empty. (Couldn't reach the website.)";
      grid.innerHTML = pinboard.map((p, i) => { const ext = /\.gif$/i.test(p.src) ? 'gif' : /\.png$/i.test(p.src) ? 'png' : 'jpg'; return `<button type="button" data-i="${i}"><img src="${esc(sized(p.src, 300))}" alt="" loading="lazy"><span>${NAMES[i % NAMES.length]}${i >= NAMES.length ? '_' + Math.floor(i / NAMES.length + 1) : ''}.${ext}</span></button>`; }).join('');
      grid.querySelectorAll('button').forEach(b => b.onclick = () => { const p = pinboard[+b.dataset.i], lk = document.createElement('div'); lk.className = 'pclook';
        lk.innerHTML = `<img src="${esc(sized(p.src, 1000))}" alt=""><div class="pcrow"><button type="button" class="rs">Restore</button> <button type="button" class="bk">Back</button></div>`;
        lk.querySelector('.bk').onclick = () => lk.remove(); lk.querySelector('.rs').onclick = () => { say('Restored! (It was always going to come back.)', 2200); lk.remove(); }; w.body.append(lk); });
    }

    /* ---------- the mail ---------- */
    function mail(){
      const read = new Set(load('pcread', []));
      const w = win('mail', 'HappyMail', `<div class="mail"><div class="fold"><button class="new" type="button">✎ New message</button><button type="button" data-f="in" class="on">Inbox</button><button type="button" data-f="sent">Sent</button></div><div class="list"></div><div class="read"></div></div>`, { x: .05, y: .03, w: .88, h: .92 });
      const list = w.body.querySelector('.list'), pane = w.body.querySelector('.read');
      let folder = 'in';
      const items = () => folder === 'in' ? MAIL.map((m, i) => ({ ...m, id: 'm' + i })) : load('pcsent', []).slice().reverse().map((m, i) => ({ ...m, id: 's' + i }));
      function show(m){
        if(!m){ pane.innerHTML = `<p style="color:#888">${folder === 'in' ? 'Pick an email.' : "Nothing sent yet."}</p>`; return; }
        if(folder === 'in'){ read.add(m.id); keep('pcread', [...read]); }
        pane.innerHTML = `<h3>${esc(m.subject || '(no subject)')}</h3><div class="who">${folder === 'in' ? 'From' : 'To'}: <b>${esc(folder === 'in' ? m.from : m.to)}</b> · ${esc(m.at)}</div>${esc(m.body)}${m.att && m.att.length ? `<div class="att">${m.att.map(s => `<img src="${s}" alt="">`).join('')}</div>` : ''}`;
        renderList(m.id);
      }
      function renderList(on){
        const its = items();
        list.innerHTML = its.length ? its.map(m => `<button type="button" class="it${m.id === on ? ' on' : ''}${folder === 'in' && !read.has(m.id) ? ' unread' : ''}" data-id="${m.id}"><b><span>${folder === 'in' && !read.has(m.id) ? '<span class="dot">● </span>' : ''}${esc(folder === 'in' ? m.from : m.to)}</span><span>${esc(m.at)}</span></b>${esc(m.subject)}<i>${esc(m.body.split('\n').find(l => l.trim()) || '')}</i></button>`).join('') : '';
        list.querySelectorAll('.it').forEach(b => b.onclick = () => show(its.find(m => m.id === b.dataset.id)));
        const unread = MAIL.filter((m, i) => !read.has('m' + i)).length; w.body.querySelector('[data-f="in"]').textContent = unread ? `Inbox (${unread})` : 'Inbox';
      }
      w.body.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { folder = b.dataset.f; w.body.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('on', x === b)); renderList(); show(null); });
      w.body.querySelector('.new').onclick = compose;
      renderList(); show(null);
    }
    function compose(){
      const copies = [...load('copylog', []).map(c => c.src), ...load('copies', [])].filter((s, i, a) => s && a.indexOf(s) === i).slice(-10).reverse();
      const me = load('pcfrom', '');
      const w = win('compose', 'New message', `<form class="cmp">
        <label>From <input name="from" type="email" placeholder="your@email.com" value="${esc(me)}" autocomplete="email"></label>
        <label>To <input name="to" type="text" placeholder="who@wherever.com (commas for more)" required autocomplete="off"></label>
        <label>Subject <input name="subject" type="text" placeholder="Subject"></label>
        <textarea name="body" placeholder="Write something nice."></textarea>
        <div><b style="font-size:12px">Attach a photocopy</b> <small>${copies.length ? '(the ones you\'ve made on the copiers)' : '(make some on the photocopiers first)'}</small>
          <div class="atts">${copies.map((s, i) => `<label><input type="checkbox" value="${i}"><img src="${s}" alt="Photocopy ${i + 1}"></label>`).join('')}</div></div>
        <div class="pcrow"><button class="send" type="submit">Send ➤</button><small>Opens your own email app to send it (from your account), with the copies attached where your browser can.</small></div>
      </form>`, { x: .18, y: .06, w: .64, h: .88 });
      const f = w.body.querySelector('form');
      f.onsubmit = async e => {
        e.preventDefault();
        const to = f.to.value.split(/[,;\s]+/).filter(Boolean), subject = f.subject.value.trim(), body = f.body.value, from = f.from.value.trim();
        if(!to.length || !to.every(a => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a))) return say("Check who it's to: that doesn't look like an email address.", 2600);
        if(from) keep('pcfrom', from);
        const picked = [...f.querySelectorAll('.atts input:checked')].map(c => copies[+c.value]);
        const files = await Promise.all(picked.map(async (s, i) => { const b = await (await fetch(s)).blob(); return new File([b], `photocopy-${i + 1}.jpg`, { type: 'image/jpeg' }); }));
        let how = 'mail';
        if(files.length && navigator.canShare && navigator.canShare({ files })){
          try{ await navigator.share({ files, title: subject, text: `To: ${to.join(', ')}\n\n${body}` }); how = 'share'; }
          catch(err){ if(err && err.name === 'AbortError') return; how = 'mail'; }
        }
        if(how === 'mail'){
          for(const fl of files){ const a = document.createElement('a'); a.href = URL.createObjectURL(fl); a.download = fl.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
          const a = document.createElement('a'); a.href = `mailto:${to.map(encodeURIComponent).join(',')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`; a.click();
        }
        const sent = load('pcsent', []); sent.push({ to: to.join(', '), subject, body, at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), att: picked.slice(0, 3) }); keep('pcsent', sent.slice(-10));
        say(how === 'share' ? 'Off it goes: pick your email app.' : files.length ? 'Your email app has it: the copies are downloaded, attach them and send.' : 'Your email app has it: press send there.', 3600);
        w.el.querySelector('.cl').click();
      };
    }

    /* ---------- Muddy ---------- */
    function muddy(){
      const w = win('muddy', 'Muddy on the Loose!', `<iframe class="muddy" src="muddy.html" title="Muddy on the Loose!" allow="autoplay"></iframe>`, { x: .12, y: .03, w: .7, h: .94 });
      const fr = w.body.querySelector('iframe'); fr.addEventListener('load', () => { try{ fr.contentWindow.focus(); }catch(e){} });
      w.el.addEventListener('pointerdown', () => { try{ fr.contentWindow.focus(); }catch(e){} });
    }

    browser(); // (it's open on the search when you sit down)
  }
  return { open };
}
