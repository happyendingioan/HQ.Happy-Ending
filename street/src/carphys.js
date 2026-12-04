// Car physics, the San Andreas way: every car is a rigid body sliding on four tyres. Each axle's tyres grip in
// proportion to the weight on them (which shifts forward under braking and back under power), up to a peak at about
// nine degrees of slip, then let go a little; that falling-off is what lets the back step out and stay out in a drift.
// The handbrake locks the rear wheels. Push harder than the tyres can take and the wheels spin or slide, leaving
// smoke and black marks. Crashes are impulses at the point of contact, so clipping a corner spins you round, and
// a hard enough hit crumples the bodywork where it landed. Walls come from the street's collision map.
import * as THREE from 'three';

export const SPEC = {
  // mass kg, driven wheels, pull (m/s² off the line), top speed m/s, tyre grip, centre of gravity height, body roll
  estate: { mass: 1080, drive: 'r', power: 9.0, top: 32, grip: 1.0, hcg: 0.55, roll: 1.0, engine: 'engine' },
  saloon: { mass: 1180, drive: 'r', power: 10.2, top: 36, grip: 1.02, hcg: 0.5, roll: 0.85, engine: 'engine' },
  hatch: { mass: 860, drive: 'f', power: 9.6, top: 33, grip: 1.06, hcg: 0.5, roll: 0.8, engine: 'engine' },
  van: { mass: 1650, drive: 'r', power: 7.0, top: 28, grip: 0.92, hcg: 0.8, roll: 1.6, engine: 'engine2' },
};
const G = 9.81;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const tyre = (a) => Math.sin(1.35 * Math.atan(14 * a));
const cross = (rx, rz, nx, nz) => rz * nx - rx * nz; // (r × n).y, with yaw positive turning left

export function initBody(c, spec, info) {
  const W = info.wheels;
  const zf = Math.max(...W.map((w) => w.z)), zr = Math.min(...W.map((w) => w.z)), tr = Math.max(...W.map((w) => Math.abs(w.x)));
  Object.assign(c, {
    spec, m: spec.mass, a: zf, b: -zr, L: zf - zr, track: tr * 2, r: W[0].r,
    I: (spec.mass * (c.len * c.len + c.wid * c.wid)) / 12 * 1.15,
    vx: 0, vz: 0, w: 0, delta: 0, ax: 0, ay: 0, u: 0, spin: 0,
    pitch: 0, roll: 0, pv: 0, rv: 0, y: 0, hp: 100, slipR: 0, slipF: 0, wheelspin: false, locked: false,
  });
}

