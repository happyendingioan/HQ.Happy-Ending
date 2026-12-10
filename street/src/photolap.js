// The photo lap (Dec 2026, the user's own photos of New Inn Yard and round the block), on top of detail.js:
// the fronts seen in the photos modelled bay by bay in detail.js's way (Tesco, Tonkotsu and Weekday, ustwo, the
// telephone exchange, the New Inn St warehouse, The Box Office) with the shops' real signs painted here, Shakespeare
// on his bench by the Santander dock, Sheffield stands, café tables, bins, bollards, Victorian lamps, the painted
// passage under the railway on Bateman's Row, and every billboard dressed with a picture you can swap
// (street/billboards/). Placed by street/tools/lap_build.py ('lap', 'passwalls'); parked cars are traffic.js's.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gen } from './survey.js';

const merge = (...gs) => mergeGeometries(gs, false);
let seed = 977;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function ctex(c, repeat = true) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

// before the buildings are laid out: the fronts from the photos go into detail.js's DETAIL, signs and all
export function prepLap(S, DETAIL, BILLBOARDS, SIGNS) {
  BILLBOARDS.length = 0; SIGNS.length = 0;
  for (const [id, spec] of Object.entries(FRONTS)) {
    const d = (DETAIL[id] ||= { faces: {} });
    if (spec.t) d.t = spec.t; if (spec.s) d.s = spec.s;
    for (const [i, f] of Object.entries(spec.faces)) d.faces[i] = typeof f === 'function' ? f(d.faces[i]) : f;
  }
}

