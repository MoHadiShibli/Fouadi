"""Composes one of the heart's flower crowns (src/features/heart/crown.ts) from the artwork's
pieces (assets/heart/flowers/NAME.json and .webp, cut by scripts/build-flower-atlas.py), and writes
it to assets/heart/flowers/NAME.crown.json, so the phone only picks what to show.

Many flowers, but little layering: a piece goes in only where it barely covers the pieces already
there; what lies behind the heart does not count, as the heart hides it. Sprays in flower go first,
planted along the heart's upper edge from the top centre outward, each turned outward and leaning
away from the middle but never more than MAX_TILT from upright; then sprigs in bud and leafy sprigs;
then smaller sprigs into the gaps still left. Single flowers on their own were dropped: away from a
stem they floated.

Each piece's bare stem is tucked behind the heart; no piece grows beside a copy of itself, and any
piece may be used mirrored; pieces vary a little in size, and in colour enough to see; the leaves
and buds at the back are a little darker than the flowers in front, so the layers part.

Each placement has an order by which the crown grows with what is held, spread out: the top centre
first, then wherever the crown is barest. A spray also carries a sprig in bud to show at its place
before it flowers.

Usage: python scripts/build-flower-crown.py NAME [--autofill OUT.json]   (e.g. jasmine, rose)
--autofill writes the crown to OUT.json instead of the app's assets, as a starting point for a design
by hand: nothing grows from the vessels' ends, and sprigs leafy right to their stem's end may show
less.

The whole build of a flower, from its two sheets (with their Real-ESRGAN upscales beside them,
scripts/upscale-art.py, where made):
  python scripts/build-flower-atlas.py rose SHEET_A:flowering SHEET_B:buds
  python scripts/build-flower-crown.py rose
  python scripts/build-flower-atlas.py rose SHEET_A:flowering SHEET_B:buds --keep
The crown names pieces by their ids, so the last step can leave out every piece it does not use.
"""
import json
import math
import re
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

from flower_profiles import profile, reach as reach_of

# Each flower's own size, reach down the heart, lean, tilt, rise, overlap and growth order:
# scripts/flower_profiles.py. The showing rule keeps a branch from hiding behind the heart; tilt and
# rise keep one from pointing down, against gravity.

# Room for the crown beyond the heart's own box, in heart units.
ROOM = {'top': 185, 'side': 85}
# The turns tried at each place, about the way out, within the flower's tilt of upright.
TRIES = (0, -0.2, 0.2, -0.4, 0.4, -0.6, 0.6, -0.8, 0.8)
TUCK = 10  # how far a stem's end sits inside the heart's edge at least, so it never shows
BARE_TUCK = 0.85  # how much of a piece's bare stem is tucked behind the heart
# A sprig's, all of it: what shows of it begins at its leaves.
SPRIG_TUCK = 1.0
# Every piece's slight tint: darker by up to LIGHTNESS, warmer or cooler by up to WARMTH, a touch
# greener or rosier by up to GREEN; leaves and sprigs in bud, at the back, darker and cooler still.
LIGHTNESS = 0.2
WARMTH = 0.11
GREEN = 0.04
BACK = {'leaves': (0.86, 0.03), 'buds': (0.92, 0.02)}  # kind -> (lightness, cooling)
# Sizes a place may draw (each place its own, seeded), and the smaller sprigs that fill gaps.
SIZES = (0.9, 1.0, 1.1)
FILL_SIZES = (0.75, 0.65)
# A sprig in bud standing in for a spray, as large as fits: it fills the spray's place early on
# (down to half size, where a flower's sprigs are long beside its sprays, as the rose's are).
STAND_IN_SIZES = (1.25, 1.1, 1.0, 0.8, 0.6, 0.45)
APART = 1.3  # no piece grows within this many of its reaches of a copy of itself
# The surahs at the vessels' ends (the left vessel's fork, the middle vessel's top, the arch's end,
# the right vessel's end and the veins beside it): no piece grows from them in an auto-fill.
VESSEL_ENDS = {1, 2, 5, 12, 32}
# In an auto-fill, a sprig leafy right to its stem's end may show a little less and hide a little
# less of itself.
SPRIG_SHOWING = 0.45
HIDE_SPRIG = 0.08
HIDE = 0.2  # the least share of a piece's reach, from its stem's end, behind the heart
NEAR = 14  # a piece whose showing part comes no nearer than this to another's (heart units) is alone
GROUP = 3  # the most sprays of one other flower side by side in a bouquet ("small groups")
MIX_RADIUS = 520  # the heart's top, about this far from its middle (heart units): a bouquet's runs


