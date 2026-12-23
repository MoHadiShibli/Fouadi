"""A Damascene cabinet door, learnt as rules and rebuilt exactly (not traced):

- Tessellation: regular decagons on a rhombic lattice (vectors at 54 and 126 degrees, so each decagon
  touches four others edge to edge), the gaps being bowties (concave hexagons), one per cell.
- In each decagon, a ten-fold rosette (Lee's): a {10/3} star with its tips at rho = r / phi^2 on the
  midpoint axes; the star's lines run on through the tips, forming the petals' lower edges and then
  their sides (parallel to the radius); the petal tops lie on the decagon through the edge midpoints.
- In each bowtie, Hankin's lines at the contact angle of 18 degrees (180 / 10), which carry the
  midpoint decagon's lines on through every midpoint.
- Pearl: the star (kites), the petals, the bowtie hexagons. Everything else polished wood.

Units: the decagon's apothem is 1.
door_svg(W, H, ppu, origin, ...) -> SVG W x H px; ppu = px per unit; origin = a rosette centre in px.
"""
import math
import random

from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union

PHI = (1 + 5 ** 0.5) / 2
RHO = 1 / PHI ** 2
R_DEC = 1 / math.cos(math.pi / 10)
A = (2 * math.cos(math.radians(54)), 2 * math.sin(math.radians(54)))
B = (2 * math.cos(math.radians(126)), 2 * math.sin(math.radians(126)))
H_BOW = A[1]  # the bowtie's centre sits this far above its decagon (= phi)

# Mother-of-pearl as on the door: silvery grey nacre, faint iridescence (sampled, then lifted for screens)
PEARLS = [('#9DA19C', '#CDD1CC', '#AEB4B0', '#D8D4D1', '#A1A5A1'),
          ('#A5A7A1', '#D3D5D0', '#B9B5B3', '#C9D0CC', '#9A9E9A'),
          ('#989D9A', '#CACFCE', '#B3BBBF', '#D4D2CD', '#A6A7A1')]
# Polished dark wood: a broad sheen from the upper left
WOODS = [('#1A110D', '#33231A', '#211510'), ('#19100C', '#302118', '#20140F'), ('#1B120E', '#36251C', '#22160F')]
BAND = '#DDD2BF'
EDGE = '#1F140E'


def pol(r, deg):
    return (r * math.cos(math.radians(deg)), r * math.sin(math.radians(deg)))


def snap(p):
    return (round(p[0], 9), round(p[1], 9))


def intersect(p1, p2, q1, q2):
    d1 = (p2[0] - p1[0], p2[1] - p1[1])
    d2 = (q2[0] - q1[0], q2[1] - q1[1])
    den = d1[0] * d2[1] - d1[1] * d2[0]
    t = ((q1[0] - p1[0]) * d2[1] - (q1[1] - p1[1]) * d2[0]) / den
    return (p1[0] + t * d1[0], p1[1] + t * d1[1])


def rosette_parts():
    """Segments of one rosette (centre at the origin), and its star's tips and inner vertices.

    Each petal is outlined on its own: its lower edges and sides are the star's lines run on past
    the tips, its top edges run from the edge midpoint to its corners. The midpoint decagon is not
    drawn across the gaps between petals, so those gaps open into dark stars (as on the door).
    """
    M = [pol(1.0, 90 + 36 * k) for k in range(10)]
    T = [pol(RHO, 90 + 36 * k) for k in range(10)]
    inner = [intersect(T[k], T[(k + 3) % 10], T[(k + 1) % 10], T[(k - 2) % 10]) for k in range(10)]
    segs = []
    eps = 1e-6  # every line overshoots its meeting point a hair, so the two are joined
    midpoint_decagon = Polygon(M).buffer(eps, join_style=2)

    def overshoot(p, q):
        d = math.hypot(q[0] - p[0], q[1] - p[1])
        return (q[0] + (q[0] - p[0]) / d * eps, q[1] + (q[1] - p[1]) / d * eps)

    for k in range(10):
        segs.append((T[k], inner[k]))
        segs.append((inner[k], T[(k + 1) % 10]))
        for other in (T[(k + 3) % 10], T[(k - 3) % 10]):
            d = (T[k][0] - other[0], T[k][1] - other[1])
            far = (T[k][0] + 6 * d[0], T[k][1] + 6 * d[1])
            clipped = LineString([T[k], far]).intersection(midpoint_decagon)
            if not clipped.is_empty:
                segs.append(tuple(clipped.coords)[:2])
        # the petal's top edges: from the midpoint to where its sides meet the midpoint decagon
        for side, nxt in ((1, 1), (-1, -1)):
            corner = intersect(T[(k + nxt) % 10], T[(k + 4 * nxt) % 10], M[k], M[(k + nxt) % 10])
            segs.append((M[k], overshoot(M[k], corner)))
    return segs, T, inner


