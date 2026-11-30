"""Turn the OpenStreetMap extract into a compact scene description (metres, x = east, z = south).

Roads are widened using the mapped kerb lines and sidewalk centrelines where they exist,
so carriageways come out the real width rather than a guess per road class.
"""
import json, math, hashlib, statistics
from shapely.geometry import Polygon, LineString, Point, MultiPolygon, box, MultiLineString
from shapely.ops import unary_union, linemerge, nearest_points
from shapely.strtree import STRtree
from shapely import set_precision

HALF = 250
CLIP = box(-HALF, -HALF, HALF, HALF)
d = json.load(open('data/osm.json'))

def r1(v): return round(v, 2)
def ring(coords): return [[r1(x), r1(y)] for x, y in coords]
def polys(g):
    if g.is_empty: return []
    if isinstance(g, Polygon): return [g]
    if isinstance(g, MultiPolygon): return list(g.geoms)
    return [p for p in getattr(g, 'geoms', []) if isinstance(p, Polygon)]
def poly_json(p):
    p = p.simplify(0.05)
    return {'o': ring(p.exterior.coords[:-1]), 'h': [ring(i.coords[:-1]) for i in p.interiors]}
def hsh(v): return int(hashlib.md5(str(v).encode()).hexdigest()[:8], 16)

ways = [e for e in d if e['t'] == 'w']
nodes = [e for e in d if e['t'] == 'n']
rels = [e for e in d if e['t'] == 'r']

# ---------------------------------------------------------------- roads
CAR = {'trunk': 11, 'trunk_link': 7, 'primary': 10, 'secondary': 9, 'tertiary': 8, 'unclassified': 7,
       'residential': 6.5, 'living_street': 5.5, 'service': 4.2}
car_ways = [w for w in ways if w['k'].get('highway') in CAR and w['k'].get('tunnel') != 'yes' and len(w['g']) > 1]
kerbs = [LineString(w['g']) for w in ways if w['k'].get('barrier') == 'kerb' and len(w['g']) > 1]
walks = [LineString(w['g']) for w in ways if w['k'].get('footway') == 'sidewalk' and len(w['g']) > 1]
k_tree, s_tree = STRtree(kerbs), STRtree(walks)

def side_hits(line, sign, tree, geoms, maxd):
    out = []
    L = line.length
    n = max(2, int(L / 4))
    for i in range(n + 1):
        t = L * i / n
        p = line.interpolate(t); q = line.interpolate(min(L, t + 0.5)) if t + 0.5 <= L else line.interpolate(max(0, t - 0.5))
        dx, dy = (q.x - p.x), (q.y - p.y)
        if t + 0.5 > L: dx, dy = -dx, -dy
        ln = math.hypot(dx, dy) or 1
        nx, ny = -dy / ln * sign, dx / ln * sign   # left normal for sign=+1
        ray = LineString([(p.x + nx * 1.2, p.y + ny * 1.2), (p.x + nx * maxd, p.y + ny * maxd)])
        best = None
        for gi in tree.query(ray):
            x = ray.intersection(geoms[gi])
            if x.is_empty: continue
            pts = [x] if x.geom_type == 'Point' else [g for g in getattr(x, 'geoms', []) if g.geom_type == 'Point']
            for pt in pts:
                dd = p.distance(pt)
                if best is None or dd < best: best = dd
        out.append(best)
    return out

road_info, road_parts = [], []
for w in car_ways:
    k = w['k']; line = LineString(w['g'])
    if 'width' in k:
        try: base = float(k['width'].split()[0])
        except: base = None
    else: base = None
    if base is None and 'lanes' in k and k['highway'] not in ('service',):
        try: base = int(k['lanes']) * 3.2 + 0.8
        except: base = None
    if base is None: base = CAR[k['highway']]
    halves = []
    for sign in (1, -1):
        kh = [h for h in side_hits(line, sign, k_tree, kerbs, 13) if h]
        n_samples = max(3, int(line.length / 4) + 1)
        if len(kh) >= max(2, n_samples * 0.3):
            v = statistics.median(kh)
        else:
            sh = [h for h in side_hits(line, sign, s_tree, walks, 14) if h]
            v = statistics.median(sh) - 1.3 if len(sh) >= max(2, n_samples * 0.3) else None
        if v is not None and not (base * 0.3 <= v <= base * 1.1 + 2): v = None
        halves.append(v if v is not None else base / 2)
    L, R = halves
    g = unary_union([line.buffer(L, single_sided=True, cap_style=2, join_style=1),
                     line.buffer(-R, single_sided=True, cap_style=2, join_style=1)])
    # round the ends so junctions knit together
    g = unary_union([g, Point(line.coords[0]).buffer(min(L, R)), Point(line.coords[-1]).buffer(min(L, R))])
    road_parts.append(g)
    road_info.append({'id': w['id'], 'line': line, 'L': L, 'R': R, 'k': k})

