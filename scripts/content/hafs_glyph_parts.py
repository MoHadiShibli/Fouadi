"""Original-outline pieces for mixed-colour ligatures of pinned KFGQPC Hafs v18.

The app shapes the unmodified text with the original font, then colours these
pieces at the positions returned by that shaping. Logical characters come from
the font's own cmap/GSUB, and colour choices still come from the pinned full-verse
annotation. This file neither substitutes Quran text nor changes font features.

Most pieces are complete original contours. Seven connected bodies are divided
at their visible letter joins, using existing on-curve points. Each division
keeps every source curve and introduces only an internal edge twice in opposite
directions. Counter-contours remain with their original exterior.

Build: python -I scripts/content/hafs_glyph_parts.py
Test: python -I scripts/content/test_hafs_glyph_parts.py
"""
from collections import Counter
import hashlib
import json
from pathlib import Path
import runpy

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont


ROOT = Path(__file__).resolve().parents[2]
SOURCE = 'fonts/hafs/UthmanicHafs1Ver18.ttf'
INSPECTED_SHA256 = 'a0636e68e375af9552470d67773936f54d536e6586ce2608311b2fe7f9cbec3a'
OUT = ROOT / 'src/content/mushaf/hafsGlyphLayers.json'
HERE = Path(__file__).resolve().parent
GEOMETRY = runpy.run_path(str(HERE / 'indopak_tajweed_font.py'))
SEMANTICS = runpy.run_path(str(HERE / 'glyph_semantics.py'))['glyph_semantics']

# gid: (original contour, first/second on-curve vertex). The first piece follows
# the original contour from first to second; the second follows the remainder.
# The cut is always in a connecting stroke, not across a counter or white space.
CUTS = {
    607: (0, 18, 51),   # ba + connecting tatweel / following alef
    300: (1, 28, 63),   # first lam / remaining lam and haa (Allah ligature)
    581: (1, 0, 56),    # lam stem and lower bowl / crossing alef diagonal
    914: (0, 14, 145),  # seen-jeem / final dal
    921: (0, 24, 105),  # kaaf / final ayn and its following alef
    922: (14, 17, 54),  # fa / following alef-wasla
    923: (2, 14, 145),  # seen-jeem / final dal
}
# A tatweel is a separate logical input in this ligature. Its baseline carrier
# must stay plain when the source colours only ba. Divide the ba's right-hand
# head from that carrier at a second join, inside the first piece above.
EXTRA_CUTS = {607: (0, 25, 44)}

# Exact logical inputs of the pinned font, recorded when the contour ownership
# was inspected. A change in semantic derivation must not silently reassign the
# integer offsets below to another mark or letter.
EXPECTED_TEXT = {
    60: '\u0627\u0653', 302: '\u0627\u0653',
    981: '\u0627\u0653', 986: '\u0627\u0653',
    285: '\u0651\u064b', 593: '\u0637\u064f\u06e2',
    287: '\u0651\u064e', 288: '\u0651\u064f', 290: '\u0670\u0653',
    604: '\u0627\u0655\u0650', 585: '\u0640\u0654\u064e\u0670',
    584: '\u0621\u064e\u0670', 602: '\u064a\u0655\u0650\u06ed',
    583: '\u0621\u064e\u0670\u0653', 615: '\u0644\u0651\u0650\u06ed',
    596: '\u0644\u0651\u064f\u06e2',
    610: '\u062d\u06e1\u0645\u064e\u0670\u0646\u0650',
    607: '\u0628\u0650\u0640\u0654\u064e\u0627', 300: '\u0644\u0644\u0647',
    917: '\u0671\u0633\u06e1\u062c\u064f\u062f\u064f\u0648\u0627\u0652\u06e4',
    909: '\u064a\u064e\u0633\u06e1\u062c\u064f\u062f\u064f\u0648\u0646\u064e\u06e4',
    915: '\u062e\u064e\u0631\u0651\u064f\u0648\u0627\u0652\u06e4',
    914: '\u0633\u064f\u062c\u0651\u064e\u062f\u0657\u0627\u06e4',
    581: '\u0644\u0651\u064e\u0627\u0654\u0653',
    916: '\u0644\u064e\u0647\u064f\u06e5\u06e4',
    919: '\u064a\u064e\u0633\u06e1\u062c\u064f\u062f\u064f\u0648\u0627\u0652\u06e4',
    921: '\u0631\u064e\u0627\u0643\u0650\u0639\u0657\u0627\u06e4',
    922: '\u0641\u064e\u0671\u0633\u06e1\u062c\u064f\u062f\u064f\u0648\u0627\u0652\u06e4',
    923: '\u0671\u0633\u06e1\u062c\u064f\u062f\u06e1\u06e4',
}


