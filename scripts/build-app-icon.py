"""Builds Fouadi's icon from the heart itself: the app's heart (assets/heart/geometry.json) in
mother-of-pearl, cut into 37 pieces along the lines of a Juz 'Amma heart chart (docs/content.md),
on walnut with the Wood look's door pattern (scripts/patterns/door.py) in faint brass lines, a little
stronger at the top.

Writes to assets/brand/:
  adaptive-background.png  walnut and the pattern (Android's adaptive icon, back layer)
  adaptive-foreground.png  the pearl heart (front layer)
  adaptive-monochrome.png  the heart in one colour, its seams cut out (themed icons)
  icon.png                 both together (iOS, and anywhere a single image is wanted)
  splash-mark.png          the heart alone, for the dark splash
  splash-mark-light.png    the heart with a thin walnut outline, for the light splash
  notification-icon.png    the heart's silhouette in white, as Android tints it

The 37 pieces are assets/brand/icon-cells.png: which piece each point of the heart belongs to (at
the label image's 2 px per heart unit). --trace REFERENCE remakes it from the reference picture,
which is not kept in the repository: its own outline is fitted onto ours, its cells are the white
regions between its black lines (its flowers, which cover its outline in places, count as lines,
and our outline stands in where its own is hidden), and each point of our heart takes the cell it
falls in.

Usage: python scripts/build-app-icon.py [--trace REFERENCE.png]   (npm run icons)
Needs numpy, scipy, pillow, shapely, and node (renders with @resvg/resvg-js).
"""
import json
import math
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))
sys.path.insert(0, os.path.join(HERE, 'patterns'))
import door  # noqa: E402

OUT = os.path.join(ROOT, 'assets', 'brand')
CELLS_PATH = os.path.join(OUT, 'icon-cells.png')
PX = 2.0  # label image pixels per heart unit
PAD = 20  # heart units round the heart's box in the label image
SIZE = 1024  # the adaptive icon's 108 dp
SS = 3  # supersampling
N = SIZE * SS
SAFE = 33 / 108 * SIZE  # the 66 dp circle every launcher shows
HEART_SHARE = 0.82  # the heart's reach against the safe circle
SEAM = 9  # half a seam between pieces, label pixels
WALNUT = ('#3B2518', '#1E130D')
BRASS = '#D9B168'
PATTERN = {'apothem': 0.30, 'rosette': (0.82, 0.18), 'strength': 0.32, 'fall': 0.55}

# The app's pearl (src/features/heart/materials.ts, PEARL.nacre and NACRE), ported.
NACRE_SETS = [
    ['#FBF6EE', '#DDE7E1', '#F1E5D6', '#CFD8D6', '#F6EEF3'],
    ['#FCF8F1', '#E6E2EE', '#F5E7DB', '#DCE4EA', '#EFF3EC'],
    ['#F7F1E8', '#E2EDE7', '#EDE1E8', '#F4EADC', '#D8E2E4'],
]
GRAIN_DEGREES = [20, 65, 110, 155, 200, 245]


