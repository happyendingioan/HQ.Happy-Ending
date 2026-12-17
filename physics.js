/*
  The Happy Rooms: real physics in the office (Rapier: https://rapier.rs). It loads the first time you reach for something.

  Everything on and around the desks has a weight (office.js: MASS, and anything with userData.phys: the tables, the
  kitchen chairs, the printers, the bucket, the vending machine...). Click a thing to pick it up, click again (or right
  click, or G) to throw it, Q to put it down: the lighter it is, the further it goes. Anything heavier than LIFT you can't
  pick up: click it, fast, to shove it (the faster you click, the harder you shove: enough and the tables go over, and
  even the vending machine). Desks and sofas also shove when you walk into them. E is for using things, as ever.

  The baseball bat in lost property (eggs.js) smashes things: monitors crack (the computer still works, cracks and all),
  keyboards lose keys, glass shatters, the fridge and the vending machine dent, the books come off the shelves, and hit
  anything enough times (or throw it hard enough) and it breaks apart. Not the walls, or the reception desk.

  Each thing stays part of the office's merged furniture (one draw for the lot) until it's touched: then its triangles are
  taken out of the merged mesh and it's a thing of its own, moved by its body. The walls, the fitted furniture and the rest
  are one solid mesh. Single player: everyone has their own office to wreck, and it's all back next time.
*/
const RAPIER_URL = 'https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.14.0/rapier.es.js';
const LIFT = 26;          // kg: anything heavier, you can only push about
const REACH = 2.4;        // m: how far away you can pick something up from (or shove it)
const THROW_J = 110;      // J: how hard you throw (a light thing tops out at MAX_V)
const MAX_V = 15;
const BAT = { len: .84, mass: 1, speed: 15, eff: 2 }; // the bat: its length, weight, the speed of its end in a swing, its "effective" mass in a hit
const SWING = .24;        // s: one swing
// shoving by clicking: each click adds 1 to your effort, which fades (EFFORT_T); each shove is PUSH x sqrt(kg) x effort squared
const EFFORT_T = .35, EFFORT_MAX = 4.5, PUSH = .405;

const NAMES = [
  [/^computer_monitor/, 'A monitor'], [/^computer_keyboard/, 'A keyboard'], [/^computer_mouse/, 'A mouse'], [/^computer_tower|^horizontal_desktop/, 'A computer'],
  [/^office_chair/, 'An office chair'], [/^desk1/, 'A desk'], [/^couch/, 'A sofa'], [/^armchair/, 'An armchair'], [/^beanbag/, 'A beanbag'],
  [/^pen/, 'A pen'], [/^paper_single/, 'A sheet of paper'], [/^paper_stack/, 'A pile of paper'], [/^mug/, 'A mug'], [/^glass/, 'A glass'], [/^books/, 'Some books'],
  [/^file_binder/, 'A ring binder'], [/^desk_phone/, 'A desk phone'], [/desklamp/, 'A desk lamp'], [/^elastic_ball/, 'A rubber band ball'],
  [/^file_cabinet/, 'A filing cabinet'], [/^book_case/, 'A bookcase'],
];
const nameOf = p => p.name ? p.name.replace(/^(the|a) /, w => w[0].toUpperCase() + w.slice(1)) : (NAMES.find(([r]) => r.test(p.m)) || [0, 'That'])[1];
const theName = p => p.name || nameOf(p).replace(/^(An?|Some) /, 'the ');
const kilos = m => m < 1 ? `${Math.round(m * 1000)} g` : `${Math.round(m)} kg`;

