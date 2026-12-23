"""Verify source geometry and the generated Hafs runtime outline partitions."""
from collections import Counter
import base64
from io import BytesIO
import json
from pathlib import Path
import runpy
import subprocess
import tempfile
import unittest

from fontTools.pens.svgPathPen import SVGPathPen
from PIL import Image, ImageChops


HERE = Path(__file__).resolve().parent
PARTS = runpy.run_path(str(HERE / 'hafs_glyph_parts.py'))
GEOMETRY = PARTS['GEOMETRY']
BASE_EDGES = runpy.run_path(str(HERE / 'test_indopak_tajweed_font.py'))['Edges']


def raw_edges(font, glyph):
    pen = BASE_EDGES(font.getGlyphSet())
    glyph.draw(pen, font['glyf'])
    return pen.edges


class HafsGlyphPartsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.font = PARTS['source_font']()
        cls.data = PARTS['generate'](cls.font)

    def test_every_original_curve_is_preserved(self):
        for gid in PARTS['TARGETS']:
            original = raw_edges(self.font, self.font['glyf'][self.font.getGlyphName(gid)])
            combined = Counter()
            for _, contours in PARTS['glyph_parts'](self.font, gid):
                combined.update(raw_edges(self.font, GEOMETRY['make_glyph'](contours)))
            self.assertFalse(original - combined, f'gid{gid}: removed original curve')
            added = combined - original
            if gid in PARTS['CUTS']:
                expected_edges = Counter()
                cuts = [PARTS['CUTS'][gid]]
                if gid in PARTS['EXTRA_CUTS']:
                    cuts.append(PARTS['EXTRA_CUTS'][gid])
                for contour, first, second in cuts:
                    points, _ = GEOMETRY['contours'](
                        self.font['glyf'][self.font.getGlyphName(gid)], self.font['glyf'])[contour]
                    a, b = points[first], points[second]
                    expected_edges.update({('line', a, b): 1, ('line', b, a): 1})
                self.assertEqual(added, expected_edges, gid)
            else:
                self.assertFalse(added, gid)

    def test_every_non_decorative_character_has_a_source_piece(self):
        for gid in PARTS['TARGETS']:
            row = self.data['glyphs'][str(gid)]
            owners = {index for part in row['parts'] for index in part['source']}
            required = {index for index, char in enumerate(row['text']) if char != '\u06e4'}
            self.assertEqual(owners, required, f'gid{gid}')

    def test_dagger_alef_is_an_independent_original_path(self):
        row = self.data['glyphs']['610']
        self.assertEqual(row['text'], '\u062d\u06e1\u0645\u064e\u0670\u0646\u0650')
        mark = next(part for part in row['parts'] if part['source'] == [4])
        self.assertTrue(mark['path'])
        self.assertEqual(len([part for part in row['parts'] if 4 in part['source']]), 1)

    def test_ba_does_not_include_the_plain_tatweel_carrier(self):
        row = self.data['glyphs']['607']
        self.assertEqual(row['text'], '\u0628\u0650\u0640\u0654\u064e\u0627')
        for index in range(len(row['text'])):
            self.assertTrue(any(part['source'] == [index] for part in row['parts']), index)

    def test_explicit_base_rules_cannot_spread_to_integrated_unruled_marks(self):
        # These compounds became mixed only after matching the source tag's
        # exact end: the old mapper incorrectly coloured every following mark.
        for gid in (60, 302, 981, 986, 285, 593):
            row = self.data['glyphs'][str(gid)]
            self.assertEqual({tuple(part['source']) for part in row['parts']},
                             {(index,) for index in range(len(row['text']))}, gid)

    def test_generated_asset_is_current_and_contains_all_original_glyph_metadata(self):
        self.assertEqual(len(self.data['glyphs']), self.font['maxp'].numGlyphs)
        self.assertEqual(json.loads(PARTS['OUT'].read_text('utf-8')), self.data)

    def test_partition_silhouettes_retain_counters_and_original_ink(self):
        # Rasterise both source outline and pieces with the same path renderer.
        # Comparing a hinted FreeType text glyph with a COLR/path glyph instead
        # would test different rasterisation pipelines, not outline preservation.
        payload = []
        for gid in PARTS['TARGETS']:
            glyph = self.font['glyf'][self.font.getGlyphName(gid)]
            pen = SVGPathPen(self.font.getGlyphSet())
            glyph.draw(pen, self.font['glyf'])
            width = glyph.xMax - glyph.xMin + 40
            height = glyph.yMax - glyph.yMin + 40
            frame = (f'<svg xmlns="http://www.w3.org/2000/svg" '
                     f'viewBox="{glyph.xMin - 20} {-glyph.yMax - 20} {width} {height}" '
                     f'width="{width * .15}" height="{height * .15}">'
                     '<g transform="scale(1,-1)" fill="black">')
            original = frame + f'<path d="{pen.getCommands()}"/></g></svg>'
            paths = ''.join(f'<path d="{part["path"]}"/>'
                            for part in self.data['glyphs'][str(gid)]['parts'])
            payload.extend((original, frame + paths + '</g></svg>'))
        script = ("const {Resvg}=require('@resvg/resvg-js');"
                  "const fs=require('node:fs');"
                  "const input=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));"
                  "fs.writeFileSync(process.argv[2],JSON.stringify(input.map(s=>"
                  "Buffer.from(new Resvg(s,{font:{loadSystemFonts:false}})"
                  ".render().asPng()).toString('base64'))));")
        with tempfile.TemporaryDirectory(prefix='hafs-outline-') as temporary:
            input_path, output_path = Path(temporary) / 'input.json', Path(temporary) / 'output.json'
            input_path.write_text(json.dumps(payload), encoding='utf-8')
            subprocess.run(['node', '-e', script, str(input_path), str(output_path)],
                           cwd=PARTS['ROOT'], text=True, capture_output=True, check=True, timeout=30)
            rendered = json.loads(output_path.read_text('utf-8'))
        for index, gid in enumerate(PARTS['TARGETS']):
            alphas = [Image.open(BytesIO(base64.b64decode(png))).getchannel('A')
                      .point(lambda value: 255 if value else 0)
                      for png in rendered[index * 2:index * 2 + 2]]
            delta = ImageChops.difference(*alphas)
            changed = sum(delta.histogram()[1:])
            self.assertEqual(changed, 0, f'gid{gid}: silhouette changed at {delta.getbbox()}')


if __name__ == '__main__':
    unittest.main()
