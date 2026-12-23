"""Remove only hollow rectangular artifacts from the pinned V4 colour layers.

Palette entry 14 also carries real Qur'anic ink. Hiding that whole palette entry
erases letters and marks. Instead, remove pairs of opposite-winding, nested
rectangular contours forming thin empty boxes, preserving every other source
curve and every original glyph. Only entry-14 references use the cleaned copies.
"""
from array import array
from copy import copy
from io import BytesIO

from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates
from fontTools.ttLib.tables.ttProgram import Program


def contours(glyph, glyf):
    coordinates, ends, flags = glyph.getCoordinates(glyf)
    result = []
    start = 0
    for end in ends:
        result.append((list(coordinates[start:end + 1]), list(flags[start:end + 1])))
        start = end + 1
    return result


def rectangle(part):
    points, flags = part
    if len(points) != 4 or not all(flag & 1 for flag in flags):
        return None
    xs = sorted({x for x, _ in points})
    ys = sorted({y for _, y in points})
    if len(xs) != 2 or len(ys) != 2 or len(set(points)) != 4:
        return None
    if any(a[0] != b[0] and a[1] != b[1]
           for a, b in zip(points, points[1:] + points[:1])):
        return None
    winding = sum(a[0] * b[1] - b[0] * a[1]
                  for a, b in zip(points, points[1:] + points[:1]))
    return xs[0], ys[0], xs[1], ys[1], winding


def hollow_boxes(parts, units_per_em):
    """Indices of paired thin rectangular rims, not standalone rectangular ink."""
    rectangles = [(index, rectangle(part)) for index, part in enumerate(parts)]
    rectangles = [(index, box) for index, box in rectangles if box is not None]
    removed = set()
    max_rim = units_per_em * 0.03
    for outer_index, outer in rectangles:
        if outer_index in removed:
            continue
        for inner_index, inner in rectangles:
            if inner_index == outer_index or inner_index in removed or outer[4] * inner[4] >= 0:
                continue
            margins = (inner[0] - outer[0], inner[1] - outer[1],
                       outer[2] - inner[2], outer[3] - inner[3])
            if (all(0 < margin <= max_rim for margin in margins)
                    and inner[2] - inner[0] >= units_per_em * 0.04
                    and inner[3] - inner[1] >= units_per_em * 0.04):
                removed.update((outer_index, inner_index))
                break
    return removed


def make_glyph(parts):
    glyph = Glyph()
    glyph.numberOfContours = len(parts)
    glyph.program = Program()
    glyph.program.fromBytecode([])
    if not parts:
        return glyph
    coordinates, flags, ends = [], [], []
    for points, point_flags in parts:
        coordinates.extend(points)
        flags.extend(point_flags)
        ends.append(len(coordinates) - 1)
    glyph.coordinates = GlyphCoordinates(coordinates)
    glyph.flags = array('B', flags)
    glyph.endPtsOfContours = ends
    return glyph


def clean_font(source):
    """TTF bytes with only the source's thin hollow-box contours removed."""
    with TTFont(source, recalcTimestamp=False) as font:
        if 'COLR' not in font or font['COLR'].version != 0:
            raise ValueError('Expected the pinned V4 COLRv0 font')
        glyf = font['glyf']
        order = list(font.getGlyphOrder())
        replacements = {}
        for layers in font['COLR'].ColorLayers.values():
            for layer in layers:
                if layer.colorID != 14 or layer.name in replacements:
                    continue
                original = glyf[layer.name]
                parts = contours(original, glyf)
                removed = hollow_boxes(parts, font['head'].unitsPerEm)
                if not removed:
                    replacements[layer.name] = layer.name
                    continue
                name = f'{layer.name}.withoutBoxes'
                if name in glyf:
                    raise ValueError('V4 font was already cleaned')
                cleaned = make_glyph([part for index, part in enumerate(parts) if index not in removed])
                cleaned.recalcBounds(glyf)
                glyf[name] = cleaned
                font['hmtx'][name] = (font['hmtx'][layer.name][0], getattr(cleaned, 'xMin', 0))
                order.append(name)
                replacements[layer.name] = name
        for glyph, layers in list(font['COLR'].ColorLayers.items()):
            updated = []
            for layer in layers:
                record = copy(layer)
                if record.colorID == 14:
                    record.name = replacements[record.name]
                updated.append(record)
            font['COLR'].ColorLayers[glyph] = updated
        font.setGlyphOrder(order)
        font.flavor = None
        output = BytesIO()
        font.save(output)
        return output.getvalue()
