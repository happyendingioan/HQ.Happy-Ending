// Street furniture you can knock over in a car, the GTA way: lamp posts, traffic light and Belisha beacon posts and
// street-name signs snap at the base and topple the way you hit them; litter and wheelie bins get flung and tumble.
// A gentle nudge doesn't do it (they stop you, as before). Each one is still part of the big merged street mesh until
// it goes: then its triangles are folded away there and a copy of it falls on its own. Once you're well away
// they're quietly put back, as in the games.
import * as THREE from 'three';

// how hard (m/s into it) before it goes, and how it goes
const KIND = {
  lamp: { need: 4.5, fall: 'pole', h: 6.2, slow: 0.82 },
  signal: { need: 4.0, fall: 'pole', h: 3.3, slow: 0.85 },
  beacon: { need: 3.0, fall: 'pole', h: 2.7, slow: 0.9 },
  sign: { need: 3.0, fall: 'pole', h: 1.6, slow: 0.88 },
  bin: { need: 1.8, fall: 'toss', h: 1.1, slow: 0.95 },
  wheelie: { need: 1.8, fall: 'toss', h: 1.15, slow: 0.93 },
};

export function makeBreakables({ scene, W, ground, onKnock }) {
  const list = W.breakables || [];
  // a coarse grid so lookups only test the few nearby
  const G = 4, cells = new Map(), key = (i, j) => i * 10007 + j;
  for (const b of list) { b.up = true; const k = key(Math.floor(b.x / G), Math.floor(b.z / G)); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(b); }
  function near(x, z, fn) {
    const i0 = Math.floor(x / G), j0 = Math.floor(z / G);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const c = cells.get(key(i, j)); if (c) for (const b of c) { const r = fn(b); if (r) return r; } }
    return null;
  }
  // the standing one at this point, if any (with a little extra room)
  const at = (x, z, pad = 0) => near(x, z, (b) => b.up && (x - b.x) ** 2 + (z - b.z) ** 2 < (b.r + pad) ** 2 ? b : null);
  const solidAt = (x, z, feet = 0) => { const b = at(x, z); return !!b && b.base + b.top > feet + 0.4; };

  const falling = [];
  // fold its triangles away in the merged mesh (or bring them back)
  function show(b, on) {
    for (const p of b.parts) {
      if (!p.mesh) continue;
      const a = p.mesh.geometry.attributes.position;
      if (!on) { if (!p.keep) p.keep = a.array.slice(p.start * 3, (p.start + p.count) * 3); a.array.fill(0, p.start * 3, (p.start + p.count) * 3); }
      else if (p.keep) a.array.set(p.keep, p.start * 3);
      a.needsUpdate = true;
    }
  }
  // knock it over: hit at (px, pz) by a car moving (vx, vz); dv is how hard
  function knock(b, vx, vz, dv, px0 = b.x, pz0 = b.z) {
    const K = KIND[b.kind] || KIND.bin; b.up = false; b.downAt = performance.now(); show(b, false);
    const pivot = new THREE.Group(); pivot.position.set(b.x, b.base, b.z); scene.add(pivot);
    for (const p of b.parts) {
      const g = p.geo.clone(); g.translate(-b.x, -b.base, -b.z);
      const m = new THREE.Mesh(g, p.mat); m.castShadow = true; pivot.add(m);
    }
    const sp = Math.hypot(vx, vz) || 1, dx = vx / sp, dz = vz / sp;
    const f = { b, K, pivot, t: 0, rest: false };
    if (K.fall === 'pole') {
      // tip over away from the car, about the base; the base itself is shoved along a little
      f.axis = new THREE.Vector3(dz, 0, -dx); f.th = 0; f.w = Math.min(4, 0.8 + dv * 0.22); f.slide = [dx * dv * 0.3, dz * dv * 0.3];
    } else {
      // punted ahead of the car (faster than it, so it doesn't land on you) and off to whichever side it was hit
      const sx = b.x - px0, sz = b.z - pz0, side = Math.sign(sx * dz - sz * dx) || (Math.random() < 0.5 ? -1 : 1);
      f.v = new THREE.Vector3(vx * 1.25 + dz * side * 2.5, 2.2 + dv * 0.2 + Math.random(), vz * 1.25 - dx * side * 2.5);
      f.spin = new THREE.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 12);
    }
    falling.push(f);
    onKnock?.(b, dv);
  }
  const q = new THREE.Quaternion(), e = new THREE.Euler();
  function update(dt, player) {
    for (const f of falling) {
      if (f.rest) continue;
      f.t += dt;
      const P = f.pivot, gy = ground(P.position.x, P.position.z);
      if (f.K.fall === 'pole') {
        // a falling pole: the further it leans the faster it goes, until it lies on the ground and bounces once
        f.w += (1.5 * 9.81 / f.K.h) * Math.sin(Math.max(0.05, f.th)) * dt; f.th += f.w * dt;
        if (f.th >= Math.PI / 2 - 0.04) { f.th = Math.PI / 2 - 0.04; f.w = -f.w * 0.22; if (Math.abs(f.w) < 0.35) { f.w = 0; } }
        f.slide[0] *= Math.max(0, 1 - dt * 3); f.slide[1] *= Math.max(0, 1 - dt * 3);
        P.position.x += f.slide[0] * dt; P.position.z += f.slide[1] * dt; P.position.y = gy;
        P.quaternion.setFromAxisAngle(f.axis, f.th);
        if (f.t > 4 && f.w === 0) f.rest = true;
      } else {
        // a bin: thrown, spinning, bouncing, sliding to a stop on its side
        f.v.y -= 9.81 * dt; P.position.addScaledVector(f.v, dt);
        q.setFromEuler(e.set(f.spin.x * dt, f.spin.y * dt, f.spin.z * dt)); P.quaternion.premultiply(q);
        if (P.position.y < gy + 0.25) { P.position.y = gy + 0.25; if (f.v.y < 0) f.v.y *= -0.3; f.v.x *= 0.7; f.v.z *= 0.7; f.spin.multiplyScalar(0.6); }
        if (f.t > 1.2 && f.v.lengthSq() < 0.2) { // settle: lie on its side
          P.quaternion.setFromEuler(e.set(Math.PI / 2, P.rotation.y, 0)); P.position.y = gy + 0.3; f.rest = true;
        }
      }
    }
    // put things back once you're well away (and it's been a while)
    for (let i = falling.length - 1; i >= 0; i--) {
      const f = falling[i], b = f.b;
      if (performance.now() - b.downAt < 40000) continue;
      if (player && Math.hypot(player.x - b.x, player.z - b.z) < 70 && Math.hypot(player.x - f.pivot.position.x, player.z - f.pivot.position.z) < 70) continue;
      scene.remove(f.pivot); f.pivot.traverse((o) => o.geometry?.dispose()); show(b, true); b.up = true; falling.splice(i, 1);
      onKnock?.(b, 0, true);
    }
  }
  // is this contact a breakable, and was it hard enough? (called by the car physics for each contact point)
  function hit(px, pz, car, vn) {
    const b = at(px, pz, 0.12); if (!b) return null;
    const K = KIND[b.kind]; if (!K) return null;
    if (vn < K.need) return 'solid';
    knock(b, car.vx, car.vz, vn, car.x, car.z);
    car.vx *= K.slow; car.vz *= K.slow;
    return 'broke';
  }
  // every post and bin against the car's box (they're too thin for the corner checks to catch): knocked over if
  // you're going fast enough, a solid knock (via contact) if not
  function bodyHits(c, contact) {
    const sh = Math.sin(c.h), ch = Math.cos(c.h), hl = c.len / 2, hw = c.wid / 2;
    let best = null;
    near(c.x, c.z, (b) => {
      if (!b.up || Math.abs(b.x - c.x) > hl + 1 || Math.abs(b.z - c.z) > hl + 1) return null;
      const dx = b.x - c.x, dz = b.z - c.z, lz = dx * sh + dz * ch, lx = dx * ch - dz * sh;
      const oz = hl + b.r - Math.abs(lz), ox = hw + b.r - Math.abs(lx); if (oz <= 0 || ox <= 0) return null;
      const K = KIND[b.kind]; if (!K) return null;
      const vx = c.vx + c.w * dz, vz = c.vz - c.w * dx, v = Math.hypot(vx, vz);
      if (v >= K.need) { knock(b, c.vx, c.vz, v, c.x, c.z); c.vx *= K.slow; c.vz *= K.slow; return null; }
      // too slow: it stops you. Out along whichever side is nearer
      let nx, nz, d; if (oz < ox) { const s2 = -Math.sign(lz); nx = sh * s2; nz = ch * s2; d = oz; } else { const s2 = -Math.sign(lx); nx = ch * s2; nz = -sh * s2; d = ox; }
      const r = contact(c, b.x, b.z, nx, nz, d); if (r && (!best || r.dv > best.dv)) best = r;
      return null;
    });
    return best;
  }
  return { at, solidAt, hit, knock, update, list, KIND, bodyHits };
}
