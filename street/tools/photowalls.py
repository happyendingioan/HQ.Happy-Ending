"""Rectify the street photos (the user's own, Dec 2026 lap of New Inn Yard) onto building walls.

Each wall: a building (OSM id) + a point near the facade -> the straight run of edges there,
oriented left->right as seen from the street. Layers paint perspective-corrected photo regions
onto a canvas in wall metres; gaps are filled by repeating a storey upwards, then by tiling sideways.
Writes <out>/<name>.jpg (+ _e.jpg: the ground floor only, for shop light at night) and the walls' list (json).
  python3 street/tools/photowalls.py street/scene.json street/photo street/tools/photowalls.out.json
The photos themselves aren't in the repo (only what's cut from them, in street/photo/); SRC is where they were.
"""
import json, math, sys, glob, os
import numpy as np
from PIL import Image, ImageOps
from shapely.geometry import Polygon, Point

PPM = 32   # texture pixels per metre
SRC = '/home/claude/niy/photos/New inn yard/IMG_20261210_%s*.jpg'
SCENE = sys.argv[1] if len(sys.argv) > 1 else 'street/scene.json'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'street/photo'
JOUT = sys.argv[3] if len(sys.argv) > 3 else 'street/tools/photowalls.out.json'
HERE = os.path.dirname(os.path.abspath(__file__))
os.makedirs(OUT, exist_ok=True)
S = json.load(open(SCENE))
B = {}
for b in S['buildings']: B.setdefault(b['id'], []).append(b)

_photos = {}
def photo(tag):
    if tag not in _photos:
        im = ImageOps.exif_transpose(Image.open(glob.glob(SRC % tag)[0])).convert('RGB')
        _photos[tag] = im
    return _photos[tag]

def wall_of(bid, probe):
    """the run of near-collinear edges of building bid nearest to probe, returned left->right seen from outside"""
    best = None
    for b in B[bid]:
        o = b['o']; P = Polygon(o)
        for k in range(len(o)):
            a, c = o[k], o[(k + 1) % len(o)]
            d = Point(probe).distance(Polygon([a, c, c, a]).buffer(0) if False else __import__('shapely.geometry', fromlist=['LineString']).LineString([a, c]))
            if best is None or d < best[0]: best = (d, b, k)
    _, b, k = best; o = b['o']; n = len(o)
    ang = lambda i: math.atan2(o[(i + 1) % n][1] - o[i][1], o[(i + 1) % n][0] - o[i][0])
    same = lambda i: abs((ang(i) - ang(k) + math.pi) % (2 * math.pi) - math.pi) < math.radians(12)
    i0 = k
    while same((i0 - 1) % n) and (i0 - 1) % n != k: i0 = (i0 - 1) % n
    i1 = k
    while same((i1 + 1) % n) and (i1 + 1) % n != i0: i1 = (i1 + 1) % n
    a, c = o[i0], o[(i1 + 1) % n]
    L = math.dist(a, c); dx, dz = (c[0] - a[0]) / L, (c[1] - a[1]) / L
    nx, nz = -dz, dx; mx, mz = (a[0] + c[0]) / 2, (a[1] + c[1]) / 2
    if Polygon(o).contains(Point(mx + nx * 0.3, mz + nz * 0.3)): nx, nz = -nx, -nz
    rx, rz = nz, -nx                      # viewer facing the wall: their right-hand direction
    if (c[0] - a[0]) * rx + (c[1] - a[1]) * rz < 0: a, c = c, a
    edges = []; i = i0
    while True:
        edges.append(i)
        if i == i1: break
        i = (i + 1) % n
    return a, c, (nx, nz), b, edges

def homography(src, dst):
    A = []
    for (x, y), (u, v) in zip(src, dst):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); A.append([0, 0, 0, x, y, 1, -v * x, -v * y])
    return np.linalg.solve(np.array(A, float), np.array([c for p in dst for c in p], float))

