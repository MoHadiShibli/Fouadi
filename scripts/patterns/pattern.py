"""Star patterns by Hankin's method (polygons in contact), as Majewski teaches:
a tessellation of regular polygons, lines leaving each edge's midpoint at a fixed
contact angle, meeting their neighbours inside each tile. Lines cross straight at
every midpoint, so they run unbroken across tiles. Faces of the line network are
the inlay pieces.

Usage: python pattern.py <tiling> <theta-degrees> <out.json> [window]
"""
import json
import math
import sys

from shapely.geometry import LineString, Polygon, box
from shapely.ops import polygonize, unary_union

SQ2 = math.sqrt(2)
SQ3 = math.sqrt(3)


def reg(n, cx, cy, a, rot):
    """Regular n-gon, edge a, CCW, first vertex at angle rot (degrees)."""
    R = a / (2 * math.sin(math.pi / n))
    return [
        (cx + R * math.cos(math.radians(rot + 360 * k / n)), cy + R * math.sin(math.radians(rot + 360 * k / n)))
        for k in range(n)
    ]


def tiling(name):
    """Returns (unit tiles, lattice vector u, lattice vector v). Edge length 1."""
    if name == '488':
        s = 1 + SQ2  # octagon width
        octagon = reg(8, 0, 0, 1, 22.5)
        square = reg(4, s / 2, s / 2, 1, 0)
        return [octagon, square], (s, 0), (0, s)
    if name == '31212':
        w = 2 + SQ3  # dodecagon width across flats
        dodecagon = reg(12, 0, 0, 1, 15)
        u, v = (w, 0), (w / 2, w * SQ3 / 2)
        c1 = ((u[0] + v[0]) / 3, (u[1] + v[1]) / 3)
        c2 = (2 * (u[0] + v[0]) / 3, 2 * (u[1] + v[1]) / 3)
        return [dodecagon, reg(3, *c1, 1, 90 + 60 * 0 - 60), reg(3, *c2, 1, 90)], u, v
    if name == '4612':
        d = 2 + SQ3 + 1  # centre distance: dodecagon, square, dodecagon
        dodecagon = reg(12, 0, 0, 1, 15)
        u, v = (d, 0), (d / 2, d * SQ3 / 2)
        tiles = [dodecagon]
        # squares on the three lattice edges leaving the origin (0, 60, 120 degrees)
        for ang in (0, 60, 120):
            cx, cy = (d / 2) * math.cos(math.radians(ang)), (d / 2) * math.sin(math.radians(ang))
            tiles.append(reg(4, cx, cy, 1, ang + 45))
        # hexagons at the two triangle centres
        c1 = ((u[0] + v[0]) / 3, (u[1] + v[1]) / 3)
        c2 = (2 * (u[0] + v[0]) / 3, 2 * (u[1] + v[1]) / 3)
        tiles.append(reg(6, *c1, 1, 0))
        tiles.append(reg(6, *c2, 1, 0))
        return tiles, u, v
    if name == '3636':
        # trihexagonal: hexagons edge 1, centres 2 apart along 0/60 degrees
        hexagon = reg(6, 0, 0, 1, 0)
        u, v = (2, 0), (1, SQ3)
        c1 = ((u[0] + v[0]) / 3, (u[1] + v[1]) / 3)
        c2 = (2 * (u[0] + v[0]) / 3, 2 * (u[1] + v[1]) / 3)
        return [hexagon, reg(3, *c1, 1, -90), reg(3, *c2, 1, 90)], u, v
    if name == '44':
        return [reg(4, 0.5, 0.5, 1, 45)], (1.0, 0.0), (0.0, 1.0)
    if name == '666':
        return [reg(6, 0, 0, 1, 30)], (SQ3, 0.0), (SQ3 / 2, 1.5)
    if name == '3464':
        # rhombitrihexagonal: a hexagon, three squares on its edges, two triangles at its vertices
        d = 1 + SQ3
        tiles = [reg(6, 0, 0, 1, 0)]
        for normal in (30, 90, 150):
            r = SQ3 / 2 + 0.5
            tiles.append(reg(4, r * math.cos(math.radians(normal)), r * math.sin(math.radians(normal)), 1, normal + 45))
        for vertex, point in ((0, 180), (60, 240)):
            r = 1 + 1 / SQ3
            tiles.append(reg(3, r * math.cos(math.radians(vertex)), r * math.sin(math.radians(vertex)), 1, point))
        return tiles, (d * math.cos(math.radians(30)), d * math.sin(math.radians(30))), (0.0, d)
    raise SystemExit(f'unknown tiling {name}')


