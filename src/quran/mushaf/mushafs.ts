// The mushafs the content database carries a layout for. A mushaf is a layout
// (which word sits on which line of which page), the spelling it is written in, and
// the font that draws it; page numbers belong to one mushaf and differ between
// them. Ids are quran.com's, where the layouts come from (docs/content.md). Pure.

/**
 * How a mushaf is drawn:
 * - qcf-v1/v2/v4: one KFGQPC font per page, each word a glyph code — the printed
 *   page exactly (1405, 1421, and 1441, whose fonts carry tajweed colours).
 * - hafs: the KFGQPC Hafs Unicode font over the 1421 layout.
 * - indopak: one Nastaleeq font, IndoPak spelling.
 */
export type MushafFont = 'qcf-v1' | 'qcf-v2' | 'qcf-v4' | 'hafs' | 'indopak';

export type MushafSlug =
  'madinah-1421' | 'madinah-1405' | 'madinah-1441' | 'madinah-hafs' | 'indopak-15' | 'indopak-16';

export interface MushafInfo {
  readonly id: number;
  readonly slug: MushafSlug;
  readonly pages: number;
  /** Lines on a full page. */
  readonly lines: number;
  readonly font: MushafFont;
}

export const MUSHAFS: readonly MushafInfo[] = [
  { id: 1, slug: 'madinah-1421', pages: 604, lines: 15, font: 'qcf-v2' },
  { id: 2, slug: 'madinah-1405', pages: 604, lines: 15, font: 'qcf-v1' },
  { id: 19, slug: 'madinah-1441', pages: 604, lines: 15, font: 'qcf-v4' },
  { id: 5, slug: 'madinah-hafs', pages: 604, lines: 15, font: 'hafs' },
  { id: 6, slug: 'indopak-15', pages: 610, lines: 15, font: 'indopak' },
  { id: 7, slug: 'indopak-16', pages: 548, lines: 16, font: 'indopak' },
];

/**
 * The printed mushafs a reader chooses from. The Hafs typeface over the 1421 pages is not a print:
 * it stays only to give the text view its words.
 */
export const PRINTS: readonly MushafInfo[] = MUSHAFS.filter(
  (mushaf) => mushaf.slug !== 'madinah-hafs',
);

export function getMushaf(id: number): MushafInfo {
  const mushaf = MUSHAFS.find((candidate) => candidate.id === id);
  if (!mushaf) throw new RangeError(`Unknown mushaf: ${id}`);
  return mushaf;
}

export function mushafBySlug(slug: MushafSlug): MushafInfo {
  const mushaf = MUSHAFS.find((candidate) => candidate.slug === slug);
  if (!mushaf) throw new RangeError(`Unknown mushaf: ${slug}`);
  return mushaf;
}

/**
 * Only prints with sourced colour layers or text-level rules support page colours. The 1405 and
 * 1421 prints have none: their pages stay in ink and their tajweed switch is off. The 1421 print
 * once borrowed the 1441 print's coloured words; its calligraphy is its own, so that was withdrawn.
 */
export function hasPageTajweed(font: MushafFont): boolean {
  return font === 'qcf-v4' || font === 'hafs' || font === 'indopak';
}
