"""Exact outline layers for the IndoPak font's four mixed-colour PUA ligatures.

The quoted text and rule come from the pinned quran.com full-verse tajweed data.
The outlines are the pinned QuranWBW v4.2.1-WL font's own coordinates; no other
print's outlines, dimensions or bounding boxes are transferred to this font.

F664/F665 contain noon + thaa + final yaa. Their connected body is split at the
thaa-to-yaa join, between existing on-curve points (941,335) and (709,171).
Both new paths retain every original curve and add only opposite copies of that
internal edge, so their union is the original contour. The final yaa, dagger
alef, the noon's sukun and (F665's) madd stay in foreground; only the noon/thaa
bodies and dots get the source's ikhafa colour. F666's initial thaa body/dots
are coloured while its damma stays in foreground. F667's explicitly tagged
madd/dagger alef are already separate original contours.

The original glyphs, their advances and all shaping tables remain untouched.
COLRv0 layers use 0xFFFF for dynamic foreground. A separate plain face is still
used when tajweed is off. This file is loaded by mushaf_fonts.py, including when
Python runs in isolated mode. Tests: python -I scripts/content/test_indopak_tajweed_font.py
"""
from array import array
from io import BytesIO
import re

from fontTools.colorLib.builder import buildCOLR, buildCPAL
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates
from fontTools.ttLib.tables.ttProgram import Program


# Entries 0/13 are reserved for foreground by the shared palette loader.
# The rule colours match src/quran/mushaf/tajweed.ts, the one scheme every print shares
# (the 1441 print's): ikhafa's nasal letter green (#09B000 light, #26B55D dark), the
# obligatory madd orange-red (#F40000, #FF5E8E). The app writes the scheme's current
# colours over entries 1 and 2 when it loads the face (src/features/mushaf/pageFonts.ts). The first entry is unused because
# monochrome contours use COLR's foreground sentinel instead. F666 colours its thaa,
# the letter after ikhafa's noon, which that scheme leaves in ink: one glyph, kept.
PALETTES = (
    ((0, 0, 0, 1), (9 / 255, 176 / 255, 0, 1), (244 / 255, 0, 0, 1)),
    ((1, 1, 1, 1), (38 / 255, 181 / 255, 93 / 255, 1), (1, 94 / 255, 142 / 255, 1)),
)
TARGETS = frozenset((0xF664, 0xF665, 0xF666, 0xF667))
FOREGROUND = 0xFFFF
# Initial Android captures lost ayah-marker PUA glyphs, while later shapes
# restored them; the native cause is not established. These compatibility
# records keep all private-use ink on an explicit foreground layer path, using
# the exact original glyf outlines. The four sourced tajweed records replace
# these defaults below. No additional outlines are introduced.
def foreground_pua(font):
    return {name for codepoint, name in font.getBestCmap().items()
            if 0xE000 <= codepoint <= 0xF8FF}


def contours(glyph, glyf):
    """Independent original contours, preserving point order and quadratic flags."""
    coordinates, ends, flags = glyph.getCoordinates(glyf)
    result = []
    start = 0
    for end in ends:
        result.append((list(coordinates[start:end + 1]), list(flags[start:end + 1])))
        start = end + 1
    return result


def make_glyph(parts):
    """A layer from original contours; do not run outline simplification/union."""
    glyph = Glyph()
    coordinates = []
    flags = []
    ends = []
    for points, point_flags in parts:
        coordinates.extend(points)
        flags.extend(point_flags)
        ends.append(len(coordinates) - 1)
    glyph.numberOfContours = len(ends)
    glyph.coordinates = GlyphCoordinates(coordinates)
    glyph.flags = array('B', flags)
    glyph.endPtsOfContours = ends
    glyph.program = Program()
    glyph.program.fromBytecode([])
    return glyph


def split_join(contour):
    """Final yaa / noon-thaa, partitioned along the original connected stroke."""
    points, flags = contour
    # A consciously updated source font must be inspected again: never apply
    # these point indices to a changed outline merely because its name matches.
    if (len(points) != 69 or points[12] != (941, 335)
            or points[41] != (709, 171) or flags[12] != 1 or flags[41] != 1):
        raise ValueError('IndoPak thaa/yaa join changed; inspect the pinned outline')
    yaa = (points[12:42], flags[12:42])
    noon_thaa = (points[41:] + points[:13], flags[41:] + flags[:13])
    return yaa, noon_thaa