def rgb(hex_):
    return np.array([int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


def disk(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return x * x + y * y <= r * r


def render(svg):
    """An SVG drawn by resvg (scripts/patterns/topng.cjs), as an image."""
    with tempfile.TemporaryDirectory() as tmp:
        src, out = os.path.join(tmp, 'in.svg'), os.path.join(tmp, 'out.png')
        with open(src, 'w', encoding='utf-8') as f:
            f.write(svg)
        subprocess.run(['node', os.path.join(HERE, 'patterns', 'topng.cjs'), src, out],
                       check=True, cwd=ROOT)
        return Image.open(out).convert('RGBA')


# ---- the heart ----

GEO = json.load(open(os.path.join(ROOT, 'assets', 'heart', 'geometry.json'), encoding='utf8'))
VB = GEO['viewBox']
OX, OY = VB['x'] - PAD, VB['y'] - PAD


def region_labels():
    """Each region painted rgb(i + 1, 0, 0) without smoothing: a pixel's red is its surah."""
    w, h = VB['width'] + 2 * PAD, VB['height'] + 2 * PAD
    paths = ''.join(f'<path d="{p["d"]}" fill="rgb({i + 1},0,0)"/>'
                    for i, r in enumerate(GEO['regions']) for p in r['paths'])
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" '
           f'viewBox="{OX} {OY} {w} {h}" width="{round(w * PX)}" height="{round(h * PX)}">'
           f'<rect x="{OX}" y="{OY}" width="{w}" height="{h}" fill="black"/>{paths}</svg>')
    return np.asarray(render(svg))[..., 0].astype(np.int32)


def heart_mask(labels):
    """The heart as one shape: the gaps between its regions closed, its edge evened a little."""
    closed = ndimage.binary_closing(np.pad(labels > 0, 24), structure=disk(8))[24:-24, 24:-24]
    closed = ndimage.binary_fill_holes(closed)
    return ndimage.gaussian_filter(closed.astype(np.float32), 10) > 0.5


def fract(x):
    return x - np.floor(x)


def hash2(x, y):
    return fract(np.sin(x * 127.1 + y * 311.7) * 43758.5453)


def noise(qx, qy):
    ix, iy = np.floor(qx), np.floor(qy)
    fx, fy = qx - ix, qy - iy
    kx, ky = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a, b = hash2(ix, iy), hash2(ix + 1, iy)
    c, d = hash2(ix, iy + 1), hash2(ix + 1, iy + 1)
    return (a + (b - a) * kx) * (1 - ky) + (c + (d - c) * kx) * ky


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def nacre(X, Y, colours, frm, to, seed, band):
    """The app's NACRE shader, per pixel (X, Y in heart units)."""
    dx, dy = to[0] - frm[0], to[1] - frm[1]
    s = np.clip(((X - frm[0]) * dx + (Y - frm[1]) * dy) / (dx * dx + dy * dy), 0, 1) * 4
    cs = [rgb(h) for h in colours]
    c = cs[0] + (cs[1] - cs[0]) * np.clip(s, 0, 1)[:, None]
    for k in (1, 2, 3):
        c = c + (cs[k + 1] - c) * np.clip(s - k, 0, 1)[:, None]
    n = math.hypot(dx, dy)
    ax, ay = dx / n, dy / n
    u = (X * ax + Y * ay) / band
    v = (X * -ay + Y * ax) / band
    w = u + 0.12 * np.sin(v * 2.1 + seed) + seed
    bandv = np.sin(w * 2 * math.pi)
    c = c + (1 - c) * (smoothstep(0.2, 1, bandv) * 0.10)[:, None]
    c = c + (np.array([0.42, 0.45, 0.44]) - c) * (smoothstep(0.6, 1, -bandv) * 0.04)[:, None]
    qx, qy = u * 4 + seed * 7, v * 0.6 + seed * 7
    grain = noise(qx, qy) * 0.65 + noise(qx * 2.3 + 11, qy * 2.3 + 11) * 0.35
    return c + ((grain - 0.5) * 0.06)[:, None]


def smooth_labels(P, ids, sigma, mask):
    """Each pixel goes to the piece whose blurred shape is strongest there: smooth borders."""
    best = np.full(P.shape, -1.0, np.float32)
    out = np.zeros_like(P)
    pad = int(3 * sigma) + 2
    for k in ids:
        ys, xs = np.nonzero(P == k)
        if len(ys) == 0:
            continue
        y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad + 1, P.shape[0])
        x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad + 1, P.shape[1])
        f = ndimage.gaussian_filter((P[y0:y1, x0:x1] == k).astype(np.float32), sigma)
        sub = best[y0:y1, x0:x1]
        win = f > sub
        sub[win] = f[win]
        out[y0:y1, x0:x1][win] = k
    out[~mask] = 0
    return out


def seam_alpha(P, half):
    """How much of each pixel the seams between pieces cover."""
    b = np.zeros(P.shape, bool)
    h = (P[:, :-1] != P[:, 1:]) & (P[:, :-1] > 0) & (P[:, 1:] > 0)
    v = (P[:-1, :] != P[1:, :]) & (P[:-1, :] > 0) & (P[1:, :] > 0)
    b[:, :-1] |= h
    b[:, 1:] |= h
    b[:-1, :] |= v
    b[1:, :] |= v
    return np.clip(half - ndimage.distance_transform_edt(~b) + 0.5, 0, 1).astype(np.float32)


