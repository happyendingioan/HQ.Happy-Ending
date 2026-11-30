/*
  The security room: you're sat at the desk on the night shift, a bank of six CRT monitors in front of you, each one a
  CCTV feed (a video loop, or a made-up feed until there is one) with scanlines, noise, a rolling bar, the time and a REC
  light. Move the mouse (or drag) to look around; click a screen to lean in, click again or press Esc to sit back.
  The desk's buttons do things. Drawn small and blown up, 15-bit colour and wobbly vertices, like a 32-bit console.
  Settings and the list of cameras: window.CCTV, in index.html.
*/
import * as THREE from 'three';

const CFG = Object.assign({ feeds: [], look: 'green', fps: 12, lines: 240 }, window.CCTV || {});
const LOOKS = { green: 0, mono: 1, colour: 2 };
const box = document.getElementById('cctv'), canvas = box.querySelector('canvas');
const touch = matchMedia('(pointer: coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = Math.random;

/* ---------- renderer, with the 32-bit console look ---------- */
const LINES = +CFG.lines || 240;
THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace('gl_Position = projectionMatrix * mvPosition;',
  `gl_Position = projectionMatrix * mvPosition;
   if(gl_Position.w > 0.0){ vec2 snapGrid = vec2(${(LINES / 2 * 1.6).toFixed(1)}, ${(LINES / 2).toFixed(1)}); gl_Position.xy = floor(gl_Position.xy / gl_Position.w * snapGrid + .5) / snapGrid * gl_Position.w; }`);
let renderer;
try{ renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
catch(e){ document.getElementById('err').style.display = 'grid'; throw e; }
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#050807');
scene.fog = new THREE.Fog('#050807', 3.5, 7);
const camera = new THREE.PerspectiveCamera(62, 1, .03, 20);

/* ---------- textures, painted ---------- */
function paint(w, h, draw, rx = 1, ry = 1){
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t;
}
const grime = (c, w, h, n, a, col = '0,0,0') => { for(let i = 0; i < n; i++){ c.fillStyle = `rgba(${col},${rnd() * a})`; const s = 1 + rnd() * 3; c.fillRect(rnd() * w, rnd() * h, s, s); } };
const stains = (c, w, h, n, a) => { for(let i = 0; i < n; i++){ const x = rnd() * w, y = rnd() * h, r = 6 + rnd() * 22, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(10,14,8,${a})`); g.addColorStop(1, 'rgba(10,14,8,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } };
const T = {
  tiles: paint(128, 128, (c, w, h) => { // dark green glazed tiles, grubby grout
    for(let i = 0; i < 4; i++) for(let j = 0; j < 4; j++){ const v = 26 + rnd() * 10; c.fillStyle = `rgb(${v * .45},${v + 14},${v * .8})`; c.fillRect(i * 32, j * 32, 32, 32); c.fillStyle = 'rgba(160,220,190,.07)'; c.fillRect(i * 32 + 3, j * 32 + 3, 10, 3); }
    c.fillStyle = '#0b1210'; for(let i = 0; i <= 4; i++){ c.fillRect(i * 32 - 1, 0, 2, h); c.fillRect(0, i * 32 - 1, w, 2); }
    grime(c, w, h, 400, .25); stains(c, w, h, 3, .35);
  }, 6, 2),
  plaster: paint(128, 128, (c, w, h) => { c.fillStyle = '#4a5a52'; c.fillRect(0, 0, w, h); grime(c, w, h, 900, .18); stains(c, w, h, 6, .3); grime(c, w, h, 200, .08, '200,230,210'); }, 3, 1),
  floor: paint(128, 128, (c, w, h) => { // concrete slabs
    for(let i = 0; i < 2; i++) for(let j = 0; j < 2; j++){ const v = 52 + rnd() * 12; c.fillStyle = `rgb(${v},${v + 6},${v + 2})`; c.fillRect(i * 64, j * 64, 64, 64); }
    c.fillStyle = '#1a201d'; for(let i = 0; i <= 2; i++){ c.fillRect(i * 64 - 1, 0, 2, h); c.fillRect(0, i * 64 - 1, w, 2); }
    grime(c, w, h, 1400, .2); stains(c, w, h, 9, .4);
  }, 4, 4),
  ceiling: paint(64, 64, (c, w, h) => { c.fillStyle = '#5b6560'; c.fillRect(0, 0, w, h); grime(c, w, h, 300, .2); c.fillStyle = '#2c3430'; c.fillRect(0, 0, w, 2); c.fillRect(0, 0, 2, h); }, 6, 5),
  metal: paint(128, 128, (c, w, h) => { c.fillStyle = '#2c3136'; c.fillRect(0, 0, w, h); grime(c, w, h, 900, .3); grime(c, w, h, 260, .25, '190,200,205'); for(let i = 0; i < 14; i++){ c.strokeStyle = `rgba(200,210,215,${rnd() * .18})`; c.beginPath(); const x = rnd() * w, y = rnd() * h; c.moveTo(x, y); c.lineTo(x + (rnd() - .5) * 30, y + (rnd() - .5) * 8); c.stroke(); } }, 1, 1),
  dark: paint(64, 64, (c, w, h) => { c.fillStyle = '#191c1c'; c.fillRect(0, 0, w, h); grime(c, w, h, 300, .3); grime(c, w, h, 80, .15, '160,170,170'); }, 1, 1),
};
const L = (o) => new THREE.MeshLambertMaterial(o);
const M = {
  tiles: L({ map: T.tiles }), plaster: L({ map: T.plaster }), floor: L({ map: T.floor }), ceiling: L({ map: T.ceiling }),
  metal: L({ map: T.metal }), dark: L({ map: T.dark }), black: L({ color: '#101214' }), chair: L({ color: '#151a28' }),
  steel: L({ color: '#8a9298' }), beige: L({ color: '#b9b29a' }), paper: L({ color: '#d8d4c4' }),
};
const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

/* ---------- the room: small, tiled to shoulder height, one strip light, a window with the blinds down ---------- */
const R = { x0: -1.9, x1: 1.9, z0: -1.25, z1: 1.7, h: 2.6, tileH: 1.35 };
{
  const w = R.x1 - R.x0, d = R.z1 - R.z0;
  add(new THREE.PlaneGeometry(w, d), M.floor, 0, 0, (R.z0 + R.z1) / 2, -Math.PI / 2);
  add(new THREE.PlaneGeometry(w, d), M.ceiling, 0, R.h, (R.z0 + R.z1) / 2, Math.PI / 2);
  const wall = (len, x, z, ry) => {
    add(new THREE.PlaneGeometry(len, R.tileH), M.tiles, x, R.tileH / 2, z, 0, ry);
    add(new THREE.PlaneGeometry(len, R.h - R.tileH), M.plaster, x, R.tileH + (R.h - R.tileH) / 2, z, 0, ry);
    const lip = add(B(len, .04, .03), L({ color: '#16241e' }), x, R.tileH, z, 0, ry); lip.translateZ(.015);
  };
  wall(w, 0, R.z0, 0); wall(w, 0, R.z1, Math.PI); wall(d, R.x0, (R.z0 + R.z1) / 2, Math.PI / 2); wall(d, R.x1, (R.z0 + R.z1) / 2, -Math.PI / 2);
  // the strip light
  add(B(1.3, .06, .16), M.steel, 0, R.h - .03, .35);
  var tube = add(B(1.2, .02, .1), new THREE.MeshBasicMaterial({ color: '#d8f0e6' }), 0, R.h - .065, .35);
  // a high window on the right, blinds down, a bit of night coming through the slats
  const win = new THREE.Group(); win.position.set(R.x1 - .01, 1.95, -.35); win.rotation.y = -Math.PI / 2; scene.add(win);
  add(B(1.0, .7, .02), new THREE.MeshBasicMaterial({ color: '#2d4a5a' }), 0, 0, -.005, 0, 0, 0, win);
  for(let i = 0; i < 12; i++) add(B(1.0, .04, .01), L({ color: '#aab3b0' }), 0, -.32 + i * .058, .02, -.5, 0, 0, win);
  add(B(1.08, .05, .06), M.beige, 0, .37, .02, 0, 0, 0, win); add(B(1.08, .05, .08), M.beige, 0, -.37, .03, 0, 0, 0, win);
  // the door behind you, with a little wired-glass window
  const door = new THREE.Group(); door.position.set(.6, 0, R.z1 - .01); door.rotation.y = Math.PI; scene.add(door);
  add(B(.9, 2.05, .04), L({ color: '#3a4a44' }), 0, 1.025, 0, 0, 0, 0, door);
  add(B(.3, .4, .01), new THREE.MeshBasicMaterial({ color: '#1c2a26' }), 0, 1.55, .025, 0, 0, 0, door);
  add(B(.05, .12, .05), M.steel, -.36, 1.0, .045, 0, 0, 0, door);
  // a clock, a notice board, a fire extinguisher, a filing cabinet and a bin
  var clock = new THREE.Group(); clock.position.set(-.9, 2.0, R.z0 + .02); scene.add(clock);
  add(new THREE.CylinderGeometry(.16, .16, .03, 20), L({ color: '#d9d6c8' }), 0, 0, 0, Math.PI / 2, 0, 0, clock);
  add(new THREE.TorusGeometry(.16, .015, 4, 20), M.black, 0, 0, .015, 0, 0, 0, clock);
  var hands = [.11, .08].map(l => { const p = new THREE.Group(); p.position.z = .02; clock.add(p); add(B(.012, l, .005), M.black, 0, l / 2, 0, 0, 0, 0, p); return p; });
  const board = paint(128, 96, (c, w, h) => { c.fillStyle = '#7a5a3a'; c.fillRect(0, 0, w, h); grime(c, w, h, 300, .3); const notes = ['#e8e4d0', '#f2e27a', '#e8e4d0', '#9fd0f0', '#f2a0a0']; notes.forEach((n, i) => { c.save(); c.translate(14 + (i % 3) * 38, 12 + Math.floor(i / 3) * 44); c.rotate((rnd() - .5) * .2); c.fillStyle = n; c.fillRect(0, 0, 30, 34); c.fillStyle = 'rgba(0,0,0,.45)'; for(let l = 0; l < 5; l++) c.fillRect(4, 6 + l * 5, 18 + rnd() * 6, 1); c.fillStyle = '#c22'; c.fillRect(13, 1, 4, 4); c.restore(); }); }, 1, 1);
  add(new THREE.PlaneGeometry(.9, .65), L({ map: board }), R.x0 + .01, 1.75, .2, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(.07, .07, .42, 10), L({ color: '#b3121b' }), R.x0 + .12, .3, -.9);
  add(new THREE.CylinderGeometry(.02, .02, .08, 6), M.black, R.x0 + .12, .55, -.9);
  add(B(.48, 1.3, .6), L({ color: '#4d5650' }), R.x1 - .3, .65, .95);
  for(let i = 0; i < 4; i++){ add(B(.42, .28, .01), L({ color: '#58625b' }), R.x1 - .3, .2 + i * .31, .64); add(B(.12, .02, .02), M.steel, R.x1 - .3, .3 + i * .31, .63); }
  add(new THREE.CylinderGeometry(.13, .11, .32, 10, 1, true), L({ color: '#2a2f2c', side: THREE.DoubleSide }), -1.15, .16, .55);
  var lights = { tube };
}
// a spare chair, pushed back to the left like someone's just got up
function officeChair(x, z, ry){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  add(B(.48, .08, .46), M.chair, 0, .48, 0, 0, 0, 0, g);
  add(B(.46, .55, .07), M.chair, 0, .82, .22, -.08, 0, 0, g);
  for(const s of [-1, 1]){ add(B(.04, .2, .04), M.black, s * .25, .6, -.02, 0, 0, 0, g); add(B(.05, .03, .26), M.black, s * .25, .7, -.04, 0, 0, 0, g); }
  add(new THREE.CylinderGeometry(.025, .025, .4, 6), M.black, 0, .26, 0, 0, 0, 0, g);
  for(let i = 0; i < 5; i++){ const a = i / 5 * Math.PI * 2; add(B(.3, .03, .04), M.black, Math.sin(a) * .15, .06, Math.cos(a) * .15, 0, a + Math.PI / 2, 0, g); add(new THREE.SphereGeometry(.025, 5, 4), M.black, Math.sin(a) * .29, .025, Math.cos(a) * .29, 0, 0, 0, g); }
  return g;
}
officeChair(-1.0, .45, .7);

/* ---------- the console: a long desk, a sloping panel of buttons, a cabinet of monitors above ---------- */
const desk = new THREE.Group(); scene.add(desk);
add(B(2.4, .05, .62), M.metal, 0, .74, -.08, 0, 0, 0, desk);                                  // the desk top
add(B(2.4, .7, .05), M.metal, 0, .37, -.36, 0, 0, 0, desk);                                    // the modesty panel
for(const s of [-1, 1]) add(B(.05, .74, .62), M.metal, s * 1.18, .37, -.08, 0, 0, 0, desk);   // the ends
const PANEL = { z0: -.2, z1: -.48, y0: .765, y1: .93 };                                        // the sloping control panel
const slope = Math.atan2(PANEL.y1 - PANEL.y0, PANEL.z0 - PANEL.z1), panelLen = Math.hypot(PANEL.y1 - PANEL.y0, PANEL.z0 - PANEL.z1);
const panel = new THREE.Group(); panel.position.set(0, (PANEL.y0 + PANEL.y1) / 2, (PANEL.z0 + PANEL.z1) / 2); panel.rotation.x = slope; scene.add(panel);
add(B(2.3, .04, panelLen), M.metal, 0, -.02, 0, 0, 0, 0, panel);
add(B(2.3, PANEL.y1 - .74, .05), M.metal, 0, (PANEL.y1 + .74) / 2, PANEL.z1 - .02);
// the red ticker across the middle of the panel
const tickCv = document.createElement('canvas'); tickCv.width = 256; tickCv.height = 16; const tickX = tickCv.getContext('2d');
const tickTex = new THREE.CanvasTexture(tickCv); tickTex.magFilter = THREE.NearestFilter; tickTex.colorSpace = THREE.SRGBColorSpace;
add(new THREE.PlaneGeometry(.62, .045), new THREE.MeshBasicMaterial({ map: tickTex }), -.05, .001, .02, -Math.PI / 2, 0, 0, panel);
let tickMsg = 'ALL QUIET  ·  NIGHT SHIFT  ·  NOTHING TO REPORT  ·  ';
function drawTicker(t){
  tickX.fillStyle = '#1a0605'; tickX.fillRect(0, 0, 256, 16); tickX.font = 'bold 13px monospace'; tickX.fillStyle = '#ff3a2a';
  const w = tickX.measureText(tickMsg).width, x = -((t * 40) % w); tickX.fillText(tickMsg, x, 12); tickX.fillText(tickMsg, x + w, 12); tickTex.needsUpdate = true;
}
// rows of buttons, switches and lamps; some of them blink
const buttons = [], blinkers = [];
const BCOL = ['#d8262a', '#f2c230', '#3fae4a', '#2f6fd8', '#e8e4d8', '#e07a20'];
for(const [row, z] of [[0, -.1], [1, .1]]) for(let i = 0; i < 30; i++){
  const x = -1.05 + i * .072 + (row ? .03 : 0); if(Math.abs(x + .05) < .34 && row === 1) continue; // (room for the ticker)
  if(rnd() < .22) continue;
  const col = BCOL[Math.floor(rnd() * BCOL.length)], lamp = rnd() < .45;
  const mat = new THREE.MeshBasicMaterial({ color: col }); mat.userData.base = new THREE.Color(col);
  const b = add(lamp ? new THREE.CylinderGeometry(.011, .011, .012, 6) : B(.03, .016, .022), mat, x, .006, z + (rnd() - .5) * .02, 0, 0, 0, panel);
  if(lamp) blinkers.push({ m: b, rate: .5 + rnd() * 3, ph: rnd() * 6, on: rnd() < .6 });
  else buttons.push(b);
}
// the big red button, and the MODE switch
const bigRed = new THREE.Group(); bigRed.position.set(.85, 0, .0); panel.add(bigRed);
add(new THREE.CylinderGeometry(.04, .045, .02, 12), L({ color: '#e2c23a' }), 0, .01, 0, 0, 0, 0, bigRed);
const redCap = add(new THREE.CylinderGeometry(.03, .032, .03, 12), new THREE.MeshBasicMaterial({ color: '#d0121a' }), 0, .035, 0, 0, 0, 0, bigRed);
const modeSw = new THREE.Group(); modeSw.position.set(-.85, .005, .02); panel.add(modeSw);
add(B(.06, .012, .08), M.steel, 0, 0, 0, 0, 0, 0, modeSw);
const lever = add(new THREE.CylinderGeometry(.006, .008, .06, 6), M.steel, 0, .03, 0, .5, 0, 0, modeSw);
// things on the desk: a keyboard, a camera joystick, a phone, a mug, a clipboard and a lamp
const kb = paint(128, 48, (c, w, h) => { c.fillStyle = '#c9c3ad'; c.fillRect(0, 0, w, h); c.fillStyle = '#e4dfcc'; for(let r = 0; r < 4; r++) for(let k = 0; k < 14; k++) c.fillRect(4 + k * 8.6 + (r % 2) * 3, 5 + r * 10, 7, 8); c.fillRect(30, 44, 60, 3); grime(c, w, h, 120, .15); });
add(B(.46, .025, .16), [M.beige, M.beige, L({ map: kb }), M.beige, M.beige, M.beige], -.1, .775, .03, .06);
const stick = new THREE.Group(); stick.position.set(.38, .765, .02); scene.add(stick);
add(B(.14, .03, .12), M.black, 0, .015, 0, 0, 0, 0, stick); add(new THREE.CylinderGeometry(.008, .012, .1, 6), M.steel, 0, .07, 0, 0, 0, 0, stick); add(new THREE.SphereGeometry(.022, 8, 6), new THREE.MeshBasicMaterial({ color: '#b3121b' }), 0, .125, 0, 0, 0, 0, stick);
const phone = new THREE.Group(); phone.position.set(-.72, .765, -.02); phone.rotation.y = .3; scene.add(phone);
add(B(.2, .06, .18), L({ color: '#2a2a28' }), 0, .03, 0, 0, 0, 0, phone); add(new THREE.CapsuleGeometry(.022, .16, 3, 6), L({ color: '#2a2a28' }), 0, .085, -.03, 0, 0, Math.PI / 2, phone);
const phoneLamp = add(B(.02, .01, .02), new THREE.MeshBasicMaterial({ color: '#331010' }), .07, .061, .06, 0, 0, 0, phone);
const mug = new THREE.Group(); mug.position.set(.62, .765, .12); scene.add(mug);
add(new THREE.CylinderGeometry(.04, .036, .1, 10), L({ color: '#e8e2d0' }), 0, .05, 0, 0, 0, 0, mug); add(new THREE.TorusGeometry(.025, .008, 4, 8), L({ color: '#e8e2d0' }), .045, .05, 0, 0, 0, 0, mug); add(new THREE.CircleGeometry(.034, 10), L({ color: '#2a1608' }), 0, .095, 0, -Math.PI / 2, 0, 0, mug);
const clip = paint(64, 80, (c, w, h) => { c.fillStyle = '#d8d4c4'; c.fillRect(0, 0, w, h); c.fillStyle = '#333'; c.font = 'bold 8px monospace'; c.fillText('INCIDENT LOG', 6, 16); c.fillStyle = 'rgba(0,0,0,.4)'; for(let l = 0; l < 10; l++) c.fillRect(6, 24 + l * 5, 20 + rnd() * 30, 1); c.fillStyle = '#245'; c.font = '8px cursive'; c.fillText('all quiet', 8, 76); });
add(B(.22, .01, .3), [M.paper, M.paper, L({ map: clip }), M.paper, M.paper, M.paper], -.45, .77, .1, 0, -.25, 0);
add(B(.08, .02, .03), M.steel, -.45 + Math.sin(-.25) * -.14, .78, .1 - .14 * Math.cos(-.25), 0, -.25, 0);
const lamp = new THREE.Group(); lamp.position.set(-1.0, .765, -.12); lamp.rotation.y = .5; scene.add(lamp);
add(new THREE.CylinderGeometry(.07, .08, .02, 10), L({ color: '#1f4a34' }), 0, .01, 0, 0, 0, 0, lamp); add(new THREE.CylinderGeometry(.008, .008, .34, 6), M.steel, 0, .17, 0, 0, 0, .25, lamp);
add(new THREE.ConeGeometry(.08, .1, 10, 1, true), L({ color: '#1f4a34', side: THREE.DoubleSide }), -.06, .34, 0, 0, 0, .9, lamp);
const deskLight = new THREE.PointLight('#ffc98a', 1.1, 1.6, 1.6); deskLight.position.set(-.85, 1.0, -.08); scene.add(deskLight);

/* ---------- the monitors: two rows of three CRTs in a steel cabinet, the side ones turned towards you ---------- */
const SCR = { w: .40, h: .30 };
const COLS = [{ x: -.6, ry: .38, z: -.48 }, { x: 0, ry: 0, z: -.62 }, { x: .6, ry: -.38, z: -.48 }];
const ROWS = [{ y: 1.55, rx: -.16 }, { y: 1.13, rx: -.02 }];
const screens = [];
const crtGeo = (() => { const g = new THREE.PlaneGeometry(SCR.w, SCR.h, 12, 9), p = g.attributes.position; for(let i = 0; i < p.count; i++){ const x = p.getX(i) / (SCR.w / 2), y = p.getY(i) / (SCR.h / 2); p.setZ(i, .02 * (1 - (x * x + y * y) / 2)); } g.computeVertexNormals(); return g; })();
COLS.forEach((col, ci) => {
  const cab = new THREE.Group(); cab.position.set(col.x, 0, col.z); cab.rotation.y = col.ry; scene.add(cab);
  add(B(.6, 1.06, .5), M.metal, 0, .93 + .53, -.2, 0, 0, 0, cab);                                    // the cabinet
  add(B(.6, .04, .52), M.dark, 0, 2.0, -.2, 0, 0, 0, cab);
  ROWS.forEach((row, ri) => {
    const mon = new THREE.Group(); mon.position.set(0, row.y, .07); mon.rotation.x = row.rx; cab.add(mon);
    add(B(.5, .4, .06), M.black, 0, 0, -.01, 0, 0, 0, mon);                                             // the bezel
    add(B(.42, .32, .3), M.dark, 0, 0, -.18, 0, 0, 0, mon);                                             // the tube's back, into the cabinet
    add(B(.04, .015, .005), new THREE.MeshBasicMaterial({ color: '#2aff5a' }), .2, -.18, .021, 0, 0, 0, mon); // power light
    const i = ri * 3 + ci, feed = makeFeed(CFG.feeds[i] || {}, i);
    const mat = screenMaterial(feed, i);
    const m = add(crtGeo, mat, 0, 0, .021, 0, 0, 0, mon); m.userData.screen = i;
    screens.push({ mesh: m, mon, feed, mat, hover: 0 });
  });
});
// they light the room: a green glow off the glass
const glow = new THREE.PointLight('#7dffb0', 2.2, 3.2, 1.4); glow.position.set(0, 1.35, -.15); scene.add(glow);
const fill = new THREE.HemisphereLight('#3b5a4c', '#0a0d0c', .55); scene.add(fill);
const strip = new THREE.PointLight('#d8f0e6', .9, 5, 1.2); strip.position.set(0, R.h - .2, .35); scene.add(strip);
scene.add(new THREE.AmbientLight('#20302a', .5));

/* ---------- the feeds ---------- */
// each one is a 320x240 picture updated a dozen times a second: from the video if there is one, otherwise made up
function makeFeed(f, i){
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 240; const x = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter;
  const ov = document.createElement('canvas'); ov.width = 320; ov.height = 240; const ox = ov.getContext('2d');
  const ovTex = new THREE.CanvasTexture(ov); ovTex.minFilter = THREE.LinearFilter;
  const feed = { cv, x, tex, ov, ox, ovTex, cam: f.cam || 'CAM ' + String(i + 1).padStart(2, '0'), name: f.name || '', video: null, fake: fakeScene(f.scene || ['desk', 'kitchen', 'corridor', 'phone', 'desk', 'meeting'][i % 6], i), last: -1, lost: 0 };
  if(f.src){
    const v = document.createElement('video'); v.src = f.src; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.addEventListener('loadeddata', () => { feed.video = v; });
    v.addEventListener('error', () => { feed.video = null; });
    feed.videoEl = v; v.play().catch(() => {});
  }
  return feed;
}
function screenMaterial(feed, i){
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: feed.tex }, overlay: { value: feed.ovTex }, time: { value: 0 }, seed: { value: i * 1.37 + rnd() }, glitch: { value: 0 }, hover: { value: 0 }, mode: { value: LOOKS[CFG.look] ?? 0 }, power: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);\n#include <project_vertex>\n}'.replace('#include <project_vertex>', 'gl_Position = projectionMatrix * mvPosition;'),
    fragmentShader: `uniform sampler2D map, overlay; uniform float time, seed, glitch, hover, mode, power; varying vec2 vUv;
      float rand(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
      void main(){
        vec2 p = vUv * 2.0 - 1.0; p *= 1.0 + dot(p, p) * .07;                // the curve of the glass
        vec2 uv = p * .5 + .5;
        if(uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0){ gl_FragColor = vec4(.01, .015, .012, 1.0); return; }
        float line = floor(uv.y * 240.0), frame = floor(time * 12.0);
        float jit = (rand(vec2(line, frame + seed)) - .5) * .003;               // a little line wobble
        jit += step(.985, rand(vec2(floor(time * 3.0), seed))) * sin(uv.y * 40.0 + time * 50.0) * .01; // now and then, a tear
        jit += glitch * (rand(vec2(floor(line / 6.0), floor(time * 24.0))) - .5) * .25;
        vec2 s = vec2(uv.x + jit, uv.y);
        vec3 c = texture2D(map, s).rgb; c.r = texture2D(map, s + vec2(.003, 0.0)).r; c = pow(c, vec3(1.0 / 2.2)); // (all the effects work on the picture as you'd see it)
        float lum = dot(c, vec3(.299, .587, .114));
        lum = smoothstep(.02, .95, lum);                                       // CCTV contrast
        vec3 col = mode < .5 ? vec3(.35, 1.0, .55) * lum * vec3(.9, 1.0, .9) + vec3(.0, .03, .01) : mode < 1.5 ? vec3(lum) : c;
        float roll = fract(uv.y + time * .07 + seed);                         // the slow rolling bar
        col *= 1.0 - .22 * smoothstep(0.0, .06, roll) * smoothstep(.16, .06, roll);
        float sl = clamp(1.6 - fwidth(uv.y * 240.0) * 2.0, 0.0, 1.0);          // scanlines (faded out when they're too fine to draw, or they shimmer)
        col *= 1.0 - .22 * sl + .22 * sl * sin(uv.y * 240.0 * 3.14159);
        col += (rand(floor(uv * vec2(200.0, 150.0)) + vec2(frame * .371, frame * .113)) - .5) * .09; // grain
        float snow = rand(uv * vec2(160.0, 120.0) + time);
        col = mix(col, vec3(snow) * (mode < .5 ? vec3(.5, 1.0, .6) : vec3(1.0)), clamp(glitch, 0.0, 1.0) * .85);
        vec4 o = texture2D(overlay, uv); col = mix(col, o.rgb, o.a);         // the time, REC and the labels
        col *= 1.0 - dot(p, p) * .32;                                         // dark corners
        col *= (1.0 + hover * .25) * (.96 + .04 * sin(time * 120.0));        // flicker
        col *= power;
        gl_FragColor = vec4(pow(max(col * 1.1 + vec3(.0, .03, .015) * power, 0.0), vec3(2.2)), 1.0);
      }`,
  });
}
// the HUD on each screen: camera number, REC, the date and time, the name
function drawOverlay(f, now, blink){
  const x = f.ox; x.clearRect(0, 0, 320, 240); x.font = 'bold 17px "VT323", monospace'; x.textBaseline = 'top';
  const txt = (s, px, py, al = 'left') => { x.textAlign = al; x.fillStyle = 'rgba(0,0,0,.7)'; x.fillText(s, px + 1, py + 1); x.fillStyle = '#f4f4ec'; x.fillText(s, px, py); };
  txt(f.cam, 12, 10);
  if(blink){ x.fillStyle = '#ff2a2a'; x.beginPath(); x.arc(262, 18, 5, 0, 7); x.fill(); } txt('REC', 308, 10, 'right');
  const d = now, two = n => String(n).padStart(2, '0');
  txt(`${two(d.getDate())}-${two(d.getMonth() + 1)}-${d.getFullYear()}  ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`, 12, 214);
  if(f.lost > 0){ x.font = 'bold 30px "VT323", monospace'; txt('NO SIGNAL', 160, 104, 'center'); x.font = 'bold 17px "VT323", monospace'; }
  if(f.name) txt(f.name, 308, 214, 'right');
  f.ovTex.needsUpdate = true;
}

/* ---------- made-up feeds, until there are videos: an office seen from a camera up in the corner ---------- */
function fakeScene(kind, i){
  const r = (a, b) => a + rnd() * (b - a);
  const shirts = ['#c8d4ec', '#e8a0a0', '#a8dcb4', '#f0e0a0', '#d4c0e8', '#e8e8e0'], hairs = ['#2a1a10', '#6a4a20', '#e8c880', '#111', '#b0b0b0', '#c0602a'];
  const who = () => ({ shirt: shirts[Math.floor(rnd() * shirts.length)], hair: hairs[Math.floor(rnd() * hairs.length)], bun: rnd() < .35, bald: rnd() < .15 });
  const p1 = who(), p2 = who(), p3 = who();
  const st = { act: 'type', until: 0, x: 0, t0: 0, walkers: [] };
  const pick = (t, list) => { if(t > st.until){ st.act = list[Math.floor(rnd() * list.length)]; st.t0 = t; st.until = t + r(3, 9); } return st.act; };
  const floorTiles = (x, col = '#5a5e58') => { x.fillStyle = col; x.fillRect(0, 0, 320, 240); x.strokeStyle = 'rgba(0,0,0,.18)'; for(let i = -8; i < 16; i++){ x.beginPath(); x.moveTo(i * 40, 0); x.lineTo(i * 40 - 120, 240); x.stroke(); } for(let j = 0; j < 8; j++){ x.beginPath(); x.moveTo(0, j * 34); x.lineTo(320, j * 34 + 10); x.stroke(); } };
  const ell = (x, cx, cy, rx, ry, c, a = 0) => { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, rx, ry, a, 0, 7); x.fill(); };
  const head = (x, cx, cy, p, s = 1) => { ell(x, cx, cy, 13 * s, 14 * s, p.bald ? '#c8a080' : p.hair); if(p.bun) ell(x, cx, cy - 13 * s, 6 * s, 6 * s, p.hair); if(p.bald) ell(x, cx, cy - 3 * s, 9 * s, 6 * s, 'rgba(255,255,255,.18)'); };
  // somebody at a desk, from behind and above
  function deskPerson(x, t, p, ox, oy, act){
    x.fillStyle = '#7a7466'; x.fillRect(ox - 90, oy - 70, 180, 60);              // the desk
    x.fillStyle = '#222'; x.fillRect(ox - 34, oy - 100, 68, 44); x.fillStyle = '#a8c8d0'; x.globalAlpha = .55 + .1 * Math.sin(t * 3); x.fillRect(ox - 30, oy - 96, 60, 36); x.globalAlpha = 1; // the monitor
    x.fillStyle = '#ccc'; x.fillRect(ox - 26, oy - 40, 52, 10);                      // the keyboard
    ell(x, ox + 56, oy - 38, 7, 7, '#ddd');                                         // a mug
    if(act === 'away'){ ell(x, ox, oy + 20, 34, 26, '#1a1a22'); return; }            // just the chair
    const sway = act === 'spin' ? Math.sin((t - st.t0) * 4) * 26 : 0;
    ell(x, ox + sway * .3, oy + 22, 36, 28, '#1a1a22');                               // the chair
    const bx = ox + sway, typing = act === 'type' ? Math.sin(t * 22) * 2 : 0;
    ell(x, bx, oy + 6, 30, 22, p.shirt);                                            // shoulders
    if(act === 'stretch'){ x.strokeStyle = p.shirt; x.lineWidth = 9; x.beginPath(); x.moveTo(bx - 22, oy); x.lineTo(bx - 34, oy - 46); x.moveTo(bx + 22, oy); x.lineTo(bx + 34, oy - 46); x.stroke(); }
    else if(act === 'sip'){ x.strokeStyle = p.shirt; x.lineWidth = 9; x.beginPath(); x.moveTo(bx + 22, oy); x.lineTo(bx + 16, oy - 20); x.stroke(); ell(x, bx + 14, oy - 24, 7, 7, '#ddd'); }
    else if(act === 'phone'){ x.strokeStyle = p.shirt; x.lineWidth = 9; x.beginPath(); x.moveTo(bx + 22, oy); x.lineTo(bx + 16, oy - 14); x.stroke(); ell(x, bx + 14, oy - 14, 5, 9, '#222'); }
    else { x.strokeStyle = p.shirt; x.lineWidth = 9; x.beginPath(); x.moveTo(bx - 24, oy); x.lineTo(bx - 14, oy - 28 + typing); x.moveTo(bx + 24, oy); x.lineTo(bx + 14, oy - 28 - typing); x.stroke(); }
    const look = act === 'look' ? Math.sin((t - st.t0) * 1.5) * 8 : 0, nod = act === 'phone' ? Math.sin(t * 3) * 2 : 0;
    head(x, bx + look, oy - 8 + nod, p);
  }
  function walker(x, w, t){ // someone walking across, seen from above
    const k = (t - w.t0) / w.dur; if(k < 0 || k > 1) return false;
    const px = w.dir > 0 ? -30 + k * 380 : 350 - k * 380, py = w.y, step = Math.sin(t * 9) * 5;
    ell(x, px + step * .3, py + 10, 8, 14, '#1a1a1a'); ell(x, px - step * .3, py + 12, 8, 14, '#1a1a1a');
    ell(x, px, py, 18, 13, w.p.shirt); head(x, px, py - 4, w.p, .8); return true;
  }
  const scenes = {
    desk(x, t){ floorTiles(x, '#62645c'); x.fillStyle = '#4a4c46'; x.fillRect(0, 0, 320, 40); ell(x, 270, 60, 24, 24, '#3f6a3a'); ell(x, 262, 52, 14, 14, '#4f7a4a'); deskPerson(x, t, p1, 150, 150, pick(t, ['type', 'type', 'type', 'stretch', 'sip', 'look', 'spin', 'away'])); },
    phone(x, t){ floorTiles(x, '#5c5a56'); x.fillStyle = '#44423e'; x.fillRect(0, 0, 320, 36); x.fillStyle = '#6a6458'; x.fillRect(250, 40, 60, 120); deskPerson(x, t, p2, 140, 155, pick(t, ['phone', 'phone', 'type', 'look', 'sip'])); },
    kitchen(x, t){
      floorTiles(x, '#6a6a62'); x.fillStyle = '#8a8676'; x.fillRect(0, 30, 320, 46); x.fillStyle = '#333'; x.fillRect(60, 18, 40, 42); x.fillStyle = '#c33'; x.fillRect(66, 24, 10, 6); x.fillStyle = '#bbb'; x.fillRect(150, 40, 60, 26); x.fillStyle = '#ddd'; x.fillRect(250, 10, 50, 70);
      const k = (t % 26) / 26; // someone comes in, makes a coffee, goes
      if(k > .15 && k < .85){ const at = k < .3 ? (k - .15) / .15 : k > .7 ? 1 - (k - .7) / .15 : 1, px = 330 - at * 250, py = 110; ell(x, px, py, 22, 15, p3.shirt); head(x, px, py - 6, p3); if(at === 1 && Math.sin(t * 2) > 0){ x.strokeStyle = p3.shirt; x.lineWidth = 8; x.beginPath(); x.moveTo(px - 12, py - 6); x.lineTo(px - 6, py - 30); x.stroke(); } }
    },
    corridor(x, t){
      x.fillStyle = '#4a4c48'; x.fillRect(0, 0, 320, 240); x.fillStyle = '#5e605a'; x.beginPath(); x.moveTo(60, 0); x.lineTo(260, 0); x.lineTo(320, 240); x.lineTo(0, 240); x.fill();
      x.fillStyle = '#3a3c38'; x.fillRect(120, 0, 80, 30); x.fillStyle = '#6a5a40'; x.fillRect(20, 60, 26, 70); x.fillStyle = '#2a6a3a'; x.fillRect(140, 4, 40, 10);
      if(!st.walkers.length || t > st.walkers[st.walkers.length - 1].t0 + st.walkers[st.walkers.length - 1].dur + r(2, 10)) st.walkers.push({ t0: t, dur: r(4, 7), dir: rnd() < .5 ? 1 : -1, y: r(110, 190), p: who() });
      st.walkers = st.walkers.filter(w => walker(x, w, t) || t < w.t0);
    },
    meeting(x, t){
      floorTiles(x, '#5a5850'); ell(x, 160, 130, 110, 50, '#7a6a50'); x.fillStyle = '#ddd'; x.fillRect(140, 118, 24, 18);
      [[70, 90, p1], [250, 92, p2], [100, 182, p3], [220, 180, p1]].forEach(([px, py, p], k) => { ell(x, px, py, 20, 14, p.shirt); head(x, px + Math.sin(t * .7 + k) * 3, py - 4 + (k === Math.floor(t / 4) % 4 ? Math.sin(t * 7) * 2 : 0), p, .9); });
    },
    racks(x, t){ x.fillStyle = '#2a2c2a'; x.fillRect(0, 0, 320, 240); for(let r2 = 0; r2 < 4; r2++){ x.fillStyle = '#151615'; x.fillRect(20 + r2 * 75, 20, 60, 200); for(let l = 0; l < 30; l++){ x.fillStyle = Math.sin(t * (3 + l) + r2 * 7 + l) > .3 ? '#5f5' : '#232'; x.fillRect(26 + r2 * 75 + (l % 5) * 10, 30 + Math.floor(l / 5) * 30, 4, 3); } } },
  };
  return scenes[kind] || scenes.desk;
}
function updateFeed(f, t){
  const frame = Math.floor(t * (+CFG.fps || 12)); if(frame === f.last) return; f.last = frame;
  const x = f.x;
  if(f.video && f.video.readyState >= 2){ // cover the screen with the video
    const v = f.video, vw = v.videoWidth || 320, vh = v.videoHeight || 240, k = Math.max(320 / vw, 240 / vh);
    x.drawImage(v, (320 - vw * k) / 2, (240 - vh * k) / 2, vw * k, vh * k);
  }else f.fake(x, t);
  f.tex.needsUpdate = true;
}

/* ---------- looking about, and leaning in to a screen ---------- */
const EYE = new THREE.Vector3(0, 1.28, .7);
const look = { yaw: 0, pitch: -.02, ty: 0, tp: -.02 };
const pose = { pos: EYE.clone(), q: new THREE.Quaternion() }, seatQ = new THREE.Quaternion(), focusQ = new THREE.Quaternion(), focusPos = new THREE.Vector3();
let focus = -1, lean = 0;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const hint = document.getElementById('hint');
if(touch) hint.textContent = 'Drag to look around · tap a screen to lean in';
setTimeout(() => hint.classList.add('gone'), 7000);
function aim(e){ const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); }
const clickables = () => [...screens.map(s => s.mesh), redCap, ...buttons, modeSw, phone, mug, stick];
function under(e){ aim(e); ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(clickables(), true)[0]; return h ? h.object : null; }
let drag = null;
canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: look.ty, pitch: look.tp, moved: 0, id: e.pointerId }; });
addEventListener('pointermove', e => {
  if(drag && (e.pointerType !== 'mouse' || e.buttons)){ // drag to look (phones), or with the button down
    drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
    const k = 2.6 / Math.max(300, canvas.clientWidth);
    look.ty = clampYaw(drag.yaw + (e.clientX - drag.x) * k); look.tp = clampPitch(drag.pitch + (e.clientY - drag.y) * k);
    return;
  }
  if(e.pointerType === 'mouse'){ // just moving the mouse turns your head
    const r = canvas.getBoundingClientRect(), u = (e.clientX - r.left) / r.width - .5, v = (e.clientY - r.top) / r.height - .5;
    if(focus < 0){ look.ty = clampYaw(-u * 2.2); look.tp = clampPitch(-.02 - v * 1.1); } else { look.ty = -u * .25; look.tp = -v * .18; }
    const o = under(e); canvas.style.cursor = o ? 'pointer' : 'default';
    hovered = o && o.userData.screen !== undefined ? o.userData.screen : -1;
  }
});
let hovered = -1;
const clampYaw = y => Math.max(-1.25, Math.min(1.25, y)), clampPitch = p => Math.max(-.55, Math.min(.6, p));
canvas.addEventListener('pointerup', e => {
  const d = drag; drag = null; if(d && d.moved > 8) return;
  startSound();
  const o = under(e);
  if(o && o.userData.screen !== undefined) return setFocus(o.userData.screen === focus ? -1 : o.userData.screen);
  if(o === redCap) return pressRed();
  if(o && (o === modeSw || modeSw.children.includes(o))) return flipMode();
  if(o && buttons.includes(o)) return pressButton(o);
  if(o && (o === phone || phone.children.includes(o))) return ringPhone();
  if(o && (o === mug || mug.children.includes(o))) return beep(220, .15, 'triangle');
  if(o && (o === stick || stick.children.includes(o))) return nudgeStick();
  if(focus >= 0) setFocus(-1);
});
addEventListener('keydown', e => {
  if(e.key === 'Escape'){ if(focus < 0 && parent !== window) parent.postMessage({ happy: 'leave-security' }, location.origin); else setFocus(-1); } // (in the office: Esc, sat back, walks you out)
  if(/^[1-6]$/.test(e.key)) setFocus(+e.key - 1);
  if(focus >= 0 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) setFocus((focus + (e.key === 'ArrowRight' ? 1 : 5)) % 6);
});
function setFocus(i){
  focus = i; look.ty = 0; look.tp = i < 0 ? -.02 : 0;
  if(i < 0) return;
  const s = screens[i].mesh; s.updateMatrixWorld();
  const n = new THREE.Vector3(0, 0, 1).transformDirection(s.matrixWorld), c = s.getWorldPosition(new THREE.Vector3());
  const fov = camera.fov * Math.PI / 180, dist = Math.max((SCR.h / 2) / Math.tan(fov / 2) / .86, (SCR.w / 2) / Math.tan(fov / 2) / camera.aspect / .9);
  focusPos.copy(c).addScaledVector(n, dist);
  const m = new THREE.Matrix4().lookAt(focusPos, c, new THREE.Vector3(0, 1, 0)); focusQ.setFromRotationMatrix(m);
  beep(1400, .04, 'square', .03);
}

/* ---------- the desk's toys ---------- */
let glitchAll = 0, glitchUntil = 0;
function pressRed(){
  redCap.position.y = .02; setTimeout(() => { redCap.position.y = .035; }, 180);
  glitchUntil = performance.now() + 1600; tickMsg = '!! ALARM !!  ·  ALL CAMERAS  ·  ';
  alarm(); screens.forEach(s => { s.feed.lost = 1; });
  setTimeout(() => { screens.forEach(s => { s.feed.lost = 0; }); tickMsg = 'ALL QUIET  ·  NIGHT SHIFT  ·  NOTHING TO REPORT  ·  '; }, 2400);
}
let mode = LOOKS[CFG.look] ?? 0;
function flipMode(){ mode = (mode + 1) % 3; screens.forEach(s => { s.mat.uniforms.mode.value = mode; }); lever.rotation.x = [.5, 0, -.5][mode]; beep(600, .05, 'square', .05); }
function pressButton(b){
  b.position.y = .0; b.material.color.set('#ffffff'); setTimeout(() => { b.position.y = .006; b.material.color.copy(b.material.userData.base); }, 160);
  beep(500 + rnd() * 900, .05, 'square', .04);
  if(rnd() < .4){ const s = screens[Math.floor(rnd() * 6)]; s.glitch = 1; } // somewhere, a screen hiccups
}
function nudgeStick(){ stick.children[1].rotation.z = .4; stick.children[2].position.x = .02; setTimeout(() => { stick.children[1].rotation.z = 0; stick.children[2].position.x = 0; }, 400); const s = screens[focus >= 0 ? focus : Math.floor(rnd() * 6)]; s.glitch = .6; beep(180, .2, 'sawtooth', .02); }
let ringing = 0;
function ringPhone(){ if(ringing) return; ringing = performance.now() + 2600; for(let k = 0; k < 2; k++) setTimeout(() => { beep(440, .35, 'sine', .05); beep(480, .35, 'sine', .05); }, k * 900); }

/* ---------- sound: room tone, the CRTs' whine, beeps. Off until you turn it on (or click something) ---------- */
let AC = null, master = null, soundOn = false;
const soundBtn = document.getElementById('sound');
soundBtn.addEventListener('click', e => { e.stopPropagation(); setSound(!soundOn); });
function startSound(){ if(!AC) setSound(true); }
function setSound(on){
  soundOn = on; soundBtn.classList.toggle('on', on); soundBtn.setAttribute('aria-label', on ? 'Sound on' : 'Sound off');
  try{
    if(!AC){
      AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.connect(AC.destination);
      const n = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = n.getChannelData(0); let last = 0;
      for(let i = 0; i < d.length; i++){ last = (last + .02 * (rnd() * 2 - 1)) / 1.02; d[i] = last * 3.2; } // brown noise: the building
      const src = AC.createBufferSource(); src.buffer = n; src.loop = true; const lp = AC.createBiquadFilter(); lp.frequency.value = 300; const g = AC.createGain(); g.gain.value = .5; src.connect(lp).connect(g).connect(master); src.start();
      const hum = AC.createOscillator(); hum.frequency.value = 50; const hg = AC.createGain(); hg.gain.value = .025; hum.connect(hg).connect(master); hum.start();
      const whine = AC.createOscillator(); whine.frequency.value = 15734 / 2; const wg = AC.createGain(); wg.gain.value = .004; whine.connect(wg).connect(master); whine.start();
    }
    master.gain.setTargetAtTime(on ? .5 : 0, AC.currentTime, .2); if(on) AC.resume();
  }catch(e){}
}
function beep(f, dur = .08, type = 'square', vol = .05){
  if(!AC || !soundOn) return; const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(vol, AC.currentTime); g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + dur); o.connect(g).connect(master); o.start(); o.stop(AC.currentTime + dur + .02);
}
function alarm(){ for(let k = 0; k < 4; k++) setTimeout(() => beep(k % 2 ? 660 : 880, .28, 'square', .05), k * 300); }

/* ---------- drawing: the room small, then 15-bit colour with an ordered dither ---------- */
const lowRT = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, type: THREE.HalfFloatType });
const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: lowRT.texture } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    float bayer(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = x + y * 4;
      int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); return float(m[i]) / 16.0 - .47; }
    void main(){
      gl_FragColor = texture2D(tDiffuse, vUv);
      #include <colorspace_fragment>
      gl_FragColor.rgb = floor(gl_FragColor.rgb * 31.0 + .5 + bayer(gl_FragCoord.xy) * .9) / 31.0;
      gl_FragColor.a = 1.0;
    }`,
  depthTest: false, depthWrite: false,
})));
function resize(){
  const w = box.clientWidth || innerWidth, h = box.clientHeight || innerHeight, k = Math.max(1, Math.min(w, h) / LINES);
  const lw = Math.round(w / k), lh = Math.round(h / k);
  renderer.setSize(lw, lh, false); lowRT.setSize(lw, lh);
  camera.aspect = w / h; camera.fov = w / h < .9 ? 78 : 62; camera.updateProjectionMatrix();
  if(focus >= 0) setFocus(focus);
}
new ResizeObserver(resize).observe(box); resize();

/* ---------- the loop (it stops when nobody can see it) ---------- */
let visible = true, last = performance.now(), flick = 0;
new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(box);
document.addEventListener('visibilitychange', () => { if(!document.hidden) last = performance.now(); });
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
function frame(now){
  requestAnimationFrame(frame);
  if(!visible || document.hidden) return;
  const dt = Math.min(.1, (now - last) / 1000); last = now; const t = now / 1000, date = new Date();
  // feeds and their HUDs
  const blink = Math.floor(t * 1.4) % 2 === 0, glitching = now < glitchUntil;
  screens.forEach((s, i) => {
    if(s.feed.videoEl && s.feed.videoEl.paused && !s.feed.tried){ s.feed.tried = true; s.feed.videoEl.play().catch(() => {}); }
    updateFeed(s.feed, t + i * 3.1);
    if(Math.floor(t * 4) !== s.feed.ovStamp){ s.feed.ovStamp = Math.floor(t * 4); drawOverlay(s.feed, date, blink); }
    s.glitch = Math.max(glitching ? 1 : 0, (s.glitch || 0) - dt * 1.6);
    if(!calm && rnd() < dt * .03) s.glitch = .5;                       // the odd bit of interference
    s.hover += ((hovered === i && focus < 0 ? 1 : 0) - s.hover) * Math.min(1, dt * 10);
    const u = s.mat.uniforms; u.time.value = t; u.glitch.value = s.glitch; u.hover.value = s.hover;
  });
  // the desk's lamps blink, the ticker scrolls, the clock goes round, the strip light flickers now and then
  for(const b of blinkers){ const on = Math.sin(t * b.rate + b.ph) > (b.on ? -.6 : .4); b.m.material.color.copy(b.m.material.userData.base).multiplyScalar(on ? 1 : .15); }
  drawTicker(t);
  hands[0].rotation.z = -(date.getMinutes() + date.getSeconds() / 60) / 60 * Math.PI * 2; hands[1].rotation.z = -((date.getHours() % 12) + date.getMinutes() / 60) / 12 * Math.PI * 2;
  if(!calm && rnd() < dt * .08) flick = .6 + rnd() * .5;
  flick = Math.max(0, flick - dt * 2.5); const strobe = flick > 0 && Math.sin(t * 90) > 0 ? .15 : 1;
  strip.intensity = .9 * strobe; lights.tube.material.color.setScalar(strobe < 1 ? .3 : 1).multiply(new THREE.Color('#d8f0e6'));
  glow.intensity = 2.2 * (.92 + .08 * Math.sin(t * 7.3) * Math.sin(t * 3.1)) * (glitching ? .6 + rnd() * .6 : 1);
  phoneLamp.material.color.set(ringing && now < ringing && Math.sin(t * 20) > 0 ? '#ff3020' : '#331010'); if(ringing && now > ringing) ringing = 0;
  // the camera: sat in the chair looking about, or leaning in to a screen
  look.yaw += (look.ty - look.yaw) * Math.min(1, dt * 5); look.pitch += (look.tp - look.pitch) * Math.min(1, dt * 5);
  lean += ((focus >= 0 ? 1 : 0) - lean) * Math.min(1, dt * 3.2);
  const breathe = calm ? 0 : Math.sin(t * 1.3) * .004;
  _e.set(look.pitch, look.yaw, 0); seatQ.setFromEuler(_e);
  const e = lean * lean * (3 - 2 * lean);
  pose.pos.copy(EYE).setY(EYE.y + breathe);
  if(focus >= 0 || lean > .001){
    pose.pos.lerp(focusPos, e);
    _e.set(look.pitch * lean, look.yaw * lean, 0); const off = new THREE.Quaternion().setFromEuler(_e);
    camera.quaternion.slerpQuaternions(seatQ, focusQ.clone().multiply(off), e);
  }else camera.quaternion.copy(seatQ);
  camera.position.copy(pose.pos);
  renderer.setRenderTarget(lowRT); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam);
}
requestAnimationFrame(frame);
window.CCTV_ROOM = { screens, setFocus, pressRed, flipMode, camera, get focus(){ return focus; } };
