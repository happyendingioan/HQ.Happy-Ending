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
  const PIECE_GROUPS = (0x0004 << 16) | 0x0003; // (in group 4; meets groups 1 and 2: the office and the things, not other pieces)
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
      .setLinearDamping(slides(it) ? 1.5 : .05).setAngularDamping(slides(it) ? 3 : .5));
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

  // continuous collision (so fast things don't go through walls) only while something's going fast: it's costly
  // (just the small things, not bits of broken things: a desk isn't going through a wall)
  function fastCheck(body, o, sp){ const fast = (!o.p || (o.p.mass < 4 && !o.piece)) && sp > (o.ccd ? 5 : 7); if(fast !== !!o.ccd){ body.enableCcd(fast); o.ccd = fast; } }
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
      fastCheck(it.body, it, Math.hypot(lin.x, lin.y, lin.z));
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
  document.addEventListener('pointerlockchange', () => refreshUI()); // (the gun's hint changes with it)
  function refreshUI(){
    ui.hidden = !held; btn.hidden = !(held && touch);
    if(!held) return;
    if(held.tool){
      const t = TOOLS[held.tool], use = t.kind === 'gun' ? (ctx.locked && !ctx.locked() ? 'aim (then click to fire)' : 'fire') : t.kind === 'throw' ? 'throw it' : 'swing';
      ui.textContent = touch ? `${t.name} · tap to ${use}` : `${t.name} · click to ${use}${t.kind === 'throw' ? '' : ' · right click or G to throw it'} · Q to put it ${t.kind === 'throw' ? 'back' : 'down'}`;
      btn.textContent = t.kind === 'throw' ? 'Put it back' : 'Drop it'; return;
    }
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
  function letGo(){ const h = held; held = null; refreshUI(); if(!h || h.tool) return h; h.it.body.setBodyType(R.RigidBodyType.Dynamic, true); h.it.dirty = true; h.it.kicked = performance.now(); return h; }
  function putDown(){
    if(!held) return false;
    if(held.tool){ if(held.tool === 'grenade'){ fx.remove(model('grenade')); held = null; refreshUI(); say('Back in the box.', 1400); } else dropTool(V(0, 0, 0)); return true; }
    const h = letGo(); h.it.body.setLinvel({ x: h.vel.x * .5, y: Math.min(0, h.vel.y), z: h.vel.z * .5 }, true); h.it.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    return true;
  }
  function throwHeld(dir){
    if(!held) return false;
    if(held.tool === 'grenade'){ throwGrenade(dir); return true; }
    const m = held.tool ? TOOLS[held.tool].mass : held.it.p.mass, v = Math.min(MAX_V, Math.sqrt(2 * THROW_J / m));
    const vel = dir.clone().normalize().multiplyScalar(v).add(V(0, 1.2 + 1.5 / (1 + m), 0)).addScaledVector(walkVel, 1);
    noise(.22, 1600, 400, Math.min(.3, .1 + m * .02), 1);
    if(held.tool){ dropTool(vel); return true; }
    const h = letGo(), spin = 8 / (1 + m * .6);
    h.it.body.setLinvel({ x: vel.x, y: vel.y, z: vel.z }, true); h.it.kicked = performance.now(); h.it.body.enableCcd(true); h.it.ccd = true; // (fast, straight away)
    h.it.body.setAngvel({ x: (Math.random() - .5) * spin, y: (Math.random() - .5) * spin, z: (Math.random() - .5) * spin }, true);
    h.it.thrownFrom = V(player.x, 0, player.z);
    return true;
  }
  const _fw = V(), _tg = V(), _off = V();
  function moveHeld(dt){
    if(!held || held.tool) return;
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
  const speedScale = () => held && !held.tool ? 1 / (1 + held.it.p.mass / 18) : shoving > 0 ? Math.min(1, 2.1 * Math.min(1, 26 / shoveMass) / 2.3) : 1;

  /* ---------- the tools from lost property: the bat, the axe, the blunderbuss, grenades ---------- */
  // swing tools: len (handle to end), mass, speed of the end in a swing, "effective" mass in a hit, how long a swing takes, how much harm
  const TOOLS = {
    bat: { name: 'Baseball bat', the: 'the bat', kind: 'swing', len: .84, mass: 1, speed: 15, eff: 2, swing: .24, harm: 1 },
    axe: { name: 'Fire axe', the: 'the axe', kind: 'swing', len: .8, mass: 2.4, speed: 13, eff: 3, swing: .32, harm: 2.6, chop: true },
    blunderbuss: { name: 'Blunderbuss', the: 'the blunderbuss', kind: 'gun', len: .9, mass: 4, reload: 1, shot: 16, spread: .07, push: 9, harm: 45, blast: 1.6 },
    grenade: { name: 'Grenade', the: 'the grenade', kind: 'throw', len: .1, mass: .45, fuse: 2.6, radius: 4.5 },
  };
  const tool = () => held && held.tool ? TOOLS[held.tool] : null;
  const toolG = {};  // their models (one of each), along +y from the handle, made the first time
  const std = (color, rough = .6, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  function model(kind){
    if(toolG[kind]) return toolG[kind];
    const g = new THREE.Group(), add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    const lathe = (pts, mat, seg = 12) => add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), mat);
    if(kind === 'bat'){
      lathe([[0, 0], [.017, 0], [.017, .012], [.013, .02], [.0135, .25], [.016, .36], [.024, .5], [.031, .66], [.033, .8], [.03, .835], [0, .84]], std('#c99a5b', .55));
      add(new THREE.CylinderGeometry(.0145, .0145, .2, 10), std('#1d1d22', .9), 0, .13, 0);
    }else if(kind === 'axe'){
      lathe([[0, 0], [.019, 0], [.016, .03], [.014, .4], [.016, .7], [.016, .8], [0, .8]], std('#b98a4e', .6));
      const sh = new THREE.Shape(); sh.moveTo(-.05, .7); sh.lineTo(-.05, .78); sh.lineTo(.04, .79); sh.lineTo(.15, .84); sh.quadraticCurveTo(.18, .73, .15, .62); sh.lineTo(.04, .69); sh.closePath();
      const head = add(new THREE.ExtrudeGeometry(sh, { depth: .022, bevelEnabled: false }), std('#c4161c', .45, .2)); head.position.z = -.011;
      const ed = new THREE.Shape(); ed.moveTo(.13, .835); ed.quadraticCurveTo(.172, .73, .13, .63); ed.lineTo(.15, .62); ed.quadraticCurveTo(.18, .73, .15, .84); ed.closePath();
      const edge = add(new THREE.ExtrudeGeometry(ed, { depth: .024, bevelEnabled: false }), std('#e8ecf0', .3, .25)); edge.position.z = -.012;
    }else if(kind === 'blunderbuss'){
      const wood = std('#8a5a2b', .6), brass = std('#e0b84a', .35, .25);
      const stock = add(new THREE.BoxGeometry(.045, .32, .075), wood, 0, .16, .012); stock.rotation.x = -.18;
      lathe([[0, .3], [.02, .3], [.018, .34], [.017, .7], [.024, .8], [.045, .88], [.052, .9], [.042, .9], [.02, .82], [0, .82]], brass, 14);
      add(new THREE.BoxGeometry(.04, .38, .035), wood, 0, .45, .022);
      add(new THREE.BoxGeometry(.02, .05, .03), std('#2a2a2a', .5, .6), 0, .33, -.03);
      add(new THREE.TorusGeometry(.016, .003, 6, 12), std('#2a2a2a', .5, .6), 0, .28, -.035).rotation.y = Math.PI / 2;
    }else if(kind === 'grenade'){
      lathe([[0, 0], [.022, .004], [.032, .025], [.034, .045], [.031, .068], [.02, .084], [0, .088]], std('#55652b', .8));
      for(const y of [.02, .045, .068]) add(new THREE.TorusGeometry(.0325, .0025, 4, 16), std('#3f4b1f', .8), 0, y, 0).rotation.x = Math.PI / 2;
      add(new THREE.CylinderGeometry(.011, .012, .018, 10), std('#8a8d90', .4, .6), 0, .095, 0);
      const lever = add(new THREE.BoxGeometry(.008, .07, .004), std('#8a8d90', .4, .6), .018, .07, 0); lever.rotation.z = -.25;
      add(new THREE.TorusGeometry(.011, .0018, 6, 14), std('#c9ccd0', .3, .8), -.018, .1, 0);
    }
    g.traverse(o => { o.castShadow = true; });
    return toolG[kind] = g;
  }
  const lying = {}; // a tool that's been put down or thrown: { tool, body, out, p } (pick it up again)
  function takeTool(kind){
    if(held && held.tool === kind) return true;
    if(held && !held.tool){ say('Your hands are full.', 1800); return false; }
    if(handsFull()){ say('Your hands are full.', 1800); return false; }
    if(held && held.tool){ fx.remove(model(held.tool)); held = null; } // (swap: what you had goes back in the box)
    const ly = lying[kind]; if(ly && live){ park(ly); }
    held = { tool: kind }; fx.add(model(kind)); refreshUI(); start(true).catch(() => {});
    swing = null; swingQueued = false; reloadT = 0;
    if(ctx.lockMouse) ctx.lockMouse(); // (these are best with the mouse steering: shooter-style)
    const t = TOOLS[kind];
    say(t.kind === 'gun' ? (touch ? 'Tap to fire: it shoots straight ahead.' : 'Click to fire: it shoots where the dot is. It takes a moment to reload.') : t.kind === 'throw' ? (touch ? 'Tap to throw it. Then run.' : 'Click to throw it. Then run.') : (touch ? 'Tap to swing.' : 'Click to swing. Right click (or G) to throw it.'), 2600);
    return true;
  }
  const takeBat = () => takeTool('bat');
  function park(ly){ ly.body.setBodyType(R.RigidBodyType.KinematicPositionBased, true); ly.body.setTranslation({ x: 0, y: -20, z: 0 }, true); const g = model(ly.tool); if(g.parent === office.root) office.root.remove(g); }
  function dropTool(vel){ // put down, or thrown: a body of its own (one of each)
    const kind = held.tool, t = TOOLS[kind], g = model(kind);
    held = null; refreshUI(); swing = null; swingQueued = false;
    const at = camera.localToWorld(V(.18, -.25, -.5));
    fx.remove(g);
    if(!live) return;
    let ly = lying[kind];
    if(!ly){
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setAngularDamping(.3));
      const r = kind === 'blunderbuss' ? .04 : .03;
      const c = world.createCollider(R.ColliderDesc.capsule(t.len / 2 - r, r).setTranslation(0, t.len / 2, 0).setMass(t.mass).setFriction(.5).setRestitution(.3), body);
      ly = lying[kind] = { tool: kind, body, out: true, seats: [], r: t.len / 2, p: { m: kind, name: t.the, mass: t.mass, box: new THREE.Box3(V(-r, 0, -r), V(r, t.len, r)), holder: g, ranges: [] } };
      byHandle.set(c.handle, ly);
    }else{ ly.body.setBodyType(R.RigidBodyType.Dynamic, true); ly.body.setTranslation({ x: at.x, y: at.y, z: at.z }, true); }
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), camera.getWorldDirection(V()).add(V(0, .3, 0)).normalize());
    ly.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    ly.body.setLinvel({ x: vel.x, y: vel.y, z: vel.z }, true); if(vel.length() > 5){ ly.body.enableCcd(true); ly.ccd = true; }
    ly.body.setAngvel({ x: vel.length() * (kind === 'axe' ? 2.2 : 1.5), y: 0, z: 0 }, true); // (the axe goes end over end)
    office.root.add(g); g.position.copy(at); g.quaternion.copy(q);
  }
  function pickUpTool(ly){ // from the floor
    if(held || handsFull()) return false;
    park(ly); held = { tool: ly.tool }; fx.add(model(ly.tool)); refreshUI();
    if(ctx.lockMouse) ctx.lockMouse();
    return true;
  }
  function useTool(ray){
    const t = tool(); if(!t) return;
    if(t.kind === 'swing') startSwing();
    else if(t.kind === 'gun'){ // (shooter-style only: it fires straight down the middle of the screen. With the mouse free, a click just takes you into it)
      if(!touch && ctx.locked && !ctx.locked()){ if(ctx.lockMouse) ctx.lockMouse(); return; }
      fire(new THREE.Ray(camera.getWorldPosition(V()), camera.getWorldDirection(V())));
    }
    else if(t.kind === 'throw') throwGrenade(ray.direction.clone());
  }
  // its pose in your hands, in the camera's frame: th sweeps right (+) to left (-), el lifts it
  const _d = V(), _h = V();
  function toolPose(th, el, hand){
    const g = model(held.tool);
    _d.set(Math.sin(th) * Math.cos(el), Math.sin(el), -Math.cos(th) * Math.cos(el)).normalize();
    g.position.copy(camera.localToWorld(_h.copy(hand)));
    const dw = _d.clone().applyQuaternion(camera.quaternion);
    g.quaternion.setFromUnitVectors(V(0, 1, 0), dw);
    return dw;
  }
  function startSwing(){
    const t = tool(); if(!t || t.kind !== 'swing') return;
    if(swing){ if(swing.t > t.swing * .45) swingQueued = true; return; } // (click again mid-swing: another straight after)
    swing = { t: 0, hit: new Set(), wall: false }; booksThisSwing = 0;
    noise(.18, t.chop ? 400 : 600, t.chop ? 1600 : 2400, t.chop ? .22 : .18, 1.5); start(true).catch(() => {});
  }
  const _tip = V();
  let reloadT = 0, kick = 0;
  function updateTool(dt){
    const t = tool(); if(!t) return;
    camera.updateMatrixWorld();
    const now = performance.now();
    if(t.kind === 'gun'){ // held at the hip, pointing where you're looking; it kicks when it fires
      reloadT = Math.max(0, reloadT - dt); kick = Math.max(0, kick - dt * 4);
      const k = kick * kick, rl = reloadT > 0 ? Math.sin(Math.min(1, (t.reload - reloadT) / t.reload) * Math.PI) : 0; // (tipped down while it reloads)
      toolPose(-.12, .03 + k * .6 - rl * .5, V(.2, -.25 + k * .05 - rl * .05, -.28 + k * .12)); // (low on the right, pointing straight ahead, like a shooter's)
      return;
    }
    if(t.kind === 'throw'){ toolPose(.15, 1.35 + Math.sin(now / 500) * .03, V(.22, -.24, -.36)); return; }
    if(!swing){ toolPose(.6 + Math.sin(now / 700) * .02, .9, V(.25, -.33, -.4)); return; }
    // (in little steps, so a slow frame doesn't swing straight past things)
    const end = swing.t + dt;
    while(swing && swing.t < end){
      swing.t = Math.min(end, swing.t + .012);
      const k = Math.min(1, swing.t / t.swing), e = k < .35 ? 2.2 * k * k / .7 : 1 - Math.pow(1 - k, 2) * (1 - .385) / .4225; // (fast through the middle)
      const th = 1.35 - e * 2.9, el = .95 - Math.sin(e * Math.PI) * 1.3 + e * .3; // (down through whatever you're looking at)
      const prevTip = swing.tip ? swing.tip.clone() : null;
      const dw = toolPose(th, el, V(.18 - e * .2, -.26, -.3 - Math.sin(e * Math.PI) * .12));
      _tip.copy(model(held.tool).position).addScaledVector(dw, t.len); swing.tip = _tip.clone();
      if(k > .1 && k < .9) swingHits(t, dw, prevTip);
      if(k >= 1){ swing = null; if(swingQueued){ swingQueued = false; startSwing(); } }
    }
  }
  function swingHits(t, dw, prevTip){
    if(!live || !prevTip) return;
    const g = model(held.tool), mid = V().copy(g.position).addScaledVector(dw, t.len * .62);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dw);
    const sweep = _tip.clone().sub(prevTip), dir = sweep.lengthSq() > 1e-8 ? sweep.normalize() : dw.clone();
    const vel = dir.clone().multiplyScalar(t.speed); vel.y += 2;
    const found = []; // (the world can't be changed while it's being asked: hit them after)
    world.intersectionsWithShape(mid, { x: q.x, y: q.y, z: q.z, w: q.w }, new R.Capsule(t.len * .22, .06), c => { found.push(byHandle.get(c.handle) || null); return true; }, undefined, undefined, undefined, playerBody);
    const from = V(player.x, 0, player.z), eyeTo = _tip.clone().sub(camera.getWorldPosition(V())).normalize();
    for(const it of found){
      if(!it){ // the walls, the fixed things: a thud (and a dent, if it dents)
        if(!swing.wall){ swing.wall = true; noise(.12, t.chop ? 900 : 500, 200, .35, 2); blip(t.chop ? 260 : 160, 90, .1, .12); }
        if(!swing.dented && dentAt(_tip, eyeTo, t.chop ? 1.5 : 1)) swing.dented = true;
        continue;
      }
      if(it.tool || it.gone || swing.hit.has(it)) continue;
      swing.hit.add(it);
      const m = it.p.mass, j = 2 * t.eff * m / (t.eff + m) * t.speed; // (an elastic-ish hit: the lighter it is, the faster it goes)
      detach(it);
      if(it.stuck){ it.stuck = false; it.body.setBodyType(R.RigidBodyType.Dynamic, true); }
      it.body.applyImpulseAtPoint({ x: vel.x / t.speed * j, y: vel.y / t.speed * j, z: vel.z / t.speed * j }, { x: _tip.x, y: _tip.y, z: _tip.z }, true); it.kicked = performance.now();
      it.thrownFrom = from;
      thwack(it, j / m); if(j > 25) smashGlass(it);
      if(t.chop){ noise(.1, 1800, 700, .3, 2); sparks(_tip, 4); } // (a chop: a crack of splitting)
      dentAt(_tip, eyeTo, t.chop ? 1.5 : 1, it);
      hurt(it, j * t.harm, dir);
    }
    // the cups and things on the desks and shelves (hallgame.js knocks them over itself), and the books
    const gm = game(); if(gm && gm.knockNear){ gm.knockNear(_tip, .2, vel.clone().multiplyScalar(.5), from); gm.knockNear(mid, .16, vel.clone().multiplyScalar(.5), from); }
    knockBooks(_tip, .16, vel); knockBooks(mid, .12, vel);
  }

  /* ---------- the blunderbuss: a spray of shot from where you're looking. Holes in the walls, things blown about ---------- */
  let holes = null, holeN = 0;
  const HOLES = touch ? 60 : 160;
  function hole(at, n){
    if(!holes){ holes = new THREE.InstancedMesh(new THREE.CircleGeometry(.013, 7), new THREE.MeshBasicMaterial({ color: '#141210', transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), HOLES); holes.count = 0; holes.frustumCulled = false; fx.add(holes); }
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n);
    holes.setMatrixAt(holeN % HOLES, new THREE.Matrix4().compose(at.clone().addScaledVector(n, .003), q, V(1, 1, 1).multiplyScalar(.7 + Math.random() * .6)));
    holeN++; holes.count = Math.min(HOLES, holeN); holes.instanceMatrix.needsUpdate = true;
  }
  let tracer = null, tracerT = 0;
  function tracers(pairs){
    if(!tracer){ tracer = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(TOOLS.blunderbuss.shot * 6), 3)), new THREE.LineBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: .7, toneMapped: false })); tracer.frustumCulled = false; fx.add(tracer); }
    const a = tracer.geometry.attributes.position; pairs.forEach(([p, q], i) => { a.setXYZ(i * 2, p.x, p.y, p.z); a.setXYZ(i * 2 + 1, q.x, q.y, q.z); }); a.needsUpdate = true;
    tracer.visible = true; tracerT = .07;
  }
  function fire(ray){
    const t = TOOLS.blunderbuss;
    if(reloadT > 0){ blip(900, 700, .03, .05); return; } // (click: still reloading)
    reloadT = t.reload; kick = 1; shake(.1, .3); if(ctx.recoil) ctx.recoil(.09);
    noise(.9, 3600, 90, .95, .6); blip(70, 30, .4, .4); noise(.15, 6000, 3000, .4, 2); setTimeout(() => noise(.25, 900, 2400, .08, 2), 650); setTimeout(() => blip(500, 900, .05, .08), 1000); // (the bang, then the reload)
    const g = model('blunderbuss'); g.updateMatrixWorld();
    const muzzle = g.localToWorld(V(0, .92, 0));
    fireball(muzzle, .35, .1); puff(muzzle, 6, .12, 1.6); sparks(muzzle, 10); flashScreen(.12);
    start(true).catch(() => {});
    if(!live) return;
    const eye = camera.getWorldPosition(V()), aim = ray.direction.clone().normalize(), from = V(player.x, 0, player.z);
    const pairs = [], hits = new Map(), gm = game();
    for(let i = 0; i < t.shot; i++){
      const d = aim.clone().add(V((Math.random() - .5) * t.spread, (Math.random() - .5) * t.spread, (Math.random() - .5) * t.spread)).normalize();
      const h = world.castRayAndGetNormal(new R.Ray(eye, d), 40, true, undefined, undefined, undefined, playerBody);
      const dist = h ? (h.timeOfImpact ?? h.toi) : 30, at = eye.clone().addScaledVector(d, dist);
      pairs.push([muzzle, at]);
      if(!h) continue;
      const it = byHandle.get(h.collider.handle), vel = d.clone().multiplyScalar(9);
      if(gm && gm.knockNear) gm.knockNear(at, .3, vel, from);
      booksThisSwing = 0; knockBooks(at, .2, vel);
      if(!it){ hole(at, V(h.normal.x, h.normal.y, h.normal.z)); dentAt(at, d, .5); puff(at, 1, .03, .6); continue; }
      if(it.gone) continue;
      if(!hits.has(it)) hits.set(it, { n: 0, at, d }); hits.get(it).n++;
      if(!it.tool) detach(it);
      if(it.stuck){ it.stuck = false; it.body.setBodyType(R.RigidBodyType.Dynamic, true); }
      const j = t.push * (dist < 6 ? 1 : 6 / dist); it.body.applyImpulseAtPoint({ x: d.x * j, y: d.y * j + j * .2, z: d.z * j }, { x: at.x, y: at.y, z: at.z }, true); it.kicked = performance.now(); it.thrownFrom = from; // (less at a distance)
    }
    for(const [it, { n, at, d }] of hits){
      if(it.tool) continue;
      thwack(it, n * t.push / it.p.mass); smashGlass(it);
      dentAt(at, d, Math.min(2, .5 * n), it);
      hurt(it, t.harm * n * Math.min(1, 6 / Math.max(1, at.distanceTo(eye))), d);
    }
    // right up close, the blast itself shoves everything in front of the muzzle
    for(const it of items){
      if(!it.body || it.gone || it.tool) continue;
      const c = centre(it), to = c.clone().sub(eye), dist = to.length(); if(dist > t.blast) continue;
      to.normalize(); if(to.dot(aim) < .7) continue;
      const f = 1 - dist / t.blast, j = Math.min(it.p.mass * 12, 40 * f);
      detach(it); it.body.applyImpulse({ x: to.x * j, y: to.y * j + j * .3, z: to.z * j }, true); it.kicked = performance.now(); it.thrownFrom = from;
      hurt(it, 120 * f, to);
    }
    tracers(pairs);
  }

  /* ---------- grenades: throw it, it bounces about, it goes off ---------- */
  const grenades = []; // { g, body, fuse, beep }
  function throwGrenade(dir){
    const g0 = model('grenade'); fx.remove(g0); held = null; refreshUI();
    blip(1800, 1300, .04, .08); noise(.2, 1600, 400, .18, 1); // (the pin, the throw)
    const at = camera.localToWorld(V(.2, -.18, -.5)), vel = dir.clone().normalize().multiplyScalar(11).add(V(0, 2.2, 0)).addScaledVector(walkVel, 1);
    start(true).then(() => {
      const g = g0.clone(); g.position.copy(at); office.root.add(g);
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setLinvel(vel.x, vel.y, vel.z).setAngvel({ x: Math.random() * 12, y: Math.random() * 12, z: Math.random() * 12 }).setLinearDamping(.1).setAngularDamping(.6));
      world.createCollider(R.ColliderDesc.ball(.034).setTranslation(0, .045, 0).setMass(TOOLS.grenade.mass).setRestitution(.35).setFriction(.8), body);
      body.enableCcd(true); grenades.push({ g, body, fuse: TOOLS.grenade.fuse, beep: 0, ccd: true });
    }).catch(() => {});
  }
  function updateGrenades(dt){
    for(let i = grenades.length - 1; i >= 0; i--){
      const n = grenades[i], t = n.body.translation(), q = n.body.rotation(), v = n.body.linvel(); fastCheck(n.body, n, Math.hypot(v.x, v.y, v.z));
      n.g.position.set(t.x, t.y, t.z); n.g.quaternion.set(q.x, q.y, q.z, q.w);
      n.fuse -= dt; n.beep -= dt;
      if(n.beep <= 0){ n.beep = Math.max(.12, n.fuse / 5); blip(2400, 2400, .03, .05); } // (ticking, faster and faster)
      if(n.fuse <= 0){ grenades.splice(i, 1); world.removeRigidBody(n.body); office.root.remove(n.g); explode(V(t.x, t.y + .045, t.z)); }
    }
  }
  function explode(at){
    const R0 = TOOLS.grenade.radius, from = V(player.x, 0, player.z);
    const near = Math.hypot(player.x - at.x, player.z - at.z);
    shake(.3 * Math.max(.2, 1 - near / 12), .7); flashScreen(Math.max(0, 1 - near / 10));
    noise(1.6, 420, 35, .9, .6); blip(70, 28, .7, .4); setTimeout(() => noise(1.1, 2600, 300, .3, 1), 90); setTimeout(() => noise(.6, 5000, 2500, .12, 2), 300);
    fireball(at, 1.6, .35); puff(at, 12, .5, 3); sparks(at, 40); scorch(at);
    // everything nearby: blown away from it (the nearer, the harder; the lighter, the faster), hurt, its glass gone
    for(const it of items.slice()){
      if(!it.body || it.gone) continue;
      const c = centre(it), d = c.distanceTo(at); if(d > R0) continue;
      const f = Math.pow(1 - d / R0, 1.3), m = it.p.mass;
      const dir = d > .05 ? c.clone().sub(at).normalize() : V(0, 1, 0); dir.y += .55; dir.normalize();
      if(it.stuck){ it.stuck = false; it.body.setBodyType(R.RigidBodyType.Dynamic, true); }
      detach(it);
      const dv = Math.min(20, 28 * f / Math.pow(m, .3));
      it.body.applyImpulseAtPoint({ x: dir.x * dv * m, y: dir.y * dv * m, z: dir.z * dv * m }, { x: c.x, y: c.y + .15, z: c.z }, true); it.kicked = performance.now(); it.thrownFrom = from;
      if(f > .2) smashGlass(it);
      breakIt(it, 10 * f);
      hurt(it, 600 * f, dir);
    }
    for(const ly of Object.values(lying)) if(ly.body && ly.body.bodyType() === R.RigidBodyType.Dynamic){ const t = ly.body.translation(), d = Math.hypot(t.x - at.x, t.y - at.y, t.z - at.z); if(d < R0){ const f = 1 - d / R0; ly.body.applyImpulse({ x: (t.x - at.x) / (d + .1) * 12 * f, y: 10 * f, z: (t.z - at.z) / (d + .1) * 12 * f }, true); } }
    for(const o of bits){ const t = o.b.translation(), d = Math.hypot(t.x - at.x, t.y - at.y, t.z - at.z); if(d < R0){ const f = 1 - d / R0; o.b.applyImpulse({ x: (t.x - at.x) / (d + .1) * .05 * f, y: .06 * f, z: (t.z - at.z) / (d + .1) * .05 * f }, true); } }
    // the books within reach of it come off the shelves, the cups go over, the fridge and the vending machine dent
    if(shelfBooks){ let n = 0; for(const b of shelfBooks.userData.books){ if(b.off || n >= (touch ? 15 : 45)) continue; const d = Math.hypot(b.x - at.x, b.y - at.y, b.z - at.z); if(d < 2.4){ const v = V(b.x - at.x, b.y - at.y + .5, b.z - at.z).normalize().multiplyScalar(9 * (1 - d / 2.4) + 1); if(bookOff(b, v)) n++; } } }
    const gm = game(); if(gm && gm.knockNear) gm.knockNear(at, 3, V(0, 4, 0), from);
    for(const m of dentables()){ const box = new THREE.Box3().setFromObject(m), p = box.clampPoint(at, V()), d = p.distanceTo(at); if(d < 2.5) dent(m, p, p.clone().sub(at).normalize(), 2.2 * (1 - d / 2.5), .35); }
  }

  /* ---------- effects: fireballs, smoke, scorch marks, the screen shaking and flashing ---------- */
  const fxL = []; // { m, t, life, kind, grow, rise }
  // (soft round sprites, always facing you: a glow for fire, a puff for smoke)
  const softTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  function fireball(at, size, life){ const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#ffb347', transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.position.copy(at); m.scale.setScalar(size * .3); fx.add(m); fxL.push({ m, t: 0, life, kind: 'fire', size: size * 2 }); }
  function puff(at, n, size, life){
    for(let i = 0; i < n; i++){
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: i % 2 ? '#9a958f' : '#7a7671', transparent: true, opacity: .5, depthWrite: false }));
      m.position.copy(at).add(V((Math.random() - .5) * size, (Math.random() - .5) * size * .5, (Math.random() - .5) * size)); m.scale.setScalar(size * .5); fx.add(m);
      fxL.push({ m, t: 0, life: life * (.7 + Math.random() * .6), kind: 'smoke', size: size * (1.5 + Math.random()), drift: V((Math.random() - .5) * .3, .25 + Math.random() * .3, (Math.random() - .5) * .3) });
    }
    while(fxL.length > 90){ const o = fxL.shift(); fx.remove(o.m); o.m.material.dispose(); }
  }
  let scorchTex = null; const scorches = [];
  function scorch(at){
    if(at.y > .7) return;
    if(!scorchTex){ const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(10,8,6,.9)'); gr.addColorStop(.55, 'rgba(20,16,12,.55)'); gr.addColorStop(1, 'rgba(20,16,12,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); scorchTex = new THREE.CanvasTexture(c); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: scorchTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * 6; m.position.set(at.x, .006, at.z); fx.add(m); scorches.push(m);
    while(scorches.length > 8) fx.remove(scorches.shift());
  }
  let shakeT = 0, shakeA = 0;
  const shake = (a, t) => { shakeA = Math.max(shakeA * (shakeT > 0 ? 1 : 0), a); shakeT = Math.max(shakeT, t); };
  const flashEl = document.createElement('div'); flashEl.id = 'hallFlash'; hallEl.append(flashEl);
  function flashScreen(k){ if(k <= 0) return; flashEl.style.transition = 'none'; flashEl.style.opacity = String(Math.min(.85, k)); requestAnimationFrame(() => { flashEl.style.transition = 'opacity .6s'; flashEl.style.opacity = '0'; }); }
  function updateFx(dt){
    for(let i = fxL.length - 1; i >= 0; i--){
      const o = fxL[i]; o.t += dt; const k = o.t / o.life;
      if(k >= 1){ fx.remove(o.m); o.m.material.dispose(); fxL.splice(i, 1); continue; }
      if(o.kind === 'fire'){ o.m.scale.setScalar(o.size * (.3 + .7 * Math.sqrt(k))); o.m.material.opacity = 1 - k; o.m.material.color.setHSL(.1 - k * .08, 1, .62 - k * .3); }
      else { o.m.scale.setScalar(o.size * (.5 + 1.2 * k)); o.m.material.opacity = .5 * (1 - k) * Math.min(1, k * 8); o.m.position.addScaledVector(o.drift, dt); }
    }
    if(tracer && tracer.visible){ tracerT -= dt; if(tracerT <= 0) tracer.visible = false; }
    if(shakeT > 0){ shakeT -= dt; const a = shakeA * Math.max(0, shakeT) * 2; camera.position.x += (Math.random() - .5) * a; camera.position.y += (Math.random() - .5) * a; camera.position.z += (Math.random() - .5) * a; camera.rotation.z += (Math.random() - .5) * a * .5; }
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
      const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(t.x + (Math.random() - .5) * .3, t.y + .05, t.z + (Math.random() - .5) * .1).setLinvel((Math.random() - .5) * 2, 1 + Math.random() * 2, (Math.random() - .5) * 2).setAngvel({ x: Math.random() * 20, y: Math.random() * 20, z: Math.random() * 20 }));
      world.createCollider(R.ColliderDesc.cuboid(.008, .004, .008).setMass(.004).setRestitution(.3).setFriction(.6), b);
      const m = new THREE.Mesh(capGeo, capMat); fx.add(m); bits.push({ b, m });
    }
    trimBits();
    noise(.12, 4200, 2600, .2, 2);
  }

  /* ---------- dents: the fridge, the vending machine (meshes marked userData.dent, with enough vertices to dent) ---------- */
  let dentList = null;
  const dentables = () => dentList ||= (() => { const l = []; for(const r of roots()) r.traverse(o => { if(o.isMesh && o.userData.dent) l.push(o); }); return l; })();
  const _db = new THREE.Box3();
  // a dent where something hit (at), pushed in along dir: in whichever dentable surface that's on (or in one thing's, if it's given)
  function dentAt(at, dir, k, it){
    let done = false;
    for(const m of dentables()){
      if(it){ let a = m; while(a && a !== it.p.holder) a = a.parent; if(!a) continue; }
      if(!_db.setFromObject(m).expandByScalar(.12).containsPoint(at)) continue;
      dent(m, _db.clampPoint(at, V()), dir, k); done = true;
    }
    return done;
  }
  function dent(mesh, at, dir, k, R0 = .16){
    let g = mesh.geometry;
    if(!g.userData.dentOwn){ g = mesh.geometry = g.clone(); g.userData.dentOwn = true; g.userData.orig = g.attributes.position.array.slice(); }
    mesh.updateWorldMatrix(true, false);
    const inv = mesh.matrixWorld.clone().invert(), p = at.clone().applyMatrix4(inv), d = dir.clone().transformDirection(inv);
    const a = g.attributes.position, o = g.userData.orig, depth = .045 * k, v = V();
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
    if(it.p.noBreak || it.tool || it.gone || it.p.mass < .25) return;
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
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(wpos.x, wpos.y, wpos.z).setRotation({ x: bodyQ.x, y: bodyQ.y, z: bodyQ.z, w: bodyQ.w }).setAngularDamping(.6).setLinearDamping(.15));
      const out = wpos.clone().sub(mid).setY(0); if(out.lengthSq() > 1e-6) out.normalize();
      const kick = 1 + 2 / (1 + mass);
      body.setLinvel({ x: lv.x + out.x * kick + (dir ? dir.x * 1.5 : 0), y: lv.y + Math.random() * kick, z: lv.z + out.z * kick + (dir ? dir.z * 1.5 : 0) }, true);
      body.setAngvel({ x: (Math.random() - .5) * 6, y: (Math.random() - .5) * 6, z: (Math.random() - .5) * 6 }, true);
      // (pieces bump into everything but each other: lumps of the same thing start out overlapping, and a pile of them is slow)
      const cdesc = R.ColliderDesc.cuboid(Math.max(.006, size.x / 2 * .7), Math.max(.006, size.y / 2 * .7), Math.max(.006, size.z / 2 * .7)).setMass(mass).setFriction(.8).setRestitution(.1).setCollisionGroups(PIECE_GROUPS)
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
      if(!it || it.gone || it.p.mass > LIFT || (held && held.it === it) || (it.tool && held && held.tool === it.tool)) continue;
      const t = it.body.translation(); let rx = t.x - player.x, rz = t.z - player.z; const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
      if(rx * wx + rz * wz < -.2) continue; // (it's behind you)
      let dx = wx * .6 + rx * .4, dz = wz * .6 + rz * .4; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      const want = sp * 1.15 * Math.min(1, 15 / it.p.mass), v = it.body.linvel(), along = v.x * dx + v.z * dz;
      if(!it.tool) detach(it);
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
    updateTool(dt); updateFx(dt);
    if(!live) return;
    for(const ly of Object.values(lying)){ const g = model(ly.tool); if(g.parent !== office.root) continue; const t = ly.body.translation(), q = ly.body.rotation(), v = ly.body.linvel(); g.position.set(t.x, t.y, t.z); g.quaternion.set(q.x, q.y, q.z, q.w); fastCheck(ly.body, ly, Math.hypot(v.x, v.y, v.z)); } // (the tools lying about)
    updateGrenades(dt);
    moveHeld(dt);
    pushAround();
    acc += Math.min(dt, .1);
    let steps = 0;
    while(acc >= world.timestep && steps < 4){
      world.step(events); acc -= world.timestep; steps++;
      events.drainContactForceEvents(e => {
        const a = byHandle.get(e.collider1()), b = byHandle.get(e.collider2()), f = e.totalForceMagnitude();
        if((a && held && held.it === a) || (b && held && held.it === b)) return; // (pushing things about with what you're holding: no bangs)
        for(const it of [a, b]){ if(!it || it.tool || it.gone) continue; if(!it.out) detach(it); bang(it, f); }
      });
    }
    // anything that's woken up (knocked, landed on) comes out of the merged furniture
    for(const it of items) if(!it.out && it.body && !it.body.isSleeping()) detach(it);
    follow(); sweepFast(); updateBits(dt); drawBooks(); flushRanges();
  }

  // a click (or tap) at something you're not holding: pick it up, or if it's too heavy, shove it
  function act(ray){
    if(held) return false;
    if(live){ const h = world.castRay(new R.Ray(ray.origin, ray.direction), REACH, true, undefined, undefined, undefined, playerBody); const ly = h && byHandle.get(h.collider.handle); if(ly && ly.tool) return pickUpTool(ly); } // (a tool on the floor)
    const h = pickThing(ray); if(!h || h.it.tool) return false;
    if(h.it.p.mass > LIFT){ pushTap(h.it, h.at, ray.direction); return true; }
    if(handsFull()){ say('Your hands are full.', 1800); return true; }
    grab(h.it); return true;
  }

  return {
    update, start,
    holding: () => !!held, holdingTool: () => !!(held && held.tool), holdingBat: () => !!(held && held.tool),
    _wakeAll(){ for(const it of items) if(!it.stuck && it.body){ detach(it); it.body.wakeUp(); } }, // (for testing: everything at once)
    _items: () => items,
    _world: () => world,
    // how far along this ray the nearest thing you could pick up (or shove) is: null if there's none in reach
    aim(ray){ if(held) return null; const h = pickThing(ray); return h ? h.d : null; },
    // a click (or tap): swing the bat, throw what you're holding, or pick up (or shove) what's in front of you
    click(ray){
      if(held && held.tool){ useTool(ray); return true; }
      if(held){ throwHeld(ray.direction.clone()); return true; }
      return act(ray);
    },
    // right click, G: throw what you're holding (the bat too); with nothing in your hands, the same as a click on a thing
    throwHeld(dir){ if(held) return throwHeld(dir); return false; },
    act, putDown, takeBat, takeTool, shove, speedScale,
    // what you're looking at that you could pick up (or shove), as a prompt: null if nothing
    prompt(ray){
      if(held) return null;
      const h = pickThing(ray); if(!h) return null;
      const it = h.it, verb = touch ? 'Tap' : 'Click';
      if(it.tool) return `${verb} ${TOOLS[it.tool].the} to pick it up`;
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