// one step of the simulation for a car with someone (or no one) at the wheel. ctl: thr -1..1, steer -1..1 (right +),
// hand (handbrake), brake 0..1 (an extra brake, for drivers who've just been hit)
export function stepCar(c, ctl, dt, env) {
  const S = c.spec, m = c.m, mu = S.grip * env.grip, sh = Math.sin(c.h), ch = Math.cos(c.h);
  let u = c.vx * sh + c.vz * ch, s = c.vx * ch - c.vz * sh;
  const speed = Math.abs(u), sg = speed < 0.02 ? 0 : Math.sign(u);
  let drive = 0, brake = ctl.brake || 0;
  if (ctl.thr > 0.05) { if (u < -0.6) brake = Math.max(brake, ctl.thr); else drive = ctl.thr; }
  else if (ctl.thr < -0.05) { if (u > 0.6) brake = Math.max(brake, -ctl.thr); else drive = ctl.thr; }
  if (c.hp <= 0) drive = 0; // (the engine's had it)
  // steering: full lock when slow, much less at speed (as GTA does, or you'd spin at every touch)
  const dmax = 0.62 / (1 + speed / 9);
  c.delta += clamp(-ctl.steer * dmax - c.delta, -4.5 * dt, 4.5 * dt);
  const a = c.a, b = c.b, L = c.L;
  // weight on each axle, shifting with acceleration
  const dN = (m * c.ax * S.hcg) / L;
  const Nf = Math.max(0.15 * m * G, (m * G * b) / L - dN), Nr = Math.max(0.15 * m * G, (m * G * a) / L + dN);
  // engine, brakes, handbrake
  let Fd = 0;
  if (drive > 0) Fd = m * S.power * drive * (22 / (22 + Math.max(0, u))) * Math.max(0, 1 - (u / S.top) ** 2) * (c.hp < 25 ? 0.6 : 1);
  else if (drive < 0) Fd = m * S.power * 0.65 * drive * Math.max(0, 1 - (u / 9) ** 2);
  let Fxf = 0, Fxr = 0;
  if (S.drive === 'f') Fxf = Fd; else Fxr = Fd;
  const ramp = Math.min(1, speed * 2); // (so nothing pushes the car backwards once it has stopped)
  const Fb = brake * m * 9.5 * ramp;
  Fxf -= sg * Fb * 0.6; Fxr -= sg * Fb * 0.4;
  if (!drive && !brake && !ctl.hand) Fxr -= sg * m * 1.1 * ramp; // engine braking
  const capF = mu * Nf, capR = mu * Nr;
  if (ctl.hand) Fxr = -sg * capR * 0.9 * ramp;
  c.wheelspin = Math.abs(S.drive === 'f' ? Fxf : Fxr) > (S.drive === 'f' ? capF : capR) * 0.98 && drive !== 0;
  c.brakeLock = brake > 0.85 && speed > 4; c.locked = c.brakeLock || (ctl.hand && speed > 2);
  Fxf = clamp(Fxf, -capF, capF); Fxr = clamp(Fxr, -capR, capR);
  // what grip is left over for cornering (a spinning or locked tyre has much less)
  let latF = capF * Math.sqrt(1 - 0.85 * (Fxf / capF) ** 2), latR = capR * Math.sqrt(1 - 0.85 * (Fxr / capR) ** 2);
  if (ctl.hand) latR *= 0.55;
  // tyre slip
  const cd = Math.cos(c.delta), sd = Math.sin(c.delta);
  const sf = s + c.w * a, sr = s - c.w * b;
  const vxt = u * cd + sf * sd, vyt = -u * sd + sf * cd;
  const af = Math.atan2(vyt, Math.max(Math.abs(vxt), 1.5)), ar = Math.atan2(sr, Math.max(speed, 1.5));
  const Fyf = -latF * tyre(af), Fyr = -latR * tyre(ar);
  const drag = sg * m * (0.12 + 0.0009 * u * u) * ramp;
  const Fx = Fxf * cd - Fyf * sd + Fxr - drag, Fy = Fxf * sd + Fyf * cd + Fyr;
  const tq = a * (Fxf * sd + Fyf * cd) - b * Fyr;
  const axl = Fx / m, ayl = Fy / m;
  c.vx += (axl * sh + ayl * ch) * dt; c.vz += (axl * ch - ayl * sh) * dt;
  c.w += (tq / c.I) * dt;
  // at walking pace a car simply goes where its wheels point
  const k = clamp(1 - speed / 3, 0, 1);
  if (k > 0) {
    u = c.vx * sh + c.vz * ch; s = c.vx * ch - c.vz * sh;
    c.w += ((u * Math.tan(c.delta)) / L - c.w) * k * Math.min(1, dt * 12);
    s *= 1 - k * Math.min(1, dt * 10); c.vx = u * sh + s * ch; c.vz = u * ch - s * sh;
  }
  c.w *= 1 - Math.min(1, 0.35 * dt);
  if (!drive && Math.hypot(c.vx, c.vz) < 0.04 && Math.abs(c.w) < 0.05) { c.vx = c.vz = 0; c.w = 0; }
  c.h += c.w * dt; c.x += c.vx * dt; c.z += c.vz * dt;
  c.ax += (axl - c.ax) * Math.min(1, dt * 6); c.ay += (ayl - c.ay) * Math.min(1, dt * 6);
  c.u = u; c.slipR = Math.abs(sr); c.slipF = Math.abs(vyt);
  c.spin += ((c.wheelspin ? Math.max(u + 12 * Math.sign(drive), 0) : c.locked ? 0 : u) / c.r) * dt;
}

