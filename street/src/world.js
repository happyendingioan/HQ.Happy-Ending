// Builds the Shoreditch block from scene.json (see build.py).
// Game mode merges everything per material for speed; export mode keeps one named object per building / prop.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';
import { makeDetail, DETAIL, BILLBOARDS, SIGNS, adsTexture } from './detail.js';
import { prepLap, buildLap } from './photolap.js';
import { autoDetail } from './survey.js';

export const GROUND = 4.2, FLOOR = 3.3, PAVE = 0.12;
// shared by every lit window: uLit = how dark it is (0 day .. 1 night), uFrac = the share of windows with a light on
export const NIGHT = { uLit: { value: 0 }, uFrac: { value: 0.5 }, uShopFrac: { value: 0.9 } };
function litWindows(mat, shop) {
  mat.emissive.set(0xffffff); mat.emissiveIntensity = 1;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uLit = NIGHT.uLit; sh.uniforms.uFrac = shop ? NIGHT.uShopFrac : NIGHT.uFrac;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float seed;\nvarying float vSeed;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeed = seed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSeed;\nuniform float uLit;\nuniform float uFrac;')
      .replace('#include <emissivemap_fragment>', `
        vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
        float sd = floor( vSeed * 997.0 + 0.5 );
        vec2 cell = floor( vEmissiveMapUv + 0.0001 ) + vec2( mod( sd, 61.0 ) * 3.17, floor( sd / 61.0 ) * 5.31 );
        float h = fract( sin( dot( cell, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
        float on = step( 1.0 - uFrac, h );
        vec3 warm = mix( vec3( 1.0, 0.72, 0.4 ), vec3( 0.8, 0.88, 1.0 ), step( 0.85, fract( h * 13.0 ) ) );
        totalEmissiveRadiance = warm * emissiveColor.r * on * uLit * ( 0.35 + 0.45 * fract( h * 7.0 ) );`);
  };
  mat.customProgramCacheKey = () => (shop ? 'litshop' : 'litwin');
  return mat;
}

// ------------------------------------------------------------------ small geometry helpers
const V = THREE.Vector3;
function shapeOf(pj) {
  const s = new THREE.Shape(pj.o.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const h of pj.h) s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  return s;
}
function finish(g, color = 0xffffff) {
  if (g.index) g = g.toNonIndexed();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'seed'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.seed) g.setAttribute('seed', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.color) {
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
  }
  g.clearGroups();
  return g;
}
function flat(pj, y, uvScale, color) {
  const g = new THREE.ShapeGeometry(shapeOf(pj), 1);
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / uvScale, uv.getY(i) / uvScale);
  return finish(g, color);
}
// quads from a flat list of [x,y,z,u,v] corner tuples (a,b,c,d anticlockwise seen from the front)
class Quads {
  constructor(seed = 0) { this.p = []; this.u = []; this.c = []; this.s = []; this.seed = seed; }
  quad(a, b, c, d, col = [1, 1, 1]) { // col: one colour, or four (one per corner)
    const cs = Array.isArray(col[0]) ? col : [col, col, col, col], k = [0, 1, 2, 0, 2, 3];
    [a, b, c, a, c, d].forEach((v, i) => { this.p.push(v[0], v[1], v[2]); this.u.push(v[3], v[4]); this.c.push(...cs[k[i]]); this.s.push(this.seed); });
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('seed', new THREE.Float32BufferAttribute(this.s, 1));
    g.computeVertexNormals(); return g;
  }
  get empty() { return this.p.length === 0; }
}
function pip(rings, x, z) {
  let inside = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function placed(proto, x, y, z, rotY = 0, s = 1) {
  const g = proto.clone(); if (s !== 1) g.scale(s, s, s); g.rotateY(rotY); g.translate(x, y, z); return g;
}
const tinted = (hex, f, hueShift = 0) => { const c = new THREE.Color(hex); c.offsetHSL(hueShift, 0, 0); return c.multiplyScalar(f); };

// ------------------------------------------------------------------ rasters for collision and ground height
export class Grid {
  constructor(half, res = 2) {
    this.half = half; this.res = res; this.n = half * 2 * res;
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = this.n;
    this.g = this.cv.getContext('2d'); this.g.imageSmoothingEnabled = false;
  }
  tx(x) { return (x + this.half) * this.res; }
  path(rings) { const g = this.g; g.beginPath(); for (const r of rings) { r.forEach(([x, z], i) => (i ? g.lineTo : g.moveTo).call(g, this.tx(x), this.tx(z))); g.closePath(); } }
  fillPoly(rings, style) { this.g.fillStyle = style; this.path(rings); this.g.fill('evenodd'); }
  line(pts, w, style) { const g = this.g; g.strokeStyle = style; g.lineWidth = w * this.res; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo : g.moveTo).call(g, this.tx(x), this.tx(z))); g.stroke(); }
  circle(x, z, r, style) { this.g.fillStyle = style; this.g.beginPath(); this.g.arc(this.tx(x), this.tx(z), Math.max(1, r * this.res), 0, 7); this.g.fill(); }
  bake() { this.data = this.g.getImageData(0, 0, this.n, this.n).data; }
  at(x, z) {
    const i = Math.floor(this.tx(x)), j = Math.floor(this.tx(z));
    if (i < 0 || j < 0 || i >= this.n || j >= this.n) return null;
    const o = (j * this.n + i) * 4; return this.data.subarray(o, o + 4);
  }
}