// ------------------------------------------------------------------ the fronts in the photos, bay by bay
// (u in metres from the left end as you face the wall; heights in metres; shop signs are SIGN_ART below)
const BLACKF = '#17181a';
const grid = (cols, rows, frame, o = {}) => ({ k: 'win', cols, rows, frame, ...o });
const tags = (L, y = 0.7, step = 3) => Array.from({ length: Math.max(1, Math.floor(L / step)) }, (_, i) => ({ k: 'atlas', cell: i % 2 ? 'tag2' : 'tag1', u0: 0.4 + i * step, u1: 2.2 + i * step, y0: y + (i % 2) * 0.3, y1: y + 1.5 + (i % 3) * 0.3, out: 0.03 }));
// Tesco Express: near-black brick, the shop windows wrapped in food pictures, the blue-and-white fascia over them,
// a square sign out on the corner, three floors of flats above (photos 4-6)
function tescoFront(L, corner) {   // corner: 'left' or 'right', where the High St / New Inn Yard corner is
  const open = [], extras = [], atC = (u) => (corner === 'left' ? u : L - u);
  for (let u = 0.6; u + 3.2 <= L - 0.3; u += 3.9) open.push({ u0: u, u1: u + 3.4, y0: 0.35, y1: 3.45, d: 0.14, shop: 1, parts: [{ y1: 2.55, k: 'atlas', cell: (u | 0) % 2 ? 'produce' : 'produce2' }, { y1: 3.45, k: 'frost' }] });
  for (let f = 0; f < 4; f++) { const y0 = 5.3 + f * 3.0; for (let u = 1.5; u < L - 0.8; u += 2.9) open.push({ u0: u - 0.55, u1: u + 0.55, y0, y1: y0 + 1.8, d: 0.16, sill: 1, parts: [{ y1: y0 + 1.8, ...grid(2, 2, '#55595d', { split: 0.5 }) }] }); }
  const f0 = Math.min(atC(0.25), atC(7.4)), f1 = Math.max(atC(0.25), atC(7.4));
  extras.push({ k: 'sign', art: 'tesco', u0: f0, u1: f1, y0: 3.55, y1: 4.35, out: 0.22, lit: 1 });
  extras.push({ k: 'box', u0: 0, u1: L, y0: 4.45, y1: 4.75, out: 0.3, color: '#2c2d30' }, { k: 'coping', color: '#2a2b2e' });
  extras.push({ k: 'psign', art: 'tescosq', u: atC(0.35), y0: 4.85, y1: 5.65, w: 0.8, lit: 1 });
  return { L, mat: 'b_black', open, extras };
}
// Tonkotsu and Weekday's block: long grey-brown slip bricks, deep black windows (detail.js's slipBrick), its signs
const withSigns = (signs, drop) => (f) => f ? { ...f, extras: [...f.extras.filter((e) => !(drop && e.k === 'blade')), ...signs] } : f;
const slip = (L, signs) => {
  const open = [];
  for (let u = 0.6; u + 3.6 <= L; u += 4.4) open.push({ u0: u, u1: u + 3.6, y0: 0.15, y1: 4.1, d: 0.45, shop: 1, parts: [{ y1: 4.1, ...grid(2, 2, '#141516', { split: 0.75 }) }] });
  for (let f = 0; f < 3; f++) { const y0 = 5.2 + f * 3.3; for (let u = 0.9; u + 2.4 <= L; u += 3.3) open.push({ u0: u, u1: u + 2.3, y0, y1: y0 + 2.4, d: 0.38, parts: [{ y1: y0 + 2.4, ...grid(2, 1, '#141516', { split: 0.8 }) }] }); }
  return { L, mat: 'b_slip', open, extras: [{ k: 'coping', color: '#6e675d' }, ...signs] };
};
const FRONTS = {
  164599242: { t: 16.0, s: 'darkbrick', faces: { 2: tescoFront(25.2, 'left'), 1: tescoFront(18.2, 'right') } },   // Tesco Express
  164600034: { faces: {
    0: withSigns([{ k: 'psign', art: 'tonkotsu', u: 0.3, y0: 5.0, y1: 5.8, w: 0.75 }, { k: 'psign', art: 'ramenbar', u: 10.6, y0: 5.4, y1: 8.6, w: 0.62 },
      { k: 'psign', art: 'weekday', u: 23.3, y0: 4.6, y1: 7.6, w: 0.62 }], true),
    3: withSigns([{ k: 'psign', art: 'tonkotsu', u: 25.1, y0: 5.0, y1: 5.8, w: 0.75 }]),
    1: slip(25.4, [{ k: 'psign', art: 'weekday', u: 0.4, y0: 4.6, y1: 7.6, w: 0.62 }, { k: 'psign', art: 'weekday', u: 9.2, y0: 4.6, y1: 7.6, w: 0.62 },
      { k: 'sign', art: 'weekdayf', u0: 1.0, u1: 8.4, y0: 4.25, y1: 4.75, out: 0.5 }]),
  } },
  164470296: { faces: { 1: (f) => f && { ...f, extras: [...f.extras, { k: 'sign', art: 'ustwo', u0: 0.15, u1: 4.55, y0: 3.75, y1: 4.15, out: 0.35, back: '#111' }] } } },   // ustwo's canopy
  164241807: { t: 16.5, faces: { 5: gen(14.8, { m: 'brown', g: 4.4, f: 4, h: 3.0, w: 'curt', fr: '#8a5a34', gf: 'ggg', top: 'none',   // The Box Office: timber-framed glass
    x: [{ k: 'sign', art: 'boxoffice', u0: 9.6, u1: 11.2, y0: 2.4, y1: 3.4, out: 0.3, back: '#141516' }] }) } },
  164243088: { faces: { 0: (() => { const f = gen(30.2, { m: 'stock', g: 4.6, f: 2, h: 3.5, w: 'steel', fr: '#2a2c2f', ar: 1, gf: 'wwdwwwdww', band: '#d8d2c4', top: 'cornice' });   // the warehouse on New Inn St (photo 21)
    f.zones.push({ u0: 0, u1: 30.2, y0: 0, y1: 1.5, mat: 'b_blackpaint' }); return f; })() } },
  164472103: { faces: { 1: (() => { const f = gen(40.3, { m: 'stock', g: 4.2, f: 3, h: 3.2, w: 'case', fr: '#e9e8e3', gf: 'wwwwwwrrw', top: 'cornice', x: [...tags(40.3, 0.6, 2.6), ...tags(9, 4.6, 2.2).map((e) => ({ ...e, u0: e.u0 + 30.5, u1: e.u1 + 30.5 }))] });   // the telephone exchange, its graffiti'd south end (photo 8)
    return f; })() } },
};
export function buildLap(S, X) {
  const { add, std, mats, finish, Quads, PAVE, onRoad, addSolidCircle, addSolidPoly, addSolidLine, lamps, NIGHT, root, BILLBOARDS, SIGNS, adsTexture } = X;
  const base = S.__base || '';
  const loader = new THREE.TextureLoader();
  const C = (g, col) => finish(g, col);
  const box = (w, h, d, col, x = 0, y = 0, z = 0) => { const g = C(new THREE.BoxGeometry(w, h, d), col); g.translate(x, y + h / 2, z); return g; };
  const cyl = (r, h, col, seg = 8, r2 = r, x = 0, y = 0, z = 0) => { const g = C(new THREE.CylinderGeometry(r2, r, h, seg), col); g.translate(x, y + h / 2, z); return g; };
  const ball = (r, col, x, y, z, det = 1) => { const g = C(new THREE.IcosahedronGeometry(r, det), col); g.translate(x, y, z); return g; };
  const at = (g, d, y = null, extra = 0) => { g = g.clone(); g.rotateY((d.r || 0) + extra); g.translate(d.x, y ?? groundY(d.x, d.z), d.z); return g; };
  const groundY = (x, z) => (onRoad(x, z) ? 0 : PAVE);
  const P = 'props';
  const prop = (g) => add(P, mats.props, g);

  // ---------------------------------------------------------------- extra materials
  std('bronze', { color: 0x6f5634, metalness: 0.6, roughness: 0.45 });
  std('carpaint', { roughness: 0.32, metalness: 0.25 });
  std('awning', { side: THREE.DoubleSide, roughness: 0.8 });
  std('hoardblack', { color: 0x1b1c1e, roughness: 0.85 });
  std('concrete2', { roughness: 0.9 });
  std('paviors', { map: paviorTexture(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  std('palisade', { map: palisadeTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.35 });

  // ---------------------------------------------------------------- prototypes (local +z = front)
  const wheel = (r = 0.34) => { const g = C(new THREE.CylinderGeometry(r, r, 0.24, 10), 0x141414); g.rotateZ(Math.PI / 2); return g; };
  function vehicle(v, col) {
    const dims = { van: [5.9, 2.1], suv: [4.95, 2.0], car: [4.8, 1.85], hatch: [4.1, 1.8] }[v];
    const [L, W] = dims, glass = 0x1a2026, parts = [], body = [];
    const wr = v === 'van' ? 0.36 : v === 'suv' ? 0.39 : 0.33;
    if (v === 'van') {
      body.push(box(W, 1.75, L - 0.9, col, 0, 0.42, -0.45), box(W, 0.85, 0.95, col, 0, 0.42, L / 2 - 0.5));
      parts.push(box(W - 0.1, 0.65, 0.5, glass, 0, 1.3, L / 2 - 0.95), box(W + 0.02, 0.5, 1.3, glass, 0, 1.4, L / 2 - 1.6));
      parts.push(box(W * 0.98, 0.06, 0.4, 0x222222, 0, 2.18, 0));
    } else {
      const bh = v === 'suv' ? 0.82 : 0.66, ch = v === 'suv' ? 0.62 : 0.55, cl = v === 'hatch' ? L * 0.6 : L * 0.5, co = v === 'hatch' ? -0.35 : v === 'suv' ? -0.25 : -0.15;
      body.push(box(W, bh, L, col, 0, 0.3), box(W * 0.86, 0.07, cl - 0.2, col, 0, 0.3 + bh + ch, co));
      parts.push(box(W * 0.88, ch, cl, glass, 0, 0.3 + bh, co));
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = wheel(wr); w.translate(sx * (W / 2 - 0.12), wr, sz * (L / 2 - (v === 'van' ? 0.8 : 0.85))); parts.push(w); }
    const lightY = v === 'van' ? 0.95 : 0.72;
    for (const sx of [-1, 1]) {
      parts.push(box(0.36, 0.13, 0.04, 0xf2f0e6, sx * (W / 2 - 0.3), lightY, L / 2 + 0.01));
      parts.push(box(0.3, 0.16, 0.04, 0xa01818, sx * (W / 2 - 0.25), lightY + (v === 'van' ? 0.4 : 0.05), -L / 2 - 0.01));
    }
    parts.push(box(0.52, 0.11, 0.03, 0xf4f4f0, 0, 0.42, L / 2 + 0.02), box(0.52, 0.11, 0.03, 0xf2c200, 0, 0.5, -L / 2 - 0.02));
    parts.push(box(W + 0.02, 0.14, L + 0.02, 0x1c1c1c, 0, 0.26));    // bumpers and sills
    return { body: merge(...body), rest: merge(...parts), L, W };
  }
  function bike(frame = 0x2b2e33, santander = false) {
    const parts = [];
    for (const z of [-0.52, 0.52]) {
      const t = C(new THREE.TorusGeometry(0.33, 0.028, 4, 12), 0x161616); t.rotateY(Math.PI / 2); t.translate(0, 0.34, z); parts.push(t);
    }
    const bar = (x0, y0, z0, x1, y1, z1, col = frame, th = 0.035) => {
      const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0).normalize());
      const m = new THREE.Matrix4().compose(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), q, new THREE.Vector3(1, 1, 1));
      const g2 = C(new THREE.BoxGeometry(th, L, th), col); g2.applyMatrix4(m); return g2;
    };
    parts.push(bar(0, 0.34, -0.52, 0, 0.62, -0.08), bar(0, 0.34, -0.52, 0, 0.36, 0.0), bar(0, 0.36, 0.0, 0, 0.62, -0.08),
      bar(0, 0.62, -0.08, 0, 0.66, 0.42), bar(0, 0.36, 0.0, 0, 0.66, 0.42), bar(0, 0.34, 0.52, 0, 0.82, 0.44),
      bar(0, 0.62, -0.08, 0, 0.84, -0.14), box(0.12, 0.04, 0.22, 0x111111, 0, 0.84, -0.14), bar(-0.24, 0.92, 0.42, 0.24, 0.92, 0.42, 0x111111));
    if (santander) {
      parts.push(box(0.1, 0.04, 0.5, 0xd6141c, 0, 0.68, -0.52), box(0.1, 0.04, 0.4, 0xd6141c, 0, 0.66, 0.55), box(0.34, 0.2, 0.26, 0x3c3f43, 0, 0.84, 0.62));
    }
    return merge(...parts);
  }
  const PR = {
    car: {}, bike: bike(0x2b2e33), bikeB: bike(0x6b7f8f), santander: bike(0xb7babd, true),
    dock: merge(box(0.12, 0.08, 0.5, 0x5a5d61, 0, 0, -0.1), box(0.16, 0.85, 0.2, 0x8d9195, 0, 0.05, -0.3), box(0.17, 0.12, 0.22, 0x1e5fa8, 0, 0.9, -0.3)),
    dockterm: merge(box(0.6, 0.15, 0.45, 0x555555), box(0.5, 2.1, 0.32, 0x2b2e33, 0, 0.15), box(0.46, 0.7, 0.02, 0xd6141c, 0, 1.4, 0.17), box(0.38, 0.32, 0.02, 0x9fc6e6, 0, 0.9, 0.17), box(0.5, 0.18, 0.34, 0x1e5fa8, 0, 2.25)),
    sheff: merge(box(0.05, 0.82, 0.05, 0x9ea2a6, 0, 0, -0.33), box(0.05, 0.82, 0.05, 0x9ea2a6, 0, 0, 0.33), box(0.05, 0.05, 0.71, 0x9ea2a6, 0, 0.8)),
    bollard: merge(cyl(0.11, 0.95, 0x151617, 8, 0.095), cyl(0.12, 0.06, 0x151617, 8, 0.12, 0, 0.7), ball(0.1, 0x151617, 0, 0.98, 0, 1)),
    vlamp: merge(cyl(0.16, 0.5, 0x1b1c1d, 8, 0.12), cyl(0.07, 3.3, 0x1b1c1d, 8, 0.05, 0, 0.5), cyl(0.12, 0.12, 0x1b1c1d, 8, 0.12, 0, 3.75),
      cyl(0.26, 0.55, 0xf4e3b0, 6, 0.18, 0, 3.87), cyl(0.05, 0.12, 0x1b1c1d, 6, 0.3, 0, 4.42), ball(0.06, 0x1b1c1d, 0, 4.6, 0)),
    pot: merge(cyl(0.3, 0.55, 0xa65d3a, 10, 0.36), ball(0.38, 0x4d7a34, 0, 0.85, 0), ball(0.26, 0x5c8a3a, 0.15, 1.1, -0.1)),
    eurobin: merge(box(1.24, 1.0, 0.98, 0x2c3033, 0, 0.18), (() => { const g = C(new THREE.CylinderGeometry(0.5, 0.5, 1.26, 10, 1, false, 0, Math.PI), 0x24282b); g.rotateZ(Math.PI / 2); g.rotateX(Math.PI / 2); g.scale(1, 0.35, 1); g.translate(0, 1.18, 0); return g; })(),
      box(0.6, 0.28, 0.02, 0xf2f2ee, 0, 0.62, 0.5), ...[[-0.5, -0.38], [0.5, -0.38], [-0.5, 0.38], [0.5, 0.38]].map(([x, z]) => { const w = wheel(0.09); w.translate(x, 0.09, z); return w; })),
    planterbox: merge(box(1.7, 0.5, 0.55, 0x274b86), ball(0.24, 0x5f8b3d, -0.5, 0.6, 0), ball(0.2, 0x7d4fa0, -0.1, 0.62, 0.05), ball(0.25, 0x4f7a32, 0.3, 0.6, 0), ball(0.18, 0x8a5bb0, 0.6, 0.62, -0.05)),
    aboard: (() => { const a = box(0.6, 1.0, 0.03, 0x1e3a6e, 0, 0, 0); a.rotateX(0.18); a.translate(0, 0, 0.12); const b = a.clone(); b.rotateY(Math.PI); const p = box(0.5, 0.36, 0.01, 0xf2efe6, 0, 0.32, 0.165); p.rotateX(0.18); return merge(a, b, p); })(),
    planter: merge(box(1.4, 0.8, 1.4, 0x5d6063), box(1.46, 0.06, 1.46, 0x47494c, 0, 0.8), box(1.2, 0.04, 1.2, 0x3a2b1e, 0, 0.78)),
    sapling: merge(cyl(0.06, 2.6, 0x6d6252, 6, 0.04, 0, 0.8), ball(0.75, 0x6f8f45, 0, 3.6, 0), ball(0.55, 0x5f7f3a, 0.35, 3.1, 0.2)),
  };
  // café: a table and two chairs
  PR.cafe = (chair) => merge(box(1.1, 0.04, 0.68, 0x8a6a48, 0, 0.72), box(0.06, 0.72, 0.06, 0x2a2a2a, 0, 0),
    ...[-0.62, 0.62].map((z) => merge(box(0.42, 0.04, 0.42, chair, 0, 0.44, z), ...[[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].map(([x, zz]) => box(0.03, 0.44, 0.03, chair, x, 0, z + zz)),
      box(0.42, 0.42, 0.04, chair, 0, 0.46, z + Math.sign(z) * 0.2))));
  const CHAIR = { red: 0xb2402f, black: 0x1f2124 };

  // the roll cage: railing-textured sides
  function rollcage(d) {
    const q = new Quads(), [w, h, dd] = [0.72, 1.7, 0.82], y0 = groundY(d.x, d.z) + 0.12, ca = Math.cos(d.r), sa = Math.sin(d.r);
    const T = (lx, y, lz, u, v) => [d.x + lx * ca + lz * sa, y, d.z - lx * sa + lz * ca, u, v];
    const side = (ax, az, bx, bz, len) => q.quad(T(ax, y0, az, 0, 0), T(bx, y0, bz, len / 0.25, 0), T(bx, y0 + h, bz, len / 0.25, 1), T(ax, y0 + h, az, 0, 1));
    side(-w / 2, dd / 2, w / 2, dd / 2, w); side(w / 2, -dd / 2, -w / 2, -dd / 2, w); side(-w / 2, -dd / 2, -w / 2, dd / 2, dd); side(w / 2, dd / 2, w / 2, -dd / 2, dd);
    add('railing', mats.railing, q.geo());
    prop(at(box(w, 0.12, dd, 0x2f5fb8), d)); addSolidCircle(d.x, d.z, 0.45, 1.8);
  }

  // ---------------------------------------------------------------- billboards: pictures from street/billboards/
  // billboards: street/billboards/billboards.json maps a board's id to a picture in that folder; boards without one
  // keep a made-up poster from detail.js's set
  const bbList = fetch(new URL('billboards/billboards.json', base)).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const ads = adsTexture(); ads.colorSpace = THREE.SRGBColorSpace;
  const NAMES = { 'bb-164470289-1': 'shs-48sheet', 'bb-164470289-3': 'batemans-row', 'bb-157314569-4': 'holywell-lane' };
  let adN = 0;
  function board(id, corners, ad) {   // corners: 4 x [x,y,z] anticlockwise from bottom-left, seen from the front
    const band = ad || [0, 1 - ((adN++ % 4) + 1) / 4, 1, 1 - (adN % 4) / 4];
    const [u0, v0, u1, v1] = band, g = new THREE.BufferGeometry(), [A, B, Cc, Dd] = corners;
    g.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...Cc, ...A, ...Cc, ...Dd], 3));
    const uvBand = [u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1];
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvBand, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: ads, color: 0xe2e2e2 }));
    m.name = 'Billboard_' + id; m.userData.billboard = id; root.add(m);
    bbList.then((list) => {
      const file = list[id]; if (!file) return;
      loader.load(new URL('billboards/' + file, base).href, (t) => {
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
        g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
        m.material = new THREE.MeshBasicMaterial({ map: t, color: 0xe2e2e2 });
      }, undefined, () => console.warn('Billboard picture missing:', file));
    });
    return m;
  }
  for (const bb of BILLBOARDS) {
    const id = NAMES[bb.id] || bb.id, [A, B, Cc, Dd] = bb.pts, o = 0.03;
    const off = (p) => [p[0] + bb.n[0] * o, p[1], p[2] + bb.n[2] * o];
    board(id, [off(A), off(B), off(Cc), off(Dd)], bb.ad);
  }
  function panelCorners(cx, cy, cz, r, w, h, off = 0) {   // a w x h panel facing local +z, turned by r
    const ca = Math.cos(r), sa = Math.sin(r), P = (lx, ly) => [cx + lx * ca + off * sa, cy + ly, cz - lx * sa + off * ca];
    return [P(w / 2, -h / 2), P(-w / 2, -h / 2), P(-w / 2, h / 2), P(w / 2, h / 2)];   // (bottom-left first, seen from the front)
  }

  // ---------------------------------------------------------------- go through the list
  const solidBox = (x, z, r, L, W, top) => {
    const ca = Math.cos(r), sa = Math.sin(r), c = [[-W / 2, -L / 2], [W / 2, -L / 2], [W / 2, L / 2], [-W / 2, L / 2]].map(([lx, lz]) => [x + lx * ca + lz * sa, z - lx * sa + lz * ca]);
    addSolidPoly([c], top);
  };
  const carCache = {};
  for (const d of S.lap || []) {
    const y = groundY(d.x, d.z);
    switch (d.k) {
      case 'shakespeare': addSolidCircle(d.x, d.z + 0.1, 0.9, 0.9); addSolidCircle(d.x + Math.cos(d.r) * 0.9, d.z - Math.sin(d.r) * 0.9, 0.5, 0.5); break;   // (drawn by makeShakespeare, once the people have loaded)
      case 'tree': prop(at(merge(cyl(0.18, 3.2, 0x6d6252, 7, 0.12), ball(1.9, 0x58803a, 0, 5.0, 0), ball(1.3, 0x4c7432, 1.0, 4.4, 0.5), ball(1.2, 0x62893f, -0.9, 4.5, -0.4)), d, y)); addSolidCircle(d.x, d.z, 0.25, 3); break;
      case 'dock': {
        prop(at(PR.dock, d, y));
        if (d.bike) { const b = at(PR.santander, d, y); prop(b); }
        addSolidCircle(d.x, d.z + 0.4, 0.3, 1);
        break;
      }
      case 'dockterm': prop(at(PR.dockterm, d, y)); addSolidCircle(d.x, d.z, 0.4, 2.3); break;
      case 'sheff': {
        prop(at(PR.sheff, d, y));
        if (d.bike) { const b = PR.bike.clone(); b.translate(0.22, 0, 0); b.rotateZ(0.06); const g = at(b, d, y, Math.PI / 2 + (rnd() - 0.5) * 0.2); prop(g); }
        addSolidCircle(d.x, d.z, 0.4, 0.9);
        break;
      }
      case 'vlamp': prop(at(PR.vlamp, d, y)); addSolidCircle(d.x, d.z, 0.18, 4); lamps.push([d.x, y + 4.1, d.z]); break;
      case 'planter': prop(at(PR.planter, d, y)); if (d.tree) prop(at(PR.sapling, d, y)); addSolidCircle(d.x, d.z, 0.75, 0.86); break;
      case 'planterbox': prop(at(PR.planterbox, d, y)); solidBox(d.x, d.z, d.r, 0.6, 1.7, 0.6); break;
      case 'aboard': prop(at(PR.aboard, d, y)); addSolidCircle(d.x, d.z, 0.3, 1); break;
      case 'cafe': prop(at(PR.cafe(CHAIR[d.c] || CHAIR.red), d, y)); addSolidCircle(d.x, d.z, 0.7, 0.8); break;
      case 'pot': prop(at(PR.pot, d, y)); addSolidCircle(d.x, d.z, 0.35, 0.8); break;
      case 'eurobin': prop(at(PR.eurobin, d, y)); solidBox(d.x, d.z, d.r, 1.0, 1.25, 1.3); break;
      case 'rollcage': rollcage(d); break;
      case 'bollard': prop(at(PR.bollard, d, y)); addSolidCircle(d.x, d.z, 0.13, 1); break;
      case 'awning': {
        const [ax, az] = d.a, [bx, bz] = d.b, L = Math.hypot(bx - ax, bz - az);
        let nx = -(bz - az) / L, nz = (bx - ax) / L;
        if (!onRoad(ax + nx * 3, az + nz * 3) && onRoad(ax - nx * 3, az - nz * 3)) { nx = -nx; nz = -nz; }
        const q = new Quads(), G = [0.12, 0.42, 0.29], g2 = [0.09, 0.33, 0.22], y0 = PAVE + d.y;
        q.quad([ax, y0, az, 0, 0], [bx, y0, bz, 1, 0], [bx + nx * d.d, y0 - 0.55, bz + nz * d.d, 1, 1], [ax + nx * d.d, y0 - 0.55, az + nz * d.d, 0, 1], G);
        q.quad([ax + nx * d.d, y0 - 0.55, az + nz * d.d, 0, 0], [bx + nx * d.d, y0 - 0.55, bz + nz * d.d, 1, 0], [bx + nx * d.d, y0 - 0.85, bz + nz * d.d, 1, 1], [ax + nx * d.d, y0 - 0.85, az + nz * d.d, 0, 1], g2);
        add('awning', mats.awning, q.geo());
        break;
      }
      case 'hoard': {
        const q = new Quads(), [ax, az] = d.a, [bx, bz] = d.b, L = Math.hypot(bx - ax, bz - az), h = d.h;
        q.quad([ax, PAVE, az, 0, 0], [bx, PAVE, bz, L, 0], [bx, PAVE + h, bz, L, 1], [ax, PAVE + h, az, 0, 1]);
        q.quad([bx, PAVE, bz, 0, 0], [ax, PAVE, az, L, 0], [ax, PAVE + h, az, L, 1], [bx, PAVE + h, bz, 0, 1]);
        add('hoardblack', mats.hoardblack, q.geo()); addSolidLine([d.a, d.b], 0.3, h);
        break;
      }
      case 'palisade': {
        const q = new Quads(), w = new Quads(); let run = 0;
        for (let i = 0; i < d.l.length - 1; i++) {
          const [ax, az] = d.l[i], [bx, bz] = d.l[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.1) continue;
          const nx = -(bz - az) / L * 0.15, nz = (bx - ax) / L * 0.15, y0 = PAVE, yw = PAVE + 0.65;
          q.quad([ax, yw, az, run / 1.5, 0], [bx, yw, bz, (run + L) / 1.5, 0], [bx, yw + d.h - 0.65, bz, (run + L) / 1.5, 1], [ax, yw + d.h - 0.65, az, run / 1.5, 1]);
          for (const s of [1, -1]) w.quad([ax + nx * s, y0, az + nz * s, run / 2.13, 0], [bx + nx * s, y0, bz + nz * s, (run + L) / 2.13, 0], [bx + nx * s, yw, bz + nz * s, (run + L) / 2.13, 0.3], [ax + nx * s, yw, az + nz * s, run / 2.13, 0.3]);
          w.quad([ax + nx, yw, az + nz, run / 2.13, 0], [bx + nx, yw, bz + nz, (run + L) / 2.13, 0], [bx - nx, yw, bz - nz, (run + L) / 2.13, 0.05], [ax - nx, yw, az - nz, run / 2.13, 0.05]);
          run += L;
        }
        add('palisade', mats.palisade, q.geo()); add('brick', mats.brick, w.geo()); addSolidLine(d.l, 0.4, d.h);
        break;
      }
      case 'gpoly': {
        const s = new THREE.Shape(d.o.map(([x, z]) => new THREE.Vector2(x, -z)));
        const g = new THREE.ShapeGeometry(s, 1); g.rotateX(-Math.PI / 2); g.translate(0, PAVE + 0.006, 0);
        const uv = g.attributes.uv, sc = d.mat === 'paviors' ? 2.4 : 3; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / sc, uv.getY(i) / sc);
        add(d.mat, mats[d.mat], finish(g));
        break;
      }
      case 'billboard': {
        const ny = y + d.y, r = d.r, dx = Math.sin(r), dz = Math.cos(r);
        board(d.id, panelCorners(d.x, ny + d.h / 2, d.z, r, d.w, d.h, 0.16));
        const frame = merge(box(d.w + 0.4, d.h + 0.4, 0.3, 0x141516, 0, ny - 0.2, 0), box(0.5, ny, 0.5, 0x2a2c2e, -d.w / 3, 0, -0.4), box(0.5, ny, 0.5, 0x2a2c2e, d.w / 3, 0, -0.4),
          ...[0.25, 0.5, 0.75].map((t) => box(0.08, 0.08, 0.7, 0x2a2c2e, (t - 0.5) * d.w, ny + d.h + 0.2, 0.3)));
        frame.rotateY(r); frame.translate(d.x, 0, d.z); prop(frame);
        addSolidCircle(d.x - dz * d.w / 3 - dx * 0.4, d.z + dx * d.w / 3 - dz * 0.4, 0.35, ny); addSolidCircle(d.x + dz * d.w / 3 - dx * 0.4, d.z - dx * d.w / 3 - dz * 0.4, 0.35, ny);
        break;
      }
      case 'adscreen': {
        prop(at(merge(box(1.4, 2.55, 0.28, 0x161718, 0, 0.0, 0), box(0.5, 0.06, 0.3, 0x0e0e0e, 0, 2.55, 0)), d, y));
        for (const side of [0, 1]) board(d.id + (side ? 'b' : ''), panelCorners(d.x, y + 1.38, d.z, d.r + side * Math.PI, 1.15, 1.8, 0.145));
        addSolidCircle(d.x, d.z, 0.6, 2.6);
        break;
      }
    }
  }

  // ---------------------------------------------------------------- the shops' own signs (drawn by SIGN_ART)
  const signCache = new Map();
  for (const sg of SIGNS) {
    const key = sg.art + ':' + sg.w.toFixed(1) + 'x' + sg.h.toFixed(1);
    let mat = signCache.get(key);
    if (!mat) {
      const PX = 160, c = canvas(Math.max(32, Math.round(sg.w * PX)), Math.max(32, Math.round(sg.h * PX))), g = c.getContext('2d');
      (SIGN_ART[sg.art] || SIGN_ART.blank)(g, c.width, c.height);
      const t = ctex(c, false);
      mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 });
      if (sg.lit) { mat.emissiveMap = t; mat.emissive.set(0xffffff); mat.onBeforeCompile = (sh) => { sh.uniforms.uLit = NIGHT.uLit; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLit;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 0.08 + uLit * 0.75;'); }; mat.customProgramCacheKey = () => 'litsign'; }
      signCache.set(key, mat);
    }
    const [A, B, Cc, Dd] = sg.pts, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...Cc, ...A, ...Cc, ...Dd], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.name = 'Sign_' + sg.art; m.receiveShadow = true; root.add(m);
  }

  // ---------------------------------------------------------------- Bateman's Row under the railway: the painted passage walls
  const blue = blueWashTexture();
  std('bluewash', { map: blue, roughness: 0.9 });
  for (const w of S.passwalls || []) {
    if (!/Bateman/.test(w.n)) continue;
    const [ax, az] = w.a, [bx, bz] = w.b, L = Math.hypot(bx - ax, bz - az);
    let nx = -(bz - az) / L, nz = (bx - ax) / L;
    if (!onRoad((ax + bx) / 2 + nx * 2, (az + bz) / 2 + nz * 2)) { nx = -nx; nz = -nz; }
    if (Math.abs(nz) < 0.7) continue;
    const q = new Quads(), o = 0.04, h = Math.min(w.h, 4.1);
    const A = [ax + nx * o, az + nz * o], Bq = [bx + nx * o, bz + nz * o];
    const pts = [[A, 0], [Bq, L / 4]];
    const face = (p0, p1, u0, u1) => q.quad([p0[0], 0, p0[1], u0, 0], [p1[0], 0, p1[1], u1, 0], [p1[0], h, p1[1], u1, h / 4], [p0[0], h, p0[1], u0, h / 4]);
    const front = new THREE.Vector3(Bq[0] - A[0], 0, Bq[1] - A[1]).cross(new THREE.Vector3(0, 1, 0));
    if (front.x * nx + front.z * nz > 0) face(A, Bq, 0, L / 4); else face(Bq, A, 0, L / 4);
    add(nz > 0 ? 'bluewash' : 'brick', nz > 0 ? mats.bluewash : mats.brick, q.geo());
  }
}

