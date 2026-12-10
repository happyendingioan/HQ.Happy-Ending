/*
  The Happy Rooms: the boardroom.
  The meeting as a 3D room in the N64 / PS1 style: a long table, leather chairs, a projector screen, and one
  blocky character per person, dressed in 90s power suits, with their live camera face stretched across the
  front of the head (and smeared round the sides, like the photo-faces of the era).

  - You sit at the head of the table; everyone else is round it, turned towards you (it's your meeting).
  - Drag to look around, scroll to zoom, click someone to zoom in on them, click again (or double-click) to reset.
  - Talking moves your hands; talk for a long time and you get up and pace about importantly.
  - Whoever shares their screen gets up and presents beside the projector screen.

  The app (index.html) provides window.boardPeople(): [{ id, name, isMe, video, face: [x, y, w, h] (0-1 in the
  video), level (0-1), micOn, gender, look }] and window.boardScreen(): null | { stream, who }.
  Everything here is original artwork made in code.
*/
import { viewPane } from './views.js';
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
let THREE;

/* ---------- 90s business chic: what everyone's wearing ---------- */
export const LOOKS = {
  suits: ['#16171b', '#2b2d33', '#4a4d55', '#1b2540', '#22314f', '#3b2a1f', '#5a4330', '#3d3a2c', '#33303a'],
  ties: ['#b3122b', '#7a1230', '#e0a21b', '#1f5fa8', '#2e7d4f', '#6b2c8f', '#d4486e', '#0f8a8a', '#e3661d', '#c9b037'],
  tiePatterns: ['plain', 'stripe', 'paisley', 'dots', 'geo'],
  shirts: ['#f4f4f0', '#dbe7f3', '#f1dfe4', '#f3eedb', '#e8e8e8'],
  hair: ['#15100c', '#2e2016', '#4a3020', '#6b4a2a', '#a87c48', '#c9a36a', '#7d7d7d', '#5a1f12'],
  // women mix and match: a bold jacket with neutral trousers (or now and then a matching suit)
  jacketsW: ['#c8243a', '#1f6fb2', '#e0a21b', '#2e7d4f', '#d4486e', '#0f8a8a', '#6b2c8f', '#e3661d', '#f1e6cf', '#16171b', '#22314f', '#c9b037'],
  trousersW: ['#d8c7a6', '#16171b', '#22314f', '#8a8c92', '#efe7d6', '#b89b72', '#5a4330'],
  suitsW: ['#8a8c92', '#6e7076', '#2b2d33', '#22314f', '#b89b72', '#d8c7a6', '#efe7d6', '#16171b'],
  blouses: ['#f4f4f0', '#f3eedb', '#16171b', '#f1dfe4', '#dbe7f3'],
};
function womanLook(pick){
  // 80s power dressing: a long open double-breasted jacket (often a matching suit, now and then a bold colour), or just a
  // crisp blouse tucked into belted, pleated trousers
  const style = Math.random() < .6 ? 'jacket' : 'blouse', matching = Math.random() < .55;
  const jacketW = matching ? pick(LOOKS.suitsW) : pick(LOOKS.jacketsW), check = matching && Math.random() < .4;
  return { style, jacketW, trousersW: matching ? jacketW : pick(LOOKS.trousersW), blouse: Math.random() < .7 ? '#f4f4f0' : pick(LOOKS.blouses),
    pinstripeW: !check && Math.random() < .15, pinstripeJacket: matching, check, checkTrousers: check, belt: pick(['#3a2416', '#16171b', '#6b3a1f', '#16171b']) };
}
export function randomLook(){
  const pick = a => a[Math.floor(Math.random() * a.length)];
  return {
    suit: pick(LOOKS.suits), pinstripe: Math.random() < .45, double: Math.random() < .55,
    tie: pick(LOOKS.ties), tie2: pick(LOOKS.ties), tiePattern: pick(LOOKS.tiePatterns),
    shirt: pick(LOOKS.shirts), hair: pick(LOOKS.hair), skirt: Math.random() < .5,
    jacket: Math.random() < .6, braces: pick(['#b3122b', '#1b2540', '#7a1230', '#2e7d4f', '#c9b037', '#16171b']), // jacket off and braces on, for some
    shoes: pick(['#1c1512', '#141414', '#3a2416']), body: Math.random(), // body: which of the character models they get
    ...womanLook(pick),
  };
}
// Christmas costumes (Santa, an elf): only from 1 December to 1 January. After 20 shuffles there's a chance of one.
export const COSTUMES = ['santa', 'elf'];
// hats from lost property (lobby/eggs.js): any time of year, as are the costumes if they came from there (found: true)
export const HATS = ['sombrero', 'viking', 'crown', 'chef', 'clown', 'propeller', 'party'];
export function santaSeason(now = new Date()){ return now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() === 1); }
const costumed = (l, costume) => ({ ...l, costume, casual: false, pinstripe: false, pinstripeW: false, check: false, checkTrousers: false, style: 'jacket', jacket: true, skirt: false });
export function costumeLook(costume = 'santa'){ return costumed(randomLook(), costume); }
export const santaLook = () => costumeLook('santa');
// The shuffle on the name card picks who you are: mostly people in work clothes (men and women about equally), now and
// then someone dressed down in their own clothes or Santa (any time of year), and very rarely Shakespeare: the bronze
// statue from the street, with your face on it. Returns { gender, look, kind }.
export const SHUFFLE_ODDS = { bard: .02, santa: .08, casual: .10 }; // the rest: work clothes
export function shuffleLook(prevKind){
  let kind = 'work';
  for(let t = 0; t < 3; t++){ // (the same special twice in a row would feel broken, so roll again)
    const r = Math.random();
    kind = r < SHUFFLE_ODDS.bard ? 'bard' : r < SHUFFLE_ODDS.bard + SHUFFLE_ODDS.santa ? 'santa' : r < SHUFFLE_ODDS.bard + SHUFFLE_ODDS.santa + SHUFFLE_ODDS.casual ? 'casual' : 'work';
    if(kind === 'work' || kind !== prevKind) break;
  }
  const gender = kind === 'bard' ? 'man' : Math.random() < .5 ? 'woman' : 'man';
  let look = randomLook();
  if(kind === 'casual') look = { ...look, casual: true };
  if(kind === 'santa' || kind === 'bard') look = { ...costumed(look, kind), anytime: true };
  return { gender, look, kind };
}
export const lookKind = l => !l ? 'work' : l.costume === 'bard' ? 'bard' : l.costume === 'santa' || l.santa ? 'santa' : l.costume === 'elf' ? 'elf' : l.casual ? 'casual' : 'work';
const HEX = /^#[0-9a-f]{6}$/i;
export function cleanLook(l){
  const d = randomLook(); if(!l || typeof l !== 'object') return d;
  const costume = l.santa ? 'santa' : COSTUMES.includes(l.costume) || l.costume === 'bard' ? l.costume : null;
  // Christmas costumes are for December, unless they came from lost property (found) or the name card's shuffle (anytime)
  if(costume) return santaSeason() || l.found || l.anytime || costume === 'bard' ? { ...costumed(cleanLook({ ...l, santa: false, costume: null }), costume), found: !!l.found, anytime: !!l.anytime } : cleanLook({ ...l, santa: false, costume: null, anytime: false }); // out of season: back into a suit (unless it came from lost property)
  const col = (v, f) => typeof v === 'string' && HEX.test(v) ? v : f;
  return { suit: col(l.suit, d.suit), pinstripe: !!l.pinstripe, double: !!l.double, tie: col(l.tie, d.tie), tie2: col(l.tie2, d.tie2),
    tiePattern: LOOKS.tiePatterns.includes(l.tiePattern) ? l.tiePattern : 'plain', shirt: col(l.shirt, d.shirt), hair: col(l.hair, d.hair), skirt: !!l.skirt,
    jacket: l.jacket !== false, braces: col(l.braces, d.braces), shoes: col(l.shoes, d.shoes),
    body: Number.isFinite(l.body) && l.body >= 0 && l.body < 1 ? l.body : d.body,
    jacketW: col(l.jacketW, d.jacketW), trousersW: col(l.trousersW, d.trousersW), blouse: col(l.blouse, d.blouse), belt: col(l.belt, d.belt),
    style: l.style === 'blouse' || l.style === 'jacket' ? l.style : d.style, check: typeof l.check === 'boolean' ? l.check : d.check, checkTrousers: typeof l.checkTrousers === 'boolean' ? l.checkTrousers : d.checkTrousers,
    pinstripeW: typeof l.pinstripeW === 'boolean' ? l.pinstripeW : d.pinstripeW, pinstripeJacket: !!l.pinstripeJacket, hat: HATS.includes(l.hat) ? l.hat : null, casual: !!l.casual };
}

