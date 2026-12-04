// Litter blown and kicked about by passing cars, and the odd rat.
// The litter is one combined model (models/litter/litter.glb): one InstancedMesh per piece, so ~1500 bits of rubbish cost
// a couple of dozen draw calls. Everything sleeps until something disturbs it; only awake pieces are simulated.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// cls: how it behaves. gust = how much a passing car's wind moves it, lift = how much that wind lifts it,
// drag (air), fric (sliding on the ground), roll (rolling friction, round things), bounce, mass (for being hit)
const CLS = {
  paper: { gust: 0.12, lift: 0.55, drag: 2.4, fric: 7, roll: 7, bounce: 0.05, flutter: 7, hit: 1.0, kick: 0.7 },
  light: { gust: 0.05, lift: 0.18, drag: 0.8, fric: 4, roll: 1.4, bounce: 0.25, flutter: 1.5, hit: 1.0, kick: 1.0 },
  tiny: { gust: 0.05, lift: 0.1, drag: 1.0, fric: 3, roll: 2.5, bounce: 0.2, flutter: 1, hit: 0.9, kick: 0.6 },
  can: { gust: 0.018, lift: 0, drag: 0.2, fric: 3, roll: 0.55, bounce: 0.35, flutter: 0, hit: 1.1, kick: 1.3, clink: 'can' },
  glass: { gust: 0.008, lift: 0, drag: 0.15, fric: 3.5, roll: 0.7, bounce: 0.3, flutter: 0, hit: 1.0, kick: 1.1, clink: 'glass' },
  board: { gust: 0.022, lift: 0.25, drag: 1.0, fric: 5, roll: 5, bounce: 0.15, flutter: 2, hit: 1.0, kick: 0.6 },
  big: { gust: 0, lift: 0, drag: 0.4, fric: 6, roll: 6, bounce: 0.15, flutter: 0, hit: 1.15, kick: 0.25 },
};
// the pieces. axis: what it tumbles (or rolls) about, in its own space. round: rolls like a cylinder. up: stands upright
// until knocked, then lies on its side and rolls. snap: rest angles (PI = lands either way up, PI/2 = any face)
const KINDS = {
  napkin_a: { cls: 'paper', axis: 'x', snap: Math.PI },
  napkin_b: { cls: 'paper', axis: 'x', snap: Math.PI },
  newspaper: { cls: 'paper', axis: 'x', snap: Math.PI },
  newspaper_front: { cls: 'paper', axis: 'x', snap: Math.PI },
  newspaper_back: { cls: 'paper', axis: 'x', snap: Math.PI },
  cigarette_packet: { cls: 'light', axis: 'x', snap: Math.PI },
  cigarette_stub_large: { cls: 'tiny', axis: 'z', round: true },
  cigarette_stub_medium: { cls: 'tiny', axis: 'z', round: true },
  cigarette_stub_small: { cls: 'tiny', axis: 'z', round: true },
  coffee_cup_flat: { cls: 'light', axis: 'z', round: true },
  coffee_cup_upright: { cls: 'light', axis: 'x', snap: Math.PI / 2 },
  takeoutcup: { cls: 'light', axis: 'y', up: true, round: true },
  crushedcan: { cls: 'can', axis: 'z', round: true },
  beerbottle: { cls: 'glass', axis: 'y', up: true, round: true },
  pizzabox: { cls: 'board', axis: 'x', snap: Math.PI },
  cardboardbox: { cls: 'big', axis: 'x', snap: Math.PI / 2, shadow: true },
  trashbag: { cls: 'big', axis: 'x', snap: Math.PI / 2, shadow: true },
};
const STUB = ['cigarette_stub_large', 'cigarette_stub_medium', 'cigarette_stub_small'];
// what turns up where: [kind, weight, how many together]
const SPOTS = {
  gutter: [['crushedcan', 6, 2], ['stub', 2.5, 4], ['coffee_cup_flat', 4, 1], ['napkin_a', 2, 2], ['napkin_b', 2, 1], ['newspaper_front', 1.5, 1], ['newspaper_back', 1.2, 1],
    ['beerbottle', 3, 1], ['cigarette_packet', 2, 1], ['takeoutcup', 3, 1], ['newspaper', 1.5, 1], ['pizzabox', 1, 1], ['coffee_cup_upright', 1, 1]],
  wall: [['trashbag', 3, 2], ['cardboardbox', 1.5, 1], ['pizzabox', 1.5, 1], ['beerbottle', 2.5, 2], ['crushedcan', 2, 1], ['takeoutcup', 2, 1],
    ['coffee_cup_upright', 1.5, 1], ['newspaper', 1, 1], ['napkin_a', 1.5, 2], ['stub', 2.5, 5], ['cigarette_packet', 1, 1]],
  open: [['stub', 6, 4], ['napkin_a', 1.5, 1], ['napkin_b', 1.5, 1], ['coffee_cup_flat', 2, 1], ['cigarette_packet', 2, 1], ['crushedcan', 1.5, 1],
    ['newspaper_front', 1, 1], ['coffee_cup_upright', 0.8, 1]],
  road: [['newspaper_back', 1, 1], ['napkin_b', 2, 1], ['crushedcan', 2, 1], ['coffee_cup_flat', 1.5, 1], ['stub', 1, 2]],
  bin: [['trashbag', 3, 2], ['cardboardbox', 1, 1], ['pizzabox', 2, 1], ['takeoutcup', 2, 1], ['coffee_cup_upright', 2, 1], ['crushedcan', 2, 1],
    ['beerbottle', 1.5, 1], ['napkin_a', 2, 1], ['newspaper', 1, 1], ['stub', 1.5, 4]],
};

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (list, r) => { let s = 0; for (const e of list) s += e[1]; let v = r() * s; for (const e of list) { if (v < e[1]) return e; v -= e[1]; } return list[0]; };
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const SIDE = new THREE.Quaternion().setFromAxisAngle(AX.z, Math.PI / 2), NONE = new THREE.Quaternion();

