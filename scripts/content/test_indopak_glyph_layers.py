"""Exact-ink checks for IndoPak semantic glyph partitions.

Run: python -I scripts/content/test_indopak_glyph_layers.py
Requires the pinned content sources and fontTools. Shapely additionally checks
filled-outline unions and that every internal join stays inside the source ink.
"""
import json
from pathlib import Path
import runpy
import unittest

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont

try:
    from shapely.geometry import LineString
    from shapely.ops import polygonize, unary_union
except ImportError:
    LineString = None


MODULE = runpy.run_path(str(Path(__file__).with_name('indopak_glyph_layers.py')))
TARGETS = {
    19, 652, 710,
    648, 830, 647, 831, 669, 619, 628, 919, 888, 645, 625, 824,
    667, 643, 637, 918, 614, 958, 1013, 959, 915, 638, 668, 671,
    825, 860, 967, 957, 642, 956, 960, 894, 639, 641, 913, 907,
    674, 970, 904, 962, 953, 908, 950, 964, 966, 952, 963, 961,
}


class Flatten(BasePen):
    """The same deterministic quadratic sampling for source and part outlines."""

    def __init__(self):
        super().__init__(None)
        self.paths = []
        self.current = []

    def _moveTo(self, point):
        self.current = [point]

    def _lineTo(self, point):
        self.current.append(point)

    def _qCurveToOne(self, control, point):
        start = self._getCurrentPoint()
        for index in range(1, 49):
            t = index / 48
            u = 1 - t
            self.current.append((
                u * u * start[0] + 2 * u * t * control[0] + t * t * point[0],
                u * u * start[1] + 2 * u * t * control[1] + t * t * point[1],
            ))

    def _closePath(self):
        if self.current[-1] != self.current[0]:
            self.current.append(self.current[0])
        if len(self.current) > 3:
            self.paths.append(self.current)

    def _endPath(self):
        self._closePath()


def winding(point, ring):
    x, y = point
    result = 0
    for a, b in zip(ring, ring[1:]):
        cross = (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])
        if a[1] <= y < b[1] and cross > 0:
            result += 1
        if b[1] <= y < a[1] and cross < 0:
            result -= 1
    return result


def filled_shape(glyph, glyf):
    """Resolve the original nonzero winding, including its counters and overlaps."""
    pen = Flatten()
    glyph.draw(pen, glyf)
    if not pen.paths:
        return unary_union([])
    regions = polygonize(unary_union([LineString(ring) for ring in pen.paths]))
    filled = []
    for region in regions:
        sample = region.representative_point()
        if sum(winding((sample.x, sample.y), ring) for ring in pen.paths):
            filled.append(region)
    return unary_union(filled)


class IndoPakGlyphLayersTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path, cls.source_hash = MODULE['source_path']()
        cls.font = TTFont(path, recalcTimestamp=False)
        cls.glyf = cls.font['glyf']
        cls.data = MODULE['build']()

    @classmethod
    def tearDownClass(cls):
        cls.font.close()

    def test_all_51_mixed_glyphs_have_parts(self):
        self.assertEqual(MODULE['TARGETS'], TARGETS)
        supplied = {int(gid) for gid, record in self.data['glyphs'].items() if 'parts' in record}
        self.assertEqual(supplied, TARGETS)

    def test_integrated_alef_madd_marks_have_owners_separate_from_the_base(self):
        # All 1,517 newly mixed occurrences in the explicit-boundary audit use
        # these three forms: source-owned alef and a separately owned madd.
        for gid, (base_index, mark_index) in {19: (0, 1), 652: (1, 0), 710: (1, 0)}.items():
            record = self.data['glyphs'][str(gid)]
            self.assertEqual(record['text'], '\u0627\u0653')
            original = self.glyf[self.font.getGlyphName(gid)]
            source = MODULE['contours'](original, self.glyf)
            parts = MODULE['partitions'](gid, source)
            self.assertEqual(parts, {0: [source[base_index]], 1: [source[mark_index]]})
            self.assertLess(max(y for _, y in source[base_index][0]),
                            min(y for _, y in source[mark_index][0]))

    def test_all_source_glyph_ids_have_semantics_and_part_offsets_are_exact(self):
        self.assertEqual(len(self.data['glyphs']), self.font['maxp'].numGlyphs)
        for gid, record in self.data['glyphs'].items():
            self.assertIn('text', record, gid)
            self.assertIn('mark', record, gid)
            if 'parts' not in record:
                continue
            owners = [part['source'] for part in record['parts']]
            self.assertEqual(owners, [[index] for index in range(len(record['text']))], gid)
            self.assertTrue(all(part['path'] for part in record['parts']), gid)
        # These presentation-form names are repurposed in this font: the GSUB
        # inputs, rather than their generic Unicode names, define the text.
        self.assertEqual(self.data['glyphs']['669']['text'], '\u0646\u0647\u0645')
        self.assertEqual(self.data['glyphs']['667']['text'], '\u064a\u0647\u0645')

    def test_every_original_quadratic_edge_survives_and_only_opposite_join_edges_are_added(self):
        for gid in sorted(TARGETS):
            with self.subTest(glyph=gid):
                original = self.glyf[self.font.getGlyphName(gid)]
                parts = MODULE['partitions'](gid, MODULE['contours'](original, self.glyf))
                # verify_edges compares exact coordinates and control points,
                # not bounding boxes or sampled outline similarity.
                MODULE['verify_edges'](gid, original, parts, self.glyf)

    @unittest.skipUnless(LineString, 'Shapely is needed for filled-outline verification')
    def test_filled_union_equals_source_and_each_join_stays_inside_ink(self):
        for gid in sorted(TARGETS):
            with self.subTest(glyph=gid):
                original = self.glyf[self.font.getGlyphName(gid)]
                parts = MODULE['partitions'](gid, MODULE['contours'](original, self.glyf))
                added = MODULE['verify_edges'](gid, original, parts, self.glyf)
                before = filled_shape(original, self.glyf)
                shapes = [
                    filled_shape(MODULE['make_glyph'](outlines), self.glyf)
                    for outlines in parts.values()
                ]
                after = unary_union(shapes)
                self.assertLess(before.symmetric_difference(after).area, 0.0001)
                self.assertLess(abs(sum(shape.area for shape in shapes) - after.area), 0.0001)
                for edge in added:
                    # A chord outside the ink would fill previously empty space
                    # even though opposite-edge cancellation still passes.
                    outside = LineString(edge[1:]).difference(before.buffer(0.05)).length
                    self.assertLess(outside, 0.05, edge)

    @unittest.skipUnless(LineString, 'Shapely is needed for filled-outline verification')
    def test_geometry_check_detects_an_incorrect_cut_despite_matching_edge_counts(self):
        original = self.glyf[self.font.getGlyphName(645)]
        pieces = MODULE['contours'](original, self.glyf)
        a, b = MODULE['split'](pieces[0], 9, 40)
        wrong = {0: [b, pieces[1]], 1: [a]}
        MODULE['verify_edges'](645, original, wrong, self.glyf)
        before = filled_shape(original, self.glyf)
        after = unary_union([
            filled_shape(MODULE['make_glyph'](outlines), self.glyf)
            for outlines in wrong.values()
        ])
        self.assertGreater(before.symmetric_difference(after).area, 20)

    def test_generated_artifact_matches_pinned_font_and_current_partitions(self):
        stored = json.loads(MODULE['OUTPUT'].read_text('utf-8'))
        self.assertEqual(stored, self.data)
        self.assertEqual(stored['sourceSha256'], self.source_hash)
        self.assertEqual(stored['unitsPerEm'], self.font['head'].unitsPerEm)
        self.assertEqual(self.data, MODULE['build']())


if __name__ == '__main__':
    unittest.main()
