// Traffic and trees. The cars are GGBot's PSX Style Cars (estate, saloon, hatchback and van, in their colours), each
// with its four wheels as separate pieces so they turn and steer. They drive the road network detail_build.py writes
// into scene.json (S.traffic): a lane each way along every road piece, kept to the left, curving across junctions,
// slowing for whatever's in front of them. Any car you hit comes loose from its lane and becomes a real physical car
// (carphys.js); its driver brakes, honks, waits, then steers back to the road and carries on, unless it's too wrecked
// or stuck, in which case it's quietly towed away once you're out of sight.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SPEC, initBody, stepCar, worldContacts, carContact, contactAt, dent, undent, poseCar, makeFX } from './carphys.js';

// [model, type, how common]. The colours in the reference picture are the common ones
const VEHICLES = [
  ['estate_red', 'estate', 2], ['estate_green', 'estate', 2], ['estate_blue', 'estate', 1], ['estate_grey', 'estate', 1],
  ['saloon_blue', 'saloon', 2], ['saloon_black', 'saloon', 2], ['saloon_red', 'saloon', 1],
  ['hatch_yellow', 'hatch', 2], ['hatch_green', 'hatch', 2], ['hatch_red', 'hatch', 1],
  ['van_blue', 'van', 2], ['van_beige', 'van', 2], ['van_grey', 'van', 1], ['van_silver', 'van', 1],
];
const TREES = ['tree19', 'tree20', 'tree21', 'tree22', 'tree23', 'tree24', 'tree25', 'tree26', 'tree17', 'tree18', 'tree27', 'tree19', 'tree22', 'tree29', 'tree31', 'tree34'];

function fixMat(m, prep) { if (m.map) { m.map.magFilter = THREE.NearestFilter; m.map.minFilter = THREE.NearestFilter; m.map.colorSpace = THREE.SRGBColorSpace; } m.roughness = 0.75; m.metalness = 0; if (prep) prep(m); }
async function loadTreeSet(base, names, prep) {
  const L = new GLTFLoader(), out = {};
  await Promise.all([...new Set(names)].map(async (n) => {
    const g = await L.loadAsync(`${base}trees/${n}.glb`); let mesh = null; g.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
    const m = mesh.material; if (m.map) { m.map.magFilter = THREE.NearestFilter; m.map.colorSpace = THREE.SRGBColorSpace; }
    if (prep) prep(m); out[n] = mesh;
  }));
  return out;
}
async function loadCars(base, prep) {
  const L = new GLTFLoader(), out = {};
  await Promise.all(VEHICLES.map(async ([n]) => {
    const g = await L.loadAsync(`${base}vehicles/${n}.glb`); g.scene.updateMatrixWorld(true);
    let body = null; const wheels = [];
    // (the pack's material comes through as glass, transmission 1, which renders dark: use a plain one)
    const mats = new Map(), plain = (m) => { if (!mats.has(m)) { const n = new THREE.MeshStandardMaterial({ map: m.map, roughness: 0.75, metalness: 0 }); fixMat(n, prep); mats.set(m, n); } return mats.get(m); };
    g.scene.traverse((o) => { if (!o.isMesh) return; o.material = plain(o.material); if (o.name.startsWith('wheel')) wheels.push(o); else body = o; });
    out[n] = { body, wheels: wheels.map((w) => { w.geometry.computeBoundingBox(); const bb = w.geometry.boundingBox; return { geo: w.geometry, mat: w.material, x: w.position.x, y: w.position.y, z: w.position.z, r: (bb.max.y - bb.min.y) / 2, front: w.position.z > 0 }; }) };
  }));
  return out;
}

// ------------------------------------------------------------------ trees: the street trees from the map, as real trees
export async function loadTrees(base, prep) { return loadTreeSet(base, TREES, (m) => { m.alphaTest = 0.5; m.side = THREE.DoubleSide; m.roughness = 0.9; prep && prep(m); }); }
export function placeTrees(scene, S, kit, PAVE) {
  const g = new THREE.Group(); g.name = 'Trees';
  for (const p of S.props) {
    if (p.k !== 'tree') continue;
    const name = TREES[p.v % TREES.length], m = kit[name]; if (!m) continue;
    const t = new THREE.Mesh(m.geometry, m.material), s = (7.5 + (p.v % 37) / 10) / 12.5;
    t.position.set(p.x, PAVE, p.z); t.rotation.y = (p.v * 2.4) % 6.28; t.scale.setScalar(s); t.castShadow = true; t.receiveShadow = true;
    g.add(t);
  }
  scene.add(g); return g;
}

