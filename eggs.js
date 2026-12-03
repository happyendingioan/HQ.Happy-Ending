/*
  The Happy Rooms: little things to find and play with round the office (lobby.js sets them up, once office.js has
  loaded its furniture). Each one is clicked (or tapped), or used with E when you're near it and facing it.

    the guest book     on the reception counter: drop off your portfolio (an email to hello@: "Portfolio Drop-off - name")
    the desk phone     rings now and then: pick it up for a voicemail (read aloud, with subtitles)
    the vending machine  pay with a business card: a snack, a badge, or a spare life for Muddy on the arcade
    the mugs           every mug on the desks has a slogan: read them all
    the flickering tube  give it a whack and it stops; whack it again and the lights go out
    the sticky notes   five of them, hidden: find them all and the Employee of the Month frame turns to real gold
    the shredder       feed it a business card: confetti
    lost property      a crate behind the reception desk: things to throw about, hats and costumes for meetings, and keys
    the computers      on the desks: a browser on our website, email, Muddy, the recycle bin (pc.js)
    the secret door    in the pillar by the sofa: bring the keys and it opens, into the security room
    the decks          turntables and a mixer on a Kallax full of records, against the pillar in the breakout area:
                       DJ right there, every knob and fader working (dj.js makes the sound)
    the photocopiers   copy yourself, the old way: the light bar sweeps up the glass and you move as it goes (copier.js)

  Points, badges and finds are kept in this browser (localStorage).
*/
export const HELLO = 'hello@happyendingagency.co.uk';
const TOP = .757, BENCH_A = 7.62; // (a desk top; the first row of the bank of desks: office.js)

