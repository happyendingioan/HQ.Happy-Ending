// The streets around New Inn Yard, from a Street View survey (Sept 2025 imagery, looked at Dec 2026), working outwards.
// Each building face is described in a line and laid out by gen() below into the same bay-by-bay form detail.js uses.
//
// gen(L, o): L = the face's length. o:
//   m   wall: stock, multi, red, black, slip, grey, white (painted brick), render, cream (stucco), buff, brown, stone, concrete, metal, tile
//   g   ground floor height (4.0)     f  upper floors (2)      h  upper floor height (3.0)      n  bays (about one per 3.6 m)
//   gf  the ground floor, one letter a bay, repeated to fill:  s shopfront, w big steel window, d door, D glazed double door,
//       g full-height glass, r roller shutter, G garage with a steel glazed screen, l louvres, p pub/painted front, b blank wall
//   w   upper windows: sash, steel, steelg (green), crit (tall steel), mod (big modern), curt (near-continuous glass), punch, case
//   up  upper floors, one letter a bay (w window, b blank), repeated
//   fr  window frame colour        sc  shopfront colours (cycled)        ar  brick arches over windows       gz  ground-floor finish
//   top cornice | rail | none      band  string courses at each floor     x  extra bits (detail.js extras, in metres)
const BLACK = '#17181a';
const WIN = {
  sash: (bw, fh) => ({ w: Math.min(1.25, bw * 0.45), h: fh * 0.6, c: 2, r: 2, fr: '#efede6', sill: 1 }),
  steel: (bw, fh) => ({ w: bw * 0.7, h: fh * 0.66, c: 4, r: 3, fr: BLACK, sill: 1 }),
  steelg: (bw, fh) => ({ w: bw * 0.7, h: fh * 0.66, c: 4, r: 3, fr: '#25392f', sill: 1 }),
  crit: (bw, fh) => ({ w: bw * 0.55, h: fh * 0.72, c: 3, r: 4, fr: BLACK, sill: 1 }),
  mod: (bw, fh) => ({ w: bw * 0.74, h: fh * 0.74, c: 2, r: 1, fr: '#2a2c2f', split: 0.8 }),
  curt: (bw, fh) => ({ w: bw - 0.22, h: fh - 0.32, c: 2, r: 1, fr: '#2a2c2f', split: 0.85 }),
  punch: (bw, fh) => ({ w: Math.min(1.2, bw * 0.4), h: fh * 0.55, c: 1, r: 2, fr: '#4a4f53' }),
  case: (bw, fh) => ({ w: bw * 0.5, h: fh * 0.58, c: 2, r: 1, fr: '#e9e8e3', sill: 1 }),
};
const SHOPC = ['#1d3b2a', '#2b2b2e', '#6a1f22', '#1f3550', '#c9c2b2', '#3a3a3a', '#7a5a2a', '#0f0f10'];
const grid = (cols, rows, frame, o = {}) => ({ k: 'win', cols, rows, frame, ...o });

