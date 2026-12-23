"""Cuts the flower sheets (generated for Fouadi) into one atlas for one of the heart's flower crowns
(src/features/heart/flowers.ts):

- A sheet with transparency has its faint background haze cleared (alpha below LOW goes, the rest
  is stretched). A sheet on white paper is cut out: the paper reached from the sheet's edges goes,
  and so do closed pockets of bare paper between stems; edges are softened and un-blended from the
  white, so no pale fringe shows on a dark ground.
- Each piece's edge is cleaned: every pixel short of solid takes the colour of the nearest solid
  pixel of the piece, so the edge fades out in the piece's own colour, never pale; and the faint
  glow round it goes.
- Each separate piece is found, sorted into a kind (a spray in flower, a sprig in bud, a leafy
  sprig, a single flower), and given its stem's end (where it grows from) and the way it grows
  (from that end towards its middle). A sheet named with a role, SHEET:flowering or SHEET:buds,
  holds only that (the two-sheet prompts); without one, the kinds are told apart by colour, as the
  jasmine's white flowers allow.
- Each piece is kept at the size it needs to stay sharp when the heart is zoomed in, up to
  PX_PER_UNIT screen pixels per heart unit. A sheet's 4x upscale, SHEET-x4.png beside it
  (scripts/upscale-art.py, Real-ESRGAN), gives the detail for that; the cut itself is found on the
  sheet as painted, and its edges carried up. Without an upscale, no piece is enlarged.
- The pieces are packed into assets/heart/flowers/NAME.webp (lossy, small enough to ship), and
  described in assets/heart/flowers/NAME.json, each with an id (sheet.piece) that stays the same
  from build to build, and how far its stem runs bare from its end (the crown tucks that much behind
  the heart). With --keep, only the pieces its crown uses go in: for a crown designed by hand, each
  sized for the most it is drawn at, and a flipped one (id + "-m") as a flipped copy. They are
  packed close, some turned a quarter turn, and kept as sharp as fits in ATLAS_WIDTH by MAX_HEIGHT
  (about 25 MB on the phone).

Usage: python scripts/build-flower-atlas.py NAME SHEET[:ROLE[:FLOWER[:SIZE]]] ... [--keep]
A SIZE (a share of its kind's reach) sizes a sheet's pieces apart from the rest: the Damask rose's
single big blooms on short stems reach less far than its sprays.
A sheet named with a FLOWER (for the bouquet, which mixes them) has its pieces sized as that
flower's, its stem ends fixed as that flower's sheets are, and each piece remembers its flower.
Also writes tmp/NAME-check.png, every piece on the wood with its kind and stem end marked.
"""
import os
import json
import math
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from skimage.color import lab2rgb, rgb2lab

from flower_profiles import REDRAWS, profile, reach as reach_of

# A sheet's own alpha, stretched: below LOW is the faint glow round a piece, and goes.
LOW, HIGH = 100, 235
# A pixel this opaque or more is solid: its colour is the piece's own.
SOLID = 0.85 * 255
PAD = 3
ATLAS_WIDTH = 3072
KINDS = ['spray', 'buds', 'leaves', 'flower']
# How far each kind reaches on the heart, per flower: scripts/flower_profiles.py.
# Pieces stay sharp up to this many screen pixels per heart unit: on a phone the whole heart shows
# about one, so sharp to 4x zoom (the heart zooms to 5x).
PX_PER_UNIT = 4
# The tallest atlas a crown ships with: past it, its pieces are kept a little less sharp instead.
MAX_HEIGHT = 2048
# Stem ends the rules get wrong, set by eye on the check image: (atlas, sheet, piece) -> which end.
BASE_FIXES = {('jasmine', 0, 4): 'foot'}


def clean(path):
    source = Image.open(path)
    if source.mode == 'RGBA':
        image = np.array(source).astype(np.float32)
        image[..., 3] = np.clip((image[..., 3] - LOW) / (HIGH - LOW), 0, 1) * 255
        return image
    return cut_from_paper(np.array(source.convert('RGB')).astype(np.float32))


