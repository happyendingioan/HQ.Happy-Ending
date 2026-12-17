import { viewPane } from './views.js';
/*
  The Happy Rooms office floor, laid out from Ioan's floor plan (26 Nov 2026).
  Everything is laid out here: the walls, the furniture (from the office asset pack in office/office.glb), where you
  can walk, and the spots the hallway code hangs things on.

  Coordinates (metres): x across, z away from the meeting room door. The door to Ross's meeting room (the board room)
  is at x 0, z 0, in reception's front wall; you arrive in reception facing it. y is up; the ceiling is at H.

    reception        x -7.3..3.35, z 0..7.2   the fitted desk, the seating area and the TV, the arcade, the water cooler,
                                              glass double doors out to the street
    the office       x 4.2..20.3,  z 0..14.3  in through the gap in the long partition: the big desk off the right-hand
                                              wall, cabinets and printers, the breakout area under the windows, the sofa
    the gallery      x -7.7..7.2,  z 11.5..23.9  off the top of the office: three projects from the website, four pillars
    the kitchen      x 13.3..20.3, z -6..0    behind the office's front wall (hallgame.js builds it)
    the toilets      x 20.3..26.8, z 0..7.2   through the right-hand wall (hallgame.js)
    the crawlway     behind the little door in the right-hand wall, by the cabinets (low: crouch to get in)

  Performance: low-poly furniture; every static piece sharing a material is merged into one mesh, so the whole floor
  draws in a few dozen calls. Pictures and videos for the gallery and whiteboard load later, as needed.
*/
export const FZ = 24; // (the kitchen's and the toilets' own frame: hallgame.js builds each room as if its door were in a wall at z = FZ)
export const ROOM = { x0: -7.7, x1: 20.3, z0: 0, z1: 23.9 };
export const RECEPTION = { x0: -7.3, x1: 3.35, z0: 0, z1: 7.2 }, OFFICE = { x0: 4.2, x1: 20.3, z0: 0, z1: 14.3 };
export const GALLERY = { x0: -7.7, x1: 7.2, z0: 11.5, z1: 23.9 };
export const KITCHEN = { x0: 13.3, x1: 20.3, z0: -6, z1: 0 }, TOILETS = { x0: 20.3, x1: 26.8, z0: 0, z1: 7.2 };
export const TUNNEL = { x0: 20.3, x1: 61.3, z0: 12.1, z1: 12.9, h: 1.05 }, LITTLE_DOOR = { z: 12.5, w: .7, h: .98 };
const S = .85; // the asset pack is a little over life size

