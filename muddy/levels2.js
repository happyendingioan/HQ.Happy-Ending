/* Muddy on the Loose!: Worlds 4-5. The City and the Tube, then the long way home to Forest Hill. */
import { W, H, TS, HUD } from './gfx.js';
import { rep, decor } from './decor.js';

const sky = (G, col) => G.R(0, HUD, W, H - HUD, col);
const grad = (G, a, b) => { const g = G.c.createLinearGradient(0, HUD, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); G.c.fillStyle = g; G.c.fillRect(0, HUD, W, H - HUD); };
const clouds = (G, p, y = 40) => rep(p * .3, 170, x => { G.circ(x + 30, y, 12, 'rgba(255,255,255,.8)'); G.circ(x + 46, y - 4, 15, 'rgba(255,255,255,.8)'); G.circ(x + 62, y, 11, 'rgba(255,255,255,.8)'); });
const grassTile = top => (G, ch, sx, sy, gx, gy, t, g) => { if(ch !== '#') return false; const { R } = G; R(sx, sy, TS, TS, '#6a4a2a'); if(!g[gy - 1] || g[gy - 1][gx] !== '#'){ R(sx, sy, TS, 4, top || '#4a9a3a'); R(sx + (gx * 5) % 12, sy - 2, 2, 2, top || '#4a9a3a'); } else if((gx + gy) % 3 === 0) R(sx + 5, sy + 6, 3, 2, '#5a3a1a'); return true; };
const awningTile = (G, ch, sx, sy, gx, gy, t) => { if(ch !== '^') return false; const { R } = G; const cols = ['#d22b2b', '#2f8f5a', '#3d6fd8', '#ff7a2a'][gx % 4]; for(let i = 0; i < TS; i += 4) R(sx + i, sy + 2, 4, 6, i % 8 ? '#fff' : cols); R(sx, sy + 8, TS, 2, cols); R(sx + 7, sy + 10, 2, 6, '#555'); return true; };

