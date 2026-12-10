import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildWorld, PAVE, NIGHT } from './world.js';
import { textBillboard } from './textures.js';
import { makeShakespeare } from './photolap.js';
import { loadPeople, makePerson, animatePerson, playOnce, rigCharacter, MOODS, PEOPLE, psx, setSnap } from './people.js';
import { randomLook } from './looks.js';
import { makeSky, WEATHER } from './sky.js';
import { psxSnap, makePost, snapMaterial } from './post.js';
import { makeAudio } from './audio.js';
import { makeTraffic, loadTrees, placeTrees } from './traffic.js';
import { makeCarSound } from './carsound.js';
import { makeBreakables } from './breakables.js';
import { makeSpray, COLOURS, NOZZLES } from './spray.js';
import { makeLitter } from './litter.js';
psxSnap(matchMedia('(pointer: coarse)').matches ? 230 : 270); setSnap(snapMaterial);

const $ = (s) => document.querySelector(s);
// everything the page needs is inlined into index.html (so phone viewers that can't fetch side files still work)
export async function getJSON(name, raw = false) {
  const el = document.querySelector(`script[data-file="${name}"]`);
  const text = el ? el.textContent : await (await fetch(name)).text();
  return raw ? text : JSON.parse(text);
}
window.__getJSON = getJSON;
const status = (t) => { const el = $('#loading p'); if (el) el.textContent = t; };
const touch = matchMedia('(pointer: coarse)').matches;

const BASE = document.documentElement.dataset.models || 'models/';
const peopleP = loadPeople(BASE);
const ownP = loadOwn();
const S = await getJSON(document.documentElement.dataset.scene || 'scene.json');
S.__base = new URL('./', new URL(document.documentElement.dataset.scene || 'scene.json', document.baseURI)).href;   // photo/ and billboards/ sit next to scene.json
const treeKit = await loadTrees(BASE, snapMaterial).catch((e) => { console.warn('Trees unavailable', e); return null; });
status('Building the streets…');
await new Promise((r) => setTimeout(r, 30));

// ------------------------------------------------------------------ renderer, scene, light
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.25 : 1.75));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const HORIZON = new THREE.Color(0xc9d6df);
scene.fog = new THREE.Fog(HORIZON, 140, 520);
scene.background = HORIZON;
const pm = new THREE.PMREMGenerator(renderer);
// (the environment light is made from the sky itself: sky.js)

