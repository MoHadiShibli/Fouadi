"""Semantic outline layers of the pinned IndoPak face, without changing its ink.

Tajweed annotations belong to logical characters. The font's GSUB sometimes joins
several of them into one outline. These inspected joins divide that original
outline; every source curve is retained and each internal closing edge is paired
with the opposite edge. Colours remain a runtime decision from the annotation.

Run: python -I scripts/content/indopak_glyph_layers.py
"""
from collections import Counter
import hashlib
import json
from pathlib import Path
import runpy

from fontTools.pens.basePen import BasePen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont


ROOT = Path(__file__).resolve().parents[2]
SOURCE = 'fonts/indopak/indopak-nastaleeq-waqf-lazim-v4.2.1.ttf'
INSPECTED_SHA256 = '4c8f002e7538ef6351ac676eb0f2c1708ecd17f6f8a5fc4a19dbc8eaf4dddff5'
OUTPUT = ROOT / 'src/content/mushaf/indopakGlyphLayers.json'
HELPER = runpy.run_path(str(Path(__file__).with_name('indopak_tajweed_font.py')))
SEMANTICS = runpy.run_path(str(Path(__file__).with_name('glyph_semantics.py')))
contours = HELPER['contours']
make_glyph = HELPER['make_glyph']

# gid: (connected contour, first endpoint, second endpoint, owners of all
# original contours). The interval between endpoints is the second character;
# its complement is the first. -1 identifies the body that will be divided.
# Endpoints are original on-curve points, numbered in their original contours.
JOINS = {
    648: (0, 6, 39, [-1, 1, 0, 0]),
    647: (0, 8, 31, [-1, 0, 0]),
    619: (1, 8, 46, [0, -1]),
    628: (0, 6, 40, [-1, 0]),
    919: (3, 15, 52, [0, 0, 0, -1]),
    888: (0, 4, 40, [-1, 0]),
    645: (0, 9, 37, [-1, 0]),
    625: (0, 10, 48, [-1]),
    643: (2, 9, 37, [0, 0, -1]),
    637: (0, 8, 31, [-1, 0]),
    918: (0, 15, 52, [-1]),
    614: (0, 6, 40, [-1, 0]),
    958: (0, 13, 48, [-1]),
    1013: (0, 7, 41, [-1, 1]),
    959: (0, 22, 57, [-1]),
    915: (0, 12, 51, [-1]),
    638: (0, 6, 39, [-1, 1, 0]),
    967: (0, 22, 59, [-1, 0, 0]),
    957: (1, 5, 38, [0, -1, 0]),
    642: (0, 6, 39, [-1, 1, 0, 0]),
    956: (0, 5, 38, [-1, 0, 0, 0]),
    960: (2, 22, 57, [0, 0, -1]),
    894: (0, 6, 40, [-1, 0, 0]),
    639: (0, 9, 37, [-1, 0]),
    641: (0, 8, 31, [-1, 0, 0]),
    913: (1, 20, 48, [0, -1, 0]),
    907: (0, 9, 39, [-1, 0]),
    970: (0, 8, 31, [-1, 0, 1]),
    904: (0, 20, 53, [-1]),
    962: (0, 6, 39, [-1, 0]),
    953: (0, 6, 39, [-1]),
    908: (0, 16, 51, [-1]),
    950: (0, 8, 46, [-1, 0, 0]),
    964: (0, 8, 39, [-1, 0]),
    966: (0, 22, 59, [-1, 0]),
    952: (0, 6, 37, [-1, 0]),
    963: (0, 13, 47, [-1, 0, 0]),
    961: (0, 6, 39, [-1]),
}

# Separate original strokes: alef with madd, and lam/alef with optional madd.
# The first three glyphs become mixed when a source span includes only alef:
# the integrated madd above it must retain its separate logical mark owner.
SEPARATE = {
    19: [0, 1],
    652: [1, 0],
    710: [1, 0],
    830: [0, 1],
    831: [1, 0],
    824: [0, 1, 2],
    825: [1, 0, 2],
}

# Initial consonant + medial haa + final meem share this exact connected body;
# the counters of haa and meem remain with their respective original letters.
HUM = {669: [0], 667: [0, 0], 668: [0, 0], 671: [0], 674: []}
TARGETS = frozenset(JOINS) | frozenset(SEPARATE) | frozenset(HUM) | {860}

# The inspected GSUB input identities. An updated semantic resolver must not
# silently reinterpret the character offsets of a hand-inspected partition.
EXPECTED_TEXT = {
    19: '\u0627\u0653', 652: '\u0627\u0653', 710: '\u0627\u0653',
    614: '\u0628\u0649', 619: '\u0641\u0649', 625: '\u0644\u0649',
    628: '\u0646\u0649', 637: '\u0628\u0631', 638: '\u0628\u0646',
    639: '\u0628\u0649', 641: '\u062a\u0631', 642: '\u062a\u0646',
    643: '\u062a\u0649', 645: '\u0646\u0649', 647: '\u064a\u0631',
    648: '\u064a\u0646', 667: '\u064a\u0647\u0645', 668: '\u062a\u0647\u0645',
    669: '\u0646\u0647\u0645', 671: '\u0628\u0647\u0645', 674: '\u0649\u0647\u0645',
    824: '\u0644\u0627\u0653', 825: '\u0644\u0627\u0653',
    830: '\u0644\u0627', 831: '\u0644\u0627', 860: '\u0644\u0644\u0647',
    888: '\u0644\u0649', 894: '\u062a\u0649', 904: '\u0639\u0649',
    907: '\u0645\u0649', 908: '\u06a9\u0649', 913: '\u0636\u0649',
    915: '\u062d\u0649', 918: '\u0633\u0649', 919: '\u0634\u0649',
    950: '\u0642\u0649', 952: '\u062c\u06cc', 953: '\u062d\u0649',
    956: '\u0642\u0649', 957: '\u0641\u0649', 958: '\u0645\u0649',
    959: '\u0633\u0649', 960: '\u0634\u0649', 961: '\u0639\u0649',
    962: '\u063a\u0649', 963: '\u0647\u0649', 964: '\u0637\u0649',
    966: '\u0635\u0649', 967: '\u0636\u0649', 970: '\u0646\u0632',
    1013: '\u0644\u0646',
}


