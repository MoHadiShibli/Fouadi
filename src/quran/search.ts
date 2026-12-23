import { surahName } from './names';
import { SURAH_COUNT } from './reference';

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹';

/**
 * Normalizes a surah query or name for matching: strips diacritics and tatweel,
 * unifies alef/ya/ta-marbuta forms, drops a leading definite article, converts
 * Arabic-Indic digits, and reduces Latin transliterations to bare letters.
 */
export function normalizeQuery(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[ً-ٰٟۖ-ۭـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_INDIC.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN.indexOf(digit)))
    .replace(/^ال/, '')
    .replace(/^(ash|adh|ath|a[lnrstdz])[\s-]/, '')
    .replace(/[\s'’‘`-]/g, '');
}

const index = Array.from({ length: SURAH_COUNT }, (_, i) => {
  const id = i + 1;
  return { id, names: [normalizeQuery(surahName(id, 'ar')), normalizeQuery(surahName(id, 'en'))] };
});

/**
 * Surah ids matching a query, best first: exact surah number, then names that
 * start with the query, then names containing it. Empty query matches nothing.
 */
export function searchSurahs(query: string): number[] {
  const q = normalizeQuery(query);
  if (!q) return [];
  if (/^\d+$/.test(q)) {
    const id = Number(q);
    return id >= 1 && id <= SURAH_COUNT ? [id] : [];
  }
  const prefix: number[] = [];
  const contains: number[] = [];
  for (const { id, names } of index) {
    if (names.some((name) => name.startsWith(q))) prefix.push(id);
    else if (names.some((name) => name.includes(q))) contains.push(id);
  }
  return [...prefix, ...contains];
}