const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x5d8fc7) }, bot: { value: HORIZON.clone() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(0) },
    uCloud: { value: 0.4 }, uTime: { value: Math.random() * 500 }, uDay: { value: 1 } },
  vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform vec3 top, bot, uSunDir, uSunCol; uniform float uCloud, uTime, uDay; varying vec3 p;
    float h(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
    float fbm(vec2 q){ float s = 0., a = .5; for(int i = 0; i < 5; i++){ s += a * n(q); q *= 2.03; a *= .5; } return s; }
    void main(){
      vec3 d = normalize(p);
      vec3 col = mix(bot, top, pow(clamp(d.y * 1.6, 0., 1.), .7));
      float sd = max(dot(d, normalize(uSunDir)), 0.);
      col += uSunCol * (pow(sd, 700.) * 3.0 + pow(sd, 10.) * .22) * (1. - uCloud * .85);
      if(d.y > 0.0){
        vec2 uv = d.xz / (d.y + .12) * 1.3 + vec2(uTime * .004, uTime * .0015);
        float c = fbm(uv), cov = mix(.62, .3, uCloud);
        float m = smoothstep(cov, cov + .25, c) * smoothstep(0., .15, d.y);
        vec3 cc = mix(vec3(.2, .17, .15) + vec3(.16, .1, .05) * uCloud, vec3(1.) * mix(1., .76, uCloud), uDay);
        cc += uSunCol * pow(sd, 5.) * .35 * uDay;
        col = mix(col, cc * (.78 + .32 * c), m * mix(.8, .96, uCloud));
      }
      gl_FragColor = vec4(col, 1.);
    }`,
}));
scene.add(sky);

// natural daylight: a low-ish afternoon sun from the south-west with real shadows (cascaded, so they stay sharp near you
// and still reach the far end of the street), and sky light filling the shade
const hemi = new THREE.HemisphereLight(0xcfe0f7, 0x7a6b5a, 0.95); scene.add(hemi);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 2500);
// one sun, its shadow map following you: 4096 px over 180 m on a computer (about 4 cm a texel), so shadows are crisp
const SH = touch ? 2048 : 4096, SPAN = 90;
const sun = new THREE.DirectionalLight(0xfff1dc, 3.1);
sun.castShadow = true; sun.shadow.mapSize.set(SH, SH);
Object.assign(sun.shadow.camera, { left: -SPAN, right: SPAN, top: SPAN, bottom: -SPAN, near: 10, far: 700 }); sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.04; sun.shadow.radius = 1.5;
scene.add(sun, sun.target);

// ------------------------------------------------------------------ the city
const W = buildWorld(S, { treeModels: !!treeKit });
scene.add(W.root);
if (treeKit) placeTrees(scene, S, treeKit, PAVE);
scene.background = HORIZON.clone();
for (const k of ['props', 'text', 'railing', 'container0', 'container1', 'container2', 'container3', 'container4', 'container5']) if (W.mats[k]) snapMaterial(W.mats[k]);
const SKY = makeSky({ scene, renderer, sun, hemi, skyMat: sky.material, W, touch });
const POST = makePost(renderer, scene, camera, { touch });
const AUDIO = makeAudio();
const CARSND = makeCarSound(AUDIO, BASE);
// lamp posts, bins, signs and beacons you can knock over (breakables.js)
const BRK = makeBreakables({ scene, W, ground: (x, z) => W.groundHeight(x, z), onKnock: (b, dv, back) => {
  if (b.lamp >= 0) SKY.lamp?.(b.lamp, !!back); // (a knocked-down lamp goes out)
  if (back) return;
  const far = Math.hypot(b.x - P.x, b.z - P.z);
  CARSND.crash(Math.min(9, 2 + dv * 0.5), far); if (b.kind !== 'bin' && b.kind !== 'wheelie') traffic?.fx?.sparks(b.x, b.base + 0.4, b.z, 10);
} });
// what the cars need to know about the street: walls (anything solid higher than a kerb), the ground, how wet it is
const carEnv = {
  solid: (x, z, floor) => Math.abs(x) > S.half - 1 || Math.abs(z) > S.half - 1 || cell(x, z) > floor + 0.45 || BRK.solidAt(x, z, floor),
  hit: (x, z, car, v) => BRK.hit(x, z, car, v), posts: BRK,
  ground: (x, z) => W.groundHeight(x, z), get grip() { return 1 - (SKY.state.wet || 0) * 0.25; }, sound: CARSND, camera, renderer,
};
// litter that passing cars blow about and you can kick, and the odd rat (litter.js)
let litter = null; makeLitter({ scene, base: BASE, prep: snapMaterial, S, PAVE, camera, audio: AUDIO, ground: (x, z) => W.groundHeight(x, z), solid: (x, z, floor) => carEnv.solid(x, z, floor),
  isNight: () => (SKY.state.day ?? 1) < 0.35 }).then((l) => { litter = l; }).catch((e) => console.warn('Litter unavailable', e));
let traffic = null; makeTraffic({ scene, S, base: BASE, prep: snapMaterial, NIGHT, env: carEnv }).then((t) => { traffic = t; }).catch((e) => console.warn('Traffic unavailable', e));
{ // ?time=21:30&weather=rain to start at a given time and weather
  const q = new URLSearchParams(location.search), t = q.get('time'), w = q.get('weather');
  if (t && /^\d{1,2}(:\d{2})?$/.test(t)) { const [hh, mm = 0] = t.split(':').map(Number); SKY.setTime(hh + mm / 60); }
  if (w && WEATHER[w]) SKY.setWeather(w);
}

// background massing beyond the mapped square, so streets don't end in a void (not part of the export)
{
  const g = [], rnd = mulberry(4);
  for (let x = -560; x <= 560; x += 34) for (let z = -560; z <= 560; z += 34) {
    if (Math.max(Math.abs(x), Math.abs(z)) < S.half + 22 || rnd() < 0.25) continue;
    const city = x < 0 && z > 0 && rnd() < 0.18;
    const h = city ? 60 + rnd() * 120 : 10 + rnd() * 18, w = 18 + rnd() * 10, d = 18 + rnd() * 10;
    const b = new THREE.BoxGeometry(w, h, d); b.translate(x + rnd() * 6, h / 2, z + rnd() * 6); g.push(b);
  }
  const bg = new THREE.Mesh(mergeGeometries(g), new THREE.MeshStandardMaterial({ color: 0xa9a49c, roughness: 1 }));
  bg.name = 'background'; bg.castShadow = bg.receiveShadow = true; scene.add(bg);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: 0x8d8a84, roughness: 1 }));
  plane.rotation.x = -Math.PI / 2; plane.position.y = -0.02; plane.receiveShadow = true; scene.add(plane);
}
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ------------------------------------------------------------------ office marker
const HOME = findFree(...(S.home || [0, 0]));   // the Protein Studios door, 31 New Inn Yard
const marker = new THREE.Group();
{
  const mat = new THREE.MeshStandardMaterial({ color: 0xffd34d, emissive: 0xffb300, emissiveIntensity: 0.6, roughness: 0.4 });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), mat); gem.scale.y = 1.4; gem.position.y = 2.7; gem.name = 'gem';
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.2, 40), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.65, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = PAVE + 0.03;
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: textBillboard('HAPPY ENDING HQ'), depthTest: false }));
  label.scale.set(2.6, 0.65, 1); label.position.y = 3.75; label.renderOrder = 10;
  marker.add(gem, ring, label); marker.position.set(HOME.x, 0, HOME.z); scene.add(marker);
}
function findFree(x0, z0) {
  for (let r = 0; r < 40; r += 0.5) for (let a = 0; a < 6.28; a += 0.3) {
    const x = x0 + Math.cos(a) * r, z = z0 + Math.sin(a) * r;
    if (!blocked(x, z, PAVE) && !W.onRoad(x, z)) return { x, z };
  }
  return { x: x0, z: z0 };
}

// ------------------------------------------------------------------ people: you, and a few passers-by (the meeting room's characters)
status('Getting dressed…');
const kits = await peopleP;
try { window.__shakespeare = makeShakespeare(S, kits, makePerson, scene, PAVE); } catch (e) { console.warn('Shakespeare unavailable', e); }
// you: your own character from the office (the same model and 90s outfit you picked there), if this browser has been in;
// C cycles through the ten casual characters as well
const own = await ownP;
let pick = own ? -1 : 1; try { const v = localStorage.getItem('shoreditch.char'); if (v !== null && +v >= (own ? -1 : 0) && +v < kits.length) pick = +v; } catch {}
let me = makeMe(); scene.add(me.root);
function restPose(root) { const m = new Map(); root.traverse((o) => { if (o.isBone) m.set(o, o.quaternion.clone()); }); return m; }
function makeMe() {
  if (pick < 0 && own) {
    const ch = own.make(); let rig = null; try { rig = rigCharacter(ch.root); } catch (e) { console.warn('Street animations unavailable on your character', e); } // (the street's animations on your office character)
    if (rig) return { root: ch.root, ch: rig, ual: true, update: (sp, dt, air) => animatePerson(rig, sp, dt, 'idle', air) };
    return { root: ch.root, rest: restPose(ch.root), update: (sp, dt) => own.C.animate(ch, { sitting: false, talking: false, walking: sp > 0.35, walkSpeed: Math.max(0.6, sp > 3 ? 2.5 : sp), pointing: false, yaw: 0, nod: 0 }, dt) };
  }
  const ch = makePerson(kits[pick]), ual = !!ch.actions.sprint;
  return { root: ch.root, ch, ual, rest: restPose(ch.root), update: (sp, dt, air) => animatePerson(ch, ual ? sp : sp > 3 ? 2.35 : sp, dt, 'idle', air) };
}
// running: a toggle (R, or the Run button) as well as holding Shift; the walk cycle is turned into a run by
// lengthening every swing of the legs and arms from the standing pose, bending the elbows and leaning in
let runLock = false;
function toggleRun() { runLock = !runLock; $('#bRun').classList.toggle('on', runLock); toast(runLock ? 'Running' : 'Walking'); }
function runPose(m, on, dt) {
  m.run = THREE.MathUtils.lerp(m.run || 0, on, Math.min(1, dt * 6));
  if (!m.rig) {
    const want = { LeftUpLeg: 1.75, RightUpLeg: 1.75, LeftLeg: 1.9, RightLeg: 1.9, LeftArm: 1.6, RightArm: 1.6, LeftForeArm: 1.4, RightForeArm: 1.4 }, rig = [];
    m.root.traverse((o) => { if (!o.isBone) return; const n = o.name.replace(/^mixamorig:?/, ''); if (want[n]) rig.push({ b: o, k: want[n], rest: m.rest?.get(o) }); if (n === 'Spine') m.spine = o; });
    m.rig = rig;
  }
  if (m.run < 0.01) return;
  for (const r of m.rig) if (r.rest) { const q = r.rest.clone().slerp(r.b.quaternion, 1 + (r.k - 1) * m.run); r.b.quaternion.copy(q); }
  if (m.spine) m.spine.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.22 * m.run));
}
function changeCharacter() {
  pick = pick + 1 >= kits.length ? (own ? -1 : 0) : pick + 1; try { localStorage.setItem('shoreditch.char', pick); } catch {}
  scene.remove(me.root); me = makeMe(); scene.add(me.root);
  toast(pick < 0 ? 'You, from the office' : PEOPLE[pick].replace(/^(Male|Female)_\d+_/, '').replace(/_/g, ' '));
}
async function loadOwn() {
  try {
    if (!document.documentElement.dataset.office) return null;
    const C = await import(/* the office's own character code */ new URL(document.documentElement.dataset.office, document.baseURI).href);
    const kitsO = await C.loadKits(THREE);
    let gender = 'man', look = null;
    try { gender = localStorage.getItem('upbyere-gender') === 'woman' ? 'woman' : 'man'; look = JSON.parse(localStorage.getItem('upbyere-look') || 'null'); } catch {}
    if (!look || typeof look !== 'object') look = randomLook();
    const probe = C.makeModelCharacter(kitsO, { id: 'me', gender }, look, psx);
    const h = new THREE.Box3().setFromObject(probe.root).getSize(new THREE.Vector3()).y; // (sized for the boardroom: match the street)
    const k = h > 0.5 ? 1.75 / h : 1;
    return { C, make: () => { const ch = C.makeModelCharacter(kitsO, { id: 'me', gender }, look, psx); ch.root.scale.multiplyScalar(k); ch.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); return ch; } };
  } catch (e) { console.warn('Office character unavailable', e); return null; }
}
const P = { x: HOME.x, z: HOME.z + 2, y: PAVE, vy: 0, heading: Math.PI, speed: 0, grounded: true };
let moved = false;

// ------------------------------------------------------------------ collision against the solid raster
function cell(x, z) { const p = W.solid.at(x, z); return p && p[3] > 100 ? p[0] : 0; } // top height or 0
function blocked(x, z, feet, r = 0.28) {
  if (Math.abs(x) > S.half - 1 || Math.abs(z) > S.half - 1) return true;
  for (let a = 0; a < 8; a++) {
    const t = cell(x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r);
    if (t && t > feet + 0.4) return true;
  }
  if (cell(x, z) > feet + 0.4) return true;
  return typeof BRK !== 'undefined' && !!BRK.at(x, z, r * 0.6);
}
function floorAt(x, z, feet) {
  let g = W.groundHeight(x, z); const t = cell(x, z);
  if (t && t <= 2.8 && feet >= t - 0.4) g = Math.max(g, t);
  if (feet > 0.3 && traffic && !driving) { const cs = traffic.surface(x, z, 0.05); if (cs && feet >= cs.y - 0.45) g = Math.max(g, cs.y); }   // car roofs, bonnets and boots
  return g;
}
// cars are solid on foot: you can't walk into one, only jump up onto it (bonnet, then roof)
function carIn(x, z, y) { if (!traffic || driving) return null; const cs = traffic.surface(x, z, 0.32); return cs && y < cs.y - 0.45 ? cs : null; }

// passers-by: the other nine wander the pavements near the office, stopping now and then
const crowd = [];
{
  const rnd = mulberry(11);
  for (let i = 0; i < (touch ? 10 : 18); i++) {
    for (let tries = 0; tries < 60; tries++) {
      const a = rnd() * 6.283, r = 6 + rnd() * 120, x = HOME.x + Math.cos(a) * r, z = HOME.z + Math.sin(a) * r;
      if (blocked(x, z, PAVE, 0.4) || W.onRoad(x, z)) continue;
      const k = kits[(i + 2) % kits.length], ch = makePerson(k);
      ch.root.position.set(x, floorAt(x, z, 0), z); scene.add(ch.root);
      crowd.push({ ch, x, z, h: rnd() * 6.283, v: 1.1 + rnd() * 0.45, wait: rnd() * 4, walk: 0, turn: 0, mood: MOODS[Math.floor(rnd() * MOODS.length)] }); break;
    }
  }
}
let crowdOn = true;
function toggleCrowd() { crowdOn = !crowdOn; for (const n of crowd) n.ch.root.visible = crowdOn; $('#bCrowd').classList.toggle('on', crowdOn); }
function bump(x, z, self) {
  if (self) { if (traffic && traffic.hits(x, z) && !traffic.hits(self.x, self.z)) return true; } // (cars; if one's pulled up on them, they step out)
  else if (carIn(x, z, P.y) && !carIn(P.x, P.z, P.y)) return true;
  if (!crowdOn) return false;
  if (self && Math.hypot(x - P.x, z - P.z) < 0.7) return true;
  for (const n of crowd) if (n !== self && Math.hypot(x - n.x, z - n.z) < 0.6) return true;
  return false;
}
function stepCrowd(dt) {
  if (!crowdOn) return;
  for (const n of crowd) {
    const far = Math.hypot(n.x - camera.position.x, n.z - camera.position.z) > 140;
    if (n.dive) { n.dive = false; playOnce(n.ch, 'roll'); n.wait = Math.max(n.wait, 1.3); n.mood = 'idle'; }
    n.rollT = (n.rollT || 0) - dt;
    if (n.wait > 0) { n.wait -= dt; n.speed = 0; if (n.wait <= 0) { n.walk = 6 + Math.random() * 14; } }
    else {
      const fx = Math.sin(n.h), fz = Math.cos(n.h), ahead = 1.4;
      const ax = n.x + fx * ahead, az = n.z + fz * ahead;
      if (blocked(ax, az, PAVE, 0.35) || W.onRoad(ax, az) || bump(n.x + fx * 0.5, n.z + fz * 0.5, n)) {
        n.h += (Math.random() < 0.5 ? 1 : -1) * (0.9 + Math.random() * 1.6); n.speed = 0;
        if (Math.random() < 0.25) n.wait = 1 + Math.random() * 3;
      } else {
        n.h += Math.sin(performance.now() / 2300 + n.v * 9) * 0.25 * dt; // gentle drift
        n.x += fx * n.v * dt; n.z += fz * n.v * dt; n.speed = n.v; n.walk -= dt;
        if (n.walk <= 0) { n.wait = 3 + Math.random() * 9; n.mood = MOODS[Math.floor(Math.random() * MOODS.length)]; } // (stop for a chat on the phone, a stretch, a little dance)
      }
    }
    n.ch.root.position.set(n.x, floorAt(n.x, n.z, PAVE + 0.1), n.z);
    let d = n.h - n.ch.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); n.ch.root.rotation.y += d * Math.min(1, dt * 6);
    if (!far) animatePerson(n.ch, n.speed, dt, n.mood || 'idle'); else n.ch.mixer.update(0);
    n.ch.root.visible = !far || C.mode === 'aerial';
  }
}

// ------------------------------------------------------------------ camera & input
const C = { yaw: 0, pitch: 0, dist: 0, want: 0, mode: 'first', foot: 'first' };
const AERIAL = 26;   // the top-down view's height to start with (scroll to change)   // first person to start, like the office (foot: the on-foot view to come back to)
const keys = new Set();
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  keys.add(e.code);
  if (e.code === 'KeyF') toggleAerial();
  if (e.code === 'KeyV') toggleFirst();
  if (e.code === 'KeyH') { if (driving) getOut(); goHome(); }
  if (e.code === 'KeyQ' && driving) CARSND.horn(0.6, driving.type === 'van' ? 0.85 : 1);
  if (e.code === 'KeyE') { if (driving) getOut(); else if (carNear) { if (cans) putAway(); getIn(carNear); } else if (nearCans) { if (cans) putAway(); else pickUp(); } else if (nearDoor) goInside(); }
  if (cans && !driving) {
    if (/^Digit\d$/.test(e.code)) setColour((+e.code.slice(5) + 9) % 10);
    if (e.code === 'BracketLeft') setNozzle(SPRAY.nozzle - 1);
    if (e.code === 'BracketRight') setNozzle(SPRAY.nozzle + 1);
    if (e.code === 'KeyG') putAway();
  }
  if (e.code === 'KeyC') changeCharacter();
  if (e.code === 'KeyR') toggleRun();
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const cv = renderer.domElement;
let dragging = false, lx = 0, ly = 0;
cv.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') return;
  dragging = true; lx = e.clientX; ly = e.clientY;
  if (!document.pointerLockElement && C.mode !== 'aerial') { try { const r = cv.requestPointerLock?.(); r?.catch?.(() => {}); } catch {} }
  if (cans && !driving && e.button === 0) spraying = true;
});
addEventListener('pointerup', () => { dragging = false; if (spraying) { spraying = false; SPRAY.end(); } });
cv.addEventListener('pointermove', (e) => { mouseNDC.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); });
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  if (document.pointerLockElement === cv) look(e.movementX, e.movementY);
  else if (dragging) { look(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; }
});
cv.addEventListener('wheel', (e) => {
  if (C.mode === 'aerial') { C.aerial = THREE.MathUtils.clamp((C.aerial || AERIAL) * (1 + Math.sign(e.deltaY) * 0.12), 9, 320); if (!driving) C.want = C.aerial; }   // (top-down: 9 m up to the whole map)
  else C.want = THREE.MathUtils.clamp(C.want * (1 + Math.sign(e.deltaY) * 0.12), 1.8, 14);
  e.preventDefault();
}, { passive: false });
let lookT = 0;
function look(dx, dy) { lookT = performance.now(); C.yaw -= dx * 0.0032; C.pitch = THREE.MathUtils.clamp(C.pitch + dy * 0.0028, C.mode === 'aerial' ? 0.35 : -0.6, C.mode === 'aerial' ? 1.53 : 1.25); }

function toggleAerial() {
  if (C.mode === 'aerial') { Object.assign(C, C.foot === 'first' && !driving ? { mode: 'first', want: 0, pitch: 0 } : { mode: 'third', want: driving ? driving.len + 2.4 : 4.6, pitch: 0.18 }); }
  else { if (!driving) C.foot = C.mode; Object.assign(C, { mode: 'aerial', want: C.aerial || AERIAL, pitch: 1.53 }); document.exitPointerLock?.(); }   // GTA 2: straight down, close in
  syncButtons();
}
function toggleFirst() {
  if (C.mode === 'first') Object.assign(C, { mode: 'third', want: 4.6 }); else Object.assign(C, { mode: 'first', want: 0, pitch: 0 });
  if (!driving) C.foot = C.mode;
  syncButtons();
}
// face the office marker from wherever has the most open space behind the camera
function spawnSpot() {
  let best = null;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2, x = HOME.x + Math.sin(a) * 3, z = HOME.z + Math.cos(a) * 3;
    if (blocked(x, z, PAVE)) continue;
    let room = 0; for (let t = 0.5; t < 7; t += 0.5) { if (cell(x + Math.sin(a) * t, z + Math.cos(a) * t)) break; room = t; }
    if (!best || room > best.room) best = { x, z, yaw: a, room };
  }
  return best || { x: HOME.x, z: HOME.z, yaw: 0 };
}
const SPAWN = { x: -22.4, z: -11.9, yaw: -0.38 }; // New Inn Yard, a few steps back from the studios' door, looking at it (first person)
function goHome(quiet) { const s = blocked(SPAWN.x, SPAWN.z, PAVE) ? spawnSpot() : SPAWN; Object.assign(P, { x: s.x, z: s.z, y: floorAt(s.x, s.z, 0), vy: 0, heading: s.yaw + Math.PI }); Object.assign(C, { yaw: s.yaw, pitch: C.mode === 'first' ? 0 : 0.2 }); if (!quiet) toast('Back on New Inn Yard'); }
function syncButtons() { $('#bAerial').classList.toggle('on', C.mode === 'aerial'); $('#bFirst').classList.toggle('on', C.mode === 'first'); }
const BACK = document.documentElement.dataset.back || '';
let nearDoor = false;

// ------------------------------------------------------------------ getting in a car and driving it
// E (or the button) by any car to get in, E again to get out (it stays where you leave it). W/S or the stick to go and
// brake or reverse, A/D to steer, Space (or the button on a phone) for the handbrake, Q for the horn. The car is a
// proper physical car (carphys.js): it grips, slides, drifts, crashes and dents.
let driving = null, carNear = null, shownDriving = false, carCtl = null, wasHand = false, touchHand = false;
function nearCar() { if (!traffic) return null; let best = null, bd = 2.2; for (const c of traffic.cars) { const d = Math.hypot(c.x - P.x, c.z - P.z) - c.len / 2; if (d < bd) { bd = d; best = c; } } return best; }
function carSpeed(c) { return c.mode === 'lane' ? Math.abs(c.v || 0) : Math.hypot(c.vx || 0, c.vz || 0); }
function carShove() {   // a car's moved into you: knocked flying if it's going, otherwise nudged out of its way
  const cs = carIn(P.x, P.z, P.y); if (!cs) return;
  const c = cs.c, sp = carSpeed(c), fx = Math.sin(c.h), fz = Math.cos(c.h);
  if (sp > 2.2 && !(P.down > 0)) {
    const vx = c.mode === 'lane' ? fx * c.v : c.vx, vz = c.mode === 'lane' ? fz * c.v : c.vz, ax = P.x - c.x, az = P.z - c.z, al = Math.hypot(ax, az) || 1;
    const k = Math.min(10, sp * 0.85);
    Object.assign(P, { down: 1.9 + Math.min(1.2, sp * 0.06), kvx: vx / sp * k + ax / al * 1.5, kvz: vz / sp * k + az / al * 1.5, vy: 2.6 + Math.min(3, sp * 0.18), grounded: false, tilt: P.tilt || 0, speed: 0 });
    P.heading = Math.atan2(c.x - P.x, c.z - P.z);   // (facing it, so you go over backwards)
    if (traffic) traffic.shake = Math.max(traffic.shake, 0.35);
    CARSND.thud?.(Math.min(1, sp / 12));
  }
  let a = cs.a, s2 = cs.s; const hl = c.len / 2 + 0.34, hw = c.wid / 2 + 0.34;
  const tries = hw - Math.abs(s2) < hl - Math.abs(a) ? [[a, Math.sign(s2 || 1) * hw], [Math.sign(a || 1) * hl, s2], [a, -Math.sign(s2 || 1) * hw]] : [[Math.sign(a || 1) * hl, s2], [a, Math.sign(s2 || 1) * hw], [a, -Math.sign(s2 || 1) * hw]];
  for (const [ta, ts] of tries) { const nx = c.x + fx * ta + fz * ts, nz = c.z + fz * ta - fx * ts; if (!blocked(nx, nz, P.y)) { P.x = nx; P.z = nz; return; } }
}
function getIn(c) {
  P.down = 0; P.tilt = 0; P.ride = null;
  traffic.loosen(c); driving = c; c.mode = 'player'; c.state = null;
  const foot = C.mode === 'aerial' ? C.foot : C.mode; if (C.mode === 'first') toggleFirst(); C.foot = foot;   // (drive from behind; back to this view after)
  CARSND.getIn(c); $('#bJump').textContent = 'Brake';
  toast(touch ? 'Driving: the stick to go and steer, Brake for the handbrake' : 'Driving: W/S go and brake, A/D steer, Space handbrake, Q horn, E get out');
}
function getOut() {
  const c = driving, rx = Math.cos(c.h), rz = -Math.sin(c.h), fx = Math.sin(c.h), fz = Math.cos(c.h), o = c.wid / 2 + 0.6;
  const spots = [[c.x - rx * o, c.z - rz * o], [c.x + rx * o, c.z + rz * o], [c.x - fx * (c.len / 2 + 0.8), c.z - fz * (c.len / 2 + 0.8)], [c.x + fx * (c.len / 2 + 0.8), c.z + fz * (c.len / 2 + 0.8)]];
  const s = spots.find(([x, z]) => !blocked(x, z, 0.12) && !traffic.hits(x, z)) || spots[0];
  c.mode = 'free'; c.state = 'parked'; c.t = 0; driving = null; carCtl = null;
  CARSND.getOut(c); $('#bJump').textContent = 'Jump';
  Object.assign(P, { x: s[0], z: s[1], y: floorAt(s[0], s[1], 0), vy: 0, heading: c.h + Math.PI / 2, speed: 0 });
  camera.fov = 62; camera.updateProjectionMatrix();
  if (C.foot === 'first' && C.mode === 'third') toggleFirst();
  if (C.mode === 'aerial') C.want = C.aerial || AERIAL;
}
function drive(dt) { // read the controls (the physics runs in traffic.update)
  const c = driving, K = (a, b) => keys.has(a) || keys.has(b) ? 1 : 0;
  const thr = THREE.MathUtils.clamp(K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown') - stick.y, -1, 1);
  const steer = THREE.MathUtils.clamp(K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft') + stick.x, -1, 1);
  const hand = keys.has('Space') || touchHand;
  if (Math.abs(thr) > 0.05 && !moved) { moved = true; $('#help').classList.add('hide'); }
  if (hand && !wasHand && Math.abs(c.u) > 3) CARSND.handbrake(); wasHand = hand;
  carCtl = { car: c, thr, steer, hand };
  CARSND.update(c, thr, dt);
}
function followCar(dt) { // after the physics: you're where the car is, the camera chases it
  const c = driving;
  Object.assign(P, { x: c.x, z: c.z, y: c.y, vy: 0, heading: c.h, speed: 0, grounded: true });
  me.root.visible = false;
  const sp = Math.hypot(c.vx, c.vz);
  if (C.mode === 'aerial') C.want = (C.aerial || AERIAL) + Math.min(34, sp * 0.9);   // top-down: pull up as you speed up, like GTA 2
  if (C.mode === 'third') { // chase camera, unless you've just looked round with the mouse or thumb
    C.want = c.len + 2.4;
    if (performance.now() - lookT > 1500 && sp > 0.5) { let d = (c.h + Math.PI) - C.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); C.yaw += d * Math.min(1, dt * 2.2); }
  }
  const fov = 62 + Math.min(12, sp * 0.35); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }
}
// ------------------------------------------------------------------ spray cans, on Ebor Street (spray.js)
// Pick them up (E or the button), then hold the mouse button (on a phone, the Spray button) to paint wherever the
// cross is: walls, pavement, the station, cars. 1-0 or the swatches for colours, [ ] for the nozzle, G to put them away.
const CANS = { x: 166.0, z: 39.0 };
let cans = false, nearCans = false, spraying = false, canInHand = null, hiss = null;
const mouseNDC = new THREE.Vector2(), centre = new THREE.Vector2();
const SPRAY = makeSpray({ scene, camera, W, getCars: () => (traffic ? traffic.cars : []), base: '' });
{ // the cans themselves, left on the pavement against the graffiti wall
  const g = new THREE.Group(), cap = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5 });
  const spots = [[0, 0], [0.16, 0.05], [0.31, -0.04], [-0.12, 0.17], [0.08, 0.24], [0.27, 0.2], [-0.2, -0.1], [0.45, 0.12]];
  spots.forEach(([dx, dz], i) => {
    const can = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.17, 10), new THREE.MeshStandardMaterial({ color: COLOURS[(i + 2) % COLOURS.length], roughness: 0.35, metalness: 0.4 }));
    body.position.y = 0.085; can.add(body);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.033, 0.04, 10), cap); top.position.y = 0.19; can.add(top);
    if (i === 7) { can.rotation.z = Math.PI / 2; can.position.y = 0.033; } // (one knocked over)
    can.position.x = dx; can.position.z = dz; can.castShadow = true; g.add(can);
  });
  g.position.set(CANS.x, W.groundHeight(CANS.x, CANS.z), CANS.z); g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(g);
}
{ // the palette
  const hud = $('#sprayHud');
  hud.innerHTML = COLOURS.map((c, i) => `<button class="sw" type="button" data-c="${i}" style="background:${c}" aria-label="Colour ${(i + 1) % 10}"></button>`).join('')
    + '<button class="nz" type="button" data-n="-1" aria-label="Thinner spray">–</button><output id="nzOut"></output><button class="nz" type="button" data-n="1" aria-label="Fatter spray">+</button>'
    + `<button class="away" type="button">Put away${touch ? '' : ' (G)'}</button>`;
  hud.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.c) setColour(+b.dataset.c); else if (b.dataset.n) setNozzle(SPRAY.nozzle + +b.dataset.n); else if (b.classList.contains('away')) putAway(); b.blur(); });
  const paint = $('#bPaint');
  paint.addEventListener('touchstart', (e) => { if (cans) spraying = true; e.preventDefault(); }, { passive: false });
  for (const ev of ['touchend', 'touchcancel']) paint.addEventListener(ev, () => { spraying = false; SPRAY.end(); });
}
function syncSpray() {
  document.querySelectorAll('#sprayHud .sw').forEach((b, i) => b.classList.toggle('on', COLOURS[i] === SPRAY.colour));
  $('#nzOut').textContent = ['Thin', 'Medium', 'Fat'][SPRAY.nozzle];
  if (canInHand) canInHand.children[0].material.color.set(SPRAY.colour);
}
function setColour(i) { SPRAY.colour = COLOURS[i]; syncSpray(); }
function setNozzle(n) { SPRAY.nozzle = n; syncSpray(); }
function pickUp() {
  cans = true; $('#sprayHud').hidden = false; $('#cross').hidden = false; document.body.classList.add('cans'); syncSpray();
  toast('Shaking the cans…');
  SPRAY.ready().then(() => toast(touch ? 'Hold Spray to paint where the cross is' : 'Hold the mouse button to spray where the cross is')).catch((e) => { console.warn('Spray unavailable', e); toast('The cans are empty, sorry'); putAway(); });
}
function putAway() {
  cans = false; spraying = false; SPRAY.end(); $('#sprayHud').hidden = true; $('#cross').hidden = true; document.body.classList.remove('cans');
  if (canInHand) { canInHand.parent?.remove(canInHand); canInHand = null; }
  if (hiss) hiss.g.gain.value = 0;
}
// a can in your right hand, in the colour you've picked
function holdCan() {
  if (!cans || driving) { if (canInHand && driving) canInHand.visible = false; return; }
  if (canInHand && canInHand.userData.of === me.root) { canInHand.visible = true; return; }
  canInHand?.parent?.remove(canInHand);
  let hand = null; me.root.traverse((o) => { if (o.isBone && /RightHand$/.test(o.name)) hand = o; });
  const g = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.17, 10), new THREE.MeshStandardMaterial({ color: SPRAY.colour, roughness: 0.35, metalness: 0.4 }));
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.033, 0.04, 10), new THREE.MeshStandardMaterial({ color: 0xf2f2ee })); top.position.y = 0.105; g.add(body, top);
  if (hand) { me.root.updateMatrixWorld(true); const ws = hand.getWorldScale(new THREE.Vector3()).x || 1; g.scale.setScalar(1 / ws); g.position.set(0, 0.08 / ws, 0.03 / ws); hand.add(g); }
  else { g.position.set(0.3, 1.0, 0.25); me.root.add(g); }
  g.userData.of = me.root; canInHand = g;
}
function sprayFrame(dt) {
  holdCan();
  let on = false;
  if (cans && spraying && !driving && C.mode !== 'aerial') {
    const ndc = document.pointerLockElement === cv || touch || C.mode === 'first' ? centre : mouseNDC;
    const pt = SPRAY.spray(ndc, dt);
    if (pt) {
      on = true; P.heading = C.yaw + Math.PI; // (face what you're painting)
      if (Math.random() < dt * 40) traffic?.fx?.paint(pt.x, pt.y, pt.z, SPRAY.colour);
    }
  }
  // the hiss
  const ctx = AUDIO.ctx;
  if (ctx && on && !hiss) {
    const n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = b; src.loop = true; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3200; const g = ctx.createGain(); g.gain.value = 0;
    src.connect(hp).connect(g).connect(AUDIO.out); src.start(); hiss = { g };
  }
  if (hiss) hiss.g.gain.setTargetAtTime(on ? 0.11 : 0, ctx.currentTime, 0.03);
  SPRAY.refresh();
}
$('#bCans').onclick = (e) => { if (cans) putAway(); else pickUp(); e.currentTarget.blur(); };

function goInside() {
  if (!BACK) return;
  try { sessionStorage.setItem('hq-back-from-street', '1'); } catch {}
  let hash = ''; try { hash = sessionStorage.getItem('hq-room-hash') || ''; } catch {}
  toast('Back inside…'); setTimeout(() => { location.href = BACK + hash; }, 500);
}
$('#bIn').onclick = goInside;
$('#bCar').onclick = (e) => { if (driving) getOut(); else if (carNear) getIn(carNear); e.currentTarget.blur(); };
// ---- the Sky panel: live time and weather, or pick your own
{
  const panel = $('#skyPanel'), slider = $('#skyTime'), out = $('#skyTimeOut');
  const fmt = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60) % 60).padStart(2, '0')}`;
  const sync = () => {
    $('#bSky').textContent = SKY.label();
    $('#skyLive').classList.toggle('on', SKY.state.live);
    if (!SKY.state.live) { slider.value = SKY.state.hours; out.textContent = fmt(SKY.state.hours); } else out.textContent = 'Now';
    for (const b of panel.querySelectorAll('[data-w]')) b.classList.toggle('on', b.dataset.w === SKY.state.weatherKey);
  };
  SKY.state.changed = sync; setInterval(sync, 15000); sync();
  $('#bSky').onclick = () => { panel.hidden = !panel.hidden; $('#bSky').classList.toggle('on', !panel.hidden); };
  slider.oninput = () => { SKY.setTime(+slider.value); };
  $('#skyLive').onclick = () => SKY.setTime(null);
  for (const b of panel.querySelectorAll('[data-w]')) b.onclick = () => SKY.setWeather(b.dataset.w);
  $('#skyClose').onclick = () => { panel.hidden = true; $('#bSky').classList.remove('on'); };
}
$('#bChar').onclick = changeCharacter;
$('#bRetro').onclick = () => { $('#bRetro').classList.toggle('on', POST.toggle()); };
$('#bSound').onclick = () => { $('#bSound').classList.toggle('on', AUDIO.toggle()); };
$('#bRetro').classList.toggle('on', POST.on); $('#bSound').classList.toggle('on', AUDIO.on); $('#bCrowd').onclick = toggleCrowd;
$('#bAerial').onclick = toggleAerial; $('#bFirst').onclick = toggleFirst; $('#bHome').onclick = goHome; $('#bRun').onclick = (e) => { toggleRun(); e.currentTarget.blur(); };
$('#bHelp').onclick = () => $('#help').classList.toggle('hide');