// ------------------------------------------------------------------ the world
export function buildWorld(S, { perObject = false, treeModels = false } = {}) {
  const root = new THREE.Group(); root.name = 'Shoreditch_EC2A';
  for (const b of S.buildings) if (!DETAIL[b.id]) { const a = autoDetail(b, S.fronts?.[b.id]); if (a) DETAIL[b.id] = a; } // (the rest of the map, from its old look)
  prepLap(S, DETAIL, BILLBOARDS, SIGNS); // the fronts from the photo lap, with the shops' real signs (photolap.js)
  for (const b of S.buildings) { const d = DETAIL[b.id]; if (!d) continue; if (d.t) b.t = d.t; if (d.s) b.s = d.s; b.shop = false; } // laid out from photos (detail.js)
  const mats = {}, buckets = new Map();
  const std = (key, o) => (mats[key] ||= Object.assign(new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, vertexColors: true, ...o }), { name: key }));

  // grids: ground (roads black, pavement white) and solids (red = top height in m, alpha = solid)
  const ground = new Grid(S.half, 2), solid = new Grid(S.half, 2);
  ground.g.fillStyle = '#fff'; ground.g.fillRect(0, 0, ground.n, ground.n);
  for (const r of S.roads) ground.fillPoly([r.o, ...r.h], '#000');
  for (const r of S.grass) ground.fillPoly([r.o, ...r.h], '#0f0');
  ground.bake();
  const onRoad = (x, z) => { const p = ground.at(x, z); return p && p[0] < 128 && p[1] < 128; };
  const solids = [];
  const addSolidPoly = (rings, top) => { solids.push({ t: 'p', rings, top }); };
  const addSolidCircle = (x, z, r, top) => solids.push({ t: 'c', x, z, r, top });
  const addSolidLine = (l, w, top) => solids.push({ t: 'l', l, w, top });

  function add(key, mat, geo, name) {
    if (perObject && name) { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = m.receiveShadow = true; root.add(m); return; }
    if (!buckets.has(key)) buckets.set(key, { mat, geos: [], name: name ? key : key });
    buckets.get(key).geos.push(geo);
  }
  function addMulti(name, parts) { // [{key, mat, geo}] -> one object with material groups (export) or into buckets
    if (!perObject) { for (const p of parts) add(p.key, p.mat, p.geo); return; }
    const m = new THREE.Mesh(mergeGeometries(parts.map((p) => p.geo), true), parts.map((p) => p.mat));
    m.name = name; m.castShadow = m.receiveShadow = true; root.add(m);
  }

  // ---------------- materials
  const STY = ['redbrick', 'stock', 'darkbrick', 'render', 'stone', 'concrete', 'modern', 'glass', 'kiosk',
    'stocksash', 'redsash', 'stockcrittall', 'whitewarehouse', 'brownstone', 'banded', 'cream', 'boundary', 'teagrid', 'tiled70s', 'charcoalgrid', 'buffmodern', 'tube'];
  for (const s of STY) {
    const f = TX.facadeTexture(s), sh = TX.shopTexture(s);
    litWindows(std('wall_' + s, { map: f.map, emissiveMap: f.mask, roughness: s === 'glass' ? 0.25 : s === 'modern' ? 0.5 : 0.92, metalness: s === 'glass' ? 0.35 : 0 }), false);
    litWindows(std('shop_' + s, { map: sh.map, emissiveMap: sh.mask, roughness: 0.55 }), true);
  }
  std('roof', { map: TX.roofTexture() });
  std('road', { map: TX.asphaltTexture(), roughness: 0.95 });
  std('pave', { map: TX.paveTexture() });
  std('kerb', { map: TX.kerbTexture() });
  std('setts', { map: TX.settsTexture(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  std('grass', { map: TX.grassTexture(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  std('turf', { map: TX.turfTexture(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  std('dirt', { color: 0x8a7a63, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  std('paint', { roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  std('brick', { map: TX.brickTexture(), side: THREE.DoubleSide });
  std('steel', { color: 0x3d4a52, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide });
  std('ballast', { color: 0x6b655d, side: THREE.DoubleSide });
  std('railing', { map: TX.railingTexture(), alphaTest: 0.5, transparent: false, side: THREE.DoubleSide, roughness: 0.5 });
  std('hoarding', { map: TX.hoardingTexture(), side: THREE.DoubleSide });
  std('props', { roughness: 0.6 });
  for (let k = 0; k < 6; k++) std('container' + k, { map: TX.containerTexture(k), roughness: 0.55, metalness: 0.2, vertexColors: false });
  let PR = null; const extraLamps = [];
  const DET = makeDetail({ S, add, std, mats, Quads, finish, litWindows, pip, flat, PAVE, lamps: extraLamps, onRoad: (x, z) => onRoad(x, z),
    addSolidPoly, addSolidCircle, addSolidLine, merge: (gs) => mergeGeometries(gs, false), bikes: () => (PR ||= protos()).bikes.clone(),
    solid0: (x, z) => S.buildings.some((b) => b.b < 2 && pip([b.o, ...b.h], x, z)) });

  // ---------------- ground layers
  const kerbMat = mats.kerb, paveMat = mats.pave;
  S.pave.forEach((pj, i) => {
    const g = new THREE.ExtrudeGeometry(shapeOf(pj), { depth: PAVE, bevelEnabled: false, curveSegments: 1 });
    g.rotateX(-Math.PI / 2);
    const [g0, g1] = [0, 1].map((gi) => {
      const grps = g.groups.filter((x) => x.materialIndex === gi); if (!grps.length) return null;
      const sub = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'uv']) {
        const a = g.attributes[k], out = [];
        for (const grp of grps) out.push(...a.array.slice(grp.start * a.itemSize, (grp.start + grp.count) * a.itemSize));
        sub.setAttribute(k, new THREE.Float32BufferAttribute(out, a.itemSize));
      }
      const uv = sub.attributes.uv, sc = gi === 0 ? 4.8 : 3.6;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) / sc, gi === 0 ? uv.getY(k) / sc : uv.getY(k));
      return finish(sub);
    });
    addMulti('Pavement_' + i, [g0 && { key: 'pave', mat: paveMat, geo: g0 }, g1 && { key: 'kerb', mat: kerbMat, geo: g1 }].filter(Boolean));
  });
  S.roads.forEach((pj, i) => add('road', mats.road, flat(pj, 0, 8), 'Road_' + i));
  S.plaza.forEach((pj, i) => add('setts', mats.setts, flat(pj, PAVE + 0.004, 3), 'Square_' + i));
  S.grass.forEach((pj, i) => add('grass', mats.grass, flat(pj, PAVE + 0.02, 4), 'Grass_' + i));
  S.pitch.forEach((pj, i) => add('turf', mats.turf, flat(pj, PAVE + 0.02, 6), 'Pitch_' + i));
  S.site.forEach((pj, i) => add('dirt', mats.dirt, flat(pj, PAVE + 0.01, 6), 'Site_' + i));
  DET.ground();

  // ---------------- buildings
  for (const b of S.buildings) {
    if (b.stn) { DET.station(b); continue; } // Shoreditch High Street station, up on its columns (detail.js)
    if (b.s === 'boxpark' && b.obb) { boxpark(b); continue; }
    const rings = [b.o, ...b.h];
    const top = b.t + (b.t < 60 && b.s !== 'tube' ? 0.9 : 0), base = b.b;
    const glassy = b.s === 'glass' || b.s === 'modern';
    const f = 0.84 + b.tint * 0.3, col = tinted(0xffffff, f, (b.tint - 0.5) * 0.02).toArray();
    const up = new Quads(0.05 + b.tint * 0.9), shop = new Quads(0.05 + b.tint * 0.9);
    const shopTop = b.shop && base === 0 ? Math.min(GROUND, top) : base;
    const det = DETAIL[b.id];
    for (const r of rings) for (let i = 0; i < r.length; i++) {
      if (det && r === b.o && det.faces[i]) continue; // laid out bay by bay below
      let [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length];
      const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
      const nx = -(bz - az) / L, nz = (bx - ax) / L;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (pip(rings, mx + nx * 0.05, mz + nz * 0.05)) { [ax, az, bx, bz] = [bx, bz, ax, az]; } // keep the face pointing out
      const nb = glassy ? L / 3.2 : Math.max(1, Math.round(L / 3.2));
      const vOf = (y) => (b.s === 'tube' ? (y - base) / (top - base) : glassy ? y / FLOOR : (y - GROUND) / FLOOR);
      const dim = (k) => col.map((v) => v * k), foot = dim(base === 0 ? 0.62 : 1), soot = dim(b.s === 'glass' ? 1 : 0.84);
      if (shopTop > base) shop.quad([ax, base, az, 0, 0], [bx, base, bz, nb, 0], [bx, shopTop, bz, nb, 1], [ax, shopTop, az, 0, 1], [dim(0.78), dim(0.78), col, col]);
      let y0 = Math.max(base, shopTop);
      if (y0 === 0 && top > 2.4) { // the grimy bottom couple of metres
        up.quad([ax, 0, az, 0, vOf(0)], [bx, 0, bz, nb, vOf(0)], [bx, 2.2, bz, nb, vOf(2.2)], [ax, 2.2, az, 0, vOf(2.2)], [foot, foot, col, col]); y0 = 2.2;
      }
      if (top > y0) up.quad([ax, y0, az, 0, vOf(y0)], [bx, y0, bz, nb, vOf(y0)], [bx, top, bz, nb, vOf(top)], [ax, top, az, 0, vOf(top)], [col, col, soot, soot]);
    }
    const parts = [];
    if (!up.empty) parts.push({ key: 'wall_' + b.s, mat: mats['wall_' + b.s], geo: up.geo() });
    if (!shop.empty) parts.push({ key: 'shop_' + b.s, mat: mats['shop_' + b.s], geo: shop.geo() });
    const roof = flat(b, top, 6, tinted(0xffffff, 0.8 + b.tint * 0.35).getHex()); parts.push({ key: 'roof', mat: mats.roof, geo: roof });
    if (base > 0) { const u = flat(b, base, 6, 0x777777); u.scale(1, 1, 1); const idx = u.attributes.position; for (let k = 0; k < idx.count; k += 3) { const t = [idx.getX(k + 1), idx.getY(k + 1), idx.getZ(k + 1)]; idx.setXYZ(k + 1, idx.getX(k + 2), idx.getY(k + 2), idx.getZ(k + 2)); idx.setXYZ(k + 2, ...t); } u.computeVertexNormals(); parts.push({ key: 'roof', mat: mats.roof, geo: u }); }
    // rooftop plant on bigger flat roofs
    const area = Math.abs(b.o.reduce((s, [x, z], i) => { const [x2, z2] = b.o[(i + 1) % b.o.length]; return s + x * z2 - x2 * z; }, 0) / 2);
    if (area > 180 && top < 70) {
      const cx = b.o.reduce((s, p) => s + p[0], 0) / b.o.length, cz = b.o.reduce((s, p) => s + p[1], 0) / b.o.length;
      for (const [dx, dz, w, h, d] of [[0, 0, 3.2, 1.8, 2.2], [3.5, -1.5, 1.6, 1.2, 1.6]].slice(0, area > 400 ? 2 : 1)) {
        if (!pip(rings, cx + dx, cz + dz) || !pip(rings, cx + dx + w, cz + dz) || !pip(rings, cx + dx - w, cz + dz)) continue;
        const bx = finish(new THREE.BoxGeometry(w, h, d), 0x9a9893); bx.translate(cx + dx, top + h / 2, cz + dz);
        parts.push({ key: 'props', mat: mats.props, geo: bx });
      }
    }
    addMulti(b.n ? `Building_${b.n.replace(/[^\w]+/g, '_')}_${b.id}` : `Building_${b.id}`, parts);
    if (det) for (const [i, spec] of Object.entries(det.faces)) DET.face(b, +i, spec, Math.round(b.tint * 50));
    if (base < 2) addSolidPoly(rings, top);
  }

  // Boxpark: two storeys of shipping containers along its footprint, the upper row set back behind a walkway
  function boxpark(b) {
    const [cx, cz, ang, L, D] = b.obb, CL = 6.06, CW = 2.44, CH = 2.59;
    const ux = Math.cos(ang), uz = Math.sin(ang), vx = -uz, vz = ux;
    const n = Math.max(1, Math.floor(L / CL)), rows = Math.max(1, Math.min(4, Math.floor(D / CW)));
    let k = hashN(b.id);
    for (let lvl = 0; lvl < 2; lvl++) for (let r = 0; r < rows - (lvl ? 1 : 0); r++) for (let i = 0; i < n; i++) {
      const al = -L / 2 + CL * (i + 0.5) + (L - n * CL) / 2, ac = -D / 2 + CW * (r + 0.5) + (lvl ? CW : 0);
      const g = finish(new THREE.BoxGeometry(CL - 0.04, CH, CW - 0.04));
      g.rotateY(-ang); g.translate(cx + ux * al + vx * ac, lvl * CH + CH / 2, cz + uz * al + vz * ac);
      k = (k * 1103515245 + 12345) >>> 0;
      add('container' + (k % 6), mats['container' + (k % 6)], g, `Boxpark_container_${lvl}_${r}_${i}`);
    }
    // the walkway rail along the upper deck's front edge
    const rl = new Quads(), y = CH + 1.0, e = -D / 2 + 0.1;
    const A = [cx - ux * L / 2 + vx * e, cz - uz * L / 2 + vz * e], B = [cx + ux * L / 2 + vx * e, cz + uz * L / 2 + vz * e];
    rl.quad([A[0], CH, A[1], 0, 0], [B[0], CH, B[1], L / 0.8, 0], [B[0], y, B[1], L / 0.8, 1], [A[0], y, A[1], 0, 1]);
    add('railing', mats.railing, rl.geo(), 'Boxpark_walkway_rail');
    addSolidPoly([b.o], CH * 2);
  }
  function hashN(n) { let h = n >>> 0; h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b) >>> 0; h ^= h >>> 16; return h >>> 0; }

  // ---------------- road markings
  const paint = new Quads();
  const WHITE = [0.95, 0.95, 0.92], YEL = [0.96, 0.78, 0.12], RED = [0.78, 0.12, 0.12];
  function ribbon(pts, off, w, color, dash = null, y = 0.012) {
    let carry = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az); if (L < 1e-3) continue;
      const dx = (bx - ax) / L, dz = (bz - az) / L, nx = -dz, nz = dx;
      const seg = (t0, t1) => {
        const p = (t, s) => [ax + dx * t + nx * (off + s), y, az + dz * t + nz * (off + s), t, s];
        paint.quad(p(t0, -w / 2), p(t0, w / 2), p(t1, w / 2), p(t1, -w / 2), color);
      };
      if (!dash) { seg(0, L); continue; }
      const [on, gap] = dash, per = on + gap;
      for (let t = -carry; t < L; t += per) if (t + on > 0) seg(Math.max(0, t), Math.min(L, t + on));
      carry = (carry + L) % per;
    }
  }
  for (const l of S.centre) ribbon(l, 0, 0.11, WHITE, [3, 6]);
  for (const l of S.yellow) { ribbon(l, -0.075, 0.07, YEL); ribbon(l, 0.075, 0.07, YEL); }
  for (const l of S.red) { ribbon(l, -0.075, 0.07, RED); ribbon(l, 0.075, 0.07, RED); }
  const beacons = [];
  for (const c of S.crossings) {
    const dx = Math.cos(c.a), dz = Math.sin(c.a), nx = -dz, nz = dx;
    const P = (al, ac) => [c.x + dx * al + nx * ac, c.z + dz * al + nz * ac];
    if (c.zebra) {
      for (let s = -c.R + 0.25; s < c.L - 0.4; s += 1.0) {
        const a = P(-1.3, s), b = P(1.3, s);
        ribbon([a, b], 0, 0.5, WHITE, null, 0.013);
      }
      beacons.push(P(0, c.L + 0.6), P(0, -c.R - 0.6));
    } else {
      for (const al of [-1.3, 1.3]) ribbon([P(al, -c.R + 0.2), P(al, c.L - 0.2)], 0, 0.14, WHITE, [0.35, 0.35], 0.013);
    }
  }
  if (!paint.empty) add('paint', mats.paint, paint.geo(), 'Road_markings');

  // ---------------- railway viaduct
  for (const [vi, v] of S.viaducts.entries()) {
    if (v.skip) continue; // (drawn as part of the next one)
    if (v.conc) { DET.viaduct(v); continue; } // the Overground's concrete curve over the yard (detail.js)
    const W = v.ab ? 7.5 : 9.6, yb = 5.6, yt = 7.3, yp = 8.3;
    const pts = v.l; const q = { brick: new Quads(), steel: new Quads(), top: new Quads() };
    let run = 0, nextPier = 4;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
      const dx = (bx - ax) / L, dz = (bz - az) / L, nx = -dz, nz = dx, h = W / 2;
      const overRoad = onRoad((ax + bx) / 2 + nx * 2, (az + bz) / 2 + nz * 2) || onRoad((ax + bx) / 2 - nx * 2, (az + bz) / 2 - nz * 2) || onRoad((ax + bx) / 2, (az + bz) / 2);
      const side = overRoad ? q.steel : q.brick;
      const A = (s, y, u) => [ax + nx * s, y, az + nz * s, u, y / 2.13], B = (s, y, u) => [bx + nx * s, y, bz + nz * s, u, y / 2.13];
      const u0 = run / 2.13, u1 = (run + L) / 2.13;
      side.quad(B(h, yb, u1), A(h, yb, u0), A(h, yp, u0), B(h, yp, u1));          // left outer face
      side.quad(A(-h, yb, u0), B(-h, yb, u1), B(-h, yp, u1), A(-h, yp, u0));      // right outer face
      side.quad([ax + nx * h, yb, az + nz * h, u0, 0], [bx + nx * h, yb, bz + nz * h, u1, 0], [bx - nx * h, yb, bz - nz * h, u1, W / 2.13], [ax - nx * h, yb, az - nz * h, u0, W / 2.13]); // soffit
      side.quad(A(h - 0.4, yt, u0), A(h - 0.4, yp, u0), B(h - 0.4, yp, u1), B(h - 0.4, yt, u1)); // parapet inner faces
      side.quad(B(-h + 0.4, yt, u1), B(-h + 0.4, yp, u1), A(-h + 0.4, yp, u0), A(-h + 0.4, yt, u0));
      side.quad(A(h, yp, u0), A(h - 0.4, yp, u0), B(h - 0.4, yp, u1), B(h, yp, u1));
      side.quad(B(-h, yp, u1), B(-h + 0.4, yp, u1), A(-h + 0.4, yp, u0), A(-h, yp, u0));
      q.top.quad(B(h - 0.4, yt, u1), A(h - 0.4, yt, u0), A(-h + 0.4, yt, u0), B(-h + 0.4, yt, u1), v.ab ? [0.45, 0.55, 0.3] : [1, 1, 1]);
      // piers, skipped where a road runs under
      while (nextPier < run + L) {
        const t = nextPier - run, px = ax + dx * t, pz = az + dz * t;
        if (!onRoad(px, pz) && !onRoad(px + nx * h, pz + nz * h) && !onRoad(px - nx * h, pz - nz * h)) {
          const pg = finish(new THREE.BoxGeometry(1.4, yb, W - 0.2)); const uv = pg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 2, uv.getY(k) * 2.6);
          pg.rotateY(-Math.atan2(dz, dx)); pg.translate(px, yb / 2, pz); add('brick', mats.brick, pg);
          const c = [[-0.7, -h], [0.7, -h], [0.7, h], [-0.7, h]].map(([a, s]) => [px + dx * a + nx * s, pz + dz * a + nz * s]);
          addSolidPoly([c], yb);
        }
        nextPier += 9.5;
      }
      if (!v.ab) for (const off of [-2.62, -1.18, 1.18, 2.62]) {
        const r = new Quads(); const Ar = (s, y) => [ax + nx * s, y, az + nz * s, 0, 0], Br = (s, y) => [bx + nx * s, y, bz + nz * s, 0, 0];
        r.quad(Br(off + 0.04, yt + 0.16), Ar(off + 0.04, yt + 0.16), Ar(off - 0.04, yt + 0.16), Br(off - 0.04, yt + 0.16), [0.55, 0.55, 0.57]);
        add('steel', mats.steel, r.geo());
      }
      run += L;
    }
    const parts = [];
    if (!q.brick.empty) parts.push({ key: 'brick', mat: mats.brick, geo: q.brick.geo() });
    if (!q.steel.empty) parts.push({ key: 'steel', mat: mats.steel, geo: q.steel.geo() });
    if (!q.top.empty) parts.push({ key: 'ballast', mat: mats.ballast, geo: q.top.geo() });
    addMulti((v.ab ? 'Disused_viaduct_' : 'Overground_viaduct_') + vi, parts);
  }
  for (const [ri, v] of S.rail.entries()) {
    const q = new Quads();
    for (let i = 0; i < v.l.length - 1; i++) {
      const [ax, az] = v.l[i], [bx, bz] = v.l[i + 1]; const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
      const nx = -(bz - az) / L, nz = (bx - ax) / L, A = (s) => [ax + nx * s, PAVE + 0.01, az + nz * s, 0, 0], B = (s) => [bx + nx * s, PAVE + 0.01, bz + nz * s, 0, 0];
      q.quad(B(2.2), A(2.2), A(-2.2), B(-2.2));
    }
    if (!q.empty) add('ballast', mats.ballast, q.geo(), 'Railway_' + ri);
  }

  // ---------------- walls, fences, hoardings
  for (const [bi, b] of S.barriers.entries()) {
    const q = new Quads(); const h = b.h || (b.k === 'wall' ? 2.0 : b.k === 'hoarding' ? 2.4 : 1.8);
    const th = b.k === 'wall' ? 0.15 : 0.04; let run = 0;
    const uS = b.k === 'wall' ? 2.13 : b.k === 'hoarding' ? 4 : 0.8, vS = b.k === 'wall' ? 2.13 : h;
    for (let i = 0; i < b.l.length - 1; i++) {
      const [ax, az] = b.l[i], [bx, bz] = b.l[i + 1]; const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
      const nx = -(bz - az) / L, nz = (bx - ax) / L, y0 = PAVE;
      const A = (s, y, u) => [ax + nx * s, y, az + nz * s, u, (y - y0) / vS], B = (s, y, u) => [bx + nx * s, y, bz + nz * s, u, (y - y0) / vS];
      const u0 = run / uS, u1 = (run + L) / uS;
      q.quad(B(th, y0, u1), A(th, y0, u0), A(th, y0 + h, u0), B(th, y0 + h, u1));
      q.quad(A(-th, y0, u0), B(-th, y0, u1), B(-th, y0 + h, u1), A(-th, y0 + h, u0));
      if (b.k === 'wall') q.quad(A(th, y0 + h, u0), A(-th, y0 + h, u0), B(-th, y0 + h, u1), B(th, y0 + h, u1));
      run += L;
    }
    if (q.empty) continue;
    const key = b.k === 'wall' ? 'brick' : b.k === 'hoarding' ? 'hoarding' : 'railing';
    add(key, mats[key], q.geo(), (b.k === 'wall' ? 'Wall_' : b.k === 'hoarding' ? 'Hoarding_' : 'Railings_') + bi);
    addSolidLine(b.l, Math.max(0.3, th * 2), h);
  }

  // ---------------- street furniture
  const P = protos();
  const prop = (kind, geo, name) => add('props', mats.props, geo, name);
  let pc = 0; const lamps = [];
  // things you can knock over in a car (breakables.js): they go in the buckets like everything else, but their
  // collision is a circle of their own rather than part of the solid map, and we remember where their triangles end up
  const breakables = [];
  function brk(kind, x, z, r, top, base, parts, name, lamp = -1) {
    if (perObject) { addMulti(name, parts); addSolidCircle(x, z, r, top); return; }
    for (const p of parts) add(p.key, p.mat, p.geo);
    breakables.push({ kind, x, z, r, top, base, lamp, parts });
  }
  for (const p of S.props) {
    const a = -(p.a || 0);
    if (p.k === 'tree') {
      const s = 0.8 + (p.v / 100) * 0.55;
      if (!treeModels) prop('tree', placed(P.tree[p.v % P.tree.length], p.x, PAVE, p.z, p.v, s), 'Tree_' + pc++); addSolidCircle(p.x, p.z, 0.3, 3); // (the tree pack's trees go on top, traffic.js)
    } else if (p.k === 'lamp') { const pa = p.a || 0; brk('lamp', p.x, p.z, 0.15, 6, PAVE, [{ key: 'props', mat: mats.props, geo: placed(P.lamp, p.x, PAVE, p.z, a) }], 'Lamp_' + pc++, lamps.length); lamps.push([p.x + Math.cos(pa) * 1.15, PAVE + 5.9, p.z + Math.sin(pa) * 1.15]); }
    else if (p.k === 'bench') { prop('bench', placed(P.bench, p.x, PAVE, p.z, a), 'Bench_' + pc++); addSolidCircle(p.x, p.z, 0.5, 0.9); }
    else if (p.k === 'bikes') { prop('bikes', placed(P.bikes, p.x, PAVE, p.z, a), 'Bike_stands_' + pc++); addSolidCircle(p.x, p.z, 0.6, 0.9); }
    else if (p.k === 'postbox') { prop('postbox', placed(P.postbox, p.x, PAVE, p.z, a), 'Postbox_' + pc++); addSolidCircle(p.x, p.z, 0.3, 1.5); }
    else if (p.k === 'phonebox') { prop('phonebox', placed(P.phonebox, p.x, PAVE, p.z, a), 'Phonebox_' + pc++); addSolidCircle(p.x, p.z, 0.6, 2.6); }
    else if (p.k === 'bin') brk('bin', p.x, p.z, 0.32, 1.1, PAVE, [{ key: 'props', mat: mats.props, geo: placed(P.bin, p.x, PAVE, p.z, a) }], 'Litter_bin_' + pc++);
    else if (p.k === 'bags') { prop('bags', placed(P.bags[p.v % P.bags.length], p.x, PAVE, p.z, a), 'Bin_bags_' + pc++); }
    else if (p.k === 'wheelie') { const y = onRoad(p.x, p.z) ? 0 : PAVE; brk('wheelie', p.x, p.z, 0.45, 1.15, y, [{ key: 'props', mat: mats.props, geo: placed(P.wheelie[p.v % P.wheelie.length], p.x, y, p.z, a) }], 'Wheelie_bin_' + pc++); }
    else if (p.k === 'signal') brk('signal', p.x, p.z, 0.12, 3.3, PAVE, [{ key: 'props', mat: mats.props, geo: placed(P.signal, p.x, PAVE, p.z, a) }], 'Traffic_light_' + pc++);
  }
  for (const [x, z] of beacons) {
    if (onRoad(x, z)) continue;
    brk('beacon', x, z, 0.12, 2.7, PAVE, [{ key: 'props', mat: mats.props, geo: placed(P.beacon, x, PAVE, z) }], 'Belisha_beacon_' + pc++);
  }

  DET.props(); DET.arches(); lamps.push(...extraLamps);

  // ---------------- signs: street names and shop fascias, sharing one text atlas
  const entries = [
    ...S.signs.map((s) => ({ kind: 'street', text: s.t, aspect: 1.5 / 0.36, s })),
    ...S.fascias.map((f) => ({ kind: 'fascia', text: f.t, h: f.h, aspect: f.w / 0.62, s: f })),
  ];
  const atlas = TX.textAtlas(entries);
  std('text', { map: atlas, roughness: 0.6, vertexColors: false });
  function panel(q, cx, cy, cz, nx, nz, w, h, uv) {
    const rx = nz, rz = -nx, [u0, v0, u1, v1] = uv;
    q.quad([cx - rx * w / 2, cy - h / 2, cz - rz * w / 2, u0, v0], [cx + rx * w / 2, cy - h / 2, cz + rz * w / 2, u1, v0],
      [cx + rx * w / 2, cy + h / 2, cz + rz * w / 2, u1, v1], [cx - rx * w / 2, cy + h / 2, cz - rz * w / 2, u0, v1]);
  }
  entries.forEach((e, i) => {
    const q = new Quads(), s = e.s;
    if (e.kind === 'street') {
      const nx = -Math.sin(s.a), nz = Math.cos(s.a), y = PAVE + 1.15;
      panel(q, s.x + nx * 0.03, y, s.z + nz * 0.03, nx, nz, 1.5, 0.36, e.uv);
      panel(q, s.x - nx * 0.03, y, s.z - nz * 0.03, -nx, -nz, 1.5, 0.36, e.uv);
      const tx = Math.cos(s.a), tz = Math.sin(s.a);
      const posts = [-0.68, 0.68].map((o) => placed(P.signPost, s.x + tx * o, PAVE, s.z + tz * o));
      brk('sign', s.x, s.z, 0.5, 1.6, PAVE, [{ key: 'text', mat: mats.text, geo: finish(q.geo()) }, ...posts.map((g) => ({ key: 'props', mat: mats.props, geo: g }))], 'Street_sign_' + s.t.replace(/\W+/g, '_') + '_' + i);
    } else {
      const nx = Math.cos(s.a), nz = Math.sin(s.a);
      panel(q, s.x + nx * 0.1, GROUND - 0.42, s.z + nz * 0.1, nx, nz, s.w, 0.62, e.uv);
      add('text', mats.text, finish(q.geo()), 'Shop_sign_' + s.t.replace(/\W+/g, '_'));
    }
  });

  buildLap(S, { add, std, mats, finish, Quads, PAVE, onRoad, addSolidCircle, addSolidPoly, addSolidLine, lamps, NIGHT, root, BILLBOARDS, SIGNS, adsTexture });
  DET.flush();
  // ---------------- flush buckets
  const where = new Map(); // geometry -> its place in the merged mesh, for the breakables
  for (const [key, b] of buckets) {
    const m = new THREE.Mesh(mergeGeometries(b.geos, false), b.mat);
    m.name = key; m.castShadow = !['road', 'pave', 'setts', 'grass', 'turf', 'dirt', 'paint', 'kerb', 'd_brickpave', 'd_plazastone', 'd_channel'].includes(key); m.receiveShadow = true;
    root.add(m);
    let at = 0; for (const g of b.geos) { const n = g.attributes.position.count; where.set(g, { mesh: m, start: at, count: n }); at += n; }
  }
  for (const k of breakables) for (const p of k.parts) Object.assign(p, where.get(p.geo));

  // rasterise everything solid: red = top height (m), alpha = blocked
  for (const o of solids) {
    const st = `rgb(${Math.min(255, Math.round(o.top))},255,0)`;
    if (o.t === 'p') solid.fillPoly(o.rings, st); else if (o.t === 'c') solid.circle(o.x, o.z, o.r, st); else solid.line(o.l, o.w, st);
  }
  solid.bake();

  if (!perObject) livedIn();
  function livedIn() {
    // where a wall meets the ground: a soft dark strip
    const ao = new Quads(), sh = 0.9;
    for (const b of S.buildings) {
      if (b.b > 0 || b.s === 'boxpark') continue;
      const r = b.o;
      for (let i = 0; i < r.length; i++) {
        let [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length]; const L = Math.hypot(bx - ax, bz - az); if (L < 0.3) continue;
        let nx = -(bz - az) / L, nz = (bx - ax) / L;
        if (pip([r], (ax + bx) / 2 + nx * 0.05, (az + bz) / 2 + nz * 0.05)) { nx = -nx; nz = -nz; }
        const y = (onRoad((ax + bx) / 2 + nx * 0.4, (az + bz) / 2 + nz * 0.4) ? 0 : PAVE) + 0.008;
        const p = [[ax, az, 0], [bx, bz, 0], [bx + nx * sh, bz + nz * sh, 1], [ax + nx * sh, az + nz * sh, 1]].map(([x, z, v]) => [x, y, z, 0.5, 1 - v]);
        const n0 = new THREE.Vector3(bx - ax, 0, bz - az).cross(new THREE.Vector3(nx, 0, nz)).y; // keep it facing up
        if (n0 < 0) ao.quad(p[0], p[1], p[2], p[3]); else ao.quad(p[0], p[3], p[2], p[1]);
      }
    }
    const aoM = new THREE.Mesh(ao.geo(), new THREE.MeshBasicMaterial({ map: TX.gradientTexture(), color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    aoM.material.map.colorSpace = THREE.NoColorSpace; aoM.material.alphaMap = aoM.material.map; aoM.material.map = null; aoM.renderOrder = 1; aoM.name = 'contact_shadows'; root.add(aoM);

    // ground decals: manholes, drains, patches, stains, gum, leaves
    const gd = new Quads();
    for (const d of S.gdecals || []) {
      const def = TX.GROUND_DECALS[d.k]; if (!def) continue;
      const [cell, w0, h0] = def, w = w0 * d.s / 2, h = h0 * d.s / 2, ca = Math.cos(d.a), sa = Math.sin(d.a);
      const y = (onRoad(d.x, d.z) ? 0 : PAVE) + 0.01, u0 = (cell % 4) / 4, v0 = 1 - (Math.floor(cell / 4) + 1) / 2;
      const P = (lx, lz, u, v) => [d.x + lx * ca - lz * sa, y, d.z + lx * sa + lz * ca, u0 + u / 4, v0 + v / 2];
      gd.quad(P(-w, h, 0, 0), P(w, h, 1, 0), P(w, -h, 1, 1), P(-w, -h, 0, 1));
    }
    const gdM = new THREE.Mesh(gd.geo(), new THREE.MeshStandardMaterial({ map: TX.groundDecalAtlas(), transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    gdM.material.side = THREE.DoubleSide; gdM.renderOrder = 1; gdM.receiveShadow = true; gdM.name = 'ground_decals'; root.add(gdM); mats.gdecals = gdM.material;

    // graffiti and fly-posters on the walls at street level (more on blank walls than shop fronts)
    const wa = new Quads(); let k = 12345;
    const rand = () => ((k = (k * 1103515245 + 12345) >>> 0) / 4294967296);
    for (const b of S.buildings) {
      if (b.b > 0 || ['boxpark', 'tube', 'glass', 'tiled70s'].includes(b.s)) continue;
      const r = b.o;
      for (let i = 0; i < r.length; i++) {
        if (DETAIL[b.id]?.faces[i]) continue;
        let [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length]; const L = Math.hypot(bx - ax, bz - az); if (L < 3.2) continue;
        let nx = -(bz - az) / L, nz = (bx - ax) / L;
        if (pip([r], (ax + bx) / 2 + nx * 0.05, (az + bz) / 2 + nz * 0.05)) { nx = -nx; nz = -nz; [ax, az, bx, bz] = [bx, bz, ax, az]; }
        const mx = (ax + bx) / 2, mz = (az + bz) / 2, front = onRoad(mx + nx * 5, mz + nz * 5);
        const chance = b.shop ? (front ? 0.06 : 0.45) : 0.38;
        if (rand() > chance) continue;
        const sp = solid.at(mx + nx * 0.7, mz + nz * 0.7); if (sp && sp[3] > 100) continue; // another building right there
        const w = Math.min(L - 0.6, 1.6 + rand() * 2.6), h = w * (0.7 + rand() * 0.25), t = 0.2 + rand() * 0.6;
        const cx = ax + (bx - ax) * t, cz = az + (bz - az) * t, tx = (bx - ax) / L, tz = (bz - az) / L;
        const cell = Math.floor(rand() * 32), u0 = (cell % 8) / 8, v0 = 1 - (Math.floor(cell / 8) + 1) / 4, y0 = PAVE + 0.25 + rand() * 0.4;
        const P = (s, y, u, v) => [cx + tx * s + nx * 0.03, y, cz + tz * s + nz * 0.03, u0 + u / 8, v0 + v / 4];
        wa.quad(P(-w / 2, y0, 0, 0), P(w / 2, y0, 1, 0), P(w / 2, y0 + h, 1, 1), P(-w / 2, y0 + h, 0, 1));
      }
    }
    const waM = new THREE.Mesh(wa.geo(), new THREE.MeshStandardMaterial({ map: TX.wallArtAtlas(), alphaTest: 0.35, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    waM.receiveShadow = true; waM.name = 'wall_art'; root.add(waM);
  }

  return { root, mats, ground, solid, onRoad, solids, lamps, breakables, groundHeight: (x, z) => { const p = ground.at(x, z); if (!p) return 0; return p[0] < 128 && p[1] < 128 ? 0 : p[1] > 200 && p[0] < 128 ? PAVE + 0.02 : PAVE; } };
}

// ------------------------------------------------------------------ prop prototypes (vertex coloured)
function protos() {
  const C = (g, col) => finish(g, col);
  const merge = (...gs) => mergeGeometries(gs, false);
  const cyl = (r, h, col, seg = 8, r2 = r) => { const g = C(new THREE.CylinderGeometry(r2, r, h, seg), col); g.translate(0, h / 2, 0); return g; };
  const box = (w, h, d, col, x = 0, y = 0, z = 0) => { const g = C(new THREE.BoxGeometry(w, h, d), col); g.translate(x, y + h / 2, z); return g; };
  const ball = (r, col, x, y, z, det = 1) => { const g = C(new THREE.IcosahedronGeometry(r, det), col); g.translate(x, y, z); return g; };

  const tree = [0, 1, 2].map((k) => {
    const greens = [0x4f7a32, 0x5c8a3a, 0x46702c, 0x6b9442];
    const parts = [cyl(0.2, 3.6, 0x77705f, 7, 0.14)];
    const blobs = [[0, 5.2, 0, 2.3], [1.2, 4.6, 0.6, 1.6], [-1.1, 4.8, -0.5, 1.7], [0.3, 6.3, -0.4, 1.5], [-0.4, 4.3, 1.1, 1.4]];
    blobs.forEach(([x, y, z, r], i) => parts.push(ball(r * (1 - k * 0.08), greens[(i + k) % 4], x * (1 + k * 0.1), y, z)));
    return merge(...parts);
  });
  const lamp = merge(cyl(0.09, 6.2, 0x2b2e31, 8, 0.06), box(1.1, 0.08, 0.08, 0x2b2e31, 0.55, 6.05), box(0.55, 0.14, 0.26, 0x2b2e31, 1.15, 5.95), box(0.5, 0.02, 0.22, 0xfff2cf, 1.15, 5.93));
  const bench = merge(box(1.8, 0.06, 0.45, 0x7a5434, 0, 0.42), box(1.8, 0.4, 0.05, 0x7a5434, 0, 0.55, -0.24), box(0.06, 0.42, 0.45, 0x26282a, -0.8), box(0.06, 0.42, 0.45, 0x26282a, 0.8));
  bench.rotateY(-Math.PI / 2); // seat faces +x (towards the road)
  const stand = () => merge(box(0.05, 0.8, 0.05, 0xb9bcbf, -0.35), box(0.05, 0.8, 0.05, 0xb9bcbf, 0.35), box(0.75, 0.05, 0.05, 0xb9bcbf, 0, 0.78));
  const bikes = merge(...[-1, 0, 1].map((k) => { const s = stand(); s.translate(0, 0, k * 1.0); return s; }));
  const postbox = merge(box(0.5, 0.08, 0.5, 0x1a1a1a), cyl(0.27, 1.35, 0xc8102e, 16), ball(0.29, 0xc8102e, 0, 1.38, 0, 2), box(0.2, 0.04, 0.05, 0x111111, 0, 1.12, 0.26));
  postbox.rotateY(Math.PI / 2);
  const phonebox = merge(box(0.95, 0.15, 0.95, 0xb3141b), box(0.9, 2.3, 0.9, 0xc8141e, 0, 0.15),
    ...[[0, 0.47], [0, -0.47], [0.47, 0], [-0.47, 0]].map(([x, z]) => box(x ? 0.02 : 0.64, 1.35, x ? 0.64 : 0.02, 0x2a333a, x, 0.75, z)),
    box(1.0, 0.18, 1.0, 0xf2f2f2, 0, 2.3), box(1.04, 0.22, 1.04, 0xc8141e, 0, 2.48));
  const signal = merge(cyl(0.07, 3.2, 0x26282b), box(0.28, 0.9, 0.24, 0x151515, 0.06, 2.3), ball(0.08, 0xd22, 0.19, 3.0, 0, 1), ball(0.08, 0xe9a400, 0.19, 2.75, 0, 1), ball(0.08, 0x1c9e4b, 0.19, 2.5, 0, 1));
  const beacon = merge(...[0, 1, 2, 3, 4, 5].map((k) => { const g = cyl(0.06, 0.4, k % 2 ? 0x111111 : 0xf2f2f2); g.translate(0, k * 0.4, 0); return g; }), ball(0.17, 0xff9a1a, 0, 2.6, 0, 2));
  const signPost = cyl(0.04, 1.4, 0x2b2e31, 6);
  // a black London litter bin with a gold band
  const bins2 = merge(cyl(0.3, 0.95, 0x17181a, 12, 0.32), (() => { const b = cyl(0.335, 0.07, 0xb08d3c, 12); b.translate(0, 0.76, 0); return b; })(), (() => { const b = cyl(0.34, 0.06, 0x101112, 12); b.translate(0, 0.95, 0); return b; })());
  // black bin bags in a little heap, squashed and shiny
  const bags = [0, 1, 2, 3].map((k) => merge(...Array.from({ length: 3 + k }, (_, i) => {
    const g = C(new THREE.IcosahedronGeometry(0.32 + ((i * 7 + k) % 5) * 0.04, 1), i % 4 === 3 ? 0x2a3b2a : 0x141416);
    g.scale(1, 0.72, 0.9); g.translate(((i * 37) % 7) * 0.12 - 0.36, 0.22 + (i > 2 ? 0.25 : 0), ((i * 53) % 5) * 0.11 - 0.2); return g; })));
  // wheelie bins: green, black, grey, blue
  const wheelie = [0x2f5d35, 0x1a1b1d, 0x6d7276, 0x2a4a7a].map((c) => merge(box(0.6, 0.95, 0.72, c, 0, 0.08), box(0.66, 0.07, 0.8, c, 0, 1.03), cyl(0.09, 0.06, 0x111111, 8), box(0.62, 0.04, 0.06, 0x111111, 0, 0.92, -0.38)));
  return { tree, lamp, bench, bikes, postbox, phonebox, signal, beacon, signPost, bin: bins2, bags, wheelie };
}
