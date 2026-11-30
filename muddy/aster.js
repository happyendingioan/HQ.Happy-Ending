/* Bonus: TESCO EXPRESS. Asteroids style: the shopping drifts at Muddy from every side. Eat the good stuff;
   chocolate, grapes and onions are bad for dogs, so bark them to bits (grapes break into raisins: bark those too). */
import { W, H, HUD, FOOD, seeded } from './gfx.js';

const GOOD = ['kale', 'broccoli', 'carrot', 'chicken', 'sausage', 'steak', 'biscuit'], BAD = ['chocolate', 'grapes', 'onion'];
export function create(env){
  const { G, c } = env, { R, px, circ } = G, keys = env.keys, sfx = k => env.sfx(k);
  const rnd = seeded(41 + env.lap);
  const PH = H - HUD;
  let t = 0, timeLeft = 60, over = false, hearts = 3, eaten = 0, zapped = 0, wave = 0, spawnT = .5, hurtT = 0, cool = 0;
  const dog = { x: W / 2, y: HUD + PH / 2, a: 0, vx: 0, vy: 0, run: 0 };
  let items = [], woofs = [], parts = [], upsAt = [40, 16]; // (two 1UPs drift through: when the clock's at 0:40 and 0:16)
  function spawn(){
    const side = Math.floor(rnd() * 4), sp = (26 + rnd() * 26) * (1 + wave * .06 + env.lap * .2);
    const x = side === 0 ? -10 : side === 1 ? W + 10 : rnd() * W, y = side === 2 ? HUD - 10 : side === 3 ? H + 10 : HUD + rnd() * PH;
    const ang = Math.atan2(dog.y - y, dog.x - x) + (rnd() - .5) * 1.2;
    const bad = rnd() < .42 + Math.min(.2, wave * .02), kind = bad ? BAD[Math.floor(rnd() * BAD.length)] : GOOD[Math.floor(rnd() * GOOD.length)];
    items.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, kind, bad, size: bad && kind !== 'onion' ? 2 : 1, rot: rnd() * 6, vr: (rnd() - .5) * 2 });
  }
  function input(kind, down){
    if(kind === 'up') keys.up = down;
    if(!down || over) return;
    if((kind === 'bark' || kind === 'jump') && cool <= 0){ cool = .28; sfx('bark'); woofs.push({ x: dog.x + Math.sin(dog.a) * 14, y: dog.y - Math.cos(dog.a) * 14, vx: Math.sin(dog.a) * 230 + dog.vx, vy: -Math.cos(dog.a) * 230 + dog.vy, life: .8 }); }
  }
  const wrap = o => { if(o.x < -14) o.x += W + 28; if(o.x > W + 14) o.x -= W + 28; if(o.y < HUD - 14) o.y += PH + 28; if(o.y > H + 14) o.y -= PH + 28; };
  function burst(x, y, col, n = 8){ for(let i = 0; i < n; i++){ const a = Math.random() * 6.3, s = 30 + Math.random() * 60; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, col, life: .5 }); } }
  function end(){ if(over) return; over = true; sfx(hearts > 0 ? 'clear' : 'crash'); env.say(hearts > 0 ? 'TILL CLOSED!' : 'TUMMY ACHE!'); env.done({ lines: [`GOOD FOOD ×${eaten}`, `BAD FOOD BARKED ×${zapped}`, hearts > 0 ? `HAPPY TUMMY +${hearts * 500}` : 'POORLY TUMMY'] }); if(hearts > 0) env.addScore(hearts * 500); }
  function update(dt){
    t += dt; if(over) return;
    timeLeft -= dt; if(timeLeft <= 0){ timeLeft = 0; end(); return; }
    cool -= dt; hurtT = Math.max(0, hurtT - dt);
    const turn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0); dog.a += turn * 4.2 * dt;
    if(keys.up){ dog.vx += Math.sin(dog.a) * 220 * dt; dog.vy -= Math.cos(dog.a) * 220 * dt; dog.run += dt * 8; }
    if(keys.down){ dog.vx *= Math.pow(.05, dt); dog.vy *= Math.pow(.05, dt); }
    dog.vx *= Math.pow(.55, dt); dog.vy *= Math.pow(.55, dt); const sp = Math.hypot(dog.vx, dog.vy); if(sp > 170){ dog.vx *= 170 / sp; dog.vy *= 170 / sp; }
    dog.x += dog.vx * dt; dog.y += dog.vy * dt; wrap(dog);
    if(upsAt.length && timeLeft < upsAt[0]){ upsAt.shift(); const y = HUD + 30 + rnd() * (PH - 60), l = rnd() < .5; items.push({ x: l ? -10 : W + 10, y, vx: l ? 34 : -34, vy: (rnd() - .5) * 10, kind: 'life', up: true, size: 1, rot: 0, vr: 0, age: 3 }); }
    spawnT -= dt; if(spawnT <= 0){ wave = Math.floor((60 - timeLeft) / 8); spawnT = Math.max(.35, 1.1 - wave * .09) / (1 + env.lap * .2); spawn(); }
    for(const w of woofs){ w.x += w.vx * dt; w.y += w.vy * dt; w.life -= dt; wrap(w); }
    for(const o of items){
      o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.vr * dt; o.age = (o.age || 0) + dt; if(o.age > 2) wrap(o);
      const r = o.size === 2 ? 10 : 7;
      if(o.up){ if(Math.hypot(dog.x - o.x, dog.y - o.y) < 15){ o.dead = true; env.life(); env.say('A SOCK! 1UP'); burst(o.x, o.y, '#ffd23f', 10); } if(o.age > 14) o.dead = true; continue; }
      for(const w of woofs) if(w.life > 0 && Math.hypot(w.x - o.x, w.y - o.y) < r + 4){
        w.life = 0;
        if(o.bad){ zapped++; env.addScore(50 * o.size); burst(o.x, o.y, o.kind === 'grapes' ? '#6a2a8a' : o.kind === 'onion' ? '#d8b890' : '#4a2414'); sfx('stomp');
          if(o.size === 2){ for(const s of [-1, 1]) items.push({ x: o.x, y: o.y, vx: o.vx + o.vy * s * .8 + s * 20, vy: o.vy - o.vx * s * .8, kind: o.kind === 'grapes' ? 'raisins' : 'chocolate', bad: true, size: 1, rot: 0, vr: s * 3, age: 3 }); }
          o.dead = true; }
        else { o.dead = true; burst(o.x, o.y, '#7fe07a', 4); env.say('WASTED!'); }
      }
      if(!o.dead && Math.hypot(dog.x - o.x, dog.y - o.y) < r + 8){
        o.dead = true;
        if(o.bad){ if(hurtT <= 0){ hearts--; hurtT = 1.4; sfx('crash'); env.say(o.kind === 'chocolate' ? 'NO! CHOCOLATE!' : o.kind === 'onion' ? 'NOT ONIONS!' : 'NOT GRAPES!'); burst(o.x, o.y, '#ff5a3c', 10); if(hearts <= 0){ end(); return; } } }
        else { eaten++; env.eat(o.kind); env.addScore(FOOD[o.kind].pts); sfx('point'); burst(o.x, o.y, '#ffd23f', 5); }
      }
      if(o.age > 14) o.dead = true;
    }
    items = items.filter(o => !o.dead); woofs = woofs.filter(w => w.life > 0);
    for(const p of parts){ p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; } parts = parts.filter(p => p.life > 0);
  }
  function draw(){
    // the shop floor from above: tiles, an aisle of shelves along each side
    R(0, HUD, W, H - HUD, '#e8e8e4'); for(let y = HUD; y < H; y += 20) for(let x = 0; x < W; x += 20) if(((x + y) / 20) % 2) R(x, y, 20, 20, '#deded8');
    for(const y of [HUD, H - 12]){ R(0, y, W, 12, '#c8ccd0'); for(let x = 2; x < W; x += 7) R(x, y + 2, 5, 8, ['#d22b2b', '#3d6fd8', '#ffd23f', '#2f8f5a', '#ff7a2a', '#7a4ab0'][(x / 7 | 0) % 6]); }
    R(W / 2 - 60, HUD + 16, 120, 12, '#1b3a8a'); px('TESCO EXPRESS', W / 2, HUD + 25, 5, '#fff', 'center');
    px('AISLE 4 · TREATS', W / 2, H - 18, 4, '#888', 'center');
    for(const o of items){
      if(o.up){ G.oneUp(o.x, o.y, t); continue; }
      c.save(); c.translate(o.x, o.y); c.rotate(o.rot); const s = o.size === 2 ? 1.5 : 1; c.scale(s, s); G.food(o.kind, 0, 0); c.restore();
      if(o.bad && Math.floor(t * 4) % 2) R(o.x - 1, o.y - (o.size === 2 ? 16 : 12), 2, 2, '#ff5a3c');
    }
    for(const w of woofs){ c.strokeStyle = `rgba(255,255,255,${w.life + .2})`; c.lineWidth = 2; c.beginPath(); c.arc(w.x, w.y, 4 + (.8 - w.life) * 6, 0, 7); c.stroke(); }
    for(const p of parts) R(p.x, p.y, 2, 2, p.col);
    if(!(hurtT > 0 && Math.floor(t * 12) % 2)){ c.save(); c.translate(dog.x, dog.y); c.rotate(dog.a); G.dog(0, 4, { top: true, ground: keys.up, run: dog.run, t }); c.restore(); }
    for(let i = 0; i < 3; i++){ const on = i < hearts; const x = 8 + i * 12, y = HUD + 6; R(x, y + 1, 3, 3, on ? '#ff5a7a' : '#555'); R(x + 4, y + 1, 3, 3, on ? '#ff5a7a' : '#555'); R(x + 1, y + 3, 5, 3, on ? '#ff5a7a' : '#555'); R(x + 2, y + 6, 3, 1, on ? '#ff5a7a' : '#555'); }
  }
  return { update, draw, input, get time(){ return timeLeft; }, get over(){ return over; }, _test: { dog, get items(){ return items; }, get hearts(){ return hearts; } } };
}