// touch: left half joystick, right half look, jump button
const stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }; let lookId = null, tlx = 0, tly = 0, touchJump = false;
if (touch) {
  document.body.classList.add('touch');
  cv.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth * 0.45 && stick.id === null) { Object.assign(stick, { id: t.identifier, ox: t.clientX, oy: t.clientY, x: 0, y: 0 }); showStick(t.clientX, t.clientY); }
      else if (lookId === null) { lookId = t.identifier; tlx = t.clientX; tly = t.clientY; }
    }
    e.preventDefault();
  }, { passive: false });
  cv.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === stick.id) { const dx = t.clientX - stick.ox, dy = t.clientY - stick.oy, l = Math.min(1, Math.hypot(dx, dy) / 60) / (Math.hypot(dx, dy) || 1); stick.x = dx * l; stick.y = dy * l; moveKnob(stick.x, stick.y); }
      if (t.identifier === lookId) { look((t.clientX - tlx) * 1.4, (t.clientY - tly) * 1.4); tlx = t.clientX; tly = t.clientY; }
    }
    e.preventDefault();
  }, { passive: false });
  const end = (e) => { for (const t of e.changedTouches) { if (t.identifier === stick.id) { stick.id = null; stick.x = stick.y = 0; $('#stick').style.display = 'none'; } if (t.identifier === lookId) lookId = null; } };
  cv.addEventListener('touchend', end); cv.addEventListener('touchcancel', end);
  $('#bJump').addEventListener('touchstart', (e) => { touchJump = true; touchHand = true; e.preventDefault(); }, { passive: false });
  for (const ev of ['touchend', 'touchcancel']) $('#bJump').addEventListener(ev, () => { touchHand = false; });
}
function showStick(x, y) { const s = $('#stick'); s.style.display = 'block'; s.style.left = x - 60 + 'px'; s.style.top = y - 60 + 'px'; moveKnob(0, 0); }
function moveKnob(x, y) { $('#knob').style.transform = `translate(${x * 40}px, ${y * 40}px)`; }

