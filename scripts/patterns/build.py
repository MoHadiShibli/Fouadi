"""Builds the app's patterns (docs/patterns.md) from their rules: Inlay's door (door.py) and Stone's
twelve-fold field (stone.py).

Writes:
  assets/patterns/corner-{door,field}@{2,3}x.webp
      The page's corner: a square CORNER dp on a side, anchored at the screen's top-right corner.
      The pattern shows at half strength in the corner and fades to nothing REACH dp from it.
  src/ui/patternCells.ts
      Each pattern's lines as one lattice cell (segments and two lattice vectors, in units, y down).
      The app repeats the cell over a hero of any size (src/ui/patternLines.ts).

Run from the project: python scripts/patterns/build.py
Needs Python with shapely, numpy and pillow, and node (renders with @resvg/resvg-js).
"""
import math
import os
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image
from shapely.geometry import LineString, box
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE)
import door  # noqa: E402
import stone  # noqa: E402
from pattern import build, tiling  # noqa: E402

# The mocks were drawn in px on a phone that shows 2.8125 px to the dp (1080 px across at density
# 450, so 384 dp); each placement below is those px in dp.
DP = 450 / 160
REACH = 1.1 * 1080 / DP  # the corner pattern fades to nothing this far from the corner
CORNER = math.ceil(REACH)
PEAK = 0.5
DOOR_UNIT = 420 / DP  # the decagon's apothem
DOOR_CENTRE = (120 / DP, 110 / DP)  # a rosette's centre, from the screen's right edge and top
FIELD_UNIT = 190 * 2.625 / DP / 4.732  # the field repeats every 498.75 px; a star sits in the corner itself


def render(svg):
    with tempfile.TemporaryDirectory() as tmp:
        src, out = os.path.join(tmp, 'in.svg'), os.path.join(tmp, 'out.png')
        with open(src, 'w', encoding='utf-8') as f:
            f.write(svg)
        subprocess.run(['node', os.path.join(HERE, 'topng.cjs'), src, out], check=True, cwd=ROOT)
        return np.asarray(Image.open(out).convert('RGB'))


def corner(name, scale):
    size = round(CORNER * scale)
    if name == 'door':
        x, y = DOOR_CENTRE
        svg = door.door_svg(size, size, DOOR_UNIT * scale, (size - x * scale, y * scale))
    else:
        svg = stone.field_svg(size, size, FIELD_UNIT * scale, (size, 0))
    rgb = render(svg)
    yy, xx = np.mgrid[0:size, 0:size]
    reach = np.hypot(size - xx, yy) / scale / REACH
    alpha = PEAK * np.clip(1 - reach, 0, 1) ** 1.5
    return Image.fromarray(np.dstack([rgb, np.round(alpha * 255).astype(np.uint8)]), 'RGBA')


def field_cell():
    """The field's lines whose midpoints fall in one lattice cell: with their translates by the
    lattice they are the whole network (checked below)."""
    _, u, v = tiling('4612')
    network = build('4612', 70, span=5)[2]
    det = u[0] * v[1] - u[1] * v[0]
    shift = 0.0123  # no midpoint lies on the cell's edge, so each segment falls in exactly one cell
    segs = []
    for line in network.geoms:
        pts = list(line.coords)
        for p, q in zip(pts, pts[1:]):
            mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
            s, t = (v[1] * mx - v[0] * my) / det, (-u[1] * mx + u[0] * my) / det
            if math.floor(s - shift) == 0 and math.floor(t - shift) == 0:
                segs.append((p, q))
    tiled = unary_union([LineString([(p[0] + i * u[0] + j * v[0], p[1] + i * u[1] + j * v[1]),
                                      (q[0] + i * u[0] + j * v[0], q[1] + i * u[1] + j * v[1])])
                         for i in range(-4, 5) for j in range(-4, 5) for p, q in segs])
    window = box(-6, -6, 6, 6)
    a, b = tiled.intersection(window), network.intersection(window)
    # each within a micro-unit of the other: nothing missing, nothing extra
    assert a.buffer(1e-6).contains(b) and b.buffer(1e-6).contains(a), 'the cell does not tile the field'
    return u, v, segs