def cut_from_paper(rgb):
    edge = np.concatenate([rgb[:10].reshape(-1, 3), rgb[-10:].reshape(-1, 3),
                           rgb[:, :10].reshape(-1, 3), rgb[:, -10:].reshape(-1, 3)])
    paper = np.median(edge, axis=0)
    diff = np.abs(rgb - paper).max(axis=2)
    # Ink is anything off the paper; grown a little, it seals gaps in faint outlines, so the paper
    # cannot leak into a petal.
    sealed = ndimage.binary_dilation(diff > 6, iterations=2)
    labels, _ = ndimage.label(~sealed)
    rim = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    paper_mask = np.isin(labels, rim[rim > 0])
    # Closed pockets of bare paper go too: a large one is plainly paper (a petal is never so
    # white throughout)...
    for index, box in enumerate(ndimage.find_objects(labels)):
        if box is None or (index + 1) in rim:
            continue
        own = labels[box] == index + 1
        if own.sum() > 40 and diff[box][own].mean() < 4.5:
            paper_mask[box] |= own
    # ...and a small one is judged by what rings it: a pale spot on a petal is ringed with cream,
    # and stays; anything else (paper between a leaf and its stem) goes.
    petal = (rgb.min(axis=2) > 190) & (diff > 5)
    pockets, _ = ndimage.label((diff <= 10) & ~paper_mask)
    for index, box in enumerate(ndimage.find_objects(pockets)):
        if box is None:
            continue
        grown = tuple(slice(max(0, s.start - 5), s.stop + 5) for s in box)
        own = pockets[grown] == index + 1
        if own.sum() < 4:
            continue
        ring = ndimage.binary_dilation(own, iterations=4) & ~own
        if petal[grown][ring].mean() < 0.5:
            paper_mask[grown] |= own
    solid = ndimage.binary_erosion(~paper_mask, iterations=1)
    alpha = np.clip(ndimage.gaussian_filter(solid.astype(np.float32), 0.7) * 1.15, 0, 1)
    # Near the edge, paint thins into the paper: there the colour's own strength, against the
    # strongest paint nearby, says how opaque it is, so a leaf keeps no pale rim.
    near_edge = ndimage.distance_transform_edt(solid) <= 3
    strongest = ndimage.maximum_filter(diff, size=9)
    strength = np.clip((diff - 4) / np.maximum(0.8 * strongest - 4, 1), 0, 1)
    alpha = np.where(near_edge, np.minimum(alpha, strength), alpha)
    # Un-blend the white from the soft edge.
    a = np.maximum(alpha, 0.08)[..., None]
    colour = np.clip((rgb - (1 - a) * paper) / a, 0, 255)
    return np.dstack([colour, alpha * 255])


def stats(piece, mask):
    rgb = piece[..., :3][mask]
    r, g, b = rgb[:, 0], rgb[:, 1], rgb[:, 2]
    white = ((r > 200) & (g > 200) & (b > 190)).mean()
    pink = ((r > 180) & (r - g > 35) & (b > 120)).mean()
    green = ((g > r + 10) & (g > b + 10)).mean()
    return white, pink, green


def flower_coloured(rgb):
    """Which of these colours are a flower's: away from the green of leaves and the brown of stems
    (pink, red, magenta, lilac and purple, a clear yellow), or near white."""
    hsv = np.asarray(Image.fromarray(rgb.clip(0, 255).astype(np.uint8)[None]).convert('HSV'),
                     dtype=np.float32)[0]
    h, sat, val = hsv[:, 0] * 360 / 255, hsv[:, 1] / 255, hsv[:, 2] / 255
    return ((((h > 240) | (h < 20)) & (sat > 0.25)) | ((h > 40) & (h < 65) & (sat > 0.35) & (val > 0.75))
            | ((sat < 0.18) & (val > 0.8)))


def accent(piece, mask):
    """The share of a piece in its flower's colour. A sprig in bud shows some; a leafy one barely
    any."""
    return float(flower_coloured(piece[..., :3][mask]).mean())


def defringe(rgba):
    """Every pixel short of solid takes the colour of the nearest solid pixel: the edge fades out in
    the piece's own colour, never in the pale left where a background was taken away."""
    solid = rgba[..., 3] >= SOLID
    if not solid.any():
        return rgba
    _, (iy, ix) = ndimage.distance_transform_edt(~solid, return_indices=True)
    out = rgba.copy()
    out[..., :3] = rgba[..., :3][iy, ix]
    return out


def kind_of(piece, mask):
    """By colour: a single flower is mostly petal, a spray in flower about half, a sprig in bud a
    little petal and some pink, a leafy sprig neither (measured on the sheets)."""
    white, pink, green = stats(piece, mask)
    if white >= 0.66 and green <= 0.06:
        return 'flower'
    if white >= 0.38:
        return 'spray'
    if white < 0.02 and pink < 0.005:
        return 'leaves'
    return 'buds'