export function makePhysics(ctx){
  const { THREE, office, camera, player, hallEl, touch } = ctx;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const say = (t, ms) => ctx.say && ctx.say(t, ms);
  const game = () => ctx.game && ctx.game();
  const noise = (...a) => ctx.noise && ctx.noise(...a), blip = (...a) => ctx.blip && ctx.blip(...a);
  const fx = new THREE.Group(); ctx.scene.add(fx); // the bat in your hands, sparks, shards
  let R = null, world = null, events = null, starting = null, live = false;
  const items = [];          // { p, body, cols, out, seats, home, hp, ... }
  const byHandle = new Map(); // collider handle -> item
  let held = null;           // { it, q, dist, pos, prev, vel } or { bat: true }
  let swing = null, swingQueued = false;
  let playerBody = null;
  const bits = [];           // key caps, snacks: little bodies with meshes
  const pieces = [];         // the bits things break into (they're things too: you can pick them up)
  const MAX_PIECES = touch ? 50 : 140;
  const debug = /physdebug/.test(location.search);

  /* ---------- the things: from the office, once its models are in; and anything else with userData.phys ---------- */
  function addItem(p, home, loose){
    const it = { p, body: null, out: !!loose, loose: !!loose, seats: [], home, hp: 22 * Math.pow(p.mass, .75) };
    it.mat = new THREE.Matrix4().compose(home.pos, home.q, V(1, 1, 1)); it.inv = it.mat.clone().invert();
    // the seats that go with it (a chair's, a sofa's): they move with it
    for(const s of office.SEATS || []){
      if(s.owner) continue;
      const l = V(s.x, .4, s.z).applyMatrix4(it.inv), b = p.box;
      if(l.x > b.min.x - .1 && l.x < b.max.x + .1 && l.z > b.min.z - .1 && l.z < b.max.z + .1){ s.owner = it; it.seats.push({ s, lx: l.x, lz: l.z, lh: s.heading - yawOfQ(home.q), home: { x: s.x, z: s.z, heading: s.heading } }); }
    }
    items.push(it);
    return it;
  }
  const yawOfQ = q => { const f = V(0, 0, 1).applyQuaternion(q); return Math.atan2(f.x, f.z); };
  let readyAt = 0;
  office.ready.then(() => {
    for(const p of office.movables()){
      const home = { pos: V(p.x, p.y || 0, p.wallZ !== undefined ? p.wallZ : p.z), q: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), p.ry) };
      addItem(p, home, false);
    }
    readyAt = performance.now();
  }).catch(() => {});
  // a thing's box in its own frame (its meshes, wherever they are under it)
  function localBox(g){
    g.updateWorldMatrix(true, true);
    const inv = g.matrixWorld.clone().invert(), box = new THREE.Box3(), m = new THREE.Matrix4();
    g.traverse(o => { if(!o.isMesh) return; if(!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld))); });
    return box;
  }
  const roots = () => [office.root, ...(ctx.roots ? ctx.roots() : [])];
  function collectLoose(){
    for(const root of roots()) root.traverse(g => {
      const p = g.userData.phys; if(!p || p.registered) return;
      p.registered = true; p.holder = g; p.ranges = []; p.box = localBox(g);
      const pos = V(), q = new THREE.Quaternion(); g.matrixWorld.decompose(pos, q, V());
      const it = addItem(p, { pos, q }, true);
      if(live){ addBody(it); it.body.sleep(); }
    });
    // the brochure lies on a kitchen table: it goes where the table goes
    const br = office.brochure;
    if(br && !br.userData.onTable){ const at = br.getWorldPosition(V()); const t = items.find(it => it.p.flip && it.loose && Math.hypot(it.home.pos.x - at.x, it.home.pos.z - at.z) < .5); if(t){ t.p.holder.attach(br); br.userData.onTable = true; } }
  }

  /* ---------- starting up: load Rapier, make the solid office, a body for each thing (asleep) ---------- */
  function start(quiet){
    if(starting) return starting;
    const slow = quiet ? 0 : setTimeout(() => say('Getting a grip…', 1500), 350);
    starting = (async () => {
      await office.ready;
      const mod = await import(RAPIER_URL); R = mod.default || mod; await R.init();
      world = new R.World({ x: 0, y: -9.81, z: 0 }); world.timestep = 1 / 60;
      events = new R.EventQueue(true);
      collectLoose();
      buildStatic();
      for(const it of items) addBody(it);
      playerBody = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(player.x, -30, player.z)); // (nothing on it: just something for the queries to leave out)
      for(const it of items) it.body.sleep();
      untangle();
      indexBooks();
      live = true; clearTimeout(slow);
      if(debug) console.info('physics: ' + items.length + ' things');
    })().catch(e => { clearTimeout(slow); console.warn('physics', e); starting = null; throw e; });
    return starting;
  }

  const solid = [];
  // the office's solid parts: every mesh that doesn't move, minus the movable things (they're bodies of their own)
  function buildStatic(){
    const skip = new Set();
    const skipAll = o => o && o.traverse(c => skip.add(c));
    for(const k of office.knockables) skipAll(k.holder);
    skipAll(office.glassDoors); skipAll(office.littleDoor);
    for(const s of ctx.skip ? ctx.skip() : []) skipAll(s);
    for(const it of items) if(it.loose) skipAll(it.p.holder);
    const cut = new Map(); // merged mesh -> the vertices to leave out
    for(const it of items) for(const r of it.p.ranges){ if(!cut.has(r.mesh)) cut.set(r.mesh, new Uint8Array(r.mesh.geometry.attributes.position.count)); cut.get(r.mesh).fill(1, r.start, r.start + r.count); }
    const pos = [], idx = []; const v = V();
    for(const root of roots()){
      root.updateMatrixWorld(true);
      root.traverse(o => {
        if(!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || skip.has(o) || o.userData.item || o.userData.noPhys) return;
        for(let a = o; a; a = a.parent){ if(a.userData.noPhys) return; if(a.userData.room) break; if(!a.visible) return; } // (a room that's hidden for now is still solid)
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
    if(debug) console.info('physics: solid office ' + idx.length / 3 + ' triangles');
  }

  const isDesk = it => !it.loose && /^desk1/.test(it.p.m);
  const slides = it => !it.loose && /^(desk1|couch|armchair)/.test(it.p.m); // (these slide when shoved: they don't tip over)
  function addBody(it){
    const p = it.p, b = p.box, heavy = p.mass > LIFT, h = it.home;
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(h.pos.x, h.pos.y, h.pos.z).setRotation({ x: h.q.x, y: h.q.y, z: h.q.z, w: h.q.w })
      .setLinearDamping(slides(it) ? 1.5 : .05).setAngularDamping(slides(it) ? 3 : .5).setCcdEnabled(p.mass < 4));
    if(slides(it)) body.setEnabledRotations(false, true, false, false);
    const sx = Math.max(.01, (b.max.x - b.min.x) / 2), sy = Math.max(.008, (b.max.y - b.min.y) / 2), sz = Math.max(.01, (b.max.z - b.min.z) / 2);
    const cx = (b.max.x + b.min.x) / 2, cy = b.min.y + sy, cz = (b.max.z + b.min.z) / 2; // (sitting on its base, even if it's paper-thin)
    const shrink = p.mass < 2 ? .9 : .94; // (a little smaller than the model, so neighbours that touch don't spring apart when they wake)
    it.cols = [];
    const col = (d, m) => { d.setMass(m).setFriction(heavy ? .9 : .6).setRestitution(p.mass < 1 ? .25 : .1).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(Math.max(15, p.mass * 40)); const c = world.createCollider(d, body); c._lt = { ...d.translation }; byHandle.set(c.handle, it); it.cols.push(c); return c; }; // (_lt: where it is in its body)
    if(isDesk(it)){ // a top and a leg at each corner: things fit underneath (the computers under the desks do)
      col(R.ColliderDesc.cuboid(sx * .98, .025, sz * .98).setTranslation(cx, b.max.y - .025, cz), p.mass * .7);
      const lh = (b.max.y - b.min.y - .05) / 2;
      for(const [ax, az] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) col(R.ColliderDesc.cuboid(.04, lh, .04).setTranslation(cx + ax * (sx - .07), b.min.y + lh, cz + az * (sz - .07)), p.mass * .075);
    }else if(p.flip){ // a round table on one leg: a top, the leg, a heavy foot
      const r = Math.min(sx, sz);
      col(R.ColliderDesc.cylinder(.02, r * .97).setTranslation(cx, b.max.y - .02, cz), p.mass * .45);
      col(R.ColliderDesc.cylinder((b.max.y - b.min.y) / 2 - .03, .035).setTranslation(cx, b.min.y + sy, cz), p.mass * .15);
      col(R.ColliderDesc.cylinder(.012, r * .5).setTranslation(cx, b.min.y + .012, cz), p.mass * .4);
    }else col(R.ColliderDesc.cuboid(sx * shrink, sy, sz * shrink).setTranslation(cx, cy, cz), p.mass);
    it.body = body; it.r = Math.hypot(sx, sy, sz); it.cy = cy;
  }

  // things that start out overlapping a wall or each other would fly apart when they wake: make them a little smaller;
  // anything still in a wall after that stays put (it's still part of the office: you just can't move it)
  function untangle(){
    world.propagateModifiedBodyPositionsToColliders(); world.updateSceneQueries();
    let shrunk = 0, stuck = 0;
    const overlaps = c => { // what this collider's in (a little smaller and a little higher, so things just touching don't count)
      const out = { wall: false, others: [] }, me = byHandle.get(c.handle);
      if(c.shapeType() === R.ShapeType.Cuboid){
        const he = c.halfExtents(), t = c.translation(), r = c.rotation();
        world.intersectionsWithShape({ x: t.x, y: t.y + .012, z: t.z }, r, new R.Cuboid(he.x * .96 - .004, Math.max(.002, he.y * .96 - .006), he.z * .96 - .004), o => {
          const ot = byHandle.get(o.handle); if(ot && ot !== me) out.others.push(ot); return true;
        }, undefined, undefined, undefined, playerBody);
      }
      out.wall = !!inWall(c);
      return out;
    };
    for(const it of items){
      for(const c of it.cols){
        const box = c.shapeType() === R.ShapeType.Cuboid;
        if(box) for(let n = 0; n < 3 && fitBetween(c); n++) shrunk++;
        for(let tries = 0; tries < 5; tries++){
          const o = overlaps(c);
          // overlapping something else: the lighter one gives way (gets a little narrower); desk tops don't (things sit on them)
          const give = box && o.others.some(ot => ot.p.mass >= it.p.mass) && !(isDesk(it) && c === it.cols[0]);
          if(!o.wall && !give) break;
          if(o.wall && nudgeOut(it, c)) continue; // (in a wall: out of it, if that's not far)
          if(tries < 4 && box){ const he = c.halfExtents(); c.setHalfExtents({ x: he.x * .88, y: he.y, z: he.z * .88 }); shrunk++; world.updateSceneQueries(); }
          else if(o.wall){ if(tries >= 4 || !box) it.stuck = true; if(!box) break; }
        }
      }
      if(it.stuck){ it.body.setBodyType(R.RigidBodyType.Fixed, false); stuck++; }
    }
    if(debug) console.info('physics: shrunk ' + shrunk + ', stuck ' + stuck + ' ' + items.filter(i => i.stuck).map(i => i.p.m).join());
  }
  // something fixed just above a thing (a lintel, a shelf) or poking up into it: it'd be wedged in and crushed when it wakes,
  // so its box stops short of it (its top comes down, or its bottom goes up)
  function fitBetween(c){
    const he = c.halfExtents(), t = c.translation(), r = c.rotation(), up = _up.set(0, 1, 0).applyQuaternion(_q.set(r.x, r.y, r.z, r.w));
    if(up.y < .95 || !c._lt) return false;
    const top = t.y + he.y, bot = t.y - he.y;
    for(const sc of solid){
      const k = c.contactCollider(sc, 0); if(!k || k.distance > -.002) continue;
      const y = k.point2.y;
      let nt = top, nb = bot;
      if(k.normal2.y < -.5 && y > t.y) nt = y - .003;            // it's above: come down
      else if(k.normal2.y > .5 && y > bot + .006 && y < t.y) nb = y + .003; // it's in from below: go up
      else continue;
      if((nt - nb) < he.y * 2 * .3) return false;
      const local = V(0, ((nt + nb) / 2 - t.y), 0); // (the collider's offset in its body, moved up or down by that much)
      c.setHalfExtents({ x: he.x, y: (nt - nb) / 2, z: he.z });
      c._lt.y += local.y; c.setTranslationWrtParent(c._lt);
      world.propagateModifiedBodyPositionsToColliders(); world.updateSceneQueries();
      return true;
    }
    return false;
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
      it.home.pos.x += nx * d; it.home.pos.y += ny * d; it.home.pos.z += nz * d;
      world.propagateModifiedBodyPositionsToColliders();
    }
    return false;
  }

  /* ---------- lifting a thing out of the merged furniture: its own model, moved by its body ---------- */
  // (only the changed bit goes up to the graphics card, once a frame, however many things came out that frame)
  const dirtyAttrs = new Set();
  function hideRanges(ranges){
    for(const r of ranges){
      const a = r.mesh.geometry.attributes.position, arr = a.array, s = r.start * 3, e = (r.start + r.count) * 3;
      arr.fill(0, s, e); for(let i = s + 1; i < e; i += 3) arr[i] = -50; // (squashed to a point out of sight)
      a.addUpdateRange(s, e - s); dirtyAttrs.add(a);
    }
  }
  function flushRanges(){ for(const a of dirtyAttrs) a.needsUpdate = true; dirtyAttrs.clear(); }
  function detach(it){
    it.wokeAt = it.wokeAt || performance.now();
    if(it.out) return;
    it.out = true; hideRanges(it.p.ranges);
    const hd = it.p.holder; office.root.add(hd);
    hd.traverse(o => { if(o.isMesh){ o.castShadow = true; o.receiveShadow = true; } });
    syncOne(it);
  }
  const _m = new THREE.Matrix4(), _mi = new THREE.Matrix4(), _p = V(), _q = new THREE.Quaternion(), _s = V(), ONE = V(1, 1, 1);
  function syncOne(it){ // the model follows the body (in its parent's frame: the kitchen's things are in the kitchen's)
    const t = it.body.translation(), q = it.body.rotation(), hd = it.p.holder;
    if(!hd.parent || hd.parent === office.root){ hd.position.set(t.x, t.y, t.z); hd.quaternion.set(q.x, q.y, q.z, q.w); return; }
    hd.parent.updateWorldMatrix(true, false);
    _m.compose(_p.set(t.x, t.y, t.z), _q.set(q.x, q.y, q.z, q.w), ONE).premultiply(_mi.copy(hd.parent.matrixWorld).invert());
    _m.decompose(hd.position, hd.quaternion, _s);
  }
  const _up = V();
  const rotQ = it => { const q = it.body.rotation(); return _q.set(q.x, q.y, q.z, q.w); };
  const upness = it => _up.set(0, 1, 0).applyQuaternion(rotQ(it)).y;
  const upright = it => upness(it) > .85;
  const yawOf = it => yawOfQ(rotQ(it).clone());
  const centre = it => { const t = it.body.translation(), b = it.p.box; return V((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2).applyQuaternion(rotQ(it)).add(V(t.x, t.y, t.z)); };

  // after each step: the things that moved follow their bodies, their place in the walking grid, their seats, the PCs
  function follow(){
    for(const it of items){
      if(!it.out || it.gone) continue;
      const asleep = it.body.isSleeping();
      if(!asleep || it.dirty){ syncOne(it); it.dirty = !asleep; }
      if(asleep && !it.wasAwake) continue;
      it.wasAwake = !asleep;
      const t = it.body.translation(), up = upright(it), isHeld = held && held.it === it, yaw = yawOf(it);
      const lin = it.body.linvel(), still = asleep || Math.hypot(lin.x, lin.y, lin.z) < .3;
      // a crash: its speed changed suddenly (hit a wall, the floor, something else), not by you: that hurts it
      if(it.pv && !isHeld && performance.now() - (it.kicked || 0) > 120 && performance.now() - (it.wokeAt || 0) > 800){
        const dv = Math.hypot(lin.x - it.pv.x, lin.y - it.pv.y, lin.z - it.pv.z);
        if(dv > 3) hurt(it, (dv - 3) * 2.8 * Math.sqrt(it.p.mass), null);
      }
      it.pv = { x: lin.x, y: lin.y, z: lin.z };
      if(it.p.foot){
        const want = up && !isHeld && (still || slides(it)), f = it.p.foot;
        if(want && (!f.on || Math.abs(f.x - t.x) > .03 || Math.abs(f.z - t.z) > .03 || Math.abs(f.ry - yaw) > .03)) office.moveFoot(it.p, t.x, t.z, yaw, true);
        else if(!want && f.on) office.moveFoot(it.p, t.x, t.z, yaw, false);
      }
      it.p.tipped = upness(it) < .5; // (the vending machine won't sell you anything on its side)
      if(it.p.obst){ const o = it.p.obst; o.x = t.x; o.z = t.z; o.h = isHeld ? 0 : up ? .3 : .17; } // (the bucket you jump over: wherever it's got to)
      for(const sl of it.seats){
        const c = Math.cos(yaw), s = Math.sin(yaw);
        sl.s.x = t.x + sl.lx * c + sl.lz * s; sl.s.z = t.z - sl.lx * s + sl.lz * c; sl.s.heading = sl.lh + yaw; sl.s.off = !up || isHeld || t.y > 1;
        if(sl.s.pick) sl.s.pick.position.set(sl.s.x, sl.s.off ? -10 : .45, sl.s.z);
      }
      it.p.at = { x: t.x, y: t.y + .3, z: t.z }; it.p.usable = up && !isHeld && still && t.y > .5; // (the computers: eggs.js. Cracked ones still work)
    }
  }

  /* ---------- finding a thing: along a ray (the middle of the screen, or the mouse) ---------- */
  const _r = new THREE.Ray(), _hit = V();
  function boxPick(ray, far){ // before Rapier's in: the things' boxes where they started
    let best = null, bd = far;
    for(const it of items){
      _r.copy(ray).applyMatrix4(it.inv);
      if(_r.intersectBox(it.p.box, _hit)){ const d = _hit.distanceTo(_r.origin); if(d < bd){ bd = d; best = { it, d, at: ray.at(d, V()) }; } }
    }
    return best;
  }
  function rayPick(ray, far){
    const hit = world.castRay(new R.Ray(ray.origin, ray.direction), far, true, undefined, undefined, undefined, playerBody, c => !(held && held.it && byHandle.get(c.handle) === held.it));
    if(!hit) return null;
    const it = byHandle.get(hit.collider.handle); if(!it) return null;
    const d = hit.timeOfImpact ?? hit.toi;
    return { it, d, at: ray.at(d, V()) };
  }
  const pickThing = (ray, far = REACH) => { if(!live && !collected && readyAt && performance.now() - readyAt > 1000){ collectLoose(); collected = true; } return live ? rayPick(ray, far) : boxPick(ray, far); };
  let collected = false;

  /* ---------- holding a thing ---------- */
  const ui = document.createElement('div'); ui.id = 'hallPhysUI'; ui.hidden = true; hallEl.append(ui);
  const btn = document.createElement('button'); btn.id = 'hallPhysBtn'; btn.hidden = true; btn.textContent = 'Put down'; hallEl.append(btn);
  btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); putDown(); });
  function refreshUI(){
    ui.hidden = !held; btn.hidden = !(held && touch);
    if(!held) return;
    if(held.bat){ ui.textContent = touch ? 'Baseball bat · tap to swing' : 'Baseball bat · click to swing · right click or G to throw it · Q to put it down'; btn.textContent = 'Drop it'; return; }
    ui.textContent = `${nameOf(held.it.p)} · ${kilos(held.it.p.mass)} · ${touch ? 'tap to throw' : 'click (or G) to throw · Q to put it down'}`; btn.textContent = 'Put down';
  }
  const handsFull = () => { const g = game(); return !!(g && g.held); };
  async function grab(it){
    if(held) return false;
    if(handsFull()){ say('Your hands are full.', 1800); return true; }
    try{ await start(); }catch(e){ return false; }
    if(held || it.gone) return true;
    detach(it);
    const b = it.body; b.setBodyType(R.RigidBodyType.KinematicPositionBased, true);
    held = { it, q: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -player.heading).multiply(rotQ(it).clone()), dist: .55 + Math.min(.6, it.r), pos: V().copy(b.translation()), prev: V().copy(b.translation()), vel: V() };
    noise(.06, 900, 500, .12, 2);
    refreshUI(); return true;
  }
  function letGo(){ const h = held; held = null; refreshUI(); if(!h || h.bat) return h; h.it.body.setBodyType(R.RigidBodyType.Dynamic, true); h.it.dirty = true; h.it.kicked = performance.now(); return h; }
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
    noise(.22, 1600, 400, Math.min(.3, .1 + m * .02), 1);
    if(held.bat){ dropBat(vel); return true; }
    const h = letGo(), spin = 8 / (1 + m * .6);
    h.it.body.setLinvel({ x: vel.x, y: vel.y, z: vel.z }, true); h.it.kicked = performance.now();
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

  /* ---------- too heavy to lift: click it, fast, to shove it. Effort builds with each click and fades between them ---------- */
  let effort = 0, lastTap = 0, effortIt = null;
  const meter = document.createElement('div'); meter.id = 'hallPush'; meter.hidden = true; meter.innerHTML = '<i></i><span></span>'; hallEl.append(meter);
  const meterBar = meter.querySelector('i'), meterText = meter.querySelector('span');
  let meterT = 0;
  async function pushTap(it, at, dir){
    try{ await start(); }catch(e){ return; }
    if(it.gone) return;
    const now = performance.now() / 1000;
    effort = (effortIt === it ? effort * Math.exp(-(now - lastTap) / (window.__effortT || EFFORT_T)) : 0) + 1; lastTap = now; effortIt = it; // (__effortT: for testing on a slow machine)
    const e = Math.min(effort, EFFORT_MAX), m = it.p.mass;
    detach(it);
    const lv = it.body.linvel(), tilt = 1 - upness(it);
    meterT = 1.2; meter.hidden = false; meterBar.style.width = Math.round(e / EFFORT_MAX * 100) + '%';
    meterText.textContent = e > 3.6 ? 'Harder!' : e > 2.2 ? 'Faster!' : touch ? 'Tap fast!' : 'Click fast!';
    if(Math.hypot(lv.x, lv.z) > 2.2 || (!it.p.flip && tilt > .4 && it.p.mass > 100)) return; // (already going: no need to keep pushing it)
    const j = PUSH * Math.sqrt(m) * e * e, h = V(dir.x, 0, dir.z).normalize(), up = it.p.flip ? .8 : slides(it) ? 0 : .05;
    it.body.applyImpulseAtPoint({ x: h.x * j, y: j * up, z: h.z * j }, { x: at.x, y: at.y, z: at.z }, true); it.kicked = performance.now();
    it.thrownFrom = V(player.x, 0, player.z);
    noise(.12, 300 + 2000 / m, 150, Math.min(.25, .08 + e * .03), 1.4);
  }

  /* ---------- shoving the desks and sofas: walk into one and keep going ---------- */
  let shoving = 0, shoveMass = 0;
  function shove(heading, dt){
    const dx = -Math.sin(heading), dz = -Math.cos(heading);
    if(!live){ const h = boxPick(new THREE.Ray(V(player.x, .45, player.z), V(dx, 0, dz)), .8); if(h && h.it.p.foot) start().catch(() => {}); return false; }
    // what's right in front of you, knee to waist high
    let it = null, best = 1e9;
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), heading);
    world.intersectionsWithShape({ x: player.x + dx * .45, y: .45, z: player.z + dz * .45 }, { x: q.x, y: q.y, z: q.z, w: q.w }, new R.Cuboid(.22, .3, .2), c => {
      const o = byHandle.get(c.handle); if(!o || !o.p.foot || o.stuck || !slides(o)) return true;
      const t = o.body.translation(), d = Math.hypot(t.x - player.x, t.z - player.z); if(d < best){ best = d; it = o; } return true;
    }, undefined, undefined, undefined, playerBody);
    if(!it || (held && held.it === it)) return false;
    detach(it);
    const m = it.p.mass, sp = 2.1 * Math.min(1, 26 / m), lv = it.body.linvel();
    it.body.setLinvel({ x: dx * sp, y: lv.y, z: dz * sp }, true);
    const w = it.body.angvel(); it.body.setAngvel({ x: 0, y: w.y * .8, z: 0 }, true);
    shoving = .15; shoveMass = m;
    scrape(m, dt);
    return true;
  }
  let scrapeT = 0;
  function scrape(m, dt){ scrapeT -= dt; if(scrapeT > 0) return; scrapeT = .16; noise(.18, 260 + 2000 / m, 120, Math.min(.22, .08 + m * .002), 1.2); }
  const speedScale = () => held && !held.bat ? 1 / (1 + held.it.p.mass / 18) : shoving > 0 ? Math.min(1, 2.1 * Math.min(1, 26 / shoveMass) / 2.3) : 1;

  /* ---------- the bat ---------- */
  const batG = new THREE.Group(); // its handle at 0, along +y
  {
    const wood = new THREE.MeshStandardMaterial({ color: '#c99a5b', roughness: .55 }), grip = new THREE.MeshStandardMaterial({ color: '#1d1d22', roughness: .9 });
    const pts = [[0, .0], [.017, 0], [.017, .012], [.013, .02], [.0135, .25], [.016, .36], [.024, .5], [.031, .66], [.033, .8], [.03, .835], [0, .84]].map(([r, y]) => new THREE.Vector2(r, y));
    batG.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 12), wood));
    const g = new THREE.Mesh(new THREE.CylinderGeometry(.0145, .0145, .2, 10), grip); g.position.y = .13; batG.add(g);
    batG.traverse(o => { o.castShadow = true; });
  }
  let batIt = null; // the bat when it's lying about (a body of its own)
  function takeBat(){
    if(held && held.bat) return true;
    if(held || handsFull()){ say('Your hands are full.', 1800); return false; }
    held = { bat: true }; fx.add(batG); refreshUI(); start(true).catch(() => {});
    if(ctx.lockMouse) ctx.lockMouse(); // (the bat's best with the mouse steering: shooter-style)
    say(touch ? 'Tap to swing.' : 'Click to swing. Right click (or G) to throw it.', 2600);
    return true;
  }
  function dropBat(vel){
    held = null; refreshUI(); swing = null; swingQueued = false;
    const at = camera.localToWorld(V(.18, -.25, -.5));
    if(!live){ fx.remove(batG); return; }
    if(!batIt){
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setCcdEnabled(true).setAngularDamping(.3));
      const c = world.createCollider(R.ColliderDesc.capsule(BAT.len / 2 - .03, .03).setTranslation(0, BAT.len / 2, 0).setMass(BAT.mass).setFriction(.5).setRestitution(.3), body);
      batIt = { bat: true, body, out: true, p: { m: 'bat', name: 'the bat', mass: BAT.mass, box: new THREE.Box3(V(-.03, 0, -.03), V(.03, BAT.len, .03)), holder: batG, ranges: [] }, seats: [], r: BAT.len / 2 };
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
    office.root.remove(batG); held = { bat: true }; fx.add(batG); refreshUI();
    if(ctx.lockMouse) ctx.lockMouse();
    return true;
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
  function startSwing(){
    if(!held || !held.bat) return;
    if(swing){ if(swing.t > SWING * .45) swingQueued = true; return; } // (click again mid-swing: another straight after)
    swing = { t: 0, hit: new Set(), wall: false }; booksThisSwing = 0; noise(.18, 600, 2400, .18, 1.5); start(true).catch(() => {});
  }
  const _tip = V();
  function updateBat(dt){
    if(!held || !held.bat) return;
    camera.updateMatrixWorld();
    if(!swing){ batPose(.6 + Math.sin(performance.now() / 700) * .02, .9, V(.25, -.33, -.4)); return; }
    // (in little steps, so a slow frame doesn't swing straight past things)
    const end = swing.t + dt;
    while(swing && swing.t < end){
      swing.t = Math.min(end, swing.t + .012);
      const k = Math.min(1, swing.t / SWING), e = k < .35 ? 2.2 * k * k / .7 : 1 - Math.pow(1 - k, 2) * (1 - .385) / .4225; // (fast through the middle)
      const th = 1.35 - e * 2.9, el = .95 - Math.sin(e * Math.PI) * 1.3 + e * .3; // (down through whatever you're looking at)
      const prevTip = swing.tip ? swing.tip.clone() : null;
      const dw = batPose(th, el, V(.18 - e * .2, -.26, -.3 - Math.sin(e * Math.PI) * .12));
      _tip.copy(batG.position).addScaledVector(dw, BAT.len); swing.tip = _tip.clone();
      if(k > .1 && k < .9) batHits(dw, prevTip);
      if(k >= 1){ swing = null; if(swingQueued){ swingQueued = false; startSwing(); } }
    }
  }
  function batHits(dw, prevTip){
    if(!live || !prevTip) return;
    const mid = V().copy(batG.position).addScaledVector(dw, BAT.len * .62);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dw);
    const sweep = _tip.clone().sub(prevTip), dir = sweep.lengthSq() > 1e-8 ? sweep.normalize() : dw.clone();
    const vel = dir.clone().multiplyScalar(BAT.speed); vel.y += 2;
    const found = []; // (the world can't be changed while it's being asked: hit them after)
    world.intersectionsWithShape(mid, { x: q.x, y: q.y, z: q.z, w: q.w }, new R.Capsule(BAT.len * .22, .06), c => { found.push(byHandle.get(c.handle) || null); return true; }, undefined, undefined, undefined, playerBody);
    const from = V(player.x, 0, player.z);
    for(const it of found){
      if(!it){ // the walls, the fixed things: a thud (and a dent, if it dents)
        if(!swing.wall){ swing.wall = true; noise(.12, 500, 200, .35, 2); blip(160, 90, .1, .12); }
        if(!swing.dented && dentAlong(prevTip, dir, null)) swing.dented = true;
        continue;
      }
      if(it === batIt || it.gone || swing.hit.has(it)) continue;
      swing.hit.add(it);
      const m = it.p.mass, j = 2 * BAT.eff * m / (BAT.eff + m) * BAT.speed; // (an elastic-ish hit: the lighter it is, the faster it goes)
      detach(it);
      if(it.stuck){ it.stuck = false; it.body.setBodyType(R.RigidBodyType.Dynamic, true); }
      it.body.applyImpulseAtPoint({ x: vel.x / BAT.speed * j, y: vel.y / BAT.speed * j, z: vel.z / BAT.speed * j }, { x: _tip.x, y: _tip.y, z: _tip.z }, true); it.kicked = performance.now();
      it.thrownFrom = from;
      thwack(it, j / m); if(j > 25) smashGlass(it);
      dentAlong(prevTip, dir, it);
      hurt(it, j, dir);
    }
    // the cups and things on the desks and shelves (hallgame.js knocks them over itself), and the books
    const g = game(); if(g && g.knockNear){ g.knockNear(_tip, .2, vel.clone().multiplyScalar(.5), from); g.knockNear(mid, .16, vel.clone().multiplyScalar(.5), from); }
    knockBooks(_tip, .16, vel); knockBooks(mid, .12, vel);
  }

  /* ---------- hits, bangs and things breaking ---------- */
  function thwack(it, dv){
    const m = it.p.m;
    noise(.14, /^computer|^horizontal|^vending|^file_cabinet/.test(m) ? 2200 : 900, 300, Math.min(.4, .12 + dv * .02), 1.6);
    blip(220, 110, .08, Math.min(.2, .05 + dv * .01));
    if(dv > 3) breakIt(it, dv);
    if(dv > 1.5) smashGlass(it);
  }
  let lastBang = 0;
  function bang(it, force){ // something hit something hard: a sound for it, and maybe it breaks
    const m = it.p.mass, n = it.p.m, loud = Math.min(1, Math.log10(1 + force / (m * 40)) * .7);
    if(loud < .05) return;
    if(!it.wokeAt || performance.now() - it.wokeAt < 800) return; // (just woken: settling in, not a crash)
    const now = performance.now(); if(now - lastBang < (it.piece ? 90 : 30)) return; lastBang = now; // (a pile of things landing at once: a few sounds, not hundreds)
    const soft = /^(couch|armchair|beanbag|paper|books|book)/.test(n), metal = /^(computer_tower|horizontal|desk1|file_cabinet|vending|bucket)/.test(n);
    noise(soft ? .12 : .08, soft ? 300 : metal ? 1300 : 2400, soft ? 120 : 500, loud * (soft ? .12 : .3), soft ? .8 : 2);
    if(metal && loud > .3) blip(180 + 300 / m, 120, .12, loud * .08);
    if(force > m * 250) breakIt(it, force / (m * 60));
    if(force > m * 150) smashGlass(it);
  }
  // monitors crack (the computer still works: eggs.js puts the cracks over its screen), keyboards lose keys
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
      noise(.3, 5200, 2600, .3, 1.4); setTimeout(() => noise(.15, 7000, 4000, .15, 2), 40);
      sparks(it.p.holder.localToWorld(m.position.clone()), 14);
      it.p.broken = true;
      return;
    }
    if(/^computer_keyboard/.test(n) && (it.keys || 0) < 3){ it.keys = (it.keys || 0) + 1; keyCaps(it, 5 + Math.round(Math.min(5, how))); }
  }
  // glass (the coffee table's top, the vending machine's window): it shatters, and whatever's behind it falls out
  function smashGlass(it){
    const hd = it.p.holder, glass = [], loot = [];
    hd.traverse(o => { if(o.isMesh && o.userData.glass) glass.push(o); if(o.isMesh && o.userData.loot) loot.push(o); });
    if(!glass.length) return;
    hd.updateWorldMatrix(true, true);
    for(const gm of glass){
      if(!gm.geometry.boundingBox) gm.geometry.computeBoundingBox();
      const b = gm.geometry.boundingBox;
      for(let i = 0; i < 26; i++) shard(V(b.min.x + Math.random() * (b.max.x - b.min.x), b.min.y + Math.random() * (b.max.y - b.min.y), (b.min.z + b.max.z) / 2).applyMatrix4(gm.matrixWorld), gm.userData.glass);
      gm.parent.remove(gm);
    }
    noise(.35, 6000, 2800, .35, 1.2); setTimeout(() => noise(.25, 7500, 4000, .2, 2), 50); setTimeout(() => noise(.2, 5000, 3000, .12, 2), 140);
    it.p.wrecked = true;
    for(const l of loot) loose2bit(l);
  }
  const shardsL = [];
  function shard(at, color){
    const g = new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(.02 + Math.random() * .05, 0, Math.random() * .03), V(Math.random() * .03, 0, .02 + Math.random() * .05)]); g.computeVertexNormals();
    const s = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: .05, metalness: .3, transparent: true, opacity: .7, side: THREE.DoubleSide }));
    s.position.copy(at); fx.add(s);
    shardsL.push({ m: s, v: V((Math.random() - .5) * 2.5, Math.random() * 1.5, (Math.random() - .5) * 2.5), spin: V(Math.random() * 14, Math.random() * 14, Math.random() * 14), rest: false });
    while(shardsL.length > 260){ const o = shardsL.shift(); fx.remove(o.m); }
  }
  // a little mesh that's part of something (a snack in the machine) becomes a little thing of its own, and falls
  function loose2bit(mesh){
    mesh.updateWorldMatrix(true, false);
    const pos = V(), q = new THREE.Quaternion(); mesh.matrixWorld.decompose(pos, q, V());
    if(!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const s = mesh.geometry.boundingBox.getSize(V());
    mesh.parent.remove(mesh); mesh.position.copy(pos); mesh.quaternion.copy(q); fx.add(mesh);
    const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }).setLinvel((Math.random() - .5) * 1.5, Math.random(), (Math.random() - .5) * 1.5));
    world.createCollider(R.ColliderDesc.cuboid(s.x / 2, s.y / 2, s.z / 2).setMass(.1).setRestitution(.2).setFriction(.6), b);
    bits.push({ b, m: mesh });
    trimBits();
  }
  const trimBits = () => { while(bits.length > 80){ const o = bits.shift(); world.removeRigidBody(o.b); if(o.m.parent) o.m.parent.remove(o.m); } };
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
    trimBits();
    noise(.12, 4200, 2600, .2, 2);
  }

  /* ---------- dents: the fridge, the vending machine (meshes marked userData.dent, with enough vertices to dent) ---------- */
  const dentRay = new THREE.Raycaster();
  function dentAlong(from, dir, it){ // (from your eye to where the bat is: the face of whatever it's hitting)
    const eye = camera.getWorldPosition(V()), to = _tip.clone().sub(eye), far = to.length() + .3;
    dentRay.set(eye, to.normalize()); dentRay.far = far;
    const hits = dentRay.intersectObjects(it ? [it.p.holder] : roots(), true);
    const h = hits[0] && hits[0].object.userData.dent ? hits[0] : null; if(!h) return false; // (the first thing in the way, if it dents)
    dent(h.object, h.point, to, 1); return true;
  }
  function dent(mesh, at, dir, k){
    let g = mesh.geometry;
    if(!g.userData.dentOwn){ g = mesh.geometry = g.clone(); g.userData.dentOwn = true; g.userData.orig = g.attributes.position.array.slice(); }
    mesh.updateWorldMatrix(true, false);
    const inv = mesh.matrixWorld.clone().invert(), p = at.clone().applyMatrix4(inv), d = dir.clone().transformDirection(inv);
    const a = g.attributes.position, o = g.userData.orig, R0 = .16, depth = .045 * k, v = V();
    for(let i = 0; i < a.count; i++){
      v.fromBufferAttribute(a, i); const dist = v.distanceTo(p); if(dist > R0) continue;
      const f = Math.pow(1 - dist / R0, 2) * depth; v.addScaledVector(d, f);
      const ox = o[i * 3], oy = o[i * 3 + 1], oz = o[i * 3 + 2], off = Math.hypot(v.x - ox, v.y - oy, v.z - oz);
      if(off > .1){ const s = .1 / off; v.set(ox + (v.x - ox) * s, oy + (v.y - oy) * s, oz + (v.z - oz) * s); }
      a.setXYZ(i, v.x, v.y, v.z);
    }
    a.needsUpdate = true; g.computeVertexNormals();
    noise(.2, 900, 300, .35, 1.5); blip(140, 80, .15, .12);
  }

  /* ---------- breaking apart: everything has so much it can take (hp, by its weight), then it's in pieces ---------- */
  function hurt(it, dmg, dir){
    if(it.p.noBreak || it.bat || it.gone || it.p.mass < .25) return;
    it.hp -= dmg;
    if(it.hp <= 0) setTimeout(() => shatter(it, dir), 0); // (after the step: not while the world's busy)
  }
  function shatter(it, dir){
    if(it.gone || !live) return;
    if(held && held.it === it) letGo();
    detach(it); syncOne(it);
    const hd = it.p.holder; hd.updateWorldMatrix(true, true);
    const inv = hd.matrixWorld.clone().invert(), tris = [], m4 = new THREE.Matrix4(), nm = new THREE.Matrix3();
    hd.traverse(o => {
      if(!o.isMesh || o.userData.crack || o.userData.glass) return;
      const g0 = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, pa = g0.attributes.position, na = g0.attributes.normal, ua = g0.attributes.uv, ca = g0.attributes.color;
      m4.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m4);
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const matAt = i => { if(!Array.isArray(o.material)) return o.material; const gr = g0.groups.find(gr => i >= gr.start && i < gr.start + gr.count); return mats[gr ? gr.materialIndex : 0]; };
      for(let i = 0; i + 2 < pa.count; i += 3){
        const t = { mat: matAt(i), v: [], n: [], uv: [], c: [] };
        for(let k = 0; k < 3; k++){
          t.v.push(V().fromBufferAttribute(pa, i + k).applyMatrix4(m4));
          if(na) t.n.push(V().fromBufferAttribute(na, i + k).applyMatrix3(nm).normalize());
          if(ua) t.uv.push(ua.getX(i + k), ua.getY(i + k));
          if(ca) t.c.push(ca.getX(i + k), ca.getY(i + k), ca.getZ(i + k));
        }
        t.ctr = t.v[0].clone().add(t.v[1]).add(t.v[2]).divideScalar(3);
        tris.push(t);
      }
    });
    if(!tris.length) return;
    // group the triangles into a few lumps (k-means on where they are)
    const k = Math.max(2, Math.min(touch ? 4 : 6, Math.round(2 + Math.pow(it.p.mass, .35))));
    let ctrs = []; for(let i = 0; i < k; i++) ctrs.push(tris[Math.floor(Math.random() * tris.length)].ctr.clone().add(V((Math.random() - .5) * .01, (Math.random() - .5) * .01, (Math.random() - .5) * .01)));
    for(let iter = 0; iter < 5; iter++){
      const sums = ctrs.map(() => [V(), 0]);
      for(const t of tris){ let b = 0, bd = 1e9; ctrs.forEach((c, i) => { const d = c.distanceToSquared(t.ctr); if(d < bd){ bd = d; b = i; } }); t.k = b; sums[b][0].add(t.ctr); sums[b][1]++; }
      ctrs = ctrs.map((c, i) => sums[i][1] ? sums[i][0].divideScalar(sums[i][1]) : c);
    }
    const t0 = it.body.translation(), lv = it.body.linvel(), bodyQ = rotQ(it).clone(), bodyP = V(t0.x, t0.y, t0.z), mid = centre(it);
    const lumps = ctrs.map((c, i) => tris.filter(t => t.k === i)).filter(l => l.length);
    // the thing itself goes
    gone(it);
    for(const lump of lumps){
      const box = new THREE.Box3(); for(const t of lump) for(const v of t.v) box.expandByPoint(v);
      const c = box.getCenter(V()), g = new THREE.Group();
      const byMat = new Map(); for(const t of lump){ if(!byMat.has(t.mat)) byMat.set(t.mat, []); byMat.get(t.mat).push(t); }
      for(const [mat, list] of byMat){
        const pos = [], nor = [], uv = [], col = [];
        for(const t of list){ for(const v of t.v) pos.push(v.x - c.x, v.y - c.y, v.z - c.z); for(const n of t.n) nor.push(n.x, n.y, n.z); uv.push(...t.uv); col.push(...t.c); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        if(nor.length === pos.length) geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else geo.computeVertexNormals();
        if(uv.length === pos.length / 3 * 2) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        if(col.length === pos.length) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; g.add(mesh);
      }
      const size = box.getSize(V()), mass = Math.max(.05, it.p.mass * lump.length / tris.length);
      const wpos = c.clone().applyQuaternion(bodyQ).add(bodyP);
      const p = { m: 'piece', name: 'a bit of ' + theName(it.p).replace(/^the /, 'the '), mass, noBreak: true, box: new THREE.Box3(V(-size.x / 2, -size.y / 2, -size.z / 2), V(size.x / 2, size.y / 2, size.z / 2)), holder: g, ranges: [] };
      g.position.copy(wpos); g.quaternion.copy(bodyQ); office.root.add(g);
      const pit = { p, out: true, loose: true, seats: [], home: { pos: wpos.clone(), q: bodyQ.clone() }, hp: 1, piece: true };
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(wpos.x, wpos.y, wpos.z).setRotation({ x: bodyQ.x, y: bodyQ.y, z: bodyQ.z, w: bodyQ.w }).setCcdEnabled(mass < 4).setAngularDamping(.4));
      const out = wpos.clone().sub(mid).setY(0); if(out.lengthSq() > 1e-6) out.normalize();
      const kick = 1 + 2 / (1 + mass);
      body.setLinvel({ x: lv.x + out.x * kick + (dir ? dir.x * 1.5 : 0), y: lv.y + Math.random() * kick, z: lv.z + out.z * kick + (dir ? dir.z * 1.5 : 0) }, true);
      body.setAngvel({ x: (Math.random() - .5) * 6, y: (Math.random() - .5) * 6, z: (Math.random() - .5) * 6 }, true);
      const cdesc = R.ColliderDesc.cuboid(Math.max(.006, size.x / 2 * .85), Math.max(.006, size.y / 2 * .85), Math.max(.006, size.z / 2 * .85)).setMass(mass).setFriction(.7).setRestitution(.15)
        .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(Math.max(15, mass * 40));
      const col = world.createCollider(cdesc, body); byHandle.set(col.handle, pit);
      pit.body = body; pit.cols = [col]; pit.r = size.length() / 2; pit.mat = new THREE.Matrix4(); pit.inv = new THREE.Matrix4();
      items.push(pit); pieces.push(pit);
    }
    while(pieces.length > MAX_PIECES) gone(pieces.shift(), true);
    noise(.4, 1800, 300, .4, 1); setTimeout(() => noise(.3, 3500, 900, .25, 1.4), 60); blip(120, 50, .2, .15);
    sparks(mid, /^computer/.test(it.p.m) ? 20 : 6);
  }
  // a thing taken out of the world (broken up, or swept away)
  function gone(it, sweep){
    it.gone = true;
    if(it.body){ for(const c of it.cols || []) byHandle.delete(c.handle); world.removeRigidBody(it.body); it.body = null; }
    const hd = it.p.holder; if(hd && hd.parent && !sweep) hd.parent.remove(hd); // (swept: too many bits about, so the oldest stop moving and stay where they lie)
    if(it.p.foot && it.p.foot.on) office.moveFoot(it.p, 0, 0, 0, false);
    for(const sl of it.seats){ sl.s.off = true; if(sl.s.pick) sl.s.pick.position.y = -10; }
    if(it.p.obst) it.p.obst.h = 0;
    it.p.usable = false; it.p.at = it.p.at || { x: 0, y: 0, z: 0 }; it.p.wrecked = true;
    const i = items.indexOf(it); if(i >= 0) items.splice(i, 1);
  }

  /* ---------- the books on the long shelves (office.js): knock them off one at a time ---------- */
  let shelfBooks = null, bookCells = null;
  function indexBooks(){
    office.root.traverse(o => { if(o.userData.books && !shelfBooks){ shelfBooks = o; } });
    if(!shelfBooks) return;
    bookCells = new Map();
    shelfBooks.userData.books.forEach((b, i) => { const k = Math.floor(b.x * 2) + ':' + Math.floor(b.z * 2); if(!bookCells.has(k)) bookCells.set(k, []); bookCells.get(k).push(i); });
  }
  function knockBooks(at, r, vel){
    if(!bookCells) return;
    const list = shelfBooks.userData.books;
    for(let dx = -1; dx <= 1; dx++) for(let dz = -1; dz <= 1; dz++){
      const cell = bookCells.get((Math.floor(at.x * 2) + dx) + ':' + (Math.floor(at.z * 2) + dz)); if(!cell) continue;
      for(const i of cell){
        const b = list[i]; if(b.off) continue;
        if(Math.hypot(b.x - at.x, b.y - at.y, b.z - at.z) > r + Math.max(b.w, b.h) * .4) continue;
        if(booksThisSwing >= (touch ? 10 : 24)) return; // (a swing takes off a handful, not the whole shelf at once)
        if(!bookOff(b, vel)) return; booksThisSwing++;
      }
    }
  }
  // the books that have come off: all drawn at once (one instanced mesh), each a little box with its own body
  const BOOK_CAP = touch ? 90 : 260;
  let bookInst = null; const looseBooks = []; let bookSound = 0, booksThisSwing = 0;
  function bookOff(b, vel){
    if(looseBooks.length >= BOOK_CAP) return false; // (enough on the floor: the rest stay put)
    if(!bookInst){
      bookInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .85 }), BOOK_CAP);
      bookInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage); bookInst.count = 0; bookInst.frustumCulled = false; office.root.add(bookInst);
    }
    b.off = true;
    hideRanges([{ mesh: shelfBooks, start: b.start, count: b.count }]);
    const g = new THREE.Object3D(); // (just where it is: the instanced mesh draws it)
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, b.ry, b.rz)); g.position.set(b.x, b.y, b.z); g.quaternion.copy(q); office.root.add(g);
    const slot = bookInst.count++; bookInst.setColorAt(slot, new THREE.Color(b.hex)); bookInst.instanceColor.needsUpdate = true;
    const mass = Math.max(.15, Math.min(3, b.w * b.h * b.d * 650));
    const p = { m: 'book', name: 'the book', mass, box: new THREE.Box3(V(-b.w / 2, -b.h / 2, -b.d / 2), V(b.w / 2, b.h / 2, b.d / 2)), holder: g, ranges: [], noBreak: true, book: { slot, size: V(b.w, b.h, b.d) } };
    const it = { p, out: true, loose: true, seats: [], home: { pos: g.position.clone(), q }, hp: 1, piece: true, dirty: true };
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(b.x, b.y, b.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }).setAngularDamping(.3).setLinearDamping(.1));
    const k = .35 + Math.random() * .5;
    body.setLinvel({ x: vel.x * k + (Math.random() - .5), y: Math.abs(vel.y) * k + Math.random() * 1.5, z: vel.z * k + (Math.random() - .5) }, true);
    body.setAngvel({ x: (Math.random() - .5) * 10, y: (Math.random() - .5) * 10, z: (Math.random() - .5) * 10 }, true);
    const col = world.createCollider(R.ColliderDesc.cuboid(b.w / 2 * .9, b.h / 2 * .9, b.d / 2 * .9).setMass(mass).setFriction(.8).setRestitution(.05).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(Math.max(15, mass * 60)), body);
    byHandle.set(col.handle, it); it.body = body; it.cols = [col]; it.r = Math.hypot(b.w, b.h, b.d) / 2; it.mat = new THREE.Matrix4(); it.inv = new THREE.Matrix4();
    items.push(it); looseBooks.push(it);
    const now = performance.now(); if(now - bookSound > 70){ bookSound = now; noise(.08, 1200, 600, .12, 2); } // (one flutter for a few at once)
    return true;
  }
  const _bm = new THREE.Matrix4();
  function drawBooks(){ // the instanced books follow their bodies (only the ones that are moving)
    if(!bookInst) return;
    let any = false;
    for(const it of looseBooks){
      const asleep = !it.body || it.body.isSleeping(), bk = it.p.book;
      if(asleep && bk.settled) continue;
      const g = it.p.holder; bookInst.setMatrixAt(bk.slot, _bm.compose(g.position, g.quaternion, bk.size)); any = true;
      bk.settled = asleep; // (one last time once it's come to rest, then it's left alone)
    }
    if(any) bookInst.instanceMatrix.needsUpdate = true;
  }

  function updateBits(dt){
    for(const o of bits){ if(o.b.isSleeping()) continue; const t = o.b.translation(), q = o.b.rotation(); o.m.position.set(t.x, t.y, t.z); o.m.quaternion.set(q.x, q.y, q.z, q.w); }
    for(let i = sparksL.length - 1; i >= 0; i--){ const s = sparksL[i]; s.life -= dt; s.v.y -= 9.8 * dt; s.m.position.addScaledVector(s.v, dt); if(s.life <= 0 || s.m.position.y < 0){ fx.remove(s.m); sparksL.splice(i, 1); } }
    for(const s of shardsL){ if(s.rest) continue; s.v.y -= 9.8 * dt; s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.spin.x * dt; s.m.rotation.y += s.spin.y * dt; s.m.rotation.z += s.spin.z * dt; if(s.m.position.y < .003){ s.m.position.y = .003; s.m.rotation.set(-Math.PI / 2, 0, Math.random() * 7); s.rest = true; } }
  }
  // fast things going past the cups and the books knock them over (the cups are hallgame.js's)
  function sweepFast(){
    const g = game();
    for(const it of items){
      if(!it.out || !it.body || it.body.isSleeping() || (held && held.it === it)) continue;
      const v = it.body.linvel(), sp = Math.hypot(v.x, v.y, v.z); if(sp < 1.5) continue;
      const c = centre(it), vel = V(v.x, v.y, v.z);
      if(g && g.knockNear) g.knockNear(c, it.r * .8 + .1, vel, it.thrownFrom || null);
      if(sp > 2.5 && !it.piece){ booksThisSwing = 0; knockBooks(c, it.r * .7, vel); } // (thrown things: yes; books and bits: no, or the whole shelf comes down in a chain)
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
      if(!it || it.gone || it.p.mass > LIFT || (held && held.it === it) || (it.bat && held && held.bat)) continue;
      const t = it.body.translation(); let rx = t.x - player.x, rz = t.z - player.z; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
      if(rx * wx + rz * wz < -.2) continue; // (it's behind you)
      let dx = wx * .6 + rx * .4, dz = wz * .6 + rz * .4; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      const want = sp * 1.15 * Math.min(1, 15 / it.p.mass), v = it.body.linvel(), along = v.x * dx + v.z * dz;
      if(!it.bat) detach(it);
      if(it.stuck){ it.stuck = false; it.body.setBodyType(R.RigidBodyType.Dynamic, true); }
      if(along < want) it.body.setLinvel({ x: v.x + dx * (want - along), y: v.y, z: v.z + dz * (want - along) }, true);
    }
  }

  /* ---------- each frame ---------- */
  let acc = 0;
  const walkVel = V(); let lastP = null;
  function update(dt){
    if(lastP){ walkVel.set((player.x - lastP.x) / Math.max(dt, 1e-3), 0, (player.z - lastP.z) / Math.max(dt, 1e-3)); if(walkVel.length() > 6) walkVel.set(0, 0, 0); } lastP = { x: player.x, z: player.z };
    shoving = Math.max(0, shoving - dt);
    if(meterT > 0){ meterT -= dt; if(meterT <= 0) meter.hidden = true; }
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
        for(const it of [a, b]){ if(!it || it.bat || it.gone) continue; if(!it.out) detach(it); bang(it, f); }
      });
    }
    // anything that's woken up (knocked, landed on) comes out of the merged furniture
    for(const it of items) if(!it.out && it.body && !it.body.isSleeping()) detach(it);
    follow(); sweepFast(); updateBits(dt); drawBooks(); flushRanges();
  }

  // a click (or tap) at something you're not holding: pick it up, or if it's too heavy, shove it
  function act(ray){
    if(held) return false;
    if(live && batIt && batG.parent === office.root){ const h = world.castRay(new R.Ray(ray.origin, ray.direction), REACH, true, undefined, undefined, undefined, playerBody); if(h && byHandle.get(h.collider.handle) === batIt) return pickUpBat(); }
    const h = pickThing(ray); if(!h || h.it.bat) return false;
    if(h.it.p.mass > LIFT){ pushTap(h.it, h.at, ray.direction); return true; }
    if(handsFull()){ say('Your hands are full.', 1800); return true; }
    grab(h.it); return true;
  }

  return {
    update, start,
    holding: () => !!held, holdingBat: () => !!(held && held.bat),
    _wakeAll(){ for(const it of items) if(!it.stuck && it.body){ detach(it); it.body.wakeUp(); } }, // (for testing: everything at once)
    _items: () => items,
    // how far along this ray the nearest thing you could pick up (or shove) is: null if there's none in reach
    aim(ray){ if(held) return null; const h = pickThing(ray); return h ? h.d : null; },
    // a click (or tap): swing the bat, throw what you're holding, or pick up (or shove) what's in front of you
    click(ray){
      if(held && held.bat){ startSwing(); return true; }
      if(held){ throwHeld(ray.direction.clone()); return true; }
      return act(ray);
    },
    // right click, G: throw what you're holding (the bat too); with nothing in your hands, the same as a click on a thing
    throwHeld(dir){ if(held) return throwHeld(dir); return false; },
    act, putDown, takeBat, shove, speedScale,
    // what you're looking at that you could pick up (or shove), as a prompt: null if nothing
    prompt(ray){
      if(held) return null;
      const h = pickThing(ray); if(!h) return null;
      const it = h.it, verb = touch ? 'Tap' : 'Click';
      if(it.bat) return `${verb} the bat to pick it up`;
      const n = theName(it.p), w = kilos(it.p.mass);
      if(it.p.mass > LIFT) return `${verb} ${n} fast to ${it.p.flip ? 'flip' : 'shove'} it${slides(it) ? ' (or walk into it)' : ''} · ${w}`;
      if(/^office_chair/.test(it.p.m)) return `${verb} the seat to sit, the back to pick it up · ${w}`;
      if(it.p.m === 'kitchen_chair') return `${verb} the seat to sit, the back to pick it up · ${w}`;
      return `${verb} ${n} to pick it up · ${w}`;
    },
    // a thrown thing (a cup, a rubber chicken: hallgame.js) hit something: a little shove for it
    hit(point, vel, mass){
      if(!live) return;
      let best = null, bd = .35;
      for(const it of items){ if(!it.body) continue; const d = centre(it).distanceTo(point) - it.r * .7; if(d < bd){ bd = d; best = it; } }
      if(!best) return;
      detach(best); const j = vel.clone().multiplyScalar(mass * 1.6);
      best.body.applyImpulseAtPoint({ x: j.x, y: j.y, z: j.z }, { x: point.x, y: point.y, z: point.z }, true);
    },
  };
}
