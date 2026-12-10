// New Inn Yard, built from street photos (Dec 2026): real window openings, doors, shutters, signs and street furniture,
// in place of the generic tiled facades. Each building face is laid out bay by bay in FACADES (metres from the left
// end, as you stand in the street facing it); the ground changes (pavers, channels, the yard) come from detail_build.py.
// All the signage and graphics are made up: no real brands, agents or artists' work.
import * as THREE from 'three';
import { SURVEY } from './survey.js';

// ------------------------------------------------------------------ textures (canvas, world-scaled)
let seed = 91;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
function tex(c, repeat = true) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function noise(g, w, h, n, a) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * a})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } }

// bricks: one tile = 1.8 m square (256 px). bw/bh in metres (brick + joint)
function brickTex({ cols, mortar, bw = 0.225, bh = 0.075, bond = 0.5, paint = 0, sheen = 0 }) {
  const N = 256, px = N / 1.8, c = canvas(N, N), g = c.getContext('2d');
  g.fillStyle = mortar; g.fillRect(0, 0, N, N);
  const BW = bw * px, BH = bh * px, rows = Math.round(N / BH), bhh = N / rows, perRow = Math.round(N / BW), bww = N / perRow;
  for (let r = 0; r < rows; r++) for (let k = -1; k < perRow; k++) {
    const x = (k + (r % 2) * bond) * bww;
    g.fillStyle = pick(cols); g.fillRect(x + 1, r * bhh + 1, bww - 1.6, bhh - 1.6);
    if (sheen) { g.fillStyle = `rgba(255,255,255,${rnd() * sheen})`; g.fillRect(x + 1, r * bhh + 1, bww - 1.6, 1); }
    if (rnd() < 0.25) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.12})`; g.fillRect(x + 1 + rnd() * bww * 0.6, r * bhh + 1, bww * 0.3, bhh - 1.6); }
  }
  if (paint) { g.fillStyle = `rgba(236,235,230,${paint})`; g.fillRect(0, 0, N, N); noise(g, N, N, 500, 0.04); }
  noise(g, N, N, 900, 0.05);
  return tex(c);
}
function renderTex(base = '#ebe8e1') {
  const N = 256, c = canvas(N, N), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, N, N); noise(g, N, N, 2500, 0.05);
  for (let i = 0; i < 10; i++) { const x = rnd() * N; g.fillStyle = 'rgba(80,70,60,0.05)'; g.fillRect(x, 0, 3 + rnd() * 8, N); }
  return tex(c);
}
function concreteTex() {
  const N = 256, c = canvas(N, N), g = c.getContext('2d'); g.fillStyle = '#8c8a84'; g.fillRect(0, 0, N, N); noise(g, N, N, 4000, 0.08);
  for (let y = 0; y < N; y += 32) { g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(0, y, N, 1); }       // board marks
  for (let i = 0; i < 26; i++) { const x = rnd() * N, w = 2 + rnd() * 10, h = 40 + rnd() * 200; const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(30,28,25,0.22)'); gr.addColorStop(1, 'rgba(30,28,25,0)'); g.fillStyle = gr; g.fillRect(x, 0, w, h); }
  return tex(c);
}
// the station box's precast panels: one tile = 6 m x 3 m, two panels across, each with a few staggered horizontal slots
function panelTex() {
  const W = 256, H = 128, c = canvas(W, H), g = c.getContext('2d'), px = W / 6;
  g.fillStyle = '#b9b7b1'; g.fillRect(0, 0, W, H); noise(g, W, H, 3000, 0.06);
  for (let k = 0; k < 2; k++) {
    const x0 = k * W / 2;
    g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + rnd() * 0.05})`; g.fillRect(x0, 0, W / 2, H);
    for (let i = 0; i < 6; i++) { // slots, each with a lit lower lip
      const y = 10 + rnd() * (H - 22), x = x0 + 6 + rnd() * (W / 2 - 60), w = (0.5 + rnd() * 1.4) * px;
      g.fillStyle = 'rgba(40,40,40,0.75)'; g.fillRect(x, y, Math.min(w, x0 + W / 2 - 6 - x), 2);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, y + 2, Math.min(w, x0 + W / 2 - 6 - x), 1);
    }
    g.fillStyle = 'rgba(30,30,30,0.6)'; g.fillRect(x0, 0, 2, H);                       // joints
  }
  g.fillStyle = 'rgba(30,30,30,0.55)'; g.fillRect(0, H - 2, W, 2);
  for (let i = 0; i < 14; i++) { const x = rnd() * W, w = 2 + rnd() * 8, h = 20 + rnd() * 90; const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(40,36,30,0.2)'); gr.addColorStop(1, 'rgba(40,36,30,0)'); g.fillStyle = gr; g.fillRect(x, 0, w, h); }
  return tex(c);
}
function stationSignTex() { // orange letters on brushed steel
  const c = canvas(1024, 96), g = c.getContext('2d'); g.fillStyle = '#8d9194'; g.fillRect(0, 0, 1024, 96);
  for (let y = 0; y < 96; y += 3) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.06})`; g.fillRect(0, y, 1024, 1); }
  g.fillStyle = '#e46a2a'; g.font = '700 70px "Arial Narrow", "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('SHOREDITCH HIGH STREET', 512, 52, 990); return tex(c, false);
}
function slatTex(bg, slat, gap, n = 16, vertical = false) {
  const N = 128, c = canvas(N, N), g = c.getContext('2d'); g.fillStyle = gap; g.fillRect(0, 0, N, N);
  const s = N / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = slat; if (vertical) g.fillRect(i * s + 1, 0, s - 3, N); else g.fillRect(0, i * s + 1, N, s - 3);
    g.fillStyle = 'rgba(255,255,255,0.12)'; if (vertical) g.fillRect(i * s + 1, 0, 1, N); else g.fillRect(0, i * s + 1, N, 1);
  }
  if (bg) { g.fillStyle = bg; g.globalAlpha = 0.2; g.fillRect(0, 0, N, N); g.globalAlpha = 1; }
  noise(g, N, N, 200, 0.06); return tex(c);
}
function paverTex() { // clay pavers, 200 x 100 mm, stretcher bond across the path; one tile = 2 m
  const N = 256, c = canvas(N, N), g = c.getContext('2d'); g.fillStyle = '#3a2b25'; g.fillRect(0, 0, N, N);
  const pw = N / 10, ph = N / 20, cols = ['#6e3b2e', '#7b4434', '#5f3429', '#86503c', '#6a3f33', '#744a3a', '#5a3a30'];
  for (let r = 0; r < 20; r++) for (let k = -1; k < 10; k++) { g.fillStyle = pick(cols); g.fillRect((k + (r % 2) * 0.5) * pw + 1, r * ph + 1, pw - 2, ph - 2); }
  noise(g, N, N, 1600, 0.07); return tex(c);
}
function stoneStripTex() { // charcoal and grey stone setts in long courses; one tile = 3.2 m
  const N = 256, c = canvas(N, N), g = c.getContext('2d'); g.fillStyle = '#2b2c2e'; g.fillRect(0, 0, N, N);
  const rows = 16, rh = N / rows;
  for (let r = 0; r < rows; r++) {
    const light = r % 8 === 3;
    for (let x = -rnd() * 40; x < N; ) { const w = 30 + rnd() * 34; g.fillStyle = light ? pick(['#7d7d79', '#86857f', '#74746f']) : pick(['#3c3e41', '#45474a', '#35373a', '#4d4e50', '#55575a']); g.fillRect(x + 1, r * rh + 1, w - 2, rh - 2); x += w; }
  }
  noise(g, N, N, 1200, 0.06); return tex(c);
}
function settsTex() {
  const N = 128, c = canvas(N, N), g = c.getContext('2d'); g.fillStyle = '#3a3a3a'; g.fillRect(0, 0, N, N);
  for (let y = 0; y < N; y += 16) for (let x = -(y / 16 % 2) * 6; x < N; x += 12) { g.fillStyle = pick(['#7c7b77', '#6e6d69', '#8a8884', '#605f5c']); g.fillRect(x + 1, y + 1, 10, 14); }
  noise(g, N, N, 400, 0.06); return tex(c);
}
function foliageTex() { // a weeping tree's hanging fronds, with alpha
  const N = 256, c = canvas(N, N), g = c.getContext('2d'); g.clearRect(0, 0, N, N);
  const greens = ['#3d5a2a', '#4a6b31', '#2f4a22', '#56783a', '#3f6030', '#64853f'];
  for (let i = 0; i < 340; i++) {
    const x = N * 0.15 + rnd() * N * 0.7, y0 = rnd() * N * 0.5, len = 40 + rnd() * 150, sway = (rnd() - 0.5) * 26;
    g.strokeStyle = pick(greens); g.lineWidth = 0.8 + rnd() * 1.6; g.beginPath(); g.moveTo(x, y0);
    g.quadraticCurveTo(x + sway, y0 + len * 0.5, x + sway * 0.6, Math.min(N - 2, y0 + len)); g.stroke();
  }
  // keep it inside a drooping crown shape
  g.globalCompositeOperation = 'destination-in'; const gr = g.createRadialGradient(N / 2, N * 0.3, N * 0.1, N / 2, N * 0.45, N * 0.55);
  gr.addColorStop(0, '#000'); gr.addColorStop(0.8, 'rgba(0,0,0,0.9)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, N, N);
  g.globalCompositeOperation = 'source-over';
  const t = tex(c, false); return t;
}
function checkerTex() {
  const c = canvas(32, 32), g = c.getContext('2d');
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f2f2f0'; g.fillRect(x * 8, y * 8, 8, 8); }
  const t = tex(c); t.magFilter = THREE.NearestFilter; return t;
}
// the black building's wrap at street level: our own cafe graphics (one tile = 8 m x 4.6 m)
function hoardingTex() {
  const W = 1024, H = 590, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#0e0e10'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#5ab0e0'; g.fillRect(0, 0, W, 70); g.fillStyle = '#f2c230'; g.beginPath(); g.arc(760, 70, 70, Math.PI, 0); g.fill();
  g.fillStyle = '#f4f1ea'; g.font = '700 64px Georgia, serif'; g.textBaseline = 'alphabetic';
  for (let r = 0; r < 5; r++) { // each row repeats exactly twice across the tile, so it runs on seamlessly
    const t = (r % 2 ? 'SLOW POUR / GOOD MOOD ' : 'GOOD MOOD / SLOW POUR '), pw = g.measureText(t).width, y = 200 + r * 82;
    g.save(); g.scale(W / 2 / pw, 1); for (let k = -1; k < 3; k++) g.fillText(t, k * pw + (r % 2) * pw * 0.3, y); g.restore();
  }
  g.font = '600 30px "Helvetica Neue", Arial, sans-serif'; g.fillText('YARD COFFEE  ·  40 STEPS THIS WAY', 40, 120);
  g.strokeStyle = '#f4f1ea'; g.lineWidth = 4; g.beginPath(); g.moveTo(920, 150); g.lineTo(920, 95); g.moveTo(905, 110); g.lineTo(920, 95); g.lineTo(935, 110); g.stroke();
  noise(g, W, H, 900, 0.05); return tex(c);
}
// above it: graphics behind black fins (one tile = 8 m x 9.4 m)
function finsTex() {
  const W = 512, H = 600, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#6cb9e6'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#f2c230'; g.beginPath(); g.ellipse(200, 330, 120, 190, 0, -Math.PI / 2, Math.PI / 2); g.fill();
  g.fillStyle = '#eef0ee'; g.save(); g.translate(250, 120); g.rotate(-0.12); g.fillRect(0, 0, 220, 90); g.fillStyle = '#16171a'; g.font = '700 56px "Helvetica Neue", Arial, sans-serif'; g.fillText('Y A R D', 18, 66); g.restore();
  g.fillStyle = '#d64c9b'; g.fillRect(400, 300, 112, 300); g.fillStyle = '#a9d6ef'; g.fillRect(0, 470, 170, 130);
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.2)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = '#121214'; for (let x = 0; x < W; x += 48) g.fillRect(x, 0, 16, H);                     // the fins
  for (let y = 0; y < H; y += 200) g.fillRect(0, y, W, 14);                                                   // floor bands
  return tex(c);
}
// signs, boards and posters: one atlas, 8 x 8 cells of 128 px
const CELL = {};
function atlasTex() {
  const N = 1024, S = 128, c = canvas(N, N), g = c.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, N, N);
  let n = 0; const cell = (name, w = 1, h = 1, draw) => { const x = (n % 8) * S, y = Math.floor(n / 8) * S; CELL[name] = [x / N, 1 - (y + h * S) / N, (x + w * S) / N, 1 - y / N]; g.save(); g.translate(x, y); draw(g, w * S, h * S); g.restore(); n += w; };
  const txt = (g, t, x, y, font, col, align = 'center') => { g.font = font; g.fillStyle = col; g.textAlign = align; g.fillText(t, x, y); };
  cell('round', 1, 1, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#141414'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); txt(g, 'Yard', 64, 58, 'italic 700 30px Georgia, serif', '#f2efe6'); txt(g, 'Studios', 64, 86, 'italic 700 26px Georgia, serif', '#f2efe6'); txt(g, 'EST. 1994', 64, 104, '600 9px Arial', '#bbb'); });
  cell('toletRed', 1, 1, (g, w, h) => { g.fillStyle = '#d0262b'; g.fillRect(0, 0, w, h); txt(g, 'OFFICE TO LET', 64, 22, '700 15px Arial', '#fff'); txt(g, '020 7946 0321', 64, 40, '600 12px Arial', '#fff'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(40, 92); g.lineTo(64, 52); g.lineTo(88, 92); g.closePath(); g.fill(); g.fillStyle = '#1c2a4a'; g.fillRect(0, 98, w, 30); txt(g, 'KESTREL & CO', 64, 119, '700 15px Arial', '#fff'); });
  cell('toletWhite', 1, 1, (g, w, h) => { g.fillStyle = '#fafafa'; g.fillRect(0, 0, w, h); g.strokeStyle = '#333'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); txt(g, '2,000 sq ft OFFICE', 64, 26, '700 13px Arial', '#222'); txt(g, 'TO LET', 64, 62, '900 32px Arial', '#d0262b'); g.fillStyle = '#2b3a5a'; g.fillRect(10, 76, 50, 30); txt(g, 'BRAY', 35, 96, '700 12px Arial', '#fff'); txt(g, 'Deskhouse', 94, 94, '600 11px Arial', '#333'); txt(g, '020 7946 0718', 64, 122, '600 10px Arial', '#333'); });
  cell('cctv', 1, 1, (g, w, h) => { g.fillStyle = '#17181a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ddd'; g.lineWidth = 3; g.strokeRect(40, 18, 40, 18); g.beginPath(); g.moveTo(60, 36); g.lineTo(60, 48); g.stroke(); txt(g, 'CCTV in', 64, 78, '600 18px Arial', '#eee'); txt(g, 'operation', 64, 100, '600 18px Arial', '#eee'); });
  cell('aboard1', 1, 1, (g, w, h) => { g.fillStyle = '#f4f3ef'; g.fillRect(0, 0, w, h); txt(g, 'Yard', 64, 36, 'italic 700 26px Georgia, serif', '#222'); txt(g, 'Coffee', 64, 62, 'italic 700 22px Georgia, serif', '#222'); g.strokeStyle = '#222'; g.lineWidth = 3; g.beginPath(); g.moveTo(90, 84); g.lineTo(38, 84); g.lineTo(50, 76); g.moveTo(38, 84); g.lineTo(50, 92); g.stroke(); txt(g, 'FLAT WHITES · BRUNCH', 64, 116, '600 9px Arial', '#444'); });
  cell('aboard2', 1, 1, (g, w, h) => { g.fillStyle = '#d9b98a'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a2a1c'; g.fillRect(6, 6, w - 12, 22); txt(g, 'CANTINA', 64, 23, '700 16px Arial', '#d9b98a'); txt(g, 'tacos · mezcal', 64, 58, 'italic 600 15px Georgia', '#3a2a1c'); txt(g, '←', 64, 98, '700 30px Arial', '#3a2a1c'); });
  cell('permit', 1, 1, (g, w, h) => { g.fillStyle = '#f2c519'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(8, 8, w - 16, 56); txt(g, 'Permit holders', 64, 30, '700 13px Arial', '#111'); txt(g, 'only', 64, 50, '700 13px Arial', '#111'); g.fillStyle = '#1f4fa8'; g.beginPath(); g.arc(64, 96, 24, 0, 7); g.fill(); g.strokeStyle = '#d0262b'; g.lineWidth = 7; g.stroke(); g.beginPath(); g.moveTo(47, 79); g.lineTo(81, 113); g.moveTo(81, 79); g.lineTo(47, 113); g.stroke(); });
  cell('tag1', 1, 1, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#1a1a1a'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < 7; i++) { const x = 10 + i * 16; g.moveTo(x, 90); g.bezierCurveTo(x + 4, 20, x + 14, 30, x + 10, 96); } g.stroke(); g.strokeStyle = '#c23a3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(8, 104); g.bezierCurveTo(40, 116, 90, 96, 120, 110); g.stroke(); });
  cell('tag2', 1, 1, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#2b2b2b'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(10, 70); for (let i = 0; i < 22; i++) g.lineTo(10 + i * 5, 50 + Math.sin(i * 1.7) * 22 + (i % 3) * 5); g.stroke(); });
  cell('produce', 2, 1, (g, w, h) => { g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g.fillStyle = pick(['#c8352a', '#e5862b', '#e8c13a', '#6b9b37', '#3f7a2a', '#a33a2c', '#f0d37a']); g.beginPath(); g.arc(20 + rnd() * 216, 40 + rnd() * 80, 10 + rnd() * 16, 0, 7); g.fill(); } txt(g, 'Fresh every day', 128, 26, '700 18px Arial', '#1e5a32'); });
  cell('produce2', 2, 1, (g, w, h) => { g.fillStyle = '#2e2a26'; g.fillRect(0, 0, w, h); for (let i = 0; i < 18; i++) { g.fillStyle = pick(['#b8483a', '#d98c5b', '#8a2f25', '#e2b07a']); g.beginPath(); g.ellipse(30 + rnd() * 200, 60 + rnd() * 60, 14 + rnd() * 20, 8 + rnd() * 10, rnd() * 3, 0, 7); g.fill(); } txt(g, 'Locally sourced', 70, 30, '700 16px Arial', '#f2ede2'); });
  cell('ramen', 1, 2, (g, w, h) => { g.fillStyle = '#152a52'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8c15a'; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16); g.font = '700 26px Georgia, serif'; g.fillStyle = '#e8c15a'; g.textAlign = 'center'; [...'NOODLE'].forEach((ch, i) => g.fillText(ch, 64, 50 + i * 30)); [...'BAR'].forEach((ch, i) => g.fillText(ch, 64, 150 + 60 + i * 0)); g.font = '700 22px Georgia'; g.fillText('BAR', 64, 238); });
  cell('poster', 1, 1, (g, w, h) => { g.fillStyle = '#e9e2d2'; g.fillRect(0, 0, w, h); g.fillStyle = '#d64c3a'; g.fillRect(8, 8, w - 16, 60); txt(g, 'GIG', 64, 54, '900 40px Arial', '#fff'); txt(g, 'FRI · THE YARD', 64, 92, '700 13px Arial', '#222'); txt(g, 'doors 8pm', 64, 112, '600 11px Arial', '#444'); });
  cell('studioglass', 1, 1, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f2ea'; g.fillRect(20, 30, 22, 90); g.beginPath(); g.arc(78, 120, 30, Math.PI, 0); g.lineTo(108, 128); g.lineTo(98, 128); g.arc(78, 120, 20, 0, Math.PI, true); g.lineTo(48, 128); g.fill(); });
  return tex(c, false);
}

// a mural of our own: big flowers and leaves on a dark ground, a band of diamonds (one tile = 12 m x 14 m)
function muralTex() {
  const W = 512, H = 600, c = canvas(W, H), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1c2440'); gr.addColorStop(1, '#3a1830'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 14; i++) { // leaves
    const x = rnd() * W, y = rnd() * H, a = rnd() * 6.28, l = 40 + rnd() * 70; g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = pick(['#1f6f6a', '#2e8c7a', '#5bb3a3', '#174d4a']); g.beginPath(); g.ellipse(0, 0, l, l * 0.3, 0, 0, 7); g.fill(); g.restore();
  }
  for (let i = 0; i < 7; i++) { // flowers
    const x = rnd() * W, y = rnd() * H, r = 24 + rnd() * 40, col = pick(['#f3efe4', '#f2a7b8', '#e86a5c', '#f4c95d', '#c9b6f2']);
    for (let p = 0; p < 6; p++) { g.save(); g.translate(x, y); g.rotate(p * Math.PI / 3 + i); g.fillStyle = col; g.beginPath(); g.ellipse(r * 0.6, 0, r * 0.62, r * 0.3, 0, 0, 7); g.fill(); g.restore(); }
    g.fillStyle = '#e8b02f'; g.beginPath(); g.arc(x, y, r * 0.22, 0, 7); g.fill();
  }
  for (let x = 0; x < W; x += 32) { g.fillStyle = (x / 32) % 2 ? '#e86a5c' : '#f3efe4'; g.beginPath(); g.moveTo(x, 520); g.lineTo(x + 16, 500); g.lineTo(x + 32, 520); g.lineTo(x + 16, 540); g.fill(); }
  noise(g, W, H, 1500, 0.05); return tex(c);
}

// every billboard face drawn, for photolap.js to dress with a picture (the made-up poster until one is supplied)
export const BILLBOARDS = [];
// real shop signs (photolap.js paints them: Tesco, Weekday, Tonkotsu...), flat on a face or projecting from it
export const SIGNS = [];
export function adsTexture() { return adsTex(); }
// made-up billboard posters: four bands of 1024 x 256
const ADS = [0, 1, 2, 3].map((i) => [0, 1 - (i + 1) / 4, 1, 1 - i / 4]);
function adsTex() {
  const W = 1024, H = 1024, c = canvas(W, H), g = c.getContext('2d');
  const band = (i, draw) => { g.save(); g.translate(0, i * 256); g.beginPath(); g.rect(0, 0, W, 256); g.clip(); draw(g); g.restore(); };
  band(0, (g) => { const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#d9b48a'); gr.addColorStop(1, '#8a5a3a'); g.fillStyle = gr; g.fillRect(0, 0, W, 256);
    g.fillStyle = '#3b2a1e'; g.beginPath(); g.ellipse(330, 120, 70, 90, 0, 0, 7); g.fill(); g.fillRect(250, 190, 160, 70); g.fillStyle = '#f4efe6'; g.fillRect(0, 200, W, 56);
    g.fillStyle = '#1d1d1d'; g.font = '700 44px Georgia, serif'; g.textAlign = 'center'; g.fillText('MERIDIAN  &  CO', W / 2, 243); });
  band(1, (g) => { g.fillStyle = '#e8432f'; g.fillRect(0, 0, W, 256); g.fillStyle = '#fff4e0'; g.font = '900 96px "Helvetica Neue", Arial, sans-serif'; g.fillText('BIG FIZZ', 60, 150);
    g.font = '600 32px Arial'; g.fillText('now in cherry', 66, 205); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(820, 128, 100, 0, 7); g.fill(); });
  band(2, (g) => { g.fillStyle = '#10243e'; g.fillRect(0, 0, W, 256); g.fillStyle = '#7fd1ff'; for (let i = 0; i < 9; i++) g.fillRect(560 + i * 50, 40 + (i % 3) * 30, 30, 160); g.fillStyle = '#fff'; g.font = '700 58px "Helvetica Neue", Arial'; g.fillText('Stream it all.', 50, 130); g.font = '500 28px Arial'; g.fillText('PULSE+  ·  first month free', 52, 182); });
  band(3, (g) => { g.fillStyle = '#efe6d2'; g.fillRect(0, 0, W, 256); g.fillStyle = '#2f5d3a'; g.fillRect(0, 0, 340, 256); g.fillStyle = '#efe6d2'; g.font = 'italic 700 54px Georgia'; g.fillText('Oat & Co', 50, 140);
    g.fillStyle = '#2f5d3a'; g.font = '700 46px Georgia'; g.fillText('Good mornings, made simple.', 380, 140); });
  return tex(c, false);
}

// ------------------------------------------------------------------ the buildings, bay by bay
// u: metres from the left end of the face (standing in the street facing it), y: metres up from the pavement.
// open: holes in the wall; each holds parts stacked bottom to top. zones: other wall finishes over areas.
// extras: things fixed to the wall. L: the length the layout was drawn for (it stretches to fit the real one).
const BLACK = '#17181a', GREEN = '#25392f', STEELGREY = '#3c4247', WHITEF = '#e9e8e3';
const grid = (cols, rows, frame = BLACK, o = {}) => ({ k: 'win', cols, rows, frame, ...o });

function protein() { // the brick studios on the north side: big black steel glazing, shutters, two entrances
  const open = [], extras = [];
  // west entrance: door, black box canopy, steel window over it
  open.push({ u0: 0.8, u1: 2.8, y0: 0.12, y1: 4.3, d: 0.3, parts: [{ y1: 2.45, k: 'door', color: BLACK, glazed: false }, { y1: 2.95, k: 'panel', color: BLACK }, { y1: 4.3, ...grid(4, 3) }] });
  extras.push({ k: 'canopy', u0: 0.6, u1: 3.0, y0: 2.45, y1: 2.95, out: 0.45, color: BLACK });
  extras.push({ k: 'roundsign', u: 0.35, y: 5.35 }, { k: 'light', u: 3.2, y: 2.8 });
  // the big glazed front with double doors
  open.push({ u0: 3.6, u1: 9.4, y0: 0.22, y1: 4.3, d: 0.22, parts: [{ y1: 4.3, ...grid(6, 5, BLACK, { doors: [2, 3], doorRows: 2 }) }] });
  open.push({ u0: 10.2, u1: 11.2, y0: 0.6, y1: 4.1, d: 0.22, parts: [{ y1: 4.1, ...grid(1, 6) }] });
  open.push({ u0: 12.2, u1: 15.8, y0: 0, y1: 3.9, d: 0.25, parts: [{ y1: 3.9, k: 'shutter' }] });
  extras.push({ k: 'box', u0: 12.0, u1: 16.0, y0: 3.9, y1: 4.35, out: 0.3, color: '#232528' });
  open.push({ u0: 16.6, u1: 17.6, y0: 0.6, y1: 4.1, d: 0.22, parts: [{ y1: 4.1, ...grid(1, 6) }] });
  open.push({ u0: 18.5, u1: 20.0, y0: 0.12, y1: 4.1, d: 0.3, parts: [{ y1: 2.5, k: 'door', color: '#2a2c2e' }, { y1: 4.1, ...grid(2, 3) }] });
  open.push({ u0: 20.8, u1: 21.8, y0: 0.6, y1: 4.1, d: 0.22, parts: [{ y1: 4.1, ...grid(1, 6) }] });
  open.push({ u0: 22.6, u1: 26.6, y0: 0, y1: 3.9, d: 0.25, parts: [{ y1: 3.9, k: 'shutter', color: '#3b3d40' }] });
  extras.push({ k: 'box', u0: 22.4, u1: 26.8, y0: 3.9, y1: 4.35, out: 0.3, color: '#2a2c2f' });
  open.push({ u0: 27.4, u1: 28.4, y0: 0.6, y1: 4.1, d: 0.22, parts: [{ y1: 4.1, ...grid(1, 6) }] });
  // east entrance: tall glazing with a door, the second hanging sign, then the black-painted bit behind railings
  open.push({ u0: 29.4, u1: 34.4, y0: 0.15, y1: 4.3, d: 0.22, parts: [{ y1: 4.3, ...grid(5, 5, BLACK, { doors: [2], doorRows: 2, film: 'studioglass' }) }] });
  extras.push({ k: 'roundsign', u: 34.9, y: 4.95 });
  open.push({ u0: 36.0, u1: 39.6, y0: 0.9, y1: 3.9, d: 0.15, parts: [{ y1: 3.9, ...grid(3, 2) }] });
  extras.push({ k: 'frontrail', u0: 35.0, u1: 40.3, out: 1.25, h: 1.15 });
  // upper floors: steel factory windows
  for (const c of [1.8, 6.5, 11.0, 15.4, 19.8, 24.2, 28.6, 33.0, 37.6]) {
    open.push({ u0: c - 1.3, u1: c + 1.3, y0: 4.95, y1: 7.15, d: 0.2, sill: 1, parts: [{ y1: 7.15, ...grid(4, 3) }] });
    open.push({ u0: c - 1.3, u1: c + 1.3, y0: 8.0, y1: 10.1, d: 0.2, sill: 1, parts: [{ y1: 10.1, ...grid(4, 3) }] });
  }
  extras.push({ k: 'pipe', u: 0.25 }, { k: 'pipe', u: 21.4, y0: 4.4 }, { k: 'coping', color: '#2a2b2d' }, { k: 'ac', u: 3.3, y: 7.6 });
  extras.push({ k: 'atlas', cell: 'poster', u0: 16.0, u1: 16.5, y0: 1.2, y1: 1.9, out: 0.02 });
  return {
    L: 40.3, mat: 'b_multi', open, extras,
    zones: [{ u0: 0, u1: 40.3, y0: 0, y1: 0.4, mat: 'b_blackpaint' }, { u0: 3.35, u1: 9.65, y0: 0, y1: 4.55, mat: 'b_blackpaint' }, { u0: 35.0, u1: 40.3, y0: 0, y1: 4.5, mat: 'b_blackpaint' }],
  };
}
function proteinWest() { // the end wall facing the yard gate: air-con units up the corner
  return { L: 14.8, mat: 'b_multi', zones: [{ u0: 0, u1: 14.8, y0: 0, y1: 0.4, mat: 'b_blackpaint' }],
    open: [3.5, 8.0, 12.0].flatMap((c) => [{ u0: c - 1.1, u1: c + 1.1, y0: 4.95, y1: 7.15, d: 0.2, sill: 1, parts: [{ y1: 7.15, ...grid(3, 3) }] }, { u0: c - 1.1, u1: c + 1.1, y0: 8.0, y1: 10.1, d: 0.2, sill: 1, parts: [{ y1: 10.1, ...grid(3, 3) }] }]),
    extras: [{ k: 'ac', u: 13.6, y: 4.6 }, { k: 'ac', u: 13.6, y: 5.6 }, { k: 'ac', u: 13.6, y: 6.6 }, { k: 'box', u0: 12.9, u1: 13.3, y0: 3.0, y1: 3.5, out: 0.12, color: '#e3e1d9' }, { k: 'coping', color: '#2a2b2d' }, { k: 'pipe', u: 14.6 }],
  };
}
function blackBlock(L, hoardOff) { // the black panelled corner building, wrapped in graphics at street level
  return { L, mat: 'b_fins', matScale: [8, 9.4], open: [], extras: [{ k: 'coping', color: '#0f0f11' }],
    zones: [{ u0: 0, u1: L, y0: 0, y1: 4.6, mat: 'b_hoard', off: hoardOff }, { u0: 0, u1: 0.32, y0: 0, y1: 4.6, mat: 'b_checker' }, { u0: 0, u1: L, y0: 4.6, y1: 4.75, mat: 'b_blackpaint' }],
  };
}
function whiteOffice() { // 36-42 New Inn Yard: white-painted, grey factory windows, roof rails; and the narrow brick one at its west end
  const open = [], extras = [], W = 15.7;
  open.push({ u0: 0.4, u1: 1.6, y0: 0.3, y1: 3.6, d: 0.12, parts: [{ y1: 3.6, k: 'louvre' }] });
  for (const [a, b] of [[2.2, 4.6], [7.2, 9.6], [10.2, 12.6]]) open.push({ u0: a, u1: b, y0: 0.3, y1: 3.4, d: 0.15, parts: [{ y1: 1.0, k: 'louvre' }, { y1: 3.4, ...grid(3, 2, '#2a2d30') }] });
  open.push({ u0: 5.2, u1: 6.6, y0: 0.12, y1: 3.4, d: 0.5, parts: [{ y1: 2.6, k: 'door', color: '#2b2e31', glazed: true }, { y1: 3.4, ...grid(2, 1, '#2b2e31') }] });
  open.push({ u0: 13.2, u1: 15.3, y0: 0.0, y1: 3.2, d: 0.2, parts: [{ y1: 3.2, k: 'shutter', color: '#5b5e61' }] });
  for (let f = 0; f < 3; f++) {
    const y0 = 4.6 + f * 3.0;
    for (const c of [1.6, 4.9, 8.2, 11.5, 14.4]) open.push({ u0: c - 1.15, u1: c + 1.15, y0, y1: y0 + 2.0, d: 0.16, sill: 1, parts: [{ y1: y0 + 2.0, ...grid(4, 3, STEELGREY, { split: 0.66 }) }] });
  }
  extras.push({ k: 'pipe', u: W - 0.12 }, { k: 'roofrail', u0: 0, u1: W }, { k: 'light', u: 4.9, y: 3.6 }, { k: 'light', u: 6.9, y: 3.6 }, { k: 'atlas', cell: 'tag2', u0: 12.7, u1: 13.15, y0: 1.0, y1: 1.6, out: 0.02 });
  // the narrow brick building (5 m): white render at street level, sashes above, a to-let board
  const n0 = W;
  open.push({ u0: n0 + 1.8, u1: n0 + 2.9, y0: 0.12, y1: 2.5, d: 0.18, parts: [{ y1: 2.5, k: 'door', color: '#1e1f21' }] });
  open.push({ u0: n0 + 3.4, u1: n0 + 4.4, y0: 1.2, y1: 2.9, d: 0.14, sill: 1, parts: [{ y1: 2.9, ...grid(1, 3, '#f0efe9') }] });
  for (let f = 0; f < 3; f++) { const y0 = 4.7 + f * 3.0; open.push({ u0: n0 + 1.4, u1: n0 + 3.0, y0, y1: y0 + 1.9, d: 0.14, sill: 1, parts: [{ y1: y0 + 1.9, ...grid(2, 2, '#f0efe9') }] }); }
  extras.push({ k: 'tolet', u: n0 + 0.35, y: 8.6, cell: 'toletRed' }, { k: 'atlas', cell: 'tag1', u0: n0 + 0.4, u1: n0 + 1.6, y0: 0.8, y1: 2.0, out: 0.02 }, { k: 'atlas', cell: 'tag2', u0: n0 + 3.2, u1: n0 + 4.6, y0: 3.6, y1: 4.4, out: 0.02 });
  extras.push({ k: 'chimney', u0: n0 + 1.2, u1: n0 + 3.4, back: 3.5, h: 2.2 });
  return {
    L: 20.7, mat: 'b_whitepaint', open, extras,
    zones: [{ u0: 0, u1: W, y0: 0, y1: 0.3, mat: 'b_blackpaint' }, { u0: n0, u1: 20.7, y0: 0, y1: 99, mat: 'b_red' }, { u0: n0, u1: 20.7, y0: 0, y1: 4.2, mat: 'b_render' }, { u0: n0, u1: 20.7, y0: 13.0, y1: 99, mat: 'b_render' }],
  };
}
function yellowStock() { // the yellow stock-brick warehouse: green steel windows under red brick arches
  const open = [], extras = [];
  for (const [a, b] of [[0.6, 2.6], [3.4, 5.4], [8.2, 10.2]]) open.push({ u0: a, u1: b, y0: 0.5, y1: 3.7, d: 0.22, arch: 1, parts: [{ y1: 3.7, ...grid(3, 5, GREEN) }] });
  open.push({ u0: 6.1, u1: 7.4, y0: 0.12, y1: 3.5, d: 0.25, arch: 1, parts: [{ y1: 2.6, k: 'door', color: GREEN, glazed: true }, { y1: 3.5, ...grid(2, 1, GREEN) }] });
  for (let f = 0; f < 2; f++) { const y0 = 4.7 + f * 3.1; for (const c of [1.6, 4.4, 6.75, 9.2]) open.push({ u0: c - 0.85, u1: c + 0.85, y0, y1: y0 + 2.1, d: 0.2, arch: 1, sill: 1, parts: [{ y1: y0 + 2.1, ...grid(3, 3, GREEN) }] }); }
  extras.push({ k: 'light', u: 3.0, y: 3.2 }, { k: 'light', u: 5.75, y: 3.2 }, { k: 'light', u: 7.8, y: 3.2 }, { k: 'coping', color: '#cbb48a' }, { k: 'pipe', u: 10.45 });
  return { L: 10.6, mat: 'b_stock', open, extras, zones: [{ u0: 0, u1: 10.6, y0: 0, y1: 0.35, mat: 'b_red' }] };
}
function grocer(L, shopFrom) { // the dark-brick flats over the grocer's, at the pedestrian end
  const open = [], extras = [];
  for (let u = shopFrom; u + 3.4 <= L - 0.4; u += 4.0) open.push({ u0: u, u1: u + 3.6, y0: 0.4, y1: 3.95, d: 0.12, shop: 1, parts: [{ y1: 2.6, k: 'atlas', cell: (u | 0) % 3 ? 'produce' : 'produce2' }, { y1: 3.95, k: 'frost' }] });
  for (let f = 0; f < 4; f++) { const y0 = 5.4 + f * 3.0; for (let u = 1.6; u < L - 0.8; u += 3.2) open.push({ u0: u - 0.65, u1: u + 0.65, y0, y1: y0 + 1.9, d: 0.16, sill: 1, parts: [{ y1: y0 + 1.9, ...grid(2, 1, '#5d6266', { split: 0.5 }) }] }); }
  extras.push({ k: 'box', u0: 0, u1: L, y0: 4.45, y1: 4.75, out: 0.35, color: '#2c2d30' }, { k: 'coping', color: '#2a2b2e' }, { k: 'pipe', u: 0.4 }, { k: 'pipe', u: shopFrom - 0.6, y0: 0 });
  return { L, mat: 'b_black', open, extras };
}
function slipBrick(L, blade) { // the long thin bricks and deep black windows opposite the grocer's
  const open = [], extras = [];
  for (let u = 0.6; u + 3.6 <= L; u += 4.4) open.push({ u0: u, u1: u + 3.6, y0: 0.15, y1: 4.1, d: 0.45, shop: 1, parts: [{ y1: 4.1, ...grid(2, 2, '#141516', { split: 0.75 }) }] });
  for (let f = 0; f < 3; f++) { const y0 = 5.2 + f * 3.3; for (let u = 0.9; u + 2.4 <= L; u += 3.3) open.push({ u0: u, u1: u + 2.3, y0, y1: y0 + 2.4, d: 0.38, parts: [{ y1: y0 + 2.4, ...grid(2, 1, '#141516', { split: 0.8 }) }] }); }
  extras.push({ k: 'coping', color: '#6e675d' }, { k: 'atlas', cell: 'cctv', u0: 0.1, u1: 0.5, y0: 1.5, y1: 2.0, out: 0.02 });
  if (blade) extras.push({ k: 'blade', u: L - 0.4, y0: 5.4, y1: 9.4 });
  return { L, mat: 'b_slip', open, extras };
}
function hotel() { // the dark grey brick hotel on the far side of the yard: big windows, wall lights
  const open = [], extras = [];
  for (const [a, b] of [[0.6, 3.4], [4.0, 6.8], [7.4, 9.7]]) open.push({ u0: a, u1: b, y0: 0.3, y1: 3.9, d: 0.3, shop: 1, parts: [{ y1: 3.9, ...grid(2, 2, '#1d1f22', { split: 0.8 }) }] });
  for (let f = 0; f < 2; f++) for (const c of [2.0, 5.4, 8.6]) open.push({ u0: c - 1.0, u1: c + 1.0, y0: 5.0 + f * 3.1, y1: 7.0 + f * 3.1, d: 0.25, parts: [{ y1: 7.0 + f * 3.1, ...grid(2, 1, '#1d1f22') }] });
  extras.push({ k: 'light', u: 3.7, y: 3.0 }, { k: 'light', u: 7.1, y: 3.0 }, { k: 'coping', color: '#2f3033' });
  return { L: 10.3, mat: 'b_grey', open, extras };
}

function hotelTower(L, T) { // dark grey brick, big windows at street level, rows of rooms above
  const open = [], extras = [];
  for (let u = 0.8; u + 3.0 <= L; u += 3.6) open.push({ u0: u, u1: u + 3.0, y0: 0.3, y1: 4.2, d: 0.3, shop: 1, parts: [{ y1: 4.2, ...grid(2, 2, '#1d1f22', { split: 0.8 }) }] });
  for (let y = 5.2; y + 2.0 < T; y += 2.95) for (let u = 0.7; u + 1.5 <= L; u += 2.4) open.push({ u0: u, u1: u + 1.5, y0: y, y1: y + 1.9, d: 0.22, parts: [{ y1: y + 1.9, ...grid(1, 1, '#2a2c2f') }] });
  for (let u = 2.5; u < L; u += 3.6) extras.push({ k: 'light', u, y: 3.2 });
  extras.push({ k: 'coping', color: '#2f3033' }, { k: 'box', u0: 0, u1: L, y0: 4.5, y1: 4.75, out: 0.2, color: '#2a2b2e' });
  return { L, mat: 'b_grey', open, extras };
}

// buildings by OpenStreetMap id: new height, the style of their other faces, and which faces (outline edge index) are laid out
export const DETAIL = {
  157021554: { t: 10.6, faces: { 2: protein(), 1: proteinWest() } },                  // the studios, north side
  164599231: { t: 13.8, s: 'modern', faces: { 5: blackBlock(10.0, 0), 0: blackBlock(17.7, 3) } }, // the black corner building by the Overground
  164599244: { t: 12.3, faces: { 7: whiteOffice() } },                                   // 36-42 New Inn Yard (+ the narrow brick one)
  164599243: { t: 11.2, s: 'stocksash', faces: { 6: yellowStock() } },                    // yellow stock brick
  164599242: { t: 16.0, s: 'darkbrick', faces: { 2: grocer(25.2, 8.4), 3: grocer(18.1, 0.6) } }, // the grocer's corner
  164600034: { t: 15.0, faces: { 0: slipBrick(23.7, true), 3: slipBrick(25.4, false) } }, // opposite, at the pedestrian end
  1378906795: { faces: { 0: hotel() } },                                                 // the hotel's low wing in the yard
  498820078: { s: 'modern', faces: { 3: hotelTower(32.4, 33.9) } },                       // and its tower over the yard
};
for (const [id, d] of Object.entries(SURVEY)) if (!DETAIL[id]) DETAIL[id] = d;          // the streets around, from Street View (survey.js)

// ------------------------------------------------------------------ building it
export function makeDetail(ctx) {
  const { S, add, std, mats, Quads, finish, litWindows, addSolidPoly, addSolidCircle, addSolidLine, onRoad, PAVE, lamps } = ctx;
  const solid = (hex) => { const c = canvas(4, 4); const g = c.getContext('2d'); g.fillStyle = hex; g.fillRect(0, 0, 4, 4); return tex(c); }, white = solid('#fff'), dimLit = solid('#5a5a5a'), shopLit = solid('#767676');
  // wall finishes: [texture, metres per tile u, v]
  const FIN = {
    b_multi: [brickTex({ cols: ['#7a4433', '#874c37', '#6c3b2d', '#7d4532', '#95603f', '#8c5a40', '#a8875f', '#5e3529', '#45291f', '#6e4a3a'], mortar: '#6f6a64' }), 1.8, 1.8],
    b_stock: [brickTex({ cols: ['#bf9e6c', '#b08f5c', '#c9aa7a', '#b79868', '#a08660', '#cdb084', '#8a7458', '#9e6446'], mortar: '#aaa08c' }), 1.8, 1.8],
    b_red: [brickTex({ cols: ['#814532', '#8c4c37', '#743f2e', '#94573e', '#7b4330'], mortar: '#8d847a' }), 1.8, 1.8],
    b_black: [brickTex({ cols: ['#2a2a2c', '#232325', '#313134', '#28292b', '#1e1f21'], mortar: '#3c3c3f', sheen: 0.08 }), 1.8, 1.8],
    b_slip: [brickTex({ cols: ['#8f8577', '#9a8f80', '#7f766a', '#a39a8b', '#867c6f'], mortar: '#a69d90', bw: 0.44, bh: 0.055, bond: 0.33 }), 1.8, 1.8],
    b_grey: [brickTex({ cols: ['#4a4a4d', '#545457', '#3f3f42', '#5b5a5c', '#47474b'], mortar: '#626265' }), 1.8, 1.8],
    b_whitepaint: [brickTex({ cols: ['#d8d6d0', '#dedcd6', '#d2d0ca'], mortar: '#c9c7c1', paint: 0.72 }), 1.8, 1.8],
    b_blackpaint: [brickTex({ cols: ['#1d1e20', '#202123', '#1a1b1d'], mortar: '#151617' }), 1.8, 1.8],
    b_render: [renderTex(), 3, 3],
    b_cream: [renderTex('#e4d9c0'), 3, 3],
    b_buff: [brickTex({ cols: ['#cdb991', '#c4ae84', '#d6c49f', '#bba57c', '#d0be98'], mortar: '#bfb39b' }), 1.8, 1.8],
    b_brown: [brickTex({ cols: ['#5e4434', '#6a4b39', '#54392c', '#735341', '#4c3428'], mortar: '#7d7368' }), 1.8, 1.8],
    b_stone: [brickTex({ cols: ['#dcd6c8', '#d4cdbd', '#e2ddd0', '#cfc8b8'], mortar: '#bdb6a6', bw: 1.2, bh: 0.6 }), 3.6, 3.6],
    b_concrete: [brickTex({ cols: ['#a5a39d', '#9c9a94', '#aeaca6'], mortar: '#7e7c77', bw: 1.8, bh: 0.9 }), 3.6, 3.6],
    b_metal: [slatTex(null, '#6f7478', '#5a5f63', 12, true), 2.4, 2.4],
    b_mural: [muralTex(), 12, 14],
    b_tile: [brickTex({ cols: ['#e8e7e2', '#e2e1dc', '#eceae6'], mortar: '#bdbcb7', bw: 0.15, bh: 0.15, bond: 0 }), 1.8, 1.8],
    b_hoard: [hoardingTex(), 8, 4.6],
    b_fins: [finsTex(), 8, 9.4],
    b_checker: [checkerTex(), 0.32, 0.32],
  };
  for (const [k, [map]] of Object.entries(FIN)) std(k, { map, roughness: k === 'b_fins' ? 0.4 : k === 'b_black' ? 0.6 : 0.9, metalness: k === 'b_fins' ? 0.2 : 0 });
  litWindows(std('d_glass', { color: 0x2f3a42, map: white, emissiveMap: dimLit, roughness: 0.12, metalness: 0.1 }), false);
  litWindows(std('d_shopglass', { color: 0x222b31, map: white, emissiveMap: shopLit, roughness: 0.22, metalness: 0.05 }), true);
  litWindows(std('d_bulb', { color: 0x6a645a, map: white, emissiveMap: white, roughness: 0.4 }), true);
  std('d_frame', { roughness: 0.55, metalness: 0.25 });
  std('d_shutter', { map: slatTex(null, '#3a3c3f', '#202224', 24), roughness: 0.5, metalness: 0.3 });
  std('d_louvre', { map: slatTex(null, '#5a5d60', '#16171a', 14), roughness: 0.6, metalness: 0.2 });
  std('d_concrete', { map: concreteTex(), roughness: 0.95 });
  std('d_panel', { map: panelTex(), roughness: 0.9 });
  std('d_stnsign', { map: stationSignTex(), roughness: 0.45, metalness: 0.3 });
  const atlas = atlasTex();
  std('d_ads', { map: adsTex(), roughness: 0.5 });
  std('d_atlas', { map: atlas, roughness: 0.6 });
  std('d_tags', { map: atlas, alphaTest: 0.4, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  std('d_foliage', { map: foliageTex(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 });
  std('d_brickpave', { map: paverTex(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  std('d_plazastone', { map: stoneStripTex(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  std('d_channel', { map: settsTex(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });

  const Q = new Map(); const q = (k, sd = 0) => { const key = k + '|' + sd; if (!Q.has(key)) Q.set(key, { k, q: new Quads(sd) }); return Q.get(key).q; };
  const col = (hex, f = 1) => new THREE.Color(hex).multiplyScalar(f).toArray();
  // a quad from 4 points [x,y,z,u,v], turned to face n
  function quadN(qq, pts, n, c) {
    const [a, b, , d] = pts, e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) qq.quad(pts[0], pts[3], pts[2], pts[1], c); else qq.quad(pts[0], pts[1], pts[2], pts[3], c);
  }

  // ---------------------------------------------------------------- one face
  function face(b, i, spec, seedN) {
    const r = b.o, a0 = r[i], b0 = r[(i + 1) % r.length];
    const L = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]);
    let nx = -(b0[1] - a0[1]) / L, nz = (b0[0] - a0[0]) / L;
    if (ctx.pip([r], (a0[0] + b0[0]) / 2 + nx * 0.05, (a0[1] + b0[1]) / 2 + nz * 0.05)) { nx = -nx; nz = -nz; }
    const rx = nz, rz = -nx;                                              // to your right, facing the wall
    const s0 = (a0[0] * rx + a0[1] * rz) < (b0[0] * rx + b0[1] * rz) ? a0 : b0;
    const k = L / spec.L, H = b.t + 0.9;
    const P = (u, y, d) => [s0[0] + rx * u * k + nx * d, y, s0[1] + rz * u * k + nz * d];
    const N = [nx, 0, nz], R = [rx, 0, rz], U = [0, 1, 0];
    const grime = (y) => (y < 2.2 ? 0.74 + 0.26 * (y / 2.2) : y > H - 1.2 ? 0.88 : 1);
    const wq = (mat) => q(mat, 0.05 + b.tint * 0.9);
    const uvOf = (mat, u, y, z) => { const f = FIN[mat]; const su = spec.matScale && mat === spec.mat ? spec.matScale[0] : f[1], sv = spec.matScale && mat === spec.mat ? spec.matScale[1] : f[2]; return [(u * k + (z?.off || 0)) / su, (mat === 'b_hoard' ? y : y) / sv]; };
    const opens = spec.open.map((o) => ({ ...o, u0: Math.max(0, o.u0), u1: Math.min(spec.L, o.u1), y1: Math.min(H, o.y1) }));
    const zones = (spec.zones || []).map((z) => ({ ...z, y1: Math.min(H, z.y1) }));
    const zoneAt = (u, y) => { let m = spec.mat, zz = null; for (const z of zones) if (u >= z.u0 && u <= z.u1 && y >= z.y0 && y <= z.y1) { m = z.mat; zz = z; } return [m, zz]; };
    // the wall, cut into cells around the openings and between finishes
    const xs = [...new Set([0, spec.L, ...opens.flatMap((o) => [o.u0, o.u1]), ...zones.flatMap((z) => [z.u0, Math.min(spec.L, z.u1)])])].filter((v) => v >= 0 && v <= spec.L).sort((p, q2) => p - q2);
    const ys = [...new Set([0, H, ...opens.flatMap((o) => [o.y0, o.y1]), ...zones.flatMap((z) => [z.y0, z.y1])])].filter((v) => v >= 0 && v <= H).sort((p, q2) => p - q2);
    for (let xi = 0; xi < xs.length - 1; xi++) for (let yi = 0; yi < ys.length - 1; yi++) {
      const u0 = xs[xi], u1 = xs[xi + 1], y0 = ys[yi], y1 = ys[yi + 1]; if (u1 - u0 < 1e-3 || y1 - y0 < 1e-3) continue;
      const cu = (u0 + u1) / 2, cy = (y0 + y1) / 2;
      if (opens.some((o) => cu > o.u0 && cu < o.u1 && cy > o.y0 && cy < o.y1)) continue;
      const [m, z] = zoneAt(cu, cy), qq = wq(m), c0 = grime(y0), c1 = grime(y1);
      const p = (u, y, c) => { const [U2, V2] = uvOf(m, u, y, z); return [...P(u, y, 0), U2, V2]; };
      qq.quad(p(u0, y0), p(u1, y0), p(u1, y1), p(u0, y1), [[c0, c0, c0], [c0, c0, c0], [c1, c1, c1], [c1, c1, c1]]);
    }
    // openings: reveals, then what's set into them
    let win = 0;
    for (const o of opens) {
      const d = o.d || 0.2, [m] = zoneAt((o.u0 + o.u1) / 2, (o.y0 + o.y1) / 2), rv = wq(m), rc = [0.62, 0.62, 0.62];
      const pr = (u, y, dd) => { const [U2, V2] = uvOf(m, u + dd, y); return [...P(u, y, dd), U2, V2]; };
      quadN(rv, [pr(o.u0, o.y0, 0), pr(o.u0, o.y0, -d), pr(o.u0, o.y1, -d), pr(o.u0, o.y1, 0)], R, rc);
      quadN(rv, [pr(o.u1, o.y0, 0), pr(o.u1, o.y0, -d), pr(o.u1, o.y1, -d), pr(o.u1, o.y1, 0)], R.map((v) => -v), rc);
      quadN(rv, [pr(o.u0, o.y1, 0), pr(o.u1, o.y1, 0), pr(o.u1, o.y1, -d), pr(o.u0, o.y1, -d)], [0, -1, 0], [0.5, 0.5, 0.5]);
      if (o.y0 > 0.05) quadN(rv, [pr(o.u0, o.y0, 0), pr(o.u1, o.y0, 0), pr(o.u1, o.y0, -d), pr(o.u0, o.y0, -d)], U, [0.75, 0.75, 0.75]);
      if (o.sill) boxF(o.u0 - 0.08, o.u1 + 0.08, o.y0 - 0.1, o.y0, -0.02, 0.07, m === 'b_whitepaint' || m === 'b_render' ? '#e4e2dc' : m === 'b_stock' ? '#d9d2c2' : '#9a958d');
      if (o.arch) archF(o.u0, o.u1, o.y1);
      let y = o.y0;
      for (const part of o.parts) {
        const y1 = Math.min(part.y1, o.y1);
        setIn(o, part, o.u0, o.u1, y, y1, d, win++);
        y = y1;
      }
    }
    function boxF(u0, u1, y0, y1, d0, d1, hex, f = 1) {
      const qq = q('d_frame'), c = col(hex, f), c2 = col(hex, f * 0.75), c3 = col(hex, f * 0.6);
      const p = (u, y, dd) => [...P(u, y, dd), 0, 0];
      quadN(qq, [p(u0, y0, d1), p(u1, y0, d1), p(u1, y1, d1), p(u0, y1, d1)], N, c);
      quadN(qq, [p(u0, y1, d0), p(u1, y1, d0), p(u1, y1, d1), p(u0, y1, d1)], U, c);
      quadN(qq, [p(u0, y0, d0), p(u1, y0, d0), p(u1, y0, d1), p(u0, y0, d1)], [0, -1, 0], c3);
      quadN(qq, [p(u0, y0, d0), p(u0, y1, d0), p(u0, y1, d1), p(u0, y0, d1)], R.map((v) => -v), c2);
      quadN(qq, [p(u1, y0, d0), p(u1, y1, d0), p(u1, y1, d1), p(u1, y0, d1)], R, c2);
    }
    function archF(u0, u1, y1) { // a shallow arch of red bricks set on end over the opening
      const qq = wq('b_red'), n = 6, rise = 0.12, hh = 0.3;
      for (let s = 0; s < n; s++) {
        const ua = u0 - 0.06 + (u1 - u0 + 0.12) * s / n, ub = u0 - 0.06 + (u1 - u0 + 0.12) * (s + 1) / n;
        const ya = y1 + rise * Math.sin(Math.PI * s / n), yb = y1 + rise * Math.sin(Math.PI * (s + 1) / n);
        const p = (u, yy) => { const [U2, V2] = uvOf('b_red', u, yy); return [...P(u, yy, 0.012), U2, V2]; };
        qq.quad(p(ua, ya), p(ub, yb), p(ub, yb + hh), p(ua, ya + hh), [0.95, 0.95, 0.95]);
      }
    }
    function bars(u0, u1, y0, y1, cols, rows, hex, dd, split) { // a steel window's frame and glazing bars
      if (spec.lite) return barsFlat(u0, u1, y0, y1, cols, rows, hex, dd, split);
      const t = 0.035, T = 0.06;
      boxF(u0, u1, y0, y0 + T, dd - 0.04, dd, hex); boxF(u0, u1, y1 - T, y1, dd - 0.04, dd, hex);
      boxF(u0, u0 + T, y0, y1, dd - 0.04, dd, hex); boxF(u1 - T, u1, y0, y1, dd - 0.04, dd, hex);
      for (let c = 1; c < cols; c++) { const u = u0 + (u1 - u0) * c / cols; boxF(u - t / 2, u + t / 2, y0, y1, dd - 0.03, dd, hex); }
      if (split) { const yy = y0 + (y1 - y0) * split; boxF(u0, u1, yy - T / 2, yy + T / 2, dd - 0.04, dd, hex); }
      else for (let r2 = 1; r2 < rows; r2++) { const yy = y0 + (y1 - y0) * r2 / rows; boxF(u0, u1, yy - t / 2, yy + t / 2, dd - 0.03, dd, hex); }
    }
    function barsFlat(u0, u1, y0, y1, cols, rows, hex, dd, split) { // (the same, as flat strips: cheaper, for the wider area)
      const qq = q('d_frame'), c = col(hex), t = 0.045, T = 0.07; const p = (u, y) => [...P(u, y, dd), 0, 0];
      const strip = (a, b, ya, yb) => qq.quad(p(a, ya), p(b, ya), p(b, yb), p(a, yb), c);
      strip(u0, u1, y0, y0 + T); strip(u0, u1, y1 - T, y1); strip(u0, u0 + T, y0, y1); strip(u1 - T, u1, y0, y1);
      for (let k2 = 1; k2 < cols; k2++) { const u = u0 + (u1 - u0) * k2 / cols; strip(u - t / 2, u + t / 2, y0, y1); }
      if (split) { const yy = y0 + (y1 - y0) * split; strip(u0, u1, yy - T / 2, yy + T / 2); }
      else for (let r2 = 1; r2 < rows; r2++) { const yy = y0 + (y1 - y0) * r2 / rows; strip(u0, u1, yy - t / 2, yy + t / 2); }
    }
    function glass(u0, u1, y0, y1, dd, n, shop) {
      const qq = q(shop ? 'd_shopglass' : 'd_glass', seedN), fl = Math.floor(y0 / 3);
      const p = (u, y, U2, V2) => [...P(u, y, dd), U2, V2];
      const lo = [0.7, 0.72, 0.78], hi = shop ? [1.3, 1.32, 1.4] : [1.85, 1.9, 2.0]; qq.quad(p(u0, y0, n, fl), p(u1, y0, n + 0.99, fl), p(u1, y1, n + 0.99, fl + 0.99), p(u0, y1, n, fl + 0.99), [lo, lo, hi, hi]);
    }
    function atlasF(cell, u0, u1, y0, y1, dd, mat = 'd_atlas') {
      const [a, b2, c2, d2] = CELL[cell], qq = q(mat); const p = (u, y, U2, V2) => [...P(u, y, dd), U2, V2];
      qq.quad(p(u0, y0, a, b2), p(u1, y0, c2, b2), p(u1, y1, c2, d2), p(u0, y1, a, d2));
    }
    function setIn(o, part, u0, u1, y0, y1, d, n) {
      const dd = -d + 0.06;
      if (part.k === 'win') {
        glass(u0, u1, y0, y1, -d + 0.02, n + seedN * 37 % 97, o.shop);
        if (part.film) atlasF(part.film, u0 + 0.3, u0 + 1.7, y0 + 0.3, y0 + 1.7, -d + 0.025, 'd_tags');
        bars(u0, u1, y0, y1, part.cols, part.rows, part.frame, dd, part.split);
        if (part.doors) for (const c of part.doors) { const a = u0 + (u1 - u0) * c / part.cols, b2 = u0 + (u1 - u0) * (c + 1) / part.cols, yt = y0 + (y1 - y0) * part.doorRows / part.rows; boxF(a, b2, yt - 0.06, yt + 0.02, dd - 0.05, dd + 0.01, part.frame); boxF((a + b2) / 2 - 0.03, (a + b2) / 2 + 0.03, y0, yt, dd - 0.05, dd + 0.01, part.frame); boxF((a + b2) / 2 - 0.12, (a + b2) / 2 - 0.08, y0 + 0.9, y0 + 1.3, dd, dd + 0.06, '#9a9a9a'); }
      } else if (part.k === 'door') {
        if (part.glazed) { glass(u0, u1, y0, y1, -d + 0.02, n, true); bars(u0, u1, y0, y1, 1, 1, part.color, dd); boxF(u0, u1, y0, y0 + 0.8, dd - 0.04, dd, part.color); }
        else boxF(u0 + 0.04, u1 - 0.04, y0, y1, -d, -d + 0.05, part.color);
        boxF(u1 - 0.22, u1 - 0.18, y0 + 0.95, y0 + 1.15, -d + 0.05, -d + 0.1, '#b8b8b8');
      } else if (part.k === 'panel') boxF(u0, u1, y0, y1, -d, -d + 0.04, part.color);
      else if (part.k === 'shutter' || part.k === 'louvre') {
        const qq = q(part.k === 'shutter' ? 'd_shutter' : 'd_louvre'), c = part.color ? col(part.color, 1.6) : [1, 1, 1];
        const p = (u, y) => [...P(u, y, -d + 0.03), (u - u0) * k / 1.2, (y - y0) / 1.2];
        qq.quad(p(u0, y0), p(u1, y0), p(u1, y1), p(u0, y1), c);
      } else if (part.k === 'atlas') { glass(u0, u1, y0, y1, -d + 0.01, n, true); atlasF(part.cell, u0 + 0.05, u1 - 0.05, y0 + 0.05, y1, -d + 0.02); bars(u0, u1, y0, y1, 1, 1, '#2b2d30', dd); }
      else if (part.k === 'frost') { boxF(u0, u1, y0, y1, -d + 0.01, -d + 0.02, '#cfc5a4', 1); bars(u0, u1, y0, y1, 1, 1, '#2b2d30', dd); }
    }
    // things fixed to the wall
    for (const e of spec.extras || []) {
      if (e.k === 'canopy' || e.k === 'box') boxF(e.u0, e.u1, e.y0, e.y1, 0, e.out, e.color);
      else if (e.k === 'coping') boxF(0, spec.L, H - 0.12, H + 0.04, -0.05, 0.06, e.color);
      else if (e.k === 'pipe') boxF(e.u - 0.05, e.u + 0.05, e.y0 ?? 0.12, H - 0.15, 0.03, 0.13, '#1a1b1c');
      else if (e.k === 'light') { boxF(e.u - 0.08, e.u + 0.08, e.y - 0.2, e.y + 0.2, 0, 0.1, '#202224'); const qq = q('d_bulb', 1); const p = (u, y) => [...P(u, y, 0.105), 0.5, 0.5]; qq.quad(p(e.u - 0.05, e.y - 0.15), p(e.u + 0.05, e.y - 0.15), p(e.u + 0.05, e.y + 0.15), p(e.u - 0.05, e.y + 0.15), [1.4, 1.2, 1]); }
      else if (e.k === 'ac') { boxF(e.u - 0.45, e.u + 0.45, e.y, e.y + 0.62, 0.05, 0.36, '#dcdad3'); boxF(e.u - 0.3, e.u + 0.2, e.y + 0.1, e.y + 0.52, 0.36, 0.37, '#3a3c3e'); boxF(e.u - 0.5, e.u + 0.5, e.y - 0.04, e.y, 0, 0.42, '#55585b'); }
      else if (e.k === 'atlas') atlasF(e.cell, e.u0, e.u1, e.y0, e.y1, e.out || 0.02, e.cell.startsWith('tag') ? 'd_tags' : 'd_atlas');
      else if (e.k === 'roundsign' || e.k === 'tolet' || e.k === 'blade') { // hanging off a bracket, at right angles to the wall
        const big = e.k === 'blade', w = big ? 0.9 : e.k === 'tolet' ? 0.85 : 0.72, h = big ? e.y1 - e.y0 : e.k === 'tolet' ? 0.85 : 0.72;
        const out = 0.25 + w, yc = big ? (e.y0 + e.y1) / 2 : e.y;
        boxF(e.u - 0.03, e.u + 0.03, yc + h / 2 - 0.02, yc + h / 2 + 0.04, 0, out + 0.05, '#151515');
        const cell = big ? 'ramen' : e.k === 'tolet' ? e.cell : 'round', [a, b2, c2, d2] = CELL[cell], qq = q('d_atlas');
        for (const s of [0.02, -0.02]) {
          const p = (dd, y, U2, V2) => { const xy = P(e.u + s, y, dd); return [...xy, U2, V2]; };
          const pts = [p(0.25, yc - h / 2, a, b2), p(out, yc - h / 2, c2, b2), p(out, yc + h / 2, c2, d2), p(0.25, yc + h / 2, a, d2)];
          quadN(qq, s > 0 ? pts : [pts[1], pts[0], pts[3], pts[2]].map((v, j) => [v[0], v[1], v[2], pts[j][3], pts[j][4]]), s > 0 ? R : R.map((v) => -v));
        }
        if (cell === 'round') { const c = P(e.u, yc, 0.25 + w / 2); addDisc(c, R, w / 2); }
      } else if (e.k === 'sign') { // a shop's own fascia or panel, flat on the face (its picture: photolap.js)
        const dd = e.out ?? 0.12;
        boxF(e.u0, e.u1, e.y0, e.y1, 0, dd - 0.004, e.back || '#1c1d1f');
        SIGNS.push({ art: e.art, w: e.u1 - e.u0, h: e.y1 - e.y0, lit: e.lit, n: N, pts: [P(e.u0, e.y0, dd), P(e.u1, e.y0, dd), P(e.u1, e.y1, dd), P(e.u0, e.y1, dd)] });
      } else if (e.k === 'psign') { // a shop's sign sticking out on a bracket, painted both sides
        const w = e.w ?? 0.8, d0 = 0.22, d1 = d0 + w, t = 0.035;
        boxF(e.u - 0.025, e.u + 0.025, e.y1 - 0.02, e.y1 + 0.05, 0, d1 + 0.05, '#151515');
        boxF(e.u - t, e.u + t, e.y0, e.y1, d0, d1, e.back || '#151515');
        SIGNS.push({ art: e.art, w, h: e.y1 - e.y0, lit: e.lit, n: R, pts: [P(e.u + t + 0.003, e.y0, d1), P(e.u + t + 0.003, e.y0, d0), P(e.u + t + 0.003, e.y1, d0), P(e.u + t + 0.003, e.y1, d1)] });
        SIGNS.push({ art: e.art, w, h: e.y1 - e.y0, lit: e.lit, n: R.map((v) => -v), pts: [P(e.u - t - 0.003, e.y0, d0), P(e.u - t - 0.003, e.y0, d1), P(e.u - t - 0.003, e.y1, d1), P(e.u - t - 0.003, e.y1, d0)] });
      } else if (e.k === 'billboard') { // a big poster panel up on legs, out from the face
        const [a, b2, c2, d2] = ADS[e.ad % ADS.length], dd = e.out ?? 0.4;
        // the poster itself is its own mesh (photolap.js), so its picture can be swapped from street/billboards/
        BILLBOARDS.push({ id: e.id || `bb-${b.id}-${i}`, ad: [a, b2, c2, d2], w: e.u1 - e.u0, h: e.y1 - e.y0,
          pts: [P(e.u0, e.y0, dd), P(e.u1, e.y0, dd), P(e.u1, e.y1, dd), P(e.u0, e.y1, dd)], n: N });
        boxF(e.u0 - 0.15, e.u1 + 0.15, e.y0 - 0.25, e.y0, dd - 0.3, dd + 0.05, '#e9e7e1'); boxF(e.u0 - 0.15, e.u1 + 0.15, e.y1, e.y1 + 0.15, dd - 0.3, dd + 0.02, '#2a2b2d');
        for (const u of [e.u0 + 0.6, (e.u0 + e.u1) / 2, e.u1 - 0.6]) boxF(u - 0.15, u + 0.15, 0, e.y0, dd - 0.5, dd - 0.2, '#3a3c3e');
        for (const u of [e.u0 + 1.0, (e.u0 + e.u1) / 2, e.u1 - 1.0]) { boxF(u - 0.05, u + 0.05, e.y1 + 0.15, e.y1 + 0.3, dd - 0.1, dd + 0.9, '#2a2b2d'); }
      } else if (e.k === 'awning') { // a striped canvas awning over a shopfront
        const n = Math.max(2, Math.round((e.u1 - e.u0) / 0.35)), out = e.out ?? 1.3, drop = 0.55;
        for (let i = 0; i < n; i++) {
          const a = e.u0 + (e.u1 - e.u0) * i / n, b2 = e.u0 + (e.u1 - e.u0) * (i + 1) / n, c = col(i % 2 ? '#f1efe8' : '#151515'), qq = q('d_frame');
          const p = (u, y, dd) => [...P(u, y, dd), 0, 0];
          quadN(qq, [p(a, e.y, 0.02), p(b2, e.y, 0.02), p(b2, e.y - drop, out), p(a, e.y - drop, out)], [N[0], 0.8, N[2]], c);
          quadN(qq, [p(a, e.y - drop - 0.25, out), p(b2, e.y - drop - 0.25, out), p(b2, e.y - drop, out), p(a, e.y - drop, out)], N, c);
        }
      } else if (e.k === 'roofrail') { // the safety rails round the roof
        const qq = q('railing'), y0 = H, y1 = H + 1.1, d0 = -0.35; const p = (u, y, U2, V2) => [...P(u, y, d0), U2, V2];
        quadN(qq, [p(e.u0, y0, 0, 0), p(e.u1, y0, (e.u1 - e.u0) * k / 0.8, 0), p(e.u1, y1, (e.u1 - e.u0) * k / 0.8, 1), p(e.u0, y1, 0, 1)], N);
        boxF(e.u0, e.u1, y1 - 0.05, y1, d0 - 0.03, d0 + 0.03, '#b9bcbf');
      } else if (e.k === 'chimney') {
        const qq = wq('b_red'), y0 = H, y1 = H + e.h, d0 = -e.back, d1 = -e.back + 0.9;
        const p = (u, y, dd) => { const [U2, V2] = uvOf('b_red', u + dd, y); return [...P(u, y, dd), U2, V2]; };
        quadN(qq, [p(e.u0, y0, d1), p(e.u1, y0, d1), p(e.u1, y1, d1), p(e.u0, y1, d1)], N, [0.9, 0.9, 0.9]);
        quadN(qq, [p(e.u0, y0, d0), p(e.u0, y0, d1), p(e.u0, y1, d1), p(e.u0, y1, d0)], R.map((v) => -v), [0.75, 0.75, 0.75]);
        quadN(qq, [p(e.u1, y0, d0), p(e.u1, y0, d1), p(e.u1, y1, d1), p(e.u1, y1, d0)], R, [0.75, 0.75, 0.75]);
        quadN(qq, [p(e.u0, y1, d0), p(e.u1, y1, d0), p(e.u1, y1, d1), p(e.u0, y1, d1)], U, [0.6, 0.6, 0.6]);
        for (const u of [e.u0 + 0.5, e.u0 + 1.1, e.u0 + 1.7]) boxF(u - 0.14, u + 0.14, y1, y1 + 0.45, d0 + 0.3, d0 + 0.6, '#a2553a');
      } else if (e.k === 'frontrail') { // black railings in front, a stone kerb and planting behind them
        const qq = q('railing'), y0 = PAVE + 0.4, y1 = y0 + e.h; const p = (u, y, dd, U2, V2) => [...P(u, y, dd), U2, V2];
        quadN(qq, [p(e.u0, y0, e.out, 0, 0), p(e.u1, y0, e.out, (e.u1 - e.u0) * k / 0.8, 0), p(e.u1, y1, e.out, (e.u1 - e.u0) * k / 0.8, 1), p(e.u0, y1, e.out, 0, 1)], N);
        quadN(qq, [p(e.u0, y0, 0, 0, 0), p(e.u0, y0, e.out, e.out / 0.8, 0), p(e.u0, y1, e.out, e.out / 0.8, 1), p(e.u0, y1, 0, 0, 1)], R.map((v) => -v));
        boxF(e.u0, e.u1, 0, y0, e.out - 0.12, e.out + 0.12, '#bdb7aa'); boxF(e.u0 - 0.12, e.u0 + 0.12, 0, y0, 0, e.out, '#bdb7aa');
        for (let u = e.u0 + 0.5; u < e.u1 - 0.3; u += 0.8) { const g = finish(new THREE.IcosahedronGeometry(0.42 + ((u * 7) % 3) * 0.08, 1), [0x3d5a2a, 0x4a6b31, 0x2f4a22][(u * 3 | 0) % 3]); g.scale(1, 0.8, 1); const c = P(u, 0.6, e.out * 0.5); g.translate(c[0], c[1], c[2]); add('props', mats.props, g); }
        const c0 = P(e.u0, 0, 0), c1 = P(e.u1, 0, e.out), c2 = P(e.u0, 0, e.out), c3 = P(e.u1, 0, 0);
        addSolidPoly([[[c0[0], c0[2]], [c2[0], c2[2]], [c1[0], c1[2]], [c3[0], c3[2]]]], y1);
      }
    }
  }
  function addDisc(c, axis, r) { // the round sign's rim
    const g = finish(new THREE.CylinderGeometry(r + 0.02, r + 0.02, 0.035, 24, 1, true), 0x111111);
    g.rotateZ(Math.PI / 2); g.rotateY(-Math.atan2(axis[2], axis[0])); g.translate(c[0], c[1], c[2]); add('props', mats.props, g);
  }

  // ---------------------------------------------------------------- the Overground's concrete curve over the yard
  function viaduct(v) {
    const W = v.w || 9.0, yb = 6.6, yt = 7.6, yp = 8.7, lean = 0.7, qq = q('d_concrete'), top = q('ballast'), off = v.off || 0;
    let run = 0, nextCol = 6;
    for (let i = 0; i < v.l.length - 1; i++) {
      let [ax, az] = v.l[i], [bx, bz] = v.l[i + 1]; const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
      const dx = (bx - ax) / L, dz = (bz - az) / L, nx = -dz, nz = dx, h = W / 2;
      ax += nx * off; az += nz * off; bx += nx * off; bz += nz * off;
      // a little overlap so the joints on the outside of the bend don't open up
      const ex = dx * 0.6, ez = dz * 0.6, A = (s, y, u, vv) => [ax - ex + nx * s, y, az - ez + nz * s, u, vv], B = (s, y, u, vv) => [bx + ex + nx * s, y, bz + ez + nz * s, u, vv];
      const u0 = run / 4, u1 = (run + L) / 4;
      for (const sg of [1, -1]) {
        const n = [nx * sg, 0, nz * sg];
        quadN(qq, [A(sg * h, yb, u0, 0), B(sg * h, yb, u1, 0), B(sg * (h + lean), yp, u1, 0.6), A(sg * (h + lean), yp, u0, 0.6)], [n[0], 0.5, n[2]], [0.95, 0.95, 0.95]); // the leaning edge
        quadN(qq, [A(sg * (h + lean - 0.25), yt, u0, 0), B(sg * (h + lean - 0.25), yt, u1, 0), B(sg * (h + lean - 0.25), yp, u1, 0.25), A(sg * (h + lean - 0.25), yp, u0, 0.25)], [-n[0], 0, -n[2]], [0.8, 0.8, 0.8]);
        quadN(qq, [A(sg * (h + lean), yp, u0, 0), B(sg * (h + lean), yp, u1, 0), B(sg * (h + lean - 0.25), yp, u1, 0.06), A(sg * (h + lean - 0.25), yp, u0, 0.06)], [0, 1, 0], [1, 1, 1]);
        const rl = q('railing'); quadN(rl, [A(sg * (h + lean - 0.12), yp, u0 * 5, 0), B(sg * (h + lean - 0.12), yp, u1 * 5, 0), B(sg * (h + lean - 0.12), yp + 1.0, u1 * 5, 1), A(sg * (h + lean - 0.12), yp + 1.0, u0 * 5, 1)], n);
      }
      quadN(qq, [A(h, yb, u0, 0), B(h, yb, u1, 0), B(-h, yb, u1, W / 4), A(-h, yb, u0, W / 4)], [0, -1, 0], [0.55, 0.55, 0.55]);  // soffit
      quadN(top, [A(h + lean - 0.25, yt, 0, 0), B(h + lean - 0.25, yt, 0, 0), B(-h - lean + 0.25, yt, 0, 0), A(-h - lean + 0.25, yt, 0, 0)], [0, 1, 0]);
      for (const off2 of [-4.62, -3.18, -0.82, 0.62, 2.62, 4.06]) { const off = off2; const r2 = q('steel'); quadN(r2, [A(off + 0.04, yt + 0.16, 0, 0), B(off + 0.04, yt + 0.16, 0, 0), B(off - 0.04, yt + 0.16, 0, 0), A(off - 0.04, yt + 0.16, 0, 0)], [0, 1, 0], [0.55, 0.55, 0.57]); }
      while (nextCol < run + L) { // one square column under the middle
        const t = nextCol - run, px = ax + dx * t, pz = az + dz * t;
        if (!onRoad(px, pz) && !onRoad(px + nx * 1.5, pz + nz * 1.5) && !onRoad(px - nx * 1.5, pz - nz * 1.5) && !ctx.solid0(px, pz)) {
          const g = finish(new THREE.BoxGeometry(1.3, yb, 1.6)); const uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * 0.4, uv.getY(j) * yb / 4);
          g.rotateY(-Math.atan2(dz, dx)); g.translate(px, yb / 2, pz); add('d_concrete', mats.d_concrete, g);
          addSolidCircle(px, pz, 0.85, yb);
        }
        nextCol += 13;
      }
      run += L;
    }
  }

  // ---------------------------------------------------------------- the ground: pavers, the yard's stone, kerb channels
  function ground() {
    const flatQ = (pjs, key, y, sc) => { for (const pj of pjs || []) add(key, mats[key], ctx.flat(pj, y, sc, 0xffffff)); };
    flatQ(S.brickpave, 'd_brickpave', PAVE + 0.004, 2);
    flatQ(S.plazastone, 'd_plazastone', PAVE + 0.004, 3.2);
    flatQ(S.channel, 'd_channel', 0.006, 1.1);
  }

  // ---------------------------------------------------------------- street furniture, by hand from the photos
  function props() {
    const C = (g, c) => finish(g, c);
    const P2 = (g, x, y, z, ry = 0) => { g.rotateY(ry); g.translate(x, y, z); return g; };
    const cyl = (r, h, c, seg = 10, r2 = r) => { const g = C(new THREE.CylinderGeometry(r2, r, h, seg), c); g.translate(0, h / 2, 0); return g; };
    const box = (w, h, d, c, x = 0, y = 0, z = 0) => { const g = C(new THREE.BoxGeometry(w, h, d), c); g.translate(x, y + h / 2, z); return g; };
    const prop = (g) => add('props', mats.props, g);
    // weeping trees in the north pavement, in black cage guards
    for (const [x, z, s, r0] of [[-12.2, -15.4, 1.3, 0.3], [7.6, -16.9, 1.2, 1.4]]) {
      const trunk = cyl(0.13, 5.6 * s, 0x4b4339, 7, 0.07); trunk.rotateZ(0.08); prop(P2(trunk, x, PAVE, z));
      for (let k = 0; k < 3; k++) { // crossed cards of hanging fronds
        const w = 4.6 * s, h = 6.6 * s, g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2 + 1.7 * s, 0); g.rotateY(r0 + k * Math.PI / 3);
        g.translate(x, PAVE, z); add('d_foliage', mats.d_foliage, finish(g, k ? 0xe0e8d8 : 0xffffff));
      }
      const guard = new THREE.CylinderGeometry(0.36, 0.36, 1.7, 10, 1, true); const uv = guard.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * 3, uv.getY(j));
      guard.translate(x, PAVE + 0.85, z); add('railing', mats.railing, finish(guard));
      prop(P2(C(new THREE.BoxGeometry(1.1, 0.05, 1.1), 0x2a2420), x, PAVE + 0.02, z));
      addSolidCircle(x, z, 0.4, 3);
    }
    // a bike locked to the east tree
    {
      const parts = [];
      for (const wx of [-0.52, 0.52]) { const w = C(new THREE.TorusGeometry(0.33, 0.025, 5, 16), 0x151515); w.translate(wx, 0.35, 0); parts.push(w); }
      for (const [a, l, cx, cy] of [[0.0, 0.7, 0.0, 0.62], [1.1, 0.5, -0.28, 0.5], [-1.1, 0.48, 0.28, 0.5], [1.57, 0.35, -0.42, 0.78]]) { const f = C(new THREE.BoxGeometry(l, 0.03, 0.03), 0x1b2a44); f.rotateZ(a); f.translate(cx, cy, 0); parts.push(f); }
      parts.push(box(0.4, 0.03, 0.03, 0x111111, 0.45, 0.95, 0)); parts.push(box(0.22, 0.04, 0.1, 0x111111, -0.25, 0.85, 0));
      const g = ctx.merge(parts); g.rotateY(Math.PI / 2 + 0.1); g.translate(7.6 + 0.45, PAVE, -16.5); prop(g);
    }
    // bollards along the north kerb
    for (const x of [-18.6, -16.1, -9.2, -6.8]) { const z = -14.2 - (x + 18) * 0.037; prop(P2(cyl(0.09, 0.95, 0x2b2622, 8), x, PAVE, z)); prop(P2(cyl(0.1, 0.05, 0x1a1714, 8), x, PAVE + 0.95, z)); addSolidCircle(x, z, 0.12, 1); }
    // two cones by the kerb
    for (const [x, z] of [[1.4, -15.0], [3.0, -15.2]]) { prop(P2(C(new THREE.ConeGeometry(0.17, 0.62, 10), 0xe8571f), x, 0.31, z)); prop(P2(cyl(0.135, 0.09, 0xf2f2f2, 10, 0.11), x, 0.3, z)); prop(P2(box(0.4, 0.04, 0.4, 0x222222), x, 0, z)); }
    // modern lamp posts (flat heads) on the south side, one with the permit-parking signs
    const lampAt = (x, z, ang, permit) => {
      const ca = Math.cos(ang), sa = Math.sin(ang), parts = [cyl(0.075, 6.0, 0x1e1f21, 8, 0.055), box(1.0, 0.07, 0.07, 0x1e1f21, 0.45, 5.92), box(0.75, 0.09, 0.3, 0x1e1f21, 1.15, 5.88)];
      const g = ctx.merge(parts); g.rotateY(-ang); g.translate(x, PAVE, z); prop(g);
      const hq = q('d_bulb', 2); const hx = x + ca * 1.15, hz = z + sa * 1.15, w = 0.32, l = 0.12;
      const pt = (a, b) => [hx + ca * a - sa * b, PAVE + 5.87, hz + sa * a + ca * b, 0.5, 0.5];
      quadN(hq, [pt(-w, -l), pt(w, -l), pt(w, l), pt(-w, l)], [0, -1, 0], [1.6, 1.4, 1.1]);
      lamps.push([hx, PAVE + 5.85, hz]); addSolidCircle(x, z, 0.15, 6);
      if (permit) { const [a, b2, c2, d2] = CELL.permit, aq = q('d_atlas'); const nxp = -sa, nzp = ca; const p = (s, y, U2, V2) => [x + ca * s + nxp * 0.09, y, z + sa * s + nzp * 0.09, U2, V2]; for (const sg of [1, -1]) quadN(aq, [p(-0.22, 2.2, a, b2), p(0.22, 2.2, c2, b2), p(0.22, 2.75, c2, d2), p(-0.22, 2.75, a, d2)].map((v) => [v[0] + nxp * (sg < 0 ? -0.18 : 0), v[1], v[2] + nzp * (sg < 0 ? -0.18 : 0), v[3], v[4]]), [nxp * sg, 0, nzp * sg]); }
    };
    lampAt(-10.6, -9.6, -Math.PI / 2 - 0.06, false);
    lampAt(12.6, -11.3, -Math.PI / 2 - 0.09, true);
    lampAt(-27.5, -14.8, Math.PI / 2 - 0.1, false);
    // the yard gate west of the studios
    { const qq = q('railing'), y0 = PAVE, y1 = PAVE + 2.5, A = [-28.6, -14.6], B = [-22.7, -16.3]; const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      quadN(qq, [[A[0], y0, A[1], 0, 0], [B[0], y0, B[1], L / 0.5, 0], [B[0], y1, B[1], L / 0.5, 1], [A[0], y1, A[1], 0, 1]], [0, 0, 1]);
      prop(ctx.merge([box(0.12, 2.6, 0.12, 0x151515, A[0], PAVE, A[1]), box(0.12, 2.6, 0.12, 0x151515, B[0], PAVE, B[1])])); addSolidLine([A, B], 0.2, 2.5); }
    // roll cages outside the grocer's
    for (let i = 0; i < 4; i++) {
      const x = 33.5 + i * 1.6 + (i > 1 ? 1.2 : 0), z = -12.4, rq = q('railing');
      const corners = [[-0.4, -0.3], [0.4, -0.3], [0.4, 0.3], [-0.4, 0.3]].map(([a, b]) => [x + a, z + b]);
      for (let s = 0; s < 4; s++) { const [p0, p1] = [corners[s], corners[(s + 1) % 4]]; const n = [p1[1] - p0[1], 0, -(p1[0] - p0[0])]; quadN(rq, [[p0[0], PAVE + 0.15, p0[1], 0, 0], [p1[0], PAVE + 0.15, p1[1], 2, 0], [p1[0], PAVE + 1.75, p1[1], 2, 1.4], [p0[0], PAVE + 1.75, p0[1], 0, 1.4]], n); }
      prop(box(0.82, 0.08, 0.62, 0x6d6f72, x, PAVE + 0.1, z)); addSolidCircle(x, z, 0.45, 1.8);
    }
    // the yard under the Overground: steel bollards, planters, A-boards, string lights between the columns
    for (const [x, z] of [[-33.5, -5.4], [-31.0, -5.6], [-28.5, -5.8]]) { prop(P2(cyl(0.08, 1.0, 0xb7bbbf, 10), x, PAVE, z)); addSolidCircle(x, z, 0.1, 1); }
    for (const [x, z, s] of [[-35.6, 4.5, 1], [-35.2, 8.0, 0.85], [-34.5, 11.5, 1.1], [-21.5, 13.5, 0.9]]) {
      prop(P2(cyl(0.32 * s, 0.6 * s, 0xa95b3a, 12, 0.4 * s), x, PAVE, z));
      for (let j = 0; j < 3; j++) { const g = C(new THREE.IcosahedronGeometry(0.38 * s, 1), [0x3d5a2a, 0x4a6b31, 0x56783a][j]); g.translate(x + (j - 1) * 0.18 * s, PAVE + 0.75 * s + j * 0.18 * s, z + ((j * 5) % 3 - 1) * 0.12); prop(g); }
      addSolidCircle(x, z, 0.45 * s, 1.2);
    }
    const aboard = (x, z, ang, cell) => { const [a, b2, c2, d2] = CELL[cell], aq = q('d_atlas'), ca = Math.cos(ang), sa = Math.sin(ang);
      for (const sg of [1, -1]) { const p = (s, y, U2, V2) => [x + ca * s + sa * sg * (0.25 - (y - PAVE) * 0.2), y, z + sa * s - ca * sg * (0.25 - (y - PAVE) * 0.2), U2, V2]; quadN(aq, [p(-0.3, PAVE, a, b2), p(0.3, PAVE, c2, b2), p(0.3, PAVE + 1.0, c2, d2), p(-0.3, PAVE + 1.0, a, d2)], [sa * sg, 0.2, -ca * sg]); }
      addSolidCircle(x, z, 0.35, 1); };
    aboard(-26.0, -3.6, 0.15, 'aboard1'); aboard(-36.4, -3.2, 0.05, 'aboard2');
    prop(P2(ctx.bikes(), -37.4, PAVE, -1.2, 0)); addSolidCircle(-37.4, -1.2, 0.6, 0.9);
    { // festoon lights zig-zagging under the deck
      const bq = q('d_bulb', 3), wq = q('d_frame'), pts = [[-37, 0.5], [-22.8, 3.5], [-36.5, 7], [-21.8, 10.5], [-35.6, 14], [-20.6, 17.5], [-34.5, 21]];
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = 14;
        for (let j = 0; j <= n; j++) {
          const t = j / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = 5.4 - Math.sin(Math.PI * t) * 0.9;
          const s = 0.075; quadN(bq, [[x - s, y - s, z, 0.5, 0.5], [x + s, y - s, z, 0.5, 0.5], [x + s, y + s, z, 0.5, 0.5], [x - s, y + s, z, 0.5, 0.5]], [0, 0, 1], [1.8, 1.4, 0.9]);
          quadN(bq, [[x, y - s, z - s, 0.5, 0.5], [x, y - s, z + s, 0.5, 0.5], [x, y + s, z + s, 0.5, 0.5], [x, y + s, z - s, 0.5, 0.5]], [1, 0, 0], [1.8, 1.4, 0.9]);
          if (j < n) { const t2 = (j + 1) / n, x2 = ax + (bx - ax) * t2, z2 = az + (bz - az) * t2, y2 = 5.4 - Math.sin(Math.PI * t2) * 0.9; quadN(wq, [[x, y + 0.06, z, 0, 0], [x2, y2 + 0.06, z2, 0, 0], [x2, y2 + 0.08, z2, 0, 0], [x, y + 0.08, z, 0, 0]], [0, 0, 1], [0.1, 0.1, 0.1]); }
        }
      }
    }
  }

  // (the festoons light the yard after dark)
  lamps.push([-29.5, 5.0, 4.5], [-28.0, 5.0, 12.5], [-26.5, 5.0, 19.5]);
  // ---------------------------------------------------------------- Shoreditch High Street station
  // The Overground's box: precast panels from just under its soffit to its roof, standing on round columns, with
  // strip lights underneath and the street running on below. The steel-clad ticket hall sits under it by
  // Braithwaite Street, its glass stair box rising into the deck.
  const flipDown = (g) => { const P = g.attributes; for (let i = 0; i < P.position.count; i += 3) for (const k of Object.keys(P)) { const a = P[k], n = a.itemSize; for (let j = 0; j < n; j++) { const t = a.array[(i + 1) * n + j]; a.array[(i + 1) * n + j] = a.array[(i + 2) * n + j]; a.array[(i + 2) * n + j] = t; } } for (let i = 0; i < P.normal.count; i++) P.normal.setXYZ(i, -P.normal.getX(i), -P.normal.getY(i), -P.normal.getZ(i)); return g; };
  const zRange = (ring, x) => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < ring.length; i++) { const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length]; if ((ax - x) * (bx - x) > 0 || ax === bx) continue; const z = az + (bz - az) * (x - ax) / (bx - ax); lo = Math.min(lo, z); hi = Math.max(hi, z); } return hi > lo ? [lo, hi] : null; };
  const HALL = { x0: 183, x1: 196.8, z0: 126, z1: 138, h: 4.4, e0: 129.2, e1: 134.8 };
  const inHall = (x, z, m = 1) => x > HALL.x0 - m && x < HALL.x1 + m && z > HALL.z0 - m && z < HALL.z1 + m;
  function station(b) {
    const yb = b.b, top = b.t + 0.9, ring = b.o, y0 = yb - 0.8, pq = q('d_panel'), cq = q('d_concrete');
    let run = 0;
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
      let nx = -(bz - az) / L, nz = (bx - ax) / L; if (ctx.pip([ring], (ax + bx) / 2 + nx * 0.05, (az + bz) / 2 + nz * 0.05)) { nx = -nx; nz = -nz; }
      const u0 = run / 6, u1 = (run + L) / 6, ix = -nx * 0.45, iz = -nz * 0.45;
      quadN(pq, [[ax, y0, az, u0, 0], [bx, y0, bz, u1, 0], [bx, top, bz, u1, (top - y0) / 3], [ax, top, az, u0, (top - y0) / 3]], [nx, 0, nz]);
      quadN(cq, [[ax, y0, az, u0, 0], [bx, y0, bz, u1, 0], [bx + ix, y0, bz + iz, u1, 0.12], [ax + ix, y0, az + iz, u0, 0.12]], [0, -1, 0], [0.62, 0.62, 0.62]); // the edge beam's underside
      quadN(cq, [[ax + ix, y0, az + iz, u0, 0], [bx + ix, y0, bz + iz, u1, 0], [bx + ix, yb, bz + iz, u1, 0.2], [ax + ix, yb, az + iz, u0, 0.2]], [-nx, 0, -nz], [0.55, 0.55, 0.55]);
      run += L;
    }
    add('d_concrete', mats.d_concrete, flipDown(ctx.flat({ o: ring, h: [] }, yb, 4, 0xdedede)));
    add('d_concrete', mats.d_concrete, ctx.flat({ o: ring, h: [] }, top, 4, 0xc4c4c4));
    const xs = ring.map((p) => p[0]), xmin = Math.min(...xs), xmax = Math.max(...xs), lq = q('d_bulb');
    for (let x = xmin + 4; x < xmax - 2; x += 6.5) { // strip lights along the soffit
      const zr = zRange(ring, x); if (!zr) continue;
      for (let z = zr[0] + 2.2; z < zr[1] - 1.8; z += 3.4) quadN(lq, [[x - 1.3, yb - 0.04, z, 0, 0], [x + 1.3, yb - 0.04, z, 1, 0], [x + 1.3, yb - 0.04, z + 0.14, 1, 1], [x - 1.3, yb - 0.04, z + 0.14, 0, 1]], [0, -1, 0]);
    }
    for (let x = xmin + 6; x < xmax - 3; x += 13) { // round columns, clear of the street and the ticket hall
      const zr = zRange(ring, x); if (!zr) continue;
      const w = zr[1] - zr[0], m = (zr[0] + zr[1]) / 2, rows = w > 12 ? [zr[0] + 3, zr[1] - 3] : [m];
      for (const z of rows) {
        if (onRoad(x, z) || onRoad(x + 2.2, z) || onRoad(x - 2.2, z) || inHall(x, z) || ctx.solid0(x, z)) continue;
        const g = new THREE.CylinderGeometry(0.55, 0.62, yb, 12); const uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * 0.9, uv.getY(j) * yb / 4);
        g.translate(x, yb / 2, z); add('d_concrete', mats.d_concrete, finish(g, 0xd0d0d0)); addSolidCircle(x, z, 0.7, yb);
      }
    }
    if (b.id === 170081284) ticketHall(yb);
  }
  function ticketHall(yb) {
    const { x0, x1, z0, z1, h, e0, e1 } = HALL, mq = q('b_metal'), d = 2.6;
    const wall = (pts, n, c = [1, 1, 1]) => quadN(mq, pts.map(([x, y, z]) => [x, y, z, (Math.abs(n[0]) > 0.5 ? z : x) / 2.4, y / 2.4]), n, c);
    wall([[x0, 0, z0], [x1, 0, z0], [x1, h, z0], [x0, h, z0]], [0, 0, -1]);
    wall([[x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1]], [0, 0, 1]);
    wall([[x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0]], [-1, 0, 0]);
    wall([[x1, 0, z0], [x1, 0, e0], [x1, h, e0], [x1, h, z0]], [1, 0, 0]);
    wall([[x1, 0, e1], [x1, 0, z1], [x1, h, z1], [x1, h, e1]], [1, 0, 0]);
    wall([[x1, 3.0, e0], [x1, 3.0, e1], [x1, h, e1], [x1, h, e0]], [1, 0, 0]);
    // the way in: a lit hall behind glass, ticket machines in the dark
    const gq = q('d_shopglass');
    quadN(gq, [[x1 - d, 0, e0, 0, 0], [x1 - d, 0, e1, 1, 0], [x1 - d, 3.0, e1, 1, 1], [x1 - d, 3.0, e0, 0, 1]], [1, 0, 0]);
    wall([[x1 - d, 0, e0], [x1, 0, e0], [x1, 3.0, e0], [x1 - d, 3.0, e0]], [0, 0, 1], [0.6, 0.6, 0.62]);
    wall([[x1 - d, 0, e1], [x1, 0, e1], [x1, 3.0, e1], [x1 - d, 3.0, e1]], [0, 0, -1], [0.6, 0.6, 0.62]);
    wall([[x1 - d, 3.0, e0], [x1, 3.0, e0], [x1, 3.0, e1], [x1 - d, 3.0, e1]], [0, -1, 0], [0.5, 0.5, 0.52]);
    const lq = q('d_bulb'); for (const z of [e0 + 1.4, e1 - 1.4]) quadN(lq, [[x1 - d + 0.3, 2.97, z - 0.07, 0, 0], [x1 - 0.3, 2.97, z - 0.07, 1, 0], [x1 - 0.3, 2.97, z + 0.07, 1, 1], [x1 - d + 0.3, 2.97, z + 0.07, 0, 1]], [0, -1, 0]);
    // the name, over the door and along the front
    const sq = q('d_stnsign');
    quadN(sq, [[x1 + 0.04, 3.15, e0 - 1.0, 1, 0], [x1 + 0.04, 3.15, e1 + 1.0, 0, 0], [x1 + 0.04, 3.95, e1 + 1.0, 0, 1], [x1 + 0.04, 3.95, e0 - 1.0, 1, 1]], [1, 0, 0]);
    quadN(sq, [[x0 + 1.5, 3.15, z0 - 0.04, 1, 0], [x1 - 0.8, 3.15, z0 - 0.04, 0, 0], [x1 - 0.8, 3.95, z0 - 0.04, 0, 1], [x0 + 1.5, 3.95, z0 - 0.04, 1, 1]], [0, 0, -1]);
    add('b_metal', mats.b_metal, ctx.flat({ o: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], h: [] }, h, 2.4, 0x777777));
    // the glass stair box from its roof up into the deck
    const sx0 = x0 + 2, sx1 = x0 + 10, sz0 = z0 + 0.4, sz1 = z0 + 5.2, gl = q('d_glass'), fr = q('d_frame');
    for (const [p, n] of [[[[sx0, sz0], [sx1, sz0]], [0, 0, -1]], [[[sx1, sz0], [sx1, sz1]], [1, 0, 0]], [[[sx0, sz1], [sx1, sz1]], [0, 0, 1]], [[[sx0, sz0], [sx0, sz1]], [-1, 0, 0]]]) {
      const [[ax, az], [bx, bz]] = p, L = Math.hypot(bx - ax, bz - az);
      quadN(gl, [[ax, h, az, 0, 0], [bx, h, bz, L / 1.5, 0], [bx, yb, bz, L / 1.5, 1], [ax, yb, az, 0, 1]], n);
      for (let t = 0; t <= L + 0.01; t += 1.6) { const fx = ax + (bx - ax) * t / L + n[0] * 0.03, fz = az + (bz - az) * t / L + n[2] * 0.03, ox = n[2] * 0.05, oz = -n[0] * 0.05;
        quadN(fr, [[fx - ox, h, fz - oz, 0, 0], [fx + ox, h, fz + oz, 1, 0], [fx + ox, yb, fz + oz, 1, 1], [fx - ox, yb, fz - oz, 0, 1]], n, [0.35, 0.37, 0.4]); }
    }
    addSolidPoly([[[x0, z0], [x1, z0], [x1, e0], [x1 - d, e0], [x1 - d, e1], [x1, e1], [x1, z1], [x0, z1]]], h);
  }

  // ---------------------------------------------------------------- the old goods yard's brick viaduct, Braithwaite Street through its arch
  function arches() {
    const z0 = 194, z1 = 206, H = 7.2, xA = 122, xB = 251, cx = 194.9;
    const ops = [[cx, 12.2, 4.4, 2.3]]; // [centre, width, spring, rise]: one wide arch over the road and both pavements
    const prof = (o, n = 7) => { const [c, w, sp, ri] = o, pts = [[c - w / 2, 0], [c - w / 2, sp]]; for (let k = 1; k < n; k++) { const t = k / n; pts.push([c - w / 2 + w * t, sp + ri * Math.sin(Math.PI * t)]); } pts.push([c + w / 2, sp], [c + w / 2, 0]); return pts; };
    const outline = [[xA, 0]]; for (const o of ops) outline.push(...prof(o)); outline.push([xB, 0], [xB, H], [xA, H]);
    for (const side of [-1, 1]) {
      const sh = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(side > 0 ? x : -x, y)));
      const g = new THREE.ShapeGeometry(sh, 1); if (side < 0) g.rotateY(Math.PI); g.translate(0, 0, side > 0 ? z1 : z0);
      const P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, P.getX(i) / 1.8, P.getY(i) / 1.8);
      add('b_stock', mats.b_stock, finish(g, 0xc8beb0));
      // blind arches along the rest, bricked up and tagged
      const bq = q('b_brown'), tq = q('d_tags');
      for (let x = xA + 6; x < xB - 6; x += 9.5) {
        if (ops.some(([c, w]) => Math.abs(x - c) < w / 2 + 5)) continue;
        const zf = (side > 0 ? z1 : z0) + side * 0.03, prf = prof([x, 6.4, 3.4, 1.6], 5);
        for (let k = 1; k < prf.length - 2; k++) { const [ax, ay] = prf[k], [bx, by] = prf[k + 1]; quadN(bq, [[ax, ay, zf, ax / 1.8, ay / 1.8], [bx, by, zf, bx / 1.8, by / 1.8], [bx, 0.01, zf, bx / 1.8, 0], [ax, 0.01, zf, ax / 1.8, 0]], [0, 0, side], [0.78, 0.74, 0.7]); }
        if (rnd() < 0.55) { const [a, b2, c2, d2] = CELL[rnd() < 0.5 ? 'tag1' : 'tag2'], w = 2.2 + rnd() * 1.4, y = 0.5 + rnd() * 1.2, zz = zf + side * 0.02, L = side > 0 ? a : c2, R = side > 0 ? c2 : a;
          quadN(tq, [[x - w / 2, y, zz, L, b2], [x + w / 2, y, zz, R, b2], [x + w / 2, y + w * 0.8, zz, R, d2], [x - w / 2, y + w * 0.8, zz, L, d2]], [0, 0, side]); }
      }
    }
    // inside the arches
    const iq = q('b_stock');
    for (const o of ops) { const p = prof(o); for (let k = 0; k < p.length - 1; k++) { const [ax, ay] = p[k], [bx, by] = p[k + 1], mx = (ax + bx) / 2, my = (ay + by) / 2;
      const n = [o[0] - mx, Math.max(0, o[2] - my) - (my > o[2] ? 1 : 0), 0]; quadN(iq, [[ax, ay, z0, z0 / 1.8, ay / 1.8], [bx, by, z0, z0 / 1.8, by / 1.8], [bx, by, z1, z1 / 1.8, by / 1.8], [ax, ay, z1, z1 / 1.8, ay / 1.8]], n, [0.5, 0.47, 0.44]); } }
    const eq = q('b_stock'); quadN(eq, [[xA, 0, z0, z0 / 1.8, 0], [xA, 0, z1, z1 / 1.8, 0], [xA, H, z1, z1 / 1.8, H / 1.8], [xA, H, z0, z0 / 1.8, H / 1.8]], [-1, 0, 0], [0.85, 0.8, 0.75]);
    add('grass', mats.grass, ctx.flat({ o: [[xA, z0], [xB, z0], [xB, z1], [xA, z1]], h: [] }, H, 4, 0xbbbbbb)); // (overgrown on top)
    // solid, except the arches
    let from = xA; for (const [c, w] of ops) { addSolidPoly([[[from, z0], [c - w / 2, z0], [c - w / 2, z1], [from, z1]]], H); from = c + w / 2; }
    addSolidPoly([[[from, z0], [xB, z0], [xB, z1], [from, z1]]], H);
    // a lamp in the big arch
    lamps.push([cx, 5.6, (z0 + z1) / 2]);
  }

  function flush() { for (const { k, q: qq } of Q.values()) if (!qq.empty) add(k, mats[k], qq.geo()); }
  return { face, viaduct, ground, props, flush, station, arches, DETAIL };
}