export function gen(L, o = {}) {
  const g = o.g ?? 4.0, f = o.f ?? 2, h = o.h ?? 3.0, n = Math.max(1, o.n ?? Math.round(L / 3.6)), bw = L / n;
  const open = [], extras = [], zones = [];
  const gf = o.gf ?? 's', up = o.up ?? 'w', fr = o.fr;
  const M = (k) => 'b_' + ({ white: 'whitepaint' }[k] || k), mat = M(o.m || 'stock');
  if (o.gz) zones.push({ u0: 0, u1: L, y0: 0, y1: g, mat: M(o.gz) });
  zones.push({ u0: 0, u1: L, y0: 0, y1: 0.3, mat: o.plinth ? M(o.plinth) : (o.gz ? M(o.gz) : mat) });
  let shop = 0;
  for (let i = 0; i < n; i++) {
    const u0 = i * bw, u1 = u0 + bw, c = (u0 + u1) / 2, k = gf[i % gf.length];
    if (k === 's' || k === 'p') { // shopfront: glazing over a stallriser, a door at one side, a fascia board
      const col = (o.sc || SHOPC)[(shop++ + (o.seed || 0)) % (o.sc || SHOPC).length];
      if (k === 'p') zones.push({ u0: u0 + 0.15, u1: u1 - 0.15, y0: 0, y1: g - 0.2, mat: 'b_blackpaint' });
      open.push({ u0: u0 + 0.3, u1: u1 - 0.3, y0: k === 'p' ? 0.8 : 0.45, y1: g - 0.95, d: 0.14, shop: 1, parts: [{ y1: g - 0.95, ...grid(k === 'p' ? 4 : 3, k === 'p' ? 2 : 1, k === 'p' ? '#e8e2d0' : col, { doors: [i % 2 ? 2 : 0], doorRows: 1, split: k === 'p' ? 0 : 0.8 }) }] });
      extras.push({ k: 'box', u0: u0 + 0.12, u1: u1 - 0.12, y0: g - 0.85, y1: g - 0.2, out: 0.14, color: col });
    } else if (k === 'w') open.push({ u0: c - bw * 0.36, u1: c + bw * 0.36, y0: 0.6, y1: g - 0.45, d: 0.2, sill: 1, arch: o.ar, parts: [{ y1: g - 0.45, ...grid(4, 4, fr || BLACK) }] });
    else if (k === 'd') open.push({ u0: c - 0.6, u1: c + 0.6, y0: 0.1, y1: Math.min(g - 0.5, 2.9), d: 0.3, arch: o.ar, parts: [{ y1: 2.35, k: 'door', color: o.dc || '#1e2022' }, { y1: Math.min(g - 0.5, 2.9), ...grid(2, 1, fr || '#2a2c2f') }] });
    else if (k === 'D') open.push({ u0: c - 1.2, u1: c + 1.2, y0: 0.1, y1: g - 0.4, d: 0.35, parts: [{ y1: 2.6, k: 'door', color: fr || '#2a2c2f', glazed: true }, { y1: g - 0.4, ...grid(3, 1, fr || '#2a2c2f') }] });
    else if (k === 'g') open.push({ u0: u0 + 0.2, u1: u1 - 0.2, y0: 0.15, y1: g - 0.3, d: 0.25, shop: 1, parts: [{ y1: g - 0.3, ...grid(2, 1, fr || '#2a2c2f', { split: 0.8 }) }] });
    else if (k === 'G') open.push({ u0: u0 + 0.35, u1: u1 - 0.35, y0: 0, y1: g - 0.4, d: 0.6, parts: [{ y1: g - 0.4, ...grid(5, 4, fr || BLACK, { doors: [2], doorRows: 2 }) }] });
    else if (k === 'r') { open.push({ u0: u0 + 0.3, u1: u1 - 0.3, y0: 0, y1: g - 0.6, d: 0.2, parts: [{ y1: g - 0.6, k: 'shutter', color: o.rc || '#3b3d40' }] }); extras.push({ k: 'box', u0: u0 + 0.2, u1: u1 - 0.2, y0: g - 0.6, y1: g - 0.25, out: 0.25, color: '#2a2c2f' }); }
    else if (k === 'v') { const V = (WIN[o.w || 'sash'])(bw, g); open.push({ u0: c - V.w / 2, u1: c + V.w / 2, y0: 0.9, y1: 0.9 + Math.min(V.h, g - 1.5), d: 0.18, sill: V.sill, arch: o.ar, parts: [{ y1: 0.9 + Math.min(V.h, g - 1.5), ...grid(V.c, V.r, fr || V.fr, { split: V.split }) }] }); }
    else if (k === 'l') open.push({ u0: u0 + 0.4, u1: u1 - 0.4, y0: 0.3, y1: g - 0.6, d: 0.12, parts: [{ y1: g - 0.6, k: 'louvre' }] });
  }
  // upper floors
  const W = (WIN[o.w || 'sash'])(bw, h), ww = o.ww ? o.ww : W.w, wh = o.wh ? o.wh : W.h;
  if (f > 0 && g + f * h > (o.H ?? 1e9)) return gen(L, { ...o, f: f - 1 });
  for (let fl = 0; fl < f; fl++) {
    const y0 = g + fl * h + (h - wh) * 0.45;
    for (let i = 0; i < n; i++) {
      if ((up[(i + fl * (o.stagger || 0)) % up.length]) !== 'w') continue;
      const c = (i + 0.5) * bw;
      open.push({ u0: c - ww / 2, u1: c + ww / 2, y0, y1: y0 + wh, d: o.dep ?? 0.18, sill: W.sill, arch: o.ar, parts: [{ y1: y0 + wh, ...grid(W.c, W.r, fr || W.fr, { split: W.split }) }] });
    }
    if (o.band) extras.push({ k: 'box', u0: 0, u1: L, y0: g + fl * h - 0.18, y1: g + fl * h, out: 0.05, color: o.band });
  }
  if (o.top !== 'none') extras.push({ k: 'coping', color: o.top === 'cornice' ? '#d8d2c4' : (o.cap || '#4a4744') });
  if (o.top === 'cornice') extras.push({ k: 'box', u0: 0, u1: L, y0: g + f * h + 0.2, y1: g + f * h + 0.5, out: 0.22, color: '#d8d2c4' });
  if (o.top === 'rail') extras.push({ k: 'roofrail', u0: 0, u1: L });
  if (o.gz && o.gz !== o.m) extras.push({ k: 'box', u0: 0, u1: L, y0: g - 0.12, y1: g, out: 0.06, color: '#d9d4c8' });
  for (const e of o.x || []) extras.push(e);
  return { L, mat, open, extras, zones, lite: true, t: g + f * h + 0.25 };
}