def door_cell():
    """The door's lines as drawn per rosette: the rosette, and the bowtie above it."""
    segs = list(door.ROSETTE) + [((p[0], p[1] + door.H_BOW), (q[0], q[1] + door.H_BOW)) for p, q in door.BOWTIE]
    flip = lambda p: (p[0], -p[1])  # door.py counts y upwards; the screen counts it down
    return flip(door.A), flip(door.B), [(flip(p), flip(q)) for p, q in segs]


def cell_ts(name, a, b, segs):
    reach = max(math.hypot(*p) for s in segs for p in s)
    flat = ', '.join(f'{c:.5f}'.rstrip('0').rstrip('.') for p, q in segs for c in (*p, *q))
    vec = lambda p: f'[{p[0]:.6f}, {p[1]:.6f}]'
    return (f'  {name}: {{\n    a: {vec(a)},\n    b: {vec(b)},\n    reach: {reach:.4f},\n'
            f'    segments: [{flat}],\n  }},\n')


def main():
    out_dir = os.path.join(ROOT, 'assets', 'patterns')
    os.makedirs(out_dir, exist_ok=True)
    for name in ('door', 'field'):
        for scale in (2, 3):
            corner(name, scale).save(os.path.join(out_dir, f'corner-{name}@{scale}x.webp'), 'WEBP',
                                     quality=92, method=6)
            print('corner', name, f'@{scale}x')
    ts = ('// Generated by scripts/patterns/build.py from the patterns\' rules (docs/patterns.md). Do not edit.\n\n'
          'export type PatternName = \'door\' | \'field\';\n\n'
          '/** One lattice cell of a pattern\'s lines, in units (y down): the cell repeats at i·a + j·b. */\n'
          'export interface PatternCell {\n'
          '  readonly a: readonly [number, number];\n'
          '  readonly b: readonly [number, number];\n'
          '  /** No segment reaches farther than this from the cell\'s origin. */\n'
          '  readonly reach: number;\n'
          '  /** x1, y1, x2, y2 for each segment. */\n'
          '  readonly segments: readonly number[];\n'
          '}\n\n'
          f'/** The page\'s corner image is this many dp on a side (anchored at the top-right corner). */\n'
          f'export const CORNER_SIZE = {CORNER};\n\n'
          '/**\n'
          ' * Where each pattern\'s lattice lies on the page, as the corner image draws it: the unit in dp,\n'
          ' * and a lattice point\'s distance from the page\'s right edge and top. Faint lines anywhere on the\n'
          ' * page use it, so they line up with the corner.\n'
          ' */\n'
          'export const PAGE_LATTICE: Readonly<\n'
          '  Record<PatternName, { readonly unit: number; readonly right: number; readonly top: number }>\n'
          '> = {\n'
          f'  door: {{ unit: {DOOR_UNIT:.4f}, right: {DOOR_CENTRE[0]:.4f}, top: {DOOR_CENTRE[1]:.4f} }},\n'
          f'  field: {{ unit: {FIELD_UNIT:.4f}, right: 0, top: 0 }},\n'
          '};\n\n'
          'export const PATTERN_CELLS: Readonly<Record<PatternName, PatternCell>> = {\n'
          + cell_ts('door', *door_cell()) + cell_ts('field', *field_cell())
          + '};\n')
    target = os.path.join(ROOT, 'src', 'ui', 'patternCells.ts')
    with open(target, 'w', encoding='utf-8', newline='\n') as f:
        f.write(ts)
    subprocess.run(['npx', 'prettier', '--write', target], check=True, cwd=ROOT, shell=os.name == 'nt')
    print('src/ui/patternCells.ts')


if __name__ == '__main__':
    main()