class Edges(BasePen):
    def __init__(self):
        super().__init__(None)
        self.edges = Counter()
        self.start = None

    def _moveTo(self, point):
        self.start = point

    def _lineTo(self, point):
        self.edges[('line', self._getCurrentPoint(), point)] += 1

    def _qCurveToOne(self, control, point):
        self.edges[('quad', self._getCurrentPoint(), control, point)] += 1

    def _curveToOne(self, control1, control2, point):
        self.edges[('cubic', self._getCurrentPoint(), control1, control2, point)] += 1

    def _closePath(self):
        if self._getCurrentPoint() != self.start:
            self._lineTo(self.start)


def edges(glyph, glyf):
    pen = Edges()
    glyph.draw(pen, glyf)
    return pen.edges


def section(contour, start, end):
    """An inclusive circular interval of original points and quadratic flags."""
    points, flags = contour
    if start < end:
        return points[start:end + 1], flags[start:end + 1]
    return points[start:] + points[:end + 1], flags[start:] + flags[:end + 1]


def split(contour, first, second):
    points, flags = contour
    if not (flags[first] & 1 and flags[second] & 1):
        raise ValueError('A join must end at original on-curve points')
    return section(contour, first, second), section(contour, second, first)


def partitions(gid, original):
    """Logical character -> original contours or exact join-delimited sections."""
    result = {}

    def add(owner, contour):
        result.setdefault(owner, []).append(contour)

    if gid in SEPARATE:
        owners = SEPARATE[gid]
        if len(owners) != len(original):
            raise ValueError(f'{gid}: original contour count changed')
        for owner, contour in zip(owners, original):
            add(owner, contour)
    elif gid in JOINS:
        body, a, b, owners = JOINS[gid]
        if len(owners) != len(original):
            raise ValueError(f'{gid}: original contour count changed')
        second, first = split(original[body], a, b)
        add(0, first)
        add(1, second)
        for owner, contour in zip(owners, original):
            if owner >= 0:
                add(owner, contour)
    elif gid in HUM:
        if len(original) != 4 + len(HUM[gid]):
            raise ValueError(f'{gid}: original contour count changed')
        body = original[0]
        # Reading right to left: first character / haa, then haa / meem.
        _, first = split(body, 7, 49)
        add(0, first)
        add(2, section(body, 16, 39))
        a, af = section(body, 7, 16)
        b, bf = section(body, 39, 49)
        add(1, (a + b, af + bf))
        for owner, contour in zip([1, 2, 1, *HUM[gid]], original[1:]):
            add(owner, contour)
    elif gid == 860:
        body = original[0]
        add(0, section(body, 14, 27))
        a, af = section(body, 27, 31)
        b, bf = section(body, 4, 14)
        add(1, (a + b, af + bf))
        a, af = section(body, 31, 4)
        add(2, (a, af))
        add(2, original[1])
    else:
        raise ValueError(f'Uninspected glyph {gid}')
    return result


def verify_edges(gid, original, parts, glyf):
    """All original edges survive; only opposite copies of join chords are added."""
    before = edges(original, glyf)
    after = sum((edges(make_glyph(contours_), glyf) for contours_ in parts.values()), Counter())
    missing = before - after
    if missing:
        raise ValueError(f'{gid}: partition removed {len(missing)} source edges')
    added = after - before
    for edge, count in added.items():
        if edge[0] != 'line' or added[(edge[0], edge[2], edge[1])] != count:
            raise ValueError(f'{gid}: partition added an unmatched edge {edge}')
    return added


def source_path():
    lock = json.loads((ROOT / 'scripts/content/sources.lock.json').read_text('utf-8'))
    path = ROOT / 'tmp/sources' / SOURCE
    expected = lock['files'][SOURCE]
    if expected != INSPECTED_SHA256:
        raise ValueError('IndoPak source changed: inspect the semantic contour joins again')
    if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
        raise ValueError('The IndoPak font differs from its source pin')
    return path, expected


def build():
    path, source_hash = source_path()
    with TTFont(path, recalcTimestamp=False) as font:
        semantic = SEMANTICS['glyph_semantics'](font)
        glyf = font['glyf']
        for gid in sorted(TARGETS):
            glyph = glyf[font.getGlyphName(gid)]
            if glyph.isComposite():
                raise ValueError(f'{gid}: expected the inspected simple outline')
            parts = partitions(gid, contours(glyph, glyf))
            verify_edges(gid, glyph, parts, glyf)
            text = semantic[str(gid)]['text']
            if text != EXPECTED_TEXT[gid] or set(parts) != set(range(len(text))):
                raise ValueError(f'{gid}: source GSUB input changed')
            layers = []
            for index, outlines in sorted(parts.items()):
                pen = SVGPathPen(None)
                make_glyph(outlines).draw(pen, glyf)
                layers.append({'source': [index], 'path': pen.getCommands()})
            semantic[str(gid)]['parts'] = layers
        return {
            'sourceSha256': source_hash,
            'unitsPerEm': font['head'].unitsPerEm,
            'glyphs': semantic,
        }


if __name__ == '__main__':
    data = build()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', 'utf-8')
    print(f'{len(TARGETS)} inspected glyphs, {len(data["glyphs"])} glyph identities: {OUTPUT}')