roads = unary_union(road_parts).buffer(0.4, join_style=1).buffer(-0.4, join_style=1)  # tidy slivers
roads = set_precision(roads.intersection(CLIP), 0.01)

# pedestrian squares / plazas get a different paving
plaza = unary_union([Polygon(w['g']).buffer(0) for w in ways
                     if (w['k'].get('highway') == 'pedestrian' or w['k'].get('area:highway') == 'pedestrian')
                     and len(w['g']) > 3 and w['g'][0] == w['g'][-1]] or [Polygon()])
traffic_islands = unary_union([Polygon(w['g']).buffer(0) for w in ways if w['k'].get('area:highway') == 'traffic_island'
                               and len(w['g']) > 3] or [Polygon()])
roads = MultiPolygon(polys(roads.difference(traffic_islands)))

# ---------------------------------------------------------------- buildings
def levels_of(k):
    for key in ('building:levels',):
        if key in k:
            try: return float(k[key])
            except: pass
    return None

raw_b = []
for w in ways:
    k = w['k']
    if ('building' in k or 'building:part' in k) and len(w['g']) > 3:
        p = Polygon(w['g']).buffer(0)
        if p.is_empty or p.area < 2: continue
        raw_b.append({'id': w['id'], 'p': p, 'k': k, 'part': 'building:part' in k})
for r in rels:
    outer = [Polygon(m['g']) for m in r['m'] if m['r'] == 'outer' and len(m['g']) > 3]
    inner = [Polygon(m['g']) for m in r['m'] if m['r'] == 'inner' and len(m['g']) > 3]
    if outer:
        p = unary_union(outer).difference(unary_union(inner) if inner else Polygon()).buffer(0)
        raw_b.append({'id': r['id'], 'p': p, 'k': r['k'], 'part': False})

parts = [b for b in raw_b if b['part']]
outlines = [b for b in raw_b if not b['part']]
for o in outlines:   # an outline whose area is mostly covered by parts is drawn by its parts
    cov = unary_union([pp['p'] for pp in parts if pp['p'].intersects(o['p'])] or [Polygon()]).intersection(o['p']).area
    o['skip'] = cov > 0.6 * o['p'].area
    if cov > 0:   # parts inherit the outline's look
        for pp in parts:
            if pp['p'].intersects(o['p']) and pp['p'].intersection(o['p']).area > 0.5 * pp['p'].area:
                for kk in ('building:material', 'building:colour', 'name', 'building'):
                    if kk in o['k'] and kk not in pp['k']: pp['k'][kk] = o['k'][kk]
                pp['parent'] = o

known = [(b['p'].centroid, levels_of(b['k'])) for b in raw_b if levels_of(b['k'])]
def guess_levels(p):
    c = p.centroid
    near = sorted(((c.distance(q), lv) for q, lv in known if lv < 9), key=lambda t: t[0])[:6]
    return round(statistics.median([lv for _, lv in near])) if near else 4

