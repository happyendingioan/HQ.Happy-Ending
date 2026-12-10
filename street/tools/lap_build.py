"""The photo lap (Dec 2026): adds to street/scene.json, after build.py and detail_build.py. Safe to run more than once.
  python3 street/tools/photowalls.py      (cuts the photos onto walls: street/photo/, photowalls.out.json)
  python3 street/tools/lap_build.py       (this)
  - Bateman's Row runs under the railway: the arches' block is cut where the road goes through (OSM: a building passage)
  - 'photo': the photo walls; 'lap': Shakespeare, the Santander dock, stands, café tables, bins, bollards, lamps,
    planters, street screens and billboards, and parked cars (drawn by traffic.js); 'home': the Protein Studios door
"""
import json, math, os, sys
from shapely.geometry import Polygon, LineString, Point, MultiPolygon
from shapely.ops import unary_union, nearest_points

P = sys.argv[1] if len(sys.argv) > 1 else 'street/scene.json'
HERE = os.path.dirname(os.path.abspath(__file__))
S = json.load(open(P))
def r1(v): return round(v, 2)
def polys(g):
    if g.is_empty: return []
    if isinstance(g, Polygon): return [g]
    return [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]
def pj(p):
    p = p.simplify(0.05)
    return {'o': [[r1(x), r1(y)] for x, y in p.exterior.coords[:-1]], 'h': [[[r1(x), r1(y)] for x, y in i.coords[:-1]] for i in p.interiors]}

# ---- Bateman's Row through the railway arches (OSM way 1424472111, tunnel=building_passage), run on 3 m each end
PASS = [[-25.7, -95.2], [-28.7, -95.3], [-33.3, -95.4], [-43.8, -95.8], [-46.8, -95.9]]
corr = LineString(PASS).buffer(5.0, cap_style=2)
passwalls, out = [], []
for b in S['buildings']:
    Pb = Polygon(b['o'], b['h']).buffer(0)
    if b['b'] > 0 or b.get('stn') or not Pb.intersects(corr) or Pb.intersection(corr).area < 1: out.append(b); continue
    for pp in polys(Pb.difference(corr)):
        if pp.area >= 2: out.append({**b, **pj(pp)})
for b in out:   # the faces along the cut (found afresh each run)
    if b['b'] > 0: continue
    for i in range(len(b['o'])):
        a, c = b['o'][i], b['o'][(i + 1) % len(b['o'])]
        if math.dist(a, c) > 2 and corr.boundary.distance(LineString([a, c]).interpolate(0.5, normalized=True)) < 0.2:
            passwalls.append({'a': a, 'b': c, 'h': min(b['t'], 5.6), 'n': "Bateman's Row"})
S['buildings'] = out
S['passwalls'] = passwalls

# ---- the ground, for placing things
roads = unary_union([Polygon(r['o'], r['h']).buffer(0) for r in S['roads']])
foot = unary_union([Polygon(b['o'], b['h']).buffer(0) for b in S['buildings'] if b['b'] < 2])
blocked = unary_union([roads, foot])
road_in = roads.buffer(-0.25)
def free(x, z, r=0.4): return not blocked.intersects(Point(x, z).buffer(r))
lap = []
def face(dx, dz): return round(math.atan2(dx, dz), 3)          # turns local +z toward (dx, dz) (three.js rotation.y)
def D(k, x, z, r=0.0, **kw): lap.append({'k': k, 'x': r1(x), 'z': r1(z), 'r': r, **kw})
def kerbside(x, z, off):
    p = Point(x, z); q = nearest_points(roads.boundary, p)[0]
    dx, dz = q.x - p.x, q.y - p.y
    L = math.hypot(dx, dz) or 1; dx, dz = dx / L, dz / L
    if roads.contains(Point(q.x + dx * 0.05, q.y + dz * 0.05)): dx, dz = -dx, -dz
    return q.x + dx * off, q.y + dz * off
DIMS = {'estate': (4.7, 1.9), 'saloon': (4.6, 1.85), 'hatch': (4.0, 1.8), 'van': (5.4, 2.05)}
def park(model, x, z, dx, dz):
    """a parked car along the kerb: slid sideways until its footprint sits in the road"""
    L, W = DIMS[model.split('_')[0]]
    n = math.hypot(dx, dz); dx, dz = dx / n, dz / n; nx, nz = -dz, dx
    for s in [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2, 1.6, -1.6, 2.0, -2.0]:
        cx, cz = x + nx * s, z + nz * s
        fp = Polygon([(cx + dx * a + nx * b, cz + dz * a + nz * b) for a, b in ((-L / 2, -W / 2), (L / 2, -W / 2), (L / 2, W / 2), (-L / 2, W / 2))])
        if road_in.contains(fp): D('car', cx, cz, face(dx, dz), m=model); return
    print('no room to park', model, x, z)