// ------------------------------------------------------------------ HUD: minimap and street names
const mini = $('#mini'), mg = mini.getContext('2d');
const mapImg = document.createElement('canvas'); mapImg.width = mapImg.height = S.half * 4;
{
  const g = mapImg.getContext('2d'), k = 2, o = S.half;
  const path = (rings) => { g.beginPath(); for (const r of rings) { r.forEach(([x, z], i) => (i ? g.lineTo : g.moveTo).call(g, (x + o) * k, (z + o) * k)); g.closePath(); } };
  g.fillStyle = '#9da3a8'; g.fillRect(0, 0, mapImg.width, mapImg.height);
  g.fillStyle = '#2c3035'; for (const r of S.roads) { path([r.o, ...r.h]); g.fill('evenodd'); }
  g.fillStyle = '#6f9a4f'; for (const r of [...S.grass, ...S.pitch]) { path([r.o, ...r.h]); g.fill('evenodd'); }
  g.fillStyle = '#d9d4cb'; g.strokeStyle = '#7d7a75'; g.lineWidth = 1;
  for (const b of S.buildings) if (b.b < 2) { path([b.o, ...b.h]); g.fill('evenodd'); g.stroke(); }
  g.strokeStyle = 'rgba(70,45,35,0.8)'; g.lineWidth = 9 * k; g.lineCap = 'round';
  for (const v of S.viaducts) if (!v.ab) { g.beginPath(); v.l.forEach(([x, z], i) => (i ? g.lineTo : g.moveTo).call(g, (x + o) * k, (z + o) * k)); g.stroke(); }
}
function drawMini() {
  const R = mini.width / 2, sc = (C.mode === 'aerial' ? 0.7 : 1.4) * (mini.width / 200);
  mg.save(); mg.clearRect(0, 0, mini.width, mini.height);
  mg.beginPath(); mg.arc(R, R, R - 3, 0, 7); mg.clip();
  mg.fillStyle = '#8b9196'; mg.fillRect(0, 0, mini.width, mini.height);
  mg.translate(R, R); mg.rotate(C.yaw); mg.scale(sc, sc);
  mg.drawImage(mapImg, -(P.x + S.half) * 2, -(P.z + S.half) * 2);
  mg.fillStyle = '#ffd34d'; mg.beginPath(); mg.arc((HOME.x - P.x) * 2, (HOME.z - P.z) * 2, 9 / sc, 0, 7); mg.fill();
  mg.fillStyle = '#ee5aa6'; mg.strokeStyle = '#111'; mg.lineWidth = 2 / sc; mg.beginPath(); mg.arc((CANS.x - P.x) * 2, (CANS.z - P.z) * 2, 6 / sc, 0, 7); mg.fill(); mg.stroke(); // (the spray cans)
  mg.restore();
  // north
  const n = [-Math.sin(C.yaw) * (R - 14), -Math.cos(C.yaw) * (R - 14)];
  mg.fillStyle = '#fff'; mg.font = `700 ${12 * mini.width / 200}px Oswald, sans-serif`; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillText('N', R + n[0], R + n[1]);
  // player arrow, pointing where the player faces relative to the camera
  mg.save(); mg.translate(R, R); mg.rotate(C.yaw - P.heading + Math.PI);
  mg.fillStyle = '#fff'; mg.strokeStyle = '#111'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(0, -9); mg.lineTo(7, 8); mg.lineTo(0, 4); mg.lineTo(-7, 8); mg.closePath(); mg.fill(); mg.stroke();
  mg.restore();
  mg.strokeStyle = 'rgba(0,0,0,0.65)'; mg.lineWidth = 5; mg.beginPath(); mg.arc(R, R, R - 3, 0, 7); mg.stroke();
}
let street = '', tStreet = 0;
function nearestStreet(x, z) {
  let best = 14, name = '';
  for (const s of S.streets) for (let i = 0; i < s.l.length - 1; i++) {
    const [ax, az] = s.l[i], [bx, bz] = s.l[i + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (d < best) { best = d; name = s.n; }
  }
  return name;
}
let toastT;
function toast(t) { const el = $('#street'); el.textContent = t; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 3200); }

