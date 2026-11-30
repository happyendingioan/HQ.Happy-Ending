/*
  "Late for the Meeting": an original little arcade game for the hallway cabinet.
  You're Biscuit, a dog in a waistcoat, sprinting down the endless yellow corridor because the
  meeting started at 9:00. Jump the wet-floor signs, filing cabinets, cats and runaway office chairs;
  duck the paper planes. It gets faster, and the clock keeps ticking. Best score is kept in this browser.
  Draws to its own 320x240 canvas, which the hallway shows on the cabinet screen.
  The same dog (drawMascot) is painted on the cabinet art, so the game and the machine match.
*/

/* ---------- fonts (bundled in /fonts, both free licences) ---------- */
export const TITLE_FONT = '"Luckiest Guy", "Arial Black", Impact, sans-serif';
export const PIXEL_FONT = '"Press Start 2P", "Courier New", monospace';
export const fontsReady = (async () => {
  try{
    const base = new URL('./fonts/', import.meta.url);
    const faces = [new FontFace('Luckiest Guy', `url(${base}luckiest-guy.woff2)`), new FontFace('Press Start 2P', `url(${base}press-start-2p.woff2)`)];
    await Promise.race([Promise.all(faces.map(async f => { await f.load(); document.fonts.add(f); })), new Promise(r => setTimeout(r, 4000))]);
  }catch(e){}
})();

/* ---------- Biscuit, the mascot ----------
   Drawn with paths so it works at any size: the cabinet side art and the little in-game runner.
   (x, y) is the point between the feet; s is the scale (1 = about 120 x 115 px); dir 1 faces right.
   o.phase animates the legs, o.duck squashes him down, o.outline is the line weight. */
export const PAL = { out: '#22140a', fur: '#c98a45', furDark: '#8a5528', ear: '#6b3d1a', muzzle: '#f1d3a3', coat: '#c8342b', coatDark: '#8e1f19', gold: '#f6c445', tongue: '#ff7d8e', shirt: '#fff7e8' };
export function drawMascot(c, x, y, s = 1, o = {}){
  const dir = o.dir || 1, ph = o.phase || 0, duck = !!o.duck, lw = o.outline ?? 5;
  c.save(); c.translate(x, y); c.scale(s * dir, s);
  if(duck) c.scale(1.12, .62);
  c.lineJoin = c.lineCap = 'round'; c.lineWidth = lw; c.strokeStyle = PAL.out;
  const shape = (fill, path) => { c.beginPath(); path(); c.fillStyle = fill; c.fill(); c.stroke(); };
  const ell = (cx, cy, rx, ry, rot = 0) => () => c.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  const leg = (px, py, ang, len, col) => {
    c.save(); c.translate(px, py); c.rotate(ang);
    shape(col, () => c.roundRect(-7, -4, 14, len, 7));
    shape(col, ell(4, len - 1, 10, 6.5));
    c.restore();
  };
  const sw = Math.sin(ph), cw = Math.cos(ph);
  // tail, wagging
  c.save(); c.translate(-40, -58); c.rotate(-.9 + sw * .25);
  c.lineWidth = lw + 10; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-8, -18, 4, -32); c.stroke();
  c.lineWidth = 10; c.strokeStyle = PAL.fur; c.stroke(); c.strokeStyle = PAL.out; c.lineWidth = lw;
  c.restore();
  // far legs
  leg(-26, -44, .55 - sw * .75, 40, PAL.furDark);
  leg(22, -46, -.55 + cw * .75, 40, PAL.furDark);
  // body and waistcoat
  shape(PAL.fur, ell(0, -52, 44, 24, -.1));
  c.save(); c.beginPath(); c.ellipse(0, -52, 44, 24, -.1, 0, Math.PI * 2); c.clip();
  c.fillStyle = PAL.coat; c.fillRect(-6, -90, 40, 70); c.fillStyle = PAL.coatDark; c.fillRect(-6, -90, 6, 70);
  c.fillStyle = PAL.shirt; c.beginPath(); c.moveTo(22, -80); c.lineTo(40, -76); c.lineTo(30, -58); c.closePath(); c.fill();
  c.restore();
  c.beginPath(); c.ellipse(0, -52, 44, 24, -.1, 0, Math.PI * 2); c.stroke();
  for(const [bx, by] of [[14, -56], [16, -43]]) shape(PAL.gold, ell(bx, by, 3.6, 3.6));
  // pocket watch chain
  c.save(); c.lineWidth = 2.5; c.strokeStyle = PAL.gold; c.beginPath(); c.moveTo(15, -50); c.quadraticCurveTo(4, -40, -4, -48); c.stroke(); c.restore();
  // near legs
  leg(-20, -40, .3 + sw * .8, 42, PAL.fur);
  leg(28, -42, -.3 - cw * .8, 42, PAL.fur);
  // head
  c.save(); c.translate(44, -84); c.rotate(.08 + (duck ? .25 : 0));
  shape(PAL.ear, ell(-18, -6, 10, 22, 1.15 + sw * .12)); // ear flapping behind
  shape(PAL.fur, ell(0, 0, 27, 25));
  shape(PAL.muzzle, ell(22, 8, 19, 13, -.1));
  shape(PAL.out, ell(39, 1, 7, 5.5));                                  // nose
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(37, -1, 2.2, 1.6, 0, 0, Math.PI * 2); c.fill();
  // open mouth and a tongue flapping in the wind
  shape('#5a1414', () => { c.moveTo(14, 15); c.quadraticCurveTo(26, 28, 38, 15); c.closePath(); });
  shape(PAL.tongue, () => { c.moveTo(18, 19); c.quadraticCurveTo(10, 34 + sw * 3, 2, 30 + sw * 4); c.quadraticCurveTo(12, 26, 22, 19); c.closePath(); });
  // worried eye and brow
  shape('#fff', ell(8, -8, 9, 10.5));
  c.fillStyle = PAL.out; c.beginPath(); c.ellipse(11, -7, 4.2, 5, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(12.5, -9, 1.5, 0, Math.PI * 2); c.fill();
  c.lineWidth = lw * .9; c.beginPath(); c.moveTo(-1, -23); c.quadraticCurveTo(8, -26, 17, -20); c.stroke();
  c.restore();
  // sweat drops
  if(o.sweat !== false){
    for(const [dx, dy, r] of [[18, -118, 5], [76, -114, 4]]){
      c.beginPath(); c.moveTo(dx, dy - r * 2.2); c.quadraticCurveTo(dx + r, dy - r * .3, dx, dy + r); c.quadraticCurveTo(dx - r, dy - r * .3, dx, dy - r * 2.2);
      c.fillStyle = '#8fdcff'; c.fill(); c.lineWidth = lw * .6; c.stroke(); c.lineWidth = lw;
    }
  }
  c.restore();
}