// ------------------------------------------------------------------ hitting the street: walls, posts, bins, lamp posts
const PTS = [[0.5, -0.5], [0.5, -0.17], [0.5, 0.17], [0.5, 0.5], [0.25, -0.5], [0.25, 0.5], [0, -0.5], [0, 0.5], [-0.25, -0.5], [-0.25, 0.5], [-0.5, -0.5], [-0.5, 0], [-0.5, 0.5]];
const RING = Array.from({ length: 16 }, (_, i) => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)]);
export function worldContacts(c, env) {
  const sh = Math.sin(c.h), ch = Math.cos(c.h), hl = c.len / 2 - 0.05, hw = c.wid / 2 - 0.04;
  const hits = [];
  for (const [fa, fb] of PTS) {
    const px = c.x + sh * fa * 2 * hl + ch * fb * 2 * hw, pz = c.z + ch * fa * 2 * hl - sh * fb * 2 * hw;
    if (!env.solid(px, pz, c.y)) continue;
    if (env.hit) { // street furniture: hit hard enough and it goes over instead of stopping you
      const rx = px - c.x, rz = pz - c.z, r = env.hit(px, pz, c, Math.hypot(c.vx + c.w * rz, c.vz - c.w * rx));
      if (r === 'broke') { c.knocked = (c.knocked || 0) + 1; continue; }
    }
    // which way is out: away from the solid around the point
    let nx = 0, nz = 0;
    for (const [dx, dz] of RING) if (env.solid(px + dx * 0.7, pz + dz * 0.7, c.y)) { nx -= dx; nz -= dz; }
    let l = Math.hypot(nx, nz);
    if (l < 0.5) { nx = c.x - px; nz = c.z - pz; l = Math.hypot(nx, nz) || 1; }
    nx /= l; nz /= l;
    let d = 0.05; while (d < 1.6 && env.solid(px + nx * d, pz + nz * d, c.y)) d += 0.06;
    hits.push({ px, pz, nx, nz, d });
  }
  if (!hits.length) return null;
  // push out along the deepest contact, then bounce off each one
  const deep = hits.reduce((p, q) => (q.d > p.d ? q : p));
  c.x += deep.nx * deep.d; c.z += deep.nz * deep.d;
  let best = null;
  for (const H of hits) {
    const r = impulse(c, null, H.px, H.pz, H.nx, H.nz, 0.18, 0.3);
    if (r && (!best || r.dv > best.dv)) best = { ...r, px: H.px, pz: H.pz, nx: H.nx, nz: H.nz };
  }
  return best;
}

// a contact found elsewhere (a post against the car's box): push out along n, then bounce
export function contactAt(c, px, pz, nx, nz, d) {
  c.x += nx * d; c.z += nz * d;
  const r = impulse(c, null, px, pz, nx, nz, 0.18, 0.3);
  return r ? { ...r, px, pz, nx, nz } : null;
}