export const W4 = [
  { id: 'bricklane', name: 'BRICK LANE', sub: 'SUNDAY MARKET', w: 210, time: 220, seed: 17, decor, tile: awningTile,
    theme: { floor: '#5a5a5a', floorTop: '#8a8a86', block: '#8a4a32', blockTop: '#a86a4a', ledge: '#555' }, shirts: ['#c84a2a', '#2a6a8a', '#8a5a2a', '#ffd23f', '#3a3a3a'], shouts: ['TABLE FOR ONE?', 'BEST CURRY ON THE LANE!', 'MUDDY!', 'TWO FOR A FIVER!'], common: ['beigel', 'kale', 'broccoli'],
    back(G, camX){ const { R, px, c } = G, p = camX * .4; sky(G, '#9ac0e0'); clouds(G, camX);
      R(Math.round(240 - p * .2 % 600), 30, 18, 140, '#5a2a1a'); px('TRUMAN', Math.round(249 - p * .2 % 600), 44, 3, '#fff', 'center'); // the Truman Brewery chimney
      rep(p, 170, (x, n) => { const m = ((n % 3) + 3) % 3; R(x, 90, 160, 100, ['#7a3e2a', '#8a4a32', '#6a3424'][m]);
        // street art on the walls
        if(m === 0){ G.circ(x + 50, 130, 26, '#ffd23f'); G.circ(x + 50, 130, 18, '#ff4fa0'); R(x + 80, 110, 40, 40, '#3dd8c8'); R(x + 86, 116, 28, 28, '#2a2a2a'); px('MUD', x + 100, 134, 6, '#fff', 'center'); }
        if(m === 1){ for(let i = 0; i < 6; i++) R(x + 20 + i * 20, 104 + (i % 2) * 10, 16, 60, ['#ff4fa0', '#7a4ab0', '#3dd8c8', '#ffd23f', '#d22b2b', '#2f8f5a'][i]); }
        if(m === 2){ for(let y = 98; y < 180; y += 20) for(let wx = 12; wx < 150; wx += 30) R(x + wx, y, 18, 12, '#2a3a4a'); }
      }); R(0, 186, W, 4, '#3a3a3a'); },
    build(L){ L.ground(0, 209);
      L.decor(4, 12, 'stall', '#d22b2b').bounce(6, 10).bounce(7, 10).food(5, 7, 4, 'beigel').jar(10, 6, 'ball').guard(16).pigeon(20, 6, 10);
      L.decor(24, 12, 'beigelshop').block(30, 10, 3, 2).food(30, 9, 3, 'beigel').commuters(36, 60, 12, 3, { speed: 40 }).bounce(42, 10).bounce(48, 10).decor(40, 12, 'stall', '#2f8f5a').food(42, 5, 8, 'curry');
      L.hazard(62, 12, 18, 150, 'cyclist').guard(66, 12, { chase: true }).pigeon(68, 5, 12).ledge(70, 7, 8).food(70, 6, 8).jar(74, 3, 'roast').gold(76, 1).ledge(75, 2, 3).warp(77, 2, 'pac', 'vent');
      L.check(84).decor(86, 12, 'stall', '#3d6fd8').bounce(88, 10).bounce(89, 10).food(87, 6, 4, 'curry').guard(94).guard(100, 12, { chase: true }).commuters(104, 140, 12, 4, { speed: 50 });
      L.decor(108, 12, 'stall', '#ff7a2a').bounce(110, 10).bounce(111, 10).ledge(114, 6, 10).food(114, 5, 10, 'beigel').pigeon(116, 3, 8).hidden(120, 8, 'life').thrower(128, 12, 'flyer');
      L.gap(142, 145).food(142, 9, 4).guard(150).decor(154, 12, 'stall', '#d22b2b').bounce(156, 10).bounce(157, 10).food(155, 6, 4, 'jerk').hazard(160, 12, 20, 170, 'cyclist').pigeon(166, 5, 10);
      L.guard(176, 12, { chase: true }).guard(184).big(192, 9, 'chicken').block(190, 10, 4, 2).decor(196, 12, 'lamp').exit(202, 12, { label: 'EBOR ST' }); } },
  { id: 'liverpoolst', name: 'LIVERPOOL STREET', sub: 'RUSH HOUR AT THE BARRIERS', w: 200, time: 220, seed: 18, decor, guardKind: 'conductor',
    theme: { floor: '#9a968e', floorTop: '#c8c4bc', block: '#3a3a40', blockTop: '#5a5a66', ledge: '#6a7a8a' }, shirts: ['#2a2a3a', '#5a5a5a', '#1b2540', '#8a6a4a'], shouts: ['TICKETS PLEASE!', 'NO DOGS ON THE CONCOURSE!', 'MUDDY!', 'STAND CLEAR!'], common: ['croissant', 'kale', 'broccoli'],
    back(G, camX){ const { R, px, c } = G, p = camX * .3; sky(G, '#d8dce0');
      rep(p, 110, x => { c.strokeStyle = '#3a4a5a'; c.lineWidth = 4; c.beginPath(); c.arc(x + 55, 130, 70, Math.PI, 0); c.stroke(); c.lineWidth = 2; for(let i = 1; i < 6; i++){ c.beginPath(); c.moveTo(x + 55, 130); c.lineTo(x + 55 + Math.cos(Math.PI + i * Math.PI / 6) * 70, 130 + Math.sin(Math.PI + i * Math.PI / 6) * 70); c.stroke(); } R(x + 53, 130, 4, 60, '#3a4a5a'); });
      R(0, HUD, W, 14, 'rgba(255,255,255,.4)'); rep(p * 1.2, 400, x => { R(x + 100, 70, 140, 44, '#111'); px('DEPARTURES', x + 170, 80, 4, '#ffb030', 'center'); for(let i = 0; i < 3; i++) px(['09:41 CAMBRIDGE', '09:44 STANSTED EXP', '09:47 CHINGFORD'][i], x + 106, 92 + i * 8, 4, '#ffb030'); }); },
    build(L){ L.ground(0, 199);
      L.food(4, 11, 6, 'croissant').jar(8, 7, 'ball').pigeon(12, 6, 10).commuters(14, 44, 12, 4, { speed: 70 });
      L.door(26, 11, 2, { kind: 'barrier', open: 1.0, closed: 1.4 }).door(30, 11, 2, { kind: 'barrier', open: 1.0, closed: 1.4, phase: .8 }).door(34, 11, 2, { kind: 'barrier', open: 1.0, closed: 1.4, phase: 1.6 }).guard(40).guard(46, 12, { chase: true });
      L.plat(50, 11, 3, { dx: 3, dy: -4, period: 5, kind: 'lift' }).ledge(56, 6, 10).food(56, 5, 10).pigeon(58, 3, 8).gold(64, 2).decor(66, 12, 'bench').commuters(70, 110, 12, 5, { speed: 80 });
      L.check(72).block(78, 9, 6, 3).decor(78, 9, 'board').food(78, 8, 6, 'croissant').jar(80, 5, 'roast').guard(88).inspector(94).box(98, 11, 2, 1).box(98, 10).hidden(99, 7, 'life');
      for(let i = 0; i < 4; i++) L.door(106 + i * 4, 11, 2, { kind: 'barrier', open: .9, closed: 1.2, phase: i * .5 });
      L.ledge(106, 7, 14).food(106, 6, 14, 'beigel').guard(124, 12, { chase: true }).plat(128, 11, 3, { dx: 3, dy: -4, period: 4.5, kind: 'lift' }).ledge(134, 6, 8).food(134, 5, 8).pigeon(136, 3, 8);
      L.secretBox(146, 9).warp(143, 12, 'tetris', 'hatch', { hidden: true }).commuters(140, 180, 12, 5, { speed: 90 }).inspector(150).guard(160).guard(168, 12, { chase: true }).big(176, 9, 'chicken').block(174, 10, 4, 2);
      L.decor(184, 12, 'roundel', 'UNDERGROUND').exit(190, 12, { label: 'TUBE ↓' }); } },
  { id: 'tube', name: 'THE TUBE', sub: 'MIND THE GAP', w: 200, time: 200, seed: 19, decor, sway: 90,
    theme: { floor: '#3a3a5a', floorTop: '#5a5a7a', block: '#8a2a4a', blockTop: '#a83a5a', ledge: '#c8c8c8' }, shirts: ['#2a2a3a', '#5a5a5a', '#c84a2a', '#2a6a8a'], shouts: ['MIND THE DOORS!', 'NO DOGS ON SEATS!', 'MUDDY!'],
    back(G, camX, camY, t){ const { R, px } = G, p = camX; sky(G, '#d8d8d0');
      rep(p, 80, x => { R(x + 10, 40, 56, 40, '#0a0a10'); const l = (t * 400 + x * 3) % 320; R(x + 10 + (l % 56), 58, 6, 2, '#ffd68c'); R(x + 8, 38, 60, 2, '#888'); R(x + 8, 80, 60, 2, '#888'); });
      R(0, 26, W, 8, '#fff'); for(let i = 0; i < 8; i++) R(i * 44 - (p * .1 % 44), 29, 30, 2, ['#d22b2b', '#3d6fd8', '#ffd23f', '#2f8f5a', '#111', '#7a4ab0', '#8a8a8a', '#e85d9a'][i]);
      R(0, 100, W, 100, '#3a3a5a'); for(let x = -(p % 16); x < W; x += 16) R(x, 100, 1, 100, 'rgba(0,0,0,.12)'); },
    tile(G, ch, sx, sy, gx, gy, t, g){ const { R } = G; if(ch === '=' ){ R(sx, sy, TS, TS, '#8a2a4a'); R(sx, sy, TS, 3, '#c84a6a'); for(let i = 0; i < TS; i += 4) R(sx + i, sy + 5, 2, 2, '#3d6fd8'); R(sx, sy + TS - 3, TS, 3, '#3a3a40'); return true; } return false; },
    build(L){ L.ground(0, 199);
      // carriages, coupled with a gap you must jump; seats, handrails, the inspector who creeps up when you look away
      const car = (x0, x1) => { for(let x = x0 + 3; x < x1 - 3; x += 9) L.block(x, 11, 4, 1); L.ledge(x0 + 1, 6, x1 - x0 - 1); };
      car(0, 40); L.food(3, 10, 30).jar(10, 3, 'ball').commuters(4, 36, 12, 3, { speed: 30 }).food(2, 5, 36, 'croissant');
      L.gap(40, 41); car(42, 82); L.inspector(70).commuters(46, 80, 12, 3, { speed: 35 }).food(44, 10, 34).jar(60, 3, 'roast').gold(62, 4);
      L.gap(82, 83); car(84, 124); L.check(86).door(100, 11, 4, { kind: 'tube', open: 1.6, closed: 1.4 }).inspector(116).commuters(88, 122, 12, 4, { speed: 40 }).food(86, 10, 34, 'beigel').hidden(110, 3, 'life');
      L.gap(124, 125); car(126, 166); L.inspector(140).inspector(160).commuters(128, 164, 12, 4, { speed: 45 }).food(128, 10, 34).food(128, 5, 36, 'carrot');
      L.gap(166, 167); car(168, 199); L.door(178, 11, 4, { kind: 'tube', open: 1.4, closed: 1.6 }).big(186, 9, 'chicken').exit(192, 12, { label: 'WESTMINSTER' }); } },
];