export async function makeLitter({ scene, base, prep, S, ground: groundRaw, solid, PAVE, audio, isNight, camera }) {
  const ground = (x, z) => groundRaw(x, z) + 0.014; // (sit on top of the road paint)
  const L = new GLTFLoader();
  const [gl, rg] = await Promise.all([L.loadAsync(base + 'litter/litter.glb'), L.loadAsync(base + 'litter/rat.glb').catch(() => null)]);
  gl.scene.updateMatrixWorld(true);
  const fixMat = (m) => {
    m = m.clone(); if (m.map) { m.map.magFilter = THREE.NearestFilter; m.map.minFilter = THREE.NearestMipmapLinearFilter; m.map.colorSpace = THREE.SRGBColorSpace; }
    m.roughness = Math.max(m.roughness ?? 0.9, 0.75); m.metalness = 0; m.vertexColors = false; prep && prep(m); return m;
  };
  // one entry per kind: its parts (geometry centred on the piece's middle) and its size
  const K = {};
  for (const node of gl.scene.children) {
    const name = node.name.replace(/^lit_/, ''); if (!KINDS[name]) continue;
    const parts = []; node.traverse((o) => { if (o.isMesh) parts.push({ geo: o.geometry.clone().applyMatrix4(o.matrixWorld), mat: o.material }); });
    const bb = new THREE.Box3(); parts.forEach((p) => { p.geo.computeBoundingBox(); bb.union(p.geo.boundingBox); });
    const c = bb.getCenter(new THREE.Vector3()), h = bb.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    const SC = 1.2; // (a touch bigger than life, so it reads at PSX resolution)
    parts.forEach((p) => { p.geo.translate(-c.x, -c.y, -c.z); p.geo.scale(SC, SC, SC); p.mat = fixMat(p.mat); }); h.multiplyScalar(SC);
    const d = KINDS[name];
    const r = d.axis === 'y' ? (h.x + h.z) / 2 : d.axis === 'z' ? (h.x + h.y) / 2 : (h.y + h.z) / 2;
    K[name] = { name, ...d, C: CLS[d.cls], parts, h, r, axis: AX[d.axis], items: [] };
  }

  // ------------------------------------------------------------ scatter
  const R = rng(20261204), items = [], wallSpots = [], T0 = performance.now();
  const inMap = (x, z) => Math.abs(x) < S.half - 3 && Math.abs(z) < S.half - 3;
  const free = (x, z) => inMap(x, z) && !solid(x, z, ground(x, z));
  const isRoad = (x, z) => groundRaw(x, z) < PAVE * 0.5;
  function add(kind, x, z, opts = {}) {
    const k = K[kind]; if (!k || !free(x, z)) return;
    const up = k.up && (opts.up ?? R() < 0.4);
    const it = { k, i: k.items.length, x, z, y: 0, vx: 0, vy: 0, vz: 0, yaw: R() * Math.PI * 2, ws: 0, ang: k.snap && R() < 0.15 ? k.snap : 0, wa: 0,
      side: k.up ? !up : false, awake: false, ground: true, cell: -1, hitT: 0, snd: 0 };
    if (k.round && !k.up) it.ang = R() * Math.PI * 2;
    const g = ground(x, z); it.y = g + half(it); items.push(it); k.items.push(it);
  }
  function cluster(spot, x, z, spread, nx = 0, nz = 0) {
    const [kind, , n] = pick(SPOTS[spot], R), count = n > 1 ? 1 + Math.floor(R() * n) : 1;
    for (let j = 0; j < count; j++) {
      const name = kind === 'stub' ? STUB[Math.floor(R() * 3)] : kind, s = kind === 'stub' ? 0.45 : spread;
      let px = x + (R() - 0.5) * s * 2, pz = z + (R() - 0.5) * s * 2;
      if (K[name]?.cls === 'big') { px += nx * 0.25; pz += nz * 0.25; } // (bags and boxes sit up against the wall)
      add(name, px, pz);
    }
  }
  const DIRS = Array.from({ length: 8 }, (_, a) => [Math.cos(a * Math.PI / 4), Math.sin(a * Math.PI / 4)]);
  let spots = 0;
  for (let t = 0; t < 1300000 && spots < 9000; t++) {
    const x = (R() * 2 - 1) * (S.half - 4), z = (R() * 2 - 1) * (S.half - 4);
    if (!free(x, z)) continue;
    if (isRoad(x, z)) {
      // the gutter: road with pavement within half a metre
      let kerb = null; for (const [dx, dz] of DIRS) if (!isRoad(x + dx * 0.55, z + dz * 0.55) && free(x + dx * 0.55, z + dz * 0.55)) { kerb = [dx, dz]; break; }
      if (kerb) { if (R() < 0.85) { cluster('gutter', x + kerb[0] * 0.2, z + kerb[1] * 0.2, 0.35); spots++; } }
      else if (R() < 0.025) { cluster('road', x, z, 0.5); spots++; }
      continue;
    }
    // pavement: up against a wall, or out in the open
    let wx = 0, wz = 0, n = 0; for (const [dx, dz] of DIRS) if (solid(x + dx * 0.8, z + dz * 0.8, PAVE)) { wx += dx; wz += dz; n++; }
    if (n && n < 6) {
      const l = Math.hypot(wx, wz) || 1, nx = -wx / l, nz = -wz / l;
      wallSpots.push({ x, z, nx, nz });
      if (R() < 0.55) { cluster('wall', x, z, 0.35, -nx, -nz); spots++; }
    } else if (!n && R() < 0.09) { cluster('open', x, z, 0.6); spots++; }
  }
  for (const p of S.props) if ((p.k === 'bin' || p.k === 'wheelie' || p.k === 'bags') && R() < 0.65) {
    const m = 1 + Math.floor(R() * 3); for (let j = 0; j < m; j++) { const a = R() * Math.PI * 2, d = 0.8 + R() * 0.6; cluster('bin', p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 0.25); }
  }

  const scatterMs = Math.round(performance.now() - T0);
  // ------------------------------------------------------------ meshes
  // There's far too much rubbish to draw all of it, and you can't see a fag end 80 m away anyway: only what's within
  // VIEW metres of you is put in the instanced meshes, refreshed as you move about.
  const VIEW = 75, CAP = 1600;
  const group = new THREE.Group(); group.name = 'Litter'; scene.add(group);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Qy = new THREE.Quaternion(), Qs = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  for (const k of Object.values(K)) {
    const cap = Math.max(1, Math.min(CAP, k.items.length));
    k.meshes = k.parts.map((p) => {
      const im = new THREE.InstancedMesh(p.geo, p.mat, cap); im.count = 0; im.setColorAt(0, col.setRGB(1, 1, 1));
      im.frustumCulled = false; im.receiveShadow = true; im.castShadow = !!k.shadow; im.name = 'Litter_' + k.name; group.add(im); return im;
    });
    k.cap = cap; k.n = 0; k.shown = [];
    k.items.forEach((it) => { it.i = -1; it.g = 0.6 + R() * 0.4; it.tint = [0.95 + R() * 0.05, 0.9 + R() * 0.1]; });
  }
  let cx = 1e9, cz = 1e9;
  function refresh(x, z) {
    cx = x; cz = z;
    for (const k of Object.values(K)) { for (const it of k.shown) it.i = -1; k.shown.length = 0; k.n = 0; }
    near(x, z, VIEW, (it) => {
      const k = it.k; if (k.n >= k.cap || (it.x - x) ** 2 + (it.z - z) ** 2 > VIEW * VIEW) return;
      it.i = k.n++; k.shown.push(it); col.setRGB(it.g, it.g * it.tint[0], it.g * it.tint[1]);
      for (const im of k.meshes) im.setColorAt(it.i, col);
      write(it);
    });
    for (const k of Object.values(K)) for (const im of k.meshes) { im.count = k.n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  }
  function half(it) {
    const k = it.k; if (it.side || (k.round && !k.up)) return k.r;
    const a = it.ang, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    return k.axis === AX.x ? c * k.h.y + s * k.h.z : k.axis === AX.z ? c * k.h.y + s * k.h.x : k.h.y;
  }
  function write(it) {
    const k = it.k; if (it.i < 0) return; Qy.setFromAxisAngle(AX.y, it.yaw); Qs.setFromAxisAngle(k.axis, it.ang);
    Q.copy(Qy).multiply(it.side ? SIDE : NONE).multiply(Qs);
    M.compose(V.set(it.x, it.y, it.z), Q, ONE);
    for (const im of k.meshes) im.setMatrixAt(it.i, M);
    k.dirty = true;
  }

  // ------------------------------------------------------------ grid (4 m cells)
  const grid = new Map(), key = (x, z) => ((Math.floor(x / 4) + 128) << 8) | (Math.floor(z / 4) + 128);
  const place = (it) => { const c = key(it.x, it.z); if (c === it.cell) return; if (it.cell >= 0) { const a = grid.get(it.cell), j = a.indexOf(it); if (j >= 0) { a[j] = a[a.length - 1]; a.pop(); } } let a = grid.get(c); if (!a) grid.set(c, (a = [])); a.push(it); it.cell = c; };
  items.forEach(place);
  function near(x, z, r, fn) {
    const x0 = Math.floor((x - r) / 4), x1 = Math.floor((x + r) / 4), z0 = Math.floor((z - r) / 4), z1 = Math.floor((z + r) / 4);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const a = grid.get(((i + 128) << 8) | (j + 128)); if (a) for (let n = a.length - 1; n >= 0; n--) fn(a[n]); }
  }
  const awake = new Set();
  const wake = (it) => { if (!it.awake) { it.awake = true; awake.add(it); } };
  function knockOver(it) { if (it.k.up && !it.side) { it.side = true; it.ang = Math.random() * Math.PI * 2; } }

  // ------------------------------------------------------------ sounds (made on the fly: a clink, a rat's squeak)
  function clink(type, amt, d) {
    const ctx = audio?.ctx, out = audio?.out; if (!ctx || !out || !audio.on || d > 22) return;
    const v = Math.min(1, amt) * 0.09 * (1 - d / 22); if (v < 0.004) return;
    const t = ctx.currentTime, g = ctx.createGain(); g.connect(out);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (type === 'glass' ? 0.35 : 0.18));
    for (const f of type === 'glass' ? [2350, 3720, 5100] : [820, 1330, 2900]) { const o = ctx.createOscillator(); o.type = type === 'glass' ? 'sine' : 'triangle'; o.frequency.value = f * (0.94 + Math.random() * 0.12); o.connect(g); o.start(t); o.stop(t + 0.4); }
  }
  function squeak(d) {
    const ctx = audio?.ctx, out = audio?.out; if (!ctx || !out || !audio.on || d > 16) return;
    const t0 = ctx.currentTime, n = 1 + Math.floor(Math.random() * 3);
    for (let j = 0; j < n; j++) {
      const t = t0 + j * (0.11 + Math.random() * 0.05), o = ctx.createOscillator(), g = ctx.createGain(), f = 3000 + Math.random() * 1400;
      o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.3, t + 0.03); o.frequency.linearRampToValueAtTime(f * 0.8, t + 0.08);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.035 * (1 - d / 16), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.1);
    }
  }

  // ------------------------------------------------------------ cars and feet
  function carPass(c, P, dt) {
    const sp = Math.hypot(c.vx, c.vz); if (sp < 1.5 || !c.len) return;
    const sh = Math.sin(c.h), ch = Math.cos(c.h), hl = c.len / 2, hw = c.wid / 2, cy = c.y || 0;
    near(c.x, c.z, hl + 3.2, (it) => {
      const k = it.k, C = k.C;
      if (it.y - cy > 1.4) return;
      const dx = it.x - c.x, dz = it.z - c.z, u = dx * sh + dz * ch, s = dx * ch - dz * sh;
      const du = Math.max(0, Math.abs(u) - hl), ds = Math.max(0, Math.abs(s) - hw);
      if (du < 0.08 && ds < 0.08) { // hit, or run over
        if (it.hitT > 0) return; it.hitT = 0.35; wake(it); knockOver(it);
        const side = Math.sign(s) || 1, f = (0.75 + Math.random() * 0.45) * C.hit, up = Math.min(4.5, sp * (k.cls === 'big' ? 0.18 : 0.12 + Math.random() * 0.18));
        it.vx = c.vx * f + ch * side * sp * (0.15 + Math.random() * 0.25); it.vz = c.vz * f - sh * side * sp * (0.15 + Math.random() * 0.25);
        it.vy = up * (k.cls === 'paper' ? 1.4 : 1); it.ground = false;
        it.ws = (Math.random() - 0.5) * sp * 1.2; it.wa = (Math.random() - 0.5) * sp * (k.cls === 'big' ? 0.6 : 2.2);
        it.y = Math.max(it.y, cy + half(it) + 0.02);
        if (C.clink && it.snd <= 0) { clink(C.clink, sp / 10, Math.hypot(it.x - P.x, it.z - P.z)); it.snd = 0.3; }
        return;
      }
      if (!C.gust) return;
      const d = Math.hypot(du, ds); if (d > 3) return;
      const a = C.gust * sp * sp / (1 + 4 * d * d) * (u < -hl ? 1.35 : 1); // stronger in the wake behind
      if (a < 1.4) return;
      wake(it); knockOver(it);
      const side = Math.sign(s) || 1;
      it.vx += (sh * 0.65 + ch * side * 0.35) * a * dt; it.vz += (ch * 0.65 - sh * side * 0.35) * a * dt;
      it.vy += a * C.lift * dt; if (it.vy > 0.05) it.ground = false;
      it.ws += (Math.random() - 0.5) * a * dt * 6; if (!it.ground) it.wa += (Math.random() - 0.5) * a * dt * 8;
    });
  }
  function feet(P) {
    if (!P.grounded || P.speed < 0.5) return;
    const fx = Math.sin(P.heading), fz = Math.cos(P.heading);
    near(P.x, P.z, 0.6, (it) => {
      const dx = it.x - P.x, dz = it.z - P.z; if (dx * dx + dz * dz > 0.36 * 0.36 || it.hitT > 0 || it.y - P.y > 0.5) return;
      const C = it.k.C; if (dx * fx + dz * fz < -0.05) return; // (only what's in front of your feet)
      it.hitT = 0.3; wake(it); if (P.speed > 3 || it.k.cls !== 'big') knockOver(it);
      const v = P.speed * C.kick * (0.8 + Math.random() * 0.5);
      it.vx = fx * v + (Math.random() - 0.5) * 0.6; it.vz = fz * v + (Math.random() - 0.5) * 0.6; it.vy = Math.min(2.5, v * (it.k.cls === 'big' ? 0.1 : 0.35)); it.ground = false;
      it.ws = (Math.random() - 0.5) * 6; it.wa = (Math.random() - 0.5) * 10;
      if (C.clink) clink(C.clink, 0.25 + P.speed / 8, 0);
    });
  }

  // ------------------------------------------------------------ physics for whatever's moving
  const wallAt = (x, z, bottom) => !inMap(x, z) || solid(x, z, bottom - 0.2) || ground(x, z) > bottom + 0.05;
  function sim(it, dt) {
    const k = it.k, C = k.C;
    it.hitT -= dt; it.snd -= dt;
    let hh = half(it);
    if (!it.ground) {
      it.vy -= 9.8 * dt;
      const f = Math.exp(-C.drag * dt); it.vx *= f; it.vz *= f; if (it.vy < 0) it.vy *= Math.exp(-C.drag * 0.7 * dt);
      if (C.flutter) { it.vx += (Math.random() - 0.5) * C.flutter * dt * 4; it.vz += (Math.random() - 0.5) * C.flutter * dt * 4; }
      it.ang += it.wa * dt;
    }
    const hs = Math.hypot(it.vx, it.vz); if (hs > 24) { it.vx *= 24 / hs; it.vz *= 24 / hs; }
    const nx = it.x + it.vx * dt, nz = it.z + it.vz * dt, bottom = it.y - hh;
    if (wallAt(nx, it.z, bottom)) { it.vx *= -0.35; it.ws += it.vz * 3; if (C.clink && Math.abs(it.vx) > 0.6 && it.snd <= 0) { it.snd = 0.25; it.clinkNow = Math.abs(it.vx); } } else it.x = nx;
    if (wallAt(it.x, nz, bottom)) { it.vz *= -0.35; it.ws -= it.vx * 3; if (C.clink && Math.abs(it.vz) > 0.6 && it.snd <= 0) { it.snd = 0.25; it.clinkNow = Math.abs(it.vz); } } else it.z = nz;
    it.yaw += it.ws * dt;
    const g = ground(it.x, it.z);
    it.y += it.vy * dt; hh = half(it);
    if (it.y - hh <= g) { // on (or onto) the ground
      it.y = g + hh;
      if (!it.ground) {
        if (it.vy < -1.6 && C.bounce > 0.1) { it.vy = -it.vy * C.bounce; it.wa *= 0.6; if (C.clink && it.snd <= 0) { it.snd = 0.2; it.clinkNow = -it.vy * 0.4; } }
        else { it.vy = 0; it.ground = true; }
      } else it.vy = 0;
    } else if (it.y - hh > g + 0.02) it.ground = false;
    if (it.ground) {
      it.ws *= Math.exp(-5 * dt);
      if (k.round && (it.side || !k.up)) { // roll across the axis, slide (and stop quickly) along it
        const yw = it.yaw, ax = k.axis === AX.z ? Math.sin(yw) : Math.cos(yw), az = k.axis === AX.z ? Math.cos(yw) : -Math.sin(yw);
        const par = it.vx * ax + it.vz * az, px = it.vx - ax * par, pz = it.vz - az * par, fr = Math.exp(-C.roll * dt), fs = Math.exp(-C.fric * dt);
        it.vx = px * fr + ax * par * fs; it.vz = pz * fr + az * par * fs;
        it.ang += ((it.vx * -az + it.vz * ax) / k.r) * dt * (k.axis === AX.z ? 1 : -1);
      } else {
        const f = Math.exp(-C.fric * dt); it.vx *= f; it.vz *= f;
        if (k.snap) { const tgt = Math.round(it.ang / k.snap) * k.snap; it.ang += (tgt - it.ang) * Math.min(1, dt * 14); it.wa = 0; }
        const s = Math.hypot(it.vx, it.vz); if (s < 0.25) { const m = Math.max(0, s - 1.2 * dt) / (s || 1); it.vx *= m; it.vz *= m; }
      }
      it.y = g + half(it);
    }
    place(it); write(it);
    const still = it.ground && Math.hypot(it.vx, it.vz) < 0.03 && Math.abs(it.ws) < 0.05 && (!k.snap || Math.abs(it.ang - Math.round(it.ang / k.snap) * k.snap) < 0.01);
    if (still && it.hitT < -0.3) { it.vx = it.vz = it.vy = it.ws = it.wa = 0; it.awake = false; awake.delete(it); }
  }

  // ------------------------------------------------------------ rats
  const rats = [];
  let ratKit = null;
  if (rg) {
    const src = rg.scene; src.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(src), size = bb.getSize(new THREE.Vector3()), sc = 0.42 / Math.max(size.z, size.x);
    src.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiplyScalar(/pink/i.test(o.material.name) ? 0.85 : 0.45); o.material.roughness = 0.9; o.material.metalness = 0; prep && prep(o.material); o.castShadow = true; } });
    ratKit = { src, sc, lift: -bb.min.y * sc, cx: -(bb.min.x + bb.max.x) / 2 * sc, cz: -(bb.min.z + bb.max.z) / 2 * sc };
    for (let j = 0; j < 3; j++) {
      const root = new THREE.Group(), body = new THREE.Group(), m = src.clone(true);
      m.scale.setScalar(sc); m.position.set(ratKit.cx, ratKit.lift, ratKit.cz); body.add(m); root.add(body); root.visible = false; root.name = 'Rat';
      scene.add(root); rats.push({ root, body, on: false });
    }
  }
  let nextRat = 6 + Math.random() * 10;
  const camDir = new THREE.Vector3(), frustum = new THREE.Frustum(), PM = new THREE.Matrix4(), sphere = new THREE.Sphere(new THREE.Vector3(), 0.4);
  const seen = (x, y, z) => { sphere.center.set(x, y + 0.1, z); return frustum.intersectsSphere(sphere); };
  function spawnRat(P, force) {
    const r = rats.find((q) => !q.on); if (!r || !wallSpots.length) return false;
    camera.getWorldDirection(camDir);
    let best = null;
    for (let t = 0; t < 120; t++) {
      const w = wallSpots[Math.floor(Math.random() * wallSpots.length)], d = Math.hypot(w.x - P.x, w.z - P.z);
      if (d < 7 || d > (force ? 40 : 24)) continue;
      const ahead = ((w.x - P.x) * camDir.x + (w.z - P.z) * camDir.z) / d;
      if (!best || ahead > best.ahead) best = { w, ahead, d };
      if (ahead > 0.5 && Math.random() < 0.5) break;
    }
    if (!best) return false;
    const { w } = best, dir = Math.random() < 0.5 ? 1 : -1;
    Object.assign(r, { on: true, x: w.x + w.nx * 0.15, z: w.z + w.nz * 0.15, h: Math.atan2(-w.nz * dir, w.nx * dir), wnx: w.nx, wnz: w.nz,
      sp: 0, top: 2.6 + Math.random() * 1.2, run: 8 + Math.random() * 12, seg: 0.6 + Math.random() * 2.5, pause: 0, gait: 0, life: 0, fade: 1, out: false, dist: 0,
      cross: Math.random() < 0.3 ? 1.5 + Math.random() * 3 : -1, flee: 0 });
    r.tan = r.h; r.y = ground(r.x, r.z); r.root.visible = true; r.root.scale.setScalar(1);
    if (Math.random() < 0.55) squeak(best.d);
    return true;
  }
  function ratStep(r, dt, P, cars) {
    r.life += dt;
    const dP = Math.hypot(r.x - P.x, r.z - P.z);
    if (dP < 3.2 && r.flee <= 0) { r.flee = 2.5; r.pause = 0; const a = Math.atan2(r.x - P.x, r.z - P.z); r.h = a + (Math.random() - 0.5) * 0.8; if (Math.random() < 0.5) squeak(dP); }
    if (r.flee > 0) r.flee -= dt;
    for (const c of cars) { // don't get run over: turn back if a car's coming at you
      const dx = c.x - r.x, dz = c.z - r.z; if (dx * dx + dz * dz > 16) continue;
      if (Math.hypot(c.vx, c.vz) > 1 && dx * Math.sin(r.h) + dz * Math.cos(r.h) > 0) { r.h += Math.PI; r.tan = r.h; r.cross = -1; r.pause = 0; break; }
    }
    if (r.pause > 0) { r.pause -= dt; r.sp = Math.max(0, r.sp - dt * 25); }
    else {
      r.sp = Math.min(r.flee > 0 ? 4.6 : r.top, r.sp + dt * 22);
      r.seg -= r.sp * dt;
      if (r.seg <= 0 && r.flee <= 0 && !r.out) { r.seg = 0.6 + Math.random() * 2.8; if (Math.random() < 0.4) r.pause = 0.2 + Math.random() * 0.9; else r.h += (Math.random() - 0.5) * 0.6; }
    }
    if (r.flee <= 0 && r.cross !== 0) { const d = Math.atan2(Math.sin(r.tan - r.h), Math.cos(r.tan - r.h)); r.h += d * Math.min(1, dt * 2.5); } else r.tan = r.h;
    // keep along the wall, turning along it if something's in the way
    if (r.cross > 0 && r.dist > r.cross) { r.cross = 0; r.h = Math.atan2(r.wnx, r.wnz); r.run = Math.max(r.run, 30); r.pause = 0; } // (dart off across the street)
    const sx = Math.sin(r.h), sz = Math.cos(r.h), step = r.sp * dt, foot = r.y;
    const blockedAt = (x, z) => !inMap(x, z) || solid(x, z, foot - 0.25) || ground(x, z) > foot + 0.2;
    if (blockedAt(r.x + sx * 0.3, r.z + sz * 0.3)) {
      const L = r.h + Math.PI / 2, Rr = r.h - Math.PI / 2;
      const okL = !blockedAt(r.x + Math.sin(L) * 0.4, r.z + Math.cos(L) * 0.4), okR = !blockedAt(r.x + Math.sin(Rr) * 0.4, r.z + Math.cos(Rr) * 0.4);
      r.h = okL && okR ? (Math.random() < 0.5 ? L : Rr) : okL ? L : okR ? Rr : r.h + Math.PI;
      if (r.cross === 0) r.cross = -1;
      r.tan = r.h;
    } else { r.x += sx * step; r.z += sz * step; r.run -= step; r.dist += step; }
    const g = ground(r.x, r.z); r.y += (g - r.y) * Math.min(1, dt * 20);
    // vanish (down a drain, under a hoarding) once it's run its course and you can't see it, or it's well away
    if (r.run <= 0) r.out = true;
    const vis = seen(r.x, r.y, r.z);
    if ((r.out && (!vis || dP > 30)) || dP > 60 || r.life > 40) { r.fade -= dt * 4; if (r.fade <= 0) { r.on = false; r.root.visible = false; return; } }
    // scurry: a quick bob and wiggle when running, a sniff when stopped
    r.gait += r.sp * dt * 9;
    const run = Math.min(1, r.sp / 2);
    r.root.position.set(r.x, r.y, r.z); r.root.rotation.y = r.h + Math.sin(r.gait * 0.5) * 0.12 * run;
    r.body.position.y = Math.abs(Math.sin(r.gait)) * 0.022 * run;
    r.body.rotation.x = run > 0.2 ? Math.sin(r.gait) * 0.06 : Math.sin(r.life * 22) * 0.04;
    r.body.scale.set(1, 1 - run * 0.08 * Math.abs(Math.cos(r.gait)), 1 + run * 0.06 * Math.abs(Math.cos(r.gait)));
    r.root.scale.setScalar(Math.max(0.01, Math.min(1, r.fade)));
  }

  // ------------------------------------------------------------ each frame
  function update(dt, P, cars = [], walking = true) {
    dt = Math.min(dt, 1 / 20);
    if ((P.x - cx) ** 2 + (P.z - cz) ** 2 > 64) refresh(P.x, P.z);
    for (const c of cars) carPass(c, P, dt);
    if (walking) feet(P);
    for (const it of awake) { sim(it, dt); if (it.clinkNow) { clink(it.k.C.clink, it.clinkNow / 6, Math.hypot(it.x - P.x, it.z - P.z)); it.clinkNow = 0; } }
    for (const k of Object.values(K)) if (k.dirty) { k.dirty = false; for (const im of k.meshes) im.instanceMatrix.needsUpdate = true; }
    if (ratKit) {
      PM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(PM);
      nextRat -= dt;
      if (nextRat <= 0) { const night = isNight ? isNight() : false; nextRat = night ? 7 + Math.random() * 14 : 16 + Math.random() * 30; spawnRat(P); }
      for (const r of rats) if (r.on) ratStep(r, dt, P, cars);
    }
  }
  return { update, items, rats, spawnRat: (P) => spawnRat(P, true), get awake() { return awake.size; }, stats: () => ({ scatterMs, items: items.length, awake: awake.size, rats: rats.filter((r) => r.on).length, kinds: Object.fromEntries(Object.values(K).map((k) => [k.name, k.items.length])) }) };
}