FLOOR, GROUND = 3.3, 4.2
buildings = []
for b in raw_b:
    if b.get('skip'): continue
    k, p = b['k'], b['p'].intersection(CLIP)
    if p.is_empty or p.area < 2: continue
    lv = levels_of(k)
    if lv is None and b.get('parent'): lv = levels_of(b['parent']['k'])
    if lv is None: lv = guess_levels(b['p'])
    lv = max(1, lv)
    if 'height' in k:
        try: top = float(k['height'].split()[0])
        except: top = GROUND + (lv - 1) * FLOOR
    else: top = GROUND + (lv - 1) * FLOOR
    rl = float(k.get('roof:levels', 0) or 0)
    base = 0.0
    if 'min_height' in k:
        try: base = float(k['min_height'])
        except: pass
    elif 'building:min_level' in k and k.get('building') != 'train_station':
        base = GROUND + (float(k['building:min_level']) - 1) * FLOOR
    typ = k.get('building') or k.get('building:part')
    mat, col = k.get('building:material', ''), k.get('building:colour', '')
    h = hsh(b['id'])
    if typ in ('construction',) and lv > 20: style = 'glass'
    elif mat == 'glass' or lv >= 9: style = 'glass' if h % 3 else 'modern'
    elif typ == 'parking' or mat == 'concrete': style = 'concrete'
    elif mat == 'plaster' or col in ('white',): style = 'render'
    elif col == 'light_brown': style = 'stock'
    elif col in ('brown',): style = 'redbrick'
    elif typ in ('church',): style = 'stone'
    elif typ in ('train_station',): style = 'concrete'
    elif typ in ('kiosk', 'shelter'): style = 'kiosk'
    elif lv >= 6: style = ['modern', 'glass', 'stock', 'redbrick'][h % 4]
    else: style = ['redbrick', 'stock', 'redbrick', 'darkbrick', 'stock', 'render', 'redbrick', 'darkbrick'][h % 8]
    shop = bool(k.get('amenity') or k.get('shop') or typ in ('retail', 'commercial') or (h % 5 < 3 and lv <= 6))
    for pp in polys(p):
        if pp.area < 2: continue
        buildings.append({**poly_json(pp), 'b': r1(base), 't': r1(top + (1.6 if rl else 0.0)), 's': style,
                          'shop': shop and base == 0 and style not in ('glass', 'concrete', 'kiosk'),
                          'id': b['id'], 'n': k.get('name', ''), 'roof': 'pitch' if rl and lv <= 5 and pp.area < 900 else 'flat',
                          'tint': (h >> 8) % 1000 / 1000})

# ---------------------------------------------------------------- the look of each building, from the street survey
# (Street View, Nov 2026: each street's character, plus the specific buildings checked one by one)
OVERRIDE = {
    164599244: 'whitewarehouse',   # 36-42 New Inn Yard, the office: painted white, steel factory windows
    157021554: 'stockcrittall',    # opposite on New Inn Yard: stock brick, tall black metal windows
    164470304: 'buffmodern',       # 29 New Inn Yard (Frame)
    164600034: 'charcoalgrid',     # 168 Shoreditch High St: charcoal brick grid, big square windows
    273244686: 'teagrid',          # the Tea Building
    157314600: 'tiled70s',         # Colt House, 20 Great Eastern St
    414133733: 'cream', 164600039: 'cream', 414133730: 'stocksash',  # Shoreditch High St at Holywell Lane
    157314605: 'brownstone',       # The Mission, Holywell Lane
    195669384: 'boxpark',          # Boxpark Shoreditch: stacked shipping containers
    205296758: 'tube', 205296761: 'tube', 205296762: 'tube', 205296763: 'tube',  # Village Underground's Tube carriages
    164472103: 'stocksash',        # Shoreditch Telephone Exchange
}
STREET_LOOKS = {
    'Shoreditch High Street': ['stocksash', 'cream', 'stocksash', 'redsash', 'charcoalgrid', 'stocksash', 'cream'],
    'Great Eastern Street': ['brownstone', 'banded', 'brownstone', 'stocksash', 'banded'],
    'Curtain Road': ['banded', 'redsash', 'brownstone', 'stockcrittall', 'banded'],
    'Old Street': ['stocksash', 'redsash', 'brownstone'],
    'Redchurch Street': ['redsash', 'stocksash', 'cream', 'stockcrittall', 'redsash'],
    'Bethnal Green Road': ['stocksash', 'redsash', 'cream'],
    'Commercial Street': ['brownstone', 'stocksash', 'redsash'],
}
WAREHOUSE_STREETS = {'New Inn Yard', 'Rivington Street', "Bateman's Row", 'Charlotte Road', 'Hearn Street', 'Scrutton Street', 'Holywell Lane',
                     'Plough Yard', 'Luke Street', 'Leonard Street', 'New Inn Street', 'New Inn Broadway', 'Anning Street', 'Bowl Court', 'Curtain Place',
                     'Hewett Street', 'Chance Street', 'Ebor Street', 'Whitby Street', 'Fairchild Street', 'King John Court', 'Garden Walk'}
