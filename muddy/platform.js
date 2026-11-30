/*
  Muddy on the Loose!: the platform engine.
  A level is a grid of 16 px tiles (any width, any height: tall ones scroll upwards) plus things that move.
  Tiles:  #  floor        =  block          -  one-way ledge   ^  bounce        ~  water
          J  treat jar (headbutt from below)   u  an empty jar  j  a hidden jar (invisible until you headbutt it)
          X  cardboard box (headbutt to break) G  glass          H  ladder        > <  conveyor belt    w  wet floor
  Secret ways in: B.warp(x, y, to, kind) puts a little doorway (an open window, a dog flap, an air vent, a hatch) where
  Muddy can stand at row y; walk into it and he's off to the bonus round `to`, and back to the same spot after. With
  { hidden: true } it's not there until the jar or box marked 'warp' (B.jar(x, y, 'warp'), B.secretBox(x, y)) is headbutted.
*/
import { W, H, TS, HUD, FOOD, COMMON, SHOUTS, SKINS, HAIRS, seeded, DOG } from './gfx.js';

const SOLID = new Set(['#', '=', '^', 'J', 'u', 'X', 'G', '>', '<', 'w']);
const CHAIN = [100, 200, 400, 800, 1000, 2000, 4000, 8000];
const WARP_SAY = { window: 'THROUGH THE WINDOW!', flap: 'THROUGH THE DOG FLAP!', vent: 'INTO THE VENT!', hatch: 'THROUGH THE HATCH!' };
const REVEAL_SAY = { window: 'A WINDOW OPENED!', flap: 'A DOG FLAP!', vent: 'AN OPEN VENT!', hatch: 'A SECRET HATCH!' };

/* ---------- the level builder: tile units throughout; a "y" for something standing is the row it stands on ---------- */
export function builder(w, h = 14){
  const g = Array.from({ length: h }, () => Array(w).fill(' ')), ents = [], deco = [], jars = {};
  const F = h - 2;
  const set = (x, y, ch) => { if(x >= 0 && x < w && y >= 0 && y < h) g[y][x] = ch; };
  const at = (x, y, o) => ({ x: x * TS + 8, y: y * TS, ...o });
  const B = {
    w, h, g, ents, deco, jars, F, set,
    ground(x0, x1, y = F){ for(let x = x0; x <= x1; x++) for(let yy = y; yy < h; yy++) set(x, yy, '#'); return B; },
    floor(x0, x1, y, ch = '#'){ for(let x = x0; x <= x1; x++) set(x, y, ch); return B; },
    gap(x0, x1, y = F){ for(let x = x0; x <= x1; x++) for(let yy = y; yy < h; yy++) set(x, yy, ' '); return B; },
    block(x, y, ww = 1, hh = 1, ch = '='){ for(let i = 0; i < ww; i++) for(let j = 0; j < hh; j++) set(x + i, y + j, ch); return B; },
    glass(x, y, ww = 1, hh = 1){ return B.block(x, y, ww, hh, 'G'); },
    box(x, y, ww = 1, hh = 1){ return B.block(x, y, ww, hh, 'X'); },
    ledge(x, y, ww){ for(let i = 0; i < ww; i++) set(x + i, y, '-'); return B; },
    bounce(x, y = F - 1){ set(x, y, '^'); return B; },
    water(x0, x1, top = F - 2){ for(let x = x0; x <= x1; x++){ for(let y = top; y < h - 1; y++) set(x, y, '~'); set(x, h - 1, '#'); } for(let y = top; y < h; y++){ set(x0 - 1, y, '='); set(x1 + 1, y, '='); } return B; },
    jar(x, y, what = 'food'){ set(x, y, 'J'); jars[x + ',' + y] = what; return B; },
    hidden(x, y, what = 'life'){ set(x, y, 'j'); jars[x + ',' + y] = what; return B; },
    ladder(x, y0, y1){ for(let y = y0; y <= y1; y++) set(x, y, 'H'); return B; },
    belt(x, y, ww, dir = 1){ for(let i = 0; i < ww; i++) set(x + i, y, dir > 0 ? '>' : '<'); return B; },
    wet(x0, x1, y = F){ for(let x = x0; x <= x1; x++) set(x, y, 'w'); return B; },
    food(x, y, n = 1, kind = null, step = 1){ for(let i = 0; i < n; i++) ents.push({ t: 'food', x: (x + i * step) * TS + 8, y: y * TS + 8, kind }); return B; },
    arc(x, y, n = 5, kind = null){ for(let i = 0; i < n; i++) ents.push({ t: 'food', x: (x + i) * TS + 8, y: (y - Math.round(Math.sin(i / Math.max(1, n - 1) * Math.PI) * 2)) * TS + 8, kind }); return B; },
    big(x, y, kind = 'chicken'){ ents.push({ t: 'food', x: x * TS + 8, y: y * TS + 8, kind }); return B; },
    gold(x, y){ ents.push({ t: 'food', x: x * TS + 8, y: y * TS + 8, kind: 'goldbone' }); return B; },
    guard(x, y = F, o = {}){ ents.push(at(x, y, { t: 'guard', ...o })); return B; },
    chaser(x, y = F, o = {}){ return B.guard(x, y, { chase: true, ...o }); },
    roomba(x, y = F, o = {}){ ents.push(at(x, y, { t: 'roomba', ...o })); return B; },
    thrower(x, y = F, item = 'lead', o = {}){ ents.push(at(x, y, { t: 'thrower', item, ...o })); return B; },
    popup(x, y = F, o = {}){ ents.push(at(x, y, { t: 'popup', ...o })); return B; },
    pigeon(x, y, range = 6, o = {}){ ents.push({ t: 'pigeon', x: x * TS + 8, y: y * TS + 8, x0: x * TS, x1: (x + range) * TS, ...o }); return B; },
    critter(x, y = F, kind = 'squirrel', o = {}){ ents.push(at(x, y, { t: 'critter', kind, ...o })); return B; },
    dropper(x, y, item = 'book', o = {}){ ents.push({ t: 'dropper', x: x * TS + 8, y: y * TS + 14, item, ...o }); return B; },
    trap(x, y = F, kind = 'poison'){ ents.push(at(x, y, { t: 'trap', kind })); return B; },
    barrels(x, y = F, o = {}){ ents.push(at(x, y, { t: 'barrels', dir: -1, every: 3, kind: 'barrel', ...o })); return B; },
    cars(x0, x1, y = F, o = {}){ ents.push({ t: 'cars', x0: x0 * TS, x1: x1 * TS, y: y * TS, dir: 1, speed: 70, every: 3.2, kinds: ['car', 'cab', 'car', 'bus'], ...o }); return B; },
    plat(x, y, ww, o = {}){ ents.push({ t: 'plat', x: x * TS, y: y * TS, w: ww * TS, dx: 0, dy: 0, period: 4, phase: 0, kind: 'desk', ...o }); return B; },
    wheel(cx, cy, r, n, o = {}){ for(let i = 0; i < n; i++) ents.push({ t: 'plat', x: cx * TS, y: cy * TS, w: (o.w || 3) * TS, r: r * TS, period: o.period || 16, phase: i / n * Math.PI * 2, kind: o.kind || 'pod', circle: true }); return B; },
    door(x, y = F - 1, hh = 3, o = {}){ ents.push({ t: 'door', tx: x, ty: y, hh, open: 1.6, closed: 1.6, phase: 0, kind: 'glass', ...o }); return B; },
    vent(x, y = F, hh = 3, o = {}){ ents.push(at(x, y, { t: 'vent', hh, period: 3.4, phase: 0, kind: 'kettle', ...o })); return B; },
    swing(x, y, len, o = {}){ ents.push({ t: 'swing', px: x * TS + 8, py: y * TS, len: len * TS, amp: 1, period: 3, phase: 0, kind: 'pendulum', ...o }); return B; },
    commuters(x0, x1, y = F, n = 3, o = {}){ for(let i = 0; i < n; i++) ents.push(at(x0 + Math.round((x1 - x0) * i / n), y, { t: 'commuter', x0: x0 * TS, x1: x1 * TS, ...o })); return B; },
    train(x0, x1, y = F, o = {}){ ents.push({ t: 'train', x: x0 * TS, x0: x0 * TS, x1: x1 * TS, y: y * TS, period: 8, phase: 0, len: 260, speed: 420, ...o }); return B; },
    inspector(x, y = F, o = {}){ ents.push(at(x, y, { t: 'inspector', ...o })); return B; },
    hazard(x, y = F, range = 8, speed = 90, kind = 'camera'){ ents.push({ t: 'hazard', x: x * TS, y: y * TS, x0: x * TS, x1: (x + range) * TS, speed, kind }); return B; },
    flash(x, y = F){ ents.push(at(x, y, { t: 'photog' })); return B; },
    check(x, y = F){ ents.push(at(x, y, { t: 'check' })); return B; },
    warp(x, y, to, kind = 'window', o = {}){ ents.push({ t: 'warp', x: x * TS + 8, y: y * TS, to, kind, ...o }); return B; },
    secretBox(x, y){ set(x, y, 'X'); jars[x + ',' + y] = 'warp'; return B; },
    exit(x, y = F, o = {}){ ents.push({ t: 'exit', x: x * TS, y: y * TS, ...o }); return B; },
    decor(x, y, kind, data){ deco.push({ x: x * TS, y: y * TS, kind, data }); return B; },
  };
  return B;
}

/* ---------- running a level ----------
   env (from the game shell): G (drawing kit), c (canvas), sfx(kind), keys, demo, lap, power (null | 'ball'),
   addScore(n), eat(kind), life(), say(text), died(why), clear({ height, time, gold }) */