/* ---------------- World 5: the long way home ---------------- */
export const W5 = [
  { id: 'bigben', name: 'BIG BEN', sub: 'CLIMB THE CLOCK TOWER', w: 20, h: 66, time: 240, seed: 20, start: [3, 64], decor, bell: 9, guardKind: 'walker',
    theme: { floor: '#6a5a3a', floorTop: '#8a7a5a', block: '#5a4a2a', blockTop: '#8a7a4a', ledge: '#8a6a2a' }, shirts: ['#d22b2b', '#3d6fd8', '#ffd23f', '#2a2a2a'], shouts: ['IS THAT A DOG?!', 'SELFIE!', 'MUDDY!', 'BONG!'],
    back(G, camX, camY, t){ const { R } = G, y0 = HUD - camY * .5; grad(G, '#3a2a1a', '#1a120a'); for(let y = y0; y < H; y += 24) for(let x = 0; x < W; x += 32) R(x + ((y - y0) / 24 % 2) * 16, y, 30, 22, '#4a3820');
      decor(G, { kind: 'cog', data: .6 }, 60, y0 + 400, t); decor(G, { kind: 'cog', data: -.8 }, 250, y0 + 250, t); decor(G, { kind: 'cog', data: .5 }, 90, y0 + 140, t); decor(G, { kind: 'clockface' }, 160, y0 + 90, t); },
    build(L){ const F = L.F; L.ground(0, 19, F);
      L.decor(8, F, 'sign', 'NO DOGS IN THE TOWER').guard(14, F).food(2, F - 1, 8).jar(5, F - 4, 'ball');
      // spiral stairs of ledges, cogs to ride, the pendulum, and the bell that freezes everyone when it rings
      for(let i = 0; i < 9; i++){ const y = F - 4 - i * 6, left = i % 2 === 0; L.ledge(left ? 1 : 12, y, 7).food(left ? 2 : 13, y - 1, 5, i % 3 ? null : 'chicken'); L.ledge(left ? 10 : 4, y - 3, 5); }
      L.plat(10, F - 22, 3, { r: 2.5, circle: true, period: 4, kind: 'cog', phase: 0 }).plat(10, F - 34, 3, { r: 3, circle: true, period: 5, kind: 'cog', phase: 2 });
      for(const p of L.ents) if(p.t === 'plat' && p.circle) Object.assign(p, { r: p.r * TS });
      L.swing(10, F - 18, 6, { amp: .9, period: 3.4 }).swing(10, F - 42, 5, { amp: 1, period: 2.8, phase: 1 });
      L.pigeon(3, F - 26, 12).pigeon(4, F - 46, 10).guard(4, F - 28).guard(14, F - 40, { chase: true }).check(3, F - 28 + 0);
      L.hidden(9, F - 30, 'life').gold(16, F - 51).jar(9, F - 52, 'roast').jar(16, F - 38, 'warp').warp(18, F - 34, 'eye', 'window', { hidden: true });
      L.floor(0, 19, F - 58, '=').ledge(8, F - 58, 4).decor(10, F - 58, 'bell').food(2, F - 59, 5, 'steak').exit(14, F - 58, { label: 'THE BELL' });
    } },
  { id: 'eye', name: 'BONUS · THE LONDON EYE', sub: 'HOP BETWEEN THE PODS', bonus: true, w: 40, h: 28, time: 60, seed: 21, start: [3, 26], decor, common: ['steak', 'chicken', 'sausage'],
    theme: { floor: '#7a7a72', floorTop: '#a8a89a', block: '#555', blockTop: '#777', ledge: '#ddd' },
    back(G, camX, camY, t){ const { R, c } = G; grad(G, '#ff9a5a', '#3a2a6a'); const y0 = HUD - camY * .5 + 200;
      rep(camX * .3, 140, (x, n) => { R(x, y0 - 40 - (n % 3) * 20, 40, 300, '#2a2040'); R(x + 50, y0 - 20, 30, 300, '#2a2040'); });
      R(0, y0 + 120, W, 200, '#2a4a6a'); for(let i = 0; i < 12; i++) R((i * 47 + t * 20) % W, y0 + 130 + (i * 13) % 40, 12, 1, 'rgba(255,255,255,.3)'); },
    front(G, camX, camY){ },
    decorBehind: true,
    build(L){ const F = L.F; L.ground(0, 39, F);
      L.wheel(20, 13, 10, 10, { w: 3, period: 22 });
      for(const p of L.ents) if(p.t === 'plat') Object.assign(p, { x: 20 * TS, y: 13 * TS });
      for(let i = 0; i < 24; i++){ const a = i / 24 * Math.PI * 2; L.big(Math.round(20 + Math.cos(a) * 7), Math.round(13 + Math.sin(a) * 7), i % 6 === 0 ? 'chicken' : i % 4 === 0 ? 'steak' : 'kale'); }
      L.big(20, 1, 'goldbone').food(2, F - 1, 6).food(32, F - 1, 6).ledge(1, 18, 4).ledge(35, 18, 4).food(1, 17, 4, 'sausage').food(35, 17, 4, 'sausage').bounce(8).bounce(31);
      L.hidden(37, 14, 'life').decor(20, 13, 'eyehub');
    },
    plat(G, p, sx, sy, t){ return false; } },
  { id: 'hydepark', name: 'HYDE PARK', sub: 'SQUIRRELS! SWANS! DECKCHAIRS!', w: 210, time: 220, seed: 22, decor, tile: (G, ch, sx, sy, gx, gy, t, g) => { if(ch === '^'){ decor(G, { kind: 'deckchair' }, sx, sy + TS, t); return true; } return grassTile()(G, ch, sx, sy, gx, gy, t, g); },
    theme: { floor: '#6a4a2a', floorTop: '#4a9a3a', block: '#7a7a6a', blockTop: '#9a9a8a', ledge: '#8a5a2a' }, shirts: ['#2f6a3a', '#3a5a3a'], shouts: ['KEEP OFF THE GRASS!', 'LEAD ON PLEASE!', 'MUDDY!', 'NO DOGS IN THE SERPENTINE!'],
    back(G, camX){ const { R, px } = G, p = camX * .4; grad(G, '#9ad0f0', '#d8eef8'); clouds(G, camX);
      rep(p * .5, 260, x => { R(x + 40, 100, 140, 80, '#a8b8a8'); R(x + 60, 80, 100, 20, '#b8c8b8'); }); rep(p, 90, x => { G.circ(x + 40, 150, 30, '#3a7a3a'); G.circ(x + 70, 160, 24, '#2f6a32'); }); R(0, 176, W, 20, '#5aa84a'); },
    build(L){ L.ground(0, 209);
      L.decor(4, 12, 'tree', 1).critter(12).critter(18).jar(10, 7, 'ball').bounce(22).food(20, 6, 6).pigeon(26, 6, 10).dropper(30, 7, 'conker');
      L.water(36, 62, 10).critter(42, 10, 'swan').critter(56, 10, 'swan').plat(40, 10, 3, { dx: 5, period: 6, kind: 'boat' }).plat(52, 10, 3, { dx: 4, period: 5, phase: 2, kind: 'boat' }).food(37, 8, 24, null).gold(49, 3);
      L.guard(68, 12, { chase: true }).critter(72).bounce(76).bounce(80).food(75, 5, 7).decor(84, 12, 'tree', 1.1).dropper(86, 7, 'conker').critter(90).hazard(92, 12, 18, 120, 'cyclist');
      L.check(112).decor(114, 12, 'bench').guard(118).critter(122).critter(126).jar(124, 8, 'roast').hidden(130, 7, 'life').ledge(132, 8, 6).food(132, 7, 6, 'sausage');
      L.water(140, 160, 10).critter(146, 10, 'swan').critter(154, 10, 'swan').plat(142, 10, 3, { dx: 6, period: 5, kind: 'boat' }).critter(150, 10, 'duck').food(141, 8, 18, 'chicken');
      L.guard(166, 12, { chase: true }).bounce(170).critter(174).hazard(176, 12, 14, 70, 'mower').decor(188, 12, 'tree', 1).big(194, 9, 'chicken').block(192, 10, 4, 2).exit(202, 12, { label: 'TUBE ↓' }); } },
  { id: 'underground', name: 'THE UNDERGROUND', sub: 'DOWN IN THE TUNNELS', w: 150, h: 34, time: 260, seed: 23, start: [2, 10], decor, guardKind: 'conductor',
    theme: { floor: '#3a3a3e', floorTop: '#5a5a5e', block: '#2a2a2e', blockTop: '#4a4a4e', ledge: '#8a8a6a' }, shouts: ['TICKETS!', 'STAND CLEAR!', 'NO DOGS ON THE TRACKS!', 'MUDDY!'],
    back(G, camX, camY, t){ const { R, px } = G; sky(G, '#14141a'); const y0 = HUD - camY * .6, p = camX * .5;
      for(let y = y0; y < H + 40; y += 12) for(let x = -(p % 24); x < W; x += 24) R(x + ((y - y0) / 12 % 2) * 12, y, 22, 10, '#1c1c24');
      rep(p, 200, x => { decor(G, { kind: 'roundel', data: ['BANK', 'WATERLOO', 'ELEPHANT'][Math.abs(Math.floor(x)) % 3] }, x + 60, y0 + 90, t); R(x + 140, y0 + 40, 4, 400, '#3a2a1a'); }); },
    tile(G, ch, sx, sy, gx, gy, t, g){ if(ch !== '#' && ch !== '=') return false; const { R } = G; R(sx, sy, TS, TS, '#2a2a30'); if(!g[gy - 1] || (g[gy - 1][gx] !== '#' && g[gy - 1][gx] !== '=')){ R(sx, sy, TS, 3, '#5a5a5e'); R(sx + 2, sy + 4, 12, 2, '#6a4a2a'); } else if((gx + gy) % 2) R(sx + 3, sy + 4, 10, 6, '#24242a'); return true; },
    exitArt(G, e, sx, sy){ const { R, px } = G; for(let i = 0; i < 5; i++) R(sx + 4 + i * 6, sy - 4 - i * 6, 30 - i * 6, 4, '#8a8a8a'); R(sx, sy - 52, 44, 14, '#1b3a8a'); px('WAY OUT ↑', sx + 22, sy - 43, 4, '#fff', 'center'); return true; },
    build(L){ // four tunnels stacked deep underground, joined by holes, ladders and escalators
      for(const y of [10, 18, 25, 32]) L.floor(0, 149, y).floor(0, 149, y + 1);
      const hole = (x, y, w = 2) => { for(let i = 0; i < w; i++){ L.set(x + i, y, ' '); L.set(x + i, y + 1, ' '); } };
      // tunnel 1 (trains run left to right: hop up on the ledges when the signal flashes)
      L.food(4, 9, 10, 'croissant').jar(8, 6, 'ball').guard(16, 10).train(0, 60, 10, { period: 7.5 }).ledge(20, 6, 6).ledge(36, 6, 6).ledge(50, 6, 6).food(20, 5, 6).food(36, 5, 6, 'chicken').food(50, 5, 6);
      hole(60, 10); L.ladder(62, 10, 17);
      // tunnel 2
      L.check(64, 18).guard(72, 18, { chase: true }).critter(78, 18, 'rat').plat(84, 17, 3, { dx: 3, dy: -2, period: 4, kind: 'lift' }).food(66, 17, 14);
      L.train(66, 149, 18, { period: 9, phase: 3 }).ledge(90, 14, 6).ledge(104, 14, 6).ledge(120, 14, 6).food(90, 13, 6, 'beigel').food(104, 13, 6).food(120, 13, 6, 'sausage').gold(124, 12);
      hole(138, 18, 3); L.ladder(141, 18, 24);
      // tunnel 3: maintenance tunnel, rats and hot air grates
      L.guard(130, 25).guard(110, 25, { chase: true }).critter(120, 25, 'rat').critter(100, 25, 'rat').vent(96, 25, 5, { kind: 'grate', period: 3 }).vent(80, 25, 5, { kind: 'grate', period: 3, phase: 1.5 }).jar(112, 22, 'roast').food(70, 24, 50);
      hole(58, 25, 3); L.ledge(58, 29, 3);
      // tunnel 4: the last train, then the way out
      L.train(0, 56, 32, { period: 7, phase: 1 }).ledge(8, 29, 6).ledge(24, 29, 6).ledge(40, 29, 6).food(8, 28, 6).food(24, 28, 6, 'chicken').food(40, 28, 6).hidden(30, 26, 'life').guard(50, 32, { chase: true });
      L.check(62, 32).exit(1, 32, { label: 'SOUTH ↑' });
    } },
  { id: 'southstreets', name: 'SOUTH LONDON STREETS', sub: 'PECKHAM HIGH STREET', w: 210, time: 220, seed: 24, decor, common: ['jerk', 'kale', 'broccoli', 'chicken'],
    theme: { floor: '#4a4a4e', floorTop: '#9a9a92', block: '#6a4a3a', blockTop: '#8a6a4a', ledge: '#555' }, shirts: ['#d22b2b', '#2a6a8a', '#ffd23f', '#2f8f5a', '#2a2a2a'], shouts: ['WHOSE DOG IS THIS?', 'MUDDY!', 'OI OI!', 'HERE BOY!'],
    back(G, camX){ const { R, px } = G, p = camX * .4; grad(G, '#f0b070', '#9ac0e0');
      rep(p, 600, x => { R(x + 200, 60, 260, 20, '#5a4a3a'); for(let i = 0; i < 6; i++) R(x + 210 + i * 44, 80, 10, 110, '#5a4a3a'); R(x + 200, 50, 260, 10, '#2a3a5a'); px('PECKHAM RYE', x + 330, 74, 5, '#fff', 'center'); }); // the railway bridge
      rep(p * .9, 160, (x, n) => { const m = ((n % 3) + 3) % 3; R(x, 100, 150, 90, ['#6a3a2a', '#7a4a3a', '#5a4a4a'][m]); for(let y = 106; y < 150; y += 18) for(let wx = 10; wx < 140; wx += 28) R(x + wx, y, 14, 12, '#2a3a4a'); R(x, 150, 150, 40, ['#d22b2b', '#2a6a3a', '#2a2a6a'][m]); R(x + 10, 158, 80, 26, '#ffe9a0'); px(['CHICKEN', 'HAIR & NAILS', 'CORNER SHOP'][m], x + 50, 156, 4, '#fff', 'center'); }); },
    build(L){ L.ground(0, 209);
      L.decor(4, 12, 'busstop').food(4, 11, 6, 'jerk').jar(10, 7, 'ball').critter(16, 12, 'fox').decor(20, 12, 'wheelie', '#2a4a2a').block(20, 11, 1, 1);
      L.decor(24, 12, 'chickenshop', 'PECKHAM CHICKEN').block(28, 8, 6, 1).food(28, 7, 6, 'chicken').guard(34).thrower(40, 12, 'flyer').critter(46, 12, 'fox');
      L.cars(50, 100, 12, { dir: 1, speed: 70, every: 3, kinds: ['bus', 'car', 'cab', 'bus'] }).ledge(60, 6, 10).food(60, 5, 10, 'jerk').ledge(76, 4, 6).gold(78, 2).warp(81, 4, 'bus', 'window').trap(56, 12, 'cone').guard(70, 12, { chase: true });
      L.check(104).decor(106, 12, 'wheelie', '#3a3a8a').decor(108, 12, 'wheelie', '#2a4a2a').block(106, 11, 4, 1).critter(114, 12, 'fox').critter(120, 12, 'fox').pigeon(118, 6, 10).jar(124, 8, 'multi');
      L.decor(128, 12, 'chickenshop', 'CURRY HOUSE').block(132, 8, 6, 1).food(132, 7, 6, 'curry').hidden(134, 4, 'life').thrower(140, 12, 'flyer').guard(146, 12, { chase: true });
      L.cars(150, 196, 12, { dir: -1, speed: 80, every: 2.6, kinds: ['bus', 'car', 'van'] }).ledge(160, 7, 10).food(160, 6, 10, 'chicken').trap(156, 12, 'cone').guard(176).jar(170, 3, 'roast');
      L.decor(196, 12, 'busstop').exit(202, 12, { label: 'BUS STOP' }); } },
  { id: 'southparks', name: 'SOUTH LONDON PARKS', sub: 'PECKHAM RYE TO THE HORNIMAN', w: 220, time: 230, seed: 25, decor, tile: (G, ch, sx, sy, gx, gy, t, g) => grassTile()(G, ch, sx, sy, gx, gy, t, g),
    theme: { floor: '#6a4a2a', floorTop: '#4a9a3a', block: '#8a7a6a', blockTop: '#a89a8a', ledge: '#8a5a2a' }, shirts: ['#d22b2b', '#2a6a8a', '#8a4ab0', '#2f8f5a'], shouts: ['IS HE FRIENDLY?', 'FETCH!', 'MUDDY!', 'LEADS ON!'], common: ['kale', 'broccoli', 'carrot'],
    back(G, camX){ const { R, px, c } = G, p = camX * .3; grad(G, '#8ac8f0', '#e8f4e0'); clouds(G, camX);
      // the rolling south London hills, and the Horniman with the walrus on its lawn
      rep(p * .5, 320, x => { c.fillStyle = '#7ab86a'; c.beginPath(); c.ellipse(x + 160, 190, 220, 70, 0, Math.PI, 0); c.fill(); });
      rep(p, 700, x => { R(x + 300, 90, 120, 90, '#c8a878'); R(x + 340, 60, 30, 30, '#c8a878'); R(x + 345, 50, 20, 10, '#a88858'); px('HORNIMAN', x + 360, 110, 5, '#5a3a1a', 'center');
        G.circ(x + 470, 170, 20, '#8a6a5a'); G.circ(x + 494, 166, 12, '#8a6a5a'); R(x + 498, 172, 2, 10, '#f4f0e0'); R(x + 504, 172, 2, 10, '#f4f0e0'); R(x + 497, 162, 2, 2, '#111'); });
      R(0, 180, W, 16, '#5aa84a'); },
    build(L){ L.ground(0, 219);
      // hills: the ground steps up and down
      const hill = (x0, w, h) => { for(let i = 0; i < w; i++){ const k = Math.round(Math.sin(i / (w - 1) * Math.PI) * h); for(let y = 0; y < k; y++) L.set(x0 + i, 11 - y, '#'); } };
      hill(10, 20, 4); hill(60, 24, 5); hill(130, 22, 4); hill(178, 16, 3);
      L.jar(8, 7, 'ball').food(12, 6, 16).critter(14, 9, 'squirrel').guard(22, 7).dropper(26, 2, 'conker');
      L.water(36, 52, 10).critter(40, 10, 'duck').critter(48, 10, 'duck').plat(38, 10, 3, { dx: 4, period: 5, kind: 'boat' }).food(37, 8, 15).guard(56, 12, { chase: true }).commuters(54, 100, 12, 3, { speed: 75 });
      L.critter(64, 8, 'fox').gold(72, 1).ledge(70, 4, 5).food(62, 5, 20, 'carrot').decor(86, 12, 'bandstand').ledge(86, 6, 6).food(86, 5, 6, 'sausage').hidden(92, 3, 'life');
      L.check(100).hazard(102, 12, 20, 70, 'mower').guard(110).dropper(118, 3, 'conker').dropper(122, 3, 'conker').decor(116, 12, 'tree', 1.2).critter(126, 12, 'squirrel').jar(128, 7, 'roast');
      L.food(132, 6, 18).guard(140, 8, { chase: true }).critter(146, 9, 'fox').jar(154, 8, 'warp').warp(157, 12, 'washing', 'flap', { hidden: true }).decor(156, 12, 'flowers').commuters(156, 200, 12, 3, { speed: 80 }).water(160, 172, 10).critter(166, 10, 'swan').plat(162, 10, 3, { dx: 3, period: 4, kind: 'boat' });
      L.guard(176, 12, { chase: true }).critter(186, 9, 'fox').big(200, 9, 'chicken').block(198, 10, 4, 2).exit(212, 12, { label: 'GARDENS' }); } },
  { id: 'washing', name: 'BONUS · WASHING LINE', sub: 'JUMP OFF THE WALLS FOR THE SOCKS', bonus: true, walljump: true, w: 40, h: 28, time: 45, seed: 26, start: [3, 26], decor, common: ['sock'],
    theme: { floor: '#6a4a2a', floorTop: '#4a9a3a', block: '#8a4a32', blockTop: '#a89888', ledge: '#8a6a4a' },
    tile(G, ch, sx, sy, gx, gy, t, g){ if(ch === '=' ){ const { R } = G; R(sx, sy, TS, TS, '#8a4a32'); R(sx, sy + (gy % 2 ? 0 : 8), TS, 1, 'rgba(0,0,0,.25)'); R(sx + (gy % 2 ? 8 : 0), sy, 1, TS, 'rgba(0,0,0,.2)'); if(!g[gy - 1] || g[gy - 1][gx] !== '=') R(sx, sy, TS, 3, '#a89888'); return true; } return grassTile()(G, ch, sx, sy, gx, gy, t, g); },
    back(G, camX, camY, t){ const { R, px, c } = G; grad(G, '#9ad0f0', '#f0f4e0'); clouds(G, camX, 40 - camY * .2);
      const y0 = HUD - camY * .4; for(let i = 0; i < 4; i++) decor(G, { kind: 'house', data: ['#b8643a', '#c8a878', '#a8543a', '#d8c8a8'][i] }, i * 90 - camX * .2, y0 + 250, t);
    },
    front(G, camX, camY, t){ const { c } = G; // the washing lines the socks hang from
      c.strokeStyle = '#5a5a5a'; c.lineWidth = 1; for(const [y, x0, x1] of [[6, 2, 18], [3, 20, 38], [10, 22, 37], [14, 3, 18]]){ const sy = y * TS + HUD - camY - 2, a = x0 * TS - camX, b = x1 * TS + 16 - camX; c.beginPath(); c.moveTo(a, sy); c.quadraticCurveTo((a + b) / 2, sy + 6, b, sy); c.stroke(); } },
    build(L){ const F = L.F; L.ground(0, 39, F);
      // garden walls and fences to kick off, socks pegged high on the lines
      L.block(0, 2, 1, F - 2).block(39, 2, 1, F - 2);
      L.block(6, F - 10, 1, 10).block(11, F - 14, 1, 14).block(19, F - 22, 1, 22).block(26, F - 8, 1, 8).block(30, F - 16, 1, 16).block(35, F - 12, 1, 12);
      L.ledge(13, F - 6, 4).ledge(21, F - 12, 3).ledge(1, F - 16, 3).ledge(36, F - 20, 3);
      for(let x = 3; x <= 18; x += 2) L.big(x, 7, 'sock'); for(let x = 21; x <= 38; x += 2) L.big(x, 4, 'sock'); for(let x = 23; x <= 37; x += 2) L.big(x, 11, 'sock'); for(let x = 4; x <= 18; x += 2) L.big(x, 15, 'sock');
      L.hidden(15, 16, 'life').hidden(37, 2, 'life').food(2, F - 1, 4, 'sock', 2).gold(20, 1).food(12, F - 15, 1, 'sock').food(31, F - 17, 1, 'sock');
    } },
  { id: 'home', name: 'HOME · FOREST HILL', sub: 'NEARLY THERE, MUDDY', w: 220, time: 240, seed: 27, decor, final: true, popKind: 'cat', common: ['kale', 'broccoli', 'carrot'],
    theme: { floor: '#5a5a5e', floorTop: '#9a9a92', block: '#8a4a32', blockTop: '#a89888', ledge: '#6a6a6a' }, shirts: ['#d22b2b', '#3d6fd8', '#8a8a8a'], shouts: ['MUDDY? IS THAT YOU?', 'GO HOME, BOY!', 'MUDDY!', 'NEARLY THERE!'],
    popCover(G, sx, sy){ const { R } = G; R(sx - 12, sy - 14, 24, 14, '#8a4a32'); R(sx - 12, sy - 16, 24, 3, '#a89888'); },
    back(G, camX, camY, t){ const { R, px, c } = G, p = camX * .4; grad(G, '#ff8a4a', '#ffd8a0');
      G.circ(240 - p * .05, 70, 22, '#fff2c0'); rep(p * .3, 220, x => { c.fillStyle = '#c88a6a'; c.beginPath(); c.ellipse(x + 110, 200, 160, 70, 0, Math.PI, 0); c.fill(); });
      rep(p, 95, (x, n) => decor(G, { kind: 'house', data: ['#b8643a', '#c8a878', '#a8543a', '#d8c8a8'][((n % 4) + 4) % 4], door: ['#1b3a6a', '#2f6a3a', '#7a1a2a', '#222'][((n % 4) + 4) % 4] }, x, 196, t)); },
    tile: (G, ch, sx, sy, gx, gy, t, g) => { if(ch !== '=') return false; const { R } = G; R(sx, sy, TS, TS, '#8a4a32'); R(sx, sy + (gy % 2 ? 0 : 8), TS, 1, 'rgba(0,0,0,.25)'); if(!g[gy - 1] || g[gy - 1][gx] !== '=') R(sx, sy, TS, 3, '#a89888'); return true; },
    exitArt(G, e, sx, sy, t){ const { R, px, circ } = G; // our front door: the end of the road
      R(sx - 20, sy - 110, 90, 110, '#b8643a'); R(sx - 24, sy - 116, 98, 8, '#3a3a40'); R(sx + 8, sy - 60, 30, 60, '#e8e2d0'); R(sx + 11, sy - 56, 24, 56, '#1b3a6a'); R(sx + 31, sy - 30, 2, 2, '#ffd23f'); R(sx + 17, sy - 50, 12, 3, '#ffd23f');
      R(sx - 14, sy - 100, 22, 26, '#e8e2d0'); R(sx - 12, sy - 98, 18, 22, '#ffe9a0'); R(sx + 40, sy - 100, 22, 26, '#e8e2d0'); R(sx + 42, sy - 98, 18, 22, '#ffe9a0');
      px('HOME', sx + 23, sy - 66, 6, '#ffd23f', 'center'); for(let i = 0; i < 3; i++) circ(sx + 23 + Math.sin(t * 2 + i) * 4, sy - 120 - i * 8 - (t * 10 % 8), 3 + i, 'rgba(255,255,255,.5)'); return true; },
    build(L){ L.ground(0, 219);
      L.decor(2, 12, 'roundel', 'FOREST HILL').food(6, 11, 6).jar(10, 7, 'ball').decor(14, 12, 'wall', 6).popup(16).popup(20).critter(26, 12, 'fox');
      // Forest Hill is steep: the street climbs in steps
      for(let i = 0; i < 6; i++) L.block(30 + i * 3, 11 - i, 3, i + 1, '#').food(30 + i * 3, 10 - i, 3);
      L.guard(50, 6).popup(52, 6).popup(56, 6).critter(60, 6, 'fox').block(48, 6, 20, 6, '#');
      for(let i = 0; i < 4; i++) L.block(68 + i * 3, 7 + i, 3, 5 - i, '#');
      L.check(84).decor(86, 12, 'wheelie', '#2a4a2a').decor(88, 12, 'wheelie', '#3a3a8a').guard(92, 12, { chase: true, shout: 'POST!' }).thrower(98, 12, 'flyer').critter(104, 12, 'fox').jar(100, 8, 'roast').gold(108, 3).ledge(106, 5, 5);
      L.decor(112, 12, 'wall', 8).popup(114).popup(118).popup(122).popup(126).food(112, 9, 16, 'carrot').hidden(120, 8, 'life');
      for(let i = 0; i < 5; i++) L.block(132 + i * 3, 11 - i, 3, i + 1, '#').food(132 + i * 3, 10 - i, 3, 'carrot'); L.block(147, 7, 14, 5, '#').guard(152, 7).critter(158, 7, 'fox').food(147, 6, 14);
      for(let i = 0; i < 4; i++) L.block(161 + i * 3, 8 + i, 3, 4 - i, '#');
      L.guard(178, 12, { chase: true }).critter(184, 12, 'cat').popup(188).big(194, 10, 'roast').decor(196, 12, 'flowers').exit(204, 12);
    } },
];