def base_of(piece, solid, fix=None, upward=False):
    """Where a sprig grows from: the end of its stem. On a two-sheet flower's sheets (`upward`) every
    piece was painted growing up from one stem end at its bottom (the prompt asks so), so it is the
    foot: the thinnest end, taken before, turned the almond's woody twigs upside down. Otherwise, of
    its outermost points (foot, head, either side), the one that stays thinnest a little way in: a
    stem stays narrow, where a leaf's tip or a bud widens at once. The foot wins unless clearly
    thicker, as most sprigs grow upward."""
    yy, xx = np.nonzero(solid)
    thickness = ndimage.distance_transform_edt(solid)
    h, w = solid.shape

    def end(near):
        x, y = float(xx[near].mean()), float(yy[near].mean())
        x0, x1 = max(0, int(x) - 16), min(w, int(x) + 17)
        y0, y1 = max(0, int(y) - 16), min(h, int(y) + 17)
        return x, y, float(thickness[y0:y1, x0:x1].max())

    ends = [
        end(yy >= yy.max() - 3),
        end(yy <= yy.min() + 3),
        end(xx <= xx.min() + 3),
        end(xx >= xx.max() - 3),
    ]
    foot = ends[0]
    if fix:
        chosen = ends[['foot', 'head', 'left', 'right'].index(fix)]
        return chosen[0], chosen[1]
    if upward:
        return foot[0], foot[1]
    best = min(ends, key=lambda e: e[2])
    chosen = foot if foot[2] <= best[2] * 1.6 else best
    return chosen[0], chosen[1]


def quiet_leaves(rgba, flower):
    """A flower's leaves made quieter, if its profile says so (`leaf_tone`): their greens a little
    darker and less bright in colour, so its blooms lead."""
    tone = profile(flower).get('leaf_tone')
    if not tone:
        return rgba
    out = rgba.copy()
    r, g, b = rgba[..., 0], rgba[..., 1], rgba[..., 2]
    leaf = (g > r + 6) & (g > b + 6)
    grey = (0.299 * r + 0.587 * g + 0.114 * b)[..., None]
    rgb = rgba[..., :3]
    quiet = (grey + (rgb - grey) * 0.85) * tone
    out[..., :3] = np.where(leaf[..., None], quiet, rgb)
    return out


