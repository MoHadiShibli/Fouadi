"""Source/geometry checks for the derived IndoPak tajweed face.

Run after quran:fetch: python -I scripts/content/test_indopak_tajweed_font.py
Needs fontTools, as does the font build. No network calls.
"""
from collections import Counter
from io import BytesIO
import json
from pathlib import Path
import runpy
import unittest

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont


ROOT = Path(__file__).resolve().parents[2]
HELPER = runpy.run_path(str(Path(__file__).with_name('indopak_tajweed_font.py')))
BUILD = runpy.run_path(str(Path(__file__).with_name('mushaf_fonts.py')))


class Edges(BasePen):
    """Canonical quadratic edges, independent of a contour's starting point."""

    def __init__(self, glyphs):
        super().__init__(glyphs)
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


def edges(font, name):
    glyphs = font.getGlyphSet()
    pen = Edges(glyphs)
    glyphs[name].draw(pen)
    return pen.edges


class IndoPakTajweedFontTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.lock = json.loads((ROOT / 'scripts/content/sources.lock.json').read_text('utf-8'))
        path = BUILD['pinned'](cls.lock, BUILD['SINGLES']['indopak.ttf'])
        cls.source = TTFont(path, recalcTimestamp=False)
        cls.bytes = HELPER['build_font'](path)
        cls.output = TTFont(BytesIO(cls.bytes), recalcTimestamp=False)

    def test_every_original_glyph_metric_and_outline_is_unchanged(self):
        for name in self.source.getGlyphOrder():
            self.assertEqual(self.source['hmtx'][name], self.output['hmtx'][name], name)
            self.assertEqual(edges(self.source, name), edges(self.output, name), name)
        for table in ('cmap', 'GSUB', 'GPOS', 'GDEF'):
            self.assertEqual(self.source.getTableData(table), self.output.getTableData(table), table)

    def test_layers_keep_every_source_edge_and_only_add_opposite_internal_join_edges(self):
        layers = self.output['COLR'].ColorLayers
        for codepoint in HELPER['TARGETS']:
            name = self.source.getBestCmap()[codepoint]
            source_edges = edges(self.source, name)
            layered_edges = sum((edges(self.output, layer.name) for layer in layers[name]), Counter())
            self.assertFalse(source_edges - layered_edges, f'{name} removed an original curve')
            additional = layered_edges - source_edges
            if codepoint in (0xF664, 0xF665):
                self.assertEqual(additional, Counter({
                    ('line', (941, 335), (709, 171)): 1,
                    ('line', (709, 171), (941, 335)): 1,
                }))
            else:
                self.assertFalse(additional, name)

    def test_dynamic_foreground_and_two_theme_palettes(self):
        self.assertEqual(self.output['COLR'].version, 0)
        self.assertEqual(len(self.output['CPAL'].palettes), 2)
        for codepoint in HELPER['TARGETS']:
            name = self.output.getBestCmap()[codepoint]
            plain, rule = self.output['COLR'].ColorLayers[name]
            self.assertEqual(plain.colorID, 0xFFFF)
            self.assertEqual(rule.colorID, 2 if codepoint == 0xF667 else 1)
        # The one scheme every print shares (src/quran/mushaf/tajweed.ts): ikhafa green,
        # the obligatory madd orange-red, light and dark.
        self.assertEqual(str(self.output['CPAL'].palettes[0][1]), '#09B000FF')
        self.assertEqual(str(self.output['CPAL'].palettes[1][1]), '#26B55DFF')
        self.assertEqual(str(self.output['CPAL'].palettes[0][2]), '#F40000FF')
        self.assertEqual(str(self.output['CPAL'].palettes[1][2]), '#FF5E8EFF')

    def test_every_uncoloured_pua_uses_its_unchanged_outline_as_foreground(self):
        # Keep uncoloured PUA glyphs on an explicit layer path when the face
        # also contains COLR. Self-references select the original glyf
        # outline; the source V4 fonts use the same valid COLRv0 construction.
        coloured = {self.source.getBestCmap()[cp] for cp in HELPER['TARGETS']}
        names = HELPER['foreground_pua'](self.source) - coloured
        self.assertGreaterEqual(len(names), 287)
        for name in names:
            records = self.output['COLR'].ColorLayers[name]
            self.assertEqual(len(records), 1, name)
            self.assertEqual(records[0].name, name)
            self.assertEqual(records[0].colorID, 0xFFFF)
            self.assertEqual(edges(self.source, name), edges(self.output, records[0].name), name)
        expected = names | coloured
        self.assertEqual(set(self.output['COLR'].ColorLayers), expected)

    def test_source_excluded_vowel_and_sukun_contours_stay_in_foreground(self):
        # The pinned source explicitly tags bases «نث» and «ن ث» only. A sign
        # that the IndoPak spelling attaches to those bases must stay in ink.
        excluded = {0xF664: (0, 1), 0xF665: (0, 1, 2), 0xF666: tuple(range(10))}
        for codepoint, indices in excluded.items():
            name = self.source.getBestCmap()[codepoint]
            source_parts = HELPER['contours'](self.source['glyf'][name], self.source['glyf'])
            foreground, rule = self.output['COLR'].ColorLayers[name]
            plain_parts = HELPER['contours'](self.output['glyf'][foreground.name], self.output['glyf'])
            rule_parts = HELPER['contours'](self.output['glyf'][rule.name], self.output['glyf'])
            for index in indices:
                self.assertIn(source_parts[index], plain_parts, (name, index))
                self.assertNotIn(source_parts[index], rule_parts, (name, index))
            # Only letter bodies and their dots are in the ikhafa layer.
            self.assertEqual(len(rule_parts), 4, name)

    def test_explicit_madd_and_dagger_alef_remain_coloured_without_shadda(self):
        name = self.source.getBestCmap()[0xF667]
        source_parts = HELPER['contours'](self.source['glyf'][name], self.source['glyf'])
        foreground, rule = self.output['COLR'].ColorLayers[name]
        plain_parts = HELPER['contours'](self.output['glyf'][foreground.name], self.output['glyf'])
        rule_parts = HELPER['contours'](self.output['glyf'][rule.name], self.output['glyf'])
        self.assertEqual(rule_parts, [source_parts[1], source_parts[2]])
        self.assertIn(source_parts[3], plain_parts)  # shadda is outside the source madd span

    def test_all_occurrences_in_both_prints_still_match_pinned_fullverse_rules(self):
        def read(relative):
            return json.loads(BUILD['pinned'](self.lock, relative).read_text('utf-8'))
        occurrences = HELPER['validate_contexts'](read)
        self.assertEqual(sum(occurrences.values()), 21)
        self.assertEqual(occurrences[('65:4', 0xF667)], 2)

    def test_changed_rule_context_is_rejected(self):
        def read(relative):
            data = json.loads(BUILD['pinned'](self.lock, relative).read_text('utf-8'))
            if relative == 'qdc/tajweed-verses/065.json':
                for verse in data['verses']:
                    if verse['key'] == '65:4':
                        verse['text'] = verse['text'].replace('class=madda_obligatory', 'class=slnt')
            return data
        with self.assertRaisesRegex(ValueError, '65:4: IndoPak embedded madd rule changed'):
            HELPER['validate_contexts'](read)

    def test_changed_explicit_mark_boundary_requires_a_new_font_review(self):
        def read(relative):
            data = json.loads(BUILD['pinned'](self.lock, relative).read_text('utf-8'))
            if relative == 'qdc/tajweed-verses/073.json':
                for verse in data['verses']:
                    if verse['key'] == '73:20':
                        verse['text'] = verse['text'].replace(
                            '<tajweed class=ikhafa>ن ث</tajweed>ُ',
                            '<tajweed class=ikhafa>ن ثُ</tajweed>')
            return data
        with self.assertRaisesRegex(ValueError, '73:20: IndoPak embedded initial_thaa rule changed'):
            HELPER['validate_contexts'](read)

    def test_deterministic_bytes(self):
        path = BUILD['pinned'](self.lock, BUILD['SINGLES']['indopak.ttf'])
        self.assertEqual(self.bytes, HELPER['build_font'](path))


if __name__ == '__main__':
    unittest.main()