export function buildOffice(ctx){
  const { THREE, scene, paint, H, renderer } = ctx, decor = ctx.decor || {};
  const root = new THREE.Group(); root.name = 'office'; scene.add(root);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, parent = root) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };
  const std = (color, rough = .7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
  const rep = (tex, rx, ry) => { const t = tex.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; return t; };
  const loadTex = (src, rx = 1, ry = 1, near = false) => { const t = new THREE.TextureLoader().load(src); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = maxAniso; if(near){ t.magFilter = THREE.NearestFilter; } return t; };
  const noise = (c, w, h, n, a) => { for(let i = 0; i < n; i++){ c.fillStyle = rnd() < .5 ? `rgba(0,0,0,${rnd() * a})` : `rgba(255,255,255,${rnd() * a})`; c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } };

  const T = .14; // wall thickness
  /* ---------- where you can walk: a grid of 10 cm cells over the whole floor ---------- */
  const GX0 = -11, GZ0 = -7, GW = 73, GD = 32, CELL = .1, NX = Math.round(GW / CELL), NZ = Math.round(GD / CELL);
  const grid = new Uint8Array(NX * NZ).fill(1); // 1 solid, 0 floor, 2 floor you have to crawl on, 3 the kitchen's or the toilets' floor (open once they're unlocked)
  const cellOf = (x, z) => { const i = Math.floor((x - GX0) / CELL), j = Math.floor((z - GZ0) / CELL); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; };
  function fillRect(x0, z0, x1, z1, v){ for(let z = Math.max(z0, GZ0); z < Math.min(z1, GZ0 + GD); z += CELL / 2) for(let x = Math.max(x0, GX0); x < Math.min(x1, GX0 + GW); x += CELL / 2){ const k = cellOf(x, z); if(k >= 0) grid[k] = v; } }
  // a solid box (furniture), turned by ry, centred on x, z: w across and d deep before turning
  function block(x, z, w, d, ry = 0, pad = 0){
    const c = Math.cos(ry), s = Math.sin(ry), hw = w / 2 + pad, hd = d / 2 + pad, r = Math.hypot(hw, hd);
    for(let zz = z - r; zz <= z + r; zz += CELL / 2) for(let xx = x - r; xx <= x + r; xx += CELL / 2){
      const dx = xx - x, dz = zz - z, lx = dx * c - dz * s, lz = dx * s + dz * c;
      if(Math.abs(lx) <= hw && Math.abs(lz) <= hd){ const k = cellOf(xx, zz); if(k >= 0) grid[k] = 1; }
    }
  }
  const rect = (r, v) => fillRect(r.x0, r.z0, r.x1, r.z1, v);
  rect(RECEPTION, 0); rect(OFFICE, 0); fillRect(RECEPTION.x1, 0, OFFICE.x0, OFFICE.z1, 0);
  fillRect(GALLERY.x0, GALLERY.z0, RECEPTION.x1, 14.3, 0); fillRect(GALLERY.x0, 14.3, GALLERY.x1, GALLERY.z1, 0);
  rect(KITCHEN, 3); rect(TOILETS, 3);
  fillRect(TUNNEL.x0 - .3, TUNNEL.z0, TUNNEL.x1, TUNNEL.z1, 2);
  // furniture that can be shoved about (physics.js): counted in a layer of its own, so it can come out and go back in somewhere else
  const furn = new Uint8Array(NX * NZ);
  function footCells(x, z, w, d, ry){
    const c = Math.cos(ry), s = Math.sin(ry), hw = w / 2, hd = d / 2, r = Math.hypot(hw, hd), out = new Set();
    for(let zz = z - r; zz <= z + r; zz += CELL / 2) for(let xx = x - r; xx <= x + r; xx += CELL / 2){
      const dx = xx - x, dz = zz - z, lx = dx * c - dz * s, lz = dx * s + dz * c;
      if(Math.abs(lx) <= hw && Math.abs(lz) <= hd){ const k = cellOf(xx, zz); if(k >= 0) out.add(k); }
    }
    return out;
  }
  // where a movable thing stands in the walking grid now (on: false takes it out: picked up, or knocked over)
  function moveFoot(p, x, z, ry, on = true){
    const f = p.foot; if(!f) return;
    if(f.cells) for(const k of f.cells) if(furn[k]) furn[k]--;
    f.cells = on ? footCells(x, z, f.w, f.d, ry) : null;
    if(f.cells) for(const k of f.cells) furn[k]++;
    f.x = x; f.z = z; f.ry = ry; f.on = on;
  }
  const cell = (x, z) => { const k = cellOf(x, z); if(k < 0) return 1; const v = grid[k]; return v !== 1 && furn[k] ? 1 : v; };
  const walkable = (x, z, crouched) => { const v = cell(x, z); return v === 0 || (v === 2 && crouched); };
  const lowAt = (x, z) => cell(x, z) === 2;

  /* ---------- materials ---------- */
  const wallTex = paint(256, 256, (c, w, h) => { c.fillStyle = '#ebe7dd'; c.fillRect(0, 0, w, h); noise(c, w, h, 3000, .035); });
  const M = {
    // the backrooms: mono-yellow wallpaper, old yellow carpet, acoustic ceiling tiles (hall.js paints them; the uv here is in 2 m units)
    wall: new THREE.MeshStandardMaterial({ map: decor.wallpaper ? rep(decor.wallpaper, 3.75, 1) : rep(wallTex, 1, 1), roughness: .95 }),
    black: std('#17171a', .8),
    galleryWall: std('#f7f6f2', .95),
    skirting: std('#3a3a3e', .6),
    trim: std('#d9d4c8', .6),
    carpet: new THREE.MeshStandardMaterial({ map: loadTex('office/carpet.jpg', 32 / 1.2, 24 / 1.2), color: '#a9a49a', roughness: 1 }),
    tiles: new THREE.MeshStandardMaterial({ map: rep(paint(256, 256, (c, w, h) => { c.fillStyle = '#26262a'; c.fillRect(0, 0, w, h); for(let i = 0; i < 2; i++) for(let j = 0; j < 2; j++){ c.fillStyle = (i + j) % 2 ? '#2c2c31' : '#232327'; c.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); } noise(c, w, h, 2500, .05); }), 32 / 1.2, 7 / 1.2), roughness: .35, metalness: .1 }),
    concrete: new THREE.MeshStandardMaterial({ map: rep(paint(256, 256, (c, w, h) => { c.fillStyle = '#cfccc4'; c.fillRect(0, 0, w, h); noise(c, w, h, 7000, .06); for(let i = 0; i < 6; i++){ const g = c.createRadialGradient(rnd() * w, rnd() * h, 2, rnd() * w, rnd() * h, 90); g.addColorStop(0, 'rgba(120,115,100,.10)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } }), 16 / 3, 22 / 3), roughness: .4 }),
    ceiling: new THREE.MeshStandardMaterial({ map: rep(paint(256, 256, (c, w, h) => { c.fillStyle = '#e6e3d8'; c.fillRect(0, 0, w, h); noise(c, w, h, 2500, .06); c.fillStyle = '#c7c2b2'; for(let i = 0; i <= 2; i++){ c.fillRect(i * 128 - 2, 0, 4, h); c.fillRect(0, i * 128 - 2, w, 4); } }), 1, 1), roughness: 1 }),
    panel: new THREE.MeshBasicMaterial({ color: '#fffbea', toneMapped: false }),
    earth: new THREE.MeshStandardMaterial({ map: rep(paint(128, 128, (c, w, h) => { c.fillStyle = '#4a3324'; c.fillRect(0, 0, w, h); noise(c, w, h, 3000, .2); for(let i = 0; i < 30; i++){ c.fillStyle = `rgba(30,18,10,${.2 + rnd() * .3})`; c.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 10, 1 + rnd() * 3); } }), 6, 1), roughness: 1 }),
    wood: std('#8a5a32', .6),
    yellow: std('#f2c21b', .5),
  };
  const maps = { ceiling: decor.ceilingTex || M.ceiling.map };
  if(decor.carpet){ M.carpet = new THREE.MeshStandardMaterial({ map: rep(decor.carpet, 32 / 1.5, 24 / 1.5), roughness: 1 }); }
  const rug = paint(512, 256, (c, w, h) => { c.fillStyle = '#f2c21b'; c.fillRect(0, 0, w, h); c.strokeStyle = '#17171a'; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = '#17171a'; c.font = '700 64px Anton, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('HAPPY ENDING', w / 2, h / 2 - 24); c.font = '700 30px Anton, Impact, sans-serif'; c.fillText('A G E N C Y', w / 2, h / 2 + 40); noise(c, w, h, 4000, .08); });
  M.glass = new THREE.MeshStandardMaterial({ color: '#cfe6ee', roughness: .05, metalness: .3, transparent: true, opacity: .28, depthWrite: false });
  M.steel = std('#b9bdc2', .3, { metalness: .6 });
  M.white = std('#f1efe8', .5);
  M.laminate = std('#e9e5da', .45);

  /* ---------- floors and ceilings ---------- */
  const floorRect = (x0, z0, x1, z1, mat, y = 0) => { const m = add(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat, (x0 + x1) / 2, y, (z0 + z1) / 2, -Math.PI / 2); return m; };
  const carpet = (x0, z0, x1, z1) => { const m = M.carpet.clone(); m.map = M.carpet.map.clone(); m.map.repeat.set((x1 - x0) / 1.5, (z1 - z0) / 1.5); m.map.needsUpdate = true; floorRect(x0, z0, x1, z1, m); };
  carpet(RECEPTION.x1, 0, OFFICE.x1, OFFICE.z1); carpet(RECEPTION.x0, 0, RECEPTION.x1, RECEPTION.z1);
  const concrete = (x0, z0, x1, z1) => { const m = M.concrete.clone(); m.map = M.concrete.map.clone(); m.map.repeat.set((x1 - x0) / 3, (z1 - z0) / 3); m.map.needsUpdate = true; floorRect(x0, z0, x1, z1, m, .001); };
  concrete(GALLERY.x0, GALLERY.z0, RECEPTION.x1, 14.3); concrete(GALLERY.x0, 14.3, GALLERY.x1, GALLERY.z1);
  const ceiling = (x0, z0, x1, z1, y = H) => { const m = M.ceiling.clone(); m.map = rep(maps.ceiling, (x1 - x0) / 2.4, (z1 - z0) / 2.4); add(new THREE.PlaneGeometry(x1 - x0, z1 - z0), m, (x0 + x1) / 2, y, (z0 + z1) / 2, Math.PI / 2); };
  ceiling(RECEPTION.x1, 0, OFFICE.x1, OFFICE.z1); ceiling(RECEPTION.x0, 0, RECEPTION.x1, RECEPTION.z1);
  const GH = H + .6; // the gallery's ceiling is higher
  const galleryCeil = std('#f4f3ef', 1);
  add(new THREE.PlaneGeometry(RECEPTION.x1 - GALLERY.x0, 14.3 - GALLERY.z0), galleryCeil, (GALLERY.x0 + RECEPTION.x1) / 2, GH, (GALLERY.z0 + 14.3) / 2, Math.PI / 2);
  add(new THREE.PlaneGeometry(GALLERY.x1 - GALLERY.x0, GALLERY.z1 - 14.3), galleryCeil, (GALLERY.x0 + GALLERY.x1) / 2, GH, (14.3 + GALLERY.z1) / 2, Math.PI / 2);
  const fascia = new THREE.MeshStandardMaterial({ color: '#f4f3ef', roughness: 1, side: THREE.DoubleSide });
  add(new THREE.PlaneGeometry(GALLERY.x1 - RECEPTION.x1, GH - H), fascia, (RECEPTION.x1 + GALLERY.x1) / 2, (H + GH) / 2, 14.3);
  add(new THREE.PlaneGeometry(14.3 - GALLERY.z0, GH - H), fascia, RECEPTION.x1, (H + GH) / 2, (GALLERY.z0 + 14.3) / 2, 0, Math.PI / 2);

  /* ---------- walls: boxes, merged by material ---------- */
  const wallParts = new Map();
  const part = (mat, geo, x, y, z, ry = 0) => { const o = new THREE.Object3D(); o.position.set(x, y, z); o.rotation.y = ry; o.updateMatrix(); const g = geo.applyMatrix4(o.matrix); if(!wallParts.has(mat)) wallParts.set(mat, []); wallParts.get(mat).push(g); };
  // a straight wall from (x0, z0) to (x1, z1) with gaps: [from, to, gapHeight] measured along it; y0..y1 high
  function wall(x0, z0, x1, z1, mat = M.wall, gaps = [], y0 = 0, y1 = H, skirt = true){
    const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len, ry = -Math.atan2(uz, ux);
    const at = (s, y, h, a, b) => { const l = b - a; if(l <= .001) return; part(mat, new THREE.BoxGeometry(l, h, T), x0 + ux * (a + l / 2), y + h / 2, z0 + uz * (a + l / 2), ry); };
    let s = 0;
    for(const [a, b, gh] of [...gaps].sort((p, q) => p[0] - q[0])){
      at(0, y0, y1 - y0, s, a);
      if(gh < y1) at(0, gh, y1 - gh, a, b);    // above the opening
      s = b;
    }
    at(0, y0, y1 - y0, s, len);
    if(skirt) for(const side of [-1, 1]){ // skirting both sides, broken at the openings
      let s2 = 0; const segs = [];
      for(const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])){ segs.push([s2, a]); s2 = b; } segs.push([s2, len]);
      for(const [a, b] of segs) if(b - a > .05) part(M.skirting, new THREE.BoxGeometry(b - a, .1, .02), x0 + ux * (a + b) / 2 - uz * side * (T / 2 + .01), .05, z0 + uz * (a + b) / 2 + ux * side * (T / 2 + .01), ry);
    }
    // and the grid: walls are solid, openings below their height aren't
    for(let d = 0; d <= len; d += CELL / 2){
      const g = gaps.find(([a, b]) => d > a + .02 && d < b - .02), v = g ? (g[2] > 1.2 ? -1 : 2) : 1; // tall openings: walk through; low ones: crawl
      if(v < 0) continue;
      const x = x0 + ux * d, z = z0 + uz * d; fillRect(x - T / 2 - .02, z - T / 2 - .02, x + T / 2 + .02, z + T / 2 + .02, v);
    }
  }
  const DOOR_W = 1.1, DOOR_H = 2.2; // the meeting room door (hall.js hangs it)
  const KDOOR = { x: 18.4, z: 0 }, TDOOR = { x: OFFICE.x1, z: 1.8 }, GLASS = { z0: 1.9, z1: 3.7, h: 2.45 };
  // the front wall: reception and the office, with the board room door, and the kitchen door
  wall(RECEPTION.x0, 0, OFFICE.x1, 0, M.wall, [[-RECEPTION.x0 - DOOR_W / 2, -RECEPTION.x0 + DOOR_W / 2, DOOR_H], [KDOOR.x - .5 - RECEPTION.x0, KDOOR.x + .5 - RECEPTION.x0, 2.1]]);
  // reception's outside wall, with the glass double doors (out to the street: you can't leave), and its back wall
  wall(RECEPTION.x0, 0, RECEPTION.x0, RECEPTION.z1, M.wall, [[GLASS.z0, GLASS.z1, GLASS.h]]);
  wall(RECEPTION.x0, RECEPTION.z1, RECEPTION.x1, RECEPTION.z1);
  // the long partition between reception and the office: a chunky one, with the way through near the front
  const PART = { x0: RECEPTION.x1, x1: OFFICE.x0 };
  const solidBox = (x0, z0, x1, z1, mat = M.wall, h = H) => { part(mat, new THREE.BoxGeometry(x1 - x0, h, z1 - z0), (x0 + x1) / 2, h / 2, (z0 + z1) / 2); fillRect(x0 - .02, z0 - .02, x1 + .02, z1 + .02, 1);
    for(const [a, b, c, d] of [[x0, z0 - .01, x1, z0 - .01], [x0, z1 + .01, x1, z1 + .01], [x0 - .01, z0, x0 - .01, z1], [x1 + .01, z0, x1 + .01, z1]]) part(M.skirting, new THREE.BoxGeometry(Math.max(.02, Math.abs(c - a)), .1, Math.max(.02, Math.abs(d - b))), (a + c) / 2, .05, (b + d) / 2); };
  solidBox(PART.x0, 0, PART.x1, 1.6); solidBox(PART.x0, 4.05, PART.x1, GALLERY.z0); // (solid: the stationery cupboard's door is in it)
  // the big pillars in the office are plasterboard right through: in blocks (physics.js knocks them out with the sledgehammer,
  // a grenade, a rocket). The wall by the vending machine (the stationery cupboard's) and the front one (the security room's) stay put
  const breakWalls = [];
  function breakable(x0, z0, x1, z1, cell = .82){
    const rows = 5, rh = H / rows, nx = Math.max(1, Math.round((x1 - x0) / cell)), nz = Math.max(1, Math.round((z1 - z0) / cell)), w = (x1 - x0) / nx, d = (z1 - z0) / nz;
    fillRect(x0 - .02, z0 - .02, x1 + .02, z1 + .02, 1);
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(w, rh, d), M.wall, nx * nz * rows), panels = [], o = new THREE.Object3D(), W = { panels, mesh };
    for(let a = 0; a < nx; a++) for(let b = 0; b < nz; b++) for(let r = 0; r < rows; r++){
      const pn = { i: panels.length, a, b, r, x: x0 + w * (a + .5), y: rh * (r + .5), z: z0 + d * (b + .5), w, h: rh, d, hp: 3, wall: W };
      o.position.set(pn.x, pn.y, pn.z); o.updateMatrix(); mesh.setMatrixAt(pn.i, o.matrix); panels.push(pn);
    }
    mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
    for(const [a, b, c, e] of [[x0, z0 - .01, x1, z0 - .01], [x0, z1 + .01, x1, z1 + .01], [x0 - .01, z0, x0 - .01, z1], [x1 + .01, z0, x1 + .01, z1]]) part(M.skirting, new THREE.BoxGeometry(Math.max(.02, Math.abs(c - a)), .1, Math.max(.02, Math.abs(e - b))), (a + c) / 2, .05, (b + e) / 2);
    // a block's way through: tall enough to walk, low enough to crawl, or still wall
    W.open = pn => {
      let k = 0; while(k < rows && panels.find(p => p.a === pn.a && p.b === pn.b && p.r === k).gone) k++;
      const h = k * rh, v = h >= 2 ? 0 : h >= .85 ? 2 : 1;
      fillRect(pn.x - w / 2 + .02, pn.z - d / 2 + .02, pn.x + w / 2 - .02, pn.z + d / 2 - .02, v);
    };
    breakWalls.push(W); return W;
  }
  /* ---------- the armoury: a long white room nobody can reach, in the dead space behind reception. You only get in by the door
     behind the vending machine (eggs.js), and it doesn't lead here, not really: it's far bigger than the gap behind that wall.
     Lit display walls, glossy black cabinets, round lights in the ceiling; every gun on the walls works (physics.js) ---------- */
  const armoury = (() => {
    const X0 = -7.15, X1 = 3.27, Z0 = 7.32, Z1 = 11.38, AH = 3.3, ZC = (Z0 + Z1) / 2, L = X1 - X0, W = Z1 - Z0;
    const g = new THREE.Group(); g.name = 'armoury'; g.userData.room = true; g.visible = false; root.add(g);
    const A = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => add(geo, mat, x, y, z, rx, ry, rz, g);
    const white = std('#f3f3f0', .55, { emissive: '#b9b9b4' }), black = std('#0c0c0f', .18, { metalness: .2 }), chrome = std('#c9ced4', .25, { metalness: .5, emissive: '#2a2c30' });
    const glowM = new THREE.MeshBasicMaterial({ color: '#f6f8ff', toneMapped: false }), lampM = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    // the shell: floor (glossy black), ceiling, walls
    A(new THREE.PlaneGeometry(L, W), std('#060608', .12, { metalness: .3 }), (X0 + X1) / 2, .002, ZC, -Math.PI / 2);
    A(new THREE.PlaneGeometry(L, W), std('#dcdcd8', .6, { emissive: '#7c7c78' }), (X0 + X1) / 2, AH, ZC, Math.PI / 2);
    A(new THREE.PlaneGeometry(L, AH), white, (X0 + X1) / 2, AH / 2, Z0, 0, 0);
    A(new THREE.PlaneGeometry(L, AH), white, (X0 + X1) / 2, AH / 2, Z1, 0, Math.PI);
    A(new THREE.PlaneGeometry(W, AH), white, X0, AH / 2, ZC, 0, Math.PI / 2);
    A(new THREE.PlaneGeometry(W, AH), white, X1, AH / 2, ZC, 0, -Math.PI / 2);
    // round lights, in a row down the middle, each in a shallow ring
    for(let x = X0 + 1.4; x < X1 - .8; x += 2.35){
      A(new THREE.CircleGeometry(.78, 40), lampM, x, AH - .02, ZC, Math.PI / 2);
      A(new THREE.TorusGeometry(.8, .025, 6, 48), std('#d6d6d2', .5), x, AH - .025, ZC, Math.PI / 2);
    }
    // the long walls: black cabinets below, lit display panels above (the guns hang on these), black uprights between
    const slots = [];
    for(const side of [0, 1]){
      const z = side ? Z1 : Z0, dir = side ? -1 : 1, ry = side ? Math.PI : 0;
      A(new THREE.BoxGeometry(L - 1.6, .92, .55), black, (X0 + X1) / 2 - .35, .46, z + dir * .275);
      A(new THREE.BoxGeometry(L - 1.6, .025, .57), chrome, (X0 + X1) / 2 - .35, .935, z + dir * .285);
      A(new THREE.PlaneGeometry(L - 1.6, 1.45), glowM, (X0 + X1) / 2 - .35, 1.95, z + dir * .012, 0, ry);
      for(let x = X0 + .45; x <= X1 - .7 + .01; x += (L - 1.6) / 4) A(new THREE.BoxGeometry(.06, 1.6, .06), black, x, 1.95, z + dir * .04);
      A(new THREE.BoxGeometry(L - 1.6, .05, .08), black, (X0 + X1) / 2 - .35, 2.7, z + dir * .04); A(new THREE.BoxGeometry(L - 1.6, .05, .08), black, (X0 + X1) / 2 - .35, 1.2, z + dir * .04);
      fillRect(X0 + .4, side ? Z1 - .62 : Z0, X1 - .7, side ? Z1 : Z0 + .62, 1);
      // guns hung on each panel, on their sides, barrels along the wall: two to a panel (one, for the big one)
      const yw = new THREE.Vector3(side ? 1 : -1, 0, 0), zw = new THREE.Vector3(0, 1, 0), xw = new THREE.Vector3().crossVectors(yw, zw);
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xw, yw, zw));
      const per = side ? [2, 2, 1, 2] : [2, 2, 2, 2], w = (L - 1.6) / 4;
      per.forEach((n, i) => { for(let r = 0; r < n; r++) slots.push({ wall: side, pos: new THREE.Vector3(X0 + .45 + w * (i + .5), n === 1 ? 1.95 : r ? 1.6 : 2.3, z + dir * .09), q, along: yw }); });
    }
    // (the lights, again in the glossy floor: a faint reflection)
    for(let x = X0 + 1.4; x < X1 - .8; x += 2.35) A(new THREE.CircleGeometry(.7, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .16, depthWrite: false, toneMapped: false }), x, .006, ZC, -Math.PI / 2);
    // the far end: a pedestal, lit from below, with the smallest gun in the room on it
    A(new THREE.CylinderGeometry(.32, .38, 1.02, 32), white, X0 + .9, .51, ZC);
    A(new THREE.CylinderGeometry(.34, .34, .02, 32), glowM, X0 + .9, 1.03, ZC);
    A(new THREE.TorusGeometry(.4, .012, 6, 40), new THREE.MeshBasicMaterial({ color: '#8fd8ff', toneMapped: false }), X0 + .9, .02, ZC, Math.PI / 2);
    block(X0 + .9, ZC, .8, .8);
    { const yw = new THREE.Vector3(0, 0, 1), zw = new THREE.Vector3(0, 1, 0), xw = new THREE.Vector3().crossVectors(yw, zw);
      slots.push({ wall: 2, pos: new THREE.Vector3(X0 + .9, 1.09, ZC), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xw, yw, zw)), along: yw }); }
    // the long table down the middle: glossy black on chrome legs
    A(new THREE.BoxGeometry(4.6, .05, .9), black, -1.6, .9, ZC);
    for(const x of [-3.7, .5]) for(const dz of [-.33, .33]) A(new THREE.CylinderGeometry(.03, .03, .88, 10), chrome, x, .44, ZC + dz);
    block(-1.6, ZC, 4.7, 1.0);
    // the way out: a plain white door in the end wall, a thin dark gap round it, and a sign
    A(new THREE.PlaneGeometry(.96, 2.16), std('#1b1b1e', .6), X1 - .004, 1.08, ZC, 0, -Math.PI / 2);
    A(new THREE.PlaneGeometry(.9, 2.12), std('#fbfbf8', .5, { emissive: '#d0d0cc' }), X1 - .008, 1.06, ZC, 0, -Math.PI / 2);
    A(new THREE.BoxGeometry(.02, .02, .14), chrome, X1 - .03, 1.02, ZC - .32);
    const sign = paint(256, 64, (c, w, h) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.fillStyle = '#7dffb0'; c.font = '700 36px "Bricolage Grotesque", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('BACK TO WORK →', w / 2, h / 2 + 2); });
    A(new THREE.PlaneGeometry(.66, .165), new THREE.MeshBasicMaterial({ map: sign, toneMapped: false }), X1 - .01, 2.4, ZC, 0, -Math.PI / 2);
    fillRect(X0 + .12, Z0 + .12, X1 - .12, Z1 - .12, 0);
    fillRect(X0 + .4, Z0, X1 - .7, Z0 + .62, 1); fillRect(X0 + .4, Z1 - .62, X1 - .7, Z1, 1); block(X0 + .9, ZC, .8, .8); block(-1.6, ZC, 4.7, 1.0);
    return { group: g, x0: X0, x1: X1, z0: Z0, z1: Z1, zc: ZC, slots, enter: { x: X1 - .9, z: ZC }, exit: { x: X1, z: ZC } };
  })();
  // the office: its back wall (windows over the breakout area) and its right-hand wall (the toilets, the little door)
  wall(GALLERY.x1, OFFICE.z1, OFFICE.x1, OFFICE.z1);
  wall(OFFICE.x1, 0, OFFICE.x1, OFFICE.z1, M.wall, [[TDOOR.z - .5, TDOOR.z + .5, 2.1], [LITTLE_DOOR.z - LITTLE_DOOR.w / 2, LITTLE_DOOR.z + LITTLE_DOOR.w / 2, LITTLE_DOOR.h]]);
  // pillars and chunks of wall breaking the office up (the backrooms: you never quite see all of it at once)
  breakable(12.86, 11.4, 14.57, OFFICE.z1);  // off the back wall, between the cabinets and the breakout area (it can be knocked through)
  solidBox(10.5, 0, 12.0, 2.8);              // off the front wall, by the sofa
  breakable(10.03, 5.54, 12.54, 8.86);       // the big one in the middle (it can be knocked through)
  // the gallery: white, a higher ceiling, wide open to the office at the corner
  wall(GALLERY.x0, GALLERY.z0, RECEPTION.x1, GALLERY.z0, M.galleryWall, [], 0, GH);
  wall(GALLERY.x0, GALLERY.z0, GALLERY.x0, GALLERY.z1, M.galleryWall, [], 0, GH);
  wall(GALLERY.x0, GALLERY.z1, GALLERY.x1, GALLERY.z1, M.galleryWall, [], 0, GH);
  wall(GALLERY.x1, OFFICE.z1, GALLERY.x1, GALLERY.z1, M.galleryWall, [], 0, GH);
  const GPIL = [[3.0, 15.4], [3.0, 20.3], [-3.5, 15.4], [-3.5, 20.3]];
  for(const [x, z] of GPIL) solidBox(x - .75, z - .75, x + .75, z + .75, M.galleryWall, GH);
  // the doorways that open later (hallgame.js lets you through), and the glass doors: solid for now
  fillRect(KDOOR.x - .6, -T / 2 - .02, KDOOR.x + .6, T / 2 + .02, 1);
  fillRect(OFFICE.x1 - T / 2 - .02, TDOOR.z - .6, OFFICE.x1 + T / 2 + .02, TDOOR.z + .6, 1);
  fillRect(RECEPTION.x0 - T / 2 - .02, GLASS.z0 - .1, RECEPTION.x0 + T / 2 + .02, GLASS.z1 + .1, 1);
  // the crawlway: low, dark, earthy, a long way back
  { const L = TUNNEL.x1 - TUNNEL.x0, cx = (TUNNEL.x0 + TUNNEL.x1) / 2, cz = (TUNNEL.z0 + TUNNEL.z1) / 2, w = TUNNEL.z1 - TUNNEL.z0, h = TUNNEL.h;
    M.earth.map.repeat.x = L / 2.33; // (the same grain all the way along, however long it is)
    add(new THREE.PlaneGeometry(L, w), M.earth, cx, .002, cz, -Math.PI / 2);
    add(new THREE.PlaneGeometry(L, w), M.earth, cx, h, cz, Math.PI / 2);
    add(new THREE.PlaneGeometry(L, h), M.earth, cx, h / 2, TUNNEL.z0, 0, 0);
    add(new THREE.PlaneGeometry(L, h), M.earth, cx, h / 2, TUNNEL.z1, 0, Math.PI);
    add(new THREE.PlaneGeometry(w, h), std('#120c08', 1), TUNNEL.x1, h / 2, cz, 0, -Math.PI / 2);
    for(let x = TUNNEL.x0 + 2; x < TUNNEL.x1; x += 3){ for(const sz of [-1, 1]) add(new THREE.BoxGeometry(.08, h, .06), std('#3a2616', .9), x, h / 2, cz + sz * (w / 2 - .03)); add(new THREE.BoxGeometry(.1, .07, w), std('#3a2616', .9), x, h - .035, cz); } // old timber props
    fillRect(TUNNEL.x1 - .25, TUNNEL.z0, TUNNEL.x1 + .5, TUNNEL.z1, 1);
  }
  // merge the walls
  for(const [mat, list] of wallParts){ const g = merge(list); if(g) root.add(new THREE.Mesh(g, mat)); }
  function merge(list){ // plain merge of non-indexed copies (position, normal, uv)
    if(!list.length) return null;
    const parts = list.map(g => g.index ? g.toNonIndexed() : g), out = new THREE.BufferGeometry();
    for(const name of ['position', 'normal', 'uv']){
      const size = parts[0].attributes[name].itemSize, arr = new Float32Array(parts.reduce((n, g) => n + g.attributes[name].array.length, 0));
      let k = 0; for(const g of parts){ arr.set(g.attributes[name].array, k); k += g.attributes[name].array.length; }
      out.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    // walls: uv in metres so the paint texture doesn't stretch
    const p = out.attributes.position, n = out.attributes.normal, uv = out.attributes.uv;
    for(let i = 0; i < p.count; i++){ const ax = Math.abs(n.getX(i)), az = Math.abs(n.getZ(i)); uv.setXY(i, (ax > az ? p.getZ(i) : p.getX(i)) / 2, p.getY(i) / 2); }
    return out;
  }

  /* ---------- the brand, signs ---------- */
  const logo = paint(1024, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#17171a'; c.font = '700 150px Anton, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('HAPPY ENDING', w / 2, h / 2 - 20); c.font = '700 54px Anton, Impact, sans-serif'; if('letterSpacing' in c) c.letterSpacing = '24px'; c.fillText('AGENCY', w / 2 + 12, h / 2 + 88); });
  const logoMat = new THREE.MeshBasicMaterial({ map: logo, transparent: true, toneMapped: false });
  if(document.fonts) document.fonts.load('700 40px Anton').then(() => { const c = logo.image.getContext('2d'); c.clearRect(0, 0, 1024, 256); c.fillStyle = '#17171a'; c.font = '700 150px Anton, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('HAPPY ENDING', 512, 108); c.font = '700 54px Anton, Impact, sans-serif'; if('letterSpacing' in c) c.letterSpacing = '24px'; c.fillText('AGENCY', 524, 216); logo.needsUpdate = true; rug.needsUpdate = true; }).catch(() => {});
  // the agency's smile logo on the wall behind the reception desk, as a white neon sign: the tubes (office/logo-neon.png,
  // the supplied logo turned white), a soft glow round them (office/logo-glow.png), and a little light thrown on the wall
  { const tex = src => { const t = new THREE.TextureLoader().load(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
    const LW = 1.1, LH = LW, z = RECEPTION.z1 - T / 2 - .012; // (the smile in its circle: office/logo-neon.png is square)
    const glow = add(new THREE.PlaneGeometry(LW * 1.24, LH * 1.24), new THREE.MeshBasicMaterial({ map: tex('office/logo-glow.png'), color: '#fff3dc', transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), .05, 2.2, z + .004, 0, Math.PI);
    glow.renderOrder = 2;
    add(new THREE.PlaneGeometry(LW, LH), new THREE.MeshBasicMaterial({ map: tex('office/logo-neon.png'), color: '#ffffff', transparent: true, depthWrite: false, toneMapped: false }), .05, 2.2, z - .002, 0, Math.PI).renderOrder = 3;
    const neon = new THREE.PointLight('#fff4e4', .8, 2.6, 2); neon.position.set(.05, 2.2, z - .5); root.add(neon); }
  const sign = (text, x, y, z, ry, w = 1.6, bg = '#17171a', fg = '#f2c21b') => { const t = paint(512, 128, (c, ww, hh) => { c.fillStyle = bg; c.fillRect(0, 0, ww, hh); c.fillStyle = fg; c.font = '700 64px Anton, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, ww / 2, hh / 2 + 4); }); return add(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }), x, y, z, 0, ry); };
  sign('KITCHEN', KDOOR.x, 2.45, T / 2 + .02, 0, .9);
  sign('TOILETS', OFFICE.x1 - T / 2 - .02, 2.45, TDOOR.z, -Math.PI / 2, .9);
  sign('← THE GALLERY', OFFICE.x0 + .02, 2.5, 9.4, Math.PI / 2, 1.9);
  sign('THE GALLERY', (GALLERY.x0 + GALLERY.x1) / 2, GH - .45, GALLERY.z1 - T / 2 - .02, Math.PI, 2.6, '#f7f6f2', '#17171a');

  /* ---------- windows: over the breakout area (and the kitchen's, which hallgame.js puts up) ---------- */
  const sky = paint(1024, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8fb4d8'); g.addColorStop(1, '#dfe8ee'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for(let x = 0; x < w; ){ const bw = 30 + rnd() * 70, bh = 60 + rnd() * 150; c.fillStyle = ['#7a6e64', '#8a7f74', '#5e5a58', '#9a8a7a'][Math.floor(rnd() * 4)]; c.fillRect(x, h - bh, bw, bh); c.fillStyle = 'rgba(255,240,200,.35)'; for(let yy = h - bh + 8; yy < h - 6; yy += 12) for(let xx = x + 5; xx < x + bw - 6; xx += 10) if(rnd() < .55) c.fillRect(xx, yy, 5, 6); x += bw + 2; }
    c.fillStyle = '#5a5250'; c.fillRect(620, 30, 18, 230); c.fillRect(612, 26, 34, 10); // a chimney, Truman-ish
  });
  const glassMat = new THREE.MeshBasicMaterial({ map: sky, toneMapped: false });
  function windowAt(x, y, z, ry, w = 1.9, h = 1.5, k = 0, parent = root){
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
    const pane = add(new THREE.PlaneGeometry(w, h), glassMat.clone(), 0, 0, 0, 0, 0, 0, g);
    pane.material.map = sky.clone(); pane.material.map.repeat.set(.22, 1); pane.material.map.offset.set((k * .17) % .78, 0); pane.material.map.needsUpdate = true;
    viewPane(THREE, pane, { depth: 9, size: 22 }); // (a picture out there, when there are some: views.js)
    for(const [bw, bh, bx, by] of [[w + .08, .05, 0, h / 2 + .01], [w + .08, .05, 0, -h / 2 - .01], [.05, h, w / 2 + .01, 0], [.05, h, -w / 2 - .01, 0], [.04, h, 0, 0]]) add(new THREE.BoxGeometry(bw, bh, .03), M.trim, bx, by, .01, 0, 0, 0, g);
    add(new THREE.BoxGeometry(w + .12, .04, .16), M.trim, 0, -h / 2 - .04, .07, 0, 0, 0, g);
    return g;
  }
  windowAt(8.4, 1.75, OFFICE.z1 - T / 2 - .012, Math.PI, 1.9, 1.5, 0); windowAt(10.8, 1.75, OFFICE.z1 - T / 2 - .012, Math.PI, 1.9, 1.5, 3);

  /* ---------- the glass double doors, and the street outside ---------- */
  const glassDoors = new THREE.Group(); glassDoors.position.set(RECEPTION.x0, 0, (GLASS.z0 + GLASS.z1) / 2); glassDoors.rotation.y = Math.PI / 2; root.add(glassDoors);
  { const W = GLASS.z1 - GLASS.z0, half = W / 2;
    for(const s of [-1, 1]){ // two leaves, steel framed, a push bar across each
      const cx = s * half / 2;
      add(new THREE.BoxGeometry(half - .04, GLASS.h - .1, .02), M.glass, cx, GLASS.h / 2, 0, 0, 0, 0, glassDoors);
      for(const [bw, bh, bx, by] of [[half, .07, 0, GLASS.h - .04], [half, .12, 0, .06], [.05, GLASS.h, half / 2 - .025, GLASS.h / 2], [.05, GLASS.h, -half / 2 + .025, GLASS.h / 2]]) add(new THREE.BoxGeometry(bw, bh, .06), M.steel, cx + bx, by, 0, 0, 0, 0, glassDoors);
      add(new THREE.CylinderGeometry(.018, .018, half - .25, 8), M.steel, cx, 1.05, .09, 0, 0, Math.PI / 2, glassDoors);
    }
    const vinyl = paint(512, 160, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.85)'; c.font = '700 64px Anton, Impact, sans-serif'; c.textAlign = 'center'; c.fillText('HAPPY ENDING', w / 2, 72); c.font = '400 26px system-ui, sans-serif'; c.fillText('A G E N C Y   ·   PUSH', w / 2, 120); });
    add(new THREE.PlaneGeometry(1.3, .4), new THREE.MeshBasicMaterial({ map: vinyl, transparent: true, depthWrite: false }), 0, 1.45, .035, 0, 0, 0, glassDoors);
    glassDoors.traverse(o => { o.userData.lobby = 'exit'; });
    // outside: a pavement, a kerb and a terrace across the road, lit like a grey afternoon
    const street = paint(1024, 512, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h * .55); g.addColorStop(0, '#9fb7cc'); g.addColorStop(1, '#dfe4e6'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      for(let x = 0; x < w; ){ const bw = 90 + rnd() * 120, bh = 200 + rnd() * 140, col = ['#7a5a48', '#8a6a52', '#6e6a66', '#9a7a5a'][Math.floor(rnd() * 4)]; c.fillStyle = col; c.fillRect(x, h * .78 - bh, bw, bh);
        c.fillStyle = 'rgba(30,40,50,.55)'; for(let yy = h * .78 - bh + 24; yy < h * .78 - 50; yy += 52) for(let xx = x + 14; xx < x + bw - 26; xx += 34) c.fillRect(xx, yy, 18, 30);
        c.fillStyle = '#2c2c30'; c.fillRect(x + bw * .4, h * .78 - 60, 26, 60); x += bw + 3; }
      c.fillStyle = '#3c3c40'; c.fillRect(0, h * .78, w, h * .12); c.fillStyle = '#e8e2c8'; for(let x = 20; x < w; x += 80) c.fillRect(x, h * .84, 40, 4);
      c.fillStyle = '#9a968c'; c.fillRect(0, h * .9, w, h * .1); noise(c, w, h, 6000, .05);
    });
    add(new THREE.PlaneGeometry(14, 7), new THREE.MeshBasicMaterial({ map: street, toneMapped: false, fog: false }), RECEPTION.x0 - 7, 2.6, 2.8, 0, Math.PI / 2);
    floorRect(RECEPTION.x0 - 7, -4, RECEPTION.x0 - .07, 10, std('#a19d94', .9));
  }

  /* ---------- the lights: fewer of them, further apart, each throwing a pool of light (and real shadows) ---------- */
  // Each fitting is a ceiling panel with a spotlight under it pointing straight down: bright pools where the lights
  // are, the bits between left darker (a soft fill from hall.js keeps them from going gloomy). The shadow maps are
  // drawn once, when everything's in place (and again when things move about: refreshShadows), not every frame.
  // [x, z, ceiling height, casts shadows]  (shadows: at most 8, the ones that matter: the office and reception)
  const FIX = [
    [7.2, 2.4, H, 1], [6.8, 8.6, H, 1], [9.4, 12.1, H, 1],          // the office: the front-wall shelves; the middle; the breakout
    [15.4, 3.0, H, 1], [16.4, 7.2, H, 1], [17.6, 12.3, H, 1],        // by the kitchen door; over the bank of desks; the back-wall shelves
    [-4.4, 3.3, H, 1], [1.2, 4.6, H, 0], [0, 1.5, H, 0],             // reception: the fitted desk and seating; the arcade side; in front of the boardroom door
    [-1.4, 17.6, GH, 1], [-4.6, 22.0, GH, 0], [4.2, 20.6, GH, 0],     // the gallery
  ];
  const lights = FIX.map(([x, z, y]) => [x, y - .006, z]);
  let panels;
  { const g = new THREE.PlaneGeometry(.62, .62).rotateX(Math.PI / 2), im = panels = new THREE.InstancedMesh(g, M.panel, lights.length), o = new THREE.Object3D();
    lights.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color('#ffffff')); }); root.add(im);
  }
  const spots = FIX.map(([x, z, y, shadow]) => {
    const l = new THREE.SpotLight('#ffefc8', y > H ? 29 : 24, 12, 1.05, .75, 2); l.position.set(x, y - .03, z); l.target.position.set(x, 0, z);
    root.add(l, l.target);
    if(shadow){ l.castShadow = true; l.shadow.mapSize.setScalar(ctx.touch ? 384 : 512); l.shadow.camera.near = .2; l.shadow.camera.far = 9; l.shadow.bias = -.0012; l.shadow.normalBias = .035; l.shadow.autoUpdate = true; }
    return l;
  });
  // daylight from the windows (they're pictures on the wall): a cool spill across the floor under each one
  for(const x of [8.4, 10.8]){ const l = new THREE.SpotLight('#cfe2ff', 5, 7, .75, .9, 1.3); l.position.set(x, 2.3, OFFICE.z1 - .45); l.target.position.set(x, 0, OFFICE.z1 - 3.2); root.add(l, l.target); }

  /* ---------- the furniture ---------- */
  // each entry: model, x, z, ry (turn), and options: y (raise), s (scale), solid: [w, d] footprint (or false), keep (don't merge: it's interactive)
  const PLACE = [];
  const put = (m, x, z, ry = 0, o = {}) => { PLACE.push({ m, x, z, ry, ...o }); return PLACE[PLACE.length - 1]; };
  const A = { // footprints in metres (already at the pack's scale S)
    couch_large_green: [2.7, 1.15], couch_large_pattern: [2.7, 1.15], couch_green: [1.9, 1.15], armchair_green: [1.2, 1.15], armchair_red: [1.2, 1.15], armchair_pattern: [1.2, 1.15],
    beanbag_red: [1.0, 1.0], beanbag_blue: [1.0, 1.0], beanbag_green: [1.0, 1.0],
    desk1: [1.88, .93], desk1_corner: [1.88, 1.88], book_case: [1.7, .42], book_case_small: [.85, .42], book_case_with_back: [1.72, .42],
    file_cabinet_small: [.5, .62], file_cabinet_large: [1.1, .62], file_cabinet_larger: [1.22, .6], file_cabinet_largest: [1.22, .6], file_cabinet_small_with_shelfs: [.5, .62],
    whiteboard: [1.7, .6],
  };
  // things with a weight (kilos): you can pick them up and throw them, or shove them about if they're over LIFT (physics.js)
  const MASS = { computer_monitor: 5, computer_keyboard: 1, computer_mouse: .1, computer_tower: 9, computer_tower_alt: 9, horizontal_desktop: 7,
    office_chair_black: 12, office_chair_grey_alt: 12, office_chair_fancy: 15, desk1: 40, // (the corner desk's fixed: it's built in)
    file_cabinet_small: 30, file_cabinet_small_with_shelfs: 30, file_cabinet_large: 45, file_cabinet_larger: 50, file_cabinet_largest: 55, book_case_small: 35, book_case: 45, book_case_with_back: 45,
    couch_green: 55, couch_large_green: 75, couch_large_pattern: 75, armchair_green: 24, armchair_red: 24, armchair_pattern: 24, beanbag_red: 6, beanbag_blue: 6, beanbag_green: 6 };
  const massOf = m => MASS[m] ?? (/^pen/.test(m) ? .02 : /^paper_single/.test(m) ? .01 : /^(mug|glass)/.test(m) ? .3 : /^(books|file_binder)/.test(m) ? 1.2
    : /^desk_phone/.test(m) ? 1 : /desklamp/.test(m) ? 1.5 : /^elastic_ball/.test(m) ? .1 : /^paper_stack/.test(m) ? .8 : null);
  const TOP = .757; // a desk top
  const CLUTTER = ['mug', 'mug_alt', 'mug_alt2', 'mug_alt3', 'glass', 'paper_stack', 'paper_stack_large', 'paper_single_sheet', 'pen', 'pen2', 'pen3', 'pen4', 'books', 'books_alt', 'books_alt2', 'file_binder', 'file_binder_alt', 'file_binder_alt2', 'file_binder_alt3', 'file_binder_alt4', 'elastic_ball', 'desk_phone', 'desk_phone_with_cable', 'square_desklamp', 'square_desklamp_alt', 'circular_desklamp', 'circular_desklamp_alt'];
  const CSCALE = { mug: .8, mug_alt: .8, mug_alt2: .8, mug_alt3: .8, glass: .8, books: .75, books_alt: .75, books_alt2: .75, file_binder: .8, file_binder_alt: .8, file_binder_alt2: .8, file_binder_alt3: .8, file_binder_alt4: .8, desk_phone: .8, desk_phone_with_cable: .8, square_desklamp: .8, square_desklamp_alt: .8, circular_desklamp: .8, circular_desklamp_alt: .8 };
  // a desk top's worth of stuff: x, z the middle of the desk; ry its turn (the sitter on its +z side); w, d its size
  const pick = a => a[Math.floor(rnd() * a.length)];
  function clutter(x, z, ry, n, w = 1.7, d = .8, y = TOP){
    const c = Math.cos(ry), s = Math.sin(ry);
    for(let i = 0; i < n; i++){
      const m = pick(CLUTTER), lx = (rnd() - .5) * w, lz = (rnd() - .5) * d;
      if(Math.abs(lx) < .4 && lz < .2) continue; // keep the middle of the desk for the screen and the keyboard
      put(m, x + lx * c + lz * s, z - lx * s + lz * c, ry + (rnd() - .5) * 1.4, { y, s: CSCALE[m] || 1, solid: false });
    }
  }
  // a workstation on a desk: a big screen, keyboard, mouse; a computer under the desk or on it
  function workstation(x, z, ry, sitter = 1){
    const c = Math.cos(ry), s = Math.sin(ry), at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const lift = rnd() < .3; // an old desktop box under the screen
    if(lift){ const [a, b] = at(0, -.18 * sitter); put('horizontal_desktop', a, b, ry, { y: TOP, s: .9, solid: false }); }
    { const [a, b] = at(0, -.2 * sitter); put('computer_monitor', a, b, ry + (sitter < 0 ? Math.PI : 0) + (rnd() - .5) * .2, { y: TOP + (lift ? .17 : 0), s: 1, solid: false }); }
    { const [a, b] = at(0, .2 * sitter); put('computer_keyboard', a, b, ry + (sitter < 0 ? Math.PI : 0), { y: TOP, s: 1, solid: false }); }
    { const [a, b] = at(.42, .22 * sitter); put('computer_mouse', a, b, ry + (sitter < 0 ? Math.PI : 0), { y: TOP, s: 1, solid: false }); }
    if(!lift){ const [a, b] = at(.7, -.05 * sitter); put(rnd() < .5 ? 'computer_tower' : 'computer_tower_alt', a, b, ry + (sitter < 0 ? Math.PI : 0), { s: .85, solid: false }); }
  }
  const CHAIRS = ['office_chair_black', 'office_chair_grey_alt', 'office_chair_fancy'];
  const CHAIR_SEATS = []; // (every chair's somewhere to sit: lobby.js)
  const chair = (x, z, ry) => { const p = put(pick(CHAIRS), x + (rnd() - .5) * .2, z + (rnd() - .5) * .15, ry + (rnd() - .5) * .7, { solid: false }); CHAIR_SEATS.push({ x: p.x, z: p.z, heading: p.ry + Math.PI }); return p; };

  // --- reception: the fitted desk is built (below); the seating area by the TV; plants
  const SEAT_TABLE = { x: -5.45, z: 5.3 };
  put('couch_green', -3.75, 5.3, -Math.PI / 2);
  put('armchair_green', -5.45, 6.55, Math.PI);
  put('armchair_green', -5.45, 4.05, 0);
  chair(.4, 5.75, Math.PI);
  workstation(.35, 4.7, 0);
  put('desk_phone_with_cable', -.85, 4.75, .4, { y: 1.06, s: .8, solid: false });
  put('square_desklamp', 1.2, 4.55, Math.PI + .5, { y: TOP, s: .8, solid: false });
  put('paper_stack', -.9, 6.3, .2, { y: TOP, s: .9, solid: false });
  put('mug_alt2', -.7, 5.9, 0, { y: TOP, s: .8, solid: false });
  put('file_binder_alt2', -1.05, 6.7, Math.PI / 2, { y: TOP, s: .8, solid: false });
  put('book_case_small', 2.7, RECEPTION.z1 - .3, Math.PI);
  put('books_alt', 2.7, RECEPTION.z1 - .3, Math.PI, { y: .93, s: .8, solid: false });
  put('file_binder_alt4', 2.55, RECEPTION.z1 - .3, Math.PI, { y: 1.47, s: .8, solid: false });

  // --- the big desk: a long double bench coming in from the right-hand wall, with an L where it meets the wall
  const BENCH = { a: 7.62, b: 6.69 };
  for(const [i, x] of [13.72, 15.6, 17.48].entries()){
    put('desk1', x, BENCH.a, 0); workstation(x, BENCH.a, 0); clutter(x, BENCH.a, 0, 9); chair(x, BENCH.a + .82, Math.PI);
    if(i){ put('desk1', x, BENCH.b, Math.PI); workstation(x, BENCH.b, Math.PI); clutter(x, BENCH.b, Math.PI, 9); chair(x, BENCH.b - .82, 0); }
  }
  // the end of the B side: a cabinet with the printer on it
  put('file_cabinet_larger', 13.72, BENCH.b + .1, Math.PI);
  // the corner unit against the wall: arms along the wall and carrying on the A side
  put('desk1_corner', OFFICE.x1 - .95, 7.15, Math.PI);
  put('computer_monitor', OFFICE.x1 - .45, 6.75, -Math.PI / 2, { y: TOP, s: 1, solid: false });
  put('computer_keyboard', OFFICE.x1 - .85, 6.75, -Math.PI / 2, { y: TOP, s: 1, solid: false });
  put('computer_monitor', 19.0, BENCH.a + .25, Math.PI, { y: TOP, s: 1, solid: false });
  clutter(OFFICE.x1 - .5, 7.3, -Math.PI / 2, 6, 1.6, .6);
  clutter(19.2, BENCH.a + .2, Math.PI, 4, 1.4, .5);
  chair(19.1, 6.4, Math.PI * 1.25);

  // --- cabinets and printers along the back wall, by the little door; the one pulled away from it
  put('file_cabinet_largest', 19.6, OFFICE.z1 - .38, Math.PI);
  put('file_cabinet_larger', 17.05, OFFICE.z1 - .38, Math.PI);
  put('file_cabinet_small', 15.9, OFFICE.z1 - .38, Math.PI); put('file_cabinet_small', 15.38, OFFICE.z1 - .38, Math.PI); put('file_cabinet_small_with_shelfs', 14.86, OFFICE.z1 - .38, Math.PI);
  put('file_binder', 16.85, OFFICE.z1 - .4, Math.PI, { y: .9, s: .8, solid: false }); put('file_binder_alt3', 17.0, OFFICE.z1 - .4, Math.PI, { y: .9, s: .8, solid: false });
  put('paper_stack_large', 19.4, OFFICE.z1 - .35, Math.PI, { y: 1.2, s: .8, solid: false }); put('books_alt2', 15.65, OFFICE.z1 - .4, Math.PI, { y: .62, s: .75, solid: false });
  put('file_cabinet_large', 19.25, 11.15, -Math.PI / 2 + .75); // the one that's been moved
  put('file_cabinet_larger', OFFICE.x1 - .32, 4.2, -Math.PI / 2); // by the toilets, under Employee of the Month
  put('paper_stack', OFFICE.x1 - .35, 3.8, -Math.PI / 2, { y: .9, s: .8, solid: false }); put('mug_alt3', OFFICE.x1 - .3, 4.6, 0, { y: .9, s: .8, solid: false });
  // the middle pillar: cabinets and a printer against it, on the side facing reception
  put('file_cabinet_largest', 9.7, 6.4, -Math.PI / 2); put('file_cabinet_larger', 9.72, 7.85, -Math.PI / 2);
  put('file_binder_alt', 9.7, 6.0, -Math.PI / 2, { y: 1.2, s: .8, solid: false });

  // --- the breakout area under the windows: a sofa against the wall, a round table; the whiteboard against the pillar.
  // (kept clear between here and the pillar so you can get round behind the desks)
  const BREAK = { x: 9.2, z: 11.85 };
  put('couch_green', 9.2, OFFICE.z1 - T / 2 - .6, Math.PI);
  put('beanbag_green', 11.1, 13.55, 1.2);
  const WB = put('whiteboard', 12.55, 12.85, -Math.PI / 2, { keep: true, solid: [1.7, .5] });

  // --- against the front wall by the way in from reception: cabinets either side of the second photocopier
  put('file_cabinet_larger', 5.5, .38, 0, { fixed: true }); // (the fax is on this one: it stays put)
  put('file_cabinet_small', 9.15, .38, 0); put('file_cabinet_small_with_shelfs', 9.7, .38, 0);
  put('file_binder_alt4', 5.15, .4, 0, { y: .9, s: .8, solid: false }); // (and the fax machine beside it: see below)
  put('mug_alt', 9.2, .4, 0, { y: .55, s: .8, solid: false });

  // --- the sofa by the kitchen door
  put('couch_large_green', 14.6, .72, 0);

  // --- the kitchen (hallgame.js builds it): two tables and chairs; the brochure's on the one nearer the door.
  // Tables: x in the kitchen's own frame (the door at -2.6), and how far in from the door wall
  const KTABLES = [[.8, 2.6], [-2.2, 3.0]];
  const kWorld = ([lx, d]) => ({ x: KDOOR.x - (lx + 2.6), z: KDOOR.z - d }); // (the kitchen's frame is turned right round)
  const LOUNGE = kWorld(KTABLES[1]);

  /* ---------- the long shelves: three of them, all the way along the two walls with the cabinets and printers ---------- */
  // Wall-mounted: metal uprights, brackets, deep boards, and rows of books (upright, leaning, lying in stacks, box files),
  // with gaps where hallgame.js puts things you can knock off. All the books on both walls are one mesh (coloured per
  // vertex), the boards one more, the metal one more.
  const SHELF_LEVELS = [1.6, 2.05, 2.5], SHELF_D = .3;
  const RUNS = [ // along a wall: from x0 to x1 at z (the wall's face), facing dir (+1: into +z)
    { x0: OFFICE.x0 + .2, x1: 10.42, z: T / 2, dir: 1 },             // the front wall, by the way in: the copier and cabinets under it
    { x0: 14.66, x1: OFFICE.x1 - T / 2 - .05, z: OFFICE.z1 - T / 2, dir: -1 }, // the back wall: the cabinets, the copier, the printer
  ];
  // where the knock-off-able things go: a metre-wide gap on one board each (x, level)
  const SHELF_GAPS = [[[5.3, 1.6], [6.9, 2.5], [8.3, 2.05], [9.7, 1.6]], [[15.3, 2.05], [16.6, 1.6], [18.0, 2.5], [19.4, 2.05]]];
  const shelfSpots = [];
  {
    const books = { pos: [], nor: [], col: [] }, BOOK = ['#7a1f1f', '#1f3a6a', '#2f5a3a', '#c8a040', '#e8e2d0', '#1a1a1e', '#8a5a2a', '#5a2a5a', '#d8701a', '#3a6a8a', '#a83a2a', '#f2f0e8', '#2a2a5a', '#6a7a3a'];
    const _m = new THREE.Matrix4(), _c = new THREE.Color();
    const box = (out, w, h, d, x, y, z, ry, rz, hex) => { // a box into one big list (non-indexed), turned and coloured
      const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); const o = new THREE.Object3D(); o.position.set(x, y, z); o.rotation.set(0, ry, rz); o.updateMatrix(); g.applyMatrix4(o.matrix);
      const p = g.attributes.position.array, n = g.attributes.normal.array; _c.set(hex);
      for(let i = 0; i < p.length; i++){ out.pos.push(p[i]); out.nor.push(n[i]); }
      if(out.col) for(let i = 0; i < p.length / 3; i++){ const k = .88 + ((i / 6 | 0) % 3) * .06; out.col.push(_c.r * k, _c.g * k, _c.b * k); }
    };
    const boards = { pos: [], nor: [] }, metal = { pos: [], nor: [] };
    // every book (and box file) on the shelves, so physics.js can knock them off one by one: where it is, and its triangles
    const BOOKS = [];
    const book = (w, h, d, x, y, z, ry, rz, hex, label) => { const start = books.pos.length / 3; box(books, w, h, d, x, y, z, ry, rz, hex);
      if(label) BOOKS[BOOKS.length - 1].count += 36; else BOOKS.push({ w, h, d, x, y, z, ry, rz, hex, start, count: 36 }); };
    RUNS.forEach((r, ri) => {
      const zf = (d) => r.z + r.dir * d, len = r.x1 - r.x0, gaps = SHELF_GAPS[ri];
      for(const y of SHELF_LEVELS) box(boards, len, .03, SHELF_D, (r.x0 + r.x1) / 2, y - .015, zf(SHELF_D / 2), 0, 0, '#fff');
      for(let x = r.x0 + .12; x <= r.x1 - .1; x += Math.max(.9, len / Math.round(len / 1.05))){ // uprights on the wall, a bracket under each board
        box(metal, .03, 1.5, .012, x, 2.12, zf(.006), 0, 0, '#fff');
        for(const y of SHELF_LEVELS) box(metal, .02, .04, SHELF_D - .03, x, y - .05, zf((SHELF_D - .03) / 2), 0, 0, '#fff');
      }
      for(const y of SHELF_LEVELS){
        let x = r.x0 + .04;
        while(x < r.x1 - .05){
          const gap = gaps.find(([gx, gy]) => gy === y && x > gx - .5 && x < gx + .5);
          if(gap){ x = gap[0] + .5; continue; }
          const roll = rnd();
          if(roll < .07){ x += .08 + rnd() * .2; continue; } // a gap
          if(roll < .2){ // a stack lying flat
            const n = 2 + Math.floor(rnd() * 5), w = .2 + rnd() * .08, d = .15 + rnd() * .06; let yy = y;
            for(let i = 0; i < n; i++){ const th = .025 + rnd() * .03; book(w - rnd() * .04, th, d, x + w / 2, yy + th / 2, zf(d / 2 + .03), (rnd() - .5) * .15, 0, BOOK[Math.floor(rnd() * BOOK.length)]); yy += th; }
            x += w + .02; continue;
          }
          if(roll < .3){ // box files
            const n = 2 + Math.floor(rnd() * 4), hex = ['#1a1a1e', '#2a3a6a', '#7a1f1f', '#2f5a3a'][Math.floor(rnd() * 4)];
            for(let i = 0; i < n && x < r.x1 - .1; i++){ book(.075, .32, .26, x + .04, y + .16, zf(.14), 0, 0, hex); book(.03, .06, .005, x + .04, y + .22, zf(.272), 0, 0, '#f2f0e8', true); x += .08; }
            continue;
          }
          // a run of upright books, the last one sometimes leaning on the others
          const n = 4 + Math.floor(rnd() * 12);
          for(let i = 0; i < n && x < r.x1 - .06; i++){
            if(gaps.find(([gx, gy]) => gy === y && x > gx - .52 && x < gx + .5)) break;
            const w = .022 + rnd() * .04, h = .17 + rnd() * .14, d = .14 + rnd() * .09, lean = i === n - 1 && rnd() < .4;
            if(lean){ book(w, h, d, x + w / 2 + h / 2 * .296 + .01, y + h / 2 * .955, zf(d / 2 + .02), 0, .3, BOOK[Math.floor(rnd() * BOOK.length)]); x += h * .3 + w + .04; }
            else { book(w, h, d, x + w / 2, y + h / 2, zf(d / 2 + .02), 0, 0, BOOK[Math.floor(rnd() * BOOK.length)]); x += w + .002; }
          }
          x += .01 + rnd() * .03;
        }
      }
      for(const [gx, gy] of gaps) shelfSpots.push({ x: gx, z: zf(0), ry: r.dir > 0 ? 0 : Math.PI, levels: [gy], depth: SHELF_D / 2 });
    });
    const mesh = (o, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3)); if(o.col) g.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 3)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.name = 'shelves'; root.add(m); return m; };
    const bm = mesh(books, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 })); bm.userData.books = BOOKS; bm.userData.noPhys = true;
    mesh(boards, std('#c9b48a', .7));
    mesh(metal, std('#8c9096', .4, { metalness: .5 }));
  }

  /* ---------- the fax machine, on the cabinet by the way in (lobby.js makes it work: fax Ross your ideas) ---------- */
  const fax = (() => {
    const g = new THREE.Group(); g.position.set(5.72, .9, .42); g.rotation.y = -.12; root.add(g);
    const beige = std('#d9d2bd', .6), dark = std('#2a2a2e', .5), grey = std('#8f8b80', .6);
    add(new THREE.BoxGeometry(.4, .11, .3), beige, 0, .055, 0, 0, 0, 0, g);                       // the body
    add(new THREE.BoxGeometry(.26, .035, .14), beige, .05, .118, .06, .32, 0, 0, g);              // the sloping control panel
    for(let i = 0; i < 4; i++) for(let j = 0; j < 3; j++) add(new THREE.BoxGeometry(.018, .008, .014), grey, .1 + j * .026, .14 - i * .009, .02 + i * .026, .32, 0, 0, g); // the keypad
    const lcdTex = paint(128, 32, () => {}); const lcdC = lcdTex.image.getContext('2d');
    const lcd = text => { lcdC.fillStyle = '#9fbf7a'; lcdC.fillRect(0, 0, 128, 32); lcdC.fillStyle = '#1d2a14'; lcdC.font = '700 18px monospace'; lcdC.textBaseline = 'middle'; lcdC.fillText(text, 8, 17); lcdTex.needsUpdate = true; };
    lcd('READY');
    add(new THREE.PlaneGeometry(.09, .025), new THREE.MeshBasicMaterial({ map: lcdTex }), -.03, .143, .03, .32 - Math.PI / 2, 0, 0, g); // its little screen
    add(new THREE.BoxGeometry(.07, .05, .26), dark, -.165, .135, 0, 0, 0, 0, g);                  // the handset, on its cradle down the side
    add(new THREE.BoxGeometry(.05, .02, .05), dark, -.165, .105, .1, 0, 0, 0, g); add(new THREE.BoxGeometry(.05, .02, .05), dark, -.165, .105, -.1, 0, 0, 0, g);
    add(new THREE.BoxGeometry(.24, .006, .12), grey, .03, .13, -.13, .55, 0, 0, g);                // the paper tray, tipped up at the back
    const sheet = add(new THREE.PlaneGeometry(.2, .24), std('#f6f4ee', .9, { side: THREE.DoubleSide }), .03, .19, -.17, .55 - Math.PI / 2, 0, 0, g); // a sheet waiting in it
    const out = add(new THREE.PlaneGeometry(.2, .001), std('#f6f4ee', .9, { side: THREE.DoubleSide }), .03, .03, .16, -Math.PI / 2, 0, 0, g); // what comes out the front
    block(5.72, .42, .5, .4); // (on the cabinet anyway)
    g.userData.fax = true; return { group: g, lcd, sheet, out };
  })();

  /* ---------- the photocopier (not in the pack: built) ---------- */
  const COPIER = { x: 18.3, z: OFFICE.z1 - .45, ry: Math.PI };
  const copiers = []; // (lobby.js makes them copy)
  function copier(COPIER){ const g = new THREE.Group(); g.position.set(COPIER.x, 0, COPIER.z); g.rotation.y = COPIER.ry; root.add(g); copiers.push(g);
    const body = std('#d9d6cc', .5), dark = std('#3a3a3e', .5);
    add(new THREE.BoxGeometry(.9, .75, .7), body, 0, .375, 0, 0, 0, 0, g);
    add(new THREE.BoxGeometry(.92, .08, .72), dark, 0, .79, 0, 0, 0, 0, g);
    add(new THREE.BoxGeometry(.88, .05, .62), body, 0, .855, -.03, -.05, 0, 0, g); // the lid
    add(new THREE.BoxGeometry(.3, .02, .25), std('#f6f6f2', .9), .52, .58, .05, 0, 0, -.15, g); // paper tray
    add(new THREE.BoxGeometry(.18, .1, .14), dark, -.28, .86, .36, -.6, 0, 0, g);    // control panel
    add(new THREE.PlaneGeometry(.1, .05), new THREE.MeshBasicMaterial({ color: '#7fe08a', toneMapped: false }), -.28, .885, .405, -.6 - Math.PI / 2 + Math.PI / 2, 0, 0, g);
    for(const y of [.18, .42]) add(new THREE.BoxGeometry(.8, .005, .01), dark, 0, y, .351, 0, 0, 0, g);
    block(COPIER.x, COPIER.z, .9, .7, COPIER.ry);
  }
  copier(COPIER); copier({ x: 7.7, z: .5, ry: 0 }); // by the back wall; and against the front wall by the way in
  // scuff marks where the cabinet was dragged
  { const t = paint(128, 64, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(40,30,20,.35)'; c.lineWidth = 3; for(let i = 0; i < 5; i++){ c.beginPath(); c.moveTo(10, 14 + i * 8); c.quadraticCurveTo(64, 10 + i * 9, 118, 30 + i * 6); c.stroke(); } });
    add(new THREE.PlaneGeometry(1.1, .55), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), ROOM.x1 - .75, .006, 11.9, -Math.PI / 2, 0, -.9); }
  // the little door, ajar (Being John Malkovich: floor 7½)
  const littleDoor = new THREE.Group(); littleDoor.position.set(ROOM.x1 - T / 2, 0, LITTLE_DOOR.z + LITTLE_DOOR.w / 2); littleDoor.rotation.y = -Math.PI / 2 - .9; root.add(littleDoor);
  add(new THREE.BoxGeometry(LITTLE_DOOR.w - .02, LITTLE_DOOR.h - .02, .04), std('#7a5230', .6), -(LITTLE_DOOR.w - .02) / 2, LITTLE_DOOR.h / 2, 0, 0, 0, 0, littleDoor);
  add(new THREE.SphereGeometry(.02, 8, 6), std('#c9a227', .3, { metalness: .8 }), -LITTLE_DOOR.w + .1, LITTLE_DOOR.h / 2, .03, 0, 0, 0, littleDoor);
  for(const dz of [-1, 1]) add(new THREE.BoxGeometry(.06, LITTLE_DOOR.h + .04, .05), M.trim, ROOM.x1 - T / 2 - .03, (LITTLE_DOOR.h + .04) / 2, LITTLE_DOOR.z + dz * (LITTLE_DOOR.w / 2 + .03));
  add(new THREE.BoxGeometry(.06, .05, LITTLE_DOOR.w + .1), M.trim, ROOM.x1 - T / 2 - .03, LITTLE_DOOR.h + .02, LITTLE_DOOR.z);
  // at the far end of the crawlway: something glowing (what's at the end comes later)
  // the screen at the very end (lobby.js puts the website's animation on it): unlit, not lost in the dark, and without the
  // console wobble (it's crisp, like the animation that takes over from it)
  const glowMat = () => { const m = new THREE.MeshBasicMaterial({ color: '#ffcf6a', transparent: true, opacity: .55, toneMapped: false, fog: false });
    m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);\ngl_Position = projectionMatrix * mvPosition;'); };
    m.customProgramCacheKey = () => 'nosnap'; return m; };
  const glow = add(new THREE.PlaneGeometry(TUNNEL.z1 - TUNNEL.z0 - .02, TUNNEL.h - .02), glowMat(), TUNNEL.x1 - .05, (TUNNEL.h - .02) / 2, (TUNNEL.z0 + TUNNEL.z1) / 2, 0, -Math.PI / 2);

  /* ---------- tables (built: the pack hasn't got these) ---------- */
  // reception's fitted desk: an L off the back wall, a raised counter on the visitor side, a worktop inside
  { const top = std('#f2efe6', .35), front = std('#17171a', .6), edge = M.yellow;
    const counter = (x0, z0, x1, z1) => { add(new THREE.BoxGeometry(x1 - x0, 1.05, z1 - z0), front, (x0 + x1) / 2, .525, (z0 + z1) / 2); add(new THREE.BoxGeometry(x1 - x0 + .06, .04, z1 - z0 + .06), top, (x0 + x1) / 2, 1.07, (z0 + z1) / 2); add(new THREE.BoxGeometry(x1 - x0 + .07, .05, z1 - z0 + .07), edge, (x0 + x1) / 2, .14, (z0 + z1) / 2); block((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0); };
    counter(-1.45, 4.2, 1.5, 4.5);     // along the front
    counter(-1.45, 4.5, -1.15, 7.13);  // down the side to the back wall
    add(new THREE.BoxGeometry(2.6, .04, .75), top, .2, TOP, 4.87); add(new THREE.BoxGeometry(.75, .04, 2.4), top, -.78, TOP, 5.9); // the worktop inside
    for(const [x, z] of [[1.45, 5.2], [-.42, 7.0]]) add(new THREE.CylinderGeometry(.02, .02, TOP, 6), M.steel, x, TOP / 2, z);
    block(.2, 4.87, 2.6, .75); block(-.78, 5.9, .75, 2.4);
  }
  // round coffee tables: glass on chrome (reception's, the kitchen lounge's with the brochure), and the breakout table
  // (things with a weight of their own: physics.js finds them by userData.phys. foot: their place in the walking grid)
  const loose = (g, p) => { g.userData.phys = p; if(p.foot) moveFoot(p, g.position.x, g.position.z, g.rotation.y); return p; };
  const roundTable = (x, z, r, h, mat, p) => { const g = new THREE.Group(); g.position.set(x, 0, z); root.add(g);
    const top = add(new THREE.CylinderGeometry(r, r, .035, 24), mat, 0, h, 0, 0, 0, 0, g); add(new THREE.CylinderGeometry(.03, .03, h, 8), M.steel, 0, h / 2, 0, 0, 0, 0, g); add(new THREE.CylinderGeometry(r * .5, r * .55, .02, 16), M.steel, 0, .01, 0, 0, 0, 0, g);
    if(p.glass) top.userData.glass = '#d6e3e3';
    loose(g, { foot: { w: r * 1.6, d: r * 1.6 }, flip: true, ...p }); };
  roundTable(SEAT_TABLE.x, SEAT_TABLE.z, .5, .42, std('#d6e3e3', .05, { transparent: true, opacity: .55, metalness: .2 }), { m: 'coffee_table', name: 'the coffee table', mass: 30, glass: true });
  roundTable(BREAK.x, BREAK.z, .6, .74, std('#e9e5da', .4), { m: 'breakout_table', name: 'the table', mass: 32 });
  const TABLE = LOUNGE;
  const brochure = new THREE.Group(); brochure.position.set(LOUNGE.x - .12, .765, LOUNGE.z + .05); brochure.rotation.y = .35; root.add(brochure);
  const cover = paint(256, 360, (c, w, h) => { c.fillStyle = '#17171a'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2c21b'; c.font = '700 54px Anton, Impact, sans-serif'; c.textAlign = 'left'; c.fillText('HAPPY', 22, 90); c.fillText('ENDING', 22, 150); c.font = '700 22px Anton, Impact, sans-serif'; c.fillText('A G E N C Y', 24, 186); c.fillRect(22, 300, 60, 8); c.fillStyle = '#fff'; c.font = '16px system-ui, sans-serif'; c.fillText('Who · How · Why', 24, 336); });
  add(new THREE.BoxGeometry(.22, .012, .31), [std('#f2f0ea'), std('#f2f0ea'), new THREE.MeshStandardMaterial({ map: cover, roughness: .5 }), std('#f2f0ea'), std('#f2f0ea'), std('#f2f0ea')], 0, .006, 0, 0, 0, 0, brochure);
  add(new THREE.BoxGeometry(.2, .01, .29), std('#17171a'), .16, .005, .03, 0, .5, 0, brochure); // another copy underneath, askew
  // printers: small grey boxes with a paper tray
  const printer = (x, y, z, ry) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; root.add(g); g.userData.phys = { m: 'printer', name: 'the printer', mass: 8 }; add(new THREE.BoxGeometry(.48, .26, .4), std('#d9d6cc', .5), 0, .13, 0, 0, 0, 0, g); add(new THREE.BoxGeometry(.42, .02, .2), std('#3a3a3e', .5), 0, .265, -.05, 0, 0, 0, g); add(new THREE.BoxGeometry(.3, .015, .22), std('#f6f6f2', .9), 0, .2, .26, -.25, 0, 0, g); };
  printer(13.72, .9, BENCH.b + .1, Math.PI); printer(17.05, .9, OFFICE.z1 - .4, Math.PI); printer(9.72, .9, 7.85, -Math.PI / 2);
  // the yellow mat inside the glass doors
  add(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshStandardMaterial({ map: rug, roughness: 1 }), RECEPTION.x0 + .9, .004, (GLASS.z0 + GLASS.z1) / 2, -Math.PI / 2, 0, Math.PI / 2);
  // a gallery bench
  add(new THREE.BoxGeometry(2.0, .08, .5), std('#2a2a2e', .5), -.25, .45, 17.85); for(const dx of [-.85, .85]) add(new THREE.BoxGeometry(.06, .45, .45), M.steel, -.25 + dx, .225, 17.85); block(-.25, 17.85, 2.0, .5);
  // a yellow A-frame "Caution: cleaning in progress" sign, by the mop bucket
  { const tex = paint(256, 512, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.fillStyle = '#f2cf1d';
      c.beginPath(); c.moveTo(18, 40); c.quadraticCurveTo(18, 6, 56, 6); c.lineTo(w - 56, 6); c.quadraticCurveTo(w - 18, 6, w - 18, 40); c.lineTo(w - 8, h - 70); c.lineTo(w - 8, h - 8); c.lineTo(w - 60, h - 8); c.lineTo(w - 72, h - 34); c.lineTo(72, h - 34); c.lineTo(60, h - 8); c.lineTo(8, h - 8); c.lineTo(8, h - 70); c.closePath(); c.fill();
      c.clearRect(72, 26, w - 144, 48); // the handle
      c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(8, h - 110, w - 16, 4);
      c.strokeStyle = '#17171a'; c.lineWidth = 9; c.lineJoin = 'round'; c.beginPath(); c.moveTo(w / 2, 120); c.lineTo(w / 2 + 62, 224); c.lineTo(w / 2 - 62, 224); c.closePath(); c.stroke();
      c.fillStyle = '#17171a'; c.fillRect(w / 2 - 6, 150, 12, 44); c.fillRect(w / 2 - 6, 202, 12, 12);
      c.textAlign = 'center'; c.font = '700 46px Arial, Helvetica, sans-serif'; c.fillText('Caution', w / 2, 292);
      c.font = '700 30px Arial, Helvetica, sans-serif'; c.fillText('Cleaning in', w / 2, 336); c.fillText('progress', w / 2, 372);
    });
    const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .5, side: THREE.DoubleSide, roughness: .45 });
    const g = new THREE.Group(); g.position.set(17.95, 0, 2.55); g.rotation.y = -.5; root.add(g);
    for(const s of [1, -1]){ const p = add(new THREE.PlaneGeometry(.32, .64), mat, 0, .315, s * .075, -s * .24, s > 0 ? 0 : Math.PI, 0, g); }
    loose(g, { m: 'sign', name: 'the sign', mass: 2, foot: { w: .36, d: .3 } }); }
  // something to jump over: a mop bucket, outside the kitchen and the toilets
  // the fuse box, by the kitchen door: trip the power (physics.js), reset it here (eggs.js)
  const fusebox = new THREE.Group(); fusebox.position.set(17.15, 1.5, T / 2 + .06); root.add(fusebox);
  { const grey = std('#a7abaf', .5, { metalness: .2 });
    add(new THREE.BoxGeometry(.34, .44, .12), grey, 0, 0, 0, 0, 0, 0, fusebox); add(new THREE.BoxGeometry(.3, .4, .005), std('#b9bdc1', .45), 0, 0, .062, 0, 0, 0, fusebox);
    const tri = new THREE.Shape(); tri.moveTo(-.055, -.045); tri.lineTo(.055, -.045); tri.lineTo(0, .05); tri.closePath();
    add(new THREE.ShapeGeometry(tri), std('#f2c21b', .5), 0, .1, .066, 0, 0, 0, fusebox); add(new THREE.BoxGeometry(.008, .045, .002), std('#111', .5), 0, .1, .068, 0, 0, 0, fusebox);
    add(new THREE.BoxGeometry(.03, .07, .03), std('#1a1a1a', .5), .1, -.1, .07, 0, 0, 0, fusebox); }
  const OBSTACLES = [{ kind: 'bucket', x: 17.3, z: 3.0, w: .34, d: .34, h: .3, own: true }]; // (own: built here, not in hall.js)
  { const g = new THREE.Group(); g.position.set(17.3, 0, 3.0); root.add(g); g.userData.phys = { m: 'bucket', name: 'the bucket', mass: 3, obst: OBSTACLES[0] }; add(new THREE.CylinderGeometry(.17, .14, .3, 14, 1, true), std('#f2c21b', .5, { side: THREE.DoubleSide }), 0, .15, 0, 0, 0, 0, g); add(new THREE.CircleGeometry(.14, 14), std('#7aa7c2', .2), 0, .2, 0, -Math.PI / 2, 0, 0, g); add(new THREE.TorusGeometry(.17, .008, 4, 16, Math.PI), M.steel, 0, .3, 0, 0, 0, 0, g); add(new THREE.CylinderGeometry(.012, .012, 1.1, 6), std('#8a5a32', .6), .05, .55, .05, .25, 0, -.2, g); }

  // where to sit (lobby.js): each seat faces its table
  const SEATS = [];
  const seatsFor = (t, list) => { for(const [x, z] of list) SEATS.push({ x, z, heading: Math.atan2(-(t.x - x), -(t.z - z)) }); };
  seatsFor(SEAT_TABLE, [[-3.6, 4.85], [-3.6, 5.75], [-5.45, 6.4], [-5.45, 4.2]]);
  seatsFor(BREAK, [[8.75, 13.45], [9.65, 13.45]]);
  SEATS.push(...CHAIR_SEATS); // the desk chairs, the one behind reception
  for(const x of [13.8, 14.6, 15.4]) SEATS.push({ x, z: .9, heading: Math.PI }); // the big sofa by the kitchen door
  for(const x of [-.85, .35]) SEATS.push({ x, z: 17.85, heading: Math.PI }); // the gallery bench

  /* ---------- plants (leaves from the pack, in pots) ---------- */
  const leafTex = { paradise: loadTex('office/paradise.png'), leaf: loadTex('office/leaf.png'), calathea: loadTex('office/calathea.png') };
  const leafMats = Object.fromEntries(Object.entries(leafTex).map(([k, t]) => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return [k, new THREE.MeshStandardMaterial({ map: t, alphaTest: .45, side: THREE.DoubleSide, roughness: .8 })]; }));
  const potMat = [std('#b8653a', .8), std('#2a2a2e', .6), std('#e8e4da', .6)];
  const plantParts = new Map();
  function plant(x, z, size = 1, kind = 'paradise'){
    const pot = potMat[Math.floor(rnd() * 3)], ph = .38 * size, pr = .2 * size;
    const pg = new THREE.Group(); pg.position.set(x, 0, z); root.add(pg); // (each plant a thing of its own: pick it up, throw it, smash it: physics.js)
    add(new THREE.CylinderGeometry(pr, pr * .78, ph, 14), pot, 0, ph / 2, 0, 0, 0, 0, pg);
    add(new THREE.CircleGeometry(pr * .92, 14), std('#3a2618', 1), 0, ph - .02, 0, -Math.PI / 2, 0, 0, pg);
    const leaves = [];
    const n = kind === 'paradise' ? 9 : 14, mat = leafMats[kind];
    for(let i = 0; i < n; i++){
      const a = i / n * Math.PI * 2 + rnd() * .4, tilt = .25 + rnd() * .5, len = (kind === 'paradise' ? .9 : .45) * size * (.7 + rnd() * .5);
      const g = new THREE.PlaneGeometry(len * .55, len); g.translate(0, len / 2, 0);
      if(kind === 'paradise'){ const uv = g.attributes.uv; for(let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * .5); } // left half: the big leaf
      const o = new THREE.Object3D(); o.position.set(0, ph - .03, 0); o.rotation.set(0, a, 0); o.rotateX(tilt); o.updateMatrix(); g.applyMatrix4(o.matrix);
      leaves.push(g.index ? g.toNonIndexed() : g);
    }
    const lg = new THREE.BufferGeometry();
    for(const name of ['position', 'normal', 'uv']){ const size = leaves[0].attributes[name].itemSize, arr = new Float32Array(leaves.reduce((n, p) => n + p.attributes[name].array.length, 0)); let at = 0; for(const p of leaves){ arr.set(p.attributes[name].array, at); at += p.attributes[name].array.length; } lg.setAttribute(name, new THREE.BufferAttribute(arr, size)); }
    pg.add(new THREE.Mesh(lg, mat));
    loose(pg, { m: 'plant', name: 'the plant', mass: Math.round(9 * size * size), foot: { w: pr * 2, d: pr * 2 } });
  }
  // (always against a wall or a pillar, or in a corner)
  plant(-6.95, .45, 1.1); plant(-6.95, 6.85, 1.2, 'leaf'); plant(-2.1, 6.88, 1.0);                         // reception
  plant(4.5, .42, 1.1, 'calathea'); plant(10.2, .42, .9, 'leaf'); plant(16.35, .42, .9, 'calathea');         // the office's front wall
  plant(11.25, 3.15, 1.0, 'leaf'); plant(9.75, 9.15, 1.1); plant(9.75, 5.25, 1.0, 'calathea');               // the pillars
  plant(13.3, 11.12, .9, 'calathea'); plant(19.95, 8.6, 1.0); plant(4.5, 11.1, 1.0, 'leaf'); plant(7.5, 13.95, 1.1);
  plant(-7.3, 11.9, 1.3); plant(6.8, 23.5, 1.3); plant(-7.3, 23.5, 1.3, 'leaf');                              // the gallery's corners
  plant(13.65, -.4, 1.1, 'calathea'); plant(13.65, -2.7, 1.0, 'leaf');                                        // the kitchen
  for(const [mat, list] of plantParts){ const g = new THREE.BufferGeometry(); const parts = list.map(p => p.index ? p.toNonIndexed() : p); for(const name of ['position', 'normal', 'uv']){ const size = parts[0].attributes[name].itemSize, arr = new Float32Array(parts.reduce((n, p) => n + p.attributes[name].array.length, 0)); let k = 0; for(const p of parts){ arr.set(p.attributes[name].array, k); k += p.attributes[name].array.length; } g.setAttribute(name, new THREE.BufferAttribute(arr, size)); } root.add(new THREE.Mesh(g, mat)); }

  // the hallway's own things (hall.js builds them): the arcade cabinet and the water cooler
  block(2.5, T / 2 + .36, .8, .72); block(-2.2, T / 2 + .24, .36, .36);
  // footprints of the furniture into the walking grid (straight away: the models arrive a moment later)
  for(const p of PLACE){
    p.mass = p.keep || p.fixed ? null : massOf(p.m);
    if(p.solid === false) continue;
    const f = Array.isArray(p.solid) ? p.solid : A[p.m]; if(!f) continue;
    if(p.mass){ p.foot = { w: f[0], d: f[1] }; moveFoot(p, p.x, p.z, p.ry); }
    else block(p.x, p.z, f[0], f[1], p.ry);
  }

  /* ---------- load the models and lay them out ---------- */
  const keepers = {}; // models that stay separate (interactive): by name
  // things on desks and cabinets you can knock off with a business card (hallgame.js takes them on once they're here)
  const KNOCK = /^(mug|glass|books|file_binder|desk_phone|square_desklamp|circular_desklamp|elastic_ball|paper_stack)/, knockables = [];
  const ready = (async () => {
    const { GLTFLoader } = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync('office/office.glb');
    const lib = {};
    for(const n of gltf.scene.children){
      n.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(n), c = box.getCenter(new THREE.Vector3());
      lib[n.name] = { node: n, cx: c.x, cz: c.z, miny: box.min.y };
      n.traverse(o => { if(o.isMesh && o.material){ const ms = Array.isArray(o.material) ? o.material : [o.material]; for(const mm of ms){ if(mm.map){ mm.map.anisotropy = maxAniso; mm.map.colorSpace = THREE.SRGBColorSpace; } mm.side = THREE.FrontSide; } } });
    }
    const staticGroup = new THREE.Group();
    for(const p of PLACE){
      const L = lib[p.m]; if(!L){ console.info('office: no model', p.m); continue; }
      const s = (p.s || 1) * S, holder = new THREE.Group();
      const inner = L.node.clone(true); inner.position.set(-L.cx, -L.miny, -L.cz); // centre it, base on the floor
      const sc = new THREE.Group(); sc.scale.setScalar(s); sc.add(inner); holder.add(sc);
      holder.position.set(p.x, p.y || 0, p.wallZ !== undefined ? p.wallZ : p.z); holder.rotation.y = p.ry;
      if(p.m === 'wall_clock'){ holder.position.set(p.x, 2.35, p.wallZ); holder.rotation.set(Math.PI / 2, 0, 0); }
      if(p.keep){ root.add(holder); keepers[p.m] = keepers[p.m] || []; keepers[p.m].push(holder); }
      else if(p.y > .3 && KNOCK.test(p.m) && p.knock !== false && (!ctx.touch || rnd() < .4)){ root.add(holder); knockables.push({ holder, m: p.m }); p.mass = null; } // (phones: fewer, they each cost a draw)
      else{
        if(p.mass){ // something with a weight: remember its shape (its box, in its own frame) and which bit of the merged furniture it is
          const r = holder.rotation.y, at = holder.position.clone(); holder.position.set(0, 0, 0); holder.rotation.y = 0; holder.updateMatrixWorld(true);
          p.box = new THREE.Box3().setFromObject(holder); holder.position.copy(at); holder.rotation.y = r;
          holder.userData.place = p; p.holder = holder; p.ranges = [];
        }
        staticGroup.add(holder);
      }
    }
    // merge the static furniture: one mesh per material
    staticGroup.updateMatrixWorld(true);
    const byMat = new Map();
    staticGroup.traverse(o => {
      if(!o.isMesh) return;
      let h = o; while(h && !h.userData.place) h = h.parent; // (which movable thing it's part of, if any)
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld), key = o.material.uuid;
      if(!byMat.has(key)) byMat.set(key, { mat: o.material, list: [], owners: [] }); byMat.get(key).list.push(g); byMat.get(key).owners.push(h ? h.userData.place : null);
    });
    const { mergeGeometries } = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js');
    let calls = 0;
    for(const { mat, list, owners } of byMat.values()){
      const names = Object.keys(list[0].attributes).sort().join();
      const keep = list.map((g, i) => i).filter(i => Object.keys(list[i].attributes).sort().join() === names);
      const geos = keep.map(i => { const g = list[i]; for(const k of Object.keys(g.attributes)) if(!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g.index ? g.toNonIndexed() : g; });
      const merged = mergeGeometries(geos, false);
      if(!merged) continue;
      const m = new THREE.Mesh(merged, mat); m.matrixAutoUpdate = false; m.userData.merged = true; root.add(m); calls++;
      // where each movable thing's triangles are in it (physics.js takes them out when the thing moves)
      let at = 0; keep.forEach((i, n) => { const c = geos[n].attributes.position.count, p = owners[i]; if(p && p.ranges) p.ranges.push({ mesh: m, start: at, count: c }); at += c; });
    }
    // the whiteboard's writing surface: a canvas we draw the projects on
    const wb = keepers.whiteboard && keepers.whiteboard[0];
    if(wb) wb.traverse(o => { if(o.isMesh && o.material && /text/.test(o.material.name)){ o.material = whiteboardMat; } });
    return { calls };
  })();

  /* ---------- the whiteboard: the projects pinned up, with post-it notes ---------- */
  const wbCanvas = document.createElement('canvas'); wbCanvas.width = 1024; wbCanvas.height = 690;
  const whiteboardTex = new THREE.CanvasTexture(wbCanvas); whiteboardTex.colorSpace = THREE.SRGBColorSpace; whiteboardTex.anisotropy = maxAniso; whiteboardTex.flipY = false;
  const whiteboardMat = new THREE.MeshBasicMaterial({ map: whiteboardTex, transparent: true, toneMapped: false });
  async function fillWhiteboard(projects, img){
    const c = wbCanvas.getContext('2d'), w = wbCanvas.width, h = wbCanvas.height;
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(40,40,60,.75)'; c.font = '700 44px "Comic Sans MS", "Marker Felt", cursive'; c.textAlign = 'left'; c.fillText('WORK WE LOVE', 40, 66);
    c.strokeStyle = 'rgba(200,40,40,.6)'; c.lineWidth = 4; c.beginPath(); c.moveTo(40, 80); c.quadraticCurveTo(220, 92, 380, 78); c.stroke();
    const list = projects.slice(0, 8), cols = 4, cw = 220, ch = 150;
    for(let i = 0; i < list.length; i++){
      const p = list[i], col = i % cols, row = Math.floor(i / cols), x = 46 + col * 240 + (rnd() - .5) * 14, y = 120 + row * 270 + (rnd() - .5) * 14, rot = (rnd() - .5) * .12;
      c.save(); c.translate(x + cw / 2, y + ch / 2); c.rotate(rot);
      c.fillStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 8; c.fillRect(-cw / 2 - 6, -ch / 2 - 6, cw + 12, ch + 12); c.shadowBlur = 0;
      try{ const im = await img(p.banner || p.thumb); if(im){ const ar = im.width / im.height, want = cw / ch; let sw = im.width, sh = im.height, sx = 0, sy = 0; if(ar > want){ sw = im.height * want; sx = (im.width - sw) / 2; } else { sh = im.width / want; sy = (im.height - sh) / 2; } c.drawImage(im, sx, sy, sw, sh, -cw / 2, -ch / 2, cw, ch); } }catch(e){ c.fillStyle = '#ddd'; c.fillRect(-cw / 2, -ch / 2, cw, ch); }
      c.fillStyle = '#d22b2b'; c.beginPath(); c.arc(0, -ch / 2 - 2, 7, 0, Math.PI * 2); c.fill(); // a pin
      c.restore();
      // a post-it with the name
      const px = x + 40 + (rnd() - .5) * 60, py = y + ch + 8;
      c.save(); c.translate(px + 70, py + 40); c.rotate((rnd() - .5) * .2);
      c.fillStyle = ['#fff27a', '#ffb3d0', '#9be3ff', '#b8f5a0'][i % 4]; c.fillRect(-70, -40, 140, 80);
      c.fillStyle = '#222'; c.font = '600 19px "Comic Sans MS", "Marker Felt", cursive'; c.textAlign = 'center';
      const words = (p.title || '').split(' '); let line = '', ly = -12; for(const wd of words){ if(c.measureText(line + ' ' + wd).width > 124 && line){ c.fillText(line, 0, ly); line = wd; ly += 22; } else line = line ? line + ' ' + wd : wd; } c.fillText(line, 0, ly);
      c.restore();
    }
    // a few doodles
    c.strokeStyle = 'rgba(30,90,200,.55)'; c.lineWidth = 3; c.beginPath(); c.arc(930, 60, 30, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(920, 52, 3, 0, 7); c.arc(940, 52, 3, 0, 7); c.stroke(); c.beginPath(); c.arc(930, 64, 14, .3, Math.PI - .3); c.stroke();
    whiteboardTex.needsUpdate = true;
  }

  /* ---------- the gallery: the two newest projects, one along the back wall, one along the left-hand wall ---------- */
  const galleryGroup = new THREE.Group(); root.add(galleryGroup);
  // runs of wall to hang one project's pictures on, in reading order (left to right as you face the wall)
  function galleryRuns(i){
    const zb = GALLERY.z1 - T / 2 - .02, xl = GALLERY.x0 + T / 2 + .02;
    const xr = GALLERY.x1 - T / 2 - .02;
    return i === 0 ? [{ from: [GALLERY.x1 - .5, zb], to: [GALLERY.x0 + .5, zb], ry: Math.PI }]          // the back wall, facing you as you come in
         : i === 1 ? [{ from: [xl, GALLERY.z1 - .5], to: [xl, GALLERY.z0 + .5], ry: Math.PI / 2 }]       // the left-hand wall
                   : [{ from: [xr, OFFICE.z1 + .4], to: [xr, GALLERY.z1 - .9], ry: -Math.PI / 2 }];       // the right-hand wall, read from the way in (clear of the plant in the corner)
  }
  // how far into the gallery you are, 0 (outside) to 1 (well in): for its music
  const galleryAmount = (x, z) => x > GALLERY.x1 + .5 ? 0 : Math.max(0, Math.min(1, (z - 12.2) / 3));
  const inGallery = (x, z) => z > GALLERY.z0 + .3 && x < GALLERY.x1 + .3 && !(x > RECEPTION.x1 && z < OFFICE.z1);

  return {
    root, walkable, cell, lowAt, FZ, H, ROOM, GALLERY, RECEPTION, OFFICE, KITCHEN, TOILETS, TUNNEL, LITTLE_DOOR, SEATS, TABLE, COPIER, ready,
    spawn: { x: 0, z: 3.7, heading: 0 },
    // the kitchen and the toilets: where the middle of each doorway is, and which way is into the room (ry: the turn that
    // takes the room's own +z into the world); x0, x1, depth: the room's size in its own frame (door at x -2.6 / 2.6)
    rooms: { kitchen: { x: KDOOR.x, z: KDOOR.z, ry: Math.PI, x0: -4.5, x1: 2.5, depth: 6.0, tables: KTABLES }, bathroom: { x: TDOOR.x, z: TDOOR.z, ry: Math.PI / 2, x0: -2.8, x1: 4.4, depth: 6.5 } },
    // where the hallway's own things go
    anchors: {
      tv: { x: RECEPTION.x0 + T / 2 + .04, y: 1.72, z: SEAT_TABLE.z, ry: Math.PI / 2 },
      arcade: { x: 2.5, z: T / 2 + .36, ry: 0 },
      cooler: { x: -2.2, z: T / 2 + .24, ry: 0 },
      mirror: { x: 19.6, y: 1.6, z: T / 2 + .012, ry: 0 },               // by the kitchen door
      eotm: { x: OFFICE.x1 - T / 2 - .03, y: 1.75, z: 4.2, ry: -Math.PI / 2 }, // by the toilets
    },
    // picture frames on the walls: x, y, z, ry, w, h
    frames: [
      [-4.8, 1.75, T / 2 + .015, 0, 1.0, .75], [-3.5, 1.85, T / 2 + .015, 0, .5, .62],
      [OFFICE.x0 + .015, 1.75, 11.0, Math.PI / 2, 1.0, .75], [OFFICE.x1 - T / 2 - .015, 1.75, 7.1, -Math.PI / 2, 1.2, .9],
    ],
        // the gaps on the long shelves where things you can knock off go (hallgame.js): x, z on the wall, ry faces out of it, levels: board heights
    shelves: shelfSpots,
    lights: spots, // the spotlights (hall.js turns on the shadows)
    glassIn: { x: RECEPTION.x0 + 1.2, z: (GLASS.z0 + GLASS.z1) / 2, heading: -Math.PI / 2 }, // just inside the street doors, facing in (coming back from street/)
    bounds: { x0: ROOM.x0 + .1, x1: ROOM.x1 - .1, z0: .1, z1: ROOM.z1 - .1 },
    // something lying about to jump over (no more than that)
    obstacles: OBSTACLES, breakWalls, fusebox, armoury,
    fax, copiers, panels, fixtures: FIX, solid: block, wallMat: M.wall, wallH: H, monitors: PLACE.filter(p => p.m === 'computer_monitor'), counter: { x0: -1.45, x1: 1.5, z0: 4.2, top: 1.09 },
    knockables, brochure, glassDoors, whiteboard: () => keepers.whiteboard && keepers.whiteboard[0], fillWhiteboard, littleDoor, glow, galleryGroup, galleryRuns, galleryAmount, inGallery, merge,
    windowAt, sky,
    movables: () => PLACE.filter(p => p.mass && p.holder), moveFoot,
    stats: () => ({ grid: NX * NZ }),
  };
}