def pearl_heart(labels):
    """The heart in pearl, cut along the reference's lines: (colour, alpha, solid) at PX."""
    H, W = labels.shape
    XS = OX + (np.arange(W) + 0.5) / PX
    YS = OY + (np.arange(H) + 0.5) / PX
    heart = heart_mask(labels)
    cells = np.asarray(Image.open(CELLS_PATH)).astype(np.int32)
    cells[~heart] = 0
    P = smooth_labels(cells, range(1, cells.max() + 1), 12, heart)
    colour = np.zeros((H, W, 3), np.float32)
    for k in range(1, P.max() + 1):
        yy, xx = np.nonzero(P == k)
        if len(yy) == 0:
            continue
        b = (XS[xx.min()], YS[yy.min()], XS[xx.max()], YS[yy.max()])
        angle = math.radians(GRAIN_DEGREES[(k * 7) % 6])
        cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        reach = math.hypot(b[2] - b[0], b[3] - b[1]) / 2
        dx, dy = math.cos(angle) * reach, math.sin(angle) * reach
        colour[yy, xx] = nacre(XS[xx], YS[yy], NACRE_SETS[k % 3], (cx - dx, cy - dy),
                               (cx + dx, cy + dy), (k * 1.37) % 6.3, reach * 0.8)
    # The light passing over it, caught once, as in the app's SHEEN.
    p = ((XS[None, :] - VB['x']) + (YS[:, None] - VB['y'])) / (VB['width'] + VB['height'])
    g = (np.exp(-(((p - 0.36) / 0.07) ** 2)) * 0.22).astype(np.float32)[..., None]
    colour = np.clip(colour * (1 - g) + g, 0, 1)
    alpha = heart.astype(np.float32) * (1 - seam_alpha(P, SEAM))
    return colour, alpha, heart, XS, YS


# ---- the icon ----

def layer(colour, alpha, scale, centre, size):
    """An RGBA image of `size` px: the heart `scale` px per unit, its `centre` (units) in the middle."""
    H, W = alpha.shape
    img = Image.fromarray((np.dstack([colour, alpha[..., None]]) * 255 + 0.5).astype(np.uint8), 'RGBA')
    k = scale / PX
    img = img.resize((round(W * k), round(H * k)), Image.LANCZOS)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.alpha_composite(img, (round(size / 2 - (centre[0] - OX) * scale),
                              round(size / 2 - (centre[1] - OY) * scale)))
    return out


def walnut():
    y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE
    t = np.clip(np.hypot(x - 0.5, y - 0.42) / 0.7, 0, 1)[..., None]
    c = rgb(WALNUT[0]) * (1 - t) + rgb(WALNUT[1]) * t
    return Image.fromarray((c * 255).astype(np.uint8)).resize((N, N), Image.BILINEAR)


def background():
    """Walnut, and the door pattern's lines in faint brass: everywhere, stronger at the top."""
    dark5, dark3 = [('#1A110B',) * 5] * 3, [('#1A110B',) * 3] * 3
    saved = (door.PEARLS, door.WOODS, door.BAND, door.EDGE)
    door.PEARLS, door.WOODS, door.BAND, door.EDGE = dark5, dark3, '#FFFFFF', '#1A110B'
    try:
        cx, cy = PATTERN['rosette']
        pattern = render(door.door_svg(N, N, PATTERN['apothem'] * N, (cx * N, cy * N)))
    finally:
        door.PEARLS, door.WOODS, door.BAND, door.EDGE = saved
    lines = np.clip((np.asarray(pattern.convert('L'), np.float32) / 255 - 0.45) / 0.3, 0, 1)
    y = (np.arange(N, dtype=np.float32)[:, None] + 0.5) / N
    weight = lines * PATTERN['strength'] * (1 - PATTERN['fall'] * y)
    ground = np.asarray(walnut(), np.float32)
    brass = rgb(BRASS) * 255
    out = ground * (1 - weight[..., None]) + brass * weight[..., None]
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).reduce(SS)


def outline_ring(alpha, px, colour):
    """A band `px` wide round a shape's alpha, in `colour`."""
    solid = np.asarray(alpha) > 127
    band = (ndimage.distance_transform_edt(~solid) <= px) & ~solid
    out = Image.new('RGBA', alpha.size, colour)
    out.putalpha(Image.fromarray(band.astype(np.uint8) * 255))
    return out