// an impulse at a contact point between car A and car B (or the street, when B is null). n points towards A.
function impulse(A, B, px, pz, nx, nz, e, fr) {
  const rax = px - A.x, raz = pz - A.z;
  let vx = A.vx + A.w * raz, vz = A.vz - A.w * rax;
  let rbx = 0, rbz = 0;
  if (B) { rbx = px - B.x; rbz = pz - B.z; vx -= B.vx + B.w * rbz; vz -= B.vz - B.w * rbx; }
  const vn = vx * nx + vz * nz; if (vn >= 0) return null;
  const ca = cross(rax, raz, nx, nz), cb = B ? cross(rbx, rbz, nx, nz) : 0;
  const k = 1 / A.m + (ca * ca) / A.I + (B ? 1 / B.m + (cb * cb) / B.I : 0);
  const j = (-(1 + e) * vn) / k;
  apply(A, B, rax, raz, rbx, rbz, nx * j, nz * j);
  // scraping along: friction against the sliding
  const tx = vx - vn * nx, tz = vz - vn * nz, tl = Math.hypot(tx, tz);
  if (tl > 0.01) {
    const ux = tx / tl, uz = tz / tl, cat = cross(rax, raz, ux, uz), cbt = B ? cross(rbx, rbz, ux, uz) : 0;
    const kt = 1 / A.m + (cat * cat) / A.I + (B ? 1 / B.m + (cbt * cbt) / B.I : 0);
    const jt = Math.min(tl / kt, fr * j);
    apply(A, B, rax, raz, rbx, rbz, -ux * jt, -uz * jt);
  }
  return { dv: -vn, j, slide: tl };
}
function apply(A, B, rax, raz, rbx, rbz, jx, jz) {
  A.vx += jx / A.m; A.vz += jz / A.m; A.w += cross(rax, raz, jx, jz) / A.I;
  if (B) { B.vx -= jx / B.m; B.vz -= jz / B.m; B.w -= cross(rbx, rbz, jx, jz) / B.I; }
}

// ------------------------------------------------------------------ car on car: corners of one inside the other
export function carContact(A, B) {
  let best = null;
  for (const [P, Q, flip] of [[A, B, 1], [B, A, -1]]) {
    const sp = Math.sin(P.h), cp = Math.cos(P.h), sq = Math.sin(Q.h), cq = Math.cos(Q.h), hl = Q.len / 2, hw = Q.wid / 2;
    for (const [fa, fb] of [[0.5, 0.5], [0.5, -0.5], [-0.5, 0.5], [-0.5, -0.5], [0.5, 0], [-0.5, 0]]) {
      const px = P.x + sp * fa * P.len + cp * fb * P.wid, pz = P.z + cp * fa * P.len - sp * fb * P.wid;
      const dx = px - Q.x, dz = pz - Q.z, lx = dx * sq + dz * cq, ly = dx * cq - dz * sq;
      if (Math.abs(lx) >= hl || Math.abs(ly) >= hw) continue;
      const pl = hl - Math.abs(lx), pw = hw - Math.abs(ly);
      let nx, nz, d;
      if (pl < pw) { d = pl; nx = sq * Math.sign(lx); nz = cq * Math.sign(lx); } else { d = pw; nx = cq * Math.sign(ly); nz = -sq * Math.sign(ly); }
      // n points out of Q towards P; we want it pointing towards A
      if (!best || d > best.d) best = { px, pz, nx: nx * flip, nz: nz * flip, d };
    }
  }
  if (!best) return null;
  const ia = 1 / A.m, ib = 1 / B.m, t = ia + ib;
  A.x += best.nx * best.d * (ia / t); A.z += best.nz * best.d * (ia / t);
  B.x -= best.nx * best.d * (ib / t); B.z -= best.nz * best.d * (ib / t);
  const r = impulse(A, B, best.px, best.pz, best.nx, best.nz, 0.22, 0.25);
  return { ...(r || { dv: 0, j: 0, slide: 0 }), px: best.px, pz: best.pz, nx: best.nx, nz: best.nz };
}