/* big cartoon lettering: thick outline, drop shadow, gradient fill */
export function bigText(c, str, x, y, size, o = {}){
  c.save(); c.font = `${size}px ${TITLE_FONT}`; c.textAlign = o.align || 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  if(o.rotate){ c.translate(x, y); c.rotate(o.rotate); x = 0; y = 0; }
  const sh = o.shadow ?? size * .09;
  c.fillStyle = o.shadowCol || '#22140a'; c.strokeStyle = o.shadowCol || '#22140a'; c.lineWidth = size * .2; c.strokeText(str, x + sh, y + sh); c.fillText(str, x + sh, y + sh);
  c.strokeStyle = o.outline || '#22140a'; c.lineWidth = size * .2; c.strokeText(str, x, y);
  const g = c.createLinearGradient(0, y - size * .8, 0, y); g.addColorStop(0, o.top || '#fff27a'); g.addColorStop(1, o.bottom || '#ffb52e');
  c.fillStyle = g; c.fillText(str, x, y);
  c.restore();
}

/* a clock face, for the art and the game */
export function drawClock(c, x, y, r, mins = 5, lw = 4){
  c.save(); c.translate(x, y); c.lineWidth = lw; c.strokeStyle = PAL.out;
  for(const sx of [-.62, .62]){ c.beginPath(); c.arc(r * sx, -r * .92, r * .34, 0, Math.PI * 2); c.fillStyle = '#ff5a3c'; c.fill(); c.stroke(); }
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.stroke();
  for(let i = 0; i < 12; i++){ const a = i / 12 * Math.PI * 2; c.beginPath(); c.moveTo(Math.sin(a) * r * .8, -Math.cos(a) * r * .8); c.lineTo(Math.sin(a) * r * .9, -Math.cos(a) * r * .9); c.stroke(); }
  const hand = (a, len, w) => { c.lineWidth = w; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(a) * len, -Math.cos(a) * len); c.stroke(); };
  hand((9 + mins / 60) / 12 * Math.PI * 2, r * .5, lw * 1.4); hand(mins / 60 * Math.PI * 2, r * .75, lw);
  c.restore();
}