const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = c => Math.max(0, Math.min(255, Math.round(c * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
function canvasTex(w, h, draw){
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}
function suitCloth(c, w, h, look){
  c.fillStyle = look.suit; c.fillRect(0, 0, w, h);
  for(let i = 0; i < w * h / 6; i++){ c.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,0,0'},.05)`; c.fillRect(Math.random() * w, Math.random() * h, 1, 1); }
  if(look.pinstripe){ c.fillStyle = 'rgba(230,230,230,.28)'; for(let x = 2; x < w; x += 6) c.fillRect(x, 0, 1, h); }
}
function shirtCloth(c, w, h, look){
  c.fillStyle = look.shirt; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(0,0,0,.06)'; for(let y = 6; y < h; y += 14) c.fillRect(0, y, w, 2); // creases
}
function drawTie(c, mid, top, bot, look, woman){
  const tw = woman ? 10 : 13;
  c.fillStyle = look.tie; c.beginPath(); c.moveTo(mid - 7, top + 4); c.lineTo(mid + 7, top + 4); c.lineTo(mid + 5, top + 14); c.lineTo(mid - 5, top + 14); c.fill();
  c.beginPath(); c.moveTo(mid - 4, top + 14); c.lineTo(mid + 4, top + 14); c.lineTo(mid + tw / 2 + 3, bot + 8); c.lineTo(mid, bot + 16); c.lineTo(mid - tw / 2 - 3, bot + 8); c.closePath(); c.fill();
  c.save(); c.clip(); c.fillStyle = look.tie2;
  if(look.tiePattern === 'stripe') for(let y = top; y < bot + 20; y += 9){ c.save(); c.translate(mid, y); c.rotate(-.6); c.fillRect(-20, 0, 40, 3); c.restore(); }
  if(look.tiePattern === 'dots') for(let y = top + 18; y < bot + 14; y += 7) for(let x = -6; x <= 6; x += 6){ c.beginPath(); c.arc(mid + x + (y % 14 ? 3 : 0), y, 1.5, 0, 7); c.fill(); }
  if(look.tiePattern === 'paisley') for(let y = top + 20; y < bot + 12; y += 11){ c.beginPath(); c.ellipse(mid - 2, y, 3.5, 2.2, .6, 0, 7); c.fill(); c.fillRect(mid + 2, y + 4, 2, 2); }
  if(look.tiePattern === 'geo') for(let y = top + 18; y < bot + 14; y += 10){ c.beginPath(); c.moveTo(mid, y - 4); c.lineTo(mid + 5, y); c.lineTo(mid, y + 4); c.lineTo(mid - 5, y); c.fill(); }
  c.restore();
}
// jacket off: crisp shirt, braces, a loud tie
function bracesFront(look){
  return canvasTex(128, 128, (c, w, h) => {
    shirtCloth(c, w, h, look); const mid = w / 2;
    c.fillStyle = shade(look.shirt, .85); c.beginPath(); c.moveTo(mid - 20, 0); c.lineTo(mid, 12); c.lineTo(mid + 20, 0); c.fill(); // collar
    c.fillStyle = shade(look.shirt, .8); for(let y = 30; y < h; y += 18) c.fillRect(mid + 9, y, 3, 3); // buttons
    drawTie(c, mid, 2, h * .72, look, false);
    for(const s of [-1, 1]){ c.fillStyle = look.braces; c.fillRect(mid + s * 34 - 5, 0, 10, h); c.fillStyle = shade(look.braces, 1.4); c.fillRect(mid + s * 34 - 5, 0, 2, h);
      c.fillStyle = '#c9b037'; c.fillRect(mid + s * 34 - 6, h - 16, 12, 7); }
  });
}
function bracesBack(look){
  return canvasTex(64, 64, (c, w, h) => {
    shirtCloth(c, w, h, look); c.fillStyle = look.braces;
    for(const s of [-1, 1]){ c.save(); c.translate(w / 2, h * .62); c.rotate(s * .5); c.fillRect(-3, -h * .7, 6, h * .7); c.restore(); }
    c.fillRect(w / 2 - 3, h * .6, 6, h * .4);
  });
}
// the front of the jacket: wide lapels, shirt, a loud tie, pocket square, buttons
function jacketFront(look, woman){
  return canvasTex(128, 128, (c, w, h) => {
    suitCloth(c, w, h, look);
    const mid = w / 2, vBot = h * (look.double ? .5 : .62);
    c.fillStyle = look.shirt; c.beginPath(); c.moveTo(mid - 26, 0); c.lineTo(mid + 26, 0); c.lineTo(mid, vBot); c.closePath(); c.fill();
    drawTie(c, mid, 0, vBot, look, woman);
    // big 90s lapels
    c.fillStyle = shade(look.suit, .72);
    for(const s of [-1, 1]){ c.beginPath(); c.moveTo(mid + s * 26, 0); c.lineTo(mid + s * 50, 0); c.lineTo(mid + s * 30, h * .34); c.lineTo(mid + s * 14, vBot); c.lineTo(mid + s * 6, vBot + 4); c.closePath(); c.fill(); }
    c.strokeStyle = shade(look.suit, 1.35); c.lineWidth = 1; for(const s of [-1, 1]){ c.beginPath(); c.moveTo(mid + s * 30, h * .34); c.lineTo(mid + s * 14, vBot); c.stroke(); }
    // pocket square on the left breast
    c.fillStyle = shade(look.tie2, 1.2); c.beginPath(); c.moveTo(mid + 30, 46); c.lineTo(mid + 36, 38); c.lineTo(mid + 40, 44); c.lineTo(mid + 46, 37); c.lineTo(mid + 48, 48); c.closePath(); c.fill();
    c.fillStyle = shade(look.suit, .6); c.fillRect(mid + 28, 47, 22, 2);
    // buttons
    c.fillStyle = shade(look.suit, .45);
    const bs = look.double ? [[-12, .62], [12, .62], [-12, .76], [12, .76], [-12, .9], [12, .9]] : [[0, .7], [0, .84]];
    for(const [x, y] of bs){ c.beginPath(); c.arc(mid + x, h * y, 2.4, 0, 7); c.fill(); }
    if(!look.double){ c.fillStyle = shade(look.suit, .8); c.fillRect(mid - 1, vBot, 2, h - vBot); }
  });
}

/* ---------- one person at the table: PSX-style low-poly, smooth-shaded, painted-on shading ---------- */
// PlayStation textures weren't perspective-corrected, so they swim a little: do the same on the characters
function psx(mat){
  mat.onBeforeCompile = sh => {
    if(!sh.vertexShader.includes('vMapUv')) return;
    sh.vertexShader = sh.vertexShader.replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\nvarying float vAffW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_MAP\n vAffW = gl_Position.w; vMapUv *= gl_Position.w;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <uv_pars_fragment>', '#include <uv_pars_fragment>\nvarying float vAffW;')
      .replace('#include <map_fragment>', '#include <map_fragment>').replace(/texture2D\( map, vMapUv \)/g, 'texture2D( map, vMapUv / vAffW )');
  };
  return mat;
}
const FACE_W = 64, FACE_H = 80;
// a smooth body: a 12-sided tube shaped like a chest and waist, with square 90s shoulders (u = 0.5 is the front)
function torsoGeo(wWaist, wChest, wShoulder, depth, h){
  const g = new THREE.CylinderGeometry(1, 1, h, 12, 10, false, -Math.PI, Math.PI * 2), p = g.attributes.position;
  const L = (a, b, k) => a + (b - a) * k;
  for(let i = 0; i < p.count; i++){
    const y = p.getY(i), t = (y + h / 2) / h;
    const w = t < .3 ? L(wWaist * .96, wWaist, t / .3) : t < .72 ? L(wWaist, wChest, (t - .3) / .42) : t < .9 ? L(wChest, wShoulder, (t - .72) / .18) : L(wShoulder, .1, (t - .9) / .1);
    const d = depth * (t > .9 ? L(1, .55, (t - .9) / .1) : t < .3 ? .92 : 1);
    p.setX(i, p.getX(i) * w); p.setZ(i, p.getZ(i) * d); p.setY(i, y + h / 2);
  }
  g.computeVertexNormals(); return g;
}
// a limb hanging down from a pivot: a 7-sided tapered tube with a round joint at the top
function limb(parent, x, y, z, len, rT, rB, mat, depthK = .9){
  const pivot = new THREE.Group(); pivot.position.set(x, y, z); parent.add(pivot);
  const g = new THREE.CylinderGeometry(rT, rB, len, 7, 2, false, -Math.PI); g.translate(0, -len / 2, 0); g.scale(1, 1, depthK);
  pivot.add(new THREE.Mesh(g, mat));
  const j = new THREE.Mesh(new THREE.SphereGeometry(rT * 1.02, 7, 5), mat); j.scale.z = depthK; pivot.add(j);
  return pivot;
}
// cloth with painted light and shade, PSX style: lit down the front, darker round the sides and back
function clothWrap(base, front, look, braces){
  return canvasTex(256, 128, (c, w, h) => {
    if(base === 'suit') suitCloth(c, w, h, look); else shirtCloth(c, w, h, look);
    if(front) c.drawImage(front.image, 64, 0, 128, 128);
    if(braces){ c.fillStyle = look.braces; c.fillRect(10, 0, 9, h); c.fillRect(w - 19, 0, 9, h); }
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(.3, 'rgba(0,0,0,.08)'); g.addColorStop(.5, 'rgba(255,255,255,.08)'); g.addColorStop(.7, 'rgba(0,0,0,.08)'); g.addColorStop(1, 'rgba(0,0,0,.45)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const v = c.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(255,255,255,.06)'); v.addColorStop(1, 'rgba(0,0,0,.25)'); c.fillStyle = v; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(0,0,0,.12)'; for(let i = 0; i < 6; i++){ const x = 70 + Math.random() * 116; c.fillRect(x, h * .55 + Math.random() * h * .3, 1 + Math.random() * 2, 8 + Math.random() * 14); } // creases
  });
}
function makeCharacter(person){
  const woman = person.gender === 'woman', look = cleanLook(person.look), S = woman ? .95 : 1;
  const jacket = woman || look.jacket;
  const mat = o => psx(new THREE.MeshLambertMaterial(o));
  const suitTex = canvasTex(64, 64, (c, w, h) => { suitCloth(c, w, h, look); const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(0,0,0,.4)'); g.addColorStop(.5, 'rgba(255,255,255,.06)'); g.addColorStop(1, 'rgba(0,0,0,.4)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const shirtTex = canvasTex(64, 64, (c, w, h) => { shirtCloth(c, w, h, look); const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(0,0,0,.25)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.25)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const suit = mat({ map: suitTex }), shirtM = mat({ map: shirtTex });
  const skin = mat({ color: '#d9a982' }), shoe = mat({ color: '#141210' }), hairM = mat({ color: look.hair, side: THREE.DoubleSide });
  const root = new THREE.Group(); root.scale.setScalar(S);
  const hips = new THREE.Group(); root.add(hips);
  // body
  const TH = .6, wS = woman ? .23 : jacket ? .27 : .22;
  const bodyTex = jacket ? clothWrap('suit', jacketFront(look, woman), look) : clothWrap('shirt', bracesFront(look), look, true);
  const torso = new THREE.Mesh(torsoGeo(woman ? .15 : .17, woman ? .19 : .21, wS, woman ? .125 : .135, TH), mat({ map: bodyTex })); hips.add(torso);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.048, .055, .1, 7), skin); neck.position.y = TH + .03; hips.add(neck);
  // head: an egg, with the live face projected flat onto the front (so it smears round the sides, as on the PlayStation)
  const fc = document.createElement('canvas'); fc.width = FACE_W; fc.height = FACE_H;
  const fx = fc.getContext('2d', { willReadFrequently: true }); fx.fillStyle = '#d9a982'; fx.fillRect(0, 0, FACE_W, FACE_H);
  const faceTex = new THREE.CanvasTexture(fc); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.minFilter = THREE.LinearFilter; faceTex.generateMipmaps = false;
  const faceM = mat({ map: faceTex });
  const RX = .095, RY = .125, RZ = .11;
  let hg = new THREE.SphereGeometry(1, 10, 8).toNonIndexed();
  { const p = hg.attributes.position, uv = hg.attributes.uv, n = p.count;
    for(let i = 0; i < n; i++){
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if(y < -.3) z *= .85, x *= .88;           // a narrower jaw and chin
      p.setXYZ(i, x * RX, y * RY, z * RZ);
      uv.setXY(i, .5 + x * .5, .5 + y * .52);    // flat projection from the front
    }
    hg.clearGroups();
    for(let f = 0; f < n; f += 3){ const zc = (p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2)) / 3; hg.addGroup(f, 3, zc > -RZ * .15 ? 0 : 1); }
    hg.computeVertexNormals(); }
  const headPivot = new THREE.Group(); headPivot.position.y = TH + .06; hips.add(headPivot);
  const head = new THREE.Mesh(hg, [faceM, skin]); head.position.y = .13; headPivot.add(head);
  // hair: slicked back for the men, a sharp 90s bob for the women
  const hairPart = (r, phiS, phiL, thS, thL, sx, sy, sz, y, z, rx = 0) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 6, phiS, phiL, thS, thL), hairM); m.scale.set(sx, sy, sz); m.position.set(0, y, z); m.rotation.x = rx; headPivot.add(m); return m; };
  if(woman){
    hairPart(1, 0, Math.PI * 2, 0, Math.PI * .42, RX * 1.12, RY * 1.08, RZ * 1.12, .14, -.005, -.12);
    hairPart(1, Math.PI * .72, Math.PI * 1.56, Math.PI * .2, Math.PI * .58, RX * 1.2, RY * 1.05, RZ * 1.15, .13, -.005);
  }else{
    hairPart(1, 0, Math.PI * 2, 0, Math.PI * .36, RX * 1.08, RY * 1.06, RZ * 1.1, .14, -.012, -.32);
    hairPart(1, Math.PI, Math.PI, Math.PI * .2, Math.PI * .42, RX * 1.1, RY * 1.04, RZ * 1.1, .13, -.005);
  }
  // arms, with shoulder pads in the jackets
  const shY = TH * .9, shX = wS * .93, armM = jacket ? suit : shirtM;
  const arm = s => {
    const sh = limb(hips, s * shX, shY, 0, .3, jacket ? .062 : .052, .048, armM);
    const el = limb(sh, 0, -.3, 0, .27, .046, .04, armM);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(.042, .042, .03, 7), shirtM); cuff.position.y = -.265; el.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 5), skin); hand.scale.set(.034, .06, .022); hand.position.y = -.32; el.add(hand);
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(1, 5, 4), skin); thumb.scale.set(.012, .028, .012); thumb.position.set(-s * .03, -.3, .012); thumb.rotation.z = -s * .5; el.add(thumb);
    return { sh, el, hand };
  };
  const armL = arm(1), armR = arm(-1);
  // legs (a skirt and tights for some of the women)
  const skirted = woman && look.skirt, tights = mat({ color: '#b98d72' });
  const leg = s => {
    const hip = limb(hips, s * .09, .02, 0, .45, .085, .062, skirted ? tights : suit);
    const knee = limb(hip, 0, -.45, 0, .45, .06, .045, skirted ? tights : suit);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(1, 7, 5), shoe); foot.scale.set(.055, .04, .13); foot.position.set(0, -.46, .05); knee.add(foot);
    return { hip, knee };
  };
  const legL = leg(1), legR = leg(-1);
  let skirt = null;
  if(skirted){ const g = new THREE.CylinderGeometry(.17, .22, .42, 10, 1, true); g.translate(0, -.21, 0); g.scale(1, 1, .75); skirt = new THREE.Mesh(g, mat({ map: suitTex, side: THREE.DoubleSide })); skirt.position.y = .04; hips.add(skirt); }
  root.traverse(o => { if(o.isMesh) o.userData.personId = person.id; });
  return { root, hips, torso, headPivot, head, armL, armR, legL, legR, skirt, skin, faceTex, fc, fx, woman,
    pos: new THREE.Vector2(), heading: 0, state: 'sit', path: [], talk: 0, quiet: 99, g: 0, walkPh: Math.random() * 6, headYaw: 0, headPitch: 0, stand: 0, seen: performance.now() };
}