def upright(angle, tilt):
    """`angle` (y down, so up is -pi/2) brought within `tilt` of straight up."""
    off = (angle + math.pi / 2 + math.pi) % (2 * math.pi) - math.pi
    return -math.pi / 2 + max(-tilt, min(tilt, off))


def tint(seed, kind):
    """A piece's tint, as multipliers of its red, green and blue (the phone multiplies them in, so
    never brighter): a little darker, warmer or cooler, greener or rosier; darker at the back."""
    rng = np.random.default_rng(seed)
    light = 1 - LIGHTNESS * rng.random()
    warm = WARMTH * (rng.random() * 2 - 1)
    green = GREEN * (rng.random() * 2 - 1)
    back, cool = BACK.get(kind, (1.0, 0.0))
    k = light * back
    return [round(k * min(1.0, 1 + warm - cool), 3), round(k * min(1.0, 1 + green), 3),
            round(k * min(1.0, 1 - warm + cool), 3)]


def flatten(d, steps=10):
    """An SVG path's subpaths as polylines (M, L, H, V, C, Z, absolute and relative)."""
    tokens = re.findall(r'[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?', d)
    polylines, current = [], []
    x = y = 0.0
    command = ''
    at = 0

    def number():
        nonlocal at
        at += 1
        return float(tokens[at - 1])

    while at < len(tokens):
        if re.match(r'[a-zA-Z]', tokens[at]):
            command = tokens[at]
            at += 1
        rel = command.islower()
        ox, oy = (x, y) if rel else (0.0, 0.0)
        c = command.lower()
        if c == 'm':
            if len(current) > 1:
                polylines.append(current)
            x, y = ox + number(), oy + number()
            current = [(x, y)]
            command = 'l' if rel else 'L'
        elif c == 'l':
            x, y = ox + number(), oy + number()
            current.append((x, y))
        elif c == 'h':
            x = ox + number()
            current.append((x, y))
        elif c == 'v':
            y = oy + number()
            current.append((x, y))
        elif c == 'c':
            x1, y1, x2, y2 = ox + number(), oy + number(), ox + number(), oy + number()
            x3, y3 = ox + number(), oy + number()
            x0, y0 = x, y
            for i in range(1, steps + 1):
                t = i / steps
                u = 1 - t
                current.append((u ** 3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3,
                                u ** 3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3))
            x, y = x3, y3
        elif c == 'z':
            if len(current) > 1:
                polylines.append(current)
                x, y = current[0]
            current = [(x, y)]
        else:
            at += 1
    if len(current) > 1:
        polylines.append(current)
    return polylines