BOUNDARY = {'Arnold Circus', 'Calvert Avenue', 'Navarre Street', 'Ligonier Street', 'Montclare Street', 'Camlet Street', 'Old Nichol Street',
            'Hocker Street', 'Rochelle Street', 'Club Row', 'Swanfield Street', 'Virginia Road', 'Palissy Street', 'Sonning Street', 'Boundary Street'}
named_lines = [(ri['k']['name'], ri['line']) for ri in road_info if ri['k'].get('name')]
nl_tree = STRtree([l for _, l in named_lines])
KEEP = {'glass', 'modern', 'concrete', 'stone', 'kiosk'}
for b in buildings:
    p = Polygon(b['o']); c = p.centroid
    if b['id'] in OVERRIDE:
        b['s'] = OVERRIDE[b['id']]; b['shop'] = b['shop'] and b['s'] not in ('boundary', 'tiled70s', 'whitewarehouse', 'stockcrittall', 'teagrid', 'charcoalgrid', 'buffmodern') or b['id'] == 164600034; continue
    if b['s'] in KEEP or b['t'] > 32: continue
    i = nl_tree.nearest(c); street, line = named_lines[i]
    if p.distance(line) > 14: street = None
    h = hsh(b['id'])
    if street in BOUNDARY and c.x > 95 and c.y < 10: b['s'] = 'boundary'
    elif street in STREET_LOOKS: b['s'] = STREET_LOOKS[street][h % len(STREET_LOOKS[street])]
    elif street in WAREHOUSE_STREETS: b['s'] = ['stockcrittall', 'brownstone', 'redsash', 'whitewarehouse', 'stocksash', 'stockcrittall'][h % 6]
    elif c.x > 95 and c.y < -40: b['s'] = 'boundary'
    else: b['s'] = ['stocksash', 'redsash', 'stockcrittall', 'brownstone', 'redbrick', 'stock'][h % 6]
    if b['s'] == 'charcoalgrid' and b['t'] < 15: b['s'] = 'stocksash'
    b['shop'] = b['shop'] and b['s'] not in ('boundary', 'tiled70s', 'whitewarehouse', 'stockcrittall')
# the Tube carriages sit on the roof of the Holywell Lane building
for b in buildings:
    if b['s'] == 'tube': b['b'] = 8.4; b['t'] = 11.2; b['shop'] = False; b['roof'] = 'flat'
    if b['s'] == 'boxpark':
        r = Polygon(b['o']).minimum_rotated_rectangle; pts = list(r.exterior.coords)[:4]
        e1 = (pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]); e2 = (pts[2][0] - pts[1][0], pts[2][1] - pts[1][1])
        L1, L2 = math.hypot(*e1), math.hypot(*e2)
        ax = e1 if L1 >= L2 else e2
        b['obb'] = [r1(r.centroid.x), r1(r.centroid.y), round(math.atan2(ax[1], ax[0]), 4), r1(max(L1, L2)), r1(min(L1, L2))]
        b['shop'] = False

foot = unary_union([Polygon(b['o'], b['h']).buffer(0) for b in buildings if b['b'] < 2])

# ---------------------------------------------------------------- green + special ground
def areas(pred):
    out = []
    for w in ways:
        if len(w['g']) > 3 and w['g'][0] == w['g'][-1] and pred(w['k']):
            p = Polygon(w['g']).buffer(0)
            if not p.is_empty: out.append(p)
    return unary_union(out or [Polygon()]).intersection(CLIP)
grass = areas(lambda k: k.get('landuse') in ('grass', 'village_green') or k.get('leisure') in ('park', 'garden', 'playground')
              or k.get('natural') in ('grassland', 'scrub') or k.get('landuse') == 'cemetery'
              or k.get('name') in ("St Leonard's Churchyard", 'Boundary Gardens'))
pitch = areas(lambda k: k.get('leisure') == 'pitch')
site = areas(lambda k: k.get('landuse') == 'construction')
grass = grass.difference(foot).difference(roads)
pitch = pitch.difference(foot).difference(roads)
site = site.difference(foot).difference(roads)

