/* Bonus: PIZZA PILGRIMS. Donkey Kong style: the pizzaiolo at the top rolls dough balls down the tables; climb the ladders to the giant pizza. */
import { W, H, HUD, FOOD, seeded } from './gfx.js';

export function create(env){
  const { G, c } = env, { R, px, circ } = G, keys = env.keys, sfx = k => env.sfx(k);
  const rnd = seeded(31 + env.lap);
  // the tables, bottom to top: y is the table top, [x0, x1] how far it reaches; dough rolls in dir and drops off the open end
  const FL = [
    { y: 228, x0: 8, x1: 312, dir: -1 },
    { y: 190, x0: 44, x1: 312, dir: -1 },
    { y: 152, x0: 8, x1: 276, dir: 1 },
    { y: 114, x0: 44, x1: 312, dir: -1 },
    { y: 76, x0: 8, x1: 276, dir: 1 },
  ];
  const LAD = [{ x: 260, f: 0 }, { x: 100, f: 1 }, { x: 200, f: 1, broken: true }, { x: 230, f: 2 }, { x: 70, f: 2, broken: true }, { x: 130, f: 3 }];
  let t = 0, timeLeft = 75, round = 0, over = false, pizzas = 0, slices = 0, jumps = 0, overT = 0;
  const dog = { x: 30, y: 228, vy: 0, f: 0, dir: 1, run: 0, climb: null, ground: true, jumpedOver: new Set() };
  let dough = [], food = [], nextDough = 1;
  const ups = [{ x: 268, y: 66 }]; // (a 1UP: the far end of the top table, the wrong way from the pizza)
  function setRound(){
    Object.assign(dog, { x: 30, y: 228, vy: 0, f: 0, climb: null, ground: true }); dough = []; nextDough = 1.2;
    food = []; for(let i = 1; i < 5; i++) for(let k = 0; k < 3; k++){ const f = FL[i]; food.push({ x: f.x0 + 30 + k * ((f.x1 - f.x0 - 60) / 2), y: f.y - 10, kind: k === 1 && i === 3 ? 'roast' : 'pizza' }); }
  }
  setRound();
  const floorAt = (x, y) => { for(let i = FL.length - 1; i >= 0; i--){ const f = FL[i]; if(Math.abs(y - f.y) < 1 && x >= f.x0 && x <= f.x1) return i; } return -1; };
  function input(kind, down){
    if(kind === 'up') keys.up = down;
    if(!down || over) return;
    if((kind === 'jump' || kind === 'bark') && dog.ground && !dog.climb){ dog.vy = -235; dog.ground = false; sfx('jump'); }
  }
  function end(why){ if(over) return; over = true; overT = 0; sfx(why === 'time' ? 'clear' : 'crash'); env.say(why === 'time' ? 'TIME!' : 'SPLAT!');
    setTimeout(() => {}, 0); env.done({ lines: [`PIZZAS REACHED ×${pizzas}`, `SLICES ×${slices}`, `DOUGH JUMPED ×${jumps}`] }); }
  function update(dt){
    t += dt; if(over){ overT += dt; return; }
    timeLeft -= dt; if(timeLeft <= 0){ timeLeft = 0; end('time'); return; }
    const sp = 1 + round * .15 + env.lap * .2;
    // Muddy
    const want = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if(dog.climb){
      const L = dog.climb, top = FL[L.f + 1].y, bot = FL[L.f].y, v = ((keys.down ? 1 : 0) - (keys.up ? 1 : 0)) * 60;
      dog.y += v * dt; if(v) dog.run += dt * 6;
      if(L.broken) dog.y = Math.max(dog.y, top + 18);
      if(dog.y <= top){ dog.y = top; dog.climb = null; dog.f = L.f + 1; dog.ground = true; }
      else if(dog.y >= bot){ dog.y = bot; dog.climb = null; dog.f = L.f; dog.ground = true; }
    } else {
      if(dog.ground && (keys.up || keys.down)){
        const L = LAD.find(l => Math.abs(l.x - dog.x) < 8 && ((keys.up && l.f === dog.f) || (keys.down && l.f === dog.f - 1 && !l.broken)));
        if(L){ dog.climb = L; dog.x = L.x; }
      }
      if(!dog.climb){
        dog.x += want * 80 * dt; if(want) { dog.dir = want; if(dog.ground) dog.run += dt * 10; }
        dog.x = Math.max(12, Math.min(308, dog.x));
        if(!dog.ground){ const prev = dog.y; dog.vy += 900 * dt; dog.y += dog.vy * dt;
          for(let i = FL.length - 1; i >= 0; i--){ const f = FL[i]; if(dog.vy > 0 && prev <= f.y && dog.y >= f.y && dog.x >= f.x0 && dog.x <= f.x1){ dog.y = f.y; dog.vy = 0; dog.ground = true; dog.f = i; dog.jumpedOver.clear(); break; } }
        } else if(floorAt(dog.x, dog.y) < 0){ dog.ground = false; dog.vy = 0; }
      }
    }
    // the giant pizza at the top
    if(dog.f === 4 && dog.ground && dog.x < 60){ pizzas++; env.addScore(3000); env.say('PIZZA! +3000'); sfx('clear'); round++; setRound(); }
    // dough balls
    nextDough -= dt; if(nextDough <= 0){ nextDough = Math.max(.9, 2.6 - round * .3 - env.lap * .3) * (.7 + rnd() * .6); dough.push({ x: 64, y: 76, f: 4, vx: 70 * sp, vy: 0, fall: false, spin: 0 }); sfx('stomp'); }
    for(const d of dough){
      d.spin += dt * 8 * Math.sign(d.vx || 1);
      if(d.fall){ const prev = d.y; d.vy += 700 * dt; d.y += d.vy * dt;
        for(let i = d.f - 1; i >= 0; i--){ const f = FL[i]; if(prev <= f.y && d.y >= f.y && d.x >= f.x0 - 4 && d.x <= f.x1 + 4){ d.y = f.y; d.vy = 0; d.fall = false; d.f = i; d.vx = FL[i].dir * 70 * sp * (d.ladder ? 1 : 1); d.ladder = false; break; } }
        if(d.y > H + 20) d.dead = true; continue; }
      d.x += d.vx * dt; const f = FL[d.f];
      if(d.x < f.x0 - 2 || d.x > f.x1 + 2){ d.fall = true; d.vy = 0; d.vx *= .4; }
      const L = LAD.find(l => l.f === d.f - 1 && !l.broken && Math.abs(l.x - d.x) < 2);
      if(L && !d.tried){ d.tried = true; if(rnd() < .3){ d.fall = true; d.vx = 0; d.x = L.x; d.ladder = true; } } else if(!L) d.tried = false;
      if(d.f === 0 && (d.x < -10 || d.x > W + 10)) d.dead = true;
      // touching Muddy, or a jump right over it
      if(Math.abs(d.x - dog.x) < 11 && Math.abs((d.y - 7) - (dog.y - 7)) < 11) end('dough');
      if(!dog.ground && !dog.climb && Math.abs(d.x - dog.x) < 6 && dog.y < d.y - 10 && dog.y > d.y - 50 && !dog.jumpedOver.has(d)){ dog.jumpedOver.add(d); jumps++; env.addScore(100); sfx('point'); }
    }
    dough = dough.filter(d => !d.dead);
    for(const u of ups) if(!u.got && Math.abs(u.x - dog.x) < 11 && Math.abs(u.y - (dog.y - 8)) < 12){ u.got = true; env.life(); env.say('A SOCK! 1UP'); }
    for(const f of food) if(!f.got && Math.abs(f.x - dog.x) < 11 && Math.abs(f.y - (dog.y - 8)) < 12){ f.got = true; env.eat(f.kind); env.addScore(FOOD[f.kind].pts); slices++; sfx(f.kind === 'roast' ? 'zoom' : 'point'); }
  }
  function draw(){
    // brick, festoon lights, the green lamps and chequered tablecloths
    R(0, HUD, W, H - HUD, '#5a2418'); for(let y = HUD; y < H; y += 8) for(let x = 0; x < W; x += 16) R(x + ((y / 8) % 2) * 8, y, 14, 6, '#6a2c1e');
    c.strokeStyle = '#222'; c.lineWidth = 1; for(let k = 0; k < 3; k++){ c.beginPath(); c.moveTo(0, 30 + k * 4); for(let x = 0; x <= W; x += 40) c.quadraticCurveTo(x + 20, 44 + k * 4, x + 40, 30 + k * 4); c.stroke(); }
    for(let x = 10; x < W; x += 20){ const on = Math.floor(t * 3 + x) % 5; circ(x, 38 + Math.sin(x) * 3, 2, on ? '#ffe9a0' : '#ffb030'); }
    R(W - 120, HUD + 2, 116, 14, '#1a1a1a'); px('PIZZA PILGRIMS', W - 62, HUD + 12, 5, '#fff', 'center');
    for(const f of FL){ for(let x = f.x0; x < f.x1; x += 6) R(x, f.y, 6, 6, (Math.floor(x / 6) + (f.y / 2 | 0)) % 2 ? '#fff' : '#d22b2b'); R(f.x0, f.y + 6, f.x1 - f.x0, 2, '#6a3a1a'); }
    for(let i = 1; i < FL.length; i++) for(const lx of [FL[i].x0 + 20, FL[i].x1 - 20]){ R(lx - 1, FL[i].y - 18, 2, 12, '#222'); R(lx - 5, FL[i].y - 22, 10, 5, '#2f7a4a'); c.fillStyle = 'rgba(255,240,180,.15)'; c.beginPath(); c.arc(lx, FL[i].y - 14, 10, 0, 7); c.fill(); }
    for(const L of LAD){ const top = FL[L.f + 1].y + 6, bot = FL[L.f].y; R(L.x - 7, top, 2, bot - top, '#c8904a'); R(L.x + 5, top, 2, bot - top, '#c8904a'); for(let y = top + 4; y < bot; y += 7) if(!L.broken || y < top + 10 || y > bot - 12) R(L.x - 7, y, 14, 2, '#e8b070'); }
    // the giant pizza, the pizzaiolo, a stack of dough
    circ(30, 62, 14, '#e8b060'); circ(30, 62, 11, '#d8482a'); for(const [a, b] of [[-5, -3], [4, -5], [0, 4], [6, 3], [-6, 4]]) circ(30 + a, 62 + b, 2, '#f4f0d8'); R(28, 56, 2, 1, '#3a8a2a');
    const toss = (nextDough < .3) ? 1 : 0; G.person({ kind: 'chef', dir: 1, walk: 0, skin: '#e8b890' }, 64, 76 - 0, t); circ(68 + toss * 6, 50 - toss * 12, 4, '#f0e0c0');
    for(const f of food) if(!f.got) G.food(f.kind, f.x, f.y + Math.sin(t * 3 + f.x) * 1.5);
    for(const u of ups) if(!u.got) G.oneUp(u.x, u.y, t);
    for(const d of dough){ circ(d.x, d.y - 7, 7, '#f0e0c0'); R(d.x - 1 + Math.round(Math.cos(d.spin) * 3), d.y - 8 + Math.round(Math.sin(d.spin) * 3), 2, 2, '#d8c090'); }
    if(dog.climb){ R(dog.x - 6, dog.y - 18, 12, 14, '#a8968c'); R(dog.x - 5, dog.y - 24, 10, 7, '#4f2a1f'); R(dog.x - 8, dog.y - 22, 3, 9, '#2c1610'); R(dog.x + 5, dog.y - 22, 3, 9, '#2c1610'); const s = Math.floor(dog.run) % 2; R(dog.x - 7, dog.y - 16 + (s ? -3 : 0), 3, 4, '#4f2a1f'); R(dog.x + 4, dog.y - 16 + (s ? 0 : -3), 3, 4, '#4f2a1f'); }
    else G.dog(dog.x, dog.y, { dir: dog.dir, ground: dog.ground, run: dog.run, t, sit: over });
  }
  return { update, draw, input, get time(){ return timeLeft; }, get over(){ return over; }, _test: { dog, FL, LAD, get dough(){ return dough; } } };
}