def build():
    labels = region_labels()
    colour, alpha, heart, XS, YS = pearl_heart(labels)
    ys, xs = np.nonzero(heart)
    centre = ((XS[xs.min()] + XS[xs.max()]) / 2, (YS[ys.min()] + YS[ys.max()]) / 2)
    step = 3
    hy, hx = np.nonzero(heart[::step, ::step])
    reach = float(np.max(np.hypot(XS[hx * step] - centre[0], YS[hy * step] - centre[1])))
    scale = (SAFE + 6) / reach * HEART_SHARE * SS  # px per unit, supersampled

    front = layer(colour, alpha, scale, centre, N).reduce(SS)
    back = background()
    front.save(os.path.join(OUT, 'adaptive-foreground.png'))
    back.save(os.path.join(OUT, 'adaptive-background.png'))
    whole = back.convert('RGBA')
    whole.alpha_composite(front)
    whole.convert('RGB').save(os.path.join(OUT, 'icon.png'))
    mono = Image.new('RGBA', front.size, (255, 255, 255, 0))
    mono.putalpha(front.getchannel('A'))
    mono.save(os.path.join(OUT, 'adaptive-monochrome.png'))

    # The splash: the heart filling its image, alone (dark) or outlined in walnut (light).
    fill = 0.47 * SIZE / reach * SS
    splash = layer(colour, alpha, fill, centre, N).reduce(SS)
    splash.save(os.path.join(OUT, 'splash-mark.png'))
    # On cream, the heart is backed in walnut and outlined in it, so its seams show dark as on the
    # icon rather than letting the cream through (pearl on cream all but vanished).
    solid_alpha = layer(np.ones_like(colour), heart.astype(np.float32), fill, centre, N).reduce(SS).getchannel('A')
    light = outline_ring(solid_alpha, 6, WALNUT[1])
    backing = Image.new('RGBA', solid_alpha.size, WALNUT[1])
    backing.putalpha(solid_alpha)
    light.alpha_composite(backing)
    light.alpha_composite(splash)
    light.save(os.path.join(OUT, 'splash-mark-light.png'))

    # The notification icon: the heart's silhouette, white on clear, 96 px.
    note = layer(np.ones_like(colour), heart.astype(np.float32), 0.45 * 96 / reach * SS, centre, 96 * SS)
    note.reduce(SS).save(os.path.join(OUT, 'notification-icon.png'))
    for name in ('adaptive-background', 'adaptive-foreground', 'adaptive-monochrome', 'icon',
                 'splash-mark', 'splash-mark-light', 'notification-icon'):
        print(f'assets/brand/{name}.png')