// ------------------------------------------------------------------ crumple the bodywork where it was hit
export function dent(c, px, pz, nx, nz, dv) {
  if (dv < 2.5) return;
  const body = c.body;
  if (!body.userData.own) { body.geometry = body.geometry.clone(); body.userData.own = true; body.userData.orig = body.geometry.attributes.position.array.slice(); }
  const pos = body.geometry.attributes.position, A = pos.array, O = body.userData.orig;
  // the hit, in the car's own frame (the model faces +z, its left is +x)
  const sh = Math.sin(c.h), ch = Math.cos(c.h), dx = px - c.x, dz = pz - c.z;
  const lz = dx * sh + dz * ch, lx = dx * ch - dz * sh, nlz = -(nx * sh + nz * ch), nlx = -(nx * ch - nz * sh); // (pointing into the car)
  const depth = Math.min(0.22, (dv - 2.5) * 0.03 + 0.04), R = Math.min(1.2, 0.55 + dv * 0.05);
  for (let i = 0; i < A.length; i += 3) {
    const d = Math.hypot(A[i] - lx, A[i + 2] - lz); if (d > R) continue;
    const f = (1 - d / R) ** 2 * depth * (0.8 + Math.random() * 0.4);
    A[i] += nlx * f; A[i + 2] += nlz * f; A[i + 1] -= f * 0.25 * Math.random();
    // (never more than 0.3 m from where it started)
    const ex = A[i] - O[i], ey = A[i + 1] - O[i + 1], ez = A[i + 2] - O[i + 2], el = Math.hypot(ex, ey, ez);
    if (el > 0.3) { A[i] = O[i] + (ex * 0.3) / el; A[i + 1] = O[i + 1] + (ey * 0.3) / el; A[i + 2] = O[i + 2] + (ez * 0.3) / el; }
  }
  pos.needsUpdate = true; body.geometry.computeVertexNormals();
  c.hp -= (dv - 2.5) * 1.7;
}
export function undent(c) {
  const body = c.body; if (!body.userData.own) return;
  body.geometry.dispose(); body.geometry = c.kitGeo; body.userData.own = false; c.hp = 100;
}

// ------------------------------------------------------------------ how it sits: wheels turning, the body pitching and rolling
export function poseCar(c, dt, env) {
  const sh = Math.sin(c.h), ch = Math.cos(c.h);
  // the ground under each axle and side (kerbs tip it)
  const g = (fa, fb) => env.ground(c.x + sh * fa + ch * fb, c.z + ch * fa - sh * fb);
  const hf = (g(c.a, c.track / 2) + g(c.a, -c.track / 2)) / 2, hr = (g(-c.b, c.track / 2) + g(-c.b, -c.track / 2)) / 2;
  const hL = (g(c.a, c.track / 2) + g(-c.b, c.track / 2)) / 2, hR = (g(c.a, -c.track / 2) + g(-c.b, -c.track / 2)) / 2;
  const yt = (hf + hr) / 2;
  c.y += (yt - c.y) * Math.min(1, dt * 14);
  // springs: nose dips under braking, squats under power, leans out of corners
  const S = c.spec;
  const tp = clamp(-c.ax * 0.011 * S.roll, -0.09, 0.09), tr = clamp(c.ay * 0.012 * S.roll, -0.11, 0.11);
  c.pv += ((tp - c.pitch) * 90 - c.pv * 11) * dt; c.pitch += c.pv * dt;
  c.rv += ((tr - c.roll) * 80 - c.rv * 10) * dt; c.roll += c.rv * dt;
  c.root.position.set(c.x, c.y + 0.02, c.z); c.root.rotation.y = c.h;
  c.tilt.rotation.x = c.pitch - Math.atan2(hf - hr, c.L);
  c.tilt.rotation.z = c.roll + Math.atan2(hL - hR, c.track);
  for (const w of c.wheels) w.rotation.set(c.spin, w.userData.front ? c.delta : 0, 0, 'YXZ');
}

