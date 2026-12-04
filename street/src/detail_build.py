"""New Inn Yard, dressed from street photos (Dec 2026): ground changes on top of street/scene.json.

Run after build.py (it rewrites scene.json; this adds to it). Safe to run more than once.
  - a proper south pavement (the road was drawn right up to the buildings)
  - granite drainage channels along both kerbs
  - brick pavers on New Inn Yard's pavements and the pedestrian end by Shoreditch High Street
  - charcoal and grey stone paving in the yard under the Overground
  - the Overground's curve over that yard is a concrete deck on columns (marked 'conc'), not a brick viaduct
  - the street furniture there is placed by hand in detail.js, so the mapped lamps and bins along it go
The buildings themselves are in detail.js (FACADES).
"""
import json, sys
from shapely.geometry import Polygon, MultiPolygon, LineString, box, Point
from shapely.ops import unary_union

P = sys.argv[1] if len(sys.argv) > 1 else 'street/scene.json'
S = json.load(open(P))

def r2(v): return round(v, 2)
def polys(g):
    if g.is_empty: return []
    if isinstance(g, Polygon): return [g]
    return [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon) and p.area > 0.05]
def pj(p):
    p = p.simplify(0.03)
    return {'o': [[r2(x), r2(y)] for x, y in p.exterior.coords[:-1]], 'h': [[[r2(x), r2(y)] for x, y in i.coords[:-1]] for i in p.interiors]}
def P_(d): return Polygon(d['o'], d['h']).buffer(0)

# undo an earlier run (its pavement strip goes back to being road first)
old = [P_(p) for p in S['pave'] if p.get('niy')]
S['pave'] = [p for p in S['pave'] if not p.get('niy')]
for k in ('brickpave', 'plazastone', 'channel'): S.pop(k, None)

blds = unary_union([P_(b) for b in S['buildings'] if b['b'] < 2])
road = unary_union([P_(r) for r in S['roads']] + old)

# ---- the south pavement: 1.6 m in front of the buildings from the Overground to Anning Street
south = LineString([(-24.6, -6.55), (-14.4, -7.8), (6.3, -9.1), (16.9, -10.1), (20.0, -10.4)])
strip = south.buffer(1.6, single_sided=True)            # (left of the line, walking east = north side of it)
if strip.centroid.y > -8: strip = south.buffer(-1.6, single_sided=True)
strip = strip.intersection(road).difference(blds)
road = road.difference(strip.buffer(0.001))
S['roads'] = [pj(p) for p in polys(road)]
for p in polys(strip): d = pj(p); d['niy'] = 1; S['pave'].append(d)

pave = unary_union([P_(p) for p in S['pave']])

# ---- granite channels along the kerbs on the carriageway
lane = box(-30, -22, 24.5, -4)
road_c = road.intersection(lane)
S['channel'] = [pj(p) for p in polys(road_c.intersection(unary_union([pave, blds]).buffer(0.38)))]

# ---- the yard under the Overground (between the black building and the hotel)
yard = Polygon([(-39.6, -5.9), (-24.4, -6.6), (-18.4, 10.2), (-15.5, 24), (-32.0, 24), (-39.3, 1.5)])
yard = yard.intersection(pave).difference(blds)
S['plazastone'] = [pj(p) for p in polys(yard)]

# ---- brick pavers along New Inn Yard and its pedestrian end
corr = box(-31, -24, 56.5, 1.5).union(box(20, -24, 56.5, 6))
bp = corr.intersection(pave).difference(blds).difference(yard.buffer(0.02))
S['brickpave'] = [pj(p) for p in polys(bp)]

# ---- the Overground's concrete curve
# (two tracks, mapped as two lines 4 m apart: one wide deck along the first, the second line skipped)
for v in S['viaducts']:
    for k in ('conc', 'skip', 'w', 'off'): v.pop(k, None)
    a, z = v['l'][0], v['l'][-1]
    if abs(a[0] + 31.5) < 1.5 and abs(a[1] + 13.8) < 1.5 and z[1] > 30: v.update(conc=True, w=13.0, off=2.0)
    elif abs(z[0] + 35.3) < 1.5 and abs(z[1] + 13.4) < 1.5 and a[1] > 30: v['skip'] = True

# ---- no yellow lines along this stretch (there are none in the photos)
from shapely.geometry import MultiLineString
cut = box(-30, -22, 22, -3)
ys = []
for l in S['yellow']:
    g = LineString(l).difference(cut)
    for part in ([g] if isinstance(g, LineString) else list(getattr(g, 'geoms', []))):
        if isinstance(part, LineString) and part.length > 0.5: ys.append([[r2(x), r2(y)] for x, y in part.coords])