# ---------------------------------------------------------------- rail
viaducts, ground_rail = [], []
for w in ways:
    k = w['k']
    if k.get('railway') in ('rail', 'abandoned') and k.get('tunnel') != 'yes' and k.get('covered') != 'yes':
        line = LineString(w['g']).intersection(CLIP)
        if line.is_empty: continue
        for ln in (line.geoms if hasattr(line, 'geoms') else [line]):
            if ln.length < 1: continue
            item = {'l': ring(ln.coords), 'ab': k['railway'] == 'abandoned'}
            if k.get('bridge') in ('viaduct', 'yes') and k.get('layer', '0') in ('1', '2'): viaducts.append(item)
            elif k.get('layer', '0') in ('0',) and k['railway'] == 'rail' and 'name' in k and 'Great Eastern' in k['name']:
                ground_rail.append(item)

# ---------------------------------------------------------------- road markings
junction_nodes = {}
for ri in road_info:
    for c in (ri['line'].coords[0], ri['line'].coords[-1]):
        junction_nodes.setdefault((round(c[0], 1), round(c[1], 1)), 0); junction_nodes[(round(c[0], 1), round(c[1], 1))] += 1
for ri in road_info:
    for c in ri['line'].coords[1:-1]:
        kk = (round(c[0], 1), round(c[1], 1))
        if kk in junction_nodes: junction_nodes[kk] += 1
jpts = [Point(c) for c, n in junction_nodes.items() if n >= 2]
jzone = unary_union([p.buffer(9) for p in jpts] or [Polygon()])

centre = []
for ri in road_info:
    k = ri['k']
    if k['highway'] in ('service', 'living_street') or ri['L'] + ri['R'] < 6 or k.get('oneway') == 'yes': continue
    off = (ri['L'] - ri['R']) / 2
    ln = ri['line'].parallel_offset(off, 'left', join_style=2) if abs(off) > 0.2 else ri['line']
    ln = ln.difference(jzone).intersection(roads.buffer(-0.5))
    for g in (getattr(ln, 'geoms', None) or [ln]):
        if g.geom_type == 'LineString' and g.length > 3: centre.append(ring(g.coords))

# double yellow / red route lines just inside every kerb
red_route = unary_union([r for r, ri in zip(road_parts, road_info) if ri['k']['highway'] in ('trunk', 'trunk_link')] or [Polygon()])
edge_y, edge_r = [], []
inner = roads.buffer(-0.45, join_style=2)
for pg in polys(inner):
    for rg in [pg.exterior] + list(pg.interiors):
        ln = LineString(rg.coords).intersection(CLIP.buffer(-1))
        for g in (getattr(ln, 'geoms', None) or [ln]):
            if g.geom_type != 'LineString' or g.length < 2: continue
            red = g.intersection(red_route.buffer(1)); yel = g.difference(red_route.buffer(1))
            for gg, tgt in ((red, edge_r), (yel, edge_y)):
                for x in (getattr(gg, 'geoms', None) or [gg]):
                    if x.geom_type == 'LineString' and x.length > 2: tgt.append(ring(x.simplify(0.15).coords))

# zebra / signal crossings
road_lines = [ri['line'] for ri in road_info]
rl_tree = STRtree(road_lines)
crossings, signals = [], []
for n in nodes:
    k, (x, y) = n['k'], n['g']
    if abs(x) > HALF - 3 or abs(y) > HALF - 3: continue
    hw = k.get('highway')
    if hw in ('crossing', 'traffic_signals'):
        p = Point(x, y)
        idx = rl_tree.nearest(p); ri = road_info[idx]
        if ri['line'].distance(p) > 1.5: continue
        t = ri['line'].project(p); a = ri['line'].interpolate(max(0, t - 1)); b = ri['line'].interpolate(min(ri['line'].length, t + 1))
        ang = math.atan2(b.y - a.y, b.x - a.x)
        w = ri['L'] + ri['R']
        if hw == 'crossing':
            crossings.append({'x': r1(x), 'z': r1(y), 'a': round(ang, 3), 'w': r1(w), 'zebra': k.get('crossing') in ('zebra', 'uncontrolled', 'marked') or k.get('crossing_ref') == 'zebra',
                              'L': r1(ri['L']), 'R': r1(ri['R'])})
        else:
            signals.append({'x': r1(x), 'z': r1(y), 'a': round(ang, 3), 'L': r1(ri['L']), 'R': r1(ri['R'])})

# ---------------------------------------------------------------- props
blocked = unary_union([roads, foot])
def free(x, y, r=0.4):
    return abs(x) < HALF - 1 and abs(y) < HALF - 1 and not blocked.intersects(Point(x, y).buffer(r))