export function makeEggs(E){
  const { THREE, office, player, hallEl, touchFirst, thing, openOv, closeOv, esc, pickOne, say } = E;
  const root = new THREE.Group(); root.name = 'eggs'; office.root.add(root);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };
  const std = (color, rough = .6, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
  const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const group = (x, y, z, ry = 0, parent = root) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; };
  const load = (k, d) => { try{ const v = JSON.parse(localStorage.getItem('upbyere-' + k)); return v === null ? d : v; }catch(e){ return d; } };
  const keep = (k, v) => { try{ localStorage.setItem('upbyere-' + k, JSON.stringify(v)); }catch(e){} };
  const dist = p => Math.hypot(p.x - player.x, p.z - player.z);
  const wp = new THREE.Vector3();
  const hide = new THREE.MeshBasicMaterial({ visible: false });

  /* ---------- sound ---------- */
  const audio = () => { const S = window.SFX; return E.soundOn() && S && S.ctx ? S.ctx() : null; };
  function tone(f, at, dur, { type = 'sine', vol = .05, f2 = null, dest = null } = {}){
    const a = audio(); if(!a) return null; const t0 = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); if(f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .01); g.gain.setValueAtTime(vol, t0 + dur - .03); g.gain.linearRampToValueAtTime(0, t0 + dur);
    o.connect(g).connect(dest || a.destination); o.start(t0); o.stop(t0 + dur + .02); return o;
  }
  function hiss(at, dur, { vol = .05, freq = 1500, q = 1, dest = null } = {}){
    const a = audio(); if(!a) return; const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for(let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n * .3);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
    s.connect(f).connect(g).connect(dest || a.destination); s.start(a.currentTime + at);
  }

  /* ---------- email, by FormSubmit (the first one ever sent to an address asks that inbox to OK the form, with an
     "Activate Form" email; until someone clicks that, it says no; after that they all go straight through) ---------- */
  async function sendMail(fields){
    const r = await fetch('https://formsubmit.co/ajax/' + HELLO, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ _template: 'box', _captcha: 'false', ...fields }) });
    const j = await r.json().catch(() => ({}));
    if(!r.ok || String(j.success) === 'false'){ console.warn('FormSubmit:', r.status, j); throw new Error(j.message || 'busy'); }
  }
  const css = document.createElement('style');
  css.textContent = `
  .egg{width:min(560px,92vw);max-height:86vh;overflow:auto;background:#f6f4ee;color:#17171a;padding:28px 30px 24px;box-shadow:0 30px 80px #000;font-family:"Bricolage Grotesque",system-ui,sans-serif;box-sizing:border-box}
  .egg h2{font-family:Anton,Impact,sans-serif;font-weight:400;text-transform:uppercase;font-size:clamp(26px,4.6vw,38px);line-height:.95;margin:0 0 10px}
  .egg p{margin:0 0 10px;font-size:15px;line-height:1.45}
  .egg .small{font-size:12.5px;opacity:.75;line-height:1.45}
  .egg label{display:block;font-size:12px;text-transform:uppercase;letter-spacing:.06em;margin:12px 0 4px;font-weight:700}
  .egg input,.egg textarea{width:100%;box-sizing:border-box;font:16px "Bricolage Grotesque",system-ui,sans-serif;background:#fff;border:1.5px solid #17171a;border-radius:6px;padding:8px 10px;color:#17171a;outline:none}
  .egg textarea{min-height:100px;resize:vertical}
  .egg input:focus,.egg textarea:focus{box-shadow:0 0 0 3px #f2c21b}
  .egg .row{display:flex;gap:12px;align-items:center;margin-top:16px;flex-wrap:wrap}
  .egg button.go{background:#17171a;color:#f2c21b;border:0;border-radius:99px;font:700 15px/1 inherit;padding:13px 20px;cursor:pointer}
  .egg button.go:disabled{opacity:.5;cursor:wait}
  .egg .st{font-size:13px}.egg .st.bad{color:#b3122b}.egg .st a{color:inherit}
  .egg.book{background:#fbf7ea;background-image:linear-gradient(90deg,rgba(0,0,0,.06),transparent 18px),repeating-linear-gradient(0deg,transparent 0 29px,rgba(60,90,160,.13) 29px 30px);border-left:10px solid #7a1f1f}
  .egg.book h2{font-family:"Comic Sans MS","Marker Felt",cursive;text-transform:none;font-size:30px}
  .egg.lost{background:#c9a26a;color:#2a1a0a;border:3px solid #8a6a3a;width:min(760px,94vw)}
  .egg.lost .tags{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;margin-top:12px}
  .egg.lost .tag{background:#f3ead6;padding:12px 12px 12px 26px;position:relative;box-shadow:0 3px 8px #0003;transform:rotate(var(--r));font-size:13px;line-height:1.35}
  .egg.lost .tag:before{content:'';position:absolute;left:8px;top:14px;width:8px;height:8px;border-radius:50%;background:#c9a26a;box-shadow:inset 0 0 0 2px #8a6a3a}
  .egg.lost .tag b{display:block;font-size:22px;margin-bottom:4px}
  .egg.note{width:min(360px,86vw);background:#ffe86a;transform:rotate(-2deg);font:22px/1.35 "Comic Sans MS","Marker Felt",cursive;padding:34px 30px;box-shadow:0 18px 40px #0008}
  .egg.note small{display:block;font-size:13px;margin-top:14px;opacity:.65;font-family:"Bricolage Grotesque",system-ui,sans-serif}
  .vm{position:absolute;left:50%;bottom:110px;transform:translateX(-50%);max-width:min(640px,90vw);background:rgba(10,10,12,.88);color:#fff;padding:12px 18px;border-radius:12px;font:600 16px/1.4 "Bricolage Grotesque",system-ui,sans-serif;z-index:25;pointer-events:none;box-shadow:0 8px 24px #0006}
  .vm i{display:block;font-style:normal;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#f2c21b;margin-bottom:4px}
  `;
  document.head.append(css);
  function form(cls, html, onsend){ // a little form in the overlay: E doesn't close it (you're typing)
    openOv(`<form class="egg ${cls}" novalidate>${html}<div class="row"><button class="go" type="submit">Send</button><span class="st" role="status"></span></div></form>`, () => {});
    const f = E.ov().querySelector('form'), btn = f.querySelector('.go'), st = f.querySelector('.st');
    setTimeout(() => { const i = f.querySelector('input,textarea'); if(i) i.focus(); }, 50);
    f.onsubmit = async e => {
      e.preventDefault(); st.className = 'st';
      const v = k => (f.querySelector('#' + k) || {}).value?.trim() || '';
      const bad = await onsend.check(v); if(bad){ st.className = 'st bad'; st.textContent = bad; return; }
      btn.disabled = true; st.textContent = 'Sending…';
      try{ await onsend.send(v); closeOv(); onsend.done && onsend.done(v); }
      catch(err){ btn.disabled = false; st.className = 'st bad'; st.innerHTML = /activat/i.test(err.message) ? `Nearly there: our inbox has to switch this form on first. Try again soon, or <a href="mailto:${HELLO}">email us</a>.` : `Couldn't send just now. Try again, or <a href="mailto:${HELLO}">email us</a>.`; }
    };
    if(cls === 'book') btn.textContent = 'Drop it off ✎';
  }
  const emailOk = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

  /* ---------- the guest book, open on the reception counter ---------- */
  const signed = load('guestbook', []);
  const bookTex = paint(512, 256, () => {}), bookC = bookTex.image.getContext('2d');
  function drawBook(){
    const c = bookC, w = 512, h = 256; c.fillStyle = '#fbf7ea'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(60,90,160,.25)'; c.lineWidth = 1; for(let y = 40; y < h; y += 18){ c.beginPath(); c.moveTo(12, y); c.lineTo(w / 2 - 12, y); c.moveTo(w / 2 + 12, y); c.lineTo(w - 12, y); c.stroke(); }
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(w / 2 - 3, 0, 6, h);
    c.fillStyle = '#7a1f1f'; c.font = '700 22px "Comic Sans MS", cursive'; c.textAlign = 'center'; c.fillText('Guest Book', w / 4, 28); c.fillText('Portfolios', w * .75, 28);
    c.textAlign = 'left'; c.font = '15px "Comic Sans MS", cursive'; c.fillStyle = '#1d2a6a';
    const names = ['Ross ✶', 'Muddy (woof)', 'A. Client', 'The plant man', ...signed.slice(-6)];
    names.slice(0, 11).forEach((n, i) => c.fillText(n, 18 + (i > 5 ? 0 : 0), 56 + (i % 11) * 18));
    c.font = '15px "Comic Sans MS", cursive'; ['Leave yours here ✎', '', 'Brand · Illustration', 'Craft · Motion · 3D', 'Interactive · Words', 'Your own things!'].forEach((l, i) => c.fillText(l, w / 2 + 22, 56 + i * 18));
    bookTex.needsUpdate = true;
  }
  drawBook();
  const C = office.counter, book = group(.7, C.top, C.z0 + .14, Math.PI + .15);
  add(new THREE.BoxGeometry(.52, .02, .34), std('#7a1f1f', .6), 0, .01, 0, 0, 0, 0, book);                  // the cover
  for(const s of [-1, 1]){ const pg = new THREE.PlaneGeometry(.25, .32); const uv = pg.attributes.uv; for(let i = 0; i < uv.count; i++) uv.setX(i, s < 0 ? uv.getX(i) * .5 : .5 + uv.getX(i) * .5); add(pg, std('#fbf7ea', .9, { map: bookTex }), s * .127, .028, 0, -Math.PI / 2, 0, s * .06, book); }
  add(new THREE.CylinderGeometry(.006, .006, .15, 6), std('#17171a', .4), .1, .035, .12, 0, 0, Math.PI / 2 - .4, book); // a pen
  thing('guestbook', book, 'to sign the guest book', () => form('book', `
      <h2>Portfolio drop-off</h2>
      <p>We're trying to grow our little black book of great design talent, so if you think you have great skills we can use, send us a message and a link to your portfolio and/or website.</p>
      <p class="small">Things we're interested in: Brand, Illustration, Craft, Motion Design, 3D, Interactive &amp; Generative Design, Copywriting and self-initiated projects - we just like making things and love to see other people make things too ;)</p>
      <label for="gbName">Your name</label><input id="gbName" autocomplete="name" required>
      <label for="gbEmail">Your email</label><input id="gbEmail" type="email" autocomplete="email" required placeholder="you@example.com">
      <label for="gbLink">Portfolio and/or website</label><input id="gbLink" type="url" inputmode="url" placeholder="https://">
      <label for="gbMsg">Your message</label><textarea id="gbMsg" placeholder="Hello! Here's what I do…"></textarea>`, {
      check: v => !v('gbName') ? 'What should we call you?' : !emailOk(v('gbEmail')) ? 'We need your email, so we can write back.' : (!v('gbLink') && v('gbMsg').length < 3) ? 'Add a link to your work, or a message.' : '',
      send: v => sendMail({ _subject: 'Portfolio Drop-off - ' + v('gbName'), name: v('gbName'), email: v('gbEmail'), _replyto: v('gbEmail'), portfolio: v('gbLink') || '(none given)', message: v('gbMsg') || '(no message)' }),
      done: v => { signed.push(v('gbName').slice(0, 22)); keep('guestbook', signed.slice(-20)); drawBook(); say(`Thanks, ${v('gbName').split(' ')[0]}! It's in the book. We'll be in touch.`, 3600); tone(880, 0, .1, { vol: .04 }); tone(1320, .1, .14, { vol: .04 }); },
    }), { r: 2.4 });

  /* ---------- the desk phone: it rings now and then. Pick it up for a voicemail ---------- */
  const VOICEMAILS = [
    ['A client', "Hi, it's the client. We love it. We just need the logo bigger. And smaller. At the same time. Thanks!"],
    ['Ross', "Ross here. If anyone's seen my lanyard, I've checked lost property. Twice. Call me back."],
    ['The vet', "Hello, this is the vet calling about Muddy. He's fine. He just ate another sock. Please stop leaving socks out."],
    ['A recruiter', "Hi! Quick one: are you looking for a creative agency? Oh. You are one. Sorry. Bye."],
    ['A client', "Hello, it's about the brief. Can it be edgy, but safe? Bold, but quiet? Thanks, speak soon."],
    ['Ross', "Ross again. The kettle's making a noise. Not a good noise. Can someone have a look? Thanks."],
    ['Mum', "Hello love, it's Mum. Just calling to say I saw your website. Lovely colours. Are you eating properly?"],
    ['The landlord', "Hi, the landlord here. About the tunnel behind the little door. We don't have a tunnel. Do we? Call me."],
    ['A client', "Hi, the client again. Can we see it in a few more colours? Maybe all of them? Cheers."],
    ['Someone', "Hello? Is this the Happy Rooms? I think I'm lost. There's a lot of yellow. And carpet. Hello?"],
  ];
  const phone = group(16.6, TOP, BENCH_A + .12, -.35);
  { const beige = std('#e4ddc8', .5), dark = std('#2a2a2e', .5);
    add(new THREE.BoxGeometry(.2, .06, .2), beige, 0, .03, 0, 0, 0, 0, phone);
    add(new THREE.BoxGeometry(.13, .012, .08), dark, 0, .066, .04, -.25, 0, 0, phone);                // the keypad
    for(let i = 0; i < 3; i++) for(let j = 0; j < 4; j++) add(new THREE.BoxGeometry(.022, .008, .014), std('#f2efe6', .5), -.032 + i * .032, .074, .015 + j * .018, -.25, 0, 0, phone);
  }
  const handset = group(0, .075, -.045, 0, phone);
  add(new THREE.BoxGeometry(.2, .03, .05), std('#e4ddc8', .5), 0, 0, 0, 0, 0, 0, handset);
  for(const s of [-1, 1]) add(new THREE.BoxGeometry(.05, .03, .06), std('#e4ddc8', .5), s * .085, -.012, 0, 0, 0, 0, handset);
  let ringT = 40 + Math.random() * 30, ringing = 0, ringBeat = 0, vmBox = null;
  function ringSound(){ // the old double ring
    const a = audio(); if(!a) return; const g = a.createGain(); g.gain.value = Math.max(0, 1 - dist(phone.getWorldPosition(wp)) / 16); g.connect(a.destination);
    for(const at of [0, .6]){ tone(400, at, .4, { vol: .05, dest: g }); tone(450, at, .4, { vol: .05, dest: g }); }
  }
  function answer(){
    if(!ringing){ tone(350, 0, 1.6, { vol: .03 }); tone(440, 0, 1.6, { vol: .03 }); say('Just the dial tone. No new messages.', 2200); return; }
    ringing = 0; handset.position.y = .2; handset.rotation.z = .4;
    const [who, msg] = pickOne(VOICEMAILS); tone(1000, 0, .25, { vol: .04 });
    if(vmBox) vmBox.remove(); vmBox = document.createElement('div'); vmBox.className = 'vm'; vmBox.innerHTML = `<i>📞 Voicemail · ${esc(who)}</i>${esc(msg)}`; hallEl.append(vmBox);
    const end = () => { if(vmBox){ vmBox.remove(); vmBox = null; } handset.position.y = .075; handset.rotation.z = 0; };
    try{
      if(E.soundOn() && window.speechSynthesis){
        const u = new SpeechSynthesisUtterance(msg), vs = speechSynthesis.getVoices().filter(v => /^en(-|_)GB/i.test(v.lang)); if(vs.length) u.voice = pickOne(vs);
        u.rate = 1.04; u.pitch = .8 + Math.random() * .5; u.onend = () => setTimeout(end, 600); speechSynthesis.cancel(); speechSynthesis.speak(u);
        setTimeout(end, 14000); return;
      }
    }catch(e){}
    setTimeout(end, 2500 + msg.length * 55);
  }
  thing('phone', phone, t => ringing ? (t ? 'Tap to answer the phone' : 'Press E to answer the phone') : (t ? 'Tap to pick up the phone' : 'Press E to pick up the phone'), answer, { r: 1.8 });

  /* ---------- the vending machine: pay with a business card ---------- */
  const SNACKS = ['Synergy Crisps (salt, vinegar & ambition)', 'a Kit Kat from 2009', 'a can of Bottled Optimism', 'a Deadline Doughnut', 'Blue-Sky Biscuits', 'a Pivot Bar', 'Low-Hanging Fruit Pastilles', 'an extra-strong Mint Condition', 'a packet of Circle Back Peanuts', 'Ideation Gums'];
  const BADGES = ['Synergy', 'Thought Leader', 'Ideas Person', 'Blue-Sky Thinker', 'Circle-Back Champion', 'Low-Hanging Fruit Picker'];
  const vend = group(4.68, 0, 6.1, Math.PI / 2);
  const slots = [];
  { const body = std('#b3122b', .5), dark = std('#1a1a1e', .5);
    add(new THREE.BoxGeometry(.86, 1.86, .74), body, 0, .93, 0, 0, 0, 0, vend);
    add(new THREE.BoxGeometry(.56, 1.2, .02), std('#0d1418', .2), -.1, 1.12, .37, 0, 0, 0, vend);                         // the window
    add(new THREE.PlaneGeometry(.56, 1.2), std('#cfe6ee', .05, { transparent: true, opacity: .18, metalness: .3 }), -.1, 1.12, .385, 0, 0, 0, vend);
    const cols = ['#d22b2b', '#f2c21b', '#2f8f5a', '#3d6fd8', '#ff7a2a', '#7a4ab0', '#f2f0e8', '#1b3a8a'];
    for(let r = 0; r < 5; r++){ add(new THREE.BoxGeometry(.54, .012, .3), std('#888', .4), -.1, .62 + r * .23, .22, 0, 0, 0, vend);
      for(let k = 0; k < 4; k++){ const m = add(new THREE.BoxGeometry(.09, .13, .05), std(cols[(r * 3 + k * 5) % cols.length], .5), -.31 + k * .14, .69 + r * .23, .3, 0, 0, 0, vend); slots.push({ m, y: m.position.y, z: m.position.z }); } }
    add(new THREE.BoxGeometry(.18, .6, .02), dark, .3, 1.3, .37, 0, 0, 0, vend);                                             // the panel
    add(new THREE.BoxGeometry(.06, .008, .01), std('#f2c21b', .3, { emissive: '#7a5a00' }), .3, 1.42, .382, 0, 0, 0, vend); // the card slot
    for(let i = 0; i < 9; i++) add(new THREE.BoxGeometry(.03, .025, .01), std('#cfcfd2', .4), .26 + (i % 3) * .04, 1.25 - Math.floor(i / 3) * .04, .382, 0, 0, 0, vend);
    add(new THREE.BoxGeometry(.56, .2, .06), dark, -.1, .3, .36, 0, 0, 0, vend);                                              // the tray
    const sign = paint(256, 64, (c, w, h) => { c.fillStyle = '#17171a'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2c21b'; c.font = '700 44px Anton, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SNAX', w / 2, h / 2 + 2); });
    add(new THREE.PlaneGeometry(.7, .17), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false }), 0, 1.8, .375, 0, 0, 0, vend);
    office.solid(4.68, 6.1, .78, .9);
  }
  let vending = null;
  function buy(){
    if(vending) return;
    const s = pickOne(slots); vending = { s, t: 0 };
    tone(300, 0, .12, { vol: .04 }); hiss(.15, 1.1, { vol: .03, freq: 300, q: 3 });
  }
  function vendResult(){
    const r = Math.random(), hg = E.game && E.game();
    if(r < .06) return say('It ate your card. Typical.', 2800);
    if(r < .2){ const n = Math.min(3, load('muddy-1up', 0) + 1); keep('muddy-1up', n); tone(784, 0, .1); tone(1047, .1, .1); tone(1568, .2, .16); return say(`A spare life for Muddy! ${n > 1 ? n + ' saved up' : "It's yours"} next time you play the arcade.`, 4200); }
    if(r < .45){ const have = load('badges', []), b = pickOne(BADGES); if(!have.includes(b)) have.push(b); keep('badges', have); tone(660, 0, .1); tone(990, .1, .16); return say(`A badge: "${b}"! (${have.length} of ${BADGES.length} collected)`, 3600); }
    if(hg) hg.addPoints(5, '🍫'); say(`You got ${pickOne(SNACKS)}. +5`, 3400);
  }
  thing('vend', vend, 'to buy a snack with a business card', buy, { r: 2.0 });

  /* ---------- the mugs: each one says something ---------- */
  const SLOGANS = ["World's Okayest Art Director", 'Per My Last Email', 'Kerning Is Not A Crime', 'Make The Logo Bigger', 'I Survived The Rebrand', 'Ctrl+Z Is My Cardio', 'Pantone 2024: Coffee', 'Trust The Process (Which Process?)', 'Did Somebody Say Synergy?', 'Lorem Ipsum Dolor Sip Amet'];
  const mugs = office.knockables.filter(k => /^mug/.test(k.m));
  const mugFound = new Set(load('mugs', []));
  const present = new Set(mugs.map((m, i) => SLOGANS[i % SLOGANS.length]));
  mugs.forEach((m, i) => {
    const s = SLOGANS[i % SLOGANS.length];
    thing('mug:' + i, m.holder, null, () => {
      const isNew = !mugFound.has(s); mugFound.add(s); keep('mugs', [...mugFound]);
      const got = [...present].filter(x => mugFound.has(x)).length;
      say(`"${s}"` + (isNew ? `  (${got} of ${present.size} mugs)` : ''), 3000);
      if(isNew && got === present.size){ setTimeout(() => { say('Mug collector! You read every mug in the office. ☕', 4200); tone(523, 0, .12); tone(659, .12, .12); tone(784, .24, .2); }, 1800); const b = load('badges', []); if(!b.includes('Mug Collector')){ b.push('Mug Collector'); keep('badges', b); } }
    }, { pos: () => m.holder.getWorldPosition(wp), when: () => false });
  });

  /* ---------- the flickering tube ---------- */
  const FL = 1, fx = office.fixtures[FL], tube = office.lights[FL], tubeI = tube.intensity;
  const hitbox = add(new THREE.BoxGeometry(.8, .1, .8), hide, fx[0], fx[2] - .06, fx[1]);
  let tubeState = 'flicker', flickT = 0, blackout = 0;
  const lightsOf = () => { const l = []; E.scene.traverse(o => { if(o.isHemisphereLight || o.isAmbientLight) l.push([o, o.intensity]); }); return l; };
  const panelOn = on => { office.panels.setColorAt(FL, new THREE.Color(on ? '#ffffff' : '#3a3a3a')); office.panels.instanceColor.needsUpdate = true; };
  thing('tube', hitbox, null, () => {
    if(blackout) return;
    if(tubeState === 'flicker'){ tubeState = 'fixed'; tube.intensity = tubeI; panelOn(true); tone(120, 0, .08, { type: 'square', vol: .05 }); say(pickOne(['You gave it a whack. Fixed!', 'Percussive maintenance. It works!']), 2600); return; }
    // whack it again: the whole office goes out
    const fills = lightsOf(), spots = office.lights.map(l => [l, l.intensity]);
    blackout = 1; hiss(0, .25, { vol: .08, freq: 200 }); tone(80, 0, .3, { type: 'sawtooth', vol: .06, f2: 40 });
    for(const [l] of spots) l.intensity = 0; for(const [l, i] of fills) l.intensity = i * .12;
    office.panels.count = 0;
    say('…oops.', 1800);
    setTimeout(() => { // back on, one by one
      office.panels.count = office.fixtures.length;
      spots.forEach(([l, i], k) => setTimeout(() => { l.intensity = i; tone(1800 + k * 40, 0, .03, { vol: .02 }); }, k * 90));
      setTimeout(() => { for(const [l, i] of fills) l.intensity = i; blackout = 0; tubeState = 'flicker'; }, spots.length * 90 + 50);
    }, 1400);
  }, { when: () => false });
  function updateTube(dt){
    if(tubeState !== 'flicker' || blackout) return;
    flickT -= dt; if(flickT > 0) return;
    const off = tube.intensity > 0 && Math.random() < .5;
    tube.intensity = off ? 0 : tubeI * (.7 + Math.random() * .3); panelOn(!off);
    flickT = off ? .04 + Math.random() * .12 : (Math.random() < .25 ? .05 + Math.random() * .1 : 1 + Math.random() * 4);
    if(off && dist({ x: fx[0], z: fx[1] }) < 6) tone(110, 0, .05, { type: 'square', vol: .015 });
  }

  /* ---------- the sticky notes: five, hidden. Find them all ---------- */
  const NOTES = [
    "If you can read this, you're crawling about under the desks. Get up, the client's here.",
    "Whoever keeps eating Ross's yoghurts: WE KNOW.\n— Management",
    "Don't go any further.\n\nSeriously.\n\n(Fine. Go on then.)",
    "Gum goes in the bin, NOT under the bench. Thank you.\n— The Gallery",
    "Nice jump! You found the secret snack stash.\n\n(We ate it.)",
  ];
  const noteFound = new Set(load('notes', []));
  const noteTex = i => paint(128, 128, (c, w, h) => { c.fillStyle = '#ffe86a'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,.06)'; c.fillRect(0, 0, w, 16); c.fillStyle = '#2a2a5a'; c.font = '16px "Comic Sans MS", cursive'; const words = NOTES[i].replace(/\n/g, ' ').split(' '); let line = '', y = 34; for(const wd of words){ if(c.measureText(line + wd).width > 108){ c.fillText(line, 10, y); line = ''; y += 18; if(y > 120) break; } line += wd + ' '; } if(y <= 120) c.fillText(line, 10, y); });
  const hg = E.game && E.game();
  const NOTE_AT = [ // where: the parent, the spot, the turn
    () => [root, [15.6, TOP - .03, BENCH_A + .1], [Math.PI / 2, 0, .3]],                         // under a desk
    () => hg && hg.fridge ? [hg.fridge, [-.1, 1.22, -.296], [0, 0, .08]] : null,                   // inside the fridge
    () => [root, [21.4, .5, office.TUNNEL.z0 + .012], [0, 0, -.1]],                                // in the tunnel, past the little door
    () => [root, [-.6, .395, 17.85], [Math.PI / 2, 0, -.4]],                                       // under the gallery bench
    () => [root, [4.62, 1.866, 6.05], [-Math.PI / 2, 0, .5]],                                      // on top of the vending machine
  ];
  NOTE_AT.forEach((at, i) => {
    const w = at(); if(!w) return; const [parent, p, r] = w;
    const m = add(new THREE.PlaneGeometry(.12, .12), new THREE.MeshStandardMaterial({ map: noteTex(i), roughness: .9, side: THREE.DoubleSide }), p[0], p[1], p[2], r[0], r[1], r[2], parent);
    thing('note:' + i, m, null, () => {
      const isNew = !noteFound.has(i); noteFound.add(i); keep('notes', [...noteFound]);
      openOv(`<div class="egg note">${esc(NOTES[i]).replace(/\n/g, '<br>')}<small>Sticky note ${noteFound.size} of ${NOTES.length} found${noteFound.size === NOTES.length ? ' · that\'s all of them!' : ''}</small></div>`);
      if(isNew && noteFound.size === NOTES.length){ goldFrame(); setTimeout(() => say('All five notes! The Employee of the Month frame is real gold now. ✨', 4500), 400); }
    }, { when: () => false });
  });
  function goldFrame(){ // the reward: the Employee of the Month frame, in real gold, with a plaque
    const g = hg && hg.eotmFrame; if(!g || g.userData.gold) return; g.userData.gold = true;
    const gold = std('#f2c232', .3, { metalness: .35, emissive: '#7a5600', emissiveIntensity: .7 }); // (bright gold: no reflections to make real metal look right)
    g.children[0].material = gold;
    const pl = paint(256, 48, (c, w, h) => { c.fillStyle = '#d9a72a'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a2600'; c.font = '700 22px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('★ NOTE DETECTIVE ★', w / 2, h / 2 + 1); });
    add(new THREE.PlaneGeometry(.4, .075), new THREE.MeshStandardMaterial({ map: pl, metalness: .6, roughness: .3 }), 0, -.53, .025, 0, 0, 0, g);
    const glow = new THREE.PointLight('#ffd76a', .9, 1.6, 2); glow.position.set(0, 0, .35); g.add(glow);
  }
  if(noteFound.size >= NOTES.length) goldFrame();

  /* ---------- the shredder: feed it a business card ---------- */
  const shred = group(6.6, 0, .28, 0);
  { const dark = std('#1f1f22', .5);
    add(new THREE.BoxGeometry(.36, .52, .26), dark, 0, .26, 0, 0, 0, 0, shred);
    add(new THREE.BoxGeometry(.4, .1, .3), std('#55575c', .4), 0, .57, 0, 0, 0, 0, shred);
    add(new THREE.BoxGeometry(.24, .006, .02), std('#050505', .6), 0, .621, .02, 0, 0, 0, shred);
    add(new THREE.SphereGeometry(.008, 6, 4), new THREE.MeshBasicMaterial({ color: '#4cff6a' }), .15, .62, .1, 0, 0, 0, shred);
    office.solid(6.6, .28, .42, .32);
  }
  const card = add(new THREE.PlaneGeometry(.085, .055), std('#ffffff', .8, { side: THREE.DoubleSide }), 0, .7, .02, 0, 0, 0, shred); card.visible = false;
  let confetti = [], shredding = 0;
  const CONF = ['#ffffff', '#f2c21b', '#ffffff', '#ff4fa0', '#3dd8c8', '#ffffff'];
  const confGeo = new THREE.PlaneGeometry(.012, .03), confMats = CONF.map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
  function feed(){
    if(shredding) return; shredding = .8; card.visible = true; card.position.y = .7; card.rotation.set(0, 0, 0);
    hiss(.15, .7, { vol: .08, freq: 900, q: .7 }); tone(70, .15, .7, { type: 'sawtooth', vol: .03 });
  }
  function updateShred(dt){
    if(shredding > 0){ shredding -= dt; card.position.y = .62 + Math.max(0, shredding) / .8 * .08;
      if(shredding <= 0){ card.visible = false; shred.updateMatrixWorld(); const top = shred.localToWorld(new THREE.Vector3(0, .65, .02));
        for(let i = 0; i < 70; i++){ const m = new THREE.Mesh(confGeo, confMats[i % confMats.length]); m.position.copy(top); root.add(m); const a = Math.random() * 6.28, s = .4 + Math.random() * 1.4;
          confetti.push({ m, v: new THREE.Vector3(Math.cos(a) * s * .6, 2 + Math.random() * 2.2, Math.sin(a) * s * .6 + .4), spin: new THREE.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12), life: 9 + Math.random() * 3 }); }
        say(pickOne(['Confidential? Not any more.', 'Shredded. Your secrets are safe.', 'Whirrrr. So satisfying.', "That was your last card. (It wasn't.)"]), 2600); } }
    for(const c of confetti){ c.life -= dt; const m = c.m;
      if(m.position.y > .003){ c.v.y -= 6 * dt; c.v.multiplyScalar(Math.pow(.25, dt)); c.v.y = Math.max(c.v.y, -.9); m.position.addScaledVector(c.v, dt); m.rotation.x += c.spin.x * dt; m.rotation.y += c.spin.y * dt; m.rotation.z += c.spin.z * dt; if(m.position.y <= .003){ m.position.y = .003; m.rotation.set(-Math.PI / 2, 0, Math.random() * 6); } }
      if(c.life < 1) m.scale.setScalar(Math.max(.01, c.life)); if(c.life <= 0) root.remove(m); }
    confetti = confetti.filter(c => c.life > 0);
  }
  thing('shred', shred, 'to shred a business card', feed, { r: 1.8 });

  /* ---------- lost property, behind the reception desk: a crate of other people's things. Open it and you're looking
     down into it, everything at its real size. Take something to throw about (the hallway's throwing: right click or G);
     try on a hat or a costume (you wear it in your meetings: everyone sees it); and there's a bunch of keys... ---------- */
  const lost = group(.95, 0, 6.86, Math.PI); // (behind the desk, against the back wall, its label to the front)
  { const card = std('#b8874a', .9), tape = std('#d8b070', .6);
    add(new THREE.BoxGeometry(.72, .42, .44), card, 0, .21, 0, 0, 0, 0, lost);
    for(const s of [-1, 1]) add(new THREE.BoxGeometry(.72, .01, .22), card, 0, .44, s * .3, s * .9, 0, 0, lost);         // the flaps, open
    add(new THREE.BoxGeometry(.73, .04, .45), tape, 0, .4, 0, 0, 0, 0, lost);
    const lbl = paint(256, 64, (c, w, h) => { c.fillStyle = '#f3ead6'; c.fillRect(0, 0, w, h); c.fillStyle = '#17171a'; c.font = '700 30px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LOST PROPERTY', w / 2, h / 2); });
    add(new THREE.PlaneGeometry(.5, .12), std('#ffffff', .9, { map: lbl }), 0, .22, -.221, 0, Math.PI, 0, lost);
    // poking out of the top: an umbrella, a sombrero, a trainer, a rubber duck, a tennis ball, a viking horn, a rubber chicken
    add(new THREE.CylinderGeometry(.012, .012, .7, 6), std('#1b3a8a', .5), .22, .55, .08, .3, 0, -.25, lost);
    add(new THREE.CylinderGeometry(.26, .3, .02, 16), std('#e0b85a', .8), -.12, .47, .05, .25, 0, .18, lost); add(new THREE.ConeGeometry(.1, .16, 12), std('#e0b85a', .8), -.12, .55, .03, .25, 0, .18, lost); add(new THREE.TorusGeometry(.27, .015, 4, 20), std('#d22b2b', .6), -.12, .48, .05, Math.PI / 2 + .25, 0, .18, lost);
    add(new THREE.BoxGeometry(.24, .1, .1), std('#f2f0e8', .6), .1, .45, -.1, 0, .4, .3, lost);
    add(new THREE.SphereGeometry(.05, 8, 6), std('#ffd21a', .35), .27, .46, -.08, 0, 0, 0, lost); add(new THREE.SphereGeometry(.03, 8, 6), std('#ffd21a', .35), .3, .52, -.08, 0, 0, 0, lost);
    add(new THREE.SphereGeometry(.034, 8, 6), std('#d6f03a', .8), -.28, .45, -.12, 0, 0, 0, lost);
    add(new THREE.ConeGeometry(.025, .12, 6), std('#efe6cf', .6), .02, .5, .14, 0, 0, -.9, lost);
    add(new THREE.CylinderGeometry(.02, .028, .22, 8), std('#f2d16b', .5), -.3, .5, .12, .1, 0, .7, lost);
    office.solid(.95, 6.86, .74, .46, Math.PI);
  }
  // what's in it: drawn in centimetres, looking down into the crate (70 x 44 inside), the big things at the bottom
  const S = (s, f, extra = '') => `fill="${f}" ${s ? `stroke="${s}" stroke-width=".25"` : ''} ${extra}`;
  const CRATE = [
    { id: 'sombrero', x: 17, y: 22, r: -8, act: 'hat', name: 'A massive sombrero', note: 'From the 2017 Christmas party. Nobody remembers why.',
      art: `<circle r="19" ${S('#a8782a', '#d9a84a')}/><circle r="16.5" fill="none" stroke="#c4161c" stroke-width="1.2"/><circle r="15" fill="none" stroke="#2a8a3a" stroke-width=".7" stroke-dasharray="2 1.5"/><circle r="7" ${S('#a8782a', '#c99a40')}/><circle r="4.5" fill="#d9a84a"/><circle r="7.6" fill="none" stroke="#c4161c" stroke-width="1"/>` },
    { id: 'santa', x: 54, y: 13, r: -5, act: 'costume', name: 'A Santa suit', note: 'Slightly worn. Smells faintly of mince pies.',
      art: `<rect x="-14" y="-10" width="28" height="20" rx="2" ${S('#8a0e12', '#c4161c')}/><rect x="-14" y="-2" width="28" height="4" fill="#1a1a1a"/><rect x="-2.5" y="-2.6" width="5" height="5.2" fill="none" stroke="#e2b33a" stroke-width="1"/><rect x="-1.2" y="-10" width="2.4" height="20" fill="#f6f4ee"/><rect x="-14" y="7.5" width="28" height="2.5" fill="#f6f4ee"/>` },
    { id: 'elf', x: 50, y: 32, r: 7, act: 'costume', name: 'An elf costume', note: 'Hat, ears and all. One size fits nobody.',
      art: `<rect x="-12" y="-8" width="24" height="16" rx="2" ${S('#155a28', '#22803a')}/><path d="M-12 8 l3 -3 l3 3 l3 -3 l3 3 l3 -3 l3 3 l3 -3 l3 3 l3 -3 l3 3Z" fill="#cc1e28"/><path d="M2 -9 L14 -14 L10 -6Z" fill="#2a9a48"/><circle cx="14.4" cy="-14.2" r="1.3" fill="#e2ba46"/><rect x="-12" y="-1" width="24" height="2" fill="#1a1a1a"/>` },
    { id: 'chef', x: 38, y: 11, r: 0, act: 'hat', name: "A chef's hat", note: 'Left after the great bake-off of 2022.',
      art: `<circle r="7.5" ${S('#cfcabc', '#f6f4ee')}/><circle cx="-3" cy="-2" r="3.5" fill="#fff"/><circle cx="2.5" cy="-3" r="3.2" fill="#fbfaf6"/><circle cx="2" cy="3" r="3.4" fill="#fff"/><circle cx="-3" cy="3" r="3" fill="#f2f0e8"/>` },
    { id: 'viking', x: 62, y: 34, r: 20, act: 'hat', name: 'A viking helmet', note: 'Plastic. The horns come off if you pull.',
      art: `<path d="M-8 -2 Q-15 -6 -17 -13 Q-12 -9 -8 -6Z M8 -2 Q15 -6 17 -13 Q12 -9 8 -6Z" ${S('#b8ad90', '#efe6cf')}/><circle r="8.5" ${S('#5a6268', '#9aa2a8')}/><circle r="8.5" fill="none" stroke="#6a4a22" stroke-width="1.4"/><path d="M0 -8.5 V8.5 M-8.5 0 H8.5" stroke="#7a8288" stroke-width=".8"/>` },
    { id: 'clown', x: 28, y: 33, r: 0, act: 'hat', name: 'A clown wig', note: 'Rainbow. Very itchy.',
      art: ['#ff3aa0', '#2ad8ff', '#ffd21a', '#3fd060', '#ff7a1a', '#ff3aa0', '#2ad8ff', '#ffd21a', '#3fd060', '#ff7a1a', '#ff3aa0', '#2ad8ff'].map((c, i) => `<circle cx="${(Math.cos(i * 2.4) * (3 + i * .45)).toFixed(1)}" cy="${(Math.sin(i * 2.4) * (2.4 + i * .35)).toFixed(1)}" r="${(2.6 + (i % 3) * .5).toFixed(1)}" fill="${c}"/>`).join('') },
    { id: 'crown', x: 7, y: 19, r: -15, act: 'hat', name: 'A crown', note: 'Cardboard and gold paint. From a cracker? A big cracker.',
      art: `<path d="${Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2, rr = i % 2 ? 4.2 : 6.4; return (i ? 'L' : 'M') + (Math.cos(a) * rr).toFixed(2) + ' ' + (Math.sin(a) * rr).toFixed(2); }).join(' ')}Z" ${S('#a8801a', '#e2b33a')}/><circle r="3.6" fill="#6a4a10" opacity=".55"/><circle cx="5" cy="0" r=".7" fill="#c4161c"/><circle cx="-2.5" cy="4.3" r=".7" fill="#2a5ad8"/><circle cx="-2.5" cy="-4.3" r=".7" fill="#3fae4a"/>` },
    { id: 'propeller', x: 66, y: 11, r: 0, act: 'hat', name: 'A propeller cap', note: 'Somebody really commits to the bit.',
      art: `<circle r="6" fill="#c4161c"/><path d="M0 0 L0 -6 A6 6 0 0 1 6 0Z" fill="#ffd21a"/><path d="M0 0 L0 6 A6 6 0 0 1 -6 0Z" fill="#2a5ad8"/><path d="M0 0 L-6 0 A6 6 0 0 1 0 -6Z" fill="#3fae4a"/><rect x="-7" y="-.7" width="14" height="1.4" rx=".7" fill="#ffd21a" transform="rotate(35)"/><circle r="1" fill="#888"/>` },
    { id: 'party', x: 6, y: 34, r: 30, act: 'hat', name: 'A party hat', note: 'Still a bit of glitter on it.',
      art: `<path d="M-9 0 L9 -4.5 L9 4.5Z" ${S('#c42a7a', '#ff3aa0')}/><path d="M3 -3 L3 3 M-3 -1.5 L-3 1.5" stroke="#ffd21a" stroke-width="1.2"/><circle cx="-9.5" r="1.6" fill="#ffd21a"/>` },
    // things to throw
    { id: 'chicken', x: 39, y: 24, r: -25, act: 'throw', name: 'A rubber chicken', note: 'Squawks. Nobody will say whose it is.',
      art: `<ellipse rx="8" ry="3.6" ${S('#b89a3a', '#f2d16b')}/><path d="M7 -1 Q12 -1.5 15 -1 L15 1 Q12 1.5 7 1Z" fill="#f2d16b"/><circle cx="16.5" r="2.1" fill="#f2d16b"/><path d="M18.2 -.6 L20.5 0 L18.2 .6Z" fill="#ff8a1e"/><path d="M15.5 -2 l.8 -1.3 l.8 1 l.8 -1.2 l.6 1.5Z" fill="#e0282a"/><path d="M-8 -1 L-12 -2.6 M-8 1 L-12 2.6" stroke="#ff8a1e" stroke-width=".8"/>` },
    { id: 'trainer', x: 22, y: 8, r: 12, act: 'throw', name: 'One left trainer', note: 'Size 11. Still warm.',
      art: `<path d="M-14 -1 Q-14 -5 -9 -5 L6 -5 Q14 -5 14 0 Q14 5 6 5 L-9 5 Q-14 5 -14 1Z" ${S('#8a8a80', '#f2f0e8')}/><path d="M-6 -3 L6 -3 L6 3 L-6 3Z" fill="#e8e6de"/><path d="M-3 -2.5 V2.5 M0 -2.5 V2.5 M3 -2.5 V2.5" stroke="#1b3a8a" stroke-width=".5"/><path d="M-12 -4 L-7 4" stroke="#d22b2b" stroke-width="1.4"/>` },
    { id: 'duck', x: 33, y: 39, r: -10, act: 'throw', name: 'A rubber duck', note: 'Squeaks when it lands.',
      art: `<ellipse rx="4.5" ry="3.2" ${S('#c9a20a', '#ffd21a')}/><circle cx="3.6" cy="-.2" r="2.2" fill="#ffd21a"/><path d="M5.4 -.6 L7.4 -.2 L5.4 .4Z" fill="#ff7a1a"/><circle cx="4" cy="-1" r=".35" fill="#111"/><path d="M-4.4 0 L-5.8 -1.2 L-5.6 1Z" fill="#ffd21a"/>` },
    { id: 'ball', x: 45, y: 4.5, r: 0, act: 'throw', name: 'A tennis ball', note: 'Very bouncy. Mind the mugs.',
      art: `<circle r="3.3" ${S('#9ab01a', '#d6f03a')}/><path d="M-2.4 -2.3 Q0 0 -2.4 2.3 M2.4 -2.3 Q0 0 2.4 2.3" fill="none" stroke="#f4f4ee" stroke-width=".5"/>` },
    { id: 'umbrella', x: 50, y: 41, r: -4, act: 'throw', name: 'A broken umbrella', note: 'One spoke left. Still better than nothing.',
      art: `<path d="M-15 0 L12 -1.6 L12 1.6Z" ${S('#0e2050', '#1b3a8a')}/><path d="M12 0 H15 Q17.5 0 17.5 2 Q17.5 4 15.5 4" fill="none" stroke="#5a3a1a" stroke-width="1"/>` },
    { id: 'banana', x: 66, y: 24, r: 80, act: 'throw', name: 'A banana', note: 'How do you lose a banana?',
      art: `<path d="M-9 0 Q0 7 9 0 Q0 4.2 -9 0Z" ${S('#b8a010', '#f2d11a')}/><path d="M-9 0 l-1.2 -.6" stroke="#5a4a10" stroke-width=".7"/>` },
    // just things
    { id: 'vest', x: 62, y: 21, r: -3, name: 'A hi-vis vest', note: 'Nobody remembers why.', art: `<rect x="-6" y="-5" width="12" height="10" rx="1" fill="#e8f22a"/><rect x="-6" y="-1" width="12" height="1.4" fill="#d0d4d4"/><rect x="-6" y="2" width="12" height="1.4" fill="#d0d4d4"/>` },
    { id: 'sock', x: 12, y: 40, r: -20, name: 'A sock', note: "Muddy says it isn't his. Muddy is lying.", art: `<path d="M-6 -1.6 H2 Q5 -1.6 5 1.5 Q5 3.4 3 3.4 Q1 3.4 1 1.6 H-6Z" fill="#7a4ab0"/><rect x="-6" y="-1.6" width="2" height="3.2" fill="#f2f0e8"/>` },
    { id: 'usb', x: 44, y: 20, r: 40, name: 'A USB stick', note: 'Labelled FINAL_final_v7_ACTUAL.', art: `<rect x="-2.5" y="-.8" width="5" height="1.6" rx=".3" fill="#17171a"/><rect x="2.5" y="-.55" width="1.4" height="1.1" fill="#c9ccd0"/>` },
    { id: 'pod', x: 26, y: 19, r: 0, name: 'One AirPod', note: 'The other one is in the tunnel.', art: `<ellipse rx="1" ry=".9" fill="#f6f6f2"/><rect x="-.35" y=".4" width=".7" height="2.4" rx=".35" fill="#f6f6f2"/>` },
    { id: 'lanyard', x: 14, y: 25, r: 0, name: "Ross's lucky lanyard", note: "Of course it's here.", art: `<path d="M-5 -5 Q0 3 5 -5" fill="none" stroke="#f2c21b" stroke-width=".8"/><rect x="-2" y="-1" width="4" height="5.4" rx=".4" fill="#f6f4ee" stroke="#999" stroke-width=".2"/><rect x="-1.3" y=".1" width="2.6" height="1.6" fill="#17171a"/>` },
    { id: 'keys', x: 31, y: 18, r: 25, act: 'keys', name: 'A bunch of keys', note: 'One of them is labelled "DO NOT".',
      art: `<circle r="1.4" fill="none" stroke="#c9ccd0" stroke-width=".4"/><g fill="#c9a227"><circle cx="0" cy="3.2" r="1.1"/><rect x="-.3" y="4" width=".6" height="3.4"/></g><g fill="#c9ccd0" transform="rotate(50)"><circle cx="0" cy="3.2" r="1.1"/><rect x="-.3" y="4" width=".6" height="3"/></g><g fill="#c9a227" transform="rotate(-55)"><circle cx="0" cy="3.2" r="1"/><rect x="-.3" y="4" width=".6" height="2.8"/></g><rect x="1.2" y="-4.2" width="2.6" height="3.6" rx=".3" fill="#ffd21a" transform="rotate(-20)"/>` },
  ];
  const lcss = document.createElement('style');
  lcss.textContent = `.crate{width:min(1000px,94vw);position:relative;font-family:"Bricolage Grotesque",system-ui,sans-serif}
  .crate h2{font:400 34px/1 Anton,Impact,sans-serif;color:#f2c21b;margin:0 0 10px;letter-spacing:.02em}
  .crate .in{position:relative;border-radius:6px;padding:3.2%;background:#8a6334;box-shadow:inset 0 0 0 3px #6a4a22,0 30px 80px #000}
  .crate .in:before{content:'';position:absolute;inset:0;border-radius:6px;background:linear-gradient(#0004,#0000 22%,#0000 78%,#0003),linear-gradient(90deg,#0003,#0000 12%,#0000 88%,#0003);pointer-events:none}
  .crate svg{display:block;width:100%;height:auto;background:radial-gradient(ellipse at 50% 45%,#b8874a,#8a6334 75%);border-radius:3px;box-shadow:inset 0 0 40px #0008}
  .crate .thing{cursor:pointer;transition:filter .12s}
  .crate .thing:hover,.crate .thing.hl{filter:drop-shadow(0 0 .5px #fff) drop-shadow(0 0 1.6px #ffd21a) brightness(1.12)}
  .crate .tip{position:absolute;pointer-events:none;background:#17171a;color:#f2f0e8;padding:7px 11px;border-radius:8px;font-size:13px;line-height:1.3;max-width:240px;transform:translate(-50%,calc(-100% - 14px));box-shadow:0 6px 18px #0008;white-space:normal}
  .crate .tip b{display:block;font-size:14px;color:#f2c21b}.crate .tip i{display:block;font-style:normal;opacity:.75;font-size:11.5px;margin-top:3px}
  .crate .tip[hidden]{display:none}
  .crate .foot{margin-top:10px;color:#f2f0e8cc;font-size:13px}`;
  document.head.append(lcss);
  const lookNow = () => window.myLook || {};
  const isWorn = it => it.act === 'hat' ? lookNow().hat === it.id : it.act === 'costume' ? lookNow().costume === it.id && lookNow().found : false;
  function verbFor(it){
    if(it.act === 'throw') return touchFirst ? 'Tap to take it (tap again to throw)' : 'Click to take it (then right click or G to throw)';
    if(it.act === 'keys') return 'Click to take them';
    if(it.act === 'hat' || it.act === 'costume') return isWorn(it) ? 'You\'re wearing it in your meetings. Click to take it off.' : 'Click to wear it in your meetings';
    return '';
  }
  function setLook(change){
    if(!window.cleanLook) return false;
    window.myLook = window.cleanLook({ ...lookNow(), ...change });
    try{ localStorage.setItem('upbyere-look', JSON.stringify(window.myLook)); }catch(e){}
    if(window.lookChanged) window.lookChanged();
    return true;
  }
  function useCrateThing(it){
    if(it.act === 'throw' || it.act === 'keys'){
      const g = E.game && E.game(); if(!g) return; if(g.held && !g.held.empty) return say('Your hands are full. Drink up or throw it first.', 2200);
      closeOv(); g.hold(it.id, lost.localToWorld(new THREE.Vector3(0, .5, 0)));
      if(it.act === 'keys') say('A bunch of keys. Wonder what they open…', 2600); else say(touchFirst ? 'Tap anywhere to throw it.' : 'Right click (or G) to throw it.', 2400);
      return;
    }
    if(it.act === 'hat' || it.act === 'costume'){
      const off = isWorn(it);
      if(!setLook(it.act === 'hat' ? { hat: off ? null : it.id, costume: null, santa: false, found: false } : { costume: off ? null : it.id, santa: false, found: !off, hat: null })) return;
      closeOv(); E.blip && E.blip(660, 990, .1, .08);
      say(off ? 'Back in your suit.' : `${it.name.replace(/^An? /, '').replace(/^./, c => c.toUpperCase())} on. Everyone in your meetings will see it.`, 2800);
      return;
    }
    say(it.note, 2200);
  }
  function rummage(){
    const items = CRATE.map(it => `<g class="thing" data-id="${it.id}" transform="translate(${it.x} ${it.y}) rotate(${it.r})">${it.art}</g>`).join('');
    openOv(`<div class="crate"><h2>Lost property</h2><div class="in"><svg viewBox="0 0 70 44" role="img" aria-label="Inside the lost property crate">${items}</svg><div class="tip" hidden></div></div>
      <div class="foot">Nobody's ever come back for any of it. Help yourself.</div></div>`);
    const o = E.ov(), tip = o.querySelector('.tip'), inn = o.querySelector('.in');
    o.querySelectorAll('.thing').forEach(g => { const it = CRATE.find(c => c.id === g.dataset.id);
      g.addEventListener('pointerenter', () => { tip.hidden = false; tip.innerHTML = `<b>${esc(it.name)}${isWorn(it) ? ' ✓' : ''}</b>${esc(it.note)}${verbFor(it) ? `<i>${esc(verbFor(it))}</i>` : ''}`; });
      g.addEventListener('pointermove', e => { const r = inn.getBoundingClientRect(); tip.style.left = (e.clientX - r.left) + 'px'; tip.style.top = (e.clientY - r.top) + 'px'; });
      g.addEventListener('pointerleave', () => { tip.hidden = true; });
      g.addEventListener('click', () => useCrateThing(it));
    });
  }
  thing('lost', lost, 'to rummage in lost property', rummage, { r: 1.9 });

  /* ---------- the door nobody knows about: in the pillar by the sofa (its side facing the kitchen door). No handle, no
     sign: walk up to it holding the keys from lost property and it swings open. Through it: the security room ---------- */
  const SD = { x: 12.0, z0: 1.1, z1: 2.0, h: 2.05 };
  const secret = group(SD.x, 0, SD.z1, 0);
  const dark = add(new THREE.PlaneGeometry(SD.z1 - SD.z0, SD.h), new THREE.MeshBasicMaterial({ map: paint(32, 64, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#030403'); g.addColorStop(.75, '#070a08'); g.addColorStop(1, '#0d1a12'); c.fillStyle = g; c.fillRect(0, 0, w, h); }) }), .003, SD.h / 2, -(SD.z1 - SD.z0) / 2, 0, Math.PI / 2, 0, secret);
  dark.visible = false;
  const hinge = group(0, 0, 0, 0, secret); // (it opens out, into the office)
  { const wm = office.wallMat, W = SD.z1 - SD.z0;
    let mat = std('#c9a64a', .95);
    if(wm){ mat = wm.clone(); mat.side = THREE.DoubleSide; if(wm.map){ const tx = wm.map.clone(); tx.needsUpdate = true; const rep = wm.map.repeat; tx.repeat.set(rep.x * W / 2.8, rep.y * SD.h / (office.wallH || 2.8)); tx.offset.set(rep.x * (2.8 - SD.z1) / 2.8, 0); mat.map = tx; } }
    add(new THREE.PlaneGeometry(W, SD.h), mat, .006, SD.h / 2, -W / 2, 0, Math.PI / 2, 0, hinge);
    add(new THREE.BoxGeometry(.012, .1, W), std('#111114', .6), .012, .05, -W / 2, 0, 0, 0, hinge); // (the skirting carries on across it)
    add(new THREE.BoxGeometry(.03, SD.h, W), std('#2a2414', .9), -.012, SD.h / 2, -W / 2, 0, 0, 0, hinge); // (its edge, seen once it's open)
  }
  let sdOpen = 0, sdWant = 0, inSecurity = false;
  const secEl = document.createElement('div'); secEl.className = 'secRoom'; secEl.hidden = true;
  const scss = document.createElement('style');
  scss.textContent = `.secRoom{position:absolute;inset:0;z-index:45;background:#000;opacity:0;transition:opacity .6s}.secRoom.on{opacity:1}.secRoom[hidden]{display:none}
  .secRoom iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
  .secRoom .out{position:absolute;left:14px;top:14px;z-index:2;font:700 13px/1 "Bricolage Grotesque",system-ui,sans-serif;padding:9px 14px;border-radius:99px;border:1px solid #2c5a36;background:#000b;color:#9fe6a8;cursor:pointer}`;
  document.head.append(scss); hallEl.append(secEl);
  function enterSecurity(){
    if(inSecurity) return; inSecurity = true; E.busyFlag(true); if(document.pointerLockElement) document.exitPointerLock();
    tone(70, 0, .5, { type: 'sawtooth', vol: .03, f2: 40 });
    secEl.hidden = false; secEl.innerHTML = `<iframe src="security/index.html" title="The security room" allow="autoplay"></iframe><button class="out" type="button">← Back to the office</button>`;
    secEl.querySelector('.out').onclick = leaveSecurity;
    const fr = secEl.querySelector('iframe'); fr.addEventListener('load', () => { try{ fr.contentWindow.focus(); }catch(e){} });
    requestAnimationFrame(() => secEl.classList.add('on'));
  }
  function leaveSecurity(){
    if(!inSecurity) return; secEl.classList.remove('on');
    setTimeout(() => { secEl.hidden = true; secEl.innerHTML = ''; }, 600);
    inSecurity = false; E.busyFlag(false);
    player.x = SD.x + 1.1; player.z = (SD.z0 + SD.z1) / 2; E.setLook && E.setLook(-Math.PI / 2, 0); // (back out of the door, facing the office)
    setTimeout(() => { sdWant = 0; }, 2500);
  }
  addEventListener('message', e => { if(e.origin === location.origin && e.data && e.data.happy === 'leave-security') leaveSecurity(); });
  addEventListener('keydown', e => { if(inSecurity && e.key === 'Escape') leaveSecurity(); });
  function updateSecret(dt){
    const g = E.game && E.game(), keys = g && g.held && g.held.kind === 'keys';
    const dx = player.x - SD.x, dz = player.z - (SD.z0 + SD.z1) / 2, d = Math.hypot(dx, dz);
    if(keys && dx > 0 && d < 1.8 && !sdWant){ sdWant = 1; tone(160, 0, .9, { type: 'sawtooth', vol: .025, f2: 90 }); hiss(0, .5, { vol: .02, freq: 600, q: 4 }); } // (the creak)
    if(sdWant && !inSecurity && d > 4.5){ sdWant = 0; }
    const was = sdOpen; sdOpen += (sdWant - sdOpen) * Math.min(1, dt * 2.2); if(Math.abs(sdOpen - sdWant) < .002) sdOpen = sdWant;
    if(sdOpen !== was){ hinge.rotation.y = -1.75 * sdOpen; dark.visible = sdOpen > .01; if(was > .05 && sdOpen <= .05) tone(90, 0, .15, { vol: .05 }); }
    if(sdOpen > .8 && !inSecurity && dx > 0 && dx < .62 && Math.abs(dz) < .5) enterSecurity();
  }

  /* ---------- the decks: two turntables and a mixer on a white Kallax full of records, against the middle pillar in the
     breakout area. Played right there (like the water cooler): E (or click) and you're stood at them, looking down;
     every button, platter, fader and knob works with the mouse (or a finger), and there are keys for all of it. Over
     each deck, its waveform (sharp: not through the console look). The sound: dj.js ---------- */
  // their own frame: x across (the DJ's right is +x), z towards the DJ, y up; the DJ looks along -z at them
  const decks = group(11.3, 0, 8.86 + .215, 0);
  const KH = .77, ctls = [], ctl = (m, c) => { m.userData.ctl = c; ctls.push(m); return m; };
  const tex = (w, h, draw) => { const t = paint(w, h, draw); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; };
  const TT = { w: .5, d: .42, h: .08 }, MX = { w: .38, d: .46, h: .1 }, TTX = MX.w / 2 + .045 + TT.w / 2; // (a couple of inches between the mixer and each deck)
  const deckParts = [], mixParts = { knobs: [], faders: [], leds: [[], [], []], btn: {} };
  let xfKnob = null;
  const ORANGE = '#ff8a1e';
  { // the Kallax: white, two rows of cubes, packed with records (a pair of headphones in one)
    const oak = std('#f2efe6', .6); // (white)
    const W = 1.5, D = .42, T2 = .03, sleeves = ['#d22b2b', '#17171a', '#f2c21b', '#3d6fd8', '#2f8f5a', '#ff7a2a', '#7a4ab0', '#e8e2d0', '#1b3a8a', '#ff4fa0', '#8a5a2a', '#3dd8c8', '#f6f4ee'];
    add(new THREE.BoxGeometry(W, T2, D), oak, 0, KH - T2 / 2, 0, 0, 0, 0, decks); add(new THREE.BoxGeometry(W, T2, D), oak, 0, .08 + T2 / 2, 0, 0, 0, 0, decks);
    add(new THREE.BoxGeometry(W, T2, D), oak, 0, .08 + (KH - .08) / 2, 0, 0, 0, 0, decks);
    for(let i = 0; i <= 4; i++) add(new THREE.BoxGeometry(T2, KH - .08, D), oak, -W / 2 + T2 / 2 + i * (W - T2) / 4, .08 + (KH - .08) / 2, 0, 0, 0, 0, decks);
    for(const x of [-W / 2 + .06, W / 2 - .06]) for(const z of [-D / 2 + .05, D / 2 - .05]) add(new THREE.BoxGeometry(.03, .08, .03), std('#1a1a1e', .5), x, .04, z, 0, 0, 0, decks);
    let k = 0;
    for(let cx = 0; cx < 4; cx++) for(let cy = 0; cy < 2; cy++){
      const x0 = -W / 2 + T2 + cx * (W - T2) / 4, x1 = x0 + (W - T2) / 4 - T2, y0 = .08 + T2 + cy * ((KH - .08) / 2);
      if(cx === 1 && cy === 1){ add(new THREE.TorusGeometry(.07, .012, 6, 12, Math.PI), std('#17171a', .5), (x0 + x1) / 2, y0 + .05, .05, 0, 0, 0, decks); for(const s of [-1, 1]) add(new THREE.CylinderGeometry(.035, .035, .03, 10), std('#17171a', .5), (x0 + x1) / 2 + s * .07, y0 + .04, .05, 0, 0, Math.PI / 2, decks); continue; }
      const full = (cx + cy * 3) % 4 !== 1;
      for(let x = x0 + .006; x < (full ? x1 - .01 : (x0 + x1) / 2); x += .012){ k++; add(new THREE.BoxGeometry(.009, .3, .3), std(sleeves[(k * 7) % sleeves.length], .7), x, y0 + .155, 0, 0, 0, 0, decks); }
      if(!full) add(new THREE.BoxGeometry(.009, .3, .3), std(sleeves[k % sleeves.length], .7), x1 - .12, y0 + .15, -.01, 0, 0, .38, decks);
    }
    office.solid(11.3, 8.86 + .215, 1.53, .45);
  }
  // a direct-drive turntable: the platter with its strobe dots, the record on it; the S-shaped tonearm at the back right;
  // start/stop, CUE and SYNC at the front left; the pitch fader at the front right (+ is nearest you: faster)
  const smile = (c, x, y, r, col) => { c.strokeStyle = col; c.lineWidth = r * .14; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); c.lineWidth = r * .22; c.beginPath(); c.arc(x - r * .05, y + r * .05, r * .5, .25 * Math.PI, .85 * Math.PI); c.stroke(); c.fillStyle = col; c.beginPath(); c.arc(x + r * .45, y - r * .05, r * .1, 0, 7); c.fill(); };
  for(const i of [0, 1]){
    const tt = group(i ? TTX : -TTX, KH, 0, 0, decks), P = { tt };
    const plinth = std('#b4b7bc', .38, { metalness: .55 }), alu = std('#d8dadd', .3, { metalness: .6 }), blk = std('#141416', .5); // (silver)
    add(new THREE.BoxGeometry(TT.w, TT.h, TT.d), plinth, 0, TT.h / 2, 0, 0, 0, 0, tt);
    const lab = tex(128, 32, (c, w, h) => { c.fillStyle = '#b4b7bc'; c.fillRect(0, 0, w, h); c.fillStyle = '#26272b'; c.font = 'bold 11px sans-serif'; c.fillText('HAPPY ROOMS', 4, 13); c.font = '8px sans-serif'; c.fillText('Direct Drive Turntable', 4, 25); });
    add(new THREE.PlaneGeometry(.12, .03), new THREE.MeshStandardMaterial({ map: lab, roughness: .4, metalness: .4 }), .08, TT.h + .001, .19, -Math.PI / 2, 0, 0, tt);
    for(const x of [-.22, .22]) for(const z of [-.18, .18]) add(new THREE.CylinderGeometry(.035, .04, .03, 10), blk, x, -.008, z, 0, 0, 0, tt);
    const strobe = tex(128, 16, (c, w, h) => { c.fillStyle = '#a8acb2'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a3e44'; for(let x = 0; x < w; x += 4) c.fillRect(x, 1, 2, 4); for(let x = 0; x < w; x += 3) c.fillRect(x, 6, 1, 4); for(let x = 0; x < w; x += 5) c.fillRect(x, 11, 2, 4); });
    const plat = group(-.05, TT.h, -.01, 0, tt); P.plat = plat;
    add(new THREE.CylinderGeometry(.19, .19, .026, 32, 1, true), new THREE.MeshStandardMaterial({ map: strobe, roughness: .35, metalness: .5, side: THREE.DoubleSide }), 0, .013, 0, 0, 0, 0, plat);
    add(new THREE.CylinderGeometry(.188, .188, .024, 32), blk, 0, .012, 0, 0, 0, 0, plat);
    const recTex = tex(128, 128, (c, w, h) => { c.fillStyle = '#0b0b0d'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1e1e22'; for(let r = 22; r < 64; r += 2.5){ c.beginPath(); c.arc(64, 64, r, 0, 7); c.stroke(); } c.fillStyle = i ? '#ff4fa0' : '#f2c21b'; c.beginPath(); c.arc(64, 64, 21, 0, 7); c.fill(); smile(c, 64, 64, 12, '#17171a'); c.fillStyle = '#fff'; c.fillRect(62, 4, 4, 14); });
    P.disc = ctl(add(new THREE.CylinderGeometry(.176, .176, .006, 32), new THREE.MeshStandardMaterial({ map: recTex, roughness: .5 }), 0, .028, 0, 0, 0, 0, plat), { t: 'platter', i });
    add(new THREE.CylinderGeometry(.004, .004, .025, 6), alu, 0, .04, 0, 0, 0, 0, plat);
    // the tonearm: on its rest when there's no record to play, on the record when there is (click it to load a track)
    const base = group(.17, TT.h, -.12, 0, tt);
    add(new THREE.CylinderGeometry(.055, .058, .012, 18), blk, 0, .006, 0, 0, 0, 0, base); add(new THREE.CylinderGeometry(.022, .026, .05, 12), alu, 0, .03, 0, 0, 0, 0, base);
    add(new THREE.CylinderGeometry(.006, .006, .03, 6), alu, .055, .02, .17, 0, 0, 0, base); // the rest
    const arm = group(0, .05, 0, 0, base); P.arm = arm;
    const seg = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0); add(new THREE.BoxGeometry(.008, .008, l), alu, (x0 + x1) / 2, 0, (z0 + z1) / 2, 0, Math.atan2(x1 - x0, z1 - z0), 0, arm); };
    seg(0, -.06, 0, 0); seg(0, 0, .01, .1); seg(.01, .1, -.015, .19); seg(-.015, .19, -.045, .225);       // the S
    add(new THREE.CylinderGeometry(.02, .02, .04, 12), alu, 0, 0, -.075, Math.PI / 2, 0, 0, arm);        // the counterweight
    add(new THREE.BoxGeometry(.025, .012, .04), blk, -.05, -.004, .24, 0, .4, 0, arm);                    // the headshell
    ctl(add(new THREE.BoxGeometry(.06, .05, .34), hide, -.01, 0, .1, 0, 0, 0, arm), { t: 'load', i });
    // the buttons, front left: start/stop (it lights up when playing), CUE, SYNC; RANGE (±8 / 16 / 50) by the pitch fader
    const btn = (x, z, w, d, col, c) => { const m = add(new THREE.BoxGeometry(w, .012, d), std(col, .4, { emissive: '#000' }), x, TT.h + .006, z, 0, 0, 0, tt); ctl(add(new THREE.BoxGeometry(w + .02, .03, d + .02), hide, x, TT.h + .01, z, 0, 0, 0, tt), c); return m; };
    P.play = btn(-.19, .165, .075, .05, '#6e7176', { t: 'play', i });
    P.playLed = add(new THREE.BoxGeometry(.012, .004, .006), new THREE.MeshBasicMaterial({ color: '#400' }), -.236, TT.h + .013, .165, 0, 0, 0, tt);
    P.cue = btn(-.115, .17, .045, .04, '#e08a1a', { t: 'cue', i });
    P.sync = btn(-.055, .17, .045, .04, '#3a6aa8', { t: 'sync', i });
    P.rng = btn(.215, -.02, .03, .022, '#9a9ea4', { t: 'range', i });
    const bl = tex(64, 16, (c, w, h) => { c.fillStyle = '#b4b7bc'; c.fillRect(0, 0, w, h); c.fillStyle = '#26272b'; c.font = 'bold 8px sans-serif'; c.fillText('START', 2, 11); c.fillText('CUE', 33, 11); c.fillText('SYNC', 49, 11); });
    add(new THREE.PlaneGeometry(.2, .03), new THREE.MeshStandardMaterial({ map: bl, roughness: .4, metalness: .4 }), -.14, TT.h + .001, .198, -Math.PI / 2, 0, 0, tt);
    // the pitch fader
    add(new THREE.BoxGeometry(.016, .004, .2), std('#0a0a0c', .6), .215, TT.h + .002, .1, 0, 0, 0, tt);
    for(let n = -4; n <= 4; n++) add(new THREE.BoxGeometry(.01, .002, .002), std('#333', .5), .195, TT.h + .002, .1 + n * .022, 0, 0, 0, tt);
    P.zeroLed = add(new THREE.BoxGeometry(.006, .004, .006), new THREE.MeshBasicMaterial({ color: '#0a3' }), .192, TT.h + .004, .1, 0, 0, 0, tt);
    P.pitch = add(new THREE.BoxGeometry(.04, .02, .026), std('#2a2b2f', .4), .215, TT.h + .012, .1, 0, 0, 0, tt);
    ctl(add(new THREE.BoxGeometry(.06, .04, .24), hide, .215, TT.h + .012, .1, 0, 0, 0, tt), { t: 'pitch', i });
    add(new THREE.CylinderGeometry(.01, .01, .03, 8), alu, -.22, TT.h + .015, -.17, 0, 0, 0, tt);         // the target light
    deckParts.push(P);
  }
  { // the mixer: two channels and the middle; black, with orange round each channel's EQ
    const mix = group(0, KH, 0, 0, decks); mixParts.g = mix;
    const face = tex(256, 312, (c, w, h) => {
      c.fillStyle = '#2b2c30'; c.fillRect(0, 0, w, h);
      const X = x => (x / MX.w + .5) * w, Z = z => (z / MX.d + .5) * h;
      c.strokeStyle = ORANGE; c.lineWidth = 2;
      for(const s of [-1, 1]){ const x = X(s * .105); c.strokeRect(x - 26, Z(-.155), 52, Z(.03) - Z(-.155)); }
      c.fillStyle = '#e8e4d8'; c.font = 'bold 9px sans-serif'; c.textAlign = 'center';
      for(const s of [-1, 1]){ const x = X(s * .105); [['TRIM', -.2], ['HI', -.145], ['MID', -.1], ['LOW', -.055], ['FILTER', -.01], ['CUE', .045]].forEach(([t, z]) => c.fillText(t, x, Z(z) - 11)); c.fillText(s < 0 ? '1' : '2', x, Z(.225)); }
      c.fillText('MASTER', X(0), Z(-.06) - 11); c.fillText('CUE/MIX', X(0), Z(-.01) - 11); c.fillText('PHONES', X(0), Z(.045) - 9); c.fillText('QUANT', X(0), Z(.09) - 9);
      c.fillStyle = '#16171a'; c.fillRect(X(-.03), Z(-.215), X(.03) - X(-.03), Z(-.085) - Z(-.215));
      c.font = 'bold 15px sans-serif'; c.fillStyle = '#e8e4d8'; c.fillText('HAPPY', X(0) - 16, Z(.165)); c.fillStyle = ORANGE; c.fillText('MIX', X(0) + 24, Z(.165));
      smile(c, X(0) - 52, Z(.162) - 5, 6, ORANGE);
      c.strokeStyle = '#3a3a3e'; c.lineWidth = 1; for(const s of [-1, 1]){ const x = X(s * .105); c.strokeRect(x - 3, Z(.08), 6, Z(.19) - Z(.08)); } c.strokeRect(X(-.08), Z(.205) - 3, X(.08) - X(-.08), 6);
    });
    add(new THREE.BoxGeometry(MX.w, MX.h, MX.d), std('#2b2c30', .45, { metalness: .2 }), 0, MX.h / 2, 0, 0, 0, 0, mix);
    add(new THREE.PlaneGeometry(MX.w - .004, MX.d - .004), new THREE.MeshStandardMaterial({ map: face, roughness: .5, emissive: '#fff', emissiveMap: face, emissiveIntensity: .18 }), 0, MX.h + .001, 0, -Math.PI / 2, 0, 0, mix);
    for(const s of [-1, 1]) add(new THREE.BoxGeometry(.004, .006, MX.d * .8), std(ORANGE, .4, { emissive: ORANGE, emissiveIntensity: .25 }), s * (MX.w / 2 - .004), MX.h - .006, 0, 0, 0, 0, mix); // orange trim down the sides
    const knob = (x, z, c, k, cap = '#45474d', r = .02) => { const kg = group(x, MX.h, z, 0, mix); add(new THREE.CylinderGeometry(r, r * 1.1, .022, 12), std(cap, .4), 0, .011, 0, 0, 0, 0, kg); add(new THREE.TorusGeometry(r * 1.05, .0025, 4, 16), std(ORANGE, .4, { emissive: ORANGE, emissiveIntensity: .3 }), 0, .004, 0, Math.PI / 2, 0, 0, kg); add(new THREE.BoxGeometry(.004, .004, r * .9), std('#f2f0e8', .4, { emissive: '#666' }), 0, .023, -r * .5, 0, 0, 0, kg); ctl(add(new THREE.CylinderGeometry(r * 1.4, r * 1.4, .035, 8), hide, 0, .015, 0, 0, 0, 0, kg), { t: 'knob', c, k }); mixParts.knobs.push({ g: kg, c, k }); return kg; };
    const mbtn = (x, z, col, c, key) => { const m = add(new THREE.BoxGeometry(.04, .012, .022), std(col, .4, { emissive: '#000' }), x, MX.h + .006, z, 0, 0, 0, mix); ctl(add(new THREE.BoxGeometry(.05, .03, .03), hide, x, MX.h + .01, z, 0, 0, 0, mix), c); mixParts.btn[key] = m; return m; };
    for(const c of [0, 1]){ const x = c ? .105 : -.105;
      knob(x, -.2, c, 'trim'); knob(x, -.145, c, 'hi'); knob(x, -.1, c, 'mid'); knob(x, -.055, c, 'lo'); knob(x, -.01, c, 'filt', '#55575e');
      mbtn(x, .045, '#f0b8c4', { t: 'pfl', c }, 'pfl' + c);
      const f = add(new THREE.BoxGeometry(.036, .026, .022), std('#45474d', .4), x, MX.h + .013, .135, 0, 0, 0, mix); add(new THREE.BoxGeometry(.036, .002, .003), std('#f2f0e8', .4), 0, .014, 0, 0, 0, 0, f); mixParts.faders.push({ m: f, c });
      ctl(add(new THREE.BoxGeometry(.06, .04, .14), hide, x, MX.h + .015, .135, 0, 0, 0, mix), { t: 'fader', c });
    }
    for(let n = 0; n < 10; n++) for(const [col, x] of [[0, -.016], [2, 0], [1, .016]]) mixParts.leds[col].push(add(new THREE.BoxGeometry(.01, .003, .008), new THREE.MeshBasicMaterial({ color: '#222' }), x, MX.h + .003, -.095 - n * .0115, 0, 0, 0, mix));
    knob(0, -.06, 'm', 'master', '#55575e'); knob(0, -.01, 'm', 'cuemix', '#55575e');
    mbtn(0, .045, '#3a3a40', { t: 'listen' }, 'listen'); mbtn(0, .09, '#3a3a40', { t: 'quant' }, 'quant');
    xfKnob = add(new THREE.BoxGeometry(.024, .026, .034), std('#45474d', .4), 0, MX.h + .013, .205, 0, 0, 0, mix);
    ctl(add(new THREE.BoxGeometry(.2, .04, .05), hide, 0, MX.h + .015, .205, 0, 0, 0, mix), { t: 'cross' });
  }

  { const lamp = new THREE.PointLight('#ffe2b0', 1.1, 1.45, 2); lamp.position.set(0, KH + .6, .45); decks.add(lamp); } // (a warm light over the decks, so you can see what you're doing)
  /* ---------- playing them ---------- */
  let dbgHit = null, dj = null, djLoading = null, inDecks = false, drag = null, lastDown = { m: null, t: 0 }, statusT = 0, sel = 0;
  const getDJ = async () => { if(!dj){ djLoading ||= import('./dj.js').then(m => m.makeDJ({ duck: E.duck })); dj = await djLoading; } return dj; };
  const picker = document.createElement('input'); picker.type = 'file'; picker.accept = 'audio/*'; let pickFor = 0;
  picker.onchange = async () => { const f = picker.files[0]; picker.value = ''; if(f) loadTrack(pickFor, f); };
  const pick = i => { pickFor = i; picker.click(); };
  async function loadTrack(i, f){ const d = await getDJ(); sel = i; const err = await d.load(i, f, () => hudInfo()); if(err) say(err, 2600); hudInfo(); }
  const fmt = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
  const KEYHELP = touchFirst ? 'Tap a tonearm to load a track · drag the platters, faders and knobs' : 'The decks · ⌨ KEYS (or K) for the shortcuts · Esc to leave';
  const KEYS = [['<kbd>1</kbd> <kbd>2</kbd>', 'Pick deck 1 or 2'], ['<kbd>Space</kbd> · <kbd>C</kbd>', 'Play / pause · cue'], ['<kbd>↑</kbd> <kbd>↓</kbd>', 'Tempo (with Shift: a whole BPM)'],
    ['<kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd>', 'Pitch bend (while held)'], ['<kbd>,</kbd> <kbd>.</kbd>', 'Pitch bend too'], ['<kbd>←</kbd> <kbd>→</kbd>', 'Move through the track (stopped: a beat at a time)'], ['<kbd>Alt</kbd> + <kbd>←</kbd> <kbd>→</kbd>', 'Move a hair at a time'],
    ['<kbd>Ctrl</kbd> + <kbd>←</kbd>', 'Back to the start'], ['<kbd>W</kbd> <kbd>S</kbd>', 'Volume up, down'], ['<kbd>Enter</kbd>', 'Sync'], ['<kbd>Q</kbd>', 'Quantise'],
    ['<kbd>M</kbd>', 'Listen: master / headphones'], ['<kbd>P</kbd>', 'Headphone cue'], ['<kbd>+</kbd> <kbd>−</kbd> or scroll', 'Zoom the waveform'], ['<kbd>K</kbd>', 'Show or hide this'], ['<kbd>Esc</kbd>', 'Leave the decks']];
  function status(){ if(inDecks && E.setBar) E.setBar(KEYHELP); }

  // the waveforms over the decks (and the readouts), in the page itself: sharp, not through the console look
  const hud = document.createElement('div'); hud.className = 'djHud'; hud.hidden = true;
  const hcss = document.createElement('style');
  hcss.textContent = `
  .djHud{position:absolute;inset:0;pointer-events:none;z-index:6;font:600 12px/1.2 "Bricolage Grotesque",system-ui,sans-serif;color:#f2f0e8}
  .djHud[hidden]{display:none}
  .djHud .wv{position:absolute;transform:translate(-50%,-100%);background:rgba(8,8,10,.82);border:2px solid #ffffff22;border-radius:10px;padding:6px 8px;box-shadow:0 8px 24px #0008;pointer-events:auto}
  .djHud .wv.sel{border-color:#f2c21b}
  .djHud .wv .t{display:flex;justify-content:space-between;gap:10px;align-items:baseline}
  .djHud .wv .nm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:60%}
  .djHud .wv .bpm{font:400 22px/1 Anton,Impact,sans-serif}
  .djHud .wv .meta{display:flex;gap:6px;align-items:center;margin-top:2px;opacity:.9;white-space:nowrap;font-size:11px}.djHud .wv .meta .pc{margin-right:auto}
  .djHud .wv .b{padding:1px 6px;border-radius:99px;background:#ffffff1a;font-size:10px;letter-spacing:.05em}
  .djHud .wv .b.on{background:#f2c21b;color:#17171a}.djHud .wv .b.sync.on{background:#5aa0ff}.djHud .wv .b.pfl.on{background:#f0b8c4}
  .djHud canvas{display:block;width:100%;border-radius:5px;margin-top:5px;background:#050506;cursor:pointer}
  .djHud .wv button.b{border:0;font:inherit;font-size:10px;color:inherit;cursor:pointer}
  .djHud .dk{display:grid;grid-template-columns:repeat(5,1fr);gap:3px;margin-top:5px}
  .djHud .dk button{min-width:0;border:0;border-radius:5px;background:#ffffff17;color:#f2f0e8;font:700 10px/1 inherit;padding:5px 4px;cursor:pointer;white-space:nowrap}
  .djHud .dk button:hover{background:#ffffff2e}.djHud .dk button.on{background:#f2c21b;color:#17171a}
  .djHud.learning [data-learn]{outline:2px dashed #ff8a1e;outline-offset:1px}
  .djHud .mid{position:absolute;transform:translate(-50%,0);display:flex;gap:6px;align-items:center;background:rgba(8,8,10,.82);border-radius:99px;padding:5px 10px;pointer-events:auto;white-space:nowrap}
  .djHud .mid select{font:600 11px inherit;max-width:180px}
  .djHud .mid .midi{font:700 10px/1 inherit;padding:5px 8px;border:0;border-radius:99px;background:#ffffff1a;color:#f2f0e8;cursor:pointer;letter-spacing:.04em}.djHud .mid .midi.on{background:#5aa0ff;color:#0b1a33}.djHud .mid .midi.learn{background:#ff8a1e;color:#17171a}
  .djHud .mlearn{position:absolute;left:14px;bottom:14px;background:#17171af0;color:#f2f0e8;border:2px solid #ff8a1e;border-radius:12px;padding:10px 14px;pointer-events:auto;max-width:min(330px,80vw);font-size:12.5px;line-height:1.4;box-shadow:0 8px 24px #000a;text-align:left}
  .djHud .mlearn[hidden]{display:none}.djHud .mlearn b{color:#ff8a1e}.djHud .mlearn .row{display:flex;gap:8px;justify-content:flex-start;margin-top:8px;flex-wrap:wrap}
  .djHud .mlearn button{font:700 11px inherit;padding:6px 12px;border:0;border-radius:99px;background:#ffffff1f;color:#f2f0e8;cursor:pointer}.djHud .mlearn button.go{background:#ff8a1e;color:#17171a}
  .djHud .eq.learning input,.djHud .eq.learning button{outline:2px dashed #ff8a1e;outline-offset:2px}
  .djHud .mid .dkKeysBtn{font:700 10px/1 inherit;padding:5px 8px;border:0;border-radius:99px;background:#ffffff1a;color:#f2f0e8;cursor:pointer;letter-spacing:.04em}.djHud .mid .dkKeysBtn.on{background:#f2c21b;color:#17171a}
  .djHud .dkKeys{position:absolute;right:16px;bottom:16px;width:min(340px,calc(100vw - 32px));max-height:calc(100% - 90px);overflow:auto;pointer-events:auto;background:#140c1ef2;border:1px solid #ffffff22;border-radius:14px;padding:12px 16px 14px;color:#e9dfd2;font-size:13px;box-shadow:0 12px 40px #0008;text-align:left;z-index:2}
  .djHud .dkKeys[hidden]{display:none}.djHud .dkKeys .kh{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:15px}
  .djHud .dkKeys .x{background:none;border:0;color:#e9dfd2;font-size:16px;padding:4px 6px;cursor:pointer}
  .djHud .dkKeys dl{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:0;align-items:baseline}.djHud .dkKeys dt{color:#fff}.djHud .dkKeys dd{margin:0;color:#c9bfb2}
  .djHud .dkKeys kbd{display:inline-block;min-width:1.6em;padding:.05em .4em;border-radius:5px;background:#ffffff1a;border:1px solid #ffffff30;border-bottom-width:2px;font:600 11.5px system-ui,sans-serif;text-align:center;color:#fff}
  .djHud .mid .xfl{font:700 10px/1 inherit;padding:5px 8px;border:0;border-radius:99px;background:#ffffff1a;color:#f2f0e8;cursor:pointer;letter-spacing:.04em}.djHud .mid .xfl.on{background:#ff8a1e;color:#17171a}
  .djHud .eq{position:absolute;transform:translate(-50%,-100%);display:flex;gap:10px;background:rgba(8,8,10,.86);border:2px solid #ff8a1e55;border-radius:10px;padding:6px 8px;pointer-events:auto}
  .djHud .eq .ch{display:grid;gap:3px}.djHud .eq b{font:400 14px/1 Anton,Impact,sans-serif;color:#ff8a1e}
  .djHud .eq label{display:grid;grid-template-columns:38px 78px 34px;align-items:center;gap:4px;font-size:9px;letter-spacing:.05em}
  .djHud .eq input{width:78px;accent-color:#ff8a1e;margin:0;cursor:pointer}
  .djHud .eq button{font:700 8px/1 inherit;padding:3px 0;border-radius:4px;border:0;background:#ffffff1a;color:#f2f0e8;cursor:pointer;letter-spacing:.05em}
  .djHud .eq button.on{background:#ff3a2a;color:#fff}
  .djHud .bpmIn{position:absolute;transform:translate(-50%,-115%);pointer-events:auto;background:#17171a;border:2px solid #f2c21b;border-radius:10px;padding:6px 8px;display:flex;gap:6px;align-items:center;box-shadow:0 8px 20px #000a}
  .djHud .bpmIn input{width:76px;font:400 22px Anton,Impact,sans-serif;background:#000;color:#f2c21b;border:0;border-radius:6px;padding:2px 6px;text-align:right}
  .djHud .bpmIn small{opacity:.7;font-size:10px;max-width:110px;line-height:1.2}
  `;
  document.head.append(hcss); hallEl.append(hud);
  hud.innerHTML = [0, 1].map(i => `<div class="wv" data-d="${i}"><div class="t"><span class="nm">Deck ${i + 1}: drop a track</span><span class="bpm">--.-</span></div>
      <div class="meta"><span class="tm">--:--</span><span class="pc">0.0%</span><button type="button" class="b sync" data-learn="sync:${i}" title="Sync to the other deck">SYNC</button><button type="button" class="b q" data-learn="quant" title="Quantise">Q</button><button type="button" class="b pfl" data-learn="pfl:${i}" title="Headphone cue">🎧</button></div>
      <canvas class="zw" width="340" height="56"></canvas><canvas class="ov" width="340" height="14"></canvas>
      <div class="dk">${[[`start:${i}`, '⏮', 'Back to the start'], [`jump:${i}:-4`, '−4', 'Jump back 4 beats'], [`scrub:${i}:-1`, '◀', 'Back a little (stopped: a beat)'], [`scrub:${i}:1`, '▶', 'On a little (stopped: a beat)'], [`jump:${i}:4`, '+4', 'Jump on 4 beats'],
        [`bend:${i}:-1`, 'BEND −', 'Pitch bend: slower while held'], [`bend:${i}:1`, 'BEND +', 'Pitch bend: faster while held'], [`tempo:${i}:-1`, 'BPM −', 'Tempo down 0.1'], [`tempo:${i}:1`, 'BPM +', 'Tempo up 0.1'], [`range:${i}`, '±', 'Pitch range: 8, 16 or 50%']]
        .map(([k, l, tt]) => `<button type="button" data-learn="${k}" title="${tt}">${l}</button>`).join('')}</div></div>`).join('') +
    `<div class="mid"><span class="lst">LISTENING: MASTER</span><button class="xfl" data-learn="xflock" title="Lock the crossfader in the middle (or unlock it)">🔒 CROSSFADER</button><button class="midi" title="Use a MIDI controller: MIDI Learn links its knobs, faders and buttons to these">🎹 MIDI</button>${touchFirst ? '' : '<button class="dkKeysBtn" title="Keyboard shortcuts (K)" aria-expanded="false">⌨ KEYS</button>'}<span class="split"></span></div><div class="mlearn" hidden></div><div class="dkKeys" hidden role="dialog" aria-label="Keyboard shortcuts for the decks"><div class="kh"><b>Decks: keyboard</b><button class="x" aria-label="Close">✕</button></div><dl>${KEYS.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join('')}</dl></div>` +
    `<div class="eq">${[0, 1].map(c => `<div class="ch" data-c="${c}"><b>${c + 1}</b>${[['hi', 'HI'], ['mid', 'MID'], ['lo', 'LOW'], ['filt', 'FILTER']].map(([k, l]) =>
      `<label><span>${l}</span><input type="range" min="0" max="1" step=".01" data-k="${k}">${k === 'filt' ? '<i></i>' : `<button data-k="${k}" title="Kill (cut it right out)">KILL</button>`}</label>`).join('')}</div>`).join('')}</div>`;
  const wv = [0, 1].map(i => hud.querySelector(`.wv[data-d="${i}"]`));
  wv.forEach((el, i) => { // the big waveform: drag the orange cue marker to move the cue; drag the rest (stopped) to move through the track
    const cv = el.querySelector('.zw'); let g = null;
    const span = () => 8 / (1 + dj.D[i].pitch * dj.D[i].range), tAt = (e, r) => dj.D[i].pos + ((e.clientX - r.left) / r.width - .5) * span();
    cv.addEventListener('pointerdown', e => { if(!dj || !dj.D[i].buf) return; e.preventDefault(); sel = i; const r = cv.getBoundingClientRect(), d = dj.D[i];
      const cx = (d.cue - d.pos) / span() * r.width + r.width / 2;
      g = Math.abs(e.clientX - r.left - cx) < 12 ? { t: 'cue' } : { t: 'track', x: e.clientX, p: d.pos }; cv.setPointerCapture(e.pointerId); if(g.t === 'cue') cv.style.cursor = 'ew-resize'; });
    cv.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect();
      if(!g){ if(dj && dj.D[i].buf){ const d = dj.D[i], cx = (d.cue - d.pos) / span() * r.width + r.width / 2; cv.style.cursor = Math.abs(e.clientX - r.left - cx) < 12 ? 'ew-resize' : dj.D[i].playing ? 'default' : 'grab'; } return; }
      if(g.t === 'cue') dj.setCue(i, tAt(e, r));
      else if(!dj.D[i].playing) dj.seek(i, g.p - (e.clientX - g.x) / r.width * span()); });
    cv.addEventListener('pointerup', () => { g = null; hudInfo(); });
  });
  wv.forEach((el, i) => el.querySelector('.ov').addEventListener('pointerdown', e => { if(!dj || !dj.D[i].buf) return; const r = e.target.getBoundingClientRect(); dj.seek(i, (e.clientX - r.left) / r.width * dj.D[i].buf.duration); sel = i; }));
  let xfLocked = true; // (the crossfader: locked in the middle unless you want it)
  hud.querySelector('.xfl').addEventListener('click', async e => { const btn = e.currentTarget, d = await getDJ(); xfLocked = !xfLocked; if(xfLocked){ d.V.cross = .5; d.apply(); } hudInfo(); btn.blur(); });
  /* ---------- a MIDI controller (Chrome, Edge): MIDI Learn links any knob, fader, button or jog wheel on it to the decks.
     Click MIDI, then Learn; click a control here (on the decks, or an EQ slider); move or press the one on your controller.
     Kept in this browser. Knobs and faders follow it; buttons press; jog wheels push the record round ---------- */
  const MIDI = { access: null, map: load('midimap', {}), learning: false, want: null, jog: {}, names: '' };
  const keysPop = hud.querySelector('.dkKeys'), keysBtn = hud.querySelector('.dkKeysBtn');
  function showDeckKeys(on = keysPop.hidden){ keysPop.hidden = !on; if(keysBtn){ keysBtn.classList.toggle('on', on); keysBtn.setAttribute('aria-expanded', on); } }
  if(keysBtn) keysBtn.addEventListener('click', e => { showDeckKeys(); e.currentTarget.blur(); });
  keysPop.querySelector('.x').addEventListener('click', () => showDeckKeys(false));
  const midiBtn = hud.querySelector('.midi'), mlearn = hud.querySelector('.mlearn');
  const ctlKey = c => c.t === 'knob' ? `knob:${c.c}:${c.k}` : c.t === 'fader' ? `fader:${c.c}` : c.t === 'pfl' ? `pfl:${c.c}` : c.i !== undefined ? `${c.t}:${c.i}` : c.t;
  const CTL_NAME = k => { const [t, a, b] = k.split(':'), deck = n => `deck ${+n + 1}`;
    return t === 'knob' ? (a === 'm' ? { master: 'master volume', cuemix: 'CUE/MIX' }[b] : `channel ${+a + 1} ${{ trim: 'trim', hi: 'HI', mid: 'MID', lo: 'LOW', filt: 'filter' }[b] || b}`)
      : t === 'fader' ? `channel ${+a + 1} volume` : t === 'pfl' ? `channel ${+a + 1} headphone cue` : t === 'cross' ? 'crossfader' : t === 'listen' ? 'master / headphones' : t === 'quant' ? 'quantise'
      : t === 'start' ? `${deck(a)} back to the start` : t === 'jump' ? `${deck(a)} jump ${+b > 0 ? 'on' : 'back'} 4 beats` : t === 'scrub' ? `${deck(a)} ${+b > 0 ? 'on' : 'back'} a little` : t === 'bend' ? `${deck(a)} pitch bend ${+b > 0 ? '+' : '−'}`
      : t === 'tempo' ? `${deck(a)} tempo ${+b > 0 ? 'up' : 'down'}` : t === 'kill' ? `channel ${+a + 1} ${{ hi: 'HI', mid: 'MID', lo: 'LOW' }[b] || b} kill` : t === 'xflock' ? 'crossfader lock'
      : t === 'platter' ? `${deck(a)} jog wheel` : t === 'pitch' ? `${deck(a)} pitch` : t === 'play' ? `${deck(a)} play` : t === 'cue' ? `${deck(a)} cue` : t === 'sync' ? `${deck(a)} sync` : t === 'range' ? `${deck(a)} pitch range` : t === 'load' ? `${deck(a)} load a track` : k; };
  const LEARNABLE = new Set(['knob', 'fader', 'pfl', 'cross', 'listen', 'quant', 'platter', 'pitch', 'play', 'cue', 'sync', 'range']);
  function mlShow(html, buttons = []){
    mlearn.hidden = !html; if(!html) return;
    mlearn.innerHTML = html + (buttons.length ? `<div class="row">${buttons.map(([id, label, go]) => `<button type="button" data-a="${id}"${go ? ' class="go"' : ''}>${label}</button>`).join('')}</div>` : '');
    mlearn.querySelectorAll('[data-a]').forEach(b => b.onclick = e => { e.stopPropagation(); midiAction(b.dataset.a); b.blur(); });
  }
  function midiPanel(){
    const n = Object.keys(MIDI.map).length;
    if(MIDI.learning) return mlShow(MIDI.want ? `Now move or press the control on your controller for <b>${esc(CTL_NAME(MIDI.want))}</b>.` : `<b>MIDI Learn:</b> click a control on the decks or the mixer (or an EQ slider), then move it on your controller. Do as many as you like.`, [['done', 'Done', true]]);
    mlShow(`<b>🎹 ${esc(MIDI.names || 'No controller found yet: plug it in')}</b><br>${n ? `${n} control${n === 1 ? '' : 's'} linked.` : 'Nothing linked yet.'} Use <b>Learn</b> to link knobs, faders, buttons and jog wheels.`,
      [['learn', 'Learn', true], ...(n ? [['clear', 'Clear all']] : []), ['close', 'Close']]);
  }
  function midiAction(a){
    if(a === 'learn'){ MIDI.learning = true; MIDI.want = null; eqEl.classList.add('learning'); hud.classList.add('learning'); midiPanel(); }
    else if(a === 'done'){ MIDI.learning = false; MIDI.want = null; eqEl.classList.remove('learning'); hud.classList.remove('learning'); midiPanel(); }
    else if(a === 'clear'){ MIDI.map = {}; keep('midimap', MIDI.map); midiPanel(); say('MIDI links cleared.', 1600); }
    else if(a === 'close'){ MIDI.learning = false; eqEl.classList.remove('learning'); hud.classList.remove('learning'); mlShow(''); }
    hudInfo();
  }
  function learnTarget(key){ if(!MIDI.learning) return false; MIDI.want = key; if(key === 'cross' && xfLocked){ xfLocked = false; if(dj){ dj.V.cross = .5; dj.apply(); } } midiPanel(); return true; }
  async function midiStart(quiet){
    if(MIDI.access){ if(!quiet) midiPanel(); return; }
    if(!navigator.requestMIDIAccess) return say('This browser can\'t use MIDI controllers: try Chrome or Edge.', 3200);
    try{ MIDI.access = await navigator.requestMIDIAccess(); }catch(e){ return say('No MIDI: the browser wasn\'t allowed to use it.', 3000); }
    const hook = () => { const names = []; for(const inp of MIDI.access.inputs.values()){ inp.onmidimessage = onMidi; names.push(inp.name); } MIDI.names = names.join(', '); hudInfo(); if(!mlearn.hidden) midiPanel(); };
    MIDI.access.onstatechange = hook; hook(); keep('midion', true); await getDJ(); if(!quiet) midiPanel();
  }
  midiBtn.addEventListener('click', e => { e.currentTarget.blur(); if(!mlearn.hidden && !MIDI.learning) return mlShow(''); midiStart(); });
  function onMidi(e){
    const [st, d1, d2 = 0] = e.data, type = st & 0xf0, ch = st & 0x0f;
    if(type !== 0x90 && type !== 0x80 && type !== 0xb0) return;
    const id = `${type === 0xb0 ? 'cc' : 'n'}:${ch}:${d1}`, on = type === 0x90 && d2 > 0;
    if(MIDI.learning && MIDI.want){ if(type === 0x80 || (type === 0x90 && !on)) return; // (learn on the press or the move)
      for(const k of Object.keys(MIDI.map)) if(MIDI.map[k] === MIDI.want) delete MIDI.map[k]; // (one control each)
      MIDI.map[id] = MIDI.want; keep('midimap', MIDI.map); say(`Linked: ${CTL_NAME(MIDI.want)}`, 1400); MIDI.want = null; midiPanel(); return; }
    const key = MIDI.map[id]; if(!key || !dj) return;
    const [t, a, b] = key.split(':'), i = +a;
    const isCC = type === 0xb0, v = d2 / 127, press = isCC ? d2 >= 64 : on, release = isCC ? d2 < 64 : !on;
    if(t === 'knob'){ setV({ c: a === 'm' ? 'm' : i, k: b }, v); }
    else if(t === 'fader'){ dj.V[i].fader = v; dj.apply(); }
    else if(t === 'cross'){ if(xfLocked){ xfLocked = false; } dj.V.cross = v; dj.apply(); }
    else if(t === 'pitch'){ if(isCC) dj.setPitch(i, v * 2 - 1); } // (top of the fader slower, bottom faster: like a turntable)
    else if(t === 'platter'){ // a jog wheel: it says how far it turned, not where it is
      const delta = isCC ? (d2 >= 56 && d2 <= 72 ? d2 - 64 : d2 < 64 ? d2 : d2 - 128) : 0; if(!delta) return;
      const d = dj.D[i]; if(d.playing){ dj.bend(i, Math.max(-.2, Math.min(.2, delta * .012))); clearTimeout(MIDI.jog[i]); MIDI.jog[i] = setTimeout(() => dj.bend(i, 0), 70); } else { dj.scrub(i, delta * .012); d.angle += delta * .03; }
    }
    else if(t === 'cue'){ if(press) dj.cueDown(i); else if(release) dj.cueUp(i); }
    else if(['start', 'jump', 'scrub', 'bend', 'tempo', 'kill', 'xflock'].includes(t)){ if(press) deckAct(key, true); else if(release && t === 'bend') deckAct(key, false); }
    else if(press){ if(t === 'play') dj.play(i); else if(t === 'sync') dj.sync(i); else if(t === 'range') dj.range(i); else if(t === 'pfl') dj.pfl(i); else if(t === 'listen') dj.toggleListen(); else if(t === 'quant') dj.quantize = !dj.quantize; }
    if(t === 'play' || t === 'cue' || t === 'sync' || t === 'pitch' || t === 'platter' || t === 'range') sel = i; else if(t === 'fader' || t === 'pfl' || (t === 'knob' && a !== 'm')) sel = i;
  }
  // the deck buttons in the waveform panels (and SYNC, Q, 🎧): click (hold, for the bends), or a controller's button
  function deckAct(key, down){
    if(!dj) return; const [t, a, b] = key.split(':'), i = +a, d = dj.D[i];
    if(t === 'bend'){ dj.bend(i, down ? (+b > 0 ? BEND : -BEND) : 0, true); hudBtn(key, down); return; }
    if(!down) return;
    if(i === 0 || i === 1) sel = i;
    if(t === 'start') dj.start(i);
    else if(t === 'jump'){ if(d.bpm) dj.scrub(i, +b * 60 / d.bpm); }
    else if(t === 'scrub'){ if(d.playing) dj.scrub(i, +b * .25); else if(!d.bpm) dj.scrub(i, +b * .01); else { const p = 60 / d.bpm, n = (d.pos - d.beat0) / p, to = +b > 0 ? Math.floor(n + 1e-3) + 1 : Math.ceil(n - 1e-3) - 1; dj.seek(i, d.beat0 + to * p); } }
    else if(t === 'tempo'){ if(d.bpm) dj.setBpm(i, dj.bpmNow(i) + +b * .1); else dj.setPitch(i, d.pitch + +b * .01); }
    else if(t === 'range') dj.range(i);
    else if(t === 'sync') dj.sync(i);
    else if(t === 'pfl') dj.pfl(i);
    else if(t === 'quant') dj.quantize = !dj.quantize;
    else if(t === 'kill'){ const btn = hud.querySelector(`.eq .ch[data-c="${a}"] button[data-k="${b}"]`); if(btn) btn.click(); }
    else if(t === 'xflock') hud.querySelector('.xfl').click();
    hudInfo();
  }
  const hudBtn = (key, on) => { const el = hud.querySelector(`[data-learn="${key}"]`); if(el) el.classList.toggle('on', on); };
  hud.querySelectorAll('.wv [data-learn]').forEach(el => {
    const key = el.dataset.learn, hold = key.startsWith('bend:');
    el.addEventListener('pointerdown', async e => { if(MIDI.learning) return; e.preventDefault(); await getDJ(); deckAct(key, true); if(hold) el.setPointerCapture(e.pointerId); });
    if(hold){ el.addEventListener('pointerup', () => deckAct(key, false)); el.addEventListener('pointercancel', () => deckAct(key, false)); }
  });
  // MIDI Learn: anything in the panels with data-learn (and the EQ's sliders and KILLs) can be picked
  hud.addEventListener('click', e => { if(MIDI.learning && e.target.closest('[data-learn], .eq button')){ e.preventDefault(); e.stopPropagation(); } }, true); // (picking it, not pressing it)
  hud.addEventListener('pointerdown', e => { if(!MIDI.learning) return; const el = e.target.closest('[data-learn]'); if(!el) return; e.preventDefault(); e.stopPropagation(); learnTarget(el.dataset.learn); }, true);
  const midEl = hud.querySelector('.mid'), eqEl = hud.querySelector('.eq'), killed = [{}, {}];
  // the EQ (and filter) as sliders: drag them, double-click for the middle, KILL to cut a band out (and again to put it back)
  eqEl.addEventListener('pointerdown', e => { if(!MIDI.learning) return; const el = e.target.closest('input, button'); if(!el) return; e.preventDefault(); e.stopPropagation(); learnTarget(`${el.tagName === 'BUTTON' ? 'kill' : 'knob'}:${+el.closest('.ch').dataset.c}:${el.dataset.k}`); }, true);
  eqEl.querySelectorAll('input').forEach(inp => { const c = +inp.closest('.ch').dataset.c, k = inp.dataset.k;
    inp.addEventListener('input', async () => { const d = await getDJ(); d.V[c][k] = +inp.value; killed[c][k] = undefined; d.apply(); hudInfo(); });
    inp.addEventListener('dblclick', async () => { const d = await getDJ(); d.V[c][k] = .5; killed[c][k] = undefined; d.apply(); hudInfo(); });
    inp.addEventListener('pointerup', () => setTimeout(() => inp.blur(), 0)); inp.addEventListener('change', () => inp.blur()); }); // (so the keys go back to the decks)
  eqEl.querySelectorAll('button').forEach(b => { const c = +b.closest('.ch').dataset.c, k = b.dataset.k;
    b.addEventListener('click', async () => { const d = await getDJ(); if(killed[c][k] !== undefined){ d.V[c][k] = killed[c][k]; killed[c][k] = undefined; } else { killed[c][k] = d.V[c][k]; d.V[c][k] = 0; } d.apply(); hudInfo(); b.blur(); }); });
  function hudInfo(){
    if(!dj) return;
    dj.D.forEach((d, i) => { const el = wv[i];
      el.classList.toggle('sel', sel === i);
      el.querySelector('.nm').textContent = d.loading ? 'Loading…' : d.name ? `${i + 1}: ${d.name}` : `Deck ${i + 1}: drop a track`;
      el.querySelector('.bpm').textContent = d.bpm ? dj.bpmNow(i).toFixed(1) : d.buf ? '…' : '--.-';
      const pv = Math.round(d.pitch * d.range * 1000) / 10; el.querySelector('.pc').textContent = `${pv > 0 ? '+' : ''}${pv ? pv.toFixed(1) : '0.0'}% (±${Math.round(d.range * 100)})`;
      el.querySelector('.tm').textContent = d.buf ? `${fmt(d.pos)} / -${fmt(d.buf.duration - d.pos)}` : '--:--';
      el.querySelector('.sync').classList.toggle('on', d.sync); el.querySelector('.q').classList.toggle('on', dj.quantize); el.querySelector('.pfl').classList.toggle('on', d.pfl);
    });
    eqEl.addEventListener('pointerdown', e => { if(!MIDI.learning) return; const el = e.target.closest('input, button'); if(!el) return; e.preventDefault(); e.stopPropagation(); learnTarget(`${el.tagName === 'BUTTON' ? 'kill' : 'knob'}:${+el.closest('.ch').dataset.c}:${el.dataset.k}`); }, true);
  eqEl.querySelectorAll('input').forEach(inp => { const c = +inp.closest('.ch').dataset.c, k = inp.dataset.k; if(document.activeElement !== inp) inp.value = dj.V[c][k]; });
    eqEl.querySelectorAll('button').forEach(b => { const c = +b.closest('.ch').dataset.c; b.classList.toggle('on', dj.V[c][b.dataset.k] <= .02); });
    { const b = midEl.querySelector('.xfl'); b.classList.toggle('on', xfLocked); b.textContent = xfLocked ? '🔒 CROSSFADER' : '🔓 CROSSFADER'; }
    midiBtn.classList.toggle('on', !!(MIDI.access && MIDI.names)); midiBtn.classList.toggle('learn', MIDI.learning); midiBtn.textContent = MIDI.access && MIDI.names ? '🎹 MIDI ✓' : '🎹 MIDI';
    midEl.querySelector('.lst').textContent = dj.split ? '🎧 HEADPHONES ON THEIR OWN OUTPUT' : `LISTENING: ${dj.listen === 'master' ? 'MASTER' : 'HEADPHONES'}`;
  }
  function splitPicker(){ // headphones on their own output, where the browser can (Chrome, Edge)
    const sp = midEl.querySelector('.split'); if(!dj || !dj.canSplit || sp.dataset.done) return; sp.dataset.done = 1;
    navigator.mediaDevices.enumerateDevices().then(list => {
      const outs = list.filter(d => d.kind === 'audiooutput' && d.deviceId !== 'default' && d.deviceId !== 'communications'); if(!outs.length) return;
      sp.innerHTML = `<select title="Send the headphone mix to another output (your headphones)"><option value="">🎧 Headphones: same output</option>${outs.map(o => `<option value="${o.deviceId}">${esc(o.label || 'Output ' + o.deviceId.slice(0, 4))}</option>`).join('')}</select>`;
      sp.querySelector('select').onchange = async e => { try{ await dj.phonesDevice(e.target.value); }catch(err){ say("Couldn't use that output.", 2400); } hudInfo(); };
    }).catch(() => {});
  }
  const proj = new THREE.Vector3();
  const toScreen = (obj, x, y, z) => { proj.set(x, y, z); obj.localToWorld(proj); proj.project(E.eye()); const r = hallEl.getBoundingClientRect(); return { x: (proj.x + 1) / 2 * r.width, y: (1 - proj.y) / 2 * r.height }; };
  function placeHud(){
    const W = hallEl.clientWidth;
    if(W < 700){ // (narrow screens: the two waveforms one above the other, over the decks)
      const top = toScreen(decks, 0, KH + TT.h, -TT.d / 2).y - 10, w = Math.min(380, W - 16);
      wv.forEach((el, i) => { el.style.width = w + 'px'; el.style.left = W / 2 + 'px'; el.style.top = (top - (1 - i) * (el.offsetHeight + 6)) + 'px'; });
    } else { const ab = document.getElementById('hallActBar'), barB = ab && !ab.hidden ? ab.getBoundingClientRect().bottom - hallEl.getBoundingClientRect().top : 0; deckParts.forEach((P, i) => { const a = toScreen(P.tt, 0, TT.h + .05, -TT.d / 2 - .02), l = toScreen(P.tt, -TT.w / 2, TT.h, -TT.d / 2), r = toScreen(P.tt, TT.w / 2, TT.h, -TT.d / 2); const el = wv[i];
      const w = Math.max(250, Math.min(420, r.x - l.x)), hh = el.offsetHeight || 110, H = hallEl.clientHeight;
      const x = i ? Math.max(W / 2 + w / 2 + 6, Math.min(W - w / 2 - 8, a.x)) : Math.min(W / 2 - w / 2 - 6, Math.max(w / 2 + 8, a.x)); // (zoomed in: kept on screen, either side)
      el.style.left = x + 'px'; el.style.top = Math.max(barB + hh + 8, Math.min(H * .5, a.y)) + 'px'; el.style.width = w + 'px'; }); }
    const m = toScreen(mixParts.g, 0, MX.h, MX.d / 2 + .02); midEl.style.left = m.x + 'px'; midEl.style.top = (m.y + 6) + 'px';
    eqEl.style.left = m.x + 'px'; eqEl.style.top = Math.min(hallEl.clientHeight - 8, m.y + 6 + midEl.offsetHeight + 6 + eqEl.offsetHeight) + 'px'; // (under the mixer)
    if(bpmIn.el){ const p = toScreen(deckParts[bpmIn.i].tt, .215, TT.h + .03, .1); bpmIn.el.style.left = p.x + 'px'; bpmIn.el.style.top = p.y + 'px'; }
  }
  function drawWaves(){
    dj.D.forEach((d, i) => {
      const cv = wv[i].querySelector('.zw'), c = cv.getContext('2d'), w = cv.width, h = cv.height; c.fillStyle = '#050506'; c.fillRect(0, 0, w, h);
      if(d.peaks){ const span = 8 / (1 + d.pitch * d.range), per = d.peaks.per; // (the same stretch of real time on both decks: matched tempos look the same)
        for(let x = 0; x < w; x++){ const t = d.pos + (x / w - .5) * span, k = Math.floor(t * per); if(k < 0 || k >= d.peaks.n) continue; const v = d.peaks.max[k] * h * .46, lo = d.peaks.low[k]; c.fillStyle = i ? `rgb(255,${Math.round(80 + 130 * (1 - lo))},${Math.round(160 + 70 * (1 - lo))})` : `rgb(242,${Math.round(140 + 100 * (1 - lo))},${Math.round(30 + 130 * (1 - lo))})`; c.fillRect(x, h / 2 - v, 1, v * 2); }
        if(d.bpm){ const beat = 60 / d.bpm; let n = Math.ceil((d.pos - span / 2 - d.beat0) / beat); for(let t = d.beat0 + n * beat; t < d.pos + span / 2; t += beat, n++){ const x = (t - d.pos) / span * w + w / 2; c.fillStyle = n % 4 === 0 ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.18)'; c.fillRect(x, 0, n % 4 === 0 ? 2 : 1, h); } }
        if(d.buf){ const x = (d.cue - d.pos) / span * w + w / 2; c.fillStyle = '#ff8a1e'; c.fillRect(x - 1, 0, 2, h); c.beginPath(); c.moveTo(x - 7, 0); c.lineTo(x + 7, 0); c.lineTo(x, 9); c.fill(); c.beginPath(); c.moveTo(x - 7, h); c.lineTo(x + 7, h); c.lineTo(x, h - 9); c.fill(); } }
      c.fillStyle = '#fff'; c.fillRect(w / 2 - 1, 0, 2, h);
      const ov = wv[i].querySelector('.ov'), o = ov.getContext('2d'), ow = ov.width, oh = ov.height; o.fillStyle = '#050506'; o.fillRect(0, 0, ow, oh);
      if(d.peaks && d.buf){ for(let x = 0; x < ow; x++){ const k = Math.floor(x / ow * d.peaks.n), v = d.peaks.max[k] * oh * .48; o.fillStyle = i ? '#a8507a' : '#a8863a'; o.fillRect(x, oh / 2 - v, 1, v * 2); } const px = d.pos / d.buf.duration * ow; o.fillStyle = 'rgba(0,0,0,.5)'; o.fillRect(0, 0, px, oh); o.fillStyle = '#fff'; o.fillRect(px - 1, 0, 2, oh); }
    });
  }
  // click the pitch fader (without dragging it): type a tempo, or ↑ ↓ it
  const bpmIn = { el: null, i: 0 };
  function openBpm(i){
    closeBpm(); if(!dj || !dj.D[i].bpm) return say('Load a track first: its tempo shows up here.', 2400);
    const el = document.createElement('div'); el.className = 'bpmIn';
    el.innerHTML = `<input inputmode="decimal" value="${dj.bpmNow(i).toFixed(1)}"><small>BPM · ↑ ↓ (shift: ×10) · Enter · Esc</small>`; hud.append(el); bpmIn.el = el; bpmIn.i = i; placeHud();
    const inp = el.querySelector('input'); setTimeout(() => { inp.focus(); inp.select(); }, 20);
    inp.addEventListener('keydown', e => {
      e.stopPropagation();
      if(e.key === 'ArrowUp' || e.key === 'ArrowDown'){ e.preventDefault(); const v = (parseFloat(inp.value) || dj.bpmNow(i)) + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 1 : .1); dj.setBpm(i, v); inp.value = dj.bpmNow(i).toFixed(1); hudInfo(); }
      else if(e.key === 'Enter'){ e.preventDefault(); const v = parseFloat(inp.value); if(v > 20 && v < 400) dj.setBpm(i, v); hudInfo(); closeBpm(); }
      else if(e.key === 'Escape'){ e.preventDefault(); closeBpm(); }
    });
    inp.addEventListener('blur', () => setTimeout(closeBpm, 150));
  }
  function closeBpm(){ if(bpmIn.el){ bpmIn.el.remove(); bpmIn.el = null; } }

  const up = new THREE.Vector3(0, 1, 0), plane = new THREE.Plane(), hitP = new THREE.Vector3();
  const localOnPlane = (ev, y, parent) => { parent.updateMatrixWorld(); plane.setFromNormalAndCoplanarPoint(up, parent.localToWorld(new THREE.Vector3(0, y, 0))); return ev.ray.ray.intersectPlane(plane, hitP) ? parent.worldToLocal(hitP.clone()) : null; };
  const hitCtl = ev => { const hs = ev.ray.intersectObjects(ctls, false), h = hs.find(x => x.object.userData.ctl.t !== 'load') || hs[0]; return h ? { m: h.object, c: h.object.userData.ctl } : null; }; // (the tonearm only when nothing else is there)
  const platAng = (ev, i) => { const P = deckParts[i], lp = localOnPlane(ev, TT.h + .03, P.tt); return lp ? Math.atan2(lp.z + .01, lp.x + .05) : null; };
  const getV = c => c.c === 'm' ? dj.V[c.k] : dj.V[c.c][c.k];
  const setV = (c, v) => { v = Math.max(0, Math.min(1, v)); if(c.c === 'm') dj.V[c.k] = v; else dj.V[c.c][c.k] = v; dj.apply(); };
  const DEF = { master: .8, cuemix: 0 };
  async function down(ev){
    const h = hitCtl(ev); dbgHit = h && h.c; if(!h) return; if(MIDI.learning && LEARNABLE.has(h.c.t)){ learnTarget(ctlKey(h.c)); return; } const c = h.c, d = await getDJ(); splitPicker();
    const dbl = lastDown.m === h.m && performance.now() - lastDown.t < 320; lastDown = { m: h.m, t: performance.now() };
    if(c.i !== undefined) sel = c.i; if(typeof c.c === 'number') sel = c.c;
    if(c.t === 'play') d.play(c.i);
    else if(c.t === 'cue'){ d.cueDown(c.i); drag = { t: 'cue', i: c.i }; }
    else if(c.t === 'sync') d.sync(c.i);
    else if(c.t === 'range') d.range(c.i);
    else if(c.t === 'load') pick(c.i);
    else if(c.t === 'pfl') d.pfl(c.c);
    else if(c.t === 'listen') d.toggleListen();
    else if(c.t === 'quant') d.quantize = !d.quantize;
    else if(c.t === 'platter'){ if(!d.D[c.i].buf) return pick(c.i); drag = { t: 'platter', i: c.i, a: platAng(ev, c.i), tm: performance.now() }; }
    else if(c.t === 'pitch'){ if(dbl){ d.setPitch(c.i, 0); return; } drag = { t: 'pitch', i: c.i, x: ev.x, y: ev.y, moved: false }; }
    else if(c.t === 'knob'){ if(dbl){ setV(c, DEF[c.k] ?? .5); return; } drag = { t: 'knob', c, y0: ev.y, v0: getV(c) }; }
    else if(c.t === 'fader'){ if(dbl){ d.V[c.c].fader = .85; d.apply(); return; } drag = { t: 'fader', c: c.c }; move(ev); }
    else if(c.t === 'cross'){ if(xfLocked){ say('The crossfader is locked in the middle: unlock it under the mixer.', 2200); return; } if(dbl){ d.V.cross = .5; d.apply(); return; } drag = { t: 'cross' }; move(ev); }
    hudInfo();
  }
  function move(ev){
    if(!drag){ const h = hitCtl(ev); return h ? (h.c.t === 'platter' ? 'grab' : h.c.t === 'knob' ? 'ns-resize' : 'pointer') : null; }
    if(!dj) return;
    if(drag.t === 'pitch'){ if(!drag.moved && Math.hypot(ev.x - drag.x, ev.y - drag.y) < 4) return 'pointer'; drag.moved = true; const lp = localOnPlane(ev, TT.h + .012, deckParts[drag.i].tt); if(lp) dj.setPitch(drag.i, (lp.z - .1) / .088); }
    else if(drag.t === 'fader'){ const lp = localOnPlane(ev, MX.h + .013, mixParts.g); if(lp){ dj.V[drag.c].fader = Math.max(0, Math.min(1, (.19 - lp.z) / .11)); dj.apply(); } }
    else if(drag.t === 'cross'){ const lp = localOnPlane(ev, MX.h + .013, mixParts.g); if(lp){ dj.V.cross = Math.max(0, Math.min(1, (lp.x + .07) / .14)); dj.apply(); } }
    else if(drag.t === 'knob'){ setV(drag.c, drag.v0 + (drag.y0 - ev.y) / 160); }
    else if(drag.t === 'platter'){ // push it round: nudge it (playing) or move through the track (stopped)
      const a = platAng(ev, drag.i); if(a === null || drag.a === null){ drag.a = a; return 'grabbing'; }
      let da = a - drag.a; if(da > Math.PI) da -= 2 * Math.PI; if(da < -Math.PI) da += 2 * Math.PI; da = -da; // (clockwise, from above, is forwards)
      const now = performance.now(), dt = Math.max(8, now - drag.tm) / 1000; drag.a = a; drag.tm = now;
      const d = dj.D[drag.i]; if(d.playing) dj.bend(drag.i, Math.max(-.25, Math.min(.25, da / dt / 3.49 * .5))); else { dj.scrub(drag.i, da / (2 * Math.PI) * 1.8); d.angle += da; }
    }
    return 'grabbing';
  }
  function upH(){ if(!drag || !dj) return (drag = null); if(drag.t === 'cue') dj.cueUp(drag.i); if(drag.t === 'platter') dj.bend(drag.i, 0); if(drag.t === 'pitch' && !drag.moved) openBpm(drag.i); drag = null; hudInfo(); }
  // Shift + scroll (or pinch, on a trackpad): in for a closer look at whatever's under the pointer, and back out
  let zoom = 1, camHome = null, camTo = null;
  const deckTop = new THREE.Vector3();
  function zoomAt(ev, dir){
    const cam = E.view && E.view(); if(!cam || !camHome) return;
    const zNew = Math.max(.32, Math.min(1, zoom * (dir > 0 ? 1.15 : 1 / 1.15))); if(zNew === zoom) return;
    if(zNew >= .999){ zoom = 1; camTo = camHome.clone(); return; }
    const lp = localOnPlane(ev, KH + .09, decks); if(!lp) return; const H = decks.localToWorld(lp.clone());
    const from = camTo || cam.pos; camTo = H.clone().add(from.clone().sub(H).multiplyScalar(zNew / zoom)); zoom = zNew;
  }
  function wheel(ev){ const dy = ev.e.deltaY || ev.e.deltaX; // (macOS turns Shift + scroll sideways)
    const h = hitCtl(ev);
    if(ev.e.shiftKey || ev.e.ctrlKey || !h){ zoomAt(ev, Math.sign(dy)); return; } // (Shift, a pinch, or scrolling anywhere that isn't a control: zoom)
    if(!dj) return; const s = Math.sign(dy);
    if(h.c.t === 'knob') setV(h.c, getV(h.c) - s * .03); else if(h.c.t === 'fader'){ dj.V[h.c.c].fader = Math.max(0, Math.min(1, dj.V[h.c.c].fader - s * .03)); dj.apply(); } else if(h.c.t === 'pitch') dj.setPitch(h.c.i, dj.D[h.c.i].pitch + s * .02); else if(h.c.t === 'cross' && !xfLocked){ dj.V.cross = Math.max(0, Math.min(1, dj.V.cross + s * .03)); dj.apply(); } }
  // the keys: 1 / 2 pick the deck the rest work on
  const held = new Set(), BEND = .01; let bending = false;
  function key(e, isDown){
    if(e.code === 'KeyK'){ if(isDown && !e.repeat) showDeckKeys(); return true; }
    if(!dj) return false; const k = e.code, d = dj.D[sel];
    if(!isDown){ held.delete(k); if(k === 'KeyC') dj.cueUp(sel); if(['Comma', 'Period', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(k) && bending){ bending = false; dj.bend(sel, 0, true); } hudInfo(); return ['KeyC', 'Comma', 'Period'].includes(k); }
    const first = !held.has(k); held.add(k);
    if(k === 'Digit1' || k === 'Numpad1') sel = 0;
    else if(k === 'Digit2' || k === 'Numpad2') sel = 1;
    else if(k === 'Space'){ if(first) dj.play(sel); }
    else if(k === 'KeyC'){ if(first) dj.cueDown(sel); }
    else if(k === 'ArrowUp' || k === 'ArrowDown'){ const s = k === 'ArrowDown' ? 1 : -1; if(d.bpm) dj.setBpm(sel, dj.bpmNow(sel) + s * (e.shiftKey ? 1 : .1)); else dj.setPitch(sel, d.pitch + s * .01); } // (like the fader: towards you is faster)
    else if((k === 'ArrowLeft' || k === 'ArrowRight') && (e.ctrlKey || e.metaKey)){ if(k === 'ArrowLeft' && first) dj.start(sel); }   // (back to the very start)
    else if((k === 'ArrowLeft' || k === 'ArrowRight') && e.shiftKey){ if(first){ bending = true; dj.bend(sel, k === 'ArrowRight' ? BEND : -BEND, true); } } // (pitch bend, while held: eases to 1% slower / faster)
    else if(k === 'ArrowLeft' || k === 'ArrowRight'){ // playing: move through it; stopped: a beat at a time (Alt: a hair at a time), to find where to put the cue
      const s = k === 'ArrowRight' ? 1 : -1;
      if(d.playing) dj.scrub(sel, s * .25);
      else if(e.altKey || !d.bpm) dj.scrub(sel, s * .01);
      else { const p = 60 / d.bpm, n = (d.pos - d.beat0) / p, to = s > 0 ? Math.floor(n + 1e-3) + 1 : Math.ceil(n - 1e-3) - 1; dj.seek(sel, d.beat0 + to * p); }
    }
    else if(k === 'KeyW' || k === 'KeyS'){ dj.V[sel].fader = Math.max(0, Math.min(1, dj.V[sel].fader + (k === 'KeyW' ? .05 : -.05))); dj.apply(); }
    else if(k === 'Enter' || k === 'NumpadEnter'){ if(first) dj.sync(sel); }
    else if(k === 'KeyQ'){ if(first) dj.quantize = !dj.quantize; }
    else if(k === 'KeyP'){ if(first) dj.pfl(sel); }
    else if(k === 'KeyM' || k === 'KeyH'){ if(first) dj.toggleListen(); }
    else if(k === 'KeyR'){ if(first) dj.range(sel); }
    else if(k === 'Equal' || k === 'NumpadAdd' || k === 'Minus' || k === 'NumpadSubtract'){ const r = hallEl.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(0, 0), E.eye()); zoomAt({ ray: { ray: ray.ray } }, k === 'Equal' || k === 'NumpadAdd' ? -1 : 1); } // (+ / -: zoom, on the middle of the view)
    else if(k === 'Comma' || k === 'Period'){ if(first){ bending = true; dj.bend(sel, k === 'Period' ? BEND : -BEND, true); } }
    else return false;
    hudInfo(); return true;
  }
  function drop(e, ev){ const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if(f) loadTrack(ev.x < innerWidth / 2 ? 0 : 1, f); } // (the left half of the screen is deck 1)
  async function openDecks(){
    await getDJ(); inDecks = true; hud.hidden = false; hudInfo(); splitPicker();
    if(load('midion', false)) midiStart(true); // (a controller you've used before: straight back on)
    decks.updateMatrixWorld();
    const k = Math.max(1, 1.8 / (innerWidth / innerHeight)); // (narrow screens: further back, so both decks fit)
    zoom = 1; camTo = null; camHome = decks.localToWorld(new THREE.Vector3(0, KH + 1.12 * k, .4 * k));
    E.focus({ pos: camHome.clone(), yaw: decks.rotation.y, pitch: -1.22, text: () => KEYHELP, down, move, up: upH, wheel, key, drop, onClose: () => { inDecks = false; hud.hidden = true; showDeckKeys(false); closeBpm(); upH(); MIDI.learning = false; MIDI.want = null; eqEl.classList.remove('learning'); hud.classList.remove('learning'); mlShow(''); } });
    setTimeout(status, 950);
  }
  thing('decks', decks, 'to DJ', openDecks, { r: 2.2, pos: () => decks.localToWorld(wp.set(0, 0, .3)) });
  function updateDecks(dt){
    if(!dj) return;
    dj.tick(dt, inDecks); dj.setRoom(Math.max(.08, Math.min(1, 1.15 - dist(decks.getWorldPosition(wp)) / 16)));
    dj.D.forEach((d, i) => { const P = deckParts[i];
      P.plat.rotation.y = -d.angle;
      P.pitch.position.z = .1 + d.pitch * .088;
      P.zeroLed.material.color.set(Math.abs(d.pitch) < .002 ? '#3f6' : '#031');
      P.cue.material.emissive.set(d.previewing || (!d.playing && d.buf && Math.abs(d.pos - d.cue) < .02) ? '#a05a00' : '#000');
      P.playLed.material.color.set(d.playing ? '#f33' : '#400');
      P.sync.material.emissive.set(d.sync ? '#2a6aff' : '#000');
      P.rng.material.emissive.set(d.range > .1 ? (d.range > .3 ? '#a02020' : '#806000') : '#000');
      P.arm.rotation.y = d.buf ? -(.25 + Math.min(1, d.pos / d.buf.duration) * .3) : 0; // (on the record, moving in as it plays)
    });
    for(const k of mixParts.knobs) k.g.rotation.y = -((k.c === 'm' ? dj.V[k.k] : dj.V[k.c][k.k]) - .5) * 4.7;
    for(const f of mixParts.faders) f.m.position.z = .19 - dj.V[f.c].fader * .11;
    xfKnob.position.x = -.07 + dj.V.cross * .14;
    for(const c of [0, 1]) mixParts.btn['pfl' + c].material.emissive.set(dj.D[c].pfl ? '#a04060' : '#000');
    mixParts.btn.listen.material.emissive.set(dj.listen === 'phones' ? '#b05000' : '#000'); mixParts.btn.quant.material.emissive.set(dj.quantize ? '#806000' : '#000');
    const lv = dj.levels(); lv.forEach((v, c) => mixParts.leds[c].forEach((m, n) => m.material.color.set(v * 10 > n ? (n > 7 ? '#ff4a3a' : n > 5 ? '#f2c21b' : '#3fb950') : '#222')));
    if(inDecks && camTo){ const cam = E.view && E.view(); if(cam){ cam.pos.lerp(camTo, 1 - Math.exp(-dt * 12)); if(zoom === 1 && cam.pos.distanceTo(camTo) < 1e-3) camTo = null; } }
    if(inDecks){ placeHud(); drawWaves(); statusT -= dt; if(statusT <= 0){ statusT = .2; hudInfo(); } }
  }

  /* ---------- the computers on the desks: a little desktop of our own (pc.js): the browser, the email, Muddy, the bin ---------- */
  let pc = null, pcLoading = null;
  async function openPC(){ pcLoading ||= import('./pc.js').then(m => m.makePC({ openOv, ov: E.ov, say, esc })); pc = await pcLoading; pc.open(); }
  (office.monitors || []).forEach((m, i) => { const at = new THREE.Vector3(m.x, (m.y || .75) + .3, m.z); thing('pc:' + i, null, 'to use the computer', openPC, { r: 1.15, pos: () => at }); });

  /* ---------- the photocopiers, and the noticeboard the copies go up on ---------- */
  const board = group(office.OFFICE.x0 + .015, 1.55, 8.5, Math.PI / 2);
  { const cork = paint(256, 160, (c, w, h) => { c.fillStyle = '#b98a52'; c.fillRect(0, 0, w, h); for(let i = 0; i < 2500; i++){ c.fillStyle = Math.random() < .5 ? 'rgba(80,50,20,.25)' : 'rgba(255,230,180,.18)'; c.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } });
    add(new THREE.BoxGeometry(1.52, .98, .03), std('#7a5a32', .6), 0, 0, 0, 0, 0, 0, board);
    add(new THREE.PlaneGeometry(1.44, .9), std('#ffffff', .95, { map: cork }), 0, 0, .016, 0, 0, 0, board);
    const ttl = paint(256, 48, (c, w, h) => { c.fillStyle = '#f6f4ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#17171a'; c.font = '700 26px "Comic Sans MS", cursive'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('COPIES OF THE WEEK', w / 2, h / 2 + 1); });
    add(new THREE.PlaneGeometry(.5, .09), std('#ffffff', .9, { map: ttl }), -.4, .36, .02, 0, 0, .03, board);
  }
  const pinned = [];
  function pinUp(list){
    for(const m of pinned) board.remove(m); pinned.length = 0;
    list.slice(-6).forEach((src, i) => {
      // (landscape, the right way up; the first few were pinned up turned on their side: those get turned back)
      const t = new THREE.TextureLoader().load(src, tx => { if(tx.image && tx.image.height > tx.image.width){ tx.center.set(.5, .5); tx.rotation = Math.PI / 2; tx.needsUpdate = true; } }); t.colorSpace = THREE.SRGBColorSpace;
      const m = add(new THREE.PlaneGeometry(.4, .3), new THREE.MeshStandardMaterial({ map: t, roughness: .9 }), -.47 + (i % 3) * .47 + ((i * 13) % 5 - 2) * .01, i < 3 ? .1 : -.25, .02 + i * .0005, 0, 0, ((i * 7) % 5 - 2) * .03, board);
      add(new THREE.SphereGeometry(.012, 6, 4), std('#d22b2b', .3), 0, .12, .01, 0, 0, 0, m); pinned.push(m);
    });
  }
  pinUp(load('copies', []));
  let copier = null, copLoading = null;
  async function openCopier(){
    if(!copier){ copLoading ||= import('./copier.js').then(m => m.makeCopier({ openOv, closeOv, ov: E.ov, audio, tone, hiss, esc,
      pin: url => { const l = load('copies', []); l.push(url); keep('copies', l.slice(-6)); pinUp(l.slice(-6)); say('Pinned up on the noticeboard by the vending machine.', 3200); } })); copier = await copLoading; }
    copier.open();
  }
  office.copiers.forEach((g, i) => thing('copier:' + i, g, 'to make a photocopy', openCopier, { r: 1.9 }));

  return {
    _test: { ring(){ ringT = 0; }, get dj(){ return dj; }, get hit(){ return dbgHit; }, loadTrack, openDecks, openCopier, openPC },
    stop(){ if(inSecurity) leaveSecurity(); if(dj) dj.stopAll(); if(inDecks) E.unfocus && E.unfocus(); if(window.speechSynthesis) speechSynthesis.cancel(); },
    update(dt){
      updateTube(dt); updateShred(dt); updateDecks(dt); updateSecret(dt);
      // the phone
      if(!ringing){ ringT -= dt; if(ringT <= 0){ ringing = 14; ringBeat = 0; ringT = 120 + Math.random() * 150; } }
      else { ringing = Math.max(0, ringing - dt); ringBeat -= dt; if(ringBeat <= 0){ ringBeat = 3; ringSound(); } handset.rotation.z = Math.sin(performance.now() / 22) * .06 * ((ringBeat > 2.0) ? 1 : 0); handset.position.y = .075 + (ringBeat > 2.0 ? Math.abs(Math.sin(performance.now() / 30)) * .006 : 0); if(!ringing) handset.rotation.z = 0; }
      // the vending machine
      if(vending){ const v = vending, s = v.s.m; v.t += dt;
        if(v.t < 1.1) s.position.z = v.s.z + v.t / 1.1 * .1;
        else if(s.position.y > .3){ s.position.y -= dt * 3.2 * (v.t - 1); if(s.position.y <= .3){ s.position.y = .3; tone(90, 0, .12, { type: 'square', vol: .05 }); } }
        if(v.t > 2.0 && !v.done){ v.done = true; vendResult(); }
        if(v.t > 4){ s.position.y = v.s.y; s.position.z = v.s.z; vending = null; } }
    },
  };
}