def bowtie_parts():
    """Hankin's lines (contact angle 18 degrees) in the bowtie, centred at the origin."""
    xs = A[0] + math.cos(math.radians(198))  # the slanted edges' midpoints
    ys = A[1] - H_BOW + math.sin(math.radians(198))  # = -0.309
    yb = 1 - H_BOW  # the flat edges' midpoints (= -0.618)
    yc = yb + xs * math.tan(math.radians(18))
    segs = []
    for s in (1, -1):  # top and bottom halves, by the mirror
        for side in (1, -1):
            segs.append(((0, s * yb), (side * xs, s * yc)))
            segs.append(((side * xs, s * ys), (side * xs, s * yc)))
    segs.append(((xs, ys), (-xs, -ys)))
    segs.append(((-xs, ys), (xs, -ys)))
    return segs


ROSETTE, TIPS, INNER = rosette_parts()
BOWTIE = bowtie_parts()


def centres(view, margin=3.0):
    """Lattice points (rosette centres) whose cell can touch the view."""
    x0, y0, x1, y1 = view.bounds
    det = A[0] * B[1] - A[1] * B[0]
    out = []
    corners = [(x0, y0), (x0, y1), (x1, y0), (x1, y1)]
    ij = [((B[1] * x - B[0] * y) / det, (-A[1] * x + A[0] * y) / det) for x, y in corners]
    i0, i1 = math.floor(min(p[0] for p in ij)) - 2, math.ceil(max(p[0] for p in ij)) + 2
    j0, j1 = math.floor(min(p[1] for p in ij)) - 2, math.ceil(max(p[1] for p in ij)) + 2
    grown = view.buffer(margin)
    for i in range(i0, i1 + 1):
        for j in range(j0, j1 + 1):
            c = (i * A[0] + j * B[0], i * A[1] + j * B[1])
            if grown.contains(Point(c)):
                out.append(c)
    return out


def nearest(c, cs):
    return min(cs, key=lambda p: (p[0] - c.x) ** 2 + (p[1] - c.y) ** 2)


def kind_of(f, cs):
    """Pearl only where the door has it: the star, the petals (on the midpoint axes) and the bowtie
    hexagons (straight above or below a bowtie's centre). Everything else is wood."""
    c = f.centroid
    rx, ry = nearest(c, cs)
    dx, dy = c.x - rx, c.y - ry
    d = math.hypot(dx, dy)
    if d < RHO * 0.8:
        return 'star'
    ang = math.degrees(math.atan2(dy, dx))
    off_axis = abs(((ang - 90) + 18) % 36 - 18)  # degrees from the nearest midpoint axis
    if 0.5 < d < 0.85 and off_axis < 4:
        return 'pearl'
    bx, by = nearest(type(c)(c.x, c.y - H_BOW), cs)  # bowtie centres sit H_BOW above rosette centres
    bdx, bdy = c.x - bx, c.y - (by + H_BOW)
    if abs(bdx) < 0.03 and 0.15 < abs(bdy) < 0.45:
        return 'pearl'
    return 'wood'


