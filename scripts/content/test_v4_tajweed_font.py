"""Regression tests: preserve real entry-14 ink while removing hollow boxes."""
from io import BytesIO
from pathlib import Path
import runpy
import unittest

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
HELPER = runpy.run_path(str(Path(__file__).with_name('v4_tajweed_font.py')))


class V4TajweedTest(unittest.TestCase):
    def test_hollow_pair_is_removed_but_solid_rectangle_and_curves_stay(self):
        outer = ([(0, 0), (0, 400), (600, 400), (600, 0)], [1] * 4)
        inner = ([(15, 15), (585, 15), (585, 385), (15, 385)], [1] * 4)
        solid = ([(700, 0), (700, 50), (900, 50), (900, 0)], [1] * 4)
        curve = ([(1000, 0), (1100, 100), (1200, 0)], [1, 0, 1])
        self.assertEqual(HELPER['hollow_boxes']([outer, inner, solid, curve], 2500), {0, 1})
        self.assertEqual(HELPER['hollow_boxes']([outer, solid, curve], 2500), set())
        same_winding = (list(reversed(inner[0])), inner[1])
        self.assertEqual(HELPER['hollow_boxes']([outer, same_winding], 2500), set())

    def check_page(self, page):
        source = ROOT / f'tmp/sources/pagefonts/v4/p{page}.woff2'
        before = TTFont(source, recalcTimestamp=False)
        data = HELPER['clean_font'](source)
        after = TTFont(BytesIO(data), recalcTimestamp=False)
        # Glyph identity, original outlines and shaping are unchanged.
        for name in before.getGlyphOrder():
            self.assertEqual(before.getGlyphID(name), after.getGlyphID(name), name)
            self.assertEqual(before['hmtx'][name], after['hmtx'][name], name)
            self.assertEqual(
                HELPER['contours'](before['glyf'][name], before['glyf']),
                HELPER['contours'](after['glyf'][name], after['glyf']), name)
        for tag in ('GSUB', 'GPOS', 'GDEF', 'cmap', 'CPAL'):
            if tag in before:
                self.assertEqual(before.getTableData(tag), after.getTableData(tag), tag)
        removed_total, kept_total = 0, 0
        for name, layers in before['COLR'].ColorLayers.items():
            updated = after['COLR'].ColorLayers[name]
            self.assertEqual(len(layers), len(updated))
            for original, cleaned in zip(layers, updated):
                self.assertEqual(original.colorID, cleaned.colorID)
                if original.colorID != 14:
                    self.assertEqual(original.name, cleaned.name)
                    continue
                parts = HELPER['contours'](before['glyf'][original.name], before['glyf'])
                removed = HELPER['hollow_boxes'](parts, before['head'].unitsPerEm)
                wanted = [part for index, part in enumerate(parts) if index not in removed]
                self.assertEqual(wanted, HELPER['contours'](after['glyf'][cleaned.name], after['glyf']))
                removed_total += len(removed)
                kept_total += len(wanted)
        self.assertEqual(data, HELPER['clean_font'](source))
        return removed_total, kept_total

    def test_page_three_boxes_are_removed_without_changing_other_ink(self):
        removed, _ = self.check_page(3)
        self.assertEqual(removed, 8)

    def test_page_four_real_entry_fourteen_curves_are_preserved(self):
        _, kept = self.check_page(4)
        self.assertGreater(kept, 0)


if __name__ == '__main__':
    unittest.main()