def split(contour, first, second):
    points, flags = contour
    if flags[first] != 1 or flags[second] != 1 or first >= second:
        raise ValueError('A Hafs letter join is no longer bounded by on-curve vertices')
    return (
        (points[first:second + 1], flags[first:second + 1]),
        (points[second:] + points[:first + 1], flags[second:] + flags[:first + 1]),
    )


def glyph_parts(font, gid):
    """[(semantic source offsets, [(original points, quadratic flags), ...])]."""
    original = GEOMETRY['contours'](font['glyf'][font.getGlyphName(gid)], font['glyf'])
    used = Counter()
    result = []

    def part(source, *indices):
        used.update(indices)
        result.append((list(source), [original[index] for index in indices]))

    def cut(source1, source2):
        contour, first, second = CUTS[gid]
        used[contour] += 1
        a, b = split(original[contour], first, second)
        result.extend(((list(source1), [a]), (list(source2), [b])))

    if gid in (60, 302, 981, 986):
        # An alef with an integrated madd must not acquire the alef's colour
        # when the annotation ends before that mark. Keep each original contour.
        part([0], 0)
        part([1], 1)
    elif gid == 285:  # shadda, tanween fatha (two original tanween strokes)
        part([0], 0)
        part([1], 1, 2)
    elif gid == 593:  # tah body/counter, damma/counter, then small high meem
        part([0], 0, 1)
        part([1], 2, 3)
        part([2], 4)
    elif gid == 287:  # actual GSUB input order: shadda, fatha
        part([0], 0)
        part([1], 1)
    elif gid == 288:  # shadda, damma (the latter has its own counter)
        part([0], 0)
        part([1], 1, 2)
    elif gid == 290:
        part([0], 0)
        part([1], 1)
    elif gid == 604:
        part([0], 0)
        part([1], 1)
        part([2], 2)
    elif gid == 585:
        for index in range(4):
            part([index], index)
    elif gid == 584:
        part([0], 0)
        part([1], 2)
        part([2], 1)
    elif gid == 602:
        part([0], 0)
        part([1], 1)
        part([2], 2)
        part([3], 3, 4, 5)
    elif gid == 583:
        part([0], 0)
        part([1], 3)
        part([2], 1)
        part([3], 2)
    elif gid == 615:
        part([0], 0)
        part([1], 4)
        part([2], 2)
        part([3], 1, 3)
    elif gid == 596:
        part([0], 0)
        part([1], 1)
        part([2], 2, 3)
        part([3], 4)
    elif gid == 610:
        part([0, 2, 5], 1, 6)  # body/counter; plain in all33 source contexts
        part([1], 2)
        part([3], 3)
        part([4], 4)           # the integrated dagger alef, not a slice of noon
        part([5], 5)
        part([6], 0)
    elif gid == 607:
        contour, first, second = CUTS[gid]
        used[contour] += 1
        bowl, alef = split(original[contour], first, second)
        _, ba_start, ba_end = EXTRA_CUTS[gid]
        ba, carrier = split(bowl, ba_start - first, ba_end - first)
        result.extend((([0], [ba]), ([2], [carrier]), ([5], [alef])))
        part([3], 1)
        part([4], 2)
        part([1], 3)
        part([0], 4)
    elif gid == 300:
        cut([0], [1, 2])
        # The haa's interior contour belongs with the remaining lam/haa body.
        part([1, 2], 0)
    elif gid == 917:
        part([0], 10, 11, 12)
        part([1, 3, 5], 9)
        part([2], 13)
        part([3], 1)
        part([4], 14, 15)
        part([6], 0, 2)
        part([7], 4, 8)
        part([8], 5)
        part([9], 6, 7)
        part([], 3)             # sajda bar, decorative rather than a madd rule
    elif gid == 909:
        part([0, 2, 4, 6], 0)
        part([0], 3)
        part([1], 7)
        part([3], 8)
        part([4], 5)
        part([5], 10, 11)
        part([7], 12, 13)
        part([8], 2, 6)
        part([9], 1, 4)
        part([10], 9)
        part([], 14)
    elif gid == 915:
        part([0, 2], 0)
        part([0], 8)
        part([1], 7)
        part([3], 6)
        part([4], 5, 11)
        part([5], 2, 10)
        part([6], 3)
        part([7], 4, 9)
        part([], 1)
    elif gid == 914:
        cut([0, 2], [5])
        part([1], 1, 3)
        part([2], 2)
        part([3], 4)
        part([4], 5)
        part([6], 8, 9)
        part([7], 6)
        part([], 7)
    elif gid == 581:
        cut([0], [3])
        part([0], 0)            # lam's bottom counter
        part([1], 5)
        part([2], 4)
        part([4], 2)
        part([5], 3)
    elif gid == 916:
        part([0, 2], 1, 2)
        part([1], 3)
        part([3], 4, 5)
        part([4], 6, 7)
        part([], 0)
    elif gid == 919:
        part([0, 2, 4, 6], 0)
        part([0], 1)
        part([1], 3)
        part([3], 4)
        part([4], 2)
        part([5], 5, 6)
        part([7], 7, 8)
        part([8], 10, 14)
        part([9], 11)
        part([10], 12, 13)
        part([], 9)
    elif gid == 921:
        cut([3], [5, 7])
        part([0], 2)
        part([1], 4)
        part([2], 3)
        part([4], 5)
        part([6], 6, 7)
        part([], 1)
    elif gid == 922:
        cut([0], [2])
        part([0], 15, 16)
        part([1], 17)
        part([2], 9, 10)
        part([3, 5, 7], 8)
        part([4], 11)
        part([5], 1)
        part([6], 12, 13)
        part([8], 0, 2)
        part([9], 3, 7)
        part([10], 4)
        part([11], 5, 6)
        part([], 18)
    elif gid == 923:
        cut([1, 3], [5])
        part([0], 3, 4, 5)
        part([2], 6)
        part([3], 0)
        part([4], 7, 8)
        part([6], 9)
        part([], 1)
    else:
        raise KeyError(gid)
    if used != Counter(range(len(original))):
        raise ValueError(f'Hafs glyph{gid}: an original contour was omitted or repeated: {used}')
    # A counter must be in the same filled path as its matching exterior.
    # This also joins a separately listed dot/mark with its original base part.
    merged = {}
    for source, contours in result:
        merged.setdefault(tuple(source), []).extend(contours)
    return [(list(source), contours) for source, contours in merged.items()]


