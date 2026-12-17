/*
  The Happy Rooms hallway: the 3D landing page.
  Look around with the mouse (drag on touch screens), type your name on the floating card,
  knock on the door. When you're let in, the door opens onto the live meeting and you walk through.
  If 3D isn't available, this removes itself and the plain sign-in card shows instead.

  It talks to the main app through window.Hall:
    Hall.active        true while the hallway is showing
    Hall.status(m, s)  show a waiting message by the door
    Hall.reset(err)    knocking failed or was cancelled: back to the name card
    Hall.setStream(s)  your camera, for the mirror
    Hall.enter()       you're in: open the door, walk through, then hand over to the app
*/
import { makeGame as makeHallGame } from './hallgame.js';
import { buildOffice } from './office.js';
import { makeLobby } from './lobby.js';
import { makePhysics } from './physics.js';
import * as C from './characters.js';
import { bigText, fontsReady, TITLE_FONT, PIXEL_FONT } from './arcade.js';
import { makeGame, drawMuddy, TITLE } from './dogrun.js';
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
const hallEl = document.getElementById('hall');
const $h = id => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touchFirst = matchMedia('(hover: none)').matches;
hallEl.classList.toggle('touch', touchFirst); // (phones: the hint sits above the walk buttons)

function giveUp(why){
  console.info('Hallway unavailable, using the simple sign-in card.', why || '');
  window.Hall = null;
  if(hallEl) hallEl.remove();
}