// one building: id -> { t, s, faces: { edge: spec } }; height from the tallest face unless given
const B = (o, faces) => { const t = o.t ?? Math.max(...Object.values(faces).map((s) => s.t)); return { t, s: o.s, faces }; };

// a few spray tags across a hoarding (made up)
const tags = (L, y = 0.7) => Array.from({ length: Math.max(1, Math.floor(L / 3)) }, (_, i) => ({ k: 'atlas', cell: i % 2 ? 'tag2' : 'tag1', u0: 0.4 + i * 3, u1: 2.2 + i * 3, y0: y, y1: y + 1.5 + (i % 3) * 0.3, out: 0.03 }));
const all = (o, edges, f) => Object.fromEntries(edges.map(([e, L]) => [e, f(L, e)]));

// ---- ring 1: within 90 m of New Inn Yard
const brown30s = (L) => gen(L, { m: 'brown', g: 4.2, f: 4, h: 3.1, w: 'steel', fr: '#e8e6df', band: '#c9c3b5', gf: 'wgw', seed: 1 });
const yardWall = (L) => gen(L, { m: 'stock', gz: 'white', gf: 'b', up: 'b', g: 4.2, f: 4, h: 3.1 });
const warehouse = (L, gf = 'wGdw') => gen(L, { m: 'multi', g: 4.2, f: 2, h: 3.2, w: 'steel', gf, plinth: 'blackpaint', x: L > 10 ? [{ k: 'ac', u: L - 1.2, y: 4.6 }, { k: 'ac', u: L - 1.2, y: 5.4 }] : [] });
const redVic = (L, gf = 'ss', f = 3) => gen(L, { m: 'red', g: 4.4, f, h: 3.1, w: 'sash', gf, top: 'cornice', gz: 'blackpaint' });
const derelict = (L) => gen(L, { m: 'red', g: 4.0, f: 2, h: 3.0, w: 'sash', gf: 'b', gz: 'blackpaint', x: tags(L) });
const site = (L, ad) => gen(L, { m: 'blackpaint', g: 2.0, f: 0, gf: 'b', top: 'none', x: [...tags(L, 0.4), ...(ad != null && L > 7 ? [{ k: 'billboard', u0: 0.6, u1: L - 0.6, y0: 4.2, y1: 4.2 + (L - 1.2) * 0.32, out: 0.7, ad }] : [])] });
const hiVic = (L, m = 'red') => gen(L, { m, g: 4.3, f: 3, h: 3.1, w: 'sash', gf: L > 8 ? 'ss' : 's', top: 'cornice', band: m === 'red' ? '#e3dccb' : undefined });
const office50s = (L, m = 'stock') => gen(L, { m, g: 4.0, f: 4, h: 3.0, w: 'case', fr: '#e9e8e3', gf: 'gdg', top: 'cornice' });

