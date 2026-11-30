/*
  "Muddy on the Loose!": the arcade game. Muddy the cocker spaniel escapes from Protein Studios and makes his way,
  level by level, all the way home to Forest Hill: five worlds of platform levels, with bonus games in other
  arcade styles hidden in them (behind secret little doorways) (a Donkey Kong pizzeria, Asteroids in Tesco, Snake at Troy Bar, Pac-Man at Shoreditch
  House, Tetris at rush hour, a bus-roof runner) and the armchair at the end.

  This file is the game shell: title screen, world and level cards, lives and score, the HUD, tallies, the ending.
  The levels and games themselves live in ./muddy/.
  The hallway's arcade cabinet (hall.js) and the standalone page both drive it through makeGame(beep, onPoints);
  onPoints(n) gets the game points earned since it was last called (after each level, and at the end).
    input(kind, down): 'left' 'right' 'up' 'down' 'jump' 'bark' 'start'
*/
import { W, H, HUD, DOG, TITLE, drawMuddy, gfx, bigText, PIXEL_FONT, COMMON } from './muddy/gfx.js';
import { platform } from './muddy/platform.js';
import { W1, W2, W3 } from './muddy/levels1.js';
import { W4, W5 } from './muddy/levels2.js';
import * as kong from './muddy/kong.js';
import * as aster from './muddy/aster.js';
import * as snake from './muddy/snake.js';
import * as pac from './muddy/pac.js';
import * as tetris from './muddy/tetris.js';
import * as bus from './muddy/bus.js';
export { DOG, TITLE, drawMuddy };

const WORLDS = ['PROTEIN STUDIOS', 'THE EVENT SPACES', 'SHOREDITCH', 'THE CITY', 'THE WAY HOME'];
const lv = (list, id) => list.find(d => d.id === id);
const arc = (mod, name, sub, how) => ({ arcade: mod, name, sub, how, bonus: true });
const HOW = {
  oat: ['EAT AS MUCH AS YOU CAN', 'BEFORE THE TIME RUNS OUT'],
  eye: ['HOP BETWEEN THE PODS', 'GRAB THE TREATS IN THE SKY'],
  washing: ['JUMP INTO A WALL,', 'THEN JUMP AGAIN TO GO HIGHER', 'GRAB ALL THE SOCKS!'],
};
/* the whole run, in order: [world, stage] */
export const STAGES = [
  ...['office', 'meeting', 'library', 'kitchen', 'newoffice'].map(id => [0, lv(W1, id)]),
  ...['studio1', 'studio2', 'fashion', 'news', 'party'].map(id => [1, lv(W2, id)]),
  ...['newinnyard', 'cowling', 'flyinghorse', 'barleymow', 'boxpark'].map(id => [2, lv(W3, id)]),
  ...['bricklane', 'liverpoolst', 'tube'].map(id => [3, lv(W4, id)]),
  ...['bigben', 'hydepark', 'underground', 'southstreets', 'southparks', 'home'].map(id => [4, lv(W5, id)]),
];
/* the bonus rounds: not on the way, but hidden in the levels behind a little doorway (an open window, a dog flap, an
   air vent, a hatch: up somewhere hard to reach, or not there at all until the right jar or box is headbutted). Each
   has an extra life or two hidden in it (a sock). `host` is the level the doorway's in (see the levels' L.warp calls);
   `ups`, how many socks there are to find. In this order, they're the bonus-rounds-only game (makeGame(…, { bonus: true })). */
