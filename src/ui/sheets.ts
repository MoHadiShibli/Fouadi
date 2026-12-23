// The pages that rise as panels (native form sheets) over the page they were opened from, which stays
// in view behind them. Their presentation is set from this list in src/app/_layout.tsx.

/** On a tablet on its side these open beside the content rather than in the middle (§9). */
export const SIDE_ROUTES: readonly string[] = ['surah/[id]', 'ayah/[ordinal]', 'surah-info/[id]'];

/**
 * Pages pushed on a phone that open beside the content on a tablet on its side (§9: "fihris and
 * study slide over one side").
 */
export const SIDE_PAGES: readonly string[] = ['fihris'];

export const SHEET_ROUTES: readonly string[] = [
  'log',
  'surah/[id]',
  'declare/[id]',
  'ayah/[ordinal]',
  'surah-info/[id]',
  'encouragement/[id]',
  'goal',
  'recitation',
];