# Shakespeare on his bench by the New Inn Yard Santander dock (OSM: artwork "William Shakespeare"; dock ref 58)
D('shakespeare', -78.0, -15.6, face(0, 1))
S['props'] = [p for p in S['props'] if not (p.get('lap'))] + [{'k': 'tree', 'x': -77.6, 'z': -19.8, 'v': 37, 'lap': 1}]   # the tree behind him (from the tree pack)
for i in range(15): D('dock', -77.6 + i * 0.82, -9.55, face(0, 1), bike=1 if (i * 7) % 10 < 7 else 0)
D('dockterm', -79.0, -9.9, face(0, 1))
# Sheffield stands with locked bikes by the square (OSM bicycle parking)
for (x, z, n) in [(-81.0, -19.0, 3), (-81.6, -25.0, 2), (-81.2, -31.0, 2)]:
    for j in range(n): D('sheff', x, z + j * 1.0, face(1, 0), bike=1 if (j + int(x)) % 3 else 0)
# the square: Victorian lamps, planters with young trees, granite setts
D('vlamp', -79.6, -21.0); D('vlamp', -72.8, -13.6)
for x in (-69.5, -64.5): D('planter', x, -13.9, 0, tree=1)
D('gpoly', 0, 0, mat='setts', o=[[-80.2, -22.9], [-75.6, -22.5], [-75.6, -15.7], [-71.9, -12.5], [-61.8, -12.3], [-61.0, -10.7], [-80.6, -10.7]])
# Tonkotsu's red chairs and its blue planter (photo 1), the Weekday lunch A-board; Oat's tables
zf = lambda x: -18.2 - (x - 26.4) * 2.3 / 23.6
for x in (29.2, 31.9, 34.6, 37.3, 40.0): D('cafe', x, zf(x) + 1.35, face(0, 1), c='red')
D('planterbox', 27.6, zf(27.6) + 1.1, face(1, 0)); D('aboard', 44.6, zf(44.6) + 1.0, face(0, 1))
for x in (10.8, 13.2): D('cafe', x, -18.1, face(0, 1), c='black')
# commercial bins on New Inn Street (photo 23) and at the hoarded corner
for z in (-49.5, -48.0): D('eurobin', -79.25, z, face(-1, 0))
# bollards: under the Bateman's Row bridge (photo 16), across the square's open side
def bollard_run(x0, z0, x1, z1, step, off=0.45):
    L = math.hypot(x1 - x0, z1 - z0); n = max(1, int(L / step))
    for i in range(n + 1):
        x, z = x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n
        bx, bz = kerbside(x, z, off)
        if free(bx, bz, 0.1): D('bollard', bx, bz)
bollard_run(-44.0, -97.0, -29.5, -97.0, 2.2)
bollard_run(-80.4, -11.5, -61.5, -11.5, 2.4)
bollard_run(48.5, -80.0, 49.5, -66.0, 1.7)           # Shoreditch High St by the billboards (photo 10)
# street screens on the High St pavement (OSM: JCDecaux, two-sided) and a tall board on the hoarded corner (photos 10-11)
for (x, z, deg, i) in [(50.0, -50.0, 40, 1), (69.0, -32.0, 355, 2), (66.0, -54.0, 355, 3)]:
    th = math.radians(deg); D('adscreen', x, z, face(math.sin(th), -math.cos(th)), id=f'jcd-{i}')
D('billboard', 36.2, -90.6, face(1, -0.45), id='shs-corner', w=5.0, h=7.2, y=4.0)   # (up on legs inside the hoarding)
# parked cars (photos 13, 15, 16, 33): GGBot's PSX cars from traffic.js, handbrake on
park('estate_grey', -23.8, -96.6, 1, 0)      # the grey Volvo by the arch café
park('saloon_black', -53.0, -99.2, 1, 0)     # west of the bridge
park('van_silver', 19.8, -72.0, 0, -1)       # the Sprinter on Anning Street
park('saloon_black', -48.4, 13.5, 0, -1)     # King John Court
park('estate_blue', -48.4, 19.6, 0, -1)
park('saloon_blue', -48.4, 25.4, 0, -1)
park('estate_green', -84.6, -37.0, 0, -1)    # New Inn Broadway's few spaces
park('hatch_red', -84.6, -42.8, 0, -1)
S['lap'] = lap
S['home'] = [-20.8, -15.6]                   # the Protein Studios door (detail.js: protein(), 1.8 m along the face)
S['photo'] = json.load(open(os.path.join(HERE, 'photowalls.out.json')))
json.dump(S, open(P, 'w'), separators=(',', ':'))
print({'buildings': len(S['buildings']), 'passwalls': len(passwalls), 'lap': len(lap), 'photo': len(S['photo'])})