S['yellow'] = ys

# ---- mapped furniture along the stretch that's now placed by hand
def gone(p):
    return p['k'] in ('lamp', 'bin') and -28 < p['x'] < 22 and -20 < p['z'] < -3
S['props'] = [p for p in S['props'] if not gone(p)]

# ---- Shoreditch High Street station: the Overground's concrete box stands on columns over Braithwaite Street
# (OSM has it as a 14 m block sitting on the ground). The street runs on under it, through the hoardings round the
# old goods yard and under the old brick viaduct's arches to Quaker Street. detail.js draws the box, the ticket hall
# and the arches (station(), arches()).
for b in S['buildings']:
    if b['id'] == 170081284: b.update(b=7.0, t=14.1, stn=1)
    if b['id'] == 170081289: b.update(b=7.0, t=12.6, stn=1)      # (the curve of the box, from the bridge into the station)
BRAITH = [[[204.0, 124.9], [201.3, 138.9]], [[197.2, 157.2], [194.6, 206.0]]]
whole = LineString([[205.4, 118.0], [204.0, 124.9], [201.3, 138.9], [197.2, 157.2], [194.6, 206.0], [194.3, 210.0]])
rd = whole.buffer(3.4, cap_style=2)
corr = whole.buffer(6.2, cap_style=2)
keep = lambda r, p: {**{k: v for k, v in r.items() if k not in ('o', 'h')}, **pj(p)}   # (keep each piece's flags)
def cut(lst, g):  # pieces that touch g lose that part; the rest are left exactly as they were
    return [x for r in lst for x in ([r] if not P_(r).intersects(g) else [keep(r, p) for p in polys(P_(r).difference(g))])]
S['roads'] = cut(S['roads'], rd) + [pj(p) for p in polys(rd)]
S['pave'] = cut(S['pave'], rd)
S['pave'] += [pj(p) for p in polys(corr.difference(rd).difference(unary_union([P_(r) for r in S['pave']])))]
S['site'] = cut(S['site'], corr)
bars = []
for bb in S['barriers']:
    g = LineString(bb['l']).difference(corr) if bb['k'] == 'hoarding' else LineString(bb['l'])
    for part in ([g] if isinstance(g, LineString) else list(getattr(g, 'geoms', []))):
        if isinstance(part, LineString) and part.length > 0.5: bars.append({**bb, 'l': [[r2(x), r2(y)] for x, y in part.coords]})
S['barriers'] = bars
for seg in BRAITH:
    if not any(st['n'] == 'Braithwaite Street' and st['l'][0] == seg[0] for st in S['streets']): S['streets'].append({'n': 'Braithwaite Street', 'l': seg})
# double yellow lines along both kerbs of the new stretch
ys = []
for y in S['yellow']:  # (the old dead end's lines no longer run across the road)
    g = LineString(y).difference(rd.buffer(-0.6))
    for part in ([g] if isinstance(g, LineString) else list(getattr(g, 'geoms', []))):
        if isinstance(part, LineString) and part.length > 0.5 and not part.within(corr.buffer(0.5)): ys.append([[r2(x), r2(y_)] for x, y_ in part.coords])
for side in (1, -1):
    for off in (0.0, 0.18):
        g = LineString(whole.coords[1:-1]).parallel_offset(3.15 - off, 'left' if side > 0 else 'right')
        for part in ([g] if isinstance(g, LineString) else list(getattr(g, 'geoms', []))):
            if part.length > 1: ys.append([[r2(x), r2(y)] for x, y in part.coords])
S['yellow'] = ys

# ---- Boxpark: two little 20 m towers mapped inside its outline (they aren't there), and the astroturf lawn at its
# east end by Braithwaite Street
S['buildings'] = [b for b in S['buildings'] if b['id'] not in (637312542, 637312546)]
S['pitch'] = [p for p in S['pitch'] if not p.get('boxlawn')] + [{**pj(box(186.6, 100.6, 198.6, 113.6)), 'boxlawn': 1}]

