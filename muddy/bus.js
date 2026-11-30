/* Bonus: THE BUS RIDE. Muddy rides the roof of the 176 across south London: grab the treats, duck the railway bridges and branches, hop the pigeons. */
import { W, H, HUD, FOOD, seeded, DOG } from './gfx.js';

export function create(env){
  const { G, c } = env, { R, px, circ } = G, keys = env.keys, sfx = k => env.sfx(k);
  const rnd = seeded(81 + env.lap);
  const ROOF = 176, BX0 = 16, BX1 = 304, TOTAL = 60;
  let t = 0, timeLeft = TOTAL, over = false, hearts = 3, hurtT = 0, dist = 0, nextT = 1.2, treats = 0, ducked = 0;
  const dog = { x: 120, y: ROOF, vy: 0, ground: true, run: 0, dir: 1 };
  let things = [], upsAt = [42, 18]; // (two 1UPs blow past, high up: at 0:42 and 0:18 on the clock)
  const V = () => 110 + (TOTAL - timeLeft) * 1.6 + env.lap * 25;
  function spawn(){
    const r = rnd(), x = W + 30;
    if(r < .22) things.push({ k: 'bridge', x, w: 44 });
    else if(r < .4) things.push({ k: 'branch', x, w: 50 });
    else if(r < .55) things.push({ k: 'pigeons', x, w: 26 });
    else if(r < .65) things.push({ k: 'flyer', x, y: ROOF - 32, w: 14 });
    else { const h = rnd() < .5 ? ROOF - 10 : ROOF - 46, kinds = ['chicken', 'sausage', 'jerk', 'kale', 'broccoli', 'carrot', 'beigel']; for(let i = 0; i < 4; i++) things.push({ k: 'food', kind: kinds[Math.floor(rnd() * kinds.length)], x: x + i * 18, y: h - Math.round(Math.sin(i / 3 * Math.PI) * (h < ROOF - 20 ? 6 : 0)) }); }
    if(rnd() < .35) things.push({ k: 'food', kind: 'sausage', x: x + 60, y: ROOF - 40 });
  }
  function input(kind, down){
    if(!down || over) return;
    if((kind === 'jump' || kind === 'up' || kind === 'bark') && dog.ground && !keys.down){ dog.vy = -300; dog.ground = false; sfx('jump'); }
  }
  function hit(why){ if(hurtT > 0) return; hearts--; hurtT = 1.4; sfx('crash'); env.say(why); if(hearts <= 0) end(false); }
  function end(made){ if(over) return; over = true; sfx(made ? 'clear' : 'crash'); env.say(made ? 'FOREST HILL!' : 'FELL OFF THE BUS!'); if(made) env.addScore(1000 + hearts * 500); env.done({ lines: [`TREATS ×${treats}`, `BRIDGES DUCKED ×${ducked}`, made ? `MADE THE STOP +${1000 + hearts * 500}` : 'WALKED THE REST'] }); }
  function update(dt){
    t += dt; if(over) return;
    timeLeft -= dt; if(timeLeft <= 0){ timeLeft = 0; end(true); return; }
    hurtT = Math.max(0, hurtT - dt);
    const v = V(); dist += v * dt;
    const want = (keys.right ? 1 : 0) - (keys.left ? 1 : 0); dog.x = Math.max(BX0 + 14, Math.min(BX1 - 14, dog.x + want * 100 * dt)); if(want) dog.dir = want;
    if(!dog.ground){ dog.vy += (dog.vy < 0 && (keys.jump || keys.up) ? 600 : 1000) * dt; dog.y += dog.vy * dt; if(dog.y >= ROOF){ dog.y = ROOF; dog.vy = 0; dog.ground = true; } } else dog.run += dt * 12;
    const duck = keys.down && dog.ground, top = dog.y - (duck ? 9 : 21);
    if(upsAt.length && timeLeft < upsAt[0]){ upsAt.shift(); things.push({ k: 'up', x: W + 20, y: ROOF - 58, w: 12 }); }
    nextT -= dt; if(nextT <= 0){ nextT = Math.max(.65, 1.6 - (TOTAL - timeLeft) * .015) * (.7 + rnd() * .6); spawn(); }
    for(const o of things){
      o.x -= v * dt * (o.k === 'flyer' ? 1.5 : 1);
      const over = dog.x + 9 > o.x - o.w / 2 && dog.x - 9 < o.x + o.w / 2;
      if(o.k === 'up' && !o.got && Math.abs(o.x - dog.x) < 13 && Math.abs(o.y - (dog.y - 10)) < 15){ o.got = true; env.life(); env.say('A SOCK! 1UP'); sfx('zoom'); }
      if(o.k === 'food' && !o.got && Math.abs(o.x - dog.x) < 12 && Math.abs(o.y - (dog.y - 10)) < 14){ o.got = true; treats++; env.eat(o.kind); env.addScore(FOOD[o.kind].pts); sfx('point'); }
      if(o.k === 'bridge' && over && top < ROOF - 12){ if(!o.hit){ o.hit = true; hit('MIND THE BRIDGE!'); } }
      if(o.k === 'bridge' && !o.passed && o.x + o.w / 2 < dog.x - 9){ o.passed = true; if(!o.hit){ ducked++; env.addScore(100); } }
      if(o.k === 'branch' && over && top < ROOF - 14 && dog.y > ROOF - 44){ if(!o.hit){ o.hit = true; hit('LEAVES!'); } }
      if(o.k === 'pigeons' && over && !o.gone){ if(dog.vy > 0 && dog.y < ROOF - 6){ o.gone = true; dog.vy = -240; env.addScore(200); sfx('stomp'); } else if(dog.y > ROOF - 10){ o.gone = true; hit('FLAP!'); } }
      if(o.k === 'flyer' && !o.gone && Math.abs(o.x - dog.x) < 12 && o.y > top - 4 && o.y < dog.y){ o.gone = true; hit('PIGEON!'); }
    }
    things = things.filter(o => o.x > -80);
  }
  function draw(){
    // south London rolling by: sky, the terraces, shops, trees, the road
    const g = c.createLinearGradient(0, HUD, 0, 160); g.addColorStop(0, '#7ab8e8'); g.addColorStop(1, '#cfe6f4'); c.fillStyle = g; c.fillRect(0, HUD, W, H - HUD);
    const p1 = dist * .15, p2 = dist * .45, p3 = dist;
    for(let x = -(p1 % 200) - 200; x < W + 200; x += 200){ circ(x + 60, 50, 14, 'rgba(255,255,255,.9)'); circ(x + 78, 46, 18, 'rgba(255,255,255,.9)'); circ(x + 96, 52, 12, 'rgba(255,255,255,.9)'); }
    for(let x = -(p2 % 70) - 70, n = Math.floor(p2 / 70); x < W + 70; x += 70, n++){ const col = ['#b8643a', '#c8a878', '#a8543a', '#d8c8a8', '#8a4a32'][((n % 5) + 5) % 5]; R(x, 80, 66, 110, col); R(x - 2, 74, 70, 8, '#3a3a40'); for(const wx of [8, 38]){ R(x + wx, 92, 18, 22, '#e8e2d0'); R(x + wx + 2, 94, 14, 18, '#2a3a4a'); }
      if(n % 3 === 0){ R(x, 140, 66, 50, ['#d22b2b', '#2f8f5a', '#1b3a8a'][((n / 3 | 0) % 3 + 3) % 3]); R(x + 6, 148, 40, 28, '#ffe9a0'); } }
    R(0, 196, W, 44, '#4a4a4e'); for(let x = -(p3 % 40); x < W; x += 40) R(x, 220, 20, 3, '#e8e8e8');
    // the bus
    R(BX0, ROOF, BX1 - BX0, 40, '#d22b2b'); R(BX0, ROOF, BX1 - BX0, 3, '#ff6a5a'); for(let x = BX0 + 8; x < BX1 - 16; x += 22){ R(x, ROOF + 8, 16, 12, '#2a3a4a'); R(x + 4, ROOF + 12, 5, 6, ['#f1c8a0', '#8a5a3a', '#e8b890'][(x / 22 | 0) % 3]); }
    R(BX1 - 14, ROOF + 6, 14, 16, '#2a3a4a'); R(BX0 + 4, ROOF + 26, 40, 8, '#111'); px('176 FOREST HILL', BX0 + 24, ROOF + 32, 3, '#ffb030', 'center');
    for(const wx of [BX0 + 30, BX1 - 50]){ circ(wx, ROOF + 42, 8, '#111'); circ(wx, ROOF + 42, 3, '#888'); }
    for(const o of things){
      if(o.k === 'bridge'){ R(o.x - o.w / 2, HUD, o.w, ROOF - 12 - HUD, '#5a4a3a'); R(o.x - o.w / 2, ROOF - 24, o.w, 12, '#3a2a1a'); for(let y = HUD + 6; y < ROOF - 24; y += 10) R(o.x - o.w / 2 + 2, y, o.w - 4, 1, '#4a3a2a'); R(o.x - 30, ROOF - 34, 60, 8, '#ffd23f'); px('LOW BRIDGE', o.x, ROOF - 28, 3, '#111', 'center'); }
      if(o.k === 'branch'){ R(o.x - o.w / 2 - 20, ROOF - 40, o.w + 20, 4, '#5a3a22'); for(let i = 0; i < 6; i++) circ(o.x - o.w / 2 + i * 10, ROOF - 30 + (i % 2) * 4, 8, i % 2 ? '#2f7a3a' : '#3a8a42'); }
      if(o.k === 'pigeons' && !o.gone) for(let i = 0; i < 3; i++){ const x = o.x - 9 + i * 9, b = Math.floor(t * 6 + i) % 2; R(x - 4, ROOF - 6, 8, 5, '#8a8e98'); R(x + 2, ROOF - 9 + b, 3, 3, '#6a6e78'); R(x + 5, ROOF - 8 + b, 1, 1, '#e8a03a'); }
      if(o.k === 'flyer' && !o.gone){ const f = Math.floor(t * 12) % 2; R(o.x - 5, o.y - 3, 10, 5, '#8a8e98'); R(o.x - 4, f ? o.y - 7 : o.y + 2, 8, 3, '#a8acb8'); R(o.x - 7, o.y - 3, 3, 3, '#6a6e78'); }
      if(o.k === 'up' && !o.got) G.oneUp(o.x, o.y + Math.sin(t * 3) * 3, t);
      if(o.k === 'food' && !o.got) G.food(o.kind, o.x, o.y + Math.sin(t * 4 + o.x * .1));
    }
    const duck = keys.down && dog.ground && !over;
    if(!(hurtT > 0 && Math.floor(t * 12) % 2)){
      if(duck){ c.save(); c.translate(dog.x, dog.y); c.scale(1.1, .6); G.dog(0, 0, { dir: dog.dir, ground: true, run: 0, t, sit: false }); c.restore(); }
      else G.dog(dog.x, dog.y, { dir: dog.dir, ground: dog.ground, run: dog.run, t });
      // his ears in the wind
      if(!duck) R(dog.x - dog.dir * 4, dog.y - 16 + Math.round(Math.sin(t * 30)), 4, 3, DOG.dark);
    }
    for(let i = 0; i < 3; i++){ const on = i < hearts, x = 8 + i * 12, y = HUD + 6; R(x, y + 1, 3, 3, on ? '#ff5a7a' : '#555'); R(x + 4, y + 1, 3, 3, on ? '#ff5a7a' : '#555'); R(x + 1, y + 3, 5, 3, on ? '#ff5a7a' : '#555'); R(x + 2, y + 6, 3, 1, on ? '#ff5a7a' : '#555'); }
    const prog = 1 - timeLeft / TOTAL; R(60, HUD + 6, 200, 4, '#333'); R(60, HUD + 6, 200 * prog, 4, '#ffd23f'); px('PECKHAM', 60, HUD + 18, 3, '#fff'); px('FOREST HILL', 260, HUD + 18, 3, '#fff', 'right'); circ(60 + 200 * prog, HUD + 8, 3, '#d22b2b');
  }
  return { update, draw, input, get time(){ return timeLeft; }, get over(){ return over; }, _test: { dog, get things(){ return things; } } };
}