export function makeGame(beep = () => {}, onOver = () => {}){ // onOver(score): a game you played has just ended
  const W = 320, H = 240, GROUND = 204, WALL_TOP = 34;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  let state = 'attract', t = 0, speed = 0, dist = 0, score = 0, lastHundred = 0, obs = [], spawnIn = 0, ducking = false, demo = true, overT = 0, flick = 0;
  let best = 0; try{ best = +localStorage.getItem('upbyere-arcade-best') || 0; }catch(e){}
  const player = { x: 40, y: GROUND, vy: 0, onGround: true };
  const lateBy = () => Math.floor(dist / 260); // minutes past nine
  function reset(){ Object.assign(player, { y: GROUND, vy: 0, onGround: true }); speed = 135; dist = 0; score = 0; lastHundred = 0; obs = []; spawnIn = 1.1; ducking = false; }
  reset();
  function jump(){ if(player.onGround){ player.vy = -345; player.onGround = false; if(!demo) beep('jump'); } }
  function input(kind, down){
    if(state !== 'playing'){
      if(down && (kind === 'jump' || kind === 'start') && (state === 'attract' || t - overT > .6)){ state = 'playing'; demo = false; reset(); beep('start'); }
      return;
    }
    if(kind === 'jump' && down) jump();
    if(kind === 'duck') ducking = down;
  }
  function setAttract(){ state = 'attract'; demo = true; reset(); }
  function spawn(){
    const early = dist < 700, kinds = early ? ['sign', 'sign', 'cabinet', 'plane'] : ['sign', 'cabinet', 'plane', 'cat', 'plane', 'chair', 'sign'];
    const k = kinds[Math.floor(Math.random() * kinds.length)], o = { k, x: W + 14, extra: 0 };
    if(k === 'sign') Object.assign(o, { w: 14, h: 18, y: GROUND - 18 });
    if(k === 'cabinet') Object.assign(o, { w: 17, h: 28, y: GROUND - 28 });
    if(k === 'cat') Object.assign(o, { w: 20, h: 12, y: GROUND - 12, extra: 45 });
    if(k === 'chair') Object.assign(o, { w: 18, h: 22, y: GROUND - 22, extra: 60 });
    if(k === 'plane') Object.assign(o, { w: 18, h: 8, y: GROUND - 33, extra: 35 });
    obs.push(o);
    spawnIn = (.75 + Math.random() * 1.0) * (170 / speed) + .25;
  }
  function update(dt){
    t += dt; dt = Math.min(dt, .05);
    if(state === 'playing' || state === 'attract'){
      speed = Math.min(340, speed + 5 * dt); dist += speed * dt;
      spawnIn -= dt; if(spawnIn <= 0) spawn();
      for(const o of obs) o.x -= (speed + o.extra) * dt;
      obs = obs.filter(o => o.x > -30);
      if(demo){ // attract mode plays itself
        const n = obs.find(o => o.x + o.w > player.x - 2); ducking = false;
        if(n){ const gap = n.x - player.x - 20; if(n.k === 'plane'){ if(gap < 44) ducking = true; } else if(gap < 22 + (speed + n.extra) * .07 && player.onGround) jump(); }
      }
      player.vy += 950 * dt; player.y += player.vy * dt;
      if(player.y >= GROUND){ player.y = GROUND; player.vy = 0; player.onGround = true; }
      const duck = ducking && player.onGround, ph = duck ? 15 : 28, pw = 24, px = player.x - 4, py = player.y - ph;
      for(const o of obs){
        if(px + 3 < o.x + o.w && px + pw - 3 > o.x && py + 2 < o.y + o.h && player.y > o.y + 1){
          if(state === 'playing'){
            state = 'over'; overT = t; beep('crash'); score = Math.floor(dist / 10);
            if(score > best){ best = score; try{ localStorage.setItem('upbyere-arcade-best', best); }catch(e){} }
            try{ onOver(score); }catch(e){}
          }else reset();
          break;
        }
      }
      if(state === 'playing'){ score = Math.floor(dist / 10); const h = Math.floor(score / 100); if(h > lastHundred){ lastHundred = h; beep('point'); } }
    }
    if(Math.random() < .006) flick = .12 + Math.random() * .15; flick = Math.max(0, flick - dt);
    draw();
  }

  /* ---------- the corridor, drawn like the hallway outside ---------- */
  const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
  function px(s, x, y, size = 8, col = '#fff', align = 'left'){ c.font = `${size}px ${PIXEL_FONT}`; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = '#22140a'; c.fillText(s, x + 1, y + 1); c.fillStyle = col; c.fillText(s, x, y); }
  const carpet = document.createElement('canvas'); carpet.width = 64; carpet.height = H - GROUND;
  { const k = carpet.getContext('2d'); k.fillStyle = '#b29f5c'; k.fillRect(0, 0, 64, carpet.height); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for(let i = 0; i < 240; i++){ k.fillStyle = rnd() < .5 ? '#9e8c4e' : '#c4b06c'; k.fillRect(Math.floor(rnd() * 64), Math.floor(rnd() * carpet.height), 1, 1); } }
  function background(){
    const wallOff = dist * .55;
    // ceiling tiles and strip lights
    R(0, 0, W, WALL_TOP, '#e9e0b6');
    const tOff = wallOff % 40; for(let x = -tOff; x < W; x += 40) R(x, 0, 1, WALL_TOP, '#cfc492');
    R(0, 16, W, 1, '#cfc492');
    const lOff = wallOff % 120; for(let x = -lOff; x < W + 120; x += 120){ R(x + 30, 4, 44, 10, '#fffbe6'); R(x + 28, 14, 48, 2, 'rgba(255,250,210,.6)'); }
    R(0, WALL_TOP - 3, W, 3, '#c2b06a');
    // wallpaper
    R(0, WALL_TOP, W, GROUND - WALL_TOP, '#d8c66e');
    const sOff = wallOff % 10; for(let x = -sOff; x < W; x += 10) R(x, WALL_TOP, 3, GROUND - WALL_TOP - 10, '#cdb962');
    // doors, pictures, a water cooler and the odd TV go by on the wall
    const P = 210, dOff = wallOff % P, n0 = Math.floor(wallOff / P);
    for(let i = -1; i < 3; i++){
      const x = i * P - dOff, kind = ((n0 + i) % 4 + 4) % 4;
      if(kind === 0 || kind === 2){ // a door with a plaque
        R(x + 60, GROUND - 98, 52, 98, '#6a4322'); R(x + 64, GROUND - 94, 44, 94, '#9a6634');
        R(x + 70, GROUND - 86, 32, 30, '#a8723c'); R(x + 70, GROUND - 48, 32, 36, '#a8723c');
        R(x + 98, GROUND - 52, 5, 5, '#f6c445'); R(x + 74, GROUND - 76, 24, 8, '#f6c445'); R(x + 76, GROUND - 74, 20, 4, '#9a7a2a');
      }
      if(kind === 1){ R(x + 70, GROUND - 120, 50, 36, '#4a3a22'); R(x + 74, GROUND - 116, 42, 28, '#7aa0b8'); R(x + 74, GROUND - 100, 42, 12, '#6b8a4a'); }
      if(kind === 3){ R(x + 80, GROUND - 52, 18, 42, '#ecebe4'); R(x + 82, GROUND - 74, 14, 22, 'rgba(120,190,240,.75)'); R(x + 84, GROUND - 40, 3, 3, '#3d7dd8'); R(x + 91, GROUND - 40, 3, 3, '#e63946'); }
    }
    R(0, GROUND - 10, W, 10, '#c2b06a'); R(0, GROUND - 11, W, 1, '#e0d08a');
    // carpet
    const cOff = Math.floor(dist % 64); for(let x = -cOff; x < W; x += 64) c.drawImage(carpet, x, GROUND);
    R(0, GROUND, W, 2, '#8a7a44');
    // yellow haze
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,240,170,.18)'); g.addColorStop(1, 'rgba(120,100,40,.12)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  function drawObstacle(o){
    const x = o.x, y = o.y;
    if(o.k === 'sign'){ c.fillStyle = '#ffd21f'; c.strokeStyle = '#22140a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 7, y); c.lineTo(x + 14, y + 18); c.lineTo(x, y + 18); c.closePath(); c.fill(); c.stroke(); R(x + 6, y + 6, 2, 6, '#22140a'); R(x + 6, y + 14, 2, 2, '#22140a'); R(x - 4, y + 16, 22, 2, 'rgba(120,190,240,.6)'); }
    if(o.k === 'cabinet'){ R(x - 1, y - 1, 19, 30, '#22140a'); R(x, y, 17, 28, '#b9b29a'); for(const dy of [3, 12, 21]){ R(x + 2, y + dy, 13, 6, '#d6cfb4'); R(x + 6, y + dy + 2, 5, 1, '#5a5446'); } }
    if(o.k === 'cat'){ const f = Math.floor(t * 14) % 2; R(x + 3, y + 3, 13, 7, '#1d1d24'); R(x + 14, y, 7, 7, '#1d1d24'); R(x + 14, y - 2, 2, 2, '#1d1d24'); R(x + 19, y - 2, 2, 2, '#1d1d24'); R(x + 17, y + 2, 1, 1, '#ffd23f'); R(x, y + 1, 3, 2, '#1d1d24'); R(x + 4 + f, y + 10, 2, 2, '#1d1d24'); R(x + 12 - f, y + 10, 2, 2, '#1d1d24'); }
    if(o.k === 'chair'){ const sp = Math.floor(t * 20) % 2; R(x + 2, y, 13, 11, '#22140a'); R(x + 3, y + 1, 11, 9, '#3a5a8a'); R(x, y + 11, 18, 3, '#22140a'); R(x + 8, y + 14, 2, 5, '#555'); R(x + 1, y + 19, 16, 1, '#555'); R(x + (sp ? 1 : 3), y + 20, 2, 2, '#22140a'); R(x + (sp ? 14 : 12), y + 20, 2, 2, '#22140a'); }
    if(o.k === 'plane'){ c.fillStyle = '#ffffff'; c.strokeStyle = '#22140a'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y + 3); c.lineTo(x + 18, y); c.lineTo(x + 13, y + 8); c.closePath(); c.fill(); c.stroke(); R(x + 6, y + 3, 9, 1, '#c8c8c0'); }
  }
  function clockHud(){
    const m = lateBy(), hh = 9 + Math.floor(m / 60), mm = m % 60;
    c.save(); c.fillStyle = 'rgba(34,20,10,.72)'; c.beginPath(); c.roundRect(6, 40, 66, 20, 5); c.fill(); c.restore();
    drawClock(c, 17, 50, 6, mm, 1);
    px(`${hh}:${String(mm).padStart(2, '0')}`, 28, 55, 8, m ? '#ff8a6a' : '#fff');
  }
  function draw(){
    background();
    for(const o of obs) drawObstacle(o);
    const run = player.onGround ? t * 16 : 1.2;
    drawMascot(c, player.x + 8, player.y + 1, .24, { phase: run, duck: ducking && player.onGround, outline: 5, sweat: state !== 'attract' });
    if(state !== 'attract'){
      px(String(score).padStart(5, '0'), W - 8, 54, 8, '#fff', 'right');
      px('HI ' + String(best).padStart(5, '0'), W - 8, 66, 6, '#ffd23f', 'right');
      clockHud();
    }
    if(state === 'attract'){
      c.save(); c.fillStyle = 'rgba(36,18,56,.82)'; c.beginPath(); c.roundRect(28, 44, 264, 120, 12); c.fill(); c.strokeStyle = '#ff6b3d'; c.lineWidth = 3; c.stroke(); c.restore();
      drawMascot(c, 76, 150, .5, { phase: t * 10, outline: 6 });
      bigText(c, 'LATE FOR', 206, 84, 30, { rotate: -.05 });
      bigText(c, 'THE MEETING!', 200, 116, 26, { rotate: -.05 });
      if(Math.floor(t * 2) % 2) px('PRESS SPACE OR TAP', 206, 148, 7, '#fff', 'center');
      px('HI ' + String(best).padStart(5, '0'), 206, 160, 6, '#ffd23f', 'center');
    }
    if(state === 'over'){
      const m = lateBy();
      c.save(); c.fillStyle = 'rgba(36,18,56,.85)'; c.beginPath(); c.roundRect(40, 62, 240, 104, 12); c.fill(); c.strokeStyle = '#ff6b3d'; c.lineWidth = 3; c.stroke(); c.restore();
      bigText(c, 'OOF!', W / 2, 98, 30, { top: '#ffb0a0', bottom: '#ff5a3c' });
      px(m ? `YOU WERE ${m} MIN LATE` : 'NOT EVEN LATE YET!', W / 2, 118, 7, '#fff', 'center');
      px('SCORE ' + score + (score >= best && score > 0 ? '  NEW BEST!' : ''), W / 2, 134, 7, '#ffd23f', 'center');
      if(Math.floor(t * 2) % 2) px('SPACE TO RUN AGAIN', W / 2, 154, 7, '#fff', 'center');
    }
    if(flick > 0 && Math.floor(t * 40) % 2) R(0, 0, W, H, 'rgba(40,30,0,.28)'); // the lights flicker in here too
    for(let y = 0; y < H; y += 2) R(0, y, W, 1, 'rgba(0,0,0,.12)'); // scanlines
  }
  draw();
  return { canvas: cv, update, input, setAttract, get state(){ return state; } };
}