// ------------------------------------------------------------------ smoke, sparks and skid marks
export function makeFX(scene, ground) {
  const N = 500, pos = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N), col = new Float32Array(N * 3);
  const P = Array.from({ length: N }, () => ({ life: 0 }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1)); geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uScale: { value: 300 } },
    vertexShader: `attribute float aSize, aAlpha; attribute vec3 aCol; uniform float uScale; varying float vA; varying vec3 vC;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / max(0.1, -mv.z); vA = aAlpha; vC = aCol; }`,
    fragmentShader: `varying float vA; varying vec3 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d) * 4.0; if (r > 1.0) discard; gl_FragColor = vec4(vC, vA * (1.0 - r) * (1.0 - r)); }`,
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts);
  let next = 0;
  function emit(x, y, z, vx, vy, vz, life, s0, s1, a0, r, g, b, grav = 0) {
    const p = P[next]; next = (next + 1) % N;
    Object.assign(p, { x, y, z, vx, vy, vz, life, max: life, s0, s1, a0, r, g, b, grav });
  }
  const smoke = (x, y, z, k = 1, dark = 0, vx = 0, vz = 0) => { const v = 0.78 + Math.random() * 0.15 - dark * 0.55; emit(x + (Math.random() - 0.5) * 0.4, y, z + (Math.random() - 0.5) * 0.4, vx * 0.3 + (Math.random() - 0.5) * 1.2, 0.35 + Math.random() * 0.5, vz * 0.3 + (Math.random() - 0.5) * 1.2, 1.4 + Math.random() * 1.2, 0.6 * k, 3.2 * k, 0.12 + dark * 0.14, v, v, v); };
  const sparks = (x, y, z, n = 8) => { for (let i = 0; i < n; i++) emit(x, y, z, (Math.random() - 0.5) * 7, 1 + Math.random() * 3.5, (Math.random() - 0.5) * 7, 0.25 + Math.random() * 0.3, 0.07, 0.03, 1, 1, 0.75 + Math.random() * 0.2, 0.3, -14); };

  // skid marks: a ring of dark strips laid down behind sliding tyres
  const M = 1400, sp = new Float32Array(M * 18);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const skid = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  skid.frustumCulled = false; skid.renderOrder = 1; scene.add(skid);
  let si = 0, used = 0;
  function mark(key, x, z, on, last) { // last: per-wheel state object
    if (!on) { last[key] = null; return; }
    const y = ground(x, z) + 0.015, l = last[key];
    if (l && Math.hypot(x - l[0], z - l[1]) < 0.12) return;
    if (l && Math.hypot(x - l[0], z - l[1]) < 2.5) {
      const dx = x - l[0], dz = z - l[1], dl = Math.hypot(dx, dz), ox = (-dz / dl) * 0.11, oz = (dx / dl) * 0.11, o = si * 18;
      sp.set([l[0] - ox, l[2], l[1] - oz, l[0] + ox, l[2], l[1] + oz, x + ox, y, z + oz, l[0] - ox, l[2], l[1] - oz, x + ox, y, z + oz, x - ox, y, z - oz], o);
      si = (si + 1) % M; used = Math.min(M, used + 1);
      sg.attributes.position.needsUpdate = true; sg.setDrawRange(0, used * 6);
    }
    last[key] = [x, z, y];
  }
  function update(dt, camera, renderer) {
    mat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    for (let i = 0; i < N; i++) {
      const p = P[i];
      if (p.life > 0) {
        p.life -= dt; p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.grav) { if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.3; } } else { p.vx *= 1 - dt; p.vz *= 1 - dt; }
        const t = 1 - p.life / p.max;
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; size[i] = p.s0 + (p.s1 - p.s0) * t; alpha[i] = p.a0 * (1 - t) * (p.grav ? 1 : Math.min(1, t * 6));
        col[i * 3] = p.r; col[i * 3 + 1] = p.g; col[i * 3 + 2] = p.b;
      } else alpha[i] = 0;
    }
    for (const k of ['position', 'aSize', 'aAlpha', 'aCol']) geo.attributes[k].needsUpdate = true;
  }
  const mist = new THREE.Color();
  const paint = (x, y, z, hex, vx = 0, vy = 0, vz = 0) => { mist.set(hex); emit(x + (Math.random() - 0.5) * 0.15, y + (Math.random() - 0.5) * 0.15, z + (Math.random() - 0.5) * 0.15, vx + (Math.random() - 0.5) * 0.6, vy + 0.1 + Math.random() * 0.3, vz + (Math.random() - 0.5) * 0.6, 0.5 + Math.random() * 0.4, 0.08, 0.45, 0.35, mist.r, mist.g, mist.b); }; // spray-paint mist
  return { smoke, sparks, mark, update, paint };
}
