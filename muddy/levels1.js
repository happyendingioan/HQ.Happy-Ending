/* Muddy on the Loose!: Worlds 1-3. Protein Studios, the event spaces, and the streets of Shoreditch. */
import { W, H, TS, HUD, PIXEL_FONT, TITLE_FONT } from './gfx.js';
import { rep, decor } from './decor.js';

const sky = (G, col) => G.R(0, HUD, W, H - HUD, col);

/* the OAT sign: big chunky letters, white rims and pale blue-grey faces, lit from behind so they glow */
export function oatSign(G, cx, cy){
  const { c, R } = G;
  c.save(); c.font = `30px ${TITLE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const g = c.createRadialGradient(cx, cy, 4, cx, cy, 52); g.addColorStop(0, 'rgba(235,245,255,.55)'); g.addColorStop(1, 'rgba(235,245,255,0)'); c.fillStyle = g; c.fillRect(cx - 60, cy - 40, 120, 80);
  c.lineJoin = 'round'; c.strokeStyle = '#f4f8fc'; c.lineWidth = 7; c.strokeText('OAT', cx + 1, cy + 2); c.lineWidth = 4; c.strokeText('OAT', cx, cy);
  c.fillStyle = '#b4c6d4'; c.fillText('OAT', cx, cy);
  c.fillStyle = 'rgba(255,255,255,.5)'; for(const dx of [-24, -4]) c.fillRect(cx + dx, cy - 4, 2, 6);
  R(cx + 18, cy + 12, 1, 40, '#222'); c.restore();
}
const officeBack = (G, camX) => { const { R } = G, p = camX * .4; sky(G, '#dfe6e2');
  rep(p, 120, x => { R(x + 10, 40, 60, 60, '#9ab8d0'); R(x + 10, 70, 60, 30, '#7a9ab8'); for(let i = 0; i < 5; i++) R(x + 14 + i * 11, 60 + (i * 13) % 20, 8, 40 - (i * 13) % 20, '#5a7090'); R(x + 38, 40, 2, 60, '#e8eef0'); R(x + 10, 68, 60, 2, '#e8eef0'); R(x + 82, 52, 30, 22, '#fff'); R(x + 85, 56, 18, 2, '#3d6fd8'); R(x + 85, 62, 22, 2, '#c8342b'); });
  R(0, 170, W, 2, '#c8ccc8'); };
const deskTile = (G, ch, sx, sy, gx, gy, t, g) => { // desks: a wooden top, a modesty panel, the legs
  if(ch !== '=') return false; const { R } = G; const top = gy > 0 && g[gy - 1][gx] !== '=';
  if(top){ R(sx, sy, TS, 4, '#d6a670'); R(sx, sy + 4, TS, 1, '#8a5a2a'); R(sx, sy + 5, TS, 11, 'rgba(0,0,0,0)'); const l = gx > 0 && g[gy][gx - 1] !== '=', r = g[gy][gx + 1] !== '='; if(l) R(sx + 1, sy + 5, 3, 11, '#6a4a2a'); if(r) R(sx + 12, sy + 5, 3, 11, '#6a4a2a'); if(!l && !r) R(sx, sy + 6, TS, 6, '#b98a5a'); }
  else { const l = gx > 0 && g[gy][gx - 1] !== '=', r = g[gy][gx + 1] !== '='; if(l) R(sx + 1, sy, 3, TS, '#6a4a2a'); if(r) R(sx + 12, sy, 3, TS, '#6a4a2a'); }
  return true; };

export const W1 = [
  { id: 'office', name: 'THE PRODUCTION OFFICE', sub: 'PROTEIN STUDIOS · 1ST FLOOR', w: 180, time: 220, seed: 1,
    theme: { floor: '#6a7a8a', floorTop: '#8a9aa8', block: '#b98a5a', blockTop: '#d6a670', ledge: '#8a6a4a' },
    back: officeBack, decor, tile: deskTile,
    build(L){
      L.ground(0, 179);
      // the first desk, with treat jars above it: one has a tennis ball in it
      L.block(10, 10, 4, 2).decor(11, 10, 'monitor').jar(9, 7).jar(11, 7, 'ball').jar(13, 7).food(16, 11, 3);
      L.guard(24).block(28, 10, 4, 2).decor(29, 10, 'imac').decor(26, 12, 'chair').roomba(36);
      L.ledge(34, 7, 5).food(34, 6, 5).block(42, 10, 4, 2).decor(43, 10, 'monitor').box(48, 11).box(48, 10).box(49, 11);
      L.roomba(54).roomba(57).guard(62).decor(60, 12, 'plant').block(66, 10, 6, 2).food(66, 9, 6).decor(67, 10, 'monitor').decor(70, 10, 'imac');
      L.jar(68, 6).jar(69, 6, 'roast').ledge(74, 6, 4).arc(74, 5, 4).hidden(78, 8, 'life');
      L.check(84).decor(86, 12, 'water').guard(92, 12, { chase: true }).block(96, 10, 4, 2).block(100, 8, 4, 4).block(104, 6, 4, 6).food(104, 5, 4).gold(106, 2).ledge(105, 3, 3);
      L.roomba(112).roomba(114).block(116, 10, 4, 2).decor(117, 10, 'monitor').guard(124).box(128, 11, 2, 1).box(128, 10, 2, 1).box(128, 9, 2, 1);
      L.ledge(132, 8, 6).food(132, 7, 6, 'carrot').guard(140, 12, { chase: true }).block(144, 10, 4, 2).jar(146, 6, 'food').roomba(152);
      L.big(158, 9, 'chicken').block(156, 10, 5, 2).decor(158, 10, 'imac');
      // the staircase of filing cabinets up to the finishing post
      for(let i = 0; i < 6; i++) L.block(164 + i, 11 - i, 1, i + 1);
      L.exit(174);
    } },
  { id: 'meeting', name: 'THE MEETING ROOMS', sub: 'GLASS WALLS, SLIDING DOORS', w: 190, time: 220, seed: 2,
    theme: { floor: '#5a6470', floorTop: '#7a8490', block: '#3a3a44', blockTop: '#5a5a66', ledge: '#888' },
    shirts: ['#1b2540', '#e8e2d6', '#7a1230', '#2a6a8a'], shouts: ['SORRY, IS THIS ROOM BOOKED?', 'MUDDY!', 'YOU\'RE ON MUTE!', 'HERE BOY!', 'CAN YOU SEE MY SCREEN?'],
    back(G, camX){ const { R, px } = G, p = camX * .4; sky(G, '#e8ecee'); R(0, 40, W, 2, '#c8ccd0');
      rep(p, 140, (x, n) => { R(x + 10, 60, 80, 50, '#d8dce0'); R(x + 14, 64, 72, 40, ['#2a6a8a', '#7a1230', '#2f6a4a'][((n % 3) + 3) % 3]); px(['THE PITCH', 'BOARDROOM', 'THE LIBRARY →'][((n % 3) + 3) % 3], x + 50, 86, 5, '#fff', 'center'); R(x + 100, 50, 30, 120, 'rgba(255,255,255,.4)'); }); },
    decor,
    popCover(G, sx, sy){ const { R } = G; R(sx - 12, sy - 14, 24, 14, '#3a3a44'); R(sx - 12, sy - 14, 24, 3, '#5a5a66'); R(sx - 8, sy - 22, 16, 8, '#2a2a30'); },
    build(L){
      L.ground(0, 189);
      const room = (x, w) => { L.glass(x, 6, 1, 4).glass(x + w, 6, 1, 4).ledge(x, 5, w + 1).decor(x + 2, 12, 'whiteboard'); L.door(x, 11, 2, { phase: (x % 7) * .4 }); L.door(x + w, 11, 2, { phase: (x % 5) * .5 + .8 }); };
      room(12, 18); L.block(16, 10, 10, 2).food(16, 9, 10).popup(18, 10).popup(23, 10).jar(20, 6, 'ball');
      room(40, 20); L.block(44, 10, 12, 2).popup(46, 10).popup(50, 10).popup(54, 10).food(44, 4, 17, null).roomba(36).guard(64);
      L.check(70).decor(72, 12, 'tallplant').roomba(76).roomba(80).ledge(84, 8, 5).arc(84, 7, 5);
      room(92, 22); L.block(96, 10, 14, 2).popup(98, 10).popup(102, 10).popup(106, 10).decor(100, 10, 'screen', 'ON MUTE').jar(103, 6, 'roast').food(96, 4, 22, 'carrot');
      L.guard(120, 12, { chase: true }).guard(126).box(130, 11, 2, 1).box(131, 10).food(130, 9, 2);
      room(136, 16); L.block(140, 10, 8, 2).popup(141, 10).popup(145, 10).hidden(144, 6, 'life').gold(150, 3).ledge(148, 3, 4);
      L.roomba(158).guard(164, 12, { chase: true }).ledge(168, 8, 4).food(168, 7, 4, 'biscuit');
      L.exit(182, 12, { label: 'LIBRARY' });
    } },
  { id: 'library', name: 'THE LIBRARY', sub: 'A MEETING ROOM. PLEASE BE QUIET.', w: 120, h: 26, time: 240, seed: 3, start: [2, 24],
    theme: { floor: '#5a3a22', floorTop: '#7a5232', block: '#4a2a18', blockTop: '#6a3e22', ledge: '#8a5a2a' },
    shirts: ['#6a4a8a', '#8a6a3a', '#3a5a3a', '#a84a3a'], shouts: ['SHHH!', 'QUIET PLEASE!', 'NO DOGS!', 'SHHHH!'],
    back(G, camX, camY){ const { R } = G, p = camX * .3; sky(G, '#3a2418'); const y0 = HUD - camY * .3;
      rep(p, 64, x => { R(x, y0, 4, 600, '#2a180e'); for(let y = y0 + 10; y < y0 + 600; y += 22) for(let i = 0; i < 12; i++) R(x + 6 + i * 5, y, 4, 18 - (i * 7) % 6, ['#7a2a1a', '#2a4a6a', '#3a5a2a', '#8a6a2a', '#5a2a4a'][(i + Math.floor(y / 22)) % 5]); }); },
    decor,
    tile(G, ch, sx, sy, gx, gy, t, g){ if(ch !== '=') return false; const { R } = G; R(sx, sy, TS, TS, '#4a2a18'); if(g[gy - 1] && g[gy - 1][gx] !== '='){ R(sx, sy, TS, 3, '#8a5a2a'); } else for(let i = 0; i < 4; i++) R(sx + 1 + i * 4, sy + 2 + (gx * 3 + i) % 3, 3, 12 - (gx * 3 + i) % 3, ['#7a2a1a', '#2a4a6a', '#3a5a2a', '#c8a040'][(gx + gy + i) % 4]); return true; },
    build(L){
      const F = L.F; L.ground(0, 119, F);
      // bookcases you climb with ladders; the librarians come running if you bark
      L.block(10, F - 6, 6, 6).ladder(9, F - 6, F - 1).food(10, F - 7, 6).dropper(20, F - 8, 'book').dropper(24, F - 8, 'book');
      L.ledge(17, F - 4, 8).guard(22, F, { hears: true, kind: 'walker' }).guard(30, F, { hears: true });
      L.block(32, F - 10, 6, 10).ladder(31, F - 10, F - 1).food(32, F - 11, 6, 'biscuit').ledge(38, F - 10, 6).plat(44, F - 10, 3, { kind: 'ladder', dx: 4, period: 6 }).food(42, F - 12, 6);
      L.block(52, F - 14, 6, 14).ladder(51, F - 14, F - 1).jar(54, F - 18, 'ball').food(52, F - 15, 6).dropper(46, F - 18, 'book').dropper(60, F - 18, 'book');
      L.ledge(58, F - 14, 6).ledge(66, F - 17, 6).gold(68, F - 19).decor(62, F, 'globe').decor(40, F, 'lampgreen').guard(64, F, { hears: true, chase: true });
      L.check(70, F).block(74, F - 7, 5, 7).ladder(73, F - 7, F - 1).ledge(79, F - 7, 6).dropper(80, F - 9, 'book').dropper(84, F - 9, 'book').food(79, F - 8, 6, 'carrot');
      L.plat(88, F - 8, 3, { kind: 'ladder', dx: 3, period: 5, phase: 1 }).block(94, F - 9, 6, 9).ladder(93, F - 9, F - 1).hidden(96, F - 13, 'life').guard(100, F, { hears: true }).guard(106, F, { hears: true, chase: true });
      L.roomba(84, F).food(102, F - 1, 6).block(110, F - 3, 2, 3).exit(114, F, { label: 'KITCHEN' });
      L.decor(4, F, 'lampgreen').decor(70, F - 1, 'text', 'SILENCE');
    } },
  { id: 'kitchen', name: 'THE KITCHEN', sub: 'MIND THE KETTLE', w: 180, time: 220, seed: 4,
    theme: { floor: '#c8c4bc', floorTop: '#e8e4dc', block: '#e8e8e8', blockTop: '#3a3a3a', ledge: '#b8b0a0' },
    shirts: ['#f4f4f0', '#3d6fd8', '#c8342b'], guardKind: 'chef', shouts: ['NOT THE BISCUITS!', 'OI!', 'MUDDY!', 'BAD DOG!'],
    back(G, camX){ const { R, px } = G, p = camX * .5; sky(G, '#f0ece4'); for(let y = HUD; y < 150; y += 10) for(let x = 0; x < W; x += 10) R(x + (y / 10 % 2) * 5 - (p % 10), y, 9, 9, '#e4e0d8');
      rep(p, 160, x => { R(x + 10, 40, 60, 30, '#d8d0c0'); R(x + 12, 42, 56, 26, '#a8c8e0'); R(x + 40, 42, 1, 26, '#d8d0c0'); R(x + 90, 50, 40, 20, '#8a5a2a'); for(let i = 0; i < 5; i++) R(x + 92 + i * 8, 44, 6, 6, ['#fff', '#d22b2b', '#3d6fd8', '#ffd23f', '#2f8f5a'][i]); px('TEA', x + 110, 64, 5, '#fff', 'center'); }); },
    decor,
    tile(G, ch, sx, sy, gx, gy, t, g){ const { R } = G;
      if(ch === '^'){ R(sx + 1, sy + 4, 14, 12, '#c8ccd0'); R(sx + 3, sy + 2, 4, 3, '#555'); R(sx + 9, sy + 2, 4, 3, '#555'); R(sx + 13, sy + 8, 2, 3, '#333'); if(Math.sin(t * 5 + gx) > .7) R(sx + 3, sy - 2, 4, 4, '#d8a050'); return true; } // the toaster
      if(ch === '=' && g[gy - 1] && g[gy - 1][gx] !== '='){ R(sx, sy, TS, TS, '#e8e8e8'); R(sx, sy, TS, 3, '#3a3a3a'); R(sx + 2, sy + 6, TS - 4, 1, '#bbb'); R(sx + 7, sy + 8, 2, 3, '#888'); return true; }
      return false; },
    build(L){
      L.ground(0, 179);
      L.block(8, 10, 8, 2).food(8, 9, 8).vent(12, 10, 3, { phase: 0 }).jar(10, 6, 'ball');
      L.wet(18, 26).decor(20, 12, 'caution').guard(24).bounce(28).food(27, 4, 3, 'biscuit');
      L.block(32, 10, 10, 2).vent(34, 10, 3, { phase: 1 }).vent(39, 10, 3, { phase: 2 }).food(32, 9, 10).thrower(44, 12, 'towel');
      L.decor(48, 12, 'fridge').block(48, 9, 2, 3).jar(52, 6, 'food').jar(53, 6, 'roast').jar(54, 6, 'food').roomba(58).wet(60, 70).guard(66, 12, { chase: true });
      L.check(74).block(78, 10, 10, 2).vent(80, 10, 3).vent(84, 10, 3, { phase: 1.7 }).food(78, 9, 10, 'carrot').bounce(90).ledge(88, 5, 6).food(88, 4, 6, 'biscuit').gold(91, 2);
      L.thrower(98, 12, 'towel').guard(104).wet(106, 118).roomba(110).block(120, 10, 6, 2).vent(122, 10, 3, { phase: .6 }).hidden(124, 6, 'life');
      L.block(130, 10, 4, 2).bounce(136).block(138, 10, 6, 2).food(138, 9, 6).thrower(146, 12, 'towel').guard(152, 12, { chase: true });
      L.big(160, 9, 'chicken').block(158, 10, 4, 2).vent(166, 12, 3, { kind: 'pipe', phase: .3 }).exit(172, 12, { label: 'NEW OFFICE' });
    } },
  { id: 'newoffice', name: 'THE NEW OFFICE', sub: 'ALL GLASS AND STANDING DESKS', w: 200, time: 230, seed: 5,
    theme: { floor: '#d8dce0', floorTop: '#f4f6f8', block: '#f4f6f8', blockTop: '#ffffff', ledge: '#a8b0b8' },
    shirts: ['#111', '#f4f4f0', '#3dd8c8', '#ff7a5a'], shouts: ['HE\'S ON THE STANDING DESK!', 'MUDDY!', 'HOT DESKING!', 'HERE BOY!'],
    back(G, camX){ const { R, px } = G, p = camX * .35; sky(G, '#eaf4f8');
      rep(p, 100, x => { R(x, HUD, 2, H, '#c8d4dc'); c2(G, x); }); R(0, 180, W, 2, '#c8d4dc');
      function c2(G, x){ const { R } = G; R(x + 20, 60, 50, 90, 'rgba(150,200,230,.25)'); R(x + 30, 150, 30, 36, '#e8e8e8'); for(let i = 0; i < 4; i++) R(x + 26 + i * 10, 130 - (i % 2) * 10, 8, 20 + (i % 2) * 10, '#2f7a3a'); }
      px('PROTEIN ─ NEW SPACE', W - 70 - (p * .2 % 40), 34, 5, '#8a9aa8', 'center'); },
    decor,
    build(L){
      L.ground(0, 199);
      L.glass(10, 9, 1, 3).door(16, 11, 3, { phase: 0 }).glass(22, 9, 1, 3).ledge(10, 8, 13).food(11, 7, 11, 'carrot').roomba(20).jar(14, 5, 'ball');
      L.plat(28, 9, 3, { dy: 2.5, period: 3.5, kind: 'desk' }).plat(34, 8, 3, { dy: 2.5, period: 3.5, phase: 1.5, kind: 'desk' }).plat(40, 9, 3, { dy: 3, period: 4, kind: 'desk' }).food(28, 4, 15);
      L.guard(46).guard(52, 12, { chase: true }).glass(56, 8, 1, 4).glass(60, 6, 1, 4).door(60, 11, 2, { open: 1.4, closed: 1.8 }).plat(57, 10, 2, { dy: 4, period: 4, kind: 'lift' }).food(57, 4, 3);
      L.ledge(56, 5, 5).gold(58, 2).roomba(66).roomba(70).check(76);
      L.plat(80, 9, 3, { dx: 3, period: 4, kind: 'desk' }).gap(84, 89).plat(86, 9, 3, { dx: 2, dy: 1, period: 3, kind: 'desk' }).food(84, 6, 6).decor(92, 12, 'tallplant');
      L.glass(96, 8, 1, 2).door(96, 11, 2, { phase: .5 }).glass(104, 8, 1, 2).door(104, 11, 2, { phase: 1.4 }).glass(112, 8, 1, 2).door(112, 11, 2, { phase: 2.3 }).ledge(96, 7, 17).food(97, 6, 15).guard(100).guard(108);
      L.plat(118, 10, 2, { dy: 5, period: 5, kind: 'lift' }).block(121, 5, 8, 1).food(121, 4, 8, 'biscuit').hidden(125, 1, 'life').roomba(124).guard(130, 12, { chase: true });
      L.plat(138, 9, 3, { dy: 2.5, period: 3, kind: 'desk' }).plat(144, 7, 3, { dy: 2.5, period: 3, phase: 1, kind: 'desk' }).plat(150, 9, 3, { dy: 2.5, period: 3, phase: 2, kind: 'desk' }).jar(145, 3, 'roast');
      L.guard(158).roomba(164).roomba(166).roomba(168).big(176, 9, 'chicken').block(174, 10, 4, 2);
      L.glass(182, 8, 1, 4).door(182, 11, 2, { open: 2, closed: 1 }).exit(190, 12, { label: 'STUDIOS' });
    } },
];

/* ---------------- World 2: the event spaces downstairs ---------------- */
const studioBack = (G, camX, t, th) => { const { R, px, c } = G, p = camX * .4;
  if(th === 'studio1'){ sky(G, '#f4f1ea'); rep(p, 90, x => { R(x + 20, HUD, 1, 60, '#333'); c.fillStyle = 'rgba(255,214,140,.25)'; c.beginPath(); c.arc(x + 20, HUD + 64, 14, 0, 7); c.fill(); R(x + 16, HUD + 60, 8, 8, '#ffd68c'); R(x + 18, HUD + 62, 4, 4, '#fff6d8'); }); rep(p, 160, x => { R(x + 60, 120, 70, 60, '#e4ded2'); px('COFFEE', x + 95, 140, 7, '#5a3a2a', 'center'); R(x + 66, 150, 58, 2, '#c8b89a'); }); for(let x = 0; x < W; x += 8) R(x, 196, 7, 7, (x / 8) % 2 ? '#2f7a64' : '#3a8a72'); }
  if(th === 'studio2'){ sky(G, '#f1f1f1'); rep(p, 200, x => { R(x + 20, 50, 110, 140, '#c8c8c8'); for(let y = 54; y < 188; y += 6) R(x + 22, y, 106, 2, '#aaa'); px('LOADING', x + 75, 46, 6, '#888', 'center'); R(x + 150, 70, 40, 14, '#ff4fa0'); px('POP-UP', x + 170, 80, 6, '#fff', 'center'); }); }
  if(th === 'fashion'){ sky(G, '#2a2420'); rep(p, 110, x => { c.strokeStyle = '#5a4630'; c.lineWidth = 6; c.beginPath(); c.arc(x + 55, 120, 60, Math.PI, 0); c.stroke(); R(x + 52, HUD, 6, 50, '#4a3a28'); }); R(0, 130, W, 60, '#e8e2d8'); rep(p, 70, x => { R(x + 30, 110, 2, 80, '#555'); R(x + 24, 104, 14, 10, '#eee'); c.fillStyle = 'rgba(255,255,220,.12)'; c.beginPath(); c.moveTo(x + 24, 114); c.lineTo(x - 10, 200); c.lineTo(x + 70, 200); c.lineTo(x + 38, 114); c.fill(); }); px('FASHION WEEK', W / 2, 40, 8, '#c8a040', 'center'); }
  if(th === 'news'){ sky(G, '#0f1a33'); rep(p, 140, x => { R(x + 10, 40, 120, 70, '#0a0f1f'); for(let i = 0; i < 3; i++) for(let j = 0; j < 2; j++){ R(x + 14 + i * 39, 44 + j * 33, 36, 30, '#1f4a8a'); R(x + 18 + i * 39, 48 + j * 33, 28, 3, '#9ac0ff'); } }); R(W - 70, 22, 60, 14, Math.floor(t * 2) % 2 ? '#d22b2b' : '#8a1a1a'); px('ON AIR', W - 40, 33, 7, '#fff', 'center'); R(0, 116, W, 10, '#c8342b'); px('BREAKING: OFFICE DOG ON THE LOOSE IN SHOREDITCH', W - ((t * 40) % (W + 420)), 124, 6, '#fff'); }
  if(th === 'party'){ sky(G, '#120c2a'); for(let i = 0; i < 40; i++) R((i * 97 - p * .3 + 4000) % W, HUD + (i * 53) % 90, 1, 1, '#fff'); rep(p, 160, x => { R(x, 100, 160, 90, '#6a3a2a'); for(let y = 104; y < 190; y += 8) for(let bx = 0; bx < 160; bx += 16) R(x + bx + (y / 8 % 2) * 8, y, 14, 6, '#7a4a36'); }); c.strokeStyle = '#333'; c.lineWidth = 1; rep(p, 80, x => { c.beginPath(); c.moveTo(x, 50); c.quadraticCurveTo(x + 40, 66, x + 80, 50); c.stroke(); for(let i = 1; i < 8; i++){ const bx = x + i * 10, by = 50 + Math.sin(i / 8 * Math.PI) * 15; R(bx - 1, by, 3, 3, ['#ffd23f', '#ff4fa0', '#3dd8c8', '#fff'][i % 4]); } }); for(let i = 0; i < 4; i++){ c.strokeStyle = ['rgba(255,60,160,.35)', 'rgba(60,220,255,.35)', 'rgba(140,255,90,.3)', 'rgba(255,220,60,.3)'][i]; c.lineWidth = 2; c.beginPath(); c.moveTo(W / 2, 200); c.lineTo(W / 2 + Math.sin(t * 1.3 + i * 1.6) * 260, HUD); c.stroke(); } }
  if(th === 'cafe'){ sky(G, '#7d877a'); R(0, HUD, W, 22, '#e4e6ea'); rep(p, 130, (x, n) => { R(x + 30, HUD + 2, 12, 8, '#1a1a1a'); c.fillStyle = 'rgba(255,240,200,.18)'; c.beginPath(); c.moveTo(x + 30, HUD + 10); c.lineTo(x + 10, 120); c.lineTo(x + 62, 120); c.lineTo(x + 42, HUD + 10); c.fill(); R(x + 32, HUD + 9, 8, 2, '#fff6d8'); if(n % 2) oatSign(G, x + 50, 74); else { R(x + 10, 44, 80, 50, '#1a1a1a'); px('MENU', x + 50, 58, 7, '#fff', 'center'); for(let i = 0; i < 4; i++) R(x + 18, 64 + i * 7, 40 + (i * 9) % 20, 2, '#ddd'); } R(x + 100, 64, 2, 50, '#555'); R(x + 94, 112, 14, 10, '#ffd68c'); }); for(let x = 0; x < W; x += 6) R(x, 150, 5, 40, '#e8e4da'); R(0, 150, W, 2, '#c8c4ba'); }
};
const sb = th => (G, camX, camY, t) => studioBack(G, camX, t, th);
const partyTile = (G, ch, sx, sy, gx, gy, t) => { if(ch !== '^') return false; const { R, circ } = G; R(sx + 1, sy, 14, 16, '#1a1a1a'); circ(sx + 8, sy + 9, 5 + (Math.sin(t * 20) > .6 ? 1 : 0), '#555'); R(sx + 7, sy + 8, 2, 2, '#aaa'); circ(sx + 8, sy + 3, 2, '#444'); return true; };

export const W2 = [
  { id: 'studio1', name: 'STUDIO 1', sub: 'THE COFFEE NOOK', w: 160, time: 200, seed: 6, back: sb('studio1'), decor,
    theme: { floor: '#8a8478', floorTop: '#a8a294', block: '#2f7a64', blockTop: '#4aa08a', ledge: '#3a3a3a' }, shirts: ['#222', '#d88a2a', '#3a7a8a'],
    build(L){ L.ground(0, 159);
      for(let x = 12; x < 150; x += 22){ L.block(x, 10, 6, 2).food(x, 9, 6, null); }
      L.ledge(20, 7, 4).food(20, 6, 4).jar(21, 4, 'ball').ledge(42, 7, 4).big(43, 6, 'chicken').ledge(64, 6, 5).arc(64, 5, 5).ledge(86, 7, 4).ledge(108, 7, 4).food(108, 6, 4, 'croissant');
      L.decor(4, 12, 'rail').decor(98, 12, 'rail').guard(26).guard(40, 12, { chase: true }).guard(60).roomba(72).guard(80).guard(100, 12, { chase: true }).guard(126).guard(140, 12, { chase: true });
      L.check(90).jar(76, 8, 'food').jar(77, 8, 'multi').hidden(118, 8, 'life').gold(66, 2).ledge(128, 8, 6).jar(96, 8, 'warp').warp(93, 12, 'oat', 'flap', { hidden: true }).food(128, 7, 6, 'croissant').big(146, 9, 'roast').exit(154); } },
  { id: 'studio2', name: 'STUDIO 2', sub: 'THE POP-UP SHOP', w: 170, time: 200, seed: 7, back: sb('studio2'), decor,
    theme: { floor: '#9a9a9a', floorTop: '#bdbdbd', block: '#e8e8e8', blockTop: '#ffffff', ledge: '#555' }, shirts: ['#e85d9a', '#222', '#4ab0a0'],
    build(L){ L.ground(0, 169);
      for(let x = 10; x < 160; x += 14){ const h = 1 + (Math.floor(x / 14) % 3); L.block(x, 12 - h, 2, h).food(x, 11 - h, 2); }
      for(let x = 16; x < 160; x += 28){ L.ledge(x, 7, 5).food(x, 6, 5); L.decor(x + 2, 12, 'mannequin'); }
      L.box(30, 9, 3, 1).jar(31, 5, 'ball').guard(20).guard(36, 12, { chase: true }).guard(48).roomba(56).guard(62).guard(76, 12, { chase: true }).guard(90).thrower(104, 12, 'flyer').guard(120, 12, { chase: true }).guard(136);
      L.check(80).big(58, 5, 'chicken').big(114, 5, 'chicken').gold(100, 3).hidden(88, 8, 'life').big(150, 6, 'roast').exit(162); } },
  { id: 'oat', name: 'BONUS · OAT', sub: 'THE CAFE DOWNSTAIRS', bonus: true, w: 110, time: 60, seed: 8, back: sb('cafe'), decor, guardKind: 'apron',
    theme: { floor: '#6a6458', floorTop: '#8a8474', block: '#d8d4c8', blockTop: '#f4f2ea', ledge: '#5a6a72' }, shirts: ['#f4f0e6', '#2a2a2a'], common: ['croissant', 'pancake', 'kale'],
    build(L){ L.ground(0, 109);
      for(let x = 6; x < 104; x += 16){ L.block(x, 10, 5, 2).food(x, 9, 5, null); L.decor(x + 1, 10, 'cake'); }
      for(let x = 2; x < 104; x += 8) L.food(x, 11, 4, null);
      L.ledge(12, 7, 6).food(12, 6, 6, 'chicken').ledge(36, 6, 8).food(36, 5, 8).ledge(64, 7, 6).food(64, 6, 6, 'chicken').ledge(84, 6, 8).food(84, 5, 8, 'croissant').jar(50, 7, 'multi');
      for(const x of [14, 24, 34, 46, 56, 68, 78, 90, 98]) L.guard(x, 12, { chase: x % 2 === 0 });
      L.big(50, 3, 'roast').hidden(24, 7, 'life').hidden(100, 8, 'life').exit(104, 12, { label: 'UPSTAIRS' }); } },
  { id: 'fashion', name: 'STUDIOS 4+5', sub: 'THE FASHION SHOOT', w: 180, time: 200, seed: 9, back: sb('fashion'), decor,
    theme: { floor: '#4a3a2a', floorTop: '#6a523a', block: '#f2f2f2', blockTop: '#ffffff', ledge: '#888' }, shirts: ['#111', '#f2f2f2', '#c8a040'], shouts: ['DARLING!', 'GET THAT DOG OFF THE CATWALK!', 'MUDDY!', 'FIERCE!'],
    build(L){ L.ground(0, 179);
      L.block(20, 10, 60, 1).food(22, 9, 28, null, 2).block(100, 10, 60, 1).food(102, 9, 28, null, 2);
      for(const x of [14, 30, 52, 74, 92, 116, 140, 166]) L.flash(x);
      for(const x of [24, 46, 68, 104, 128, 150]) L.guard(x, 10);
      L.guard(86, 12, { chase: true }).guard(162, 12, { chase: true }).guard(40).guard(120).jar(34, 6, 'ball').jar(35, 6);
      L.ledge(36, 6, 6).arc(36, 5, 6).ledge(60, 5, 5).big(62, 4, 'chicken').gold(64, 1).ledge(132, 6, 6).food(132, 5, 6, 'kale').hidden(140, 7, 'life');
      L.check(90).big(170, 8, 'roast').ledge(168, 9, 4).exit(175); } },
  { id: 'news', name: 'STUDIO 6', sub: 'THE LIVE NEWSROOM', w: 170, time: 200, seed: 10, back: sb('news'), decor,
    theme: { floor: '#1b2540', floorTop: '#2e3d66', block: '#2a4a8a', blockTop: '#4a7ad8', ledge: '#8aa0c8' }, shirts: ['#1b2540', '#7a1230', '#2a4a7a'], shouts: ['WE\'RE LIVE!', 'CUT TO THE DOG!', 'MUDDY!', 'NOT ON AIR!'],
    build(L){ L.ground(0, 169);
      for(const x of [14, 46, 80, 118, 148]){ L.block(x, 10, 8, 2).food(x, 9, 8, null); L.decor(x + 3, 10, 'mic'); }
      L.hazard(26, 12, 14, 70).hazard(60, 12, 12, 85).hazard(96, 12, 16, 95).hazard(130, 12, 12, 100);
      L.ledge(30, 7, 5).food(30, 6, 5).ledge(64, 6, 5).big(66, 5, 'chicken').ledge(100, 7, 6).arc(100, 6, 6).ledge(134, 6, 5).food(134, 5, 5, 'kale').jar(50, 6, 'ball').jar(122, 6, 'roast').gold(104, 2);
      L.guard(20).guard(40, 12, { chase: true }).guard(72).popup(84, 10).guard(90).guard(110, 12, { chase: true }).guard(140).guard(158, 12, { chase: true });
      L.check(88).big(160, 8, 'roast').ledge(158, 9, 5).exit(165); } },
  { id: 'party', name: 'THE COURTYARD', sub: 'A WICKED PARTY', w: 180, time: 200, seed: 11, back: sb('party'), decor, tile: partyTile,
    theme: { floor: '#5a4a3a', floorTop: '#7a6a52', block: '#222', blockTop: '#444', ledge: '#6a5a4a' }, shirts: ['#ff4fa0', '#ffd23f', '#3dd8c8', '#9a5aff'], shouts: ['TUUUNE!', 'WHOSE DOG IS THIS?!', 'MUDDY!', 'ONE MORE!'],
    build(L){ L.ground(0, 179);
      L.block(20, 9, 6, 3).decor(20, 9, 'dj').bounce(19).bounce(26).ledge(18, 5, 10).food(18, 4, 10, null).jar(22, 2, 'ball');
      L.water(40, 64, 10).food(42, 9, 22, null).big(52, 11, 'chicken').decor(40, 9, 'poolsign').plat(46, 10, 3, { dx: 6, period: 6, kind: 'boat' });
      L.block(78, 9, 6, 3).decor(78, 9, 'dj').bounce(77).bounce(84).ledge(74, 4, 14).arc(76, 3, 10).gold(80, 1);
      L.water(96, 124, 10).food(98, 9, 26, null).big(110, 12, 'roast').plat(104, 10, 3, { dx: 8, period: 7, phase: 2, kind: 'boat' });
      for(const x of [30, 70, 90, 132, 150, 166]) L.guard(x, 12, { chase: x % 3 === 0, drunk: x % 2 === 0 });
      L.check(88).ledge(136, 8, 6).food(136, 7, 6, 'sausage').block(146, 10, 3, 2).ledge(156, 7, 5).big(158, 6, 'chicken').hidden(150, 6, 'life').exit(175, 12, { label: 'NEW INN YD' }); } },
];

/* ---------------- World 3: out on the streets of Shoreditch ---------------- */
const streetBack = (G, camX, cols) => { const { R, px } = G, p = camX * .4; sky(G, '#8fb4d8');
  rep(p, 150, (x, n) => { const hgt = 70 + (((n % 3) + 3) % 3) * 20; R(x, 190 - hgt, 140, hgt, n % 2 ? '#8a4a32' : '#7a3e2a'); for(let y = 196 - hgt; y < 180; y += 18) for(let wx = 10; wx < 130; wx += 26) R(x + wx, y, 14, 10, '#2a3a4a');
    R(x + 20, 150, 50, 30, (cols || ['#ff4fa0', '#3dd8c8', '#ffd23f'])[((n % 3) + 3) % 3]); R(x + 26, 156, 20, 12, '#222'); R(x + 50, 154, 14, 20, '#fff'); }); };
export const W3 = [
  { id: 'newinnyard', name: 'NEW INN YARD', sub: 'HOP ON THE TRAFFIC', w: 220, time: 220, seed: 12, decor,
    theme: { floor: '#3a3a3e', floorTop: '#8a8a82', block: '#5a5a5e', blockTop: '#9a9a92', ledge: '#c8a040' }, shirts: ['#3a3a3a', '#8a5a2a', '#2a6a8a', '#c84a2a'],
    back(G, camX){ streetBack(G, camX); const { R, px } = G; rep(camX * .4, 300, x => { R(x + 100, 120, 70, 14, '#1b2540'); px('NEW INN YARD', x + 135, 130, 5, '#fff', 'center'); }); },
    tile(G, ch, sx, sy, gx, gy){ if(ch !== '#' || gy !== 12) return false; const { R } = G; R(sx, sy, TS, TS, '#3a3a3e'); R(sx, sy, TS, 2, '#5a5a5e'); if(gx % 4 < 2) R(sx + 2, sy + 7, 12, 2, '#e8e8e8'); return true; },
    build(L){ L.ground(0, 219);
      L.decor(4, 12, 'lamp').block(8, 10, 3, 2).food(8, 9, 3).jar(12, 7, 'ball').decor(14, 12, 'busstop');
      // the road: cars to ride, a scaffold you can only reach from a bus roof
      L.cars(18, 70, 12, { dir: 1, speed: 60, every: 3.5 }).ledge(30, 7, 12).food(30, 6, 12, 'sausage').ledge(46, 4, 8).gold(49, 2).food(46, 3, 8, 'beigel').warp(52, 4, 'kong', 'window');
      L.trap(26, 12, 'cone').trap(40, 12, 'cone').guard(36).hazard(50, 12, 16, 140, 'cyclist');
      L.block(72, 10, 4, 2).decor(72, 10, 'bin').check(78).gap(82, 85).trap(81, 12, 'cone').trap(86, 12, 'cone').food(82, 9, 4);
      L.cars(88, 150, 12, { dir: -1, speed: 70, every: 3.0, kinds: ['car', 'cab', 'bus', 'van'] }).ledge(96, 8, 6).food(96, 7, 6).ledge(108, 5, 10).arc(108, 4, 10).ledge(124, 8, 6).food(124, 7, 6, 'pizza').jar(118, 1, 'roast').hidden(128, 4, 'life');
      L.guard(100, 12, { chase: true }).guard(130).hazard(136, 12, 12, 160, 'cyclist');
      L.block(152, 10, 3, 2).gap(156, 159).ledge(156, 8, 4).cars(160, 206, 12, { dir: 1, speed: 80, every: 2.6 }).ledge(170, 6, 8).food(170, 5, 8, 'beigel').guard(176, 12, { chase: true }).guard(190);
      L.decor(196, 12, 'lamp').exit(212, 12, { label: 'ART SHOP' }); } },
  { id: 'cowling', name: 'COWLING & WILCOX', sub: 'THE ART SHOP, SHOREDITCH HIGH ST', w: 180, time: 210, seed: 13, decor,
    theme: { floor: '#8a7a6a', floorTop: '#a8988a', block: '#e8e0d0', blockTop: '#2a2a2a', ledge: '#6a5a4a' }, shirts: ['#2a2a2a', '#ff4fa0', '#3dd8c8', '#ffd23f'], shouts: ['MIND THE PAINT!', 'NOT ON THE CANVAS!', 'MUDDY!', 'A MASTERPIECE!'],
    back(G, camX){ const { R, px } = G, p = camX * .4; sky(G, '#f4f0e8');
      rep(p, 120, (x, n) => { R(x + 6, 30, 108, 150, '#e8e0d0'); for(let s = 0; s < 6; s++){ R(x + 6, 40 + s * 24, 108, 3, '#8a5a2a'); for(let i = 0; i < 14; i++) R(x + 10 + i * 7, 30 + s * 24, 5, 10, ['#d22b2b', '#ff7a2a', '#ffd23f', '#2f8f5a', '#3d6fd8', '#7a4ab0', '#ff4fa0'][(i + s + n) % 7]); } });
      R(0, 20, W, 14, '#1a1a1a'); px('COWLING & WILCOX · ART SUPPLIES', W / 2 - (p * .1 % 30), 30, 5, '#fff', 'center'); },
    tile(G, ch, sx, sy, gx, gy, t, g){ if(ch !== '=') return false; const { R } = G; R(sx, sy, TS, TS, '#e8e0d0'); if(!g[gy - 1] || g[gy - 1][gx] !== '='){ R(sx, sy, TS, 3, '#2a2a2a'); } else { R(sx + 2, sy + 4, 5, 8, ['#d22b2b', '#3d6fd8', '#ffd23f'][gx % 3]); R(sx + 9, sy + 4, 5, 8, ['#2f8f5a', '#ff4fa0', '#7a4ab0'][gy % 3]); R(sx + 2, sy + 3, 5, 2, '#888'); R(sx + 9, sy + 3, 5, 2, '#888'); } return true; },
    build(L){ L.ground(0, 179);
      L.decor(6, 12, 'easel').block(10, 8, 6, 4).food(10, 7, 6).jar(13, 4, 'ball').dropper(20, 3, 'paint').dropper(23, 3, 'paint').wet(18, 26).decor(26, 12, 'caution');
      L.thrower(30, 12, 'paint').block(34, 9, 4, 3).ledge(38, 6, 6).food(38, 5, 6, 'carrot').decor(42, 12, 'easel').guard(46).dropper(50, 2, 'paint').dropper(54, 2, 'paint');
      L.block(58, 6, 8, 6).ladder(57, 6, 11).food(58, 5, 8).gold(62, 1).ledge(66, 6, 6).thrower(70, 12, 'paint').wet(72, 84).roomba(78);
      L.check(88).jar(84, 8, 'warp').warp(86, 12, 'aster', 'flap', { hidden: true }).block(92, 9, 6, 3).dropper(100, 3, 'paint').dropper(103, 3, 'paint').dropper(106, 3, 'paint').food(99, 11, 8).hidden(102, 8, 'life').guard(110, 12, { chase: true });
      L.block(116, 7, 6, 5).ladder(115, 7, 11).jar(118, 3, 'roast').thrower(126, 12, 'paint').ledge(122, 7, 6).food(122, 6, 6, 'biscuit').wet(128, 140).guard(134).decor(138, 12, 'easel');
      L.block(146, 9, 4, 3).thrower(152, 9, 'paint').block(150, 9, 4, 3).guard(160, 12, { chase: true }).big(166, 9, 'chicken').ledge(164, 10, 4).exit(172, 12, { label: 'COFFEE' }); } },
  { id: 'flyinghorse', name: 'FLYING HORSE', sub: 'THE COFFEE ROASTERY', w: 190, time: 210, seed: 14, decor, guardKind: 'apron',
    theme: { floor: '#4a3a2e', floorTop: '#6a5a4a', block: '#2a2a2a', blockTop: '#4a4a4a', ledge: '#8a6a4a' }, shirts: ['#e8e2d6', '#3a5a4a', '#8a4a2a'], shouts: ['OAT FLAT WHITE?', 'NOT THE BEANS!', 'MUDDY!', 'ORDER FOR MUDDY!'], common: ['croissant', 'kale', 'broccoli'],
    back(G, camX){ const { R, px, c } = G, p = camX * .4; sky(G, '#7a4a32'); for(let y = HUD; y < H; y += 8) for(let x = -(p % 16); x < W; x += 16) R(x + (y / 8 % 2) * 8, y, 14, 6, '#8a5a3e');
      rep(p, 240, x => { R(x + 40, 40, 120, 40, '#1a1a1a'); px('FLYING HORSE', x + 100, 58, 6, '#e8d8b0', 'center'); px('COFFEE ROASTERS', x + 100, 70, 4, '#e8d8b0', 'center');
        c.fillStyle = '#e8d8b0'; c.beginPath(); c.ellipse(x + 100, 34, 10, 5, 0, 0, 7); c.fill(); c.fillRect(x + 108, 26, 4, 8); c.beginPath(); c.moveTo(x + 94, 33); c.lineTo(x + 80, 22); c.lineTo(x + 98, 30); c.fill(); }); },
    build(L){ L.ground(0, 189);
      L.decor(4, 12, 'sack').belt(8, 12, 14, 1).food(9, 11, 12, 'kale').jar(14, 8, 'ball').dropper(18, 6, 'sack');
      L.decor(26, 12, 'roaster').block(26, 9, 3, 3).vent(31, 12, 4, { kind: 'pipe' }).thrower(36, 12, 'cup').belt(40, 9, 10, -1).food(40, 8, 10, 'croissant').guard(44);
      L.block(52, 10, 3, 2).decor(52, 10, 'sack').belt(56, 12, 16, -1).dropper(60, 7, 'sack').dropper(64, 7, 'sack').dropper(68, 7, 'sack').roomba(66);
      L.check(76).decor(80, 12, 'roaster').block(80, 9, 3, 3).vent(85, 12, 4, { kind: 'pipe', phase: 1.5 }).belt(88, 8, 12, 1).food(88, 7, 12).ledge(92, 4, 6).gold(94, 2).hidden(100, 5, 'life');
      L.thrower(102, 12, 'cup').guard(108, 12, { chase: true }).belt(112, 12, 18, 1).vent(118, 12, 4, { kind: 'pipe', phase: .7 }).vent(124, 12, 4, { kind: 'pipe', phase: 2 }).jar(121, 8, 'roast');
      L.block(134, 10, 4, 2).box(138, 11, 2, 1).box(140, 10, 2, 2).guard(146).belt(150, 9, 10, -1).food(150, 8, 10, 'croissant').thrower(162, 12, 'cup').roomba(166);
      L.big(172, 9, 'chicken').block(170, 10, 4, 2).exit(182, 12, { label: 'THE PUB' }); } },
  { id: 'barleymow', name: 'THE BARLEY MOW', sub: 'CURTAIN ROAD · MIND THE TRAPS', w: 190, time: 210, seed: 15, decor,
    theme: { floor: '#4a2a1a', floorTop: '#6a3a22', block: '#5a2a1a', blockTop: '#8a4a2a', ledge: '#8a5a2a' }, shirts: ['#2a4a2a', '#8a2a2a', '#2a2a4a', '#6a6a6a'], shouts: ['IS THAT YOUR DOG?', 'OI! MY SCOTCH EGG!', 'MUDDY!', 'LAST ORDERS!'], common: ['sausageroll', 'kale', 'broccoli'],
    back(G, camX){ const { R, px, c } = G, p = camX * .4; sky(G, '#8a1a1a'); R(0, 150, W, 40, '#4a1a10'); for(let x = -(p % 12); x < W; x += 12) R(x, 150, 1, 40, '#3a1008');
      rep(p, 180, (x, n) => { R(x + 10, 50, 50, 60, '#c8a040'); R(x + 13, 53, 44, 54, '#2a3a2a'); R(x + 16, 56, 38, 48, 'rgba(255,220,150,.15)'); R(x + 90, 40, 60, 40, '#1a1a1a'); px('THE', x + 120, 54, 4, '#c8a040', 'center'); px('BARLEY MOW', x + 120, 66, 5, '#c8a040', 'center'); c.fillStyle = 'rgba(255,200,120,.2)'; c.beginPath(); c.arc(x + 70, 40, 16, 0, 7); c.fill(); R(x + 66, 30, 8, 10, '#ffd68c'); }); },
    spawner(G, e, sx, sy){ const { R, px } = G; R(sx - 10, sy - 12, 20, 12, '#2a1a10'); R(sx - 10, sy - 14, 20, 2, '#555'); px('CELLAR', sx, sy - 16, 3, '#c8a040', 'center'); },
    build(L){ L.ground(0, 189);
      L.decor(4, 12, 'barstool').block(8, 10, 10, 2).decor(10, 10, 'pumps').food(8, 9, 10, 'sausageroll').jar(12, 6, 'ball').trap(22).guard(26, 12, { drunk: true });
      L.barrels(46, 12, { dir: -1, every: 3.2 }).trap(34).trap(38, 12, 'mousetrap').ledge(30, 8, 6).food(30, 7, 6, 'scotchegg').decor(42, 12, 'barstool');
      L.block(50, 10, 8, 2).decor(52, 10, 'pumps').food(50, 9, 8).thrower(60, 12, 'dart').decor(60, 12, 'dartboard').trap(64).trap(66, 12, 'mousetrap').guard(70, 12, { drunk: true, chase: true });
      L.check(76).barrels(104, 12, { dir: -1, every: 2.6 }).trap(82).trap(88).trap(94, 12, 'mousetrap').ledge(80, 8, 4).ledge(86, 6, 4).ledge(92, 8, 4).food(80, 7, 16, 'sausageroll').jar(87, 2, 'roast').gold(88, 4).ledge(96, 3, 3).warp(97, 3, 'snake', 'window');
      L.block(106, 10, 10, 2).decor(108, 10, 'pumps').food(106, 9, 10, 'scotchegg').hidden(110, 6, 'life').guard(118, 12, { drunk: true }).thrower(124, 12, 'dart').trap(128).trap(130);
      L.barrels(160, 12, { dir: -1, every: 2.4 }).guard(140, 12, { drunk: true, chase: true }).trap(146, 12, 'mousetrap').ledge(144, 8, 8).food(144, 7, 8).trap(152).guard(164, 12, { drunk: true });
      L.big(172, 9, 'chicken').block(170, 10, 4, 2).exit(182, 12, { label: 'BOXPARK' }); } },
  { id: 'boxpark', name: 'BOXPARK', sub: 'CLIMB THE SHIPPING CONTAINERS', w: 20, h: 64, time: 240, seed: 16, start: [3, 62], decor,
    theme: { floor: '#2a2a2a', floorTop: '#4a4a4a', block: '#1a1a1a', blockTop: '#3a3a3a', ledge: '#888' }, shirts: ['#ff4fa0', '#ffd23f', '#3dd8c8', '#222', '#f4f4f0'],
    back(G, camX, camY, t){ const { R, px } = G; const y0 = HUD - camY * .4; sky(G, '#1a1c22'); for(let y = y0; y < H; y += 18) R(0, y, W, 1, '#22252c');
      for(let i = 0; i < 30; i++) R((i * 71) % W, y0 + (i * 113) % 300, 1, 1, '#fff');
      R(10, y0 + 60, 120, 30, '#2a2a2a'); px('BOXPARK', 70, y0 + 80, 8, '#fff', 'center'); R(190, y0 + 40, 2, 300, '#333'); },
    tile(G, ch, sx, sy, gx, gy, t, g){ if(ch !== '=' && ch !== '#') return false; const { R } = G; // black corrugated shipping containers
      R(sx, sy, TS, TS, ch === '#' ? '#2a2a2a' : '#1a1a1a'); for(let i = 1; i < TS; i += 4) R(sx + i, sy, 1, TS, '#2e2e2e'); if(!g[gy - 1] || (g[gy - 1][gx] !== '=' && g[gy - 1][gx] !== '#')) R(sx, sy, TS, 2, '#4a4a4a'); return true; },
    build(L){ const F = L.F; L.ground(0, 19, F);
      // each container floor is its own little shop: up through the gap (or headbutt the boxes out of it) to the next
      const deck = (y, gx, o = {}) => { for(let x = 0; x < 20; x++) if(x < gx || x >= gx + 4) L.set(x, y, '='); if(o.boxes) L.box(gx, y, 4, 1); if(o.ladder) L.ladder(gx + 1, y, y + 5); else L.ledge(gx, y + 3, 4); return L; };
      deck(F - 6, 14, { boxes: true }).food(2, F - 1, 10, 'pizza').thrower(8, F, 'towel').decor(2, F - 6, 'sign', 'STREET FOOD').jar(4, F - 4, 'ball');                              // street food
      deck(F - 12, 1, { ladder: true }).popup(8, F - 6).popup(13, F - 6).food(6, F - 7, 8).decor(8, F - 12, 'sign', 'BARBER');                                                       // the barber's: heads pop up from the chairs
      deck(F - 18, 14).plat(5, F - 15, 3, { dx: 3, period: 3, kind: 'record' }).food(3, F - 13, 9, 'carrot').decor(4, F - 18, 'sign', 'VINYL');                                   // vinyl: spinning records
      deck(F - 24, 2).bounce(9, F - 19).bounce(13, F - 19).food(8, F - 23, 8, 'sausage').guard(16, F - 18, { drunk: true }).decor(9, F - 24, 'sign', 'DJ BOX');                   // DJ box: bounce on the speakers
      deck(F - 30, 14, { boxes: true }).guard(5, F - 24).guard(10, F - 24, { chase: true }).decor(3, F - 24, 'mannequin').decor(12, F - 24, 'mannequin').food(3, F - 25, 8).hidden(8, F - 28, 'life'); // clothes shop
      deck(F - 36, 1, { ladder: true }).roomba(8, F - 30).roomba(12, F - 30).jar(8, F - 34).jar(9, F - 34, 'multi').jar(10, F - 34).decor(7, F - 36, 'sign', 'ARCADE');                 // the arcade
      deck(F - 42, 14).pigeon(3, F - 39, 9).pigeon(5, F - 40, 7).food(2, F - 37, 10, 'beigel').decor(4, F - 42, 'sign', 'UPPER DECK');                                            // the upper deck, out in the open
      deck(F - 48, 2, { boxes: true }).thrower(14, F - 42, 'cup').guard(9, F - 42).food(7, F - 43, 10, 'pizza').gold(17, F - 46);
      deck(F - 54, 14, { boxes: true }).guard(5, F - 48, { chase: true }).food(2, F - 49, 6, 'jerk').check(10, F - 48);
      L.food(2, F - 55, 10, 'kale').exit(6, F - 54, { label: 'ROOFTOP' });
    },
    plat(G, p, sx, sy, t){ if(p.kind !== 'record') return false; const { R, c } = G; c.fillStyle = '#111'; c.beginPath(); c.ellipse(sx + p.w / 2, sy + 2, p.w / 2 + 2, 4, 0, 0, 7); c.fill(); R(sx + p.w / 2 - 3, sy, 6, 3, Math.floor(t * 8) % 2 ? '#d22b2b' : '#ffd23f'); return true; },
    exitArt(G, e, sx, sy){ const { R, px } = G; R(sx, sy - 34, 40, 34, '#2f8f5a'); R(sx + 4, sy - 30, 32, 30, '#1a1a1a'); px('ROOF', sx + 20, sy - 36, 5, '#fff', 'center'); return true; } },
];
