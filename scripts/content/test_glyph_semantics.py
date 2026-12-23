"""Regression tests for source glyph identities, independent of downloaded fonts."""
import unittest
from types import SimpleNamespace

from glyph_semantics import glyph_semantics


class Font(dict):
    def __init__(self, names, cmap, subtables):
        super().__init__({
            'GSUB': SimpleNamespace(table=SimpleNamespace(LookupList=SimpleNamespace(
                Lookup=[SimpleNamespace(SubTable=subtables)]))),
            'GDEF': SimpleNamespace(table=SimpleNamespace(
                GlyphClassDef=SimpleNamespace(classDefs={}))),
        })
        self.names, self.cmap = names, cmap

    def getBestCmap(self):
        return self.cmap

    def getGlyphOrder(self):
        return self.names


class GlyphSemanticTests(unittest.TestCase):
    def test_ligature_inputs_override_a_repurposed_presentation_codepoint(self):
        # The actual IndoPak font repurposes presentation-form glyph names;
        # interpreting its cmap alone would assign entirely different letters.
        font = Font(['uni0646', 'uni0647', 'uni0645', 'uniFCCF'], {
            0x0646: 'uni0646', 0x0647: 'uni0647', 0x0645: 'uni0645', 0xFCCF: 'uniFCCF',
        }, [SimpleNamespace(ligatures={
            'uni0646': [SimpleNamespace(LigGlyph='uniFCCF', Component=['uni0647', 'uni0645'])],
        })])
        self.assertEqual(glyph_semantics(font)['3']['text'], 'نهم')

    def test_unnamed_contextual_and_alternate_glyphs_keep_their_logical_letter(self):
        font = Font(['uni0644', 'glyph00001', 'glyph00002'], {0x0644: 'uni0644'}, [
            SimpleNamespace(mapping={'uni0644': 'glyph00001'}),
            SimpleNamespace(alternates={'glyph00001': ['glyph00002']}),
        ])
        self.assertEqual(glyph_semantics(font)['1']['text'], 'ل')
        self.assertEqual(glyph_semantics(font)['2']['text'], 'ل')

    def test_extended_single_letter_does_not_require_an_implicit_tatweel(self):
        font = Font(['uni0643', 'uni0640', 'extendedKaf'], {
            0x0643: 'uni0643', 0x0640: 'uni0640',
        }, [SimpleNamespace(ligatures={
            'uni0643': [SimpleNamespace(LigGlyph='extendedKaf', Component=['uni0640'])],
        })])
        self.assertEqual(glyph_semantics(font)['2']['text'], 'ك')


if __name__ == '__main__':
    unittest.main()