export function platform(env, def){
  const { G, c } = env, { R, px } = G, keys = env.keys;
  const sfx = k => { if(!env.demo) env.sfx(k); };
  const rnd = seeded(7 + (def.seed || 1) * 13 + env.lap * 101);
  const L = builder(def.w, def.h || 14); L.rnd = rnd; L.lap = env.lap; def.build(L);
  const g = L.g, cols = L.w, rows = L.h, VIEW = H - HUD;
  const dyn = new Uint8Array(cols * rows);
  const lapK = 1 + env.lap * .25;
  let warping = null, t = 0, camX = 0, camY = Math.max(0, rows * TS - VIEW), timeLeft = (def.time || 200), done = false, noise = 0, bellT = def.bell ? def.bell : 0, shake = 0, goldGot = false, clearT = 0;
  const ents = [], plats = [], shots = [], balls = [], parts = [], pops = [];
  const shirts = def.shirts || ['#3d6fd8', '#c8342b', '#2f8f5a', '#7a4ab0'];
  const pick = a => a[Math.floor(rnd() * a.length)];
  const person = o => Object.assign(o, { dir: o.dir || (rnd() < .5 ? -1 : 1), walk: 0, stun: 0, startle: 0, vy: 0, shirt: o.shirt || pick(shirts), skin: pick(SKINS), hair: pick(HAIRS), bun: rnd() < .3, shout: o.shout || pick(def.shouts || SHOUTS) });

  for(const e0 of L.ents){
    const e = { ...e0 };
    switch(e.t){
      case 'food': e.kind = e.kind || pick(def.common || COMMON); e.bob = rnd() * 6; break;
      case 'guard': person(e); e.speed = (e.speed || (e.chase ? 34 : 26)) * lapK; e.kind = e.kind || def.guardKind || 'walker'; break;
      case 'thrower': person(e); e.kind = 'thrower'; e.next = 1 + rnd() * 2; e.throwing = 0; break;
      case 'popup': person(e); e.kind = e.kind || def.popKind || 'walker'; e.phase = rnd() * 4; e.rise = 0; e.hold = 0; break;
      case 'commuter': person(e); e.kind = 'commuter'; e.speed = (e.speed || 55) * lapK; break;
      case 'inspector': person(e); e.kind = 'inspector'; e.speed = (e.speed || 46) * lapK; break;
      case 'roomba': e.dir = -1; e.mode = 'go'; e.vy = 0; e.timer = 0; e.chain = 0; break;
      case 'critter': e.dir = rnd() < .5 ? -1 : 1; e.vy = 0; e.hop = rnd() * 2; e.speed = (e.kind === 'squirrel' || e.kind === 'rat' ? 70 : e.kind === 'swan' ? 30 : e.kind === 'duck' ? 26 : 50) * lapK; break;
      case 'pigeon': e.dir = 1; e.y0 = e.y; e.ph = rnd() * 6; break;
      case 'dropper': e.y0 = e.y; e.mode = 'wait'; e.vy = 0; e.timer = 0; break;
      case 'barrels': e.next = rnd() * e.every; break;
      case 'cars': // fill the road from the start, as if the traffic had been going for a while
        e.next = e.every * (.4 + rnd() * .6);
        for(let p = e.x0 + 40; p < e.x1 - 80; p += e.speed * e.every * lapK) spawnCar(e, e.dir > 0 ? p : e.x1 - (p - e.x0));
        break;
      case 'plat': e.bx = e.x; e.by = e.y; e.px = e.x; e.py = e.y; plats.push(e); continue;
      case 'door': e.amt = 1; break;
      case 'hazard': e.dir = 1; e.speed *= lapK; break;
      case 'photog': e.next = 1 + rnd() * 2; break;
      case 'check': e.on = false; break;
    }
    ents.push(e);
  }
  const dog = { x: (def.start ? def.start[0] : 2) * TS + 8, y: (def.start ? def.start[1] : L.F) * TS, vx: 0, vy: 0, dir: 1, ground: true, run: 0, coyote: 0, buf: 0, bark: 0, barkCool: 0, zoom: 0, swim: false, safe: 1, dazed: 0, chain: 0, climb: false, on: null, prevY: 0, slip: false };
  dog.spawnX = dog.x; dog.spawnY = dog.y;
  if(def.h > 14) camY = Math.max(0, Math.min(rows * TS - VIEW, dog.y - 150));

  /* ----- tiles ----- */
  const tileAt = (tx, ty) => (tx < 0 || tx >= cols) ? '=' : ty < 0 ? (def.h > 14 ? ' ' : '=') : ty >= rows ? ' ' : g[ty][tx];
  const solidT = (tx, ty) => SOLID.has(tileAt(tx, ty)) || (tx >= 0 && tx < cols && ty >= 0 && ty < rows && dyn[ty * cols + tx] === 1);
  const oneway = (tx, ty) => { const ch = tileAt(tx, ty); return ch === '-' || (ch === 'H' && tileAt(tx, ty - 1) !== 'H'); };
  const W_DOG = 18, H_DOG = 14;
  const say = s => env.say(s);
  const pop = (x, y, s) => pops.push({ x, y, s: String(s), life: .9 });
  const addParts = (x, y, col, n = 6, sp = 120) => { for(let i = 0; i < n; i++) parts.push({ x, y, vx: (Math.random() - .5) * sp, vy: -Math.random() * sp - 20, col, life: .6 }); };
  const score = (n, x, y) => { env.addScore(n); if(x !== undefined) pop(x, y, n); };

  function spawnCar(sp, x){
    const kind = sp.kinds[Math.floor(rnd() * sp.kinds.length)];
    const w = kind === 'bus' ? 104 : kind === 'van' ? 60 : kind === 'cab' ? 46 : 50, h = kind === 'bus' ? 46 : kind === 'van' ? 30 : 22;
    plats.push({ car: true, kind, w, h, x: x === undefined ? (sp.dir > 0 ? sp.x0 - w : sp.x1) : x, y: sp.y - h, px: 0, py: 0, vx: sp.dir * sp.speed * lapK * (kind === 'bus' ? .8 : kind === 'cab' ? 1.15 : 1), sp, col: pick(['#c8342b', '#3d6fd8', '#e8e2d0', '#2f8f5a', '#ffd23f', '#555']) });
  }

  /* ----- input ----- */
  function ladderNear(){ const tx = Math.floor(dog.x / TS); return tileAt(tx, Math.floor((dog.y - 7) / TS)) === 'H' || tileAt(tx, Math.floor((dog.y + 2) / TS)) === 'H'; }
  function input(kind, down){
    if(done) return;
    if(kind === 'up'){ keys.up = down; if(down && !ladderNear()) dog.buf = .12; return; }
    if(!down) return;
    if(kind === 'jump') dog.buf = .12;
    if(kind === 'bark') bark();
  }
  function bark(){
    if(dog.barkCool > 0) return; dog.bark = .45; dog.barkCool = env.power === 'ball' ? .45 : 1.1; sfx('bark'); noise = 4;
    if(env.power === 'ball' && balls.length < 2){ balls.push({ x: dog.x + dog.dir * 14, y: dog.y - 12, vx: dog.dir * 190 + dog.vx * .3, vy: -40, life: 1.6 }); }
    for(const e of ents){
      const near = Math.abs(e.x - dog.x) < 90 && Math.abs(e.y - dog.y) < 50;
      if(!near) continue;
      if((e.t === 'guard' || e.t === 'thrower') && !e.stun){ e.startle = 1.4; e.dir = e.x < dog.x ? -1 : 1; }
      if(e.t === 'pigeon' && !e.gone){ e.gone = true; e.vy = -120; score(50, e.x, e.y - 10); }
      if(e.t === 'critter' && e.kind !== 'swan'){ e.dir = e.x < dog.x ? -1 : 1; e.flee = 2; }
      if(e.t === 'inspector') e.startle = 1;
    }
  }

  /* ----- getting hurt ----- */
  function hurt(why){
    if(dog.safe > 0 || done || dog.zoom > 0) return;
    if(env.power){ env.power = null; dog.safe = 2; sfx('crash'); say('BALL DROPPED!'); return; }
    die(why);
  }
  let dead = false;
  function die(why){ if(dead || done) return; dead = true; sfx('crash'); env.died(why); }
  function respawn(){
    dead = false; Object.assign(dog, { x: dog.spawnX, y: dog.spawnY, vx: 0, vy: 0, safe: 2, zoom: 0, dazed: 0, climb: false, on: null, chain: 0 });
    shots.length = 0; balls.length = 0; if(timeLeft <= 0) timeLeft = 100;
  }
  function knock(from, why){
    if(dog.safe > 0 || dog.zoom > 0) return;
    dog.vx = (dog.x < from ? -1 : 1) * 210; dog.vy = -170; dog.ground = false; dog.dazed = .35; dog.safe = .6; dog.climb = false; sfx('stomp'); if(why) say(why);
  }
  function stompPts(x, y){
    const i = dog.chain++;
    if(i >= CHAIN.length){ env.life(); pop(x, y, '1UP'); sfx('clear'); } else score(CHAIN[i], x, y);
  }
  function stompBounce(){ dog.vy = (keys.jump || keys.up) ? -360 : -240; dog.ground = false; sfx('stomp'); }

  /* ----- moving Muddy ----- */
  function physics(dt){
    const d = dog; d.prevY = d.y;
    const fast = d.zoom > 0 ? 1.45 : 1;
    const inWater = tileAt(Math.floor(d.x / TS), Math.floor((d.y - 6) / TS)) === '~';
    d.swim = inWater;
    if(env.demo) demoAI();
    const want = d.dazed > 0 ? 0 : (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    // ladders
    if(!d.climb && (keys.up || keys.down) && ladderNear() && !(keys.down && d.ground && tileAt(Math.floor(d.x / TS), Math.floor((d.y + 2) / TS)) !== 'H')){
      d.climb = true; d.x = Math.floor(d.x / TS) * TS + 8; d.vx = 0; d.vy = 0;
    }
    if(d.climb){
      d.buf = Math.max(0, d.buf - dt);
      if(d.buf > 0 && !keys.up){ d.climb = false; d.vy = -260; d.buf = 0; sfx('jump'); }
      else {
        d.vy = ((keys.down ? 1 : 0) - (keys.up ? 1 : 0)) * 80; d.vx = want * 40; if(want) d.dir = want;
        d.x += d.vx * dt; collideX();
        const prev = d.y; d.y += d.vy * dt;
        if(d.vy < 0){ const ty = Math.floor((d.y - H_DOG) / TS), tx = Math.floor(d.x / TS); if(solidT(tx, ty)){ d.y = (ty + 1) * TS + H_DOG; } }
        if(d.vy > 0){ const ty = Math.floor(d.y / TS), tx = Math.floor(d.x / TS); if(solidT(tx, ty)){ d.y = ty * TS; d.climb = false; d.ground = true; } }
        const tx = Math.floor(d.x / TS), mid = tileAt(tx, Math.floor((d.y - 7) / TS)), below = tileAt(tx, Math.floor((d.y + 1) / TS));
        if(mid !== 'H' && below !== 'H'){ d.climb = false; }
        if(mid !== 'H' && below === 'H' && d.vy <= 0){ d.y = Math.floor((d.y + 1) / TS) * TS; d.climb = false; d.ground = true; d.vy = 0; }
        if(d.vy) d.run += dt * 6;
        void prev; return;
      }
    }
    const tileBelow = tileAt(Math.floor(d.x / TS), Math.floor((d.y + 1) / TS));
    d.slip = d.ground && tileBelow === 'w';
    const maxV = (inWater ? 70 : 150) * fast;
    if(d.dazed > 0) d.dazed -= dt;
    if(want && !(d.kick > 0)){ d.vx += want * (d.slip ? 320 : d.ground ? 900 : 620) * dt; d.dir = want; }
    if(!want){ const fr = (d.slip ? 90 : d.ground ? 1100 : 200) * dt; d.vx = Math.abs(d.vx) < fr ? 0 : d.vx - Math.sign(d.vx) * fr; }
    d.vx = Math.max(-maxV, Math.min(maxV, d.vx));
    if(d.ground && (tileBelow === '>' || tileBelow === '<')) d.x += (tileBelow === '>' ? 55 : -55) * dt;
    if(def.sway && d.ground) d.vx += Math.sin(t * 1.25) * def.sway * dt;
    // jumping: hold for higher, with a little grace off edges
    d.coyote = d.ground ? .09 : Math.max(0, d.coyote - dt); d.buf = Math.max(0, d.buf - dt);
    if(d.buf > 0 && (d.coyote > 0 || inWater) && d.dazed <= 0){ d.vy = inWater ? -190 : -335; d.buf = 0; d.coyote = 0; d.ground = false; d.on = null; sfx(inWater ? 'splash' : 'jump'); }
    // wall jumps (where a level allows them): kick off a wall you're pressed against to go higher
    d.wallT = Math.max(0, (d.wallT || 0) - dt);
    if(def.walljump && d.buf > 0 && !d.ground && d.wallT > 0 && d.dazed <= 0){ d.vy = -330; d.vx = -d.wallDir * 190; d.dir = -d.wallDir; d.buf = 0; d.wallT = 0; d.kick = .18; sfx('jump'); addParts(d.x + d.wallDir * 9, d.y - 6, '#fff', 4, 60); }
    if(d.kick > 0){ d.kick -= dt; }
    const hold = keys.jump || keys.up || env.demo;
    const grav = inWater ? 260 : (d.vy < 0 && hold ? 620 : 1100);
    d.vy = Math.min(inWater ? 90 : (def.walljump && d.wallT > .05 && want === d.wallDir ? 70 : 420), d.vy + grav * dt); // sliding down a wall
    if(inWater && d.vy > 0) d.vy *= Math.pow(.2, dt);
    d.x += d.vx * dt; collideX();
    const prevBottom = d.y; d.y += d.vy * dt; collideY(prevBottom);
    if(d.y > rows * TS + 40) die('fell');
    if(d.ground){ d.run += Math.abs(d.vx) * dt * .12; if(!d.justStomped) d.chain = 0; }
    d.justStomped = false;
  }
  function collideX(){
    const d = dog, top = Math.floor((d.y - H_DOG) / TS), bot = Math.floor((d.y - 1) / TS);
    const pr = keys.right, pl = keys.left;
    if(d.vx > 0 || def.sway || (def.walljump && pr)){ const tx = Math.floor((d.x + W_DOG / 2 + (pr ? 1 : 0)) / TS); for(let ty = top; ty <= bot; ty++) if(solidT(tx, ty)){ if(d.x + W_DOG / 2 > tx * TS) d.x = tx * TS - W_DOG / 2 - .01; if(d.vx > 0) d.vx = 0; if(!d.ground){ d.wallT = .12; d.wallDir = 1; } } }
    if(d.vx < 0 || def.sway || (def.walljump && pl)){ const tx = Math.floor((d.x - W_DOG / 2 - (pl ? 1 : 0)) / TS); for(let ty = top; ty <= bot; ty++) if(solidT(tx, ty)){ if(d.x - W_DOG / 2 < (tx + 1) * TS) d.x = (tx + 1) * TS + W_DOG / 2 + .01; if(d.vx < 0) d.vx = 0; if(!d.ground){ d.wallT = .12; d.wallDir = -1; } } }
    d.x = Math.max(W_DOG / 2, Math.min(cols * TS - W_DOG / 2, d.x));
  }
  function collideY(prevBottom){
    const d = dog, l = Math.floor((d.x - W_DOG / 2 + 1) / TS), r = Math.floor((d.x + W_DOG / 2 - 1) / TS);
    d.ground = false; d.on = null;
    if(d.vy >= 0){
      const ty = Math.floor(d.y / TS);
      for(let tx = l; tx <= r; tx++){
        if(solidT(tx, ty) || (oneway(tx, ty) && prevBottom <= ty * TS + .5 && !keys.down)){
          d.y = ty * TS; d.vy = 0; d.ground = true;
          if(tileAt(tx, ty) === '^'){ d.vy = -520; d.ground = false; sfx('boing'); }
          break;
        }
      }
      if(!d.ground) for(const p of plats){
        if(d.x + 7 > p.x && d.x - 7 < p.x + p.w && prevBottom <= Math.max(p.y, p.py) + 3 && d.y >= p.y){ d.y = p.y; d.vy = 0; d.ground = true; d.on = p; break; }
      }
    }else{
      const ty = Math.floor((d.y - H_DOG) / TS);
      for(let tx = Math.floor(d.x / TS), n = 0; n < 1; n++){
        const ch = tileAt(tx, ty);
        if(solidT(tx, ty) || ch === 'j'){ d.y = (ty + 1) * TS + H_DOG; d.vy = 0; bump(tx, ty); break; }
      }
      if(d.vy < 0) for(let tx = l; tx <= r; tx++) if(solidT(tx, ty)){ d.y = (ty + 1) * TS + H_DOG; d.vy = 0; break; }
    }
  }
  // headbutting something from below
  function bump(tx, ty){
    const ch = tileAt(tx, ty), key = tx + ',' + ty;
    if(ch === 'J' || ch === 'j'){
      g[ty][tx] = 'u'; const what = L.jars[key] || 'food'; sfx('point');
      const x = tx * TS + 8, y = ty * TS;
      if(what === 'warp'){ reveal(); return; }
      if(what === 'ball') ents.push({ t: 'pow', kind: env.power ? 'roast' : 'ball', x, y: y, rise: 16, vx: 0, vy: 0, dir: 1 });
      else if(what === 'life') ents.push({ t: 'pow', kind: 'sock', x, y, rise: 16, vx: 0, vy: 0, dir: 1 });
      else if(what === 'roast') ents.push({ t: 'pow', kind: 'roast', x, y, rise: 16, vx: 0, vy: 0, dir: 1 });
      else if(what === 'multi'){ g[ty][tx] = 'J'; L.jars[key] = (L.jarN = (L.jarN || 0) + 1) > 6 ? 'food' : 'multi'; jarFood(x, y, 'kale'); }
      else jarFood(x, y, FOOD[what] ? what : pick(def.common || COMMON));
    }
    if(ch === 'X' && L.jars[key] === 'warp'){ g[ty][tx] = ' '; addParts(tx * TS + 8, ty * TS + 8, '#b8864a', 10, 160); sfx('stomp'); reveal(); return; }
    if(ch === 'X'){ g[ty][tx] = ' '; addParts(tx * TS + 8, ty * TS + 8, '#b8864a', 10, 160); score(20); sfx('stomp'); const k = L.jars[key]; if(k) ents.push({ t: 'food', x: tx * TS + 8, y: ty * TS + 8, kind: k, bob: 0 }); }
    // anything standing on top gets bounced off
    for(const e of ents) if((e.t === 'guard' || e.t === 'roomba' || e.t === 'critter') && Math.abs(e.x - (tx * TS + 8)) < 14 && Math.abs(e.y - ty * TS) < 3){ if(e.t === 'guard'){ e.stun = 3.5; } else e.dead = true; score(100, e.x, e.y - 20); addParts(e.x, e.y - 8, '#ffd23f'); }
  }
  function jarFood(x, y, kind){ parts.push({ food: kind, x, y: y - 6, vx: 0, vy: -220, life: .5 }); env.eat(kind); score(FOOD[kind].pts || 10); }

  /* ----- the attract-mode autopilot: runs right, hops over trouble (badly) ----- */
  function demoAI(){
    const d = dog, ahead = Math.floor((d.x + 14) / TS), foot = Math.floor(d.y / TS);
    const wall = solidT(ahead, foot - 1), pit = !solidT(ahead + 1, foot) && !oneway(ahead + 1, foot) && tileAt(ahead + 1, foot) !== '~';
    const near = ents.find(e => (e.t === 'guard' || e.t === 'roomba' || e.t === 'trap' || e.t === 'critter' || e.t === 'commuter') && !e.stun && !e.dead && e.x > d.x && e.x - d.x < 46 && Math.abs(e.y - d.y) < 20);
    keys.right = true; keys.left = false;
    if((wall || pit || near) && d.ground) d.buf = .1;
    if(near && near.x - d.x < 30 && Math.random() < .02) bark();
  }

  /* ----- simple walking for everyone else ----- */
  function walk(e, sp, dt, edges = true){
    e.vy = Math.min(420, (e.vy || 0) + 1100 * dt);
    let ny = e.y + e.vy * dt; const tx = Math.floor(e.x / TS), ty = Math.floor(ny / TS);
    if(e.vy >= 0 && (solidT(tx, ty) || (oneway(tx, ty) && e.y <= ty * TS + .5))){ ny = ty * TS; e.vy = 0; e.ground = true; } else e.ground = false;
    e.y = ny;
    if(sp){
      const ahead = Math.floor((e.x + e.dir * 8) / TS), feet = Math.floor(e.y / TS);
      const blocked = solidT(ahead, feet - 1), edge = edges && e.ground && !(solidT(ahead, feet) || oneway(ahead, feet) || tileAt(ahead, feet) === '~');
      if(blocked || edge || e.x + e.dir * 8 < 0 || e.x + e.dir * 8 > cols * TS) e.dir *= -1; else e.x += e.dir * sp * dt;
    }
    if(e.y > rows * TS + 60) e.dead = true;
  }
  const contact = (e, w, h) => Math.abs(dog.x - e.x) < (w + 16) / 2 && dog.y > e.y - h && dog.y - 13 < e.y;
  const fromAbove = (e, h) => dog.vy > 20 && dog.prevY <= e.y - h + 8;
  const onScreen = (e, m = 60) => e.x > camX - m && e.x < camX + W + m;

  /* ----- everyone else ----- */
  function updateEnts(dt){
    const d = dog;
    noise = Math.max(0, noise - dt);
    if(def.bell){ bellT -= dt; if(bellT <= 0){ bellT = def.bell; shake = .6; sfx('boing'); say('BONG!'); for(const e of ents) if(e.t === 'guard' || e.t === 'thrower' || e.t === 'inspector' || e.t === 'critter') e.startle = 2; } }
    for(const e of ents){
      if(e.dead) continue;
      switch(e.t){
        case 'food':
          if(Math.abs(e.x - d.x) < 13 && Math.abs(e.y - (d.y - 8)) < 13){
            e.dead = true; const pts = FOOD[e.kind] ? FOOD[e.kind].pts : 10; score(pts, pts >= 50 ? e.x : undefined, e.y - 8); env.eat(e.kind);
            addParts(e.x, e.y, e.kind === 'kale' || e.kind === 'broccoli' ? '#6fd06a' : '#e8a65c', 5);
            if(e.kind === 'roast'){ d.zoom = 6; sfx('zoom'); say('ZOOMIES!'); }
            else if(e.kind === 'goldbone'){ goldGot = true; sfx('clear'); say('GOLDEN BONE!'); }
            else sfx('point');
          }
          break;
        case 'pow': {
          if(e.rise > 0){ e.y -= 32 * dt; e.rise -= 32 * dt; break; }
          if(e.kind !== 'roast'){ walk(e, 60, dt, false); }
          if(contact(e, 10, 12)){
            e.dead = true; sfx('zoom');
            if(e.kind === 'ball'){ env.power = 'ball'; score(1000, e.x, e.y - 10); say('TENNIS BALL! X TO THROW'); }
            if(e.kind === 'sock'){ env.life(); pop(e.x, e.y - 10, '1UP'); say('A SOCK! 1UP'); }
            if(e.kind === 'roast'){ d.zoom = 6; score(500, e.x, e.y - 10); say('ZOOMIES!'); }
          }
          break; }
        case 'guard': {
          if(!onScreen(e, 200)) break;
          if(e.stun > 0){ e.stun -= dt; break; }
          if(e.startle > 0){ e.startle -= dt; break; }
          const dx = d.x - e.x, near = Math.abs(dx) < 120 && Math.abs(d.y - e.y) < 40;
          e.chasing = (e.chase || (e.hears && noise > 0)) && near;
          if(e.chasing) e.dir = dx > 0 ? 1 : -1;
          if(e.drunk && rnd() < dt * .7) e.dir *= -1;
          walk(e, e.speed * (e.chasing ? 2.1 : 1) * (e.drunk ? .6 + Math.abs(Math.sin(t * 2 + e.x)) : 1), dt);
          e.walk += dt * (e.chasing ? 2 : 1);
          if(contact(e, 12, 30)){
            if(fromAbove(e, 30)){ e.stun = 3.5; stompBounce(); d.justStomped = true; stompPts(e.x, e.y - 34); addParts(e.x, e.y - 30, '#ffd23f'); }
            else if(d.zoom > 0){ e.stun = 2.5; sfx('stomp'); stompPts(e.x, e.y - 34); }
            else hurt(e.kind === 'bouncer' ? 'bouncer' : 'guard');
          }
          break; }
        case 'thrower': {
          if(!onScreen(e, 100)) break;
          if(e.stun > 0){ e.stun -= dt; break; }
          if(e.startle > 0){ e.startle -= dt; break; }
          walk(e, 0, dt); e.dir = d.x < e.x ? -1 : 1; e.throwing = Math.max(0, e.throwing - dt);
          e.next -= dt;
          if(e.next <= 0 && Math.abs(d.x - e.x) < 200){
            e.next = (2.4 + rnd()) / lapK; e.throwing = .3;
            const tt = .85, dx = d.x - e.x, item = e.item;
            if(item === 'dart') shots.push({ x: e.x, y: e.y - 20, vx: Math.sign(dx) * 150, vy: 0, g: 0, kind: item, life: 2.5 });
            else shots.push({ x: e.x, y: e.y - 22, vx: Math.max(-170, Math.min(170, dx / tt)), vy: -260, g: 560, kind: item, life: 3 });
            sfx('jump');
          }
          if(contact(e, 12, 30)){
            if(fromAbove(e, 30)){ e.stun = 4; stompBounce(); d.justStomped = true; stompPts(e.x, e.y - 34); }
            else if(d.zoom > 0){ e.stun = 3; stompPts(e.x, e.y - 34); }
            else hurt('guard');
          }
          break; }
        case 'popup': {
          if(!onScreen(e, 40)) break;
          if(e.stun > 0){ e.stun -= dt; e.rise = Math.max(0, e.rise - dt * 4); break; }
          e.phase += dt; const cyc = 4.2, p = e.phase % cyc;
          let want = p > 2 && p < 3.8 ? 1 : 0;
          if(want && e.rise === 0 && Math.abs(d.x - e.x) < 22) { want = 0; e.phase -= dt; } // won't pop up right next to him
          e.rise += (want - e.rise) * Math.min(1, dt * 7); if(e.rise < .02) e.rise = 0;
          e.dir = d.x < e.x ? -1 : 1;
          if(e.rise > .5 && contact(e, 12, 30 * e.rise) && !(e.kind === 'cat' && fromAbove(e, 30 * e.rise))) hurt(e.kind === 'cat' ? 'cat' : 'guard');
          break; }
        case 'roomba': {
          if(!onScreen(e, e.mode === 'kick' ? 400 : 160)) break;
          const sp = e.mode === 'go' ? 30 * lapK : e.mode === 'kick' ? 230 : 0;
          if(e.mode === 'shell'){ e.timer -= dt; if(e.timer <= 0) e.mode = 'go'; }
          if(e.mode === 'kick'){ // the bowling robot hoover: wipes out anyone in the way
            const ahead = Math.floor((e.x + e.dir * 10) / TS), feet = Math.floor(e.y / TS);
            if(solidT(ahead, feet - 1)){ e.dir *= -1; sfx('stomp'); }
            e.x += e.dir * sp * dt; walk(e, 0, dt, false);
            for(const o of ents) if(o !== e && !o.dead && Math.abs(o.x - e.x) < 14 && Math.abs(o.y - e.y) < 20){
              if(o.t === 'guard' || o.t === 'thrower' || o.t === 'commuter'){ if(!o.stun){ o.stun = 4; const i = e.chain++; score(CHAIN[Math.min(i, 7)], o.x, o.y - 34); sfx('stomp'); } }
              else if(o.t === 'roomba' || o.t === 'critter' || o.t === 'barrel' || o.t === 'trap'){ o.dead = true; const i = e.chain++; score(CHAIN[Math.min(i, 7)], o.x, o.y - 12); addParts(o.x, o.y - 6, '#aaa'); }
            }
            e.timer -= dt;
          } else walk(e, sp, dt, true);
          if(contact(e, 18, 9)){
            if(e.mode === 'go'){ if(fromAbove(e, 9)){ e.mode = 'shell'; e.timer = 6; e.chain = 0; stompBounce(); d.justStomped = true; stompPts(e.x, e.y - 14); } else if(d.zoom > 0){ e.dead = true; stompPts(e.x, e.y - 14); } else hurt('roomba'); }
            else if(e.mode === 'shell'){ e.mode = 'kick'; e.dir = d.x < e.x ? 1 : -1; e.timer = .25; score(100, e.x, e.y - 14); sfx('stomp'); if(fromAbove(e, 9)) stompBounce(); }
            else if(e.timer <= 0){ if(fromAbove(e, 9)){ e.mode = 'shell'; e.timer = 6; stompBounce(); d.justStomped = true; stompPts(e.x, e.y - 14); } else hurt('roomba'); }
          }
          break; }
        case 'critter': {
          if(!onScreen(e, 160)) break;
          if(e.startle > 0){ e.startle -= dt; break; }
          if(e.flee > 0) e.flee -= dt;
          if(e.kind === 'swan' || e.kind === 'duck'){ // swims along the surface of the water
            e.x += e.dir * e.speed * dt; const tx = Math.floor((e.x + e.dir * 12) / TS), ty = Math.floor((e.y - 4) / TS);
            if(tileAt(tx, ty) !== '~' && tileAt(tx, ty + 1) !== '~') e.dir *= -1;
            if(contact(e, 20, 18)){ if(fromAbove(e, 18)){ stompBounce(); d.justStomped = true; score(200, e.x, e.y - 20); } else if(e.kind === 'swan') hurt('swan'); else knock(e.x, 'QUACK!'); }
            break;
          }
          e.hop -= dt; if(e.kind === 'squirrel' && e.hop < 0 && e.ground){ e.vy = -200; e.hop = .6 + rnd(); }
          walk(e, e.speed * (e.flee > 0 ? 2 : 1), dt, e.kind !== 'squirrel');
          if(contact(e, 14, 12)){
            if(fromAbove(e, 12)){ e.dead = true; stompBounce(); d.justStomped = true; stompPts(e.x, e.y - 14); addParts(e.x, e.y - 6, e.kind === 'fox' ? '#d8702a' : '#8a7a6a', 6); }
            else if(d.zoom > 0){ e.dead = true; stompPts(e.x, e.y - 14); }
            else if(e.kind === 'fox') hurt('fox'); else knock(e.x, e.kind === 'duck' ? 'QUACK!' : 'CHEEKY!');
          }
          break; }
        case 'pigeon': {
          if(e.gone){ e.y += e.vy * dt; e.x += 80 * dt; if(e.y < camY - 40) e.dead = true; break; }
          e.ph += dt; e.x += e.dir * 46 * lapK * dt; if(e.x > e.x1) e.dir = -1; if(e.x < e.x0) e.dir = 1;
          e.y = e.y0 + Math.sin(e.ph * 3) * 10;
          if(contact(e, 12, 10)){ if(fromAbove(e, 10)){ e.gone = true; e.vy = -140; stompBounce(); d.justStomped = true; stompPts(e.x, e.y - 12); } else knock(e.x, 'FLAP!'); }
          break; }
        case 'dropper': {
          if(e.mode === 'wait'){ if(Math.abs(d.x - e.x) < 24 && d.y > e.y && d.y - e.y < 200){ e.mode = 'shake'; e.timer = .35; } }
          else if(e.mode === 'shake'){ e.timer -= dt; if(e.timer <= 0){ e.mode = 'fall'; e.vy = 0; } }
          else if(e.mode === 'fall'){
            e.vy = Math.min(500, e.vy + 1000 * dt); e.y += e.vy * dt;
            if(solidT(Math.floor(e.x / TS), Math.floor(e.y / TS)) || e.y > rows * TS){ e.mode = 'gone'; e.timer = 2.5; addParts(e.x, e.y - 4, e.item === 'paint' ? '#3d6fd8' : e.item === 'book' ? '#c8342b' : '#b8864a', 8); sfx('stomp'); }
            if(contact(e, 12, 14)) hurt(e.item);
          }
          else { e.timer -= dt; if(e.timer <= 0){ e.mode = 'wait'; e.y = e.y0; } }
          break; }
        case 'trap':
          if(contact(e, 12, 7)){ if(e.kind === 'cone' && fromAbove(e, 7)){ stompBounce(); } else { e.snap = .4; hurt(e.kind); } }
          if(e.snap > 0) e.snap -= dt;
          break;
        case 'barrels':
          if(!onScreen(e, 260)) break;
          e.next -= dt; if(e.next <= 0){ e.next = e.every / lapK; ents.push({ t: 'barrel', x: e.x, y: e.y, dir: e.dir, vy: 0, kind: e.kind, spin: 0 }); }
          break;
        case 'barrel': {
          const sp = (e.kind === 'dough' ? 80 : 90) * lapK;
          walk(e, 0, dt, false); const ahead = Math.floor((e.x + e.dir * 8) / TS), feet = Math.floor(e.y / TS);
          if(solidT(ahead, feet - 1)) e.dead = true; else e.x += e.dir * sp * dt;
          e.spin += e.dir * dt * 10;
          if(contact(e, 14, 14)){ if(fromAbove(e, 14)){ e.dead = true; stompBounce(); d.justStomped = true; stompPts(e.x, e.y - 16); addParts(e.x, e.y - 8, '#8a5a2a', 8); } else hurt('barrel'); }
          if(e.x < -40 || e.x > cols * TS + 40) e.dead = true;
          break; }
        case 'cars':
          e.next -= dt; if(e.next <= 0){ e.next = e.every * (.7 + rnd() * .7) / lapK; spawnCar(e); }
          break;
        case 'door': {
          const cyc = e.open + e.closed, p = ((t + e.phase) % cyc + cyc) % cyc, wantClosed = p >= e.open;
          let inside = false; for(let j = 0; j < e.hh; j++){ const ty = e.ty - j; if(Math.abs(d.x - (e.tx * TS + 8)) < 16 && d.y > ty * TS && d.y - H_DOG < (ty + 1) * TS) inside = true; }
          const target = wantClosed && !inside ? 1 : wantClosed ? e.amt : 0;
          e.amt += (target - e.amt) * Math.min(1, dt * 9);
          for(let j = 0; j < e.hh; j++){ const ty = e.ty - j; if(ty >= 0 && ty < rows) dyn[ty * cols + e.tx] = e.amt > .8 ? 1 : 0; }
          e.warn = !wantClosed && p > e.open - .5;
          break; }
        case 'vent': {
          const p = ((t + e.phase) % e.period + e.period) % e.period; e.on = p > e.period - 1.2; e.warn = p > e.period - 1.8 && !e.on;
          if(e.on && Math.abs(d.x - e.x) < 10 && d.y > e.y - e.hh * TS && d.y - H_DOG < e.y) hurt('steam');
          break; }
        case 'train': { // a Tube train: the signal flashes, a rumble, then whoosh
          const p = ((t + e.phase) % e.period + e.period) % e.period; e.warn = p < 1.6; e.front = e.warn ? -1e9 : e.x0 + (p - 1.6) * e.speed * lapK;
          if(e.warn && p > 1.2 && !e.rumbled){ e.rumbled = true; shake = .4; } if(!e.warn) e.rumbled = false;
          if(!e.warn && d.x > e.front - e.len && d.x < e.front + 4 && d.x < e.x1 + 40 && d.y > e.y - 44 && d.y - H_DOG < e.y) hurt('train');
          break; }
        case 'swing': {
          const a = Math.sin(t * Math.PI * 2 / e.period + e.phase) * e.amp; e.bx = e.px + Math.sin(a) * e.len; e.by = e.py + Math.cos(a) * e.len;
          if(Math.abs(d.x - e.bx) < 16 && Math.abs(d.y - 7 - e.by) < 15) hurt('pendulum');
          break; }
        case 'commuter': {
          if(e.stun > 0){ e.stun -= dt; break; }
          e.x += e.dir * e.speed * dt; e.walk += dt * 1.6; if(e.x > e.x1){ e.x = e.x0; } if(e.x < e.x0){ e.x = e.x1; }
          walk(e, 0, dt, false);
          if(contact(e, 12, 30)){ if(fromAbove(e, 30)){ dog.vy = -380; d.justStomped = true; sfx('boing'); if(!e.bounced){ e.bounced = true; score(50, e.x, e.y - 34); } } else if(d.safe <= 0){ d.vx = e.dir * 200; d.dazed = .2; if(!e.sorry){ e.sorry = 1.2; } } }
          if(e.sorry > 0) e.sorry -= dt;
          break; }
        case 'inspector': {
          if(!onScreen(e, 220)) break;
          if(e.stun > 0){ e.stun -= dt; break; }
          if(e.startle > 0){ e.startle -= dt; break; }
          const facing = (d.x < e.x && d.dir > 0) || (d.x > e.x && d.dir < 0); // he only creeps up when Muddy's looking the other way
          e.dir = d.x < e.x ? -1 : 1; e.chasing = !facing && Math.abs(d.x - e.x) < 260;
          walk(e, e.chasing ? e.speed : 0, dt, true); if(e.chasing) e.walk += dt;
          if(contact(e, 12, 32)) { if(d.zoom > 0){ e.stun = 3; stompPts(e.x, e.y - 34); } else hurt('ticket'); }
          break; }
        case 'hazard': {
          e.x += e.dir * e.speed * dt; if(e.x > e.x1){ e.x = e.x1; e.dir = -1; } if(e.x < e.x0){ e.x = e.x0; e.dir = 1; }
          const hw = e.kind === 'cyclist' ? 14 : 12;
          if(Math.abs(d.x - (e.x + hw)) < hw + 6 && d.y > e.y - 18 && d.y - H_DOG < e.y){ if(d.vy > 40 && d.prevY < e.y - 12){ d.vy = -300; sfx('boing'); } else hurt('hazard'); }
          break; }
        case 'photog':
          e.next -= dt; if(e.next < 0){ e.next = 2 + rnd() * 2; e.flash = .12; if(Math.abs(e.x - d.x) < 60){ env.flash(); if(Math.abs(e.x - d.x) < 34 && d.ground && d.zoom <= 0){ d.dazed = .5; say('DAZZLED!'); } } }
          if(e.flash > 0) e.flash -= dt;
          break;
        case 'warp':
          if(!e.hidden && !e.used && !env.demo && d.ground && Math.abs(d.x - e.x) < 9 && Math.abs(d.y - e.y) < 3){
            warping = { e, t: 0 }; d.vx = 0; d.vy = 0; for(const k in keys) keys[k] = false; sfx('zoom'); say(WARP_SAY[e.kind] || 'IN YOU GO!');
          }
          if(e.pop > 0) e.pop = Math.max(0, e.pop - dt * 2);
          break;
        case 'check':
          if(!e.on && Math.abs(e.x - d.x) < 12 && Math.abs(e.y - d.y) < 30){ e.on = true; d.spawnX = e.x; d.spawnY = e.y; sfx('point'); say('SLURP! CHECKPOINT'); }
          break;
        case 'exit':
          if(!done && ((def.h > 14) ? (Math.abs(d.x - (e.x + 16)) < 22 && Math.abs(d.y - e.y) < 20) : d.x > e.x + 6)){
            done = true; clearT = 0;
            const up = (e.y - d.y) / TS, height = def.h > 14 || def.bonus ? 0 : up >= 8 ? 5000 : up >= 6 ? 2000 : up >= 4 ? 800 : up >= 2 ? 400 : 100;
            if(height) pop(e.x + 8, d.y - 20, height);
            for(const k in keys) keys[k] = false;
            sfx('clear'); env.clear({ height, time: Math.max(0, Math.floor(timeLeft)), gold: goldGot });
          }
          break;
      }
    }
    // things thrown at Muddy
    for(const s of shots){
      s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if(solidT(Math.floor(s.x / TS), Math.floor(s.y / TS)) || s.life <= 0){ s.life = 0; addParts(s.x, s.y, s.kind === 'paint' ? '#ff4fa0' : '#ddd', 5); continue; }
      if(Math.abs(s.x - d.x) < 10 && s.y > d.y - 16 && s.y < d.y + 2) { s.life = 0; hurt(s.kind); }
    }
    // Muddy's tennis balls
    for(const b of balls){
      b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      const tx = Math.floor(b.x / TS), ty = Math.floor(b.y / TS);
      if(b.vy > 0 && (solidT(tx, ty) || oneway(tx, ty))){ b.y = ty * TS - .1; b.vy = -190; }
      if(solidT(Math.floor((b.x + Math.sign(b.vx) * 3) / TS), Math.floor((b.y - 3) / TS))) b.life = 0;
      for(const e of ents){
        if(e.dead || b.life <= 0 || Math.abs(e.x - b.x) > 12) continue;
        const hgt = e.t === 'roomba' ? 9 : e.t === 'critter' || e.t === 'barrel' ? 14 : e.t === 'pigeon' ? 18 : 32, top = e.t === 'pigeon' ? e.y + 9 : e.y;
        if(b.y > top - hgt && b.y < top + 2){
          if((e.t === 'guard' || e.t === 'thrower' || e.t === 'inspector' || e.t === 'commuter') && !e.stun){ e.stun = 4; b.life = 0; score(200, e.x, e.y - 34); sfx('stomp'); }
          if(e.t === 'popup' && e.rise > .4 && !e.stun){ e.stun = 4; b.life = 0; score(200, e.x, e.y - 34); sfx('stomp'); }
          if(e.t === 'roomba' || e.t === 'critter' || e.t === 'barrel' || (e.t === 'pigeon' && !e.gone)){ e.dead = true; b.life = 0; score(200, e.x, e.y - 16); addParts(e.x, e.y - 6, '#d8f03a', 6); sfx('stomp'); }
        }
      }
    }
    for(let i = shots.length - 1; i >= 0; i--) if(shots[i].life <= 0) shots.splice(i, 1);
    for(let i = balls.length - 1; i >= 0; i--) if(balls[i].life <= 0){ addParts(balls[i].x, balls[i].y, '#d8f03a', 4); balls.splice(i, 1); }
    // cars: drive on, then off; side-on, they hurt
    for(const p of plats){
      if(!p.car) continue;
      if(d.on !== p && d.x + 8 > p.x + 2 && d.x - 8 < p.x + p.w - 2 && d.y > p.y + 6 && d.y - H_DOG < p.y + p.h) hurt('car');
    }
    for(let i = plats.length - 1; i >= 0; i--){ const p = plats[i]; if(p.car && ((p.vx > 0 && p.x > p.sp.x1 + 20) || (p.vx < 0 && p.x + p.w < p.sp.x0 - 20))) plats.splice(i, 1); }
    for(let i = ents.length - 1; i >= 0; i--) if(ents[i].dead && ents[i].t !== 'food') ents.splice(i, 1);
  }
  function movePlats(dt){
    for(const p of plats){
      p.px = p.x; p.py = p.y;
      if(p.car){ p.x += p.vx * dt; continue; }
      const a = t * Math.PI * 2 / p.period + p.phase;
      if(p.circle){ p.x = p.bx + Math.cos(a) * p.r - p.w / 2; p.y = p.by + Math.sin(a) * p.r; }
      else { p.x = p.bx + Math.sin(a) * p.dx * TS; p.y = p.by + Math.sin(a) * p.dy * TS; }
    }
    const o = dog.on;
    if(o && !dog.climb){ dog.x += o.x - o.px; dog.y = o.y; collideX(); }
  }

  /* ----- the frame ----- */
  function update(dt){
    t += dt; if(dead) return;
    if(warping){ warping.t += dt; if(warping.t > .75 && !warping.gone){ warping.gone = true; env.warp(warping.e.to); } return; } // (squeezing through the little doorway)
    if(done){ // walking off into the exit
      clearT += dt; keys.right = true; for(const k of ['left', 'jump', 'up', 'down']) keys[k] = false;
      if(def.h > 14 || def.bonus){ dog.vx = 0; dog.run += dt * 8; }
      else { physics(dt); }
      return;
    }
    movePlats(dt); physics(dt); if(dead) return;
    updateEnts(dt);
    dog.bark = Math.max(0, dog.bark - dt); dog.barkCool = Math.max(0, dog.barkCool - dt); dog.zoom = Math.max(0, dog.zoom - dt); dog.safe = Math.max(0, dog.safe - dt);
    if(!env.demo){ timeLeft -= dt; if(timeLeft <= 0){ timeLeft = 0; die('time'); } }
    for(const p of parts){ p.vy += 400 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    for(let i = parts.length - 1; i >= 0; i--) if(parts[i].life <= 0) parts.splice(i, 1);
    for(const p of pops){ p.y -= 30 * dt; p.life -= dt; }
    for(let i = pops.length - 1; i >= 0; i--) if(pops[i].life <= 0) pops.splice(i, 1);
    shake = Math.max(0, shake - dt);
    camera(dt);
  }
  function camera(dt){
    const tx = Math.max(0, Math.min(cols * TS - W, dog.x - 130 + dog.dir * 20)); camX += (tx - camX) * Math.min(1, dt * 6);
    if(rows * TS > VIEW){ const ty = Math.max(0, Math.min(rows * TS - VIEW, dog.y - 140)); camY += (ty - camY) * Math.min(1, dt * 5); }
  }

  /* ----- drawing ----- */
  const TH = def.theme;
  function draw(caught){
    c.save();
    c.beginPath(); c.rect(0, HUD, W, VIEW); c.clip();
    if(shake > 0) c.translate(Math.round(Math.sin(t * 60) * 2 * shake), 0);
    if(def.sway){ c.translate(W / 2, H); c.rotate(Math.sin(t * 1.25) * .012); c.translate(-W / 2, -H); }
    def.back(G, camX, camY, t);
    const ox = -Math.round(camX), oy = HUD - Math.round(camY);
    for(const d of L.deco){ const sx = d.x + ox; if(sx > -130 && sx < W + 30) def.decor(G, d, sx, d.y + oy, t); }
    const x0 = Math.floor(camX / TS), y0 = Math.max(0, Math.floor(camY / TS));
    for(let gx = x0; gx <= x0 + W / TS + 1 && gx < cols; gx++) for(let gy = y0; gy <= y0 + VIEW / TS + 1 && gy < rows; gy++){
      const ch = g[gy][gx]; if(ch !== ' ' && ch !== 'j') tile(ch, gx * TS + ox, gy * TS + oy, gx, gy);
    }
    for(const e of ents) if(e.t === 'door') drawDoor(e, ox, oy);
    for(const p of plats) drawPlat(p, Math.round(p.x) + ox, Math.round(p.y) + oy);
    for(const e of ents){ const sx = Math.round(e.x) + ox; if(sx < -120 || sx > W + 120) continue; drawEnt(e, sx, Math.round(e.y) + oy); }
    for(const s of shots) drawShot(s, s.x + ox, s.y + oy);
    for(const b of balls){ R(b.x + ox - 3, b.y + oy - 3, 6, 6, '#d8f03a'); R(b.x + ox - 2, b.y + oy - 2, 2, 1, '#fff'); }
    // Muddy
    const blink = dog.safe > 0 && Math.floor(t * 12) % 2 && !caught;
    if(!blink){
      const sx = dog.x + ox, sy = dog.y + oy;
      if(warping){ const k = Math.min(1, warping.t / .7), e = warping.e; c.save(); c.globalAlpha = 1 - k * .9; c.translate(sx + (e.x + ox - sx) * k, sy - k * (e.kind === 'flap' || e.kind === 'hatch' ? 3 : 8)); c.scale(1 - k * .75, 1 - k * .75); G.dog(0, 0, { dir: dog.dir, ground: true, run: dog.run + t * 10, t }); c.restore(); }
      else if(dog.climb) drawClimb(sx, sy);
      else G.dog(sx, sy, { dir: dog.dir, ground: dog.ground, run: dog.run, swim: dog.swim, bark: dog.bark > 0, barkT: .45 - dog.bark, t, ball: env.power === 'ball', sit: caught || (dog.ground && Math.abs(dog.vx) < 5 && !keys.left && !keys.right && !done) });
      if(caught){ c.strokeStyle = '#d22b2b'; c.lineWidth = 2; c.beginPath(); c.ellipse(sx + dog.dir * 9, sy - 12, 4, 3, 0, 0, 7); c.stroke(); c.beginPath(); c.moveTo(sx + dog.dir * 9, sy - 15); c.lineTo(sx + dog.dir * 9 + 30, sy - 40); c.stroke(); }
      if(dog.zoom > 0) for(let i = 0; i < 3; i++) R(sx - dog.dir * (16 + i * 8), sy - 12 + i * 3, 6, 1, ['#ffd23f', '#ff4fa0', '#3dd8c8'][i]);
    }
    for(const p of parts){ if(p.food) G.food(p.food, p.x + ox, p.y + oy); else R(p.x + ox, p.y + oy, 2, 2, p.col); }
    for(const p of pops) px(p.s, p.x + ox, p.y + oy, 5, p.s === '1UP' ? '#7fe07a' : '#fff', 'center');
    if(def.front) def.front(G, camX, camY, t);
    c.restore();
  }
  function drawClimb(sx, sy){ // Muddy from behind, paws on the rungs
    const s = Math.floor(dog.run) % 2;
    R(sx - 6, sy - 18, 12, 14, DOG.roan); R(sx - 5, sy - 18, 10, 5, DOG.liver); R(sx - 5, sy - 24, 10, 7, DOG.liver);
    R(sx - 8, sy - 22, 3, 9, DOG.dark); R(sx + 5, sy - 22, 3, 9, DOG.dark);
    R(sx - 7, sy - 16 + (s ? -3 : 0), 3, 4, DOG.liver); R(sx + 4, sy - 16 + (s ? 0 : -3), 3, 4, DOG.liver);
    R(sx - 5, sy - 4 + (s ? 0 : -2), 3, 4, DOG.roan); R(sx + 2, sy - 4 + (s ? -2 : 0), 3, 4, DOG.roan);
    R(sx - 1, sy - 6, 2, 4, DOG.white);
  }
  function tile(ch, sx, sy, gx, gy){
    if(def.tile && def.tile(G, ch, sx, sy, gx, gy, t, g)) return;
    switch(ch){
      case '#': R(sx, sy, TS, TS, TH.floor); if(gy > 0 && g[gy - 1][gx] !== '#') R(sx, sy, TS, 3, TH.floorTop); if((gx + gy) % 3 === 0) R(sx + 5, sy + 8, 2, 2, 'rgba(0,0,0,.15)'); break;
      case '=': R(sx, sy, TS, TS, TH.block); R(sx, sy, TS, 2, TH.blockTop); R(sx, sy + TS - 1, TS, 1, 'rgba(0,0,0,.25)'); R(sx + TS - 1, sy, 1, TS, 'rgba(0,0,0,.15)'); break;
      case '-': R(sx, sy, TS, 4, TH.ledge); R(sx, sy + 4, TS, 1, 'rgba(0,0,0,.3)'); if(gx % 3 === 0) R(sx + 2, sy + 5, 2, 4, TH.ledge); break;
      case '^': R(sx + 1, sy + 2, 14, 14, '#1a1a1a'); c.fillStyle = '#555'; c.beginPath(); c.arc(sx + 8, sy + 9, 5 + (Math.sin(t * 20) > .6 ? 1 : 0), 0, 7); c.fill(); R(sx + 7, sy + 8, 2, 2, '#aaa'); break;
      case '~': R(sx, sy, TS, TS, 'rgba(60,170,230,.55)'); if(gy > 0 && g[gy - 1][gx] !== '~') R(sx, sy + Math.round(Math.sin(t * 3 + gx)), TS, 2, '#bfeaff'); break;
      case 'J': { // a treat jar: glass, a red lid, a bone on the label, a sparkle
        R(sx, sy, TS, TS, '#c8e4ec'); R(sx + 1, sy + 1, 14, 14, '#9ac8d8'); R(sx, sy, TS, 3, '#d22b2b'); R(sx + 4, sy + 6, 8, 6, '#f6e7c8'); R(sx + 5, sy + 8, 6, 2, '#b8864a'); R(sx + 4, sy + 7, 2, 4, '#b8864a'); R(sx + 10, sy + 7, 2, 4, '#b8864a');
        if(Math.floor(t * 3 + gx) % 4 === 0) R(sx + 12, sy + 4, 2, 2, '#fff'); R(sx + 2, sy + 4, 1, 8, 'rgba(255,255,255,.6)'); break; }
      case 'u': R(sx, sy, TS, TS, '#7a8a90'); R(sx + 1, sy + 1, 14, 14, '#5a6a70'); R(sx, sy, TS, 3, '#6a2a2a'); break;
      case 'X': R(sx, sy, TS, TS, '#b8864a'); R(sx, sy, TS, 1, '#d8a66a'); R(sx + 6, sy, 4, TS, '#d8c8a0'); R(sx, sy + TS - 1, TS, 1, '#7a5a2a'); R(sx + TS - 1, sy, 1, TS, '#7a5a2a'); break;
      case 'G': R(sx, sy, TS, TS, 'rgba(180,225,245,.45)'); R(sx, sy, TS, 1, 'rgba(255,255,255,.8)'); R(sx, sy, 1, TS, 'rgba(255,255,255,.5)'); if((gx + gy) % 2 === 0) R(sx + 4, sy + 3, 1, 6, 'rgba(255,255,255,.7)'); R(sx + TS - 1, sy, 1, TS, 'rgba(120,150,170,.5)'); break;
      case 'H': R(sx + 2, sy, 2, TS, '#8a5a2a'); R(sx + 12, sy, 2, TS, '#8a5a2a'); R(sx + 2, sy + 3, 12, 2, '#a8763a'); R(sx + 2, sy + 11, 12, 2, '#a8763a'); break;
      case '>': case '<': { R(sx, sy, TS, TS, '#2a2a2a'); R(sx, sy, TS, 4, '#444'); const o = Math.floor(t * 12 * (ch === '>' ? 1 : -1)) % 8; for(let i = -8; i < 16; i += 8){ const x = sx + ((i + o + 16) % 16); R(x, sy + 1, 2, 2, '#ffd23f'); } R(sx + 2, sy + 8, 4, 4, '#555'); R(sx + 10, sy + 8, 4, 4, '#555'); break; }
      case 'w': R(sx, sy, TS, TS, TH.floor); R(sx, sy, TS, 3, '#9ad8ff'); R(sx + 3, sy + 1, 6, 1, '#fff'); break;
    }
  }
  function drawDoor(e, ox, oy){
    const sx = e.tx * TS + ox, top = (e.ty - e.hh + 1) * TS + oy, h = e.hh * TS, a = e.amt;
    if(e.kind === 'barrier'){ // ticket barrier: two paddles that snap shut
      R(sx - 4, top + h - 22, 4, 22, '#3a3a40'); R(sx + 16, top + h - 22, 4, 22, '#3a3a40');
      const pw = Math.round(8 * a); R(sx, top + h - 18, pw, 12, '#d22b2b'); R(sx + 16 - pw, top + h - 18, pw, 12, '#d22b2b');
      R(sx - 4, top + h - 24, 4, 2, e.warn || a > .5 ? '#d22b2b' : '#3dd85a'); return;
    }
    if(e.kind === 'tube'){
      R(sx - 2, top, 2, h, '#555'); const pw = Math.round(8 * a); R(sx, top, pw, h, '#d22b2b'); R(sx + 16 - pw, top, pw, h, '#d22b2b'); R(sx + 1, top + 6, Math.max(0, pw - 2), 12, 'rgba(180,220,240,.6)'); return;
    }
    // sliding glass
    R(sx + 6, top - 3, 4, 3, '#555'); R(sx - 4, top - 3, 24, 2, '#888');
    const off = Math.round((1 - a) * 18);
    c.fillStyle = 'rgba(170,215,240,.55)'; c.fillRect(sx + 1 + off, top, 14, h); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(sx + 3 + off, top + 3, 1, h - 10);
    R(sx + 1 + off, top + h / 2, 14, 2, e.warn ? '#ff5a3c' : '#e8eef0');
  }
  function drawPlat(p, sx, sy){
    if(def.plat && def.plat(G, p, sx, sy, t)) return;
    if(p.car){
      const d = p.vx > 0 ? 1 : -1, col = p.kind === 'cab' ? '#1a1a1a' : p.kind === 'bus' ? '#d22b2b' : p.kind === 'van' ? '#e8e8e8' : p.col;
      if(p.kind === 'bus'){
        R(sx, sy, p.w, p.h - 6, col); R(sx, sy, p.w, 2, '#ff6a5a'); for(let i = 6; i < p.w - 10; i += 14){ R(sx + i, sy + 5, 10, 8, '#2a3a4a'); R(sx + i, sy + 22, 10, 8, '#2a3a4a'); }
        R(sx + (d > 0 ? p.w - 10 : 2), sy + 22, 8, 14, '#2a3a4a'); R(sx + 4, sy + 16, p.w - 8, 2, '#ffd23f'); px('NEW INN YD', sx + p.w / 2, sy + 4, 4, '#ffd23f', 'center');
      } else {
        const cab = p.kind === 'van' ? 0 : 6;
        R(sx, sy + cab + 4, p.w, p.h - cab - 10, col); R(sx + 8, sy + cab - 2, p.w - 16, 8, col); R(sx + 11, sy + cab, p.w - 22, 5, '#9ac0d8');
        if(p.kind === 'cab'){ R(sx + p.w / 2 - 5, sy + cab - 5, 10, 3, '#ffd23f'); px('TAXI', sx + p.w / 2, sy + cab - 3, 3, '#111', 'center'); }
        if(p.kind === 'van'){ R(sx + 4, sy + 6, p.w - 8, 10, '#3d6fd8'); px('PROTEIN', sx + p.w / 2, sy + 14, 4, '#fff', 'center'); }
        R(sx + (d > 0 ? p.w - 3 : 0), sy + cab + 7, 3, 3, '#ffe9a0');
      }
      for(const wx of [10, p.w - 10]){ c.fillStyle = '#111'; c.beginPath(); c.arc(sx + wx, sy + p.h - 4, 5, 0, 7); c.fill(); R(sx + wx - 1, sy + p.h - 5, 2, 2, '#888'); }
      return;
    }
    const k = p.kind;
    if(k === 'desk'){ R(sx, sy, p.w, 4, '#e8e2d6'); R(sx, sy + 4, p.w, 1, '#a8a29a'); const floorY = (Math.floor(p.by / TS) + 3) * TS + HUD - Math.round(camY); for(const lx of [4, p.w - 7]) R(sx + lx, sy + 5, 3, Math.max(0, floorY - sy - 5), '#555'); R(sx + p.w / 2 - 6, sy - 10, 12, 9, '#222'); R(sx + p.w / 2 - 5, sy - 9, 10, 6, '#9ac0ff'); return; }
    if(k === 'lift'){ R(sx, sy, p.w, 5, '#b8c0c8'); R(sx, sy + 5, p.w, 2, '#6a7078'); R(sx + p.w / 2 - 1, sy - 200, 2, 200, 'rgba(60,60,60,.6)'); return; }
    if(k === 'pod'){ // a London Eye capsule
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(sx + p.w / 2, sy); c.lineTo(p.bx - Math.round(camX), p.by + HUD - Math.round(camY)); c.stroke();
      c.fillStyle = 'rgba(200,235,255,.75)'; c.beginPath(); c.ellipse(sx + p.w / 2, sy + 9, p.w / 2, 9, 0, 0, 7); c.fill(); R(sx + 2, sy, p.w - 4, 3, '#eef'); R(sx + 6, sy + 6, p.w - 12, 1, '#fff'); return; }
    if(k === 'cog'){ R(sx, sy, p.w, 5, '#8a6a2a'); for(let i = 0; i < p.w; i += 6) R(sx + i, sy - 2, 3, 2, '#b8902a'); R(sx, sy + 5, p.w, 1, '#3a2a10'); return; }
    if(k === 'ladder'){ R(sx, sy, p.w, 4, '#8a5a2a'); for(let i = 4; i < 48; i += 8){ R(sx + 3, sy + i, p.w - 6, 2, '#a8763a'); } R(sx + 2, sy, 2, 48, '#6a4a2a'); R(sx + p.w - 4, sy, 2, 48, '#6a4a2a'); return; }
    if(k === 'boat'){ R(sx, sy, p.w, 6, '#e8e2d0'); R(sx + 2, sy + 6, p.w - 4, 4, '#3d6fd8'); R(sx + p.w / 2, sy - 12, 2, 12, '#8a5a2a'); return; }
    if(k === 'swing'){ R(sx, sy, p.w, 4, '#8a5a2a'); R(sx + 2, sy - 40, 1, 40, '#888'); R(sx + p.w - 3, sy - 40, 1, 40, '#888'); return; }
    R(sx, sy, p.w, 5, TH.ledge); R(sx, sy + 5, p.w, 1, 'rgba(0,0,0,.3)');
  }
  function drawShot(s, x, y){
    x = Math.round(x); y = Math.round(y);
    if(s.kind === 'lead'){ c.strokeStyle = '#d22b2b'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 5, 4, t * 8, 0, 7); c.stroke(); }
    else if(s.kind === 'paint'){ G.circ(x, y, 4, '#ff4fa0'); R(x - 1, y - 2, 2, 2, '#fff'); }
    else if(s.kind === 'towel'){ R(x - 5, y - 3, 10, 6, '#f4f4f0'); R(x - 5, y - 1, 10, 1, '#3d6fd8'); }
    else if(s.kind === 'dart'){ R(x - 5, y, 8, 1, '#ddd'); R(x + 3 * Math.sign(s.vx), y - 1, 2, 3, '#d22b2b'); }
    else if(s.kind === 'cup'){ R(x - 3, y - 4, 6, 7, '#fff'); R(x - 3, y - 4, 6, 2, '#5a3a2a'); }
    else if(s.kind === 'acorn'){ R(x - 2, y - 2, 5, 5, '#8a5a2a'); R(x - 2, y - 3, 5, 2, '#5a3a1a'); }
    else if(s.kind === 'flyer'){ R(x - 4, y - 3, 8, 6, '#fff'); R(x - 3, y - 2, 6, 1, '#d22b2b'); }
    else G.circ(x, y, 4, '#e8e2d0');
  }
  function drawEnt(e, sx, sy){
    switch(e.t){
      case 'food': if(!e.dead) G.food(e.kind, sx, sy + Math.sin(t * 3 + e.bob) * 1.5); break;
      case 'pow':
        if(e.kind === 'ball'){ G.circ(sx, sy - 6, 6, '#d8f03a'); c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.arc(sx - 6, sy - 6, 5, -.8, .8); c.stroke(); c.beginPath(); c.arc(sx + 6, sy - 6, 5, Math.PI - .8, Math.PI + .8); c.stroke(); }
        else if(e.kind === 'sock'){ R(sx - 3, sy - 14, 6, 9, '#d22b2b'); R(sx - 3, sy - 6, 10, 5, '#d22b2b'); R(sx - 3, sy - 14, 6, 2, '#fff'); R(sx - 3, sy - 10, 6, 1, '#fff'); px('1UP', sx, sy - 18, 4, '#7fe07a', 'center'); }
        else G.food('roast', sx, sy - 6);
        break;
      case 'guard': case 'thrower': case 'commuter': case 'inspector':
        G.person(e, sx, sy, t);
        if(e.t === 'commuter' && e.sorry > 0) px('SORRY!', sx, sy - 36, 4, '#fff', 'center');
        if(e.t === 'inspector' && e.chasing && Math.floor(t * 3) % 2) px('TICKETS!', sx, sy - 36, 5, '#ffd23f', 'center');
        if(e.t === 'guard' && e.hears && noise > 0 && !e.stun) px('SHHH!', sx, sy - 36, 5, '#ffd23f', 'center');
        break;
      case 'popup': {
        if(e.rise > 0){ c.save(); c.beginPath(); c.rect(sx - 14, sy - 50, 28, 50); c.clip();
          if(e.kind === 'cat'){ const y = sy + Math.round((1 - e.rise) * 16); R(sx - 6, y - 12, 12, 12, '#2a2a2a'); R(sx - 6, y - 15, 3, 3, '#2a2a2a'); R(sx + 3, y - 15, 3, 3, '#2a2a2a'); R(sx - 3, y - 9, 2, 2, '#d8e83a'); R(sx + 2, y - 9, 2, 2, '#d8e83a'); if(e.rise > .8) px('HISS', sx, y - 18, 4, '#fff', 'center'); }
          else G.person({ ...e, stun: e.stun }, sx, sy + Math.round((1 - e.rise) * 32), t);
          c.restore(); }
        if(def.popCover) def.popCover(G, sx, sy, t); else { R(sx - 12, sy - 12, 24, 12, TH.block); R(sx - 12, sy - 12, 24, 2, TH.blockTop); }
        break; }
      case 'roomba': {
        const y = sy - 7, spin = e.mode === 'kick';
        R(sx - 9, y, 18, 6, '#2a2a2e'); R(sx - 8, y - 1, 16, 1, '#4a4a52'); R(sx - 3, y + 1, 6, 2, e.mode === 'go' ? '#3dd85a' : e.mode === 'shell' ? (Math.floor(t * 6) % 2 ? '#ff5a3c' : '#5a1a1a') : '#ffd23f');
        if(spin) for(let i = 0; i < 3; i++) R(sx - e.dir * (12 + i * 6), y + 2, 4, 1, '#ccc');
        if(e.mode === 'go'){ const b = Math.floor(t * 10) % 2; R(sx + e.dir * 8, y + 5, 2, 1 + b, '#888'); }
        break; }
      case 'critter': drawCritter(e, sx, sy); break;
      case 'pigeon': { const f = Math.floor((e.ph || t) * 10) % 2, d = e.gone ? 1 : e.dir;
        R(sx - 5, sy - 3, 10, 6, '#8a8e98'); R(sx + d * 4, sy - 6, 4, 4, '#6a6e78'); R(sx + d * 7, sy - 5, 2, 1, '#e8a03a'); R(sx + d * 5, sy - 5, 1, 1, '#111'); R(sx - 2, sy - 2, 4, 2, '#7a9a8a');
        R(sx - 4, f ? sy - 8 : sy + 1, 7, 3, '#a8acb8'); break; }
      case 'dropper': drawDropper(e, sx, sy); break;
      case 'trap': drawTrap(e, sx, sy); break;
      case 'barrel': drawBarrel(e, sx, sy); break;
      case 'barrels': if(def.spawner) def.spawner(G, e, sx, sy, t); break;
      case 'vent': drawVent(e, sx, sy); break;
      case 'swing': { const bx = Math.round(e.bx - camX), by = Math.round(e.by + HUD - camY), pxx = Math.round(e.px - camX), pyy = Math.round(e.py + HUD - camY);
        c.strokeStyle = '#8a6a2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(pxx, pyy); c.lineTo(bx, by); c.stroke(); G.circ(bx, by, 12, '#b8902a'); G.circ(bx, by, 8, '#d8b04a'); G.circ(pxx, pyy, 3, '#555'); break; }
      case 'hazard': drawHazard(e, sx, sy); break;
      case 'train': drawTrain(e, sy); break;
      case 'photog': R(sx - 4, sy - 10, 3, 10, '#222'); R(sx + 1, sy - 10, 3, 10, '#222'); R(sx - 5, sy - 21, 10, 11, '#111'); R(sx - 3, sy - 28, 7, 7, '#e8b890'); R(sx + 3, sy - 22, 7, 5, '#333'); R(sx + 8, sy - 21, 3, 3, '#888'); if(e.flash > 0){ c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(sx + 10, sy - 20, 10, 0, 7); c.fill(); } break;
      case 'check': R(sx - 7, sy - 5, 14, 5, e.on ? '#3d7dd8' : '#d22b2b'); R(sx - 5, sy - 6, 10, 2, e.on ? '#9ad8ff' : '#7a1a1a'); px('H2O', sx, sy - 9, 4, '#fff', 'center'); break;
      case 'exit': drawExit(e, sx - 8, sy); break;
      case 'warp': drawWarp(e, sx, sy); break;
    }
  }
  function drawCritter(e, sx, sy){
    const f = Math.floor(t * 10) % 2, d = e.dir, k = e.kind;
    c.save(); c.translate(sx, sy); if(d < 0) c.scale(-1, 1);
    if(k === 'squirrel'){ R(-5, -8, 9, 6, '#8a7a6a'); R(3, -11, 5, 5, '#8a7a6a'); R(6, -10, 1, 1, '#111'); R(-10, -16 + f, 5, 10, '#a89a8a'); R(-9, -17 + f, 4, 3, '#c8baa8'); R(-4, -2, 2, 2, '#6a5a4a'); R(2, -2, 2, 2, '#6a5a4a'); }
    else if(k === 'fox'){ R(-8, -10, 15, 7, '#d8702a'); R(5, -14, 7, 7, '#d8702a'); R(10, -11, 3, 2, '#111'); R(5, -16, 2, 3, '#d8702a'); R(9, -16, 2, 3, '#d8702a'); R(6, -9, 6, 2, '#fff'); R(-14, -11, 7, 4, '#d8702a'); R(-15, -11, 2, 3, '#fff'); for(const lx of [-6, -2, 2, 5]) R(lx, -3 + (f && lx % 4 ? -1 : 0), 2, 3, '#222'); }
    else if(k === 'duck'){ R(-6, -8, 12, 7, '#8a6a3a'); R(4, -13, 6, 6, '#2a6a3a'); R(10, -11, 4, 2, '#e8a03a'); R(7, -12, 1, 1, '#111'); R(-4, -1, 2, 1, '#e8a03a'); R(1, -1, 2, 1, '#e8a03a'); }
    else if(k === 'swan'){ R(-10, -8, 18, 8, '#fff'); R(6, -22, 3, 14, '#fff'); R(6, -24, 6, 4, '#fff'); R(12, -23, 4, 2, '#e8702a'); R(9, -23, 1, 1, '#111'); R(-12, -10, 6, 4, '#eee'); }
    else if(k === 'rat'){ R(-5, -6, 10, 5, '#5a5a62'); R(4, -7, 4, 4, '#5a5a62'); R(7, -6, 2, 1, '#ff9aaa'); R(4, -9, 2, 2, '#7a7a82'); R(6, -5, 1, 1, '#111'); R(-11, -4 + f, 7, 1, '#ff9aaa'); }
    else if(k === 'cat'){ R(-7, -8, 13, 6, '#2a2a2a'); R(4, -12, 6, 6, '#2a2a2a'); R(4, -14, 2, 2, '#2a2a2a'); R(8, -14, 2, 2, '#2a2a2a'); R(7, -10, 1, 1, '#d8e83a'); R(-11, -14 + f, 2, 8, '#2a2a2a'); for(const lx of [-6, -2, 2, 4]) R(lx, -2, 2, 2, '#2a2a2a'); }
    else { R(-6, -8, 12, 7, '#888'); }
    c.restore();
  }
  function drawTrain(e, sy){
    const ox = -Math.round(camX), sig = e.x0 + ox;
    R(sig - 2, sy - 60, 6, 14, '#111'); R(sig - 1, sy - 58, 4, 4, e.warn && Math.floor(t * 8) % 2 ? '#ff3a2a' : '#3a1a1a'); R(sig - 1, sy - 52, 4, 4, e.warn ? '#3a3a1a' : '#3dd85a');
    if(e.warn){ if(Math.floor(t * 4) % 2) px('!', sig + 12, sy - 50, 8, '#ff5a3c', 'center'); return; }
    const x1 = Math.round(e.front) + ox, x0 = x1 - e.len, top = sy - 44;
    if(x1 < -10 || x0 > W + 10) return;
    c.save(); c.beginPath(); c.rect(e.x0 + ox, top - 4, e.x1 - e.x0 + 60, 50); c.clip();
    R(x0, top, e.len, 40, '#e8e8ec'); R(x0, top + 30, e.len, 6, '#1b3a8a'); R(x0, top + 2, e.len, 3, '#d22b2b');
    for(let x = x0 + 8; x < x1 - 20; x += 26){ R(x, top + 8, 16, 12, '#2a3a4a'); R(x + 3, top + 10, 3, 6, '#f1c8a0'); }
    for(let x = x0 + 34; x < x1 - 20; x += 78) R(x, top + 6, 10, 28, '#d22b2b');
    R(x1 - 8, top, 8, 40, '#d22b2b'); R(x1 - 4, top + 26, 3, 3, '#ffe9a0'); c.fillStyle = 'rgba(255,255,220,.25)'; c.beginPath(); c.moveTo(x1, top + 24); c.lineTo(x1 + 50, top + 10); c.lineTo(x1 + 50, top + 44); c.fill();
    c.restore();
  }
  function drawDropper(e, sx, sy){
    if(e.mode === 'gone') return;
    const jig = e.mode === 'shake' ? Math.round(Math.sin(t * 60) * 1.5) : 0, x = sx + jig;
    if(e.item === 'book'){ R(x - 6, sy - 14, 12, 14, '#c8342b'); R(x - 6, sy - 14, 2, 14, '#7a1a1a'); R(x - 3, sy - 10, 7, 2, '#ffd23f'); }
    else if(e.item === 'paint'){ R(x - 6, sy - 12, 12, 12, '#d8d8d8'); R(x - 6, sy - 12, 12, 3, '#3d6fd8'); R(x - 2, sy - 4, 4, 4, '#3d6fd8'); R(x - 7, sy - 14, 14, 2, '#888'); }
    else if(e.item === 'sack'){ R(x - 7, sy - 14, 14, 14, '#c8a870'); R(x - 5, sy - 15, 10, 2, '#a8885a'); px('BEANS', x, sy - 5, 3, '#5a3a1a', 'center'); }
    else if(e.item === 'icicle'){ c.fillStyle = '#cfeaff'; c.beginPath(); c.moveTo(x - 5, sy - 14); c.lineTo(x + 5, sy - 14); c.lineTo(x, sy); c.fill(); }
    else if(e.item === 'conker'){ G.circ(x, sy - 6, 6, '#7a3a1a'); R(x - 2, sy - 9, 2, 2, '#c8784a'); }
    else { R(x - 6, sy - 12, 12, 12, '#b8562a'); R(x - 4, sy - 20, 3, 8, '#2f7a3a'); R(x + 1, sy - 18, 3, 6, '#2f7a3a'); }
  }
  function drawTrap(e, sx, sy){
    const k = e.kind;
    if(k === 'poison'){ R(sx - 7, sy - 8, 14, 8, '#1a1a1a'); R(sx - 7, sy - 8, 14, 2, '#ffd23f'); px('RAT', sx, sy - 3, 3, '#ffd23f', 'center'); R(sx - 2, sy - 1, 4, 1, '#7fe07a'); }
    else if(k === 'mousetrap'){ R(sx - 7, sy - 3, 14, 3, '#c8a060'); const up = e.snap > 0; R(sx - 5, up ? sy - 4 : sy - 9, 10, 1, '#ccc'); R(sx + 3, sy - 6, 3, 2, '#ffd23f'); }
    else if(k === 'cone'){ c.fillStyle = '#ef6a1a'; c.beginPath(); c.moveTo(sx - 7, sy); c.lineTo(sx + 7, sy); c.lineTo(sx, sy - 14); c.fill(); R(sx - 4, sy - 7, 8, 2, '#fff'); }
    else if(k === 'chocolate'){ G.food('chocolate', sx, sy - 6); }
    else if(k === 'grapes'){ G.food('grapes', sx, sy - 8); }
    else { R(sx - 7, sy - 6, 14, 6, '#555'); }
  }
  function drawBarrel(e, sx, sy){
    if(e.kind === 'dough'){ G.circ(sx, sy - 7, 7, '#f0e0c0'); R(sx - 3 + Math.round(Math.cos(e.spin) * 3), sy - 9 + Math.round(Math.sin(e.spin) * 3), 2, 2, '#d8c090'); return; }
    if(e.kind === 'ball'){ G.circ(sx, sy - 7, 7, '#fff'); R(sx - 3 + Math.round(Math.cos(e.spin) * 3), sy - 9, 3, 3, '#111'); return; }
    G.circ(sx, sy - 7, 7, '#8a5a2a'); R(sx - 7, sy - 9, 14, 1, '#555'); R(sx - 7, sy - 5, 14, 1, '#555'); R(sx - 1 + Math.round(Math.cos(e.spin) * 4), sy - 8, 2, 2, '#c8904a');
  }
  function drawVent(e, sx, sy){
    if(e.kind === 'kettle'){ R(sx - 6, sy - 10, 12, 10, '#c8ccd0'); R(sx - 4, sy - 12, 8, 2, '#888'); R(sx + 6, sy - 8, 4, 2, '#888'); R(sx - 7, sy - 8, 2, 5, '#333'); }
    else if(e.kind === 'grate'){ R(sx - 7, sy - 2, 14, 2, '#444'); for(let i = -6; i < 7; i += 3) R(sx + i, sy - 2, 1, 2, '#222'); }
    else { R(sx - 5, sy - 6, 10, 6, '#555'); R(sx - 3, sy - 10, 6, 4, '#777'); }
    if(e.warn) for(let i = 0; i < 3; i++) G.circ(sx + Math.sin(t * 9 + i) * 3, sy - 14 - i * 6, 2, 'rgba(255,255,255,.55)');
    if(e.on){ const h = e.hh * TS; for(let i = 0; i < 9; i++){ const yy = sy - 10 - ((i * 13 + t * 120) % h); G.circ(sx + Math.sin(t * 7 + i) * 4, yy, 4 + (sy - yy) / h * 4, 'rgba(240,248,255,.65)'); } }
  }
  function drawHazard(e, sx, sy){
    if(e.kind === 'cyclist'){
      c.strokeStyle = '#222'; c.lineWidth = 2; for(const wx of [4, 24]){ c.beginPath(); c.arc(sx + wx, sy - 6, 6, 0, 7); c.stroke(); }
      R(sx + 4, sy - 9, 20, 2, '#d22b2b'); R(sx + 12, sy - 24, 7, 12, '#3dd8c8'); R(sx + 12, sy - 30, 6, 6, '#e8b890'); R(sx + 11, sy - 32, 8, 3, '#ffd23f');
    } else if(e.kind === 'trolley'){
      R(sx, sy - 18, 26, 12, '#888'); for(let i = 2; i < 24; i += 4) R(sx + i, sy - 18, 1, 12, '#555'); R(sx + 2, sy - 6, 22, 2, '#555'); G.circ(sx + 4, sy - 2, 2, '#222'); G.circ(sx + 22, sy - 2, 2, '#222'); R(sx + 4, sy - 22, 10, 4, '#e8a03a'); R(sx + 14, sy - 24, 6, 6, '#3f9a3a');
    } else if(e.kind === 'mower'){
      R(sx + 2, sy - 10, 22, 8, '#3a8a3a'); R(sx + 18, sy - 22, 2, 12, '#555'); R(sx + 18, sy - 22, 8, 2, '#555'); G.circ(sx + 6, sy - 2, 3, '#222'); G.circ(sx + 20, sy - 2, 3, '#222'); for(let i = 0; i < 3; i++) R(sx - 2 - i * 4, sy - 4 - (Math.floor(t * 20 + i) % 3), 2, 2, '#7fe07a');
    } else {
      R(sx, sy - 4, 26, 4, '#333'); R(sx + 2, sy - 2, 4, 2, '#111'); R(sx + 20, sy - 2, 4, 2, '#111'); R(sx + 11, sy - 18, 3, 14, '#555'); R(sx + 4, sy - 26, 18, 10, '#222'); R(sx + (e.dir > 0 ? 20 : -2), sy - 24, 6, 6, '#111'); R(sx + 8, sy - 30, 4, 4, Math.floor(t * 3) % 2 ? '#d22b2b' : '#5a1a1a');
    }
  }
  // the secret little doorways into the bonus rounds: an open window, a dog flap, an air vent, a hatch
  function drawWarp(e, sx, sy){
    if(e.hidden) return;
    const k = e.pop || 0, open = !e.used, glow = open ? `rgba(255,226,140,${.35 + Math.sin(t * 5) * .15})` : null;
    c.save(); if(k){ c.translate(sx, sy); c.scale(1 - k * .8, 1 - k * .8); c.translate(-sx, -sy); }
    if(e.kind === 'window'){ // a sash window, propped open, a curtain blowing out, light inside
      R(sx - 12, sy - 30, 24, 28, '#f4f0e6'); R(sx - 10, sy - 28, 20, 24, open ? '#ffe9a0' : '#2a3a4a');
      if(open){ R(sx - 10, sy - 28, 20, 10, '#9ab8d0'); R(sx - 10, sy - 19, 20, 2, '#f4f0e6'); const f = Math.sin(t * 4) * 2; R(sx + 6 + f, sy - 18, 4, 14, '#d22b2b'); R(sx + 8 + f * 1.5, sy - 8, 3, 6, '#d22b2b'); }
      else for(let i = 0; i < 2; i++) R(sx - 12, sy - 24 + i * 10, 24, 3, '#8a5a2a');
      R(sx - 14, sy - 2, 28, 3, '#d8d4c8');
    } else if(e.kind === 'flap'){ // a door with a dog flap, the flap swinging
      R(sx - 12, sy - 40, 24, 40, '#6a3a1a'); R(sx - 10, sy - 38, 20, 16, '#7a4a28'); G.circ(sx + 8, sy - 20, 2, '#d8b060');
      R(sx - 7, sy - 14, 14, 13, '#3a2010'); if(open){ R(sx - 6, sy - 13, 12, 12, '#ffe9a0'); const sw = Math.round(Math.sin(t * 6) * 3); R(sx - 6, sy - 13, 12, 3 + Math.abs(sw), '#8a8a8a'); } else R(sx - 6, sy - 13, 12, 12, '#555');
    } else if(e.kind === 'vent'){ // an air vent, its grille hanging off one screw
      R(sx - 9, sy - 16, 18, 15, '#5a5a5e'); R(sx - 7, sy - 14, 14, 11, open ? '#1a1a1a' : '#888');
      if(open){ c.save(); c.translate(sx - 7, sy - 14); c.rotate(.5 + Math.sin(t * 3) * .08); R(0, 0, 14, 11, '#a8a8ac'); for(let i = 2; i < 11; i += 3) R(1, i, 12, 1, '#6a6a6e'); c.restore(); }
      else for(let i = -12; i < -3; i += 3) R(sx - 7, sy + i, 14, 1, '#6a6a6e');
    } else { // a little hatch in the wall
      R(sx - 10, sy - 18, 20, 17, '#3a4a5a'); R(sx - 8, sy - 16, 16, 15, open ? '#ffe9a0' : '#2a2a2a'); if(open) R(sx - 8, sy - 16, 3, 15, '#5a6a7a'); px('STAFF', sx, sy - 20, 3, '#fff', 'center');
    }
    if(glow){ c.fillStyle = glow; c.beginPath(); c.arc(sx, sy - (e.kind === 'flap' ? 8 : 12), 13, 0, 7); c.fill(); if(Math.floor(t * 3) % 3 === 0) R(sx + 9, sy - 26, 2, 2, '#fff'); }
    c.restore();
  }
  function drawExit(e, sx, sy){
    if(def.exitArt && def.exitArt(G, e, sx, sy, t)) return;
    // the finishing post: a tall pole with a paw-print flag, and the way out beside it
    R(sx + 6, sy - 150, 3, 150, '#d8d8d8'); G.circ(sx + 7, sy - 152, 3, '#ffd23f');
    const fy = done ? Math.min(sy - 12, sy - 140 + clearT * 120) : sy - 140;
    R(sx + 9, fy, 18, 12, '#d22b2b'); G.circ(sx + 18, fy + 7, 2, '#fff'); for(const [a, b] of [[-3, -3], [0, -4], [3, -3]]) R(sx + 18 + a, fy + 6 + b, 1, 1, '#fff');
    R(sx + 2, sy - 4, 11, 4, '#888');
    R(sx + 30, sy - 40, 30, 40, '#2a3a2a'); R(sx + 33, sy - 37, 24, 37, '#1a1a1a'); R(sx + 30, sy - 50, 30, 10, '#2f8f5a'); px(e.label || 'EXIT', sx + 45, sy - 42, 5, '#fff', 'center');
  }

  // a secret doorway's jar or box, headbutted: the doorway appears
  function reveal(){ for(const e of ents) if(e.t === 'warp' && e.hidden){ e.hidden = false; e.pop = 1; addParts(e.x, e.y - 10, '#ffd23f', 14, 160); sfx('zoom'); say(REVEAL_SAY[e.kind] || 'A SECRET WAY IN!'); } }
  // back from the bonus round: through the same doorway, now closed behind him
  function back(){ if(!warping) return; warping.e.used = true; warping = null; dog.vx = 0; dog.vy = 0; dog.safe = 1.5; for(const k in keys) keys[k] = false; }
  return {
    update, draw, input, respawn, back, get warping(){ return !!warping; },
    get time(){ return timeLeft; }, set time(v){ timeLeft = v; },
    get done(){ return done; }, get clearT(){ return clearT; },
    _test: { dog, ents, plats, get g(){ return g; }, def, L, get dead(){ return dead; }, jump: (x, y) => { dog.x = x * TS + 8; dog.y = y * TS; dog.vx = 0; dog.vy = 0; } },
  };
}
