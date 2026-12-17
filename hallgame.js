/*
  The Happy Rooms: the hallway game.
  - Shelves and side tables turn up in different places every visit, mostly along the long back corridor, with odds
    and ends on them (a rubber duck, a mug, a trophy, a desk lamp…). Knock them off with business cards (right click): the
    further away you throw from, the more it's worth (1 point right next to it, up to 50 from the far end of the hallway).
    Clear the lot and a fresh set appears.
  - 150 points: the kitchen door at the end of the corridor quietly opens. 300 points: the toilets.
  - Things you can carry: a cup of water or glass of wine (the cooler), a mug of coffee (the espresso machine), a
    beer, Ross's sandwich (the fridge). Left click drinks or eats; right click throws. Thrown full drinks splash a
    mess about; glass and china smash; the sandwich is heavy and takes out whatever's near where it lands.
  - The kitchen: espresso machine, kettle, sink, a table to sit at (E), a fridge, and shelves of cups and plates to
    knock off for points. Coffee makes you quicker and your throws harder; the fifth gives you the jitters (30 s).
  - The toilets: two cubicles (private meetings for two: knock on the cubicle door) and a wall to draw on, saved
    (in the same Cloudflare storage as the snapshots) so everyone sees it.
  Everything here is in the middle copy of the hallway (the one you're always in; see wrapX in hall.js).
*/
export function makeGame(ctx){
  const { THREE, scene, camera, paint, M, HW, L, W2, H, P, player, hallEl } = ctx;
  const rnd = Math.random, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const root = new THREE.Group(); scene.add(root);
  const fx = new THREE.Group(); scene.add(fx); // things that fly about, spills, crumbs, shards: never in the way of a throw
  let cur = root; // where add() puts things by default: the room being built, else the hallway
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = cur) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };
  const std = (color, rough = .6, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
  const FZ = L + W2; // the far wall of the back corridor
  const UNLOCK = { kitchen: 150, bathroom: 300 };

  /* ---------- a line of text at the bottom ---------- */
  const sayEl = document.createElement('div'); sayEl.className = 'hallSay'; sayEl.hidden = true; hallEl.append(sayEl);
  let sayT = null;
  function say(text, ms = 2600){ sayEl.textContent = text; sayEl.hidden = false; sayEl.classList.remove('in'); void sayEl.offsetWidth; sayEl.classList.add('in'); clearTimeout(sayT); sayT = setTimeout(() => { sayEl.hidden = true; }, ms); }

  /* ---------- points ---------- */
  // your points last the whole visit (this tab), so leaving a meeting doesn't start you again from nothing
  const SAVE = 'upbyere-hall-game'; let saved = {}; try{ saved = JSON.parse(sessionStorage.getItem(SAVE) || '{}') || {}; }catch(e){}
  let points = Math.max(0, +saved.points || 0); const unlocked = { kitchen: false, bathroom: false };
  const save = () => { try{ sessionStorage.setItem(SAVE, JSON.stringify({ points, ate: ateSandwich })); }catch(e){} };
  function score(n, label){
    points += n; save(); eotmCheck();
    ctx.showScore(points, `+${n}` + (label ? ' ' + label : ''));
    for(const k of ['kitchen', 'bathroom']) if(points >= UNLOCK[k] && !unlocked[k]) open(k);
  }

  /* ---------- the things to knock over ---------- */
  const woodTex = paint(64, 64, (c, w, h) => { c.fillStyle = '#7a4a26'; c.fillRect(0, 0, w, h); for(let i = 0; i < 40; i++){ c.fillStyle = `rgba(40,20,8,${rnd() * .25})`; c.fillRect(0, rnd() * h, w, 1 + rnd() * 2); } });
  const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: .7 }), brass = M.brass, white = std('#f3f0e6', .5);
  const mugTex = paint(128, 48, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8243a'; c.font = 'bold 13px Georgia, serif'; c.textAlign = 'center'; c.fillText("WORLD'S BEST", w / 2, 20); c.fillText('BOSS', w / 2, 38); });
  const glassM = std('#bfe3ff', .05, { transparent: true, opacity: .55 });
  const ITEMS = { // build(g) puts it together with its base at y 0; h: its height (sets the points); breaks: smashes if it lands hard
    duck:   { h: .09, build(g){ add(new THREE.SphereGeometry(.05, 8, 6).scale(1.2, .8, 1), std('#ffd21f', .4), 0, .04, 0, 0, 0, 0, g); add(new THREE.SphereGeometry(.03, 8, 6), std('#ffd21f', .4), .035, .085, 0, 0, 0, 0, g); add(new THREE.ConeGeometry(.012, .03, 6), std('#ff8a00'), .07, .085, 0, 0, 0, -Math.PI / 2, g); } },
    mug:    { h: .1, breaks: '#f3f0e6', build(g){ add(new THREE.CylinderGeometry(.04, .036, .1, 12), [new THREE.MeshStandardMaterial({ map: mugTex, roughness: .4 }), white, white], 0, .05, 0, 0, 0, 0, g); add(new THREE.TorusGeometry(.025, .008, 6, 10), white, .045, .05, 0, 0, 0, 0, g); } },
    globe:  { h: .13, breaks: '#bfe3ff', build(g){ add(new THREE.CylinderGeometry(.045, .05, .03, 10), std('#3a2416'), 0, .015, 0, 0, 0, 0, g); add(new THREE.SphereGeometry(.05, 10, 8), glassM, 0, .08, 0, 0, 0, 0, g); add(new THREE.ConeGeometry(.02, .04, 6), std('#2e7d4f'), 0, .07, 0, 0, 0, 0, g); } },
    phone:  { h: .1, build(g){ add(new THREE.BoxGeometry(.18, .06, .14), std('#c8243a', .4), 0, .03, 0, 0, 0, 0, g); add(new THREE.CapsuleGeometry(.018, .14, 3, 6), std('#c8243a', .4), 0, .085, -.02, 0, 0, Math.PI / 2, g); } },
    trophy: { h: .22, build(g){ add(new THREE.BoxGeometry(.08, .04, .08), std('#222'), 0, .02, 0, 0, 0, 0, g); add(new THREE.CylinderGeometry(.008, .008, .08, 6), brass, 0, .08, 0, 0, 0, 0, g); add(new THREE.CylinderGeometry(.05, .02, .09, 10), brass, 0, .16, 0, 0, 0, 0, g); } },
    rolodex:{ h: .14, build(g){ add(new THREE.BoxGeometry(.14, .03, .1), std('#222'), 0, .015, 0, 0, 0, 0, g); add(new THREE.CylinderGeometry(.05, .05, .1, 12, 1), std('#f1ecdf', .8), 0, .085, 0, 0, 0, Math.PI / 2, g); } },
    lamp:   { h: .36, build(g){ add(new THREE.CylinderGeometry(.06, .07, .03, 10), std('#1c5a3a', .4), 0, .015, 0, 0, 0, 0, g); add(new THREE.CylinderGeometry(.008, .008, .26, 6), brass, 0, .15, 0, 0, 0, .2, g); add(new THREE.CylinderGeometry(.03, .08, .09, 10, 1, true), std('#1c5a3a', .4, { side: THREE.DoubleSide }), -.03, .3, 0, 0, 0, 0, g); } },
    plant:  { h: .32, breaks: '#b5562a', build(g){ add(new THREE.CylinderGeometry(.07, .055, .12, 10), std('#b5562a', .8), 0, .06, 0, 0, 0, 0, g); for(let i = 0; i < 5; i++) add(new THREE.ConeGeometry(.03, .2, 4), std('#2f7a3a', .7), Math.cos(i * 1.3) * .03, .2, Math.sin(i * 1.3) * .03, Math.cos(i) * .3, 0, Math.sin(i) * .3, g); } },
    files:  { h: .28, build(g){ for(let i = 0; i < 3; i++) add(new THREE.BoxGeometry(.06, .28, .22), std(['#1b2540', '#7a1230', '#2e5a3a'][i], .7), (i - 1) * .065, .14, 0, 0, 0, (i - 1) * .04, g); } },
    vase:   { h: .3, breaks: '#2f5fa8', build(g){ add(new THREE.LatheGeometry([[0, 0], [.05, 0], [.08, .1], [.06, .22], [.04, .26], [.05, .3]].map(([r, y]) => new THREE.Vector2(r, y)), 10), std('#2f5fa8', .2), 0, 0, 0, 0, 0, 0, g); } },
    cactus: { h: .46, breaks: '#d8c7a6', build(g){ add(new THREE.CylinderGeometry(.09, .07, .14, 10), std('#d8c7a6', .8), 0, .07, 0, 0, 0, 0, g); add(new THREE.CapsuleGeometry(.045, .22, 4, 8), std('#3f7f3a', .7), 0, .3, 0, 0, 0, 0, g); add(new THREE.CapsuleGeometry(.025, .08, 3, 6), std('#3f7f3a', .7), .06, .32, 0, 0, 0, -.9, g); } },
    // the kitchen's crockery, stacked
    plate:  { h: .014, pts: 5, breaks: '#f6f3ea', build(g){ add(new THREE.CylinderGeometry(.1, .075, .014, 14), white, 0, .007, 0, 0, 0, 0, g); add(new THREE.TorusGeometry(.09, .005, 4, 16), std('#2f5fa8', .4), 0, .014, 0, Math.PI / 2, 0, 0, g); } },
    cup:    { h: .075, pts: 5, breaks: '#f6f3ea', build(g){ add(new THREE.CylinderGeometry(.04, .03, .075, 10, 1, true), std('#f6f3ea', .4, { side: THREE.DoubleSide }), 0, .0375, 0, 0, 0, 0, g); add(new THREE.CircleGeometry(.03, 10), white, 0, .001, 0, -Math.PI / 2, 0, 0, g); } },
  };
  const ptsFor = def => def.pts || (def.h < .12 ? 20 : def.h < .2 ? 15 : def.h < .34 ? 10 : 5);
  const HALL_KEYS = Object.keys(ITEMS).filter(k => k !== 'plate' && k !== 'cup');
  // where shelves and tables can go: the office says (x, z: a point on a wall; ry: turns a station to face out of it)
  const FLOOR = ctx.office.bounds;
  const SPOTS = [
    ...ctx.office.shelves.map(s => ({ ...s, b: FLOOR })),
  ];
  let stations = [], items = [], resetAt = 0;
  function placeItems(g, list, top, depth, b){
    list.forEach((name, i) => {
      const def = ITEMS[name], it = new THREE.Group(); def.build(it); flatten(it);
      const along = list.length > 1 ? (i - (list.length - 1) / 2) * (.8 / (list.length - 1)) : 0;
      g.updateMatrixWorld(true); it.position.copy(g.localToWorld(V(along + (rnd() - .5) * .04, top, depth)));
      it.rotation.y = rnd() * Math.PI * 2; root.add(it);
      const item = { g: it, name, pts: ptsFor(def), breaks: def.breaks, down: false, vel: V(0, 0, 0), spin: V(0, 0, 0), resting: true, b };
      it.traverse(o => { o.userData.item = item; }); items.push(item);
    });
  }
  // a station: shelves up a wall (mid, high and top), sometimes a side table under them; each with things on
  const SHELF_H = [1.1, 1.55, 2.0];
  // (lots of shelves and things on them: keep the number of draws down by merging what can be merged)
  function concat(list){
    const out = new THREE.BufferGeometry();
    for(const name of ['position', 'normal', 'uv']){
      const size = list[0].attributes[name].itemSize, arr = new Float32Array(list.reduce((n, g) => n + g.attributes[name].array.length, 0));
      let k = 0; for(const g of list){ arr.set(g.attributes[name].array, k); k += g.attributes[name].array.length; } out.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    out.computeBoundingSphere(); return out;
  }
  function flatten(g){ // a little group of meshes -> one mesh per material
    g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), by = new Map(), done = [];
    g.traverse(o => {
      if(!o.isMesh || Array.isArray(o.material) || !o.geometry.attributes.uv || !o.geometry.attributes.normal) return;
      const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for(const k of Object.keys(geo.attributes)) if(!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
      const m = o.material, key = [m.type, m.color && m.color.getHex(), m.roughness, m.metalness, m.map && m.map.uuid, m.transparent, m.opacity, m.side].join(); // (alike materials count as one)
      if(!by.has(key)) by.set(key, { mat: m, list: [] }); by.get(key).list.push(geo); done.push(o);
    });
    if(done.length < 2) return;
    for(const o of done) o.parent.remove(o);
    for(const { mat, list } of by.values()) g.add(new THREE.Mesh(concat(list), mat));
  }
  function shelfAt(g, top, b){
    add(new THREE.BoxGeometry(1.0, .035, .24), wood, 0, top - .018, .12, 0, 0, 0, g);
    for(const dx of [-.38, .38]) add(new THREE.BoxGeometry(.02, .02, .18), M.steel, dx, top - .06, .09, -.6, 0, 0, g);
    const n = 2 + Math.floor(rnd() * 2), names = Array.from({ length: n }, () => HALL_KEYS[Math.floor(rnd() * HALL_KEYS.length)]);
    placeItems(g, names, top, .13, b);
  }
  function makeStation(spot){
    const g = new THREE.Group(); g.position.set(spot.x, 0, spot.z); g.rotation.y = spot.ry; root.add(g); // local frame: x along the wall, z out of it
    if(spot.levels){ // a gap on one of the office's long shelves (the boards are already up): just the things to knock off
      for(const h of spot.levels) placeItems(g, Array.from({ length: 2 }, () => HALL_KEYS[Math.floor(rnd() * HALL_KEYS.length)]), h, spot.depth || .14, spot.b);
      stations.push(g); return;
    }
    const table = !spot.min && rnd() < .3;
    if(table){
      const top = .72; add(new THREE.BoxGeometry(.9, .04, .42), wood, 0, top - .02, .23, 0, 0, 0, g);
      for(const dx of [-.4, .4]) for(const dz of [.05, .4]) add(new THREE.BoxGeometry(.04, top - .04, .04), wood, dx, (top - .04) / 2, dz, 0, 0, 0, g);
      const n = 2 + Math.floor(rnd() * 2); placeItems(g, Array.from({ length: n }, () => HALL_KEYS[Math.floor(rnd() * HALL_KEYS.length)]), top, .23, spot.b);
    }
    for(const h of SHELF_H) if(h >= (spot.min || (table ? 1.5 : 0))) shelfAt(g, h, spot.b);
    flatten(g); // (the shelves and brackets: the things on them are separate, in the hallway)
    stations.push(g);
  }
  function layout(){
    for(const s of stations) root.remove(s); for(const it of items) if(!it.kitchen && !it.desk) root.remove(it.g);
    stations = []; items = items.filter(it => it.kitchen || it.desk);
    const use = ctx.touch ? SPOTS.slice().sort(() => rnd() - .5).slice(0, Math.ceil(SPOTS.length * .55)) : SPOTS; // (phones: fewer, for speed)
    for(const s of use) makeStation(s);
  }
  layout();
  // the things on the desks and cabinets (the office's own models): knock them off too. Someone tidies them back up a while later.
  const CHINA = { mug: '#f3f0e6', glass: '#bfe3ff' };
  ctx.office.ready.then(() => {
    for(const { holder, m } of ctx.office.knockables){
      const item = { g: holder, name: m, pts: 1, breaks: CHINA[m.replace(/_.*/, '')] || null, down: false, vel: V(0, 0, 0), spin: V(0, 0, 0), resting: true, b: FLOOR, desk: true,
        home: { p: holder.position.clone(), q: holder.quaternion.clone(), parent: holder.parent } };
      holder.traverse(o => { o.userData.item = item; }); items.push(item);
    }
  }).catch(() => {});
  function tidyDesks(now){
    for(const it of items){
      if(!it.desk || !it.down || !it.resting) continue;
      if(!it.downAt){ it.downAt = now; continue; }
      if(now - it.downAt < 45000) continue;
      if(!it.g.parent) it.home.parent.add(it.g);
      it.g.position.copy(it.home.p); it.g.quaternion.copy(it.home.q); it.vel.set(0, 0, 0); it.spin.set(0, 0, 0); it.down = false; it.downAt = 0;
    }
  }

  // points: how far away you threw from. 1 from right next to it, up to 50 from 20 m or more (about the length of the office).
  // Things brought down by something else falling on them: 1 each.
  const NEAR = 1, FAR = 20;
  function pointsFrom(from, at){
    if(!from) return 1;
    const d = Math.hypot(at.x - from.x, at.z - from.z), k = Math.max(0, Math.min(1, (d - NEAR) / (FAR - NEAR)));
    return Math.max(1, Math.min(50, Math.round(1 + 49 * k)));
  }
  // knock an item flying (from a card, a thrown cup or a sandwich). from: where it was thrown from (none: knocked down by something else)
  function knock(it, dir, power = 1, from = null){
    if(!it || it.down) return false;
    it.down = true; it.resting = false;
    const d = dir.clone().setY(0); if(d.lengthSq() < 1e-6) d.set(rnd() - .5, 0, rnd() - .5); d.normalize();
    it.vel.copy(d).multiplyScalar((1.2 + rnd()) * power).add(V((rnd() - .5) * .6, 1.2 + rnd(), (rnd() - .5) * .6));
    it.spin.set(d.z, 0, -d.x).multiplyScalar(6 + rnd() * 6).add(V(0, (rnd() - .5) * 6, 0));
    const pts = pointsFrom(from, it.g.position); score(pts, from ? `· ${Math.hypot(it.g.position.x - from.x, it.g.position.z - from.z).toFixed(1)} m` : '');
    ctx.blip(880, 1320, .12, .08); setTimeout(() => ctx.blip(1320, 1760, .1, .06), 90);
    if(it.above) setTimeout(() => knock(it.above, dir.clone().add(V(rnd() - .5, 0, rnd() - .5)), power * .7), 60 + rnd() * 80); // the stack on top comes down too
    return true;
  }
  const itemOf = obj => { for(let o = obj; o; o = o.parent) if(o.userData && o.userData.item) return o.userData.item; return null; };
  function onCardHit(obj, vel, from){ const it = itemOf(obj); return it ? knock(it, vel, .9 + vel.length() * .1, from || V(player.x, 0, player.z)) : false; }
  const _box = new THREE.Box3(), _q = new THREE.Quaternion();
  function updateItems(dt){
    let allDown = true, any = false;
    for(const it of items){ if(it.kitchen || it.desk) continue; any = true; if(!it.down) allDown = false; }
    tidyDesks(performance.now());
    for(const it of items){
      if(!it.down || it.resting) continue;
      it.vel.y -= 9.8 * dt;
      it.g.position.addScaledVector(it.vel, dt);
      const w = it.spin.length(); if(w > 1e-3){ _q.setFromAxisAngle(it.spin.clone().divideScalar(w), w * dt); it.g.quaternion.premultiply(_q); }
      const b = it.b, p = it.g.position; // stay in the room it's in
      if(p.x < b.x0){ p.x = b.x0; it.vel.x *= -.4; } if(p.x > b.x1){ p.x = b.x1; it.vel.x *= -.4; }
      if(p.z < b.z0){ p.z = b.z0; it.vel.z *= -.4; } if(p.z > b.z1){ p.z = b.z1; it.vel.z *= -.4; }
      _box.setFromObject(it.g);
      if(_box.min.y < 0){ // the floor
        const speed = Math.abs(it.vel.y);
        it.g.position.y -= _box.min.y;
        if(it.breaks && speed > 2.2){ smash(it.g.position.clone(), it.breaks, 7); if(it.g.parent) it.g.parent.remove(it.g); it.resting = true; continue; }
        if(speed > .8) ctx.noise(.05, 900, 400, Math.min(.25, speed * .06), 2);
        it.vel.y = -it.vel.y * .28; it.vel.x *= .6; it.vel.z *= .6; it.spin.multiplyScalar(.55);
        if(it.vel.length() < .25 && w < 1.5) it.resting = true;
      }
    }
    if(any && allDown){ if(!resetAt) resetAt = performance.now() + 9000; else if(performance.now() > resetAt){ resetAt = 0; layout(); } }
  }

  /* ---------- bits: shards, crumbs, splashes ---------- */
  const shards = [], decals = [], drops = [];
  function smash(at, color, n = 7){
    ctx.noise(.25, 5200, 2600, .3, 1.4); setTimeout(() => ctx.noise(.15, 7000, 4000, .15, 2), 40);
    const m = std(color, .25, { side: THREE.DoubleSide });
    for(let i = 0; i < n; i++){
      const g = new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(.02 + rnd() * .03, 0, rnd() * .02), V(rnd() * .02, 0, .02 + rnd() * .03)]); g.computeVertexNormals();
      const s = new THREE.Mesh(g, m); s.position.copy(at); fx.add(s);
      shards.push({ m: s, vel: V((rnd() - .5) * 2.4, 1 + rnd() * 1.6, (rnd() - .5) * 2.4), spin: V(rnd() * 12, rnd() * 12, rnd() * 12), rest: false });
    }
    while(shards.length > 220){ const o = shards.shift(); fx.remove(o.m); }
  }
  const blobTex = paint(128, 128, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; for(let i = 0; i < 14; i++){ const r = 10 + rnd() * 26, a = rnd() * 7, d = rnd() * 30; c.beginPath(); c.arc(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, r, 0, 7); c.fill(); } for(let i = 0; i < 10; i++){ const a = rnd() * 7, d = 40 + rnd() * 18; c.beginPath(); c.arc(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d, 2 + rnd() * 5, 0, 7); c.fill(); } });
  function splat(at, normal, color, size = .35){
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ color, alphaMap: blobTex, transparent: true, opacity: .9, roughness: .15, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.copy(at).addScaledVector(normal, .006); m.lookAt(at.clone().add(normal)); m.rotateZ(rnd() * 7); fx.add(m);
    decals.push(m); while(decals.length > 40) fx.remove(decals.shift());
  }
  function splash(at, normal, color, n = 14){
    splat(at, normal, color, .3 + rnd() * .2);
    ctx.noise(.3, 1400, 300, .3, .8);
    const dm = std(color, .1, { transparent: true, opacity: .85 });
    for(let i = 0; i < n; i++){
      const d = new THREE.Mesh(new THREE.SphereGeometry(.008 + rnd() * .01, 5, 4), dm); d.position.copy(at).addScaledVector(normal, .05); fx.add(d);
      drops.push({ m: d, vel: normal.clone().multiplyScalar(1 + rnd() * 1.5).add(V((rnd() - .5) * 2.5, rnd() * 2, (rnd() - .5) * 2.5)), color });
    }
  }
  function crumbs(at, n = 10){
    const cm = std('#d9b77a', .9);
    for(let i = 0; i < n; i++){
      const c = new THREE.Mesh(new THREE.BoxGeometry(.012 + rnd() * .012, .008, .012 + rnd() * .01), cm); c.position.copy(at); fx.add(c);
      shards.push({ m: c, vel: V((rnd() - .5) * 1.2, rnd() * 1.2, (rnd() - .5) * 1.2), spin: V(rnd() * 9, rnd() * 9, rnd() * 9), rest: false });
    }
    while(shards.length > 220){ const o = shards.shift(); fx.remove(o.m); }
  }
  function updateBits(dt){
    for(const s of shards){
      if(s.rest) continue;
      s.vel.y -= 9.8 * dt; s.m.position.addScaledVector(s.vel, dt);
      s.m.rotation.x += s.spin.x * dt; s.m.rotation.y += s.spin.y * dt; s.m.rotation.z += s.spin.z * dt;
      if(s.m.position.y <= .004){ s.m.position.y = .004; if(Math.abs(s.vel.y) < .6){ s.rest = true; s.m.rotation.x = 0; s.m.rotation.z = 0; } s.vel.y *= -.25; s.vel.x *= .5; s.vel.z *= .5; s.spin.multiplyScalar(.4); }
    }
    for(let i = drops.length - 1; i >= 0; i--){
      const d = drops[i]; d.vel.y -= 9.8 * dt; d.m.position.addScaledVector(d.vel, dt);
      if(d.m.position.y <= .005){ if(rnd() < .35) splat(V(d.m.position.x, 0, d.m.position.z), V(0, 1, 0), d.color, .06 + rnd() * .06); fx.remove(d.m); drops.splice(i, 1); }
    }
  }

  /* ---------- things you can hold: built at hand size, base at y 0 ---------- */
  const LIQ = { water: '#58aef0', wine: '#7a0f22', coffee: '#3b2414', beer: '#d9a23a' };
  const beerLabel = paint(128, 48, (c, w, h) => { c.fillStyle = '#f3e3b0'; c.fillRect(0, 0, w, h); c.fillStyle = '#b3122b'; c.font = 'bold 20px Georgia, serif'; c.textAlign = 'center'; c.fillText('HAPPY ALE', w / 2, 30); c.fillStyle = '#1b2540'; c.fillRect(0, 38, w, 4); });
  const postit = std('#ff8fc0', .8), postitFace = new THREE.MeshStandardMaterial({ map: paint(96, 96, (c, w, h) => { c.fillStyle = '#ff8fc0'; c.fillRect(0, 0, w, h); c.fillStyle = '#7a1040'; c.font = 'bold 30px "Comic Sans MS", "Chalkboard SE", cursive'; c.textAlign = 'center'; c.fillText('ROSS', w / 2, 46); c.font = '14px "Comic Sans MS", cursive'; c.fillText('do NOT eat!!', w / 2, 72); }), roughness: .8 });
  function buildSandwich(g, s){
    // a big triangle-cut club sandwich: bread, lettuce, tomato, ham, cheese, bread, with the post-it stuck on top
    const tri = (r, h) => { const geo = new THREE.CylinderGeometry(r, r, h, 3); geo.rotateY(Math.PI / 6); return geo; };
    const layers = [['#e8c98a', .02], ['#4fae3a', .008], ['#d63a2a', .01], ['#f2a7a0', .012], ['#ffcf3a', .006], ['#e8c98a', .02]];
    let y = 0;
    for(const [c, h] of layers){ add(tri(.11 * s, h * s), std(c, .8), 0, y + h * s / 2, 0, 0, 0, 0, g); y += h * s; }
    add(tri(.112 * s, .004 * s), std('#b9874a', .9), 0, y, 0, 0, 0, 0, g); // the crust on top
    add(new THREE.CylinderGeometry(.003, .003, .06 * s, 4), std('#e8e0c8'), 0, y + .02 * s, 0, 0, 0, 0, g); // a cocktail stick
    add(new THREE.BoxGeometry(.065, .002, .065), [postit, postit, postitFace, postit, postit, postit], .01, y + .004, .01, 0, .3, 0, g);
  }
  function build(kind){
    const g = new THREE.Group(); let liq = null, base = 0, max = 0;
    if(kind === 'water'){
      add(new THREE.CylinderGeometry(.035, .026, .085, 14, 1, true), std('#f7f5ee', .6, { side: THREE.DoubleSide }), 0, .0425, 0, 0, 0, 0, g);
      add(new THREE.CircleGeometry(.026, 14), std('#f0eee6'), 0, .002, 0, -Math.PI / 2, 0, 0, g);
      liq = add(new THREE.CylinderGeometry(.032, .026, 1, 14), std(LIQ.water, .05, { transparent: true, opacity: .8 }), 0, 0, 0, 0, 0, 0, g); base = .002; max = .075;
    }
    if(kind === 'wine'){
      const gm = std('#eef6ff', .05, { metalness: .1, transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false });
      add(new THREE.LatheGeometry([[0, .07], [.02, .072], [.032, .085], [.036, .11], [.034, .135], [.03, .152]].map(([r, y]) => new THREE.Vector2(r, y)), 16), gm, 0, 0, 0, 0, 0, 0, g);
      add(new THREE.CylinderGeometry(.0045, .0045, .066, 8), gm, 0, .037, 0, 0, 0, 0, g); add(new THREE.CylinderGeometry(.028, .03, .004, 14), gm, 0, .002, 0, 0, 0, 0, g);
      liq = add(new THREE.CylinderGeometry(.035, .018, 1, 14), std(LIQ.wine, .08, { transparent: true, opacity: .92 }), 0, 0, 0, 0, 0, 0, g); base = .074; max = .05;
    }
    if(kind === 'coffee'){
      add(new THREE.CylinderGeometry(.042, .038, .1, 14, 1, true), new THREE.MeshStandardMaterial({ map: mugTex, roughness: .4, side: THREE.DoubleSide }), 0, .05, 0, 0, 0, 0, g);
      add(new THREE.CircleGeometry(.038, 14), white, 0, .002, 0, -Math.PI / 2, 0, 0, g);
      add(new THREE.TorusGeometry(.026, .008, 6, 10), white, .048, .05, 0, 0, 0, 0, g);
      liq = add(new THREE.CylinderGeometry(.04, .038, 1, 14), std(LIQ.coffee, .15), 0, 0, 0, 0, 0, 0, g); base = .004; max = .085;
    }
    if(kind === 'beer'){
      const bm = std('#4a2a08', .15, { metalness: .1 });
      add(new THREE.CylinderGeometry(.03, .032, .17, 10), bm, 0, .085, 0, 0, 0, 0, g);
      add(new THREE.CylinderGeometry(.012, .028, .05, 10), bm, 0, .195, 0, 0, 0, 0, g);
      add(new THREE.CylinderGeometry(.013, .013, .03, 8), bm, 0, .235, 0, 0, 0, 0, g);
      add(new THREE.CylinderGeometry(.0335, .0335, .07, 10, 1, true), new THREE.MeshStandardMaterial({ map: beerLabel, roughness: .6 }), 0, .085, 0, 0, 0, 0, g);
      add(new THREE.CylinderGeometry(.015, .015, .008, 8), std('#c9a227', .3, { metalness: .6 }), 0, .253, 0, 0, 0, 0, g);
    }
    if(kind === 'sandwich') buildSandwich(g, 1);
    // lost property: things to throw about
    if(kind === 'duck'){ const y = std('#ffd21a', .35); add(new THREE.SphereGeometry(.05, 10, 8), y, 0, .045, 0, 0, 0, 0, g).scale.set(1.25, .85, 1); add(new THREE.SphereGeometry(.032, 10, 8), y, .045, .1, 0, 0, 0, 0, g); add(new THREE.ConeGeometry(.014, .03, 6), std('#ff7a1a', .4), .085, .098, 0, 0, 0, -Math.PI / 2, g); for(const s of [-1, 1]) add(new THREE.SphereGeometry(.005, 5, 4), std('#111'), .065, .11, s * .02, 0, 0, 0, g); add(new THREE.ConeGeometry(.025, .04, 6), y, -.065, .07, 0, 0, 0, .9, g); }
    if(kind === 'ball'){ add(new THREE.SphereGeometry(.034, 10, 8), std('#d6f03a', .8), 0, .034, 0, 0, 0, 0, g); add(new THREE.TorusGeometry(.034, .003, 4, 16), std('#f4f4ee', .6), 0, .034, 0, .5, .3, 0, g); }
    if(kind === 'trainer'){ add(new THREE.BoxGeometry(.26, .05, .095), std('#f2f0e8', .6), 0, .025, 0, 0, 0, 0, g); add(new THREE.BoxGeometry(.15, .06, .09), std('#f2f0e8', .6), -.04, .075, 0, 0, 0, 0, g); add(new THREE.BoxGeometry(.27, .015, .1), std('#d22b2b', .6), 0, .006, 0, 0, 0, 0, g); add(new THREE.BoxGeometry(.06, .02, .097), std('#1b3a8a', .5), .02, .06, 0, 0, 0, .3, g); }
    if(kind === 'chicken'){ const y = std('#f2d16b', .5); add(new THREE.CylinderGeometry(.02, .028, .22, 8), y, 0, .11, 0, 0, 0, 0, g); add(new THREE.SphereGeometry(.03, 8, 6), y, 0, .23, 0, 0, 0, 0, g); add(new THREE.ConeGeometry(.012, .04, 5), std('#ff8a1e', .4), .035, .23, 0, 0, 0, -Math.PI / 2, g); add(new THREE.BoxGeometry(.008, .03, .03), std('#e0282a', .5), 0, .262, 0, 0, 0, 0, g); for(const s of [-1, 1]) add(new THREE.CylinderGeometry(.004, .004, .06, 5), std('#ff8a1e', .4), 0, -.02, s * .012, 0, 0, 0, g); }
    if(kind === 'umbrella'){ add(new THREE.ConeGeometry(.04, .5, 8), std('#1b3a8a', .6), 0, .3, 0, Math.PI, 0, 0, g); add(new THREE.CylinderGeometry(.006, .006, .62, 5), std('#222', .4), 0, .31, 0, 0, 0, 0, g); add(new THREE.TorusGeometry(.03, .006, 5, 8, Math.PI), std('#5a3a1a', .5), .03, 0, 0, 0, 0, Math.PI, g); }
    if(kind === 'keys'){ const steel = std('#c9ccd0', .3, { metalness: .7 }), brass = std('#c9a227', .3, { metalness: .7 }); add(new THREE.TorusGeometry(.022, .003, 5, 14), steel, 0, 0, 0, 0, 0, 0, g); for(const [a, m] of [[-.5, brass], [.1, steel], [.7, brass]]){ const k = new THREE.Group(); k.rotation.z = a; g.add(k); add(new THREE.CylinderGeometry(.009, .009, .003, 10), m, 0, -.03, 0, Math.PI / 2, 0, 0, k); add(new THREE.BoxGeometry(.006, .045, .002), m, 0, -.06, 0, 0, 0, 0, k); } add(new THREE.BoxGeometry(.03, .045, .002), std('#ffd21a', .6), .03, -.04, 0, 0, 0, -.4, g); }
    if(kind === 'banana'){ const c = new THREE.CatmullRomCurve3([V(-.08, .03, 0), V(-.03, .005, 0), V(.03, .005, 0), V(.08, .035, 0)]); add(new THREE.TubeGeometry(c, 8, .018, 6), std('#f2d11a', .6), 0, 0, 0, 0, 0, 0, g); }
    if(kind === 'postit') add(new THREE.BoxGeometry(.07, .002, .07), [postit, postit, postitFace, postit, postit, postit], 0, 0, 0, 0, 0, 0, g);
    g.userData.liq = liq; g.userData.base = base; g.userData.max = max;
    return g;
  }

  /* ---------- holding things ---------- */
  let held = null; // { kind, g, level 0..1, empty, anim, tilt }
  const HAND = V(.2, -.22, -.42), MOUTH = V(.02, -.1, -.2);
  const handUI = document.createElement('div'); handUI.id = 'hallHandUI'; handUI.hidden = true; hallEl.append(handUI);
  const useBtn = document.createElement('button'); useBtn.id = 'hallUseBtn'; useBtn.hidden = true; hallEl.append(useBtn);
  useBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); consume(); });
  const JUNK = { duck: 'Rubber duck', ball: 'Tennis ball', trainer: 'One left trainer', chicken: 'Rubber chicken', umbrella: 'Broken umbrella', banana: 'A banana (lost?)', keys: 'A bunch of keys' };
  const vessel = k => k === 'coffee' ? 'mug' : k === 'wine' ? 'glass' : k === 'beer' ? 'bottle' : 'cup';
  function verb(){ if(!held) return ''; if(held.kind === 'sandwich') return 'Eat'; if(held.kind === 'postit' || held.empty) return ''; return 'Drink'; }
  function refreshUI(){
    const v = verb(), what = held ? (JUNK[held.kind] ? JUNK[held.kind] : held.kind === 'postit' ? "Ross's post-it" : held.empty ? `Empty ${vessel(held.kind)}` : held.drink === 'water' && held.kind !== 'water' ? `A ${vessel(held.kind)} of water` : { water: 'Cup of water', wine: 'Glass of red', coffee: 'Coffee', beer: 'Happy Ale', sandwich: "Ross's sandwich", postit: "Ross's post-it" }[held.kind]) : '';
    handUI.hidden = !held; handUI.textContent = held ? `${what} · ${v ? (ctx.touch ? `${v} button` : `left click or E to ${v.toLowerCase()}`) + ' · ' : ''}${ctx.touch ? 'tap to throw' : 'right click or G to throw'}` : '';
    useBtn.hidden = !(held && v && ctx.touch); useBtn.textContent = v;
  }
  function hold(kind, from){
    if(held) dropHeld();
    if(!kind) return false;
    const g = build(kind); fx.add(g);
    held = { kind, g, level: 1, empty: kind === 'postit' || !!JUNK[kind], anim: from ? { t: 0, dur: .45, from: from.clone() } : null, tilt: 0 };
    setLevel(1); refreshUI(); placeHeld(0);
    return true;
  }
  function setLevel(lv){ if(!held) return; held.level = lv; const u = held.g.userData; if(u.liq){ u.liq.visible = lv > .01; u.liq.scale.y = Math.max(.001, u.max * lv); u.liq.position.y = u.base + u.max * lv / 2; } }
  function dropHeld(){ if(held){ fx.remove(held.g); held = null; refreshUI(); } }
  const _o = V(0, 0, 0), _cq = new THREE.Quaternion();
  function placeHeld(dt){
    if(!held) return;
    camera.updateMatrixWorld();
    const a = held.anim, off = HAND.clone();
    if(a && a.kind === 'drink'){ a.t += dt; const k = Math.min(1, a.t / .35), back = Math.max(0, Math.min(1, (a.t - a.dur + .35) / .35)); off.lerp(MOUTH, k * (1 - back)); if(a.t > a.dur) held.anim = null; }
    _o.copy(off).applyMatrix4(camera.matrixWorld);
    if(a && a.from){ a.t += dt; const k = Math.min(1, a.t / a.dur), e = k * k * (3 - 2 * k); _o.lerpVectors(a.from, _o, e); if(k >= 1) held.anim = null; }
    held.g.position.copy(_o);
    held.g.quaternion.copy(camera.quaternion).multiply(_cq.setFromEuler(new THREE.Euler(held.tilt, held.kind === 'postit' ? 0 : .4, 0)));
  }
  // left click: drink it or eat it
  let busy = false, ateSandwich = false, coffees = 0, jitterUntil = 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function consume(){
    if(!held || busy) return false;
    const k = held.drink || held.kind;
    if(k === 'postit' || held.empty){ say(ctx.touch ? 'Tap anywhere to throw it.' : 'Right click (or G) to throw it.'); return true; }
    busy = true;
    if(k === 'sandwich'){
      held.anim = { kind: 'drink', t: 0, dur: 2.2 };
      for(let b = 0; b < 4 && held && held.kind === 'sandwich'; b++){
        await wait(b ? 420 : 380); if(!held) break;
        held.g.scale.setScalar(Math.max(.15, 1 - (b + 1) * .22)); // a bite: smaller, and crumbs everywhere
        ctx.blip(220, 140, .08, .18); setTimeout(() => ctx.noise(.12, 1800, 900, .12, 2), 50);
        camera.updateMatrixWorld(); crumbs(V(0, -.05, -.25).applyMatrix4(camera.matrixWorld), 10);
      }
      await wait(300);
      if(held && held.kind === 'sandwich'){
        if(!ateSandwich){ ateSandwich = true; score(20, '🥪'); }
        say("Delicious. Ross is going to be furious. (You've still got his post-it.)", 3400);
        hold('postit');
      }
      busy = false; return true;
    }
    held.anim = { kind: 'drink', t: 0, dur: 1.9 };
    await wait(330);
    for(let g = 0; g < 3 && held; g++){
      ctx.gulp();
      const t0 = performance.now();
      while(held && performance.now() - t0 < 380){ const p = (g + (performance.now() - t0) / 380) / 3; held.tilt = .5 + p * 1.1; setLevel(1 - p); await wait(16); }
    }
    if(held){ setLevel(0); held.empty = true; held.drink = null; await wait(300); if(held) held.tilt = 0; effect(k); refreshUI(); }
    busy = false; return true;
  }
  function effect(k){
    const today = key => { let n = 1; try{ const d = new Date().toDateString(), c = JSON.parse(localStorage.getItem(key) || '{}'); n = c.date === d ? c.n + 1 : 1; localStorage.setItem(key, JSON.stringify({ date: d, n })); }catch(e){} return n; };
    if(k === 'water'){ const n = today('upbyere-cups'), was = window.Drunk && Drunk.level() > 0, left = window.Drunk ? Drunk.water() : 0; say(`Ahh, refreshing. Cup ${n} today.` + (was ? (left > 2 ? ` Sobering up: ${left}s to go.` : ' Feeling better!') : '')); }
    if(k === 'wine' || k === 'beer'){ today(k === 'wine' ? 'upbyere-wine' : 'upbyere-beer'); const n = window.Drunk ? Drunk.wine() : 1; say(n === 1 ? (k === 'wine' ? 'Cheers! 🍷 Very nice.' : 'Cheers! 🍺 Lovely and cold.') : n === 2 ? 'Ooh, that went down well. Maybe slow down…' : n === 3 ? "Whoa… *hic* … everything's spinning." : `*hic* … number ${n}. That's another 10 seconds.`); }
    if(k === 'coffee'){
      const drunkWas = window.Drunk && Drunk.level() > 0, drunkLeft = window.Drunk ? Drunk.water(25000) : 0; // coffee sobers you up faster than water does
      coffees++;
      if(drunkWas && coffees < 5){ say(drunkLeft > 2 ? `☕ That's sobering you up fast: ${drunkLeft}s to go.` : '☕ Ahh. Stone cold sober again.'); return; }
      if(coffees >= 5){ jitterUntil = performance.now() + 30000; say(`☕ Coffee number ${coffees}. Too much! You've got the jitters for 30 seconds.`, 3400); }
      else say(coffees === 1 ? '☕ Ahh. You feel quicker, and your throws are harder.' : coffees < 4 ? `☕ Coffee number ${coffees}. Faster still.` : "☕ Number four. Maybe that's enough…");
    }
  }
  const speedBoost = () => 1 + .15 * Math.min(coffees, 4);
  const throwBoost = () => 1 + .18 * Math.min(coffees, 4);
  const jitter = () => Math.max(0, (jitterUntil - performance.now()) / 1000);

  /* ---------- throwing what you're holding ---------- */
  const flying = [], rest = [], hitRay = new THREE.Raycaster(), _n = V(0, 0, 0);
  const targets = () => scene.children.filter(c => c !== fx && c.visible && !c.isLight);
  function throwHeld(dir){
    if(!held || busy) return false;
    if(held.kind === 'postit'){ dropHeld(); ctx.throwCard(null, { mats: [postit, postit, postitFace, postit, postit, postit], size: [.08, .003, .08] }); return true; }
    const h = held; held = null; refreshUI(); const liq = LIQ[h.drink || h.kind];
    const full = !h.empty && h.kind !== 'sandwich' && h.level > .05;
    const heavy = h.kind === 'sandwich', glass = h.kind === 'wine' || h.kind === 'beer';
    const v = dir.clone().multiplyScalar((heavy ? 8.5 : 9.5) * throwBoost()).add(V(0, 1.2, 0));
    if(h.kind === 'chicken') ctx.blip(900, 400, .25, .2); // (squawk)
    flying.push({ g: h.g, kind: h.kind, vel: v, from: V(player.x, 0, player.z), spin: V(rnd() * 8 - 4, rnd() * 8 - 4, rnd() * 8 - 4), full, heavy, glass, color: liq, age: 0 });
    ctx.noise(.25, 1800, 500, .25, 1);
    if(full) setTimeout(() => { if(!h.g.parent) return; const dm = std(liq, .1, { transparent: true, opacity: .85 }); for(let i = 0; i < 5; i++){ const d = new THREE.Mesh(new THREE.SphereGeometry(.008, 5, 4), dm); d.position.copy(h.g.position); fx.add(d); drops.push({ m: d, vel: v.clone().multiplyScalar(.7).add(V((rnd() - .5) * 1.5, rnd(), (rnd() - .5) * 1.5)), color: liq }); } }, 120);
    return true;
  }
  function updateFlying(dt){
    for(let i = flying.length - 1; i >= 0; i--){
      const f = flying[i]; f.age += dt;
      const steps = Math.ceil(dt / .016), h = dt / steps;
      let done = false;
      for(let s = 0; s < steps && !done; s++){
        f.vel.y -= 9.8 * h;
        hitRay.set(f.g.position, f.vel.clone().normalize()); hitRay.far = f.vel.length() * h + .04;
        const hit = hitRay.intersectObjects(targets(), true).find(x => x.face);
        if(!hit){ f.g.position.addScaledVector(f.vel, h); f.g.rotation.x += f.spin.x * h; f.g.rotation.y += f.spin.y * h; f.g.rotation.z += f.spin.z * h; continue; }
        const n = _n.copy(hit.face.normal).transformDirection(hit.object.matrixWorld); if(n.dot(f.vel) > 0) n.negate();
        const speed = f.vel.length();
        const it = itemOf(hit.object); if(it) knock(it, f.vel, 1.1, f.from); // knock over what it hits...
        if(ctx.physHit) ctx.physHit(hit.point, f.vel, f.heavy ? .3 : .15, { wet: f.full, kind: f.kind }); // (wet: a drink, over a computer: physics.js) // (and give a shove to whatever it hit, if it's something with a weight)
        if(f.heavy){ for(const o of items) if(!o.down && o.g.position.distanceTo(hit.point) < .75) knock(o, f.vel.clone().add(o.g.position.clone().sub(hit.point)), 1.3, f.from); crumbs(hit.point, 14); ctx.noise(.2, 400, 150, .4, 1); } // ...the sandwich takes out everything near
        if(f.full){ splash(hit.point, n.clone(), f.color); f.full = false; const u = f.g.userData; if(u.liq) u.liq.visible = false; }
        if(f.glass && speed > 2){ smash(hit.point, f.kind === 'beer' ? '#5a3a10' : '#dfefff', 9); fx.remove(f.g); flying.splice(i, 1); done = true; break; }
        f.g.position.copy(hit.point).addScaledVector(n, .03);
        const vn = n.clone().multiplyScalar(f.vel.dot(n)); f.vel.sub(vn).multiplyScalar(.55).addScaledVector(vn, f.heavy ? -.15 : f.kind === 'ball' ? -.8 : -.4);
        f.spin.set((rnd() - .5) * 14, (rnd() - .5) * 14, (rnd() - .5) * 14);
        if(f.kind === 'duck' && speed > 1) ctx.blip(1100, 700, .12, .15); else if(f.kind === 'chicken' && speed > 1) ctx.blip(700, 300, .18, .15); else if(!f.heavy) ctx.noise(.06, 2400, 1400, Math.min(.25, .05 + speed * .02), 3); // (squeak, squawk)
        if(n.y > .7 && f.vel.length() < 1.2){ // come to rest
          f.g.position.y = hit.point.y + (f.heavy ? 0 : .035); f.g.rotation.set(f.heavy ? 0 : Math.PI / 2, rnd() * 7, 0);
          rest.push(f.g); while(rest.length > 20) fx.remove(rest.shift());
          flying.splice(i, 1); done = true;
        }
      }
      if(!done && f.age > 15){ fx.remove(f.g); flying.splice(i, 1); }
    }
  }

  /* ---------- the back corridor's far wall: two plain doors, the kitchen (left) and the toilets (right) ---------- */
  const DOORS = { kitchen: -2.6, bathroom: 2.6 }, DWID = 1.0, DHT = 2.1;
  // (the office builds the walls, with the doorways in them.) Each room is built in its own frame, as if its door were in a
  // wall at z = FZ with the room going off to +z, then turned and moved to where the office says its doorway is.
  const T2 = .07; // half the office's wall thickness: the rooms' own door-side walls and drawing layers sit just inside it
  const FR = {}, DG = {};
  for(const k of ['kitchen', 'bathroom']){
    const r = ctx.office.rooms[k], g = new THREE.Group(), c = Math.cos(r.ry), s = Math.sin(r.ry), lx = DOORS[k], lz = FZ;
    g.rotation.y = r.ry; g.position.set(r.x - (lx * c + lz * s), 0, r.z - (-lx * s + lz * c)); root.add(g); g.updateMatrixWorld(true); FR[k] = g; g.userData.room = true; // (room: solid to physics.js even while it's hidden)
    const d = new THREE.Group(); d.position.copy(g.position); d.rotation.y = r.ry; root.add(d); DG[k] = d; // (its door: always there, the room only when you could see into it)
  }
  const toLocal = (k, x, z) => { const g = FR[k], c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y), dx = x - g.position.x, dz = z - g.position.z; return [dx * c - dz * s, dx * s + dz * c]; };
  const toWorld = (k, x, z) => { const g = FR[k], c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); return [x * c + z * s + g.position.x, -x * s + z * c + g.position.z]; };
  const doorTex = paint(128, 256, (c, w, h) => { c.fillStyle = '#e9e4d6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9c2ae'; c.lineWidth = 3; c.strokeRect(10, 10, w - 20, h / 2 - 16); c.strokeRect(10, h / 2 + 6, w - 20, h / 2 - 16); });
  const doorMat = new THREE.MeshStandardMaterial({ map: doorTex, roughness: .6 });
  const doors = {};
  for(const [k, x] of Object.entries(DOORS)){
    cur = DG[k];
    const pivot = new THREE.Group(); pivot.position.set(x + DWID / 2, 0, FZ - .02); cur.add(pivot); pivot.userData.noPhys = true; // (it swings: not part of the solid room)
    add(new THREE.BoxGeometry(DWID, DHT, .05), doorMat, -DWID / 2, DHT / 2, 0, 0, 0, 0, pivot);
    add(new THREE.BoxGeometry(.03, .16, .03), M.steel, -DWID + .1, 1.0, -.04, 0, 0, 0, pivot);
    for(const s of [-1, 1]) add(new THREE.BoxGeometry(.08, DHT + .08, .1), M.trim, x + s * (DWID / 2 + .04), (DHT + .08) / 2, FZ - .02);
    add(new THREE.BoxGeometry(DWID + .16, .08, .1), M.trim, x, DHT + .04, FZ - .02);
    doors[k] = { pivot, x, open: 0 };
    cur = root;
  }
  function updateDoors(dt){
    for(const [k, d] of Object.entries(doors)){ const want = unlocked[k] ? 1 : 0; d.open += (want - d.open) * Math.min(1, dt * 1.6); d.pivot.rotation.y = d.open * 1.75; }
  }

  /* ---------- Employee of the Month: on the far wall between the two doors. The best score in one visit this month
     in this office, with a photo of their character and their name. Kept on the server (api/eotm); if that isn't set
     up, this browser keeps its own. ---------- */
  let eotmFrame = null;
  const EW = .62, EH = .82, eCv = document.createElement('canvas'); eCv.width = 248; eCv.height = 328;
  const eX = eCv.getContext('2d'), eTex = new THREE.CanvasTexture(eCv); eTex.colorSpace = THREE.SRGBColorSpace;
  {
    const at = ctx.office.anchors.eotm, g = eotmFrame = new THREE.Group(); g.position.set(at.x, at.y, at.z); g.rotation.y = at.ry; root.add(g);
    add(new THREE.BoxGeometry(EW + .1, EH + .1, .04), std('#c9a227', .35, { metalness: .5 }), 0, 0, 0, 0, 0, 0, g);       // a gilt frame
    add(new THREE.PlaneGeometry(EW, EH), new THREE.MeshBasicMaterial({ map: eTex }), 0, 0, .021, 0, 0, 0, g);
  }
  const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  let eotm = null, eotmImg = null, eotmDue = 0, eotmBusy = false, eotmShared = true, eotmFetched = 0, myEotmImg = null; // (the photo you picked, kept for the rest of the visit)
  function drawEotm(){
    const x = eX, w = 248, h = 328, d = new Date();
    x.fillStyle = '#1b2540'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#c9a227'; x.fillRect(8, 8, w - 16, 44); x.fillStyle = '#1b2540'; x.textAlign = 'center';
    x.font = 'bold 17px Georgia, serif'; x.fillText('EMPLOYEE', w / 2, 27); x.font = 'bold 13px Georgia, serif'; x.fillText('OF THE MONTH', w / 2, 45);
    x.fillStyle = '#f4f1e8'; x.fillRect(29, 62, 190, 196);
    if(eotm && eotmImg && eotmImg.complete) x.drawImage(eotmImg, 34, 67, 180, 186);
    else { // nobody yet: a silhouette
      const g = x.createLinearGradient(0, 67, 0, 253); g.addColorStop(0, '#9fc3e6'); g.addColorStop(1, '#3d5f8a'); x.fillStyle = g; x.fillRect(34, 67, 180, 186);
      x.fillStyle = '#26324e'; x.beginPath(); x.arc(124, 140, 36, 0, 7); x.fill(); x.beginPath(); x.ellipse(124, 252, 76, 64, 0, Math.PI, 0); x.fill();
      x.fillStyle = '#fff'; x.font = 'bold 44px Georgia, serif'; x.fillText('?', 124, 156);
    }
    x.fillStyle = '#c9a227'; x.font = 'bold 20px Georgia, serif';
    x.fillText(eotm ? eotm.name.toUpperCase().slice(0, 18) : 'COULD THIS BE YOU?', w / 2, 284, w - 20);
    x.fillStyle = '#c8cfe0'; x.font = '12px Georgia, serif';
    x.fillText(eotm ? `${eotm.points} points in one visit · ${MONTHS[d.getMonth()]}` : `Top score in one visit · ${MONTHS[d.getMonth()]}`, w / 2, 306, w - 16);
    eTex.needsUpdate = true;
  }
  function showEotm(e){
    eotm = e && e.points ? e : null; eotmImg = null;
    if(eotm && eotm.img){ eotmImg = new Image(); eotmImg.onload = drawEotm; eotmImg.src = eotm.img; }
    drawEotm();
  }
  const month = () => new Date().toISOString().slice(0, 7), localKey = () => 'upbyere-eotm:' + ctx.roomSlug() + ':' + month();
  const localBest = () => { try{ const e = JSON.parse(localStorage.getItem(localKey()) || 'null'); return e && e.month === month() ? e : null; }catch(e){ return null; } };
  async function fetchEotm(){
    eotmFetched = performance.now();
    try{
      const r = await fetch('api/eotm?room=' + encodeURIComponent(ctx.roomSlug()), { cache: 'no-store' });
      if(!r.ok || !(r.headers.get('content-type') || '').includes('json')) throw new Error('no storage');
      eotmShared = true; showEotm(await r.json());
    }catch(e){ eotmShared = false; showEotm(localBest()); } // not set up: just this browser's best
  }
  function eotmCheck(){ if(points > (eotm ? eotm.points : 0) && ctx.portrait && ctx.name && ctx.name()) eotmDue = performance.now() + 2500; } // (a moment after the points stop coming, and not mid-game)
  async function eotmSubmit(){
    eotmDue = 0; eotmBusy = true;
    try{
      // the first time you take the top spot: congratulations, and the official photo (or your character, if you'd rather)
      const already = eotm && eotm.name === ctx.name();
      if(!myEotmImg) myEotmImg = already && eotm.img ? eotm.img : (!already && ctx.eotmPhoto ? await ctx.eotmPhoto(MONTHS[new Date().getMonth()]) : null) || await ctx.portrait();
      const entry = { name: ctx.name(), points, img: myEotmImg, month: month() };
      let best = entry;
      if(eotmShared){
        const r = await fetch('api/eotm?room=' + encodeURIComponent(ctx.roomSlug()), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(entry) });
        if(r.ok && (r.headers.get('content-type') || '').includes('json')) best = (await r.json()).best || entry; else eotmShared = false;
      }
      if(!eotmShared) try{ localStorage.setItem(localKey(), JSON.stringify(entry)); }catch(e){}
      const mine = best.name === entry.name && best.points === entry.points, was = eotm && eotm.name;
      showEotm(best);
      if(mine && was !== entry.name) say("🏆 Your photo's up on the wall between the kitchen and the toilets.", 4200);
    }catch(e){}
    eotmBusy = false;
  }
  showEotm(null); fetchEotm();

  /* ---------- the rooms behind ---------- */
  const RM = ctx.office.rooms, ROOMS = Object.fromEntries(['kitchen', 'bathroom'].map(k => [k, { x0: RM[k].x0, x1: RM[k].x1, z0: FZ, z1: FZ + RM[k].depth }]));
  const inRect = (r, x, z, m = 0) => x > r.x0 + m && x < r.x1 - m && z > r.z0 + m && z < r.z1 - m;
  const inRoom = k => { const [x, z] = toLocal(k, player.x, player.z); return inRect(ROOMS[k], x, z); };
  function roomShell(r, floorTex, wallTex, light, k){
    const w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
    add(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: floorTex, roughness: .5 }), cx, 0, cz, -Math.PI / 2);
    add(new THREE.PlaneGeometry(w, d), std('#f2efe6', .9), cx, H, cz, Math.PI / 2);
    add(new THREE.PlaneGeometry(w, H), new THREE.MeshStandardMaterial({ map: wallTex, roughness: .8 }), cx, H / 2, r.z1, 0, Math.PI);
    add(new THREE.PlaneGeometry(d, H), new THREE.MeshStandardMaterial({ map: wallTex, roughness: .8 }), r.x0, H / 2, cz, 0, Math.PI / 2);
    add(new THREE.PlaneGeometry(d, H), new THREE.MeshStandardMaterial({ map: wallTex, roughness: .8 }), r.x1, H / 2, cz, 0, -Math.PI / 2);
    const dx = DOORS[k], shape = new THREE.Shape(); // (its own doorway)
    shape.moveTo(r.x0, 0); shape.lineTo(r.x1, 0); shape.lineTo(r.x1, H); shape.lineTo(r.x0, H); shape.closePath();
    const hole = new THREE.Path(); hole.moveTo(dx - DWID / 2, 0); hole.lineTo(dx + DWID / 2, 0); hole.lineTo(dx + DWID / 2, DHT); hole.lineTo(dx - DWID / 2, DHT); hole.closePath(); shape.holes.push(hole);
    const g = new THREE.ShapeGeometry(shape), uv = g.attributes.uv, p = g.attributes.position; for(let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - r.x0) / 2, p.getY(i) / 2);
    const fw = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: wallTex, roughness: .8 })); fw.position.z = FZ + T2 + .025; cur.add(fw); // (clear of the office wall behind it: no flicker)
    add(new THREE.PlaneGeometry(1.2, .6), M.panelLight, cx, H - .01, cz, Math.PI / 2);
    // the light from its ceiling panel: thrown down from it (like the office's), with shadows, not an even glow all round
    const l = new THREE.SpotLight(light, 0, Math.max(8, Math.hypot(w, d) + 2), 1.2, .85, 1.7); l.position.set(cx, H - .05, cz); l.target.position.set(cx, 0, cz); cur.add(l, l.target);
    l.castShadow = true; l.shadow.mapSize.setScalar(ctx.touch ? 384 : 512); l.shadow.camera.near = .2; l.shadow.camera.far = 9; l.shadow.bias = -.0012; l.shadow.normalBias = .035;
    return l;
  }
  const tile = (a, b, n) => { const t = paint(128, 128, (c, w, h) => { const s = w / n; for(let i = 0; i < n; i++) for(let j = 0; j < n; j++){ c.fillStyle = (i + j) % 2 ? a : b; c.fillRect(i * s, j * s, s, s); } c.strokeStyle = 'rgba(0,0,0,.12)'; for(let i = 0; i <= n; i++){ c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, h); c.moveTo(0, i * s); c.lineTo(w, i * s); c.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); return t; };
  const halfTiled = (low, high) => { const t = paint(128, 128, (c, w, h) => { c.fillStyle = high; c.fillRect(0, 0, w, h * .55); c.fillStyle = low; c.fillRect(0, h * .55, w, h * .45); c.strokeStyle = 'rgba(0,0,0,.1)'; for(let x = 0; x < w; x += 16){ c.beginPath(); c.moveTo(x, h * .55); c.lineTo(x, h); c.stroke(); } for(let y = h * .55; y < h; y += 16){ c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.fillStyle = '#7a8a7a'; c.fillRect(0, h * .55 - 2, w, 3); }); t.wrapS = THREE.RepeatWrapping; t.repeat.set(2, 1); return t; };
  const pickables = [];
  const tag = (obj, thing) => { obj.traverse(o => { o.userData.thing = thing; }); pickables.push(obj); return obj; };

  /* ---------- the kitchen ---------- */
  cur = FR.kitchen;
  const K = ROOMS.kitchen, kitchenLight = roomShell(K, tile('#e8e2d0', '#b8402e', 8), halfTiled('#f4f1e8', '#cfe3c8'), '#fff2d8', 'kitchen');
  // the counter along the back wall, cupboards under, from the left wall to the fridge
  // windows down the far side (the office lends its window)
  ctx.office.windowAt(K.x1 - .012, 1.75, FZ + 1.7, -Math.PI / 2, 1.6, 1.4, 1, FR.kitchen); ctx.office.windowAt(K.x1 - .012, 1.75, FZ + 3.7, -Math.PI / 2, 1.6, 1.4, 4, FR.kitchen);
  const CX0 = K.x0, CX1 = K.x1 - .9, CD = .6, CZ = K.z1 - CD / 2, TOP = .92;
  add(new THREE.BoxGeometry(CX1 - CX0, .88, CD), std('#5f7f6a', .6), (CX0 + CX1) / 2, .44, CZ);
  add(new THREE.BoxGeometry(CX1 - CX0 + .02, .04, CD + .04), std('#e9e4d6', .3), (CX0 + CX1) / 2, TOP - .02, CZ);
  for(let x = CX0 + .35; x < CX1; x += .62) add(new THREE.BoxGeometry(.02, .1, .02), M.steel, x, .72, K.z1 - CD - .01);
  // the sink: a steel basin let into the counter, with a swan-neck tap
  const SINK_X = CX0 + .55;
  add(new THREE.BoxGeometry(.5, .02, .4), std('#c9ced3', .25, { metalness: .6 }), SINK_X, TOP + .001, CZ);
  add(new THREE.BoxGeometry(.42, .02, .32), std('#6b7076', .3, { metalness: .5 }), SINK_X, TOP + .004, CZ);
  const tap = new THREE.Group(); tap.position.set(SINK_X, TOP, K.z1 - .08); cur.add(tap);
  add(new THREE.CylinderGeometry(.012, .014, .25, 8), M.steel, 0, .125, 0, 0, 0, 0, tap);
  add(new THREE.TorusGeometry(.07, .011, 6, 10, Math.PI), M.steel, 0, .25, -.07, 0, Math.PI / 2, 0, tap);
  add(new THREE.BoxGeometry(.5, .3, .02), new THREE.MeshBasicMaterial({ visible: false }), 0, .15, -.15, 0, 0, 0, tap); // an easier thing to click
  tag(tap, 'sink');
  const sinkStream = add(new THREE.CylinderGeometry(.006, .006, 1, 6), std(LIQ.water, .05, { transparent: true, opacity: .7 }), SINK_X, TOP + .12, K.z1 - .22); sinkStream.scale.y = .23; sinkStream.visible = false;
  // the kettle
  const kettle = new THREE.Group(); kettle.position.set(SINK_X + .7, TOP, CZ + .05); cur.add(kettle);
  add(new THREE.CylinderGeometry(.08, .1, .02, 12), std('#222', .5), 0, .01, 0, 0, 0, 0, kettle);
  add(new THREE.CylinderGeometry(.07, .09, .2, 12), std('#d8dde2', .2, { metalness: .5 }), 0, .12, 0, 0, 0, 0, kettle);
  add(new THREE.SphereGeometry(.07, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), std('#d8dde2', .2, { metalness: .5 }), 0, .22, 0, 0, 0, 0, kettle);
  add(new THREE.TorusGeometry(.06, .01, 6, 10, Math.PI), std('#222', .5), 0, .25, 0, 0, Math.PI / 2, 0, kettle);
  add(new THREE.CylinderGeometry(.012, .02, .1, 6), std('#d8dde2', .2, { metalness: .5 }), .1, .14, 0, 0, 0, -.9, kettle);
  tag(kettle, 'kettle');
  // the espresso machine: big, red and retro, facing into the room
  const coffee = new THREE.Group(); coffee.position.set(K.x1 - 1.8, TOP, CZ); coffee.rotation.y = Math.PI; cur.add(coffee);
  add(new THREE.BoxGeometry(.5, .45, .35), std('#b3122b', .3), 0, .225, 0, 0, 0, 0, coffee);
  add(new THREE.BoxGeometry(.5, .05, .37), M.steel, 0, .47, 0, 0, 0, 0, coffee);
  add(new THREE.CylinderGeometry(.03, .03, .08, 8), M.steel, 0, .2, .19, Math.PI / 2, 0, 0, coffee);
  add(new THREE.BoxGeometry(.2, .015, .12), M.steel, 0, .01, .2, 0, 0, 0, coffee); // the drip tray
  add(new THREE.CircleGeometry(.03, 12), new THREE.MeshBasicMaterial({ color: '#7dff9a', toneMapped: false }), .18, .38, .176, 0, 0, 0, coffee);
  add(new THREE.PlaneGeometry(.36, .1), new THREE.MeshBasicMaterial({ map: paint(256, 72, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#b3122b'; c.font = 'bold 30px Georgia, serif'; c.textAlign = 'center'; c.fillText('ESPRESSO', w / 2, 46); }), toneMapped: false }), -.04, .37, .176, 0, 0, 0, coffee);
  tag(coffee, 'coffee');
  const coffeeStream = add(new THREE.CylinderGeometry(.004, .004, 1, 6), std(LIQ.coffee, .1), 0, 0, 0, 0, 0, 0, root); coffeeStream.visible = false; // (placed in the world as it pours)
  const steam = [];
  for(let i = 0; i < 6; i++){ const s = add(new THREE.SphereGeometry(.03, 6, 4), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .4 }), 0, 0, 0, 0, 0, 0, root); s.visible = false; steam.push(s); }
  add(new THREE.PlaneGeometry(.5, .35), new THREE.MeshBasicMaterial({ map: paint(256, 180, (c, w, h) => { c.fillStyle = '#fff59a'; c.fillRect(0, 0, w, h); c.fillStyle = '#333'; c.font = '22px "Comic Sans MS", cursive'; c.textAlign = 'center'; c.fillText('PLEASE WASH', w / 2, 60); c.fillText('YOUR OWN MUGS!!', w / 2, 95); c.font = '16px "Comic Sans MS", cursive'; c.fillText('- Management', w / 2, 140); }) }), K.x1 - 2.7, 1.18, K.z1 - .01, 0, Math.PI);
  // the fridge, in the corner, its door facing into the room
  const fridge = new THREE.Group(); fridge.position.set(K.x1 - .45, 0, K.z1 - .4); fridge.rotation.y = Math.PI; cur.add(fridge);
  const fbody = std('#e7e2d2', .35), finside = std('#f4f8fa', .5, { side: THREE.DoubleSide });
  add(new THREE.BoxGeometry(.75, 1.8, .04), fbody, 0, .9, -.33, 0, 0, 0, fridge);
  for(const sx of [-1, 1]) add(new THREE.BoxGeometry(.04, 1.8, .7, 1, 24, 10), fbody, sx * .355, .9, 0, 0, 0, 0, fridge).userData.dent = true; // (dent: the bat leaves its mark: physics.js)
  add(new THREE.BoxGeometry(.75, .04, .7), fbody, 0, 1.78, 0, 0, 0, 0, fridge); add(new THREE.BoxGeometry(.75, .1, .7), fbody, 0, .05, 0, 0, 0, 0, fridge);
  add(new THREE.PlaneGeometry(.67, 1.66), finside, 0, .91, -.305, 0, 0, 0, fridge);
  for(const y of [.55, 1.0, 1.42]) add(new THREE.BoxGeometry(.66, .015, .6), std('#dfe9ee', .1, { transparent: true, opacity: .6 }), 0, y, 0, 0, 0, 0, fridge);
  add(new THREE.BoxGeometry(.6, .16, .5), std('#cfe6ef', .2, { transparent: true, opacity: .55 }), 0, .2, .02, 0, 0, 0, fridge); // the salad drawer
  const fridgeLight = new THREE.PointLight('#eaf6ff', 0, 1.6, 1.5); fridgeLight.position.set(0, 1.55, .1); fridge.add(fridgeLight);
  const beers = [];
  for(let i = 0; i < 6; i++){ const b = build('beer'); b.position.set(-.25 + i * .1, 1.0075, -.05 + (i % 2) * .08); fridge.add(b); tag(b, 'beer'); beers.push(b); }
  add(new THREE.BoxGeometry(.1, .2, .07), std('#f4f4f0', .5), -.22, 1.52, -.05, 0, 0, 0, fridge); // milk
  add(new THREE.BoxGeometry(.1, .04, .1), std('#3a7a3a', .5), .02, 1.45, -.12, 0, 0, 0, fridge);
  add(new THREE.CylinderGeometry(.05, .05, .1, 10), std('#ffcf3a', .5), .2, 1.48, -.08, 0, 0, 0, fridge);
  // Ross's sandwich, on a plate, on the bottom shelf
  const sandwich = new THREE.Group(); sandwich.position.set(0, .565, 0); fridge.add(sandwich);
  add(new THREE.CylinderGeometry(.15, .12, .015, 16), white, 0, .0075, 0, 0, 0, 0, sandwich);
  const sw = new THREE.Group(); sw.position.y = .015; sandwich.add(sw); buildSandwich(sw, 1.3);
  tag(sandwich, 'sandwich');
  // the door: hinged on the left as you face it (the wall side), handle on the right, swinging out towards you, away from the worktop
  const fridgeDoor = new THREE.Group(); fridgeDoor.position.set(-.375, 0, .35); fridge.add(fridgeDoor);
  add(new THREE.BoxGeometry(.75, 1.8, .06, 12, 28, 1), fbody, .375, .9, .03, 0, 0, 0, fridgeDoor).userData.dent = true;
  add(new THREE.BoxGeometry(.03, .5, .04), M.steel, .7, 1.2, .08, 0, 0, 0, fridgeDoor);
  for(const y of [.4, .9, 1.35]) add(new THREE.BoxGeometry(.6, .06, .08), std('#dfe9ee', .2), .375, y, -.04, 0, 0, 0, fridgeDoor);
  tag(fridgeDoor, 'fridge');
  let fridgeOpen = 0, fridgeWant = 0;
  // a little round table with three chairs: sit down (E, or click a chair)
  // two little round tables with chairs: sit down (E, or click a chair). Where they go: the office says (x, and how far in from the door wall)
  const TABLES = (ctx.office.rooms.kitchen.tables || [[K.x1 - 2.1, 3.0]]).map(([x, d]) => ({ x, z: K.z0 + d }));
  const CHAIRS = [];
  for(const T of TABLES){ // (each a thing of its own: flip it, physics.js. T.g: where it is now)
    const g = T.g = new THREE.Group(); g.position.set(T.x, 0, T.z); cur.add(g); g.userData.phys = { m: 'kitchen_table', name: 'the table', mass: 28, flip: true };
    add(new THREE.CylinderGeometry(.45, .45, .04, 16), std('#e8e2d0', .4), 0, .74, 0, 0, 0, 0, g);
    add(new THREE.CylinderGeometry(.03, .03, .72, 8), M.steel, 0, .36, 0, 0, 0, 0, g);
    add(new THREE.CylinderGeometry(.22, .25, .02, 12), M.steel, 0, .01, 0, 0, 0, 0, g);
    for(const a of [.4, .4 + Math.PI / 2, .4 + Math.PI, .4 + Math.PI * 1.5]) CHAIRS.push({ x: T.x + Math.sin(a) * .72, z: T.z + Math.cos(a) * .72, heading: a });
  }
  CHAIRS.forEach((c, i) => {
    const g = c.g = new THREE.Group(); g.position.set(c.x, 0, c.z); g.rotation.y = c.heading; cur.add(g); g.userData.phys = { m: 'kitchen_chair', name: 'the chair', mass: 5 };
    const seat = add(new THREE.BoxGeometry(.4, .04, .4), std('#b8402e', .5), 0, .46, 0, 0, 0, 0, g);
    add(new THREE.BoxGeometry(.4, .4, .04), std('#b8402e', .5), 0, .68, .19, 0, 0, 0, g);
    for(const dx of [-.17, .17]) for(const dz of [-.17, .17]) add(new THREE.CylinderGeometry(.012, .012, .45, 6), M.steel, dx, .225, dz, 0, 0, 0, g);
    tag(seat, 'chair:' + i); // (the seat to sit on; the back to pick it up)
  });
  const CHAIRS_W = CHAIRS.map(c => { const [x, z] = toWorld('kitchen', c.x, c.z); return { x, z, heading: c.heading + FR.kitchen.rotation.y }; }); // (where you sit, in the world)
  // cupboards along the wall over the worktop
  { const cb = new THREE.Group(); cur.add(cb); const body = std('#5f7f6a', .6), y0 = 1.45, hh = .7, dd = .34;
    for(let x = CX0 + .05; x + .6 <= CX1 + .01; x += .6){
      add(new THREE.BoxGeometry(.58, hh, dd), body, x + .3, y0 + hh / 2, K.z1 - dd / 2, 0, 0, 0, cb);
      add(new THREE.BoxGeometry(.02, .1, .02), M.steel, x + .5, y0 + .12, K.z1 - dd - .01, 0, 0, 0, cb);
    }
    flatten(cb);
  }
  // racks of crockery on the walls, three shelves high: knock it all off
  const CROCK = (() => { const a = toWorld('kitchen', K.x0 + .08, K.z0 + .08), b = toWorld('kitchen', K.x1 - .08, K.z1 - .08); return { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) }; })();
  const RACK_H = [1.2, 1.6, 2.0];
  const RACKS = [ // x, z on a wall (the room's own frame), ry turns the rack to face out of it
    { x: K.x0, z: K.z0 + 1.6, ry: Math.PI / 2 }, { x: K.x0, z: K.z0 + 3.4, ry: Math.PI / 2 },
    { x: Math.min(K.x1 - .9, DOORS.kitchen + 3.4), z: K.z0 + T2, ry: 0 },
  ];
  const rackAt = (r, u, v) => [r.x + u * Math.cos(r.ry) + v * Math.sin(r.ry), r.z - u * Math.sin(r.ry) + v * Math.cos(r.ry)];
  for(const r of RACKS){
    const g = new THREE.Group(); g.position.set(r.x, 0, r.z); g.rotation.y = r.ry; cur.add(g);
    for(const y of RACK_H){
      add(new THREE.BoxGeometry(1.4, .03, .26), wood, 0, y - .015, .13, 0, 0, 0, g);
      for(const du of [-.55, .55]) add(new THREE.BoxGeometry(.02, .02, .18), M.steel, du, y - .06, .09, -.6, 0, 0, g);
    }
    flatten(g);
  }
  function stock(){
    for(const it of items.filter(i => i.kitchen)) root.remove(it.g);
    items = items.filter(i => !i.kitchen);
    RACKS.forEach((r, ri) => RACK_H.forEach((y, row) => {
      for(let s = 0; s < 3; s++){
        const u = -.45 + s * .45, kind = ['plate', 'cup', 'mug'][(s + row + ri) % 3], n = kind === 'plate' ? 4 : kind === 'cup' ? 2 : 1;
        let below = null;
        for(let k = 0; k < n; k++){
          const def = ITEMS[kind], it = new THREE.Group(); def.build(it); flatten(it);
          const [lx, lz] = rackAt(r, u, .14), [wx, wz] = toWorld('kitchen', lx, lz);
          it.position.set(wx, y + (kind === 'plate' ? k * .016 : k * .062), wz); it.rotation.y = FR.kitchen.rotation.y + r.ry; root.add(it);
          const item = { g: it, name: kind, pts: 5, breaks: def.breaks, down: false, vel: V(0, 0, 0), spin: V(0, 0, 0), resting: true, b: CROCK, kitchen: true };
          it.traverse(o => { o.userData.item = item; }); items.push(item);
          if(below) below.above = item; below = item;
        }
      }
    }));
  }
  stock();
  let restockAt = 0;

  // using things in the kitchen
  let pouring = false;
  const handsFull = () => { if(held && !held.empty){ say('Your hands are full. Drink up or throw it first.'); return true; } if(held) dropHeld(); return false; };
  async function fillCoffee(){
    if(pouring || handsFull()) return;
    pouring = true;
    const mug = build('coffee'); fx.add(mug); coffee.updateMatrixWorld(true);
    const at = coffee.localToWorld(V(0, .02, .2)); mug.position.copy(at); mug.userData.liq.visible = false;
    const sp = coffee.localToWorld(V(0, .17, .2));
    ctx.noise(1.8, 600, 2400, .12, .7);
    const t0 = performance.now(), dur = 2000;
    await new Promise(res => { const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / dur), u = mug.userData; u.liq.visible = true; u.liq.scale.y = Math.max(.001, u.max * k); u.liq.position.y = u.base + u.max * k / 2;
      const top = at.y + u.base + u.max * k, len = sp.y - top; coffeeStream.visible = true; coffeeStream.position.set(sp.x, top + len / 2, sp.z); coffeeStream.scale.y = Math.max(.001, len);
      steam.forEach((s, i) => { const ph = (k * 2 + i / steam.length) % 1; s.visible = true; s.position.set(at.x + Math.sin(i * 2) * .03, at.y + .12 + ph * .25, at.z + Math.cos(i * 2) * .03); s.material.opacity = .35 * (1 - ph); });
      if(k < 1) requestAnimationFrame(tick); else res(); }; tick(); });
    coffeeStream.visible = false; steam.forEach(s => { s.visible = false; });
    fx.remove(mug); hold('coffee', at); pouring = false;
    say(ctx.touch ? '☕ A fresh coffee. Drink button to drink it.' : '☕ A fresh coffee. Left click to drink it.');
  }
  function useSink(){
    sinkStream.visible = true; ctx.noise(1.2, 900, 1200, .15, .6);
    if(held && held.empty && held.g.userData.liq){ setTimeout(() => { if(!held || !held.empty) return; held.g.userData.liq.material.color.set(LIQ.water); held.drink = 'water'; held.empty = false; setLevel(1); refreshUI(); say(`Filled your ${vessel(held.kind)} with water.`); }, 700); }
    setTimeout(() => { sinkStream.visible = false; }, 1300);
  }
  let boiling = 0;
  function useKettle(){ if(boiling) return; boiling = performance.now() + 4000; ctx.noise(3.8, 300, 1400, .1, .5); setTimeout(() => { ctx.blip(1900, 2100, .9, .05); say("The kettle's boiled. Nobody makes tea."); }, 3800); }

  // sitting at the table
  let seated = null;
  // a kitchen chair that's been moved (physics.js): sit on it where it is, if it's on its feet
  const chairOk = i => { const g = CHAIRS[i] && CHAIRS[i].g; if(!g) return true; const up = new THREE.Vector3(0, 1, 0).applyQuaternion(g.quaternion); return up.y > .9 && g.position.y < .1; };
  function sit(i){
    let c = CHAIRS_W[i]; if(!c) return;
    if(!chairOk(i)) return say("Not on that: it's on its side.", 1800);
    { const g = CHAIRS[i].g; if(g && Math.hypot(g.position.x - CHAIRS[i].x, g.position.z - CHAIRS[i].z) > .05){ const e = new THREE.Euler().setFromQuaternion(g.quaternion, 'YXZ'), [x, z] = toWorld('kitchen', g.position.x, g.position.z); c = { x, z, heading: e.y + FR.kitchen.rotation.y }; } }
    seated = c; player.x = c.x; player.z = c.z; player.heading = c.heading; // facing the table
    say(ctx.touch ? 'Take a seat. Walk to get up.' : 'Take a seat. Move (or E) to get up.');
  }
  function stand(){ if(!seated) return; const c = seated; seated = null; player.x = c.x + Math.sin(c.heading) * .5; player.z = c.z + Math.cos(c.heading) * .5; }
  function keyE(){
    if(seated){ stand(); return true; }
    if(!unlocked.kitchen || !inRoom('kitchen')) return false;
    let best = -1, bd = 1.1; CHAIRS_W.forEach((c, i) => { const d = Math.hypot(c.x - player.x, c.z - player.z); if(d < bd){ bd = d; best = i; } });
    if(best >= 0){ sit(best); return true; }
    return false;
  }

  function use(thing){
    if(thing === 'coffee') fillCoffee();
    else if(thing === 'fridge') fridgeWant = fridgeWant ? 0 : 1;
    else if(thing === 'beer'){
      if(fridgeOpen < .6){ fridgeWant = 1; return; }
      if(handsFull()) return;
      const b = beers.find(x => x.visible); if(!b){ say("No beers left. Somebody's had them all."); return; }
      const at = b.getWorldPosition(V(0, 0, 0)); b.visible = false; hold('beer', at);
      setTimeout(() => { b.visible = true; }, 60000); // somebody restocks it
      say(ctx.touch ? '🍺 A Happy Ale. Drink button to drink.' : '🍺 A Happy Ale. Left click to drink.');
    }
    else if(thing === 'sandwich'){
      if(fridgeOpen < .6){ fridgeWant = 1; return; }
      if(ateSandwich || !sw.visible){ say('Just crumbs left. Ross is going to be furious.'); return; }
      if(handsFull()) return;
      sw.visible = false; hold('sandwich', sw.getWorldPosition(V(0, 0, 0)));
      say(ctx.touch ? "Ross's sandwich. Eat button to eat it, tap to throw it." : "Ross's sandwich. Left click (or E) to eat it, right click (or G) to throw it.", 3200);
    }
    else if(thing === 'sink') useSink();
    else if(thing === 'kettle') useKettle();
    else if(thing.startsWith('chair:')) sit(+thing.slice(6));
    else if(thing.startsWith('swatch:')){ pen.color = SWATCHES[thing.slice(7)] || pen.color; say(`Pen: ${thing.slice(7)}`, 1200); }
    else if(thing.startsWith('nib:')) setNib(+thing.slice(4));
    else if(thing.startsWith('cubdoor')) ctx.joinCubicle(+thing.slice(7));
  }

  /* ---------- the toilets ---------- */
  cur = FR.bathroom;
  const B = ROOMS.bathroom, bathLight = roomShell(B, tile('#f0f0ec', '#2b2d33', 10), halfTiled('#e9f2f4', '#f4f1e8'), '#f4fbff', 'bathroom');
  // two cubicles along the back wall: knock on the door for a private meeting for two
  // a row of cubicles right along the back wall: knock on a door for a private meeting for two
  const NCUB = Math.max(2, Math.floor((B.x1 - B.x0) / 1.2)), CW = (B.x1 - B.x0) / NCUB, CUBD = 1.4;
  const CUB = Array.from({ length: NCUB }, (_, i) => ({ x0: B.x0 + i * CW, x1: B.x0 + (i + 1) * CW }));
  const partition = std('#3d7d8a', .4);
  const signTex = engaged => paint(96, 44, (cc, w, h) => { cc.fillStyle = '#fff'; cc.fillRect(0, 0, w, h); cc.fillStyle = engaged ? '#c62828' : '#2e7d4f'; cc.fillRect(4, 4, 14, h - 8); cc.font = 'bold 18px Arial'; cc.textAlign = 'center'; cc.fillText(engaged ? 'ENGAGED' : 'VACANT', w / 2 + 8, 28); });
  const SIGN = { vacant: signTex(false), engaged: signTex(true) };
  const cubDoors = [];
  CUB.forEach((c, i) => {
    const zf = B.z1 - CUBD;
    add(new THREE.BoxGeometry(.04, 2.0, CUBD), partition, c.x0, 1.12, B.z1 - CUBD / 2);
    if(i === CUB.length - 1) add(new THREE.BoxGeometry(.04, 2.0, CUBD), partition, c.x1 - .02, 1.12, B.z1 - CUBD / 2);
    add(new THREE.BoxGeometry(c.x1 - c.x0, .04, .04), partition, (c.x0 + c.x1) / 2, 2.1, zf);
    const pv = new THREE.Group(); pv.position.set(c.x0 + .05, 0, zf); cur.add(pv);
    add(new THREE.BoxGeometry(c.x1 - c.x0 - .1, 1.9, .04), partition, (c.x1 - c.x0 - .1) / 2, 1.1, 0, 0, 0, 0, pv);
    add(new THREE.BoxGeometry(.03, .1, .03), M.steel, c.x1 - c.x0 - .2, 1.05, -.035, 0, 0, 0, pv);
    const sign = add(new THREE.PlaneGeometry(.2, .09), new THREE.MeshBasicMaterial({ map: SIGN.vacant, toneMapped: false }), c.x1 - c.x0 - .25, 1.25, -.025, 0, Math.PI, 0, pv);
    add(new THREE.PlaneGeometry(.12, .12), new THREE.MeshBasicMaterial({ map: paint(64, 64, (cc, w, h) => { cc.fillStyle = '#1b2540'; cc.fillRect(0, 0, w, h); cc.fillStyle = '#fff'; cc.font = 'bold 40px Arial'; cc.textAlign = 'center'; cc.fillText(String(i + 1), w / 2, 47); }), toneMapped: false }), (c.x1 - c.x0 - .1) / 2, 1.7, -.025, 0, Math.PI, 0, pv);
    tag(pv, 'cubdoor' + (i + 1));
    const loo = new THREE.Group(); loo.position.set((c.x0 + c.x1) / 2, 0, B.z1 - .35); cur.add(loo);
    cubDoors.push({ pv, c, open: 0, sign, engaged: false, zf, opening: false, loo });
    add(new THREE.CylinderGeometry(.18, .14, .4, 12), white, 0, .2, 0, 0, 0, 0, loo);
    add(new THREE.TorusGeometry(.17, .03, 6, 14), std('#222', .4), 0, .42, 0, Math.PI / 2, 0, 0, loo);
    add(new THREE.BoxGeometry(.4, .35, .16), white, 0, .65, -.2, 0, 0, 0, loo);
  });
  // four sinks along the wall the door's in, under one long mirror
  const SINKS = [-2.3, -1.4, -.5, .4].map(x => B.x0 + 2.8 + x), WZ = B.z0 + T2 + .025; // (x from the room's left-hand end)
  { const g = new THREE.Group(); cur.add(g);
    for(const x of SINKS){
      add(new THREE.BoxGeometry(.45, .14, .4), white, x, .82, WZ + .22, 0, 0, 0, g);
      add(new THREE.BoxGeometry(.36, .02, .3), std('#c9ced3', .3, { metalness: .4 }), x, .895, WZ + .24, 0, 0, 0, g);
      add(new THREE.CylinderGeometry(.015, .015, .12, 6), M.steel, x, .95, WZ + .06, 0, 0, 0, g);
      add(new THREE.BoxGeometry(.06, .5, .06), white, x, .5, WZ + .12, 0, 0, 0, g); // the pedestal
    }
    flatten(g);
  }
  add(new THREE.PlaneGeometry(SINKS[3] - SINKS[0] + .7, .8), std('#cfe6ef', .05, { metalness: .6 }), (SINKS[0] + SINKS[3]) / 2, 1.55, WZ + .033);
  // three urinals on the end wall, with modesty boards between
  const URINALS = [2.0, 2.9, 3.8].map(d => B.z0 + d);
  { const g = new THREE.Group(); cur.add(g);
    for(const z of URINALS){
      add(new THREE.BoxGeometry(.06, .7, .4), white, B.x0 + .03, .85, z, 0, 0, 0, g);
      add(new THREE.BoxGeometry(.3, .45, .36), white, B.x0 + .18, .72, z, 0, 0, 0, g);
      add(new THREE.BoxGeometry(.02, .36, .26), std('#dfe4e6', .2), B.x0 + .335, .74, z, 0, 0, 0, g);
      add(new THREE.CylinderGeometry(.015, .015, .4, 6), M.steel, B.x0 + .06, 1.38, z, 0, 0, 0, g);
    }
    for(const z of [URINALS[0] + .45, URINALS[1] + .45]) add(new THREE.BoxGeometry(.5, .9, .03), partition, B.x0 + .25, 1.05, z, 0, 0, 0, g);
    flatten(g);
  }
  /* ---------- graffiti: draw anywhere in the toilets (walls, ceiling, doors, the cubicles), and it stays ----------
     Every surface has its own see-through layer just in front of it, with a canvas that only appears once something's
     been drawn on it. Strokes are kept per office (api/wall) or, if that isn't set up, in this browser.
     A stroke: { s: surface, c: colour, w: width in metres, p: [[u, v], ...] (0..1 across the surface, v from the top) } */
  const RES = 360; // pixels per metre: fine enough for small writing
  const SURF = {}, overlays = [];
  function surface(id, w, h, place){
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ transparent: true, roughness: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.visible = false; m.renderOrder = 2; place(m); m.userData.surface = id; overlays.push(m);
    SURF[id] = { id, w, h, m, cv: null, x: null, tex: null };
  }
  const inRoot = (x, y, z, rx = 0, ry = 0) => m => { m.position.set(x, y, z); m.rotation.set(rx, ry, 0); FR.bathroom.add(m); };
  const inGroup = (g, x, y, z, ry = 0) => m => { m.position.set(x, y, z); m.rotation.y = ry; g.add(m); };
  { const bw = B.x1 - B.x0, bd = B.z1 - B.z0, cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, o = .004;
    surface('back', bw, H, inRoot(cx, H / 2, B.z1 - o, 0, Math.PI));
    surface('left', bd, H, inRoot(B.x0 + .014, H / 2, cz, 0, Math.PI / 2)); // (in front of the mirror too)
    surface('right', bd, H, inRoot(B.x1 - o, H / 2, cz, 0, -Math.PI / 2));
    surface('front', bw, H, inRoot(cx, H / 2, B.z0 + T2 + .04));
    surface('ceiling', bw, bd, inRoot(cx, H - o, cz, Math.PI / 2));
    const door = doors.bathroom.pivot;
    surface('door-in', DWID, DHT, inGroup(door, -DWID / 2, DHT / 2, .03));
    surface('door-out', DWID, DHT, inGroup(door, -DWID / 2, DHT / 2, -.03, Math.PI));
    cubDoors.forEach((d, i) => { const w = d.c.x1 - d.c.x0 - .1; surface('cub' + (i + 1) + '-out', w, 1.9, inGroup(d.pv, w / 2, 1.1, -.024, Math.PI)); surface('cub' + (i + 1) + '-in', w, 1.9, inGroup(d.pv, w / 2, 1.1, .024)); });
    const pz = B.z1 - CUBD / 2;
    CUB.forEach((c, i) => { surface('part' + i + '-l', CUBD, 2.0, inRoot(c.x0 - .024, 1.12, pz, 0, -Math.PI / 2)); surface('part' + i + '-r', CUBD, 2.0, inRoot(c.x0 + .024, 1.12, pz, 0, Math.PI / 2)); });
    const lx = CUB[CUB.length - 1].x1 - .02; surface('part-end', CUBD, 2.0, inRoot(lx - .024, 1.12, pz, 0, -Math.PI / 2));
  }
  function canvasFor(S){
    if(!S.cv){
      S.cv = document.createElement('canvas'); S.cv.width = Math.min(2048, Math.ceil(S.w * RES)); S.cv.height = Math.min(2048, Math.ceil(S.h * RES)); S.x = S.cv.getContext('2d');
      S.tex = new THREE.CanvasTexture(S.cv); S.tex.colorSpace = THREE.SRGBColorSpace; S.tex.anisotropy = 4; S.m.material.map = S.tex; S.m.material.needsUpdate = true; S.m.visible = true;
    }
    return S;
  }
  // the old drawing board was a patch of the right-hand wall: its strokes move there
  const fromBoard = st => st.s ? st : { s: 'right', c: st.c, w: st.w * 2.2, p: st.p.map(([u, v]) => [+((1.35 + (u - .5) * 2.2) / (B.z1 - B.z0)).toFixed(4), +((H - (1.45 + (.5 - v) * 1.3)) / H).toFixed(4)]) };
  function drawStroke(st, from = 0){
    const S = SURF[st.s]; if(!S || !st.p || !st.p.length) return; canvasFor(S); const x = S.x, W = S.cv.width, Hh = S.cv.height, k = W / S.w;
    x.strokeStyle = st.c; x.lineWidth = Math.max(1, st.w * k); x.lineCap = x.lineJoin = 'round';
    const pts = st.p.slice(Math.max(0, from - 1)); x.beginPath(); pts.forEach(([u, v], i) => i ? x.lineTo(u * W, v * Hh) : x.moveTo(u * W, v * Hh));
    if(pts.length === 1) x.lineTo(pts[0][0] * W + .1, pts[0][1] * Hh); x.stroke(); S.tex.needsUpdate = true;
  }
  function paintAll(){ for(const S of Object.values(SURF)) if(S.cv){ S.x.clearRect(0, 0, S.cv.width, S.cv.height); S.tex.needsUpdate = true; } for(const st of strokes) drawStroke(st); }
  // the pens: a row of colours and three nib sizes, low on the right-hand wall by the door
  const SWATCHES = { black: '#16171b', red: '#d42a2a', blue: '#1f6fb2', green: '#2e9d4f', yellow: '#f2c21b', white: '#f6f6f2' };
  const NIBS = [.003, .008, .02], NIB_NAMES = ['fine', 'medium', 'thick'];
  add(new THREE.PlaneGeometry(1.5, .42), std('#2a2d33', .6), B.x1 - .008, .72, B.z0 + .95, 0, -Math.PI / 2);
  add(new THREE.PlaneGeometry(1.5, .07), new THREE.MeshBasicMaterial({ map: paint(512, 24, (c, w, h) => { c.fillStyle = '#2a2d33'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = 'bold 16px Arial'; c.textAlign = 'center'; c.fillText('PENS · draw anywhere in here', w / 2, 18); }), toneMapped: false }), B.x1 - .01, .9, B.z0 + .95, 0, -Math.PI / 2);
  Object.entries(SWATCHES).forEach(([k, c], i) => { const sw = add(new THREE.CircleGeometry(.055, 14), new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), B.x1 - .012, .74, B.z0 + .3 + i * .17, 0, -Math.PI / 2); tag(sw, 'swatch:' + k); });
  NIBS.forEach((n, i) => { const sw = add(new THREE.CircleGeometry(.012 + i * .017, 14), new THREE.MeshBasicMaterial({ color: '#e9e4d6', toneMapped: false }), B.x1 - .012, .58, B.z0 + 1.32 + i * .14, 0, -Math.PI / 2); tag(sw, 'nib:' + i); });
  const pen = { color: SWATCHES.black, nib: 1, stroke: null, click: null };
  let strokes = [], lastFetch = 0, wallShared = true;
  const libKey = () => { try{ return localStorage.getItem('upbyere-library-key'); }catch(e){ return null; } };
  const wallKey = () => 'upbyere-wall:' + ctx.roomSlug();
  const wallApi = (opts = {}) => fetch('api/wall?room=' + encodeURIComponent(ctx.roomSlug()), { ...opts, headers: { 'content-type': 'application/json', ...(libKey() ? { 'x-library-key': libKey() } : {}) } });
  const isJson = r => r.ok && (r.headers.get('content-type') || '').includes('json');
  function keepLocal(){ try{ let list = strokes.slice(-1500), j = JSON.stringify(list); while(j.length > 2e6 && list.length > 50){ list = list.slice(list.length >> 2); j = JSON.stringify(list); } localStorage.setItem(wallKey(), j); }catch(e){} }
  async function fetchWall(){
    lastFetch = performance.now();
    try{ const r = await wallApi(); if(!isJson(r)) throw 0; const list = await r.json(); if(Array.isArray(list)){ wallShared = true; strokes = list.map(fromBoard); paintAll(); return; } }catch(e){}
    wallShared = false; try{ const list = JSON.parse(localStorage.getItem(wallKey()) || '[]'); if(Array.isArray(list) && list.length !== strokes.length){ strokes = list.map(fromBoard); paintAll(); } }catch(e){}
  }
  // what's under the pen: the first thing the ray hits has to be one of the drawing layers (not a sink, or through a partition)
  const wallRay = new THREE.Raycaster(); let blockers = null;
  function blockersList(){
    if(blockers) return blockers; blockers = [];
    const box = new THREE.Box3(), c = new THREE.Vector3();
    FR.bathroom.traverse(o => { if(!o.isMesh || o.userData.surface !== undefined) return; box.setFromObject(o); box.getCenter(c); const [x, z] = toLocal('bathroom', c.x, c.z); if(x > B.x0 - .05 && x < B.x1 + .05 && z > B.z0 - .05 && z < B.z1 + .05) blockers.push(o); });
    return blockers;
  }
  function penAt(ndc){
    wallRay.setFromCamera(ndc, camera);
    const h = wallRay.intersectObjects([...overlays, ...blockersList()], false)[0];
    if(!h || h.distance > 5) return null;
    const th = thingOf(h.object);
    if(h.object.userData.surface === undefined) return th ? { thing: th } : null;
    const id = h.object.userData.surface;
    if(id === 'front' && Math.abs(toLocal('bathroom', h.point.x, h.point.z)[0] - DOORS.bathroom) < DWID / 2 + .06 && h.point.y < DHT + .08) return null; // that's the doorway
    const cubThing = id.startsWith('cub') && id.endsWith('-out') ? 'cubdoor' + id[3] : null;
    return { s: id, uv: [+Math.max(0, Math.min(1, h.uv.x)).toFixed(4), +Math.max(0, Math.min(1, 1 - h.uv.y)).toFixed(4)], thing: cubThing };
  }
  const thingOf = obj => { for(let o = obj; o; o = o.parent) if(o.userData && o.userData.thing) return o.userData.thing; return null; };
  function drawStart(ndc){
    if(!unlocked.bathroom || !inRoom('bathroom')) return false;
    const at = penAt(ndc); if(!at || !at.s) return false; // (the pens and swatches are clicks, not drawing)
    pen.stroke = { s: at.s, c: pen.color, w: NIBS[pen.nib], p: [at.uv] }; pen.click = at.thing; strokes.push(pen.stroke); drawStroke(pen.stroke);
    return true;
  }
  function drawMove(ndc){
    const st = pen.stroke; if(!st) return; const at = penAt(ndc); if(!at || at.s !== st.s) return; // a stroke stays on its own surface
    const S = SURF[st.s], last = st.p[st.p.length - 1], gap = Math.hypot((at.uv[0] - last[0]) * S.w, (at.uv[1] - last[1]) * S.h);
    if(gap < Math.max(.002, st.w * .4) || st.p.length >= 400) return;
    st.p.push(at.uv); drawStroke(st, st.p.length - 1); pen.click = null;
  }
  // let go: keep the stroke (or, if it was just a click on a cubicle door, it was a knock: hand that back)
  function drawEnd(){
    const st = pen.stroke, click = pen.click; pen.stroke = null; pen.click = null; if(!st) return null;
    if(click && st.p.length === 1){ strokes.pop(); paintAll(); return { click }; }
    if(wallShared) wallApi({ method: 'POST', body: JSON.stringify(st) }).then(r => { if(!isJson(r)){ wallShared = false; keepLocal(); } }).catch(() => { wallShared = false; keepLocal(); });
    else keepLocal();
    return null;
  }
  function setNib(i){ pen.nib = Math.max(0, Math.min(NIBS.length - 1, i)); say(`Pen: ${NIB_NAMES[pen.nib]}`, 1200); }

  cur = root; // (built: anything added from here on goes in the hallway)

  /* ---------- opening up: no fuss, the door just swings open ---------- */
  function open(k, already = false){
    unlocked[k] = true;
    (k === 'kitchen' ? kitchenLight : bathLight).intensity = 30; // (the room's own light: a bright pool under its panel)
    if(already) doors[k].open = 1; else ctx.creak && ctx.creak(); // (back from a meeting: it's still open)
    if(k === 'bathroom') fetchWall();
  }

  /* ---------- where you can walk ---------- */
  // the room's floor (once it's open): x, z in the world
  function walkable(x, z){
    for(const [k, r] of Object.entries(ROOMS)){ if(!unlocked[k]) continue; const [lx, lz] = toLocal(k, x, z); if(inRect(r, lx, lz, .05)) return true; }
    return false;
  }
  // the doorway itself, through the office's wall (once it's open)
  function doorway(x, z){
    for(const k of Object.keys(ROOMS)){ if(!unlocked[k]) continue; const [lx, lz] = toLocal(k, x, z); if(Math.abs(lx - DOORS[k]) < DWID / 2 && lz > FZ - .4 && lz < FZ + .4) return true; }
    return false;
  }
  function blocked(wx, wz){
    if(seated) return false;
    let [x, z] = toLocal('kitchen', wx, wz);
    if(unlocked.kitchen && inRect(K, x, z)){
      if(z > K.z1 - CD - .25 && x < CX1 + .2) return true;                        // the counter
      if(x > K.x1 - 1.0 && z > K.z1 - 1.0) return true;                          // the fridge
      if(TABLES.some(T => T.g.position.y > -.1 && T.g.position.y < .2 && new THREE.Vector3(0, 1, 0).applyQuaternion(T.g.quaternion).y > .9 && Math.hypot(x - T.g.position.x, z - T.g.position.z) < .62)) return true; // the tables (standing: wherever they've been pushed)
    }
    [x, z] = toLocal('bathroom', wx, wz);
    if(unlocked.bathroom && inRect(B, x, z)){
      if(z < WZ + .65 && x > SINKS[0] - .35 && x < SINKS[3] + .35) return true;   // the sinks
      if(x < B.x0 + .55 && z > URINALS[0] - .5 && z < URINALS[2] + .5) return true; // the urinals
      if(z > B.z1 - CUBD - .25 && x > CUB[0].x0 - .2) return true;                // the cubicles (meetings happen behind the door)
    }
    return false;
  }

  const vignette = document.createElement('div'); vignette.id = 'hallJitter'; vignette.hidden = true; hallEl.append(vignette);
  // the rooms behind the doors are only drawn when you could see into them: open, and you're not far off
  function roomVisibility(){
    for(const k of ['kitchen', 'bathroom']){
      const d = ctx.office.rooms[k], show = unlocked[k] && Math.hypot(player.x - d.x, player.z - d.z) < 14;
      if(FR[k].visible === show) continue;
      FR[k].visible = show;
      if(k === 'kitchen') for(const it of items) if(it.kitchen && !it.down) it.g.visible = show;
    }
  }
  function update(dt, t){
    roomVisibility();
    if(eotmDue && performance.now() > eotmDue && !eotmBusy && !(ctx.busy && ctx.busy())) eotmSubmit();
    if(performance.now() - eotmFetched > 90000 && !eotmBusy) fetchEotm(); // someone else may have beaten it
    updateItems(dt); updateDoors(dt); updateBits(dt); updateFlying(dt); placeHeld(dt);
    fridgeOpen += (fridgeWant - fridgeOpen) * Math.min(1, dt * 5); fridgeDoor.rotation.y = -fridgeOpen * Math.PI / 2; fridgeLight.intensity = fridgeOpen * 2;
    if(fridgeWant && !inRoom('kitchen')) fridgeWant = 0;
    const crock = items.filter(i => i.kitchen); // the crockery comes back a while after it's all been smashed
    if(crock.length && crock.every(i => i.down)){ if(!restockAt) restockAt = performance.now() + 15000; else if(performance.now() > restockAt){ restockAt = 0; stock(); } }
    if(boiling && performance.now() < boiling){ kettle.updateMatrixWorld(); const p = kettle.localToWorld(V(.14, .2, 0)); steam.forEach((s, i) => { const ph = ((t * .8) + i / steam.length) % 1; s.visible = true; s.position.set(p.x + ph * .05, p.y + ph * .3, p.z); s.material.opacity = .35 * (1 - ph); }); }
    else if(boiling){ boiling = 0; steam.forEach(s => { s.visible = false; }); }
    for(const d of cubDoors){ d.open += ((d.opening ? 1 : 0) - d.open) * Math.min(1, dt * 4); d.pv.rotation.y = -d.open * 1.6; }
    if(unlocked.bathroom && inRoom('bathroom') && performance.now() - lastFetch > (wallShared ? 8000 : 60000) && !pen.stroke) fetchWall();
    const j = jitter();
    vignette.hidden = !j; if(j) vignette.style.opacity = String(Math.min(1, j / 4) * .9);
    if(j){ const a = .012 + .02 * Math.min(1, j / 10); camera.position.x += (rnd() - .5) * a; camera.position.y += (rnd() - .5) * a; camera.rotation.z += (rnd() - .5) * a * 1.5; }
  }

  // back for more this visit: the doors you'd opened are still open, and Ross's sandwich is still gone
  if(saved.ate){ ateSandwich = true; sw.visible = false; }
  for(const k of ['kitchen', 'bathroom']) if(points >= UNLOCK[k]) open(k, true);
  if(points) ctx.showScore(points, '');
  return {
    update, onCardHit, speedBoost, throwBoost, walkable, doorway, blocked, use, drawStart, drawMove, drawEnd, keyE,
    staticRoot: root, // (physics.js: the kitchen and the toilets are solid)
    // knock over anything within r of a point (the bat, something flying past: physics.js). Returns how many.
    knockNear(at, r, vel, from){ let n = 0; const p = new THREE.Vector3(); for(const it of items){ if(it.down || !it.g.parent || !it.g.visible) continue; it.g.getWorldPosition(p); if(p.distanceTo(at) < r && knock(it, vel.clone(), 1.1, from)) n++; } return n; },
    nib: d => { if(unlocked.bathroom && inRoom('bathroom')){ setNib(pen.nib + d); return true; } return false; },
    hold, consume, throwHeld, get held(){ return held; }, get seated(){ return seated; }, stand, say,
    pickables: () => pickables,
    thingOf: obj => { for(let o = obj; o; o = o.parent) if(o.userData && o.userData.thing) return o.userData.thing; return null; },
    available: thing => (['coffee', 'fridge', 'beer', 'sandwich', 'sink', 'kettle'].includes(thing) || thing.startsWith('chair')) ? unlocked.kitchen && inRoom('kitchen') : thing.startsWith('swatch') || thing.startsWith('nib') || thing.startsWith('cubdoor') ? unlocked.bathroom && inRoom('bathroom') : false,
    setEngaged(n, on){ const d = cubDoors[n - 1]; if(!d || d.engaged === on) return; d.engaged = on; d.sign.material.map = on ? SIGN.engaged : SIGN.vacant; d.sign.material.needsUpdate = true; },
    cubicles: NCUB,
    // a cubicle's door, in the world: where it is, which way is in (dx, dz), how it's turned (ry: its inside is +z of that), how wide
    cubicleDoor(n){ const d = cubDoors[n - 1]; if(!d) return null; const [x, z] = toWorld('bathroom', (d.c.x0 + d.c.x1) / 2, d.zf), ry = FR.bathroom.rotation.y; return { x, z, ry: Math.PI + ry, rot: ry, dx: Math.sin(ry), dz: Math.cos(ry), w: d.c.x1 - d.c.x0, open(v){ d.opening = v; }, inside(v){ d.loo.visible = v; } }; },
    get unlocked(){ return { ...unlocked }; },
    get points(){ return points; }, addPoints: score, get eotmFrame(){ return eotmFrame; }, fridge,
    _test: { items: () => items, unlock: n => score(n), coffees: () => coffees, jitter, strokes: () => strokes, inRoom, flying: () => flying, decals: () => decals, shards: () => shards, fridge: v => { fridgeWant = v; }, eotm: () => eotm, eotmShared: () => eotmShared, engaged: n => cubDoors[n - 1].engaged },
  };
}
