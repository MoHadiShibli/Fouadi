// The ways a surah header can write the surah's name; the Mushaf uses the outlined name. Every face
// here is one Tarteel publishes in QUL (qul.tarteel.ai, "Surah by Surah" fonts):
// - print: the whole header as the KFGQPC print draws it, frame and name in one glyph;
// - outline: the name in hollow thuluth, «سورة» included;
// - bold: the name in bold thuluth, with «سورة» as its own glyph before it.

import { BOLD_NAMES, BOLD_SURAH_WORD, OUTLINE_NAMES, type GlyphBox } from './headerGlyphs';

export type HeaderStyleId = 'print' | 'outline' | 'bold';

/**
 * The words over the header's medallions, as the printed mushaf writes them. They
 * belong to the reproduced page, like the frame and the name, so they are Arabic in
 * both languages.
 */
export const MEDALLION_LABELS = { order: 'ترتيبها', ayat: 'آياتها' } as const;

/** The print header font's glyph for each surah (from QUL's table for the font). */
const PRINT_GLYPHS = [
  0xfc45, 0xfc46, 0xfc47, 0xfc4a, 0xfc4b, 0xfc4e, 0xfc4f, 0xfc51, 0xfc52, 0xfc53, 0xfc55, 0xfc56,
  0xfc58, 0xfc5a, 0xfc5b, 0xfc5c, 0xfc5d, 0xfc5e, 0xfc61, 0xfc62, 0xfc64, 0xfb51, 0xfb52, 0xfb54,
  0xfb55, 0xfb57, 0xfb58, 0xfb5a, 0xfb5b, 0xfb5d, 0xfb5e, 0xfb60, 0xfb61, 0xfb63, 0xfb64, 0xfb66,
  0xfb67, 0xfb69, 0xfb6a, 0xfb6c, 0xfb6d, 0xfb6f, 0xfb70, 0xfb72, 0xfb73, 0xfb75, 0xfb76, 0xfb78,
  0xfb79, 0xfb7b, 0xfb7c, 0xfb7e, 0xfb7f, 0xfb81, 0xfb82, 0xfb84, 0xfb85, 0xfb87, 0xfb88, 0xfb8a,
  0xfb8b, 0xfb8d, 0xfb8e, 0xfb90, 0xfb91, 0xfb93, 0xfb94, 0xfb96, 0xfb97, 0xfb99, 0xfb9a, 0xfb9c,
  0xfb9d, 0xfb9f, 0xfba0, 0xfba2, 0xfba3, 0xfba5, 0xfba6, 0xfba8, 0xfba9, 0xfbab, 0xfbac, 0xfbae,
  0xfbaf, 0xfbb1, 0xfbb2, 0xfbb4, 0xfbb5, 0xfbb7, 0xfbb8, 0xfbba, 0xfbbb, 0xfbbd, 0xfbbe, 0xfbc0,
  0xfbc1, 0xfbd3, 0xfbd4, 0xfbd6, 0xfbd7, 0xfbd9, 0xfbda, 0xfbdc, 0xfbdd, 0xfbdf, 0xfbe0, 0xfbe2,
  0xfbe3, 0xfbe5, 0xfbe6, 0xfbe8, 0xfbe9, 0xfbeb,
];

export function printHeaderGlyph(surah: number): string {
  const code = PRINT_GLYPHS[surah - 1];
  if (code === undefined) throw new RangeError(`Unknown surah: ${surah}`);
  return String.fromCharCode(code);
}

/** The glyphs that write a surah's name, right to left. */
export function nameGlyphs(style: Exclude<HeaderStyleId, 'print'>, surah: number): GlyphBox[] {
  const names = style === 'bold' ? BOLD_NAMES : OUTLINE_NAMES;
  const name = names[surah - 1];
  if (!name) throw new RangeError(`Unknown surah: ${surah}`);
  return style === 'bold' ? [BOLD_SURAH_WORD, name] : [name];
}