export const BONUSES = [
  { id: 'oat', host: 'studio1', ups: 2, def: lv(W2, 'oat') },
  { id: 'kong', host: 'newinnyard', ups: 1, def: arc(kong, 'BONUS · PIZZA PILGRIMS', 'CLIMB TO THE GIANT PIZZA', ['← → RUN · SPACE JUMP', '↑ ↓ CLIMB THE LADDERS', 'DODGE THE DOUGH BALLS!']) },
  { id: 'aster', host: 'cowling', ups: 2, def: arc(aster, 'BONUS · TESCO EXPRESS', 'EAT THE GOOD STUFF', ['← → TURN · ↑ GO', 'SPACE OR X: BARK', 'CHOCOLATE, GRAPES & ONIONS ARE BAD!']) },
  { id: 'snake', host: 'barleymow', ups: 1, def: arc(snake, 'BONUS · TROY BAR', 'THE JERK CHICKEN CONGA', ['ARROWS TO STEER', 'EACH PLATE ADDS A DANCER', "DON'T BUMP INTO THE LINE"]) },
  { id: 'pac', host: 'bricklane', ups: 1, def: arc(pac, 'BONUS · SHOREDITCH HOUSE', 'MEMBERS ONLY', ['ARROWS TO SNEAK ROUND', 'CHAMPAGNE: CHASE THE BOUNCERS!', "DON'T GET SPOTTED"]) },
  { id: 'tetris', host: 'liverpoolst', ups: 2, def: arc(tetris, 'BONUS · RUSH HOUR', 'PACK THE 08:12', ['← → MOVE · ↑ TURN', '↓ DROP · X SLAM', 'FULL ROWS DEPART']) },
  { id: 'eye', host: 'bigben', ups: 1, def: lv(W5, 'eye') },
  { id: 'bus', host: 'southstreets', ups: 2, def: arc(bus, 'BONUS · THE BUS RIDE', 'ON THE ROOF OF THE 176', ['SPACE JUMP · ↓ DUCK', '← → SHUFFLE ALONG', 'MIND THE LOW BRIDGES!']) },
  { id: 'washing', host: 'southparks', ups: 2, def: lv(W5, 'washing') },
];
for(const b of BONUSES) b.def.bonusId = b.id;
// level numbers within each world ("2-3"); bonuses don't take a number
{ const n = [0, 0, 0, 0, 0]; for(const s of STAGES){ if(!s[1].bonus) s[2] = `${s[0] + 1}-${++n[s[0]]}`; } }
const DEMO = ['office', 'studio1', 'fashion', 'newinnyard', 'bricklane', 'hydepark', 'party', 'southstreets'].map(id => STAGES.find(s => s[1].id === id)[1]);

