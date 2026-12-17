/*
  The Happy Rooms: real physics in the office (Rapier: https://rapier.rs). It loads the first time you reach for something.

  Everything on and around the desks has a weight (office.js: MASS). Click it (or E) to pick it up, again to put it down,
  right click (or G) to throw it: the lighter it is, the further it goes. Anything heavier than LIFT you can't pick up:
  walk into it and keep walking to shove it along. The baseball bat in lost property (eggs.js) smashes things.

  Each thing stays part of the office's merged furniture (one draw for the lot) until it's touched: then its triangles are
  taken out of the merged mesh and it's a thing of its own, moved by its body. The walls, the fitted furniture and the rest
  are one solid mesh. Single player: everyone has their own office to wreck. The cleaners put it all back while you're in a
  meeting (tidy).
*/
const RAPIER_URL = 'https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.14.0/rapier.es.js';
const LIFT = 26;          // kg: anything heavier, you can only push about
const REACH = 2.4;        // m: how far away you can pick something up from
const THROW_J = 110;      // J: how hard you throw (a light thing tops out at MAX_V)
const MAX_V = 15;
const BAT = { len: .84, mass: 1, speed: 15, eff: 2 }; // the bat: its length, weight, the speed of its end in a swing, its "effective" mass in a hit

const NAMES = [
  [/^computer_monitor/, 'A monitor'], [/^computer_keyboard/, 'A keyboard'], [/^computer_mouse/, 'A mouse'], [/^computer_tower|^horizontal_desktop/, 'A computer'],
  [/^office_chair/, 'An office chair'], [/^desk1/, 'A desk'], [/^couch/, 'A sofa'], [/^armchair/, 'An armchair'], [/^beanbag/, 'A beanbag'],
  [/^pen/, 'A pen'], [/^paper_single/, 'A sheet of paper'], [/^paper_stack/, 'A pile of paper'], [/^mug/, 'A mug'], [/^glass/, 'A glass'], [/^books/, 'Some books'],
  [/^file_binder/, 'A ring binder'], [/^desk_phone/, 'A desk phone'], [/desklamp/, 'A desk lamp'], [/^elastic_ball/, 'A rubber band ball'],
];
const nameOf = m => (NAMES.find(([r]) => r.test(m)) || [0, 'That'])[1];
const kilos = m => m < 1 ? `${Math.round(m * 1000)} g` : `${Math.round(m)} kg`;