def field(view):
    """Faces of the pattern over `view` (in units), with each face's kind; and the line network."""
    cs = centres(view)
    lines = []
    for cx, cy in cs:
        for p, q in ROSETTE:
            lines.append(LineString([snap((cx + p[0], cy + p[1])), snap((cx + q[0], cy + q[1]))]))
        bx, by = cx, cy + H_BOW
        for p, q in BOWTIE:
            lines.append(LineString([snap((bx + p[0], by + p[1])), snap((bx + q[0], by + q[1]))]))
    network = unary_union(lines)
    faces = []
    grown = view.buffer(1.5)
    for f in polygonize(network):
        if f.area < 1e-6 or not grown.intersects(f):
            continue
        faces.append((f, kind_of(f, cs), nearest(f.centroid, cs)))
    return faces, network, cs


def path(g, k, ox, oy):
    out = []
    for poly in getattr(g, 'geoms', [g]):
        if poly.geom_type != 'Polygon' or poly.is_empty:
            continue
        for ring in [poly.exterior] + list(poly.interiors):
            pts = list(ring.coords)[:-1]
            out.append('M' + 'L'.join(f'{ox + x * k:.2f},{oy - y * k:.2f}' for x, y in pts) + 'Z')
    return ''.join(out)


def defs(ppu):
    d = []
    for i, stops in enumerate(PEARLS):
        for j, ang in enumerate((20, 65, 110, 155, 200, 245)):
            dx, dy = math.cos(math.radians(ang)), math.sin(math.radians(ang))
            d.append(f'<linearGradient id="pearl{i}{j}" x1="{0.5 - dx / 2:.3f}" y1="{0.5 - dy / 2:.3f}" '
                     f'x2="{0.5 + dx / 2:.3f}" y2="{0.5 + dy / 2:.3f}">'
                     + ''.join(f'<stop offset="{n / 4:.3f}" stop-color="{c}"/>' for n, c in enumerate(stops))
                     + '</linearGradient>')
    for i, (lo, hi, end) in enumerate(WOODS):
        for j, ang in enumerate((135, 135, 135)):
            dx, dy = math.cos(math.radians(ang)), math.sin(math.radians(ang))
            d.append(f'<linearGradient id="wood{i}{j}" x1="{0.5 + dx / 2:.3f}" y1="{0.5 - dy / 2:.3f}" '
                     f'x2="{0.5 - dx / 2:.3f}" y2="{0.5 + dy / 2:.3f}">'
                     f'<stop offset="0" stop-color="{hi}"/><stop offset="0.55" stop-color="{end}"/>'
                     f'<stop offset="1" stop-color="{lo}"/></linearGradient>')
    # nacre: soft, broad sheen bands (no thin lines), wavy as shell grows
    rng = random.Random(29)
    size = max(30.0, ppu * 0.55)
    for n in range(6):
        bands = []
        for _ in range(3):
            y = rng.uniform(0, size)
            amp = rng.uniform(0.05, 0.14) * size
            per = rng.uniform(0.6, 1.2) * size
            ph = rng.uniform(0, 6.3)
            pts = ' '.join(f'{x:.1f},{y + amp * math.sin(x / per * 6.283 + ph):.1f}'
                           for x in [i * size / 12 for i in range(-1, 14)])
            light = rng.random() < 0.65
            bands.append(f'<polyline points="{pts}" fill="none" stroke="{"#FFFFFF" if light else "#7F8582"}" '
                         f'stroke-opacity="{rng.uniform(0.06, 0.12) if light else rng.uniform(0.04, 0.07):.2f}" '
                         f'stroke-width="{rng.uniform(0.05, 0.12) * size:.2f}" stroke-linecap="round"/>')
        d.append(f'<pattern id="nacre{n}" width="{size:.1f}" height="{size:.1f}" patternUnits="userSpaceOnUse" '
                 f'patternTransform="rotate({rng.uniform(0, 180):.0f})">{"".join(bands)}</pattern>')
    return '<defs>' + ''.join(d) + '</defs>'


