/* Muddy on the Loose!: scenery shared by the levels (things in the background and on the floor). */
import { W, H, TS, HUD } from './gfx.js';

/* repeat something across the screen, scrolling at parallax p; fn(x, n) gets its screen x and its index */
export function rep(p, period, fn){ const o = ((p % period) + period) % period; for(let x = -o - period, n = Math.floor(p / period) - 1; x < W + period; x += period, n++) fn(x, n); }
export const VIEW = H - HUD;
/* where a fixed screen height lands: tall levels scroll the backdrop a little too */
export const by = (camY, y, k = .3) => Math.round(y - camY * k + (camY ? 0 : 0));

export function decor(G, d, sx, sy, t){
  const { R, px, circ, c } = G, k = d.kind;
  switch(k){
    case 'plant': R(sx + 4, sy - 10, 9, 10, '#b5562a'); for(const [a, b] of [[2, -22], [8, -26], [12, -20], [5, -16]]) R(sx + a, sy + b, 5, 10, '#2f7a3a'); break;
    case 'tallplant': R(sx + 3, sy - 14, 12, 14, '#e8e4dc'); for(let i = 0; i < 6; i++) R(sx + 2 + (i * 5) % 12, sy - 40 + i * 4, 6, 14, i % 2 ? '#2f7a3a' : '#3f9a4a'); break;
    case 'monitor': R(sx + 2, sy - 14, 22, 13, '#222'); R(sx + 4, sy - 12, 18, 9, '#9ac0ff'); R(sx + 11, sy - 1, 4, 1, '#222'); break;
    case 'imac': R(sx + 2, sy - 16, 24, 15, '#e8e8ea'); R(sx + 4, sy - 14, 20, 10, '#3a6ab8'); R(sx + 12, sy - 2, 4, 2, '#ccc'); break;
    case 'chair': R(sx + 4, sy - 16, 10, 8, '#2a2a2a'); R(sx + 2, sy - 9, 14, 3, '#2a2a2a'); R(sx + 8, sy - 6, 2, 4, '#555'); R(sx + 3, sy - 2, 12, 2, '#555'); break;
    case 'water': R(sx + 2, sy - 30, 12, 16, 'rgba(140,200,250,.8)'); R(sx, sy - 14, 16, 14, '#e8e6de'); break;
    case 'rail': R(sx, sy - 40, 2, 40, '#333'); R(sx + 40, sy - 40, 2, 40, '#333'); R(sx, sy - 40, 42, 2, '#333'); for(let i = 0; i < 5; i++) R(sx + 4 + i * 7, sy - 38, 6, 18, ['#c8342b', '#222', '#d8c8a8', '#3d6fd8', '#888'][i]); break;
    case 'sign': { c.font = '6px "Press Start 2P", monospace'; const w = Math.max(40, c.measureText(d.data).width + 10); R(sx - 4, sy, w, 12, '#1b2540'); px(d.data, sx - 4 + w / 2, sy + 9, 6, '#ffd23f', 'center'); break; }
    case 'mannequin': R(sx + 5, sy - 34, 6, 6, '#e8e0d0'); R(sx + 3, sy - 28, 10, 14, ['#ff4fa0', '#3dd8c8', '#111'][Math.abs(d.x / TS | 0) % 3]); R(sx + 7, sy - 14, 2, 14, '#888'); R(sx + 3, sy - 1, 10, 1, '#888'); break;
    case 'mic': R(sx + 4, sy - 12, 2, 12, '#333'); R(sx + 3, sy - 15, 4, 4, '#111'); break;
    case 'dj': R(sx, sy, 96, 4, '#111'); for(let i = 0; i < 2; i++){ circ(sx + 22 + i * 50, sy - 3, 9, '#333'); R(sx + 21 + i * 50 + Math.cos(t * 9) * 5, sy - 4 + Math.sin(t * 9) * 5, 2, 2, '#ddd'); } R(sx + 42, sy - 26, 10, 10, '#f2c8a0'); R(sx + 40, sy - 16, 14, 14, '#9a5aff'); R(sx + 40, sy - 28, 14, 3, '#222'); px('DJ', sx + 48, sy + 12, 6, '#ff4fa0', 'center'); break;
    case 'poolsign': R(sx - 2, sy - 20, 40, 12, '#fff'); px('NO DOGS', sx + 18, sy - 11, 5, '#d22b2b', 'center'); R(sx + 16, sy - 8, 2, 8, '#888'); break;
    case 'bin': R(sx + 2, sy - 2, 28, 2, '#2a4a2a'); break;
    case 'wheelie': R(sx + 2, sy - 22, 14, 22, d.data || '#2a4a2a'); R(sx, sy - 24, 18, 3, d.data || '#2a4a2a'); circ(sx + 4, sy - 1, 2, '#111'); break;
    case 'lamp': R(sx + 7, sy - 70, 3, 70, '#2a2a2a'); R(sx + 3, sy - 74, 11, 5, '#2a2a2a'); c.fillStyle = 'rgba(255,230,150,.25)'; c.beginPath(); c.arc(sx + 8, sy - 68, 10, 0, 7); c.fill(); break;
    case 'cake': R(sx + 2, sy - 6, 10, 6, '#f4d0e0'); R(sx + 2, sy - 7, 10, 1, '#fff'); R(sx + 16, sy - 5, 8, 5, '#c98a45'); R(sx + 30, sy - 6, 9, 6, '#7a3a1a'); break;
    case 'whiteboard': R(sx, sy - 40, 60, 34, '#f8f8f8'); R(sx, sy - 40, 60, 2, '#bbb'); R(sx + 6, sy - 32, 30, 2, '#3d6fd8'); R(sx + 6, sy - 26, 40, 2, '#d22b2b'); R(sx + 6, sy - 20, 20, 2, '#2f8f5a'); px('Q4', sx + 50, sy - 14, 5, '#333', 'center'); R(sx + 28, sy - 6, 2, 6, '#888'); break;
    case 'screen': R(sx, sy - 36, 54, 32, '#111'); R(sx + 2, sy - 34, 50, 28, '#1f3a6a'); px(d.data || 'MEETING', sx + 27, sy - 18, 4, '#fff', 'center'); break;
    case 'fridge': R(sx, sy - 44, 26, 44, '#e8ecee'); R(sx, sy - 30, 26, 1, '#aab'); R(sx + 22, sy - 40, 2, 8, '#888'); R(sx + 22, sy - 26, 2, 10, '#888'); break;
    case 'toasterdecor': break;
    case 'caution': R(sx + 2, sy - 16, 12, 16, '#ffd23f'); R(sx + 2, sy - 16, 12, 2, '#222'); px('!', sx + 8, sy - 4, 6, '#222', 'center'); break;
    case 'shelfbooks': for(let i = 0; i < 10; i++) R(sx + i * 4, sy - 12 + (i % 3), 3, 12 - (i % 3), ['#c8342b', '#3d6fd8', '#2f8f5a', '#d8a020', '#7a4ab0'][i % 5]); break;
    case 'globe': R(sx + 7, sy - 6, 2, 6, '#8a5a2a'); circ(sx + 8, sy - 12, 6, '#3d7dd8'); R(sx + 5, sy - 14, 4, 3, '#2f8f5a'); break;
    case 'lampgreen': R(sx + 7, sy - 10, 2, 10, '#c8a040'); R(sx + 2, sy - 14, 12, 5, '#2f7a4a'); c.fillStyle = 'rgba(255,240,180,.2)'; c.beginPath(); c.arc(sx + 8, sy - 6, 12, 0, 7); c.fill(); break;
    case 'easel': R(sx + 2, sy - 34, 2, 34, '#8a5a2a'); R(sx + 18, sy - 34, 2, 34, '#8a5a2a'); R(sx, sy - 40, 22, 18, '#f8f4ea'); R(sx + 4, sy - 36, 8, 6, '#ff4fa0'); R(sx + 10, sy - 30, 8, 5, '#3dd8c8'); break;
    case 'sack': R(sx + 1, sy - 14, 14, 14, '#c8a870'); R(sx + 3, sy - 15, 10, 2, '#a8885a'); px('BEANS', sx + 8, sy - 5, 3, '#5a3a1a', 'center'); break;
    case 'roaster': R(sx, sy - 40, 40, 40, '#3a3a3a'); circ(sx + 20, sy - 26, 12, '#555'); circ(sx + 20, sy - 26, 8, '#2a1a10'); R(sx + 16, sy - 54, 8, 14, '#555'); R(sx + 4, sy - 6, 32, 6, '#222'); R(sx + 30, sy - 36, 6, 4, Math.floor(t * 2) % 2 ? '#ff5a3c' : '#7a1a1a'); break;
    case 'barstool': R(sx + 3, sy - 14, 10, 3, '#8a2a1a'); R(sx + 7, sy - 11, 2, 11, '#555'); R(sx + 3, sy - 1, 10, 1, '#555'); break;
    case 'pumps': for(let i = 0; i < 3; i++){ R(sx + 4 + i * 10, sy - 18, 3, 18, '#c8a040'); R(sx + 2 + i * 10, sy - 26, 7, 8, ['#d22b2b', '#2a2a2a', '#2f7a4a'][i]); } break;
    case 'dartboard': circ(sx + 10, sy - 30, 9, '#111'); circ(sx + 10, sy - 30, 6, '#d22b2b'); circ(sx + 10, sy - 30, 3, '#2f8f5a'); circ(sx + 10, sy - 30, 1, '#ffd23f'); break;
    case 'stall': { const col = d.data || '#d22b2b'; R(sx, sy - 30, 64, 4, col); for(let i = 0; i < 64; i += 8) R(sx + i, sy - 26, 8, 4, i % 16 ? '#fff' : col); R(sx + 2, sy - 22, 2, 22, '#555'); R(sx + 60, sy - 22, 2, 22, '#555'); R(sx + 2, sy - 10, 60, 10, '#8a5a2a'); break; }
    case 'beigelshop': R(sx, sy - 70, 90, 70, '#f4f4f0'); R(sx, sy - 70, 90, 14, '#1b3a8a'); px('BEIGEL', sx + 45, sy - 60, 6, '#fff', 'center'); R(sx + 8, sy - 50, 34, 30, '#2a3a4a'); R(sx + 50, sy - 50, 30, 50, '#3a2a1a'); px('24 HRS', sx + 25, sy - 14, 4, '#1b3a8a', 'center'); break;
    case 'barrier': break;
    case 'board': R(sx, sy - 50, 120, 40, '#111'); px('DEPARTURES', sx + 60, sy - 42, 4, '#ffb030', 'center'); for(let i = 0; i < 3; i++) px(['09:41 CAMBRIDGE', '09:44 STANSTED', '09:47 CHINGFORD'][i], sx + 8, sy - 32 + i * 8, 4, '#ffb030'); break;
    case 'roundel': circ(sx + 12, sy - 12, 11, '#d22b2b'); circ(sx + 12, sy - 12, 7, '#fff'); R(sx - 2, sy - 15, 28, 6, '#1b3a8a'); px(d.data || 'UNDERGROUND', sx + 12, sy - 10, 3, '#fff', 'center'); break;
    case 'bench': R(sx, sy - 10, 32, 3, '#8a5a2a'); R(sx, sy - 16, 32, 2, '#8a5a2a'); R(sx + 2, sy - 7, 2, 7, '#333'); R(sx + 28, sy - 7, 2, 7, '#333'); break;
    case 'tree': { const s = d.data || 1; R(sx + 12, sy - 40 * s, 6, 40 * s, '#5a3a22'); circ(sx + 15, sy - 50 * s, 20 * s, '#2f7a3a'); circ(sx + 4, sy - 42 * s, 13 * s, '#3a8a42'); circ(sx + 26, sy - 40 * s, 14 * s, '#2a6a32'); break; }
    case 'bush': circ(sx + 8, sy - 6, 9, '#2f7a3a'); circ(sx + 18, sy - 7, 8, '#3a8a42'); break;
    case 'flowers': for(let i = 0; i < 6; i++){ R(sx + i * 5, sy - 6, 1, 6, '#2f7a3a'); R(sx + i * 5 - 1, sy - 8, 3, 3, ['#ff4fa0', '#ffd23f', '#fff', '#d22b2b'][i % 4]); } break;
    case 'busstop': R(sx + 2, sy - 50, 2, 50, '#333'); circ(sx + 3, sy - 52, 7, '#d22b2b'); circ(sx + 3, sy - 52, 4, '#fff'); px('BUS', sx + 3, sy - 50, 3, '#d22b2b', 'center'); R(sx + 8, sy - 40, 40, 2, '#555'); R(sx + 10, sy - 38, 36, 30, 'rgba(180,220,240,.35)'); R(sx + 8, sy - 8, 40, 2, '#555'); break;
    case 'chickenshop': R(sx, sy - 70, 96, 70, '#d22b2b'); R(sx, sy - 70, 96, 16, '#ffd23f'); px(d.data || 'CHICKEN', sx + 48, sy - 59, 6, '#d22b2b', 'center'); R(sx + 8, sy - 48, 50, 34, '#ffe9a0'); R(sx + 66, sy - 48, 24, 48, '#3a1a10'); px('OPEN', sx + 33, sy - 30, 5, '#d22b2b', 'center'); break;
    case 'house': { const col = d.data || '#b8643a'; R(sx, sy - 90, 80, 90, col); for(let y = sy - 86; y < sy; y += 5) R(sx, y, 80, 1, 'rgba(0,0,0,.12)'); R(sx - 4, sy - 96, 88, 8, '#3a3a40'); R(sx + 8, sy - 80, 22, 26, '#e8e2d0'); R(sx + 10, sy - 78, 18, 22, '#2a3a4a'); R(sx + 46, sy - 80, 22, 26, '#e8e2d0'); R(sx + 48, sy - 78, 18, 22, '#2a3a4a'); R(sx + 8, sy - 44, 22, 26, '#e8e2d0'); R(sx + 10, sy - 42, 18, 22, '#2a3a4a'); R(sx + 46, sy - 46, 22, 46, '#e8e2d0'); R(sx + 49, sy - 42, 16, 42, d.door || '#1b3a6a'); R(sx + 60, sy - 22, 2, 2, '#ffd23f'); break; }
    case 'wall': R(sx, sy - 14, 16 * (d.data || 4), 14, '#8a4a32'); for(let i = 0; i < 16 * (d.data || 4); i += 8) R(sx + i, sy - 14, 1, 14, 'rgba(0,0,0,.2)'); R(sx, sy - 16, 16 * (d.data || 4), 2, '#a89888'); break;
    case 'deckchair': R(sx + 2, sy - 12, 2, 12, '#8a5a2a'); R(sx + 14, sy - 12, 2, 12, '#8a5a2a'); for(let i = 0; i < 4; i++) R(sx + 2, sy - 12 + i * 3, 14, 3, i % 2 ? '#fff' : '#2f8f5a'); break;
    case 'bandstand': R(sx, sy - 6, 80, 6, '#e8e2d0'); for(let i = 0; i < 6; i++) R(sx + 4 + i * 14, sy - 46, 2, 40, '#2a5a3a'); c.fillStyle = '#2a5a3a'; c.beginPath(); c.moveTo(sx - 6, sy - 46); c.lineTo(sx + 40, sy - 66); c.lineTo(sx + 86, sy - 46); c.fill(); break;
    case 'cog': { c.save(); c.translate(sx, sy); c.rotate(t * (d.data || 1)); c.fillStyle = 'rgba(184,144,42,.5)'; for(let i = 0; i < 10; i++){ c.rotate(Math.PI / 5); c.fillRect(-4, -30, 8, 10); } c.beginPath(); c.arc(0, 0, 22, 0, 7); c.fill(); c.fillStyle = 'rgba(40,30,10,.6)'; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); c.restore(); break; }
    case 'clockface': { circ(sx, sy, 34, '#e8dcb8'); circ(sx, sy, 30, '#f8f0d8'); c.strokeStyle = '#1a1a1a'; c.lineWidth = 3; for(let i = 0; i < 12; i++){ const a = i / 12 * Math.PI * 2; c.beginPath(); c.moveTo(sx + Math.cos(a) * 24, sy + Math.sin(a) * 24); c.lineTo(sx + Math.cos(a) * 28, sy + Math.sin(a) * 28); c.stroke(); } const h = t / 60, m = t / 5; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.sin(h) * 14, sy - Math.cos(h) * 14); c.stroke(); c.lineWidth = 2; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.sin(m) * 22, sy - Math.cos(m) * 22); c.stroke(); break; }
    case 'bell': c.fillStyle = '#b8902a'; c.beginPath(); c.moveTo(sx - 24, sy); c.quadraticCurveTo(sx - 20, sy - 40, sx, sy - 44); c.quadraticCurveTo(sx + 20, sy - 40, sx + 24, sy); c.fill(); R(sx - 26, sy - 2, 52, 4, '#8a6a1a'); break;
    case 'armchair': R(sx, sy - 30, 44, 30, '#7a2a3a'); R(sx - 4, sy - 22, 8, 22, '#6a2030'); R(sx + 40, sy - 22, 8, 22, '#6a2030'); R(sx + 4, sy - 14, 36, 6, '#8a3a4a'); break;
    case 'eyehub': { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; c.beginPath(); c.arc(sx + 8, sy, 160, 0, 7); c.stroke(); c.lineWidth = 1; for(let i = 0; i < 16; i++){ const a = i / 16 * Math.PI * 2 + t * Math.PI * 2 / 22; c.beginPath(); c.moveTo(sx + 8, sy); c.lineTo(sx + 8 + Math.cos(a) * 160, sy + Math.sin(a) * 160); c.stroke(); } circ(sx + 8, sy, 10, '#ddd'); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 4; c.beginPath(); c.moveTo(sx + 8, sy); c.lineTo(sx - 80, sy + 230); c.moveTo(sx + 8, sy); c.lineTo(sx + 40, sy + 230); c.stroke(); break; }
    case 'text': px(d.data, sx, sy, 5, '#fff', 'center'); break;
  }
}
