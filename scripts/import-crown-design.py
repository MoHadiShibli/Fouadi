"""Brings a crown designed by hand into the app.

A design is one JSON document for one style: every piece placed, with its flower, its piece
(sheet.piece, as scripts/flower_profiles.py's SHEETS number them), where its stem's end is and the
way and length it reaches (heart units), whether it is flipped, its stage (0 before anything is
held, 4 at the whole Qur'an) and the stage it leaves at, its place in the order, its layer, and its
tint (lightness, warm and green).

Writes assets/heart/flowers/STYLE.crown.json ("designed": the app shows it as it was designed,
src/features/heart/crown.ts), then builds that style's atlas of the pieces it uses, a flipped one
flipped (scripts/build-flower-atlas.py).

Usage: python scripts/import-crown-design.py DESIGN.json [...]
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))
sys.path.insert(0, HERE)
from flower_profiles import MIXED, SHEETS, sheets_of  # noqa: E402


def tint(p):
    """The workshop's colour sliders as the app multiplies them in: never brighter than painted."""
    light, warm, green = p.get('light', 1.0), p.get('warm', 0.0), p.get('green', 0.0)
    return [round(light * min(1.0, 1 + warm), 3), round(light * min(1.0, 1 + green), 3),
            round(light * min(1.0, 1 - warm), 3)]


def arrival(p, pieces):
    """As crown.ts: at once for the first stage, else one by one in their order through the stretch."""
    if p['from'] == 0:
        return 0.0
    same = sorted((q for q in pieces if q['from'] == p['from']), key=lambda q: q['seq'])
    return (p['from'] - 1) / 4 + (same.index(p) + 1) / len(same) * 0.25


def main(path):
    design = json.load(open(path, encoding='utf8'))
    style = design['style']
    # A piece's sheet in the style's atlas: in a bouquet, after the sheets of the flowers before it.
    offset, at = {}, 0
    for flower in (MIXED if style == 'bouquet' else (style,)):
        offset[flower] = at
        at += len(SHEETS[flower])
    pieces = design['pieces']
    order = {id(p): rank for rank, p in enumerate(sorted(pieces, key=lambda p: (arrival(p, pieces), p['seq'])))}
    geometry = json.load(open(os.path.join(ROOT, 'assets/heart/geometry.json'), encoding='utf8'))
    vb = geometry['viewBox']
    placements = []
    for p in sorted(pieces, key=lambda p: p['z']):
        sheet, number = p['piece'].split('.')
        piece = f"{offset[p['flower']] + int(sheet)}.{number}" + ('-m' if p['mirrored'] else '')
        placements.append({
            'order': order[id(p)], 'kind': p['kind'], 'piece': piece,
            'x': round(p['x'], 1), 'y': round(p['y'], 1), 'toward': round(p['toward'], 4),
            'reach': round(p['reach'], 1), 'tint': tint(p),
            'from': p['from'], 'until': p.get('until'), 'seq': p['seq'], 'z': p['z'],
        })
    out = {
        'atlas': style,
        'designed': True,
        'viewBox': {'x': vb['x'] - 85, 'y': vb['y'] - 185, 'width': vb['width'] + 170, 'height': vb['height'] + 185},
        'placements': placements,
    }
    with open(os.path.join(ROOT, f'assets/heart/flowers/{style}.crown.json'), 'w', encoding='utf8', newline='\n') as f:
        json.dump(out, f, indent=1)
        f.write('\n')
    stages = [sum(1 for p in pieces if p['from'] <= k and (p.get('until') is None or p['until'] > k)) for k in range(5)]
    print(f'{style}: {len(placements)} pieces, showing by stage {stages}')
    subprocess.run(['python', os.path.join(HERE, 'build-flower-atlas.py'), style, *sheets_of(style), '--keep'],
                   check=True, cwd=ROOT)


if __name__ == '__main__':
    for design in sys.argv[1:]:
        main(design)
