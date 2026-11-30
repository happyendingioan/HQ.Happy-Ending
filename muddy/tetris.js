/* Bonus: RUSH HOUR at Liverpool Street. Tetris style: pack the commuters into the 08:12 carriage. Every full row, a train departs. */
import { W, H, HUD, seeded, SKINS, HAIRS } from './gfx.js';

const SHAPES = {
  I: [[0, 1], [1, 1], [2, 1], [3, 1]], O: [[1, 0], [2, 0], [1, 1], [2, 1]], T: [[1, 0], [0, 1], [1, 1], [2, 1]],
  S: [[1, 0], [2, 0], [0, 1], [1, 1]], Z: [[0, 0], [1, 0], [1, 1], [2, 1]], J: [[0, 0], [0, 1], [1, 1], [2, 1]], L: [[2, 0], [0, 1], [1, 1], [2, 1]],
};
const COATS = { I: '#3a5a8a', O: '#c8a040', T: '#7a4ab0', S: '#2f8f5a', Z: '#c8342b', J: '#1b2540', L: '#d8702a' };
const CW = 10, CH = 10, GW = 10, GH = 20, OX = 110, OY = HUD + 14;

export function create(env){
  const { G, c } = env, { R, px, circ } = G, keys = env.keys, sfx = k => env.sfx(k);
  const rnd = seeded(71 + env.lap);
  let t = 0, timeLeft = 90, over = false, lines = 0, trains = 0, fallT = 0, lockT = 0, moveT = 0, barkT = 0, flashRows = [], flashT = 0;
  const well = Array.from({ length: GH }, () => Array(GW).fill(null));
  const bag = []; const next = () => { if(!bag.length){ const k = Object.keys(SHAPES); while(k.length) bag.push(k.splice(Math.floor(rnd() * k.length), 1)[0]); } return bag.pop(); };
  let cur = null, nextK = next(), pieces = 0; // (the 6th and 18th groups each have someone with a sock: send their row off for a 1UP)
  const look = () => ({ skin: SKINS[Math.floor(rnd() * SKINS.length)], hair: HAIRS[Math.floor(rnd() * HAIRS.length)] });
  function spawn(){ const k = nextK; nextK = next(); cur = { k, x: 3, y: -1, cells: SHAPES[k].map(p => [...p]), looks: [look(), look(), look(), look()] }; pieces++; if(pieces === 6 || pieces === 18) cur.looks[Math.floor(rnd() * 4)].sock = true; if(hits(cur.cells, cur.x, cur.y)) end('full'); }
  const hits = (cells, x, y) => cells.some(([a, b]) => { const X = x + a, Y = y + b; return X < 0 || X >= GW || Y >= GH || (Y >= 0 && well[Y][X]); });
  function rotate(){ const n = cur.k === 'I' ? 3 : 2; if(cur.k === 'O') return; const cells = cur.cells.map(([a, b]) => [n - b, a]); for(const k of [0, -1, 1, -2, 2]) if(!hits(cells, cur.x + k, cur.y)){ cur.cells = cells; cur.x += k; sfx('jump'); return; } }
  function shift(d){ if(!hits(cur.cells, cur.x + d, cur.y)){ cur.x += d; lockT = 0; } }
  function lock(){
    cur.cells.forEach(([a, b], i) => { const Y = cur.y + b; if(Y >= 0) well[Y][cur.x + a] = { coat: COATS[cur.k], ...cur.looks[i] }; else end('full'); });
    sfx('stomp'); env.addScore(10);
    const full = []; for(let y = 0; y < GH; y++) if(well[y].every(Boolean)) full.push(y);
    for(const y of full) for(const o of well[y]) if(o.sock){ o.sock = false; env.life(); setTimeout(() => env.say('A SOCK! 1UP'), 700); sfx('clear'); }
    if(full.length){ flashRows = full; flashT = .3; lines += full.length; trains++; const pts = [0, 100, 300, 500, 800][full.length] * (1 + Math.floor(lines / 10)); env.addScore(pts); env.say(full.length === 4 ? 'FULL TRAIN! +' + pts : 'DEPARTED +' + pts); sfx(full.length === 4 ? 'clear' : 'point'); barkT = .6; }
    cur = null;
  }
  function clearRows(){ for(const y of flashRows){ well.splice(y, 1); well.unshift(Array(GW).fill(null)); } flashRows = []; }
  function input(kind, down){
    if(kind === 'up') keys.up = down;
    if(!down || over || !cur) return;
    if(kind === 'left'){ shift(-1); moveT = -.18; } if(kind === 'right'){ shift(1); moveT = -.18; }
    if(kind === 'up' || kind === 'jump') rotate();
    if(kind === 'bark'){ while(!hits(cur.cells, cur.x, cur.y + 1)){ cur.y++; env.addScore(2); } lock(); }
  }
  function end(why){ if(over) return; over = true; sfx(why === 'time' ? 'clear' : 'crash'); env.say(why === 'time' ? 'RUSH HOUR OVER!' : 'STATION CLOSED!'); env.done({ lines: [`TRAINS DEPARTED ×${trains}`, `ROWS PACKED ×${lines}`, `COMMUTERS ×${well.flat().filter(Boolean).length}`] }); }
  function update(dt){
    t += dt; if(over) return;
    timeLeft -= dt; if(timeLeft <= 0){ timeLeft = 0; end('time'); return; }
    barkT = Math.max(0, barkT - dt);
    if(flashT > 0){ flashT -= dt; if(flashT <= 0) clearRows(); return; }
    if(!cur){ spawn(); if(over) return; }
    moveT += dt; if(moveT > .07 && (keys.left || keys.right)){ moveT = 0; shift(keys.left ? -1 : 1); }
    const speed = Math.max(.08, .7 - Math.floor(lines / 6) * .08 - env.lap * .1);
    fallT += dt * (keys.down ? 8 : 1);
    if(fallT >= speed){ fallT = 0; if(!hits(cur.cells, cur.x, cur.y + 1)){ cur.y++; lockT = 0; if(keys.down) env.addScore(1); } else { lockT += speed; if(lockT > .4 || keys.down) lock(); } }
  }
  function cell(x, y, o, ghost){
    const X = OX + x * CW, Y = OY + y * CH;
    if(ghost){ c.strokeStyle = 'rgba(255,255,255,.25)'; c.strokeRect(X + .5, Y + .5, CW - 1, CH - 1); return; }
    R(X, Y, CW, CH, o.coat); R(X, Y, CW, 1, 'rgba(255,255,255,.25)'); circ(X + 5, Y + 5, 3, o.hair); R(X + 3, Y + 6, 4, 2, o.skin);
    if(o.sock){ const b = Math.floor(t * 6) % 2; R(X + 6, Y + 1, 3, 5, b ? '#ffd23f' : '#d22b2b'); R(X + 6, Y + 5, 4, 2, b ? '#ffd23f' : '#d22b2b'); }
  }
  function draw(){
    // the platform: tiles, the yellow line, the carriage
    R(0, HUD, W, H - HUD, '#8a8a86'); for(let y = HUD; y < H; y += 16) for(let x = 0; x < W; x += 16) R(x + 1, y + 1, 14, 14, '#9a9a94');
    R(OX - 6, OY - 6, GW * CW + 12, GH * CH + 12, '#d22b2b'); R(OX - 4, OY - 4, GW * CW + 8, GH * CH + 8, '#e8e8ec'); R(OX, OY, GW * CW, GH * CH, '#2a2a34');
    for(let y = 0; y < GH; y += 4) R(OX, OY + y * CH, GW * CW, 1, '#33333e');
    R(OX - 10, OY - 6, 4, GH * CH + 12, '#ffd23f');
    // the departure board, the next group of commuters
    R(8, HUD + 14, 92, 56, '#111'); px('NEXT', 54, HUD + 26, 5, '#ffb030', 'center'); for(const [a, b] of SHAPES[nextK]) cell(-10 + a + (nextK === 'I' ? 0 : .5), 4 + b, { coat: COATS[nextK], hair: '#2a1a10', skin: '#f1c8a0' });
    R(8, HUD + 80, 92, 40, '#111'); px('08:12', 54, HUD + 94, 6, '#ffb030', 'center'); px('LIVERPOOL ST', 54, HUD + 108, 4, '#ffb030', 'center');
    px('RUSH HOUR', 54, HUD + 138, 6, '#fff', 'center'); px('TRAINS ' + trains, 54, HUD + 154, 5, '#ffd23f', 'center'); px('ROWS ' + lines, 54, HUD + 166, 5, '#9ad8ff', 'center');
    px('↑ TURN', 270, HUD + 150, 4, '#fff', 'center'); px('↓ DROP', 270, HUD + 162, 4, '#fff', 'center'); px('X SLAM', 270, HUD + 174, 4, '#fff', 'center');
    for(let y = 0; y < GH; y++) for(let x = 0; x < GW; x++) if(well[y][x]) cell(x, y, flashRows.includes(y) && Math.floor(t * 20) % 2 ? { coat: '#fff', hair: '#fff', skin: '#fff' } : well[y][x]);
    if(cur){ let gy = cur.y; while(!hits(cur.cells, cur.x, gy + 1)) gy++; for(const [a, b] of cur.cells) if(gy + b >= 0) cell(cur.x + a, gy + b, null, true); cur.cells.forEach(([a, b], i) => { if(cur.y + b >= 0) cell(cur.x + a, cur.y + b, { coat: COATS[cur.k], ...cur.looks[i] }); }); }
    // Muddy, the platform dog, barking at the doors
    G.dog(262, OY + 120, { dir: -1, ground: true, sit: !barkT, bark: barkT > 0, barkT: .6 - barkT, t });
    px('MIND THE GAP', W / 2 + 6, H - 4, 4, '#ffd23f', 'center');
  }
  return { update, draw, input, get time(){ return timeLeft; }, get over(){ return over; }, _test: { well, get cur(){ return cur; } } };
}