export function makeGame(beep, onOver, opts = {}){
  const practice = !!opts.bonus; // (the bonus rounds on their own, one after another)
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
  const G = gfx(c), { R, px, panel } = G;
  let best = 0, furthest = 0;
  try{ best = +localStorage.getItem('upbyere-muddy-best') || 0; furthest = Math.min(4, +localStorage.getItem('upbyere-muddy-world') || 0); }catch(e){}
  let state = 'attract', stateT = 0, t = 0, demo = true, si = 0, lap = 0, score = 0, lives = 3, foodN = 0, pick = 0, scene = null, stage = null;
  let msg = '', msgT = 0, flashT = 0, tally = [], ending = null, food0 = 0, paid = 0;
  let host = null, bi = 0, upsFound = 0; // (in a bonus round: the level to go back to; in practice: which round)
  // the hallway gets its share as you go: after every level and bonus, and whatever's left at the end
  const payout = () => { const d = score - paid; paid = score; if(d > 0) try{ onOver(d); }catch(e){} };
  const keys = { left: false, right: false, up: false, down: false, jump: false };
  const env = {
    G, c, keys, get demo(){ return demo; }, get lap(){ return lap; }, power: null,
    sfx: k => { if(!demo) beep(k); },
    addScore(n){ if(!demo) score += n; },
    eat(){ if(demo) return; foodN++; if(foodN % 100 === 0){ env.life(); env.say('100 TREATS! 1UP'); } },
    life(){ if(demo) return; lives = Math.min(9, lives + 1); beep('clear'); if(stage && stage.bonus) upsFound++; },
    say(m){ msg = m; msgT = 1.6; },
    flash(){ flashT = .12; },
    died(why){
      if(demo){ setTimeout(() => { if(demo) startDemo(); }, 600); return; }
      if(stage.bonus){ finishBonus([why === 'time' ? "TIME'S UP!" : why === 'fell' ? 'WHOOPS!' : 'CAUGHT!', `${stage.id === 'washing' ? 'SOCKS' : 'TREATS'} ×${foodN - food0}`]); return; }
      env.power = null; lives--; state = 'caught'; stateT = 0;
      msg = why === 'fell' ? 'OOPS!' : why === 'time' ? "TIME'S UP!" : why === 'ticket' ? 'NO TICKET!' : why === 'car' ? 'HONK!' : why === 'train' ? 'WHOOSH!' : why === 'poison' ? 'YUCK!' : why === 'steam' ? 'TOO HOT!' : why === 'bouncer' ? 'NOT TONIGHT!' : 'CAUGHT!'; msgT = 1.6;
    },
    clear(info){
      if(demo){ setTimeout(() => { if(demo) startDemo(); }, 800); return; }
      if(stage.final){ startEnding(); return; }
      tally = [];
      if(info.height) tally.push(['FINISHING POST', info.height]);
      if(info.time) tally.push([`TIME ${info.time} × 10`, info.time * 10]);
      if(info.gold) tally.push(['GOLDEN BONE', 0]);
      for(const [, p] of tally) score += p;
      state = 'clear'; stateT = 0; payout();
    },
    done(summary){ if(!demo) finishBonus(summary.lines, 1.2); },
    // through a secret doorway into a bonus round; the level waits, just as it was, to come back to
    warp(id){ if(demo) return; const b = BONUSES.find(b => b.id === id); if(!b) return; host = { scene, stage }; load(b.def); state = 'intro'; stateT = 0; beep('start'); },
  };
  function finishBonus(lines, delay = 0){ const b = BONUSES.find(b => b.id === stage.bonusId); tally = [...lines, b ? `SOCKS FOUND ${Math.min(upsFound, b.ups)} OF ${b.ups}` + (upsFound ? ' · 1UP!' : '') : ''].filter(Boolean).map(l => [l, null]); state = 'clear'; stateT = -delay; setTimeout(payout, 0); }

  /* ----- getting a stage going ----- */
  function load(def){
    stage = def; food0 = foodN; upsFound = 0; for(const k in keys) keys[k] = false;
    scene = def.arcade ? def.arcade.create(env) : platform(env, def);
  }
  function startDemo(){ demo = true; lap = 0; env.power = null; load(DEMO[Math.floor(Math.random() * DEMO.length)]); state = 'attract'; stateT = 0; }
  function startGame(world = 0){ demo = false; score = 0; paid = 0; lives = 3; foodN = 0; lap = 0; env.power = null; host = null; beep('start');
    try{ const spare = Math.min(3, +localStorage.getItem('upbyere-muddy-1up') || 0); if(spare && !practice){ lives += spare; localStorage.setItem('upbyere-muddy-1up', '0'); setTimeout(() => env.say(spare > 1 ? `+${spare} LIVES FROM THE VENDING MACHINE!` : '+1 LIFE FROM THE VENDING MACHINE!'), 600); } }catch(e){} /* (spare lives from the office vending machine) */
    if(practice){ bi = 0; load(BONUSES[0].def); state = 'intro'; stateT = 0; return; } si = STAGES.findIndex(s => s[0] === world); intro(); }
  function intro(){ load(STAGES[si][1]); state = 'intro'; stateT = 0; }
  // after a level or a bonus round: back through the doorway to the level it was in, or on to the next one
  function advance(){
    if(practice){ bi++; if(bi >= BONUSES.length){ gameOver(); return; } load(BONUSES[bi].def); state = 'intro'; stateT = 0; return; }
    if(host){ scene = host.scene; stage = host.stage; host = null; scene.back(); state = 'play'; stateT = 0; env.say('BACK AGAIN!'); return; }
    next();
  }
  function next(){
    si++;
    if(si >= STAGES.length){ si = 0; lap++; }
    const w = STAGES[si][0]; if(w > furthest){ furthest = w; try{ localStorage.setItem('upbyere-muddy-world', furthest); }catch(e){} }
    intro();
  }
  /* a game in progress is kept for the session: walk away from the cabinet (into a meeting, say) and you can carry on
     from the start of the level you were on, with your score and lives, when you come back */
  const SAVE = 'upbyere-muddy-save';
  let saved = null; try{ saved = JSON.parse(sessionStorage.getItem(SAVE) || 'null'); }catch(e){}
  if(saved && !(saved.si < STAGES.length)) saved = null; // (from before the levels changed)
  function keep(){ if(practice) return; const at = state === 'clear' && !host ? (si + 1) % STAGES.length : si; saved = { si: at, lap: at === 0 && state === 'clear' ? lap + 1 : lap, score, lives, foodN, power: env.power }; try{ sessionStorage.setItem(SAVE, JSON.stringify(saved)); }catch(e){} }
  function forget(){ saved = null; try{ sessionStorage.removeItem(SAVE); }catch(e){} }
  function resume(){ const g = saved; forget(); demo = false; si = g.si; lap = g.lap; score = paid = g.score; lives = g.lives; foodN = g.foodN; env.power = g.power || null; beep('start'); intro(); }
  const saveBest = () => { if(score > best){ best = score; try{ localStorage.setItem('upbyere-muddy-best', best); }catch(e){} } };
  function gameOver(){ state = 'over'; stateT = 0; saveBest(); payout(); forget(); }

  function input(kind, down){
    if(kind === 'start') kind = 'jump';
    if(kind in keys) keys[kind] = down;
    if(state === 'attract'){
      if(!down) return;
      if(saved && !practice){ if(kind === 'jump' || kind === 'bark') resume(); else if(kind === 'down') forget(); return; }
      if(kind === 'left' && furthest) pick = (pick + furthest) % (furthest + 1);
      else if(kind === 'right' && furthest) pick = (pick + 1) % (furthest + 1);
      else if(kind === 'jump' || kind === 'bark') startGame(pick);
      return;
    }
    if(state === 'over'){ if(down && stateT > 1 && (kind === 'jump' || kind === 'bark')){ const w = STAGES[si][0]; startGame(practice ? 0 : w); } return; }
    if(state === 'ending'){ if(down && ending && ending.t > 12 && (kind === 'jump' || kind === 'bark')){ si = STAGES.length - 1; ending = null; next(); } return; }
    if(state === 'intro'){ if(down && stateT > .6 && (kind === 'jump' || kind === 'bark')) state = 'play'; if(state !== 'play') return; }
    if(state === 'clear' && down && stateT > 1.2 && (kind === 'jump' || kind === 'bark')){ advance(); return; }
    if(state === 'play' && scene) scene.input(kind, down);
  }
  function setAttract(){
    if(!demo && ['play', 'intro', 'caught', 'clear'].includes(state)){ saveBest(); payout(); if(lives > 0) keep(); }
    host = null;
    startDemo(); for(const k in keys) keys[k] = false;
  }

  /* ----- the frame ----- */
  function update(dt){
    dt = Math.min(dt, .05); t += dt; stateT += dt; msgT -= dt; if(msgT <= 0) msg = ''; flashT = Math.max(0, flashT - dt);
    if(!scene) startDemo();
    if(state === 'attract' || state === 'play'){ scene.update(dt); if(state === 'attract' && stateT > 45) startDemo(); }
    else if(state === 'clear' && !stage.arcade) scene.update(dt); // walking off through the exit
    else if(state === 'clear' && stage.arcade && stateT < 0) scene.update(dt);
    if(state === 'intro' && stateT > (stage.how ? 3.4 : 2.2)) { state = 'play'; stateT = 0; }
    if(state === 'caught' && stateT > 1.6){ if(lives <= 0) gameOver(); else { state = 'play'; scene.respawn(); } }
    if(state === 'clear' && stateT > 4.2) advance();
    if(state === 'ending') ending.t += dt;
    draw();
  }
  function draw(){
    if(state === 'ending'){ drawEnding(); scan(); return; }
    scene.draw(state === 'caught');
    if(flashT > 0) R(0, 0, W, H, 'rgba(255,255,255,.7)');
    if(state === 'attract'){ R(0, 0, W, HUD, '#120a06'); px('HI ' + String(best).padStart(7, '0'), W / 2, 11, 6, '#9ad8ff', 'center'); } else hud();
    if(msg && (state === 'play' || state === 'caught' || state === 'clear')) bigText(c, msg, W / 2, 84, msg.length > 14 ? 13 : 20, { rotate: -.03 });
    screens(); scan();
  }
  const scan = () => { for(let y = 0; y < H; y += 2) R(0, y, W, 1, 'rgba(0,0,0,.1)'); };
  function hud(){
    R(0, 0, W, HUD, '#120a06');
    px(String(score).padStart(7, '0'), 4, 11, 6, '#fff');
    G.food('kale', 64, 8); px('×' + foodN, 72, 11, 5, '#ffd23f');
    for(const [a, b] of [[0, 3], [3, 1], [6, 1], [9, 3]]) R(108 + a, 2 + b, 2, 3, DOG.tan); R(110, 8, 7, 5, DOG.tan); R(109, 9, 9, 3, DOG.tan); px('×' + lives, 122, 11, 5, '#fff');
    if(env.power === 'ball'){ G.circ(150, 8, 4, '#d8f03a'); R(148, 6, 2, 1, '#fff'); }
    px(stage && stage.bonus ? 'BONUS' : STAGES[si] && STAGES[si][2] || '', 196, 11, 6, '#9ad8ff', 'center');
    const tl = scene && scene.time !== undefined ? scene.time : 0;
    px(String(Math.ceil(tl)).padStart(3, '0'), W - 4, 11, 6, tl < 20 ? '#ff5a3c' : '#fff', 'right');
  }
  function screens(){
    if(state === 'attract'){
      panel(24, 30, 272, 156);
      drawMuddy(c, 76, 150, .5, { phase: t * 12, outline: 3 });
      bigText(c, TITLE[0], 196, 74, 34, { rotate: -.05, top: '#ffe2b8', bottom: '#c9783e' });
      bigText(c, TITLE[1], 196, 102, 18, { rotate: -.05 });
      if(practice){ px('THE BONUS ROUNDS', 196, 122, 6, '#ff9ad0', 'center'); px(`ALL ${BONUSES.length}, ONE AFTER ANOTHER`, 196, 134, 5, '#fff', 'center'); if(Math.floor(t * 2) % 2) px('PRESS SPACE OR TAP', 196, 162, 6, '#ffd23f', 'center'); return; }
      px("EAT. RUN. DON'T GET", 196, 122, 6, '#fff', 'center'); px('PUT ON A LEAD!', 196, 132, 6, '#fff', 'center');
      if(saved){ const st = STAGES[saved.si]; px(`CONTINUE ${st[1].bonus ? 'BONUS' : st[2]} · ${saved.score}`, 196, 148, 5, '#9ad8ff', 'center'); if(Math.floor(t * 2) % 2) px('SPACE TO CARRY ON', 196, 160, 6, '#ffd23f', 'center'); px('↓ FOR A NEW GAME', 196, 170, 4, '#fff', 'center'); }
      else { if(furthest) px(`◀ WORLD ${pick + 1} ▶`, 196, 148, 6, '#9ad8ff', 'center');
      if(Math.floor(t * 2) % 2) px('PRESS SPACE OR TAP', 196, 162, 6, '#ffd23f', 'center'); }
      if(!saved) px('HI ' + String(best).padStart(7, '0'), 196, 176, 5, '#9ad8ff', 'center');
    }
    if(state === 'intro'){
      R(0, HUD, W, H - HUD, 'rgba(18,10,6,.84)');
      const def = stage, [w, , num] = STAGES[si];
      const first = !def.bonus && STAGES.findIndex(s => s[0] === w) === si;
      if(first) px(`WORLD ${w + 1} · ${WORLDS[w]}`, W / 2, 56, 6, '#ffd23f', 'center');
      px(def.bonus ? 'BONUS LEVEL' : `LEVEL ${num}` + (lap ? ` · LAP ${lap + 1}` : ''), W / 2, 80, 7, '#9ad8ff', 'center');
      const nm = def.name.replace('BONUS · ', '');
      bigText(c, nm, W / 2, 112, nm.length > 16 ? 15 : 20);
      if(def.sub) px(def.sub, W / 2, 132, 5, '#fff', 'center');
      const how = def.how || HOW[def.id];
      if(how) how.forEach((l, i) => px(l, W / 2, 154 + i * 11, 5, '#ffd23f', 'center'));
      else px('LIVES ×' + lives, W / 2, 166, 6, '#ffd23f', 'center');
      if(def.bonus) px(practice ? `BONUS ${bi + 1} OF ${BONUSES.length} · A SOCK OR TWO HIDDEN IN HERE` : 'A SOCK OR TWO HIDDEN IN HERE: 1UP!', W / 2, 196, 4, '#ff9ad0', 'center');
      if(stateT > .6 && Math.floor(t * 2) % 2) px('SPACE TO GO', W / 2, 212, 5, '#9ad8ff', 'center');
    }
    if(state === 'clear' && stateT >= 0){
      panel(40, 60, 240, 120);
      bigText(c, stage.bonus ? 'BONUS OVER!' : 'LEVEL CLEAR!', W / 2, 88, 20);
      tally.forEach(([l, p], i) => { const y = 112 + i * 13; if(stateT < .3 + i * .4) return; if(p === null) px(l, W / 2, y, 5, '#fff', 'center'); else { px(l, 60, y, 5, '#fff'); px(p ? '+' + p : '✓', 260, y, 5, '#ffd23f', 'right'); } });
      px('SCORE ' + score, W / 2, 168, 6, '#9ad8ff', 'center');
    }
    if(state === 'over' && practice){
      panel(36, 54, 248, 124);
      bigText(c, 'ALL DONE!', W / 2, 92, 24);
      px('EVERY BONUS ROUND, IN ORDER.', W / 2, 112, 6, '#fff', 'center');
      px('SCORE ' + score + (score >= best && score > 0 ? '  NEW BEST!' : ''), W / 2, 132, 6, '#ffd23f', 'center');
      px('LIVES ×' + lives, W / 2, 146, 5, '#9ad8ff', 'center');
      if(stateT > 1 && Math.floor(t * 2) % 2) px('SPACE TO PLAY THEM AGAIN', W / 2, 166, 5, '#fff', 'center');
    }
    else if(state === 'over'){
      panel(36, 54, 248, 124);
      bigText(c, 'ON THE LEAD!', W / 2, 92, 24, { top: '#ffb0a0', bottom: '#ff5a3c' });
      px("MUDDY'S BACK AT HIS DESK.", W / 2, 112, 6, '#fff', 'center');
      px('SCORE ' + score + (score >= best && score > 0 ? '  NEW BEST!' : ''), W / 2, 132, 6, '#ffd23f', 'center');
      px(foodN + ' THINGS EATEN', W / 2, 146, 5, '#9ad8ff', 'center');
      if(stateT > 1 && Math.floor(t * 2) % 2) px(`SPACE: TRY WORLD ${STAGES[si][0] + 1} AGAIN`, W / 2, 166, 5, '#fff', 'center');
    }
  }

  /* ----- the ending: home in Forest Hill. In through the door, over to his armchair, three turns, and sleep. ----- */
  function startEnding(){ forget(); state = 'ending'; ending = { t: 0 }; score += 10000; saveBest(); beep('clear'); payout(); }
  function drawEnding(){
    const e = ending, T = e.t, FLOOR = 196;
    // the living room in Forest Hill: dark teal walls, a wooden floor, the big bay window, Chesney the cheese plant, the TV on its chest, his chair and the lamp
    R(0, 0, W, H, '#1d4441'); for(let x = 0; x < W; x += 40) R(x, 0, 1, FLOOR - 20, '#183a37');
    R(0, FLOOR - 8, W, 8, '#e8e2d0'); R(0, FLOOR, W, H - FLOOR, '#8a5a34'); for(let y = FLOOR; y < H; y += 6){ R(0, y, W, 1, '#7a4c2a'); for(let x = (y * 7) % 48; x < W; x += 48) R(x, y, 1, 6, '#6a4224'); }
    // the bay window: three tall sashes, the side ones angled away, nearly floor to ceiling
    R(108, 12, 104, 176, '#16302e');
    const poly = (pts, col) => { c.fillStyle = col; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.fill(); };
    for(const s of [-1, 1]){ const o = s < 0 ? 112 : 208, in_ = s < 0 ? 130 : 190;
      poly([[o, 22], [in_, 16], [in_, 184], [o, 180]], '#e8e2d0'); poly([[o + s * -3, 26], [in_ - s * 3, 21], [in_ - s * 3, 180], [o + s * -3, 176]], '#121a34');
      c.strokeStyle = '#e8e2d0'; c.lineWidth = 2; for(const k of [.32, .6]){ c.beginPath(); c.moveTo(o, 22 + k * 158); c.lineTo(in_, 16 + k * 168); c.stroke(); } }
    R(130, 16, 60, 168, '#e8e2d0'); R(133, 19, 54, 162, '#1a2446'); R(159, 19, 2, 162, '#e8e2d0'); for(const y of [66, 112]) R(133, y, 54, 2, '#e8e2d0');
    G.circ(176, 40, 7, '#f4f0d8'); for(let i = 0; i < 14; i++) R(118 + (i * 29) % 86, 26 + (i * 37) % 140, 1, 1, '#fff');
    R(106, 182, 108, 6, '#e8e2d0'); R(106, 187, 108, 1, '#b8b2a0');
    R(94, 8, 132, 4, '#6a6458'); for(const cx of [96, 210]){ R(cx, 12, 14, 178, '#bdb5a5'); for(let i = 2; i < 14; i += 4) R(cx + i, 12, 1, 178, '#a8a090'); }
    // the big square wooden chest, the TV on top
    const CT = FLOOR - 60; R(4, CT, 62, 60, '#7a4a26'); R(2, CT, 66, 4, '#9a6234'); for(const y of [CT + 20, CT + 40]) R(4, y, 62, 2, '#5a3418'); for(const x of [6, 62]) R(x, CT + 4, 2, 56, '#6a3e1e'); R(28, CT + 28, 14, 4, '#c8a040'); R(30, CT + 29, 10, 2, '#8a6a20');
    R(10, CT - 36, 50, 34, '#111'); R(13, CT - 33, 44, 28, '#1a2a3a'); c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.moveTo(13, CT - 33); c.lineTo(36, CT - 33); c.lineTo(13, CT - 12); c.fill(); R(31, CT - 2, 8, 2, '#111'); R(25, CT - 1, 20, 1, '#222');
    // Chesney, the big cheese plant, in his green pot
    c.strokeStyle = '#3a6a2a'; c.lineWidth = 2;
    const LEAVES = [[72, 120, 16, -.6], [96, 108, 18, .5], [80, 86, 17, -.3], [104, 78, 15, .8], [66, 96, 13, -1], [90, 136, 13, .3], [86, 62, 14, 0]];
    for(const [x, y] of LEAVES){ c.beginPath(); c.moveTo(85, FLOOR - 24); c.quadraticCurveTo(85, y + 20, x, y); c.stroke(); }
    for(const [x, y, r, a] of LEAVES){ const sw = Math.sin(T * .8 + x) * .03;
      c.save(); c.translate(x, y); c.rotate(a + sw); c.fillStyle = '#2f7a3a'; c.beginPath(); c.ellipse(0, 0, r, r * .8, 0, 0, 7); c.fill(); c.fillStyle = '#3a8a42'; c.beginPath(); c.ellipse(-r * .2, -r * .2, r * .6, r * .45, 0, 0, 7); c.fill();
      c.strokeStyle = '#1d4441'; c.lineWidth = 1.5; for(const k of [-.6, -.2, .2, .6]){ c.beginPath(); c.moveTo(Math.cos(k * 2.2) * r * .35, Math.sin(k * 2.2) * r * .3); c.lineTo(Math.cos(k * 2.2) * r * 1.05, Math.sin(k * 2.2) * r * .85); c.stroke(); } c.restore(); }
    R(72, FLOOR - 24, 26, 24, '#2f6a4a'); R(70, FLOOR - 26, 30, 4, '#3f7a5a'); R(76, FLOOR - 14, 18, 7, '#e8e2d0'); px('CHESNEY', 85, FLOOR - 9, 3, '#2f6a4a', 'center');
    // his lamp, green too
    R(305, 74, 3, 122, '#2f5a3e'); R(299, 192, 15, 4, '#2f5a3e'); c.fillStyle = '#3f7a52'; c.beginPath(); c.moveTo(292, 74); c.lineTo(320, 74); c.lineTo(314, 56); c.lineTo(298, 56); c.fill(); R(298, 74, 16, 2, '#ffe9a0'); G.circ(306, 86, 30, 'rgba(255,230,150,.12)');
    const CX = 250; // the armchair: big, deep, oatmeal, his
    R(CX - 34, 120, 68, 64, '#a8a090'); R(CX - 30, 116, 60, 8, '#bab2a2'); R(CX - 44, 140, 14, 50, '#9c9484'); R(CX + 30, 140, 14, 50, '#9c9484'); R(CX - 46, 136, 18, 8, '#bab2a2'); R(CX + 28, 136, 18, 8, '#bab2a2');
    for(let y = 124; y < 184; y += 6) for(let x = CX - 32; x < CX + 32; x += 6) R(x + (y / 6 % 2) * 3, y, 1, 1, 'rgba(255,255,255,.12)'); // the oatmeal weave
    R(CX - 30, 160, 60, 14, '#bab2a2'); R(CX - 30, 160, 60, 2, '#cec6b6'); R(CX - 40, 190, 4, 6, '#3a2418'); R(CX + 36, 190, 4, 6, '#3a2418'); R(CX - 20, 128, 12, 4, '#cec6b6');
    // Muddy: trots in, hops up, turns three times, curls up, sleeps
    const SEAT = 160;
    let x, y, dir = 1, pose = 'run';
    if(T < 3.2){ x = -20 + (CX - 30 + 20) * (T / 3.2); y = FLOOR; }
    else if(T < 3.8){ const a = (T - 3.2) / .6; x = CX - 30 + 30 * a; y = FLOOR - (FLOOR - SEAT) * a - Math.sin(a * Math.PI) * 26; pose = 'jump'; }
    else if(T < 6){ x = CX; y = SEAT; dir = Math.floor((T - 3.8) / .37) % 2 ? -1 : 1; pose = 'turn'; }
    else { x = CX; y = SEAT; pose = 'sleep'; }
    const S = 1.8; // drawn big for the finale
    c.save(); c.translate(Math.round(x), Math.round(y)); c.scale(S, S);
    if(pose === 'sleep') curled(0, 0, T - 6); else G.dog(0, 0, { dir, ground: pose !== 'jump', run: T * 10, t: T });
    c.restore();
    if(pose === 'sleep' && T > 7) for(let i = 0; i < 3; i++){ const k = ((T - 7) * .5 + i / 3) % 1; px('Z', x + 24 + k * 30 + Math.sin(k * 8) * 3, y - 28 - k * 50, 6 + Math.round(k * 5), `rgba(255,255,255,${1 - k})`, 'center'); }
    R(0, 0, W, HUD, '#120a06'); px(String(score).padStart(7, '0'), 4, 11, 6, '#fff'); px('HOME', 196, 11, 6, '#9ad8ff', 'center');
    if(T > 8){ panel(30, 24, 260, 74); bigText(c, 'HOME AT LAST!', W / 2, 50, 20); px('GOOD BOY, MUDDY.', W / 2, 68, 6, '#fff', 'center'); px(`SCORE ${score}` + (score >= best ? '  NEW BEST!' : ''), W / 2, 84, 5, '#ffd23f', 'center'); }
    if(T > 12 && Math.floor(t * 2) % 2) px('SPACE: ESCAPE AGAIN (FASTER!)', W / 2, 230, 5, '#9ad8ff', 'center');
    if(T < .6) R(0, 0, W, H, `rgba(0,0,0,${1 - T / .6})`);
  }
  function curled(x, y, k){ // curled up asleep: nose tucked under the tail, one ear draped over, breathing slowly
    const b = Math.sin(k * 2.2) * .8;
    R(x - 13, y - 9 - b, 26, 9 + b, DOG.roan); R(x - 12, y - 10 - b, 24, 1, DOG.roan); R(x - 9, y - 9 - b, 12, 5, DOG.liver);
    for(const [a, q] of [[4, -6], [8, -4], [-2, -3], [10, -7]]) R(x + a, y + q - b, 1, 1, DOG.liver);
    R(x + 6, y - 8, 10, 7, DOG.liver); R(x + 13, y - 5, 4, 3, DOG.nose); R(x + 9, y - 8, 2, 6, DOG.white); R(x + 11, y - 6, 3, 1, '#2c1610');
    R(x + 4, y - 7, 4, 9, DOG.dark); R(x - 15, y - 5, 10, 3, DOG.white); R(x - 13, y - 4, 8, 2, DOG.roan); R(x + 1, y - 2, 6, 2, DOG.liver);
  }

  startDemo(); draw();
  return {
    canvas: cv, update, input, setAttract, get state(){ return state; },
    _test: { STAGES, get scene(){ return scene; }, get stage(){ return stage; }, get si(){ return si; }, get score(){ return score; }, get lives(){ return lives; }, env, keys,
      goDemo(i){ demo = true; si = i; lap = 0; load(STAGES[i][1]); state = 'attract'; stateT = -1e9; },
      go(i){ demo = false; si = i; score = 0; paid = 0; lives = 9; load(STAGES[i][1]); state = 'play'; stateT = 0; }, ending(){ demo = false; startEnding(); } },
  };
}