export const SURVEY = {
  30850318: B({}, { ...all({}, [[0, 4.2], [1, 6.7], [2, 4.6], [3, 6.8], [4, 4.9], [5, 10.1], [11, 7.0], [14, 29.5]], brown30s), ...all({}, [[6, 25.1], [8, 7.6], [10, 14.7]], yardWall) }), // New Inn Broadway's 1930s works
  164243088: B({}, { 4: brown30s(5.6) }),
  164243077: B({ t: 15.2 }, all({}, [[11, 4.2], [12, 34.0], [13, 4.5], [14, 37.1]], (L) => gen(L, { m: 'mural', g: 4.6, f: 3, h: 3.4, gf: 'b', up: 'b', top: 'none' }))), // painted all over (our own mural)
  164470287: B({}, all({}, [[0, 7.1], [1, 19.3], [7, 12.6]], (L) => gen(L, { m: 'stock', g: 4.0, f: 1, h: 2.8, gf: 'bdb', up: 'b' }))),       // low stock-brick sheds, Bateman's Row
  164470289: B({ t: 2.0 }, { 1: site(10.8, 0), 2: site(5.0), 3: site(8.5, 2), 4: site(13.6) }),                                          // the hoarded corner with billboards
  164470301: B({}, { 3: warehouse(18.7) }),
  164470302: B({}, { 2: gen(11.2, { m: 'buff', g: 3.6, f: 3, h: 3.0, w: 'case', gf: 'rrd', gz: 'render' }) }),
  164470304: B({}, { 1: warehouse(5.6, 'wd'), 3: warehouse(6.4, 'Gw') }),
  164470306: B({}, { 5: gen(17.5, { m: 'stock', g: 4.4, f: 1, h: 2.2, gf: 'wGw', up: 'b', plinth: 'blackpaint' }) }),              // Anning Street workshops
  164470311: B({}, { 4: gen(9.2, { m: 'stock', g: 4.4, f: 1, h: 2.2, gf: 'ww', up: 'b', plinth: 'blackpaint' }) }),
  164472103: B({}, { 3: office50s(7.0) }),                                                                                        // the telephone exchange
  680811884: B({}, { 0: office50s(16.2, 'stone') }),
  996115720: B({}, { 0: office50s(6.3, 'stone') }),
  164599227: B({}, { 8: derelict(4.8) }), 164599232: B({}, { 0: derelict(4.1) }),
  164599233: B({}, { 1: redVic(16.0), 2: derelict(4.5) }), 164599234: B({}, { 0: redVic(17.5) }),
  164599235: B({}, { 1: redVic(16.8, 'ss', 2), 2: derelict(4.0) }), 164599237: B({}, { 2: redVic(18.0, 'sss', 2), 3: derelict(4.4) }),
  164599245: B({}, { 5: gen(15.6, { m: 'render', g: 4, f: 3, h: 3, w: 'sash', gf: 'sd' }), 6: gen(7.1, { m: 'render', g: 4, f: 3, h: 3, w: 'sash', gf: 'd' }) }),
  224884614: B({}, { 1: redVic(14.0, 's'), 5: redVic(7.2, 's') }),
  276329431: B({}, { 13: gen(22.6, { m: 'stone', g: 4.6, f: 3, h: 3.2, w: 'mod', gf: 'g', top: 'cornice' }), 14: gen(15.0, { m: 'stone', g: 4.6, f: 3, h: 3.2, w: 'mod', gf: 'gD', top: 'cornice' }),
    ...all({}, [[1, 14.9], [3, 7.1], [4, 11.7], [6, 4.7], [8, 4.8]], (L) => gen(L, { m: 'stone', g: 4.6, f: 3, h: 3.2, w: 'mod', gf: 'g', top: 'cornice' })) }), // the deco stone corner
  276334092: B({}, { 0: gen(5.6, { m: 'cream', g: 4, f: 3, h: 3, w: 'sash', gf: 'p', top: 'cornice' }) }),
  498820079: B({}, { 1: gen(7.8, { m: 'grey', g: 4.4, f: 1, h: 3, w: 'curt', gf: 'g', x: [{ k: 'awning', u0: 0.3, u1: 7.5, y: 3.6 }] }), 3: gen(4.9, { m: 'grey', g: 4.4, f: 1, h: 3, w: 'curt', gf: 'g', x: [{ k: 'awning', u0: 0.3, u1: 4.6, y: 3.6 }] }) }), // the glass cafe under the bridge
  1168591424: B({}, { 9: gen(16.0, { m: 'brown', g: 4.5, f: 3, h: 3.2, w: 'mod', gf: 'gg' }) }),
  636685339: B({}, { 1: gen(10.5, { m: 'cream', g: 4, f: 2, h: 3, w: 'sash', gf: 's', top: 'cornice' }) }),
  922315118: B({}, { 0: gen(20.9, { m: 'metal', g: 4.2, f: 2, h: 3, gf: 'b', gz: 'blackpaint', up: 'b', x: tags(20.9) }) }),         // metal-clad, graffiti round its feet
  1001483873: B({}, all({}, [[1, 26.1], [2, 10.0], [3, 9.3], [6, 15.1]], (L) => gen(L, { m: 'stock', g: 3.6, f: 1, h: 3.4, w: 'case', fr: '#2a2c2f', gf: 'dbwb', ar: 1, top: 'none' }))), // the old goods-yard studios
  1293019902: B({}, { 3: redVic(12.2, 'ss', 2) }),
  1423990960: B({}, { 2: gen(14.1, { m: 'cream', g: 4.2, f: 2, h: 3, w: 'sash', gf: 'ss', top: 'cornice' }) }),

  // ---- ring 2: 90 to 160 m out (the main streets surveyed; the rest laid out from their old look)
  // Shoreditch High Street, north of Bateman's Row: Victorian shops and a hotel opposite
  164470294: B({}, { 1: hiVic(6.5) }), 164470286: B({}, { 2: hiVic(11.8, 'cream') }), 164470310: B({}, { 6: hiVic(16.6, 'cream') }),
  164470285: B({}, { 1: hiVic(7.4) }), 164470273: B({}, { 3: hiVic(4.3, 'cream') }), 164470308: B({}, { 2: hiVic(22.0), 3: hiVic(9.5) }),
  164470296: B({}, all({}, [[0, 23.7], [1, 4.7], [2, 11.9]], (L) => gen(L, { m: 'red', g: 4.2, f: 2, h: 3.3, w: 'mod', gf: 'gg', x: tags(L, 0.4) }))), // red-brick studio with art at its feet
  164472102: B({}, { 0: gen(13.9, { m: 'render', g: 4.5, f: 6, h: 3.0, w: 'mod', gf: 'g' }), 12: gen(6.4, { m: 'render', g: 4.5, f: 6, h: 3.0, w: 'mod', gf: 'g' }),
    1: gen(25.6, { m: 'black', g: 4.5, f: 6, h: 3.0, w: 'mod', gf: 'gDg' }), 2: gen(12.9, { m: 'black', g: 4.5, f: 6, h: 3.0, w: 'mod', gf: 'g' }) }), // the hotel
  // Curtain Road and Great Eastern Street
  157314594: B({}, { 0: gen(5.0, { m: 'buff', g: 4.6, f: 3, h: 3.3, w: 'sash', ar: 1, gf: 's', sc: ['#1f3550'], top: 'cornice', band: '#a4583c' }), 1: gen(11.4, { m: 'buff', g: 4.6, f: 3, h: 3.3, w: 'sash', ar: 1, gf: 's', sc: ['#1f3550'], top: 'cornice', band: '#a4583c' }) }), // the terracotta corner with the clock
  164241778: B({}, { 3: hiVic(7.4) }), 164241765: B({}, { 3: hiVic(7.6) }), 164241799: B({}, { 5: hiVic(4.9) }), 157314573: B({}, { 0: hiVic(4.5), 1: hiVic(11.8) }),
  157314577: B({}, all({}, [[2, 18.1], [6, 4.4], [8, 11.5]], (L) => gen(L, { m: 'brown', g: 4.4, f: 4, h: 3.0, w: 'mod', fr: '#e9e8e3', gf: 'ss' }))), // brown-brick offices over shops
  157314576: B({}, { 2: gen(10.5, { m: 'brown', g: 4.4, f: 3, h: 3.0, w: 'mod', fr: '#3a3c3f', gf: 'gg' }) }),
  157314571: B({}, { 3: gen(11.9, { m: 'stock', g: 4.2, f: 3, h: 3.1, w: 'case', fr: '#e9e8e3', gf: 'ss', sc: ['#1d3b2a'] }) }),
  164241759: B({}, { 14: hiVic(6.5, 'buff'), 17: hiVic(8.5, 'buff') }),
  157236295: B({}, all({}, [[1, 4.2], [3, 6.5], [9, 12.9]], (L) => gen(L, { m: 'stock', g: 4.4, f: 3, h: 3.1, w: 'sash', ar: 1, gf: 'p', top: 'cornice' }))), // the old pub on the corner
  157314589: B({}, all({}, [[1, 5.5], [2, 7.4], [3, 5.7]], (L) => hiVic(L, 'stock'))),
  157314569: B({}, { 0: gen(6.0, { m: 'grey', g: 4.2, f: 3, h: 3, w: 'punch', gf: 'rdr', x: tags(6) }), 4: gen(9.9, { m: 'grey', g: 4.2, f: 3, h: 3, w: 'punch', gf: 'rdr', x: [...tags(9.9), { k: 'billboard', u0: 0.5, u1: 9.4, y0: 9.0, y1: 12.0, out: 0.3, ad: 1 }] }) }), // painted, shuttered, a billboard up top
  157314588: B({ t: 5.2 }, all({}, [[0, 12.6], [1, 8.2], [3, 6.0]], (L) => gen(L, { m: 'blackpaint', g: 4.0, f: 0, gf: 'rb', x: tags(L) }))),       // low, sprayed all over
  145349847: B({}, all({}, [[0, 7.6], [1, 5.4], [2, 4.5], [5, 15.0], [6, 18.6]], (L) => gen(L, { m: 'stock', g: 4.0, f: 1, h: 3.0, w: 'crit', gf: 'rdb', x: tags(L) }))),
  // New Inn Yard's west end
  164241763: B({}, { 2: hiVic(8.2, 'brown') }), 164241777: B({}, { 0: hiVic(5.2) }), 164241771: B({}, { 2: hiVic(4.5, 'stock'), 3: hiVic(7.7, 'stock') }), 164241761: B({}, { 0: hiVic(5.9, 'stock'), 3: hiVic(5.2, 'stock') }),
  // Bethnal Green Road, Redchurch Street and Boundary Street
  164600036: B({}, { 7: gen(13.5, { m: 'red', g: 4.5, f: 6, h: 3.0, w: 'sash', ar: 1, gf: 's', top: 'cornice' }), 14: gen(18.6, { m: 'red', g: 4.5, f: 6, h: 3.0, w: 'sash', ar: 1, gf: 'ss', top: 'cornice' }) }),
  274608956: B({}, all({}, [[0, 13.8], [3, 16.7], [4, 30.9]], (L) => gen(L, { m: 'red', g: 4.2, f: 4, h: 3.1, w: 'sash', gf: 'g', top: 'cornice', x: [{ k: 'awning', u0: 0.4, u1: L - 0.4, y: 3.5 }] }))), // the warehouse hotel with striped awnings
  373118166: B({}, all({}, [[0, 12.9], [2, 12.8], [3, 18.9]], (L) => gen(L, { m: 'red', g: 4.2, f: 3, h: 3.1, w: 'steel', gf: 'sw' }))),
  373118114: B({}, all({}, [[0, 6.3], [1, 6.7], [4, 12.1]], (L) => gen(L, { m: 'stock', g: 4.2, f: 3, h: 3.1, w: 'sash', gf: 's', top: 'cornice' }))),
  373118149: B({}, { 0: hiVic(5.3, 'stock'), 3: hiVic(13.5, 'stock') }), 373118151: B({}, { 0: hiVic(5.1, 'stock'), 3: hiVic(8.7, 'stock') }), 373118163: B({}, { 2: hiVic(7.2) }),
};

