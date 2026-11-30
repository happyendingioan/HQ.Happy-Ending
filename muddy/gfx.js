/*
  Muddy on the Loose!: the drawing kit shared by every part of the game.
  Muddy (cabinet art and pixel sprite), the people (with leads, and the other sorts), every food, and a few helpers.
  Everything draws onto the game's own 320x240 canvas in chunky pixels.
*/
import { bigText, PIXEL_FONT, TITLE_FONT } from '../arcade.js';
export { bigText, PIXEL_FONT, TITLE_FONT };
export const W = 320, H = 240, TS = 16, HUD = 16;
export const DOG = { name: 'MUDDY', liver: '#4f2a1f', dark: '#2c1610', tan: '#b8693a', white: '#efe8df', roan: '#a8968c', nose: '#a8787a', eye: '#d29a3c', collar: '#d22b2b', tag: '#f6c445' };
export const TITLE = ['MUDDY', 'ON THE LOOSE!'];

/* ---------- Muddy for the cabinet art: a cartoon cocker spaniel at full tilt ----------
   (x, y): the ground between his feet; s: scale (1 = about 150 px long); dir 1 faces right; o.phase moves the legs. */
export function drawMuddy(c, x, y, s = 1, o = {}){
  const dir = o.dir || 1, ph = o.phase || 0, lw = o.outline ?? 5, sw = Math.sin(ph), cw = Math.cos(ph);
  c.save(); c.translate(x, y); c.scale(s * dir, s); c.lineJoin = c.lineCap = 'round'; c.lineWidth = lw; c.strokeStyle = '#1a0d08';
  const shape = (fill, path) => { c.beginPath(); path(); c.fillStyle = fill; c.fill(); c.stroke(); };
  const ell = (cx, cy, rx, ry, r = 0) => () => c.ellipse(cx, cy, rx, ry, r, 0, Math.PI * 2);
  const leg = (px, py, a, col, feather) => { c.save(); c.translate(px, py); c.rotate(a); shape(col, () => c.roundRect(-7, -4, 14, 36, 7)); if(feather) shape(col, () => { c.moveTo(-7, 6); c.quadraticCurveTo(-16, 20, -8, 30); c.lineTo(-4, 14); c.closePath(); }); shape(DOG.white, ell(4, 33, 10, 6)); c.restore(); };
  c.save(); c.translate(-52, -58); c.rotate(-.7 + sw * .35); shape(DOG.white, () => { c.moveTo(0, 0); c.quadraticCurveTo(-26, -18, -30, -34); c.quadraticCurveTo(-14, -26, 6, -8); c.closePath(); }); c.restore();
  leg(-34, -40, .6 - sw * .8, DOG.liver, true); leg(24, -42, -.6 + cw * .8, DOG.liver, true);
  shape(DOG.roan, ell(-6, -52, 50, 23, -.04));
  c.save(); c.beginPath(); c.ellipse(-6, -52, 50, 23, -.04, 0, Math.PI * 2); c.clip();
  c.fillStyle = DOG.liver; c.beginPath(); c.ellipse(-30, -64, 22, 14, .3, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(8, -70, 16, 9, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = DOG.white; c.beginPath(); c.ellipse(20, -40, 20, 12, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(79,42,31,.55)'; for(let i = 0; i < 46; i++){ const a = i * 2.4, r = (i * 37 % 44); c.fillRect(-6 + Math.cos(a) * r, -52 + Math.sin(a) * r * .5, 3, 3); }
  c.restore(); c.beginPath(); c.ellipse(-6, -52, 50, 23, -.04, 0, Math.PI * 2); c.stroke();
  leg(-26, -38, .35 + sw * .85, DOG.roan, true); leg(30, -40, -.35 - cw * .85, DOG.roan, true);
  shape(DOG.collar, () => c.roundRect(30, -82, 12, 30, 5)); shape(DOG.tag, ell(40, -50, 5, 5));
  c.save(); c.translate(52, -88); c.rotate(.06);
  shape(DOG.dark, () => { c.moveTo(-8, -10); c.bezierCurveTo(-40 - sw * 6, -6, -46, 34, -24 + sw * 4, 46); c.bezierCurveTo(-16, 30, -4, 18, 2, 4); c.closePath(); });
  shape(DOG.liver, ell(0, 0, 28, 26)); shape(DOG.liver, ell(26, 10, 22, 15, -.1));
  c.fillStyle = DOG.white; c.beginPath(); c.moveTo(6, -26); c.quadraticCurveTo(14, -4, 30, 2); c.quadraticCurveTo(14, 4, 2, -24); c.fill();
  c.fillStyle = DOG.tan; c.beginPath(); c.ellipse(36, 16, 13, 8, -.1, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(12, -14, 5, 3.5, -.3, 0, Math.PI * 2); c.fill();
  shape(DOG.nose, ell(46, 6, 8, 6.5));
  shape('#fff', ell(12, -4, 8, 9)); c.fillStyle = DOG.eye; c.beginPath(); c.arc(14, -3, 5, 0, Math.PI * 2); c.fill(); c.fillStyle = '#1a0d08'; c.beginPath(); c.arc(15, -3, 2.6, 0, Math.PI * 2); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(16, -5, 1.4, 0, Math.PI * 2); c.fill();
  if(o.bark) shape('#5a1414', () => { c.moveTo(24, 22); c.quadraticCurveTo(36, 36, 46, 20); c.closePath(); });
  else shape('#ff7d8e', () => { c.moveTo(28, 22); c.quadraticCurveTo(24, 38 + sw * 3, 16, 34 + sw * 3); c.quadraticCurveTo(22, 28, 30, 22); c.closePath(); });
  shape(DOG.liver, () => { c.moveTo(-6, -12); c.bezierCurveTo(-30, -14 - sw * 4, -40, 10, -26 + sw * 5, 30); c.bezierCurveTo(-20, 14, -10, 6, -2, 0); c.closePath(); });
  c.restore(); c.restore();
}

/* ---------- the foods: what each is worth, and how it looks ----------
   Muddy's everyday favourites (kale, broccoli) are the "coins": every 100 eaten is an extra life.
   good: false marks the things dogs mustn't eat (Tesco's bad aisle). */
export const FOOD = {
  kale: { pts: 10 }, broccoli: { pts: 10 }, carrot: { pts: 20 }, biscuit: { pts: 20 }, croissant: { pts: 30 }, pancake: { pts: 40 },
  bone: { pts: 50 }, beigel: { pts: 50 }, sausageroll: { pts: 50 }, scotchegg: { pts: 80 }, pizza: { pts: 80 }, sausage: { pts: 60 },
  chicken: { pts: 100 }, jerk: { pts: 150 }, steak: { pts: 200 }, champagne: { pts: 300 }, roast: { pts: 500 }, goldbone: { pts: 1000 }, sock: { pts: 100 }, curry: { pts: 120 },
  chocolate: { pts: 0, good: false }, grapes: { pts: 0, good: false }, raisins: { pts: 0, good: false }, onion: { pts: 0, good: false },
};
export const COMMON = ['kale', 'broccoli'];

export function gfx(c){
  const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const px = (s, x, y, size = 8, col = '#fff', align = 'left') => { c.font = `${size}px ${PIXEL_FONT}`; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = '#120a06'; c.fillText(s, x + 1, y + 1); c.fillStyle = col; c.fillText(s, x, y); };
  const circ = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(Math.round(x), Math.round(y), r, 0, Math.PI * 2); c.fill(); };
  const panel = (x, y, w, h, edge = DOG.tan) => { c.save(); c.fillStyle = 'rgba(18,10,6,.88)'; c.beginPath(); c.roundRect(x, y, w, h, 10); c.fill(); c.strokeStyle = edge; c.lineWidth = 3; c.stroke(); c.restore(); };

  /* foods, centred on (x, y), about 12-16 px */
  function food(kind, x, y){
    x = Math.round(x); y = Math.round(y);
    switch(kind){
      case 'kale': R(x - 1, y - 1, 2, 7, '#2d6a2a'); for(const [dx, dy] of [[-5, -5], [1, -6], [-4, -1], [2, -2], [-1, -8]]){ R(x + dx, y + dy, 5, 4, '#3f9a3a'); R(x + dx + 1, y + dy, 1, 4, '#6fd06a'); } break;
      case 'broccoli': R(x - 1, y, 3, 6, '#8fcf5a'); for(const [dx, dy] of [[-5, -4], [-1, -6], [2, -4], [-3, -2], [1, -1]]) R(x + dx, y + dy, 4, 4, '#2f8f3a'); R(x - 2, y - 5, 1, 1, '#7fe07a'); break;
      case 'carrot': for(let i = 0; i < 8; i++) R(x - 3 + i * .5, y - 4 + i, 6 - i * .7, 1, '#ef8a2a'); R(x - 1, y - 7, 1, 3, '#3f9a3a'); R(x + 1, y - 7, 1, 3, '#3f9a3a'); break;
      case 'biscuit': R(x - 5, y - 3, 10, 6, '#c98a45'); R(x - 6, y - 4, 3, 3, '#c98a45'); R(x + 3, y - 4, 3, 3, '#c98a45'); R(x - 6, y + 1, 3, 3, '#c98a45'); R(x + 3, y + 1, 3, 3, '#c98a45'); R(x - 3, y - 1, 6, 1, '#e8b070'); break;
      case 'bone': R(x - 5, y - 1, 10, 3, '#f1e6d0'); for(const [a, b] of [[-7, -3], [-7, 1], [5, -3], [5, 1]]) R(x + a, y + b, 3, 3, '#f1e6d0'); break;
      case 'goldbone': R(x - 5, y - 1, 10, 3, '#ffd23f'); for(const [a, b] of [[-7, -3], [-7, 1], [5, -3], [5, 1]]) R(x + a, y + b, 3, 3, '#ffd23f'); R(x - 3, y - 1, 2, 1, '#fff6c0'); break;
      case 'chicken': R(x - 5, y - 4, 7, 6, '#c9782e'); R(x - 4, y - 5, 5, 1, '#e0974a'); R(x + 1, y - 1, 4, 2, '#f1e6d0'); R(x + 4, y - 2, 2, 4, '#f1e6d0'); R(x - 4, y - 3, 2, 2, '#e8a65c'); break;
      case 'jerk': R(x - 5, y - 4, 7, 6, '#7a2a12'); R(x - 4, y - 5, 5, 1, '#a8401a'); R(x + 1, y - 1, 4, 2, '#f1e6d0'); R(x + 4, y - 2, 2, 4, '#f1e6d0'); R(x - 3, y - 3, 1, 1, '#3a8a2a'); R(x - 1, y - 2, 1, 1, '#d8a020'); break;
      case 'roast': R(x - 7, y - 3, 14, 7, '#b8642a'); R(x - 6, y - 5, 12, 2, '#d0803a'); R(x - 4, y - 6, 8, 1, '#e09a4a'); R(x + 6, y - 6, 2, 3, '#f1e6d0'); R(x - 8, y - 6, 2, 3, '#f1e6d0'); R(x - 8, y + 4, 16, 2, '#e8e2d6'); break;
      case 'steak': R(x - 7, y - 4, 13, 8, '#8a2a22'); R(x - 6, y - 3, 11, 6, '#b8403a'); R(x - 4, y - 2, 3, 3, '#f0e6d8'); R(x + 1, y - 1, 4, 1, '#6a1a14'); R(x - 7, y + 3, 14, 2, '#5a1610'); break;
      case 'champagne': R(x - 3, y - 7, 6, 6, 'rgba(255,240,180,.85)'); R(x - 3, y - 7, 6, 1, '#fff'); R(x - 1, y - 1, 2, 5, '#e8e8e8'); R(x - 3, y + 4, 6, 1, '#e8e8e8'); R(x - 1, y - 5, 1, 1, '#fff'); R(x + 1, y - 3, 1, 1, '#fff'); break;
      case 'beigel': circ(x, y, 6, '#c98a45'); circ(x, y, 2, 'rgba(0,0,0,.55)'); R(x - 4, y - 4, 2, 1, '#e8b070'); R(x + 2, y + 2, 1, 1, '#f4e0b0'); break;
      case 'sausageroll': R(x - 7, y - 3, 14, 7, '#d89a4a'); R(x - 7, y - 3, 14, 2, '#f0c070'); R(x - 6, y - 1, 2, 3, '#8a4a2a'); R(x + 4, y - 1, 2, 3, '#8a4a2a'); for(let i = -4; i < 5; i += 3) R(x + i, y - 3, 1, 2, '#a86a2a'); break;
      case 'scotchegg': circ(x, y, 6, '#a8642a'); circ(x + 1, y, 4, '#f4f0e0'); circ(x + 1, y, 2, '#ffbf2a'); break;
      case 'pizza': c.fillStyle = '#e8b060'; c.beginPath(); c.moveTo(x - 7, y - 6); c.lineTo(x + 7, y - 6); c.lineTo(x, y + 7); c.fill(); R(x - 7, y - 7, 14, 2, '#c8803a'); R(x - 3, y - 4, 2, 2, '#c8302a'); R(x + 1, y - 2, 2, 2, '#c8302a'); R(x - 1, y + 1, 2, 2, '#c8302a'); R(x + 2, y - 5, 1, 1, '#3a8a2a'); break;
      case 'sausage': R(x - 7, y - 2, 14, 5, '#a8442a'); R(x - 6, y - 2, 12, 1, '#d0703a'); R(x - 8, y - 1, 1, 3, '#a8442a'); R(x + 7, y - 1, 1, 3, '#a8442a'); break;
      case 'croissant': c.fillStyle = '#d8902a'; c.beginPath(); c.ellipse(x, y, 7, 4, 0, Math.PI, 0); c.fill(); R(x - 7, y - 1, 3, 3, '#d8902a'); R(x + 4, y - 1, 3, 3, '#d8902a'); for(let i = -4; i < 5; i += 3) R(x + i, y - 4, 1, 4, '#a86a1a'); break;
      case 'pancake': for(let i = 0; i < 3; i++) R(x - 7, y + 2 - i * 3, 14, 3, i % 2 ? '#e8b060' : '#d8a050'); R(x - 3, y - 8, 6, 2, '#ffd86a'); R(x - 5, y - 6, 3, 4, '#7a3a1a'); break;
      case 'chocolate': R(x - 6, y - 5, 12, 10, '#4a2414'); for(let i = 0; i < 3; i++) for(let j = 0; j < 2; j++) R(x - 5 + i * 4, y - 4 + j * 5, 3, 4, '#6a3a22'); R(x - 6, y + 2, 12, 3, '#c8302a'); break;
      case 'grapes': for(const [a, b] of [[-3, -3], [1, -3], [-5, 0], [-1, 0], [3, 0], [-3, 3], [1, 3], [-1, 6]]){ circ(x + a, y + b, 2.4, '#6a2a8a'); R(x + a - 1, y + b - 1, 1, 1, '#b07ad0'); } R(x - 1, y - 7, 2, 3, '#3a6a2a'); break;
      case 'raisins': for(const [a, b] of [[-4, 0], [0, -2], [3, 1], [-1, 3], [2, -5]]){ R(x + a - 2, y + b - 1, 4, 3, '#3a1a14'); R(x + a - 1, y + b - 1, 1, 1, '#6a3a2a'); } break;
      case 'onion': circ(x, y + 1, 6, '#d8b890'); R(x - 1, y - 8, 2, 4, '#7aa84a'); R(x - 3, y - 2, 1, 6, '#b89870'); R(x + 2, y - 2, 1, 6, '#b89870'); break;
      case 'sock': { const col = ['#d22b2b', '#3d6fd8', '#ffd23f', '#2f8f5a', '#ff4fa0', '#7a4ab0'][Math.abs(Math.round(x / 7)) % 6]; R(x - 1, y - 9, 2, 2, '#c8a060'); R(x - 3, y - 7, 6, 10, col); R(x - 3, y + 1, 9, 5, col); R(x - 3, y - 7, 6, 2, '#fff'); R(x - 3, y - 3, 6, 1, '#fff'); R(x + 4, y + 3, 2, 3, 'rgba(0,0,0,.2)'); break; }
      case 'curry': R(x - 7, y - 1, 14, 6, '#e8e8e8'); R(x - 6, y - 3, 12, 3, '#c8781a'); R(x - 3, y - 4, 3, 2, '#e89a3a'); R(x + 1, y - 4, 2, 1, '#3a8a2a'); break;
      default: circ(x, y, 4, '#fff');
    }
  }

  /* Muddy in pixels, about 24 x 16, standing on (x, y). o: { dir, ground, run, swim, bark, barkT, sit, t, ball } */
  function dog(x, y, o){
    x = Math.round(x); y = Math.round(y);
    const t = o.t || 0;
    c.save(); c.translate(x, y); if(o.dir < 0) c.scale(-1, 1);
    const P = (a, b, w, h, col) => { c.fillStyle = col; c.fillRect(a, b, w, h); };
    if(o.swim){ P(-2, -9, 10, 8, DOG.liver); P(6, -6, 5, 4, DOG.liver); P(9, -5, 2, 2, DOG.nose); P(3, -9, 2, 6, DOG.white); P(4, -7, 1, 1, '#111'); P(-4, -6, 4, 9, DOG.dark); P(-12, -2, 4, 2, DOG.liver); c.restore(); return; }
    if(o.top){ // seen from above (top-down games): a liver-and-roan oval, the ears out to the sides
      P(-6, -9, 12, 18, DOG.roan); P(-5, -6, 10, 6, DOG.liver); for(const [a, b] of [[-3, 2], [2, 4], [-1, 6]]) P(a, b, 1, 1, DOG.liver);
      P(-5, -15, 10, 8, DOG.liver); P(-1, -15, 2, 6, DOG.white); P(-2, -18, 4, 3, DOG.liver); P(-1, -19, 2, 1, DOG.nose);
      P(-8, -13, 3, 7, DOG.dark); P(5, -13, 3, 7, DOG.dark); P(-4, -8, 8, 1, DOG.collar);
      const w = Math.round(Math.sin(t * 20) * 2); P(-1 + w, 9, 2, 4, DOG.white);
      const r = o.ground ? Math.sin((o.run || 0) * 6) * 2 : 0; P(-7, -5 + r, 2, 3, DOG.liver); P(5, -5 - r, 2, 3, DOG.liver); P(-7, 5 - r, 2, 3, DOG.roan); P(5, 5 + r, 2, 3, DOG.roan);
      c.restore(); return;
    }
    const f = o.ground ? Math.floor(o.run || 0) % 4 : 1, lg = o.ground ? [[0, 2], [2, 0], [0, -2], [-2, 0]][f] : [-2, 2], sit = o.sit;
    if(!sit){ P(-9 + lg[0], -4, 3, 4, DOG.liver); P(-6 - lg[0], -4, 3, 4, DOG.roan); P(5 + lg[1], -4, 3, 4, DOG.liver); P(8 - lg[1], -4, 3, 4, DOG.roan); P(-9 + lg[0], -1, 3, 1, DOG.white); P(8 - lg[1], -1, 3, 1, DOG.white); }
    else { P(-8, -3, 5, 3, DOG.liver); P(5, -5, 3, 5, DOG.roan); }
    P(-11, sit ? -12 : -11, 22, 8, DOG.roan); P(-10, sit ? -13 : -12, 18, 1, DOG.roan); P(-9, sit ? -12 : -11, 9, 4, DOG.liver);
    for(const [a, b] of [[2, -9], [6, -8], [-3, -6], [9, -10], [-7, -7], [4, -6]]) P(a, b + (sit ? -1 : 0), 1, 1, DOG.liver);
    P(5, -7 + (sit ? -1 : 0), 6, 3, DOG.white);
    const wag = Math.round(Math.sin(t * (o.ground ? 18 : 30)) * 2); P(-14, -14 + wag, 4, 3, DOG.white); P(-13, -13 + wag, 3, 2, DOG.roan);
    const hy = sit ? -20 : -19;
    P(8, hy, 9, 8, DOG.liver); P(16, hy + 3, 5, 4, DOG.liver); P(20, hy + 3, 2, 2, DOG.nose); P(17, hy + 6, 4, 1, DOG.tan);
    P(12, hy, 2, 7, DOG.white); P(13, hy + 2, 2, 1, DOG.tan); P(14, hy + 2, 2, 2, DOG.eye); P(15, hy + 2, 1, 1, '#111');
    const flap = o.ground ? 0 : -2; P(7, hy + 2 + flap, 4, 9, DOG.dark); P(6, hy + 9 + flap, 4, 3, DOG.dark);
    P(8, hy + 7, 2, 3, DOG.collar); P(9, hy + 9, 1, 1, DOG.tag);
    if(o.ball) { P(18, hy + 6, 4, 4, '#d8f03a'); P(19, hy + 7, 2, 1, '#fff'); }
    else if(o.bark) P(18, hy + 7, 4, 2, '#5a1414'); else if(o.ground && Math.floor(t * 4) % 2) P(18, hy + 7, 2, 3, '#ff7d8e');
    c.restore();
    if(o.bark){ c.strokeStyle = '#fff'; c.lineWidth = 1.5; const d = o.dir < 0 ? -1 : 1; for(let i = 0; i < 3; i++){ c.beginPath(); const r = 5 + i * 5 + (o.barkT || 0) * 20; if(d > 0) c.arc(x + 22, y - 15, r, -.6, .6); else c.arc(x - 22, y - 15, r, Math.PI - .6, Math.PI + .6); c.stroke(); } px('WOOF!', x + d * 18, y - 30, 7, '#fff', 'center'); }
  }

  /* people, standing on (x, y). p: { kind, dir, walk, shirt, skin, hair, stun, startle, chasing, shout, throwing }; t: the clock */
  function person(p, x, y, t = 0){
    x = Math.round(x); y = Math.round(y); const d = p.dir || 1, k = p.kind || 'walker';
    const f = Math.floor((p.walk || 0) * 8) % 4, leg = [0, 2, 0, -2][f];
    const uni = k === 'inspector' || k === 'conductor';
    const trousers = k === 'bouncer' || uni ? '#14161c' : k === 'chef' ? '#2a2a2a' : '#2a2a3a';
    const shirt = k === 'bouncer' ? '#14161c' : uni ? '#1b2a6a' : k === 'chef' ? '#f4f4f0' : p.shirt || '#3d6fd8';
    R(x - 4, y - 10, 3, 10 + (leg > 0 ? 0 : -1), trousers); R(x + 1, y - 10, 3, 10 + (leg < 0 ? 0 : -1), trousers);
    R(x - 4 + leg * .5, y - 1, 4, 2, '#111'); R(x + 1 - leg * .5, y - 1, 4, 2, '#111');
    R(x - 5, y - 21, 10, 12, shirt);
    if(k === 'commuter') { R(x - 1, y - 21, 2, 8, '#c8302a'); R(x + d * 5 - 3, y - 12, 7, 6, '#3a2414'); }
    if(k === 'bouncer') R(x - 1, y - 21, 2, 3, '#fff');
    if(uni) { R(x - 5, y - 21, 10, 1, '#d8b030'); R(x + 2, y - 18, 2, 2, '#d8b030'); }
    if(k === 'chef') R(x - 5, y - 15, 10, 5, '#ddd');
    if(k === 'apron') R(x - 4, y - 16, 8, 7, '#222');
    R(x - 3, y - 28, 7, 7, p.skin || '#f1c8a0');
    if(uni){ R(x - 4, y - 31, 9, 3, '#1b2a6a'); R(x - 4 + (d > 0 ? 3 : -2), y - 29, 6, 1, '#111'); }
    else if(k === 'chef'){ R(x - 4, y - 35, 9, 7, '#fff'); R(x - 3, y - 29, 7, 1, '#ddd'); }
    else if(k === 'bouncer'){ R(x - 3, y - 29, 7, 2, '#111'); R(x + (d > 0 ? -3 : 2), y - 26, 1, 3, '#888'); }
    else { R(x - 3, y - 29, 7, 2, p.hair || '#2a1a10'); if(p.bun) R(x - 1, y - 32, 3, 3, p.hair); }
    if(d > 0) R(x + 2, y - 26, 1, 1, '#111'); else R(x - 2, y - 26, 1, 1, '#111');
    if(k === 'bouncer') R(x - 3, y - 26, 7, 2, '#111'); // shades
    if(p.stun > 0){ for(let i = 0; i < 3; i++){ const a = t * 6 + i * 2.1; R(x + Math.cos(a) * 7, y - 33 + Math.sin(a) * 2, 2, 2, '#ffd23f'); } R(x - 6, y - 24, 2, 4, p.skin || '#f1c8a0'); R(x + 5, y - 24, 2, 4, p.skin || '#f1c8a0'); return; }
    if(p.startle > 0){ px('!', x, y - 33, 8, '#ff5a3c', 'center'); R(x - 7, y - 26, 2, 6, p.skin || '#f1c8a0'); R(x + 6, y - 26, 2, 6, p.skin || '#f1c8a0'); return; }
    if(k === 'thrower' && p.throwing > 0){ R(x - d * 2, y - 30, 2, 8, p.skin || '#f1c8a0'); return; }
    if(k !== 'commuter' && k !== 'chef' && k !== 'band'){ // the arm out, swinging a lead
      const hx = x + d * 7, hy = y - 16, sw = Math.sin(t * 7 + x) * 3;
      R(x + (d > 0 ? 4 : -7), y - 18, 4, 2, p.skin || '#f1c8a0');
      if(k !== 'inspector' && k !== 'bouncer'){ c.strokeStyle = '#d22b2b'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(hx, hy); c.quadraticCurveTo(hx + d * 6, hy + 6, hx + d * 4 + sw, hy + 10); c.stroke(); c.beginPath(); c.ellipse(hx + d * 4 + sw, hy + 13, 3, 3, 0, 0, Math.PI * 2); c.stroke(); }
    }
    if(p.chasing && p.shout && Math.floor(t * 3) % 2){ c.font = `6px ${PIXEL_FONT}`; const w = c.measureText(p.shout).width + 6; R(x - w / 2, y - 44, w, 10, '#fff'); R(x - 1, y - 34, 3, 2, '#fff'); px(p.shout, x, y - 36, 6, '#111', 'center'); }
  }
  // a person seen from above (top-down games)
  function personTop(p, x, y){
    x = Math.round(x); y = Math.round(y); const k = p.kind;
    const body = k === 'bouncer' ? '#14161c' : k === 'chef' ? '#f4f4f0' : p.shirt || '#3d6fd8';
    R(x - 6, y - 4, 12, 8, body); R(x - 7, y - 3, 2, 6, p.skin || '#f1c8a0'); R(x + 5, y - 3, 2, 6, p.skin || '#f1c8a0');
    circ(x, y, 4, k === 'bouncer' ? '#111' : p.hair || '#2a1a10');
    if(p.scared){ R(x - 6, y - 4, 12, 8, '#3d6fd8'); circ(x, y, 4, '#9ad8ff'); }
  }
  // an extra life, hidden in the bonus rounds: a sock (Muddy's favourite thing to steal), with 1UP flashing over it
  function oneUp(x, y, t = 0){ const b = Math.round(Math.sin(t * 5) * 1.5); circ(x, y + b - 2, 9, 'rgba(255,230,120,.25)'); food('sock', x, y + b); px('1UP', x, y + b - 11, 3, Math.floor(t * 6) % 2 ? '#ffd23f' : '#fff', 'center'); }
  return { R, px, circ, panel, food, dog, person, personTop, oneUp, c };
}

/* a little seeded random, so a level comes out the same each time */
export function seeded(s = 1){ let v = s; return () => (v = (v * 16807) % 2147483647) / 2147483647; }
export const SHOUTS = ['HERE BOY!', 'MUDDY!', 'COME HERE!', 'SIT!', 'WALKIES?', 'GOOD BOY…', 'STAY!', 'TREAT?'];
export const SKINS = ['#f1c8a0', '#c8905a', '#8a5a3a', '#e8b890', '#6a4028'];
export const HAIRS = ['#2a1a10', '#6a4a20', '#d8b060', '#111', '#a0401a', '#8a8a8a'];
