// Traffic and trees from the PSX packs (vehicles: car in three colours, pickup, van, truck; trees and bushes).
// Cars drive the road network detail_build.py writes into scene.json (S.traffic): every road piece has a lane each
// way, kept to the left. At the end of a piece they pick another road out of the junction (no U-turns unless it's a
// dead end) and curve across to it. They slow for junctions and for whatever's in front of them, you included.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const VEHICLES = [['car_red', 1.07, 3], ['car_blue', 1.07, 3], ['car_yellow', 1.07, 2], ['van', 0.84, 2], ['pickup', 0.84, 1], ['truck', 0.83, 1]];
const TREES = ['tree19', 'tree20', 'tree21', 'tree22', 'tree23', 'tree24', 'tree25', 'tree26', 'tree17', 'tree18', 'tree27', 'tree19', 'tree22', 'tree29', 'tree31', 'tree34'];

async function loadSet(base, dir, names, prep) {
  const L = new GLTFLoader(), out = {};
  await Promise.all([...new Set(names)].map(async (n) => {
    const g = await L.loadAsync(`${base}${dir}/${n}.glb`); let mesh = null; g.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
    const m = mesh.material; if (m.map) { m.map.magFilter = THREE.NearestFilter; m.map.colorSpace = THREE.SRGBColorSpace; }
    if (prep) prep(m);
    out[n] = mesh;
  }));
  return out;
}