// ------------------------------------------------------------------ traffic
// env: solid(x, z, floor) for walls, ground(x, z) for the height underfoot, grip() for wet roads, sound (carsound.js)
export async function makeTraffic({ scene, S, base, prep, count = 44, NIGHT, env }) {
  const T = S.traffic; if (!T || !T.edges.length) return null;
  const kit = await loadCars(base, prep);
  const fx = makeFX(scene, env.ground);
  // lanes: one each way along every road piece
  const lanes = [], out = T.nodes.map(() => []);
  for (const [ei, e] of T.edges.entries()) for (const [pts, from, to] of [[e.f, e.a, e.b], [e.r, e.b, e.a]]) {
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const lane = { pts, cum, len: cum[cum.length - 1], from, to, edge: ei, vmax: e.w > 9 ? 9.5 : e.w > 6.5 ? 7.5 : 5.5 };
    lanes.push(lane); out[from].push(lane);
  }
  // junctions: lanes stop at the edge of the crossing (half the widest road there, plus a bit), not in its middle
  // (a sharp bend, where the two lanes' ends cross, counts as a small junction)
  const sharp = T.nodes.map((_, i) => {
    if (out[i].length !== 2) return false;
    const [a, b] = out[i].map((l) => Math.atan2(l.pts[1][0] - l.pts[0][0], l.pts[1][1] - l.pts[0][1]));
    return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 2.3;
  });
  const jr = T.nodes.map((_, i) => out[i].length >= 3 ? Math.max(...out[i].map((l) => T.edges[l.edge].w)) / 2 + 1.2 : sharp[i] ? 2.6 : 0);
  for (const l of lanes) { l.b = Math.min(jr[l.from], l.len * 0.4); l.e = Math.max(l.b + 0.5, l.len - Math.min(jr[l.to], l.len * 0.4)); }
  const at = (lane, s) => { // position and direction along a lane
    s = Math.max(0, Math.min(lane.len, s)); let i = 1; while (i < lane.cum.length - 1 && lane.cum[i] < s) i++;
    const a = lane.pts[i - 1], b = lane.pts[i], t = (s - lane.cum[i - 1]) / ((lane.cum[i] - lane.cum[i - 1]) || 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])];
  };
  const pickNext = (lane) => {
    const opts = out[lane.to].filter((l) => l.edge !== lane.edge && l.len > 3);
    return opts.length ? opts[Math.floor(Math.random() * opts.length)] : out[lane.to].find((l) => l.edge === lane.edge) || lane;
  };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // the nearest lane going roughly the way you're facing
  function nearestLane(x, z, h) {
    let best = null;
    for (const lane of lanes) for (let i = 1; i < lane.pts.length; i++) {
      const [ax, az] = lane.pts[i - 1], [bx, bz] = lane.pts[i], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
      if (d > 25) continue;
      const turn = Math.abs(wrap(Math.atan2(dx, dz) - h)), score = d + turn * 4;
      if (!best || score < best.score) best = { lane, s: lane.cum[i - 1] + Math.sqrt(L2) * t, d, turn, score };
    }
    return best;
  }
  // headlights and tail lights, on after dark
  const head = new THREE.MeshBasicMaterial({ color: 0xfff1c8, toneMapped: false }), tail = new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false });
  const lightGeo = new THREE.PlaneGeometry(0.26, 0.14);
  const pool = VEHICLES.flatMap(([n, t, w]) => Array(w).fill([n, t]));
  const cars = [];
  const weight = (l) => l.len * (l.vmax > 9 ? 2.2 : l.vmax > 7 ? 1.3 : 0.6), total = lanes.reduce((a, l) => a + weight(l), 0);
  const randomLane = () => { let r = Math.random() * total; for (const l of lanes) { const w = weight(l); if (r < w) return [l, l.b + (r / w) * (l.e - l.b)]; r -= w; } return [lanes[0], lanes[0].b]; };
  function build(n, type) {
    const k = kit[n]; if (!k) return null;
    const root = new THREE.Group(), tilt = new THREE.Group(), body = new THREE.Mesh(k.body.geometry, k.body.material);
    body.castShadow = true; body.receiveShadow = true; tilt.add(body); root.add(tilt);
    const wheels = k.wheels.map((w) => { const m = new THREE.Mesh(w.geo, w.mat); m.position.set(w.x, w.y, w.z); m.userData.front = w.front; m.castShadow = true; root.add(m); return m; });
    const bb = new THREE.Box3().setFromObject(body), len = bb.max.z - bb.min.z, track = Math.max(...k.wheels.map((w) => Math.abs(w.x))) * 2;
    const wid = Math.min(bb.max.x - bb.min.x, track + 0.4), hgt = bb.max.y - bb.min.y;
    const lights = new THREE.Group();
    for (const sx of [-1, 1]) {
      const h = new THREE.Mesh(lightGeo, head); h.position.set(sx * wid * 0.33, hgt * 0.4, bb.max.z + 0.02); lights.add(h);
      const t = new THREE.Mesh(lightGeo, tail); t.position.set(sx * wid * 0.35, hgt * 0.45, bb.min.z - 0.02); t.rotation.y = Math.PI; lights.add(t);
    }
    tilt.add(lights); lights.visible = false;
    const c = { root, tilt, body, wheels, lights, kitGeo: k.body.geometry, type, lane: null, s: 0, v: 0, len, wid, conn: null, stuck: 0, ghost: 0, honk: 0, x: 0, z: 0, h: 0, mode: 'lane', state: null, t: 0 };
    initBody(c, SPEC[type], { wheels: k.wheels });
    { const bb = new THREE.Box3().setFromObject(root); c.top = bb.max.y; c.deck = Math.max(0.75, bb.max.y * 0.62); }   // roof, and bonnet / boot, for standing on
    return c;
  }
  for (let i = 0; i < count; i++) {
    const [n, type] = pool[Math.floor(Math.random() * pool.length)], c = build(n, type); if (!c) continue;
    let [lane, s] = randomLane();
    for (let k = 0; k < 30; k++) { const [x, z] = at(lane, s); if (!cars.some((o) => o.lane && (() => { const [ox, oz] = at(o.lane, o.s); return Math.hypot(ox - x, oz - z) < 10; })())) break; [lane, s] = randomLane(); }
    c.lane = lane; c.s = s;
    cars.push(c); scene.add(c.root);
  }
  // parked cars from the photo lap (build.py 'lap' list): handbrake on, there until someone moves them
  for (const d of (S.lap || []).filter((d) => d.k === 'car')) {
    const type = d.m.split('_')[0], c = build(d.m, type); if (!c) continue;
    Object.assign(c, { mode: 'free', state: 'parked', x: d.x, z: d.z, h: d.r, y: 0 });
    c.root.position.set(d.x, 0, d.z); c.root.rotation.y = d.r;
    cars.push(c); scene.add(c.root);
  }
  const conflictsAt = new Set(T.nodes.map((_, i) => i).filter((i) => out[i].length >= 3 || sharp[i])); // junctions and sharp bends
  function makeConn(lane, next) {
    const p0 = at(lane, lane.e), p2 = at(next, next.b), n = T.nodes[lane.to];
    const len = Math.hypot(n[0] - p0[0], n[1] - p0[1]) + Math.hypot(p2[0] - n[0], p2[1] - n[1]), pts = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, u = 1 - t; pts.push([u * u * p0[0] + 2 * u * t * n[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * n[1] + t * t * p2[1]]); }
    return { p0, p1: n, p2, t: 0, len: Math.max(0.5, len), next, node: lane.to, pts };
  }
  // may this car go into the junction now? Not while anyone already in it is on a path that crosses ours, or any
  // car (waiting, stopped, knocked sideways) is sitting in our way
  function clearToGo(c, conn) {
    // don't block the box: there must be room for the whole car where we come out, and no one else already turning into it
    const nx0 = conn.next;
    for (const o of cars) {
      if (o === c || o.mode !== 'lane') continue;
      if (!o.conn && o.lane === nx0 && o.s < nx0.b + (o.len + c.len) / 2 + 1.2) return false;
      if (o.conn && o.conn.next === nx0) return false;
    }
    if (!conflictsAt.has(conn.node)) return true;
    const [nx, nz] = conn.p1;
    for (const o of cars) {
      if (o === c || Math.abs(o.x - nx) > 26 || Math.abs(o.z - nz) > 26) continue;
      if (o.mode === 'lane' && o.conn && o.conn.node === conn.node) {
        const from = Math.floor(o.conn.t * 12);
        for (let i = from; i < o.conn.pts.length; i++) for (const q of conn.pts) if (Math.hypot(o.conn.pts[i][0] - q[0], o.conn.pts[i][1] - q[1]) < 3.2) return false;
        continue;
      }
      if (o.mode === 'lane' && o.lane === c.lane) continue; // (the car in front: we just follow it)
      const ox = Math.sin(o.h) * o.len * 0.42, oz = Math.cos(o.h) * o.len * 0.42, r = (o.wid + c.wid) / 2 + 0.25;
      for (const k of [0, 1, -1]) for (const q of conn.pts.slice(1)) if (Math.hypot(o.x + ox * k - q[0], o.z + oz * k - q[1]) < r) return false;
    }
    return true;
  }
  // do two cars' boxes overlap? (separating axes)
  function overlap(a, b) {
    const A = [Math.sin(a.h), Math.cos(a.h)], B = [Math.sin(b.h), Math.cos(b.h)], dx = b.x - a.x, dz = b.z - a.z;
    const ha = [a.len / 2 - 0.1, a.wid / 2 - 0.05], hb = [b.len / 2 - 0.1, b.wid / 2 - 0.05];
    const axA = [[A[0], A[1]], [A[1], -A[0]]], axB = [[B[0], B[1]], [B[1], -B[0]]];
    for (const [ux, uz] of [...axA, ...axB]) {
      const ra = ha[0] * Math.abs(axA[0][0] * ux + axA[0][1] * uz) + ha[1] * Math.abs(axA[1][0] * ux + axA[1][1] * uz);
      const rb = hb[0] * Math.abs(axB[0][0] * ux + axB[0][1] * uz) + hb[1] * Math.abs(axB[1][0] * ux + axB[1][1] * uz);
      if (Math.abs(dx * ux + dz * uz) > ra + rb) return false;
    }
    return true;
  }
  const place = (c) => {
    let x, z, h;
    if (c.conn) { // a quadratic curve across the junction
      const { p0, p1, p2 } = c.conn, t = c.conn.t, u = 1 - t;
      x = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0]; z = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1];
      const dx = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]), dz = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]); h = Math.atan2(dx, dz);
    } else [x, z, h] = at(c.lane, c.s);
    c.x = x; c.z = z; c.h = h;
  };
  cars.forEach((c) => { if (c.lane) place(c); c.y = env.ground(c.x, c.z); }); // (parked cars are already where they are)

  // ---- coming loose: hit a car in its lane and it becomes a physical car
  function loosen(c) {
    if (c.mode !== 'lane') return;
    c.mode = 'free'; c.state = 'knocked'; c.t = 0; c.conn = null;
    c.vx = Math.sin(c.h) * c.v; c.vz = Math.cos(c.h) * c.v; c.w = c.lw || 0;
  }
  function rejoin(c, near) {
    c.mode = 'lane'; c.state = null; c.lane = near.lane; c.s = Math.max(near.lane.b, Math.min(near.lane.e - 0.1, near.s)); c.conn = null; c.v = Math.max(0, c.u); c.stuck = 0; c.ghost = 0;
  }
  function respawn(c, player) {
    undent(c);
    for (let k = 0; k < 20; k++) {
      const [lane, s] = randomLane(), [x, z] = at(lane, s);
      if (player && Math.hypot(x - player.x, z - player.z) < 70) continue;
      if (cars.some((o) => o !== c && Math.hypot(o.x - x, o.z - z) < 8)) continue;
      Object.assign(c, { mode: 'lane', state: null, lane, s, conn: null, v: 0, vx: 0, vz: 0, w: 0, stuck: 0, ghost: 0, held: 0, plan: null, backing: 0, mutual: 0 }); place(c); c.y = env.ground(c.x, c.z);
      return;
    }
  }
  // ---- the driver of a car that's been knocked out of its lane
  function brain(c, dt, player) {
    c.t += dt;
    const speed = Math.hypot(c.vx, c.vz), far = player ? Math.hypot(c.x - player.x, c.z - player.z) : 99;
    if (c.state === 'parked') return { thr: 0, steer: 0, hand: true };             // (where you left it)
    if (c.state === 'wreck') { if (far > 70) respawn(c, player); return { thr: 0, steer: 0, brake: 1 }; }
    if (c.state === 'knocked') {
      if (c.t > 0.5 && !c.honked) { c.honked = true; env.sound?.horn(Math.max(0, 0.5 - far / 80), c.type === 'van' ? 0.85 : 1.05); }
      if (speed < 0.3 && c.t > 1) { c.state = c.hp > 0 ? 'resting' : 'wreck'; c.t = 0; c.honked = false; }
      return { thr: 0, steer: 0, brake: 0.6 };
    }
    if (c.state === 'resting') {
      if (c.t > 2.5 + Math.random() * 0.02) { c.state = 'recover'; c.t = 0; c.rev = 0; c.slow = 0; }
      return { thr: 0, steer: 0, brake: 1 };
    }
    // recover: steer back to the nearest lane, reversing out if we're nose to a wall or facing the wrong way
    if (c.t > 25 || c.hp <= 0) { c.state = 'wreck'; return { thr: 0, steer: 0, brake: 1 }; }
    if (!c.near || (c.t % 0.5) < dt) c.near = nearestLane(c.x, c.z, c.h);
    const near = c.near; if (!near) { c.state = 'wreck'; return { thr: 0, steer: 0, brake: 1 }; }
    if (near.d < 1.1 && near.turn < 0.35) {
      const [jx, jz] = at(near.lane, near.s);
      if (!cars.some((o) => o !== c && o.mode === 'lane' && Math.hypot(o.x - jx, o.z - jz) < 7)) { rejoin(c, near); return null; }
      return { thr: 0, steer: 0, brake: 1 }; // (let the traffic by first)
    }
    const [tx, tz] = at(near.lane, near.s + 7), diff = wrap(Math.atan2(tx - c.x, tz - c.z) - c.h);
    if (c.rev > 0) { c.rev -= dt; return { thr: -0.6, steer: Math.max(-1, Math.min(1, diff * 2.5)) }; }
    if (Math.abs(diff) > 2.2 && near.d < 6) { c.rev = 1.4; }
    if (speed < 0.3) { c.slow += dt; if (c.slow > 1.5) { c.rev = 1.2; c.slow = 0; } } else c.slow = 0;
    return { thr: 0.55 * (1 - Math.min(0.6, Math.abs(diff) * 0.5)), steer: -Math.max(-1, Math.min(1, diff * 2.5)) };
  }
  // ---- what a crash does: crumples, sparks, noise, a shake if it's you
  function impact(c, hit, player, isPlayer) {
    if (!hit || hit.dv < 1.2) return;
    const far = player ? Math.hypot(hit.px - player.x, hit.pz - player.z) : 0;
    if (hit.dv > 2.5 && ((c.dentT || 0) <= 0 || hit.dv > (c.lastDv || 0) * 1.5)) { dent(c, hit.px, hit.pz, hit.nx, hit.nz, hit.dv); c.dentT = 0.3; c.lastDv = hit.dv; } // (one crunch per crash, not one per frame of it)
    if (hit.dv > 3 || hit.slide > 4) fx.sparks(hit.px, c.y + 0.4, hit.pz, Math.min(18, 4 + hit.dv * 1.5));
    if ((c.crashT || 0) <= 0) { env.sound?.crash(hit.dv, isPlayer ? 0 : far); c.crashT = 0.18; }
    else if (hit.slide > 3 && isPlayer) env.sound?.scrape(hit.slide / 10);
    if (isPlayer) shake = Math.max(shake, Math.min(0.5, hit.dv * 0.04));
  }
  let shake = 0; const stats = { respawned: 0 };
  // could you see this car? (near you, or in front of the camera)
  const frus = new THREE.Frustum(), pm = new THREE.Matrix4(), pt = new THREE.Vector3();
  function seen(c, player) {
    if (player && Math.hypot(c.x - player.x, c.z - player.z) < 12) return true;
    const cam = env.camera; if (!cam) return false;
    cam.updateMatrixWorld(); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frus.setFromProjectionMatrix(pm);
    return frus.containsPoint(pt.set(c.x, (c.y || 0) + 0.8, c.z)) && cam.position.distanceTo(pt) < 160;
  }
  const lastMark = new Map();

  function update(dt, player, crowd, ctl) {
    const night = NIGHT ? NIGHT.uLit.value > 0.35 : false;
    shake = Math.max(0, shake - dt * 1.5);
    // ---- the lane cars
    for (const c of cars) {
      c.crashT = (c.crashT || 0) - dt; c.dentT = (c.dentT || 0) - dt;
      if (c.mode !== 'lane') continue;
      c.lights.visible = night;
      const fx0 = Math.sin(c.h), fz0 = Math.cos(c.h);
      // what's ahead: other cars, you, people crossing
      let gap = 99, by = null;
      const look = (x, z, r, car) => { const dx = x - c.x, dz = z - c.z, ah = dx * fx0 + dz * fz0; if (ah <= 0 || ah > 18) return; const side = Math.abs(dx * fz0 - dz * fx0); if (side < r) { const g = ah - c.len / 2 - (car ? car.len / 2 : 0.4); if (g < gap) { gap = g; by = car || 'person'; } } };
      if (c.ghost <= 0) for (const o of cars) if (o !== c && Math.abs(o.x - c.x) < 22 && Math.abs(o.z - c.z) < 22) {
        look(o.x, o.z, (o.wid + c.wid) / 2 + 0.2, o);
        const ox = Math.sin(o.h) * o.len * 0.42, oz = Math.cos(o.h) * o.len * 0.42;
        for (const k of [1, -1]) { const px = o.x + ox * k, pz = o.z + oz * k, dx = px - c.x, dz = pz - c.z, ah = dx * fx0 + dz * fz0;
          if (ah > 0 && ah < 18 && Math.abs(dx * fz0 - dz * fx0) < c.wid / 2 + 0.55) { const g = ah - c.len / 2 - 0.3; if (g < gap) { gap = g; by = o; } } }
      }
      if (player && !ctl?.car && !player.ride && !(player.y > (c.root?.position.y || 0) + 1.2)) look(player.x, player.z, c.wid / 2 + 0.6, null);   // (not if you're up on a car)
      if (crowd) for (const p of crowd) if (Math.abs(p.x - c.x) < 18 && Math.abs(p.z - c.z) < 18) look(p.x, p.z, c.wid / 2 + 0.5, null);
      const toEnd = c.conn ? 99 : c.lane.e - c.s;
      let want = c.lane.vmax;
      if (toEnd < 14) want = Math.min(want, 3 + toEnd * 0.45);       // ease off into the junction
      if (gap < 12) want = Math.min(want, Math.max(0, (gap - 1.5) * 0.9));
      let hold = false;
      if (!c.conn && toEnd < 16) {
        if (!c.plan || c.plan.lane !== c.lane) c.plan = { lane: c.lane, conn: makeConn(c.lane, pickNext(c.lane)) };
        c.held = c.held || 0;
        if (!clearToGo(c, c.plan.conn) && c.held < 20) { hold = true; want = Math.min(want, Math.max(0, (toEnd - 0.4) * 0.9)); }
        // someone turning across the front of our stop line: stop short, so we're not in their way
        if (conflictsAt.has(c.lane.to)) {
          const [sx, sz, sh] = at(c.lane, c.lane.e), nx = sx + Math.sin(sh) * c.len / 2, nz = sz + Math.cos(sh) * c.len / 2;
          for (const o of cars) {
            if (o === c || o.mode !== 'lane' || !o.conn || o.conn.node !== c.lane.to) continue;
            if (o.conn.pts.slice(Math.floor(o.conn.t * 12)).some(([px, pz]) => Math.hypot(px - nx, pz - nz) < o.wid / 2 + 1.1)) { hold = true; want = Math.min(want, Math.max(0, (toEnd - 2.6) * 0.9)); break; }
          }
        }
      }
      // two cars each waiting for the other: the one queueing backs up a little
      const other = by && by !== 'person' && by.mode === 'lane' ? by : null;
      if (other && other.why && other.why[1] === cars.indexOf(c) && c.v < 0.05 && !c.conn) c.mutual = (c.mutual || 0) + dt; else if (!c.backing) c.mutual = 0;
      if (c.mutual > 2.5 && !c.backing && c.s > c.lane.b + 2) { c.backing = 2.4; c.mutual = 0; }
      if (c.backing > 0) { want = 0; c.v = -1.3; }
      const v0 = c.v;
      if (!(c.backing > 0)) c.v += Math.max(-7 * dt, Math.min(2.2 * dt, want - c.v));     // brake hard, pull away gently
      if (c.backing > 0) { c.backing -= 1.3 * dt; if (c.s <= c.lane.b + 0.2 || c.backing <= 0) { c.backing = 0; c.v = 0; } }
      else if (c.v < 0.05) {
        c.v = 0;
        if (by && by !== 'person') {
          if (by.mode === 'lane') c.stuck += dt;                       // two cars nose to nose at a junction: one goes
          else { c.honk -= dt; if (c.honk <= 0) { c.honk = 2.5 + Math.random() * 3; env.sound?.horn(Math.max(0, 0.4 - Math.hypot(c.x - player.x, c.z - player.z) / 70), c.type === 'van' ? 0.85 : 1.05); }
            if (by.mode === 'free' && (by.state === 'wreck' || by.state === 'parked')) c.stuck += dt * 0.4; } // (towed off, out of sight, if it can't get by)
        }
      } else c.stuck = 0;
      // jammed nose to nose: quietly take one away if you can't see it; only as a last resort let it squeeze past
      if ((c.stuck > 6 || c.held > 15) && !seen(c, player)) { respawn(c, player); stats.respawned++; continue; }
      c.ghost -= dt;
      c.why = hold ? ['hold', c.plan && c.plan.conn.node] : gap < 3 ? ['gap', by === 'person' ? 'p' : cars.indexOf(by)] : null;
      const d = c.v * dt, h0 = c.h, was = { s: c.s, lane: c.lane, conn: c.conn, t: c.conn && c.conn.t, plan: c.plan, x: c.x, z: c.z, h: c.h };
      if (c.conn) { c.conn.t += d / c.conn.len; if (c.conn.t >= 1) { c.lane = c.conn.next; c.s = c.lane.b; c.conn = null; } }
      else { c.s += d; if (c.s >= c.lane.e) {
        const conn = c.plan && c.plan.lane === c.lane ? c.plan.conn : makeConn(c.lane, pickNext(c.lane));
        if (hold || (!clearToGo(c, conn) && c.held < 20)) { c.s = c.lane.e - 0.01; c.v = 0; c.held += dt; } // (wait your turn)
        else { c.conn = { ...conn, t: 0 }; c.plan = null; c.held = 0; }
      } }
      if (hold && c.v < 0.1) c.held += dt;
      place(c);
      // the hard rule: never drive into another car's space (if we're already overlapping, we may move away)
      if (d !== 0 && c.ghost <= 0) for (const o of cars) {
        if (o === c || Math.abs(o.x - c.x) > 7 || Math.abs(o.z - c.z) > 7 || !overlap(c, o)) continue;
        const nx = c.x, nz = c.z, nh = c.h; Object.assign(c, { x: was.x, z: was.z, h: was.h });
        const before = overlap(c, o); Object.assign(c, { x: nx, z: nz, h: nh });
        if (before && Math.hypot(nx - o.x, nz - o.z) > Math.hypot(was.x - o.x, was.z - o.z)) continue;
        c.s = was.s; c.lane = was.lane; c.conn = was.conn; if (was.conn) was.conn.t = was.t; c.plan = was.plan; place(c);
        c.v = 0; c.backing = 0; c.why = ['hard', cars.indexOf(o)]; if (o.mode === 'lane') c.stuck += dt; break;
      }
      c.lw = dt > 0 ? wrap(c.h - h0) / dt : 0;
      c.vx = Math.sin(c.h) * c.v; c.vz = Math.cos(c.h) * c.v; c.w = c.lw; c.u = c.v;
      c.ax += ((c.v - v0) / Math.max(dt, 1e-3) - c.ax) * Math.min(1, dt * 6); c.ay += (c.v * c.lw - c.ay) * Math.min(1, dt * 6);
      c.delta = Math.max(-0.5, Math.min(0.5, Math.atan((c.lw * c.L) / Math.max(1, c.v)))); c.spin += (c.v / c.r) * dt;
    }
    // ---- the physical cars: yours and any that have been knocked loose
    const phys = cars.filter((c) => c.mode !== 'lane');
    const ctlOf = new Map();
    for (const c of phys) {
      if (c.mode === 'player') ctlOf.set(c, ctl || { thr: 0, steer: 0, hand: false });
      else { const k = brain(c, dt, player); if (k) ctlOf.set(c, k); }
    }
    const best = new Map();
    const note = (c, hit) => { if (hit && (!best.has(c) || hit.dv > best.get(c).dv)) best.set(c, hit); };
    const n = Math.min(6, Math.ceil(dt / 0.0085)), h = dt / n;
    for (let k = 0; k < n; k++) {
      for (const c of phys) { if (c.mode === 'lane') continue; stepCar(c, ctlOf.get(c) || { thr: 0, steer: 0 }, h, env); note(c, worldContacts(c, env)); if (env.posts) note(c, env.posts.bodyHits(c, contactAt)); }
      for (const a of phys) {
        if (a.mode === 'lane') continue;
        for (const b of cars) {
          if (b === a || (b.mode !== 'lane' && cars.indexOf(b) < cars.indexOf(a)) || (b.mode === 'lane' && b.ghost > 0)) continue;
          const r = (a.len + b.len) / 2 + 0.5; if (Math.abs(a.x - b.x) > r || Math.abs(a.z - b.z) > r) continue;
          // a quick look before loosening a lane car: are they really touching?
          if (b.mode === 'lane') { const probe = { ...b, m: 1e9, I: 1e12 }, hit = carContact({ ...a }, probe); if (!hit) continue; loosen(b); if (!phys.includes(b)) phys.push(b); ctlOf.set(b, { thr: 0, steer: 0, brake: 0.6 }); }
          const hit = carContact(a, b); if (!hit) continue;
          note(a, hit); note(b, { ...hit, nx: -hit.nx, nz: -hit.nz });
          if (b.mode === 'free' && b.state !== 'parked' && b.state !== 'wreck' && hit.dv > 0.6) { b.state = 'knocked'; b.t = 0; }
          if (a.mode === 'free' && a.state !== 'parked' && a.state !== 'wreck' && hit.dv > 0.6) { a.state = 'knocked'; a.t = 0; }
        }
      }
    }
    for (const [c, hit] of best) impact(c, hit, player, c.mode === 'player');
    // ---- people (and you, on foot) get out of the way
    const dodge = (p, c, self) => {
      const sh = Math.sin(c.h), ch = Math.cos(c.h), sp = Math.hypot(c.vx, c.vz);
      const ahead = sp > 1 ? Math.min(2.5, sp * 0.35) : 0, dx = p.x - c.x, dz = p.z - c.z;
      const lz = dx * sh + dz * ch, lx = dx * ch - dz * sh, hl = c.len / 2 + 0.35, hw = c.wid / 2 + 0.4;
      if (lz < -hl || lz > hl + ahead || Math.abs(lx) > hw) return;
      if (sp < 0.5 && Math.abs(lz) > hl - 0.1 && Math.abs(lx) > hw - 0.1) return;
      const side = lx >= 0 ? 1 : -1;
      for (const sd of [side, -side]) { // jump to whichever side is clear
        const nx = c.x + ch * sd * (hw + 0.15) + sh * lz, nz = c.z - sh * sd * (hw + 0.15) + ch * lz;
        if (!env.solid(nx, nz, c.y)) { const k = self ? 1 : Math.min(1, dt * 14); p.x += (nx - p.x) * k; p.z += (nz - p.z) * k; if (!self) { p.h = Math.atan2(nx - c.x, nz - c.z); p.wait = Math.max(p.wait || 0, 0.8); if (!(p.rollT > 0) && sp > 3) { p.dive = true; p.rollT = 1.6; } } return; }
      }
    };
    for (const c of phys) {
      if (Math.hypot(c.vx, c.vz) < 0.3) continue;
      if (crowd) for (const p of crowd) if (Math.abs(p.x - c.x) < 7 && Math.abs(p.z - c.z) < 7) dodge(p, c, false);
    }
    // ---- tyre marks, tyre smoke, a smoking engine
    for (const c of phys) {
      const sh = Math.sin(c.h), ch = Math.cos(c.h), sp = Math.hypot(c.vx, c.vz);
      const fw = c.spec.drive === 'f', rear = c.slipR > 2.4 || (c.locked && sp > 3) || (c.wheelspin && !fw), front = c.slipF > 3.4 || c.brakeLock || (c.wheelspin && fw);
      let st = lastMark.get(c); if (!st) { st = {}; lastMark.set(c, st); }
      for (const w of c.wheels) {
        const wx = c.x + sh * w.position.z + ch * w.position.x, wz = c.z + ch * w.position.z - sh * w.position.x, isF = w.userData.front;
        fx.mark(w.uuid, wx, wz, (isF ? front : rear) && sp > 1.5, st);
        if (!isF && (c.slipR > 4.5 || (c.wheelspin && !fw && sp < 9) || (c.locked && sp > 6)) && Math.random() < dt * 30) fx.smoke(wx, c.y + 0.15, wz, 0.9, 0, c.vx, c.vz);
        if (isF && c.wheelspin && c.spec.drive === 'f' && sp < 9 && Math.random() < dt * 30) fx.smoke(wx, c.y + 0.15, wz, 0.9, 0, c.vx, c.vz);
      }
      if (c.hp < 45 && Math.random() < dt * (c.hp < 15 ? 14 : 6)) fx.smoke(c.x + sh * c.len * 0.38, c.y + 1.0, c.z + ch * c.len * 0.38, 0.7, c.hp < 15 ? 1 : 0.3);
    }
    // ---- everything sits on the ground, wheels turning
    for (const c of cars) {
      if (c.mode !== 'lane') c.lights.visible = night && c.state !== 'parked' && c.state !== 'wreck';
      if (player && c.mode === 'lane' && Math.max(Math.abs(c.x - player.x), Math.abs(c.z - player.z)) > 160) { c.root.position.set(c.x, c.y, c.z); c.root.rotation.y = c.h; continue; }
      poseCar(c, dt, env);
    }
    fx.update(dt, env.camera, env.renderer);
  }
  // the car under a point, and how high its top is there: the roof over the middle, the bonnet and boot at the ends
  function surface(x, z, pad = 0) {
    let best = null;
    for (const c of cars) {
      const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > 30 || !c.top) continue;
      const fx0 = Math.sin(c.h), fz0 = Math.cos(c.h), a = dx * fx0 + dz * fz0, s2 = dx * fz0 - dz * fx0;
      if (Math.abs(a) > c.len / 2 + pad || Math.abs(s2) > c.wid / 2 + pad) continue;
      const mid = c.type === 'van' ? a < c.len / 2 - 0.9 : a < c.len * 0.22 && a > (c.type === 'estate' ? -c.len / 2 + 0.35 : c.type === 'hatch' ? -c.len / 2 + 0.45 : -c.len * 0.3);
      const y = (c.root ? c.root.position.y : c.y || 0) + (mid ? c.top : c.deck);
      if (!best || y > best.y) best = { c, y, a, s: s2 };
    }
    return best;
  }
  // is a point inside a car (with a little room)? for walking into them
  function hits(x, z, skip) {
    for (const c of cars) {
      if (c === skip) continue;
      const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > 30) continue;
      const fx0 = Math.sin(c.h), fz0 = Math.cos(c.h), a = dx * fx0 + dz * fz0, s = dx * fz0 - dz * fx0;
      if (Math.abs(a) < c.len / 2 + 0.25 && Math.abs(s) < c.wid / 2 + 0.25) return true;
    }
    return false;
  }
  return { cars, update, hits, surface, loosen, stats, fx, get shake() { return shake; }, set shake(v) { shake = v; } };
}