// ------------------------------------------------------------------ loop
let last = performance.now();
const tmp = new THREE.Vector3(), camTarget = new THREE.Vector3();
function step(dt) {
  if (driving) drive(dt); else {
  // input -> desired velocity relative to the camera
  let ix = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + stick.x;
  let iz = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + stick.y;
  if (P.down > 0) { ix = 0; iz = 0; }
  const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  if (P.down > 0) {   // knocked down by a car: thrown along, then flat on your back, then up again
    const kx = P.kvx * dt, kz = P.kvz * dt;
    if (!blocked(P.x + kx, P.z + kz, P.y) && !carIn(P.x + kx, P.z + kz, P.y)) { P.x += kx; P.z += kz; } else { P.kvx *= -0.3; P.kvz *= -0.3; }
    if (P.grounded) { const f = Math.exp(-dt * 7); P.kvx *= f; P.kvz *= f; P.down -= dt; }
    P.tilt += ((P.down > 0.55 ? -1.48 : 0) - P.tilt) * Math.min(1, dt * (P.down > 0.55 ? 9 : 5));
  } else if (P.tilt) { P.tilt *= Math.max(0, 1 - dt * 8); if (Math.abs(P.tilt) < 0.01) P.tilt = 0; }
  const run = runLock !== (keys.has('ShiftLeft') || keys.has('ShiftRight')) || (touch && il > 0.92);
  const top = run ? 5.4 : 1.9;
  const s = Math.sin(C.yaw), c = Math.cos(C.yaw);
  const vx = (ix * c + iz * s) * top, vz = (-ix * s + iz * c) * top;
  const moving = il > 0.05;
  if (moving && !moved) { moved = true; $('#help').classList.add('hide'); }
  if (moving) { const want = Math.atan2(vx, vz); let d = want - P.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); P.heading += d * Math.min(1, dt * 12); }
  P.speed = THREE.MathUtils.lerp(P.speed, moving ? top * Math.min(1, il) : 0, Math.min(1, dt * 10));
  const sp = P.speed; const mx = Math.sin(P.heading) * sp * dt, mz = Math.cos(P.heading) * sp * dt;
  if (!blocked(P.x + mx, P.z + mz, P.y) && !bump(P.x + mx, P.z + mz, null)) { P.x += mx; P.z += mz; }
  else if (!blocked(P.x + mx, P.z, P.y)) P.x += mx;
  else if (!blocked(P.x, P.z + mz, P.y)) P.z += mz;
  else P.speed *= 0.5;
  // vertical
  const floor = floorAt(P.x, P.z, P.y);
  if ((keys.has('Space') || touchJump) && P.grounded && !(P.down > 0)) { P.vy = 5.4; P.grounded = false; }
  touchJump = false;
  P.vy -= 15 * dt; P.y += P.vy * dt;
  P.air = P.grounded ? 0 : (P.air || 0) + dt;
  if (P.y <= floor && P.air > 0.45 && me.ch) playOnce(me.ch, 'jump_land');
  if (P.y <= floor) { if (floor - P.y < 0.45) { P.y = THREE.MathUtils.lerp(P.y, floor, Math.min(1, dt * 18)); if (Math.abs(P.y - floor) < 0.02) P.y = floor; } else P.y = floor; P.vy = 0; P.grounded = true; }
  else if (P.y - floor > 0.05) P.grounded = false;
  { const cs = traffic && P.grounded ? traffic.surface(P.x, P.z, 0.02) : null; P.ride = cs && Math.abs(P.y - cs.y) < 0.15 ? cs.c : null; }   // riding on a car's roof?
  // animate
  me.update(P.grounded ? sp : 0, dt, !P.grounded && P.air > 0.12);
  if (!me.ual) runPose(me, P.grounded && sp > 3 ? 1 : 0, dt);
  me.root.position.set(P.x, P.y + (P.tilt ? -Math.sin(P.tilt) * 0.12 : 0), P.z);
  me.root.rotation.order = 'YXZ'; me.root.rotation.y = P.heading; me.root.rotation.x = P.tilt || 0;
  me.root.visible = C.mode !== 'first';
  }
  stepCrowd(dt);
  const ride = !driving && P.ride ? { c: P.ride, x: P.ride.x, z: P.ride.z, h: P.ride.h } : null;
  if (traffic) traffic.update(dt, P, crowdOn ? crowd : null, driving ? carCtl : null);
  if (ride) {   // you go where it goes (and turn as it turns)
    const { c } = ride, dx = P.x - ride.x, dz = P.z - ride.z, lx = dx * Math.cos(ride.h) - dz * Math.sin(ride.h), lz = dx * Math.sin(ride.h) + dz * Math.cos(ride.h);
    P.x = c.x + lx * Math.cos(c.h) + lz * Math.sin(c.h); P.z = c.z - lx * Math.sin(c.h) + lz * Math.cos(c.h); P.heading += c.h - ride.h;
    const cs = traffic.surface(P.x, P.z, 0.02); if (cs && cs.c === c) P.y = cs.y;
  }
  if (!driving) carShove();
  BRK.update(dt, P);
  if (litter) litter.update(dt, P, traffic ? traffic.cars : [], !driving);
  if (driving) followCar(dt);

  // camera
  C.dist = THREE.MathUtils.lerp(C.dist, C.want, Math.min(1, dt * 5));
  camTarget.set(P.x, P.y + (C.mode === 'first' ? (P.tilt ? 1.62 - Math.min(1.3, -P.tilt * 0.9) : 1.62) : P.tilt ? 0.6 : 1.55), P.z);
  const cp = Math.cos(C.pitch), dir = tmp.set(Math.sin(C.yaw) * cp, Math.sin(C.pitch), Math.cos(C.yaw) * cp);
  let d = C.dist;
  if (C.mode === 'third') { // pull in if a building is behind us
    for (let t = 0.6; t < d; t += 0.25) { const x = camTarget.x + dir.x * t, y = camTarget.y + dir.y * t, z = camTarget.z + dir.z * t; const top = cell(x, z); if ((top && top > y - 0.3) || y < 0.25) { d = Math.max(0.6, t - 0.3); break; } }
  }
  camera.position.copy(camTarget).addScaledVector(dir, d);
  const shk = traffic ? traffic.shake : 0; if (shk > 0) { camTarget.x += (Math.random() - 0.5) * shk; camTarget.y += (Math.random() - 0.5) * shk; camera.position.y += (Math.random() - 0.5) * shk * 0.5; }
  if (C.mode === 'first') { camera.position.copy(camTarget).addScaledVector(dir, -0.15); camera.lookAt(camTarget.x - dir.x, camTarget.y - dir.y, camTarget.z - dir.z); }
  else camera.lookAt(camTarget);

  sprayFrame(dt);
  const sk = SKY.update(dt, camera, P); POST.grade(SKY.state.grade); AUDIO.update(dt, { day: SKY.state.day, rain: SKY.state.wet, hour: sk.h });
  { // keep the shadow map centred ahead of you, snapped to whole texels so edges don't shimmer as you move
    const span = C.mode === 'aerial' ? THREE.MathUtils.clamp(C.dist * 1.4, SPAN, 230) : SPAN;
    if (sun.shadow.camera.right !== span) { Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span }); sun.shadow.camera.updateProjectionMatrix(); }
    const fx = C.mode === 'aerial' ? 0 : -Math.sin(C.yaw) * span * 0.45, fz = C.mode === 'aerial' ? 0 : -Math.cos(C.yaw) * span * 0.45, tex = (2 * span) / SH;
    const cx = Math.round((P.x + fx) / tex) * tex, cz = Math.round((P.z + fz) / tex) * tex;
    sun.target.position.set(cx, 0, cz); sun.position.set(cx, 0, cz).addScaledVector(SKY.state.dir, 350);
  }
  sky.position.copy(camera.position);

  const gem = marker.getObjectByName('gem'); gem.rotation.y += dt * 1.6; gem.position.y = 2.7 + Math.sin(performance.now() / 500) * 0.15;

  const nd = !!BACK && Math.hypot(P.x - HOME.x, P.z - HOME.z) < 3.2 && C.mode !== 'aerial';
  const cn = !driving ? nearCar() : null;   // (from the top-down view too)
  if (cn !== carNear || !!driving !== shownDriving) { carNear = cn; shownDriving = !!driving; $('#bCar').hidden = !carNear && !driving; $('#bCar').classList.toggle('drv', !!driving); $('#bCar').textContent = (driving ? 'Get out' : 'Get in') + (touch ? '' : ' (E)'); }
  if (nd !== nearDoor) { nearDoor = nd; $('#bIn').hidden = !nd || !!carNear || !!driving; }
  const nc = !driving && C.mode !== 'aerial' && Math.hypot(P.x - CANS.x, P.z - CANS.z) < 2.4;
  if (nc !== nearCans || $('#bCans').dataset.cans !== String(cans)) { nearCans = nc; $('#bCans').dataset.cans = String(cans); $('#bCans').hidden = !nc || !!carNear; $('#bCans').textContent = (cans ? 'Put the cans back' : 'Pick up the spray cans') + (touch ? '' : ' (E)'); }
  tStreet -= dt;
  if (tStreet < 0) { tStreet = 0.4; const n = nearestStreet(P.x, P.z); if (n && n !== street) { street = n; toast(n); } }
}
function frame() {
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
  step(dt); POST.render(); drawMini();
  requestAnimationFrame(frame);
}
addEventListener('resize', () => { POST.resize(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); sizeMini(); });
function sizeMini() { const s = Math.round(Math.min(210, Math.max(130, innerWidth * 0.22))) * (devicePixelRatio > 1 ? 2 : 1); mini.width = mini.height = s; }
sizeMini();

// hooks for testing and for loading your own models later
window.__game = { THREE, scene, camera, renderer, P, C, W, S, step, getIn: (c) => getIn(c), getOut: () => driving && getOut(), spray: { pickUp: () => pickUp(), set on(v) { spraying = v; }, SPRAY, CANS }, get me() { return me; }, get traffic() { return traffic; }, get litter() { return litter; }, crowd, sun, render: () => POST.render(),
  place(x, z, yaw = C.yaw, pitch = C.pitch, dist = C.want) { const f = findFree(x, z); Object.assign(P, { x: f.x, z: f.z, y: floorAt(f.x, f.z, 0), heading: yaw + Math.PI }); Object.assign(C, { yaw, pitch, want: dist, dist, mode: dist > 30 ? 'aerial' : dist < 0.5 ? 'first' : 'third' }); } };

$('#loading').remove();
if (touch || innerWidth < 600) $('#help').classList.add('hide');
goHome(true);
syncButtons();
toast('Shoreditch, EC2A 3EY');
requestAnimationFrame(frame);
