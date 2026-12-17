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
    const it = { p, body: null, out: !!loose, loose: !!loose, seats: [], home, hp: hpOf(p) }; it.hpMax = it.hp;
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
  // how much a thing can take before it breaks (it dents and buckles well before that). Glass and mugs: not much
  const FRAGILE = /^(mug|glass)/;
  const hpOf = p => FRAGILE.test(p.m) ? 6 : 55 * Math.pow(p.mass, .75);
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
      indexBooks(); setupWall(); setupFixtures(); setupCarpet();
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
  const scoots = it => slides(it) || it.p.m === 'vending'; // (walk into these and they go along: the vending machine too, slowly, but it can still tip)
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
      if(!it.out || it.gone || it.wielded) continue;
      const asleep = it.body.isSleeping();
      if(!asleep || it.dirty){ syncOne(it); it.dirty = !asleep; }
      if(asleep && !it.wasAwake) continue;
      it.wasAwake = !asleep;
      const t = it.body.translation(), up = upright(it), isHeld = held && held.it === it, yaw = yawOf(it);
      const lin = it.body.linvel(), still = asleep || Math.hypot(lin.x, lin.y, lin.z) < .3;
      // a crash: its speed changed suddenly (hit a wall, the floor, something else), not by you: that hurts it
      if(it.pv && !isHeld && performance.now() - (it.kicked || 0) > 120 && performance.now() - (it.wokeAt || 0) > 800){
        const dv = Math.hypot(lin.x - it.pv.x, lin.y - it.pv.y, lin.z - it.pv.z);
        if(dv > 3){ hurt(it, (dv - 3) * 2.8 * Math.sqrt(it.p.mass), null); hitFixtures(centre(it), it.r, (dv - 3) * .4 * Math.min(2, it.p.mass / 3)); const vd = V(it.pv.x, it.pv.y, it.pv.z); if(vd.lengthSq() > .01){ vd.normalize(); deform(it, centre(it).addScaledVector(vd, it.r * .7), vd, (dv - 3) * .25); } }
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
  addEventListener('pointerup', () => { if(!touch) release(); }); addEventListener('blur', () => release()); // (let go of the button: the lighter, extinguisher or blower stops)
  document.addEventListener('pointerlockchange', () => refreshUI()); // (the gun's hint changes with it)
  function refreshUI(){
    ui.hidden = !held; btn.hidden = !(held && touch);
    if(!held) return;
    if(held.tool){
      const t = TOOLS[held.tool], use = t.kind === 'ignite' ? 'hold to light' : t.kind === 'spray' ? 'hold to spray' : t.kind === 'blow' ? 'hold to blow' : SHOOT.has(t.kind) ? (!touch && ctx.locked && !ctx.locked() ? 'aim (then click to fire)' : t.auto || t.kind === 'beam' || t.kind === 'flame' ? 'fire (hold it down)' : 'fire') : t.kind === 'throw' ? 'throw it' : 'swing';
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
    if(/^computer_keyboard/.test(it.p.m) && !it.fire){ wieldKeyboard(it); return true; }
    detach(it);
    const b = it.body; b.setBodyType(R.RigidBodyType.KinematicPositionBased, true);
    held = { it, q: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -player.heading).multiply(rotQ(it).clone()), dist: .55 + Math.min(.6, it.r), pos: V().copy(b.translation()), prev: V().copy(b.translation()), vel: V() };
    noise(.06, 900, 500, .12, 2);
    refreshUI(); return true;
  }
  function letGo(){ const h = held; held = null; refreshUI(); if(!h || h.tool) return h; h.it.body.setBodyType(R.RigidBodyType.Dynamic, true); h.it.dirty = true; h.it.kicked = performance.now(); return h; }
  function putDown(){
    if(!held) return false;
    const arm = office.armoury;
    if(held.tool && RACK.includes(held.tool) && arm && player.x > arm.x0 && player.x < arm.x1 && player.z > arm.z0 && player.z < arm.z1){ fx.remove(model(held.tool)); held = null; refreshUI(); release(); say('Back on the wall.', 1200); return true; } // (in the armoury: Q hangs it back up)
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
    const j = PUSH * (m > 150 ? 1.35 : 1.6) * Math.sqrt(m) * e * e, // (a bit easier for everything; the vending machine's still the hardest)
      h = V(dir.x, 0, dir.z).normalize(), up = it.p.flip ? .8 : slides(it) ? 0 : .05;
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
      const o = byHandle.get(c.handle); if(!o || !o.p.foot || o.stuck || !scoots(o)) return true;
      const t = o.body.translation(), d = Math.hypot(t.x - player.x, t.z - player.z); if(d < best){ best = d; it = o; } return true;
    }, undefined, undefined, undefined, playerBody);
    if(!it || (held && held.it === it)) return false;
    detach(it);
    const m = it.p.mass, sp = it.p.m === 'vending' ? .6 : 2.1 * Math.min(1, 26 / m), lv = it.body.linvel();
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
    sledgehammer: { name: 'Sledgehammer', the: 'the sledgehammer', kind: 'swing', len: .92, mass: 6, speed: 11, eff: 6, swing: .46, harm: 3.4, wall: 3 },
    keyboard: { name: 'Keyboard', the: 'the keyboard', kind: 'swing', len: .45, mass: 1, speed: 14, eff: 1, swing: .26, harm: .8, uses: 4 },
    lighter: { name: 'Lighter', the: 'the lighter', kind: 'ignite', len: .07, mass: .05 },
    extinguisher: { name: 'Fire extinguisher', the: 'the fire extinguisher', kind: 'spray', len: .55, mass: 6 },
    blower: { name: 'Leaf blower', the: 'the leaf blower', kind: 'blow', len: .85, mass: 4 },
    // the armoury's (office.js: armoury; on its walls, take one and bring it back into the office). Made up, all of them
    pistol: { name: 'Pistol', the: 'the pistol', kind: 'gun', len: .24, mass: 1, reload: .2, shot: 1, spread: .004, push: 5, harm: 38, kick: .035, snd: 'pistol' },
    goldgun: { name: 'Golden pistol', the: 'the golden pistol', kind: 'gun', len: .26, mass: 1.4, reload: .32, shot: 1, spread: .002, push: 8, harm: 70, kick: .06, snd: 'pistol' },
    revolver: { name: 'Big revolver', the: 'the big revolver', kind: 'gun', len: .34, mass: 1.8, reload: .45, shot: 1, spread: .002, push: 11, harm: 95, kick: .09, snd: 'pistol' },
    smg: { name: 'Little machine gun', the: 'the little machine gun', kind: 'gun', auto: true, len: .46, mass: 2.6, reload: .06, shot: 1, spread: .045, push: 3, harm: 11, kick: .008, snd: 'mg' },
    shotgun: { name: 'Pump shotgun', the: 'the shotgun', kind: 'gun', len: .86, mass: 3.6, reload: .7, shot: 9, spread: .09, push: 7, harm: 30, kick: .09, blast: 1.2, snd: 'shotgun' },
    sniper: { name: 'Long rifle', the: 'the long rifle', kind: 'gun', len: 1.08, mass: 6, reload: 1.1, shot: 1, spread: 0, push: 16, harm: 230, kick: .11, snd: 'shotgun' },
    disint: { name: 'Disintegrator', the: 'the disintegrator', kind: 'beam', len: .6, mass: 4, dps: 430, color: '#c06cff' },
    zapper: { name: 'Zapper', the: 'the zapper', kind: 'bolt', len: .32, mass: 1, reload: .09, speed: 36, harm: 40, color: '#7dff4f' },
    mg: { name: 'Machine gun', the: 'the machine gun', kind: 'gun', auto: true, len: .72, mass: 5, reload: .075, shot: 1, spread: .03, push: 5, harm: 16, kick: .012, snd: 'mg' },
    minigun: { name: 'Minigun', the: 'the minigun', kind: 'gun', auto: true, spin: true, len: .8, mass: 14, reload: .038, shot: 1, spread: .055, push: 5, harm: 12, kick: .006, snd: 'mg' },
    rocket: { name: 'Rocket launcher', the: 'the rocket launcher', kind: 'rocket', len: 1.05, mass: 7, reload: 1.4, speed: 22, power: 1.15, rockets: 1 },
    triple: { name: 'Triple rocket launcher', the: 'the triple rocket launcher', kind: 'rocket', len: .95, mass: 9, reload: 2, speed: 19, power: .62, rockets: 3 },
    laser: { name: 'Alien laser', the: 'the alien laser', kind: 'beam', len: .55, mass: 3, dps: 260, color: '#5cff8a' },
    raygun: { name: 'Ray gun', the: 'the ray gun', kind: 'bolt', len: .36, mass: 1.2, reload: .17, speed: 32, harm: 70, color: '#ff4fd8' },
    flamer: { name: 'Flamethrower', the: 'the flamethrower', kind: 'flame', len: .85, mass: 9, range: 5 },
    tiny: { name: 'The Pipsqueak', the: 'the Pipsqueak', kind: 'blaster', len: .11, mass: .2, reload: 2.2, power: 1.45, speed: 26 },
  };
  const tool = () => held && held.tool ? TOOLS[held.tool] : null;
  const SHOOT = new Set(['gun', 'rocket', 'beam', 'bolt', 'flame', 'blaster']); // (the guns: shooter-style, the dot in the middle of the screen)
  const RACK = ['pistol', 'revolver', 'mg', 'smg', 'minigun', 'shotgun', 'sniper', 'flamer', 'laser', 'disint', 'raygun', 'zapper', 'rocket', 'triple', 'goldgun', 'tiny']; // (the armoury's slots, in order: office.js)
  const toolG = {};  // their models (one of each), along +y from the handle, made the first time
  const std = (color, rough = .6, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const glowMat = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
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
    }else if(kind === 'sledgehammer'){
      lathe([[0, 0], [.019, 0], [.016, .03], [.015, .78], [0, .78]], std('#c49a5c', .6));
      add(new THREE.BoxGeometry(.2, .1, .1), std('#3b3f45', .45, .3), 0, .83, 0); add(new THREE.BoxGeometry(.21, .02, .102), std('#6c7178', .4, .3), 0, .79, 0);
    }else if(kind === 'lighter'){
      add(new THREE.BoxGeometry(.024, .055, .012), std('#d8352b', .4), 0, .0275, 0); add(new THREE.BoxGeometry(.024, .014, .012), std('#c9ccd0', .3, .4), 0, .062, 0);
    }else if(kind === 'extinguisher'){
      lathe([[0, 0], [.07, 0], [.075, .02], [.075, .4], [.06, .45], [.025, .47], [0, .47]], std('#c4161c', .35));
      add(new THREE.CylinderGeometry(.012, .012, .06, 8), std('#2a2a2a', .5), 0, .5, 0); add(new THREE.BoxGeometry(.04, .01, .1), std('#2a2a2a', .5), 0, .53, -.03);
      const hose = add(new THREE.CylinderGeometry(.01, .014, .1, 8), std('#1a1a1a', .6), 0, .58, 0);
      add(new THREE.BoxGeometry(.11, .07, .004), std('#f4f2ea', .7), 0, .25, .076);
    }else if(kind === 'blower'){
      add(new THREE.BoxGeometry(.16, .2, .18), std('#e07a1f', .5), 0, .1, 0); add(new THREE.BoxGeometry(.03, .1, .03), std('#222', .6), 0, .24, -.06);
      lathe([[0, .18], [.04, .18], [.035, .5], [.04, .85], [0, .85]], std('#e07a1f', .5), 12);
    }else if(kind === 'grenade'){
      lathe([[0, 0], [.022, .004], [.032, .025], [.034, .045], [.031, .068], [.02, .084], [0, .088]], std('#55652b', .8));
      for(const y of [.02, .045, .068]) add(new THREE.TorusGeometry(.0325, .0025, 4, 16), std('#3f4b1f', .8), 0, y, 0).rotation.x = Math.PI / 2;
      add(new THREE.CylinderGeometry(.011, .012, .018, 10), std('#8a8d90', .4, .6), 0, .095, 0);
      const lever = add(new THREE.BoxGeometry(.008, .07, .004), std('#8a8d90', .4, .6), .018, .07, 0); lever.rotation.z = -.25;
      add(new THREE.TorusGeometry(.011, .0018, 6, 14), std('#c9ccd0', .3, .8), -.018, .1, 0);
    }else if(kind === 'revolver'){
      const m = std('#c9ced4', .25, .5), dk = std('#2a1a12', .6);
      add(new THREE.CylinderGeometry(.011, .011, .2, 10), m, 0, .22, .022); add(new THREE.BoxGeometry(.026, .1, .05), m, 0, .1, .012);
      add(new THREE.CylinderGeometry(.026, .026, .055, 12), m, 0, .12, .01); add(new THREE.BoxGeometry(.008, .2, .012), m, 0, .22, .036);
      const gr = add(new THREE.BoxGeometry(.026, .05, .11), dk, 0, .035, -.045); gr.rotation.x = .35;
    }else if(kind === 'shotgun'){
      const wd = std('#7a4a26', .6), mt = std('#5a5f66', .35, .4);
      add(new THREE.CylinderGeometry(.014, .014, .62, 10), mt, 0, .55, .015); add(new THREE.CylinderGeometry(.013, .013, .5, 10), mt, 0, .5, -.015);
      add(new THREE.BoxGeometry(.04, .14, .05), wd, 0, .5, -.012); add(new THREE.BoxGeometry(.04, .18, .06), mt, 0, .2, 0); add(new THREE.BoxGeometry(.04, .2, .07), wd, 0, .03, -.02);
    }else if(kind === 'sniper'){
      const gr = std('#4a5a3c', .6, .1), bk = std('#1d1f22', .45, .3);
      add(new THREE.CylinderGeometry(.009, .011, .55, 10), bk, 0, .8, .01); add(new THREE.BoxGeometry(.04, .32, .07), gr, 0, .4, 0); add(new THREE.BoxGeometry(.035, .22, .08), gr, 0, .1, -.015);
      add(new THREE.CylinderGeometry(.018, .018, .2, 12), bk, 0, .43, .065); add(new THREE.CylinderGeometry(.022, .018, .03, 12), bk, 0, .54, .065);
      add(new THREE.BoxGeometry(.03, .045, .08), bk, 0, .3, -.06).rotation.x = .3;
    }else if(kind === 'pistol' || kind === 'goldgun'){
      const m = kind === 'goldgun' ? std('#e3b43c', .3, .45) : std('#34373c', .4, .3), dk = std('#17181b', .6);
      add(new THREE.BoxGeometry(.03, .2, .042), m, 0, .13, .012); add(new THREE.CylinderGeometry(.008, .008, .03, 8), dk, 0, .24, .006);
      const gr = add(new THREE.BoxGeometry(.028, .05, .1), kind === 'goldgun' ? std('#f3efe6', .5) : dk, 0, .035, -.04); gr.rotation.x = .25;
      add(new THREE.TorusGeometry(.016, .003, 6, 12, Math.PI), dk, 0, .085, -.02).rotation.set(0, Math.PI / 2, Math.PI);
    }else if(kind === 'smg'){
      const bk = std('#20262c', .45, .25), tl = std('#22c3c9', .4);
      add(new THREE.BoxGeometry(.045, .26, .075), bk, 0, .2, 0); add(new THREE.CylinderGeometry(.011, .011, .14, 10), bk, 0, .39, .01); add(new THREE.BoxGeometry(.03, .04, .13), tl, 0, .2, -.09); add(new THREE.BoxGeometry(.046, .05, .076), tl, 0, .3, 0); add(new THREE.BoxGeometry(.03, .045, .08), bk, 0, .1, -.06).rotation.x = .3;
    }else if(kind === 'mg'){
      const bk = std('#2a2d32', .45, .25), or = std('#ff7a1a', .45);
      add(new THREE.BoxGeometry(.05, .4, .085), bk, 0, .3, 0); add(new THREE.CylinderGeometry(.012, .012, .26, 10), bk, 0, .62, .012);
      add(new THREE.CylinderGeometry(.026, .026, .16, 12), std('#3a3e44', .5, .3), 0, .56, .012);
      add(new THREE.BoxGeometry(.045, .17, .07), bk, 0, .05, -.01); add(new THREE.BoxGeometry(.032, .05, .14), or, 0, .3, -.1);
      add(new THREE.BoxGeometry(.052, .06, .088), or, 0, .45, 0); add(new THREE.BoxGeometry(.03, .045, .08), bk, 0, .17, -.07).rotation.x = .3;
    }else if(kind === 'minigun'){
      const ch = std('#b8bec6', .3, .45), rd = std('#c4161c', .45);
      add(new THREE.CylinderGeometry(.065, .065, .26, 16), rd, 0, .17, 0);
      const bar = new THREE.Group(); bar.name = 'barrels'; bar.position.y = .3; g.add(bar);
      for(let i = 0; i < 6; i++){ const a = i / 6 * Math.PI * 2, b = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .5, 8), ch); b.position.set(Math.cos(a) * .03, .25, Math.sin(a) * .03); bar.add(b); }
      for(const y of [.06, .44]){ const r = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .02, 16), ch); r.position.y = y; bar.add(r); }
      add(new THREE.BoxGeometry(.03, .14, .03), std('#222', .6), 0, .2, .09); add(new THREE.BoxGeometry(.03, .03, .07), std('#222', .6), 0, .1, -.08);
    }else if(kind === 'rocket' || kind === 'triple'){
      const main = kind === 'rocket' ? std('#f2f0ea', .45) : std('#6b3fd0', .4, .2), band = kind === 'rocket' ? std('#ff5a1f', .45) : std('#3dffd0', .4);
      const tubes = kind === 'rocket' ? [[0, 0, .055]] : [[-.035, -.02, .038], [.035, -.02, .038], [0, .035, .038]];
      for(const [x, z, r] of tubes){ add(new THREE.CylinderGeometry(r, r, .95, 16, 1, true), main, x, .5, z); add(new THREE.CylinderGeometry(r * 1.25, r, .08, 16, 1, true), main, x, .99, z); add(new THREE.CylinderGeometry(r * 1.02, r * 1.02, .05, 16), band, x, .2, z); add(new THREE.CylinderGeometry(r * 1.02, r * 1.02, .04, 16), band, x, .8, z); add(new THREE.CircleGeometry(r * .9, 16), std('#111', .8), x, .96, z).rotation.x = -Math.PI / 2; }
      add(new THREE.BoxGeometry(.03, .05, .12), std('#222', .6), 0, .42, -.1).rotation.x = .3; add(new THREE.BoxGeometry(.04, .1, .06), std('#333', .5), .07, .6, .02);
    }else if(kind === 'laser' || kind === 'disint'){
      const ch = kind === 'disint' ? std('#d8b35a', .3, .45) : std('#cdd4dc', .25, .5), gl = glowMat(TOOLS[kind].color);
      lathe([[0, 0], [.02, 0], [.025, .1], [.05, .16], [.06, .26], [.045, .36], [.022, .42], [.018, .55], [0, .55]], ch, 16);
      for(const y of [.2, .26, .32]) add(new THREE.TorusGeometry(.058, .008, 6, 20), gl, 0, y, 0).rotation.x = Math.PI / 2;
      add(new THREE.SphereGeometry(.02, 12, 8), gl, 0, .55, 0); add(new THREE.BoxGeometry(.025, .04, .1), std('#2b2f36', .5), 0, .08, -.06).rotation.x = .3;
      for(let i = 0; i < 3; i++){ const f = add(new THREE.BoxGeometry(.004, .12, .05), ch, 0, .3, 0); f.rotation.y = i / 3 * Math.PI * 2; f.translateZ(.07); }
    }else if(kind === 'raygun' || kind === 'zapper'){
      const rd = kind === 'zapper' ? std('#2f8f5a', .35, .2) : std('#e0315f', .35, .2), ch = std('#d9dde2', .25, .5), gl = glowMat(TOOLS[kind].color);
      lathe([[0, .06], [.04, .06], [.045, .12], [.03, .2], [.02, .3], [.028, .33], [0, .34]], ch, 16);
      for(const y of [.14, .2, .26]) add(new THREE.CylinderGeometry(.034 - (y - .14) * .08, .034 - (y - .14) * .08, .012, 14), rd, 0, y, 0);
      add(new THREE.SphereGeometry(.014, 10, 8), gl, 0, .345, 0); add(new THREE.BoxGeometry(.024, .03, .09), rd, 0, .04, -.05).rotation.x = .35;
      for(let i = 0; i < 3; i++){ const f = add(new THREE.BoxGeometry(.003, .07, .04), rd, 0, .11, 0); f.rotation.y = i / 3 * Math.PI * 2 + .5; f.translateZ(.05); }
    }else if(kind === 'flamer'){
      const bk = std('#3b3f45', .45, .3), rd = std('#c4161c', .4);
      add(new THREE.CylinderGeometry(.055, .055, .3, 14), rd, 0, .22, -.09); add(new THREE.SphereGeometry(.055, 12, 8), rd, 0, .37, -.09); add(new THREE.SphereGeometry(.055, 12, 8), rd, 0, .07, -.09);
      add(new THREE.CylinderGeometry(.018, .022, .62, 10), bk, 0, .5, .01); add(new THREE.CylinderGeometry(.03, .022, .06, 12), bk, 0, .83, .01);
      add(new THREE.BoxGeometry(.03, .05, .1), std('#222', .6), 0, .12, .04).rotation.x = -.3; add(new THREE.BoxGeometry(.025, .03, .08), std('#222', .6), 0, .4, .06);
    }else if(kind === 'tiny'){
      const ch = std('#e4e8ee', .2, .55), gl = glowMat('#7fe9ff');
      add(new THREE.BoxGeometry(.018, .07, .026), ch, 0, .055, .004); add(new THREE.CylinderGeometry(.008, .006, .02, 10), ch, 0, .1, .006);
      add(new THREE.TorusGeometry(.009, .002, 6, 14), gl, 0, .108, .006).rotation.x = Math.PI / 2; add(new THREE.BoxGeometry(.016, .03, .03), ch, 0, .015, -.012).rotation.x = .3;
      add(new THREE.BoxGeometry(.019, .04, .004), gl, 0, .06, .018);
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
    if(SHOOT.has(t.kind) && t.kind !== 'gun' || t.auto){ say({ rocket: 'Click to fire. Not too close.', beam: 'Hold the button down to fire. It cuts through anything.', bolt: 'Click to fire.', flame: 'Hold the button down. Stand back.', blaster: 'Click to fire. Brace yourself.' }[t.kind] || 'Hold the button down to fire.', 2600); return true; }
    say(t.kind === 'ignite' ? (touch ? 'Tap and hold near something to set light to it.' : 'Hold the button down, near something, to set light to it.') : t.kind === 'spray' ? 'Hold the button down to spray. Aim at the fire.' : t.kind === 'blow' ? 'Hold the button down to blow.' : t.kind === 'gun' ? (touch ? 'Tap to fire: it shoots straight ahead.' : 'Click to fire: it shoots where the dot is. It takes a moment to reload.') : t.kind === 'throw' ? (touch ? 'Tap to throw it. Then run.' : 'Click to throw it. Then run.') : (touch ? 'Tap to swing.' : 'Click to swing. Right click (or G) to throw it.'), 2600);
    return true;
  }
  const takeBat = () => takeTool('bat');
  function park(ly){ ly.parked = true; ly.body.setBodyType(R.RigidBodyType.KinematicPositionBased, true); ly.body.setTranslation({ x: 0, y: -20, z: 0 }, true); const g = model(ly.tool); if(g.parent === office.root) office.root.remove(g); }
  function dropTool(vel){ // put down, or thrown: a body of its own (one of each)
    const kind = held.tool, g = model(kind);
    if(kind === 'keyboard') return dropKeyboard(vel);
    held = null; refreshUI(); swing = null; swingQueued = false; release();
    const at = camera.localToWorld(V(.18, -.25, -.5));
    fx.remove(g);
    if(!live) return;
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), camera.getWorldDirection(V()).add(V(0, .3, 0)).normalize());
    placeTool(kind, at, q, vel);
  }
  function placeTool(kind, at, q, vel){
    const t = TOOLS[kind], g = model(kind);
    if(held && held.tool === kind) return; // (you've already got it)
    let ly = lying[kind];
    if(!ly){
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setAngularDamping(.3));
      const r = kind === 'blunderbuss' ? .04 : .03;
      const c = world.createCollider(R.ColliderDesc.capsule(t.len / 2 - r, r).setTranslation(0, t.len / 2, 0).setMass(t.mass).setFriction(.5).setRestitution(.3), body);
      ly = lying[kind] = { tool: kind, body, out: true, seats: [], r: t.len / 2, p: { m: kind, name: t.the, mass: t.mass, box: new THREE.Box3(V(-r, 0, -r), V(r, t.len, r)), holder: g, ranges: [] } };
      byHandle.set(c.handle, ly);
    }else{ ly.body.setBodyType(R.RigidBodyType.Dynamic, true); ly.body.setTranslation({ x: at.x, y: at.y, z: at.z }, true); }
    ly.parked = false; ly.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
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
  // a keyboard: pick one up and it's a weapon (held by one end). It lasts a few hits, shedding keys, then falls apart
  function wieldKeyboard(it){
    detach(it); it.wielded = true; it.uses ??= TOOLS.keyboard.uses;
    it.body.setBodyType(R.RigidBodyType.KinematicPositionBased, true); it.body.setTranslation({ x: 0, y: -20, z: 0 }, true);
    const b = it.p.box, hd = it.p.holder, pivot = new THREE.Group();
    hd.position.set((b.min.y + b.max.y) / 2, -b.min.x, -(b.min.z + b.max.z) / 2); hd.rotation.set(0, 0, Math.PI / 2); hd.quaternion.setFromEuler(hd.rotation);
    pivot.add(hd); toolG.keyboard = pivot; TOOLS.keyboard.len = b.max.x - b.min.x;
    held = { tool: 'keyboard', it }; fx.add(pivot); refreshUI(); noise(.06, 900, 500, .12, 2);
  }
  function dropKeyboard(vel){
    const it = held.it, pivot = toolG.keyboard, hd = it.p.holder;
    held = null; refreshUI(); swing = null; swingQueued = false; release();
    pivot.updateMatrixWorld(true); const pos = hd.getWorldPosition(V()), q = hd.getWorldQuaternion(new THREE.Quaternion());
    fx.remove(pivot); delete toolG.keyboard; office.root.add(hd); hd.position.copy(pos); hd.quaternion.copy(q);
    it.wielded = false;
    it.body.setBodyType(R.RigidBodyType.Dynamic, true); it.body.setTranslation({ x: pos.x, y: pos.y, z: pos.z }, true); it.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    it.body.setLinvel({ x: vel.x, y: vel.y, z: vel.z }, true); it.kicked = performance.now(); it.dirty = true;
    return it;
  }
  function wearKeyboard(){
    if(!held || held.tool !== 'keyboard') return;
    const it = held.it; it.uses--; keyCaps(it, 4, _tip.clone()); bill(8);
    if(it.uses > 0) return;
    dropKeyboard(V(0, 1, 0)); it.hp = 0; it.breaking = true; shatter(it, null); say('The keyboard\'s had it.', 1600);
  }
  function useTool(ray){
    const t = tool(); if(!t) return;
    if(t.kind === 'swing') startSwing();
    else if(SHOOT.has(t.kind)){ // (shooter-style only: it fires straight down the middle of the screen. With the mouse free, a click just takes you into it)
      if(!touch && ctx.locked && !ctx.locked()){ if(ctx.lockMouse) ctx.lockMouse(); return; }
      start(true).catch(() => {});
      if(t.auto || t.kind === 'beam' || t.kind === 'flame'){ pressing = true; if(touch) pressT = .9; if(!t.spin) autoT = 0; return; }
      const r = new THREE.Ray(camera.getWorldPosition(V()), camera.getWorldDirection(V()));
      if(t.kind === 'gun') fire(r); else shoot(t, r);
    }
    else if(t.kind === 'throw') throwGrenade(ray.direction.clone());
    else { pressing = true; if(touch) pressT = .9; if(t.kind === 'ignite') noise(.05, 3000, 1500, .1, 3); } // (hold the button down: the lighter, the extinguisher, the blower)
  }
  // its pose in your hands, in the camera's frame: th sweeps right (+) to left (-), el lifts it
  const _d = V(), _h = V();
  const _basis = new THREE.Matrix4();
  function toolPose(th, el, hand){
    const g = model(held.tool);
    _d.set(Math.sin(th) * Math.cos(el), Math.sin(el), -Math.cos(th) * Math.cos(el)).normalize();
    g.position.copy(camera.localToWorld(_h.copy(hand)));
    const dw = _d.clone().applyQuaternion(camera.quaternion);
    // (the barrel along dw, and its top towards the top of the screen: so it stays upright as you turn, and doesn't roll)
    const up = V(0, 1, 0).applyQuaternion(camera.quaternion), zw = up.addScaledVector(dw, -up.dot(dw));
    if(zw.lengthSq() < 1e-6) zw.set(0, 0, 1).applyQuaternion(camera.quaternion).addScaledVector(dw, -V(0, 0, 1).applyQuaternion(camera.quaternion).dot(dw));
    zw.normalize(); const xw = V().crossVectors(dw, zw);
    g.quaternion.setFromRotationMatrix(_basis.makeBasis(xw, dw, zw));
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
    if(SHOOT.has(t.kind)){ // held at the hip, pointing where you're looking; it kicks when it fires
      reloadT = Math.max(0, reloadT - dt); kick = Math.max(0, kick - dt * 4);
      const k = kick * kick, rl = reloadT > 0 && t.reload > .5 ? Math.sin(Math.min(1, (t.reload - reloadT) / t.reload) * Math.PI) : 0; // (tipped down while it reloads)
      const small = t.len < .4, sh = pressing && (t.auto || t.kind === 'beam' || t.kind === 'flame') ? (Math.random() - .5) * .008 : 0;
      toolPose(-.12 + sh, .03 + k * (small ? 1.1 : .6) - rl * .5, small ? V(.15 + sh, -.19 + k * .05, -.3 + k * .08) : V(.2 + sh, -.25 + k * .05 - rl * .05, -.28 + k * .12)); // (low on the right, pointing straight ahead, like a shooter's)
      if(t.spin){ const b = model(held.tool).getObjectByName('barrels'); if(b) b.rotation.y += spin * dt * 40; }
      return;
    }
    if(t.kind === 'throw'){ toolPose(.15, 1.35 + Math.sin(now / 500) * .03, V(.22, -.24, -.36)); return; }
    if(t.kind === 'ignite'){ toolPose(-.1, 1.4 + Math.sin(now / 500) * .02, V(.13, -.15, -.32)); return; } // (held up, in view, so you can see it light)
    if(t.kind === 'spray' || t.kind === 'blow'){ const sh = pressing ? Math.sin(now / 25) * .006 : 0; toolPose(-.1, .05 + sh, V(.2 + sh, -.3, -.3)); return; } // (held out in front, pointing where you look; it shakes while it's going)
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
    world.intersectionsWithShape(mid, { x: q.x, y: q.y, z: q.z, w: q.w }, new R.Capsule(t.len * .22, .06), c => { found.push(byHandle.get(c.handle) || panelBy.get(c.handle) || null); return true; }, undefined, undefined, undefined, playerBody);
    if(found.length && held.tool === 'keyboard' && !swing.used){ swing.used = true; setTimeout(wearKeyboard, 0); } // (a keyboard only lasts so long)
    if(!swing.fx){ // (the cooler, the fuse box: close enough to the swing and it's hit, wall or no wall)
      const f = fixtures.find(f => !f.broken && (f.at.distanceTo(_tip) < f.r + .14 || f.at.distanceTo(mid) < f.r + .1));
      if(f){ swing.fx = true; noise(.12, 700, 250, .35, 2); blip(200, 90, .1, .12); hitFixtures(f.at, .05, t.harm * .7); }
    }
    const from = V(player.x, 0, player.z), eyeTo = _tip.clone().sub(camera.getWorldPosition(V())).normalize();
    for(const it of found){
      if(it && it.panel){ // the plasterboard wall: the sledgehammer goes through it; anything else just knocks lumps out of it
        if(!swing.hit.has(it)){ swing.hit.add(it); noise(.15, 400, 150, .4, 1.5); blip(t.wall ? 90 : 150, 60, .15, .15); hitPanel(it, t.wall || (t.chop ? .6 : .2), dir); if(t.wall) shake(.05, .2); }
        continue;
      }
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
      deform(it, _tip, dir, j / (10 + it.p.mass) * (t.chop ? 1.5 : 1));
      hurt(it, j * t.harm, dir);
    }
    // the cups and things on the desks and shelves (hallgame.js knocks them over itself), and the books
    const gm = game(); if(gm && gm.knockNear){ gm.knockNear(_tip, .2, vel.clone().multiplyScalar(.5), from); gm.knockNear(mid, .16, vel.clone().multiplyScalar(.5), from); }
    knockBooks(_tip, .16, vel); knockBooks(mid, .12, vel);
  }

  /* ---------- the blunderbuss: a spray of shot from where you're looking. Holes in the walls, things blown about ---------- */
  let holes = null, holeN = 0;
  const HOLES = touch ? 60 : 160;
  function hole(at, n, free){
    if(!holes){ holes = new THREE.InstancedMesh(new THREE.CircleGeometry(.013, 7), new THREE.MeshBasicMaterial({ color: '#141210', transparent: true, opacity: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), HOLES); holes.count = 0; holes.frustumCulled = false; fx.add(holes); }
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n);
    holes.setMatrixAt(holeN % HOLES, new THREE.Matrix4().compose(at.clone().addScaledVector(n, .003), q, V(1, 1, 1).multiplyScalar(.7 + Math.random() * .6)));
    holeN++; holes.count = Math.min(HOLES, holeN); holes.instanceMatrix.needsUpdate = true; if(!free) bill(15);
  }
  let tracer = null, tracerT = 0;
  function tracers(pairs){
    if(tracer && pairs.length < 16) tracer.geometry.setDrawRange(0, pairs.length * 2); else if(tracer) tracer.geometry.setDrawRange(0, Infinity);
    if(!tracer){ tracer = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(TOOLS.blunderbuss.shot * 6), 3)), new THREE.LineBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: .7, toneMapped: false })); tracer.frustumCulled = false; fx.add(tracer); }
    const a = tracer.geometry.attributes.position; pairs.forEach(([p, q], i) => { a.setXYZ(i * 2, p.x, p.y, p.z); a.setXYZ(i * 2 + 1, q.x, q.y, q.z); }); a.needsUpdate = true;
    tracer.visible = true; tracerT = .07;
  }
  function fire(ray, auto){
    const t = tool(), kind = held.tool;
    if(reloadT > 0 && !auto){ blip(900, 700, .03, .05); return; } // (click: still reloading)
    reloadT = t.reload; kick = auto ? Math.min(1, kick + .35) : 1;
    if(kind === 'blunderbuss'){ shake(.1, .3); if(ctx.recoil) ctx.recoil(.09); noise(.9, 3600, 90, .95, .6); blip(70, 30, .4, .4); noise(.15, 6000, 3000, .4, 2); setTimeout(() => noise(.25, 900, 2400, .08, 2), 650); setTimeout(() => blip(500, 900, .05, .08), 1000); } // (the bang, then the reload)
    else if(t.snd === 'shotgun'){ shake(.08, .25); if(ctx.recoil) ctx.recoil(t.kick); noise(.6, 3200, 110, .85, .6); blip(75, 32, .3, .35); if(held.tool === 'shotgun') setTimeout(() => { noise(.08, 1500, 800, .2, 3); setTimeout(() => noise(.08, 1200, 700, .2, 3), 140); }, 320); }
    else if(t.snd === 'mg'){ shake(.02, .08); if(ctx.recoil) ctx.recoil(t.kick); noise(.09, 3000, 300, .5, .8); blip(110, 50, .05, .12); }
    else { shake(.04, .15); if(ctx.recoil) ctx.recoil(t.kick); noise(.3, 4200, 160, .7, .7); blip(90, 40, .12, .25); noise(.08, 7000, 4000, .25, 2); }
    const g = model(kind); g.updateMatrixWorld();
    const muzzle = g.localToWorld(V(0, t.len + .01, 0)), big = kind === 'blunderbuss';
    fireball(muzzle, big ? .35 : .14, big ? .1 : .05); if(big || Math.random() < .3) puff(muzzle, big ? 6 : 1, big ? .12 : .05, big ? 1.6 : .7); sparks(muzzle, big ? 10 : 2); if(big) flashScreen(.12);
    start(true).catch(() => {});
    if(!live) return;
    const eye = camera.getWorldPosition(V()), aim = ray.direction.clone().normalize(), from = V(player.x, 0, player.z);
    const pairs = [], hits = new Map(), gm = game();
    for(let i = 0; i < t.shot; i++){
      const sp = t.spread * (t.spin ? 1 : 1) * (auto ? 1 + kick * .5 : 1);
      const d = aim.clone().add(V((Math.random() - .5) * sp, (Math.random() - .5) * sp, (Math.random() - .5) * sp)).normalize();
      const h = world.castRayAndGetNormal(new R.Ray(eye, d), 40, true, undefined, undefined, undefined, playerBody);
      const dist = h ? (h.timeOfImpact ?? h.toi) : 30, at = eye.clone().addScaledVector(d, dist);
      pairs.push([muzzle, at]);
      if(!h) continue;
      const pn = panelBy.get(h.collider.handle); if(pn){ hitPanel(pn, .35, d); hole(at, V(h.normal.x, h.normal.y, h.normal.z)); continue; } // (the plaster wall: it holds, for a few shots)
      const it = byHandle.get(h.collider.handle), vel = d.clone().multiplyScalar(9);
      if(gm && gm.knockNear) gm.knockNear(at, .3, vel, from);
      booksThisSwing = 0; knockBooks(at, .2, vel);
      if(!it){
        if(h.normal.y < -.8 && at.y > 2.1){ ceilingHit(at); continue; } // (the ceiling: tiles down, lights out)
        hole(at, V(h.normal.x, h.normal.y, h.normal.z)); dentAt(at, d, .5); puff(at, 1, .03, .6); hitFixtures(at, .1, .4); continue;
      }
      if(it.gone) continue;
      if(!hits.has(it)) hits.set(it, { n: 0, at, d }); hits.get(it).n++;
      if(!it.tool) detach(it);
      if(it.stuck){ it.stuck = false; it.body.setBodyType(R.RigidBodyType.Dynamic, true); }
      const j = t.push * (dist < 6 ? 1 : 6 / dist); it.body.applyImpulseAtPoint({ x: d.x * j, y: d.y * j + j * .2, z: d.z * j }, { x: at.x, y: at.y, z: at.z }, true); it.kicked = performance.now(); it.thrownFrom = from; // (less at a distance)
    }
    for(const [it, { n, at, d }] of hits){
      if(it.tool) continue;
      thwack(it, n * t.push / it.p.mass); smashGlass(it);
      dentAt(at, d, Math.min(2, .5 * n), it); deform(it, at, d, .35 * n);
      hurt(it, t.harm * n * Math.min(1, 6 / Math.max(1, at.distanceTo(eye))), d);
    }
    // right up close, the blast itself shoves everything in front of the muzzle
    if(t.blast) for(const it of items){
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
  function explode(at, k = 1){
    const R0 = TOOLS.grenade.radius * k, from = V(player.x, 0, player.z);
    const near = Math.hypot(player.x - at.x, player.z - at.z);
    shake(.3 * Math.max(.2, 1 - near / 12), .7); flashScreen(Math.max(0, 1 - near / 10));
    noise(1.6, 420, 35, .9, .6); blip(70, 28, .7, .4); setTimeout(() => noise(1.1, 2600, 300, .3, 1), 90); setTimeout(() => noise(.6, 5000, 2500, .12, 2), 300);
    fireball(at, 1.6 * Math.sqrt(k), .35); puff(at, 12, .5 * Math.sqrt(k), 3); sparks(at, 40); scorch(at, k > 1.5 ? 3.5 : undefined);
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
      breakIt(it, 10 * f); deform(it, c.clone().addScaledVector(dir, -it.r * .6), dir, 2.5 * f);
      hurt(it, 600 * f, dir);
    }
    for(const ly of Object.values(lying)) if(ly.body && ly.body.bodyType() === R.RigidBodyType.Dynamic){ const t = ly.body.translation(), d = Math.hypot(t.x - at.x, t.y - at.y, t.z - at.z); if(d < R0){ const f = 1 - d / R0; ly.body.applyImpulse({ x: (t.x - at.x) / (d + .1) * 12 * f, y: 10 * f, z: (t.z - at.z) / (d + .1) * 12 * f }, true); } }
    for(const o of bits){ const t = o.b.translation(), d = Math.hypot(t.x - at.x, t.y - at.y, t.z - at.z); if(d < R0){ const f = 1 - d / R0; o.b.applyImpulse({ x: (t.x - at.x) / (d + .1) * .05 * f, y: .06 * f, z: (t.z - at.z) / (d + .1) * .05 * f }, true); } }
    // the books within reach of it come off the shelves, the cups go over, the fridge and the vending machine dent
    if(shelfBooks){ let n = 0; for(const b of shelfBooks.userData.books){ if(b.off || n >= (touch ? 15 : 45)) continue; const d = Math.hypot(b.x - at.x, b.y - at.y, b.z - at.z); if(d < 2.4){ const v = V(b.x - at.x, b.y - at.y + .5, b.z - at.z).normalize().multiplyScalar(9 * (1 - d / 2.4) + 1); if(bookOff(b, v)) n++; } } }
    const gm = game(); if(gm && gm.knockNear) gm.knockNear(at, 3, V(0, 4, 0), from);
    for(const m of dentables()){ const box = new THREE.Box3().setFromObject(m), p = box.clampPoint(at, V()), d = p.distanceTo(at); if(d < 2.5) dent(m, p, p.clone().sub(at).normalize(), 2.2 * (1 - d / 2.5), .35); }
    // it sets things alight, knocks holes in the plaster wall, the cooler and the fuse box, and brings bits of the ceiling down
    for(const it of items){ if(!it.body || it.gone || it.fire) continue; const d = centre(it).distanceTo(at); if(d < 1.2 && flamOf(it.p) >= 1.5 && Math.random() < .3){ it.heat = 1; ignite(it); } } // (a grenade's a bang, not a fire: only loose paper and the like catch) }
    for(const W of office.breakWalls || []) for(const pn of W.panels){ if(pn.gone) continue; const d = Math.hypot(pn.x - at.x, pn.y - at.y, pn.z - at.z); if(d < 2.4) hitPanel(pn, d < 1.3 ? 9 : 1.5, V(pn.x - at.x, 0, pn.z - at.z).normalize()); }
    hitFixtures(at, 2.5, 3);
    const ceil = office.wallH || 2.7;
    if(ceil - at.y < 3.2){ for(let i = 0; i < 4; i++) dropTile(V(at.x + (Math.random() - .5) * 2.4, ceil, at.z + (Math.random() - .5) * 2.4)); office.fixtures.forEach(([x, z], i) => { if(Math.hypot(x - at.x, z - at.z) < 2.2) popLight(i); }); }
    bill(250);
  }

  /* ---------- effects: fireballs, smoke, scorch marks, the screen shaking and flashing ---------- */
  const fxL = []; // { m, t, life, kind, grow, rise }
  // (soft round sprites, always facing you: a glow for fire, a puff for smoke)
  const softTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  // a flame: a soft teardrop, white-hot at the bottom, orange, then red at the edges
  const flameTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
    const drop = (w, h, col, blur) => { x.save(); x.filter = `blur(${blur}px)`; x.fillStyle = col; x.beginPath(); x.moveTo(32, 128 - 10 - h); x.bezierCurveTo(32 + w * .35, 128 - 10 - h * .6, 32 + w, 128 - 10 - h * .35, 32 + w * .85, 128 - 10 - w * .5); x.arc(32, 128 - 10 - w * .85, w * .85, 0, Math.PI); x.bezierCurveTo(32 - w, 128 - 10 - h * .35, 32 - w * .35, 128 - 10 - h * .6, 32, 128 - 10 - h); x.fill(); x.restore(); };
    drop(22, 104, 'rgba(200,40,10,.55)', 6); drop(17, 84, 'rgba(255,120,20,.85)', 4); drop(11, 56, 'rgba(255,200,60,1)', 3); drop(6, 30, 'rgba(255,250,220,1)', 2);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  // real-looking flames: a quad that always faces you but stays upright, drawn by a little shader: turbulent noise rising
  // through it, pinched to a flame's shape, coloured white-hot at the root through yellow and orange to dark red at the tips
  const fireTime = { value: 0 };
  const FIRE_VS = `
    uniform float uSeed; varying vec2 vUv;
    void main(){
      vUv = uv;
      vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      float sx = length(modelMatrix[0].xyz), sy = length(modelMatrix[1].xyz);
      vec3 right = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
      vec3 w = c + right * position.x * sx + vec3(0.0, 1.0, 0.0) * position.y * sy;
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    }`;
  const FIRE_FS = `
    uniform float uTime, uSeed, uOpacity; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float v = 0.0, a = 0.5; for(int i = 0; i < 4; i++){ v += a * n(p); p *= 2.03; a *= 0.5; } return v; }
    void main(){
      vec2 uv = vUv; float t = uTime * (1.0 + fract(uSeed * 3.7) * 0.4);
      float big = fbm(vec2(uv.x * 3.0 + uSeed * 9.0, uv.y * 2.2 - t * 2.4));
      float fine = fbm(vec2(uv.x * 7.0 - uSeed * 5.0, uv.y * 5.0 - t * 4.2));
      float x = uv.x - 0.5 + (big - 0.5) * 0.6 * uv.y + sin(t * 3.0 + uSeed * 6.0 + uv.y * 5.0) * 0.05 * uv.y;
      float width = 0.46 * pow(1.0 - uv.y, 0.7) + 0.01;
      float body = 1.0 - smoothstep(width * 0.15, width, abs(x));
      float f = body * ((1.0 - uv.y) * 1.15 + fine * 0.6 - 0.35) * smoothstep(0.0, 0.14, uv.y);
      f -= (1.0 - fine) * 0.35 * uv.y; // (it tears into tongues towards the top)
      f = clamp(f * 1.5, 0.0, 1.0);
      vec3 c = mix(vec3(0.35, 0.03, 0.0), vec3(0.95, 0.28, 0.02), smoothstep(0.05, 0.35, f));
      c = mix(c, vec3(1.0, 0.55, 0.08), smoothstep(0.35, 0.65, f));
      c = mix(c, vec3(1.0, 0.82, 0.4), smoothstep(0.7, 0.95, f) * (1.0 - uv.y));
      float a = smoothstep(0.04, 0.55, f) * uOpacity;
      gl_FragColor = vec4(c * 0.9, a * 0.9);
    }`;
  const fireGeo = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, .5, 0);
  const fireMat0 = new THREE.ShaderMaterial({ vertexShader: FIRE_VS, fragmentShader: FIRE_FS, uniforms: { uTime: fireTime, uSeed: { value: 0 }, uOpacity: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  const fireMesh = () => { const m = fireMat0.clone(); m.uniforms.uTime = fireTime; m.uniforms.uSeed = { value: Math.random() * 10 }; m.uniforms.uOpacity = { value: 0 }; const q = new THREE.Mesh(fireGeo, m); q.frustumCulled = false; q.renderOrder = 3; return q; };
  // (and the glow it throws on the floor around it)
  const glowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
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
  function scorch(at, size = 1.8){
    if(at.y > .7) return;
    if(!scorchTex){ const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(10,8,6,.9)'); gr.addColorStop(.55, 'rgba(20,16,12,.55)'); gr.addColorStop(1, 'rgba(20,16,12,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); scorchTex = new THREE.CanvasTexture(c); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: scorchTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * 6; m.position.set(at.x, .006, at.z); fx.add(m); scorches.push(m);
    while(scorches.length > 8) fx.remove(scorches.shift());
  }
  let shakeT = 0, shakeA = 0;
  const shake = (a, t) => { shakeA = Math.max(shakeA * (shakeT > 0 ? 1 : 0), a); shakeT = Math.max(shakeT, t); };
  const flashEl = document.createElement('div'); flashEl.id = 'hallFlash'; hallEl.append(flashEl);
  function flashScreen(k){ if(k <= 0) return; flashEl.style.transition = 'none'; flashEl.style.opacity = String(Math.min(.85, k)); requestAnimationFrame(() => { flashEl.style.transition = 'opacity .6s'; flashEl.style.opacity = '0'; }); }
  function updateFx(dt){
    fireTime.value += dt;
    for(let i = fxL.length - 1; i >= 0; i--){
      const o = fxL[i]; o.t += dt; const k = o.t / o.life;
      if(k >= 1){ fx.remove(o.m); o.m.material.dispose(); fxL.splice(i, 1); continue; }
      if(o.kind === 'fire'){ o.m.scale.setScalar(o.size * (.3 + .7 * Math.sqrt(k))); o.m.material.opacity = 1 - k; o.m.material.color.setHSL(.1 - k * .08, 1, .62 - k * .3); }
      else if(o.kind === 'foam'){ if(!o.noGrav) o.v.y -= 4 * dt; o.m.position.addScaledVector(o.v, dt); if(o.m.position.y < .02){ o.m.position.y = .02; o.v.multiplyScalar(.3); } o.m.scale.setScalar(o.size * (.2 + .8 * Math.sqrt(k))); o.m.material.opacity = .8 * (1 - k); }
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
      it.p.broken = true; bill(90); if(++brokenScreens === 5) setTimeout(powerTrip, 600); // (enough broken screens and the power goes)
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
    bill(/^vending/.test(it.p.m) ? 450 : 150); setTimeout(() => reveal(it), 250); // (what's inside falls out)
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
  function keyCaps(it, n, at){
    const t = at || it.body.translation();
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
      dent(m, _db.clampPoint(at, V()), dir, k); done = true; if((m.userData.dents = (m.userData.dents || 0) + 1) <= 10) bill(60);
    }
    return done;
  }
  function dent(mesh, at, dir, k, R0 = .16, quiet = false, cap = .1){
    let g = mesh.geometry;
    if(!g.userData.dentOwn){ g = mesh.geometry = g.clone(); g.userData.dentOwn = true; g.userData.orig = g.attributes.position.array.slice(); }
    mesh.updateWorldMatrix(true, false);
    const inv = mesh.matrixWorld.clone().invert(), p = at.clone().applyMatrix4(inv), d = dir.clone().transformDirection(inv);
    // (sizes are in metres; the model's own units can be anything: a model drawn 100 times too small and scaled up would get dents 100 times too deep, the spikes)
    const ws = mesh.getWorldScale(V()), sc = Math.max(1e-6, (Math.abs(ws.x) + Math.abs(ws.y) + Math.abs(ws.z)) / 3); R0 /= sc; cap /= sc;
    const a = g.attributes.position, o = g.userData.orig, depth = .045 * k / sc, v = V();
    for(let i = 0; i < a.count; i++){
      v.fromBufferAttribute(a, i); const dist = v.distanceTo(p); if(dist > R0) continue;
      const f = Math.pow(1 - dist / R0, 2) * depth; v.addScaledVector(d, f);
      const ox = o[i * 3], oy = o[i * 3 + 1], oz = o[i * 3 + 2], off = Math.hypot(v.x - ox, v.y - oy, v.z - oz);
      if(off > cap){ const s = cap / off; v.set(ox + (v.x - ox) * s, oy + (v.y - oy) * s, oz + (v.z - oz) * s); }
      a.setXYZ(i, v.x, v.y, v.z);
    }
    a.needsUpdate = true; g.computeVertexNormals();
    if(!quiet){ noise(.2, 900, 300, .35, 1.5); blip(140, 80, .15, .12); }
  }

  // a thing takes a knock: it buckles where it was hit (its own shape, pushed in), well before it breaks
  function deform(it, at, dir, k){
    // (no bending of the furniture's own shapes: low-poly models crumple into spikes. Knocks add up, then it comes apart into its
    // own parts, like everything else. Only the fridge and the vending machine dent: their panels are made for it)
    if(!it.p.holder || it.gone || FRAGILE.test(it.p.m) || k < .15) return;
    it.dents = (it.dents || 0) + 1; if(it.dents <= 8) bill(it.p.price ? priceOf(it.p) * .04 : 10);
  }

  /* ---------- breaking apart: everything has so much it can take (hp, by its weight), then it's in pieces ---------- */
  function hurt(it, dmg, dir, byFire){
    if(it.p.noBreak || it.tool || it.gone || it.p.mass < .25) return;
    it.hp -= dmg;
    const frac = Math.min(1, 1 - Math.max(0, it.hp) / (it.hpMax || 1)); if(frac > (it.billed || 0)){ bill(priceOf(it.p) * .7 * (frac - (it.billed || 0))); it.billed = frac; } // (the bill goes up as it gets worse)
    if(!byFire && frac > .06 && /^couch/.test(it.p.m)) reveal(it); // (a good whack and what's down the back of the sofa falls out)
    if(it.hp <= 0 && !it.fire && !it.breaking){ it.breaking = true; setTimeout(() => shatter(it, dir), 0); } // (after the step: not while the world's busy. Burning things crumble instead)
  }
  // a model's separate parts (triangles joined by shared corners), merged down to at most maxN: null if it's all one piece
  function islands(tris, maxN){
    // (corners within 4 mm count as the same corner: the models aren't exact. A grid of 1 cm cells, looking in the cells around too)
    const parent = [], cells = new Map(), E = .004, cell = x => Math.floor(x * 100);
    const find = i => { while(parent[i] !== i){ parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    const join = (a, b) => { a = find(a); b = find(b); if(a !== b) parent[a] = b; };
    tris.forEach((t, i) => {
      parent[i] = i;
      for(const v of t.v){
        const cx = cell(v.x), cy = cell(v.y), cz = cell(v.z);
        for(let dx = -1; dx <= 1; dx++) for(let dy = -1; dy <= 1; dy++) for(let dz = -1; dz <= 1; dz++){ const l = cells.get((cx + dx) + ',' + (cy + dy) + ',' + (cz + dz)); if(l) for(const [w, j] of l) if(Math.abs(w.x - v.x) < E && Math.abs(w.y - v.y) < E && Math.abs(w.z - v.z) < E) join(i, j); }
        const k = cx + ',' + cy + ',' + cz; if(!cells.has(k)) cells.set(k, []); cells.get(k).push([v, i]);
      }
    });
    const groups = new Map(); tris.forEach((t, i) => { const r = find(i); if(!groups.has(r)) groups.set(r, []); groups.get(r).push(t); });
    if(groups.size < 2 || groups.size > 400) return null;
    let ps = [...groups.values()].map(list => { const b = new THREE.Box3(); for(const t of list) for(const v of t.v) b.expandByPoint(v); return { list, b }; });
    const vol = p => { const s = p.b.getSize(V()); return (s.x + .01) * (s.y + .01) * (s.z + .01); };
    const gap = (a, b) => Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x) + Math.max(0, a.min.y - b.max.y, b.min.y - a.max.y) + Math.max(0, a.min.z - b.max.z, b.min.z - a.max.z);
    // (a part inside or overlapping a much bigger one is part of it: a cushion's piping, a screen in its frame)
    while(ps.length > maxN || ps.some(p => vol(p) < 2e-5)){
      ps.sort((a, b) => vol(a) - vol(b)); const sm = ps.shift();
      let best = null, bd = 1e9; const c = sm.b.getCenter(V());
      for(const p of ps){ const d = gap(sm.b, p.b) * 10 + p.b.distanceToPoint(c) + 1e-3 / vol(p); if(d < bd){ bd = d; best = p; } }
      if(!best){ ps.push(sm); break; }
      best.list.push(...sm.list); best.b.union(sm.b);
    }
    return ps.length >= 2 ? ps.map(p => p.list) : null;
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
    // break it along its lines: the screen off the back of a monitor, a chair's seat off its base, a desk's top off its legs.
    // (each cut: an axis, and where along the thing's box, 0 to 1.) Mugs and glasses just smash: lumps wherever.
    const b = it.p.box, n = it.p.m, size = b.getSize(V());
    let cuts;
    if(/^computer_monitor/.test(n)) cuts = [['z', .5]];
    else if(/^computer_tower|^horizontal|^printer/.test(n)) cuts = [['x', .82]];
    else if(/^computer_keyboard/.test(n)) cuts = [['x', .5]];
    else if(/^office_chair|^kitchen_chair/.test(n)) cuts = [['y', .5]];
    else if(/^desk1|table/.test(n)) cuts = [['y', .9], ['x', .5]];
    else if(/^couch|^armchair/.test(n)) cuts = [['y', .45], ['z', .3]];
    else if(/^file_cabinet|^book_case|^vending/.test(n)) cuts = [['y', .34], ['y', .67]];
    else if(/^plant/.test(n)) cuts = [['y', .4]];
    else if(!FRAGILE.test(n)){ const ax = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z'; cuts = [[ax, .5]]; }
    // first choice: the parts it's made of (a sofa's cushions, arms and back; a chair's seat, back and legs): bits of the model
    // that don't share a corner. Little bits join the nearest bigger one, down to a handful of pieces
    const parts = !FRAGILE.test(n) && islands(tris, /^computer_monitor|^computer_keyboard|^computer_mouse/.test(n) ? 2 : Math.max(2, Math.min(touch ? 4 : 6, Math.round(2 + size.length() * 1.6))));
    if(parts){ parts.forEach((list, k) => { for(const t of list) t.k = k; }); cuts = null; }
    else if(cuts){
      for(const t of tris){ let k = 0; cuts.forEach(([ax, at], i) => { if(t.ctr[ax] > b.min[ax] + (b.max[ax] - b.min[ax]) * at) k |= 1 << i; }); t.k = k; }
    }else if(!parts){ // (k-means on where the triangles are)
      const k = touch ? 4 : 6;
      let ctrs = []; for(let i = 0; i < k; i++) ctrs.push(tris[Math.floor(Math.random() * tris.length)].ctr.clone());
      for(let iter = 0; iter < 5; iter++){
        const sums = ctrs.map(() => [V(), 0]);
        for(const t of tris){ let bk = 0, bd = 1e9; ctrs.forEach((c, i) => { const d = c.distanceToSquared(t.ctr); if(d < bd){ bd = d; bk = i; } }); t.k = bk; sums[bk][0].add(t.ctr); sums[bk][1]++; }
        ctrs = ctrs.map((c, i) => sums[i][1] ? sums[i][0].divideScalar(sums[i][1]) : c);
      }
    }
    const t0 = it.body.translation(), lv = it.body.linvel(), bodyQ = rotQ(it).clone(), bodyP = V(t0.x, t0.y, t0.z), mid = centre(it);
    const lumps = [...new Set(tris.map(t => t.k))].map(k => tris.filter(t => t.k === k)).filter(l => l.length);
    // the thing itself goes (and the rest of its price on the bill; anything hidden in it falls out)
    bill(priceOf(it.p) * .3 + priceOf(it.p) * .7 * (1 - (it.billed || 0))); it.billed = 1;
    if(/^computer_monitor/.test(it.p.m) && !it.p.broken && ++brokenScreens === 5) setTimeout(powerTrip, 600);
    const wasBurning = !!it.fire, flam = flamOf(it.p);
    if(it.fire) putOut(it, true);
    reveal(it);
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
      const kick = .9 + 1.2 / (1 + mass); // (they come apart, rather than fly apart: an arm falls off, the back goes over)
      body.setLinvel({ x: lv.x + out.x * kick + (dir ? dir.x * 1.5 : 0), y: lv.y + Math.random() * kick, z: lv.z + out.z * kick + (dir ? dir.z * 1.5 : 0) }, true);
      body.setAngvel({ x: out.z * 2.5 + (Math.random() - .5) * 3, y: (Math.random() - .5) * 2, z: -out.x * 2.5 + (Math.random() - .5) * 3 }, true); // (toppling outwards)
      // (pieces bump into everything but each other: lumps of the same thing start out overlapping, and a pile of them is slow)
      const cdesc = R.ColliderDesc.cuboid(Math.max(.006, size.x / 2 * .7), Math.max(.006, size.y / 2 * .7), Math.max(.006, size.z / 2 * .7)).setMass(mass).setFriction(.8).setRestitution(.1).setCollisionGroups(PIECE_GROUPS)
        .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(Math.max(15, mass * 40));
      const col = world.createCollider(cdesc, body); byHandle.set(col.handle, pit);
      pit.body = body; pit.cols = [col]; pit.r = size.length() / 2; pit.mat = new THREE.Matrix4(); pit.inv = new THREE.Matrix4();
      items.push(pit); pieces.push(pit);
      p.flam = flam; if(wasBurning && Math.random() < .6){ pit.heat = 1; ignite(pit); }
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
    items.push(it); looseBooks.push(it); bill(8);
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

  /* ================= the wrecking: the damage bill, fire, sprinklers, electricity, the water cooler, the ceiling, the walls ================= */

  /* ---------- the damage bill: what it'd all cost to put right ---------- */
  const PRICES = [[/^computer_monitor/, 180], [/^computer_keyboard/, 25], [/^computer_mouse/, 15], [/^computer_tower|^horizontal/, 450], [/^office_chair/, 240], [/^desk1/, 380],
    [/^couch/, 1200], [/^armchair/, 450], [/^beanbag/, 90], [/^file_cabinet/, 260], [/^book_case/, 180], [/^plant/, 60], [/^printer/, 320], [/^vending/, 3500], [/table/, 260],
    [/^kitchen_chair/, 70], [/^bucket/, 12], [/^sign/, 25], [/^book$/, 12], [/^pen/, 2], [/^paper/, 1], [/^(mug|glass)/, 6], [/^desk_phone/, 60], [/desklamp/, 45], [/^(piece|tile)$/, 0]];
  function priceOf(p){ if(p.price == null) p.price = (PRICES.find(([r]) => r.test(p.m)) || [0, 20])[1]; return p.price; }
  let billTotal = 0, billBest = 0, billPop = 0, billPopT = 0;
  try{ billBest = +localStorage.getItem('hallBillBest') || 0; }catch(e){}
  const billEl = document.createElement('div'); billEl.id = 'hallBill'; billEl.hidden = true; billEl.innerHTML = '<b>Damage</b> <span></span><em></em><i></i>'; hallEl.append(billEl);
  const money = n => '£' + Math.round(n).toLocaleString('en-GB');
  function bill(n){
    n = Math.round(n); if(!(n > 0)) return;
    billTotal += n; billPop += n; billPopT = 1.2;
    if(billTotal > billBest){ billBest = billTotal; try{ localStorage.setItem('hallBillBest', String(billBest)); }catch(e){} }
    billEl.hidden = false; billEl.querySelector('span').textContent = money(billTotal);
    billEl.querySelector('em').textContent = billBest > billTotal ? ` · worst day ${money(billBest)}` : '';
    const pop = billEl.querySelector('i'); pop.textContent = '+' + money(billPop); pop.style.opacity = '1';
  }
  function updateBill(dt){ if(billPopT > 0){ billPopT -= dt; if(billPopT <= 0){ billPop = 0; billEl.querySelector('i').style.opacity = '0'; } } }

  /* ---------- things hidden inside things: smash them open ---------- */
  const HIDDEN = [[/^couch/, 'lighter', 'A lighter fell out of the sofa.'], [/^vending/, 'sledgehammer', 'A sledgehammer fell out of the vending machine. How long has that been in there?'], [/^file_cabinet_large/, 'blower', 'A leaf blower, in the filing cabinet. Of course.']];
  const found = new Set();
  function reveal(it){
    const h = HIDDEN.find(([r]) => r.test(it.p.m)); if(!h || found.has(h[1])) return;
    found.add(h[1]); const at = centre(it); at.y = Math.max(at.y, .3);
    placeTool(h[1], at, new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random(), Math.random() * 6, Math.PI / 2)), V((Math.random() - .5) * 1.5, 2, (Math.random() - .5) * 1.5));
    say(h[2], 3200); blip(660, 990, .12, .1); setTimeout(() => blip(990, 1320, .12, .1), 120);
  }

  /* ---------- fire: things catch, it spreads, they char and crumble. Paper and sofas go up fast, metal hardly at all ---------- */
  const FLAM = [[/^(paper|book|file_binder|plant|books)/, 1.6], [/^(couch|armchair|beanbag|office_chair|kitchen_chair)/, 1.2], [/^(desk1|book_case|sign|bucket)|table/, .7],
    [/^(computer|horizontal|printer|desk_phone|desklamp)/, .55], [/^(file_cabinet|vending)/, .12], [/^(mug|glass|pen)/, .05]];
  const flamOf = p => p.flam != null ? p.flam : (p.flam = (FLAM.find(([r]) => r.test(p.m)) || [0, .5])[1]);
  const burning = new Set();
  const MAX_FIRES = touch ? 14 : 48; // (enough to burn the whole office down)
  let smokeLevel = 0, burnt = 0, flammable = 0;
  function ignite(it){
    if(it.fire || it.gone || !it.body || burning.size >= MAX_FIRES || flamOf(it.p) < .1) return false;
    detach(it); burning.add(it);
    const size = it.p.box.getSize(V()), many = burning.size > (touch ? 4 : 12), n = Math.max(many ? 1 : 2, Math.min(many ? 3 : 6, Math.round(size.length() * (many ? 2 : 3)))); // (lots alight: fewer flames each, so it keeps running)
    it.fire = { t: 0, life: Math.min(70, 12 + it.p.mass * .9) / Math.max(.4, flamOf(it.p)), flames: [], puff: 0, douse: 0, spread: 0 };
    for(let i = 0; i < n; i++){ // (a few flames over it, each its own living shape)
      const at = V(it.p.box.min.x + (.15 + Math.random() * .7) * size.x, it.p.box.min.y + size.y * (.5 + Math.random() * .4), it.p.box.min.z + (.15 + Math.random() * .7) * size.z), s = .4 + Math.random() * .2 + size.length() * .24;
      const m = fireMesh(); m.userData.flame = true; fx.add(m);
      it.fire.flames.push({ m, at, s, w: .55 + Math.random() * .2, ph: Math.random() * 6 });
    }
    { const g = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ map: softTex, color: '#ff7a24', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); g.userData.flame = true; fx.add(g); it.fire.glow = g; it.fire.ember = 0; }
    // (its own copies of its materials, to blacken as it burns)
    it.char = []; it.p.holder.traverse(o => { if(o.isMesh && !o.userData.crack && o.material && o.material.color){ o.material = o.material.clone(); it.char.push({ m: o.material, c: o.material.color.clone() }); } });
    noise(.5, 800, 2000, .2, .8);
    return true;
  }
  function putOut(it, quiet){
    if(!it.fire) return;
    for(const f of it.fire.flames){ fx.remove(f.m); f.m.material.dispose(); }
    if(it.fire.glow){ fx.remove(it.fire.glow); it.fire.glow.material.dispose(); }
    it.fire = null; it.heat = 0; burning.delete(it);
    if(!quiet){ puff(centre(it), 4, .3, 2.5); noise(.6, 3000, 800, .12, 1); }
  }
  const CHAR = new THREE.Color('#1b1714');
  let fireT = 0;
  function updateFire(dt){
    fireT += dt;
    const now = performance.now() / 1000;
    for(const it of [...burning]){
      if(it.gone || !it.body){ putOut(it, true); continue; }
      const F = it.fire; F.t += dt * (sprinkling ? .6 : 1);
      const k = Math.min(1, F.t / F.life);
      it.p.holder.updateWorldMatrix(true, false);
      const grow = Math.min(1, F.t / 3) * Math.max(0, 1 - Math.max(0, k - .85) * 6);
      for(const f of F.flames){
        f.m.position.copy(f.at).applyMatrix4(it.p.holder.matrixWorld); f.m.position.y -= f.s * .12 * grow;
        const sz = f.s * grow * (1 + Math.sin(now * 2.3 + f.ph) * .08); // (it breathes)
        f.m.scale.set(sz * f.w * 1.1, Math.min(2.6, sz * 1.7), 1); f.m.material.uniforms.uOpacity.value = Math.min(1, grow * 1.3) * (sprinkling ? .7 : 1);
      }
      if(F.glow){ const c = centre(it), r = (it.r * 2 + .6) * grow; F.glow.position.set(c.x, .012, c.z); F.glow.scale.set(r, 1, r); F.glow.material.opacity = (.16 + Math.random() * .06) * grow; }
      F.ember -= dt; if(F.ember <= 0 && fxL.length < 150){ F.ember = .12 + Math.random() * .25; // (sparks riding up out of it)
        const c = centre(it), m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#ffb14a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
        m.position.set(c.x + (Math.random() - .5) * it.r, c.y + it.r * .5, c.z + (Math.random() - .5) * it.r); fx.add(m);
        fxL.push({ m, t: 0, life: 1 + Math.random(), kind: 'foam', size: .035, noGrav: true, v: V((Math.random() - .5) * .5, 1.2 + Math.random() * 1.3, (Math.random() - .5) * .5) }); }
      for(const c of it.char) c.m.color.copy(c.c).lerp(CHAR, Math.min(1, k * 1.4));
      F.puff -= dt; if(F.puff <= 0){ F.puff = .3; const c = centre(it); c.y += it.r * .6; puffDark(c); if(Math.random() < .5) noise(.06, 1500 + Math.random() * 2500, 800, .05, 3); }
      F.spread -= dt;
      if(F.spread <= 0){ // (it warms up whatever's near it; close enough, long enough, and that goes up too)
        F.spread = .25;
        const c = centre(it), R0 = it.r + 1.5 + Math.min(1.5, F.t * .08); // (the longer it burns, the further its heat reaches)
        heatCarpet(c, it.r + .5, .07 * Math.min(1, F.t / 5));
        for(const o of items){ if(o === it || o.fire || o.gone || !o.body) continue; const d = centre(o).distanceTo(c); if(d < R0){ o.heat = (o.heat || 0) + .25 * 1.1 * Math.max(.35, flamOf(o.p)) * (1 - d / R0 * .8) * (blowing && blowing.has(o) ? 3 : 1); if(o.heat >= 1) ignite(o); } }
        const near = Math.hypot(c.x - player.x, c.z - player.z); if(near < 1.1 && Math.random() < .4) say(pickHot(), 1200);
      }
      hurt(it, it.hpMax / F.life * dt * .9, null, true);
      if(sprinkling){ F.douse += dt * (roomAlight > .35 ? .04 : .6); if(F.douse > 3 + Math.random() * 6){ putOut(it); continue; } } // (an inferno's too much for them: they only win once it's burnt itself down)
      if(F.t >= F.life){ crumble(it); }
    }
    for(const it of items) if(it.heat > 0 && !it.fire) it.heat = Math.max(0, it.heat - dt * .04); // (things cool down again, slowly)
    // smoke builds up while things burn: enough and the alarm goes, and the sprinklers come on
    // (no alarm till it's out of control: most of what'll burn in the office burnt or burning, and a big fire still going)
    if(!flammable) flammable = Math.max(20, items.filter(o => !o.piece && !o.tool && o.p.mass > 1 && flamOf(o.p) > .25).length);
    const big = roomAlight >= .45; // (a big fire: about half a room ablaze, floor and all)
    smokeLevel = Math.max(0, smokeLevel + dt * (big ? .35 : -.05));
    if(smokeLevel > 1 && !sprinkling) startSprinklers();
  }
  const HOT = ['Ow, hot!', 'Hot, hot, hot.', 'Bit warm, that.'];
  const pickHot = () => HOT[Math.floor(Math.random() * HOT.length)];
  function puffDark(at){
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#2a2622', transparent: true, opacity: .5, depthWrite: false }));
    m.position.copy(at); m.scale.setScalar(.2); fx.add(m);
    fxL.push({ m, t: 0, life: 3 + Math.random(), kind: 'smoke', size: .6 + Math.random() * .4, drift: V((Math.random() - .5) * .15, .45 + Math.random() * .2, (Math.random() - .5) * .15) });
    while(fxL.length > 120){ const o = fxL.shift(); fx.remove(o.m); o.m.material.dispose(); }
  }
  function crumble(it){ // burnt out: what's left falls into a heap of ash
    const c = centre(it); putOut(it, true); if(!it.piece) burnt++;
    scorch(V(c.x, 0, c.z), .7 + it.r * .6);
    for(let i = 0; i < Math.min(6, 2 + Math.round(it.p.mass / 8)); i++){
      const s = .04 + Math.random() * .08, m = new THREE.Mesh(new THREE.BoxGeometry(s, s * .5, s * 1.3), new THREE.MeshStandardMaterial({ color: '#1e1b18', roughness: 1 }));
      const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(c.x + (Math.random() - .5) * it.r, c.y, c.z + (Math.random() - .5) * it.r));
      world.createCollider(R.ColliderDesc.cuboid(s / 2, s / 4, s * .65).setMass(.2).setFriction(.9), b);
      fx.add(m); bits.push({ b, m });
    }
    trimBits();
    puff(c, 5, .4, 3); noise(.5, 400, 150, .2, .8);
    bill(priceOf(it.p) * (1 - (it.billed || 0)) );
    it.billed = 1;
    gone(it);
  }

  /* ---------- the fire alarm and the sprinklers ---------- */
  let sprinkling = false, sprinkleT = 0, alarmT = 0, alarmTone = 0, wetT = 0, rain = null;
  const RAIN = touch ? 220 : 500;
  function startSprinklers(){
    sprinkling = true; sprinkleT = 0; say('Fire alarm! The sprinklers are on.', 3000);
    if(!rain){
      rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(RAIN * 6), 3)), new THREE.LineBasicMaterial({ color: '#d4ecff', transparent: true, opacity: .45 }));
      rain.frustumCulled = false; rain.userData.drops = Array.from({ length: RAIN }, () => ({ x: 0, y: -1, z: 0, v: 0 })); fx.add(rain);
    }
    rain.visible = true;
    setTimeout(() => { if(!sprinkling) return; // (water and computers)
      const elec = items.filter(it => isElectric(it.p) && !it.gone && it.body).sort(() => Math.random() - .5).slice(0, 4);
      elec.forEach((it, i) => setTimeout(() => shortCircuit(it, false), i * 300));
      setTimeout(powerTrip, 900);
    }, 2200);
  }
  function updateSprinklers(dt){
    if(alarmT > 0 || sprinkling){
      alarmT = sprinkling ? 6 : alarmT - dt; alarmTone -= dt;
      if(alarmTone <= 0){ alarmTone = .45; const hi = Math.floor(performance.now() / 450) % 2; blip(hi ? 980 : 760, hi ? 980 : 760, .2, .05); }
    }
    if(!sprinkling){ if(wetT > 0) wetT -= dt; if(rain) rain.visible = false; return; }
    sprinkleT += dt; wetT = 60; smokeLevel = Math.max(0, smokeLevel - dt * .05);
    if(burning.size === 0 && carpetBurning === 0 && sprinkleT > 2){ sprinkling = false; smokeLevel = 0; alarmT = 4; say('The sprinklers have stopped. Everything is very wet.', 2600); }
    if(Math.random() < dt * 4) noise(.3, 1200, 600, .04, .5);
    const a = rain.geometry.attributes.position, D = rain.userData.drops, top = (office.wallH || 2.7) - .05;
    for(let i = 0; i < D.length; i++){
      const d = D[i];
      if(d.y < 0){ d.x = player.x + (Math.random() - .5) * 14; d.z = player.z + (Math.random() - .5) * 14; d.y = top - Math.random() * .2; d.v = 4 + Math.random() * 2; }
      d.y -= d.v * dt;
      a.setXYZ(i * 2, d.x, d.y, d.z); a.setXYZ(i * 2 + 1, d.x, d.y + .12, d.z);
    }
    a.needsUpdate = true;
  }

  /* ---------- electricity: get a computer wet and it shorts out. Too often and it catches; and the power trips ---------- */
  const isElectric = p => /^(computer|horizontal|printer|vending|desk_phone|desklamp)/.test(p.m);
  function shortCircuit(it, wet = true){
    if(!it || it.gone || !it.body) return;
    const c = centre(it); sparks(c, 18); puffDark(c); puffDark(c);
    noise(.08, 7000, 5000, .25, 3); setTimeout(() => noise(.05, 8000, 6000, .2, 3), 70); setTimeout(() => noise(.12, 5000, 3000, .15, 2), 160); blip(60, 60, .25, .05);
    it.shorts = (it.shorts || 0) + 1; it.smokeT = 4; bill(60);
    if(it.shorts >= 3){ it.heat = 1; ignite(it); }
    if(Math.random() < .35) setTimeout(powerTrip, 400);
  }
  function updateSmoking(dt){ for(const it of items){ if(!(it.smokeT > 0) || it.fire || it.gone) continue; it.smokeT -= dt; if(Math.random() < dt * 4) puffDark(centre(it)); if(Math.random() < dt * 1.5) sparks(centre(it), 3); } }

  /* ---------- the power: the lights, the computers. It trips (reset it at the fuse box), or goes for good (smash the fuse box) ---------- */
  let powerOn = true, fuseBroken = false, powerBusy = false, fills = null, brokenScreens = 0;
  const popped = new Set();
  function lightsSave(){ if(fills) return; fills = []; ctx.scene.traverse(o => { if(o.isHemisphereLight || o.isAmbientLight) fills.push([o, o.intensity, o.color.clone()]); }); office.lights.forEach(l => { l.userData.on ??= l.intensity; }); }
  function setPower(on){
    lightsSave();
    office.lights.forEach((l, i) => { l.intensity = on && !popped.has(i) ? l.userData.on : 0; });
    for(const [l, i, c] of fills){ l.intensity = on ? i : i * .3; if(l.isHemisphereLight) l.color.copy(on ? c : new THREE.Color('#9fb4ff')); }
    office.fixtures.forEach((f, i) => office.panels.setColorAt(i, new THREE.Color(on && !popped.has(i) ? '#ffffff' : '#2a2a2a'))); office.panels.instanceColor.needsUpdate = true;
    office.powerOff = !on;
  }
  function powerTrip(){
    if(!powerOn || powerBusy) return;
    powerBusy = true; powerOn = false;
    let n = 0; const flick = () => { setPower(n % 2 === 1); noise(.04, 120, 100, .05, 1); if(++n < 7) setTimeout(flick, 60 + Math.random() * 110); else { setPower(false); powerBusy = false; tone(70); say(fuseBroken ? 'The power\'s gone. For good.' : 'The power\'s tripped. The fuse box is by the kitchen door.', 3200); } };
    flick(); bill(0);
  }
  const tone = f => blip(f, f * .5, .4, .08);
  function powerReset(){
    if(powerOn || powerBusy) return say('The power\'s on.', 1400);
    if(fuseBroken) return say('That fuse box has had it.', 2000);
    powerBusy = true; blip(300, 200, .06, .1);
    office.lights.forEach((l, i) => setTimeout(() => { if(!popped.has(i)) l.intensity = l.userData.on; office.panels.setColorAt(i, new THREE.Color(popped.has(i) ? '#2a2a2a' : '#ffffff')); office.panels.instanceColor.needsUpdate = true; blip(1800 + i * 40, 1800, .03, .02); }, i * 90));
    setTimeout(() => { setPower(true); powerOn = true; powerBusy = false; }, office.lights.length * 90 + 60);
  }

  /* ---------- things fixed to the office that still break: the water cooler, the fuse box ---------- */
  const fixtures = [];
  function setupFixtures(){
    const c = ctx.cooler && ctx.cooler(); if(c){ c.updateWorldMatrix(true, true); fixtures.push({ kind: 'cooler', g: c, at: c.localToWorld(V(0, .9, 0)), r: .3, hp: 2 }); }
    const f = office.fusebox; if(f){ f.updateWorldMatrix(true, true); fixtures.push({ kind: 'fuse', g: f, at: f.getWorldPosition(V()), r: .22, hp: 3 }); }
  }
  function hitFixtures(at, reach, k){
    for(const fx0 of fixtures){ if(fx0.broken) continue; const d = fx0.at.distanceTo(at); if(d > fx0.r + reach) continue; fx0.hp -= k; sparks(at, 4); noise(.1, 900, 300, .3, 2); if(fx0.hp <= 0) breakFixture(fx0); }
  }
  let puddle = null, puddleR = 0, gush = 0;
  function breakFixture(fx0){
    fx0.broken = true;
    if(fx0.kind === 'cooler'){ // the bottle bursts: water everywhere
      fx0.g.traverse(o => { if(o.isMesh && o.material && o.material.transparent) o.visible = false; });
      for(let i = 0; i < 20; i++) shard(fx0.at.clone().add(V(0, .3, 0)), '#a9d8ff');
      noise(1.2, 600, 200, .35, .6); setTimeout(() => noise(2, 300, 150, .2, .5), 300);
      puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#9cc8e8', roughness: .05, metalness: .1, transparent: true, opacity: .38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
      puddle.position.set(fx0.at.x, .005, fx0.at.z); puddle.scale.setScalar(.01); fx.add(puddle); gush = 5;
      bill(140 + 1800); say('The water cooler! The carpet\'s soaked. Careful, it\'s slippery.', 3000);
    }else if(fx0.kind === 'fuse'){
      fuseBroken = true; sparks(fx0.at, 40); puffDark(fx0.at); puffDark(fx0.at); noise(.4, 6000, 2000, .4, 1.5);
      fx0.g.traverse(o => { if(o.isMesh && o.material && o.material.color){ o.material = o.material.clone(); o.material.color.multiplyScalar(.35); } });
      bill(650); powerOn = true; powerTrip();
    }
  }
  function updateWater(dt){
    if(!puddle) return;
    if(gush > 0){ gush -= dt; if(Math.random() < dt * 30){ const f = fixtures.find(x => x.kind === 'cooler'); shard(f.at.clone().add(V((Math.random() - .5) * .2, .2, (Math.random() - .5) * .2)), '#bfe3ff'); } }
    puddleR = Math.min(3.3, puddleR + dt * .45 * (gush > 0 ? 1 : .35)); puddle.scale.setScalar(puddleR);
  }
  // how slippery the floor is here (0 dry, 1 like ice): the puddle, and everywhere after the sprinklers
  function slip(x, z){
    let s = 0;
    if(puddle){ const d = Math.hypot(x - puddle.position.x, z - puddle.position.z); if(d < puddleR) s = .9; }
    if(wetT > 0) s = Math.max(s, .75 * Math.min(1, wetT / 20));
    return s;
  }

  /* ---------- the ceiling: shoot it and the tiles come down, the lights pop ---------- */
  const tiles = new Set(); let tileMat = null, holeMat = null;
  function ceilingHit(at, k = 1){
    const fixes = office.fixtures; let li = -1, ld = .45;
    fixes.forEach(([x, z], i) => { const d = Math.hypot(at.x - x, at.z - z); if(d < ld){ ld = d; li = i; } });
    if(li >= 0){ popLight(li); return; }
    dropTile(at);
  }
  function popLight(i){
    if(popped.has(i)) return;
    popped.add(i); lightsSave();
    office.lights[i].intensity = 0; office.panels.setColorAt(i, new THREE.Color('#2a2a2a')); office.panels.instanceColor.needsUpdate = true;
    const [x, z, y] = office.fixtures[i], at = V(x, y - .05, z);
    for(let n = 0; n < 16; n++) shard(at.clone().add(V((Math.random() - .5) * .5, 0, (Math.random() - .5) * .5)), '#f4f2ea');
    sparks(at, 20); noise(.3, 6500, 3000, .3, 1.5); blip(1200, 200, .15, .1); bill(120);
  }
  function dropTile(at){
    const cx = (Math.floor(at.x / .6) + .5) * .6, cz = (Math.floor(at.z / .6) + .5) * .6, key = cx.toFixed(1) + ':' + cz.toFixed(1);
    if(tiles.has(key) || tiles.size > (touch ? 25 : 60)) return;
    tiles.add(key);
    tileMat ||= new THREE.MeshStandardMaterial({ color: '#ebe8e0', roughness: .95 }); holeMat ||= new THREE.MeshBasicMaterial({ color: '#0d0c0b' });
    const y = at.y - .01;
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(.6, .6).rotateX(Math.PI / 2), holeMat); hole.position.set(cx, y - .002, cz); fx.add(hole);
    const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(.58, .014, .58), tileMat); m.castShadow = true; g.add(m); g.position.set(cx, y - .02, cz); office.root.add(g);
    const q = new THREE.Quaternion();
    const p = { m: 'tile', name: 'the ceiling tile', mass: .6, noBreak: true, box: new THREE.Box3(V(-.29, -.007, -.29), V(.29, .007, .29)), holder: g, ranges: [], price: 0 };
    const it = { p, out: true, loose: true, seats: [], home: { pos: g.position.clone(), q }, hp: 1, piece: true };
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(cx, y - .02, cz).setAngvel({ x: (Math.random() - .5) * 3, y: 0, z: (Math.random() - .5) * 3 }).setLinearDamping(.8).setAngularDamping(.5));
    const col = world.createCollider(R.ColliderDesc.cuboid(.28, .007, .28).setMass(.6).setFriction(.8).setCollisionGroups(PIECE_GROUPS), body);
    byHandle.set(col.handle, it); it.body = body; it.cols = [col]; it.r = .4; it.mat = new THREE.Matrix4(); it.inv = new THREE.Matrix4();
    items.push(it); pieces.push(it); while(pieces.length > MAX_PIECES) gone(pieces.shift(), true);
    puff(V(cx, y - .1, cz), 3, .3, 2); noise(.2, 800, 300, .15, 1); bill(45);
  }

  /* ---------- the plasterboard pillars (office.js: breakable): the sledgehammer goes through them; so does a grenade, a rocket ---------- */
  const panelBy = new Map(); let wallBody = null;
  function setupWall(){
    const Ws = office.breakWalls || []; if(!Ws.length) return;
    wallBody = world.createRigidBody(R.RigidBodyDesc.fixed());
    for(const W of Ws) for(const pn of W.panels){ pn.panel = true; const c = world.createCollider(R.ColliderDesc.cuboid(pn.w / 2, pn.h / 2, pn.d / 2).setTranslation(pn.x, pn.y, pn.z).setFriction(.8), wallBody); pn.col = c; panelBy.set(c.handle, pn); }
  }
  function hitPanel(pn, k, dir){
    if(!pn || pn.gone) return;
    pn.hp -= k; puff(V(pn.x, pn.y, pn.z).addScaledVector(dir, -.3), 1, .15, 1);
    if(pn.hp <= 0) breakPanel(pn, dir);
  }
  const plaster = () => office.wallMat;
  function breakPanel(pn, dir){
    const W = pn.wall; pn.gone = true;
    W.mesh.setMatrixAt(pn.i, new THREE.Matrix4().makeScale(0, 0, 0)); W.mesh.instanceMatrix.needsUpdate = true;
    world.removeCollider(pn.col, true); panelBy.delete(pn.col.handle);
    for(let i = 0; i < 3; i++){ // (lumps of it)
      const sx = pn.w * (.5 + Math.random() * .4), sy = pn.h * (.25 + Math.random() * .3), sz = pn.d * (.3 + Math.random() * .3);
      const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), plaster()); m.castShadow = true; g.add(m);
      const at = V(pn.x + (Math.random() - .5) * pn.w * .3, pn.y + (Math.random() - .5) * pn.h * .5, pn.z + (Math.random() - .5) * pn.d * .5); g.position.copy(at); office.root.add(g);
      const p = { m: 'piece', name: 'a lump of wall', mass: 4, noBreak: true, box: new THREE.Box3(V(-sx / 2, -sy / 2, -sz / 2), V(sx / 2, sy / 2, sz / 2)), holder: g, ranges: [], price: 0 };
      const it = { p, out: true, loose: true, seats: [], home: { pos: at.clone(), q: new THREE.Quaternion() }, hp: 1, piece: true };
      const v = (dir || V(1, 0, 0)).clone().multiplyScalar(1.5 + Math.random() * 2);
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setLinvel(v.x, v.y + Math.random(), v.z).setAngvel({ x: Math.random() * 4, y: Math.random() * 4, z: Math.random() * 4 }).setAngularDamping(.6));
      const col = world.createCollider(R.ColliderDesc.cuboid(sx / 2 * .8, sy / 2 * .8, sz / 2 * .8).setMass(4).setFriction(.9).setCollisionGroups(PIECE_GROUPS), body);
      byHandle.set(col.handle, it); it.body = body; it.cols = [col]; it.r = Math.hypot(sx, sy, sz) / 2; it.mat = new THREE.Matrix4(); it.inv = new THREE.Matrix4();
      items.push(it); pieces.push(it);
    }
    while(pieces.length > MAX_PIECES) gone(pieces.shift(), true);
    puff(V(pn.x, pn.y, pn.z), 6, .5, 2.5); noise(.6, 1200, 200, .45, .8); blip(90, 40, .3, .2);
    W.open(pn); bill(300);
  }

  /* ---------- the tools you hold down: the lighter, the extinguisher, the leaf blower ---------- */
  let pressing = false, pressT = 0, sprayT = 0, blowing = null, flameTip = null;
  function release(){ pressing = false; pressT = 0; }
  function updateHoldTools(dt){
    const t = tool(); if(!t || !['ignite', 'spray', 'blow'].includes(t.kind)){ if(flameTip) flameTip.visible = false; blowing = null; return; }
    if(pressT > 0){ pressT -= dt; if(pressT <= 0) pressing = false; } // (a tap on a phone: a burst)
    const g = model(held.tool); g.updateMatrixWorld();
    const eye = camera.getWorldPosition(V()), aim = camera.getWorldDirection(V());
    if(t.kind === 'ignite'){
      if(!flameTip){ flameTip = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, color: '#fff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); fx.add(flameTip); }
      flameTip.visible = pressing; if(!pressing) return;
      flameTip.center.set(.5, .08); flameTip.position.copy(g.localToWorld(V(0, t.len, 0))); const fl = .045 + Math.random() * .015; flameTip.scale.set(fl * .55, fl * 1.4, 1);
      if(!live) return;
      const h = rayPick(new THREE.Ray(eye, aim), 1.8);
      if(h && !h.it.tool){ const o = h.it; o.heat = (o.heat || 0) + dt * .9 * flamOf(o.p); if(Math.random() < dt * 6) puffDark(h.at); if(o.heat >= 1) ignite(o); }
      return;
    }
    if(!pressing){ blowing = null; return; }
    if(!live) return;
    const nozzle = g.localToWorld(V(0, t.len, 0));
    sprayT -= dt;
    if(t.kind === 'spray'){ // foam: puts fires out, shoves light things, and you back a bit
      if(sprayT <= 0){ sprayT = .035; foam(nozzle, aim); if(Math.random() < .3) noise(.12, 2500, 1500, .1, .8); }
      douseCarpet(eye, aim, 4.5, dt * 2.5);
      for(const o of items){
        if(!o.body || o.gone) continue; const c = centre(o), to = c.clone().sub(eye), d = to.length(); if(d > 4.5) continue; to.normalize(); if(to.dot(aim) < .95) continue;
        if(o.fire){ o.fire.douse += dt * 2.5; if(o.fire.douse > 1.2) putOut(o); }
        if(o.heat) o.heat = Math.max(0, o.heat - dt * 2);
        if(o.p.mass < 6 && d < 3){ detach(o); o.body.applyImpulse({ x: aim.x * dt * 3, y: .4 * dt, z: aim.z * dt * 3 }, true); }
        if(isElectric(o.p) && d < 3 && Math.random() < dt * .4) shortCircuit(o);
      }
      if(ctx.pushPlayer) ctx.pushPlayer(-aim.x * dt * .6, -aim.z * dt * .6);
      return;
    }
    if(t.kind === 'blow'){ // the leaf blower: everything light goes flying; fires get worse
      blowing = new Set();
      if(sprayT <= 0){ sprayT = .05; streak(nozzle, aim); noise(.1, 900 + Math.random() * 200, 1100, .1, 2); }
      for(const o of items){
        if(!o.body || o.gone) continue; const c = centre(o), to = c.clone().sub(eye), d = to.length(); if(d > 5.5) continue; to.normalize(); if(to.dot(aim) < .9) continue;
        const k = (1 - d / 5.5) * Math.min(1, 4 / o.p.mass); if(k <= 0) continue;
        detach(o); o.body.applyImpulse({ x: aim.x * dt * 14 * k * o.p.mass, y: (aim.y + .35) * dt * 14 * k * o.p.mass, z: aim.z * dt * 14 * k * o.p.mass }, true); o.kicked = performance.now();
        blowing.add(o); if(o.fire) o.fire.spread -= dt; // (more air, more fire)
      }
      if(Math.random() < dt * 6){ const gm = game(); for(let s = .6; s < 4; s += .6){ const p = eye.clone().addScaledVector(aim, s); if(gm && gm.knockNear) gm.knockNear(p, .15 + s * .08, aim.clone().multiplyScalar(5), V(player.x, 0, player.z)); booksThisSwing = 0; knockBooks(p, .1 + s * .06, aim.clone().multiplyScalar(5)); } }
      if(ctx.pushPlayer) ctx.pushPlayer(-aim.x * dt * .25, -aim.z * dt * .25);
    }
  }
  function foam(at, dir){
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#f4f6f8', transparent: true, opacity: .8, depthWrite: false }));
    m.position.copy(at); m.scale.setScalar(.06); fx.add(m);
    const v = dir.clone().multiplyScalar(6).add(V((Math.random() - .5) * .9, (Math.random() - .5) * .9 + .3, (Math.random() - .5) * .9));
    fxL.push({ m, t: 0, life: 1.1, kind: 'foam', size: .35, v });
  }
  function streak(at, dir){
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#cfc7b4', transparent: true, opacity: .25, depthWrite: false }));
    m.position.copy(at); m.scale.setScalar(.05); fx.add(m);
    fxL.push({ m, t: 0, life: .6, kind: 'foam', size: .25, v: dir.clone().multiplyScalar(9).add(V((Math.random() - .5) * 1.5, (Math.random() - .5) * 1.5, (Math.random() - .5) * 1.5)), noGrav: true });
  }

  /* ---------- the armoury's guns: rockets, ray-gun bolts, the Pipsqueak's ball (things that fly), the laser's beam, the flamethrower ---------- */
  let autoT = 0, spin = 0, kickT = 0; const kickDir = V();
  const shots = []; // { m, glow, pos, vel, kind, life, t, power, harm, trail }
  function shoot(t, ray){
    if(reloadT > 0){ blip(900, 700, .03, .05); return; }
    reloadT = t.reload; kick = 1;
    const g = model(held.tool); g.updateMatrixWorld();
    const muzzle = g.localToWorld(V(0, t.len + .02, 0)), aim = ray.direction.clone().normalize(), eye = ray.origin.clone();
    // (it flies along your line of sight, from just in front of you: so it goes where the dot is)
    const spawn = (dir, off) => {
      const pos = eye.clone().addScaledVector(dir, .45).add(off || V());
      let m, glow = null;
      if(t.kind === 'rocket'){
        m = new THREE.Group(); const body = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .26, 10).rotateX(Math.PI / 2), std('#e8e6df', .5)); m.add(body);
        const nose = new THREE.Mesh(new THREE.ConeGeometry(.03, .08, 10).rotateX(Math.PI / 2), std('#ff5a1f', .5)); nose.position.z = .17; m.add(nose);
        glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#ffb347', blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); glow.scale.setScalar(.25); fx.add(glow);
      }else{
        const c = t.kind === 'blaster' ? '#9ff3ff' : t.color;
        m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.scale.setScalar(t.kind === 'blaster' ? .5 : .22);
      }
      m.position.copy(pos); fx.add(m);
      shots.push({ m, glow, pos, vel: dir.clone().multiplyScalar(t.speed), kind: t.kind, life: 3, t: 0, power: t.power || 1, harm: t.harm || 0, trail: 0 });
    };
    if(t.kind === 'rocket'){
      const right = V(1, 0, 0).applyQuaternion(camera.quaternion), up = V(0, 1, 0).applyQuaternion(camera.quaternion);
      for(let i = 0; i < t.rockets; i++){ const a = t.rockets > 1 ? i / t.rockets * Math.PI * 2 : 0, o = t.rockets > 1 ? right.clone().multiplyScalar(Math.cos(a) * .12).addScaledVector(up, Math.sin(a) * .12) : V(); setTimeout(() => { if(live) spawn(aim.clone().add(V((Math.random() - .5) * .03, (Math.random() - .5) * .03, (Math.random() - .5) * .03)).normalize(), o); }, i * 110); }
      shake(.08, .3); if(ctx.recoil) ctx.recoil(.05); noise(.7, 900, 120, .7, .6); noise(1.2, 2400, 600, .2, 1.2); puff(muzzle, 5, .15, 1.4); fireball(muzzle, .3, .1);
      // (the back-blast, out of the back of the tube)
      puff(g.localToWorld(V(0, -.05, 0)), 4, .2, 1.2);
    }else if(t.kind === 'bolt'){
      spawn(aim); blip(1800, 300, .18, .18); blip(2600, 900, .1, .08); if(ctx.recoil) ctx.recoil(.02);
    }else if(t.kind === 'blaster'){ // the Pipsqueak: tiny, and it throws you across the room
      spawn(aim); flashScreen(.35); shake(.35, .5); noise(.6, 300, 60, 1, .5); blip(60, 25, .5, .5); blip(3000, 200, .3, .15); fireball(muzzle, .5, .15);
      if(ctx.recoil) ctx.recoil(.55); kickT = .35; kickDir.set(-aim.x, 0, -aim.z).normalize();
      if(Math.random() < .5) setTimeout(() => say(pickOne(['Whoa.', 'Ow. My arm.', 'Small, isn\'t it.', 'That\'s a lot of gun.']), 1600), 500);
    }
  }
  const pickOne = a => a[Math.floor(Math.random() * a.length)];
  function updateShots(dt){
    if(kickT > 0){ kickT -= dt; if(ctx.pushPlayer) ctx.pushPlayer(kickDir.x * dt * 9, kickDir.z * dt * 9); }
    for(let i = shots.length - 1; i >= 0; i--){
      const s = shots[i]; s.t += dt;
      const step = s.vel.length() * dt, dir = s.vel.clone().normalize();
      let hit = null;
      if(live) hit = world.castRayAndGetNormal(new R.Ray(s.pos, dir), step, true, undefined, undefined, undefined, playerBody);
      if(s.t > s.life || hit){
        const at = hit ? s.pos.clone().addScaledVector(dir, hit.timeOfImpact ?? hit.toi) : s.pos.clone();
        if(hit) impact(s, at, dir, hit);
        fx.remove(s.m); if(s.glow) fx.remove(s.glow); shots.splice(i, 1); continue;
      }
      s.pos.addScaledVector(dir, step); s.m.position.copy(s.pos);
      if(s.kind === 'rocket'){ s.m.lookAt(s.pos.clone().add(dir)); s.glow.position.copy(s.pos).addScaledVector(dir, -.18); s.glow.scale.setScalar(.18 + Math.random() * .12); s.trail -= dt; if(s.trail <= 0){ s.trail = .03; puff(s.pos.clone().addScaledVector(dir, -.2), 1, .06, 1.2); } }
      else if(s.kind === 'blaster'){ s.m.scale.setScalar(.4 + Math.random() * .2); }
    }
  }
  function impact(s, at, dir, h){
    const nrm = V(h.normal.x, h.normal.y, h.normal.z);
    if(s.kind === 'rocket' || s.kind === 'blaster'){ explode(at.clone().addScaledVector(nrm, .15), s.power); if(s.kind === 'blaster'){ flashScreen(.5); shake(.4, .6); } return; }
    // a ray-gun bolt: a scorched hole, or whatever it hit knocked, hurt and set smouldering
    const it = byHandle.get(h.collider.handle), pn = panelBy.get(h.collider.handle);
    sparks(at, 8); fireball(at, .2, .12); blip(400, 120, .08, .08);
    if(pn){ hitPanel(pn, .6, dir); hole(at, nrm, true); return; }
    if(!it){ if(nrm.y < -.8 && at.y > 2.1) ceilingHit(at); else { hole(at, nrm, true); scorchAt(at, nrm); hitFixtures(at, .15, .8); } return; }
    if(it.gone || it.tool) return;
    detach(it); if(it.stuck){ it.stuck = false; it.body.setBodyType(R.RigidBodyType.Dynamic, true); }
    const j = 6; it.body.applyImpulseAtPoint({ x: dir.x * j, y: dir.y * j + 1, z: dir.z * j }, { x: at.x, y: at.y, z: at.z }, true); it.kicked = performance.now(); it.thrownFrom = V(player.x, 0, player.z);
    smashGlass(it); it.heat = (it.heat || 0) + .45 * flamOf(it.p); if(it.heat >= 1) ignite(it); hurt(it, s.harm, dir);
  }
  function scorchAt(at, n){ if(n.y > .8) scorch(V(at.x, 0, at.z), .25); }
  // the laser: a beam straight out, as long as you hold the button; whatever it's on cuts, burns, goes
  let beam = null, beamDot = null, beamT = 0, beamMark = 0;
  function updateBeam(dt, t, on){
    if(!beam){
      beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: t.color, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      beamDot = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: t.color, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); fx.add(beam); fx.add(beamDot);
    }
    beam.visible = beamDot.visible = on; if(!on) return;
    const g = model(held.tool); g.updateMatrixWorld();
    const muzzle = g.localToWorld(V(0, t.len, 0)), eye = camera.getWorldPosition(V()), aim = camera.getWorldDirection(V());
    let dist = 30, h = null;
    if(live){ h = world.castRayAndGetNormal(new R.Ray(eye, aim), 30, true, undefined, undefined, undefined, playerBody); if(h) dist = h.timeOfImpact ?? h.toi; }
    const end = eye.clone().addScaledVector(aim, dist), len = end.distanceTo(muzzle);
    beam.position.copy(muzzle); beam.quaternion.setFromUnitVectors(V(0, 1, 0), end.clone().sub(muzzle).normalize()); const w = .008 + Math.random() * .006; beam.scale.set(w, len, w);
    beamDot.position.copy(end); beamDot.scale.setScalar(.18 + Math.random() * .12);
    beamT -= dt; if(beamT <= 0){ beamT = .11; noise(.12, 1400 + Math.random() * 300, 1500, .09, 4); blip(220 + Math.random() * 30, 220, .1, .03); }
    if(ctx.recoil && Math.random() < .3) ctx.recoil(.002);
    if(!h) return;
    const nrm = V(h.normal.x, h.normal.y, h.normal.z), it = byHandle.get(h.collider.handle), pn = panelBy.get(h.collider.handle);
    if(Math.random() < dt * 25) sparks(end, 2);
    beamMark -= dt;
    if(pn){ hitPanel(pn, dt * 1.8, aim); if(beamMark <= 0){ beamMark = .06; hole(end, nrm, true); } return; }
    if(!it){ if(beamMark <= 0){ beamMark = .05; hole(end, nrm, true); if(nrm.y < -.8 && end.y > 2.1 && Math.random() < .25) ceilingHit(end); else hitFixtures(end, .1, .5); if(Math.random() < .2) puffDark(end); } return; }
    if(it.gone || it.tool) return;
    detach(it); if(it.stuck){ it.stuck = false; it.body.setBodyType(R.RigidBodyType.Dynamic, true); }
    if(it.p.mass < 30) it.body.applyImpulse({ x: aim.x * dt * 2, y: dt, z: aim.z * dt * 2 }, true);
    it.heat = (it.heat || 0) + dt * 1.3 * flamOf(it.p); if(it.heat >= 1) ignite(it);
    if(beamMark <= 0){ beamMark = .1; smashGlass(it); puffDark(end); }
    hurt(it, t.dps * dt, aim);
  }
  // the flamethrower: a roaring tongue of fire; whatever's in it catches
  let roarT = 0;
  function updateFlamer(dt, t){
    const g = model(held.tool); g.updateMatrixWorld();
    const nozzle = g.localToWorld(V(0, t.len, 0)), eye = camera.getWorldPosition(V()), aim = camera.getWorldDirection(V());
    sprayT -= dt;
    if(sprayT <= 0){ sprayT = touch ? .05 : .025;
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: new THREE.Color().setHSL(.05 + Math.random() * .06, 1, .55), transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      m.position.copy(nozzle); m.scale.setScalar(.05); fx.add(m);
      fxL.push({ m, t: 0, life: .55 + Math.random() * .15, kind: 'foam', size: .9, v: aim.clone().multiplyScalar(8.5).add(V((Math.random() - .5) * .9, (Math.random() - .5) * .6 + .5, (Math.random() - .5) * .9)), noGrav: true });
      while(fxL.length > 160){ const o = fxL.shift(); fx.remove(o.m); o.m.material.dispose(); }
    }
    roarT -= dt; if(roarT <= 0){ roarT = .09; noise(.14, 500 + Math.random() * 300, 300, .16, .7); }
    if(!live) return;
    for(const o of items){
      if(!o.body || o.gone || o.tool) continue;
      const c = centre(o), to = c.clone().sub(eye), d = to.length(); if(d > t.range + o.r) continue; to.normalize(); if(to.dot(aim) < .9 - Math.min(.1, o.r / Math.max(1, d) * .3)) continue;
      o.heat = (o.heat || 0) + dt * 2.4 * flamOf(o.p); if(o.heat >= 1) ignite(o);
      if(o.p.mass < 3 && d < 3){ detach(o); o.body.applyImpulse({ x: aim.x * dt * o.p.mass * 3, y: dt * o.p.mass * 2, z: aim.z * dt * o.p.mass * 3 }, true); }
    }
    if(Math.random() < dt * 6){ const h = world.castRayAndGetNormal(new R.Ray(eye, aim), t.range, true, undefined, undefined, undefined, playerBody); if(h && h.normal.y > .8){ const at = eye.clone().addScaledVector(aim, h.timeOfImpact ?? h.toi); heatCarpet(at, 1, .6); } } // (the floor where it lands catches)
  }
  function updateGuns(dt){
    const t = tool();
    if(!t || !(t.auto || t.kind === 'beam' || t.kind === 'flame')){ if(beam) beam.visible = beamDot.visible = false; spin = Math.max(0, spin - dt * 2); return; }
    if(pressT > 0){ pressT -= dt; if(pressT <= 0) pressing = false; }
    if(t.kind === 'beam'){ updateBeam(dt, t, pressing); return; }
    if(beam) beam.visible = beamDot.visible = false;
    if(t.kind === 'flame'){ if(pressing) updateFlamer(dt, t); return; }
    // the machine guns: as long as you hold it down (the minigun has to spin up first)
    if(t.spin){ spin = pressing ? Math.min(1, spin + dt * 1.6) : Math.max(0, spin - dt * .8); if(pressing && spin < 1 && Math.random() < dt * 10) noise(.08, 300 + spin * 900, 300 + spin * 900, .05, 3); }
    if(!pressing || (t.spin && spin < .6)) return;
    autoT -= dt;
    while(autoT <= 0){ autoT += t.reload; fire(new THREE.Ray(camera.getWorldPosition(V()), camera.getWorldDirection(V())), true); if(!held || held.tool == null) break; }
  }

  /* ---------- the armoury's walls: a gun in each slot (office.js); click one to take it, put it down and it's back ---------- */
  const racks = [];
  function setupRacks(){
    const arm = office.armoury; if(!arm) return;
    arm.slots.forEach((sl, i) => {
      const kind = RACK[i]; if(!kind) return;
      const t = TOOLS[kind], g = model(kind).clone(); g.quaternion.copy(sl.q); g.position.copy(sl.pos).addScaledVector(sl.along, -t.len / 2);
      g.scale.setScalar(1.35); g.position.copy(sl.pos).addScaledVector(sl.along, -t.len * 1.35 / 2); // (shown a bit bigger than life, and lit from within: they glow on the white)
      g.traverse(o => { o.userData.noPhys = true; if(o.isMesh && o.material.emissive){ o.material = o.material.clone(); o.material.emissive.copy(o.material.color).multiplyScalar(.5); } }); arm.group.add(g); racks.push({ kind, g });
    });
  }
  const _rc = new THREE.Raycaster();
  function pickRack(ray, far = REACH){
    if(!racks.length || !office.armoury.group.visible) return null;
    _rc.ray.copy(ray); _rc.far = far;
    let best = null;
    for(const r of racks){ if(!r.g.visible) continue; const h = _rc.intersectObject(r.g, true)[0]; if(h && (!best || h.distance < best.d)) best = { rack: r, d: h.distance }; }
    return best;
  }
  function updateRacks(){ for(const r of racks){ const ly = lying[r.kind]; r.g.visible = !(held && held.tool === r.kind) && !(ly && !ly.parked); } }
  setupRacks();

  /* ---------- the carpet: catches from whatever's burning on it, and the fire runs across the floor from there. A grid of
     patches (office and reception), each burning a while then left charred; all the floor flames drawn in one go ---------- */
  const CELL = .8, carpet = [], cellAt = new Map(), CARPET_MAX = touch ? 50 : 150;
  let carpetMesh = null, charMesh = null, carpetBurning = 0, charN = 0;
  const roomsOf = () => [office.OFFICE, office.RECEPTION].filter(Boolean);
  function setupCarpet(){
    for(const R0 of roomsOf()) for(let x = R0.x0 + CELL / 2; x < R0.x1; x += CELL) for(let z = R0.z0 + CELL / 2; z < R0.z1; z += CELL){
      if(!office.walkable(x, z, true)) continue;
      const c = { x, z, i: carpet.length, heat: 0, t: -1, life: 0, burnt: false, room: R0, seed: Math.random() * 10 };
      carpet.push(c); cellAt.set(Math.round(x / CELL) + ',' + Math.round(z / CELL), c);
    }
    // the floor flames: the same shader as the rest, but instanced, with a seed and a strength for each
    const vs = FIRE_VS.replace('uniform float uSeed; varying vec2 vUv;', 'attribute float aSeed; attribute float aOp; varying float vSeed; varying float vOp; varying vec2 vUv;')
      .replace('vUv = uv;', 'vUv = uv; vSeed = aSeed; vOp = aOp;').replace('(modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz', '(modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz')
      .replace('length(modelMatrix[0].xyz), sy = length(modelMatrix[1].xyz)', 'length(instanceMatrix[0].xyz), sy = length(instanceMatrix[1].xyz)');
    const fs = FIRE_FS.replace('uniform float uTime, uSeed, uOpacity; varying vec2 vUv;', 'uniform float uTime; varying float vSeed; varying float vOp; varying vec2 vUv;').replace(/uSeed/g, 'vSeed').replace('uOpacity', 'vOp');
    const geo = fireGeo.clone(); geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(CARPET_MAX), 1)); geo.setAttribute('aOp', new THREE.InstancedBufferAttribute(new Float32Array(CARPET_MAX), 1));
    carpetMesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { uTime: fireTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }), CARPET_MAX);
    carpetMesh.count = 0; carpetMesh.frustumCulled = false; carpetMesh.renderOrder = 3; fx.add(carpetMesh);
    // (and the black it leaves)
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(12,10,8,.95)'); gr.addColorStop(.6, 'rgba(18,14,10,.75)'); gr.addColorStop(1, 'rgba(18,14,10,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    charMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(CELL * 1.6, CELL * 1.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), carpet.length);
    charMesh.count = 0; charMesh.frustumCulled = false; fx.add(charMesh);
  }
  const cellNear = (x, z) => cellAt.get(Math.round(x / CELL) + ',' + Math.round(z / CELL));
  function heatCarpet(at, R, k){ // (something burning warms the floor round it)
    for(let dx = -R; dx <= R; dx += CELL) for(let dz = -R; dz <= R; dz += CELL){
      const c = cellNear(at.x + dx, at.z + dz); if(!c || c.burnt || c.t >= 0) continue;
      const d = Math.hypot(c.x - at.x, c.z - at.z); if(d > R) continue;
      c.heat += k * (1 - d / (R + .01) * .7); if(c.heat >= 1) lightCell(c);
    }
  }
  function lightCell(c){ if(c.t >= 0 || c.burnt || carpetBurning >= CARPET_MAX) return; c.t = 0; c.life = 22 + Math.random() * 18; c.spread = Math.random() * .5; carpetBurning++; }
  function outCell(c, burnt){ if(c.t < 0) return; c.t = -1; carpetBurning--; c.heat = 0; if(burnt){ c.burnt = true; charAt(c); } }
  const _cm = new THREE.Matrix4(), _cq = new THREE.Quaternion(), _cs = V(), _cp = V();
  function charAt(c){ if(charN >= carpet.length) return; _cm.compose(_cp.set(c.x, .004 + (charN % 7) * .0004, c.z), _cq.setFromAxisAngle(V(0, 1, 0), c.seed), _cs.set(1, 1, 1)); charMesh.setMatrixAt(charN++, _cm); charMesh.count = charN; charMesh.instanceMatrix.needsUpdate = true; }
  function douseCarpet(eye, aim, range, k){ for(const c of carpet){ if(c.t < 0) continue; const to = V(c.x - eye.x, .2 - eye.y, c.z - eye.z), d = to.length(); if(d > range) continue; to.normalize(); if(to.dot(aim) > .9){ c.douse = (c.douse || 0) + k; if(c.douse > 1) outCell(c, true); } } }
  let carpetTick = 0;
  function updateCarpet(dt){
    if(!carpetMesh) return;
    carpetTick -= dt; const tick = carpetTick <= 0; if(tick) carpetTick = .5;
    const seeds = carpetMesh.geometry.attributes.aSeed, ops = carpetMesh.geometry.attributes.aOp;
    let n = 0;
    for(const c of carpet){
      if(c.t < 0){ if(c.heat > 0) c.heat = Math.max(0, c.heat - dt * .03); continue; }
      c.t += dt;
      if(sprinkling){ c.douse = (c.douse || 0) + dt * (roomAlight > .35 ? .01 : .3); if(c.douse > 1){ outCell(c, true); continue; } }
      if(c.t >= c.life){ outCell(c, true); continue; }
      const grow = Math.min(1, c.t / 4) * Math.min(1, (c.life - c.t) / 5);
      if(tick){ // (the fire creeps to the patches next to it, and warms whatever's standing on it)
        for(const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]){ const o = cellNear(c.x + dx * CELL, c.z + dz * CELL); if(o && o.t < 0 && !o.burnt){ o.heat += .09 * grow; if(o.heat >= 1) lightCell(o); } }
        for(const it of items){ if(it.fire || it.gone || !it.body || it.tool) continue; const p = it.body.translation(); if(Math.abs(p.x - c.x) < CELL && Math.abs(p.z - c.z) < CELL && p.y < 1.2){ it.heat = (it.heat || 0) + .14 * grow * Math.max(.3, flamOf(it.p)); if(it.heat >= 1) ignite(it); } }
      }
      if(n < CARPET_MAX){
        const fr = k => (Math.sin(c.seed * k) * 43758.5) % 1, r1 = Math.abs(fr(7.3)), r2 = Math.abs(fr(3.1)); // (each patch its own height and width, so it's a blaze, not a row of tents)
        const h = (.45 + r1 * 1.1 + Math.sin(fireTime.value * 1.3 + c.seed) * .15) * grow * 1.25;
        _cm.compose(_cp.set(c.x + Math.sin(c.seed * 3) * .3, 0, c.z + Math.cos(c.seed * 5) * .3), _cq.identity(), _cs.set(CELL * (1.3 + r2 * .8) * Math.max(.2, grow), Math.max(.05, h), 1));
        carpetMesh.setMatrixAt(n, _cm); seeds.array[n] = c.seed; ops.array[n] = Math.min(1, grow * 1.2); n++;
      }
    }
    carpetMesh.count = n; carpetMesh.instanceMatrix.needsUpdate = true; seeds.needsUpdate = true; ops.needsUpdate = true;
    if(n && Math.random() < dt * 2) noise(.25, 600 + Math.random() * 400, 400, .04 + Math.min(.12, n * .002), .6); // (the roar of it)
    if(tick) roomAlight = roomFire();
  }
  // how much of the worst room is alight: its floor patches burning, and the floor under whatever's burning in it
  let roomAlight = 0;
  function roomFire(){
    let best = 0;
    for(const R0 of roomsOf()){
      let tot = 0, on = 0;
      for(const c of carpet){ if(c.room !== R0) continue; tot++; let lit = c.t >= 0; if(!lit) for(const it of burning){ const p = centre(it); if(Math.hypot(p.x - c.x, p.z - c.z) < it.r + .6){ lit = true; break; } } if(lit) on++; }
      if(tot) best = Math.max(best, on / tot);
    }
    return best;
  }

  /* ---------- smoke: the bigger the fire, the thicker the haze; it fills the place from the ceiling down, and hangs about
     after the fire's out (the sprinklers clear it faster) ---------- */
  let haze = 0, smokeLayer = null, fogNear = null, fogFar = null, fogCol = null, bgCol = null;
  const SMOKE_COL = new THREE.Color('#2b2724');
  function updateHaze(dt){
    const sc = ctx.scene; if(!sc || !sc.fog) return;
    const want = Math.min(1, (burning.size + carpetBurning * .45) / 38);
    haze += (want - haze) * Math.min(1, dt * (want > haze ? .12 : sprinkling ? .1 : .025)); // (slow to build, slower to clear)
    if(haze < .002 && !smokeLayer) return;
    if(fogNear === null){ fogNear = sc.fog.near; fogFar = sc.fog.far; fogCol = sc.fog.color.clone(); bgCol = sc.background && sc.background.isColor ? sc.background.clone() : null; }
    const h = haze, e = h * (2 - h);
    sc.fog.near = fogNear + (.4 - fogNear) * e; sc.fog.far = fogFar + (6.5 - fogFar) * e;
    sc.fog.color.copy(fogCol).lerp(SMOKE_COL, e * .85); if(bgCol) sc.background.copy(bgCol).lerp(SMOKE_COL, e * .85);
    if(!smokeLayer){ // a ceiling of smoke, rolling, coming down as it thickens
      const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
      for(let i = 0; i < 90; i++){ const px = Math.random() * 256, py = Math.random() * 256, r = 20 + Math.random() * 60, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(${30 + Math.random() * 25 | 0},${27 + Math.random() * 20 | 0},${24 + Math.random() * 18 | 0},.5)`); g.addColorStop(1, 'rgba(30,27,24,0)'); for(const ox of [-256, 0, 256]) for(const oy of [-256, 0, 256]){ x.save(); x.translate(ox, oy); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.restore(); } }
      const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(6, 6);
      smokeLayer = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: i ? tx.clone() : tx, color: '#5a524a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); if(i){ m.material.map.repeat.set(4, 4); m.material.map.needsUpdate = true; } fx.add(m); return m; });
    }
    const top = office.wallH || office.H || 2.7;
    smokeLayer.forEach((m, i) => { m.visible = h > .01; m.position.set(player.x, top - .05 - e * (i ? 1.1 : .6), player.z); m.material.opacity = Math.min(.9, e * (i ? .55 : .8)); m.material.map.offset.x += dt * (i ? .004 : -.003); m.material.map.offset.y += dt * (i ? .002 : .003); });
  }

  /* ---------- the flamethrower's tank: throw it on a fire and, after a second of hissing, it goes up. Everything around it with it ---------- */
  function updateTank(dt){
    const ly = lying.flamer; if(!ly || ly.parked || !ly.body) return;
    const t = ly.body.translation(), at = V(t.x, t.y, t.z);
    if(ly.fuse == null){
      for(const it of burning){ if(it.gone || !it.body) continue; if(centre(it).distanceTo(at) < it.r + 1){ ly.fuse = 1.3; ly.hiss = 0; say('It\'s hissing...', 1200); break; } }
      return;
    }
    ly.fuse -= dt; ly.hiss -= dt;
    if(ly.hiss <= 0){ ly.hiss = .08; noise(.12, 5000, 3000, .1 + (1.3 - ly.fuse) * .12, 3); sparks(at, 2); if(Math.random() < .5) fireball(at, .25, .1); }
    if(ly.fuse > 0) return;
    ly.fuse = null; park(ly);
    explode(at.clone().setY(Math.max(.5, at.y)), 2.1); flashScreen(1); shake(.6, 1.2);
    setTimeout(() => { noise(2.5, 300, 30, .8, .5); blip(45, 20, 1.2, .5); }, 120);
    for(let i = 0; i < 6; i++) setTimeout(() => fireball(at.clone().add(V((Math.random() - .5) * 4, Math.random() * 1.5, (Math.random() - .5) * 4)), 1.4, .5), i * 70);
    // (and everything that'll burn, in the room around it, catches)
    const R0 = 9;
    for(const it of items.slice().sort((a, b) => centre(a).distanceTo(at) - centre(b).distanceTo(at))){ if(!it.body || it.gone || it.fire) continue; if(centre(it).distanceTo(at) < R0 && flamOf(it.p) > .2) ignite(it); }
    heatCarpet(at, 4, 1.2); bill(2500); say('That was a full tank.', 2200);
  }

  /* ---------- each frame ---------- */
  let acc = 0;
  const walkVel = V(); let lastP = null;
  function update(dt){
    if(lastP){ walkVel.set((player.x - lastP.x) / Math.max(dt, 1e-3), 0, (player.z - lastP.z) / Math.max(dt, 1e-3)); if(walkVel.length() > 6) walkVel.set(0, 0, 0); } lastP = { x: player.x, z: player.z };
    shoving = Math.max(0, shoving - dt);
    if(meterT > 0){ meterT -= dt; if(meterT <= 0) meter.hidden = true; }
    updateTool(dt); updateFx(dt); updateBill(dt); updateHoldTools(dt); updateGuns(dt); updateShots(dt); updateRacks(); updateHaze(dt);
    if(!live) return;
    updateFire(dt); updateCarpet(dt); updateSprinklers(dt); updateSmoking(dt); updateWater(dt);
    for(const ly of Object.values(lying)){ const g = model(ly.tool); if(g.parent !== office.root) continue; const t = ly.body.translation(), q = ly.body.rotation(), v = ly.body.linvel(); g.position.set(t.x, t.y, t.z); g.quaternion.set(q.x, q.y, q.z, q.w); fastCheck(ly.body, ly, Math.hypot(v.x, v.y, v.z)); } // (the tools lying about)
    updateGrenades(dt); updateTank(dt);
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
    const rk = pickRack(ray); if(rk){ const h0 = pickThing(ray); if(!h0 || rk.d < h0.d){ if(handsFull()){ say('Your hands are full.', 1800); return true; } takeTool(rk.rack.kind); return true; } }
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
    _dbg: debug ? () => ({ ignite, putOut, shortCircuit, powerTrip, powerReset, breakFixture, hitFixtures, breakPanel, hitPanel, ceilingHit, popLight, dropTile, shatter, hurt, deform, explode, reveal, bill, startSprinklers, takeTool, useTool, wieldKeyboard, crumble, items, fixtures, panelBy, racks, state: () => ({ burnt, flammable, sprinkling, carpet: carpetBurning, cells: carpet.length, room: +roomAlight.toFixed(2), smokeLevel: +smokeLevel.toFixed(2), burning: burning.size }), shoot, fire, tool, press: on => { pressing = on; }, shots, ray: () => new THREE.Ray(camera.getWorldPosition(V()), camera.getWorldDirection(V())), vec: (x, y, z) => V(x, y, z) }) : null,
    _world: () => world,
    // how far along this ray the nearest thing you could pick up (or shove) is: null if there's none in reach
    aim(ray){ if(held) return null; const h = pickThing(ray), rk = pickRack(ray); const d = Math.min(h ? h.d : 1e9, rk ? rk.d : 1e9); return d < 1e9 ? d : null; },
    // a click (or tap): swing the bat, throw what you're holding, or pick up (or shove) what's in front of you
    click(ray){
      if(held && held.tool){ useTool(ray); return true; }
      if(held){ throwHeld(ray.direction.clone()); return true; }
      return act(ray);
    },
    // right click, G: throw what you're holding (the bat too); with nothing in your hands, the same as a click on a thing
    throwHeld(dir){ if(held) return throwHeld(dir); return false; },
    act, putDown, takeBat, takeTool, shove, speedScale,
    release, slip: (x, z) => live ? slip(x, z) : 0, powerReset: () => { start(true).then(powerReset).catch(() => {}); }, powerOff: () => !powerOn, fuseBroken: () => fuseBroken, powerTrip: () => powerTrip(),
    coolerBroken: () => fixtures.some(f => f.kind === 'cooler' && f.broken),
    // what you're looking at that you could pick up (or shove), as a prompt: null if nothing
    prompt(ray){
      if(held) return null;
      const h = pickThing(ray), rk = pickRack(ray), verb = touch ? 'Tap' : 'Click';
      if(rk && (!h || rk.d < h.d)) return `${verb} ${TOOLS[rk.rack.kind].the} to take it`;
      if(!h) return null;
      const it = h.it;
      if(it.tool) return `${verb} ${TOOLS[it.tool].the} to pick it up`;
      const n = theName(it.p), w = kilos(it.p.mass);
      if(it.p.mass > LIFT) return `${verb} ${n} fast to ${it.p.flip ? 'flip' : 'shove'} it${scoots(it) ? ' (or walk into it)' : ''} · ${w}`;
      if(/^office_chair/.test(it.p.m)) return `${verb} the seat to sit, the back to pick it up · ${w}`;
      if(it.p.m === 'kitchen_chair') return `${verb} the seat to sit, the back to pick it up · ${w}`;
      return `${verb} ${n} to pick it up · ${w}`;
    },
    // a thrown thing (a cup, a rubber chicken: hallgame.js) hit something: a little shove for it
    hit(point, vel, mass, info){
      if(!live) return;
      if(info && info.wet){
        let near = null, nd = .5; for(const it of items){ if(!it.body || it.gone) continue; const d = centre(it).distanceTo(point) - it.r * .6; if(d < nd){ nd = d; near = it; } }
        if(near && isElectric(near.p)) shortCircuit(near);
        else if(near && near.fire){ near.fire.douse += 2; if(near.fire.douse > 2.5 || near.p.mass < 5) putOut(near); else say('Not enough. Get a bigger drink.', 1600); }
      }
      let best = null, bd = .35;
      for(const it of items){ if(!it.body) continue; const d = centre(it).distanceTo(point) - it.r * .7; if(d < bd){ bd = d; best = it; } }
      if(!best) return;
      detach(best); const j = vel.clone().multiplyScalar(mass * 1.6);
      best.body.applyImpulseAtPoint({ x: j.x, y: j.y, z: j.z }, { x: point.x, y: point.y, z: point.z }, true);
    },
  };
}
