"""The face that draws honorific symbols (ﷺ ﵁ ﵂ ﵄ ﵃ ﷿ …) in quoted narrations.

Honorific formulas in hadith texts are shown as their Unicode symbols, to shorten the texts
(src/content/honorifics.ts). The app's faces have only ﷺ (Uthman Taha), and Android's own Noto Naskh
Arabic 1.08 only ﷺ and ﷻ, so the symbols added in Unicode 14 would draw as boxes. Noto Naskh Arabic
2.021 draws all of them; this keeps those glyphs alone, from its regular weight.

Source (SIL OFL 1.1, no reserved font name), pinned to a google/fonts commit:
  https://raw.githubusercontent.com/google/fonts/ad2e6647e3d97ad5a8b6b5f95042f99161af5915/ofl/notonaskharabic/NotoNaskhArabic%5Bwght%5D.ttf

Usage: python -I scripts/build-honorifics-font.py <path to NotoNaskhArabic[wght].ttf>
Writes assets/fonts/noto-naskh-honorifics/NotoNaskhArabicHonorifics-Regular.ttf
(committed, with the source's OFL.txt beside it). Needs fontTools.
"""
import hashlib
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'fonts' / 'noto-naskh-honorifics' / 'NotoNaskhArabicHonorifics-Regular.ttf'
SOURCE_SHA256 = '67b5a525a661b607971fbd3f96a81b89d3a768e74534fca84f18ac97e6fab72f'
FAMILY = 'Noto Naskh Arabic Honorifics'
POSTSCRIPT = 'NotoNaskhArabicHonorifics-Regular'

# Every symbol src/content/honorifics.ts may show, and the few others of the same set.
CODEPOINTS = [
    0xFDFA,  # ﷺ صلى الله عليه وسلم
    0xFDFB,  # ﷻ جل جلاله
    0xFDFE,  # ﷾ سبحانه وتعالى
    0xFDFF,  # ﷿ عز وجل
    *range(0xFD40, 0xFD50),  # ﵀ … ﵏: رحمه الله, رضي الله عنه/عنها/عنهم/عنهما/عنهن, …
]


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    source = Path(sys.argv[1])
    data = source.read_bytes()
    if hashlib.sha256(data).hexdigest() != SOURCE_SHA256:
        sys.exit(f'{source} differs from the pinned source: check it, then re-pin')

    font = instancer.instantiateVariableFont(TTFont(source), {'wght': 400})

    options = subset.Options()
    options.layout_features = []
    options.hinting = False
    options.name_IDs = ['*']
    options.name_languages = ['*']
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=CODEPOINTS)
    subsetter.subset(font)

    names = font['name']
    for record in list(names.names):
        if record.nameID in (16, 17, 21, 22, 25):
            names.removeNames(nameID=record.nameID)
    names.setName(FAMILY, 1, 3, 1, 0x409)
    names.setName('Regular', 2, 3, 1, 0x409)
    names.setName(f'{POSTSCRIPT};{font["head"].fontRevision:.3f}', 3, 3, 1, 0x409)
    names.setName(f'{FAMILY} Regular', 4, 3, 1, 0x409)
    names.setName(POSTSCRIPT, 6, 3, 1, 0x409)
    names.setName(
        'Subset of Noto Naskh Arabic (regular weight): its honorific ligatures only.',
        10,
        3,
        1,
        0x409,
    )

    cmap = font.getBestCmap()
    missing = [hex(c) for c in CODEPOINTS if c not in cmap]
    if missing:
        sys.exit(f'The source has no glyph for {", ".join(missing)}')

    OUT.parent.mkdir(parents=True, exist_ok=True)
    font.save(OUT)
    print(f'{OUT.relative_to(ROOT)}: {len(CODEPOINTS)} symbols, {OUT.stat().st_size} bytes')


if __name__ == '__main__':
    main()
