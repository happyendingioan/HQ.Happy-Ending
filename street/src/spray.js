// Spray paint, as in the hallway toilets but with cans: pick them up on Ebor Street and paint anything you can see,
// walls, the pavement, the station, the cars. Paint goes on see-through 2 m patches laid just off each flat surface
// (made as you reach them), so a wall can be painted end to end without touching the street's own textures.
// What you paint on the street is kept for everyone in your office (api/spray), or in this browser if that isn't
// set up; paint on a car is just for now (they get towed away).
// A stroke: { pl: plane ('azimuth_elevation_distance' of the surface), c: colour, w: nozzle width (m),
//             p: [[a, b], ...] metres across the plane }
import * as THREE from 'three';

export const COLOURS = ['#111214', '#f4f4ef', '#e0262b', '#f07b1c', '#f6cf1d', '#36b34a', '#2477d1', '#7a3fc4', '#ee5aa6', '#9aa3ab'];
export const NOZZLES = [0.07, 0.16, 0.34];
const CELL = 2, PX = 112, RANGE = 8;

export function makeSpray({ scene, camera, W, getCars, base }) {
  let bvhReady = null, targets = [];
  // fast rays through the whole street (three-mesh-bvh), set up the first time you pick up a can
  function ready() {
    return bvhReady ||= (async () => {
      const M = await import('three-mesh-bvh');
      THREE.BufferGeometry.prototype.computeBoundsTree = M.computeBoundsTree; THREE.Mesh.prototype.raycast = M.acceleratedRaycast;
      targets = [];
      W.root.traverse((o) => { if (o.isMesh && o.geometry.attributes.position.count > 0) targets.push(o); });
      for (let i = 0; i < targets.length; i++) { targets[i].geometry.computeBoundsTree(); if (i % 6 === 5) await new Promise((r) => setTimeout(r, 0)); }
    })();
  }
  const ray = new THREE.Raycaster(); ray.firstHitOnly = true; ray.far = RANGE;
  const nrm = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3();

  // ---- planes and patches
  const planes = new Map(); // key -> { n, u, v, d, patches: Map, parent }
  function planeFor(n, p, parent = null, ownerKey = '') {
    const az = Math.round(THREE.MathUtils.radToDeg(Math.atan2(n.x, n.z))), el = Math.round(THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(n.y, -1, 1))));
    const N = new THREE.Vector3(Math.sin(THREE.MathUtils.degToRad(az)) * Math.cos(THREE.MathUtils.degToRad(el)), Math.sin(THREE.MathUtils.degToRad(el)), Math.cos(THREE.MathUtils.degToRad(az)) * Math.cos(THREE.MathUtils.degToRad(el)));
    const d = Math.round(N.dot(p) / 0.02) * 0.02, key = `${az}_${el}_${d.toFixed(2)}`;
    const fullKey = ownerKey + key;
    if (!planes.has(fullKey)) {
      const U = Math.abs(el) > 60 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3().crossVectors(up, N).normalize();
      const V = new THREE.Vector3().crossVectors(N, U).normalize();
      planes.set(fullKey, { key, n: N, u: U, v: V, d, patches: new Map(), parent });
    }
    return planes.get(fullKey);
  }
  function patch(pl, ia, ib) {
    const k = ia + ',' + ib; if (pl.patches.has(k)) return pl.patches.get(k);
    const cv = document.createElement('canvas'); cv.width = cv.height = PX * CELL;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(CELL, CELL), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.matrixAutoUpdate = false; m.renderOrder = 2; m.receiveShadow = true;
    const c = new THREE.Vector3().copy(pl.n).multiplyScalar(pl.d + 0.012).addScaledVector(pl.u, (ia + 0.5) * CELL).addScaledVector(pl.v, (ib + 0.5) * CELL);
    m.matrix.makeBasis(pl.u, pl.v, pl.n).setPosition(c); (pl.parent || scene).add(m); m.updateMatrixWorld(true);
    const P = { cv, g: cv.getContext('2d'), tex, m, ia, ib, dirty: false };
    pl.patches.set(k, P); return P;
  }
  // one puff of paint at (a, b) on a plane: a soft core and a fringe of overspray, on every patch it reaches
  function dab(pl, a, b, w, col, seed = Math.random) {
    const r = w / 2 + w * 0.35, i0 = Math.floor((a - r) / CELL), i1 = Math.floor((a + r) / CELL), j0 = Math.floor((b - r) / CELL), j1 = Math.floor((b + r) / CELL);
    for (let ia = i0; ia <= i1; ia++) for (let ib = j0; ib <= j1; ib++) {
      const P = patch(pl, ia, ib), g = P.g, x = (a - ia * CELL) * PX, y = (CELL - (b - ib * CELL)) * PX, R = (w / 2) * PX;
      const gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, col + 'e6'); gr.addColorStop(0.55, col + 'b0'); gr.addColorStop(1, col + '00');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
      g.fillStyle = col; for (let k = 0; k < 6; k++) { const ang = seed() * 6.283, rr = R * (0.8 + seed() * 0.7); g.globalAlpha = 0.5; g.fillRect(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr, 1.2, 1.2); }
      g.globalAlpha = 1; P.dirty = true;
    }
  }
  function drip(pl, a, b, w, col) { // paint running down a wall
    const len = 0.12 + Math.random() * 0.35; for (let t = 0; t < len; t += 0.012) dab(pl, a + (Math.random() - 0.5) * 0.004, b - w * 0.3 - t, Math.max(0.012, w * 0.12 * (1 - t / len * 0.6)), col);
  }
  function line(pl, a0, b0, a1, b1, w, col) { const L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(1, Math.ceil(L / (w * 0.22))); for (let i = 1; i <= n; i++) dab(pl, a0 + (a1 - a0) * i / n, b0 + (b1 - b0) * i / n, w, col); }
  function flush() { for (const pl of planes.values()) for (const P of pl.patches.values()) if (P.dirty) { P.tex.needsUpdate = true; P.dirty = false; } }

  // ---- what's under the nozzle
  function aim(ndc) {
    ray.setFromCamera(ndc, camera);
    const cars = getCars().map((c) => c.body);
    const hits = ray.intersectObjects([...targets, ...cars], false); const h = hits[0];
    if (!h || !h.face) return null;
    nrm.copy(h.face.normal).transformDirection(h.object.matrixWorld);
    if (nrm.dot(ray.ray.direction) > 0) nrm.negate();
    const car = getCars().find((c) => c.body === h.object);
    if (car) { // on a car: work in the car's own frame, and the paint rides along with it
      const inv = new THREE.Matrix4().copy(car.tilt.matrixWorld).invert(), lp = h.point.clone().applyMatrix4(inv), ln = nrm.clone().transformDirection(inv);
      return { point: h.point, pl: planeFor(ln, lp, car.tilt, 'car' + car.root.id + ':'), local: lp, car };
    }
    return { point: h.point, pl: planeFor(nrm, h.point), local: h.point };
  }
  const ab = (pl, p) => [+p.dot(pl.u).toFixed(2), +p.dot(pl.v).toFixed(2)];

  // ---- strokes: live, kept, and shared
  let strokes = [], cur = null, lastAB = null, dwell = 0, colour = COLOURS[2], nozzle = 1, shared = true, lastFetch = 0;
  const room = (() => { let h = ''; try { h = sessionStorage.getItem('hq-room-hash') || ''; } catch {} const s = h.replace(/^#/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60); return s || 'street'; })();
  const libKey = () => { try { return localStorage.getItem('upbyere-library-key'); } catch { return null; } };
  const api = (opts = {}) => fetch(`${base}api/spray?room=${encodeURIComponent(room)}`, { ...opts, headers: { 'content-type': 'application/json', ...(libKey() ? { 'x-library-key': libKey() } : {}) } });
  const isJson = (r) => r.ok && (r.headers.get('content-type') || '').includes('json');
  const localKey = 'shoreditch.spray:' + room;
  function keepLocal() { try { let l = strokes.slice(-600), j = JSON.stringify(l); while (j.length > 2e6 && l.length > 50) { l = l.slice(l.length >> 2); j = JSON.stringify(l); } localStorage.setItem(localKey, j); } catch {} }
  function replay(st) {
    const [az, el, d] = st.pl.split('_').map(Number), N = new THREE.Vector3(Math.sin(THREE.MathUtils.degToRad(az)) * Math.cos(THREE.MathUtils.degToRad(el)), Math.sin(THREE.MathUtils.degToRad(el)), Math.cos(THREE.MathUtils.degToRad(az)) * Math.cos(THREE.MathUtils.degToRad(el)));
    const pl = planeFor(N, N.clone().multiplyScalar(d));
    st.p.forEach(([a, b], i) => { if (i === 0) dab(pl, a, b, st.w, st.c); else line(pl, st.p[i - 1][0], st.p[i - 1][1], a, b, st.w, st.c); });
  }
  // every stroke carries an id, so each is painted once however the list arrives (and the server trims the oldest)
  const seen = new Set();
  function take(list) { for (const st of list) { if (!st || !st.i || seen.has(st.i)) continue; seen.add(st.i); try { replay(st); } catch {} } flush(); }
  async function fetchAll() {
    lastFetch = performance.now();
    try { const r = await api(); if (!isJson(r)) throw 0; const list = await r.json(); if (Array.isArray(list)) { shared = true; take(list); return; } } catch {}
    shared = false; try { const l = JSON.parse(localStorage.getItem(localKey) || '[]'); if (Array.isArray(l)) { strokes = l; take(l); } } catch {}
  }
  fetchAll();
  function save(st) {
    if (shared) api({ method: 'POST', body: JSON.stringify(st) }).then((r) => { if (!isJson(r)) { shared = false; keepLocal(); } }).catch(() => { shared = false; keepLocal(); });
    else keepLocal();
  }
  function end() {
    if (!cur) return;
    if (!cur.car && cur.st.p.length) { cur.st.i = Math.random().toString(36).slice(2, 12).padEnd(10, '0'); seen.add(cur.st.i); strokes.push(cur.st); save(cur.st); }
    cur = null; lastAB = null;
  }
  // every frame while the trigger's held: paint where the nozzle points
  function spray(ndc, dt) {
    const h = aim(ndc); if (!h) { end(); return null; }
    const [a, b] = ab(h.pl, h.local), w = NOZZLES[nozzle];
    if (!cur || cur.pl !== h.pl || cur.st.p.length >= 300) { end(); cur = { pl: h.pl, car: h.car, st: { pl: h.pl.key, c: colour, w, p: [[a, b]] } }; dab(h.pl, a, b, w, colour); lastAB = [a, b]; dwell = 0; }
    else {
      const moved = Math.hypot(a - lastAB[0], b - lastAB[1]);
      if (moved > w * 0.2) { line(h.pl, lastAB[0], lastAB[1], a, b, w, colour); cur.st.p.push([a, b]); lastAB = [a, b]; dwell = 0; }
      else { dwell += dt; if (dwell > 0.12) { dab(h.pl, a, b, w, colour); cur.st.p.push([a, b]); dwell = -0.05; if (Math.abs(h.pl.n.y) < 0.5 && Math.random() < 0.18) drip(h.pl, a, b, w, colour); } }
    }
    flush();
    return h.point;
  }
  return {
    ready, spray, end,
    get colour() { return colour; }, set colour(c) { end(); colour = c; },
    get nozzle() { return nozzle; }, set nozzle(n) { end(); nozzle = Math.max(0, Math.min(NOZZLES.length - 1, n)); },
    refresh() { if (!cur && performance.now() - lastFetch > (shared ? 20000 : 60000)) fetchAll(); },
    get shared() { return shared; },
  };
}