TARGETS = (60, 302, 981, 986, 285, 593,
           287, 288, 290, 604, 585, 584, 602, 583, 615, 596, 610, 607, 300,
           917, 909, 915, 914, 581, 916, 919, 921, 922, 923)


def source_font():
    lock = json.loads((HERE / 'sources.lock.json').read_text('utf-8'))
    path = ROOT / 'tmp/sources' / SOURCE
    source_hash = hashlib.sha256(path.read_bytes()).hexdigest()
    if source_hash != lock['files'][SOURCE]:
        raise ValueError('Hafs source differs from its SHA256 pin')
    if source_hash != INSPECTED_SHA256:
        raise ValueError('Hafs source changed; inspect the manual contour joins before updating its fingerprint')
    return TTFont(path, recalcTimestamp=False)


def generate(font):
    glyphs = SEMANTICS(font)
    for gid in TARGETS:
        text = glyphs[str(gid)]['text']
        if text != EXPECTED_TEXT[gid]:
            raise ValueError(f'Hafs glyph{gid}: logical input order changed; inspect ownership offsets')
        parts = []
        for source, contours in glyph_parts(font, gid):
            if any(index < 0 or index >= len(text) for index in source):
                raise ValueError(f'Hafs glyph{gid}: invalid semantic source offset')
            pen = SVGPathPen(font.getGlyphSet())
            GEOMETRY['make_glyph'](contours).draw(pen, font['glyf'])
            parts.append({'source': source, 'path': pen.getCommands()})
        glyphs[str(gid)]['parts'] = parts
    return {'unitsPerEm': font['head'].unitsPerEm, 'glyphs': glyphs}


def main():
    with source_font() as font:
        data = generate(font)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'{len(data["glyphs"])} Hafs glyphs; {len(TARGETS)} compound partitions; {OUT.stat().st_size} bytes')


if __name__ == '__main__':
    main()