def trace(reference):
    """Remakes icon-cells.png from the reference picture (see the module's notes)."""
    from scipy.interpolate import RBFInterpolator
    from scipy.spatial import cKDTree

    def outline_points(mask, step=1):
        edge = mask & ~ndimage.binary_erosion(mask)
        ys, xs = np.nonzero(edge)
        return (np.stack([xs, ys], 1).astype(np.float64) + 0.5)[::step]

    def apply(A, p):
        return p @ A[:, :2].T + A[:, 2]

    pic = np.asarray(Image.open(reference).convert('RGB')).astype(np.float32) / 255
    RH, RW = pic.shape[:2]
    lum = pic @ np.array([0.299, 0.587, 0.114], np.float32)
    sat = (pic.max(-1) - pic.min(-1)) / (pic.max(-1) + 1e-6)
    lc, ln = ndimage.label(lum < 0.6, structure=np.ones((3, 3)))
    sizes = ndimage.sum(np.ones_like(lc), lc, range(1, ln + 1))
    network = np.isin(lc, [i + 1 for i, s in enumerate(sizes) if s >= 400])
    flowers = sat > 0.22
    rough = ndimage.binary_fill_holes(
        ndimage.binary_closing(np.pad(network, 20), structure=disk(7))[20:-20, 20:-20])
    rc, rn = ndimage.label(rough)
    rough = rc == (np.argmax(ndimage.sum(np.ones_like(rc), rc, range(1, rn + 1))) + 1)

    labels = region_labels()
    heart = heart_mask(labels)
    H, W = heart.shape
    ours, theirs = outline_points(heart, 6), outline_points(rough)
    tree, otree = cKDTree(theirs), cKDTree(ours)
    o0, o1, t0, t1 = ours.min(0), ours.max(0), theirs.min(0), theirs.max(0)
    s = (t1 - t0) / (o1 - o0)
    A = np.array([[s[0], 0, t0[0] - o0[0] * s[0]], [0, s[1], t0[1] - o0[1] * s[1]]])
    for _ in range(80):  # affine fit, trimmed nearest points both ways
        d, j = tree.query(apply(A, ours))
        keep = d <= np.quantile(d, 0.85)
        src, dst = ours[keep], theirs[j[keep]]
        inv = np.linalg.inv(np.vstack([A, [0, 0, 1]]))[:2]
        d2, k = otree.query(apply(inv, theirs[::2]))
        keep2 = d2 <= np.quantile(d2, 0.85)
        src = np.vstack([src, ours[k[keep2]]])
        dst = np.vstack([dst, theirs[::2][keep2]])
        sol, *_ = np.linalg.lstsq(np.hstack([src, np.ones((len(src), 1))]), dst, rcond=None)
        A = sol.T
    # a smooth bend, only where the reference's own outline line is there to meet
    ref_edge = network & ~ndimage.binary_erosion(rough, structure=disk(5))
    edge_pts = np.stack(np.nonzero(ref_edge)[::-1], 1) + 0.5
    anchors = ours[::3]
    moved = apply(A, anchors)
    d, j = cKDTree(edge_pts).query(moved)
    ok = d < 5
    bend = RBFInterpolator(anchors[ok], edge_pts[j[ok]] - moved[ok], kernel='thin_plate_spline',
                           smoothing=200)
    ys, xs = np.nonzero(heart)
    pts = np.stack([xs, ys], 1).astype(np.float64) + 0.5
    mapped = np.empty_like(pts)
    for a in range(0, len(pts), 400000):
        mapped[a:a + 400000] = apply(A, pts[a:a + 400000]) + bend(pts[a:a + 400000])
    mx = np.clip(np.floor(mapped[:, 0]).astype(int), 0, RW - 1)
    my = np.clip(np.floor(mapped[:, 1]).astype(int), 0, RH - 1)

    # Its cells: white between its lines and flowers; our outline, carried over, only where its
    # own is hidden (under its flowers), widened to meet its lines' ends.
    there = np.zeros((RH, RW), bool)
    there[my, mx] = True
    there = ndimage.binary_fill_holes(ndimage.binary_closing(there, structure=disk(1)))
    ring = there & ~ndimage.binary_erosion(there)
    patch = ndimage.binary_dilation(ring & (ndimage.distance_transform_edt(~network) > 2), structure=disk(4))
    thick = ndimage.binary_dilation(network, structure=disk(1))  # faint breaks in its lines close
    cc, cn = ndimage.label(~(thick | flowers | patch))
    outside = set(np.unique(np.concatenate([cc[0], cc[-1], cc[:, 0], cc[:, -1]]))) - {0}
    c0, _ = ndimage.label(~(thick | flowers))
    outside0 = set(np.unique(np.concatenate([c0[0], c0[-1], c0[:, 0], c0[:, -1]]))) - {0}
    near_patch = ndimage.distance_transform_edt(~patch) <= 4
    cells = np.zeros((RH, RW), np.int32)
    group, next_id = {}, 1
    for i in range(1, cn + 1):
        m = cc == i
        if i in outside or m.sum() < 60 or there[m].mean() <= 0.5:
            continue
        labs, counts = np.unique(c0[m], return_counts=True)
        counts[labs == 0] = 0
        major = labs[np.argmax(counts)]
        if major in outside0:
            # a cell its flowers had opened to the outside, or a strip between the two outlines
            if near_patch[m].mean() > 0.6 or m.sum() < 1200:
                continue
            cells[m] = next_id
            next_id += 1
        else:  # parts of one cell our outline cut apart join again
            if major not in group:
                group[major] = next_id
                next_id += 1
            cells[m] = group[major]
    _, (iy, ix) = ndimage.distance_transform_edt(cells == 0, return_indices=True)
    nearest = cells[iy, ix]
    traced = np.zeros((H, W), np.uint8)
    traced[ys, xs] = nearest[my, mx]
    Image.fromarray(traced, 'L').save(CELLS_PATH, optimize=True)
    print(f'{CELLS_PATH}: {cells.max()} cells')


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == '--trace':
        trace(sys.argv[2])
    build()