// everything not surveyed yet: lay its street faces out from the look it was given before (build.py's street survey)
const STYLE = {
  stocksash: { m: 'stock', w: 'sash', g0: 'vdv' }, redsash: { m: 'red', w: 'sash', g0: 'vdv' }, stock: { m: 'stock', w: 'sash', g0: 'vdv' },
  stockcrittall: { m: 'stock', w: 'crit', g0: 'wdw' }, whitewarehouse: { m: 'white', w: 'steel', fr: '#3c4247', g0: 'wdr' },
  brownstone: { m: 'brown', w: 'steel', band: '#d9ccb0', g0: 'wdw' }, banded: { m: 'buff', w: 'steel', band: '#97462f', g0: 'wDw' },
  cream: { m: 'cream', w: 'sash', top: 'cornice', g0: 'vdv' }, boundary: { m: 'red', w: 'sash', band: '#d6b88a', g0: 'vdv' },
  tiled70s: { m: 'tile', w: 'mod', g0: 'gDg' }, charcoalgrid: { m: 'grey', w: 'mod', g0: 'gDg' }, buffmodern: { m: 'buff', w: 'mod', g0: 'gDg' },
  redbrick: { m: 'red', w: 'steel', g0: 'wdw' }, darkbrick: { m: 'brown', w: 'punch', g0: 'vdv' }, render: { m: 'render', w: 'case', g0: 'vdv' },
  stone: { m: 'stone', w: 'mod', top: 'cornice', g0: 'gDg' }, concrete: { m: 'concrete', w: 'mod', g0: 'gDg' }, modern: { m: 'grey', w: 'mod', g0: 'gDg' },
};
export function autoDetail(b, fronts) {
  const st = STYLE[b.s]; if (!st || !fronts || b.t > 32 || b.b >= 2) return null;
  const H = b.t + 0.9, g = 4.0, h = 3.05, f = Math.max(0, Math.floor((H - g - 0.7) / h)), faces = {};
  for (const i of fronts) {
    const a = b.o[i], c = b.o[(i + 1) % b.o.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    faces[i] = gen(L, { ...st, g, h, f, H, gf: b.shop ? 's' : st.g0, seed: b.id % 7, n: Math.max(1, Math.round(L / (st.w === 'sash' ? 3.2 : 3.8))) });
  }
  return { faces };
}