// ------------------------------------------------------------------ trees: the street trees from the map, as real trees
export async function loadTrees(base, prep) { return loadSet(base, 'trees', TREES, (m) => { m.alphaTest = 0.5; m.side = THREE.DoubleSide; m.roughness = 0.9; prep && prep(m); }); }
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
export async function makeTraffic({ scene, S, base, prep, count = 44, NIGHT }) {
  const T = S.traffic; if (!T || !T.edges.length) return null;
  const kit = await loadSet(base, 'vehicles', VEHICLES.map((v) => v[0]), prep);
  // lanes: one each way along every road piece
  const lanes = [], out = T.nodes.map(() => []);
  for (const [ei, e] of T.edges.entries()) for (const [pts, from, to] of [[e.f, e.a, e.b], [e.r, e.b, e.a]]) {
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const lane = { pts, cum, len: cum[cum.length - 1], from, to, edge: ei, vmax: e.w > 9 ? 9.5 : e.w > 6.5 ? 7.5 : 5.5 };
    lanes.push(lane); out[from].push(lane);
  }
  const at = (lane, s) => { // position and direction along a lane
    s = Math.max(0, Math.min(lane.len, s)); let i = 1; while (i < lane.cum.length - 1 && lane.cum[i] < s) i++;
    const a = lane.pts[i - 1], b = lane.pts[i], t = (s - lane.cum[i - 1]) / ((lane.cum[i] - lane.cum[i - 1]) || 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])];
  };
  const pickNext = (lane) => {
    const opts = out[lane.to].filter((l) => l.edge !== lane.edge && l.len > 3);
    return opts.length ? opts[Math.floor(Math.random() * opts.length)] : out[lane.to].find((l) => l.edge === lane.edge) || lane;
  };
  // headlights and tail lights, on after dark
  const head = new THREE.MeshBasicMaterial({ color: 0xfff1c8, toneMapped: false }), tail = new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false });
  const lightGeo = new THREE.PlaneGeometry(0.28, 0.16);
  const pool = VEHICLES.flatMap(([n, s, w]) => Array(w).fill([n, s]));
  const cars = [];
  const weight = (l) => l.len * (l.vmax > 9 ? 2.2 : l.vmax > 7 ? 1.3 : 0.6), total = lanes.reduce((a, l) => a + weight(l), 0);
  for (let i = 0; i < count; i++) {
    const [n, sc] = pool[Math.floor(Math.random() * pool.length)], m = kit[n]; if (!m) continue;
    const root = new THREE.Group(), body = new THREE.Mesh(m.geometry, m.material); body.scale.setScalar(sc); body.rotation.y = Math.PI; body.castShadow = true; body.receiveShadow = true; root.add(body); // (the pack's models face -z)
    const bb = new THREE.Box3().setFromObject(body), len = bb.max.z - bb.min.z, wid = bb.max.x - bb.min.x, hgt = bb.max.y - bb.min.y;
    const lights = new THREE.Group();
    for (const sx of [-1, 1]) {
      const h = new THREE.Mesh(lightGeo, head); h.position.set(sx * wid * 0.32, hgt * 0.38, bb.max.z + 0.02); lights.add(h);
      const t = new THREE.Mesh(lightGeo, tail); t.position.set(sx * wid * 0.34, hgt * 0.42, bb.min.z - 0.02); t.rotation.y = Math.PI; lights.add(t);
    }
    root.add(lights); lights.visible = false;
    // spread them out by road length
    let r = Math.random() * total, lane = lanes[0]; for (const l of lanes) { const w = weight(l); if (r < w) { lane = l; r = r / w * l.len; break; } r -= w; }
    cars.push({ root, lights, lane, s: Math.min(r, lane.len - 1), v: 0, len, wid, conn: null, stuck: 0, ghost: 0, x: 0, z: 0, h: 0 });
    scene.add(root);
  }
  const place = (c) => {
    let x, z, h;
    if (c.conn) { // a quadratic curve across the junction
      const { p0, p1, p2 } = c.conn, t = c.conn.t, u = 1 - t;
      x = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0]; z = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1];
      const dx = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]), dz = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]); h = Math.atan2(dx, dz);
    } else [x, z, h] = at(c.lane, c.s);
    c.x = x; c.z = z; c.h = h; c.root.position.set(x, 0.02, z); c.root.rotation.y = h;
  };
  cars.forEach(place);

  function update(dt, player, crowd) {
    const night = NIGHT ? NIGHT.uLit.value > 0.35 : false;
    for (const c of cars) {
      if (c.player || c.parked) { if (c.parked) c.lights.visible = false; continue; } // (yours, or where you left it)
      c.lights.visible = night;
      const fx = Math.sin(c.h), fz = Math.cos(c.h);
      // what's ahead: other cars, you, people crossing
      let gap = 99, byCar = false;
      const look = (x, z, r, car) => { const dx = x - c.x, dz = z - c.z, ah = dx * fx + dz * fz; if (ah <= 0 || ah > 18) return; const side = Math.abs(dx * fz - dz * fx); if (side < r) { const g = ah - c.len / 2 - (car ? car.len / 2 : 0.4); if (g < gap) { gap = g; byCar = !!car; } } };
      if (c.ghost <= 0) for (const o of cars) if (o !== c && Math.abs(o.x - c.x) < 20 && Math.abs(o.z - c.z) < 20) look(o.x, o.z, (o.wid + c.wid) / 2 + 0.2, o);
      if (player) look(player.x, player.z, c.wid / 2 + 0.6, null);
      if (crowd) for (const p of crowd) if (Math.abs(p.x - c.x) < 18 && Math.abs(p.z - c.z) < 18) look(p.x, p.z, c.wid / 2 + 0.5, null);
      const toEnd = c.conn ? 99 : c.lane.len - c.s;
      let want = c.lane.vmax;
      if (toEnd < 14) want = Math.min(want, 3 + toEnd * 0.45);       // ease off into the junction
      if (gap < 12) want = Math.min(want, Math.max(0, (gap - 1.5) * 0.9));
      c.v += Math.max(-7 * dt, Math.min(2.2 * dt, want - c.v));     // brake hard, pull away gently
      if (c.v < 0.05) { c.v = 0; if (byCar) c.stuck += dt; } else c.stuck = 0;
      if (c.stuck > 4) { c.ghost = 2; c.stuck = 0; }                // two cars nose to nose at a junction: one goes
      c.ghost -= dt;
      const d = c.v * dt;
      if (c.conn) { c.conn.t += d / c.conn.len; if (c.conn.t >= 1) { c.lane = c.conn.next; c.s = 0; c.conn = null; } }
      else { c.s += d; if (c.s >= c.lane.len) {
        const next = pickNext(c.lane), p0 = at(c.lane, c.lane.len), p2 = at(next, 0), n = T.nodes[c.lane.to];
        const len = Math.hypot(n[0] - p0[0], n[1] - p0[1]) + Math.hypot(p2[0] - n[0], p2[1] - n[1]);
        c.conn = { p0, p1: n, p2, t: 0, len: Math.max(0.5, len), next };
      } }
      place(c);
    }
  }
  // is a point inside a car (with a little room)? for walking into them
  function hits(x, z, skip) {
    for (const c of cars) {
      if (c === skip) continue;
      const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > 30) continue;
      const fx = Math.sin(c.h), fz = Math.cos(c.h), a = dx * fx + dz * fz, s = dx * fz - dz * fx;
      if (Math.abs(a) < c.len / 2 + 0.25 && Math.abs(s) < c.wid / 2 + 0.25) return true;
    }
    return false;
  }
  return { cars, update, hits };
}