/* ---------- the room ---------- */
export async function makeBoardroom(canvas){
  THREE = await import(THREE_URL);
  const LINES = 330;
  if(!THREE.ShaderChunk.project_vertex.includes('snapGrid')) THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace('gl_Position = projectionMatrix * mvPosition;',
    'gl_Position = projectionMatrix * mvPosition;\n if(gl_Position.w > 0.0){ vec2 snapGrid = vec2(' + (LINES / 2.4 * 1.6).toFixed(1) + ', ' + (LINES / 2.4).toFixed(1) + '); gl_Position.xy = floor(gl_Position.xy / gl_Position.w * snapGrid + .5) / snapGrid * gl_Position.w; }');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; // (the light from the windows throws shadows: see the lights)
  canvas.style.imageRendering = 'pixelated';
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#1a120c'); scene.fog = new THREE.Fog('#2a2418', 14, 26);
  const camera = new THREE.PerspectiveCamera(58, 1, .05, 40); camera.rotation.order = 'YXZ';
  const boardG = new THREE.Group(); scene.add(boardG); // the boardroom itself (there's a toilet cubicle too: see setLayout)
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = boardG) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };
  const L = (o) => new THREE.MeshLambertMaterial(o);
  const tile = (w, h, draw, rx = 1, ry = 1) => { const t = canvasTex(w, h, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.magFilter = THREE.LinearFilter; return t; };
  const X0 = -5, X1 = 4.8, Z = 3.4, H = 3;
  // walls: the hallway's yellow wallpaper above warm wood panelling (dado height 1 m); green speckled carpet;
  // a white tray ceiling; a long glass wall onto the city; a closed office door in the hallway's light oak
  const DADO = 1.0;
  const rnd = (() => { let sd = 11; return () => (sd = (sd * 16807) % 2147483647) / 2147483647; })();
  const speckle = (c, w, h, n, dark, light, tint = '255,255,230') => { for(let i = 0; i < n; i++){ c.fillStyle = rnd() < .5 ? `rgba(0,0,0,${rnd() * dark})` : `rgba(${tint},${rnd() * light})`; c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } };
  const paperWall = (c, w, h) => { // the same mono-yellow wallpaper as the hallway
    c.fillStyle = '#d6c46c'; c.fillRect(0, 0, w, h);
    for(let x = 0; x < w; x += 16){ c.fillStyle = x % 32 ? 'rgba(120,100,30,.05)' : 'rgba(255,255,220,.05)'; c.fillRect(x, 0, 8, h); }
    c.strokeStyle = 'rgba(130,110,40,.16)'; c.lineWidth = 1;
    for(let y = 0; y < h; y += 32) for(let x = (y / 32 % 2) * 16; x < w + 16; x += 32){ c.beginPath(); c.moveTo(x, y + 4); c.lineTo(x + 5, y + 10); c.lineTo(x, y + 16); c.lineTo(x - 5, y + 10); c.closePath(); c.stroke(); }
    speckle(c, w, h, 900, .06, .05);
  };
  const panelWall = tile(128, 384, (c, w, h) => {
    const dy = h * (1 - DADO / H); // where the panelling starts, from the top
    paperWall(c, w, dy);
    // wood: base colour and long grain
    c.fillStyle = '#8a5428'; c.fillRect(0, dy, w, h - dy);
    for(let i = 0; i < 60; i++){ c.strokeStyle = rnd() < .7 ? `rgba(70,35,10,${.08 + rnd() * .15})` : `rgba(255,210,150,${.05 + rnd() * .08})`; c.lineWidth = .5 + rnd() * 1.5; const x0 = rnd() * w; c.beginPath(); c.moveTo(x0, dy); c.bezierCurveTo(x0 + 4, dy + (h - dy) * .3, x0 - 4, dy + (h - dy) * .7, x0 + 2, h); c.stroke(); }
    // a raised panel: lighter centre, bevelled edges catching the light above and shadow below
    const px = 12, py = dy + 18, pw = w - 24, ph = h - dy - 40;
    c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(px, py + ph - 4, pw, 4); c.fillRect(px + pw - 4, py, 4, ph);
    c.fillStyle = 'rgba(255,220,170,.18)'; c.fillRect(px, py, pw, 4); c.fillRect(px, py, 4, ph);
    c.fillStyle = 'rgba(255,200,140,.06)'; c.fillRect(px + 8, py + 8, pw - 16, ph - 16);
    // the dado rail and skirting
    c.fillStyle = '#5a3416'; c.fillRect(0, dy - 4, w, 10); c.fillStyle = 'rgba(255,220,170,.35)'; c.fillRect(0, dy - 4, w, 2);
    c.fillStyle = '#4a2a12'; c.fillRect(0, h - 14, w, 14);
  });
  // the floor: wide light oak boards, with a big grey rug under the table (long fine stripes, a slightly darker border)
  const boards = tile(256, 256, (c, w, h) => {
    const bw = w / 4;
    for(let k = 0; k < 4; k++){
      const base = [[196, 150, 104], [206, 160, 112], [188, 142, 98], [200, 156, 108]][k];
      c.fillStyle = `rgb(${base})`; c.fillRect(k * bw, 0, bw, h);
      for(let i = 0; i < 26; i++){ const x0 = k * bw + rnd() * bw; c.strokeStyle = rnd() < .75 ? `rgba(110,70,35,${.06 + rnd() * .12})` : `rgba(255,235,200,${.05 + rnd() * .08})`; c.lineWidth = .5 + rnd() * 1.5; c.beginPath(); c.moveTo(x0, 0); c.bezierCurveTo(x0 + 3, h * .3, x0 - 3, h * .7, x0 + 1, h); c.stroke(); }
      const joint = (k * 97) % h; c.fillStyle = 'rgba(60,35,15,.45)'; c.fillRect(k * bw, joint, bw, 1.5); // where two boards butt up
      c.fillStyle = 'rgba(60,35,15,.5)'; c.fillRect(k * bw, 0, 1.5, h);                              // the gap between boards
    }
  }, (X1 - X0) / 1.6, Z * 2 / 1.6);
  boards.rotation = Math.PI / 2; // boards run the length of the room
  add(new THREE.PlaneGeometry(X1 - X0, Z * 2), L({ map: boards }), (X0 + X1) / 2, 0, 0, -Math.PI / 2);
  const rug = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#7d828a'; c.fillRect(0, 0, w, h);
    for(let y = 0; y < h; y += 2){ c.fillStyle = `rgba(${rnd() < .5 ? '60,64,72' : '150,156,166'},${.15 + rnd() * .25})`; c.fillRect(0, y, w, 1); }
    for(let i = 0; i < 1800; i++){ c.fillStyle = `rgba(${rnd() < .5 ? '40,44,50' : '170,176,186'},${rnd() * .25})`; c.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 1); }
    c.strokeStyle = 'rgba(40,44,52,.5)'; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10);
  });
  add(new THREE.PlaneGeometry(6.6, 4.1), L({ map: rug }), -.4, .005, 0, -Math.PI / 2);
  // the tray ceiling: a lower white border round a raised middle
  const ceilM = new THREE.MeshBasicMaterial({ color: '#d9d5c8' }), ceilShade = new THREE.MeshBasicMaterial({ color: '#b3ae9f' }); // lit evenly: a white ceiling, not a dark one
  add(new THREE.PlaneGeometry(X1 - X0 - 1.2, Z * 2 - 1.2), ceilM, (X0 + X1) / 2, H + .15, 0, Math.PI / 2);
  for(const [w, d, x, z] of [[X1 - X0, .6, (X0 + X1) / 2, Z - .3], [X1 - X0, .6, (X0 + X1) / 2, -Z + .3], [.6, Z * 2, X0 + .3, 0], [.6, Z * 2, X1 - .3, 0]]) add(new THREE.PlaneGeometry(w, d), ceilM, x, H, z, Math.PI / 2);
  for(const [w, x, z, ry] of [[X1 - X0 - 1.2, (X0 + X1) / 2, Z - .6, Math.PI], [X1 - X0 - 1.2, (X0 + X1) / 2, -Z + .6, 0], [Z * 2 - 1.2, X0 + .6, 0, Math.PI / 2], [Z * 2 - 1.2, X1 - .6, 0, -Math.PI / 2]]) add(new THREE.PlaneGeometry(w, .15), ceilShade, x, H + .075, z, 0, ry);
  const wallMat = len => { const t = panelWall.clone(); t.needsUpdate = true; t.repeat.set(len / 1.2, 1); return L({ map: t }); };
  add(new THREE.PlaneGeometry(X1 - X0, H), wallMat(X1 - X0), (X0 + X1) / 2, H / 2, Z, 0, Math.PI);
  add(new THREE.PlaneGeometry(Z * 2, H), wallMat(Z * 2), X1, H / 2, 0, 0, -Math.PI / 2);
  add(new THREE.PlaneGeometry(Z * 2, H), wallMat(Z * 2), X0, H / 2, 0, 0, Math.PI / 2);
  // the glass wall onto the city at night, along one side: panelling below, tall panes in pale frames above
  const city = canvasTex(512, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0c1636'); g.addColorStop(.6, '#2a3a6a'); g.addColorStop(1, '#5a4a6a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for(let i = 0; i < 40; i++){ c.fillStyle = '#fff'; c.fillRect(Math.random() * w, Math.random() * h * .3, 1, 1); }
    for(let layer = 0; layer < 2; layer++) for(let x = 0; x < w;){ const bw = 10 + Math.random() * 24, bh = (layer ? 50 : 100) + Math.random() * (layer ? 70 : 120); c.fillStyle = `hsl(230,18%,${(layer ? 14 : 7) + Math.random() * 6}%)`; c.fillRect(x, h - bh, bw, bh); for(let wy = h - bh + 3; wy < h - 2; wy += 4) for(let wx = x + 2; wx < x + bw - 2; wx += 3) if(Math.random() < (layer ? .45 : .3)){ c.fillStyle = Math.random() < .8 ? '#ffd87a' : '#9fd0ff'; c.fillRect(wx, wy, 1, 2); } x += bw + (layer ? 0 : 3); }
  });
  // floor-to-ceiling glass
  const GLASS_Y0 = .06, GLASS_Y1 = H - .06, glassH = GLASS_Y1 - GLASS_Y0, frameM = L({ color: '#d9dbdc' });
  const glassPane = add(new THREE.PlaneGeometry(X1 - X0, glassH), new THREE.MeshBasicMaterial({ map: city, fog: false }), (X0 + X1) / 2, (GLASS_Y0 + GLASS_Y1) / 2, -Z + .01);
  viewPane(THREE, glassPane, { depth: 10, size: 42, lift: -1 }); // (the same view as the office's, out beyond the glass: views.js)
  add(new THREE.BoxGeometry(X1 - X0, .08, .12), frameM, (X0 + X1) / 2, GLASS_Y0, -Z + .05);
  add(new THREE.BoxGeometry(X1 - X0, .1, .12), frameM, (X0 + X1) / 2, GLASS_Y1, -Z + .05);
  for(let k = 0; k <= 7; k++) add(new THREE.BoxGeometry(.07, glassH, .1), frameM, X0 + (X1 - X0) * k / 7, (GLASS_Y0 + GLASS_Y1) / 2, -Z + .05);
  // pendant lights: white paper lanterns on cords, over the table
  const lanternTex = canvasTex(64, 32, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(160,150,130,.5)'; for(let x = 0; x < w; x += 6){ c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } });
  for(const lx of [-2.2, -.4, 1.4]){
    const g = new THREE.SphereGeometry(.24, 10, 6); g.scale(1, .72, 1);
    add(g, new THREE.MeshBasicMaterial({ map: lanternTex, fog: false }), lx, H - .42, 0);
    add(new THREE.CylinderGeometry(.006, .006, .45, 4), L({ color: '#6a5a3a' }), lx, H - .1, 0);
  }
  // the table: long and square-ended, dark espresso wood with a grey-green inlay down the middle, on black pedestals
  const tableM = L({ color: '#141210' }), tableTop = L({ map: tile(256, 64, (c, w, h) => {
    c.fillStyle = '#3a2a1e'; c.fillRect(0, 0, w, h);
    for(let i = 0; i < 70; i++){ c.strokeStyle = rnd() < .7 ? `rgba(15,8,3,${.2 + rnd() * .25})` : `rgba(140,110,80,${.08 + rnd() * .1})`; c.lineWidth = .5 + rnd(); const y = rnd() * h; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * .3, y + 3, w * .6, y - 3, w, y + 1); c.stroke(); }
    c.fillStyle = '#4a5450'; c.fillRect(0, h * .44, w, h * .12); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(0, h * .44, w, 1); // the inlay
    c.fillStyle = 'rgba(0,0,0,.35)'; for(const x of [w * .25, w * .5, w * .75]) c.fillRect(x, 0, 1, h); // where the leaves meet
  }, 1, 1) });
  const TL = -2.6, TR = 1.8, TW = .8, TY = .76;
  const TX0 = TL - .75, TX1 = TR + .75; // square ends, about where the round ends used to reach
  const tableG = new THREE.Group(); boardG.add(tableG); // (swapped for the asset pack's conference table once it's loaded: see below)
  add(new THREE.BoxGeometry(TX1 - TX0, .06, TW * 2), [tableM, tableM, tableTop, tableM, tableM, tableM], (TX0 + TX1) / 2, TY, 0, 0, 0, 0, tableG);
  for(const x of [TL + .5, TR - .5]){ // tapered pedestals, wider at the floor
    const g = new THREE.BoxGeometry(.5, TY - .03, .5); const p = g.attributes.position; for(let i = 0; i < p.count; i++) if(p.getY(i) < 0){ p.setX(i, p.getX(i) * 1.5); p.setZ(i, p.getZ(i) * 1.9); } g.computeVertexNormals();
    add(g, tableM, x, (TY - .03) / 2, 0, 0, 0, 0, tableG);
  }
  // a table lamp in the middle, and a couple of glasses of water
  add(new THREE.BoxGeometry(.14, .03, .14), L({ color: '#6a4424' }), -.4, TY + .045, 0);
  add(new THREE.CylinderGeometry(.012, .012, .32, 6), L({ color: '#1a1a1a' }), -.4, TY + .2, 0);
  add(new THREE.CylinderGeometry(.09, .13, .17, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#fff4dc', side: THREE.DoubleSide, fog: false }), -.4, TY + .4, 0);
  for(const [x, z] of [[-1.6, .25], [.9, -.3]]){ add(new THREE.CylinderGeometry(.04, .035, .12, 8), L({ color: '#bcd7e6', transparent: true, opacity: .55 }), x, TY + .09, z); }
  // a low dark sideboard in the corner by the glass
  const sb = new THREE.Group(); sb.position.set(X1 - .75, 0, -Z + .35); boardG.add(sb);
  add(new THREE.BoxGeometry(1.1, .75, .45), L({ color: '#2a1a10' }), 0, .375, 0, 0, 0, 0, sb);
  for(const dx of [-.27, .27]){ add(new THREE.BoxGeometry(.5, .6, .02), L({ color: '#3a2416' }), dx, .39, .23, 0, 0, 0, sb); add(new THREE.BoxGeometry(.02, .1, .02), L({ color: '#c9b37a' }), dx + (dx < 0 ? .2 : -.2), .45, .25, 0, 0, 0, sb); }
  // the door: closed, light oak like the hallway's, with a steel lever handle, in the long wall behind the head of the table
  const oakTex = canvasTex(128, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#cf9e62'); g.addColorStop(.5, '#d8aa6f'); g.addColorStop(1, '#cb9a5d'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for(let i = 0; i < 90; i++){ const x0 = rnd() * w, amp = 1 + rnd() * 3, fr = .01 + rnd() * .02, ph = rnd() * 6; c.strokeStyle = rnd() < .75 ? `rgba(120,72,28,${.05 + rnd() * .12})` : `rgba(255,230,180,${.05 + rnd() * .1})`; c.lineWidth = .5 + rnd() * 1.5; c.beginPath(); for(let y = 0; y <= h; y += 8){ const x = x0 + Math.sin(y * fr + ph) * amp; y ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
  });
  const oak = L({ map: oakTex, emissive: '#5a3c1c', emissiveMap: oakTex, emissiveIntensity: .25 }), steel = L({ color: '#c8ccd2', emissive: '#555' }); // lit a little from within: it faces away from the room's main light
  const DX = (X0 + X1) / 2, DW = .95, DH = 2.1; // in the middle of the long wall, so coming in you see the whole room
  add(new THREE.BoxGeometry(DW, DH, .05), oak, DX, DH / 2, Z - .03);
  for(const s of [-1, 1]) add(new THREE.BoxGeometry(.08, DH + .08, .07), oak, DX + s * (DW / 2 + .04), (DH + .08) / 2, Z - .03);
  add(new THREE.BoxGeometry(DW + .16, .08, .07), oak, DX, DH + .04, Z - .03);
  add(new THREE.BoxGeometry(.04, .2, .01), steel, DX + DW / 2 - .09, 1.0, Z - .06);
  add(new THREE.BoxGeometry(.13, .02, .02), steel, DX + DW / 2 - .14, 1.05, Z - .075);
  add(new THREE.BoxGeometry(DW - .02, .03, .01), steel, DX, .035, Z - .06);

  // an executive office chair: tall reclined leather back, padded seat, T-shaped arms, chrome gas lift, five-star base on castors
  const leatherTex = canvasTex(64, 64, (c, w, h) => { // black leather with a soft grey sheen
    c.fillStyle = '#1b1c22'; c.fillRect(0, 0, w, h);
    for(let i = 0; i < 90; i++){ const x = Math.random() * w, y = Math.random() * h, r = 3 + Math.random() * 9; const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, Math.random() < .5 ? 'rgba(90,94,110,.35)' : 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  });
  leatherTex.wrapS = leatherTex.wrapT = THREE.RepeatWrapping;
  const chromeTex = canvasTex(4, 32, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#e8e8ec'); g.addColorStop(.45, '#7b7d84'); g.addColorStop(.6, '#2c2d31'); g.addColorStop(1, '#a9abb2'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const leather = L({ map: leatherTex }), chrome = L({ map: chromeTex }), plastic = L({ color: '#121214' });
  const taper = (geo, k) => { const p = geo.attributes.position; for(let i = 0; i < p.count; i++) if(p.getY(i) > 0) p.setX(i, p.getX(i) * k); geo.computeVertexNormals(); return geo; };
  function chair(x, z, heading){
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = heading; boardG.add(g);
    // seat cushion, a little thicker at the back
    add(new THREE.BoxGeometry(.5, .09, .5), leather, 0, .475, .01, -.04, 0, 0, g);
    // the tall back, leaning back and narrowing a touch to the top, joined to the seat
    add(taper(new THREE.BoxGeometry(.47, .82, .09), .86), leather, 0, .93, -.29, -.2, 0, 0, g);
    add(new THREE.BoxGeometry(.3, .14, .05), plastic, 0, .53, -.25, -.1, 0, 0, g);
    // T-shaped arms
    for(const s of [-1, 1]){ // chrome loop arms with a black pad
      add(new THREE.CylinderGeometry(.014, .014, .2, 6), chrome, s * .27, .6, -.14, 0, 0, 0, g);
      add(new THREE.CylinderGeometry(.014, .014, .17, 6), chrome, s * .27, .6, .12, -.25, 0, 0, g);
      add(new THREE.BoxGeometry(.06, .025, .3), plastic, s * .27, .705, -.01, 0, 0, 0, g);
    }
    // gas lift: chrome piston in a dark sleeve
    add(new THREE.CylinderGeometry(.024, .024, .2, 8), chrome, 0, .36, 0, 0, 0, 0, g);
    add(new THREE.CylinderGeometry(.036, .04, .18, 8), chrome, 0, .19, 0, 0, 0, 0, g);
    // five-star base with castors
    add(new THREE.CylinderGeometry(.05, .06, .05, 8), chrome, 0, .1, 0, 0, 0, 0, g);
    for(let k = 0; k < 5; k++){
      const r = k * Math.PI * 2 / 5, leg = new THREE.Group(); leg.rotation.y = r; g.add(leg);
      add(new THREE.BoxGeometry(.04, .03, .3), chrome, 0, .085, .16, .12, 0, 0, leg);
      add(new THREE.CylinderGeometry(.03, .03, .025, 8), plastic, 0, .03, .3, 0, 0, Math.PI / 2, leg);
    }
    return g;
  }
  // places: you at the head of the table; everyone else round it, nearest first
  const SEATS = [];
  for(const x of [1.2, 0, -1.2, -2.3]) for(const s of [1, -1]) SEATS.push({ x, z: s * 1.32, side: s, heading: s > 0 ? Math.PI - .38 : .38 });
  const HEAD_SEAT = { x: 2.95, z: 0, side: 0, heading: -Math.PI / 2 };
  const chairs = [HEAD_SEAT, ...SEATS].map(s => chair(s.x - Math.sin(s.heading) * .05, s.z - Math.cos(s.heading) * .05, s.heading));
  // the office's asset pack (office/office.glb, as on the office floor): its conference table and its leather chairs
  // stand in for the built ones above when it arrives. Flat-lit, like everything else in here.
  (async () => {
    try{
      const { GLTFLoader } = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js');
      const gltf = await new GLTFLoader().loadAsync('office/office.glb');
      const lambert = new Map();
      const model = name => {
        const n = gltf.scene.getObjectByName(name); if(!n) return null;
        const o = n.clone(true); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
        o.traverse(m => { if(m.isMesh){ const src = m.material; if(!lambert.has(src)) lambert.set(src, L({ map: src.map || null, color: src.color ? src.color.clone() : '#fff' })); m.material = lambert.get(src); } });
        const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3());
        const holder = new THREE.Group(), inner = new THREE.Group(); inner.add(o); o.position.set(-c.x, -box.min.y, -c.z); holder.add(inner);
        return { holder, inner, size: box.getSize(new THREE.Vector3()) };
      };
      const t = model('conference_desk_squared');
      if(t){
        t.inner.scale.set((TX1 - TX0) / t.size.x, (TY + .03) / t.size.y, TW * 2 / t.size.z);
        t.holder.position.set((TX0 + TX1) / 2, 0, 0); boardG.add(t.holder); tableG.visible = false;
      }
      const c0 = model('office_chair_fancy');
      if(c0){
        const k = .5 / .48 * .85; // about the built chair's size
        [HEAD_SEAT, ...SEATS].forEach((st, i) => {
          const c = i ? model('office_chair_fancy') : c0; c.inner.scale.setScalar(k);
          c.holder.position.copy(chairs[i].position); c.holder.rotation.y = st.heading + Math.PI; boardG.add(c.holder); chairs[i].visible = false;
        });
      }
    }catch(e){ console.warn('boardroom: no asset pack', e); }
  })();
  // the projector screen at the far end
  const idle = canvasTex(320, 180, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a2a8a'); g.addColorStop(1, '#2a0a5a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.font = 'bold 26px "Arial Black", Impact, sans-serif'; c.textAlign = 'center';
    const tg = c.createLinearGradient(0, 18, 0, 50); tg.addColorStop(0, '#fff27a'); tg.addColorStop(1, '#ff9a2e'); c.fillStyle = '#000'; c.fillText('Q4 STRATEGY', w / 2 + 2, 48); c.fillStyle = tg; c.fillText('Q4 STRATEGY', w / 2, 46);
    c.font = 'bold 15px Arial, sans-serif'; c.fillStyle = '#fff'; c.textAlign = 'left';
    ['• Synergy', '• Paradigm shifts', '• Thinking outside the box', '• Biscuits'].forEach((t, i) => c.fillText(t, 60, 82 + i * 22));
    c.font = '11px Arial, sans-serif'; c.fillStyle = '#9fb4ff'; c.fillText('THE HAPPY ROOMS · CONFIDENTIAL', 12, h - 10);
  });
  const screenMat = new THREE.MeshBasicMaterial({ map: idle, fog: false, toneMapped: false });
  const SCR = { x: X0 + .04, y: 1.75, w: 3.2, h: 1.8 };
  add(new THREE.PlaneGeometry(SCR.w + .12, SCR.h + .12), L({ color: '#d8d8d8' }), SCR.x - .01, SCR.y, 0, 0, Math.PI / 2);
  let screen = add(new THREE.PlaneGeometry(SCR.w, SCR.h), screenMat, SCR.x, SCR.y, 0, 0, Math.PI / 2);
  add(new THREE.BoxGeometry(.14, .1, SCR.w + .3), L({ color: '#e4e4e0' }), SCR.x + .07, SCR.y + SCR.h / 2 + .1, 0); // the pull-down screen's case
  const boardScreen = screen;
  add(new THREE.BoxGeometry(.35, .14, .3), L({ color: '#cfcac0' }), .5, H - .3, 0); add(new THREE.CylinderGeometry(.02, .02, .22, 6), L({ color: '#3a3a3e' }), .5, H - .11, 0);
  // bits and pieces: a clock, a plant, a painting
  const clockTex = canvasTex(64, 64, (c, w, h) => { c.fillStyle = '#f4efe2'; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 3; c.stroke(); c.lineWidth = 3; c.beginPath(); c.moveTo(32, 32); c.lineTo(32, 12); c.moveTo(32, 32); c.lineTo(46, 36); c.stroke(); });
  add(new THREE.CircleGeometry(.25, 12), L({ map: clockTex }), 1.9, 2.3, Z - .02, 0, Math.PI);
  const pot = L({ color: '#6b4a2a' }), leaf = L({ color: '#2f6b2a', flatShading: true });
  add(new THREE.CylinderGeometry(.22, .18, .45, 8), pot, X0 + .45, .22, Z - .45);
  for(let i = 0; i < 5; i++) add(new THREE.ConeGeometry(.35 - i * .05, .5, 6), leaf, X0 + .45, .6 + i * .28, Z - .45, 0, i);
  const painting = new THREE.TextureLoader().load('scenes/dogs-playing-poker.webp', t => { t.colorSpace = THREE.SRGBColorSpace; });
  add(new THREE.PlaneGeometry(1.5, 1.1), L({ map: painting }), -2.4, 2.0, Z - .03, 0, Math.PI);
  add(new THREE.BoxGeometry(1.62, 1.22, .04), L({ color: '#8a6a2a' }), -2.4, 2.0, Z - .015);
  // light: warm and a bit corporate
  // (the same lights as ever, balanced like the office's: less of the even all-round fill, and the light coming from
  // where it would: the three paper lanterns over the table each throw a warm pool down onto it, with real shadows of
  // the table, the chairs and everyone sitting round it; it's night outside, so the light through the glass is only faint)
  const hemi = new THREE.HemisphereLight('#fff6e2', '#5a4a30', .95); scene.add(hemi);
  scene.add(new THREE.AmbientLight('#fff4e0', .18));
  const sun = new THREE.DirectionalLight('#ffe9c4', .45); sun.position.set(2, 5, 3); scene.add(sun);
  for(const lx of [-2.2, -.4, 1.4]){
    const l = new THREE.SpotLight('#ffe8c4', 14, 8, 1.15, .8, 1.5); l.position.set(lx, H - .62, 0); l.target.position.set(lx, 0, 0); scene.add(l, l.target);
    l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.camera.near = .1; l.shadow.camera.far = 6; l.shadow.bias = -.001; l.shadow.normalBias = .03;
  }
  const shade = () => scene.traverse(o => { if(!o.isMesh || o.userData.shaded) return; o.userData.shaded = true; const m = Array.isArray(o.material) ? o.material[0] : o.material; if(!m || m.isMeshBasicMaterial || m.isShaderMaterial) return; o.receiveShadow = true; o.castShadow = !m.transparent; });
  const back = new THREE.DirectionalLight('#fff0d8', .5); back.position.set(-1, 4, -3); scene.add(back); // so the door wall isn't in shadow
  const fill = new THREE.DirectionalLight('#9fb6ff', .35); fill.position.set(-4, 2, -3); scene.add(fill);

  /* ---------- a toilet cubicle, for private meetings for two: whoever got there first sits on the loo, the other stands.
     Part of the partition is the shared screen. It's somewhere else entirely (well away from the boardroom). ---------- */
  const cubG = new THREE.Group(); cubG.position.set(0, 0, 0); cubG.visible = false; scene.add(cubG);
  const CUB = { x0: -.8, x1: .8, z0: -1.0, z1: .9, h: 2.0, gap: .16 }; // inside the cubicle; the door is at z1
  const cadd = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => add(geo, mat, x, y, z, rx, ry, rz, cubG);
  {
    const floorT = tile(128, 128, (c, w, h) => { const n = 8, k = w / n; for(let i = 0; i < n; i++) for(let j = 0; j < n; j++){ c.fillStyle = (i + j) % 2 ? '#2b2d33' : '#f0f0ec'; c.fillRect(i * k, j * k, k, k); } }, 6, 6);
    cadd(new THREE.PlaneGeometry(6, 6), L({ map: floorT }), 0, 0, 0, -Math.PI / 2);
    const tiles = tile(128, 128, (c, w, h) => { c.fillStyle = '#e9f2f4'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,.1)'; for(let x = 0; x <= w; x += 16){ c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for(let y = 0; y <= h; y += 16){ c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }, 6, 4);
    // the room round it: tiled walls behind and to the sides, a white ceiling with a strip light
    cadd(new THREE.PlaneGeometry(6, 3), L({ map: tiles }), 0, 1.5, CUB.z0 - .01);
    for(const s of [-1, 1]) cadd(new THREE.PlaneGeometry(6, 3), L({ map: tiles }), s * 3, 1.5, 0, 0, -s * Math.PI / 2);
    cadd(new THREE.PlaneGeometry(6, 3), L({ map: tiles }), 0, 1.5, 3, 0, Math.PI);
    cadd(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: '#d9d5c8' }), 0, 3, 0, Math.PI / 2);
    cadd(new THREE.BoxGeometry(1.2, .05, .15), new THREE.MeshBasicMaterial({ color: '#fff' }), 0, 2.97, .2);
    // the partitions: teal laminate, raised off the floor on little steel feet
    const lam = L({ color: '#3d7d8a' }), steelC = L({ color: '#c8ccd2', emissive: '#444' });
    const ph = CUB.h - CUB.gap, py = CUB.gap + ph / 2, depth = CUB.z1 - CUB.z0;
    for(const x of [CUB.x0, CUB.x1]){
      cadd(new THREE.BoxGeometry(.03, ph, depth), lam, x, py, (CUB.z0 + CUB.z1) / 2);
      for(const z of [CUB.z0 + .1, CUB.z1 - .05]) cadd(new THREE.CylinderGeometry(.015, .02, CUB.gap, 6), steelC, x, CUB.gap / 2, z);
    }
    // the next cubicles along, so it's not floating in space
    for(const x of [CUB.x0 - 1.6, CUB.x1 + 1.6]) cadd(new THREE.BoxGeometry(.03, ph, depth), lam, x, py, (CUB.z0 + CUB.z1) / 2);
    for(const s of [-1, 1]) cadd(new THREE.BoxGeometry(1.6, ph, .03), lam, s * 1.6, py, CUB.z1);
    cadd(new THREE.BoxGeometry(CUB.x1 - CUB.x0, .04, .04), lam, 0, CUB.h + .02, CUB.z1); // the rail over the door
    // the door: closed behind you, with a bolt and the engaged sign on this side
    const dw = CUB.x1 - CUB.x0 - .06;
    cadd(new THREE.BoxGeometry(dw, ph - .05, .03), lam, 0, py - .02, CUB.z1 - .01);
    cadd(new THREE.BoxGeometry(.12, .03, .03), steelC, dw / 2 - .12, 1.05, CUB.z1 - .04);
    cadd(new THREE.BoxGeometry(.03, .05, .03), steelC, dw / 2 - .2, 1.05, CUB.z1 - .04);
    cadd(new THREE.CylinderGeometry(.012, .012, .08, 6), steelC, -dw / 2 + .15, 1.65, CUB.z1 - .05, Math.PI / 2); // a coat hook
    cadd(new THREE.PlaneGeometry(.22, .1), new THREE.MeshBasicMaterial({ map: canvasTex(96, 44, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#c62828'; c.fillRect(4, 4, 14, h - 8); c.font = 'bold 18px Arial'; c.textAlign = 'center'; c.fillText('ENGAGED', w / 2 + 8, 28); }) }), dw / 2 - .16, 1.2, CUB.z1 - .03, 0, Math.PI);
    // the loo: a white bowl with a black seat, a cistern behind, a loo roll on the wall
    const china = L({ color: '#f6f6f2' }), seatM = L({ color: '#1c1c1e' });
    cadd(new THREE.CylinderGeometry(.19, .14, .4, 14), china, 0, .2, CUB.z0 + .38);
    cadd(new THREE.TorusGeometry(.17, .035, 6, 16), seatM, 0, .42, CUB.z0 + .38, Math.PI / 2);
    cadd(new THREE.BoxGeometry(.42, .36, .17), china, 0, .66, CUB.z0 + .1);
    cadd(new THREE.BoxGeometry(.06, .02, .03), steelC, .15, .85, CUB.z0 + .1);
    cadd(new THREE.CylinderGeometry(.13, .13, .02, 12), china, 0, .1, CUB.z0 + .38); // (looks like a pedestal from a seat's height)
    const roll = new THREE.Group(); roll.position.set(CUB.x1 - .03, .72, CUB.z0 + .7); cubG.add(roll);
    add(new THREE.BoxGeometry(.04, .02, .14), steelC, -.02, .07, 0, 0, 0, 0, roll);
    add(new THREE.CylinderGeometry(.055, .055, .1, 12), L({ color: '#fbfbf6' }), -.08, 0, 0, Math.PI / 2, 0, Math.PI / 2, roll);
    // scribbles on the partition, as there always are
    cadd(new THREE.PlaneGeometry(.5, .3), new THREE.MeshBasicMaterial({ map: canvasTex(200, 120, (c, w, h) => { c.clearRect(0, 0, w, h); c.font = '18px "Comic Sans MS", cursive'; c.fillStyle = 'rgba(30,30,120,.8)'; c.fillText('Synergy was', 10, 30); c.fillText('here', 40, 52); c.fillStyle = 'rgba(160,20,20,.75)'; c.font = '15px "Comic Sans MS", cursive'; c.fillText('Q4 is a lie', 90, 96); }), transparent: true }), CUB.x1 - .02, 1.5, CUB.z0 + .55, 0, -Math.PI / 2);
  }
  // the shared screen: a panel set into the left-hand partition, at eye height for the seated and standing alike
  const CSCR = { x: CUB.x0 + .02, y: 1.42, z: -.05, w: 1.15, h: .65 };
  cadd(new THREE.BoxGeometry(.02, CSCR.h + .06, CSCR.w + .06), L({ color: '#16171b' }), CSCR.x, CSCR.y, CSCR.z);
  const cubScreen = cadd(new THREE.PlaneGeometry(CSCR.w, CSCR.h), screenMat, CSCR.x + .012, CSCR.y, CSCR.z, 0, Math.PI / 2);
  cubScreen.layers.enable(1);
  // the two places: on the loo (facing the door), and standing by the door (facing the loo)
  const CUB_SEATS = [{ x: 0, z: CUB.z0 + .42, side: 0, heading: 0, eye: 1.12, hip: .46, cubicle: true }, { x: .22, z: CUB.z1 - .45, side: 0, heading: Math.PI + .25, stand: true, cubicle: true }];
  // which room we're in: the boardroom, or a cubicle
  const LAYOUTS = {
    board: { group: boardG, door: { x: (X0 + X1) / 2, z: Z }, scr: () => new THREE.Vector3(SCR.x, 1.7, 0), home: () => new THREE.Vector2(-.5, 0), watch: new THREE.Vector3(X1 - .35, 1.75, 0) },
    cubicle: { group: cubG, door: { x: 0, z: CUB.z1 }, scr: () => new THREE.Vector3(CSCR.x, CSCR.y, CSCR.z), home: () => new THREE.Vector2(0, CUB.z1), watch: new THREE.Vector3(0, 1.7, CUB.z1 - .3) },
  };
  let layout = 'board';

  /* ---------- retro picture: low-res, dithered, like the hallway ---------- */
  const lowRT = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const post = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: lowRT.texture }, uLow: { value: new THREE.Vector2(4, 4) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uLow; varying vec2 vUv;
      float bayer(vec2 p){ int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0)); int i = x + y * 4;
        int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5); return float(m[i]) / 16.0 - .47; }
      void main(){ gl_FragColor = texture2D(tDiffuse, vUv);
        #include <colorspace_fragment>
        gl_FragColor.rgb = floor(gl_FragColor.rgb * 31.0 + .5 + bayer(floor(vUv * uLow)) * .9) / 31.0; }`,
    depthTest: false, depthWrite: false,
  });
  post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));
  // the shared screen gets its own sharp pass: fill the depth of the room at full size, then draw just the screen, so people still stand in front of it
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false });
  screen.layers.enable(1);
  // phone VR: each eye drawn side by side for a phone headset, the head turned by the phone's own motion
  const stereo = new THREE.StereoCamera(); stereo.eyeSep = .064; stereo.aspect = .5;
  let vr = null;
  function sharpPass(c){
    renderer.clearDepth();
    const bg = scene.background; scene.background = null;
    screen.visible = false; scene.overrideMaterial = depthOnly; renderer.render(scene, c);
    scene.overrideMaterial = null; screen.visible = true; c.layers.set(1); renderer.render(scene, c);
    c.layers.set(0); c.layers.enable(1); scene.background = bg;
  }
  function draw(){
    renderer.autoClear = true;
    if(!vr){
      renderer.setRenderTarget(lowRT); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(post, postCam);
      renderer.autoClear = false; sharpPass(camera); renderer.autoClear = true;
      return;
    }
    camera.updateMatrixWorld(); stereo.update(camera);
    const W = lowRT.width, Hh = lowRT.height, cw = canvas.width, chh = canvas.height, eyes = [stereo.cameraL, stereo.cameraR];
    lowRT.scissorTest = true;
    eyes.forEach((c, i) => { lowRT.viewport.set(i * W / 2, 0, W / 2, Hh); lowRT.scissor.set(i * W / 2, 0, W / 2, Hh); renderer.setRenderTarget(lowRT); renderer.render(scene, c); });
    lowRT.scissorTest = false; lowRT.viewport.set(0, 0, W, Hh); lowRT.scissor.set(0, 0, W, Hh);
    renderer.setRenderTarget(null); renderer.render(post, postCam);
    renderer.autoClear = false; renderer.setScissorTest(true);
    eyes.forEach((c, i) => { renderer.setViewport(i * cw / 2, 0, cw / 2, chh); renderer.setScissor(i * cw / 2, 0, cw / 2, chh); sharpPass(c); });
    renderer.setScissorTest(false); renderer.setViewport(0, 0, cw, chh); renderer.autoClear = true;
  }
  const _vq = new THREE.Quaternion(), _ve = new THREE.Euler(), _q1 = new THREE.Quaternion(-Math.sqrt(.5), 0, 0, Math.sqrt(.5)), _qz = new THREE.Quaternion(), _zee = new THREE.Vector3(0, 0, 1), _yUp = new THREE.Vector3(0, 1, 0);
  function vrLook(){ // the phone's orientation as a camera turn (as three.js's old DeviceOrientationControls did it)
    const o = vr && vr.o; if(!o || o.alpha == null) return false;
    const R = Math.PI / 180, orient = ((window.screen.orientation && window.screen.orientation.angle) || window.orientation || 0) * R;
    _ve.set(o.beta * R, o.alpha * R, -o.gamma * R, 'YXZ'); _vq.setFromEuler(_ve).multiply(_q1).multiply(_qz.setFromAxisAngle(_zee, -orient));
    const e = new THREE.Euler().setFromQuaternion(_vq, 'YXZ');
    if(vr.offset == null) vr.offset = view.yaw - e.y; // straight ahead = wherever you were looking when you put it on
    camera.quaternion.copy(_vq).premultiply(_qz.setFromAxisAngle(_yUp, vr.offset));
    const f = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    view.yaw = view.tYaw = f.y; view.pitch = view.tPitch = f.x;
    return true;
  }
  // a console controller: either stick looks about
  function padLook(dt){
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; let x = 0, y = 0;
    for(const g of pads){ if(!g) continue; const ax = g.axes; for(const [i, j] of [[0, 1], [2, 3]]){ const a = ax[i] || 0, b = ax[j] || 0; if(Math.hypot(a, b) > .18){ x += a; y += b; } } }
    if(!x && !y) return;
    view.userMoved = true; view.focus = null;
    view.tYaw -= x * 1.9 * dt; view.tPitch = Math.max(-.9, Math.min(.7, view.tPitch - y * 1.3 * dt));
  }
  function resize(){
    const r = canvas.parentElement.getBoundingClientRect(); if(r.width < 10 || r.height < 10) return;
    const k = Math.max(1, Math.min(r.width, r.height) / LINES), lw = Math.round(r.width / k), lh = Math.round(r.height / k);
    // the room is drawn small and blown up (the PSX look); the canvas itself is full size so the projector can be drawn sharp on top
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setSize(Math.round(r.width * dpr), Math.round(r.height * dpr), false); lowRT.setSize(lw, lh); postMat.uniforms.uLow.value.set(lw, lh);
    canvas.style.width = r.width + 'px'; canvas.style.height = r.height + 'px';
    camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas.parentElement);

  /* ---------- 3D models for the people (falls back to the built-in blocky ones if they can't load) ---------- */
  let kits = null, C = null;
  try{ C = await import('./characters.js'); kits = await C.loadKits(THREE); }catch(e){ console.warn('Character models unavailable, using the built-in ones', e); }

  /* ---------- first person: you look out from your own seat. Drag to look about, scroll to zoom,
     click someone to look at them, click the projector screen to see the shared screen full size ---------- */
  const view = { yaw: 0, pitch: -.12, fov: 62, tYaw: 0, tPitch: -.12, tFov: 62, focus: null, seatKey: null };
  let drag = null, moved = 0;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: view.tYaw, pitch: view.tPitch }; moved = 0; canvas.setPointerCapture(e.pointerId); canvas.classList.add('grabbing'); });
  canvas.addEventListener('pointermove', e => {
    if(!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
    if(moved > 4){ view.focus = null; view.userMoved = true; view.tYaw = drag.yaw + dx * .005; view.tPitch = Math.max(-.9, Math.min(.7, drag.pitch + dy * .004)); }
  });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const resetView = () => { view.focus = null; view.userMoved = false; view.tPitch = -.14; view.tFov = 62; };
  canvas.addEventListener('pointerup', e => {
    canvas.classList.remove('grabbing'); const wasDrag = moved > 4; drag = null; if(wasDrag) return;
    if(vr){ // in VR a tap re-centres: straight ahead becomes the middle of the table
      const want = Math.atan2(-(-.4 - camera.position.x), -(0 - camera.position.z)); vr.offset = (vr.offset || 0) + Math.atan2(Math.sin(want - view.yaw), Math.cos(want - view.yaw)); return;
    }
    const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects([screen, ...[...chars.values()].filter(c => c.root.visible).map(c => c.root)], true);
    const h = hits[0];
    if(h && h.object === screen){ window.boardScreenClick && window.boardScreenClick(); return; }
    const id = h && h.object.userData.personId;
    if(id && view.focus !== id) view.focus = id; else resetView();
  });
  canvas.addEventListener('dblclick', resetView);
  canvas.addEventListener('wheel', e => { e.preventDefault(); view.tFov = Math.max(16, Math.min(80, view.tFov * Math.exp(e.deltaY * .0012))); }, { passive: false });
  canvas.addEventListener('pointermove', e => { // a pointing hand over the screen and people
    if(drag) return; const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
    const h = ray.intersectObject(screen)[0]; canvas.style.cursor = h ? 'zoom-in' : '';
  });

  /* ---------- people ---------- */
  const chars = new Map(); // id -> character
  const tmpV = new THREE.Vector3();
  const ALL_SEATS = [HEAD_SEAT, ...SEATS];
  function updateFace(ch, p, now){
    if(now - (ch.lastFace || 0) < 90) return; ch.lastFace = now;
    if(ch.model){ C.paintFace(ch.model, p.video, p.face, p.kp); return; }
    const v = p.video; if(!v || v.readyState < 2 || !v.videoWidth) return;
    const [bx, by, bw, bh] = p.face || [.3, .2, .4, .5], vw = v.videoWidth, vh = v.videoHeight;
    const cw = bw * vw * 1.3, ch2 = cw * 1.32, cx = (bx + bw / 2) * vw, cy = (by + bh * .42) * vh;
    try{ ch.fx.drawImage(v, cx - cw / 2, cy - ch2 / 2, cw, ch2, 0, 0, FACE_W, FACE_H); ch.faceTex.needsUpdate = true; }catch(e){ return; }
  }
  function nameCard(name){
    const t = canvasTex(128, 40, (c, w, h) => { c.fillStyle = '#f5f1e6'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b2540'; c.font = 'bold 20px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name.slice(0, 12), w / 2, h / 2 + 1); });
    const g = new THREE.Group(), m = L({ map: t, side: THREE.DoubleSide });
    // a tent card: each side faces out and leans in at the top, text the right way up on both
    for(const s of [-1, 1]){ const p = new THREE.Mesh(new THREE.PlaneGeometry(.26, .08), m); p.position.set(0, .035, s * .016); p.rotation.order = 'YXZ'; p.rotation.y = s > 0 ? 0 : Math.PI; p.rotation.x = -.42; g.add(p); }
    scene.add(g); return g;
  }
  function newCharacter(p){
    const look = cleanLook(p.look);
    if(kits){
      const m = C.makeModelCharacter(kits, p, look, psx);
      return { model: m, root: m.root, pos: new THREE.Vector2(), heading: 0, state: 'sit', path: [], talk: 0, quiet: 99, g: 0, walkPh: Math.random() * 6, headYaw: 0 };
    }
    return makeCharacter(p);
  }

  function poseSitting(ch, t){
    ch.hips.position.y = lerp(ch.hips.position.y, .5, .2);
    for(const [l, s] of [[ch.legL, 1], [ch.legR, -1]]){ l.hip.rotation.x = lerp(l.hip.rotation.x, -1.5, .2); l.knee.rotation.x = lerp(l.knee.rotation.x, 1.5, .2); l.hip.rotation.z = s * .06; }
    for(const [a, s] of [[ch.armL, 1], [ch.armR, -1]]){
      const g = ch.g, wave = Math.sin(t * (3.1 + s * .7) + s) * g, wave2 = Math.sin(t * 4.3 + s * 2) * g;
      a.sh.rotation.x = lerp(a.sh.rotation.x, -.55 - .55 * g - wave * .35, .25); a.sh.rotation.z = lerp(a.sh.rotation.z, s * (.12 + .25 * g), .25);
      a.el.rotation.x = lerp(a.el.rotation.x, -1.0 - .5 * g - wave2 * .45, .25); a.el.rotation.z = 0;
      a.hand.rotation.z = Math.sin(t * 5 + s) * .5 * g;
    }
    if(ch.skirt) ch.skirt.rotation.x = lerp(ch.skirt.rotation.x, -1.35, .2);
  }
  function poseStanding(ch, t, walking, pointing){
    ch.hips.position.y = lerp(ch.hips.position.y, .92, .15);
    const ph = ch.walkPh, sw = walking ? .5 : 0;
    ch.legL.hip.rotation.x = lerp(ch.legL.hip.rotation.x, Math.sin(ph) * sw, .3); ch.legR.hip.rotation.x = lerp(ch.legR.hip.rotation.x, -Math.sin(ph) * sw, .3);
    ch.legL.knee.rotation.x = lerp(ch.legL.knee.rotation.x, walking ? Math.max(0, -Math.sin(ph)) * .7 : 0, .3); ch.legR.knee.rotation.x = lerp(ch.legR.knee.rotation.x, walking ? Math.max(0, Math.sin(ph)) * .7 : 0, .3);
    for(const l of [ch.legL, ch.legR]) l.hip.rotation.z = 0;
    if(ch.skirt) ch.skirt.rotation.x = lerp(ch.skirt.rotation.x, 0, .2);
    const g = ch.g;
    for(const [a, s] of [[ch.armL, 1], [ch.armR, -1]]){
      let shx = walking ? -Math.sin(ph) * s * .4 : -.1, elx = walking ? -.3 : -.25 - g * .9, shz = s * .1;
      if(g > .05 && !walking){ shx = -.3 - .5 * g - Math.sin(t * 3 + s) * .3 * g; elx = -.8 - Math.sin(t * 4 + s * 2) * .5 * g; shz = s * (.15 + .3 * g); }
      if(walking && ch.state === 'pace' && s > 0){ shx = -.2; elx = -1.6; shz = .5; } // the important one-hand-on-hip / clipboard stride
      if(pointing && s < 0){ shx = -1.4 - Math.sin(t * 1.3) * .1; elx = -.1; shz = -.9; }     // pointing at the slides
      a.sh.rotation.x = lerp(a.sh.rotation.x, shx, .2); a.el.rotation.x = lerp(a.el.rotation.x, elx, .2); a.sh.rotation.z = lerp(a.sh.rotation.z, shz, .2);
      a.hand.rotation.z = Math.sin(t * 5 + s) * .4 * g;
    }
  }
  const lerp = (a, b, k) => a + (b - a) * k, angLerp = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  const WALK = 1.15; // metres a second
  function walkTo(ch, dt, target, speed = WALK){
    const d = tmpV.set(target.x - ch.pos.x, 0, target.y - ch.pos.y), dist = d.length();
    if(dist < .05) return true;
    const step = Math.min(dist, speed * dt); ch.pos.x += d.x / dist * step; ch.pos.y += d.z / dist * step;
    ch.heading = angLerp(ch.heading, Math.atan2(d.x, d.z), Math.min(1, dt * 8)); ch.walkPh += dt * 7.5;
    return false;
  }
  const headPos = (ch, out) => {
    if(ch.model && ch.model.bones.head){ ch.model.bones.head.getWorldPosition(out); out.y += .08; return out; }
    if(ch.head){ ch.head.getWorldPosition(out); return out; }
    return out.set(ch.pos.x, 1.2, ch.pos.y);
  };

  const arrival = { phase: null, t: 0, aimed: false, portal: null, from: null };
  // the hallway looks through its door straight into this room: its camera, moved from its door (x 0, z 0, facing -z)
  // to this room's door (which faces the same way), with its lens. This side of the door wall is cut away meanwhile.
  const doorClip = [new THREE.Plane(new THREE.Vector3(0, 0, -1), Z - .09)], noClip = [], _pm = new THREE.Matrix4(), _pq = new THREE.Quaternion(), _ps = new THREE.Vector3();
  const _to = new THREE.Matrix4();
  function portalPose(){ // arrival.portal.m is the hallway camera relative to the hallway's door; put it the same way round this room's door
    const d = LAYOUTS[layout].door; _to.makeTranslation(d.x, 0, d.z); doorClip[0].constant = d.z - .09;
    _pm.multiplyMatrices(_to, arrival.portal.m).decompose(camera.position, _pq, _ps);
    camera.quaternion.copy(_pq);
    camera.projectionMatrix.copy(arrival.portal.p); camera.projectionMatrixInverse.copy(arrival.portal.p).invert();
  }
  let running = false, lastT = performance.now(), screenVid = null, screenStream = null, glanceT = 0, glanceAt = null;
  let shadeT = 0;
  function frame(now){
    if(!running) return; requestAnimationFrame(frame);
    if(++shadeT % 60 === 1) shade(); // (people come and go: they cast shadows too)
    const dt = Math.min(.1, (now - lastT) / 1000); lastT = now; const t = now / 1000;
    const list = (window.boardPeople ? window.boardPeople() : []);
    // everyone sits in the same place in everyone's view: seats go in order of a shared key
    const ordered = [...list].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
    const ids = new Set(list.map(p => p.id));
    for(const [id, ch] of chars) if(!ids.has(id)){ scene.remove(ch.root); scene.remove(ch.card); chars.delete(id); }
    const sh = window.boardScreen ? window.boardScreen() : null, presenter = sh ? sh.who : null;
    const stream = sh && sh.stream;
    if(stream !== screenStream){
      screenStream = stream;
      if(stream){
        if(!screenVid){ screenVid = document.createElement('video'); screenVid.muted = true; screenVid.playsInline = true; Object.assign(screenVid.style, { position: 'fixed', right: '0', bottom: '0', width: '16px', height: '9px', opacity: .02, pointerEvents: 'none', zIndex: 0 }); document.body.append(screenVid); } // it must stay 'visible', or browsers stop decoding other people's shares
        screenVid.srcObject = stream; screenVid.play().catch(() => {});
        const vt = new THREE.VideoTexture(screenVid); vt.colorSpace = THREE.SRGBColorSpace; vt.minFilter = vt.magFilter = THREE.LinearFilter; vt.generateMipmaps = false; vt.anisotropy = renderer.capabilities.getMaxAnisotropy(); screenMat.map = vt;
      }else{ if(screenVid) screenVid.srcObject = null; screenMat.map = idle; }
      screenMat.needsUpdate = true;
    }
    // a new frame of the share every frame (the video texture's own update can stall for other people's streams)
    if(screenStream && screenVid && screenVid.readyState >= 2 && screenMat.map && screenMat.map.isVideoTexture) screenMat.map.needsUpdate = true;
    if(screenStream && screenVid && screenVid.paused) screenVid.play().catch(() => {});
    // who's talking: everyone looks at them; otherwise they glance about the room
    let speaker = null, loud = .12;
    for(const p of list){ const l = p.micOn === false ? 0 : (p.level || 0); if(l > loud){ loud = l; speaker = p.id; } }
    if(t > glanceT){ glanceT = t + 3 + Math.random() * 4; glanceAt = list.length ? list[Math.floor(Math.random() * list.length)].id : null; }
    let meCh = null, meP = null; const hasMe = list.some(p => p.isMe);
    ordered.forEach((p, i) => {
      let ch = chars.get(p.id);
      const lookKey = JSON.stringify(p.look || {}) + p.gender;
      if(ch && ch.lookKey !== lookKey){ scene.remove(ch.root); scene.remove(ch.card); chars.delete(p.id); ch = null; }
      const seats = layout === 'cubicle' ? CUB_SEATS : hasMe ? ALL_SEATS : [...SEATS, HEAD_SEAT]; // watching (nobody is you): leave the head of the table, where you're standing, till last
      const seat = seats[i % seats.length];
      if(!ch){ ch = newCharacter(p); ch.lookKey = lookKey; ch.card = nameCard(p.name || ''); ch.cardName = p.name; ch.pos.set(seat.x, seat.z); ch.heading = seat.heading; scene.add(ch.root); chars.set(p.id, ch); }
      if(ch.seat !== seat && ch.state === 'sit'){ ch.pos.set(seat.x, seat.z); }
      if(ch.cardName !== p.name){ scene.remove(ch.card); ch.card = nameCard(p.name || ''); ch.cardName = p.name; }
      ch.seat = seat; if(p.isMe){ meCh = ch; meP = p.id; }
      ch.card.visible = !p.isMe && !seat.cubicle;
      updateFace(ch, p, now);
      const lvl = p.micOn === false ? 0 : (p.level || 0), talking = lvl > .12; ch.talking = talking;
      ch.g = lerp(ch.g, talking ? Math.min(1, .4 + lvl * 1.4) : 0, Math.min(1, dt * (talking ? 6 : 2.5)));
      if(talking){ ch.talk += dt; ch.quiet = 0; } else { ch.quiet += dt; if(ch.quiet > 3) ch.talk = 0; }
      const presenting = presenter === p.id;
      const seatPt = new THREE.Vector2(seat.x, seat.z), aisle = new THREE.Vector2(seat.x, seat.side ? seat.side * 2.45 : seat.z);
      const stagePt = new THREE.Vector2(X0 + .75, 2.05), corner = new THREE.Vector2(X0 + .75, 2.45);
      const fromHead = [new THREE.Vector2(seat.x + .5, 1.3), new THREE.Vector2(seat.x, 2.45)];
      if(seat.cubicle){ ch.state = 'sit'; ch.path = []; } // no room to pace about in here
      else if(presenting && !['present', 'toPresent'].includes(ch.state)){ ch.state = 'toPresent'; ch.path = seat.side ? [aisle, corner, stagePt] : [...fromHead, corner, stagePt]; }
      else if(!presenting && ['present', 'toPresent'].includes(ch.state)){ ch.state = 'toSeat'; ch.path = seat.side ? [corner, aisle, seatPt] : [corner, ...fromHead.reverse(), seatPt]; }
      else if(ch.state === 'sit' && ch.talk > 25 && seat.side){ ch.state = 'pace'; ch.path = [aisle]; ch.paceDir = -1; if(!p.isMe && window.toast) window.toast(`${p.name} has got up to make a point`, 2500); }
      else if(ch.state === 'pace' && ch.quiet > 5){ ch.state = 'toSeat'; ch.path = [new THREE.Vector2(ch.pos.x, aisle.y), aisle, seatPt]; }
      let walking = false, pointDir = null;
      const sitting = ch.state === 'sit' && !seat.stand;
      if(ch.state === 'sit'){ ch.pos.set(seat.x, seat.z); ch.heading = angLerp(ch.heading, seat.heading, .2); }
      else{
        if(ch.path.length){ walking = true; if(walkTo(ch, dt, ch.path[0])) ch.path.shift(); }
        else if(ch.state === 'pace'){ ch.path = [new THREE.Vector2(ch.paceDir > 0 ? 1.9 : -3.3, aisle.y)]; ch.paceDir *= -1; }
        else if(ch.state === 'toSeat'){ ch.state = 'sit'; ch.talk = 0; }
        else if(ch.state === 'toPresent') ch.state = 'present';
        if(ch.state === 'present' && !ch.path.length){
          ch.heading = angLerp(ch.heading, Math.PI / 2 + Math.sin(t * .4) * .25, .1);
          if(Math.sin(t * .7) > .4){ // point at the slides
            const w = new THREE.Vector3(SCR.x - ch.pos.x, SCR.y - 1.35, -ch.pos.y).normalize();
            pointDir = w.applyAxisAngle(new THREE.Vector3(0, 1, 0), -ch.heading).toArray();
          }
        }
      }
      ch.root.position.set(ch.pos.x, 0, ch.pos.y); ch.root.rotation.y = ch.heading;
      // heads turn to whoever is talking (or whoever they're glancing at)
      let want, nodWant = 0;
      if(p.head){ // they're in the boardroom too: their head goes where they're actually looking
        want = p.head.yaw + Math.PI - ch.heading; nodWant = Math.max(-.6, Math.min(.5, -p.head.pitch - .1));
      }else{       // otherwise: towards whoever's talking, or a glance about
        const target = speaker && speaker !== p.id ? speaker : glanceAt !== p.id ? glanceAt : null, tc = target && chars.get(target);
        const lookAt = tc ? tc.root.position : LAYOUTS[layout].scr();
        want = Math.atan2(lookAt.x - ch.pos.x, lookAt.z - ch.pos.y) - ch.heading;
      }
      const lim = p.head ? 1.15 : .55; // people can turn their heads a long way; the automatic glances stay small
      ch.headYaw = angLerp(ch.headYaw, Math.max(-lim, Math.min(lim, Math.atan2(Math.sin(want), Math.cos(want)))), Math.min(1, dt * (p.head ? 8 : 3)));
      ch.headNod = lerp(ch.headNod || 0, nodWant, Math.min(1, dt * 8));
      if(ch.model){
        ch.root.position.y = sitting ? (seat.hip || .53) - ch.model.hipRest : 0;
        if(sitting){ ch.root.position.x -= Math.sin(seat.heading) * .08; ch.root.position.z -= Math.cos(seat.heading) * .08; }
        C.animate(ch.model, { sitting, talking, level: lvl, walking, pointing: !!pointDir, walkSpeed: WALK, yaw: ch.headYaw, nod: ch.headNod || 0, steered: !!p.head }, dt);
      }else{
        sitting ? poseSitting(ch, t) : poseStanding(ch, t, walking, !!pointDir);
        ch.headPivot.rotation.set(talking ? Math.sin(t * 6) * .05 : 0, ch.headYaw, 0);
      }
      ch.root.visible = !p.isMe; // you don't see yourself: you're looking out of your own eyes
      ch.card.position.set(seat.x + Math.sin(seat.heading) * .62, TY + .035, seat.z + Math.cos(seat.heading) * .62);
      if(!seat.side) ch.card.position.set(seat.x - .65, TY + .035, 0);
      ch.card.rotation.y = seat.heading;
    });
    // the camera is your eyes (or, with nobody being you, someone standing at the far end of the room)
    {
      if(meCh && arrival.phase && arrival.phase !== 'portal'){ // coming in: stand just inside the door, then walk round to your seat
        const D = LAYOUTS[layout].door, door = arrival.from || new THREE.Vector3(D.x, 1.62, D.z - .45), ms = meCh.seat;
        const seatEye = new THREE.Vector3(meCh.pos.x + Math.sin(meCh.heading) * .06, ms.stand ? 1.62 : ms.eye || 1.22, meCh.pos.y + Math.cos(meCh.heading) * .06);
        if(arrival.phase === 'door'){ camera.position.copy(door); arrival.t = 0; }
        else{
          arrival.t += dt / (ms.cubicle ? 1.3 : 2.4); const e = arrival.t >= 1 ? 1 : arrival.t * arrival.t * (3 - 2 * arrival.t);
          // round the end of the table rather than through it
          const mid = ms.cubicle ? door.clone().lerp(seatEye, .5)                                // the cubicle: just step in
            : seatEye.z > .5 ? new THREE.Vector3(seatEye.x, 1.55, 2.3)              // your side of the table: along the aisle
            : seatEye.z > -.5 ? new THREE.Vector3(seatEye.x, 1.55, 1.9)                     // the end of the table
            : new THREE.Vector3(seatEye.x > -.4 ? TX1 + .5 : TX0 - .5, 1.55, 0);               // the far side: round the nearer end
          const a = door.clone().lerp(mid, e), b = mid.clone().lerp(seatEye, e); camera.position.copy(a.lerp(b, e));
          if(arrival.t >= 1){ arrival.phase = null; view.seatKey = meCh.seat; }
        }
        if(!view.seatKey) view.seatKey = 'arriving';
        if(!view.userMoved){ const want = Math.atan2(-(-.4 - camera.position.x), -(0 - camera.position.z)); view.tYaw = view.yaw + Math.atan2(Math.sin(want - view.yaw), Math.cos(want - view.yaw)); view.tPitch = -.14;
          if(arrival.phase === 'door' && !arrival.aimed){ view.yaw = view.tYaw; view.pitch = view.tPitch; arrival.aimed = true; } }
      }else if(meCh){
        const eye = new THREE.Vector3(meCh.pos.x, meCh.state !== 'sit' || meCh.seat.stand ? 1.62 : meCh.seat.eye || 1.22, meCh.pos.y);
        eye.x += Math.sin(meCh.heading) * .06; eye.z += Math.cos(meCh.heading) * .06;
        camera.position.lerp(eye, view.seatKey ? Math.min(1, dt * 5) : 1);
        if(!view.seatKey){ view.tPitch = view.pitch = -.14; view.seatKey = meCh.seat; }
      }
      if(!meCh){ camera.position.copy(LAYOUTS[layout].watch); if(!view.seatKey){ view.tPitch = view.pitch = -.22; view.seatKey = 'watch'; } }
      if(!view.userMoved && !arrival.phase){ // (not while coming in) // until you look about yourself, you face everyone else (or the middle of the table)
        let cx = 0, cz = 0, n = 0; for(const c of chars.values()) if(c !== meCh){ cx += c.pos.x; cz += c.pos.y; n++; }
        if(!n){ const h = LAYOUTS[layout].home(); cx = h.x; cz = h.y; } else { cx /= n; cz /= n; }
        if(presenter && presenter !== meP){ const sp = LAYOUTS[layout].scr(); cx = sp.x; cz = sp.z + (layout === 'board' ? .5 : 0); } // someone's presenting: look at the big screen
        view.tPitch = presenter && presenter !== meP ? -.02 : meCh ? -.14 : -.22;
        if(layout === 'cubicle' && n && !(presenter && presenter !== meP)){ // so close in here: look them in the eye, up or down
          let hy = 0, k = 0; for(const c of chars.values()) if(c !== meCh){ hy += headPos(c, tmpV).y; k++; }
          view.tPitch = Math.atan2(hy / k - camera.position.y, Math.max(.3, Math.hypot(cx - camera.position.x, cz - camera.position.z)));
        }
        const want = Math.atan2(-(cx - camera.position.x), -(cz - camera.position.z));
        view.tYaw = view.yaw + Math.atan2(Math.sin(want - view.yaw), Math.cos(want - view.yaw));
        if(view.yaw === 0 && !view.aimed){ view.yaw = view.tYaw; view.aimed = true; }
      }
    }
    if(view.focus && chars.get(view.focus)){
      const hp = headPos(chars.get(view.focus), tmpV), dx = hp.x - camera.position.x, dy = hp.y - camera.position.y, dz = hp.z - camera.position.z, dist = Math.hypot(dx, dz);
      view.tYaw = view.yaw + Math.atan2(Math.sin(Math.atan2(-dx, -dz) - view.yaw), Math.cos(Math.atan2(-dx, -dz) - view.yaw));
      view.tPitch = Math.atan2(dy, dist); view.tFov = Math.max(9, Math.min(30, 9 * dist));
    }
    if(!vr) padLook(dt);
    const k = Math.min(1, dt * 6);
    view.yaw = lerp(view.yaw, view.tYaw, k); view.pitch = lerp(view.pitch, view.tPitch, k); view.fov = lerp(view.fov, view.tFov, k);
    camera.rotation.set(view.pitch, view.yaw, 0);
    if(Math.abs(camera.fov - view.fov) > .01){ camera.fov = view.fov; camera.updateProjectionMatrix(); }
    if(arrival.portal) portalPose();
    else if(vr) vrLook();
    renderer.clippingPlanes = arrival.portal ? doorClip : noClip;
    draw();
  }
  resize();
  return {
    // coming in through the door: 'door' holds you just inside it (while the hallway walks you through), then 'walk'
    arrive(phase){
      if(phase === 'walk' && arrival.portal){ // through the door: carry on from exactly where the hallway left you
        portalPose(); arrival.from = camera.position.clone();
        const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); view.yaw = view.tYaw = e.y; view.pitch = view.tPitch = e.x;
        arrival.portal = null; camera.updateProjectionMatrix(); view.userMoved = false; view.seatKey = 'arriving';
        arrival.phase = 'walk'; arrival.t = 0; return;
      }
      arrival.phase = phase === 'door' ? 'door' : arrival.phase ? 'walk' : null; if(phase === 'door'){ arrival.aimed = false; view.userMoved = false; }
    },
    // the hallway's camera, each frame while you walk up to and through its door
    // from: the hallway door it's looking through ({ x, z, ry }; its inside is towards its -z). Default: the office door.
    portalView(cam, from){
      cam.updateMatrixWorld(); const f = from || { x: 0, z: 0, ry: 0 };
      const inv = new THREE.Matrix4().makeRotationY(f.ry || 0).setPosition(f.x, 0, f.z).invert();
      arrival.portal = { m: inv.multiply(cam.matrixWorld), p: cam.projectionMatrix.clone() }; arrival.phase = 'portal';
    },
    // which room: 'board' (the boardroom) or 'cubicle' (a toilet cubicle for two)
    setLayout(name){
      if(!LAYOUTS[name] || name === layout) return;
      layout = name; boardG.visible = name === 'board'; cubG.visible = name === 'cubicle';
      screen = name === 'cubicle' ? cubScreen : boardScreen;
      view.seatKey = null; view.aimed = false; view.userMoved = false; view.focus = null;
    },
    get layout(){ return layout; },
    canvas,
    // phone VR on or off: side-by-side eyes, looking about by moving your head
    vr(on){
      if(on && !vr){ vr = { o: null, offset: null, on: e => { vr && (vr.o = e); } }; addEventListener('deviceorientation', vr.on); view.userMoved = true; view.focus = null; view.tFov = 80; }
      else if(!on && vr){ removeEventListener('deviceorientation', vr.on); vr = null; view.tFov = 62; }
      resize();
    },
    get inVR(){ return !!vr; },
    myLook(){ return [Math.round(view.yaw * 1000) / 1000, Math.round(view.pitch * 1000) / 1000]; }, // where you're looking (for your character's head on everyone else's screen)
    show(on){ if(on === running) return; running = on; if(on){ lastT = performance.now(); resize(); requestAnimationFrame(frame); } },
    snapshot(){ draw(); return canvas; },
    get running(){ return running; },
    _test: { chars, view, get kits(){ return !!kits; } },
  };
}
