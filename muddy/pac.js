/* Bonus: SHOREDITCH HOUSE. Pac-Man style: Muddy sneaks round the members' club eating steak,
   four bouncers on his tail. Champagne makes them tipsy for a bit: that's when he can chase THEM. */
import { W, H, HUD, seeded } from './gfx.js';

const MAZE = [
  '############################',
  '#............##............#',
  '#.####.#####.##.#####.####.#',
  '#o####.#####.##.#####.####o#',
  '#..........................#',
  '#.####.##.########.##.####.#',
  '#......##....##....##......#',
  '######.#####.##.#####.######',
  '######.##..........##.######',
  '######.##.###--###.##.######',
  '..........#      #..........',
  '######.##.########.##.######',
  '######.##..........##.######',
  '######.##.########.##.######',
  '#............##............#',
  '#.####.#####.##.#####.####.#',
  '#o..##.......  .......##..o#',
  '###.##.##.########.##.##.###',
  '#......##....##....##......#',
  '#.##########.##.##########.#',
  '#..........................#',
  '############################',
];
const CS = 10, OX = 20, OY = HUD + 2, COLS = 28, ROWS = 22;
const DIRS = [[0, -1], [-1, 0], [0, 1], [1, 0]];

export function create(env){
  const { G, c } = env, { R, px, circ } = G, keys = env.keys, sfx = k => env.sfx(k);
  const rnd = seeded(61 + env.lap);
  let t = 0, timeLeft = 90, over = false, steaks = 0, bouncersOut = 0, rounds = 0, modeT = 0, fright = 0, eatChain = 0, bonus = null, dotsLeft = 0, up = null, upDone = false;
  let grid;
  const pac = { x: 13, y: 16, dir: [-1, 0], want: [-1, 0], run: 0 };
  const GH = [
    { name: 'BLINKY', tie: '#ff3a3a', corner: [26, -2], home: [12, 10], wait: 0 },
    { name: 'PINKY', tie: '#ff9ad8', corner: [1, -2], home: [13, 10], wait: 2 },
    { name: 'INKY', tie: '#3ad8ff', corner: [27, 22], home: [14, 10], wait: 5 },
    { name: 'CLYDE', tie: '#ffb03a', corner: [0, 22], home: [15, 10], wait: 9 },
  ];
  function reset(full){
    if(full){ grid = MAZE.map(r => r.split('')); dotsLeft = grid.flat().filter(ch => ch === '.' || ch === 'o').length; }
    Object.assign(pac, { x: 13, y: 16, dir: [-1, 0], want: [-1, 0] });
    for(const g of GH) Object.assign(g, { x: g.home[0], y: g.home[1], dir: [-1, 0], state: 'home', timer: g.wait / (1 + env.lap * .3), scared: false });
    modeT = 0; fright = 0;
  }
  reset(true);
  const tile = (x, y) => (y === 10 && (x < 0 || x >= COLS)) ? ' ' : (x < 0 || x >= COLS || y < 0 || y >= ROWS) ? '#' : grid[y][x];
  const blocked = (x, y, ghost) => { const ch = tile(x, y); return ch === '#' || (ch === '-' && !(ghost && (ghost.state === 'eyes'))); };
  function move(e, sp, dt, choose){
    let d = sp * dt;
    for(let it = 0; it < 4 && d > 1e-6; it++){
      const cx = Math.round(e.x), cy = Math.round(e.y);
      if(Math.abs(e.x - cx) < 1e-4 && Math.abs(e.y - cy) < 1e-4){
        e.x = cx; e.y = cy; choose(e, cx, cy);
        if(!e.dir[0] && !e.dir[1]) return;
        if(blocked(cx + e.dir[0], cy + e.dir[1], e.ghost ? e : null)){ e.dir = [0, 0]; return; }
      }
      const ax = e.dir[0] ? 'x' : 'y', s = e.dir[0] || e.dir[1], p = e[ax];
      const target = s > 0 ? Math.floor(p + 1e-6) + 1 : Math.ceil(p - 1e-6) - 1, dist = Math.abs(target - p);
      if(d >= dist){ e[ax] = target; d -= dist; } else { e[ax] = p + s * d; d = 0; }
      if(e.x < -1) e.x = COLS; if(e.x > COLS) e.x = -1;
    }
  }
  function pacChoose(e, cx, cy){ if(!blocked(cx + e.want[0], cy + e.want[1])) e.dir = e.want; else if(blocked(cx + e.dir[0], cy + e.dir[1])) e.dir = [0, 0]; eat(cx, cy); }
  function eat(cx, cy){
    const ch = tile(cx, cy);
    if(ch === '.' || ch === 'o'){ grid[cy][cx] = ' '; dotsLeft--; steaks++;
      if(ch === '.'){ env.addScore(10); if(steaks % 4 === 0) sfx('point'); }
      else { env.addScore(50); sfx('zoom'); fright = Math.max(3, 7 - rounds - env.lap); eatChain = 0; env.say('CHAMPAGNE!'); for(const g of GH) if(g.state === 'out'){ g.scared = true; g.dir = [-g.dir[0], -g.dir[1]]; } }
      if(steaks === 70 || steaks === 170) bonus = { x: 13.5, y: 16, life: 9 };
      if(steaks === 120 && !upDone){ upDone = true; let best = null, bd = -1; // (a 1UP: a sock, as far away from Muddy as it can be)
        for(let y = 0; y < ROWS; y++) for(let x = 0; x < COLS; x++){ const ch = MAZE[y][x]; if(ch === '#' || ch === '-') continue; const dd = Math.hypot(x - pac.x, y - pac.y); if(dd > bd){ bd = dd; best = { x, y }; } }
        if(best){ up = { ...best, life: 14 }; env.say('A SOCK! FIND IT!'); } }
      if(dotsLeft <= 0){ rounds++; env.addScore(2000); env.say('ALL THE STEAK! +2000'); sfx('clear'); reset(true); }
    }
  }
  function mode(){ const s = [7, 20, 7, 20, 5]; let a = 0; for(let i = 0; i < s.length; i++){ a += s[i]; if(modeT < a) return i % 2 ? 'chase' : 'scatter'; } return 'chase'; }
  function ghostChoose(g, cx, cy){
    g.ghost = true;
    if(g.state === 'eyes' && cx === 13 && cy === 8){ g.state = 'home'; g.x = g.home[0]; g.y = g.home[1]; g.timer = 1.5; g.dir = [0, 0]; return; }
    let target;
    const m = mode();
    if(g.state === 'eyes') target = [13, 8];
    else if(g.scared){ const opts = DIRS.filter(d => !(d[0] === -g.dir[0] && d[1] === -g.dir[1]) && !blocked(cx + d[0], cy + d[1], g)); if(opts.length) g.dir = opts[Math.floor(rnd() * opts.length)]; return; }
    else if(m === 'scatter') target = g.corner;
    else {
      const p = [Math.round(pac.x), Math.round(pac.y)], pd = pac.dir;
      if(g.name === 'BLINKY') target = p;
      else if(g.name === 'PINKY') target = [p[0] + pd[0] * 4, p[1] + pd[1] * 4];
      else if(g.name === 'INKY'){ const b = GH[0], a = [p[0] + pd[0] * 2, p[1] + pd[1] * 2]; target = [a[0] * 2 - Math.round(b.x), a[1] * 2 - Math.round(b.y)]; }
      else target = Math.hypot(p[0] - cx, p[1] - cy) > 8 ? p : g.corner;
    }
    let best = null, bd = 1e9;
    for(const d of DIRS){
      if(d[0] === -g.dir[0] && d[1] === -g.dir[1] && (g.dir[0] || g.dir[1])) continue;
      if(blocked(cx + d[0], cy + d[1], g)) continue;
      const dd = (cx + d[0] - target[0]) ** 2 + (cy + d[1] - target[1]) ** 2;
      if(dd < bd){ bd = dd; best = d; }
    }
    g.dir = best || [-g.dir[0], -g.dir[1]];
  }
  function input(kind, down){
    if(kind === 'up') keys.up = down;
    if(!down || over) return;
    const m = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[kind];
    if(m){ pac.want = m; if(m[0] === -pac.dir[0] && m[1] === -pac.dir[1]) pac.dir = m; if(!pac.dir[0] && !pac.dir[1]) pac.dir = m; }
  }
  function end(why){ if(over) return; over = true; sfx(why === 'time' ? 'clear' : 'crash'); env.say(why === 'time' ? 'CLOSING TIME!' : 'SPOTTED!'); env.done({ lines: [`STEAKS ×${steaks}`, `BOUNCERS CHASED ×${bouncersOut}`, rounds ? `ROOMS CLEARED ×${rounds}` : `MEMBERS ONLY!`] }); }
  function update(dt){
    t += dt; if(over) return;
    timeLeft -= dt; if(timeLeft <= 0){ timeLeft = 0; end('time'); return; }
    if(fright > 0){ fright -= dt; if(fright <= 0) for(const g of GH) g.scared = false; } else modeT += dt;
    const sp = 1 + rounds * .08 + env.lap * .12;
    move(pac, 7.2 * sp, dt, pacChoose); if(pac.dir[0] || pac.dir[1]) pac.run += dt * 8;
    for(const g of GH){
      if(g.state === 'home'){ g.timer -= dt; g.bob = Math.sin(t * 6 + g.home[0]) * .2; if(g.timer <= 0){ g.state = 'leaving'; g.lt = 0; } continue; }
      if(g.state === 'leaving'){ g.lt += dt * 2; const a = Math.min(1, g.lt); g.x = g.home[0] + (13 - g.home[0]) * a; g.y = 10 - 2 * a; if(a >= 1){ g.x = 13; g.y = 8; g.state = 'out'; g.dir = [-1, 0]; g.scared = fright > 0; } continue; }
      const tunnel = Math.round(g.y) === 10 && (g.x < 6 || g.x > 21);
      const gs = g.state === 'eyes' ? 14 : g.scared ? 4 : tunnel ? 4 : 6.6 * sp;
      move(g, gs, dt, ghostChoose);
      if(g.state === 'out' && Math.hypot(g.x - pac.x, g.y - pac.y) < .7){
        if(g.scared){ g.scared = false; g.state = 'eyes'; bouncersOut++; const pts = [200, 400, 800, 1600][Math.min(3, eatChain++)]; env.addScore(pts); env.say(`+${pts}`); sfx('stomp'); }
        else { end('caught'); return; }
      }
    }
    if(up){ up.life -= dt; if(up.life <= 0) up = null; else if(Math.abs(pac.x - up.x) < .8 && Math.abs(pac.y - up.y) < .8){ env.life(); env.say('A SOCK! 1UP'); sfx('clear'); up = null; } }
    if(bonus){ bonus.life -= dt; if(bonus.life <= 0) bonus = null; else if(Math.abs(pac.x - bonus.x) < .8 && Math.abs(pac.y - bonus.y) < .6){ env.addScore(500); env.eat('steak'); env.say('T-BONE +500'); sfx('zoom'); bonus = null; } }
  }
  const sx = x => OX + x * CS + CS / 2, sy = y => OY + y * CS + CS / 2;
  function draw(){
    R(0, HUD, W, H - HUD, '#120c08');
    for(let y = 0; y < ROWS; y++) for(let x = 0; x < COLS; x++){
      const ch = MAZE[y][x], X = OX + x * CS, Y = OY + y * CS;
      if(ch === '#'){
        const pool = y >= 2 && y <= 3 && x >= 22 && x <= 25;
        R(X, Y, CS, CS, pool ? '#2a7ab8' : '#3a2418');
        const open = (a, b) => MAZE[b] && MAZE[b][a] && MAZE[b][a] !== '#';
        if(open(x, y - 1)) R(X, Y, CS, 2, pool ? '#9ad8ff' : '#8a5a2a'); if(open(x, y + 1)) R(X, Y + CS - 2, CS, 2, '#6a4024'); if(open(x - 1, y)) R(X, Y, 2, CS, '#7a4a28'); if(open(x + 1, y)) R(X + CS - 2, Y, 2, CS, '#6a4024');
      } else if(ch === '-'){ R(X, Y + 4, CS, 2, '#c8a040'); }
      else R(X, Y, CS, CS, (x + y) % 2 ? '#1f3a2a' : '#22402e');
    }
    px('BAR', sx(3.5), sy(2.5) + 3, 4, '#c8a040', 'center'); px('LIBRARY', sx(9), sy(2.5) + 3, 4, '#c8a040', 'center'); px('GAMES', sx(18), sy(2.5) + 3, 4, '#c8a040', 'center'); px('POOL', sx(23.5), sy(2.5) + 3, 4, '#fff', 'center');
    px('SITTING ROOM', sx(6.5), sy(19) + 3, 4, '#c8a040', 'center'); px('ROOFTOP', sx(20.5), sy(19) + 3, 4, '#c8a040', 'center'); px('VIP', sx(13.5), sy(10) + 3, 4, '#c8a040', 'center');
    for(let y = 0; y < ROWS; y++) for(let x = 0; x < COLS; x++){ const ch = grid[y][x];
      if(ch === '.'){ R(sx(x) - 2, sy(y) - 1, 4, 3, '#b8403a'); R(sx(x) - 1, sy(y) - 1, 1, 1, '#f0e6d8'); }
      if(ch === 'o' && Math.floor(t * 4) % 2) G.food('champagne', sx(x), sy(y) + 1); }
    if(bonus) G.food('steak', sx(bonus.x), sy(bonus.y));
    if(up && (up.life > 3 || Math.floor(t * 8) % 2)){ c.save(); c.translate(sx(up.x), sy(up.y)); c.scale(.8, .8); G.oneUp(0, 4, t); c.restore(); }
    c.save(); c.translate(sx(pac.x), sy(pac.y)); c.rotate(Math.atan2(pac.dir[1] || (pac.dir[0] ? 0 : -1), pac.dir[0]) + Math.PI / 2); c.scale(.55, .55); G.dog(0, 4, { top: true, ground: pac.dir[0] || pac.dir[1], run: pac.run, t }); c.restore();
    for(const g of GH){
      const x = sx(g.x), y = sy(g.y + (g.bob || 0));
      if(g.state === 'eyes'){ R(x - 4, y - 1, 8, 2, '#111'); R(x - 3, y - 1, 2, 1, '#fff'); continue; }
      const flash = g.scared && fright < 1.5 && Math.floor(t * 8) % 2;
      c.save(); c.translate(x, y); c.scale(.75, .75);
      if(g.scared){ G.personTop({ kind: 'bouncer', scared: !flash, shirt: '#fff' }, 0, 0); R(-3, -6, 6, 2, flash ? '#fff' : '#ffd23f'); }
      else { G.personTop({ kind: 'bouncer' }, 0, 0); R(-1, -1, 2, 6, g.tie); R(-3, -2, 6, 1, '#111'); }
      c.restore();
    }
  }
  return { update, draw, input, get time(){ return timeLeft; }, get over(){ return over; }, _test: { pac, GH, get grid(){ return grid; } } };
}