def unit(p):
    length = math.hypot(*p)
    return (p[0] / length, p[1] / length)


def rotate(p, deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return (p[0] * c - p[1] * s, p[0] * s + p[1] * c)


def intersect(p, d, q, e):
    """Point where the ray p + t d meets the ray q + s e."""
    den = d[0] * e[1] - d[1] * e[0]
    if abs(den) < 1e-9:  # parallel rays: the line runs straight from one midpoint to the next
        return ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
    t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / den
    return (p[0] + t * d[0], p[1] + t * d[1])


def hankin(poly, theta):
    n = len(poly)
    mids = [((poly[i][0] + poly[(i + 1) % n][0]) / 2, (poly[i][1] + poly[(i + 1) % n][1]) / 2) for i in range(n)]
    segments = []
    for i in range(n):
        m1, m2, vertex = mids[i], mids[(i + 1) % n], poly[(i + 1) % n]
        r1 = rotate(unit((vertex[0] - m1[0], vertex[1] - m1[1])), theta)
        r2 = rotate(unit((vertex[0] - m2[0], vertex[1] - m2[1])), -theta)
        p = intersect(m1, r1, m2, r2)
        snap = lambda pt: (round(pt[0], 9), round(pt[1], 9))
        segments += [(snap(m1), snap(p)), (snap(p), snap(m2))]
    return segments


def ccw(poly):
    area = sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))
    return poly if area > 0 else poly[::-1]


def build(name, theta, span=4):
    tiles, u, v = tiling(name)
    lines, placed = [], []
    for i in range(-span, span + 1):
        for j in range(-span, span + 1):
            dx, dy = i * u[0] + j * v[0], i * u[1] + j * v[1]
            for t in tiles:
                poly = ccw([(x + dx, y + dy) for x, y in t])
                placed.append(poly)
                lines += [LineString(s) for s in hankin(poly, theta)]
    network = unary_union(lines)
    faces = list(polygonize(network))
    return faces, placed, network, u, v


def simplify(poly):
    pts = list(poly.exterior.coords)[:-1]
    out = []
    n = len(pts)
    for k in range(n):
        a, b, c = pts[k - 1], pts[k], pts[(k + 1) % n]
        cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
        if abs(cross) > 1e-6:
            out.append(b)
    return out


if __name__ == '__main__':
    name, theta, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
    faces, placed, network, u, v = build(name, theta)
    # keep faces whose centroid lies in the central repeat window
    w = float(sys.argv[4]) if len(sys.argv) > 4 else 2.5
    sx = max(abs(u[0]) + abs(v[0]), 1)
    sy = max(abs(u[1]) + abs(v[1]), 1)
    window = box(-w * sx / 2, -w * sy / 2, w * sx / 2, w * sy / 2)
    kept = []
    for f in faces:
        if f.area < 1e-6 or not window.intersects(f):
            continue
        pts = simplify(f)
        kept.append({'pts': [[round(x, 5), round(y, 5)] for x, y in pts], 'n': len(pts), 'area': round(f.area, 5),
                     'cx': round(f.centroid.x, 5), 'cy': round(f.centroid.y, 5)})
    json.dump({'tiling': name, 'theta': theta, 'u': u, 'v': v, 'window': list(window.bounds), 'faces': kept,
               'tiles': [[[round(x, 5), round(y, 5)] for x, y in t] for t in placed if Polygon(t).intersects(window)]},
              open(out, 'w'))
    classes = {}
    for f in kept:
        key = (f['n'], round(f['area'], 3))
        classes[key] = classes.get(key, 0) + 1
    print(name, theta, 'faces', len(kept), 'classes', sorted(classes.items()))