export function makePhysics(ctx){
  const { THREE, office, camera, player, hallEl, touch } = ctx;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const say = (t, ms) => ctx.say && ctx.say(t, ms);
  const game = () => ctx.game && ctx.game();
  const fx = new THREE.Group(); ctx.scene.add(fx); // the bat in your hands, sparks, keys off keyboards
  let R = null, world = null, events = null, starting = null, live = false;
  const items = [];          // { p, body, out, seats, cracked }
  const byHandle = new Map(); // collider handle -> item
  let held = null;           // { it, q, dist, pos, prev } or { bat: true }
  let swing = null;          // { t, hit: Set }
  let playerBody = null;
  const bits = [];           // key caps, glass: little bodies with meshes

  /* ---------- the things: from the office, once its models are in ---------- */
  office.ready.then(() => {
    for(const p of office.movables()){
      const it = { p, body: null, out: false, seats: [], home: { x: p.x, y: p.y || 0, z: p.wallZ !== undefined ? p.wallZ : p.z, ry: p.ry } };
      it.mat = new THREE.Matrix4().compose(V(it.home.x, it.home.y, it.home.z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), it.home.ry), V(1, 1, 1));
      it.inv = it.mat.clone().invert();
      // the seats that go with it (a chair's, a sofa's): they move with it
      for(const s of office.SEATS || []){
        const l = V(s.x, .4, s.z).applyMatrix4(it.inv), b = p.box;
        if(l.x > b.min.x - .1 && l.x < b.max.x + .1 && l.z > b.min.z - .1 && l.z < b.max.z + .1 && !s.owner){ s.owner = it; it.seats.push({ s, lx: l.x, lz: l.z, lh: s.heading - it.home.ry, home: { x: s.x, z: s.z, heading: s.heading } }); }
      }
      items.push(it);
    }
  }).catch(() => {});

  /* ---------- starting up: load Rapier, make the solid office, a body for each thing (asleep) ---------- */
  function start(quiet){
    if(starting) return starting;
    let slow = quiet ? 0 : setTimeout(() => say('Getting a grip…', 1500), 350);
    starting = (async () => {
      await office.ready;
      const mod = await import(RAPIER_URL); R = mod.default || mod; await R.init();
      world = new R.World({ x: 0, y: -9.81, z: 0 }); world.timestep = 1 / 60;
      events = new R.EventQueue(true);
      buildStatic();
      for(const it of items) addBody(it);
      playerBody = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(player.x, -30, player.z)); // (nothing on it: just something for the queries to leave out)
      for(const it of items) it.body.sleep();
      untangle();
      live = true; clearTimeout(slow);
      if(window.location.search.includes('physdebug')) console.info('physics: ' + items.length + ' things');
    })().catch(e => { clearTimeout(slow); console.warn('physics', e); starting = null; throw e; });
    return starting;
  }

  const solid = [];
  // the office's solid parts: every mesh that doesn't move, minus the movable things' triangles (they're bodies of their own)
  function buildStatic(){
    const skip = new Set();
    const skipAll = o => o && o.traverse(c => skip.add(c));
    for(const k of office.knockables) skipAll(k.holder);
    skipAll(office.glassDoors); skipAll(office.littleDoor);
    for(const s of ctx.skip ? ctx.skip() : []) skipAll(s);
    const cut = new Map(); // merged mesh -> the vertices to leave out
    for(const it of items) for(const r of it.p.ranges){ if(!cut.has(r.mesh)) cut.set(r.mesh, new Uint8Array(r.mesh.geometry.attributes.position.count)); cut.get(r.mesh).fill(1, r.start, r.start + r.count); }
    const pos = [], idx = []; const v = V();
    const roots = [office.root, ...(ctx.roots ? ctx.roots() : [])];
    for(const root of roots){
      root.updateMatrixWorld(true);
      root.traverse(o => {
        if(!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || skip.has(o) || o.userData.item || o.userData.noPhys) return;
        for(let a = o; a; a = a.parent) if(!a.visible) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        if(mats.every(m => !m || m.visible === false || (m.transparent && m.opacity < .25) || m.colorWrite === false)) return;
        const g = o.geometry, pa = g.attributes.position; if(!pa) return;
        const base = pos.length / 3, mask = cut.get(o);
        for(let i = 0; i < pa.count; i++){ v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); }
        if(g.index){ const ia = g.index.array; for(let i = 0; i + 2 < g.index.count; i += 3) idx.push(base + ia[i], base + ia[i + 1], base + ia[i + 2]); }
        else for(let i = 0; i + 2 < pa.count; i += 3){ if(mask && mask[i]) continue; idx.push(base + i, base + i + 1, base + i + 2); }
      });
    }
    const body = world.createRigidBody(R.RigidBodyDesc.fixed());
    solid.push(world.createCollider(R.ColliderDesc.trimesh(new Float32Array(pos), new Uint32Array(idx)).setFriction(.8).setRestitution(.1), body));
    solid.push(world.createCollider(R.ColliderDesc.cuboid(80, .5, 60).setTranslation(0, -.5, 0).setFriction(.8), body)); // (under it all: the floor, just in case)
    if(window.location.search.includes('physdebug')) console.info('physics: solid office ' + idx.length / 3 + ' triangles');
  }

  const isDesk = m => /^desk1/.test(m);
  function addBody(it){
    const p = it.p, b = p.box, h = it.home, heavy = p.mass > LIFT;
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), h.ry);
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(h.x, h.y, h.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
      .setLinearDamping(heavy ? 1.5 : .05).setAngularDamping(heavy ? 3 : .5).setCcdEnabled(p.mass < 4));
    if(heavy) body.setEnabledRotations(false, true, false, false); // (desks and sofas don't tip over: they slide)
    const sx = Math.max(.01, (b.max.x - b.min.x) / 2), sy = Math.max(.008, (b.max.y - b.min.y) / 2), sz = Math.max(.01, (b.max.z - b.min.z) / 2);
    const cx = (b.max.x + b.min.x) / 2, cy = b.min.y + sy, cz = (b.max.z + b.min.z) / 2; // (sitting on its base, even if it's paper-thin)
    const shrink = p.mass < 2 ? .9 : .94; // (a little smaller than the model, so neighbours that touch don't spring apart when they wake)
    it.cols = [];
    const col = (d, m) => { d.setMass(m).setFriction(heavy ? .9 : .6).setRestitution(p.mass < 1 ? .25 : .1).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(Math.max(15, p.mass * 40)); const c = world.createCollider(d, body); byHandle.set(c.handle, it); it.cols.push(c); return c; };
    if(isDesk(p.m)){ // a top and a leg at each corner: things fit underneath (the computers under the desks do)
      col(R.ColliderDesc.cuboid(sx * .98, .025, sz * .98).setTranslation(cx, b.max.y - .025, cz), p.mass * .7);
      const lh = (b.max.y - b.min.y - .05) / 2;
      for(const [ax, az] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) col(R.ColliderDesc.cuboid(.04, lh, .04).setTranslation(cx + ax * (sx - .07), b.min.y + lh, cz + az * (sz - .07)), p.mass * .075);
    }else col(R.ColliderDesc.cuboid(sx * shrink, sy, sz * shrink).setTranslation(cx, cy, cz), p.mass);
    it.body = body; it.r = Math.hypot(sx, sy, sz);
  }

  // things that start out overlapping a wall or each other would fly apart when they wake: make them a little smaller;
  // anything still in a wall after that stays put (it's still part of the office: you just can't move it)
  function untangle(){
    world.propagateModifiedBodyPositionsToColliders(); world.updateSceneQueries();
    let shrunk = 0, stuck = 0;
    const overlaps = c => { // what this collider's in (a little smaller and a little higher, so things just touching don't count)
      const he = c.halfExtents(), t = c.translation(), r = c.rotation(), out = { wall: false, others: [] }, me = byHandle.get(c.handle);
      world.intersectionsWithShape({ x: t.x, y: t.y + .012, z: t.z }, r, new R.Cuboid(he.x * .96 - .004, Math.max(.002, he.y * .96 - .006), he.z * .96 - .004), o => {
        const ot = byHandle.get(o.handle); if(ot && ot !== me) out.others.push(ot); return true;
      }, undefined, undefined, undefined, playerBody);
      out.wall = !!inWall(c);
      return out;
    };
    for(const it of items){
      for(const c of it.cols){
        for(let tries = 0; tries < 5; tries++){
          const o = overlaps(c);
          // overlapping something else: the lighter one gives way (gets a little narrower); desk tops don't (things sit on them)
          const give = o.others.some(ot => ot.p.mass >= it.p.mass) && !(isDesk(it.p.m) && c === it.cols[0]);
          if(!o.wall && !give) break;
          if(o.wall && nudgeOut(it, c)) continue; // (in a wall: out of it, if that's not far)
          if(tries < 4){ const he = c.halfExtents(); c.setHalfExtents({ x: he.x * .88, y: he.y, z: he.z * .88 }); shrunk++; world.updateSceneQueries(); }
          else if(o.wall) it.stuck = true;
        }
      }
      if(it.stuck){ it.body.setBodyType(R.RigidBodyType.Fixed, false); stuck++; }
    }
    if(window.location.search.includes('physdebug')) console.info('physics: shrunk ' + shrunk + ', stuck ' + stuck + ' ' + items.filter(i => i.stuck).map(i => i.p.m).join());
  }
  // the deepest it goes into the solid office: not counting a shallow overlap straight up or down (something sat on it, or it on something)
  function inWall(c){
    let worst = null;
    for(const sc of solid){ const k = c.contactCollider(sc, 0); if(k && k.distance < -.004 && !(Math.abs(k.normal2.y) > .7 && k.distance > -.035) && (!worst || k.distance < worst.distance)) worst = k; }
    return worst;
  }
  // still in a wall: move it out of it (sideways or up, never down), if that's only a little way
  function nudgeOut(it, c){
    for(let n = 0; n < 4; n++){
      const worst = inWall(c);
      if(!worst) return true;
      const d = -worst.distance + .004, nx = worst.normal2.x, ny = it.p.mass > LIFT ? 0 : Math.max(0, worst.normal2.y), nz = worst.normal2.z; // (the big things only sideways)
      if(d > .12) return false;
      const t = it.body.translation(); it.body.setTranslation({ x: t.x + nx * d, y: t.y + ny * d, z: t.z + nz * d }, false);
      it.home.x += nx * d; it.home.y += ny * d; it.home.z += nz * d; it.nudged = true;
      world.propagateModifiedBodyPositionsToColliders();
    }
    return false;
  }

  /* ---------- lifting a thing out of the merged furniture: its own model, moved by its body ---------- */
  function hideRanges(it, on){
    for(const r of it.p.ranges){
      const a = r.mesh.geometry.attributes.position, arr = a.array, s = r.start * 3, e = (r.start + r.count) * 3;
      if(on){ if(!r.orig) r.orig = arr.slice(s, e); arr.fill(0, s, e); for(let i = s + 1; i < e; i += 3) arr[i] = -50; } // (squashed to a point out of sight)
      else if(r.orig) arr.set(r.orig, s);
      a.needsUpdate = true;
    }
  }
  function detach(it){
    if(it.out) return;
    it.out = true; hideRanges(it, true);
    const hd = it.p.holder; office.root.add(hd);
    hd.traverse(o => { if(o.isMesh){ o.castShadow = true; o.receiveShadow = true; } });
    syncOne(it);
  }
  function syncOne(it){
    const t = it.body.translation(), q = it.body.rotation(), hd = it.p.holder;
    hd.position.set(t.x, t.y, t.z); hd.quaternion.set(q.x, q.y, q.z, q.w);
  }
  const _up = V(), _q = new THREE.Quaternion();
  function upright(it){ const q = it.body.rotation(); _q.set(q.x, q.y, q.z, q.w); return _up.set(0, 1, 0).applyQuaternion(_q).y > .85; }
  const yawOf = it => { const q = it.body.rotation(); _q.set(q.x, q.y, q.z, q.w); const f = V(0, 0, 1).applyQuaternion(_q); return Math.atan2(f.x, f.z); };

  // after each step: the things that moved follow their bodies, their place in the walking grid, their seats, the PCs
  function follow(){
    for(const it of items){
      if(!it.out) continue;
      const asleep = it.body.isSleeping();
      if(!asleep || it.dirty){ syncOne(it); it.dirty = !asleep; }
      const t = it.body.translation(), up = upright(it), isHeld = held && held.it === it, yaw = up ? yawOf(it) : 0;
      const lin = it.body.linvel(), still = asleep || Math.hypot(lin.x, lin.y, lin.z) < .3;
      if(it.p.foot){
        const want = up && !isHeld && (still || it.p.mass > LIFT);
        const f = it.p.foot;
        if(want && (!f.on || Math.abs(f.x - t.x) > .03 || Math.abs(f.z - t.z) > .03 || Math.abs(f.ry - yaw) > .03)) office.moveFoot(it.p, t.x, t.z, yaw, true);
        else if(!want && f.on) office.moveFoot(it.p, t.x, t.z, yaw, false);
      }
      for(const sl of it.seats){
        const c = Math.cos(yaw), s = Math.sin(yaw);
        sl.s.x = t.x + sl.lx * c + sl.lz * s; sl.s.z = t.z - sl.lx * s + sl.lz * c; sl.s.heading = sl.lh + yaw; sl.s.off = !up || isHeld || t.y > 1;
        if(sl.s.pick) sl.s.pick.position.set(sl.s.x, sl.s.off ? -10 : .45, sl.s.z);
      }
      it.p.at = { x: t.x, y: t.y + .3, z: t.z }; it.p.usable = up && !isHeld && still && t.y > .5 && !it.p.broken; // (the computers: eggs.js)
    }
  }

  /* ---------- finding a thing: along a ray (the middle of the screen, or the mouse) ---------- */
  const _r = new THREE.Ray(), _hit = V();
  function boxPick(ray, far){ // before Rapier's in: the things' boxes where they started
    let best = null, bd = far;
    for(const it of items){
      _r.copy(ray).applyMatrix4(it.inv);
      if(_r.intersectBox(it.p.box, _hit)){ const d = _hit.distanceTo(_r.origin); if(d < bd){ bd = d; best = it; } }
    }
    return best;
  }
  function rayPick(ray, far){
    const hit = world.castRay(new R.Ray(ray.origin, ray.direction), far, true, undefined, undefined, undefined, playerBody, c => !(held && held.it && byHandle.get(c.handle) === held.it));
    if(!hit) return null;
    return byHandle.get(hit.collider.handle) || null;
  }
  const pickThing = (ray, far = REACH) => live ? rayPick(ray, far) : boxPick(ray, far);

  /* ---------- holding a thing ---------- */
  const ui = document.createElement('div'); ui.id = 'hallPhysUI'; ui.hidden = true; hallEl.append(ui);
  const btn = document.createElement('button'); btn.id = 'hallPhysBtn'; btn.hidden = true; btn.textContent = 'Put down'; hallEl.append(btn);
  btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); putDown(); });
  function refreshUI(){
    ui.hidden = !held; btn.hidden = !(held && touch);
    if(!held) return;
    if(held.bat){ ui.textContent = touch ? 'Baseball bat · tap to swing' : 'Baseball bat · left click or E to swing · right click or G to throw it'; btn.textContent = 'Drop it'; return; }
    const m = held.it.p.mass;
    ui.textContent = `${nameOf(held.it.p.m)} · ${kilos(m)} · ${touch ? 'tap to throw' : 'left click or E to put it down · right click or G to throw'}`; btn.textContent = 'Put down';
  }
  const handsFull = () => { const g = game(); return !!(g && g.held); };
  async function grab(it){
    if(held) return false;
    if(handsFull()){ say('Your hands are full.', 1800); return true; }
    if(it.p.mass > LIFT){ say(`${nameOf(it.p.m)}: ${kilos(it.p.mass)}. Too heavy to lift: walk into it to shove it.`, 2600); start().catch(() => {}); return true; }
    try{ await start(); }catch(e){ return false; }
    if(held) return true;
    detach(it);
    const b = it.body; b.setBodyType(R.RigidBodyType.KinematicPositionBased, true);
    const q = b.rotation(); _q.set(q.x, q.y, q.z, q.w);
    held = { it, q: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -player.heading).multiply(_q), dist: .55 + Math.min(.6, it.r), pos: V().copy(b.translation()), prev: V().copy(b.translation()), vel: V() };
    ctx.noise && ctx.noise(.06, 900, 500, .12, 2);
    refreshUI(); return true;
  }
  function letGo(){ const h = held; held = null; refreshUI(); if(!h || h.bat) return h; h.it.body.setBodyType(R.RigidBodyType.Dynamic, true); h.it.dirty = true; return h; }
  function putDown(){
    if(!held) return false;
    if(held.bat){ dropBat(V(0, 0, 0)); return true; }
    const h = letGo(); h.it.body.setLinvel({ x: h.vel.x * .5, y: Math.min(0, h.vel.y), z: h.vel.z * .5 }, true); h.it.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    return true;
  }
  function throwHeld(dir){
    if(!held) return false;
    const m = held.bat ? BAT.mass : held.it.p.mass, v = Math.min(MAX_V, Math.sqrt(2 * THROW_J / m));
    const vel = dir.clone().normalize().multiplyScalar(v).add(V(0, 1.2 + 1.5 / (1 + m), 0)).addScaledVector(walkVel, 1);
    ctx.noise && ctx.noise(.22, 1600, 400, Math.min(.3, .1 + m * .02), 1);
    if(held.bat){ dropBat(vel); return true; }
    const h = letGo(), spin = 8 / (1 + m * .6);
    h.it.body.setLinvel({ x: vel.x, y: vel.y, z: vel.z }, true);
    h.it.body.setAngvel({ x: (Math.random() - .5) * spin, y: (Math.random() - .5) * spin, z: (Math.random() - .5) * spin }, true);
    h.it.thrownFrom = V(player.x, 0, player.z);
    return true;
  }
  const _fw = V(), _tg = V(), _off = V();
  function moveHeld(dt){
    if(!held || held.bat) return;
    const it = held.it, m = it.p.mass, b = it.p.box;
    camera.getWorldDirection(_fw);
    const eye = camera.position;
    let dist = held.dist;
    // not through walls: pull it in if there's something solid in the way
    const hit = world.castRay(new R.Ray(eye, _fw), dist + it.r * .6, true, undefined, undefined, undefined, playerBody, c => { const o = byHandle.get(c.handle); return !o || (o !== it && o.p.mass > LIFT); });
    if(hit){ const t = hit.timeOfImpact ?? hit.toi; dist = Math.max(.35, t - it.r * .6); }
    _tg.copy(eye).addScaledVector(_fw, dist); _tg.y -= Math.min(.3, m * .02); // (heavier things sag)
    _tg.y = Math.max(_tg.y, .05 + (b.max.y - b.min.y) / 2);
    const rot = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), player.heading).multiply(held.q);
    _off.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2).applyQuaternion(rot); // (hold it by its middle)
    _tg.sub(_off);
    const k = 1 - Math.exp(-dt * 22 / (1 + m / 4));
    held.prev.copy(held.pos); held.pos.lerp(_tg, k);
    held.vel.copy(held.pos).sub(held.prev).divideScalar(Math.max(dt, 1e-3));
    it.body.setNextKinematicTranslation({ x: held.pos.x, y: held.pos.y, z: held.pos.z });
    it.body.setNextKinematicRotation({ x: rot.x, y: rot.y, z: rot.z, w: rot.w });
    it.dirty = true;
  }

  /* ---------- shoving the heavy things: walk into one and keep going ---------- */
  let shoving = 0, shoveMass = 0;
  function shove(heading, dt){
    const dx = -Math.sin(heading), dz = -Math.cos(heading);
    if(!live){ const it = boxPick(new THREE.Ray(V(player.x, .45, player.z), V(dx, 0, dz)), .8); if(it && it.p.foot) start().catch(() => {}); return false; }
    // what's right in front of you, knee to waist high
    let it = null, best = 1e9;
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), heading);
    world.intersectionsWithShape({ x: player.x + dx * .45, y: .45, z: player.z + dz * .45 }, { x: q.x, y: q.y, z: q.z, w: q.w }, new R.Cuboid(.22, .3, .2), c => {
      const o = byHandle.get(c.handle); if(!o || !o.p.foot || o.stuck) return true;
      const t = o.body.translation(), d = Math.hypot(t.x - player.x, t.z - player.z); if(d < best){ best = d; it = o; } return true;
    }, undefined, undefined, undefined, playerBody);
    if(!it || (held && held.it === it)) return false;
    detach(it);
    const m = it.p.mass, sp = 2.1 * Math.min(1, 26 / m), lv = it.body.linvel();
    it.body.setLinvel({ x: dx * sp, y: lv.y, z: dz * sp }, true);
    if(m > LIFT){ const w = it.body.angvel(); it.body.setAngvel({ x: 0, y: w.y * .8, z: 0 }, true); }
    shoving = .15; shoveMass = m;
    scrape(m, dt);
    // whatever's sat on a desk that isn't part of it (the cups and the like: hallgame.js) goes over
    const t = it.body.translation();
    for(const k of office.knockables){ const p = k.holder.position; if(p.y > .5 && Math.hypot(p.x - t.x, p.z - t.z) < it.r){ const g = game(); if(g) g.onCardHit(k.holder, V(dx, .3, dz).multiplyScalar(1.5), null); } }
    return true;
  }
  let scrapeT = 0;
  function scrape(m, dt){ scrapeT -= dt; if(scrapeT > 0) return; scrapeT = .16; ctx.noise && ctx.noise(.18, 260 + 2000 / m, 120, Math.min(.22, .08 + m * .002), 1.2); }
  const speedScale = () => held && !held.bat ? 1 / (1 + held.it.p.mass / 18) : shoving > 0 ? Math.min(1, 2.1 * Math.min(1, 26 / shoveMass) / 2.3) : 1;

  /* ---------- the bat ---------- */
  const batG = new THREE.Group(); // its handle at 0, along +y
  {
    const wood = new THREE.MeshStandardMaterial({ color: '#c99a5b', roughness: .55 }), grip = new THREE.MeshStandardMaterial({ color: '#1d1d22', roughness: .9 });
    const pts = [[0, .0], [.017, 0], [.017, .012], [.013, .02], [.0135, .25], [.016, .36], [.024, .5], [.031, .66], [.033, .8], [.03, .835], [0, .84]].map(([r, y]) => new THREE.Vector2(r, y));
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 12), wood); batG.add(body);
    const g = new THREE.Mesh(new THREE.CylinderGeometry(.0145, .0145, .2, 10), grip); g.position.y = .13; batG.add(g);
    batG.traverse(o => { o.castShadow = true; });
  }
  let batIt = null; // the bat when it's lying about (a body of its own)
  function takeBat(){
    if(held && held.bat) return true;
    if(held || handsFull()){ say('Your hands are full.', 1800); return false; }
    held = { bat: true }; fx.add(batG); refreshUI(); start(true).catch(() => {});
    say(touch ? 'Tap to swing.' : 'Left click (or E) to swing. Right click (or G) to throw it.', 2600);
    return true;
  }
  function dropBat(vel){
    held = null; refreshUI();
    const at = camera.localToWorld(V(.18, -.25, -.5));
    if(!live){ fx.remove(batG); return; }
    if(!batIt){
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setCcdEnabled(true).setAngularDamping(.3));
      const c = world.createCollider(R.ColliderDesc.capsule(BAT.len / 2 - .03, .03).setTranslation(0, BAT.len / 2, 0).setMass(BAT.mass).setFriction(.5).setRestitution(.3).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(20), body);
      batIt = { bat: true, body, out: true, p: { m: 'bat', mass: BAT.mass, box: new THREE.Box3(V(-.03, 0, -.03), V(.03, BAT.len, .03)), holder: batG, ranges: [] }, seats: [], r: BAT.len / 2 };
      byHandle.set(c.handle, batIt);
    }else{ batIt.body.setBodyType(R.RigidBodyType.Dynamic, true); batIt.body.setTranslation({ x: at.x, y: at.y, z: at.z }, true); }
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), camera.getWorldDirection(V()).add(V(0, .3, 0)).normalize());
    batIt.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    batIt.body.setLinvel({ x: vel.x, y: vel.y, z: vel.z }, true);
    batIt.body.setAngvel({ x: vel.length() * 1.5, y: 0, z: 0 }, true);
    fx.remove(batG); office.root.add(batG); batG.position.copy(at); batG.quaternion.copy(q);
  }
  function pickUpBat(){ // from the floor
    if(!batIt || held || handsFull()) return false;
    batIt.body.setBodyType(R.RigidBodyType.KinematicPositionBased, true); batIt.body.setTranslation({ x: 0, y: -20, z: 0 }, true);
    office.root.remove(batG); held = { bat: true }; fx.add(batG); refreshUI(); return true;
  }
  // its pose in your hands, in the camera's frame: th sweeps right (+) to left (-), el lifts it
  const _d = V(), _h = V();
  function batPose(th, el, hand){
    _d.set(Math.sin(th) * Math.cos(el), Math.sin(el), -Math.cos(th) * Math.cos(el)).normalize();
    batG.position.copy(camera.localToWorld(_h.copy(hand)));
    const dw = _d.clone().applyQuaternion(camera.quaternion);
    batG.quaternion.setFromUnitVectors(V(0, 1, 0), dw);
    return dw;
  }
  const SWING = .3;
  function startSwing(){ if(!held || !held.bat || swing) return; swing = { t: 0, hit: new Set(), wall: false }; ctx.noise && ctx.noise(.2, 600, 2400, .18, 1.5); start().catch(() => {}); }
  const _seg = V(), _tip = V();
  function updateBat(dt){
    if(!held || !held.bat) return;
    camera.updateMatrixWorld();
    if(!swing){ batPose(.6 + Math.sin(performance.now() / 700) * .02, .9, V(.25, -.33, -.4)); return; }
    // (in little steps, so a slow frame doesn't swing straight past things)
    const end = swing.t + dt;
    while(swing && swing.t < end){
      swing.t = Math.min(end, swing.t + .015);
      const k = Math.min(1, swing.t / SWING), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const th = 1.35 - e * 2.9, el = .95 - Math.sin(e * Math.PI) * 1.3 + e * .3; // (down through whatever you're looking at)
      const prevTip = swing.tip ? swing.tip.clone() : null;
      const dw = batPose(th, el, V(.18 - e * .2, -.26, -.3 - Math.sin(e * Math.PI) * .12));
      _tip.copy(batG.position).addScaledVector(dw, BAT.len); swing.tip = _tip.clone();
      if(k > .12 && k < .88) batHits(dw, prevTip);
      if(k >= 1) swing = null;
    }
  }
  function batHits(dw, prevTip){
    if(!live) return;
    const mid = V().copy(batG.position).addScaledVector(dw, BAT.len * .62);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dw);
    const vel = prevTip ? _tip.clone().sub(prevTip).normalize().multiplyScalar(BAT.speed) : V();
    vel.y += 2;
    const found = []; // (the world can't be changed while it's being asked: hit them after)
    world.intersectionsWithShape(mid, { x: q.x, y: q.y, z: q.z, w: q.w }, new R.Capsule(BAT.len * .22, .06), c => { found.push(byHandle.get(c.handle) || null); return true; }, undefined, undefined, undefined, playerBody);
    const dir = vel.clone().normalize();
    for(const it of found){
      if(!it){ if(!swing.wall){ swing.wall = true; ctx.noise && ctx.noise(.12, 500, 200, .35, 2); ctx.blip && ctx.blip(160, 90, .1, .12); } continue; }
      if(it === batIt || swing.hit.has(it)) continue;
      swing.hit.add(it);
      const m = it.p.mass, j = 2 * BAT.eff * m / (BAT.eff + m) * BAT.speed; // (an elastic-ish hit: the lighter it is, the faster it goes)
      detach(it);
      it.body.applyImpulseAtPoint({ x: dir.x * j, y: dir.y * j, z: dir.z * j }, { x: _tip.x, y: _tip.y, z: _tip.z }, true);
      it.thrownFrom = V(player.x, 0, player.z);
      thwack(it, j / m);
    }
    // the cups and things on the desks (hallgame.js knocks them over itself)
    const g = game(); if(g) for(const k of office.knockables){ const p = k.holder.getWorldPosition(V()); if(distToSeg(p, batG.position, _tip) < .16) g.onCardHit(k.holder, vel.clone().multiplyScalar(.5), V(player.x, 0, player.z)); }
  }
  const distToSeg = (p, a, b) => { const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq())); return a.clone().addScaledVector(ab, t).distanceTo(p); };

  /* ---------- hits, bangs and things breaking ---------- */
  function thwack(it, dv){
    const m = it.p.m;
    ctx.noise && ctx.noise(.14, /^computer|^horizontal/.test(m) ? 2200 : 900, 300, Math.min(.4, .12 + dv * .02), 1.6);
    ctx.blip && ctx.blip(220, 110, .08, Math.min(.2, .05 + dv * .01));
    if(dv > 3) breakIt(it, dv);
  }
  function bang(it, force){ // something hit something hard: a sound for it, and maybe it breaks
    const m = it.p.mass, n = it.p.m, loud = Math.min(1, Math.log10(1 + force / (m * 40)) * .7);
    if(loud < .05) return;
    const soft = /^(couch|armchair|beanbag|paper|books)/.test(n), metal = /^(computer_tower|horizontal|desk1)/.test(n);
    ctx.noise && ctx.noise(soft ? .12 : .08, soft ? 300 : metal ? 1300 : 2400, soft ? 120 : 500, loud * (soft ? .12 : .3), soft ? .8 : 2);
    if(metal && loud > .3) ctx.blip && ctx.blip(180 + 300 / m, 120, .12, loud * .08);
    if(force > m * 250) breakIt(it, force / (m * 60));
  }
  // monitors crack, keyboards lose keys
  const crackTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = 'rgba(10,12,16,.55)'; g.fillRect(0, 0, 256, 256);
    const line = (x, y, a, len, w) => { if(len < 8 || w < .3) return; const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); line(x2, y2, a + (Math.random() - .5) * .9, len * .7, w * .75); if(Math.random() < .45) line(x2, y2, a + (Math.random() < .5 ? .9 : -.9), len * .5, w * .6); };
    g.strokeStyle = 'rgba(235,245,255,.85)'; const cx = 110 + Math.random() * 40, cy = 100 + Math.random() * 40;
    for(let i = 0; i < 9; i++) line(cx, cy, i / 9 * Math.PI * 2 + Math.random() * .4, 30 + Math.random() * 30, 2.2);
    g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  function breakIt(it, how){
    const n = it.p.m;
    if(/^computer_monitor/.test(n) && !it.cracked){
      it.cracked = true; const b = it.p.box, w = (b.max.x - b.min.x) * .82, h = (b.max.y - b.min.y) * .55;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.position.set((b.min.x + b.max.x) / 2, b.min.y + (b.max.y - b.min.y) * .6, b.max.z + .004); m.userData.crack = true; it.p.holder.add(m);
      ctx.noise && ctx.noise(.3, 5200, 2600, .3, 1.4); setTimeout(() => ctx.noise && ctx.noise(.15, 7000, 4000, .15, 2), 40);
      sparks(it.p.holder.localToWorld(m.position.clone()), 14);
      it.p.broken = true;
      return;
    }
    if(/^computer_keyboard/.test(n) && (it.keys || 0) < 3){ it.keys = (it.keys || 0) + 1; keyCaps(it, 5 + Math.round(Math.min(5, how))); }
  }
  const sparkMat = new THREE.MeshBasicMaterial({ color: '#fff3a0', toneMapped: false });
  const sparksL = [];
  function sparks(at, n){
    for(let i = 0; i < n; i++){ const s = new THREE.Mesh(new THREE.BoxGeometry(.008, .008, .008), sparkMat); s.position.copy(at); fx.add(s); sparksL.push({ m: s, v: V((Math.random() - .5) * 3, Math.random() * 2.5, (Math.random() - .5) * 3), life: .4 + Math.random() * .4 }); }
  }
  const capMat = new THREE.MeshStandardMaterial({ color: '#d8d6cf', roughness: .7 }), capGeo = new THREE.BoxGeometry(.016, .008, .016);
  function keyCaps(it, n){
    const t = it.body.translation();
    for(let i = 0; i < n; i++){
      const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(t.x + (Math.random() - .5) * .3, t.y + .05, t.z + (Math.random() - .5) * .1).setLinvel((Math.random() - .5) * 2, 1 + Math.random() * 2, (Math.random() - .5) * 2).setAngvel({ x: Math.random() * 20, y: Math.random() * 20, z: Math.random() * 20 }).setCcdEnabled(true));
      world.createCollider(R.ColliderDesc.cuboid(.008, .004, .008).setMass(.004).setRestitution(.3).setFriction(.6), b);
      const m = new THREE.Mesh(capGeo, capMat); fx.add(m); bits.push({ b, m });
    }
    while(bits.length > 60){ const o = bits.shift(); world.removeRigidBody(o.b); fx.remove(o.m); }
    ctx.noise && ctx.noise(.12, 4200, 2600, .2, 2);
  }
  function updateBits(dt){
    for(const o of bits){ if(o.b.isSleeping()) continue; const t = o.b.translation(), q = o.b.rotation(); o.m.position.set(t.x, t.y, t.z); o.m.quaternion.set(q.x, q.y, q.z, q.w); }
    for(let i = sparksL.length - 1; i >= 0; i--){ const s = sparksL[i]; s.life -= dt; s.v.y -= 9.8 * dt; s.m.position.addScaledVector(s.v, dt); if(s.life <= 0 || s.m.position.y < 0){ fx.remove(s.m); sparksL.splice(i, 1); } }
  }
  // fast things going past the cups on the desks knock them over (they're hallgame.js's)
  function sweepCups(){
    const g = game(); if(!g) return;
    for(const it of items){
      if(!it.out || it.body.isSleeping() || (held && held.it === it)) continue;
      const v = it.body.linvel(), sp = Math.hypot(v.x, v.y, v.z); if(sp < 1.2) continue;
      const t = it.body.translation();
      for(const k of office.knockables){ const p = k.holder.position; if(Math.abs(p.y - t.y) < it.r + .2 && Math.hypot(p.x - t.x, p.z - t.z) < it.r * .8 + .1) g.onCardHit(k.holder, V(v.x, v.y, v.z), it.thrownFrom || null); }
    }
  }

  /* ---------- walking into the lighter things pushes them along (gently: no faster than you're walking) ---------- */
  let pushShape = null;
  function pushAround(){
    const sp = walkVel.length(); if(sp < .15 || sp > 4 || (ctx.seated && ctx.seated())) return; // (not when you've just been moved: sat down, stood up)
    pushShape ||= new R.Capsule(.3, .27);
    const wx = walkVel.x / sp, wz = walkVel.z / sp;
    const found = new Set();
    world.intersectionsWithShape({ x: player.x, y: .6 + (ctx.jumpY ? ctx.jumpY() : 0), z: player.z }, { x: 0, y: 0, z: 0, w: 1 }, pushShape, c => { const it = byHandle.get(c.handle); if(it) found.add(it); return true; }, undefined, undefined, undefined, playerBody);
    for(const it of found){
      if(!it || it.p.mass > LIFT || (held && held.it === it) || (it.bat && held && held.bat)) continue;
      const t = it.body.translation(); let rx = t.x - player.x, rz = t.z - player.z; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
      if(rx * wx + rz * wz < -.2) continue; // (it's behind you)
      let dx = wx * .6 + rx * .4, dz = wz * .6 + rz * .4; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      const want = sp * 1.15 * Math.min(1, 15 / it.p.mass), v = it.body.linvel(), along = v.x * dx + v.z * dz;
      if(!it.bat) detach(it);
      if(along < want) it.body.setLinvel({ x: v.x + dx * (want - along), y: v.y, z: v.z + dz * (want - along) }, true);
    }
  }

  /* ---------- each frame ---------- */
  let acc = 0;
  const walkVel = V(); let lastP = null;
  function update(dt){
    if(lastP){ walkVel.set((player.x - lastP.x) / Math.max(dt, 1e-3), 0, (player.z - lastP.z) / Math.max(dt, 1e-3)); if(walkVel.length() > 6) walkVel.set(0, 0, 0); } lastP = { x: player.x, z: player.z };
    shoving = Math.max(0, shoving - dt);
    updateBat(dt);
    if(!live) return;
    if(batIt && batIt.out && !(held && held.bat) && batG.parent === office.root){ const t = batIt.body.translation(), q = batIt.body.rotation(); batG.position.set(t.x, t.y, t.z); batG.quaternion.set(q.x, q.y, q.z, q.w); }
    moveHeld(dt);
    pushAround();
    acc += Math.min(dt, .1);
    let steps = 0;
    while(acc >= world.timestep && steps < 4){
      world.step(events); acc -= world.timestep; steps++;
      events.drainContactForceEvents(e => {
        const a = byHandle.get(e.collider1()), b = byHandle.get(e.collider2()), f = e.totalForceMagnitude();
        if((a && held && held.it === a) || (b && held && held.it === b)) return; // (pushing things about with what you're holding: no bangs)
        for(const it of [a, b]){ if(!it || it.bat) continue; if(!it.out) detach(it); bang(it, f); }
      });
    }
    // anything that's woken up (knocked, landed on) comes out of the merged furniture
    for(const it of items) if(!it.out && !it.body.isSleeping()) detach(it);
    follow(); sweepCups(); updateBits(dt);
  }

  /* ---------- the cleaners: everything back where it was ---------- */
  function tidy(){
    if(held && !held.bat) letGo();
    for(const it of items){
      if(!it.out) continue;
      it.out = false; it.p.holder.parent && it.p.holder.parent.remove(it.p.holder); hideRanges(it, false);
      it.p.holder.children.filter(c => c.userData.crack).forEach(c => it.p.holder.remove(c)); it.cracked = false; it.keys = 0; it.p.broken = false;
      const h = it.home, q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), h.ry);
      if(it.body){ it.body.setBodyType(it.stuck ? R.RigidBodyType.Fixed : R.RigidBodyType.Dynamic, false); it.body.setTranslation({ x: h.x, y: h.y, z: h.z }, false); it.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, false); it.body.setLinvel({ x: 0, y: 0, z: 0 }, false); it.body.setAngvel({ x: 0, y: 0, z: 0 }, false); it.body.sleep(); }
      it.p.holder.position.set(h.x, h.y, h.z); it.p.holder.quaternion.copy(q);
      if(it.p.foot) office.moveFoot(it.p, h.x, h.z, h.ry, true);
      for(const sl of it.seats){ Object.assign(sl.s, sl.home); sl.s.off = false; if(sl.s.pick) sl.s.pick.position.set(sl.s.x, .45, sl.s.z); }
      it.p.at = null; it.p.usable = false;
    }
    for(const o of bits){ world.removeRigidBody(o.b); fx.remove(o.m); } bits.length = 0;
    if(batIt && !(held && held.bat)){ batIt.body.setBodyType(R.RigidBodyType.KinematicPositionBased, true); batIt.body.setTranslation({ x: 0, y: -20, z: 0 }, true); office.root.remove(batG); }
  }
  const messy = () => items.some(it => it.out);

  return {
    update, start, tidy, messy,
    _wakeAll(){ for(const it of items) if(!it.stuck){ detach(it); it.body.wakeUp(); } }, // (for testing: everything at once)
    holding: () => !!held, holdingBat: () => !!(held && held.bat),
    // a click (or E) with nothing in your hands: is there something to pick up along this ray?
    tryGrab(ray){
      if(held) return false;
      if(live && batIt && batG.parent === office.root){ const h = world.castRay(new R.Ray(ray.origin, ray.direction), REACH, true, undefined, undefined, undefined, playerBody); if(h && byHandle.get(h.collider.handle) === batIt) return pickUpBat(); }
      const it = pickThing(ray); if(!it) return false;
      grab(it); return true;
    },
    // what you're looking at that you could pick up (or shove), as a prompt: null if nothing
    prompt(ray){
      if(held) return null;
      const it = pickThing(ray); if(!it) return null;
      if(it.bat) return touch ? 'Tap the bat to pick it up' : 'Click the bat (or E) to pick it up';
      const n = nameOf(it.p.m).replace(/^(An?|Some) /, 'the '), w = kilos(it.p.mass);
      if(it.p.mass > LIFT) return `Walk into ${n} to shove it · ${w}`;
      if(/^office_chair/.test(it.p.m)) return `${touch ? 'Tap' : 'Click'} the seat to sit, the back to pick it up · ${w}`;
      return touch ? `Tap ${n} to pick it up · ${w}` : `Click ${n} (or E) to pick it up · ${w}`;
    },
    primary(){ if(!held) return false; if(held.bat){ startSwing(); return true; } return putDown(); },
    throwHeld, putDown, takeBat, shove, speedScale,
    // a thrown thing (a cup, a rubber chicken: hallgame.js) hit something: a little shove for it
    hit(point, vel, mass){
      if(!live) return;
      let best = null, bd = .35;
      for(const it of items){ const t = it.body.translation(), c = V(t.x, t.y + (it.p.box.max.y + it.p.box.min.y) / 2, t.z), d = c.distanceTo(point) - it.r * .7; if(d < bd){ bd = d; best = it; } }
      if(!best) return;
      detach(best); const j = vel.clone().multiplyScalar(mass * 1.6);
      best.body.applyImpulseAtPoint({ x: j.x, y: j.y, z: j.z }, { x: point.x, y: point.y, z: point.z }, true);
    },
  };
}
