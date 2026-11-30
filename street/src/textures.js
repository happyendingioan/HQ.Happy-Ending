// Procedural textures, all drawn on canvases so the scene needs no image files.
import * as THREE from 'three';

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const shade = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString(); };

function tex(c, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// ---- walls ------------------------------------------------------------
const WALL = {
  redbrick: '#93503a', stock: '#bf9d6e', darkbrick: '#5b3b2e', render: '#e6e0d3', stone: '#cbc1ad',
  concrete: '#9b9a95', modern: '#3f4247', glass: '#5d7480', kiosk: '#8e1f1c',
  // from the street survey
  stocksash: '#c3a171', redsash: '#97492f', stockcrittall: '#b99a6c', whitewarehouse: '#e9e6df', brownstone: '#5c4033', banded: '#cfae76',
  cream: '#ebe2cd', boundary: '#a3452e', teagrid: '#7a3a2a', tiled70s: '#e6e5e0', charcoalgrid: '#3b3b3e', buffmodern: '#cbb894', tube: '#c4c8cc',
};
function bricks(g, w, h, base, px = 80) {
  g.fillStyle = shade(base, 0.82); g.fillRect(0, 0, w, h);          // mortar
  const bh = 0.075 * px, bw = 0.225 * px;
  for (let r = 0, y = 0; y < h; r++, y += bh) {
    for (let x = -(r % 2) * bw / 2; x < w; x += bw) {
      g.fillStyle = shade(base, 0.86 + rnd() * 0.3);
      g.fillRect(x + 0.6, y + 0.6, bw - 1.2, bh - 1.2);
    }
  }
}
let MASK = null; // the window mask being drawn alongside the facade, if any
function glassFill(g, x, y, w, h, tint = '#2d3a44') {
  if (MASK) { MASK.fillStyle = '#fff'; MASK.fillRect(x + 2, y + 2, w - 4, h - 4); }
  const gr = g.createLinearGradient(x, y, x + w * 0.6, y + h);
  gr.addColorStop(0, shade(tint, 1.9)); gr.addColorStop(0.45, shade(tint, 1.1)); gr.addColorStop(1, shade(tint, 0.7));
  g.fillStyle = gr; g.fillRect(x, y, w, h);
}
function sash(g, x, y, w, h, frame, panesX, panesY) {
  g.fillStyle = frame; g.fillRect(x - 4, y - 4, w + 8, h + 8);
  glassFill(g, x, y, w, h);
  g.fillStyle = frame; if (MASK) MASK.fillStyle = '#000';
  for (let i = 1; i < panesX; i++) { g.fillRect(x + (w * i) / panesX - 1.5, y, 3, h); MASK?.fillRect(x + (w * i) / panesX - 1.5, y, 3, h); }
  for (let j = 1; j < panesY; j++) g.fillRect(x, y + (h * j) / panesY - (j === panesY / 2 ? 3 : 1.5), w, j === panesY / 2 ? 6 : 3);
}

// one tile = one bay (3.2 m wide) by one floor (3.3 m). Window sits between v 0.30 and 0.88.
export function facadeTexture(style) {
  const W = 256, H = 256, c = canvas(W, H), g = c.getContext('2d');
  const mc = canvas(W, H); MASK = mc.getContext('2d'); MASK.fillStyle = '#000'; MASK.fillRect(0, 0, W, H);
  const base = WALL[style];
  const wy0 = H * (1 - 0.88), wy1 = H * (1 - 0.30);
  if (style === 'stocksash' || style === 'redsash') {
    bricks(g, W, H, base);
    const x0 = 78, x1 = 178;
    g.fillStyle = style === 'redsash' ? '#e3dccb' : shade(base, 0.78); g.fillRect(x0 - 8, wy0 - 15, x1 - x0 + 16, 13);   // lintel
    g.fillStyle = '#e3dccb'; g.fillRect(x0 - 8, wy1 + 4, x1 - x0 + 16, 7);
    sash(g, x0, wy0, x1 - x0, wy1 - wy0, '#f1eee6', 2, style === 'stocksash' ? 4 : 2);
  } else if (style === 'stockcrittall' || style === 'whitewarehouse') {
    if (style === 'whitewarehouse') { bricks(g, W, H, base); g.fillStyle = 'rgba(235,232,225,.78)'; g.fillRect(0, 0, W, H); } else bricks(g, W, H, base);
    const fr = style === 'whitewarehouse' ? '#4c5157' : '#1c1d1f';
    g.fillStyle = style === 'whitewarehouse' ? '#dcd8cf' : shade(base, 0.72); g.fillRect(24, wy0 - 16, 208, 12);
    sash(g, 30, wy0 - 6, 196, wy1 - wy0 + 6, fr, 4, style === 'whitewarehouse' ? 3 : 4);
  } else if (style === 'brownstone' || style === 'banded') {
    bricks(g, W, H, base);
    const band = style === 'brownstone' ? '#d9ccb0' : '#97462f';
    g.fillStyle = band; g.fillRect(0, H - 20, W, 12); g.fillRect(0, wy0 - 18, W, 11);                                      // string courses
    sash(g, 34, wy0, 188, wy1 - wy0, style === 'brownstone' ? '#1f2022' : '#f0ece2', 3, 2);
    g.fillStyle = band; g.fillRect(28, wy1 + 4, 200, 7);
  } else if (style === 'boundary') {
    bricks(g, W, H, base);
    g.fillStyle = '#d6b88a'; g.fillRect(0, H - 34, W, 10); g.fillRect(0, wy0 - 26, W, 9);                                   // buff bands
    sash(g, 86, wy0, 84, wy1 - wy0, '#f1eee6', 2, 3);
    g.fillStyle = '#d6b88a'; g.fillRect(80, wy1 + 4, 96, 7);
  } else if (style === 'cream') {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.035})`; g.fillRect(rnd() * W, rnd() * H, 3, 3); }
    g.fillStyle = shade(base, 0.9); g.fillRect(0, H - 12, W, 6); g.fillRect(64, wy0 - 22, 128, 8);                           // cornice + hood
    g.fillStyle = shade(base, 0.82); g.fillRect(68, wy0 - 8, 120, wy1 - wy0 + 16);                                          // architrave
    sash(g, 76, wy0, 104, wy1 - wy0, '#f6f3ec', 2, 4);
  } else if (style === 'teagrid') {
    bricks(g, W, H, base);
    g.fillStyle = '#efece6'; g.fillRect(26, 0, 204, H);                                                                        // white frame between the brick piers
    glassFill(g, 34, 10, 188, H - 66, '#2a353d');
    g.fillStyle = '#efece6'; for (const x of [96, 160]) g.fillRect(x - 3, 10, 6, H - 66); g.fillRect(34, 80, 188, 5);
    g.fillStyle = '#e6e2da'; g.fillRect(26, H - 52, 204, 46);                                                                  // spandrel
  } else if (style === 'tiled70s') {
    g.fillStyle = base; g.fillRect(0, 0, W, H); g.strokeStyle = '#bdbcb7'; g.lineWidth = 1.2;
    for (let x = 0; x <= W; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y <= H; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.fillStyle = '#6e6e6a'; g.fillRect(40, wy0 - 6, 176, wy1 - wy0 + 12);                                                     // reveal in shade
    glassFill(g, 50, wy0 + 4, 166, wy1 - wy0 - 6, '#1f2a30');
  } else if (style === 'charcoalgrid') {
    bricks(g, W, H, base);
    g.fillStyle = '#9a9a98'; g.fillRect(26, 14, 204, H - 44);
    glassFill(g, 32, 20, 192, H - 56, '#22303a');
    g.fillStyle = '#9a9a98'; g.fillRect(126, 20, 4, H - 56);
  } else if (style === 'buffmodern') {
    bricks(g, W, H, base);
    g.fillStyle = shade(base, 0.7); g.fillRect(64, wy0 - 10, 128, wy1 - wy0 + 20);
    g.fillStyle = '#7d5030'; g.fillRect(70, wy0 - 4, 116, wy1 - wy0 + 8);
    glassFill(g, 76, wy0 + 2, 104, wy1 - wy0 - 4, '#26313a');
  } else if (style === 'tube') {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 6) { g.fillStyle = `rgba(0,0,0,${0.03 + rnd() * 0.04})`; g.fillRect(x, 0, 2, H); }
    glassFill(g, 18, 60, 150, 70, '#1d262c');
    g.fillStyle = '#b5232b'; g.fillRect(186, 40, 52, H - 52); glassFill(g, 194, 60, 36, 60, '#1d262c');                       // red doors
    for (let i = 0; i < 26; i++) { g.fillStyle = `hsla(${rnd() * 360},70%,55%,.5)`; g.fillRect(rnd() * W, 140 + rnd() * 100, 10 + rnd() * 40, 4 + rnd() * 12); } // graffiti
  } else if (['redbrick', 'stock', 'darkbrick'].includes(style)) {
    bricks(g, W, H, base);
    const warehouse = style === 'darkbrick';
    const x0 = warehouse ? 40 : 72, x1 = warehouse ? 216 : 184;
    g.fillStyle = shade(base, 0.7); g.fillRect(x0 - 8, wy0 - 14, x1 - x0 + 16, 12);        // lintel
    g.fillStyle = '#d8d2c4'; g.fillRect(x0 - 8, wy1 + 4, x1 - x0 + 16, 7);                  // sill
    sash(g, x0, wy0, x1 - x0, wy1 - wy0, warehouse ? '#1e1f21' : '#ece8de', warehouse ? 4 : 2, warehouse ? 4 : 2);
  } else if (style === 'render' || style === 'stone') {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.04})`; g.fillRect(rnd() * W, rnd() * H, 3, 3); }
    if (style === 'stone') { g.strokeStyle = shade(base, 0.85); g.lineWidth = 1.5; for (let y = 0; y < H; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } }
    g.fillStyle = shade(base, 0.9); g.fillRect(0, H - 14, W, 8);                              // string course
    g.fillStyle = shade(base, 0.86); g.fillRect(62, wy0 - 16, 132, 12);
    sash(g, 72, wy0, 112, wy1 - wy0, '#f4f1ea', 2, 2);
    g.fillStyle = shade(base, 0.95); g.fillRect(64, wy1 + 4, 128, 8);
  } else if (style === 'concrete') {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.05})`; g.fillRect(rnd() * W, rnd() * H, 2, 2); }
    glassFill(g, 0, wy0 + 10, W, wy1 - wy0 - 10, '#2b3338');
    g.fillStyle = shade(base, 0.8); for (let x = 0; x <= W; x += 64) g.fillRect(x - 3, wy0 + 10, 6, wy1 - wy0 - 10);
  } else if (style === 'modern') {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    g.fillStyle = shade(base, 1.15); g.fillRect(0, H - 34, W, 34);
    glassFill(g, 24, 18, 96, H - 60, '#26323a'); glassFill(g, 136, 18, 96, H - 60, '#26323a');
    g.fillStyle = shade(base, 0.7); g.fillRect(124, 0, 8, H); g.fillRect(0, 0, 6, H);
  } else if (style === 'glass') {
    glassFill(g, 0, 0, W, H, '#3b5562');
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, 0, W / 2, H);
    g.fillStyle = '#26343c'; g.fillRect(0, H - 40, W, 40);                                   // spandrel at slab
    g.fillStyle = '#c9d2d6'; for (let x = 0; x <= W; x += 128) g.fillRect(x - 2, 0, 4, H); g.fillRect(0, H - 42, W, 3);
  } else { // kiosk
    g.fillStyle = base; g.fillRect(0, 0, W, H); glassFill(g, 30, 40, W - 60, 120);
  }
  if (!['glass', 'modern', 'tube'].includes(style)) { // rain streaks and soot running down from the sills
    for (let k = 0; k < 7; k++) { const x = 40 + rnd() * 176, w = 3 + rnd() * 9, y0 = wy1 + 8, gr = g.createLinearGradient(0, y0, 0, y0 + 40 + rnd() * 60);
      gr.addColorStop(0, 'rgba(20,18,16,.22)'); gr.addColorStop(1, 'rgba(20,18,16,0)'); g.fillStyle = gr; g.fillRect(x, y0, w, 120); }
    for (let k = 0; k < 3; k++) { const gr = g.createLinearGradient(0, 0, 0, 80); gr.addColorStop(0, 'rgba(25,22,20,.14)'); gr.addColorStop(1, 'rgba(25,22,20,0)'); g.fillStyle = gr; g.fillRect(rnd() * W, 0, 10 + rnd() * 30, 80); }
  }
  if (style === 'glass' || style === 'concrete' || style === 'modern') { MASK.fillStyle = '#000'; MASK.fillRect(0, H - 42, W, 42); for (let x = 0; x <= W; x += style === 'concrete' ? 64 : 128) MASK.fillRect(x - 4, 0, 8, H); }
  MASK = null; return { map: tex(c), mask: tex(mc) };
}

// shop front: pilasters, fascia band, big glazing, stall riser. Tile is one bay by the ground storey (4.2 m).
export function shopTexture(style) {
  const W = 256, H = 256, c = canvas(W, H), g = c.getContext('2d');
  const mc = canvas(W, H); MASK = mc.getContext('2d'); MASK.fillStyle = '#000'; MASK.fillRect(0, 0, W, H);
  const base = WALL[style] || WALL.redbrick;
  if (['redbrick', 'stock', 'darkbrick'].includes(style)) bricks(g, W, H, base, 62); else { g.fillStyle = base; g.fillRect(0, 0, W, H); }
  const fasc = H * 0.06, fascH = H * 0.13, rise = H * 0.9;
  g.fillStyle = '#1d1f22'; g.fillRect(14, fasc, W - 28, fascH);                             // fascia
  g.fillStyle = '#2a2c2f'; g.fillRect(14, fasc + fascH, W - 28, rise - fasc - fascH);        // frame
  glassFill(g, 22, fasc + fascH + 8, W - 44, rise - fasc - fascH - 14, '#222d33');
  g.fillStyle = 'rgba(255,236,190,0.10)'; g.fillRect(22, fasc + fascH + 8, W - 44, 40);        // warm interior glow
  g.fillStyle = '#2a2c2f'; g.fillRect(W / 2 - 2, fasc + fascH, 4, rise - fasc - fascH);
  g.fillStyle = shade(base, 0.75); g.fillRect(14, rise, W - 28, H - rise);                   // stall riser
  MASK.fillStyle = '#000'; MASK.fillRect(W / 2 - 2, 0, 4, H); MASK.fillStyle = '#999'; MASK.fillRect(14, fasc, W - 28, fascH); // the fascia glows a little
  MASK = null; return { map: tex(c), mask: tex(mc) };
}

// a shipping container's side: corrugated steel, with a coloured sign band now and then
export function containerTexture(kind) {
  const W = 256, H = 128, c = canvas(W, H), g = c.getContext('2d');
  const base = ['#1b1c1e', '#1b1c1e', '#26292c', '#1b1c1e', '#2d3a33', '#1b1c1e'][kind % 6];
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 8) { g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x, 0, 3, H); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 4, 0, 2, H); }
  g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, 0, W, 6); g.fillRect(0, H - 6, W, 6); g.fillRect(0, 0, 6, H); g.fillRect(W - 6, 0, 6, H);
  if (kind % 3 !== 2) { const cols = ['#f2f2f2', '#e94e3c', '#f5c242', '#43b7a6', '#f2f2f2', '#d64c9b']; g.fillStyle = cols[kind % cols.length]; g.fillRect(24, 14, W - 48, 22); }
  if (kind % 2 === 0) { glassFill(g, 30, 46, W - 60, 70, '#2b3640'); g.fillStyle = '#111'; g.fillRect(W / 2 - 2, 46, 4, 70); }
  return tex(c);
}

export function roofTexture() {
  const c = canvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#6d6c69'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) { const v = 80 + rnd() * 60; g.fillStyle = `rgb(${v},${v},${v - 4})`; g.fillRect(rnd() * 256, rnd() * 256, 2, 2); }
  return tex(c);
}

// ---- ground -----------------------------------------------------------
export function asphaltTexture() {
  const c = canvas(512, 512), g = c.getContext('2d');
  g.fillStyle = '#3d3e40'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) { const v = 45 + rnd() * 40; g.fillStyle = `rgb(${v},${v},${v + 2})`; g.fillRect(rnd() * 512, rnd() * 512, 1.6, 1.6); }
  for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(20,20,22,${0.08 + rnd() * 0.1})`; g.beginPath(); g.ellipse(rnd() * 512, rnd() * 512, 20 + rnd() * 60, 10 + rnd() * 30, rnd() * 3, 0, 7); g.fill(); }
  return tex(c);
}
export function paveTexture() {   // 600 mm slabs, 8 x 8 in a 4.8 m tile
  const c = canvas(512, 512), g = c.getContext('2d'), s = 64;
  g.fillStyle = '#6f6c67'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const v = 132 + rnd() * 22; g.fillStyle = `rgb(${v},${v - 3},${v - 8})`; g.fillRect(x * s + 1.5, y * s + 1.5, s - 3, s - 3);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.07})`; g.fillRect(x * s + rnd() * s, y * s + rnd() * s, 2, 2); }
    if (rnd() < 0.08) { g.fillStyle = 'rgba(40,40,40,0.12)'; g.beginPath(); g.arc(x * s + rnd() * s, y * s + rnd() * s, 3 + rnd() * 5, 0, 7); g.fill(); } // chewing gum
  }
  return tex(c);
}
export function settsTexture() {   // granite setts for yards and squares
  const c = canvas(512, 512), g = c.getContext('2d');
  g.fillStyle = '#5c5751'; g.fillRect(0, 0, 512, 512);
  for (let y = 0, r = 0; y < 512; y += 21, r++) for (let x = -(r % 2) * 16; x < 512; x += 32) {
    const v = 110 + rnd() * 50; g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.fillRect(x + 1.5, y + 1.5, 29, 18);
  }
  return tex(c);
}
export function grassTexture() {
  const c = canvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#4e7a35'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `hsl(${85 + rnd() * 30},${35 + rnd() * 25}%,${22 + rnd() * 22}%)`; g.fillRect(rnd() * 256, rnd() * 256, 1.5, 3); }
  return tex(c);
}
export function turfTexture() {
  const c = canvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#2f7d4a'; g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 64) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x, 0, 32, 256); }
  return tex(c);
}
export function kerbTexture() {
  const c = canvas(128, 32), g = c.getContext('2d');
  g.fillStyle = '#a8a59f'; g.fillRect(0, 0, 128, 32);
  for (let x = 0; x < 128; x += 32) { g.fillStyle = '#7d7a75'; g.fillRect(x, 0, 1.5, 32); }
  return tex(c);
}
export function brickTexture(base = '#7d4230') { const c = canvas(256, 256); bricks(c.getContext('2d'), 256, 256, base, 120); return tex(c); }
export function railingTexture() {
  const c = canvas(64, 64), g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64); g.fillStyle = '#16181a';
  for (let x = 4; x < 64; x += 16) g.fillRect(x, 0, 3, 64);
  g.fillRect(0, 4, 64, 3); g.fillRect(0, 56, 64, 3);
  const t = tex(c); return t;
}
export function hoardingTexture() {
  const c = canvas(256, 128), g = c.getContext('2d');
  g.fillStyle = '#1f3b2e'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = 'rgba(255,255,255,0.06)'; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 2, 128);
  return tex(c);
}

// ---- text atlas (street signs and shop fascias) ----------------------
const FASCIA = [['#1d3b33', '#f1e9d2'], ['#121212', '#ffffff'], ['#8b1e24', '#f7efe2'], ['#efe7d6', '#1b1b1b'],
  ['#24364f', '#f2e4c4'], ['#f2c230', '#141414'], ['#3c3c3c', '#e8c77a'], ['#ffffff', '#b2122b']];
const FONTS = ['600 46px Georgia, serif', '700 44px "Helvetica Neue", Arial, sans-serif', 'italic 600 46px Georgia, serif',
  '800 42px "Arial Narrow", Arial, sans-serif', '600 44px "Gill Sans", "Trebuchet MS", sans-serif'];
export function textAtlas(entries) {
  // shelf-pack each label into a 2048-wide atlas, slot height 64 px, slot width from the panel's aspect ratio
  const touch = matchMedia('(pointer: coarse)').matches;
  const W = touch ? 1024 : 2048, SH = touch ? 40 : 64; let x = 0, y = 0;
  const slots = entries.map((e) => {
    const sw = Math.min(W, Math.max(96, Math.round(SH * e.aspect)));
    if (x + sw > W) { x = 0; y += SH; }
    const s = { x, y, w: sw, h: SH }; x += sw; return s;
  });
  const H = 2 ** Math.ceil(Math.log2(y + SH));
  const c = canvas(W, H), g = c.getContext('2d');
  entries.forEach((e, i) => {
    const s = slots[i];
    if (e.kind === 'street') {
      g.fillStyle = '#ffffff'; g.fillRect(s.x, s.y, s.w, s.h);
      g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(s.x + 4, s.y + 4, s.w - 8, s.h - 8);
      g.fillStyle = '#111'; g.font = `700 ${Math.round(SH * 0.53)}px "Helvetica Neue", Arial, sans-serif`;
    } else {
      const [bg, fg] = FASCIA[e.h % FASCIA.length];
      g.fillStyle = bg; g.fillRect(s.x, s.y, s.w, s.h); g.fillStyle = fg; g.font = FONTS[e.h % FONTS.length].replace(/\d+px/, Math.round(SH * 0.7) + 'px');
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const m = g.measureText(e.text).width, maxW = s.w - 24;
    g.save(); g.translate(s.x + s.w / 2, s.y + s.h / 2 + 1);
    if (m > maxW) g.scale(maxW / m, 1);
    g.fillText(e.text, 0, 0); g.restore();
    e.uv = [s.x / W, 1 - (s.y + s.h) / H, (s.x + s.w) / W, 1 - s.y / H];
  });
  const t = tex(c, false); t.anisotropy = 8; return t;
}

export function textBillboard(text) {
  const c = canvas(512, 128), g = c.getContext('2d');
  g.fillStyle = 'rgba(20,20,24,0.82)'; g.fillRect(8, 8, 496, 112);
  g.fillStyle = '#ffd34d'; g.font = '700 54px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 66); return tex(c, false);
}

// ---- the lived-in layer -------------------------------------------------
// ground decals, 8 cells of 128 in a 512x256 atlas: manhole, cover, patch, oil, drain, stain, gum, leaves
export const GROUND_DECALS = { manhole: [0, 0.8, 0.8], cover: [1, 0.75, 0.75], patch: [2, 2.6, 1.7], oil: [3, 1.3, 1.1], drain: [4, 0.65, 0.4], stain: [5, 1.4, 1.2], gum: [6, 1.6, 1.6], leaves: [7, 1.7, 1.7] };
export function groundDecalAtlas() {
  const S = 128, c = canvas(S * 4, S * 2), g = c.getContext('2d');
  const cell = (i, fn) => { g.save(); g.translate((i % 4) * S, Math.floor(i / 4) * S); fn(); g.restore(); };
  cell(0, () => { g.fillStyle = '#2a2826'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.strokeStyle = '#4a4642'; g.lineWidth = 5; g.stroke();
    g.strokeStyle = '#3a3734'; g.lineWidth = 3; for (let r = 14; r < 56; r += 12) { g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); } for (let a = 0; a < 6.28; a += 0.52) { g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54); g.stroke(); } });
  cell(1, () => { g.fillStyle = '#4b4945'; g.fillRect(8, 8, 112, 112); g.strokeStyle = '#2e2c2a'; g.lineWidth = 4; g.strokeRect(10, 10, 108, 108);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; for (let x = 18; x < 112; x += 9) { g.beginPath(); g.moveTo(x, 16); g.lineTo(x, 112); g.stroke(); } });
  cell(2, () => { g.fillStyle = 'rgba(28,28,30,.75)'; g.beginPath(); g.moveTo(6, 14); g.lineTo(118, 8); g.lineTo(122, 112); g.lineTo(12, 120); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(15,15,15,.6)'; g.lineWidth = 3; g.stroke(); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.06})`; g.fillRect(8 + rnd() * 112, 10 + rnd() * 108, 2, 2); } });
  cell(3, () => { for (let k = 0; k < 6; k++) { const r = g.createRadialGradient(64 + (rnd() - 0.5) * 40, 64 + (rnd() - 0.5) * 30, 2, 64, 64, 30 + rnd() * 26); r.addColorStop(0, 'rgba(8,8,10,.55)'); r.addColorStop(1, 'rgba(8,8,10,0)'); g.fillStyle = r; g.fillRect(0, 0, S, S); } });
  cell(4, () => { g.fillStyle = '#1d1c1b'; g.fillRect(10, 34, 108, 60); g.fillStyle = '#4a4744'; for (let x = 16; x < 114; x += 10) g.fillRect(x, 38, 5, 52); g.strokeStyle = '#555'; g.lineWidth = 3; g.strokeRect(10, 34, 108, 60); });
  cell(5, () => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 60); r.addColorStop(0, 'rgba(70,60,45,.32)'); r.addColorStop(1, 'rgba(70,60,45,0)'); g.fillStyle = r; g.beginPath(); g.ellipse(64, 64, 60, 44, 0.4, 0, 7); g.fill(); });
  cell(6, () => { for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${40 + rnd() * 30},${40 + rnd() * 30},${40 + rnd() * 30},.55)`; g.beginPath(); g.arc(8 + rnd() * 112, 8 + rnd() * 112, 1.5 + rnd() * 2.5, 0, 7); g.fill(); } });
  cell(7, () => { for (let i = 0; i < 26; i++) { g.fillStyle = `hsla(${22 + rnd() * 25},${45 + rnd() * 30}%,${22 + rnd() * 18}%,.9)`; g.save(); g.translate(10 + rnd() * 108, 10 + rnd() * 108); g.rotate(rnd() * 6); g.beginPath(); g.ellipse(0, 0, 7, 3.5, 0, 0, 7); g.fill(); g.restore(); } });
  const t = tex(c, false); return t;
}

// wall art: graffiti pieces, tags, throw-ups and fly-posters, 8 x 4 cells of 256 (all invented, nothing copied)
export function wallArtAtlas() {
  const S = 256, c = canvas(S * 8, S * 4), g = c.getContext('2d');
  const pal = [['#e8423f', '#f6c23e'], ['#3fa9f5', '#7ce0c3'], ['#b24bd6', '#f58ad0'], ['#5bd65b', '#e8f25c'], ['#ff8a2a', '#ffd23f'], ['#2fd1d6', '#ffffff'], ['#e04494', '#3d3dd6'], ['#f2f2f2', '#9aa0a6']];
  function blobLetter(x, y, w, h, fill) {
    g.beginPath(); const n = 7;
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, rx = w / 2 * (0.75 + rnd() * 0.35), ry = h / 2 * (0.75 + rnd() * 0.35); const px = x + Math.cos(a) * rx, py = y + Math.sin(a) * ry; i ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.closePath(); g.fillStyle = fill; g.fill(); g.lineWidth = 7; g.strokeStyle = '#141414'; g.stroke();
  }
  for (let i = 0; i < 32; i++) {
    g.save(); g.translate((i % 8) * S, Math.floor(i / 8) * S);
    const kind = i % 4, [a, b] = pal[i % pal.length];
    if (kind === 0 || kind === 2) { // a piece / throw-up: chunky blob letters with a gradient, outline, highlights and drips
      const n = kind === 0 ? 4 + Math.floor(rnd() * 2) : 3, w = 200 / n;
      const gr = g.createLinearGradient(0, 70, 0, 190); gr.addColorStop(0, kind === 2 ? '#e8e8e8' : a); gr.addColorStop(1, kind === 2 ? '#a9adb2' : b);
      if (kind === 0) { g.fillStyle = 'rgba(20,20,20,.9)'; g.beginPath(); g.ellipse(128, 130, 118, 62, 0, 0, 7); g.fill(); }
      for (let k = 0; k < n; k++) blobLetter(36 + k * w + (rnd() - 0.5) * 8, 128 + (rnd() - 0.5) * 22, w * 1.15, 84 + rnd() * 30, gr);
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 4; for (let k = 0; k < n; k++) { g.beginPath(); g.arc(30 + k * w, 108, 8, 3.6, 5.2); g.stroke(); }
      g.fillStyle = kind === 2 ? '#a9adb2' : b; for (let k = 0; k < 4; k++) { const x = 40 + rnd() * 170; g.fillRect(x, 170, 4, 20 + rnd() * 50); }
    } else if (kind === 1) { // tags: fast scribbled signatures
      for (let t = 0; t < 2 + Math.floor(rnd() * 2); t++) {
        g.strokeStyle = ['#111', '#f2f2f2', a, '#c0c4c8'][Math.floor(rnd() * 4)]; g.lineWidth = 4 + rnd() * 4; g.lineCap = 'round';
        g.beginPath(); let x = 20 + rnd() * 30, y = 60 + t * 60 + rnd() * 20; g.moveTo(x, y);
        for (let k = 0; k < 9; k++) { const nx = x + 18 + rnd() * 10; g.bezierCurveTo(x + rnd() * 30, y - 40 - rnd() * 20, nx - rnd() * 30, y + 30, nx, y + (rnd() - 0.5) * 16); x = nx; }
        g.stroke();
      }
    } else { // fly-posters: overlapping sheets with blocks of colour and lines of 'type', a bit torn
      for (let k = 0; k < 6; k++) {
        const x = 12 + (k % 3) * 78 + (rnd() - 0.5) * 10, y = 30 + Math.floor(k / 3) * 100 + (rnd() - 0.5) * 10, w = 74, h = 96;
        g.fillStyle = ['#f3efe6', '#ffd23f', '#1d1d1f', '#e8423f', '#f3efe6', '#3fa9f5'][(k + i) % 6]; g.fillRect(x, y, w, h);
        g.fillStyle = ['#1d1d1f', '#e8423f', '#f3efe6', '#ffffff', '#3d3dd6', '#1d1d1f'][(k + i) % 6];
        g.fillRect(x + 8, y + 10, w - 16, 26 + rnd() * 10); for (let l = 0; l < 4; l++) g.fillRect(x + 8, y + 50 + l * 10, (w - 16) * (0.5 + rnd() * 0.5), 5);
        g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(x + w - 14 - rnd() * 8, y + h - 18, 18, 18);
      }
    }
    // weathering
    for (let k = 0; k < 120; k++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.18})`; g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 4, 2 + rnd() * 4); }
    g.restore();
  }
  return tex(c, false);
}
export function gradientTexture() { // black, fading out: for the shadow where a wall meets the pavement
  const c = canvas(4, 64), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.35, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  const t = tex(c, false); return t;
}