props = []
for n in nodes:
    k, (x, y) = n['k'], n['g']
    if abs(x) > HALF - 2 or abs(y) > HALF - 2: continue
    if k.get('natural') == 'tree': props.append({'k': 'tree', 'x': r1(x), 'z': r1(y), 'v': hsh(n['id']) % 100})
    elif k.get('highway') == 'street_lamp' and free(x, y, 0.2): props.append({'k': 'lamp', 'x': r1(x), 'z': r1(y)})
    elif k.get('amenity') == 'bench' and free(x, y, 0.3): props.append({'k': 'bench', 'x': r1(x), 'z': r1(y)})
    elif k.get('amenity') == 'bicycle_parking' and free(x, y, 0.3): props.append({'k': 'bikes', 'x': r1(x), 'z': r1(y)})
    elif k.get('amenity') == 'post_box' and free(x, y, 0.25): props.append({'k': 'postbox', 'x': r1(x), 'z': r1(y)})
    elif k.get('amenity') == 'telephone' and free(x, y, 0.5): props.append({'k': 'phonebox', 'x': r1(x), 'z': r1(y)})

# face props toward the nearest road
ROADB = roads.boundary
def face_road(x, y):
    p = Point(x, y)
    q = nearest_points(ROADB, p)[0]
    return math.atan2(q.y - y, q.x - x), p.distance(q)
for pr in props:
    if pr['k'] in ('bench', 'postbox', 'phonebox', 'bikes'):
        a, _ = face_road(pr['x'], pr['z']); pr['a'] = round(a, 3)

