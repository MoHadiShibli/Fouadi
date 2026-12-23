"""Stone's twelve-fold field (light mode): Hankin's lines on the 4.6.12 tessellation at a contact
angle of 70 degrees, each piece in its stone: white marble, black and grey stone in the stars'
points, ochre squares, speckled jasper hexagons, a flowerstone rosette in each star.

field_svg(W, H, ppu, origin) -> SVG string, W x H px; ppu = px per unit; origin = a star's centre in px.
"""
import math
import random

from shapely.geometry import Polygon, box

from pattern import build, simplify

SQ3 = math.sqrt(3)

STONE = {'marble': '#F4F0EC', 'joint': '#DDD5CE', 'black': '#2B2624', 'grey': '#8E9092', 'ochre': '#D5B587',
         'jasper': '#A9774F', 'flower': '#8C7564'}
_cache = {}


def network_of(span):
    if span not in _cache:
        _cache[span] = build('4612', 70, span=span)
    return _cache[span]


def span_for(view):
    """Lattice steps needed each way so the generated area covers the whole view."""
    step = (2 + 3 ** 0.5 + 1) * 3 ** 0.5 / 2
    reach = max(abs(c) for c in view.bounds)
    return int(reach / step) + 3


def jitter(hex_colour, rng, amount):
    f = 1 + rng.uniform(-amount, amount)
    r, g, b = (int(hex_colour[i:i + 2], 16) for i in (1, 3, 5))
    c = lambda v: max(0, min(255, round(v * f)))
    return f'#{c(r):02X}{c(g):02X}{c(b):02X}'


def rings(geom):
    out = []
    for p in getattr(geom, 'geoms', [geom]):
        if p.is_empty or p.geom_type != 'Polygon':
            continue
        out.append(list(p.exterior.coords))
        out += [list(r.coords) for r in p.interiors]
    return out


def path_of(geom):
    return ''.join('M' + 'L'.join(f'{x:.4f},{y:.4f}' for x, y in ring[:-1]) + 'Z' for ring in rings(geom))


def speckle_defs():
    rng = random.Random(7)
    size = 1.0
    out = []
    for name, base, dots in (('jasper', STONE['jasper'], ['#93613C', '#BC8A5C', '#86563A', '#C79A6B']),
                             ('flowerstone', STONE['flower'], ['#7A6455', '#A08A78', '#6E5A4C', '#AD9886'])):
        circles = ''.join(f'<circle cx="{rng.uniform(0, size):.3f}" cy="{rng.uniform(0, size):.3f}" '
                          f'r="{rng.uniform(0.006, 0.018):.3f}" fill="{rng.choice(dots)}"/>' for _ in range(220))
        out.append(f'<pattern id="{name}" width="{size}" height="{size}" patternUnits="userSpaceOnUse">'
                   f'<rect width="{size}" height="{size}" fill="{base}"/>{circles}</pattern>')
    return ''.join(out)


def split_star(pts, cx, cy):
    dist = [math.hypot(x - cx, y - cy) for x, y in pts]
    start = max(range(len(pts)), key=lambda i: dist[i])
    pts = pts[start:] + pts[:start]
    return pts[1::2], [[pts[1::2][i - 1], pts[0::2][i], pts[1::2][i]] for i in range(len(pts) // 2)]


def flower(cx, cy, r):
    rc, rl = r * 0.74, r * 0.30
    parts = [f'<circle cx="{cx:.4f}" cy="{cy:.4f}" r="{rc:.4f}" fill="url(#flowerstone)"/>']
    for k in range(12):
        a = 2 * math.pi * k / 12
        parts.append(f'<circle cx="{cx + rc * math.cos(a):.4f}" cy="{cy + rc * math.sin(a):.4f}" r="{rl:.4f}" '
                     f'fill="url(#flowerstone)"/>')
    parts.append(f'<circle cx="{cx:.4f}" cy="{cy:.4f}" r="{r * 0.24:.4f}" fill="{STONE["marble"]}"/>')
    parts.append(f'<circle cx="{cx:.4f}" cy="{cy:.4f}" r="{r * 0.11:.4f}" fill="{STONE["black"]}"/>')
    return ''.join(parts)


def field_svg(W, H, ppu, origin):
    ox, oy = origin
    view = box(-ox / ppu - 0.5, -oy / ppu - 0.5, (W - ox) / ppu + 0.5, (H - oy) / ppu + 0.5)
    faces, _, network, u, v = network_of(span_for(view))
    g_open = f'<g transform="translate({ox:.3f},{oy:.3f}) scale({ppu:.5f})">'
    head = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
    rng = random.Random(3)
    body = []
    d = u[0]
    big = max(f.area for f in faces)
    joint = max(0.7 / ppu, 0.015)
    flowers = []
    for f in faces:
        if not f.intersects(view):
            continue
        pts = simplify(f)
        cx, cy = f.centroid.x, f.centroid.y
        n = len(pts)
        style = f'stroke="{STONE["joint"]}" stroke-width="{joint:.4f}" stroke-linejoin="round"'
        if n == 24 and abs(f.area - big) < 1e-6:
            centre, tips = split_star(pts, cx, cy)
            row = round(cy / (d * SQ3 / 2))
            dart = STONE['black'] if row % 2 == 0 else STONE['grey']
            body.append(f'<path d="{path_of(Polygon(centre))}" fill="{STONE["marble"]}" {style}/>')
            for t in tips:
                body.append(f'<path d="{path_of(Polygon(t))}" fill="{jitter(dart, rng, 0.05)}" {style}/>')
            inner = min(math.hypot(x - cx, y - cy) for x, y in centre)
            flowers.append(flower(cx, cy, inner * 0.56))
        elif n == 12:
            body.append(f'<path d="{path_of(f)}" fill="url(#jasper)" {style}/>')
        elif n == 8:
            body.append(f'<path d="{path_of(f)}" fill="{jitter(STONE["ochre"], rng, 0.04)}" {style}/>')
        else:
            body.append(f'<path d="{path_of(f)}" fill="{jitter(STONE["marble"], rng, 0.022)}" {style}/>')
    return (head + f'<defs>{speckle_defs()}</defs><rect width="{W}" height="{H}" fill="{STONE["marble"]}"/>'
            + g_open + ''.join(body) + ''.join(flowers) + '</g></svg>')