def layers_for(codepoint, original):
    """Foreground and rule contours, numbered in the original pinned glyph."""
    if codepoint in (0xF664, 0xF665):
        body = 2 if codepoint == 0xF664 else 3
        expected = 6 if codepoint == 0xF664 else 7
        if len(original) != expected:
            raise ValueError(f'IndoPak U+{codepoint:04X} contours changed')
        yaa, noon_thaa = split_join(original[body])
        # The source tags only the bases «نث», not an attached sukun. F665
        # additionally carries a madd, also outside that explicit ikhafa span.
        # Dots are part of the letter outlines; vowel/pause signs are not.
        plain_indices = (0, 1) if codepoint == 0xF664 else (0, 1, 2)
        foreground = [original[index] for index in plain_indices] + [yaa]
        coloured = [noon_thaa] + [
            part for index, part in enumerate(original)
            if index != body and index not in plain_indices
        ]
        return foreground, coloured, 1
    coloured_indices = (
        (10, 11, 12, 13) if codepoint == 0xF666 else (1, 2)
    )
    expected = 14 if codepoint == 0xF666 else 7
    if len(original) != expected:
        raise ValueError(f'IndoPak U+{codepoint:04X} contours changed')
    return (
        [part for index, part in enumerate(original) if index not in coloured_indices],
        [original[index] for index in coloured_indices],
        1 if codepoint == 0xF666 else 2,
    )


def build_font(source):
    """Add exact COLRv0 layers; source bytes and original glyph outlines are kept."""
    with TTFont(source, recalcTimestamp=False) as font:
        if 'COLR' in font or 'CPAL' in font:
            raise ValueError('Expected the pinned monochrome IndoPak font')
        cmap = font.getBestCmap()
        glyf = font['glyf']
        # glyf.__setitem__ also extends its own order, so work on a copy.
        order = list(font.getGlyphOrder())
        colour_layers = {
            name: [(name, FOREGROUND)] for name in sorted(foreground_pua(font))
        }
        for codepoint in sorted(TARGETS):
            name = cmap[codepoint]
            original = glyf[name]
            if original.isComposite() or original.program.getBytecode():
                raise ValueError(f'{name} is no longer a simple unhinted outline')
            foreground, coloured, palette_index = layers_for(
                codepoint, contours(original, glyf))
            plain_name, colour_name = f'{name}.foreground', f'{name}.tajweed'
            for layer_name, parts in ((plain_name, foreground), (colour_name, coloured)):
                layer = make_glyph(parts)
                layer.recalcBounds(glyf)
                glyf[layer_name] = layer
                # Keep the layer at the original coordinate origin. Copying the
                # base LSB would shift a layer whose leftmost contour differs.
                font['hmtx'][layer_name] = (font['hmtx'][name][0], layer.xMin)
                order.append(layer_name)
            colour_layers[name] = [(plain_name, FOREGROUND), (colour_name, palette_index)]
        font.setGlyphOrder(order)
        font['COLR'] = buildCOLR(colour_layers, version=0, glyphMap=font.getReverseGlyphMap())
        font['CPAL'] = buildCPAL(PALETTES)
        font.flavor = None
        output = BytesIO()
        font.save(output)
        return output.getvalue()


def validate_contexts(read_json):
    """Prove every occurrence in both prints still carries the selected rule.

    read_json checks each file's SHA pin before parsing. This validation is done
    even on a cached font build, so a changed annotation cannot leave a stale
    embedded rule silently active in another context.
    """
    by_print = []
    for mushaf in (6, 7):
        occurrences = {}
        for surah in range(1, 115):
            layout = read_json(f'qdc/m{mushaf}/{surah:03}.json')
            needed = {}
            for verse in layout['verses']:
                found = [ord(char) for word in verse['words'] for char in word[4]
                         if ord(char) in TARGETS]
                if found:
                    needed[verse['key']] = found
                    for codepoint in found:
                        occurrences[(verse['key'], codepoint)] = (
                            occurrences.get((verse['key'], codepoint), 0) + 1)
            if not needed:
                continue
            rules = {verse['key']: verse['text'] for verse in
                     read_json(f'qdc/tajweed-verses/{surah:03}.json')['verses']}
            for key, codepoints in needed.items():
                markup = rules[key]
                expected = {
                    'noon_thaa': sum(cp in (0xF664, 0xF665) for cp in codepoints),
                    'initial_thaa': codepoints.count(0xF666),
                    'madd': codepoints.count(0xF667),
                }
                patterns = {
                    'noon_thaa': r'<tajweed class=ikhafa>نث</tajweed>',
                    'initial_thaa': r'<tajweed class=ikhafa>ن ث</tajweed>',
                    'madd': r'<tajweed class=madda_obligatory>ــٰٓ</tajweed>',
                }
                for name, count in expected.items():
                    if len(re.findall(patterns[name], markup)) < count:
                        raise ValueError(f'{key}: IndoPak embedded {name} rule changed')
        by_print.append(occurrences)
    if by_print[0] != by_print[1] or {cp for _, cp in by_print[0]} != TARGETS:
        raise ValueError('The two IndoPak prints no longer share the same PUA contexts')
    return by_print[0]
