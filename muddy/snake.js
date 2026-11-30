/* Bonus: TROY BAR, Hoxton Street. Snake style: every plate of jerk chicken Muddy grabs adds a dancer to his conga line. Don't bump into the walls or the line. */
import { W, H, HUD, FOOD, seeded, SKINS, HAIRS } from './gfx.js';

export function create(env){
  const { G, c } = env, { R, px, circ } = G, sfx = k => env.sfx(k);
  const rnd = seeded(51 + env.lap);
  const CS = 10, COLS = 32, ROWS = 20, OX = 0, OY = HUD + 24;   // the dance floor (the band takes up the top)
  let t = 0, timeLeft = 75, over = false, step = 0, stepT = .16 / (1 + env.lap * .15), plates = 0;
  let dir = [1, 0], want = [1, 0];
  const body = [{ x: 8, y: 10 }];
  const dancers = []; // looks for each conga dancer
  let food = null, goat = null, up = null, upDone = false; // (a 1UP: a sock on the dance floor once you've six plates, not for long)
  function place(kind){ for(let n = 0; n < 200; n++){ const x = 1 + Math.floor(rnd() * (COLS - 2)), y = 1 + Math.floor(rnd() * (ROWS - 2)); if(!body.some(b => b.x === x && b.y === y) && !(food && food.x === x && food.y === y)) return { x, y, kind }; } return { x: 2, y: 2, kind }; }
  food = place('jerk');
  function input(kind, down){
    if(!down || over) return;
    const m = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1], jump: null }[kind];
    if(m && !(m[0] === -dir[0] && m[1] === -dir[1])) want = m;
  }
  function end(why){ if(over) return; over = true; sfx(why === 'time' ? 'clear' : 'crash'); env.say(why === 'time' ? 'LAST SONG!' : 'BUMP!'); env.done({ lines: [`JERK CHICKEN ×${plates}`, `CONGA LINE ×${dancers.length}`, `DANCE BONUS +${dancers.length * 100}`] }); env.addScore(dancers.length * 100); }
  function update(dt){
    t += dt; if(over) return;
    timeLeft -= dt; if(timeLeft <= 0){ timeLeft = 0; end('time'); return; }
    step += dt; if(step < stepT) return; step = 0;
    dir = want; const h = body[0], nx = h.x + dir[0], ny = h.y + dir[1];
    if(nx < 1 || ny < 1 || nx >= COLS - 1 || ny >= ROWS - 1 || body.slice(0, -1).some(b => b.x === nx && b.y === ny)){ end('crash'); return; }
    body.unshift({ x: nx, y: ny });
    let grow = false;
    if(food && nx === food.x && ny === food.y){ grow = true; plates++; env.eat('jerk'); env.addScore(FOOD.jerk.pts); sfx('point'); dancers.push({ shirt: ['#ffd23f', '#2f8f5a', '#d22b2b', '#ff4fa0', '#3dd8c8', '#7a4ab0'][dancers.length % 6], skin: SKINS[Math.floor(rnd() * SKINS.length)], hair: HAIRS[Math.floor(rnd() * HAIRS.length)] }); food = place('jerk'); stepT = Math.max(.07, stepT * .97); if(plates % 4 === 0 && !goat) goat = { ...place('curry'), life: 6 }; }
    if(!upDone && plates >= 6){ upDone = true; up = { ...place('sock'), life: 10 }; env.say('A SOCK ON THE FLOOR!'); }
    if(up){ up.life -= stepT; if(nx === up.x && ny === up.y){ env.life(); env.say('A SOCK! 1UP'); sfx('zoom'); up = null; } else if(up.life <= 0) up = null; }
    if(goat && nx === goat.x && ny === goat.y){ env.eat('curry'); env.addScore(500); env.say('CURRY GOAT +500'); sfx('zoom'); goat = null; }
    if(!grow) body.pop();
  }
  function draw(){
    // Troy Bar: deep red walls, the band on the little stage, a patterned rug for a dance floor
    R(0, HUD, W, H - HUD, '#3a0a0a'); R(0, HUD, W, 24, '#5a1010');
    for(let i = 0; i < 4; i++){ const x = 60 + i * 60, bob = Math.sin(t * 8 + i) * 1.5; G.person({ kind: 'band', dir: 1, walk: 0, shirt: ['#ffd23f', '#2f8f5a', '#d22b2b', '#222'][i], skin: SKINS[(i * 2 + 1) % 5], hair: '#111' }, x, HUD + 22 + bob, t);
      if(i === 0) R(x + 4, HUD + 8, 10, 4, '#c8a040'); if(i === 1){ R(x - 9, HUD + 10, 6, 10, '#8a5a2a'); } if(i === 3){ circ(x + 10, HUD + 16, 5, '#888'); } }
    px('TROY BAR · LIVE JAM', W - 6, HUD + 10, 4, '#ffd23f', 'right'); px('HOXTON ST', 6, HUD + 10, 4, '#ffd23f');
    for(let y = 0; y < ROWS; y++) for(let x = 0; x < COLS; x++){ const edge = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1; R(OX + x * CS, OY + y * CS, CS, CS, edge ? '#1a0505' : ((x + y) % 2 ? '#7a2a14' : '#8a3418')); if(!edge && (x * 7 + y * 3) % 11 === 0) R(OX + x * CS + 4, OY + y * CS + 4, 2, 2, '#d8a020'); }
    for(let x = 0; x < W; x += 40){ const on = Math.floor(t * 4 + x / 40) % 3; c.fillStyle = ['rgba(255,210,60,.12)', 'rgba(60,180,90,.12)', 'rgba(210,40,40,.12)'][on]; c.beginPath(); c.arc(x + 20, OY + 100, 60, 0, 7); c.fill(); }
    const cell = (x, y) => [OX + x * CS + CS / 2, OY + y * CS + CS / 2];
    if(food){ const [x, y] = cell(food.x, food.y); G.food('jerk', x, y + Math.sin(t * 6)); }
    if(goat){ const [x, y] = cell(goat.x, goat.y); G.food('curry', x, y); }
    if(up && (up.life > 3 || Math.floor(t * 8) % 2)){ const [x, y] = cell(up.x, up.y); G.oneUp(x, y, t); }
    for(let i = body.length - 1; i >= 1; i--){
      const [x, y] = cell(body[i].x, body[i].y), d = dancers[i - 1];
      if(!d){ circ(x, y, 3, '#a8968c'); continue; }
      G.personTop({ shirt: d.shirt, skin: d.skin, hair: d.hair }, x, y + Math.round(Math.sin(t * 10 + i) * 1));
    }
    const [hx, hy] = cell(body[0].x, body[0].y);
    c.save(); c.translate(hx, hy); c.rotate(Math.atan2(dir[1], dir[0]) + Math.PI / 2); G.dog(0, 6, { top: true, ground: true, run: t * 3, t }); c.restore();
  }
  return { update, draw, input, get time(){ return timeLeft; }, get over(){ return over; }, _test: { body, get food(){ return food; } } };
}