def door_svg(W, H, ppu, origin, band_px=None, background=None):
    """Bands are the ground showing between the pieces, so every joint is mitred cleanly and no
    band ever crosses a piece; each piece is outlined in a thin dark line, as inlay is."""
    ox, oy = origin
    view = box(-ox / ppu, -(H - oy) / ppu, (W - ox) / ppu, oy / ppu)
    faces, network, cs = field(view)
    rng = random.Random(17)
    band = (band_px or max(1.6, ppu * 0.018)) / ppu  # the bone line, thin as on the door
    edge = max(0.8, ppu * 0.0055)
    margin = 0.011  # one wooden margin round every pearl piece, the star included
    gap = margin
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">', defs(ppu),
           f'<rect width="{W}" height="{H}" fill="{background or BAND}"/>']
    stroke = f'stroke="{EDGE}" stroke-width="{edge:.2f}" stroke-linejoin="miter"'
    for f, kind, (cx, cy) in faces:
        inset = f.buffer(-band / 2, join_style=2)
        if inset.is_empty:
            continue
        if kind == 'star':
            # wood first, then the pearl star set inside it with a thin wooden margin, as on the door
            out.append(f'<path d="{path(inset, ppu, ox, oy)}" fill="url(#wood{rng.randrange(3)}0)" {stroke}/>')
            inset = inset.buffer(-gap, join_style=2)
            if inset.is_empty:
                continue
            # ten pearl kites, each lit along its axis so it reads as folded shell (unchanged; the same
            # random draws in the same order, so every other piece keeps its look)
            for k in range(10):
                a, tip, b = INNER[(k - 1) % 10], TIPS[k], INNER[k]
                kite = Polygon([(cx, cy), (cx + a[0], cy + a[1]), (cx + tip[0], cy + tip[1]),
                                (cx + b[0], cy + b[1])]).intersection(inset)
                if kite.is_empty:
                    continue
                g = f'url(#pearl{rng.randrange(3)}{(k % 2) * 3 + rng.randrange(3)})'
                d = path(kite, ppu, ox, oy)
                out.append(f'<path d="{d}" fill="{g}"/>')
                out.append(f'<path d="{d}" fill="url(#nacre{rng.randrange(6)})"/>')
            # The joints between the kites: faint shadows, with the wood just peeking through them
            # (not drawn lines, and not covered over either)
            star_d = path(inset, ppu, ox, oy)
            hair = min(0.9, max(0.35, ppu * 0.0012))
            for k in range(10):
                joint = LineString([(cx, cy), (cx + INNER[k][0], cy + INNER[k][1])]).intersection(inset)
                for seg in getattr(joint, 'geoms', [joint]):
                    if seg.geom_type == 'LineString':
                        (x1, y1), (x2, y2) = seg.coords[0], seg.coords[-1]
                        out.append(f'<line x1="{ox + x1 * ppu:.2f}" y1="{oy - y1 * ppu:.2f}" '
                                   f'x2="{ox + x2 * ppu:.2f}" y2="{oy - y2 * ppu:.2f}" stroke="#55514C" '
                                   f'stroke-opacity="0.3" stroke-width="{hair:.2f}"/>')
            out.append(f'<path d="{star_d}" fill="none" stroke="{EDGE}" stroke-opacity="0.55" '
                       f'stroke-width="{edge * 0.5:.2f}"/>')  # the star's outline, as before
            continue
        d = path(inset, ppu, ox, oy)
        if kind == 'pearl':
            # pearl sits in the wood with a thin wooden margin, so the bone line runs through wood
            out.append(f'<path d="{d}" fill="url(#wood{rng.randrange(3)}0)" {stroke}/>')
            shell = inset.buffer(-margin, join_style=2)
            if not shell.is_empty:
                d2 = path(shell, ppu, ox, oy)
                out.append(f'<path d="{d2}" fill="url(#pearl{rng.randrange(3)}{rng.randrange(6)})" '
                           f'stroke="{EDGE}" stroke-width="{edge * 0.6:.2f}"/>')
                out.append(f'<path d="{d2}" fill="url(#nacre{rng.randrange(6)})"/>')
        else:
            out.append(f'<path d="{d}" fill="url(#wood{rng.randrange(3)}{rng.randrange(3)})" {stroke}/>')
    out.append('</svg>')
    return ''.join(out)