let THREE;
try{
  const probe = document.createElement('canvas');
  if(!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('no WebGL');
  THREE = await import(THREE_URL);
}catch(e){ giveUp(e); }

if(THREE && hallEl && document.body.contains(hallEl)) buildHall();

function buildHall(){
  const canvas = $h('hallCanvas');
  // 32-bit console look (on unless hallway.js says retro: false): a low-res picture blown up into chunky
  // pixels, vertices that snap to the pixel grid (the PlayStation wobble) and a 15-bit colour palette with dithering
  const RETRO = (window.UPBYERE_HALLWAY || {}).retro !== false, LINES = +((window.UPBYERE_HALLWAY || {}).retroLines) || 270;
  if(RETRO){
    THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace('gl_Position = projectionMatrix * mvPosition;',
      'gl_Position = projectionMatrix * mvPosition;\n if(gl_Position.w > 0.0){ vec2 snapGrid = vec2(' + (LINES / 2.4 * 1.6).toFixed(1) + ', ' + (LINES / 2.4).toFixed(1) + '); gl_Position.xy = floor(gl_Position.xy / gl_Position.w * snapGrid + .5) / snapGrid * gl_Position.w; }');
    canvas.style.imageRendering = 'pixelated';
  }
  let renderer;
  try{ renderer = new THREE.WebGLRenderer({ canvas, antialias: !RETRO, powerPreference: 'high-performance' }); }
  catch(e){ return giveUp(e); }
  renderer.setPixelRatio(RETRO ? 1 : Math.min(devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  // real shadows from the ceiling lights (office.js): each light's shadow is redrawn in turn, a little at a time (shadowTick)
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const HAZE = '#7d7046'; // the backrooms: a dim yellow haze, far off
  scene.background = new THREE.Color(HAZE);
  scene.fog = new THREE.Fog(HAZE, 11, 40);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 80);
  camera.rotation.order = 'YXZ';

  /* ---------- textures, painted in code ---------- */
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  function paint(w, h, draw, repeat){
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    if(repeat){ t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    return t;
  }
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const speckle = (c, w, h, n, dark, light) => { for(let i = 0; i < n; i++){ c.fillStyle = rnd() < .5 ? `rgba(0,0,0,${rnd() * dark})` : `rgba(255,255,230,${rnd() * light})`; c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } };
  const stains = (c, w, h, n, col) => { for(let i = 0; i < n; i++){ const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 70, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } };
  // mono-yellow wallpaper with a faint repeating motif
  const wallpaper = paint(512, 512, (c, w, h) => {
    c.fillStyle = '#d6c46c'; c.fillRect(0, 0, w, h);
    for(let x = 0; x < w; x += 32){ c.fillStyle = x % 64 ? 'rgba(120,100,30,.05)' : 'rgba(255,255,220,.05)'; c.fillRect(x, 0, 16, h); }
    c.strokeStyle = 'rgba(130,110,40,.16)'; c.lineWidth = 2;
    for(let y = 0; y < h; y += 64) for(let x = (y / 64 % 2) * 32; x < w + 32; x += 64){ c.beginPath(); c.moveTo(x, y + 8); c.lineTo(x + 10, y + 20); c.lineTo(x, y + 32); c.lineTo(x - 10, y + 20); c.closePath(); c.stroke(); }
    speckle(c, w, h, 2500, .06, .05); stains(c, w, h, 6, 'rgba(120,95,30,.10)');
  }, [6, 1.5]);
  const carpet = paint(512, 512, (c, w, h) => {
    c.fillStyle = '#b09e5e'; c.fillRect(0, 0, w, h);
    speckle(c, w, h, 22000, .14, .09); stains(c, w, h, 8, 'rgba(70,55,20,.12)');
  }, [2.2, 8]);
  const ceilingTex = paint(512, 512, (c, w, h) => { // 4 x 4 acoustic tiles
    c.fillStyle = '#e2d9b6'; c.fillRect(0, 0, w, h);
    for(let i = 0; i < 4000; i++){ c.fillStyle = `rgba(90,80,50,${.1 + rnd() * .15})`; c.fillRect(rnd() * w, rnd() * h, 1, 1); }
    c.fillStyle = '#b9ae86'; for(let i = 0; i <= 4; i++){ c.fillRect(i * 128 - 3, 0, 6, h); c.fillRect(0, i * 128 - 3, w, 6); }
  });
  // a plain office door in light oak veneer: long, gently wavy vertical grain
  const doorTex = paint(512, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#cf9e62'); g.addColorStop(.5, '#d8aa6f'); g.addColorStop(1, '#cb9a5d');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for(let i = 0; i < 340; i++){
      const x0 = rnd() * w, amp = 2 + rnd() * 7, fr = .002 + rnd() * .004, ph = rnd() * 6;
      c.strokeStyle = rnd() < .75 ? `rgba(120,72,28,${.04 + rnd() * .12})` : `rgba(255,230,180,${.05 + rnd() * .1})`;
      c.lineWidth = .6 + rnd() * 2.4; c.beginPath();
      for(let y = 0; y <= h; y += 16){ const x = x0 + Math.sin(y * fr + ph) * amp; y ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
    }
    for(let i = 0; i < 9000; i++){ c.fillStyle = `rgba(90,55,20,${rnd() * .08})`; c.fillRect(rnd() * w, rnd() * h, 1, 2 + rnd() * 5); }
    const sheen = c.createLinearGradient(0, 0, 0, h); sheen.addColorStop(0, 'rgba(255,255,255,.06)'); sheen.addColorStop(1, 'rgba(0,0,0,.08)'); c.fillStyle = sheen; c.fillRect(0, 0, w, h);
  });
  /* ---------- materials ---------- */
  const tiled = (tex, rx, ry) => { const t = tex.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; return t; };
  const M = {
    wall: new THREE.MeshStandardMaterial({ map: wallpaper, roughness: .95 }),
    trim: new THREE.MeshStandardMaterial({ color: '#c2b06a', roughness: .8 }),
    floor: new THREE.MeshStandardMaterial({ map: carpet, roughness: 1 }),
    ceiling: new THREE.MeshStandardMaterial({ map: tiled(ceilingTex, 3.2 / 2.4, 12 / 2.4), roughness: 1 }),
    panelLight: new THREE.MeshBasicMaterial({ color: '#fffbe6', toneMapped: false }),
    door: new THREE.MeshStandardMaterial({ map: doorTex, roughness: .55 }),
    doorEdge: new THREE.MeshStandardMaterial({ color: '#b98448', roughness: .6 }),
    oak: new THREE.MeshStandardMaterial({ map: tiled(doorTex, .3, 1), roughness: .6, color: '#e9dccb' }),
    steel: new THREE.MeshStandardMaterial({ color: '#cfd2d6', roughness: .3, metalness: .45 }),
    brass: new THREE.MeshStandardMaterial({ color: '#d4a64a', roughness: .28, metalness: .9 }),
    frame: new THREE.MeshStandardMaterial({ color: '#4a3a22', roughness: .6 }),
    room: new THREE.MeshStandardMaterial({ color: '#3a2a1e', roughness: .9, side: THREE.BackSide }),
    plastic: new THREE.MeshStandardMaterial({ color: '#e8e4d6', roughness: .45 }),
  };
  // Everything in the hallway that repeats goes in "section"; copies of it are laid side by side so the
  // corridor behind you goes on forever and every hallway off it is this one.
  const section = new THREE.Group(); scene.add(section);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = section) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };

  /* ---------- the office floor: walls, zones, furniture, where you can walk (office.js) ----------
     The door to the meeting room is at x 0, z 0 in the front wall; you arrive in reception, facing it. */
  const HW = 1.6, H = 3, DW = 1.1, DH = 2.2, W2 = 4.6;
  const office = buildOffice({ THREE, scene, paint, H, renderer, touch: touchFirst, decor: { wallpaper, carpet, ceilingTex } });
  // shadows: everything solid casts them and has them fall on it (things that turn up later get done on the next pass);
  // each light's shadow map is redrawn in turn, one every few frames, so moving things catch up without a stutter
  const shadowLights = office.lights.filter(l => l.castShadow);
  for(const l of shadowLights){ l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; }
  function castShadows(){
    scene.traverse(o => {
      if(o.isLight && o.castShadow && !shadowLights.includes(o)){ o.shadow.autoUpdate = false; shadowLights.push(o); } // (the kitchen's and the toilets', built later)
      if(!o.isMesh || o.userData.shadowDone) return; o.userData.shadowDone = true;
      const m = Array.isArray(o.material) ? o.material[0] : o.material; if(!m || m.isMeshBasicMaterial || m.isShaderMaterial) return;
      o.receiveShadow = true; o.castShadow = !m.transparent && !(o.geometry && o.geometry.type === 'PlaneGeometry' && o.rotation.x !== 0 && Math.abs(Math.abs(o.rotation.x) - Math.PI / 2) < .01); // (not the floors and ceilings)
    });
    for(const l of shadowLights) l.shadow.needsUpdate = true;
  }
  let shadowI = 0, shadowF = 0, shadowScan = 0;
  function shadowTick(dt){
    if(++shadowF % 4 === 0 && shadowLights.length){ shadowLights[shadowI++ % shadowLights.length].shadow.needsUpdate = true; }
    shadowScan += dt; if(shadowScan > 2.5){ shadowScan = 0; castShadows(); }
  }
  castShadows(); office.ready.then(() => { castShadows(); setTimeout(castShadows, 1500); });
  const L = office.FZ - W2, P = 32; // (what hallgame.js expects: the back wall is at L + W2)
  for(const s of [-1, 1]){
    add(new THREE.BoxGeometry(.14, DH + .14, .08), M.oak, s * (DW / 2 + .07), (DH + .14) / 2, .08);
    add(new THREE.BoxGeometry(.1, .1, .1), M.steel, s * (DW / 2 + .07), .05, .085); // steel corner guards at the foot of the frame
  }
  add(new THREE.BoxGeometry(DW + .28, .14, .08), M.oak, 0, DH + .07, .08);
  // the door, hinged on its right edge, with a steel lever handle on the left
  const doorPivot = new THREE.Group(); doorPivot.position.set(DW / 2, 0, 0); section.add(doorPivot);
  add(new THREE.BoxGeometry(DW, DH - .02, .06), [M.doorEdge, M.doorEdge, M.doorEdge, M.doorEdge, M.door, M.door], -DW / 2, (DH - .02) / 2 + .02, 0, 0, 0, 0, doorPivot);
  const hx = -DW + .085;
  add(new THREE.BoxGeometry(.04, .22, .01), M.steel, hx, 1.0, .035, 0, 0, 0, doorPivot);                         // backplate
  add(new THREE.CylinderGeometry(.011, .011, .045, 12), M.steel, hx, 1.06, .055, Math.PI / 2, 0, 0, doorPivot);  // lever neck
  add(new THREE.CylinderGeometry(.01, .01, .14, 12), M.steel, hx + .065, 1.06, .077, 0, 0, Math.PI / 2, doorPivot); // lever
  add(new THREE.CylinderGeometry(.009, .009, .005, 14), new THREE.MeshStandardMaterial({ color: '#3a3c40', roughness: .4 }), hx, .94, .041, Math.PI / 2, 0, 0, doorPivot); // keyhole
  add(new THREE.BoxGeometry(DW - .02, .03, .006), M.steel, -DW / 2, .035, .033, 0, 0, 0, doorPivot);             // steel kick strip
  const knocker = new THREE.Group(); doorPivot.add(knocker); // no knocker on an office door: you knock with your knuckles
  const spill = add(new THREE.PlaneGeometry(DW, .03), new THREE.MeshBasicMaterial({ color: '#ffd28a' }), 0, .015, -.04);

  // brushed metal, for the name plaque and the sign on the door
  const brushed = (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#d9dbdf'); g.addColorStop(.45, '#f4f5f7'); g.addColorStop(.55, '#c9ccd1'); g.addColorStop(1, '#e6e8eb');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for(let y = 0; y < h; y++){ c.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${rnd() * .07})`; c.fillRect(0, y, w, 1); }
  };
  // the name plaque on the wall beside the door (text set in hallway/hallway.js)
  const np = Object.assign({ small: 'Office of', big: 'Ross Popejoy' }, (window.UPBYERE_HALLWAY || {}).nameplate || {});
  const drawPlate = (c, w, h) => {
    brushed(c, w, h);
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 4; c.strokeRect(14, 14, w - 28, h - 28);
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2; c.strokeRect(18, 18, w - 36, h - 36);
    for(const [x, y] of [[40, 40], [w - 40, 40], [40, h - 40], [w - 40, h - 40]]){ const sg = c.createRadialGradient(x - 3, y - 3, 1, x, y, 10); sg.addColorStop(0, '#fff'); sg.addColorStop(1, '#8a8e95'); c.fillStyle = sg; c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#6a6e75'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.stroke(); }
    const engrave = (txt, y, font, spacing = 0) => {
      c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; if('letterSpacing' in c) c.letterSpacing = spacing + 'px';
      c.fillStyle = 'rgba(255,255,255,.85)'; c.fillText(txt, w / 2 + 1.5, y + 2);
      c.fillStyle = '#2b2e33'; c.fillText(txt, w / 2, y);
    };
    engrave(String(np.small).toUpperCase(), 76, '700 38px "Helvetica Neue", Arial, sans-serif', 7);
    let size = 92; c.font = `700 ${size}px "Helvetica Neue", Arial, sans-serif`; if('letterSpacing' in c) c.letterSpacing = '0px';
    while(c.measureText(np.big).width > w - 120 && size > 40){ size -= 4; c.font = `700 ${size}px "Helvetica Neue", Arial, sans-serif`; }
    engrave(String(np.big), 160, c.font);
  };
  const plateTex = paint(768, 256, drawPlate);
  function setPlaque(small, big){ // the plaque follows the room you've picked
    if(np.small === small && np.big === big) return;
    np.small = small; np.big = big;
    const c = plateTex.image.getContext('2d'); c.clearRect(0, 0, 768, 256); drawPlate(c, 768, 256); plateTex.needsUpdate = true;
  }
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: .35, metalness: .35, emissive: new THREE.Color('#ffffff'), emissiveMap: plateTex, emissiveIntensity: .12 });
  add(new THREE.BoxGeometry(.6, .2, .012), [M.trim, M.trim, M.trim, M.trim, plateMat, M.trim], 1.15, 1.5, .077);

  // the sliding sign on the door: red Meeting when people are in (knock and wait), green Available when it's free (walk straight in)
  const signFrame = paint(512, 160, (c, w, h) => { brushed(c, w, h); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(22, 22, w - 44, h - 44); });
  const signStrip = paint(768, 128, (c, w, h) => {
    const panel = (x, bg, lines) => {
      c.fillStyle = bg; c.fillRect(x, 0, 256, h);
      c.fillStyle = '#fff'; c.font = '700 50px "Helvetica Neue", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      lines.forEach((l, i) => c.fillText(l, x + 128, h / 2 + 3 + (i - (lines.length - 1) / 2) * 52));
    };
    panel(0, '#c0281f', ['Meeting']);
    c.fillStyle = '#c8cbd0'; c.fillRect(256, 0, 256, h); for(let i = 0; i < 2500; i++){ c.fillStyle = `rgba(255,255,255,${rnd() * .5})`; c.fillRect(256 + rnd() * 256, rnd() * h, 1.5, 1.5); } // frosted
    panel(512, '#2f7d36', ['Available']);
  });
  signStrip.repeat.set(2 / 3, 1); signStrip.offset.set(1 / 3, 0);
  const sign = new THREE.Group(); sign.position.set(-DW / 2, 1.82, .036); doorPivot.add(sign);
  add(new THREE.BoxGeometry(.46, .14, .01), [M.trim, M.trim, M.trim, M.trim, new THREE.MeshStandardMaterial({ map: signFrame, roughness: .35, metalness: .3 }), M.trim], 0, 0, 0, 0, 0, 0, sign);
  add(new THREE.PlaneGeometry(.42, .1), new THREE.MeshBasicMaterial({ map: signStrip, toneMapped: false }), 0, 0, .0055, 0, 0, 0, sign);
  const meetingOn = () => Date.now() - hum.last < 3000 && hum.n > 0;

  const flicker = new THREE.MeshBasicMaterial({ color: '#fffbe6', toneMapped: false });
  // a soft fill everywhere (the light bouncing about), so the bits between the ceiling lights are shadowy but never gloomy;
  // the ceiling lights themselves (spotlights, with shadows) are in office.js
  scene.add(new THREE.HemisphereLight('#fff1c8', '#a8955a', .42)); // (from below: the light bounced up off the floor, onto the ceiling)
  scene.add(new THREE.AmbientLight('#ffeec0', .07));

  // framed pictures: set in hallway/hallway.js (fixed-size frames; pictures are trimmed to fit)
  const conf = window.UPBYERE_HALLWAY || {};
  const picList = Array.isArray(conf.pictures) ? conf.pictures : (Array.isArray(window.UPBYERE_SCENES) ? window.UPBYERE_SCENES.map(s => 'scenes/' + s.file) : []);
  const FW = 1.2, FH = .9;
  const loader = new THREE.TextureLoader();
  // the frames show the newest snapshots from calls (newest first), topped up with the hallway pictures
  const frameMats = [], frameInfo = [];
  // one picture frame: (x, z) is the spot on the wall, ry the way it faces. y is the middle of the picture,
  // or with lean, it's propped on the floor against the wall, tipped back by that much.
  function makeFrame(x, y, z, ry, w, h, lean = 0){
    frameInfo.push({ x, y, z, ry, w, h, lean });
    const mat = new THREE.MeshStandardMaterial({ color: '#888', roughness: .6 }); mat.userData.ar = w / h;
    const g = new THREE.Group(); g.rotation.y = ry; section.add(g);
    const b = Math.min(.06, w * .08), into = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
    let holder = g;
    if(lean){
      g.position.set(x, 0, z).addScaledVector(into, .03 + (h + 2 * b) * Math.sin(lean));
      holder = new THREE.Group(); holder.rotation.x = -lean; g.add(holder); y = (h + 2 * b) / 2;
    }else g.position.set(x, y, z).addScaledVector(into, .02), y = 0;
    add(new THREE.BoxGeometry(w + 2 * b, h + 2 * b, .04), M.frame, 0, y, 0, 0, 0, 0, holder);
    add(new THREE.PlaneGeometry(w, h), mat, 0, y, .021, 0, 0, 0, holder);
    frameMats.push(mat);
    return mat;
  }
  for(const [x, y, z, ry, w, h] of office.frames) makeFrame(x, y, z, ry, w, h);
  function hang(i, file){
    const mat = frameMats[i]; if(!mat || mat.userData.file === file) return; mat.userData.file = file;
    loader.load(file, t => {
      if(mat.userData.file !== file) return t.dispose();
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
      const ar = t.image.width / t.image.height, want = mat.userData.ar || FW / FH; // trim to fill the frame
      if(ar > want){ t.repeat.set(want / ar, 1); t.offset.set((1 - want / ar) / 2, 0); } else { t.repeat.set(1, ar / want); t.offset.set(0, (1 - ar / want) / 2); }
      if(mat.map) mat.map.dispose(); mat.map = t; mat.color.set('#ffffff'); mat.needsUpdate = true;
    }, undefined, () => console.info('Hallway picture not found:', file));
  }
  const pictures = picList.map(src => typeof src === 'string' ? src : src && src.file).filter(Boolean);
  let snapIds = null;
  async function hangSnapshots(){
    let snaps = [];
    try{ if(window.Snaps){ const ids = await Snaps.ids(); if(ids === snapIds) return; snapIds = ids; snaps = await Snaps.recent(frameMats.length); } }catch(e){}
    // newest snapshots first (the hallway's own frames, then round the maze), the rest topped up with pictures
    const pool = [...new Set([...pictures, ...(window.UPBYERE_SCENES || []).map(s => s && s.file && 'scenes/' + s.file).filter(Boolean)])];
    frameMats.forEach((_, i) => { const f = i < snaps.length ? snaps[i].url : pool[(i - snaps.length) % pool.length]; if(f) hang(i, f); });
  }
  hangSnapshots(); const snapTimer = setInterval(() => { if(running) hangSnapshots(); else clearInterval(snapTimer); }, 60000);

  // a mirror by the door: shows your camera once you've knocked
  const AN = office.anchors;
  const mirrorGroup = new THREE.Group(); mirrorGroup.position.set(AN.mirror.x, AN.mirror.y, AN.mirror.z); mirrorGroup.rotation.y = AN.mirror.ry; section.add(mirrorGroup);
  const rim = add(new THREE.TorusGeometry(1, .05, 12, 48), M.frame, 0, 0, 0, 0, 0, 0, mirrorGroup); rim.scale.set(.3, .4, .5);
  const mirrorMat = new THREE.MeshStandardMaterial({ color: '#7d8a8a', roughness: .15, metalness: .9 });
  add(new THREE.CircleGeometry(1, 48), mirrorMat, 0, 0, .01, 0, 0, 0, mirrorGroup).scale.set(.29, .39, 1);

  // the TV: shows the website's landing page; walk up to use it
  const tvConf = Object.assign({ url: 'https://www.happyendingagency.co.uk/', title: 'Happy Ending Agency', image: '', embed: false }, conf.tv || {});
  const TV_W = 1.5, TV_H = .844;
  const tvGroup = new THREE.Group(); tvGroup.position.set(AN.tv.x, AN.tv.y, AN.tv.z); tvGroup.rotation.y = AN.tv.ry; section.add(tvGroup);
  add(new THREE.BoxGeometry(TV_W + .1, TV_H + .1, .06), new THREE.MeshStandardMaterial({ color: '#111', roughness: .3, metalness: .4 }), 0, 0, 0, 0, 0, 0, tvGroup);
  const tvMat = new THREE.MeshBasicMaterial({ map: paint(1024, 576, (c, w, h) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    c.textAlign = 'center'; c.fillStyle = '#f2b740'; c.font = '700 64px system-ui, sans-serif'; c.fillText(tvConf.title || 'Website', w / 2, h / 2);
  }), toneMapped: false });
  add(new THREE.PlaneGeometry(TV_W, TV_H), tvMat, 0, 0, .032, 0, 0, 0, tvGroup);
  if(tvConf.image) loader.load(tvConf.image, t => { // the landing page itself
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    const ar = t.image.width / t.image.height, want = TV_W / TV_H;
    if(ar > want){ t.repeat.set(want / ar, 1); t.offset.set((1 - want / ar) / 2, 0); } else { t.repeat.set(1, ar / want); t.offset.set(0, 1 - ar / want); }
    tvMat.map = t; tvMat.needsUpdate = true;
  });
  add(new THREE.SphereGeometry(.008, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3030' }), TV_W / 2 - .02, -TV_H / 2 - .03, .035, 0, 0, 0, tvGroup);

  // the arcade cabinet, running "Muddy on the Loose!", with Muddy the cocker spaniel all over it
  // the arcade pays into the hallway's points as you go (after every level): one for every 15 on the arcade,
  // so the kitchen opens partway through and both doors are open by the end of level 1-3; the rest counts towards Employee of the Month
  let arcCarry = 0;
  const game = makeGame(kind => chip(kind), s => { arcCarry += s; const n = Math.floor(arcCarry / 15); arcCarry -= n * 15; if(n > 0 && hallGame) hallGame.addPoints(n, '🕹️'); });
  const gameTex = new THREE.CanvasTexture(game.canvas); gameTex.colorSpace = THREE.SRGBColorSpace; gameTex.magFilter = THREE.NearestFilter; gameTex.minFilter = THREE.LinearFilter;
  const CW = .78, CD = .70;
  const arcade = new THREE.Group(); arcade.position.set(AN.arcade.x, 0, AN.arcade.z); arcade.rotation.y = AN.arcade.ry; section.add(arcade);
  // side profile, back to front (d) and up (y): kick plate, control panel, screen leaning back, marquee
  const PROF = [[0, 0], [.62, 0], [.62, .9], [.70, .96], [.70, 1.03], [.46, 1.09], [.38, 1.58], [.62, 1.62], [.62, 1.88], [.10, 1.88], [0, 1.78]];
  const profShape = new THREE.Shape(PROF.map(([d, y]) => new THREE.Vector2(d, y)));
  const toCab = g => { g.rotateY(-Math.PI / 2); g.translate(0, 0, -CD / 2); return g; }; // shape (d, y) -> cabinet (z, y)
  const cabMat = new THREE.MeshStandardMaterial({ color: '#2a1446', roughness: .55, metalness: .15 });
  const body = new THREE.Mesh(toCab(new THREE.ExtrudeGeometry(profShape, { depth: CW - .004, bevelEnabled: false })), cabMat);
  body.position.x = (CW - .004) / 2; arcade.add(body);
  // art: painted again once the cartoon font has loaded
  const art = (w, h, draw) => { const t = paint(w, h, draw); fontsReady.then(() => { const k = t.image.getContext('2d'); k.clearRect(0, 0, w, h); draw(k, w, h); t.needsUpdate = true; }); return t; };
  const rays = (c, cx, cy, n, r, a, b) => { for(let i = 0; i < n; i++){ c.fillStyle = i % 2 ? a : b; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, r, i / n * Math.PI * 2, (i + 1) / n * Math.PI * 2); c.closePath(); c.fill(); } };
  const paper = (c, x, y, w, rot) => { c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = '#fff'; c.strokeStyle = '#22140a'; c.lineWidth = 4; c.beginPath(); c.rect(-w / 2, -w * .65, w, w * 1.3); c.fill(); c.stroke(); c.fillStyle = '#9ab'; for(let i = 0; i < 4; i++) c.fillRect(-w * .35, -w * .4 + i * w * .25, w * (i === 3 ? .4 : .7), 3); c.restore(); };
  const plane2 = (c, x, y, s, rot) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.fillStyle = '#fff'; c.strokeStyle = '#22140a'; c.lineWidth = 3; c.beginPath(); c.moveTo(-30, 0); c.lineTo(30, -12); c.lineTo(10, 16); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(30, -12); c.lineTo(-2, 6); c.lineTo(10, 16); c.stroke(); c.restore(); };
  // Muddy's favourite foods, for the art: kale, broccoli and chicken
  const greens = (c, x, y, s, rot, broc) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.strokeStyle = '#22140a'; c.lineWidth = 4;
    if(broc){ c.fillStyle = '#9ed36a'; c.beginPath(); c.roundRect(-8, 0, 16, 34, 6); c.fill(); c.stroke(); c.fillStyle = '#2f8f3a'; for(const [a, b, r] of [[-14, -4, 14], [6, -10, 16], [16, 4, 12], [-2, 4, 12]]){ c.beginPath(); c.arc(a, b, r, 0, Math.PI * 2); c.fill(); c.stroke(); } }
    else { c.fillStyle = '#3f9a3a'; c.beginPath(); c.moveTo(0, 36); for(let i = 0; i <= 10; i++){ const a = Math.PI + i / 10 * Math.PI, r = i % 2 ? 22 : 32; c.lineTo(Math.cos(a) * r * .7, Math.sin(a) * r); } c.closePath(); c.fill(); c.stroke(); c.strokeStyle = '#a6e07a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 36); c.lineTo(0, -22); c.stroke(); }
    c.restore(); };
  const drumstick = (c, x, y, s, rot) => { c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.strokeStyle = '#22140a'; c.lineWidth = 4;
    c.fillStyle = '#f1e6d0'; c.beginPath(); c.roundRect(12, -5, 26, 10, 5); c.fill(); c.stroke(); c.beginPath(); c.arc(40, -6, 6, 0, Math.PI * 2); c.arc(40, 6, 6, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#c9782e'; c.beginPath(); c.ellipse(-4, 0, 24, 17, 0, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillStyle = '#e8a65c'; c.beginPath(); c.ellipse(-10, -6, 8, 5, -.4, 0, Math.PI * 2); c.fill(); c.restore(); };
  const sideArt = flip => art(512, 1376, (c, w, h) => {
    const X = x => flip ? w - x : x, dir = flip ? -1 : 1;
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#4a1f80'); g.addColorStop(.55, '#2c1250'); g.addColorStop(1, '#170828'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.save(); c.globalAlpha = .55; rays(c, X(250), 1010, 28, 900, '#5a2a96', '#3a1866'); c.restore();
    const glow = c.createRadialGradient(X(250), 1010, 20, X(250), 1010, 360); glow.addColorStop(0, 'rgba(255,140,60,.75)'); glow.addColorStop(1, 'rgba(255,90,60,0)'); c.fillStyle = glow; c.fillRect(0, 600, w, 776);
    // speed lines behind the dog
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineCap = 'round';
    for(const [y, len, lw] of [[940, 150, 8], [990, 210, 10], [1050, 120, 7], [1100, 180, 9], [1150, 90, 6]]){ c.lineWidth = lw; c.beginPath(); c.moveTo(X(20), y); c.lineTo(X(20 + len), y); c.stroke(); }
    greens(c, X(70), 860, 1.6, -.5 * dir); greens(c, X(40), 1180, 1.3, .6 * dir, true); drumstick(c, X(120), 770, 1.4, .3 * dir);
    drawMuddy(c, X(262), 1190, 2.4, { dir, phase: .9, outline: 6 });
    bigText(c, TITLE[0], X(250), 700, 120, { rotate: -.07 * dir, top: '#ffe2b8', bottom: '#c9783e' });
    bigText(c, TITLE[1], X(240), 800, 58, { rotate: -.07 * dir });
    // a lead, flying loose, and the food up by the screen
    c.strokeStyle = '#d22b2b'; c.lineWidth = 9; c.beginPath(); c.moveTo(X(60), 300); c.bezierCurveTo(X(220), 200, X(120), 470, X(330), 420); c.stroke(); c.lineWidth = 7; c.beginPath(); c.ellipse(X(60), 290, 30, 20, .3, 0, Math.PI * 2); c.stroke();
    drumstick(c, X(380), 300, 1.8, -.3 * dir); greens(c, X(260), 520, 1.5, .2 * dir); greens(c, X(110), 560, 1.2, -.3 * dir, true);
    // top band and the stripes at the bottom
    c.fillStyle = '#ff6b3d'; c.fillRect(0, 0, w, 26); c.fillStyle = '#ffd23f'; c.fillRect(0, 26, w, 12);
    for(let i = 0; i < 9; i++){ const sx = X(90 + i * 42), sy = 100 + (i % 2) * 40; c.fillStyle = '#fff27a'; c.beginPath(); for(let k = 0; k < 8; k++){ const r = k % 2 ? 5 : 14, a = k / 8 * Math.PI * 2; c.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); } c.fill(); }
    for(const [y, col] of [[1270, '#ff4fa0'], [1300, '#ff6b3d'], [1330, '#ffd23f']]){ c.fillStyle = col; c.save(); c.beginPath(); c.moveTo(0, y + 40); c.lineTo(w, y - 30); c.lineTo(w, y - 10); c.lineTo(0, y + 60); c.fill(); c.restore(); }
  });
  for(const flip of [false, true]){
    const t = sideArt(flip); t.repeat.set((flip ? -1 : 1) / CD, 1 / 1.88); t.offset.set(flip ? 1 : 0, 0);
    const m = new THREE.Mesh(toCab(new THREE.ShapeGeometry(profShape)), new THREE.MeshStandardMaterial({ map: t, roughness: .5, side: THREE.DoubleSide, emissive: new THREE.Color('#ffffff'), emissiveMap: t, emissiveIntensity: .22 }));
    m.position.x = flip ? CW / 2 + .001 : -CW / 2 - .001; if(flip) m.scale.x = -1;
    arcade.add(m);
  }
  // glowing T-moulding round both side edges
  const neon = new THREE.MeshBasicMaterial({ color: '#ff7a3d' });
  for(const sx of [-1, 1]) PROF.forEach(([d0, y0], i) => {
    const [d1, y1] = PROF[(i + 1) % PROF.length], len = Math.hypot(d1 - d0, y1 - y0);
    const m = add(new THREE.BoxGeometry(.022, len + .02, .022), neon, sx * (CW / 2 + .004), (y0 + y1) / 2, (d0 + d1) / 2 - CD / 2, 0, 0, 0, arcade);
    m.rotation.x = Math.atan2(d1 - d0, y1 - y0);
  });
  const face = (w, h, tex, x, y, z, rx, basic) => add(new THREE.PlaneGeometry(w, h), basic ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: tex, roughness: .45, emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: .25 }), x, y, z, rx, 0, 0, arcade);
  // marquee, lit from behind
  const marquee = art(1024, 342, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ff8a3d'); g.addColorStop(1, '#ff3f8e'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.save(); c.globalAlpha = .35; rays(c, 170, 230, 24, 900, '#ffd23f', 'rgba(255,255,255,0)'); c.restore();
    drawMuddy(c, 190, 330, 1.7, { phase: .6, outline: 7 });
    bigText(c, TITLE[0], 660, 170, 150, { rotate: -.04, top: '#ffe2b8', bottom: '#c9783e' });
    bigText(c, TITLE[1], 660, 285, 92, { rotate: -.04 });
    for(let x = 22; x < w; x += 44) for(const y of [14, h - 14]){ c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill(); }
  });
  face(CW, .26, marquee, 0, 1.75, .62 - CD / 2 + .002, 0, true);
  // screen bezel and the game screen, leaning back with the cabinet
  const tilt = -Math.atan2(.08, .49), sN = new THREE.Vector3(0, -Math.sin(tilt), Math.cos(tilt)), sC = new THREE.Vector3(0, 1.335, .42 - CD / 2);
  const bezel = art(512, 332, (c, w, h) => {
    c.fillStyle = '#140a20'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#ff6b3d'; c.lineWidth = 6; c.beginPath(); c.roundRect(10, 10, w - 20, h - 20, 18); c.stroke();
    c.strokeStyle = '#ffd23f'; c.lineWidth = 2; c.beginPath(); c.roundRect(20, 20, w - 40, h - 40, 12); c.stroke();
    c.font = `13px ${PIXEL_FONT}`; c.textAlign = 'center'; c.fillStyle = '#ffd23f'; c.fillText('1 PLAYER · FREE PLAY', w / 2, h - 26);
  });
  const bz = face(.72, .47, bezel, 0, 0, 0, tilt); bz.position.copy(sC).addScaledVector(sN, .003);
  const scr = add(new THREE.PlaneGeometry(.5, .375), new THREE.MeshBasicMaterial({ map: gameTex, toneMapped: false }), 0, 0, 0, tilt, 0, 0, arcade); scr.position.copy(sC).addScaledVector(sN, .006).add(new THREE.Vector3(0, .02, 0));
  // control panel with a joystick and buttons
  const panelAng = -Math.PI / 2 + Math.atan2(.06, .24), cpanel = new THREE.Group(); cpanel.position.set(0, 1.06, .58 - CD / 2); cpanel.rotation.x = panelAng; arcade.add(cpanel);
  const panelArt = art(512, 162, (c, w, h) => {
    c.fillStyle = '#1e0e36'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ff6b3d'; c.fillRect(0, h - 22, w, 10); c.fillStyle = '#ffd23f'; c.fillRect(0, h - 12, w, 12);
    c.fillStyle = '#ffd23f'; c.font = `12px ${PIXEL_FONT}`; c.textAlign = 'center';
    c.fillText('◀ RUN ▶', 125, 128); c.fillText('JUMP', 322, 128); c.fillText('BARK!', 428, 128);
    c.fillStyle = 'rgba(255,255,255,.12)'; for(const [x, y] of [[40, 40], [470, 36], [200, 30]]){ c.beginPath(); c.arc(x, y, 10, 0, Math.PI * 2); c.fill(); for(const [dx, dy] of [[-12, -12], [0, -17], [12, -12]]){ c.beginPath(); c.arc(x + dx, y + dy, 5, 0, Math.PI * 2); c.fill(); } }
  });
  add(new THREE.PlaneGeometry(CW - .01, .247), new THREE.MeshStandardMaterial({ map: panelArt, roughness: .5 }), 0, 0, .002, 0, 0, 0, cpanel);
  add(new THREE.CylinderGeometry(.04, .045, .015, 20), new THREE.MeshStandardMaterial({ color: '#111', roughness: .4 }), -.19, .01, .008, Math.PI / 2, 0, 0, cpanel);
  add(new THREE.CylinderGeometry(.009, .009, .08, 8), M.brass, -.19, .01, .05, Math.PI / 2, 0, 0, cpanel);
  add(new THREE.SphereGeometry(.03, 16, 12), new THREE.MeshStandardMaterial({ color: '#e63946', roughness: .3 }), -.19, .01, .095, 0, 0, 0, cpanel);
  [['#ffd23f', .08], ['#3d7dd8', .21]].forEach(([col, x]) => add(new THREE.CylinderGeometry(.028, .028, .022, 18), new THREE.MeshStandardMaterial({ color: col, roughness: .3, emissive: new THREE.Color(col), emissiveIntensity: .25 }), x, .015, .011, Math.PI / 2, 0, 0, cpanel));
  // coin door: what else would it take round here
  const kick = art(512, 590, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2c1250'); g.addColorStop(1, '#170828'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.save(); c.globalAlpha = .4; rays(c, w / 2, 250, 20, 500, '#4a2380', 'rgba(0,0,0,0)'); c.restore();
    c.fillStyle = '#6d6a78'; c.strokeStyle = '#22140a'; c.lineWidth = 5; c.beginPath(); c.roundRect(w / 2 - 110, 110, 220, 270, 14); c.fill(); c.stroke();
    c.fillStyle = '#8f8c9a'; c.beginPath(); c.roundRect(w / 2 - 96, 124, 192, 242, 10); c.fill();
    for(const x of [w / 2 - 46, w / 2 + 46]){ c.fillStyle = '#22140a'; c.beginPath(); c.roundRect(x - 26, 160, 52, 70, 8); c.fill(); c.fillStyle = '#ff6b3d'; c.shadowColor = '#ff6b3d'; c.shadowBlur = 16; c.fillRect(x - 4, 172, 8, 46); c.shadowBlur = 0; }
    c.fillStyle = '#22140a'; c.font = `15px ${PIXEL_FONT}`; c.textAlign = 'center'; c.fillText('INSERT', w / 2, 272); c.fillText('COFFEE', w / 2, 296);
    c.fillStyle = '#5a5866'; c.beginPath(); c.arc(w / 2, 336, 12, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffd23f'; c.font = `22px ${TITLE_FONT}`; c.fillText("THE HAPPY ROOMS ARCADE", w / 2, 450);
    for(const [y, col] of [[500, '#ff4fa0'], [530, '#ff6b3d'], [560, '#ffd23f']]){ c.fillStyle = col; c.fillRect(0, y, w, 18); }
  });
  face(CW - .004, .9, kick, 0, .45, .62 - CD / 2 + .002, 0);
  // the water cooler
  const cooler = new THREE.Group(); cooler.position.set(AN.cooler.x, 0, AN.cooler.z); cooler.rotation.y = AN.cooler.ry; section.add(cooler); // by the door, on the left
  add(new THREE.BoxGeometry(.34, .95, .34), M.plastic, 0, .475, 0, 0, 0, 0, cooler);
  add(new THREE.BoxGeometry(.26, .2, .02), new THREE.MeshStandardMaterial({ color: '#cfcab8', roughness: .5 }), 0, .72, .171, 0, 0, 0, cooler);
  add(new THREE.BoxGeometry(.03, .04, .05), new THREE.MeshStandardMaterial({ color: '#3d7dd8' }), -.06, .77, .19, 0, 0, 0, cooler);
  add(new THREE.BoxGeometry(.03, .04, .05), new THREE.MeshStandardMaterial({ color: '#e63946' }), .06, .77, .19, 0, 0, 0, cooler);
  add(new THREE.BoxGeometry(.24, .02, .1), new THREE.MeshStandardMaterial({ color: '#8d8a80', roughness: .4 }), 0, .565, .2, 0, 0, 0, cooler);
  add(new THREE.CylinderGeometry(.14, .14, .44, 32), new THREE.MeshStandardMaterial({ color: '#a9d8ff', roughness: .08, metalness: .1, transparent: true, opacity: .45 }), 0, 1.18, 0, 0, 0, 0, cooler);
  add(new THREE.CylinderGeometry(.13, .13, .32, 32), new THREE.MeshStandardMaterial({ color: '#4ea7ea', roughness: .1, transparent: true, opacity: .5 }), 0, 1.13, 0, 0, 0, 0, cooler);
  add(new THREE.CylinderGeometry(.045, .045, .34, 16), new THREE.MeshStandardMaterial({ color: '#f6f4ee', roughness: .4, transparent: true, opacity: .85 }), .2, .72, .1, 0, 0, 0, cooler); // cup tube

  const wrapX = x => x; // (there used to be endless copies of the hallway side by side)

  // the meeting room behind your door, with the live meeting on its far wall
  const roomBox = add(new THREE.BoxGeometry(6, 3.2, 6.2), M.room, 0, 1.6, -3.1, 0, 0, 0, scene);
  // the portal: with the 3D boardroom running, everything seen through the door is that room, drawn from where you stand
  // (alpha 0 marks these pixels, so the retro pass leaves the boardroom's own colours alone)
  const portalMat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { tex: { value: null }, res: { value: new THREE.Vector2(1, 1) } },
    vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tex; uniform vec2 res; void main(){ gl_FragColor = vec4(texture2D(tex, gl_FragCoord.xy / res).rgb, 1.0);\n#include <colorspace_fragment>\ngl_FragColor.a = 0.0; }' });
  let portal = null, portalFrom = null; // { tex, live }; the hallway door it's seen through (null: the office door)
  const screenMat = new THREE.MeshBasicMaterial({ color: '#000', toneMapped: false });
  const screenMesh = add(new THREE.PlaneGeometry(1, 1), screenMat, 0, 1.6, -5.6, 0, 0, 0, scene);
  const roomLight = new THREE.PointLight('#ffd9a0', 0, 8, 1.6); roomLight.position.set(0, 2.4, -3); scene.add(roomLight);
  const roomGlow = { intensity: 0 };

  // the cup and the water (only at your own cooler)
  const tapPos = cooler.localToWorld(new THREE.Vector3(-.06, .75, .2));
  const cupGroup = new THREE.Group(); cupGroup.visible = false; scene.add(cupGroup);
  const cupHome = cooler.localToWorld(new THREE.Vector3(-.06, .576, .2));
  add(new THREE.CylinderGeometry(.035, .026, .085, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#f7f5ee', roughness: .6, side: THREE.DoubleSide }), 0, .0425, 0, 0, 0, 0, cupGroup);
  add(new THREE.CircleGeometry(.026, 24), new THREE.MeshStandardMaterial({ color: '#f0eee6' }), 0, .002, 0, -Math.PI / 2, 0, 0, cupGroup);
  const waterMat = new THREE.MeshStandardMaterial({ color: '#58aef0', roughness: .05, transparent: true, opacity: .75 });
  const water = add(new THREE.CylinderGeometry(.032, .026, 1, 24), waterMat, 0, .001, 0, 0, 0, 0, cupGroup); water.scale.y = .001;
  // the red tap pours red wine, into a proper glass
  const tapPosRed = cooler.localToWorld(new THREE.Vector3(.06, .75, .2)), glassHome = cooler.localToWorld(new THREE.Vector3(.06, .576, .2));
  const glassGroup = new THREE.Group(); glassGroup.visible = false; scene.add(glassGroup);
  const glassMat = new THREE.MeshStandardMaterial({ color: '#eef6ff', roughness: .05, metalness: .1, transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false });
  add(new THREE.LatheGeometry([[0, .07], [.02, .072], [.032, .085], [.036, .11], [.034, .135], [.03, .152]].map(([r, y]) => new THREE.Vector2(r, y)), 28), glassMat, 0, 0, 0, 0, 0, 0, glassGroup); // bowl
  add(new THREE.CylinderGeometry(.0045, .0045, .066, 10), glassMat, 0, .037, 0, 0, 0, 0, glassGroup);   // stem
  add(new THREE.CylinderGeometry(.028, .03, .004, 24), glassMat, 0, .002, 0, 0, 0, 0, glassGroup);      // foot
  const wineMat = new THREE.MeshStandardMaterial({ color: '#7a0f22', roughness: .08, transparent: true, opacity: .92 });
  const wine = add(new THREE.CylinderGeometry(.035, .018, 1, 24), wineMat, 0, .074, 0, 0, 0, 0, glassGroup); wine.scale.y = .001;
  const streamMat = new THREE.MeshStandardMaterial({ color: '#58aef0', roughness: .05, transparent: true, opacity: .8 });
  const stream = add(new THREE.CylinderGeometry(.004, .004, 1, 8), streamMat, tapPos.x, 0, tapPos.z, 0, 0, 0, scene); stream.visible = false;
  const bubbles = [];
  for(let i = 0; i < 7; i++){ const b = add(new THREE.SphereGeometry(.012 + Math.random() * .012, 10, 8), new THREE.MeshStandardMaterial({ color: '#dff1ff', transparent: true, opacity: .8 }), 0, 0, 0, 0, 0, 0, scene); b.visible = false; bubbles.push(b); }
  const bottleBase = cooler.localToWorld(new THREE.Vector3(0, .97, 0));

  /* ---------- stuff lying about that you can jump over (an easter egg: points for every one you clear) ----------
     x, z: centre in this hallway's coordinates; w (along x), d (along z), h: its size */
  const OBST = office.obstacles; // just a couple, now: a filing cabinet on its back by the stationery, a bucket by the toilets
  {
    const cabTex = paint(256, 128, (c, w, h) => {
      c.fillStyle = '#b9b29a'; c.fillRect(0, 0, w, h);
      for(let i = 0; i < 3; i++){ const x = 8 + i * 82; c.fillStyle = '#cbc4ab'; c.fillRect(x, 10, 76, h - 20); c.strokeStyle = '#857e68'; c.lineWidth = 3; c.strokeRect(x, 10, 76, h - 20); c.fillStyle = '#6d6754'; c.fillRect(x + 28, h / 2 - 4, 20, 8); c.fillStyle = '#fff'; c.fillRect(x + 30, 22, 16, 10); }
    });
    const signTex = paint(128, 220, (c, w, h) => {
      c.fillStyle = '#ffd21f'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#22140a'; c.beginPath(); c.moveTo(w / 2, 20); c.lineTo(w - 22, 92); c.lineTo(22, 92); c.closePath(); c.fill();
      c.fillStyle = '#ffd21f'; c.font = '900 50px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('!', w / 2, 86);
      c.fillStyle = '#22140a'; c.font = '800 21px Arial, sans-serif'; c.fillText('CAUTION', w / 2, 128); c.font = '700 17px Arial, sans-serif'; c.fillText('WET', w / 2, 160); c.fillText('FLOOR', w / 2, 182);
    });
    const boxTex = paint(128, 128, (c, w, h) => { c.fillStyle = '#b98a52'; c.fillRect(0, 0, w, h); for(let i = 0; i < 900; i++){ c.fillStyle = `rgba(90,60,25,${rnd() * .15})`; c.fillRect(rnd() * w, rnd() * h, 2, 1); } c.fillStyle = '#d8b27a'; c.fillRect(w / 2 - 9, 0, 18, h); c.fillStyle = '#7a3a1a'; c.font = '800 16px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('FRAGILE', w / 2 + 2, h - 18); });
    const paper = new THREE.MeshStandardMaterial({ color: '#f4f1e8', roughness: .9, side: THREE.DoubleSide });
    for(const o of OBST){
      if(o.kind === 'cabinet'){ // a filing cabinet that's fallen on its back, papers everywhere
        add(new THREE.BoxGeometry(o.w, o.h, o.d), [M.trim, M.trim, new THREE.MeshStandardMaterial({ map: cabTex, roughness: .6 }), M.trim, M.trim, M.trim], o.x, o.h / 2, o.z);
        for(let i = 0; i < 6; i++) add(new THREE.PlaneGeometry(.21, .3), paper, o.x + (rnd() - .5) * 1.6, .004 + i * .001, o.z + (rnd() - .5) * 1.1, -Math.PI / 2, 0, rnd() * 3);
      }
      if(o.kind === 'sign'){ // an A-frame wet-floor sign by a puddle
        const sm = new THREE.MeshStandardMaterial({ map: signTex, roughness: .5 });
        for(const sd of [-1, 1]) add(new THREE.BoxGeometry(o.w, .58, .012), [M.trim, M.trim, M.trim, M.trim, sm, sm], o.x, .285, o.z + sd * .07, sd * .25, 0, 0);
        add(new THREE.CircleGeometry(.42, 24), new THREE.MeshStandardMaterial({ color: '#9fc7d8', roughness: .05, metalness: .2, transparent: true, opacity: .45 }), o.x - .25, .003, o.z + .15, -Math.PI / 2);
      }
      if(o.kind === 'box') add(new THREE.BoxGeometry(o.w, o.h, o.d), new THREE.MeshStandardMaterial({ map: boxTex, roughness: .9 }), o.x, o.h / 2, o.z, 0, .3, 0);
      if(o.kind === 'bucket' && !o.own){ // (office.js builds its own now: one you can kick about)
        add(new THREE.CylinderGeometry(.16, .13, o.h, 18, 1, true), new THREE.MeshStandardMaterial({ color: '#3d7dd8', roughness: .45, side: THREE.DoubleSide }), o.x, o.h / 2, o.z);
        add(new THREE.CircleGeometry(.15, 18), new THREE.MeshStandardMaterial({ color: '#7a8a7a', roughness: .1 }), o.x, o.h - .06, o.z, -Math.PI / 2);
        add(new THREE.TorusGeometry(.16, .006, 6, 24, Math.PI), M.steel, o.x, o.h, o.z, 0, 0, 0);
      }
    }
  }

  function chip(kind){ // arcade bleeps (only while you're playing)
    if(activity !== 'arcade' || !soundOn) return;
    const a = SFX.ctx(); if(!a) return; const t = a.currentTime;
    const tone = (f0, f1, dur, type = 'square', vol = .05, at = 0) => { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(f1, t + at + dur); g.gain.setValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(.0001, t + at + dur); o.connect(g).connect(a.destination); o.start(t + at); o.stop(t + at + dur + .02); };
    if(kind === 'jump') tone(520, 900, .09);
    if(kind === 'point') tone(1200, 1500, .06, 'square', .04);
    if(kind === 'start'){ tone(523, 523, .08, 'square', .05, 0); tone(659, 659, .08, 'square', .05, .09); tone(784, 784, .14, 'square', .05, .18); }
    if(kind === 'crash'){ tone(220, 50, .35, 'sawtooth', .07); tone(160, 40, .4, 'square', .05, .05); }
    if(kind === 'stomp'){ tone(300, 900, .08, 'square', .05); tone(900, 1300, .06, 'square', .04, .07); }
    if(kind === 'bark'){ tone(420, 180, .09, 'sawtooth', .08); tone(380, 160, .1, 'sawtooth', .07, .13); }
    if(kind === 'boing'){ tone(180, 700, .22, 'sine', .07); }
    if(kind === 'splash'){ tone(900, 200, .15, 'triangle', .04); }
    if(kind === 'zoom'){ [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, .07, 'square', .045, i * .06)); }
    if(kind === 'clear'){ [784, 988, 1175, 1568].forEach((f, i) => tone(f, f, .1, 'square', .05, i * .1)); }
  }

  /* ---------- walking about and looking around ---------- */
  const START = office.spawn;
  // back in from the street: just inside the glass doors, facing into reception
  const fromStreet = (() => { try{ const v = sessionStorage.getItem('hq-back-from-street') === '1'; sessionStorage.removeItem('hq-back-from-street'); return v; }catch(e){ return false; } })();
  const player = fromStreet && office.glassIn ? { ...office.glassIn } : { x: START.x, z: START.z, heading: 0 };
  let look = { yaw: 0, pitch: 0 }, target = { yaw: 0, pitch: 0 }, walking = 0;
  let mode = 'idle';      // idle | knocking | waiting | entering   (your knock)
  let activity = null;    // null | 'tv' | 'arcade'                  (what you're doing while you wait)
  let cine = null;        // when set, the camera follows this instead of you
  const LIMIT_YAW = .6, LIMIT_PITCH = 1.2; // look nearly straight up or down
  const keys = new Set(), stick = { f: 0, turn: 0 }, gpad = { f: 0, turn: 0, was: [] };
  /* ---------- a console controller: left stick walks (and turns), right stick looks, A jumps, B crouches,
     X uses things (or knocks), right trigger or RB flicks a business card, Start / B gets you out of things ---------- */
  function pollPad(dt){
    const g = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find(x => x && x.connected); if(!g){ gpad.f = gpad.turn = 0; return; }
    const ax = i => { const v = g.axes[i] || 0; return Math.abs(v) < .18 ? 0 : v; };
    const btn = i => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > .5));
    const press = i => { const now = btn(i), was = gpad.was[i]; gpad.was[i] = now; return now && !was; };
    const up = btn(12), down = btn(13);
    gpad.f = -ax(1) + (up ? 1 : 0) - (down ? 1 : 0); gpad.turn = -ax(0) + (btn(14) ? 1 : 0) - (btn(15) ? 1 : 0);
    const A = press(0), B = press(1), X = press(2), Y = press(3), RT = press(7) || press(5), start = press(9);
    if(lobby && lobby.busy()){ if(B || start) lobby.close(); return; }
    if(activity === 'arcade'){ // stick or d-pad to run (up and down too, for ladders, ducking and the top-down games), A to jump (hold for higher), B or X to bark
      const lx = ax(0), l = lx < -.3 || btn(14), r = lx > .3 || btn(15);
      if(l !== gpad.l){ gpad.l = l; game.input('left', l); } if(r !== gpad.r){ gpad.r = r; game.input('right', r); }
      const j = btn(0); if(j !== gpad.j){ gpad.j = j; game.input('jump', j); }
      const u = up || ax(1) < -.5, dn = down || ax(1) > .5;
      if(u !== gpad.u){ gpad.u = u; game.input('up', u); } if(dn !== gpad.d){ gpad.d = dn; game.input('down', dn); }
      if(B || X) game.input('bark', true);
      if(start || Y) closeActivity(); return;
    }
    if(activity === 'water'){ if(A || X) pour('water'); if(Y) pour('wine'); if(B || start) closeActivity(); return; }
    if(activity){ if(B || start) closeActivity(); return; }
    if(mode === 'entering' || cine) return;
    const rx = ax(2), ry = ax(3);
    if(rx || ry){ player.heading -= rx * 2.4 * dt; target.pitch = look.pitch = Math.max(-1.45, Math.min(1.45, look.pitch - ry * 1.8 * dt)); target.yaw = look.yaw = 0; }
    if(A) startJump();
    if(B) toggleCrouch();
    if(X) useAction();
    if(RT){ aimDot(); throwAction(null); }
    if(A || B || X || RT || rx || ry || gpad.f || gpad.turn) hideHintSoon();
  }
  /* "use" without the mouse (E or Enter on the keyboard, X on a controller): get up from a chair, drink or eat what you're holding,
     or use / knock on whatever's in front of you (else sit down at the kitchen table if you're beside a chair) */
  function useAction(){
    if(mode === 'entering' || cine || activity) return;
    if(hallGame && hallGame.seated){ hallGame.keyE(); return; }
    if(lobby && lobby.seated()){ lobby.stand(); return; }
    if(canConsume()){ hallGame.consume(); return; }
    const n = nearestThing(); if(n === 'door'){ knock(); return; } if(n){ use(n); return; }
    const h = pickCentre(); if(h === 'door'){ knock(); return; } if(h){ use(h); return; }
    if(lobby){ const p = pick(null); if(p === 'lobby'){ use(p); return; } const st = lobby.nearSeat(); if(st >= 0){ lobby.sit(st); return; } }
    if(hallGame) hallGame.keyE();
  }
  // aiming from the keyboard or a controller throws at the middle of the screen: show the dot there for a moment
  let aimT = 0; function aimDot(){ if(locked() || touchFirst) return; $h('hallCross').hidden = false; clearTimeout(aimT); aimT = setTimeout(() => { if(!locked()) $h('hallCross').hidden = true; }, 2500); target.yaw = look.yaw = 0; }
  function pickCentre(){ ndc.set(0, 0); ray.setFromCamera(ndc, camera); const hits = ray.intersectObjects([doorPivot, tvGroup, arcade, cooler, mirrorGroup], true); if(!hits.length) return null; let o = hits[0].object; while(o && o !== doorPivot && o !== tvGroup && o !== arcade && o !== cooler && o !== mirrorGroup) o = o.parent; return o === doorPivot ? 'door' : o === tvGroup ? 'tv' : o === arcade ? 'arcade' : o === cooler ? 'water' : o === mirrorGroup ? 'mirror' : null; }
  const LOOKKEYS = { PageUp: 'lookUp', KeyR: 'lookUp', PageDown: 'lookDown', KeyF: 'lookDown' };
  const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  const typing = e => e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
  addEventListener('keydown', e => {
    if(!running || typing(e) || booth || (lobby && lobby.busy())) return;
    if(activity === 'arcade'){
      if(e.code === 'Escape'){ closeActivity(); return; }
      if(e.repeat) { e.preventDefault(); return; }
      if(['Space', 'Enter'].includes(e.code)){ e.preventDefault(); game.input('jump', true); }
      if(['ArrowUp', 'KeyW'].includes(e.code)){ e.preventDefault(); game.input('up', true); }
      if(['ArrowLeft', 'KeyA'].includes(e.code)){ e.preventDefault(); game.input('left', true); }
      if(['ArrowRight', 'KeyD'].includes(e.code)){ e.preventDefault(); game.input('right', true); }
      if(['ArrowDown', 'KeyS'].includes(e.code)){ e.preventDefault(); game.input('down', true); }
      if(['KeyX', 'KeyB', 'KeyE', 'ShiftLeft', 'ShiftRight'].includes(e.code)){ e.preventDefault(); game.input('bark', true); }
      return;
    }
    if(activity === 'tv'){ if(e.code === 'Escape') closeActivity(); return; }
    if(activity === 'water'){
      if(e.code === 'Escape') closeActivity();
      else if(['ArrowLeft', 'KeyA', 'KeyE', 'Space', 'Enter'].includes(e.code)){ e.preventDefault(); pour('water'); }
      else if(['ArrowRight', 'KeyD'].includes(e.code)){ e.preventDefault(); pour('wine'); }
      return;
    }
    if(activity === 'mirror'){ if(e.code === 'Escape') closeActivity(); return; }
    if(activity === 'focus'){ if(e.code === 'Escape') closeActivity(); else if(focusH && focusH.key && focusH.key(e, true)) e.preventDefault(); return; }
    if(mode === 'entering') return;
    if(e.code === 'Space'){ e.preventDefault(); startJump(); return; }
    if(e.code === 'KeyC' || e.code === 'ControlLeft'){ e.preventDefault(); if(!e.repeat) toggleCrouch(); return; }
    if(KEYMAP[e.code]){ keys.add(KEYMAP[e.code]); e.preventDefault(); hideHintSoon(); }
    if(e.code === 'KeyE' || e.code === 'Enter'){ e.preventDefault(); if(!e.repeat) useAction(); hideHintSoon(); }
    if(e.code === 'KeyQ' && phys && phys.holding()){ e.preventDefault(); if(!e.repeat) phys.putDown(); hideHintSoon(); } // Q: put it down
    else if(e.code === 'KeyG' || e.code === 'KeyQ'){ e.preventDefault(); if(!e.repeat){ aimDot(); throwAction(null); } hideHintSoon(); }
    if(LOOKKEYS[e.code]){ e.preventDefault(); keys.add(LOOKKEYS[e.code]); }
    if((e.code === 'BracketLeft' || e.code === 'BracketRight') && hallGame && hallGame.nib(e.code === 'BracketLeft' ? -1 : 1)) e.preventDefault();
    if(e.code === 'Home' || e.code === 'KeyV'){ e.preventDefault(); target.pitch = look.pitch = 0; target.yaw = look.yaw = 0; }
  });
  addEventListener('keyup', e => { if(LOOKKEYS[e.code]) keys.delete(LOOKKEYS[e.code]); });
  addEventListener('keyup', e => {
    if(KEYMAP[e.code]) keys.delete(KEYMAP[e.code]);
    if(activity === 'focus' && focusH && focusH.key) focusH.key(e, false);
    if(activity === 'arcade'){ // let go
      if(['Space', 'Enter'].includes(e.code)) game.input('jump', false);
      if(['ArrowUp', 'KeyW'].includes(e.code)) game.input('up', false);
      if(['ArrowLeft', 'KeyA'].includes(e.code)) game.input('left', false);
      if(['ArrowRight', 'KeyD'].includes(e.code)) game.input('right', false);
      if(['ArrowDown', 'KeyS'].includes(e.code)) game.input('down', false);
    }
  });
  addEventListener('blur', () => keys.clear());
  function walkable(x, z){ // is this spot floor you can stand on? (the office floor, or a room the game has opened)
    const v = office.cell(x, z);
    if(v === 3) return !!(hallGame && hallGame.walkable(x, z));      // the kitchen or the toilets: once they're open
    if(v === 1) return !!(hallGame && hallGame.doorway(x, z));       // a wall or furniture, or a doorway the game has opened
    return v === 0 || (v === 2 && crouch);
  }
  const ROUND = [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3], [.21, .21], [-.21, .21], [.21, -.21], [-.21, -.21]];
  function free(x, z){
    const lx = wrapX(x);
    const r = crouch ? .62 : 1; // (crawling, you're narrower: through the little door)
    if(!ROUND.every(([dx, dz]) => walkable(x + dx * r, z + dz * r))) return false;
    if(z < .55 && Math.abs(lx) < .8) return false; // keep back from the door
    if(hallGame && hallGame.blocked(lx, z)) return false;
    for(const o of OBST) if(o.h > jump.y + .05 && Math.abs(lx - o.x) < o.w / 2 + .25 && Math.abs(z - o.z) < o.d / 2 + .25) return false; // too high to step onto
    return true;
  }
  // jumping: Space (or the Jump button on phones). You can land on things and hop off again.
  const jump = { y: 0, vy: 0, air: false, cleared: new Set() };
  let jumpScore = 0, jumpBest = 0; try{ jumpBest = +localStorage.getItem('upbyere-jump-best') || 0; }catch(e){}
  const over = (o, x, z, m) => Math.abs(wrapX(x) - o.x) < o.w / 2 + m && Math.abs(z - o.z) < o.d / 2 + m;
  const groundAt = (x, z) => OBST.reduce((g, o) => over(o, x, z, .12) ? Math.max(g, o.h) : g, 0);
  // crouching: C (or the Crouch button on phones) to get down low, again to stand up
  let crouch = false, crouchT = 0;
  const eyeH = () => lobby && lobby.seated() ? 1.08 : hallGame && hallGame.seated ? 1.15 : 1.62 - .82 * crouchT;
  function toggleCrouch(on = !crouch){
    if(mode === 'entering' || activity) return;
    if(!on && crouch){ crouch = false; const room = free(player.x, player.z); crouch = true; // (no standing up in the tunnel, or wedged in the little door)
      if(!room){ if(hallGame) hallGame.say(office.lowAt(player.x, player.z) ? 'No room to stand up in here.' : 'Not enough room to stand up here.', 1600); return; } }
    crouch = on; $h('hallCrouchBtn').classList.toggle('on', crouch); hideHintSoon();
  }
  $h('hallCrouchBtn').hidden = !touchFirst;
  $h('hallCrouchBtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); toggleCrouch(); });
  function startJump(){
    if(crouch){ toggleCrouch(false); return; } // jumping from a crouch just stands you up
    if(mode === 'entering' || activity || jump.air) return;
    jump.vy = 4.3; jump.air = true; jump.cleared.clear(); startAudio(); blip(300, 520, .12, .07); hideHintSoon();
  }
  function updateJump(dt){
    const g = groundAt(player.x, player.z);
    if(jump.air || jump.y > g){
      jump.air = true; jump.vy -= 13.5 * dt; jump.y += jump.vy * dt;
      OBST.forEach((o, i) => { if(!jump.cleared.has(i) && jump.y >= o.h - .02 && over(o, player.x, player.z, .05)){ jump.cleared.add(i); scorePoints(); } });
      if(jump.y <= g){ jump.y = g; jump.vy = 0; jump.air = false; blip(140, 70, .1, .12); }
    }else jump.y = g;
  }
  // points (jumping things here, knocking things over in hallgame.js): one score
  function showScore(total, label){
    if(total > jumpBest){ jumpBest = total; try{ localStorage.setItem('upbyere-jump-best', jumpBest); }catch(e){} }
    const sc = $h('hallScore'); sc.hidden = false; sc.textContent = `🏆 ${total} pts · best ${jumpBest}`; sc.classList.remove('pop'); void sc.offsetWidth; sc.classList.add('pop');
    const f = document.createElement('div'); f.className = 'hallPlus'; f.textContent = label; hallEl.append(f); setTimeout(() => f.remove(), 1000);
  }
  function scorePoints(){
    const n = jump.cleared.size; blip(660 + n * 120, 990 + n * 120, .14, .08);
    if(hallGame){ hallGame.addPoints(10, n > 1 ? `×${n}!` : ''); return; }
    jumpScore += 10;
    if(jumpScore > jumpBest){ jumpBest = jumpScore; try{ localStorage.setItem('upbyere-jump-best', jumpBest); }catch(e){} }
    blip(660 + n * 120, 990 + n * 120, .14, .08);
    const sc = $h('hallScore'); sc.hidden = false; sc.textContent = `🏆 ${jumpScore} pts · best ${jumpBest}`; sc.classList.remove('pop'); void sc.offsetWidth; sc.classList.add('pop');
    const f = document.createElement('div'); f.className = 'hallPlus'; f.textContent = n > 1 ? `+10 ×${n}!` : '+10'; hallEl.append(f); setTimeout(() => f.remove(), 1000);
  }
  $h('hallJumpBtn').hidden = !touchFirst;
  $h('hallJumpBtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); startJump(); });
  const slide = { x: 0, z: 0 };
  function movePlayer(dt){
    let f = stick.f + gpad.f, turn = stick.turn + gpad.turn;
    if(keys.has('up')) f += 1; if(keys.has('down')) f -= 1; if(keys.has('left')) turn += 1; if(keys.has('right')) turn -= 1;
    const lk = (keys.has('lookUp') ? 1 : 0) - (keys.has('lookDown') ? 1 : 0); if(lk && !cine){ target.pitch = look.pitch = Math.max(-1.45, Math.min(1.45, look.pitch + lk * 1.4 * dt)); target.yaw = look.yaw = 0; }
    f = Math.max(-1, Math.min(1, f)); turn = Math.max(-1, Math.min(1, turn));
    if(hallGame && hallGame.seated){ if(Math.abs(f) > .3) hallGame.stand(); else { player.heading += turn * 1.9 * dt; walking = 0; return; } } // sat at the kitchen table: walk to get up
    if(lobby && lobby.seated()){ if(Math.abs(f) > .3) lobby.stand(); else { player.heading += turn * 1.9 * dt; walking = 0; return; } } // on the sofa: the same
    player.heading += turn * 1.9 * dt;
    crouchT += ((crouch ? 1 : 0) - crouchT) * Math.min(1, dt * 7);
    let step = f * 2.3 * (hallGame ? hallGame.speedBoost() : 1) * (1 - .55 * crouchT) * (lobby ? lobby.speedScale() : 1) * (phys ? phys.speedScale() : 1) * dt, nx = player.x - Math.sin(player.heading) * step, nz = player.z - Math.cos(player.heading) * step;
    const wedged = !free(player.x, player.z), ox = player.x, oz = player.z; // (somehow in a spot you don't fit: any way out that's floor will do)
    // a wet floor (the water cooler, the sprinklers: physics.js): you don't stop or turn when you want to
    const sl = phys ? phys.slip(player.x, player.z) : 0, want = { x: (nx - player.x) / Math.max(dt, 1e-3), z: (nz - player.z) / Math.max(dt, 1e-3) };
    if(sl > 0){ const k = 1 - Math.exp(-dt * (1 - sl) * 6); slide.x += (want.x - slide.x) * k; slide.z += (want.z - slide.z) * k; nx = player.x + slide.x * dt; nz = player.z + slide.z * dt; }
    else { slide.x = want.x; slide.z = want.z; }
    if(free(nx, player.z) || (wedged && walkable(nx, player.z))) player.x = nx; else slide.x *= -.3;
    if(free(player.x, nz) || (wedged && walkable(player.x, nz))) player.z = nz; else slide.z *= -.3;
    if(phys && f > .3 && Math.hypot(player.x - ox, player.z - oz) < Math.abs(step) * .5) phys.shove(player.heading, dt); // walking into something heavy: shove it
    player.x = wrapX(player.x); // round the corner and you're back where you started
    walking += ((Math.abs(f) > .05 ? 1 : 0) - walking) * Math.min(1, dt * 8);
  }
  let drag = null, moved = 0;
  canvas.addEventListener('pointermove', e => {
    if(mode === 'entering' || activity) return;
    if(drag && e.pointerId !== drag.id) return;
    if(drag){ // drag to turn round and look up and down (touch)
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
      player.heading = drag.heading + dx * .006; target.yaw = 0;
      target.pitch = Math.max(-LIMIT_PITCH, Math.min(LIMIT_PITCH, drag.pitch + dy * .003));
      return;
    }
    if(e.pointerType === 'mouse' && !locked()){ // hover to look
      const mx = e.clientX / innerWidth - .5, my = e.clientY / innerHeight - .5;
      // the view leans towards the mouse; click to steer properly, shooter-style
      target.yaw = -mx * LIMIT_YAW * 1.5; target.pitch = -my * .35 * 1.3;
    }
    const hit = pick(e); canvas.style.cursor = hit && (hit !== 'door' || mode === 'idle' || mode === 'waiting') ? 'pointer' : 'default';
  });
  let edgeTurn = 0; // -1..1 while the mouse is out near the left or right edge
  canvas.addEventListener('pointerleave', () => { edgeTurn = 0; });
  addEventListener('blur', () => { edgeTurn = 0; });
  let drawing = false;
  const ndcOf = e => locked() || !e ? new THREE.Vector2(0, 0) : new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  canvas.addEventListener('pointerdown', e => { if(hallGame && !activity && mode !== 'entering' && hallGame.drawStart(ndcOf(e))){ drawing = true; canvas.setPointerCapture(e.pointerId); return; } });
  canvas.addEventListener('pointermove', e => { if(drawing && !locked()) hallGame.drawMove(ndcOf(e)); });
  canvas.addEventListener('pointerdown', e => { if(drawing) return; moved = 0; drag = e.pointerType !== 'mouse' ? { id: e.pointerId, x: e.clientX, y: e.clientY, heading: player.heading, pitch: target.pitch } : null; });
  addEventListener('pointerup', e => {
    if(drawing){ drawing = false; const r = hallGame.drawEnd(); if(r && r.click && hallGame.available(r.click)) use('game:' + r.click); return; }
    if(drag && e.pointerId !== drag.id) return; // letting go of ▲/▼ while turning with the other thumb
    const wasDrag = drag && moved > 8; drag = null;
    if(activity === 'focus'){ if(focusH && focusH.up) focusH.up(focusEv(e)); return; }
    if(e.target !== canvas || wasDrag || !running) return;
    if(activity === 'arcade'){ game.input('jump', true); setTimeout(() => game.input('jump', false), 180); return; }
    if(activity === 'water'){ const k = tapAt(e); if(k) pour(k); else if(!pouring) $h('hallActText').textContent = touchFirst ? 'Tap a tap: blue for water, red for wine' : 'Click a tap: blue for water, red for wine'; return; }
    if(activity) return;
    if(e.pointerType === 'mouse' && e.button === 2){ throwAction(e); return; } // right click: throw (whatever you're holding, or a business card)
    if(physDown){ physDown = false; return; } // (the mouse: done already, as the button went down)
    if(e.pointerType !== 'mouse' && physClick(e)) return; // (a tap: the same as a click)
    const hit = pick(e);
    if(hit === 'door') knock();
    else if(hallGame && hallGame.held && !touchFirst && canConsume()) hallGame.consume(); // left click: drink it, eat it
    else if(hit) use(hit);
    else if(touchFirst) throwAction(e); // phones: tap at nothing to throw
    else if(locked()) hintOnce(); else lockMouse(); // click anywhere else to steer with the mouse, shooter-style
  });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  /* a click on something with a weight (physics.js) is the same everywhere: with the mouse free or steering, or a tap: pick it
     up, click again to throw it (the bat: swing it); too heavy to lift: click it fast to shove it. Done as the button goes
     down, so it's quick. Whatever's nearer wins: something you can use, or something you can pick up. */
  let physDown = false;
  function physClick(e){
    if(!phys || activity || mode === 'entering' || !running || drawing) return false;
    if(phys.holding()){ startAudio && startAudio(); phys.click(centreRay(e).clone()); return true; }
    if(handsFull()) return false;
    const hit = pick(e), pd = pickDist, r = centreRay(e).clone(), d = phys.aim(r);
    if(d == null || (hit && pd < d - .3)) return false; // (.3: the models and their physics boxes don't quite match)
    startAudio && startAudio(); phys.click(r); return true;
  }
  canvas.addEventListener('pointerdown', e => { if(e.pointerType === 'mouse' && e.button === 0 && !drawing) physDown = physClick(e); });
  const canConsume = () => { const h = hallGame && hallGame.held; return !!(h && h.kind !== 'postit' && (h.kind === 'sandwich' || !h.empty)); };
  function throwAction(e){
    if(mode === 'entering' || activity) return;
    if(phys && phys.holding()){ startAudio && startAudio(); phys.throwHeld(centreRay(e).direction.clone()); return; }
    if(phys && !handsFull() && !(hallGame && hallGame.held)){ const r = centreRay(e).clone(); if(phys.aim(r) != null && phys.act(r)) return; } // (pointing at a thing: the same as a click on it)
    if(hallGame && hallGame.held){
      if(locked() || !e) ndc.set(0, 0); else ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, camera); startAudio && startAudio();
      if(hallGame.throwHeld(ray.ray.direction.clone())) return;
    }
    throwCard(e);
  }
  let hinted = 0;
  function hintOnce(){ if(Date.now() - hinted < 8000) return; hinted = Date.now(); hallGame && hallGame.say('Right click (or G) to flick a business card.'); }
  /* ---------- shooter-style mouse look (desktop): click to lock the pointer, Esc to let go ---------- */
  const locked = () => document.pointerLockElement === canvas;
  function lockMouse(){
    if(touchFirst || !myNameSet || activity || mode === 'entering' || !canvas.requestPointerLock) return;
    try{ const r = canvas.requestPointerLock({ unadjustedMovement: true }); if(r && r.catch) r.catch(() => { try{ canvas.requestPointerLock(); }catch(e){} }); }catch(e){}
  }
  const unlockMouse = () => { if(locked()) document.exitPointerLock(); };
  document.addEventListener('pointerlockchange', () => {
    const on = locked(); $h('hallCross').hidden = !on; edgeTurn = 0;
    if(on){ target.yaw = look.yaw = 0; $h('hallHint').textContent = 'Mouse to look · W A S D to walk · E to use things · click things to pick them up, click again to throw · Q to put down · Esc to free the pointer'; $h('hallHint').classList.remove('gone'); hideHintSoon(); }
  });
  addEventListener('keydown', e => { if(e.code === 'Escape') unlockMouse(); });
  /* ---------- the Controls panel, behind the button in the top corner (or H) ---------- */
  const keysPanel = $h('hallKeys'), keysBtn = $h('hallKeysBtn');
  function showKeys(on = keysPanel.hidden){ keysPanel.hidden = !on; keysBtn.setAttribute('aria-expanded', on); if(on) unlockMouse(); }
  keysBtn.addEventListener('click', e => { e.stopPropagation(); showKeys(); });
  $h('hallKeysClose').addEventListener('click', () => showKeys(false));
  addEventListener('keydown', e => {
    if(typing(e)) return;
    if(e.code === 'KeyH' && !e.repeat && activity !== 'arcade'){ e.preventDefault(); showKeys(); }
    else if(e.code === 'Escape' && !keysPanel.hidden) showKeys(false);
  });
  canvas.addEventListener('pointerdown', () => { if(!keysPanel.hidden) showKeys(false); });
  addEventListener('gamepadconnected', () => { if(touchFirst) return; const h = $h('hallHint'); h.textContent = '🎮 Controller: left stick walk · right stick look · A jump · B crouch · X use · RT throw · Start or B to step away'; h.classList.remove('gone'); clearTimeout(hintTimer); hintTimer = setTimeout(() => h.classList.add('gone'), 7000); });
  document.addEventListener('mousemove', e => {
    if(!locked() || cine || activity || mode === 'entering' || (lobby && lobby.busy())) return;
    if(drawing){ hallGame.drawMove(ndcOf(null)); } // with the mouse locked you draw where the dot is, as you look about
    const sens = .0022;
    player.heading -= e.movementX * sens;
    target.pitch = look.pitch = Math.max(-1.45, Math.min(1.45, look.pitch - e.movementY * sens));
  });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let pickDist = Infinity;
  function pick(e){ // what's under the mouse (or under the dot in the middle, when the mouse is locked)
    if(locked() || !e) ndc.set(0, 0); else ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects([doorPivot, tvGroup, arcade, cooler, mirrorGroup, ...(hallGame ? hallGame.pickables() : []), ...(lobby ? lobby.pickables() : [])], true);
    pickDist = hits.length ? hits[0].distance : Infinity;
    if(!hits.length) return null;
    if(lobby){ const th = lobby.thingOf(hits[0].object); if(th){ lobbyPick = th; return hits[0].distance < (th.kind ? 7 : 3.2) ? 'lobby' : null; } }
    if(hallGame){ const th = hallGame.thingOf(hits[0].object); if(th) return hits[0].distance < 3.2 && hallGame.available(th) && th !== 'drawwall' ? 'game:' + th : null; }
    let o = hits[0].object; while(o && o !== doorPivot && o !== tvGroup && o !== arcade && o !== cooler && o !== mirrorGroup) o = o.parent;
    return o === doorPivot ? 'door' : o === tvGroup ? 'tv' : o === arcade ? 'arcade' : o === cooler ? 'water' : o === mirrorGroup ? 'mirror' : null;
  }
  const THINGS = { tv: () => tvGroup.position, arcade: () => arcade.position, water: () => cooler.position, mirror: () => mirrorGroup.position, brochure: () => lobby && lobby.inKitchen() ? office.brochure.getWorldPosition(BROCH) : FAR_AWAY, fax: () => office.fax ? office.fax.group.position : FAR_AWAY };
  const FAR_AWAY = new THREE.Vector3(1e4, 0, 1e4), BROCH = new THREE.Vector3(); // (the brochure lies on a table that can move: physics.js)
  const FACING = { tv: tvGroup, arcade, water: cooler, mirror: mirrorGroup }; // things against a wall: only from in front
  function nearestThing(){
    let best = null, bestD = 2.8;
    for(const [k, posFn] of Object.entries(THINGS)){
      const p = posFn(), dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz);
      const ang = Math.atan2(-dx, -dz), diff = Math.abs(((ang - (player.heading + look.yaw)) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      const g = FACING[k]; if(g && -dx * Math.sin(g.rotation.y) - dz * Math.cos(g.rotation.y) < 0) continue; // (it's on the other side of the wall)
      if(d < bestD && diff < .9){ best = k; bestD = d; }
    }
    if(lobby) for(const n of lobby.nearThings()){ // (lobby.js's things: the guest book, the vending machine, the decks…)
      if(n.when && !n.when()) continue;
      const p = n.pos(), dx = p.x - player.x, dz = p.z - player.z, d = Math.hypot(dx, dz), r = n.r || 2.2;
      const ang = Math.atan2(-dx, -dz), diff = Math.abs(((ang - (player.heading + look.yaw)) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      if(d < Math.min(bestD, r) && diff < 1.0){ best = 'near:' + n.key; bestD = d; }
    }
    return best;
  }
  /* ---------- business cards: click at nothing in particular and you flick one of your cards ----------
     They fly flat and spinning like a frisbee (a little lift while they're quick, curving if they're thrown banked),
     bounce off whatever they hit, tumble, and settle on the floor. The oldest tidy themselves away. */
  const TITLES = ['Vice President', 'Senior Vice President', 'Head of Synergy', 'Executive Director', 'Chief Ideas Officer', 'Regional Manager', 'Mergers & Acquisitions', 'Director of Paradigms'];
  const cardTexFor = (() => { const cache = {}; return name => cache[name] ||= (() => {
    const t = paint(256, 148, (c, w, h) => {
      c.fillStyle = '#f6f1e4'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#e2552d'; c.fillRect(0, 0, w, 6);
      c.fillStyle = '#1b2540'; c.textAlign = 'center';
      c.font = 'bold 13px Georgia, serif'; c.fillText('THE HAPPY ROOMS', w / 2, 36);
      c.font = 'bold 24px Georgia, serif'; c.fillText((name || 'Patrick Bateman').slice(0, 18), w / 2, 78);
      c.font = 'italic 13px Georgia, serif'; c.fillText(TITLES[Math.floor(Math.random() * TITLES.length)], w / 2, 100);
      c.font = '10px Georgia, serif'; c.fillStyle = '#555'; c.fillText('Tel 0800 HAPPY 1  ·  Fax 0800 HAPPY 2', w / 2, 132);
    });
    return new THREE.MeshStandardMaterial({ map: t, roughness: .7 });
  })(); })();
  const cardEdge = new THREE.MeshStandardMaterial({ color: '#eee8d8', roughness: .8 }), cardBack = new THREE.MeshStandardMaterial({ color: '#f1ecdf', roughness: .8 });
  const cardGeo = new THREE.BoxGeometry(.16, .004, .093) /* a bit oversized, so you can see it at PSX resolution */, cards = [], MAX_CARDS = 40;
  const cardRay = new THREE.Raycaster(), _cv = new THREE.Vector3(), _cq = new THREE.Quaternion(), _cn = new THREE.Vector3(), _cu = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function noise(dur, f0, f1, vol, q = 1.5){ // a filtered puff of noise: whooshes and ticks
    const a = SFX.ctx(); if(!a || !soundOn) return; const t = a.currentTime, n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for(let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain(); src.buffer = buf; bp.type = 'bandpass'; bp.Q.value = q;
    bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.value = vol;
    src.connect(bp).connect(g).connect(a.destination); src.start(t);
  }
  function throwCard(e, opts = {}){ // opts.mats / opts.size: throw something else card-like (Ross's post-it)
    if(mode === 'entering' || activity) return;
    startAudio && startAudio();
    if(locked() || !e) ndc.set(0, 0); else ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const dir = ray.ray.direction.clone(), right = new THREE.Vector3().crossVectors(dir, UP).normalize();
    const m = new THREE.Mesh(opts.size ? new THREE.BoxGeometry(...opts.size) : cardGeo, opts.mats || [cardEdge, cardEdge, cardTexFor(myNameSet), cardBack, cardEdge, cardEdge]);
    // from your right hand, a little below your eyes
    m.position.copy(camera.position).addScaledVector(right, .2).addScaledVector(UP, -.16).addScaledVector(dir, .3);
    // lying flat, nose up a touch, banked a little at random so some curve left and some right
    const bank = (Math.random() < .5 ? -1 : 1) * (.35 + Math.random() * .35);
    m.quaternion.setFromAxisAngle(UP, Math.atan2(-dir.x, -dir.z)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.3 - Math.max(-.4, Math.min(.4, ray.ray.direction.y)), 0, bank)));
    scene.add(m);
    const vel = dir.clone().multiplyScalar(10.5 * (hallGame ? hallGame.throwBoost() : 1)).addScaledVector(UP, .9);
    cards.push({ m, vel, from: new THREE.Vector3(player.x, 0, player.z), w: _cu.set(0, 1, 0).applyQuaternion(m.quaternion).multiplyScalar(-28).clone(), flying: true, age: 0, bounces: 0 });
    if(cards.length > MAX_CARDS){ const old = cards.shift(); scene.remove(old.m); }
    noise(.28, 2400, 700, .35, 1.2);
  }
  function updateCards(dt){
    for(const c of cards){
      c.age += dt;
      if(!c.flying) continue;
      const steps = Math.ceil(dt / .016), h = dt / steps;
      for(let s = 0; s < steps && c.flying; s++){
        const up = _cu.set(0, 1, 0).applyQuaternion(c.m.quaternion), v = c.vel, speed = v.length();
        // gravity, lift from the card's face while it's quick and flat, and drag
        const aoaLift = Math.max(0, up.y) * .1 * Math.min(speed * speed, 120);
        v.y -= 9.8 * h; v.addScaledVector(up, aoaLift * h); v.multiplyScalar(1 - .35 * h);
        // the spin: steady while flying, plus any tumble from a bounce
        const wl = c.w.length(); if(wl > 1e-4){ _cq.setFromAxisAngle(_cv.copy(c.w).divideScalar(wl), wl * h); c.m.quaternion.premultiply(_cq); }
        if(c.bounces){ // after a bounce they flutter, and the tumble dies away
          c.w.multiplyScalar(1 - 1.2 * h);
        }
        // what's in the way?
        const stepLen = v.length() * h + .03;
        cardRay.set(c.m.position, _cv.copy(v).normalize()); cardRay.far = stepLen;
        const hit = cardRay.intersectObjects(scene.children, true).find(x => x.object !== c.m && !cards.some(o => o.m === x.object) && x.face);
        if(hit){
          if(hallGame) hallGame.onCardHit(hit.object, v, c.from); // knocked something over?
          const n = _cn.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
          if(n.dot(v) > 0) n.negate();
          c.m.position.copy(hit.point).addScaledVector(n, .012);
          const vn = n.clone().multiplyScalar(v.dot(n));
          v.sub(vn).multiplyScalar(.55).addScaledVector(vn, -.35); // most of the speed along the surface, a soft rebound off it
          c.bounces++;
          c.w.set((Math.random() - .5) * 30, (Math.random() - .5) * 20, (Math.random() - .5) * 30);
          if(n.y > .7 && v.length() < 1.3){ // landed: lie flat, face up (or down), and stay
            c.flying = false; const yaw = Math.random() * 7;
            c.m.quaternion.setFromEuler(new THREE.Euler(Math.random() < .25 ? Math.PI : 0, yaw, 0));
            c.m.position.y = hit.point.y + .0025;
            noise(.05, 3000, 2000, .12, 3);
            break;
          }
          noise(.06, 3800, 2200, Math.min(.3, .06 + speed * .025), 4); // a little tick
        }else c.m.position.addScaledVector(v, h);
        if(c.m.position.y < -2 || c.age > 20){ c.flying = false; }
      }
    }
  }
  /* ---------- the game: things to knock over, then the kitchen and the toilets (hallgame.js) ---------- */
  const roomSlug = () => (document.getElementById('roomIn').value || 'lobby').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  let hallGame = null, phys = null;
  try{
    hallGame = makeHallGame({ THREE, scene, camera, section, paint, M, HW, L, W2, H, P, office, player, $h, hallEl, blip, noise, gulp: () => gulp(), showScore, roomSlug,
      physHit: (p, v, m, info) => phys && phys.hit(p, v, m, info),
      throwCard: (e, o) => throwCard(e, o), creak: () => creak(), touch: touchFirst,
      name: () => myNameSet, portrait: () => C.portrait(THREE, renderer, window.myGender ? window.myGender() : 'man', window.myLook || null),
      busy: () => !!activity || booth, eotmPhoto,
      joinCubicle(n){ // a private meeting for two in a toilet cubicle: its own room. Knock and wait to be let in, like the office door.
        const want = roomKey() + '-loo-' + n;
        if(mode === 'idle'){ window.cubicleRoom = want; window.cubicleName = 'Cubicle ' + n; }
        else if(window.cubicleRoom !== want) return;
        knock();
      } });
  }catch(e){ console.warn('No hallway game', e); }
  /* ---------- the office's own things: the website on the whiteboard, in the gallery and the brochure; the sofa; the little door (lobby.js) ---------- */
  let lobby = null, lobbyPick = null;
  try{
    lobby = makeLobby({ THREE, office, camera, player, hallEl, renderer, touchFirst, say: (t, ms) => hallGame && hallGame.say(t, ms),
      crouched: () => crouch, setCrouch: on => toggleCrouch(on), soundOn: () => soundOn && audioStarted, walkable: (x, z) => walkable(x, z), scene, haze: HAZE,
      duck: k => { if(music && soundOn){ const a = SFX.ctx(); music.out.gain.setTargetAtTime(music.level * (1 - .85 * k), a.currentTime, .3); } }, lookAhead: () => { target.yaw = look.yaw = 0; target.pitch = look.pitch = 0; },
      setLook: (yaw, pitch) => { target.yaw = look.yaw = yaw; target.pitch = look.pitch = pitch; }, game: () => hallGame, eye: () => camera,
      focus: h => focusOn(h), unfocus: () => closeActivity(), focused: () => activity === 'focus', setBar: t => { if(activity === 'focus') $h('hallActText').textContent = t; }, view: () => activity === 'focus' ? cine : null,
      phys: () => phys });
  }catch(e){ console.warn('No lobby', e); }
  /* ---------- picking things up, throwing them, shoving the desks about, the bat (physics.js) ---------- */
  try{
    phys = makePhysics({ THREE, office, camera, player, hallEl, scene, touch: touchFirst, noise, blip, say: (t, ms) => hallGame && hallGame.say(t, ms), game: () => hallGame,
      jumpY: () => jump.y, lockMouse: () => lockMouse(), locked: () => locked(), // (and the kick of a gun: the view jumps up, and mostly comes back)
      recoil: a => { look.pitch = Math.min(1.45, look.pitch + a); target.pitch = Math.min(1.45, target.pitch + a * .3); },
      cooler: () => cooler, pushPlayer: (dx, dz) => { if(free(player.x + dx, player.z)) player.x += dx; if(free(player.x, player.z + dz)) player.z += dz; }, // (the extinguisher's kick)
      seated: () => !!((lobby && lobby.seated()) || (hallGame && hallGame.seated)), roots: () => [section, ...(hallGame && hallGame.staticRoot ? [hallGame.staticRoot] : [])], skip: () => [doorPivot] });
  }catch(e){ console.warn('No physics', e); }
  const centreRay = e => { if(locked() || !e) ndc.set(0, 0); else ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.ray; };
  const handsFull = () => !!(hallGame && hallGame.held);
  /* ---------- Employee of the Month: congratulations, then the official photo, taken with your camera ----------
     Resolves with a small JPEG for the frame on the wall, or null to use your character instead. */
  let booth = false;
  function eotmPhoto(monthName){
    if(mode === 'entering' || booth) return Promise.resolve(null);
    return new Promise(done => {
      booth = true; unlockMouse(); for(const k of [...keys]) keys.delete(k);
      const box = $h('hallEotm'), v = $h('hallEotmVideo'), shot = $h('hallEotmShot'), msg = $h('hallEotmMsg'), count = $h('hallEotmCount');
      let stream = null, timer = 0;
      const stage = n => box.dataset.stage = n;
      $h('hallEotmMonth').textContent = monthName.charAt(0) + monthName.slice(1).toLowerCase();
      const finish = img => { clearInterval(timer); if(stream) stream.getTracks().forEach(t => t.stop()); stream = null; box.hidden = true; booth = false; removeEventListener('keydown', onKey, true); done(img); };
      const onKey = e => { if(e.code === 'Escape'){ e.preventDefault(); e.stopPropagation(); finish(null); } };
      addEventListener('keydown', onKey, true);
      $h('hallEotmSkip').onclick = $h('hallEotmSkip2').onclick = () => finish(null);
      $h('hallEotmCam').onclick = async () => {
        stage('camera'); msg.textContent = 'Getting the camera ready…'; $h('hallEotmSnap').disabled = true;
        try{
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } });
          v.srcObject = stream; await v.play(); msg.textContent = 'Sit up straight. Big smile.'; $h('hallEotmSnap').disabled = false;
        }catch(e){ msg.textContent = "Couldn't get your camera, so we'll use your character."; setTimeout(() => finish(null), 2200); }
      };
      $h('hallEotmSnap').onclick = () => { // 3, 2, 1, flash
        $h('hallEotmSnap').disabled = true; let n = 3; count.textContent = n; count.hidden = false; blip(600, 600, .08, .06);
        timer = setInterval(() => {
          n--; if(n > 0){ count.textContent = n; blip(600, 600, .08, .06); return; }
          clearInterval(timer); count.hidden = true; blip(1400, 900, .12, .1);
          box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash');
          shot.src = studio(v); stage('review'); msg.textContent = 'Looking sharp. Happy with it?';
        }, 800);
      };
      $h('hallEotmRetake').onclick = () => { stage('camera'); $h('hallEotmSnap').disabled = false; msg.textContent = 'Sit up straight. Big smile.'; };
      $h('hallEotmUse').onclick = () => finish(shot.src);
      stage('hello'); box.hidden = false; blip(523, 784, .2, .12); setTimeout(() => blip(659, 1046, .25, .12), 180);
    });
  }
  // the portrait-studio treatment: head and shoulders from the middle of the picture, mirrored like a mirror,
  // a touch brighter and warmer, and the classic mottled-blue studio fade round the edges
  function studio(v){
    const W = 180, H = 186, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const vw = v.videoWidth || 640, vh = v.videoHeight || 480, sh = vh * .82, sw = sh * W / H, sx = (vw - sw) / 2, sy = (vh - sh) * .35;
    x.save(); x.translate(W, 0); x.scale(-1, 1); x.filter = 'contrast(1.08) saturate(1.06) brightness(1.05)'; x.drawImage(v, sx, sy, sw, sh, 0, 0, W, H); x.restore();
    x.fillStyle = 'rgba(255,200,150,.06)'; x.fillRect(0, 0, W, H);
    const g = x.createRadialGradient(W / 2, H * .42, H * .3, W / 2, H * .5, H * .78); g.addColorStop(0, 'rgba(70,110,170,0)'); g.addColorStop(1, 'rgba(60,95,150,.62)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for(let i = 0; i < 260; i++){ const a = Math.random() * 6.28, r = H * (.48 + Math.random() * .3); x.fillStyle = `rgba(${150 + Math.random() * 60 | 0},${180 + Math.random() * 50 | 0},230,${Math.random() * .1})`; x.beginPath(); x.arc(W / 2 + Math.cos(a) * r, H * .48 + Math.sin(a) * r, 3 + Math.random() * 8, 0, 7); x.fill(); }
    return c.toDataURL('image/jpeg', .86);
  }
  function use(thing){ if(mode === 'entering' || activity) return; if(thing && thing.startsWith('game:')){ hallGame && hallGame.use(thing.slice(5)); return; } if(thing === 'tv') openTv(); if(thing === 'arcade') openArcade(); if(thing === 'water') openWater(); if(thing === 'mirror') openMirror(); if(thing === 'lobby' && lobby) lobby.use(lobbyPick); if(thing === 'brochure' && lobby) lobby.use('brochure'); if(thing === 'fax' && lobby) lobby.use('fax'); if(thing && thing.startsWith('near:') && lobby) lobby.useNear(thing.slice(5)); }

  // on phones: hold forward / back to walk, drag the picture to turn and look up and down
  if(touchFirst){
    $h('hallStick').hidden = false;
    // ▲ ▼ walk, ◀ ▶ turn; hold one of each with two thumbs to walk round corners
    for(const [id, axis, f] of [['hallFwd', 'f', 1], ['hallBack', 'f', -1], ['hallLeft', 'turn', 1], ['hallRight', 'turn', -1]]){
      const b = $h(id);
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try{ b.setPointerCapture(e.pointerId); }catch(err){} stick[axis] = f; b.classList.add('on'); hideHintSoon(); });
      const end = () => { if(stick[axis] === f) stick[axis] = 0; b.classList.remove('on'); };
      b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('lostpointercapture', end);
      b.addEventListener('contextmenu', e => e.preventDefault());
    }
  }
  let hintTimer = null;
  function hideHintSoon(){ clearTimeout(hintTimer); hintTimer = setTimeout(() => $h('hallHint').classList.add('gone'), 2500); }

  /* ---------- the name card floats near where you arrive ---------- */
  const nameBox = $h('hallNameBox'), bubble = $h('hallBubble'), nameIn = $h('hallName');
  const anchor = new THREE.Vector3();
  function placeFloat(elm, base, bob){
    const t = performance.now() / 1000;
    anchor.copy(base); anchor.y += Math.sin(t * 1.3) * bob;
    const v = anchor.clone().project(camera);
    if(v.z > 1 || Math.abs(v.x) > 1.3){ elm.style.visibility = 'hidden'; return; }
    const dist = camera.position.distanceTo(anchor), s = Math.max(.8, Math.min(1.1, 2.2 / dist));
    elm.style.visibility = '';
    elm.style.transform = `translate(${(v.x * .5 + .5) * innerWidth}px, ${(-v.y * .5 + .5) * innerHeight}px) translate(-50%, -50%) scale(${s.toFixed(3)})`;
  }
  const portrait = () => innerWidth / innerHeight < .9;
  const nameAnchor = () => portrait() ? new THREE.Vector3(0, 1.05, START.z - 2.2) : new THREE.Vector3(-.55, 1.62, START.z - 2.1);

  /* ---------- sound: lift music and the murmur from behind the door, all made in code ---------- */
  let soundOn = true; try{ soundOn = localStorage.getItem('upbyere-hall-sound') !== 'off'; }catch(e){}
  let music = null, murmur = null, buzz = null, audioStarted = false;
  function makeBuzz(a){ // the hum of the strip lights
    const out = a.createGain(); out.gain.value = soundOn ? .022 : 0;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 240; f.Q.value = 2;
    for(const [hz, type, g] of [[120, 'sawtooth', 1], [240, 'sine', .5], [360, 'sine', .2]]){ const o = a.createOscillator(), gg = a.createGain(); o.type = type; o.frequency.value = hz; gg.gain.value = g; o.connect(gg).connect(f); o.start(); }
    f.connect(out).connect(a.destination);
    return out;
  }
  const hum = { level: 0, n: 0, last: 0 };
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);
  function startAudio(){
    if(audioStarted || !soundOn) return;
    const a = SFX.ctx(); if(!a) return;
    audioStarted = true;
    music = makeMusic(a); murmur = makeMurmur(a); buzz = makeBuzz(a);
  }
  function setSound(on){
    soundOn = on; try{ localStorage.setItem('upbyere-hall-sound', on ? 'on' : 'off'); }catch(e){}
    $h('hallMusic').textContent = on ? '♪ Sound on' : '♪ Sound off';
    if(on && !audioStarted) return startAudio();
    const a = SFX.ctx(); if(!a) return;
    if(music) music.out.gain.setTargetAtTime(on ? music.level : 0, a.currentTime, .3);
    if(murmur) murmur.master.gain.setTargetAtTime(on ? 1 : 0, a.currentTime, .3);
    if(buzz) buzz.gain.setTargetAtTime(on ? .022 : 0, a.currentTime, .3);
  }
  $h('hallMusic').textContent = soundOn ? '♪ Sound on' : '♪ Sound off';
  $h('hallMusic').onclick = e => { e.stopPropagation(); setSound(!soundOn || !audioStarted ? true : false); };
  // An original, gentle bossa-style loop: electric piano, vibes, soft bass and a shaker. 88 bpm, 8 bars.
  function makeMusic(a){
    const out = a.createGain(), level = .11; out.gain.value = 0; out.gain.setTargetAtTime(level, a.currentTime, 1.2);
    const tone = a.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 3800;      // a slightly small "lift speaker"
    const hp = a.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 90;
    out.connect(tone).connect(hp).connect(a.destination); hp.connect(SFX.reverb());
    const trem = a.createGain(); trem.gain.value = .85; trem.connect(out);
    const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = 4.6; lg.gain.value = .12; lfo.connect(lg).connect(trem.gain); lfo.start();
    const BPM = 88, beat = 60 / BPM, bar = beat * 4;
    const chords = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [55, 59, 62, 65], [48, 52, 55, 59], [57, 61, 64, 67], [50, 53, 57, 64], [55, 59, 65, 64]]; // Fmaj7 Em7 Dm7 G7 Cmaj7 A7 Dm9 G13
    const roots = [41, 40, 38, 43, 36, 45, 38, 43];
    const tune = [ // bar, beat, note, beats
      [0, 0, 76, 1.5], [0, 1.5, 74, .5], [0, 2, 72, 1], [0, 3, 69, 1], [1, 0, 71, 2], [1, 2.5, 67, 1.5],
      [2, 0, 69, 1], [2, 1, 72, 1], [2, 2, 77, 1.5], [2, 3.5, 76, .5], [3, 0, 74, 3],
      [4, 0, 71, 1.5], [4, 1.5, 72, .5], [4, 2, 76, 2], [5, 0, 73, 1.5], [5, 1.5, 76, .5], [5, 2, 79, 1.5],
      [6, 0, 77, 1], [6, 1, 76, 1], [6, 2, 74, 1], [6, 3, 72, 1], [7, 0, 71, 2], [7, 2.5, 74, 1.5]];
    const ep = (t, m, dur, vel) => { // electric piano
      for(const [mult, type, g0] of [[1, 'sine', 1], [2, 'triangle', .18]]){
        const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = midi(m) * mult;
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.09 * vel * g0, t + .012); g.gain.exponentialRampToValueAtTime(.02 * vel * g0, t + .5); g.gain.exponentialRampToValueAtTime(.0001, t + dur + .25);
        o.connect(g).connect(trem); o.start(t); o.stop(t + dur + .3);
      }
    };
    const vibe = (t, m, dur) => {
      for(const [mult, g0] of [[1, 1], [4, .12]]){
        const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = midi(m) * mult;
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.07 * g0, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + Math.max(1.2, dur * 1.6));
        o.connect(g).connect(trem); o.start(t); o.stop(t + Math.max(1.3, dur * 1.7));
      }
    };
    const bass = (t, m, dur) => {
      const o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(); o.type = 'triangle'; o.frequency.value = midi(m);
      f.type = 'lowpass'; f.frequency.value = 500; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + dur + .05);
    };
    const shakerBuf = (() => { const len = Math.floor(a.sampleRate * .06), b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0); for(let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2); return b; })();
    const shake = (t, v) => { const n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); n.buffer = shakerBuf; f.type = 'highpass'; f.frequency.value = 6000; g.gain.value = .05 * v; n.connect(f).connect(g).connect(out); n.start(t); };
    let next = a.currentTime + .3, barIdx = 0, stopped = false;
    const schedule = () => {
      if(stopped) return;
      while(next < a.currentTime + .6){
        const t = next, i = barIdx % 8;
        for(const [pos, dur, vel] of [[0, .9, 1], [1.5, .5, .8], [2.5, 1.3, .9]]) for(const m of chords[i]) ep(t + pos * beat, m, dur * beat, vel);
        for(const [pos, iv, dur] of [[0, 0, 1.4], [1.5, 7, .45], [2, 7, 1.4], [3.5, 0, .45]]) bass(t + pos * beat, roots[i] + iv, dur * beat);
        for(let k = 0; k < 8; k++) shake(t + k * beat / 2 + (k % 2 ? beat * .06 : 0), k % 2 ? 1 : .55);
        for(const [b, pos, m, dur] of tune) if(b === i) vibe(t + pos * beat, m, dur * beat);
        next += bar; barIdx++;
      }
    };
    const timer = setInterval(schedule, 120); schedule();
    return { out, level, stop(){ stopped = true; clearInterval(timer); try{ lfo.stop(); }catch(e){} } };
  }
  // A murmur of voices behind the door. It follows the real room's talking level (never the real audio).
  function makeMurmur(a){
    const master = a.createGain(); master.gain.value = soundOn ? 1 : 0;
    const door = a.createBiquadFilter(); door.type = 'lowpass'; door.frequency.value = 420; door.Q.value = .6;
    const level = a.createGain(); level.gain.value = 0;
    level.connect(door).connect(master).connect(a.destination);
    const noiseBuf = (() => { const len = a.sampleRate * 2, b = a.createBuffer(1, len, a.sampleRate), d = b.getChannelData(0); for(let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; return b; })();
    const voices = [];
    for(let i = 0; i < 6; i++){
      const n = a.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
      const f1 = a.createBiquadFilter(), f2 = a.createBiquadFilter(), g = a.createGain();
      const base = 160 + i * 38 + Math.random() * 40; // each voice its own pitch
      f1.type = 'bandpass'; f1.frequency.value = base * 3; f1.Q.value = 7; f2.type = 'bandpass'; f2.frequency.value = base * 6; f2.Q.value = 9;
      g.gain.value = 0; n.connect(f1); n.connect(f2); f1.connect(g); f2.connect(g); g.connect(level); n.start(0, Math.random() * 1.5);
      voices.push({ g, f1, f2, base, talking: false });
    }
    let smooth = 0;
    const timer = setInterval(() => {
      const now = a.currentTime, fresh = Date.now() - hum.last < 3000;
      const people = fresh ? hum.n : 0, talk = fresh ? Math.min(1, hum.level * 3) : 0;
      smooth += (talk - smooth) * .25;
      level.gain.setTargetAtTime(people ? .05 + smooth * .5 : 0, now, .25);
      voices.forEach((v, i) => {
        if(i >= Math.min(6, people)){ v.talking = false; v.g.gain.setTargetAtTime(0, now, .1); return; }
        if(Math.random() < (v.talking ? .05 : .04 + smooth * .12)) v.talking = !v.talking;
        if(v.talking && Math.random() < .55){ // a syllable
          const peak = .25 + Math.random() * .75, s = .05 + Math.random() * .12;
          v.g.gain.setTargetAtTime(peak, now, .025); v.g.gain.setTargetAtTime(.04, now + s, .05);
          const p = v.base * (.85 + Math.random() * .4);
          v.f1.frequency.setTargetAtTime(p * 3, now, .04); v.f2.frequency.setTargetAtTime(p * (5 + Math.random() * 3), now, .04);
        }else if(!v.talking) v.g.gain.setTargetAtTime(0, now, .15);
      });
    }, 95);
    return { master, door, level, stop(){ clearInterval(timer); } };
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(t => addEventListener(t, startAudio, { capture: true }));
  // Listen for how much the room is talking (via the room's lobby: a level number only, never audio)
  let listenPeer = null, listenTimer = null;
  function listenToRoom(){
    if(typeof Peer === 'undefined' || typeof CFG === 'undefined') return;
    stopListening();
    const raw = document.getElementById('roomIn').value || 'lobby', r = typeof slug === 'function' ? slug(raw) : raw;
    try{ listenPeer = new Peer(CFG.peer); }catch(e){ return; }
    const connect = () => {
      if(!listenPeer || listenPeer.destroyed || !listenPeer.open) return;
      const c = listenPeer.connect(CFG.appPrefix + r + '-lobby', { metadata: { listen: true } });
      c.on('data', d => { if(d && d.t === 'hum'){ hum.level = +d.level || 0; hum.n = +d.n || 0; hum.last = Date.now(); } });
    };
    // the toilet cubicles (once they're open): their doors say VACANT or ENGAGED
    const connectCubicles = () => {
      if(!listenPeer || listenPeer.destroyed || !listenPeer.open || !hallGame || !hallGame.unlocked.bathroom) return;
      for(let n = 1; n <= (hallGame.cubicles || 2); n++){
        const h = cubHum[n] ||= { last: 0, n: 0 }; if(Date.now() - h.last < 6000) continue;
        const c = listenPeer.connect(CFG.appPrefix + r + '-loo-' + n + '-lobby', { metadata: { listen: true } });
        c.on('data', d => { if(d && d.t === 'hum'){ h.n = +d.n || 0; h.last = Date.now(); } });
      }
    };
    listenPeer.on('open', () => { connect(); connectCubicles(); });
    listenPeer.on('error', () => {});
    listenTimer = setInterval(() => { if(Date.now() - hum.last > 6000) connect(); connectCubicles(); }, 4000); // nobody in yet, or the lobby moved: try again
  }
  const cubHum = {};
  const roomKey = () => { const raw = document.getElementById('roomIn').value || 'lobby'; return typeof slug === 'function' ? slug(raw) : roomSlug(); };
  function stopListening(){ clearInterval(listenTimer); try{ listenPeer && listenPeer.destroy(); }catch(e){} listenPeer = null; }
  function creak(){
    const a = SFX.ctx(); if(!a || !soundOn) return; const t = a.currentTime;
    const o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(), lfo = a.createOscillator(), lg = a.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(58, t); o.frequency.linearRampToValueAtTime(92, t + .6); o.frequency.linearRampToValueAtTime(70, t + 1.3);
    f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 9;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.09, t + .15); g.gain.linearRampToValueAtTime(.05, t + .9); g.gain.linearRampToValueAtTime(.0001, t + 1.4);
    lfo.frequency.value = 22; lg.gain.value = .035; lfo.connect(lg).connect(g.gain);
    o.connect(f).connect(g).connect(a.destination); o.start(t); lfo.start(t); o.stop(t + 1.45); lfo.stop(t + 1.45);
  }


  /* ---------- animation helpers ---------- */
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const tween = (ms, fn) => new Promise(res => {
    if(ms <= 0){ fn(1); return res(); }
    const t0 = performance.now();
    const step = now => { const t = Math.min(1, (now - t0) / ms); fn(t); t < 1 ? requestAnimationFrame(step) : res(); };
    requestAnimationFrame(step);
  });
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- your name, then knocking ---------- */
  let myNameSet = '';
  function shake(elm){ elm.classList.remove('shake'); void elm.offsetWidth; elm.classList.add('shake'); }
  function showNameCard(){ unlockMouse(); nameBox.classList.remove('away'); $h('hallMe').hidden = true; setTimeout(() => nameIn.focus(), 50); }
  function updateMe(){ $h('hallMe').textContent = `👋 ${myNameSet} · ${(i => i.label || i.name)(info(document.getElementById('roomIn').value || 'lobby'))} ✎`; }
  function submitName(){
    const name = nameIn.value.trim();
    if(!name){ shake($h('hallNameCard')); nameIn.focus(); $h('hallNameLabel').textContent = 'Who\'s knocking? Type your name first.'; return false; }
    let g = null; try{ g = localStorage.getItem('upbyere-gender'); }catch(e){}
    if(!g){ try{ localStorage.setItem('upbyere-gender', Math.random() < .5 ? 'woman' : 'man'); }catch(e){} } // (the shuffle normally picks this; just in case it hasn't loaded)
    myNameSet = name; document.getElementById('nameIn').value = name;
    try{ localStorage.setItem('upbyere-name', name); }catch(e){}
    nameBox.classList.add('away'); nameIn.blur();
    updateMe(); $h('hallMe').hidden = mode !== 'idle';
    $h('hallHint').classList.remove('gone');
    $h('hallHint').textContent = touchFirst ? '▲ ▼ walk · ◀ ▶ turn · drag to look · tap the door to knock' : 'Click to look round with the mouse · arrow keys to walk · E to use · right click or G to flick a card · R / F to look up and down · Space to jump · C to crouch';
    return true;
  }
  $h('hallNameOk').onclick = e => { e.stopPropagation(); submitName(); };
  nameIn.addEventListener('keydown', e => { if(e.key === 'Enter'){ e.preventDefault(); submitName(); } });
  nameIn.addEventListener('input', () => { $h('hallNameLabel').textContent = 'Who\'s knocking?'; });
  $h('hallMe').onclick = () => { if(mode === 'idle') showNameCard(); };
  try{ nameIn.value = localStorage.getItem('upbyere-name') || ''; }catch(e){}

  let swingT = 0, lastTap = 0;
  function swingOnce(){ // the door gives a tiny jolt as your knuckles hit it
    const id = ++swingT;
    tween(60, t => { if(id === swingT) knocker.rotation.x = -.7 * t; })
      .then(() => tween(90, t => { if(id === swingT){ knocker.rotation.x = -.7 * (1 - t); doorPivot.position.z = -.006 * (1 - t); } }));
  }
  function knock(){ // one click, one knock
    if(mode === 'entering' || activity) return;
    if(!myNameSet && !submitName()){ showNameCard(); return; }
    const now = performance.now(); if(now - lastTap < 90) return; lastTap = now;
    startAudio(); SFX.knock(); swingOnce();
    $h('hallHint').classList.add('gone');
    if(mode === 'idle'){
      window.knockTaps = [now];
      mode = 'knocking'; $h('hallMe').hidden = true; status('Knock knock…', '');
      window.start(false);
    }else{
      window.knockTaps.push(now);
      if(window.sendLiveTap) window.sendLiveTap(); // they hear it through the door
    }
  }
  $h('hallSolo').onclick = () => {
    if(mode !== 'idle') return;
    if(!myNameSet && !submitName()){ showNameCard(); return; }
    mode = 'knocking'; $h('hallMe').hidden = true; window.start(true);
  };

  function status(msg, sub){
    bubble.hidden = false;
    $h('hallMsg').textContent = msg; $h('hallSub').textContent = sub || '';
    $h('hallCancel').hidden = !/Knocking|Asking|Connecting/i.test(msg);
    if(mode === 'knocking' && /Knocking|Asking/.test(msg)) mode = 'waiting';
  }
  $h('hallCancel').onclick = () => document.getElementById('cancelKnock').click();
  function reset(err){
    mode = 'idle'; window.knockTaps = []; window.cubicleRoom = window.cubicleName = null; // (the office door is the office again)
    $h('hallMe').hidden = !myNameSet; if(!myNameSet) nameBox.classList.remove('away');
    if(err){ bubble.hidden = false; $h('hallMsg').textContent = err; $h('hallSub').textContent = 'Knock again whenever you like.'; $h('hallCancel').hidden = true; setTimeout(() => { if(mode === 'idle') bubble.hidden = true; }, 6000); }
    else bubble.hidden = true;
  }

  // room name: shown on the name card, changeable there
  const info = r => window.roomInfo ? window.roomInfo(r) : { name: r, plaque: r, preset: false };
  const presets = ((window.UPBYERE_HALLWAY || {}).rooms || []).filter(r => r && r.name);
  function setRoom(r){
    const i = info(r);
    $h('hallRoomBtn').textContent = (i.label || i.name) + ' ✎';
    setPlaque(i.preset ? ((window.UPBYERE_HALLWAY || {}).nameplate || {}).small || 'Office of' : 'Room', i.plaque || i.name);
    [...$h('hallRoomPick').children].forEach(b => b.classList.toggle('on', b.dataset.room && info(b.dataset.room).name === i.name));
  }
  const roomIn = document.getElementById('roomIn');
  // pick an office: one room per person
  $h('hallRoomPick').innerHTML = '';
  for(const r of presets){ const b = document.createElement('button'); b.type = 'button'; b.dataset.room = r.name; b.textContent = r.name; b.onclick = () => pickRoom(r.name); $h('hallRoomPick').append(b); }
  setRoom(roomIn.value || (presets[0] && presets[0].name) || 'lobby');
  $h('hallRoomBtn').onclick = () => { const p = $h('hallRoomPick'); p.hidden = !p.hidden; };
  if(presets.length < 2) $h('hallRoom').hidden = true; // just the one room (the boardroom): nothing to pick
  function pickRoom(raw){
    const v = info(raw || 'lobby').name, changed = info(roomIn.value).name !== v;
    roomIn.value = v; setRoom(v); $h('hallRoomPick').hidden = true;
    if(changed){ if(myNameSet) updateMe(); hum.n = 0; hum.last = 0; listenToRoom(); }
  }


  // your camera in the mirror
  function setStream(stream){
    try{
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = stream; v.play().catch(() => {});
      const t = new THREE.VideoTexture(v); t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; // mirrored
      const fit = () => { const ar = (v.videoWidth / v.videoHeight) || 1.333, want = .29 / .39; t.repeat.set(-want / ar, 1); t.offset.set(.5 + want / ar / 2, 0); };
      v.addEventListener('loadedmetadata', fit);
      mirrorMat.map = t; mirrorMat.color.set('#ffffff'); mirrorMat.metalness = 0; mirrorMat.roughness = .4; mirrorMat.emissive = new THREE.Color('#ffffff'); mirrorMat.emissiveMap = t; mirrorMat.emissiveIntensity = .45; mirrorMat.needsUpdate = true;
    }catch(e){}
  }

  /* ---------- things to do: the TV and the arcade ---------- */
  const normA = a => Math.atan2(Math.sin(a), Math.cos(a));
  const playerPose = () => ({ pos: new THREE.Vector3(player.x, eyeH() + jump.y, player.z), yaw: player.heading + look.yaw, pitch: -.03 + look.pitch });
  async function flyTo(pos, yaw, pitch, ms){
    const from = cine ? { pos: cine.pos.clone(), yaw: cine.yaw, pitch: cine.pitch } : { pos: camera.position.clone(), yaw: camera.rotation.y, pitch: camera.rotation.x };
    cine = { pos: from.pos.clone(), yaw: from.yaw, pitch: from.pitch };
    const yawTo = from.yaw + normA(yaw - from.yaw);
    await tween(reduceMotion ? 0 : ms, t => { const e = ease(t); cine.pos.lerpVectors(from.pos, pos, e); cine.yaw = from.yaw + (yawTo - from.yaw) * e; cine.pitch = from.pitch + (pitch - from.pitch) * e; });
  }
  const tanHalf = () => Math.tan(camera.fov * Math.PI / 360);
  function screenRectOf(obj, w, h, z){
    const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => obj.localToWorld(new THREE.Vector3(x, y, z)).project(camera));
    const xs = pts.map(p => (p.x * .5 + .5) * innerWidth), ys = pts.map(p => (-p.y * .5 + .5) * innerHeight);
    return { left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
  }
  function placeTv(){
    const r = screenRectOf(tvGroup, TV_W, TV_H, .032), box = $h('hallTv');
    Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  }
  async function openTv(){
    activity = 'tv'; keys.clear(); bar('tv');
    const d = (TV_H / .74) / 2 / tanHalf() * (camera.aspect < 1.3 ? 1.3 / camera.aspect : 1);
    await flyTo(tvGroup.localToWorld(new THREE.Vector3(0, 0, d)), tvGroup.rotation.y, 0, 900);
    if(activity !== 'tv') return;
    const box = $h('hallTv'), fr = $h('hallTvFrame'), still = $h('hallTvStill');
    $h('hallTvOpen').href = tvConf.url; $h('hallTvGo').href = tvConf.url;
    if(tvConf.embed){ fr.hidden = false; still.hidden = true; if(fr.dataset.src !== tvConf.url){ fr.src = tvConf.url; fr.dataset.src = tvConf.url; } }
    else{ fr.hidden = true; still.hidden = false; $h('hallTvImg').src = tvConf.image || ''; } // the site won't show inside other sites: show its landing page
    placeTv(); box.hidden = false;
  }
  async function openArcade(){
    activity = 'arcade'; keys.clear(); bar('arcade'); startAudio();
    const d = (.375 / .78) / 2 / tanHalf() * (camera.aspect < 1.1 ? 1.25 / camera.aspect : 1);
    const p = arcade.localToWorld(sC.clone().addScaledVector(sN, d).add(new THREE.Vector3(0, .02, 0)));
    await flyTo(p, arcade.rotation.y, tilt, 900);
  }
  // a close-up at something in the office (lobby.js's things: the decks), worked with the mouse right there, like the
  // water cooler: h = { pos, yaw, pitch, text() (for the bar), down/move/up/wheel(ev), key(e, down), drop(e, ev), onClose }
  let focusH = null;
  const focusEv = e => { const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); return { ray, x: e.clientX, y: e.clientY, e, camera, w: r.width, h: r.height }; };
  async function focusOn(h){
    if(activity || mode === 'entering') return;
    if(hallGame && hallGame.held) hallGame.hold(null);
    focusH = h; activity = 'focus'; keys.clear(); bar('focus'); startAudio();
    await flyTo(h.pos, h.yaw, h.pitch, 900);
  }
  canvas.addEventListener('pointerdown', e => { if(activity !== 'focus' || !focusH || !focusH.down) return; canvas.setPointerCapture(e.pointerId); focusH.down(focusEv(e)); });
  canvas.addEventListener('pointermove', e => { if(activity !== 'focus' || !focusH) return; const c = focusH.move && focusH.move(focusEv(e)); canvas.style.cursor = c || 'default'; });
  canvas.addEventListener('wheel', e => { if(activity !== 'focus' || !focusH || !focusH.wheel) return; e.preventDefault(); focusH.wheel(focusEv(e)); }, { passive: false });
  addEventListener('dragover', e => { if(activity === 'focus' && focusH && focusH.drop) e.preventDefault(); });
  addEventListener('drop', e => { if(activity !== 'focus' || !focusH || !focusH.drop) return; e.preventDefault(); focusH.drop(e, focusEv(e)); });
  async function closeActivity(quick){
    if(!activity) return;
    const was = activity; activity = null; bar(null);
    if(was === 'focus'){ const h = focusH; focusH = null; canvas.style.cursor = 'default'; if(h && h.onClose) h.onClose(); }
    if(was === 'tv'){ $h('hallTv').hidden = true; const fr = $h('hallTvFrame'); fr.src = 'about:blank'; fr.dataset.src = ''; }
    if(was === 'arcade') game.setAttract();
    if(was === 'mirror'){ $h('hallEight').hidden = true; $h('eightBall').className = ''; $h('eightQ').blur(); }
    if(was === 'water'){ pourId++; pouring = false; cupGroup.visible = false; glassGroup.visible = false; stream.visible = false; bubbles.forEach(b => b.visible = false); }
    if(quick) return;
    const back = playerPose(); await flyTo(back.pos, back.yaw, back.pitch, 700);
    if(!activity && mode !== 'entering') cine = null;
  }
  function bar(which){
    if(which) unlockMouse(); // the TV, arcade, cooler and mirror need a normal pointer
    $h('hallActBar').hidden = !which; hallEl.classList.toggle('inAct', !!which);
    $h('hallActText').textContent = which === 'focus' ? (focusH && focusH.text ? focusH.text() : '') : which === 'tv' ? (tvConf.title || 'TV') : which === 'arcade' ? (touchFirst ? '◀ ▶ run · ▲ ▼ climb and duck · Jump · Bark (throws the ball too)' : '← → run · Space jump (on heads too) · ↑ ↓ climb, duck, steer · X bark or throw · Esc to leave') : which === 'water' ? (touchFirst ? 'Tap the blue tap for water, the red tap for wine' : 'Blue tap (←) for water, red tap (→) for wine · Esc to leave') : which === 'mirror' ? 'Mirror, mirror on the wall…' : '';
    $h('hallArcadePads').hidden = !(which === 'arcade' && touchFirst);
    $h('hallTvOpen').hidden = which !== 'tv';
    $h('hallPrompt').hidden = true;
  }
  $h('hallActClose').onclick = e => { e.stopPropagation(); closeActivity(); };
  /* ---------- the mirror is a magic 8-ball: ask it anything, it answers (the question goes nowhere) ---------- */
  const EIGHT = ['It is certain', 'It is decidedly so', 'Without a doubt', 'Yes, definitely', 'You may rely on it',
    'As I see it, yes', 'Most likely', 'Outlook good', 'Yes', 'Signs point to yes',
    'Reply hazy, try again', 'Ask again later', 'Better not tell you now', 'Cannot predict now', 'Concentrate and ask again',
    "Don't count on it", 'My reply is no', 'My sources say no', 'Outlook not so good', 'Very doubtful'];
  let lastEight = -1, eightT = 0;
  function placeEight(){
    const r = screenRectOf(mirrorGroup, .58, .78, .012), size = Math.min(r.width, r.height) * .92, b = $h('eightBall');
    Object.assign(b.style, { left: r.left + r.width / 2 - size / 2 + 'px', top: r.top + r.height / 2 - size / 2 + 'px', width: size + 'px', height: size + 'px' });
  }
  async function openMirror(){
    activity = 'mirror'; keys.clear(); bar('mirror'); startAudio();
    const d = .78 / 2 / tanHalf() / .62;
    await flyTo(mirrorGroup.localToWorld(new THREE.Vector3(0, -.06, d)), mirrorGroup.rotation.y, 0, 900);
    if(activity !== 'mirror') return;
    $h('hallEight').hidden = false; placeEight(); $h('eightQ').value = ''; $h('eightNote').textContent = '';
    if(!touchFirst) $h('eightQ').focus();
  }
  $h('eightForm').addEventListener('submit', e => {
    e.preventDefault(); e.stopPropagation();
    const q = $h('eightQ'); if(!q.value.trim()){ shake($h('eightForm')); $h('eightNote').textContent = 'Ask it something first.'; q.focus(); return; }
    q.value = ''; q.placeholder = 'Ask another…'; $h('eightNote').textContent = ''; if(touchFirst) q.blur();
    let i; do i = Math.floor(Math.random() * EIGHT.length); while(i === lastEight); lastEight = i;
    const b = $h('eightBall'), id = ++eightT;
    b.className = 'swirl'; blip(180, 120, .5, .06); // the mirror clouds over...
    setTimeout(() => { if(id !== eightT) return; $h('eightText').textContent = EIGHT[i]; b.className = 'show'; blip(520, 260, .35, .1); }, 1100); // ...and the answer floats up
  });
  $h('eightQ').addEventListener('keydown', e => { e.stopPropagation(); if(e.key === 'Escape') closeActivity(); });
  async function openWater(){
    if(phys && phys.coolerBroken()){ if(hallGame) hallGame.say('It\'s empty. It\'s all on the carpet.', 1800); return; }
    if(canConsume()){ hallGame.say('Your hands are full. Finish it or throw it first.'); return; }
    if(hallGame && hallGame.held) hallGame.hold(null);
    activity = 'water'; keys.clear(); bar('water'); startAudio();
    await flyTo(cooler.localToWorld(new THREE.Vector3(-.03, 1.32, 1.25)), cooler.rotation.y, -.36, 900);
  }
  let pourId = 0, pouring = false;
  function blip(f0, f1, dur, vol){ const a = SFX.ctx(); if(!a || !soundOn) return; const t = a.currentTime, o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .02); }
  const glug = () => blip(260 + Math.random() * 160, 120 + Math.random() * 60, .09, .12);
  const gulp = () => { blip(170, 85, .16, .2); setTimeout(() => blip(400, 250, .05, .05), 60); };
  // which tap was clicked? the blue one on the left is water, the red one on the right is wine
  function tapAt(e){
    const r = canvas.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v, camera); const h = ray.intersectObject(cooler, true)[0];
    if(!h) return null;
    const lp = cooler.worldToLocal(h.point.clone());
    return lp.y > .45 && lp.y < 1.0 ? (lp.x < 0 ? 'water' : 'wine') : null;
  }
  const DRINKS = {
    water: { vessel: () => cupGroup, liquid: () => water, home: () => cupHome, tap: () => tapPos, max: .075, base: .002, col: '#58aef0', fill: 2300 },
    wine: { vessel: () => glassGroup, liquid: () => wine, home: () => glassHome, tap: () => tapPosRed, max: .05, base: .074, col: '#7a0f22', fill: 2000 },
  };
  async function pour(kind = 'water'){
    if(pouring || activity !== 'water') return;
    const D = DRINKS[kind], vessel = D.vessel(), liq = D.liquid(), home = D.home(), tap = D.tap();
    pouring = true; const id = ++pourId; const alive = () => id === pourId && activity === 'water';
    $h('hallActText').textContent = kind === 'wine' ? 'Pouring a glass of red…' : 'Pouring a cup of water…';
    const setLevel = lv => { liq.scale.y = Math.max(.001, lv); liq.position.y = D.base + lv / 2; };
    vessel.position.copy(home); vessel.rotation.set(0, 0, 0); vessel.visible = true; setLevel(0);
    // fill
    streamMat.color.set(D.col); stream.position.x = tap.x; stream.position.z = tap.z; stream.visible = true; let lastGlug = 0;
    await tween(D.fill, t => {
      if(!alive()) return;
      const level = D.max * t; setLevel(level);
      const top = home.y + D.base + level, len = tap.y - top; stream.scale.y = Math.max(.001, len); stream.position.y = top + len / 2;
      const now = performance.now(); if(now - lastGlug > 260){ lastGlug = now; glug(); }
      bubbles.forEach((b, i) => { const ph = (t * 3 + i / bubbles.length) % 1; b.visible = true; b.position.set(bottleBase.x + Math.sin(i * 2.4) * .06, bottleBase.y + ph * .38, bottleBase.z + Math.cos(i * 2.4) * .06); });
    });
    stream.visible = false; bubbles.forEach(b => b.visible = false);
    if(!alive()){ pouring = false; vessel.visible = false; return; }
    await sleep(300);
    if(hallGame){ // pick it up and walk about with it: left click to drink, right click to throw
      const at = vessel.getWorldPosition(new THREE.Vector3()); vessel.visible = false; pouring = false;
      hallGame.hold(kind, at); hallGame.say(touchFirst ? `${kind === 'wine' ? 'A glass of red' : 'A cup of water'}. Drink button to drink, tap to throw.` : `${kind === 'wine' ? 'A glass of red' : 'A cup of water'}. Left click to drink, right click to throw.`);
      closeActivity(); return;
    }
    // drink
    const from = vessel.position.clone(), fwd = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation), to = camera.position.clone().add(fwd.multiplyScalar(.2)).add(new THREE.Vector3(0, kind === 'wine' ? -.13 : -.07, 0));
    await tween(700, t => { if(alive()) vessel.position.lerpVectors(from, to, ease(t)); });
    for(let g = 0; g < 3 && alive(); g++){
      gulp();
      await tween(380, t => { if(!alive()) return; vessel.rotation.z = -(.5 + (g + t) * .35); setLevel(D.max * (1 - (g + t) / 3)); });
    }
    vessel.visible = false; pouring = false;
    if(!alive()) return;
    const today = key => { let n = 1; try{ const d = new Date().toDateString(), c = JSON.parse(localStorage.getItem(key) || '{}'); n = c.date === d ? c.n + 1 : 1; localStorage.setItem(key, JSON.stringify({ date: d, n })); }catch(e){} return n; };
    if(kind === 'water'){
      const cups = today('upbyere-cups');
      const wasDrunk = dizzy() > 0, left = Drunk.water(); // 10 s off per cup
      $h('hallActText').textContent = `Ahh, refreshing. That's ${cups} cup${cups > 1 ? 's' : ''} today.` + (wasDrunk ? (left > 2 ? ` Sobering up: ${left}s to go.` : ' Feeling better!') : '');
    }else{
      today('upbyere-wine');
      const n = Drunk.wine(); if(n >= 3) drunk.nextHic = performance.now() + 1500;
      $h('hallActText').textContent = n === 1 ? 'Cheers! 🍷 Very nice.' : n === 2 ? 'Ooh, that went down well. Maybe slow down…' : n === 3 ? 'Whoa… *hic* … 3 glasses. The hallway\'s spinning.' : `*hic* … glass number ${n}. That's another 10 seconds. (${Drunk.left()}s)`;
    }
    setTimeout(() => { if(activity === 'water' && !pouring) bar('water'); }, 3500);
  }

  /* ---------- too much wine: the timing lives in window.Drunk (index.html), so it follows you into the meeting ---------- */
  const drunk = { nextHic: 0, hic: 0 };
  const dizzy = () => window.Drunk ? Drunk.level() : 0;
  function dizzyFrame(dt, t){
    const d = mode === 'entering' ? 0 : dizzy(), el = $h('hallDizzy');
    if(postMat) postMat.uniforms.uDrunk.value = d, postMat.uniforms.uTime.value = t;
    const fov = baseFov + Math.sin(t * .55) * 5 * d; if(Math.abs(camera.fov - fov) > .01){ camera.fov = fov; camera.updateProjectionMatrix(); }
    if(!d){ if(!el.hidden) el.hidden = true; return 0; }
    el.hidden = false; el.textContent = `🥴 Drunk… ${Drunk.left()}s`;
    const now = performance.now();
    if(now > drunk.nextHic){ drunk.nextHic = now + 4000 + Math.random() * 5000; drunk.hic = 1; blip(620, 260, .09, .14); setTimeout(() => blip(380, 200, .05, .06), 70); }
    drunk.hic = Math.max(0, drunk.hic - dt * 4);
    if(!cine && !activity){
      // you veer off and stagger sideways while you walk
      player.heading += Math.sin(t * .8) * Math.sin(t * .37 + 1) * dt * .75 * d;
      const moving = keys.size || stick.f;
      const side = Math.sin(t * 1.7) * (moving ? 1.1 : .25) * d * dt, sx = Math.cos(player.heading) * side, sz = -Math.sin(player.heading) * side;
      if(free(player.x + sx, player.z)) player.x += sx;
      if(free(player.x, player.z + sz)) player.z += sz;
    }
    return d;
  }
  const pad = (id, kind) => { const b = $h(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); game.input(kind, true); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => b.addEventListener(t, () => { if(kind !== 'bark') game.input(kind, false); })); };
  pad('hallJump', 'jump'); pad('hallBark', 'bark'); pad('hallLeft2', 'left'); pad('hallRight2', 'right'); pad('hallUp2', 'up'); pad('hallDown2', 'down');

  /* ---------- you're in: walk to the door, open it and walk through ---------- */
  let screenTex = null;
  async function enter(){
    mode = 'entering'; unlockMouse();
    await closeActivity(true); keys.clear(); stick.f = stick.turn = 0;
    bubble.hidden = true; nameBox.classList.add('away'); $h('hallHint').classList.add('gone'); $h('hallPrompt').hidden = true; $h('hallStick').hidden = true; $h('hallJumpBtn').hidden = true; $h('hallCrouchBtn').hidden = true; $h('hallScore').hidden = true; crouch = false;
    // what's through the door: the 3D boardroom itself (a portal), or failing that a picture of the meeting on the far wall
    const stage = (window.meetingCanvas && window.meetingCanvas()) || document.getElementById('stage');
    if(window.cubicleRoom){ // a toilet cubicle: walk in through its own door, into the cubicle's 3D room
      const n = +String(window.cubicleRoom).split('-loo-')[1], cd = hallGame && hallGame.cubicleDoor(n);
      if(cd && window.Board && Board.portalView && Board.setLayout && stage.id === 'boardCanvas'){
        Board.setLayout('cubicle'); portalFrom = { x: cd.x, z: cd.z, ry: cd.ry }; // the cubicle's inside is +z of its door, turned by ry
        const t = new THREE.CanvasTexture(stage); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false;
        portalMat.uniforms.tex.value = t; portal = { tex: t, live: true };
        const box = add(new THREE.BoxGeometry(cd.w - .03, H - .05, 1.34), portalMat, cd.x + cd.dx * .69, (H - .05) / 2, cd.z + cd.dz * .69, 0, cd.rot, 0, scene); // inside the cubicle, in front of its back wall cd.inside(false);
        const here = cine ? cine.pos.clone() : camera.position.clone(), front = new THREE.Vector3(cd.x - cd.dx * .95, 1.62, cd.z - cd.dz * .95), inHeading = Math.atan2(-cd.dx, -cd.dz);
        await flyTo(front, inHeading, 0, Math.min(3000, Math.max(600, here.distanceTo(front) * 420)));
        creak(); stopListening(); if(music){ const a = SFX.ctx(); music.out.gain.setTargetAtTime(0, a.currentTime, .5); setTimeout(() => music.stop(), 3000); }
        if(murmur){ const a = SFX.ctx(); murmur.level.gain.setTargetAtTime(0, a.currentTime, .5); setTimeout(() => murmur.stop(), 3000); }
        if(buzz){ const a = SFX.ctx(); buzz.gain.setTargetAtTime(0, a.currentTime, .6); }
        $h('hallMe').hidden = true; document.querySelector('.hallCorner').classList.add('gone');
        cd.open(true); await sleep(reduceMotion ? 100 : 700);
        await flyTo(new THREE.Vector3(cd.x + cd.dx * .45, 1.62, cd.z + cd.dz * .45), inHeading, -.08, 1500);
        portal.live = false; if(Board.arrive) Board.arrive('walk');
        await tween(300, t => { hallEl.style.opacity = String(1 - t); }); box.visible = false;
        stop(); return;
      }
      await tween(600, t => { hallEl.style.opacity = String(1 - t); }); stop(); return; // (no 3D: just fade into the call)
    }
    if(window.Board && Board.portalView && stage.id === 'boardCanvas'){
      const t = new THREE.CanvasTexture(stage); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false;
      portalMat.uniforms.tex.value = t; portal = { tex: t, live: true }; roomBox.material = portalMat; screenMesh.visible = false;
    }
    // walk to the door
    const here = cine ? cine.pos.clone() : camera.position.clone(), doorFront = new THREE.Vector3(0, 1.62, Math.min(3.2, Math.max(2.4, here.z)));
    await flyTo(doorFront, 0, 0, Math.min(3200, Math.max(700, here.distanceTo(doorFront) * 420)));
    if(!portal){ screenTex = new THREE.CanvasTexture(stage); screenTex.colorSpace = THREE.SRGBColorSpace; }
    screenMat.map = screenTex; screenMat.color.set('#ffffff'); screenMat.needsUpdate = true;
    const aspect = stage.width / stage.height || 16 / 9, sw = 3.6, sh = sw / aspect;
    screenMesh.scale.set(sw, sh, 1);
    creak(); stopListening();
    if(music){ const a = SFX.ctx(); music.out.gain.setTargetAtTime(0, a.currentTime, .5); setTimeout(() => music.stop(), 3000); }
    if(murmur){ const a = SFX.ctx(); murmur.door.frequency.setTargetAtTime(2400, a.currentTime, .4); murmur.level.gain.setTargetAtTime(0, a.currentTime + .6, .5); setTimeout(() => murmur.stop(), 3000); }
    if(buzz){ const a = SFX.ctx(); buzz.gain.setTargetAtTime(0, a.currentTime, .6); }
    $h('hallMe').hidden = true; document.querySelector('.hallCorner').classList.add('gone');
    await tween(reduceMotion ? 300 : 1500, t => { const e = ease(t); doorPivot.rotation.y = -e * 1.85; roomLight.intensity = e * 14; roomGlow.intensity = 2.2 + e * 4; });
    if(portal){
      // straight through the door and into the room
      await flyTo(new THREE.Vector3(0, 1.62, -1.05), 0, -.08, 2200);
      portal.live = false;                                      // hold the last frame here...
      if(Board.arrive) Board.arrive('walk');                    // ...while the room itself carries on from the same spot
    }else{
      // walk through, ending where the meeting on the far wall lines up exactly with the meeting in the app behind
      const v = window.stageView ? window.stageView() : stage.getBoundingClientRect(), tanH = tanHalf();
      const d = Math.min(5, sh * innerHeight / (2 * tanH * Math.max(1, v.height))); // always end up through the doorway
      const ndcX = (v.left + v.width / 2) / innerWidth * 2 - 1, ndcY = 1 - (v.top + v.height / 2) / innerHeight * 2;
      const end = new THREE.Vector3(-ndcX * d * tanH * camera.aspect, 1.6 - ndcY * d * tanH, -5.6 + d);
      await flyTo(end, 0, 0, 2400);
    }
    await sleep(reduceMotion ? 0 : 150);
    await tween(portal ? 300 : 450, t => { hallEl.style.opacity = String(1 - t); });
    if(!portal && window.Board && Board.arrive) Board.arrive('walk'); // and on to your seat
    stop();
  }

  /* ---------- render loop ---------- */
  let running = true, first = true, lastNow = performance.now();
  // the retro pass: draw the hallway small, then squash its colours to 15-bit with a 4x4 ordered dither
  const lowRT = RETRO ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true }) : null;
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let baseFov = 60, postMat = null;
  if(RETRO) postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: lowRT.texture }, uDrunk: { value: 0 }, uTime: { value: 0 }, uRetro: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uDrunk, uTime, uRetro; varying vec2 vUv;
      float bayer(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = x + y * 4;
        int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); return float(m[i]) / 16.0 - .47; }
      void main(){
        vec2 uv = vUv + vec2(sin(vUv.y * 9.0 + uTime * 1.9) * .006, cos(vUv.x * 7.0 + uTime * 1.4) * .004) * uDrunk; // swimmy
        vec2 ghost = vec2(sin(uTime * .9), cos(uTime * .63)) * .018 * uDrunk;                                          // seeing double
        gl_FragColor = mix(texture2D(tDiffuse, uv), texture2D(tDiffuse, uv + ghost), .42 * uDrunk);
        vec3 raw = gl_FragColor.rgb; float through = step(gl_FragColor.a, .5); // the boardroom through the door: already finished
        #include <tonemapping_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, raw, through);
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, floor(gl_FragColor.rgb * 31.0 + .5 + bayer(gl_FragCoord.xy) * .9) / 31.0, uRetro); // (uRetro 0: none of it)
        gl_FragColor.a = 1.0;
      }`,
    depthTest: false, depthWrite: false,
  })));
  // how much of the console look there is: 1 all of it; it fades out deep in the dark of the tunnel (lobby.js says how
  // much), so the website's animation at the end, which isn't pixelated, carries straight on from what you were seeing
  let retroAmt = 1;
  function setRetro(a){
    a = Math.round(a * 12) / 12; if(a === retroAmt) return; // (in steps: each one's a new picture size)
    retroAmt = a; if(postMat) postMat.uniforms.uRetro.value = a; resize();
  }
  function resize(){
    const w = innerWidth, h = innerHeight;
    if(RETRO){
      const k = 1 + (Math.max(1, Math.min(w, h) / LINES) - 1) * retroAmt, lw = Math.round(w / k), lh = Math.round(h / k); // (retroAmt 0: full size)
      renderer.setSize(lw, lh, false); lowRT.setSize(lw, lh);
    }else renderer.setSize(w, h, false);
    camera.aspect = w / h;
    baseFov = w / h < .8 ? 72 : 60; camera.fov = baseFov;
    camera.updateProjectionMatrix();
    if(activity === 'tv' && !$h('hallTv').hidden) requestAnimationFrame(placeTv);
    if(activity === 'mirror') requestAnimationFrame(placeEight);
  }
  addEventListener('resize', resize); resize();
  function frame(now){
    if(!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(.12, (now - lastNow) / 1000); lastNow = now; // keeps pace on slower devices
    const t = now / 1000;
    pollPad(dt);
    if(!cine && !activity && mode !== 'entering' && !(lobby && lobby.busy())){ movePlayer(dt); updateJump(dt); }
    else walking += (0 - walking) * Math.min(1, dt * 8); // (held still: no more bobbing along)
    if(lobby && mode !== 'entering'){ lobby.update(dt); if(RETRO) setRetro(lobby.retro()); }
    else if(lobby && mode === 'entering') lobby.stop();
    const dz = dizzyFrame(dt, t);
    look.yaw += (target.yaw - look.yaw) * .07; look.pitch += (target.pitch - look.pitch) * .07;
    if(cine){ camera.position.copy(cine.pos); camera.rotation.set(cine.pitch, cine.yaw, 0); }
    else{
      const bob = Math.sin(t * 9) * .028 * walking + Math.sin(t * 1.6) * .01 * (1 - walking);
      camera.position.set(player.x, eyeH() + bob * (jump.air ? 0 : 1) * (1 - .6 * crouchT) + jump.y, player.z);
      camera.rotation.set(-.03 + look.pitch + Math.sin(t * .9) * .05 * dz - drunk.hic * .04, player.heading + look.yaw + Math.sin(t * .6) * .07 * dz, Math.sin(t * .7) * .11 * dz);
    }
    if(phys && mode !== 'entering') phys.update(dt);
    spill.material.color.setHSL(.1, 1, .7 + Math.sin(t * 2.2) * .05);
    signStrip.offset.x += ((meetingOn() ? 0 : 1 / 3) - signStrip.offset.x) * Math.min(1, dt * 6); // slide the sign across
    const fl = (Math.sin(t * 0.7) > .93 && Math.random() < .35) || Math.random() < .004; flicker.color.set(fl ? '#8f8a70' : '#fffbe6');
    updateCards(dt);
    if(hallGame){ hallGame.update(dt, t); for(let n = 1; n <= (hallGame.cubicles || 2); n++){ const h = cubHum[n]; hallGame.setEngaged(n, !!(h && h.n > 0 && Date.now() - h.last < 3000)); } }
    game.update(dt); gameTex.needsUpdate = true;
    if(screenTex) screenTex.needsUpdate = true;
    if(mode !== 'entering' && !activity) placeFloat(nameBox, nameAnchor(), .02);
    if(!activity && !cine && mode !== 'entering'){
      const n = phys && phys.holding() ? null : nearestThing(), p = $h('hallPrompt'); // (hands full of something from physics.js: E's for that)
      if(n){ p.hidden = false; p.textContent = ({ tv: touchFirst ? 'Tap the TV to watch' : 'Press E to watch the TV', arcade: touchFirst ? 'Tap the arcade to play' : 'Press E to play the arcade', water: phys && phys.coolerBroken() ? 'The water cooler\'s smashed' : touchFirst ? 'Tap the cooler for a drink' : 'Press E for a drink', mirror: touchFirst ? 'Tap the mirror to ask it a question' : 'Press E to ask the mirror a question', fax: touchFirst ? 'Tap the fax machine to fax us your ideas' : 'Press E to fax us your ideas' })[n] || (n.startsWith('near:') && lobby ? lobby.nearLabel(n.slice(5), touchFirst) : ''); }
      else{ const t = phys && !handsFull() && !(lobby && lobby.seated()) && phys.prompt(centreRay(null)); p.hidden = !t; if(t) p.textContent = t; } // (something you could pick up, or shove)
    }
    if(portal && portal.live){
      camera.updateMatrixWorld(); window.Board.portalView(camera, portalFrom); portal.tex.needsUpdate = true;
      if(RETRO) portalMat.uniforms.res.value.set(lowRT.width, lowRT.height); else renderer.getDrawingBufferSize(portalMat.uniforms.res.value);
    }
    shadowTick(dt);
    if(RETRO){ renderer.setRenderTarget(lowRT); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam); }
    else renderer.render(scene, camera);
    if(first){ first = false; $h('hallLoading').classList.add('gone'); }
  }
  requestAnimationFrame(frame);
  function stop(){
    running = false;
    window.Hall = null;
    if(lobby) lobby.stop();
    hallEl.remove();
    renderer.dispose();
  }

  $h('hallHint').textContent = touchFirst ? 'Hold ▲ ▼ to walk, ◀ ▶ to turn · or drag the screen to look round' : 'Arrow keys or W A S D to walk · click to look round with the mouse · E to use · right click or G to flick a card · Space to jump';
  listenToRoom();
  window.Hall = {
    active: true, status, reset, setStream, enter,
    _test: { office, lobby: () => lobby, phys: () => phys, goto(x, z, heading, pitch = 0){ player.x = x; player.z = z; if(heading != null) player.heading = heading; look.yaw = target.yaw = 0; look.pitch = target.pitch = pitch; }, pickAt(x, y){ const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1), camera); return r.intersectObjects(scene.children, true).slice(0, 3).map(h => { const chain = []; for(let o = h.object; o; o = o.parent) chain.push(o.name || o.type); return { d: +h.distance.toFixed(2), p: h.point.toArray().map(v => +v.toFixed(2)), geo: h.object.geometry.type, w: h.object.geometry.parameters, chain: chain.join('<'), mat: h.object.material.map ? 'map' : h.object.material.color && h.object.material.color.getHexString() }; }); }, info: () => renderer.info.render, frames: () => frameInfo, cards: () => cards.map(c => [+c.m.position.x.toFixed(2), +c.m.position.y.toFixed(2), +c.m.position.z.toFixed(2), c.flying]), crouch: on => toggleCrouch(on), tapScreen: k => { const p = cooler.localToWorld(new THREE.Vector3(k === 'wine' ? .06 : -.06, .77, .21)).project(camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight }; }, dizzy: () => dizzy(),  use, teleport(x, z, h){ player.x = x; player.z = z; player.heading = h; target.yaw = target.pitch = 0; } },
    game: () => hallGame, project: (x, y, z) => { const p = new THREE.Vector3(x, y, z).project(camera); return { clientX: (p.x + 1) / 2 * innerWidth, clientY: (1 - p.y) / 2 * innerHeight }; }, throwCard, _cardsRaw: () => cards, _cards: () => cards.map(c => ({ p: c.m.position.toArray().map(v => +v.toFixed(2)), b: c.bounces, f: c.flying, age: +c.age.toFixed(2) })), cam: () => camera.position.toArray().map(v => +v.toFixed(2)), cardCount: () => cards.length, cardsFlying: () => cards.filter(c => c.flying).length,
    state: () => ({ mode, activity, name: myNameSet, sound: soundOn, music: !!music, murmur: !!murmur, player: { ...player }, game: game.state, room: { ...hum, fresh: Date.now() - hum.last < 3000 } }),
  };
  document.dispatchEvent(new Event('hall-ready'));
}
