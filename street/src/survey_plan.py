"""Plan a Street View survey: which building faces front which street, grouped into viewpoints.

python3 street/src/survey_plan.py RMIN RMAX  -> /tmp/survey_<RMIN>_<RMAX>.json and a printed list.
Rings are distances from New Inn Yard (0, -12). Each viewpoint is on the street's centre line, looking square at
a run of faces (left to right as you see them), with the Street View link for it.
"""
import json, math, sys
from shapely.geometry import LineString, Point, Polygon

S = json.load(open('street/scene.json'))
LAT0, LON0 = S['origin']
def ll(x, z): return round(LAT0 - z / 110574, 6), round(LON0 + x / 69280, 6)
RMIN, RMAX = float(sys.argv[1]), float(sys.argv[2])
DONE = set(json.load(open(sys.argv[3]))) if len(sys.argv) > 3 else set()
C0 = Point(0, -12)

from shapely.ops import linemerge, unary_union
_by = {}
for s_ in S['streets']:
    if len(s_['l']) > 1 and s_['n']: _by.setdefault(s_['n'], []).append(LineString(s_['l']))
streets = []
for n, ls_ in _by.items():
    u_ = unary_union(ls_); m = linemerge(u_) if u_.geom_type == "MultiLineString" else u_
    for g in (m.geoms if hasattr(m, 'geoms') else [m]):
        if g.length > 8: streets.append((n, g))
faces = []
for bi, b in enumerate(S['buildings']):
    if b['b'] >= 2 or b['id'] in DONE: continue
    r = b['o']; P = Polygon(r)
    for i in range(len(r)):
        a, c = r[i], r[(i + 1) % len(r)]
        L = math.hypot(c[0] - a[0], c[1] - a[1])
        if L < 4: continue
        nx, nz = -(c[1] - a[1]) / L, (c[0] - a[0]) / L
        mx, mz = (a[0] + c[0]) / 2, (a[1] + c[1]) / 2
        if P.contains(Point(mx + nx * 0.05, mz + nz * 0.05)): nx, nz = -nx, -nz
        d = Point(mx, mz).distance(C0)
        if not (RMIN <= d < RMAX): continue
        best = None
        for n, ls in streets:
            t = ls.project(Point(mx, mz)); p = ls.interpolate(t)
            vx, vz = p.x - mx, p.y - mz; dist = math.hypot(vx, vz)
            if dist < 0.5 or dist > 22: continue
            if (vx * nx + vz * nz) / dist < 0.55: continue          # the street must be in front of the face
            if best is None or dist < best[2]: best = (n, t, dist, p.x, p.y)
        if not best: continue
        # which side of the street (so faces on one side group together)
        n, t, dist, px, pz = best; ls = dict(streets)[n] if False else [l for nn, l in streets if nn == n and l.distance(Point(px, pz)) < 0.01][0]
        q = ls.interpolate(min(ls.length, t + 0.5)); q0 = ls.interpolate(max(0, t - 0.5))
        side = 1 if ((q.x - q0.x) * (mz - pz) - (q.y - q0.y) * (mx - px)) > 0 else -1
        faces.append(dict(bi=bi, id=b['id'], e=i, L=round(L, 1), t=b['t'], s=b['s'], n=b.get('n', ''), street=n, side=side, along=t, dist=dist,
                          mid=(round(mx, 1), round(mz, 1)), sp=(px, pz), nrm=(nx, nz), lsid=id(ls)))
# viewpoints: walk each street line in 30 m steps, looking ahead-left and ahead-right at 50 degrees off the street
by = {}
for f in faces: by.setdefault(f['lsid'], []).append(f)
lines = {id(l): (n, l) for n, l in streets}
out = []; gi = 0
for lsid, fs in by.items():
    n, ls = lines[lsid]
    a0 = max(0, min(f['along'] for f in fs) - 8); a1 = max(f['along'] for f in fs)
    t = a0
    while True:
        p = ls.interpolate(t); q = ls.interpolate(min(ls.length, t + 2)); 
        if q.distance(p) < 0.5: q, p = p, ls.interpolate(max(0, t - 2))
        sb = math.degrees(math.atan2(q.x - p.x, -(q.y - p.y)))           # the street's bearing here
        P0 = ls.interpolate(t)
        for side, off in ((-1, -50), (1, 50)):
            vis = [f for f in fs if f['side'] == side and t + 2 <= f['along'] + f['L'] / 2 and f['along'] - f['L'] / 2 <= t + 34]
            if not vis: continue
            vis.sort(key=lambda f: f['along'])
            lat, lon = ll(P0.x, P0.y); hd = round((sb + off) % 360)
            out.append(dict(g=gi, street=n, lat=lat, lon=lon, heading=hd, side=side, at=round(t),
                            url=f"https://www.google.com/maps/@?api=1&map_action=pano&viewpoint={lat},{lon}&heading={hd}&pitch=8&fov=90",
                            faces=[dict(bi=f['bi'], id=f['id'], e=f['e'], L=f['L'], t=f['t'], s=f['s'], n=f['n'], d=round(f['along'] - t)) for f in vis]))
            gi += 1
        if t >= a1: break
        t = min(a1, t + 30)
# keep only views that add faces nobody else shows (prefer ones that show several, from a few metres off)
out.sort(key=lambda o: -sum(1 for f in o['faces'] if 3 <= f['d'] <= 26))
seen = set(); keep = []
for o in out:
    new = [f for f in o['faces'] if (f['id'], f['e']) not in seen and -4 <= f['d'] <= 30]
    if not new: continue
    keep.append(o); seen |= {(f['id'], f['e']) for f in new}
out = sorted(keep, key=lambda o: (o['street'], o['at'], o['side']))
for i, o in enumerate(out): o['g'] = i
json.dump(out, open(f'/tmp/survey_{int(RMIN)}_{int(RMAX)}.json', 'w'), indent=0)
nf = len({(f['id'], f['e']) for o in out for f in o['faces']})
print(len(out), 'views,', nf, 'faces,', len({f['id'] for o in out for f in o['faces']}), 'buildings')
for o in out: print(o['g'], o['street'], '@', o['at'], 'hd', o['heading'], 'L' if o['side'] < 0 else 'R', ' | '.join(f"{f['bi']}:{f['e']} {f['L']}m@{f['d']} t{f['t']}{(' ' + f['n']) if f['n'] else ''}" for f in o['faces']))