def bare_of(solid, bx, by):
    """How far a sprig's stem runs bare from its end before leaves or flowers start: the first
    ring round the end that holds clearly more of the piece than the stem alone does."""
    yy, xx = np.nonzero(solid)
    d = np.hypot(xx - bx, yy - by)
    rings = np.bincount((d // 3).astype(int))  # pixels of the piece in each 3 px ring
    if len(rings) < 8:
        return 0.0
    stem = max(1.0, float(np.median(rings[2:6])))
    for k in range(4, len(rings)):
        if rings[k] > 2.6 * stem:
            return float(k * 3)
    return 0.0


def resize_channel(channel, size):
    return np.asarray(Image.fromarray(channel.astype(np.float32), 'F').resize(size, Image.LANCZOS))


def resize_rgba(rgba, size):
    """Resized with its colour premultiplied by alpha, so no dark or pale fringe creeps in."""
    a = rgba[..., 3] / 255
    pre = np.dstack([resize_channel(rgba[..., i] * a, size) for i in range(3)])
    alpha = np.clip(resize_channel(a, size), 0, 1)
    colour = pre / np.maximum(alpha, 1e-4)[..., None]
    return np.dstack([np.clip(colour, 0, 255), alpha * 255])


def from_upscale(hires, paper, box, alpha, size):
    """A piece taken from the sheet's 4x upscale: its colour there, its cut carried up from the
    sheet as painted (and its edge firmed a little, as Lanczos softens it), then sized. `paper` is
    the paper's colour, to un-blend from the edges; None for a sheet with its own transparency."""
    ys, xs = box
    rgb = hires[ys.start * 4:ys.stop * 4, xs.start * 4:xs.stop * 4].astype(np.float32)
    h, w = alpha.shape
    a = np.clip(resize_channel(alpha, (w * 4, h * 4)), 0, 1)
    a = np.clip((a - 0.5) * 1.35 + 0.5, 0, 1)
    if paper is None:
        colour = rgb
    else:
        # Un-blend the paper from the soft edge, as at the sheet's own size.
        aa = np.maximum(a, 0.08)[..., None]
        colour = np.clip((rgb - (1 - aa) * paper) / aa, 0, 255)
    return resize_rgba(np.dstack([colour, a * 255]), size)


_redrawn = {}
_aligned = {}  # each redraw's fit, worked out once a run


def redrawn(path, position):
    """A piece of a redrawn sheet (its own transparency), counting from the left: its pixels, and its
    4x upscale and box on the sheet, if the sheet has one."""
    if path not in _redrawn:
        image = clean(path)
        mask = ndimage.binary_closing(image[..., 3] > 30, iterations=3)
        labels, _ = ndimage.label(mask)
        found = [(box, labels[box] == index + 1) for index, box in enumerate(ndimage.find_objects(labels))]
        found = [p for p in found if p[1].sum() >= 400]  # specks are not branches
        typical = float(np.median([own.sum() for _, own in found]))
        found = sorted((p for p in found if p[1].sum() >= 0.2 * typical), key=lambda p: p[0][1].start)
        upscaled = f'{os.path.splitext(path)[0]}-x4.png'
        hires = np.array(Image.open(upscaled).convert('RGB')) if os.path.exists(upscaled) else None
        _redrawn[path] = (image, found, hires)
    image, found, hires = _redrawn[path]
    (ys, xs), own = found[position]
    piece = image[ys, xs].copy()
    piece[..., 3] *= own
    return piece, hires, (ys, xs)


def align(old, new):
    """The turn, scale and shift that lay mask `old` over mask `new` best (most overlap), as the rows
    of an x, y affine map from old's pixels to new's: a redrawn piece is the same branch, drawn
    larger and a little differently, so it is found by searching near its centre and size."""
    k_old, k_new = 200 / max(old.shape), 200 / max(new.shape)
    small = lambda m, k: ndimage.zoom(m.astype(np.float32), k, order=1) > 0.5
    o, n = small(old, k_old), small(new, k_new)
    (oy, ox), (ny, nx) = ndimage.center_of_mass(o), ndimage.center_of_mass(n)
    base = math.sqrt(n.sum() / o.sum())

    def overlap(turn, scale, dx, dy):
        cos, sin = math.cos(turn), math.sin(turn)
        # Rows and columns: from each pixel of `n` back to `o`.
        matrix = np.array([[cos, -sin], [sin, cos]]) / scale
        offset = np.array([oy, ox]) - matrix @ np.array([ny + dy, nx + dx])
        laid = ndimage.affine_transform(o.astype(np.float32), matrix, offset, output_shape=n.shape, order=0) > 0.5
        return (laid & n).sum() / max(1, (laid | n).sum())

    best = max(((overlap(math.radians(t), base * f, 0, 0), math.radians(t), base * f, 0, 0)
                for t in range(-12, 13, 3) for f in (0.88, 0.92, 0.96, 1.0, 1.04, 1.08, 1.12)))
    best = max([best] + [(overlap(best[1], best[2], dx, dy), best[1], best[2], dx, dy)
                         for dx in range(-10, 11, 2) for dy in range(-10, 11, 2)])
    _, turn, scale, dx, dy = best
    best = max([best] + [(overlap(turn + math.radians(t / 2), scale * f, dx + ex, dy + ey),
                          turn + math.radians(t / 2), scale * f, dx + ex, dy + ey)
                         for t in range(-4, 5) for f in (0.97, 0.985, 1.0, 1.015, 1.03)
                         for ex in (-1, 0, 1) for ey in (-1, 0, 1)])
    score, turn, scale, dx, dy = best
    print(f'  redraw laid over its old piece: {score:.0%} overlap, turned {math.degrees(turn):+.1f} deg')
    # In full pixels, x and y: new = s * R(turn) * (old - old centre) + new centre + shift, R the
    # turn read in x and y (the rows/columns map above, inverted and read in x and y).
    s = scale * k_old / k_new
    cos, sin = math.cos(turn), math.sin(turn)
    cx_old, cy_old = ox / k_old, oy / k_old
    cx_new, cy_new = (nx + dx) / k_new, (ny + dy) / k_new
    a, b, c, d = s * cos, -s * sin, s * sin, s * cos
    return ((a, b, cx_new - a * cx_old - b * cy_old), (c, d, cy_new - c * cx_old - d * cy_old))


def toned(art, old):
    """`art` in `old`'s colours: its flower-coloured parts and its green and brown parts each take the
    old piece's mean and spread in Lab (the redraws came out much more contrasty), blended softly
    where they meet."""
    lab = rgb2lab(np.clip(art[..., :3], 0, 255) / 255)
    old_lab = rgb2lab(np.clip(old[..., :3], 0, 255) / 255)
    solid, old_solid = art[..., 3] > 0.85 * 255, old[..., 3] > 0.85 * 255
    flower = flower_coloured(art[..., :3].reshape(-1, 3)).reshape(art.shape[:2])
    old_flower = flower_coloured(old[..., :3].reshape(-1, 3)).reshape(old.shape[:2])
    weight = ndimage.gaussian_filter((flower & solid).astype(np.float32), 2)
    weight = np.clip(weight / max(float(weight.max()), 1e-6), 0, 1)[..., None]
    out = np.zeros_like(lab)
    for part, old_part, w in ((flower, old_flower, weight), (~flower, ~old_flower, 1 - weight)):
        here, there = part & solid, old_part & old_solid
        if here.sum() < 50 or there.sum() < 50:
            out += w * lab
            continue
        mean, spread = lab[here].mean(0), lab[here].std(0) + 1e-6
        to_mean, to_spread = old_lab[there].mean(0), old_lab[there].std(0) + 1e-6
        out += w * ((lab - mean) / spread * to_spread + to_mean)
    return np.dstack([np.clip(lab2rgb(out), 0, 1) * 255, art[..., 3]])


def pieces(name, sheet_index, image, hires=None, paper=None, role=None, px_per_unit=PX_PER_UNIT,
           flower=None, own_index=None, sheet_size=1.0, wanted=None):
    """`wanted`, for a designed crown: the pieces of this sheet it uses (by their order on the sheet),
    each with the most it reaches anywhere in the crown, in heart units; the others are skipped."""
    mask = ndimage.binary_closing(image[..., 3] > 30, iterations=3)
    labels, _ = ndimage.label(mask)
    found = []
    for index, box in enumerate(ndimage.find_objects(labels)):
        ys, xs = box
        own = labels[box] == index + 1
        if own.sum() < 400:
            continue
        found.append((ys, xs, own))
    if role:
        # A sheet of whole branches: a piece far smaller than its fellows is a fragment broken off
        # in the cutting, not a branch, and would be blown up to a branch's size.
        typical = float(np.median([own.sum() for _, _, own in found]))
        found = [p for p in found if p[2].sum() >= 0.2 * typical]
    # Reading order: rows of about 120 px, then left to right.
    found.sort(key=lambda p: (round(p[0].start / 120), p[1].start))
    out = []
    for order, (ys, xs, own) in enumerate(found):
        if wanted is not None and order not in wanted:
            continue
        piece = image[ys, xs].copy()
        piece[..., 3] *= own
        solid = piece[..., 3] > 128
        if role == 'flowering':
            kind = 'spray'
        elif role == 'buds':
            kind = 'buds' if accent(piece, solid) >= 0.04 else 'leaves'
        else:
            kind = kind_of(piece, solid)
        yy, xx = np.nonzero(solid)
        cx, cy = xx.mean(), yy.mean()
        fix = BASE_FIXES.get((flower or name, sheet_index if own_index is None else own_index, order))
        bx, by = (cx, cy) if kind == 'flower' else base_of(piece, solid, fix, upward=role is not None)
        angle = math.atan2(cy - by, cx - bx)
        reach = float(np.sqrt((xx - bx) ** 2 + (yy - by) ** 2).max())
        bare = 0.0 if kind == 'flower' else bare_of(solid, bx, by)
        bloom = accent(piece, solid)
        # The size it needs: larger only from an upscale, smaller when it has more than it needs. In
        # a designed crown, sized for the most it is drawn at, as the designs enlarge many pieces
        # (the old long-stemmed sprigs up to three times).
        units = wanted[order] if wanted is not None else reach_of(name, kind, flower) * sheet_size
        # Its redraw, if there is one, in its place: drawn where the old one was, as big, turned the
        # same way, in its colours. `grain` is how many of its pixels make one of the old one's, so
        # its shadow stays the same size.
        art_from, hires_from, box_from, paper_from, grain = piece, hires, (ys, xs), paper, 1.0
        redraw = REDRAWS.get((flower or name, f'{sheet_index if own_index is None else own_index}.{order}'))
        if redraw:
            new, hires_from, box_from = redrawn(*redraw)
            if redraw not in _aligned:
                _aligned[redraw] = align(solid, new[..., 3] > 128)
            (a, b, tx), (c, d, ty) = _aligned[redraw]
            bx, by = a * bx + b * by + tx, c * bx + d * by + ty
            grain = math.hypot(a, c)
            angle += math.atan2(c, a)
            reach, bare = reach * grain, bare * grain
            art_from, paper_from = new, None
        scale = units * px_per_unit / reach
        scale = min(scale, 4.0 if hires_from is not None else 1.0)
        h, w = art_from.shape[:2]
        size = (max(1, round(w * scale)), max(1, round(h * scale)))
        if hires_from is not None and scale > 1:
            art = from_upscale(hires_from, paper_from, box_from, art_from[..., 3] / 255, size)
        elif scale != 1:
            art = resize_rgba(art_from, size)
        else:
            art = art_from
        if redraw:
            art = toned(art, piece)
        sx, sy = size[0] / w, size[1] / h
        look = scale * grain
        margin = round(SHADOW_MARGIN * look)
        plain = quiet_leaves(defringe(art), flower or name)
        out.append({'sheet': sheet_index, 'order': order, 'kind': kind, 'scale': look,
                    'image': with_shadow(plain, look),
                    'light': with_shadow(plain, look, LIGHT_SHADOW_STRENGTH, LIGHT_SHADOW_COLOUR),
                    'base': (float(bx) * sx + margin, float(by) * sy + margin),
                    'angle': angle, 'reach': reach * scale, 'bare': bare * scale, 'bloom': bloom,
                    'size': sheet_size,
                    'own_sheet': sheet_index if own_index is None else own_index,
                    'flower': flower or name})
    return out



# A soft shadow round every piece, baked in: where a piece lies over another, its shadow darkens
# what is behind it, so the layers part. It has no direction, as the pieces are turned every way on
# the heart, and it costs the phone nothing.
SHADOW_MARGIN = 16
SHADOW_BLUR = 5.5
SHADOW_STRENGTH = 0.62
SHADOW_COLOUR = np.array([14, 9, 5], dtype=np.float32)


# The same pieces for the light theme, with a softer, lighter shadow: on a light ground the dark one
# showed as a grey haze, and lightening it as drawn left thin dark rims.
# Packed in the same places, in NAME-light.webp.
LIGHT_SHADOW_STRENGTH = 0.24
LIGHT_SHADOW_COLOUR = np.array([52, 38, 28], dtype=np.float32)


# Each atlas at this share of its size for the crown cards in Settings and the welcome, where a
# crown is drawn small: decoded in a moment, so a card's crown grows the moment it comes to the
# middle (a card waited bare while its full atlas was decoded). NAME-card.webp and
# NAME-card-light.webp; src/features/heart/flowers.ts's CARD_SCALE matches it.
CARD_SCALE = 0.5


def save_card(image, path):
    """`image` (an RGBA atlas) at CARD_SCALE, its colour premultiplied as it shrinks."""
    rgba = np.asarray(image).astype(np.float32)
    size = (round(rgba.shape[1] * CARD_SCALE), round(rgba.shape[0] * CARD_SCALE))
    small = resize_rgba(rgba, size)
    Image.fromarray(np.clip(small, 0, 255).round().astype(np.uint8), 'RGBA').save(
        path, quality=90, alpha_quality=95, method=6)


def with_shadow(piece, scale=1.0, strength=SHADOW_STRENGTH, shade=SHADOW_COLOUR):
    """The piece with its shadow, sized with it (`scale`: the piece's size against the sheet's)."""
    h, w = piece.shape[:2]
    m = round(SHADOW_MARGIN * scale)
    padded = np.zeros((h + 2 * m, w + 2 * m, 4), dtype=np.float32)
    padded[m:m + h, m:m + w] = piece
    a = padded[..., 3] / 255
    shadow = np.clip(ndimage.gaussian_filter(a, SHADOW_BLUR * scale) * strength * 1.6, 0, strength)
    under = shadow * (1 - a)
    alpha = a + under
    colour = (padded[..., :3] * a[..., None] + shade * under[..., None]) / np.maximum(alpha, 1e-4)[..., None]
    return np.dstack([colour, alpha * 255])


def pack(all_pieces):
    """Shelf packing, tallest first."""
    placed = sorted(all_pieces, key=lambda p: -p['image'].shape[0])
    x = y = shelf = 0
    for p in placed:
        h, w = p['image'].shape[:2]
        if x + w + PAD > ATLAS_WIDTH:
            x, y, shelf = 0, y + shelf + PAD, 0
        p['at'] = (x, y)
        x += w + PAD
        shelf = max(shelf, h)
    atlas = np.zeros((y + shelf, ATLAS_WIDTH, 4), dtype=np.float32)
    for p in placed:
        h, w = p['image'].shape[:2]
        ax, ay = p['at']
        atlas[ay:ay + h, ax:ax + w] = p['image']
    return atlas


def maxrects(sizes, width, height):
    """Where each (w, h) goes in a width x height atlas, and whether it goes turned a quarter turn,
    by MaxRects (Jylanki 2010, best short side fit), largest first; None if they do not all fit."""
    free = [(0, 0, width, height)]
    spots = [None] * len(sizes)

    def inside(a, b):
        return a[0] >= b[0] and a[1] >= b[1] and a[0] + a[2] <= b[0] + b[2] and a[1] + a[3] <= b[1] + b[3]

    for i in sorted(range(len(sizes)), key=lambda i: -sizes[i][0] * sizes[i][1]):
        best = None
        for fx, fy, fw, fh in free:
            for turned, (w, h) in ((False, sizes[i]), (True, sizes[i][::-1])):
                if w <= fw and h <= fh:
                    score = (min(fw - w, fh - h), max(fw - w, fh - h))
                    if best is None or score < best[0]:
                        best = (score, fx, fy, w, h, turned)
        if best is None:
            return None
        _, x, y, w, h, turned = best
        spots[i] = (x, y, turned)
        split = []
        for fx, fy, fw, fh in free:
            if x >= fx + fw or x + w <= fx or y >= fy + fh or y + h <= fy:
                split.append((fx, fy, fw, fh))
                continue
            if x > fx:
                split.append((fx, fy, x - fx, fh))
            if x + w < fx + fw:
                split.append((x + w, fy, fx + fw - x - w, fh))
            if y > fy:
                split.append((fx, fy, fw, y - fy))
            if y + h < fy + fh:
                split.append((fx, y + h, fw, fy + fh - y - h))
        free = [a for k, a in enumerate(split)
                if not any(j != k and inside(a, b) and (a != b or j < k) for j, b in enumerate(split))]
    return spots


def turned(p):
    """The piece a quarter turn anticlockwise (as seen), its stem's end and the way it grows turned
    with it, so it is drawn just the same: lossless, as only its pixels' order changes."""
    w = p['image'].shape[1]
    bx, by = p['base']
    return {**p, 'image': np.rot90(p['image']).copy(), 'light': np.rot90(p['light']).copy(),
            'base': (by, w - bx),
            'angle': math.remainder(p['angle'] - math.pi / 2, 2 * math.pi), 'turned': True}


def pack_tight(all_pieces, height):
    """The pieces packed close (maxrects), some turned to fit, within `height`: the atlas and the
    pieces as placed, or None if they do not fit."""
    spots = maxrects([(p['image'].shape[1] + PAD, p['image'].shape[0] + PAD) for p in all_pieces],
                     ATLAS_WIDTH, height)
    if spots is None:
        return None
    placed = []
    for p, (x, y, quarter) in zip(all_pieces, spots):
        q = turned(p) if quarter else dict(p)
        q['at'] = (x, y)
        placed.append(q)
    atlas = np.zeros((max(q['at'][1] + q['image'].shape[0] for q in placed), ATLAS_WIDTH, 4), np.float32)
    for q in placed:
        h, w = q['image'].shape[:2]
        atlas[q['at'][1]:q['at'][1] + h, q['at'][0]:q['at'][0] + w] = q['image']
    return atlas, placed


def build(name, paths, keep, px_per_unit):
    all_pieces = []
    seen = {}
    crown = json.load(open(f'assets/heart/flowers/{name}.crown.json', encoding='utf8')) if keep else None
    designed = crown is not None and crown.get('designed')
    if designed:
        # Each piece a design uses, by sheet and order, with the most it reaches in the crown.
        wanted = {}
        for placed in crown['placements']:
            sheet, order = (int(n) for n in placed['piece'].removesuffix('-m').split('.'))
            row = wanted.setdefault(sheet, {})
            row[order] = max(row.get(order, 0.0), placed['reach'])
    for index, named in enumerate(paths):
        path, role, flower, size = (named.split(':') + ['', '', ''])[:4]
        role, flower, size = role or None, flower or None, float(size or 1)
        own_index = seen.get(flower, 0)  # which of its own flower's sheets it is
        seen[flower] = own_index + 1
        if designed and index not in wanted:
            continue
        upscaled = f'{os.path.splitext(path)[0]}-x4.png'
        hires = paper = None
        if os.path.exists(upscaled):
            hires = np.array(Image.open(upscaled).convert('RGB'))
            if Image.open(path).mode != 'RGBA':
                rgb = np.array(Image.open(path).convert('RGB')).astype(np.float32)
                edge = np.concatenate([rgb[:10].reshape(-1, 3), rgb[-10:].reshape(-1, 3),
                                       rgb[:, :10].reshape(-1, 3), rgb[:, -10:].reshape(-1, 3)])
                paper = np.median(edge, axis=0)
        all_pieces += pieces(name, index, clean(path), hires, paper, role, px_per_unit, flower,
                             own_index if flower else None, size, wanted.get(index) if designed else None)
    for p in all_pieces:
        p['id'] = f"{p['sheet']}.{p['order']}"
    if keep:
        used = {placed['piece'] for placed in crown['placements']}
        used |= {placed['bud']['piece'] for placed in crown['placements'] if 'bud' in placed}
        if designed:
            # A designed crown is drawn in its own layers, all in one atlas draw, so a flipped piece
            # is kept flipped beside the piece itself.
            plain = {piece for piece in used if not piece.endswith('-m')}
            flipped = {piece.removesuffix('-m') for piece in used if piece.endswith('-m')}
            all_pieces = ([p for p in all_pieces if p['id'] in plain]
                          + [mirrored(p) for p in all_pieces if p['id'] in flipped])
        else:
            used = {piece.removesuffix('-m') for piece in used}
            all_pieces = [p for p in all_pieces if p['id'] in used]
    return all_pieces


def mirrored(p):
    """The piece flipped left to right, its stem's end and the way it grows flipped with it."""
    w = p['image'].shape[1]
    return {**p, 'id': p['id'] + '-m', 'image': p['image'][:, ::-1].copy(),
            'light': p['light'][:, ::-1].copy(),
            'base': (w - p['base'][0], p['base'][1]), 'angle': math.pi - p['angle']}


def main(name, paths, keep=None):
    px_per_unit = PX_PER_UNIT
    all_pieces = build(name, paths, keep, px_per_unit)
    if keep:
        # As sharp as fits: a first guess from the pieces' area (packed close, about 95% of the
        # atlas is used), then a little less sharp each time they do not fit.
        area = sum((p['image'].shape[0] + PAD) * (p['image'].shape[1] + PAD) for p in all_pieces)
        shrink = min(1.0, math.sqrt(0.95 * ATLAS_WIDTH * MAX_HEIGHT / area))
        while (packed := pack_tight(all_pieces, MAX_HEIGHT) if shrink == 1.0 else None) is None:
            px_per_unit *= min(shrink, 0.98)
            shrink = 1.0
            all_pieces = build(name, paths, keep, px_per_unit)
        atlas, all_pieces = packed
    else:
        atlas = pack(all_pieces)
    if px_per_unit < PX_PER_UNIT:
        print(f'{name}: {px_per_unit:.2f} px per heart unit, to fit {MAX_HEIGHT} px')
    image = Image.fromarray(atlas.round().astype(np.uint8), 'RGBA')
    image.save(f'assets/heart/flowers/{name}.webp', quality=90, alpha_quality=95, method=6)
    if keep:
        light = np.zeros_like(atlas)
        for p in all_pieces:
            h, w = p['light'].shape[:2]
            light[p['at'][1]:p['at'][1] + h, p['at'][0]:p['at'][0] + w] = p['light']
        light_image = Image.fromarray(light.round().astype(np.uint8), 'RGBA')
        light_image.save(f'assets/heart/flowers/{name}-light.webp', quality=90, alpha_quality=95, method=6)
        save_card(image, f'assets/heart/flowers/{name}-card.webp')
        save_card(light_image, f'assets/heart/flowers/{name}-card-light.webp')
    manifest = [
        {
            'id': p['id'],
            'kind': p['kind'],
            'rect': [p['at'][0], p['at'][1], p['image'].shape[1], p['image'].shape[0]],
            'base': [round(p['base'][0], 1), round(p['base'][1], 1)],
            'angle': round(p['angle'], 3),
            'reach': round(p['reach'], 1),
            'bare': round(p['bare'], 1),
            'bloom': round(p['bloom'], 3),
            'size': p['size'],
            'own_sheet': p['own_sheet'],
            'flower': p['flower'],
        }
        for p in sorted(all_pieces, key=lambda p: (KINDS.index(p['kind']), p['sheet'], p['order'], p['id']))
    ]
    with open(f'assets/heart/flowers/{name}.json', 'w', encoding='utf8') as f:
        json.dump(manifest, f, indent=1)
    check = Image.new('RGBA', image.size, (26, 17, 11, 255))
    check.alpha_composite(image)
    draw = ImageDraw.Draw(check)
    colours = {'spray': (255, 80, 80), 'buds': (255, 160, 220), 'leaves': (80, 200, 255),
               'flower': (255, 230, 80)}
    for p in all_pieces:
        bx, by = p['at'][0] + p['base'][0], p['at'][1] + p['base'][1]
        draw.ellipse((bx - 6, by - 6, bx + 6, by + 6), outline=colours[p['kind']], width=3)
        draw.line((bx, by, bx + math.cos(p['angle']) * 40, by + math.sin(p['angle']) * 40),
                  fill=colours[p['kind']], width=3)
        if p['bare'] > 0:  # the bare stem, as the crown tucks it behind the heart
            draw.line((bx, by, bx + math.cos(p['angle']) * p['bare'], by + math.sin(p['angle']) * p['bare']),
                      fill=(255, 255, 255), width=5)
        draw.text((p['at'][0] + 4, p['at'][1] + 4),
                  f"{p['id']} {p['kind']} x{p['scale']:.2f}{' turned' if p.get('turned') else ''}",
                  fill=(255, 255, 255))
    check.convert('RGB').save(f'tmp/{name}-check.png')
    counts = {k: sum(1 for p in all_pieces if p['kind'] == k) for k in KINDS}
    print(f"{name}: {len(all_pieces)} pieces {counts}; atlas {image.size[0]}x{image.size[1]}")


if __name__ == '__main__':
    args = [a for a in sys.argv[2:] if a != '--keep']
    main(sys.argv[1], args, '--keep' in sys.argv)