# ---- street-facing faces of every building (detail.js gives these real openings; the backs stay plain)
import math
from shapely.strtree import STRtree
lines = [LineString(st['l']) for st in S['streets'] if len(st['l']) > 1]
tree = STRtree(lines)
fronts = {}
for b in S['buildings']:
    if b['b'] >= 2: continue
    r = b['o']; P0 = Polygon(r)
    for i in range(len(r)):
        a_, c_ = r[i], r[(i + 1) % len(r)]
        L = math.hypot(c_[0] - a_[0], c_[1] - a_[1])
        if L < 3.5: continue
        nx, nz = -(c_[1] - a_[1]) / L, (c_[0] - a_[0]) / L
        mx, mz = (a_[0] + c_[0]) / 2, (a_[1] + c_[1]) / 2
        if P0.contains(Point(mx + nx * 0.05, mz + nz * 0.05)): nx, nz = -nx, -nz
        probe = LineString([(mx + nx * 0.5, mz + nz * 0.5), (mx + nx * 24, mz + nz * 24)])
        if any(lines[j].intersects(probe) for j in tree.query(probe)): fronts.setdefault(str(b['id']), []).append(i)
S['fronts'] = fronts

S['detail'] = 'niy-2026-12'
json.dump(S, open(P, 'w'), separators=(',', ':'))
print('brickpave', len(S['brickpave']), 'plazastone', len(S['plazastone']), 'channel', len(S['channel']), 'south strip', len(polys(strip)),
      'conc', sum(1 for v in S['viaducts'] if v.get('conc')), 'skip', sum(1 for v in S['viaducts'] if v.get('skip')))

# ---- the road network for traffic: street centre lines cut at every junction, kept where there's carriageway
# wide enough for two lanes; each piece gets a lane each way, 1.7 m to the left of the centre (we drive on the left)
from shapely.ops import unary_union as _uu
road_all = unary_union([P_(r) for r in S['roads']])
segs = _uu([LineString(st['l']) for st in S['streets'] if len(st['l']) > 1])
segs = list(getattr(segs, 'geoms', [segs]))
def width_at(ls, t):
    p = ls.interpolate(t); q = ls.interpolate(min(ls.length, t + 0.5)); q0 = ls.interpolate(max(0, t - 0.5))
    dx, dz = q.x - q0.x, q.y - q0.y; n = math.hypot(dx, dz) or 1; nx, nz = -dz / n, dx / n
    probe = LineString([(p.x - nx * 12, p.y - nz * 12), (p.x + nx * 12, p.y + nz * 12)]).intersection(road_all)
    parts = [g for g in getattr(probe, 'geoms', [probe]) if not g.is_empty and g.distance(p) < 0.6]
    return parts[0].length if parts else 0
keyof = lambda c: (round(c[0] / 0.6), round(c[1] / 0.6))
nodes, nidx, edges = [], {}, []
H = S['half'] - 6
for ls in segs:
    if ls.length < 4 or ls.geom_type != 'LineString': continue
    ws = [width_at(ls, ls.length * f) for f in (0.25, 0.5, 0.75)]
    w = sorted(ws)[1]
    if w < 4.6 or road_all.intersection(ls.buffer(0.5)).area < ls.buffer(0.5).area * 0.75: continue
    if any(abs(c) > H for xy in ls.coords for c in xy): continue
    ids = []
    for c in (ls.coords[0], ls.coords[-1]):
        k = keyof(c)
        if k not in nidx: nidx[k] = len(nodes); nodes.append([r2(c[0]), r2(c[1])])
        ids.append(nidx[k])
    if ids[0] == ids[1]: continue
    off = min(1.75, w / 4)
    lf = ls.parallel_offset(off, 'left', join_style=2)
    lr = LineString(list(ls.coords)[::-1]).parallel_offset(off, 'left', join_style=2)
    def pts(g):
        if g.geom_type != 'LineString': g = max(getattr(g, 'geoms', []), key=lambda x: x.length, default=None)
        return [[r2(x), r2(y)] for x, y in g.simplify(0.15).coords] if g is not None and not g.is_empty else None
    f_, r_ = pts(lf), pts(lr)
    if not f_ or not r_ or len(f_) < 2 or len(r_) < 2: continue
    edges.append({'a': ids[0], 'b': ids[1], 'w': round(w, 1), 'f': f_, 'r': r_})
# drop the bits that only lead to dead ends a few metres long
deg = [0] * len(nodes)
for e in edges: deg[e['a']] += 1; deg[e['b']] += 1
S['traffic'] = {'nodes': nodes, 'edges': edges}
print('traffic:', len(nodes), 'nodes,', len(edges), 'road pieces,', round(sum(LineString(e['f']).length for e in edges)), 'm of road,', sum(1 for d in deg if d == 1), 'dead ends')
json.dump(S, open(P, 'w'), separators=(',', ':'))