// ------------------------------------------------------------------ textures
function paviorTexture() {   // clay paviors, stretcher bond, dark and a bit wet (New Inn Yard east)
  const c = canvas(512, 512), g = c.getContext('2d');
  g.fillStyle = '#3b3431'; g.fillRect(0, 0, 512, 512);
  const bw = 42.6, bh = 21.3;
  for (let y = 0, r = 0; y < 512; y += bh, r++) for (let x = (r % 2) * -bw / 2; x < 512; x += bw) {
    const v = rnd(), h = 8 + v * 16, l = 22 + rnd() * 16;
    g.fillStyle = `hsl(${h},${18 + rnd() * 20}%,${l}%)`; g.fillRect(x + 1.2, y + 1.2, bw - 2.4, bh - 2.4);
    if (rnd() < 0.3) { g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x + 3, y + 3, bw * 0.5, 3); }
  }
  return ctex(c);
}
function palisadeTexture() {   // galvanised steel palisade pales with triple-pointed tops
  const c = canvas(128, 128), g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.fillStyle = '#8f9496'; g.fillRect(0, 22, 128, 6); g.fillRect(0, 100, 128, 6);
  for (let x = 4; x < 128; x += 16) {
    g.fillStyle = '#a3a8aa'; g.fillRect(x, 8, 9, 120);
    g.fillStyle = '#7b8082'; g.fillRect(x + 7, 8, 2, 120);
    g.clearRect(x + 3, 0, 3, 8); g.fillStyle = '#a3a8aa'; g.beginPath(); g.moveTo(x, 8); g.lineTo(x + 1.5, 0); g.lineTo(x + 3, 8); g.moveTo(x + 6, 8); g.lineTo(x + 7.5, 0); g.lineTo(x + 9, 8); g.fill();
  }
  const t = ctex(c); return t;
}
function blueWashTexture() {   // painted brick under the bridge: a streaky blue wash (no copy of the real artwork)
  const c = canvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#2f5f9e'; g.fillRect(0, 0, 256, 256);
  for (let y = 0, r = 0; y < 256; y += 8, r++) for (let x = (r % 2) * -8; x < 256; x += 16) { g.fillStyle = `rgba(10,30,70,${0.12 + rnd() * 0.1})`; g.fillRect(x, y, 16, 1); g.fillRect(x, y, 1, 8); }
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${120 + rnd() * 80},${170 + rnd() * 60},255,${0.05 + rnd() * 0.08})`; g.fillRect(rnd() * 256, rnd() * 256, 20 + rnd() * 90, 2 + rnd() * 6); }
  g.fillStyle = 'rgba(20,20,30,0.35)'; g.fillRect(0, 236, 256, 20);
  return ctex(c);
}

// ------------------------------------------------------------------ Shakespeare on his bench
// One of the passers-by's rigged models, sat in the meeting room's sitting pose and cast in bronze (its own painted
// texture turned into bronze tones, so the folds and faces stay), with a ruff, a short cloak and a scroll in his lap,
// on the real bench: about 2.6 m of crosswise timber slats on two stainless steel ends, gently curved, him off-centre.
export function makeShakespeare(S, kits, makePerson, scene, PAVE) {
  const d = (S.lap || []).find((x) => x.k === 'shakespeare'); if (!d || !kits?.length) return null;
  const kit = kits.find((k) => k.file === 'Male_01_Workwear') || kits.find((k) => !k.woman) || kits[0];
  const want = (new URLSearchParams(location.search).get('shpose') || 'sit_idle3:0').split(':');   // (try others: ?shpose=sit_talk:1.2)
  const ch = makePerson(kit), A = ch.actions, pose = A[want[0]] ? want[0] : A.sit_idle3 ? 'sit_idle3' : A.sit_pose ? 'sit_pose' : null;
  for (const a of Object.values(A)) a.stop();
  if (pose) { A[pose].reset().play(); A[pose].time = +want[1] || 0; ch.mixer.update(0); }
  const root = ch.root; root.name = 'Shakespeare_statue';
  // bronze: the model's own texture, as light and shade in bronze
  const bronze = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.42 });
  const img = kit.map?.image;
  if (img) {
    const c = canvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, c.width, c.height), a = px.data;
    for (let i = 0; i < a.length; i += 4) {
      const L = (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) / 255, t = 0.25 + L * 0.75;
      a[i] = 46 + t * 140; a[i + 1] = 33 + t * 104; a[i + 2] = 20 + t * 62;
    }
    g.putImageData(px, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = kit.map.flipY; t.magFilter = THREE.NearestFilter;
    bronze.map = t;
  } else bronze.color.set(0x6f5634);
  root.traverse((o) => { if (o.isMesh) { o.material = bronze; o.castShadow = true; o.receiveShadow = true; } });
  root.position.set(d.x, PAVE, d.z); root.rotation.y = d.r; scene.add(root); root.updateMatrixWorld(true);
  const bones = {}; root.traverse((o) => { if (o.isBone) bones[o.name.replace(/^mixamorig:?/, '')] = o; });
  const W = (n) => bones[n] ? bones[n].getWorldPosition(new THREE.Vector3()) : null;
  // feet on the paving, then the seat goes under him
  const feet = ['LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot'].map(W).filter(Boolean);
  const low = Math.min(...feet.map((v) => v.y)); root.position.y += PAVE + 0.06 - low; root.updateMatrixWorld(true);
  const lu = W('LeftUpLeg'), ru = W('RightUpLeg'), hips = W('Hips');
  const seatY = Math.max(PAVE + 0.38, (lu.y + ru.y) / 2 - 0.1);
  const fwd = new THREE.Vector3(Math.sin(d.r), 0, Math.cos(d.r)), left = new THREE.Vector3(Math.cos(d.r), 0, -Math.sin(d.r));
  const parts = [], steel = new THREE.MeshStandardMaterial({ color: 0xb9bcbf, metalness: 0.8, roughness: 0.35 }), wood = new THREE.MeshStandardMaterial({ color: 0x9a6a42, roughness: 0.8 });
  const bench = new THREE.Group(); bench.name = 'Shakespeare_bench';
  const mid = hips.clone().addScaledVector(left, 0.45).addScaledVector(fwd, 0.05); mid.y = PAVE;
  const R = 6.0, half = 1.3, n = 23;
  for (let i = 0; i < n; i++) {   // the slats run front to back, the seat bows gently forward
    const u = -half + (i + 0.5) * (2 * half / n), a = u / R, back = (1 - Math.cos(a)) * R;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.04, 0.46), wood);
    m.position.copy(mid).addScaledVector(left, Math.sin(a) * R).addScaledVector(fwd, -back); m.position.y = seatY - 0.02; m.rotation.y = d.r - a;
    bench.add(m);
  }
  for (const u of [-half + 0.05, half - 0.05]) {   // the stainless ends
    const a = u / R, back = (1 - Math.cos(a)) * R, m = new THREE.Mesh(new THREE.BoxGeometry(0.07, seatY - PAVE - 0.04, 0.42), steel);
    m.position.copy(mid).addScaledVector(left, Math.sin(a) * R).addScaledVector(fwd, -back); m.position.y = (seatY + PAVE) / 2 - 0.02; m.rotation.y = d.r - a; bench.add(m);
  }
  for (const s of [-0.2, 0.2]) {   // rails under the slats
    for (let k = 0; k < 4; k++) {
      const u0 = -half + k * half / 2, u1 = u0 + half / 2, a0 = u0 / R, a1 = u1 / R;
      const p0 = mid.clone().addScaledVector(left, Math.sin(a0) * R).addScaledVector(fwd, -(1 - Math.cos(a0)) * R + s), p1 = mid.clone().addScaledVector(left, Math.sin(a1) * R).addScaledVector(fwd, -(1 - Math.cos(a1)) * R + s);
      const m = new THREE.Mesh(new THREE.BoxGeometry(p0.distanceTo(p1), 0.05, 0.04), steel); m.position.copy(p0).add(p1).multiplyScalar(0.5); m.position.y = seatY - 0.065; m.rotation.y = d.r - (a0 + a1) / 2; bench.add(m);
    }
  }
  bench.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  scene.add(bench);
  // the ruff, the cloak over his shoulders, the scroll across his lap
  const extra = new THREE.Group(); extra.name = 'Shakespeare_ruff_cloak_scroll';
  const neck = W('Neck') || W('Head'), sl = W('LeftArm') || W('LeftShoulder'), sr = W('RightArm') || W('RightShoulder');
  if (neck) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.04, 6, 16), bronze); r.position.copy(neck).add(new THREE.Vector3(0, 0.02, 0)); r.rotation.x = Math.PI / 2; r.scale.set(1, 1, 0.7); extra.add(r); }
  if (sl && sr) {
    const top = sl.clone().add(sr).multiplyScalar(0.5).addScaledVector(fwd, -0.12), bot = hips.clone().addScaledVector(fwd, -0.2); bot.y = seatY + 0.04;
    const yv = top.clone().sub(bot), L = yv.length(); yv.normalize();
    const xv = left.clone(), zv = new THREE.Vector3().crossVectors(xv, yv).normalize(); xv.crossVectors(yv, zv);
    const g = new THREE.BoxGeometry(sl.distanceTo(sr) + 0.2, L, 0.05), m = new THREE.Mesh(g, bronze);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xv, yv, zv)); m.position.copy(top).add(bot).multiplyScalar(0.5); extra.add(m);
  }
  const lh = W('LeftHand'), rh = W('RightHand');
  if (lh && rh) {
    const c = lh.clone().add(rh).multiplyScalar(0.5); c.y = Math.max(c.y, seatY + 0.2);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.44, 10), bronze); m.position.copy(c).addScaledVector(fwd, 0.08);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), left.clone().addScaledVector(fwd, 0.35).normalize()); extra.add(m);
  }
  extra.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(extra);
  return { root, bench, extra, pose };
}

// ------------------------------------------------------------------ the shops' signs, painted from the photos
const SIGN_ART = {
  blank: (g, w, h) => { g.fillStyle = '#222'; g.fillRect(0, 0, w, h); },
  tesco: (g, w, h) => {   // white fascia, blue ends; TESCO in red over its blue dashes, "express" in blue
    g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, w, h);
    const e = Math.min(w * 0.08, h * 1.1); g.fillStyle = '#0a4ea2'; g.fillRect(0, 0, e, h); g.fillRect(w - e, 0, e, h);
    const x0 = e + h * 0.35, H = h * 0.5;
    g.fillStyle = '#e3171f'; g.font = `900 ${H}px "Arial Black", Arial, sans-serif`; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const tw = g.measureText('TESCO').width; g.fillText('TESCO', x0, h * 0.62);
    g.fillStyle = '#0a4ea2'; for (let i = 0; i < 5; i++) g.fillRect(x0 + i * tw / 5 + tw * 0.02, h * 0.72, tw / 5 * 0.7, h * 0.07);
    g.font = `italic 700 ${H * 0.95}px Georgia, "Times New Roman", serif`; g.fillText('express', x0 + tw + h * 0.25, h * 0.62);
  },
  tescosq: (g, w, h) => {
    g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#0a4ea2'; g.lineWidth = w * 0.04; g.strokeRect(w * 0.02, h * 0.02, w * 0.96, h * 0.96);
    g.textAlign = 'center'; g.fillStyle = '#e3171f'; g.font = `900 ${h * 0.26}px "Arial Black", Arial, sans-serif`; g.fillText('TESCO', w / 2, h * 0.42);
    const tw = w * 0.62; g.fillStyle = '#0a4ea2'; for (let i = 0; i < 5; i++) g.fillRect(w / 2 - tw / 2 + i * tw / 5, h * 0.5, tw / 5 * 0.7, h * 0.05);
    g.font = `italic 700 ${h * 0.22}px Georgia, serif`; g.fillText('express', w / 2, h * 0.8);
  },
  ramenbar: (g, w, h) => {   // Tonkotsu's long navy banner: a gold mark, RAMEN BAR down it
    g.fillStyle = '#1e2c55'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e9b84a'; g.lineWidth = w * 0.06; const s = w * 0.5, cx = w / 2, cy = w * 0.55;
    g.strokeRect(cx - s / 2, cy - s / 2, s, s); g.beginPath(); g.moveTo(cx - s * 0.3, cy); g.lineTo(cx + s * 0.3, cy); g.moveTo(cx, cy - s * 0.3); g.lineTo(cx, cy + s * 0.3); g.stroke();
    g.fillStyle = '#f3efe4'; g.textAlign = 'center'; g.font = `700 ${w * 0.32}px Oswald, "Arial Narrow", Arial, sans-serif`;
    const L = 'RAMEN BAR'.split(''); L.forEach((ch, i) => g.fillText(ch, w / 2, w * 1.25 + i * (h - w * 1.35) / L.length));
  },
  tonkotsu: (g, w, h) => {   // the black hanging square with the gold mark
    g.fillStyle = '#111214'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e9b84a'; g.lineWidth = w * 0.05; const s = w * 0.5, cx = w / 2, cy = h * 0.42;
    g.beginPath(); g.moveTo(cx - s / 2, cy); g.lineTo(cx + s / 2, cy); g.arc(cx, cy, s / 2, 0, Math.PI); g.stroke();
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(cx + i * s * 0.2, cy - s * 0.12); g.quadraticCurveTo(cx + i * s * 0.2 + s * 0.08, cy - s * 0.3, cx + i * s * 0.2, cy - s * 0.45); g.stroke(); }
    g.fillStyle = '#e9b84a'; g.textAlign = 'center'; g.font = `700 ${h * 0.14}px Oswald, "Arial Narrow", Arial, sans-serif`; g.fillText('TONKOTSU', w / 2, h * 0.86);
  },
  weekday: (g, w, h) => {   // Weekday's tall dark green blade, the name running up it in mint
    g.fillStyle = '#123d33'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2b6b58'; g.lineWidth = w * 0.04; g.strokeRect(w * 0.03, w * 0.03, w * 0.94, h - w * 0.06);
    g.save(); g.translate(w * 0.5, h * 0.5); g.rotate(-Math.PI / 2); g.fillStyle = '#7fe6c0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${w * 0.62}px Oswald, "Arial Narrow", Arial, sans-serif`; g.fillText('WEEKDAY', 0, 0); g.restore();
  },
  weekdayf: (g, w, h) => { g.fillStyle = '#123d33'; g.fillRect(0, 0, w, h); g.fillStyle = '#7fe6c0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${h * 0.62}px Oswald, "Arial Narrow", Arial, sans-serif`; g.fillText('WEEKDAY', w / 2, h * 0.54); },
  ustwo: (g, w, h) => { g.fillStyle = '#121212'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f2f2'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `600 ${h * 0.42}px Arial, sans-serif`; g.fillText('USTWO', w * 0.05, h * 0.52); g.font = `400 ${h * 0.3}px Arial, sans-serif`; g.textAlign = 'right'; g.fillText('154-158 SHOREDITCH HIGH STREET', w * 0.96, h * 0.52); },
  boxoffice: (g, w, h) => { g.fillStyle = '#16181a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ece8dc'; g.textAlign = 'center'; g.font = `italic 400 ${h * 0.2}px Georgia, serif`; ['The', 'Box', 'Office'].forEach((t, i) => g.fillText(t, w / 2, h * (0.32 + i * 0.22))); },
};