# extra lamp columns along the kerbs where none are mapped
lamp_pts = [Point(p['x'], p['z']) for p in props if p['k'] == 'lamp']
outer_k = roads.buffer(0.7, join_style=2)
for pg in polys(outer_k):
    for rg in [pg.exterior] + list(pg.interiors):
        ln = LineString(rg.coords)
        n = int(ln.length // 24)
        for i in range(n):
            p = ln.interpolate(i * 24 + 6)
            if not free(p.x, p.y, 0.25) or any(p.distance(q) < 12 for q in lamp_pts): continue
            if p.distance(jzone.boundary) < 1 or jzone.contains(p): continue
            a, _ = face_road(p.x, p.y)
            props.append({'k': 'lamp', 'x': r1(p.x), 'z': r1(p.y), 'a': round(a, 3)}); lamp_pts.append(p)

# traffic-light poles either side of each signal
for s in signals:
    nx, ny = -math.sin(s['a']), math.cos(s['a'])
    for side, dist in ((1, s['L'] + 0.6), (-1, s['R'] + 0.6)):
        x, y = s['x'] + nx * dist * side, s['z'] + ny * dist * side
        if free(x, y, 0.15): props.append({'k': 'signal', 'x': r1(x), 'z': r1(y), 'a': round(math.atan2(-ny * side, -nx * side), 3)})

# ---------------------------------------------------------------- street clutter and grime (the lived-in layer)
import random
rnd = random.Random(7)
MAIN = {'Shoreditch High Street', 'Great Eastern Street', 'Curtain Road', 'Redchurch Street', 'Bethnal Green Road', 'Old Street',
        'Rivington Street', 'Commercial Street', 'New Inn Yard', 'Holywell Lane', 'Calvert Avenue', 'Boundary Street', 'Charlotte Road'}
pts_used = [Point(p['x'], p['z']) for p in props]
def roomy(x, y, r=0.45, gap=2.5):
    p = Point(x, y)
    return free(x, y, r) and all(p.distance(q) > gap for q in pts_used)
def along(line, step, off0, fn):
    L = line.length; t = off0
    while t < L:
        a = line.interpolate(t); b = line.interpolate(min(L, t + 0.5)); fn(a, b); t += step
# litter bins on the main streets' pavements, bin bags and wheelie bins by buildings
for ri in road_info:
    nm = ri['k'].get('name'); hw = ri['k']['highway']
    for sign, half in ((1, ri['L']), (-1, ri['R'])):
        def place(a, b, sign=sign, half=half, nm=nm, hw=hw):
            dx, dy = b.x - a.x, b.y - a.y; L = math.hypot(dx, dy) or 1; nx, ny = -dy / L * sign, dx / L * sign
            if nm in MAIN and rnd.random() < 0.55:
                x, y = a.x + nx * (half + 0.9), a.y + ny * (half + 0.9)
                if roomy(x, y): props.append({'k': 'bin', 'x': r1(x), 'z': r1(y), 'a': round(math.atan2(-ny, -nx), 3)}); pts_used.append(Point(x, y))
            elif hw == 'service' and rnd.random() < 0.5:
                x, y = a.x + nx * (half + 0.7), a.y + ny * (half + 0.7)
                if roomy(x, y, 0.5): props.append({'k': 'wheelie', 'x': r1(x), 'z': r1(y), 'a': round(math.atan2(-ny, -nx) + rnd.uniform(-0.4, 0.4), 3), 'v': rnd.randint(0, 3)}); pts_used.append(Point(x, y))
        along(ri['line'], 38 if nm in MAIN else 26, rnd.uniform(4, 20), place)
for b in buildings:
    if b['b'] > 0 or b['s'] in ('boxpark', 'tube') or rnd.random() > 0.22: continue
    pts = b['o']; i = rnd.randrange(len(pts)); a, c = pts[i], pts[(i + 1) % len(pts)]
    L = math.dist(a, c)
    if L < 3: continue
    mx, my = (a[0] + c[0]) / 2, (a[1] + c[1]) / 2; dx, dy = (c[0] - a[0]) / L, (c[1] - a[1]) / L
    for sgn in (1, -1):
        nx, ny = dy * sgn, -dx * sgn; x, y = mx + nx * 0.55, my + ny * 0.55
        if not foot.contains(Point(mx + nx * 0.3, my + ny * 0.3)) and roomy(x, y, 0.4, 1.5):
            props.append({'k': 'bags', 'x': r1(x), 'z': r1(y), 'a': round(math.atan2(ny, nx), 3), 'v': rnd.randint(0, 9)}); pts_used.append(Point(x, y)); break

# ground decals: manholes and patches on the roads, drains along the kerbs, stains on the pavements
gdecals = []
for ri in road_info:
    def manhole(a, b):
        if not roads.contains(Point(a.x, a.y)): return
        gdecals.append({'k': rnd.choice(['manhole', 'manhole', 'cover', 'patch', 'patch', 'oil']), 'x': r1(a.x), 'z': r1(a.y), 'a': round(math.atan2(b.y - a.y, b.x - a.x), 3), 's': round(rnd.uniform(0.9, 1.4), 2)})
    along(ri['line'], rnd.uniform(18, 34), rnd.uniform(3, 15), manhole)
inner2 = roads.buffer(-0.35, join_style=2)
for pg in polys(inner2):
    for rg in [pg.exterior] + list(pg.interiors):
        ln = LineString(rg.coords)
        def drain(a, b):
            if jzone.contains(Point(a.x, a.y)): return
            gdecals.append({'k': 'drain', 'x': r1(a.x), 'z': r1(a.y), 'a': round(math.atan2(b.y - a.y, b.x - a.x), 3), 's': 1})
        along(ln, 24, rnd.uniform(5, 20), drain)
for _ in range(700):
    x, y = rnd.uniform(-HALF + 5, HALF - 5), rnd.uniform(-HALF + 5, HALF - 5)
    if free(x, y, 0.6): gdecals.append({'k': rnd.choice(['stain', 'stain', 'gum', 'oil', 'leaves']), 'x': r1(x), 'z': r1(y), 'a': round(rnd.uniform(0, 6.28), 2), 's': round(rnd.uniform(0.7, 1.6), 2)})

# walls, fences, hoardings
barriers = []
for w in ways:
    b = w['k'].get('barrier')
    if b in ('wall', 'fence', 'retaining_wall') and len(w['g']) > 1:
        ln = LineString(w['g']).intersection(CLIP)
        for g in (getattr(ln, 'geoms', None) or [ln]):
            if g.geom_type == 'LineString' and g.length > 1: barriers.append({'k': 'wall' if b != 'fence' else 'fence', 'l': ring(g.coords)})
for pg in polys(site):
    barriers.append({'k': 'hoarding', 'l': ring(pg.exterior.coords)})
for pg in polys(pitch):
    barriers.append({'k': 'fence', 'l': ring(pg.exterior.coords), 'h': 3.5})

# ---------------------------------------------------------------- street-name signs
named = {}
for ri in road_info:
    nm = ri['k'].get('name')
    if nm: named.setdefault(nm, []).append(ri)
signs = []
for nm, lst in named.items():
    placed = []
    for ri in lst:
        ln = ri['line']
        for end in (0, 1):
            c = ln.coords[0] if end == 0 else ln.coords[-1]
            kk = (round(c[0], 1), round(c[1], 1))
            if junction_nodes.get(kk, 0) < 2: continue
            t = 0 if end == 0 else ln.length
            for d_in in (7, 11, 15):
                tt = min(ln.length, d_in) if end == 0 else max(0, ln.length - d_in)
                p = ln.interpolate(tt); q = ln.interpolate(min(ln.length, tt + 1) if end == 0 else max(0, tt - 1))
                dx, dy = q.x - p.x, q.y - p.y; L = math.hypot(dx, dy) or 1; dx, dy = dx / L, dy / L
                ok = None
                for side, half in ((1, ri['L']), (-1, ri['R'])):
                    nx, ny = -dy * side, dx * side
                    x, y = p.x + nx * (half + 1.0), p.y + ny * (half + 1.0)
                    if free(x, y, 0.25) and not any(Point(x, y).distance(o) < 30 for o in placed):
                        ok = (x, y, math.atan2(dy, dx)); break
                if ok: break
            if ok:
                placed.append(Point(ok[0], ok[1]))
                signs.append({'x': r1(ok[0]), 'z': r1(ok[1]), 'a': round(ok[2], 3), 't': nm})

# ---------------------------------------------------------------- shop fascias
fascias = []
rb = roads.boundary
for b in buildings:
    if not b['n'] or b['b'] > 0 or b['s'] in ('glass',) or len(b['n']) > 28: continue
    pts = b['o']; best = None
    for i in range(len(pts)):
        a, c = pts[i], pts[(i + 1) % len(pts)]
        L = math.dist(a, c)
        if L < 3.5: continue
        mx, my = (a[0] + c[0]) / 2, (a[1] + c[1]) / 2
        dx, dy = (c[0] - a[0]) / L, (c[1] - a[1]) / L
        for sgn in (1, -1):
            nx, ny = dy * sgn, -dx * sgn
            test = Point(mx + nx * 0.5, my + ny * 0.5)
            if foot.contains(test): continue
            dist = rb.distance(Point(mx + nx, my + ny))
            if dist < 9 and (best is None or dist < best[0]):
                best = (dist, mx + nx * 0.06, my + ny * 0.06, math.atan2(ny, nx), min(L - 0.6, 1.2 + 0.45 * len(b['n'])))
    if best:
        fascias.append({'x': r1(best[1]), 'z': r1(best[2]), 'a': round(best[3], 3), 'w': r1(best[4]), 't': b['n'], 'h': hsh(b['id']) % 8})

# ---------------------------------------------------------------- write
pave = CLIP.difference(roads)
scene = {
    'half': HALF, 'origin': [51.52445, -0.07817],
    'roads': [poly_json(p) for p in polys(roads)],
    'pave': [poly_json(p) for p in polys(pave)],
    'plaza': [poly_json(p) for p in polys(plaza.intersection(CLIP).difference(roads))],
    'grass': [poly_json(p) for p in polys(grass)], 'pitch': [poly_json(p) for p in polys(pitch)], 'site': [poly_json(p) for p in polys(site)],
    'buildings': buildings, 'viaducts': viaducts, 'rail': ground_rail,
    'centre': centre, 'yellow': edge_y, 'red': edge_r, 'crossings': crossings,
    'streets': [{'n': ri['k']['name'], 'l': ring(ri['line'].intersection(CLIP).coords) if ri['line'].intersection(CLIP).geom_type=='LineString' else []} for ri in road_info if ri['k'].get('name')],
    'props': props, 'gdecals': gdecals, 'barriers': barriers, 'signs': signs, 'fascias': fascias,
}
json.dump(scene, open('data/scene.json', 'w'), separators=(',', ':'))
print({k: len(v) for k, v in scene.items() if isinstance(v, list)})
import os; print(os.path.getsize('data/scene.json') // 1024, 'KB')
print('widths sample:', [(ri['k'].get('name'), round(ri['L'] + ri['R'], 1)) for ri in road_info if ri['k'].get('name')][:25])
