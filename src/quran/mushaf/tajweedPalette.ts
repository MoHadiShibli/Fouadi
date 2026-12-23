// The colours of the KFGQPC tajweed print (V4), by its fonts' palette entries: palette 0 for a
// light page, as the fonts carry it; for a dark one, the rules in the same hues as on paper, as
// Tarteel draws them (measured from its dark pages, 18 Nov 2026). The fonts' own dark palette draws
// the natural madd pale pink, beside the pink of the obligatory one. Every print draws its rules
// from these (pageFonts.ts writes them into the colour fonts). Entries 0, 13 and 14 carry ink; 10
// to 12 are the fonts' ornaments, left as published. Pure.

const LIGHT = [
  '#000000',
  '#A5A5A5',
  '#A3A5A5',
  '#B50000',
  '#FF7B00',
  '#CE9E00',
  '#09B000',
  '#3F48E6',
  '#2FADFF',
  '#F40000',
  '#2CA4AB',
  '#FF0080',
  '#D8E9D8',
  '#000000',
  '#040000',
  '#9FA5A5',
] as const;

const DARK = [
  '#FFFFFF',
  '#9D9999',
  '#999999',
  '#E30000',
  '#F47217',
  '#C38A08',
  '#0CBF71',
  '#0087C6',
  '#56CFFF',
  '#FF3FAE',
  '#009B68',
  '#AA8A1C',
  '#2E544F',
  '#FFFFFF',
  '#FBFFFF',
  '#919999',
] as const;

/** The colour of a tajweed palette entry; undefined for an entry the palette lacks. */
export function glyphTajweedColor(entry: number, scheme: 'light' | 'dark'): string | undefined {
  return (scheme === 'dark' ? DARK : LIGHT)[entry];
}

/** The rule entries a colour font's palette takes from the scheme: all but ink and ornament. */
const RULE_ENTRIES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 15] as const;

/**
 * The scheme's rule colours for a colour font's palette, by the font's own entry: `entries`
 * maps an entry of the font to the 1441 print's entry it draws (by default, the same one).
 */
export function ruleColours(
  scheme: 'light' | 'dark',
  entries: Readonly<Record<number, number>> = Object.fromEntries(
    RULE_ENTRIES.map((entry) => [entry, entry]),
  ),
): Record<number, string> {
  return Object.fromEntries(
    Object.entries(entries).map(([font, print]) => [font, glyphTajweedColor(print, scheme)!]),
  );
}

/** The palettes the tajweed fonts hold: with tajweed, and plain (rules in the text colour). */
export const TAJWEED_PALETTE = { light: 0, dark: 1 } as const;
export const PLAIN_PALETTE = { light: 3, dark: 4 } as const;