def main(name, autofill=None):
    shape = profile(name)
    REACH = {kind: reach_of(name, kind) for kind in ('spray', 'buds', 'leaves', 'flower')}
    UPPER, LEAN, RISE = shape['upper'], shape['lean'], shape['rise']
    OVERLAP, SHOWING, MAX_TILT = shape['overlap'], shape['showing'], math.radians(shape['tilt'])
    geometry = json.load(open('assets/heart/geometry.json', encoding='utf8'))
    vb = geometry['viewBox']
    # The crown's frame, and a working canvas with margin round it, 1 px per heart unit.
    frame = {'x': vb['x'] - ROOM['side'], 'y': vb['y'] - ROOM['top'],
             'width': vb['width'] + 2 * ROOM['side'], 'height': vb['height'] + ROOM['top']}
    margin = 260
    ox, oy = frame['x'] - margin, frame['y'] - margin
    width, height = int(frame['width'] + 2 * margin), int(frame['height'] + 2 * margin)

    heart_image = Image.new('L', (width, height), 0)
    region_image = Image.new('I', (width, height), 0)
    draw = ImageDraw.Draw(heart_image)
    draw_region = ImageDraw.Draw(region_image)
    for number, region in enumerate(geometry['regions'], start=1):
        for path in region['paths']:
            for poly in flatten(path['d']):
                draw.polygon([(px - ox, py - oy) for px, py in poly], fill=255)
                draw_region.polygon([(px - ox, py - oy) for px, py in poly], fill=number)
    regions = np.array(region_image)
    _, (ry, rx) = ndimage.distance_transform_edt(regions == 0, return_indices=True)
    region_at = regions[ry, rx]  # every point's nearest region (its surah)
    heart = np.array(heart_image) > 127
    # The heart as one shape: its seams closed, then grown by its seam stroke, which hides too.
    whole = ndimage.binary_fill_holes(ndimage.binary_closing(heart, iterations=4))
    hides = ndimage.binary_dilation(whole, iterations=3).astype(np.float32)
    inside_frame = np.zeros((height, width), dtype=np.float32)
    inside_frame[margin:margin + int(frame['height']), margin:margin + int(frame['width'])] = 1

    # Where pieces grow from: the heart's upper edge, each point with the way out of the heart.
    edge = whole & ~ndimage.binary_erosion(whole)
    soft = ndimage.gaussian_filter(whole.astype(np.float32), 6)
    gy, gx = np.gradient(soft)
    cx = vb['x'] + vb['width'] / 2 - ox
    top = vb['y'] + vb['height'] * UPPER - oy
    ys, xs = np.nonzero(edge & (np.arange(height)[:, None] < top))
    rank = ys + np.abs(xs - cx) * 0.35
    spots = []
    for i in np.argsort(rank):
        x, y = float(xs[i]), float(ys[i])
        nx, ny = -gx[ys[i], xs[i]], -gy[ys[i], xs[i]]
        norm = math.hypot(nx, ny)
        if norm < 1e-6 or any(math.hypot(x - s['x'], y - s['y']) < 22 for s in spots):
            continue
        if autofill and region_at[ys[i], xs[i]] in VESSEL_ENDS:
            continue  # nothing grows out of a vessel's end
        side = max(-1.0, min(1.0, (x - cx) / (vb['width'] / 2)))
        spots.append({'x': x, 'y': y, 'nx': float(nx / norm), 'ny': float(ny / norm), 'side': side,
                      'rank': float(rank[i])})

    # The pieces, each sized for its kind (1 px per heart unit) in every size a place may draw, and
    # each also mirrored.
    manifest = json.load(open(f'assets/heart/flowers/{name}.json', encoding='utf8'))
    atlas = Image.open(f'assets/heart/flowers/{name}.webp').convert('RGBA')
    shapes = []
    for piece in manifest:
        x, y, w, h = piece['rect']
        # Only the art itself, not its soft shadow, counts as covering.
        alpha = np.array(atlas.crop((x, y, x + w, y + h)).split()[3]).astype(np.float32)
        solid = np.where(alpha > 170, 255, 0).astype(np.uint8)
        own = piece.get('flower', name)
        sizes = SIZES + (FILL_SIZES if piece['kind'] in ('buds', 'leaves') else ())
        sizes += tuple(f for f in STAND_IN_SIZES if f not in sizes) if piece['kind'] == 'buds' else ()
        for size_of in sizes:
            reach = reach_of(name, piece['kind'], own) * piece.get('size', 1.0) * size_of
            habit = profile(own)  # a bouquet's flowers each keep their own tilt and rise
            scale = reach / piece['reach']
            size = (max(1, round(w * scale)), max(1, round(h * scale)))
            for flip in (False, True):
                art = Image.fromarray(solid[:, ::-1] if flip else solid).resize(size, Image.BILINEAR)
                bx = (w - piece['base'][0]) if flip else piece['base'][0]
                shapes.append({'mask': art, 'base': (bx * scale, piece['base'][1] * scale),
                               'angle': (math.pi - piece['angle']) if flip else piece['angle'],
                               'kind': piece['kind'], 'id': piece['id'] + ('-m' if flip else ''),
                               'root': piece['id'], 'size': size_of, 'reach': reach, 'flower': own,
                               'rise': habit['rise'], 'tilt': math.radians(habit['tilt']),
                               'favour': habit.get('favour', {}).get(piece.get('own_sheet', int(piece['id'].split('.')[0])), 1.0),
                               'leafy': piece['kind'] == 'spray' and piece.get('bloom', 1.0) < habit.get('bloom_least', 0.0),
                               'bare': piece.get('bare', 0.0) * scale})

    taken = np.zeros((height, width), dtype=np.float32)

    def footprint(index, bx, by, toward):
        """The piece turned to `toward` with its base at (bx, by): its window and its coverage."""
        shape = shapes[index]
        turn = toward - shape['angle']
        cos, sin = math.cos(turn), math.sin(turn)
        mw, mh = shape['mask'].size
        ubx, uby = shape['base']
        corners = [(u - ubx, v - uby) for u, v in ((0, 0), (mw, 0), (0, mh), (mw, mh))]
        xs_ = [bx + cos * u - sin * v for u, v in corners]
        ys_ = [by + sin * u + cos * v for u, v in corners]
        x0, y0 = max(0, int(min(xs_)) - 1), max(0, int(min(ys_)) - 1)
        x1, y1 = min(width, int(max(xs_)) + 2), min(height, int(max(ys_)) + 2)
        if x1 <= x0 or y1 <= y0:
            return None
        # Canvas to mask: the inverse turn about the base.
        a, b = cos, sin
        d, e = -sin, cos
        c = ubx + a * (x0 - bx) + b * (y0 - by)
        f = uby + d * (x0 - bx) + e * (y0 - by)
        cover = shape['mask'].transform((x1 - x0, y1 - y0), Image.AFFINE, (a, b, c, d, e, f),
                                        resample=Image.BILINEAR)
        return (slice(y0, y1), slice(x0, x1)), np.asarray(cover, dtype=np.float32) / 255

    def judge(index, bx, by, toward, alone=False):
        """Whether the piece may grow there, and how much of it shows; `alone` lets it lie over
        others (a sprig in bud standing in for a spray, never shown with it)."""
        found = footprint(index, bx, by, toward)
        if found is None:
            return None
        window, cover = found
        total = cover.sum()
        if total < 1:
            return None
        if (cover * (1 - inside_frame[window])).sum() > 0.02 * total:
            return None  # it would reach past the crown's frame
        # Its weight must sit above where it grows from: a painted spray arches, so its stem's
        # direction alone does not keep it from hanging down.
        rows = np.arange(window[0].start, window[0].stop, dtype=np.float32)[:, None]
        if (cover * rows).sum() / total > by - shapes[index]['rise'] * shapes[index]['reach']:
            return None
        shows = cover * (1 - hides[window])
        seen = shows.sum()
        sprig = shapes[index]['kind'] in ('buds', 'leaves')
        if seen < (SPRIG_SHOWING if autofill and sprig else SHOWING) * total:
            return None
        over = (shows * taken[window]).sum() / seen
        if over > OVERLAP and not alone:
            return None
        return {'window': window, 'shows': shows, 'seen': seen}

    def stem_hidden(bx, by, toward, tuck, reach, sprig=False):
        """Whether a stem's end at (bx, by), and its first stretch along `toward`, lie behind the
        heart (an end must not come out between two vessels); the stretch at least HIDE of the
        piece's reach, so a sprig shows its stem coming out from behind the heart, never standing on
        a vessel's tip with its stem bare to the end."""
        hide = HIDE_SPRIG if autofill and sprig else HIDE
        for t in np.arange(0, max(4.0, tuck - 4, hide * reach), 3.0):
            x, y = int(round(bx + math.cos(toward) * t)), int(round(by + math.sin(toward) * t))
            if not (0 <= x < width and 0 <= y < height) or hides[y, x] < 0.5:
                return False
        return True

    def near_copy(shape, bx, by, among):
        """Whether a copy of this piece (mirrored or not) already grows near (bx, by)."""
        return any(p['root'] == shape['root'] and
                   math.hypot(p['bx'] - bx, p['by'] - by) < APART * shape['reach'] for p in among)

    def best_at(spot, kinds, alone=False, reach_out=0.0, tries=TRIES, sizes=None, among=()):
        """The piece of `kinds`, in one of `sizes` (the spot's own first), and its turn, that shows
        most at `spot` with no copy of itself among `among` nearby."""
        out = math.atan2(spot['ny'], spot['nx']) + spot['side'] * LEAN
        best = None
        for wanted in sizes or (spot['size'],) + tuple(f for f in SIZES if f != spot['size']):
            for index, shape in enumerate(shapes):
                if shape['kind'] not in kinds or shape['size'] != wanted:
                    continue
                if spot.get('flower') and shape['flower'] != spot['flower']:
                    continue
                if shape['leafy']:  # a spray more leaf than bloom, for a flower whose leaves overwhelm
                    continue
                # Its bare stem behind the heart; a shallower tuck where a deep one would carry
                # its end through a thin vessel and out beside it.
                deep = max(TUCK, (SPRIG_TUCK if shape['kind'] in ('buds', 'leaves') else BARE_TUCK) * shape['bare'])
                for tuck in sorted({deep, max(TUCK, deep / 2), TUCK}, reverse=True):
                    bx = spot['x'] - spot['nx'] * tuck + spot['nx'] * reach_out
                    by = spot['y'] - spot['ny'] * tuck + spot['ny'] * reach_out
                    if near_copy(shape, bx, by, among):
                        continue
                    found_here = False
                    for turn in tries:
                        # Single flowers face any way; branches grow upward.
                        toward = out + turn if shape['kind'] == 'flower' else upright(out + turn, shape['tilt'])
                        if shape['kind'] != 'flower' and not stem_hidden(bx, by, toward, tuck, shape['reach'],
                                                                        shape['kind'] in ('buds', 'leaves')):
                            continue
                        found = judge(index, bx, by, toward, alone)
                        if found:
                            found_here = True
                            found['score'] = found['seen'] * shape['favour']
                            if best is None or found['score'] > best[1]['score']:
                                best = ((index, bx, by, toward), found)
                    if found_here:
                        break
            if best is not None:
                return best
        return best

    placed = []
    stand_ins = []  # the sprigs in bud standing in for sprays, kept apart among themselves

    def plant(spot, kinds, sizes=None, fallback=True):
        """The piece of `kinds` that shows most at `spot` without lying over others, planted; in a
        bouquet, of the spot's flower, or else (with `fallback`) of jasmine."""
        best = best_at(spot, kinds, sizes=sizes, among=placed)
        if best is None and fallback and spot.get('flower') not in (None, 'jasmine'):
            best = best_at({**spot, 'flower': 'jasmine'}, kinds, sizes=sizes, among=placed)
        if best is None:
            return None
        (index, bx, by, toward), found = best
        window = found['window']
        taken[window] = np.maximum(taken[window], found['shows'])
        shape = shapes[index]
        return {'piece': index, 'x': float(bx + ox), 'y': float(by + oy), 'toward': float(toward),
                'reach': round(shape['reach'], 1), 'rank': spot['rank'], 'kind': shape['kind'],
                'root': shape['root'], 'bx': bx, 'by': by, 'window': window,
                'shows': found['shows']}

    # Each place draws its own size, the same from build to build.
    rng = np.random.default_rng(sum(map(ord, name)))
    for spot in spots:
        spot['size'] = SIZES[int(rng.integers(len(SIZES)))]
    # A bouquet's places, along the heart's top from left to right, take their flowers in runs.
    mix = shape.get('mix')
    if mix:
        heart_cy = vb['y'] + vb['height'] / 2 - oy
        along = sorted(spots, key=lambda s: math.atan2(s['y'] - heart_cy, s['x'] - cx))
        lengths, chances = mix['others']
        # How far along the top a place is: its angle about the heart's middle, as an arc of the
        # top's usual distance from there (so vessels standing up do not stretch it).
        angle = [math.atan2(s['y'] - heart_cy, s['x'] - cx) for s in along]
        arc = [(a - angle[0]) * MIX_RADIUS for a in angle]
        start = float(rng.uniform(0, mix['jasmine'][1]))  # where along the first run the top begins
        runs, turn = [], 0
        while sum(r[1] for r in runs) < arc[-1] + start + 1:
            runs.append(('jasmine', float(rng.uniform(*mix['jasmine']))))
            runs.append((mix['flowers'][turn % len(mix['flowers'])], float(rng.choice(lengths, p=chances))))
            turn += 1
        r, used = 0, 0.0
        for s, at in zip(along, arc):
            while at + start > used + runs[r][1]:
                used += runs[r][1]
                r += 1
            s['flower'] = runs[r][0]
            s['run'] = r
    # Sprays first, then sprigs in bud and leafy sprigs, then smaller sprigs into the gaps left. In a
    # bouquet the other flowers' places plant first, the larger ones needing the room, and jasmine
    # grows round them (without, the jasmine filled almost every place).
    in_turn = sorted(spots, key=lambda s: s.get('flower') == 'jasmine')
    in_group = {}  # sprays planted in each run of a bouquet: a group is at most GROUP sprays
    for spot in in_turn:
        run = spot.get('run')
        if spot.get('flower') not in (None, 'jasmine') and in_group.get(run, 0) >= GROUP:
            spot = {**spot, 'flower': 'jasmine'}
        planted = plant(spot, {'spray'}, fallback=False)
        if planted and run is not None and spot['flower'] != 'jasmine':
            in_group[run] = in_group.get(run, 0) + 1
        if planted:
            # Its sprig in bud, shown at its place before it flowers: the one, turned its own way,
            # that shows most there, and not beside a copy of itself standing in nearby.
            bud_spot = {**spot, 'flower': shapes[planted['piece']]['flower']} if spot.get('flower') else spot
            bud = best_at(bud_spot, {'buds'}, alone=True, among=stand_ins, sizes=STAND_IN_SIZES)
            if bud:
                (index, bbx, bby, toward), _ = bud
                # Its own stem's end, tucked for its own stem (drawn from the spray's, its bare stem
                # stuck out).
                planted['bud'] = {'piece': shapes[index]['id'], 'reach': round(shapes[index]['reach'], 1),
                                  'toward': round(float(toward), 3),
                                  'x': round(float(bbx + ox), 1), 'y': round(float(bby + oy), 1)}
                stand_ins.append({'root': shapes[index]['root'], 'bx': bbx, 'by': bby})
            placed.append(planted)
    sprigs = set(shape.get('sprigs', ('buds', 'leaves')))
    for spot in in_turn:
        planted = plant(spot, sprigs)
        if planted:
            placed.append(planted)
    for spot in in_turn if shape.get('fill', True) else ():
        planted = plant(spot, sprigs, sizes=FILL_SIZES)
        if planted:
            placed.append(planted)

    # No piece stands apart from the rest: one whose showing part comes nowhere near another's goes,
    # until none is left.
    def loners():
        total = np.zeros((height, width), dtype=np.float32)
        for p in placed:
            total[p['window']] += p['shows']
        alone = []
        for i, p in enumerate(placed):
            ys, xs = p['window']
            pad = NEAR
            y0, y1 = max(0, ys.start - pad), min(height, ys.stop + pad)
            x0, x1 = max(0, xs.start - pad), min(width, xs.stop + pad)
            own = np.zeros((y1 - y0, x1 - x0), dtype=np.float32)
            own[ys.start - y0:ys.stop - y0, xs.start - x0:xs.stop - x0] = p['shows']
            others = total[y0:y1, x0:x1] - own
            reach = ndimage.binary_dilation(own > 0.3, structure=np.ones((3, 3)), iterations=NEAR)
            if not (reach & (others > 0.3)).any():
                alone.append(i)
        return alone

    while True:
        alone = loners()
        if not alone:
            break
        for i in reversed(alone):
            print('  alone, left out:', shapes[placed[i]['piece']]['id'], 'at', round(placed[i]['x']), round(placed[i]['y']))
            del placed[i]

    # Growth order, by the flower's habit. 'spread': the top centre first, then each next piece
    # wherever the crown is barest, so a crown only partly grown spans the heart's whole top.
    # 'centre': from the top centre outward. 'cascade': from the top down, the two sides in turn.
    if shape['order'] == 'centre':
        order = sorted(range(len(placed)), key=lambda i: placed[i]['rank'])
    elif shape['order'] == 'cascade':
        mid = vb['x'] + vb['width'] / 2
        left = sorted((i for i, p in enumerate(placed) if p['x'] < mid), key=lambda i: placed[i]['y'])
        right = sorted((i for i, p in enumerate(placed) if p['x'] >= mid), key=lambda i: placed[i]['y'])
        order = [i for pair in zip(left, right) for i in pair]
        order += left[len(right):] + right[len(left):]
    else:
        order = [min(range(len(placed)), key=lambda i: placed[i]['rank'])]
        nearest = [math.hypot(p['x'] - placed[order[0]]['x'], p['y'] - placed[order[0]]['y'])
                   for p in placed]
        while len(order) < len(placed):
            nxt = max((i for i in range(len(placed)) if i not in order),
                      key=lambda i: (nearest[i], -placed[i]['rank']))
            order.append(nxt)
            for i, p in enumerate(placed):
                nearest[i] = min(nearest[i],
                                 math.hypot(p['x'] - placed[nxt]['x'], p['y'] - placed[nxt]['y']))
    for position, i in enumerate(order):
        placed[i]['order'] = position
    # Drawn leaves and buds at the back, sprays in the middle, single flowers in front.
    layer = {'leaves': 0, 'buds': 1, 'spray': 2, 'flower': 3}
    placed.sort(key=lambda p: (layer[p['kind']], -p['rank']))
    out = {
        'atlas': name,
        'viewBox': frame,
        'placements': [
            {
                'order': p['order'],
                'kind': p['kind'],
                'piece': shapes[p['piece']]['id'],
                'x': round(p['x'], 1),
                'y': round(p['y'], 1),
                'toward': round(p['toward'], 3),
                'reach': p['reach'],
                'tint': tint(p['order'] * 7919 + sum(map(ord, name)), p['kind']),
                **({'bud': p['bud']} if 'bud' in p else {}),
            }
            for p in placed
        ],
    }
    with open(autofill or f'assets/heart/flowers/{name}.crown.json', 'w', encoding='utf8') as f:
        json.dump(out, f, indent=1)
        f.write('\n')
    counts = {k: sum(1 for p in placed if p['kind'] == k) for k in layer}
    covered = taken.sum()
    print(f'{len(placed)} placements {counts}; {len(spots)} places on the edge; crown area {covered:.0f}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[3] if len(sys.argv) > 3 and sys.argv[2] == '--autofill' else None)