def compose(w, L, H):
    Wp, Hp = int(round(L * PPM)), int(round(H * PPM))
    can = np.zeros((Hp, Wp, 4), np.uint8)
    for ly in w['layers']:
        im = photo(ly['p']); iw, ih = im.size
        q = [(x / 100 * iw, y / 100 * ih) for x, y in ly['q']]          # TL TR BR BL in photo pixels
        u0, u1 = ly['u']; v0, v1 = ly['v']
        x0, x1 = int(round(u0 * PPM)), int(round(u1 * PPM)); y0, y1 = Hp - int(round(v1 * PPM)), Hp - int(round(v0 * PPM))
        x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(Wp, x1), min(Hp, y1)
        rw, rh = x1 - x0, y1 - y0
        if rw < 2 or rh < 2: continue
        # map output rectangle corners -> photo quad (PIL wants output->input coefficients)
        X0, X1 = (u0 * PPM - x0), (u1 * PPM - x0); Y0, Y1 = (Hp - v1 * PPM - y0), (Hp - v0 * PPM - y0)
        co = homography([(X0, Y0), (X1, Y0), (X1, Y1), (X0, Y1)], q)
        warped = im.transform((rw, rh), Image.PERSPECTIVE, tuple(co), Image.BICUBIC)
        msk = Image.new('L', im.size, 255).transform((rw, rh), Image.PERSPECTIVE, tuple(co), Image.NEAREST)
        a = np.array(warped); m = np.array(msk)
        reg = can[y0:y1, x0:x1]
        put = m > 128
        if ly.get('clip'):
            cx = np.arange(x0, x1) / PPM
            put &= ((cx >= ly['clip'][0]) & (cx <= ly['clip'][1]))[None, :]
        if ly.get('under'): put &= reg[..., 3] == 0
        reg[put, :3] = a[put]; reg[put, 3] = 255
    # paint-outs: rectangles (metres) filled from the wall just left of them
    for (u0, u1, v0, v1) in w.get('cover', []):
        x0, x1 = int(u0 * PPM), int(u1 * PPM); y0, y1 = Hp - int(v1 * PPM), Hp - int(v0 * PPM)
        can[y0:y1, x0:x1, 3] = 0
    # vertical: repeat one storey (the band) upward wherever the photos ran out
    gf, P = w.get('gf', 4.6), w.get('P', 3.3)
    b0, b1 = w.get('band', [gf, gf + P])
    r0, r1 = Hp - int(round(b1 * PPM)), Hp - int(round(b0 * PPM))   # band rows (top, bottom)
    bh = r1 - r0
    skip = np.zeros(Wp, bool)
    for (u0, u1) in w.get('skip', []): skip[int(u0 * PPM):int(u1 * PPM)] = True
    for r in range(r0 - 1, -1, -1):
        src = r1 - 1 - ((r0 - 1 - r) % bh)
        row, srow = can[r], can[src]
        e = (row[:, 3] == 0) & (srow[:, 3] > 0) & ~skip
        row[e] = srow[e]
    # sideways: tile the longest painted run of each row
    for r in range(Hp):
        al = can[r, :, 3] > 0
        if al.all() or not al.any(): continue
        runs, s = [], None
        for x in range(Wp + 1):
            v = x < Wp and al[x]
            if v and s is None: s = x
            if not v and s is not None: runs.append((s, x)); s = None
        a, b = max(runs, key=lambda t: t[1] - t[0]); n = b - a
        for x in np.where(~al)[0]: can[r, x] = can[r, a + (x - a) % n]
    # whatever is left: the wall's mean colour
    al = can[..., 3] > 0
    if not al.all():
        mean = can[al][:, :3].mean(0) if al.any() else np.array([110, 100, 90])
        can[~al, :3] = mean; can[~al, 3] = 255
    # gentle top-down darkening like the procedural walls, and a little dirt at the foot
    img = can[..., :3].astype(np.float32)
    return img

def emissive(img, gf):
    Hp = img.shape[0]; e = np.zeros_like(img)
    g0 = Hp - int(round(gf * PPM))
    band = img[g0:]
    lum = band.mean(2, keepdims=True)
    e[g0:] = np.clip((band - 25) * 1.4, 0, 255) * (lum > 40)
    return e

# ---------------------------------------------------------------- the walls (photo # = order in the lap)
WALLS = json.load(open(os.path.join(HERE, 'photowalls.json')))
out = []
for w in WALLS:
    a, c, n, b, edges = wall_of(w['b'], w['probe'])
    L = math.dist(a, c)
    if 'span' in w:   # only part of the wall
        s0, s1 = w['span']; dx, dz = (c[0] - a[0]) / L, (c[1] - a[1]) / L
        a, c = [a[0] + dx * s0, a[1] + dz * s0], [a[0] + dx * s1, a[1] + dz * s1]; L = s1 - s0
    H = w.get('h', b['t'] + 0.9)
    img = compose(w, L, H)
    Image.fromarray(img.clip(0, 255).astype(np.uint8)).save(f"{OUT}/{w['name']}.jpg", quality=84)
    if os.environ.get('DEBUG'):
        from PIL import ImageDraw
        d = Image.fromarray(img.clip(0, 255).astype(np.uint8)); g = ImageDraw.Draw(d); Hp = d.height
        for m in range(int(L) + 1): g.line([(m * PPM, 0), (m * PPM, Hp)], fill=(255, 255, 0) if m % 5 == 0 else (0, 200, 255)); g.text((m * PPM + 2, 2), str(m), fill=(255, 255, 0))
        for m in range(int(H) + 1): g.line([(0, Hp - m * PPM), (d.width, Hp - m * PPM)], fill=(255, 255, 0) if m % 5 == 0 else (0, 200, 255)); g.text((2, Hp - m * PPM - 10), str(m), fill=(255, 255, 0))
        d.save(f"/tmp/pwdbg_{w['name']}.jpg", quality=80)
    if w.get('shop', True):
        Image.fromarray(emissive(img, w.get('gf', 4.6)).clip(0, 255).astype(np.uint8)).save(f"{OUT}/{w['name']}_e.jpg", quality=70)
    out.append({'n': w['name'], 'a': [round(a[0], 2), round(a[1], 2)], 'b': [round(c[0], 2), round(c[1], 2)], 'h': round(H, 2),
                'nx': round(n[0], 3), 'nz': round(n[1], 3), 'e': w.get('shop', True),
                'id': w['b'], 'edges': [] if 'span' in w else edges, 'full': not w.get('partial')})
    print(w['name'], f"L={L:.1f} H={H:.1f}", a, c)
json.dump(out, open(JOUT, 'w'), indent=0)
